import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import {
  BoundBookShell,
  CelInkSlashText,
} from '../book/BoundBookPrimitives';
import { MangaHandTick } from '../manga/MangaHandTick';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

/**
 * Bound-book checklist opened from Today's `Maths Hero` row.
 * Tracks COVERED Arithmetic chapters without adding Maths subtopic cards to Today or Plan.
 */
export function MathsHeroTopicSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const [filter, setFilter] = useState<'ALL' | 'LEFT'>('ALL');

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

  const visibleTopics = useMemo(
    () => (filter === 'LEFT' ? coveredTopics.filter((tp) => !doneById.get(tp.id)) : coveredTopics),
    [coveredTopics, doneById, filter],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>MATHS HERO LEDGER</Text>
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
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={t.actionFill} height={6} rows={2} opacity={0.2} />

          <View style={[styles.filterBar, { borderBottomColor: t.fg }]}>
            {(
              [
                { id: 'ALL', label: `ALL (${coveredTopics.length})` },
                { id: 'LEFT', label: `REMAINING (${coveredTopics.length - doneCount})` },
              ] as const
            ).map((opt) => {
              const sel = filter === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => {
                    triggerHaptic('selection');
                    setFilter(opt.id);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sel }}
                  style={[
                    styles.filterTab,
                    sel && { borderBottomWidth: 3, borderBottomColor: t.actionFill },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: sel ? t.actionText : t.inkMuted },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 24) + 12 },
            ]}
          >
            <Text style={[styles.helper, { color: t.inkMuted }]}>
              Tick chapters as your Maths Hero classes cover them. They stay out of Today and Plan cards.
            </Text>

            {visibleTopics.map((tp, idx) => {
              const done = Boolean(doneById.get(tp.id));
              return (
                <View
                  key={tp.id}
                  style={[
                    styles.row,
                    idx === 0 && { borderTopWidth: 1, borderTopColor: t.fg },
                    { borderBottomColor: t.hairline },
                    done && { backgroundColor: t.accentSoft },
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
                    <CelInkSlashText
                      slashed={done}
                      color={done ? t.inkMuted : t.fg}
                      slashColor={t.actionFill}
                      style={styles.rowTitle}
                    >
                      {tp.title}
                    </CelInkSlashText>
                    <Text style={[styles.rowMeta, { color: t.inkMuted }]}>
                      {tp.moduleLabel.toUpperCase()} · {tp.beyondSyllabusNote}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </BoundBookShell>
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
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  sub: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    gap: 20,
  },
  filterTab: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  filterText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6, fontVariant: ['tabular-nums'] },
  content: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 12,
  },
  helper: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 2,
    paddingRight: 8,
    minHeight: 54,
    borderBottomWidth: 1,
  },
  rowBody: { flex: 1, paddingVertical: 10, gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 11, lineHeight: 16 },
});
