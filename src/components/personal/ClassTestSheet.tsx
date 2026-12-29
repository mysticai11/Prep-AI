import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Check, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { addDays, diffDays } from '../../core/time/studyDate';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import {
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../../seeds/nursing/sem3CleanChapters';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

/**
 * Dead-simple Her Mode Class Test checklist backed by `exam_milestones`.
 * NEVER writes auto-spread cards onto Today or Plan.
 */
export function ClassTestSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);
  const deleteExamMilestone = useExamStore((s) => s.deleteExamMilestone);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const milestoneId = useModalHostStore((s) => s.classTestMilestoneId);

  const { todayIso } = useLiveCalendarDate();
  const activeMilestone = useMemo(
    () =>
      milestoneId
        ? examMilestones.find((m) => m.id === milestoneId && m.workspace_id === activeWorkspaceId) ?? null
        : null,
    [milestoneId, examMilestones, activeWorkspaceId],
  );

  const [title, setTitle] = useState('');
  const [testDate, setTestDate] = useState<string>(() => addDays(todayIso as StudyDate, 7));
  const [showCal, setShowCal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (visible && !activeMilestone) {
      setTitle('');
      setTestDate(addDays(todayIso as StudyDate, 7));
      setShowCal(false);
      setSelectedIds({});
    }
  }, [visible, activeMilestone, todayIso]);

  const chapterById = useMemo(
    () => new Map(SEM3_CLEAN_CHAPTERS.map((c) => [c.id, c])),
    [],
  );
  const topicDoneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) map.set(ct.id, ct.mastery_status === 'SOLID');
    return map;
  }, [canonicalTopics]);

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds],
  );

  const handleCreate = () => {
    const ids = Object.entries(selectedIds)
      .filter(([, on]) => on)
      .map(([id]) => id);
    if (ids.length === 0) return;
    triggerHaptic('success');
    createExamMilestone({
      semester: 3,
      title: title.trim() || 'Class Test',
      kind: 'CLASS_TEST',
      examDate: testDate,
      unitTopicIds: ids,
      dailyMins: 60,
    });
    onClose();
  };

  const handleDelete = () => {
    if (!activeMilestone) return;
    showKuonAlert(
      'Delete class test?',
      `Remove "${activeMilestone.title}"? Your Syllabus checkmarks stay saved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteExamMilestone(activeMilestone.id);
            onClose();
          },
        },
      ],
    );
  };

  // View mode data
  const viewData = useMemo(() => {
    if (!activeMilestone) return null;
    let ids: string[] = [];
    try {
      const parsed = JSON.parse(activeMilestone.unit_topic_ids_json);
      if (Array.isArray(parsed)) ids = parsed;
    } catch {
      ids = [];
    }
    const items = ids.map((id) => {
      const ch = chapterById.get(id);
      const ct = canonicalTopics.find((x) => x.id === id);
      return {
        id,
        title: ch?.title ?? ct?.title ?? id,
        subject: ch?.subjectShort ?? ct?.subject ?? '',
        done: Boolean(topicDoneById.get(id)),
      };
    });
    const done = items.filter((i) => i.done).length;
    const daysLeft = diffDays(todayIso as StudyDate, activeMilestone.exam_date as StudyDate);
    return { items, done, total: items.length, daysLeft };
  }, [activeMilestone, chapterById, canonicalTopics, topicDoneById, todayIso]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
            <Text style={[styles.title, { color: t.inkPrimary }]}>
              {activeMilestone ? activeMilestone.title : 'New Class Test'}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
              <X size={20} color={t.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          {activeMilestone && viewData ? (
            <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
              <View style={[styles.summaryCard, { backgroundColor: t.accentSoft, borderColor: t.borderHairline }]}>
                <Text style={[styles.summaryDays, { color: t.nowText }]}>
                  {viewData.daysLeft > 0
                    ? `${viewData.daysLeft} days left`
                    : viewData.daysLeft === 0
                      ? 'Today'
                      : 'Passed'}
                </Text>
                <Text style={[styles.summaryMeta, { color: t.inkPrimary }]}>
                  {viewData.done} / {viewData.total} chapters ready ·{' '}
                  {formatFriendlyDate(activeMilestone.exam_date)}
                </Text>
              </View>

              <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                {viewData.items.map((item, idx) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      triggerHaptic(item.done ? 'selection' : 'success');
                      toggleTopicLearned(item.id);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.done }}
                    style={[
                      styles.itemRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                      item.done && { backgroundColor: t.successSoft },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: item.done ? t.success : t.controlOutline,
                          backgroundColor: item.done ? t.success : 'transparent',
                        },
                      ]}
                    >
                      {item.done ? <Check size={13} color={t.onSuccess} strokeWidth={2.8} /> : null}
                    </View>
                    <View style={styles.itemText}>
                      <Text
                        style={[
                          styles.itemTitle,
                          {
                            color: item.done ? t.inkSecondary : t.inkPrimary,
                            textDecorationLine: item.done ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {item.title}
                      </Text>
                      {item.subject ? (
                        <Text style={[styles.itemMeta, { color: t.inkSecondary }]}>
                          {item.subject}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>

              <Pressable
                onPress={handleDelete}
                accessibilityRole="button"
                style={[styles.deleteBtn, { borderColor: t.borderHairline, backgroundColor: t.bgSurface }]}
              >
                <Trash2 size={16} color={t.nowText} strokeWidth={1.8} />
                <Text style={[styles.deleteText, { color: t.nowText }]}>Delete test</Text>
              </Pressable>
            </ScrollView>
          ) : (
            <>
              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={[styles.label, { color: t.inkSecondary }]}>Test title</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Pathology Internal"
                  placeholderTextColor={t.inkSecondary}
                  style={[
                    styles.input,
                    { color: t.inkPrimary, backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                  ]}
                />

                <Pressable
                  onPress={() => setShowCal((v) => !v)}
                  accessibilityRole="button"
                  style={[styles.dateRow, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}
                >
                  <Calendar size={17} color={t.nowText} strokeWidth={1.8} />
                  <Text style={[styles.dateLabel, { color: t.inkPrimary }]}>Test date</Text>
                  <Text style={[styles.dateValue, { color: t.nowText }]}>
                    {formatFriendlyDate(testDate)}
                  </Text>
                </Pressable>

                {showCal ? (
                  <SimpleCalendarPicker
                    selectedDate={testDate}
                    minDate={todayIso}
                    onSelectDate={(iso) => {
                      setTestDate(iso);
                      setShowCal(false);
                    }}
                  />
                ) : null}

                <Text style={[styles.label, { color: t.inkSecondary, marginTop: 8 }]}>
                  Select chapters ({selectedCount})
                </Text>

                {SEM3_EXAM_STAKES.map((stake) => {
                  const chapters = SEM3_CLEAN_CHAPTERS.filter(
                    (c) => c.subjectShort === stake.shortName,
                  );
                  return (
                    <View key={stake.shortName} style={styles.groupWrap}>
                      <View style={styles.groupHeader}>
                        <Text style={[styles.groupTitle, { color: t.inkPrimary }]}>
                          {stake.subjectName}
                        </Text>
                        <Text style={[styles.groupBadge, { color: t.nowText }]}>
                          {stake.stakePill}
                        </Text>
                      </View>
                      <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                        {chapters.map((ch, idx) => {
                          const checked = Boolean(selectedIds[ch.id]);
                          return (
                            <Pressable
                              key={ch.id}
                              onPress={() => {
                                triggerHaptic('selection');
                                setSelectedIds((p) => ({ ...p, [ch.id]: !p[ch.id] }));
                              }}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked }}
                              style={[
                                styles.itemRow,
                                idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                              ]}
                            >
                              <View
                                style={[
                                  styles.checkbox,
                                  {
                                    borderColor: checked ? t.nowFill : t.controlOutline,
                                    backgroundColor: checked ? t.nowFill : 'transparent',
                                  },
                                ]}
                              >
                                {checked ? <Check size={13} color={t.onFill} strokeWidth={2.8} /> : null}
                              </View>
                              <Text style={[styles.itemTitle, { color: t.inkPrimary }]}>
                                {ch.title}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>

              <View style={[styles.footer, { backgroundColor: t.bgPaper, borderTopColor: t.borderHairline }]}>
                <Pressable
                  onPress={handleCreate}
                  disabled={selectedCount === 0}
                  accessibilityRole="button"
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: selectedCount > 0 ? t.nowFill : t.bgSubtle },
                  ]}
                >
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: selectedCount > 0 ? t.onFill : t.inkSecondary },
                    ]}
                  >
                    {selectedCount > 0
                      ? `Save checklist (${selectedCount} chapters)`
                      : 'Select chapters'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </KeyboardAvoidingView>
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
    paddingHorizontal: GRID.outerMargin,
    minHeight: 56,
    borderBottomWidth: 1,
  },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.3 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  summaryCard: {
    padding: 16,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  summaryDays: { fontFamily: FONTS.bold, fontSize: 22, fontVariant: ['tabular-nums'] },
  summaryMeta: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  label: { fontFamily: FONTS.medium, fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 48,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 10,
  },
  dateLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  dateValue: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  groupWrap: { gap: 6 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupTitle: { fontFamily: FONTS.semibold, fontSize: 13 },
  groupBadge: { fontFamily: FONTS.semibold, fontSize: 11 },
  paperCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, gap: 1 },
  itemTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 12 },
  deleteBtn: {
    minHeight: 46,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  deleteText: { fontFamily: FONTS.medium, fontSize: 14 },
  footer: { paddingHorizontal: GRID.outerMargin, paddingVertical: 12, borderTopWidth: 1 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
