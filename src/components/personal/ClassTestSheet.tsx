import React, { useEffect, useMemo, useState } from 'react';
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
import { Calendar, Check, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { parseWorkspaceProfile } from '../../core/onboarding/onboardingGuard';
import { evaluatePlanPace } from '../../core/planner/personalPlanner';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import type { StudyDate } from '../../types/schema';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Her mode Class Test / Pre-Sem / Internal sheet:
 * - When inactive: pick chapters + test date (or custom days), live pace advisor, pause main plan.
 * - When active: show X/Y done, Finish & Resume Main Plan, or Cancel Test.
 */
export function ClassTestSheet({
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
  const startNursingClassTestMode = useExamStore((s) => s.startNursingClassTestMode);
  const finishNursingClassTestMode = useExamStore((s) => s.finishNursingClassTestMode);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const todayIso = useMemo(() => getLogicalStudyDate(Date.now()), []);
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
  const activeMode = profile?.activeClassTestMode ?? null;

  const semTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => linked.has(ct.id) && ct.skipped === 0);
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const [title, setTitle] = useState('Class Test');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [testDate, setTestDate] = useState<string>(() => addDays(todayIso as StudyDate, 7));
  const [daysInput, setDaysInput] = useState('7');
  const [showCal, setShowCal] = useState(false);
  const [convertDoneToRev, setConvertDoneToRev] = useState(true);

  useEffect(() => {
    if (!visible) return;
    setTitle('Class Test');
    setSelectedIds([]);
    const defaultDate = addDays(todayIso as StudyDate, 7);
    setTestDate(defaultDate);
    setDaysInput('7');
    setShowCal(false);
    setConvertDoneToRev(true);
  }, [visible, todayIso]);

  const totalDays = useMemo(
    () => Math.max(1, diffDays(todayIso as StudyDate, testDate as StudyDate)),
    [todayIso, testDate],
  );

  const totalMins = useMemo(() => {
    const byId = new Map(semTopics.map((ct) => [ct.id, ct]));
    return selectedIds.reduce((sum, id) => {
      const ct = byId.get(id);
      return sum + (ct ? Math.max(20, Math.round(ct.est_hours * 60)) : 45);
    }, 0);
  }, [selectedIds, semTopics]);

  const pace = useMemo(
    () =>
      evaluatePlanPace({
        role: 'her_nursing',
        topicCount: selectedIds.length,
        totalRecommendedMins: totalMins,
        targetDays: totalDays,
        studyDaysPerWeek: 7,
      }),
    [selectedIds.length, totalMins, totalDays],
  );

  const activeProgress = useMemo(() => {
    if (!activeMode) return { done: 0, total: 0 };
    const byId = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
    let done = 0;
    for (const id of activeMode.topicIds) {
      if (byId.get(id)?.mastery_status === 'SOLID') done += 1;
    }
    return { done, total: activeMode.topicIds.length };
  }, [activeMode, canonicalTopics]);

  const toggleTopic = (id: string) => {
    void Haptics.selectionAsync();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleDaysChange = (raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '');
    setDaysInput(clean);
    const n = parseInt(clean, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 120) {
      setTestDate(addDays(todayIso as StudyDate, n));
    }
  };

  const handleStart = () => {
    if (selectedIds.length === 0) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    startNursingClassTestMode({
      milestoneId: `ct_${Date.now()}`,
      title: title.trim() || 'Class Test',
      kind: 'CLASS_TEST',
      testDate,
      topicIds: selectedIds,
      dailyMinutes: 180,
    });
    onClose();
  };

  const handleFinish = (cancelNoShift: boolean) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    finishNursingClassTestMode({
      convertDoneToRevision: cancelNoShift ? false : convertDoneToRev,
      cancelNoShift,
    });
    if (!cancelNoShift) {
      triggerSakuga({
        kind: 'DAY_CLEARED',
        nonce: Date.now(),
        dayNumber: 1,
        variant: 'SAKURA',
        label: 'CLASS TEST DONE',
      });
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <Text style={[styles.title, { color: t.fg }]}>
            {activeMode ? 'ACTIVE CLASS TEST' : 'CLASS TEST MODE'}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close class test sheet"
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
          {activeMode ? (
            <View style={styles.activeWrap}>
              <View style={[styles.activeCard, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
                <Text style={[styles.activeTag, { color: t.nowText }]}>MAIN PLAN ON HOLD</Text>
                <Text style={[styles.activeTitle, { color: t.fg }]}>{activeMode.title}</Text>
                <Text style={[styles.activeMeta, { color: t.inkMuted }]}>
                  Test date: {formatFriendlyDate(activeMode.testDate)} · {activeProgress.done} / {activeProgress.total} topics done
                </Text>
              </View>

              <Pressable
                onPress={() => setConvertDoneToRev((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: convertDoneToRev }}
                accessibilityLabel="Keep completed test topics as 20 minute revision"
                style={[styles.toggleRow, { borderColor: t.hairline, backgroundColor: t.plane }]}
              >
                <View
                  style={[
                    styles.checkBox,
                    {
                      borderColor: convertDoneToRev ? t.nowFill : t.controlOutline,
                      backgroundColor: convertDoneToRev ? t.nowFill : 'transparent',
                    },
                  ]}
                >
                  {convertDoneToRev ? <Check size={14} color={t.onFill} strokeWidth={3} /> : null}
                </View>
                <Text style={[styles.toggleLabel, { color: t.fg }]}>
                  Keep finished test topics in main plan as 20 min revision
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleFinish(false)}
                accessibilityRole="button"
                accessibilityLabel="Finish test and resume main plan"
                style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>
                  FINISH &amp; RESUME MAIN PLAN
                </Text>
              </Pressable>

              <Pressable
                onPress={() => handleFinish(true)}
                accessibilityRole="button"
                accessibilityLabel="Cancel test without shifting main plan"
                style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
              >
                <Text style={[styles.secondaryText, { color: t.fg }]}>CANCEL TEST</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={[styles.hint, { color: t.inkMuted }]}>
                Your main semester plan pauses while Class Test Mode is active. Every topic you tick also counts toward your main syllabus.
              </Text>

              <View style={styles.field}>
                <Text style={[styles.label, { color: t.fg }]}>Test name</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Pharmacology Unit 2 Test"
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="next"
                  accessibilityLabel="Class test name"
                  style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
                />
              </View>

              <View style={styles.dateRow}>
                <View style={styles.daysCol}>
                  <Text style={[styles.label, { color: t.fg }]}>Days</Text>
                  <TextInput
                    value={daysInput}
                    onChangeText={handleDaysChange}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    maxLength={3}
                    accessibilityLabel="Days until class test"
                    style={[styles.daysInput, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
                  />
                </View>

                <View style={styles.calCol}>
                  <Text style={[styles.label, { color: t.fg }]}>Test date</Text>
                  <Pressable
                    onPress={() => setShowCal((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Pick test date"
                    style={[styles.dateBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
                  >
                    <Calendar size={14} color={t.nowText} />
                    <Text style={[styles.dateBtnText, { color: t.fg }]}>
                      {formatFriendlyDate(testDate)}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {showCal ? (
                <SimpleCalendarPicker
                  selectedDate={testDate}
                  minDate={todayIso}
                  onSelectDate={(iso) => {
                    setTestDate(iso);
                    const d = Math.max(1, diffDays(todayIso as StudyDate, iso as StudyDate));
                    setDaysInput(String(d));
                    setShowCal(false);
                  }}
                />
              ) : null}

              {selectedIds.length > 0 ? (
                <View
                  style={[
                    styles.paceBox,
                    {
                      borderColor: pace.status === 'OVERLOADED' ? t.nowFill : t.controlOutline,
                      backgroundColor: t.plane,
                    },
                  ]}
                >
                  <Text style={[styles.paceHead, { color: t.fg }]}>
                    {pace.headline} · {selectedIds.length} topics · {totalDays}d
                  </Text>
                  <Text style={[styles.paceSub, { color: t.inkMuted }]}>{pace.suggestion}</Text>
                </View>
              ) : null}

              <Text style={[styles.label, { color: t.fg, marginTop: 6 }]}>
                Pick chapters / topics ({selectedIds.length} selected)
              </Text>
              <View style={[styles.listWrap, { borderTopColor: t.hairline }]}>
                {semTopics.map((ct) => {
                  const picked = selectedIds.includes(ct.id);
                  return (
                    <Pressable
                      key={ct.id}
                      onPress={() => toggleTopic(ct.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: picked }}
                      accessibilityLabel={`${ct.title}, ${ct.subject}`}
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
                            borderColor: picked ? t.nowFill : t.controlOutline,
                            backgroundColor: picked ? t.nowFill : 'transparent',
                          },
                        ]}
                      >
                        {picked ? <Check size={14} color={t.onFill} strokeWidth={3} /> : null}
                      </View>
                      <View style={styles.topicMeta}>
                        <Text style={[styles.topicTitle, { color: t.fg }]}>{ct.title}</Text>
                        <Text style={[styles.topicSub, { color: t.inkMuted }]}>{ct.subject}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        {!activeMode ? (
          <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
            <Pressable
              onPress={handleStart}
              disabled={selectedIds.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Start class test mode"
              style={[
                styles.primaryBtn,
                { backgroundColor: t.nowFill, opacity: selectedIds.length === 0 ? 0.45 : 1 },
              ]}
            >
              <Text style={[styles.primaryText, { color: t.onFill }]}>
                START CLASS TEST ({selectedIds.length})
              </Text>
            </Pressable>
          </View>
        ) : null}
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
  title: { fontFamily: FONTS.condensed, fontSize: 21, letterSpacing: 0.5 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 24, gap: 12 },
  hint: { ...TYPE.meta },
  field: { gap: 6 },
  label: { ...TYPE.label, fontSize: 12 },
  input: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  dateRow: { flexDirection: 'row', gap: 10 },
  daysCol: { width: 92, gap: 6 },
  calCol: { flex: 1, gap: 6 },
  daysInput: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  dateBtn: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  dateBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  paceBox: { borderWidth: GRID.ruleThick, padding: 12, gap: 4 },
  paceHead: { fontFamily: FONTS.bold, fontSize: 14 },
  paceSub: { ...TYPE.meta },
  listWrap: { borderTopWidth: GRID.ruleHair },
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
  activeWrap: { gap: 14 },
  activeCard: { borderWidth: GRID.ruleThick, padding: 16, gap: 6 },
  activeTag: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1.1 },
  activeTitle: { fontFamily: FONTS.condensed, fontSize: 24 },
  activeMeta: { ...TYPE.meta },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: GRID.ruleHair,
    minHeight: 52,
  },
  toggleLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  footer: { padding: 16, borderTopWidth: GRID.ruleThick },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
  secondaryBtn: {
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
