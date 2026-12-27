import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react-native';
import { OutlineButton, PrimaryButton, SectionRule } from '../primitives';
import { getPref, setPref, type DbCanonicalTopicRow } from '../../db/repository';
import {
  isJkpSiAdvMathsDelta,
  MATHS_HERO_TOTAL_CLASSES,
} from '../../core/onboarding/hybridPriority';
import type {
  TriExamId,
  WorkspaceProfileConfig,
} from '../../core/onboarding/onboardingGuard';
import type { PlanPointItem } from '../../core/studyPlanEngine';
import { parseStringList } from '../../core/trustAudit';
import {
  PST_PET_CHECKLIST,
  TRI_EXAM_BLUEPRINTS,
  TRI_EXAM_SUBJECTS,
  TRI_EXAM_TOPICS,
  type TriExamSubject,
} from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';

const EXPANDED_PREF_KEY = 'tri_exam_expanded_json';
const PST_PET_PREF_KEY = 'tri_exam_pst_pet_json';

function loadStringRecord(key: string): Record<string, boolean> {
  try {
    const raw = getPref(key, '{}');
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function TriExamSyllabusView({
  profile,
  linkedTopics,
}: {
  profile: WorkspaceProfileConfig;
  linkedTopics: readonly DbCanonicalTopicRow[];
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const courseClasses = useExamStore((s) => s.courseClasses);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const openAddStudy = useModalHostStore((s) => s.openAddStudy);

  const lockedExams: readonly TriExamId[] =
    profile.lockedExamIds && profile.lockedExamIds.length > 0
      ? profile.lockedExamIds
      : ['jkbank_ba', 'jkssb_ja', 'jkpsi'];
  const examSet = useMemo(() => new Set(lockedExams), [lockedExams]);

  const [examFilter, setExamFilter] = useState<'ALL' | 'TIER1' | TriExamId>('ALL');
  const [activeSubject, setActiveSubject] = useState<TriExamSubject>('Quant & Maths');
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>(() =>
    loadStringRecord(EXPANDED_PREF_KEY),
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pstChecks, setPstChecks] = useState<Record<string, boolean>>(() =>
    loadStringRecord(PST_PET_PREF_KEY),
  );

  const topicRowById = useMemo(
    () => new Map(linkedTopics.map((ct) => [ct.id, ct])),
    [linkedTopics],
  );

  const visibleSeedTopics = useMemo(
    () =>
      TRI_EXAM_TOPICS.filter((tp) => {
        if (!tp.exams.some((e) => examSet.has(e))) return false;
        if (examFilter === 'TIER1') return tp.tier === 1;
        if (examFilter !== 'ALL') return tp.exams.includes(examFilter);
        return true;
      }),
    [examSet, examFilter],
  );

  const availableSubjects = useMemo(
    () =>
      TRI_EXAM_SUBJECTS.filter((sub) =>
        TRI_EXAM_TOPICS.some((tp) => tp.subject === sub && tp.exams.some((e) => examSet.has(e))),
      ),
    [examSet],
  );

  const effectiveSubject = availableSubjects.includes(activeSubject)
    ? activeSubject
    : availableSubjects[0] ?? 'Quant & Maths';

  const subjectPoints = useMemo(() => {
    const out: Record<string, { done: number; total: number }> = {};
    for (const sub of availableSubjects) {
      let done = 0;
      let total = 0;
      for (const tp of TRI_EXAM_TOPICS) {
        if (tp.subject !== sub || !tp.exams.some((e) => examSet.has(e))) continue;
        const row = topicRowById.get(tp.id);
        const allPts = row ? parseStringList(row.subtopics_json) : tp.subtopics;
        const donePts = row ? parseStringList(row.subtopics_done_json) : [];
        total += allPts.length;
        done += donePts.filter((p) => allPts.includes(p)).length;
      }
      out[sub] = { done, total };
    }
    return out;
  }, [availableSubjects, examSet, topicRowById]);

  const subjectTopics = useMemo(
    () => visibleSeedTopics.filter((tp) => tp.subject === effectiveSubject),
    [visibleSeedTopics, effectiveSubject],
  );

  const mhDoneCount = useMemo(
    () =>
      courseClasses.filter(
        (c) =>
          c.workspace_id === activeWorkspaceId &&
          c.subject_id === 'Maths Hero' &&
          c.status === 'DONE',
      ).length,
    [courseClasses, activeWorkspaceId],
  );

  const toggleExpand = (id: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setExpandedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      setPref(EXPANDED_PREF_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const togglePst = (id: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setPstChecks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      setPref(PST_PET_PREF_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handlePlanSingleTopic = (topicId: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    openAddStudy({ initialSubject: null, initialTopicId: topicId });
  };

  // Guardrail #3: Multi-topic "Do First" batch across subjects straight into Add study Step 3
  const handlePlanBatchSelected = () => {
    const items: PlanPointItem[] = [];
    for (const id of selectedIds) {
      const seed = TRI_EXAM_TOPICS.find((x) => x.id === id);
      const row = topicRowById.get(id);
      const subject = row?.subject ?? seed?.subject ?? 'Quant & Maths';
      const title = row?.title ?? seed?.title ?? id;
      const allPts = row ? parseStringList(row.subtopics_json) : seed?.subtopics ?? [];
      const doneSet = new Set(row ? parseStringList(row.subtopics_done_json) : []);
      const remaining = allPts.filter((p) => !doneSet.has(p));
      const ptsToPlan = remaining.length > 0 ? remaining : allPts;
      for (const pt of ptsToPlan) {
        items.push({ topicId: id, subject, unitTitle: title, point: pt });
      }
    }
    if (items.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    openAddStudy({
      initialPickedPoints: items,
      initialStep: 3,
      initialPlanName: `Do First (${selectedIds.length} topic${selectedIds.length === 1 ? '' : 's'})`,
    });
    setSelectedIds([]);
  };

  const showPstPet = Boolean(profile.enabledModules?.petPstChecklist && examSet.has('jkpsi'));

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          selectedIds.length > 0 ? { paddingBottom: 108 } : null,
        ]}
      >
        {/* Exam Filter Pills */}
        <View style={styles.padH}>
          <View style={styles.chipWrap}>
            {(
              [
                { key: 'ALL', label: 'ALL EXAMS' },
                ...lockedExams.map((id) => ({
                  key: id,
                  label: TRI_EXAM_BLUEPRINTS[id].shortCode,
                })),
                { key: 'TIER1', label: 'TIER 1 HIGH-ROI' },
              ] as ReadonlyArray<{ key: 'ALL' | 'TIER1' | TriExamId; label: string }>
            ).map((opt) => {
              const active = examFilter === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setExamFilter(opt.key);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter ${opt.label}`}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? t.actionFill : t.controlOutline,
                      backgroundColor: active ? t.actionFill : t.bg,
                    },
                  ]}
                >
                  <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Active Exam Blueprint Strip */}
        <View
          style={[
            styles.blueprintBox,
            { backgroundColor: t.plane, borderTopColor: t.hairline, borderBottomColor: t.hairline },
          ]}
        >
          {(examFilter !== 'ALL' && examFilter !== 'TIER1'
            ? [examFilter]
            : lockedExams
          ).map((id) => {
            const bp = TRI_EXAM_BLUEPRINTS[id];
            return (
              <View key={id} style={styles.bpRow}>
                <Text style={[TYPE.label, { color: t.actionText }]}>
                  {bp.shortCode} · {bp.shortName}
                </Text>
                <Text style={[TYPE.meta, { color: t.fg }]}>
                  {bp.totalQuestions}Q / {bp.maxMarks}M / {bp.durationMins}m · {bp.negativeMark} neg · {bp.modeLabel}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Wrapped Subject Selector (One Subject At A Time) */}
        <View style={[styles.padH, { marginTop: 14 }]}>
          <Text style={[TYPE.label, { color: t.inkMuted, marginBottom: 8 }]}>
            SUBJECTS (ONE AT A TIME)
          </Text>
          <View style={styles.chipWrap}>
            {availableSubjects.map((sub) => {
              const active = sub === effectiveSubject;
              const stats = subjectPoints[sub] ?? { done: 0, total: 0 };
              return (
                <Pressable
                  key={sub}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setActiveSubject(sub);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${sub} syllabus`}
                  style={[
                    styles.subjectChip,
                    {
                      borderColor: active ? t.fg : t.controlOutline,
                      backgroundColor: active ? t.fg : t.bg,
                    },
                  ]}
                >
                  <Text style={[TYPE.label, { color: active ? t.bg : t.fg }]}>
                    {sub} · {stats.done}/{stats.total}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Maths Hero Banner on Quant & Maths */}
        {profile.mathsHeroEnabled && effectiveSubject === 'Quant & Maths' ? (
          <View
            style={[
              styles.mhBanner,
              { borderColor: t.actionFill, backgroundColor: t.plane },
            ]}
          >
            <ShieldCheck size={16} strokeWidth={2.2} color={t.actionText} />
            <View style={styles.flex1}>
              <Text style={[TYPE.label, { color: t.actionText }]}>
                MATHS HERO TRACKER · {mhDoneCount}/{MATHS_HERO_TOTAL_CLASSES} CLASSES
              </Text>
              <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>
                Covers 100% of J&K Bank BA, JKSSB JA & JKP SI Arithmetic. Only the 4 JKP SI Advance Maths units (BEYOND MH) schedule separately.
              </Text>
            </View>
          </View>
        ) : null}

        {/* Topic Accordion List (Closed by Default) */}
        <View style={styles.padH}>
          <SectionRule
            label={`${effectiveSubject.toUpperCase()} · ${subjectTopics.length} TOPICS`}
            topSpacing={16}
          />
        </View>

        <View style={{ borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline }}>
          {subjectTopics.map((tp) => {
            const row = topicRowById.get(tp.id);
            const allPts = row ? parseStringList(row.subtopics_json) : tp.subtopics;
            const doneSet = new Set(row ? parseStringList(row.subtopics_done_json) : []);
            const doneCount = allPts.filter((p) => doneSet.has(p)).length;
            const expanded = Boolean(expandedMap[tp.id]);
            const selected = selectedIds.includes(tp.id);
            const isDelta = isJkpSiAdvMathsDelta(tp.id);

            return (
              <View
                key={tp.id}
                style={[
                  styles.topicCard,
                  {
                    borderBottomColor: t.hairline,
                    backgroundColor: selected ? t.plane : t.bg,
                  },
                ]}
              >
                <View style={styles.topicHead}>
                  {/* Multi-select checkbox (always accessible across subjects) */}
                  <Pressable
                    onPress={() => toggleSelect(tp.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`Select ${tp.title} for batch plan`}
                    style={styles.checkHit}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: selected ? t.actionFill : t.controlOutline,
                          backgroundColor: selected ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      {selected ? (
                        <Check size={14} strokeWidth={3} color={t.onFill} />
                      ) : null}
                    </View>
                  </Pressable>

                  {/* Title + Badges + Expand */}
                  <Pressable
                    onPress={() => toggleExpand(tp.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${tp.title}`}
                    style={styles.topicMain}
                  >
                    <Text style={[TYPE.body, { color: t.fg }]}>{tp.title}</Text>
                    <View style={styles.badgeRow}>
                      {tp.exams
                        .filter((e) => examSet.has(e))
                        .map((e) => (
                          <View
                            key={e}
                            style={[styles.badge, { borderColor: t.controlOutline }]}
                          >
                            <Text style={[TYPE.label, { color: t.fg, fontSize: 10 }]}>
                              {TRI_EXAM_BLUEPRINTS[e].shortCode}
                            </Text>
                          </View>
                        ))}
                      <View
                        style={[
                          styles.badge,
                          {
                            borderColor: tp.tier === 1 ? t.nowFill : t.hairline,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.label,
                            {
                              color: tp.tier === 1 ? t.nowText : t.inkMuted,
                              fontSize: 10,
                            },
                          ]}
                        >
                          TIER {tp.tier}
                        </Text>
                      </View>
                      {tp.mathsHeroStatus === 'COVERED' ? (
                        <View style={[styles.badge, { borderColor: t.actionFill }]}>
                          <Text style={[TYPE.label, { color: t.actionText, fontSize: 10 }]}>
                            MATHS HERO
                          </Text>
                        </View>
                      ) : null}
                      {isDelta || tp.mathsHeroStatus === 'BEYOND_MH' ? (
                        <View style={[styles.badge, { borderColor: t.nowFill }]}>
                          <Text style={[TYPE.label, { color: t.nowText, fontSize: 10 }]}>
                            BEYOND MH
                          </Text>
                        </View>
                      ) : null}
                      <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>
                        {doneCount}/{allPts.length} PTS
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => toggleExpand(tp.id)}
                    accessibilityRole="button"
                    accessibilityLabel={expanded ? 'Collapse topic' : 'Expand topic'}
                    style={styles.checkHit}
                  >
                    {expanded ? (
                      <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
                    ) : (
                      <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
                    )}
                  </Pressable>
                </View>

                {expanded ? (
                  <View style={[styles.expandedBody, { borderTopColor: t.hairline }]}>
                    {allPts.map((pt) => {
                      const done = doneSet.has(pt);
                      return (
                        <Pressable
                          key={pt}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => undefined);
                            toggleTopicSubtopicDone(tp.id, pt);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: done }}
                          style={[styles.subRow, { borderBottomColor: t.hairline }]}
                        >
                          <View
                            style={[
                              styles.subCheck,
                              {
                                borderColor: done ? t.actionFill : t.controlOutline,
                                backgroundColor: done ? t.actionFill : t.bg,
                              },
                            ]}
                          >
                            {done ? (
                              <Check size={12} strokeWidth={3} color={t.onFill} />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              TYPE.meta,
                              {
                                color: done ? t.inkMuted : t.fg,
                                textDecorationLine: done ? 'line-through' : 'none',
                                flex: 1,
                              },
                            ]}
                          >
                            {pt}
                          </Text>
                        </Pressable>
                      );
                    })}

                    <View
                      style={[
                        styles.trapBox,
                        { backgroundColor: t.plane, borderLeftColor: t.nowFill },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: t.nowText, fontSize: 10 }]}>
                        BEYOND SYLLABUS / PYQ TRAP
                      </Text>
                      <Text style={[TYPE.meta, { color: t.fg, marginTop: 3 }]}>
                        {tp.beyondSyllabusNote}
                      </Text>
                      <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10, marginTop: 4 }]}>
                        SOURCE: {tp.sourceLabel}
                      </Text>
                    </View>

                    <View style={styles.topicActions}>
                      <OutlineButton
                        label="Plan this topic"
                        icon={<CalendarPlus size={15} strokeWidth={2} color={t.actionText} />}
                        variant="action"
                        onPress={() => handlePlanSingleTopic(tp.id)}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {/* Simple flat PST/PET Qualifying Checklist (JKP SI only, zero run-time logging) */}
        {showPstPet ? (
          <View style={[styles.padH, { marginTop: 24 }]}>
            <SectionRule label="JKP SI · PST / PET & NCC CHECKLIST" topSpacing={0} />
            <View
              style={{
                borderWidth: GRID.ruleHair,
                borderColor: t.hairline,
                backgroundColor: t.plane,
              }}
            >
              {PST_PET_CHECKLIST.map((item) => {
                const checked = Boolean(pstChecks[item.id]);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => togglePst(item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={[styles.pstRow, { borderBottomColor: t.hairline }]}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: checked ? t.actionFill : t.controlOutline,
                          backgroundColor: checked ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      {checked ? (
                        <Check size={14} strokeWidth={3} color={t.onFill} />
                      ) : null}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.body, { color: t.fg }]}>
                        {item.group} · {item.label}
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>{item.detail}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {/* Sticky Multi-Topic "Do First" Batch Bar (Guardrail #3) */}
      {selectedIds.length > 0 ? (
        <View
          style={[
            styles.batchBar,
            { backgroundColor: t.bg, borderTopColor: t.fg },
          ]}
        >
          <OutlineButton
            label="Clear"
            height={GRID.ctaHeight}
            onPress={() => setSelectedIds([])}
            style={{ minWidth: 84 }}
          />
          <PrimaryButton
            label={`Plan ${selectedIds.length} selected`}
            icon={<CalendarPlus size={16} strokeWidth={2.2} color={t.onFill} />}
            onPress={handlePlanBatchSelected}
            style={styles.flex1}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  scroll: {
    paddingTop: 12,
    paddingBottom: 32,
  },
  padH: {
    paddingHorizontal: GRID.outerMargin,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blueprintBox: {
    marginTop: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderTopWidth: GRID.ruleHair,
    borderBottomWidth: GRID.ruleHair,
    gap: 6,
  },
  bpRow: {
    gap: 1,
  },
  mhBanner: {
    marginHorizontal: GRID.outerMargin,
    marginTop: 12,
    padding: 12,
    borderWidth: GRID.ruleThick,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  topicCard: {
    borderBottomWidth: GRID.ruleHair,
  },
  topicHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  checkHit: {
    minWidth: 44,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicMain: {
    flex: 1,
    paddingVertical: 8,
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
  },
  badge: {
    borderWidth: GRID.ruleHair,
    borderRadius: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  expandedBody: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 8,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 44,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderWidth: 1.5,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  trapBox: {
    borderLeftWidth: 3,
    padding: 10,
  },
  topicActions: {
    alignItems: 'flex-start',
    marginTop: 2,
  },
  pstRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 52,
  },
  batchBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleThick,
  },
});
