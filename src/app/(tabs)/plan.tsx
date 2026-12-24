import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import Svg, { Rect } from 'react-native-svg';
import { SegmentedControl } from '../../components/SegmentedControl';
import { StudioCard } from '../../components/StudioCard';
import { detectMissedTasks } from '../../core/engine/rescheduler';
import { formatDurationCompact, formatFriendlyDate, getLogicalStudyDate } from '../../core/time/studyDate';
import { useCoreStore } from '../../stores/useCoreStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, TYPE } from '../../theme/tokens';

const HORIZON_OPTIONS = [
  { key: '45', label: '6 wks' },
  { key: '60', label: '2 mos' },
  { key: '90', label: '3 mos' },
  { key: '120', label: '4 mos' },
] as const;

type HorizonKey = (typeof HORIZON_OPTIONS)[number]['key'];

export default function PlanScreen() {
  const t = useTokens();
  const reduced = useReducedMotion();
  const realToday = useMemo(() => getLogicalStudyDate(), []);
  const anchorToday = realToday < '2026-12-25' ? '2026-12-25' : realToday;

  const activeProfileId = useCoreStore((s) => s.activeProfileId);
  const profiles = useCoreStore((s) => s.profiles);
  const sections = useCoreStore((s) => s.sections);
  const daySlots = useCoreStore((s) => s.daySlots);
  const tasks = useCoreStore((s) => s.tasks);
  const bindings = useCoreStore((s) => s.bindings);
  const canonicalTopics = useCoreStore((s) => s.canonicalTopics);
  const stretchPlan = useCoreStore((s) => s.stretchPlan);
  const absorbBacklog = useCoreStore((s) => s.absorbBacklog);
  const rippleBacklog = useCoreStore((s) => s.rippleBacklog);

  const [selectedWeek, setSelectedWeek] = useState<number>(0);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const profile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const profileSections = useMemo(
    () => sections.filter((s) => s.profileId === profile.id),
    [sections, profile.id],
  );
  const sectionById = useMemo(
    () => Object.fromEntries(profileSections.map((s) => [s.id, s])),
    [profileSections],
  );
  const profileSlots = useMemo(
    () =>
      daySlots
        .filter((d) => d.profileId === profile.id)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [daySlots, profile.id],
  );
  const profileTasks = useMemo(
    () => tasks.filter((tk) => tk.profileId === profile.id),
    [tasks, profile.id],
  );
  const profileBindings = useMemo(
    () => bindings.filter((b) => b.profileId === profile.id),
    [bindings, profile.id],
  );
  const bindingsByTopic = useMemo(
    () => Object.fromEntries(profileBindings.map((b) => [b.canonicalTopicId, b])),
    [profileBindings],
  );

  const missed = useMemo(
    () => detectMissedTasks(profileTasks, bindingsByTopic, anchorToday),
    [profileTasks, bindingsByTopic, anchorToday],
  );

  const fullMockCount = profileSlots.filter((s) => s.slotKind === 'SUNDAY_MOCK').length;
  const consolidationCount = profileSlots.filter(
    (s) => s.slotKind === 'CONSOLIDATION_SUNDAY',
  ).length;
  const totalBank = profile.mockInventory
    ? Object.values(profile.mockInventory.platformCounts).reduce((a, b) => a + b, 0)
    : 17;

  const weekOptions = useMemo(() => {
    const uniq = Array.from(new Set(profileSlots.map((s) => s.weekNumber))).sort((a, b) => a - b);
    return uniq.length > 0 ? uniq : [0, 1];
  }, [profileSlots]);

  const activeWeek = weekOptions.includes(selectedWeek) ? selectedWeek : weekOptions[0];

  const weekSlots = useMemo(
    () => profileSlots.filter((s) => s.weekNumber === activeWeek),
    [profileSlots, activeWeek],
  );

  const currentHorizon = profile.horizonDays ?? 60;
  const horizonKey: HorizonKey =
    currentHorizon <= 48
      ? '45'
      : currentHorizon <= 68
      ? '60'
      : currentHorizon <= 96
      ? '90'
      : '120';

  // Open Mastery Tier Roadmap view
  if (profile.mode === 'OPEN_MASTERY') {
    const tiers = [
      { key: 'T1' as const, title: 'Tier 1 · Core Basics', sub: 'Foundational concepts shared across all exams' },
      { key: 'T2' as const, title: 'Tier 2 · Exam Speed', sub: 'Timed shortcuts, puzzles & applied patterns' },
      { key: 'T3' as const, title: 'Tier 3 · Advanced Mastery', sub: 'Deep syllabus modules & high-difficulty sets' },
    ];

    return (
      <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          <View style={styles.head}>
            <Text style={[styles.title, { color: t.text1 }]}>Subject Roadmap</Text>
            <Text style={[TYPE.taskSub, { color: t.text2 }]}>
              No fixed exam deadline — master each tier at your own pace.
            </Text>
          </View>

          {tiers.map((tier) => {
            const tierBindings = profileBindings.filter(
              (b) => b.tier === tier.key && b.courseFilter !== 'SKIP',
            );
            return (
              <View key={tier.key} style={styles.section}>
                <Text style={[TYPE.sectionLabel, { color: t.muted }]}>{tier.title}</Text>
                <Text style={[TYPE.taskSub, { color: t.text2, marginBottom: 4 }]}>{tier.sub}</Text>
                <View>
                  {profileSections.map((sec, idx) => {
                    const secItems = tierBindings.filter((b) => b.sectionId === sec.id);
                    if (secItems.length === 0) return null;
                    const done = secItems.filter((b) => {
                      const c = canonicalTopics[b.canonicalTopicId];
                      return c && (c.status === 'FIRST_PASS_DONE' || c.status === 'MASTERED');
                    }).length;
                    const pct = Math.round((done / secItems.length) * 100);
                    return (
                      <View
                        key={`${tier.key}_${sec.id}`}
                        style={[
                          styles.roadmapRow,
                          idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
                        ]}
                      >
                        <View style={styles.roadmapTop}>
                          <Text style={[TYPE.taskTitle, { color: t.text1 }]}>{sec.shortName}</Text>
                          <Text style={[styles.monoMuted, { color: t.text2 }]}>
                            {done}/{secItems.length} · {pct}%
                          </Text>
                        </View>
                        <View style={[styles.barBg, { backgroundColor: t.subtle }]}>
                          <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: t.accent }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: t.text1 }]}>Study Plan</Text>
          <Text style={[TYPE.taskSub, { color: t.text2 }]}>
            Adjust your timeline anytime without losing completed work.
          </Text>
        </View>

        {/* Single Focal Horizon & Pacing Instrument */}
        <StudioCard>
          <View style={styles.horizonBlock}>
            <Text style={[TYPE.sectionLabel, { color: t.studioAccent }]}>Timeline Horizon</Text>
            <SegmentedControl
              options={[...HORIZON_OPTIONS]}
              value={horizonKey}
              onChange={(key) => {
                const days = Number(key) as 45 | 60 | 90 | 120;
                stretchPlan(days, anchorToday);
              }}
            />
            <View style={styles.mockBankTop}>
              <Text style={[styles.mockBankLabel, { color: t.studioText }]}>
                {profile.targetDate ? `Finishes ${formatFriendlyDate(profile.targetDate)}` : 'Open-ended'}
              </Text>
              <Text style={[styles.mockBankVal, { color: t.studioAccent }]}>
                {fullMockCount} of {totalBank} mocks used
              </Text>
            </View>
            <Text style={[TYPE.taskSub, { color: t.studioSub }]}>
              {consolidationCount > 0
                ? `${consolidationCount} extra revision Sundays added so you never run out of mocks early.`
                : `${Math.max(0, totalBank - fullMockCount)} full mocks kept in reserve for postponement buffer.`}
            </Text>
          </View>
        </StudioCard>

        {/* Missed Work Recovery (Borderless) */}
        {missed.missedTasks.length > 0 ? (
          <View style={[styles.alertStrip, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
            <Text style={[styles.alertTitle, { color: t.warn }]}>
              {formatDurationCompact(missed.totalRemainingMinutes)} unfinished from earlier days
            </Text>
            <Text style={[TYPE.taskSub, { color: t.text2 }]}>
              Catch up without disturbing Sunday full mocks:
            </Text>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => absorbBacklog(anchorToday)}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.accent }]}>Add 30m/day (3d)</Text>
              </Pressable>
              <Pressable
                onPress={() => rippleBacklog(anchorToday)}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.text1 }]}>Push 1 day forward</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Compact Streak Grid */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[TYPE.sectionLabel, { color: t.muted }]}>
              {profileSlots.length}-Day Consistency
            </Text>
            <Text style={[styles.hint, { color: t.muted }]}>Outlined = Sunday mock</Text>
          </View>
          <Svg
            width="100%"
            height={Math.ceil(Math.max(1, profileSlots.length) / 14) * 22 + 4}
            viewBox={`0 0 338 ${Math.ceil(Math.max(1, profileSlots.length) / 14) * 22 + 4}`}
          >
            {profileSlots.map((slot, i) => {
              const dayTasks = profileTasks.filter((tk) => tk.scheduledDate === slot.date);
              const doneCount = dayTasks.filter((tk) => tk.status === 'COMPLETED').length;
              const fill =
                doneCount > 0 && doneCount === dayTasks.length
                  ? t.accent
                  : doneCount > 0
                  ? t.warn
                  : t.subtle;
              const isSun = slot.slotKind === 'SUNDAY_MOCK';
              return (
                <Rect
                  key={slot.date}
                  x={(i % 14) * 24}
                  y={Math.floor(i / 14) * 22}
                  width={16}
                  height={16}
                  rx={4}
                  fill={fill}
                  stroke={isSun ? t.text2 : 'none'}
                  strokeWidth={1.1}
                />
              );
            })}
          </Svg>
        </View>

        {/* Full-Transparency Hairline Vertical Timeline */}
        <View style={styles.section}>
          <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Week-by-Week Schedule</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {weekOptions.map((wk) => {
              const active = wk === activeWeek;
              return (
                <Pressable
                  key={wk}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setSelectedWeek(wk);
                  }}
                  style={[
                    styles.weekChip,
                    { backgroundColor: active ? t.accentSoft : t.subtle },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? t.accent : t.text2,
                      fontFamily: active ? FONTS.semibold : FONTS.medium,
                      fontSize: 13,
                    }}
                  >
                    {wk === 0 ? 'Setup' : wk === 9 ? 'Taper' : `Week ${wk}`}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View>
            {weekSlots.map((slot, idx) => {
              const dtTasks = profileTasks.filter((tk) => tk.scheduledDate === slot.date);
              const doneCount = dtTasks.filter((tk) => tk.status === 'COMPLETED').length;
              const isExpanded = expandedDate === slot.date;
              const isMockDay = slot.slotKind === 'SUNDAY_MOCK';

              return (
                <Animated.View
                  key={slot.date}
                  layout={reduced ? undefined : LinearTransition.springify()}
                  style={[
                    styles.timelineRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setExpandedDate(isExpanded ? null : slot.date);
                    }}
                    style={styles.timelineHeader}
                  >
                    <View style={styles.timelineHeaderLeft}>
                      <Text style={[styles.slotDate, { color: t.text1 }]}>
                        {formatFriendlyDate(slot.date)}
                      </Text>
                      <Text
                        style={[
                          styles.slotBadge,
                          { color: isMockDay ? t.accent : t.muted },
                        ]}
                      >
                        {isMockDay
                          ? 'Full Mock'
                          : slot.slotKind === 'SATURDAY_RETEST'
                          ? 'Mistake Practice'
                          : slot.slotKind === 'TAPER_DAY'
                          ? 'Taper'
                          : slot.slotKind === 'PRE_START'
                          ? 'Setup'
                          : formatDurationCompact(slot.targetMinutes)}
                      </Text>
                    </View>
                    <View style={styles.timelineHeaderRight}>
                      <Text style={[styles.monoMuted, { color: t.muted }]}>
                        {doneCount}/{dtTasks.length}
                      </Text>
                      {isExpanded ? (
                        <ChevronDown color={t.muted} size={16} strokeWidth={1.6} />
                      ) : (
                        <ChevronRight color={t.muted} size={16} strokeWidth={1.6} />
                      )}
                    </View>
                  </Pressable>

                  {/* Full Transparency: show ALL subjects/tasks for this day without truncation */}
                  <View style={styles.taskStack}>
                    {dtTasks.map((tk) => {
                      const secLabel = tk.sectionId
                        ? sectionById[tk.sectionId]?.shortName ?? 'Study'
                        : 'Setup';
                      const done = tk.status === 'COMPLETED';
                      return (
                        <View key={tk.id} style={styles.timelineTaskItem}>
                          <Text style={[styles.timelineTag, { color: t.accent }]}>
                            {secLabel}
                          </Text>
                          <View style={styles.flex1}>
                            <Text
                              style={[
                                styles.timelineTaskTitle,
                                { color: done ? t.muted : t.text1 },
                                done && styles.strike,
                              ]}
                            >
                              {tk.title}
                            </Text>
                            {isExpanded && tk.detail ? (
                              <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
                                {tk.detail} ({tk.plannedMinutes}m)
                              </Text>
                            ) : null}
                          </View>
                          <Text style={[styles.monoMuted, { color: t.muted }]}>
                            {tk.plannedMinutes}m
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </Animated.View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32, gap: 22 },
  head: { gap: 4 },
  title: { fontFamily: FONTS.semibold, fontSize: 24 },
  horizonBlock: { gap: 12 },
  mockBankTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  mockBankLabel: { fontFamily: FONTS.semibold, fontSize: 14 },
  mockBankVal: { fontFamily: FONTS.monoMedium, fontVariant: ['tabular-nums'], fontSize: 13 },
  alertStrip: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  alertTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 4 },
  softBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  softBtnText: { fontFamily: FONTS.medium, fontSize: 13 },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { fontFamily: FONTS.regular, fontSize: 12 },
  chipRow: { gap: 8, paddingRight: 20 },
  weekChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  timelineRow: { paddingVertical: 14, gap: 10 },
  timelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timelineHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
    flex: 1,
  },
  timelineHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotDate: { fontFamily: FONTS.semibold, fontSize: 15 },
  slotBadge: { fontFamily: FONTS.medium, fontSize: 12 },
  taskStack: { gap: 8, paddingLeft: 2 },
  timelineTaskItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  timelineTag: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    width: 76,
    marginTop: 2,
  },
  timelineTaskTitle: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 19 },
  monoMuted: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 12 },
  strike: { textDecorationLine: 'line-through' },
  roadmapRow: { paddingVertical: 12, gap: 8 },
  roadmapTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barBg: { height: 5, borderRadius: 2.5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2.5 },
});
