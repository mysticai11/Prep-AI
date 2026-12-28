import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Home, Mail, Settings, Stethoscope } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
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
  type PersonalPlanCard,
} from '../../core/planner/personalPlanner';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const TRI_META_BY_ID = new Map(
  TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]),
);

export default function TodayScreen() {
  const t = useTokens();
  const router = useRouter();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const togglePersonalCardDone = useExamStore((s) => s.togglePersonalCardDone);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);

  const openSettings = useModalHostStore((s) => s.openSettings);
  const openBatchPlanner = useModalHostStore((s) => s.openBatchPlanner);
  const openClassTest = useModalHostStore((s) => s.openClassTest);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [lectureTickSubject, setLectureTickSubject] = useState<'Maths' | 'Reasoning' | null>(null);
  const [noteSlipVisible, setNoteSlipVisible] = useState(false);

  const todayIso = useMemo(() => getLogicalStudyDate(Date.now()), []);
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
      getLogicalStudyDate,
      profile?.lectureSubjects,
    );

    return buildPersonalSchedule({
      role: isHer ? 'her_nursing' : 'his_competitive',
      todayIso,
      horizonDays: 14,
      revisionWeekday: profile?.revisionWeekday ?? 0,
      subjectWeekdays: profile?.subjectWeekdays,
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
  const allDoneToday = totalCount > 0 && doneCount === totalCount;
  const progressPct = totalCount > 0 ? Math.min(100, (doneCount / totalCount) * 100) : 0;

  const herName = isHer ? (profile?.displayName?.trim() ?? '') : '';
  const herGreeting = useMemo(() => {
    const hour = new Date().getHours();
    const base = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return herName ? `${base}, ${herName}` : base;
  }, [herName]);

  const handleToggleCard = (card: PersonalPlanCard) => {
    const res = togglePersonalCardDone({ card, todayIso });
    if (res.becameDone) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const nextNonce = Date.now();
      setSlashKeys((prev) => ({ ...prev, [card.id]: nextNonce }));
      triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });

      // Check if all cards for today are now complete
      const allNowDone =
        totalCount > 0 &&
        schedule.todayCards.every((c) => (c.id === card.id ? true : c.isDone));
      if (allNowDone) {
        triggerSakuga({
          kind: 'DAY_CLEARED',
          nonce: nextNonce + 1,
          dayNumber: 1,
          variant: isHer ? 'SAKURA' : 'SHONEN',
        });
      }

      // His mode: quiet optional 1-tap sheet after completing Maths/Reasoning lecture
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

  const personTitle = isHer
    ? `Sem ${profile?.nursingSemester ?? 3}`
    : profile?.displayName || 'My Prep';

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
                void Haptics.selectionAsync();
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
                onPress={() => setHerVacationPaused(false)}
                accessibilityRole="button"
                accessibilityLabel="Resume semester plan"
                style={[styles.bannerBtn, { backgroundColor: accentFill }]}
              >
                <Text style={[styles.bannerBtnText, { color: t.onFill }]}>RESUME</Text>
              </Pressable>
            </View>
          </View>
        ) : isHer && schedule.mainPlanOnHold ? (
          <View style={[styles.banner, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
            <View style={styles.bannerText}>
              <Text style={[styles.bannerTitle, { color: t.fg }]}>
                {schedule.classTestEndedPrompt
                  ? 'Test date passed — resume main plan?'
                  : 'Class Test Mode · Main plan on hold'}
              </Text>
              <Text style={[styles.bannerSub, { color: t.inkMuted }]}>
                {schedule.summaryLine}
              </Text>
            </View>
            <Pressable
              onPress={openClassTest}
              accessibilityRole="button"
              accessibilityLabel="Finish class test mode"
              style={[styles.bannerBtn, { backgroundColor: t.nowFill }]}
            >
              <Text style={[styles.bannerBtnText, { color: t.onFill }]}>FINISH</Text>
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
                : 'Check Plan to view upcoming days or adjust your weekly schedule.'}
            </Text>
          </View>
        ) : (
          <View style={[styles.cardList, { borderTopColor: t.fg }]}>
            {schedule.todayCards.map((card) => {
              const durationTag = `${card.mins}m`;
              return (
                <View
                  key={card.id}
                  style={[
                    styles.studyRow,
                    {
                      borderBottomColor: t.hairline,
                      backgroundColor: card.isDone ? t.plane : t.bg,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.subjectStripe,
                      {
                        backgroundColor:
                          card.kind === 'REVISION_MOCK' ? t.fg : accentFill,
                        opacity: card.isDone ? 0.35 : 1,
                      },
                    ]}
                  />
                  <View style={styles.cardBody}>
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
                      <Text style={[styles.microTag, { color: accentText }]}>
                        {card.subject.toUpperCase()}
                      </Text>
                      <Text style={[styles.microTagMuted, { color: t.inkMuted }]}>
                        {durationTag}
                      </Text>
                    </View>
                    {card.note ? (
                      <Text style={[styles.noteText, { color: t.inkMuted }]}>
                        {card.note}
                      </Text>
                    ) : null}
                  </View>
                  <MangaHandTick
                    checked={card.isDone}
                    tone={tickTone}
                    accessibilityLabel={
                      card.isDone ? `Unmark ${card.title}` : `Mark ${card.title} done`
                    }
                    onPress={() => handleToggleCard(card)}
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

        {/* Quick actions row */}
        <View style={styles.quickRow}>
          {isHer ? (
            <>
              <Pressable
                onPress={openClassTest}
                accessibilityRole="button"
                accessibilityLabel="Open Class Test Mode"
                style={[styles.quickBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
              >
                <Text style={[styles.quickText, { color: t.fg }]}>CLASS TEST</Text>
              </Pressable>
              <Pressable
                onPress={() => setHerVacationPaused(!schedule.pausedForTravel)}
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
  content: { padding: 16, paddingBottom: 32, gap: 16 },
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
  travelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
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
    minHeight: 68,
    paddingVertical: 12,
    paddingRight: 8,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  subjectStripe: { width: 4, alignSelf: 'stretch' },
  cardBody: { flex: 1, gap: 4, paddingLeft: 2 },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  microTag: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  microTagMuted: { fontFamily: FONTS.medium, fontSize: 11 },
  noteText: { ...TYPE.meta, marginTop: 2 },
  emptyCard: {
    borderWidth: GRID.ruleHair,
    padding: 20,
    gap: 6,
  },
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
