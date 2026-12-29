import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { MangaHandTick } from '../manga/MangaHandTick';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

/**
 * Quiet checklist modal opened from Today's `Maths Hero` row (`Topics (X/18)`).
 * Tracks which of the 18 COVERED Arithmetic chapters are finished WITHOUT ever adding
 * Maths subtopic cards to Today or Plan.
 */
export function MathsHeroTopicSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);

  const coveredTopics = useMemo(
    () =>
      TRI_EXAM_TOPICS.filter(
        (tp) => tp.subject === 'Quant & Maths' && tp.mathsHeroStatus === 'COVERED',
      ),
    [],
  );

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const doneCount = useMemo(
    () => coveredTopics.filter((tp) => doneById.get(tp.id)).length,
    [coveredTopics, doneById],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.title, { color: t.fg }]}>MATHS HERO TOPICS</Text>
            <Text style={[styles.sub, { color: t.inkMuted }]}>
              {doneCount} / {coveredTopics.length} COVERED CHAPTERS DONE
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close Maths Hero topics"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>
        <MangaHalftoneBand color={t.actionFill} height={8} rows={2} opacity={0.18} />

        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          <Text style={[styles.helper, { color: t.inkMuted }]}>
            Tick chapters as your Maths Hero classes cover them. They stay out of Today and Plan cards.
          </Text>
          <View style={[styles.listBox, { borderColor: t.fg, backgroundColor: t.plane }]}>
            {coveredTopics.map((tp, idx) => {
              const done = Boolean(doneById.get(tp.id));
              return (
                <View
                  key={tp.id}
                  style={[
                    styles.row,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                    done && { backgroundColor: t.successSoft },
                  ]}
                >
                  <MangaHandTick
                    checked={done}
                    tone="action"
                    size={26}
                    accessibilityLabel={`Toggle ${tp.title}`}
                    onPress={() => {
                      triggerHaptic(done ? 'selection' : 'success');
                      toggleTopicLearned(tp.id);
                    }}
                  />
                  <Pressable
                    onPress={() => {
                      triggerHaptic(done ? 'selection' : 'success');
                      toggleTopicLearned(tp.id);
                    }}
                    style={styles.rowBody}
                  >
                    <Text
                      style={[
                        styles.rowTitle,
                        {
                          color: done ? t.inkMuted : t.fg,
                          textDecorationLine: done ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {tp.title}
                    </Text>
                    <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                      {tp.moduleLabel.toUpperCase()} · {tp.beyondSyllabusNote}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </ScrollView>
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
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  sub: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5, fontVariant: ['tabular-nums'] },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 32 },
  helper: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  listBox: { borderWidth: 1.5, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
    minHeight: 52,
  },
  rowBody: { flex: 1, paddingVertical: 10, gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 11, lineHeight: 16 },
});
