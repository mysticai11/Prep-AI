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
import { Check, Plus, Search, X } from 'lucide-react-native';
import { formatFriendlyDate } from '../primitives/SimpleCalendarPicker';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { NursingUnitAccordionPicker } from './NursingUnitAccordionPicker';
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
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DURATION_PILLS = [30, 45, 60, 90] as const;
const HIS_SUBJECTS = ['Computers', 'English', 'GA & J&K UT', 'Quant & Maths', 'Revision', 'General'] as const;
const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'ALL 4' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'CONST' },
];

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

  // Keep default custom subject aligned & clear stale drafts when closed/switched.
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
      return allowed.includes(prev) ? prev : isHer ? (herSubjects[0] ?? 'General') : 'GA & J&K UT';
    });
  }, [visible, isHer, herSubjects]);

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

  const hisCatalogFull = useMemo(
    () => (isHer ? [] : buildHisSelfStudyCatalog({ examFilter: 'ALL', canonicalTopics })),
    [isHer, canonicalTopics],
  );

  // Full unfiltered catalog map so changing search/exam filter never drops already-checked items.
  const allCatalogMap = useMemo(() => {
    const map = new Map<
      string,
      { id: string; subject: string; title: string; note?: string }
    >();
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

  const sections = useMemo(() => {
    if (isHer) return [];
    const q = query.trim().toLowerCase();
    const filteredGroups = buildHisSelfStudyCatalog({
      examFilter: hisExamFilter,
      canonicalTopics,
    });
    return filteredGroups
      .map((grp) => {
        const items = grp.items
          .filter((item) => {
            if (!q) return true;
            return (
              item.title.toLowerCase().includes(q) ||
              item.meta.toLowerCase().includes(q) ||
              item.subject.toLowerCase().includes(q) ||
              (item.note ?? '').toLowerCase().includes(q)
            );
          })
          .map((item) => ({
            id: item.id,
            subject: item.subject,
            title: item.title,
            meta: item.meta,
            done: Boolean(doneById.get(item.id)),
            note: item.note,
          }));
        return { key: grp.groupKey, title: grp.groupLabel, badge: null as string | null, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [isHer, hisExamFilter, canonicalTopics, query, doneById]);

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

  const subjectPills = isHer ? herSubjects : HIS_SUBJECTS;

  const isDirty = selectedCount > 0 || customTitle.trim().length > 0 || customNote.trim().length > 0;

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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleRequestClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View>
              <Text style={[styles.title, { color: t.fg }]}>ADD TO DAY</Text>
              <Text style={[styles.dateMeta, { color: t.inkMuted }]}>
                {formatFriendlyDate(dateIso).toUpperCase()}
              </Text>
            </View>
            <Pressable onPress={handleRequestClose} accessibilityRole="button" accessibilityLabel="Close add to day" style={styles.closeBtn}>
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accent} height={8} rows={2} opacity={0.18} />

          <View style={[styles.tabBar, { borderBottomColor: t.fg, backgroundColor: t.plane }]}>
            {(['SYLLABUS', 'CUSTOM'] as const).map((k) => {
              const active = tab === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    triggerHaptic('selection');
                    setTab(k);
                  }}
                  accessibilityRole="button"
                  style={[
                    styles.tabBtn,
                    active && { borderBottomWidth: 3, borderBottomColor: accent },
                  ]}
                >
                  <Text style={[styles.tabText, { color: active ? t.fg : t.inkMuted }]}>
                    {k === 'SYLLABUS' ? 'FROM SYLLABUS' : 'CUSTOM TASK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'SYLLABUS' ? (
            <>
              <View style={styles.controlsWrap}>
                <View style={[styles.searchBox, { backgroundColor: t.plane, borderColor: t.fg }]}>
                  <Search size={16} color={t.inkMuted} strokeWidth={2} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search chapter..."
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="search"
                    style={[styles.searchInput, { color: t.fg }]}
                  />
                  {query ? (
                    <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
                      <X size={16} color={t.fg} strokeWidth={2} />
                    </Pressable>
                  ) : null}
                </View>

                {!isHer ? (
                  <View style={styles.pillRow}>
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
                            styles.pill,
                            {
                              borderColor: sel ? accent : t.fg,
                              backgroundColor: sel ? accent : t.plane,
                            },
                          ]}
                        >
                          <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                            {f.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>

              <ScrollView style={styles.flex} contentContainerStyle={styles.listContent}>
                {isHer ? (
                  <NursingUnitAccordionPicker
                    catalog={herCatalog}
                    doneById={doneById}
                    selectedIds={selectedIds}
                    searchQuery={query}
                    accentFill={accent}
                    accentText={t.isDark ? t.nowText : accent}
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
                ) : sections.map((sec) => (
                  <View key={sec.key} style={styles.sectionBlock}>
                    <View style={styles.secHeader}>
                      <Text style={[styles.secTitle, { color: t.fg }]}>{sec.title.toUpperCase()}</Text>
                      {sec.badge ? (
                        <View style={[styles.badge, { backgroundColor: t.accentSoft }]}>
                          <Text style={[styles.badgeText, { color: t.nowText }]}>{sec.badge}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={[styles.paperCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
                      {sec.items.map((item, idx) => {
                        const checked = Boolean(selectedIds[item.id]);
                        return (
                          <Pressable
                            key={item.id}
                            onPress={() => {
                              triggerHaptic('selection');
                              setSelectedIds((p) => ({ ...p, [item.id]: !p[item.id] }));
                            }}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={[
                              styles.itemRow,
                              idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                              checked && { backgroundColor: t.accentSoft },
                            ]}
                          >
                            <View
                              style={[
                                styles.checkbox,
                                {
                                  borderColor: checked ? accent : t.controlOutline,
                                  backgroundColor: checked ? accent : 'transparent',
                                },
                              ]}
                            >
                              {checked ? <Check size={13} color={t.onFill} strokeWidth={2.8} /> : null}
                            </View>
                            <View style={styles.itemText}>
                              <Text style={[styles.itemTitle, { color: t.fg }]}>
                                {item.title}
                              </Text>
                              <Text style={[styles.itemMeta, { color: t.inkMuted }]}>
                                {item.meta}
                              </Text>
                            </View>
                            {item.done ? (
                              <Check size={14} color={t.success} strokeWidth={2.4} />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))}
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
                <View style={styles.footerMinsRow}>
                  <Text style={[styles.footerMinsLabel, { color: t.inkMuted }]}>MINS EACH:</Text>
                  {DURATION_PILLS.map((m) => {
                    const sel = sylMins === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          triggerHaptic('selection');
                          setSylMins(m);
                        }}
                        accessibilityRole="button"
                        style={[
                          styles.minsChip,
                          {
                            borderColor: sel ? accent : t.fg,
                            backgroundColor: sel ? accent : t.plane,
                          },
                        ]}
                      >
                        <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                          {m}M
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
                    { backgroundColor: selectedCount > 0 ? accent : t.bgSubtle },
                  ]}
                >
                  <Plus
                    size={17}
                    color={selectedCount > 0 ? t.onFill : t.inkMuted}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: selectedCount > 0 ? t.onFill : t.inkMuted },
                    ]}
                  >
                    {selectedCount > 0
                      ? `ADD ${selectedCount} SELECTED`
                      : 'SELECT CHAPTERS'}
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.customContent}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={[styles.label, { color: t.inkMuted }]}>TASK TITLE</Text>
                <TextInput
                  value={customTitle}
                  onChangeText={setCustomTitle}
                  placeholder={isHer ? 'College care plan, viva revision' : 'Weekly CA digest, PYQ review'}
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    { color: t.fg, backgroundColor: t.plane, borderColor: t.fg },
                  ]}
                />

                <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>SUBJECT</Text>
                <View style={styles.pillRow}>
                  {subjectPills.map((sub) => {
                    const sel = customSubject === sub;
                    return (
                      <Pressable
                        key={sub}
                        onPress={() => {
                          triggerHaptic('selection');
                          setCustomSubject(sub);
                        }}
                        accessibilityRole="button"
                        style={[
                          styles.pill,
                          {
                            borderColor: sel ? accent : t.fg,
                            backgroundColor: sel ? accent : t.plane,
                          },
                        ]}
                      >
                        <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                          {sub.toUpperCase()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>DURATION</Text>
                <View style={styles.pillRow}>
                  {DURATION_PILLS.map((m) => {
                    const sel = customMins === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          triggerHaptic('selection');
                          setCustomMins(m);
                        }}
                        accessibilityRole="button"
                        style={[
                          styles.pill,
                          {
                            borderColor: sel ? accent : t.fg,
                            backgroundColor: sel ? accent : t.plane,
                          },
                        ]}
                      >
                        <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                          {m}M
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>NOTE (OPTIONAL)</Text>
                <TextInput
                  value={customNote}
                  onChangeText={setCustomNote}
                  multiline
                  placeholder="Focus note or page numbers"
                  placeholderTextColor={t.inkMuted}
                  style={[
                    styles.textarea,
                    { color: t.fg, backgroundColor: t.plane, borderColor: t.fg },
                  ]}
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
                  onPress={handleAddCustom}
                  disabled={!customTitle.trim()}
                  accessibilityRole="button"
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: customTitle.trim() ? accent : t.bgSubtle },
                  ]}
                >
                  <Plus
                    size={17}
                    color={customTitle.trim() ? t.onFill : t.inkMuted}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: customTitle.trim() ? t.onFill : t.inkMuted },
                    ]}
                  >
                    ADD TO DAY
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
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, letterSpacing: 0.5 },
  dateMeta: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabBar: { flexDirection: 'row', borderBottomWidth: 1 },
  tabBtn: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: FONTS.semibold, fontSize: 14 },
  controlsWrap: { padding: GRID.outerMargin, paddingBottom: 10, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
  },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  listContent: { paddingHorizontal: GRID.outerMargin, paddingBottom: 24, gap: 14 },
  sectionBlock: { gap: 6 },
  secHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  secTitle: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.none },
  badgeText: { fontFamily: FONTS.bold, fontSize: 10 },
  paperCard: { borderRadius: RADIUS.none, borderWidth: 1.5, overflow: 'hidden' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 48,
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, gap: 1 },
  itemTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 20 },
  itemMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    borderTopWidth: 2,
    gap: 8,
  },
  footerMinsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footerMinsLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, marginRight: 2 },
  minsChip: {
    flex: 1,
    minHeight: 36,
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.none,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: { fontFamily: FONTS.condensed, fontSize: 19, letterSpacing: 0.9 },
  customContent: { padding: GRID.outerMargin, gap: 8, paddingBottom: 32 },
  label: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  textarea: {
    minHeight: 84,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
