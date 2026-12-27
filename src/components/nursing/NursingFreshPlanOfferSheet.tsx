import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { getPref, setPref } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, TYPE } from '../../theme/tokens';

const OFFER_PREF_KEY = 'p2_fresh_plan_offer_done';

/**
 * One-time offer for existing B.Sc. Nursing users who still have auto-seeded
 * upcoming sessions (`plan_id == null`). Default is to keep everything.
 */
export function NursingFreshPlanOfferSheet() {
  const t = useTokens();
  const hydrated = useExamStore((s) => s.hydrated);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const studyPlans = useExamStore((s) => s.studyPlans);
  const clearUpcomingAutoSessionsWithBackup = useExamStore(
    (s) => s.clearUpcomingAutoSessionsWithBackup,
  );

  const [dismissed, setDismissed] = useState(() => getPref(OFFER_PREF_KEY, '0') === '1');

  const shouldShow = useMemo(() => {
    if (!hydrated || dismissed) return false;
    const ws = workspaces.find((w) => w.id === activeWorkspaceId);
    if (!ws) return false;
    const prof = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    if (!isNursingWorkspaceProfile(prof)) return false;
    const hasPlans = studyPlans.some((p) => p.workspace_id === activeWorkspaceId);
    if (hasPlans) return false;
    return studyBlocks.some(
      (b) =>
        b.workspace_id === activeWorkspaceId &&
        b.status === 'PENDING' &&
        !b.plan_id,
    );
  }, [hydrated, dismissed, workspaces, activeWorkspaceId, studyPlans, studyBlocks]);

  if (!shouldShow) return null;

  const markDone = () => {
    setPref(OFFER_PREF_KEY, '1');
    setDismissed(true);
  };

  return (
    <Sheet
      visible
      title="START WITH YOUR OWN TARGETS?"
      onClose={markDone}
    >
      <View style={styles.body}>
        <Text style={[TYPE.body, { color: t.fg }]}>
          Clear upcoming sessions and start with your own targets?
        </Text>
        <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
          A backup is saved first. All your ticked points, completed sessions, and history stay untouched.
        </Text>
        <View style={styles.actions}>
          <PrimaryButton label="Keep everything" onPress={markDone} />
          <OutlineButton
            label="Clear upcoming sessions"
            variant="now"
            height={48}
            onPress={() => {
              clearUpcomingAutoSessionsWithBackup();
              markDone();
            }}
          />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: GRID.outerMargin,
    gap: 12,
  },
  actions: {
    gap: 10,
    marginTop: 6,
  },
});
