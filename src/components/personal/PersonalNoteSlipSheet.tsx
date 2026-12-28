import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshCw, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import {
  getDailyNoteIndex,
  HER_PERSONAL_NOTES,
} from '../../seeds/personal/herNotesFromYou';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Quiet manga-paper note slip opened from Her Mode's header Mail button.
 * Shows today's deterministic note with a gentle "Read another" tap and Close.
 */
export function PersonalNoteSlipSheet({
  visible,
  todayIso,
  onClose,
}: {
  visible: boolean;
  todayIso: string;
  onClose: () => void;
}) {
  const t = useTokens();
  const [noteIdx, setNoteIdx] = useState<number>(() => getDailyNoteIndex(todayIso));

  useEffect(() => {
    if (visible) {
      setNoteIdx(getDailyNoteIndex(todayIso));
    }
  }, [visible, todayIso]);

  const total = HER_PERSONAL_NOTES.length;
  const currentNote = HER_PERSONAL_NOTES[noteIdx % Math.max(1, total)] ?? '';

  const handleAnother = () => {
    if (total <= 1) return;
    triggerHaptic('selection');
    setNoteIdx((prev) => (prev + 1) % total);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close note" />
        <SafeAreaView edges={['bottom']} style={styles.centerWrap}>
          <View
            style={[
              styles.slip,
              {
                backgroundColor: t.plane,
                borderColor: t.nowFill,
              },
            ]}
          >
            <MangaHalftoneBand color={t.nowFill} height={14} rows={2} opacity={0.22} />

            <View style={[styles.slipHeader, { borderBottomColor: t.hairline }]}>
              <View style={styles.headerMeta}>
                <Text style={[styles.eyebrow, { color: t.nowText }]}>
                  NOTE FOR TODAY · {formatCalendarDayLabel(todayIso).toUpperCase()}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close note slip"
                style={styles.closeBtn}
              >
                <X size={20} color={t.fg} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={styles.noteArea}>
              <Text style={[styles.noteText, { color: t.fg }]}>{currentNote}</Text>
              <View style={styles.stampRow}>
                <Text style={[styles.noteCount, { color: t.inkMuted }]}>
                  {(noteIdx % total) + 1} / {total}
                </Text>
                <MangaHankoStamp size={24} color={t.nowFill} accessibilityLabel="Rose seal" />
              </View>
            </View>

            <View style={[styles.footer, { borderTopColor: t.hairline }]}>
              <Pressable
                onPress={handleAnother}
                accessibilityRole="button"
                accessibilityLabel="Read another note"
                style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
              >
                <RefreshCw size={14} color={t.fg} strokeWidth={2.2} />
                <Text style={[styles.secondaryText, { color: t.fg }]}>READ ANOTHER</Text>
              </Pressable>

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close note"
                style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>CLOSE</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  centerWrap: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  slip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  slipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 48,
    borderBottomWidth: GRID.ruleHair,
  },
  headerMeta: { flex: 1 },
  eyebrow: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  noteArea: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 18,
  },
  noteText: {
    fontFamily: FONTS.medium,
    fontSize: 19,
    lineHeight: 28,
  },
  stampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  noteCount: {
    ...TYPE.meta,
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: GRID.ruleHair,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.8 },
});
