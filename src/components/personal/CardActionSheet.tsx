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
  Pencil,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react-native';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import { SimpleCalendarPicker } from '../primitives/SimpleCalendarPicker';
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
import { FONTS, GRID } from '../../theme/tokens';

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

/**
 * From-scratch Torn Desk Note Slip for task actions.
 * Sharp paper slip, subtle corner ink ticks, zero gray drag-handle pills or rounded boxes.
 */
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
    if (!card) return { label: '', text: '' };
    if (isHer) {
      const stake = getNursingCourseStake(nursingSemester, card.subject);
      return {
        label: stake ? stake.subjectName : 'Focus note',
        text: card.note?.trim() || stake?.stakeDetail || '',
      };
    }
    const seed = card.topicId ? TRI_BY_ID.get(card.topicId) : undefined;
    return {
      label: 'Study notes',
      text: card.note?.trim() || seed?.beyondSyllabusNote || '',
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
            accessibilityLabel="Close task slip"
          />
          <View
            style={[
              styles.slip,
              {
                backgroundColor: t.bgPaper,
                borderTopColor: t.fg,
              },
            ]}
          >
            {/* Minimal corner ink registration ticks */}
            <View pointerEvents="none" style={[styles.tickTL, { borderColor: accent }]} />
            <View pointerEvents="none" style={[styles.tickTR, { borderColor: accent }]} />

            {/* Slip Header */}
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.kicker, { color: accentTextColor }]}>
                  {card.subject.toUpperCase()} · {card.mins}M
                </Text>
                <Text style={[styles.title, { color: t.fg }]}>{card.title}</Text>
              </View>
              <Pressable
                onPress={handleRequestClose}
                accessibilityRole="button"
                accessibilityLabel="Close task slip"
                style={styles.closeBtn}
              >
                <X size={21} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={{
                paddingBottom: editing ? 12 : Math.max(insets.bottom, 16),
              }}
              keyboardShouldPersistTaps="handled"
            >
              {editing ? (
                <View style={styles.editBody}>
                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>TITLE</Text>
                  <TextInput
                    value={titleDraft}
                    onChangeText={setTitleDraft}
                    placeholder="What to study"
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    style={[styles.lineInput, { color: t.fg, borderBottomColor: t.fg }]}
                  />

                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>SUBJECT</Text>
                  <View style={styles.chipRow}>
                    {subjectChips.map((sub) => {
                      const sel = subjectDraft === sub;
                      return (
                        <Pressable
                          key={sub}
                          onPress={() => setSubjectDraft(sub)}
                          accessibilityRole="button"
                          style={[
                            styles.flatChip,
                            {
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.flatChipText, { color: sel ? t.onFill : t.fg }]}>
                            {sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>TIME</Text>
                  <View style={styles.chipRow}>
                    {MIN_PRESETS.map((m) => {
                      const sel = minsDraft === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setMinsDraft(m)}
                          accessibilityRole="button"
                          style={[
                            styles.flatChip,
                            {
                              borderColor: sel ? accent : t.hairline,
                              backgroundColor: sel ? accent : 'transparent',
                            },
                          ]}
                        >
                          <Text style={[styles.flatChipText, { color: sel ? t.onFill : t.fg }]}>
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>NOTE</Text>
                  <TextInput
                    value={noteDraft}
                    onChangeText={setNoteDraft}
                    placeholder="Optional reminder"
                    placeholderTextColor={t.inkMuted}
                    multiline
                    style={[styles.noteInput, { color: t.fg, borderColor: t.hairline }]}
                  />
                </View>
              ) : pickingDate && onMoveToDate ? (
                <View style={styles.calBody}>
                  <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                    PICK A DAY TO MOVE THIS TASK TO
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
                    style={[styles.outlineBar, { borderColor: t.hairline }]}
                  >
                    <Text style={[styles.outlineBarText, { color: t.fg }]}>Back</Text>
                  </Pressable>
                </View>
              ) : (
                <View>
                  {contextInfo.text ? (
                    <View
                      style={[
                        styles.noteStrip,
                        { borderBottomColor: t.hairline, borderLeftColor: accent },
                      ]}
                    >
                      <Text style={[styles.noteText, { color: t.fg }]}>
                        {contextInfo.text}
                      </Text>
                    </View>
                  ) : null}

                  {/* Primary Mark Done Ink Bar */}
                  <View style={styles.primaryWrap}>
                    <Pressable
                      onPress={() => {
                        onSetState(card, isDone ? 'PENDING' : 'DONE');
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.markDoneBar,
                        {
                          backgroundColor: isDone ? 'transparent' : accent,
                          borderColor: isDone ? t.fg : accent,
                        },
                      ]}
                    >
                      <View style={styles.flex}>
                        <Text
                          style={[
                            styles.markDoneTitle,
                            { color: isDone ? t.fg : t.onFill },
                          ]}
                        >
                          {isDone ? 'Mark not done yet' : 'Mark done'}
                        </Text>
                        <Text
                          style={[
                            styles.markDoneSub,
                            {
                              color: isDone ? t.inkMuted : t.onFill,
                              opacity: isDone ? 1 : 0.85,
                            },
                          ]}
                        >
                          {isDone
                            ? 'Moves it back to your list'
                            : 'Slashes off today & updates Syllabus'}
                        </Text>
                      </View>
                      {!isDone && isHer ? (
                        <MangaHankoStamp size={22} color="#FFFFFF" />
                      ) : null}
                    </Pressable>
                  </View>

                  {/* Flat ruled secondary actions */}
                  <Pressable
                    onPress={() => {
                      onSetState(card, isStudied ? 'PENDING' : 'STUDIED');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[styles.ruledAction, { borderBottomColor: t.hairline }]}
                  >
                    <BookOpen size={16} color={isStudied ? accentTextColor : t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.ruledActionText, { color: isStudied ? accentTextColor : t.fg }]}>
                      {isStudied ? 'Undo studied part' : 'Studied part of this'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      onSetState(card, isSkipped ? 'PENDING' : 'SKIPPED');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[styles.ruledAction, { borderBottomColor: t.hairline }]}
                  >
                    <SkipForward size={16} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.ruledActionText, { color: t.fg }]}>
                      {isSkipped ? 'Restore to list' : 'Skip for today'}
                    </Text>
                  </Pressable>

                  {onMoveToTomorrow || onMoveToDate ? (
                    <View style={[styles.splitRow, { borderBottomColor: t.hairline }]}>
                      {onMoveToTomorrow ? (
                        <Pressable
                          onPress={() => {
                            onMoveToTomorrow(card);
                            onClose();
                          }}
                          accessibilityRole="button"
                          style={styles.splitBtn}
                        >
                          <Calendar size={15} color={t.inkMuted} strokeWidth={1.9} />
                          <Text style={[styles.splitText, { color: t.fg }]}>Tomorrow</Text>
                        </Pressable>
                      ) : null}
                      {onMoveToTomorrow && onMoveToDate ? (
                        <View style={[styles.vSep, { backgroundColor: t.hairline }]} />
                      ) : null}
                      {onMoveToDate ? (
                        <Pressable
                          onPress={() => setPickingDate(true)}
                          accessibilityRole="button"
                          style={styles.splitBtn}
                        >
                          <Calendar size={15} color={t.inkMuted} strokeWidth={1.9} />
                          <Text style={[styles.splitText, { color: t.fg }]}>Pick day</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  {onMoveUp || onMoveDown ? (
                    <View style={[styles.splitRow, { borderBottomColor: t.hairline }]}>
                      <Pressable
                        onPress={() => {
                          onMoveUp?.(card);
                          onClose();
                        }}
                        disabled={!onMoveUp}
                        accessibilityRole="button"
                        style={[styles.splitBtn, { opacity: onMoveUp ? 1 : 0.3 }]}
                      >
                        <ArrowUp size={15} color={t.inkMuted} strokeWidth={1.9} />
                        <Text style={[styles.splitText, { color: t.fg }]}>Move up</Text>
                      </Pressable>
                      <View style={[styles.vSep, { backgroundColor: t.hairline }]} />
                      <Pressable
                        onPress={() => {
                          onMoveDown?.(card);
                          onClose();
                        }}
                        disabled={!onMoveDown}
                        accessibilityRole="button"
                        style={[styles.splitBtn, { opacity: onMoveDown ? 1 : 0.3 }]}
                      >
                        <ArrowDown size={15} color={t.inkMuted} strokeWidth={1.9} />
                        <Text style={[styles.splitText, { color: t.fg }]}>Move down</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.splitRow}>
                    <Pressable
                      onPress={() => setEditing(true)}
                      accessibilityRole="button"
                      style={styles.splitBtn}
                    >
                      <Pencil size={15} color={t.inkMuted} strokeWidth={1.9} />
                      <Text style={[styles.splitText, { color: t.fg }]}>Edit</Text>
                    </Pressable>
                    <View style={[styles.vSep, { backgroundColor: t.hairline }]} />
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        onRemove(card);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={styles.splitBtn}
                    >
                      <Trash2 size={15} color={t.nowText} strokeWidth={1.9} />
                      <Text style={[styles.splitText, { color: t.nowText }]}>Remove</Text>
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
                    paddingBottom: Math.max(insets.bottom, 12),
                  },
                ]}
              >
                <Pressable
                  onPress={() => setEditing(false)}
                  accessibilityRole="button"
                  style={[styles.footerGhost, { borderColor: t.hairline }]}
                >
                  <Text style={[styles.footerGhostText, { color: t.fg }]}>Cancel</Text>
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
                  style={[styles.footerSave, { backgroundColor: accent }]}
                >
                  <Text style={[styles.footerSaveText, { color: t.onFill }]}>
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
  slip: {
    borderTopWidth: 2,
    maxHeight: '88%',
    position: 'relative',
  },
  tickTL: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 10,
    height: 10,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    zIndex: 4,
  },
  tickTR: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderTopWidth: 1.5,
    borderRightWidth: 1.5,
    zIndex: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin + 2,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1.5,
    gap: 10,
  },
  kicker: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 19,
    lineHeight: 24,
    marginTop: 3,
  },
  closeBtn: {
    width: 42,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteStrip: {
    paddingHorizontal: GRID.outerMargin + 2,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderLeftWidth: 3,
  },
  noteText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  primaryWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
  },
  markDoneBar: {
    minHeight: 56,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  markDoneTitle: { fontFamily: FONTS.bold, fontSize: 15 },
  markDoneSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  ruledAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin + 2,
    minHeight: 50,
    borderBottomWidth: 1,
  },
  ruledActionText: { fontFamily: FONTS.medium, fontSize: 15 },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderBottomWidth: 1,
  },
  splitBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
  },
  splitText: { fontFamily: FONTS.medium, fontSize: 14 },
  vSep: { width: 1, height: 24 },
  editBody: { padding: GRID.outerMargin, gap: 10 },
  calBody: { padding: GRID.outerMargin, gap: 12 },
  fieldLabel: { fontFamily: FONTS.bold, fontSize: 10.5, letterSpacing: 0.7, marginTop: 4 },
  lineInput: {
    minHeight: 46,
    borderBottomWidth: 1.5,
    fontFamily: FONTS.medium,
    fontSize: 16,
  },
  noteInput: {
    minHeight: 74,
    borderWidth: 1,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flatChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flatChipText: { fontFamily: FONTS.medium, fontSize: 12.5 },
  outlineBar: {
    minHeight: 46,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBarText: { fontFamily: FONTS.medium, fontSize: 14 },
  editFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    borderTopWidth: 1.5,
  },
  footerGhost: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerGhostText: { fontFamily: FONTS.medium, fontSize: 14 },
  footerSave: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSaveText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
