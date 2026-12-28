import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Check,
  Lock,
  Upload,
  X,
} from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  ProgressSegments,
  SectionRule,
  Segmented,
  type SegmentState,
} from '../primitives';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../primitives/SimpleCalendarPicker';
import {
  allSubjectsPaused,
  WeeklyTimetableGrid,
  type WeeklyTimetableValue,
} from '../plan/WeeklyTimetableGrid';
import {
  buildCalmWeekdayPreset,
  computeHybridExamWeights,
  DEFAULT_EXAM_ORDER,
  DEFAULT_MATHS_HERO_WEEKDAYS,
  MATHS_HERO_TOTAL_CLASSES,
} from '../../core/onboarding/hybridPriority';
import { compileHybridTriExamPlan } from '../../core/onboarding/intelligentSpreader';
import {
  parseWorkspaceProfile,
  type TriExamEnabledModules,
  type TriExamId,
} from '../../core/onboarding/onboardingGuard';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import {
  TRI_EXAM_BLUEPRINTS,
  TRI_EXAM_SUBJECTS,
  TRI_EXAM_TOPICS,
  type TriExamSubject,
} from '../../seeds/triExam/triExamSeed';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

const EXAM_LIST: readonly TriExamId[] = ['jkbank_ba', 'jkssb_ja', 'jkpsi'];
const DAILY_MINS_CHIPS = [120, 180, 240, 360, 480] as const;
const HORIZON_CHIPS = [7, 14, 20, 30, 60, 90] as const;
const DAYS_PER_WEEK_OPTIONS: ReadonlyArray<{ value: '5' | '6' | '7'; label: string }> = [
  { value: '5', label: '5D / WK' },
  { value: '6', label: '6D / WK' },
  { value: '7', label: '7D / WK' },
];
const SCOPE_OPTIONS: ReadonlyArray<{ value: 'FULL' | 'SLICE'; label: string }> = [
  { value: 'FULL', label: 'All topics' },
  { value: 'SLICE', label: 'Pick topics first' },
];
const WEEKDAY_CHIPS: ReadonlyArray<{ dow: number; label: string }> = [
  { dow: 1, label: 'M' },
  { dow: 2, label: 'T' },
  { dow: 3, label: 'W' },
  { dow: 4, label: 'T' },
  { dow: 5, label: 'F' },
  { dow: 6, label: 'S' },
  { dow: 0, label: 'S' },
];

