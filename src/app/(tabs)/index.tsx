import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowLeftRight,
  Home,
  Keyboard,
  Mail,
  Minus,
  Plus,
  Settings,
  Stethoscope,
} from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { LectureTopicTickSheet } from '../../components/personal/LectureTopicTickSheet';
import { PersonalNoteSlipSheet } from '../../components/personal/PersonalNoteSlipSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  buildPersonalSchedule,
  formatCalendarDayLabel,
  mapStudyBlocksToCompletedHistory,
  normalizeClassTestTitle,
  type PersonalPlanCard,
} from '../../core/planner/personalPlanner';
import { addDays, getCurrentCalendarDate } from '../../core/time/studyDate';
import { getGreetingForHour, useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { StudyDate } from '../../types/schema';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const TRI_META_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));
const WEEK_DOT_DAYS = [
  { offset: 0, label: 'M' },
  { offset: 1, label: 'T' },
  { offset: 2, label: 'W' },
  { offset: 3, label: 'T' },
  { offset: 4, label: 'F' },
  { offset: 5, label: 'S' },
  { offset: 6, label: 'S' },
] as const;

function getShortUnitTag(label: string | null | undefined): string | null {
  if (!label) return null;
  const m = label.match(/Unit\s+\d+/i);
  return m ? m[0] : null;
}

