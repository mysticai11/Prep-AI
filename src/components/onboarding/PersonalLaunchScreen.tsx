import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Calendar, Check, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import {
  SimpleCalendarPicker,
  formatFriendlyDate,
} from '../primitives/SimpleCalendarPicker';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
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

const HIS_TIMETABLE_SUBJECTS = [
  { key: 'Maths', label: 'Maths Hero' },
  { key: 'Reasoning', label: 'Reasoning — Sachin Sir' },
  { key: 'English', label: 'English' },
  { key: 'GA & J&K UT', label: 'GA & J&K UT' },
  { key: 'Computers', label: 'Computers' },
] as const;

const DEFAULT_SUBJECT_WEEKDAYS: Record<string, number[]> = {
  Maths: [1, 2, 4, 5],
  Reasoning: [1, 2, 4, 5],
  English: [1, 3, 5],
  'GA & J&K UT': [2, 4, 6],
  Computers: [3, 6],
};

const SEMESTERS: NursingSemesterNumber[] = [1, 2, 3, 4, 5, 6, 7, 8];

export function PersonalLaunchScreen({
  visible,
  canDismiss,
  onClose,
}: {
  visible: boolean;
  canDismiss: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activatePersonalHisProfile = useExamStore((s) => s.activatePersonalHisProfile);
  const activatePersonalHerProfile = useExamStore((s) => s.activatePersonalHerProfile);

  const todayIso = useMemo(() => getLogicalStudyDate(Date.now()), []);
  const [step, setStep] = useState<'PICK_ROLE' | 'HIS_SETUP' | 'HER_SETUP'>('PICK_ROLE');

  // His setup state
  const [examDates, setExamDates] = useState<Record<string, string | null>>({
    jkbank_ba: null,
    jkssb_ja: null,
    jkpsi: null,
    jkp_constable: null,
  });
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [subjectWeekdays, setSubjectWeekdays] = useState<Record<string, number[]>>(
    DEFAULT_SUBJECT_WEEKDAYS,
  );
  const [revisionWeekday, setRevisionWeekday] = useState<number>(0);

  // Her setup state
  const [nursingSemester, setNursingSemester] = useState<NursingSemesterNumber>(3);
  const [semesterExamDate, setSemesterExamDate] = useState<string | null>(null);
  const [showSemCalendar, setShowSemCalendar] = useState(false);

  const handleToggleDay = (subjectKey: string, dayIdx: number) => {
    triggerHaptic('selection');
    setSubjectWeekdays((prev) => {
      const curr = prev[subjectKey] ?? [];
      const exists = curr.includes(dayIdx);
      const next = exists ? curr.filter((d) => d !== dayIdx) : [...curr, dayIdx];
      return { ...prev, [subjectKey]: next };
    });
  };

  const handleStartHis = () => {
    triggerHaptic('success');
    activatePersonalHisProfile({
      examDates,
      subjectWeekdays,
      revisionWeekday,
    });
    setStep('PICK_ROLE');
  };

  const handleStartHer = () => {
    triggerHaptic('success');
    activatePersonalHerProfile({
      nursingSemester,
      semesterExamDate,
    });
    setStep('PICK_ROLE');
  };

  const handleClose = () => {
    setStep('PICK_ROLE');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={canDismiss ? handleClose : undefined}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        {/* Header Bar */}
        <View style={[styles.topBar, { borderBottomColor: t.fg }]}>
          {step !== 'PICK_ROLE' ? (
            <Pressable
              onPress={() => setStep('PICK_ROLE')}
              accessibilityRole="button"
              accessibilityLabel="Back to profile choice"
              style={styles.iconBtn}
            >
              <ArrowLeft size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          ) : (
            <View style={styles.iconBtn} />
          )}

          <Text style={[styles.brand, { color: t.fg }]}>KUON</Text>

          {canDismiss ? (
            <Pressable
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Close setup"
              style={styles.iconBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          ) : (
            <View style={styles.iconBtn} />
          )}
        </View>

        <MangaHalftoneBand
          color={step === 'HER_SETUP' ? t.nowFill : t.actionFill}
          height={14}
          rows={2}
          opacity={0.22}
        />

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 'PICK_ROLE' && (
            <View style={styles.pickContainer}>
              <Text style={[styles.heroTitle, { color: t.fg }]}>WHO IS STUDYING?</Text>
              <Text style={[styles.heroSub, { color: t.inkMuted }]}>
                Pick your prep to load your plan, syllabus, and weekly rhythm.
              </Text>

              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setStep('HIS_SETUP');
                }}
                accessibilityRole="button"
                accessibilityLabel="My Prep competitive exams"
                style={[styles.roleCard, { borderColor: t.actionFill, backgroundColor: t.plane }]}
              >
                <View style={[styles.roleStripe, { backgroundColor: t.actionFill }]} />
                <View style={styles.roleBody}>
                  <Text style={[styles.roleTag, { color: t.actionText }]}>COMPETITIVE</Text>
                  <Text style={[styles.roleTitle, { color: t.fg }]}>MY PREP</Text>
                  <Text style={[styles.roleDesc, { color: t.inkMuted }]}>
                    J&amp;K Bank BA · JKSSB JA · JKP SI · Constable
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setStep('HER_SETUP');
                }}
                accessibilityRole="button"
                accessibilityLabel="Her Prep B.Sc. Nursing"
                style={[styles.roleCard, { borderColor: t.nowFill, backgroundColor: t.plane }]}
              >
                <View style={[styles.roleStripe, { backgroundColor: t.nowFill }]} />
                <View style={styles.roleBody}>
                  <Text style={[styles.roleTag, { color: t.nowText }]}>B.SC. NURSING</Text>
                  <Text style={[styles.roleTitle, { color: t.fg }]}>HER PREP</Text>
                  <Text style={[styles.roleDesc, { color: t.inkMuted }]}>
                    INC / Jammu University · Semesters 1 to 8
                  </Text>
                </View>
              </Pressable>
            </View>
          )}

          {step === 'HIS_SETUP' && (
            <View style={styles.formContainer}>
              <Text style={[styles.stepHeading, { color: t.fg }]}>EXAM DATES</Text>
              <Text style={[styles.stepHint, { color: t.inkMuted }]}>
                Set known dates or leave as not announced yet.
              </Text>

              <View style={[styles.blockList, { borderColor: t.hairline }]}>
                {HIS_EXAMS.map((exam) => {
                  const val = examDates[exam.id] ?? null;
                  const isOpen = editingExamId === exam.id;
                  return (
                    <View key={exam.id} style={[styles.examRowWrap, { borderBottomColor: t.hairline }]}>
                      <View style={styles.examRow}>
                        <Text style={[styles.examLabel, { color: t.fg }]}>{exam.label}</Text>
                        <View style={styles.examActions}>
                          <Pressable
                            onPress={() => setEditingExamId(isOpen ? null : exam.id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Pick date for ${exam.label}`}
                            style={[
                              styles.datePill,
                              {
                                borderColor: val ? t.actionFill : t.controlOutline,
                                backgroundColor: val ? t.actionFill : t.bg,
                              },
                            ]}
                          >
                            <Calendar size={14} color={val ? t.onFill : t.fg} />
                            <Text style={[styles.datePillText, { color: val ? t.onFill : t.fg }]}>
                              {val ? formatFriendlyDate(val) : 'Pick date'}
                            </Text>
                          </Pressable>
                          {val ? (
                            <Pressable
                              onPress={() =>
                                setExamDates((prev) => ({ ...prev, [exam.id]: null }))
                              }
                              accessibilityRole="button"
                              accessibilityLabel={`Clear date for ${exam.label}`}
                              style={[styles.clearPill, { borderColor: t.controlOutline }]}
                            >
                              <Text style={[styles.clearPillText, { color: t.inkMuted }]}>Clear</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                      {isOpen ? (
                        <View style={styles.calendarWrap}>
                          <SimpleCalendarPicker
                            selectedDate={val ?? todayIso}
                            minDate={todayIso}
                            onSelectDate={(iso) => {
                              setExamDates((prev) => ({ ...prev, [exam.id]: iso }));
                              setEditingExamId(null);
                            }}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>

              <Text style={[styles.stepHeading, { color: t.fg, marginTop: 24 }]}>WEEKLY TIMETABLE</Text>
              <Text style={[styles.stepHint, { color: t.inkMuted }]}>
                Pick which days each subject runs.
              </Text>

              <View style={[styles.gridCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                {HIS_TIMETABLE_SUBJECTS.map((subj, idx) => {
                  const activeDays = subjectWeekdays[subj.key] ?? [];
                  return (
                    <View
                      key={subj.key}
                      style={[
                        styles.gridRowStacked,
                        idx > 0 ? { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline } : null,
                      ]}
                    >
                      <View style={styles.subHeadLine}>
                        <Text style={[styles.gridSubjLabel, { color: t.fg }]}>{subj.label}</Text>
                        <Text style={[styles.subCount, { color: activeDays.length === 0 ? t.nowText : t.inkMuted }]}>
                          {activeDays.length === 0 ? 'Paused (0d)' : `${activeDays.length}d/wk`}
                        </Text>
                      </View>
                      <View style={styles.daysRowFull}>
                        {WEEKDAYS.map((d) => {
                          const on = activeDays.includes(d.index);
                          return (
                            <Pressable
                              key={d.index}
                              onPress={() => handleToggleDay(subj.key, d.index)}
                              accessibilityRole="button"
                              accessibilityLabel={`${subj.label} on day ${d.short}`}
                              accessibilityState={{ selected: on }}
                              style={[
                                styles.dayCellStacked,
                                {
                                  borderColor: on ? t.actionFill : t.controlOutline,
                                  backgroundColor: on ? t.actionFill : t.bg,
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

              <View style={styles.revRow}>
                <Text style={[styles.revLabel, { color: t.fg }]}>Revision &amp; mock day</Text>
                <View style={styles.revDays}>
                  {WEEKDAYS.map((d) => {
                    const selected = revisionWeekday === d.index;
                    return (
                      <Pressable
                        key={d.index}
                        onPress={() => setRevisionWeekday(d.index)}
                        accessibilityRole="button"
                        accessibilityLabel={`Set revision day ${d.short}`}
                        accessibilityState={{ selected }}
                        style={[
                          styles.revPill,
                          {
                            borderColor: selected ? t.actionFill : t.controlOutline,
                            backgroundColor: selected ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text style={[styles.revPillText, { color: selected ? t.onFill : t.fg }]}>
                          {d.short}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <Pressable
                onPress={handleStartHis}
                accessibilityRole="button"
                accessibilityLabel="Start studying my prep"
                style={[styles.primaryCta, { backgroundColor: t.actionFill }]}
              >
                <Text style={[styles.primaryCtaText, { color: t.onFill }]}>START STUDYING</Text>
              </Pressable>
            </View>
          )}

          {step === 'HER_SETUP' && (
            <View style={styles.formContainer}>
              <Text style={[styles.stepHeading, { color: t.fg }]}>CURRENT SEMESTER</Text>
              <Text style={[styles.stepHint, { color: t.inkMuted }]}>
                Pick your active B.Sc. Nursing semester.
              </Text>

              <View style={styles.semGrid}>
                {SEMESTERS.map((sem) => {
                  const selected = nursingSemester === sem;
                  return (
                    <Pressable
                      key={sem}
                      onPress={() => {
                        triggerHaptic('selection');
                        setNursingSemester(sem);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Semester ${sem}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.semBtn,
                        {
                          borderColor: selected ? t.nowFill : t.controlOutline,
                          backgroundColor: selected ? t.nowFill : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.semBtnText, { color: selected ? t.onFill : t.fg }]}>
                        SEM {sem}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.stepHeading, { color: t.fg, marginTop: 24 }]}>
                SEMESTER EXAM DATE
              </Text>
              <Text style={[styles.stepHint, { color: t.inkMuted }]}>
                Tentative date helps pace your chapters cleanly.
              </Text>

              <View style={styles.examActions}>
                <Pressable
                  onPress={() => setShowSemCalendar((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel="Pick semester exam date"
                  style={[
                    styles.datePill,
                    {
                      borderColor: semesterExamDate ? t.nowFill : t.controlOutline,
                      backgroundColor: semesterExamDate ? t.nowFill : t.plane,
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
                      setShowSemCalendar(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Clear semester exam date"
                    style={[styles.clearPill, { borderColor: t.controlOutline }]}
                  >
                    <Text style={[styles.clearPillText, { color: t.inkMuted }]}>Not set yet</Text>
                  </Pressable>
                ) : null}
              </View>

              {showSemCalendar ? (
                <View style={styles.calendarWrap}>
                  <SimpleCalendarPicker
                    selectedDate={semesterExamDate ?? todayIso}
                    minDate={todayIso}
                    onSelectDate={(iso) => {
                      setSemesterExamDate(iso);
                      setShowSemCalendar(false);
                    }}
                  />
                </View>
              ) : null}

              <Pressable
                onPress={handleStartHer}
                accessibilityRole="button"
                accessibilityLabel="Start studying nursing prep"
                style={[styles.primaryCta, { backgroundColor: t.nowFill, marginTop: 32 }]}
              >
                <Text style={[styles.primaryCtaText, { color: t.onFill }]}>START STUDYING</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleThick,
  },
  iconBtn: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    fontFamily: FONTS.condensed,
    fontSize: 24,
    letterSpacing: 3,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  pickContainer: {
    gap: 16,
    paddingTop: 12,
  },
  heroTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 30,
    letterSpacing: 0.6,
  },
  heroSub: {
    ...TYPE.body,
    marginBottom: 8,
  },
  roleCard: {
    flexDirection: 'row',
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
    minHeight: 108,
  },
  roleStripe: {
    width: 10,
  },
  roleBody: {
    flex: 1,
    padding: 18,
    justifyContent: 'center',
    gap: 4,
  },
  roleTag: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  roleTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 26,
    letterSpacing: 0.5,
  },
  roleDesc: {
    ...TYPE.meta,
  },
  formContainer: {
    gap: 10,
  },
  stepHeading: {
    fontFamily: FONTS.condensed,
    fontSize: 20,
    letterSpacing: 0.5,
  },
  stepHint: {
    ...TYPE.meta,
    marginBottom: 6,
  },
  blockList: {
    borderTopWidth: GRID.ruleHair,
  },
  examRowWrap: {
    borderBottomWidth: GRID.ruleHair,
    paddingVertical: 10,
  },
  examRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  examLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
  examActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  datePillText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
  },
  clearPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearPillText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
  },
  calendarWrap: {
    marginTop: 10,
  },
  gridCard: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.none,
    padding: 10,
  },
  gridHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
  },
  gridLabelCol: {
    flex: 1,
    minWidth: 108,
  },
  gridDayHead: {
    width: 34,
    textAlign: 'center',
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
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
  gridSubjLabel: {
    flex: 1,
    minWidth: 108,
    fontFamily: FONTS.medium,
    fontSize: 12,
    paddingRight: 4,
  },
  dayCell: {
    width: 30,
    minHeight: 36,
    marginHorizontal: 2,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revRow: {
    marginTop: 14,
    gap: 8,
  },
  revLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
  },
  revDays: {
    flexDirection: 'row',
    gap: 6,
  },
  revPill: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  semGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  semBtn: {
    width: '23%',
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  primaryCta: {
    marginTop: 24,
    minHeight: 50,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    letterSpacing: 1,
  },
});
