import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useKeepAwake } from 'expo-keep-awake';
import type { DbStudyBlockRow } from '../../db/repository';
import type { ErrorBucket } from '../../core/scoring';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

function KeepAwakeActive() {
  useKeepAwake();
  return null;
}

const BUCKETS: Array<{ key: ErrorBucket; label: string }> = [
  { key: 'CONCEPT', label: 'Concept' },
  { key: 'FORMULA', label: 'Formula' },
  { key: 'SILLY_NOT', label: 'Silly / NOT' },
  { key: 'TIME_TRAP', label: 'Time trap' },
  { key: 'BAD_50_50', label: 'Bad 50/50' },
];

export function FocusEngineModal({
  visible,
  block,
  initialMode = 'COUNTDOWN',
  initialMinutesOverride,
  onClose,
}: {
  visible: boolean;
  block: DbStudyBlockRow | null;
  initialMode?: 'COUNTDOWN' | 'STOPWATCH';
  initialMinutesOverride?: number | null;
  onClose: () => void;
}) {
  const t = useTokens();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const pyqQuestions = useExamStore((s) => s.pyqQuestions);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addMistakeCard = useExamStore((s) => s.addMistakeCard);
  const logTelemetry = useExamStore((s) => s.logTelemetry);
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const setZenDimActive = useSakugaStore((s) => s.setZenDimActive);

  const [mode, setMode] = useState<'COUNTDOWN' | 'STOPWATCH'>(initialMode);
  const [running, setRunning] = useState(true);
  const [zenDim, setZenDim] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState((initialMinutesOverride ?? block?.mins ?? 45) * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [replayEnabled, setReplayEnabled] = useState(false);
  const [replaySecLeft, setReplaySecLeft] = useState(0);
  const [showPrime, setShowPrime] = useState(false);
  const [primePicked, setPrimePicked] = useState<Record<string, number>>({});
  const [showMistake, setShowMistake] = useState(false);
  const [mSubject, setMSubject] = useState(block?.subject ?? 'Computers');
  const [mBucket, setMBucket] = useState<ErrorBucket>('CONCEPT');
  const [mPrompt, setMPrompt] = useState('');
  const [mAnswer, setMAnswer] = useState('');
  const [mPhotoUri, setMPhotoUri] = useState<string | null>(null);

  const startedAtRef = useRef(Date.now());
  const fired5mRef = useRef(false);

  const topic = useMemo(
    () => (block?.topic_id ? canonicalTopics.find((c) => c.id === block.topic_id) ?? null : null),
    [block?.topic_id, canonicalTopics],
  );
  const subtopics = useMemo<string[]>(() => {
    try {
      return topic?.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
    } catch {
      return [];
    }
  }, [topic?.subtopics_json]);
  const subtopicsDone = useMemo<string[]>(() => {
    try {
      return topic?.subtopics_done_json ? JSON.parse(topic.subtopics_done_json) : [];
    } catch {
      return [];
    }
  }, [topic?.subtopics_done_json]);

  const primeQuestions = useMemo(() => {
    if (!block?.topic_id) return pyqQuestions.slice(0, 2);
    const matching = pyqQuestions.filter((q) => q.canonical_topic_id === block.topic_id);
    return (matching.length >= 2 ? matching : pyqQuestions.filter((q) => q.subject === block.subject)).slice(0, 2);
  }, [block?.topic_id, block?.subject, pyqQuestions]);

  useEffect(() => {
    if (!visible) {
      setZenDimActive(false);
      return;
    }
    startedAtRef.current = Date.now();
    fired5mRef.current = false;
    setMode(initialMode);
    setRunning(true);
    setSecondsLeft((initialMinutesOverride ?? block?.mins ?? 45) * 60);
    setElapsedSec(0);
    setReplaySecLeft(0);
    setShowPrime(false);
    setPrimePicked({});
    setMSubject(block?.subject ?? 'Computers');
  }, [visible, block, initialMode, initialMinutesOverride, setZenDimActive]);

  useEffect(() => {
    setZenDimActive(visible && (zenDim || replaySecLeft > 0));
  }, [visible, zenDim, replaySecLeft, setZenDimActive]);

  const confirmExit = useCallback(() => {
    if (elapsedSec <= 10) {
      onClose();
      return;
    }
    Alert.alert('End focus session?', 'Your timer has been running. Close without saving completion?', [
      { text: 'Keep studying', style: 'cancel' },
      { text: 'Exit', style: 'destructive', onPress: onClose },
    ]);
  }, [elapsedSec, onClose]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, confirmExit]);

  useEffect(() => {
    if (!visible || !running) return;
    const id = setInterval(() => {
      if (replaySecLeft > 0) {
        setReplaySecLeft((r) => {
          if (r <= 1) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
            return 0;
          }
          return r - 1;
        });
        return;
      }
      setElapsedSec((e) => {
        const next = e + 1;
        if (replayEnabled && next > 0 && next % 1200 === 0) {
          setReplaySecLeft(15);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        }
        return next;
      });
      setSecondsLeft((s) => {
        const next = Math.max(0, s - 1);
        if (mode === 'COUNTDOWN' && next === 300 && !fired5mRef.current) {
          fired5mRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          triggerSakuga({ kind: 'FINAL_5M', nonce: Date.now() });
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, running, mode, replayEnabled, replaySecLeft, triggerSakuga]);

  const isIgnitionDone =
    initialMinutesOverride === 5 && mode === 'COUNTDOWN' && secondsLeft === 0;
  const displaySec = mode === 'COUNTDOWN' ? secondsLeft : elapsedSec;
  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');

  const isDim = zenDim || replaySecLeft > 0;
  const bg = isDim ? '#000000' : t.paper;
  const fg = isDim ? '#969CC4' : t.text;
  const ruleCol = isDim ? '#1A1E38' : t.rule;

  const handleFinish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    logTelemetry(startedAtRef.current, Date.now(), block?.id ?? null, true);
    if (block && block.status !== 'DONE') {
      const res = toggleBlockDone(block.id);
      if (res.allDayDone) {
        triggerSakuga({ kind: 'DAY_CLEARED', nonce: Date.now(), dayNumber: res.dayIndex });
      } else {
        triggerSakuga({ kind: 'BLOCK_DONE', nonce: Date.now() });
      }
    }
    setZenDimActive(false);
    onClose();
  };

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets[0]) setMPhotoUri(res.assets[0].uri);
  };

  const handleSaveMistake = () => {
    if (!mPrompt.trim()) return;
    addMistakeCard({
      subject: mSubject,
      bucket: mBucket,
      prompt: mPrompt.trim(),
      answer: mAnswer.trim() || 'Review this rule in Atlas.',
      photoUri: mPhotoUri,
      canonicalTopicId: block?.topic_id ?? null,
    });
    setMPrompt('');
    setMAnswer('');
    setMPhotoUri(null);
    setShowMistake(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmExit}>
      {visible ? <KeepAwakeActive /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <SafeAreaView style={[styles.root, { backgroundColor: bg }]}>
          <View style={[styles.topBar, { borderBottomColor: ruleCol }]}>
            <Pressable
              onPress={() => setMode((m) => (m === 'COUNTDOWN' ? 'STOPWATCH' : 'COUNTDOWN'))}
              style={[styles.pill, { borderColor: ruleCol }]}
            >
              <Text style={[styles.pillText, { color: fg }]}>
                {mode === 'COUNTDOWN' ? 'Countdown' : 'Stopwatch'}
              </Text>
            </Pressable>
            <View style={styles.topRight}>
              <Pressable
                onPress={() => setShowPrime((p) => !p)}
                style={[styles.pill, { borderColor: ruleCol, backgroundColor: showPrime ? t.rose : 'transparent' }]}
              >
                <Text style={[styles.pillText, { color: showPrime ? '#FFFFFF' : fg }]}>2Q warm-up</Text>
              </Pressable>
              <Pressable
                onPress={() => setReplayEnabled((r) => !r)}
                style={[styles.pill, { borderColor: ruleCol, backgroundColor: replayEnabled ? t.ink : 'transparent' }]}
              >
                <Text style={[styles.pillText, { color: replayEnabled ? '#FFFFFF' : fg }]}>Eye rest</Text>
              </Pressable>
              <Pressable
                onPress={() => setZenDim((z) => !z)}
                style={[styles.pill, { borderColor: ruleCol, backgroundColor: zenDim ? '#2B3FCB' : 'transparent' }]}
              >
                <Text style={[styles.pillText, { color: zenDim ? '#FFFFFF' : fg }]}>Zen</Text>
              </Pressable>
              <Pressable onPress={confirmExit} style={styles.closeBtn} hitSlop={8}>
                <Text style={[styles.pillText, { color: t.soft }]}>Close</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
            {replaySecLeft > 0 ? (
              <View style={[styles.replayBox, { borderColor: ruleCol }]}>
                <Text style={[SWISS_TYPE.headerTitle, { color: '#FFFFFF' }]}>
                  Eye rest · {replaySecLeft}s
                </Text>
                <Text style={[SWISS_TYPE.body, { color: '#969CC4', textAlign: 'center' }]}>
                  Close your eyes for 15 seconds to help remember what you just studied.
                </Text>
                <Pressable onPress={() => setReplaySecLeft(0)} style={[styles.pill, { borderColor: '#39417A' }]}>
                  <Text style={[styles.pillText, { color: '#FFFFFF' }]}>Resume</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[SWISS_TYPE.meta, { color: isDim ? '#969CC4' : t.soft }]}>
                  {block?.subject ?? 'Focus'} · {initialMinutesOverride === 5 ? '5-min warm-up' : `${block?.mins ?? 45} min`}
                </Text>
                <Text style={[SWISS_TYPE.blockTitle, { color: fg, textAlign: 'center' }]}>
                  {block?.title ?? 'Study Session'}
                </Text>
                <Text style={[SWISS_TYPE.tabularClock, { color: fg }]}>
                  {mm}:{ss}
                </Text>

                {isIgnitionDone ? (
                  <View style={[styles.ignitionBanner, { borderColor: t.rose, backgroundColor: t.wash }]}>
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.rose }}>
                      Momentum locked! Continue remaining {(block?.mins ?? 45) - 5}m?
                    </Text>
                    <Pressable
                      onPress={() => setSecondsLeft(Math.max(5, (block?.mins ?? 45) - 5) * 60)}
                      style={[styles.primaryBtn, { backgroundColor: t.ink }]}
                    >
                      <Text style={styles.primaryText}>Continue full block →</Text>
                    </Pressable>
                  </View>
                ) : null}

                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => setRunning((r) => !r)}
                    style={[styles.pillLarge, { borderColor: ruleCol }]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: fg }}>
                      {running ? 'Pause' : 'Resume'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={handleFinish} style={[styles.pillLarge, { backgroundColor: t.donebg, borderColor: t.donebg }]}>
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: '#FFFFFF' }}>
                      Mark done ✓
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => setShowMistake((m) => !m)} style={[styles.pillLarge, { borderColor: t.rose }]}>
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.rose }}>
                      + Mistake
                    </Text>
                  </Pressable>
                </View>

                {/* Opt-In 2Q Pre-Test Prime */}
                {showPrime && primeQuestions.length > 0 ? (
                  <View style={[styles.panel, { borderColor: t.rose, backgroundColor: isDim ? '#0D1024' : t.wash }]}>
                    <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
                      Try 2 questions first before reading notes
                    </Text>
                    {primeQuestions.map((pq) => {
                      let opts: string[] = [];
                      try {
                        opts = JSON.parse(pq.options_json);
                      } catch {
                        opts = [];
                      }
                      const chosen = primePicked[pq.id];
                      return (
                        <View key={pq.id} style={styles.primeCard}>
                          <Text style={[SWISS_TYPE.body, { color: fg, fontFamily: ANEK_FONTS.semibold }]}>
                            {pq.stem}
                          </Text>
                          {opts.map((opt, oi) => {
                            const isSel = chosen === oi;
                            const isRight = oi === pq.correct_index;
                            const bgOpt =
                              chosen === undefined
                                ? 'transparent'
                                : isRight
                                ? t.donebg
                                : isSel
                                ? t.rose
                                : 'transparent';
                            return (
                              <Pressable
                                key={opt}
                                onPress={() => setPrimePicked((prev) => ({ ...prev, [pq.id]: oi }))}
                                style={[styles.primeOpt, { borderColor: ruleCol, backgroundColor: bgOpt }]}
                              >
                                <Text style={{ fontFamily: ANEK_FONTS.medium, fontSize: 13, color: chosen !== undefined && (isRight || isSel) ? '#FFFFFF' : fg }}>
                                  {opt}
                                </Text>
                              </Pressable>
                            );
                          })}
                          {chosen !== undefined ? (
                            <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
                              Shortcut: {pq.shortcut_tip}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {/* Live Subtopic Checklist */}
                {topic && subtopics.length > 0 ? (
                  <View style={[styles.panel, { borderColor: ruleCol }]}>
                    <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                      SUBTOPIC CHECKLIST ({subtopicsDone.length}/{subtopics.length})
                    </Text>
                    {subtopics.map((st) => {
                      const checked = subtopicsDone.includes(st);
                      return (
                        <Pressable
                          key={st}
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                            toggleTopicSubtopicDone(topic.id, st);
                          }}
                          style={[styles.subRow, { borderTopColor: t.line }]}
                        >
                          <View
                            style={[
                              styles.checkSq,
                              { borderColor: checked ? t.donebg : ruleCol, backgroundColor: checked ? t.donebg : 'transparent' },
                            ]}
                          >
                            {checked ? <Text style={styles.checkGlyph}>✓</Text> : null}
                          </View>
                          <Text
                            style={[
                              SWISS_TYPE.body,
                              { color: checked ? t.soft : fg, textDecorationLine: checked ? 'line-through' : 'none', flex: 1 },
                            ]}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {/* Inline Quick Mistake Capture */}
                {showMistake ? (
                  <View style={[styles.panel, { borderColor: ruleCol, backgroundColor: isDim ? '#0D1024' : t.wash }]}>
                    <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Save a mistake</Text>
                    <View style={styles.bucketRow}>
                      {BUCKETS.map((b) => (
                        <Pressable
                          key={b.key}
                          onPress={() => setMBucket(b.key)}
                          style={[
                            styles.pill,
                            { borderColor: ruleCol, backgroundColor: mBucket === b.key ? t.rose : 'transparent' },
                          ]}
                        >
                          <Text style={[styles.pillText, { color: mBucket === b.key ? '#FFFFFF' : fg }]}>
                            {b.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={mPrompt}
                      onChangeText={setMPrompt}
                      placeholder="Question / rule you missed..."
                      placeholderTextColor={t.soft}
                      style={[styles.input, { borderColor: ruleCol, color: fg }]}
                    />
                    <TextInput
                      value={mAnswer}
                      onChangeText={setMAnswer}
                      placeholder="Short fix / trap note..."
                      placeholderTextColor={t.soft}
                      style={[styles.input, { borderColor: ruleCol, color: fg }]}
                    />
                    <View style={styles.bucketRow}>
                      <Pressable onPress={handlePickPhoto} style={[styles.pill, { borderColor: ruleCol }]}>
                        <Text style={[styles.pillText, { color: fg }]}>
                          {mPhotoUri ? 'Photo attached ✓' : '+ Photo'}
                        </Text>
                      </Pressable>
                      <Pressable onPress={handleSaveMistake} style={[styles.primaryBtn, { backgroundColor: t.donebg }]}>
                        <Text style={styles.primaryText}>Save mistake</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: RULE_WIDTH,
    gap: 8,
    flexWrap: 'wrap',
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  pill: { borderWidth: RULE_WIDTH, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, minHeight: 32, justifyContent: 'center' },
  pillText: { fontFamily: ANEK_FONTS.bold, fontSize: 12 },
  closeBtn: { paddingHorizontal: 6, paddingVertical: 6 },
  scrollBody: { padding: 18, alignItems: 'center', gap: 14, paddingBottom: 42 },
  replayBox: { borderWidth: RULE_WIDTH, padding: 28, alignItems: 'center', gap: 14, marginTop: 60 },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  pillLarge: { borderWidth: RULE_WIDTH, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 12 },
  ignitionBanner: { width: '100%', borderWidth: RULE_WIDTH, padding: 14, gap: 10, alignItems: 'center' },
  panel: { width: '100%', borderWidth: RULE_WIDTH, padding: 14, gap: 10, marginTop: 4 },
  primeCard: { gap: 6, paddingTop: 6 },
  primeOpt: { borderWidth: RULE_WIDTH, paddingHorizontal: 10, paddingVertical: 8 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  checkSq: { width: 20, height: 20, borderWidth: RULE_WIDTH, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  checkGlyph: { color: '#FFFFFF', fontFamily: ANEK_FONTS.bold, fontSize: 12, lineHeight: 14 },
  bucketRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  input: { borderWidth: RULE_WIDTH, paddingHorizontal: 10, paddingVertical: 8, fontFamily: ANEK_FONTS.regular, fontSize: 14 },
  primaryBtn: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 },
  primaryText: { fontFamily: ANEK_FONTS.bold, fontSize: 13, color: '#FFFFFF' },
});
