import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowUp, Check } from 'lucide-react-native';
import { OutlineButton, Segmented } from '../primitives';
import {
  buildCalmWeekdayPreset,
  DEFAULT_MATHS_HERO_WEEKDAYS,
} from '../../core/onboarding/hybridPriority';
import type { WeeklyStudyMode } from '../../core/onboarding/onboardingGuard';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const WEEKDAYS_MON_SUN: ReadonlyArray<{ dow: number; short: string; label: string }> = [
  { dow: 1, short: 'M', label: 'Mon' },
  { dow: 2, short: 'T', label: 'Tue' },
  { dow: 3, short: 'W', label: 'Wed' },
  { dow: 4, short: 'T', label: 'Thu' },
  { dow: 5, short: 'F', label: 'Fri' },
  { dow: 6, short: 'S', label: 'Sat' },
  { dow: 0, short: 'S', label: 'Sun' },
];

const MODE_OPTIONS: ReadonlyArray<{ value: WeeklyStudyMode; label: string }> = [
  { value: 'WEEKLY_TIMETABLE', label: 'Custom week' },
  { value: 'SEQUENTIAL_SUBJECT', label: 'One at a time' },
  { value: 'ALL_DAILY', label: 'All daily' },
];

export interface WeeklyTimetableValue {
  weeklyStudyMode: WeeklyStudyMode;
  subjectWeekdays: Record<string, number[]>;
  sequentialSubjectOrder: string[];
  revisionWeekday: number;
  enableDailyRecap: boolean;
}

export function allSubjectsPaused(
  subjects: readonly string[],
  subjectWeekdays: Record<string, number[]>,
): boolean {
  if (subjects.length === 0) return false;
  return subjects.every((sub) => (subjectWeekdays[sub]?.length ?? 0) === 0);
}

export function formatWeekdayRhythmLine(
  subjects: readonly string[],
  value: WeeklyTimetableValue,
  weekday: number,
): string {
  const dayLabel = WEEKDAYS_MON_SUN.find((d) => d.dow === weekday)?.label ?? 'Day';
  if (weekday === value.revisionWeekday) {
    return `${dayLabel}: Revision & mock`;
  }
  const parts: string[] = [];
  if (value.weeklyStudyMode === 'ALL_DAILY') {
    parts.push(...subjects.slice(0, 3));
    if (subjects.length > 3) parts.push(`+${subjects.length - 3}`);
  } else if (value.weeklyStudyMode === 'SEQUENTIAL_SUBJECT') {
    if (subjects.includes('Maths Hero')) {
      const mhDays = value.subjectWeekdays['Maths Hero'] ?? DEFAULT_MATHS_HERO_WEEKDAYS;
      if (mhDays.includes(weekday)) parts.push('Maths Hero');
    }
    const firstNonMh = value.sequentialSubjectOrder.find((s) => s !== 'Maths Hero') ?? subjects.find((s) => s !== 'Maths Hero');
    if (firstNonMh) parts.push(firstNonMh);
  } else {
    for (const sub of subjects) {
      if ((value.subjectWeekdays[sub] ?? []).includes(weekday)) {
        parts.push(sub);
      }
    }
  }
  if (value.enableDailyRecap && parts.length > 0) {
    parts.push('15m recap');
  }
  if (parts.length === 0) return `${dayLabel}: Rest`;
  return `${dayLabel}: ${parts.join(' · ')}`;
}

