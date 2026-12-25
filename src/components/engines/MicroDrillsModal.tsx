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
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, RADIUS, TYPE } from '../../theme/tokens';

export type DrillInputMode = 'MCQ' | 'KEYPAD';

const KEYPAD_ROWS = [
  ['7', '8', '9'],
  ['4', '5', '6'],
  ['1', '2', '3'],
  ['⌫', '0', 'OK'],
] as const;

export function MicroDrillsModal({
  visible,
  initialDeck = 'MENTAL_MATHS',
  initialInputMode = 'MCQ',
  onClose,
}: {
  visible: boolean;
  initialDeck?: DrillDeckId;
  initialInputMode?: DrillInputMode;
  onClose: () => void;
}) {
  const t = useTokens();
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const logDrillSession = useExamStore((s) => s.logDrillSession);

  const [deckId, setDeckId] = useState<DrillDeckId>(initialDeck);
  const [inputMode, setInputMode] = useState<DrillInputMode>(initialInputMode);
  const [cards, setCards] = useState<DrillCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [answered, setAnswered] = useState<{ correct: boolean; pickedLabel: string } | null>(null);
  const [typedVal, setTypedVal] = useState('');
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setDeckId(initialDeck);
    setInputMode(initialInputMode);
  }, [visible, initialDeck, initialInputMode]);

  useEffect(() => {
    if (!visible) return;
    setCards(generateDrillDeck(deckId, 12, Date.now()));
    setIdx(0);
    setAnswered(null);
    setTypedVal('');
    setCorrectCount(0);
    setSecondsLeft(120);
    setDone(false);
    setSaved(false);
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
  const elapsed = Math.max(1, 120 - secondsLeft);
  const attempted = idx + (answered !== null ? 1 : 0);
  const avgSec = attempted > 0 ? Number((elapsed / attempted).toFixed(1)) : 0;

  // Persist completed drill run once
  useEffect(() => {
    if (!visible || !done || saved || cards.length === 0) return;
    setSaved(true);
    const total = Math.max(1, Math.min(cards.length, attempted || cards.length));
    logDrillSession({
      id: `drl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date_iso: getLogicalStudyDate(Date.now()),
      deck_id: deckId,
      taken_at: Date.now(),
      correct_count: correctCount,
      total_count: total,
      elapsed_sec: elapsed,
      avg_sec: Number((elapsed / total).toFixed(1)),
      input_mode: inputMode,
    });
  }, [visible, done, saved, cards.length, attempted, correctCount, deckId, elapsed, inputMode, logDrillSession]);

  const useKeypad = inputMode === 'KEYPAD' && Boolean(card?.isNumericAnswer);

  const commitAnswer = (isRight: boolean, pickedLabel: string) => {
    setAnswered({ correct: isRight, pickedLabel });
    if (isRight) {
      setCorrectCount((c) => c + 1);
      triggerSakuga({ kind: 'CORRECT_HIT', nonce: Date.now() });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } else {
      triggerSakuga({ kind: 'WRONG_HIT', nonce: Date.now() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
    }
  };

  const handlePickOption = (optIdx: number) => {
    if (!card || answered !== null) return;
    commitAnswer(optIdx === card.correctIndex, card.options[optIdx]);
  };

  const handleKeypadPress = (key: string) => {
    if (!card || answered !== null) return;
    if (key === '⌫') {
      setTypedVal((v) => v.slice(0, -1));
      return;
    }
    if (key === 'OK') {
      if (!typedVal.trim()) return;
      commitAnswer(typedVal.trim() === card.correctAnswer, typedVal.trim());
      return;
    }
    if (typedVal.length < 7) {
      setTypedVal((v) => v + key);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= cards.length) {
      setDone(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } else {
      setIdx((i) => i + 1);
      setAnswered(null);
      setTypedVal('');
    }
  };

  const restartSprint = () => {
    setCards(generateDrillDeck(deckId, 12, Date.now()));
    setIdx(0);
    setAnswered(null);
    setTypedVal('');
    setCorrectCount(0);
    setSecondsLeft(120);
    setDone(false);
    setSaved(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.line }]}>
          <View style={styles.flex1}>
            <Text style={[TYPE.sectionTitle, { color: t.text, fontSize: 18 }]}>Sharp start</Text>
            <Text style={[TYPE.mono, { color: t.muted }]}>
              {secondsLeft}s left · {attempted > 0 ? `${avgSec}s/Q` : '—'}
            </Text>
          </View>
          <Pressable
            onPress={() => setInputMode((m) => (m === 'MCQ' ? 'KEYPAD' : 'MCQ'))}
            style={[styles.modePill, { borderColor: t.line, backgroundColor: t.wash }]}
          >
            <Text style={{ fontFamily: FONTS.medium, fontSize: 12.5, color: t.text }}>
              {inputMode === 'MCQ' ? 'Keypad' : '4-tap'}
            </Text>
          </Pressable>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <Text style={{ fontFamily: FONTS.medium, fontSize: 13, color: t.soft }}>Close</Text>
          </Pressable>
        </View>

        <View style={[styles.deckRowWrap, { borderBottomColor: t.line }]}>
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
                    { borderColor: active ? t.ink : t.rule, backgroundColor: active ? t.ink : 'transparent' },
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

        <ScrollView contentContainerStyle={styles.body}>
          {done || !card ? (
            <View style={styles.doneBox}>
              <Text style={[TYPE.statValue, { color: t.ink, fontSize: 34 }]}>
                {correctCount} / {Math.max(1, attempted || cards.length)}
              </Text>
              <Text style={[TYPE.sectionTitle, { color: t.text }]}>
                Sprint saved · avg {avgSec}s/Q
              </Text>
              <Pressable onPress={restartSprint} style={[styles.primaryBtn, { backgroundColor: t.ctaBg }]}>
                <Text style={[styles.primaryText, { color: t.ctaFg }]}>Practice again</Text>
              </Pressable>
              <Pressable onPress={onClose} style={[styles.outlineBtn, { borderColor: t.line, backgroundColor: t.wash }]}>
                <Text style={{ fontFamily: FONTS.medium, fontSize: 14, color: t.text }}>Done</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.cardArea}>
              <Text style={[TYPE.mono, { color: t.muted }]}>
                Q {idx + 1} / {cards.length} · Score {correctCount}
              </Text>
              <Text style={[styles.prompt, { color: t.text }]}>{card.prompt}</Text>

              {useKeypad ? (
                <View style={styles.keypadWrap}>
                  <View
                    style={[
                      styles.displayBox,
                      {
                        borderColor:
                          answered === null ? t.rule : answered.correct ? t.donebg : t.rose,
                        backgroundColor: t.wash,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.displayText,
                        { color: typedVal ? t.text : t.soft },
                      ]}
                    >
                      {typedVal || 'Type answer'}
                    </Text>
                  </View>
                  {answered === null ? (
                    <View style={styles.padGrid}>
                      {KEYPAD_ROWS.map((row, rIdx) => (
                        <View key={rIdx} style={styles.padRow}>
                          {row.map((k) => {
                            const isOk = k === 'OK';
                            return (
                              <Pressable
                                key={k}
                                onPress={() => handleKeypadPress(k)}
                                style={[
                                  styles.padKey,
                                  {
                                    borderColor: isOk ? t.ink : t.rule,
                                    backgroundColor: isOk ? t.ink : t.paper,
                                  },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.padKeyText,
                                    { color: isOk ? t.onInk : t.text },
                                  ]}
                                >
                                  {k}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.opts}>
                  {card.options.map((opt, optIdx) => {
                    const isChosen = answered?.pickedLabel === opt;
                    const isRight = optIdx === card.correctIndex;
                    const bg =
                      answered === null
                        ? 'transparent'
                        : isRight
                        ? t.donebg
                        : isChosen
                        ? t.rose
                        : 'transparent';
                    const fg =
                      answered === null
                        ? t.text
                        : isRight
                        ? t.onDone
                        : isChosen
                        ? t.onRose
                        : t.text;
                    return (
                      <Pressable
                        key={`${opt}_${optIdx}`}
                        onPress={() => handlePickOption(optIdx)}
                        style={[styles.optBtn, { borderColor: t.rule, backgroundColor: bg }]}
                      >
                        <Text style={[styles.optText, { color: fg }]}>{opt}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {answered !== null ? (
                <View style={[styles.explainBox, { borderColor: t.line, backgroundColor: t.surface, borderRadius: RADIUS.lg }]}>
                  <Text
                    style={[
                      TYPE.meta,
                      {
                        fontFamily: FONTS.semibold,
                        color: answered.correct ? t.success : t.rose,
                      },
                    ]}
                  >
                    {answered.correct ? 'Correct' : `Answer: ${card.correctAnswer}`}
                  </Text>
                  <Text style={[TYPE.body, { color: t.text }]}>{card.explanation}</Text>
                  <Pressable onPress={handleNext} style={[styles.primaryBtn, { backgroundColor: t.ctaBg }]}>
                    <Text style={[styles.primaryText, { color: t.ctaFg }]}>
                      {idx + 1 >= cards.length ? 'Finish sprint' : 'Next'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>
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
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  modePill: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  deckRowWrap: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1 },
  hScroll: { flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  deckPill: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  deckPillText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    lineHeight: 16,
    includeFontPadding: false,
  },
  body: { padding: 16, paddingBottom: 40 },
  doneBox: { alignItems: 'center', gap: 14, paddingVertical: 32 },
  cardArea: { gap: 16 },
  prompt: {
    fontFamily: FONTS.monoMedium,
    fontSize: 26,
    lineHeight: 34,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  opts: { gap: 10 },
  optBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  optText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  keypadWrap: { gap: 12 },
  displayBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  displayText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  padGrid: { gap: 8 },
  padRow: { flexDirection: 'row', gap: 8 },
  padKey: {
    flex: 1,
    height: 52,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padKeyText: {
    fontFamily: FONTS.monoMedium,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  explainBox: { borderWidth: 1, borderRadius: RADIUS.lg, padding: 14, gap: 10, marginTop: 4 },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtn: {
    height: 44,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
});
