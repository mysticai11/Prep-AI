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
import { CalendarArrowUp, Check, Pencil, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const MIN_PRESETS = [30, 45, 60, 90] as const;
const TRI_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));

export function CardActionSheet({
  card,
  accent,
  onSetState,
  onSaveEdit,
  onRemove,
  onMoveToTomorrow,
  onClose,
}: {
  card: WeeklyCard | null;
  accent: string;
  onSetState: (card: WeeklyCard, state: WeeklyCardState) => void;
  onSaveEdit: (card: WeeklyCard, patch: { mins: number; note?: string }) => void;
  onRemove: (card: WeeklyCard) => void;
  onMoveToTomorrow?: (card: WeeklyCard) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const [editing, setEditing] = useState(false);
  const [minsDraft, setMinsDraft] = useState(45);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (card) {
      setEditing(false);
      setMinsDraft(card.mins);
      setNoteDraft(card.note ?? '');
    }
  }, [card]);

  const keyFacts = useMemo(() => {
    if (!card) return '';
    if (card.note?.trim()) return card.note.trim();
    if (card.topicId) {
      const seed = TRI_BY_ID.get(card.topicId);
      if (seed?.beyondSyllabusNote) return seed.beyondSyllabusNote;
    }
    return '';
  }, [card]);

  if (!card) return null;
  const isDone = card.state === 'DONE' || card.state === 'STUDIED';

  return (
    <Modal visible={Boolean(card)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={[styles.backdrop, { backgroundColor: t.scrim }]} onPress={onClose}>
          <Pressable
            style={[styles.sheet, { backgroundColor: t.bgSurface, borderTopColor: t.borderHairline }]}
            onPress={() => undefined}
          >
            <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
              <View style={styles.headerText}>
                <Text style={[styles.kicker, { color: t.inkSecondary }]}>
                  {card.subject} · {card.mins}m
                </Text>
                <Text style={[styles.title, { color: t.inkPrimary }]}>{card.title}</Text>
              </View>
              <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
                <X size={20} color={t.inkSecondary} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {keyFacts && !editing ? (
                <View style={[styles.factsBox, { backgroundColor: t.bgSubtle }]}>
                  <Text style={[styles.factsLabel, { color: t.inkSecondary }]}>
                    Key facts &amp; traps
                  </Text>
                  <Text style={[styles.factsText, { color: t.inkPrimary }]}>{keyFacts}</Text>
                </View>
              ) : null}

              {editing ? (
                <View style={styles.editWrap}>
                  <Text style={[styles.label, { color: t.inkSecondary }]}>Duration</Text>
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

                  <Text style={[styles.label, { color: t.inkSecondary, marginTop: 8 }]}>Note</Text>
                  <TextInput
                    value={noteDraft}
                    onChangeText={setNoteDraft}
                    placeholder="Optional note or trap reminder"
                    placeholderTextColor={t.inkSecondary}
                    multiline
                    style={[
                      styles.input,
                      { color: t.inkPrimary, borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                    ]}
                  />

                  <View style={styles.rowBtns}>
                    <Pressable
                      onPress={() => setEditing(false)}
                      accessibilityRole="button"
                      style={[styles.secondaryBtn, { borderColor: t.borderHairline }]}
                    >
                      <Text style={[styles.secondaryBtnText, { color: t.inkPrimary }]}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerHaptic('selection');
                        onSaveEdit(card, { mins: minsDraft, note: noteDraft.trim() || undefined });
                        setEditing(false);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                      <Text style={[styles.primaryBtnText, { color: t.onFill }]}>Save</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic(isDone ? 'selection' : 'success');
                      onSetState(card, isDone ? 'PENDING' : 'DONE');
                      onClose();
                    }}
                    accessibilityRole="button"
                    style={[styles.primaryBtn, { backgroundColor: isDone ? t.bgSubtle : accent }]}
                  >
                    <Check size={17} color={isDone ? t.inkPrimary : t.onFill} strokeWidth={2.4} />
                    <Text style={[styles.primaryBtnText, { color: isDone ? t.inkPrimary : t.onFill }]}>
                      {isDone ? 'Mark Pending' : 'Mark Done'}
                    </Text>
                  </Pressable>

                  {onMoveToTomorrow ? (
                    <Pressable
                      onPress={() => {
                        onMoveToTomorrow(card);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[styles.actionRowBtn, { borderColor: t.borderHairline, backgroundColor: t.bgPaper }]}
                    >
                      <CalendarArrowUp size={17} color={t.inkPrimary} strokeWidth={1.8} />
                      <Text style={[styles.actionRowText, { color: t.inkPrimary }]}>
                        Move to tomorrow
                      </Text>
                    </Pressable>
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
                      <Text style={[styles.secondaryBtnText, { color: t.nowText }]}>Delete card</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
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
    maxHeight: '82%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerText: { flex: 1, gap: 2 },
  kicker: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  title: { fontFamily: FONTS.semibold, fontSize: 18, lineHeight: 24 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: GRID.outerMargin, paddingBottom: 28, gap: 12 },
  factsBox: {
    padding: 12,
    borderRadius: RADIUS.card,
    gap: 4,
  },
  factsLabel: { fontFamily: FONTS.semibold, fontSize: 11 },
  factsText: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  actions: { gap: 10 },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
  actionRowBtn: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionRowText: { fontFamily: FONTS.medium, fontSize: 14 },
  rowBtns: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { fontFamily: FONTS.medium, fontSize: 14 },
  editWrap: { gap: 8 },
  label: { fontFamily: FONTS.medium, fontSize: 12 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  input: {
    minHeight: 78,
    borderWidth: 1,
    borderRadius: RADIUS.card,
    padding: 12,
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
