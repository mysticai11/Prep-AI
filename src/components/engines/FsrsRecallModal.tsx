import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  applySafeCramNoReschedule,
  getIntervalPreviews,
  sortRecallQueueHypercorrectionFirst,
  type RecallGradeKey,
} from '../../core/fsrs';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export function FsrsRecallModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const fsrsCards = useExamStore((s) => s.fsrsCards);
  const gradeRecallCard = useExamStore((s) => s.gradeRecallCard);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [mode, setMode] = useState<'DUE' | 'HYPER' | 'SAFE_CRAM'>('DUE');
  const [cramIdx, setCramIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [failedPhotoUris, setFailedPhotoUris] = useState<Record<string, boolean>>({});

  const queue = useMemo(() => {
    const now = Date.now();
    if (mode === 'HYPER') {
      return sortRecallQueueHypercorrectionFirst(
        fsrsCards.filter((c) => c.is_hypercorrection === 1),
      );
    }
    if (mode === 'SAFE_CRAM') {
      return sortRecallQueueHypercorrectionFirst(fsrsCards);
    }
    return sortRecallQueueHypercorrectionFirst(fsrsCards.filter((c) => c.due_at <= now));
  }, [fsrsCards, mode]);

  const card = mode === 'SAFE_CRAM' ? queue[cramIdx % Math.max(1, queue.length)] : queue[0];
  const previews = card ? getIntervalPreviews(card) : null;

  const handleGrade = (g: RecallGradeKey) => {
    if (!card) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    triggerSakuga({
      kind: g === 'AGAIN' ? 'WRONG_HIT' : 'CORRECT_HIT',
      nonce: Date.now(),
    });
    if (mode === 'SAFE_CRAM') {
      // Zero-mutation invariant: never mutate stability/difficulty/due_at
      applySafeCramNoReschedule(card);
      setCramIdx((i) => i + 1);
      setRevealed(false);
      return;
    }
    gradeRecallCard(card.id, g);
    setRevealed(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
            Review Mistakes ({queue.length})
          </Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.soft }}>Close</Text>
          </Pressable>
        </View>

        <View style={[styles.modeBar, { borderBottomColor: t.rule }]}>
          {(
            [
              { id: 'DUE', label: 'Due now' },
              { id: 'HYPER', label: 'Missed sure' },
              { id: 'SAFE_CRAM', label: 'Extra practice' },
            ] as const
          ).map((m) => {
            const active = mode === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  setMode(m.id);
                  setCramIdx(0);
                  setRevealed(false);
                }}
                style={[
                  styles.pill,
                  {
                    borderColor: m.id === 'HYPER' && active ? t.rose : t.rule,
                    backgroundColor: active ? (m.id === 'HYPER' ? t.rose : t.ink) : 'transparent',
                  },
                ]}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'SAFE_CRAM' ? (
          <View style={[styles.safeBanner, { backgroundColor: t.wash, borderBottomColor: t.rule }]}>
            <Text style={{ fontFamily: ANEK_FONTS.semibold, fontSize: 12.5, color: t.ink }}>
              Extra practice — won't change your review dates.
            </Text>
          </View>
        ) : null}

        <ScrollView contentContainerStyle={styles.body}>
          {!card ? (
            <View style={styles.emptyBox}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                {mode === 'HYPER'
                  ? 'No confident misses yet.'
                  : mode === 'SAFE_CRAM'
                  ? 'No mistakes saved yet. Add them from a study timer or practice test.'
                  : 'All caught up! Nothing due right now.'}
              </Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
                Questions you marked "Sure" but got wrong appear first so you fix them fast.
              </Text>
            </View>
          ) : (
            <View style={styles.cardWrap}>
              <View style={styles.tagLine}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                  {card.subject} · {card.bucket}
                </Text>
                {card.is_hypercorrection === 1 ? (
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11.5, color: t.rose }}>
                    · MISSED SURE
                  </Text>
                ) : null}
                {card.trap_tag ? (
                  <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>· Trap: {card.trap_tag}</Text>
                ) : null}
              </View>
              <Text style={[styles.prompt, { color: t.text }]}>{card.prompt}</Text>
              {card.photo_uri ? (
                failedPhotoUris[card.photo_uri] ? (
                  <View style={[styles.photo, { justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: t.line }]}>
                    <Text style={[SWISS_TYPE.meta, { color: t.muted }]}>Photo unavailable</Text>
                  </View>
                ) : (
                  <Image
                    source={{ uri: card.photo_uri }}
                    style={styles.photo}
                    resizeMode="contain"
                    onError={() => {
                      if (card.photo_uri) {
                        setFailedPhotoUris((prev) => ({ ...prev, [card.photo_uri!]: true }));
                      }
                    }}
                  />
                )
              ) : null}

              {!revealed ? (
                <Pressable
                  onPress={() => setRevealed(true)}
                  style={[styles.revealBtn, { borderColor: t.rule, backgroundColor: t.wash }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.text }}>
                    Show Answer
                  </Text>
                </Pressable>
              ) : (
                <View style={[styles.answerBox, { borderColor: t.rule, backgroundColor: t.wash }]}>
                  <Text style={[SWISS_TYPE.body, { color: t.text, lineHeight: 22 }]}>
                    {card.answer}
                  </Text>
                  <View style={styles.gradeRow}>
                    {(
                      [
                        { k: 'AGAIN', label: 'Again', sub: mode === 'SAFE_CRAM' ? 'Repeat' : previews?.AGAIN, bg: t.rose },
                        { k: 'HARD', label: 'Hard', sub: mode === 'SAFE_CRAM' ? 'Next' : previews?.HARD, bg: t.text },
                        { k: 'GOOD', label: 'Good', sub: mode === 'SAFE_CRAM' ? 'Next' : previews?.GOOD, bg: t.donebg },
                        { k: 'EASY', label: 'Easy', sub: mode === 'SAFE_CRAM' ? 'Next' : previews?.EASY, bg: t.ink },
                      ] as const
                    ).map((g) => (
                      <Pressable
                        key={g.k}
                        onPress={() => handleGrade(g.k)}
                        style={[styles.gradeBtn, { backgroundColor: g.bg }]}
                      >
                        <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: '#FFFFFF' }}>
                          {g.label}
                        </Text>
                        <Text style={{ fontFamily: ANEK_FONTS.medium, fontSize: 12, color: '#FFFFFF' }}>
                          {g.sub}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: RULE_WIDTH,
  },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  modeBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: RULE_WIDTH,
    flexWrap: 'wrap',
  },
  pill: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, minHeight: 34, justifyContent: 'center' },
  safeBanner: { paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: RULE_WIDTH },
  body: { padding: 18, flexGrow: 1, justifyContent: 'center' },
  emptyBox: { gap: 10, alignItems: 'flex-start' },
  cardWrap: { gap: 14 },
  tagLine: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  prompt: { fontFamily: ANEK_FONTS.semibold, fontSize: 22, lineHeight: 28 },
  photo: { width: '100%', height: 220, borderRadius: 4 },
  revealBtn: { borderWidth: RULE_WIDTH, paddingVertical: 16, alignItems: 'center' },
  answerBox: { borderWidth: RULE_WIDTH, padding: 16, gap: 16 },
  gradeRow: { flexDirection: 'row', gap: 8 },
  gradeBtn: { flex: 1, minHeight: 52, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 6, gap: 2 },
});
