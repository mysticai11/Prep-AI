import React, { useMemo, useState } from 'react';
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
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Plus,
  Trash2,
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
  pickAndCropAvatarPhoto,
  PresetAvatarArt,
  UserAvatar,
} from '../profile/AvatarArtwork';
import { AVATAR_PRESETS } from '../../core/profile';
import { pickAndParseSyllabusFile } from '../../core/native/syllabusFilePicker';
import {
  evaluateManualHorizon,
  recommendStudyHorizons,
  type HorizonSubjectInput,
  type SyllabusDepth,
  type TrackKind,
} from '../../core/onboarding/durationRecommender';
import { compileIntelligentPlan, type SpreaderTopicInput } from '../../core/onboarding/intelligentSpreader';
import type {
  WorkspaceGoalCategory,
  WorkspaceProfileConfig,
} from '../../core/onboarding/onboardingGuard';
import {
  parseSyllabusText,
  SAMPLE_SYLLABUS_TEXTS,
  type ParsedSyllabusDraft,
} from '../../core/syllabusImport/parseSyllabus';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import {
  SIDE_TRACK_TEMPLATES,
  UNIVERSAL_TEMPLATES,
  type TemplateCategory,
  type UniversalTemplate,
} from '../../seeds/universalTemplates';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

interface WizardSubject {
  id: string;
  name: string;
  trackKind: TrackKind;
  classMode: boolean;
  classCount: number;
  topics: Array<{
    id: string;
    title: string;
    subtopics: string[];
    estHours: number;
    yieldMarks?: number;
  }>;
}

const GOAL_CAT_OPTIONS: ReadonlyArray<{ value: WorkspaceGoalCategory; label: string }> = [
  { value: 'COMPETITIVE', label: 'EXAM' },
  { value: 'SEMESTER', label: 'SEMESTER' },
  { value: 'TECH_SKILL', label: 'SKILL' },
  { value: 'CUSTOM', label: 'CUSTOM' },
];

const DEPTH_OPTIONS: ReadonlyArray<{ value: SyllabusDepth; label: string }> = [
  { value: 'LIGHT', label: 'LIGHT' },
  { value: 'STANDARD', label: 'STANDARD' },
  { value: 'VAST', label: 'VAST' },
];

const DAILY_MINS_CHIPS = [120, 180, 240, 360, 480] as const;
const SIDE_MINS_CHIPS = [30, 45, 60, 90] as const;
const DAYS_PER_WEEK_OPTIONS: ReadonlyArray<{ value: '5' | '6' | '7'; label: string }> = [
  { value: '5', label: '5D / WK' },
  { value: '6', label: '6D / WK' },
  { value: '7', label: '7D / WK' },
];
const QUICK_HORIZON_CHIPS = [
  { label: '15D', days: 15 },
  { label: '1M', days: 30 },
  { label: '2M', days: 60 },
  { label: '3M', days: 90 },
  { label: '6M', days: 180 },
] as const;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

