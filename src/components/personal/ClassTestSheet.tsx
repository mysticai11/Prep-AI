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
import { Calendar, CalendarPlus, Pencil, Trash2, X } from 'lucide-react-native';
import {
  BoundBookShell,
  BoundSectionRule,
  CelInkSlashText,
} from '../book/BoundBookPrimitives';
import {
  BoundBookTopicPicker,
  type BoundPickerItem,
  type BoundPickerTab,
} from '../book/BoundBookTopicPicker';
import { MangaHandTick } from '../manga/MangaHandTick';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { buildHerSemesterCatalog } from '../../core/catalog/personalCatalog';
import { triggerHaptic } from '../../core/native/haptics';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { addDays, diffDays } from '../../core/time/studyDate';
import { buildClassTestWeeklyDays } from '../../core/weekly/classTestWeeklyEngine';
import {
  expandCleanOrAtomicIdsToAtomic,
  findIncAtomicSeedById,
  isCleanOrAtomicTopicDone,
} from '../../seeds/nursing/nursingIdBridge';
import { parseWorkspaceProfile } from '../../core/onboarding/onboardingGuard';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const HER_TAB_COLORS = ['#ECD074', '#EB97B2', '#8FC2DE', '#A3CFA9', '#C7B0E5'] as const;

