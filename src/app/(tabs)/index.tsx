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
  Check,
  Home,
  Mail,
  Plus,
  Settings,
  X,
} from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { TactilePressable } from '../../components/primitives/TactilePressable';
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

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);
  const setActiveClassTestMode = useExamStore((s) => s.setActiveClassTestMode);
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
  const moveUnfinishedFromDate = useWeeklyStore((s) => s.moveUnfinishedFromDate);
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
  const [carryDismissedDate, setCarryDismissedDate] = useState<string | null>(null);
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

  // Strictly isolate Today's list when Her Class Test Focus Mode is active.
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
    return Math.max(0, diffDays(activeClassTestMode.startedAtDate as StudyDate, todayIso as StudyDate));
  }, [activeClassTestMode, todayIso]);

  const yesterdayIso = useMemo(() => addDays(todayIso as StudyDate, -1), [todayIso]);
  const missedCarryInfo = useMemo(() => {
    if (activeClassTestMode) return { total: 0, dates: [] as string[] };
    let total = 0;
    const dates: string[] = [];
    for (let d = 1; d <= 7; d += 1) {
      const iso = addDays(todayIso as StudyDate, -d);
      const count = (cardsByDate[iso] ?? EMPTY_WEEKLY_CARDS).filter(
        (c) => c.state === 'PENDING' && !isClassTestCard(c),
      ).length;
      if (count > 0) {
        total += count;
        dates.push(iso);
      }
    }
    return { total, dates };
  }, [cardsByDate, todayIso, activeClassTestMode]);

  const dayClearedFiredForDateRef = useRef<string | null>(null);
  const prevWorkspaceRef = useRef<string>(activeWorkspaceId);
  const prevCompleteRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (prevWorkspaceRef.current !== activeWorkspaceId) {
      prevWorkspaceRef.current = activeWorkspaceId;
      prevCompleteRef.current = null;
      setCarryDismissedDate(null);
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
  const isDayComplete =
    todayCards.length > 0 && doneCardsCount > 0 && pendingCardsCount === 0;

  // Quiet single-line progress summary beneath greeting
  const progressSubtitle = useMemo(() => {
    const datePart = formatCalendarDayLabel(todayIso);
    if (activeClassTestMode) {
      return todayCards.length > 0
        ? `${datePart} · ${doneCardsCount} of ${todayCards.length} test tasks done`
        : `${datePart} · Test focus mode`;
    }
    if (todayCards.length > 0) {
      return `${datePart} · ${doneCardsCount} of ${todayCards.length} done`;
    }
    return datePart;
  }, [todayIso, todayCards.length, doneCardsCount, activeClassTestMode]);

  // 7-day consistency strip (Mon-Sun)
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

  // Her upcoming active Class Test countdown pill (only when NOT already in focus mode)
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
  }, [isHer, activeClassTestMode, examMilestones, activeWorkspaceId, nursingSemester, canonicalTopics, todayIso]);

  // Single-fire DAY_CLEARED once per workspace+date when transitioning incomplete -> complete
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
  }, [isDayComplete, hasAnyActivityToday, activeWorkspaceId, todayIso, isHer, activeClassTestMode, triggerSakuga]);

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
    const detail =
      result.pausedDays > 0
        ? `Regular plan resumed (+${result.pausedDays}d shifted, 0 overdue)`
        : 'Regular plan resumed';
    showToastWithUndo(detail);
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
      {/* Calm Stationery Header */}
      <View style={styles.header}>
        <View style={styles.headerTextCol}>
          <Text style={[styles.greeting, { color: t.fg }]} numberOfLines={2}>
            {greetingText}
          </Text>
          <Text style={[styles.dateSub, { color: t.inkMuted }]}>
            {progressSubtitle}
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
              style={[styles.iconBtn, { backgroundColor: t.plane, borderColor: t.hairline }]}
            >
              <Mail size={19} color={t.fg} strokeWidth={1.85} />
              {isDayComplete || hasUnseenHerNote ? (
                <View style={[styles.mailDot, { backgroundColor: t.nowFill }]} />
              ) : null}
            </Pressable>
          ) : null}
          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={[styles.iconBtn, { backgroundColor: t.plane, borderColor: t.hairline }]}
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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 7-day consistency dots card */}
        <View
          style={[
            styles.stripCard,
            { backgroundColor: t.plane, borderColor: t.hairline },
          ]}
        >
          {weekDots.map((dot) => {
            const activeBg = dot.done
              ? accentFill
              : dot.isToday
                ? t.accentSoft
                : 'transparent';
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
                          ? accentFill
                          : t.hairline,
                      borderWidth: dot.isToday ? 1.5 : 1,
                    },
                  ]}
                >
                  {dot.done ? (
                    <Check size={12} color={t.onFill} strokeWidth={3} />
                  ) : (
                    <Text
                      style={[
                        styles.dotNum,
                        { color: dot.isToday ? accentText : t.inkMuted },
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

        {/* Her Class Test Focus Mode banner */}
        {activeClassTestMode ? (
          <View
            style={[
              styles.focusBanner,
              { backgroundColor: t.accentSoft, borderColor: t.nowFill },
            ]}
          >
            <View style={styles.focusBannerText}>
              <Text style={[styles.focusBannerTitle, { color: t.fg }]}>
                Class test: {activeClassTestMode.title}
              </Text>
              <Text style={[styles.focusBannerSub, { color: t.inkMuted }]}>
                Regular plan paused ·{' '}
                {classTestDaysLeft > 0
                  ? `${classTestDaysLeft} ${classTestDaysLeft === 1 ? 'day' : 'days'} left`
                  : classTestDaysLeft === 0
                    ? 'Test day'
                    : 'Test passed'}
              </Text>
            </View>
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
        ) : null}

        {/* Gentle morning-after resume prompt */}
        {showMorningAfterResumePrompt && activeClassTestMode ? (
          <View
            style={[
              styles.promptCard,
              { backgroundColor: t.plane, borderColor: t.hairline },
            ]}
          >
            <Text style={[styles.promptTitle, { color: t.fg }]}>
              {activeClassTestMode.title} is done. Resume your regular plan?
            </Text>
            <View style={styles.promptActions}>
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
                onPress={() => {
                  triggerHaptic('selection');
                  setResumePromptDismissedFor(
                    `${activeClassTestMode.milestoneId}:${todayIso}`,
                  );
                }}
                accessibilityRole="button"
                style={[styles.promptSecondary, { borderColor: t.hairline }]}
              >
                <Text style={[styles.promptSecondaryText, { color: t.fg }]}>
                  Keep open
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Her Travel Pause card */}
        {pausedForTravel ? (
          <View
            style={[
              styles.pauseCard,
              { backgroundColor: t.plane, borderColor: t.hairline },
            ]}
          >
            <View style={[styles.pauseIconWrap, { backgroundColor: t.accentSoft }]}>
              <Home size={20} color={t.nowText} strokeWidth={1.9} />
            </View>
            <Text style={[styles.pauseTitle, { color: t.fg }]}>
              {rawName ? `Safe travels home, ${rawName}` : 'Safe travels home'}
            </Text>
            <Text style={[styles.pauseSub, { color: t.inkMuted }]}>
              Your study plan is paused and safe. Resume anytime here or in Settings.
            </Text>
            <TactilePressable
              onPress={() => {
                triggerHaptic('success');
                setHerVacationPaused(false);
              }}
              style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
            >
              <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
                Resume plan
              </Text>
            </TactilePressable>
          </View>
        ) : (
          <>
            {/* Her subtle upcoming test countdown pill (when not in focus mode) */}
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
                  { backgroundColor: t.accentSoft, borderColor: t.hairline },
                ]}
              >
                <Text style={[styles.countdownText, { color: t.fg }]}>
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

            {/* Calm dismissible chip for unfinished tasks from recent days */}
            {missedCarryInfo.total > 0 && carryDismissedDate !== todayIso ? (
              <View
                style={[
                  styles.carryChip,
                  { backgroundColor: t.plane, borderColor: t.hairline },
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
                  style={[styles.carryMoveBtn, { backgroundColor: t.accentSoft }]}
                >
                  <Text style={[styles.carryMoveText, { color: accentText }]}>
                    Move here
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setCarryDismissedDate(todayIso)}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss reminder"
                  style={styles.carryCloseBtn}
                >
                  <X size={16} color={t.inkMuted} strokeWidth={1.9} />
                </Pressable>
              </View>
            ) : null}

            {/* His 2 side-by-side Class Tiles (never show Maths/Reasoning subtopics on Today) */}
            {!isHer ? (
              <View style={styles.classTileRow}>
                <View
                  style={[
                    styles.classTile,
                    {
                      backgroundColor:
                        mathsLoggedTodayCount > 0 ? t.accentSoft : t.plane,
                      borderColor:
                        mathsLoggedTodayCount > 0 ? accentFill : t.hairline,
                    },
                  ]}
                >
                  <View style={styles.classTileTop}>
                    <MangaHandTick
                      checked={mathsLoggedTodayCount > 0}
                      tone="action"
                      size={26}
                      accessibilityLabel="Toggle Maths Hero class logged today"
                      onPress={handleToggleMathsHeroToday}
                    />
                    <Text style={[styles.classTileCount, { color: t.inkMuted }]}>
                      {mathsLoggedTodayCount > 1
                        ? `${mathsLoggedTodayCount}× today`
                        : `Class ${mathsHero.classesDone}`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setMathsSheetVisible(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Open Maths Hero options"
                    style={styles.classTileBody}
                  >
                    <Text style={[styles.classTileTitle, { color: t.fg }]}>
                      Maths Hero
                    </Text>
                    <Text style={[styles.classTileSub, { color: t.inkMuted }]}>
                      {mathsCoveredProgress.done}/{mathsCoveredProgress.total} chapters
                    </Text>
                  </Pressable>
                  <LocalInkSlash
                    triggerKey={slashKeys.maths_hero ?? 0}
                    surface={t.isDark ? 'dark' : 'light'}
                  />
                </View>

                <View
                  style={[
                    styles.classTile,
                    {
                      backgroundColor:
                        reasoningLoggedTodayCount > 0 ? t.accentSoft : t.plane,
                      borderColor:
                        reasoningLoggedTodayCount > 0 ? accentFill : t.hairline,
                    },
                  ]}
                >
                  <View style={styles.classTileTop}>
                    <MangaHandTick
                      checked={reasoningLoggedTodayCount > 0}
                      tone="action"
                      size={26}
                      accessibilityLabel="Toggle Reasoning class logged today"
                      onPress={handleToggleReasoningToday}
                    />
                    <Text style={[styles.classTileCount, { color: t.inkMuted }]}>
                      {reasoning.activeTopicId
                        ? reasoningLoggedTodayCount > 1
                          ? `${reasoningLoggedTodayCount}× today`
                          : `Class ${reasoning.activeClassesDone}`
                        : '—'}
                    </Text>
                  </View>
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
                    style={styles.classTileBody}
                  >
                    <Text style={[styles.classTileTitle, { color: t.fg }]}>
                      Reasoning
                    </Text>
                    <Text
                      style={[styles.classTileSub, { color: t.inkMuted }]}
                      numberOfLines={1}
                    >
                      {reasoning.activeTopicTitle ?? 'Pick a topic'}
                    </Text>
                  </Pressable>
                  <LocalInkSlash
                    triggerKey={slashKeys.reasoning_yt ?? 0}
                    surface={t.isDark ? 'dark' : 'light'}
                  />
                </View>
              </View>
            ) : null}

            {/* Section label */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
                {activeClassTestMode ? "Today's test study" : "Today's study"}
              </Text>
              {todayCards.length > 0 ? (
                <Text style={[styles.sectionCount, { color: t.inkMuted }]}>
                  {doneCardsCount}/{todayCards.length}
                </Text>
              ) : null}
            </View>

            {/* Uncluttered Today's Study Card */}
            <View
              style={[
                styles.paperCard,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              {todayCards.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[styles.emptyTitle, { color: t.fg }]}>
                    Nothing planned for today
                  </Text>
                  <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                    {activeClassTestMode
                      ? 'Add a task for this test or check your upcoming days in Plan.'
                      : 'Build a calm plan automatically or add a single task.'}
                  </Text>
                  <View style={styles.emptyBtnRow}>
                    {!activeClassTestMode ? (
                      <TactilePressable
                        onPress={() => {
                          triggerHaptic('selection');
                          setPlanVisible(true);
                        }}
                        style={[styles.emptyPrimaryBtn, { backgroundColor: accentFill }]}
                      >
                        <Text style={[styles.emptyPrimaryText, { color: t.onFill }]}>
                          Plan automatically
                        </Text>
                      </TactilePressable>
                    ) : null}
                    <TactilePressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setAddVisible(true);
                      }}
                      style={[
                        styles.emptyOutlineBtn,
                        { borderColor: t.hairline, backgroundColor: t.bg },
                      ]}
                    >
                      <Text style={[styles.emptyOutlineText, { color: t.fg }]}>
                        Add a task
                      </Text>
                    </TactilePressable>
                  </View>
                </View>
              ) : (
                todayCards.map((card, idx) => {
                  const isDone = card.state === 'DONE';
                  const isStudied = card.state === 'STUDIED';
                  const isSkipped = card.state === 'SKIPPED';
                  return (
                    <View
                      key={card.id}
                      style={[
                        styles.studyRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                        {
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
                        size={26}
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
                        <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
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

            {/* Footer quiet add button when tasks exist */}
            {todayCards.length > 0 ? (
              <TactilePressable
                onPress={() => {
                  triggerHaptic('selection');
                  setAddVisible(true);
                }}
                style={[
                  styles.footerAddBtn,
                  { borderColor: t.hairline, backgroundColor: t.plane },
                ]}
              >
                <Plus size={16} color={t.inkMuted} strokeWidth={2} />
                <Text style={[styles.footerAddText, { color: t.inkMuted }]}>
                  Add a task for today
                </Text>
              </TactilePressable>
            ) : null}

            {/* Quiet day-complete card */}
            {isDayComplete && hasAnyActivityToday ? (
              <View
                style={[
                  styles.completeCard,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <View style={styles.completeTextCol}>
                  <Text style={[styles.completeTitle, { color: t.fg }]}>
                    {activeClassTestMode ? 'All test tasks done' : 'All done for today'}
                  </Text>
                  <Text style={[styles.completeSub, { color: t.inkMuted }]}>
                    {doneCardsCount}{' '}
                    {doneCardsCount === 1 ? 'task' : 'tasks'} finished today
                  </Text>
                </View>
                {isHer ? (
                  <MangaHankoStamp
                    size={36}
                    color={t.isDark ? t.nowText : t.nowFill}
                    accessibilityLabel="Day complete stamp"
                  />
                ) : (
                  <View style={[styles.clearedBadge, { backgroundColor: t.accentSoft }]}>
                    <Text style={[styles.clearedBadgeText, { color: accentText }]}>
                      Done
                    </Text>
                  </View>
                )}
              </View>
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
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    Finish class test
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: t.inkMuted }]}>
                    {activeClassTestMode.title}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setFinishTestVisible(false)}
                  style={[styles.sheetCloseBtn, { backgroundColor: t.plane }]}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <Text style={[styles.resumeInfo, { color: t.fg }]}>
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
                  style={[styles.sheetPrimaryBtn, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Resume regular plan
                  </Text>
                </TactilePressable>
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
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    Maths Hero
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: accentText }]}>
                    Class {mathsHero.classesDone} · 120 min
                  </Text>
                </View>
                <Pressable
                  onPress={() => setMathsSheetVisible(false)}
                  style={[styles.sheetCloseBtn, { backgroundColor: t.plane }]}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <TactilePressable
                  onPress={() => {
                    handleLogMathsHero();
                    setMathsSheetVisible(false);
                  }}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Log Class {mathsHero.classesDone + 1}
                  </Text>
                </TactilePressable>
                <Pressable
                  onPress={() => {
                    setMathsSheetVisible(false);
                    setMathsClassDraft(String(mathsHero.classesDone));
                    setMathsEditVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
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
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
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
                    accessibilityRole="button"
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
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
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.actionSheetHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.actionSheetTitle, { color: t.fg }]}>
                    {reasoning.activeTopicTitle ?? 'Reasoning'}
                  </Text>
                  <Text style={[styles.actionSheetSub, { color: accentText }]}>
                    Class {reasoning.activeClassesDone} · 45 min
                  </Text>
                </View>
                <Pressable
                  onPress={() => setReasoningSheetVisible(false)}
                  style={[styles.sheetCloseBtn, { backgroundColor: t.plane }]}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.actionSheetBody}>
                <TactilePressable
                  onPress={() => {
                    handleLogReasoningClass();
                    setReasoningSheetVisible(false);
                  }}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: accentFill }]}
                >
                  <Text style={[styles.sheetPrimaryText, { color: t.onFill }]}>
                    Log Class {reasoning.activeClassesDone + 1}
                  </Text>
                </TactilePressable>
                <Pressable
                  onPress={() => {
                    setReasoningSheetVisible(false);
                    setPickerVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.sheetOutlineBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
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
                    accessibilityRole="button"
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
                    accessibilityRole="button"
                    style={[styles.sheetOutlineBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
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
            <View
              style={[
                styles.modalCard,
                { backgroundColor: t.plane, borderColor: t.hairline },
              ]}
            >
              <Text style={[styles.modalTitle, { color: t.fg }]}>
                Set class number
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
                    borderColor: t.hairline,
                    backgroundColor: t.bg,
                  },
                ]}
              />
              <View style={styles.modalBtnRow}>
                <Pressable
                  onPress={() => setMathsEditVisible(false)}
                  accessibilityRole="button"
                  style={[styles.modalCancelBtn, { borderColor: t.hairline, backgroundColor: t.bg }]}
                >
                  <Text style={[styles.modalCancelText, { color: t.fg }]}>Cancel</Text>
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
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 12,
  },
  headerTextCol: { flex: 1, gap: 2 },
  greeting: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.2,
  },
  dateSub: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mailDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  content: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 14,
  },
  stripCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  dotCol: { alignItems: 'center', gap: 5, flex: 1 },
  dotLetter: { fontFamily: FONTS.medium, fontSize: 11 },
  dotCircle: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNum: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  focusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  focusBannerText: { flex: 1, gap: 2 },
  focusBannerTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  focusBannerSub: { fontFamily: FONTS.regular, fontSize: 13 },
  focusFinishBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusFinishText: { fontFamily: FONTS.semibold, fontSize: 14 },
  promptCard: {
    padding: 16,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 12,
  },
  promptTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 21 },
  promptActions: { flexDirection: 'row', gap: 10 },
  promptPrimary: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptPrimaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  promptSecondary: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptSecondaryText: { fontFamily: FONTS.medium, fontSize: 14 },
  countdownPill: {
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    justifyContent: 'center',
  },
  countdownText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  carryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 4,
    minHeight: 48,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  carryText: { flex: 1, fontFamily: FONTS.medium, fontSize: 13 },
  carryMoveBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carryMoveText: { fontFamily: FONTS.semibold, fontSize: 12 },
  carryCloseBtn: { width: 38, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  classTileRow: { flexDirection: 'row', gap: 10 },
  classTile: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  classTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  classTileCount: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  classTileBody: { gap: 2 },
  classTileTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21 },
  classTileSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 2,
  },
  sectionLabel: { fontFamily: FONTS.semibold, fontSize: 13 },
  sectionCount: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  paperCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  studyRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  emptyWrap: {
    padding: 20,
    gap: 8,
  },
  emptyTitle: { fontFamily: FONTS.semibold, fontSize: 16 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  emptyBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  emptyPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  emptyPrimaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  emptyOutlineBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  emptyOutlineText: { fontFamily: FONTS.medium, fontSize: 14 },
  footerAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.card,
  },
  footerAddText: { fontFamily: FONTS.medium, fontSize: 14 },
  completeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 12,
  },
  completeTextCol: { flex: 1, gap: 2 },
  completeTitle: { fontFamily: FONTS.semibold, fontSize: 16 },
  completeSub: { fontFamily: FONTS.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  clearedBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  clearedBadgeText: { fontFamily: FONTS.semibold, fontSize: 13 },
  pauseCard: {
    padding: 20,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 10,
    alignItems: 'flex-start',
  },
  pauseIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseTitle: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25 },
  pauseSub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    marginTop: 4,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  actionSheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
  },
  handleRow: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  handle: { width: 36, height: 4, borderRadius: RADIUS.pill },
  actionSheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  actionSheetTitle: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26 },
  actionSheetSub: { fontFamily: FONTS.medium, fontSize: 13, marginTop: 2, fontVariant: ['tabular-nums'] },
  sheetCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionSheetBody: { padding: GRID.outerMargin, gap: 10 },
  resumeInfo: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20, marginBottom: 4 },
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
  sheetPrimaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryText: { fontFamily: FONTS.semibold, fontSize: 15 },
  sheetOutlineBtn: {
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOutlineText: { fontFamily: FONTS.medium, fontSize: 15 },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 20,
    gap: 10,
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  modalSub: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  modalInput: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.semibold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalCancelBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: FONTS.medium, fontSize: 15 },
  modalSaveBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
