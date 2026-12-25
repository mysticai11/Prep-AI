import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import { PlanSubjectSheet } from '../../components/subjects/PlanSubjectSheet';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { buildExamCountdown } from '../../core/maintenanceLoop';
import { computePeakEnergyWindow, isDayInTaperWindow } from '../../core/schedule';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

const PACE_WEEKS = [6, 8, 12, 16] as const;

export default function PlanScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const telemetrySessions = useExamStore((s) => s.telemetrySessions);

  const setPaceWeeks = useExamStore((s) => s.setPaceWeeks);
  const setWorkspaceExamDate = useExamStore((s) => s.setWorkspaceExamDate);
  const appendMaintenanceLoopWeek = useExamStore((s) => s.appendMaintenanceLoopWeek);
  const toggleEmergencyMode = useExamStore((s) => s.toggleEmergencyMode);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const rebuildProgressivePlan = useExamStore((s) => s.rebuildProgressivePlan);

  const [selectedWeek, setSelectedWeek] = useState(1);
  const [showSearch, setShowSearch] = useState(false);
  const [showPlanSubject, setShowPlanSubject] = useState(false);
  const [examDateDraft, setExamDateDraft] = useState('');
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const [blockEditor, setBlockEditor] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    dayIndex: number;
    block: DbStudyBlockRow | null;
  }>({ visible: false, mode: 'CREATE', dayIndex: 1, block: null });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  useEffect(() => {
    setExamDateDraft(ws?.exam_date ?? '');
  }, [ws?.id, ws?.exam_date]);
  const countdown = useMemo(
    () => buildExamCountdown(ws?.exam_date, getLogicalStudyDate(Date.now())),
    [ws?.exam_date],
  );
  const handleSaveExamDate = () => {
    const cleaned = examDateDraft.trim();
    if (!cleaned) {
      setWorkspaceExamDate(null);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
      Alert.alert('Use YYYY-MM-DD', 'Example: 2027-06-15');
      return;
    }
    setWorkspaceExamDate(cleaned);
  };
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["Computers","Maths","GK & J&K","English"]');
    } catch {
      return ['Computers', 'Maths', 'GK & J&K', 'English'];
    }
  }, [ws?.subjects_json]);
  const isDated = ws?.is_dated === 1;
  const wsBlocks = useMemo(
    () => studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId),
    [studyBlocks, activeWorkspaceId],
  );

  const totalDays = useMemo(() => {
    const maxDay = wsBlocks.reduce((m, b) => Math.max(m, b.day_index), 1);
    return Math.max(1, maxDay);
  }, [wsBlocks]);

  const peakWindow = useMemo(
    () => computePeakEnergyWindow(telemetrySessions),
    [telemetrySessions],
  );

  if (!isDated) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <Text style={[SWISS_TYPE.headerTitle, { color: t.text, flex: 1 }]}>Study Plan</Text>
          <Pressable
            onPress={() => setShowPlanSubject(true)}
            style={[styles.headerActionBtn, { borderColor: t.ink, backgroundColor: t.wash }]}
            hitSlop={6}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.ink }}>
              Plan Subject
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowSearch(true)}
            style={[styles.searchBtn, { borderColor: t.rule }]}
            hitSlop={6}
            accessibilityLabel="Search notes and topics"
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.text }}>⌕</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          <View style={[styles.panel, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
              No Exam Date Set
            </Text>
            <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 4 }]}>
              Study at your own pace. Use "Plan Subject" to pick a subject and lay out its topics day by day.
            </Text>
            <Pressable
              onPress={() => setShowPlanSubject(true)}
              style={[styles.headerActionBtn, { borderColor: t.ink, backgroundColor: t.ink, alignSelf: 'flex-start', marginTop: 4 }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.onInk }}>
                Load a Subject Day-by-Day
              </Text>
            </Pressable>
          </View>
          <View style={[styles.panel, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Best Study Time</Text>
            <Text style={[SWISS_TYPE.progressCount, { color: t.text, marginTop: 4 }]}>
              {peakWindow.hasData ? peakWindow.windowLabel : '—'}
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
              {peakWindow.hasData
                ? `${peakWindow.completedCount} blocks finished in this window`
                : 'Finish a few timed sessions to see your best study hours.'}
            </Text>
          </View>
        </ScrollView>
        <PlanSubjectSheet
          visible={showPlanSubject}
          subjects={subjects}
          topics={canonicalTopics}
          defaultStartDay={selectedDayIndex}
          onClose={() => setShowPlanSubject(false)}
        />
        <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      </SafeAreaView>
    );
  }

  const weekCount = Math.ceil(totalDays / 7);
  const weekDays = Array.from({ length: 7 }, (_, i) => (selectedWeek - 1) * 7 + 1 + i).filter(
    (d) => d <= totalDays,
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      <View style={[styles.headerCol, { borderBottomColor: t.rule }]}>
        <View style={styles.headerTopRow}>
          <Text style={[SWISS_TYPE.headerTitle, { color: t.text, flex: 1 }]}>
            {ws?.name} · {totalDays}-Day Plan
          </Text>
          <Pressable
            onPress={() => setShowSearch(true)}
            style={[styles.searchBtn, { borderColor: t.rule }]}
            hitSlop={6}
            accessibilityLabel="Search offline vault"
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.text }}>⌕</Text>
          </Pressable>
        </View>
        <View style={styles.headerBtnRow}>
          <Pressable
            onPress={() => setShowPlanSubject(true)}
            style={[styles.headerActionBtn, { borderColor: t.ink, backgroundColor: t.wash }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.ink }}>
              Plan Subject
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
              rebuildProgressivePlan();
            }}
            style={[styles.headerActionBtn, { borderColor: t.rule }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.text }}>
              Auto-plan
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* Core Prep Sprint */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Core Prep Sprint</Text>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
            Finish syllabus once, then add repeatable Mocks & Revision weeks.
          </Text>
          <View style={styles.paceRow}>
            {PACE_WEEKS.map((wk) => {
              const active = ws?.pace_weeks === wk || (wk === 8 && ws?.pace_weeks === 9);
              return (
                <Pressable
                  key={wk}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setPaceWeeks(wk);
                  }}
                  style={[
                    styles.paceBtn,
                    {
                      borderColor: t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                    {wk === 6 ? '6 wks' : wk === 8 ? '2 mos' : wk === 12 ? '3 mos' : '4 mos'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Repeatable Mocks & Revision Loop */}
        <View style={[styles.panel, { borderColor: t.ink, backgroundColor: t.wash }]}>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>Mocks & Revision Loop</Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 2 }]}>
                Mon–Fri weak areas, Quick Grind & typing log · Sat blind retest · Sun full mock.
              </Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                appendMaintenanceLoopWeek();
              }}
              style={[styles.emgBtn, { borderColor: t.ink, backgroundColor: t.ink }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.onInk }}>
                + 1 Week
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Optional Exam Date Countdown */}
        <View style={[styles.panel, { borderColor: countdown.suggestTaper ? t.rose : t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: countdown.suggestTaper ? t.rose : t.soft }]}>
            Optional Exam Date · {countdown.label}
          </Text>
          <View style={styles.dateRow}>
            <TextInput
              value={examDateDraft}
              onChangeText={setExamDateDraft}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={t.soft}
              style={[styles.dateInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
            />
            <Pressable
              onPress={handleSaveExamDate}
              style={[styles.miniPillBtn, { borderColor: t.ink, backgroundColor: t.ink }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.onInk }}>Save</Text>
            </Pressable>
            {ws?.exam_date ? (
              <Pressable
                onPress={() => {
                  setExamDateDraft('');
                  setWorkspaceExamDate(null);
                }}
                style={[styles.miniPillBtn, { borderColor: t.rule }]}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.soft }}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
          {countdown.suggestTaper ? (
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
              Exam is within 10 days — consider Last-Minute Mode below.
            </Text>
          ) : null}
        </View>

        {/* 7-Day Emergency Mode */}
        <View style={[styles.panel, { borderColor: ws?.emergency_mode === 1 ? t.rose : t.rule }]}>
          <View style={styles.rowBetween}>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>Last-Minute Mode</Text>
              <Text style={[SWISS_TYPE.body, { color: t.soft, marginTop: 2 }]}>
                Keep only the most important topics, practice tests, and revision.
              </Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                toggleEmergencyMode();
              }}
              style={[
                styles.emgBtn,
                {
                  borderColor: t.rose,
                  backgroundColor: ws?.emergency_mode === 1 ? t.rose : 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontFamily: ANEK_FONTS.bold,
                  fontSize: 12,
                  color: ws?.emergency_mode === 1 ? t.onRose : t.rose,
                }}
              >
                {ws?.emergency_mode === 1 ? 'ACTIVE' : 'Enable'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Best Study Time */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Best Study Time</Text>
          <Text style={[SWISS_TYPE.progressCount, { color: t.text, marginTop: 4 }]}>
            {peakWindow.hasData ? peakWindow.windowLabel : '—'}
          </Text>
          <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
            {peakWindow.hasData
              ? `${peakWindow.completedCount} blocks finished in this window.`
              : 'Finish a few timed sessions to see your best study hours.'}
          </Text>
        </View>

        {/* 62-Day Matrix with Dashed Final 10-Day Taper Zone */}
        <View style={[styles.panel, { borderColor: t.rule }]}>
          <View style={styles.rowBetween}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
              {totalDays}-Day Matrix (Tap to jump)
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Dashed = 10d Taper</Text>
          </View>
          <View style={styles.matrixGrid}>
            {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => {
              const dBlocks = wsBlocks.filter((b) => b.day_index === day);
              const done = dBlocks.filter((b) => b.status === 'DONE').length;
              const allDone = dBlocks.length > 0 && done === dBlocks.length;
              const isTaper = isDayInTaperWindow(day, totalDays, ws?.taper_days ?? 10);
              const isCur = day === selectedDayIndex;
              return (
                <Pressable
                  key={day}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setSelectedDayIndex(day);
                    router.push('/');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Day ${day}${allDone ? ', completed' : ''}${isTaper ? ', taper day' : ''}`}
                  hitSlop={4}
                  style={[
                    styles.matrixCell,
                    {
                      borderColor: isCur ? t.rose : isTaper ? t.rose : t.rule,
                      borderStyle: isTaper ? 'dashed' : 'solid',
                      backgroundColor: allDone
                        ? t.donebg
                        : done > 0
                        ? t.wash
                        : 'transparent',
                    },
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={{
                      fontFamily: ANEK_FONTS.bold,
                      fontSize: 13,
                      fontVariant: ['tabular-nums'],
                      color: allDone ? '#FFFFFF' : isCur ? t.rose : t.text,
                    }}
                  >
                    {allDone ? `${day}✓` : day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Week Tabs & Day Breakdown */}
        <ScrollView horizontal style={styles.hScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.weekTabs}>
          {Array.from({ length: weekCount }, (_, i) => i + 1).map((wk) => {
            const active = wk === selectedWeek;
            return (
              <Pressable
                key={wk}
                onPress={() => setSelectedWeek(wk)}
                style={[
                  styles.weekPill,
                  { borderColor: t.rule, backgroundColor: active ? t.ink : 'transparent' },
                ]}
              >
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                  Week {wk}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.weekList, { borderColor: t.rule }]}>
          {weekDays.map((day, idx) => {
            const dBlocks = wsBlocks.filter((b) => b.day_index === day);
            const isTaper = isDayInTaperWindow(day, totalDays, ws?.taper_days ?? 10);
            return (
              <View
                key={day}
                style={[
                  styles.dayRow,
                  idx > 0 && { borderTopWidth: RULE_WIDTH, borderTopColor: t.line },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Pressable
                    onPress={() => {
                      setSelectedDayIndex(day);
                      router.push('/');
                    }}
                    style={styles.flex1}
                  >
                    <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>
                      Day {day} {isTaper ? '· Taper (Zero new topics)' : ''}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setBlockEditor({ visible: true, mode: 'CREATE', dayIndex: day, block: null })
                    }
                    hitSlop={6}
                    style={[styles.miniPillBtn, { borderColor: t.rule }]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 11.5, color: t.ink }}>
                      + Block
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setSelectedDayIndex(day);
                      router.push('/');
                    }}
                    hitSlop={6}
                  >
                    <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>Jump →</Text>
                  </Pressable>
                </View>
                {dBlocks.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() =>
                      setBlockEditor({ visible: true, mode: 'EDIT', dayIndex: day, block: b })
                    }
                    style={styles.dayBlockItem}
                  >
                    <Text
                      style={[
                        SWISS_TYPE.body,
                        { color: b.status === 'DONE' ? t.ink : t.soft, flex: 1 },
                      ]}
                    >
                      • {b.subject} ({b.mins}m): {b.title}
                    </Text>
                    <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Edit</Text>
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <StudyBlockEditorSheet
        visible={blockEditor.visible}
        mode={blockEditor.mode}
        defaultDayIndex={blockEditor.dayIndex}
        subjects={subjects}
        block={blockEditor.block}
        onClose={() => setBlockEditor((prev) => ({ ...prev, visible: false }))}
      />
      <PlanSubjectSheet
        visible={showPlanSubject}
        subjects={subjects}
        topics={canonicalTopics}
        defaultStartDay={selectedDayIndex}
        onClose={() => setShowPlanSubject(false)}
      />
      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
  },
  headerCol: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: RULE_WIDTH,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBtn: {
    width: 38,
    height: 36,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerActionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  body: { padding: 18, gap: 16, paddingBottom: 36 },
  panel: { borderWidth: RULE_WIDTH, padding: 16, gap: 10 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateInput: {
    flex: 1,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  paceRow: { flexDirection: 'row', gap: 8 },
  paceBtn: { flex: 1, paddingVertical: 9, borderWidth: RULE_WIDTH, alignItems: 'center' },
  miniPillBtn: { paddingHorizontal: 9, paddingVertical: 4, borderWidth: RULE_WIDTH, flexShrink: 0 },
  emgBtn: { paddingHorizontal: 14, paddingVertical: 9, borderWidth: RULE_WIDTH, borderRadius: 20, flexShrink: 0 },
  matrixGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  matrixCell: {
    minWidth: 46,
    height: 40,
    paddingHorizontal: 5,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hScroll: { flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' },
  weekTabs: { gap: 8, alignItems: 'center', paddingVertical: 2 },
  weekPill: { paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: 'center', borderRadius: 20, borderWidth: RULE_WIDTH },
  weekList: { borderWidth: RULE_WIDTH },
  dayRow: { padding: 14, gap: 6 },
  dayBlockItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 4 },
});
