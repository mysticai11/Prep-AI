import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { OutlineButton, PrimaryButton, Segmented } from '../primitives';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../primitives/SimpleCalendarPicker';
import {
  buildPointStudyPlan,
  type PlanPointItem,
} from '../../core/studyPlanEngine';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type ActiveClassTestMode,
} from '../../core/onboarding/onboardingGuard';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { computeTopicProgress, parseStringList } from '../../core/trustAudit';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

const TIME_PER_POINT_OPTIONS = [10, 15, 20, 30, 45, 60] as const;
const DATE_PRESETS = [
  { label: 'Today', days: 0 },
  { label: '3d', days: 2 },
  { label: '7d', days: 6 },
  { label: '14d', days: 13 },
  { label: '20d', days: 19 },
  { label: '30d', days: 29 },
] as const;
const TEST_KIND_OPTIONS: ReadonlyArray<{ value: ActiveClassTestMode['kind']; label: string }> = [
  { value: 'CLASS_TEST', label: 'Class Test' },
  { value: 'SESSIONAL_1', label: 'Sessional 1' },
  { value: 'SESSIONAL_2', label: 'Sessional 2' },
  { value: 'PRE_SEM', label: 'Pre-Sem' },
];
const WEEKDAY_CHIPS = [
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
  { day: 0, label: 'S' },
] as const;

/**
 * 3-Step "Add study" planner:
 *  1 of 3  Which subjects?
 *  2 of 3  Which units? (open any unit to pick single points; done points excluded unless revision toggled)
 *  3 of 3  Finish by when? (presets + in-app calendar + weekdays + 10..60 min/point + load preview)
 */
