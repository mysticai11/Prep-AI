import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import { LivingDeskHero, type LivingDeskStage } from '../book/LivingDeskHero';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { computeWeeklyProgressSummary } from '../../core/weekly/progressLedger';
import {
  buildNursingAtomicTopicId,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { TRI_EXAM_TOPICS, type TriExamSubject } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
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

function formatDuration(mins: number): string {
  if (mins <= 0) return '0 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Soulful, uncluttered Progress view:
 * ONE living study desk diorama + one quiet real summary line + clean subject ink bars.
 * Zero SaaS KPI card walls, zero fake numbers.
 */
export function ProgressModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { todayIso } = useLiveCalendarDate();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);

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

  const doneTodayCards = todayCards.filter(
    (c) => c.state === 'DONE' || c.state === 'STUDIED',
  ).length;
  const pendingTodayCards = todayCards.filter((c) => c.state === 'PENDING').length;
  const loggedClassToday =
    mathsHero.history.some((h) => h.dateIso === todayIso) ||
    reasoning.history.some((h) => h.dateIso === todayIso);

  const deskStage: LivingDeskStage =
    todayCards.length > 0 && doneTodayCards > 0 && pendingTodayCards === 0
      ? 'CLEARED'
      : doneTodayCards > 0 || loggedClassToday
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

  const totalDone = subjectBars.reduce((sum, s) => sum + s.done, 0);
  const totalAll = subjectBars.reduce((sum, s) => sum + s.total, 0);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>Progress</Text>
              <Text style={[styles.sub, { color: t.inkMuted }]}>
                {totalDone} of {totalAll} chapters crossed off
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close progress"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 24) + 12 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <LivingDeskHero
              isHer={isHer}
              stage={deskStage}
              subtitle={
                weekly.totalMinsThisWeek > 0
                  ? `${formatDuration(weekly.totalMinsThisWeek)} studied across ${weekly.activeDaysThisWeek} ${weekly.activeDaysThisWeek === 1 ? 'day' : 'days'} this week`
                  : 'No sessions logged yet this week'
              }
            />

            <BoundSectionRule
              label="Syllabus ink tally"
              right={
                <Text style={[styles.ruleRight, { color: accentText }]}>
                  {totalAll > 0 ? `${Math.round((totalDone / totalAll) * 100)}%` : '0%'}
                </Text>
              }
            />

            <View>
              {subjectBars.map((sb, idx) => {
                const pct = sb.total > 0 ? Math.min(1, sb.done / sb.total) : 0;
                return (
                  <Pressable
                    key={sb.key}
                    onPress={() => {
                      triggerHaptic('selection');
                      onClose();
                      router.navigate('/subjects' as never);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.row,
                      { borderBottomColor: t.hairline },
                      idx === 0 && styles.rowFirst,
                    ]}
                  >
                    <View style={styles.flex}>
                      <View style={styles.rowTop}>
                        <Text style={[styles.rowLabel, { color: t.fg }]}>{sb.label}</Text>
                        <Text style={[styles.rowCount, { color: t.inkMuted }]}>
                          {String(sb.done).padStart(2, '0')} / {sb.total}
                        </Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: t.hairline }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              backgroundColor: accentFill,
                              width: `${Math.round(pct * 100)}%`,
                            },
                          ]}
                        />
                      </View>
                    </View>
                    <ChevronRight size={16} color={t.inkMuted} strokeWidth={1.8} />
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.footNote, { color: t.inkMuted }]}>
              Tap any subject to open it straight in the Syllabus book.
            </Text>
          </ScrollView>
        </BoundBookShell>
      </SafeAreaView>
    </Modal>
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
    paddingLeft: 20,
    minHeight: 58,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.bold, fontSize: 22 },
  sub: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'], marginTop: 1 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingBottom: 28 },
  ruleRight: { fontFamily: FONTS.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingLeft: 22,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  rowFirst: { paddingTop: 16 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 7 },
  rowLabel: { fontFamily: FONTS.semibold, fontSize: 15 },
  rowCount: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  barTrack: { height: 7, width: '100%', overflow: 'hidden' },
  barFill: { height: 7 },
  footNote: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    paddingHorizontal: 22,
    paddingTop: 16,
  },
});
