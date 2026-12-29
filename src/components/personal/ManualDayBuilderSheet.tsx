import React, { useMemo, useState } from 'react';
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
import { Check, ChevronDown, ChevronRight, Plus, Search, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const SYLLABUS_MINS = [30, 45, 60] as const;
const CUSTOM_MINS = [20, 30, 45, 60] as const;

const HER_CUSTOM_SUBJECTS = [
  'AHN-I',
  'Micro & IC',
  'Pharm-I',
  'Path-I',
  'College / General',
] as const;

const HIS_CUSTOM_SUBJECTS = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Revision',
  'General',
] as const;

function getHerExamStake(subject: string): string | null {
  const s = subject.toLowerCase();
  if (s.includes('ahn') || s.includes('adult')) return '75M Univ';
  if (s.includes('micro')) return '75M Univ';
  if (s.includes('pharm')) return 'Sem 3 Internal';
  if (s.includes('path')) return 'Sem 3 Internal';
  return null;
}

function cleanNursingChapterTitle(raw: string): string {
  return raw
    .replace(/^Unit\s+\d+\s*[·\-–:]\s*/i, '')
    .replace(/^Sec\s+[AB]\s*[·\-–:]\s*/i, '')
    .replace(/\(\+?\s*BCLS\s+Module\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function ManualDayBuilderSheet({
  visible,
  dateIso,
  isHer,
  accent,
  onClose,
  onAdded,
}: {
  visible: boolean;
  dateIso: string;
  isHer: boolean;
  accent: string;
  onClose: () => void;
  onAdded?: (count: number) => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const addCardsToDay = useWeeklyStore((s) => s.addCardsToDay);

  const [tab, setTab] = useState<'SYLLABUS' | 'CUSTOM'>('SYLLABUS');
  const [query, setQuery] = useState('');
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [sylMins, setSylMins] = useState<number>(45);

  const [customTitle, setCustomTitle] = useState('');
  const [customSubject, setCustomSubject] = useState<string>(
    isHer ? 'AHN-I' : 'GA & J&K UT',
  );
  const [customMins, setCustomMins] = useState<number>(45);
  const [customNote, setCustomNote] = useState('');

  const groupedSyllabus = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const q = query.trim().toLowerCase();
    const bySubject = new Map<
      string,
      Array<{
        id: string;
        subject: string;
        title: string;
        unitLabel: string;
        done: boolean;
        note?: string;
      }>
    >();

    for (const ct of canonicalTopics) {
      if (!linked.has(ct.id) || ct.skipped !== 0) continue;
      // Hard His-mode rule: keep Maths & Reasoning off Today/Plan manual pickers.
      if (!isHer) {
        const subLow = ct.subject.toLowerCase();
        if (subLow.includes('math') || subLow.includes('quant') || subLow.includes('reas')) {
          continue;
        }
      }
      const displayTitle = isHer ? cleanNursingChapterTitle(ct.title) : ct.title;
      const unitLabel = ct.pyq_frequency_label?.trim() || 'General';
      if (
        q &&
        !displayTitle.toLowerCase().includes(q) &&
        !ct.subject.toLowerCase().includes(q) &&
        !unitLabel.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = bySubject.get(ct.subject) ?? [];
      list.push({
        id: ct.id,
        subject: ct.subject,
        title: displayTitle,
        unitLabel,
        done: ct.mastery_status === 'SOLID',
        note: ct.trap_2026_note ?? undefined,
      });
      bySubject.set(ct.subject, list);
    }

    return Array.from(bySubject.entries()).map(([subject, items]) => ({
      subject,
      stake: isHer ? getHerExamStake(subject) : null,
      items,
    }));
  }, [workspaceTopics, canonicalTopics, activeWorkspaceId, isHer, query]);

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

  const handleToggleTopic = (id: string) => {
    triggerHaptic('selection');
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddSelected = () => {
    const chosen: Array<{
      subject: string;
      title: string;
      mins: number;
      note?: string;
      topicId?: string | null;
    }> = [];
    for (const grp of groupedSyllabus) {
      for (const item of grp.items) {
        if (selectedIds[item.id]) {
          chosen.push({
            subject: item.subject,
            title: item.title,
            mins: sylMins,
            note: item.note,
            topicId: item.id,
          });
        }
      }
    }
    if (chosen.length === 0) return;
    addCardsToDay(dateIso, chosen);
    triggerHaptic('success');
    onAdded?.(chosen.length);
    resetAndClose();
  };

  const handleAddCustom = () => {
    const title = customTitle.trim();
    if (!title) return;
    addCardsToDay(dateIso, [
      {
        subject: customSubject,
        title,
        mins: customMins,
        note: customNote.trim() || undefined,
      },
    ]);
    triggerHaptic('success');
    onAdded?.(1);
    resetAndClose();
  };

  const subjectPills = isHer ? HER_CUSTOM_SUBJECTS : HIS_CUSTOM_SUBJECTS;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View>
            <Text style={[styles.kicker, { color: t.inkMuted }]}>{dateIso}</Text>
            <Text style={[styles.title, { color: t.fg }]}>ADD TO DAY</Text>
          </View>
          <Pressable
            onPress={resetAndClose}
            accessibilityRole="button"
            accessibilityLabel="Close add to day"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>

        <View style={[styles.tabRow, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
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
                accessibilityState={{ selected: active }}
                style={[
                  styles.tabBtn,
                  active && { borderBottomWidth: 2.5, borderBottomColor: accent },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: active ? t.fg : t.inkMuted },
                  ]}
                >
                  {k === 'SYLLABUS' ? 'From Syllabus' : 'Custom Task'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === 'SYLLABUS' ? (
          <>
            <View style={styles.searchWrap}>
              <View style={[styles.searchBox, { borderColor: t.controlOutline, backgroundColor: t.plane }]}>
                <Search size={16} color={t.inkMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search chapter or unit..."
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="search"
                  style={[styles.searchInput, { color: t.fg }]}
                />
                {query ? (
                  <Pressable onPress={() => setQuery('')} accessibilityRole="button">
                    <X size={16} color={t.inkMuted} />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.durRow}>
                <Text style={[styles.durLabel, { color: t.inkMuted }]}>DURATION</Text>
                {SYLLABUS_MINS.map((m) => {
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
                        styles.pill,
                        {
                          borderColor: sel ? accent : t.controlOutline,
                          backgroundColor: sel ? accent : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                        {m}m
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <ScrollView style={styles.flex} contentContainerStyle={styles.listContent}>
              {groupedSyllabus.map((grp) => {
                const isOpen = query.trim().length > 0 || Boolean(expandedSubjects[grp.subject]);
                return (
                  <View
                    key={grp.subject}
                    style={[styles.subCard, { borderColor: t.hairline, backgroundColor: t.plane }]}
                  >
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        setExpandedSubjects((p) => ({ ...p, [grp.subject]: !p[grp.subject] }));
                      }}
                      accessibilityRole="button"
                      style={styles.subHeader}
                    >
                      <View style={styles.subHeaderLeft}>
                        {isOpen ? (
                          <ChevronDown size={18} color={t.fg} />
                        ) : (
                          <ChevronRight size={18} color={t.fg} />
                        )}
                        <Text style={[styles.subTitle, { color: t.fg }]}>{grp.subject}</Text>
                      </View>
                      <View style={styles.subHeaderRight}>
                        {grp.stake ? (
                          <Text
                            style={[
                              styles.stakePill,
                              {
                                color: accent,
                                borderColor: accent,
                              },
                            ]}
                          >
                            {grp.stake}
                          </Text>
                        ) : null}
                        <Text style={[styles.subCount, { color: t.inkMuted }]}>
                          {grp.items.length}
                        </Text>
                      </View>
                    </Pressable>

                    {isOpen ? (
                      <View style={[styles.subBody, { borderTopColor: t.hairline }]}>
                        {grp.items.map((item, idx) => {
                          const checked = Boolean(selectedIds[item.id]);
                          const showUnitHeader =
                            idx === 0 || grp.items[idx - 1].unitLabel !== item.unitLabel;
                          return (
                            <View key={item.id}>
                              {showUnitHeader ? (
                                <Text
                                  style={[
                                    styles.unitHeader,
                                    { color: t.inkMuted, backgroundColor: t.bg },
                                  ]}
                                >
                                  {item.unitLabel.toUpperCase()}
                                </Text>
                              ) : null}
                              <Pressable
                                onPress={() => handleToggleTopic(item.id)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked }}
                                style={[
                                  styles.topicRow,
                                  { borderTopColor: t.hairline },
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
                                  {checked ? (
                                    <Check size={14} color={t.onFill} strokeWidth={2.8} />
                                  ) : null}
                                </View>
                                <Text style={[styles.topicTitle, { color: t.fg }]}>
                                  {item.title}
                                </Text>
                                {item.done ? (
                                  <Check size={14} color={t.inkMuted} strokeWidth={2.2} />
                                ) : null}
                              </Pressable>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>

            <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
              <Pressable
                onPress={handleAddSelected}
                disabled={selectedCount === 0}
                accessibilityRole="button"
                accessibilityLabel={`Add ${selectedCount} selected chapters`}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: selectedCount > 0 ? accent : t.hairline },
                ]}
              >
                <Plus
                  size={18}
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
                    ? `ADD ${selectedCount} SELECTED (${sylMins}M EACH)`
                    : 'SELECT CHAPTERS ABOVE'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.customContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.label, { color: t.inkMuted }]}>TASK TITLE</Text>
            <TextInput
              value={customTitle}
              onChangeText={setCustomTitle}
              placeholder={
                isHer
                  ? 'e.g. College care plan, Clinical logbook, Micro viva'
                  : 'e.g. Weekly CA digest, PYQ revision notes'
              }
              placeholderTextColor={t.inkMuted}
              returnKeyType="done"
              style={[
                styles.input,
                { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.plane },
              ]}
            />

            <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>SUBJECT</Text>
            <View style={styles.pillWrap}>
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
                        borderColor: sel ? accent : t.controlOutline,
                        backgroundColor: sel ? accent : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                      {sub}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>DURATION</Text>
            <View style={styles.pillWrap}>
              {CUSTOM_MINS.map((m) => {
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
                        borderColor: sel ? accent : t.controlOutline,
                        backgroundColor: sel ? accent : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: sel ? t.onFill : t.fg }]}>
                      {m}m
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>
              NOTE (OPTIONAL)
            </Text>
            <TextInput
              value={customNote}
              onChangeText={setCustomNote}
              multiline
              placeholder="Short focus note or page numbers"
              placeholderTextColor={t.inkMuted}
              style={[
                styles.textarea,
                { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.plane },
              ]}
            />

            <Pressable
              onPress={handleAddCustom}
              disabled={!customTitle.trim()}
              accessibilityRole="button"
              accessibilityLabel="Add custom task to day"
              style={[
                styles.primaryBtn,
                {
                  marginTop: 12,
                  backgroundColor: customTitle.trim() ? accent : t.hairline,
                },
              ]}
            >
              <Plus
                size={18}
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
          </ScrollView>
        )}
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
    minHeight: 56,
    borderBottomWidth: GRID.ruleThick,
  },
  kicker: { ...TYPE.label, fontSize: 10, letterSpacing: 1 },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabRow: { flexDirection: 'row', borderBottomWidth: GRID.ruleHair },
  tabBtn: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontFamily: FONTS.bold, fontSize: 13 },
  searchWrap: { padding: 12, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 8 },
  durRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  durLabel: { ...TYPE.label, fontSize: 10, letterSpacing: 0.8, marginRight: 2 },
  pillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: FONTS.semibold, fontSize: 12 },
  listContent: { paddingHorizontal: 12, paddingBottom: 20, gap: 10 },
  subCard: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  subHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  subHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subTitle: { fontFamily: FONTS.bold, fontSize: 14, flexShrink: 1 },
  stakePill: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  subCount: { fontFamily: FONTS.semibold, fontSize: 12 },
  subBody: { borderTopWidth: GRID.ruleHair },
  unitHeader: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    borderTopWidth: GRID.ruleHair,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.8,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18 },
  footer: { padding: 14, borderTopWidth: GRID.ruleHair },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.6 },
  customContent: { padding: 16, gap: 8, paddingBottom: 32 },
  label: { ...TYPE.label, fontSize: 11, letterSpacing: 0.9 },
  input: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  textarea: {
    minHeight: 78,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
