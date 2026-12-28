import React, { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  ProgressSegments,
  SectionRule,
  Segmented,
  Sheet,
  Stamp,
  type SegmentState,
} from '../../components/primitives';
import { SwissSwipeBlock, type MeasuredRect } from '../../components/SwissSwipeBlock';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { LogStudiedSheet } from '../../components/subjects/LogStudiedSheet';
import { DailyNotesSheet } from '../../components/subjects/DailyNotesSheet';
import { OverdueRecoverySheet } from '../../components/today/OverdueRecoverySheet';
import { FinishClassTestSheet } from '../../components/nursing/FinishClassTestSheet';
import {
  getClassTestDaysUntil,
  isClassTestBlock,
  isClassTestEndedPromptDue,
} from '../../core/nursing/classTestMode';
import { WorkspaceSwitcherSheet } from '../../components/today/WorkspaceSwitcherSheet';
import { TopicWrapSheet } from '../../components/today/TopicWrapSheet';
import { detectFinalPartInfo, parsePartTag } from '../../core/topicContinuity';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../../components/primitives/SimpleCalendarPicker';
import { sortPendingDayBlocks } from '../../core/partialCompletion';
import { UserAvatar } from '../../components/profile/AvatarArtwork';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { previewSfxBurst } from '../../core/native/sfxAndPdf';
import {
  previewBackupPayload,
  type BackupPreviewSummary,
} from '../../core/backup/sqliteBackup';
import { computeBlockLiveProgress } from '../../core/dayScale';
import { router, useFocusEffect } from 'expo-router';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import {
  computeMilestoneProgress,
  MILESTONE_KIND_LABELS,
} from '../../core/nursing/examSlicer';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { findAffectedWorkspacesForTopicReset } from '../../core/resetSafety';
import { auditSyllabusCoverage, computeTopicProgress, parseStringList } from '../../core/trustAudit';
import { setPref, getPref, type DbStudyBlockRow } from '../../db/repository';
import {
  cancelStudyReminders,
  enableStudyReminders,
} from '../../core/native/studyReminders';
import { useExamStore } from '../../stores/useExamStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { buildSubtopicRevisionBlocks } from '../../core/syllabusIntelligence/revisionAdapter';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import {
  FONTS,
  GRID,
  MOTION,
  RADIUS,
  TYPE,
  type SwissThemeMode,
} from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

