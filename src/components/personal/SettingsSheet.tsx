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
  ChevronRight,
  Download,
  FolderOpen,
  Keyboard,
  RotateCcw,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react-native';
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
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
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
import { FONTS, GRID, RADIUS, type SwissThemeMode } from '../../theme/tokens';

const BASE_THEME_OPTIONS: Array<{ mode: SwissThemeMode; label: string }> = [
  { mode: 'SYSTEM', label: 'Auto' },
  { mode: 'LIGHT', label: 'Light' },
  { mode: 'MIDNIGHT', label: 'Midnight' },
  { mode: 'AMOLED', label: 'AMOLED' },
];

const HER_THEME_OPTIONS: Array<{ mode: SwissThemeMode; label: string }> = [
  { mode: 'SAKURA', label: 'Sakura' },
  ...BASE_THEME_OPTIONS,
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
  const themeOptions = isHer ? HER_THEME_OPTIONS : BASE_THEME_OPTIONS;

  const [nameDraft, setNameDraft] = useState('');
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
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
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <Text style={[styles.title, { color: t.fg }]}>SETTINGS</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              style={styles.closeBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accent} height={8} rows={2} opacity={0.18} />

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(insets.bottom, 32) + 12 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {/* PROFILE */}
            <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>PROFILE</Text>
            <View style={[styles.groupCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
              <View style={[styles.profileSegWrap, styles.rowBorder, { borderBottomColor: t.hairline }]}>
                <View style={[styles.profileSeg, { borderColor: t.fg }]}>
                  {(
                    [
                      { role: 'his_competitive', label: 'HIS PREP' },
                      { role: 'her_nursing', label: 'HER NURSING' },
                    ] as const
                  ).map((item) => {
                    const active = isHer ? item.role === 'her_nursing' : item.role === 'his_competitive';
                    return (
                      <Pressable
                        key={item.role}
                        onPress={() => {
                          if (active) return;
                          showKuonAlert(
                            `Switch to ${item.label}?`,
                            'Your current profile stays safely saved on this device.',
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
                          styles.profileSegBtn,
                          { backgroundColor: active ? accent : t.bg },
                        ]}
                      >
                        <Text style={[styles.profileSegText, { color: active ? t.onFill : t.fg }]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.nameWrap}>
                <Text style={[styles.inputLabel, { color: t.inkMuted }]}>DISPLAY NAME</Text>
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
                        borderColor: t.fg,
                        backgroundColor: t.bg,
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
            </View>

            {/* EXAM DATES */}
            <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>Exam dates</Text>
            <View style={[styles.groupCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              {isHer ? (
                <View style={styles.dateItemWrap}>
                  <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6 }}>
                    <Text style={[styles.inputLabel, { color: t.inkSecondary, marginBottom: 6 }]}>
                      B.Sc. Nursing semester
                    </Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ flexDirection: 'row', gap: 6 }}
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
                              styles.themePill,
                              {
                                borderColor: sel ? accent : t.borderHairline,
                                backgroundColor: sel ? accent : t.bgPaper,
                              },
                            ]}
                          >
                            <Text style={[styles.themeText, { color: sel ? t.onFill : t.inkPrimary }]}>
                              Sem {sem}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </View>
                  <Pressable
                    onPress={() =>
                      setEditingDateId(editingDateId === 'sem_exam' ? null : 'sem_exam')
                    }
                    accessibilityRole="button"
                    style={styles.groupRow}
                  >
                    <Calendar size={18} color={t.inkSecondary} strokeWidth={1.8} />
                    <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>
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
                            Clear exam date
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
                      style={
                        idx < HIS_EXAMS.length - 1
                          ? [styles.rowBorder, { borderBottomColor: t.borderHairline }]
                          : undefined
                      }
                    >
                      <Pressable
                        onPress={() => setEditingDateId(open ? null : exam.id)}
                        accessibilityRole="button"
                        style={styles.groupRow}
                      >
                        <Calendar size={17} color={t.inkSecondary} strokeWidth={1.8} />
                        <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>{exam.label}</Text>
                        <Text style={[styles.rowRightMeta, { color: val ? accentText : t.inkSecondary }]}>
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
                                Clear exam date
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>

            {/* STUDY TOOLS (His Mode) */}
            {!isHer ? (
              <>
                <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>STUDY TOOLS</Text>
                <View style={[styles.groupCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
                  <Pressable
                    onPress={() => {
                      onClose();
                      setTimeout(() => openTypingLog(), 150);
                    }}
                    accessibilityRole="button"
                    style={styles.groupRow}
                  >
                    <Keyboard size={18} color={t.fg} strokeWidth={2} />
                    <Text style={[styles.rowTitle, { color: t.fg }]}>Typing score log</Text>
                    <ChevronRight size={16} color={t.inkMuted} />
                  </Pressable>
                </View>
              </>
            ) : null}

            {/* APPEARANCE & STUDY STATUS */}
            <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>APPEARANCE &amp; PREFERENCES</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.themeRow}
            >
              {themeOptions.map((opt) => {
                const selected = theme === opt.mode;
                return (
                  <Pressable
                    key={opt.mode}
                    onPress={() => {
                      triggerHaptic('selection');
                      setTheme(opt.mode);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={[
                      styles.themePill,
                      {
                        borderColor: selected ? accent : t.fg,
                        backgroundColor: selected ? accent : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.themeText, { color: selected ? t.onFill : t.fg }]}>
                      {opt.label.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={[styles.groupCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
              {isHer ? (
                <View style={[styles.switchRow, styles.rowBorder, { borderBottomColor: t.hairline }]}>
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
              ) : (
                <View style={[styles.switchRow, styles.rowBorder, { borderBottomColor: t.hairline }]}>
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

              <View style={[styles.switchRow, styles.rowBorder, { borderBottomColor: t.borderHairline }]}>
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Haptics</Text>
                <Switch
                  value={hapticsEnabled}
                  onValueChange={(v) => setHapticsEnabled(v)}
                  trackColor={{ false: t.borderHairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>

              <View style={[styles.switchRow, styles.rowBorder, { borderBottomColor: t.borderHairline }]}>
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Ink &amp; petal animations</Text>
                <Switch
                  value={sakugaEnabled}
                  onValueChange={(v) => setSakugaEnabled(v)}
                  trackColor={{ false: t.borderHairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>

              <View style={styles.switchRow}>
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Sounds</Text>
                <Switch
                  value={sfxEnabled}
                  onValueChange={(v) => setSfxEnabled(v)}
                  trackColor={{ false: t.borderHairline, true: accent }}
                  thumbColor={t.onFill}
                />
              </View>
            </View>

            {/* LIVE UPDATES */}
            <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>Live updates</Text>
            <View style={[styles.groupCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              <View style={[styles.nameWrap, styles.rowBorder, { borderBottomColor: t.borderHairline }]}>
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>
                  App v{APP_VERSION} · Pack v{livePack?.packVersion ?? 1}
                </Text>
                <Text style={[styles.rowSub, { color: t.inkSecondary }]}>
                  {lastSyncAt > 0
                    ? `Last checked ${new Date(lastSyncAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                    : 'Offline-first · checks quietly when online'}
                </Text>
                <View style={[styles.nameRow, { marginTop: 6 }]}>
                  <Pressable
                    onPress={() => {
                      void handleCheckLive();
                    }}
                    disabled={checkingLive}
                    accessibilityRole="button"
                    style={[styles.saveBtn, { backgroundColor: accent, flex: 1 }]}
                  >
                    <Text style={[styles.saveBtnText, { color: t.onFill }]}>
                      {checkingLive ? 'Checking...' : 'Check Now'}
                    </Text>
                  </Pressable>
                  {isHer ? (
                    <Pressable
                      onPress={() => setShowNotesPaste((v) => !v)}
                      accessibilityRole="button"
                      style={[
                        styles.saveBtn,
                        { backgroundColor: t.bgPaper, borderWidth: 1, borderColor: t.borderHairline },
                      ]}
                    >
                      <Text style={[styles.saveBtnText, { color: t.inkPrimary }]}>Paste notes</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              {hasPendingApkUpdate(livePack) && livePack?.latestRelease ? (
                <Pressable
                  onPress={() => {
                    void Linking.openURL(livePack.latestRelease!.apkUrl);
                  }}
                  accessibilityRole="button"
                  style={[styles.groupRow, styles.rowBorder, { borderBottomColor: t.borderHairline, backgroundColor: t.accentSoft }]}
                >
                  <Download size={18} color={accentText} strokeWidth={2} />
                  <View style={styles.flex}>
                    <Text style={[styles.rowTitle, { color: accentText }]}>
                      Update v{livePack.latestRelease.version} ready
                    </Text>
                    <Text style={[styles.rowSub, { color: t.inkSecondary }]}>
                      Tap to download APK (installs over app safely)
                    </Text>
                  </View>
                  <ChevronRight size={16} color={accentText} />
                </Pressable>
              ) : null}

              {isHer ? (
                <View style={styles.nameWrap}>
                  <Pressable
                    onPress={() => setShowLiveAdv((v) => !v)}
                    accessibilityRole="button"
                    style={styles.advLinkRow}
                  >
                    <Text style={[styles.inputLabel, { color: t.inkMuted }]}>
                      {showLiveAdv ? 'HIDE ADVANCED NOTES FEED ▴' : 'ADVANCED: PRIVATE NOTES FEED ▾'}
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
                            borderColor: t.fg,
                            backgroundColor: t.bg,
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
            </View>

            {showNotesPaste ? (
              <View style={[styles.restoreCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                <TextInput
                  value={notesPasteDraft}
                  onChangeText={setNotesPasteDraft}
                  multiline
                  placeholder='{"notes":[{"id":"n1","text":"Good luck today"}]}'
                  placeholderTextColor={t.inkSecondary}
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.restoreInput,
                    { color: t.inkPrimary, borderColor: t.borderHairline, backgroundColor: t.bgPaper },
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
                  style={[styles.saveBtn, { backgroundColor: accent, minHeight: 44 }]}
                >
                  <Text style={[styles.saveBtnText, { color: t.onFill }]}>Import notes</Text>
                </Pressable>
              </View>
            ) : null}

            {/* DATA & BACKUP */}
            <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>Data &amp; backup</Text>
            <View style={[styles.groupCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              <Pressable
                onPress={handleExport}
                accessibilityRole="button"
                style={[styles.groupRow, styles.rowBorder, { borderBottomColor: t.borderHairline }]}
              >
                <Download size={18} color={t.inkSecondary} strokeWidth={1.8} />
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Export backup JSON</Text>
                <ChevronRight size={16} color={t.inkSecondary} />
              </Pressable>
              <Pressable
                onPress={handlePickJsonBackup}
                accessibilityRole="button"
                style={[styles.groupRow, styles.rowBorder, { borderBottomColor: t.borderHairline }]}
              >
                <FolderOpen size={18} color={t.inkSecondary} strokeWidth={1.8} />
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Restore from file</Text>
                <ChevronRight size={16} color={t.inkSecondary} />
              </Pressable>
              <Pressable
                onPress={() => setShowRestoreBox((v) => !v)}
                accessibilityRole="button"
                style={styles.groupRow}
              >
                <Upload size={18} color={t.inkSecondary} strokeWidth={1.8} />
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>Paste backup JSON</Text>
                <ChevronRight size={16} color={t.inkSecondary} />
              </Pressable>
            </View>

            {showRestoreBox ? (
              <View style={[styles.restoreCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                <TextInput
                  value={restoreText}
                  onChangeText={setRestoreText}
                  multiline
                  placeholder="Paste exported JSON here"
                  placeholderTextColor={t.inkSecondary}
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.restoreInput,
                    { color: t.inkPrimary, borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                  ]}
                />
                <Pressable
                  onPress={handleRestore}
                  accessibilityRole="button"
                  style={[styles.saveBtn, { backgroundColor: accent, minHeight: 44 }]}
                >
                  <Text style={[styles.saveBtnText, { color: t.onFill }]}>Restore backup</Text>
                </Pressable>
              </View>
            ) : null}

            {/* RESET */}
            <Text style={[styles.sectionLabel, { color: t.inkSecondary }]}>Reset</Text>
            <View style={[styles.groupCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              <Pressable
                onPress={handleResetWorkspace}
                accessibilityRole="button"
                style={[styles.groupRow, styles.rowBorder, { borderBottomColor: t.borderHairline }]}
              >
                <RotateCcw size={18} color={t.inkSecondary} strokeWidth={1.8} />
                <Text style={[styles.rowTitle, { color: t.inkPrimary }]}>
                  Reset Workspace Progress
                </Text>
                <ChevronRight size={16} color={t.inkSecondary} />
              </Pressable>
              <Pressable
                onPress={handleFactoryReset}
                accessibilityRole="button"
                style={styles.groupRow}
              >
                <Trash2 size={18} color={t.nowText} strokeWidth={1.8} />
                <Text style={[styles.rowTitle, { color: t.nowText }]}>
                  Clear All Data &amp; Start Fresh
                </Text>
                <ChevronRight size={16} color={t.nowText} />
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
    paddingHorizontal: GRID.outerMargin,
    minHeight: 58,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.bold, fontSize: 22 },
  closeBtn: { width: 42, minHeight: 42, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, paddingBottom: 40, gap: 12 },
  sectionLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    marginTop: 8,
    marginBottom: -4,
    paddingHorizontal: 2,
  },
  profileSegWrap: { padding: 12 },
  profileSeg: { flexDirection: 'row', borderWidth: 1, borderRadius: RADIUS.control, overflow: 'hidden' },
  profileSegBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  profileSegText: { fontFamily: FONTS.semibold, fontSize: 14 },
  advLinkRow: { minHeight: 34, justifyContent: 'center' },
  groupCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 52,
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 52,
    gap: 12,
  },
  switchTextCol: { flex: 1, gap: 2 },
  rowBorder: { borderBottomWidth: 1 },
  rowTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 15 },
  rowSub: { fontFamily: FONTS.regular, fontSize: 12 },
  rowRightMeta: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  nameWrap: { padding: 14, gap: 6 },
  inputLabel: { fontFamily: FONTS.medium, fontSize: 12 },
  nameRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  saveBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 14 },
  dateItemWrap: { overflow: 'hidden' },
  calendarWrap: { paddingHorizontal: 12, paddingBottom: 12 },
  clearDateBtn: {
    alignSelf: 'flex-end',
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
    marginTop: 6,
  },
  clearDateText: { fontFamily: FONTS.semibold, fontSize: 13 },
  themeRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  themePill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5 },
  restoreCard: {
    padding: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 10,
  },
  restoreInput: {
    minHeight: 140,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    padding: 10,
    fontFamily: FONTS.mono,
    fontSize: 12,
  },
});
