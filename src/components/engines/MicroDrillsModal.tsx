import React, { useEffect, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { OutlineButton, PrimaryButton } from '../primitives';
import {
  DRILL_DECK_CATALOG,
  generateDrillDeck,
  shouldPersistDrillRun,
  type DrillCard,
  type DrillDeckId,
} from '../../core/drills';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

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
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const drillTopicLinks = useLearningStore((s) => s.drillTopicLinks);
  const setDrillTopicLink = useLearningStore((s) => s.setDrillTopicLink);
  const recordPractice = useLearningStore((s) => s.recordPractice);
  const [showTopicPicker, setShowTopicPicker] = useState(false);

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
    // Pause countdown while reading explanations so s/Q reflects answering speed only
    if (!visible || done || answered !== null) return;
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
  }, [visible, done, answered]);

  const card = cards[idx];
  const elapsed = Math.max(1, 120 - secondsLeft);
  const attempted = idx + (answered !== null ? 1 : 0);
  const avgSec = attempted > 0 ? Number((elapsed / attempted).toFixed(1)) : 0;
  const drainPct = Math.max(0, Math.min(100, (secondsLeft / 120) * 100));

  useEffect(() => {
    if (!visible || !done || saved || cards.length === 0) return;
    setSaved(true);
    if (!shouldPersistDrillRun(attempted)) return;
    const total = Math.max(1, Math.min(cards.length, attempted));
    const drillId = `drl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const link = drillTopicLinks[deckId] ?? null;
    logDrillSession({
      id: drillId,
      date_iso: getLogicalStudyDate(Date.now()),
      deck_id: deckId,
      taken_at: Date.now(),
      correct_count: correctCount,
      total_count: total,
      elapsed_sec: elapsed,
      avg_sec: Number((elapsed / total).toFixed(1)),
      input_mode: inputMode,
      syllabus_point_id: link?.topicId ?? null,
      subtopic_id: link?.subtopicId ?? null,
    });
    if (link) {
      recordPractice({
        workspaceId: activeWorkspaceId,
        syllabusPointId: link.topicId,
        subtopicId: link.subtopicId ?? null,
        sourceKind: 'DRILL',
        deckId,
        attempted: total,
        correct: correctCount,
        timeSpentSec: elapsed,
        drillSessionId: drillId,
      });
    }
  }, [
    visible,
    done,
    saved,
    cards.length,
    attempted,
    correctCount,
    deckId,
    elapsed,
    inputMode,
    logDrillSession,
    drillTopicLinks,
    recordPractice,
    activeWorkspaceId,
  ]);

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

  const requestClose = () => {
    if (attempted > 0 && !done) {
      showKuonAlert(
        'Discard current sprint?',
        `You have answered ${attempted} question${attempted === 1 ? '' : 's'}. Closing now will not save this run.`,
        [
          { text: 'Keep going', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ],
      );
      return;
    }
    onClose();
  };

  const requestDeckSwitch = (nextDeckId: DrillDeckId) => {
    if (nextDeckId === deckId) return;
    if (attempted > 0 && !done) {
      showKuonAlert(
        'Switch deck?',
        'Switching decks resets your current sprint without saving.',
        [
          { text: 'Stay here', style: 'cancel' },
          { text: 'Switch', style: 'destructive', onPress: () => setDeckId(nextDeckId) },
        ],
      );
      return;
    }
    setDeckId(nextDeckId);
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

  const promptLen = card?.prompt.length ?? 0;
  const promptFontSize = promptLen <= 14 ? 60 : promptLen <= 28 ? 42 : 28;
  const promptLineHeight = promptLen <= 14 ? 64 : promptLen <= 28 ? 46 : 34;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={requestClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
        {/* Top Countdown Bar */}
        <View style={styles.header}>
          <View style={styles.countdownCol}>
            <Text
              style={[
                TYPE.display,
                {
                  fontSize: 56,
                  lineHeight: 56,
                  color: secondsLeft <= 20 ? t.nowText : t.fg,
                },
              ]}
              allowFontScaling={false}
            >
              {secondsLeft}
            </Text>
            <Text style={[TYPE.label, { color: t.inkMuted, marginLeft: 4 }]}>
              SEC · Q{idx + 1}/{cards.length}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <OutlineButton
              label={inputMode === 'MCQ' ? 'KEYPAD' : '4-TAP'}
              height={40}
              onPress={() => setInputMode((m) => (m === 'MCQ' ? 'KEYPAD' : 'MCQ'))}
            />
            <Pressable
              onPress={requestClose}
              accessibilityLabel="Close sprint"
              style={styles.closeBtn}
            >
              <X size={22} strokeWidth={2} color={t.fg} />
            </Pressable>
          </View>
        </View>

        {/* Draining Horizontal Rule */}
        <View style={[styles.drainTrack, { backgroundColor: t.hairline }]}>
          <View
            style={[
              styles.drainFill,
              {
                width: `${drainPct}%`,
                backgroundColor: secondsLeft <= 20 ? t.nowFill : t.actionFill,
              },
            ]}
          />
        </View>

        {/* Deck Strip */}
        <View style={[styles.deckRowWrap, { borderBottomColor: t.hairline }]}>
          <ScrollView
            horizontal
            style={{ flexGrow: 0, flexShrink: 0 }}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.deckRow}
          >
            {DRILL_DECK_CATALOG.map((d) => {
              const active = deckId === d.id;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => requestDeckSwitch(d.id)}
                  style={[
                    styles.deckPill,
                    {
                      borderColor: active ? t.actionFill : t.controlOutline,
                      backgroundColor: active ? t.actionFill : t.bg,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[TYPE.label, { color: active ? t.onFill : t.fg, fontSize: 11 }]}
                  >
                    {d.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {done || !card ? (
          <View style={styles.doneBox}>
            <Text style={[TYPE.display, { fontSize: 72, lineHeight: 74, color: t.actionText }]}>
              {correctCount}/{Math.max(1, attempted || cards.length)}
            </Text>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              SAVED · AVG {avgSec}S / QUESTION
            </Text>
            <View style={{ width: '100%', gap: 6 }}>
              <OutlineButton
                label={
                  drillTopicLinks[deckId]
                    ? `Linked: ${canonicalTopics.find((ct) => ct.id === drillTopicLinks[deckId]?.topicId)?.title ?? 'Topic'}`
                    : 'Link to syllabus topic (optional)'
                }
                height={42}
                onPress={() => setShowTopicPicker((v) => !v)}
              />
              {showTopicPicker ? (
                <ScrollView
                  style={{ maxHeight: 150, borderWidth: GRID.ruleHair, borderColor: t.hairline }}
                >
                  <Pressable
                    onPress={() => {
                      setDrillTopicLink(deckId, null);
                      setShowTopicPicker(false);
                    }}
                    style={{ padding: 10, borderBottomWidth: GRID.ruleHair, borderBottomColor: t.hairline }}
                  >
                    <Text style={[TYPE.meta, { color: t.inkMuted }]}>Unlinked (keep unmapped)</Text>
                  </Pressable>
                  {canonicalTopics
                    .filter((ct) =>
                      workspaceTopics.some(
                        (wt) => wt.workspace_id === activeWorkspaceId && wt.topic_id === ct.id,
                      ),
                    )
                    .slice(0, 40)
                    .map((ct) => (
                      <Pressable
                        key={ct.id}
                        onPress={() => {
                          setDrillTopicLink(deckId, { topicId: ct.id, subtopicId: null });
                          setShowTopicPicker(false);
                        }}
                        style={{ padding: 10, borderBottomWidth: GRID.ruleHair, borderBottomColor: t.hairline }}
                      >
                        <Text style={[TYPE.meta, { color: t.fg }]}>
                          {ct.subject} · {ct.title}
                        </Text>
                      </Pressable>
                    ))}
                </ScrollView>
              ) : null}
            </View>
            <View style={styles.doneActions}>
              <PrimaryButton label="Practice again" onPress={restartSprint} style={styles.flex1} />
              <OutlineButton
                label="Done"
                height={GRID.ctaHeight}
                onPress={onClose}
                style={styles.flex1}
              />
            </View>
          </View>
        ) : (
          <View style={styles.sprintBody}>
            {/* Centered Big Question */}
            <View style={styles.questionArea}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                SCORE {correctCount} · {attempted > 0 ? `${avgSec}S/Q` : 'READY'}
              </Text>
              <Text
                style={{
                  fontFamily: FONTS.condensed,
                  fontSize: promptFontSize,
                  lineHeight: promptLineHeight,
                  color: t.fg,
                  textAlign: 'center',
                  marginTop: 12,
                }}
              >
                {card.prompt}
              </Text>
            </View>

            {/* Feedback Banner */}
            {answered !== null ? (
              <View
                style={[
                  styles.explainBand,
                  {
                    backgroundColor: t.plane,
                    borderLeftColor: answered.correct ? t.actionFill : t.nowFill,
                  },
                ]}
              >
                <View style={styles.feedbackTitleRow}>
                  {answered.correct ? (
                    <Check size={16} strokeWidth={2.6} color={t.actionText} />
                  ) : (
                    <X size={16} strokeWidth={2.6} color={t.nowText} />
                  )}
                  <Text
                    style={[
                      TYPE.label,
                      { color: answered.correct ? t.actionText : t.nowText },
                    ]}
                  >
                    {answered.correct ? 'CORRECT' : `WRONG · ANSWER ${card.correctAnswer}`}
                  </Text>
                </View>
                <Text style={[TYPE.bodyMuted, { color: t.fg, marginTop: 4 }]}>
                  {card.explanation}
                </Text>
              </View>
            ) : null}

            {/* Thumb-First Bottom Controls — keep 2x2 tiles visible with ✓/× ink stamps */}
            <View style={styles.bottomArea}>
              {useKeypad && answered === null ? (
                <View style={styles.keypadWrap}>
                  <View
                    style={[
                      styles.displayBox,
                      { borderColor: t.controlOutline, backgroundColor: t.plane },
                    ]}
                  >
                    <Text
                      style={[
                        TYPE.numeral,
                        { color: typedVal ? t.fg : t.inkMuted },
                      ]}
                    >
                      {typedVal || '—'}
                    </Text>
                  </View>
                  <View style={styles.padGrid}>
                    {KEYPAD_ROWS.map((row, rIdx) => (
                      <View key={rIdx} style={styles.padRow}>
                        {row.map((k) => {
                          const isOk = k === 'OK';
                          return (
                            <Pressable
                              key={k}
                              onPress={() => handleKeypadPress(k)}
                              style={({ pressed }) => [
                                styles.padKey,
                                {
                                  borderColor: isOk ? t.actionFill : t.controlOutline,
                                  backgroundColor: isOk
                                    ? t.actionFill
                                    : pressed
                                      ? t.plane
                                      : t.bg,
                                  opacity: isOk && pressed ? 0.82 : 1,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  TYPE.numeral,
                                  {
                                    fontSize: 28,
                                    lineHeight: 30,
                                    color: isOk ? t.onFill : t.fg,
                                  },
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
                </View>
              ) : !useKeypad ? (
                <View style={styles.optGrid}>
                  {[0, 2].map((rowStart) => (
                    <View key={rowStart} style={styles.optRow}>
                      {card.options.slice(rowStart, rowStart + 2).map((opt, offset) => {
                        const optIdx = rowStart + offset;
                        const isRight = optIdx === card.correctIndex;
                        const isPicked = answered !== null && answered.pickedLabel === opt;
                        const showRightStamp = answered !== null && isRight;
                        const showWrongStamp = answered !== null && isPicked && !isRight;
                        const tileBg = showRightStamp
                          ? t.actionFill
                          : showWrongStamp
                            ? t.nowFill
                            : t.bg;
                        const tileBorder = showRightStamp
                          ? t.actionFill
                          : showWrongStamp
                            ? t.nowFill
                            : t.controlOutline;
                        const tileFg =
                          showRightStamp || showWrongStamp ? t.onFill : t.fg;
                        return (
                          <Pressable
                            key={`${opt}_${optIdx}`}
                            disabled={answered !== null}
                            onPress={() => handlePickOption(optIdx)}
                            accessibilityRole="button"
                            accessibilityLabel={`${opt}${showRightStamp ? ', correct' : showWrongStamp ? ', wrong' : ''}`}
                            style={({ pressed }) => [
                              styles.optTile,
                              {
                                borderColor: tileBorder,
                                backgroundColor:
                                  answered === null && pressed ? t.plane : tileBg,
                                opacity:
                                  answered !== null && !showRightStamp && !showWrongStamp
                                    ? 0.45
                                    : 1,
                              },
                            ]}
                          >
                            {showRightStamp || showWrongStamp ? (
                              <View style={{ position: 'absolute', top: 8, right: 8 }}>
                                {showRightStamp ? (
                                  <Check size={18} strokeWidth={2.8} color={t.onFill} />
                                ) : (
                                  <X size={18} strokeWidth={2.8} color={t.onFill} />
                                )}
                              </View>
                            ) : null}
                            <Text
                              style={[
                                TYPE.numeral,
                                {
                                  fontSize: opt.length > 8 ? 22 : 30,
                                  lineHeight: opt.length > 8 ? 26 : 34,
                                  color: tileFg,
                                  textAlign: 'center',
                                },
                              ]}
                            >
                              {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>
              ) : null}

              {answered !== null ? (
                <View style={{ marginTop: 10 }}>
                  <PrimaryButton
                    label={idx + 1 >= cards.length ? 'Finish sprint' : 'Next question'}
                    size="lg"
                    onPress={handleNext}
                  />
                </View>
              ) : null}
            </View>
          </View>
        )}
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
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  countdownCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  closeBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  drainTrack: {
    height: 6,
    width: '100%',
  },
  drainFill: {
    height: '100%',
  },
  deckRowWrap: {
    borderBottomWidth: GRID.ruleHair,
  },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  deckPill: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sprintBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 18,
    paddingBottom: 16,
  },
  questionArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  explainBand: {
    borderLeftWidth: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  feedbackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomArea: {
    width: '100%',
  },
  optGrid: {
    gap: 10,
  },
  optRow: {
    flexDirection: 'row',
    gap: 10,
  },
  optTile: {
    flex: 1,
    height: 104,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  keypadWrap: {
    gap: 10,
  },
  displayBox: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padGrid: {
    gap: 8,
  },
  padRow: {
    flexDirection: 'row',
    gap: 8,
  },
  padKey: {
    flex: 1,
    height: 64,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: GRID.outerMargin,
    gap: 16,
  },
  doneActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 12,
  },
});