function formatMinsCompact(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

export default function TodayScreen() {
  const t = useTokens();
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const togglePersonalCardDone = useExamStore((s) => s.togglePersonalCardDone);
  const logTopicSessionKeepGoing = useExamStore((s) => s.logTopicSessionKeepGoing);
  const finishLivingTopic = useExamStore((s) => s.finishLivingTopic);
  const logHabitPracticeSet = useExamStore((s) => s.logHabitPracticeSet);
  const completeSpacedRevision = useExamStore((s) => s.completeSpacedRevision);
  const toggleLightDay = useExamStore((s) => s.toggleLightDay);
  const swapTodayTopic = useExamStore((s) => s.swapTodayTopic);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);

  const openSettings = useModalHostStore((s) => s.openSettings);
  const openBatchPlanner = useModalHostStore((s) => s.openBatchPlanner);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [lectureTickSubject, setLectureTickSubject] = useState<'Maths' | 'Reasoning' | null>(null);
  const [noteSlipVisible, setNoteSlipVisible] = useState(false);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [sessionMinsDraft, setSessionMinsDraft] = useState<number>(45);
  const [weakOnFinish, setWeakOnFinish] = useState<boolean>(false);
  const prevPendingCountRef = useRef<number>(0);
  const dayClearedFiredForDateRef = useRef<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setExpandedCardId(null);
    }, []),
  );

  const { todayIso, hour } = useLiveCalendarDate();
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

  const schedule = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const topics = canonicalTopics
      .filter((ct) => linked.has(ct.id) && ct.skipped === 0)
      .map((ct) => {
        const meta = TRI_META_BY_ID.get(ct.id);
        return {
          id: ct.id,
          title: ct.title,
          subject: ct.subject,
          recommendedMins:
            meta?.recommendedMins ?? Math.max(20, Math.round(ct.est_hours * 60)),
          exams: meta?.exams,
          isDone: ct.mastery_status === 'SOLID',
          priorityOrder: ct.priority_order,
        };
      });

    const completedHistory = mapStudyBlocksToCompletedHistory(
      studyBlocks,
      activeWorkspaceId,
      getCurrentCalendarDate,
      profile?.lectureSubjects,
    );

    return buildPersonalSchedule({
      role: isHer ? 'her_nursing' : 'his_competitive',
      todayIso,
      horizonDays: 14,
      dailyMinutes: profile?.dailyMinutes ?? 120,
      revisionWeekday: profile?.revisionWeekday ?? 0,
      subjectWeekdays: profile?.subjectWeekdays,
      topicStates: profile?.topicStates,
      manualDayOverrides: profile?.manualDayOverrides,
      lightDayDate: profile?.lightDayDate,
      todaySwappedOut: profile?.todaySwappedOut,
      lockedExamIds: profile?.lockedExamIds,
      examDates: profile?.examDates,
      manualExamOrder: profile?.manualExamOrder,
      lectureSubjects: profile?.lectureSubjects,
      mathsHeroLabel: profile?.mathsHeroLabel,
      reasoningCourseLabel: profile?.reasoningCourseLabel,
      activeBatchTopicIds: profile?.activeBatchTopicIds,
      activeBatchTargetDays: profile?.activeBatchTargetDays,
      nursingSemester: profile?.nursingSemester,
      semesterExamDate: profile?.semesterExamDate ?? activeWs?.exam_date ?? null,
      nursingSubjectExamDates: profile?.nursingSubjectExamDates,
      vacationPaused: profile?.vacationPaused,
      activeClassTestMode: profile?.activeClassTestMode,
      topics,
      completedHistory,
    });
  }, [
    workspaceTopics,
    canonicalTopics,
    activeWorkspaceId,
    studyBlocks,
    profile,
    activeWs?.exam_date,
    isHer,
    todayIso,
  ]);

  const doneCount = schedule.todayCards.filter((c) => c.isDone).length;
  const totalCount = schedule.todayCards.length;
  const pendingCount = totalCount - doneCount;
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

  const unitTagByTopicId = useMemo(() => {
    const map = new Map<string, string>();
    if (!isHer) return map;
    for (const ct of canonicalTopics) {
      const tag = getShortUnitTag(ct.pyq_frequency_label);
      if (tag) map.set(ct.id, tag);
    }
    return map;
  }, [isHer, canonicalTopics]);

  const groupedTodaySections = useMemo(() => {
    const cards = schedule.todayCards;
    if (isHer) {
      const study = cards.filter(
        (c) => c.kind !== 'SPACED_REVISION' && c.kind !== 'REVISION_MOCK' && c.kind !== 'TIMED_MOCK',
      );
      const rev = cards.filter(
        (c) => c.kind === 'SPACED_REVISION' || c.kind === 'REVISION_MOCK' || c.kind === 'TIMED_MOCK',
      );
      return [
        { key: 'STUDY', label: "TODAY'S STUDY", cards: study },
        { key: 'REVISION', label: 'REVISION', cards: rev },
      ].filter((sec) => sec.cards.length > 0);
    }
    const lectures = cards.filter((c) => c.kind === 'LECTURE');
    const study = cards.filter(
      (c) =>
        c.kind !== 'LECTURE' &&
        c.kind !== 'HABIT' &&
        c.kind !== 'TYPING',
    );
    const practice = cards.filter((c) => c.kind === 'HABIT' || c.kind === 'TYPING');
    return [
      { key: 'LECTURES', label: 'LECTURES', cards: lectures },
      { key: 'STUDY', label: 'STUDY', cards: study },
      { key: 'PRACTICE', label: 'DAILY PRACTICE', cards: practice },
    ].filter((sec) => sec.cards.length > 0);
  }, [schedule.todayCards, isHer]);

  // Fire DAY_CLEARED strictly once per day when pendingCount transitions > 0 -> 0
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

  const herName = isHer ? (profile?.displayName?.trim() ?? '') : '';
  const herGreeting = getGreetingForHour(hour, herName);

  const fireDoneEffects = (cardId: string) => {
    triggerHaptic('success');
    const nextNonce = Date.now();
    setSlashKeys((prev) => ({ ...prev, [cardId]: nextNonce }));
    triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });
  };

  const isChapterCard = (card: PersonalPlanCard) =>
    !card.isDone &&
    Boolean(card.topicId) &&
    card.sizeTier !== 'HABIT' &&
    (card.kind === 'SELF_STUDY' ||
      card.kind === 'SEMESTER_TOPIC' ||
      card.kind === 'CLASS_TEST_TOPIC');

  const openInlineExpand = (card: PersonalPlanCard) => {
    triggerHaptic('selection');
    if (expandedCardId === card.id) {
      setExpandedCardId(null);
      return;
    }
    setExpandedCardId(card.id);
    setSessionMinsDraft(card.mins || 45);
    setWeakOnFinish(Boolean(card.isWeak));
  };

  const handleToggleDirectCard = (card: PersonalPlanCard) => {
    if (isChapterCard(card)) {
      openInlineExpand(card);
      return;
    }
    if (!card.isDone && card.kind === 'HABIT' && card.topicId) {
      logHabitPracticeSet({
        topicId: card.topicId,
        title: card.title,
        subject: card.subject,
        mins: card.mins,
        dateIso: todayIso,
        recordCardId: card.id,
        manualItemId: card.manualItemId,
      });
      fireDoneEffects(card.id);
      return;
    }
    if (!card.isDone && card.kind === 'SPACED_REVISION' && card.topicId) {
      completeSpacedRevision({
        topicId: card.topicId,
        title: card.title,
        subject: card.subject,
        mins: card.mins,
        dateIso: todayIso,
        recordCardId: card.id,
      });
      fireDoneEffects(card.id);
      return;
    }

    const res = togglePersonalCardDone({ card, todayIso });
    if (res.becameDone) {
      fireDoneEffects(card.id);
      if (!isHer && card.kind === 'LECTURE') {
        const lecSub = card.subject.toLowerCase().includes('math')
          ? 'Maths'
          : card.subject.toLowerCase().includes('reas')
            ? 'Reasoning'
            : null;
        if (lecSub) {
          setTimeout(() => setLectureTickSubject(lecSub), 280);
        }
      }
    }
  };

  const handleKeepGoing = (card: PersonalPlanCard) => {
    if (!card.topicId) return;
    logTopicSessionKeepGoing({
      topicId: card.topicId,
      title: card.title,
      subject: card.subject,
      mins: sessionMinsDraft,
      dateIso: todayIso,
      manualItemId: card.manualItemId,
    });
    setExpandedCardId(null);
    fireDoneEffects(card.id);
  };

  const handleFinishChapter = (card: PersonalPlanCard) => {
    if (!card.topicId) return;
    finishLivingTopic({
      topicId: card.topicId,
      title: card.title,
      subject: card.subject,
      mins: sessionMinsDraft,
      isWeak: weakOnFinish,
      dateIso: todayIso,
      manualItemId: card.manualItemId,
    });
    setExpandedCardId(null);
    fireDoneEffects(card.id);
  };

  const handleClearWeakAndRevise = (card: PersonalPlanCard) => {
    if (!card.topicId) return;
    completeSpacedRevision({
      topicId: card.topicId,
      title: card.title,
      subject: card.subject,
      mins: card.mins,
      clearWeak: true,
      dateIso: todayIso,
      recordCardId: card.id,
    });
    fireDoneEffects(card.id);
  };

  const personTitle = isHer
    ? `Sem ${profile?.nursingSemester ?? 3}`
    : profile?.displayName || 'My Prep';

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
              style={styles.gearBtn}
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
            style={styles.gearBtn}
          >
            <Settings size={22} color={t.fg} strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {/* Single compact progress strip */}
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
        {/* Quiet time/% strip + 7-day consistency dots + 1-tap Light Day toggle */}
        <View style={styles.metaStrip}>
          <View style={styles.metaLeft}>
            <Text style={[styles.metaStripText, { color: t.inkMuted }]}>
              {formatMinsCompact(schedule.stats.minutesLoggedToday)} / {formatMinsCompact(schedule.stats.plannedMinutesToday)} · {schedule.stats.learnedPercent}% learned
            </Text>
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
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              toggleLightDay(todayIso);
            }}
            accessibilityRole="button"
            accessibilityLabel={schedule.lightDayActive ? 'Turn off Light Day' : 'Turn on Light Day'}
            accessibilityState={{ selected: schedule.lightDayActive }}
            style={[
              styles.lightBtn,
              {
                borderColor: schedule.lightDayActive ? accentFill : t.controlOutline,
                backgroundColor: schedule.lightDayActive ? accentFill : 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.lightBtnText,
                { color: schedule.lightDayActive ? t.onFill : t.fg },
              ]}
            >
              {schedule.lightDayActive ? 'LIGHT DAY ON' : 'LIGHT DAY'}
            </Text>
          </Pressable>
        </View>

        {/* Max 1 calm status banner when active */}
        {isHer && schedule.pausedForTravel ? (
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
              <Text style={[styles.bannerTitle, { color: t.fg }]}>
                {schedule.classTestEndedPrompt
                  ? 'Test date passed — finish up?'
                  : activeCtTitle}
              </Text>
              <Text style={[styles.bannerSub, { color: t.inkMuted }]}>
                {schedule.summaryLine}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/class-test' as never)}
              accessibilityRole="button"
              accessibilityLabel="Open class test screen"
              style={[styles.bannerBtn, { backgroundColor: t.nowFill }]}
            >
              <Text style={[styles.bannerBtnText, { color: t.onFill }]}>OPEN</Text>
            </Pressable>
          </View>
        ) : !isHer && schedule.batchComplete ? (
          <View style={[styles.banner, { borderColor: t.actionFill, backgroundColor: t.plane }]}>
            <View style={styles.bannerText}>
              <Text style={[styles.bannerTitle, { color: t.fg }]}>Batch complete</Text>
              <Text style={[styles.bannerSub, { color: t.inkMuted }]}>
                Pick your next set of self-study topics.
              </Text>
            </View>
            <Pressable
              onPress={openBatchPlanner}
              accessibilityRole="button"
              accessibilityLabel="Plan next batch"
              style={[styles.bannerBtn, { backgroundColor: t.actionFill }]}
            >
              <Text style={[styles.bannerBtnText, { color: t.onFill }]}>PLAN NEXT</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Today's study list */}
        {schedule.todayCards.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>
              {schedule.pausedForTravel ? 'Rest easy while traveling' : 'Nothing scheduled today'}
            </Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              {schedule.pausedForTravel
                ? 'Tap Resume above when you are ready to pick up again.'
                : 'Check Plan to view upcoming days or edit any day directly.'}
            </Text>
          </View>
        ) : (
          <View style={styles.sectionsWrap}>
            {groupedTodaySections.map((sec) => (
              <View key={sec.key} style={styles.sectionBlock}>
                <Text style={[styles.sectionEyebrow, { color: t.inkMuted }]}>
                  {sec.label}
                </Text>
                <View style={[styles.cardList, { borderTopColor: t.fg }]}>
                  {sec.cards.map((card) => {
                    const expanded = expandedCardId === card.id && isChapterCard(card);
                    const showSwap =
                      !card.isDone &&
                      !card.isManualOverride &&
                      card.kind === 'SELF_STUDY' &&
                      Boolean(card.topicId);
                    const shortUnit = isHer && card.topicId ? unitTagByTopicId.get(card.topicId) : null;
                    const tagLabel =
                      card.kind === 'HABIT'
                        ? 'HABIT'
                        : card.kind === 'SPACED_REVISION'
                          ? card.isWeak ? 'WEAK REV' : 'REVISION'
                          : card.kind === 'TYPING'
                            ? 'TYPING'
                            : shortUnit
                              ? `${card.subject.toUpperCase()} · ${shortUnit.toUpperCase()}`
                              : card.subject.toUpperCase();

                    return (
                <View
                  key={card.id}
                  style={[
                    styles.cardOuter,
                    {
                      borderBottomColor: t.hairline,
                      backgroundColor: card.isDone ? t.plane : t.bg,
                    },
                  ]}
                >
                  <View style={styles.studyRow}>
                    <View
                      style={[
                        styles.subjectStripe,
                        {
                          backgroundColor:
                            card.kind === 'REVISION_MOCK' || card.kind === 'TIMED_MOCK'
                              ? t.fg
                              : card.isWeak
                                ? t.nowFill
                                : accentFill,
                          opacity: card.isDone ? 0.35 : 1,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => {
                        if (card.kind === 'TYPING' && !card.isDone) {
                          triggerHaptic('selection');
                          openTypingLog();
                        } else if (isChapterCard(card)) {
                          openInlineExpand(card);
                        }
                      }}
                      accessibilityRole={isChapterCard(card) || card.kind === 'TYPING' ? 'button' : 'text'}
                      style={styles.cardBody}
                    >
                      <Text
                        style={[
                          styles.cardTitle,
                          {
                            color: card.isDone ? t.inkMuted : t.fg,
                            textDecorationLine: card.isDone ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {card.title}
                      </Text>
                      <View style={styles.tagRow}>
                        <Text style={[styles.microTag, { color: card.isWeak ? t.nowText : accentText }]}>
                          {tagLabel}
                        </Text>
                        <Text style={[styles.microTagMuted, { color: t.inkMuted }]}>
                          {card.mins}m
                        </Text>
                      </View>
                      {card.revisionFocus ? (
                        <Text style={[styles.noteText, { color: t.inkMuted }]}>
                          {card.revisionFocus}
                        </Text>
                      ) : card.note ? (
                        <Text style={[styles.noteText, { color: t.inkMuted }]}>
                          {card.note}
                        </Text>
                      ) : null}
                    </Pressable>

                    {showSwap ? (
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          if (card.topicId) {
                            swapTodayTopic({ dateIso: todayIso, topicId: card.topicId });
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Swap ${card.title} for today`}
                        style={styles.swapBtn}
                      >
                        <ArrowLeftRight size={17} color={t.inkMuted} strokeWidth={2} />
                      </Pressable>
                    ) : null}

                    {card.kind === 'TYPING' && !card.isDone ? (
                      <Pressable
                        onPress={openTypingLog}
                        accessibilityRole="button"
                        accessibilityLabel="Open Typing Lab"
                        style={styles.swapBtn}
                      >
                        <Keyboard size={18} color={accentText} strokeWidth={2} />
                      </Pressable>
                    ) : null}

                    <MangaHandTick
                      checked={card.isDone}
                      tone={tickTone}
                      accessibilityLabel={
                        card.isDone
                          ? `Unmark ${card.title}`
                          : isChapterCard(card)
                            ? `Log progress on ${card.title}`
                            : `Mark ${card.title} done`
                      }
                      onPress={() => handleToggleDirectCard(card)}
                    />
                    <LocalInkSlash
                      triggerKey={slashKeys[card.id] ?? 0}
                      surface={t.isDark ? 'dark' : 'light'}
                    />
                  </View>

                  {/* Inline 2-way expansion for S/M/L chapter cards */}
                  {expanded ? (
                    <View style={[styles.expandBar, { borderTopColor: t.hairline, backgroundColor: t.plane }]}>
                      <View style={styles.nudgeRow}>
                        <Text style={[styles.nudgeLabel, { color: t.inkMuted }]}>Session</Text>
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setSessionMinsDraft((m) => Math.max(15, m - 15));
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Decrease minutes by 15"
                          style={[styles.nudgeBtn, { borderColor: t.controlOutline }]}
                        >
                          <Minus size={14} color={t.fg} />
                        </Pressable>
                        <Text style={[styles.nudgeVal, { color: t.fg }]}>{sessionMinsDraft}m</Text>
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setSessionMinsDraft((m) => Math.min(240, m + 15));
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Increase minutes by 15"
                          style={[styles.nudgeBtn, { borderColor: t.controlOutline }]}
                        >
                          <Plus size={14} color={t.fg} />
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            setWeakOnFinish((v) => !v);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel="Mark weak on finish"
                          accessibilityState={{ selected: weakOnFinish }}
                          style={[
                            styles.weakChip,
                            {
                              borderColor: weakOnFinish ? t.nowFill : t.controlOutline,
                              backgroundColor: weakOnFinish ? t.nowFill : 'transparent',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.weakChipText,
                              { color: weakOnFinish ? t.onFill : t.fg },
                            ]}
                          >
                            {weakOnFinish ? 'WEAK ON' : 'WEAK'}
                          </Text>
                        </Pressable>
                      </View>

                      <View style={styles.expandActions}>
                        <Pressable
                          onPress={() => handleKeepGoing(card)}
                          accessibilityRole="button"
                          accessibilityLabel={`Studied ${sessionMinsDraft} minutes, keep going`}
                          style={[styles.keepGoingBtn, { borderColor: accentFill }]}
                        >
                          <Text style={[styles.keepGoingText, { color: accentText }]}>
                            Studied (+{sessionMinsDraft}m) · Keep Going
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleFinishChapter(card)}
                          accessibilityRole="button"
                          accessibilityLabel="Finished chapter"
                          style={[styles.finishBtn, { backgroundColor: accentFill }]}
                        >
                          <Text style={[styles.finishText, { color: t.onFill }]}>
                            Finished Chapter
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                  {/* Quiet Clear Weak chip on due Weak spaced revisions */}
                  {!card.isDone && card.kind === 'SPACED_REVISION' && card.isWeak ? (
                    <View style={[styles.revWeakRow, { borderTopColor: t.hairline, backgroundColor: t.plane }]}>
                      <Pressable
                        onPress={() => handleClearWeakAndRevise(card)}
                        accessibilityRole="button"
                        accessibilityLabel="Revised and clear weak flag"
                        style={[styles.clearWeakBtn, { borderColor: accentFill }]}
                      >
                        <Text style={[styles.clearWeakText, { color: accentText }]}>
                          Confident now · Clear Weak &amp; Mark Revised
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
                  );
                })}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Quick actions row */}
        <View style={styles.quickRow}>
          {isHer ? (
            <>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  router.push('/class-test' as never);
                }}
                accessibilityRole="button"
                accessibilityLabel="Open Class Test screen"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>CLASS TEST</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setHerVacationPaused(!schedule.pausedForTravel);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  schedule.pausedForTravel ? 'Resume from travel' : 'Pause for travel'
                }
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>
                  {schedule.pausedForTravel ? 'RESUME' : 'PAUSE TRAVEL'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/notes' as never)}
                accessibilityRole="button"
                accessibilityLabel="Add daily note"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>ADD NOTE</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                onPress={openBatchPlanner}
                accessibilityRole="button"
                accessibilityLabel="Plan small batch"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>PLAN SMALL BATCH</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/notes' as never)}
                accessibilityRole="button"
                accessibilityLabel="Add daily note"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>ADD DAILY NOTE</Text>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      {isHer ? (
        <PersonalNoteSlipSheet
          visible={noteSlipVisible}
          todayIso={todayIso}
          onClose={() => setNoteSlipVisible(false)}
        />
      ) : (
        <LectureTopicTickSheet
          visible={lectureTickSubject !== null}
          subject={lectureTickSubject}
          onClose={() => setLectureTickSubject(null)}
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
  gearBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  mailDot: { position: 'absolute', top: 10, right: 10, width: 6, height: 6, borderRadius: 3 },
  progressTrack: { height: 4, width: '100%' },
  progressFill: { height: 4 },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metaLeft: { flex: 1, gap: 4 },
  metaStripText: { fontFamily: FONTS.medium, fontSize: 12, flexShrink: 1 },
  dotsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dotCol: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  weekDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.4 },
  dotLabel: { fontFamily: FONTS.bold, fontSize: 9, lineHeight: 10 },
  sectionsWrap: { gap: 16 },
  sectionBlock: { gap: 6 },
  sectionEyebrow: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 1 },
  lightBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightBtnText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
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
  cardOuter: { borderBottomWidth: GRID.ruleHair },
  studyRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 66,
    paddingVertical: 12,
    paddingRight: 8,
    gap: 8,
  },
  subjectStripe: { width: 4, alignSelf: 'stretch' },
  cardBody: { flex: 1, gap: 4, paddingLeft: 2 },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  microTag: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  microTagMuted: { fontFamily: FONTS.medium, fontSize: 11 },
  noteText: { ...TYPE.meta, marginTop: 1 },
  swapBtn: { width: 40, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  expandBar: {
    borderTopWidth: GRID.ruleHair,
    padding: 12,
    gap: 10,
  },
  nudgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  nudgeLabel: { fontFamily: FONTS.medium, fontSize: 12, marginRight: 2 },
  nudgeBtn: {
    width: 36,
    minHeight: 36,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeVal: { fontFamily: FONTS.bold, fontSize: 14, minWidth: 38, textAlign: 'center' },
  weakChip: {
    marginLeft: 'auto',
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weakChipText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  expandActions: { gap: 8 },
  keepGoingBtn: {
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  keepGoingText: { fontFamily: FONTS.bold, fontSize: 12 },
  finishBtn: {
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  finishText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.5 },
  revWeakRow: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearWeakBtn: {
    minHeight: 40,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearWeakText: { fontFamily: FONTS.semibold, fontSize: 12 },
  emptyCard: { borderWidth: GRID.ruleHair, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  emptySub: { ...TYPE.meta },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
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
