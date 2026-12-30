import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { TactilePressable } from '../../components/primitives/TactilePressable';
import { CardActionSheet } from '../../components/personal/CardActionSheet';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { PlanTargetSheet } from '../../components/personal/PlanTargetSheet';
import { WeeklyImportSheet } from '../../components/personal/WeeklyImportSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  buildClassTestWeeklyDays,
  isClassTestCard,
  resumeMainPlanAfterClassTest,
} from '../../core/weekly/classTestWeeklyEngine';
import {
  expandCleanOrAtomicIdsToAtomic,
  resolveMilestoneProgress,
} from '../../seeds/nursing/nursingIdBridge';
import { addDays, diffDays } from '../../core/time/studyDate';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function getMondayOf(dateIso: string): StudyDate {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const diffToMon = (dt.getDay() + 6) % 7;
  return addDays(dateIso as StudyDate, -diffToMon);
}

function formatDayHeading(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const wd = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mo = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${wd}, ${d} ${mo}`;
}

function formatRangeLabel(startIso: string, endIso: string): string {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const sDt = new Date(sy, sm - 1, sd, 12, 0, 0);
  const eDt = new Date(ey, em - 1, ed, 12, 0, 0);
  const sMo = sDt.toLocaleDateString('en-US', { month: 'short' });
  const eMo = eDt.toLocaleDateString('en-US', { month: 'short' });
  if (sy !== ey) {
    return `${sMo} ${sd}, ${sy} – ${eMo} ${ed}, ${ey}`;
  }
  return `${sMo} ${sd} – ${eMo} ${ed}`;
}

export default function PlanScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const setActiveClassTestMode = useExamStore((s) => s.setActiveClassTestMode);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const reconcileTopicMasteryOnUndo = useExamStore((s) => s.reconcileTopicMasteryOnUndo);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const openClassTest = useModalHostStore((s) => s.openClassTest);

  const { todayIso } = useLiveCalendarDate();
  const prevTodayRef = useRef(todayIso);
  const [viewMode, setViewMode] = useState<'DAY' | 'UPCOMING'>('DAY');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [peekRegularPlan, setPeekRegularPlan] = useState(false);

  useEffect(() => {
    if (prevTodayRef.current !== todayIso) {
      if (selectedDateIso === prevTodayRef.current && weekOffset === 0) {
        setSelectedDateIso(todayIso);
      }
      prevTodayRef.current = todayIso;
    }
  }, [todayIso, selectedDateIso, weekOffset]);

  const [builderVisible, setBuilderVisible] = useState(false);
  const [planTargetVisible, setPlanTargetVisible] = useState(false);
  const [importVisible, setImportVisible] = useState(false);
  const [copyVisible, setCopyVisible] = useState(false);
  const [copyTargets, setCopyTargets] = useState<Record<string, boolean>>({});
  const [actionCard, setActionCard] = useState<WeeklyCard | null>(null);
  const [finishTestVisible, setFinishTestVisible] = useState(false);
  const [convertDoneToReview, setConvertDoneToReview] = useState(false);
  const [showArchivedTests, setShowArchivedTests] = useState(false);
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const rawSelectedCards = useWeeklyStore(
    (s) => s.cardsByDate[selectedDateIso] ?? EMPTY_WEEKLY_CARDS,
  );
  const updateCard = useWeeklyStore((s) => s.updateCard);
  const removeCard = useWeeklyStore((s) => s.removeCard);
  const reorderDayCard = useWeeklyStore((s) => s.reorderDayCard);
  const moveCardToDate = useWeeklyStore((s) => s.moveCardToDate);
  const setCardState = useWeeklyStore((s) => s.setCardState);
  const undoLastCardState = useWeeklyStore((s) => s.undoLastCardState);
  const saveManualWeek = useWeeklyStore((s) => s.saveManualWeek);
  const replaceWorkspaceCardsAfterResume = useWeeklyStore(
    (s) => s.replaceWorkspaceCardsAfterResume,
  );
  const copyDayToDates = useWeeklyStore((s) => s.copyDayToDates);
  const clearDay = useWeeklyStore((s) => s.clearDay);

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const profile = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm)
        : null,
    [activeWs],
  );
  const isHer = Boolean(
    profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)),
  );
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;
  const activeClassTestMode = isHer ? (profile?.activeClassTestMode ?? null) : null;

  useEffect(() => {
    if (!activeClassTestMode && peekRegularPlan) {
      setPeekRegularPlan(false);
    }
  }, [activeClassTestMode, peekRegularPlan]);

  // Filter cards cleanly when Her Class Test Focus Mode is active.
  const filterCardsForMode = useMemo(() => {
    return (list: WeeklyCard[]): WeeklyCard[] => {
      if (!activeClassTestMode) return list;
      if (peekRegularPlan) {
        return list.filter((c) => !isClassTestCard(c, activeClassTestMode.milestoneId));
      }
      return list.filter((c) => isClassTestCard(c, activeClassTestMode.milestoneId));
    };
  }, [activeClassTestMode, peekRegularPlan]);

  const selectedCards = useMemo(
    () => filterCardsForMode(rawSelectedCards),
    [rawSelectedCards, filterCardsForMode],
  );

  // Upcoming 30-day timeline cards (for `Upcoming` view mode)
  const upcomingAgendaDays = useMemo(() => {
    const rows: Array<{ dateIso: string; cards: WeeklyCard[]; totalMins: number }> = [];
    for (let i = 0; i < 30; i += 1) {
      const iso = addDays(todayIso as StudyDate, i);
      const list = filterCardsForMode(cardsByDate[iso] ?? EMPTY_WEEKLY_CARDS);
      if (list.length > 0) {
        rows.push({
          dateIso: iso,
          cards: list,
          totalMins: list.reduce((sum, c) => sum + c.mins, 0),
        });
      }
    }
    return rows;
  }, [todayIso, cardsByDate, filterCardsForMode]);

  const nearestExamPill = useMemo(() => {
    if (!profile) return null;
    if (isHer) {
      if (!profile.semesterExamDate || profile.semesterExamDate < todayIso) return null;
      const daysLeft = diffDays(todayIso as StudyDate, profile.semesterExamDate as StudyDate);
      return `Sem ${profile.nursingSemester ?? 3} exam · ${daysLeft === 0 ? 'Today' : `${daysLeft}d left`}`;
    }
    const labels: Record<string, string> = {
      jkbank_ba: 'J&K Bank BA',
      jkssb_ja: 'JKSSB JA',
      jkpsi: 'JKP SI',
      jkp_constable: 'Constable',
    };
    const upcoming = Object.entries(profile.examDates ?? {})
      .filter((entry): entry is [string, string] => Boolean(entry[1]) && entry[1]! >= todayIso)
      .sort((a, b) => a[1].localeCompare(b[1]));
    if (upcoming.length === 0) return null;
    const [examId, dateIso] = upcoming[0];
    const daysLeft = diffDays(todayIso as StudyDate, dateIso as StudyDate);
    return `${labels[examId] ?? examId} · ${daysLeft === 0 ? 'Today' : `${daysLeft}d left`}`;
  }, [profile, isHer, todayIso]);

  const selectedDayTotalMins = useMemo(
    () => selectedCards.reduce((sum, c) => sum + c.mins, 0),
    [selectedCards],
  );
  const selectedDayDurationLabel = useMemo(() => {
    if (selectedDayTotalMins <= 0) return '';
    if (selectedDayTotalMins < 60) return `${selectedDayTotalMins} min`;
    const h = Math.floor(selectedDayTotalMins / 60);
    const m = selectedDayTotalMins % 60;
    return m === 0 ? `${h}h` : `${h}h ${m}m`;
  }, [selectedDayTotalMins]);

  const weekStartIso = useMemo(() => {
    const mon = getMondayOf(todayIso);
    return addDays(mon, weekOffset * 7);
  }, [todayIso, weekOffset]);
  const weekEndIso = addDays(weekStartIso, 6);

  const weekDays = useMemo(() => {
    return DAY_LETTERS.map((letter, idx) => {
      const dateIso = addDays(weekStartIso, idx);
      const cards = filterCardsForMode(cardsByDate[dateIso] ?? EMPTY_WEEKLY_CARDS);
      const doneCnt = cards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
      const pendingCnt = cards.filter((c) => c.state === 'PENDING').length;
      const allDone = cards.length > 0 && doneCnt > 0 && pendingCnt === 0;
      return {
        dateIso,
        letter,
        dayNum: Number(dateIso.slice(8, 10)),
        count: cards.length,
        allDone,
        isToday: dateIso === todayIso,
      };
    });
  }, [weekStartIso, cardsByDate, todayIso, filterCardsForMode]);

  const selectedDayDone = useMemo(() => {
    const doneCnt = selectedCards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
    const pendingCnt = selectedCards.filter((c) => c.state === 'PENDING').length;
    return selectedCards.length > 0 && doneCnt > 0 && pendingCnt === 0;
  }, [selectedCards]);

  const nursingSemester = (profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  const allHerTests = useMemo(() => {
    if (!isHer) return [];
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    return examMilestones
      .filter(
        (m) =>
          m.workspace_id === activeWorkspaceId &&
          (m.semester ?? 3) === nursingSemester,
      )
      .sort((a, b) => a.exam_date.localeCompare(b.exam_date))
      .map((m) => {
        let ids: string[] = [];
        try {
          const p = JSON.parse(m.unit_topic_ids_json);
          if (Array.isArray(p)) ids = p;
        } catch {
          ids = [];
        }
        const prog = resolveMilestoneProgress(ids, doneIds);
        return {
          id: m.id,
          title: m.title,
          status: m.status,
          examDate: m.exam_date,
          daysLeft: diffDays(todayIso as StudyDate, m.exam_date as StudyDate),
          done: prog.done,
          total: prog.total,
          leftIds: prog.leftIds,
        };
      });
  }, [isHer, examMilestones, activeWorkspaceId, nursingSemester, canonicalTopics, todayIso]);

  const activeHerTests = useMemo(
    () => allHerTests.filter((m) => m.status === 'ACTIVE'),
    [allHerTests],
  );
  const archivedHerTests = useMemo(
    () => allHerTests.filter((m) => m.status !== 'ACTIVE'),
    [allHerTests],
  );
  const herTests = showArchivedTests ? [...activeHerTests, ...archivedHerTests] : activeHerTests;

  const pausedDaysCount = useMemo(() => {
    if (!activeClassTestMode) return 0;
    return Math.max(0, diffDays(activeClassTestMode.startedAtDate as StudyDate, todayIso as StudyDate));
  }, [activeClassTestMode, todayIso]);

  const handleStartClassTestFocus = (ms: {
    id: string;
    title: string;
    examDate: string;
    leftIds: string[];
  }) => {
    const atomicIds = expandCleanOrAtomicIdsToAtomic(ms.leftIds);
    const topicById = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
    const items = atomicIds.map((id) => {
      const ct = topicById.get(id);
      return {
        id,
        title: ct?.title ?? id,
        subject: ct?.subject ?? 'Class Test',
        mins: Math.max(25, Math.min(90, Math.round((ct?.est_hours ?? 0.75) * 60))),
      };
    });
    const result = buildClassTestWeeklyDays({
      workspaceId: activeWorkspaceId,
      milestoneId: ms.id,
      title: ms.title,
      testDateIso: ms.examDate,
      todayIso,
      dailyTasks: 3,
      items,
      existingCardsByDate: cardsByDate,
    });
    replaceWorkspaceCardsAfterResume(result.days);
    setActiveClassTestMode({
      milestoneId: ms.id,
      title: ms.title,
      kind: 'CLASS_TEST',
      testDate: ms.examDate,
      startedAtDate: todayIso,
      pausedFromDayIndex: 0,
      topicIds: atomicIds,
    });
    setPeekRegularPlan(false);
    setSelectedDateIso(todayIso);
    setWeekOffset(0);
    triggerHaptic('success');
    showToastWithUndo(
      `Focus mode started: ${result.cardCount} tasks across ${result.dayCount} days`,
    );
  };

  const handleConfirmFinishClassTest = () => {
    if (!activeClassTestMode) return;
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    const result = resumeMainPlanAfterClassTest({
      cardsByDate,
      activeMode: activeClassTestMode,
      todayIso,
      doneTopicIds: doneIds,
      convertDoneToRevision: convertDoneToReview,
    });
    replaceWorkspaceCardsAfterResume(result.days);
    setActiveClassTestMode(null);
    setFinishTestVisible(false);
    setPeekRegularPlan(false);
    setConvertDoneToReview(false);
    triggerHaptic('success');
    showToastWithUndo(
      result.pausedDays > 0
        ? `Regular plan resumed (+${result.pausedDays}d shifted, 0 overdue)`
        : 'Regular plan resumed',
    );
  };

  const handleShiftWeek = (delta: number) => {
    triggerHaptic('selection');
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    if (nextOffset === 0) {
      setSelectedDateIso(todayIso);
    } else {
      const prevMon = getMondayOf(selectedDateIso);
      const dayIdx = Math.max(0, Math.min(6, diffDays(prevMon, selectedDateIso as StudyDate)));
      setSelectedDateIso(addDays(getMondayOf(todayIso), nextOffset * 7 + dayIdx));
    }
  };

  const handleClearDay = () => {
    if (selectedCards.length === 0) return;
    showKuonAlert(
      'Clear this day?',
      `Remove all ${selectedCards.length} tasks from ${formatDayHeading(selectedDateIso)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear day',
          style: 'destructive',
          onPress: () => {
            const snapshot = [...selectedCards];
            const removedTopics = snapshot
              .filter((c) => c.topicId && c.state === 'DONE')
              .map((c) => ({ topicId: c.topicId!, cardId: c.id }));
            if (activeClassTestMode) {
              const keptRegular = rawSelectedCards.filter(
                (c) => !isClassTestCard(c, activeClassTestMode.milestoneId),
              );
              for (const c of snapshot) {
                if (c.logBlockId) removeExternalStudyBlock(c.logBlockId);
              }
              saveManualWeek({ [selectedDateIso]: keptRegular });
            } else {
              clearDay(selectedDateIso).forEach((blkId) => removeExternalStudyBlock(blkId));
            }
            for (const rt of removedTopics) {
              reconcileTopicMasteryOnUndo(rt.topicId, hasOtherDoneCards(rt.topicId, rt.cardId));
            }
            triggerHaptic('selection');
            showToastWithUndo(`Cleared ${formatDayHeading(selectedDateIso)}`, () => {
              const restoreList = activeClassTestMode
                ? [
                    ...rawSelectedCards.filter(
                      (c) => !isClassTestCard(c, activeClassTestMode.milestoneId),
                    ),
                    ...snapshot,
                  ]
                : snapshot;
              saveManualWeek({ [selectedDateIso]: restoreList });
              for (const c of snapshot) {
                if ((c.state === 'DONE' || c.state === 'STUDIED') && c.logBlockId) {
                  logExternalStudyBlock({
                    id: c.logBlockId,
                    title: c.title,
                    subject: c.subject,
                    mins: c.mins,
                    topicId: c.topicId,
                    markTopicDone: c.state === 'DONE',
                    completedAtDateIso: selectedDateIso,
                  });
                }
              }
            });
          },
        },
      ],
    );
  };

  const handleConfirmCopy = () => {
    const targets = Object.entries(copyTargets)
      .filter(([, on]) => on)
      .map(([d]) => d);
    if (targets.length === 0) return;
    const count = copyDayToDates(selectedDateIso, targets);
    triggerHaptic('success');
    setCopyTargets({});
    setCopyVisible(false);
    showToastWithUndo(`Copied to ${count} ${count === 1 ? 'day' : 'days'}`);
  };

  const hasOtherDoneCards = (topicId: string, excludeCardId: string): boolean => {
    for (const list of Object.values(cardsByDate)) {
      for (const c of list) {
        if (c.id !== excludeCardId && c.topicId === topicId && c.state === 'DONE') {
          return true;
        }
      }
    }
    return false;
  };

  const hasOtherPendingCards = (topicId: string, excludeCardId: string): boolean => {
    for (const list of Object.values(cardsByDate)) {
      for (const c of list) {
        if (c.id !== excludeCardId && c.topicId === topicId && c.state === 'PENDING') {
          return true;
        }
      }
    }
    return false;
  };

  const handleCardSetState = (
    dateIso: string,
    card: WeeklyCard,
    nextState: WeeklyCardState,
  ) => {
    const prevState = card.state;
    const prevLogBlockId = card.logBlockId ?? null;
    const prevWasLogged = prevState === 'DONE' || prevState === 'STUDIED';
    const logBlockId =
      nextState === 'DONE' || nextState === 'STUDIED'
        ? `snap_${dateIso}_${card.id}_${nextState}_${Date.now().toString(36)}`
        : null;
    setCardState(dateIso, card.id, nextState, { logBlockId });
    if (nextState === 'DONE' || nextState === 'STUDIED') {
      const shouldMarkTopicDone =
        nextState === 'DONE' &&
        (!card.topicId || !hasOtherPendingCards(card.topicId, card.id));
      logExternalStudyBlock({
        id: logBlockId!,
        title: card.title,
        subject: card.subject,
        mins: card.mins,
        topicId: card.topicId,
        markTopicDone: shouldMarkTopicDone,
        completedAtDateIso: dateIso,
      });
      setSlashKeys((prev) => ({ ...prev, [card.id]: Date.now() }));
      triggerHaptic('success');
      showToastWithUndo(
        `${nextState === 'DONE' ? 'Done' : 'Studied part'}: ${card.title}`,
        () => {
          const undone = undoLastCardState();
          if (undone?.insertedBlockId) removeExternalStudyBlock(undone.insertedBlockId);
          if (prevWasLogged && prevLogBlockId) {
            logExternalStudyBlock({
              id: prevLogBlockId,
              title: card.title,
              subject: card.subject,
              mins: card.mins,
              topicId: card.topicId,
              markTopicDone:
                prevState === 'DONE' &&
                (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
              completedAtDateIso: dateIso,
            });
          } else if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
        },
      );
    } else if (nextState === 'PENDING' || nextState === 'SKIPPED') {
      if (prevLogBlockId) removeExternalStudyBlock(prevLogBlockId);
      if (card.topicId) {
        reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
      }
      triggerHaptic('selection');
      showToastWithUndo(
        nextState === 'SKIPPED' ? `Skipped: ${card.title}` : `Reopened: ${card.title}`,
        () => {
          undoLastCardState();
          if (prevWasLogged && prevLogBlockId) {
            logExternalStudyBlock({
              id: prevLogBlockId,
              title: card.title,
              subject: card.subject,
              mins: card.mins,
              topicId: card.topicId,
              markTopicDone:
                prevState === 'DONE' &&
                (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
              completedAtDateIso: dateIso,
            });
          }
        },
      );
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      {/* Calm Stationery Header with ONE primary action */}
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.pageTitle, { color: t.fg }]}>Plan</Text>
          {nearestExamPill ? (
            <Text style={[styles.examCountdownSub, { color: accentText }]}>
              {nearestExamPill}
            </Text>
          ) : null}
        </View>
        <TactilePressable
          onPress={() => {
            triggerHaptic('selection');
            setPlanTargetVisible(true);
          }}
          accessibilityLabel="Plan automatically"
          style={[styles.primaryPill, { backgroundColor: accentFill }]}
        >
          <Text style={[styles.primaryPillText, { color: t.onFill }]}>
            Plan automatically
          </Text>
        </TactilePressable>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Her Class Test Focus Mode banner + read-only peek switch */}
        {activeClassTestMode ? (
          <View
            style={[
              styles.focusBanner,
              { backgroundColor: t.accentSoft, borderColor: t.nowFill },
            ]}
          >
            <View style={styles.flex}>
              <Text style={[styles.focusTitle, { color: t.fg }]}>
                {peekRegularPlan
                  ? `Viewing paused regular plan`
                  : `Class test: ${activeClassTestMode.title}`}
              </Text>
              <Text style={[styles.focusSub, { color: t.inkMuted }]}>
                {peekRegularPlan
                  ? 'Read-only preview while test mode is active.'
                  : 'Regular plan paused until test finishes.'}
              </Text>
            </View>
            <View style={styles.focusBtns}>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setPeekRegularPlan((v) => !v);
                }}
                accessibilityRole="button"
                style={[styles.focusGhostBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.focusGhostText, { color: t.fg }]}>
                  {peekRegularPlan ? 'Back to test' : 'Peek regular'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setConvertDoneToReview(false);
                  setFinishTestVisible(true);
                }}
                accessibilityRole="button"
                style={[styles.focusFinishBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.focusFinishText, { color: t.onFill }]}>
                  Finish
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Day | Upcoming segmented switcher */}
        <View
          style={[
            styles.modeToggle,
            { backgroundColor: t.plane, borderColor: t.hairline },
          ]}
        >
          {(['DAY', 'UPCOMING'] as const).map((mode) => {
            const active = viewMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => {
                  triggerHaptic('selection');
                  setViewMode(mode);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.modePill,
                  active && { backgroundColor: accentFill },
                ]}
              >
                <Text
                  style={[
                    styles.modePillText,
                    { color: active ? t.onFill : t.fg },
                  ]}
                >
                  {mode === 'DAY' ? 'Day' : 'Upcoming'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {viewMode === 'DAY' ? (
          <>
            {/* Week range navigation */}
            <View style={styles.weekNav}>
              <Pressable
                onPress={() => handleShiftWeek(-1)}
                accessibilityRole="button"
                accessibilityLabel="Previous week"
                style={[styles.navArrow, { backgroundColor: t.plane, borderColor: t.hairline }]}
              >
                <ChevronLeft size={18} color={t.fg} strokeWidth={1.9} />
              </Pressable>
              <View style={styles.weekCenter}>
                <Text style={[styles.weekLabel, { color: t.fg }]}>
                  {formatRangeLabel(weekStartIso, weekEndIso)}
                </Text>
                {weekOffset !== 0 ? (
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setWeekOffset(0);
                      setSelectedDateIso(todayIso);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.jumpText, { color: accentText }]}>
                      Back to this week
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={() => handleShiftWeek(1)}
                accessibilityRole="button"
                accessibilityLabel="Next week"
                style={[styles.navArrow, { backgroundColor: t.plane, borderColor: t.hairline }]}
              >
                <ChevronRight size={18} color={t.fg} strokeWidth={1.9} />
              </Pressable>
            </View>

            {/* 7-day selector strip */}
            <View
              style={[
                styles.stripCard,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              {weekDays.map((day, idx) => {
                const sel = day.dateIso === selectedDateIso;
                return (
                  <Pressable
                    key={day.dateIso}
                    onPress={() => {
                      triggerHaptic('selection');
                      setSelectedDateIso(day.dateIso);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sel }}
                    style={[
                      styles.dayPill,
                      idx > 0 && { borderLeftWidth: 1, borderLeftColor: t.hairline },
                      {
                        backgroundColor: sel
                          ? accentFill
                          : day.isToday
                            ? t.accentSoft
                            : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayLetter,
                        { color: sel ? t.onFill : day.isToday ? accentText : t.inkMuted },
                      ]}
                    >
                      {day.letter}
                    </Text>
                    <Text
                      style={[
                        styles.dayNum,
                        { color: sel ? t.onFill : t.fg },
                      ]}
                    >
                      {day.dayNum}
                    </Text>
                    <Text
                      style={[
                        styles.dayCount,
                        { color: sel ? t.onFill : day.count > 0 ? t.fg : t.inkMuted },
                      ]}
                    >
                      {day.count > 0 ? day.count : '·'}
                    </Text>
                    {day.allDone && !sel ? (
                      <View style={[styles.doneCheck, { backgroundColor: accentFill }]}>
                        <Check size={8} color={t.onFill} strokeWidth={3.5} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Selected day header */}
            <View style={styles.dayHeaderRow}>
              <View style={styles.dayTitleWrap}>
                <Text style={[styles.dayHeading, { color: t.fg }]}>
                  {formatDayHeading(selectedDateIso)}
                </Text>
                {selectedCards.length > 0 ? (
                  <Text style={[styles.dayMetaMins, { color: t.inkMuted }]}>
                    {selectedCards.length} {selectedCards.length === 1 ? 'task' : 'tasks'}
                    {selectedDayDurationLabel ? ` · ${selectedDayDurationLabel}` : ''}
                  </Text>
                ) : null}
                {selectedDayDone && isHer ? (
                  <MangaHankoStamp size={22} color={t.isDark ? t.nowText : t.nowFill} />
                ) : null}
              </View>
              {selectedCards.length > 0 && !peekRegularPlan ? (
                <View style={styles.dayHeaderActions}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setCopyTargets({});
                      setCopyVisible(true);
                    }}
                    accessibilityRole="button"
                    style={styles.textActionBtn}
                  >
                    <Copy size={13} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.textAction, { color: t.inkMuted }]}>Copy</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleClearDay}
                    accessibilityRole="button"
                    style={styles.textActionBtn}
                  >
                    <Trash2 size={13} color={t.nowText} strokeWidth={1.9} />
                    <Text style={[styles.textAction, { color: t.nowText }]}>Clear</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Selected day card list */}
            <View
              style={[
                styles.paperCard,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              {selectedCards.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyTitle, { color: t.fg }]}>
                    Nothing planned for this day
                  </Text>
                  <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                    Tap Plan automatically or add a task below.
                  </Text>
                </View>
              ) : (
                selectedCards.map((card, idx) => {
                  const isDone = card.state === 'DONE';
                  const isStudied = card.state === 'STUDIED';
                  const isSkipped = card.state === 'SKIPPED';
                  return (
                    <View
                      key={card.id}
                      style={[
                        styles.cardRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                        {
                          backgroundColor: isDone
                            ? t.successSoft
                            : isStudied
                              ? t.accentSoft
                              : 'transparent',
                          opacity: isSkipped ? 0.55 : 1,
                        },
                      ]}
                    >
                      <MangaHandTick
                        checked={isDone}
                        partial={isStudied}
                        tone={isHer ? 'now' : 'action'}
                        size={25}
                        accessibilityLabel={`Toggle ${card.title}`}
                        onPress={() => {
                          if (peekRegularPlan) return;
                          handleCardSetState(
                            selectedDateIso,
                            card,
                            isDone || isStudied ? 'PENDING' : 'DONE',
                          );
                        }}
                      />
                      <Pressable
                        onPress={() => {
                          if (peekRegularPlan) return;
                          triggerHaptic('selection');
                          setActionCard(card);
                        }}
                        accessibilityRole="button"
                        style={styles.cardBody}
                      >
                        <Text
                          style={[
                            styles.cardTitle,
                            {
                              color: isDone || isSkipped ? t.inkMuted : t.fg,
                              textDecorationLine: isDone ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {card.title}
                        </Text>
                        <Text style={[styles.durText, { color: t.inkMuted }]}>
                          {card.subject} · {card.mins} min
                          {isStudied ? ' · Part done' : isSkipped ? ' · Skipped' : ''}
                        </Text>
                      </Pressable>
                      <LocalInkSlash
                        triggerKey={slashKeys[card.id] ?? 0}
                        surface={t.isDark ? 'dark' : 'light'}
                      />
                    </View>
                  );
                })
              )}
            </View>

            {!peekRegularPlan ? (
              <TactilePressable
                onPress={() => {
                  triggerHaptic('selection');
                  setBuilderVisible(true);
                }}
                accessibilityLabel="Add to day"
                style={[
                  styles.addBtn,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <Plus size={16} color={t.inkMuted} strokeWidth={2} />
                <Text style={[styles.addBtnText, { color: t.inkMuted }]}>
                  Add to {formatDayHeading(selectedDateIso)}
                </Text>
              </TactilePressable>
            ) : null}
          </>
        ) : (
          /* Upcoming 30-day agenda timeline */
          <View style={styles.agendaWrap}>
            {upcomingAgendaDays.length === 0 ? (
              <View
                style={[
                  styles.paperCard,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyTitle, { color: t.fg }]}>
                    No upcoming tasks yet
                  </Text>
                  <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                    Use Plan automatically to spread your syllabus across upcoming days.
                  </Text>
                </View>
              </View>
            ) : (
              upcomingAgendaDays.map((day) => {
                const doneCnt = day.cards.filter(
                  (c) => c.state === 'DONE' || c.state === 'STUDIED',
                ).length;
                const h = Math.floor(day.totalMins / 60);
                const m = day.totalMins % 60;
                const durLabel =
                  day.totalMins < 60
                    ? `${day.totalMins} min`
                    : m === 0
                      ? `${h}h`
                      : `${h}h ${m}m`;
                return (
                  <View
                    key={day.dateIso}
                    style={[
                      styles.paperCard,
                      { backgroundColor: t.plane, borderColor: t.hairline },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setSelectedDateIso(day.dateIso);
                        const todayMon = getMondayOf(todayIso);
                        const targetMon = getMondayOf(day.dateIso);
                        setWeekOffset(
                          Math.round(diffDays(todayMon, targetMon) / 7),
                        );
                        setViewMode('DAY');
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.agendaHead,
                        { borderBottomColor: t.hairline },
                      ]}
                    >
                      <Text style={[styles.agendaDate, { color: t.fg }]}>
                        {day.dateIso === todayIso
                          ? `Today · ${formatDayHeading(day.dateIso)}`
                          : formatDayHeading(day.dateIso)}
                      </Text>
                      <Text style={[styles.agendaMeta, { color: t.inkMuted }]}>
                        {doneCnt}/{day.cards.length} · {durLabel}
                      </Text>
                    </Pressable>
                    {day.cards.map((card, idx) => {
                      const isDone = card.state === 'DONE';
                      const isStudied = card.state === 'STUDIED';
                      return (
                        <View
                          key={card.id}
                          style={[
                            styles.agendaRow,
                            idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                          ]}
                        >
                          <MangaHandTick
                            checked={isDone}
                            partial={isStudied}
                            tone={isHer ? 'now' : 'action'}
                            size={22}
                            accessibilityLabel={`Toggle ${card.title}`}
                            onPress={() => {
                              if (peekRegularPlan) return;
                              handleCardSetState(
                                day.dateIso,
                                card,
                                isDone || isStudied ? 'PENDING' : 'DONE',
                              );
                            }}
                          />
                          <View style={styles.flex}>
                            <Text
                              style={[
                                styles.agendaTitle,
                                {
                                  color: isDone ? t.inkMuted : t.fg,
                                  textDecorationLine: isDone ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {card.title}
                            </Text>
                            <Text style={[styles.durText, { color: t.inkMuted }]}>
                              {card.subject} · {card.mins} min
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Her Class Tests section */}
        {isHer ? (
          <View style={styles.testsSection}>
            <View style={styles.dayHeaderRow}>
              <Text style={[styles.sectionTitle, { color: t.fg }]}>
                Class tests
              </Text>
              <View style={styles.testHeaderActions}>
                {archivedHerTests.length > 0 ? (
                  <Pressable
                    onPress={() => setShowArchivedTests((v) => !v)}
                    accessibilityRole="button"
                    style={styles.textActionBtn}
                  >
                    <Text style={[styles.textAction, { color: t.inkMuted }]}>
                      {showArchivedTests
                        ? 'Hide done'
                        : `Done (${archivedHerTests.length})`}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    openClassTest(null);
                  }}
                  accessibilityRole="button"
                  style={styles.textActionBtn}
                >
                  <Plus size={14} color={accentText} strokeWidth={2.2} />
                  <Text style={[styles.textAction, { color: accentText }]}>
                    New test
                  </Text>
                </Pressable>
              </View>
            </View>

            <View
              style={[
                styles.paperCard,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              {herTests.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                    No upcoming class tests yet. Add one to start a calm focus plan.
                  </Text>
                </View>
              ) : (
                herTests.map((ms, idx) => {
                  const isRunning = activeClassTestMode?.milestoneId === ms.id;
                  return (
                    <View
                      key={ms.id}
                      style={[
                        styles.testRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          openClassTest(ms.id);
                        }}
                        accessibilityRole="button"
                        style={styles.cardBody}
                      >
                        <Text
                          style={[
                            styles.cardTitle,
                            { color: ms.status === 'ACTIVE' ? t.fg : t.inkMuted },
                          ]}
                        >
                          {ms.title}
                          {ms.status !== 'ACTIVE' ? ' · Done' : ''}
                        </Text>
                        <Text style={[styles.durText, { color: t.inkMuted }]}>
                          {ms.status !== 'ACTIVE'
                            ? 'Completed'
                            : ms.daysLeft > 0
                              ? `${ms.daysLeft}d left`
                              : ms.daysLeft === 0
                                ? 'Today'
                                : 'Passed'}{' '}
                          · {ms.done}/{ms.total} ready
                        </Text>
                      </Pressable>
                      {ms.status === 'ACTIVE' && isRunning ? (
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setConvertDoneToReview(false);
                            setFinishTestVisible(true);
                          }}
                          accessibilityRole="button"
                          style={[styles.focusStartBtn, { backgroundColor: t.nowFill }]}
                        >
                          <Text style={[styles.focusStartText, { color: t.onFill }]}>
                            Finish
                          </Text>
                        </Pressable>
                      ) : ms.status === 'ACTIVE' && ms.leftIds.length > 0 ? (
                        <Pressable
                          onPress={() => handleStartClassTestFocus(ms)}
                          accessibilityRole="button"
                          style={[
                            styles.focusStartBtn,
                            { backgroundColor: t.accentSoft, borderColor: t.nowFill, borderWidth: 1 },
                          ]}
                        >
                          <Text style={[styles.focusStartText, { color: t.nowText }]}>
                            Start focus
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <CardActionSheet
        card={actionCard}
        accent={accentFill}
        isHer={isHer}
        nursingSemester={nursingSemester}
        onSetState={(card, state) => handleCardSetState(selectedDateIso, card, state)}
        onSaveEdit={(card, patch) => {
          updateCard(selectedDateIso, card.id, patch);
          if ((card.state === 'DONE' || card.state === 'STUDIED') && card.logBlockId) {
            logExternalStudyBlock({
              id: card.logBlockId,
              title: patch.title ?? card.title,
              subject: patch.subject ?? card.subject,
              mins: patch.mins ?? card.mins,
              topicId: card.topicId,
              markTopicDone:
                card.state === 'DONE' &&
                (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
              completedAtDateIso: selectedDateIso,
            });
          }
        }}
        onRemove={(card) => {
          const snapshot = [...rawSelectedCards];
          const { removedBlockIds } = removeCard(selectedDateIso, card.id);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          showToastWithUndo(`Removed: ${card.title}`, () => {
            saveManualWeek({ [selectedDateIso]: snapshot });
            if ((card.state === 'DONE' || card.state === 'STUDIED') && card.logBlockId) {
              logExternalStudyBlock({
                id: card.logBlockId,
                title: card.title,
                subject: card.subject,
                mins: card.mins,
                topicId: card.topicId,
                markTopicDone: card.state === 'DONE',
                completedAtDateIso: selectedDateIso,
              });
            }
          });
        }}
        onMoveUp={
          actionCard && selectedCards.findIndex((c) => c.id === actionCard.id) > 0
            ? (card) => {
                triggerHaptic('selection');
                reorderDayCard(selectedDateIso, card.id, 'UP');
              }
            : undefined
        }
        onMoveDown={
          actionCard &&
          selectedCards.findIndex((c) => c.id === actionCard.id) < selectedCards.length - 1
            ? (card) => {
                triggerHaptic('selection');
                reorderDayCard(selectedDateIso, card.id, 'DOWN');
              }
            : undefined
        }
        onMoveToTomorrow={(card) => {
          const nextDate = addDays(selectedDateIso as StudyDate, 1);
          const { moved, removedBlockIds } = moveCardToDate(selectedDateIso, card.id, nextDate);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId && removedBlockIds.length > 0) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          if (moved) {
            triggerHaptic('selection');
            showToastWithUndo(`Moved to ${formatDayHeading(nextDate)}`);
          }
        }}
        onMoveToDate={(card, toDateIso) => {
          const { moved, removedBlockIds } = moveCardToDate(selectedDateIso, card.id, toDateIso);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId && removedBlockIds.length > 0) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          if (moved) {
            triggerHaptic('selection');
            showToastWithUndo(`Moved to ${formatDayHeading(toDateIso)}`);
          }
        }}
        onClose={() => setActionCard(null)}
      />

      <ManualDayBuilderSheet
        visible={builderVisible}
        dateIso={selectedDateIso}
        isHer={isHer}
        nursingSemester={nursingSemester}
        accent={accentFill}
        onClose={() => setBuilderVisible(false)}
        onAdded={(count) =>
          showToastWithUndo(`Added ${count} ${count === 1 ? 'task' : 'tasks'}`)
        }
      />

      <PlanTargetSheet
        visible={planTargetVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        onClose={() => setPlanTargetVisible(false)}
        onOpenImport={() => {
          setPlanTargetVisible(false);
          setImportVisible(true);
        }}
        onBuilt={({ dayCount, cardCount, startDateIso }) => {
          const targetMon = getMondayOf(startDateIso);
          const todayMon = getMondayOf(todayIso);
          const diffWeeks = Math.round(diffDays(todayMon as StudyDate, targetMon as StudyDate) / 7);
          setWeekOffset(diffWeeks);
          setSelectedDateIso(startDateIso);
          setViewMode('DAY');
          showToastWithUndo(`Plan ready: ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      <WeeklyImportSheet
        visible={importVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        selectedWeekMondayIso={weekStartIso}
        accent={accentFill}
        onClose={() => setImportVisible(false)}
        onSaved={({ dayCount, cardCount, firstDateIso }) => {
          if (firstDateIso) {
            const targetMon = getMondayOf(firstDateIso);
            const todayMon = getMondayOf(todayIso);
            const diffWeeks = Math.round(diffDays(todayMon as StudyDate, targetMon as StudyDate) / 7);
            setWeekOffset(diffWeeks);
            setSelectedDateIso(firstDateIso);
          }
          showToastWithUndo(`Imported ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      {/* Her Finish Class Test Sheet */}
      {isHer && activeClassTestMode ? (
        <Modal
          visible={finishTestVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setFinishTestVisible(false)}
        >
          <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setFinishTestVisible(false)} />
            <View
              style={[
                styles.copySheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.copyHeader, { borderBottomColor: t.hairline }]}>
                <Text style={[styles.copyTitle, { color: t.fg }]}>
                  Finish class test
                </Text>
                <Pressable
                  onPress={() => setFinishTestVisible(false)}
                  accessibilityRole="button"
                  style={[styles.closeBtn, { backgroundColor: t.plane }]}
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.finishBody}>
                <Text style={[styles.finishInfo, { color: t.fg }]}>
                  {pausedDaysCount > 0
                    ? `Your regular plan will shift forward by ${pausedDaysCount} ${pausedDaysCount === 1 ? 'day' : 'days'} so you have zero overdue tasks.`
                    : 'Your regular plan will resume right where you left off.'}
                </Text>
                <View
                  style={[
                    styles.switchRow,
                    { backgroundColor: t.plane, borderColor: t.hairline },
                  ]}
                >
                  <Text style={[styles.switchLabel, { color: t.fg }]}>
                    Keep finished test topics as a 20 min review later
                  </Text>
                  <Switch
                    value={convertDoneToReview}
                    onValueChange={setConvertDoneToReview}
                    trackColor={{ false: t.hairline, true: t.nowFill }}
                    thumbColor={t.onFill}
                  />
                </View>
                <TactilePressable
                  onPress={handleConfirmFinishClassTest}
                  style={[styles.finishPrimaryBtn, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.finishPrimaryText, { color: t.onFill }]}>
                    Resume regular plan
                  </Text>
                </TactilePressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Copy Day bottom sheet */}
      <Modal
        visible={copyVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setCopyVisible(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCopyVisible(false)} />
          <View
            style={[
              styles.copySheet,
              {
                backgroundColor: t.bgPaper,
                borderTopColor: t.hairline,
              },
            ]}
          >
            <View style={styles.handleRow}>
              <View style={[styles.handle, { backgroundColor: t.hairline }]} />
            </View>
            <View style={[styles.copyHeader, { borderBottomColor: t.hairline }]}>
              <Text style={[styles.copyTitle, { color: t.fg }]}>
                Copy {formatDayHeading(selectedDateIso)} to
              </Text>
              <Pressable
                onPress={() => setCopyVisible(false)}
                accessibilityRole="button"
                style={[styles.closeBtn, { backgroundColor: t.plane }]}
              >
                <X size={20} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={styles.copyGrid}>
              {weekDays
                .filter((d) => d.dateIso !== selectedDateIso)
                .map((d) => {
                  const sel = Boolean(copyTargets[d.dateIso]);
                  return (
                    <Pressable
                      key={d.dateIso}
                      onPress={() => {
                        triggerHaptic('selection');
                        setCopyTargets((prev) => ({
                          ...prev,
                          [d.dateIso]: !prev[d.dateIso],
                        }));
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sel }}
                      style={[
                        styles.copyPill,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.copyPillText, { color: sel ? t.onFill : t.fg }]}>
                        {formatDayHeading(d.dateIso)}
                      </Text>
                    </Pressable>
                  );
                })}
            </ScrollView>
            <Pressable
              onPress={handleConfirmCopy}
              disabled={!Object.values(copyTargets).some(Boolean)}
              accessibilityRole="button"
              style={[
                styles.copyConfirmBtn,
                {
                  backgroundColor: Object.values(copyTargets).some(Boolean)
                    ? accentFill
                    : t.bgSubtle,
                  margin: 16,
                  marginBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <Text
                style={[
                  styles.copyConfirmText,
                  {
                    color: Object.values(copyTargets).some(Boolean)
                      ? t.onFill
                      : t.inkMuted,
                  },
                ]}
              >
                Copy tasks
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  examCountdownSub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  primaryPill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: { fontFamily: FONTS.semibold, fontSize: 13 },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 36,
    gap: 14,
  },
  focusBanner: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  focusTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  focusSub: { fontFamily: FONTS.regular, fontSize: 13, marginTop: 2 },
  focusBtns: { flexDirection: 'row', gap: 8 },
  focusGhostBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusGhostText: { fontFamily: FONTS.medium, fontSize: 13 },
  focusFinishBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusFinishText: { fontFamily: FONTS.semibold, fontSize: 13 },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  modePill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillText: { fontFamily: FONTS.semibold, fontSize: 14 },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navArrow: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCenter: { flex: 1, alignItems: 'center', gap: 2 },
  weekLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  jumpText: { fontFamily: FONTS.medium, fontSize: 12 },
  stripCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dayPill: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    position: 'relative',
  },
  dayLetter: { fontFamily: FONTS.medium, fontSize: 11 },
  dayNum: { fontFamily: FONTS.semibold, fontSize: 16, fontVariant: ['tabular-nums'] },
  dayCount: { fontFamily: FONTS.medium, fontSize: 11, fontVariant: ['tabular-nums'] },
  doneCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  dayHeading: { fontFamily: FONTS.semibold, fontSize: 17, fontVariant: ['tabular-nums'] },
  dayMetaMins: { fontFamily: FONTS.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  sectionTitle: { fontFamily: FONTS.semibold, fontSize: 17 },
  dayHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  testHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  textActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
  textAction: { fontFamily: FONTS.medium, fontSize: 13 },
  paperCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emptyWrap: { padding: 20, gap: 4 },
  emptyTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  cardRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  cardBody: { flex: 1, gap: 2 },
  cardTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21 },
  durText: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  addBtn: {
    minHeight: 46,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addBtnText: { fontFamily: FONTS.medium, fontSize: 14 },
  agendaWrap: { gap: 12 },
  agendaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  agendaDate: { fontFamily: FONTS.semibold, fontSize: 14 },
  agendaMeta: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  agendaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  agendaTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  testsSection: { gap: 10, marginTop: 6 },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  focusStartBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusStartText: { fontFamily: FONTS.semibold, fontSize: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  copySheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
  },
  handleRow: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  handle: { width: 36, height: 4, borderRadius: RADIUS.pill },
  copyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  copyTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBody: { padding: GRID.outerMargin, gap: 12 },
  finishInfo: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  switchLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  finishPrimaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishPrimaryText: { fontFamily: FONTS.semibold, fontSize: 15 },
  copyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16, paddingBottom: 0 },
  copyPill: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyPillText: { fontFamily: FONTS.medium, fontSize: 13 },
  copyConfirmBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyConfirmText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
