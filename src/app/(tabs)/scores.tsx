import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Camera } from 'lucide-react-native';
import { LineChart } from 'react-native-gifted-charts';
import { Rating } from 'ts-fsrs';
import { SegmentedControl } from '../../components/SegmentedControl';
import { SheetModal } from '../../components/SheetModal';
import { StudioCard } from '../../components/StudioCard';
import { getSaturdayBossGauntlet } from '../../core/engine/memoryEngine';
import { computeTypingScore } from '../../core/engine/scoring';
import { detectWeakSections, evaluateMonth1GateCheck } from '../../core/engine/weakness';
import { pickCompressedMistakePhoto } from '../../core/native/notificationsAndBackup';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useCoreStore } from '../../stores/useCoreStore';
import { useLogsStore } from '../../stores/useLogsStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, TYPE } from '../../theme/tokens';
import type { MistakeReason } from '../../types/schema';

const MISTAKE_REASONS: Array<{ key: MistakeReason; label: string }> = [
  { key: 'MULTI_STATEMENT_TRAP', label: 'Tricky statement' },
  { key: 'SILLY_MISREAD', label: 'Careless misread' },
  { key: 'ELIMINATION_50_50', label: '50/50 guess' },
  { key: 'RISKY_3_OPT_OR_BLIND', label: 'Wild guess' },
  { key: 'CONCEPT_GAP', label: 'Concept gap' },
  { key: 'NEVER_STUDIED', label: 'Not studied yet' },
];