function toWizardSubjects(
  subjects: ParsedSyllabusDraft['subjects'],
  trackKind: TrackKind,
): WizardSubject[] {
  return subjects.map((s) => ({
    id: nextUid('sub'),
    name: s.name,
    trackKind,
    classMode: Boolean(s.suggestedClassMode),
    classCount: s.suggestedClassCount > 0 ? s.suggestedClassCount : 30,
    topics: s.topics.map((t) => ({
      id: nextUid('tp'),
      title: t.title,
      subtopics: t.subtopics ?? [],
      estHours: t.estHours > 0 ? t.estHours : 1.5,
      yieldMarks: t.yieldMarks,
    })),
  }));
}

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
  const completeOnboardingWizard = useExamStore((s) => s.completeOnboardingWizard);
  const userProfile = useExamStore((s) => s.userProfile);
  const updateUserProfile = useExamStore((s) => s.updateUserProfile);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [goalName, setGoalName] = useState('');
  const [goalCategory, setGoalCategory] = useState<WorkspaceGoalCategory>('COMPETITIVE');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedSideIds, setSelectedSideIds] = useState<string[]>([]);
  const [customSideInput, setCustomSideInput] = useState('');

  const [rawText, setRawText] = useState('');
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const [subjects, setSubjects] = useState<WizardSubject[]>([]);
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const [depth, setDepth] = useState<SyllabusDepth>('STANDARD');

  const [dailyMinutes, setDailyMinutes] = useState(240);
  const [sideTrackDailyMinutes, setSideTrackDailyMinutes] = useState(45);
  const [studyDaysPerWeek, setStudyDaysPerWeek] = useState<5 | 6 | 7>(6);
  const [chosenDays, setChosenDays] = useState<number | null>(null);
  const [examDateDraft, setExamDateDraft] = useState('');

  const [enableMocks, setEnableMocks] = useState(true);
  const [enableSpeedDrills, setEnableSpeedDrills] = useState(true);
  const [enableTyping, setEnableTyping] = useState(false);

  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;

  const resetWizard = () => {
    setStep(1);
    setGoalName('');
    setGoalCategory('COMPETITIVE');
    setSelectedTemplateId(null);
    setShowTemplates(false);
    setSelectedSideIds([]);
    setCustomSideInput('');
    setRawText('');
    setSourceFilename(null);
    setSubjects([]);
    setExpandedSubId(null);
    setDepth('STANDARD');
    setDailyMinutes(240);
    setSideTrackDailyMinutes(45);
    setStudyDaysPerWeek(6);
    setChosenDays(null);
    setExamDateDraft('');
    setEnableMocks(true);
    setEnableSpeedDrills(true);
    setEnableTyping(false);
  };

  const handleClose = () => {
    resetWizard();
    onClose();
  };

  const applyCategoryDefaults = (cat: WorkspaceGoalCategory) => {
    setGoalCategory(cat);
    if (cat === 'SEMESTER') {
      setEnableMocks(true);
      setEnableSpeedDrills(false);
      setEnableTyping(false);
      setDailyMinutes(210);
    } else if (cat === 'TECH_SKILL') {
      setEnableMocks(false);
      setEnableSpeedDrills(false);
      setEnableTyping(false);
      setDailyMinutes(120);
    } else if (cat === 'COMPETITIVE') {
      setEnableMocks(true);
      setEnableSpeedDrills(true);
      setDailyMinutes(240);
    } else {
      setEnableMocks(false);
      setEnableSpeedDrills(false);
      setEnableTyping(false);
    }
  };

  const applyTemplate = (tpl: UniversalTemplate) => {
    Haptics.selectionAsync().catch(() => undefined);
    if (tpl.id === 'tpl_bsc_nursing_inc') {
      useExamStore.getState().activateNursingWorkspace(3);
      setShowTemplates(false);
      onClose();
      return;
    }
    setSelectedTemplateId(tpl.id);
    setGoalName(tpl.name);
    setGoalCategory(tpl.goalCategory);
    setEnableMocks(tpl.defaultProfile.enableMocks);
    setEnableSpeedDrills(tpl.defaultProfile.enableSpeedDrills);
    setEnableTyping(tpl.defaultProfile.enableTyping);
    setDailyMinutes(tpl.defaultProfile.dailyMinutes);
    setSourceFilename(`Template: ${tpl.name}`);
    if (tpl.subjects.length > 0) {
      setSubjects((prev) => {
        const existingSides = prev.filter((s) => s.trackKind === 'SIDE');
        return [...toWizardSubjects(tpl.subjects, 'PRIMARY'), ...existingSides];
      });
    }
    setShowTemplates(false);
  };

  const toggleSideTrack = (tpl: UniversalTemplate) => {
    Haptics.selectionAsync().catch(() => undefined);
    const exists = selectedSideIds.includes(tpl.id);
    if (exists) {
      setSelectedSideIds((prev) => prev.filter((id) => id !== tpl.id));
      const names = new Set(tpl.subjects.map((s) => s.name));
      setSubjects((prev) => prev.filter((s) => !(s.trackKind === 'SIDE' && names.has(s.name))));
    } else {
      setSelectedSideIds((prev) => [...prev, tpl.id]);
      setSubjects((prev) => [...prev, ...toWizardSubjects(tpl.subjects, 'SIDE')]);
    }
  };

  const handleAddCustomSideTrack = () => {
    const clean = customSideInput.trim();
    if (!clean) return;
    setSubjects((prev) => [
      ...prev,
      {
        id: nextUid('sub'),
        name: clean,
        trackKind: 'SIDE',
        classMode: false,
        classCount: 20,
        topics: [{ id: nextUid('tp'), title: `${clean} Foundations`, subtopics: [], estHours: 2 }],
      },
    ]);
    setCustomSideInput('');
  };

  const handlePickFile = async () => {
    setLoadingFile(true);
    try {
      const res = await pickAndParseSyllabusFile();
      if (!res.ok) {
        if (!res.cancelled) showKuonAlert('Could not import file', res.error);
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setSourceFilename(res.filename);
      if (!goalName.trim()) setGoalName(res.draft.workspaceName);
      setSelectedTemplateId(null);
      const parsedPrimary = toWizardSubjects(res.draft.subjects, 'PRIMARY');
      setSubjects((prev) => [...parsedPrimary, ...prev.filter((s) => s.trackKind === 'SIDE')]);
      if (parsedPrimary[0]) setExpandedSubId(parsedPrimary[0].id);
      setStep(3);
    } finally {
      setLoadingFile(false);
    }
  };

  const handleParseText = () => {
    if (!rawText.trim()) {
      showKuonAlert('Paste your syllabus', 'Paste your subjects and topics first, or upload a Word/text file.');
      return;
    }
    const draft = parseSyllabusText(rawText, goalName.trim() || 'My Study Plan');
    if (draft.subjects.length === 0) {
      showKuonAlert('No topics detected', 'Add one topic per line or use headings like "Unit 1 — Subject".');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setSourceFilename('Pasted text');
    setSelectedTemplateId(null);
    const parsedPrimary = toWizardSubjects(draft.subjects, 'PRIMARY');
    setSubjects((prev) => [...parsedPrimary, ...prev.filter((s) => s.trackKind === 'SIDE')]);
    if (parsedPrimary[0]) setExpandedSubId(parsedPrimary[0].id);
    setStep(3);
  };

  const hasSideTrack = subjects.some((s) => s.trackKind === 'SIDE');
  const horizonInputs = useMemo<HorizonSubjectInput[]>(
    () =>
      subjects.map((s) => ({
        name: s.name,
        trackKind: s.trackKind,
        classMode: s.classMode,
        classCount: s.classCount,
        topics: s.topics,
      })),
    [subjects],
  );

  const rec = useMemo(
    () =>
      recommendStudyHorizons({
        subjects: horizonInputs,
        depth,
        dailyMinutes,
        sideTrackDailyMinutes: hasSideTrack ? sideTrackDailyMinutes : 0,
        studyDaysPerWeek,
        includeMocks: enableMocks,
      }),
    [horizonInputs, depth, dailyMinutes, hasSideTrack, sideTrackDailyMinutes, studyDaysPerWeek, enableMocks],
  );

  const activeDays = chosenDays ?? rec.optimalDays;
  const evaluation = useMemo(
    () =>
      evaluateManualHorizon(
        {
          subjects: horizonInputs,
          depth,
          dailyMinutes,
          sideTrackDailyMinutes: hasSideTrack ? sideTrackDailyMinutes : 0,
          studyDaysPerWeek,
          includeMocks: enableMocks,
        },
        activeDays,
      ),
    [horizonInputs, depth, dailyMinutes, hasSideTrack, sideTrackDailyMinutes, studyDaysPerWeek, enableMocks, activeDays],
  );

  const day1Preview = useMemo(() => {
    const flat: SpreaderTopicInput[] = [];
    for (const s of subjects) {
      if (s.classMode && s.classCount > 0) {
        for (let i = 1; i <= Math.min(3, s.classCount); i++) {
          flat.push({
            id: `${s.id}_c${i}`,
            title: `${s.name} — Class ${String(i).padStart(2, '0')}`,
            subject: s.name,
            estHours: 1.25,
            classNumber: i,
            trackKind: s.trackKind,
          });
        }
      } else {
        for (const tp of s.topics) {
          if (!tp.title.trim()) continue;
          flat.push({
            id: tp.id,
            title: tp.title,
            subject: s.name,
            estHours: tp.estHours,
            trackKind: s.trackKind,
          });
        }
      }
    }
    return compileIntelligentPlan({
      workspaceId: 'preview',
      topics: flat,
      startDay: 1,
      totalDays: activeDays,
      dailyMinutes,
      sideTrackDailyMinutes: hasSideTrack ? sideTrackDailyMinutes : 0,
      studyDaysPerWeek,
      includeMocks: enableMocks,
      nowStamp: 0,
    });
  }, [subjects, activeDays, dailyMinutes, hasSideTrack, sideTrackDailyMinutes, studyDaysPerWeek, enableMocks]);

  const finishDateIso = addDays(todayIso, Math.max(0, activeDays - 1));

  const stepStates: SegmentState[] = [1, 2, 3, 4, 5].map((i) =>
    i < step ? 'done' : i === step ? 'now' : 'todo',
  );

  const handleNext = () => {
    if (step === 1) {
      if (!goalName.trim()) {
        setGoalName(
          goalCategory === 'SEMESTER'
            ? 'Semester Exams'
            : goalCategory === 'TECH_SKILL'
              ? 'Skill Track'
              : 'My Study Plan',
        );
      }
      // Existing unmodified built-in JKSSB workspace shortcut
      if (
        selectedTemplateId === 'tpl_jkssb_ja' &&
        subjects.filter((s) => s.trackKind === 'SIDE').length === 0 &&
        workspaces.some((w) => w.id === 'jkssb')
      ) {
        completeOnboardingWizard({
          workspaceName: 'JKSSB Junior Assistant',
          existingWorkspaceId: 'jkssb',
          profile: {
            goalCategory: 'COMPETITIVE',
            enableMocks: true,
            enableSpeedDrills: true,
            enableTyping: true,
            dailyMinutes: 240,
            sideTrackDailyMinutes: 0,
            studyDaysPerWeek: 7,
            sideTrackSubjects: [],
            totalPlannedDays: 60,
            depth: 'STANDARD',
          },
          totalDays: 60,
          subjects: [],
        });
        handleClose();
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (subjects.length === 0) {
        showKuonAlert(
          'Add your syllabus first',
          'Upload a Word/text file, paste your syllabus, or tap Build Manually.',
        );
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      const validSubs = subjects.filter(
        (s) => s.classMode || s.topics.some((tp) => tp.title.trim().length > 0),
      );
      if (validSubs.length === 0) {
        showKuonAlert('No topics yet', 'Add at least one topic or enable Class Mode on a subject.');
        return;
      }
      setStep(4);
      return;
    }
    if (step === 4) {
      setStep(5);
    }
  };

  const handleBuild = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const sideNames = subjects.filter((s) => s.trackKind === 'SIDE').map((s) => s.name);
    const profile: WorkspaceProfileConfig = {
      goalCategory,
      enableMocks,
      enableSpeedDrills,
      enableTyping,
      dailyMinutes,
      sideTrackDailyMinutes: hasSideTrack ? sideTrackDailyMinutes : 0,
      studyDaysPerWeek,
      sideTrackSubjects: sideNames,
      totalPlannedDays: activeDays,
      depth,
      phases: evaluation.phases,
    };

    completeOnboardingWizard({
      workspaceName: goalName.trim() || 'My Study Plan',
      profile,
      totalDays: activeDays,
      examDateIso: finishDateIso,
      sourceFilename,
      subjects: subjects.map((s) => ({
        name: s.name.trim() || 'General',
        trackKind: s.trackKind,
        classMode: s.classMode,
        classCount: s.classCount,
        topics: s.topics
          .filter((tp) => tp.title.trim().length > 0)
          .map((tp) => ({
            title: tp.title.trim(),
            subtopics: tp.subtopics,
            estHours: tp.estHours,
            yieldMarks: tp.yieldMarks,
          })),
      })),
    });
    handleClose();
  };

  const groupedTemplates: ReadonlyArray<{ label: string; cat: TemplateCategory }> = [
    { label: 'COMPETITIVE EXAMS', cat: 'COMPETITIVE' },
    { label: 'COLLEGE & ACADEMIC', cat: 'COLLEGE' },
    { label: 'SKILLS & TECH', cat: 'SKILLS_TECH' },
  ];

  const isOverloaded =
    evaluation.feasibility === 'TIGHT' || evaluation.feasibility === 'OVERLOADED';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={canDismiss ? handleClose : undefined}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.headerTop}>
              {step > 1 ? (
                <Pressable
                  onPress={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
                  accessibilityLabel="Previous step"
                  style={styles.iconBtn}
                >
                  <ArrowLeft size={20} strokeWidth={2.2} color={t.fg} />
                </Pressable>
              ) : (
                <Text style={[styles.wordmark, { color: t.fg }]}>KUON</Text>
              )}

              <Text style={[TYPE.label, { color: t.actionText }]}>
                STEP {step} OF 5
              </Text>

              {canDismiss ? (
                <Pressable
                  onPress={handleClose}
                  accessibilityLabel="Skip setup"
                  style={styles.skipBtn}
                >
                  {step === 1 ? (
                    <Text style={[TYPE.label, { color: t.inkMuted }]}>SKIP</Text>
                  ) : (
                    <X size={20} strokeWidth={2} color={t.fg} />
                  )}
                </Pressable>
              ) : (
                <View style={styles.iconBtn} />
              )}
            </View>
            <ProgressSegments states={stepStates} height={5} />
          </View>

          <ScrollView
            style={styles.flex1}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* === STEP 1: TARGET & SIDE TRACKS === */}
            {step === 1 ? (
              <View style={styles.stepWrap}>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>
                  WHAT ARE YOU TARGETING?
                </Text>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Works for any exam, college semester, or skill — and you can combine tracks.
                </Text>

                {/* Compact Profile & Avatar Setup */}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                  <UserAvatar profile={userProfile} size={46} />
                  <TextInput
                    value={userProfile.displayName === 'Student' ? '' : userProfile.displayName}
                    onChangeText={(txt) => updateUserProfile({ displayName: txt || 'Student' })}
                    placeholder="Your name (optional)"
                    placeholderTextColor={t.inkMuted}
                    accessibilityLabel="Your name"
                    returnKeyType="next"
                    style={[
                      styles.input,
                      { flex: 1, borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                    ]}
                  />
                  <OutlineButton
                    label="Photo"
                    height={46}
                    onPress={async () => {
                      const res = await pickAndCropAvatarPhoto();
                      if (res.status === 'ok') {
                        updateUserProfile({ avatarKind: 'PHOTO', avatarPhotoUri: res.uri });
                      } else if (res.status === 'denied') {
                        showKuonAlert(
                          'Photo permission needed',
                          'Allow Photos access in Android Settings or pick a built-in avatar.',
                        );
                      }
                    }}
                  />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }}>
                  {AVATAR_PRESETS.map((p) => {
                    const selected =
                      userProfile.avatarKind === 'PRESET' && userProfile.avatarPresetId === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => undefined);
                          updateUserProfile({ avatarKind: 'PRESET', avatarPresetId: p.id });
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Avatar ${p.label ?? p.id}`}
                        style={{
                          padding: 2,
                          borderWidth: 2,
                          borderRadius: RADIUS.control,
                          borderColor: selected ? t.actionFill : 'transparent',
                        }}
                      >
                        <PresetAvatarArt presetId={p.id} size={36} />
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ gap: 4 }}>
                  <TextInput
                    value={goalName}
                    onChangeText={setGoalName}
                    placeholder="Your target name"
                    placeholderTextColor={t.inkMuted}
                    accessibilityLabel="Target name"
                    returnKeyType="next"
                    style={[
                      styles.input,
                      { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                    ]}
                  />
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    Examples: Semester 5, GATE CS, SSC CGL, DSA
                  </Text>
                </View>

                <Segmented
                  options={GOAL_CAT_OPTIONS}
                  value={goalCategory}
                  onChange={applyCategoryDefaults}
                />

                <SectionRule label="ADD OPTIONAL SIDE TRACKS" topSpacing={12} />
                <View style={styles.chipWrap}>
                  {SIDE_TRACK_TEMPLATES.map((tpl) => {
                    const active = selectedSideIds.includes(tpl.id);
                    return (
                      <Pressable
                        key={tpl.id}
                        onPress={() => toggleSideTrack(tpl)}
                        style={[
                          styles.chip,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                          {active ? '✓ ' : '+ '}
                          {tpl.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ gap: 4 }}>
                  <View style={styles.rowGap}>
                    <TextInput
                      value={customSideInput}
                      onChangeText={setCustomSideInput}
                      placeholder="Side track name"
                      placeholderTextColor={t.inkMuted}
                      accessibilityLabel="Custom side track name"
                      returnKeyType="done"
                      style={[
                        styles.inputSmall,
                        styles.flex1,
                        { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                      ]}
                    />
                    <OutlineButton
                      label="Add"
                      height={48}
                      onPress={handleAddCustomSideTrack}
                    />
                  </View>
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    Examples: Typing, SQL, German
                  </Text>
                </View>

                <Pressable
                  onPress={() => setShowTemplates((v) => !v)}
                  style={[styles.drawerToggle, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}
                >
                  <Text style={[TYPE.label, { color: t.actionText }]}>
                    {selectedTemplateId
                      ? `TEMPLATE: ${goalName.toUpperCase()}`
                      : 'OR START FROM A TEMPLATE'}
                  </Text>
                  {showTemplates ? (
                    <ChevronUp size={18} strokeWidth={2} color={t.actionText} />
                  ) : (
                    <ChevronDown size={18} strokeWidth={2} color={t.actionText} />
                  )}
                </Pressable>

                {showTemplates ? (
                  <View style={styles.tplDrawer}>
                    {groupedTemplates.map((grp) => (
                      <View key={grp.cat} style={styles.tplGroup}>
                        <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 6 }]}>
                          {grp.label}
                        </Text>
                        {UNIVERSAL_TEMPLATES.filter((x) => x.category === grp.cat).map((tpl) => {
                          const active = selectedTemplateId === tpl.id;
                          return (
                            <Pressable
                              key={tpl.id}
                              onPress={() => applyTemplate(tpl)}
                              style={[
                                styles.tplRow,
                                {
                                  borderBottomColor: t.hairline,
                                  backgroundColor: active ? t.plane : t.bg,
                                },
                              ]}
                            >
                              <View style={styles.flex1}>
                                <Text style={[TYPE.body, { color: t.fg }]}>{tpl.name}</Text>
                                <Text style={[TYPE.meta, { color: t.inkMuted }]}>{tpl.tagline}</Text>
                              </View>
                              <Text style={[TYPE.label, { color: active ? t.actionText : t.inkMuted }]}>
                                {active ? 'SELECTED' : 'USE'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                ) : null}

                {selectedTemplateId && subjects.length > 0 ? (
                  <PrimaryButton
                    label="Quick start with template"
                    onPress={() => setStep(5)}
                  />
                ) : null}
              </View>
            ) : null}

            {/* === STEP 2: YOUR SYLLABUS === */}
            {step === 2 ? (
              <View style={styles.stepWrap}>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>
                  BRING YOUR SYLLABUS
                </Text>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Upload Word or text, paste directly from any PDF, or build manually. 100% offline.
                </Text>

                {subjects.some((s) => s.trackKind === 'PRIMARY') ? (
                  <View
                    style={[
                      styles.readyBand,
                      { backgroundColor: t.plane, borderLeftColor: t.actionFill },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      SYLLABUS READY · {subjects.length} SUBJECTS · {rec.effort.totalTopics} TOPICS
                    </Text>
                    <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                      Tap Continue to review, or upload/paste below to replace primary subjects.
                    </Text>
                  </View>
                ) : null}

                <OutlineButton
                  label={loadingFile ? 'Reading file...' : 'Upload Word / Text (.docx, .txt, .md, .csv)'}
                  variant="action"
                  height={56}
                  icon={<Upload size={18} strokeWidth={2.2} color={t.actionText} />}
                  onPress={handlePickFile}
                />

                <SectionRule label="OR PASTE SYLLABUS TEXT" topSpacing={10} />
                <View style={styles.sampleRow}>
                  <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
                    Have a PDF? Open it, Select All → Copy, then paste here.
                  </Text>
                  <Pressable
                    onPress={() => {
                      const key =
                        goalCategory === 'SEMESTER'
                          ? 'SEMESTER'
                          : goalCategory === 'TECH_SKILL'
                            ? 'TECH_SKILL'
                            : 'COMPETITIVE';
                      setRawText(SAMPLE_SYLLABUS_TEXTS[key]);
                    }}
                    style={[styles.miniChip, { borderColor: t.actionText }]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText, fontSize: 10.5 }]}>
                      TRY SAMPLE
                    </Text>
                  </Pressable>
                </View>

                <TextInput
                  value={rawText}
                  onChangeText={setRawText}
                  multiline
                  textAlignVertical="top"
                  accessibilityLabel="Paste syllabus text"
                  returnKeyType="done"
                  placeholder={`Unit 1 — Operating Systems\n1.1 Processes & Threads: PCB, Scheduling\n1.2 Deadlocks (4 hrs)`}
                  placeholderTextColor={t.inkMuted}
                  style={[
                    styles.textArea,
                    { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                  ]}
                />

                <View style={styles.rowGap}>
                  <PrimaryButton
                    label="Parse text"
                    icon={<FileText size={16} strokeWidth={2.2} color={t.onFill} />}
                    onPress={handleParseText}
                    style={styles.flex1}
                  />
                  <OutlineButton
                    label="Build manually"
                    height={GRID.ctaHeight}
                    onPress={() => {
                      if (!subjects.some((s) => s.trackKind === 'PRIMARY')) {
                        const blank: WizardSubject = {
                          id: nextUid('sub'),
                          name: 'Subject 1',
                          trackKind: 'PRIMARY',
                          classMode: false,
                          classCount: 30,
                          topics: [{ id: nextUid('tp'), title: 'Topic 1', subtopics: [], estHours: 1.5 }],
                        };
                        setSubjects((prev) => [blank, ...prev]);
                        setExpandedSubId(blank.id);
                      }
                      setStep(3);
                    }}
                    style={styles.flex1}
                  />
                </View>
              </View>
            ) : null}

            {/* === STEP 3: REVIEW & DEPTH === */}
            {step === 3 ? (
              <View style={styles.stepWrap}>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>
                  REVIEW & DEPTH
                </Text>

                <View style={[styles.summaryStrip, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  <Text style={[TYPE.label, { color: t.fg }]}>
                    {subjects.length} SUBJECTS · {rec.effort.totalTopics} TOPICS · {rec.effort.totalSubtopics} SUBTOPICS · ~{rec.effort.totalPlannedHours}H
                  </Text>
                </View>

                <Text style={[TYPE.label, { color: t.inkMuted }]}>SYLLABUS DEPTH</Text>
                <Segmented options={DEPTH_OPTIONS} value={depth} onChange={setDepth} />

                <SectionRule label="SUBJECTS & TOPICS" topSpacing={10} />
                {subjects.map((sub) => {
                  const isExpanded = expandedSubId === sub.id;
                  return (
                    <View key={sub.id} style={[styles.subCard, { borderBottomColor: t.hairline }]}>
                      <View style={styles.subHeader}>
                        <Pressable
                          onPress={() => setExpandedSubId(isExpanded ? null : sub.id)}
                          style={styles.flex1}
                        >
                          <Text style={[TYPE.body, { color: t.fg }]}>{sub.name}</Text>
                          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                            {sub.classMode
                              ? `${sub.classCount} classes (Class Mode)`
                              : `${sub.topics.length} topics`}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            setSubjects((prev) =>
                              prev.map((s) =>
                                s.id === sub.id
                                  ? { ...s, trackKind: s.trackKind === 'PRIMARY' ? 'SIDE' : 'PRIMARY' }
                                  : s,
                              ),
                            )
                          }
                          style={[
                            styles.trackBadge,
                            {
                              borderColor: sub.trackKind === 'SIDE' ? t.nowText : t.actionText,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              TYPE.label,
                              {
                                fontSize: 10,
                                color: sub.trackKind === 'SIDE' ? t.nowText : t.actionText,
                              },
                            ]}
                          >
                            {sub.trackKind}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => setSubjects((prev) => prev.filter((s) => s.id !== sub.id))}
                          accessibilityLabel={`Remove ${sub.name}`}
                          style={styles.smallIconBtn}
                        >
                          <Trash2 size={16} strokeWidth={2} color={t.nowText} />
                        </Pressable>
                      </View>

                      {isExpanded ? (
                        <View style={styles.subExpanded}>
                          <TextInput
                            value={sub.name}
                            onChangeText={(name) =>
                              setSubjects((prev) =>
                                prev.map((s) => (s.id === sub.id ? { ...s, name } : s)),
                              )
                            }
                            style={[
                              styles.inputSmall,
                              { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                            ]}
                          />
                          <View style={styles.rowGap}>
                            <OutlineButton
                              label={sub.classMode ? 'Class Mode: ON' : 'Class Mode: OFF'}
                              variant={sub.classMode ? 'action' : 'default'}
                              height={40}
                              onPress={() =>
                                setSubjects((prev) =>
                                  prev.map((s) =>
                                    s.id === sub.id ? { ...s, classMode: !s.classMode } : s,
                                  ),
                                )
                              }
                            />
                            {sub.classMode ? (
                              <TextInput
                                value={String(sub.classCount)}
                                onChangeText={(v) =>
                                  setSubjects((prev) =>
                                    prev.map((s) =>
                                      s.id === sub.id
                                        ? { ...s, classCount: Math.max(1, parseInt(v, 10) || 1) }
                                        : s,
                                    ),
                                  )
                                }
                                keyboardType="number-pad"
                                style={[
                                  styles.inputSmall,
                                  { width: 84, borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                                ]}
                              />
                            ) : null}
                          </View>

                          {!sub.classMode ? (
                            <>
                              {sub.topics.map((tp) => (
                                <View key={tp.id} style={styles.topicEditRow}>
                                  <TextInput
                                    value={tp.title}
                                    onChangeText={(title) =>
                                      setSubjects((prev) =>
                                        prev.map((s) =>
                                          s.id === sub.id
                                            ? {
                                                ...s,
                                                topics: s.topics.map((x) =>
                                                  x.id === tp.id ? { ...x, title } : x,
                                                ),
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                    style={[
                                      styles.inputSmall,
                                      styles.flex1,
                                      { borderColor: t.hairline, color: t.fg, backgroundColor: t.bg },
                                    ]}
                                  />
                                  <Pressable
                                    onPress={() =>
                                      setSubjects((prev) =>
                                        prev.map((s) =>
                                          s.id === sub.id
                                            ? { ...s, topics: s.topics.filter((x) => x.id !== tp.id) }
                                            : s,
                                        ),
                                      )
                                    }
                                    style={styles.smallIconBtn}
                                  >
                                    <X size={15} strokeWidth={2} color={t.inkMuted} />
                                  </Pressable>
                                </View>
                              ))}
                              <OutlineButton
                                label="+ Add Topic"
                                height={40}
                                onPress={() =>
                                  setSubjects((prev) =>
                                    prev.map((s) =>
                                      s.id === sub.id
                                        ? {
                                            ...s,
                                            topics: [
                                              ...s.topics,
                                              { id: nextUid('tp'), title: 'New topic', subtopics: [], estHours: 1.5 },
                                            ],
                                          }
                                        : s,
                                    ),
                                  )
                                }
                              />
                            </>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}

                <OutlineButton
                  label="Add Subject"
                  icon={<Plus size={16} strokeWidth={2.2} color={t.fg} />}
                  onPress={() => {
                    const s: WizardSubject = {
                      id: nextUid('sub'),
                      name: `Subject ${subjects.length + 1}`,
                      trackKind: 'PRIMARY',
                      classMode: false,
                      classCount: 30,
                      topics: [{ id: nextUid('tp'), title: 'Topic 1', subtopics: [], estHours: 1.5 }],
                    };
                    setSubjects((prev) => [...prev, s]);
                    setExpandedSubId(s.id);
                  }}
                />
              </View>
            ) : null}

            {/* === STEP 4: OPTIMAL TIME & HORIZON === */}
            {step === 4 ? (
              <View style={styles.stepWrap}>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>
                  HOW LONG TO COVER?
                </Text>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Estimated from {rec.effort.totalTopics} topics + {rec.effort.totalSubtopics} subtopics (~{rec.effort.totalPlannedHours}h incl. revision).
                </Text>

                <Text style={[TYPE.label, { color: t.inkMuted }]}>DAILY STUDY TIME</Text>
                <View style={styles.chipWrap}>
                  {DAILY_MINS_CHIPS.map((m) => {
                    const active = dailyMinutes === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setDailyMinutes(m)}
                        style={[
                          styles.chip,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                          {m / 60}H
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {hasSideTrack ? (
                  <>
                    <Text style={[TYPE.label, { color: t.inkMuted }]}>SIDE TRACK DAILY SPLIT</Text>
                    <View style={styles.chipWrap}>
                      {SIDE_MINS_CHIPS.map((m) => {
                        const active = sideTrackDailyMinutes === m;
                        return (
                          <Pressable
                            key={m}
                            onPress={() => setSideTrackDailyMinutes(m)}
                            style={[
                              styles.chip,
                              {
                                borderColor: active ? t.nowFill : t.controlOutline,
                                backgroundColor: active ? t.nowFill : t.bg,
                              },
                            ]}
                          >
                            <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                              {m}M
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}

                <Segmented
                  options={DAYS_PER_WEEK_OPTIONS}
                  value={String(studyDaysPerWeek) as '5' | '6' | '7'}
                  onChange={(v) => setStudyDaysPerWeek(Number(v) as 5 | 6 | 7)}
                />

                <SectionRule label="RECOMMENDED FOR YOUR SYLLABUS" topSpacing={10} />
                <View style={styles.tierList}>
                  {rec.tiers.map((tier) => {
                    const active = activeDays === tier.days;
                    const isOpt = tier.id === 'OPTIMAL';
                    return (
                      <Pressable
                        key={tier.id}
                        onPress={() => {
                          setChosenDays(tier.days);
                          setExamDateDraft(addDays(todayIso, tier.days - 1));
                        }}
                        style={[
                          styles.tierRow,
                          {
                            borderColor: active ? t.actionFill : t.hairline,
                            backgroundColor: active ? t.actionFill : t.plane,
                          },
                        ]}
                      >
                        <View style={styles.flex1}>
                          <Text
                            style={[
                              TYPE.label,
                              { color: active ? t.onFill : isOpt ? t.actionText : t.inkMuted },
                            ]}
                          >
                            {tier.label}
                            {isOpt ? ' · RECOMMENDED' : ''}
                          </Text>
                          <Text
                            style={[
                              TYPE.meta,
                              { color: active ? 'rgba(255,255,255,0.86)' : t.inkMuted, marginTop: 2 },
                            ]}
                          >
                            {tier.summary}
                          </Text>
                        </View>
                        <Text
                          style={[
                            TYPE.numeral,
                            { color: active ? t.onFill : t.fg, fontSize: 30, lineHeight: 32 },
                          ]}
                        >
                          {tier.days}D
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[TYPE.label, { color: t.inkMuted }]}>OR PICK / ENTER EXACT DAYS</Text>
                <View style={styles.chipWrap}>
                  {QUICK_HORIZON_CHIPS.map((c) => {
                    const active = activeDays === c.days;
                    return (
                      <Pressable
                        key={c.days}
                        onPress={() => {
                          setChosenDays(c.days);
                          setExamDateDraft(addDays(todayIso, c.days - 1));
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
                          {c.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.rowGap}>
                  <View style={styles.flex1}>
                    <Text style={[TYPE.meta, { color: t.inkMuted, marginBottom: 4 }]}>
                      Exact days (7–365)
                    </Text>
                    <TextInput
                      value={String(activeDays)}
                      onChangeText={(v) => {
                        const n = parseInt(v, 10);
                        if (Number.isFinite(n) && n >= 1 && n <= 365) {
                          setChosenDays(n);
                          setExamDateDraft(addDays(todayIso, Math.max(0, n - 1)));
                        }
                      }}
                      keyboardType="number-pad"
                      style={[
                        styles.inputSmall,
                        { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                      ]}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[TYPE.meta, { color: t.inkMuted, marginBottom: 4 }]}>
                      Finish date (YYYY-MM-DD)
                    </Text>
                    <TextInput
                      value={examDateDraft || finishDateIso}
                      onChangeText={(val) => {
                        setExamDateDraft(val);
                        if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
                          const d = diffDays(todayIso, val.trim() as StudyDate) + 1;
                          if (d >= 7 && d <= 365) setChosenDays(d);
                        }
                      }}
                      placeholder="2027-02-24"
                      placeholderTextColor={t.inkMuted}
                      accessibilityLabel="Exam date"
                      returnKeyType="done"
                      style={[
                        styles.inputSmall,
                        { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                      ]}
                    />
                  </View>
                </View>

                {/* Live 3-Phase Bar */}
                <View style={[styles.phaseBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                  <View style={styles.phaseBar}>
                    <View
                      style={{
                        flex: evaluation.phases.coverageDays,
                        height: 8,
                        backgroundColor: t.actionFill,
                      }}
                    />
                    <View
                      style={{
                        flex: evaluation.phases.consolidationDays,
                        height: 8,
                        backgroundColor: t.railAccent,
                      }}
                    />
                    <View
                      style={{
                        flex: evaluation.phases.taperDays,
                        height: 8,
                        backgroundColor: t.nowFill,
                      }}
                    />
                  </View>
                  <Text style={[TYPE.label, { color: t.fg, marginTop: 8 }]}>
                    COVER {evaluation.phases.coverageDays}D · REVISE/MOCK {evaluation.phases.consolidationDays}D · TAPER {evaluation.phases.taperDays}D
                  </Text>
                  <Text
                    style={[
                      TYPE.bodyMuted,
                      { color: isOverloaded ? t.nowText : t.inkMuted, marginTop: 4 },
                    ]}
                  >
                    {evaluation.note}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* === STEP 5: APP MODULES & LAUNCH === */}
            {step === 5 ? (
              <View style={styles.stepWrap}>
                <Text style={[TYPE.screenTitle, { color: t.fg }]}>
                  CUSTOMIZE YOUR APP
                </Text>
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Turn off tools you do not need so Kuon stays focused and clutter-free.
                </Text>

                {[
                  {
                    label: 'Weekly Mocks & Error Review',
                    sub: 'Places timed mock + review days into your plan',
                    on: enableMocks,
                    toggle: () => setEnableMocks((v) => !v),
                  },
                  {
                    label: 'Speed Maths & Reasoning Drills',
                    sub: 'Fast calculation & reasoning tab for aptitude exams',
                    on: enableSpeedDrills,
                    toggle: () => setEnableSpeedDrills((v) => !v),
                  },
                  {
                    label: 'Typing Score Log',
                    sub: 'Save WPM & accuracy scores from external typing sites',
                    on: enableTyping,
                    toggle: () => setEnableTyping((v) => !v),
                  },
                ].map((item) => (
                  <Pressable
                    key={item.label}
                    onPress={item.toggle}
                    style={[styles.switchRow, { borderBottomColor: t.hairline }]}
                  >
                    <View style={styles.flex1}>
                      <Text style={[TYPE.body, { color: t.fg }]}>{item.label}</Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>{item.sub}</Text>
                    </View>
                    <View
                      style={[
                        styles.togglePill,
                        {
                          borderColor: item.on ? t.actionFill : t.controlOutline,
                          backgroundColor: item.on ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: item.on ? t.onFill : t.fg }]}>
                        {item.on ? 'ON' : 'OFF'}
                      </Text>
                    </View>
                  </Pressable>
                ))}

                <SectionRule label="PLAN BLUEPRINT" topSpacing={14} />
                <View style={[styles.ledger, { borderColor: t.fg, backgroundColor: t.plane }]}>
                  <Text style={[TYPE.title, { color: t.fg }]}>{goalName || 'My Study Plan'}</Text>
                  <Text style={[TYPE.label, { color: t.actionText, marginTop: 4 }]}>
                    {activeDays} DAYS · FINISH {finishDateIso} · {(dailyMinutes / 60).toFixed(1)}H / DAY
                  </Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 6 }]}>
                    {day1Preview.primaryTopicsScheduled + day1Preview.sideTopicsScheduled} topics scheduled (zero dropped) · {day1Preview.totalBlocks} total study & revision blocks.
                  </Text>
                </View>

                <SectionRule label="YOUR DAY 1 PREVIEW" topSpacing={12} />
                {day1Preview.day1Preview.map((blk) => (
                  <View key={blk.id} style={[styles.previewRow, { borderBottomColor: t.hairline }]}>
                    <Text style={[TYPE.numeral, { fontSize: 22, lineHeight: 24, width: 48, color: t.fg }]}>
                      {blk.mins}m
                    </Text>
                    <View style={styles.flex1}>
                      <Text
                        style={[
                          TYPE.label,
                          { color: blk.track_kind === 'SIDE' ? t.nowText : t.actionText, fontSize: 10 },
                        ]}
                      >
                        {blk.track_kind === 'SIDE' ? `SIDE · ${blk.subject}` : blk.subject}
                      </Text>
                      <Text style={[TYPE.bodyMuted, { color: t.fg }]}>{blk.title}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>

          {/* Sticky Footer CTA */}
          <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
            {step < 5 ? (
              <PrimaryButton
                label="Continue"
                size="lg"
                icon={<ArrowRight size={18} strokeWidth={2.2} color={t.onFill} />}
                onPress={handleNext}
              />
            ) : (
              <PrimaryButton
                label="Build my plan"
                size="lg"
                icon={<Check size={20} strokeWidth={2.4} color={t.onFill} />}
                onPress={handleBuild}
              />
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleThick,
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  wordmark: {
    fontFamily: FONTS.condensed,
    fontSize: 22,
    letterSpacing: 2.2,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  skipBtn: {
    minWidth: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 18,
    paddingBottom: 32,
  },
  stepWrap: {
    gap: 12,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    height: 52,
    fontFamily: FONTS.semibold,
    fontSize: 16,
  },
  inputSmall: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  textArea: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 168,
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChip: {
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  drawerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: GRID.ruleHair,
    borderBottomWidth: GRID.ruleHair,
    marginTop: 6,
  },
  tplDrawer: {
    gap: 14,
  },
  tplGroup: {
    gap: 4,
  },
  tplRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  readyBand: {
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryStrip: {
    borderWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  subCard: {
    borderBottomWidth: GRID.ruleHair,
    paddingVertical: 12,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackBadge: {
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subExpanded: {
    marginTop: 10,
    gap: 8,
  },
  topicEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tierList: {
    gap: 8,
  },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  phaseBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    marginTop: 4,
  },
  phaseBar: {
    flexDirection: 'row',
    gap: 2,
    overflow: 'hidden',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
    gap: 12,
  },
  togglePill: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    width: 58,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledger: {
    borderWidth: GRID.ruleThick,
    padding: 14,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleThick,
  },
});
