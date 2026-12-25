import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Play } from 'lucide-react-native';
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
import { FONTS, RADIUS, TYPE } from '../../theme/tokens';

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
      <View style={[styles.header, { borderBottomColor: t.line }]}>
        <Text style={[TYPE.pageTitle, { color: t.text }]}>Drills</Text>
        <Text style={[TYPE.meta, { color: t.soft }]}>Fresh random questions every sprint</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Open Full-Bleed Stat Strip */}
        <View style={[styles.statsBand, { borderBottomColor: t.line }]}>
          <View style={[styles.statCell, { borderRightWidth: 1, borderRightColor: t.line }]}>
            <Text style={[styles.statVal, { color: t.text }]}>{todaysRuns.length || '—'}</Text>
            <Text style={[TYPE.meta, { color: t.muted }]}>Today</Text>
          </View>
          <View style={[styles.statCell, { borderRightWidth: 1, borderRightColor: t.line }]}>
            <Text style={[styles.statVal, { color: t.ink }]}>{bestAvgSec}</Text>
            <Text style={[TYPE.meta, { color: t.muted }]}>Best s/Q</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: t.text }]}>{todayAccPct}</Text>
            <Text style={[TYPE.meta, { color: t.muted }]}>Accuracy</Text>
          </View>
        </View>

        {/* Single Sharp Primary Bar + Flat Mode Toggle */}
        <View style={styles.ctaWrap}>
          <Pressable
            onPress={() => setModalDeck('MENTAL_MATHS')}
            style={[styles.startBtn, { backgroundColor: t.rose }]}
          >
            <Play size={16} strokeWidth={2.2} color={t.onRose} />
            <Text style={[styles.startBtnText, { color: t.onRose }]}>Start 2-min warm-up</Text>
          </Pressable>

          <View style={[styles.modeBox, { borderColor: t.rule }]}>
            {(
              [
                ['MCQ', '4-option tap'],
                ['KEYPAD', 'Number keypad'],
              ] as const
            ).map(([m, label], idx) => {
              const active = inputMode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setInputMode(m)}
                  style={[
                    styles.modeSeg,
                    idx === 0 && { borderRightWidth: 1, borderRightColor: t.rule },
                    active && { backgroundColor: t.ink },
                  ]}
                >
                  <Text style={[styles.modeText, { color: active ? t.onInk : t.text }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Speed Maths Full-Bleed List */}
        <View style={[styles.sectionBand, { backgroundColor: t.wash, borderTopColor: t.line, borderBottomColor: t.line }]}>
          <Text style={[styles.sectionLabel, { color: t.ink }]}>Speed maths</Text>
        </View>
        {speedDecks.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setModalDeck(d.id)}
            style={[styles.deckRow, { borderBottomColor: t.line }]}
          >
            <View style={styles.flex1}>
              <Text style={[styles.deckTitle, { color: t.text }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.soft }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={1.8} color={t.ink} />
          </Pressable>
        ))}

        {/* Fast Reasoning Full-Bleed List */}
        <View style={[styles.sectionBand, { backgroundColor: t.wash, borderTopColor: t.line, borderBottomColor: t.line }]}>
          <Text style={[styles.sectionLabel, { color: t.rose }]}>Fast reasoning</Text>
        </View>
        {reasDecks.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setModalDeck(d.id)}
            style={[styles.deckRow, { borderBottomColor: t.line }]}
          >
            <View style={styles.flex1}>
              <Text style={[styles.deckTitle, { color: t.text }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.soft }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={1.8} color={t.rose} />
          </Pressable>
        ))}

        {/* Secondary Typing Log Row */}
        <Pressable
          onPress={() => setShowTypingLog(true)}
          style={[styles.deckRow, { borderBottomColor: t.line, backgroundColor: t.wash }]}
        >
          <View style={styles.flex1}>
            <Text style={[styles.deckTitle, { color: t.text }]}>Typing score log</Text>
            <Text style={[TYPE.meta, { color: t.soft }]}>
              {latestTyping
                ? `Latest: ${latestTyping.net_wpm} WPM · ${latestTyping.accuracy}%`
                : 'Save scores or screenshots from Monkeytype'}
            </Text>
          </View>
          <ChevronRight size={18} strokeWidth={1.8} color={t.soft} />
        </Pressable>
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
    borderBottomWidth: 1,
    gap: 2,
  },
  scroll: { paddingBottom: 32 },
  statsBand: { flexDirection: 'row', borderBottomWidth: 1 },
  statCell: { flex: 1, alignItems: 'center', paddingVertical: 16, gap: 2 },
  statVal: { fontFamily: FONTS.monoMedium, fontSize: 24, fontVariant: ['tabular-nums'] },
  ctaWrap: { paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  startBtn: {
    flexDirection: 'row',
    gap: 8,
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtnText: { fontFamily: FONTS.bold, fontSize: 15.5 },
  modeBox: { flexDirection: 'row', borderWidth: 1, borderRadius: RADIUS.md, overflow: 'hidden' },
  modeSeg: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  modeText: { fontFamily: FONTS.semibold, fontSize: 13.5 },
  sectionBand: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  sectionLabel: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.3 },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  deckTitle: { fontFamily: FONTS.semibold, fontSize: 17 },
});
