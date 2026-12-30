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
import { X } from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import {
  BoundBookTopicPicker,
  type BoundPickerItem,
  type BoundPickerTab,
} from '../book/BoundBookTopicPicker';
import { formatFriendlyDate } from '../primitives/SimpleCalendarPicker';
import {
  buildHerSemesterCatalog,
  buildHisSelfStudyCatalog,
} from '../../core/catalog/personalCatalog';
import type { TriExamId } from '../../core/onboarding/onboardingGuard';
import { triggerHaptic } from '../../core/native/haptics';
import {
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const DURATION_PRESETS = [30, 45, 60, 90] as const;
const HIS_SUBJECTS = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Quant & Maths',
  'Revision',
  'General',
] as const;
const HIS_TAB_COLORS: Record<string, string> = {
  Computers: '#7B94EB',
  English: '#8FC2DE',
  'GA & J&K UT': '#ECD074',
  Reasoning: '#EB97B2',
  'Quant & Maths': '#A3CFA9',
};
const HER_TAB_COLORS = ['#ECD074', '#EB97B2', '#8FC2DE', '#A3CFA9', '#C7B0E5'] as const;

const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Const' },
];

/**
 * From-scratch flipped bound-book page for adding chapters or custom tasks to a day.
 * Uses right-edge colored physical index tabs via BoundBookTopicPicker.
 */
