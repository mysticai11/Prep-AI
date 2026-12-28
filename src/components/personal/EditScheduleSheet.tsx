import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Check, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { evaluatePlanPace } from '../../core/planner/personalPlanner';
import { diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import type { StudyDate } from '../../types/schema';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const WEEKDAYS = [
  { index: 1, short: 'M' },
  { index: 2, short: 'T' },
  { index: 3, short: 'W' },
  { index: 4, short: 'T' },
  { index: 5, short: 'F' },
  { index: 6, short: 'S' },
  { index: 0, short: 'S' },
] as const;

const HIS_EXAMS = [
  { id: 'jkbank_ba', label: 'J&K Bank BA' },
  { id: 'jkssb_ja', label: 'JKSSB JA' },
  { id: 'jkpsi', label: 'JKP SI' },
  { id: 'jkp_constable', label: 'JKP Constable' },
] as const;

const HIS_SUBJECTS = [
  { key: 'Maths', label: 'Maths Hero' },
  { key: 'Reasoning', label: 'Reasoning — Sachin Sir' },
  { key: 'English', label: 'English' },
  { key: 'GA & J&K UT', label: 'GA & J&K UT' },
  { key: 'Computers', label: 'Computers' },
] as const;

const DEFAULT_DAYS: Record<string, number[]> = {
  Maths: [1, 2, 4, 5],
  Reasoning: [1, 2, 4, 5],
  English: [1, 3, 5],
  'GA & J&K UT': [2, 4, 6],
  Computers: [3, 6],
};

const SEMESTERS: NursingSemesterNumber[] = [1, 2, 3, 4, 5, 6, 7, 8];

export function EditScheduleSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const updatePersonalScheduleConfig = useExamStore((s) => s.updatePersonalScheduleConfig);

  const todayIso = useMemo(() => getLogicalStudyDate(Date.now()), []);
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
  const isHer = Boolean(profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)));

  const [examDates, setExamDates] = useState<Record<string, string | null>>({});
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [subjectWeekdays, setSubjectWeekdays] = useState<Record<string, number[]>>(DEFAULT_DAYS);
  const [revisionWeekday, setRevisionWeekday] = useState<number>(0);

  const [semester, setSemester] = useState<NursingSemesterNumber>(3);
  const [semesterExamDate, setSemesterExamDate] = useState<string | null>(null);
  const [showSemCal, setShowSemCal] = useState(false);
  const [subjectExamDates, setSubjectExamDates] = useState<Record<string, string | null>>({});
  const [editingPaperSubject, setEditingPaperSubject] = useState<string | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState<number>(120);

  const nursingSubjects = useMemo(() => {
    if (!isHer) return [];
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const set = new Set<string>();
    for (const ct of canonicalTopics) {
      if (linked.has(ct.id) && ct.skipped === 0) set.add(ct.subject);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [isHer, canonicalTopics, workspaceTopics, activeWorkspaceId]);

  useEffect(() => {
    if (!visible || !profile) return;
    setExamDates({ ...(profile.examDates ?? {}) });
    setSubjectWeekdays({ ...DEFAULT_DAYS, ...(profile.subjectWeekdays ?? {}) });
    setRevisionWeekday(profile.revisionWeekday ?? 0);
    setSemester((profile.nursingSemester ?? 3) as NursingSemesterNumber);
    setSemesterExamDate(profile.semesterExamDate ?? activeWs?.exam_date ?? null);
    setSubjectExamDates({ ...(profile.nursingSubjectExamDates ?? {}) });
    setDailyMinutes(profile.dailyMinutes ?? 120);
    setEditingExamId(null);
    setEditingPaperSubject(null);
    setShowSemCal(false);
  }, [visible, profile, activeWs?.exam_date]);

  const herPace = useMemo(() => {
    if (!isHer) return null;
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const remaining = canonicalTopics.filter(
      (ct) => linked.has(ct.id) && ct.mastery_status !== 'SOLID' && ct.skipped === 0,
    );
    const days =
      semesterExamDate && /^\d{4}-\d{2}-\d{2}$/.test(semesterExamDate)
        ? Math.max(1, diffDays(todayIso as StudyDate, semesterExamDate as StudyDate))
        : 60;
    return evaluatePlanPace({
      role: 'her_nursing',
      topicCount: remaining.length,
      totalRecommendedMins: remaining.reduce((s, ct) => s + Math.max(20, Math.round(ct.est_hours * 60)), 0),
      targetDays: days,
      studyDaysPerWeek: 6,
    });
  }, [isHer, canonicalTopics, workspaceTopics, activeWorkspaceId, semesterExamDate, todayIso]);

  const toggleDay = (subKey: string, dayIdx: number) => {
    triggerHaptic('selection');
    setSubjectWeekdays((prev) => {
      const cur = prev[subKey] ?? [];
      const next = cur.includes(dayIdx) ? cur.filter((d) => d !== dayIdx) : [...cur, dayIdx];
      return { ...prev, [subKey]: next };
    });
  };

  const handleSave = () => {
    triggerHaptic('success');
    if (isHer) {
      updatePersonalScheduleConfig({
        nursingSemester: semester,
        semesterExamDate,
        dailyMinutes,
        subjectWeekdays,
        nursingSubjectExamDates: subjectExamDates,
      });
    } else {
      updatePersonalScheduleConfig({
        examDates,
        subjectWeekdays,
        revisionWeekday,
      });
    }
    onClose();
  };

  const accent = isHer ? t.nowFill : t.actionFill;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <Text style={[styles.title, { color: t.fg }]}>
            {isHer ? 'EDIT SEMESTER & DATE' : 'EDIT WEEK & DATES'}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close edit schedule"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          {isHer ? (
            <>
              <Text style={[styles.sectionHead, { color: t.fg }]}>SEMESTER</Text>
              <View style={styles.semGrid}>
                {SEMESTERS.map((s) => {
                  const selected = semester === s;
                  return (
                    <Pressable
                      key={s}
                      onPress={() => setSemester(s)}
                      accessibilityRole="button"
                      accessibilityLabel={`Semester ${s}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.semBtn,
                        {
                          borderColor: selected ? accent : t.controlOutline,
                          backgroundColor: selected ? accent : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.semBtnText, { color: selected ? t.onFill : t.fg }]}>
                        SEM {s}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.sectionHead, { color: t.fg, marginTop: 18 }]}>
                TENTATIVE EXAM DATE
              </Text>
              <View style={styles.dateActions}>
                <Pressable
                  onPress={() => setShowSemCal((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel="Pick semester exam date"
                  style={[
                    styles.datePill,
                    {
                      borderColor: semesterExamDate ? accent : t.controlOutline,
                      backgroundColor: semesterExamDate ? accent : t.plane,
                    },
                  ]}
                >
                  <Calendar size={14} color={semesterExamDate ? t.onFill : t.fg} />
                  <Text style={[styles.datePillText, { color: semesterExamDate ? t.onFill : t.fg }]}>
                    {semesterExamDate ? formatFriendlyDate(semesterExamDate) : 'Pick exam date'}
                  </Text>
                </Pressable>
                {semesterExamDate ? (
                  <Pressable
                    onPress={() => {
                      setSemesterExamDate(null);
                      setShowSemCal(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Clear semester exam date"
                    style={[styles.clearPill, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.clearText, { color: t.inkMuted }]}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>

              {showSemCal ? (
                <SimpleCalendarPicker
                  selectedDate={semesterExamDate ?? todayIso}
                  minDate={todayIso}
                  onSelectDate={(iso) => {
                    setSemesterExamDate(iso);
                    setShowSemCal(false);
                  }}
                />
              ) : null}

              {herPace ? (
                <View style={[styles.paceBox, { borderColor: accent, backgroundColor: t.plane }]}>
                  <Text style={[styles.paceHead, { color: t.fg }]}>{herPace.headline}</Text>
                  <Text style={[styles.paceSub, { color: t.inkMuted }]}>{herPace.suggestion}</Text>
                </View>
              ) : null}

              {nursingSubjects.length > 0 ? (
                <>
                  <Text style={[styles.sectionHead, { color: t.fg, marginTop: 18 }]}>
                    DAILY STUDY TARGET
                  </Text>
                  <View style={styles.dailyRow}>
                    {[60, 90, 120, 180].map((m) => {
                      const active = dailyMinutes === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => {
                            triggerHaptic('selection');
                            setDailyMinutes(m);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Daily target ${m} minutes`}
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.dailyPill,
                            {
                              borderColor: active ? accent : t.controlOutline,
                              backgroundColor: active ? accent : t.plane,
                            },
                          ]}
                        >
                          <Text style={[styles.dailyPillText, { color: active ? t.onFill : t.fg }]}>
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.sectionHead, { color: t.fg, marginTop: 18 }]}>
                    WEEKLY SUBJECT DAYS (OPTIONAL)
                  </Text>
                  <View style={[styles.gridCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                    {nursingSubjects.map((subj, idx) => {
                      const days = subjectWeekdays[subj] ?? [];
                      return (
                        <View
                          key={`w_${subj}`}
                          style={[
                            styles.gridRowStacked,
                            idx > 0 ? { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline } : null,
                          ]}
                        >
                          <View style={styles.subHeadLine}>
                            <Text style={[styles.gridSubLabel, { color: t.fg }]}>{subj}</Text>
                            <Text style={[styles.subCount, { color: t.inkMuted }]}>
                              {days.length === 0 ? 'Auto rotate' : `${days.length}d/wk`}
                            </Text>
                          </View>
                          <View style={styles.daysRowFull}>
                            {WEEKDAYS.map((d) => {
                              const on = days.includes(d.index);
                              return (
                                <Pressable
                                  key={d.index}
                                  onPress={() => toggleDay(subj, d.index)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${subj} on ${d.short}`}
                                  accessibilityState={{ selected: on }}
                                  style={[
                                    styles.dayCellStacked,
                                    {
                                      borderColor: on ? accent : t.controlOutline,
                                      backgroundColor: on ? accent : t.bg,
                                    },
                                  ]}
                                >
                                  <Text style={[styles.dayCellLabel, { color: on ? t.onFill : t.fg }]}>
                                    {d.short}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </View>

                  <Text style={[styles.sectionHead, { color: t.fg, marginTop: 18 }]}>
                    PER-SUBJECT EXAM DATES (OPTIONAL)
                  </Text>
                  <View style={[styles.examList, { borderTopColor: t.hairline }]}>
                    {nursingSubjects.map((subj) => {
                      const val = subjectExamDates[subj] ?? null;
                      const open = editingPaperSubject === subj;
                      return (
                        <View key={subj} style={[styles.examItem, { borderBottomColor: t.hairline }]}>
                          <View style={styles.examRow}>
                            <Text style={[styles.examLabel, { color: t.fg, flex: 1 }]}>{subj}</Text>
                            <View style={styles.dateActions}>
                              <Pressable
                                onPress={() => setEditingPaperSubject(open ? null : subj)}
                                accessibilityRole="button"
                                accessibilityLabel={`Pick exam date for ${subj}`}
                                style={[
                                  styles.datePill,
                                  {
                                    borderColor: val ? accent : t.controlOutline,
                                    backgroundColor: val ? accent : t.bg,
                                  },
                                ]}
                              >
                                <Calendar size={14} color={val ? t.onFill : t.fg} />
                                <Text style={[styles.datePillText, { color: val ? t.onFill : t.fg }]}>
                                  {val ? formatFriendlyDate(val) : 'Not set'}
                                </Text>
                              </Pressable>
                              {val ? (
                                <Pressable
                                  onPress={() =>
                                    setSubjectExamDates((p) => ({ ...p, [subj]: null }))
                                  }
                                  accessibilityRole="button"
                                  accessibilityLabel={`Clear ${subj} date`}
                                  style={[styles.clearPill, { borderColor: t.controlOutline }]}
                                >
                                  <Text style={[styles.clearText, { color: t.inkMuted }]}>Clear</Text>
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                          {open ? (
                            <View style={styles.calWrap}>
                              <SimpleCalendarPicker
                                selectedDate={val ?? todayIso}
                                minDate={todayIso}
                                onSelectDate={(iso) => {
                                  setSubjectExamDates((p) => ({ ...p, [subj]: iso }));
                                  setEditingPaperSubject(null);
                                }}
                              />
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </>
          ) : (
            <>
              <Text style={[styles.sectionHead, { color: t.fg }]}>EXAM DATES</Text>
              <View style={[styles.examList, { borderTopColor: t.hairline }]}>
                {HIS_EXAMS.map((exam) => {
                  const val = examDates[exam.id] ?? null;
                  const open = editingExamId === exam.id;
                  return (
                    <View key={exam.id} style={[styles.examItem, { borderBottomColor: t.hairline }]}>
                      <View style={styles.examRow}>
                        <Text style={[styles.examLabel, { color: t.fg }]}>{exam.label}</Text>
                        <View style={styles.dateActions}>
                          <Pressable
                            onPress={() => setEditingExamId(open ? null : exam.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Pick date for ${exam.label}`}
                            style={[
                              styles.datePill,
                              {
                                borderColor: val ? accent : t.controlOutline,
                                backgroundColor: val ? accent : t.bg,
                              },
                            ]}
                          >
                            <Calendar size={14} color={val ? t.onFill : t.fg} />
                            <Text style={[styles.datePillText, { color: val ? t.onFill : t.fg }]}>
                              {val ? formatFriendlyDate(val) : 'Not set'}
                            </Text>
                          </Pressable>
                          {val ? (
                            <Pressable
                              onPress={() => setExamDates((p) => ({ ...p, [exam.id]: null }))}
                              accessibilityRole="button"
                              accessibilityLabel={`Clear ${exam.label} date`}
                              style={[styles.clearPill, { borderColor: t.controlOutline }]}
                            >
                              <Text style={[styles.clearText, { color: t.inkMuted }]}>Clear</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                      {open ? (
                        <View style={styles.calWrap}>
                          <SimpleCalendarPicker
                            selectedDate={val ?? todayIso}
                            minDate={todayIso}
                            onSelectDate={(iso) => {
                              setExamDates((p) => ({ ...p, [exam.id]: iso }));
                              setEditingExamId(null);
                            }}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              <Text style={[styles.sectionHead, { color: t.fg, marginTop: 18 }]}>WEEKLY TIMETABLE</Text>
              <View style={[styles.gridCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                {HIS_SUBJECTS.map((sub, idx) => {
                  const days = subjectWeekdays[sub.key] ?? [];
                  return (
                    <View
                      key={sub.key}
                      style={[
                        styles.gridRowStacked,
                        idx > 0 ? { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline } : null,
                      ]}
                    >
                      <View style={styles.subHeadLine}>
                        <Text style={[styles.gridSubLabel, { color: t.fg }]}>{sub.label}</Text>
                        <Text style={[styles.subCount, { color: days.length === 0 ? t.nowText : t.inkMuted }]}>
                          {days.length === 0 ? 'Paused (0d)' : `${days.length}d/wk`}
                        </Text>
                      </View>
                      <View style={styles.daysRowFull}>
                        {WEEKDAYS.map((d) => {
                          const on = days.includes(d.index);
                          return (
                            <Pressable
                              key={d.index}
                              onPress={() => toggleDay(sub.key, d.index)}
                              accessibilityRole="button"
                              accessibilityLabel={`${sub.label} on ${d.short}`}
                              accessibilityState={{ selected: on }}
                              style={[
                                styles.dayCellStacked,
                                {
                                  borderColor: on ? accent : t.controlOutline,
                                  backgroundColor: on ? accent : t.bg,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.dayCellLabel,
                                  { color: on ? t.onFill : t.fg },
                                ]}
                              >
                                {d.short}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </View>

              <Text style={[styles.sectionHead, { color: t.fg, marginTop: 14 }]}>
                REVISION &amp; MOCK DAY
              </Text>
              <View style={styles.revRow}>
                {WEEKDAYS.map((d) => {
                  const selected = revisionWeekday === d.index;
                  return (
                    <Pressable
                      key={d.index}
                      onPress={() => setRevisionWeekday(d.index)}
                      accessibilityRole="button"
                      accessibilityLabel={`Revision day ${d.short}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.revPill,
                        {
                          borderColor: selected ? accent : t.controlOutline,
                          backgroundColor: selected ? accent : t.bg,
                        },
                      ]}
                    >
                      <Text style={[styles.revText, { color: selected ? t.onFill : t.fg }]}>
                        {d.short}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.fg, backgroundColor: t.bg }]}>
          <Pressable
            onPress={handleSave}
            accessibilityRole="button"
            accessibilityLabel="Save schedule changes"
            style={[styles.saveBtn, { backgroundColor: accent }]}
          >
            <Text style={[styles.saveText, { color: t.onFill }]}>SAVE CHANGES</Text>
          </Pressable>
        </View>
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
  title: { fontFamily: FONTS.condensed, fontSize: 21, letterSpacing: 0.5 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 24, gap: 10 },
  sectionHead: { fontFamily: FONTS.condensed, fontSize: 16, letterSpacing: 0.6 },
  semGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  semBtn: {
    width: '23%',
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semBtnText: { fontFamily: FONTS.bold, fontSize: 13 },
  examList: { borderTopWidth: GRID.ruleHair },
  examItem: { borderBottomWidth: GRID.ruleHair, paddingVertical: 8 },
  examRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  examLabel: { fontFamily: FONTS.semibold, fontSize: 14 },
  dateActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  datePillText: { fontFamily: FONTS.semibold, fontSize: 13 },
  clearPill: {
    minHeight: 44,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: { fontFamily: FONTS.medium, fontSize: 12 },
  calWrap: { marginTop: 8 },
  paceBox: {
    marginTop: 12,
    padding: 12,
    borderWidth: GRID.ruleThick,
    gap: 4,
  },
  paceHead: { fontFamily: FONTS.bold, fontSize: 14 },
  paceSub: { ...TYPE.meta },
  gridCard: { borderWidth: GRID.ruleHair, padding: 10 },
  gridHeadRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6 },
  gridLabelCol: { flex: 1, minWidth: 104 },
  gridDayHead: { width: 34, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 11 },
  gridRowStacked: {
    paddingVertical: 10,
    gap: 8,
  },
  subHeadLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subCount: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
  },
  daysRowFull: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCellStacked: {
    flex: 1,
    minHeight: 40,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  gridSubLabel: { flex: 1, minWidth: 104, fontFamily: FONTS.medium, fontSize: 12 },
  dayCell: {
    width: 30,
    minHeight: 36,
    marginHorizontal: 2,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revRow: { flexDirection: 'row', gap: 6 },
  revPill: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revText: { fontFamily: FONTS.bold, fontSize: 12 },
  footer: { padding: 16, borderTopWidth: GRID.ruleThick },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
  dailyRow: { flexDirection: 'row', gap: 8 },
  dailyPill: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyPillText: { fontFamily: FONTS.bold, fontSize: 13 },
});
