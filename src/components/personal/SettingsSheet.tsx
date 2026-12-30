import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  FolderOpen,
  Keyboard,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import {
  APP_VERSION,
  getCachedLivePack,
  getLastLiveSyncAt,
  getPrivateNotesFeedUrl,
  hasPendingApkUpdate,
  importPrivateNotesJsonOffline,
  runLiveSync,
  setPrivateNotesFeedUrl,
} from '../../core/liveSync/liveSyncClient';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import {
  AMOLED_SWISS,
  FONTS,
  GRID,
  LIGHT_SWISS,
  MIDNIGHT_SWISS,
  SAKURA_SWISS,
  type SwissThemeMode,
} from '../../theme/tokens';

interface ThemeSwatchOption {
  mode: SwissThemeMode;
  label: string;
  paper: string;
  ink: string;
  accent: string;
}

const BASE_THEME_SWATCHES: ThemeSwatchOption[] = [
  { mode: 'SYSTEM', label: 'AUTO', paper: LIGHT_SWISS.bg, ink: MIDNIGHT_SWISS.bg, accent: LIGHT_SWISS.actionFill },
  { mode: 'LIGHT', label: 'COTTON', paper: LIGHT_SWISS.bg, ink: LIGHT_SWISS.fg, accent: LIGHT_SWISS.actionFill },
  { mode: 'MIDNIGHT', label: 'MIDNIGHT', paper: MIDNIGHT_SWISS.bg, ink: MIDNIGHT_SWISS.fg, accent: MIDNIGHT_SWISS.actionText },
  { mode: 'AMOLED', label: 'AMOLED', paper: AMOLED_SWISS.bg, ink: AMOLED_SWISS.fg, accent: AMOLED_SWISS.actionText },
];

const HER_THEME_SWATCHES: ThemeSwatchOption[] = [
  { mode: 'SAKURA', label: 'SAKURA', paper: SAKURA_SWISS.bg, ink: SAKURA_SWISS.fg, accent: SAKURA_SWISS.actionFill },
  ...BASE_THEME_SWATCHES.map((sw) =>
    sw.mode === 'SYSTEM'
      ? { ...sw, accent: SAKURA_SWISS.actionFill }
      : sw,
  ),
];

const HIS_EXAMS = [
  { id: 'jkbank_ba', label: 'J&K Bank BA' },
  { id: 'jkssb_ja', label: 'JKSSB JA' },
  { id: 'jkpsi', label: 'JKP SI' },
  { id: 'jkp_constable', label: 'JKP Constable' },
] as const;

