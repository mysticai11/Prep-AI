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
import { Check, Plus, Search, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { addDays } from '../../core/time/studyDate';
import type { WeeklyCard } from '../../core/weekly/types';
import { TRI_EXAM_TOPICS, type TriExamTopicSeed } from '../../seeds/triExam/triExamSeed';
import type { StudyDate } from '../../types/schema';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const SUBJECT_FILTERS = ['All', 'Computers', 'English', 'GA & J&K UT'] as const;
const DURATION_CYCLE = [30, 45, 60, 90] as const;

type SubjectFilter = (typeof SUBJECT_FILTERS)[number];

const ALLOWED_SUBJECTS = new Set(['Computers', 'English', 'GA & J&K UT']);

function nextDuration(mins: number): number {
  const idx = DURATION_CYCLE.indexOf(mins as (typeof DURATION_CYCLE)[number]);
  if (idx < 0) return 45;
  return DURATION_CYCLE[(idx + 1) % DURATION_CYCLE.length];
}

function makeDraftId(dateIso: string, suffix: number): string {
  return `wk_${dateIso}_${Date.now().toString(36)}_${suffix}_${Math.random().toString(36).slice(2, 6)}`;
}

function formatDayShort(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const wd = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mo = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${wd}, ${d} ${mo}`;
}

export function ManualWeekBuilderSheet({
  visible,
  weekStartIso,
  accent,
  onClose,
  onSaved,
}: {
  visible: boolean;
  weekStartIso: StudyDate;
  accent: string;
  onClose: () => void;
  onSaved?: (summary: { dayCount: number; cardCount: number }) => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const saveManualWeek = useWeeklyStore((s) => s.saveManualWeek);

  const weekDates = useMemo(
    () => DAY_LETTERS.map((_, idx) => addDays(weekStartIso, idx)),
    [weekStartIso],
  );

  const [draftDays, setDraftDays] = useState<Record<string, WeeklyCard[]>>({});
  const [activeDateIso, setActiveDateIso] = useState<string>(weekStartIso);
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) return;
    const current = useWeeklyStore.getState().cardsByDate;
    const cloned: Record<string, WeeklyCard[]> = {};
    for (const dateIso of weekDates) {
      cloned[dateIso] = (current[dateIso] ?? []).map((c) => ({ ...c }));
    }
    setDraftDays(cloned);
    setActiveDateIso(weekStartIso);
    setSubjectFilter('All');
    setQuery('');
  }, [visible, weekDates, weekStartIso]);

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const scheduledCountByTopicId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const list of Object.values(draftDays)) {
      for (const c of list) {
        if (c.topicId) {
          counts.set(c.topicId, (counts.get(c.topicId) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [draftDays]);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRI_EXAM_TOPICS.filter((tp) => {
      if (!ALLOWED_SUBJECTS.has(tp.subject)) return false;
      if (subjectFilter !== 'All' && tp.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        tp.title.toLowerCase().includes(q) ||
        tp.moduleLabel.toLowerCase().includes(q) ||
        tp.subject.toLowerCase().includes(q)
      );
    });
  }, [subjectFilter, query]);

  const activeDayCards = draftDays[activeDateIso] ?? [];

  const totals = useMemo(() => {
    let cardCount = 0;
    let dayCount = 0;
    for (const dateIso of weekDates) {
      const len = (draftDays[dateIso] ?? []).length;
      cardCount += len;
      if (len > 0) dayCount += 1;
    }
    return { cardCount, dayCount };
  }, [draftDays, weekDates]);

  const addDraftCard = (input: {
    subject: string;
    title: string;
    mins: number;
    topicId?: string | null;
    note?: string;
  }) => {
    triggerHaptic('selection');
    const now = Date.now();
    setDraftDays((prev) => {
      const list = prev[activeDateIso] ?? [];
      const card: WeeklyCard = {
        id: makeDraftId(activeDateIso, list.length),
        workspaceId: activeWorkspaceId,
        dateIso: activeDateIso,
        position: list.length,
        subject: input.subject,
        title: input.title,
        mins: input.mins,
        note: input.note,
        topicId: input.topicId ?? null,
        state: 'PENDING',
        pinned: false,
        logBlockId: null,
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, [activeDateIso]: [...list, card] };
    });
  };

  const handleAddTopic = (tp: TriExamTopicSeed) => {
    addDraftCard({
      subject: tp.subject,
      title: tp.title,
      mins: 45,
      topicId: tp.id,
      note: tp.beyondSyllabusNote,
    });
  };

  const handleCycleDuration = (cardId: string) => {
    triggerHaptic('selection');
    setDraftDays((prev) => {
      const list = prev[activeDateIso] ?? [];
      return {
        ...prev,
        [activeDateIso]: list.map((c) =>
          c.id === cardId ? { ...c, mins: nextDuration(c.mins) } : c,
        ),
      };
    });
  };

  const handleRemoveDraftCard = (cardId: string) => {
    triggerHaptic('selection');
    setDraftDays((prev) => {
      const list = prev[activeDateIso] ?? [];
      const next = list
        .filter((c) => c.id !== cardId)
        .map((c, idx) => ({ ...c, position: idx }));
      return { ...prev, [activeDateIso]: next };
    });
  };

  const handleSave = () => {
    const res = saveManualWeek(draftDays);
    const removeExternalStudyBlock = useExamStore.getState().removeExternalStudyBlock;
    for (const blkId of res.removedBlockIds) {
      removeExternalStudyBlock(blkId);
    }
    triggerHaptic('success');
    onSaved?.(res);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
            <View>
              <Text style={[styles.title, { color: t.inkPrimary }]}>Build Week</Text>
              <Text style={[styles.sub, { color: t.inkSecondary }]}>
                {formatDayShort(weekDates[0])} – {formatDayShort(weekDates[6])}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close build week"
              style={styles.closeBtn}
            >
              <X size={20} color={t.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          {/* 7-Day Selector Strip */}
          <View style={styles.stripWrap}>
            <View style={[styles.stripCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              {weekDates.map((dateIso, idx) => {
                const sel = dateIso === activeDateIso;
                const count = (draftDays[dateIso] ?? []).length;
                return (
                  <Pressable
                    key={dateIso}
                    onPress={() => {
                      triggerHaptic('selection');
                      setActiveDateIso(dateIso);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sel }}
                    style={[
                      styles.dayPill,
                      {
                        backgroundColor: sel ? accent : 'transparent',
                        borderColor: sel ? accent : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.dayLetter, { color: sel ? t.onFill : t.inkSecondary }]}>
                      {DAY_LETTERS[idx]}
                    </Text>
                    <Text style={[styles.dayNum, { color: sel ? t.onFill : t.inkPrimary }]}>
                      {Number(dateIso.slice(8, 10))}
                    </Text>
                    <Text style={[styles.dayCount, { color: sel ? t.onFill : t.inkSecondary }]}>
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {/* Active Day Staged Cards */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>
                {formatDayShort(activeDateIso)} · {activeDayCards.length}{' '}
                {activeDayCards.length === 1 ? 'card' : 'cards'}
              </Text>
              <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                {activeDayCards.length === 0 ? (
                  <Text style={[styles.emptyHint, { color: t.inkSecondary }]}>
                    Tap + on any syllabus topic below to add it here.
                  </Text>
                ) : (
                  activeDayCards.map((card, idx) => {
                    const isLockedDone = card.state === 'DONE' || card.state === 'STUDIED';
                    return (
                      <View
                        key={card.id}
                        style={[
                          styles.stagedRow,
                          idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                          isLockedDone && { backgroundColor: t.successSoft },
                        ]}
                      >
                        <View style={styles.stagedText}>
                          <Text
                            style={[
                              styles.stagedTitle,
                              {
                                color: isLockedDone ? t.inkSecondary : t.inkPrimary,
                                textDecorationLine: card.state === 'DONE' ? 'line-through' : 'none',
                              },
                            ]}
                            numberOfLines={1}
                          >
                            {card.title}
                          </Text>
                          <Text style={[styles.stagedMeta, { color: t.inkSecondary }]}>
                            {card.subject}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => handleCycleDuration(card.id)}
                          disabled={isLockedDone}
                          accessibilityRole="button"
                          style={[styles.durPill, { borderColor: t.borderHairline, backgroundColor: t.bgPaper }]}
                        >
                          <Text style={[styles.durText, { color: t.inkPrimary }]}>
                            {card.mins}m
                          </Text>
                        </Pressable>
                        {isLockedDone ? (
                          <View style={styles.doneIconWrap}>
                            <Check size={15} color={t.success} strokeWidth={2.5} />
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => handleRemoveDraftCard(card.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${card.title}`}
                            style={styles.removeBtn}
                          >
                            <X size={16} color={t.inkSecondary} strokeWidth={2} />
                          </Pressable>
                        )}
                      </View>
                    );
                  })
                )}
              </View>

              {/* Quick Sunday / utility chips */}
              <View style={styles.quickChips}>
                <Pressable
                  onPress={() =>
                    addDraftCard({
                      subject: 'Revision',
                      title: 'Weekly revision & MCQs',
                      mins: 45,
                      note: 'Review this week notes and traps',
                    })
                  }
                  accessibilityRole="button"
                  style={[styles.quickChip, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}
                >
                  <Plus size={13} color={accent} strokeWidth={2.4} />
                  <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                    Revision (45m)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    addDraftCard({
                      subject: 'CA digest',
                      title: 'Weekly CA digest',
                      mins: 45,
                      note: 'J&K UT, schemes, ISRO, indexes, awards, appointments',
                    })
                  }
                  accessibilityRole="button"
                  style={[styles.quickChip, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}
                >
                  <Plus size={13} color={accent} strokeWidth={2.4} />
                  <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                    CA digest (45m)
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Syllabus Picker (Computers, English, GA & J&K UT only) */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>
                Pick from syllabus
              </Text>
              <View style={styles.filterRow}>
                {SUBJECT_FILTERS.map((sub) => {
                  const sel = subjectFilter === sub;
                  return (
                    <Pressable
                      key={sub}
                      onPress={() => {
                        triggerHaptic('selection');
                        setSubjectFilter(sub);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: sel ? accent : t.bgSurface,
                          borderColor: sel ? accent : t.borderHairline,
                        },
                      ]}
                    >
                      <Text style={[styles.filterText, { color: sel ? t.onFill : t.inkPrimary }]}>
                        {sub}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.searchBox, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                <Search size={16} color={t.inkSecondary} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search syllabus topic"
                  placeholderTextColor={t.inkSecondary}
                  style={[styles.searchInput, { color: t.inkPrimary }]}
                />
                {query ? (
                  <Pressable onPress={() => setQuery('')} accessibilityRole="button">
                    <X size={16} color={t.inkSecondary} />
                  </Pressable>
                ) : null}
              </View>

              <View style={[styles.paperCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                {filteredTopics.map((tp, idx) => {
                  const weekCount = scheduledCountByTopicId.get(tp.id) ?? 0;
                  const learned = Boolean(doneById.get(tp.id));
                  return (
                    <View
                      key={tp.id}
                      style={[
                        styles.topicRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                      ]}
                    >
                      <View style={styles.topicText}>
                        <Text style={[styles.topicTitle, { color: t.inkPrimary }]}>
                          {tp.title}
                        </Text>
                        <Text style={[styles.topicMeta, { color: t.inkSecondary }]}>
                          {tp.subject} · {tp.moduleLabel}
                        </Text>
                      </View>
                      {learned ? (
                        <Check size={14} color={t.success} strokeWidth={2.5} />
                      ) : null}
                      {weekCount > 0 ? (
                        <View style={[styles.countBadge, { backgroundColor: t.accentSoft }]}>
                          <Text style={[styles.countBadgeText, { color: t.actionText }]}>
                            ×{weekCount}
                          </Text>
                        </View>
                      ) : null}
                      <Pressable
                        onPress={() => handleAddTopic(tp)}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${tp.title} to ${formatDayShort(activeDateIso)}`}
                        style={[styles.addTopicBtn, { borderColor: t.borderHairline, backgroundColor: t.bgPaper }]}
                      >
                        <Plus size={16} color={accent} strokeWidth={2.4} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Fixed Footer */}
          <View style={[styles.footer, { backgroundColor: t.bgPaper, borderTopColor: t.borderHairline }]}>
            <Text style={[styles.footerMeta, { color: t.inkSecondary }]}>
              {totals.cardCount} {totals.cardCount === 1 ? 'card' : 'cards'} across {totals.dayCount}{' '}
              {totals.dayCount === 1 ? 'day' : 'days'}
            </Text>
            <Pressable
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save week"
              style={[styles.saveBtn, { backgroundColor: accent }]}
            >
              <Text style={[styles.saveBtnText, { color: t.onFill }]}>Save Week</Text>
            </Pressable>
          </View>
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
  title: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.3 },
  sub: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  stripWrap: { paddingHorizontal: GRID.outerMargin, paddingTop: 12, paddingBottom: 6 },
  stripCard: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  dayPill: {
    flex: 1,
    minHeight: 56,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dayLetter: { fontFamily: FONTS.medium, fontSize: 10 },
  dayNum: { fontFamily: FONTS.semibold, fontSize: 14, fontVariant: ['tabular-nums'] },
  dayCount: { fontFamily: FONTS.regular, fontSize: 10, fontVariant: ['tabular-nums'] },
  content: { paddingHorizontal: GRID.outerMargin, paddingTop: 8, paddingBottom: 24, gap: 16 },
  sectionBlock: { gap: 8 },
  sectionLabel: { fontFamily: FONTS.semibold, fontSize: 12, fontVariant: ['tabular-nums'] },
  paperCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  emptyHint: { fontFamily: FONTS.regular, fontSize: 13, padding: 14 },
  stagedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 48,
    gap: 8,
  },
  stagedText: { flex: 1, gap: 1 },
  stagedTitle: { fontFamily: FONTS.medium, fontSize: 14 },
  stagedMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  durPill: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durText: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  doneIconWrap: { width: 32, alignItems: 'center', justifyContent: 'center' },
  removeBtn: { width: 32, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  quickChips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  quickChipText: { fontFamily: FONTS.medium, fontSize: 12 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.medium, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14 },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 50,
    gap: 8,
  },
  topicText: { flex: 1, gap: 1 },
  topicTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19 },
  topicMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  countBadgeText: { fontFamily: FONTS.semibold, fontSize: 11, fontVariant: ['tabular-nums'] },
  addTopicBtn: {
    width: 36,
    minHeight: 36,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 8,
  },
  footerMeta: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
