import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import {
  evaluatePlanPace,
  isHisLectureSubject,
  resolveTopicLivingState,
} from '../../core/planner/personalPlanner';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { triggerHaptic } from '../../core/native/haptics';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const EMPTY_ARR: readonly [] = [];
const MINS_BY_ID = new Map<string, number>(
  TRI_EXAM_TOPICS.map((tp) => [tp.id, tp.recommendedMins]),
);

export function BatchPlannerSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const setHisActiveBatch = useExamStore((s) => s.setHisActiveBatch);
  const clearHisActiveBatch = useExamStore((s) => s.clearHisActiveBatch);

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
  const accent = isHer ? t.nowFill : t.actionFill;

  // Exclude HABIT topics in His Mode; show all unfinished Nursing atomic topics in Her Mode
  const eligibleChapters = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => {
      if (!linked.has(ct.id) || ct.skipped !== 0) return false;
      if (!isHer && isHisLectureSubject(ct.subject)) return false;
      const metaMins = MINS_BY_ID.get(ct.id) ?? Math.max(20, Math.round(ct.est_hours * 60));
      const st = resolveTopicLivingState(
        {
          id: ct.id,
          title: ct.title,
          subject: ct.subject,
          recommendedMins: metaMins,
          isDone: ct.mastery_status === 'SOLID',
        },
        profile?.topicStates?.[ct.id],
        isHer,
      );
      if (st.sizeTier === 'HABIT') return false;
      return st.stage !== 'LEARNED';
    });
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId, isHer, profile?.topicStates]);

  const subjectFilters = useMemo(() => {
    const subs = Array.from(new Set(eligibleChapters.map((ct) => ct.subject))).sort((a, b) =>
      a.localeCompare(b),
    );
    return ['ALL', ...subs];
  }, [eligibleChapters]);

  const initialSelected = profile?.activeBatchTopicIds ?? EMPTY_ARR;
  const [selectedIds, setSelectedIds] = useState<string[]>(() => [...initialSelected]);
  const [daysInput, setDaysInput] = useState<string>(() =>
    String(profile?.activeBatchTargetDays ?? 14),
  );
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');

  React.useEffect(() => {
    if (!visible) return;
    const validIds = new Set(eligibleChapters.map((c) => c.id));
    setSelectedIds((profile?.activeBatchTopicIds ?? []).filter((id) => validIds.has(id)));
    setDaysInput(String(profile?.activeBatchTargetDays ?? 14));
    setSubjectFilter('ALL');
  }, [visible, profile?.activeBatchTopicIds, profile?.activeBatchTargetDays, eligibleChapters]);

  const targetDays = useMemo(() => {
    const n = parseInt(daysInput, 10);
    return Number.isFinite(n) && n >= 1 ? Math.min(90, n) : 14;
  }, [daysInput]);

  const totalRecommendedMins = useMemo(() => {
    const byId = new Map(eligibleChapters.map((c) => [c.id, c]));
    return selectedIds.reduce((sum, id) => {
      const ct = byId.get(id);
      const mins =
        MINS_BY_ID.get(id) ??
        (ct ? Math.max(20, Math.round(ct.est_hours * 60)) : 40);
      return sum + mins;
    }, 0);
  }, [selectedIds, eligibleChapters]);

  // Exact same studyDaysPerWeek & chapter pool as personalPlanner.ts!
  const pace = useMemo(
    () =>
      evaluatePlanPace({
        role: isHer ? 'her_nursing' : 'his_competitive',
        topicCount: selectedIds.length,
        totalRecommendedMins,
        targetDays,
        studyDaysPerWeek: 6,
      }),
    [isHer, selectedIds.length, totalRecommendedMins, targetDays],
  );

  const visibleTopics = useMemo(
    () =>
      subjectFilter === 'ALL'
        ? eligibleChapters
        : eligibleChapters.filter((ct) => ct.subject === subjectFilter),
    [eligibleChapters, subjectFilter],
  );

  const toggleTopic = (id: string) => {
    triggerHaptic('selection');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleStart = () => {
    triggerHaptic('success');
    setHisActiveBatch({ topicIds: selectedIds, targetDays });
    onClose();
  };

  const handleClear = () => {
    triggerHaptic('selection');
    clearHisActiveBatch();
    onClose();
  };

  const paceBorder =
    pace.status === 'OVERLOADED'
      ? t.nowFill
      : pace.status === 'UNDERLOADED'
        ? t.controlOutline
        : accent;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <Text style={[styles.title, { color: t.fg }]}>
            {isHer ? 'BUILD CUSTOM PLAN' : 'PLAN SMALL BATCH'}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close custom plan builder"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[styles.hint, { color: t.inkMuted }]}>
            {isHer
              ? 'Pick the Nursing topics you want to focus on next. Does not trigger Class Test Mode.'
              : 'Pick chapters from English, GA & J&K UT, and Computers. Habits & lectures run on their scheduled days.'}
          </Text>

          <View style={styles.daysRow}>
            <Text style={[styles.label, { color: t.fg }]}>Target days (1–90)</Text>
            <TextInput
              value={daysInput}
              onChangeText={(txt) => setDaysInput(txt.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              returnKeyType="done"
              maxLength={2}
              accessibilityLabel="Target plan days"
              style={[
                styles.daysInput,
                { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
              ]}
            />
          </View>

          {selectedIds.length > 0 ? (
            <View
              style={[
                styles.paceCard,
                { borderColor: paceBorder, backgroundColor: t.plane },
              ]}
            >
              <Text style={[styles.paceHeadline, { color: t.fg }]}>
                {pace.headline} · {selectedIds.length} chapters · {targetDays}d
              </Text>
              <Text style={[styles.paceSub, { color: t.inkMuted }]}>{pace.suggestion}</Text>
              {pace.status !== 'BALANCED' && pace.recommendedDays !== targetDays ? (
                <Pressable
                  onPress={() => setDaysInput(String(Math.min(90, pace.recommendedDays)))}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${pace.recommendedDays} days`}
                  style={[styles.paceBtn, { borderColor: paceBorder }]}
                >
                  <Text style={[styles.paceBtnText, { color: t.fg }]}>
                    USE {Math.min(90, pace.recommendedDays)} DAYS
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {subjectFilters.map((sub) => {
              const active = subjectFilter === sub;
              const label = sub === 'ALL' ? 'All' : sub === 'GA & J&K UT' ? 'GA & J&K' : sub;
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSubjectFilter(sub)}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${label}`}
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.filterPill,
                    {
                      borderColor: active ? accent : t.controlOutline,
                      backgroundColor: active ? accent : t.bg,
                    },
                  ]}
                >
                  <Text style={[styles.filterText, { color: active ? t.onFill : t.fg }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.listWrap, { borderTopColor: t.hairline }]}>
            {visibleTopics.length === 0 ? (
              <Text style={[styles.empty, { color: t.inkMuted }]}>
                No unfinished chapters left in this subject.
              </Text>
            ) : (
              visibleTopics.map((ct) => {
                const picked = selectedIds.includes(ct.id);
                const mins =
                  MINS_BY_ID.get(ct.id) ?? Math.max(20, Math.round(ct.est_hours * 60));
                return (
                  <Pressable
                    key={ct.id}
                    onPress={() => toggleTopic(ct.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: picked }}
                    accessibilityLabel={`${ct.title}, ${ct.subject}, ${mins} minutes`}
                    style={[
                      styles.topicRow,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: picked ? t.plane : t.bg,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: picked ? accent : t.controlOutline,
                          backgroundColor: picked ? accent : 'transparent',
                        },
                      ]}
                    >
                      {picked ? <Check size={14} color={t.onFill} strokeWidth={3} /> : null}
                    </View>
                    <View style={styles.topicMeta}>
                      <Text style={[styles.topicTitle, { color: t.fg }]}>{ct.title}</Text>
                      <Text style={[styles.topicSub, { color: t.inkMuted }]}>
                        {ct.subject} · ~{mins}m
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
          {profile?.activeBatchTopicIds && profile.activeBatchTopicIds.length > 0 ? (
            <Pressable
              onPress={handleClear}
              accessibilityRole="button"
              accessibilityLabel="Clear active custom plan"
              style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
            >
              <Text style={[styles.secondaryBtnText, { color: t.fg }]}>CLEAR</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={handleStart}
            disabled={selectedIds.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Start custom plan"
            style={[
              styles.primaryBtn,
              {
                backgroundColor: accent,
                opacity: selectedIds.length === 0 ? 0.4 : 1,
                flex: 1,
              },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
              START PLAN ({selectedIds.length})
            </Text>
          </Pressable>
        </View>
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
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleThick,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 24, gap: 12 },
  hint: { ...TYPE.meta },
  daysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: { fontFamily: FONTS.semibold, fontSize: 15 },
  daysInput: {
    width: 84,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  paceCard: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
    padding: 12,
    gap: 6,
  },
  paceHeadline: { fontFamily: FONTS.bold, fontSize: 14 },
  paceSub: { ...TYPE.meta },
  paceBtn: {
    alignSelf: 'flex-start',
    marginTop: 4,
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paceBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5 },
  filterRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  filterPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.semibold, fontSize: 12 },
  listWrap: { borderTopWidth: GRID.ruleHair },
  empty: { ...TYPE.body, paddingVertical: 20 },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderBottomWidth: GRID.ruleHair,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicMeta: { flex: 1, gap: 2 },
  topicTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  topicSub: { ...TYPE.meta },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: GRID.ruleThick,
  },
  secondaryBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.6 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
