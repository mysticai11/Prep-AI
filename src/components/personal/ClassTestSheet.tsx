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
import {
  Calendar,
  CalendarPlus,
  Check,
  Pencil,
  Trash2,
  X,
} from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { addDays, diffDays } from '../../core/time/studyDate';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import {
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../../seeds/nursing/sem3CleanChapters';
import { isCleanOrAtomicTopicDone } from '../../seeds/nursing/nursingIdBridge';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

/**
 * Simple Her Mode Class Test checklist backed by `exam_milestones`.
 * NEVER writes auto-spread cards onto Today or Plan — she chooses if & when to tap + Plan.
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
  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const activeProfile = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm)
        : null,
    [activeWs],
  );
  const nursingSemester = activeProfile?.nursingSemester ?? 3;
  const isHer = Boolean(
    activeProfile &&
      (activeProfile.personalRole === 'her_nursing' ||
        isNursingWorkspaceProfile(activeProfile)),
  );
  const examMilestones = useExamStore((s) => s.examMilestones);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);
  const updateExamMilestone = useExamStore((s) => s.updateExamMilestone);
  const archiveExamMilestone = useExamStore((s) => s.archiveExamMilestone);
  const deleteExamMilestone = useExamStore((s) => s.deleteExamMilestone);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const addCardToDay = useWeeklyStore((s) => s.addCardToDay);
  const milestoneId = useModalHostStore((s) => s.classTestMilestoneId);

  const { todayIso } = useLiveCalendarDate();
  const activeMilestone = useMemo(
    () =>
      milestoneId
        ? examMilestones.find((m) => m.id === milestoneId && m.workspace_id === activeWorkspaceId) ?? null
        : null,
    [milestoneId, examMilestones, activeWorkspaceId],
  );

  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [title, setTitle] = useState('');
  const [testDate, setTestDate] = useState<string>(() => addDays(todayIso as StudyDate, 7));
  const [showCal, setShowCal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [planningItem, setPlanningItem] = useState<{
    id: string;
    title: string;
    subject: string;
    mins: number;
  } | null>(null);
  const [planPickCal, setPlanPickCal] = useState(false);

  useEffect(() => {
    if (!visible) {
      setIsEditingExisting(false);
      setPlanningItem(null);
      setPlanPickCal(false);
      return;
    }
    if (!activeMilestone) {
      setIsEditingExisting(false);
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
  const doneIdsSet = useMemo(() => {
    const s = new Set<string>();
    for (const ct of canonicalTopics) {
      if (ct.mastery_status === 'SOLID') s.add(ct.id);
    }
    return s;
  }, [canonicalTopics]);

  const topicDoneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) map.set(ct.id, ct.mastery_status === 'SOLID');
    for (const ch of SEM3_CLEAN_CHAPTERS) {
      if (isCleanOrAtomicTopicDone(ch.id, doneIdsSet)) map.set(ch.id, true);
    }
    return map;
  }, [canonicalTopics, doneIdsSet]);

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds],
  );

  const startEditExisting = () => {
    if (!activeMilestone) return;
    let ids: string[] = [];
    try {
      const parsed = JSON.parse(activeMilestone.unit_topic_ids_json);
      if (Array.isArray(parsed)) ids = parsed;
    } catch {
      ids = [];
    }
    const selMap: Record<string, boolean> = {};
    for (const id of ids) selMap[id] = true;
    setTitle(activeMilestone.title);
    setTestDate(activeMilestone.exam_date);
    setSelectedIds(selMap);
    setShowCal(false);
    setIsEditingExisting(true);
  };

  const handleSaveForm = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      showKuonAlert('Add a title', 'Give this class test a short name before saving.');
      return;
    }
    const ids = Object.entries(selectedIds)
      .filter(([, on]) => on)
      .map(([id]) => id);
    if (ids.length === 0) return;
    triggerHaptic('success');
    if (isEditingExisting && activeMilestone) {
      updateExamMilestone({
        id: activeMilestone.id,
        title: cleanTitle,
        examDate: testDate,
        unitTopicIds: ids,
      });
      setIsEditingExisting(false);
      return;
    }
    createExamMilestone({
      semester: nursingSemester,
      title: cleanTitle,
      kind: 'CLASS_TEST',
      examDate: testDate,
      unitTopicIds: ids,
      dailyMins: 60,
    });
    onClose();
  };

  const handleArchiveDone = () => {
    if (!activeMilestone) return;
    const isCompleted = activeMilestone.status !== 'ACTIVE';
    if (isCompleted) {
      triggerHaptic('selection');
      archiveExamMilestone(activeMilestone.id, false);
      onClose();
      return;
    }
    showKuonAlert(
      'Mark test done?',
      `Move "${activeMilestone.title}" to Done? Your Syllabus checkmarks stay saved.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark done',
          onPress: () => {
            triggerHaptic('success');
            archiveExamMilestone(activeMilestone.id, true);
            onClose();
          },
        },
      ],
    );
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

  const handleScheduleItem = (dateIso: string) => {
    if (!planningItem) return;
    addCardToDay(dateIso, {
      subject: planningItem.subject || 'General',
      title: planningItem.title,
      mins: planningItem.mins || 45,
      topicId: planningItem.id,
    });
    triggerHaptic('success');
    showToastWithUndo(
      dateIso === todayIso
        ? `Added to Today: ${planningItem.title}`
        : `Scheduled: ${planningItem.title}`,
    );
    setPlanningItem(null);
    setPlanPickCal(false);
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
        mins: ch?.defaultMins ?? 45,
        done: Boolean(topicDoneById.get(id)),
      };
    });
    const done = items.filter((i) => i.done).length;
    const daysLeft = diffDays(todayIso as StudyDate, activeMilestone.exam_date as StudyDate);
    return { items, done, total: items.length, daysLeft };
  }, [activeMilestone, chapterById, canonicalTopics, topicDoneById, todayIso]);

  const showForm = !activeMilestone || isEditingExisting;
  const roseIcon = t.isDark ? t.nowText : t.nowFill;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.nowFill }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>
                {(isEditingExisting
                  ? 'Edit Class Test'
                  : activeMilestone
                    ? activeMilestone.title
                    : 'New Class Test'
                ).toUpperCase()}
              </Text>
              {!showForm ? (
                <Text style={[styles.headerSub, { color: t.inkMuted }]}>
                  Tap a chapter to tick ready, or + Plan to schedule it
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                if (isEditingExisting) {
                  showKuonAlert('Discard edits?', 'Unsaved changes to this class test will be lost.', [
                    { text: 'Keep editing', style: 'cancel' },
                    { text: 'Discard', style: 'destructive', onPress: () => setIsEditingExisting(false) },
                  ]);
                } else {
                  onClose();
                }
              }}
              accessibilityRole="button"
              style={styles.closeBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={t.nowFill} height={8} rows={2} opacity={0.18} />

          {!showForm && activeMilestone && viewData ? (
            <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
              <View
                style={[
                  styles.summaryCard,
                  { backgroundColor: t.accentSoft, borderColor: t.borderHairline },
                ]}
              >
                <Text style={[styles.summaryDays, { color: t.nowText }]}>
                  {viewData.daysLeft > 0
                    ? `${viewData.daysLeft} ${viewData.daysLeft === 1 ? 'day' : 'days'} left`
                    : viewData.daysLeft === 0
                      ? 'Today'
                      : 'Passed'}
                </Text>
                <Text style={[styles.summaryMeta, { color: t.inkPrimary }]}>
                  {viewData.done} / {viewData.total} chapters ready ·{' '}
                  {formatFriendlyDate(activeMilestone.exam_date)}
                </Text>
              </View>

              {/* Inline + Plan picker for a chosen chapter */}
              {planningItem ? (
                <View
                  style={[
                    styles.planBox,
                    { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                  ]}
                >
                  <View style={styles.planBoxHead}>
                    <Text style={[styles.planBoxTitle, { color: t.inkPrimary }]}>
                      Schedule: {planningItem.title}
                    </Text>
                    <Pressable
                      onPress={() => {
                        setPlanningItem(null);
                        setPlanPickCal(false);
                      }}
                      accessibilityRole="button"
                    >
                      <X size={16} color={t.inkSecondary} />
                    </Pressable>
                  </View>
                  <View style={styles.planBtnRow}>
                    <Pressable
                      onPress={() => handleScheduleItem(todayIso)}
                      accessibilityRole="button"
                      style={[styles.planChoiceBtn, { backgroundColor: t.nowFill }]}
                    >
                      <Text style={[styles.planChoiceText, { color: t.onFill }]}>Today</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleScheduleItem(addDays(todayIso as StudyDate, 1))}
                      accessibilityRole="button"
                      style={[
                        styles.planChoiceBtn,
                        { backgroundColor: t.bgPaper, borderWidth: 1, borderColor: t.borderHairline },
                      ]}
                    >
                      <Text style={[styles.planChoiceText, { color: t.inkPrimary }]}>Tomorrow</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPlanPickCal((v) => !v)}
                      accessibilityRole="button"
                      style={[
                        styles.planChoiceBtn,
                        { backgroundColor: t.bgPaper, borderWidth: 1, borderColor: t.borderHairline },
                      ]}
                    >
                      <Text style={[styles.planChoiceText, { color: t.inkPrimary }]}>Pick date</Text>
                    </Pressable>
                  </View>
                  {planPickCal ? (
                    <SimpleCalendarPicker
                      selectedDate={todayIso}
                      minDate={todayIso}
                      accentColor={t.nowFill}
                      onSelectDate={(iso) => handleScheduleItem(iso)}
                    />
                  ) : null}
                </View>
              ) : null}

              <View
                style={[
                  styles.paperCard,
                  { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                ]}
              >
                {viewData.items.map((item, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.itemRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                      item.done && { backgroundColor: t.successSoft },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        triggerHaptic(item.done ? 'selection' : 'success');
                        toggleTopicLearned(item.id);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: item.done }}
                      style={styles.itemCheckTap}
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
                    {!item.done ? (
                      <Pressable
                        onPress={() => {
                          triggerHaptic('selection');
                          setPlanningItem({
                            id: item.id,
                            title: item.title,
                            subject: item.subject,
                            mins: item.mins,
                          });
                          setPlanPickCal(false);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Plan ${item.title}`}
                        style={[
                          styles.miniPlanBtn,
                          { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                        ]}
                      >
                        <CalendarPlus size={13} color={roseIcon} strokeWidth={2} />
                        <Text style={[styles.miniPlanText, { color: roseIcon }]}>Plan</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  onPress={startEditExisting}
                  accessibilityRole="button"
                  style={[
                    styles.secondaryActionBtn,
                    { borderColor: t.borderHairline, backgroundColor: t.bgSurface },
                  ]}
                >
                  <Pencil size={15} color={t.inkPrimary} strokeWidth={1.8} />
                  <Text style={[styles.secondaryActionText, { color: t.inkPrimary }]}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={handleArchiveDone}
                  accessibilityRole="button"
                  style={[styles.primaryDoneBtn, { backgroundColor: t.nowFill }]}
                >
                  <Check size={16} color={t.onFill} strokeWidth={2.4} />
                  <Text style={[styles.saveBtnText, { color: t.onFill }]}>
                    {activeMilestone.status !== 'ACTIVE' ? 'Reopen test' : 'Mark done'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleDelete}
                accessibilityRole="button"
                style={[
                  styles.deleteBtn,
                  { borderColor: t.borderHairline, backgroundColor: t.bgSurface },
                ]}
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
                <Text style={[styles.label, { color: t.inkSecondary }]}>Test name</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Pathology Internal"
                  placeholderTextColor={t.inkSecondary}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    {
                      color: t.inkPrimary,
                      backgroundColor: t.bgSurface,
                      borderColor: t.borderHairline,
                    },
                  ]}
                />

                <Pressable
                  onPress={() => setShowCal((v) => !v)}
                  accessibilityRole="button"
                  style={[
                    styles.dateRow,
                    { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                  ]}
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
                    minDate={isEditingExisting && testDate < todayIso ? testDate : todayIso}
                    accentColor={t.nowFill}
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
                      <View
                        style={[
                          styles.paperCard,
                          { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                        ]}
                      >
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
                                {checked ? (
                                  <Check size={13} color={t.onFill} strokeWidth={2.8} />
                                ) : null}
                              </View>
                              <View style={styles.itemText}>
                                <Text style={[styles.itemTitle, { color: t.inkPrimary }]}>
                                  {ch.title}
                                </Text>
                                <Text style={[styles.itemMeta, { color: t.inkSecondary }]}>
                                  {ch.unitLabel}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>

              <View
                style={[
                  styles.footer,
                  { backgroundColor: t.bgPaper, borderTopColor: t.borderHairline },
                ]}
              >
                <Pressable
                  onPress={handleSaveForm}
                  disabled={selectedCount === 0}
                  accessibilityRole="button"
                  style={[
                    styles.saveBtn,
                    { backgroundColor: selectedCount > 0 ? t.nowFill : t.bgSubtle },
                  ]}
                >
                  <Text
                    style={[
                      styles.saveBtnText,
                      { color: selectedCount > 0 ? t.onFill : t.inkSecondary },
                    ]}
                  >
                    {isEditingExisting ? 'Save changes' : 'Create Class Test'}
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
    minHeight: 58,
    borderBottomWidth: 2,
    gap: 10,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 26, letterSpacing: 0.5 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  summaryCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 16,
    gap: 4,
  },
  summaryDays: { fontFamily: FONTS.bold, fontSize: 22, fontVariant: ['tabular-nums'] },
  summaryMeta: { fontFamily: FONTS.medium, fontSize: 13 },
  planBox: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  planBoxHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planBoxTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 13 },
  planBtnRow: { flexDirection: 'row', gap: 8 },
  planChoiceBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planChoiceText: { fontFamily: FONTS.semibold, fontSize: 12 },
  label: { fontFamily: FONTS.semibold, fontSize: 12 },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  dateLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  dateValue: { fontFamily: FONTS.semibold, fontSize: 14, fontVariant: ['tabular-nums'] },
  groupWrap: { gap: 6 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  groupTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  groupBadge: { fontFamily: FONTS.semibold, fontSize: 11 },
  paperCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10,
  },
  itemCheckTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  miniPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  miniPlanText: { fontFamily: FONTS.semibold, fontSize: 11 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryActionText: { fontFamily: FONTS.semibold, fontSize: 14 },
  primaryDoneBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtn: {
    minHeight: 46,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteText: { fontFamily: FONTS.semibold, fontSize: 14 },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
