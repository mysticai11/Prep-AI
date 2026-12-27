import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CalendarPlus, Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import {
  buildNursingUnitTopicId,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { filterUnitsAndPoints } from '../../core/nursing/nursingCounts';
import { computeTopicProgress } from '../../core/trustAudit';
import { getPref, setPref, type DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Single continuous printed-paper style B.Sc. Nursing syllabus view:
 * - Fixed-height Subject Jump Bar (flexGrow: 0 — never steals vertical height)
 * - Course header: code, credits/hours, exam blueprint, progress bar
 * - Unit-by-unit paper blocks with direct `Schedule` button & checkable INC topics
 */
const EXPANDED_UNITS_PREF_KEY = 'nursing_expanded_units_json';

function loadExpandedUnitIds(): Record<string, boolean> {
  try {
    const raw = getPref(EXPANDED_UNITS_PREF_KEY, '{}');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function FullPaperSyllabusView({
  semester,
  linkedTopics,
  isReadOnlyPreview = false,
  onOpenUnitReader,
  onScheduleUnit,
  onPlanSubject,
}: {
  semester: NursingSemesterNumber;
  linkedTopics: readonly DbCanonicalTopicRow[];
  isReadOnlyPreview?: boolean;
  onOpenUnitReader: (topic: DbCanonicalTopicRow) => void;
  onScheduleUnit: (topic: DbCanonicalTopicRow) => void;
  onPlanSubject?: (subjectShort: string) => void;
}) {
  const t = useTokens();
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);

  const paperScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionYRef = useRef<Record<string, number>>({});
  const [activeCourseCode, setActiveCourseCode] = useState<string | null>(null);
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>(loadExpandedUnitIds);
  const [covFilter, setCovFilter] = useState<'ALL' | 'REMAINING' | 'COVERED'>('ALL');

  const semSeed = useMemo(() => getNursingSemesterSeed(semester), [semester]);

  const sections = useMemo(() => {
    return semSeed.courses.map((course) => {
      const dbUnits = linkedTopics
        .filter((tp) => tp.subject === course.shortLabel && tp.skipped !== 1)
        .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
      const units: DbCanonicalTopicRow[] =
        isReadOnlyPreview && dbUnits.length === 0
          ? course.units.map((u, idx) => ({
              id: buildNursingUnitTopicId(semester, course.courseCode, u.unitNumber),
              title: `Unit ${u.unitNumber} — ${u.title}`,
              subject: course.shortLabel,
              yield_marks: Math.max(2, Math.round(u.hours / 2)),
              est_hours: Math.max(1, Math.round((u.hours / 4) * 10) / 10),
              mastery_status: 'TODO',
              skipped: 0,
              pdf_uri: null,
              pdf_page: null,
              subtopics_json: JSON.stringify(u.topics),
              subtopics_done_json: '[]',
              pyq_frequency_label: `${u.hours} hours (INC) · ${course.courseCode}`,
              trap_2026_note: null,
              course_guidance: course.paperBlueprintLabel,
              is_custom: 1,
              is_customized: 0,
              is_high_yield: 0,
              priority_order: idx,
            }))
          : dbUnits;
      let totalTopics = 0;
      let doneTopics = 0;
      let doneUnits = 0;
      for (const u of units) {
        const p = computeTopicProgress(u);
        totalTopics += Math.max(1, p.totalSubtopics);
        doneTopics += p.totalSubtopics > 0 ? p.doneSubtopics : p.isStrictlyDone ? 1 : 0;
        if (p.isStrictlyDone) doneUnits += 1;
      }
      const pct = totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0;
      return {
        course,
        units,
        totalTopics,
        doneTopics,
        doneUnits,
        pct,
      };
    });
  }, [semSeed, linkedTopics]);

  const jumpToCourse = (courseCode: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setActiveCourseCode(courseCode);
    const y = sectionYRef.current[courseCode] ?? 0;
    paperScrollRef.current?.scrollTo({ y: Math.max(0, y - 4), animated: true });
  };

  const toggleUnitCollapse = (topicId: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setExpandedUnitIds((prev) => {
      const next = { ...prev, [topicId]: !prev[topicId] };
      if (!next[topicId]) delete next[topicId];
      try {
        setPref(EXPANDED_UNITS_PREF_KEY, JSON.stringify(next));
      } catch {
        // non-fatal
      }
      return next;
    });
  };

  return (
    <View style={styles.root}>
      {/* Fixed-height Subject Jump Bar (flexGrow: 0 so it never crushes the paper list) */}
      <ScrollView
        horizontal
        style={styles.jumpScroll}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.jumpBar,
          { borderBottomColor: t.hairline, backgroundColor: t.bg },
        ]}
      >
        {sections.map((sec) => {
          const isAct = (activeCourseCode ?? sections[0]?.course.courseCode) === sec.course.courseCode;
          return (
            <Pressable
              key={sec.course.courseCode}
              onPress={() => jumpToCourse(sec.course.courseCode)}
              accessibilityRole="button"
              accessibilityLabel={`Jump to ${sec.course.shortLabel}`}
              style={[
                styles.jumpPill,
                {
                  borderColor: isAct ? t.actionFill : t.controlOutline,
                  backgroundColor: isAct ? t.actionFill : t.plane,
                },
              ]}
            >
              <Text
                style={[
                  TYPE.label,
                  { color: isAct ? t.onFill : t.fg },
                ]}
                allowFontScaling={false}
              >
                {sec.course.shortLabel} · {sec.doneUnits}/{sec.units.length}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Filter: All | Remaining | Covered */}
      {!isReadOnlyPreview ? (
        <View style={[styles.covFilterBar, { borderBottomColor: t.hairline, backgroundColor: t.bg }]}>
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'REMAINING', label: 'Remaining' },
              { id: 'COVERED', label: 'Covered' },
            ] as const
          ).map((f) => {
            const active = covFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setCovFilter(f.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.covFilterBtn,
                  {
                    borderBottomColor: active ? t.actionFill : 'transparent',
                  },
                ]}
              >
                <Text style={[TYPE.label, { color: active ? t.actionText : t.inkMuted }]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Single Continuous Full Paper Syllabus */}
      <ScrollView
        ref={paperScrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.paperScroll}
      >
        {sections.map((sec, sIdx) => {
          const { course, units } = sec;
          const totalCr = course.theoryCredits + course.labCredits + course.clinicalCredits;
          return (
            <View
              key={course.courseCode}
              onLayout={(e) => {
                sectionYRef.current[course.courseCode] = e.nativeEvent.layout.y;
              }}
              style={[
                styles.courseSection,
                {
                  borderTopWidth: sIdx === 0 ? 0 : GRID.ruleThick,
                  borderTopColor: t.fg,
                },
              ]}
            >
              {/* Course Masthead */}
              <View style={[styles.courseHeader, { backgroundColor: t.plane, borderBottomColor: t.hairline }]}>
                <Text style={[TYPE.label, { color: t.actionText }]}>
                  {course.courseCode} · {totalCr} CR · {course.theoryHours}H THEORY
                  {course.labHours > 0 ? ` · ${course.labHours}H LAB` : ''}
                  {course.clinicalHours > 0 ? ` · ${course.clinicalHours}H CLIN` : ''}
                </Text>
                <Text style={[styles.courseTitle, { color: t.fg }]}>
                  {course.subjectName}
                </Text>
                <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
                  {course.paperBlueprintLabel}
                </Text>
                {course.mandatoryModule ? (
                  <Text style={[TYPE.label, { color: t.nowText, marginTop: 4 }]}>
                    MANDATORY MODULE: {course.mandatoryModule}
                  </Text>
                ) : null}

                <View style={styles.courseProgRow}>
                  <View style={[styles.progTrack, { backgroundColor: t.hairline }]}>
                    <View
                      style={[
                        styles.progFill,
                        { width: `${sec.pct}%`, backgroundColor: t.actionFill },
                      ]}
                    />
                  </View>
                  <Text style={[TYPE.label, { color: sec.pct === 100 ? t.actionText : t.inkMuted }]}>
                    {sec.doneTopics} covered · {Math.max(0, sec.totalTopics - sec.doneTopics)} remaining
                  </Text>
                </View>
                {!isReadOnlyPreview && onPlanSubject ? (
                  <Pressable
                    onPress={() => onPlanSubject(course.shortLabel)}
                    style={[styles.planSubBtn, { borderColor: t.actionFill }]}
                  >
                    <CalendarPlus size={13} strokeWidth={2.2} color={t.actionText} />
                    <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                      PLAN THESE
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {/* Unit-by-Unit Paper Blocks */}
              {units.length === 0 ? (
                <View style={styles.emptyUnitWrap}>
                  <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                    No units loaded yet for this course.
                  </Text>
                </View>
              ) : (
                (() => {
                  const filteredEntries = filterUnitsAndPoints(units, covFilter);
                  if (filteredEntries.length === 0) {
                    return (
                      <View style={styles.emptyUnitWrap}>
                        <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                          {covFilter === 'COVERED'
                            ? 'No covered points in this subject yet.'
                            : covFilter === 'REMAINING'
                              ? 'Every point in this subject is covered.'
                              : 'No units loaded yet.'}
                        </Text>
                      </View>
                    );
                  }
                  return filteredEntries.map(({ unit, visiblePoints }) => {
                  const prog = computeTopicProgress(unit);
                  const isDone = prog.isStrictlyDone;
                  const isCollapsed = !expandedUnitIds[unit.id];
                  const hoursLabelRaw = unit.pyq_frequency_label?.split('·')[0]?.trim() ?? '';
                  const hoursLabel = hoursLabelRaw.replace(/(\d+)\s*h\s*INC/i, '$1 hours (INC)');

                  return (
                    <View
                      key={unit.id}
                      style={[styles.unitBlock, { borderBottomColor: t.hairline }]}
                    >
                      {/* Unit Header Row: Progress meta + direct Schedule CTA */}
                      <View style={styles.unitTopRow}>
                        <Pressable
                          onPress={() => toggleUnitCollapse(unit.id)}
                          accessibilityRole="button"
                          style={styles.unitMetaHit}
                        >
                          <Text
                            style={[
                              TYPE.label,
                              {
                                color: isDone
                                  ? t.actionText
                                  : prog.doneSubtopics > 0
                                    ? t.nowText
                                    : t.inkMuted,
                              },
                            ]}
                          >
                            {hoursLabel ? `${hoursLabel} · ` : ''}
                            {prog.totalSubtopics > 0
                              ? `${prog.doneSubtopics} of ${prog.totalSubtopics} points`
                              : isDone
                                ? 'COVERED'
                                : 'NOT STARTED'}
                          </Text>
                          {prog.subtopics.length > 0 ? (
                            isCollapsed ? (
                              <ChevronDown size={15} strokeWidth={2.2} color={t.inkMuted} />
                            ) : (
                              <ChevronUp size={15} strokeWidth={2.2} color={t.inkMuted} />
                            )
                          ) : null}
                        </Pressable>

                        {!isReadOnlyPreview ? (
                          <Pressable
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => undefined);
                              onScheduleUnit(unit);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Schedule ${unit.title}`}
                            style={[
                              styles.scheduleBtn,
                              { borderColor: t.actionFill, backgroundColor: t.bg },
                            ]}
                          >
                            <CalendarPlus size={13} strokeWidth={2.3} color={t.actionText} />
                            <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                              PLAN THESE
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>

                      {/* Unit Title */}
                      <Pressable
                        onPress={() => onOpenUnitReader(unit)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${unit.title}`}
                        style={styles.unitTitleHit}
                      >
                        <Text
                          style={[
                            styles.unitTitle,
                            {
                              color: isDone ? t.inkMuted : t.fg,
                              textDecorationLine: isDone ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {unit.title}
                        </Text>
                      </Pressable>

                      {/* Full Printed Topic List (expanded by default) */}
                      {prog.subtopics.length === 0 ? (
                        <Pressable
                          onPress={() => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                              () => undefined,
                            );
                            cycleTopicMastery(unit.id);
                          }}
                          style={styles.topicRow}
                        >
                          <View
                            style={[
                              styles.checkBox,
                              {
                                borderColor: isDone ? t.actionFill : t.controlOutline,
                                backgroundColor: isDone ? t.actionFill : 'transparent',
                              },
                            ]}
                          >
                            {isDone ? <Check size={13} strokeWidth={2.8} color={t.onFill} /> : null}
                          </View>
                          <Text style={[styles.topicText, { color: isDone ? t.inkMuted : t.fg }]}>
                            Mark unit complete
                          </Text>
                        </Pressable>
                      ) : !isCollapsed ? (
                        <View style={styles.topicList}>
                          {visiblePoints.map((sub, idx) => {
                            const checked = prog.doneList.includes(sub);
                            return (
                              <Pressable
                                key={`${unit.id}_${idx}`}
                                disabled={isReadOnlyPreview}
                                onPress={() => {
                                  if (isReadOnlyPreview) return;
                                  Haptics.selectionAsync().catch(() => undefined);
                                  toggleTopicSubtopicDone(unit.id, sub);
                                }}
                                accessibilityRole={isReadOnlyPreview ? 'text' : 'checkbox'}
                                accessibilityState={isReadOnlyPreview ? undefined : { checked }}
                                style={styles.topicRow}
                              >
                                <View
                                  style={[
                                    styles.checkBox,
                                    {
                                      borderColor: checked ? t.actionFill : t.controlOutline,
                                      backgroundColor: checked ? t.actionFill : 'transparent',
                                    },
                                  ]}
                                >
                                  {checked ? (
                                    <Check size={12} strokeWidth={2.8} color={t.onFill} />
                                  ) : null}
                                </View>
                                <Text
                                  style={[
                                    styles.topicText,
                                    {
                                      color: checked ? t.inkMuted : t.fg,
                                      textDecorationLine: checked ? 'line-through' : 'none',
                                    },
                                  ]}
                                >
                                  {sub}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => toggleUnitCollapse(unit.id)}
                          style={styles.collapsedHint}
                        >
                          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                            {visiblePoints.length} point{visiblePoints.length === 1 ? '' : 's'} hidden · Tap to expand
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                });
                })()
              )}
            </View>
          );
        })}

        <Text style={[TYPE.meta, styles.sourceFooter, { color: t.inkMuted }]}>
          Source: Official INC B.Sc. (Nursing) Revised Regulations 2021 (Gazette No. 275, F.No. 11-1/2019-INC, adopted by University of Jammu).
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  covFilterBar: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
    paddingHorizontal: GRID.outerMargin,
  },
  covFilterBtn: {
    flex: 1,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2.5,
  },
  planSubBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
  },
  jumpScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  jumpBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  jumpPill: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paperScroll: {
    paddingBottom: 48,
  },
  courseSection: {
    width: '100%',
  },
  courseHeader: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  courseTitle: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    lineHeight: 26,
    marginTop: 4,
  },
  courseProgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  progTrack: {
    flex: 1,
    height: 4,
    overflow: 'hidden',
  },
  progFill: {
    height: '100%',
  },
  emptyUnitWrap: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 18,
  },
  unitBlock: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  unitTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  unitMetaHit: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
  },
  scheduleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
    flexShrink: 0,
  },
  unitTitleHit: {
    marginTop: 4,
    marginBottom: 8,
  },
  unitTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17.5,
    lineHeight: 24,
  },
  topicList: {
    gap: 2,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 7,
    minHeight: 36,
  },
  checkBox: {
    width: 19,
    height: 19,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  topicText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FONTS.medium,
    fontSize: 15.5,
    lineHeight: 22,
  },
  collapsedHint: {
    paddingVertical: 6,
  },
  sourceFooter: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 20,
    paddingBottom: 16,
    lineHeight: 19,
  },
});
