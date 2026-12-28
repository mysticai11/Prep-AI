import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Lock, Unlock } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Segmented, Sheet } from '../primitives';
import { buildAdaptiveStudyPlan } from '../../core/syllabusIntelligence/adaptivePlanner';
import { parseWorkspaceProfile } from '../../core/onboarding/onboardingGuard';
import { EMPTY_LOCKED_DAYS, useLearningStore } from '../../stores/useLearningStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

type PlanMode = 'GENERATE' | 'REBALANCE_MISSED' | 'PULL_AHEAD';

const MODE_OPTIONS: ReadonlyArray<{ value: PlanMode; label: string }> = [
  { value: 'GENERATE', label: 'Build plan' },
  { value: 'REBALANCE_MISSED', label: 'Catch up' },
  { value: 'PULL_AHEAD', label: 'Move ahead' },
];

export function AdaptivePlanSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const replaceWorkspaceStudyBlocks = useExamStore((s) => s.replaceWorkspaceStudyBlocks);

  const subtopics = useLearningStore((s) => s.subtopics);
  const concepts = useLearningStore((s) => s.concepts);
  const practiceRecords = useLearningStore((s) => s.practiceRecords);
  const thresholds = useLearningStore((s) => s.thresholds);
  const lockedDays = useLearningStore(
    (s) => s.lockedDaysByWorkspace[activeWorkspaceId] ?? EMPTY_LOCKED_DAYS,
  );
  const toggleLockedDay = useLearningStore((s) => s.toggleLockedDay);
  const setThresholds = useLearningStore((s) => s.setThresholds);

  const [mode, setMode] = useState<PlanMode>('GENERATE');
  const [targetDays, setTargetDays] = useState('30');
  const [dailyMins, setDailyMins] = useState('120');
  const [weakCutoffDraft, setWeakCutoffDraft] = useState(String(thresholds.needsPracticeMax));
  const [masteryMinDraft, setMasteryMinDraft] = useState(String(thresholds.masteryAccuracyMin));

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId],
  );
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );

  const preview = useMemo(() => {
    const wsTopicIds = workspaceTopics
      .filter((wt) => wt.workspace_id === activeWorkspaceId)
      .map((wt) => wt.topic_id);
    return buildAdaptiveStudyPlan({
      workspaceId: activeWorkspaceId,
      canonicalTopics,
      workspaceTopicIds: wsTopicIds,
      subtopics,
      concepts,
      practiceRecords,
      existingBlocks: studyBlocks,
      startDay: Math.max(1, todayDayIndex),
      targetDays: Math.max(1, Number(targetDays) || 30),
      dailyMinsBudget: Math.max(20, Number(dailyMins) || 120),
      startDateIso: activeWs?.start_date ?? null,
      weeklyStudyMode: wsProfile.weeklyStudyMode,
      subjectWeekdays: wsProfile.subjectWeekdays,
      sequentialSubjectOrder: wsProfile.sequentialSubjectOrder,
      revisionWeekday: wsProfile.revisionWeekday,
      enableDailyRecap: wsProfile.enableDailyRecap,
      lockedDays,
      thresholds,
      mode,
    });
  }, [
    activeWorkspaceId,
    activeWs?.start_date,
    wsProfile.weeklyStudyMode,
    wsProfile.subjectWeekdays,
    wsProfile.sequentialSubjectOrder,
    wsProfile.revisionWeekday,
    wsProfile.enableDailyRecap,
    canonicalTopics,
    workspaceTopics,
    subtopics,
    concepts,
    practiceRecords,
    studyBlocks,
    todayDayIndex,
    targetDays,
    dailyMins,
    lockedDays,
    thresholds,
    mode,
  ]);

  const isSelectedDayLocked = lockedDays.includes(selectedDayIndex);

  const handleApply = () => {
    replaceWorkspaceStudyBlocks(activeWorkspaceId, preview.blocks);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    onClose();
  };

  return (
    <Sheet visible={visible} title="ADJUST SCHEDULE" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Segmented options={MODE_OPTIONS} value={mode} onChange={setMode} />

        <View style={styles.row}>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>TARGET DAYS</Text>
            <TextInput
              value={targetDays}
              onChangeText={setTargetDays}
              keyboardType="number-pad"
              returnKeyType="next"
              style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
            />
          </View>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>DAILY MINS</Text>
            <TextInput
              value={dailyMins}
              onChangeText={setDailyMins}
              keyboardType="number-pad"
              returnKeyType="done"
              style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
            />
          </View>
        </View>

        <Pressable
          onPress={() => toggleLockedDay(activeWorkspaceId, selectedDayIndex)}
          style={[
            styles.lockRow,
            {
              borderColor: isSelectedDayLocked ? t.actionFill : t.hairline,
              backgroundColor: t.plane,
            },
          ]}
        >
          {isSelectedDayLocked ? (
            <Lock size={16} strokeWidth={2} color={t.actionText} />
          ) : (
            <Unlock size={16} strokeWidth={2} color={t.inkMuted} />
          )}
          <Text style={[TYPE.bodyMuted, { color: t.fg, flex: 1 }]}>
            {isSelectedDayLocked
              ? `Day ${selectedDayIndex} is locked (auto-planner will skip it)`
              : `Lock Day ${selectedDayIndex} from automatic changes`}
          </Text>
        </Pressable>

        {/* Preview diff before writing */}
        <View style={[styles.previewBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
          <Text style={[TYPE.label, { color: t.fg }]}>PREVIEW</Text>
          <Text style={[TYPE.bodyMuted, { color: t.fg, marginTop: 4 }]}>
            {`${preview.report.scheduledLearningCount} learning · ${preview.report.scheduledPracticeCount} practice · ${preview.report.scheduledRevisionCount} revisions`}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
            {`Preserved: ${preview.report.preservedDoneCount} done · ${preview.report.preservedLockedCount} locked · ${preview.report.preservedManualCount} manual`}
          </Text>
          <Text style={[TYPE.meta, { color: t.actionText, marginTop: 2 }]}>
            Ends on Day {preview.report.endDay}
          </Text>
          {preview.report.warnings.map((w, idx) => (
            <Text key={idx} style={[TYPE.meta, { color: t.nowText, marginTop: 4 }]}>
              {w}
            </Text>
          ))}
        </View>

        {/* Configurable target scores */}
        <View style={[styles.previewBox, { borderColor: t.hairline, backgroundColor: t.bg }]}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>TARGET SCORE (%)</Text>
          <View style={[styles.row, { marginTop: 8 }]}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>Needs practice &lt;</Text>
              <TextInput
                value={weakCutoffDraft}
                onChangeText={setWeakCutoffDraft}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.hairline, color: t.fg }]}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>Strong ≥</Text>
              <TextInput
                value={masteryMinDraft}
                onChangeText={setMasteryMinDraft}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.hairline, color: t.fg }]}
              />
            </View>
          </View>
          <OutlineButton
            label="Save target"
            height={40}
            onPress={() => {
              setThresholds({
                needsPracticeMax: Number(weakCutoffDraft) || 70,
                masteryAccuracyMin: Number(masteryMinDraft) || 85,
              });
              Haptics.selectionAsync().catch(() => undefined);
            }}
            style={{ marginTop: 8 }}
          />
        </View>

        <PrimaryButton label="Apply schedule" onPress={handleApply} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  row: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  field: { gap: 4 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 44,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  lockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: GRID.ruleThick,
  },
  previewBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
});
