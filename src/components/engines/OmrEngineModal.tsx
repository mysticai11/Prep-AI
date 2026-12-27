import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  BackHandler,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import {
  evaluateOmrAttempt,
  type ConfidenceTag,
  type ErrorBucket,
  type OmrQuestionInput,
} from '../../core/scoring';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

function KeepAwakeOmr() {
  useKeepAwake();
  return null;
}

interface OmrRowState {
  qNo: number;
  subject: string;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  confidence: ConfidenceTag;
  markedPass2: boolean;
  isWrongInGrade: boolean;
  bucket: ErrorBucket;
}

const OPTIONS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

export function OmrEngineModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const logMockAttempt = useExamStore((s) => s.logMockAttempt);
  const addMistakeCard = useExamStore((s) => s.addMistakeCard);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const totalQ = ws?.total_questions && ws.total_questions > 0 ? ws.total_questions : 80;
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["Computers","Maths","GK & J&K","English"]');
    } catch {
      return ['Computers', 'Maths', 'GK & J&K', 'English'];
    }
  }, [ws?.subjects_json]);

  const [pass, setPass] = useState<1 | 2>(1);
  const [roundNum, setRoundNum] = useState<1 | 2 | 3>(1);
  const [calmSecLeft, setCalmSecLeft] = useState(0);
  const [shiftDiff, setShiftDiff] = useState<'EASY' | 'MODERATE' | 'HARD'>('MODERATE');
  const [percentileText, setPercentileText] = useState('');
  const [percentileError, setPercentileError] = useState<string | null>(null);
  const [pass1Sec, setPass1Sec] = useState(0);
  const [pass2Sec, setPass2Sec] = useState(0);
  const [phase, setPhase] = useState<'ATTEMPT' | 'GRADE'>('ATTEMPT');
  const [rows, setRows] = useState<OmrRowState[]>([]);

  useEffect(() => {
    if (!visible || calmSecLeft <= 0) return;
    const id = setInterval(() => setCalmSecLeft((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [visible, calmSecLeft]);

  useEffect(() => {
    if (!visible) return;
    setPass(1);
    setPass1Sec(0);
    setPass2Sec(0);
    setPhase('ATTEMPT');
    const perSec = Math.max(1, Math.ceil(totalQ / Math.max(1, subjects.length)));
    setRows(
      Array.from({ length: totalQ }, (_, i) => ({
        qNo: i + 1,
        subject: subjects[Math.min(subjects.length - 1, Math.floor(i / perSec))] ?? 'General',
        selectedOption: null,
        confidence: 'SURE',
        markedPass2: false,
        isWrongInGrade: false,
        bucket: 'CONCEPT',
      })),
    );
  }, [visible, totalQ, subjects]);

  useEffect(() => {
    if (!visible || phase !== 'ATTEMPT') return;
    const id = setInterval(() => {
      if (pass === 1) setPass1Sec((s) => s + 1);
      else setPass2Sec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [visible, phase, pass]);

  const hasAnswered = useMemo(() => rows.some((r) => r.selectedOption !== null), [rows]);

  const confirmExit = useCallback(() => {
    if (phase !== 'ATTEMPT' || (!hasAnswered && pass1Sec < 10)) {
      onClose();
      return;
    }
    showKuonAlert(
      'Exit OMR sheet?',
      'Your marked bubbles and pass timers will be discarded.',
      [
        { text: 'Stay', style: 'cancel' },
        { text: 'Exit', style: 'destructive', onPress: onClose },
      ],
    );
  }, [phase, hasAnswered, pass1Sec, onClose]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, confirmExit]);

  const visibleRows = useMemo(
    () =>
      phase === 'ATTEMPT' && pass === 2
        ? rows.filter((r) => r.markedPass2 || r.selectedOption === null)
        : phase === 'GRADE'
        ? rows.filter((r) => r.selectedOption !== null)
        : rows,
    [rows, phase, pass],
  );

  const selectOpt = (qNo: number, opt: 'A' | 'B' | 'C' | 'D') => {
    Haptics.selectionAsync().catch(() => undefined);
    setRows((prev) =>
      prev.map((r) =>
        r.qNo === qNo
          ? { ...r, selectedOption: r.selectedOption === opt ? null : opt }
          : r,
      ),
    );
  };

  const cycleConf = (qNo: number) => {
    const order: ConfidenceTag[] = ['SURE', 'FIFTY_FIFTY', 'GUESS'];
    setRows((prev) =>
      prev.map((r) =>
        r.qNo === qNo
          ? { ...r, confidence: order[(order.indexOf(r.confidence) + 1) % 3] }
          : r,
      ),
    );
  };

  const togglePass2Mark = (qNo: number) => {
    setRows((prev) =>
      prev.map((r) => (r.qNo === qNo ? { ...r, markedPass2: !r.markedPass2 } : r)),
    );
  };

  const toggleWrongGrade = (qNo: number) => {
    setRows((prev) =>
      prev.map((r) =>
        r.qNo === qNo ? { ...r, isWrongInGrade: !r.isWrongInGrade } : r,
      ),
    );
  };

  const handleSaveResult = () => {
    const inputs: OmrQuestionInput[] = rows.map((r) => ({
      qNo: r.qNo,
      subject: r.subject,
      selectedOption: r.selectedOption,
      correctOption: r.isWrongInGrade
        ? r.selectedOption === 'A'
          ? 'B'
          : 'A'
        : r.selectedOption ?? 'A',
      confidence: r.confidence,
      bucketIfWrong: r.bucket,
    }));

    const evaluated = evaluateOmrAttempt({
      questions: inputs,
      posMark: ws?.pos_mark ?? 1,
      negMark: ws?.neg_mark ?? 0.25,
    });

    let parsedPercentile: number | null = null;
    const rawPct = percentileText.trim();
    if (rawPct.length > 0) {
      const val = Number(rawPct);
      if (!Number.isFinite(val) || val < 0 || val > 100) {
        setPercentileError('Enter a percentile between 0 and 100.');
        return;
      }
      parsedPercentile = val;
    }
    setPercentileError(null);

    logMockAttempt({
      id: `omr_${Date.now()}`,
      workspace_id: ws?.id ?? 'jkssb',
      taken_at: Date.now(),
      score: evaluated.score,
      max_marks: evaluated.maxMarks,
      pass1_sec: pass1Sec,
      pass2_sec: pass2Sec,
      sure_correct: evaluated.sureCorrect,
      sure_total: evaluated.sureTotal,
      fifty_correct: evaluated.fiftyCorrect,
      fifty_total: evaluated.fiftyTotal,
      guess_correct: evaluated.guessCorrect,
      guess_total: evaluated.guessTotal,
      autopsy_json: JSON.stringify(evaluated.autopsy),
      sectional_json: JSON.stringify(evaluated.sectional),
      shift_difficulty: shiftDiff,
      platform_percentile: parsedPercentile,
    });

    // Route wrong answers straight into FSRS Mistake Vault
    for (const wq of evaluated.wrongQuestions.slice(0, 12)) {
      addMistakeCard({
        subject: wq.subject,
        bucket: wq.bucketIfWrong ?? 'CONCEPT',
        prompt: `OMR Q.${wq.qNo} (${wq.subject}) — missed (${wq.confidence})`,
        answer: `Re-solve Q.${wq.qNo} without guessing.`,
      });
    }

    triggerSakuga({ kind: 'MOCK_SUBMIT', nonce: Date.now() });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    onClose();
  };

  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmExit}>
      {visible ? <KeepAwakeOmr /> : null}
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <View>
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
              OMR Sheet ({totalQ} Qs)
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              Pass 1: {fmt(pass1Sec)} · Pass 2: {fmt(pass2Sec)}
            </Text>
          </View>
          <Pressable
            onPress={confirmExit}
            accessibilityRole="button"
            accessibilityLabel="Close OMR sheet"
            style={styles.closeBtn}
            hitSlop={8}
          >
            <Text style={[styles.btnText, { color: t.soft }]}>Close</Text>
          </Pressable>
        </View>

        {phase === 'ATTEMPT' ? (
          <View style={[styles.passStrip, { borderBottomColor: t.rule, backgroundColor: t.wash }]}>
            <Pressable
              onPress={() => setPass(1)}
              style={[
                styles.passTab,
                pass === 1 && { backgroundColor: t.ink },
              ]}
            >
              <Text numberOfLines={1} style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: pass === 1 ? t.onFill : t.text }}>
                Pass 1
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPass(2)}
              style={[
                styles.passTab,
                pass === 2 && { backgroundColor: t.rose },
              ]}
            >
              <Text numberOfLines={1} style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: pass === 2 ? t.onFill : t.text }}>
                Pass 2
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setRoundNum((r) => (r === 1 ? 2 : r === 2 ? 3 : 1))}
              style={[styles.passMiniTab, { borderWidth: RULE_WIDTH, borderColor: t.rule }]}
            >
              <Text numberOfLines={1} style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>
                R{roundNum}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setCalmSecLeft(calmSecLeft > 0 ? 0 : 24)}
              style={[styles.passMiniTab, { borderWidth: RULE_WIDTH, borderColor: t.ink }]}
            >
              <Text numberOfLines={1} style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>
                {calmSecLeft > 0 ? `${calmSecLeft}s` : 'Calm'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.passStrip, { borderBottomColor: t.rule, backgroundColor: t.wash, flexDirection: 'column', gap: 8 }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
              Tap any answered Q that you got WRONG, then record shift difficulty & percentile:
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {(['EASY', 'MODERATE', 'HARD'] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setShiftDiff(d)}
                  style={{
                    borderWidth: RULE_WIDTH,
                    borderColor: t.rule,
                    borderRadius: 14,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: shiftDiff === d ? t.ink : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11, color: shiftDiff === d ? t.onInk : t.text }}>
                    {d}
                  </Text>
                </Pressable>
              ))}
              <View>
                <TextInput
                  value={percentileText}
                  onChangeText={(val) => {
                    setPercentileText(val);
                    if (percentileError) setPercentileError(null);
                  }}
                  placeholder="%ile"
                  placeholderTextColor={t.inkMuted}
                  accessibilityLabel="Percentile between 0 and 100"
                  returnKeyType="done"
                  keyboardType="numeric"
                  style={{
                    borderWidth: RULE_WIDTH,
                    borderColor: percentileError ? t.nowFill : t.rule,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    minWidth: 66,
                    color: t.text,
                    fontFamily: ANEK_FONTS.bold,
                    fontSize: 12,
                  }}
                />
                {percentileError ? (
                  <Text style={{ fontFamily: ANEK_FONTS.semibold, fontSize: 11, color: t.nowText, marginTop: 2 }}>
                    {percentileError}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        )}

        <FlatList
          data={visibleRows}
          keyExtractor={(item) => String(item.qNo)}
          renderItem={({ item }) => (
            <View style={[styles.qRow, { borderBottomColor: t.line }]}>
              <Text style={[styles.qNum, { color: t.text }]}>
                {String(item.qNo).padStart(2, '0')}
              </Text>

              {phase === 'ATTEMPT' ? (
                <>
                  <View style={styles.optRow}>
                    {OPTIONS.map((opt) => {
                      const active = item.selectedOption === opt;
                      return (
                        <Pressable
                          key={opt}
                          onPress={() => selectOpt(item.qNo, opt)}
                          accessibilityRole="button"
                          accessibilityLabel={`Question ${item.qNo} option ${opt}`}
                          hitSlop={6}
                          style={[
                            styles.bubble,
                            {
                              borderColor: active ? t.ink : t.rule,
                              backgroundColor: active ? t.ink : 'transparent',
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontFamily: ANEK_FONTS.bold,
                              fontSize: 12,
                              color: active ? t.onFill : t.text,
                            }}
                          >
                            {opt}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={() => cycleConf(item.qNo)}
                    style={[styles.tagBtn, { borderColor: t.rule }]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.semibold, fontSize: 11, color: t.text }}>
                      {item.confidence === 'FIFTY_FIFTY' ? '50/50' : item.confidence}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => togglePass2Mark(item.qNo)}
                    style={[
                      styles.tagBtn,
                      {
                        borderColor: item.markedPass2 ? t.rose : t.line,
                        backgroundColor: item.markedPass2 ? t.rose : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontFamily: ANEK_FONTS.semibold,
                        fontSize: 11,
                        color: item.markedPass2 ? t.onFill : t.soft,
                      }}
                    >
                      P2
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  onPress={() => toggleWrongGrade(item.qNo)}
                  style={styles.gradeRow}
                >
                  <Text style={[SWISS_TYPE.body, { color: t.text }]}>
                    Marked {item.selectedOption} ({item.subject} · {item.confidence === 'FIFTY_FIFTY' ? '50/50' : item.confidence})
                  </Text>
                  <View
                    style={[
                      styles.gradePill,
                      { backgroundColor: item.isWrongInGrade ? t.rose : t.donebg },
                    ]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.onFill }}>
                      {item.isWrongInGrade ? 'WRONG' : 'RIGHT'}
                    </Text>
                  </View>
                </Pressable>
              )}
            </View>
          )}
        />

        <View style={[styles.footer, { borderTopColor: t.rule }]}>
          {phase === 'ATTEMPT' ? (
            <Pressable
              onPress={() => setPhase('GRADE')}
              style={[styles.primaryBtn, { backgroundColor: t.ink }]}
            >
              <Text style={[styles.primaryText, { color: t.onFill }]}>Check Answers</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleSaveResult}
              style={[styles.primaryBtn, { backgroundColor: t.donebg }]}
            >
              <Text style={[styles.primaryText, { color: t.onFill }]}>Save Score</Text>
            </Pressable>
          )}
        </View>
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
  closeBtn: { padding: 8 },
  btnText: { fontFamily: ANEK_FONTS.semibold, fontSize: 14 },
  passStrip: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: RULE_WIDTH,
  },
  passTab: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passMiniTab: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  qRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 8,
  },
  qNum: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    width: 26,
  },
  optRow: { flexDirection: 'row', gap: 6, flex: 1 },
  bubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: RULE_WIDTH,
    flexShrink: 0,
  },
  gradeRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gradePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: RULE_WIDTH,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: ANEK_FONTS.bold, fontSize: 15 },
});
