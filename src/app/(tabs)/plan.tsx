import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileJson,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import { ManualDayBuilderSheet } from '../../components/personal/ManualDayBuilderSheet';
import { WeeklyImportSheet } from '../../components/personal/WeeklyImportSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { addDays } from '../../core/time/studyDate';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { StudyDate } from '../../types/schema';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { EMPTY_WEEKLY_CARDS, useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
const DURATION_CYCLE = [30, 45, 60, 20] as const;

function getMondayOf(dateIso: string): StudyDate {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const diffToMon = (dt.getDay() + 6) % 7;
  return addDays(dateIso as StudyDate, -diffToMon);
}

function formatDayHeading(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const wd = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mo = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${wd}, ${d} ${mo}`;
}

function formatDayNum(dateIso: string): number {
  return Number(dateIso.slice(8, 10));
}

function nextDuration(current: number): number {
  const idx = DURATION_CYCLE.indexOf(current as (typeof DURATION_CYCLE)[number]);
  if (idx < 0) return 45;
  return DURATION_CYCLE[(idx + 1) % DURATION_CYCLE.length];
}

export default function PlanScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const openEditSchedule = useModalHostStore((s) => s.openEditSchedule);

  const { todayIso } = useLiveCalendarDate();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [builderVisible, setBuilderVisible] = useState(false);
  const [importVisible, setImportVisible] = useState(false);
  const [copyVisible, setCopyVisible] = useState(false);
  const [copyTargets, setCopyTargets] = useState<Record<string, boolean>>({});

  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const selectedCards = useWeeklyStore(
    (s) => s.cardsByDate[selectedDateIso] ?? EMPTY_WEEKLY_CARDS,
  );
  const updateCard = useWeeklyStore((s) => s.updateCard);
  const removeCard = useWeeklyStore((s) => s.removeCard);
  const reorderDayCard = useWeeklyStore((s) => s.reorderDayCard);
  const copyDayToDates = useWeeklyStore((s) => s.copyDayToDates);
  const clearDay = useWeeklyStore((s) => s.clearDay);

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const profile = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm)
        : null,
    [activeWs],
  );
  const isHer = Boolean(
    profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)),
  );
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const weekStartIso = useMemo(() => {
    const mon = getMondayOf(todayIso);
    return addDays(mon, weekOffset * 7);
  }, [todayIso, weekOffset]);

  const weekDays = useMemo(() => {
    return DAY_LETTERS.map((letter, idx) => {
      const dateIso = addDays(weekStartIso, idx);
      const cards = cardsByDate[dateIso] ?? EMPTY_WEEKLY_CARDS;
      const totalMins = cards.reduce((sum, c) => sum + c.mins, 0);
      const allDone =
        cards.length > 0 &&
        cards.every((c) => c.state === 'DONE' || c.state === 'STUDIED');
      return {
        dateIso,
        letter,
        dayNum: formatDayNum(dateIso),
        count: cards.length,
        totalMins,
        allDone,
        isToday: dateIso === todayIso,
      };
    });
  }, [weekStartIso, cardsByDate, todayIso]);

  const selectedDayMeta = useMemo(() => {
    const totalMins = selectedCards.reduce((sum, c) => sum + c.mins, 0);
    const doneCount = selectedCards.filter(
      (c) => c.state === 'DONE' || c.state === 'STUDIED',
    ).length;
    const allDone = selectedCards.length > 0 && doneCount === selectedCards.length;
    return { totalMins, doneCount, allDone };
  }, [selectedCards]);

  const handleJumpThisWeek = () => {
    triggerHaptic('selection');
    setWeekOffset(0);
    setSelectedDateIso(todayIso);
  };

  const handleShiftWeek = (delta: number) => {
    triggerHaptic('selection');
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    const nextMon = addDays(getMondayOf(todayIso), nextOffset * 7);
    setSelectedDateIso(nextMon);
  };

  const handleClearDay = () => {
    if (selectedCards.length === 0) return;
    showKuonAlert(
      'Clear this day?',
      `Remove all ${selectedCards.length} cards from ${formatDayHeading(selectedDateIso)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Day',
          style: 'destructive',
          onPress: () => {
            clearDay(selectedDateIso);
            triggerHaptic('selection');
            showToastWithUndo(`Cleared ${formatDayHeading(selectedDateIso)}`);
          },
        },
      ],
    );
  };

  const handleConfirmCopy = () => {
    const targets = Object.entries(copyTargets)
      .filter(([, on]) => on)
      .map(([d]) => d);
    if (targets.length === 0) return;
    const count = copyDayToDates(selectedDateIso, targets);
    triggerHaptic('success');
    setCopyTargets({});
    setCopyVisible(false);
    showToastWithUndo(`Copied to ${count} ${count === 1 ? 'day' : 'days'}`);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.kicker, { color: t.inkMuted }]}>7-DAY WEEKLY PLAN</Text>
          <Text style={[styles.pageTitle, { color: t.fg }]}>PLAN</Text>
        </View>
        <View style={styles.headerBtns}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setImportVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Import week JSON"
            style={[styles.headBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <FileJson size={14} color={t.fg} />
            <Text style={[styles.headBtnText, { color: t.fg }]}>IMPORT</Text>
          </Pressable>
          <Pressable
            onPress={openEditSchedule}
            accessibilityRole="button"
            accessibilityLabel={isHer ? 'Edit semester and exam date' : 'Edit week and exam dates'}
            style={[styles.headBtn, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <Calendar size={14} color={t.fg} />
            <Text style={[styles.headBtnText, { color: t.fg }]}>
              {isHer ? 'DATE' : 'DATES'}
            </Text>
          </Pressable>
        </View>
      </View>

      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {/* Week Navigation Bar */}
        <View style={styles.weekNav}>
          <Pressable
            onPress={() => handleShiftWeek(-1)}
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            style={[styles.navArrow, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <ChevronLeft size={18} color={t.fg} />
          </Pressable>
          <View style={styles.weekLabelWrap}>
            <Text style={[styles.weekLabel, { color: t.fg }]}>
              {formatDayHeading(weekStartIso)} – {formatDayHeading(addDays(weekStartIso, 6))}
            </Text>
            {weekOffset !== 0 ? (
              <Pressable
                onPress={handleJumpThisWeek}
                accessibilityRole="button"
                style={[styles.jumpChip, { borderColor: accentFill }]}
              >
                <Text style={[styles.jumpChipText, { color: accentText }]}>This Week</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => handleShiftWeek(1)}
            accessibilityRole="button"
            accessibilityLabel="Next week"
            style={[styles.navArrow, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <ChevronRight size={18} color={t.fg} />
          </Pressable>
        </View>

        {/* 7-Day Week Strip (Mon–Sun) */}
        <View style={styles.stripRow}>
          {weekDays.map((day) => {
            const isSel = day.dateIso === selectedDateIso;
            return (
              <Pressable
                key={day.dateIso}
                onPress={() => {
                  triggerHaptic('selection');
                  setSelectedDateIso(day.dateIso);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${formatDayHeading(day.dateIso)}, ${day.count} cards`}
                accessibilityState={{ selected: isSel }}
                style={[
                  styles.dayPill,
                  {
                    borderColor: isSel ? accentFill : day.isToday ? t.fg : t.hairline,
                    backgroundColor: isSel ? accentFill : t.plane,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.dayLetter,
                    { color: isSel ? t.onFill : day.isToday ? accentText : t.inkMuted },
                  ]}
                >
                  {day.letter}
                </Text>
                <Text
                  style={[
                    styles.dayNum,
                    { color: isSel ? t.onFill : t.fg },
                  ]}
                >
                  {day.dayNum}
                </Text>
                <Text
                  style={[
                    styles.dayMeta,
                    { color: isSel ? t.onFill : t.inkMuted },
                  ]}
                  numberOfLines={1}
                >
                  {day.count > 0 ? `${day.count}·${day.totalMins}m` : '—'}
                </Text>
                {day.allDone ? (
                  <View
                    style={[
                      styles.doneDot,
                      { backgroundColor: isSel ? t.onFill : accentFill },
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* Selected Day Header */}
        <View style={[styles.dayHeader, { borderBottomColor: t.fg }]}>
          <View style={styles.dayHeaderLeft}>
            <Text style={[styles.dayHeading, { color: t.fg }]}>
              {formatDayHeading(selectedDateIso)}
              {selectedDateIso === todayIso ? ' · TODAY' : ''}
            </Text>
            <Text style={[styles.daySub, { color: t.inkMuted }]}>
              {selectedCards.length === 0
                ? 'No cards planned'
                : `${selectedCards.length} ${selectedCards.length === 1 ? 'card' : 'cards'} · ${selectedDayMeta.totalMins}m total${
                    selectedDayMeta.doneCount > 0 ? ` · ${selectedDayMeta.doneCount} done` : ''
                  }`}
            </Text>
          </View>
          {isHer && selectedDayMeta.allDone ? <MangaHankoStamp size={22} /> : null}
        </View>

        {/* Selected Day Card List */}
        {selectedCards.length === 0 ? (
          <View style={[styles.emptyBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>Day is open</Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              {isHer
                ? 'Add chapters from your Sem 3 syllabus or a custom college task.'
                : 'Add self-study cards manually or import your weekly JSON plan.'}
            </Text>
          </View>
        ) : (
          <View style={[styles.cardList, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            {selectedCards.map((card, idx) => {
              const isDone = card.state === 'DONE' || card.state === 'STUDIED';
              return (
                <View
                  key={card.id}
                  style={[
                    styles.cardRow,
                    idx > 0 && { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline },
                  ]}
                >
                  <View style={styles.cardMain}>
                    <Text
                      style={[
                        styles.cardTitle,
                        {
                          color: isDone ? t.inkMuted : t.fg,
                          textDecorationLine: card.state === 'DONE' ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {card.title}
                    </Text>
                    <Text style={[styles.cardMeta, { color: accentText }]}>
                      {card.subject.toUpperCase()}
                      {card.state !== 'PENDING' ? ` · ${card.state}` : ''}
                    </Text>
                    {card.note ? (
                      <Text style={[styles.cardNote, { color: t.inkMuted }]}>
                        {card.note}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.cardControls}>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        updateCard(selectedDateIso, card.id, {
                          mins: nextDuration(card.mins),
                        });
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Cycle duration, currently ${card.mins} minutes`}
                      style={[styles.durChip, { borderColor: t.controlOutline }]}
                    >
                      <Text style={[styles.durChipText, { color: t.fg }]}>{card.mins}m</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        reorderDayCard(selectedDateIso, card.id, 'UP');
                      }}
                      disabled={idx === 0}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${card.title} up`}
                      style={[styles.miniBtn, { opacity: idx === 0 ? 0.3 : 1 }]}
                    >
                      <ArrowUp size={16} color={t.fg} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        reorderDayCard(selectedDateIso, card.id, 'DOWN');
                      }}
                      disabled={idx === selectedCards.length - 1}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${card.title} down`}
                      style={[
                        styles.miniBtn,
                        { opacity: idx === selectedCards.length - 1 ? 0.3 : 1 },
                      ]}
                    >
                      <ArrowDown size={16} color={t.fg} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        removeCard(selectedDateIso, card.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${card.title}`}
                      style={styles.miniBtn}
                    >
                      <Trash2 size={15} color={t.nowText} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Action Row */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setBuilderVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add to day"
            style={[styles.primaryBtn, { backgroundColor: accentFill }]}
          >
            <Plus size={17} color={t.onFill} strokeWidth={2.5} />
            <Text style={[styles.primaryBtnText, { color: t.onFill }]}>Add to Day</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setCopyTargets({});
              setCopyVisible(true);
            }}
            disabled={selectedCards.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Copy day"
            style={[
              styles.secondaryBtn,
              {
                borderColor: t.controlOutline,
                backgroundColor: t.plane,
                opacity: selectedCards.length === 0 ? 0.4 : 1,
              },
            ]}
          >
            <Copy size={15} color={t.fg} />
            <Text style={[styles.secondaryBtnText, { color: t.fg }]}>Copy Day</Text>
          </Pressable>
          <Pressable
            onPress={handleClearDay}
            disabled={selectedCards.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Clear day"
            style={[
              styles.secondaryBtn,
              {
                borderColor: t.nowFill,
                backgroundColor: t.plane,
                opacity: selectedCards.length === 0 ? 0.4 : 1,
              },
            ]}
          >
            <Trash2 size={15} color={t.nowText} />
            <Text style={[styles.secondaryBtnText, { color: t.nowText }]}>Clear</Text>
          </Pressable>
        </View>
      </ScrollView>

      <ManualDayBuilderSheet
        visible={builderVisible}
        dateIso={selectedDateIso}
        isHer={isHer}
        accent={accentFill}
        onClose={() => setBuilderVisible(false)}
        onAdded={(count) =>
          showToastWithUndo(`Added ${count} ${count === 1 ? 'card' : 'cards'}`)
        }
      />

      <WeeklyImportSheet
        visible={importVisible}
        accent={accentFill}
        onClose={() => setImportVisible(false)}
        onSaved={({ dayCount, cardCount }) => {
          showToastWithUndo(`Imported ${cardCount} cards across ${dayCount} days`);
        }}
      />

      {/* Copy Day Modal */}
      <Modal
        visible={copyVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCopyVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setCopyVisible(false)}>
          <Pressable
            style={[styles.copySheet, { backgroundColor: t.plane, borderTopColor: t.fg }]}
            onPress={() => undefined}
          >
            <View style={[styles.copyHeader, { borderBottomColor: t.hairline }]}>
              <Text style={[styles.copyTitle, { color: t.fg }]}>
                Copy {formatDayHeading(selectedDateIso)} to:
              </Text>
              <Pressable
                onPress={() => setCopyVisible(false)}
                accessibilityRole="button"
                style={styles.closeBtn}
              >
                <X size={20} color={t.fg} />
              </Pressable>
            </View>
            <View style={styles.copyGrid}>
              {weekDays
                .filter((d) => d.dateIso !== selectedDateIso)
                .map((d) => {
                  const sel = Boolean(copyTargets[d.dateIso]);
                  return (
                    <Pressable
                      key={d.dateIso}
                      onPress={() => {
                        triggerHaptic('selection');
                        setCopyTargets((prev) => ({
                          ...prev,
                          [d.dateIso]: !prev[d.dateIso],
                        }));
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sel }}
                      style={[
                        styles.copyTargetPill,
                        {
                          borderColor: sel ? accentFill : t.controlOutline,
                          backgroundColor: sel ? accentFill : t.bg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.copyTargetText,
                          { color: sel ? t.onFill : t.fg },
                        ]}
                      >
                        {formatDayHeading(d.dateIso)}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
            <Pressable
              onPress={handleConfirmCopy}
              accessibilityRole="button"
              style={[styles.primaryBtn, { backgroundColor: accentFill, margin: 16 }]}
            >
              <Text style={[styles.primaryBtnText, { color: t.onFill }]}>
                COPY CARDS
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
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
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: GRID.ruleThick,
    gap: 8,
  },
  headerLeft: { gap: 2 },
  kicker: { ...TYPE.label, fontSize: 10, letterSpacing: 1 },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  headerBtns: { flexDirection: 'row', gap: 6 },
  headBtn: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  content: { padding: 14, paddingBottom: 32, gap: 14 },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navArrow: {
    width: 40,
    minHeight: 40,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekLabelWrap: { flex: 1, alignItems: 'center', gap: 4 },
  weekLabel: { fontFamily: FONTS.bold, fontSize: 13 },
  jumpChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  jumpChipText: { fontFamily: FONTS.bold, fontSize: 10 },
  stripRow: { flexDirection: 'row', gap: 4 },
  dayPill: {
    flex: 1,
    minHeight: 62,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 2,
    position: 'relative',
  },
  dayLetter: { fontFamily: FONTS.bold, fontSize: 10 },
  dayNum: { fontFamily: FONTS.bold, fontSize: 15 },
  dayMeta: { fontFamily: FONTS.medium, fontSize: 9 },
  doneDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: GRID.ruleThick,
    paddingBottom: 8,
  },
  dayHeaderLeft: { flex: 1, gap: 2 },
  dayHeading: { fontFamily: FONTS.bold, fontSize: 17 },
  daySub: { fontFamily: FONTS.medium, fontSize: 12 },
  emptyBox: {
    borderWidth: GRID.ruleHair,
    padding: 18,
    gap: 6,
  },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  emptySub: { ...TYPE.meta },
  cardList: { borderWidth: GRID.ruleHair },
  cardRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  cardMain: { gap: 2 },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  cardMeta: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  cardNote: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  cardControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durChip: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durChipText: { fontFamily: FONTS.bold, fontSize: 11 },
  miniBtn: {
    width: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  primaryBtn: {
    flex: 1.4,
    minHeight: 46,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
  },
  secondaryBtnText: { fontFamily: FONTS.semibold, fontSize: 12 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  copySheet: { borderTopWidth: GRID.ruleThick, paddingBottom: 16 },
  copyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 50,
    borderBottomWidth: GRID.ruleHair,
  },
  copyTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  copyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 16,
    paddingBottom: 4,
  },
  copyTargetPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyTargetText: { fontFamily: FONTS.semibold, fontSize: 12 },
});
