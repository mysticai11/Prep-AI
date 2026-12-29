import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshCw, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHankoStamp } from '../manga/MangaHankoStamp';
import {
  getDailyNoteIndex,
  HER_PERSONAL_NOTES,
} from '../../seeds/personal/herNotesFromYou';
import { formatCalendarDayLabel } from '../../core/planner/personalPlanner';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close note" />
        <SafeAreaView edges={['bottom']} style={styles.wrap}>
          <View
            style={[
              styles.slip,
              { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
            ]}
          >
            <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
              <Text style={[styles.eyebrow, { color: t.nowText }]}>
                Note for today · {formatCalendarDayLabel(todayIso)}
              </Text>
              <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
                <X size={20} color={t.inkSecondary} strokeWidth={2} />
              </Pressable>
            </View>

            <View style={styles.noteArea}>
              <Text style={[styles.noteText, { color: t.inkPrimary }]}>{currentNote}</Text>
              <View style={styles.stampRow}>
                <Text style={[styles.noteCount, { color: t.inkSecondary }]}>
                  {(noteIdx % total) + 1} / {total}
                </Text>
                <MangaHankoStamp size={26} color={t.isDark ? t.nowText : t.nowFill} accessibilityLabel="Rose seal" />
              </View>
            </View>

            <View style={[styles.footer, { borderTopColor: t.borderHairline }]}>
              <Pressable
                onPress={() => {
                  if (total <= 1) return;
                  triggerHaptic('selection');
                  setNoteIdx((prev) => (prev + 1) % total);
                }}
                accessibilityRole="button"
                style={[styles.secondaryBtn, { borderColor: t.borderHairline }]}
              >
                <RefreshCw size={14} color={t.inkPrimary} strokeWidth={1.8} />
                <Text style={[styles.secondaryText, { color: t.inkPrimary }]}>Another note</Text>
              </Pressable>

              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>Close</Text>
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
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  wrap: { paddingHorizontal: GRID.outerMargin, paddingBottom: 24 },
  slip: {
    borderRadius: RADIUS.sheet,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 8,
    minHeight: 50,
    borderBottomWidth: 1,
  },
  eyebrow: { fontFamily: FONTS.semibold, fontSize: 12 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  noteArea: { paddingHorizontal: 20, paddingVertical: 24, gap: 18 },
  noteText: { fontFamily: FONTS.medium, fontSize: 18, lineHeight: 27 },
  stampRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noteCount: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: RADIUS.card,
  },
  secondaryText: { fontFamily: FONTS.medium, fontSize: 13 },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
});
