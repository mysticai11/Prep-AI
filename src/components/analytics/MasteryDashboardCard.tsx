import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { computeIntelligenceAnalytics } from '../../core/syllabusIntelligence/analyticsEngine';
import { EMPTY_CONCEPTS, EMPTY_PRACTICE, EMPTY_SUBTOPICS, useLearningStore } from '../../stores/useLearningStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, TYPE } from '../../theme/tokens';

function formatMins(mins: number | null): string {
  if (mins === null || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function MasteryDashboardCard() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);

  const subtopics = useLearningStore((s) => s.subtopics ?? EMPTY_SUBTOPICS);
  const concepts = useLearningStore((s) => s.concepts ?? EMPTY_CONCEPTS);
  const practiceRecords = useLearningStore((s) => s.practiceRecords ?? EMPTY_PRACTICE);
  const thresholds = useLearningStore((s) => s.thresholds);

  const analytics = useMemo(() => {
    const wsTopicIds = workspaceTopics
      .filter((wt) => wt.workspace_id === activeWorkspaceId)
      .map((wt) => wt.topic_id);
    return computeIntelligenceAnalytics({
      workspaceId: activeWorkspaceId,
      topics: canonicalTopics,
      workspaceTopicIds: wsTopicIds,
      subtopics,
      concepts,
      practiceRecords,
      blocks: studyBlocks,
      todayDayIndex,
      thresholds,
    });
  }, [
    activeWorkspaceId,
    canonicalTopics,
    workspaceTopics,
    subtopics,
    concepts,
    practiceRecords,
    studyBlocks,
    todayDayIndex,
    thresholds,
  ]);

  return (
    <View style={[styles.card, { backgroundColor: t.plane, borderColor: t.hairline }]}>
      <View style={[styles.headBar, { borderBottomColor: t.hairline }]}>
        <Text style={[TYPE.label, { color: t.fg }]}>PROGRESS & PRACTICE</Text>
        <Text style={[TYPE.meta, { color: t.inkMuted }]}>
          {analytics.revisionDueCount > 0 ? `${analytics.revisionDueCount} due for revision` : 'None due'}
        </Text>
      </View>

      {/* Row 1: Covered separate from Strong */}
      <View style={[styles.row, { borderBottomColor: t.hairline }]}>
        <View style={[styles.cell, { borderRightColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>COVERED</Text>
          <Text style={[TYPE.numeral, styles.fig, { color: t.fg }]}>
            {analytics.coveragePct !== null ? `${analytics.coveragePct}%` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 11 }]}>
            {`${analytics.completedPoints}/${analytics.totalPoints} pts`}
            {analytics.totalSubtopics > 0
              ? ` · ${analytics.completedSubtopics}/${analytics.totalSubtopics} sub`
              : ''}
          </Text>
        </View>
        <View style={[styles.cell, { borderRightWidth: 0 }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>STRONG</Text>
          <Text
            style={[
              TYPE.numeral,
              styles.fig,
              { color: analytics.masteredSubtopics > 0 ? t.actionText : t.fg },
            ]}
          >
            {analytics.totalSubtopics > 0 ? `${analytics.masteredSubtopics}/${analytics.totalSubtopics}` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 11 }]}>
            {analytics.needsPracticeSubtopics > 0
              ? `${analytics.needsPracticeSubtopics} need practice`
              : analytics.totalConcepts > 0
                ? `${analytics.completedConcepts}/${analytics.totalConcepts} concepts`
                : 'Evidence-based'}
          </Text>
        </View>
      </View>

      {/* Row 2: Practice Performance & Consistency (strictly — when empty) */}
      <View style={styles.row}>
        <View style={[styles.cell, { borderRightColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>ACCURACY</Text>
          <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
            {analytics.overallAccuracyPct !== null ? `${analytics.overallAccuracyPct}%` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 11 }]}>
            {analytics.totalQuestionsAttempted > 0
              ? `${analytics.totalCorrect}/${analytics.totalQuestionsAttempted} Q`
              : 'No attempts yet'}
          </Text>
        </View>
        <View style={[styles.cell, { borderRightColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>PACE</Text>
          <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
            {analytics.avgSecPerQuestion !== null ? `${analytics.avgSecPerQuestion}s` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 11 }]}>avg / question</Text>
        </View>
        <View style={[styles.cell, { borderRightWidth: 0 }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>TIME</Text>
          <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
            {formatMins(analytics.actualMinsLogged)}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 11 }]}>
            {analytics.missedSessions > 0 ? `${analytics.missedSessions} missed` : 'actual logged'}
          </Text>
        </View>
      </View>

      {analytics.weakSubtopics.length > 0 ? (
        <View style={[styles.weakWrap, { borderTopColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.nowText, fontSize: 10 }]}>
            WEAK SUBTOPICS ({analytics.weakSubtopics.length})
          </Text>
          <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>
            {analytics.weakSubtopics
              .slice(0, 4)
              .map((w) =>
                w.accuracyPct !== null
                  ? `${w.subtopicTitle} (${w.accuracyPct}%)`
                  : w.subtopicTitle,
              )
              .join(' · ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: GRID.ruleHair },
  headBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: GRID.ruleHair,
  },
  row: { flexDirection: 'row', borderBottomWidth: GRID.ruleHair },
  cell: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRightWidth: GRID.ruleHair,
    alignItems: 'center',
  },
  fig: { fontSize: 22, lineHeight: 26, marginTop: 2 },
  weakWrap: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
