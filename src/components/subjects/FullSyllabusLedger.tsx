import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDiagnosticBandLabel } from '../../core/diagnosticEngine';
import { findClassesLinkedToTopic } from '../../core/schedule';
import type { EnrichedTopic } from '../../core/knowledgeGraph';
import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbSubjectConfigRow,
  DbWorkspaceRow,
} from '../../db/repository';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export function FullSyllabusLedger({
  workspace,
  subjects,
  enrichedTopics,
  subjectConfigs,
  courseClasses,
  onEditTopic,
  onCustomizeSubject,
}: {
  workspace: DbWorkspaceRow;
  subjects: string[];
  enrichedTopics: EnrichedTopic[];
  subjectConfigs: DbSubjectConfigRow[];
  courseClasses: DbCourseClassRow[];
  onEditTopic: (topic: DbCanonicalTopicRow) => void;
  onCustomizeSubject: (subjectId: string) => void;
}) {
  const t = useTokens();

  const sectionWeights = useMemo<Record<string, { weight?: number; maxMarks?: number }> | null>(() => {
    try {
      return workspace.section_weights_json ? JSON.parse(workspace.section_weights_json) : null;
    } catch {
      return null;
    }
  }, [workspace.section_weights_json]);

  const sectionLocks = useMemo<Record<string, number> | null>(() => {
    try {
      return workspace.sectional_locks_json ? JSON.parse(workspace.sectional_locks_json) : null;
    } catch {
      return null;
    }
  }, [workspace.sectional_locks_json]);

  const defaultUnitMarks = useMemo(() => {
    if (subjects.length === 0) return 0;
    return Math.round((workspace.max_marks / subjects.length) * 10) / 10;
  }, [workspace.max_marks, subjects.length]);

  const lockLabel = useMemo(() => {
    if (!sectionLocks) return 'Open timing';
    const parts = Object.entries(sectionLocks).map(([k, sec]) => `${k} ${Math.round(sec / 60)}m`);
    return parts.length > 0 ? `Locked: ${parts.join(' · ')}` : 'Open timing';
  }, [sectionLocks]);

  return (
    <View style={styles.root}>
      {/* Exam Blueprint Header Strip */}
      <View style={[styles.blueprint, { borderBottomColor: t.rule, backgroundColor: t.wash }]}>
        <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
          STUDY BLUEPRINT (UNVERIFIED) · {workspace.name.toUpperCase()}
        </Text>
        <View style={styles.bpGrid}>
          <View style={[styles.bpCell, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Total Qs</Text>
            <Text style={[styles.bpVal, { color: t.text }]}>{workspace.total_questions}</Text>
          </View>
          <View style={[styles.bpCell, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Max Marks</Text>
            <Text style={[styles.bpVal, { color: t.text }]}>{workspace.max_marks}</Text>
          </View>
          <View style={[styles.bpCell, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Marking</Text>
            <Text style={[styles.bpVal, { color: t.ink }]}>
              +{workspace.pos_mark} / −{workspace.neg_mark}
            </Text>
          </View>
          <View style={[styles.bpCell, { borderColor: t.rule }]}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Cutoff Goal</Text>
            <Text style={[styles.bpVal, { color: t.rose }]}>
              {workspace.is_dated === 1 ? `${workspace.target_cutoff}M` : 'Open'}
            </Text>
          </View>
        </View>
        <Text style={[SWISS_TYPE.meta, { color: t.text, marginTop: 4 }]}>
          {lockLabel}
          {workspace.typing_benchmark_wpm > 0
            ? `  ·  Typing: ${workspace.typing_benchmark_wpm} WPM (accuracy rule unverified)`
            : '  ·  No typing gate'}
        </Text>
      </View>

      {/* Unit-by-Unit Official Ledger */}
      {subjects.map((sub, unitIdx) => {
        const unitItems = enrichedTopics.filter((e) => e.topic.subject === sub);
        const cfg = subjectConfigs.find(
          (c) => c.workspace_id === workspace.id && c.subject_id === sub,
        );
        const isClassMode = cfg?.tracking_mode === 'class_based';
        const subClasses = isClassMode
          ? courseClasses.filter((c) => c.workspace_id === workspace.id && c.subject_id === sub)
          : [];
        const doneClasses = subClasses.filter((c) => c.status === 'DONE').length;

        const sw = sectionWeights?.[sub];
        const unitMarks =
          sw?.maxMarks ??
          (sw?.weight ? Math.round(workspace.max_marks * sw.weight) : null) ??
          defaultUnitMarks;

        return (
          <View
            key={sub}
            style={[
              styles.unitSection,
              unitIdx > 0 && { borderTopWidth: 2, borderTopColor: t.rule },
            ]}
          >
            {/* Unit Header */}
            <View style={[styles.unitHeader, { borderBottomColor: t.rule }]}>
              <View style={styles.flex1}>
                <Text style={[SWISS_TYPE.eyebrow, { color: t.soft }]}>
                  UNIT {String(unitIdx + 1).padStart(2, '0')}
                  {isClassMode ? ` · CLASS MODE (${cfg?.course_name || sub})` : ' · TOPIC MODE'}
                </Text>
                <Text style={[styles.unitTitle, { color: t.text }]}>{sub}</Text>
                {isClassMode ? (
                  <Text style={[SWISS_TYPE.meta, { color: t.ink, marginTop: 2 }]}>
                    {doneClasses}/{subClasses.length} classes done · {cfg?.classes_per_day ?? 1}/day
                  </Text>
                ) : null}
              </View>
              <View style={styles.unitRight}>
                <Text style={[styles.unitMarks, { color: t.text }]}>
                  {unitMarks} Marks
                </Text>
                <Pressable
                  onPress={() => onCustomizeSubject(sub)}
                  hitSlop={6}
                  style={[styles.miniBtn, { borderColor: t.rule }]}
                >
                  <Text style={[styles.miniBtnText, { color: t.ink }]}>Settings</Text>
                </Pressable>
              </View>
            </View>

            {/* Granular Topics & Subtopics (Zero Truncation) */}
            {unitItems.length === 0 ? (
              <Text style={[SWISS_TYPE.meta, { color: t.soft, paddingVertical: 12 }]}>
                No syllabus topics linked to {sub} yet. Tap Customize to add topics or switch to Class Mode.
              </Text>
            ) : (
              unitItems.map((item, idx) => {
                const { topic, isDelta, ptsPerHour } = item;
                let subtopics: string[] = [];
                try {
                  subtopics = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
                } catch {
                  subtopics = [];
                }
                const linkedClasses = findClassesLinkedToTopic(
                  courseClasses,
                  workspace.id,
                  topic.id,
                );
                const statusColor =
                  topic.skipped === 1
                    ? t.soft
                    : topic.diagnostic_band === 'WEAKNESS'
                    ? t.rose
                    : topic.mastery_status === 'SOLID'
                    ? t.ink
                    : topic.mastery_status === 'OKAY'
                    ? t.text
                    : t.soft;
                const statusText =
                  topic.skipped === 1
                    ? 'Skipped'
                    : topic.diagnostic_band === 'WEAKNESS'
                    ? 'Weakness'
                    : topic.mastery_status === 'SOLID'
                    ? 'Solid ✓'
                    : topic.mastery_status === 'OKAY'
                    ? 'Okay'
                    : 'Pending';

                return (
                  <View
                    key={topic.id}
                    style={[
                      styles.topicRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: t.line },
                      topic.skipped === 1 && { opacity: 0.55 },
                    ]}
                  >
                    <View style={styles.topicTop}>
                      <Text style={[styles.topicTitle, { color: t.text, flex: 1 }]}>
                        {topic.title}
                      </Text>
                      <Pressable
                        onPress={() => onEditTopic(topic)}
                        hitSlop={6}
                        style={[styles.editBtn, { borderColor: t.rule }]}
                      >
                        <Text style={[styles.miniBtnText, { color: t.text }]}>Edit</Text>
                      </Pressable>
                    </View>

                    {/* Badges Row */}
                    <View style={styles.badgeRow}>
                      <Text style={[styles.badgeText, { color: statusColor }]}>{statusText}</Text>
                      <Text style={[styles.badgeText, { color: t.soft }]}>
                        · {topic.est_hours} hr
                      </Text>
                      {topic.is_high_yield === 1 ? (
                        <Text style={[styles.badgeText, { color: t.ink }]}>· Important</Text>
                      ) : null}
                      {isDelta ? (
                        <Text style={[styles.badgeText, { color: t.rose }]}>· Extra</Text>
                      ) : null}
                      {topic.diagnostic_band ? (
                        <Text
                          style={[
                            styles.badgeText,
                            { color: topic.diagnostic_band === 'STRENGTH' ? t.ink : t.rose },
                          ]}
                        >
                          · {formatDiagnosticBandLabel(topic.diagnostic_band)}
                        </Text>
                      ) : null}
                      {linkedClasses.length > 0 ? (
                        <Text style={[styles.badgeText, { color: t.ink }]}>
                          · Class {linkedClasses.map((c) => String(c.class_number).padStart(2, '0')).join(', ')}
                        </Text>
                      ) : null}
                    </View>

                    {/* Granular Subtopics (full wrap, zero truncation) */}
                    {subtopics.length > 0 ? (
                      <View style={styles.subList}>
                        {subtopics.map((st, sIdx) => (
                          <Text key={`${topic.id}_${sIdx}`} style={[styles.subText, { color: t.soft }]}>
                            • {st}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingBottom: 32 },
  flex1: { flex: 1 },
  blueprint: { paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: RULE_WIDTH, gap: 10 },
  bpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bpCell: { width: '48%', borderWidth: RULE_WIDTH, paddingHorizontal: 10, paddingVertical: 8 },
  bpVal: { fontFamily: ANEK_FONTS.bold, fontSize: 19, fontVariant: ['tabular-nums'], marginTop: 2 },
  unitSection: { paddingHorizontal: 16, paddingVertical: 14 },
  unitHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingBottom: 10, borderBottomWidth: RULE_WIDTH },
  unitTitle: { fontFamily: ANEK_FONTS.bold, fontSize: 20, letterSpacing: -0.4, marginTop: 2 },
  unitRight: { alignItems: 'flex-end', gap: 6 },
  unitMarks: { fontFamily: ANEK_FONTS.bold, fontSize: 17, fontVariant: ['tabular-nums'] },
  miniBtn: { borderWidth: RULE_WIDTH, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  miniBtnText: { fontFamily: ANEK_FONTS.bold, fontSize: 11.5 },
  topicRow: { paddingVertical: 12, gap: 6 },
  topicTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  topicTitle: { fontFamily: ANEK_FONTS.semibold, fontSize: 16, lineHeight: 22 },
  editBtn: { borderWidth: RULE_WIDTH, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  badgeText: { fontFamily: ANEK_FONTS.semibold, fontSize: 12.5 },
  subList: { paddingLeft: 4, gap: 3, marginTop: 2 },
  subText: { fontFamily: ANEK_FONTS.regular, fontSize: 13.5, lineHeight: 19 },
});
