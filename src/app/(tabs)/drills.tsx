import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Play } from 'lucide-react-native';
import {
  PrimaryButton,
  SectionRule,
  Segmented,
} from '../../components/primitives';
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
import { GRID, TYPE } from '../../theme/tokens';

const MODE_OPTIONS: ReadonlyArray<{ value: DrillInputMode; label: string }> = [
  { value: 'MCQ', label: '4-OPTION TAP' },
  { value: 'KEYPAD', label: 'NUMBER KEYPAD' },
];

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
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.hairline }]}>
        <Text style={[TYPE.screenTitle, { color: t.fg }]}>DRILLS</Text>
        <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
          AM I FASTER?
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Empty State or 3-Stat Band */}
        {todaysRuns.length === 0 ? (
          <View
            style={[
              styles.emptyBand,
              { backgroundColor: t.plane, borderBottomColor: t.hairline },
            ]}
          >
            <Text style={[TYPE.numeral, { color: t.fg, fontSize: 28, lineHeight: 30 }]}>
              NO SPRINTS YET
            </Text>
            <Text style={[TYPE.bodyMuted, { color: t.inkMuted, marginTop: 4 }]}>
              Run a 2-minute sprint to start tracking speed and accuracy.
            </Text>
          </View>
        ) : (
          <View style={[styles.statsBand, { borderBottomColor: t.hairline }]}>
            <View style={[styles.statCell, { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline }]}>
              <Text style={[TYPE.numeral, { color: t.fg }]}>{todaysRuns.length}</Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>TODAY</Text>
            </View>
            <View style={[styles.statCell, { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline }]}>
              <Text style={[TYPE.numeral, { color: t.actionText }]}>{bestAvgSec}</Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>BEST S/Q</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[TYPE.numeral, { color: t.fg }]}>{todayAccPct}</Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>ACCURACY</Text>
            </View>
          </View>
        )}

        {/* Primary 56dp Sprint CTA + Segmented Mode */}
        <View style={styles.ctaWrap}>
          <PrimaryButton
            label="Start 2-min sprint"
            icon={<Play size={16} strokeWidth={2.2} color={t.onFill} fill={t.onFill} />}
            onPress={() => setModalDeck('MENTAL_MATHS')}
          />
          <Segmented
            options={MODE_OPTIONS}
            value={inputMode}
            onChange={setInputMode}
          />
        </View>

        {/* Speed Maths */}
        <SectionRule label={`SPEED MATHS · ${speedDecks.length}`} topSpacing={8} />
        {speedDecks.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setModalDeck(d.id)}
            accessibilityRole="button"
            style={[styles.deckRow, { borderBottomColor: t.hairline }]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.actionText} />
          </Pressable>
        ))}

        {/* Fast Reasoning */}
        <SectionRule
          label={`FAST REASONING · ${reasDecks.length}`}
          topSpacing={20}
          ruleColor={t.nowFill}
          color={t.nowText}
        />
        {reasDecks.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setModalDeck(d.id)}
            accessibilityRole="button"
            style={[styles.deckRow, { borderBottomColor: t.hairline }]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.nowText} />
          </Pressable>
        ))}

        {/* Typing Score Log */}
        <SectionRule label="TYPING LOG" topSpacing={20} />
        <Pressable
          onPress={() => setShowTypingLog(true)}
          accessibilityRole="button"
          style={[styles.deckRow, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}
        >
          <View style={styles.flex1}>
            <Text style={[TYPE.body, { color: t.fg }]}>Typing score log</Text>
            <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
              {latestTyping
                ? `Latest: ${latestTyping.net_wpm} WPM · ${latestTyping.accuracy}%`
                : 'Save scores or screenshots from Monkeytype'}
            </Text>
          </View>
          <ChevronRight size={18} strokeWidth={2} color={t.fg} />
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
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  scroll: { paddingBottom: 32 },
  emptyBand: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 20,
    borderBottomWidth: GRID.ruleHair,
  },
  statsBand: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    gap: 4,
  },
  ctaWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 16,
    gap: 12,
  },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    minHeight: 60,
    borderBottomWidth: GRID.ruleHair,
    gap: 12,
  },
});
