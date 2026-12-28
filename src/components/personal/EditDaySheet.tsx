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
import { Calendar, Minus, Plus, RotateCcw, Trash2, X } from 'lucide-react-native';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type ManualDayItem,
} from '../../core/onboarding/onboardingGuard';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { triggerHaptic } from '../../core/native/haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Full manual day override editor opened from any day row on Plan.
 * Manual edits are saved verbatim and never overwritten by the auto planner.
 */
export function EditDaySheet({
  visible,
  dateIso,
  initialItems,
  isManualOverride,
  onClose,
}: {
  visible: boolean;
  dateIso: string;
  initialItems: ManualDayItem[];
  isManualOverride: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const setManualDayOverride = useExamStore((s) => s.setManualDayOverride);
  const clearManualDayOverride = useExamStore((s) => s.clearManualDayOverride);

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

  const [items, setItems] = useState<ManualDayItem[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [customMins, setCustomMins] = useState('45');
  const [showPicker, setShowPicker] = useState(false);
  const [movingItemId, setMovingItemId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!visible) return;
    setItems(initialItems.map((it) => ({ ...it })));
    setCustomTitle('');
    setCustomMins('45');
    setShowPicker(false);
    setMovingItemId(null);
    setSearch('');
  }, [visible, dateIso, initialItems]);

  const linkedTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const q = search.trim().toLowerCase();
    return canonicalTopics.filter((ct) => {
      if (!linked.has(ct.id) || ct.skipped !== 0) return false;
      if (!q) return true;
      return ct.title.toLowerCase().includes(q) || ct.subject.toLowerCase().includes(q);
    });
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId, search]);

  const adjustMins = (id: string, delta: number) => {
    triggerHaptic('selection');
    setItems((prev) =>
      prev.map((it) =>
        it.id === id
          ? { ...it, plannedMins: Math.max(10, Math.min(240, it.plannedMins + delta)) }
          : it,
      ),
    );
  };

  const removeItem = (id: string) => {
    triggerHaptic('light');
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const addCustom = () => {
    const clean = customTitle.trim();
    if (!clean) return;
    triggerHaptic('selection');
    const mins = Math.max(10, Math.min(240, parseInt(customMins, 10) || 45));
    setItems((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        subject: 'Custom',
        plannedMins: mins,
        done: false,
      },
    ]);
    setCustomTitle('');
    setCustomMins('45');
  };

  const addSyllabusTopic = (topicId: string, title: string, subject: string, estHours: number) => {
    triggerHaptic('selection');
    setItems((prev) => [
      ...prev,
      {
        id: `m_${topicId}_${Date.now()}`,
        topicId,
        title,
        subject,
        plannedMins: Math.max(20, Math.min(180, Math.round(estHours * 60))),
        done: false,
      },
    ]);
    setShowPicker(false);
    setSearch('');
  };

  const moveItemToDate = (itemId: string, targetDate: string) => {
    if (targetDate === dateIso) {
      setMovingItemId(null);
      return;
    }
    const moving = items.find((it) => it.id === itemId);
    if (!moving) return;
    triggerHaptic('success');
    const existingTarget = profile?.manualDayOverrides?.[targetDate] ?? [];
    setManualDayOverride({
      dateIso: targetDate,
      items: [...existingTarget, { ...moving, id: `mv_${Date.now()}` }],
    });
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    setMovingItemId(null);
  };

  const handleSave = () => {
    triggerHaptic('success');
    setManualDayOverride({ dateIso, items });
    onClose();
  };

  const handleReset = () => {
    triggerHaptic('light');
    clearManualDayOverride(dateIso);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.headerText}>
            <Text style={[styles.kicker, { color: t.inkMuted }]}>EDIT DAY</Text>
            <Text style={[styles.title, { color: t.fg }]}>
              {formatCalendarDayLabel(dateIso).toUpperCase()}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close edit day"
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
            Saved changes lock this day so the auto planner never overwrites it.
          </Text>

          <View style={[styles.listWrap, { borderTopColor: t.hairline }]}>
            {items.length === 0 ? (
              <Text style={[styles.empty, { color: t.inkMuted }]}>
                No items — this day will be a rest day.
              </Text>
            ) : (
              items.map((it) => (
                <View key={it.id} style={[styles.itemWrap, { borderBottomColor: t.hairline }]}>
                  <View style={styles.itemTop}>
                    <View style={styles.itemMeta}>
                      <Text style={[styles.itemTitle, { color: t.fg }]}>{it.title}</Text>
                      <Text style={[styles.itemSub, { color: t.inkMuted }]}>
                        {it.subject} · {it.plannedMins}m
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => removeItem(it.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${it.title}`}
                      style={styles.iconBtn}
                    >
                      <Trash2 size={18} color={t.inkMuted} />
                    </Pressable>
                  </View>

                  <View style={styles.itemControls}>
                    <Pressable
                      onPress={() => adjustMins(it.id, -15)}
                      accessibilityRole="button"
                      accessibilityLabel="Minus 15 minutes"
                      style={[styles.ctrlBtn, { borderColor: t.controlOutline }]}
                    >
                      <Minus size={14} color={t.fg} />
                      <Text style={[styles.ctrlText, { color: t.fg }]}>15m</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => adjustMins(it.id, 15)}
                      accessibilityRole="button"
                      accessibilityLabel="Plus 15 minutes"
                      style={[styles.ctrlBtn, { borderColor: t.controlOutline }]}
                    >
                      <Plus size={14} color={t.fg} />
                      <Text style={[styles.ctrlText, { color: t.fg }]}>15m</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setMovingItemId(movingItemId === it.id ? null : it.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${it.title} to another date`}
                      style={[styles.ctrlBtn, { borderColor: accent }]}
                    >
                      <Calendar size={14} color={t.fg} />
                      <Text style={[styles.ctrlText, { color: t.fg }]}>Move</Text>
                    </Pressable>
                  </View>

                  {movingItemId === it.id ? (
                    <View style={styles.calWrap}>
                      <SimpleCalendarPicker
                        selectedDate={dateIso}
                        minDate={dateIso}
                        onSelectDate={(target) => moveItemToDate(it.id, target)}
                      />
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>

          {/* Add custom task */}
          <View style={[styles.addBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.label, { color: t.fg }]}>ADD CUSTOM TASK</Text>
            <TextInput
              value={customTitle}
              onChangeText={setCustomTitle}
              placeholder="e.g. Solve 2024 PYQ Paper"
              placeholderTextColor={t.inkMuted}
              returnKeyType="next"
              accessibilityLabel="Custom task title"
              style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
            />
            <View style={styles.addRow}>
              <TextInput
                value={customMins}
                onChangeText={(txt) => setCustomMins(txt.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                returnKeyType="done"
                maxLength={3}
                accessibilityLabel="Custom task minutes"
                style={[styles.minsInput, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
              />
              <Text style={[styles.hint, { color: t.inkMuted }]}>min</Text>
              <Pressable
                onPress={addCustom}
                accessibilityRole="button"
                accessibilityLabel="Add custom task"
                style={[styles.addBtn, { backgroundColor: accent, flex: 1 }]}
              >
                <Text style={[styles.addBtnText, { color: t.onFill }]}>ADD TASK</Text>
              </Pressable>
            </View>
          </View>

          {/* Add syllabus topic */}
          <Pressable
            onPress={() => setShowPicker((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Add topic from syllabus"
            style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
          >
            <Plus size={16} color={t.fg} />
            <Text style={[styles.secondaryText, { color: t.fg }]}>
              {showPicker ? 'HIDE SYLLABUS TOPICS' : 'ADD FROM SYLLABUS'}
            </Text>
          </Pressable>

          {showPicker ? (
            <View style={[styles.pickerWrap, { borderColor: t.hairline, backgroundColor: t.plane }]}>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search syllabus..."
                placeholderTextColor={t.inkMuted}
                returnKeyType="search"
                accessibilityLabel="Search syllabus topics"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
              />
              {linkedTopics.slice(0, 30).map((ct) => (
                <Pressable
                  key={ct.id}
                  onPress={() => addSyllabusTopic(ct.id, ct.title, ct.subject, ct.est_hours)}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${ct.title}`}
                  style={[styles.pickRow, { borderTopColor: t.hairline }]}
                >
                  <Text style={[styles.itemTitle, { color: t.fg }]}>{ct.title}</Text>
                  <Text style={[styles.itemSub, { color: t.inkMuted }]}>{ct.subject}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {isManualOverride ? (
            <Pressable
              onPress={handleReset}
              accessibilityRole="button"
              accessibilityLabel="Reset day to auto plan"
              style={[styles.secondaryBtn, { borderColor: t.hairline }]}
            >
              <RotateCcw size={15} color={t.inkMuted} />
              <Text style={[styles.secondaryText, { color: t.inkMuted }]}>
                RESET TO AUTO PLAN ({formatFriendlyDate(dateIso)})
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="Save manual day plan"
            style={[styles.primaryBtn, { backgroundColor: accent }]}
          >
            <Text style={[styles.primaryText, { color: t.onFill }]}>SAVE DAY</Text>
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
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleThick,
  },
  headerText: { flex: 1, gap: 1 },
  kicker: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 1 },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.5 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 24, gap: 12 },
  hint: { ...TYPE.meta },
  label: { ...TYPE.label, fontSize: 11, letterSpacing: 0.8 },
  listWrap: { borderTopWidth: GRID.ruleHair },
  empty: { ...TYPE.meta, paddingVertical: 16 },
  itemWrap: { borderBottomWidth: GRID.ruleHair, paddingVertical: 10, gap: 8 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemMeta: { flex: 1, gap: 2 },
  itemTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  itemSub: { fontFamily: FONTS.regular, fontSize: 12 },
  iconBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  itemControls: { flexDirection: 'row', gap: 8 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  ctrlText: { fontFamily: FONTS.semibold, fontSize: 12 },
  calWrap: { marginTop: 6 },
  addBox: { borderWidth: GRID.ruleHair, padding: 12, gap: 8 },
  input: {
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  minsInput: {
    width: 68,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  addBtn: {
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  pickerWrap: { borderWidth: GRID.ruleHair, padding: 10, gap: 8 },
  pickRow: { borderTopWidth: GRID.ruleHair, paddingVertical: 10, gap: 2 },
  footer: { padding: 16, borderTopWidth: GRID.ruleThick },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
