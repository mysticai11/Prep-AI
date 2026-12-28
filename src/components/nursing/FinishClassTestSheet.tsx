import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import type { ActiveClassTestMode } from '../../core/onboarding/onboardingGuard';
import { diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { computeTopicProgress } from '../../core/trustAudit';
import { EMPTY_LOCKED_DAYS, useLearningStore } from '../../stores/useLearningStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

export function FinishClassTestSheet({
  visible,
  activeMode,
  onClose,
}: {
  visible: boolean;
  activeMode: ActiveClassTestMode | null;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const finishNursingClassTestMode = useExamStore((s) => s.finishNursingClassTestMode);
  const lockedDays = useLearningStore(
    (s) => s.lockedDaysByWorkspace[activeWorkspaceId] ?? EMPTY_LOCKED_DAYS,
  );

  const [convertDoneToRevision, setConvertDoneToRevision] = useState(true);

  useEffect(() => {
    if (visible) setConvertDoneToRevision(true);
  }, [visible]);

  const todayIso = getLogicalStudyDate(Date.now());
  const pausedDays = useMemo(() => {
    if (!activeMode) return 0;
    return Math.max(0, diffDays(activeMode.startedAtDate as StudyDate, todayIso as StudyDate));
  }, [activeMode, todayIso]);

  const doneCount = useMemo(() => {
    if (!activeMode) return 0;
    const byId = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
    return activeMode.topicIds.filter((id) => {
      const ct = byId.get(id);
      return ct ? computeTopicProgress(ct).isStrictlyDone : false;
    }).length;
  }, [activeMode, canonicalTopics]);

  if (!activeMode) return null;

  const handleResume = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    finishNursingClassTestMode({
      convertDoneToRevision,
      lockedDays: [...lockedDays],
    });
    onClose();
  };

  const handleCancelNoShift = () => {
    Haptics.selectionAsync().catch(() => undefined);
    finishNursingClassTestMode({
      convertDoneToRevision: false,
      cancelNoShift: true,
      lockedDays: [...lockedDays],
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="FINISH CLASS TEST"
      subtitle={activeMode.title}
      onClose={onClose}
    >
      <View style={styles.body}>
        <View style={[styles.summaryBox, { backgroundColor: t.plane, borderColor: t.hairline }]}>
          <Text style={[TYPE.body, { color: t.fg }]}>
            {doneCount} of {activeMode.topicIds.length} test topics done
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
            {pausedDays > 0
              ? `Main plan will shift forward by ${pausedDays} day${pausedDays === 1 ? '' : 's'} (0 overdue).`
              : 'Started today — main plan resumes right where you left off.'}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            setConvertDoneToRevision((v) => !v);
          }}
          accessibilityRole="switch"
          accessibilityState={{ checked: convertDoneToRevision }}
          style={[
            styles.toggleRow,
            {
              borderColor: convertDoneToRevision ? t.actionFill : t.controlOutline,
              backgroundColor: convertDoneToRevision ? t.plane : t.bg,
            },
          ]}
        >
          <View
            style={[
              styles.checkBox,
              {
                borderColor: convertDoneToRevision ? t.actionFill : t.controlOutline,
                backgroundColor: convertDoneToRevision ? t.actionFill : t.bg,
              },
            ]}
          >
            {convertDoneToRevision ? (
              <Check size={12} strokeWidth={3} color={t.onFill} />
            ) : null}
          </View>
          <Text style={[TYPE.body, { color: t.fg, flex: 1, fontSize: 15, lineHeight: 20 }]}>
            Keep completed test topics in main plan as 20 min revision
          </Text>
        </Pressable>

        <PrimaryButton label="Resume main plan" onPress={handleResume} />
        <OutlineButton
          label="Cancel test (no shift)"
          onPress={handleCancelNoShift}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: GRID.outerMargin,
    gap: 12,
    paddingBottom: 24,
  },
  summaryBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 52,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
