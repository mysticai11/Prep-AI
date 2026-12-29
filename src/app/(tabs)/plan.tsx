import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileJson,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { CardActionSheet } from '../../components/personal/CardActionSheet';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { ManualWeekBuilderSheet } from '../../components/personal/ManualWeekBuilderSheet';
import { PlanTargetSheet } from '../../components/personal/PlanTargetSheet';
import { WeeklyImportSheet } from '../../components/personal/WeeklyImportSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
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
  return `${sMo} ${sd} – ${eMo} ${ed}, ${ey}`;
}

export default function PlanScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const reconcileTopicMasteryOnUndo = useExamStore((s) => s.reconcileTopicMasteryOnUndo);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const openClassTest = useModalHostStore((s) => s.openClassTest);

  const { todayIso } = useLiveCalendarDate();
  const prevTodayRef = useRef(todayIso);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  // Auto-advance selected day across midnight when user was viewing yesterday-as-today
  useEffect(() => {
    if (prevTodayRef.current !== todayIso) {
      if (selectedDateIso === prevTodayRef.current && weekOffset === 0) {
        setSelectedDateIso(todayIso);
      }
      prevTodayRef.current = todayIso;
    }
  }, [todayIso, selectedDateIso, weekOffset]);
  const [builderVisible, setBuilderVisible] = useState(false);
  const [weekBuilderVisible, setWeekBuilderVisible] = useState(false);
  const [planTargetVisible, setPlanTargetVisible] = useState(false);
  const [spreadTestIds, setSpreadTestIds] = useState<string[] | undefined>(undefined);
  const [spreadTestDays, setSpreadTestDays] = useState<number | undefined>(undefined);
  const [spreadTestTitle, setSpreadTestTitle] = useState<string | undefined>(undefined);
  const [importVisible, setImportVisible] = useState(false);
  const [copyVisible, setCopyVisible] = useState(false);
  const [copyTargets, setCopyTargets] = useState<Record<string, boolean>>({});
  const [actionCard, setActionCard] = useState<WeeklyCard | null>(null);

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const selectedCards = useWeeklyStore(
    (s) => s.cardsByDate[selectedDateIso] ?? EMPTY_WEEKLY_CARDS,
  );
  const updateCard = useWeeklyStore((s) => s.updateCard);
  const removeCard = useWeeklyStore((s) => s.removeCard);
  const reorderDayCard = useWeeklyStore((s) => s.reorderDayCard);
  const moveCardToDate = useWeeklyStore((s) => s.moveCardToDate);
  const setCardState = useWeeklyStore((s) => s.setCardState);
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

  // Calm nearest upcoming exam countdown pill (hidden when no exam date is set)
  const nearestExamPill = useMemo(() => {
    if (!profile) return null;
    if (isHer) {
      if (!profile.semesterExamDate || profile.semesterExamDate < todayIso) return null;
      const daysLeft = diffDays(todayIso as StudyDate, profile.semesterExamDate as StudyDate);
      return `Sem ${profile.nursingSemester ?? 3} Exam · ${daysLeft === 0 ? 'Today' : `${daysLeft}d`}`;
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
    return `${labels[examId] ?? examId} · ${daysLeft === 0 ? 'Today' : `${daysLeft}d`}`;
  }, [profile, isHer, todayIso]);

  const selectedDayTotalMins = useMemo(
    () => selectedCards.reduce((sum, c) => sum + c.mins, 0),
    [selectedCards],
  );
  const selectedDayDurationLabel = useMemo(() => {
    if (selectedDayTotalMins <= 0) return '';
    if (selectedDayTotalMins < 60) return `${selectedDayTotalMins}m`;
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
      const cards = cardsByDate[dateIso] ?? EMPTY_WEEKLY_CARDS;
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
  }, [weekStartIso, cardsByDate, todayIso]);

  const selectedDayDone = useMemo(() => {
    const doneCnt = selectedCards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
    const pendingCnt = selectedCards.filter((c) => c.state === 'PENDING').length;
    return selectedCards.length > 0 && doneCnt > 0 && pendingCnt === 0;
  }, [selectedCards]);

  const [showArchivedTests, setShowArchivedTests] = useState(false);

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
  }, [isHer, examMilestones, activeWorkspaceId, canonicalTopics, todayIso]);

  const activeHerTests = useMemo(
    () => allHerTests.filter((m) => m.status === 'ACTIVE'),
    [allHerTests],
  );
  const archivedHerTests = useMemo(
    () => allHerTests.filter((m) => m.status !== 'ACTIVE'),
    [allHerTests],
  );
  const herTests = showArchivedTests ? [...activeHerTests, ...archivedHerTests] : activeHerTests;

  const handleShiftWeek = (delta: number) => {
    triggerHaptic('selection');
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    setSelectedDateIso(addDays(getMondayOf(todayIso), nextOffset * 7));
  };

  const handleClearDay = () => {
    if (selectedCards.length === 0) return;
    showKuonAlert(
      'Clear this day?',
      `Remove all ${selectedCards.length} cards from ${formatDayHeading(selectedDateIso)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Day',
          style: 'destructive',
          onPress: () => {
            const removedTopics = selectedCards
              .filter((c) => c.topicId && c.state === 'DONE')
              .map((c) => ({ topicId: c.topicId!, cardId: c.id }));
            clearDay(selectedDateIso).forEach((blkId) => removeExternalStudyBlock(blkId));
            for (const rt of removedTopics) {
              reconcileTopicMasteryOnUndo(rt.topicId, hasOtherDoneCards(rt.topicId, rt.cardId));
            }
            triggerHaptic('selection');
            showToastWithUndo(`Cleared ${formatDayHeading(selectedDateIso)}`);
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

  const handleCardSetState = (card: WeeklyCard, nextState: WeeklyCardState) => {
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
      triggerHaptic('success');
      showToastWithUndo(`${nextState === 'DONE' ? 'Finished' : 'Studied part'}: ${card.title}`);
    } else if (nextState === 'PENDING' || nextState === 'SKIPPED') {
      if (card.logBlockId) removeExternalStudyBlock(card.logBlockId);
      if (card.topicId) {
        reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
      }
      triggerHaptic('selection');
      showToastWithUndo(
        nextState === 'SKIPPED' ? `Skipped: ${card.title}` : `Reopened: ${card.title}`,
      );
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.flex}>
          <Text style={[styles.pageTitle, { color: t.fg }]}>WEEKLY PLAN</Text>
          {nearestExamPill ? (
            <Text style={[styles.examCountdownSub, { color: accentText }]}>
              {nearestExamPill.toUpperCase()}
            </Text>
          ) : null}
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setSpreadTestIds(undefined);
              setSpreadTestDays(undefined);
              setSpreadTestTitle('MAKE A PLAN');
              setPlanTargetVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Make a study plan"
            style={[styles.importPill, { backgroundColor: accentFill, borderColor: accentFill }]}
          >
            <Plus size={14} color={t.onFill} strokeWidth={2.5} />
            <Text style={[styles.importPillText, { color: t.onFill }]}>
              MAKE PLAN
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setWeekBuilderVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Edit week manually"
            style={[
              styles.importPill,
              {
                backgroundColor: t.plane,
                borderColor: t.fg,
              },
            ]}
          >
            <Text style={[styles.importPillText, { color: t.fg }]}>
              EDIT WEEK
            </Text>
          </Pressable>
        </View>
      </View>
      <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {/* Week range navigation (+ quiet Import link) */}
        <View style={styles.weekNav}>
          <Pressable
            onPress={() => handleShiftWeek(-1)}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={[styles.navArrow, { backgroundColor: t.plane, borderColor: t.fg }]}
          >
            <ChevronLeft size={18} color={t.fg} strokeWidth={2} />
          </Pressable>
          <View style={styles.weekCenter}>
            <Text style={[styles.weekLabel, { color: t.fg }]}>
              {formatRangeLabel(weekStartIso, weekEndIso).toUpperCase()}
            </Text>
            <View style={styles.weekSubLinks}>
              {weekOffset !== 0 ? (
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    setWeekOffset(0);
                    setSelectedDateIso(todayIso);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={[styles.jumpText, { color: accentText }]}>THIS WEEK</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setImportVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Import week schedule"
                style={styles.importQuietBtn}
              >
                <FileJson size={12} color={t.inkMuted} strokeWidth={2} />
                <Text style={[styles.jumpText, { color: t.inkMuted }]}>IMPORT</Text>
              </Pressable>
            </View>
          </View>
          <Pressable
            onPress={() => handleShiftWeek(1)}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            style={[styles.navArrow, { backgroundColor: t.plane, borderColor: t.fg }]}
          >
            <ChevronRight size={18} color={t.fg} strokeWidth={2} />
          </Pressable>
        </View>

        {/* 7-Day Strip (strictly from weekly_day_cards — zero phantom counts) */}
        <View style={[styles.stripCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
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
                  styles.dayPill,
                  {
                    backgroundColor: sel
                      ? accentFill
                      : day.isToday
                        ? t.accentSoft
                        : 'transparent',
                    borderColor: sel
                      ? accentFill
                      : day.isToday
                        ? accentFill
                        : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayLetter,
                    { color: sel ? t.onFill : day.isToday ? accentText : t.inkSecondary },
                  ]}
                >
                  {day.letter}
                </Text>
                <Text
                  style={[
                    styles.dayNum,
                    { color: sel ? t.onFill : t.inkPrimary },
                  ]}
                >
                  {day.dayNum}
                </Text>
                <Text
                  style={[
                    styles.dayCount,
                    { color: sel ? t.onFill : t.inkSecondary },
                  ]}
                >
                  {day.count}
                </Text>
                {day.allDone && !sel ? (
                  <View style={[styles.doneDot, { backgroundColor: t.success }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Selected Day Header */}
        <View style={styles.dayHeaderRow}>
          <View style={styles.dayTitleWrap}>
            <Text style={[styles.dayHeading, { color: t.inkPrimary }]}>
              {formatDayHeading(selectedDateIso)}
            </Text>
            {selectedCards.length > 0 ? (
              <Text style={[styles.dayMetaMins, { color: t.inkSecondary }]}>
                {selectedCards.length} {selectedCards.length === 1 ? 'task' : 'tasks'}
                {selectedDayDurationLabel ? ` · ${selectedDayDurationLabel}` : ''}
              </Text>
            ) : null}
            {isHer && selectedDayDone ? (
              <MangaHankoStamp size={20} color={t.isDark ? t.nowText : t.nowFill} />
            ) : null}
          </View>
          {selectedCards.length > 0 ? (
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
                <Copy size={13} color={t.inkSecondary} strokeWidth={1.8} />
                <Text style={[styles.textAction, { color: t.inkSecondary }]}>Copy Day</Text>
              </Pressable>
              <Pressable
                onPress={handleClearDay}
                accessibilityRole="button"
                style={styles.textActionBtn}
              >
                <Trash2 size={13} color={t.nowText} strokeWidth={1.8} />
                <Text style={[styles.textAction, { color: t.nowText }]}>Clear Day</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Selected Day Card List */}
        <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
          {selectedCards.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={[styles.emptyTitle, { color: t.inkPrimary }]}>
                Nothing planned for this day
              </Text>
              <Text style={[styles.emptySub, { color: t.inkSecondary }]}>
                {isHer
                  ? `Add subtopics from Sem ${nursingSemester} Syllabus or create a custom task.`
                  : 'Add self-study cards or import a weekly JSON plan.'}
              </Text>
            </View>
          ) : (
            selectedCards.map((card, idx) => {
              const isDone = card.state === 'DONE' || card.state === 'STUDIED';
              const isSkipped = card.state === 'SKIPPED';
              return (
                <View
                  key={card.id}
                  style={[
                    styles.cardRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                    isDone && { backgroundColor: t.successSoft },
                    isSkipped && { opacity: 0.62 },
                  ]}
                >
                  <Pressable
                    onPress={() => {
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
                          color: isDone || isSkipped ? t.inkSecondary : t.inkPrimary,
                          textDecorationLine: card.state === 'DONE' ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {card.title}
                    </Text>
                    {card.note?.trim() ? (
                      <Text style={{ fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, color: t.inkMuted, marginTop: 2 }}>
                        {card.note.trim()}
                      </Text>
                    ) : null}
                    <View style={styles.metaLine}>
                      <View style={[styles.subjectPill, { backgroundColor: t.bgSubtle }]}>
                        <Text style={[styles.subjectPillText, { color: t.inkSecondary }]}>
                          {card.subject}
                        </Text>
                      </View>
                      <Text style={[styles.durText, { color: t.inkSecondary }]}>
                        {card.mins}m
                      </Text>
                      {isSkipped ? (
                        <View style={[styles.subjectPill, { backgroundColor: t.bgSubtle }]}>
                          <Text style={[styles.subjectPillText, { color: t.inkSecondary }]}>
                            Skipped
                          </Text>
                        </View>
                      ) : card.state === 'STUDIED' ? (
                        <View style={[styles.subjectPill, { backgroundColor: t.successSoft }]}>
                          <Text style={[styles.subjectPillText, { color: t.inkSecondary }]}>
                            Part studied
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                  <View style={styles.reorderCol}>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        reorderDayCard(selectedDateIso, card.id, 'UP');
                      }}
                      disabled={idx === 0}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${card.title} up`}
                      style={[styles.miniBtn, { opacity: idx === 0 ? 0.28 : 1 }]}
                    >
                      <ArrowUp size={15} color={t.inkSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        reorderDayCard(selectedDateIso, card.id, 'DOWN');
                      }}
                      disabled={idx === selectedCards.length - 1}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${card.title} down`}
                      style={[
                        styles.miniBtn,
                        { opacity: idx === selectedCards.length - 1 ? 0.28 : 1 },
                      ]}
                    >
                      <ArrowDown size={15} color={t.inkSecondary} />
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <Pressable
          onPress={() => {
            triggerHaptic('selection');
            setBuilderVisible(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Add to day"
          style={[styles.addBtn, { backgroundColor: accentFill }]}
        >
          <Plus size={18} color={t.onFill} strokeWidth={2.2} />
          <Text style={[styles.addBtnText, { color: t.onFill }]}>Add to Day</Text>
        </Pressable>

        {/* Her Mode Class Tests Checklist Strip */}
        {isHer ? (
          <View style={styles.testsSection}>
            <View style={styles.dayHeaderRow}>
              <Text style={[styles.sectionTitle, { color: t.inkPrimary }]}>Class tests</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {archivedHerTests.length > 0 ? (
                  <Pressable
                    onPress={() => setShowArchivedTests((v) => !v)}
                    accessibilityRole="button"
                    style={styles.textActionBtn}
                  >
                    <Text style={[styles.textAction, { color: t.inkSecondary }]}>
                      {showArchivedTests ? 'Hide done' : `Done (${archivedHerTests.length})`}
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
                  <Text style={[styles.textAction, { color: accentText }]}>New Class Test</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              {herTests.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptySub, { color: t.inkSecondary }]}>
                    No upcoming class tests yet. Create a checklist without cluttering Today.
                  </Text>
                </View>
              ) : (
                herTests.map((ms, idx) => (
                  <View
                    key={ms.id}
                    style={[
                      styles.testRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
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
                      <Text style={[styles.cardTitle, { color: ms.status === 'ACTIVE' ? t.inkPrimary : t.inkSecondary }]}>
                        {ms.title}{ms.status !== 'ACTIVE' ? ' · DONE' : ''}
                      </Text>
                      <Text style={[styles.durText, { color: t.inkSecondary }]}>
                        {ms.status !== 'ACTIVE'
                          ? 'Completed'
                          : ms.daysLeft > 0
                            ? `${ms.daysLeft}d left`
                            : ms.daysLeft === 0
                              ? 'Today'
                              : 'Passed'}{' '}
                        · {ms.done}/{ms.total} chapters ready
                      </Text>
                    </Pressable>
                    {ms.status === 'ACTIVE' && ms.leftIds.length > 0 ? (
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          setSpreadTestIds(expandCleanOrAtomicIdsToAtomic(ms.leftIds));
                          setSpreadTestDays(Math.max(1, ms.daysLeft - 1));
                          setSpreadTestTitle(`SPREAD: ${ms.title}`);
                          setPlanTargetVisible(true);
                        }}
                        accessibilityRole="button"
                        style={[styles.spreadTestBtn, { borderColor: accentFill }]}
                      >
                        <Text style={[styles.spreadTestText, { color: accentText }]}>
                          SPREAD TEST
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        openClassTest(ms.id);
                      }}
                      accessibilityRole="button"
                    >
                      <ChevronRight size={16} color={t.inkSecondary} />
                    </Pressable>
                  </View>
                ))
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
              markTopicDone: card.state === 'DONE' && (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
              completedAtDateIso: selectedDateIso,
            });
          }
        }}
        onRemove={(card) => {
          const { removedBlockIds } = removeCard(selectedDateIso, card.id);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          showToastWithUndo(`Removed: ${card.title}`);
        }}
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
          showToastWithUndo(`Added ${count} ${count === 1 ? 'card' : 'cards'}`)
        }
      />

      <ManualWeekBuilderSheet
        visible={weekBuilderVisible}
        weekStartIso={weekStartIso}
        isHer={isHer}
        nursingSemester={nursingSemester}
        accent={accentFill}
        onClose={() => setWeekBuilderVisible(false)}
        onSaved={({ dayCount, cardCount }) => {
          showToastWithUndo(`Saved ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      <PlanTargetSheet
        visible={planTargetVisible}
        isHer={isHer}
        nursingSemester={(profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}
        preselectedIds={spreadTestIds}
        preselectedDays={spreadTestDays}
        titleOverride={spreadTestTitle}
        onClose={() => setPlanTargetVisible(false)}
        onBuilt={({ dayCount, cardCount, startDateIso }) => {
          const targetMon = getMondayOf(startDateIso);
          const todayMon = getMondayOf(todayIso);
          const diffWeeks = Math.round(diffDays(todayMon as StudyDate, targetMon as StudyDate) / 7);
          setWeekOffset(diffWeeks);
          setSelectedDateIso(startDateIso);
          showToastWithUndo(`Plan built: ${cardCount} tasks across ${dayCount} days`);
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

      {/* Copy Day Modal */}
      <Modal
        visible={copyVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCopyVisible(false)}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: t.scrim }]} onPress={() => setCopyVisible(false)}>
          <Pressable
            style={[styles.copySheet, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}
            onPress={() => undefined}
          >
            <View style={[styles.copyHeader, { borderBottomColor: t.borderHairline }]}>
              <Text style={[styles.copyTitle, { color: t.inkPrimary }]}>
                Copy {formatDayHeading(selectedDateIso)} to
              </Text>
              <Pressable onPress={() => setCopyVisible(false)} accessibilityRole="button" style={styles.closeBtn}>
                <X size={20} color={t.inkSecondary} />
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
                          borderColor: sel ? accentFill : t.borderHairline,
                          backgroundColor: sel ? accentFill : t.bgPaper,
                        },
                      ]}
                    >
                      <Text style={[styles.copyPillText, { color: sel ? t.onFill : t.inkPrimary }]}>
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
                styles.addBtn,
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
                  styles.addBtnText,
                  {
                    color: Object.values(copyTargets).some(Boolean)
                      ? t.onFill
                      : t.inkSecondary,
                  },
                ]}
              >
                Copy tasks
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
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
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 2,
    gap: 10,
  },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 33, letterSpacing: 0.6 },
  examCountdownSub: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, marginTop: 1, fontVariant: ['tabular-nums'] },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  importPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 42,
    paddingHorizontal: 11,
    borderRadius: 0,
    borderWidth: 1.5,
  },
  importPillText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5 },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 14,
  },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navArrow: {
    width: 44,
    minHeight: 44,
    borderRadius: 0,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCenter: { flex: 1, alignItems: 'center', gap: 3 },
  weekLabel: { fontFamily: FONTS.condensed, fontSize: 18, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  weekSubLinks: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  importQuietBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  jumpText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  stripCard: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 0,
    borderWidth: 1.5,
    gap: 4,
  },
  dayPill: {
    flex: 1,
    minHeight: 62,
    borderRadius: 0,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    position: 'relative',
  },
  dayLetter: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.4 },
  dayNum: { fontFamily: FONTS.condensed, fontSize: 18, fontVariant: ['tabular-nums'] },
  dayCount: { fontFamily: FONTS.bold, fontSize: 10, fontVariant: ['tabular-nums'] },
  doneDot: { position: 'absolute', top: 4, right: 4, width: 6, height: 6, borderRadius: 0 },
  dayHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  dayHeading: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  dayMetaMins: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.3, fontVariant: ['tabular-nums'] },
  sectionTitle: { fontFamily: FONTS.condensed, fontSize: 20, letterSpacing: 0.5 },
  dayHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  textActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
  textAction: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4 },
  paperCard: {
    borderRadius: 0,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  emptyWrap: { padding: 18, gap: 4 },
  emptyTitle: { fontFamily: FONTS.medium, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  cardBody: { flex: 1, gap: 4 },
  cardTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subjectPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  subjectPillText: { fontFamily: FONTS.medium, fontSize: 11 },
  durText: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  reorderCol: { flexDirection: 'row', alignItems: 'center' },
  miniBtn: { width: 32, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    minHeight: 48,
    borderRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addBtnText: { fontFamily: FONTS.condensed, fontSize: 18, letterSpacing: 0.8 },
  testsSection: { gap: 10, marginTop: 8 },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  spreadTestBtn: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spreadTestText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  copySheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    paddingBottom: 16,
  },
  copyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  copyTitle: { fontFamily: FONTS.semibold, fontSize: 16 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  copyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 16, paddingBottom: 0 },
  copyPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyPillText: { fontFamily: FONTS.medium, fontSize: 13 },
});
