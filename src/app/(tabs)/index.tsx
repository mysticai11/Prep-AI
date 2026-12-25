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
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { FsrsRecallModal } from '../../components/engines/FsrsRecallModal';
import { MicroDrillsModal } from '../../components/engines/MicroDrillsModal';
import type { DrillDeckId } from '../../core/drills';
import { OmrEngineModal } from '../../components/engines/OmrEngineModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { SheetModal } from '../../components/SheetModal';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { SwissSwipeBlock } from '../../components/SwissSwipeBlock';
import { computeCrossExamReadinessPct, projectWorkspaceTopics } from '../../core/knowledgeGraph';
import { getWorkspaceMaxDay } from '../../core/schedule';
import { openPersistedPdf, pickAndPersistPdf, previewSfxBurst, shareBackupJsonFile } from '../../core/native/sfxAndPdf';
import { addDays, formatFriendlyDate, getLogicalStudyDate } from '../../core/time/studyDate';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE, type SwissThemeMode } from '../../theme/tokens';

export default function TodayScreen() {
  const t = useTokens();
  const todayIso = useMemo(() => getLogicalStudyDate(), []);

  const theme = useExamStore((s) => s.theme);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const isTwoHourDay = useExamStore((s) => s.isTwoHourDay);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const vocabDaily = useExamStore((s) => s.vocabDaily);
  const cheatSheets = useExamStore((s) => s.cheatSheets);
  const fsrsCards = useExamStore((s) => s.fsrsCards);
  const ifThenCue = useExamStore((s) => s.ifThenCue);
  const setIfThenCue = useExamStore((s) => s.setIfThenCue);
  const setSubjectsSegment = useExamStore((s) => s.setSubjectsSegment);
  const rebuildSearchIndex = useExamStore((s) => s.rebuildSearchIndex);

  const setTheme = useExamStore((s) => s.setTheme);
  const setActiveWorkspace = useExamStore((s) => s.setActiveWorkspace);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const toggleTwoHourDay = useExamStore((s) => s.toggleTwoHourDay);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const pushBlockToTomorrow = useExamStore((s) => s.pushBlockToTomorrow);
  const absorbWeek = useExamStore((s) => s.absorbWeek);
  const rippleDates = useExamStore((s) => s.rippleDates);
  const stepVocab = useExamStore((s) => s.stepVocab);
  const setWorkspaceStartDate = useExamStore((s) => s.setWorkspaceStartDate);
  const attachTopicPdf = useExamStore((s) => s.attachTopicPdf);
  const importPyqPackJson = useExamStore((s) => s.importPyqPackJson);
  const exportBackupJson = useExamStore((s) => s.exportBackupJson);
  const importBackupJson = useExamStore((s) => s.importBackupJson);

  const reducedMotion = useSakugaStore((s) => s.reducedMotion);
  const sfxEnabled = useSakugaStore((s) => s.sfxEnabled);
  const setReducedMotion = useSakugaStore((s) => s.setReducedMotion);
  const setSfxEnabled = useSakugaStore((s) => s.setSfxEnabled);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [showWorkspaces, setShowWorkspaces] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [detailBlock, setDetailBlock] = useState<DbStudyBlockRow | null>(null);
  const [pdfPageInput, setPdfPageInput] = useState('');
  const [cheatSheetSubject, setCheatSheetSubject] = useState<string | null>(null);
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [railHeight, setRailHeight] = useState(360);
  const [blockEditor, setBlockEditor] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    block: DbStudyBlockRow | null;
  }>({ visible: false, mode: 'CREATE', block: null });

  // Execution engine modals
  const [focusState, setFocusState] = useState<{
    visible: boolean;
    block: DbStudyBlockRow | null;
    mode: 'COUNTDOWN' | 'STOPWATCH';
    overrideMins?: number | null;
  }>({ visible: false, block: null, mode: 'COUNTDOWN', overrideMins: null });
  const [showOmr, setShowOmr] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [showRecall, setShowRecall] = useState(false);
  const [drillState, setDrillState] = useState<{
    visible: boolean;
    deck: DrillDeckId;
  }>({ visible: false, deck: 'TABLES_40' });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const isDated = ws?.is_dated === 1;
  const maxDay = useMemo(
    () => getWorkspaceMaxDay(studyBlocks, ws),
    [studyBlocks, ws],
  );
  const wsSubjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["Computers","Maths","GK & J&K","English"]');
    } catch {
      return ['Computers', 'Maths', 'GK & J&K', 'English'];
    }
  }, [ws?.subjects_json]);

  const dayBlocks = useMemo(
    () =>
      studyBlocks.filter(
        (b) =>
          b.workspace_id === activeWorkspaceId &&
          b.day_index === (isDated ? selectedDayIndex : 1),
      ),
    [studyBlocks, activeWorkspaceId, selectedDayIndex, isDated],
  );

  const doneCount = dayBlocks.filter((b) => b.status === 'DONE').length;
  const nextPendingBlock = dayBlocks.find((b) => b.status === 'PENDING') ?? null;

  const hasMissedPriorBlocks = useMemo(
    () =>
      isDated &&
      studyBlocks.some(
        (b) =>
          b.workspace_id === activeWorkspaceId &&
          b.day_index < selectedDayIndex &&
          b.status === 'PENDING',
      ),
    [isDated, studyBlocks, activeWorkspaceId, selectedDayIndex],
  );

  const dueRecallCount = useMemo(() => {
    const now = Date.now();
    return fsrsCards.filter((c) => c.due_at <= now).length;
  }, [fsrsCards]);

  const todayVocab = vocabDaily.find((v) => v.date_iso === todayIso) ?? {
    date_iso: todayIso,
    words_count: 0,
    idioms_count: 0,
  };

  // 7-day window anchored around current week (dynamic beyond 62 days!)
  const weekStartDay = Math.floor((selectedDayIndex - 1) / 7) * 7 + 1;
  const railDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekStartDay + i).filter((d) => d <= maxDay),
    [weekStartDay, maxDay],
  );

  const scrubSelectByY = (y: number) => {
    if (railHeight <= 0 || railDays.length === 0) return;
    const idx = Math.max(
      0,
      Math.min(railDays.length - 1, Math.floor((y / railHeight) * railDays.length)),
    );
    const targetDay = railDays[idx];
    if (targetDay && targetDay !== selectedDayIndex) {
      Haptics.selectionAsync().catch(() => undefined);
      setSelectedDayIndex(targetDay);
    }
  };

  const railPan = Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onUpdate((e) => {
      runOnJS(scrubSelectByY)(e.y);
    });

  const handleCompleteBlock = (block: DbStudyBlockRow, originY?: number) => {
    const res = toggleBlockDone(block.id);
    if (block.status !== 'DONE') {
      if (res.allDayDone) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        triggerSakuga({ kind: 'DAY_CLEARED', nonce: Date.now(), dayNumber: res.dayIndex });
      } else {
        triggerSakuga({ kind: 'BLOCK_DONE', nonce: Date.now(), originY });
      }
    }
  };

  const launchContextualCta = (block: DbStudyBlockRow) => {
    triggerSakuga({ kind: 'START_FOCUS', nonce: Date.now() });
    const titleLower = block.title.toLowerCase();
    if (titleLower.includes('omr mock')) {
      setShowOmr(true);
    } else if (titleLower.includes('typing')) {
      setShowTyping(true);
    } else if (titleLower.includes('quick grind') || titleLower.includes('quick drills')) {
      setDrillState({ visible: true, deck: 'MENTAL_MATHS' });
    } else if (titleLower.includes('blind mistake') || titleLower.includes('mistake review') || titleLower.includes('review mistakes')) {
      setShowRecall(true);
    } else {
      setFocusState({ visible: true, block, mode: 'COUNTDOWN' });
    }
  };

  const detailTopic = detailBlock?.topic_id
    ? canonicalTopics.find((ct) => ct.id === detailBlock.topic_id) ?? null
    : null;

  const activeCheatSheet = cheatSheetSubject
    ? cheatSheets.find((c) => c.subject_id === cheatSheetSubject)
    : null;

  const getRailDateLabel = (dayIdx: number) => {
    if (!ws?.start_date) return { dow: `D${dayIdx}`, num: String(dayIdx) };
    const iso = addDays(ws.start_date as `${number}-${string}-${string}`, dayIdx - 1);
    const parts = iso.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    const dow = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][dt.getDay()];
    return { dow, num: String(parts[2]) };
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      {/* Breathable 2-Tier Swiss-Editorial Masthead */}
      <View style={[styles.header, { borderBottomColor: t.rule }]}>
        <View style={styles.brandRow}>
          <Text style={[SWISS_TYPE.wordmark, { color: t.rose }]}>KUON</Text>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => setShowSearch(true)}
              style={[styles.iconPill, { borderColor: t.rule }]}
              accessibilityLabel="Search offline vault"
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.text }}>⌕</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const next = !sfxEnabled;
                setSfxEnabled(next);
                if (next) previewSfxBurst();
              }}
              style={[
                styles.iconPill,
                { borderColor: sfxEnabled ? t.ink : t.rule, backgroundColor: sfxEnabled ? t.wash : 'transparent' },
              ]}
              accessibilityLabel={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: sfxEnabled ? t.ink : t.soft }}>
                {sfxEnabled ? 'SFX ON' : 'SFX'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setShowSettings(true)}
              style={styles.settingsBtn}
              accessibilityLabel="Settings and backup"
            >
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M4 6h16M4 12h16M4 18h16"
                  stroke={t.text}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              </Svg>
            </Pressable>
          </View>
        </View>

        <View style={styles.mastheadWsRow}>
          <Pressable
            onPress={() => setShowWorkspaces(true)}
            style={styles.wsSwitch}
            accessibilityLabel="Switch exam workspace"
          >
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
              {ws?.name ?? 'JKSSB Junior Assistant'}
              {'\u00A0▾'}
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
              {isDated && ws?.start_date
                ? `Day ${selectedDayIndex} · ${formatFriendlyDate(
                    addDays(ws.start_date as `${number}-${string}-${string}`, selectedDayIndex - 1),
                  )}`
                : 'Study at your own pace'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              toggleTwoHourDay();
            }}
            style={[
              styles.twoHourPill,
              {
                borderColor: t.rule,
                backgroundColor: isTwoHourDay ? t.text : 'transparent',
              },
            ]}
          >
            <Text
              style={{
                fontFamily: ANEK_FONTS.bold,
                fontSize: 13,
                color: isTwoHourDay ? t.paper : t.text,
              }}
            >
              Short day
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Progress Strip */}
      <View style={[styles.progressStrip, { borderBottomColor: t.rule }]}>
        <View style={styles.progressLeft}>
          <Text style={[SWISS_TYPE.progressCount, { color: t.text }]}>{doneCount}</Text>
          <Text style={[styles.doneOfText, { color: t.soft }]}>
            done of {dayBlocks.length}
          </Text>
        </View>
        <View style={styles.progressActions}>
          <Pressable
            onPress={() => setBlockEditor({ visible: true, mode: 'CREATE', block: null })}
            hitSlop={8}
          >
            <Text style={[styles.inlineLink, { color: t.text }]}>+ Block</Text>
          </Pressable>
          {nextPendingBlock ? (
            <Pressable
              onPress={() =>
                setFocusState({
                  visible: true,
                  block: nextPendingBlock,
                  mode: 'COUNTDOWN',
                  overrideMins: 5,
                })
              }
              hitSlop={8}
            >
              <Text style={[styles.inlineLink, { color: t.rose }]}>5-min start</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setDrillState({ visible: true, deck: 'TABLES_40' })}
            hitSlop={8}
          >
            <Text style={[styles.inlineLink, { color: t.ink }]}>Quick Grind</Text>
          </Pressable>
          {dueRecallCount > 0 ? (
            <Pressable onPress={() => setShowRecall(true)} hitSlop={8}>
              <Text style={[styles.inlineLink, { color: t.rose }]}>
                {dueRecallCount} review →
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Simple Reminder Note */}
      <Pressable
        onPress={() => setShowSettings(true)}
        style={{ paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: t.line, backgroundColor: t.wash }}
      >
        <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
          <Text style={{ color: t.ink, fontFamily: ANEK_FONTS.bold }}>Goal: </Text>
          {ifThenCue}
        </Text>
      </Pressable>

      {/* Missed-Block Recovery Band */}
      {hasMissedPriorBlocks ? (
        <View style={[styles.recoveryBand, { backgroundColor: t.wash, borderBottomColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
            Unfinished tasks from earlier days:
          </Text>
          <View style={styles.recoveryPills}>
            <Pressable
              onPress={() => absorbWeek(selectedDayIndex)}
              style={[styles.recPill, { borderColor: t.rule }]}
            >
              <Text style={[styles.recPillText, { color: t.ink }]}>Catch up this week</Text>
            </Pressable>
            <Pressable
              onPress={() => rippleDates(selectedDayIndex)}
              style={[styles.recPill, { borderColor: t.rule }]}
            >
              <Text style={[styles.recPillText, { color: t.text }]}>Push +1 day</Text>
            </Pressable>
            {dueRecallCount > 0 ? (
              <Pressable
                onPress={() => setShowRecall(true)}
                style={[styles.recPill, { borderColor: t.rose }]}
              >
                <Text style={[styles.recPillText, { color: t.rose }]}>
                  Review {dueRecallCount} mistakes
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Main Timetable Split: 52dp Left Day Rail + Proportional Study Blocks */}
      <View style={styles.timetableWrap}>
        {isDated ? (
          <GestureDetector gesture={railPan}>
            <View
              onLayout={(e) => setRailHeight(e.nativeEvent.layout.height)}
              style={[styles.dayRail, { borderRightColor: t.rule }]}
            >
              <Pressable
                onPress={() => setSelectedDayIndex(Math.max(1, weekStartDay - 7))}
                accessibilityRole="button"
                accessibilityLabel="Previous week"
                hitSlop={6}
                style={[styles.weekNavBtn, { borderBottomColor: t.line }]}
              >
                <Text maxFontSizeMultiplier={1.2} style={[styles.railDow, { color: weekStartDay > 1 ? t.ink : t.line }]}>▲</Text>
              </Pressable>
              {railDays.map((d) => {
                const active = d === selectedDayIndex;
                const lbl = getRailDateLabel(d);
                const dBlocks = studyBlocks.filter(
                  (b) => b.workspace_id === activeWorkspaceId && b.day_index === d,
                );
                const allDone = dBlocks.length > 0 && dBlocks.every((b) => b.status === 'DONE');
                return (
                  <Pressable
                    key={d}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setSelectedDayIndex(d);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Day ${d}, ${lbl.dow} ${lbl.num}${active ? ', selected' : ''}`}
                    style={[
                      styles.railCell,
                      { borderBottomColor: t.line },
                      active && { backgroundColor: t.ink },
                    ]}
                  >
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={[
                        styles.railDow,
                        { color: active ? t.onInk : t.soft },
                      ]}
                    >
                      {lbl.dow}
                    </Text>
                    <Text
                      maxFontSizeMultiplier={1.2}
                      style={[
                        SWISS_TYPE.dayNum,
                        { color: active ? t.onInk : allDone ? t.ink : t.text },
                      ]}
                    >
                      {lbl.num}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setSelectedDayIndex(Math.min(maxDay, weekStartDay + 7))}
                accessibilityRole="button"
                accessibilityLabel="Next week"
                hitSlop={6}
                style={styles.weekNavBtn}
              >
                <Text maxFontSizeMultiplier={1.2} style={[styles.railDow, { color: weekStartDay + 7 <= maxDay ? t.ink : t.line }]}>▼</Text>
              </Pressable>
            </View>
          </GestureDetector>
        ) : null}

        <ScrollView style={styles.mainCol} contentContainerStyle={styles.mainColInner}>
          {dayBlocks.length === 0 ? (
            <View style={styles.emptyDay}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                No blocks scheduled for Day {selectedDayIndex}
              </Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 6 }]}>
                Switch day on the left rail or inspect the full timeline in Plan.
              </Text>
            </View>
          ) : (
            dayBlocks.map((block) => (
              <SwissSwipeBlock
                key={block.id}
                block={block}
                isNext={nextPendingBlock?.id === block.id}
                onPressBlock={() => {
                  const linked = block.topic_id
                    ? canonicalTopics.find((ct) => ct.id === block.topic_id)
                    : null;
                  setPdfPageInput(linked?.pdf_page ? String(linked.pdf_page) : '');
                  setDetailBlock(block);
                }}
                onStartFocus={() => launchContextualCta(block)}
                onToggleDone={(originY) => handleCompleteBlock(block, originY)}
                onPushTomorrow={() => pushBlockToTomorrow(block.id)}
              />
            ))
          )}
        </ScrollView>
      </View>

      {/* Bottom 48dp 50/50 Vocab Wash Strip */}
      <View style={[styles.vocabStrip, { backgroundColor: t.wash, borderTopColor: t.rule }]}>
        <View style={[styles.vocabHalf, { borderRightColor: t.rule }]}>
          <Pressable
            onPress={() => {
              setSubjectsSegment('BLACKBOOK');
              router.push('/(tabs)/subjects');
            }}
            hitSlop={4}
          >
            <Text maxFontSizeMultiplier={1.2} style={[styles.vocabText, { color: t.text }]}>
              Words {todayVocab.words_count}/15
            </Text>
          </Pressable>
          <View style={styles.vocabBtns}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                stepVocab('words', -1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Decrease words count"
              hitSlop={8}
              style={styles.vocabBtnHit}
            >
              <Text style={[styles.vocabPlus, { color: t.soft }]}>−</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                stepVocab('words', 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Increase words count"
              hitSlop={8}
              style={styles.vocabBtnHit}
            >
              <Text style={[styles.vocabPlus, { color: t.ink }]}>＋</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.vocabHalf}>
          <Pressable
            onPress={() => {
              setSubjectsSegment('BLACKBOOK');
              router.push('/(tabs)/subjects');
            }}
            hitSlop={4}
          >
            <Text maxFontSizeMultiplier={1.2} style={[styles.vocabText, { color: t.text }]}>
              Idioms {todayVocab.idioms_count}/5
            </Text>
          </Pressable>
          <View style={styles.vocabBtns}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                stepVocab('idioms', -1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Decrease idioms count"
              hitSlop={8}
              style={styles.vocabBtnHit}
            >
              <Text style={[styles.vocabPlus, { color: t.soft }]}>−</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                stepVocab('idioms', 1);
              }}
              accessibilityRole="button"
              accessibilityLabel="Increase idioms count"
              hitSlop={8}
              style={styles.vocabBtnHit}
            >
              <Text style={[styles.vocabPlus, { color: t.ink }]}>＋</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Block Detail Sheet */}
      <SheetModal
        visible={detailBlock !== null}
        title={detailBlock?.subject ?? 'Study Block'}
        onClose={() => setDetailBlock(null)}
      >
        {detailBlock ? (
          <>
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
              {detailBlock.mins} min planned
            </Text>
            <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>{detailBlock.title}</Text>

            {/* Local PDF Deep-Link */}
            {detailTopic ? (
              <View style={[styles.pdfBox, { borderColor: t.rule, backgroundColor: t.wash }]}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                  {detailTopic.pdf_uri
                    ? `Local file attached${detailTopic.pdf_page ? ` #p.${detailTopic.pdf_page}` : ''}`
                    : 'No local PDF attached yet'}
                </Text>
                <View style={styles.pdfRow}>
                  <TextInput
                    placeholder="Page #"
                    placeholderTextColor={t.soft}
                    keyboardType="number-pad"
                    value={pdfPageInput}
                    onChangeText={setPdfPageInput}
                    style={[styles.pageInput, { borderColor: t.rule, color: t.text, backgroundColor: t.paper }]}
                  />
                  <Pressable
                    onPress={async () => {
                      const picked = await pickAndPersistPdf();
                      if (picked) {
                        attachTopicPdf(
                          detailTopic.id,
                          picked.uri,
                          Number(pdfPageInput) || null,
                        );
                      }
                    }}
                    style={[styles.recPill, { borderColor: t.rule }]}
                  >
                    <Text style={[styles.recPillText, { color: t.ink }]}>
                      {detailTopic.pdf_uri ? 'Replace PDF' : 'Attach PDF'}
                    </Text>
                  </Pressable>
                  {detailTopic.pdf_uri ? (
                    <Pressable
                      onPress={() =>
                        openPersistedPdf(
                          detailTopic.pdf_uri!,
                          Number(pdfPageInput) || detailTopic.pdf_page,
                        )
                      }
                      style={[styles.recPill, { borderColor: t.ink, backgroundColor: t.ink }]}
                    >
                      <Text style={[styles.recPillText, { color: '#FFFFFF' }]}>Open PDF</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Quick Actions */}
            <View style={styles.detailActions}>
              <Pressable
                onPress={() => {
                  const sub = detailBlock.subject;
                  setDetailBlock(null);
                  setCheatSheetSubject(sub);
                }}
                style={[styles.recPill, { borderColor: t.rule }]}
              >
                <Text style={[styles.recPillText, { color: t.text }]}>Cheat sheet</Text>
              </Pressable>
              {detailBlock.subject.includes('Maths') ? (
                <Pressable
                  onPress={() => {
                    setDetailBlock(null);
                    setDrillState({ visible: true, deck: 'MENTAL_MATHS' });
                  }}
                  style={[styles.recPill, { borderColor: t.rose }]}
                >
                  <Text style={[styles.recPillText, { color: t.rose }]}>3m Mental Maths</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  const b = detailBlock;
                  setDetailBlock(null);
                  setBlockEditor({ visible: true, mode: 'EDIT', block: b });
                }}
                style={[styles.recPill, { borderColor: t.ink }]}
              >
                <Text style={[styles.recPillText, { color: t.ink }]}>Edit / Resize</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const b = detailBlock;
                  setDetailBlock(null);
                  triggerSakuga({ kind: 'START_FOCUS', nonce: Date.now() });
                  setFocusState({ visible: true, block: b, mode: 'STOPWATCH' });
                }}
                style={[styles.recPill, { borderColor: t.rule }]}
              >
                <Text style={[styles.recPillText, { color: t.ink }]}>Time this</Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                const b = detailBlock;
                setDetailBlock(null);
                launchContextualCta(b);
              }}
              style={[styles.primarySheetBtn, { backgroundColor: t.nextBg }]}
            >
              <Text style={styles.primarySheetText}>
                {detailBlock.title.toLowerCase().includes('omr mock')
                  ? 'Start 2-Pass OMR'
                  : detailBlock.title.toLowerCase().includes('typing')
                  ? 'Start USB Typing Lab'
                  : 'Start focus'}
              </Text>
            </Pressable>
          </>
        ) : null}
      </SheetModal>

      {/* Pinned Cheat Sheet Modal */}
      <SheetModal
        visible={cheatSheetSubject !== null}
        title={`${cheatSheetSubject ?? ''} Cheat Sheet`}
        onClose={() => setCheatSheetSubject(null)}
      >
        <Text style={[SWISS_TYPE.body, { color: t.text }]}>
          {activeCheatSheet?.markdown_content ?? 'Edit notes inside the Subjects tab.'}
        </Text>
        <Pressable
          onPress={() => {
            setCheatSheetSubject(null);
            router.push('/subjects');
          }}
          style={[styles.recPill, { borderColor: t.ink, alignSelf: 'flex-start' }]}
        >
          <Text style={[styles.recPillText, { color: t.ink }]}>Edit in Subjects →</Text>
        </Pressable>
      </SheetModal>

      {/* Workspace Switcher Sheet */}
      <SheetModal
        visible={showWorkspaces}
        title="Switch Exam Workspace"
        onClose={() => setShowWorkspaces(false)}
      >
        {workspaces.map((w) => {
          const active = w.id === activeWorkspaceId;
          const proj = projectWorkspaceTopics({
            workspaceId: w.id,
            canonicalTopics,
            workspaceTopics,
          });
          const ready = computeCrossExamReadinessPct(proj);
          return (
            <Pressable
              key={w.id}
              onPress={() => {
                setActiveWorkspace(w.id);
                setShowWorkspaces(false);
              }}
              style={[
                styles.wsRow,
                {
                  borderColor: active ? t.ink : t.line,
                  backgroundColor: active ? t.wash : 'transparent',
                },
              ]}
            >
              <View style={styles.flex1}>
                <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>{w.name}</Text>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                  {w.is_dated === 1
                    ? `${w.total_questions}Q · ${w.max_marks}M · Cutoff ${w.target_cutoff} · ${ready.pct}% ready`
                    : `Open Mastery · ${ready.pct}% canonical topics`}
                </Text>
              </View>
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.ink : t.soft }}>
                {active ? 'Active' : 'Select'}
              </Text>
            </Pressable>
          );
        })}
      </SheetModal>

      {/* Settings & Offline Backup Sheet */}
      <SheetModal
        visible={showSettings}
        title="Settings & Offline Backup"
        onClose={() => {
          setBackupMsg(null);
          setShowSettings(false);
        }}
      >
        <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Theme</Text>
        <View style={styles.themeRow}>
          {(
            [
              ['LIGHT', 'Light'],
              ['MIDNIGHT', 'Midnight'],
              ['AMOLED', 'AMOLED Black'],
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
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.toggleRow}>
          <Text style={[SWISS_TYPE.body, { color: t.text }]}>Reduced Motion / Minimal VFX</Text>
          <Pressable
            onPress={() => setReducedMotion(!reducedMotion)}
            style={[
              styles.recPill,
              { borderColor: t.rule, backgroundColor: reducedMotion ? t.ink : 'transparent' },
            ]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: reducedMotion ? t.onInk : t.text }}>
              {reducedMotion ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.toggleRow}>
          <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>Offline Sound FX (.wav)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={previewSfxBurst}
              style={[styles.recPill, { borderColor: t.ink }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>
                Test SFX
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSfxEnabled(!sfxEnabled)}
              style={[
                styles.recPill,
                { borderColor: t.rule, backgroundColor: sfxEnabled ? t.ink : 'transparent' },
              ]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: sfxEnabled ? t.onInk : t.text }}>
                {sfxEnabled ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>
        </View>

        {isDated && ws?.start_date ? (
          <View style={styles.toggleRow}>
            <Text style={[SWISS_TYPE.body, { color: t.text }]}>Start Date: {ws.start_date}</Text>
            <Pressable
              onPress={() => setWorkspaceStartDate(todayIso)}
              style={[styles.recPill, { borderColor: t.rule }]}
            >
              <Text style={[styles.recPillText, { color: t.ink }]}>Set to Today</Text>
            </Pressable>
          </View>
        ) : null}

        {backupMsg ? (
          <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>{backupMsg}</Text>
        ) : null}

        <View style={{ gap: 6, marginTop: 4 }}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
            Daily Study Reminder
          </Text>
          <TextInput
            value={ifThenCue}
            onChangeText={setIfThenCue}
            placeholder="Start with 5 minutes as soon as you sit down."
            placeholderTextColor={t.soft}
            style={[styles.backupInput, { minHeight: 42, borderColor: t.rule, color: t.text }]}
          />
        </View>

        <View style={styles.detailActions}>
          <Pressable
            onPress={rebuildSearchIndex}
            style={[styles.recPill, { borderColor: t.ink }]}
          >
            <Text style={[styles.recPillText, { color: t.ink }]}>Rebuild Search Index</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setBackupText(exportBackupJson());
              setBackupMsg('Exported full Kuon SQLite backup JSON below.');
            }}
            accessibilityRole="button"
            accessibilityLabel="Export backup JSON"
            style={[styles.recPill, { borderColor: t.ink }]}
          >
            <Text style={[styles.recPillText, { color: t.ink }]}>Export JSON</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              const res = await shareBackupJsonFile(exportBackupJson(), todayIso);
              setBackupMsg(res.message);
            }}
            accessibilityRole="button"
            accessibilityLabel="Share backup file"
            style={[styles.recPill, { borderColor: t.ink }]}
          >
            <Text style={[styles.recPillText, { color: t.ink }]}>Share .json</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!backupText.trim()) {
                setBackupMsg('Paste backup JSON first.');
                return;
              }
              Alert.alert(
                'Restore backup?',
                'This replaces all current SQLite study data with the pasted JSON.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Restore',
                    style: 'destructive',
                    onPress: () => {
                      const res = importBackupJson(backupText);
                      setBackupMsg(res.message);
                    },
                  },
                ],
              );
            }}
            accessibilityRole="button"
            accessibilityLabel="Restore backup JSON"
            style={[styles.recPill, { borderColor: t.rule }]}
          >
            <Text style={[styles.recPillText, { color: t.text }]}>Restore JSON</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              const res = importPyqPackJson(backupText);
              setBackupMsg(res.message);
            }}
            accessibilityRole="button"
            accessibilityLabel="Import custom PYQ pack JSON"
            style={[styles.recPill, { borderColor: t.rose }]}
          >
            <Text style={[styles.recPillText, { color: t.rose }]}>Import PYQ Pack</Text>
          </Pressable>
        </View>

        <TextInput
          multiline
          placeholder="JSON backup appears here on Export, or paste backup JSON to Restore..."
          placeholderTextColor={t.soft}
          value={backupText}
          onChangeText={setBackupText}
          style={[styles.backupInput, { borderColor: t.rule, color: t.text }]}
        />
      </SheetModal>

      {/* Full-Screen Execution Engines */}
      <FocusEngineModal
        visible={focusState.visible}
        block={focusState.block}
        initialMode={focusState.mode}
        initialMinutesOverride={focusState.overrideMins}
        onClose={() => setFocusState((s) => ({ ...s, visible: false, overrideMins: null }))}
      />
      <StudyBlockEditorSheet
        visible={blockEditor.visible}
        mode={blockEditor.mode}
        defaultDayIndex={isDated ? selectedDayIndex : 1}
        subjects={wsSubjects}
        block={blockEditor.block}
        onClose={() => setBlockEditor((prev) => ({ ...prev, visible: false }))}
      />
      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      <OmrEngineModal visible={showOmr} onClose={() => setShowOmr(false)} />
      <TypingLabModal visible={showTyping} onClose={() => setShowTyping(false)} />
      <FsrsRecallModal visible={showRecall} onClose={() => setShowRecall(false)} />
      <MicroDrillsModal
        visible={drillState.visible}
        initialDeck={drillState.deck}
        onClose={() => setDrillState((s) => ({ ...s, visible: false }))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: RULE_WIDTH,
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mastheadWsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  wsSwitch: { flex: 1, justifyContent: 'center', paddingRight: 4 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconPill: {
    height: 36,
    minWidth: 40,
    paddingHorizontal: 11,
    borderRadius: 18,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoHourPill: {
    height: 40,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  progressStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: RULE_WIDTH,
  },
  progressLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  doneOfText: { fontFamily: ANEK_FONTS.medium, fontSize: 15 },
  progressActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  inlineLink: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  recoveryBand: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: RULE_WIDTH,
    gap: 8,
  },
  recoveryPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: RULE_WIDTH,
  },
  recPillText: { fontFamily: ANEK_FONTS.semibold, fontSize: 12 },
  timetableWrap: { flex: 1, flexDirection: 'row' },
  dayRail: {
    width: 52,
    borderRightWidth: RULE_WIDTH,
  },
  railCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
  },
  railDow: { fontFamily: ANEK_FONTS.bold, fontSize: 11.5, letterSpacing: 0.3 },
  mainCol: { flex: 1 },
  mainColInner: { flexGrow: 1 },
  emptyDay: { padding: 24 },
  vocabStrip: {
    height: 48,
    borderTopWidth: RULE_WIDTH,
    flexDirection: 'row',
  },
  vocabHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderRightWidth: RULE_WIDTH,
  },
  vocabText: { fontFamily: ANEK_FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  vocabBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vocabBtnHit: { width: 28, height: 36, alignItems: 'center', justifyContent: 'center' },
  vocabPlus: { fontFamily: ANEK_FONTS.bold, fontSize: 18 },
  weekNavBtn: { height: 26, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1 },
  pdfBox: { borderWidth: RULE_WIDTH, padding: 12, gap: 8 },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pageInput: {
    width: 68,
    height: 36,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 8,
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  detailActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primarySheetBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primarySheetText: { fontFamily: ANEK_FONTS.bold, fontSize: 15, color: '#FFFFFF' },
  wsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: RULE_WIDTH,
    gap: 10,
  },
  themeRow: { flexDirection: 'row', gap: 8 },
  themeChip: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backupInput: {
    borderWidth: RULE_WIDTH,
    minHeight: 84,
    padding: 10,
    fontFamily: ANEK_FONTS.regular,
    fontSize: 12,
    textAlignVertical: 'top',
  },
});