export function SetupWizardModal({
  visible,
  canDismiss = true,
  onClose,
}: {
  visible: boolean;
  canDismiss?: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activateTriExamHybridWorkspace = useExamStore(
    (s) => s.activateTriExamHybridWorkspace,
  );
  const activateNursingWorkspace = useExamStore((s) => s.activateNursingWorkspace);
  const openSettings = useModalHostStore((s) => s.openSettings);

  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedExams, setSelectedExams] = useState<TriExamId[]>([
    'jkbank_ba',
    'jkssb_ja',
    'jkpsi',
  ]);
  const [examDates, setExamDates] = useState<Record<string, string | null>>({
    jkbank_ba: null,
    jkssb_ja: null,
    jkpsi: null,
  });
  const [manualExamOrder, setManualExamOrder] = useState<TriExamId[]>([
    ...DEFAULT_EXAM_ORDER,
  ]);
  const [openCalendarFor, setOpenCalendarFor] = useState<TriExamId | null>(null);

  const [mathsHeroEnabled, setMathsHeroEnabled] = useState(true);
  const [mathsHeroWeekdays, setMathsHeroWeekdays] = useState<number[]>([
    ...DEFAULT_MATHS_HERO_WEEKDAYS,
  ]);
  const [mathsHeroStartClass, setMathsHeroStartClass] = useState(1);

  const [enabledModules, setEnabledModules] = useState<TriExamEnabledModules>({
    typingLab: true,
    petPstChecklist: true,
    pyqMocks: true,
    speedDrills: true,
  });

  const [scopeMode, setScopeMode] = useState<'FULL' | 'SLICE'>('FULL');
  const [sliceSubject, setSliceSubject] = useState<TriExamSubject>('Quant & Maths');
  const [selectedSliceIds, setSelectedSliceIds] = useState<string[]>([]);

  const [dailyMinutes, setDailyMinutes] = useState(240);
  const [studyDaysPerWeek, setStudyDaysPerWeek] = useState<5 | 6 | 7>(6);
  const [totalDays, setTotalDays] = useState(90);
  const [customDaysDraft, setCustomDaysDraft] = useState('90');
  const [startDateIso, setStartDateIso] = useState<string>(todayIso);
  const [showStartCal, setShowStartCal] = useState(false);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklyTimetableValue>(() => ({
    weeklyStudyMode: 'WEEKLY_TIMETABLE',
    subjectWeekdays: buildCalmWeekdayPreset(
      ['Maths Hero', ...TRI_EXAM_SUBJECTS],
      true,
      DEFAULT_MATHS_HERO_WEEKDAYS,
      0,
    ),
    sequentialSubjectOrder: [...TRI_EXAM_SUBJECTS],
    revisionWeekday: 0,
    enableDailyRecap: true,
  }));

  const existingHybridWs = useMemo(
    () => workspaces.find((w) => w.id === 'tri_exam_hybrid') ?? null,
    [workspaces],
  );
  const isEditingExisting = Boolean(existingHybridWs);

  // Pre-populate saved locked profile when opened from Settings -> Edit My Exam Profile
  useEffect(() => {
    if (!visible) return;
    setStep(1);
    setOpenCalendarFor(null);
    if (existingHybridWs) {
      const p = parseWorkspaceProfile(
        existingHybridWs.profile_json,
        existingHybridWs.typing_benchmark_wpm,
      );
      if (p.lockedExamIds && p.lockedExamIds.length > 0) {
        setSelectedExams(p.lockedExamIds);
      }
      if (p.examDates) {
        setExamDates({
          jkbank_ba: p.examDates.jkbank_ba ?? null,
          jkssb_ja: p.examDates.jkssb_ja ?? null,
          jkpsi: p.examDates.jkpsi ?? null,
        });
      }
      if (p.manualExamOrder && p.manualExamOrder.length > 0) {
        setManualExamOrder(p.manualExamOrder);
      }
      setMathsHeroEnabled(p.mathsHeroEnabled ?? true);
      setMathsHeroWeekdays(
        p.mathsHeroWeekdays && p.mathsHeroWeekdays.length > 0
          ? p.mathsHeroWeekdays
          : [...DEFAULT_MATHS_HERO_WEEKDAYS],
      );
      setMathsHeroStartClass(p.mathsHeroStartClass ?? 1);
      setEnabledModules(
        p.enabledModules ?? {
          typingLab: p.enableTyping,
          petPstChecklist: Boolean(p.lockedExamIds?.includes('jkpsi')),
          pyqMocks: p.enableMocks,
          speedDrills: p.enableSpeedDrills,
        },
      );
      setDailyMinutes(p.dailyMinutes);
      setStudyDaysPerWeek(p.studyDaysPerWeek);
      setTotalDays(p.totalPlannedDays);
      setCustomDaysDraft(String(p.totalPlannedDays));
      setStartDateIso(
        existingHybridWs.start_date && /^\d{4}-\d{2}-\d{2}$/.test(existingHybridWs.start_date)
          ? existingHybridWs.start_date
          : todayIso,
      );
      const mhOn = p.mathsHeroEnabled ?? true;
      const mhDays =
        p.mathsHeroWeekdays && p.mathsHeroWeekdays.length > 0
          ? p.mathsHeroWeekdays
          : [...DEFAULT_MATHS_HERO_WEEKDAYS];
      const baseSubs = mhOn ? ['Maths Hero', ...TRI_EXAM_SUBJECTS] : [...TRI_EXAM_SUBJECTS];
      const revDay = p.revisionWeekday ?? 0;
      setWeeklySchedule({
        weeklyStudyMode: p.weeklyStudyMode ?? 'WEEKLY_TIMETABLE',
        subjectWeekdays:
          p.subjectWeekdays ??
          buildCalmWeekdayPreset(baseSubs, mhOn, mhDays, revDay),
        sequentialSubjectOrder:
          p.sequentialSubjectOrder && p.sequentialSubjectOrder.length > 0
            ? p.sequentialSubjectOrder
            : [...TRI_EXAM_SUBJECTS],
        revisionWeekday: revDay,
        enableDailyRecap: p.enableDailyRecap ?? true,
      });
      setShowStartCal(false);
    }
  }, [visible, existingHybridWs]);

  const toggleExam = (id: TriExamId) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedExams((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        if (prev.length === 1) {
          showKuonAlert('Pick at least one exam', 'Keep at least one exam selected for your plan.');
          return prev;
        }
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
    // Sync sensible conditional module defaults when toggling exams
    setEnabledModules((m) => ({
      ...m,
      typingLab: id === 'jkssb_ja' ? !selectedExams.includes('jkssb_ja') : m.typingLab,
      petPstChecklist: id === 'jkpsi' ? !selectedExams.includes('jkpsi') : m.petPstChecklist,
    }));
  };

  const setExamDateValue = (id: TriExamId, iso: string | null) => {
    Haptics.selectionAsync().catch(() => undefined);
    setExamDates((prev) => ({ ...prev, [id]: iso }));
    if (iso !== null) setOpenCalendarFor(null);
  };

  const cycleManualPriority = () => {
    Haptics.selectionAsync().catch(() => undefined);
    setManualExamOrder((prev) => {
      const active = selectedExams.slice();
      const rest = prev.filter((id) => !active.includes(id));
      const curOrdered = prev.filter((id) => active.includes(id));
      if (curOrdered.length < 2) return prev;
      const rotated = [...curOrdered.slice(1), curOrdered[0]];
      return [...rotated, ...rest];
    });
  };

  const toggleWeekday = (dow: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    setMathsHeroWeekdays((prev) => {
      if (prev.includes(dow)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== dow);
      }
      return [...prev, dow];
    });
  };

  const weights = useMemo(
    () =>
      computeHybridExamWeights({
        lockedExamIds: selectedExams,
        examDates,
        manualExamOrder,
        todayIso,
      }),
    [selectedExams, examDates, manualExamOrder, todayIso],
  );

  const matchingTopics = useMemo(() => {
    const examSet = new Set(selectedExams);
    return TRI_EXAM_TOPICS.filter((tp) => tp.exams.some((e) => examSet.has(e)));
  }, [selectedExams]);

  const activeSubjects = useMemo(
    () =>
      TRI_EXAM_SUBJECTS.filter((sub) =>
        matchingTopics.some((tp) => tp.subject === sub),
      ),
    [matchingTopics],
  );

  const effectiveSliceSubject = activeSubjects.includes(sliceSubject)
    ? sliceSubject
    : activeSubjects[0] ?? 'Quant & Maths';

  const subjectSliceTopics = useMemo(
    () => matchingTopics.filter((tp) => tp.subject === effectiveSliceSubject),
    [matchingTopics, effectiveSliceSubject],
  );

  const toggleSliceTopic = (id: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedSliceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllTier1 = () => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedSliceIds(
      matchingTopics.filter((tp) => tp.tier === 1).map((tp) => tp.id),
    );
  };

  const previewPlan = useMemo(
    () =>
      compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: selectedExams,
        examDates,
        manualExamOrder,
        todayIso: startDateIso,
        topics: TRI_EXAM_TOPICS,
        selectedTopicIds: scopeMode === 'SLICE' ? selectedSliceIds : null,
        totalDays,
        dailyMinutes,
        studyDaysPerWeek,
        mathsHeroEnabled,
        mathsHeroWeekdays,
        mathsHeroStartClass,
        includeMocks: enabledModules.pyqMocks,
        startDateIso,
        weeklyStudyMode: weeklySchedule.weeklyStudyMode,
        subjectWeekdays: weeklySchedule.subjectWeekdays,
        sequentialSubjectOrder: weeklySchedule.sequentialSubjectOrder,
        revisionWeekday: weeklySchedule.revisionWeekday,
        enableDailyRecap: weeklySchedule.enableDailyRecap,
      }),
    [
      selectedExams,
      examDates,
      manualExamOrder,
      startDateIso,
      scopeMode,
      selectedSliceIds,
      totalDays,
      dailyMinutes,
      studyDaysPerWeek,
      mathsHeroEnabled,
      mathsHeroWeekdays,
      mathsHeroStartClass,
      enabledModules.pyqMocks,
      weeklySchedule,
    ],
  );

  const handleNext = () => {
    if (step === 3 && scopeMode === 'SLICE' && selectedSliceIds.length === 0) {
      showKuonAlert(
        'Select at least one topic',
        'Pick one or more topics for Do First Slice, or switch to Full Hybrid Plan.',
      );
      return;
    }
    Haptics.selectionAsync().catch(() => undefined);
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const activeWizardSubjects = useMemo(() => {
    const eSet = new Set(selectedExams);
    const activeSubs = TRI_EXAM_SUBJECTS.filter((sub) =>
      TRI_EXAM_TOPICS.some((tp) => tp.subject === sub && tp.exams.some((e) => eSet.has(e))),
    );
    return mathsHeroEnabled ? ['Maths Hero', ...activeSubs] : [...activeSubs];
  }, [selectedExams, mathsHeroEnabled]);

  const handleConfirmLock = () => {
    if (
      weeklySchedule.weeklyStudyMode === 'WEEKLY_TIMETABLE' &&
      allSubjectsPaused(activeWizardSubjects, weeklySchedule.subjectWeekdays)
    ) {
      showKuonAlert(
        'Pick at least one weekday',
        'Assign at least one weekday to a subject before saving your plan.',
      );
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    const hasJa = selectedExams.includes('jkssb_ja');
    const hasSi = selectedExams.includes('jkpsi');
    activateTriExamHybridWorkspace({
      lockedExamIds: selectedExams,
      examDates,
      manualExamOrder,
      mathsHeroEnabled,
      mathsHeroWeekdays,
      mathsHeroStartClass,
      enabledModules: {
        typingLab: hasJa && enabledModules.typingLab,
        petPstChecklist: hasSi && enabledModules.petPstChecklist,
        pyqMocks: enabledModules.pyqMocks,
        speedDrills: enabledModules.speedDrills,
      },
      dailyMinutes,
      studyDaysPerWeek,
      totalDays,
      startDateIso,
      selectedTopicIds: scopeMode === 'SLICE' ? selectedSliceIds : null,
      weeklyStudyMode: weeklySchedule.weeklyStudyMode,
      subjectWeekdays: weeklySchedule.subjectWeekdays,
      sequentialSubjectOrder: weeklySchedule.sequentialSubjectOrder,
      revisionWeekday: weeklySchedule.revisionWeekday,
      enableDailyRecap: weeklySchedule.enableDailyRecap,
    });
    onClose();
  };

  const progressSegs: SegmentState[] = ([1, 2, 3, 4] as const).map((n) =>
    n < step ? 'done' : n === step ? 'now' : 'todo',
  );

  const stepTitle =
    step === 1
      ? 'PICK YOUR EXAMS'
      : step === 2
        ? 'COURSE & TOOLS'
        : step === 3
          ? 'COVERAGE SCOPE'
          : 'BUDGET & PREVIEW';

  const hasJa = selectedExams.includes('jkssb_ja');
  const hasSi = selectedExams.includes('jkpsi');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (canDismiss) onClose();
      }}
    >
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <View style={styles.headerRow}>
              <View style={styles.flex1}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>
                  STEP {step} OF 4{isEditingExisting ? ' · EDIT PROFILE' : ''}
                </Text>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>{stepTitle}</Text>
              </View>
              {canDismiss ? (
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close setup wizard"
                  style={[styles.iconBtn, { borderColor: t.controlOutline }]}
                >
                  <X size={20} strokeWidth={2} color={t.fg} />
                </Pressable>
              ) : null}
            </View>
            <View style={{ marginTop: 10 }}>
              <ProgressSegments states={progressSegs} height={5} />
            </View>
          </View>

          {/* Body */}
          <ScrollView
            style={styles.flex1}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {step === 1 ? (
              <View style={styles.sectionGap}>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Pick 1 exam (Single) or 2–3 exams (Hybrid Date-Priority Plan). Unselected exams stay hidden after locking.
                </Text>

                {EXAM_LIST.map((id) => {
                  const bp = TRI_EXAM_BLUEPRINTS[id];
                  const selected = selectedExams.includes(id);
                  const dateVal = examDates[id] ?? null;
                  const calOpen = openCalendarFor === id;

                  return (
                    <View
                      key={id}
                      style={[
                        styles.card,
                        {
                          borderColor: selected ? t.actionFill : t.hairline,
                          borderWidth: selected ? GRID.ruleThick : GRID.ruleHair,
                          backgroundColor: selected ? t.plane : t.bg,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => toggleExam(id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={bp.name}
                        style={styles.cardHeader}
                      >
                        <View
                          style={[
                            styles.checkBox,
                            {
                              borderColor: selected ? t.actionFill : t.controlOutline,
                              backgroundColor: selected ? t.actionFill : t.bg,
                            },
                          ]}
                        >
                          {selected ? (
                            <Check size={14} strokeWidth={3} color={t.onFill} />
                          ) : null}
                        </View>
                        <View style={styles.flex1}>
                          <Text style={[TYPE.title, { color: t.fg }]}>{bp.name}</Text>
                          <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                            {bp.totalQuestions}Q · {bp.maxMarks}M · {bp.durationMins}m · {bp.negativeMark}
                          </Text>
                        </View>
                      </Pressable>

                      {selected ? (
                        <View style={[styles.dateArea, { borderTopColor: t.hairline }]}>
                          <Text style={[TYPE.label, { color: t.inkMuted }]}>
                            TARGET DATE:{' '}
                            <Text style={{ color: dateVal ? t.actionText : t.inkMuted }}>
                              {dateVal ? formatFriendlyDate(dateVal) : 'NOT ANNOUNCED YET'}
                            </Text>
                          </Text>
                          <View style={styles.chipWrap}>
                            {([30, 60, 90] as const).map((daysAhead) => {
                              const target = addDays(todayIso, daysAhead);
                              const active = dateVal === target;
                              return (
                                <Pressable
                                  key={daysAhead}
                                  onPress={() => setExamDateValue(id, target)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Set ${bp.shortName} date to plus ${daysAhead} days`}
                                  style={[
                                    styles.chip,
                                    {
                                      borderColor: active ? t.actionFill : t.controlOutline,
                                      backgroundColor: active ? t.actionFill : t.bg,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      TYPE.label,
                                      { color: active ? t.onFill : t.fg },
                                    ]}
                                  >
                                    +{daysAhead}D
                                  </Text>
                                </Pressable>
                              );
                            })}
                            <Pressable
                              onPress={() =>
                                setOpenCalendarFor((cur) => (cur === id ? null : id))
                              }
                              accessibilityRole="button"
                              accessibilityLabel={`Pick exact date for ${bp.shortName}`}
                              style={[
                                styles.chip,
                                {
                                  borderColor: calOpen ? t.actionFill : t.controlOutline,
                                  backgroundColor: calOpen ? t.plane : t.bg,
                                },
                              ]}
                            >
                              <Text style={[TYPE.label, { color: t.actionText }]}>
                                {calOpen ? 'CLOSE' : 'PICK DATE'}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => setExamDateValue(id, null)}
                              accessibilityRole="button"
                              accessibilityLabel={`Mark ${bp.shortName} date not announced yet`}
                              style={[
                                styles.chip,
                                {
                                  borderColor: !dateVal ? t.fg : t.controlOutline,
                                  backgroundColor: !dateVal ? t.plane : t.bg,
                                },
                              ]}
                            >
                              <Text style={[TYPE.label, { color: t.fg }]}>TBA</Text>
                            </Pressable>
                          </View>

                          {calOpen ? (
                            <View style={{ marginTop: 8 }}>
                              <SimpleCalendarPicker
                                selectedDate={dateVal ?? addDays(todayIso, 60)}
                                minDate={todayIso}
                                onSelectDate={(iso) => setExamDateValue(id, iso)}
                              />
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}

                {/* Live Priority Order */}
                <View style={[styles.priorityBox, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  <View style={styles.priorityHead}>
                    <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                      Priority order
                    </Text>
                    {selectedExams.length >= 2 ? (
                      <Pressable
                        onPress={cycleManualPriority}
                        accessibilityRole="button"
                        accessibilityLabel="Rotate manual priority order"
                        style={[styles.swapBtn, { borderColor: t.controlOutline }]}
                      >
                        <ArrowUpDown size={14} strokeWidth={2} color={t.actionText} />
                        <Text style={[TYPE.label, { color: t.actionText }]}>
                          SWAP ORDER
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={[TYPE.body, { color: t.fg, marginTop: 6 }]}>
                    {weights.active
                      .map(
                        (e) =>
                          `#${e.rank} ${TRI_EXAM_BLUEPRINTS[e.examId].shortCode} (${Math.round(e.weight * 100)}%)`,
                      )
                      .join('  →  ')}
                  </Text>
                  {weights.usedAllPassedFallback ? (
                    <Text style={[TYPE.meta, { color: t.nowText, marginTop: 4 }]}>
                      All dates are in the past — using your manual order above.
                    </Text>
                  ) : null}
                </View>

                <SectionRule label="OTHER STUDY PATHS" topSpacing={4} />
                <View style={styles.otherPaths}>
                  <OutlineButton
                    label="B.Sc. Nursing (INC / JU · All 8 Sems)"
                    onPress={() => {
                      activateNursingWorkspace(3);
                      onClose();
                    }}
                  />
                  <OutlineButton
                    label="Custom / Import Word, PDF or Text Syllabus"
                    icon={<Upload size={16} strokeWidth={2} color={t.fg} />}
                    onPress={() => {
                      onClose();
                      openSettings();
                    }}
                  />
                </View>
              </View>
            ) : null}

            {step === 2 ? (
              <View style={styles.sectionGap}>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Courses and tools for your selected exams.
                </Text>

                {/* Maths Hero 2026/27 Card */}
                <View
                  style={[
                    styles.card,
                    {
                      borderColor: mathsHeroEnabled ? t.actionFill : t.hairline,
                      borderWidth: mathsHeroEnabled ? GRID.ruleThick : GRID.ruleHair,
                      backgroundColor: mathsHeroEnabled ? t.plane : t.bg,
                    },
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setMathsHeroEnabled((v) => !v);
                    }}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: mathsHeroEnabled }}
                    accessibilityLabel="Following Maths Hero 2026/27"
                    style={styles.cardHeader}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: mathsHeroEnabled ? t.actionFill : t.controlOutline,
                          backgroundColor: mathsHeroEnabled ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      {mathsHeroEnabled ? (
                        <Check size={14} strokeWidth={3} color={t.onFill} />
                      ) : null}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.title, { color: t.fg }]}>
                        Maths Hero 2026/27 (83 classes)
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
                        Covers 100% of J&K Bank BA, JKSSB JA & JKP SI Arithmetic. Adds only 6 extra JKP SI Maths chapters (Algebra & Surds, Triangles, Circles, Mensuration, Trig & Heights, Statistics).
                      </Text>
                    </View>
                  </Pressable>

                  {mathsHeroEnabled ? (
                    <View style={[styles.dateArea, { borderTopColor: t.hairline }]}>
                      <Text style={[TYPE.label, { color: t.inkMuted }]}>
                        WEEKLY BATCH DAYS (PLACEHOLDER — TAP TO EDIT)
                      </Text>
                      <View style={styles.weekdayRow}>
                        {WEEKDAY_CHIPS.map((w, idx) => {
                          const on = mathsHeroWeekdays.includes(w.dow);
                          return (
                            <Pressable
                              key={`${w.dow}_${idx}`}
                              onPress={() => toggleWeekday(w.dow)}
                              accessibilityRole="button"
                              accessibilityLabel={`Toggle weekday ${w.label}`}
                              style={[
                                styles.dayBtn,
                                {
                                  borderColor: on ? t.actionFill : t.controlOutline,
                                  backgroundColor: on ? t.actionFill : t.bg,
                                },
                              ]}
                            >
                              <Text style={[TYPE.label, { color: on ? t.onFill : t.fg }]}>
                                {w.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <View style={styles.classStartRow}>
                        <Text style={[TYPE.label, { color: t.inkMuted, flex: 1 }]}>
                          START AT CLASS
                        </Text>
                        <View style={styles.stepperRow}>
                          <OutlineButton
                            label="−5"
                            height={44}
                            onPress={() =>
                              setMathsHeroStartClass((c) => Math.max(1, c - 5))
                            }
                          />
                          <OutlineButton
                            label="−1"
                            height={44}
                            onPress={() =>
                              setMathsHeroStartClass((c) => Math.max(1, c - 1))
                            }
                          />
                          <Text
                            style={[
                              TYPE.numeral,
                              { color: t.fg, minWidth: 44, textAlign: 'center', fontSize: 24, lineHeight: 28 },
                            ]}
                          >
                            {mathsHeroStartClass}
                          </Text>
                          <OutlineButton
                            label="+1"
                            height={44}
                            onPress={() =>
                              setMathsHeroStartClass((c) =>
                                Math.min(MATHS_HERO_TOTAL_CLASSES, c + 1),
                              )
                            }
                          />
                          <OutlineButton
                            label="+5"
                            height={44}
                            onPress={() =>
                              setMathsHeroStartClass((c) =>
                                Math.min(MATHS_HERO_TOTAL_CLASSES, c + 5),
                              )
                            }
                          />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>

                <SectionRule label="EXAM TOOLS" topSpacing={4} />
                {hasJa ? (
                  <ToggleCard
                    label="NIELIT Typing Lab (JKSSB JA)"
                    desc="Log typing scores & Monkeytype screenshots (≥35 WPM, ≥90% acc)."
                    checked={enabledModules.typingLab}
                    onToggle={() =>
                      setEnabledModules((m) => ({ ...m, typingLab: !m.typingLab }))
                    }
                  />
                ) : null}
                {hasSi ? (
                  <ToggleCard
                    label="PST/PET Checklist (JKP SI)"
                    desc="Simple qualifying standards & NCC bonus checklist inside Syllabus."
                    checked={enabledModules.petPstChecklist}
                    onToggle={() =>
                      setEnabledModules((m) => ({
                        ...m,
                        petPstChecklist: !m.petPstChecklist,
                      }))
                    }
                  />
                ) : null}
                <ToggleCard
                  label="Speed Drills"
                  desc="Daily variable-value Speed Maths & Fast Reasoning sprints."
                  checked={enabledModules.speedDrills}
                  onToggle={() =>
                    setEnabledModules((m) => ({ ...m, speedDrills: !m.speedDrills }))
                  }
                />
                <ToggleCard
                  label="PYQ Mocks & OMR"
                  desc="Weekly Sunday mock blocks plus CBT PYQ & OMR sheets in Drills."
                  checked={enabledModules.pyqMocks}
                  onToggle={() =>
                    setEnabledModules((m) => ({ ...m, pyqMocks: !m.pyqMocks }))
                  }
                />
              </View>
            ) : null}

            {step === 3 ? (
              <View style={styles.sectionGap}>
                <Segmented
                  options={SCOPE_OPTIONS}
                  value={scopeMode}
                  onChange={setScopeMode}
                />

                <View style={[styles.priorityBox, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  <Text style={[TYPE.body, { color: t.fg }]}>
                    {scopeMode === 'FULL'
                      ? `${previewPlan.scheduledTopicIds.length} syllabus topics scheduled`
                      : `${selectedSliceIds.length} topics ticked for Do First`}
                    {mathsHeroEnabled && previewPlan.suppressedMathsHeroCount > 0
                      ? ` · ${previewPlan.suppressedMathsHeroCount} arithmetic topics covered by Maths Hero`
                      : ''}
                  </Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
                    {scopeMode === 'FULL'
                      ? 'Shared topics across selected exams are scheduled once and credited everywhere.'
                      : 'Unticked topics remain cleanly unscheduled in Syllabus → Remaining.'}
                  </Text>
                </View>

                {scopeMode === 'SLICE' ? (
                  <>
                    <View style={styles.chipWrap}>
                      {activeSubjects.map((sub) => {
                        const active = sub === effectiveSliceSubject;
                        const count = selectedSliceIds.filter((id) =>
                          matchingTopics.some((tp) => tp.id === id && tp.subject === sub),
                        ).length;
                        return (
                          <Pressable
                            key={sub}
                            onPress={() => setSliceSubject(sub)}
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
                              {sub}{count > 0 ? ` (${count})` : ''}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <View style={styles.chipWrap}>
                      <OutlineButton label="Most important" height={44} onPress={selectAllTier1} />
                      <OutlineButton
                        label="Select subject"
                        height={44}
                        onPress={() => {
                          const ids = subjectSliceTopics.map((tp) => tp.id);
                          setSelectedSliceIds((prev) => Array.from(new Set([...prev, ...ids])));
                        }}
                      />
                      <OutlineButton
                        label="Clear"
                        height={44}
                        onPress={() => setSelectedSliceIds([])}
                      />
                    </View>

                    <View style={{ borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline }}>
                      {subjectSliceTopics.map((tp) => {
                        const checked = selectedSliceIds.includes(tp.id);
                        return (
                          <Pressable
                            key={tp.id}
                            onPress={() => toggleSliceTopic(tp.id)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={[
                              styles.sliceRow,
                              {
                                borderBottomColor: t.hairline,
                                backgroundColor: checked ? t.plane : t.bg,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.checkBox,
                                {
                                  borderColor: checked ? t.actionFill : t.controlOutline,
                                  backgroundColor: checked ? t.actionFill : t.bg,
                                },
                              ]}
                            >
                              {checked ? (
                                <Check size={14} strokeWidth={3} color={t.onFill} />
                              ) : null}
                            </View>
                            <View style={styles.flex1}>
                              <Text style={[TYPE.body, { color: t.fg }]}>{tp.title}</Text>
                              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
                                {tp.exams.map((e) => TRI_EXAM_BLUEPRINTS[e].shortCode).join(' · ')} · TIER {tp.tier}
                                {tp.mathsHeroStatus === 'COVERED'
                                  ? ' · MATHS HERO'
                                  : tp.mathsHeroStatus === 'BEYOND_MH'
                                    ? ' · Extra for JKP SI'
                                    : ''}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
              </View>
            ) : null}

            {step === 4 ? (
              <View style={styles.sectionGap}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>
                  START DATE ·{' '}
                  <Text style={{ color: t.actionText }}>{formatFriendlyDate(startDateIso)}</Text>
                </Text>
                <View style={styles.chipWrap}>
                  {(() => {
                    const tomorrowIso = addDays(todayIso, 1);
                    const dow = new Date(`${todayIso}T12:00:00`).getDay();
                    const daysToMon = dow === 1 ? 7 : (8 - dow) % 7;
                    const nextMonIso = addDays(todayIso, daysToMon);
                    return [
                      { label: 'TODAY', iso: todayIso },
                      { label: 'TOMORROW', iso: tomorrowIso },
                      { label: 'NEXT MON', iso: nextMonIso },
                    ].map((opt) => {
                      const active = !showStartCal && startDateIso === opt.iso;
                      return (
                        <Pressable
                          key={opt.label}
                          onPress={() => {
                            setShowStartCal(false);
                            setStartDateIso(opt.iso);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Start plan ${opt.label.toLowerCase()}`}
                          style={[
                            styles.chip,
                            {
                              borderColor: active ? t.actionFill : t.controlOutline,
                              backgroundColor: active ? t.actionFill : t.bg,
                            },
                          ]}
                        >
                          <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    });
                  })()}
                  <Pressable
                    onPress={() => setShowStartCal((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Pick custom start date"
                    style={[
                      styles.chip,
                      {
                        borderColor: showStartCal ? t.actionFill : t.controlOutline,
                        backgroundColor: showStartCal ? t.plane : t.bg,
                      },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      {showStartCal ? 'CLOSE' : 'PICK DATE'}
                    </Text>
                  </Pressable>
                </View>
                {showStartCal ? (
                  <SimpleCalendarPicker
                    selectedDate={startDateIso}
                    minDate={addDays(todayIso, -180)}
                    onSelectDate={(iso) => {
                      setStartDateIso(iso);
                      setShowStartCal(false);
                    }}
                  />
                ) : null}

                <Text style={[TYPE.label, { color: t.inkMuted }]}>DAILY BUDGET</Text>
                <View style={styles.chipWrap}>
                  {DAILY_MINS_CHIPS.map((m) => {
                    const active = dailyMinutes === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setDailyMinutes(m)}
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
                          {m / 60}H ({m}M)
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[TYPE.label, { color: t.inkMuted }]}>STUDY DAYS / WEEK</Text>
                <Segmented
                  options={DAYS_PER_WEEK_OPTIONS}
                  value={String(studyDaysPerWeek) as '5' | '6' | '7'}
                  onChange={(v) => setStudyDaysPerWeek(Number(v) as 5 | 6 | 7)}
                />

                <Text style={[TYPE.label, { color: t.inkMuted }]}>PLAN HORIZON</Text>
                <View style={styles.chipWrap}>
                  {HORIZON_CHIPS.map((d) => {
                    const active = totalDays === d;
                    return (
                      <Pressable
                        key={d}
                        onPress={() => {
                          setTotalDays(d);
                          setCustomDaysDraft(String(d));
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
                          {d}D
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={[TYPE.label, { color: t.inkMuted }]}>CUSTOM DAYS</Text>
                  <TextInput
                    value={customDaysDraft}
                    onChangeText={(raw) => {
                      const digits = raw.replace(/[^0-9]/g, '');
                      setCustomDaysDraft(digits);
                      const n = Number(digits);
                      if (Number.isFinite(n) && n >= 1) {
                        setTotalDays(Math.max(1, Math.min(365, Math.floor(n))));
                      }
                    }}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    placeholder="20"
                    placeholderTextColor={t.inkMuted}
                    accessibilityLabel="Custom plan days"
                    style={{
                      minWidth: 74,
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
                    Ends {formatFriendlyDate(addDays(startDateIso as StudyDate, Math.max(0, totalDays - 1)))}
                  </Text>
                </View>

                <WeeklyTimetableGrid
                  subjects={activeWizardSubjects}
                  mathsHeroEnabled={mathsHeroEnabled}
                  mathsHeroWeekdays={mathsHeroWeekdays}
                  value={weeklySchedule}
                  onChange={setWeeklySchedule}
                />

                {/* Live Plan Trust Report (Zero Silent Drops) */}
                <View
                  style={[
                    styles.priorityBox,
                    {
                      backgroundColor: t.plane,
                      borderColor: previewPlan.trustReport.isZeroDrop
                        ? t.actionFill
                        : t.nowFill,
                      borderWidth: GRID.ruleThick,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.label,
                      {
                        color: previewPlan.trustReport.isZeroDrop
                          ? t.actionText
                          : t.nowText,
                      },
                    ]}
                  >
                    {previewPlan.trustReport.isZeroDrop
                      ? `All ${previewPlan.trustReport.scheduledTopicsCount} of ${previewPlan.trustReport.totalEligibleTopics} topics fit`
                      : `${previewPlan.trustReport.unscheduledTopicIds.length + previewPlan.trustReport.partiallyScheduledTopicIds.length} topic${previewPlan.trustReport.unscheduledTopicIds.length + previewPlan.trustReport.partiallyScheduledTopicIds.length === 1 ? '' : 's'} won't fit`}
                  </Text>
                  <Text style={[TYPE.meta, { color: t.fg, marginTop: 4 }]}>
                    {previewPlan.trustReport.totalChunksCreated} focused sessions (40–60m) ·{' '}
                    {previewPlan.trustReport.revisionsQueued} spaced revisions
                    {previewPlan.trustReport.revisionsRolledOver > 0
                      ? ` (${previewPlan.trustReport.revisionsRolledOver} rolled forward cleanly)`
                      : ''}
                    .
                  </Text>
                  {!previewPlan.trustReport.isZeroDrop ? (
                    <View style={{ marginTop: 8, gap: 8 }}>
                      <Text style={[TYPE.meta, { color: t.nowText }]}>
                        Needs ~{previewPlan.trustReport.requiredDailyMins}m/day over {totalDays} days (current: {dailyMinutes}m/day).
                      </Text>
                      <View style={styles.chipWrap}>
                        <OutlineButton
                          label={`Use ${Math.min(480, previewPlan.trustReport.requiredDailyMins)}m/day`}
                          height={40}
                          variant="action"
                          onPress={() =>
                            setDailyMinutes(
                              Math.min(480, Math.max(120, previewPlan.trustReport.requiredDailyMins)),
                            )
                          }
                        />
                        <OutlineButton
                          label={`Extend to ${Math.min(365, totalDays + 30)} days`}
                          height={40}
                          onPress={() => setTotalDays((d) => Math.min(365, d + 30))}
                        />
                      </View>
                    </View>
                  ) : null}
                </View>

                <SectionRule label="Plan preview" topSpacing={4} />
                <View style={[styles.priorityBox, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  <Text style={[TYPE.meta, { color: t.actionText }]}>
                    Priority split
                  </Text>
                  <Text style={[TYPE.body, { color: t.fg, marginTop: 4 }]}>
                    {previewPlan.weights.active
                      .map(
                        (e) =>
                          `${TRI_EXAM_BLUEPRINTS[e.examId].shortName}: ${Math.round(e.weight * 100)}%`,
                      )
                      .join(' · ')}
                  </Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 8 }]}>
                    65/35 Split: ~{previewPlan.acquisitionMinsAvg}m new learning / ~{previewPlan.retrievalMinsAvg}m retrieval per day · D+1 / D+3 / D+7 / D+14 spaced recall · Zero consecutive same-subject blocks.
                  </Text>
                  {mathsHeroEnabled ? (
                    <Text style={[TYPE.meta, { color: t.fg, marginTop: 4 }]}>
                      Maths Hero: {previewPlan.mathsHeroClassesScheduled} classes placed on your batch days · {previewPlan.suppressedMathsHeroCount} duplicate arithmetic topics suppressed.
                    </Text>
                  ) : null}
                </View>

                <SectionRule label="DAY 1 PREVIEW" topSpacing={4} />
                <View style={{ borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline }}>
                  {previewPlan.day1Preview.slice(0, 6).map((b) => (
                    <View
                      key={b.id}
                      style={[styles.previewRow, { borderBottomColor: t.hairline }]}
                    >
                      <Text style={[TYPE.numeral, { color: t.fg, width: 52, fontSize: 22, lineHeight: 26 }]}>
                        {b.mins}m
                      </Text>
                      <View style={styles.flex1}>
                        <Text style={[TYPE.label, { color: b.block_kind === 'REVISION' ? t.nowText : t.actionText }]}>
                          {b.subject}
                        </Text>
                        <Text style={[TYPE.body, { color: t.fg }]}>{b.title}</Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={[styles.lockNote, { borderColor: t.controlOutline, backgroundColor: t.plane }]}>
                  <Lock size={16} strokeWidth={2} color={t.actionText} />
                  <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                    Only selected exams stay visible. You can edit anytime in Settings.
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer */}
          <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
            {step > 1 ? (
              <OutlineButton
                label="Back"
                icon={<ArrowLeft size={16} strokeWidth={2} color={t.fg} />}
                height={GRID.ctaHeight}
                onPress={() => setStep((prev) => ((prev - 1) as 1 | 2 | 3 | 4))}
                style={{ minWidth: 100 }}
              />
            ) : null}
            {step < 4 ? (
              <PrimaryButton
                label="Continue"
                icon={<ArrowRight size={16} strokeWidth={2.2} color={t.onFill} />}
                onPress={handleNext}
                style={styles.flex1}
              />
            ) : (
              <PrimaryButton
                label={isEditingExisting ? 'Save exam profile' : 'Save & start'}
                icon={<Lock size={16} strokeWidth={2.2} color={t.onFill} />}
                onPress={handleConfirmLock}
                style={styles.flex1}
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function ToggleCard({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  const t = useTokens();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onToggle();
      }}
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={[
        styles.card,
        styles.cardHeader,
        {
          borderColor: checked ? t.actionFill : t.hairline,
          borderWidth: checked ? GRID.ruleThick : GRID.ruleHair,
          backgroundColor: checked ? t.plane : t.bg,
        },
      ]}
    >
      <View
        style={[
          styles.checkBox,
          {
            borderColor: checked ? t.actionFill : t.controlOutline,
            backgroundColor: checked ? t.actionFill : t.bg,
          },
        ]}
      >
        {checked ? <Check size={14} strokeWidth={3} color={t.onFill} /> : null}
      </View>
      <View style={styles.flex1}>
        <Text style={[TYPE.body, { color: t.fg }]}>{label}</Text>
        <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>{desc}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  scroll: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 16,
    paddingBottom: 28,
  },
  sectionGap: { gap: 12 },
  card: {
    borderRadius: RADIUS.none,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    minHeight: 56,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  dateArea: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
  priorityHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  otherPaths: { gap: 8 },
  weekdayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayBtn: {
    minWidth: 42,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classStartRow: {
    gap: 8,
    marginTop: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  sliceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 52,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  lockNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleHair,
  },
});