export default function ScoresScreen() {
  const t = useTokens();
  const today = useMemo(() => getLogicalStudyDate(), []);

  const [subTab, setSubTab] = useState<'mocks' | 'typing' | 'mistakes'>('mocks');
  const [period, setPeriod] = useState<'5' | 'all'>('all');
  const [topperWpm, setTopperWpm] = useState<number>(93);

  // Quick Mock Logger state (clean empty inputs with placeholders)
  const [showMockModal, setShowMockModal] = useState(false);
  const [mockTitle, setMockTitle] = useState('');
  const [mockCorrect, setMockCorrect] = useState('');
  const [mockWrong, setMockWrong] = useState('');
  const [mockDiscarded, setMockDiscarded] = useState('');

  // Typing Logger state (clean empty inputs — zero fake defaults)
  const [grossWpmInput, setGrossWpmInput] = useState('');
  const [netWpmInput, setNetWpmInput] = useState('');
  const [accInput, setAccInput] = useState('');

  // Mistake Capture & Practice state
  const [showMistakeModal, setShowMistakeModal] = useState(false);
  const [mistakePrompt, setMistakePrompt] = useState('');
  const [mistakeFix, setMistakeFix] = useState('');
  const [mistakeReason, setMistakeReason] = useState<MistakeReason>('MULTI_STATEMENT_TRAP');
  const [mistakePhoto, setMistakePhoto] = useState<{ imageUri?: string; inlineWebpBase64?: string } | null>(null);
  const [revealed, setRevealed] = useState(false);

  const activeProfileId = useCoreStore((s) => s.activeProfileId);
  const profiles = useCoreStore((s) => s.profiles);
  const sections = useCoreStore((s) => s.sections);
  const bindings = useCoreStore((s) => s.bindings);
  const applyReallocation = useCoreStore((s) => s.applyReallocation);

  const mocks = useLogsStore((s) => s.mocks);
  const typingRuns = useLogsStore((s) => s.typingRuns);
  const mistakes = useLogsStore((s) => s.mistakes);
  const logMockAttempt = useLogsStore((s) => s.logMockAttempt);
  const logTypingRun = useLogsStore((s) => s.logTypingRun);
  const addMistake = useLogsStore((s) => s.addMistake);
  const reviewMistake = useLogsStore((s) => s.reviewMistake);

  const profile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const isExamMode = profile.mode === 'EXAM_TARGET' && Boolean(profile.examSpec);
  const hasTyping = Boolean(profile.enabledModules.TYPING_SKILL && profile.skillSpec);

  const profileSections = useMemo(
    () => sections.filter((s) => s.profileId === profile.id),
    [sections, profile.id],
  );
  const profileMocks = useMemo(
    () => mocks.filter((m) => m.profileId === profile.id),
    [mocks, profile.id],
  );
  const profileTyping = useMemo(
    () => typingRuns.filter((r) => r.profileId === profile.id),
    [typingRuns, profile.id],
  );
  const bindingsByTopic = useMemo(
    () =>
      Object.fromEntries(
        bindings.filter((b) => b.profileId === profile.id).map((b) => [b.canonicalTopicId, b]),
      ),
    [bindings, profile.id],
  );

  const gauntlet = useMemo(
    () => getSaturdayBossGauntlet(mistakes.filter((m) => m.profileId === profile.id), bindingsByTopic),
    [mistakes, profile.id, bindingsByTopic],
  );
  const activeCard = gauntlet[0];

  const weaknessSuggestions = useMemo(
    () =>
      detectWeakSections({
        mocks: profileMocks,
        mistakes,
        sections: profileSections,
        today,
      }),
    [profileMocks, mistakes, profileSections, today],
  );

  const gateStatus = useMemo(
    () => evaluateMonth1GateCheck(profileMocks, profileTyping),
    [profileMocks, profileTyping],
  );

  // Derive headline telemetry strictly from SAVED logs (never from unsaved inputs)
  const latestSavedMock = profileMocks.length > 0 ? profileMocks[profileMocks.length - 1] : null;
  const latestSavedTyping =
    profileTyping.length > 0 ? profileTyping[profileTyping.length - 1] : null;

  const hasSavedAny = Boolean(latestSavedMock || latestSavedTyping);
  const latestWritten = latestSavedMock ? latestSavedMock.scaledNetScore : 0;
  const savedTypingMarks = latestSavedTyping ? latestSavedTyping.projectedMarksOutOf20 : 0;
  const combinedScore = latestWritten + savedTypingMarks;
  const totalMax = profile.examSpec?.totalSelectionMarks ?? 100;
  const writtenMax = profile.examSpec?.writtenMaxMarks ?? 80;
  const cutoff =
    profile.examSpec?.categoryCutoffs[profile.examSpec.selectedCategory] ?? 53.35;

  // Live preview for the Typing tab ONLY when the user types numbers into the form
  const typingHasInput = netWpmInput.trim().length > 0 || accInput.trim().length > 0;
  const liveTypingPreview = computeTypingScore({
    netWpm: Number(netWpmInput) || 0,
    accuracyPct: Number(accInput) || 0,
    referenceTopperWpm: topperWpm,
    latestWrittenScore: latestWritten,
  });

  const chartData = useMemo(() => {
    const source = period === '5' ? profileMocks.slice(-5) : profileMocks;
    return source.map((m, idx) => ({
      value: m.scaledNetScore,
      label: `M${idx + 1}`,
    }));
  }, [profileMocks, period]);

  const handleSaveMock = () => {
    const correct = Math.max(0, Number(mockCorrect) || 0);
    const wrong = Math.max(0, Number(mockWrong) || 0);
    const discarded = Math.max(0, Number(mockDiscarded) || 0);
    const maxQ = profile.examSpec?.totalQuestions ?? 80;
    logMockAttempt({
      profileId: profile.id,
      studyDate: today,
      kind: 'FULL_OMR',
      platform: 'Testbook',
      title: mockTitle.trim() || `Full Mock #${profileMocks.length + 1}`,
      durationMinutesUsed: profile.examSpec?.durationMinutes ?? 80,
      discardedQuestions: discarded,
      sections: [
        {
          sectionId: profileSections[0]?.id ?? 'sec_jkssb_comp',
          totalQuestions: maxQ,
          correct,
          wrong,
          unattempted: Math.max(0, maxQ - correct - wrong),
        },
      ],
      writtenMaxMarks: writtenMax,
      negativePerWrong: profile.examSpec?.negativePerWrong ?? 0.25,
      wrongAnswerCap: profile.examSpec?.wrongAnswerCap ?? 12,
    });
    setMockTitle('');
    setMockCorrect('');
    setMockWrong('');
    setMockDiscarded('');
    setShowMockModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  const handleSaveTyping = () => {
    const res = logTypingRun({
      profileId: profile.id,
      studyDate: today,
      durationMinutes: 10,
      grossWpm: Number(grossWpmInput) || 0,
      netWpm: Number(netWpmInput) || 0,
      accuracyPct: Number(accInput) || 0,
      keyboardType: 'USB_MEMBRANE_PC',
      referenceTopperWpm: topperWpm,
    });
    Haptics.notificationAsync(
      res.qualified
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    ).catch(() => undefined);
  };

  const handleSaveMistake = () => {
    if (!mistakePrompt.trim()) return;
    addMistake({
      profileId: profile.id,
      studyDate: today,
      sectionId: profileSections[0]?.id ?? 'sec_jkssb_comp',
      reason: mistakeReason,
      promptSummary: mistakePrompt,
      correctRuleOrFix: mistakeFix || 'Review this rule again before Saturday.',
      imageUri: mistakePhoto?.imageUri,
      inlineWebpBase64: mistakePhoto?.inlineWebpBase64,
    });
    setMistakePrompt('');
    setMistakeFix('');
    setMistakePhoto(null);
    setShowMistakeModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  const segOptions = [
    { key: 'mocks' as const, label: 'Mock Tests' },
    ...(hasTyping ? [{ key: 'typing' as const, label: 'Typing' }] : []),
    { key: 'mistakes' as const, label: `Mistakes (${gauntlet.length})` },
  ];

  const activeSeg =
    subTab === 'typing' && !hasTyping ? 'mocks' : subTab;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: t.text1 }]}>Scores</Text>
          <Pressable
            onPress={() => setShowMistakeModal(true)}
            hitSlop={8}
          >
            <Text style={{ color: t.accent, fontFamily: FONTS.semibold, fontSize: 13 }}>
              + Save mistake
            </Text>
          </Pressable>
        </View>

        <SegmentedControl
          options={segOptions}
          value={activeSeg}
          onChange={(next) => setSubTab(next)}
        />

        {activeSeg === 'mocks' ? (
          <>
            {/* Single Focal Score Hero Instrument */}
            <StudioCard>
              <View style={styles.scoreHeroTop}>
                <View>
                  <Text style={[TYPE.sectionLabel, { color: t.studioAccent }]}>
                    {isExamMode ? 'Saved Merit Projection' : 'Practice Summary'}
                  </Text>
                  <View style={styles.heroScoreRow}>
                    <Text style={[TYPE.heroTelemetry, { color: t.studioText }]}>
                      {hasSavedAny ? combinedScore.toFixed(1) : '—'}
                    </Text>
                    <Text style={[styles.heroMax, { color: t.studioSub }]}>
                      / {totalMax}
                    </Text>
                  </View>
                </View>
                {isExamMode && hasSavedAny ? (
                  <Text
                    style={{
                      color: combinedScore >= cutoff ? t.accent : t.danger,
                      fontFamily: FONTS.semibold,
                      fontSize: 12,
                    }}
                  >
                    {combinedScore >= cutoff
                      ? `+${(combinedScore - cutoff).toFixed(1)} above cutoff`
                      : `${(combinedScore - cutoff).toFixed(1)} vs ${cutoff}`}
                  </Text>
                ) : null}
              </View>

              {isExamMode ? (
                <>
                  {/* Clean 0-100 Benchmark Ruler */}
                  <View style={styles.rulerWrap}>
                    <View style={[styles.rulerTrack, { backgroundColor: t.subtle }]}>
                      <View
                        style={[
                          styles.rulerFill,
                          {
                            width: `${Math.min(100, Math.max(0, (combinedScore / totalMax) * 100))}%`,
                            backgroundColor: combinedScore >= cutoff ? t.accent : t.warn,
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.rulerCutoffMark,
                          {
                            left: `${Math.min(98, (cutoff / totalMax) * 100)}%`,
                            backgroundColor: t.text1,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.scoreBreakdown}>
                    <Text style={[styles.breakItem, { color: t.studioSub }]}>
                      Written: {latestSavedMock ? `${latestWritten.toFixed(1)} / ${writtenMax}` : `— / ${writtenMax}`}
                    </Text>
                    {hasTyping ? (
                      <Text style={[styles.breakItem, { color: t.studioSub }]}>
                        Typing: {latestSavedTyping ? `${savedTypingMarks.toFixed(1)} / 20` : '— / 20'}
                      </Text>
                    ) : null}
                  </View>
                </>
              ) : (
                <Text style={[TYPE.taskSub, { color: t.studioSub, marginTop: 8 }]}>
                  Open Mastery mode — log any topic quiz or timed drill to track accuracy over time.
                </Text>
              )}
            </StudioCard>

            {/* Score Progress or Clean Empty Baseline Callout */}
            <View style={styles.section}>
              {profileMocks.length === 0 ? (
                <View style={[styles.emptyCallout, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
                  <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Baseline Needed</Text>
                  <Text style={[TYPE.taskTitle, { color: t.text1, marginTop: 4 }]}>
                    Log your Diagnostic PYQ to unlock score trends & weakness detection
                  </Text>
                  <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
                    Once saved, your net score, negative-marking loss, and section balance appear here.
                  </Text>
                  <Pressable
                    onPress={() => setShowMockModal(true)}
                    style={[styles.fullBtn, { backgroundColor: t.btnBg, marginTop: 12 }]}
                  >
                    <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
                      Log a mock test
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={[styles.chartBlock, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
                  <View style={styles.chartHead}>
                    <View>
                      <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Score Trend</Text>
                      {isExamMode ? (
                        <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
                          Passing line: {cutoff}
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.periodRow, { backgroundColor: t.subtle }]}>
                      <Pressable
                        onPress={() => setPeriod('5')}
                        style={[styles.periodChip, period === '5' && { backgroundColor: t.surface }]}
                      >
                        <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 11 }}>
                          Last 5
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setPeriod('all')}
                        style={[styles.periodChip, period === 'all' && { backgroundColor: t.surface }]}
                      >
                        <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 11 }}>
                          All
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  <LineChart
                    data={chartData}
                    curved
                    height={150}
                    thickness={2.5}
                    color={t.accent}
                    dataPointsColor={t.accent}
                    startFillColor={t.accent}
                    endFillColor={t.accent}
                    startOpacity={0.16}
                    endOpacity={0}
                    areaChart
                    hideRules={false}
                    rulesColor={t.hairline}
                    yAxisColor="transparent"
                    xAxisColor={t.hairline}
                    yAxisTextStyle={{ color: t.muted, fontFamily: FONTS.mono, fontSize: 11 }}
                    xAxisLabelTextStyle={{ color: t.muted, fontFamily: FONTS.mono, fontSize: 11 }}
                    maxValue={writtenMax}
                    noOfSections={4}
                    showReferenceLine1={isExamMode}
                    referenceLine1Position={cutoff}
                    referenceLine1Config={{
                      color: t.muted,
                      dashWidth: 4,
                      dashGap: 4,
                      thickness: 1,
                    }}
                  />

                  <Pressable
                    onPress={() => setShowMockModal(true)}
                    style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
                  >
                    <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
                      Log a mock test
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            {/* JKSSB Month-1 Gate Check (hidden in Open Mastery) */}
            {profile.templateId === 'JKSSB_JA' ? (
              <View style={styles.hairlineItem}>
                <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Month-1 Check · 24 Jan</Text>
                <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 4 }]}>
                  {gateStatus.plainSummary}
                </Text>
              </View>
            ) : null}

            {weaknessSuggestions.map((sug) => (
              <View
                key={sug.weakSectionId}
                style={[styles.hairlineItem, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline }]}
              >
                <Text style={[TYPE.sectionLabel, { color: t.warn }]}>Time Rebalance Suggested</Text>
                <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 4 }]}>
                  {sug.plainMessage}
                </Text>
                <Pressable
                  onPress={() => applyReallocation(sug.weakSectionId, sug.donorSectionId)}
                  style={[styles.softBtn, { backgroundColor: t.subtle, marginTop: 8 }]}
                >
                  <Text style={{ color: t.accent, fontFamily: FONTS.semibold, fontSize: 13 }}>
                    Move 30 min/day for 7 days
                  </Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : activeSeg === 'typing' ? (
          <View style={styles.section}>
            <StudioCard>
              <View style={styles.typingTop}>
                <View>
                  <Text style={[TYPE.sectionLabel, { color: t.studioAccent }]}>
                    Typing Skill Projection
                  </Text>
                  <View style={styles.heroScoreRow}>
                    <Text style={[TYPE.heroTelemetry, { color: t.studioText }]}>
                      {typingHasInput
                        ? liveTypingPreview.projectedMarksOutOf20.toFixed(1)
                        : latestSavedTyping
                        ? latestSavedTyping.projectedMarksOutOf20.toFixed(1)
                        : '—'}
                    </Text>
                    <Text style={[styles.heroMax, { color: t.studioSub }]}>/ 20</Text>
                  </View>
                </View>
                {typingHasInput ? (
                  <Text
                    style={{
                      color: liveTypingPreview.qualified ? t.accent : t.danger,
                      fontFamily: FONTS.semibold,
                      fontSize: 12,
                    }}
                  >
                    {liveTypingPreview.qualified ? 'Qualifying' : 'Below cliff'}
                  </Text>
                ) : null}
              </View>
              <Text
                style={[
                  TYPE.taskSub,
                  {
                    color: typingHasInput
                      ? liveTypingPreview.qualified
                        ? t.accent
                        : t.danger
                      : t.studioSub,
                    marginTop: 6,
                  },
                ]}
              >
                {typingHasInput
                  ? liveTypingPreview.qualified
                    ? 'Passes minimum 35 WPM & 95% net accuracy.'
                    : liveTypingPreview.disqualificationReason
                  : latestSavedTyping
                  ? `Last saved: ${latestSavedTyping.netWpm} WPM at ${latestSavedTyping.accuracyPct}% accuracy.`
                  : 'Enter your 10-min wired USB keyboard run below.'}
              </Text>
            </StudioCard>

            <View style={styles.inputRow}>
              <View style={styles.flex1}>
                <Text style={[styles.fieldLbl, { color: t.muted }]}>Gross WPM</Text>
                <TextInput
                  keyboardType="numeric"
                  placeholder="48"
                  placeholderTextColor={t.muted}
                  value={grossWpmInput}
                  onChangeText={setGrossWpmInput}
                  style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.fieldLbl, { color: t.muted }]}>Net WPM</Text>
                <TextInput
                  keyboardType="numeric"
                  placeholder="46"
                  placeholderTextColor={t.muted}
                  value={netWpmInput}
                  onChangeText={setNetWpmInput}
                  style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.fieldLbl, { color: t.muted }]}>Accuracy %</Text>
                <TextInput
                  keyboardType="numeric"
                  placeholder="96"
                  placeholderTextColor={t.muted}
                  value={accInput}
                  onChangeText={setAccInput}
                  style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
                />
              </View>
            </View>

            <View style={styles.presetRow}>
              <Text style={[TYPE.taskSub, { color: t.text2 }]}>Topper speed:</Text>
              <View style={styles.topperChips}>
                {[85, 93, 98].map((w) => (
                  <Pressable
                    key={w}
                    onPress={() => setTopperWpm(w)}
                    style={[
                      styles.topperChip,
                      { backgroundColor: topperWpm === w ? t.accentSoft : t.subtle },
                    ]}
                  >
                    <Text
                      style={{
                        color: topperWpm === w ? t.accent : t.text2,
                        fontFamily: FONTS.monoMedium,
                        fontSize: 12,
                      }}
                    >
                      {w} WPM
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable
              onPress={handleSaveTyping}
              style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
            >
              <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
                Save 10-min typing run
              </Text>
            </Pressable>
          </View>
        ) : activeCard ? (
          /* Physical Stacked Flashcard Deck for Mistake Practice */
          <View style={styles.deckWrap}>
            <View
              style={[
                styles.deckBack2,
                { backgroundColor: t.surface, borderColor: t.hairline },
              ]}
            />
            <View
              style={[
                styles.deckBack1,
                { backgroundColor: t.surface, borderColor: t.hairline },
              ]}
            />
            <StudioCard>
              <View style={styles.typingTop}>
                <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Mistake Practice</Text>
                <Text style={{ color: t.accent, fontFamily: FONTS.monoMedium, fontSize: 12 }}>
                  {activeCard.saturdayStreak} of 2 solved blind
                </Text>
              </View>

              <Text style={[styles.deckPrompt, { color: t.text1 }]}>
                {activeCard.promptSummary}
              </Text>

              {activeCard.imageUri ? (
                <Image
                  source={{ uri: activeCard.imageUri }}
                  style={styles.mistakeImg}
                  resizeMode="contain"
                />
              ) : null}

              {revealed ? (
                <View style={[styles.answerBox, { backgroundColor: t.subtle }]}>
                  <Text style={[styles.answerText, { color: t.text1 }]}>
                    {activeCard.correctRuleOrFix}
                  </Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => setRevealed(true)}
                  style={[styles.softBtn, { backgroundColor: t.subtle }]}
                >
                  <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 14 }}>
                    Tap to see answer
                  </Text>
                </Pressable>
              )}

              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
                      () => undefined,
                    );
                    reviewMistake(activeCard.id, Rating.Again, true, today);
                    setRevealed(false);
                  }}
                  style={[styles.softBtn, { backgroundColor: t.subtle }]}
                >
                  <Text style={{ color: t.danger, fontFamily: FONTS.medium, fontSize: 13 }}>
                    Got it wrong
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                      () => undefined,
                    );
                    reviewMistake(activeCard.id, Rating.Good, true, today);
                    setRevealed(false);
                  }}
                  style={[styles.softBtn, { backgroundColor: t.btnBg }]}
                >
                  <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 13 }}>
                    Solved blind
                  </Text>
                </Pressable>
              </View>
            </StudioCard>
          </View>
        ) : (
          <View style={[styles.emptyCallout, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
            <Text style={[TYPE.taskTitle, { color: t.text1 }]}>All mistakes cleared</Text>
            <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
              Save any wrong question from your next quiz or mock test to practice it here.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Log Mock Sheet */}
      <SheetModal
        visible={showMockModal}
        title="Log a mock test"
        onClose={() => setShowMockModal(false)}
      >
        <TextInput
          placeholder="Test name (e.g. Diagnostic Apr 2026 PYQ)"
          placeholderTextColor={t.muted}
          value={mockTitle}
          onChangeText={setMockTitle}
          style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <View style={styles.inputRow}>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLbl, { color: t.muted }]}>Right</Text>
            <TextInput
              keyboardType="number-pad"
              placeholder="56"
              placeholderTextColor={t.muted}
              value={mockCorrect}
              onChangeText={setMockCorrect}
              style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLbl, { color: t.muted }]}>Wrong</Text>
            <TextInput
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor={t.muted}
              value={mockWrong}
              onChangeText={setMockWrong}
              style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
            />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.fieldLbl, { color: t.muted }]}>Discarded</Text>
            <TextInput
              keyboardType="number-pad"
              placeholder="2"
              placeholderTextColor={t.muted}
              value={mockDiscarded}
              onChangeText={setMockDiscarded}
              style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
            />
          </View>
        </View>
        <Pressable
          onPress={handleSaveMock}
          style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
        >
          <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
            Save mock score
          </Text>
        </Pressable>
      </SheetModal>

      {/* Save Mistake Sheet */}
      <SheetModal
        visible={showMistakeModal}
        title="Save a mistake"
        onClose={() => setShowMistakeModal(false)}
      >
        <Pressable
          onPress={async () => {
            const p = await pickCompressedMistakePhoto();
            if (p) setMistakePhoto(p);
          }}
          style={[styles.photoBtn, { backgroundColor: t.subtle, borderColor: t.hairline }]}
        >
          <Camera color={t.text2} size={18} strokeWidth={1.5} />
          <Text style={{ color: t.text2, fontFamily: FONTS.medium, fontSize: 13 }}>
            {mistakePhoto ? 'Photo attached (under 35 KB WebP)' : 'Add or crop question photo'}
          </Text>
        </Pressable>

        <TextInput
          placeholder="Short summary of the question you missed"
          placeholderTextColor={t.muted}
          value={mistakePrompt}
          onChangeText={setMistakePrompt}
          style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <TextInput
          placeholder="Correct rule or formula (hidden during practice)"
          placeholderTextColor={t.muted}
          value={mistakeFix}
          onChangeText={setMistakeFix}
          style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <View style={styles.reasonWrap}>
          {MISTAKE_REASONS.map((r) => {
            const active = mistakeReason === r.key;
            return (
              <Pressable
                key={r.key}
                onPress={() => setMistakeReason(r.key)}
                style={[
                  styles.reasonChip,
                  { backgroundColor: active ? t.accentSoft : t.subtle },
                ]}
              >
                <Text
                  style={{
                    color: active ? t.accent : t.text2,
                    fontFamily: FONTS.medium,
                    fontSize: 12,
                  }}
                >
                  {r.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={handleSaveMistake}
          style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
        >
          <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
            Save for Saturday practice
          </Text>
        </Pressable>
      </SheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32, gap: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONTS.semibold, fontSize: 24 },
  scoreHeroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroScoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  heroMax: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 16 },
  rulerWrap: { marginTop: 16 },
  rulerTrack: { height: 6, borderRadius: 3, overflow: 'hidden', position: 'relative' },
  rulerFill: { height: '100%', borderRadius: 3 },
  rulerCutoffMark: { position: 'absolute', top: 0, bottom: 0, width: 2 },
  scoreBreakdown: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  breakItem: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 12 },
  section: { gap: 14 },
  emptyCallout: {
    paddingVertical: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chartBlock: {
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  chartHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  periodRow: { flexDirection: 'row', padding: 3, borderRadius: 8, gap: 2 },
  periodChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  hairlineItem: { paddingVertical: 14 },
  fullBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  softBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  typingTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  inputRow: { flexDirection: 'row', gap: 10 },
  fieldLbl: { fontFamily: FONTS.regular, fontSize: 12, marginBottom: 4 },
  input: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 14 },
  presetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topperChips: { flexDirection: 'row', gap: 6 },
  topperChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  deckWrap: { paddingTop: 4 },
  deckBack2: { height: 10, marginHorizontal: 20, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, opacity: 0.45 },
  deckBack1: { height: 8, marginHorizontal: 10, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, opacity: 0.72 },
  deckPrompt: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 23, marginVertical: 12 },
  mistakeImg: { width: '100%', height: 160, borderRadius: 12, marginBottom: 12 },
  answerBox: { borderRadius: 12, padding: 14, marginBottom: 12 },
  answerText: { fontFamily: FONTS.mono, fontSize: 13, lineHeight: 19 },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 12 },
  photoBtn: { height: 48, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  reasonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
});