export function ManualDayBuilderSheet({
  visible,
  dateIso,
  isHer,
  nursingSemester = 3,
  accent,
  onClose,
  onAdded,
}: {
  visible: boolean;
  dateIso: string;
  isHer: boolean;
  nursingSemester?: NursingSemesterNumber;
  accent: string;
  onClose: () => void;
  onAdded?: (count: number) => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const addCardsToDay = useWeeklyStore((s) => s.addCardsToDay);

  const [tab, setTab] = useState<'SYLLABUS' | 'CUSTOM'>('SYLLABUS');
  const [query, setQuery] = useState('');
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | TriExamId>('ALL');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [sylMins, setSylMins] = useState<number>(45);

  const herSubjects = useMemo(
    () =>
      isHer
        ? [...getNursingSemesterSeed(nursingSemester).courses.map((c) => c.shortLabel), 'General']
        : [],
    [isHer, nursingSemester],
  );

  const [customTitle, setCustomTitle] = useState('');
  const [customSubject, setCustomSubject] = useState<string>(
    isHer ? (herSubjects[0] ?? 'General') : 'GA & J&K UT',
  );
  const [customMins, setCustomMins] = useState<number>(45);
  const [customNote, setCustomNote] = useState('');

  useEffect(() => {
    if (!visible) {
      setQuery('');
      setSelectedIds({});
      setCustomTitle('');
      setCustomNote('');
      setHisExamFilter('ALL');
      return;
    }
    setCustomSubject((prev) => {
      const allowed: readonly string[] = isHer ? herSubjects : HIS_SUBJECTS;
      return allowed.includes(prev)
        ? prev
        : isHer
          ? (herSubjects[0] ?? 'General')
          : 'GA & J&K UT';
    });
  }, [visible, isHer, herSubjects]);

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) map.set(ct.id, ct.mastery_status === 'SOLID');
    return map;
  }, [canonicalTopics]);

  const herCatalog = useMemo(
    () => (isHer ? buildHerSemesterCatalog(nursingSemester, canonicalTopics) : []),
    [isHer, nursingSemester, canonicalTopics],
  );

  const hisCatalogFull = useMemo(
    () => (isHer ? [] : buildHisSelfStudyCatalog({ examFilter: 'ALL', canonicalTopics })),
    [isHer, canonicalTopics],
  );

  const allCatalogMap = useMemo(() => {
    const map = new Map<string, { id: string; subject: string; title: string; note?: string }>();
    if (isHer) {
      for (const course of herCatalog) {
        for (const unit of course.units) {
          for (const item of unit.items) {
            map.set(item.id, {
              id: item.id,
              subject: item.subject,
              title: item.title,
              note: item.note,
            });
          }
        }
      }
    } else {
      for (const grp of hisCatalogFull) {
        for (const item of grp.items) {
          map.set(item.id, {
            id: item.id,
            subject: item.subject,
            title: item.title,
            note: item.note,
          });
        }
      }
    }
    return map;
  }, [isHer, herCatalog, hisCatalogFull]);

  const { pickerItems, pickerTabs } = useMemo((): {
    pickerItems: BoundPickerItem[];
    pickerTabs: BoundPickerTab[];
  } => {
    if (isHer) {
      const tabs: BoundPickerTab[] = herCatalog.map((course, idx) => ({
        key: course.courseCode,
        code: course.subjectShort.slice(0, 4).toUpperCase(),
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
              done: Boolean(doneById.get(it.id)),
              meta: `Unit ${unit.unitNumber}`,
            });
          }
        }
      }
      return { pickerItems: items, pickerTabs: tabs };
    }
    const groups = buildHisSelfStudyCatalog({
      examFilter: hisExamFilter,
      canonicalTopics,
    });
    const tabs: BoundPickerTab[] = groups.map((grp) => ({
      key: grp.groupKey,
      code:
        grp.groupLabel.startsWith('Comp')
          ? 'CMP'
          : grp.groupLabel.startsWith('Eng')
            ? 'ENG'
            : grp.groupLabel.startsWith('GA')
              ? 'GA'
              : grp.groupLabel.slice(0, 3).toUpperCase(),
      color: HIS_TAB_COLORS[grp.groupLabel] ?? '#B8C1EC',
    }));
    const items: BoundPickerItem[] = groups.flatMap((grp) =>
      grp.items.map((it) => ({
        id: it.id,
        title: it.title,
        subject: it.subject,
        tabKey: grp.groupKey,
        sectionLabel: it.meta,
        done: Boolean(doneById.get(it.id)),
      })),
    );
    return { pickerItems: items, pickerTabs: tabs };
  }, [isHer, herCatalog, hisExamFilter, canonicalTopics, doneById]);

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds],
  );

  const resetAndClose = () => {
    setQuery('');
    setSelectedIds({});
    setCustomTitle('');
    setCustomNote('');
    onClose();
  };

  const handleAddSelected = () => {
    const chosen: Array<{
      subject: string;
      title: string;
      mins: number;
      note?: string;
      topicId?: string | null;
    }> = [];
    for (const [id, checked] of Object.entries(selectedIds)) {
      if (!checked) continue;
      const item = allCatalogMap.get(id);
      if (!item) continue;
      chosen.push({
        subject: item.subject,
        title: item.title,
        mins: sylMins,
        note: item.note,
        topicId: item.id,
      });
    }
    if (chosen.length === 0) return;
    addCardsToDay(dateIso, chosen);
    triggerHaptic('success');
    onAdded?.(chosen.length);
    resetAndClose();
  };

  const handleAddCustom = () => {
    const clean = customTitle.trim();
    if (!clean) return;
    addCardsToDay(dateIso, [
      {
        subject: customSubject,
        title: clean,
        mins: customMins,
        note: customNote.trim() || undefined,
      },
    ]);
    triggerHaptic('success');
    onAdded?.(1);
    resetAndClose();
  };

  const isDirty =
    selectedCount > 0 || customTitle.trim().length > 0 || customNote.trim().length > 0;

  const handleRequestClose = () => {
    if (isDirty) {
      showKuonAlert('Discard selection?', 'You have unsaved tasks ready to add.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: resetAndClose },
      ]);
      return;
    }
    resetAndClose();
  };

  const subjectChips = isHer ? herSubjects : HIS_SUBJECTS;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleRequestClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>Add to day</Text>
                <Text style={[styles.dateMeta, { color: t.inkMuted }]}>
                  {formatFriendlyDate(dateIso)}
                </Text>
              </View>
              <Pressable
                onPress={handleRequestClose}
                accessibilityRole="button"
                accessibilityLabel="Close add sheet"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>

            {/* Flat 2-way tab bar */}
            <View style={[styles.tabBar, { borderBottomColor: t.fg }]}>
              {(['SYLLABUS', 'CUSTOM'] as const).map((mode) => {
                const active = tab === mode;
                return (
                  <Pressable
                    key={mode}
                    onPress={() => {
                      triggerHaptic('selection');
                      setTab(mode);
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.tabBtn,
                      {
                        borderBottomColor: active ? accent : 'transparent',
                        backgroundColor: active ? t.accentSoft : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? (t.isDark ? (isHer ? t.nowText : t.actionText) : accent) : t.inkMuted },
                      ]}
                    >
                      {mode === 'SYLLABUS' ? 'From syllabus' : 'Custom task'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {tab === 'SYLLABUS' ? (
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
                  query={query}
                  onQueryChange={setQuery}
                  topExtra={
                    !isHer ? (
                      <View style={[styles.examFilterRow, { borderBottomColor: t.hairline }]}>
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
                                styles.filterChip,
                                {
                                  borderColor: sel ? accent : t.hairline,
                                  backgroundColor: sel ? accent : 'transparent',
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
                    ) : null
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
                  <View style={styles.minsRow}>
                    <Text style={[styles.minsLabel, { color: t.inkMuted }]}>EACH:</Text>
                    {DURATION_PRESETS.map((m) => {
                      const sel = sylMins === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setSylMins(m)}
                          accessibilityRole="button"
                          style={[
                            styles.minsChip,
                            {
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.minsText, { color: sel ? t.onFill : t.fg }]}>
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={handleAddSelected}
                    disabled={selectedCount === 0}
                    accessibilityRole="button"
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: selectedCount > 0 ? accent : t.bgSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: selectedCount > 0 ? t.onFill : t.inkMuted },
                      ]}
                    >
                      {selectedCount > 0
                        ? `Add ${selectedCount} to ${formatFriendlyDate(dateIso)}`
                        : 'Select chapters above'}
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <ScrollView
                  contentContainerStyle={styles.customBody}
                  keyboardShouldPersistTaps="handled"
                >
                  <BoundSectionRule label="Task title" style={styles.innerRule} />
                  <TextInput
                    value={customTitle}
                    onChangeText={setCustomTitle}
                    placeholder="e.g. Revise notes or practice set"
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    style={[styles.lineInput, { color: t.fg, borderBottomColor: t.fg }]}
                  />

                  <BoundSectionRule label="Subject" style={styles.innerRule} />
                  <View style={styles.chipWrap}>
                    {subjectChips.map((sub) => {
                      const sel = customSubject === sub;
                      return (
                        <Pressable
                          key={sub}
                          onPress={() => setCustomSubject(sub)}
                          accessibilityRole="button"
                          style={[
                            styles.minsChip,
                            {
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.minsText, { color: sel ? t.onFill : t.fg }]}>
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <BoundSectionRule label="Minutes" style={styles.innerRule} />
                  <View style={styles.minsRow}>
                    {DURATION_PRESETS.map((m) => {
                      const sel = customMins === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setCustomMins(m)}
                          accessibilityRole="button"
                          style={[
                            styles.minsChip,
                            {
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : 'transparent',
                              flex: 1,
                            },
                          ]}
                        >
                          <Text style={[styles.minsText, { color: sel ? t.onFill : t.fg }]}>
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <BoundSectionRule label="Note (optional)" style={styles.innerRule} />
                  <TextInput
                    value={customNote}
                    onChangeText={setCustomNote}
                    placeholder="Pages, question numbers, or reminder"
                    placeholderTextColor={t.inkMuted}
                    multiline
                    style={[styles.textarea, { color: t.fg, borderColor: t.hairline }]}
                  />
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
                  <Pressable
                    onPress={handleAddCustom}
                    disabled={!customTitle.trim()}
                    accessibilityRole="button"
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: customTitle.trim() ? accent : t.bgSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.primaryBtnText,
                        { color: customTitle.trim() ? t.onFill : t.inkMuted },
                      ]}
                    >
                      Add task to {formatFriendlyDate(dateIso)}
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
  },
  title: { fontFamily: FONTS.bold, fontSize: 21 },
  dateMeta: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  closeBtn: { width: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  tabBar: { flexDirection: 'row', paddingLeft: 12, borderBottomWidth: 1.5 },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2.5,
    marginBottom: -1.5,
  },
  tabText: { fontFamily: FONTS.bold, fontSize: 13 },
  examFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingLeft: 20,
    paddingRight: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  filterChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.semibold, fontSize: 11 },
  footer: {
    paddingLeft: 20,
    paddingRight: GRID.outerMargin,
    paddingTop: 10,
    borderTopWidth: 1.5,
    gap: 8,
  },
  minsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  minsLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  minsChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minsText: { fontFamily: FONTS.semibold, fontSize: 12, fontVariant: ['tabular-nums'] },
  primaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
  customBody: { paddingLeft: 20, paddingRight: GRID.outerMargin, paddingBottom: 24, gap: 10 },
  innerRule: { paddingHorizontal: 0, paddingTop: 12 },
  lineInput: {
    minHeight: 46,
    borderBottomWidth: 1.5,
    fontFamily: FONTS.medium,
    fontSize: 16,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  textarea: {
    minHeight: 84,
    borderWidth: 1,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
