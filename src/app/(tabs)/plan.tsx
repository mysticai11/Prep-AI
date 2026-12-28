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
import { Calendar, Edit3 } from 'lucide-react-native';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { EditDaySheet } from '../../components/personal/EditDaySheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type ManualDayItem,
} from '../../core/onboarding/onboardingGuard';
import {
  buildPersonalSchedule,
  formatCalendarDayLabel,
  mapStudyBlocksToCompletedHistory,
  type PersonalDayPlan,
} from '../../core/planner/personalPlanner';
import { getCurrentCalendarDate } from '../../core/time/studyDate';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const TRI_META_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));

function getShortUnitTag(label: string | null | undefined): string | null {
  if (!label) return null;
  const m = label.match(/Unit\s+\d+/i);
  return m ? m[0] : null;
}

export default function PlanScreen() {
  const t = useTokens();
  const router = useRouter();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);

  const openEditSchedule = useModalHostStore((s) => s.openEditSchedule);
  const openBatchPlanner = useModalHostStore((s) => s.openBatchPlanner);

  const [editingDay, setEditingDay] = useState<{
    dateIso: string;
    items: ManualDayItem[];
    isManual: boolean;
  } | null>(null);

  const { todayIso } = useLiveCalendarDate();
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

  const unitTagByTopicId = useMemo(() => {
    const map = new Map<string, string>();
    if (!isHer) return map;
    for (const ct of canonicalTopics) {
      const tag = getShortUnitTag(ct.pyq_frequency_label);
      if (tag) map.set(ct.id, tag);
    }
    return map;
  }, [isHer, canonicalTopics]);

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

  const handleOpenEditDay = (day: PersonalDayPlan) => {
    triggerHaptic('selection');
    const items: ManualDayItem[] = day.cards.map((c) => ({
      id: c.manualItemId ?? c.id,
      ...(c.topicId ? { topicId: c.topicId } : {}),
      title: c.title,
      subject: c.subject,
      plannedMins: c.mins,
      done: c.isDone,
    }));
    setEditingDay({
      dateIso: day.dateIso,
      items,
      isManual: Boolean(day.isManualOverride),
    });
  };

  const handlePaceAction = () => {
    if (isHer) {
      if (schedule.mainPlanOnHold) {
        router.push('/class-test' as never);
      } else {
        openEditSchedule();
      }
    } else {
      openBatchPlanner();
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.kicker, { color: t.inkMuted }]}>ROADMAP &amp; NEXT 14 DAYS</Text>
          <Text style={[styles.pageTitle, { color: t.fg }]}>PLAN</Text>
        </View>
        <Pressable
          onPress={openEditSchedule}
          accessibilityRole="button"
          accessibilityLabel={isHer ? 'Edit semester and exam date' : 'Edit week and exam dates'}
          style={[styles.editBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
        >
          <Calendar size={14} color={t.fg} />
          <Text style={[styles.editBtnText, { color: t.fg }]}>
            {isHer ? 'EDIT DATE' : 'EDIT WEEK'}
          </Text>
        </Pressable>
      </View>

      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {/* Compact 3-Phase Exam Roadmap Bar */}
        <View style={[styles.roadmapCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
          <View style={styles.roadmapHeader}>
            <Text style={[styles.roadmapTitle, { color: t.fg }]}>EXAM ROADMAP</Text>
            <Text style={[styles.roadmapMeta, { color: t.inkMuted }]}>
              {schedule.roadmap.daysUntilExam !== null
                ? `${schedule.roadmap.daysUntilExam}d left`
                : 'No date set'}
            </Text>
          </View>
          <View style={styles.phaseRow}>
            {schedule.roadmap.phases.map((ph, idx) => (
              <View
                key={ph.id}
                style={[
                  styles.phaseCell,
                  {
                    borderColor: ph.isActive ? accentFill : t.hairline,
                    backgroundColor: ph.isActive ? accentFill : t.bg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.phaseNum,
                    { color: ph.isActive ? t.onFill : t.inkMuted },
                  ]}
                >
                  P{idx + 1}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.phaseLabel,
                    { color: ph.isActive ? t.onFill : t.fg },
                  ]}
                >
                  {ph.label}
                </Text>
              </View>
            ))}
          </View>
          <Text style={[styles.etaText, { color: schedule.stats.behindExamDate ? t.nowText : t.inkMuted }]}>
            {schedule.stats.projectedFinishDate
              ? `Est. syllabus finish: ${formatCalendarDayLabel(schedule.stats.projectedFinishDate)}`
              : ''}
            {schedule.stats.behindExamDate && schedule.roadmap.nearestExamDate
              ? ` (after ${formatCalendarDayLabel(schedule.roadmap.nearestExamDate)})`
              : ''}
            {` · ${schedule.stats.learnedPercent}% learned · ${schedule.stats.revisedPercent}% revised`}
          </Text>
        </View>

        {/* Top summary strip + Custom Plan trigger */}
        <View style={[styles.summaryStrip, { borderColor: t.hairline, backgroundColor: t.plane }]}>
          <Text style={[styles.summaryText, { color: t.fg, flex: 1 }]}>{schedule.summaryLine}</Text>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              openBatchPlanner();
            }}
            accessibilityRole="button"
            accessibilityLabel={isHer ? 'Build custom plan' : 'Plan small batch'}
            style={[styles.customPlanBtn, { borderColor: accentFill }]}
          >
            <Text style={[styles.customPlanText, { color: accentText }]}>
              {isHer ? 'CUSTOM PLAN' : 'BATCH'}
            </Text>
          </Pressable>
        </View>

        {/* Pace advisor pill only when underloaded or overloaded */}
        {schedule.pace.status !== 'BALANCED' && !schedule.pausedForTravel ? (
          <View
            style={[
              styles.paceCard,
              {
                borderColor:
                  schedule.pace.status === 'OVERLOADED' ? t.nowFill : t.controlOutline,
                backgroundColor: t.plane,
              },
            ]}
          >
            <View style={styles.paceTextWrap}>
              <Text style={[styles.paceHead, { color: t.fg }]}>{schedule.pace.headline}</Text>
              <Text style={[styles.paceSub, { color: t.inkMuted }]}>{schedule.pace.suggestion}</Text>
            </View>
            <Pressable
              onPress={handlePaceAction}
              accessibilityRole="button"
              accessibilityLabel="Adjust plan pace"
              style={[styles.paceBtn, { backgroundColor: accentFill }]}
            >
              <Text style={[styles.paceBtnText, { color: t.onFill }]}>ADJUST</Text>
            </Pressable>
          </View>
        ) : null}

        {schedule.pausedForTravel ? (
          <View style={[styles.emptyCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>Paused for travel</Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              Resume from Today when you are back to re-spread your remaining topics.
            </Text>
          </View>
        ) : (
          <View style={[styles.agendaWrap, { borderTopColor: t.fg }]}>
            {schedule.days.map((day) => {
              const dayCleared = day.cards.length > 0 && day.cards.every((c) => c.isDone);
              return (
                <View key={day.dateIso} style={[styles.dayRow, { borderBottomColor: t.hairline }]}>
                  <View style={styles.dateCol}>
                    <View style={styles.dayHeadInline}>
                      <Text
                        style={[
                          styles.dayLabel,
                          { color: day.isToday ? accentText : t.fg },
                        ]}
                      >
                        {day.isToday ? 'TODAY' : day.label.toUpperCase()}
                      </Text>
                      {isHer && dayCleared ? (
                        <MangaHankoStamp size={22} accessibilityLabel="Day completed" />
                      ) : null}
                    </View>
                    {day.isRevisionDay ? (
                      <Text style={[styles.revTag, { color: t.inkMuted }]}>REVISION</Text>
                    ) : null}
                    {day.isManualOverride ? (
                      <Text style={[styles.revTag, { color: accentText }]}>LOCKED</Text>
                    ) : null}
                    <Pressable
                      onPress={() => handleOpenEditDay(day)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${day.label}`}
                      style={styles.editDayLink}
                    >
                      <Edit3 size={12} color={t.inkMuted} />
                      <Text style={[styles.editDayText, { color: t.inkMuted }]}>Edit</Text>
                    </Pressable>
                  </View>

                  <View style={styles.itemsCol}>
                    {day.cards.length === 0 ? (
                      <Text style={[styles.restText, { color: t.inkMuted }]}>Rest day</Text>
                    ) : (
                      day.cards.map((card) => (
                        <View key={card.id} style={styles.agendaItem}>
                          <View
                            style={[
                              styles.dot,
                              {
                                backgroundColor: card.isDone
                                  ? t.hairline
                                  : card.kind === 'REVISION_MOCK' || card.kind === 'TIMED_MOCK'
                                    ? t.fg
                                    : card.isWeak
                                      ? t.nowFill
                                      : accentFill,
                              },
                            ]}
                          />
                          <View style={styles.itemTextWrap}>
                            <Text
                              style={[
                                styles.itemTitle,
                                {
                                  color: card.isDone ? t.inkMuted : t.fg,
                                  textDecorationLine: card.isDone ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {card.title}
                            </Text>
                            <Text style={[styles.itemMeta, { color: t.inkMuted }]}>
                              {card.subject}
                              {isHer && card.topicId && unitTagByTopicId.get(card.topicId)
                                ? ` · ${unitTagByTopicId.get(card.topicId)}`
                                : ''}
                              {` · ${card.mins}m`}
                            </Text>
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {editingDay ? (
        <EditDaySheet
          visible
          dateIso={editingDay.dateIso}
          initialItems={editingDay.items}
          isManualOverride={editingDay.isManual}
          onClose={() => setEditingDay(null)}
        />
      ) : null}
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
    gap: 10,
  },
  headerLeft: { flex: 1, gap: 2 },
  kicker: { ...TYPE.label, fontSize: 11, letterSpacing: 1 },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 34, letterSpacing: 0.6 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  editBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  roadmapCard: { borderWidth: GRID.ruleThick, padding: 12, gap: 8 },
  roadmapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roadmapTitle: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.6 },
  roadmapMeta: { fontFamily: FONTS.semibold, fontSize: 12 },
  phaseRow: { flexDirection: 'row', gap: 6 },
  phaseCell: {
    flex: 1,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingVertical: 8,
    paddingHorizontal: 6,
    gap: 2,
  },
  phaseNum: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.8 },
  phaseLabel: { fontFamily: FONTS.semibold, fontSize: 11, lineHeight: 14 },
  etaText: { fontFamily: FONTS.medium, fontSize: 11 },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  customPlanBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customPlanText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  paceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: GRID.ruleThick,
    padding: 12,
  },
  paceTextWrap: { flex: 1, gap: 2 },
  paceHead: { fontFamily: FONTS.bold, fontSize: 13 },
  paceSub: { ...TYPE.meta },
  paceBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paceBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  emptyCard: { borderWidth: GRID.ruleHair, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  emptySub: { ...TYPE.meta },
  agendaWrap: { borderTopWidth: GRID.ruleThick },
  dayRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  dateCol: { width: 92, gap: 3 },
  dayHeadInline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  dayLabel: { fontFamily: FONTS.condensed, fontSize: 13, letterSpacing: 0.3, flexShrink: 1 },
  revTag: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  editDayLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    minHeight: 28,
  },
  editDayText: { fontFamily: FONTS.semibold, fontSize: 11 },
  itemsCol: { flex: 1, gap: 8 },
  restText: { ...TYPE.meta },
  agendaItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dot: { width: 6, height: 6, marginTop: 7 },
  itemTextWrap: { flex: 1, gap: 1 },
  itemTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 11 },
});
