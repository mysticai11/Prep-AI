import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  MoreHorizontal,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import {
  OutlineButton,
  PrimaryButton,
  Row,
  Sheet,
  TimeCell,
} from '../../components/primitives';
import { ClassMatrixPanel } from '../../components/subjects/ClassMatrixPanel';
import {
  CustomizeSubjectSheet,
  TopicEditorSheet,
} from '../../components/subjects/SubjectEditors';
import { SyllabusImportModal } from '../../components/syllabus/SyllabusImportModal';
import { computeSpreadEndDay } from '../../core/syllabusImport/spreadScheduler';
import { computeTopicProgress } from '../../core/trustAudit';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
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
  const cheatSheets = useExamStore((s) => s.cheatSheets);

  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addSubtopicToTopic = useExamStore((s) => s.addSubtopicToTopic);
  const removeSubtopicFromTopic = useExamStore((s) => s.removeSubtopicFromTopic);
  const addTopicToDay = useExamStore((s) => s.addTopicToDay);
  const addSubjectToWorkspace = useExamStore((s) => s.addSubjectToWorkspace);
  const renameSubjectInWorkspace = useExamStore((s) => s.renameSubjectInWorkspace);
  const removeSubjectFromWorkspace = useExamStore((s) => s.removeSubjectFromWorkspace);
  const saveCheatSheet = useExamStore((s) => s.saveCheatSheet);
  const scheduleSyllabusAcrossDays = useExamStore((s) => s.scheduleSyllabusAcrossDays);
  const verifyAndLockWorkspace = useExamStore((s) => s.verifyAndLockWorkspace);
  const unlockWorkspaceDraft = useExamStore((s) => s.unlockWorkspaceDraft);
  const reorderTopicPriority = useExamStore((s) => s.reorderTopicPriority);

  const [activeSubject, setActiveSubject] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [subDraftByTopic, setSubDraftByTopic] = useState<Record<string, string>>({});
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);

  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSubjectMenu, setShowSubjectMenu] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showSpread, setShowSpread] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [customizeSub, setCustomizeSub] = useState<string | null>(null);
  const [notesSub, setNotesSub] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const [spreadTopicsPerDay, setSpreadTopicsPerDay] = useState('3');
  const [spreadMins, setSpreadMins] = useState('45');
  const [spreadWeekends, setSpreadWeekends] = useState(false);

  const [topicEditorState, setTopicEditorState] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    defaultSubject: string;
    topic: DbCanonicalTopicRow | null;
    isDelta: boolean;
  }>({ visible: false, mode: 'CREATE', defaultSubject: 'General', topic: null, isDelta: false });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const isVerified = Boolean(ws?.verified_at);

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

  const subjectTopics = useMemo(
    () =>
      activeSubject
        ? linkedTopics.filter((ct) => ct.skipped !== 1 && ct.subject === activeSubject)
        : [],
    [linkedTopics, activeSubject],
  );
  const subjectSkipped = useMemo(
    () =>
      activeSubject
        ? linkedTopics.filter((ct) => ct.skipped === 1 && ct.subject === activeSubject)
        : [],
    [linkedTopics, activeSubject],
  );

  const activeClassConfig = useMemo(
    () =>
      activeSubject
        ? subjectConfigs.find(
            (c) =>
              c.workspace_id === activeWorkspaceId &&
              c.subject_id === activeSubject &&
              c.tracking_mode === 'class_based',
          ) ?? null
        : null,
    [subjectConfigs, activeWorkspaceId, activeSubject],
  );

  const pendingSpreadCount = useMemo(() => {
    const targetSubs = activeSubject ? [activeSubject] : subjects;
    let count = 0;
    for (const sub of targetSubs) {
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
  }, [activeSubject, subjects, subjectConfigs, activeWorkspaceId, courseClasses, linkedTopics]);

  const previewEndDay = computeSpreadEndDay(
    selectedDayIndex,
    pendingSpreadCount,
    Math.max(1, Number(spreadTopicsPerDay) || 3),
    spreadWeekends,
  );

  const handleOpenNotes = (sub: string) => {
    const existing = cheatSheets.find((c) => c.subject_id === sub)?.markdown_content ?? '';
    setNotesDraft(existing);
    setNotesSub(sub);
  };

  const handleAddSubtopic = (topicId: string) => {
    const val = (subDraftByTopic[topicId] ?? '').trim();
    if (!val) return;
    addSubtopicToTopic(topicId, val);
    setSubDraftByTopic((prev) => ({ ...prev, [topicId]: '' }));
    setAddingSubFor(null);
  };

  const handleApplySpread = () => {
    const res = scheduleSyllabusAcrossDays({
      startDay: selectedDayIndex,
      topicsPerDay: Math.max(1, Number(spreadTopicsPerDay) || 3),
      minsPerTopic: Math.max(15, Number(spreadMins) || 45),
      includeWeekends: spreadWeekends,
      subjectFilter: activeSubject,
    });
    setShowSpread(false);
    Alert.alert(
      res.count > 0 ? 'Schedule created' : 'Nothing left to schedule',
      res.count > 0
        ? `Scheduled ${res.count} items strictly in syllabus order across Days ${res.startDay}–${res.endDay}.`
        : 'All active topics are already completed.',
    );
  };

  // ===================== LEVEL 1: SUBJECT DIRECTORY (64dp LEFT COLUMN) =====================
  if (!activeSubject) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <View style={styles.flex1}>
            <Text style={[TYPE.screenTitle, { color: t.fg }]}>SYLLABUS</Text>
            <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
              {doneAll}/{nonSkippedAll.length} DONE · {subjects.length} SUBJECTS
            </Text>
          </View>
          <View style={styles.headerIcons}>
            <Pressable
              onPress={() => setShowSearch(true)}
              style={styles.iconHit}
              accessibilityLabel="Search syllabus"
            >
              <Search size={20} strokeWidth={1.9} color={t.fg} />
            </Pressable>
            <Pressable
              onPress={() => setShowImport(true)}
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

        {!isVerified ? (
          <Pressable
            onPress={() => verifyAndLockWorkspace()}
            style={[
              styles.draftStrip,
              {
                backgroundColor: t.plane,
                borderLeftColor: t.nowFill,
                borderBottomColor: t.hairline,
              },
            ]}
          >
            <ShieldAlert size={15} strokeWidth={2} color={t.nowText} />
            <Text style={[TYPE.label, { color: t.fg, flex: 1 }]}>
              STARTER DRAFT · TAP TO LOCK
            </Text>
            <Text style={[TYPE.label, { color: t.actionText }]}>LOCK</Text>
          </Pressable>
        ) : null}

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
          {subjects.map((sub) => {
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
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setActiveSubject(sub);
                  setEditMode(false);
                  setShowSkipped(false);
                }}
              >
                <Text style={[TYPE.title, { color: t.fg, fontSize: 20, lineHeight: 24 }]}>
                  {sub}
                </Text>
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

        {/* Overflow Menu */}
        <Sheet
          visible={showMoreMenu}
          title="SYLLABUS ACTIONS"
          onClose={() => setShowMoreMenu(false)}
        >
          <View style={styles.menuList}>
            <Pressable
              onPress={() => {
                setShowMoreMenu(false);
                setShowImport(true);
              }}
              style={[styles.menuRow, { borderBottomColor: t.hairline }]}
            >
              <Upload size={18} strokeWidth={1.9} color={t.actionText} />
              <Text style={[TYPE.body, { color: t.fg }]}>Import Word (.docx) or text file</Text>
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
              <Text style={[TYPE.body, { color: t.fg }]}>Spread across days</Text>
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
                {isVerified ? 'Unlock as draft' : 'Lock & verify syllabus'}
              </Text>
            </Pressable>
          </View>
        </Sheet>

        {/* Spread Sheet */}
        <Sheet
          visible={showSpread}
          title="SPREAD ACROSS DAYS"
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

        {/* Add Subject Sheet */}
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
                setActiveSubject(clean);
                setShowAddSubject(false);
              }}
            />
          </View>
        </Sheet>

        <SyllabusImportModal visible={showImport} onClose={() => setShowImport(false)} />
        <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      </SafeAreaView>
    );
  }

  // ===================== LEVEL 2: SUBJECT OUTLINE (EXPLICIT EDIT MODE) =====================
  const subDoneCount = subjectTopics.filter((tp) => computeTopicProgress(tp).isStrictlyDone).length;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      <View style={[styles.detailHeader, { borderBottomColor: t.hairline }]}>
        <Pressable
          onPress={() => {
            setActiveSubject(null);
            setEditMode(false);
          }}
          style={styles.backHit}
          accessibilityLabel="Back to subjects"
        >
          <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
        </Pressable>
        <View style={styles.flex1}>
          <Text style={[TYPE.screenTitle, { color: t.fg, fontSize: 22, lineHeight: 26 }]}>
            {activeSubject}
          </Text>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            {subDoneCount}/{subjectTopics.length} DONE
          </Text>
        </View>
        <OutlineButton
          label={editMode ? 'Done' : 'Edit'}
          variant={editMode ? 'action' : 'default'}
          height={40}
          onPress={() => setEditMode((v) => !v)}
        />
        <Pressable
          onPress={() =>
            setTopicEditorState({
              visible: true,
              mode: 'CREATE',
              defaultSubject: activeSubject,
              topic: null,
              isDelta: false,
            })
          }
          style={styles.iconHit}
          accessibilityLabel="Add topic"
        >
          <Plus size={22} strokeWidth={2} color={t.actionText} />
        </Pressable>
        <Pressable
          onPress={() => setShowSubjectMenu(true)}
          style={styles.iconHit}
          accessibilityLabel="Subject options"
        >
          <MoreHorizontal size={21} strokeWidth={1.9} color={t.fg} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
        {/* Maths Hero 90-cell Tally Panel */}
        {activeClassConfig ? (
          <View style={[styles.classStripWrap, { borderBottomColor: t.hairline }]}>
            <ClassMatrixPanel
              config={activeClassConfig}
              classes={courseClasses.filter(
                (c) =>
                  c.workspace_id === activeWorkspaceId &&
                  c.subject_id === activeClassConfig.subject_id,
              )}
              subjectTopics={subjectTopics}
              onOpenCustomize={() => setCustomizeSub(activeClassConfig.subject_id)}
            />
          </View>
        ) : null}

        {subjectTopics.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[TYPE.title, { color: t.fg }]}>No topics yet</Text>
            <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center' }]}>
              Tap + above to add topics to {activeSubject}.
            </Text>
          </View>
        ) : (
          subjectTopics.map((topic) => {
            const prog = computeTopicProgress(topic);
            const isDone = prog.isStrictlyDone;
            const statusText =
              prog.totalSubtopics > 0
                ? `${prog.doneSubtopics}/${prog.totalSubtopics}`
                : isDone
                  ? 'DONE'
                  : '';

            return (
              <View
                key={topic.id}
                style={[styles.topicRow, { borderBottomColor: t.hairline }]}
              >
                <View
                  style={[
                    styles.rail,
                    {
                      backgroundColor: isDone
                        ? t.actionFill
                        : prog.doneSubtopics > 0
                          ? t.nowFill
                          : 'transparent',
                    },
                  ]}
                />
                <View style={styles.topicBody}>
                  <View style={styles.topicHead}>
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                          () => undefined,
                        );
                        cycleTopicMastery(topic.id);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isDone }}
                      style={styles.checkHit}
                    >
                      <View
                        style={[
                          styles.checkBox,
                          {
                            borderColor: isDone ? t.actionFill : t.controlOutline,
                            backgroundColor: isDone ? t.actionFill : 'transparent',
                          },
                        ]}
                      >
                        {isDone ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                      </View>
                    </Pressable>

                    <Text
                      style={[
                        TYPE.body,
                        {
                          flex: 1,
                          color: isDone ? t.inkMuted : t.fg,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {topic.title}
                    </Text>

                    {statusText ? (
                      <Text
                        style={[
                          TYPE.label,
                          { color: isDone ? t.actionText : t.inkMuted, marginTop: 3 },
                        ]}
                      >
                        {statusText}
                      </Text>
                    ) : null}
                  </View>

                  {prog.subtopics.length > 0 ? (
                    <View style={styles.subList}>
                      {prog.subtopics.map((st) => {
                        const checked = prog.doneList.includes(st);
                        return (
                          <View key={st} style={styles.subRow}>
                            <Pressable
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => undefined);
                                toggleTopicSubtopicDone(topic.id, st);
                              }}
                              style={styles.subMain}
                            >
                              <View
                                style={[
                                  styles.subCheck,
                                  {
                                    borderColor: checked ? t.actionFill : t.controlOutline,
                                    backgroundColor: checked ? t.actionFill : 'transparent',
                                  },
                                ]}
                              >
                                {checked ? (
                                  <Check size={11} strokeWidth={2.8} color={t.onFill} />
                                ) : null}
                              </View>
                              <Text
                                style={[
                                  TYPE.bodyMuted,
                                  {
                                    flex: 1,
                                    color: checked ? t.inkMuted : t.fg,
                                    textDecorationLine: checked ? 'line-through' : 'none',
                                  },
                                ]}
                              >
                                {st}
                              </Text>
                            </Pressable>
                            {/* Only show destructive trash icon in explicit EDIT mode */}
                            {editMode ? (
                              <Pressable
                                onPress={() => removeSubtopicFromTopic(topic.id, st)}
                                hitSlop={8}
                                style={styles.subTrash}
                              >
                                <Trash2 size={15} strokeWidth={1.8} color={t.nowText} />
                              </Pressable>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {addingSubFor === topic.id ? (
                    <View style={styles.inlineSubForm}>
                      <TextInput
                        value={subDraftByTopic[topic.id] ?? ''}
                        onChangeText={(txt) =>
                          setSubDraftByTopic((prev) => ({ ...prev, [topic.id]: txt }))
                        }
                        placeholder="New subtopic"
                        placeholderTextColor={t.inkMuted}
                        autoFocus
                        onSubmitEditing={() => handleAddSubtopic(topic.id)}
                        style={[
                          styles.inlineInput,
                          { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                        ]}
                      />
                      <OutlineButton
                        label="Add"
                        variant="action"
                        height={40}
                        onPress={() => handleAddSubtopic(topic.id)}
                      />
                    </View>
                  ) : null}

                  <View style={styles.topicActions}>
                    <Pressable
                      onPress={() =>
                        setAddingSubFor((prev) => (prev === topic.id ? null : topic.id))
                      }
                      hitSlop={6}
                    >
                      <Text style={[TYPE.label, { color: t.actionText }]}>+ SUBTOPIC</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        addTopicToDay({
                          dayIndex: selectedDayIndex,
                          topicId: topic.id,
                          mins: Math.round(Math.max(30, (topic.est_hours || 1) * 30)),
                        });
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                          () => undefined,
                        );
                      }}
                      hitSlop={6}
                    >
                      <Text style={[TYPE.label, { color: t.inkMuted }]}>
                        + DAY {selectedDayIndex}
                      </Text>
                    </Pressable>
                    {editMode ? (
                      <>
                        <Pressable
                          onPress={() =>
                            setTopicEditorState({
                              visible: true,
                              mode: 'EDIT',
                              defaultSubject: topic.subject,
                              topic,
                              isDelta: false,
                            })
                          }
                          hitSlop={6}
                        >
                          <Text style={[TYPE.label, { color: t.fg }]}>EDIT</Text>
                        </Pressable>
                        <View style={styles.reorderBtns}>
                          <Pressable onPress={() => reorderTopicPriority(topic.id, 'UP')} hitSlop={8}>
                            <ArrowUp size={16} strokeWidth={2} color={t.fg} />
                          </Pressable>
                          <Pressable onPress={() => reorderTopicPriority(topic.id, 'DOWN')} hitSlop={8}>
                            <ArrowDown size={16} strokeWidth={2} color={t.fg} />
                          </Pressable>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })
        )}

        {subjectSkipped.length > 0 ? (
          <View style={[styles.skippedWrap, { borderBottomColor: t.hairline }]}>
            <Pressable onPress={() => setShowSkipped((v) => !v)} style={styles.skippedHead}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                SKIPPED ({subjectSkipped.length})
              </Text>
              {showSkipped ? (
                <ChevronUp size={16} strokeWidth={2} color={t.inkMuted} />
              ) : (
                <ChevronDown size={16} strokeWidth={2} color={t.inkMuted} />
              )}
            </Pressable>
            {showSkipped
              ? subjectSkipped.map((st) => (
                  <Pressable
                    key={st.id}
                    onPress={() =>
                      setTopicEditorState({
                        visible: true,
                        mode: 'EDIT',
                        defaultSubject: st.subject,
                        topic: st,
                        isDelta: false,
                      })
                    }
                    style={[styles.skippedRow, { borderTopColor: t.hairline }]}
                  >
                    <Text style={[TYPE.body, { color: t.inkMuted, flex: 1 }]}>{st.title}</Text>
                    <Text style={[TYPE.label, { color: t.actionText }]}>RESTORE</Text>
                  </Pressable>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Subject Menu Sheet */}
      <Sheet
        visible={showSubjectMenu}
        title={activeSubject}
        onClose={() => setShowSubjectMenu(false)}
      >
        <View style={styles.menuList}>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              setCustomizeSub(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Class mode settings</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              handleOpenNotes(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Subject notes</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              setRenameTarget(activeSubject);
              setRenameDraft(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Rename subject</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              Alert.alert('Remove subject', `Remove "${activeSubject}" from this syllabus?`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Remove',
                  style: 'destructive',
                  onPress: () => {
                    removeSubjectFromWorkspace(activeSubject);
                    setActiveSubject(null);
                  },
                },
              ]);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.nowText }]}>Remove subject</Text>
          </Pressable>
        </View>
      </Sheet>

      <Sheet
        visible={renameTarget !== null}
        title="RENAME SUBJECT"
        onClose={() => setRenameTarget(null)}
      >
        <View style={styles.sheetBody}>
          <TextInput
            value={renameDraft}
            onChangeText={setRenameDraft}
            placeholder="New subject name"
            placeholderTextColor={t.inkMuted}
            style={[
              styles.input,
              { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
            ]}
          />
          <PrimaryButton
            label="Save name"
            onPress={() => {
              const clean = renameDraft.trim();
              if (!renameTarget || !clean) return;
              renameSubjectInWorkspace(renameTarget, clean);
              setActiveSubject(clean);
              setRenameTarget(null);
            }}
          />
        </View>
      </Sheet>

      <Sheet
        visible={notesSub !== null}
        title={`${notesSub ?? ''} NOTES`}
        onClose={() => setNotesSub(null)}
      >
        <View style={styles.sheetBody}>
          <TextInput
            value={notesDraft}
            onChangeText={setNotesDraft}
            placeholder="Write formulas, shortcuts, or key reminders"
            placeholderTextColor={t.inkMuted}
            multiline
            style={[
              styles.input,
              {
                minHeight: 160,
                textAlignVertical: 'top',
                borderColor: t.controlOutline,
                color: t.fg,
                backgroundColor: t.plane,
              },
            ]}
          />
          <PrimaryButton
            label="Save notes"
            onPress={() => {
              if (!notesSub) return;
              saveCheatSheet(notesSub, notesDraft);
              setNotesSub(null);
            }}
          />
        </View>
      </Sheet>

      <CustomizeSubjectSheet
        visible={customizeSub !== null}
        subjectId={customizeSub}
        existingConfig={
          customizeSub
            ? subjectConfigs.find(
                (c) => c.workspace_id === activeWorkspaceId && c.subject_id === customizeSub,
              ) ?? null
            : null
        }
        onAddTopic={(sub) =>
          setTopicEditorState({
            visible: true,
            mode: 'CREATE',
            defaultSubject: sub,
            topic: null,
            isDelta: false,
          })
        }
        onClose={() => setCustomizeSub(null)}
      />

      <TopicEditorSheet
        visible={topicEditorState.visible}
        mode={topicEditorState.mode}
        defaultSubject={topicEditorState.defaultSubject}
        subjects={subjects}
        topic={topicEditorState.topic}
        isDeltaInitial={topicEditorState.isDelta}
        onClose={() => setTopicEditorState((prev) => ({ ...prev, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  backHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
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
  classStripWrap: {
    padding: GRID.outerMargin,
    borderBottomWidth: GRID.ruleHair,
  },
  emptyWrap: { padding: 40, alignItems: 'center', gap: 8 },
  topicRow: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
  },
  rail: { width: 4 },
  topicBody: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: GRID.outerMargin,
    paddingVertical: 14,
    gap: 10,
  },
  topicHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkHit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subList: { paddingLeft: 42, gap: 4 },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  subMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  subTrash: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineSubForm: {
    paddingLeft: 42,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
    height: 40,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  topicActions: {
    paddingLeft: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingTop: 2,
  },
  reorderBtns: {
    flexDirection: 'row',
    gap: 12,
    marginLeft: 'auto',
  },
  skippedWrap: { borderBottomWidth: GRID.ruleHair },
  skippedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  skippedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleHair,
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
