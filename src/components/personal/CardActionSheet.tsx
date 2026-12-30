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
  Calendar,
  Check,
  Pencil,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react-native';
import { SimpleCalendarPicker } from '../primitives/SimpleCalendarPicker';
import { TactilePressable } from '../primitives/TactilePressable';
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
const HIS_SUBJECT_CHIPS = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Quant & Maths',
  'Revision',
  'General',
] as const;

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
        label: stake ? stake.subjectName : 'Focus note',
        text: card.note?.trim() || stake?.stakeDetail || '',
        stakePill: stake?.stakePill ?? null,
      };
    }
    const seed = card.topicId ? TRI_BY_ID.get(card.topicId) : undefined;
    return {
      label: 'Study notes',
      text: card.note?.trim() || seed?.beyondSyllabusNote || '',
      stakePill: null,
    };
  }, [card, isHer, nursingSemester]);

  const herSubjectChips = useMemo(
    () =>
      isHer
        ? [
            ...getNursingSemesterSeed(nursingSemester).courses.map(
              (c) => c.shortLabel,
            ),
            'General',
          ]
        : [],
    [isHer, nursingSemester],
  );

  if (!card) return null;
  const isDone = card.state === 'DONE';
  const isStudied = card.state === 'STUDIED';
  const isSkipped = card.state === 'SKIPPED';
  const subjectChips = isHer ? herSubjectChips : HIS_SUBJECT_CHIPS;
  const accentTextColor = t.isDark
    ? isHer
      ? t.nowText
      : t.actionText
    : accent;

  const isEditDirty =
    editing &&
    (titleDraft.trim() !== card.title ||
      subjectDraft.trim() !== card.subject ||
      minsDraft !== card.mins ||
      noteDraft.trim() !== (card.note ?? '').trim());

  const handleRequestClose = () => {
    if (isEditDirty) {
      showKuonAlert(
        'Discard edits?',
        'Your unsaved changes to this task will be lost.',
        [
          { text: 'Keep editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => {
              setEditing(false);
              onClose();
            },
          },
        ],
      );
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
              { backgroundColor: t.bgPaper, borderColor: t.hairline },
            ]}
          >
            {/* Soft handle */}
            <View style={styles.handleRow}>
              <View style={[styles.handle, { backgroundColor: t.hairline }]} />
            </View>

            <View
              style={[styles.header, { borderBottomColor: t.hairline }]}
            >
              <View style={styles.headerText}>
                <View style={styles.kickerRow}>
                  <Text style={[styles.kicker, { color: accentTextColor }]}>
                    {card.subject} · {card.mins} min
                  </Text>
                  {contextInfo.stakePill ? (
                    <View
                      style={[
                        styles.stakePill,
                        { backgroundColor: t.accentSoft },
                      ]}
                    >
                      <Text
                        style={[styles.stakeText, { color: accentTextColor }]}
                      >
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
                style={[styles.closeBtn, { backgroundColor: t.plane }]}
              >
                <X size={20} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={[
                styles.body,
                {
                  paddingBottom: editing
                    ? 16
                    : Math.max(insets.bottom, 16) + 12,
                },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {contextInfo.text && !editing && !pickingDate ? (
                <View
                  style={[
                    styles.factsBox,
                    { backgroundColor: t.plane, borderColor: t.hairline },
                  ]}
                >
                  <Text style={[styles.factsLabel, { color: accentTextColor }]}>
                    {contextInfo.label}
                  </Text>
                  <Text style={[styles.factsText, { color: t.fg }]}>
                    {contextInfo.text}
                  </Text>
                </View>
              ) : null}

              {editing ? (
                <View style={styles.editWrap}>
                  <Text style={[styles.label, { color: t.inkMuted }]}>
                    Task title
                  </Text>
                  <TextInput
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    placeholder="What to study"
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    style={[
                      styles.singleInput,
                      {
                        color: t.fg,
                        borderColor: t.hairline,
                        backgroundColor: t.plane,
                      },
                    ]}
                  />

                  <Text
                    style={[
                      styles.label,
                      { color: t.inkMuted, marginTop: 6 },
                    ]}
                  >
                    Subject
                  </Text>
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
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : t.plane,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              { color: sel ? t.onFill : t.fg },
                            ]}
                          >
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text
                    style={[
                      styles.label,
                      { color: t.inkMuted, marginTop: 6 },
                    ]}
                  >
                    Time
                  </Text>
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
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : t.plane,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              { color: sel ? t.onFill : t.fg },
                            ]}
                          >
                            {m} min
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text
                    style={[
                      styles.label,
                      { color: t.inkMuted, marginTop: 6 },
                    ]}
                  >
                    Note (optional)
                  </Text>
                  <TextInput
                    value={noteDraft}
                    onChangeText={setNoteDraft}
                    placeholder="Add a reminder or key point"
                    placeholderTextColor={t.inkMuted}
                    multiline
                    style={[
                      styles.input,
                      {
                        color: t.fg,
                        borderColor: t.hairline,
                        backgroundColor: t.plane,
                      },
                    ]}
                  />
                </View>
              ) : pickingDate && onMoveToDate ? (
                <View style={styles.editWrap}>
                  <Text style={[styles.label, { color: t.inkMuted }]}>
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
                    style={[
                      styles.secondaryBtn,
                      { borderColor: t.hairline, backgroundColor: t.plane },
                    ]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: t.fg }]}>
                      Back
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.actions}>
                  {/* Primary calm actions */}
                  <TactilePressable
                    onPress={() => {
                      onSetState(card, isDone ? 'PENDING' : 'DONE');
                      onClose();
                    }}
                    accessibilityLabel={isDone ? 'Mark not done yet' : 'Mark done'}
                    style={[
                      styles.primaryCard,
                      {
                        backgroundColor: isDone ? t.plane : accent,
                        borderColor: isDone ? t.hairline : accent,
                      },
                    ]}
                  >
                    <Check
                      size={18}
                      color={isDone ? t.fg : t.onFill}
                      strokeWidth={2.3}
                    />
                    <View style={styles.statusTextCol}>
                      <Text
                        style={[
                          styles.statusTitle,
                          { color: isDone ? t.fg : t.onFill },
                        ]}
                      >
                        {isDone ? 'Mark not done yet' : 'Mark done'}
                      </Text>
                      <Text
                        style={[
                          styles.statusSub,
                          {
                            color: isDone ? t.inkMuted : t.onFill,
                            opacity: isDone ? 1 : 0.88,
                          },
                        ]}
                      >
                        {isDone
                          ? 'Moves it back to your active list'
                          : 'Checks off today and updates your syllabus'}
                      </Text>
                    </View>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => {
                      onSetState(card, isStudied ? 'PENDING' : 'STUDIED');
                      onClose();
                    }}
                    accessibilityLabel={
                      isStudied ? 'Undo studied part' : 'Studied part of this'
                    }
                    style={[
                      styles.secondaryCard,
                      {
                        backgroundColor: isStudied ? t.accentSoft : t.plane,
                        borderColor: isStudied ? accent : t.hairline,
                      },
                    ]}
                  >
                    <BookOpen
                      size={17}
                      color={isStudied ? accentTextColor : t.fg}
                      strokeWidth={1.9}
                    />
                    <View style={styles.statusTextCol}>
                      <Text
                        style={[
                          styles.statusTitle,
                          { color: isStudied ? accentTextColor : t.fg },
                        ]}
                      >
                        {isStudied
                          ? 'Undo studied part'
                          : 'Studied part of this'}
                      </Text>
                      <Text style={[styles.statusSub, { color: t.inkMuted }]}>
                        Logs today while keeping the chapter open
                      </Text>
                    </View>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => {
                      onSetState(card, isSkipped ? 'PENDING' : 'SKIPPED');
                      onClose();
                    }}
                    accessibilityLabel={isSkipped ? 'Restore to list' : 'Skip for today'}
                    style={[
                      styles.secondaryCard,
                      {
                        backgroundColor: isSkipped ? t.bgSubtle : t.plane,
                        borderColor: t.hairline,
                      },
                    ]}
                  >
                    <SkipForward
                      size={17}
                      color={t.inkMuted}
                      strokeWidth={1.9}
                    />
                    <View style={styles.statusTextCol}>
                      <Text style={[styles.statusTitle, { color: t.fg }]}>
                        {isSkipped ? 'Restore to list' : 'Skip for today'}
                      </Text>
                    </View>
                  </TactilePressable>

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
                            { borderColor: t.hairline, backgroundColor: t.plane },
                          ]}
                        >
                          <Calendar size={15} color={t.fg} strokeWidth={1.9} />
                          <Text
                            style={[styles.secondaryBtnText, { color: t.fg }]}
                          >
                            Move to tomorrow
                          </Text>
                        </Pressable>
                      ) : null}
                      {onMoveToDate ? (
                        <Pressable
                          onPress={() => setPickingDate(true)}
                          accessibilityRole="button"
                          style={[
                            styles.secondaryBtn,
                            { borderColor: t.hairline, backgroundColor: t.plane },
                          ]}
                        >
                          <Calendar size={15} color={t.fg} strokeWidth={1.9} />
                          <Text
                            style={[styles.secondaryBtnText, { color: t.fg }]}
                          >
                            Pick another day
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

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
                          {
                            borderColor: t.hairline,
                            backgroundColor: t.plane,
                            opacity: onMoveUp ? 1 : 0.35,
                          },
                        ]}
                      >
                        <ArrowUp size={15} color={t.fg} strokeWidth={1.9} />
                        <Text style={[styles.secondaryBtnText, { color: t.fg }]}>
                          Move up
                        </Text>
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
                          {
                            borderColor: t.hairline,
                            backgroundColor: t.plane,
                            opacity: onMoveDown ? 1 : 0.35,
                          },
                        ]}
                      >
                        <ArrowDown size={15} color={t.fg} strokeWidth={1.9} />
                        <Text style={[styles.secondaryBtnText, { color: t.fg }]}>
                          Move down
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.rowBtns}>
                    <Pressable
                      onPress={() => setEditing(true)}
                      accessibilityRole="button"
                      style={[
                        styles.secondaryBtn,
                        { borderColor: t.hairline, backgroundColor: t.plane },
                      ]}
                    >
                      <Pencil size={15} color={t.fg} strokeWidth={1.9} />
                      <Text style={[styles.secondaryBtnText, { color: t.fg }]}>
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        onRemove(card);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.secondaryBtn,
                        { borderColor: t.hairline, backgroundColor: t.plane },
                      ]}
                    >
                      <Trash2 size={15} color={t.nowText} strokeWidth={1.9} />
                      <Text
                        style={[styles.secondaryBtnText, { color: t.nowText }]}
                      >
                        Remove
                      </Text>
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
                    borderTopColor: t.hairline,
                    backgroundColor: t.bgPaper,
                    paddingBottom: Math.max(insets.bottom, 12),
                  },
                ]}
              >
                <Pressable
                  onPress={() => setEditing(false)}
                  accessibilityRole="button"
                  style={[
                    styles.secondaryBtn,
                    { borderColor: t.hairline, backgroundColor: t.plane },
                  ]}
                >
                  <Text style={[styles.footerBtnText, { color: t.fg }]}>
                    Cancel
                  </Text>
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
                  style={[styles.saveBtn, { backgroundColor: accent }]}
                >
                  <Text style={[styles.footerBtnText, { color: t.onFill }]}>
                    Save changes
                  </Text>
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
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    maxHeight: '88%',
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: RADIUS.pill,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerText: { flex: 1, gap: 4 },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  kicker: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  stakePill: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  stakeText: { fontFamily: FONTS.semibold, fontSize: 11 },
  title: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: GRID.outerMargin, gap: 12 },
  factsBox: {
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  factsLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  factsText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  actions: { gap: 10 },
  primaryCard: {
    minHeight: 58,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  secondaryCard: {
    minHeight: 52,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusTextCol: { flex: 1, gap: 1 },
  statusTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  statusSub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 17 },
  editFooter: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
  },
  footerBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  saveBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBtns: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: GRID.touchMin,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  secondaryBtnText: { fontFamily: FONTS.medium, fontSize: 14 },
  editWrap: { gap: 8 },
  label: { fontFamily: FONTS.medium, fontSize: 13 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  singleInput: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    padding: 14,
    fontFamily: FONTS.regular,
    fontSize: 15,
    textAlignVertical: 'top',
  },
});
