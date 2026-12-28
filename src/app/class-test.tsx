import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Calendar, Check, Minus, Plus } from 'lucide-react-native';
import { MangaHalftoneBand } from '../components/manga/MangaPrimitives';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../components/primitives/SimpleCalendarPicker';
import {
  parseWorkspaceProfile,
  type ClassTestMainPlanBehavior,
} from '../core/onboarding/onboardingGuard';
import {
  buildClassTestDaySessions,
  buildPersonalSchedule,
  evaluatePlanPace,
  formatCalendarDayLabel,
  mapStudyBlocksToCompletedHistory,
  normalizeClassTestTitle,
  type PersonalPlanCard,
} from '../core/planner/personalPlanner';
import { addDays, diffDays, getCurrentCalendarDate } from '../core/time/studyDate';
import { useLiveCalendarDate } from '../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../core/native/haptics';
import type { StudyDate } from '../types/schema';
import { useExamStore } from '../stores/useExamStore';
import { useSakugaStore } from '../stores/useSakugaStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../theme/tokens';

/**
 * Dedicated full-screen route for Her B.Sc. Nursing Class Tests / Pre-Sems / Internals.
 * - Pick whole Units OR individual atomic Topics
 * - Explicit Pause Main Plan vs Half Main Plan (50%)
 * - When active: Today's Class Test cards (inline Studied / Finished) + full multi-day schedule
 * - Optional Test Score logging on Finish -> Notes -> Revisions & Mocks
 */