export function WeeklyTimetableGrid({
  subjects,
  mathsHeroEnabled,
  mathsHeroWeekdays = DEFAULT_MATHS_HERO_WEEKDAYS,
  value,
  onChange,
}: {
  subjects: readonly string[];
  mathsHeroEnabled: boolean;
  mathsHeroWeekdays?: readonly number[];
  value: WeeklyTimetableValue;
  onChange: (next: WeeklyTimetableValue) => void;
}) {
  const t = useTokens();

  const toggleDay = (subject: string, dow: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    const current = value.subjectWeekdays[subject] ?? [];
    const nextDays = current.includes(dow)
      ? current.filter((d) => d !== dow)
      : [...current, dow].sort((a, b) => a - b);
    onChange({
      ...value,
      subjectWeekdays: {
        ...value.subjectWeekdays,
        [subject]: nextDays,
      },
    });
  };

  const applyCalmPreset = () => {
    Haptics.selectionAsync().catch(() => undefined);
    const preset = buildCalmWeekdayPreset(
      subjects,
      mathsHeroEnabled,
      mathsHeroWeekdays,
      value.revisionWeekday,
    );
    onChange({
      ...value,
      weeklyStudyMode: 'WEEKLY_TIMETABLE',
      subjectWeekdays: preset,
    });
  };

  const moveSequential = (idx: number, dir: -1 | 1) => {
    const order = value.sequentialSubjectOrder.filter((s) => s !== 'Maths Hero');
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    Haptics.selectionAsync().catch(() => undefined);
    const nextOrder = [...order];
    const [item] = nextOrder.splice(idx, 1);
    nextOrder.splice(target, 0, item);
    onChange({
      ...value,
      sequentialSubjectOrder: nextOrder,
    });
  };

  const seqItems = value.sequentialSubjectOrder.filter(
    (s) => s !== 'Maths Hero' && subjects.includes(s),
  );
  const missingSeq = subjects.filter((s) => s !== 'Maths Hero' && !seqItems.includes(s));
  const displaySeqOrder = [...seqItems, ...missingSeq];

  const isAllPaused =
    value.weeklyStudyMode === 'WEEKLY_TIMETABLE' &&
    allSubjectsPaused(subjects, value.subjectWeekdays);

  return (
    <View style={styles.root}>
      <Text style={[TYPE.label, { color: t.inkMuted }]}>WEEKLY STUDY MODE</Text>
      <Segmented
        options={MODE_OPTIONS}
        value={value.weeklyStudyMode}
        onChange={(nextMode) => {
          Haptics.selectionAsync().catch(() => undefined);
          onChange({ ...value, weeklyStudyMode: nextMode });
        }}
      />

      {value.weeklyStudyMode === 'WEEKLY_TIMETABLE' ? (
        <View style={styles.section}>
          <View style={styles.presetRow}>
            <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
              Tap weekdays for each subject.
            </Text>
            <OutlineButton
              label="Calm preset"
              height={40}
              onPress={applyCalmPreset}
            />
          </View>

          <View style={[styles.gridTable, { borderColor: t.hairline }]}>
            {/* Header row */}
            <View
              style={[
                styles.gridHeader,
                { backgroundColor: t.plane, borderBottomColor: t.hairline },
              ]}
            >
              <Text style={[TYPE.label, styles.subColLabel, { color: t.inkMuted }]}>
                SUBJECT
              </Text>
              <View style={styles.daysRow}>
                {WEEKDAYS_MON_SUN.map((d) => (
                  <Text
                    key={d.dow}
                    style={[
                      TYPE.label,
                      styles.dayHeadCell,
                      {
                        color: d.dow === value.revisionWeekday ? t.nowText : t.inkMuted,
                      },
                    ]}
                  >
                    {d.short}
                  </Text>
                ))}
              </View>
            </View>

            {subjects.map((sub, sIdx) => {
              const assigned = value.subjectWeekdays[sub] ?? [];
              const paused = assigned.length === 0;
              return (
                <View
                  key={sub}
                  style={[
                    styles.gridRow,
                    {
                      borderBottomWidth: sIdx < subjects.length - 1 ? GRID.ruleHair : 0,
                      borderBottomColor: t.hairline,
                      backgroundColor: paused ? t.plane : t.bg,
                    },
                  ]}
                >
                  <View style={styles.subNameCol}>
                    <Text
                      style={[
                        styles.subName,
                        { color: paused ? t.inkMuted : t.fg },
                      ]}
                    >
                      {sub}
                    </Text>
                    {paused ? (
                      <Text style={[styles.pausedNote, { color: t.nowText }]}>
                        Paused (0 days)
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.daysRow}>
                    {WEEKDAYS_MON_SUN.map((d) => {
                      const active = assigned.includes(d.dow);
                      const isRevDay = d.dow === value.revisionWeekday;
                      return (
                        <Pressable
                          key={d.dow}
                          onPress={() => toggleDay(sub, d.dow)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: active }}
                          accessibilityLabel={`${sub} on ${d.label}`}
                          style={[
                            styles.dayCell,
                            {
                              borderColor: active
                                ? t.actionFill
                                : isRevDay
                                  ? t.hairline
                                  : t.controlOutline,
                              backgroundColor: active
                                ? t.actionFill
                                : isRevDay
                                  ? t.plane
                                  : t.bg,
                            },
                          ]}
                        >
                          {active ? (
                            <Check size={12} strokeWidth={3} color={t.onFill} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>

          {isAllPaused ? (
            <Text style={[TYPE.meta, { color: t.nowText }]}>
              Pick at least one weekday for a subject before saving.
            </Text>
          ) : null}
        </View>
      ) : null}

      {value.weeklyStudyMode === 'SEQUENTIAL_SUBJECT' ? (
        <View style={[styles.seqBox, { borderColor: t.hairline }]}>
          {subjects.includes('Maths Hero') ? (
            <View
              style={[
                styles.seqRow,
                { backgroundColor: t.plane, borderBottomColor: t.hairline },
              ]}
            >
              <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Maths Hero</Text>
              <Text style={[TYPE.label, { color: t.actionText }]}>
                Class days
              </Text>
            </View>
          ) : null}

          {displaySeqOrder.map((sub, idx) => (
            <View
              key={sub}
              style={[
                styles.seqRow,
                {
                  borderBottomWidth: idx < displaySeqOrder.length - 1 ? GRID.ruleHair : 0,
                  borderBottomColor: t.hairline,
                },
              ]}
            >
              <Text style={[TYPE.label, { color: t.inkMuted, width: 22 }]}>
                {idx + 1}.
              </Text>
              <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>{sub}</Text>
              <Pressable
                onPress={() => moveSequential(idx, -1)}
                disabled={idx === 0}
                accessibilityRole="button"
                accessibilityLabel={`Move ${sub} up`}
                style={[styles.orderBtn, { borderColor: t.controlOutline, opacity: idx === 0 ? 0.3 : 1 }]}
              >
                <ArrowUp size={15} strokeWidth={2.2} color={t.fg} />
              </Pressable>
              <Pressable
                onPress={() => moveSequential(idx, 1)}
                disabled={idx === displaySeqOrder.length - 1}
                accessibilityRole="button"
                accessibilityLabel={`Move ${sub} down`}
                style={[
                  styles.orderBtn,
                  {
                    borderColor: t.controlOutline,
                    opacity: idx === displaySeqOrder.length - 1 ? 0.3 : 1,
                  },
                ]}
              >
                <ArrowDown size={15} strokeWidth={2.2} color={t.fg} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {value.weeklyStudyMode === 'ALL_DAILY' ? (
        <View style={[styles.infoBox, { backgroundColor: t.plane, borderColor: t.hairline }]}>
          <Text style={[TYPE.meta, { color: t.fg }]}>
            Short mixed blocks across your subjects every study day (max 1 chapter per subject).
          </Text>
        </View>
      ) : null}

      {/* Revision & Daily Recap Row */}
      <View style={[styles.revBlock, { borderTopColor: t.hairline }]}>
        <Text style={[TYPE.label, { color: t.inkMuted }]}>
          WEEKLY REVISION &amp; MOCK DAY
        </Text>
        <View style={styles.revDaysRow}>
          {WEEKDAYS_MON_SUN.map((d) => {
            const active = value.revisionWeekday === d.dow;
            return (
              <Pressable
                key={d.dow}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  onChange({ ...value, revisionWeekday: d.dow });
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Revision day ${d.label}`}
                style={[
                  styles.revDayChip,
                  {
                    borderColor: active ? t.nowFill : t.controlOutline,
                    backgroundColor: active ? t.nowFill : t.bg,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPE.label,
                    { fontSize: 10, color: active ? t.onFill : t.fg },
                  ]}
                >
                  {d.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            onChange({ ...value, enableDailyRecap: !value.enableDailyRecap });
          }}
          accessibilityRole="switch"
          accessibilityState={{ checked: value.enableDailyRecap }}
          style={[
            styles.recapToggle,
            {
              borderColor: value.enableDailyRecap ? t.actionFill : t.controlOutline,
              backgroundColor: value.enableDailyRecap ? t.plane : t.bg,
            },
          ]}
        >
          <View
            style={[
              styles.recapCheck,
              {
                borderColor: value.enableDailyRecap ? t.actionFill : t.controlOutline,
                backgroundColor: value.enableDailyRecap ? t.actionFill : t.bg,
              },
            ]}
          >
            {value.enableDailyRecap ? (
              <Check size={12} strokeWidth={3} color={t.onFill} />
            ) : null}
          </View>
          <Text style={[TYPE.body, { color: t.fg, flex: 1, fontSize: 15 }]}>
            15 min daily recap
          </Text>
          <Text style={[TYPE.label, { color: value.enableDailyRecap ? t.actionText : t.inkMuted }]}>
            {value.enableDailyRecap ? 'ON' : 'OFF'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  section: { gap: 8 },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gridTable: {
    borderWidth: GRID.ruleHair,
  },
  gridHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: GRID.ruleHair,
    gap: 6,
  },
  subColLabel: {
    width: 98,
    fontSize: 10,
  },
  daysRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
    justifyContent: 'space-between',
  },
  dayHeadCell: {
    flex: 1,
    textAlign: 'center',
    fontSize: 10,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    minHeight: 46,
    gap: 6,
  },
  subNameCol: {
    width: 98,
    justifyContent: 'center',
  },
  subName: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    lineHeight: 15,
  },
  pausedNote: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    lineHeight: 13,
    marginTop: 1,
  },
  dayCell: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqBox: {
    borderWidth: GRID.ruleHair,
  },
  seqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 48,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  orderBtn: {
    width: 40,
    height: 40,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
  revBlock: {
    borderTopWidth: GRID.ruleHair,
    paddingTop: 10,
    gap: 8,
  },
  revDaysRow: {
    flexDirection: 'row',
    gap: 4,
  },
  revDayChip: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recapToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    minHeight: 46,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
  },
  recapCheck: {
    width: 18,
    height: 18,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
