import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Play } from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  SectionRule,
  Segmented,
} from '../../components/primitives';
import {
  computeDrillSummary,
  DRILL_DECK_CATALOG,
  type DrillDeckId,
} from '../../core/drills';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { NursingHubView } from '../../components/nursing/NursingHubView';
import { CbtPyqMockModal } from '../../components/engines/CbtPyqMockModal';
import { OmrEngineModal } from '../../components/engines/OmrEngineModal';
import { FsrsRecallModal } from '../../components/engines/FsrsRecallModal';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import {
  MicroDrillsModal,
  type DrillInputMode,
} from '../../components/engines/MicroDrillsModal';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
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
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const updateWorkspaceProfile = useExamStore((s) => s.updateWorkspaceProfile);

  const [inputMode, setInputMode] = useState<DrillInputMode>('MCQ');
  const [modalDeck, setModalDeck] = useState<DrillDeckId | null>(null);
  const [showCbt, setShowCbt] = useState(false);
  const [showOmr, setShowOmr] = useState(false);
  const [showRecall, setShowRecall] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);
  const openExamSheet = useModalHostStore((s) => s.openExamSheet);
  const openFocus = useModalHostStore((s) => s.openFocus);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const profile = useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );

  const todayIso = getLogicalStudyDate(Date.now());
  const summary = useMemo(
    () => computeDrillSummary(drillSessions, todayIso),
    [drillSessions, todayIso],
  );

  if (isNursingWorkspaceProfile(profile)) {
    return <NursingHubView />;
  }

  const speedDecks = DRILL_DECK_CATALOG.filter((d) => d.tag === 'Speed');
  const reasDecks = DRILL_DECK_CATALOG.filter((d) => d.tag === 'Reas');
  const latestTyping = typingSessions.find((x) => x.net_wpm > 0) ?? null;
  const isProfileLocked = Boolean(profile.profileLocked);
  const showSpeedDrills = isProfileLocked
    ? (profile.enabledModules?.speedDrills ?? profile.enableSpeedDrills)
    : profile.enableSpeedDrills;
  const showTyping = isProfileLocked
    ? (profile.enabledModules?.typingLab ?? profile.enableTyping)
    : profile.enableTyping;
  const showPyqMocks = isProfileLocked
    ? (profile.enabledModules?.pyqMocks ?? profile.enableMocks)
    : true;

  const headerSub = !summary.hasAnyHistory
    ? 'NO SPRINTS YET'
    : `${summary.totalRuns} RUN${summary.totalRuns === 1 ? '' : 'S'} · BEST ${summary.allTimeBestSec?.toFixed(1)}S · ${summary.trendLabel}`;
  const headerSubColor =
    summary.trendLabel === 'FASTER'
      ? t.actionText
      : summary.trendLabel === 'SLOWER'
        ? t.nowText
        : t.inkMuted;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      <View style={[styles.header, { borderBottomColor: t.hairline }]}>
        <Text style={[TYPE.screenTitle, { color: t.fg }]}>
          {showSpeedDrills ? 'DRILLS' : 'PRACTICE'}
        </Text>
        <Text style={[TYPE.label, { color: showSpeedDrills ? headerSubColor : t.inkMuted, marginTop: 2 }]}>
          {showSpeedDrills ? headerSub : activeWs?.name ?? 'FOCUSED STUDY MODE'}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {!showSpeedDrills ? (
          <>
            <View
              style={[
                styles.emptyBand,
                { backgroundColor: t.plane, borderBottomColor: t.hairline },
              ]}
            >
              <Text style={[TYPE.title, { color: t.fg }]}>
                Focused on your syllabus
              </Text>
              <Text style={[TYPE.bodyMuted, { color: t.inkMuted, marginTop: 6 }]}>
                Speed Maths & Reasoning drills are turned off for this plan so the app stays uncluttered.
              </Text>
            </View>
            <View style={styles.ctaWrap}>
              <PrimaryButton
                label="Start 25m focus timer"
                icon={<Play size={16} strokeWidth={2.2} color={t.onFill} fill={t.onFill} />}
                onPress={() => openFocus({ block: null })}
              />
              <OutlineButton
                label="Open exam sheet poster"
                onPress={() => openExamSheet()}
              />
              {showTyping ? (
                <OutlineButton
                  label="Typing score log"
                  onPress={() => openTypingLog()}
                />
              ) : null}
              {showPyqMocks ? (
                <OutlineButton
                  label="CBT PYQ Mock"
                  onPress={() => setShowCbt(true)}
                />
              ) : null}
              {!isProfileLocked ? (
                <OutlineButton
                  label="Enable speed drills for this plan"
                  variant="action"
                  onPress={() => updateWorkspaceProfile({ enableSpeedDrills: true })}
                />
              ) : null}
            </View>
          </>
        ) : (
          <>
        {/* Empty State ONLY when all-time history is empty */}
        {!summary.hasAnyHistory ? (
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
            <View
              style={[
                styles.statCell,
                { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline },
              ]}
            >
              <Text style={[TYPE.numeral, { color: t.fg }]}>
                {summary.todayCount}
              </Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>TODAY</Text>
            </View>
            <View
              style={[
                styles.statCell,
                { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline },
              ]}
            >
              <Text style={[TYPE.numeral, { color: t.actionText }]}>
                {summary.allTimeBestSec !== null
                  ? `${summary.allTimeBestSec.toFixed(1)}s`
                  : '—'}
              </Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>BEST S/Q</Text>
            </View>
            <View style={styles.statCell}>
              <Text style={[TYPE.numeral, { color: t.fg }]}>
                {summary.todayAccPct !== null ? `${summary.todayAccPct}%` : '—'}
              </Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                {summary.todayCount > 0 ? 'TODAY ACC' : 'ALL-TIME ACC'}
              </Text>
            </View>
          </View>
        )}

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

        <SectionRule label={`SPEED MATHS · ${speedDecks.length}`} topSpacing={8} />
        {speedDecks.map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setModalDeck(d.id)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.deckRow,
              {
                borderBottomColor: t.hairline,
                backgroundColor: pressed ? t.plane : t.bg,
              },
            ]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.actionText} />
          </Pressable>
        ))}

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
            style={({ pressed }) => [
              styles.deckRow,
              {
                borderBottomColor: t.hairline,
                backgroundColor: pressed ? t.plane : t.bg,
              },
            ]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>{d.label}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{d.subtitle}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.nowText} />
          </Pressable>
        ))}

        {showTyping ? (
          <>
            <SectionRule label="TYPING LOG" topSpacing={20} />
            <Pressable
              onPress={() => openTypingLog()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.deckRow,
                {
                  borderBottomColor: t.hairline,
                  backgroundColor: pressed ? t.hairline : t.plane,
                },
              ]}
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
          </>
        ) : null}
        <SectionRule label="EXAM TOOLS" topSpacing={20} />
        {(
          [
            ...(showPyqMocks
              ? ([
                  ['CBT PYQ Mock', 'Timed mock with elimination & EV', () => setShowCbt(true)],
                  ['OMR Sheet', '2-pass offline sheet & percentile log', () => setShowOmr(true)],
                ] as const)
              : ([] as const)),
            ['Mistake Recall', 'FSRS spaced repetition & safe cram', () => setShowRecall(true)],
            ['Vault Search', 'Search topics, notes & PYQs offline', () => setShowSearch(true)],
          ] as const
        ).map(([title, sub, onPress]) => (
          <Pressable
            key={title}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={title}
            style={({ pressed }) => [
              styles.deckRow,
              {
                borderBottomColor: t.hairline,
                backgroundColor: pressed ? t.plane : t.bg,
              },
            ]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>{title}</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{sub}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.actionText} />
          </Pressable>
        ))}

          </>
        )}
      </ScrollView>

      <MicroDrillsModal
        visible={modalDeck !== null}
        initialDeck={modalDeck ?? 'MENTAL_MATHS'}
        initialInputMode={inputMode}
        onClose={() => setModalDeck(null)}
      />
      <CbtPyqMockModal visible={showCbt} onClose={() => setShowCbt(false)} />
      <OmrEngineModal visible={showOmr} onClose={() => setShowOmr(false)} />
      <FsrsRecallModal visible={showRecall} onClose={() => setShowRecall(false)} />
      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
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
