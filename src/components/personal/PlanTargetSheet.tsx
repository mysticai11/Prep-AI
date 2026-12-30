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
import { Calendar, Check, Search, X } from 'lucide-react-native';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { NursingUnitAccordionPicker } from './NursingUnitAccordionPicker';
import {
  buildHerSemesterCatalog,
  buildHisSelfStudyCatalog,
  countExpandedSpreadBlocks,
} from '../../core/catalog/personalCatalog';
import type { TriExamId } from '../../core/onboarding/onboardingGuard';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import { addDays } from '../../core/time/studyDate';
import {
  buildSpreadDays,
  type SpreadTopicInput,
} from '../../core/weekly/syllabusSpreader';
import { type NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { expandCleanOrAtomicIdsToAtomic } from '../../seeds/nursing/nursingIdBridge';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DAY_PRESETS = [5, 7, 10, 14, 30] as const;
const DAILY_PRESETS = [1, 2, 3, 4] as const;
const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'ALL 4' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'CONST' },
];

export function PlanTargetSheet({
  visible,
  isHer,
  nursingSemester = 3,
  preselectedIds,
  preselectedDays,
  titleOverride,
  onClose,
  onBuilt,
  onOpenImport,
}: {
  visible: boolean;
  isHer: boolean;
  nursingSemester?: NursingSemesterNumber;
  preselectedIds?: readonly string[];
  preselectedDays?: number;
  titleOverride?: string;
  onClose: () => void;
  onBuilt?: (summary: { dayCount: number; cardCount: number; startDateIso: string }) => void;
  onOpenImport?: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { todayIso } = useLiveCalendarDate();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const saveManualWeek = useWeeklyStore((s) => s.saveManualWeek);

  const [mode, setMode] = useState<'FULL' | 'PICK'>('PICK');
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | TriExamId>('ALL');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [startDateIso, setStartDateIso] = useState<string>(todayIso);
  const [showCal, setShowCal] = useState(false);
  const [daysInput, setDaysInput] = useState('7');
  const [dailyTasks, setDailyTasks] = useState<number>(2);
  const [pickQuery, setPickQuery] = useState('');

  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const herCatalog = useMemo(
    () => (isHer ? buildHerSemesterCatalog(nursingSemester, canonicalTopics) : []),
    [isHer, nursingSemester, canonicalTopics],
  );

  // Full unfiltered catalog for accurate selection resolution regardless of active exam filter
  const allCatalog = useMemo((): Array<{
    groupKey: string;
    groupLabel: string;
    items: SpreadTopicInput[];
  }> => {
    if (isHer) {
      return herCatalog.map((course) => ({
        groupKey: course.courseCode,
        groupLabel: `${course.subjectShort} · ${course.subjectName}`,
        items: course.units.flatMap((u) =>
          u.items.map((it) => ({
            id: it.id,
            subject: it.subject,
            title: it.title,
            mins: it.mins,
            blocks: 1,
            note: it.note,
          })),
        ),
      }));
    }

    return buildHisSelfStudyCatalog({
      examFilter: 'ALL',
      canonicalTopics,
    }).map((grp) => ({
      groupKey: grp.groupKey,
      groupLabel: grp.groupLabel,
      items: grp.items.map((it) => ({
        id: it.id,
        subject: it.subject,
        title: it.title,
        mins: it.mins,
        blocks: it.blocks,
        note: it.note,
      })),
    }));
  }, [isHer, herCatalog, canonicalTopics]);

  const catalog = useMemo((): Array<{
    groupKey: string;
    groupLabel: string;
    items: SpreadTopicInput[];
  }> => {
    if (isHer) return allCatalog;
    return buildHisSelfStudyCatalog({
      examFilter: hisExamFilter,
      canonicalTopics,
    }).map((grp) => ({
      groupKey: grp.groupKey,
      groupLabel: grp.groupLabel,
      items: grp.items.map((it) => ({
        id: it.id,
        subject: it.subject,
        title: it.title,
        mins: it.mins,
        blocks: it.blocks,
        note: it.note,
      })),
    }));
  }, [isHer, allCatalog, hisExamFilter, canonicalTopics]);

  const allFlatUnfiltered = useMemo(() => allCatalog.flatMap((g) => g.items), [allCatalog]);
  const flatAll = useMemo(() => catalog.flatMap((g) => g.items), [catalog]);
  const allUnfinished = useMemo(
    () => flatAll.filter((it) => !doneById.get(it.id)),
    [flatAll, doneById],
  );
  const pickedCount = useMemo(
    () => allFlatUnfiltered.filter((it) => selectedIds[it.id]).length,
    [allFlatUnfiltered, selectedIds],
  );

  const prevVisibleRef = React.useRef(false);
  useEffect(() => {
    const justOpened = visible && !prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (!justOpened) return;
    setStartDateIso(todayIso);
    setShowCal(false);
    setDaysInput(String(preselectedDays && preselectedDays > 0 ? preselectedDays : 7));
    if (preselectedIds && preselectedIds.length > 0) {
      setMode('PICK');
      const expandedIds = isHer
        ? expandCleanOrAtomicIdsToAtomic(preselectedIds)
        : preselectedIds;
      const map: Record<string, boolean> = {};
      for (const id of expandedIds) map[id] = true;
      setSelectedIds(map);
    } else {
      setMode('FULL');
      setSelectedIds({});
    }
  }, [visible, preselectedIds, preselectedDays, todayIso, isHer]);

  const chosenItems = useMemo(() => {
    if (mode === 'FULL') return allUnfinished;
    // Resolve picked IDs against the FULL unfiltered catalog so switching exam filters never drops picks
    return allFlatUnfiltered.filter((it) => selectedIds[it.id]);
  }, [mode, allUnfinished, allFlatUnfiltered, selectedIds]);

  const parsedDays = parseInt(daysInput, 10);
  const daysValid = Number.isFinite(parsedDays) && parsedDays >= 1;
  const totalDays = daysValid ? Math.min(180, parsedDays) : 1;

  const expandedBlockCount = useMemo(
    () => countExpandedSpreadBlocks(chosenItems),
    [chosenItems],
  );

  const spreadPreview = useMemo(() => {
    const hasSunday = totalDays >= 7 && expandedBlockCount >= 6;
    let studyDays = 0;
    let existingPendingToReplace = 0;
    for (let i = 0; i < totalDays; i += 1) {
      const iso = addDays(startDateIso as StudyDate, i);
      const [y, m, d] = iso.split('-').map(Number);
      const isSun = new Date(y, m - 1, d, 12, 0, 0).getDay() === 0;
      if (!(hasSunday && isSun)) studyDays += 1;
      const list = cardsByDate[iso] ?? [];
      existingPendingToReplace += list.filter(
        (c) => c.state === 'PENDING' && !c.pinned,
      ).length;
    }
    const targetDays = Math.max(1, studyDays);
    const capacity = targetDays * dailyTasks;
    const overflowCount = Math.max(0, expandedBlockCount - capacity);
    const requiredDaily = Math.ceil(expandedBlockCount / targetDays);
    const baseStudyDays = Math.ceil(expandedBlockCount / dailyTasks);
    const requiredDays =
      baseStudyDays + (expandedBlockCount >= 6 ? Math.floor(baseStudyDays / 6) : 0);
    return {
      capacity,
      overflowCount,
      requiredDaily,
      requiredDays,
      existingPendingToReplace,
    };
  }, [totalDays, expandedBlockCount, startDateIso, dailyTasks, cardsByDate]);

  const toggleGroup = (items: SpreadTopicInput[]) => {
    triggerHaptic('selection');
    const unfinishedIds = items.filter((it) => !doneById.get(it.id)).map((it) => it.id);
    const allSelected =
      unfinishedIds.length > 0 && unfinishedIds.every((id) => selectedIds[id]);
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const id of unfinishedIds) next[id] = !allSelected;
      return next;
    });
  };

  const commitBuild = () => {
    const result = buildSpreadDays({
      workspaceId: activeWorkspaceId,
      startDateIso,
      totalDays,
      dailyTasks,
      items: chosenItems,
      includeSundayRevision: totalDays >= 7,
      existingCardsByDate: cardsByDate,
    });
    const saved = saveManualWeek(result.days);
    for (const blkId of saved.removedBlockIds) {
      removeExternalStudyBlock(blkId);
    }
    triggerHaptic('success');
    onBuilt?.({
      dayCount: result.dayCount,
      cardCount: result.cardCount,
      startDateIso,
    });
    onClose();
  };

  const handleBuild = () => {
    if (!daysValid) {
      showKuonAlert('Enter valid days', 'Type at least 1 day to build your plan.');
      return;
    }
    if (chosenItems.length === 0) {
      showKuonAlert('Nothing selected', 'Pick at least one topic or switch to Full Syllabus.');
      return;
    }
    if (spreadPreview.existingPendingToReplace > 0) {
      showKuonAlert(
        'Replace pending tasks?',
        `${spreadPreview.existingPendingToReplace} unpinned pending cards in this date range will be replaced. Done, studied, and pinned cards stay safe.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Build plan', onPress: commitBuild },
        ],
      );
      return;
    }
    commitBuild();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Swiss-Manga Masthead */}
          <View style={[styles.masthead, { borderBottomColor: t.fg }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>
                {(titleOverride ?? 'MAKE A PLAN').toUpperCase()}
              </Text>
              <Text style={[styles.sub, { color: t.inkMuted }]}>
                Pick what to study &amp; how many days — Kuon spreads it cleanly
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close make a plan"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {/* 1. Scope */}
            <Text style={[styles.secLabel, { color: t.inkMuted }]}>1. WHAT TO STUDY</Text>
            <View style={[styles.segRow, { borderColor: t.fg }]}>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setMode('FULL');
                }}
                accessibilityRole="button"
                style={[
                  styles.segBtn,
                  { backgroundColor: mode === 'FULL' ? accentFill : t.plane },
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    { color: mode === 'FULL' ? t.onFill : t.fg },
                  ]}
                >
                  ALL REMAINING ({allUnfinished.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setMode('PICK');
                }}
                accessibilityRole="button"
                style={[
                  styles.segBtn,
                  styles.segDivider,
                  {
                    borderLeftColor: t.fg,
                    backgroundColor: mode === 'PICK' ? accentFill : t.plane,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    { color: mode === 'PICK' ? t.onFill : t.fg },
                  ]}
                >
                  PICK TOPICS ({pickedCount})
                </Text>
              </Pressable>
            </View>

            {!isHer ? (
              <View style={styles.inlineBtnRow}>
                {HIS_EXAM_FILTERS.map((f) => {
                  const sel = hisExamFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => {
                        triggerHaptic('selection');
                        setHisExamFilter(f.id);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.rectBtn,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.rectText, { color: sel ? t.onFill : t.fg }]}>
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* 2. Days & Pace */}
            <Text style={[styles.secLabel, { color: t.inkMuted }]}>2. START &amp; DAYS</Text>
            <View style={[styles.box, { backgroundColor: t.plane, borderColor: t.hairline }]}>
              <View style={styles.inlineBtnRow}>
                {[
                  { label: 'TODAY', iso: todayIso },
                  { label: 'TOMORROW', iso: addDays(todayIso as StudyDate, 1) },
                ].map((opt) => {
                  const sel = startDateIso === opt.iso;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => {
                        triggerHaptic('selection');
                        setStartDateIso(opt.iso);
                        setShowCal(false);
                      }}
                      style={[
                        styles.rectBtn,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.rectText, { color: sel ? t.onFill : t.fg }]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowCal((v) => !v)}
                  style={[styles.rectBtn, { borderColor: t.hairline, backgroundColor: t.bg }]}
                >
                  <Calendar size={13} color={accentText} strokeWidth={2} />
                  <Text style={[styles.rectText, { color: t.fg }]}>
                    {formatFriendlyDate(startDateIso).toUpperCase()}
                  </Text>
                </Pressable>
              </View>

              {showCal ? (
                <SimpleCalendarPicker
                  selectedDate={startDateIso}
                  minDate={todayIso}
                  accentColor={accentFill}
                  onSelectDate={(iso) => {
                    setStartDateIso(iso);
                    setShowCal(false);
                  }}
                />
              ) : null}

              <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                Spread across how many days
              </Text>
              <View style={styles.inlineBtnRow}>
                {DAY_PRESETS.map((d) => {
                  const sel = totalDays === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => {
                        triggerHaptic('selection');
                        setDaysInput(String(d));
                      }}
                      style={[
                        styles.numBtn,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.rectText, { color: sel ? t.onFill : t.fg }]}>
                        {d}D
                      </Text>
                    </Pressable>
                  );
                })}
                <View style={styles.daysInputWrap}>
                  <TextInput
                    value={daysInput}
                    onChangeText={(txt) => setDaysInput(txt.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="7"
                    placeholderTextColor={t.inkMuted}
                    style={[
                      styles.daysInput,
                      { color: t.fg, borderColor: t.fg, backgroundColor: t.bg },
                    ]}
                  />
                  <Text style={[styles.rectText, { color: t.inkMuted }]}>DAYS</Text>
                </View>
              </View>

              <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>Tasks per day</Text>
              <View style={styles.inlineBtnRow}>
                {DAILY_PRESETS.map((n) => {
                  const sel = dailyTasks === n;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => {
                        triggerHaptic('selection');
                        setDailyTasks(n);
                      }}
                      style={[
                        styles.numBtn,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.rectText, { color: sel ? t.onFill : t.fg }]}>
                        {n}/DAY
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 3. Topic Picker (when PICK mode active) */}
            {mode === 'PICK' ? (
              <>
                <Text style={[styles.secLabel, { color: t.inkMuted }]}>
                  3. CHECK TOPICS TO INCLUDE
                </Text>
                {isHer ? (
                  <NursingUnitAccordionPicker
                    catalog={herCatalog}
                    doneById={doneById}
                    selectedIds={selectedIds}
                    accentFill={accentFill}
                    accentText={accentText}
                    onToggleTopic={(id) =>
                      setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }))
                    }
                    onToggleUnit={(ids, selectAll) =>
                      setSelectedIds((prev) => {
                        const next = { ...prev };
                        for (const id of ids) next[id] = selectAll;
                        return next;
                      })
                    }
                  />
                ) : (
                  <>
                    <View style={[styles.pickSearchRow, { borderColor: t.fg, backgroundColor: t.plane }]}>
                      <Search size={15} color={t.inkMuted} strokeWidth={2} />
                      <TextInput
                        value={pickQuery}
                        onChangeText={setPickQuery}
                        placeholder="Search topics to pick..."
                        placeholderTextColor={t.inkMuted}
                        returnKeyType="search"
                        style={[styles.pickSearchInput, { color: t.fg }]}
                      />
                      {pickQuery ? (
                        <Pressable
                          onPress={() => setPickQuery('')}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel="Clear topic search"
                        >
                          <X size={16} color={t.fg} strokeWidth={2} />
                        </Pressable>
                      ) : null}
                    </View>
                    {catalog
                      .map((group) => {
                        const q = pickQuery.trim().toLowerCase();
                        const visibleItems = q
                          ? group.items.filter(
                              (it) =>
                                it.title.toLowerCase().includes(q) ||
                                (it.note ?? '').toLowerCase().includes(q),
                            )
                          : group.items;
                        return { ...group, visibleItems };
                      })
                      .filter((g) => g.visibleItems.length > 0)
                      .map((group) => (
                        <View
                          key={group.groupKey}
                          style={[styles.groupBox, { borderColor: t.fg, backgroundColor: t.bg }]}
                        >
                          <View
                            style={[
                              styles.groupHead,
                              { backgroundColor: t.plane, borderBottomColor: t.fg },
                            ]}
                          >
                            <Text style={[styles.groupTitle, { color: t.fg }]}>
                              {group.groupLabel.toUpperCase()}
                            </Text>
                            <Pressable
                              onPress={() => toggleGroup(group.items)}
                              accessibilityRole="button"
                              hitSlop={6}
                              style={[styles.selectAllBtn, { borderColor: t.fg }]}
                            >
                              <Text style={[styles.selectAllText, { color: accentText }]}>
                                SELECT REMAINING
                              </Text>
                            </Pressable>
                          </View>
                          {group.visibleItems.map((item, idx) => {
                            const checked = Boolean(selectedIds[item.id]);
                            const done = Boolean(doneById.get(item.id));
                            return (
                              <Pressable
                                key={item.id}
                                onPress={() => {
                                  triggerHaptic('selection');
                                  setSelectedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                                }}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked }}
                                style={[
                                  styles.topicRow,
                                  idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                                  checked && { backgroundColor: t.accentSoft },
                                ]}
                              >
                                <View
                                  style={[
                                    styles.checkBox,
                                    {
                                      borderColor: checked ? accentFill : t.controlOutline,
                                      backgroundColor: checked ? accentFill : 'transparent',
                                    },
                                  ]}
                                >
                                  {checked ? (
                                    <Check size={12} color={t.onFill} strokeWidth={3} />
                                  ) : null}
                                </View>
                                <View style={styles.flex}>
                                  <Text
                                    style={[
                                      styles.topicTitle,
                                      {
                                        color: done ? t.inkMuted : t.fg,
                                        textDecorationLine: done ? 'line-through' : 'none',
                                      },
                                    ]}
                                  >
                                    {item.title}
                                    {(item.blocks ?? 1) > 1 ? ` (×${item.blocks})` : ''}
                                  </Text>
                                  {item.note ? (
                                    <Text style={[styles.topicMeta, { color: t.inkMuted }]}>
                                      {item.note}
                                    </Text>
                                  ) : null}
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                  </>
                )}
              </>
            ) : null}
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
            {spreadPreview.overflowCount > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[styles.summaryText, { color: t.nowText, flex: 1 }]}>
                  OVERLOADED BY {spreadPreview.overflowCount} — NEEDS ~{spreadPreview.requiredDaily}/DAY OR {spreadPreview.requiredDays}D
                </Text>
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    setDaysInput(String(Math.min(180, spreadPreview.requiredDays)));
                  }}
                  accessibilityRole="button"
                  style={{
                    borderWidth: 1.5,
                    borderColor: t.nowFill,
                    paddingHorizontal: 10,
                    minHeight: 36,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: t.nowText }}>
                    FIT {Math.min(180, spreadPreview.requiredDays)}D
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <Text style={[styles.summaryText, { color: t.inkMuted }]}>
              {expandedBlockCount} {expandedBlockCount === 1 ? 'SESSION' : 'SESSIONS'} ({chosenItems.length}{' '}
              {chosenItems.length === 1 ? 'TOPIC' : 'TOPICS'}) · {dailyTasks}
              /DAY · {daysValid ? `${totalDays}D` : 'INVALID DAYS'} FROM {formatFriendlyDate(startDateIso).toUpperCase()}
            </Text>
            <Pressable
              onPress={handleBuild}
              accessibilityRole="button"
              style={[styles.buildBtn, { backgroundColor: accentFill }]}
            >
              <Text style={[styles.buildBtnText, { color: t.onFill }]}>Build plan</Text>
            </Pressable>
            {onOpenImport ? (
              <Pressable
                onPress={onOpenImport}
                accessibilityRole="button"
                style={styles.importLinkBtn}
              >
                <Text style={[styles.importLinkText, { color: accentText }]}>
                  Import a ready-made week
                </Text>
              </Pressable>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  title: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 28 },
  sub: { fontFamily: FONTS.regular, fontSize: 13, marginTop: 1 },
  closeBtn: { width: 42, minHeight: 42, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  secLabel: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 4 },
  segRow: { flexDirection: 'row', borderWidth: 1, borderRadius: RADIUS.control, overflow: 'hidden' },
  segBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  segDivider: { borderLeftWidth: 1 },
  segText: { fontFamily: FONTS.semibold, fontSize: 13 },
  box: { borderWidth: 1, borderRadius: RADIUS.card, padding: 12, gap: 10 },
  inlineBtnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  rectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 42,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: RADIUS.control,
  },
  numBtn: {
    minHeight: 42,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rectText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  fieldLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4, marginTop: 2 },
  daysInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  daysInput: {
    minWidth: 64,
    minHeight: 44,
    borderWidth: 1.5,
    paddingHorizontal: 8,
    fontFamily: FONTS.condensed,
    fontSize: 18,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  pickSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  pickSearchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  groupBox: { borderWidth: 1.5, overflow: 'hidden' },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1.5,
    gap: 8,
  },
  groupTitle: { flex: 1, fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.4 },
  selectAllBtn: { borderWidth: 1, paddingHorizontal: 10, minHeight: 36, justifyContent: 'center' },
  selectAllText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  topicMeta: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 1 },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  summaryText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  buildBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buildBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  importLinkBtn: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importLinkText: { fontFamily: FONTS.medium, fontSize: 13 },
});
