import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WeeklyTruthReview } from '../../core/analytics/weeklyReview';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, TYPE } from '../../theme/tokens';

function formatMins(mins: number): string {
  if (mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function WeeklyReviewCard({ review }: { review: WeeklyTruthReview }) {
  const t = useTokens();

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.plane, borderColor: t.hairline },
      ]}
    >
      <View style={styles.statsRow}>
        <View style={[styles.cell, { borderRightColor: t.hairline }]}>
          <Text style={[TYPE.numeral, styles.fig, { color: t.fg }]}>
            {review.completionPct !== null ? `${review.completionPct}%` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 12 }]}>
            {review.totalBlocks > 0
              ? `${review.doneBlocks}/${review.totalBlocks} done`
              : 'No blocks'}
          </Text>
        </View>
        <View style={[styles.cell, { borderRightColor: t.hairline }]}>
          <Text style={[TYPE.numeral, styles.fig, { color: t.actionText }]}>
            {formatMins(review.completedMins)}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 12 }]}>
            of {review.plannedMins > 0 ? formatMins(review.plannedMins) : '—'}
          </Text>
        </View>
        <View style={[styles.cell, { borderRightWidth: 0 }]}>
          <Text style={[TYPE.numeral, styles.fig, { color: t.fg }]}>
            {review.studyStreakDays !== null && review.studyStreakDays > 0
              ? `${review.studyStreakDays}d`
              : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 12 }]}>
            Streak
          </Text>
        </View>
      </View>

      {review.weakTopicTitles.length > 0 ? (
        <View style={[styles.weakWrap, { borderTopColor: t.hairline }]}>
          <Text style={[styles.weakLabel, { color: t.nowText }]}>
            Needs review
          </Text>
          <Text style={[TYPE.meta, { color: t.fg }]}>
            {review.weakTopicTitles.join(' · ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: GRID.ruleHair,
  },
  statsRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRightWidth: GRID.ruleHair,
    gap: 2,
  },
  fig: {
    fontSize: 24,
    lineHeight: 28,
  },
  weakWrap: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  weakLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
});
