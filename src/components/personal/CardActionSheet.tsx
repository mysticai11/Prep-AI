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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CalendarArrowUp,
  Check,
  Pencil,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react-native';
import { SimpleCalendarPicker } from '../primitives/SimpleCalendarPicker';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import { getNursingCourseStake } from '../../seeds/nursing/nursingIdBridge';
import {
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const MIN_PRESETS = [30, 45, 60, 90] as const;
const HIS_SUBJECT_CHIPS = ['Computers', 'English', 'GA & J&K UT', 'Quant & Maths', 'Revision', 'General'] as const;

const TRI_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));

export function CardActionSheet({
  card,
  accent,
  isHer,
  nursingSemester = 3,
  onSetState,
  onSaveEdit,
  onRemove,
  onMoveToTomorrow,
  onMoveToDate,
  onMoveUp,
  onMoveDown,
  onClose,
}: {
  card: WeeklyCard | null;
  accent: string;
  isHer?: boolean;
  nursingSemester?: NursingSemesterNumber;
  onSetState: (card: WeeklyCard, state: WeeklyCardState) => void;
  onSaveEdit: (
    card: WeeklyCard,
    patch: { title?: string; subject?: string; mins: number; note?: string },
  ) => void;
  onRemove: (card: WeeklyCard) => void;
  onMoveToTomorrow?: (card: WeeklyCard) => void;
  onMoveToDate?: (card: WeeklyCard, toDateIso: string) => void;
  onMoveUp?: (card: WeeklyCard) => void;
  onMoveDown?: (card: WeeklyCard) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const insets = useSafeAreaInsets();
  const { todayIso } = useLiveCalendarDate();

  const [editing, setEditing] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [subjectDraft, setSubjectDraft] = useState('');
  const [minsDraft, setMinsDraft] = useState(45);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (card) {
      setEditing(false);
      setPickingDate(false);
      setTitleDraft(card.title);
      setSubjectDraft(card.subject);
      setMinsDraft(card.mins);
      setNoteDraft(card.note ?? '');
    }
  }, [card]);

  const contextInfo = useMemo(() => {
    if (!card) return { label: '', text: '', stakePill: null as string | null };
    if (isHer) {
      const stake = getNursingCourseStake(nursingSemester, card.subject);
      return {
        label: stake ? stake.subjectName : 'Unit / Focus',
        text: card.note?.trim() || stake?.stakeDetail || '',
        stakePill: stake?.stakePill ?? null,
      };
    }
    const seed = card.topicId ? TRI_BY_ID.get(card.topicId) : undefined;
    return {
      label: 'Key facts & traps',
      text: card.note?.trim() || seed?.beyondSyllabusNote || '',
      stakePill: null,
    };
  }, [card, isHer, nursingSemester]);

  const herSubjectChips = useMemo(
    () =>
      isHer
        ? [...getNursingSemesterSeed(nursingSemester).courses.map((c) => c.shortLabel), 'General']
        : [],
    [isHer, nursingSemester],
  );

  if (!card) return null;
  const isDone = card.state === 'DONE';
  const isStudied = card.state === 'STUDIED';
  const isSkipped = card.state === 'SKIPPED';
  const subjectChips = isHer ? herSubjectChips : HIS_SUBJECT_CHIPS;
  const accentTextColor = t.isDark ? (isHer ? t.nowText : t.actionText) : accent;

  const isEditDirty =
    editing &&
    (titleDraft.trim() !== card.title ||
      subjectDraft.trim() !== card.subject ||
      minsDraft !== card.mins ||
      noteDraft.trim() !== (card.note ?? '').trim());

  const handleRequestClose = () => {
    if (isEditDirty) {
      showKuonAlert('Discard edits?', 'Unsaved changes to this task will be lost.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { setEditing(false); onClose(); } },
      ]);
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={Boolean(card)}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleRequestClose}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleRequestClose}
            accessibilityLabel="Close task options"
          />
          <View
            style={[
              styles.sheet,
              { backgroundColor: t.bg, borderTopColor: t.fg },
            ]}
          >
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.headerText}>
                <View style={styles.kickerRow}>
                  <Text style={[styles.kicker, { color: accentTextColor }]}>
                    {card.subject.toUpperCase()} · {card.mins}M
                  </Text>
                  {contextInfo.stakePill ? (
                    <View
                      style={[
                        styles.stakePill,
                        { backgroundColor: t.bgSubtle, borderColor: t.fg },
                      ]}
                    >
                      <Text style={[styles.stakeText, { color: accentTextColor }]}>
                        {contextInfo.stakePill}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.title, { color: t.fg }]}>{card.title}</Text>
              </View>
              <Pressable
                onPress={handleRequestClose}
                accessibilityRole="button"
                accessibilityLabel="Close task options"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2.2} />
              </Pressable>
            </View>
            <MangaHalftoneBand color={accent} height={8} rows={2} opacity={0.18} />

            <ScrollView
              contentContainerStyle={[
                styles.body,
                { paddingBottom: editing ? 16 : Math.max(insets.bottom, 16) + 12 },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {contextInfo.text && !editing && !pickingDate ? (
                <View
                  style={[
                    styles.factsBox,
                    {
                      backgroundColor: t.plane,
                      borderColor: t.hairline,
                      borderLeftColor: accent,
                    },
                  ]}
                >
                  <Text style={[styles.factsLabel, { color: accentTextColor }]}>
                    {contextInfo.label.toUpperCase()}
                  </Text>
                  <Text style={[styles.factsText, { color: t.fg }]}>
                    {contextInfo.text}
                  </Text>
                </View>
              ) : null}

              {editing ? (
                <View style={styles.editWrap}>
                  <Text style={[styles.label, { color: t.inkSecondary }]}>Task name</Text>
                  <TextInput
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    placeholder="What to study"
                    placeholderTextColor={t.inkSecondary}
                    returnKeyType="done"
                    style={[
                      styles.singleInput,
                      {
                        color: t.inkPrimary,
                        borderColor: t.borderHairline,
                        backgroundColor: t.bgPaper,
                      },
                    ]}
                  />

                  <Text style={[styles.label, { color: t.inkSecondary, marginTop: 4 }]}>Subject</Text>
                  <View style={styles.pillRow}>
                    {subjectChips.map((sub) => {
                      const sel = subjectDraft === sub;
                      return (
                        <Pressable
                          key={sub}
                          onPress={() => setSubjectDraft(sub)}
                          accessibilityRole="button"
                          style={[
                            styles.pill,
                            {
                              borderColor: sel ? accent : t.borderHairline,
                              backgroundColor: sel ? accent : t.bgPaper,
                            },
                          ]}
                        >
                          <Text style={[styles.pillText, { color: sel ? t.onFill : t.inkPrimary }]}>
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.label, { color: t.inkSecondary, marginTop: 4 }]}>Duration</Text>
                  <View style={styles.pillRow}>
                    {MIN_PRESETS.map((m) => {
                      const sel = minsDraft === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setMinsDraft(m)}
                          accessibilityRole="button"
                          style={[
                            styles.pill,
                            {
                              borderColor: sel ? accent : t.borderHairline,
                              backgroundColor: sel ? accent : t.bgPaper,
                            },
                          ]}
                        >
                          <Text style={[styles.pillText, { color: sel ? t.onFill : t.inkPrimary }]}>
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.label, { color: t.inkSecondary, marginTop: 4 }]}>Note</Text>
                  <TextInput
                    value={noteDraft}
                    onChangeText={setNoteDraft}
                    placeholder="Optional note or reminder"
                    placeholderTextColor={t.inkMuted}
                    multiline
                    style={[
                      styles.input,
                      {
                        color: t.fg,
                        borderColor: t.fg,
                        backgroundColor: t.plane,
                      },
                    ]}
                  />
                </View>
              ) : pickingDate && onMoveToDate ? (
                <View style={styles.editWrap}>
                  <Text style={[styles.label, { color: t.inkSecondary }]}>
                    Pick a day to move this task to
                  </Text>
                  <SimpleCalendarPicker
                    selectedDate={card.dateIso}
                    minDate={todayIso}
                    accentColor={accent}
                    onSelectDate={(iso) => {
                      if (iso === card.dateIso) {
                        triggerHaptic('selection');
                        showToastWithUndo('Already on that day');
                        setPickingDate(false);
                        onClose();
                        return;
                      }
                      onMoveToDate(card, iso);
                      setPickingDate(false);
                      onClose();
                    }}
                  />
                  <Pressable
                    onPress={() => setPickingDate(false)}
                    accessibilityRole="button"
                    style={[styles.actionRowBtn, { borderColor: t.borderHairline, backgroundColor: t.bgPaper }]}
                  >
                    <Text style={[styles.actionRowText, { color: t.inkPrimary }]}>Back</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.actions}>
                  {/* Primary 3-way layman-clear status buttons */}
                  <Pressable
                    onPress={() => {
                      onSetState(card, isDone ? 'PENDING' : 'DONE');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.statusCard,
                      {
                        backgroundColor: isDone ? t.plane : accent,
                        borderColor: isDone ? t.fg : accent,
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <Check
                      size={18}
                      color={isDone ? t.fg : t.onFill}
                      strokeWidth={2.4}
                    />
                    <View style={styles.statusTextCol}>
                      <Text style={[styles.statusTitle, { color: isDone ? t.fg : t.onFill }]}>
                        {isDone ? 'MARK NOT DONE YET' : 'MARK FINISHED'}
                      </Text>
                      <Text
                        style={[
                          styles.statusSub,
                          { color: isDone ? t.inkMuted : t.onFill, opacity: isDone ? 1 : 0.88 },
                        ]}
                      >
                        {isDone
                          ? 'Moves it back to your active list'
                          : 'Completes task & updates syllabus'}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onSetState(card, isStudied ? 'PENDING' : 'STUDIED');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.statusCard,
                      {
                        backgroundColor: isStudied ? t.accentSoft : t.plane,
                        borderColor: isStudied ? accent : t.fg,
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <BookOpen size={17} color={isStudied ? accentTextColor : t.fg} strokeWidth={2} />
                    <View style={styles.statusTextCol}>
                      <Text style={[styles.statusTitle, { color: isStudied ? accentTextColor : t.fg }]}>
                        {isStudied ? 'UNDO STUDIED PART' : 'STUDIED PART'}
                      </Text>
                      <Text style={[styles.statusSub, { color: t.inkMuted }]}>
                        Logs today, keeps chapter open
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onSetState(card, isSkipped ? 'PENDING' : 'SKIPPED');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[
                      styles.statusCard,
                      {
                        backgroundColor: isSkipped ? t.bgSubtle : t.plane,
                        borderColor: t.hairline,
                        borderWidth: 1.5,
                      },
                    ]}
                  >
                    <SkipForward size={17} color={t.inkMuted} strokeWidth={1.9} />
                    <View style={styles.statusTextCol}>
                      <Text style={[styles.statusTitle, { color: t.fg }]}>
                        {isSkipped ? 'RESTORE TO LIST' : 'SKIP TODAY'}
                      </Text>
                      <Text style={[styles.statusSub, { color: t.inkMuted }]}>
                        Leaves chapter for later
                      </Text>
                    </View>
                  </Pressable>

                  {onMoveUp || onMoveDown ? (
                    <View style={styles.rowBtns}>
                      <Pressable
                        onPress={() => {
                          onMoveUp?.(card);
                          onClose();
                        }}
                        disabled={!onMoveUp}
                        accessibilityRole="button"
                        style={[
                          styles.secondaryBtn,
                          { borderColor: t.fg, backgroundColor: t.plane, opacity: onMoveUp ? 1 : 0.35 },
                        ]}
                      >
                        <ArrowUp size={16} color={t.fg} strokeWidth={2} />
                        <Text style={[styles.secondaryBtnText, { color: t.fg }]}>Move up</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          onMoveDown?.(card);
                          onClose();
                        }}
                        disabled={!onMoveDown}
                        accessibilityRole="button"
                        style={[
                          styles.secondaryBtn,
                          { borderColor: t.fg, backgroundColor: t.plane, opacity: onMoveDown ? 1 : 0.35 },
                        ]}
                      >
                        <ArrowDown size={16} color={t.fg} strokeWidth={2} />
                        <Text style={[styles.secondaryBtnText, { color: t.fg }]}>Move down</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {onMoveToTomorrow || onMoveToDate ? (
                    <View style={styles.rowBtns}>
                      {onMoveToTomorrow ? (
                        <Pressable
                          onPress={() => {
                            onMoveToTomorrow(card);
                            onClose();
                          }}
                          accessibilityRole="button"
                          style={[
                            styles.secondaryBtn,
                            { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                          ]}
                        >
                          <CalendarArrowUp size={16} color={t.inkPrimary} strokeWidth={1.8} />
                          <Text style={[styles.secondaryBtnText, { color: t.inkPrimary }]}>
                            Tomorrow
                          </Text>
                        </Pressable>
                      ) : null}
                      {onMoveToDate ? (
                        <Pressable
                          onPress={() => setPickingDate(true)}
                          accessibilityRole="button"
                          style={[
                            styles.secondaryBtn,
                            { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                          ]}
                        >
                          <CalendarArrowUp size={16} color={t.inkPrimary} strokeWidth={1.8} />
                          <Text style={[styles.secondaryBtnText, { color: t.inkPrimary }]}>
                            Pick date
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  <View style={styles.rowBtns}>
                    <Pressable
                      onPress={() => setEditing(true)}
                      accessibilityRole="button"
                      style={[styles.secondaryBtn, { borderColor: t.borderHairline }]}
                    >
                      <Pencil size={15} color={t.inkPrimary} strokeWidth={1.8} />
                      <Text style={[styles.secondaryBtnText, { color: t.inkPrimary }]}>Edit</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        onRemove(card);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[styles.secondaryBtn, { borderColor: t.borderHairline }]}
                    >
                      <Trash2 size={15} color={t.nowText} strokeWidth={1.8} />
                      <Text style={[styles.secondaryBtnText, { color: t.nowText }]}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </ScrollView>

            {editing ? (
              <View
                style={[
                  styles.editFooter,
                  {
                    borderTopColor: t.fg,
                    backgroundColor: t.bg,
                    paddingBottom: Math.max(insets.bottom, 12),
                  },
                ]}
              >
                <Pressable
                  onPress={() => setEditing(false)}
                  accessibilityRole="button"
                  style={[styles.secondaryBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
                >
                  <Text style={[styles.footerBtnText, { color: t.fg }]}>CANCEL</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    triggerHaptic('selection');
                    onSaveEdit(card, {
                      title: titleDraft.trim() || card.title,
                      subject: subjectDraft.trim() || card.subject,
                      mins: minsDraft,
                      note: noteDraft.trim() || undefined,
                    });
                    setEditing(false);
                    onClose();
                  }}
                  accessibilityRole="button"
                  style={[styles.primaryBtn, { backgroundColor: accent }]}
                >
                  <Text style={[styles.footerBtnText, { color: t.onFill }]}>SAVE CHANGES</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.none,
    borderTopRightRadius: RADIUS.none,
    borderTopWidth: 2,
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 2,
    gap: 10,
  },
  headerText: { flex: 1, gap: 4 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  kicker: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  stakePill: {
    borderRadius: RADIUS.none,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  stakeText: { fontFamily: FONTS.bold, fontSize: 10 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 24 },
  closeBtn: { width: GRID.touchMin, minHeight: GRID.touchMin, alignItems: 'center', justifyContent: 'center' },
  body: { padding: GRID.outerMargin, gap: 12 },
  factsBox: {
    padding: 12,
    borderRadius: RADIUS.none,
    borderWidth: 1,
    borderLeftWidth: 3,
    gap: 4,
  },
  factsLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  factsText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  actions: { gap: 9 },
  statusCard: {
    minHeight: 56,
    borderRadius: RADIUS.none,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusTextCol: { flex: 1, gap: 1 },
  statusTitle: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.6 },
  statusSub: { fontFamily: FONTS.regular, fontSize: 12 },
  editFooter: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 2,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
  },
  footerBtnText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  primaryBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.none,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontFamily: FONTS.condensed, fontSize: 17, letterSpacing: 0.8 },
  actionRowBtn: {
    minHeight: GRID.touchMin,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionRowText: { fontFamily: FONTS.semibold, fontSize: 14 },
  rowBtns: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  editWrap: { gap: 8 },
  label: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 40,
    paddingHorizontal: 13,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  singleInput: {
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  input: {
    minHeight: 72,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
