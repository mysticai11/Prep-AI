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
import { router } from 'expo-router';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react-native';
import { SheetModal } from '../../components/SheetModal';
import { StudyBlockEditorSheet } from '../../components/subjects/SubjectEditors';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { auditSyllabusCoverage } from '../../core/trustAudit';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

function formatShortDate(base: string | null | undefined, dayIndex: number): string {
  const start = (base && /^\d{4}-\d{2}-\d{2}$/.test(base)
    ? base
    : getLogicalStudyDate(Date.now())) as StudyDate;
  const iso = addDays(start, Math.max(0, dayIndex - 1));
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function PlanScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);

  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const setWorkspaceExamDate = useExamStore((s) => s.setWorkspaceExamDate);
  const scheduleUnscheduledTopics = useExamStore((s) => s.scheduleUnscheduledTopics);
  const rebuildPendingInSyllabusOrder = useExamStore((s) => s.rebuildPendingInSyllabusOrder);

  const [selectedWeek, setSelectedWeek] = useState(1);
  const [showAuditSheet, setShowAuditSheet] = useState(false);
  const [showTargetSheet, setShowTargetSheet] = useState(false);
  const [examDateDraft, setExamDateDraft] = useState('');
  const [blockEditorDay, setBlockEditorDay] = useState<number | null>(null);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const todayIso = getLogicalStudyDate(Date.now());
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

  const wsBlocks = useMemo(
    () => studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId),
    [studyBlocks, activeWorkspaceId],
  );

  const maxDay = useMemo(() => {
    const m = wsBlocks.reduce((acc, b) => Math.max(acc, b.day_index), selectedDayIndex);
    return Math.max(7, m);
  }, [wsBlocks, selectedDayIndex]);

  const weekCount = Math.max(1, Math.ceil(maxDay / 7));
  const safeWeek = Math.min(selectedWeek, weekCount);
  const weekDays = Array.from({ length: 7 }, (_, i) => (safeWeek - 1) * 7 + 1 + i);

  const finishDateLabel = audit.estimatedFinishDate
    ? formatShortDate(ws?.start_date, audit.estimatedFinishDay)
    : '—';

  const handleConfirmRebuild = () => {
    Alert.alert(
      'Rebuild pending days in order',
      'Keeps every completed and custom task untouched, and schedules remaining topics strictly in your syllabus order.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Rebuild',
          onPress: () => {
            const res = rebuildPendingInSyllabusOrder({
              startDay: selectedDayIndex,
              topicsPerDay: 3,
              minsPerTopic: 45,
              includeWeekends: false,
            });
            setSelectedWeek(1);
            setShowAuditSheet(false);
            Alert.alert(
              'Plan rebuilt',
              res.count > 0
                ? `Scheduled ${res.count} items from Day ${res.startDay} to Day ${res.endDay}.`
                : 'No remaining topics left to schedule.',
            );
          },
        },
      ],
    );
  };

  const handleSaveExamDate = () => {
    const clean = examDateDraft.trim();
    if (!clean) {
      setWorkspaceExamDate(null);
      setShowTargetSheet(false);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      Alert.alert('Invalid date', 'Use YYYY-MM-DD (example: 2027-02-24).');
      return;
    }
    setWorkspaceExamDate(clean);
    setShowTargetSheet(false);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      {/* Flat Header */}
      <View style={[styles.header, { borderBottomColor: t.line }]}>
        <View style={styles.flex1}>
          <Text style={[TYPE.pageTitle, { color: t.text }]}>Plan</Text>
          <Text style={[TYPE.meta, { color: t.soft }]}>{ws?.name ?? 'My syllabus'}</Text>
        </View>
        <Pressable
          onPress={() => {
            setExamDateDraft(ws?.exam_date ?? '');
            setShowTargetSheet(true);
          }}
          style={styles.dateBtn}
        >
          <Calendar size={16} strokeWidth={1.8} color={t.ink} />
          <Text style={[TYPE.mono, { color: t.ink }]}>
            {ws?.exam_date ?? 'Set date'}
          </Text>
        </Pressable>
      </View>

      {/* Open Single-Band Coverage Summary (ZERO Nested Card!) */}
      <Pressable
        onPress={() => setShowAuditSheet(true)}
        style={[styles.coverageBand, { backgroundColor: t.wash, borderBottomColor: t.line }]}
      >
        <View style={styles.flex1}>
          <Text style={[styles.coverageBig, { color: t.text }]}>
            {audit.scheduledCount}/{audit.totalTopics} scheduled · {audit.doneTopics}/{audit.totalTopics} done
          </Text>
          <View style={styles.coverageSubRow}>
            {audit.isVerifiedByUser ? (
              <ShieldCheck size={14} strokeWidth={2} color={t.success} />
            ) : (
              <ShieldAlert size={14} strokeWidth={2} color={t.rose} />
            )}
            <Text style={[TYPE.meta, { color: t.soft }]}>
              {audit.isVerifiedByUser ? 'Verified' : 'Starter draft'} · Est. finish {finishDateLabel}
            </Text>
          </View>
        </View>
        <View style={styles.auditTrigger}>
          <Text style={[styles.auditTriggerText, { color: t.ink }]}>Audit</Text>
          <ArrowRight size={14} strokeWidth={2} color={t.ink} />
        </View>
      </Pressable>

      {/* Underline Week Tabs */}
      <View style={[styles.weekWrap, { borderBottomColor: t.line }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.hScroll}
          contentContainerStyle={styles.weekInner}
        >
          {Array.from({ length: weekCount }, (_, i) => i + 1).map((wk) => {
            const active = wk === safeWeek;
            return (
              <Pressable
                key={wk}
                onPress={() => setSelectedWeek(wk)}
                style={[
                  styles.weekTab,
                  active && { borderBottomColor: t.ink, borderBottomWidth: 2 },
                ]}
              >
                <Text
                  style={[
                    styles.weekTabText,
                    { color: active ? t.ink : t.muted },
                  ]}
                >
                  W{wk}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Full-Bleed Scrollable Day List */}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
        {weekDays.map((day) => {
          const dayBlocks = wsBlocks.filter((b) => b.day_index === day);
          const done = dayBlocks.filter((b) => b.status === 'DONE').length;
          const isToday = day === selectedDayIndex;
          const hasOverdue = day < selectedDayIndex && dayBlocks.some((b) => b.status === 'PENDING');

          return (
            <View
              key={day}
              style={[styles.dayRow, { borderBottomColor: t.line }]}
            >
              <View
                style={[
                  styles.dayRail,
                  {
                    backgroundColor: isToday
                      ? t.rose
                      : dayBlocks.length > 0 && done === dayBlocks.length
                        ? t.donebg
                        : hasOverdue
                          ? t.rose
                          : 'transparent',
                  },
                ]}
              />
              <View style={styles.dayBody}>
                <Pressable
                  onPress={() => {
                    setSelectedDayIndex(day);
                    router.push('/');
                  }}
                  style={styles.dayHead}
                >
                  <Text style={[styles.dayLabel, { color: isToday ? t.rose : t.text }]}>
                    Day {day} · {formatShortDate(ws?.start_date, day)}
                  </Text>
                  <View style={styles.dayHeadRight}>
                    {dayBlocks.length > 0 ? (
                      <Text
                        style={[
                          TYPE.mono,
                          { color: done === dayBlocks.length ? t.success : t.soft },
                        ]}
                      >
                        {done}/{dayBlocks.length}
                      </Text>
                    ) : (
                      <Text style={[TYPE.meta, { color: t.muted }]}>Open</Text>
                    )}
                    <ChevronRight size={16} strokeWidth={1.8} color={t.muted} />
                  </View>
                </Pressable>

                {dayBlocks.length > 0 ? (
                  <View style={styles.dayItems}>
                    {dayBlocks.map((blk: DbStudyBlockRow) => {
                      const isRev = blk.block_kind === 'REVISION';
                      const isDone = blk.status === 'DONE';
                      return (
                        <View key={blk.id} style={styles.dayItemRow}>
                          {isDone ? (
                            <Check size={14} strokeWidth={2.4} color={t.success} />
                          ) : isRev ? (
                            <RotateCcw size={13} strokeWidth={2} color={t.ink} />
                          ) : (
                            <View style={[styles.itemDot, { backgroundColor: t.ink }]} />
                          )}
                          <Text
                            style={[
                              styles.dayItemText,
                              {
                                color: isDone ? t.muted : t.soft,
                                textDecorationLine: isDone ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {isRev ? 'Review: ' : ''}
                            {blk.title.replace(/^Review:\s*/i, '').replace(/\s*\+\s*typing\s*$/i, '')}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                <Pressable onPress={() => setBlockEditorDay(day)} hitSlop={6} style={styles.addDayLink}>
                  <Plus size={14} strokeWidth={2} color={t.ink} />
                  <Text style={[styles.addDayText, { color: t.ink }]}>Add task</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Full Coverage Audit & Rebuild Sheet */}
      <SheetModal
        visible={showAuditSheet}
        title="Coverage audit"
        onClose={() => setShowAuditSheet(false)}
      >
        <View style={styles.sheetGap}>
          <View style={[styles.auditRow, { borderBottomColor: t.line }]}>
            <Text style={[TYPE.body, { color: t.soft }]}>Status</Text>
            <Text style={[TYPE.body, { color: audit.isVerifiedByUser ? t.success : t.rose }]}>
              {audit.isVerifiedByUser ? 'Verified by you' : 'Starter draft'}
            </Text>
          </View>
          <View style={[styles.auditRow, { borderBottomColor: t.line }]}>
            <Text style={[TYPE.body, { color: t.soft }]}>Completed</Text>
            <Text style={[TYPE.monoMedium, { color: t.text }]}>
              {audit.doneTopics} / {audit.totalTopics}
            </Text>
          </View>
          <View style={[styles.auditRow, { borderBottomColor: t.line }]}>
            <Text style={[TYPE.body, { color: t.soft }]}>Scheduled</Text>
            <Text
              style={[
                TYPE.monoMedium,
                { color: audit.unscheduledTopics.length === 0 ? t.success : t.rose },
              ]}
            >
              {audit.scheduledCount} / {audit.totalTopics} ({audit.unscheduledTopics.length} missing)
            </Text>
          </View>
          <View style={[styles.auditRow, { borderBottomColor: t.line }]}>
            <Text style={[TYPE.body, { color: t.soft }]}>Revisions queued</Text>
            <Text style={[TYPE.monoMedium, { color: t.text }]}>
              {audit.pendingRevisions.length} (+3d / +7d)
            </Text>
          </View>
          <View style={[styles.auditRow, { borderBottomColor: t.line }]}>
            <Text style={[TYPE.body, { color: t.soft }]}>Estimated finish</Text>
            <Text style={[TYPE.monoMedium, { color: t.text }]}>
              Day {audit.estimatedFinishDay} · {finishDateLabel}
            </Text>
          </View>

          {audit.daysDeltaVsExam !== null ? (
            <Text
              style={[
                TYPE.body,
                { color: audit.daysDeltaVsExam >= 0 ? t.success : t.rose },
              ]}
            >
              {audit.daysDeltaVsExam >= 0
                ? `${audit.daysDeltaVsExam} days before your target date.`
                : `${Math.abs(audit.daysDeltaVsExam)} days past your target date.`}
            </Text>
          ) : null}

          {audit.unscheduledTopics.length > 0 ? (
            <Pressable
              onPress={() => {
                scheduleUnscheduledTopics();
                setShowAuditSheet(false);
              }}
              style={[styles.solidBtn, { backgroundColor: t.ink }]}
            >
              <Plus size={16} strokeWidth={2} color={t.onInk} />
              <Text style={[styles.solidBtnText, { color: t.onInk }]}>
                Schedule {audit.unscheduledTopics.length} missing topics
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={handleConfirmRebuild}
            style={[styles.outlineBtn, { borderColor: t.rule }]}
          >
            <RefreshCw size={15} strokeWidth={1.8} color={t.text} />
            <Text style={[styles.outlineBtnText, { color: t.text }]}>
              Rebuild pending in syllabus order
            </Text>
          </Pressable>
        </View>
      </SheetModal>

      <SheetModal
        visible={showTargetSheet}
        title="Target exam date"
        onClose={() => setShowTargetSheet(false)}
      >
        <View style={styles.sheetGap}>
          <Text style={[TYPE.body, { color: t.soft }]}>
            Optional. Enter YYYY-MM-DD (e.g. 2027-02-24).
          </Text>
          <TextInput
            value={examDateDraft}
            onChangeText={setExamDateDraft}
            placeholder="2027-02-24"
            placeholderTextColor={t.muted}
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={handleSaveExamDate} style={[styles.solidBtn, styles.flex1, { backgroundColor: t.ink }]}>
              <Text style={[styles.solidBtnText, { color: t.onInk }]}>Save</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setWorkspaceExamDate(null);
                setShowTargetSheet(false);
              }}
              style={[styles.outlineBtn, { borderColor: t.rule, paddingHorizontal: 20 }]}
            >
              <Text style={[styles.outlineBtnText, { color: t.text }]}>Clear</Text>
            </Pressable>
          </View>
        </View>
      </SheetModal>

      <StudyBlockEditorSheet
        visible={blockEditorDay !== null}
        mode="CREATE"
        defaultDayIndex={blockEditorDay ?? selectedDayIndex}
        subjects={subjects}
        block={null}
        onClose={() => setBlockEditorDay(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  coverageBand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  coverageBig: {
    fontFamily: FONTS.bold,
    fontSize: 16.5,
  },
  coverageSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  auditTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  auditTriggerText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  weekWrap: {
    borderBottomWidth: 1,
    flexGrow: 0,
    flexShrink: 0,
    alignSelf: 'stretch',
  },
  hScroll: { flexGrow: 0, flexShrink: 0 },
  weekInner: {
    paddingHorizontal: 20,
    gap: 24,
  },
  weekTab: {
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  weekTabText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
  },
  listScroll: {
    paddingBottom: 36,
  },
  dayRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  dayRail: {
    width: 3,
  },
  dayBody: {
    flex: 1,
    paddingLeft: 17,
    paddingRight: 20,
    paddingVertical: 16,
    gap: 8,
  },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dayLabel: {
    fontFamily: FONTS.bold,
    fontSize: 17.5,
  },
  dayHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dayItems: {
    gap: 6,
    paddingTop: 2,
  },
  dayItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  itemDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    marginLeft: 4,
    marginRight: 4,
  },
  dayItemText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 21,
  },
  addDayLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  addDayText: {
    fontFamily: FONTS.semibold,
    fontSize: 13.5,
  },
  sheetGap: { gap: 12 },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 12,
  },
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderWidth: 1.2,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
  },
  outlineBtnText: { fontFamily: FONTS.semibold, fontSize: 14.5 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 46,
    fontFamily: FONTS.mono,
    fontSize: 15,
  },
});
