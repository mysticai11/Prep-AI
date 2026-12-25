import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  DRILL_DECK_CATALOG,
  generateDrillDeck,
  type DrillCard,
  type DrillDeckId,
} from '../../core/drills';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export function MicroDrillsModal({
  visible,
  initialDeck = 'MENTAL_MATHS',
  onClose,
}: {
  visible: boolean;
  initialDeck?: DrillDeckId;
  onClose: () => void;
}) {
  const t = useTokens();
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const [deckId, setDeckId] = useState<DrillDeckId>(initialDeck);
  const [cards, setCards] = useState<DrillCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDeckId(initialDeck);
  }, [visible, initialDeck]);

  useEffect(() => {
    if (!visible) return;
    const deck = generateDrillDeck(deckId, 12, Date.now());
    setCards(deck);
    setIdx(0);
    setPicked(null);
    setCorrectCount(0);
    setSecondsLeft(120);
    setDone(false);
  }, [visible, deckId]);

  useEffect(() => {
    if (!visible || done) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setDone(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, done]);

  const card = cards[idx];
  const elapsed = 120 - secondsLeft;
  const avgSec = idx + (picked !== null ? 1 : 0) > 0
    ? (elapsed / Math.max(1, idx + (picked !== null ? 1 : 0))).toFixed(1)
    : '—';

  const handlePick = (optIdx: number) => {
    if (!card || picked !== null) return;
    setPicked(optIdx);
    const isRight = optIdx === card.correctIndex;
    if (isRight) {
      setCorrectCount((c) => c + 1);
      triggerSakuga({ kind: 'CORRECT_HIT', nonce: Date.now() });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } else {
      triggerSakuga({ kind: 'WRONG_HIT', nonce: Date.now() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= cards.length) {
      setDone(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <View style={styles.flex1}>
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
              Quick Grind
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              Speed Maths & Fast Reasoning · {secondsLeft}s left · {avgSec}s/Q
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.soft }}>Close</Text>
          </Pressable>
        </View>

        <View style={[styles.deckRowWrap, { borderBottomColor: t.rule }]}>
          <ScrollView
            horizontal
            style={styles.hScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.deckRow}
          >
            {DRILL_DECK_CATALOG.map((d) => {
              const active = deckId === d.id;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => setDeckId(d.id)}
                  style={[
                    styles.deckPill,
                    { borderColor: t.rule, backgroundColor: active ? t.ink : 'transparent' },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.deckPillText, { color: active ? t.onInk : t.text }]}
                  >
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.body}>
          {done || !card ? (
            <View style={styles.doneBox}>
              <Text style={[SWISS_TYPE.progressCount, { color: t.ink }]}>
                {correctCount} / {cards.length}
              </Text>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                Done · Avg {avgSec}s per question
              </Text>
              <Pressable
                onPress={() => {
                  setCards(generateDrillDeck(deckId, 12, Date.now()));
                  setIdx(0);
                  setPicked(null);
                  setCorrectCount(0);
                  setSecondsLeft(120);
                  setDone(false);
                }}
                style={[styles.primaryBtn, { backgroundColor: t.ink }]}
              >
                <Text style={[styles.primaryText, { color: t.onInk }]}>Practice again</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardArea}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Q {idx + 1} / {cards.length} · Score {correctCount}
              </Text>
              <Text style={[styles.prompt, { color: t.text }]}>{card.prompt}</Text>
              <View style={styles.opts}>
                {card.options.map((opt, optIdx) => {
                  const isChosen = picked === optIdx;
                  const isRight = optIdx === card.correctIndex;
                  const bg =
                    picked === null
                      ? 'transparent'
                      : isRight
                      ? t.donebg
                      : isChosen
                      ? t.rose
                      : 'transparent';
                  const fg =
                    picked !== null && (isRight || isChosen) ? '#FFFFFF' : t.text;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => handlePick(optIdx)}
                      style={[styles.optBtn, { borderColor: t.rule, backgroundColor: bg }]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.semibold, fontSize: 17, color: fg }}>
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {picked !== null ? (
                <View style={[styles.explainBox, { borderColor: t.rule, backgroundColor: t.wash }]}>
                  <Text style={[SWISS_TYPE.body, { color: t.text }]}>{card.explanation}</Text>
                  <Pressable onPress={handleNext} style={[styles.primaryBtn, { backgroundColor: t.ink }]}>
                    <Text style={[styles.primaryText, { color: t.onInk }]}>
                      {idx + 1 >= cards.length ? 'Finish Sprint' : 'Next →'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: RULE_WIDTH,
  },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  deckRowWrap: { flexGrow: 0, flexShrink: 0, borderBottomWidth: RULE_WIDTH },
  hScroll: { flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' },
  deckRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  deckPill: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 7, minHeight: 34, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  deckPillText: { fontFamily: ANEK_FONTS.bold, fontSize: 12.5, lineHeight: 16, includeFontPadding: false },
  body: { flex: 1, padding: 18, justifyContent: 'center' },
  doneBox: { alignItems: 'center', gap: 14 },
  cardArea: { gap: 14 },
  prompt: { fontFamily: ANEK_FONTS.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  opts: { gap: 10 },
  optBtn: { borderWidth: RULE_WIDTH, paddingVertical: 14, paddingHorizontal: 16, minHeight: 50, justifyContent: 'center' },
  explainBox: { borderWidth: RULE_WIDTH, padding: 14, gap: 12, marginTop: 6 },
  primaryBtn: { paddingVertical: 13, borderRadius: 24, alignItems: 'center', paddingHorizontal: 22 },
  primaryText: { fontFamily: ANEK_FONTS.bold, fontSize: 14, color: '#FFFFFF' },
});
