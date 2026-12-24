import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Moon,
  Plus,
  SlidersHorizontal,
  Sun,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { GoalRing } from '../../components/GoalRing';
import { OmrBubble } from '../../components/OmrBubble';
import { PressableScale } from '../../components/PressableScale';
import { SheetModal } from '../../components/SheetModal';
import { StudioCard } from '../../components/StudioCard';
import { SwipeableTaskRow } from '../../components/SwipeableTaskRow';
import { getDueCheckpointsForToday } from '../../core/engine/memoryEngine';
import { buildOpenMasteryDailyQueue } from '../../core/engine/openMasteryQueue';
import { computeCrossExamReadiness } from '../../core/engine/planCompiler';
import { detectMissedTasks } from '../../core/engine/rescheduler';
import {
  exportPortableBackupFile,
  importPortableBackupFile,
  scheduleDailyStudyReminders,
} from '../../core/native/notificationsAndBackup';
import {
  addDays,
  diffDays,
  formatDurationCompact,
  formatFriendlyDate,
  getDayOfMonth,
  getLogicalStudyDate,
  getShortWeekday,
} from '../../core/time/studyDate';
import { useCoreStore } from '../../stores/useCoreStore';
import { useLogsStore } from '../../stores/useLogsStore';
import { useTimerStore } from '../../stores/useTimerStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, TYPE } from '../../theme/tokens';
import type { RevisionCheckpoint, StudyDate } from '../../types/schema';

const EMPTY_VOCAB = { words: 0, idioms: 0 } as const;

