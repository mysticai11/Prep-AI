import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  DRILL_DECK_CATALOG,
  type DrillDeckId,
} from '../../core/drills';
import {
  MicroDrillsModal,
  type DrillInputMode,
} from '../../components/engines/MicroDrillsModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export default function DrillsScreen() {
  const t = useTokens();
  const drillSessions = useExamStore((s) => s.drillSessions);
  const typingSessions = useExamStore((s) => s.typingSessions);

  const [inputMode, setInputMode] = useState<DrillInputMode>('MCQ');
  const [modalDeck, setModalDeck] = useState<DrillDeckId | null>(null);
  const [showTypingLog, setShowTypingLog] = useState(false);

  const todayIso = getLogicalStudyDate(Date.now());
  const todaysRuns = useMemo(
    () => drillSessions.filter((d) => d.date_iso === todayIso),
    [drillSessions, todayIso],
  );
  const bestAvgSec = useMemo(() => {
    if (todaysRuns.length === 0) return '—';
    return `${Math.min(...todaysRuns.map((d) => d.avg_sec)).toFixed(1)}s`;
  }, [todaysRuns]);
  const todayAccPct = useMemo(() => {
    if (todaysRuns.length === 0) return '—';
    const right = todaysRuns.reduce((s, d) => s + d.correct_count, 0);
    const total = todaysRuns.reduce((s, d) => s + d.total_count, 0);
    return total > 0 ? `${Math.round((right / total) * 100)}%` : '—';
  }, [todaysRuns]);

  const speedDecks = DRILL_DECK_CATALOG.filter((d) => d.tag === 'Speed');
  const reasDecks = DRILL_DECK_CATALOG.filter((d) => d.tag === 'Reas');
  const latestTyping = typingSessions.find((x) => x.net_wpm > 0) ?? null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.rule }]}>
        <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>Daily Drills</Text>
        <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
          100% fresh random questions every sprint
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Real Today Stats (Zero Fake Defaults) */}
        <View style={[styles.statsRow, { borderColor: t.rule }]}>
          <View style={[styles.statCell, { borderRightWidth: RULE_WIDTH, borderRightColor: t.line }]}>
            <Text style={[styles.statVal, { color: t.text }]}>{todaysRuns.length || '—'}</Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Today</Text>
          </View>
          <View style={[styles.statCell, { borderRightWidth: RULE_WIDTH, borderRightColor: t.line }]}>
            <Text style={[styles.statVal, { color: t.ink }]}>{bestAvgSec}</Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Best s/Q</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: t.text }]}>{todayAccPct}</Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Accuracy</Text>
          </View>
        </View>

        {/* Primary CTA + Input Mode Switch */}
        <Pressable
          onPress={() => setModalDeck('MENTAL_MATHS')}
          style={[styles.startBtn, { backgroundColor: t.rose }]}
        >
          <Text style={[styles.startBtnText, { color: t.onRose }]}>
            Start 2-Min Sharp Start
          </Text>
        </Pressable>

        <View style={[styles.modeBox, { borderColor: t.rule }]}>
          {(
            [
              ['MCQ', '4-Option Tap'],
              ['KEYPAD', 'Number Keypad'],
            ] as const
          ).map(([m, label], i) => {
            const active = inputMode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setInputMode(m)}
                style={[
                  styles.modeSeg,
                  i === 0 && { borderRightWidth: RULE_WIDTH, borderRightColor: t.rule },
                  active && { backgroundColor: t.ink },
                ]}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Speed Maths Section */}
        <Text style={[SWISS_TYPE.eyebrow, { color: t.ink, marginTop: 4 }]}>
          SPEED MATHS ({speedDecks.length})
        </Text>
        <View style={[styles.listBox, { borderColor: t.rule }]}>
          {speedDecks.map((d, idx) => (
            <Pressable
              key={d.id}
              onPress={() => setModalDeck(d.id)}
              style={[
                styles.deckRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: t.line },
              ]}
            >
              <View style={styles.flex1}>
                <Text style={[styles.deckTitle, { color: t.text }]}>{d.label}</Text>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>{d.subtitle}</Text>
              </View>
              <Text style={[styles.goArrow, { color: t.ink }]}>Start →</Text>
            </Pressable>
          ))}
        </View>

        {/* Fast Reasoning Section */}
        <Text style={[SWISS_TYPE.eyebrow, { color: t.rose, marginTop: 4 }]}>
          FAST REASONING ({reasDecks.length})
        </Text>
        <View style={[styles.listBox, { borderColor: t.rule }]}>
          {reasDecks.map((d, idx) => (
            <Pressable
              key={d.id}
              onPress={() => setModalDeck(d.id)}
              style={[
                styles.deckRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: t.line },
              ]}
            >
              <View style={styles.flex1}>
                <Text style={[styles.deckTitle, { color: t.text }]}>{d.label}</Text>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>{d.subtitle}</Text>
              </View>
              <Text style={[styles.goArrow, { color: t.rose }]}>Start →</Text>
            </Pressable>
          ))}
        </View>

        {/* Secondary Tool: Manual Typing Score & Screenshot Log */}
        <View style={[styles.typingRow, { borderColor: t.rule, backgroundColor: t.wash }]}>
          <View style={styles.flex1}>
            <Text style={[styles.deckTitle, { color: t.text }]}>Typing Score Log</Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              {latestTyping
                ? `Latest: ${latestTyping.net_wpm} WPM · ${latestTyping.accuracy}%`
                : 'Save scores or screenshots from Monkeytype'}
            </Text>
          </View>
          <Pressable
            onPress={() => setShowTypingLog(true)}
            style={[styles.typingBtn, { borderColor: t.ink }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.ink }}>Open</Text>
          </Pressable>
        </View>
      </ScrollView>

      <MicroDrillsModal
        visible={modalDeck !== null}
        initialDeck={modalDeck ?? 'MENTAL_MATHS'}
        initialInputMode={inputMode}
        onClose={() => setModalDeck(null)}
      />
      <TypingLabModal visible={showTypingLog} onClose={() => setShowTypingLog(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
  },
  body: { padding: 20, gap: 14, paddingBottom: 40 },
  statsRow: { flexDirection: 'row', borderWidth: RULE_WIDTH },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 2 },
  statVal: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 26,
    fontVariant: ['tabular-nums'],
  },
  startBtn: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: { fontFamily: ANEK_FONTS.bold, fontSize: 15 },
  modeBox: { flexDirection: 'row', borderWidth: RULE_WIDTH },
  modeSeg: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  listBox: { borderWidth: RULE_WIDTH },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  deckTitle: { fontFamily: ANEK_FONTS.semibold, fontSize: 16 },
  goArrow: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: RULE_WIDTH,
    padding: 14,
    gap: 12,
    marginTop: 6,
  },
  typingBtn: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
