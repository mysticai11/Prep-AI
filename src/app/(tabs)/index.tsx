import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { SheetModal } from '../../components/SheetModal';
import { SwissSwipeBlock } from '../../components/SwissSwipeBlock';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { SyllabusImportModal } from '../../components/syllabus/SyllabusImportModal';
import { previewSfxBurst } from '../../core/native/sfxAndPdf';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE, type SwissThemeMode } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

function formatDayLabel(startDate: string | null | undefined, dayIndex: number): string {
  const base = (startDate ?? getLogicalStudyDate(Date.now())) as StudyDate;
  const iso = addDays(base, dayIndex - 1);
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function TodayScreen() {
  const t = useTokens();
  const theme = useExamStore((s) => s.theme);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const drillSessions = useExamStore((s) => s.drillSessions);

  const setTheme = useExamStore((s) => s.setTheme);
  const setActiveWorkspace = useExamStore((s) => s.setActiveWorkspace);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const setWorkspaceStartDate = useExamStore((s) => s.setWorkspaceStartDate);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const pushBlockToTomorrow = useExamStore((s) => s.pushBlockToTomorrow);
  const addTopicToDay = useExamStore((s) => s.addTopicToDay);
  const createCustomWorkspace = useExamStore((s) => s.createCustomWorkspace);
  const deleteCustomWorkspace = useExamStore((s) => s.deleteCustomWorkspace);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);

  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const setSakugaEnabled = useSakugaStore((s) => s.setSakugaEnabled);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [focusState, setFocusState] = useState<{
    visible: boolean;
    block: DbStudyBlockRow | null;
  }>({ visible: false, block: null });
  const [showSwitcher, setShowSwitcher] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showTypingLog, setShowTypingLog] = useState(false);
  const [showPickFromSyllabus, setShowPickFromSyllabus] = useState(false);
  const [newBlankName, setNewBlankName] = useState('');
  const [backupDraft, setBackupDraft] = useState('');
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

  const wsBlocks = useMemo(
    () => studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId),
    [studyBlocks, activeWorkspaceId],
  );
  const dayBlocks = useMemo(
    () => wsBlocks.filter((b) => b.day_index === selectedDayIndex),
    [wsBlocks, selectedDayIndex],
  );
  const doneCount = dayBlocks.filter((b) => b.status === 'DONE').length;
  const totalMins = dayBlocks.reduce((sum, b) => sum + b.mins, 0);
  const firstPendingId = dayBlocks.find((b) => b.status === 'PENDING')?.id ?? null;

  const customWorkspaces = useMemo(
    () => workspaces.filter((w) => w.is_custom === 1),
    [workspaces],
  );
  const starterWorkspaces = useMemo(
    () => workspaces.filter((w) => w.is_custom !== 1),
    [workspaces],
  );

  const pickableTopics = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => linkIds.has(ct.id) && ct.skipped !== 1);
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const todayStudyIso = getLogicalStudyDate(Date.now());
  const todaysDrills = useMemo(
    () => drillSessions.filter((d) => d.date_iso === todayStudyIso),
    [drillSessions, todayStudyIso],
  );
  const bestAvgSec = useMemo(() => {
    if (todaysDrills.length === 0) return null;
    return Math.min(...todaysDrills.map((d) => d.avg_sec)).toFixed(1);
  }, [todaysDrills]);

  const dateLabel = formatDayLabel(ws?.start_date, selectedDayIndex);

  const handleToggleDone = (blockId: string, originY?: number) => {
    const res = toggleBlockDone(blockId);
    const blk = dayBlocks.find((b) => b.id === blockId);
    if (blk && blk.status === 'PENDING') {
      if (res.allDayDone) {
        triggerSakuga({ kind: 'DAY_CLEARED', nonce: Date.now(), dayNumber: res.dayIndex });
      } else {
        triggerSakuga({ kind: 'BLOCK_DONE', nonce: Date.now(), originY });
      }
    }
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
      const today = getLogicalStudyDate(Date.now());
      const file = new FileSystem.File(FileSystem.Paths.cache, `kuon-backup-${today}.json`);
      file.write(raw);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Save Kuon backup file',
        });
        return;
      }
    } catch {
      // Fallback below shows JSON in box for manual copy.
    }
    Alert.alert('Backup ready', 'Backup JSON is shown in the text box below so you can copy it.');
  };

  const handleRestoreBackup = () => {
    if (!backupDraft.trim()) {
      Alert.alert('Paste backup JSON', 'Paste your exported JSON backup into the box first.');
      return;
    }
    const res = importBackupJson(backupDraft);
    Alert.alert(res.ok ? 'Restored' : 'Restore failed', res.message);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      {/* Row 1: Calm Masthead */}
      <View style={[styles.masthead, { borderBottomColor: t.line }]}>
        <Text style={[SWISS_TYPE.wordmark, { color: t.rose }]}>KUON</Text>
        <Pressable
          onPress={() => setShowSwitcher(true)}
          accessibilityRole="button"
          accessibilityLabel="Switch syllabus"
          style={[styles.wsPill, { borderColor: t.rule, backgroundColor: t.wash }]}
        >
          <Text numberOfLines={1} style={[styles.wsPillText, { color: t.text }]}>
            {ws?.name ?? 'My Syllabus'} ▾
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setShowSettings(true)}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={8}
          style={[styles.menuBtn, { borderColor: t.rule }]}
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 16, color: t.text }}>☰</Text>
        </Pressable>
      </View>

      {/* Row 2: Full-Width Date Bar + Standalone Timer CTA */}
      <View style={[styles.dateBar, { borderBottomColor: t.rule }]}>
        <View style={styles.dateNav}>
          <Pressable
            onPress={() => setSelectedDayIndex(Math.max(1, selectedDayIndex - 1))}
            accessibilityLabel="Previous day"
            hitSlop={8}
            style={[styles.navArrow, { borderColor: t.rule }]}
          >
            <Text style={[styles.navArrowText, { color: t.text }]}>‹</Text>
          </Pressable>
          <View style={styles.dateTextWrap}>
            <Text style={[styles.dayHeading, { color: t.text }]}>
              Day {selectedDayIndex} · {dateLabel}
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              {dayBlocks.length > 0
                ? `${doneCount}/${dayBlocks.length} done · ${totalMins}m planned`
                : 'No tasks scheduled'}
            </Text>
          </View>
          <Pressable
            onPress={() => setSelectedDayIndex(selectedDayIndex + 1)}
            accessibilityLabel="Next day"
            hitSlop={8}
            style={[styles.navArrow, { borderColor: t.rule }]}
          >
            <Text style={[styles.navArrowText, { color: t.text }]}>›</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            setFocusState({ visible: true, block: null });
          }}
          accessibilityRole="button"
          accessibilityLabel="Start free study timer"
          style={[styles.freeTimerBtn, { backgroundColor: t.rose }]}
        >
          <Text style={[styles.freeTimerText, { color: t.onRose }]}>▶ Start Timer</Text>
        </Pressable>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Compact Daily Sharp Start Strip */}
        <Pressable
          onPress={() => router.push('/drills')}
          style={[styles.sharpStrip, { backgroundColor: t.wash, borderBottomColor: t.line }]}
        >
          <View style={styles.flex1}>
            <Text style={[SWISS_TYPE.eyebrow, { color: t.ink }]}>SHARP START</Text>
            <Text style={[SWISS_TYPE.meta, { color: t.text, marginTop: 2 }]}>
              {todaysDrills.length > 0
                ? `${todaysDrills.length} sprint${todaysDrills.length === 1 ? '' : 's'} today · best ${bestAvgSec}s/Q`
                : '2-min Speed Maths & Reasoning warm-up'}
            </Text>
          </View>
          <Text style={[styles.sharpLink, { color: t.ink }]}>Start →</Text>
        </Pressable>

        {/* Breathable Full-Width Checklist */}
        {dayBlocks.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={[SWISS_TYPE.blockTitle, { color: t.text, textAlign: 'center' }]}>
              Nothing planned for Day {selectedDayIndex}
            </Text>
            <Text style={[SWISS_TYPE.body, { color: t.soft, textAlign: 'center' }]}>
              Pick topics from your syllabus, add a custom task, or load a Word/text syllabus.
            </Text>
            <View style={styles.emptyActions}>
              <Pressable
                onPress={() => setShowPickFromSyllabus(true)}
                style={[styles.primaryPill, { backgroundColor: t.ink }]}
              >
                <Text style={[styles.primaryPillText, { color: t.onInk }]}>+ From Syllabus</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowImport(true)}
                style={[styles.outlinePill, { borderColor: t.rule }]}
              >
                <Text style={[styles.outlinePillText, { color: t.text }]}>Import Syllabus</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          dayBlocks.map((block) => {
            const topic = block.topic_id
              ? canonicalTopics.find((ct) => ct.id === block.topic_id) ?? null
              : null;
            let subs: string[] = [];
            let subsDone: string[] = [];
            if (topic) {
              try {
                subs = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
                subsDone = topic.subtopics_done_json ? JSON.parse(topic.subtopics_done_json) : [];
              } catch {
                subs = [];
                subsDone = [];
              }
            }
            return (
              <SwissSwipeBlock
                key={block.id}
                block={block}
                isNext={block.id === firstPendingId}
                subtopics={subs}
                subtopicsDone={subsDone}
                onToggleSubtopic={
                  topic ? (st) => toggleTopicSubtopicDone(topic.id, st) : undefined
                }
                onPressBlock={() =>
                  setBlockEditor({ visible: true, mode: 'EDIT', block })
                }
                onStartFocus={() => setFocusState({ visible: true, block })}
                onToggleDone={(originY) => handleToggleDone(block.id, originY)}
                onPushTomorrow={() => pushBlockToTomorrow(block.id)}
              />
            );
          })
        )}

        {/* Quick Add Actions Below Checklist */}
        <View style={styles.bottomActions}>
          <Pressable
            onPress={() => setShowPickFromSyllabus(true)}
            style={[styles.addBtn, { borderColor: t.ink, backgroundColor: t.wash }]}
          >
            <Text style={[styles.addBtnText, { color: t.ink }]}>+ From Syllabus</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              setBlockEditor({ visible: true, mode: 'CREATE', block: null })
            }
            style={[styles.addBtn, { borderColor: t.rule }]}
          >
            <Text style={[styles.addBtnText, { color: t.text }]}>+ Custom Task</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Syllabus Switcher Sheet */}
      <SheetModal
        visible={showSwitcher}
        title="Your Syllabi"
        onClose={() => setShowSwitcher(false)}
      >
        <View style={styles.sheetGap}>
          <Pressable
            onPress={() => {
              setShowSwitcher(false);
              setShowImport(true);
            }}
            style={[styles.primaryPill, { backgroundColor: t.ink }]}
          >
            <Text style={[styles.primaryPillText, { color: t.onInk }]}>
              + Import Word (.docx) / Text Syllabus
            </Text>
          </Pressable>

          <View style={styles.inlineCreate}>
            <TextInput
              value={newBlankName}
              onChangeText={setNewBlankName}
              placeholder="New blank syllabus name"
              placeholderTextColor={t.soft}
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
            />
            <Pressable
              onPress={handleCreateBlank}
              style={[styles.smallBtn, { borderColor: t.rule }]}
            >
              <Text style={[styles.outlinePillText, { color: t.text }]}>Add</Text>
            </Pressable>
          </View>

          {customWorkspaces.length > 0 ? (
            <>
              <Text style={[SWISS_TYPE.eyebrow, { color: t.soft, marginTop: 6 }]}>
                MY CUSTOM SYLLABI
              </Text>
              {customWorkspaces.map((w) => {
                const active = w.id === activeWorkspaceId;
                return (
                  <View
                    key={w.id}
                    style={[
                      styles.wsRow,
                      {
                        borderColor: active ? t.ink : t.line,
                        backgroundColor: active ? t.wash : 'transparent',
                      },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        setActiveWorkspace(w.id);
                        setShowSwitcher(false);
                      }}
                      style={styles.flex1}
                    >
                      <Text style={[SWISS_TYPE.body, { fontFamily: ANEK_FONTS.semibold, color: t.text }]}>
                        {w.name}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Delete syllabus?', `Remove "${w.name}" and its scheduled blocks?`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteCustomWorkspace(w.id) },
                        ])
                      }
                      hitSlop={8}
                    >
                      <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Delete</Text>
                    </Pressable>
                  </View>
                );
              })}
            </>
          ) : null}

          <Pressable
            onPress={() => setShowTemplates((v) => !v)}
            style={styles.templatesToggle}
          >
            <Text style={[SWISS_TYPE.eyebrow, { color: t.soft }]}>
              STARTER TEMPLATES ({starterWorkspaces.length}) {showTemplates ? '▲' : '▼'}
            </Text>
          </Pressable>

          {showTemplates
            ? starterWorkspaces.map((w) => {
                const active = w.id === activeWorkspaceId;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => {
                      setActiveWorkspace(w.id);
                      setShowSwitcher(false);
                    }}
                    style={[
                      styles.wsRow,
                      {
                        borderColor: active ? t.ink : t.line,
                        backgroundColor: active ? t.wash : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[SWISS_TYPE.body, { fontFamily: active ? ANEK_FONTS.bold : ANEK_FONTS.medium, color: t.text }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })
            : null}
        </View>
      </SheetModal>

      {/* Pick Topic From Active Syllabus Sheet */}
      <SheetModal
        visible={showPickFromSyllabus}
        title={`Add to Day ${selectedDayIndex}`}
        onClose={() => setShowPickFromSyllabus(false)}
      >
        <View style={styles.sheetGap}>
          {pickableTopics.length === 0 ? (
            <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
              No topics in this syllabus yet. Import a file or add topics in the Syllabus tab.
            </Text>
          ) : (
            pickableTopics.map((topic) => (
              <Pressable
                key={topic.id}
                onPress={() => {
                  addTopicToDay({ dayIndex: selectedDayIndex, topicId: topic.id, mins: Math.round(Math.max(30, topic.est_hours * 30)) });
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                }}
                style={[styles.pickRow, { borderBottomColor: t.line }]}
              >
                <View style={styles.flex1}>
                  <Text style={[SWISS_TYPE.body, { fontFamily: ANEK_FONTS.semibold, color: t.text }]}>
                    {topic.title}
                  </Text>
                  <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                    {topic.subject} · {topic.mastery_status === 'SOLID' ? 'Done ✓' : topic.mastery_status === 'OKAY' ? 'Learning' : 'Not started'}
                  </Text>
                </View>
                <Text style={[SWISS_TYPE.meta, { color: t.ink, fontFamily: ANEK_FONTS.bold }]}>+ Add</Text>
              </Pressable>
            ))
          )}
        </View>
      </SheetModal>

      {/* Settings & Backup Sheet */}
      <SheetModal
        visible={showSettings}
        title="Settings"
        onClose={() => setShowSettings(false)}
      >
        <View style={styles.sheetGap}>
          <Text style={[SWISS_TYPE.eyebrow, { color: t.soft }]}>APPEARANCE</Text>
          <View style={styles.themeRow}>
            {(
              [
                ['LIGHT', 'Light'],
                ['MIDNIGHT', 'Midnight'],
                ['AMOLED', 'AMOLED'],
              ] as Array<[SwissThemeMode, string]>
            ).map(([mode, label]) => {
              const active = theme === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setTheme(mode)}
                  style={[
                    styles.themeChip,
                    {
                      borderColor: active ? t.ink : t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.toggleRow}>
            <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>Visual Effects (Sakuga VFX)</Text>
            <Pressable
              onPress={() => setSakugaEnabled(!sakugaEnabled)}
              style={[
                styles.smallToggle,
                { borderColor: t.rule, backgroundColor: sakugaEnabled ? t.ink : 'transparent' },
              ]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: sakugaEnabled ? t.onInk : t.text }}>
                {sakugaEnabled ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.toggleRow}>
            <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>Sound Effects (.wav)</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={previewSfxBurst} style={[styles.smallToggle, { borderColor: t.ink }]}>
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>Test</Text>
              </Pressable>
              <Pressable
                onPress={() => setSfxEnabled(!sfxEnabled)}
                style={[
                  styles.smallToggle,
                  { borderColor: t.rule, backgroundColor: sfxEnabled ? t.ink : 'transparent' },
                ]}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: sfxEnabled ? t.onInk : t.text }}>
                  {sfxEnabled ? 'ON' : 'OFF'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.toggleRow}>
            <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>
              Start Date: {ws?.start_date ?? getLogicalStudyDate(Date.now())}
            </Text>
            <Pressable
              onPress={() => setWorkspaceStartDate(getLogicalStudyDate(Date.now()))}
              style={[styles.smallToggle, { borderColor: t.ink }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>Set Today</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              setShowSettings(false);
              setShowTypingLog(true);
            }}
            style={[styles.outlinePill, { borderColor: t.rule }]}
          >
            <Text style={[styles.outlinePillText, { color: t.text }]}>Typing Score Log</Text>
          </Pressable>

          <Text style={[SWISS_TYPE.eyebrow, { color: t.soft, marginTop: 8 }]}>OFFLINE BACKUP (JSON v4)</Text>
          <View style={styles.themeRow}>
            <Pressable onPress={handleExportBackup} style={[styles.outlinePill, styles.flex1, { borderColor: t.ink }]}>
              <Text style={[styles.outlinePillText, { color: t.ink }]}>Export / Share</Text>
            </Pressable>
            <Pressable onPress={handleRestoreBackup} style={[styles.outlinePill, styles.flex1, { borderColor: t.rule }]}>
              <Text style={[styles.outlinePillText, { color: t.text }]}>Restore JSON</Text>
            </Pressable>
          </View>
          <TextInput
            value={backupDraft}
            onChangeText={setBackupDraft}
            multiline
            placeholder="Paste backup JSON here to restore..."
            placeholderTextColor={t.soft}
            style={[styles.backupInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
        </View>
      </SheetModal>

      <StudyBlockEditorSheet
        visible={blockEditor.visible}
        mode={blockEditor.mode}
        defaultDayIndex={selectedDayIndex}
        subjects={wsSubjects}
        block={blockEditor.block}
        onClose={() => setBlockEditor((prev) => ({ ...prev, visible: false }))}
      />
      <FocusEngineModal
        visible={focusState.visible}
        block={focusState.block}
        onClose={() => setFocusState((prev) => ({ ...prev, visible: false }))}
      />
      <SyllabusImportModal visible={showImport} onClose={() => setShowImport(false)} />
      <TypingLabModal visible={showTypingLog} onClose={() => setShowTypingLog(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  masthead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  wsPill: {
    flex: 1,
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  wsPillText: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 13.5,
  },
  menuBtn: {
    width: 38,
    height: 36,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dateBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
    gap: 12,
  },
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navArrow: {
    width: 36,
    height: 36,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  navArrowText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 20,
    lineHeight: 22,
  },
  dateTextWrap: { flex: 1, alignItems: 'center', gap: 2 },
  dayHeading: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 18,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  freeTimerBtn: {
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeTimerText: { fontFamily: ANEK_FONTS.bold, fontSize: 15 },
  scrollContent: { paddingBottom: 40 },
  sharpStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    gap: 12,
  },
  sharpLink: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  emptyBox: {
    paddingHorizontal: 24,
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  emptyActions: { flexDirection: 'row', gap: 10, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' },
  primaryPill: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  outlinePill: {
    height: 44,
    borderRadius: 22,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlinePillText: { fontFamily: ANEK_FONTS.bold, fontSize: 13.5 },
  bottomActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  addBtn: {
    flex: 1,
    height: 44,
    borderWidth: RULE_WIDTH,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: { fontFamily: ANEK_FONTS.bold, fontSize: 13.5 },
  sheetGap: { gap: 12 },
  inlineCreate: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 14,
  },
  smallBtn: {
    height: 42,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: RULE_WIDTH,
    gap: 10,
  },
  templatesToggle: { paddingTop: 10, paddingBottom: 2 },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  themeRow: { flexDirection: 'row', gap: 8 },
  themeChip: {
    flex: 1,
    height: 40,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  smallToggle: {
    borderWidth: RULE_WIDTH,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  backupInput: {
    borderWidth: RULE_WIDTH,
    minHeight: 90,
    padding: 10,
    textAlignVertical: 'top',
    fontFamily: ANEK_FONTS.regular,
    fontSize: 12,
  },
});