export default function TodayScreen() {
  const t = useTokens();
  const realToday = useMemo(() => getLogicalStudyDate(), []);
  const defaultDate = realToday < '2026-12-25' ? '2026-12-25' : realToday;

  const [selectedDate, setSelectedDate] = useState(defaultDate);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [showSystem, setShowSystem] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMins, setNewTaskMins] = useState('45');
  const [importJsonText, setImportJsonText] = useState('');
  const [activeRecall, setActiveRecall] = useState<RevisionCheckpoint | null>(null);
  const [recallRevealed, setRecallRevealed] = useState(false);
  const [systemMsg, setSystemMsg] = useState<string | null>(null);

  const activeProfileId = useCoreStore((s) => s.activeProfileId);
  const profiles = useCoreStore((s) => s.profiles);
  const sections = useCoreStore((s) => s.sections);
  const canonicalTopics = useCoreStore((s) => s.canonicalTopics);
  const bindings = useCoreStore((s) => s.bindings);
  const daySlots = useCoreStore((s) => s.daySlots);
  const tasks = useCoreStore((s) => s.tasks);
  const revisions = useCoreStore((s) => s.revisions);

  const toggleTheme = useCoreStore((s) => s.toggleTheme);
  const setActiveProfile = useCoreStore((s) => s.setActiveProfile);
  const toggleTaskComplete = useCoreStore((s) => s.toggleTaskComplete);
  const deferTaskToTomorrow = useCoreStore((s) => s.deferTaskToTomorrow);
  const applyShortDay = useCoreStore((s) => s.applyShortDay);
  const absorbBacklog = useCoreStore((s) => s.absorbBacklog);
  const rippleBacklog = useCoreStore((s) => s.rippleBacklog);
  const toggleMaintenanceMode = useCoreStore((s) => s.toggleMaintenanceMode);
  const rebaseStartDate = useCoreStore((s) => s.rebaseStartDate);
  const addQuickTask = useCoreStore((s) => s.addQuickTask);
  const completeMemoryCheck = useCoreStore((s) => s.completeMemoryCheck);
  const importExamFromDraft = useCoreStore((s) => s.importExamFromDraft);

  const dailyVocab = useLogsStore((s) => s.dailyVocab[selectedDate] ?? EMPTY_VOCAB);
  const stepDailyVocab = useLogsStore((s) => s.stepDailyVocab);
  const startSession = useTimerStore((s) => s.startSession);

  const profile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const [draftStartDate, setDraftStartDate] = useState<StudyDate>(profile.startDate);

  const profileSections = useMemo(
    () => sections.filter((s) => s.profileId === profile.id),
    [sections, profile.id],
  );
  const sectionById = useMemo(
    () => Object.fromEntries(profileSections.map((s) => [s.id, s])),
    [profileSections],
  );
  const profileTasks = useMemo(
    () => tasks.filter((tk) => tk.profileId === profile.id),
    [tasks, profile.id],
  );
  const bindingsByTopic = useMemo(
    () =>
      Object.fromEntries(
        bindings
          .filter((b) => b.profileId === profile.id)
          .map((b) => [b.canonicalTopicId, b]),
      ),
    [bindings, profile.id],
  );

  const dayTasks = useMemo(
    () => profileTasks.filter((tk) => tk.scheduledDate === selectedDate && tk.status !== 'RESCHEDULED'),
    [profileTasks, selectedDate],
  );

  const openQueue = useMemo(() => {
    if (profile.mode !== 'OPEN_MASTERY') return [];
    return buildOpenMasteryDailyQueue({
      sections: profileSections,
      bindings: bindings.filter((b) => b.profileId === profile.id),
      canonicalById: canonicalTopics,
      revisions: revisions.filter((r) => r.profileId === profile.id),
      weeklyLoggedBySection: {},
      dailyBudgetMinutes: profile.dailyMinutes.floor,
      today: selectedDate,
    });
  }, [profile, profileSections, bindings, canonicalTopics, revisions, selectedDate]);

  const activeSlot = daySlots.find((d) => d.profileId === profile.id && d.date === selectedDate);
  const goalMinutes = profile.isMaintenanceMode
    ? profile.dailyMinutes.maintenance
    : activeSlot?.targetMinutes ?? profile.dailyMinutes.floor;

  const doneMinutes = dayTasks.reduce(
    (sum, tk) => sum + (tk.status === 'COMPLETED' ? tk.plannedMinutes : tk.loggedMinutes),
    0,
  );
  const completedCount = dayTasks.filter((tk) => tk.status === 'COMPLETED').length;
  const pendingCount = dayTasks.length - completedCount;

  const missedReport = useMemo(
    () => detectMissedTasks(profileTasks, bindingsByTopic, defaultDate),
    [profileTasks, bindingsByTopic, defaultDate],
  );

  // Never show phantom memory checks for uncompleted topics
  const dueChecks = useMemo(() => {
    const raw = getDueCheckpointsForToday(
      revisions.filter((r) => r.profileId === profile.id),
      selectedDate,
    );
    return raw.filter((r) => {
      const topic = canonicalTopics[r.canonicalTopicId];
      return topic && (topic.status === 'FIRST_PASS_DONE' || topic.status === 'MASTERED');
    });
  }, [revisions, profile.id, selectedDate, canonicalTopics]);

  const railAnchor = defaultDate < profile.startDate ? profile.startDate : defaultDate;
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(railAnchor, i)),
    [railAnchor],
  );

  const dayNumber = Math.max(1, diffDays(profile.startDate, selectedDate) + 1);
  const totalHorizon = profile.horizonDays ?? 62;
  const daysLeft = profile.targetDate ? Math.max(0, diffDays(selectedDate, profile.targetDate)) : null;

  const nextTask = dayTasks.find((tk) => tk.status !== 'COMPLETED') ?? dayTasks[0];

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importJsonText);
      const res = importExamFromDraft(parsed, defaultDate);
      setSystemMsg(res.message);
      if (res.ok) setImportJsonText('');
    } catch {
      setSystemMsg('That text is not valid JSON. Copy the exact JSON output and try again.');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]} edges={['top']}>
      {/* Compact Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => setShowPresets(true)}
          style={styles.presetBtn}
          accessibilityLabel="Switch exam or study mode"
        >
          <View style={[styles.logoTile, { backgroundColor: t.mode === 'DARK' ? '#181C20' : '#090B0C' }]}>
            <Svg viewBox="0 0 256 256" width={16} height={16}>
              <Path fill="#6E7781" d="M 48 56 A 20 20 0 0 1 68 36 H 188 A 20 20 0 0 1 208 56 V 80 A 12 12 0 0 1 196 92 H 100 A 16 16 0 0 0 84 108 V 118 H 164 A 12 12 0 0 1 176 130 V 142 A 12 12 0 0 1 164 154 H 84 V 164 A 16 16 0 0 0 100 180 H 196 A 12 12 0 0 1 208 192 V 216 A 20 20 0 0 1 188 236 H 68 A 20 20 0 0 1 48 216 Z" />
              <Path fill="#FFFFFF" d="M 48 48 A 20 20 0 0 1 68 28 H 188 A 20 20 0 0 1 208 48 V 72 A 12 12 0 0 1 196 84 H 100 A 16 16 0 0 0 84 100 V 110 H 164 A 12 12 0 0 1 176 122 V 134 A 12 12 0 0 1 164 146 H 84 V 156 A 16 16 0 0 0 100 172 H 196 A 12 12 0 0 1 208 184 V 208 A 20 20 0 0 1 188 228 H 68 A 20 20 0 0 1 48 208 Z" />
            </Svg>
          </View>
          <View style={styles.presetTextCol}>
            <View style={styles.presetTitleRow}>
              <Text style={[styles.presetTitle, { color: t.text1 }]} numberOfLines={1}>
                {profile.name}
              </Text>
              <ChevronDown color={t.muted} size={15} strokeWidth={1.6} />
            </View>
            <Text style={[styles.presetSub, { color: t.muted }]}>
              {profile.mode === 'OPEN_MASTERY'
                ? 'Open Mastery · No exam date'
                : profile.isMaintenanceMode
                ? '90m Maintenance Mode'
                : `${formatFriendlyDate(selectedDate)} · ${daysLeft ?? 0}d left`}
            </Text>
          </View>
        </Pressable>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              toggleTheme();
            }}
            accessibilityLabel="Switch light or dark theme"
            style={styles.iconBtn}
          >
            {t.mode === 'LIGHT' ? (
              <Moon color={t.text2} size={18} strokeWidth={1.6} />
            ) : (
              <Sun color={t.text2} size={18} strokeWidth={1.6} />
            )}
          </Pressable>
          <Pressable
            onPress={() => {
              setDraftStartDate(profile.startDate);
              setShowSystem(true);
            }}
            accessibilityLabel="Settings and backup"
            style={styles.iconBtn}
          >
            <SlidersHorizontal color={t.text2} size={18} strokeWidth={1.6} />
          </Pressable>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Minimal 7-Day Rail */}
        {profile.mode === 'EXAM_TARGET' ? (
          <View style={[styles.weekRow, { borderBottomColor: t.hairline }]}>
            {weekDates.map((d) => {
              const active = d === selectedDate;
              const slot = daySlots.find((s) => s.profileId === profile.id && s.date === d);
              const isSun = slot?.slotKind === 'SUNDAY_MOCK';
              const hasDone = profileTasks.some(
                (tk) => tk.scheduledDate === d && tk.status === 'COMPLETED',
              );
              return (
                <Pressable
                  key={d}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setSelectedDate(d);
                  }}
                  style={styles.dayPill}
                >
                  <Text style={[styles.dayDow, { color: active ? t.accent : t.muted }]}>
                    {getShortWeekday(d)}
                  </Text>
                  <View
                    style={[
                      styles.dayNumCircle,
                      active && { backgroundColor: t.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        { color: active ? t.btnFg : t.text1 },
                      ]}
                    >
                      {getDayOfMonth(d)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.dayDot,
                      {
                        backgroundColor: hasDone
                          ? t.accent
                          : isSun
                          ? t.warn
                          : 'transparent',
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* Single Focal Hero Instrument */}
        <StudioCard>
          <View style={styles.heroTop}>
            <View style={styles.heroMetricsCol}>
              <Text style={[TYPE.sectionLabel, { color: t.studioAccent }]}>
                {profile.mode === 'OPEN_MASTERY'
                  ? 'Daily Focus'
                  : `Day ${dayNumber} of ${totalHorizon}`}
              </Text>
              <View style={styles.heroTelemetryRow}>
                <Text style={[TYPE.heroTelemetry, { color: t.studioText }]}>
                  {formatDurationCompact(doneMinutes)}
                </Text>
                <Text style={[styles.heroGoalSlash, { color: t.studioSub }]}>
                  / {formatDurationCompact(goalMinutes)}
                </Text>
              </View>
              <Text style={[styles.heroActiveTask, { color: t.studioSub }]} numberOfLines={2}>
                {nextTask
                  ? `${nextTask.title} (${formatDurationCompact(nextTask.plannedMinutes)})`
                  : profile.mode === 'OPEN_MASTERY'
                  ? openQueue[0]?.title ?? 'Pick a subject to start'
                  : 'All blocks finished for today'}
              </Text>
            </View>
            <GoalRing doneMinutes={doneMinutes} goalMinutes={goalMinutes} />
          </View>

          <View style={styles.heroBtns}>
            <PressableScale
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                startSession({
                  taskId: nextTask?.id ?? null,
                  title: nextTask?.title ?? openQueue[0]?.title ?? 'Focused study session',
                  subject: nextTask?.sectionId
                    ? sectionById[nextTask.sectionId]?.shortName ?? 'Study'
                    : nextTask
                    ? 'Setup'
                    : 'Study',
                  sectionId: nextTask?.sectionId ?? openQueue[0]?.sectionId ?? null,
                  mode: nextTask?.kind === 'FULL_MOCK' ? 'EXAM_80M' : 'STUDY',
                });
              }}
              style={[styles.heroPrimaryBtn, { backgroundColor: t.btnBg }]}
            >
              <Text style={[styles.heroPrimaryText, { color: t.btnFg }]}>Start Studying</Text>
            </PressableScale>
            {profile.mode === 'EXAM_TARGET' ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  applyShortDay(selectedDate);
                }}
                hitSlop={8}
                style={styles.heroQuietBtn}
              >
                <Text style={[styles.heroQuietText, { color: t.studioSub }]}>Short day</Text>
              </Pressable>
            ) : null}
          </View>
        </StudioCard>

        {/* Missed Yesterday Recovery Strip (Borderless Hairline) */}
        {missedReport.missedTasks.length > 0 ? (
          <View style={[styles.inlineAlert, { borderColor: t.hairline }]}>
            <Text style={[styles.alertTitle, { color: t.warn }]}>
              {formatDurationCompact(missedReport.totalRemainingMinutes)} unfinished from earlier days
            </Text>
            <Text style={[TYPE.taskSub, { color: t.text2 }]}>
              {missedReport.canSafelyAbsorb
                ? 'Spread into +30m catch-up blocks or push unstarted days forward.'
                : 'Heavy backlog — pushing forward 1 day keeps Sunday mocks intact.'}
            </Text>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => absorbBacklog(defaultDate)}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.accent }]}>Add 30m/day (3d)</Text>
              </Pressable>
              <Pressable
                onPress={() => rippleBacklog(defaultDate)}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.text1 }]}>Push 1 day forward</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Quick Memory Check Strip (Only real completed topics) */}
        {dueChecks.length > 0 ? (
          <Pressable
            onPress={() => {
              setRecallRevealed(false);
              setActiveRecall(dueChecks[0]);
            }}
            style={[styles.recallRow, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.sectionLabel, { color: t.accent }]}>
                Memory Check · {dueChecks.length} due
              </Text>
              <Text style={[TYPE.taskTitle, { color: t.text1, marginTop: 2 }]}>
                {canonicalTopics[dueChecks[0].canonicalTopicId]?.title ?? 'Topic recall'}
              </Text>
            </View>
            <ChevronRight color={t.accent} size={18} strokeWidth={1.6} />
          </Pressable>
        ) : null}

        {/* Today's Borderless Hairline Checklist */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={[TYPE.sectionLabel, { color: t.muted }]}>
              {profile.mode === 'OPEN_MASTERY'
                ? 'Suggested Queue'
                : `Today's Plan · ${completedCount}/${dayTasks.length}`}
            </Text>
            <Pressable
              onPress={() => setShowAddTask(true)}
              style={styles.addBtn}
              hitSlop={10}
            >
              <Plus color={t.accent} size={15} strokeWidth={2} />
              <Text style={[styles.addBtnText, { color: t.accent }]}>Add</Text>
            </Pressable>
          </View>

          {profile.mode === 'OPEN_MASTERY' ? (
            <View>
              {openQueue.map((item, idx) => (
                <View
                  key={item.canonicalTopicId}
                  style={[
                    styles.taskRowWrap,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
                  ]}
                >
                  <View style={styles.taskRow}>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.taskTitle, { color: t.text1 }]}>{item.title}</Text>
                      <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 3 }]}>
                        {sectionById[item.sectionId]?.shortName ?? 'Subject'} · {item.reason}
                      </Text>
                    </View>
                    <Text style={[styles.taskMins, { color: t.muted }]}>{item.minutes}m</Text>
                    <Pressable
                      onPress={() =>
                        startSession({
                          title: item.title,
                          subject: sectionById[item.sectionId]?.shortName ?? 'Study',
                          sectionId: item.sectionId,
                        })
                      }
                      hitSlop={8}
                    >
                      <Text style={[styles.timeTrigger, { color: t.accent }]}>Time</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          ) : dayTasks.length === 0 ? (
            <View style={[styles.emptyBlock, { borderTopColor: t.hairline }]}>
              <Text style={[TYPE.taskTitle, { color: t.text1 }]}>All caught up for this day</Text>
              <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
                Tap another day above or add a quick study block.
              </Text>
            </View>
          ) : (
            <View>
              {dayTasks.map((tk, idx) => {
                const done = tk.status === 'COMPLETED';
                const expanded = expandedTaskId === tk.id;
                const subjectLabel = tk.sectionId
                  ? sectionById[tk.sectionId]?.shortName ?? 'Study'
                  : 'Setup';
                const subtitle = tk.detail ? `${subjectLabel} · ${tk.detail}` : subjectLabel;

                return (
                  <SwipeableTaskRow
                    key={tk.id}
                    showTopDivider={idx > 0}
                    isDone={done}
                    isLastPending={!done && pendingCount === 1}
                    onToggleComplete={() => toggleTaskComplete(tk.id)}
                    onDeferToTomorrow={() => deferTaskToTomorrow(tk.id)}
                  >
                    <View style={styles.taskRowWrap}>
                      <View style={styles.taskRow}>
                        <OmrBubble
                          checked={done}
                          isLastPending={!done && pendingCount === 1}
                          onToggle={() => toggleTaskComplete(tk.id)}
                          accessibilityLabel={`Mark ${tk.title} complete`}
                        />
                        <Pressable
                          onPress={() => setExpandedTaskId(expanded ? null : tk.id)}
                          style={styles.flex1}
                        >
                          <Text
                            style={[
                              TYPE.taskTitle,
                              { color: done ? t.muted : t.text1 },
                              done && styles.strike,
                            ]}
                          >
                            {tk.title}
                          </Text>
                          <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 2 }]}>
                            {subtitle}
                          </Text>
                        </Pressable>
                        <Text style={[styles.taskMins, { color: t.muted }]}>
                          {tk.plannedMinutes}m
                        </Text>
                        <Pressable
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                            startSession({
                              taskId: tk.id,
                              title: tk.title,
                              subject: subjectLabel,
                              sectionId: tk.sectionId ?? null,
                              mode: tk.kind === 'FULL_MOCK' ? 'EXAM_80M' : 'STUDY',
                            });
                          }}
                          hitSlop={8}
                        >
                          <Text style={[styles.timeTrigger, { color: t.accent }]}>Time</Text>
                        </Pressable>
                      </View>
                      {expanded && tk.resourceUrl ? (
                        <View style={styles.expandFooter}>
                          <Pressable
                            onPress={() => Linking.openURL(tk.resourceUrl!).catch(() => undefined)}
                            style={styles.linkRow}
                          >
                            <ExternalLink color={t.accent} size={13} strokeWidth={1.6} />
                            <Text style={[styles.linkText, { color: t.accent }]}>
                              {tk.resourceLabel ?? 'Open resource'}
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  </SwipeableTaskRow>
                );
              })}
            </View>
          )}
        </View>

        {/* Compact 1-Row Daily Vocab & Idioms Hairline Bar */}
        {profile.enabledModules.VOCAB_COUNTER ? (
          <View style={[styles.vocabBar, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
            <View style={styles.vocabHalf}>
              <View>
                <Text style={[styles.vocabLabel, { color: t.muted }]}>Words</Text>
                <Text style={[styles.vocabCount, { color: t.text1 }]}>{dailyVocab.words}/15</Text>
              </View>
              <View style={styles.vocabBtns}>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    stepDailyVocab(selectedDate, 'words', -1);
                  }}
                  style={[styles.vocabBtn, { backgroundColor: t.subtle }]}
                  hitSlop={6}
                >
                  <Text style={[styles.vocabBtnText, { color: t.text1 }]}>−</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    stepDailyVocab(selectedDate, 'words', 1);
                  }}
                  style={[styles.vocabBtn, { backgroundColor: t.subtle }]}
                  hitSlop={6}
                >
                  <Text style={[styles.vocabBtnText, { color: t.text1 }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.vocabDivider, { backgroundColor: t.hairline }]} />

            <View style={styles.vocabHalf}>
              <View>
                <Text style={[styles.vocabLabel, { color: t.muted }]}>Idioms</Text>
                <Text style={[styles.vocabCount, { color: t.text1 }]}>{dailyVocab.idioms}/5</Text>
              </View>
              <View style={styles.vocabBtns}>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    stepDailyVocab(selectedDate, 'idioms', -1);
                  }}
                  style={[styles.vocabBtn, { backgroundColor: t.subtle }]}
                  hitSlop={6}
                >
                  <Text style={[styles.vocabBtnText, { color: t.text1 }]}>−</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    stepDailyVocab(selectedDate, 'idioms', 1);
                  }}
                  style={[styles.vocabBtn, { backgroundColor: t.subtle }]}
                  hitSlop={6}
                >
                  <Text style={[styles.vocabBtnText, { color: t.text1 }]}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Preset Switcher Sheet */}
      <SheetModal
        visible={showPresets}
        title="Switch exam or study mode"
        onClose={() => setShowPresets(false)}
      >
        <Text style={[TYPE.taskSub, { color: t.text2 }]}>
          Topics you finish stay marked done automatically across every exam.
        </Text>
        {profiles.map((p) => {
          const readiness = computeCrossExamReadiness(p.id, bindings, canonicalTopics);
          const isActive = p.id === profile.id;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                setActiveProfile(p.id);
                setShowPresets(false);
              }}
              style={[
                styles.sheetRow,
                { backgroundColor: isActive ? t.accentSoft : t.subtle },
              ]}
            >
              <View style={styles.flex1}>
                <Text style={[TYPE.taskTitle, { color: t.text1 }]}>{p.name}</Text>
                <Text style={[TYPE.taskSub, { color: t.text2 }]}>
                  {p.mode === 'OPEN_MASTERY'
                    ? 'No exam date · learn at your own pace'
                    : `${p.horizonDays ?? 60}-day plan · ${readiness.readinessPct}% ready`}
                </Text>
              </View>
              <Text style={{ color: isActive ? t.accent : t.muted, fontFamily: FONTS.semibold, fontSize: 12 }}>
                {isActive ? 'Active' : `${readiness.readinessPct}%`}
              </Text>
            </Pressable>
          );
        })}
      </SheetModal>

      {/* Masked Memory Check Sheet */}
      <SheetModal
        visible={activeRecall !== null}
        title="Quick memory check"
        onClose={() => setActiveRecall(null)}
      >
        {activeRecall ? (
          <>
            <Text style={[TYPE.taskTitle, { color: t.text1 }]}>
              {canonicalTopics[activeRecall.canonicalTopicId]?.title}
            </Text>
            <Text style={[TYPE.taskSub, { color: t.text2 }]}>
              Recall the key points first, then tap below to verify.
            </Text>
            <Pressable
              onPress={() => setRecallRevealed(true)}
              style={[styles.revealBox, { backgroundColor: t.subtle }]}
            >
              {recallRevealed ? (
                <Text style={[TYPE.taskSub, { color: t.text1 }]}>
                  {(canonicalTopics[activeRecall.canonicalTopicId]?.subtopics ?? []).join('\n• ')}
                </Text>
              ) : (
                <Text style={[styles.revealPrompt, { color: t.muted }]}>Tap to reveal answer</Text>
              )}
            </Pressable>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => {
                  completeMemoryCheck(activeRecall.id, 'FRAGILE', selectedDate);
                  setActiveRecall(null);
                }}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.danger }]}>Forgot (+2d)</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  completeMemoryCheck(activeRecall.id, 'FUNCTIONAL', selectedDate);
                  setActiveRecall(null);
                }}
                style={[styles.softBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={[styles.softBtnText, { color: t.text1 }]}>Okay</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  completeMemoryCheck(activeRecall.id, 'SOLID', selectedDate);
                  setActiveRecall(null);
                }}
                style={[styles.softBtn, { backgroundColor: t.btnBg }]}
              >
                <Text style={[styles.softBtnText, { color: t.btnFg }]}>Remembered</Text>
              </Pressable>
            </View>
          </>
        ) : null}
      </SheetModal>

      {/* Add Quick Task Sheet */}
      <SheetModal
        visible={showAddTask}
        title="Add a study block"
        onClose={() => setShowAddTask(false)}
      >
        <TextInput
          placeholder="What do you want to study?"
          placeholderTextColor={t.muted}
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <TextInput
          placeholder="Minutes (e.g. 45)"
          placeholderTextColor={t.muted}
          keyboardType="number-pad"
          value={newTaskMins}
          onChangeText={setNewTaskMins}
          style={[styles.input, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <Pressable
          onPress={() => {
            addQuickTask(selectedDate, newTaskTitle, Number(newTaskMins) || 45, profileSections[0]?.id);
            setNewTaskTitle('');
            setShowAddTask(false);
          }}
          style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
        >
          <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>Add to today</Text>
        </Pressable>
      </SheetModal>

      {/* Settings, Plan Start Date, Backup & Custom Exam Sheet */}
      <SheetModal
        visible={showSystem}
        title="Plan settings & backup"
        onClose={() => {
          setSystemMsg(null);
          setShowSystem(false);
        }}
      >
        {systemMsg ? (
          <View style={[styles.msgBox, { backgroundColor: t.accentSoft }]}>
            <Text style={{ color: t.accent, fontFamily: FONTS.medium, fontSize: 13 }}>{systemMsg}</Text>
          </View>
        ) : null}

        {profile.mode === 'EXAM_TARGET' ? (
          <View style={[styles.rebaseBox, { borderColor: t.hairline }]}>
            <Text style={[TYPE.sectionLabel, { color: t.muted }]}>Plan Start Date</Text>
            <Text style={[TYPE.taskSub, { color: t.text2 }]}>
              Cleanly rebase all {profile.horizonDays ?? 62} days without losing mock or typing logs.
            </Text>
            <View style={styles.presetDateRow}>
              {(
                [
                  { label: '25 Dec', date: '2026-12-25' as StudyDate },
                  { label: 'Today', date: realToday },
                  { label: '1 Jan 27', date: '2027-01-01' as StudyDate },
                ] as const
              ).map((preset) => {
                const active = draftStartDate === preset.date;
                return (
                  <Pressable
                    key={preset.label}
                    onPress={() => setDraftStartDate(preset.date)}
                    style={[
                      styles.datePresetBtn,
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
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.stepperDateRow}>
              <Pressable
                onPress={() => setDraftStartDate((d) => addDays(d, -1))}
                style={[styles.dateStepBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={{ color: t.text1, fontFamily: FONTS.semibold }}>−1d</Text>
              </Pressable>
              <Text style={[styles.dateValue, { color: t.text1 }]}>
                {formatFriendlyDate(draftStartDate)}
              </Text>
              <Pressable
                onPress={() => setDraftStartDate((d) => addDays(d, 1))}
                style={[styles.dateStepBtn, { backgroundColor: t.subtle }]}
              >
                <Text style={{ color: t.text1, fontFamily: FONTS.semibold }}>+1d</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                rebaseStartDate(draftStartDate);
                setSelectedDate(draftStartDate);
                setSystemMsg(`Rebased plan to start ${formatFriendlyDate(draftStartDate)}.`);
              }}
              style={[styles.fullBtn, { backgroundColor: t.btnBg }]}
            >
              <Text style={{ color: t.btnFg, fontFamily: FONTS.semibold, fontSize: 14 }}>
                Rebase plan to {formatFriendlyDate(draftStartDate)}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={toggleMaintenanceMode}
          style={[styles.fullBtn, { backgroundColor: t.subtle }]}
        >
          <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 14 }}>
            {profile.isMaintenanceMode ? 'Turn off 90-min Maintenance Mode' : 'Turn on 90-min Maintenance Mode'}
          </Text>
        </Pressable>
        <Pressable
          onPress={async () => setSystemMsg((await scheduleDailyStudyReminders()).message)}
          style={[styles.fullBtn, { backgroundColor: t.subtle }]}
        >
          <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 14 }}>
            Set daily & weekend reminders
          </Text>
        </Pressable>
        <Pressable
          onPress={async () => setSystemMsg((await exportPortableBackupFile()).message)}
          style={[styles.fullBtn, { backgroundColor: t.subtle }]}
        >
          <Text style={{ color: t.text1, fontFamily: FONTS.semibold, fontSize: 14 }}>
            Save backup file
          </Text>
        </Pressable>
        <Pressable
          onPress={async () => setSystemMsg((await importPortableBackupFile()).message)}
          style={[styles.fullBtn, { backgroundColor: t.subtle }]}
        >
          <Text style={{ color: t.text1, fontFamily: FONTS.medium, fontSize: 14 }}>
            Restore from backup file
          </Text>
        </Pressable>
        <Text style={[TYPE.taskSub, { color: t.text2, marginTop: 6 }]}>
          Paste a custom exam JSON below to create a new study plan:
        </Text>
        <TextInput
          placeholder='{"name":"My Exam","horizonDays":60,"sections":[...]}'
          placeholderTextColor={t.muted}
          multiline
          value={importJsonText}
          onChangeText={setImportJsonText}
          style={[styles.input, styles.multiline, { backgroundColor: t.subtle, color: t.text1 }]}
        />
        <Pressable
          onPress={handleImportJson}
          style={[styles.fullBtn, { backgroundColor: t.subtle }]}
        >
          <Text style={{ color: t.accent, fontFamily: FONTS.semibold, fontSize: 14 }}>
            Import custom exam
          </Text>
        </Pressable>
      </SheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 8,
  },
  presetBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  logoTile: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  presetTextCol: { flex: 1 },
  presetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  presetTitle: { fontFamily: FONTS.semibold, fontSize: 15, flexShrink: 1 },
  presetSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  scroll: { paddingHorizontal: 20, paddingBottom: 32, gap: 20 },
  weekRow: {
    flexDirection: 'row',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayPill: { flex: 1, alignItems: 'center', gap: 5 },
  dayDow: { fontFamily: FONTS.medium, fontSize: 11 },
  dayNumCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: { fontFamily: FONTS.monoMedium, fontVariant: ['tabular-nums'], fontSize: 13 },
  dayDot: { width: 4, height: 4, borderRadius: 2 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  heroMetricsCol: { flex: 1, gap: 4 },
  heroTelemetryRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  heroGoalSlash: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 15 },
  heroActiveTask: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18, marginTop: 2 },
  heroBtns: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  heroPrimaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPrimaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  heroQuietBtn: { paddingHorizontal: 8, paddingVertical: 10 },
  heroQuietText: { fontFamily: FONTS.medium, fontSize: 13 },
  inlineAlert: {
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  alertTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  recallRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  section: { gap: 8 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { fontFamily: FONTS.semibold, fontSize: 13 },
  taskRowWrap: { paddingVertical: 13 },
  taskRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  taskMins: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 12, marginTop: 3 },
  timeTrigger: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 3, marginLeft: 4 },
  strike: { textDecorationLine: 'line-through' },
  expandFooter: { marginTop: 8, marginLeft: 38 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  linkText: { fontFamily: FONTS.medium, fontSize: 12 },
  emptyBlock: { paddingVertical: 18, borderTopWidth: StyleSheet.hairlineWidth },
  vocabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  vocabHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  vocabDivider: { width: StyleSheet.hairlineWidth, height: 28, marginHorizontal: 8 },
  vocabLabel: { fontFamily: FONTS.regular, fontSize: 12 },
  vocabCount: { fontFamily: FONTS.monoMedium, fontVariant: ['tabular-nums'], fontSize: 15, marginTop: 1 },
  vocabBtns: { flexDirection: 'row', gap: 6 },
  vocabBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  vocabBtnText: { fontFamily: FONTS.medium, fontSize: 16 },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 4 },
  softBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  softBtnText: { fontFamily: FONTS.medium, fontSize: 13 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12 },
  revealBox: { minHeight: 88, borderRadius: 14, padding: 16, justifyContent: 'center' },
  revealPrompt: { fontFamily: FONTS.medium, fontSize: 14, textAlign: 'center' },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONTS.regular, fontSize: 14 },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  fullBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  msgBox: { padding: 12, borderRadius: 12 },
  rebaseBox: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 16, gap: 10 },
  presetDateRow: { flexDirection: 'row', gap: 8 },
  datePresetBtn: { flex: 1, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  stepperDateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  dateStepBtn: { paddingHorizontal: 14, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  dateValue: { fontFamily: FONTS.monoMedium, fontVariant: ['tabular-nums'], fontSize: 14 },
});
