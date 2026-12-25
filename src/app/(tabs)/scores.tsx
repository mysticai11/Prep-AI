import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line as SvgLine, Polyline, Circle as SvgCircle } from 'react-native-svg';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import { CbtPyqMockModal } from '../../components/engines/CbtPyqMockModal';
import { FsrsRecallModal } from '../../components/engines/FsrsRecallModal';
import { OmrEngineModal } from '../../components/engines/OmrEngineModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { computeHistoricalQuadrant } from '../../core/diagnosticEngine';
import { computeTypingScore } from '../../core/engine/scoring';
import {
  computeAutopsySummary,
  computeGuessingEv,
  computeWeakestSectionalGap,
  getEvBreakevenPct,
} from '../../core/scoring';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export default function ScoresScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const mockAttempts = useExamStore((s) => s.mockAttempts);
  const typingSessions = useExamStore((s) => s.typingSessions);
  const fsrsCards = useExamStore((s) => s.fsrsCards);
  const pyqAttemptItems = useExamStore((s) => s.pyqAttemptItems);
  const boostTomorrow = useExamStore((s) => s.boostTomorrow);
  const setWorkspaceNccBonus = useExamStore((s) => s.setWorkspaceNccBonus);

  const [showCbt, setShowCbt] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showOmr, setShowOmr] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [showRecall, setShowRecall] = useState(false);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsMocks = useMemo(
    () => mockAttempts.filter((m) => m.workspace_id === activeWorkspaceId),
    [mockAttempts, activeWorkspaceId],
  );
  const latestMock = wsMocks.length > 0 ? wsMocks[wsMocks.length - 1] : null;
  const numericTypingSessions = useMemo(
    () => typingSessions.filter((s) => s.net_wpm > 0),
    [typingSessions],
  );
  const latestTyping =
    numericTypingSessions.length > 0
      ? numericTypingSessions[numericTypingSessions.length - 1]
      : null;

  const autopsy = useMemo(
    () => computeAutopsySummary(wsMocks, ws?.pos_mark ?? 1, ws?.neg_mark ?? 0.25),
    [wsMocks, ws?.pos_mark, ws?.neg_mark],
  );
  const ev = useMemo(
    () =>
      computeGuessingEv({
        attempts: wsMocks,
        posMark: ws?.pos_mark ?? 1,
        negMark: ws?.neg_mark ?? 0.25,
      }),
    [wsMocks, ws?.pos_mark, ws?.neg_mark],
  );
  const weakSec = useMemo(() => computeWeakestSectionalGap(wsMocks), [wsMocks]);
  const histQuadrant = useMemo(
    () => computeHistoricalQuadrant(pyqAttemptItems, 60),
    [pyqAttemptItems],
  );
  const breakevenPct = getEvBreakevenPct(ws?.pos_mark ?? 1, ws?.neg_mark ?? 0.25);
  const dueRecall = fsrsCards.filter((c) => c.due_at <= Date.now()).length;

  const typingProjection = latestTyping
    ? computeTypingScore({
        netWpm: latestTyping.net_wpm,
        accuracyPct: latestTyping.accuracy,
        referenceTopperWpm: 93,
        latestWrittenScore: latestMock?.score ?? 0,
      })
    : null;

  const cutoff = ws?.target_cutoff ?? 68;
  const maxMarks = ws?.max_marks && ws.max_marks > 0 ? ws.max_marks : 80;

  // Flat SVG Trajectory coords
  const chartW = 300;
  const chartH = 120;
  const cutoffY = chartH - Math.min(1, cutoff / maxMarks) * chartH;
  const points = wsMocks.map((m, idx) => {
    const x = wsMocks.length === 1 ? chartW / 2 : (idx / (wsMocks.length - 1)) * (chartW - 20) + 10;
    const y = chartH - Math.max(0, Math.min(1, m.score / maxMarks)) * chartH;
    return { x, y };
  });

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.rule, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>Tests & Scores</Text>
        <Pressable
          onPress={() => setShowSearch(true)}
          style={{ borderWidth: RULE_WIDTH, borderColor: t.rule, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}
          hitSlop={6}
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.text }}>⌕</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Dual KPI Header Split (Zero Fake Defaults: "—" until real attempts exist) */}
        <View style={[styles.kpiSplit, { borderColor: t.rule }]}>
          <View style={[styles.kpiHalf, { borderRightWidth: RULE_WIDTH, borderRightColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Latest mock</Text>
            <Text style={[SWISS_TYPE.progressCount, { color: t.text, marginTop: 4 }]}>
              {latestMock ? `${latestMock.score}/${latestMock.max_marks}` : '—'}
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: latestMock && latestMock.score >= cutoff ? t.ink : t.rose, marginTop: 2 }]}>
              {ws?.is_dated === 1
                ? latestMock
                  ? `${latestMock.score >= cutoff ? '+' : ''}${(latestMock.score - cutoff).toFixed(1)} vs ${cutoff}${latestMock.shift_difficulty ? ` · ${latestMock.shift_difficulty}` : ''}${latestMock.platform_percentile != null ? ` · ${latestMock.platform_percentile}%ile` : ''}`
                  : `Target ${cutoff}/${maxMarks}`
                : 'Open Mastery'}
            </Text>
          </View>

          <View style={styles.kpiHalf}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Latest typing WPM</Text>
            <Text style={[SWISS_TYPE.progressCount, { color: t.text, marginTop: 4 }]}>
              {latestTyping ? `${latestTyping.net_wpm}` : '—'}
            </Text>
            <Text
              style={[
                SWISS_TYPE.meta,
                {
                  color: latestTyping
                    ? latestTyping.net_wpm >= 35 && latestTyping.accuracy >= 95
                      ? t.ink
                      : t.rose
                    : t.soft,
                  marginTop: 2,
                },
              ]}
            >
              {latestTyping && typingProjection
                ? `${latestTyping.source_site ? `${latestTyping.source_site} · ` : ''}${typingProjection.projectedMarksOutOf20.toFixed(1)}/20 · ${latestTyping.accuracy}%`
                : 'Min 35 WPM (95%)'}
            </Text>
          </View>
        </View>

        {/* SSC Tier-2 CKT Qualifying Gate Callout */}
        {ws?.id === 'ssc' ? (
          <View style={[styles.panel, { backgroundColor: t.wash, borderColor: t.rose }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
              SSC Tier-2 CKT Qualifying Gate (20Q / 60M · 15m · +3/−1)
            </Text>
            <Text style={[SWISS_TYPE.body, { color: t.text, marginTop: 4 }]}>
              UR Floor: 18/60 (30%) · Higher CPT Posts (ASO CSS/CBIC): 24–27/60. DEST: 2,000 KD in 15m (≤5% CPT / ≤7% LDC / ≤20% UR error).
            </Text>
          </View>
        ) : null}

        {/* Latest Mock Unseen Easy Tail Telemetry */}
        {latestMock && (latestMock.unseen_easy_tail_count ?? 0) > 0 ? (
          <View style={[styles.panel, { borderColor: t.rose }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
              Skipped Easy Questions at End
            </Text>
            <Text style={[SWISS_TYPE.body, { color: t.text, marginTop: 2 }]}>
              {latestMock.unseen_easy_tail_count} question(s) at the end were left unseen. Skip tough ones faster in Pass 1.
            </Text>
          </View>
        ) : null}

        {/* JKSSB 2026 Official Benchmark Note */}
        {ws?.id === 'jkssb' ? (
          <View style={[styles.panel, { backgroundColor: t.wash, borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
              2026 DV Floor: OM 53.35 · RBA 50.93 · EWS 47.17 · SC 46.25 (out of 100 = 80 Written + 20 Relative Typing)
            </Text>
          </View>
        ) : null}

        {/* Launchers */}
        <View style={styles.launcherRow}>
          <Pressable
            onPress={() => setShowCbt(true)}
            accessibilityRole="button"
            accessibilityLabel="Start practice test"
            style={[styles.launchBtn, { backgroundColor: t.nextBg }]}
          >
            <Text style={styles.launchText}>Practice Test</Text>
          </Pressable>
          <Pressable
            onPress={() => setShowOmr(true)}
            accessibilityRole="button"
            accessibilityLabel="Open OMR sheet"
            style={[styles.launchBtn, { backgroundColor: t.ink }]}
          >
            <Text style={styles.launchText}>OMR Sheet</Text>
          </Pressable>
        </View>
        <View style={styles.launcherRow}>
          {ws?.typing_benchmark_wpm && ws.typing_benchmark_wpm > 0 ? (
            <Pressable
              onPress={() => setShowTyping(true)}
              style={[styles.launchBtnOutline, { borderColor: t.rule }]}
            >
              <Text style={[styles.launchOutlineText, { color: t.text }]}>Log Typing Score</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setShowRecall(true)}
            style={[styles.launchBtnOutline, { borderColor: t.rule }]}
          >
            <Text style={[styles.launchOutlineText, { color: t.text }]}>
              Review Mistakes ({dueRecall})
            </Text>
          </Pressable>
        </View>

        {/* JKP SI NCC Bonus Selector */}
        {ws?.id === 'jkpsi' ? (
          <View style={[styles.panel, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              JKP SI NCC Bonus (+{(ws.ncc_bonus ?? 0)}M added to 200M merit)
            </Text>
            <View style={styles.launcherRow}>
              {[0, 4, 6, 10].map((b) => {
                const active = (ws.ncc_bonus ?? 0) === b;
                return (
                  <Pressable
                    key={b}
                    onPress={() => setWorkspaceNccBonus(b)}
                    style={[
                      styles.launchBtnOutline,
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
                        color: active ? '#FFFFFF' : t.text,
                      }}
                    >
                      {b === 0 ? 'None' : b === 4 ? 'A (+4)' : b === 6 ? 'B (+6)' : 'C (+10)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Score Progress Chart */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
            Score Trend (target = {cutoff})
          </Text>
          {wsMocks.length === 0 ? (
            <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 6 }]}>
              No tests logged yet. Take a Practice Test or OMR Sheet to see your progress graph.
            </Text>
          ) : (
            <Svg width="100%" height={chartH + 16} viewBox={`0 0 ${chartW} ${chartH + 16}`}>
              {ws?.is_dated === 1 ? (
                <SvgLine
                  x1={0}
                  y1={cutoffY}
                  x2={chartW}
                  y2={cutoffY}
                  stroke={t.rose}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
              ) : null}
              {points.length > 1 ? (
                <Polyline
                  fill="none"
                  stroke={t.ink}
                  strokeWidth={2.5}
                  points={points.map((p) => `${p.x},${p.y}`).join(' ')}
                />
              ) : null}
              {points.map((p, idx) => (
                <SvgCircle key={idx} cx={p.x} cy={p.y} r={4.5} fill={t.ink} />
              ))}
            </Svg>
          )}
        </View>

        {/* Why I Lost Marks */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Why I Lost Marks</Text>
          {autopsy ? (
            <>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.rose }]}>
                Easy marks missed: {autopsy.freeMarksOnTable}
              </Text>
              <View style={styles.autopsyGrid}>
                {(
                  [
                    ['Concept', autopsy.totals.CONCEPT],
                    ['Formula', autopsy.totals.FORMULA],
                    ['Silly', autopsy.totals.SILLY_NOT],
                    ['Time', autopsy.totals.TIME_TRAP],
                    ['Guess', autopsy.totals.BAD_50_50],
                  ] as const
                ).map(([lbl, cnt]) => (
                  <View key={lbl} style={[styles.autopsyCell, { borderColor: t.line }]}>
                    <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>{lbl}</Text>
                    <Text style={[styles.autopsyVal, { color: t.text }]}>{cnt}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
              Take a test to see if mistakes came from concepts, formulas, silly errors, or rushing.
            </Text>
          )}
        </View>

        {/* Speed vs Accuracy */}
        {histQuadrant ? (
          <View style={[styles.panel, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              Speed vs. Accuracy
            </Text>
            <View style={styles.autopsyGrid}>
              <View style={[styles.autopsyCell, { borderColor: t.line, flexBasis: '47%' }]}>
                <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>Fast & Right</Text>
                <Text style={[styles.autopsyVal, { color: t.text }]}>{histQuadrant.fastRight}</Text>
              </View>
              <View style={[styles.autopsyCell, { borderColor: t.line, flexBasis: '47%' }]}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Slow & Right</Text>
                <Text style={[styles.autopsyVal, { color: t.text }]}>{histQuadrant.overtimeRight}</Text>
              </View>
              <View style={[styles.autopsyCell, { borderColor: t.line, flexBasis: '47%' }]}>
                <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Fast & Wrong</Text>
                <Text style={[styles.autopsyVal, { color: t.text }]}>{histQuadrant.fastWrong}</Text>
              </View>
              <View style={[styles.autopsyCell, { borderColor: t.rose, flexBasis: '47%' }]}>
                <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Too slow & wrong</Text>
                <Text style={[styles.autopsyVal, { color: t.rose }]}>{histQuadrant.egoTrapWrong}</Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Smart Guessing Check */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
            Smart Guessing Check (need &gt;{breakevenPct}% right)
          </Text>
          {ev ? (
            <>
              <Text style={[SWISS_TYPE.blockTitle, { color: ev.isPositiveEv ? t.ink : t.rose }]}>
                50/50 accuracy: {ev.fiftyHitRatePct}% ({ev.isPositiveEv ? 'Helps score' : 'Hurts score'})
              </Text>
              <Text style={[SWISS_TYPE.body, { color: t.text }]}>{ev.recommendation}</Text>
            </>
          ) : (
            <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
              Shows whether your 50/50 guesses help or hurt your score after negative marking.
            </Text>
          )}
        </View>

        {/* Weakest Subject */}
        {weakSec ? (
          <View style={[styles.panel, { borderColor: t.rose }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Weakest Subject</Text>
            <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
              Needs work: {weakSec.subject} ({weakSec.accuracyPct}%)
            </Text>
            <Pressable
              onPress={() =>
                boostTomorrow(
                  weakSec.subject,
                  `Extra practice: ${weakSec.subject}`,
                  selectedDayIndex,
                )
              }
              style={[styles.boostBtn, { backgroundColor: t.ink }]}
            >
              <Text style={styles.launchText}>Add 35m practice tomorrow</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <CbtPyqMockModal visible={showCbt} onClose={() => setShowCbt(false)} />
      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      <OmrEngineModal visible={showOmr} onClose={() => setShowOmr(false)} />
      <TypingLabModal visible={showTyping} onClose={() => setShowTyping(false)} />
      <FsrsRecallModal visible={showRecall} onClose={() => setShowRecall(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
  },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  kpiSplit: { flexDirection: 'row', borderWidth: RULE_WIDTH },
  kpiHalf: { flex: 1, padding: 14 },
  panel: { borderWidth: RULE_WIDTH, padding: 14, gap: 8 },
  launcherRow: { flexDirection: 'row', gap: 8 },
  launchBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchText: { fontFamily: ANEK_FONTS.bold, fontSize: 13, color: '#FFFFFF' },
  launchBtnOutline: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchOutlineText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  autopsyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  autopsyCell: { flexBasis: '30%', flexGrow: 1, borderWidth: RULE_WIDTH, padding: 8 },
  autopsyVal: { fontFamily: ANEK_FONTS.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  boostBtn: {
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
});
