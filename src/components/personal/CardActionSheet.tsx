import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Forward, Pencil, SkipForward, Trash2, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import type { WeeklyCard, WeeklyCardState } from '../../core/weekly/types';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const MIN_PRESETS = [20, 30, 45, 60, 90] as const;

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

  if (!card) return null;

  const handleState = (state: WeeklyCardState) => {
    triggerHaptic(state === 'DONE' ? 'success' : 'selection');
    onSetState(card, state);
    onClose();
  };

  const handleSaveEdit = () => {
    triggerHaptic('selection');
    onSaveEdit(card, { mins: minsDraft, note: noteDraft.trim() || undefined });
    setEditing(false);
    onClose();
  };

  return (
    <Modal visible={Boolean(card)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: t.plane, borderTopColor: t.fg },
          ]}
          onPress={() => undefined}
        >
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <View style={styles.headerText}>
              <Text style={[styles.subject, { color: accent }]}>
                {card.subject.toUpperCase()} · {card.mins}M
              </Text>
              <Text style={[styles.title, { color: t.fg }]}>{card.title}</Text>
              {card.note && !editing ? (
                <Text style={[styles.note, { color: t.inkMuted }]}>{card.note}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close card actions"
              style={styles.closeBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {editing ? (
              <View style={styles.editWrap}>
                <Text style={[styles.label, { color: t.inkMuted }]}>DURATION</Text>
                <View style={styles.minsRow}>
                  {MIN_PRESETS.map((m) => {
                    const sel = minsDraft === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setMinsDraft(m)}
                        accessibilityRole="button"
                        style={[
                          styles.minPill,
                          {
                            borderColor: sel ? accent : t.controlOutline,
                            backgroundColor: sel ? accent : t.bg,
                          },
                        ]}
                      >
                        <Text style={[styles.minText, { color: sel ? t.onFill : t.fg }]}>
                          {m}m
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: t.inkMuted, marginTop: 8 }]}>
                  NOTE
                </Text>
                <TextInput
                  value={noteDraft}
                  onChangeText={setNoteDraft}
                  placeholder="Optional focus note or trap reminder"
                  placeholderTextColor={t.inkMuted}
                  multiline
                  style={[
                    styles.input,
                    { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.bg },
                  ]}
                />

                <View style={styles.editBtns}>
                  <Pressable
                    onPress={() => setEditing(false)}
                    accessibilityRole="button"
                    style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: t.fg }]}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSaveEdit}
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
                  onPress={() => handleState('DONE')}
                  accessibilityRole="button"
                  accessibilityLabel="Mark done"
                  style={[styles.primaryAction, { backgroundColor: accent }]}
                >
                  <Check size={18} color={t.onFill} strokeWidth={2.5} />
                  <Text style={[styles.primaryActionText, { color: t.onFill }]}>
                    Done
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleState('STUDIED')}
                  accessibilityRole="button"
                  accessibilityLabel="Studied, keep going"
                  style={[styles.rowAction, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
                >
                  <Forward size={18} color={t.fg} />
                  <Text style={[styles.rowActionText, { color: t.fg }]}>
                    Studied · Keep Going
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleState('SKIPPED')}
                  accessibilityRole="button"
                  accessibilityLabel="Skip card"
                  style={[styles.rowAction, { borderColor: t.hairline, backgroundColor: t.bg }]}
                >
                  <SkipForward size={18} color={t.inkMuted} />
                  <Text style={[styles.rowActionText, { color: t.inkMuted }]}>
                    Skip
                  </Text>
                </Pressable>

                <View style={styles.bottomRow}>
                  <Pressable
                    onPress={() => setEditing(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Edit card"
                    style={[styles.smallBtn, { borderColor: t.controlOutline }]}
                  >
                    <Pencil size={15} color={t.fg} />
                    <Text style={[styles.smallBtnText, { color: t.fg }]}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      onRemove(card);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Remove card from today"
                    style={[styles.smallBtn, { borderColor: t.nowFill }]}
                  >
                    <Trash2 size={15} color={t.nowText} />
                    <Text style={[styles.smallBtnText, { color: t.nowText }]}>Remove</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopWidth: GRID.ruleThick,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  headerText: { flex: 1, gap: 4 },
  subject: { ...TYPE.label, fontSize: 11, letterSpacing: 0.9 },
  title: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 23 },
  note: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, paddingBottom: 28 },
  actions: { gap: 10 },
  primaryAction: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryActionText: { fontFamily: FONTS.bold, fontSize: 15 },
  rowAction: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rowActionText: { fontFamily: FONTS.semibold, fontSize: 14 },
  bottomRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  smallBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  smallBtnText: { fontFamily: FONTS.semibold, fontSize: 13 },
  editWrap: { gap: 8 },
  label: { ...TYPE.label, fontSize: 11, letterSpacing: 0.9 },
  minsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  minPill: {
    minHeight: 40,
    minWidth: 52,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minText: { fontFamily: FONTS.semibold, fontSize: 13 },
  input: {
    minHeight: 72,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    padding: 10,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  editBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
});
