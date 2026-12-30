import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BookOpen, Calendar, ChevronRight, Keyboard, Settings } from 'lucide-react-native';
import {
  BoundBookShell,
  BoundSectionRule,
  VerticalKuonSeal,
} from '../../components/book/BoundBookPrimitives';
import { LivingDeskHero, type LivingDeskStage } from '../../components/book/LivingDeskHero';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { diffDays } from '../../core/time/studyDate';
import { computeWeeklyProgressSummary } from '../../core/weekly/progressLedger';
import {
  buildNursingAtomicTopicId,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { TRI_EXAM_TOPICS, type TriExamSubject } from '../../seeds/triExam/triExamSeed';
import type { StudyDate } from '../../types/schema';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const HIS_SUBJECT_ORDER: readonly TriExamSubject[] = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Reasoning',
  'Quant & Maths',
];

const HIS_EXAMS = [
  { id: 'jkbank_ba', label: 'J&K Bank BA' },
  { id: 'jkssb_ja', label: 'JKSSB JA' },
  { id: 'jkpsi', label: 'JKP SI' },
  { id: 'jkp_constable', label: 'JKP Constable' },
] as const;

function formatDuration(mins: number): string {
  if (mins <= 0) return '0 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Primary Progress tab for His Mode (`TODAY · SYLLABUS · PROGRESS`).
 * B×C Fusion: real Eastward pixel-art desk + honest syllabus ink bars + exam countdowns + quick tools.
 */
export default function ProgressScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { todayIso } = useLiveCalendarDate();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);

  const openNotes = useModalHostStore((s) => s.openNotes);
  const openSettings = useModalHostStore((s) => s.openSettings);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const todayCards = useWeeklyStore((s) => s.cardsByDate[todayIso] ?? EMPTY_WEEKLY_CARDS);
  const mathsHero = useWeeklyStore((s) => s.mathsHero);
  const reasoning = useWeeklyStore((s) => s.reasoning);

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
  const nursingSemester = (profile?.nursingSemester ?? 3) as NursingSemesterNumber;
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const ledgerBlocks = useMemo(
    () =>
      studyBlocks.map((b) => ({
        id: b.id,
        workspace_id: b.workspace_id,
        title: b.title,
        subject: b.subject,
        duration_mins: b.mins,
        status: b.status,
        completed_at: b.completed_at,
      })),
    [studyBlocks],
  );

  const weekly = useMemo(
    () =>
      computeWeeklyProgressSummary({
        todayIso,
        cardsByDate,
        mathsHero,
        reasoning,
        studyBlocks: ledgerBlocks,
        workspaceId: activeWorkspaceId,
      }),
    [todayIso, cardsByDate, mathsHero, reasoning, ledgerBlocks, activeWorkspaceId],
  );

  const loggedMathsToday = mathsHero.history.some((h) => h.dateIso === todayIso);
  const loggedReasToday = reasoning.history.some((h) => h.dateIso === todayIso);
  const doneTodayCards = todayCards.filter(
    (c) => c.state === 'DONE' || c.state === 'STUDIED',
  ).length;
  const deskStage: LivingDeskStage =
    loggedMathsToday && loggedReasToday
      ? 'CLEARED'
      : loggedMathsToday || loggedReasToday || doneTodayCards > 0
        ? 'ACTIVE'
        : 'QUIET';

  const subjectBars = useMemo(() => {
    const doneIds = new Set(
      canonicalTopics.filter((ct) => ct.mastery_status === 'SOLID').map((ct) => ct.id),
    );
    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      return semSeed.courses.map((course) => {
        let total = 0;
        let done = 0;
        for (const u of course.units) {
          const rts = u.topics.length > 0 ? u.topics : [u.title];
          total += rts.length;
          done += rts.filter((_, idx) =>
            doneIds.has(
              buildNursingAtomicTopicId(
                nursingSemester,
                course.courseCode,
                u.unitNumber,
                idx + 1,
              ),
            ),
          ).length;
        }
        return { key: course.courseCode, label: course.shortLabel, done, total };
      });
    }
    return HIS_SUBJECT_ORDER.map((sub) => {
      const items = TRI_EXAM_TOPICS.filter((tp) => tp.subject === sub);
      return {
        key: sub,
        label: sub,
        done: items.filter((tp) => doneIds.has(tp.id)).length,
        total: items.length,
      };
    });
  }, [isHer, nursingSemester, canonicalTopics]);

  const totalDone = subjectBars.reduce((s, x) => s + x.done, 0);
  const totalAll = subjectBars.reduce((s, x) => s + x.total, 0);
  const overallPct = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;

  const examRows = useMemo(() => {
    const dates = profile?.examDates ?? {};
    return HIS_EXAMS.map((ex) => {
      const d = dates[ex.id] ?? null;
      const daysLeft = d ? diffDays(todayIso as StudyDate, d as StudyDate) : null;
      return { ...ex, dateIso: d, daysLeft };
    });
  }, [profile?.examDates, todayIso]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Bold condensed editorial header */}
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.title, { color: t.fg }]}>PROGRESS</Text>
            <Text style={[styles.sub, { color: t.inkMuted }]}>
              {totalDone} OF {totalAll} ATOMIC SUBTOPICS ({overallPct}%)
            </Text>
          </View>
          <View style={styles.headerActions}>
            <VerticalKuonSeal />
            <Pressable
              onPress={openSettings}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={styles.iconBtn}
            >
              <Settings size={20} color={t.fg} strokeWidth={1.9} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) + 18 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroWrap}>
            <LivingDeskHero
              isHer={isHer}
              stage={deskStage}
              subtitle={
                weekly.totalMinsThisWeek > 0
                  ? `${formatDuration(weekly.totalMinsThisWeek)} across ${weekly.activeDaysThisWeek} ${weekly.activeDaysThisWeek === 1 ? 'day' : 'days'} this week`
                  : 'Log classes or syllabus ticks to light the desk'
              }
              rightMeta={`${overallPct}%`}
            />
          </View>

          <BoundSectionRule
            label="SYLLABUS LEDGER"
            right={
              <Text style={[styles.ruleRight, { color: accentText }]}>
                {totalDone} / {totalAll}
              </Text>
            }
          />

          {subjectBars.map((sb) => {
            const pct = sb.total > 0 ? Math.min(1, sb.done / sb.total) : 0;
            return (
              <Pressable
                key={sb.key}
                onPress={() => {
                  triggerHaptic('selection');
                  router.navigate('/subjects' as never);
                }}
                accessibilityRole="button"
                style={[styles.barRow, { borderBottomColor: t.hairline }]}
              >
                <View style={styles.flex}>
                  <View style={styles.barTop}>
                    <Text style={[styles.barLabel, { color: t.fg }]}>{sb.label}</Text>
                    <Text style={[styles.barCount, { color: t.inkMuted }]}>
                      {String(sb.done).padStart(2, '0')} / {sb.total}
                    </Text>
                  </View>
                  <View style={[styles.barTrack, { backgroundColor: t.hairline }]}>
                    <View
                      style={[
                        styles.barFill,
                        { backgroundColor: accentFill, width: `${Math.round(pct * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
                <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
              </Pressable>
            );
          })}

          {!isHer ? (
            <>
              <BoundSectionRule label="EXAM COUNTDOWNS" />
              <View style={[styles.examPanel, { borderColor: t.fg, backgroundColor: t.bgSubtle }]}>
                <MangaHalftoneBand color={t.actionFill} height={6} rows={2} opacity={0.14} />
                {examRows.map((ex, idx) => (
                  <Pressable
                    key={ex.id}
                    onPress={openSettings}
                    accessibilityRole="button"
                    style={[
                      styles.examRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                    ]}
                  >
                    <Calendar size={15} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.examName, { color: t.fg }]}>{ex.label}</Text>
                    <Text
                      style={[
                        styles.examDays,
                        { color: ex.daysLeft !== null && ex.daysLeft >= 0 ? accentText : t.inkMuted },
                      ]}
                    >
                      {ex.daysLeft === null
                        ? 'SET DATE'
                        : ex.daysLeft > 0
                          ? `D-${ex.daysLeft}`
                          : ex.daysLeft === 0
                            ? 'TODAY'
                            : 'PASSED'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <BoundSectionRule label="QUICK TOOLS" />
              <Pressable
                onPress={openTypingLog}
                accessibilityRole="button"
                style={[styles.toolRow, { borderBottomColor: t.hairline }]}
              >
                <Keyboard size={18} color={t.fg} strokeWidth={1.9} />
                <Text style={[styles.toolTitle, { color: t.fg }]}>Typing score log</Text>
                <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
              </Pressable>
              <Pressable
                onPress={openNotes}
                accessibilityRole="button"
                style={[styles.toolRow, { borderBottomColor: t.fg }]}
              >
                <BookOpen size={18} color={t.fg} strokeWidth={1.9} />
                <Text style={[styles.toolTitle, { color: t.fg }]}>Study journal &amp; notes</Text>
                <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
              </Pressable>
            </>
          ) : null}
        </ScrollView>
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
    paddingRight: GRID.outerMargin,
    minHeight: 62,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 33, letterSpacing: 0.7 },
  sub: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, fontVariant: ['tabular-nums'], marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 12 },
  heroWrap: { paddingHorizontal: GRID.outerMargin, paddingBottom: 4 },
  ruleRight: { fontFamily: FONTS.condensed, fontSize: 15, fontVariant: ['tabular-nums'] },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  barTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 },
  barLabel: { fontFamily: FONTS.semibold, fontSize: 15 },
  barCount: { fontFamily: FONTS.condensed, fontSize: 15, fontVariant: ['tabular-nums'] },
  barTrack: { height: 6, width: '100%', overflow: 'hidden' },
  barFill: { height: 6 },
  examPanel: {
    marginHorizontal: GRID.outerMargin,
    marginTop: 10,
    borderWidth: 2,
    overflow: 'hidden',
  },
  examRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  examName: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14 },
  examDays: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.5, fontVariant: ['tabular-nums'] },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin,
    minHeight: 52,
    borderBottomWidth: 1,
  },
  toolTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15 },
});