export default function ClassTestScreen() {
  const t = useTokens();
  const router = useRouter();
  const { todayIso } = useLiveCalendarDate();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const startNursingClassTestMode = useExamStore((s) => s.startNursingClassTestMode);
  const finishNursingClassTestMode = useExamStore((s) => s.finishNursingClassTestMode);
  const logTopicSessionKeepGoing = useExamStore((s) => s.logTopicSessionKeepGoing);
  const finishLivingTopic = useExamStore((s) => s.finishLivingTopic);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const profile = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm)
        : null,
    [activeWs],
  );
  const activeMode = profile?.activeClassTestMode ?? null;

  const semTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linked.has(ct.id) && ct.skipped === 0)
      .slice()
      .sort((a, b) => a.subject.localeCompare(b.subject) || (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  // Group by Subject -> Unit for clean whole-unit OR individual-topic selection
  const groupedUnits = useMemo(() => {
    const map = new Map<string, { key: string; subject: string; unitLabel: string; topics: typeof semTopics }>();
    for (const ct of semTopics) {
      const unitLabel = ct.pyq_frequency_label?.trim() || ct.subject;
      const key = `${ct.subject}::${unitLabel}`;
      const existing = map.get(key);
      if (existing) existing.topics.push(ct);
      else map.set(key, { key, subject: ct.subject, unitLabel, topics: [ct] });
    }
    return Array.from(map.values());
  }, [semTopics]);

  const [title, setTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [testDate, setTestDate] = useState<string>(() => addDays(todayIso as StudyDate, 7));
  const [daysInput, setDaysInput] = useState('7');
  const [showCal, setShowCal] = useState(false);
  const [mainPlanBehavior, setMainPlanBehavior] = useState<ClassTestMainPlanBehavior>('PAUSE');
  const [convertDoneToRev, setConvertDoneToRev] = useState(true);
  const [scoreInput, setScoreInput] = useState('');
  const [sessionMins, setSessionMins] = useState<number>(45);

  const totalDays = useMemo(
    () => Math.max(1, diffDays(todayIso as StudyDate, testDate as StudyDate)),
    [todayIso, testDate],
  );

  const selectedTopics = useMemo(() => {
    const byId = new Map(semTopics.map((ct) => [ct.id, ct]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((ct): ct is NonNullable<typeof ct> => Boolean(ct))
      .map((ct) => ({
        id: ct.id,
        title: ct.title,
        subject: ct.subject,
        recommendedMins: Math.max(30, Math.round(ct.est_hours * 60)),
        isDone: false,
      }));
  }, [selectedIds, semTopics]);

  const previewSpread = useMemo(() => {
    if (selectedTopics.length === 0) return null;
    return buildClassTestDaySessions({
      milestoneId: 'preview',
      testTitle: normalizeClassTestTitle(title || 'Class Test'),
      testDate,
      todayIso,
      topics: selectedTopics,
      horizonDays: Math.min(14, totalDays),
    });
  }, [selectedTopics, title, testDate, todayIso, totalDays]);

  const pace = useMemo(
    () =>
      evaluatePlanPace({
        role: 'her_nursing',
        topicCount: previewSpread?.totalSessions ?? selectedTopics.length,
        totalRecommendedMins: selectedTopics.reduce((sum, tp) => sum + tp.recommendedMins, 0),
        targetDays: totalDays,
        studyDaysPerWeek: 7,
      }),
    [previewSpread?.totalSessions, selectedTopics, totalDays],
  );

  // Active schedule built by the exact same personalPlanner
  const activeSchedule = useMemo(() => {
    if (!activeMode) return null;
    const topics = semTopics.map((ct) => ({
      id: ct.id,
      title: ct.title,
      subject: ct.subject,
      recommendedMins: Math.max(20, Math.round(ct.est_hours * 60)),
      isDone: ct.mastery_status === 'SOLID',
      priorityOrder: ct.priority_order,
    }));
    const completedHistory = mapStudyBlocksToCompletedHistory(
      studyBlocks,
      activeWorkspaceId,
      getCurrentCalendarDate,
    );
    return buildPersonalSchedule({
      role: 'her_nursing',
      todayIso,
      horizonDays: 14,
      dailyMinutes: profile?.dailyMinutes ?? 120,
      topicStates: profile?.topicStates,
      manualDayOverrides: profile?.manualDayOverrides,
      nursingSemester: profile?.nursingSemester,
      semesterExamDate: profile?.semesterExamDate ?? activeWs?.exam_date ?? null,
      activeClassTestMode: activeMode,
      topics,
      completedHistory,
    });
  }, [activeMode, semTopics, studyBlocks, activeWorkspaceId, todayIso, profile, activeWs?.exam_date]);

  const activeProgress = useMemo(() => {
    if (!activeMode) return { done: 0, total: 0 };
    const byId = new Map(canonicalTopics.map((ct) => [ct.id, ct]));
    let done = 0;
    for (const id of activeMode.topicIds) {
      if (byId.get(id)?.mastery_status === 'SOLID') done += 1;
    }
    return { done, total: activeMode.topicIds.length };
  }, [activeMode, canonicalTopics]);

  const toggleTopic = (id: string) => {
    triggerHaptic('selection');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleWholeUnit = (unitTopicIds: string[]) => {
    triggerHaptic('selection');
    setSelectedIds((prev) => {
      const allPicked = unitTopicIds.every((id) => prev.includes(id));
      if (allPicked) return prev.filter((id) => !unitTopicIds.includes(id));
      return Array.from(new Set([...prev, ...unitTopicIds]));
    });
  };

  const handleDaysChange = (raw: string) => {
    const clean = raw.replace(/[^0-9]/g, '');
    setDaysInput(clean);
    const n = parseInt(clean, 10);
    if (Number.isFinite(n) && n >= 1 && n <= 120) {
      setTestDate(addDays(todayIso as StudyDate, n));
    }
  };

  const handleStart = () => {
    if (selectedIds.length === 0) return;
    triggerHaptic('success');
    startNursingClassTestMode({
      milestoneId: `ct_${Date.now()}`,
      title: normalizeClassTestTitle(title || 'Class Test'),
      kind: 'CLASS_TEST',
      testDate,
      topicIds: selectedIds,
      dailyMinutes: mainPlanBehavior === 'HALF' ? 120 : 180,
      mainPlanBehavior,
    });
    router.back();
  };

  const handleFinish = (cancelNoShift: boolean) => {
    triggerHaptic('success');
    finishNursingClassTestMode({
      convertDoneToRevision: cancelNoShift ? false : convertDoneToRev,
      cancelNoShift,
      testScoreLabel: cancelNoShift ? undefined : scoreInput.trim() || undefined,
    });
    if (!cancelNoShift) {
      triggerSakuga({
        kind: 'DAY_CLEARED',
        nonce: Date.now(),
        dayNumber: 1,
        variant: 'SAKURA',
        label: 'CLASS TEST DONE',
      });
    }
    router.back();
  };

  const handleInlineKeepGoing = (card: PersonalPlanCard) => {
    if (!card.topicId) return;
    triggerHaptic('success');
    logTopicSessionKeepGoing({
      topicId: card.topicId,
      title: card.title,
      subject: card.subject,
      mins: sessionMins,
      dateIso: todayIso,
      recordCardId: card.id,
    });
  };

  const handleInlineFinish = (card: PersonalPlanCard) => {
    if (!card.topicId) return;
    triggerHaptic('success');
    finishLivingTopic({
      topicId: card.topicId,
      title: card.title,
      subject: card.subject,
      mins: sessionMins,
      dateIso: todayIso,
      recordCardId: card.id,
    });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <ArrowLeft size={22} color={t.fg} strokeWidth={2.2} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.kicker, { color: t.nowText }]}>B.SC. NURSING</Text>
          <Text style={[styles.title, { color: t.fg }]}>
            {activeMode ? normalizeClassTestTitle(activeMode.title).toUpperCase() : 'CLASS TEST'}
          </Text>
        </View>
      </View>

      <MangaHalftoneBand color={t.nowFill} height={10} rows={2} opacity={0.2} />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {activeMode && activeSchedule ? (
          <View style={styles.activeWrap}>
            <View style={[styles.summaryCard, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
              <Text style={[styles.metaTag, { color: t.nowText }]}>
                {activeMode.mainPlanBehavior === 'HALF' ? 'MAIN PLAN AT 50%' : 'MAIN PLAN PAUSED'}
              </Text>
              <Text style={[styles.summaryTitle, { color: t.fg }]}>
                {normalizeClassTestTitle(activeMode.title)}
              </Text>
              <Text style={[styles.hint, { color: t.inkMuted }]}>
                Test date: {formatFriendlyDate(activeMode.testDate)} · {activeProgress.done} / {activeProgress.total} topics done
              </Text>
            </View>

            {/* Today's Class Test cards with inline Studied / Finished */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.label, { color: t.fg }]}>TODAY&apos;S TEST SESSION</Text>
              <View style={styles.nudgeInline}>
                <Pressable
                  onPress={() => setSessionMins((m) => Math.max(15, m - 15))}
                  accessibilityRole="button"
                  accessibilityLabel="Minus 15 minutes"
                  style={[styles.nudgeBtn, { borderColor: t.controlOutline }]}
                >
                  <Minus size={12} color={t.fg} />
                </Pressable>
                <Text style={[styles.nudgeVal, { color: t.fg }]}>{sessionMins}m</Text>
                <Pressable
                  onPress={() => setSessionMins((m) => Math.min(180, m + 15))}
                  accessibilityRole="button"
                  accessibilityLabel="Plus 15 minutes"
                  style={[styles.nudgeBtn, { borderColor: t.controlOutline }]}
                >
                  <Plus size={12} color={t.fg} />
                </Pressable>
              </View>
            </View>

            <View style={[styles.listWrap, { borderTopColor: t.fg }]}>
              {activeSchedule.todayCards.map((card) => (
                <View key={card.id} style={[styles.activeCardRow, { borderBottomColor: t.hairline, backgroundColor: card.isDone ? t.plane : t.bg }]}>
                  <Text
                    style={[
                      styles.topicTitle,
                      {
                        color: card.isDone ? t.inkMuted : t.fg,
                        textDecorationLine: card.isDone ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {card.title}
                  </Text>
                  <Text style={[styles.hint, { color: t.inkMuted }]}>
                    {card.subject} · {card.mins}m
                  </Text>
                  {!card.isDone && card.topicId ? (
                    <View style={styles.inlineActionRow}>
                      <Pressable
                        onPress={() => handleInlineKeepGoing(card)}
                        accessibilityRole="button"
                        accessibilityLabel={`Studied ${card.title}, keep going`}
                        style={[styles.keepBtn, { borderColor: t.nowFill }]}
                      >
                        <Text style={[styles.keepText, { color: t.nowText }]}>
                          Studied (+{sessionMins}m)
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleInlineFinish(card)}
                        accessibilityRole="button"
                        accessibilityLabel={`Finished ${card.title}`}
                        style={[styles.finishSmallBtn, { backgroundColor: t.nowFill }]}
                      >
                        <Text style={[styles.finishSmallText, { color: t.onFill }]}>
                          Finished
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ))}
            </View>

            {/* Full multi-day Class Test schedule */}
            <Text style={[styles.label, { color: t.fg, marginTop: 4 }]}>FULL TEST SCHEDULE</Text>
            <View style={[styles.scheduleCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
              {activeSchedule.days.map((day) => (
                <View key={day.dateIso} style={[styles.schedDayRow, { borderBottomColor: t.hairline }]}>
                  <Text style={[styles.schedDayLabel, { color: day.isToday ? t.nowText : t.fg }]}>
                    {day.isToday ? 'TODAY' : day.label.toUpperCase()}
                  </Text>
                  <View style={styles.schedItems}>
                    {day.cards.length === 0 ? (
                      <Text style={[styles.hint, { color: t.inkMuted }]}>Light recap</Text>
                    ) : (
                      day.cards.map((c) => (
                        <Text key={c.id} style={[styles.schedItemText, { color: c.isDone ? t.inkMuted : t.fg }]}>
                          {c.title} ({c.mins}m)
                        </Text>
                      ))
                    )}
                  </View>
                </View>
              ))}
            </View>

            {/* Finish & Score */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Test score (optional)</Text>
              <TextInput
                value={scoreInput}
                onChangeText={setScoreInput}
                placeholder="e.g. 21 / 25"
                placeholderTextColor={t.inkMuted}
                returnKeyType="done"
                accessibilityLabel="Optional test score"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
              />
              <Text style={[styles.hint, { color: t.inkMuted }]}>
                Saved into Notes → Revisions &amp; Mocks for later review.
              </Text>
            </View>

            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setConvertDoneToRev((v) => !v);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: convertDoneToRev }}
              accessibilityLabel="Keep finished test topics as 20 minute revision"
              style={[styles.toggleRow, { borderColor: t.hairline, backgroundColor: t.plane }]}
            >
              <View
                style={[
                  styles.checkBox,
                  {
                    borderColor: convertDoneToRev ? t.nowFill : t.controlOutline,
                    backgroundColor: convertDoneToRev ? t.nowFill : 'transparent',
                  },
                ]}
              >
                {convertDoneToRev ? <Check size={14} color={t.onFill} strokeWidth={3} /> : null}
              </View>
              <Text style={[styles.toggleLabel, { color: t.fg }]}>
                Keep finished test topics in main plan as 20m revision
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleFinish(false)}
              accessibilityRole="button"
              accessibilityLabel="Finish test and resume main plan"
              style={[styles.primaryBtn, { backgroundColor: t.nowFill }]}
            >
              <Text style={[styles.primaryText, { color: t.onFill }]}>
                FINISH &amp; RESUME MAIN PLAN
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleFinish(true)}
              accessibilityRole="button"
              accessibilityLabel="Cancel test without shifting main plan"
              style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
            >
              <Text style={[styles.secondaryText, { color: t.fg }]}>CANCEL TEST</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Test name</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Pharmacology Unit 2"
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                accessibilityLabel="Class test name"
                style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: t.fg }]}>Main semester plan</Text>
              <View style={styles.behaviorRow}>
                {([
                  { value: 'PAUSE', label: 'Pause Main Plan' },
                  { value: 'HALF', label: 'Half Main Plan (50%)' },
                ] as const).map((opt) => {
                  const selected = mainPlanBehavior === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        triggerHaptic('selection');
                        setMainPlanBehavior(opt.value);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={opt.label}
                      accessibilityState={{ selected }}
                      style={[
                        styles.behaviorBtn,
                        {
                          borderColor: selected ? t.nowFill : t.controlOutline,
                          backgroundColor: selected ? t.nowFill : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.behaviorText, { color: selected ? t.onFill : t.fg }]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.dateRow}>
              <View style={styles.daysCol}>
                <Text style={[styles.label, { color: t.fg }]}>Days</Text>
                <TextInput
                  value={daysInput}
                  onChangeText={handleDaysChange}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  maxLength={3}
                  accessibilityLabel="Days until class test"
                  style={[styles.daysInput, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
                />
              </View>

              <View style={styles.calCol}>
                <Text style={[styles.label, { color: t.fg }]}>Test date</Text>
                <Pressable
                  onPress={() => setShowCal((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel="Pick test date"
                  style={[styles.dateBtn, { borderColor: t.nowFill, backgroundColor: t.plane }]}
                >
                  <Calendar size={14} color={t.nowText} />
                  <Text style={[styles.dateBtnText, { color: t.fg }]}>
                    {formatFriendlyDate(testDate)}
                  </Text>
                </Pressable>
              </View>
            </View>

            {showCal ? (
              <SimpleCalendarPicker
                selectedDate={testDate}
                minDate={todayIso}
                onSelectDate={(iso) => {
                  setTestDate(iso);
                  const d = Math.max(1, diffDays(todayIso as StudyDate, iso as StudyDate));
                  setDaysInput(String(d));
                  setShowCal(false);
                }}
              />
            ) : null}

            {selectedIds.length > 0 && previewSpread ? (
              <View style={[styles.previewCard, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
                <Text style={[styles.previewHead, { color: t.fg }]}>
                  {pace.headline} · {previewSpread.totalSessions} sessions across {totalDays}d
                </Text>
                <Text style={[styles.hint, { color: t.inkMuted }]}>{pace.suggestion}</Text>
                <View style={[styles.previewList, { borderTopColor: t.hairline }]}>
                  {Array.from(previewSpread.sessionsByDay.entries())
                    .sort(([a], [b]) => a.localeCompare(b))
                    .slice(0, 6)
                    .map(([dIso, cards]) => (
                      <Text key={dIso} style={[styles.previewRow, { color: t.fg }]}>
                        {formatCalendarDayLabel(dIso)}: {cards.map((c) => c.title).join(', ')}
                      </Text>
                    ))}
                  {previewSpread.revDayIso ? (
                    <Text style={[styles.previewRow, { color: t.nowText }]}>
                      {formatCalendarDayLabel(previewSpread.revDayIso)}: Final Revision &amp; Practice
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <Text style={[styles.label, { color: t.fg, marginTop: 4 }]}>
              Pick whole Units or individual Topics ({selectedIds.length} selected)
            </Text>

            {groupedUnits.map((unit) => {
              const unitIds = unit.topics.map((x) => x.id);
              const allPicked = unitIds.length > 0 && unitIds.every((id) => selectedIds.includes(id));
              return (
                <View key={unit.key} style={[styles.unitGroup, { borderColor: t.hairline }]}>
                  <Pressable
                    onPress={() => toggleWholeUnit(unitIds)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: allPicked }}
                    accessibilityLabel={`Select all topics in ${unit.unitLabel}`}
                    style={[styles.unitHead, { backgroundColor: t.plane, borderBottomColor: t.hairline }]}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: allPicked ? t.nowFill : t.controlOutline,
                          backgroundColor: allPicked ? t.nowFill : 'transparent',
                        },
                      ]}
                    >
                      {allPicked ? <Check size={14} color={t.onFill} strokeWidth={3} /> : null}
                    </View>
                    <View style={styles.topicMeta}>
                      <Text style={[styles.unitHeadTitle, { color: t.fg }]}>{unit.unitLabel}</Text>
                      <Text style={[styles.hint, { color: t.inkMuted }]}>
                        {unit.subject} · Tap to pick whole unit
                      </Text>
                    </View>
                  </Pressable>
                  {unit.topics.map((ct) => {
                    const picked = selectedIds.includes(ct.id);
                    const mins = Math.max(20, Math.round(ct.est_hours * 60));
                    return (
                      <Pressable
                        key={ct.id}
                        onPress={() => toggleTopic(ct.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: picked }}
                        accessibilityLabel={`${ct.title}`}
                        style={[styles.topicRow, { borderBottomColor: t.hairline, backgroundColor: picked ? t.plane : t.bg }]}
                      >
                        <View
                          style={[
                            styles.smallBox,
                            {
                              borderColor: picked ? t.nowFill : t.controlOutline,
                              backgroundColor: picked ? t.nowFill : 'transparent',
                            },
                          ]}
                        >
                          {picked ? <Check size={12} color={t.onFill} strokeWidth={3} /> : null}
                        </View>
                        <Text style={[styles.topicTitle, { color: t.fg, flex: 1 }]}>{ct.title}</Text>
                        <Text style={[styles.hint, { color: t.inkMuted }]}>{mins}m</Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      {!activeMode ? (
        <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
          <Pressable
            onPress={handleStart}
            disabled={selectedIds.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Start class test plan"
            style={[
              styles.primaryBtn,
              { backgroundColor: t.nowFill, opacity: selectedIds.length === 0 ? 0.45 : 1 },
            ]}
          >
            <Text style={[styles.primaryText, { color: t.onFill }]}>
              START CLASS TEST ({selectedIds.length})
            </Text>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleThick,
    gap: 8,
  },
  backBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, gap: 1 },
  kicker: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 1 },
  title: { fontFamily: FONTS.condensed, fontSize: 24, lineHeight: 28, letterSpacing: 0.5 },
  content: { padding: 16, paddingBottom: 28, gap: 14 },
  field: { gap: 6 },
  label: { ...TYPE.label, fontSize: 12 },
  hint: { ...TYPE.meta },
  input: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  behaviorRow: { flexDirection: 'row', gap: 8 },
  behaviorBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  behaviorText: { fontFamily: FONTS.semibold, fontSize: 12, textAlign: 'center' },
  dateRow: { flexDirection: 'row', gap: 10 },
  daysCol: { width: 92, gap: 6 },
  calCol: { flex: 1, gap: 6 },
  daysInput: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  dateBtn: {
    minHeight: 46,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  dateBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  previewCard: { borderWidth: GRID.ruleThick, padding: 12, gap: 6 },
  previewHead: { fontFamily: FONTS.bold, fontSize: 13 },
  previewList: { borderTopWidth: GRID.ruleHair, paddingTop: 6, gap: 4 },
  previewRow: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 17 },
  unitGroup: { borderWidth: GRID.ruleHair },
  unitHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 50,
  },
  unitHeadTitle: { fontFamily: FONTS.bold, fontSize: 13 },
  listWrap: { borderTopWidth: GRID.ruleThick },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBox: {
    width: 20,
    height: 20,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicMeta: { flex: 1, gap: 2 },
  topicTitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18 },
  activeWrap: { gap: 14 },
  summaryCard: { borderWidth: GRID.ruleThick, padding: 16, gap: 6 },
  metaTag: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1 },
  summaryTitle: { fontFamily: FONTS.condensed, fontSize: 24 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nudgeInline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nudgeBtn: { width: 32, minHeight: 32, borderWidth: GRID.ruleHair, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  nudgeVal: { fontFamily: FONTS.bold, fontSize: 12, minWidth: 34, textAlign: 'center' },
  activeCardRow: { paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: GRID.ruleHair, gap: 6 },
  inlineActionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  keepBtn: { flex: 1, minHeight: 40, borderWidth: GRID.ruleHair, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  keepText: { fontFamily: FONTS.bold, fontSize: 12 },
  finishSmallBtn: { flex: 1, minHeight: 40, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  finishSmallText: { fontFamily: FONTS.bold, fontSize: 12 },
  scheduleCard: { borderWidth: GRID.ruleHair },
  schedDayRow: { flexDirection: 'row', gap: 10, padding: 10, borderBottomWidth: GRID.ruleHair },
  schedDayLabel: { width: 82, fontFamily: FONTS.condensed, fontSize: 13 },
  schedItems: { flex: 1, gap: 3 },
  schedItemText: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 17 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: GRID.ruleHair,
    minHeight: 52,
  },
  toggleLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  footer: { padding: 16, borderTopWidth: GRID.ruleThick },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
  secondaryBtn: {
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
