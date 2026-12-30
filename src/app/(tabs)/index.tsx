import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BookOpen,
  FileText,
  Home,
  Mail,
  Settings,
  X,
} from 'lucide-react-native';
import {
  BoundBookShell,
  BoundSectionRule,
  CelInkSlashText,
} from '../../components/book/BoundBookPrimitives';
import { LivingDeskHero, type LivingDeskStage } from '../../components/book/LivingDeskHero';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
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
import {
  isClassTestCard,
  resumeMainPlanAfterClassTest,
  shouldPromptClassTestResume,
} from '../../core/weekly/classTestWeeklyEngine';
import { resolveMilestoneProgress } from '../../seeds/nursing/nursingIdBridge';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { addDays, diffDays } from '../../core/time/studyDate';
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

export default function TodayScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);
  const setActiveClassTestMode = useExamStore((s) => s.setActiveClassTestMode);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const reconcileTopicMasteryOnUndo = useExamStore((s) => s.reconcileTopicMasteryOnUndo);
  const markTopicDoneByIdOrTitle = useExamStore((s) => s.markTopicDoneByIdOrTitle);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);

  const openSettings = useModalHostStore((s) => s.openSettings);
  const openNotes = useModalHostStore((s) => s.openNotes);
  const openProgress = useModalHostStore((s) => s.openProgress);
  const openClassTest = useModalHostStore((s) => s.openClassTest);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const { todayIso, hour } = useLiveCalendarDate();

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const rawTodayCards = useWeeklyStore((s) => s.cardsByDate[todayIso] ?? EMPTY_WEEKLY_CARDS);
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
  const replaceWorkspaceCardsAfterResume = useWeeklyStore(
    (s) => s.replaceWorkspaceCardsAfterResume,
  );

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
  const [finishTestVisible, setFinishTestVisible] = useState(false);
  const [convertDoneToReview, setConvertDoneToReview] = useState(false);
  const [resumePromptDismissedFor, setResumePromptDismissedFor] = useState<string | null>(null);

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
  const classesOnlyToday = !isHer && Boolean(profile?.classesOnlyToday);

  const todayCards = useMemo(() => {
    if (activeClassTestMode) {
      return rawTodayCards.filter((c) => isClassTestCard(c, activeClassTestMode.milestoneId));
    }
    return rawTodayCards;
  }, [rawTodayCards, activeClassTestMode]);

  const showMorningAfterResumePrompt = useMemo(
    () =>
      Boolean(
        activeClassTestMode &&
          shouldPromptClassTestResume(activeClassTestMode, todayIso) &&
          resumePromptDismissedFor !== `${activeClassTestMode.milestoneId}:${todayIso}`,
      ),
    [activeClassTestMode, todayIso, resumePromptDismissedFor],
  );

  const classTestDaysLeft = useMemo(() => {
    if (!activeClassTestMode) return 0;
    return diffDays(todayIso as StudyDate, activeClassTestMode.testDate as StudyDate);
  }, [activeClassTestMode, todayIso]);

  const pausedDaysCount = useMemo(() => {
    if (!activeClassTestMode) return 0;
    return Math.max(
      0,
      diffDays(activeClassTestMode.startedAtDate as StudyDate, todayIso as StudyDate),
    );
  }, [activeClassTestMode, todayIso]);

  const dayClearedFiredForDateRef = useRef<string | null>(null);
  const prevWorkspaceRef = useRef<string>(activeWorkspaceId);
  const prevCompleteRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (prevWorkspaceRef.current !== activeWorkspaceId) {
      prevWorkspaceRef.current = activeWorkspaceId;
      prevCompleteRef.current = null;
      setFinishTestVisible(false);
    }
  }, [activeWorkspaceId]);

  const pausedForTravel = Boolean(isHer && profile?.vacationPaused && !activeClassTestMode);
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

  const doneCardsCount = todayCards.filter(
    (c) => c.state === 'DONE' || c.state === 'STUDIED',
  ).length;
  const pendingCardsCount = todayCards.filter((c) => c.state === 'PENDING').length;
  const hasAnyActivityToday =
    doneCardsCount > 0 || mathsLoggedTodayCount > 0 || reasoningLoggedTodayCount > 0;
  const isDayComplete = classesOnlyToday
    ? mathsLoggedTodayCount > 0 && reasoningLoggedTodayCount > 0
    : todayCards.length > 0 && doneCardsCount > 0 && pendingCardsCount === 0;

  const deskStage: LivingDeskStage = isDayComplete
    ? 'CLEARED'
    : hasAnyActivityToday
      ? 'ACTIVE'
      : 'QUIET';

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

  const nextMilestone = useMemo(() => {
    if (!isHer || activeClassTestMode) return null;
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
  }, [
    isHer,
    activeClassTestMode,
    examMilestones,
    activeWorkspaceId,
    nursingSemester,
    canonicalTopics,
    todayIso,
  ]);

  // Single-fire DAY_CLEARED once per workspace+date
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
        label: activeClassTestMode ? 'TEST DONE' : 'DAY CLEARED',
        variant: isHer ? 'SAKURA' : 'SHONEN',
      });
    }
    prevCompleteRef.current = isDayComplete;
  }, [
    isDayComplete,
    hasAnyActivityToday,
    activeWorkspaceId,
    todayIso,
    isHer,
    activeClassTestMode,
    triggerSakuga,
  ]);

  const fireDoneEffects = (key: string) => {
    triggerHaptic('success');
    const nextNonce = Date.now();
    setSlashKeys((prev) => ({ ...prev, [key]: nextNonce }));
    triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });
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
    setConvertDoneToReview(false);
    triggerHaptic('success');
    showToastWithUndo(
      result.pausedDays > 0
        ? `Regular plan resumed (+${result.pausedDays}d shifted)`
        : 'Regular plan resumed',
    );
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
        `${nextState === 'DONE' ? 'Done' : 'Studied part'}: ${card.title}`,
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
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Minimal bound-book header with Progress, Notes, (Her) Mail, Settings */}
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.greeting, { color: t.fg }]} numberOfLines={2}>
              {greetingText}
            </Text>
            <Text style={[styles.dateSub, { color: t.inkMuted }]}>
              {formatCalendarDayLabel(todayIso)}
              {isHer ? ` · Nursing Sem ${nursingSemester}` : ''}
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
                <Mail size={19} color={t.fg} strokeWidth={1.85} />
                {isDayComplete || hasUnseenHerNote ? (
                  <View style={[styles.mailDot, { backgroundColor: t.nowFill }]} />
                ) : null}
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                openProgress();
              }}
              accessibilityRole="button"
              accessibilityLabel="Open progress"
              style={styles.iconBtn}
            >
              <BookOpen size={19} color={t.fg} strokeWidth={1.85} />
            </Pressable>
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                openNotes();
              }}
              accessibilityRole="button"
              accessibilityLabel="Open notes"
              style={styles.iconBtn}
            >
              <FileText size={19} color={t.fg} strokeWidth={1.85} />
            </Pressable>
            <Pressable
              onPress={openSettings}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={styles.iconBtn}
            >
              <Settings size={19} color={t.fg} strokeWidth={1.85} />
              {hasApkUpdate ? (
                <View style={[styles.mailDot, { backgroundColor: accentFill }]} />
              ) : null}
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Living 3-Stage Pixel-Art Study Desk Diorama */}
          <LivingDeskHero isHer={isHer} stage={deskStage} />

          {/* Her Travel Pause state */}
          {pausedForTravel ? (
            <View style={styles.pauseWrap}>
              <Home size={22} color={t.nowText} strokeWidth={1.9} />
              <Text style={[styles.pauseTitle, { color: t.fg }]}>
                {rawName ? `Safe travels home, ${rawName}` : 'Safe travels home'}
              </Text>
              <Text style={[styles.pauseSub, { color: t.inkMuted }]}>
                Your semester plan is paused and safe. Resume anytime here or in Settings.
              </Text>
              <Pressable
                onPress={() => {
                  triggerHaptic('success');
                  setHerVacationPaused(false);
                }}
                accessibilityRole="button"
                style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
                  Resume plan
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Her Class Test Focus Mode banner */}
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
                      {activeClassTestMode.title} ·{' '}
                      {classTestDaysLeft > 0
                        ? `${classTestDaysLeft}d left`
                        : classTestDaysLeft === 0
                          ? 'Test day'
                          : 'Passed'}
                    </Text>
                    <Text style={[styles.focusSub, { color: t.inkMuted }]}>
                      Regular plan paused
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setConvertDoneToReview(false);
                      setFinishTestVisible(true);
                    }}
                    accessibilityRole="button"
                    style={[styles.focusFinishBtn, { borderColor: t.nowFill }]}
                  >
                    <Text style={[styles.focusFinishText, { color: t.nowText }]}>
                      Finish
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {/* Gentle morning-after resume prompt */}
              {showMorningAfterResumePrompt && activeClassTestMode ? (
                <View
                  style={[
                    styles.promptRow,
                    { borderBottomColor: t.hairline, backgroundColor: t.plane },
                  ]}
                >
                  <Text style={[styles.promptText, { color: t.fg }]}>
                    {activeClassTestMode.title} is done. Resume regular plan?
                  </Text>
                  <View style={styles.promptBtns}>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setConvertDoneToReview(false);
                        setFinishTestVisible(true);
                      }}
                      accessibilityRole="button"
                      style={[styles.promptPrimary, { backgroundColor: t.nowFill }]}
                    >
                      <Text style={[styles.promptPrimaryText, { color: t.onFill }]}>
                        Resume
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setResumePromptDismissedFor(
                          `${activeClassTestMode.milestoneId}:${todayIso}`,
                        )
                      }
                      accessibilityRole="button"
                      style={[styles.promptGhost, { borderColor: t.hairline }]}
                    >
                      <Text style={[styles.promptGhostText, { color: t.fg }]}>
                        Keep open
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {/* Her subtle upcoming test countdown line (only when not in focus mode) */}
              {isHer && nextMilestone ? (
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    openClassTest(nextMilestone.id);
                  }}
                  accessibilityRole="button"
                  style={[styles.nextTestLine, { borderBottomColor: t.hairline }]}
                >
                  <Text style={[styles.nextTestText, { color: accentText }]}>
                    {nextMilestone.title} ·{' '}
                    {nextMilestone.daysLeft > 0
                      ? `${nextMilestone.daysLeft}d left`
                      : nextMilestone.daysLeft === 0
                        ? 'Today'
                        : 'Passed'}{' '}
                    · {nextMilestone.done}/{nextMilestone.total} ready
                  </Text>
                </Pressable>
              ) : null}

              {/* His Mode Classes */}
              {!isHer ? (
                <>
                  <BoundSectionRule label="Classes" />
                  <View
                    style={[
                      styles.ruledRow,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: mathsLoggedTodayCount > 0 ? t.accentSoft : 'transparent',
                      },
                    ]}
                  >
                    <MangaHandTick
                      checked={mathsLoggedTodayCount > 0}
                      tone="action"
                      size={24}
                      accessibilityLabel="Toggle Maths Hero class logged today"
                      onPress={handleToggleMathsHeroToday}
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setMathsSheetVisible(true);
                      }}
                      accessibilityRole="button"
                      style={styles.rowBody}
                    >
                      <CelInkSlashText
                        slashed={mathsLoggedTodayCount > 0}
                        color={mathsLoggedTodayCount > 0 ? t.inkMuted : t.fg}
                        slashColor={accentText}
                        style={styles.rowTitleBold}
                      >
                        Maths Hero
                      </CelInkSlashText>
                      <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                        Class {mathsHero.classesDone} · {mathsCoveredProgress.done}/{mathsCoveredProgress.total} chapters
                      </Text>
                    </Pressable>
                    <Text style={[styles.rowDur, { color: t.inkMuted }]}>120m</Text>
                    <LocalInkSlash
                      triggerKey={slashKeys.maths_hero ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>

                  <View
                    style={[
                      styles.ruledRow,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor:
                          reasoningLoggedTodayCount > 0 ? t.accentSoft : 'transparent',
                      },
                    ]}
                  >
                    <MangaHandTick
                      checked={reasoningLoggedTodayCount > 0}
                      tone="action"
                      size={24}
                      accessibilityLabel="Toggle Reasoning class logged today"
                      onPress={handleToggleReasoningToday}
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        if (!reasoning.activeTopicId) setPickerVisible(true);
                        else setReasoningSheetVisible(true);
                      }}
                      accessibilityRole="button"
                      style={styles.rowBody}
                    >
                      <CelInkSlashText
                        slashed={reasoningLoggedTodayCount > 0}
                        color={reasoningLoggedTodayCount > 0 ? t.inkMuted : t.fg}
                        slashColor={accentText}
                        style={styles.rowTitleBold}
                      >
                        Reasoning
                      </CelInkSlashText>
                      <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                        {reasoning.activeTopicTitle
                          ? `${reasoning.activeTopicTitle} · Class ${reasoning.activeClassesDone}`
                          : 'Tap to pick topic'}
                      </Text>
                    </Pressable>
                    <Text style={[styles.rowDur, { color: t.inkMuted }]}>45m</Text>
                    <LocalInkSlash
                      triggerKey={slashKeys.reasoning_yt ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>
                </>
              ) : null}

              {/* Classes-only calm note OR Today's ruled self-study list */}
              {classesOnlyToday ? (
                <View style={styles.quietNoteWrap}>
                  <Text style={[styles.quietNoteText, { color: t.inkMuted }]}>
                    Classes-only mode is on. Other plans are paused on Today — open Syllabus to cross off finished chapters directly.
                  </Text>
                </View>
              ) : (
                <>
                  <BoundSectionRule
                    label={activeClassTestMode ? 'Test tasks' : 'Today'}
                    right={
                      isDayComplete && isHer ? (
                        <MangaHankoStamp size={22} color={t.isDark ? t.nowText : t.nowFill} />
                      ) : todayCards.length > 0 ? (
                        <Text style={[styles.ruleCount, { color: t.inkMuted }]}>
                          {doneCardsCount}/{todayCards.length}
                        </Text>
                      ) : null
                    }
                  />

                  {todayCards.length === 0 ? (
                    <View style={styles.emptyWrap}>
                      <Text style={[styles.emptyText, { color: t.inkMuted }]}>
                        Nothing scheduled yet for today.
                      </Text>
                      <View style={styles.emptyActions}>
                        {!activeClassTestMode ? (
                          <Pressable
                            onPress={() => {
                              triggerHaptic('selection');
                              setPlanVisible(true);
                            }}
                            accessibilityRole="button"
                            style={[styles.emptyPrimary, { backgroundColor: accentFill }]}
                          >
                            <Text style={[styles.emptyPrimaryText, { color: t.onFill }]}>
                              Plan automatically
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setAddVisible(true);
                          }}
                          accessibilityRole="button"
                          style={[styles.emptyGhost, { borderColor: t.hairline }]}
                        >
                          <Text style={[styles.emptyGhostText, { color: t.fg }]}>
                            + Add task
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <>
                      {todayCards.map((card) => {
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
                                backgroundColor: isDone
                                  ? t.successSoft
                                  : isStudied
                                    ? t.accentSoft
                                    : 'transparent',
                                opacity: isSkipped ? 0.52 : 1,
                              },
                            ]}
                          >
                            <MangaHandTick
                              checked={isDone}
                              partial={isStudied}
                              tone={isHer ? 'now' : 'action'}
                              size={24}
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
                              style={styles.rowBody}
                            >
                              <CelInkSlashText
                                slashed={isDone}
                                color={isDone || isSkipped ? t.inkMuted : t.fg}
                                slashColor={accentText}
                                style={styles.rowTitle}
                              >
                                {card.title}
                              </CelInkSlashText>
                              <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                                {card.subject}
                                {isStudied ? ' · Part done' : isSkipped ? ' · Skipped' : ''}
                              </Text>
                            </Pressable>
                            <Text style={[styles.rowDur, { color: t.inkMuted }]}>
                              {card.mins}m
                            </Text>
                            <LocalInkSlash
                              triggerKey={slashKeys[card.id] ?? 0}
                              surface={t.isDark ? 'dark' : 'light'}
                            />
                          </View>
                        );
                      })}
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          setAddVisible(true);
                        }}
                        accessibilityRole="button"
                        style={[styles.quietAddLine, { borderBottomColor: t.hairline }]}
                      >
                        <Text style={[styles.quietAddText, { color: t.inkMuted }]}>
                          + Add a task
                        </Text>
                      </Pressable>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
      </BoundBookShell>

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
              markTopicDone:
                card.state === 'DONE' &&
                (!card.topicId || !hasOtherPendingCards(card.topicId, card.id)),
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
        nursingSemester={nursingSemester}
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

      {/* Her Finish Class Test Sheet */}
      {isHer && activeClassTestMode ? (
        <Modal
          visible={finishTestVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setFinishTestVisible(false)}
        >
          <View style={[styles.sheetBackdrop, { backgroundColor: t.scrim }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setFinishTestVisible(false)} />
            <View
              style={[
                styles.actionSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.fg,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    Finish class test
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: t.inkMuted }]}>
                    {activeClassTestMode.title}
                  </Text>
                </View>
                <Pressable onPress={() => setFinishTestVisible(false)} style={styles.sheetCloseBtn}>
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <Text style={[styles.resumeInfo, { color: t.fg }]}>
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
                  accessibilityRole="button"
                  style={[styles.sheetPrimaryBtn, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Resume regular plan
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* His Maths Hero Action Sheet */}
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
            <View
              style={[
                styles.actionSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.fg,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>Maths Hero</Text>
                  <Text style={[styles.actionSheetSub, { color: accentText }]}>
                    Class {mathsHero.classesDone} · 120m
                  </Text>
                </View>
                <Pressable onPress={() => setMathsSheetVisible(false)} style={styles.sheetCloseBtn}>
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <Pressable
                  onPress={() => {
                    handleLogMathsHero();
                    setMathsSheetVisible(false);
                  }}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Log Class {mathsHero.classesDone + 1}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMathsSheetVisible(false);
                    setMathsClassDraft(String(mathsHero.classesDone));
                    setMathsEditVisible(true);
                  }}
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    Set class number ({mathsHero.classesDone})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setMathsSheetVisible(false);
                    setMathsTopicsVisible(true);
                  }}
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    Covered topics ({mathsCoveredProgress.done}/{mathsCoveredProgress.total})
                  </Text>
                </Pressable>
                {mathsLoggedTodayCount > 0 ? (
                  <Pressable
                    onPress={() => {
                      handleToggleMathsHeroToday();
                      setMathsSheetVisible(false);
                    }}
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: t.nowText }]}>
                      Undo today&apos;s log
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* His Reasoning Action Sheet */}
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
            <View
              style={[
                styles.actionSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.fg,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    {reasoning.activeTopicTitle ?? 'Reasoning'}
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: accentText }]}>
                    Class {reasoning.activeClassesDone} · 45m
                  </Text>
                </View>
                <Pressable onPress={() => setReasoningSheetVisible(false)} style={styles.sheetCloseBtn}>
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <Pressable
                  onPress={() => {
                    handleLogReasoningClass();
                    setReasoningSheetVisible(false);
                  }}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Log Class {reasoning.activeClassesDone + 1}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setReasoningSheetVisible(false);
                    setPickerVisible(true);
                  }}
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline }]}
                >
                  <Text style={[styles.sheetOutlineText, { color: t.fg }]}>
                    Switch topic
                  </Text>
                </Pressable>
                {reasoning.activeTopicId ? (
                  <Pressable
                    onPress={() => {
                      setReasoningSheetVisible(false);
                      handleFinishReasoningTopic();
                    }}
                    style={[styles.sheetOutlineBtn, { borderColor: accentFill, backgroundColor: t.accentSoft }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: accentText }]}>
                      Finish topic
                    </Text>
                  </Pressable>
                ) : null}
                {reasoningLoggedTodayCount > 0 ? (
                  <Pressable
                    onPress={() => {
                      handleToggleReasoningToday();
                      setReasoningSheetVisible(false);
                    }}
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill }]}
                  >
                    <Text style={[styles.sheetOutlineText, { color: t.nowText }]}>
                      Undo today&apos;s log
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
            <View style={[styles.modalCard, { backgroundColor: t.bgPaper, borderColor: t.fg }]}>
              <Text style={[styles.modalTitle, { color: t.fg }]}>Set class number</Text>
              <TextInput
                value={mathsClassDraft}
                onChangeText={(txt) => setMathsClassDraft(txt.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                placeholder="e.g. 42"
                placeholderTextColor={t.inkMuted}
                returnKeyType="done"
                style={[styles.modalInput, { color: t.fg, borderColor: t.hairline }]}
              />
              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => setMathsEditVisible(false)}
                  style={[styles.modalCancelBtn, { borderColor: t.hairline }]}
                >
                  <Text style={[styles.modalCancelText, { color: t.fg }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const n = parseInt(mathsClassDraft, 10);
                    if (Number.isNaN(n)) {
                      showKuonAlert('Enter a class number', 'Type a number like 18 or 42.');
                      return;
                    }
                    setMathsHeroClassNumber(n);
                    triggerHaptic('selection');
                    showToastWithUndo(`Maths Hero set to Class ${n}`);
                    setMathsEditVisible(false);
                  }}
                  style={[styles.modalSaveBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.modalSaveText, { color: t.onFill }]}>Save</Text>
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
    paddingLeft: 20,
    paddingRight: 10,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  greeting: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 25 },
  dateSub: { fontFamily: FONTS.medium, fontSize: 12, marginTop: 1, fontVariant: ['tabular-nums'] },
  headerIcons: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: 38,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mailDot: {
    position: 'absolute',
    top: 9,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  scrollContent: { paddingBottom: 32 },
  pauseWrap: { padding: 24, gap: 10, alignItems: 'flex-start' },
  pauseTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  pauseSub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    marginTop: 4,
    minHeight: 46,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  focusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderLeftWidth: 3,
  },
  focusTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  focusSub: { fontFamily: FONTS.regular, fontSize: 12 },
  focusFinishBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusFinishText: { fontFamily: FONTS.bold, fontSize: 12 },
  promptRow: { paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, gap: 8 },
  promptText: { fontFamily: FONTS.medium, fontSize: 14 },
  promptBtns: { flexDirection: 'row', gap: 8 },
  promptPrimary: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  promptPrimaryText: { fontFamily: FONTS.semibold, fontSize: 13 },
  promptGhost: { flex: 1, minHeight: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  promptGhostText: { fontFamily: FONTS.medium, fontSize: 13 },
  nextTestLine: { paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  nextTestText: { fontFamily: FONTS.semibold, fontSize: 12 },
  ruleCount: { fontFamily: FONTS.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  ruledRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 18,
    paddingRight: GRID.outerMargin,
    paddingVertical: 12,
    minHeight: 60,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitleBold: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 20 },
  rowTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 12 },
  rowDur: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  quietNoteWrap: { paddingHorizontal: 22, paddingVertical: 20 },
  quietNoteText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  emptyWrap: { paddingHorizontal: 22, paddingVertical: 18, gap: 12 },
  emptyText: { fontFamily: FONTS.regular, fontSize: 14 },
  emptyActions: { flexDirection: 'row', gap: 10 },
  emptyPrimary: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  emptyPrimaryText: { fontFamily: FONTS.semibold, fontSize: 13 },
  emptyGhost: { flex: 1, minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  emptyGhostText: { fontFamily: FONTS.medium, fontSize: 13 },
  quietAddLine: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  quietAddText: { fontFamily: FONTS.medium, fontSize: 13 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  actionSheet: { borderTopWidth: 2 },
  actionSheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  actionSheetTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  actionSheetSub: { fontFamily: FONTS.medium, fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  sheetCloseBtn: { width: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  actionSheetBody: { padding: GRID.outerMargin, gap: 10 },
  resumeInfo: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  switchLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  sheetPrimaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  sheetPrimaryText: { fontFamily: FONTS.semibold, fontSize: 15 },
  sheetOutlineBtn: { minHeight: 46, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sheetOutlineText: { fontFamily: FONTS.medium, fontSize: 14 },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: { width: '100%', maxWidth: 340, borderWidth: 1.5, padding: 18, gap: 12 },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19 },
  modalInput: {
    minHeight: 46,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FONTS.semibold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: { flex: 1, minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalCancelText: { fontFamily: FONTS.medium, fontSize: 14 },
  modalSaveBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  modalSaveText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
