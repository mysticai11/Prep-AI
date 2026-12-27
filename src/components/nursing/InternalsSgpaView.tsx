import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import {
  computeCourseGrade,
  computeSemesterSgpa,
  computeTheoryInternal,
} from '../../core/nursing/incGrading';
import {
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

function parseBounded(raw: string, min: number, max: number): { value: number | null; err: string | null } {
  const clean = raw.trim();
  if (clean === '') return { value: 0, err: null };
  const n = Number(clean);
  if (!Number.isFinite(n)) return { value: null, err: 'Enter a number' };
  if (n < min || n > max) return { value: null, err: `Use ${min}–${max}` };
  return { value: n, err: null };
}

export function InternalsSgpaView({ semester }: { semester: NursingSemesterNumber }) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const nursingInternals = useExamStore((s) => s.nursingInternals);
  const upsertNursingInternal = useExamStore((s) => s.upsertNursingInternal);
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const semSeed = useMemo(() => getNursingSemesterSeed(semester), [semester]);

  const rowsByCode = useMemo(() => {
    const map = new Map<string, (typeof nursingInternals)[number]>();
    for (const r of nursingInternals) {
      if (r.workspace_id === activeWorkspaceId && r.semester === semester) {
        map.set(r.course_code, r);
      }
    }
    return map;
  }, [nursingInternals, activeWorkspaceId, semester]);

  const sgpaInput = useMemo(() => {
    const entries: Array<{
      credits: number;
      gradePoint: number;
      passed: boolean;
      isExcludedFromSgpa: boolean;
    }> = [];
    for (const course of semSeed.courses) {
      const saved = rowsByCode.get(course.courseCode);
      if (!saved) continue;
      const internal = computeTheoryInternal({
        attendancePct: saved.attendance_pct,
        assignmentsOutOf10: saved.assignments_score,
        seminarsOutOf12: saved.seminars_score,
        projectOutOf6: saved.project_score,
        hasMandatoryModule: Boolean(course.mandatoryModule),
        mandatoryModuleOutOf10: saved.mandatory_module_score,
        sessional1OutOf30: saved.sessional1_score,
        sessional2OutOf30: saved.sessional2_score,
      });
      const ext = saved.external_score;
      const totalPct =
        ext !== null
          ? Math.min(100, internal.totalInternalOutOf25 + ext)
          : (internal.totalInternalOutOf25 / 25) * 100;
      const grade = computeCourseGrade(totalPct, course.isExcludedFromSgpa);
      entries.push({
        credits: course.theoryCredits + course.labCredits + course.clinicalCredits,
        gradePoint: grade.gradePoint,
        passed: internal.eligibleForExam && grade.passed,
        isExcludedFromSgpa: course.isExcludedFromSgpa,
      });
    }
    return entries;
  }, [semSeed.courses, rowsByCode]);

  const hasAnySaved = rowsByCode.size > 0;
  const sgpa = computeSemesterSgpa(sgpaInput);

  const saveField = (
    courseCode: string,
    subjectName: string,
    patch: Partial<{
      attendance_pct: number;
      assignments_score: number;
      seminars_score: number;
      project_score: number;
      mandatory_module_score: number;
      sessional1_score: number;
      sessional2_score: number;
      external_score: number | null;
    }>,
  ) => {
    const existing = rowsByCode.get(courseCode);
    upsertNursingInternal({
      semester,
      course_code: courseCode,
      subject_name: subjectName,
      attendance_pct: patch.attendance_pct ?? existing?.attendance_pct ?? 0,
      assignments_score: patch.assignments_score ?? existing?.assignments_score ?? 0,
      seminars_score: patch.seminars_score ?? existing?.seminars_score ?? 0,
      project_score: patch.project_score ?? existing?.project_score ?? 0,
      mandatory_module_score:
        patch.mandatory_module_score ?? existing?.mandatory_module_score ?? 0,
      sessional1_score: patch.sessional1_score ?? existing?.sessional1_score ?? 0,
      sessional2_score: patch.sessional2_score ?? existing?.sessional2_score ?? 0,
      external_score:
        patch.external_score !== undefined
          ? patch.external_score
          : existing?.external_score ?? null,
    });
    setSavedNotice(`${courseCode} saved`);
  };

  return (
    <View style={styles.root}>
      {/* Live SGPA / Eligibility Header Band */}
      <View style={[styles.summaryBand, { backgroundColor: t.plane, borderBottomColor: t.fg }]}>
        <View style={styles.flex1}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            {semSeed.shortLabel} · PROJECTED SGPA
          </Text>
          <Text
            style={[
              TYPE.numeral,
              {
                color: !hasAnySaved
                  ? t.inkMuted
                  : sgpa.allPassed
                    ? t.actionText
                    : t.nowText,
                marginTop: 2,
              },
            ]}
          >
            {hasAnySaved && sgpa.totalCredits > 0 ? sgpa.sgpa.toFixed(2) : '—'}
          </Text>
          {!hasAnySaved ? (
            <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
              No marks yet
            </Text>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>INC RULES</Text>
          <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>
            80%+ attendance
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
            12.5/25 internal pass
          </Text>
        </View>
      </View>

      {savedNotice ? (
        <View style={[styles.savedStrip, { borderBottomColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.actionText, fontSize: 10.5 }]}>
            ✓ {savedNotice}
          </Text>
        </View>
      ) : null}

      {semSeed.courses.map((course) => {
        const saved = rowsByCode.get(course.courseCode);
        const evalRes = saved
          ? computeTheoryInternal({
              attendancePct: saved.attendance_pct,
              assignmentsOutOf10: saved.assignments_score,
              seminarsOutOf12: saved.seminars_score,
              projectOutOf6: saved.project_score,
              hasMandatoryModule: Boolean(course.mandatoryModule),
              mandatoryModuleOutOf10: saved.mandatory_module_score,
              sessional1OutOf30: saved.sessional1_score,
              sessional2OutOf30: saved.sessional2_score,
            })
          : null;
        const isOpen = expandedCode === course.courseCode;
        const attBad = evalRes ? !evalRes.eligibleForExam : false;
        const statusText = !evalRes
          ? 'No marks yet'
          : attBad
            ? 'LOW ATT.'
            : evalRes.passedInternal
              ? 'PASS'
              : 'BELOW 12.5';

        return (
          <View key={course.courseCode} style={[styles.courseRow, { borderBottomColor: t.hairline }]}>
            <Pressable
              onPress={() => setExpandedCode(isOpen ? null : course.courseCode)}
              accessibilityRole="button"
              accessibilityLabel={
                evalRes
                  ? `Edit internal marks for ${course.shortLabel}, ${evalRes.totalInternalOutOf25.toFixed(1)} out of 25, ${statusText}`
                  : `Add internal marks for ${course.shortLabel}, no marks yet`
              }
              style={styles.courseHeader}
            >
              <View style={styles.flex1}>
                <Text style={[TYPE.label, { color: attBad ? t.nowText : t.inkMuted }]}>
                  {course.courseCode} · ATT {evalRes ? `${evalRes.attendance.pct}%` : '—'}
                </Text>
                <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
                  {course.shortLabel}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', marginRight: 10 }}>
                {evalRes ? (
                  <>
                    <Text
                      style={[
                        TYPE.numeral,
                        {
                          fontSize: 22,
                          lineHeight: 24,
                          color: evalRes.passedInternal ? t.actionText : t.nowText,
                        },
                      ]}
                      allowFontScaling={false}
                    >
                      {evalRes.totalInternalOutOf25.toFixed(1)}/25
                    </Text>
                    <Text
                      style={[
                        TYPE.label,
                        {
                          color: evalRes.passedInternal ? t.actionText : t.nowText,
                          fontSize: 10,
                          marginTop: 2,
                        },
                      ]}
                    >
                      {statusText}
                    </Text>
                  </>
                ) : (
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    No marks yet
                  </Text>
                )}
              </View>
              {isOpen ? (
                <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
              ) : (
                <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
              )}
            </Pressable>

            {isOpen ? (
              <View style={[styles.editor, { backgroundColor: t.plane }]}>
                <View style={styles.grid2}>
                  <ValidatedField
                    label="Attendance %"
                    helper="0–100 (80%+ required)"
                    initialValue={saved ? String(saved.attendance_pct) : ''}
                    min={0}
                    max={100}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { attendance_pct: v })
                    }
                  />
                  <ValidatedField
                    label="Assignments /10"
                    helper="2 written tasks"
                    initialValue={saved ? String(saved.assignments_score) : ''}
                    min={0}
                    max={10}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { assignments_score: v })
                    }
                  />
                  <ValidatedField
                    label="Seminars /12"
                    helper="2 presentations"
                    initialValue={saved ? String(saved.seminars_score) : ''}
                    min={0}
                    max={12}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { seminars_score: v })
                    }
                  />
                  <ValidatedField
                    label="Group Project /6"
                    helper="Max 6 marks"
                    initialValue={saved ? String(saved.project_score) : ''}
                    min={0}
                    max={6}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { project_score: v })
                    }
                  />
                  <ValidatedField
                    label="Sessional 1 /30"
                    helper="First college test"
                    initialValue={saved ? String(saved.sessional1_score) : ''}
                    min={0}
                    max={30}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { sessional1_score: v })
                    }
                  />
                  <ValidatedField
                    label="Sessional 2 /30"
                    helper="Second college test"
                    initialValue={saved ? String(saved.sessional2_score) : ''}
                    min={0}
                    max={30}
                    onValidChange={(v) =>
                      saveField(course.courseCode, course.shortLabel, { sessional2_score: v })
                    }
                  />
                  {course.mandatoryModule ? (
                    <ValidatedField
                      label="Module /10"
                      helper={course.mandatoryModule}
                      initialValue={saved ? String(saved.mandatory_module_score) : ''}
                      min={0}
                      max={10}
                      onValidChange={(v) =>
                        saveField(course.courseCode, course.shortLabel, { mandatory_module_score: v })
                      }
                    />
                  ) : null}
                </View>
                <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 10 }]}>
                  {evalRes
                    ? `Continuous: ${evalRes.continuousOutOf10}/10 · Sessional: ${evalRes.sessionalOutOf15}/15 · ${evalRes.attendance.bandLabel}`
                    : 'Enter any mark or attendance % above to calculate your internal score.'}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function ValidatedField({
  label,
  helper,
  initialValue,
  min,
  max,
  onValidChange,
}: {
  label: string;
  helper: string;
  initialValue: string;
  min: number;
  max: number;
  onValidChange: (val: number) => void;
}) {
  const t = useTokens();
  const [text, setText] = useState(initialValue);
  const [err, setErr] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  const handleChange = (next: string) => {
    setText(next);
    const parsed = parseBounded(next, min, max);
    setErr(parsed.err);
    if (parsed.value !== null) {
      onValidChange(parsed.value);
    }
  };

  return (
    <View style={styles.field}>
      <Text style={[TYPE.label, { color: t.fg, fontSize: 10.5 }]}>{label}</Text>
      <TextInput
        value={text}
        onChangeText={handleChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="done"
        keyboardType="decimal-pad"
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            color: t.fg,
            borderColor: err ? t.nowFill : focused ? t.actionFill : t.controlOutline,
            backgroundColor: t.bg,
          },
        ]}
      />
      <Text
        style={[
          TYPE.meta,
          {
            color: err ? t.nowText : t.inkMuted,
            fontSize: 11,
            lineHeight: 14,
          },
        ]}
      >
        {err ?? helper}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  summaryBand: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 16,
    borderBottomWidth: GRID.ruleThick,
  },
  savedStrip: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 6,
    borderBottomWidth: GRID.ruleHair,
  },
  courseRow: { borderBottomWidth: GRID.ruleHair },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    minHeight: 64,
  },
  editor: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  field: {
    width: '47.5%',
    gap: 4,
  },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 44,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
});