export function MicroTargetSearchModal({
  visible,
  initialSubject = null,
  initialTopicId = null,
  initialTargetDateIso = null,
  initialPickedPoints = null,
  initialStep = null,
  initialPlanName = null,
  initialAsClassTest = false,
  onWriteOwn,
  onClose,
}: {
  visible: boolean;
  initialSubject?: string | null;
  initialTopicId?: string | null;
  initialTargetDateIso?: string | null;
  initialPickedPoints?: PlanPointItem[] | null;
  initialStep?: 1 | 2 | 3 | null;
  initialPlanName?: string | null;
  initialAsClassTest?: boolean;
  onWriteOwn?: () => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const createStudyPlan = useExamStore((s) => s.createStudyPlan);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);
  const startNursingClassTestMode = useExamStore((s) => s.startNursingClassTestMode);

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId],
  );
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(wsProfile);
  const nursingSemester = (wsProfile.nursingSemester ?? 3) as NursingSemesterNumber;
  const activeClassTestMode = isNursing ? wsProfile.activeClassTestMode ?? null : null;

  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedSubjects, setSelectedSubjects] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>({});
  const [pickedPointsMap, setPickedPointsMap] = useState<Record<string, PlanPointItem>>({});
  const [includeDoneAsRevision, setIncludeDoneAsRevision] = useState(false);

  const [planName, setPlanName] = useState('');
  const [startDateIso, setStartDateIso] = useState<string>(todayIso);
  const [showStartCalendar, setShowStartCalendar] = useState(false);
  const [targetDateIso, setTargetDateIso] = useState<string>(addDays(todayIso, 6));
  const [showCalendar, setShowCalendar] = useState(false);
  const [studyWeekdays, setStudyWeekdays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);
  const [minsPerPoint, setMinsPerPoint] = useState<number>(15);
  const [subjectOrder, setSubjectOrder] = useState<'MIX' | 'SEQUENTIAL'>('MIX');
  const [asClassTest, setAsClassTest] = useState<boolean>(initialAsClassTest);
  const [classTestKind, setClassTestKind] = useState<ActiveClassTestMode['kind']>('CLASS_TEST');
  const [customDaysDraft, setCustomDaysDraft] = useState<string>('7');

  const activeTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linked.has(ct.id) && ct.skipped !== 1)
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const subjectSummaries = useMemo(() => {
    const map = new Map<string, { subject: string; totalUnits: number; remainingUnits: number }>();
    for (const tp of activeTopics) {
      const entry = map.get(tp.subject) ?? {
        subject: tp.subject,
        totalUnits: 0,
        remainingUnits: 0,
      };
      entry.totalUnits += 1;
      if (!computeTopicProgress(tp).isStrictlyDone) entry.remainingUnits += 1;
      map.set(tp.subject, entry);
    }
    return Array.from(map.values());
  }, [activeTopics]);

  // Apply initialSubject / initialTopicId pre-selection when opened from Syllabus "Plan these"
  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setShowCalendar(false);
    setShowStartCalendar(false);
    setStartDateIso(todayIso);
    setIncludeDoneAsRevision(false);
    setTargetDateIso(
      initialTargetDateIso && initialTargetDateIso >= todayIso
        ? initialTargetDateIso
        : addDays(todayIso, 6),
    );
    setStudyWeekdays([1, 2, 3, 4, 5, 6, 0]);
    setMinsPerPoint(15);
    setAsClassTest(Boolean(initialAsClassTest));
    setClassTestKind('CLASS_TEST');
    setCustomDaysDraft('7');

    if (initialPickedPoints && initialPickedPoints.length > 0) {
      const map: Record<string, PlanPointItem> = {};
      const subjSet: Record<string, boolean> = {};
      const expSet: Record<string, boolean> = {};
      for (const item of initialPickedPoints) {
        map[`${item.topicId}::${item.point}`] = item;
        subjSet[item.subject] = true;
        expSet[item.topicId] = true;
      }
      setSelectedSubjects(subjSet);
      setExpandedUnitIds(expSet);
      setPickedPointsMap(map);
      setPlanName(initialPlanName ?? `Do First (${Object.keys(expSet).length} topics)`);
      setStep(initialStep ?? 3);
      return;
    }

    if (initialTopicId) {
      const tp = activeTopics.find((x) => x.id === initialTopicId);
      if (tp) {
        const allSubs = parseStringList(tp.subtopics_json);
        const doneSet = new Set(parseStringList(tp.subtopics_done_json));
        const rem = allSubs.filter((s) => !doneSet.has(s));
        const pts = rem.length > 0 ? rem : allSubs;
        const map: Record<string, PlanPointItem> = {};
        pts.forEach((pt) => {
          map[`${tp.id}::${pt}`] = {
            topicId: tp.id,
            subject: tp.subject,
            unitTitle: tp.title,
            point: pt,
          };
        });
        setSelectedSubjects({ [tp.subject]: true });
        setExpandedUnitIds({ [tp.id]: true });
        setPickedPointsMap(map);
        setPlanName(`${tp.subject} — ${tp.title.replace(/^Unit \d+\s*[—-]\s*/i, '').slice(0, 32)}`);
        setStep(2);
        return;
      }
    }

    if (initialSubject) {
      setSelectedSubjects({ [initialSubject]: true });
      setExpandedUnitIds({});
      setPickedPointsMap({});
      setPlanName(`${initialSubject} Plan`);
      setStep(2);
      return;
    }

    setSelectedSubjects({});
    setExpandedUnitIds({});
    setPickedPointsMap({});
    setPlanName('');
    setStep(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialSubject, initialTopicId, initialPickedPoints, initialStep, initialPlanName]);

  const chosenSubjectsList = useMemo(
    () => Object.keys(selectedSubjects).filter((k) => selectedSubjects[k]),
    [selectedSubjects],
  );

  const step2Units = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q.length > 0 ? q.split(/\s+/).filter(Boolean) : [];
    return activeTopics.filter((tp) => {
      if (chosenSubjectsList.length > 0 && !selectedSubjects[tp.subject]) return false;
      if (tokens.length === 0) return true;
      const hay = `${tp.subject} ${tp.title} ${parseStringList(tp.subtopics_json).join(' ')}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }, [activeTopics, chosenSubjectsList.length, selectedSubjects, query]);

  const selectedPointsList = useMemo(() => Object.values(pickedPointsMap), [pickedPointsMap]);

  const planPreview = useMemo(
    () =>
      buildPointStudyPlan({
        items: selectedPointsList,
        startDateIso,
        targetDateIso,
        startDayIndex: todayDayIndex,
        studyWeekdays,
        minsPerPoint,
        subjectOrder,
      }),
    [selectedPointsList, startDateIso, targetDateIso, todayDayIndex, studyWeekdays, minsPerPoint, subjectOrder],
  );

  const resetAndClose = () => {
    setStep(1);
    setPickedPointsMap({});
    setSelectedSubjects({});
    setQuery('');
    onClose();
  };

  const requestClose = () => {
    if (selectedPointsList.length > 0) {
      showKuonAlert(
        'Discard this plan?',
        `You have ${selectedPointsList.length} point${selectedPointsList.length === 1 ? '' : 's'} selected.`,
        [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: resetAndClose },
        ],
      );
      return;
    }
    resetAndClose();
  };

  const getEligiblePointsForUnit = (tp: (typeof activeTopics)[number]): string[] => {
    const allSubs = parseStringList(tp.subtopics_json);
    if (allSubs.length === 0) return [tp.title];
    if (includeDoneAsRevision) return allSubs;
    const doneSet = new Set(parseStringList(tp.subtopics_done_json));
    return allSubs.filter((p) => !doneSet.has(p));
  };

  const toggleUnitSelection = (tp: (typeof activeTopics)[number]) => {
    Haptics.selectionAsync().catch(() => undefined);
    const pts = getEligiblePointsForUnit(tp);
    if (pts.length === 0) return;
    setPickedPointsMap((prev) => {
      const next = { ...prev };
      const allIn = pts.every((p) => Boolean(next[`${tp.id}::${p}`]));
      if (allIn) {
        for (const p of pts) delete next[`${tp.id}::${p}`];
      } else {
        for (const p of pts) {
          next[`${tp.id}::${p}`] = {
            topicId: tp.id,
            subject: tp.subject,
            unitTitle: tp.title,
            point: p,
          };
        }
      }
      return next;
    });
  };

  const toggleSinglePoint = (tp: (typeof activeTopics)[number], pt: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    const key = `${tp.id}::${pt}`;
    setPickedPointsMap((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else {
        next[key] = {
          topicId: tp.id,
          subject: tp.subject,
          unitTitle: tp.title,
          point: pt,
        };
      }
      return next;
    });
  };

  const toggleSubjectAll = (sub: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    const units = step2Units.filter((u) => u.subject === sub);
    const allEligible = units.flatMap((u) =>
      getEligiblePointsForUnit(u).map((pt) => ({ u, pt })),
    );
    setPickedPointsMap((prev) => {
      const next = { ...prev };
      const allChecked =
        allEligible.length > 0 &&
        allEligible.every(({ u, pt }) => Boolean(next[`${u.id}::${pt}`]));
      if (allChecked) {
        for (const { u, pt } of allEligible) delete next[`${u.id}::${pt}`];
      } else {
        for (const { u, pt } of allEligible) {
          next[`${u.id}::${pt}`] = {
            topicId: u.id,
            subject: u.subject,
            unitTitle: u.title,
            point: pt,
          };
        }
      }
      return next;
    });
  };

  const toggleWeekday = (wd: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    setStudyWeekdays((prev) => {
      if (prev.includes(wd)) {
        if (prev.length === 1) return prev; // keep at least 1 study day
        return prev.filter((x) => x !== wd);
      }
      return [...prev, wd];
    });
  };

  const handleCreate = () => {
    if (selectedPointsList.length === 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const defaultName =
      chosenSubjectsList.length === 1
        ? `${chosenSubjectsList[0]} ${isNursing && asClassTest ? 'Class Test' : 'Plan'}`
        : `${chosenSubjectsList.length || 1} Subjects ${isNursing && asClassTest ? 'Class Test' : 'Plan'}`;
    const finalName = planName.trim() || defaultName;

    if (isNursing && asClassTest) {
      const uniqueTopicIds = Array.from(new Set(selectedPointsList.map((p) => p.topicId)));
      const estDailyMins = Math.max(
        60,
        Math.min(360, Math.round(planPreview.avgMinsPerDay || 120)),
      );
      const launch = (switchFromActive: boolean) => {
        const ms = createExamMilestone({
          title: finalName,
          kind: classTestKind,
          examDate: targetDateIso,
          unitTopicIds: uniqueTopicIds,
          dailyMins: estDailyMins,
          semester: nursingSemester,
        });
        startNursingClassTestMode({
          milestoneId: ms.id,
          title: ms.title,
          kind: ms.kind,
          testDate: ms.exam_date,
          topicIds: uniqueTopicIds,
          dailyMinutes: estDailyMins,
          switchFromActive,
        });
        resetAndClose();
      };

      if (activeClassTestMode) {
        showKuonAlert(
          'Another test is running',
          `"${activeClassTestMode.title}" is active. Switch to "${finalName}"?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Switch test', onPress: () => launch(true) },
          ],
        );
        return;
      }
      launch(false);
      return;
    }

    createStudyPlan({
      name: finalName,
      startDateIso,
      targetDateIso,
      studyWeekdays,
      minsPerPoint,
      points: selectedPointsList,
      subjectOrder,
    });
    // Single clean toast (handled inside createStudyPlan), no duplicate alert!
    resetAndClose();
  };

  const stepHeader =
    step === 1
      ? 'Which subjects?'
      : step === 2
        ? 'Which units?'
        : 'Finish by when?';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={requestClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <Pressable
            onPress={() => {
              if (step > 1) setStep((step - 1) as 1 | 2);
              else requestClose();
            }}
            accessibilityLabel={step > 1 ? 'Previous step' : 'Close Add study'}
            style={styles.iconHit}
          >
            {step > 1 ? (
              <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
            ) : (
              <X size={22} strokeWidth={2} color={t.fg} />
            )}
          </Pressable>
          <View style={styles.flex1}>
            <Text style={[TYPE.label, { color: t.actionText }]}>{step} OF 3</Text>
            <Text style={[styles.title, { color: t.fg }]}>{stepHeader}</Text>
          </View>
          {step > 1 ? (
            <Pressable
              onPress={requestClose}
              accessibilityLabel="Close Add study"
              style={styles.iconHit}
            >
              <X size={20} strokeWidth={2} color={t.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* STEP 1: Which subjects? */}
        {step === 1 ? (
          <ScrollView contentContainerStyle={styles.body}>
            {subjectSummaries.length > 0 ? (
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  const allSelected = subjectSummaries.every((s) => Boolean(selectedSubjects[s.subject]));
                  if (allSelected) {
                    setSelectedSubjects({});
                  } else {
                    const next: Record<string, boolean> = {};
                    for (const s of subjectSummaries) next[s.subject] = true;
                    setSelectedSubjects(next);
                  }
                }}
                accessibilityRole="button"
                style={{
                  alignSelf: 'flex-start',
                  paddingVertical: 10,
                  marginBottom: 4,
                  minHeight: GRID.touchMin,
                  justifyContent: 'center',
                }}
              >
                <Text style={[TYPE.label, { color: t.actionText }]}>
                  {subjectSummaries.every((s) => Boolean(selectedSubjects[s.subject]))
                    ? 'CLEAR ALL'
                    : 'SELECT ALL'}
                </Text>
              </Pressable>
            ) : null}
            {subjectSummaries.map((s) => {
              const on = Boolean(selectedSubjects[s.subject]);
              return (
                <Pressable
                  key={s.subject}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setSelectedSubjects((prev) => ({ ...prev, [s.subject]: !prev[s.subject] }));
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={[styles.checkRow, { borderBottomColor: t.hairline }]}
                >
                  <View
                    style={[
                      styles.checkBox,
                      {
                        borderColor: on ? t.actionFill : t.controlOutline,
                        backgroundColor: on ? t.actionFill : 'transparent',
                      },
                    ]}
                  >
                    {on ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.rowTitle, { color: t.fg }]}>{s.subject}</Text>
                    <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                      {s.remainingUnits} unit{s.remainingUnits === 1 ? '' : 's'} left
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {onWriteOwn ? (
              <View style={{ paddingTop: 16 }}>
                <OutlineButton
                  label="Write my own task"
                  onPress={() => {
                    resetAndClose();
                    onWriteOwn();
                  }}
                />
              </View>
            ) : null}
          </ScrollView>
        ) : null}

        {/* STEP 2: Which units & points? */}
        {step === 2 ? (
          <View style={styles.flex1}>
            <View style={[styles.searchBar, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
              <Search size={16} strokeWidth={2} color={t.inkMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search units or points..."
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Search units or points"
                returnKeyType="search"
                style={[styles.searchInput, { color: t.fg }]}
              />
              {query.length > 0 ? (
                <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search" hitSlop={8}>
                  <X size={16} strokeWidth={2} color={t.inkMuted} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              onPress={() => setIncludeDoneAsRevision((v) => !v)}
              style={[styles.revToggleRow, { borderBottomColor: t.hairline }]}
            >
              <View
                style={[
                  styles.smallCheck,
                  {
                    borderColor: includeDoneAsRevision ? t.actionFill : t.controlOutline,
                    backgroundColor: includeDoneAsRevision ? t.actionFill : 'transparent',
                  },
                ]}
              >
                {includeDoneAsRevision ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
              </View>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Include done points as revision
              </Text>
            </Pressable>

            <ScrollView contentContainerStyle={styles.body}>
              {step2Units.length === 0 ? (
                <View style={styles.emptyWrap}>
                  <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                    No units match "{query}".
                  </Text>
                  <OutlineButton
                    label="Clear search"
                    height={44}
                    onPress={() => setQuery('')}
                  />
                </View>
              ) : (
                Array.from(new Set(step2Units.map((u) => u.subject))).map((sub) => {
                  const units = step2Units.filter((u) => u.subject === sub);
                  return (
                    <View key={sub}>
                      <View style={[styles.subGroupHead, { backgroundColor: t.plane, borderBottomColor: t.hairline }]}>
                        <Text style={[TYPE.label, { color: t.actionText, flex: 1 }]}>
                          {sub.toUpperCase()}
                        </Text>
                        <Pressable onPress={() => toggleSubjectAll(sub)} hitSlop={8}>
                          <Text style={[TYPE.label, { color: t.fg }]}>ALL</Text>
                        </Pressable>
                      </View>
                      {units.map((tp) => {
                        const allSubs = parseStringList(tp.subtopics_json);
                        const doneSet = new Set(parseStringList(tp.subtopics_done_json));
                        const eligible = getEligiblePointsForUnit(tp);
                        const pickedCount = eligible.filter((p) =>
                          Boolean(pickedPointsMap[`${tp.id}::${p}`]),
                        ).length;
                        const allPicked = eligible.length > 0 && pickedCount === eligible.length;
                        const expanded = Boolean(expandedUnitIds[tp.id]);

                        return (
                          <View key={tp.id} style={[styles.unitWrap, { borderBottomColor: t.hairline }]}>
                            <View style={styles.unitRow}>
                              <Pressable
                                onPress={() => toggleUnitSelection(tp)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: allPicked }}
                                style={styles.unitCheckHit}
                              >
                                <View
                                  style={[
                                    styles.checkBox,
                                    {
                                      borderColor:
                                        pickedCount > 0 ? t.actionFill : t.controlOutline,
                                      backgroundColor: allPicked
                                        ? t.actionFill
                                        : pickedCount > 0
                                          ? t.plane
                                          : 'transparent',
                                    },
                                  ]}
                                >
                                  {allPicked ? (
                                    <Check size={14} strokeWidth={2.8} color={t.onFill} />
                                  ) : pickedCount > 0 ? (
                                    <View style={[styles.partialDot, { backgroundColor: t.actionFill }]} />
                                  ) : null}
                                </View>
                              </Pressable>

                              <Pressable
                                onPress={() =>
                                  setExpandedUnitIds((prev) => ({
                                    ...prev,
                                    [tp.id]: !prev[tp.id],
                                  }))
                                }
                                style={styles.unitBodyHit}
                              >
                                <View style={styles.flex1}>
                                  <Text style={[styles.rowTitle, { color: t.fg }]}>
                                    {tp.title}
                                  </Text>
                                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                                    {eligible.length} point{eligible.length === 1 ? '' : 's'}
                                    {pickedCount > 0 ? ` · ${pickedCount} picked` : ''}
                                  </Text>
                                </View>
                                {allSubs.length > 0 ? (
                                  expanded ? (
                                    <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
                                  ) : (
                                    <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
                                  )
                                ) : null}
                              </Pressable>
                            </View>

                            {expanded && allSubs.length > 0 ? (
                              <View style={styles.pointsWrap}>
                                {allSubs.map((pt, idx) => {
                                  const isDone = doneSet.has(pt);
                                  const disabled = isDone && !includeDoneAsRevision;
                                  const on = Boolean(pickedPointsMap[`${tp.id}::${pt}`]);
                                  return (
                                    <Pressable
                                      key={`${tp.id}_${idx}`}
                                      disabled={disabled}
                                      onPress={() => toggleSinglePoint(tp, pt)}
                                      style={[styles.pointRow, { opacity: disabled ? 0.5 : 1 }]}
                                    >
                                      <View
                                        style={[
                                          styles.smallCheck,
                                          {
                                            borderColor: on ? t.actionFill : t.controlOutline,
                                            backgroundColor: on ? t.actionFill : 'transparent',
                                          },
                                        ]}
                                      >
                                        {on ? (
                                          <Check size={11} strokeWidth={2.8} color={t.onFill} />
                                        ) : null}
                                      </View>
                                      <Text
                                        style={[
                                          styles.pointText,
                                          {
                                            color: isDone ? t.inkMuted : t.fg,
                                            textDecorationLine: isDone ? 'line-through' : 'none',
                                          },
                                        ]}
                                      >
                                        {pt}
                                        {isDone ? ' (done)' : ''}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        ) : null}

        {/* STEP 3: Finish by when? */}
        {step === 3 ? (
          <ScrollView contentContainerStyle={styles.step3Body} keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>PLAN NAME</Text>
              <TextInput
                value={planName}
                onChangeText={setPlanName}
                placeholder="e.g. Pharma before sessional"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Plan name"
                returnKeyType="done"
                style={[
                  styles.input,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                START DATE · {formatFriendlyDate(startDateIso)}
              </Text>
              <View style={styles.chipRow}>
                {[
                  { label: 'Today', iso: todayIso },
                  { label: 'Tomorrow', iso: addDays(todayIso, 1) },
                ].map((p) => {
                  const active = !showStartCalendar && startDateIso === p.iso;
                  return (
                    <Pressable
                      key={p.label}
                      onPress={() => {
                        setShowStartCalendar(false);
                        setStartDateIso(p.iso);
                        if (targetDateIso < p.iso) setTargetDateIso(p.iso);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowStartCalendar((v) => !v)}
                  accessibilityRole="button"
                  style={[
                    styles.chip,
                    {
                      borderColor: showStartCalendar ? t.actionFill : t.controlOutline,
                      backgroundColor: showStartCalendar ? t.plane : t.bg,
                    },
                  ]}
                >
                  <Text style={[TYPE.label, { color: t.actionText }]}>
                    {showStartCalendar ? 'Close' : 'Pick date'}
                  </Text>
                </Pressable>
              </View>
              {showStartCalendar ? (
                <SimpleCalendarPicker
                  selectedDate={startDateIso}
                  minDate={addDays(todayIso, -180)}
                  onSelectDate={(iso) => {
                    setStartDateIso(iso);
                    if (targetDateIso < iso) setTargetDateIso(iso);
                    setShowStartCalendar(false);
                  }}
                />
              ) : null}
            </View>

            {isNursing ? (
              <View style={styles.field}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setAsClassTest((v) => !v);
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: asClassTest }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingHorizontal: 12,
                    paddingVertical: 12,
                    minHeight: 50,
                    borderWidth: GRID.ruleThick,
                    borderColor: asClassTest ? t.nowFill : t.controlOutline,
                    backgroundColor: asClassTest ? t.plane : t.bg,
                    borderRadius: RADIUS.control,
                  }}
                >
                  <View
                    style={{
                      width: 18,
                      height: 18,
                      borderWidth: GRID.ruleThick,
                      borderRadius: RADIUS.control,
                      borderColor: asClassTest ? t.nowFill : t.controlOutline,
                      backgroundColor: asClassTest ? t.nowFill : t.bg,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {asClassTest ? <Check size={12} strokeWidth={3} color={t.onFill} /> : null}
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[TYPE.body, { color: t.fg, fontSize: 15 }]}>
                      Start as Class Test (pause main plan)
                    </Text>
                    <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                      Keeps Today separate until the test finishes
                    </Text>
                  </View>
                </Pressable>
                {asClassTest ? (
                  <View style={[styles.chipRow, { marginTop: 8 }]}>
                    {TEST_KIND_OPTIONS.map((opt) => {
                      const active = classTestKind === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          onPress={() => setClassTestKind(opt.value)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.chip,
                            {
                              borderColor: active ? t.nowFill : t.controlOutline,
                              backgroundColor: active ? t.nowFill : t.bg,
                            },
                          ]}
                        >
                          <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>TARGET DATE</Text>
              <View style={styles.chipRow}>
                {DATE_PRESETS.map((p) => {
                  const iso = addDays(startDateIso as StudyDate, p.days);
                  const active = !showCalendar && targetDateIso === iso;
                  return (
                    <Pressable
                      key={p.label}
                      onPress={() => {
                        setShowCalendar(false);
                        setTargetDateIso(iso);
                        setCustomDaysDraft(String(p.days + 1));
                      }}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowCalendar((v) => !v)}
                  style={[
                    styles.chip,
                    {
                      borderColor: showCalendar ? t.actionFill : t.controlOutline,
                      backgroundColor: showCalendar ? t.actionFill : t.bg,
                      flexDirection: 'row',
                      gap: 5,
                    },
                  ]}
                >
                  <Calendar size={13} strokeWidth={2} color={showCalendar ? t.onFill : t.fg} />
                  <Text style={[TYPE.label, { color: showCalendar ? t.onFill : t.fg }]}>
                    Pick a date
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>CUSTOM DAYS</Text>
                <TextInput
                  value={customDaysDraft}
                  onChangeText={(raw) => {
                    const digits = raw.replace(/[^0-9]/g, '');
                    setCustomDaysDraft(digits);
                    const n = Number(digits);
                    if (Number.isFinite(n) && n >= 1) {
                      const clamped = Math.max(1, Math.min(365, Math.floor(n)));
                      setTargetDateIso(addDays(startDateIso as StudyDate, clamped - 1));
                      setShowCalendar(false);
                    }
                  }}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  placeholder="20"
                  placeholderTextColor={t.inkMuted}
                  accessibilityLabel="Custom plan days"
                  style={{
                    minWidth: 72,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderWidth: GRID.ruleThick,
                    borderColor: t.controlOutline,
                    borderRadius: RADIUS.control,
                    color: t.fg,
                    backgroundColor: t.plane,
                    fontFamily: FONTS.bold,
                    fontSize: 15,
                    textAlign: 'center',
                  }}
                />
                <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
                  Ends {formatFriendlyDate(targetDateIso)}
                </Text>
              </View>
              {showCalendar ? (
                <SimpleCalendarPicker
                  selectedDate={targetDateIso}
                  minDate={todayIso}
                  onSelectDate={(iso) => {
                    setTargetDateIso(iso);
                    const span = Math.max(1, diffDays(startDateIso as StudyDate, iso as StudyDate) + 1);
                    setCustomDaysDraft(String(span));
                    setShowCalendar(false);
                  }}
                />
              ) : null}
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>STUDY DAYS</Text>
              <View style={styles.weekdayRow}>
                {WEEKDAY_CHIPS.map((w) => {
                  const active = studyWeekdays.includes(w.day);
                  return (
                    <Pressable
                      key={`${w.day}_${w.label}`}
                      onPress={() => toggleWeekday(w.day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.weekdayBtn,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {w.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>TIME PER POINT</Text>
              <View style={styles.chipRow}>
                {TIME_PER_POINT_OPTIONS.map((m) => {
                  const active = minsPerPoint === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMinsPerPoint(m)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>{m}m</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {new Set(selectedPointsList.map((p) => p.subject)).size > 1 ? (
              <View style={styles.field}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>SUBJECT ORDER</Text>
                <Segmented
                  options={[
                    { value: 'MIX', label: 'Mix subjects' },
                    { value: 'SEQUENTIAL', label: 'One at a time' },
                  ]}
                  value={subjectOrder}
                  onChange={setSubjectOrder}
                />
              </View>
            ) : null}

            {/* Live daily load summary */}
            <View
              style={[
                styles.summaryBox,
                {
                  backgroundColor: t.plane,
                  borderColor: planPreview.overTwoHours ? t.nowFill : t.hairline,
                },
              ]}
            >
              <Text style={[styles.summaryMain, { color: t.fg }]}>
                About {planPreview.avgPointsPerDay} point{planPreview.avgPointsPerDay === 1 ? '' : 's'} a day, {planPreview.avgMinsPerDay} min
              </Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
                {planPreview.totalPoints} points across {planPreview.activeDaysUsed} study day{planPreview.activeDaysUsed === 1 ? '' : 's'}
                {planPreview.finishesEarlyDateIso
                  ? ` · Finishes early, ${formatFriendlyDate(planPreview.finishesEarlyDateIso)}`
                  : ''}
              </Text>
              {planPreview.overTwoHours && planPreview.suggestedTargetDateIso ? (
                <View style={styles.overLoadBox}>
                  <Text style={[TYPE.meta, { color: t.nowText }]}>
                    That is over 2 hours a day. You can still create it, or finish later:
                  </Text>
                  <OutlineButton
                    label={`Use ${formatFriendlyDate(planPreview.suggestedTargetDateIso)} instead`}
                    height={40}
                    onPress={() => setTargetDateIso(planPreview.suggestedTargetDateIso!)}
                  />
                </View>
              ) : null}
            </View>
          </ScrollView>
        ) : null}

        {/* Sticky Footer CTA */}
        <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
          {step === 1 ? (
            <PrimaryButton
              label={
                chosenSubjectsList.length === 0
                  ? 'Pick at least 1 subject'
                  : `Next (${chosenSubjectsList.length} subject${chosenSubjectsList.length === 1 ? '' : 's'})`
              }
              disabled={chosenSubjectsList.length === 0}
              icon={<ArrowRight size={17} strokeWidth={2.2} color={t.onFill} />}
              onPress={() => {
                if (chosenSubjectsList.length === 0) return;
                setStep(2);
              }}
            />
          ) : step === 2 ? (
            <PrimaryButton
              label={
                selectedPointsList.length === 0
                  ? 'Pick at least 1 unit or point'
                  : `Next (${selectedPointsList.length} point${selectedPointsList.length === 1 ? '' : 's'})`
              }
              disabled={selectedPointsList.length === 0}
              onPress={() => {
                if (selectedPointsList.length === 0) return;
                if (!planName.trim()) {
                  const shortDate = formatFriendlyDate(targetDateIso).replace(/^[A-Za-z]+,\s*/, '');
                  const subList = chosenSubjectsList.length > 0
                    ? chosenSubjectsList
                    : Array.from(new Set(selectedPointsList.map((p) => p.subject)));
                  const subLabel =
                    subList.length === 1
                      ? subList[0]
                      : subList.length === 2
                        ? `${subList[0]} + ${subList[1]}`
                        : `${subList[0]} + ${subList.length - 1} more`;
                  setPlanName(`${subLabel} · by ${shortDate}`);
                }
                setStep(3);
              }}
            />
          ) : (
            <PrimaryButton
              label={isNursing && asClassTest ? 'Start Class Test Mode' : 'Create plan'}
              onPress={handleCreate}
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  iconHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 21,
    lineHeight: 26,
  },
  body: { paddingBottom: 28 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 16,
    minHeight: 56,
    borderBottomWidth: GRID.ruleHair,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  partialDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  smallCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  rowTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    lineHeight: 22,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 48,
    borderBottomWidth: GRID.ruleHair,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
    paddingVertical: 10,
  },
  revToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 44,
    borderBottomWidth: GRID.ruleHair,
  },
  emptyWrap: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  subGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  unitWrap: { borderBottomWidth: GRID.ruleHair },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: GRID.outerMargin,
  },
  unitCheckHit: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBodyHit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    minHeight: GRID.touchMin,
  },
  pointsWrap: {
    paddingLeft: 48,
    paddingRight: GRID.outerMargin,
    paddingBottom: 12,
    gap: 4,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  pointText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14.5,
    lineHeight: 20,
  },
  step3Body: {
    padding: GRID.outerMargin,
    gap: 18,
    paddingBottom: 28,
  },
  field: { gap: 8 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 48,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 6,
  },
  weekdayBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBox: {
    borderWidth: GRID.ruleThick,
    padding: 14,
  },
  summaryMain: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    lineHeight: 23,
  },
  overLoadBox: {
    marginTop: 10,
    gap: 8,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: GRID.ruleHair,
  },
});
