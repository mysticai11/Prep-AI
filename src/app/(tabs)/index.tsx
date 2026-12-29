import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Check,
  ChevronRight,
  Home,
  Mail,
  Plus,
  Settings,
  X,
} from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaFrame, MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { Stamp } from '../../components/primitives';
import { CardActionSheet } from '../../components/personal/CardActionSheet';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import { PlanTargetSheet } from '../../components/personal/PlanTargetSheet';
import { ReasoningTopicPickerSheet } from '../../components/personal/ReasoningTopicPickerSheet';
import { MathsHeroTopicSheet } from '../../components/personal/MathsHeroTopicSheet';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import {
  getCachedLivePack,
  getCachedPrivateNotes,
  getSeenLiveNoteIds,
  hasPendingApkUpdate,
  markLiveNoteIdsSeen,
} from '../../core/liveSync/liveSyncClient';
import { resolveHerNotesWithLivePack } from '../../core/liveSync/liveSyncEngine';
import { getDailyNoteIndex, HER_PERSONAL_NOTES } from '../../seeds/personal/herNotesFromYou';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { resolveMilestoneProgress } from '../../seeds/nursing/nursingIdBridge';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { addDays, diffDays, getCurrentCalendarDate } from '../../core/time/studyDate';
import { getGreetingForHour, useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { getPref, setPref } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const WEEK_DOT_DAYS = [
  { offset: 0, label: 'M' },
  { offset: 1, label: 'T' },
  { offset: 2, label: 'W' },
  { offset: 3, label: 'T' },
  { offset: 4, label: 'F' },
  { offset: 5, label: 'S' },
  { offset: 6, label: 'S' },
] as const;

export default function TodayScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const reconcileTopicMasteryOnUndo = useExamStore((s) => s.reconcileTopicMasteryOnUndo);
  const markTopicDoneByIdOrTitle = useExamStore((s) => s.markTopicDoneByIdOrTitle);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);

  const openSettings = useModalHostStore((s) => s.openSettings);
  const openClassTest = useModalHostStore((s) => s.openClassTest);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const { todayIso, hour } = useLiveCalendarDate();

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const todayCards = useWeeklyStore((s) => s.cardsByDate[todayIso] ?? EMPTY_WEEKLY_CARDS);
  const mathsHero = useWeeklyStore((s) => s.mathsHero);
  const reasoning = useWeeklyStore((s) => s.reasoning);
  const setMathsHeroClassNumber = useWeeklyStore((s) => s.setMathsHeroClassNumber);
  const logMathsHeroClass = useWeeklyStore((s) => s.logMathsHeroClass);
  const pickReasoningTopic = useWeeklyStore((s) => s.pickReasoningTopic);
  const logReasoningClass = useWeeklyStore((s) => s.logReasoningClass);
  const finishReasoningTopic = useWeeklyStore((s) => s.finishReasoningTopic);
  const undoTodayClassLog = useWeeklyStore((s) => s.undoTodayClassLog);
  const undoLastClassLog = useWeeklyStore((s) => s.undoLastClassLog);
  const setCardState = useWeeklyStore((s) => s.setCardState);
  const undoLastCardState = useWeeklyStore((s) => s.undoLastCardState);
  const updateCard = useWeeklyStore((s) => s.updateCard);
  const removeCard = useWeeklyStore((s) => s.removeCard);
  const moveCardToDate = useWeeklyStore((s) => s.moveCardToDate);
  const moveUnfinishedFromDate = useWeeklyStore((s) => s.moveUnfinishedFromDate);

  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [noteSlipVisible, setNoteSlipVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [planVisible, setPlanVisible] = useState(false);
  const [actionCard, setActionCard] = useState<WeeklyCard | null>(null);
  const [mathsEditVisible, setMathsEditVisible] = useState(false);
  const [mathsTopicsVisible, setMathsTopicsVisible] = useState(false);
  const [mathsSheetVisible, setMathsSheetVisible] = useState(false);
  const [reasoningSheetVisible, setReasoningSheetVisible] = useState(false);
  const [mathsClassDraft, setMathsClassDraft] = useState('');
  const [carryDismissedDate, setCarryDismissedDate] = useState<string | null>(null);

  const yesterdayIso = useMemo(() => addDays(todayIso as StudyDate, -1), [todayIso]);
  const missedCarryInfo = useMemo(() => {
    let total = 0;
    const dates: string[] = [];
    for (let d = 1; d <= 7; d += 1) {
      const iso = addDays(todayIso as StudyDate, -d);
      const count = (cardsByDate[iso] ?? EMPTY_WEEKLY_CARDS).filter((c) => c.state === 'PENDING').length;
      if (count > 0) {
        total += count;
        dates.push(iso);
      }
    }
    return { total, dates };
  }, [cardsByDate, todayIso]);

  const dayClearedFiredForDateRef = useRef<string | null>(null);
  const prevWorkspaceRef = useRef<string>(activeWorkspaceId);

  useEffect(() => {
    if (prevWorkspaceRef.current !== activeWorkspaceId) {
      prevWorkspaceRef.current = activeWorkspaceId;
      prevCompleteRef.current = null;
      setCarryDismissedDate(null);
    }
  }, [activeWorkspaceId]);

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

  const pausedForTravel = Boolean(isHer && profile?.vacationPaused);
  const rawName = profile?.displayName?.trim() ?? '';
  const greetingName = isHer ? rawName : rawName && rawName !== 'My Prep' ? rawName : '';
  const greetingText = getGreetingForHour(hour, greetingName);

  const hasApkUpdate = useMemo(() => hasPendingApkUpdate(getCachedLivePack()), [todayIso]);
  const hasUnseenHerNote = useMemo(() => {
    if (!isHer) return false;
    const live = getCachedPrivateNotes();
    if (live.length === 0) return false;
    return resolveHerNotesWithLivePack(
      HER_PERSONAL_NOTES,
      live,
      todayIso,
      getSeenLiveNoteIds(),
      getDailyNoteIndex(todayIso),
    ).hasUnseenNote;
  }, [isHer, todayIso, noteSlipVisible]);

  const mathsLoggedTodayCount = useMemo(
    () => mathsHero.history.filter((h) => h.dateIso === todayIso).length,
    [mathsHero.history, todayIso],
  );
  const reasoningLoggedTodayCount = useMemo(
    () =>
      reasoning.activeTopicId
        ? reasoning.history.filter(
            (h) => h.dateIso === todayIso && h.topicId === reasoning.activeTopicId,
          ).length
        : 0,
    [reasoning.history, reasoning.activeTopicId, todayIso],
  );

  // Day-complete logic: only counts planned self-study days with at least one finished/studied task
  const doneCardsCount = todayCards.filter(
    (c) => c.state === 'DONE' || c.state === 'STUDIED',
  ).length;
  const pendingCardsCount = todayCards.filter((c) => c.state === 'PENDING').length;
  const hasAnyActivityToday =
    doneCardsCount > 0 || mathsLoggedTodayCount > 0 || reasoningLoggedTodayCount > 0;
  const isDayComplete =
    todayCards.length > 0 && doneCardsCount > 0 && pendingCardsCount === 0;

  // 7-day consistency strip (Mon-Sun) — lights up on ANY class log OR completed card OR done study block
  const weekDots = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const diffToMon = (dt.getDay() + 6) % 7;
    const mondayIso = addDays(todayIso as StudyDate, -diffToMon);

    const activeDates = new Set<string>();
    for (const h of mathsHero.history) activeDates.add(h.dateIso);
    for (const h of reasoning.history) activeDates.add(h.dateIso);
    for (const [dateIso, list] of Object.entries(cardsByDate)) {
      if (list.some((c) => c.state === 'DONE' || c.state === 'STUDIED')) {
        activeDates.add(dateIso);
      }
    }
    for (const b of studyBlocks) {
      if (b.workspace_id === activeWorkspaceId && b.status === 'DONE' && b.completed_at) {
        activeDates.add(getCurrentCalendarDate(b.completed_at));
      }
    }

    return WEEK_DOT_DAYS.map((wd) => {
      const dIso = addDays(mondayIso, wd.offset);
      return {
        key: dIso,
        label: wd.label,
        dayNum: Number(dIso.slice(8, 10)),
        done: activeDates.has(dIso),
        isToday: dIso === todayIso,
      };
    });
  }, [todayIso, mathsHero.history, reasoning.history, cardsByDate, studyBlocks, activeWorkspaceId]);

  const nursingSemester = (profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  const mathsCoveredProgress = useMemo(() => {
    if (isHer) return { done: 0, total: 0 };
    const covered = TRI_EXAM_TOPICS.filter(
      (tp) => tp.subject === 'Quant & Maths' && tp.mathsHeroStatus === 'COVERED',
    );
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    return {
      done: covered.filter((tp) => doneIds.has(tp.id)).length,
      total: covered.length,
    };
  }, [isHer, canonicalTopics]);

  // Her upcoming active Class Test countdown pill (filtered by active semester)
  const nextMilestone = useMemo(() => {
    if (!isHer) return null;
    const upcoming = examMilestones
      .filter(
        (m) =>
          m.workspace_id === activeWorkspaceId &&
          m.status === 'ACTIVE' &&
          (m.semester ?? 3) === nursingSemester &&
          m.exam_date >= todayIso,
      )
      .sort((a, b) => a.exam_date.localeCompare(b.exam_date));
    const ms = upcoming[0];
    if (!ms) return null;
    let topicIds: string[] = [];
    try {
      const parsed = JSON.parse(ms.unit_topic_ids_json);
      if (Array.isArray(parsed)) topicIds = parsed;
    } catch {
      topicIds = [];
    }
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    const prog = resolveMilestoneProgress(topicIds, doneIds);
    const daysLeft = diffDays(todayIso as StudyDate, ms.exam_date as StudyDate);
    return {
      id: ms.id,
      title: ms.title,
      daysLeft,
      done: prog.done,
      total: prog.total,
    };
  }, [isHer, examMilestones, activeWorkspaceId, canonicalTopics, todayIso]);

  // Single-fire DAY_CLEARED once per workspace+date when transitioning incomplete -> complete
  const prevCompleteRef = useRef<boolean | null>(null);
  useEffect(() => {
    const firedKey = `day_cleared_fired_${activeWorkspaceId}`;
    const alreadyFiredToday =
      dayClearedFiredForDateRef.current === `${activeWorkspaceId}:${todayIso}` ||
      getPref(firedKey, '') === todayIso;
    if (prevCompleteRef.current === null) {
      prevCompleteRef.current = isDayComplete;
      if (isDayComplete && !alreadyFiredToday) {
        dayClearedFiredForDateRef.current = `${activeWorkspaceId}:${todayIso}`;
      }
      return;
    }
    if (isDayComplete && !prevCompleteRef.current && hasAnyActivityToday && !alreadyFiredToday) {
      dayClearedFiredForDateRef.current = `${activeWorkspaceId}:${todayIso}`;
      setPref(firedKey, todayIso);
      triggerSakuga({
        kind: 'DAY_CLEARED',
        nonce: Date.now(),
        dayNumber: Number(todayIso.slice(8, 10)) || 1,
        label: 'DAY CLEARED',
        variant: isHer ? 'SAKURA' : 'SHONEN',
      });
    }
    prevCompleteRef.current = isDayComplete;
  }, [isDayComplete, hasAnyActivityToday, activeWorkspaceId, todayIso, isHer, triggerSakuga]);

  const fireDoneEffects = (key: string) => {
    triggerHaptic('success');
    const nextNonce = Date.now();
    setSlashKeys((prev) => ({ ...prev, [key]: nextNonce }));
    triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });
  };

  const handleLogMathsHero = () => {
    const nextNum = mathsHero.classesDone + 1;
    const blockId = `mh_${todayIso}_${nextNum}_${Date.now().toString(36)}`;
    const updated = logMathsHeroClass(todayIso, blockId);
    if (!updated) return;
    logExternalStudyBlock({
      id: blockId,
      title: `Maths Hero — Class ${updated.classesDone}`,
      subject: 'Maths Hero',
      mins: 120,
    });
    fireDoneEffects('maths_hero');
    showToastWithUndo(`Maths Hero Class ${updated.classesDone} logged`, () => {
      const undone = undoLastClassLog();
      if (undone) removeExternalStudyBlock(undone.blockId);
    });
  };

  const handleToggleMathsHeroToday = () => {
    if (mathsLoggedTodayCount > 0) {
      const { removed, removedBlockId } = undoTodayClassLog('MATHS_HERO', todayIso);
      if (removedBlockId) removeExternalStudyBlock(removedBlockId);
      if (removed) {
        triggerHaptic('selection');
        showToastWithUndo('Removed last Maths Hero log for today');
      }
      return;
    }
    handleLogMathsHero();
  };

  const handleLogReasoningClass = () => {
    if (!reasoning.activeTopicId || !reasoning.activeTopicTitle) {
      setPickerVisible(true);
      return;
    }
    const nextNum = reasoning.activeClassesDone + 1;
    const blockId = `rs_${todayIso}_${reasoning.activeTopicId}_${nextNum}_${Date.now().toString(36)}`;
    const updated = logReasoningClass(todayIso, blockId);
    if (!updated) return;
    logExternalStudyBlock({
      id: blockId,
      title: `Reasoning — ${updated.activeTopicTitle} Class ${updated.activeClassesDone}`,
      subject: 'Reasoning',
      mins: 45,
    });
    fireDoneEffects('reasoning_yt');
    showToastWithUndo(
      `${updated.activeTopicTitle} Class ${updated.activeClassesDone} logged`,
      () => {
        const undone = undoLastClassLog();
        if (undone) removeExternalStudyBlock(undone.blockId);
      },
    );
  };

  const handleToggleReasoningToday = () => {
    if (!reasoning.activeTopicId) {
      setPickerVisible(true);
      return;
    }
    if (reasoningLoggedTodayCount > 0) {
      const { removed, removedBlockId } = undoTodayClassLog(
        'REASONING_YT',
        todayIso,
        reasoning.activeTopicId,
      );
      if (removedBlockId) removeExternalStudyBlock(removedBlockId);
      if (removed) {
        triggerHaptic('selection');
        showToastWithUndo('Removed last Reasoning log for today');
      }
      return;
    }
    handleLogReasoningClass();
  };

  const handleFinishReasoningTopic = () => {
    if (!reasoning.activeTopicTitle) return;
    const topicTitle = reasoning.activeTopicTitle;
    const count = reasoning.activeClassesDone;
    showKuonAlert(
      'Finish topic?',
      `Mark ${topicTitle} finished after ${count} ${count === 1 ? 'class' : 'classes'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Finish',
          onPress: () => {
            const finished = finishReasoningTopic(todayIso);
            if (!finished) return;
            markTopicDoneByIdOrTitle(finished.topicId, finished.topicTitle);
            triggerHaptic('success');
            showKuonAlert(
              `${finished.topicTitle} finished`,
              'Updated in Syllabus. Pick your next Reasoning topic when ready.',
              [
                { text: 'Later', style: 'cancel' },
                { text: 'Pick topic', onPress: () => setPickerVisible(true) },
              ],
              'action',
            );
          },
        },
      ],
      'action',
    );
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
    const prevState = card.state;
    const prevLogBlockId = card.logBlockId ?? null;
    const prevWasLogged = prevState === 'DONE' || prevState === 'STUDIED';
    const logBlockId =
      nextState === 'DONE' || nextState === 'STUDIED'
        ? `snap_${todayIso}_${card.id}_${nextState}_${Date.now().toString(36)}`
        : null;
    setCardState(todayIso, card.id, nextState, { logBlockId });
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
        completedAtDateIso: todayIso,
      });
      fireDoneEffects(card.id);
      showToastWithUndo(
        `${nextState === 'DONE' ? 'Finished' : 'Studied part'}: ${card.title}`,
        () => {
          const undone = undoLastCardState();
          if (undone?.insertedBlockId) {
            removeExternalStudyBlock(undone.insertedBlockId);
          }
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
              completedAtDateIso: todayIso,
            });
          } else if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
        },
      );
    } else if (nextState === 'PENDING') {
      if (prevLogBlockId) removeExternalStudyBlock(prevLogBlockId);
      if (card.topicId) {
        reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
      }
      triggerHaptic('selection');
    } else if (nextState === 'SKIPPED') {
      if (prevLogBlockId) removeExternalStudyBlock(prevLogBlockId);
      if (card.topicId) {
        reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
      }
      showToastWithUndo(`Skipped: ${card.title}`, () => {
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
            completedAtDateIso: todayIso,
          });
        }
      });
    }
  };

  const handleMoveToTomorrow = (card: WeeklyCard) => {
    const tomorrow = addDays(todayIso as StudyDate, 1);
    const { moved, removedBlockIds } = moveCardToDate(todayIso, card.id, tomorrow);
    for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
    if (card.topicId && removedBlockIds.length > 0) {
      reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
    }
    if (moved) {
      triggerHaptic('selection');
      showToastWithUndo(`Moved to ${formatCalendarDayLabel(tomorrow)}`);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bgPaper }]}>
      {/* Swiss-Manga Masthead — Condensed Greeting + Tabular Date + Halftone Band */}
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerTextCol}>
          <Text
            style={[styles.greeting, { color: t.fg }]}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            numberOfLines={2}
          >
            {greetingText.toUpperCase()}
          </Text>
          <Text style={[styles.dateSub, { color: t.inkMuted }]}>
            {formatCalendarDayLabel(todayIso).toUpperCase()}
          </Text>
        </View>
        <View style={styles.headerIcons}>
          {isHer ? (
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                const live = getCachedPrivateNotes();
                if (live.length > 0) {
                  markLiveNoteIdsSeen(live.map((n) => n.id));
                }
                setNoteSlipVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Open note for today"
              style={styles.iconBtn}
            >
              <Mail size={20} color={t.fg} strokeWidth={2} />
              {isDayComplete || hasUnseenHerNote ? (
                <View style={[styles.mailDot, { backgroundColor: t.nowFill }]} />
              ) : null}
            </Pressable>
          ) : null}
          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={styles.iconBtn}
          >
            <Settings size={20} color={t.fg} strokeWidth={2} />
            {hasApkUpdate ? (
              <View style={[styles.mailDot, { backgroundColor: accentFill }]} />
            ) : null}
          </Pressable>
        </View>
      </View>
      <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {/* 7-Day Square Ledger Consistency Strip (M T W T F S S) */}
        <View style={[styles.stripCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
          {weekDots.map((dot) => {
            const activeBg = dot.done
              ? accentFill
              : dot.isToday
                ? t.accentSoft
                : t.bg;
            return (
              <View key={dot.key} style={styles.dotCol}>
                <Text
                  style={[
                    styles.dotLetter,
                    { color: dot.isToday ? accentText : t.inkMuted },
                  ]}
                >
                  {dot.label}
                </Text>
                <View
                  style={[
                    styles.dotCircle,
                    {
                      backgroundColor: activeBg,
                      borderColor: dot.done
                        ? accentFill
                        : dot.isToday
                          ? t.fg
                          : t.hairline,
                      borderWidth: dot.isToday ? 2 : 1,
                    },
                  ]}
                >
                  {dot.done ? (
                    <Check size={12} color={t.onFill} strokeWidth={3} />
                  ) : (
                    <Text
                      style={[
                        styles.dotNum,
                        { color: dot.isToday ? t.fg : t.inkMuted },
                      ]}
                    >
                      {dot.dayNum}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Her Travel Pause state */}
        {pausedForTravel ? (
          <MangaFrame borderColor={t.nowFill} tickColor={t.nowFill} style={{ backgroundColor: t.plane }}>
            <MangaHalftoneBand color={t.nowFill} height={8} rows={2} opacity={0.18} />
            <View style={styles.pauseWrap}>
              <Home size={20} color={t.nowText} strokeWidth={2} />
              <Text style={[styles.pauseTitle, { color: t.fg }]}>
                {rawName ? `SAFE TRAVELS HOME, ${rawName.toUpperCase()}` : 'SAFE TRAVELS HOME'}
              </Text>
              <Text style={[styles.pauseSub, { color: t.inkMuted }]}>
                Your study plan is paused. Resume anytime here or in Settings.
              </Text>
              <Pressable
                onPress={() => {
                  triggerHaptic('success');
                  setHerVacationPaused(false);
                }}
                accessibilityRole="button"
                style={[styles.primaryPill, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryPillText, { color: t.onFill }]}>RESUME PLAN</Text>
              </Pressable>
            </View>
          </MangaFrame>
        ) : (
          <>
            {/* Her Mode: single compact upcoming Class Test countdown pill */}
            {isHer && nextMilestone ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  openClassTest(nextMilestone.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open class test ${nextMilestone.title}`}
                style={[
                  styles.countdownPill,
                  { backgroundColor: t.accentSoft, borderColor: t.fg },
                ]}
              >
                <Text style={[styles.countdownText, { color: t.fg }]}>
                  {nextMilestone.title.toUpperCase()} ·{' '}
                  {nextMilestone.daysLeft > 0
                    ? `${nextMilestone.daysLeft}D LEFT`
                    : nextMilestone.daysLeft === 0
                      ? 'TODAY'
                      : 'PASSED'}{' '}
                  · {nextMilestone.done}/{nextMilestone.total} CHAPTERS
                </Text>
                <ChevronRight size={18} color={accentText} strokeWidth={2.2} />
              </Pressable>
            ) : null}

            {/* Calm dismissible chip for unfinished tasks from recent days (never red, never forced) */}
            {missedCarryInfo.total > 0 && carryDismissedDate !== todayIso ? (
              <View
                style={[
                  styles.carryChip,
                  { backgroundColor: t.plane, borderColor: t.fg },
                ]}
              >
                <Text style={[styles.carryText, { color: t.fg }]}>
                  {missedCarryInfo.total} unfinished from{' '}
                  {missedCarryInfo.dates.length === 1 && missedCarryInfo.dates[0] === yesterdayIso
                    ? 'yesterday'
                    : `past ${missedCarryInfo.dates.length} days`}
                </Text>
                <Pressable
                  onPress={() => {
                    let moved = 0;
                    for (const iso of missedCarryInfo.dates) {
                      moved += moveUnfinishedFromDate(iso, todayIso);
                    }
                    if (moved > 0) {
                      triggerHaptic('selection');
                      showToastWithUndo(`Moved ${moved} ${moved === 1 ? 'task' : 'tasks'} to today`);
                    }
                  }}
                  accessibilityRole="button"
                  style={[styles.carryMoveBtn, { backgroundColor: t.bgSubtle, borderColor: t.fg }]}
                >
                  <Text style={[styles.carryMoveText, { color: t.fg }]}>MOVE HERE</Text>
                </Pressable>
                <Pressable
                  onPress={() => setCarryDismissedDate(todayIso)}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss yesterday reminder"
                  style={styles.carryCloseBtn}
                >
                  <X size={16} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
            ) : null}

            {/* Unified 56dp Left Time-Column Swiss-Manga Checklist */}
            <View style={[styles.paperCard, { backgroundColor: t.bg, borderColor: t.fg }]}>
              {/* His Lecture Rows (calm 2-zone ledger — tapping row opens spacious 48dp sheet) */}
              {!isHer ? (
                <>
                  {/* Maths Hero */}
                  <View
                    style={[
                      styles.ledgerRow,
                      styles.rowBorder,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: mathsLoggedTodayCount > 0 ? t.accentSoft : 'transparent',
                      },
                    ]}
                  >
                    <View style={[styles.timeCol, { borderRightColor: t.hairline }]}>
                      <Text style={[styles.timeVal, { color: mathsLoggedTodayCount > 0 ? accentText : t.fg }]}>
                        C·{mathsHero.classesDone}
                      </Text>
                      <Text style={[styles.timeUnit, { color: t.inkMuted }]}>
                        {mathsLoggedTodayCount > 1 ? `${mathsLoggedTodayCount}×` : '120M'}
                      </Text>
                    </View>
                    <MangaHandTick
                      checked={mathsLoggedTodayCount > 0}
                      tone="action"
                      size={28}
                      accessibilityLabel="Toggle Maths Hero class logged today"
                      onPress={handleToggleMathsHeroToday}
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setMathsSheetVisible(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Open Maths Hero options"
                      style={styles.rowBody}
                    >
                      <Text
                        style={[
                          styles.rowTitle,
                          { color: mathsLoggedTodayCount > 0 ? t.inkMuted : t.fg },
                        ]}
                      >
                        Maths Hero
                      </Text>
                      <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                        TOPICS {mathsCoveredProgress.done}/{mathsCoveredProgress.total}
                      </Text>
                    </Pressable>
                    <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
                    <LocalInkSlash
                      triggerKey={slashKeys.maths_hero ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>

                  {/* Reasoning (no teacher name) */}
                  <View
                    style={[
                      styles.ledgerRow,
                      todayCards.length > 0 && styles.rowBorder,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: reasoningLoggedTodayCount > 0 ? t.accentSoft : 'transparent',
                      },
                    ]}
                  >
                    <View style={[styles.timeCol, { borderRightColor: t.hairline }]}>
                      <Text style={[styles.timeVal, { color: reasoningLoggedTodayCount > 0 ? accentText : t.fg }]}>
                        {reasoning.activeTopicId ? `C·${reasoning.activeClassesDone}` : '—'}
                      </Text>
                      <Text style={[styles.timeUnit, { color: t.inkMuted }]}>
                        {reasoningLoggedTodayCount > 1 ? `${reasoningLoggedTodayCount}×` : '45M'}
                      </Text>
                    </View>
                    <MangaHandTick
                      checked={reasoningLoggedTodayCount > 0}
                      tone="action"
                      size={28}
                      accessibilityLabel="Toggle Reasoning class logged today"
                      onPress={handleToggleReasoningToday}
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        if (!reasoning.activeTopicId) {
                          setPickerVisible(true);
                        } else {
                          setReasoningSheetVisible(true);
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Open Reasoning options"
                      style={styles.rowBody}
                    >
                      <Text
                        style={[
                          styles.rowTitle,
                          { color: reasoningLoggedTodayCount > 0 ? t.inkMuted : t.fg },
                        ]}
                      >
                        Reasoning
                      </Text>
                      <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                        {reasoning.activeTopicTitle
                          ? reasoning.activeTopicTitle.toUpperCase()
                          : 'TAP TO PICK TOPIC'}
                      </Text>
                    </Pressable>
                    <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
                    <LocalInkSlash
                      triggerKey={slashKeys.reasoning_yt ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>
                </>
              ) : null}

              {/* Self-Study / Her Planned Cards */}
              {todayCards.map((card, idx) => {
                const isDone = card.state === 'DONE';
                const isStudied = card.state === 'STUDIED';
                const isSkipped = card.state === 'SKIPPED';
                const isLast = idx === todayCards.length - 1;
                return (
                  <View
                    key={card.id}
                    style={[
                      styles.ledgerRow,
                      !isLast && styles.rowBorder,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: isDone
                          ? t.successSoft
                          : isStudied
                            ? t.accentSoft
                            : 'transparent',
                        opacity: isSkipped ? 0.52 : 1,
                      },
                    ]}
                  >
                    <View style={[styles.timeCol, { borderRightColor: t.hairline }]}>
                      <Text style={[styles.timeVal, { color: isDone ? t.inkMuted : t.fg }]}>
                        {card.mins}
                      </Text>
                      <Text style={[styles.timeUnit, { color: t.inkMuted }]}>MIN</Text>
                    </View>
                    <MangaHandTick
                      checked={isDone}
                      partial={isStudied}
                      tone={isHer ? 'now' : 'action'}
                      size={28}
                      accessibilityLabel={`Toggle ${card.title}`}
                      onPress={() =>
                        handleCardSetState(card, isDone || isStudied ? 'PENDING' : 'DONE')
                      }
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setActionCard(card);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Open actions for ${card.title}`}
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
                      <View style={styles.metaTagRow}>
                        <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                          {card.subject.toUpperCase()}
                        </Text>
                        {isStudied ? (
                          <View style={[styles.stateStamp, { borderColor: accentFill }]}>
                            <Text style={[styles.stateStampText, { color: accentText }]}>
                              PARTIAL
                            </Text>
                          </View>
                        ) : isSkipped ? (
                          <View style={[styles.stateStamp, { borderColor: t.hairline }]}>
                            <Text style={[styles.stateStampText, { color: t.inkMuted }]}>
                              SKIPPED
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {card.note?.trim() ? (
                        <Text style={[styles.cardNoteLine, { color: t.inkMuted }]}>
                          {card.note.trim()}
                        </Text>
                      ) : null}
                    </Pressable>
                    <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
                    <LocalInkSlash
                      triggerKey={slashKeys[card.id] ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>
                );
              })}

              {/* Empty state — single clean primary action panel */}
              {todayCards.length === 0 ? (
                <View
                  style={[
                    styles.emptyRow,
                    !isHer && styles.rowTopBorder,
                    { borderTopColor: t.hairline },
                  ]}
                >
                  <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                    {isHer
                      ? 'No tasks scheduled for today yet.'
                      : 'No self-study blocks scheduled for today yet.'}
                  </Text>
                  <View style={styles.emptyBtnRow}>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setPlanVisible(true);
                      }}
                      accessibilityRole="button"
                      style={[styles.emptyPrimaryBtn, { backgroundColor: accentFill }]}
                    >
                      <Text style={[styles.emptyPrimaryText, { color: t.onFill }]}>
                        MAKE A PLAN
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setAddVisible(true);
                      }}
                      accessibilityRole="button"
                      style={[styles.emptyOutlineBtn, { borderColor: t.fg }]}
                    >
                      <Text style={[styles.emptyOutlineText, { color: t.fg }]}>
                        + ADD TODAY
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Only render footer add bar when tasks already exist (avoids duplicate button in empty state) */}
            {todayCards.length > 0 ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setAddVisible(true);
                }}
                accessibilityRole="button"
                style={[styles.footerAddBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
              >
                <Plus size={16} color={t.fg} strokeWidth={2.4} />
                <Text style={[styles.footerAddText, { color: t.fg }]}>
                  ADD TASK FOR TODAY
                </Text>
              </Pressable>
            ) : null}

            {/* Day Complete Card — MangaFrame with Her blossom hanko OR His CLEARED chop */}
            {isDayComplete && hasAnyActivityToday ? (
              <MangaFrame borderColor={t.fg} tickColor={accentFill} style={{ backgroundColor: t.plane }}>
                <View style={styles.completeCardInner}>
                  <View style={styles.completeTextCol}>
                    <Text style={[styles.completeTitle, { color: t.fg }]}>
                      DAY COMPLETE
                    </Text>
                    <Text style={[styles.completeSub, { color: t.inkMuted }]}>
                      {doneCardsCount > 0
                        ? `${doneCardsCount} ${doneCardsCount === 1 ? 'task' : 'tasks'} done today`
                        : 'Classes logged for today'}
                    </Text>
                  </View>
                  {isHer ? (
                    <MangaHankoStamp
                      size={36}
                      color={t.isDark ? t.nowText : t.nowFill}
                      accessibilityLabel="Day complete stamp"
                    />
                  ) : (
                    <Stamp label="CLEARED" tone="action" />
                  )}
                </View>
              </MangaFrame>
            ) : null}
          </>
        )}
      </ScrollView>

      <CardActionSheet
        card={actionCard}
        accent={accentFill}
        isHer={isHer}
        nursingSemester={nursingSemester}
        onSetState={handleCardSetState}
        onSaveEdit={(card, patch) => {
          updateCard(todayIso, card.id, patch);
          if ((card.state === 'DONE' || card.state === 'STUDIED') && card.logBlockId) {
            logExternalStudyBlock({
              id: card.logBlockId,
              title: patch.title ?? card.title,
              subject: patch.subject ?? card.subject,
              mins: patch.mins ?? card.mins,
              topicId: card.topicId,
              markTopicDone: card.state === 'DONE' && (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
              completedAtDateIso: todayIso,
            });
          }
        }}
        onRemove={(card) => {
          const { removedBlockIds } = removeCard(todayIso, card.id);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          showToastWithUndo(`Removed: ${card.title}`);
        }}
        onMoveToTomorrow={handleMoveToTomorrow}
        onMoveToDate={(card, toDateIso) => {
          const { moved, removedBlockIds } = moveCardToDate(todayIso, card.id, toDateIso);
          for (const blkId of removedBlockIds) removeExternalStudyBlock(blkId);
          if (card.topicId && removedBlockIds.length > 0) {
            reconcileTopicMasteryOnUndo(card.topicId, hasOtherDoneCards(card.topicId, card.id));
          }
          if (moved) {
            triggerHaptic('selection');
            showToastWithUndo(`Moved to ${formatCalendarDayLabel(toDateIso)}`);
          }
        }}
        onClose={() => setActionCard(null)}
      />

      <ManualDayBuilderSheet
        visible={addVisible}
        dateIso={todayIso}
        isHer={isHer}
        nursingSemester={nursingSemester}
        accent={accentFill}
        onClose={() => setAddVisible(false)}
      />

      <PlanTargetSheet
        visible={planVisible}
        isHer={isHer}
        nursingSemester={(profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}
        onClose={() => setPlanVisible(false)}
        onBuilt={({ dayCount, cardCount }) => {
          showToastWithUndo(`Plan ready: ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      {isHer ? (
        <PersonalNoteSlipSheet
          visible={noteSlipVisible}
          todayIso={todayIso}
          onClose={() => setNoteSlipVisible(false)}
        />
      ) : (
        <ReasoningTopicPickerSheet
          visible={pickerVisible}
          activeTopicId={reasoning.activeTopicId}
          completedTopics={reasoning.completedTopics}
          onSelect={(topic) => pickReasoningTopic(topic.id, topic.title)}
          onClose={() => setPickerVisible(false)}
        />
      )}

      {!isHer ? (
        <MathsHeroTopicSheet
          visible={mathsTopicsVisible}
          onClose={() => setMathsTopicsVisible(false)}
        />
      ) : null}

      {/* Maths Hero Swiss-Manga Action Sheet (spacious 48dp controls) */}
      {!isHer ? (
        <Modal
          visible={mathsSheetVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setMathsSheetVisible(false)}
        >
          <View style={[styles.sheetBackdrop, { backgroundColor: t.scrim }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMathsSheetVisible(false)} />
            <View style={[styles.actionSheet, { backgroundColor: t.bg, borderTopColor: t.fg, paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={[styles.actionSheetHead, { borderBottomColor: t.fg }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetKicker, { color: accentText }]}>
                    CLASS {mathsHero.classesDone} · 120M
                  </Text>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>MATHS HERO</Text>
                </View>
                <Pressable onPress={() => setMathsSheetVisible(false)} style={styles.sheetCloseBtn} accessibilityRole="button" accessibilityLabel="Close">
                  <X size={22} color={t.fg} strokeWidth={2.2} />
                </Pressable>
              </View>
              <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />
              <View style={styles.actionSheetBody}>
                <Pressable
                  onPress={() => {
                    handleLogMathsHero();
                    setMathsSheetVisible(false);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    + LOG CLASS {mathsHero.classesDone + 1}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMathsSheetVisible(false);
                    setMathsClassDraft(String(mathsHero.classesDone));
                    setMathsEditVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    SET CLASS NUMBER ({mathsHero.classesDone})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMathsSheetVisible(false);
                    setMathsTopicsVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    COVERED TOPICS ({mathsCoveredProgress.done}/{mathsCoveredProgress.total})
                  </Text>
                </Pressable>
                {mathsLoggedTodayCount > 0 ? (
                  <Pressable
                    onPress={() => {
                      handleToggleMathsHeroToday();
                      setMathsSheetVisible(false);
                    }}
                    accessibilityRole="button"
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: t.nowText }]}>
                      UNDO TODAY&apos;S LOG
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Reasoning Swiss-Manga Action Sheet (separates +1 Class from Finish Chapter safely) */}
      {!isHer ? (
        <Modal
          visible={reasoningSheetVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setReasoningSheetVisible(false)}
        >
          <View style={[styles.sheetBackdrop, { backgroundColor: t.scrim }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setReasoningSheetVisible(false)} />
            <View style={[styles.actionSheet, { backgroundColor: t.bg, borderTopColor: t.fg, paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={[styles.actionSheetHead, { borderBottomColor: t.fg }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetKicker, { color: accentText }]}>
                    CLASS {reasoning.activeClassesDone} · 45M
                  </Text>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    {(reasoning.activeTopicTitle ?? 'REASONING').toUpperCase()}
                  </Text>
                </View>
                <Pressable onPress={() => setReasoningSheetVisible(false)} style={styles.sheetCloseBtn} accessibilityRole="button" accessibilityLabel="Close">
                  <X size={22} color={t.fg} strokeWidth={2.2} />
                </Pressable>
              </View>
              <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />
              <View style={styles.actionSheetBody}>
                <Pressable
                  onPress={() => {
                    handleLogReasoningClass();
                    setReasoningSheetVisible(false);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    + LOG CLASS {reasoning.activeClassesDone + 1}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setReasoningSheetVisible(false);
                    setPickerVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    SWITCH TOPIC
                  </Text>
                </Pressable>
                {reasoning.activeTopicId ? (
                  <Pressable
                    onPress={() => {
                      setReasoningSheetVisible(false);
                      handleFinishReasoningTopic();
                    }}
                    accessibilityRole="button"
                    style={[styles.sheetOutlineBtn, { borderColor: t.fg, backgroundColor: t.accentSoft }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: accentText }]}>
                      FINISH CHAPTER
                    </Text>
                  </Pressable>
                ) : null}
                {reasoningLoggedTodayCount > 0 ? (
                  <Pressable
                    onPress={() => {
                      handleToggleReasoningToday();
                      setReasoningSheetVisible(false);
                    }}
                    accessibilityRole="button"
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: t.nowText }]}>
                      UNDO TODAY&apos;S LOG
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Maths Hero direct class-number setter */}
      <Modal
        visible={mathsEditVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setMathsEditVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
        <View style={[styles.modalBackdrop, { backgroundColor: t.scrim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMathsEditVisible(false)} />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: t.bg, borderColor: t.fg },
            ]}
          >
            <Text style={[styles.modalTitle, { color: t.fg }]}>
              SET CLASS NUMBER
            </Text>
            <Text style={[styles.modalSub, { color: t.inkMuted }]}>
              Jump straight to the Maths Hero class you are on.
            </Text>
            <TextInput
              value={mathsClassDraft}
              onChangeText={(txt) => setMathsClassDraft(txt.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="e.g. 42"
              placeholderTextColor={t.inkMuted}
              returnKeyType="done"
              style={[
                styles.modalInput,
                {
                  color: t.fg,
                  borderColor: t.fg,
                  backgroundColor: t.plane,
                },
              ]}
            />
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setMathsEditVisible(false)}
                accessibilityRole="button"
                style={[styles.modalCancelBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
              >
                <Text style={[styles.modalCancelText, { color: t.fg }]}>CANCEL</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const n = parseInt(mathsClassDraft, 10);
                  if (Number.isNaN(n)) {
                    showKuonAlert('Enter a class number', 'Type a number like 18 or 42 before saving.');
                    return;
                  }
                  setMathsHeroClassNumber(n);
                  triggerHaptic('selection');
                  showToastWithUndo(`Maths Hero set to Class ${n}`);
                  setMathsEditVisible(false);
                }}
                accessibilityRole="button"
                style={[styles.modalSaveBtn, { backgroundColor: accentFill }]}
              >
                <Text style={[styles.modalSaveText, { color: t.onFill }]}>SAVE</Text>
              </Pressable>
            </View>
          </View>
        </View>
        </KeyboardAvoidingView>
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
    gap: 12,
  },
  headerTextCol: { flex: 1, gap: 2 },
  greeting: {
    fontFamily: FONTS.condensed,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 0.4,
  },
  dateSub: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mailDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  carryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 48,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
  },
  carryText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 12 },
  carryMoveBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: RADIUS.none,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carryMoveText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4 },
  carryCloseBtn: { width: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  footerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
  },
  footerAddText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  actionSheet: { borderTopWidth: 2 },
  actionSheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 2,
    gap: 10,
  },
  actionSheetKicker: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  actionSheetTitle: { fontFamily: FONTS.condensed, fontSize: 24, lineHeight: 28, letterSpacing: 0.4 },
  sheetCloseBtn: { width: GRID.touchMin, minHeight: GRID.touchMin, alignItems: 'center', justifyContent: 'center' },
  actionSheetBody: { padding: GRID.outerMargin, gap: 10 },
  sheetPrimaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryText: { fontFamily: FONTS.condensed, fontSize: 19, letterSpacing: 1.0 },
  sheetOutlineBtn: {
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOutlineText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.none,
    borderWidth: 2,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  modalSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  modalInput: {
    minHeight: 48,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    fontFamily: FONTS.semibold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  modalSaveBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 16,
  },
  stripCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 0,
    borderWidth: 1.5,
  },
  dotCol: { alignItems: 'center', gap: 5, flex: 1 },
  dotLetter: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.4 },
  dotCircle: {
    width: 28,
    height: 28,
    borderRadius: 0,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNum: {
    fontFamily: FONTS.condensed,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 0,
    borderWidth: 1.5,
    gap: 8,
  },
  countdownText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.3,
    fontVariant: ['tabular-nums'],
  },
  paperCard: {
    borderRadius: 0,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  ledgerRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingRight: 12,
    paddingVertical: 10,
    gap: 6,
  },
  timeCol: {
    width: 56,
    paddingRight: 8,
    paddingLeft: 4,
    borderRightWidth: 1.5,
    alignItems: 'flex-end',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 1,
  },
  timeVal: {
    fontFamily: FONTS.condensed,
    fontSize: 20,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  timeUnit: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  rowBorder: { borderBottomWidth: 1 },
  rowTopBorder: { borderTopWidth: 1 },
  rowBody: { flex: 1, gap: 2, paddingRight: 4 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 21 },
  metaTagRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  stateStamp: {
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: RADIUS.none,
  },
  stateStampText: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.6 },
  cardNoteLine: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, marginTop: 2 },
  rowMeta: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
  emptyRow: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 12,
  },
  emptyText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  emptyBtnRow: { flexDirection: 'row', gap: 10 },
  emptyPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryText: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.8 },
  emptyOutlineBtn: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyOutlineText: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.8 },
  completeCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  completeTextCol: { flex: 1, gap: 2 },
  completeTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.8 },
  completeSub: { fontFamily: FONTS.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  pauseWrap: {
    padding: 20,
    gap: 8,
    alignItems: 'flex-start',
  },
  pauseTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  pauseSub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  primaryPill: {
    marginTop: 6,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
});
