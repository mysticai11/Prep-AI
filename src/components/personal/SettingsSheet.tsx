import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ChevronRight, Download, FolderOpen, Keyboard, RotateCcw, Trash2, Upload, Users, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE, type SwissThemeMode } from '../../theme/tokens';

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

export function SettingsSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const theme = useExamStore((s) => s.theme);
  const setTheme = useExamStore((s) => s.setTheme);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);
  const eraseAllUserData = useExamStore((s) => s.eraseAllUserData);
  const resetWorkspaceProgress = useExamStore((s) => s.resetWorkspaceProgress);
  const updatePersonalScheduleConfig = useExamStore((s) => s.updatePersonalScheduleConfig);
  const switchPersonalUser = useExamStore((s) => s.switchPersonalUser);
  const openTypingLog = useModalHostStore((s) => s.openTypingLog);

  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const setSakugaEnabled = useSakugaStore((s) => s.setSakugaEnabled);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const hapticsEnabled = useSakugaStore((s) => s.hapticsEnabled);
  const setHapticsEnabled = useSakugaStore((s) => s.setHapticsEnabled);

  const [showRestoreBox, setShowRestoreBox] = useState(false);
  const [restoreText, setRestoreText] = useState('');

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
  const themeOptions = isHer ? HER_THEME_OPTIONS : BASE_THEME_OPTIONS;
  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? '');

  React.useEffect(() => {
    if (visible) {
      setNameDraft(profile?.displayName ?? '');
    }
  }, [visible, profile?.displayName]);

  const handleSaveName = () => {
    triggerHaptic('success');
    updatePersonalScheduleConfig({ displayName: nameDraft.trim() });
  };

  const handleExport = async () => {
    try {
      const raw = exportBackupJson();
      const file = new FileSystem.File(
        FileSystem.Paths.cache,
        `kuon-backup-${Date.now()}.json`,
      );
      file.write(raw);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export Kuon Backup',
        });
      } else {
        showKuonAlert('Backup created', 'Sharing is not available on this device.');
      }
    } catch {
      showKuonAlert('Backup failed', 'Could not export backup file. Please try again.');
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
      showKuonAlert('Restore failed', 'Could not read that file. Export a fresh JSON backup and try again.');
    }
  };

  const handleResetWorkspace = () => {
    showKuonAlert(
      'Reset workspace progress?',
      'Clears completed topics, weekly cards, class logs, and study history for this workspace. Your name, theme, role, and exam dates stay safe.',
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
              'Confirm to erase all data and return to the setup screen. (Export a backup first if you want a copy.)',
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

  const handleOpenTyping = () => {
    onClose();
    setTimeout(() => openTypingLog(), 150);
  };

  const handleSwitchPerson = () => {
    onClose();
    setTimeout(() => switchPersonalUser(), 150);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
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

        <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>THEME</Text>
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
                  accessibilityLabel={`Theme ${opt.label}`}
                  accessibilityState={{ selected }}
                  style={[
                    styles.themePill,
                    {
                      borderColor: selected ? accent : t.controlOutline,
                      backgroundColor: selected ? accent : t.plane,
                    },
                  ]}
                >
                  <Text style={[styles.themeText, { color: selected ? t.onFill : t.fg }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {isHer ? (
            <>
              <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 18 }]}>
                YOUR NAME
              </Text>
              <View style={styles.nameRow}>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Enter a name or nickname"
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveName}
                  accessibilityLabel="Your display name"
                  style={[
                    styles.nameInput,
                    { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                  ]}
                />
                <Pressable
                  onPress={handleSaveName}
                  accessibilityRole="button"
                  accessibilityLabel="Save display name"
                  style={[styles.nameSaveBtn, { backgroundColor: accent }]}
                >
                  <Text style={[styles.nameSaveText, { color: t.onFill }]}>SAVE</Text>
                </Pressable>
              </View>
            </>
          ) : null}

          <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 18 }]}>
            EFFECTS
          </Text>
          <View style={[styles.group, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <View style={[styles.switchRow, { borderBottomColor: t.hairline }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Manga ink effects</Text>
                <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                  Hand-drawn ticks &amp; ink slash on completion
                </Text>
              </View>
              <Switch
                value={sakugaEnabled}
                onValueChange={setSakugaEnabled}
                trackColor={{ false: t.hairline, true: accent }}
                thumbColor={t.onFill}
                accessibilityLabel="Toggle manga ink effects"
              />
            </View>
            <View style={[styles.switchRow, { borderBottomColor: t.hairline }]}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Haptics</Text>
                <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                  Subtle vibration feedback on taps
                </Text>
              </View>
              <Switch
                value={hapticsEnabled}
                onValueChange={setHapticsEnabled}
                trackColor={{ false: t.hairline, true: accent }}
                thumbColor={t.onFill}
                accessibilityLabel="Toggle haptics"
              />
            </View>
            <View style={styles.switchRow}>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: t.fg }]}>Sound effects</Text>
                <Text style={[styles.rowSub, { color: t.inkMuted }]}>
                  Subtle offline ink audio cues
                </Text>
              </View>
              <Switch
                value={sfxEnabled}
                onValueChange={setSfxEnabled}
                trackColor={{ false: t.hairline, true: accent }}
                thumbColor={t.onFill}
                accessibilityLabel="Toggle sound effects"
              />
            </View>
          </View>

          {!isHer ? (
            <>
              <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 18 }]}>
                JKSSB JA TOOL
              </Text>
              <Pressable
                onPress={handleOpenTyping}
                accessibilityRole="button"
                accessibilityLabel="Open Typing Lab"
                style={[styles.actionRow, { borderColor: t.hairline, backgroundColor: t.plane }]}
              >
                <Keyboard size={18} color={t.actionText} />
                <Text style={[styles.actionTitle, { color: t.fg }]}>Typing Lab (JKSSB JA)</Text>
                <ChevronRight size={18} color={t.inkMuted} />
              </Pressable>
            </>
          ) : null}

          <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 18 }]}>
            BACKUP
          </Text>
          <View style={[styles.group, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Pressable
              onPress={() => {
                void handleExport();
              }}
              accessibilityRole="button"
              accessibilityLabel="Export backup JSON"
              style={[styles.actionRowInner, { borderBottomColor: t.hairline }]}
            >
              <Download size={18} color={t.fg} />
              <Text style={[styles.actionTitle, { color: t.fg }]}>Export backup JSON</Text>
              <ChevronRight size={18} color={t.inkMuted} />
            </Pressable>
            <Pressable
              onPress={() => {
                void handlePickJsonBackup();
              }}
              accessibilityRole="button"
              accessibilityLabel="Pick backup JSON file"
              style={[styles.actionRowInner, { borderBottomColor: t.hairline }]}
            >
              <FolderOpen size={18} color={t.fg} />
              <Text style={[styles.actionTitle, { color: t.fg }]}>Pick JSON file</Text>
              <ChevronRight size={18} color={t.inkMuted} />
            </Pressable>
            <Pressable
              onPress={() => setShowRestoreBox((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Paste backup JSON"
              style={styles.actionRowInner}
            >
              <Upload size={18} color={t.fg} />
              <Text style={[styles.actionTitle, { color: t.fg }]}>Paste JSON backup</Text>
              <ChevronRight size={18} color={t.inkMuted} />
            </Pressable>
          </View>

          {showRestoreBox ? (
            <View style={styles.restoreWrap}>
              <TextInput
                value={restoreText}
                onChangeText={setRestoreText}
                multiline
                placeholder="Paste exported JSON backup here..."
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Backup JSON input"
                style={[
                  styles.monoBox,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />
              <Pressable
                onPress={handleRestore}
                accessibilityRole="button"
                accessibilityLabel="Apply backup JSON"
                style={[styles.restoreBtn, { backgroundColor: accent }]}
              >
                <Text style={[styles.restoreBtnText, { color: t.onFill }]}>RESTORE BACKUP</Text>
              </Pressable>
            </View>
          ) : null}

          <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 18 }]}>
            PROFILE
          </Text>
          <Pressable
            onPress={handleSwitchPerson}
            accessibilityRole="button"
            accessibilityLabel="Switch person"
            style={[styles.actionRow, { borderColor: t.hairline, backgroundColor: t.plane }]}
          >
            <Users size={18} color={t.fg} />
            <Text style={[styles.actionTitle, { color: t.fg }]}>Switch Person</Text>
            <ChevronRight size={18} color={t.inkMuted} />
          </Pressable>

          <Text style={[styles.sectionLabel, { color: t.nowText, marginTop: 22 }]}>
            DANGER ZONE
          </Text>
          <Pressable
            onPress={handleResetWorkspace}
            accessibilityRole="button"
            accessibilityLabel="Reset workspace progress"
            style={[styles.actionRow, { borderColor: t.controlOutline, backgroundColor: t.plane }]}
          >
            <RotateCcw size={18} color={t.fg} />
            <Text style={[styles.actionTitle, { color: t.fg }]}>
              Reset Workspace Progress
            </Text>
            <ChevronRight size={18} color={t.inkMuted} />
          </Pressable>
          <Pressable
            onPress={handleFactoryReset}
            accessibilityRole="button"
            accessibilityLabel="Clear all data and start fresh"
            style={[styles.actionRow, { borderColor: t.nowFill, backgroundColor: t.plane }]}
          >
            <Trash2 size={18} color={t.nowText} />
            <Text style={[styles.actionTitle, { color: t.nowText }]}>
              Clear All Data &amp; Start Fresh
            </Text>
            <ChevronRight size={18} color={t.nowText} />
          </Pressable>
        </ScrollView>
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
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleThick,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 32, gap: 8 },
  sectionLabel: { ...TYPE.label, fontSize: 11, letterSpacing: 1, marginBottom: 2 },
  themeRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  themePill: {
    minWidth: 72,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeText: { fontFamily: FONTS.semibold, fontSize: 12 },
  nameRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  nameSaveBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameSaveText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.7 },
  group: { borderWidth: GRID.ruleHair },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 60,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  rowSub: { ...TYPE.meta },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    borderWidth: GRID.ruleHair,
  },
  actionRowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    borderBottomWidth: GRID.ruleHair,
  },
  actionTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14 },
  restoreWrap: { gap: 8, marginTop: 8 },
  monoBox: {
    minHeight: 120,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    padding: 10,
    textAlignVertical: 'top',
    fontFamily: 'IBMPlexMono_400Regular',
    fontSize: 12,
  },
  restoreBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreBtnText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
