import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import {
  analyzeCbtAttempt,
  computeEliminationEv,
  formatDiagnosticBandLabel,
  type CbtAnalysisReport,
  type CbtQuestionAnswer,
} from '../../core/diagnosticEngine';
import type { ConfidenceTag, SectionWeightRule } from '../../core/scoring';
import type { DbPyqQuestionRow } from '../../db/repository';
import { RichQuestionStem } from '../RichEditorialText';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

function KeepAwakeCbt() {
  useKeepAwake();
  return null;
}

export function CbtPyqMockModal({
  visible,
  initialTopicId = null,
  onClose,
}: {
  visible: boolean;
  initialTopicId?: string | null;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const pyqPassages = useExamStore((s) => s.pyqPassages);
  const pyqQuestions = useExamStore((s) => s.pyqQuestions);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const completeCbtDiagnosticAttempt = useExamStore((s) => s.completeCbtDiagnosticAttempt);
  const applyDiagnosticAutoRebalance = useExamStore((s) => s.applyDiagnosticAutoRebalance);
  const addMistakeCard = useExamStore((s) => s.addMistakeCard);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const sectionLocks = useMemo<Record<string, number> | null>(() => {
    try {
      return ws?.sectional_locks_json ? JSON.parse(ws.sectional_locks_json) : null;
    } catch {
      return null;
    }
  }, [ws?.sectional_locks_json]);

  const sectionWeights = useMemo<Record<string, SectionWeightRule> | undefined>(() => {
    try {
      return ws?.section_weights_json ? JSON.parse(ws.section_weights_json) : undefined;
    } catch {
      return undefined;
    }
  }, [ws?.section_weights_json]);

  const availableQuestions = useMemo(() => {
    if (initialTopicId) {
      const byTopic = pyqQuestions.filter((q) => q.canonical_topic_id === initialTopicId);
      if (byTopic.length > 0) return byTopic;
    }
    const matching = pyqQuestions.filter((q) => {
      try {
        const ids = JSON.parse(q.workspace_ids_json) as string[];
        return ids.includes(activeWorkspaceId) || activeWorkspaceId === 'general';
      } catch {
        return false;
      }
    });
    return matching.length > 0 ? matching : pyqQuestions;
  }, [pyqQuestions, activeWorkspaceId, initialTopicId]);

  const [phase, setPhase] = useState<'SETUP' | 'RUNNING' | 'REPORT'>('SETUP');
  const [deck, setDeck] = useState<DbPyqQuestionRow[]>([]);
  const [curIdx, setCurIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [struckOut, setStruckOut] = useState<Record<string, Record<number, boolean>>>({});
  const [confidences, setConfidences] = useState<Record<string, ConfidenceTag>>({});
  const [markedSet, setMarkedSet] = useState<Record<string, boolean>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [passNum, setPassNum] = useState<1 | 2>(1);
  const [roundNum, setRoundNum] = useState<1 | 2 | 3>(1);
  const [formatPick, setFormatPick] = useState<'ALL' | 'MULTI_STATEMENT' | 'PASSAGE_GROUP'>('ALL');
  const [showPassageBody, setShowPassageBody] = useState(true);
  const [calmSecLeft, setCalmSecLeft] = useState(0);
  const [cktModeActive, setCktModeActive] = useState(false);
  const [globalSecLeft, setGlobalSecLeft] = useState(1800);
  const [sectionSecLeft, setSectionSecLeft] = useState<number | null>(null);
  const [lockedSubjects, setLockedSubjects] = useState<Record<string, boolean>>({});
  const [showPalette, setShowPalette] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [report, setReport] = useState<CbtAnalysisReport | null>(null);
  const [enqueuedFsrs, setEnqueuedFsrs] = useState(false);

  const totalBudgetRef = useRef(1800);
  const autoSubmittedRef = useRef(false);
  const submitTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    return () => {
      for (const tid of submitTimersRef.current) clearTimeout(tid);
      submitTimersRef.current = [];
    };
  }, []);

  const confirmExit = useCallback(() => {
    if (phase !== 'RUNNING') {
      onClose();
      return;
    }
    showKuonAlert(
      'Exit mock test?',
      'Your current mock progress will be lost if you close now.',
      [
        { text: 'Keep testing', style: 'cancel' },
        { text: 'Exit', style: 'destructive', onPress: onClose },
      ],
    );
  }, [phase, onClose]);

  useEffect(() => {
    if (!visible) return;
    setPhase('SETUP');
    setReport(null);
    setShowPalette(false);
    setShowReview(false);
    setEnqueuedFsrs(false);
    setLockedSubjects({});
    setSectionSecLeft(null);
    setStruckOut({});
    setCalmSecLeft(0);
    setRoundNum(1);
    autoSubmittedRef.current = false;
  }, [visible]);

  useEffect(() => {
    if (!visible || calmSecLeft <= 0) return;
    const id = setInterval(() => {
      setCalmSecLeft((c) => {
        const next = Math.max(0, c - 1);
        if (next % 8 === 0 || next === 0) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, calmSecLeft]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, confirmExit]);

  const handleSubmit = useCallback(() => {
    if (autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    const attemptId = `cbt_${Date.now()}`;
    const formatted: CbtQuestionAnswer[] = deck.map((q) => ({
      question: q,
      selectedIndex: answers[q.id] ?? null,
      timeSpentSec: timeSpent[q.id] ?? 0,
      confidence: confidences[q.id] ?? 'SURE',
      passNum,
    }));
    const analyzed = analyzeCbtAttempt({
      attemptId,
      answers: formatted,
      totalBudgetSeconds: totalBudgetRef.current,
      posMark: cktModeActive ? 3 : ws?.pos_mark ?? 1,
      negMark: cktModeActive ? 1 : ws?.neg_mark ?? 0.25,
      sectionWeights: cktModeActive ? undefined : sectionWeights,
    });
    completeCbtDiagnosticAttempt(attemptId, analyzed);
    setReport(analyzed);
    setPhase('REPORT');
    triggerSakuga({ kind: 'MOCK_SUBMIT', nonce: Date.now() });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [deck, answers, timeSpent, confidences, passNum, ws?.pos_mark, ws?.neg_mark, sectionWeights, completeCbtDiagnosticAttempt, triggerSakuga]);

  useEffect(() => {
    if (!visible || phase !== 'RUNNING') return;
    const id = setInterval(() => {
      setGlobalSecLeft((s) => {
        if (s <= 1) {
          submitTimersRef.current.push(setTimeout(() => handleSubmit(), 0));
          return 0;
        }
        return s - 1;
      });
      if (sectionLocks) {
        setSectionSecLeft((sec) => {
          if (sec === null) return null;
          if (sec <= 1) {
            const curSub = deck[curIdx]?.subject;
            if (curSub) {
              setLockedSubjects((prev) => ({ ...prev, [curSub]: true }));
              const nextIdx = deck.findIndex((q, i) => i > curIdx && q.subject !== curSub);
              if (nextIdx !== -1) {
                setCurIdx(nextIdx);
                return sectionLocks[deck[nextIdx].subject] ?? 900;
              } else {
                submitTimersRef.current.push(setTimeout(() => handleSubmit(), 0));
              }
            }
            return 0;
          }
          return sec - 1;
        });
      }
      const q = deck[curIdx];
      if (q) {
        setTimeSpent((prev) => ({ ...prev, [q.id]: (prev[q.id] ?? 0) + 1 }));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [visible, phase, curIdx, deck, sectionLocks, handleSubmit]);

  const startCktGate = () => {
    const compQs = pyqQuestions.filter((q) => q.subject === 'Computers').slice(0, 20);
    if (compQs.length === 0) return;
    totalBudgetRef.current = 900;
    autoSubmittedRef.current = false;
    setCktModeActive(true);
    setDeck(compQs);
    setCurIdx(0);
    setAnswers({});
    setStruckOut({});
    setConfidences({});
    setMarkedSet({});
    setTimeSpent({});
    setLockedSubjects({});
    setPassNum(1);
    setRoundNum(1);
    setGlobalSecLeft(900);
    setSectionSecLeft(null);
    setPhase('RUNNING');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
  };

  const startTest = (limit: number) => {
    setCktModeActive(false);
    const filtered =
      formatPick === 'ALL'
        ? availableQuestions
        : availableQuestions.filter((q) => (q.question_format ?? 'SINGLE') === formatPick);
    const pool = filtered.length > 0 ? filtered : availableQuestions;
    const chosen = pool.slice(0, limit);
    const budget = chosen.length * 60;
    totalBudgetRef.current = budget;
    autoSubmittedRef.current = false;
    setDeck(chosen);
    setCurIdx(0);
    setAnswers({});
    setStruckOut({});
    setConfidences({});
    setMarkedSet({});
    setTimeSpent({});
    setLockedSubjects({});
    setPassNum(1);
    setRoundNum(1);
    setGlobalSecLeft(budget);
    if (sectionLocks && chosen[0]) {
      setSectionSecLeft(sectionLocks[chosen[0].subject] ?? 900);
    } else {
      setSectionSecLeft(null);
    }
    setPhase('RUNNING');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
  };

  const curQ = deck[curIdx];
  const curPassage = useMemo(
    () => (curQ?.passage_id ? pyqPassages.find((p) => p.id === curQ.passage_id) ?? null : null),
    [curQ?.passage_id, pyqPassages],
  );
  const curStruckCount = curQ
    ? Object.values(struckOut[curQ.id] ?? {}).filter(Boolean).length
    : 0;
  const curEv = computeEliminationEv(curStruckCount, ws?.pos_mark ?? 1, ws?.neg_mark ?? 0.25);
  const curOptions: string[] = useMemo(() => {
    if (!curQ) return [];
    try {
      return JSON.parse(curQ.options_json);
    } catch {
      return [];
    }
  }, [curQ]);

  const topicTitleById = useMemo(
    () => Object.fromEntries(canonicalTopics.map((c) => [c.id, c.title])),
    [canonicalTopics],
  );

  const mm = String(Math.floor(globalSecLeft / 60)).padStart(2, '0');
  const ss = String(globalSecLeft % 60).padStart(2, '0');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmExit}>
      {visible && phase === 'RUNNING' ? <KeepAwakeCbt /> : null}
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <View style={styles.flex1}>
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
              Practice Test
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              {ws?.name} · +{ws?.pos_mark ?? 1} / −{ws?.neg_mark ?? 0.25}
              {sectionLocks ? ' · Sectional locks' : ''}
            </Text>
          </View>
          {phase === 'RUNNING' ? (
            <Text style={[styles.timer, { color: t.rose }]}>
              {mm}:{ss}
            </Text>
          ) : null}
          <Pressable
            onPress={confirmExit}
            accessibilityRole="button"
            accessibilityLabel="Close CBT mock"
            style={styles.closeBtn}
            hitSlop={8}
          >
            <Text style={[styles.btnText, { color: t.soft }]}>Close</Text>
          </Pressable>
        </View>

        {phase === 'SETUP' ? (
          <ScrollView contentContainerStyle={styles.body}>
            <View style={[styles.panel, { borderColor: t.rule }]}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                Choose a Practice Test
              </Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
                {availableQuestions.length} practice questions saved offline for {ws?.name}.
              </Text>
              <View style={[styles.rowGap, { flexWrap: 'wrap' }]}>
                {(
                  [
                    ['ALL', 'All Types'],
                    ['MULTI_STATEMENT', 'Statements'],
                    ['PASSAGE_GROUP', 'Passages'],
                  ] as const
                ).map(([key, lbl]) => (
                  <Pressable
                    key={key}
                    onPress={() => setFormatPick(key)}
                    style={[
                      styles.miniPill,
                      {
                        borderColor: t.rule,
                        backgroundColor: formatPick === key ? t.ink : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11, color: formatPick === key ? t.onInk : t.text }}>
                      {lbl}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {calmSecLeft > 0 ? (
                <View style={[styles.panel, { borderColor: t.ink, backgroundColor: t.wash }]}>
                  <Text style={[SWISS_TYPE.blockTitle, { color: t.ink }]}>
                    Calm Breathing · {calmSecLeft}s
                  </Text>
                  <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
                    {(24 - calmSecLeft) % 8 < 3
                      ? 'Breathe in slowly through your nose...'
                      : 'Breathe out slowly through your mouth...'}
                  </Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => setCalmSecLeft(24)}
                  style={[styles.miniPill, { borderColor: t.ink, alignSelf: 'flex-start', paddingVertical: 8 }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>
                    25s Calm Breathing
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => startTest(Math.min(30, availableQuestions.length))}
                style={[styles.primaryBtn, { backgroundColor: t.nextBg }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>
                  Quick Test ({Math.min(30, availableQuestions.length)} Qs)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => startTest(availableQuestions.length)}
                style={[styles.primaryBtn, { backgroundColor: t.ink }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>
                  Full Test ({availableQuestions.length} Qs)
                </Text>
              </Pressable>
              <Pressable
                onPress={startCktGate}
                style={[styles.primaryBtn, { backgroundColor: t.text }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>
                  Computer Gate Test (20 Qs · 15m)
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        ) : phase === 'RUNNING' && curQ ? (
          <>
            <View style={[styles.subBar, { borderBottomColor: t.rule, backgroundColor: t.wash }]}>
              <Text style={[SWISS_TYPE.meta, { color: t.text, flex: 1 }]}>
                Q.{curIdx + 1}/{deck.length} · {curQ.subject}
                {sectionSecLeft !== null
                  ? ` · Lock ${String(Math.floor(sectionSecLeft / 60)).padStart(2, '0')}:${String(sectionSecLeft % 60).padStart(2, '0')}`
                  : ''}
              </Text>
              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => setRoundNum((r) => (r === 1 ? 2 : r === 2 ? 3 : 1))}
                  style={[styles.miniPill, { borderColor: t.ink }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11, color: t.ink }}>
                    R{roundNum} {roundNum === 1 ? 'Sure' : roundNum === 2 ? 'Elim' : 'Deep'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setPassNum((p) => (p === 1 ? 2 : 1))}
                  style={[styles.miniPill, { borderColor: t.rule }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11, color: t.ink }}>
                    P{passNum}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setShowPalette((v) => !v)}
                  style={[styles.miniPill, { borderColor: t.rule }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11, color: t.text }}>
                    Palette
                  </Text>
                </Pressable>
              </View>
            </View>

            {showPalette ? (
              <View style={[styles.paletteBox, { borderBottomColor: t.rule }]}>
                {deck.map((q, idx) => {
                  const ans = answers[q.id] !== undefined && answers[q.id] !== null;
                  const mk = Boolean(markedSet[q.id]);
                  const locked = Boolean(lockedSubjects[q.subject]);
                  const bg = mk ? t.rose : ans ? t.donebg : 'transparent';
                  const fg = mk || ans ? t.onFill : t.text;
                  return (
                    <Pressable
                      key={q.id}
                      disabled={locked}
                      accessibilityRole="button"
                      accessibilityLabel={`Jump to question ${idx + 1}`}
                      onPress={() => {
                        setCurIdx(idx);
                        setShowPalette(false);
                      }}
                      style={[
                        styles.palCell,
                        { borderColor: idx === curIdx ? t.ink : t.rule, backgroundColor: bg, opacity: locked ? 0.35 : 1 },
                      ]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: fg }}>
                        {idx + 1}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <ScrollView contentContainerStyle={styles.body}>
              {curPassage ? (
                <View style={[styles.panel, { borderColor: t.ink, backgroundColor: t.wash }]}>
                  <Pressable
                    onPress={() => setShowPassageBody((v) => !v)}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Text style={[SWISS_TYPE.meta, { color: t.ink, flex: 1 }]}>
                      {curPassage.format.replace('_', ' ')} · {curPassage.title}
                    </Text>
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>
                      {showPassageBody ? '▲' : '▼'}
                    </Text>
                  </Pressable>
                  {showPassageBody ? (
                    <Text style={[SWISS_TYPE.body, { color: t.text, lineHeight: 21 }]}>
                      {curPassage.body_markdown}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <RichQuestionStem stem={curQ.stem} />

              <Text
                style={{
                  fontFamily: ANEK_FONTS.bold,
                  fontSize: 12.5,
                  color: curEv.verdict === 'POSITIVE' ? t.ink : curEv.verdict === 'NEGATIVE' ? t.rose : t.soft,
                }}
              >
                {curStruckCount > 0
                  ? `${curEv.remainingOptions} LEFT · EV ${curEv.expectedValue >= 0 ? '+' : ''}${curEv.expectedValue} (${curEv.verdict})`
                  : `Tap [×] to strike out wrong options · Penalty −${ws?.neg_mark ?? 0.25}`}
              </Text>

              <View style={styles.opts}>
                {curOptions.map((opt, idx) => {
                  const selected = answers[curQ.id] === idx;
                  const struck = Boolean(struckOut[curQ.id]?.[idx]);
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.optBtn,
                        {
                          borderColor: selected ? t.ink : t.rule,
                          backgroundColor: selected ? t.ink : 'transparent',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          opacity: struck && !selected ? 0.45 : 1,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => undefined);
                          setAnswers((prev) => ({
                            ...prev,
                            [curQ.id]: prev[curQ.id] === idx ? null : idx,
                          }));
                        }}
                        style={styles.flex1}
                      >
                        <Text
                          style={{
                            fontFamily: ANEK_FONTS.semibold,
                            fontSize: 16,
                            lineHeight: 23,
                            color: selected ? t.onFill : t.text,
                            textDecorationLine: struck && !selected ? 'line-through' : 'none',
                          }}
                        >
                          {String.fromCharCode(65 + idx)}. {opt}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                          triggerSakuga({ kind: 'CARD_PROMOTE', nonce: Date.now() });
                          setStruckOut((prev) => ({
                            ...prev,
                            [curQ.id]: { ...(prev[curQ.id] ?? {}), [idx]: !struck },
                          }));
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={struck ? `Restore option ${String.fromCharCode(65 + idx)}` : `Strike out option ${String.fromCharCode(65 + idx)}`}
                        style={{
                          minWidth: 44,
                          minHeight: 44,
                          borderWidth: RULE_WIDTH,
                          borderColor: selected ? t.onFill : t.rule,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        hitSlop={6}
                      >
                        <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: selected ? t.onFill : t.soft }}>
                          ×
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              {/* Confidence + Mark for Review */}
              <View style={styles.confRow}>
                {(
                  [
                    ['SURE', 'Sure'],
                    ['FIFTY_FIFTY', '50/50'],
                    ['GUESS', 'Guess'],
                  ] as const
                ).map(([key, label]) => {
                  const active = (confidences[curQ.id] ?? 'SURE') === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() =>
                        setConfidences((prev) => ({ ...prev, [curQ.id]: key }))
                      }
                      style={[
                        styles.miniPill,
                        {
                          borderColor: t.rule,
                          backgroundColor: active ? t.wash : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: active ? t.ink : t.soft }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() =>
                    setMarkedSet((prev) => ({ ...prev, [curQ.id]: !prev[curQ.id] }))
                  }
                  style={[
                    styles.miniPill,
                    {
                      borderColor: t.rose,
                      backgroundColor: markedSet[curQ.id] ? t.rose : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: ANEK_FONTS.bold,
                      fontSize: 12,
                      color: markedSet[curQ.id] ? t.onRose : t.rose,
                    }}
                  >
                    Mark P2
                  </Text>
                </Pressable>
              </View>
            </ScrollView>

            <View style={[styles.footer, { borderTopColor: t.rule }]}>
              <Pressable
                onPress={() => setCurIdx((i) => Math.max(0, i - 1))}
                style={[styles.navBtn, { borderColor: t.rule }]}
              >
                <Text style={[styles.btnText, { color: t.text }]}>← Prev</Text>
              </Pressable>
              {curIdx < deck.length - 1 ? (
                <Pressable
                  onPress={() => setCurIdx((i) => Math.min(deck.length - 1, i + 1))}
                  style={[styles.navBtn, { backgroundColor: t.ink, borderColor: t.ink }]}
                >
                  <Text style={[styles.btnText, { color: t.onInk }]}>Next →</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleSubmit}
                  style={[styles.navBtn, { backgroundColor: t.donebg, borderColor: t.donebg }]}
                >
                  <Text style={[styles.btnText, { color: t.onFill }]}>Submit Mock</Text>
                </Pressable>
              )}
            </View>
          </>
        ) : report ? (
          <ScrollView contentContainerStyle={styles.body}>
            <View style={[styles.panel, { borderColor: t.rule }]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Test Score</Text>
              <Text style={[SWISS_TYPE.progressCount, { color: t.text }]}>
                {report.score} / {report.maxMarks}
              </Text>
              <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
                Target: {report.targetSecPerQ}s/Q · Skipped at end: {report.unseenEasyTailCount} · Missed sure: {report.hypercorrectionCount}
              </Text>
            </View>

            {/* Speed vs Accuracy */}
            <View style={[styles.panel, { borderColor: t.rule }]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Speed vs. Accuracy
              </Text>
              <View style={styles.quadGrid}>
                <View style={[styles.quadCell, { borderColor: t.line }]}>
                  <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>Fast & Right</Text>
                  <Text style={[styles.quadVal, { color: t.text }]}>{report.quadrant.fastRight}</Text>
                </View>
                <View style={[styles.quadCell, { borderColor: t.line }]}>
                  <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Slow & Right</Text>
                  <Text style={[styles.quadVal, { color: t.text }]}>{report.quadrant.overtimeRight}</Text>
                </View>
                <View style={[styles.quadCell, { borderColor: t.line }]}>
                  <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Fast & Wrong</Text>
                  <Text style={[styles.quadVal, { color: t.text }]}>{report.quadrant.fastWrong}</Text>
                </View>
                <View style={[styles.quadCell, { borderColor: t.rose }]}>
                  <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Too slow & wrong</Text>
                  <Text style={[styles.quadVal, { color: t.rose }]}>
                    {report.quadrant.egoTrapWrong} ({Math.round(report.quadrant.egoTrapSecondsWasted / 60)}m)
                  </Text>
                </View>
              </View>
            </View>

            {/* Topic Summary */}
            <View style={[styles.panel, { borderColor: t.rule }]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                By Topic
              </Text>
              {report.topicDiagnostics.map((td) => (
                <View key={td.canonicalTopicId} style={[styles.diagRow, { borderTopColor: t.line }]}>
                  <View style={styles.flex1}>
                    <Text style={[SWISS_TYPE.body, { color: t.text }]}>
                      {topicTitleById[td.canonicalTopicId] ?? td.canonicalTopicId}
                    </Text>
                    <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                      {td.accuracyPct}% acc · {td.avgSecPerQ}s/Q
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: ANEK_FONTS.bold,
                      fontSize: 12,
                      color:
                        td.band === 'STRENGTH'
                          ? t.ink
                          : td.band === 'WEAKNESS'
                          ? t.rose
                          : t.soft,
                    }}
                  >
                    {formatDiagnosticBandLabel(td.band)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Collapsible Question-by-Question Review & Explanations */}
            <Pressable
              onPress={() => setShowReview((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Toggle question by question review"
              style={[styles.panel, { borderColor: t.rule }]}
            >
              <Text style={[SWISS_TYPE.blockTitle, { color: t.ink }]}>
                {showReview ? 'Hide' : 'Review'} Questions & Explanations ({deck.length})
              </Text>
              {showReview
                ? deck.map((q, idx) => {
                    const sel = answers[q.id];
                    const opts = JSON.parse(q.options_json) as string[];
                    const isRight = sel === q.correct_index;
                    return (
                      <View key={q.id} style={[styles.diagRow, { borderTopColor: t.line, flexDirection: 'column', alignItems: 'flex-start' }]}>
                        <Text style={[SWISS_TYPE.meta, { color: sel === undefined || sel === null ? t.soft : isRight ? t.ink : t.rose }]}>
                          Q.{idx + 1} ({q.subject}) · {sel === undefined || sel === null ? 'Unattempted' : isRight ? 'Correct ✓' : `Your: ${String.fromCharCode(65 + sel)} · Right: ${String.fromCharCode(65 + q.correct_index)}`} · {timeSpent[q.id] ?? 0}s
                        </Text>
                        <Text style={[SWISS_TYPE.body, { color: t.text, marginTop: 2 }]}>{q.stem}</Text>
                        <Text style={[SWISS_TYPE.meta, { color: t.ink, marginTop: 4 }]}>
                          Ans: {opts[q.correct_index]}
                        </Text>
                        <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 2 }]}>
                          {q.explanation}
                          {q.shortcut_tip ? ` · Tip: ${q.shortcut_tip}` : ''}
                        </Text>
                      </View>
                    );
                  })
                : null}
            </Pressable>

            <Pressable
              onPress={() => applyDiagnosticAutoRebalance(report.topicDiagnostics)}
              style={[styles.primaryBtn, { backgroundColor: t.ink }]}
            >
              <Text style={[styles.primaryText, { color: t.onFill }]}>Add weak topics to plan</Text>
            </Pressable>

            {report.wrongQuestions.length > 0 && !enqueuedFsrs ? (
              <Pressable
                onPress={() => {
                  for (const wq of report.wrongQuestions) {
                    const opts = JSON.parse(wq.question.options_json) as string[];
                    addMistakeCard({
                      subject: wq.question.subject,
                      bucket: wq.autoBucket,
                      prompt: wq.question.stem,
                      answer: `${opts[wq.question.correct_index]} — ${wq.question.explanation}${wq.question.shortcut_tip ? ` (Tip: ${wq.question.shortcut_tip})` : ''}`,
                      canonicalTopicId: wq.question.canonical_topic_id,
                      isHypercorrection: wq.isHypercorrection,
                      trapTag: wq.question.trap_clue ?? null,
                    });
                  }
                  setEnqueuedFsrs(true);
                }}
                style={[styles.primaryBtn, { backgroundColor: t.nextBg }]}
              >
                <Text style={[styles.primaryText, { color: t.onFill }]}>
                  Save {report.wrongQuestions.length} wrong Qs to review
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}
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
    gap: 10,
  },
  timer: { fontFamily: ANEK_FONTS.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  closeBtn: { padding: 8 },
  btnText: { fontFamily: ANEK_FONTS.semibold, fontSize: 14 },
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderBottomWidth: RULE_WIDTH,
  },
  rowGap: { flexDirection: 'row', gap: 6 },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: RULE_WIDTH,
  },
  paletteBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 6,
    borderBottomWidth: RULE_WIDTH,
  },
  palCell: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  panel: { borderWidth: RULE_WIDTH, padding: 14, gap: 10 },
  opts: { gap: 10 },
  optBtn: { borderWidth: RULE_WIDTH, padding: 14 },
  confRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: RULE_WIDTH,
  },
  navBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  quadGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quadCell: { flexBasis: '47%', flexGrow: 1, borderWidth: RULE_WIDTH, padding: 10 },
  quadVal: { fontFamily: ANEK_FONTS.bold, fontSize: 20, fontVariant: ['tabular-nums'], marginTop: 2 },
  diagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
  },
});