/**
 * From-scratch Bound Rose Exam Docket for Her Mode Class Tests.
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
  const replaceWorkspaceCardsAfterResume = useWeeklyStore(
    (s) => s.replaceWorkspaceCardsAfterResume,
  );
  const setActiveClassTestMode = useExamStore((s) => s.setActiveClassTestMode);
  const examMilestones = useExamStore((s) => s.examMilestones);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);
  const updateExamMilestone = useExamStore((s) => s.updateExamMilestone);
  const archiveExamMilestone = useExamStore((s) => s.archiveExamMilestone);
  const deleteExamMilestone = useExamStore((s) => s.deleteExamMilestone);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const addCardToDay = useWeeklyStore((s) => s.addCardToDay);
  const milestoneId = useModalHostStore((s) => s.classTestMilestoneId);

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
  const { todayIso } = useLiveCalendarDate();

  const activeMilestone = useMemo(
    () =>
      milestoneId
        ? examMilestones.find(
            (m) => m.id === milestoneId && m.workspace_id === activeWorkspaceId,
          ) ?? null
        : null,
    [milestoneId, examMilestones, activeWorkspaceId],
  );

  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [title, setTitle] = useState('');
  const [testDate, setTestDate] = useState<string>(() => addDays(todayIso as StudyDate, 7));
  const [showCal, setShowCal] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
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
    const map = new Map<
      string,
      { id: string; title: string; subject: string; mins: number; note?: string }
    >();
    for (const course of herCatalog) {
      for (const unit of course.units) {
        for (const item of unit.items) map.set(item.id, item);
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

  const { pickerItems, pickerTabs } = useMemo((): {
    pickerItems: BoundPickerItem[];
    pickerTabs: BoundPickerTab[];
  } => {
    const tabs: BoundPickerTab[] = herCatalog.map((c, idx) => ({
      key: c.courseCode,
      code: c.subjectShort.slice(0, 4).toUpperCase(),
      color: HER_TAB_COLORS[idx % HER_TAB_COLORS.length],
    }));
    const items: BoundPickerItem[] = [];
    for (const course of herCatalog) {
      for (const unit of course.units) {
        for (const it of unit.items) {
          items.push({
            id: it.id,
            title: it.title,
            subject: it.subject,
            tabKey: course.courseCode,
            sectionLabel: `Unit ${unit.unitNumber}`,
            done: isCleanOrAtomicTopicDone(it.id, doneIdsSet),
            meta: `Unit ${unit.unitNumber}`,
          });
        }
      }
    }
    return { pickerItems: items, pickerTabs: tabs };
  }, [herCatalog, doneIdsSet]);

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds],
  );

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
        mins: cat?.mins ?? 45,
        done: isCleanOrAtomicTopicDone(id, doneIdsSet),
      };
    });
    const done = items.filter((i) => i.done).length;
    const daysLeft = diffDays(todayIso as StudyDate, activeMilestone.exam_date as StudyDate);
    return { items, done, total: items.length, daysLeft };
  }, [activeMilestone, catalogItemById, canonicalTopics, doneIdsSet, todayIso]);

  const showForm = !activeMilestone || isEditingExisting;
  const roseColor = t.isDark ? t.nowText : t.nowFill;

  const startEditExisting = () => {
    if (!activeMilestone) return;
    let ids: string[] = [];
    try {
      const parsed = JSON.parse(activeMilestone.unit_topic_ids_json);
      if (Array.isArray(parsed)) ids = parsed;
    } catch {
      ids = [];
    }
    const map: Record<string, boolean> = {};
    for (const id of ids) map[id] = true;
    setTitle(activeMilestone.title);
    setTestDate(activeMilestone.exam_date);
    setSelectedIds(map);
    setShowCal(false);
    setIsEditingExisting(true);
  };

  const handleSaveForm = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setInlineError('Enter a short test name before saving.');
      return;
    }
    const ids = Object.entries(selectedIds)
      .filter(([, on]) => on)
      .map(([id]) => id);
    if (ids.length === 0) {
      setInlineError('Select at least one chapter or unit.');
      return;
    }
    setInlineError(null);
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

  const handleStartFocus = () => {
    if (!activeMilestone || !viewData) return;
    const rawLeft = viewData.items.filter((it) => !it.done).map((it) => it.id);
    const targetIds = rawLeft.length > 0 ? rawLeft : viewData.items.map((it) => it.id);
    if (targetIds.length === 0) return;
    const atomicIds = expandCleanOrAtomicIdsToAtomic(targetIds);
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
    showToastWithUndo(`Focus started: ${res.cardCount} tasks across ${res.dayCount} days`);
    onClose();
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
      dateIso === todayIso ? `Added to Today: ${planningItem.title}` : `Scheduled: ${planningItem.title}`,
    );
    setPlanningItem(null);
    setPlanPickCal(false);
  };

  const handleRequestClose = () => {
    if (isEditingExisting) {
      setIsEditingExisting(false);
      return;
    }
    if (!activeMilestone && (title.trim().length > 0 || selectedCount > 0)) {
      showKuonAlert('Discard class test?', 'Your unsaved class test will be lost.', [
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
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Rose Docket Header */}
            <View style={[styles.header, { borderBottomColor: t.nowFill }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>
                  {isEditingExisting
                    ? 'Edit class test'
                    : activeMilestone
                      ? activeMilestone.title
                      : 'New class test'}
                </Text>
                {!showForm ? (
                  <Text style={[styles.headerSub, { color: t.inkMuted }]}>
                    Tick updates Syllabus automatically
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={handleRequestClose}
                accessibilityRole="button"
                accessibilityLabel="Close class test"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>

            {!showForm && activeMilestone && viewData ? (
              <ScrollView
                contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 12 }}
              >
                <View style={[styles.docketBanner, { backgroundColor: t.accentSoft, borderBottomColor: t.nowFill }]}>
                  <View style={styles.flex}>
                    <Text style={[styles.docketDays, { color: roseColor }]}>
                      {viewData.daysLeft > 0
                        ? `D-${viewData.daysLeft}`
                        : viewData.daysLeft === 0
                          ? 'TODAY'
                          : 'PASSED'}
                    </Text>
                    <Text style={[styles.docketMeta, { color: t.fg }]}>
                      {viewData.done}/{viewData.total} chapters ready · {formatFriendlyDate(activeMilestone.exam_date)}
                    </Text>
                  </View>
                  {viewData.total > 0 && viewData.done === viewData.total ? (
                    <MangaHankoStamp size={30} color={roseColor} />
                  ) : null}
                </View>

                {activeMilestone.status === 'ACTIVE' && viewData.items.some((it) => !it.done) ? (
                  <View style={styles.focusWrap}>
                    <Pressable
                      onPress={handleStartFocus}
                      accessibilityRole="button"
                      style={[styles.focusBtn, { backgroundColor: t.nowFill }]}
                    >
                      <Text style={[styles.focusBtnText, { color: t.onFill }]}>
                        Start focus mode (pauses regular plan)
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                <BoundSectionRule label={`Checklist · ${viewData.done}/${viewData.total}`} />

                {viewData.items.map((item) => {
                  const isPlanningThis = planningItem?.id === item.id;
                  return (
                    <View key={item.id} style={{ borderBottomWidth: 1, borderBottomColor: t.hairline }}>
                      <View
                        style={[
                          styles.itemRow,
                          item.done && { backgroundColor: t.successSoft },
                        ]}
                      >
                        <MangaHandTick
                          checked={item.done}
                          tone="now"
                          size={22}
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
                          style={styles.flex}
                        >
                          <CelInkSlashText
                            slashed={item.done}
                            color={item.done ? t.inkMuted : t.fg}
                            slashColor={roseColor}
                            style={styles.itemTitle}
                          >
                            {item.title}
                          </CelInkSlashText>
                          {item.subject ? (
                            <Text style={[styles.itemMeta, { color: t.inkMuted }]}>
                              {item.subject}
                            </Text>
                          ) : null}
                        </Pressable>
                        {!item.done ? (
                          <Pressable
                            onPress={() => {
                              setPlanningItem(
                                isPlanningThis
                                  ? null
                                  : { id: item.id, title: item.title, subject: item.subject, mins: item.mins },
                              );
                              setPlanPickCal(false);
                            }}
                            style={[
                              styles.miniPlanBtn,
                              {
                                borderColor: isPlanningThis ? t.nowFill : t.hairline,
                                backgroundColor: isPlanningThis ? t.nowFill : 'transparent',
                              },
                            ]}
                          >
                            <CalendarPlus size={13} color={isPlanningThis ? t.onFill : t.fg} strokeWidth={2} />
                            <Text style={[styles.miniPlanText, { color: isPlanningThis ? t.onFill : t.fg }]}>
                              Plan
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                      {isPlanningThis ? (
                        <View style={[styles.inlinePlanBox, { backgroundColor: t.plane }]}>
                          <View style={styles.planBtnRow}>
                            <Pressable
                              onPress={() => handleScheduleItem(todayIso)}
                              style={[styles.planChoice, { backgroundColor: t.nowFill }]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.onFill }]}>Today</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleScheduleItem(addDays(todayIso as StudyDate, 1))}
                              style={[styles.planChoice, { borderColor: t.hairline, borderWidth: 1 }]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.fg }]}>Tomorrow</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setPlanPickCal((v) => !v)}
                              style={[styles.planChoice, { borderColor: t.hairline, borderWidth: 1 }]}
                            >
                              <Text style={[styles.planChoiceText, { color: t.fg }]}>Pick date</Text>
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

                <View style={[styles.splitRow, { borderBottomColor: t.hairline }]}>
                  <Pressable onPress={startEditExisting} style={styles.splitBtn}>
                    <Pencil size={15} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.splitText, { color: t.fg }]}>Edit</Text>
                  </Pressable>
                  <View style={[styles.vSep, { backgroundColor: t.hairline }]} />
                  <Pressable
                    onPress={() => {
                      const isCompleted = activeMilestone.status !== 'ACTIVE';
                      if (isCompleted) {
                        archiveExamMilestone(activeMilestone.id, false);
                        onClose();
                        return;
                      }
                      showKuonAlert(
                        'Mark test done?',
                        `Move "${activeMilestone.title}" to Done?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Mark done',
                            onPress: () => {
                              archiveExamMilestone(activeMilestone.id, true);
                              onClose();
                            },
                          },
                        ],
                      );
                    }}
                    style={styles.splitBtn}
                  >
                    <Text style={[styles.splitText, { color: roseColor }]}>
                      {activeMilestone.status !== 'ACTIVE' ? 'Reopen' : 'Mark done'}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() =>
                    showKuonAlert(
                      'Delete class test?',
                      `Remove "${activeMilestone.title}"? Syllabus checkmarks stay saved.`,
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
                    )
                  }
                  style={styles.deleteRow}
                >
                  <Trash2 size={15} color={t.nowText} strokeWidth={1.9} />
                  <Text style={[styles.splitText, { color: t.nowText }]}>Delete class test</Text>
                </Pressable>
              </ScrollView>
            ) : (
              <>
                <View style={[styles.formTop, { borderBottomColor: t.hairline }]}>
                  <TextInput
                    value={title}
                    onChangeText={(v) => {
                      setTitle(v);
                      if (inlineError) setInlineError(null);
                    }}
                    placeholder="Test name (e.g. Micro Unit 3)"
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    style={[styles.lineInput, { color: t.fg, borderBottomColor: t.fg }]}
                  />
                  <Pressable
                    onPress={() => setShowCal((v) => !v)}
                    style={[styles.dateRow, { borderBottomColor: t.hairline }]}
                  >
                    <Calendar size={15} color={roseColor} strokeWidth={1.9} />
                    <Text style={[styles.dateLabel, { color: t.inkMuted }]}>Test date</Text>
                    <Text style={[styles.dateValue, { color: t.fg }]}>
                      {formatFriendlyDate(testDate)}
                    </Text>
                  </Pressable>
                  {showCal ? (
                    <SimpleCalendarPicker
                      selectedDate={testDate}
                      minDate={todayIso}
                      accentColor={t.nowFill}
                      onSelectDate={(iso) => {
                        setTestDate(iso);
                        setShowCal(false);
                      }}
                    />
                  ) : null}
                </View>

                <BoundBookTopicPicker
                  items={pickerItems}
                  tabs={pickerTabs}
                  selectedIds={selectedIds}
                  onToggle={(id) => {
                    if (inlineError) setInlineError(null);
                    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
                  }}
                  onSelectTabAll={(tabKey) => {
                    const ids = pickerItems
                      .filter((it) => it.tabKey === tabKey && !it.done)
                      .map((it) => it.id);
                    const allOn = ids.length > 0 && ids.every((id) => selectedIds[id]);
                    setSelectedIds((prev) => {
                      const next = { ...prev };
                      for (const id of ids) next[id] = !allOn;
                      return next;
                    });
                  }}
                  isHer
                  query={searchQuery}
                  onQueryChange={setSearchQuery}
                />

                <View
                  style={[
                    styles.footer,
                    {
                      borderTopColor: t.fg,
                      paddingBottom: Math.max(insets.bottom, 12),
                    },
                  ]}
                >
                  {inlineError ? (
                    <Text style={[styles.inlineErr, { color: t.nowText }]}>
                      {inlineError}
                    </Text>
                  ) : null}
                  <Pressable
                    onPress={handleSaveForm}
                    disabled={selectedCount === 0}
                    accessibilityRole="button"
                    style={[
                      styles.focusBtn,
                      { backgroundColor: selectedCount > 0 ? t.nowFill : t.bgSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        styles.focusBtnText,
                        { color: selectedCount > 0 ? t.onFill : t.inkMuted },
                      ]}
                    >
                      {selectedCount === 0
                        ? 'Select chapters above'
                        : isEditingExisting
                          ? 'Save changes'
                          : `Create class test (${selectedCount})`}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </KeyboardAvoidingView>
        </BoundBookShell>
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
    paddingLeft: 20,
    paddingRight: 10,
    minHeight: 58,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.bold, fontSize: 21 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12 },
  closeBtn: { width: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  docketBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: 1.5,
  },
  docketDays: { fontFamily: FONTS.condensed, fontSize: 32, lineHeight: 34, fontVariant: ['tabular-nums'] },
  docketMeta: { fontFamily: FONTS.medium, fontSize: 12.5, marginTop: 2 },
  focusWrap: { paddingHorizontal: 20, paddingTop: 12 },
  focusBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  focusBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: GRID.outerMargin,
    paddingVertical: 10,
    minHeight: 52,
  },
  itemTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 11.5 },
  miniPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 9,
    borderWidth: 1,
  },
  miniPlanText: { fontFamily: FONTS.bold, fontSize: 11 },
  inlinePlanBox: { paddingHorizontal: 20, paddingVertical: 10, gap: 8 },
  planBtnRow: { flexDirection: 'row', gap: 6 },
  planChoice: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  planChoiceText: { fontFamily: FONTS.semibold, fontSize: 12 },
  splitRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, minHeight: 50 },
  splitBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 50 },
  splitText: { fontFamily: FONTS.medium, fontSize: 14 },
  vSep: { width: 1, height: 24 },
  deleteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50 },
  formTop: { paddingLeft: 20, paddingRight: GRID.outerMargin, paddingTop: 10, paddingBottom: 8, borderBottomWidth: 1, gap: 8 },
  lineInput: { minHeight: 46, borderBottomWidth: 1.5, fontFamily: FONTS.medium, fontSize: 16 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 42, borderBottomWidth: 1 },
  dateLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 13 },
  dateValue: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  footer: { paddingLeft: 20, paddingRight: GRID.outerMargin, paddingTop: 10, borderTopWidth: 1.5, gap: 6 },
  inlineErr: { fontFamily: FONTS.semibold, fontSize: 12 },
});
