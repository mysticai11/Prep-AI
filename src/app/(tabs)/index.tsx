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
import { useRouter } from 'expo-router';
import {
  BarChart2,
  BookOpen,
  ChevronRight,
  Home,
  Mail,
  Settings,
  X,
} from 'lucide-react-native';
import {
  AnimeInkPressable,
  BoundBookShell,
  BoundSectionRule,
  SteppingCounter,
  VerticalKuonSeal,
} from '../../components/book/BoundBookPrimitives';
import { LivingDeskHero, type LivingDeskStage } from '../../components/book/LivingDeskHero';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { CardActionSheet } from '../../components/personal/CardActionSheet';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { MathsHeroTopicSheet } from '../../components/personal/MathsHeroTopicSheet';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import { PlanTargetSheet } from '../../components/personal/PlanTargetSheet';
import { ReasoningTopicPickerSheet } from '../../components/personal/ReasoningTopicPickerSheet';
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
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { addDays, diffDays } from '../../core/time/studyDate';
import { getGreetingForHour, useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import type { StudyDate } from '../../types/schema';
import { getPref, setPref } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

/**
 * Kuon B×C Fusion Today Screen:
 * - Real Eastward-style 240×96 pixel-art desk (QUIET → ACTIVE → CLEARED) inside sharp 0dp sumi-ink frame
 * - HIS MODE: Maths Hero & Reasoning classes ONLY + automatic "LOGGED IN SYLLABUS TODAY" recap!
 * - HER MODE: Calm Nursing daily sheet + working Class Test Focus mode + Mail envelope + 花 Hanko slam!
 * - Zero floating SaaS cards, zero swamp-green done rows, zero misaligned multi-line SVG slashes!
 */
export default function TodayScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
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
  const nursingSemester = (profile?.nursingSemester ?? 3) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

  const todayCards = useMemo(() => {
    if (activeClassTestMode) {
      return rawTodayCards.filter((c) => isClassTestCard(c, activeClassTestMode.milestoneId));
    }
    return rawTodayCards;
  }, [rawTodayCards, activeClassTestMode]);

  // His Mode: automatic recap of subtopics ticked straight inside Syllabus today!
  const hisSyllabusLoggedToday = useMemo(() => {
    if (isHer) return [];
    const suffix = `_${todayIso}`;
    return studyBlocks.filter(
      (b) =>
        b.workspace_id === activeWorkspaceId &&
        b.status === 'DONE' &&
        b.id.startsWith('syl_') &&
        b.id.endsWith(suffix),
    );
  }, [isHer, studyBlocks, activeWorkspaceId, todayIso]);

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

  const hasAnyActivityToday = isHer
    ? doneCardsCount > 0
    : mathsLoggedTodayCount > 0 || reasoningLoggedTodayCount > 0 || hisSyllabusLoggedToday.length > 0;
  const isDayComplete = isHer
    ? todayCards.length > 0 && doneCardsCount > 0 && pendingCardsCount === 0
    : mathsLoggedTodayCount > 0 && reasoningLoggedTodayCount > 0;

  const deskStage: LivingDeskStage = isDayComplete
    ? 'CLEARED'
    : hasAnyActivityToday
      ? 'ACTIVE'
      : 'QUIET';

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

  // Single-fire DAY_CLEARED Sakuga burst once per workspace+date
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
  }, [isDayComplete, hasAnyActivityToday, activeWorkspaceId, todayIso, triggerSakuga, activeClassTestMode, isHer]);

  const handleToggleCard = (card: WeeklyCard) => {
    const nextState: WeeklyCardState =
      card.state === 'DONE' || card.state === 'STUDIED' ? 'PENDING' : 'DONE';
    const prevBlockId = card.logBlockId;
    const prevState = card.state;
    const newBlockId = nextState === 'DONE' ? prevBlockId ?? `blk_wk_${card.id}_${todayIso}` : null;
    if (nextState === 'DONE' && newBlockId) {
      logExternalStudyBlock({
        id: newBlockId,
        subject: card.subject,
        title: card.title,
        mins: card.mins,
        topicId: card.topicId,
        completedAtDateIso: todayIso,
      });
    } else if (nextState === 'PENDING' && prevBlockId) {
      removeExternalStudyBlock(prevBlockId);
    }
    const undoEntry = setCardState(todayIso, card.id, nextState, {
      logBlockId: newBlockId,
    });
    if (nextState === 'DONE') {
      if (card.topicId) {
        markTopicDoneByIdOrTitle(card.topicId, card.title);
      }
      triggerHaptic('success');
      const nonce = Date.now();
      setSlashKeys((prev) => ({ ...prev, [card.id]: nonce }));
      triggerSakuga({ kind: 'BLOCK_DONE', nonce });
    } else if (card.topicId) {
      const stillDone = Object.values(useWeeklyStore.getState().cardsByDate)
        .flat()
        .some((c) => c.topicId === card.topicId && c.state === 'DONE');
      reconcileTopicMasteryOnUndo(card.topicId, stillDone);
      triggerHaptic('selection');
    }
    if (nextState === 'DONE') {
      showToastWithUndo(`Done: ${card.title}`, () => {
        if (newBlockId) removeExternalStudyBlock(newBlockId);
        if (undoEntry) undoLastCardState();
        if (card.topicId && prevState !== 'DONE') {
          const stillDone = Object.values(useWeeklyStore.getState().cardsByDate)
            .flat()
            .some((c) => c.topicId === card.topicId && c.state === 'DONE');
          reconcileTopicMasteryOnUndo(card.topicId, stillDone);
        }
      });
    }
  };

  const handleLogMaths = () => {
    const nextClass = mathsHero.classesDone + 1;
    const blockId = `mh_${todayIso}_${Date.now().toString(36)}`;
    logExternalStudyBlock({
      id: blockId,
      subject: 'Maths Hero',
      title: `Maths Hero · Class ${nextClass}`,
      mins: 120,
      completedAtDateIso: todayIso,
    });
    const res = logMathsHeroClass(todayIso, blockId);
    const loggedNum = res?.classesDone ?? nextClass;
    const nonce = Date.now();
    setSlashKeys((prev) => ({ ...prev, maths_row: nonce }));
    triggerHaptic('success');
    triggerSakuga({ kind: 'BLOCK_DONE', nonce });
    showToastWithUndo(`Logged Maths Hero · Class ${loggedNum}`, () => {
      removeExternalStudyBlock(blockId);
      undoTodayClassLog('MATHS_HERO', todayIso);
    });
  };

  const handleLogReasoning = () => {
    if (!reasoning.activeTopicTitle || !reasoning.activeTopicId) {
      setPickerVisible(true);
      return;
    }
    const blockId = `rs_${todayIso}_${Date.now().toString(36)}`;
    logExternalStudyBlock({
      id: blockId,
      subject: 'Reasoning',
      title: `Reasoning · ${reasoning.activeTopicTitle}`,
      mins: 45,
      topicId: reasoning.activeTopicId,
      completedAtDateIso: todayIso,
    });
    const res = logReasoningClass(todayIso, blockId);
    if (!res) return;
    const nonce = Date.now();
    setSlashKeys((prev) => ({ ...prev, reas_row: nonce }));
    triggerHaptic('success');
    triggerSakuga({ kind: 'BLOCK_DONE', nonce });
    showToastWithUndo(`Logged Reasoning · ${reasoning.activeTopicTitle}`, () => {
      removeExternalStudyBlock(blockId);
      undoTodayClassLog('REASONING_YT', todayIso, reasoning.activeTopicId);
    });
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

  const dayHeadline = isHer
    ? (greetingName ? greetingName.toUpperCase() : 'TODAY')
    : formatCalendarDayLabel(todayIso).toUpperCase();

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Editorial Manga Header */}
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.headline, { color: t.fg }]} numberOfLines={1}>
              {dayHeadline}
            </Text>
            <Text style={[styles.subhead, { color: t.inkMuted }]} numberOfLines={1}>
              {isHer
                ? `${formatCalendarDayLabel(todayIso)} · Sem ${nursingSemester}`
                : greetingText}
            </Text>
          </View>
          <View style={styles.headerIcons}>
            {isDayComplete ? (
              <MangaHankoStamp
                variant={isHer ? 'her' : 'his'}
                color={accentFill}
                size={28}
                animateSlam
                slamKey={`${activeWorkspaceId}:${todayIso}`}
              />
            ) : (
              <VerticalKuonSeal />
            )}
            {isHer ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  const live = getCachedPrivateNotes();
                  if (live.length > 0) {
                    const resolved = resolveHerNotesWithLivePack(
                      HER_PERSONAL_NOTES,
                      live,
                      todayIso,
                      getSeenLiveNoteIds(),
                      getDailyNoteIndex(todayIso),
                    );
                    if (resolved.unseenIds.length > 0) markLiveNoteIdsSeen(resolved.unseenIds);
                  }
                  setNoteSlipVisible(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Open note envelope"
                style={styles.iconBtn}
              >
                <Mail size={19} color={t.fg} strokeWidth={1.9} />
                {hasUnseenHerNote || isDayComplete ? (
                  <View style={[styles.mailDot, { backgroundColor: t.nowFill }]} />
                ) : null}
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                openNotes();
              }}
              accessibilityRole="button"
              accessibilityLabel="Open study notes"
              style={styles.iconBtn}
            >
              <BookOpen size={19} color={t.fg} strokeWidth={1.9} />
            </Pressable>
            {isHer ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  openProgress();
                }}
                accessibilityRole="button"
                accessibilityLabel="Open progress"
                style={styles.iconBtn}
              >
                <BarChart2 size={19} color={t.fg} strokeWidth={1.9} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                openSettings();
              }}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={styles.iconBtn}
            >
              <Settings size={19} color={t.fg} strokeWidth={1.9} />
              {hasApkUpdate ? (
                <View style={[styles.mailDot, { backgroundColor: accentFill }]} />
              ) : null}
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 28) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Living Eastward Pixel-Art Desk in sharp 0dp sumi-ink frame */}
          <View style={styles.heroWrap}>
            <LivingDeskHero
              isHer={isHer}
              stage={deskStage}
              rightMeta={
                isHer
                  ? `${doneCardsCount}/${todayCards.length}`
                  : `${Number(mathsLoggedTodayCount > 0) + Number(reasoningLoggedTodayCount > 0)}/2`
              }
            />
          </View>

          {/* Her Mode: Travel Pause Card */}
          {pausedForTravel ? (
            <View style={[styles.noticePanel, { borderColor: t.nowFill, backgroundColor: t.accentSoft }]}>
              <View style={styles.flex}>
                <View style={styles.travelRow}>
                  <Home size={16} color={accentText} strokeWidth={2} />
                  <Text style={[styles.noticeTitle, { color: accentText }]}>
                    Safe travels home{greetingName ? `, ${greetingName}` : ''}
                  </Text>
                </View>
                <Text style={[styles.noticeSub, { color: t.inkMuted }]}>
                  Your semester plan is paused and safe.
                </Text>
              </View>
              <AnimeInkPressable
                onPress={() => {
                  triggerHaptic('success');
                  setHerVacationPaused(false);
                }}
                style={[styles.noticeBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.noticeBtnText, { color: t.onFill }]}>RESUME</Text>
              </AnimeInkPressable>
            </View>
          ) : null}

          {/* Her Mode: Active Class Test Focus Banner */}
          {activeClassTestMode ? (
            <View style={[styles.noticePanel, { borderColor: t.nowFill, backgroundColor: t.accentSoft }]}>
              <View style={styles.flex}>
                <Text style={[styles.noticeTitle, { color: accentText }]}>
                  CLASS TEST · {activeClassTestMode.title.toUpperCase()} ·{' '}
                  {classTestDaysLeft > 0
                    ? `D-${classTestDaysLeft}`
                    : classTestDaysLeft === 0
                      ? 'TODAY'
                      : 'OVER'}
                </Text>
                <Text style={[styles.noticeSub, { color: t.inkMuted }]}>
                  Regular plan paused ({pausedDaysCount}d) · only test tasks shown
                </Text>
              </View>
              <AnimeInkPressable
                onPress={() => {
                  triggerHaptic('selection');
                  setFinishTestVisible(true);
                }}
                style={[styles.noticeBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.noticeBtnText, { color: t.onFill }]}>FINISH</Text>
              </AnimeInkPressable>
            </View>
          ) : null}

          {showMorningAfterResumePrompt && activeClassTestMode ? (
            <View style={[styles.noticePanel, { borderColor: t.fg, backgroundColor: t.bgSubtle }]}>
              <View style={styles.flex}>
                <Text style={[styles.noticeTitle, { color: t.fg }]}>
                  {activeClassTestMode.title} is over
                </Text>
                <Text style={[styles.noticeSub, { color: t.inkMuted }]}>
                  Resume your regular plan with 0 overdue?
                </Text>
              </View>
              <Pressable
                onPress={() =>
                  setResumePromptDismissedFor(`${activeClassTestMode.milestoneId}:${todayIso}`)
                }
                style={styles.keepOpenBtn}
              >
                <Text style={[styles.keepOpenText, { color: t.inkMuted }]}>Later</Text>
              </Pressable>
              <AnimeInkPressable
                onPress={() => setFinishTestVisible(true)}
                style={[styles.noticeBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.noticeBtnText, { color: t.onFill }]}>RESUME</Text>
              </AnimeInkPressable>
            </View>
          ) : null}

          {/* ── HIS MODE: MATHS & REASONING ONLY + SYLLABUS RECAP ── */}
          {!isHer ? (
            <>
              <BoundSectionRule
                label="CLASSES"
                right={
                  <Text style={[styles.secMeta, { color: accentText }]}>
                    {Number(mathsLoggedTodayCount > 0) + Number(reasoningLoggedTodayCount > 0)} / 2
                  </Text>
                }
              />

              {/* Maths Hero Row */}
              <View style={[styles.classRow, { borderBottomColor: t.hairline }]}>
                {slashKeys.maths_row ? (
                  <LocalInkSlash triggerKey={slashKeys.maths_row} surface={t.isDark ? 'dark' : 'light'} />
                ) : null}
                <View style={styles.flex}>
                  <View style={styles.classTitleRow}>
                    <Text
                      style={[
                        styles.classTitle,
                        {
                          color: mathsLoggedTodayCount > 0 ? t.inkMuted : t.fg,
                          textDecorationLine: mathsLoggedTodayCount > 0 ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      Maths Hero
                    </Text>
                    <Text style={[styles.classDur, { color: t.inkMuted }]}>120M</Text>
                  </View>
                  <View style={styles.classMetaRow}>
                    <Text style={[styles.classSub, { color: t.inkMuted }]}>Class </Text>
                    <SteppingCounter
                      value={mathsHero.classesDone + 1}
                      style={styles.classSubBold}
                      color={accentText}
                    />
                    <Text style={[styles.classSub, { color: t.inkMuted }]}>
                      {` · ${mathsCoveredProgress.done}/${mathsCoveredProgress.total} chapters`}
                    </Text>
                  </View>
                  <View style={styles.classLinks}>
                    <Pressable
                      onPress={() => {
                        setMathsClassDraft(String(mathsHero.classesDone + 1));
                        setMathsEditVisible(true);
                      }}
                      style={styles.textLinkBtn}
                    >
                      <Text style={[styles.textLink, { color: t.inkMuted }]}>Set class #</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setMathsTopicsVisible(true)}
                      style={styles.textLinkBtn}
                    >
                      <Text style={[styles.textLink, { color: accentText }]}>Topics</Text>
                    </Pressable>
                  </View>
                </View>

                <AnimeInkPressable
                  onPress={handleLogMaths}
                  accessibilityRole="button"
                  accessibilityLabel="Log Maths Hero class"
                  style={[
                    styles.classActionBtn,
                    {
                      backgroundColor:
                        mathsLoggedTodayCount > 0 ? t.bgSubtle : t.actionFill,
                      borderColor: t.actionFill,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.classActionText,
                      {
                        color:
                          mathsLoggedTodayCount > 0 ? accentText : t.onFill,
                      },
                    ]}
                  >
                    {mathsLoggedTodayCount > 0 ? `+1 (${mathsLoggedTodayCount})` : '+1 CLASS'}
                  </Text>
                </AnimeInkPressable>
              </View>

              {/* Reasoning Row */}
              <View style={[styles.classRow, { borderBottomColor: t.fg }]}>
                {slashKeys.reas_row ? (
                  <LocalInkSlash triggerKey={slashKeys.reas_row} surface={t.isDark ? 'dark' : 'light'} />
                ) : null}
                <View style={styles.flex}>
                  <View style={styles.classTitleRow}>
                    <Text
                      style={[
                        styles.classTitle,
                        {
                          color: reasoningLoggedTodayCount > 0 ? t.inkMuted : t.fg,
                          textDecorationLine: reasoningLoggedTodayCount > 0 ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      Reasoning
                    </Text>
                    <Text style={[styles.classDur, { color: t.inkMuted }]}>45M</Text>
                  </View>
                  <Text style={[styles.classSub, { color: t.inkMuted }]}>
                    {reasoning.activeTopicTitle
                      ? `${reasoning.activeTopicTitle} · Class ${reasoning.activeClassesDone + 1}`
                      : 'Tap to pick your current topic'}
                  </Text>
                  <View style={styles.classLinks}>
                    <Pressable
                      onPress={() => setPickerVisible(true)}
                      style={styles.textLinkBtn}
                    >
                      <Text style={[styles.textLink, { color: accentText }]}>
                        {reasoning.activeTopicTitle ? 'Change topic' : 'Pick topic'}
                      </Text>
                    </Pressable>
                    {reasoning.activeTopicTitle ? (
                      <Pressable
                        onPress={() => {
                          finishReasoningTopic(todayIso);
                          triggerHaptic('success');
                          showToastWithUndo('Finished Reasoning topic');
                        }}
                        style={styles.textLinkBtn}
                      >
                        <Text style={[styles.textLink, { color: t.inkMuted }]}>Finish topic</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <AnimeInkPressable
                  onPress={handleLogReasoning}
                  accessibilityRole="button"
                  accessibilityLabel="Log Reasoning class"
                  style={[
                    styles.classActionBtn,
                    {
                      backgroundColor:
                        reasoningLoggedTodayCount > 0 ? t.bgSubtle : t.actionFill,
                      borderColor: t.actionFill,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.classActionText,
                      {
                        color:
                          reasoningLoggedTodayCount > 0 ? accentText : t.onFill,
                      },
                    ]}
                  >
                    {reasoningLoggedTodayCount > 0 ? `+1 (${reasoningLoggedTodayCount})` : '+1 CLASS'}
                  </Text>
                </AnimeInkPressable>
              </View>

              {/* Automatic Recap of Subtopics Ticked in Syllabus Today */}
              <BoundSectionRule
                label="LOGGED IN SYLLABUS TODAY"
                right={
                  <Text style={[styles.secMeta, { color: t.inkMuted }]}>
                    {hisSyllabusLoggedToday.length}
                  </Text>
                }
              />

              {hisSyllabusLoggedToday.length === 0 ? (
                <Pressable
                  onPress={() => router.navigate('/subjects' as never)}
                  accessibilityRole="button"
                  style={[styles.emptyLedgerRow, { borderBottomColor: t.hairline }]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.emptyLedgerTitle, { color: t.fg }]}>
                      Tick Computers, English &amp; GA in Syllabus
                    </Text>
                    <Text style={[styles.emptyLedgerSub, { color: t.inkMuted }]}>
                      Anything you check off today appears right here automatically.
                    </Text>
                  </View>
                  <ChevronRight size={18} color={accentText} strokeWidth={2} />
                </Pressable>
              ) : (
                hisSyllabusLoggedToday.map((blk) => (
                  <View
                    key={blk.id}
                    style={[styles.recapRow, { borderBottomColor: t.hairline }]}
                  >
                    <View style={[styles.recapDot, { backgroundColor: accentFill }]} />
                    <View style={styles.flex}>
                      <Text style={[styles.recapTitle, { color: t.fg }]}>{blk.title}</Text>
                      <Text style={[styles.recapSub, { color: t.inkMuted }]}>{blk.subject}</Text>
                    </View>
                    <Text style={[styles.recapMins, { color: t.inkMuted }]}>{blk.mins}M</Text>
                  </View>
                ))
              )}
            </>
          ) : (
            /* ── HER MODE: CALM NURSING TODAY ── */
            <>
              <BoundSectionRule
                label={activeClassTestMode ? 'TEST TASKS TODAY' : 'TODAY’S STUDY'}
                right={
                  <Text style={[styles.secMeta, { color: accentText }]}>
                    {doneCardsCount} / {todayCards.length}
                  </Text>
                }
              />

              {todayCards.length === 0 ? (
                <View style={[styles.emptyHerBox, { borderBottomColor: t.hairline }]}>
                  <Text style={[styles.emptyLedgerTitle, { color: t.fg }]}>
                    Nothing scheduled for today.
                  </Text>
                  <View style={styles.emptyHerActions}>
                    <AnimeInkPressable
                      onPress={() => setPlanVisible(true)}
                      style={[styles.noticeBtn, { backgroundColor: t.nowFill }]}
                    >
                      <Text style={[styles.noticeBtnText, { color: t.onFill }]}>
                        PLAN AUTOMATICALLY
                      </Text>
                    </AnimeInkPressable>
                    <Pressable
                      onPress={() => setAddVisible(true)}
                      style={[styles.outlineBtn, { borderColor: t.fg }]}
                    >
                      <Text style={[styles.outlineBtnText, { color: t.fg }]}>+ ADD TASK</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                todayCards.map((card) => {
                  const done = card.state === 'DONE' || card.state === 'STUDIED';
                  return (
                    <View
                      key={card.id}
                      style={[
                        styles.taskRow,
                        { borderBottomColor: t.hairline },
                      ]}
                    >
                      {slashKeys[card.id] ? (
                        <LocalInkSlash triggerKey={slashKeys[card.id]} surface={t.isDark ? 'dark' : 'light'} />
                      ) : null}
                      <MangaHandTick
                        checked={done}
                        tone="now"
                        size={22}
                        accessibilityLabel={`Toggle ${card.title}`}
                        onPress={() => handleToggleCard(card)}
                      />
                      <Pressable
                        onPress={() => handleToggleCard(card)}
                        onLongPress={() => setActionCard(card)}
                        style={styles.taskBody}
                      >
                        <Text
                          style={[
                            styles.taskTitle,
                            {
                              color: done ? t.inkMuted : t.fg,
                              textDecorationLine: done ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {card.title}
                        </Text>
                        <Text style={[styles.taskSub, { color: t.inkMuted }]}>
                          {card.subject}
                        </Text>
                      </Pressable>
                      <Text style={[styles.taskMins, { color: t.inkMuted }]}>
                        {card.mins}M
                      </Text>
                    </View>
                  );
                })
              )}

              <Pressable
                onPress={() => setAddVisible(true)}
                accessibilityRole="button"
                style={styles.addLineBtn}
              >
                <Text style={[styles.addLineText, { color: accentText }]}>+ Add task</Text>
              </Pressable>
            </>
          )}
        </ScrollView>

        {/* Modals & Sheets */}
        <PersonalNoteSlipSheet
          visible={noteSlipVisible}
          todayIso={todayIso}
          onClose={() => setNoteSlipVisible(false)}
        />
        <ReasoningTopicPickerSheet
          visible={pickerVisible}
          activeTopicId={reasoning.activeTopicId}
          completedTopics={reasoning.completedTopics}
          onSelect={(tp) => {
            pickReasoningTopic(tp.id, tp.title);
            showToastWithUndo(`Reasoning topic: ${tp.title}`);
          }}
          onClose={() => setPickerVisible(false)}
        />
        <MathsHeroTopicSheet
          visible={mathsTopicsVisible}
          onClose={() => setMathsTopicsVisible(false)}
        />
        <ManualDayBuilderSheet
          visible={addVisible}
          isHer={isHer}
          nursingSemester={nursingSemester}
          dateIso={todayIso}
          accent={accentFill}
          onClose={() => setAddVisible(false)}
        />
        <PlanTargetSheet
          visible={planVisible}
          isHer={isHer}
          nursingSemester={nursingSemester}
          onClose={() => setPlanVisible(false)}
        />
        <CardActionSheet
          card={actionCard}
          accent={accentFill}
          isHer={isHer}
          nursingSemester={nursingSemester}
          onClose={() => setActionCard(null)}
          onSetState={(c, st) => {
            if (st === 'DONE' || st === 'PENDING') handleToggleCard(c);
            else setCardState(c.dateIso, c.id, st);
            setActionCard(null);
          }}
          onSaveEdit={(c, patch) => {
            updateCard(c.dateIso, c.id, patch);
            setActionCard(null);
          }}
          onMoveToTomorrow={(c) => {
            moveCardToDate(c.dateIso, c.id, addDays(todayIso as StudyDate, 1));
            setActionCard(null);
          }}
          onMoveToDate={(c, targetIso) => {
            moveCardToDate(c.dateIso, c.id, targetIso);
            setActionCard(null);
          }}
          onRemove={(c) => {
            if (c.logBlockId) removeExternalStudyBlock(c.logBlockId);
            removeCard(c.dateIso, c.id);
            setActionCard(null);
          }}
        />

        {/* Set Maths Class # Modal */}
        <Modal
          visible={mathsEditVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setMathsEditVisible(false)}
        >
          <KeyboardAvoidingView
            style={[styles.overlay, { backgroundColor: t.scrim }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.dialogBox, { backgroundColor: t.bg, borderColor: t.fg }]}>
              <View style={styles.dialogHead}>
                <Text style={[styles.dialogTitle, { color: t.fg }]}>SET MATHS CLASS #</Text>
                <Pressable onPress={() => setMathsEditVisible(false)}>
                  <X size={20} color={t.fg} />
                </Pressable>
              </View>
              <TextInput
                value={mathsClassDraft}
                onChangeText={setMathsClassDraft}
                keyboardType="number-pad"
                autoFocus
                style={[styles.dialogInput, { color: t.fg, borderColor: t.fg, backgroundColor: t.plane }]}
              />
              <Pressable
                onPress={() => {
                  const n = parseInt(mathsClassDraft, 10);
                  if (Number.isFinite(n) && n >= 1) {
                    setMathsHeroClassNumber(n);
                    triggerHaptic('success');
                  }
                  setMathsEditVisible(false);
                }}
                style={[styles.noticeBtn, { backgroundColor: t.actionFill }]}
              >
                <Text style={[styles.noticeBtnText, { color: t.onFill }]}>SAVE</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Finish Class Test Focus Modal */}
        <Modal
          visible={finishTestVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setFinishTestVisible(false)}
        >
          <View style={[styles.overlay, { backgroundColor: t.scrim }]}>
            <View style={[styles.dialogBox, { backgroundColor: t.bg, borderColor: t.nowFill }]}>
              <View style={styles.dialogHead}>
                <Text style={[styles.dialogTitle, { color: t.fg }]}>FINISH CLASS TEST?</Text>
                <Pressable onPress={() => setFinishTestVisible(false)}>
                  <X size={20} color={t.fg} />
                </Pressable>
              </View>
              <Text style={[styles.noticeSub, { color: t.inkMuted }]}>
                Paused regular tasks shift forward by {pausedDaysCount} days (0 overdue).
              </Text>
              <View style={styles.switchRow}>
                <Text style={[styles.switchLabel, { color: t.fg }]}>
                  Keep done test topics as 20m review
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
                style={[styles.noticeBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.noticeBtnText, { color: t.onFill }]}>
                  FINISH &amp; RESUME PLAN
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </BoundBookShell>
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
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin - 4,
    minHeight: 62,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  headline: {
    fontFamily: FONTS.condensed,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: 0.6,
  },
  subhead: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    marginTop: 1,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    width: 42,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mailDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  content: { paddingTop: 12 },
  heroWrap: { paddingHorizontal: GRID.outerMargin, paddingBottom: 2 },
  secMeta: {
    fontFamily: FONTS.condensed,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  noticePanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: GRID.outerMargin,
    marginTop: 12,
    padding: 12,
    borderWidth: 1.5,
  },
  travelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  noticeTitle: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.5 },
  noticeSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2, lineHeight: 16 },
  noticeBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  keepOpenBtn: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  keepOpenText: { fontFamily: FONTS.semibold, fontSize: 12 },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  classTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  classTitle: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22 },
  classDur: { fontFamily: FONTS.condensed, fontSize: 14, fontVariant: ['tabular-nums'] },
  classMetaRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  classSub: { fontFamily: FONTS.regular, fontSize: 13 },
  classSubBold: { fontFamily: FONTS.condensed, fontSize: 16, fontVariant: ['tabular-nums'] },
  classLinks: { flexDirection: 'row', gap: 14, marginTop: 6 },
  textLinkBtn: { minHeight: 30, justifyContent: 'center' },
  textLink: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
  classActionBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classActionText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  emptyLedgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 10,
  },
  emptyLedgerTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  emptyLedgerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2, lineHeight: 17 },
  recapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  recapDot: { width: 6, height: 6 },
  recapTitle: { fontFamily: FONTS.medium, fontSize: 14 },
  recapSub: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 1 },
  recapMins: { fontFamily: FONTS.condensed, fontSize: 14, fontVariant: ['tabular-nums'] },
  emptyHerBox: {
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    paddingVertical: 20,
    borderBottomWidth: 1,
    gap: 12,
  },
  emptyHerActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  outlineBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GRID.outerMargin - 6,
    paddingRight: GRID.outerMargin,
    minHeight: 54,
    borderBottomWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    gap: 2,
  },
  taskBody: { flex: 1, paddingVertical: 10, gap: 2 },
  taskTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  taskSub: { fontFamily: FONTS.regular, fontSize: 12 },
  taskMins: { fontFamily: FONTS.condensed, fontSize: 14, fontVariant: ['tabular-nums'], paddingLeft: 6 },
  addLineBtn: {
    paddingLeft: GRID.outerMargin + 4,
    paddingVertical: 14,
    minHeight: 46,
    justifyContent: 'center',
  },
  addLineText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  overlay: { flex: 1, justifyContent: 'center', padding: 24 },
  dialogBox: { borderWidth: 2, padding: 18, gap: 12 },
  dialogHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dialogTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  dialogInput: {
    borderWidth: 1.5,
    minHeight: 48,
    paddingHorizontal: 12,
    fontFamily: FONTS.condensed,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  switchLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
});
