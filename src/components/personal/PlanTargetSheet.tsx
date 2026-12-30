import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { Calendar, X } from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import {
  BoundBookTopicPicker,
  type BoundPickerItem,
  type BoundPickerTab,
} from '../book/BoundBookTopicPicker';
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
import { FONTS, GRID } from '../../theme/tokens';

const DAY_PRESETS = [5, 7, 10, 14, 30] as const;
const DAILY_PRESETS = [1, 2, 3, 4] as const;
const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Const' },
];
const HIS_TAB_COLORS: Record<string, string> = {
  Computers: '#7B94EB',
  English: '#8FC2DE',
  'GA & J&K UT': '#ECD074',
  Reasoning: '#EB97B2',
  'Quant & Maths': '#A3CFA9',
};
const HER_TAB_COLORS = ['#ECD074', '#EB97B2', '#8FC2DE', '#A3CFA9', '#C7B0E5'] as const;

/**
 * From-scratch 2-Step Bound-Book Flow for spreading chapters across days:
 * Step 1 — Pick chapters (using right-edge colored index-tab picker)
 * Step 2 — Set start date, days & daily pace on a clean ruled page.
 */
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

  const [step, setStep] = useState<1 | 2>(1);
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | TriExamId>('ALL');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [startDateIso, setStartDateIso] = useState<string>(todayIso);
  const [showCal, setShowCal] = useState(false);
  const [spreadMode, setSpreadMode] = useState<'DAYS' | 'PACE'>('DAYS');
  const [daysInput, setDaysInput] = useState('7');
  const [dailyTasks, setDailyTasks] = useState<number>(2);
  const [pickQuery, setPickQuery] = useState('');

  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) map.set(ct.id, ct.mastery_status === 'SOLID');
    return map;
  }, [canonicalTopics]);

  const herCatalog = useMemo(
    () => (isHer ? buildHerSemesterCatalog(nursingSemester, canonicalTopics) : []),
    [isHer, nursingSemester, canonicalTopics],
  );

  // Full unfiltered catalog so switching exam filters never drops selections
  const allCatalog = useMemo((): Array<{
    groupKey: string;
    groupLabel: string;
    items: SpreadTopicInput[];
  }> => {
    if (isHer) {
      return herCatalog.map((course) => ({
        groupKey: course.courseCode,
        groupLabel: course.subjectShort,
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
    return buildHisSelfStudyCatalog({ examFilter: 'ALL', canonicalTopics }).map((grp) => ({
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

  const filteredCatalog = useMemo(() => {
    if (isHer) return allCatalog;
    return buildHisSelfStudyCatalog({ examFilter: hisExamFilter, canonicalTopics }).map((grp) => ({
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
  const chosenItems = useMemo(
    () => allFlatUnfiltered.filter((it) => selectedIds[it.id]),
    [allFlatUnfiltered, selectedIds],
  );
  const pickedCount = chosenItems.length;

  const { pickerItems, pickerTabs } = useMemo((): {
    pickerItems: BoundPickerItem[];
    pickerTabs: BoundPickerTab[];
  } => {
    const tabs: BoundPickerTab[] = filteredCatalog.map((grp, idx) => ({
      key: grp.groupKey,
      code: isHer
        ? grp.groupLabel.slice(0, 4).toUpperCase()
        : grp.groupLabel.startsWith('Comp')
          ? 'CMP'
          : grp.groupLabel.startsWith('Eng')
            ? 'ENG'
            : grp.groupLabel.startsWith('GA')
              ? 'GA'
              : grp.groupLabel.slice(0, 3).toUpperCase(),
      color: isHer
        ? HER_TAB_COLORS[idx % HER_TAB_COLORS.length]
        : (HIS_TAB_COLORS[grp.groupLabel] ?? '#B8C1EC'),
    }));
    const items: BoundPickerItem[] = filteredCatalog.flatMap((grp) =>
      grp.items.map((it) => ({
        id: it.id,
        title: it.title,
        subject: it.subject,
        tabKey: grp.groupKey,
        done: Boolean(doneById.get(it.id)),
        meta: `${it.mins}m`,
      })),
    );
    return { pickerItems: items, pickerTabs: tabs };
  }, [filteredCatalog, isHer, doneById]);

  const prevVisibleRef = useRef(false);
  useEffect(() => {
    const justOpened = visible && !prevVisibleRef.current;
    prevVisibleRef.current = visible;
    if (!justOpened) return;
    setStartDateIso(todayIso);
    setShowCal(false);
    setPickQuery('');
    setDaysInput(String(preselectedDays && preselectedDays > 0 ? preselectedDays : 7));
    if (preselectedIds && preselectedIds.length > 0) {
      const expanded = isHer ? expandCleanOrAtomicIdsToAtomic(preselectedIds) : preselectedIds;
      const map: Record<string, boolean> = {};
      for (const id of expanded) map[id] = true;
      setSelectedIds(map);
      setStep(2);
    } else {
      setSelectedIds({});
      setStep(1);
    }
  }, [visible, preselectedIds, preselectedDays, todayIso, isHer]);

  const parsedDays = parseInt(daysInput, 10);
  const daysValid = Number.isFinite(parsedDays) && parsedDays >= 1;
  const rawTotalDays = daysValid ? Math.min(180, parsedDays) : 1;
  const expandedBlockCount = useMemo(() => countExpandedSpreadBlocks(chosenItems), [chosenItems]);

  // Honest mutually consistent spread math — NEVER shows contradictory days × pace!
  const effectiveDays =
    spreadMode === 'DAYS'
      ? rawTotalDays
      : Math.max(1, Math.min(180, Math.ceil(Math.max(1, expandedBlockCount) / Math.max(1, dailyTasks))));
  const effectiveDailyTasks =
    spreadMode === 'DAYS'
      ? Math.max(1, Math.ceil(Math.max(1, expandedBlockCount) / Math.max(1, rawTotalDays)))
      : Math.max(1, dailyTasks);
  const finishDateIso = addDays(startDateIso as StudyDate, Math.max(0, effectiveDays - 1));
  const pendingToReplace = useMemo(() => {
    let count = 0;
    for (let i = 0; i < effectiveDays; i += 1) {
      const iso = addDays(startDateIso as StudyDate, i);
      count += (cardsByDate[iso] ?? []).filter((c) => c.state === 'PENDING' && !c.pinned).length;
    }
    return count;
  }, [effectiveDays, startDateIso, cardsByDate]);

  const commitBuild = () => {
    const result = buildSpreadDays({
      workspaceId: activeWorkspaceId,
      startDateIso,
      totalDays: effectiveDays,
      dailyTasks: effectiveDailyTasks,
      items: chosenItems,
      includeSundayRevision: effectiveDays >= 7,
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
      showKuonAlert('Nothing selected', 'Go back and pick at least one chapter.');
      return;
    }
    if (pendingToReplace > 0) {
      showKuonAlert(
        'Replace pending tasks?',
        `${pendingToReplace} unpinned pending cards in this date range will be replaced. Done, studied, and pinned cards stay safe.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Build plan', onPress: commitBuild },
        ],
      );
      return;
    }
    commitBuild();
  };

  const pickAllRemaining = () => {
    triggerHaptic('selection');
    const next: Record<string, boolean> = {};
    for (const grp of filteredCatalog) {
      for (const it of grp.items) {
        if (!doneById.get(it.id)) next[it.id] = true;
      }
    }
    setSelectedIds(next);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>
                  {titleOverride ?? 'Spread topics'}
                </Text>
                <Text style={[styles.sub, { color: t.inkMuted }]}>
                  {step === 1 ? 'Step 1 of 2 · Pick chapters' : 'Step 2 of 2 · Days & pace'}
                </Text>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
                <X size={22} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>

            {step === 1 ? (
              <>
                <BoundBookTopicPicker
                  items={pickerItems}
                  tabs={pickerTabs}
                  selectedIds={selectedIds}
                  onToggle={(id) =>
                    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }))
                  }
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
                  isHer={isHer}
                  query={pickQuery}
                  onQueryChange={setPickQuery}
                  topExtra={
                    <View style={[styles.step1Bar, { borderBottomColor: t.hairline }]}>
                      {!isHer ? (
                        <View style={styles.filterStrip}>
                          {HIS_EXAM_FILTERS.map((f) => {
                            const sel = hisExamFilter === f.id;
                            return (
                              <Pressable
                                key={f.id}
                                onPress={() => setHisExamFilter(f.id)}
                                accessibilityRole="button"
                                style={[
                                  styles.filterChip,
                                  {
                                    borderColor: sel ? accentFill : t.hairline,
                                    backgroundColor: sel ? accentFill : 'transparent',
                                  },
                                ]}
                              >
                                <Text style={[styles.filterText, { color: sel ? t.onFill : t.fg }]}>
                                  {f.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}
                      <Pressable onPress={pickAllRemaining} accessibilityRole="button">
                        <Text style={[styles.pickAllText, { color: accentText }]}>
                          Pick all remaining
                        </Text>
                      </Pressable>
                    </View>
                  }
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
                  <Pressable
                    onPress={() => {
                      if (pickedCount === 0) {
                        showKuonAlert('Pick chapters', 'Select at least one chapter first.');
                        return;
                      }
                      triggerHaptic('selection');
                      setStep(2);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: pickedCount > 0 ? accentFill : t.bgSubtle },
                    ]}
                  >
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: pickedCount > 0 ? t.onFill : t.inkMuted },
                      ]}
                    >
                      {pickedCount > 0
                        ? `Next: Days & pace (${pickedCount}) →`
                        : 'Select chapters to continue'}
                    </Text>
                  </Pressable>
                  {onOpenImport ? (
                    <Pressable onPress={onOpenImport} accessibilityRole="button" style={styles.importLink}>
                      <Text style={[styles.importLinkText, { color: accentText }]}>
                        Import a ready-made week
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                <ScrollView
                  contentContainerStyle={styles.step2Body}
                  keyboardShouldPersistTaps="handled"
                >
                  <BoundSectionRule label="Start date" style={styles.innerRule} />
                  <View style={styles.chipRow}>
                    {[
                      { label: 'Today', iso: todayIso },
                      { label: 'Tomorrow', iso: addDays(todayIso as StudyDate, 1) },
                    ].map((opt) => {
                      const sel = startDateIso === opt.iso;
                      return (
                        <Pressable
                          key={opt.label}
                          onPress={() => {
                            setStartDateIso(opt.iso);
                            setShowCal(false);
                          }}
                          style={[
                            styles.chip,
                            {
                              borderColor: sel ? accentFill : t.hairline,
                              backgroundColor: sel ? accentFill : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() => setShowCal((v) => !v)}
                      style={[styles.chip, { borderColor: t.hairline }]}
                    >
                      <Calendar size={13} color={accentText} strokeWidth={2} />
                      <Text style={[styles.chipText, { color: t.fg }]}>
                        {formatFriendlyDate(startDateIso)}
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

                  <BoundSectionRule label="How should we spread them?" style={styles.innerRule} />
                  <View style={[styles.modeRow, { borderColor: t.fg }]}>
                    <Pressable
                      onPress={() => setSpreadMode('DAYS')}
                      style={[
                        styles.modeBtn,
                        { backgroundColor: spreadMode === 'DAYS' ? t.fg : 'transparent' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          { color: spreadMode === 'DAYS' ? t.bg : t.fg },
                        ]}
                      >
                        BY DAYS
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setSpreadMode('PACE')}
                      style={[
                        styles.modeBtn,
                        {
                          borderLeftWidth: 1.5,
                          borderLeftColor: t.fg,
                          backgroundColor: spreadMode === 'PACE' ? t.fg : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          { color: spreadMode === 'PACE' ? t.bg : t.fg },
                        ]}
                      >
                        BY PACE
                      </Text>
                    </Pressable>
                  </View>

                  {spreadMode === 'DAYS' ? (
                    <>
                      <BoundSectionRule label="Finish in how many days?" style={styles.innerRule} />
                      <View style={styles.chipRow}>
                        {DAY_PRESETS.map((d) => {
                          const sel = rawTotalDays === d && daysValid;
                          return (
                            <Pressable
                              key={d}
                              onPress={() => setDaysInput(String(d))}
                              style={[
                                styles.chip,
                                {
                                  borderColor: sel ? accentFill : t.hairline,
                                  backgroundColor: sel ? accentFill : 'transparent',
                                },
                              ]}
                            >
                              <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>
                                {d}d
                              </Text>
                            </Pressable>
                          );
                        })}
                        <TextInput
                          value={daysInput}
                          onChangeText={(txt) => setDaysInput(txt.replace(/[^0-9]/g, ''))}
                          keyboardType="number-pad"
                          placeholder="Days"
                          placeholderTextColor={t.inkMuted}
                          style={[styles.daysInput, { color: t.fg, borderBottomColor: t.fg }]}
                        />
                      </View>
                    </>
                  ) : (
                    <>
                      <BoundSectionRule label="Tasks per day" style={styles.innerRule} />
                      <View style={styles.chipRow}>
                        {DAILY_PRESETS.map((n) => {
                          const sel = dailyTasks === n;
                          return (
                            <Pressable
                              key={n}
                              onPress={() => setDailyTasks(n)}
                              style={[
                                styles.chip,
                                {
                                  flex: 1,
                                  borderColor: sel ? accentFill : t.hairline,
                                  backgroundColor: sel ? accentFill : 'transparent',
                                },
                              ]}
                            >
                              <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>
                                {n}/day
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </>
                  )}

                  <View style={[styles.summaryStrip, { borderColor: t.fg, backgroundColor: t.accentSoft }]}>
                    <Text style={[styles.summaryLine, { color: t.fg }]}>
                      {expandedBlockCount} {expandedBlockCount === 1 ? 'session' : 'sessions'} ÷{' '}
                      {spreadMode === 'DAYS'
                        ? `${effectiveDays} ${effectiveDays === 1 ? 'day' : 'days'} = ${effectiveDailyTasks}/day`
                        : `${effectiveDailyTasks}/day = ${effectiveDays} ${effectiveDays === 1 ? 'day' : 'days'}`}
                    </Text>
                    <Text style={[styles.summarySub, { color: t.inkMuted }]}>
                      {formatFriendlyDate(startDateIso)} → {formatFriendlyDate(finishDateIso)} ({pickedCount}{' '}
                      {pickedCount === 1 ? 'chapter' : 'chapters'})
                    </Text>
                  </View>
                </ScrollView>

                <View
                  style={[
                    styles.footer,
                    {
                      borderTopColor: t.fg,
                      paddingBottom: Math.max(insets.bottom, 12),
                    },
                  ]}
                >
                  <View style={styles.footerRow}>
                    <Pressable
                      onPress={() => setStep(1)}
                      accessibilityRole="button"
                      style={[styles.backBtn, { borderColor: t.hairline }]}
                    >
                      <Text style={[styles.backBtnText, { color: t.fg }]}>← Back</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleBuild}
                      accessibilityRole="button"
                      style={[styles.buildBtn, { backgroundColor: accentFill }]}
                    >
                      <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
                        Build plan
                      </Text>
                    </Pressable>
                  </View>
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
  },
  title: { fontFamily: FONTS.bold, fontSize: 21 },
  sub: { fontFamily: FONTS.medium, fontSize: 12 },
  closeBtn: { width: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  step1Bar: {
    paddingLeft: 20,
    paddingRight: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  filterStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.semibold, fontSize: 11 },
  pickAllText: { fontFamily: FONTS.bold, fontSize: 12 },
  step2Body: { paddingLeft: 20, paddingRight: GRID.outerMargin, paddingBottom: 24, gap: 12 },
  innerRule: { paddingHorizontal: 0, paddingTop: 10 },
  modeRow: { flexDirection: 'row', borderWidth: 1.5 },
  modeBtn: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  modeText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  chipText: { fontFamily: FONTS.semibold, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  daysInput: {
    minWidth: 58,
    minHeight: 40,
    borderBottomWidth: 1.5,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  summaryStrip: { marginTop: 8, borderWidth: 1.5, padding: 14, gap: 3 },
  summaryLine: { fontFamily: FONTS.bold, fontSize: 15 },
  summarySub: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: {
    paddingLeft: 20,
    paddingRight: GRID.outerMargin,
    paddingTop: 10,
    borderTopWidth: 1.5,
    gap: 6,
  },
  footerRow: { flexDirection: 'row', gap: 8 },
  backBtn: { minHeight: 48, paddingHorizontal: 16, borderWidth: 1, justifyContent: 'center' },
  backBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  buildBtn: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
  importLink: { minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  importLinkText: { fontFamily: FONTS.semibold, fontSize: 12.5 },
});
