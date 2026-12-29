import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Check,
  Home,
  Mail,
  Plus,
  Settings,
  Stethoscope,
} from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { CardActionSheet } from '../../components/personal/CardActionSheet';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import { ReasoningTopicPickerSheet } from '../../components/personal/ReasoningTopicPickerSheet';
import { WeeklyImportSheet } from '../../components/personal/WeeklyImportSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  formatCalendarDayLabel,
  normalizeClassTestTitle,
} from '../../core/planner/personalPlanner';
import { addDays, getCurrentCalendarDate } from '../../core/time/studyDate';
import { getGreetingForHour, useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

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
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const markTopicDoneByIdOrTitle = useExamStore((s) => s.markTopicDoneByIdOrTitle);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);

  const openSettings = useModalHostStore((s) => s.openSettings);
  const openClassTest = useModalHostStore((s) => s.openClassTest);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const { todayIso, hour } = useLiveCalendarDate();

  // Pure Zustand v5 selectors with module-level fallback constant.
  const todayCards = useWeeklyStore((s) => s.cardsByDate[todayIso] ?? EMPTY_WEEKLY_CARDS);
  const mathsHero = useWeeklyStore((s) => s.mathsHero);
  const reasoning = useWeeklyStore((s) => s.reasoning);
  const logMathsHeroClass = useWeeklyStore((s) => s.logMathsHeroClass);
  const pickReasoningTopic = useWeeklyStore((s) => s.pickReasoningTopic);
  const logReasoningClass = useWeeklyStore((s) => s.logReasoningClass);
  const finishReasoningTopic = useWeeklyStore((s) => s.finishReasoningTopic);
  const undoLastClassLog = useWeeklyStore((s) => s.undoLastClassLog);
  const setCardState = useWeeklyStore((s) => s.setCardState);
  const undoLastCardState = useWeeklyStore((s) => s.undoLastCardState);
  const updateCard = useWeeklyStore((s) => s.updateCard);
  const removeCard = useWeeklyStore((s) => s.removeCard);

  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [noteSlipVisible, setNoteSlipVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [importVisible, setImportVisible] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [actionCard, setActionCard] = useState<WeeklyCard | null>(null);

  const prevPendingCountRef = useRef<number>(0);
  const dayClearedFiredForDateRef = useRef<string | null>(null);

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
  const tickTone: 'action' | 'now' = isHer ? 'now' : 'action';

  const pausedForTravel = Boolean(isHer && profile?.vacationPaused);
  const classTestPausedMain = Boolean(
    isHer &&
      profile?.activeClassTestMode &&
      (profile.activeClassTestMode.mainPlanBehavior ?? 'PAUSE') === 'PAUSE',
  );
  const herName = isHer ? (profile?.displayName?.trim() ?? '') : '';
  const herGreeting = getGreetingForHour(hour, herName);
  const personTitle = isHer
    ? `Sem ${profile?.nursingSemester ?? 3}`
    : profile?.displayName || 'My Prep';

  const doneCount = todayCards.filter((c) => c.state === 'DONE' || c.state === 'STUDIED').length;
  const totalCount = todayCards.length;
  const pendingCount = todayCards.filter((c) => c.state === 'PENDING').length;
  const allDoneToday = totalCount > 0 && pendingCount === 0;
  const progressPct = totalCount > 0 ? Math.min(100, (doneCount / totalCount) * 100) : 0;

  // Compact 7-day consistency dots for current week (Mon..Sun)
  const weekDots = useMemo(() => {
    const [y, m, d] = todayIso.split('-').map(Number);
    const dt = new Date(y, m - 1, d, 12, 0, 0);
    const diffToMon = (dt.getDay() + 6) % 7;
    const mondayIso = addDays(todayIso as StudyDate, -diffToMon);
    const doneDates = new Set<string>();
    for (const b of studyBlocks) {
      if (b.workspace_id === activeWorkspaceId && b.status === 'DONE' && b.completed_at) {
        doneDates.add(getCurrentCalendarDate(b.completed_at));
      }
    }
    return WEEK_DOT_DAYS.map((wd) => {
      const dIso = addDays(mondayIso, wd.offset);
      return {
        key: dIso,
        label: wd.label,
        done: doneDates.has(dIso),
        isToday: dIso === todayIso,
      };
    });
  }, [studyBlocks, activeWorkspaceId, todayIso]);

  // Single-fire DAY_CLEARED per day when pendingCount transitions > 0 -> 0
  useEffect(() => {
    if (
      totalCount > 0 &&
      prevPendingCountRef.current > 0 &&
      pendingCount === 0 &&
      dayClearedFiredForDateRef.current !== todayIso
    ) {
      dayClearedFiredForDateRef.current = todayIso;
      triggerSakuga({
        kind: 'DAY_CLEARED',
        nonce: Date.now(),
        dayNumber: 1,
        variant: isHer ? 'SAKURA' : 'SHONEN',
      });
    }
    prevPendingCountRef.current = pendingCount;
  }, [pendingCount, totalCount, todayIso, isHer, triggerSakuga]);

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
    showToastWithUndo(`Maths Hero Class ${updated.classesDone} logged (120m)`, () => {
      const undone = undoLastClassLog();
      if (undone) removeExternalStudyBlock(undone.blockId);
    });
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
      `${updated.activeTopicTitle} Class ${updated.activeClassesDone} logged (45m)`,
      () => {
        const undone = undoLastClassLog();
        if (undone) removeExternalStudyBlock(undone.blockId);
      },
    );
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
          text: 'Mark Finished',
          onPress: () => {
            const finished = finishReasoningTopic(todayIso);
            if (!finished) return;
            markTopicDoneByIdOrTitle(finished.topicId, finished.topicTitle);
            triggerHaptic('success');
            showKuonAlert(
              `${finished.topicTitle} finished`,
              'Saved to completed topics and Syllabus. Pick your next Reasoning topic whenever ready.',
              [
                { text: 'Later', style: 'cancel' },
                { text: 'Pick Next', onPress: () => setPickerVisible(true) },
              ],
              'action',
            );
          },
        },
      ],
      'action',
    );
  };

  const handleCardSetState = (card: WeeklyCard, nextState: WeeklyCardState) => {
    const logBlockId =
      nextState === 'DONE' || nextState === 'STUDIED'
        ? `snap_${todayIso}_${card.id}`
        : null;
    setCardState(todayIso, card.id, nextState, { logBlockId });
    if (nextState === 'DONE' || nextState === 'STUDIED') {
      logExternalStudyBlock({
        id: logBlockId!,
        title: card.title,
        subject: card.subject,
        mins: card.mins,
        topicId: card.topicId,
        markTopicDone: nextState === 'DONE',
      });
      fireDoneEffects(card.id);
      const label = nextState === 'DONE' ? 'Done' : 'Studied';
      showToastWithUndo(`${label}: ${card.title}`, () => {
        const undone = undoLastCardState();
        if (undone?.insertedBlockId) {
          removeExternalStudyBlock(undone.insertedBlockId);
        }
      });
    } else if (nextState === 'SKIPPED') {
      showToastWithUndo(`Skipped: ${card.title}`, () => {
        undoLastCardState();
      });
    }
  };

  const lastMathsDate =
    mathsHero.history.length > 0
      ? mathsHero.history[mathsHero.history.length - 1].dateIso
      : null;

  const activeCtTitle = profile?.activeClassTestMode
    ? normalizeClassTestTitle(profile.activeClassTestMode.title)
    : '';

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      {/* Masthead */}
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerLeft}>
          {isHer ? (
            <View style={styles.herEyebrowRow}>
              <Stethoscope size={14} color={accentText} strokeWidth={2.2} />
              <Text style={[styles.dateText, { color: t.inkMuted }]}>
                SEM {profile?.nursingSemester ?? 3} · {formatCalendarDayLabel(todayIso).toUpperCase()}
              </Text>
            </View>
          ) : (
            <Text style={[styles.dateText, { color: t.inkMuted }]}>
              {formatCalendarDayLabel(todayIso).toUpperCase()} · {personTitle.toUpperCase()}
            </Text>
          )}
          <View style={styles.titleRow}>
            <Text
              numberOfLines={1}
              style={[isHer ? styles.herGreetingTitle : styles.pageTitle, { color: t.fg }]}
            >
              {isHer ? herGreeting : 'TODAY'}
            </Text>
            {totalCount > 0 ? (
              <Text style={[styles.counter, { color: accentText }]}>
                {doneCount} / {totalCount} done
              </Text>
            ) : null}
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setAddVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add to today"
            style={styles.iconBtn}
          >
            <Plus size={22} color={t.fg} strokeWidth={2.2} />
          </Pressable>
          {isHer ? (
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setNoteSlipVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={
                allDoneToday ? 'Open note for today, unread' : 'Open note for today'
              }
              style={styles.iconBtn}
            >
              <Mail size={21} color={t.fg} strokeWidth={2} />
              {allDoneToday ? (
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
            <Settings size={21} color={t.fg} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {/* Progress strip */}
      <View style={[styles.progressTrack, { backgroundColor: t.hairline }]}>
        <View
          style={[
            styles.progressFill,
            { backgroundColor: accentFill, width: `${progressPct}%` },
          ]}
        />
      </View>
      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {/* 7-day consistency dots */}
        <View style={styles.metaStrip}>
          <View style={styles.dotsRow}>
            {weekDots.map((dot) => (
              <View key={dot.key} style={styles.dotCol}>
                <View
                  style={[
                    styles.weekDot,
                    {
                      borderColor: dot.isToday || dot.done ? accentFill : t.controlOutline,
                      backgroundColor: dot.done ? accentFill : 'transparent',
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.dotLabel,
                    { color: dot.isToday ? accentText : t.inkMuted },
                  ]}
                >
                  {dot.label}
                </Text>
              </View>
            ))}
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setAddVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add card to today"
            style={[styles.addChip, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <Plus size={13} color={t.fg} strokeWidth={2.4} />
            <Text style={[styles.addChipText, { color: t.fg }]}>Add to Today</Text>
          </Pressable>
        </View>

        {/* Her Travel Pause / Class Test Banner */}
        {isHer && pausedForTravel ? (
          <View style={[styles.travelBanner, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
            <MangaHalftoneBand color={t.nowFill} height={10} rows={2} opacity={0.2} />
            <View style={styles.travelInner}>
              <View style={styles.bannerText}>
                <View style={styles.travelTitleRow}>
                  <Home size={16} color={t.nowText} strokeWidth={2.2} />
                  <Text style={[styles.bannerTitle, { color: t.fg }]}>
                    {herName ? `Safe travels home, ${herName}` : 'Safe travels home'}
                  </Text>
                </View>
                <Text style={[styles.bannerSub, { color: t.inkMuted }]}>
                  Your semester plan is paused and safe.
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  triggerHaptic('success');
                  setHerVacationPaused(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="Resume semester plan"
                style={[styles.bannerBtn, { backgroundColor: accentFill }]}
              >
                <Text style={[styles.bannerBtnText, { color: t.onFill }]}>RESUME</Text>
              </Pressable>
            </View>
          </View>
        ) : isHer && profile?.activeClassTestMode ? (
          <View style={[styles.banner, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
            <View style={styles.bannerText}>
              <Text style={[styles.bannerTitle, { color: t.fg }]}>{activeCtTitle}</Text>
              <Text style={[styles.bannerSub, { color: t.inkMuted }]}>
                Class test active · tap to log sessions or score
              </Text>
            </View>
            <Pressable
              onPress={() => openClassTest()}
              accessibilityRole="button"
              accessibilityLabel="Open class test screen"
              style={[styles.bannerBtn, { backgroundColor: t.nowFill }]}
            >
              <Text style={[styles.bannerBtnText, { color: t.onFill }]}>OPEN</Text>
            </Pressable>
          </View>
        ) : null}

        {/* His Mode: strictly two simple class-log cards (zero Maths/Reasoning topic leak) */}
        {!isHer ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionEyebrow, { color: t.inkMuted }]}>CLASS LOGS</Text>
            <View style={[styles.classCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
              <View style={styles.classCardTop}>
                <View style={styles.classCardText}>
                  <Text style={[styles.classTitle, { color: t.fg }]}>Maths Hero</Text>
                  <Text style={[styles.classSub, { color: t.inkMuted }]}>
                    {mathsHero.classesDone > 0
                      ? `Class ${mathsHero.classesDone} done${lastMathsDate ? ` · Last ${lastMathsDate}` : ''}`
                      : 'Ready for Class 1'}
                  </Text>
                </View>
                <Pressable
                  onPress={handleLogMathsHero}
                  accessibilityRole="button"
                  accessibilityLabel={`Mark Maths Hero Class ${mathsHero.classesDone + 1} done`}
                  style={[styles.classBtn, { backgroundColor: t.actionFill }]}
                >
                  <Text style={[styles.classBtnText, { color: t.onFill }]}>
                    + Class {mathsHero.classesDone + 1} Done
                  </Text>
                </Pressable>
              </View>
              <LocalInkSlash
                triggerKey={slashKeys.maths_hero ?? 0}
                surface={t.isDark ? 'dark' : 'light'}
              />
            </View>

            <View style={[styles.classCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
              <View style={styles.classCardTop}>
                <View style={styles.classCardText}>
                  <Text style={[styles.classTitle, { color: t.fg }]}>
                    Reasoning
                  </Text>
                  <Text style={[styles.classSub, { color: t.inkMuted }]}>
                    {reasoning.activeTopicTitle
                      ? `${reasoning.activeTopicTitle} · Class ${reasoning.activeClassesDone} done`
                      : 'No active topic picked'}
                  </Text>
                </View>
                {reasoning.activeTopicId ? (
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setPickerVisible(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Switch reasoning topic"
                    style={[styles.switchBtn, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.switchBtnText, { color: t.fg }]}>Switch</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setPickerVisible(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Pick reasoning topic"
                    style={[styles.classBtn, { backgroundColor: t.actionFill }]}
                  >
                    <Text style={[styles.classBtnText, { color: t.onFill }]}>Pick Topic</Text>
                  </Pressable>
                )}
              </View>

              {reasoning.activeTopicId ? (
                <View style={styles.reasoningActions}>
                  <Pressable
                    onPress={handleLogReasoningClass}
                    accessibilityRole="button"
                    accessibilityLabel={`Mark class ${reasoning.activeClassesDone + 1} done`}
                    style={[styles.classBtn, { flex: 1, backgroundColor: t.actionFill }]}
                  >
                    <Text style={[styles.classBtnText, { color: t.onFill }]}>
                      + Class {reasoning.activeClassesDone + 1} Done
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleFinishReasoningTopic}
                    accessibilityRole="button"
                    accessibilityLabel="Mark reasoning topic finished"
                    style={[styles.finishTopicBtn, { borderColor: t.actionFill }]}
                  >
                    <Check size={15} color={t.actionText} strokeWidth={2.5} />
                    <Text style={[styles.finishTopicText, { color: t.actionText }]}>
                      Topic Finished
                    </Text>
                  </Pressable>
                </View>
              ) : null}
              <LocalInkSlash
                triggerKey={slashKeys.reasoning_yt ?? 0}
                surface={t.isDark ? 'dark' : 'light'}
              />
            </View>
          </View>
        ) : null}

        {/* Frozen Today List (strictly ordered by position ASC) */}
        {!pausedForTravel && !classTestPausedMain ? (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionEyebrow, { color: t.inkMuted }]}>
              {isHer ? "TODAY'S PLAN" : 'SELF-STUDY CARDS'}
            </Text>
            {todayCards.length === 0 ? (
              <View style={[styles.emptyCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                <Text style={[styles.emptyTitle, { color: t.fg }]}>
                  Nothing planned for today
                </Text>
                <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                  {isHer
                    ? 'Build your day manually from Syllabus or add a custom college task.'
                    : 'Import your weekly JSON plan or add a card directly to today.'}
                </Text>
                <View style={styles.emptyBtns}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      if (isHer) {
                        router.push('/plan' as never);
                      } else {
                        setImportVisible(true);
                      }
                    }}
                    accessibilityRole="button"
                    style={[styles.emptyPrimaryBtn, { backgroundColor: accentFill }]}
                  >
                    <Text style={[styles.emptyPrimaryText, { color: t.onFill }]}>
                      {isHer ? 'Plan Today' : 'Import Week'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setAddVisible(true);
                    }}
                    accessibilityRole="button"
                    style={[styles.emptySecondaryBtn, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.emptySecondaryText, { color: t.fg }]}>
                      + Add Card
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={[styles.cardList, { borderTopColor: t.fg }]}>
                {todayCards.map((card) => {
                  const isDone = card.state === 'DONE';
                  const isStudied = card.state === 'STUDIED';
                  const isSkipped = card.state === 'SKIPPED';
                  return (
                    <View
                      key={card.id}
                      style={[
                        styles.studyRow,
                        {
                          borderBottomColor: t.hairline,
                          backgroundColor: isDone || isStudied ? t.plane : t.bg,
                          opacity: isSkipped ? 0.52 : 1,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.subjectStripe,
                          {
                            backgroundColor: accentFill,
                            opacity: isDone || isSkipped ? 0.35 : 1,
                          },
                        ]}
                      />
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          setActionCard(card);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Open actions for ${card.title}`}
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
                        <View style={styles.tagRow}>
                          <Text style={[styles.microTag, { color: accentText }]}>
                            {card.subject.toUpperCase()}
                          </Text>
                          <Text style={[styles.microTagMuted, { color: t.inkMuted }]}>
                            {card.mins}m
                          </Text>
                          {isStudied ? (
                            <Text style={[styles.microTag, { color: accentText }]}>
                              STUDIED
                            </Text>
                          ) : isSkipped ? (
                            <Text style={[styles.microTagMuted, { color: t.inkMuted }]}>
                              SKIPPED
                            </Text>
                          ) : null}
                        </View>
                        {card.note ? (
                          <Text style={[styles.noteText, { color: t.inkMuted }]}>
                            {card.note}
                          </Text>
                        ) : null}
                      </Pressable>
                      <MangaHandTick
                        checked={isDone || isStudied}
                        tone={tickTone}
                        accessibilityLabel={
                          isDone ? `${card.title} done` : `Mark ${card.title} done`
                        }
                        onPress={() => {
                          if (isDone) {
                            setActionCard(card);
                          } else {
                            handleCardSetState(card, 'DONE');
                          }
                        }}
                      />
                      <LocalInkSlash
                        triggerKey={slashKeys[card.id] ?? 0}
                        surface={t.isDark ? 'dark' : 'light'}
                      />
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {/* Quiet bottom utility actions */}
        <View style={styles.quickRow}>
          {isHer ? (
            <>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  openClassTest();
                }}
                accessibilityRole="button"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>CLASS TEST</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setHerVacationPaused(!pausedForTravel);
                }}
                accessibilityRole="button"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>
                  {pausedForTravel ? 'RESUME' : 'PAUSE TRAVEL'}
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setImportVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
            >
              <Text style={[styles.quickText, { color: t.fg }]}>IMPORT WEEK</Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => router.push('/notes' as never)}
            accessibilityRole="button"
            style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <Text style={[styles.quickText, { color: t.fg }]}>ADD NOTE</Text>
          </Pressable>
        </View>
      </ScrollView>

      <CardActionSheet
        card={actionCard}
        accent={accentFill}
        onSetState={handleCardSetState}
        onSaveEdit={(card, patch) => updateCard(todayIso, card.id, patch)}
        onRemove={(card) => removeCard(todayIso, card.id)}
        onClose={() => setActionCard(null)}
      />

      <ManualDayBuilderSheet
        visible={addVisible}
        dateIso={todayIso}
        isHer={isHer}
        accent={accentFill}
        onClose={() => setAddVisible(false)}
      />

      <WeeklyImportSheet
        visible={importVisible}
        accent={accentFill}
        onClose={() => setImportVisible(false)}
        onSaved={({ dayCount, cardCount }) => {
          showToastWithUndo(`Imported ${cardCount} cards across ${dayCount} days`);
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: GRID.ruleThick,
  },
  headerLeft: { flex: 1, gap: 2 },
  herEyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  dateText: { ...TYPE.label, fontSize: 11, letterSpacing: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 34, letterSpacing: 0.6 },
  herGreetingTitle: { fontFamily: FONTS.condensed, fontSize: 24, lineHeight: 30, letterSpacing: 0.3, flexShrink: 1 },
  counter: { fontFamily: FONTS.bold, fontSize: 14 },
  iconBtn: { width: 42, minHeight: 44, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  mailDot: { position: 'absolute', top: 10, right: 9, width: 6, height: 6, borderRadius: 3 },
  progressTrack: { height: 4, width: '100%' },
  progressFill: { height: 4 },
  content: { padding: 16, paddingBottom: 32, gap: 16 },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dotCol: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  weekDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.4 },
  dotLabel: { fontFamily: FONTS.bold, fontSize: 9, lineHeight: 10 },
  addChip: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addChipText: { fontFamily: FONTS.bold, fontSize: 11 },
  sectionBlock: { gap: 8 },
  sectionEyebrow: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 1 },
  classCard: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: GRID.ruleThick,
    padding: 12,
    gap: 10,
  },
  classCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  classCardText: { flex: 1, gap: 2 },
  classTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  classSub: { fontFamily: FONTS.medium, fontSize: 12 },
  classBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classBtnText: { fontFamily: FONTS.bold, fontSize: 12 },
  switchBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchBtnText: { fontFamily: FONTS.semibold, fontSize: 12 },
  reasoningActions: { flexDirection: 'row', gap: 8 },
  finishTopicBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  finishTopicText: { fontFamily: FONTS.bold, fontSize: 12 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: GRID.ruleThick,
    padding: 12,
    gap: 12,
  },
  travelBanner: {
    borderWidth: GRID.ruleThick,
    overflow: 'hidden',
  },
  travelInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 12,
  },
  travelTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bannerText: { flex: 1, gap: 2 },
  bannerTitle: { fontFamily: FONTS.bold, fontSize: 14 },
  bannerSub: { ...TYPE.meta },
  bannerBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerBtnText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.6 },
  cardList: { borderTopWidth: GRID.ruleThick },
  studyRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: 12,
    paddingRight: 8,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  subjectStripe: { width: 4, alignSelf: 'stretch' },
  cardBody: { flex: 1, gap: 4, paddingLeft: 2 },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  tagRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  microTag: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  microTagMuted: { fontFamily: FONTS.medium, fontSize: 11 },
  noteText: { ...TYPE.meta, marginTop: 1 },
  emptyCard: { borderWidth: GRID.ruleHair, padding: 18, gap: 8 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  emptySub: { ...TYPE.meta },
  emptyBtns: { flexDirection: 'row', gap: 8, marginTop: 6 },
  emptyPrimaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPrimaryText: { fontFamily: FONTS.bold, fontSize: 13 },
  emptySecondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySecondaryText: { fontFamily: FONTS.semibold, fontSize: 13 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
});
