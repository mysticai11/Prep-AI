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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, Plus, Search, X } from 'lucide-react-native';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { NursingUnitAccordionPicker } from './NursingUnitAccordionPicker';
import {
  buildHerSemesterCatalog,
  buildHisSelfStudyCatalog,
} from '../../core/catalog/personalCatalog';
import type { TriExamId } from '../../core/onboarding/onboardingGuard';
import { triggerHaptic } from '../../core/native/haptics';
import { addDays } from '../../core/time/studyDate';
import type { WeeklyCard } from '../../core/weekly/types';
import {
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const HIS_FILTERS = ['All', 'Computers', 'English', 'GA & J&K UT', 'Quant & Maths'] as const;
const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'ALL 4' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'CONST' },
];
const DURATION_CYCLE = [30, 45, 60, 90] as const;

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

function formatMinsCompact(totalMins: number): string {
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

interface PickerTopicItem {
  id: string;
  subject: string;
  title: string;
  meta: string;
  defaultMins: number;
  note?: string;
  stakePill?: string;
}

export function ManualWeekBuilderSheet({
  visible,
  weekStartIso,
  isHer,
  nursingSemester = 3,
  accent,
  onClose,
  onSaved,
  onOpenPresets,
}: {
  visible: boolean;
  weekStartIso: string;
  isHer?: boolean;
  nursingSemester?: NursingSemesterNumber;
  accent: string;
  onClose: () => void;
  onSaved?: (summary: { dayCount: number; cardCount: number }) => void;
  onOpenPresets?: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const saveManualWeek = useWeeklyStore((s) => s.saveManualWeek);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStartIso as StudyDate, i)),
    [weekStartIso],
  );

  const [activeDateIso, setActiveDateIso] = useState(weekStartIso);
  const [draftDays, setDraftDays] = useState<Record<string, WeeklyCard[]>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | TriExamId>('ALL');
  const [remainingOnly, setRemainingOnly] = useState(false);
  const [query, setQuery] = useState('');

  const initializedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!visible) {
      initializedKeyRef.current = null;
      return;
    }
    const initKey = `${weekStartIso}:${isHer ? 'her' : 'his'}`;
    if (initializedKeyRef.current === initKey) return;
    initializedKeyRef.current = initKey;
    const seeded: Record<string, WeeklyCard[]> = {};
    for (const dateIso of weekDates) {
      seeded[dateIso] = (cardsByDate[dateIso] ?? []).map((c) => ({ ...c }));
    }
    setDraftDays(seeded);
    setActiveDateIso(weekStartIso);
    setSubjectFilter('All');
    setRemainingOnly(false);
    setQuery('');
    setIsDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, weekDates, weekStartIso]);

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const herFilters = useMemo(
    () =>
      isHer
        ? ['All', ...getNursingSemesterSeed(nursingSemester).courses.map((c) => c.shortLabel)]
        : [],
    [isHer, nursingSemester],
  );

  const herCatalog = useMemo(() => {
    if (!isHer) return [];
    const full = buildHerSemesterCatalog(nursingSemester, canonicalTopics);
    return subjectFilter === 'All'
      ? full
      : full.filter((c) => c.subjectShort === subjectFilter);
  }, [isHer, nursingSemester, canonicalTopics, subjectFilter]);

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

  const allPickerItems: PickerTopicItem[] = useMemo(() => {
    if (isHer) return [];
    return buildHisSelfStudyCatalog({ examFilter: hisExamFilter, canonicalTopics }).flatMap(
      (grp) =>
        grp.items.map((it) => ({
          id: it.id,
          subject: it.subject,
          title: it.title,
          meta: it.meta,
          defaultMins: it.mins,
          note: it.note,
        })),
    );
  }, [isHer, hisExamFilter, canonicalTopics]);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPickerItems.filter((item) => {
      if (subjectFilter !== 'All' && item.subject !== subjectFilter) return false;
      if (remainingOnly && doneById.get(item.id)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q)
      );
    });
  }, [allPickerItems, subjectFilter, remainingOnly, doneById, query]);

  const activeDayCards = draftDays[activeDateIso] ?? [];
  const activeDayMins = useMemo(
    () => activeDayCards.reduce((sum, c) => sum + c.mins, 0),
    [activeDayCards],
  );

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
    setIsDirty(true);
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

  const handleCycleDuration = (cardId: string) => {
    triggerHaptic('selection');
    setIsDirty(true);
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
    setIsDirty(true);
    setDraftDays((prev) => {
      const list = prev[activeDateIso] ?? [];
      const next = list
        .filter((c) => c.id !== cardId)
        .map((c, idx) => ({ ...c, position: idx }));
      return { ...prev, [activeDateIso]: next };
    });
  };

  const handleRequestClose = () => {
    if (!isDirty) {
      onClose();
      return;
    }
    showKuonAlert(
      'Discard unsaved week?',
      'You made changes to this week. Close without saving?',
      [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onClose },
      ],
    );
  };

  const handleSave = () => {
    const res = saveManualWeek(draftDays);
    const removeExternalStudyBlock = useExamStore.getState().removeExternalStudyBlock;
    for (const blkId of res.removedBlockIds) {
      removeExternalStudyBlock(blkId);
    }
    triggerHaptic('success');
    setIsDirty(false);
    onSaved?.({ dayCount: res.dayCount, cardCount: res.cardCount });
    onClose();
  };

  const accentIcon = t.isDark ? (isHer ? t.nowText : t.actionText) : accent;
  const subjectFilters = isHer ? herFilters : HIS_FILTERS;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleRequestClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>BUILD WEEK</Text>
              <Text style={[styles.sub, { color: t.inkMuted }]}>
                Tap a day, then add topics or pick a preset
              </Text>
            </View>
            {onOpenPresets ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  onOpenPresets();
                }}
                accessibilityRole="button"
                style={[styles.presetsBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
              >
                <Text style={[styles.presetsBtnText, { color: t.fg }]}>PRESETS</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleRequestClose}
              accessibilityRole="button"
              accessibilityLabel="Close build week"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accent} height={8} rows={2} opacity={0.18} />

          {/* 7-Day Selector Strip */}
          <View style={styles.stripWrap}>
            <View
              style={[
                styles.stripCard,
                { backgroundColor: t.plane, borderColor: t.fg },
              ]}
            >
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
                      idx > 0 && { borderLeftWidth: 1, borderLeftColor: t.hairline },
                      {
                        backgroundColor: sel ? accent : t.bg,
                      },
                    ]}
                  >
                    <Text style={[styles.dayLetter, { color: sel ? t.onFill : t.inkMuted }]}>
                      {DAY_LETTERS[idx]}
                    </Text>
                    <Text style={[styles.dayNum, { color: sel ? t.onFill : t.fg }]}>
                      {Number(dateIso.slice(8, 10))}
                    </Text>
                    <Text style={[styles.dayCount, { color: sel ? t.onFill : count > 0 ? t.fg : t.inkMuted }]}>
                      {count > 0 ? count : '—'}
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
                {activeDayCards.length === 1 ? 'task' : 'tasks'}
                {activeDayMins > 0 ? ` · ${formatMinsCompact(activeDayMins)}` : ''}
              </Text>
              <View
                style={[
                  styles.paperCard,
                  { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                ]}
              >
                {activeDayCards.length === 0 ? (
                  <Text style={[styles.emptyHint, { color: t.inkSecondary }]}>
                    Tap + on any topic below to add it to this day.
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
                          style={[
                            styles.durPill,
                            { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                          ]}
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

              {/* Quick utility chips */}
              <View style={styles.quickChips}>
                {isHer ? (
                  <>
                    <Pressable
                      onPress={() =>
                        addDraftCard({
                          subject: 'General',
                          title: 'Revision',
                          mins: 30,
                          note: 'Quick recap of key points and diagrams',
                        })
                      }
                      accessibilityRole="button"
                      style={[
                        styles.quickChip,
                        { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                      ]}
                    >
                      <Plus size={13} color={accentIcon} strokeWidth={2.4} />
                      <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                        Revision · 30m
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        addDraftCard({
                          subject: 'General',
                          title: 'Care Plan / Practical',
                          mins: 45,
                        })
                      }
                      accessibilityRole="button"
                      style={[
                        styles.quickChip,
                        { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                      ]}
                    >
                      <Plus size={13} color={accentIcon} strokeWidth={2.4} />
                      <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                        Care Plan · 45m
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        addDraftCard({
                          subject: 'General',
                          title: 'Class Test Prep',
                          mins: 45,
                        })
                      }
                      accessibilityRole="button"
                      style={[
                        styles.quickChip,
                        { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                      ]}
                    >
                      <Plus size={13} color={accentIcon} strokeWidth={2.4} />
                      <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                        Class Test Prep · 45m
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <>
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
                      style={[
                        styles.quickChip,
                        { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                      ]}
                    >
                      <Plus size={13} color={accentIcon} strokeWidth={2.4} />
                      <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                        Revision · 45m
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
                      style={[
                        styles.quickChip,
                        { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                      ]}
                    >
                      <Plus size={13} color={accentIcon} strokeWidth={2.4} />
                      <Text style={[styles.quickChipText, { color: t.inkPrimary }]}>
                        CA digest · 45m
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            </View>

            {/* Syllabus Picker */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>
                Pick from syllabus
              </Text>
              <View style={styles.filterRow}>
                {subjectFilters.map((sub) => {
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
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    setRemainingOnly((v) => !v);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: remainingOnly }}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: remainingOnly ? t.accentSoft : t.bgSurface,
                      borderColor: remainingOnly ? accentIcon : t.borderHairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: remainingOnly ? accentIcon : t.inkSecondary },
                    ]}
                  >
                    Remaining only
                  </Text>
                </Pressable>
              </View>

                {!isHer ? (
                  <View style={styles.filterRow}>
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
                            {f.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View
                  style={[
                    styles.searchBox,
                    { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                  ]}
                >
                  <Search size={16} color={t.inkSecondary} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search topic or unit"
                    placeholderTextColor={t.inkSecondary}
                    returnKeyType="search"
                    style={[styles.searchInput, { color: t.inkPrimary }]}
                  />
                  {query ? (
                    <Pressable onPress={() => setQuery('')} accessibilityRole="button">
                      <X size={16} color={t.inkSecondary} />
                    </Pressable>
                  ) : null}
                </View>

              {isHer ? (
                <NursingUnitAccordionPicker
                  catalog={herCatalog}
                  doneById={doneById}
                  selectedIds={{}}
                  mode="ADD"
                  searchQuery={query}
                  remainingOnly={remainingOnly}
                  scheduledCountByTopicId={scheduledCountByTopicId}
                  accentFill={accent}
                  accentText={accentIcon}
                  onToggleTopic={() => undefined}
                  onToggleUnit={() => undefined}
                  onTapItem={(_unit, item) =>
                    addDraftCard({
                      subject: item.subject,
                      title: item.title,
                      mins: item.mins,
                      topicId: item.id,
                      note: item.note,
                    })
                  }
                />
              ) : (
              <View
                style={[
                  styles.paperCard,
                  { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
                ]}
              >
                {filteredTopics.length === 0 ? (
                  <Text style={[styles.emptyHint, { color: t.inkSecondary }]}>
                    No topics match this filter.
                  </Text>
                ) : (
                  filteredTopics.map((item, idx) => {
                    const weekCount = scheduledCountByTopicId.get(item.id) ?? 0;
                    const learned = Boolean(doneById.get(item.id));
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.topicRow,
                          idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                        ]}
                      >
                        <View style={styles.topicText}>
                          <Text style={[styles.topicTitle, { color: t.inkPrimary }]}>
                            {item.title}
                          </Text>
                          <View style={styles.topicMetaRow}>
                            <Text style={[styles.topicMeta, { color: t.inkSecondary }]}>
                              {item.subject} · {item.meta}
                            </Text>
                            {item.stakePill ? (
                              <View style={[styles.stakeBadge, { backgroundColor: t.bgSubtle }]}>
                                <Text style={[styles.stakeBadgeText, { color: accentIcon }]}>
                                  {item.stakePill}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                        {learned ? (
                          <Check size={14} color={t.success} strokeWidth={2.5} />
                        ) : null}
                        {weekCount > 0 ? (
                          <View style={[styles.countBadge, { backgroundColor: t.accentSoft }]}>
                            <Text style={[styles.countBadgeText, { color: accentIcon }]}>
                              ×{weekCount}
                            </Text>
                          </View>
                        ) : null}
                        <Pressable
                          onPress={() =>
                            addDraftCard({
                              subject: item.subject,
                              title: item.title,
                              mins: item.defaultMins,
                              topicId: item.id,
                              note: item.note,
                            })
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Add ${item.title} to ${formatDayShort(activeDateIso)}`}
                          style={[
                            styles.addTopicBtn,
                            { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                          ]}
                        >
                          <Plus size={16} color={accentIcon} strokeWidth={2.4} />
                        </Pressable>
                      </View>
                    );
                  })
                )}
              </View>
              )}
            </View>
          </ScrollView>

          {/* Fixed Footer */}
          <View
            style={[
              styles.footer,
              { backgroundColor: t.bgPaper, borderTopColor: t.borderHairline },
            ]}
          >
            <Text style={[styles.footerMeta, { color: t.inkSecondary }]}>
              {totals.cardCount} {totals.cardCount === 1 ? 'task' : 'tasks'} across{' '}
              {totals.dayCount} {totals.dayCount === 1 ? 'day' : 'days'}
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
    minHeight: 58,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, letterSpacing: 0.5 },
  sub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  presetsBtn: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetsBtnText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  closeBtn: { width: GRID.touchMin, minHeight: GRID.touchMin, alignItems: 'center', justifyContent: 'center' },
  stripWrap: { paddingHorizontal: GRID.outerMargin, paddingTop: 12, paddingBottom: 6 },
  stripCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  dayPill: {
    flex: 1,
    minHeight: 58,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dayLetter: { fontFamily: FONTS.bold, fontSize: 10 },
  dayNum: { fontFamily: FONTS.condensed, fontSize: 18, fontVariant: ['tabular-nums'] },
  dayCount: { fontFamily: FONTS.bold, fontSize: 10, fontVariant: ['tabular-nums'] },
  content: { paddingHorizontal: GRID.outerMargin, paddingTop: 8, paddingBottom: 24, gap: 16 },
  sectionBlock: { gap: 8 },
  sectionLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  paperCard: { borderRadius: RADIUS.none, borderWidth: 1.5, overflow: 'hidden' },
  emptyHint: { fontFamily: FONTS.regular, fontSize: 13, padding: 14 },
  stagedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 50,
    gap: 8,
  },
  stagedText: { flex: 1, gap: 2 },
  stagedTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  stagedMeta: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.4 },
  durPill: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durText: { fontFamily: FONTS.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  doneIconWrap: { width: 40, alignItems: 'center', justifyContent: 'center' },
  removeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  quickChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
  },
  quickChipText: { fontFamily: FONTS.semibold, fontSize: 12 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: 11,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.3 },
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
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 54,
    gap: 8,
  },
  topicText: { flex: 1, gap: 2 },
  topicTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  topicMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  topicMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  stakeBadge: { borderRadius: RADIUS.none, paddingHorizontal: 6, paddingVertical: 1 },
  stakeBadgeText: { fontFamily: FONTS.bold, fontSize: 10 },
  countBadge: { borderRadius: RADIUS.none, paddingHorizontal: 7, paddingVertical: 2 },
  countBadgeText: { fontFamily: FONTS.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  addTopicBtn: {
    width: 44,
    minHeight: 44,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 2,
    gap: 12,
  },
  footerMeta: { fontFamily: FONTS.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  saveBtn: {
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.condensed, fontSize: 19, letterSpacing: 0.9 },
});