function formatDayLabel(startDate: string | null | undefined, dayIndex: number): string {
  const base = (
    startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
      ? startDate
      : getLogicalStudyDate(Date.now())
  ) as StudyDate;
  const iso = addDays(base, Math.max(0, dayIndex - 1));
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

const THEME_OPTIONS: ReadonlyArray<{ value: SwissThemeMode; label: string }> = [
  { value: 'SYSTEM', label: 'AUTO' },
  { value: 'LIGHT', label: 'LIGHT' },
  { value: 'MIDNIGHT', label: 'NAVY' },
  { value: 'AMOLED', label: 'BLACK' },
];

export default function TodayScreen() {
  const t = useTokens();
  const theme = useExamStore((s) => s.theme);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const startsInDays = useExamStore((s) => s.startsInDays);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const examMilestones = useExamStore((s) => s.examMilestones);

  const setTheme = useExamStore((s) => s.setTheme);
  const setActiveWorkspace = useExamStore((s) => s.setActiveWorkspace);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const syncTodayDay = useExamStore((s) => s.syncTodayDay);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const applyTopicWrap = useExamStore((s) => s.applyTopicWrap);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addSubtopicToTopic = useExamStore((s) => s.addSubtopicToTopic);
  const pushBlockToTomorrow = useExamStore((s) => s.pushBlockToTomorrow);
  const moveBlockToDay = useExamStore((s) => s.moveBlockToDay);
  const addTopicToDay = useExamStore((s) => s.addTopicToDay);
  const createCustomWorkspace = useExamStore((s) => s.createCustomWorkspace);
  const deleteCustomWorkspace = useExamStore((s) => s.deleteCustomWorkspace);
  const recoverOverdueBlocks = useExamStore((s) => s.recoverOverdueBlocks);
  const setWorkspaceStartDate = useExamStore((s) => s.setWorkspaceStartDate);
  const takeRestDay = useExamStore((s) => s.takeRestDay);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);
  const clearUpcomingPlan = useExamStore((s) => s.clearUpcomingPlan);
  const resetWorkspaceProgress = useExamStore((s) => s.resetWorkspaceProgress);
  const eraseAllUserData = useExamStore((s) => s.eraseAllUserData);
  const openSetupWizard = useExamStore((s) => s.openSetupWizard);
  const userProfile = useExamStore((s) => s.userProfile);

  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const drainingClockEnabled = useSakugaStore((s) => s.drainingClockEnabled);
  const dayToScaleEnabled = useSakugaStore((s) => s.dayToScaleEnabled);
  const setSakugaEnabled = useSakugaStore((s) => s.setSakugaEnabled);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const setDrainingClockEnabled = useSakugaStore((s) => s.setDrainingClockEnabled);
  const setDayToScaleEnabled = useSakugaStore((s) => s.setDayToScaleEnabled);
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const activeTimerBanner = useExamStore((s) => s.activeTimerBanner);
  const [liveNowMs, setLiveNowMs] = useState(Date.now());

  useEffect(() => {
    if (!activeTimerBanner?.running) return;
    const id = setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeTimerBanner?.running]);

  const [showSwitcher, setShowSwitcher] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showOverdueSheet, setShowOverdueSheet] = useState(false);
  const [showFinishTestSheet, setShowFinishTestSheet] = useState(false);
  const [dismissedTestPromptId, setDismissedTestPromptId] = useState<string | null>(null);
  const [showPickFromSyllabus, setShowPickFromSyllabus] = useState(false);
  const openFocus = useModalHostStore((s) => s.openFocus);
  const openAddStudy = useModalHostStore((s) => s.openAddStudy);
  const openExamSheet = useModalHostStore((s) => s.openExamSheet);
  const openProfile = useModalHostStore((s) => s.openProfile);
  const openImport = useModalHostStore((s) => s.openImport);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);
  const [doneExpanded, setDoneExpanded] = useState(false);
  const [queueExpanded, setQueueExpanded] = useState(false);
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [wsStartDraft, setWsStartDraft] = useState('');
  const [showLogStudied, setShowLogStudied] = useState(false);
  const [showDailyNotes, setShowDailyNotes] = useState(false);
  const [wrapPrompt, setWrapPrompt] = useState<{
    blockId: string;
    topicId: string | null;
    topicTitle: string;
    subject: string;
    partLabel: string | null;
    isFinalPart: boolean;
  } | null>(null);
  const [logOffer, setLogOffer] = useState<{
    blockId: string;
    topicId: string | null;
    topicTitle: string;
    subject: string;
    partLabel: string | null;
  } | null>(null);
  const logOfferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [remindersEnabled, setRemindersEnabled] = useState(
    () => getPref('study_reminders_enabled', '0') === '1',
  );
  const [newBlankName, setNewBlankName] = useState('');
  const [backupDraft, setBackupDraft] = useState('');
  const [showPasteBackup, setShowPasteBackup] = useState(false);
  const [showEraseConfirm, setShowEraseConfirm] = useState(false);
  const [eraseConfirmText, setEraseConfirmText] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    raw: string;
    sourceLabel: string;
    preview: BackupPreviewSummary;
  } | null>(null);

  const pendingCutTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  useEffect(() => {
    const timers = pendingCutTimersRef.current;
    return () => {
      for (const id of timers.values()) clearTimeout(id);
      timers.clear();
      if (logOfferTimerRef.current) clearTimeout(logOfferTimerRef.current);
    };
  }, []);

  const [blockEditor, setBlockEditor] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    block: DbStudyBlockRow | null;
  }>({ visible: false, mode: 'CREATE', block: null });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsSubjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const todayIso = getLogicalStudyDate(Date.now());
  const lastStudyDateRef = useRef(todayIso);
  const dateLabel = formatDayLabel(ws?.start_date, selectedDayIndex);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const currentIso = getLogicalStudyDate(Date.now());
        if (currentIso !== lastStudyDateRef.current) {
          lastStudyDateRef.current = currentIso;
          syncTodayDay(Date.now(), true);
        } else {
          syncTodayDay(Date.now(), false);
        }
      }
    });
    return () => sub.remove();
  }, [syncTodayDay]);

  const audit = useMemo(
    () =>
      auditSyllabusCoverage({
        workspace: ws,
        topics: canonicalTopics,
        workspaceTopics,
        blocks: studyBlocks,
        currentDayIndex: todayDayIndex,
        todayIso,
      }),
    [ws, canonicalTopics, workspaceTopics, studyBlocks, todayDayIndex, todayIso],
  );

  const activeProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const activeClassTestMode = isNursingWorkspaceProfile(activeProfile)
    ? activeProfile.activeClassTestMode ?? null
    : null;

  const dayBlocks = useMemo(
    () =>
      studyBlocks.filter((b) => {
        if (b.workspace_id !== activeWorkspaceId || b.day_index !== selectedDayIndex) return false;
        if (activeClassTestMode) return isClassTestBlock(b, activeClassTestMode.milestoneId);
        return true;
      }),
    [studyBlocks, activeWorkspaceId, selectedDayIndex, activeClassTestMode],
  );

  const pendingBlocks = useMemo(
    () => sortPendingDayBlocks(dayBlocks.filter((b) => b.status === 'PENDING')),
    [dayBlocks],
  );
  const doneBlocks = useMemo(
    () => dayBlocks.filter((b) => b.status === 'DONE'),
    [dayBlocks],
  );

  const nextBlock = pendingBlocks[0] ?? null;
  const queuedBlocks = pendingBlocks.slice(1);
  const visibleQueuedBlocks = queueExpanded ? queuedBlocks : queuedBlocks.slice(0, 3);
  const hiddenQueuedCount = Math.max(0, queuedBlocks.length - visibleQueuedBlocks.length);
  const totalMins = dayBlocks.reduce((sum, b) => sum + b.mins, 0);
  const isUpcomingDay = selectedDayIndex > todayDayIndex;
  const dayCleared = !isUpcomingDay && dayBlocks.length > 0 && pendingBlocks.length === 0;

  const segmentStates: SegmentState[] = useMemo(() => {
    const states: SegmentState[] = [];
    for (let i = 0; i < doneBlocks.length; i++) states.push('done');
    if (nextBlock) states.push('now');
    for (let i = 0; i < queuedBlocks.length; i++) states.push('todo');
    return states;
  }, [doneBlocks.length, nextBlock, queuedBlocks.length]);

  const pickableTopics = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linkIds.has(ct.id) && ct.skipped !== 1)
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const isProfileLocked = Boolean(activeProfile.profileLocked);
  const showTypingShortcut = isProfileLocked
    ? Boolean(activeProfile.enabledModules?.typingLab)
    : true;

  const customWorkspaces = isProfileLocked
    ? workspaces.filter((w) => w.id === activeWorkspaceId)
    : workspaces.filter((w) => (w.is_custom ?? 0) === 1);
  const starterWorkspaces = isProfileLocked
    ? []
    : workspaces.filter((w) => (w.is_custom ?? 0) !== 1);

  const affectedResetWorkspaces = useMemo(
    () =>
      findAffectedWorkspacesForTopicReset({
        activeWorkspaceId,
        workspaces,
        workspaceTopics,
      }),
    [activeWorkspaceId, workspaces, workspaceTopics],
  );

  const planCompleteEarly = useMemo(() => {
    if (activeClassTestMode) return false;
    const wsBlks = studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId);
    const hasDone = wsBlks.some((b) => b.status === 'DONE');
    const pendingStudy = wsBlks.some(
      (b) => b.status === 'PENDING' && (b.block_kind ?? 'STUDY') === 'STUDY',
    );
    const hasUnfinishedTopics = pickableTopics.some(
      (tp) => !computeTopicProgress(tp).isStrictlyDone,
    );
    return hasDone && !pendingStudy && hasUnfinishedTopics;
  }, [activeClassTestMode, studyBlocks, activeWorkspaceId, pickableTopics]);

  const handleToggleDone = (blockId: string, _rowRect?: MeasuredRect) => {
    const blk = dayBlocks.find((b) => b.id === blockId);
    if (!blk) return;

    if (blk.status === 'PENDING' && sakugaEnabled) {
      const wrapInfo = detectFinalPartInfo(blk, useExamStore.getState().studyBlocks);
      // Local row slash plays for 249ms inside the owning row; commit reorder strictly after (260ms)
      const existing = pendingCutTimersRef.current.get(blockId);
      if (existing) clearTimeout(existing);
      const timerId = setTimeout(() => {
        pendingCutTimersRef.current.delete(blockId);
        const res = toggleBlockDone(blockId);
        if (blk.topic_id && blk.subtopic_id) {
          const subRow = useLearningStore
            .getState()
            .subtopics.find((x) => x.id === blk.subtopic_id);
          const revBlocks = buildSubtopicRevisionBlocks({
            workspaceId: blk.workspace_id,
            topicId: blk.topic_id,
            subtopicId: blk.subtopic_id,
            subject: blk.subject,
            title: subRow?.title ?? blk.title,
            completedOnDay: res.dayIndex,
            accuracyPct: subRow?.mastery_pct ?? null,
            existingBlocks: useExamStore.getState().studyBlocks,
            thresholds: useLearningStore.getState().thresholds,
          });
          if (revBlocks.length > 0) {
            useExamStore
              .getState()
              .replaceWorkspaceStudyBlocks(blk.workspace_id, [
                ...useExamStore.getState().studyBlocks.filter((b) => b.workspace_id === blk.workspace_id),
                ...revBlocks,
              ]);
          }
        }
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        const pt = parsePartTag(blk.title);
        const hasSubs =
          blk.topic_id !== null &&
          (blk.block_kind ?? 'STUDY') === 'STUDY' &&
          parseStringList(
            useExamStore.getState().canonicalTopics.find((ct) => ct.id === blk.topic_id)
              ?.subtopics_json,
          ).length > 0;
        if (wrapInfo.isFinalPart) {
          setLogOffer(null);
          setWrapPrompt({
            blockId: blk.id,
            topicId: blk.topic_id,
            topicTitle: wrapInfo.topicTitle,
            subject: blk.subject,
            partLabel: pt ? `Part ${pt.partNumber}/${pt.totalParts}` : null,
            isFinalPart: true,
          });
        } else if ((pt !== null && blk.topic_id !== null) || hasSubs) {
          useExamStore.getState().clearToast();
          setLogOffer({
            blockId: blk.id,
            topicId: blk.topic_id,
            topicTitle: wrapInfo.topicTitle,
            subject: blk.subject,
            partLabel: pt ? `Part ${pt.partNumber}/${pt.totalParts}` : null,
          });
          if (logOfferTimerRef.current) clearTimeout(logOfferTimerRef.current);
          logOfferTimerRef.current = setTimeout(() => setLogOffer(null), 5500);
        }
        if (res.allDayDone) {
          triggerSakuga({
            kind: 'DAY_CLEARED',
            nonce: Date.now(),
            dayNumber: res.dayIndex,
          });
        }
      }, MOTION.cutReorderDelayMs);
      pendingCutTimersRef.current.set(blockId, timerId);
    } else {
      const wrapInfo =
        blk.status === 'PENDING'
          ? detectFinalPartInfo(blk, useExamStore.getState().studyBlocks)
          : null;
      const res = toggleBlockDone(blockId);
      if (blk.status === 'PENDING' && blk.topic_id && blk.subtopic_id) {
        const subRow = useLearningStore
          .getState()
          .subtopics.find((x) => x.id === blk.subtopic_id);
        const revBlocks = buildSubtopicRevisionBlocks({
          workspaceId: blk.workspace_id,
          topicId: blk.topic_id,
          subtopicId: blk.subtopic_id,
          subject: blk.subject,
          title: subRow?.title ?? blk.title,
          completedOnDay: res.dayIndex,
          accuracyPct: subRow?.mastery_pct ?? null,
          existingBlocks: useExamStore.getState().studyBlocks,
          thresholds: useLearningStore.getState().thresholds,
        });
        if (revBlocks.length > 0) {
          useExamStore
            .getState()
            .replaceWorkspaceStudyBlocks(blk.workspace_id, [
              ...useExamStore.getState().studyBlocks.filter((b) => b.workspace_id === blk.workspace_id),
              ...revBlocks,
            ]);
        }
      }
      if (blk.status === 'PENDING') {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        const pt = parsePartTag(blk.title);
        const hasSubs =
          blk.topic_id !== null &&
          (blk.block_kind ?? 'STUDY') === 'STUDY' &&
          parseStringList(
            useExamStore.getState().canonicalTopics.find((ct) => ct.id === blk.topic_id)
              ?.subtopics_json,
          ).length > 0;
        if (wrapInfo?.isFinalPart) {
          setLogOffer(null);
          setWrapPrompt({
            blockId: blk.id,
            topicId: blk.topic_id,
            topicTitle: wrapInfo.topicTitle,
            subject: blk.subject,
            partLabel: pt ? `Part ${pt.partNumber}/${pt.totalParts}` : null,
            isFinalPart: true,
          });
        } else if (wrapInfo && ((pt !== null && blk.topic_id !== null) || hasSubs)) {
          useExamStore.getState().clearToast();
          setLogOffer({
            blockId: blk.id,
            topicId: blk.topic_id,
            topicTitle: wrapInfo.topicTitle,
            subject: blk.subject,
            partLabel: pt ? `Part ${pt.partNumber}/${pt.totalParts}` : null,
          });
          if (logOfferTimerRef.current) clearTimeout(logOfferTimerRef.current);
          logOfferTimerRef.current = setTimeout(() => setLogOffer(null), 5500);
        }
        if (res.allDayDone) {
          triggerSakuga({
            kind: 'DAY_CLEARED',
            nonce: Date.now(),
            dayNumber: res.dayIndex,
          });
        }
      }
    }
  };

  const handleStartFocus = (block: DbStudyBlockRow) => {
    openFocus({
      block,
      onFinishedBlock: (_id, allDayDone, dayIndex) => {
        scrollRef.current?.scrollTo({ y: 0, animated: true });
        if (allDayDone) {
          triggerSakuga({
            kind: 'DAY_CLEARED',
            nonce: Date.now(),
            dayNumber: dayIndex,
          });
        }
      },
    });
  };

  const handleCreateBlank = () => {
    const clean = newBlankName.trim();
    if (!clean) return;
    createCustomWorkspace(clean, ['General']);
    setNewBlankName('');
    setShowSwitcher(false);
  };

  const handleExportBackup = async () => {
    const raw = exportBackupJson();
    setBackupDraft(raw);
    try {
      const file = new FileSystem.File(FileSystem.Paths.cache, `kuon-backup-${todayIso}.json`);
      file.write(raw);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save Kuon backup file',
        });
        return;
      }
    } catch {
      // Fallback alert below.
    }
    showKuonAlert('Backup ready', 'Backup JSON is shown in the box below so you can copy it.');
  };

  const handlePickBackupFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const file = new FileSystem.File(asset.uri);
      const raw = await file.text();
      const check = previewBackupPayload(raw);
      if (!check.ok) {
        showKuonAlert('Invalid backup file', check.error);
        return;
      }
      setPendingRestore({
        raw,
        sourceLabel: asset.name || 'backup.json',
        preview: check.preview,
      });
    } catch {
      showKuonAlert('Could not read file', 'Try selecting a valid Kuon JSON backup file.');
    }
  };

  const handlePreviewPastedBackup = () => {
    if (!backupDraft.trim()) {
      showKuonAlert('Paste backup JSON', 'Paste your exported JSON backup into the box first.');
      return;
    }
    const check = previewBackupPayload(backupDraft);
    if (!check.ok) {
      showKuonAlert('Invalid backup JSON', check.error);
      return;
    }
    setPendingRestore({
      raw: backupDraft,
      sourceLabel: 'Pasted JSON',
      preview: check.preview,
    });
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    // Save local pre-restore safety copy before overwriting
    try {
      const safetyRaw = exportBackupJson();
      const safetyFile = new FileSystem.File(
        FileSystem.Paths.document,
        `kuon-pre-restore-safety-${Date.now()}.json`,
      );
      safetyFile.write(safetyRaw);
      setPref('last_safety_backup_uri', safetyFile.uri);
    } catch {
      // Continue only with user's explicit awareness if file write fails
    }
    const res = importBackupJson(pendingRestore.raw);
    setPendingRestore(null);
    showKuonAlert(res.ok ? 'Restored' : 'Restore failed', res.message);
  };

  const getSubtopicProps = (block: DbStudyBlockRow) => {
    const topic = block.topic_id
      ? canonicalTopics.find((ct) => ct.id === block.topic_id) ?? null
      : null;
    const allSubs = topic ? parseStringList(topic.subtopics_json) : [];
    const scopedSubs = parseStringList(block.points_json ?? block.target_subtopics_json ?? undefined);
    return {
      subtopics: scopedSubs.length > 0 ? scopedSubs : allSubs,
      subtopicsDone: topic ? parseStringList(topic.subtopics_done_json) : [],
      onToggleSubtopic: topic ? (st: string) => toggleTopicSubtopicDone(topic.id, st) : undefined,
    };
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top']}>
      {/* Clean 2-Line Top Bar (zero workspace name truncation) */}
      <View style={[styles.masthead, { borderBottomColor: t.hairline }]}>
        <Pressable
          onPress={() => openProfile()}
          accessibilityRole="button"
          accessibilityLabel="Open profile and progress"
          hitSlop={6}
        >
          <UserAvatar profile={userProfile} size={36} />
        </Pressable>

        <Pressable
          onPress={() => setShowSwitcher(true)}
          accessibilityRole="button"
          accessibilityLabel={`Switch syllabus. Active: ${ws?.name ?? 'My syllabus'}`}
          style={styles.wsBtn}
        >
          <View style={styles.flex1}>
            <Text style={[TYPE.wordmark, { color: t.fg, fontSize: 18, lineHeight: 20 }]}>
              KUON
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {audit.isVerifiedByUser ? (
                <ShieldCheck size={12} strokeWidth={2.2} color={t.actionText} />
              ) : null}
              <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 12, lineHeight: 15, flexShrink: 1 }]}>
                {ws?.name ?? 'My syllabus'}
              </Text>
              <ChevronDown size={13} strokeWidth={2.2} color={t.inkMuted} />
            </View>
          </View>
        </Pressable>

        <Pressable
          onPress={() => setShowSettings(true)}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={6}
          style={styles.headerIcon}
        >
          <SlidersHorizontal size={20} strokeWidth={1.9} color={t.fg} />
        </Pressable>
      </View>

      {/* Day Header */}
      <View style={styles.dayHeader}>
        <View style={styles.dayTitleCol}>
          <View style={styles.dayTitleRow}>
            <Text style={[TYPE.screenTitle, { color: t.fg }]} allowFontScaling={false}>
              DAY {selectedDayIndex}
            </Text>
            {dayCleared ? <Stamp label="CLEARED" compact tone="action" /> : null}
          </View>
          <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2, letterSpacing: 0.6 }]}>
            {isUpcomingDay
              ? `${dateLabel} · upcoming · ${totalMins} min`
              : `${dateLabel} · ${doneBlocks.length} of ${dayBlocks.length} done · ${totalMins} min`}
          </Text>
          {startsInDays > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              <Text style={[TYPE.label, { color: t.nowText, fontSize: 11, lineHeight: 14, letterSpacing: 0.5 }]}>
                Starts {formatDayLabel(ws?.start_date, 1)}
              </Text>
              <Pressable
                onPress={() => setWorkspaceStartDate(todayIso)}
                accessibilityRole="button"
                accessibilityLabel="Start today instead"
                hitSlop={6}
              >
                <Text style={[TYPE.label, { color: t.actionText, fontSize: 11, textDecorationLine: 'underline' }]}>
                  Start today instead
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View style={styles.dayArrows}>
          {selectedDayIndex !== todayDayIndex ? (
            <OutlineButton
              label="Today"
              variant="now"
              height={GRID.touchMin}
              onPress={() => setSelectedDayIndex(todayDayIndex)}
            />
          ) : null}
          <Pressable
            onPress={() => setSelectedDayIndex(Math.max(1, selectedDayIndex - 1))}
            accessibilityLabel="Previous day"
            style={[styles.arrowBtn, { borderColor: t.controlOutline }]}
          >
            <ChevronLeft size={20} strokeWidth={2} color={t.fg} />
          </Pressable>
          <Pressable
            onPress={() => setSelectedDayIndex(selectedDayIndex + 1)}
            accessibilityLabel="Next day"
            style={[styles.arrowBtn, { borderColor: t.controlOutline }]}
          >
            <ChevronRight size={20} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>
      </View>

      {/* Segmented Block Progress Bar */}
      {segmentStates.length > 0 ? (
        <View style={styles.segWrap}>
          <ProgressSegments states={segmentStates} height={6} />
        </View>
      ) : null}

      {/* Class Test Mode Banner (pauses main plan & suppresses overdue noise) */}
      {activeClassTestMode ? (
        <View>
          <View
            style={[
              styles.overdueStrip,
              {
                backgroundColor: t.plane,
                borderLeftColor: t.nowFill,
                borderTopColor: t.hairline,
                borderBottomColor: t.hairline,
                height: undefined,
                paddingVertical: 10,
              },
            ]}
          >
            <View style={styles.flex1}>
              <Text style={[TYPE.label, { color: t.nowText }]}>
                {(() => {
                  const dLeft = getClassTestDaysUntil(activeClassTestMode.testDate, todayIso);
                  const badge =
                    dLeft > 1 ? `${dLeft} days left` : dLeft === 1 ? 'Tomorrow' : dLeft === 0 ? 'Today' : 'Ended';
                  return `CLASS TEST · ${activeClassTestMode.title} · ${badge}`;
                })()}
              </Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                Main plan paused
              </Text>
            </View>
            <OutlineButton
              label="Finish"
              height={40}
              onPress={() => setShowFinishTestSheet(true)}
            />
          </View>
          {isClassTestEndedPromptDue(activeClassTestMode, todayIso) &&
          dismissedTestPromptId !== activeClassTestMode.milestoneId ? (
            <View
              style={{
                paddingHorizontal: GRID.outerMargin,
                paddingVertical: 12,
                backgroundColor: t.bg,
                borderBottomWidth: GRID.ruleHair,
                borderBottomColor: t.hairline,
                gap: 8,
              }}
            >
              <Text style={[TYPE.body, { color: t.fg }]}>
                {activeClassTestMode.title} is over. Resume your main plan?
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PrimaryButton
                  label="Resume main plan"
                  onPress={() => setShowFinishTestSheet(true)}
                  style={styles.flex1}
                />
                <OutlineButton
                  label="Keep open"
                  height={GRID.ctaHeight}
                  onPress={() => setDismissedTestPromptId(activeClassTestMode.milestoneId)}
                />
              </View>
            </View>
          ) : null}
        </View>
      ) : audit.overdueBlocks.length > 0 ? (
        <Pressable
          onPress={() => setShowOverdueSheet(true)}
          accessibilityRole="button"
          style={[
            styles.overdueStrip,
            {
              backgroundColor: t.plane,
              borderLeftColor: t.nowFill,
              borderTopColor: t.hairline,
              borderBottomColor: t.hairline,
            },
          ]}
        >
          <Text style={[TYPE.label, { color: t.nowText, flex: 1 }]}>
            {audit.overdueBlocks.length} OVERDUE
          </Text>
          <Text style={[TYPE.label, { color: t.nowText }]}>REVIEW</Text>
          <ArrowRight size={14} strokeWidth={2.2} color={t.nowText} />
        </Pressable>
      ) : (() => {
        const wsObj = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
        const prof = parseWorkspaceProfile(wsObj?.profile_json, wsObj?.typing_benchmark_wpm);
        if (!isNursingWorkspaceProfile(prof) || prof.enableNursingTestSlicer === false) return null;
        const activeSem = prof.nursingSemester ?? 3;
        const todayIsoNow = getLogicalStudyDate(Date.now());
        const upcoming = examMilestones
          .filter((m) => m.workspace_id === activeWorkspaceId && m.semester === activeSem && m.status === 'ACTIVE')
          .sort((a, b) => a.exam_date.localeCompare(b.exam_date))[0];
        if (!upcoming) return null;
        const dLeft = diffDays(todayIsoNow as StudyDate, upcoming.exam_date as StudyDate);
        if (dLeft > 3) return null;
        const unitIds = parseStringList(upcoming.unit_topic_ids_json);
        const topicRefs = canonicalTopics.map((ct) => {
          const p = computeTopicProgress(ct);
          return {
            id: ct.id,
            subject: ct.subject,
            title: ct.title,
            estHours: ct.est_hours,
            isDone: p.isStrictlyDone,
            doneSubtopics: p.doneSubtopics,
            totalSubtopics: p.totalSubtopics,
          };
        });
        const prog = computeMilestoneProgress(unitIds, topicRefs);
        return (
          <Pressable
            onPress={() => router.push('/(tabs)/drills')}
            accessibilityRole="button"
            style={[
              styles.overdueStrip,
              {
                backgroundColor: t.plane,
                borderLeftColor: t.nowFill,
                borderTopColor: t.hairline,
                borderBottomColor: t.hairline,
              },
            ]}
          >
            <Text style={[TYPE.bodyMuted, { color: t.nowText, flex: 1, fontFamily: FONTS.semibold }]}>
              {upcoming.title} {dLeft === 0 ? 'today' : dLeft === 1 ? 'tomorrow' : `in ${dLeft} days`}
            </Text>
            <ChevronRight size={16} strokeWidth={2.2} color={t.inkMuted} />
          </Pressable>
        );
      })()}

      {/* Main Timetable Feed */}
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {planCompleteEarly ? (
          <View
            style={{
              marginHorizontal: GRID.outerMargin,
              marginTop: 12,
              padding: 14,
              backgroundColor: t.plane,
              borderWidth: GRID.ruleThick,
              borderColor: t.actionFill,
              gap: 8,
            }}
          >
            <Text style={[TYPE.label, { color: t.actionText }]}>PLAN COMPLETE EARLY</Text>
            <Text style={[TYPE.body, { color: t.fg }]}>
              All scheduled chapters are done. Ready for the next set?
            </Text>
            <PrimaryButton
              label="Plan next chapters"
              onPress={() => openAddStudy({ initialStep: 2 })}
            />
          </View>
        ) : null}
        {dayBlocks.length === 0 ? (
          isNursingWorkspaceProfile(parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm)) ? (
            <View style={styles.emptyWrap}>
              <Text style={[TYPE.title, { color: t.fg, textAlign: 'center' }]}>
                What do you want to study today?
              </Text>
              <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center' }]}>
                Pick a subject, a few units, and a finish date.
              </Text>
              <View style={styles.emptyBtns}>
                <PrimaryButton
                  label="+ Add study"
                  onPress={() =>
                    openAddStudy({
                      onWriteOwn: () => setBlockEditor({ visible: true, mode: 'CREATE', block: null }),
                    })
                  }
                />
              </View>
            </View>
          ) : (
            <View style={styles.emptyWrap}>
              <Text style={[TYPE.screenTitle, { color: t.fg, textAlign: 'center' }]}>
                NOTHING PLANNED
              </Text>
              <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center' }]}>
                Pick topics to study today or add a quick task.
              </Text>
              <View style={styles.emptyBtns}>
                <PrimaryButton
                  label="Add study"
                  onPress={() =>
                    openAddStudy({
                      onWriteOwn: () => setBlockEditor({ visible: true, mode: 'CREATE', block: null }),
                    })
                  }
                />
                <OutlineButton
                  label="Quick task"
                  height={GRID.ctaHeight}
                  onPress={() => setBlockEditor({ visible: true, mode: 'CREATE', block: null })}
                />
              </View>
            </View>
          )
        ) : (
          <>
            {/* Single Solid Cobalt Block: NEXT */}
            {nextBlock ? (
              <SwissSwipeBlock
                key={nextBlock.id}
                block={nextBlock}
                variant="next"
                isUpcoming={isUpcomingDay}
                scaleHeight={dayToScaleEnabled}
                liveFillProgress={computeBlockLiveProgress(
                  activeTimerBanner,
                  nextBlock.id,
                  liveNowMs,
                )}
                {...getSubtopicProps(nextBlock)}
                onPressBlock={() => setBlockEditor({ visible: true, mode: 'EDIT', block: nextBlock })}
                onStartFocus={() => handleStartFocus(nextBlock)}
                onToggleDone={(rect) => handleToggleDone(nextBlock.id, rect)}
                onPushTomorrow={() => pushBlockToTomorrow(nextBlock.id)}
                onMoveToToday={() => moveBlockToDay(nextBlock.id, todayDayIndex, 'Moved to today.')}
              />
            ) : null}

            {/* Queued Hairline Rows */}
            {queuedBlocks.length > 0 ? (
              <>
                <SectionRule
                  label={`QUEUE ${queuedBlocks.length}`}
                  topSpacing={12}
                  ruleColor={t.fg}
                />
                {visibleQueuedBlocks.map((block) => (
                  <SwissSwipeBlock
                    key={block.id}
                    block={block}
                    variant="queue"
                    isUpcoming={isUpcomingDay}
                    scaleHeight={dayToScaleEnabled}
                    liveFillProgress={computeBlockLiveProgress(
                      activeTimerBanner,
                      block.id,
                      liveNowMs,
                    )}
                    {...getSubtopicProps(block)}
                    onPressBlock={() => setBlockEditor({ visible: true, mode: 'EDIT', block })}
                    onStartFocus={() => handleStartFocus(block)}
                    onToggleDone={(rect) => handleToggleDone(block.id, rect)}
                    onPushTomorrow={() => pushBlockToTomorrow(block.id)}
                    onMoveToToday={() => moveBlockToDay(block.id, todayDayIndex, 'Moved to today.')}
                  />
                ))}
                {queuedBlocks.length > 3 ? (
                  <Pressable
                    onPress={() => setQueueExpanded((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      queueExpanded ? 'Show fewer tasks' : `Show ${hiddenQueuedCount} more tasks`
                    }
                    style={[
                      styles.wsRow,
                      {
                        justifyContent: 'center',
                        borderBottomColor: t.hairline,
                        backgroundColor: t.plane,
                        minHeight: 48,
                      },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      {queueExpanded ? 'Show less' : `Show ${hiddenQueuedCount} more`}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : null}

            {/* Collapsible DONE Section */}
            {doneBlocks.length > 0 ? (
              <>
                <SectionRule
                  label={`DONE ${doneBlocks.length}`}
                  topSpacing={20}
                  ruleColor={t.actionFill}
                  color={t.actionText}
                  onPress={() => setDoneExpanded((v) => !v)}
                  right={
                    doneExpanded ? (
                      <ChevronUp size={16} strokeWidth={2} color={t.actionText} />
                    ) : (
                      <ChevronDown size={16} strokeWidth={2} color={t.actionText} />
                    )
                  }
                />
                {doneExpanded
                  ? doneBlocks.map((block) => (
                      <SwissSwipeBlock
                        key={block.id}
                        block={block}
                        variant="done"
                        onPressBlock={() =>
                          setBlockEditor({ visible: true, mode: 'EDIT', block })
                        }
                        onStartFocus={() => handleStartFocus(block)}
                        onToggleDone={(rect) => handleToggleDone(block.id, rect)}
                        onPushTomorrow={() => pushBlockToTomorrow(block.id)}
                      />
                    ))
                  : null}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Single compact bottom toast (replaces global toast so zero overlap ever happens) */}
      {logOffer ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: GRID.outerMargin,
            paddingVertical: 10,
            minHeight: 54,
            backgroundColor: t.fg,
            borderTopWidth: GRID.ruleThick,
            borderTopColor: t.actionFill,
          }}
        >
          <Text
            style={[TYPE.bodyMuted, { color: t.bg, flex: 1, fontSize: 14 }]}
            numberOfLines={1}
          >
            {logOffer.partLabel ? `${logOffer.partLabel} done` : 'Marked done.'}
          </Text>
          <Pressable
            onPress={() => {
              if (logOfferTimerRef.current) clearTimeout(logOfferTimerRef.current);
              setWrapPrompt({
                ...logOffer,
                isFinalPart: false,
              });
              setLogOffer(null);
            }}
            accessibilityRole="button"
            style={{
              borderWidth: GRID.ruleHair,
              borderColor: t.bg,
              paddingHorizontal: 10,
              minHeight: 36,
              justifyContent: 'center',
              borderRadius: RADIUS.control,
            }}
          >
            <Text style={[TYPE.label, { color: t.bg, fontSize: 11 }]}>
              Log
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (logOfferTimerRef.current) clearTimeout(logOfferTimerRef.current);
              const blkId = logOffer.blockId;
              setLogOffer(null);
              toggleBlockDone(blkId);
            }}
            accessibilityRole="button"
            style={{
              backgroundColor: t.actionFill,
              paddingHorizontal: 12,
              minHeight: 36,
              justifyContent: 'center',
              borderRadius: RADIUS.control,
            }}
          >
            <Text style={[TYPE.label, { color: t.onFill, fontSize: 11 }]}>
              Undo
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Flat Bottom Utility Bar */}
      <View
        style={[
          styles.utilBar,
          { backgroundColor: t.bg, borderTopColor: t.fg },
        ]}
      >
        {isNursingWorkspaceProfile(parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm)) ? (
          <Pressable
            onPress={() =>
              openAddStudy({
                onWriteOwn: () => setBlockEditor({ visible: true, mode: 'CREATE', block: null }),
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Add study"
            style={styles.utilBtn}
          >
            <Plus size={16} strokeWidth={2.2} color={t.actionText} />
            <Text style={[TYPE.label, { color: t.actionText }]}>ADD STUDY</Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() =>
                openAddStudy({
                  onWriteOwn: () => setBlockEditor({ visible: true, mode: 'CREATE', block: null }),
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Add study"
              style={styles.utilBtn}
            >
              <Plus size={16} strokeWidth={2.2} color={t.actionText} />
              <Text style={[TYPE.body, { color: t.actionText, fontSize: 15 }]}>Add study</Text>
            </Pressable>
            <View style={[styles.utilDivider, { backgroundColor: t.hairline }]} />
            <Pressable
              onPress={() => setShowLogStudied(true)}
              accessibilityRole="button"
              accessibilityLabel="Log something you studied"
              style={styles.utilBtn}
            >
              <Plus size={16} strokeWidth={2.2} color={t.fg} />
              <Text style={[TYPE.body, { color: t.fg, fontSize: 15 }]}>Log studied</Text>
            </Pressable>
            <View style={[styles.utilDivider, { backgroundColor: t.hairline }]} />
            <Pressable
              onPress={() => setShowDailyNotes(true)}
              accessibilityRole="button"
              accessibilityLabel="Open daily study notes"
              style={styles.utilBtn}
            >
              <Text style={[TYPE.body, { color: t.fg, fontSize: 15 }]}>Notes</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Overdue Recovery Sheet */}
      <FinishClassTestSheet
        visible={showFinishTestSheet}
        activeMode={activeClassTestMode}
        onClose={() => setShowFinishTestSheet(false)}
      />

      <OverdueRecoverySheet
        visible={showOverdueSheet}
        todayDayIndex={todayDayIndex}
        overdueBlocks={audit.overdueBlocks}
        onRecover={(mode) => recoverOverdueBlocks(mode)}
        onClose={() => setShowOverdueSheet(false)}
      />

      {/* Syllabus Switcher Sheet */}
      <WorkspaceSwitcherSheet
        visible={showSwitcher}
        isProfileLocked={isProfileLocked}
        activeWorkspaceId={activeWorkspaceId}
        customWorkspaces={customWorkspaces}
        starterWorkspaces={starterWorkspaces}
        onSelectWorkspace={setActiveWorkspace}
        onActivateNursing={() => useExamStore.getState().activateNursingWorkspace(3)}
        onDeleteWorkspace={deleteCustomWorkspace}
        onOpenImport={() => openImport()}
        onOpenSetupWizard={() => openSetupWizard()}
        onCreateBlank={(name) => {
          createCustomWorkspace(name);
        }}
        onClose={() => setShowSwitcher(false)}
      />

      {/* Pick Topic From Active Syllabus */}
      <Sheet
        visible={showPickFromSyllabus}
        title={`ADD TO DAY ${selectedDayIndex}`}
        onClose={() => setShowPickFromSyllabus(false)}
      >
        <ScrollView contentContainerStyle={styles.sheetList}>
          {pickableTopics.length === 0 ? (
            <View style={styles.sheetBody}>
              <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                No topics in this syllabus yet. Import a file or add topics in Syllabus.
              </Text>
            </View>
          ) : (
            pickableTopics.map((topic) => (
              <Pressable
                key={topic.id}
                onPress={() => {
                  addTopicToDay({
                    dayIndex: selectedDayIndex,
                    topicId: topic.id,
                    mins: Math.round(Math.max(30, topic.est_hours * 30)),
                  });
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                }}
                style={[styles.pickRow, { borderBottomColor: t.hairline }]}
              >
                <View style={styles.flex1}>
                  <Text style={[TYPE.body, { color: t.fg }]}>{topic.title}</Text>
                  <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
                    {topic.subject}
                  </Text>
                </View>
                <Text style={[TYPE.label, { color: t.actionText }]}>ADD</Text>
              </Pressable>
            ))
          )}
        </ScrollView>
      </Sheet>

      {/* Settings & Backup Sheet */}
      <Sheet visible={showSettings} title="SETTINGS" onClose={() => setShowSettings(false)}>
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>LOOK</Text>
          <Segmented options={THEME_OPTIONS} value={theme} onChange={setTheme} />

          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Ink animations</Text>
            <OutlineButton
              label={sakugaEnabled ? 'ON' : 'OFF'}
              variant={sakugaEnabled ? 'action' : 'default'}
              onPress={() => setSakugaEnabled(!sakugaEnabled)}
            />
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Draining clock</Text>
            <OutlineButton
              label={drainingClockEnabled ? 'ON' : 'OFF'}
              variant={drainingClockEnabled ? 'action' : 'default'}
              onPress={() => setDrainingClockEnabled(!drainingClockEnabled)}
            />
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Day drawn to scale</Text>
            <OutlineButton
              label={dayToScaleEnabled ? 'ON' : 'OFF'}
              variant={dayToScaleEnabled ? 'action' : 'default'}
              onPress={() => setDayToScaleEnabled(!dayToScaleEnabled)}
            />
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>Sound effects</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <OutlineButton label="TEST" onPress={previewSfxBurst} />
              <OutlineButton
                label={sfxEnabled ? 'ON' : 'OFF'}
                variant={sfxEnabled ? 'action' : 'default'}
                onPress={() => setSfxEnabled(!sfxEnabled)}
              />
            </View>
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>Daily reminders</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                8:30 AM plan · 9:00 PM note
              </Text>
            </View>
            <OutlineButton
              label={remindersEnabled ? 'ON' : 'OFF'}
              variant={remindersEnabled ? 'action' : 'default'}
              onPress={async () => {
                if (remindersEnabled) {
                  await cancelStudyReminders();
                  setPref('study_reminders_enabled', '0');
                  setRemindersEnabled(false);
                } else {
                  const res = await enableStudyReminders();
                  if (!res.ok) {
                    showKuonAlert('Reminders unavailable', res.message);
                    return;
                  }
                  setPref('study_reminders_enabled', '1');
                  setRemindersEnabled(true);
                }
              }}
            />
          </View>

          <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 10 }]}>STUDY</Text>
          <View style={[styles.settingRow, { borderTopColor: t.hairline }]}>
            <View style={styles.flex1}>
              <Text style={[TYPE.body, { color: t.fg }]}>Start date</Text>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                {formatFriendlyDate(ws?.start_date ?? todayIso)}
              </Text>
            </View>
            <OutlineButton
              label="CHANGE"
              onPress={() => {
                setWsStartDraft(ws?.start_date ?? todayIso);
                setShowStartDatePicker((v) => !v);
              }}
            />
          </View>
          {showStartDatePicker ? (
            <View style={{ gap: 10, paddingVertical: 6 }}>
              <SimpleCalendarPicker
                selectedDate={wsStartDraft || todayIso}
                minDate={addDays(todayIso, -180)}
                onSelectDate={(iso) => setWsStartDraft(iso)}
              />
              <View style={styles.row2}>
                <OutlineButton
                  label="Today"
                  onPress={() => setWsStartDraft(todayIso)}
                  style={{ minWidth: 88 }}
                />
                <PrimaryButton
                  label={`Start ${formatFriendlyDate(wsStartDraft || todayIso)}`}
                  onPress={() => {
                    setWorkspaceStartDate(wsStartDraft || todayIso);
                    setShowStartDatePicker(false);
                  }}
                  style={styles.flex1}
                />
              </View>
            </View>
          ) : null}

          <OutlineButton
            label="Take rest day (+1 day)"
            onPress={() => {
              takeRestDay(todayDayIndex);
              setShowSettings(false);
            }}
          />

          {showTypingShortcut ? (
            <OutlineButton
              label="Typing score log"
              onPress={() => {
                setShowSettings(false);
                openTypingLog();
              }}
            />
          ) : null}

          <OutlineButton
            label="Exam sheet poster"
            onPress={() => {
              setShowSettings(false);
              openExamSheet();
            }}
          />

          <OutlineButton
            label={isProfileLocked ? 'Edit my exam profile' : 'Run setup wizard'}
            variant="action"
            onPress={() => {
              setShowSettings(false);
              openSetupWizard();
            }}
          />

          <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 12 }]}>
            DATA & BACKUP
          </Text>
          <View style={styles.row2}>
            <PrimaryButton
              label="Export"
              onPress={handleExportBackup}
              style={styles.flex1}
            />
            <OutlineButton
              label="Restore from file"
              height={GRID.ctaHeight}
              onPress={handlePickBackupFile}
              style={styles.flex1}
            />
          </View>

          {pendingRestore ? (
            <View
              style={{
                borderWidth: GRID.ruleThick,
                borderColor: t.nowFill,
                backgroundColor: t.plane,
                padding: 12,
                gap: 8,
              }}
            >
              <Text style={[TYPE.label, { color: t.nowText }]}>
                CONFIRM RESTORE · {pendingRestore.sourceLabel}
              </Text>
              <Text style={[TYPE.bodyMuted, { color: t.fg }]}>
                Exported: {pendingRestore.preview.exportedAtIso.slice(0, 10)} (v{pendingRestore.preview.schemaVersion})
              </Text>
              <Text style={[TYPE.bodyMuted, { color: t.fg }]}>
                {pendingRestore.preview.workspaceCount} syllabuses · {pendingRestore.preview.topicCount} topics · {pendingRestore.preview.completedBlocksCount}/{pendingRestore.preview.totalBlocksCount} tasks done
              </Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                {pendingRestore.preview.drillSessionsCount} drills · {pendingRestore.preview.typingSessionsCount} typing · {pendingRestore.preview.telemetrySessionsCount} timer logs. A local safety copy is saved first.
              </Text>
              <View style={styles.row2}>
                <PrimaryButton
                  label="Confirm restore"
                  variant="now"
                  onPress={handleConfirmRestore}
                  style={styles.flex1}
                />
                <OutlineButton
                  label="Cancel"
                  height={GRID.ctaHeight}
                  onPress={() => setPendingRestore(null)}
                  style={styles.flex1}
                />
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={() => setShowPasteBackup((v) => !v)}
            style={styles.templatesToggle}
          >
            <Text style={[TYPE.label, { color: t.inkMuted }]}>PASTE JSON (FALLBACK)</Text>
            {showPasteBackup ? (
              <ChevronUp size={16} strokeWidth={2} color={t.inkMuted} />
            ) : (
              <ChevronDown size={16} strokeWidth={2} color={t.inkMuted} />
            )}
          </Pressable>
          {showPasteBackup ? (
            <>
              <TextInput
                value={backupDraft}
                onChangeText={setBackupDraft}
                multiline
                placeholder="Paste backup JSON to preview before restoring"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Paste backup JSON"
                returnKeyType="done"
                style={[
                  styles.backupInput,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
              <OutlineButton
                label="Preview pasted JSON"
                onPress={handlePreviewPastedBackup}
              />
            </>
          ) : null}

          <View style={[styles.settingRow, { borderTopColor: t.fg, marginTop: 12, paddingTop: 14, flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>START FRESH</Text>

            <View style={{ gap: 6 }}>
              <Text style={[TYPE.body, { color: t.fg }]}>Clear upcoming plan</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Removes unfinished sessions for this syllabus. Finished study stays.
              </Text>
              <OutlineButton
                label="Clear upcoming plan"
                height={48}
                onPress={() => {
                  showKuonAlert(
                    'Clear upcoming plan?',
                    'Removes all unfinished sessions for this syllabus. Finished study and syllabus ticks stay saved. You can undo right after.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Clear',
                        style: 'destructive',
                        onPress: () => {
                          clearUpcomingPlan();
                          setShowSettings(false);
                        },
                      },
                    ],
                  );
                }}
              />
            </View>

            <View style={{ gap: 6, borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline, paddingTop: 10 }}>
              <Text style={[TYPE.body, { color: t.fg }]}>Reset progress</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Clears ticks, study history, scores, and sessions. Saves a local backup first.
              </Text>
              <OutlineButton
                label="Reset progress"
                variant="now"
                height={48}
                onPress={() => {
                  const affectedList = affectedResetWorkspaces.allAffectedNames.join(', ');
                  const sharedWarning =
                    affectedResetWorkspaces.sharedWorkspaceNames.length > 0
                      ? `\n\nShared topics mean this also affects: ${affectedResetWorkspaces.sharedWorkspaceNames.join(', ')}.`
                      : '';
                  showKuonAlert(
                    'Reset progress?',
                    `This clears ticks, study history, scores, and sessions for: ${affectedList}.${sharedWarning}\n\nA local safety backup is saved first.`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset progress',
                        style: 'destructive',
                        onPress: () => {
                          resetWorkspaceProgress();
                          setShowSettings(false);
                        },
                      },
                    ],
                  );
                }}
              />
            </View>

            <View style={{ gap: 6, borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline, paddingTop: 10 }}>
              <Text style={[TYPE.body, { color: t.nowText }]}>Erase everything</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Removes all syllabuses, ticks, history, and settings. Saves a local backup first.
              </Text>
              {!showEraseConfirm ? (
                <OutlineButton
                  label="Erase everything"
                  variant="now"
                  height={48}
                  onPress={() => {
                    setEraseConfirmText('');
                    setShowEraseConfirm(true);
                  }}
                />
              ) : (
                <View
                  style={{
                    borderWidth: GRID.ruleThick,
                    borderColor: t.nowFill,
                    backgroundColor: t.plane,
                    padding: 12,
                    gap: 8,
                  }}
                >
                  <Text style={[TYPE.meta, { color: t.fg }]}>
                    Removes all syllabuses, ticks, history, and settings. A local backup is saved first — you can also export a file now.
                  </Text>
                  <OutlineButton
                    label="Export backup file"
                    height={48}
                    onPress={handleExportBackup}
                  />
                  <TextInput
                    value={eraseConfirmText}
                    onChangeText={setEraseConfirmText}
                    autoCapitalize="characters"
                    placeholder="Type ERASE to confirm"
                    placeholderTextColor={t.inkMuted}
                    accessibilityLabel="Type ERASE to confirm erasing all data"
                    returnKeyType="done"
                    style={[
                      styles.backupInput,
                      {
                        minHeight: 48,
                        borderColor: t.controlOutline,
                        color: t.fg,
                        backgroundColor: t.bg,
                        fontFamily: FONTS.bold,
                      },
                    ]}
                  />
                  <View style={styles.row2}>
                    <PrimaryButton
                      label="Erase everything"
                      variant="now"
                      disabled={eraseConfirmText.trim() !== 'ERASE'}
                      onPress={() => {
                        eraseAllUserData();
                        setEraseConfirmText('');
                        setShowEraseConfirm(false);
                        setShowSettings(false);
                      }}
                      style={styles.flex1}
                    />
                    <OutlineButton
                      label="Cancel"
                      height={GRID.ctaHeight}
                      onPress={() => {
                        setEraseConfirmText('');
                        setShowEraseConfirm(false);
                      }}
                      style={styles.flex1}
                    />
                  </View>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </Sheet>

      <StudyBlockEditorSheet
        visible={blockEditor.visible}
        mode={blockEditor.mode}
        defaultDayIndex={selectedDayIndex}
        subjects={wsSubjects}
        block={blockEditor.block}
        onClose={() => setBlockEditor((prev) => ({ ...prev, visible: false }))}
      />
      <LogStudiedSheet
        visible={showLogStudied}
        dayIndex={selectedDayIndex}
        subjects={wsSubjects}
        onClose={() => setShowLogStudied(false)}
      />
      <DailyNotesSheet
        visible={showDailyNotes}
        initialDayIndex={selectedDayIndex}
        subjects={wsSubjects}
        onClose={() => setShowDailyNotes(false)}
      />
      <TopicWrapSheet
        visible={wrapPrompt !== null}
        topicTitle={wrapPrompt?.topicTitle ?? ''}
        subject={wrapPrompt?.subject ?? ''}
        partLabel={wrapPrompt?.partLabel ?? null}
        isFinalPart={wrapPrompt?.isFinalPart ?? false}
        subtopics={
          wrapPrompt?.topicId
            ? parseStringList(
                canonicalTopics.find((ct) => ct.id === wrapPrompt.topicId)?.subtopics_json,
              )
            : []
        }
        alreadyDoneSubtopics={
          wrapPrompt?.topicId
            ? parseStringList(
                canonicalTopics.find((ct) => ct.id === wrapPrompt.topicId)?.subtopics_done_json,
              )
            : []
        }
        onSaveCoverage={(matched, extras) => {
          const tid = wrapPrompt?.topicId;
          if (!tid) return;
          const curTopic = useExamStore
            .getState()
            .canonicalTopics.find((ct) => ct.id === tid);
          const alreadyDone = new Set(parseStringList(curTopic?.subtopics_done_json));
          for (const st of matched) {
            if (!alreadyDone.has(st)) {
              toggleTopicSubtopicDone(tid, st);
              alreadyDone.add(st);
            }
          }
          for (const ex of extras) {
            const clean = ex.trim();
            if (!clean) continue;
            addSubtopicToTopic(tid, clean);
            toggleTopicSubtopicDone(tid, clean);
          }
        }}
        onChooseWrap={(choice) => {
          if (wrapPrompt) {
            applyTopicWrap(wrapPrompt.blockId, choice);
          }
        }}
        onClose={() => setWrapPrompt(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 8,
    minHeight: 58,
    borderBottomWidth: GRID.ruleHair,
  },
  wsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
  },
  wsBtnText: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    flexShrink: 1,
  },
  headerIcon: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 10,
  },
  dayTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  dayTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dayArrows: {
    flexDirection: 'row',
    gap: 8,
  },
  arrowBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingBottom: 10,
  },
  overdueStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: GRID.outerMargin,
    height: 44,
    borderLeftWidth: 4,
    borderTopWidth: GRID.ruleHair,
    borderBottomWidth: GRID.ruleHair,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  emptyWrap: {
    paddingHorizontal: 24,
    paddingVertical: 56,
    gap: 12,
    alignItems: 'center',
  },
  emptyBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  utilBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: GRID.ruleThick,
    minHeight: 52,
  },
  utilBtn: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  utilDivider: {
    width: GRID.ruleThick,
    height: 24,
  },
  horizonBar: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
    marginTop: 8,
  },
  horizonCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 8,
    borderRightWidth: GRID.ruleHair,
  },
  sheetBody: {
    padding: GRID.outerMargin,
    gap: 12,
  },
  sheetList: {
    paddingBottom: 24,
  },
  ovList: {
    borderTopWidth: GRID.ruleThick,
    marginTop: 4,
  },
  ovItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  inlineCreate: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 48,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  wsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  wsRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  templatesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: GRID.ruleHair,
  },
  backupInput: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    padding: 12,
    minHeight: 96,
    textAlignVertical: 'top',
    fontFamily: FONTS.mono,
    fontSize: 12.5,
  },
});
