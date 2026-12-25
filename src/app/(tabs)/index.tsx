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
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react-native';
import { SheetModal } from '../../components/SheetModal';
import { SwissSwipeBlock } from '../../components/SwissSwipeBlock';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { SyllabusImportModal } from '../../components/syllabus/SyllabusImportModal';
import { previewSfxBurst } from '../../core/native/sfxAndPdf';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { auditSyllabusCoverage, parseStringList } from '../../core/trustAudit';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, RADIUS, TYPE, type SwissThemeMode } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

function formatDayLabel(startDate: string | null | undefined, dayIndex: number): string {
  const base = (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
    ? startDate
    : getLogicalStudyDate(Date.now())) as StudyDate;
  const iso = addDays(base, Math.max(0, dayIndex - 1));
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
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

  const setTheme = useExamStore((s) => s.setTheme);
  const setActiveWorkspace = useExamStore((s) => s.setActiveWorkspace);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const pushBlockToTomorrow = useExamStore((s) => s.pushBlockToTomorrow);
  const addTopicToDay = useExamStore((s) => s.addTopicToDay);
  const createCustomWorkspace = useExamStore((s) => s.createCustomWorkspace);
  const deleteCustomWorkspace = useExamStore((s) => s.deleteCustomWorkspace);
  const recoverOverdueBlocks = useExamStore((s) => s.recoverOverdueBlocks);
  const setWorkspaceStartDate = useExamStore((s) => s.setWorkspaceStartDate);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);

  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const setSakugaEnabled = useSakugaStore((s) => s.setSakugaEnabled);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [showSwitcher, setShowSwitcher] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showOverdueSheet, setShowOverdueSheet] = useState(false);
  const [showPickFromSyllabus, setShowPickFromSyllabus] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showTypingLog, setShowTypingLog] = useState(false);
  const [newBlankName, setNewBlankName] = useState('');
  const [backupDraft, setBackupDraft] = useState('');

  const [focusState, setFocusState] = useState<{
    visible: boolean;
    block: DbStudyBlockRow | null;
  }>({ visible: false, block: null });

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
  const dateLabel = formatDayLabel(ws?.start_date, selectedDayIndex);

  const audit = useMemo(
    () =>
      auditSyllabusCoverage({
        workspace: ws,
        topics: canonicalTopics,
        workspaceTopics,
        blocks: studyBlocks,
        currentDayIndex: selectedDayIndex,
        todayIso,
      }),
    [ws, canonicalTopics, workspaceTopics, studyBlocks, selectedDayIndex, todayIso],
  );

  const dayBlocks = useMemo(
    () =>
      studyBlocks
        .filter((b) => b.workspace_id === activeWorkspaceId && b.day_index === selectedDayIndex)
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'PENDING' ? -1 : 1;
          return 0;
        }),
    [studyBlocks, activeWorkspaceId, selectedDayIndex],
  );

  const doneCount = dayBlocks.filter((b) => b.status === 'DONE').length;
  const totalMins = dayBlocks.reduce((sum, b) => sum + b.mins, 0);
  const donePct = dayBlocks.length > 0 ? Math.round((doneCount / dayBlocks.length) * 100) : 0;
  const firstPendingId = dayBlocks.find((b) => b.status === 'PENDING')?.id ?? null;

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

  const customWorkspaces = workspaces.filter((w) => (w.is_custom ?? 0) === 1);
  const starterWorkspaces = workspaces.filter((w) => (w.is_custom ?? 0) !== 1);

  const handleToggleDone = (blockId: string, originY?: number) => {
    const blk = dayBlocks.find((b) => b.id === blockId);
    const res = toggleBlockDone(blockId);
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
    Alert.alert('Backup ready', 'Backup JSON is shown in the box below so you can copy it.');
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
      {/* Row 1: Crisp Full-Bleed Swiss Masthead */}
      <View style={[styles.masthead, { borderBottomColor: t.line }]}>
        <Text style={[TYPE.wordmark, { color: t.rose }]}>KUON</Text>

        <Pressable
          onPress={() => setShowSwitcher(true)}
          accessibilityRole="button"
          accessibilityLabel="Switch syllabus"
          style={styles.wsBtn}
        >
          {audit.isVerifiedByUser ? (
            <ShieldCheck size={15} strokeWidth={2} color={t.success} />
          ) : null}
          <Text numberOfLines={1} style={[styles.wsBtnText, { color: t.soft }]}>
            {ws?.name ?? 'My syllabus'}
          </Text>
          <ChevronDown size={15} strokeWidth={1.8} color={t.muted} />
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            setFocusState({ visible: true, block: null });
          }}
          accessibilityRole="button"
          accessibilityLabel="Open study timer"
          hitSlop={8}
          style={styles.headerIcon}
        >
          <Clock size={20} strokeWidth={1.8} color={t.rose} />
        </Pressable>

        <Pressable
          onPress={() => setShowSettings(true)}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={8}
          style={styles.headerIcon}
        >
          <SlidersHorizontal size={19} strokeWidth={1.8} color={t.soft} />
        </Pressable>
      </View>

      {/* Row 2: Open Editorial Date Header (ZERO Box Wrapper!) */}
      <View style={styles.dateHeader}>
        <Pressable
          onPress={() => setSelectedDayIndex(Math.max(1, selectedDayIndex - 1))}
          accessibilityLabel="Previous day"
          hitSlop={10}
          style={styles.arrowHit}
        >
          <ChevronLeft size={22} strokeWidth={2} color={t.soft} />
        </Pressable>

        <View style={styles.dateCenter}>
          <Text style={[styles.dayTitle, { color: t.text }]}>
            Day {selectedDayIndex} · {dateLabel}
          </Text>
          <Text style={[TYPE.mono, { color: t.soft }]}>
            {dayBlocks.length > 0
              ? `${doneCount}/${dayBlocks.length} done · ${totalMins}m`
              : 'No tasks scheduled'}
          </Text>
        </View>

        <Pressable
          onPress={() => setSelectedDayIndex(selectedDayIndex + 1)}
          accessibilityLabel="Next day"
          hitSlop={10}
          style={styles.arrowHit}
        >
          <ChevronRight size={22} strokeWidth={2} color={t.soft} />
        </Pressable>
      </View>

      {/* Edge-to-Edge 3px Signature Progress Line */}
      <View style={[styles.progressTrack, { backgroundColor: t.line }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${donePct}%`,
              backgroundColor: donePct === 100 && dayBlocks.length > 0 ? t.success : t.ink,
            },
          ]}
        />
      </View>

      {/* Single Quiet 1-Line Overdue Link (Never Pushes Tasks Down With a Big Card) */}
      {audit.overdueBlocks.length > 0 ? (
        <Pressable
          onPress={() => setShowOverdueSheet(true)}
          style={[styles.overdueBar, { backgroundColor: t.wash, borderBottomColor: t.line }]}
        >
          <Clock size={15} strokeWidth={1.9} color={t.rose} />
          <Text style={[styles.overdueText, { color: t.text }]}>
            {audit.overdueBlocks.length} unfinished from earlier days
          </Text>
          <Text style={[styles.overdueLink, { color: t.rose }]}>Review</Text>
          <ArrowRight size={14} strokeWidth={2} color={t.rose} />
        </Pressable>
      ) : null}

      {/* Straight Into Full-Bleed Breathy Checklist */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
        {dayBlocks.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[TYPE.itemTitle, { color: t.text, textAlign: 'center' }]}>
              Nothing planned for Day {selectedDayIndex}
            </Text>
            <Text style={[TYPE.body, { color: t.soft, textAlign: 'center' }]}>
              Add topics from your syllabus, create a custom task, or import a file.
            </Text>
            <View style={styles.emptyBtns}>
              <Pressable
                onPress={() => setShowPickFromSyllabus(true)}
                style={[styles.solidBtn, { backgroundColor: t.ink }]}
              >
                <Text style={[styles.solidBtnText, { color: t.onInk }]}>From syllabus</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowImport(true)}
                style={[styles.outlineBtn, { borderColor: t.rule }]}
              >
                <Text style={[styles.outlineBtnText, { color: t.text }]}>Import file</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          dayBlocks.map((block) => {
            const topic = block.topic_id
              ? canonicalTopics.find((ct) => ct.id === block.topic_id) ?? null
              : null;
            const subs = topic ? parseStringList(topic.subtopics_json) : [];
            const subsDone = topic ? parseStringList(topic.subtopics_done_json) : [];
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
                onPressBlock={() => setBlockEditor({ visible: true, mode: 'EDIT', block })}
                onStartFocus={() => setFocusState({ visible: true, block })}
                onToggleDone={(originY) => handleToggleDone(block.id, originY)}
                onPushTomorrow={() => pushBlockToTomorrow(block.id)}
              />
            );
          })
        )}

        {/* Quiet Borderless Footer Add Actions */}
        <View style={styles.footerAdd}>
          <Pressable onPress={() => setShowPickFromSyllabus(true)} style={styles.footerLink}>
            <Plus size={16} strokeWidth={2} color={t.ink} />
            <Text style={[styles.footerLinkText, { color: t.ink }]}>From syllabus</Text>
          </Pressable>
          <Pressable
            onPress={() => setBlockEditor({ visible: true, mode: 'CREATE', block: null })}
            style={styles.footerLink}
          >
            <Plus size={16} strokeWidth={2} color={t.soft} />
            <Text style={[styles.footerLinkText, { color: t.soft }]}>Custom task</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Overdue Recovery Sheet */}
      <SheetModal
        visible={showOverdueSheet}
        title={`${audit.overdueBlocks.length} unfinished tasks`}
        onClose={() => setShowOverdueSheet(false)}
      >
        <View style={styles.sheetGap}>
          <Text style={[TYPE.body, { color: t.soft }]}>
            Choose how to catch up without losing any task:
          </Text>
          <Pressable
            onPress={() => {
              recoverOverdueBlocks('MOVE_TO_TODAY');
              setShowOverdueSheet(false);
            }}
            style={[styles.solidBtn, { backgroundColor: t.ink }]}
          >
            <Text style={[styles.solidBtnText, { color: t.onInk }]}>
              Move all to Day {selectedDayIndex}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              recoverOverdueBlocks('SPREAD_3_DAYS');
              setShowOverdueSheet(false);
            }}
            style={[styles.outlineBtn, { borderColor: t.rule }]}
          >
            <Text style={[styles.outlineBtnText, { color: t.text }]}>Spread over next 3 days</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              recoverOverdueBlocks('SHIFT_SCHEDULE_1_DAY');
              setShowOverdueSheet(false);
            }}
            style={[styles.outlineBtn, { borderColor: t.rule }]}
          >
            <Text style={[styles.outlineBtnText, { color: t.text }]}>Shift schedule forward</Text>
          </Pressable>
          <View style={[styles.ovList, { borderTopColor: t.line }]}>
            {audit.overdueBlocks.map((b) => (
              <View key={b.id} style={[styles.ovItem, { borderBottomColor: t.line }]}>
                <Text style={[TYPE.mono, { color: t.rose }]}>Day {b.day_index}</Text>
                <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>{b.title}</Text>
              </View>
            ))}
          </View>
        </View>
      </SheetModal>

      {/* Syllabus Switcher Sheet */}
      <SheetModal
        visible={showSwitcher}
        title="Your syllabuses"
        onClose={() => setShowSwitcher(false)}
      >
        <View style={styles.sheetGap}>
          <Pressable
            onPress={() => {
              setShowSwitcher(false);
              setShowImport(true);
            }}
            style={[styles.solidBtn, { backgroundColor: t.ink }]}
          >
            <Upload size={16} strokeWidth={2} color={t.onInk} />
            <Text style={[styles.solidBtnText, { color: t.onInk }]}>Import Word or text file</Text>
          </Pressable>

          <View style={styles.inlineCreate}>
            <TextInput
              value={newBlankName}
              onChangeText={setNewBlankName}
              placeholder="New blank syllabus name"
              placeholderTextColor={t.muted}
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
            />
            <Pressable
              onPress={handleCreateBlank}
              style={[styles.outlineBtn, { borderColor: t.rule, paddingHorizontal: 18 }]}
            >
              <Text style={[styles.outlineBtnText, { color: t.text }]}>Add</Text>
            </Pressable>
          </View>

          {customWorkspaces.length > 0 ? (
            <View style={styles.group}>
              <Text style={[TYPE.meta, { color: t.muted }]}>Custom syllabuses</Text>
              {customWorkspaces.map((w) => {
                const active = w.id === activeWorkspaceId;
                return (
                  <View
                    key={w.id}
                    style={[
                      styles.wsRow,
                      { borderBottomColor: t.line, backgroundColor: active ? t.wash : 'transparent' },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        setActiveWorkspace(w.id);
                        setShowSwitcher(false);
                      }}
                      style={styles.wsRowMain}
                    >
                      <ShieldCheck size={15} strokeWidth={2} color={t.success} />
                      <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>{w.name}</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        Alert.alert('Delete syllabus', `Remove "${w.name}" and its scheduled blocks?`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteCustomWorkspace(w.id) },
                        ])
                      }
                      hitSlop={8}
                    >
                      <Trash2 size={16} strokeWidth={1.8} color={t.rose} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}

          <Pressable onPress={() => setShowTemplates((v) => !v)} style={styles.templatesToggle}>
            <Text style={[TYPE.meta, { color: t.muted }]}>
              Starter templates ({starterWorkspaces.length})
            </Text>
            <ChevronDown size={16} strokeWidth={1.8} color={t.muted} />
          </Pressable>

          {showTemplates
            ? starterWorkspaces.map((w) => {
                const active = w.id === activeWorkspaceId;
                const verified = Boolean(w.verified_at);
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => {
                      setActiveWorkspace(w.id);
                      setShowSwitcher(false);
                    }}
                    style={[
                      styles.wsRow,
                      { borderBottomColor: t.line, backgroundColor: active ? t.wash : 'transparent' },
                    ]}
                  >
                    {verified ? (
                      <ShieldCheck size={15} strokeWidth={2} color={t.success} />
                    ) : null}
                    <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>{w.name}</Text>
                    <Text style={[TYPE.mono, { color: verified ? t.success : t.muted }]}>
                      {verified ? 'Verified' : 'Draft'}
                    </Text>
                  </Pressable>
                );
              })
            : null}
        </View>
      </SheetModal>

      {/* Pick Topic From Active Syllabus */}
      <SheetModal
        visible={showPickFromSyllabus}
        title={`Add to Day ${selectedDayIndex}`}
        onClose={() => setShowPickFromSyllabus(false)}
      >
        <View>
          {pickableTopics.length === 0 ? (
            <Text style={[TYPE.body, { color: t.soft }]}>
              No topics in this syllabus yet. Import a file or add topics in Syllabus.
            </Text>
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
                style={[styles.pickRow, { borderBottomColor: t.line }]}
              >
                <View style={styles.flex1}>
                  <Text style={[TYPE.body, { color: t.text }]}>{topic.title}</Text>
                  <Text style={[TYPE.meta, { color: t.muted }]}>{topic.subject}</Text>
                </View>
                <Text style={[TYPE.meta, { color: t.ink }]}>Add</Text>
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
          <Text style={[TYPE.meta, { color: t.muted }]}>Theme</Text>
          <View style={styles.row3}>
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
                    styles.themeBtn,
                    {
                      borderColor: active ? t.ink : t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontFamily: FONTS.semibold, fontSize: 13.5, color: active ? t.onInk : t.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.line, borderTopWidth: 1 }]}>
            <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>Visual effects (Sakuga)</Text>
            <Pressable
              onPress={() => setSakugaEnabled(!sakugaEnabled)}
              style={[
                styles.smallToggle,
                { borderColor: sakugaEnabled ? t.ink : t.rule, backgroundColor: sakugaEnabled ? t.ink : 'transparent' },
              ]}
            >
              <Text style={{ fontFamily: FONTS.semibold, fontSize: 13, color: sakugaEnabled ? t.onInk : t.text }}>
                {sakugaEnabled ? 'On' : 'Off'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.line, borderTopWidth: 1 }]}>
            <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>Sound effects</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={previewSfxBurst} style={[styles.smallToggle, { borderColor: t.rule }]}>
                <Text style={{ fontFamily: FONTS.semibold, fontSize: 13, color: t.ink }}>Test</Text>
              </Pressable>
              <Pressable
                onPress={() => setSfxEnabled(!sfxEnabled)}
                style={[
                  styles.smallToggle,
                  { borderColor: sfxEnabled ? t.ink : t.rule, backgroundColor: sfxEnabled ? t.ink : 'transparent' },
                ]}
              >
                <Text style={{ fontFamily: FONTS.semibold, fontSize: 13, color: sfxEnabled ? t.onInk : t.text }}>
                  {sfxEnabled ? 'On' : 'Off'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.settingRow, { borderTopColor: t.line, borderTopWidth: 1 }]}>
            <Text style={[TYPE.body, { color: t.text, flex: 1 }]}>
              Start date · {ws?.start_date ?? todayIso}
            </Text>
            <Pressable onPress={() => setWorkspaceStartDate(todayIso)} style={[styles.smallToggle, { borderColor: t.rule }]}>
              <Text style={{ fontFamily: FONTS.semibold, fontSize: 13, color: t.ink }}>Set today</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => {
              setShowSettings(false);
              setShowTypingLog(true);
            }}
            style={[styles.outlineBtn, { borderColor: t.rule }]}
          >
            <Text style={[styles.outlineBtnText, { color: t.text }]}>Typing score log</Text>
          </Pressable>

          <Text style={[TYPE.meta, { color: t.muted, marginTop: 4 }]}>Offline backup (JSON v5)</Text>
          <View style={styles.row3}>
            <Pressable onPress={handleExportBackup} style={[styles.solidBtn, styles.flex1, { backgroundColor: t.ink }]}>
              <Text style={[styles.solidBtnText, { color: t.onInk }]}>Export</Text>
            </Pressable>
            <Pressable onPress={handleRestoreBackup} style={[styles.outlineBtn, styles.flex1, { borderColor: t.rule }]}>
              <Text style={[styles.outlineBtnText, { color: t.text }]}>Restore</Text>
            </Pressable>
          </View>
          <TextInput
            value={backupDraft}
            onChangeText={setBackupDraft}
            multiline
            placeholder="Paste backup JSON to restore"
            placeholderTextColor={t.muted}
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
  wsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  wsBtnText: {
    fontFamily: FONTS.semibold,
    fontSize: 14.5,
    flexShrink: 1,
  },
  headerIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  arrowHit: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  dayTitle: {
    fontFamily: FONTS.bold,
    fontSize: 21,
    letterSpacing: -0.3,
  },
  progressTrack: {
    height: 3,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  overdueBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  overdueText: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 14,
  },
  overdueLink: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
  },
  listScroll: {
    paddingBottom: 32,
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
    marginTop: 6,
  },
  footerAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingVertical: 22,
  },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  footerLinkText: {
    fontFamily: FONTS.semibold,
    fontSize: 14.5,
  },
  sheetGap: { gap: 12 },
  group: { gap: 4 },
  solidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: RADIUS.md,
    paddingHorizontal: 18,
  },
  solidBtnText: { fontFamily: FONTS.bold, fontSize: 14.5 },
  outlineBtn: {
    height: 44,
    borderWidth: 1.2,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  ovList: { borderTopWidth: 1, marginTop: 4 },
  ovItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  inlineCreate: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  wsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  wsRowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  templatesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  row3: { flexDirection: 'row', gap: 8 },
  themeBtn: {
    flex: 1,
    height: 42,
    borderWidth: 1.2,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 12,
  },
  smallToggle: {
    borderWidth: 1.2,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backupInput: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontFamily: FONTS.mono,
    fontSize: 12.5,
  },
});
