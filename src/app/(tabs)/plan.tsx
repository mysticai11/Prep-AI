import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  Segmented,
  Sheet,
  Stamp,
  type TallyCellState,
} from '../../components/primitives';
import { getPref, setPref } from '../../db/repository';
import {
  MangaHalftoneBand,
  SkiaMasteryMatrix,
  type MatrixCellItem,
} from '../../components/manga/MangaPrimitives';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { WeeklyReviewCard } from '../../components/plan/WeeklyReviewCard';
import { MasteryDashboardCard } from '../../components/analytics/MasteryDashboardCard';
import { AdaptivePlanSheet } from '../../components/plan/AdaptivePlanSheet';
import {
  allSubjectsPaused,
  formatWeekdayRhythmLine,
  WeeklyTimetableGrid,
  type WeeklyTimetableValue,
} from '../../components/plan/WeeklyTimetableGrid';
import {
  buildCalmWeekdayPreset,
  DEFAULT_MATHS_HERO_WEEKDAYS,
} from '../../core/onboarding/hybridPriority';
import { computeWeeklyTruthReview } from '../../core/analytics/weeklyReview';
import { EMPTY_LOCKED_DAYS, useLearningStore } from '../../stores/useLearningStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../../components/primitives/SimpleCalendarPicker';
import { computePlanProgress } from '../../core/studyPlanEngine';
import { countPlanPoints, countSemesterPoints } from '../../core/nursing/nursingCounts';
import { isClassTestBlock } from '../../core/nursing/classTestMode';
import { FinishClassTestSheet } from '../../components/nursing/FinishClassTestSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { groupPendingSessions } from '../../core/resetSafety';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { auditSyllabusCoverage, computeTopicProgress } from '../../core/trustAudit';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

function formatShortDate(base: string | null | undefined, dayIndex: number): string {
  const start = (
    base && /^\d{4}-\d{2}-\d{2}$/.test(base)
      ? base
      : getLogicalStudyDate(Date.now())
  ) as StudyDate;
  const iso = addDays(start, Math.max(0, dayIndex - 1));
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function formatWeekdayMonth(base: string | null | undefined, dayIndex: number): string {
  const start = (
    base && /^\d{4}-\d{2}-\d{2}$/.test(base)
      ? base
      : getLogicalStudyDate(Date.now())
  ) as StudyDate;
  const iso = addDays(start, Math.max(0, dayIndex - 1));
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0)
    .toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
    })
    .replace(',', ' ·');
}

function getDayNumeral(base: string | null | undefined, dayIndex: number): string {
  const start = (
    base && /^\d{4}-\d{2}-\d{2}$/.test(base)
      ? base
      : getLogicalStudyDate(Date.now())
  ) as StudyDate;
  const iso = addDays(start, Math.max(0, dayIndex - 1));
  return iso.slice(8, 10);
}

const WEEK_CELL_WIDTH = 56;
const WEEK_CELL_GAP = 6;

