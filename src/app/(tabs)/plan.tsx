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
  ChevronLeft,
  ChevronRight,
  Copy,
  MoreHorizontal,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  BoundBookShell,
  BoundSectionRule,
  CelInkSlashText,
} from '../../components/book/BoundBookPrimitives';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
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
import { FONTS, GRID } from '../../theme/tokens';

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
  if (sy !== ey) return `${sMo} ${sd}, ${sy} – ${eMo} ${ed}, ${ey}`;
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

  const [menuVisible, setMenuVisible] = useState(false);
  const [builderVisible, setBuilderVisible] = useState(false);
  const [planTargetVisible, setPlanTargetVisible] = useState(false);
  const [importVisible, setImportVisible] = useState(false);
  const [copyVisible, setCopyVisible] = useState(false);
  const [copyTargets, setCopyTargets] = useState<Record<string, boolean>>({});
  const [actionCard, setActionCard] = useState<WeeklyCard | null>(null);
  const [finishTestVisible, setFinishTestVisible] = useState(false);
  const [convertDoneToReview, setConvertDoneToReview] = useState(false);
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
  const nursingSemester = (profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  useEffect(() => {
    if (!activeClassTestMode && peekRegularPlan) setPeekRegularPlan(false);
  }, [activeClassTestMode, peekRegularPlan]);

  const filterCards = useMemo(() => {
    return (list: WeeklyCard[]): WeeklyCard[] => {
      if (!activeClassTestMode) return list;
      if (peekRegularPlan) {
        return list.filter((c) => !isClassTestCard(c, activeClassTestMode.milestoneId));
      }
      return list.filter((c) => isClassTestCard(c, activeClassTestMode.milestoneId));
    };
  }, [activeClassTestMode, peekRegularPlan]);

  const selectedCards = useMemo(
    () => filterCards(rawSelectedCards),
    [rawSelectedCards, filterCards],
  );

  const weekStartIso = useMemo(() => addDays(getMondayOf(todayIso), weekOffset * 7), [todayIso, weekOffset]);
  const weekEndIso = addDays(weekStartIso, 6);

  const weekDays = useMemo(() => {
    return DAY_LETTERS.map((letter, idx) => {
      const dateIso = addDays(weekStartIso, idx);
      const cards = filterCards(cardsByDate[dateIso] ?? EMPTY_WEEKLY_CARDS);
      const doneCnt = cards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
      const pendingCnt = cards.filter((c) => c.state === 'PENDING').length;
      return {
        dateIso,
        letter,
        dayNum: Number(dateIso.slice(8, 10)),
        hasDone: doneCnt > 0,
        allDone: cards.length > 0 && doneCnt > 0 && pendingCnt === 0,
        isToday: dateIso === todayIso,
      };
    });
  }, [weekStartIso, cardsByDate, todayIso, filterCards]);

  const selectedDayDone = useMemo(() => {
    const doneCnt = selectedCards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
    const pendingCnt = selectedCards.filter((c) => c.state === 'PENDING').length;
    return selectedCards.length > 0 && doneCnt > 0 && pendingCnt === 0;
  }, [selectedCards]);

  const activeHerTests = useMemo(() => {
    if (!isHer) return [];
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    return examMilestones
      .filter(
        (m) =>
          m.workspace_id === activeWorkspaceId &&
          m.status === 'ACTIVE' &&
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
          examDate: m.exam_date,
          daysLeft: diffDays(todayIso as StudyDate, m.exam_date as StudyDate),
          done: prog.done,
          total: prog.total,
          leftIds: prog.leftIds,
          allIds: ids,
        };
      });
  }, [isHer, examMilestones, activeWorkspaceId, nursingSemester, canonicalTopics, todayIso]);

  const pausedDaysCount = useMemo(() => {
    if (!activeClassTestMode) return 0;
    return Math.max(0, diffDays(activeClassTestMode.startedAtDate as StudyDate, todayIso as StudyDate));
  }, [activeClassTestMode, todayIso]);

  const handleStartClassTestFocus = (ms: {
    id: string;
    title: string;
    examDate: string;
    leftIds: string[];
    allIds: string[];
  }) => {
    const targetIds = ms.leftIds.length > 0 ? ms.leftIds : ms.allIds;
    const atomicIds = expandCleanOrAtomicIdsToAtomic(targetIds);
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
    const res = buildClassTestWeeklyDays({
      workspaceId: activeWorkspaceId,
      milestoneId: ms.id,
      title: ms.title,
      testDateIso: ms.examDate,
      todayIso,
      dailyTasks: 3,
      items,
      existingCardsByDate: cardsByDate,
    });
    replaceWorkspaceCardsAfterResume(res.days);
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
    showToastWithUndo(`Focus started: ${res.cardCount} tasks across ${res.dayCount} days`);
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
        ? `Regular plan resumed (+${result.pausedDays}d shifted)`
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

  const hasOtherDoneCards = (topicId: string, excludeCardId: string): boolean => {
    for (const list of Object.values(cardsByDate)) {
      for (const c of list) {
        if (c.id !== excludeCardId && c.topicId === topicId && c.state === 'DONE') return true;
      }
    }
    return false;
  };

  const hasOtherPendingCards = (topicId: string, excludeCardId: string): boolean => {
    for (const list of Object.values(cardsByDate)) {
      for (const c of list) {
        if (c.id !== excludeCardId && c.topicId === topicId && c.state === 'PENDING') return true;
      }
    }
    return false;
  };

  const handleClearDay = () => {
    setMenuVisible(false);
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

  const handleCardSetState = (card: WeeklyCard, nextState: WeeklyCardState) => {
    const prevState = card.state;
    const prevLogBlockId = card.logBlockId ?? null;
    const prevWasLogged = prevState === 'DONE' || prevState === 'STUDIED';
    const logBlockId =
      nextState === 'DONE' || nextState === 'STUDIED'
        ? `snap_${selectedDateIso}_${card.id}_${nextState}_${Date.now().toString(36)}`
        : null;
    setCardState(selectedDateIso, card.id, nextState, { logBlockId });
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
        completedAtDateIso: selectedDateIso,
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
              completedAtDateIso: selectedDateIso,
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
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Minimal bound-book header with single quiet ⋯ overflow button */}
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.pageTitle, { color: t.fg }]}>Plan</Text>
            <Text style={[styles.weekSub, { color: t.inkMuted }]}>
              {formatRangeLabel(weekStartIso, weekEndIso)}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => handleShiftWeek(-1)}
              accessibilityRole="button"
              accessibilityLabel="Previous week"
              style={styles.iconBtn}
            >
              <ChevronLeft size={19} color={t.fg} strokeWidth={1.9} />
            </Pressable>
            <Pressable
              onPress={() => handleShiftWeek(1)}
              accessibilityRole="button"
              accessibilityLabel="Next week"
              style={styles.iconBtn}
            >
              <ChevronRight size={19} color={t.fg} strokeWidth={1.9} />
            </Pressable>
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setMenuVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Plan actions"
              style={styles.iconBtn}
            >
              <MoreHorizontal size={20} color={t.fg} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        {/* Flat 7-day notebook strip */}
        <View style={[styles.stripRow, { borderBottomColor: t.hairline }]}>
          {weekDays.map((day) => {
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
                  styles.dayCell,
                  {
                    backgroundColor: sel ? t.accentSoft : 'transparent',
                    borderBottomColor: sel ? accentFill : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayLetter,
                    { color: sel ? accentText : t.inkMuted },
                  ]}
                >
                  {day.letter}
                </Text>
                <Text
                  style={[
                    styles.dayNum,
                    {
                      color: sel ? accentText : t.fg,
                      fontFamily: sel ? FONTS.bold : FONTS.medium,
                    },
                  ]}
                >
                  {day.dayNum}
                </Text>
                <View style={styles.dotSlot}>
                  {day.hasDone ? (
                    <View style={[styles.inkDot, { backgroundColor: accentFill }]} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 12 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Her active Class Test Focus ribbon */}
          {activeClassTestMode ? (
            <View
              style={[
                styles.focusStrip,
                {
                  backgroundColor: t.accentSoft,
                  borderBottomColor: t.hairline,
                  borderLeftColor: t.nowFill,
                },
              ]}
            >
              <View style={styles.flex}>
                <Text style={[styles.focusTitle, { color: t.fg }]}>
                  {peekRegularPlan
                    ? 'Peeking paused regular plan'
                    : activeClassTestMode.title}
                </Text>
                <Text style={[styles.focusSub, { color: t.inkMuted }]}>
                  {peekRegularPlan ? 'Read-only preview' : 'Regular plan paused'}
                </Text>
              </View>
              <View style={styles.focusBtns}>
                <Pressable
                  onPress={() => setPeekRegularPlan((v) => !v)}
                  accessibilityRole="button"
                  style={[styles.focusGhost, { borderColor: t.hairline, backgroundColor: t.bg }]}
                >
                  <Text style={[styles.focusGhostText, { color: t.fg }]}>
                    {peekRegularPlan ? 'Test' : 'Peek'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setConvertDoneToReview(false);
                    setFinishTestVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.focusFinish, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.focusFinishText, { color: t.onFill }]}>Finish</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <BoundSectionRule
            label={formatDayHeading(selectedDateIso)}
            right={
              selectedDayDone && isHer ? (
                <MangaHankoStamp size={20} color={t.isDark ? t.nowText : t.nowFill} />
              ) : selectedCards.length > 0 ? (
                <Text style={[styles.countText, { color: t.inkMuted }]}>
                  {selectedCards.length} {selectedCards.length === 1 ? 'task' : 'tasks'}
                </Text>
              ) : null
            }
          />

          {selectedCards.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                No chapters scheduled for this day.
              </Text>
            </View>
          ) : (
            selectedCards.map((card) => {
              const isDone = card.state === 'DONE';
              const isStudied = card.state === 'STUDIED';
              const isSkipped = card.state === 'SKIPPED';
              return (
                <View
                  key={card.id}
                  style={[
                    styles.ruledRow,
                    {
                      borderBottomColor: t.hairline,
                      backgroundColor: isStudied ? t.accentSoft : 'transparent',
                      opacity: isSkipped ? 0.55 : 1,
                    },
                  ]}
                >
                  <MangaHandTick
                    checked={isDone}
                    partial={isStudied}
                    tone={isHer ? 'now' : 'action'}
                    size={24}
                    accessibilityLabel={`Toggle ${card.title}`}
                    onPress={() => {
                      if (peekRegularPlan) return;
                      handleCardSetState(card, isDone || isStudied ? 'PENDING' : 'DONE');
                    }}
                  />
                  <Pressable
                    onPress={() => {
                      if (peekRegularPlan) return;
                      triggerHaptic('selection');
                      setActionCard(card);
                    }}
                    accessibilityRole="button"
                    style={styles.rowBody}
                  >
                    <Text
                      style={[
                        styles.rowTitle,
                        {
                          color: isDone || isSkipped ? t.inkMuted : t.fg,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {card.title}
                    </Text>
                    <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                      {card.subject}
                      {isStudied ? ' · Part done' : isSkipped ? ' · Skipped' : ''}
                    </Text>
                  </Pressable>
                  <Text style={[styles.rowDur, { color: t.inkMuted }]}>{card.mins}m</Text>
                  <LocalInkSlash
                    triggerKey={slashKeys[card.id] ?? 0}
                    surface={t.isDark ? 'dark' : 'light'}
                  />
                </View>
              );
            })
          )}

          {!peekRegularPlan ? (
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setBuilderVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.addLine, { borderBottomColor: t.hairline }]}
            >
              <Plus size={15} color={t.inkMuted} strokeWidth={2} />
              <Text style={[styles.addLineText, { color: t.inkMuted }]}>
                Add from syllabus
              </Text>
            </Pressable>
          ) : null}

          {/* Her Class Tests section */}
          {isHer ? (
            <View style={styles.testsSection}>
              <BoundSectionRule
                label="Class tests"
                right={
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      openClassTest(null);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.newTestText, { color: accentText }]}>+ New</Text>
                  </Pressable>
                }
              />
              {activeHerTests.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                    No active class tests.
                  </Text>
                </View>
              ) : (
                activeHerTests.map((ms) => {
                  const isRunning = activeClassTestMode?.milestoneId === ms.id;
                  return (
                    <View
                      key={ms.id}
                      style={[styles.testRow, { borderBottomColor: t.hairline }]}
                    >
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          openClassTest(ms.id);
                        }}
                        accessibilityRole="button"
                        style={styles.flex}
                      >
                        <Text style={[styles.rowTitle, { color: t.fg }]}>{ms.title}</Text>
                        <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                          {ms.daysLeft > 0
                            ? `${ms.daysLeft}d left`
                            : ms.daysLeft === 0
                              ? 'Today'
                              : 'Passed'}{' '}
                          · {ms.done}/{ms.total} ready
                        </Text>
                      </Pressable>
                      {isRunning ? (
                        <Pressable
                          onPress={() => {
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
                      ) : ms.total > 0 ? (
                        <Pressable
                          onPress={() => handleStartClassTestFocus(ms)}
                          accessibilityRole="button"
                          style={[styles.focusStartBtn, { borderColor: t.nowFill, borderWidth: 1.5 }]}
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
          ) : null}
        </ScrollView>
      </BoundBookShell>

      {/* Quiet ⋯ Overflow Menu Sheet */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuVisible(false)} />
          <View
            style={[
              styles.menuSheet,
              {
                backgroundColor: t.bgPaper,
                borderTopColor: t.fg,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View style={[styles.menuHead, { borderBottomColor: t.hairline }]}>
              <Text style={[styles.menuTitle, { color: t.fg }]}>Plan actions</Text>
              <Pressable onPress={() => setMenuVisible(false)} style={styles.closeBtn}>
                <X size={20} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                setMenuVisible(false);
                setPlanTargetVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.menuRow, { borderBottomColor: t.hairline }]}
            >
              <Text style={[styles.menuRowText, { color: t.fg }]}>
                Spread topics across days
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuVisible(false);
                setImportVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.menuRow, { borderBottomColor: t.hairline }]}
            >
              <Text style={[styles.menuRowText, { color: t.fg }]}>
                Import a ready-made week
              </Text>
            </Pressable>
            {selectedCards.length > 0 && !peekRegularPlan ? (
              <>
                <Pressable
                  onPress={() => {
                    setMenuVisible(false);
                    setCopyTargets({});
                    setCopyVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.menuRow, { borderBottomColor: t.hairline }]}
                >
                  <Copy size={16} color={t.inkMuted} strokeWidth={1.9} />
                  <Text style={[styles.menuRowText, { color: t.fg }]}>Copy day</Text>
                </Pressable>
                <Pressable
                  onPress={handleClearDay}
                  accessibilityRole="button"
                  style={[styles.menuRow, { borderBottomColor: t.hairline }]}
                >
                  <Trash2 size={16} color={t.nowText} strokeWidth={1.9} />
                  <Text style={[styles.menuRowText, { color: t.nowText }]}>Clear day</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <CardActionSheet
        card={actionCard}
        accent={accentFill}
        isHer={isHer}
        nursingSemester={nursingSemester}
        onSetState={handleCardSetState}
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
          const snapshot = [...selectedCards];
          const { removedBlockIds } = removeCard(selectedDateIso, card.id);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          showToastWithUndo(`Removed: ${card.title}`, () => {
            const restoreList = activeClassTestMode
              ? [...rawSelectedCards.filter((c) => c.id !== card.id), card]
              : snapshot;
            saveManualWeek({ [selectedDateIso]: restoreList });
          });
        }}
        onMoveUp={
          actionCard && selectedCards.findIndex((c) => c.id === actionCard.id) > 0
            ? (card) => reorderDayCard(selectedDateIso, card.id, 'UP')
            : undefined
        }
        onMoveDown={
          actionCard &&
          selectedCards.findIndex((c) => c.id === actionCard.id) < selectedCards.length - 1
            ? (card) => reorderDayCard(selectedDateIso, card.id, 'DOWN')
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
          const diffWeeks = Math.round(
            diffDays(getMondayOf(todayIso), getMondayOf(startDateIso)) / 7,
          );
          setWeekOffset(diffWeeks);
          setSelectedDateIso(startDateIso);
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
            const diffWeeks = Math.round(
              diffDays(getMondayOf(todayIso), getMondayOf(firstDateIso)) / 7,
            );
            setWeekOffset(diffWeeks);
            setSelectedDateIso(firstDateIso);
          }
          showToastWithUndo(`Imported ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      {/* Finish Class Test Sheet */}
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
                styles.menuSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.fg,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={[styles.menuHead, { borderBottomColor: t.hairline }]}>
                <Text style={[styles.menuTitle, { color: t.fg }]}>Finish class test</Text>
                <Pressable onPress={() => setFinishTestVisible(false)} style={styles.closeBtn}>
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.finishBody}>
                <Text style={[styles.finishInfo, { color: t.fg }]}>
                  {pausedDaysCount > 0
                    ? `Your regular plan will shift forward by ${pausedDaysCount} ${pausedDaysCount === 1 ? 'day' : 'days'} with zero overdue tasks.`
                    : 'Your regular plan will resume right where you left off.'}
                </Text>
                <View style={[styles.switchRow, { borderColor: t.hairline }]}>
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
                <Pressable
                  onPress={handleConfirmFinishClassTest}
                  style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
                    Resume regular plan
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Copy Day Modal */}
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
              styles.menuSheet,
              {
                backgroundColor: t.bgPaper,
                borderTopColor: t.fg,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View style={[styles.menuHead, { borderBottomColor: t.hairline }]}>
              <Text style={[styles.menuTitle, { color: t.fg }]}>
                Copy {formatDayHeading(selectedDateIso)} to
              </Text>
              <Pressable onPress={() => setCopyVisible(false)} style={styles.closeBtn}>
                <X size={20} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>
            <View style={styles.copyGrid}>
              {weekDays
                .filter((d) => d.dateIso !== selectedDateIso)
                .map((d) => {
                  const sel = Boolean(copyTargets[d.dateIso]);
                  return (
                    <Pressable
                      key={d.dateIso}
                      onPress={() =>
                        setCopyTargets((prev) => ({
                          ...prev,
                          [d.dateIso]: !prev[d.dateIso],
                        }))
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sel }}
                      style={[
                        styles.copyPill,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : 'transparent',
                        },
                      ]}
                    >
                      <Text style={[styles.copyPillText, { color: sel ? t.onFill : t.fg }]}>
                        {formatDayHeading(d.dateIso)}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
            <Pressable
              onPress={() => {
                const targets = Object.entries(copyTargets)
                  .filter(([, on]) => on)
                  .map(([d]) => d);
                if (targets.length === 0) return;
                const count = copyDayToDates(selectedDateIso, targets);
                triggerHaptic('success');
                setCopyTargets({});
                setCopyVisible(false);
                showToastWithUndo(`Copied to ${count} ${count === 1 ? 'day' : 'days'}`);
              }}
              disabled={!Object.values(copyTargets).some(Boolean)}
              style={[
                styles.primaryBtn,
                {
                  margin: GRID.outerMargin,
                  marginBottom: 4,
                  backgroundColor: Object.values(copyTargets).some(Boolean)
                    ? accentFill
                    : t.bgSubtle,
                },
              ]}
            >
              <Text
                style={[
                  styles.primaryBtnText,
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
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 22 },
  weekSub: { fontFamily: FONTS.medium, fontSize: 12, marginTop: 1, fontVariant: ['tabular-nums'] },
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 40, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  stripRow: {
    flexDirection: 'row',
    paddingLeft: 10,
    borderBottomWidth: 1,
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderBottomWidth: 2.5,
    gap: 1,
  },
  dayLetter: { fontFamily: FONTS.bold, fontSize: 10 },
  dayNum: { fontSize: 15, fontVariant: ['tabular-nums'] },
  dotSlot: { height: 6, justifyContent: 'center', alignItems: 'center' },
  inkDot: { width: 5, height: 5, borderRadius: 3 },
  focusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderLeftWidth: 3,
  },
  focusTitle: { fontFamily: FONTS.semibold, fontSize: 13 },
  focusSub: { fontFamily: FONTS.regular, fontSize: 11 },
  focusBtns: { flexDirection: 'row', gap: 6 },
  focusGhost: { minHeight: 34, paddingHorizontal: 10, borderWidth: 1, justifyContent: 'center' },
  focusGhostText: { fontFamily: FONTS.semibold, fontSize: 11 },
  focusFinish: { minHeight: 34, paddingHorizontal: 10, justifyContent: 'center' },
  focusFinishText: { fontFamily: FONTS.semibold, fontSize: 11 },
  countText: { fontFamily: FONTS.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  emptyWrap: { paddingHorizontal: 22, paddingVertical: 18 },
  emptyText: { fontFamily: FONTS.regular, fontSize: 14 },
  ruledRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: GRID.outerMargin,
    paddingVertical: 12,
    minHeight: 58,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 12 },
  rowDur: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  addLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  addLineText: { fontFamily: FONTS.medium, fontSize: 13 },
  testsSection: { marginTop: 12 },
  newTestText: { fontFamily: FONTS.bold, fontSize: 12 },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  focusStartBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusStartText: { fontFamily: FONTS.semibold, fontSize: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  menuSheet: { borderTopWidth: 2 },
  menuHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  menuTitle: { fontFamily: FONTS.bold, fontSize: 18 },
  closeBtn: { width: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  menuRowText: { fontFamily: FONTS.medium, fontSize: 15 },
  finishBody: { padding: GRID.outerMargin, gap: 12 },
  finishInfo: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  switchLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  primaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  copyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: GRID.outerMargin },
  copyPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyPillText: { fontFamily: FONTS.medium, fontSize: 13 },
});
