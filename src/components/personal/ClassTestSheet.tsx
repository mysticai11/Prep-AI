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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Calendar,
  CalendarPlus,
  Check,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { addDays, diffDays } from '../../core/time/studyDate';
import { MangaHandTick } from '../manga/MangaHandTick';
import { MangaFrame, MangaHalftoneBand } from '../manga/MangaPrimitives';
import { NursingUnitAccordionPicker } from './NursingUnitAccordionPicker';
import { buildHerSemesterCatalog } from '../../core/catalog/personalCatalog';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { buildClassTestWeeklyDays } from '../../core/weekly/classTestWeeklyEngine';
import { expandCleanOrAtomicIdsToAtomic, findIncAtomicSeedById, isCleanOrAtomicTopicDone } from '../../seeds/nursing/nursingIdBridge';
import { parseWorkspaceProfile } from '../../core/onboarding/onboardingGuard';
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
  const insets = useSafeAreaInsets();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const replaceWorkspaceCardsAfterResume = useWeeklyStore((s) => s.replaceWorkspaceCardsAfterResume);
  const setActiveClassTestMode = useExamStore((s) => s.setActiveClassTestMode);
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
  const [searchQuery, setSearchQuery] = useState('');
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
      setSearchQuery('');
    }
  }, [visible, activeMilestone, todayIso]);

  const herCatalog = useMemo(
    () => buildHerSemesterCatalog(nursingSemester, canonicalTopics),
    [nursingSemester, canonicalTopics],
  );

  const catalogItemById = useMemo(() => {
    const map = new Map<string, { id: string; title: string; subject: string; mins: number; note?: string }>();
    for (const course of herCatalog) {
      for (const unit of course.units) {
        for (const item of unit.items) {
          map.set(item.id, item);
        }
      }
    }
    return map;
  }, [herCatalog]);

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
    for (const id of catalogItemById.keys()) {
      if (isCleanOrAtomicTopicDone(id, doneIdsSet)) map.set(id, true);
    }
    return map;
  }, [canonicalTopics, catalogItemById, doneIdsSet]);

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
      const cat = catalogItemById.get(id);
      const inc = findIncAtomicSeedById(id);
      const ct = canonicalTopics.find((x) => x.id === id);
      return {
        id,
        title: cat?.title ?? inc?.title ?? ct?.title ?? id,
        subject: cat?.subject ?? inc?.subject ?? ct?.subject ?? '',
        note: cat?.note ?? inc?.unitHeaderLabel ?? ct?.pyq_frequency_label ?? '',
        mins: cat?.mins ?? 45,
        done: Boolean(topicDoneById.get(id)),
      };
    });
    const done = items.filter((i) => i.done).length;
    const daysLeft = diffDays(todayIso as StudyDate, activeMilestone.exam_date as StudyDate);
    return { items, done, total: items.length, daysLeft };
  }, [activeMilestone, catalogItemById, canonicalTopics, topicDoneById, todayIso]);

  const showForm = !activeMilestone || isEditingExisting;
  const roseIcon = t.isDark ? t.nowText : t.nowFill;

  const handleRequestClose = () => {
    if (isEditingExisting) {
      showKuonAlert('Discard edits?', 'Unsaved changes to this class test will be lost.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => setIsEditingExisting(false) },
      ]);
      return;
    }
    if (!activeMilestone && (title.trim().length > 0 || selectedCount > 0)) {
      showKuonAlert('Discard class test?', 'Your new class test draft has not been saved yet.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onClose },
      ]);
      return;
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleRequestClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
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
                  Tick updates Syllabus automatically · Tap Plan to schedule
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={handleRequestClose}
              accessibilityRole="button"
              accessibilityLabel="Close class test"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={t.nowFill} height={8} rows={2} opacity={0.18} />

          {!showForm && activeMilestone && viewData ? (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: Math.max(insets.bottom, 24) + 12 },
              ]}
            >
              <MangaFrame
                borderColor={t.nowFill}
                tickColor={t.nowFill}
                style={{ backgroundColor: t.accentSoft }}
              >
                <View style={styles.summaryCard}>
                  <Text style={[styles.summaryDays, { color: t.nowText }]}>
                    {viewData.daysLeft > 0
                      ? `D-${viewData.daysLeft}`
                      : viewData.daysLeft === 0
                        ? 'TODAY'
                        : 'PASSED'}
                  </Text>
                  <Text style={[styles.summaryMeta, { color: t.fg }]}>
                    {viewData.done} / {viewData.total} CHAPTERS READY ·{' '}
                    {formatFriendlyDate(activeMilestone.exam_date).toUpperCase()}
                  </Text>
                </View>
              </MangaFrame>

              <View
                style={[
                  styles.paperCard,
                  { backgroundColor: t.plane, borderColor: t.fg },
                ]}
              >
                {viewData.items.map((item, idx) => {
                  const isPlanningThis = planningItem?.id === item.id;
                  return (
                    <View
                      key={item.id}
                      style={[
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                        item.done && { backgroundColor: t.successSoft },
                      ]}
                    >
                      <View style={styles.itemRow}>
                        <MangaHandTick
                          checked={item.done}
                          tone="now"
                          size={24}
                          accessibilityLabel={`Toggle ${item.title}`}
                          onPress={() => {
                            triggerHaptic(item.done ? 'selection' : 'success');
                            toggleTopicLearned(item.id);
                          }}
                        />
                        <Pressable
                          onPress={() => {
                            triggerHaptic(item.done ? 'selection' : 'success');
                            toggleTopicLearned(item.id);
                          }}
                          style={styles.itemText}
                        >
                          <Text
                            style={[
                              styles.itemTitle,
                              {
                                color: item.done ? t.inkMuted : t.fg,
                                textDecorationLine: item.done ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {item.title}
                          </Text>
                          {item.subject ? (
                            <Text style={[styles.itemMeta, { color: t.inkMuted }]}>
                              {item.subject.toUpperCase()}
                            </Text>
                          ) : null}
                        </Pressable>
                        {!item.done ? (
                          <Pressable
                            onPress={() => {
                              triggerHaptic('selection');
                              if (isPlanningThis) {
                                setPlanningItem(null);
                                setPlanPickCal(false);
                              } else {
                                setPlanningItem({
                                  id: item.id,
                                  title: item.title,
                                  subject: item.subject,
                                  mins: item.mins,
                                });
                                setPlanPickCal(false);
                              }
                            }}
                            hitSlop={6}
                            accessibilityRole="button"
                            accessibilityLabel={`Plan ${item.title}`}
                            style={[
                              styles.miniPlanBtn,
                              {
                                borderColor: isPlanningThis ? t.nowFill : t.fg,
                                backgroundColor: isPlanningThis ? t.nowFill : t.bg,
                              },
                            ]}
                          >
                            <CalendarPlus
                              size={14}
                              color={isPlanningThis ? t.onFill : roseIcon}
                              strokeWidth={2}
                            />
                            <Text
                              style={[
                                styles.miniPlanText,
                                { color: isPlanningThis ? t.onFill : roseIcon },
                              ]}
                            >
                              {isPlanningThis ? 'HIDE' : 'PLAN'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>

                      {/* Inline scheduler directly under the tapped chapter row */}
                      {isPlanningThis ? (
                        <View
                          style={[
                            styles.inlinePlanBox,
                            { backgroundColor: t.bg, borderTopColor: t.nowFill },
                          ]}
                        >
                          <View style={styles.planBtnRow}>
                            <Pressable
                              onPress={() => handleScheduleItem(todayIso)}
                              accessibilityRole="button"
                              style={[styles.planChoiceBtn, { backgroundColor: t.nowFill }]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.onFill }]}>
                                TODAY
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleScheduleItem(addDays(todayIso as StudyDate, 1))}
                              accessibilityRole="button"
                              style={[
                                styles.planChoiceBtn,
                                { backgroundColor: t.plane, borderWidth: 1.5, borderColor: t.fg },
                              ]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.fg }]}>
                                TOMORROW
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setPlanPickCal((v) => !v)}
                              accessibilityRole="button"
                              style={[
                                styles.planChoiceBtn,
                                { backgroundColor: t.plane, borderWidth: 1.5, borderColor: t.fg },
                              ]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.fg }]}>
                                PICK DATE
                              </Text>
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
                    </View>
                  );
                })}
              </View>

              {activeMilestone.status === 'ACTIVE' && viewData.items.some((it) => !it.done) ? (
                <Pressable
                  onPress={() => {
                    const leftIds = viewData.items.filter((it) => !it.done).map((it) => it.id);
                    const atomicIds = expandCleanOrAtomicIdsToAtomic(leftIds);
                    const topicById = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
                    const items = atomicIds.map((id) => {
                      const ct = topicById.get(id);
                      return {
                        id,
                        title: ct?.title ?? id,
                        subject: ct?.subject ?? 'Class Test',
                        mins: Math.max(25, Math.min(90, Math.round((ct?.est_hours ?? 0.75) * 60))),
                      };
                    });
                    const res = buildClassTestWeeklyDays({
                      workspaceId: activeWorkspaceId,
                      milestoneId: activeMilestone.id,
                      title: activeMilestone.title,
                      testDateIso: activeMilestone.exam_date,
                      todayIso,
                      dailyTasks: 3,
                      items,
                      existingCardsByDate: cardsByDate,
                    });
                    replaceWorkspaceCardsAfterResume(res.days);
                    setActiveClassTestMode({
                      milestoneId: activeMilestone.id,
                      title: activeMilestone.title,
                      kind: 'CLASS_TEST',
                      testDate: activeMilestone.exam_date,
                      startedAtDate: todayIso,
                      pausedFromDayIndex: 0,
                      topicIds: atomicIds,
                    });
                    triggerHaptic('success');
                    showToastWithUndo(
                      `Focus mode started: ${res.cardCount} tasks across ${res.dayCount} days`,
                    );
                    onClose();
                  }}
                  accessibilityRole="button"
                  style={[styles.primaryDoneBtn, { backgroundColor: t.nowFill }]}
                >
                  <Text style={[styles.saveBtnText, { color: t.onFill }]}>
                    Start focus mode
                  </Text>
                </Pressable>
              ) : null}

              <View style={styles.actionRow}>
                <Pressable
                  onPress={startEditExisting}
                  accessibilityRole="button"
                  style={[
                    styles.secondaryActionBtn,
                    { borderColor: t.hairline, backgroundColor: t.plane },
                  ]}
                >
                  <Pencil size={15} color={t.fg} strokeWidth={1.9} />
                  <Text style={[styles.secondaryActionText, { color: t.fg }]}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={handleArchiveDone}
                  accessibilityRole="button"
                  style={[
                    styles.primaryDoneBtn,
                    {
                      backgroundColor: t.accentSoft,
                      borderColor: t.nowFill,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Check size={16} color={t.nowText} strokeWidth={2.3} />
                  <Text style={[styles.saveBtnText, { color: t.nowText }]}>
                    {activeMilestone.status !== 'ACTIVE' ? 'Reopen test' : 'Mark done'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleDelete}
                accessibilityRole="button"
                style={[
                  styles.deleteBtn,
                  { borderColor: t.nowFill, backgroundColor: t.plane },
                ]}
              >
                <Trash2 size={16} color={t.nowText} strokeWidth={2} />
                <Text style={[styles.deleteText, { color: t.nowText }]}>DELETE TEST</Text>
              </Pressable>
            </ScrollView>
          ) : (
            <>
              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={[styles.label, { color: t.inkMuted }]}>TEST NAME</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Pathology Internal"
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    {
                      color: t.fg,
                      backgroundColor: t.plane,
                      borderColor: t.fg,
                    },
                  ]}
                />

                <Pressable
                  onPress={() => setShowCal((v) => !v)}
                  accessibilityRole="button"
                  style={[
                    styles.dateRow,
                    { backgroundColor: t.plane, borderColor: t.fg },
                  ]}
                >
                  <Calendar size={17} color={t.nowText} strokeWidth={2} />
                  <Text style={[styles.dateLabel, { color: t.fg }]}>Test date</Text>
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

                <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>
                  SELECT UNITS OR SUBTOPICS ({selectedCount})
                </Text>

                <View
                  style={[
                    styles.dateRow,
                    { backgroundColor: t.plane, borderColor: t.fg },
                  ]}
                >
                  <Search size={16} color={t.inkMuted} strokeWidth={2} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search unit or subtopic..."
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="search"
                    style={{ flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: t.fg }}
                  />
                  {searchQuery ? (
                    <Pressable onPress={() => setSearchQuery('')} hitSlop={12} accessibilityRole="button">
                      <X size={16} color={t.fg} strokeWidth={2} />
                    </Pressable>
                  ) : null}
                </View>

                <NursingUnitAccordionPicker
                  catalog={herCatalog}
                  doneById={topicDoneById}
                  selectedIds={selectedIds}
                  searchQuery={searchQuery}
                  accentFill={t.nowFill}
                  accentText={t.nowText}
                  onToggleTopic={(id) =>
                    setSelectedIds((p) => ({ ...p, [id]: !p[id] }))
                  }
                  onToggleUnit={(ids, selectAll) =>
                    setSelectedIds((p) => {
                      const next = { ...p };
                      for (const id of ids) next[id] = selectAll;
                      return next;
                    })
                  }
                />
              </ScrollView>

              <View
                style={[
                  styles.footer,
                  {
                    backgroundColor: t.bg,
                    borderTopColor: t.fg,
                    paddingBottom: Math.max(insets.bottom, 12),
                  },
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
                      { color: selectedCount > 0 ? t.onFill : t.inkMuted },
                    ]}
                  >
                    {selectedCount === 0
                      ? 'SELECT UNITS TO INCLUDE'
                      : isEditingExisting
                        ? 'SAVE CHANGES'
                        : 'CREATE CLASS TEST'}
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
    borderBottomWidth: 1,
    gap: 10,
  },
  title: { fontFamily: FONTS.bold, fontSize: 21 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  closeBtn: { width: 42, minHeight: 42, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  summaryCard: {
    padding: 16,
    gap: 2,
  },
  summaryDays: { fontFamily: FONTS.bold, fontSize: 28, lineHeight: 32, fontVariant: ['tabular-nums'] },
  summaryMeta: { fontFamily: FONTS.medium, fontSize: 13 },
  inlinePlanBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  planBtnRow: { flexDirection: 'row', gap: 6 },
  planChoiceBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planChoiceText: { fontFamily: FONTS.semibold, fontSize: 12 },
  label: { fontFamily: FONTS.semibold, fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  dateLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  dateValue: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  paperCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
    paddingVertical: 6,
    minHeight: 54,
    gap: 6,
  },
  itemText: { flex: 1, gap: 2, paddingVertical: 6 },
  itemTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 12 },
  miniPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  miniPlanText: { fontFamily: FONTS.semibold, fontSize: 12 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryActionText: { fontFamily: FONTS.medium, fontSize: 15 },
  primaryDoneBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  deleteBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteText: { fontFamily: FONTS.medium, fontSize: 15 },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