export default function PlanScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const startsInDays = useExamStore((s) => s.startsInDays);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const studyPlans = useExamStore((s) => s.studyPlans);
  const dailyNotes = useExamStore((s) => s.dailyNotes);
  const examMilestones = useExamStore((s) => s.examMilestones);

  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const setWorkspaceExamDate = useExamStore((s) => s.setWorkspaceExamDate);
  const setWorkspaceStartDate = useExamStore((s) => s.setWorkspaceStartDate);
  const scheduleUnscheduledTopics = useExamStore((s) => s.scheduleUnscheduledTopics);
  const realignPlanOneTopicPerSubject = useExamStore((s) => s.realignPlanOneTopicPerSubject);
  const rebuildPendingInSyllabusOrder = useExamStore((s) => s.rebuildPendingInSyllabusOrder);
  const respreadRemainingPlan = useExamStore((s) => s.respreadRemainingPlan);
  const changeStudyPlanDates = useExamStore((s) => s.changeStudyPlanDates);
  const carryForwardWeekBlocks = useExamStore((s) => s.carryForwardWeekBlocks);
  const removeStudyPlan = useExamStore((s) => s.removeStudyPlan);
  const removePendingSessionGroup = useExamStore((s) => s.removePendingSessionGroup);

  const activeWeekInit = Math.max(1, Math.ceil(todayDayIndex / 7));
  const [planViewMode, setPlanViewMode] = useState<'WEEK' | 'ALL'>('WEEK');
  const [classTestPlanTab, setClassTestPlanTab] = useState<'TEST' | 'MAIN'>('TEST');
  const [showFinishTestSheet, setShowFinishTestSheet] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(activeWeekInit);
  const [dismissedCarryWeek, setDismissedCarryWeek] = useState<number>(() =>
    Number(getPref('plan_dismissed_carry_week', '0')) || 0,
  );
  const [showAuditSheet, setShowAuditSheet] = useState(false);
  const [showProgressSheet, setShowProgressSheet] = useState(false);
  const [showAdaptiveSheet, setShowAdaptiveSheet] = useState(false);
  const [showRealignSheet, setShowRealignSheet] = useState(false);
  const [showEditWeekSheet, setShowEditWeekSheet] = useState(false);
  const [weekDraft, setWeekDraft] = useState<WeeklyTimetableValue>({
    weeklyStudyMode: 'WEEKLY_TIMETABLE',
    subjectWeekdays: {},
    sequentialSubjectOrder: [],
    revisionWeekday: 0,
    enableDailyRecap: true,
  });
  const [realignSubjectsPerDay, setRealignSubjectsPerDay] = useState<1 | 2 | 3>(2);
  const updateWeeklyTimetable = useExamStore((s) => s.updateWeeklyTimetable);
  const [showTargetSheet, setShowTargetSheet] = useState(false);
  const lockedDays = useLearningStore(
    (s) => s.lockedDaysByWorkspace[activeWorkspaceId] ?? EMPTY_LOCKED_DAYS,
  );
  const [showStartDateSheet, setShowStartDateSheet] = useState(false);
  const [wsStartDraft, setWsStartDraft] = useState('');
  const [showPlanMenu, setShowPlanMenu] = useState(false);
  const openExamSheet = useModalHostStore((s) => s.openExamSheet);
  const openAddStudy = useModalHostStore((s) => s.openAddStudy);
  const [examDateDraft, setExamDateDraft] = useState('');
  const [examDateError, setExamDateError] = useState<string | null>(null);
  const [respreadDaysDraft, setRespreadDaysDraft] = useState('30');
  const [blockEditorDay, setBlockEditorDay] = useState<number | null>(null);
  const [changeDatePlanId, setChangeDatePlanId] = useState<string | null>(null);
  const [changeStartDraft, setChangeStartDraft] = useState<string>('');
  const [changeDateDraft, setChangeDateDraft] = useState<string>('');
  const [activePlanMenu, setActivePlanMenu] = useState<
    | { kind: 'PLAN'; id: string; name: string; startDate: string; targetDate: string }
    | { kind: 'GROUP'; label: string; blockIds: string[] }
    | null
  >(null);
  const weekScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const todayIso = getLogicalStudyDate(Date.now());
  const audit = useMemo(
    () =>
      auditSyllabusCoverage({
        workspace: ws,
        topics: canonicalTopics,
        workspaceTopics,
        blocks: studyBlocks,
        currentDayIndex: todayDayIndex,
        todayIso,
      }),
    [ws, canonicalTopics, workspaceTopics, studyBlocks, todayDayIndex, todayIso],
  );

  const activeProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(activeProfile);
  const activeClassTestMode = isNursing ? activeProfile.activeClassTestMode ?? null : null;

  const wsBlocks = useMemo(
    () =>
      studyBlocks.filter((b) => {
        if (b.workspace_id !== activeWorkspaceId) return false;
        if (!activeClassTestMode) return true;
        if (classTestPlanTab === 'TEST') return isClassTestBlock(b, activeClassTestMode.milestoneId);
        return !isClassTestBlock(b);
      }),
    [studyBlocks, activeWorkspaceId, activeClassTestMode, classTestPlanTab],
  );

  const nursingPlanCounts = useMemo(() => {
    if (!isNursing) return null;
    const topicById = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
    return countPlanPoints(wsBlocks, topicById);
  }, [isNursing, wsBlocks, canonicalTopics]);

  const nursingSemCounts = useMemo(() => {
    if (!isNursing) return null;
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return countSemesterPoints(canonicalTopics.filter((ct) => linkIds.has(ct.id)));
  }, [isNursing, workspaceTopics, activeWorkspaceId, canonicalTopics]);

  const maxDay = useMemo(() => {
    const m = wsBlocks.reduce((acc, b) => Math.max(acc, b.day_index), selectedDayIndex);
    return Math.max(7, m);
  }, [wsBlocks, selectedDayIndex]);

  const weekCount = Math.max(1, Math.ceil(maxDay / 7));
  const safeWeek = Math.min(selectedWeek, weekCount);
  const weekDays = Array.from({ length: 7 }, (_, i) => (safeWeek - 1) * 7 + 1 + i);

  // Auto-advance straight to the current week when today rolls into a new week
  useEffect(() => {
    setSelectedWeek(Math.max(1, Math.ceil(todayDayIndex / 7)));
  }, [todayDayIndex]);

  // Auto-scroll active week cell into view
  useEffect(() => {
    const x = Math.max(0, (safeWeek - 2) * (WEEK_CELL_WIDTH + WEEK_CELL_GAP));
    weekScrollRef.current?.scrollTo({ x, animated: false });
  }, [safeWeek]);

  const currentWeekNum = Math.max(1, Math.ceil(todayDayIndex / 7));
  const prevWeekNum = currentWeekNum - 1;
  const prevWeekUnfinished = useMemo(() => {
    if (prevWeekNum < 1) return [];
    const sDay = (prevWeekNum - 1) * 7 + 1;
    const eDay = sDay + 6;
    return wsBlocks.filter(
      (b) => b.status === 'PENDING' && b.day_index >= sDay && b.day_index <= eDay,
    );
  }, [prevWeekNum, wsBlocks]);

  const weeklyReview = useMemo(
    () =>
      computeWeeklyTruthReview({
        workspaceId: activeWorkspaceId,
        weekNumber: safeWeek,
        todayDayIndex,
        blocks: studyBlocks,
        dailyNotes,
        topics: canonicalTopics,
      }),
    [activeWorkspaceId, safeWeek, todayDayIndex, studyBlocks, dailyNotes, canonicalTopics],
  );

  const activeWeekStats = useMemo(() => {
    const sDay = (safeWeek - 1) * 7 + 1;
    const eDay = sDay + 6;
    const list = wsBlocks.filter((b) => b.day_index >= sDay && b.day_index <= eDay);
    const done = list.filter((b) => b.status === 'DONE').length;
    const remMins = list
      .filter((b) => b.status === 'PENDING')
      .reduce((acc, b) => acc + b.mins, 0);
    return { total: list.length, done, remMins };
  }, [safeWeek, wsBlocks]);

  // Subject-grouped topic Tally data for Coverage audit sheet
  const subjectTallyGroups = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const activeTopics = canonicalTopics.filter((ct) => linkIds.has(ct.id) && ct.skipped !== 1);
    return subjects.map((sub) => {
      const items = activeTopics.filter((tp) => tp.subject === sub);
      const cells: TallyCellState[] = items.map((tp) => {
        const prog = computeTopicProgress(tp);
        if (prog.isStrictlyDone) return 'done';
        if (prog.doneSubtopics > 0) return 'now';
        return 'todo';
      });
      const done = cells.filter((c) => c === 'done').length;
      return { subject: sub, done, total: items.length, cells };
    });
  }, [subjects, workspaceTopics, activeWorkspaceId, canonicalTopics]);

  const finishDateLabel = audit.estimatedFinishDate
    ? formatShortDate(ws?.start_date, audit.estimatedFinishDay)
    : '—';

  const handleConfirmRebuild = () => {
    showKuonAlert(
      'Rebuild pending days in order',
      'Keeps every completed and custom task untouched, and schedules remaining topics strictly in your syllabus order.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Rebuild',
          onPress: () => {
            const res = rebuildPendingInSyllabusOrder({
              startDay: selectedDayIndex,
              topicsPerDay: 3,
              minsPerTopic: 45,
              includeWeekends: false,
            });
            setSelectedWeek(1);
            setShowAuditSheet(false);
            showKuonAlert(
              'Plan rebuilt',
              res.count > 0
                ? `Scheduled ${res.count} items from Day ${res.startDay} to Day ${res.endDay}.`
                : 'No remaining topics left to schedule.',
            );
          },
        },
      ],
    );
  };

  const handleSaveExamDate = () => {
    const clean = examDateDraft.trim();
    if (!clean) {
      setExamDateError(null);
      setWorkspaceExamDate(null);
      setShowTargetSheet(false);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || clean < todayIso) {
      setExamDateError('Choose today or a future date.');
      return;
    }
    setExamDateError(null);
    setWorkspaceExamDate(clean);
    setShowTargetSheet(false);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: t.hairline }]}>
        <View style={styles.flex1}>
          <Text style={[TYPE.screenTitle, { color: t.fg }]}>PLAN</Text>
          <Text
            style={[
              TYPE.label,
              {
                color:
                  audit.daysDeltaVsExam === null
                    ? t.inkMuted
                    : audit.daysDeltaVsExam >= 0
                      ? t.actionText
                      : t.nowText,
                marginTop: 2,
              },
            ]}
          >
            {audit.daysDeltaVsExam !== null
              ? audit.daysDeltaVsExam >= 0
                ? `Finishes ${audit.daysDeltaVsExam} day${audit.daysDeltaVsExam === 1 ? '' : 's'} before your exam`
                : `Finishes ${Math.abs(audit.daysDeltaVsExam)} day${Math.abs(audit.daysDeltaVsExam) === 1 ? '' : 's'} after your exam`
              : isNursing && nursingPlanCounts
                ? nursingPlanCounts.totalPoints > 0
                  ? `${nursingPlanCounts.donePoints} of ${nursingPlanCounts.totalPoints} points in your plan`
                  : nursingSemCounts
                    ? `${nursingSemCounts.donePoints} of ${nursingSemCounts.totalPoints} points this semester`
                    : 'No points scheduled yet'
                : `${audit.doneTopics} of ${audit.totalTopics} done · Est. ${finishDateLabel}`}
          </Text>
          <Pressable
            onPress={() => {
              setWsStartDraft(ws?.start_date ?? todayIso);
              setShowStartDateSheet(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Change plan start date"
            hitSlop={6}
            style={{ alignSelf: 'flex-start', marginTop: 4 }}
          >
            <Text style={[TYPE.label, { color: t.actionText, fontSize: 11, textDecorationLine: 'underline' }]}>
              Starts {formatFriendlyDate(ws?.start_date ?? todayIso)} · Change
            </Text>
          </Pressable>
        </View>
        <Pressable
          onPress={() => setShowPlanMenu(true)}
          accessibilityRole="button"
          accessibilityLabel="Plan options"
          style={{
            width: GRID.touchMin,
            height: GRID.touchMin,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MoreHorizontal size={22} strokeWidth={2} color={t.fg} />
        </Pressable>
      </View>

      {/* Whole-screen ScrollView: Horizon, My plans, Week strip & Days scroll together */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
      {/* Tomorrow | This Week Horizon Strip */}
      {(() => {
        const tmCount = wsBlocks.filter(
          (b) => b.day_index === todayDayIndex + 1 && b.status !== 'DONE',
        ).length;
        const wkCount = wsBlocks.filter(
          (b) =>
            b.day_index >= todayDayIndex &&
            b.day_index <= todayDayIndex + 6 &&
            b.status !== 'DONE',
        ).length;
        return (
          <View
            style={[
              styles.horizonBar,
              { backgroundColor: t.plane, borderBottomColor: t.hairline },
            ]}
          >
            <Pressable
              onPress={() => {
                setSelectedDayIndex(todayDayIndex + 1);
                setSelectedWeek(Math.max(1, Math.ceil((todayDayIndex + 1) / 7)));
              }}
              style={[styles.horizonCell, { borderRightColor: t.hairline }]}
            >
              <Text style={[TYPE.label, { color: t.fg }]}>TOMORROW · {tmCount}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSelectedDayIndex(todayDayIndex);
                setSelectedWeek(Math.max(1, Math.ceil(todayDayIndex / 7)));
              }}
              style={styles.horizonCell}
            >
              <Text style={[TYPE.label, { color: t.actionText }]}>THIS WEEK · {wkCount}</Text>
            </Pressable>
          </View>
        );
      })()}

      {/* My Plans Section (named plans, test schedules, and earlier sessions) */}
      {(() => {
        const grouped = groupPendingSessions({
          workspaceId: activeWorkspaceId,
          blocks: wsBlocks,
          studyPlans,
          examMilestones: examMilestones.map((m) => ({
            id: m.id,
            workspace_id: m.workspace_id,
            title: m.title,
            target_date: m.exam_date,
          })),
        });
        if (
          grouped.planGroups.length === 0 &&
          grouped.testGroups.length === 0 &&
          grouped.earlierSessions.length === 0
        ) {
          return null;
        }
        const topicMap = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
        return (
          <View style={[styles.myPlansWrap, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>MY PLANS</Text>
            {grouped.planGroups.map(({ plan: p }) => {
              const pBlocks = wsBlocks.filter((b) => b.plan_id === p.id);
              const prog = computePlanProgress({ planBlocks: pBlocks, topicsById: topicMap });
              const isPast = p.target_date < todayIso;
              return (
                <View key={p.id} style={[styles.planItem, { borderTopColor: t.hairline }]}>
                  <View style={styles.flex1}>
                    <Text style={[TYPE.body, { color: t.fg }]}>{p.name}</Text>
                    <Text style={[TYPE.meta, { color: isPast ? t.nowText : t.inkMuted, marginTop: 2 }]}>
                      by {formatFriendlyDate(p.target_date)} · {prog.donePoints} of {prog.totalPoints} pts
                      {isPast ? ' · New date?' : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      setActivePlanMenu({
                        kind: 'PLAN',
                        id: p.id,
                        name: p.name,
                        startDate: p.start_date ?? todayIso,
                        targetDate: p.target_date,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Options for ${p.name}`}
                    style={styles.planMenuBtn}
                  >
                    <MoreHorizontal size={20} strokeWidth={2} color={t.fg} />
                  </Pressable>
                </View>
              );
            })}
            {grouped.testGroups.map((tg) => (
              <View key={`tg_${tg.milestoneId}`} style={[styles.planItem, { borderTopColor: t.hairline }]}>
                <View style={styles.flex1}>
                  <Text style={[TYPE.body, { color: t.fg }]}>{tg.title}</Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                    {tg.targetDate ? `by ${formatFriendlyDate(tg.targetDate)} · ` : ''}
                    {tg.blocks.length} unfinished session{tg.blocks.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setActivePlanMenu({
                      kind: 'GROUP',
                      label: tg.title,
                      blockIds: tg.blocks.map((b) => b.id),
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Options for ${tg.title}`}
                  style={styles.planMenuBtn}
                >
                  <MoreHorizontal size={20} strokeWidth={2} color={t.fg} />
                </Pressable>
              </View>
            ))}
            {grouped.earlierSessions.length > 0 ? (
              <View style={[styles.planItem, { borderTopColor: t.hairline }]}>
                <View style={styles.flex1}>
                  <Text style={[TYPE.body, { color: t.fg }]}>Earlier sessions</Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                    {grouped.earlierSessions.length} unfinished session
                    {grouped.earlierSessions.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setActivePlanMenu({
                      kind: 'GROUP',
                      label: 'Earlier sessions',
                      blockIds: grouped.earlierSessions.map((b) => b.id),
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Options for Earlier sessions"
                  style={styles.planMenuBtn}
                >
                  <MoreHorizontal size={20} strokeWidth={2} color={t.fg} />
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })()}

      {/* Weekly Plan Mode Switch + Calm Carryover Card */}
      <View
        style={{
          paddingHorizontal: GRID.outerMargin,
          paddingVertical: 10,
          borderBottomWidth: GRID.ruleHair,
          borderBottomColor: t.hairline,
          gap: 10,
        }}
      >
        {activeClassTestMode ? (
          <View style={{ gap: 8 }}>
            <Segmented
              options={[
                { value: 'TEST', label: 'Class Test' },
                { value: 'MAIN', label: 'Paused main plan' },
              ]}
              value={classTestPlanTab}
              onChange={setClassTestPlanTab}
            />
            {classTestPlanTab === 'MAIN' ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  backgroundColor: t.plane,
                  borderWidth: GRID.ruleHair,
                  borderColor: t.hairline,
                }}
              >
                <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
                  Main plan paused — won't mark overdue
                </Text>
                <OutlineButton
                  label="Resume"
                  height={40}
                  onPress={() => setShowFinishTestSheet(true)}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <Segmented
          options={[
            { value: 'WEEK', label: 'This week' },
            { value: 'ALL', label: 'All weeks' },
          ]}
          value={planViewMode}
          onChange={setPlanViewMode}
        />

        {!isNursing ? (() => {
          const wp = parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm);
          const mhOn = Boolean(wp.mathsHeroEnabled);
          const mhDays = wp.mathsHeroWeekdays ?? DEFAULT_MATHS_HERO_WEEKDAYS;
          const revDay = wp.revisionWeekday ?? 0;
          const savedVal: WeeklyTimetableValue = {
            weeklyStudyMode: wp.weeklyStudyMode ?? 'WEEKLY_TIMETABLE',
            subjectWeekdays:
              wp.subjectWeekdays ?? buildCalmWeekdayPreset(subjects, mhOn, mhDays, revDay),
            sequentialSubjectOrder: wp.sequentialSubjectOrder ?? subjects.filter((s) => s !== 'Maths Hero'),
            revisionWeekday: revDay,
            enableDailyRecap: wp.enableDailyRecap ?? true,
          };
          const todayDow = new Date(`${todayIso}T12:00:00`).getDay();
          return (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingHorizontal: 10,
                paddingVertical: 8,
                backgroundColor: t.plane,
                borderWidth: GRID.ruleHair,
                borderColor: t.hairline,
              }}
            >
              <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                {formatWeekdayRhythmLine(subjects, savedVal, todayDow)}
              </Text>
              <OutlineButton
                label="Edit week"
                height={40}
                onPress={() => {
                  setWeekDraft(savedVal);
                  setShowEditWeekSheet(true);
                }}
              />
            </View>
          );
        })() : null}

        {planViewMode === 'WEEK' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <OutlineButton
              label="Prev"
              height={40}
              disabled={safeWeek <= 1}
              onPress={() => setSelectedWeek((w) => Math.max(1, w - 1))}
            />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={[TYPE.body, { color: t.fg }]}>
                Week {safeWeek}
                {safeWeek === currentWeekNum ? ' · Now' : ''}
              </Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                {activeWeekStats.done} of {activeWeekStats.total} done
                {activeWeekStats.remMins > 0
                  ? ` · ${Math.floor(activeWeekStats.remMins / 60)}h ${activeWeekStats.remMins % 60}m left`
                  : ''}
              </Text>
            </View>
            <OutlineButton
              label="Next"
              height={40}
              disabled={safeWeek >= weekCount}
              onPress={() => setSelectedWeek((w) => Math.min(weekCount, w + 1))}
            />
          </View>
        ) : null}

        {planViewMode === 'WEEK' ? <WeeklyReviewCard review={weeklyReview} /> : null}

        {!activeClassTestMode &&
        (() => {
          const allWs = studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId);
          const hasDone = allWs.some((b) => b.status === 'DONE');
          const hasPendingStudy = allWs.some(
            (b) => b.status === 'PENDING' && (b.block_kind ?? 'STUDY') === 'STUDY',
          );
          const hasMoreTopics = audit.doneTopics < audit.totalTopics;
          if (!hasDone || hasPendingStudy || !hasMoreTopics) return null;
          return (
            <View
              style={{
                padding: 12,
                backgroundColor: t.plane,
                borderWidth: GRID.ruleThick,
                borderColor: t.actionFill,
                gap: 8,
              }}
            >
              <Text style={[TYPE.label, { color: t.actionText }]}>PLAN COMPLETE EARLY</Text>
              <Text style={[TYPE.meta, { color: t.fg }]}>
                All scheduled chapters are done. Pick your next batch whenever you are ready.
              </Text>
              <PrimaryButton
                label="Plan next chapters"
                onPress={() => openAddStudy({ initialStep: 2 })}
              />
            </View>
          );
        })()}

        {!activeClassTestMode &&
        prevWeekNum >= 1 &&
        prevWeekUnfinished.length > 0 &&
        dismissedCarryWeek !== prevWeekNum ? (
          <View
            style={{
              borderWidth: GRID.ruleHair,
              borderLeftWidth: 3,
              borderColor: t.hairline,
              borderLeftColor: t.actionFill,
              backgroundColor: t.plane,
              padding: 10,
              gap: 8,
            }}
          >
            <Text style={[TYPE.meta, { color: t.fg }]}>
              Week {prevWeekNum} ended with {prevWeekUnfinished.length} unfinished task
              {prevWeekUnfinished.length === 1 ? '' : 's'}.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton
                label="Carry forward"
                onPress={() => carryForwardWeekBlocks(prevWeekNum, todayDayIndex)}
                style={styles.flex1}
              />
              <OutlineButton
                label="Dismiss"
                height={GRID.ctaHeight}
                onPress={() => {
                  setPref('plan_dismissed_carry_week', String(prevWeekNum));
                  setDismissedCarryWeek(prevWeekNum);
                }}
              />
            </View>
          </View>
        ) : null}
      </View>

      {/* Equal-Cell W1–Wn Week Strip (only when viewing All weeks) */}
      {planViewMode === 'ALL' ? (
      <View style={[styles.weekStripWrap, { borderBottomColor: t.fg }]}>
        <ScrollView
          ref={weekScrollRef}
          horizontal
          style={{ flexGrow: 0, flexShrink: 0 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.weekStripInner}
        >
          {Array.from({ length: weekCount }, (_, i) => i + 1).map((wk) => {
            const active = wk === safeWeek;
            const wkStart = (wk - 1) * 7 + 1;
            const wkBlocks = wsBlocks.filter(
              (b) => b.day_index >= wkStart && b.day_index < wkStart + 7,
            );
            const wkDone = wkBlocks.filter((b) => b.status === 'DONE').length;
            const wkPct = wkBlocks.length > 0 ? Math.round((wkDone / wkBlocks.length) * 100) : 0;

            return (
              <Pressable
                key={wk}
                onPress={() => setSelectedWeek(wk)}
                style={[
                  styles.weekCell,
                  {
                    backgroundColor: active ? t.actionFill : t.plane,
                    borderColor: active ? t.actionFill : t.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPE.label,
                    { color: active ? t.onFill : t.fg, fontSize: 13 },
                  ]}
                  allowFontScaling={false}
                >
                  W{wk}
                </Text>
                <View
                  style={[
                    styles.weekProgTrack,
                    { backgroundColor: active ? 'rgba(255,255,255,0.28)' : t.hairline },
                  ]}
                >
                  <View
                    style={[
                      styles.weekProgFill,
                      {
                        width: `${wkPct}%`,
                        backgroundColor: active ? t.onFill : t.railAccent,
                      },
                    ]}
                  />
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      ) : null}

      {/* Day List Aligned to Shared 64dp Date Column */}
      <View>
        {weekDays.map((day) => {
          const dayBlocks = wsBlocks.filter((b) => b.day_index === day);
          const done = dayBlocks.filter((b) => b.status === 'DONE').length;
          const isToday = day === todayDayIndex;
          const isCleared = dayBlocks.length > 0 && done === dayBlocks.length;
          const hasOverdue =
            startsInDays === 0 &&
            day < todayDayIndex &&
            dayBlocks.some((b) => b.status === 'PENDING');

          return (
            <View
              key={day}
              style={[
                styles.dayRow,
                { borderBottomColor: t.hairline, backgroundColor: t.bg },
              ]}
            >
              {/* 64dp Date Numeral Column */}
              <View style={styles.dateNumCol}>
                <Text
                  style={[
                    TYPE.numeral,
                    { color: isToday ? t.nowText : isCleared ? t.actionText : t.fg },
                  ]}
                  allowFontScaling={false}
                >
                  {getDayNumeral(ws?.start_date, day)}
                </Text>
                <Text
                  style={[TYPE.label, { color: t.inkMuted, fontSize: 10, lineHeight: 12 }]}
                  allowFontScaling={false}
                >
                  D{day}
                </Text>
              </View>

              <View
                style={[
                  styles.dayVertRule,
                  {
                    backgroundColor: isToday
                      ? t.nowFill
                      : isCleared
                        ? t.railAccent
                        : hasOverdue
                          ? t.nowFill
                          : t.hairline,
                  },
                ]}
              />

              <View style={styles.dayBody}>
                <Pressable
                  onPress={() => {
                    setSelectedDayIndex(day);
                    router.push('/');
                  }}
                  style={styles.dayHead}
                >
                  <View style={styles.dayHeadLeft}>
                    <Text
                      style={[
                        TYPE.label,
                        { color: isToday ? t.nowText : t.fg },
                      ]}
                    >
                      {formatWeekdayMonth(ws?.start_date, day)}
                    </Text>
                    {isCleared ? <Stamp label="CLEARED" compact tone="action" /> : null}
                    {lockedDays.includes(day) ? (
                      <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>LOCKED</Text>
                    ) : null}
                  </View>
                  <View style={styles.dayHeadRight}>
                    <Text
                      style={[
                        TYPE.label,
                        { color: isCleared ? t.actionText : t.inkMuted },
                      ]}
                    >
                      {dayBlocks.length > 0 ? `${done}/${dayBlocks.length}` : 'OPEN'}
                    </Text>
                    <ChevronRight size={16} strokeWidth={2} color={t.inkMuted} />
                  </View>
                </Pressable>
                {isCleared ? (
                  <MangaHalftoneBand color={t.actionFill} height={8} rows={2} opacity={0.14} />
                ) : null}

                {dayBlocks.length > 0 ? (
                  <View style={styles.dayItems}>
                    {dayBlocks.map((blk: DbStudyBlockRow) => {
                      const isRev = blk.block_kind === 'REVISION';
                      const isDone = blk.status === 'DONE';
                      return (
                        <View key={blk.id} style={styles.dayItemRow}>
                          {isDone ? (
                            <Check size={15} strokeWidth={2.6} color={t.actionText} />
                          ) : isRev ? (
                            <RotateCcw size={14} strokeWidth={2.2} color={t.nowText} />
                          ) : (
                            <Square size={14} strokeWidth={2} color={t.inkMuted} />
                          )}
                          <Text
                            style={[
                              TYPE.bodyMuted,
                              {
                                flex: 1,
                                color: isDone ? t.inkMuted : t.fg,
                                textDecorationLine: isDone ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {isRev ? 'Review: ' : ''}
                            {(() => {
                              const rawPts = blk.points_json ?? blk.target_subtopics_json;
                              if (rawPts && /\(\s*2 points\s*\)$/i.test(blk.title)) {
                                try {
                                  const arr = JSON.parse(rawPts);
                                  if (Array.isArray(arr) && arr.length === 2) {
                                    return `${arr[0]} · ${arr[1]}`;
                                  }
                                } catch {
                                  // fallback to title
                                }
                              }
                              return blk.title
                                .replace(/^Review:\s*/i, '')
                                .replace(/\s*\+\s*typing\s*$/i, '');
                            })()}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
      <View style={{ paddingHorizontal: GRID.outerMargin, paddingTop: 14, paddingBottom: 8 }}>
        <PrimaryButton
          label="+ Add study"
          icon={<Plus size={16} strokeWidth={2.2} color={t.onFill} />}
          onPress={() => {
            openAddStudy({
              onWriteOwn: () => setBlockEditorDay(selectedDayIndex),
            });
          }}
        />
      </View>
      </ScrollView>

      <Sheet
        visible={activePlanMenu !== null}
        title={activePlanMenu?.kind === 'PLAN' ? activePlanMenu.name : activePlanMenu?.label ?? 'PLAN'}
        contentPadding
        onClose={() => setActivePlanMenu(null)}
      >
        <View style={{ gap: 10 }}>
          {activePlanMenu?.kind === 'PLAN' ? (
            <OutlineButton
              label="Edit start & finish dates"
              icon={<Calendar size={16} strokeWidth={2} color={t.fg} />}
              onPress={() => {
                const target = activePlanMenu;
                setActivePlanMenu(null);
                setChangeStartDraft(target.startDate || todayIso);
                setChangeDateDraft(target.targetDate >= todayIso ? target.targetDate : todayIso);
                setChangeDatePlanId(target.id);
              }}
            />
          ) : null}
          <OutlineButton
            label="Remove"
            variant="now"
            onPress={() => {
              const target = activePlanMenu;
              setActivePlanMenu(null);
              if (!target) return;
              if (target.kind === 'PLAN') {
                removeStudyPlan(target.id);
              } else {
                removePendingSessionGroup(target.blockIds, target.label);
              }
            }}
          />
        </View>
      </Sheet>

      {/* Progress Check Sheet — Subject-Grouped Topic Tally Grid + 64dp Column */}
      <Sheet
        visible={showAuditSheet}
        title="PROGRESS CHECK"
        subtitle={`${audit.scheduledCount}/${audit.totalTopics} scheduled · ${audit.unscheduledTopics.length} missing`}
        onClose={() => setShowAuditSheet(false)}
      >
        <ScrollView contentContainerStyle={styles.auditSheetBody}>
          {subjectTallyGroups.map((grp) => (
            <View
              key={grp.subject}
              style={[styles.auditGroupRow, { borderBottomColor: t.hairline }]}
            >
              <View style={styles.auditCountCol}>
                <Text
                  style={[
                    TYPE.numeral,
                    { fontSize: 24, lineHeight: 26, color: grp.done === grp.total && grp.total > 0 ? t.actionText : t.fg },
                  ]}
                  allowFontScaling={false}
                >
                  {grp.done}
                </Text>
                <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, lineHeight: 12 }]}>
                  /{grp.total}
                </Text>
              </View>
              <View style={[styles.coverageRule, { backgroundColor: t.hairline }]} />
              <View style={styles.flex1}>
                <Text style={[TYPE.body, { color: t.fg, marginBottom: 6 }]}>
                  {grp.subject}
                </Text>
                <SkiaMasteryMatrix
                  items={grp.cells.map((st, idx): MatrixCellItem => ({
                    id: `${grp.subject}_${idx}`,
                    label: `${grp.subject} #${idx + 1}`,
                    state: st === 'done' ? 'done' : st === 'now' ? 'now' : 'todo',
                  }))}
                  columns={10}
                  cellSize={14}
                  gap={3}
                />
              </View>
            </View>
          ))}

          <View style={styles.auditMetaWrap}>
            <View style={[styles.auditMetaRow, { borderBottomColor: t.hairline }]}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>REVISIONS QUEUED</Text>
              <Text style={[TYPE.label, { color: t.fg }]}>
                {audit.pendingRevisions.length} (+3D / +7D)
              </Text>
            </View>
            <View style={[styles.auditMetaRow, { borderBottomColor: t.hairline }]}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>EST. FINISH</Text>
              <Text style={[TYPE.label, { color: t.fg }]}>
                DAY {audit.estimatedFinishDay} · {finishDateLabel}
              </Text>
            </View>
            {audit.daysDeltaVsExam !== null ? (
              <Text
                style={[
                  TYPE.bodyMuted,
                  { color: audit.daysDeltaVsExam >= 0 ? t.actionText : t.nowText, marginTop: 6 },
                ]}
              >
                {audit.daysDeltaVsExam >= 0
                  ? `${audit.daysDeltaVsExam} days before your target date.`
                  : `${Math.abs(audit.daysDeltaVsExam)} days past your target date.`}
              </Text>
            ) : null}
          </View>

          <View style={styles.auditActions}>
            {audit.unscheduledTopics.length > 0 ? (
              <PrimaryButton
                label={`Schedule ${audit.unscheduledTopics.length} missing topics`}
                icon={<Plus size={16} strokeWidth={2.2} color={t.onFill} />}
                onPress={() => {
                  scheduleUnscheduledTopics();
                  setShowAuditSheet(false);
                }}
              />
            ) : null}
            <OutlineButton
              label="Rebuild pending in order"
              height={GRID.ctaHeight}
              icon={<RefreshCw size={15} strokeWidth={2} color={t.fg} />}
              onPress={handleConfirmRebuild}
            />
            <View style={{ marginTop: 8, gap: 6 }}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                RE-SPREAD REMAINING TOPICS (DAYS)
              </Text>
              <View style={styles.row2}>
                <TextInput
                  value={respreadDaysDraft}
                  onChangeText={setRespreadDaysDraft}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  accessibilityLabel="Number of days to re-spread plan"
                  placeholder="30"
                  placeholderTextColor={t.inkMuted}
                  style={[
                    styles.input,
                    styles.flex1,
                    { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                  ]}
                />
                <OutlineButton
                  label="Re-spread"
                  variant="action"
                  height={48}
                  onPress={() => {
                    const days = parseInt(respreadDaysDraft, 10);
                    if (!Number.isFinite(days) || days < 7 || days > 365) {
                      showKuonAlert('Invalid days', 'Enter a number between 7 and 365.');
                      return;
                    }
                    showKuonAlert(
                      'Re-spread remaining plan?',
                      `Rewrites upcoming unfinished auto-scheduled sessions across ${days} days. Done and custom sessions stay untouched, and you can Undo immediately after.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Re-spread',
                          onPress: () => {
                            respreadRemainingPlan({ totalDays: days });
                            setShowAuditSheet(false);
                          },
                        },
                      ],
                    );
                  }}
                />
              </View>
            </View>
          </View>
        </ScrollView>
      </Sheet>

      <Sheet
        visible={showStartDateSheet}
        title="Start date"
        subtitle="Shifts Day 1. Done logs stay."
        onClose={() => setShowStartDateSheet(false)}
      >
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <SimpleCalendarPicker
            selectedDate={wsStartDraft || todayIso}
            minDate={addDays(todayIso, -180)}
            onSelectDate={(iso) => setWsStartDraft(iso)}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <OutlineButton
              label="Today"
              onPress={() => setWsStartDraft(todayIso)}
              style={{ minWidth: 92 }}
            />
            <PrimaryButton
              label={`Start ${formatFriendlyDate(wsStartDraft || todayIso)}`}
              onPress={() => {
                setWorkspaceStartDate(wsStartDraft || todayIso);
                setShowStartDateSheet(false);
              }}
              style={styles.flex1}
            />
          </View>
        </ScrollView>
      </Sheet>

      <Sheet
        visible={changeDatePlanId !== null}
        title="EDIT PLAN DATES"
        onClose={() => setChangeDatePlanId(null)}
      >
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            START DATE · {formatFriendlyDate(changeStartDraft || todayIso)}
          </Text>
          <SimpleCalendarPicker
            selectedDate={changeStartDraft || todayIso}
            minDate={addDays(todayIso, -180)}
            onSelectDate={(iso) => {
              setChangeStartDraft(iso);
              if (changeDateDraft && changeDateDraft < iso) setChangeDateDraft(iso);
            }}
          />
          <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 8 }]}>
            FINISH DATE · {formatFriendlyDate(changeDateDraft || todayIso)}
          </Text>
          <SimpleCalendarPicker
            selectedDate={changeDateDraft || todayIso}
            minDate={changeStartDraft || todayIso}
            onSelectDate={(iso) => setChangeDateDraft(iso)}
          />
          <PrimaryButton
            label={`Save (${formatFriendlyDate(changeStartDraft || todayIso)} → ${formatFriendlyDate(changeDateDraft || todayIso)})`}
            onPress={() => {
              if (changeDatePlanId && changeDateDraft) {
                const startIso = changeStartDraft || todayIso;
                changeStudyPlanDates(
                  changeDatePlanId,
                  startIso,
                  changeDateDraft >= startIso ? changeDateDraft : startIso,
                );
              }
              setChangeDatePlanId(null);
            }}
          />
        </ScrollView>
      </Sheet>

      <Sheet
        visible={showPlanMenu}
        title="PLAN OPTIONS"
        onClose={() => setShowPlanMenu(false)}
      >
        <View style={styles.sheetBody}>
          <OutlineButton
            label={ws?.exam_date ? `Exam date · ${formatFriendlyDate(ws.exam_date)}` : 'Set exam date'}
            icon={<Calendar size={16} strokeWidth={2} color={t.fg} />}
            onPress={() => {
              setShowPlanMenu(false);
              setExamDateDraft(ws?.exam_date && ws.exam_date >= todayIso ? ws.exam_date : todayIso);
              setExamDateError(null);
              setShowTargetSheet(true);
            }}
          />
          <OutlineButton
            label={
              isNursing && nursingSemCounts
                ? `Progress check (${nursingSemCounts.donePoints} of ${nursingSemCounts.totalPoints} points)`
                : `Progress check (${audit.doneTopics} of ${audit.totalTopics} done)`
            }
            icon={<ShieldCheck size={16} strokeWidth={2} color={t.actionText} />}
            onPress={() => {
              setShowPlanMenu(false);
              setShowAuditSheet(true);
            }}
          />
          <OutlineButton
            label="Progress & practice"
            onPress={() => {
              setShowPlanMenu(false);
              setShowProgressSheet(true);
            }}
          />
          <OutlineButton
            label="Adjust schedule"
            variant="action"
            onPress={() => {
              setShowPlanMenu(false);
              setShowAdaptiveSheet(true);
            }}
          />
          <OutlineButton
            label="One topic per subject"
            icon={<RefreshCw size={16} strokeWidth={2} color={t.fg} />}
            onPress={() => {
              setShowPlanMenu(false);
              setShowRealignSheet(true);
            }}
          />
          <OutlineButton
            label="Exam sheet poster"
            onPress={() => {
              setShowPlanMenu(false);
              openExamSheet();
            }}
          />
        </View>
      </Sheet>

      <Sheet
        visible={showTargetSheet}
        title="TARGET EXAM DATE"
        onClose={() => {
          setExamDateError(null);
          setShowTargetSheet(false);
        }}
      >
        <View style={styles.sheetBody}>
          <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
            Optional. Pick your exam date so Kuon can show whether your plan finishes on time.
          </Text>
          <SimpleCalendarPicker
            selectedDate={examDateDraft || todayIso}
            minDate={todayIso}
            onSelectDate={(iso) => {
              setExamDateDraft(iso);
              setExamDateError(null);
            }}
          />
          {examDateError ? (
            <Text style={[TYPE.meta, { color: t.nowText }]}>{examDateError}</Text>
          ) : null}
          <View style={styles.row2}>
            <PrimaryButton
              label={examDateDraft ? `Save ${formatFriendlyDate(examDateDraft)}` : 'Save'}
              onPress={handleSaveExamDate}
              style={styles.flex1}
            />
            <OutlineButton
              label="Clear"
              height={GRID.ctaHeight}
              onPress={() => {
                setExamDateError(null);
                setWorkspaceExamDate(null);
                setShowTargetSheet(false);
              }}
              style={styles.flex1}
            />
          </View>
        </View>
      </Sheet>

      <StudyBlockEditorSheet
        visible={blockEditorDay !== null}
        mode="CREATE"
        defaultDayIndex={blockEditorDay ?? selectedDayIndex}
        subjects={subjects}
        block={null}
        onClose={() => setBlockEditorDay(null)}
      />

      <Sheet
        visible={showProgressSheet}
        title="PROGRESS & PRACTICE"
        onClose={() => setShowProgressSheet(false)}
      >
        <View style={styles.sheetBody}>
          <MasteryDashboardCard />
        </View>
      </Sheet>

      <FinishClassTestSheet
        visible={showFinishTestSheet}
        activeMode={activeClassTestMode}
        onClose={() => setShowFinishTestSheet(false)}
      />

      <AdaptivePlanSheet
        visible={showAdaptiveSheet}
        onClose={() => setShowAdaptiveSheet(false)}
      />

      <Sheet
        visible={showEditWeekSheet}
        title="EDIT WEEK"
        subtitle="Changes only future pending tasks"
        onClose={() => setShowEditWeekSheet(false)}
      >
        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <WeeklyTimetableGrid
            subjects={subjects}
            mathsHeroEnabled={Boolean(
              parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm).mathsHeroEnabled,
            )}
            mathsHeroWeekdays={
              parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm).mathsHeroWeekdays
            }
            value={weekDraft}
            onChange={setWeekDraft}
          />
          <PrimaryButton
            label="Save week"
            onPress={() => {
              if (
                weekDraft.weeklyStudyMode === 'WEEKLY_TIMETABLE' &&
                allSubjectsPaused(subjects, weekDraft.subjectWeekdays)
              ) {
                showKuonAlert(
                  'Pick at least one weekday',
                  'Assign at least one weekday to a subject before saving.',
                );
                return;
              }
              updateWeeklyTimetable({
                ...weekDraft,
                lockedDays: [...lockedDays],
              });
              setShowEditWeekSheet(false);
            }}
          />
        </ScrollView>
      </Sheet>

      <Sheet
        visible={showRealignSheet}
        title="ONE TOPIC PER SUBJECT"
        subtitle="Max 1 topic per subject each day"
        onClose={() => setShowRealignSheet(false)}
      >
        <View style={styles.sheetBody}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>SUBJECTS PER DAY</Text>
          <Segmented
            options={[
              { value: '1', label: '1 / day' },
              { value: '2', label: '2 / day' },
              { value: '3', label: '3 / day' },
            ]}
            value={String(realignSubjectsPerDay) as '1' | '2' | '3'}
            onChange={(val) => setRealignSubjectsPerDay(Number(val) as 1 | 2 | 3)}
          />
          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
            {`Keeps safe: ${wsBlocks.filter((b) => b.status === 'DONE').length} done · ${wsBlocks.filter((b) => b.status === 'PENDING' && ((b.is_locked ?? 0) === 1 || (b.is_custom ?? 0) === 1)).length} locked/custom · ${wsBlocks.filter((b) => b.status === 'PENDING' && b.block_kind === 'REVISION').length} reviews`}
          </Text>
          <PrimaryButton
            label={`Apply (${realignSubjectsPerDay} / day)`}
            onPress={() => {
              realignPlanOneTopicPerSubject(realignSubjectsPerDay);
              setShowRealignSheet(false);
            }}
          />
        </View>
      </Sheet>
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
  horizonBar: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
  },
  horizonCell: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: GRID.ruleHair,
  },
  myPlansWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  planItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: GRID.ruleHair,
    minHeight: GRID.touchMin,
  },
  planMenuBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planBtns: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  coverageBand: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  coverageNumCol: {
    width: GRID.timeColWidth,
    paddingRight: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  coverageRule: {
    width: GRID.ruleThick,
    marginRight: 12,
  },
  coverageSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  auditTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
  },
  weekStripWrap: {
    borderBottomWidth: GRID.ruleThick,
    paddingVertical: 10,
  },
  weekStripInner: {
    paddingHorizontal: GRID.outerMargin,
    gap: WEEK_CELL_GAP,
  },
  weekCell: {
    width: WEEK_CELL_WIDTH,
    height: 44,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    overflow: 'hidden',
  },
  weekProgTrack: {
    width: '100%',
    height: 5,
  },
  weekProgFill: {
    height: '100%',
  },
  listScroll: {
    paddingBottom: 36,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
    borderBottomWidth: GRID.ruleHair,
  },
  dateNumCol: {
    width: GRID.timeColWidth,
    paddingRight: 10,
    paddingTop: 14,
    alignItems: 'flex-end',
  },
  dayVertRule: {
    width: GRID.ruleThick,
    marginRight: 12,
  },
  dayBody: {
    flex: 1,
    paddingVertical: 14,
    gap: 8,
  },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  dayHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dayItems: {
    gap: 6,
  },
  dayItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addDayLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  auditSheetBody: {
    paddingBottom: 28,
  },
  auditGroupRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  auditCountCol: {
    width: GRID.timeColWidth,
    paddingRight: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  auditMetaWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
  },
  auditMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  auditActions: {
    padding: GRID.outerMargin,
    gap: 10,
  },
  sheetBody: {
    padding: GRID.outerMargin,
    gap: 12,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 48,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
});
