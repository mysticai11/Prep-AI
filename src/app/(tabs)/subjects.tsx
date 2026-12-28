import React, { useEffect, useMemo, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Maximize2,
  MoreHorizontal,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react-native';
import { UnitReaderModal } from '../../components/syllabus/UnitReaderModal';
import { TriExamSyllabusView } from '../../components/syllabus/TriExamSyllabusView';
import { FullPageSyllabusView } from '../../components/syllabus/FullPageSyllabusView';
import { FullPaperSyllabusView } from '../../components/nursing/FullPaperSyllabusView';
import { TopicEditorSheet } from '../../components/subjects/SubjectEditors';
import { useModalHostStore } from '../../stores/useModalHostStore';
import type { DbCanonicalTopicRow } from '../../db/repository';
import {
  PrimaryButton,
  Row,
  Segmented,
  Sheet,
  TimeCell,
} from '../../components/primitives';
import { countSemesterPoints } from '../../core/nursing/nursingCounts';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  findCourseBySubjectOrCode,
  INC_BSC_NURSING_SEMESTERS,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { computeSpreadEndDay } from '../../core/syllabusImport/spreadScheduler';
import { computeTopicProgress } from '../../core/trustAudit';
import { rollupTopicBreakdown } from '../../core/syllabusIntelligence/masteryEngine';
import type { SyllabusFilterMode } from '../../core/syllabusIntelligence/types';
import { useExamStore } from '../../stores/useExamStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

export default function SyllabusScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const subjectConfigs = useExamStore((s) => s.subjectConfigs);
  const courseClasses = useExamStore((s) => s.courseClasses);

  const addSubjectToWorkspace = useExamStore((s) => s.addSubjectToWorkspace);
  const scheduleSyllabusAcrossDays = useExamStore((s) => s.scheduleSyllabusAcrossDays);
  const verifyAndLockWorkspace = useExamStore((s) => s.verifyAndLockWorkspace);
  const unlockWorkspaceDraft = useExamStore((s) => s.unlockWorkspaceDraft);
  const switchNursingSemester = useExamStore((s) => s.switchNursingSemester);

  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSemPicker, setShowSemPicker] = useState(false);
  const openImport = useModalHostStore((s) => s.openImport);
  const openAddStudy = useModalHostStore((s) => s.openAddStudy);
  const openProfile = useModalHostStore((s) => s.openProfile);
  const [showSpread, setShowSpread] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [activePaperUnit, setActivePaperUnit] = useState<{
    topic: DbCanonicalTopicRow;
    planMode: boolean;
  } | null>(null);
  const [editUnitTopic, setEditUnitTopic] = useState<DbCanonicalTopicRow | null>(null);

  const [spreadTopicsPerDay, setSpreadTopicsPerDay] = useState('3');
  const [spreadMins, setSpreadMins] = useState('45');
  const [spreadWeekends, setSpreadWeekends] = useState(false);
  const [intelFilter, setIntelFilter] = useState<SyllabusFilterMode>('ALL');
  const [intelQuery, setIntelQuery] = useState('');
  const [syllabusViewMode, setSyllabusViewMode] = useState<'COMPACT' | 'FULL'>('COMPACT');
  const [showSearchBar, setShowSearchBar] = useState(false);

  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const learnSubtopics = useLearningStore((s) => s.subtopics);
  const learnConcepts = useLearningStore((s) => s.concepts);
  const learnPractice = useLearningStore((s) => s.practiceRecords);
  const learnThresholds = useLearningStore((s) => s.thresholds);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const isVerified = Boolean(ws?.verified_at);
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(wsProfile);
  const isTriExamHybrid =
    ws?.id === 'tri_exam_hybrid' ||
    Boolean(wsProfile.lockedExamIds && wsProfile.lockedExamIds.length > 0);
  const activeNursingSem = (wsProfile.nursingSemester ?? 3) as NursingSemesterNumber;
  const [viewingSemester, setViewingSemester] = useState<NursingSemesterNumber>(activeNursingSem);

  useEffect(() => {
    setViewingSemester(activeNursingSem);
  }, [activeNursingSem]);

  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const linkedTopics = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linkIds.has(ct.id))
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const nonSkippedAll = linkedTopics.filter((ct) => ct.skipped !== 1);
  const doneAll = nonSkippedAll.filter((ct) => computeTopicProgress(ct).isStrictlyDone).length;
  const nursingSemCounts = useMemo(
    () => (isNursing ? countSemesterPoints(nonSkippedAll) : null),
    [isNursing, nonSkippedAll],
  );

  const revisionDueTopicIds = useMemo(() => {
    const out = new Set<string>();
    for (const b of studyBlocks) {
      if (
        b.workspace_id === activeWorkspaceId &&
        b.status === 'PENDING' &&
        b.block_kind === 'REVISION' &&
        b.day_index <= Math.max(1, todayDayIndex) &&
        b.topic_id
      ) {
        out.add(b.topic_id);
      }
    }
    return out;
  }, [studyBlocks, activeWorkspaceId, todayDayIndex]);

  const intelResults = useMemo(() => {
    const q = intelQuery.trim().toLowerCase();
    if (intelFilter === 'ALL' && !q) return null;
    return nonSkippedAll.filter((tp) => {
      const wsSubs = learnSubtopics.filter(
        (s) => s.workspace_id === activeWorkspaceId && s.syllabus_point_id === tp.id,
      );
      const subIdSet = new Set(wsSubs.map((s) => s.id));
      const wsCons = learnConcepts.filter((c) => subIdSet.has(c.subtopic_id));
      const rollup = rollupTopicBreakdown({
        syllabusPointId: tp.id,
        subtopics: wsSubs,
        concepts: wsCons,
        practiceRecords: learnPractice,
        thresholds: learnThresholds,
      });
      const prog = computeTopicProgress(tp);
      const effectiveStatus =
        wsSubs.length > 0
          ? rollup.status
          : prog.isStrictlyDone
            ? 'LEARNING'
            : prog.doneSubtopics > 0
              ? 'LEARNING'
              : 'NOT_STARTED';

      if (intelFilter === 'REVISION_DUE' && !revisionDueTopicIds.has(tp.id)) return false;
      if (
        intelFilter !== 'ALL' &&
        intelFilter !== 'REVISION_DUE' &&
        effectiveStatus !== intelFilter
      ) {
        return false;
      }

      if (!q) return true;
      if (tp.subject.toLowerCase().includes(q)) return true;
      if (tp.title.toLowerCase().includes(q)) return true;
      if (wsSubs.some((s) => s.title.toLowerCase().includes(q))) return true;
      if (wsCons.some((c) => c.title.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [
    intelQuery,
    intelFilter,
    nonSkippedAll,
    learnSubtopics,
    learnConcepts,
    learnPractice,
    learnThresholds,
    activeWorkspaceId,
    revisionDueTopicIds,
  ]);

  const pendingSpreadCount = useMemo(() => {
    let count = 0;
    for (const sub of subjects) {
      const cfg = subjectConfigs.find(
        (c) =>
          c.workspace_id === activeWorkspaceId &&
          c.subject_id === sub &&
          c.tracking_mode === 'class_based',
      );
      if (cfg) {
        count += courseClasses.filter(
          (c) =>
            c.workspace_id === activeWorkspaceId &&
            c.subject_id === sub &&
            c.status === 'PENDING',
        ).length;
      } else {
        count += linkedTopics.filter(
          (tp) =>
            tp.subject === sub &&
            tp.skipped !== 1 &&
            !computeTopicProgress(tp).isStrictlyDone,
        ).length;
      }
    }
    return count;
  }, [subjects, subjectConfigs, activeWorkspaceId, courseClasses, linkedTopics]);

  const previewEndDay = computeSpreadEndDay(
    selectedDayIndex,
    pendingSpreadCount,
    Math.max(1, Number(spreadTopicsPerDay) || 3),
    spreadWeekends,
  );

  const openSubject = (sub: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    router.push({ pathname: '/subject/[name]', params: { name: sub } });
  };

  const handleApplySpread = () => {
    const res = scheduleSyllabusAcrossDays({
      startDay: selectedDayIndex,
      topicsPerDay: Math.max(1, Number(spreadTopicsPerDay) || 3),
      minsPerTopic: Math.max(15, Number(spreadMins) || 45),
      includeWeekends: spreadWeekends,
      subjectFilter: null,
    });
    setShowSpread(false);
    showKuonAlert(
      res.count > 0 ? 'Schedule created' : 'Nothing left to schedule',
      res.count > 0
        ? `Scheduled ${res.count} items strictly in syllabus order across Days ${res.startDay}–${res.endDay}.`
        : 'All active topics are already completed.',
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.hairline }]}>
        <View style={[styles.flex1, styles.minW0]}>
          <Text style={[TYPE.screenTitle, { color: t.fg }]}>SYLLABUS</Text>
          <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
            {isNursing && nursingSemCounts
              ? `Sem ${activeNursingSem} · ${nursingSemCounts.donePoints} of ${nursingSemCounts.totalPoints} points this semester`
              : `${doneAll} of ${nonSkippedAll.length} done · ${subjects.length} subjects`}
          </Text>
        </View>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => {
              if (isNursing) {
                openAddStudy();
              } else {
                setShowSearchBar((v) => {
                  if (v) {
                    setIntelQuery('');
                    setIntelFilter('ALL');
                  }
                  return !v;
                });
              }
            }}
            style={styles.iconHit}
            accessibilityLabel={isNursing ? 'Search and plan units' : 'Search syllabus'}
          >
            <Search size={20} strokeWidth={1.9} color={showSearchBar ? t.actionText : t.fg} />
          </Pressable>
          <Pressable
            onPress={() => openImport()}
            style={styles.iconHit}
            accessibilityLabel="Import file"
          >
            <Upload size={20} strokeWidth={1.9} color={t.actionText} />
          </Pressable>
          <Pressable
            onPress={() => setShowMoreMenu(true)}
            style={styles.iconHit}
            accessibilityLabel="More syllabus actions"
          >
            <MoreHorizontal size={21} strokeWidth={1.9} color={t.fg} />
          </Pressable>
        </View>
      </View>

      {/* Search & filter drawer — collapsed at rest so the syllabus owns the whole screen */}
      {!isNursing && showSearchBar ? (
        <View style={[styles.progressStrip, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
          <View style={styles.intelSearchWrap}>
            <TextInput
              value={intelQuery}
              onChangeText={setIntelQuery}
              placeholder="Search subject, topic, subtopic, or concept"
              placeholderTextColor={t.inkMuted}
              returnKeyType="search"
              autoFocus
              accessibilityLabel="Search syllabus"
              style={[
                styles.intelSearchInput,
                { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
              ]}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {(
              [
                ['ALL', 'All'],
                ['NOT_STARTED', 'Not started'],
                ['LEARNING', 'Learning'],
                ['NEEDS_PRACTICE', 'Needs practice'],
                ['MASTERED', 'Mastered'],
                ['REVISION_DUE', 'Revision due'],
              ] as const
            ).map(([key, label]) => {
              const active = intelFilter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setIntelFilter(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.filterChip,
                    {
                      borderColor: active ? t.actionFill : t.controlOutline,
                      backgroundColor: active ? t.actionFill : t.bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.label,
                      { fontSize: 11, color: active ? t.onFill : t.fg },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Single unmistakable entry to the dedicated full-screen syllabus page */}
      <View style={[styles.fullPageBar, { borderBottomColor: t.hairline, backgroundColor: t.bg }]}>
        <PrimaryButton
          label="Open Full Page"
          icon={<Maximize2 size={16} strokeWidth={2.2} color={t.onFill} />}
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            if (isNursing) {
              router.push({
                pathname: '/syllabus-sheet',
                params: { sem: String(viewingSemester) },
              });
            } else {
              router.push('/syllabus-sheet');
            }
          }}
        />
      </View>

      {isNursing ? (
        <View
          style={[
            styles.semRibbon,
            { borderBottomColor: t.hairline, backgroundColor: t.plane },
          ]}
        >
          <Pressable
            onPress={() => setShowSemPicker(true)}
            accessibilityRole="button"
            accessibilityLabel={`Choose semester. Showing ${INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === viewingSemester)?.label ?? `Semester ${viewingSemester}`}`}
            style={[
              styles.semPickerBtn,
              { borderColor: t.controlOutline, backgroundColor: t.bg },
            ]}
          >
            <Text style={[TYPE.label, { color: t.fg }]}>
              {INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === viewingSemester)?.label ??
                `Semester ${viewingSemester}`}
              {viewingSemester === activeNursingSem ? ' · Current' : ' · Preview'}
            </Text>
            <ChevronDown size={16} strokeWidth={2.2} color={t.fg} />
          </Pressable>
        </View>
      ) : null}

      {isNursing && viewingSemester !== activeNursingSem ? (
        <View
          style={[
            styles.previewSemBar,
            { backgroundColor: t.plane, borderBottomColor: t.hairline },
          ]}
        >
          <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
            Previewing Sem {viewingSemester} (my semester: Sem {activeNursingSem})
          </Text>
          <Pressable
            onPress={() => {
              showKuonAlert(
                'Switch active semester?',
                `Make Semester ${viewingSemester} your active semester? Your progress in Semester ${activeNursingSem} stays saved.`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Switch',
                    onPress: () => switchNursingSemester(viewingSemester),
                  },
                ],
              );
            }}
            style={[styles.makeActiveBtn, { borderColor: t.actionFill }]}
          >
            <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
              MAKE THIS MY SEMESTER
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isNursing ? (
        <FullPaperSyllabusView
          semester={viewingSemester}
          linkedTopics={linkedTopics}
          isReadOnlyPreview={viewingSemester !== activeNursingSem}
          onOpenUnitReader={(topic) => {
            if (viewingSemester !== activeNursingSem) return;
            setActivePaperUnit({ topic, planMode: false });
          }}
          onScheduleUnit={(topic) => {
            if (viewingSemester !== activeNursingSem) return;
            openAddStudy({ initialSubject: null, initialTopicId: topic.id });
          }}
          onPlanSubject={(subjectShort) => {
            if (viewingSemester !== activeNursingSem) return;
            openAddStudy({ initialSubject: subjectShort, initialTopicId: null });
          }}
        />
      ) : intelResults !== null ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
          {intelResults.length === 0 ? (
            <View style={{ padding: GRID.outerMargin, gap: 6 }}>
              <Text style={[TYPE.body, { color: t.fg }]}>No matching syllabus points</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Clear the search or pick another filter.
              </Text>
              <Pressable
                onPress={() => {
                  setIntelQuery('');
                  setIntelFilter('ALL');
                }}
                style={{ paddingVertical: 8, alignSelf: 'flex-start' }}
              >
                <Text style={[TYPE.label, { color: t.actionText }]}>RESET FILTERS</Text>
              </Pressable>
            </View>
          ) : (
            intelResults.map((tp) => {
              const prog = computeTopicProgress(tp);
              const q = intelQuery.trim().toLowerCase();
              const topicLearnSubs = learnSubtopics.filter(
                (s) => s.workspace_id === activeWorkspaceId && s.syllabus_point_id === tp.id,
              );
              const subIdSet = new Set(topicLearnSubs.map((s) => s.id));
              const matchedSubs = q
                ? [
                    ...topicLearnSubs
                      .filter((s) => s.title.toLowerCase().includes(q))
                      .map((s) => s.title),
                    ...learnConcepts
                      .filter((c) => subIdSet.has(c.subtopic_id) && c.title.toLowerCase().includes(q))
                      .map((c) => c.title),
                  ]
                : [];
              const subCount = topicLearnSubs.length;
              return (
                <Row
                  key={tp.id}
                  paddingVertical={14}
                  ruleColor={prog.isStrictlyDone ? t.actionFill : t.hairline}
                  left={
                    <TimeCell
                      value={`${prog.pct}`}
                      unit="%"
                      color={prog.isStrictlyDone ? t.actionText : t.fg}
                    />
                  }
                  right={<ChevronRight size={18} strokeWidth={2} color={t.inkMuted} />}
                  onPress={() => setActivePaperUnit({ topic: tp, planMode: false })}
                >
                  <Text style={[TYPE.label, { color: t.inkMuted }]}>{tp.subject}</Text>
                  <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>{tp.title}</Text>
                  {matchedSubs.length > 0 ? (
                    <Text style={[TYPE.meta, { color: t.actionText, marginTop: 2 }]}>
                      Matched: {Array.from(new Set(matchedSubs)).slice(0, 3).join(' · ')}
                    </Text>
                  ) : subCount > 0 ? (
                    <Text style={[TYPE.meta, { color: t.actionText, marginTop: 2 }]}>
                      {subCount} learning subtopic{subCount === 1 ? '' : 's'}
                    </Text>
                  ) : null}
                </Row>
              );
            })
          )}
        </ScrollView>
      ) : syllabusViewMode === 'FULL' ? (
        <FullPageSyllabusView
          subjects={subjects}
          topics={linkedTopics}
          onOpenTopic={(tp) => setActivePaperUnit({ topic: tp, planMode: false })}
          onPlanTopic={(tp) => openAddStudy({ initialSubject: tp.subject, initialTopicId: tp.id })}
        />
      ) : isTriExamHybrid ? (
        <TriExamSyllabusView profile={wsProfile} linkedTopics={linkedTopics} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
        {subjects.map((sub) => {
          const nursingCourse = isNursing
            ? findCourseBySubjectOrCode(activeNursingSem, sub)
            : null;
          const subAll = linkedTopics.filter((tp) => tp.subject === sub && tp.skipped !== 1);
          const subDone = subAll.filter((tp) => computeTopicProgress(tp).isStrictlyDone).length;
          const pct = subAll.length > 0 ? Math.round((subDone / subAll.length) * 100) : 0;
          const clsCfg = subjectConfigs.find(
            (c) =>
              c.workspace_id === activeWorkspaceId &&
              c.subject_id === sub &&
              c.tracking_mode === 'class_based',
          );
          const clsDone = clsCfg
            ? courseClasses.filter(
                (c) =>
                  c.workspace_id === activeWorkspaceId &&
                  c.subject_id === sub &&
                  c.status === 'DONE',
              ).length
            : 0;

          return (
            <Row
              key={sub}
              paddingVertical={18}
              ruleColor={pct === 100 && subAll.length > 0 ? t.actionFill : t.hairline}
              left={
                <TimeCell
                  value={`${subDone}`}
                  unit={`/${subAll.length}`}
                  color={subDone > 0 ? t.actionText : t.fg}
                />
              }
              right={<ChevronRight size={20} strokeWidth={2} color={t.inkMuted} />}
              onPress={() => openSubject(sub)}
            >
              <Text style={[TYPE.title, { color: t.fg, fontSize: 20, lineHeight: 24 }]}>
                {sub}
              </Text>
              {nursingCourse ? (
                <Text style={[TYPE.label, { color: t.actionText, marginTop: 3 }]}>
                  {nursingCourse.courseCode} · {nursingCourse.theoryCredits + nursingCourse.labCredits + nursingCourse.clinicalCredits} CR
                  {nursingCourse.mandatoryModule ? ` · + ${nursingCourse.mandatoryModule.split(' ')[0]}` : ''}
                </Text>
              ) : null}
              {nursingCourse ? (
                <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                  {nursingCourse.paperBlueprintLabel}
                </Text>
              ) : null}
              {clsCfg ? (
                <Text style={[TYPE.label, { color: t.actionText, marginTop: 4 }]}>
                  {clsCfg.course_name || 'CLASSES'} · {clsDone}/{clsCfg.total_classes}
                </Text>
              ) : null}
              <View style={[styles.miniTrack, { backgroundColor: t.hairline }]}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${pct}%`,
                      backgroundColor: t.actionFill,
                    },
                  ]}
                />
              </View>
            </Row>
          );
        })}

        <Pressable
          onPress={() => {
            setNewSubjectName('');
            setShowAddSubject(true);
          }}
          style={styles.footerAddBtn}
        >
          <Plus size={16} strokeWidth={2.2} color={t.actionText} />
          <Text style={[TYPE.label, { color: t.actionText }]}>ADD SUBJECT</Text>
        </Pressable>
        </ScrollView>
      )}

      <Sheet
        visible={showMoreMenu}
        title="SYLLABUS ACTIONS"
        onClose={() => setShowMoreMenu(false)}
      >
        <View style={styles.menuList}>
          <Pressable
            onPress={() => {
              setShowMoreMenu(false);
              if (isNursing) {
                router.push({
                  pathname: '/syllabus-sheet',
                  params: { sem: String(viewingSemester) },
                });
              } else {
                router.push('/syllabus-sheet');
              }
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Maximize2 size={18} strokeWidth={1.9} color={t.actionText} />
            <Text style={[TYPE.body, { color: t.fg }]}>Open Full Page</Text>
          </Pressable>
          {!isNursing ? (
            <View style={{ paddingHorizontal: GRID.outerMargin, paddingVertical: 12, borderBottomWidth: GRID.ruleHair, borderBottomColor: t.hairline, gap: 8 }}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>TAB VIEW</Text>
              <Segmented
                options={[
                  { value: 'COMPACT', label: isTriExamHybrid ? 'Exam view' : 'By subject' },
                  { value: 'FULL', label: 'Inline list' },
                ]}
                value={syllabusViewMode}
                onChange={(m) => {
                  setSyllabusViewMode(m);
                  setShowMoreMenu(false);
                }}
              />
            </View>
          ) : null}
          {!isNursing ? (
            <Pressable
              onPress={() => {
                setShowMoreMenu(false);
                openAddStudy();
              }}
              style={[styles.menuRow, { borderBottomColor: t.hairline }]}
            >
              <Search size={18} strokeWidth={1.9} color={t.actionText} />
              <Text style={[TYPE.body, { color: t.fg }]}>Plan specific topics</Text>
            </Pressable>
          ) : null}
          {!isNursing ? (
            <Pressable
              onPress={() => {
                setShowMoreMenu(false);
                openProfile();
              }}
              style={[styles.menuRow, { borderBottomColor: t.hairline }]}
            >
              <ChevronRight size={18} strokeWidth={1.9} color={t.fg} />
              <Text style={[TYPE.body, { color: t.fg }]}>Progress summary</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              setShowMoreMenu(false);
              openImport();
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Upload size={18} strokeWidth={1.9} color={t.actionText} />
            <Text style={[TYPE.body, { color: t.fg }]}>Import Word or text file</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowMoreMenu(false);
              setNewSubjectName('');
              setShowAddSubject(true);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Plus size={18} strokeWidth={1.9} color={t.fg} />
            <Text style={[TYPE.body, { color: t.fg }]}>Add subject</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowMoreMenu(false);
              setShowSpread(true);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Calendar size={18} strokeWidth={1.9} color={t.fg} />
            <Text style={[TYPE.body, { color: t.fg }]}>Auto-schedule topics</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowMoreMenu(false);
              if (isVerified) unlockWorkspaceDraft();
              else verifyAndLockWorkspace();
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            {isVerified ? (
              <ShieldAlert size={18} strokeWidth={1.9} color={t.nowText} />
            ) : (
              <ShieldCheck size={18} strokeWidth={1.9} color={t.actionText} />
            )}
            <Text style={[TYPE.body, { color: t.fg }]}>
              {isVerified ? 'Mark as not checked' : 'Mark as checked'}
            </Text>
          </Pressable>
        </View>
      </Sheet>

      <Sheet
        visible={showSpread}
        title="AUTO-SCHEDULE"
        onClose={() => setShowSpread(false)}
      >
        <View style={styles.sheetBody}>
          <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
            Schedules {pendingSpreadCount} remaining items strictly in your syllabus order from Day {selectedDayIndex}.
          </Text>
          <View style={styles.row2}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>ITEMS / DAY</Text>
              <TextInput
                value={spreadTopicsPerDay}
                onChangeText={setSpreadTopicsPerDay}
                keyboardType="number-pad"
                returnKeyType="next"
                accessibilityLabel="Items per day"
                style={[
                  styles.input,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>MIN EACH</Text>
              <TextInput
                value={spreadMins}
                onChangeText={setSpreadMins}
                keyboardType="number-pad"
                returnKeyType="done"
                accessibilityLabel="Minutes per item"
                style={[
                  styles.input,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>
          </View>
          <Pressable
            onPress={() => setSpreadWeekends((v) => !v)}
            style={[styles.menuRow, { borderBottomColor: t.hairline, paddingHorizontal: 0 }]}
          >
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Include weekends</Text>
            <Text style={[TYPE.label, { color: spreadWeekends ? t.actionText : t.inkMuted }]}>
              {spreadWeekends ? 'YES' : 'MON–FRI'}
            </Text>
          </Pressable>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            ESTIMATED FINISH: DAY {previewEndDay}
          </Text>
          <PrimaryButton label="Build schedule" onPress={handleApplySpread} />
        </View>
      </Sheet>

      <Sheet
        visible={showSemPicker}
        title="SELECT SEMESTER"
        onClose={() => setShowSemPicker(false)}
      >
        <ScrollView contentContainerStyle={styles.menuList}>
          {INC_BSC_NURSING_SEMESTERS.map((sem) => {
            const active = sem.semester === viewingSemester;
            const isMine = sem.semester === activeNursingSem;
            const unitCount = sem.courses.reduce((sum, c) => sum + c.units.length, 0);
            return (
              <Pressable
                key={sem.semester}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setViewingSemester(sem.semester);
                  setShowSemPicker(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={[
                  styles.menuRow,
                  {
                    borderBottomColor: t.hairline,
                    backgroundColor: active ? t.plane : t.bg,
                  },
                ]}
              >
                <View style={styles.flex1}>
                  <Text style={[TYPE.body, { color: active ? t.actionText : t.fg }]}>
                    {sem.label}
                    {isMine ? ' (My semester)' : ''}
                  </Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                    {sem.courses.length} subjects · {unitCount} units
                  </Text>
                </View>
                {active ? <Check size={18} strokeWidth={2.4} color={t.actionText} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>

      <Sheet
        visible={showAddSubject}
        title="ADD SUBJECT"
        onClose={() => setShowAddSubject(false)}
      >
        <View style={styles.sheetBody}>
          <TextInput
            value={newSubjectName}
            onChangeText={setNewSubjectName}
            placeholder="e.g. Polity, Physics, Banking"
            placeholderTextColor={t.inkMuted}
            returnKeyType="done"
            accessibilityLabel="New subject name"
            autoFocus
            style={[
              styles.input,
              { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
            ]}
          />
          <PrimaryButton
            label="Add subject"
            onPress={() => {
              const clean = newSubjectName.trim();
              if (!clean) return;
              addSubjectToWorkspace(clean);
              setShowAddSubject(false);
              openSubject(clean);
            }}
          />
        </View>
      </Sheet>

      <UnitReaderModal
        visible={activePaperUnit !== null}
        topic={
          activePaperUnit
            ? linkedTopics.find((lt) => lt.id === activePaperUnit.topic.id) ??
              activePaperUnit.topic
            : null
        }
        initialPlanMode={activePaperUnit?.planMode ?? false}
        onEditTopic={(tp) => setEditUnitTopic(tp)}
        onClose={() => setActivePaperUnit(null)}
      />
      <TopicEditorSheet
        visible={editUnitTopic !== null}
        mode="EDIT"
        defaultSubject={editUnitTopic?.subject ?? subjects[0] ?? 'General'}
        subjects={subjects}
        topic={editUnitTopic}
        isDeltaInitial={false}
        onClose={() => setEditUnitTopic(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  minW0: { minWidth: 0 },
  semRibbonScroll: { flexGrow: 0, flexShrink: 0 },
  previewSemBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  makeActiveBtn: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    height: 44,
    borderLeftWidth: 4,
    borderBottomWidth: GRID.ruleHair,
  },
  listScroll: { paddingBottom: 36 },
  fullPageBar: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  progressStrip: {
    borderBottomWidth: GRID.ruleHair,
  },
  intelSearchWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 6,
  },
  intelSearchInput: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 42,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  filterChipsRow: {
    paddingHorizontal: GRID.outerMargin,
    paddingBottom: 10,
    gap: 8,
  },
  filterChip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
    justifyContent: 'center',
  },
  progressStripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 44,
    paddingVertical: 8,
  },
  planBadge: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  semPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    minHeight: GRID.touchMin,
    minWidth: 168,
  },
  miniTrack: {
    height: 4,
    marginTop: 8,
    width: '100%',
  },
  miniFill: { height: '100%' },
  footerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 20,
  },
  menuList: { paddingBottom: 16 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 15,
    borderBottomWidth: GRID.ruleHair,
  },
  sheetBody: { padding: GRID.outerMargin, gap: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  field: { gap: 6 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 48,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
});