export function SettingsSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const theme = useExamStore((s) => s.theme);
  const setTheme = useExamStore((s) => s.setTheme);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);
  const resetWorkspaceProgress = useExamStore((s) => s.resetWorkspaceProgress);
  const eraseAllUserData = useExamStore((s) => s.eraseAllUserData);
  const updatePersonalScheduleConfig = useExamStore((s) => s.updatePersonalScheduleConfig);
  const setHerVacationPaused = useExamStore((s) => s.setHerVacationPaused);
  const setClassesOnlyToday = useExamStore((s) => s.setClassesOnlyToday);
  const switchPersonalUser = useExamStore((s) => s.switchPersonalUser);
  const switchPersonalWorkspace = useExamStore((s) => s.switchPersonalWorkspace);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);

  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const setSakugaEnabled = useSakugaStore((s) => s.setSakugaEnabled);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const hapticsEnabled = useSakugaStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useSakugaStore((s) => s.setHapticsEnabled);

  const { todayIso } = useLiveCalendarDate();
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
  const isHer = Boolean(
    profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)),
  );
  const accent = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;
  const themeSwatches = isHer ? HER_THEME_SWATCHES : BASE_THEME_SWATCHES;

  const [nameDraft, setNameDraft] = useState('');
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [privateUrlDraft, setPrivateUrlDraft] = useState('');
  const [showNotesPaste, setShowNotesPaste] = useState(false);
  const [notesPasteDraft, setNotesPasteDraft] = useState('');
  const [checkingLive, setCheckingLive] = useState(false);
  const [showLiveAdv, setShowLiveAdv] = useState(false);
  const [livePack, setLivePack] = useState(() => getCachedLivePack());
  const [lastSyncAt, setLastSyncAt] = useState(() => getLastLiveSyncAt());

  useEffect(() => {
    if (visible) {
      setNameDraft(profile?.displayName ?? '');
      setEditingDateId(null);
      setDrawerOpen(false);
      setShowRestoreBox(false);
      setPrivateUrlDraft(getPrivateNotesFeedUrl());
      setShowNotesPaste(false);
      setLivePack(getCachedLivePack());
      setLastSyncAt(getLastLiveSyncAt());
    }
  }, [visible, profile?.displayName]);

  const handleCheckLive = async () => {
    setCheckingLive(true);
    try {
      const res = await runLiveSync({
        force: true,
        onPack: (pack) => {
          if (pack.syllabusUpdates && pack.syllabusUpdates.length > 0) {
            useExamStore.getState().applyLiveSyllabusUpdates(pack.syllabusUpdates);
          }
        },
      });
      setLivePack(res.pack);
      setLastSyncAt(getLastLiveSyncAt());
      triggerHaptic(res.packUpdated || res.notesUpdated ? 'success' : 'selection');
      if (res.packUpdated && res.notesUpdated) {
        showKuonAlert('Updated', 'Fresh content pack and notes synced.', undefined, 'action');
      } else if (res.packUpdated) {
        showKuonAlert('Content updated', `Synced pack v${res.pack?.packVersion ?? 1}.`, undefined, 'action');
      } else if (res.notesUpdated) {
        showKuonAlert('Notes updated', 'Fresh notes synced to your envelope.', undefined, 'action');
      } else {
        showKuonAlert('Up to date', 'No new updates found (or offline right now).', undefined, 'action');
      }
    } finally {
      setCheckingLive(false);
    }
  };

  const handleSaveName = () => {
    const clean = nameDraft.trim();
    if (clean === (profile?.displayName ?? '').trim()) return;
    triggerHaptic('success');
    updatePersonalScheduleConfig({ displayName: clean });
    useExamStore.getState().showToastWithUndo(clean ? `Saved name: ${clean}` : 'Name cleared');
  };

  const handleExport = async () => {
    try {
      const json = exportBackupJson();
      const file = new FileSystem.File(
        FileSystem.Paths.cache,
        `kuon-backup-${todayIso}.json`,
      );
      file.write(json);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export Kuon backup',
        });
      } else {
        showKuonAlert('Backup ready', `Saved locally to ${file.uri}`, undefined, 'action');
      }
    } catch {
      showKuonAlert('Export failed', 'Could not write backup file on this device.');
    }
  };

  const handleRestore = () => {
    const raw = restoreText.trim();
    if (!raw) {
      showKuonAlert('Paste backup JSON', 'Paste your exported JSON backup text first.');
      return;
    }
    const res = importBackupJson(raw);
    if (res.ok) {
      setRestoreText('');
      setShowRestoreBox(false);
      onClose();
      showKuonAlert('Backup restored', res.message, undefined, 'action');
    } else {
      showKuonAlert('Invalid backup', res.message);
    }
  };

  const handlePickJsonBackup = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets || picked.assets.length === 0) return;
      const asset = picked.assets[0];
      const file = new FileSystem.File(asset.uri);
      const raw = await file.text();
      const res = importBackupJson(raw);
      if (res.ok) {
        onClose();
        showKuonAlert('Backup restored', res.message, undefined, 'action');
      } else {
        showKuonAlert('Invalid backup', res.message);
      }
    } catch {
      showKuonAlert('Restore failed', 'Could not read that file. Try a fresh JSON backup.');
    }
  };

  const handleResetWorkspace = () => {
    showKuonAlert(
      'Reset this profile?',
      isHer
        ? 'Clears completed chapters, weekly plans, class logs, internals scores, and clinical logbook progress for this profile. Your name, theme, exam dates, notes, and Class Tests stay safe.'
        : 'Clears completed chapters, weekly plans, and class logs for this profile. Your name, theme, exam dates, and notes stay safe.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Progress',
          style: 'destructive',
          onPress: () => {
            onClose();
            setTimeout(() => resetWorkspaceProgress(), 150);
          },
        },
      ],
    );
  };

  const handleFactoryReset = () => {
    showKuonAlert(
      'Clear all data?',
      'This erases your study history, plans, notes, and settings on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            showKuonAlert(
              'Start completely fresh?',
              'Confirm to erase all data and return to setup.',
              [
                { text: 'Keep Data', style: 'cancel' },
                {
                  text: 'Clear Everything',
                  style: 'destructive',
                  onPress: () => {
                    onClose();
                    setTimeout(() => eraseAllUserData(), 150);
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  const examDates = profile?.examDates ?? {};

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>COLOPHON</Text>
                <Text style={[styles.subtitle, { color: t.inkMuted }]}>
                  {isHer ? 'HER NOTEBOOK · SETTINGS' : 'HIS NOTEBOOK · SETTINGS'}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close settings"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2.2} />
              </Pressable>
            </View>
            <MangaHalftoneBand color={accent} height={6} rows={2} opacity={0.2} />

            <ScrollView
              style={styles.flex}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: Math.max(insets.bottom, 32) + 16 },
              ]}
              keyboardShouldPersistTaps="handled"
            >
              {/* 1. NOTEBOOK */}
              <BoundSectionRule label="NOTEBOOK" style={styles.ruleNoPad} />

              <View style={[styles.segRow, { borderColor: t.fg }]}>
                {(
                  [
                    { role: 'his_competitive', label: 'HIS BOOK' },
                    { role: 'her_nursing', label: 'HER BOOK' },
                  ] as const
                ).map((item, idx) => {
                  const active = isHer
                    ? item.role === 'her_nursing'
                    : item.role === 'his_competitive';
                  return (
                    <Pressable
                      key={item.role}
                      onPress={() => {
                        if (active) return;
                        showKuonAlert(
                          `Switch to ${item.label}?`,
                          'Your current notebook stays safely saved on this device.',
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Switch',
                              onPress: () => {
                                triggerHaptic('selection');
                                onClose();
                                setTimeout(() => {
                                  const switched = switchPersonalWorkspace(item.role);
                                  if (!switched) switchPersonalUser();
                                }, 120);
                              },
                            },
                          ],
                        );
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.segBtn,
                        idx > 0 && { borderLeftWidth: 1.5, borderLeftColor: t.fg },
                        { backgroundColor: active ? accent : t.plane },
                      ]}
                    >
                      <Text style={[styles.segText, { color: active ? t.onFill : t.fg }]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.fieldRow, { borderBottomColor: t.hairline }]}>
                <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                  {isHer ? 'NICKNAME' : 'NAME'}
                </Text>
                <View style={styles.nameRow}>
                  <TextInput
                    value={nameDraft}
                    onChangeText={setNameDraft}
                    placeholder={isHer ? 'Your nickname' : 'Your name'}
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    onBlur={handleSaveName}
                    onSubmitEditing={handleSaveName}
                    style={[
                      styles.nameInput,
                      {
                        color: t.fg,
                        borderBottomColor: t.fg,
                        backgroundColor: t.plane,
                      },
                    ]}
                  />
                  <Pressable
                    onPress={handleSaveName}
                    accessibilityRole="button"
                    style={[styles.saveBtn, { backgroundColor: accent }]}
                  >
                    <Text style={[styles.saveBtnText, { color: t.onFill }]}>SAVE</Text>
                  </Pressable>
                </View>
              </View>

              {isHer ? (
                <>
                  <View style={[styles.fieldRow, { borderBottomColor: t.hairline }]}>
                    <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                      B.SC. NURSING SEMESTER
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.semRow}
                    >
                      {([1, 2, 3, 4, 5, 6, 7, 8] as const).map((sem) => {
                        const sel = (profile?.nursingSemester ?? 3) === sem;
                        return (
                          <Pressable
                            key={sem}
                            onPress={() => {
                              triggerHaptic('selection');
                              updatePersonalScheduleConfig({ nursingSemester: sem });
                            }}
                            accessibilityRole="button"
                            accessibilityState={{ selected: sel }}
                            style={[
                              styles.semCell,
                              {
                                borderColor: sel ? accent : t.fg,
                                backgroundColor: sel ? accent : t.plane,
                              },
                            ]}
                          >
                            <Text style={[styles.semText, { color: sel ? t.onFill : t.fg }]}>
                              {sem}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <View style={[styles.switchRow, { borderBottomColor: t.fg }]}>
                    <View style={styles.switchTextCol}>
                      <Text style={[styles.rowTitle, { color: t.fg }]}>Travel pause</Text>
                      <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                        Pause Today while traveling home
                      </Text>
                    </View>
                    <Switch
                      value={Boolean(profile?.vacationPaused)}
                      onValueChange={(v) => {
                        triggerHaptic('selection');
                        setHerVacationPaused(v);
                      }}
                      trackColor={{ false: t.hairline, true: accent }}
                      thumbColor={t.onFill}
                    />
                  </View>
                </>
              ) : (
                <View style={[styles.switchRow, { borderBottomColor: t.fg }]}>
                  <View style={styles.switchTextCol}>
                    <Text style={[styles.rowTitle, { color: t.fg }]}>Classes-only Today</Text>
                    <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                      Pause other plans on Today; tick chapters directly in Syllabus
                    </Text>
                  </View>
                  <Switch
                    value={Boolean(profile?.classesOnlyToday)}
                    onValueChange={(v) => {
                      triggerHaptic('selection');
                      setClassesOnlyToday(v);
                    }}
                    trackColor={{ false: t.hairline, true: accent }}
                    thumbColor={t.onFill}
                  />
                </View>
              )}

              {/* 2. PAPER & INK */}
              <BoundSectionRule label="PAPER & INK" style={styles.ruleNoPad} />
              <View style={styles.swatchGrid}>
                {themeSwatches.map((sw) => {
                  const selected = theme === sw.mode;
                  return (
                    <Pressable
                      key={sw.mode}
                      onPress={() => {
                        triggerHaptic('selection');
                        setTheme(sw.mode);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.swatchTile,
                        {
                          borderColor: selected ? accent : t.hairline,
                          borderWidth: selected ? 2 : 1,
                          backgroundColor: t.plane,
                        },
                      ]}
                    >
                      <View style={[styles.swatchBox, { backgroundColor: sw.paper, borderColor: sw.ink }]}>
                        <View style={[styles.swatchInkStripe, { backgroundColor: sw.accent }]} />
                        <View style={[styles.swatchLine, { backgroundColor: sw.ink }]} />
                        <View style={[styles.swatchLineShort, { backgroundColor: sw.ink }]} />
                      </View>
                      <Text
                        style={[
                          styles.swatchLabel,
                          { color: selected ? accentText : t.fg },
                        ]}
                      >
                        {sw.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* 3. EXAM DATES */}
              <BoundSectionRule label="EXAM DATES" style={styles.ruleNoPad} />
              {isHer ? (
                <View style={[styles.ruleRowWrap, { borderBottomColor: t.fg }]}>
                  <Pressable
                    onPress={() =>
                      setEditingDateId(editingDateId === 'sem_exam' ? null : 'sem_exam')
                    }
                    accessibilityRole="button"
                    style={styles.lineRow}
                  >
                    <Calendar size={17} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>
                      Sem {profile?.nursingSemester ?? 3} exam date
                    </Text>
                    <Text style={[styles.rowRightMeta, { color: accentText }]}>
                      {profile?.semesterExamDate
                        ? formatFriendlyDate(profile.semesterExamDate)
                        : 'Not set'}
                    </Text>
                  </Pressable>
                  {editingDateId === 'sem_exam' ? (
                    <View style={styles.calendarWrap}>
                      <SimpleCalendarPicker
                        selectedDate={profile?.semesterExamDate ?? todayIso}
                        minDate={todayIso}
                        accentColor={accent}
                        onSelectDate={(iso) => {
                          updatePersonalScheduleConfig({ semesterExamDate: iso });
                          setEditingDateId(null);
                        }}
                      />
                      {profile?.semesterExamDate ? (
                        <Pressable
                          onPress={() => {
                            triggerHaptic('selection');
                            updatePersonalScheduleConfig({ semesterExamDate: null });
                            setEditingDateId(null);
                          }}
                          accessibilityRole="button"
                          style={styles.clearDateBtn}
                        >
                          <Text style={[styles.clearDateText, { color: t.nowText }]}>
                            CLEAR DATE
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : (
                HIS_EXAMS.map((exam, idx) => {
                  const val = examDates[exam.id] ?? null;
                  const open = editingDateId === exam.id;
                  return (
                    <View
                      key={exam.id}
                      style={[
                        styles.ruleRowWrap,
                        { borderBottomColor: idx === HIS_EXAMS.length - 1 ? t.fg : t.hairline },
                      ]}
                    >
                      <Pressable
                        onPress={() => setEditingDateId(open ? null : exam.id)}
                        accessibilityRole="button"
                        style={styles.lineRow}
                      >
                        <Calendar size={17} color={t.inkMuted} strokeWidth={1.9} />
                        <Text style={[styles.rowTitle, { color: t.fg }]}>{exam.label}</Text>
                        <Text
                          style={[
                            styles.rowRightMeta,
                            { color: val ? accentText : t.inkMuted },
                          ]}
                        >
                          {val ? formatFriendlyDate(val) : 'Not set'}
                        </Text>
                      </Pressable>
                      {open ? (
                        <View style={styles.calendarWrap}>
                          <SimpleCalendarPicker
                            selectedDate={val ?? todayIso}
                            minDate={todayIso}
                            accentColor={accent}
                            onSelectDate={(iso) => {
                              updatePersonalScheduleConfig({
                                examDates: { ...examDates, [exam.id]: iso },
                              });
                              setEditingDateId(null);
                            }}
                          />
                          {val ? (
                            <Pressable
                              onPress={() => {
                                triggerHaptic('selection');
                                updatePersonalScheduleConfig({
                                  examDates: { ...examDates, [exam.id]: null },
                                });
                                setEditingDateId(null);
                              }}
                              accessibilityRole="button"
                              style={styles.clearDateBtn}
                            >
                              <Text style={[styles.clearDateText, { color: t.nowText }]}>
                                CLEAR DATE
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}

              {/* 4. CRAFT & STUDY */}
              <BoundSectionRule label="CRAFT & STUDY" style={styles.ruleNoPad} />
              <View style={[styles.switchRow, { borderBottomColor: t.hairline }]}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Haptics</Text>
                <Switch
                  value={hapticsEnabled}
                  onValueChange={(v) => setHapticsEnabled(v)}
                  trackColor={{ false: t.hairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>

              <View style={[styles.switchRow, { borderBottomColor: t.hairline }]}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Ink &amp; petal animations</Text>
                <Switch
                  value={sakugaEnabled}
                  onValueChange={(v) => setSakugaEnabled(v)}
                  trackColor={{ false: t.hairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>

              <View style={[styles.switchRow, { borderBottomColor: isHer ? t.fg : t.hairline }]}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Sounds</Text>
                <Switch
                  value={sfxEnabled}
                  onValueChange={(v) => setSfxEnabled(v)}
                  trackColor={{ false: t.hairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>

              {!isHer ? (
                <Pressable
                  onPress={() => {
                    onClose();
                    setTimeout(() => openTypingLog(), 150);
                  }}
                  accessibilityRole="button"
                  style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.fg }]}
                >
                  <Keyboard size={18} color={t.fg} strokeWidth={2} />
                  <Text style={[styles.rowTitle, { color: t.fg }]}>Typing score log</Text>
                  <ChevronRight size={16} color={t.inkMuted} />
                </Pressable>
              ) : null}

              {/* 5. COLLAPSED BACKUP, SYNC & RESET DRAWER */}
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setDrawerOpen((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityState={{ expanded: drawerOpen }}
                style={[styles.drawerToggle, { borderTopColor: t.fg, borderBottomColor: t.fg, backgroundColor: t.plane }]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.drawerTitle, { color: t.fg }]}>
                    BACKUP, SYNC &amp; RESET
                  </Text>
                  <Text style={[styles.drawerMeta, { color: t.inkMuted }]}>
                    v{APP_VERSION} · Pack v{livePack?.packVersion ?? 1}
                    {lastSyncAt > 0
                      ? ` · Synced ${new Date(lastSyncAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                      : ' · Offline-first'}
                  </Text>
                </View>
                {drawerOpen ? (
                  <ChevronUp size={18} color={t.fg} strokeWidth={2.2} />
                ) : (
                  <ChevronDown size={18} color={t.fg} strokeWidth={2.2} />
                )}
              </Pressable>

              {drawerOpen ? (
                <View style={styles.drawerBody}>
                  {/* Live Updates */}
                  <BoundSectionRule label="LIVE SYNC" style={styles.ruleNoPad} />
                  <View style={styles.nameRow}>
                    <Pressable
                      onPress={() => {
                        void handleCheckLive();
                      }}
                      disabled={checkingLive}
                      accessibilityRole="button"
                      style={[styles.saveBtn, styles.flex, { backgroundColor: accent }]}
                    >
                      <Text style={[styles.saveBtnText, { color: t.onFill }]}>
                        {checkingLive ? 'CHECKING...' : 'CHECK NOW'}
                      </Text>
                    </Pressable>
                    {isHer ? (
                      <Pressable
                        onPress={() => setShowNotesPaste((v) => !v)}
                        accessibilityRole="button"
                        style={[styles.outlineBtn, { borderColor: t.fg, backgroundColor: t.plane }]}
                      >
                        <Text style={[styles.outlineBtnText, { color: t.fg }]}>
                          PASTE NOTES
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {hasPendingApkUpdate(livePack) && livePack?.latestRelease ? (
                    <Pressable
                      onPress={() => {
                        void Linking.openURL(livePack.latestRelease!.apkUrl);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.lineRow,
                        {
                          borderBottomWidth: 1,
                          borderBottomColor: accent,
                          backgroundColor: t.accentSoft,
                          paddingHorizontal: 10,
                        },
                      ]}
                    >
                      <Download size={18} color={accentText} strokeWidth={2} />
                      <View style={styles.flex}>
                        <Text style={[styles.rowTitle, { color: accentText }]}>
                          Update v{livePack.latestRelease.version} ready
                        </Text>
                        <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                          Tap to download APK (installs over app safely)
                        </Text>
                      </View>
                      <ChevronRight size={16} color={accentText} />
                    </Pressable>
                  ) : null}

                  {isHer ? (
                    <View>
                      <Pressable
                        onPress={() => setShowLiveAdv((v) => !v)}
                        accessibilityRole="button"
                        style={styles.advLinkRow}
                      >
                        <Text style={[styles.fieldLabel, { color: t.inkMuted }]}>
                          {showLiveAdv ? 'HIDE PRIVATE NOTES FEED ▴' : 'PRIVATE NOTES FEED ▾'}
                        </Text>
                      </Pressable>
                      {showLiveAdv ? (
                        <View style={styles.nameRow}>
                          <TextInput
                            value={privateUrlDraft}
                            onChangeText={setPrivateUrlDraft}
                            placeholder="https://gist.githubusercontent.com/.../raw"
                            placeholderTextColor={t.inkMuted}
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[
                              styles.nameInput,
                              {
                                color: t.fg,
                                borderBottomColor: t.fg,
                                backgroundColor: t.plane,
                              },
                            ]}
                          />
                          <Pressable
                            onPress={() => {
                              setPrivateNotesFeedUrl(privateUrlDraft);
                              triggerHaptic('success');
                              showKuonAlert('Saved', 'Private notes URL saved. Tap Check Now to sync.', undefined, 'action');
                            }}
                            accessibilityRole="button"
                            style={[styles.saveBtn, { backgroundColor: accent }]}
                          >
                            <Text style={[styles.saveBtnText, { color: t.onFill }]}>SAVE</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {showNotesPaste ? (
                    <View style={styles.monoBox}>
                      <TextInput
                        value={notesPasteDraft}
                        onChangeText={setNotesPasteDraft}
                        multiline
                        placeholder='{"notes":[{"id":"n1","text":"Good luck today"}]}'
                        placeholderTextColor={t.inkMuted}
                        textAlignVertical="top"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[
                          styles.restoreInput,
                          { color: t.fg, borderColor: t.fg, backgroundColor: t.plane },
                        ]}
                      />
                      <Pressable
                        onPress={() => {
                          const res = importPrivateNotesJsonOffline(notesPasteDraft);
                          if (res.ok) {
                            setNotesPasteDraft('');
                            setShowNotesPaste(false);
                            triggerHaptic('success');
                            showKuonAlert('Notes saved', `Imported ${res.count} notes to your envelope.`, undefined, 'action');
                          } else {
                            showKuonAlert('Invalid notes JSON', res.error);
                          }
                        }}
                        accessibilityRole="button"
                        style={[styles.saveBtn, { backgroundColor: accent }]}
                      >
                        <Text style={[styles.saveBtnText, { color: t.onFill }]}>IMPORT NOTES</Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {/* Backup */}
                  <BoundSectionRule label="BACKUP" style={styles.ruleNoPad} />
                  <Pressable
                    onPress={handleExport}
                    accessibilityRole="button"
                    style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.hairline }]}
                  >
                    <Download size={18} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>Export backup JSON</Text>
                    <ChevronRight size={16} color={t.inkMuted} />
                  </Pressable>
                  <Pressable
                    onPress={handlePickJsonBackup}
                    accessibilityRole="button"
                    style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.hairline }]}
                  >
                    <FolderOpen size={18} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>Restore from file</Text>
                    <ChevronRight size={16} color={t.inkMuted} />
                  </Pressable>
                  <Pressable
                    onPress={() => setShowRestoreBox((v) => !v)}
                    accessibilityRole="button"
                    style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.fg }]}
                  >
                    <Upload size={18} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>Paste backup JSON</Text>
                    <ChevronRight size={16} color={t.inkMuted} />
                  </Pressable>

                  {showRestoreBox ? (
                    <View style={styles.monoBox}>
                      <TextInput
                        value={restoreText}
                        onChangeText={setRestoreText}
                        multiline
                        placeholder="Paste exported JSON here"
                        placeholderTextColor={t.inkMuted}
                        textAlignVertical="top"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[
                          styles.restoreInput,
                          { color: t.fg, borderColor: t.fg, backgroundColor: t.plane },
                        ]}
                      />
                      <Pressable
                        onPress={handleRestore}
                        accessibilityRole="button"
                        style={[styles.saveBtn, { backgroundColor: accent }]}
                      >
                        <Text style={[styles.saveBtnText, { color: t.onFill }]}>
                          RESTORE BACKUP
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {/* Reset */}
                  <BoundSectionRule label="RESET" style={styles.ruleNoPad} />
                  <Pressable
                    onPress={handleResetWorkspace}
                    accessibilityRole="button"
                    style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.hairline }]}
                  >
                    <RotateCcw size={18} color={t.inkMuted} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>
                      Reset Workspace Progress
                    </Text>
                    <ChevronRight size={16} color={t.inkMuted} />
                  </Pressable>
                  <Pressable
                    onPress={handleFactoryReset}
                    accessibilityRole="button"
                    style={[styles.lineRow, { borderBottomWidth: 1, borderBottomColor: t.nowFill }]}
                  >
                    <Trash2 size={18} color={t.nowText} strokeWidth={1.9} />
                    <Text style={[styles.rowTitle, { color: t.nowText }]}>
                      Clear All Data &amp; Start Fresh
                    </Text>
                    <ChevronRight size={16} color={t.nowText} />
                  </Pressable>
                </View>
              ) : null}

              <Text style={[styles.colophonFoot, { color: t.inkMuted }]}>
                KUON · BOUND STUDY NOTEBOOK · v{APP_VERSION}
              </Text>
            </ScrollView>
          </KeyboardAvoidingView>
        </BoundBookShell>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 2,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  subtitle: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 8,
    gap: 10,
  },
  ruleNoPad: { paddingHorizontal: 0, marginTop: 10 },
  segRow: { flexDirection: 'row', borderWidth: 1.5 },
  segBtn: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  fieldRow: { paddingVertical: 10, borderBottomWidth: 1, gap: 6 },
  fieldLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  nameRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: {
    flex: 1,
    minHeight: 44,
    borderBottomWidth: 1.5,
    paddingHorizontal: 10,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  saveBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.7 },
  outlineBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  semRow: { flexDirection: 'row', gap: 6, paddingTop: 2 },
  semCell: {
    minWidth: 44,
    minHeight: 44,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semText: { fontFamily: FONTS.condensed, fontSize: 18, fontVariant: ['tabular-nums'] },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  swatchTile: {
    minWidth: 68,
    flex: 1,
    padding: 8,
    alignItems: 'center',
    gap: 6,
  },
  swatchBox: {
    width: '100%',
    height: 36,
    borderWidth: 1.5,
    padding: 5,
    justifyContent: 'space-between',
  },
  swatchInkStripe: { width: '100%', height: 6 },
  swatchLine: { width: '80%', height: 2 },
  swatchLineShort: { width: '50%', height: 2 },
  swatchLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  ruleRowWrap: { borderBottomWidth: 1 },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    minHeight: 54,
    borderBottomWidth: 1,
    gap: 12,
  },
  switchTextCol: { flex: 1, gap: 2 },
  rowTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 15 },
  rowSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  rowRightMeta: { fontFamily: FONTS.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  calendarWrap: { paddingBottom: 12 },
  clearDateBtn: {
    alignSelf: 'flex-end',
    minHeight: 40,
    paddingHorizontal: 10,
    justifyContent: 'center',
    marginTop: 6,
  },
  clearDateText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  drawerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 8,
    minHeight: 56,
    marginTop: 14,
  },
  drawerTitle: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  drawerMeta: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2, fontVariant: ['tabular-nums'] },
  drawerBody: { gap: 8, paddingTop: 4 },
  advLinkRow: { minHeight: 38, justifyContent: 'center' },
  monoBox: { gap: 8, paddingVertical: 8 },
  restoreInput: {
    minHeight: 140,
    borderWidth: 1.5,
    padding: 10,
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
  colophonFoot: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.9,
    textAlign: 'center',
    marginTop: 18,
  },
});
