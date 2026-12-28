import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Check } from 'lucide-react-native';
import { Segmented } from '../components/primitives';
import { FullPageSyllabusView } from '../components/syllabus/FullPageSyllabusView';
import { UnitReaderModal } from '../components/syllabus/UnitReaderModal';
import { FullPaperSyllabusView } from '../components/nursing/FullPaperSyllabusView';
import { TopicEditorSheet } from '../components/subjects/SubjectEditors';
import {
  buildSyllabusSheetSections,
  getSheetDensityMetrics,
  type SheetDensity,
  type SheetMode,
} from '../core/syllabusSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../core/onboarding/onboardingGuard';
import {
  buildNursingUnitTopicId,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../seeds/nursing/incBscNursingCurriculum';
import { getPref, setPref, type DbCanonicalTopicRow } from '../db/repository';
import { useExamStore } from '../stores/useExamStore';
import { useModalHostStore } from '../stores/useModalHostStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../theme/tokens';

const PREF_MODE_KEY = 'syllabus_sheet_mode';
const PREF_DENSITY_KEY = 'syllabus_sheet_density';

const MODE_OPTIONS: ReadonlyArray<{ value: SheetMode; label: string }> = [
  { value: 'WHOLE', label: 'Whole' },
  { value: 'FULL', label: 'Full' },
];

export default function SyllabusSheetScreen() {
  const t = useTokens();
  const params = useLocalSearchParams<{ sem?: string | string[] }>();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const openAddStudy = useModalHostStore((s) => s.openAddStudy);

  const [mode, setMode] = useState<SheetMode>(() => {
    const saved = getPref(PREF_MODE_KEY, 'WHOLE');
    return saved === 'FULL' ? 'FULL' : 'WHOLE';
  });
  const [density, setDensity] = useState<SheetDensity>(() => {
    const saved = getPref(PREF_DENSITY_KEY, 'COMPACT');
    return saved === 'NORMAL' ? 'NORMAL' : 'COMPACT';
  });
  const [activeJump, setActiveJump] = useState<string>('');
  const [activeUnit, setActiveUnit] = useState<DbCanonicalTopicRow | null>(null);
  const [editUnit, setEditUnit] = useState<DbCanonicalTopicRow | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const sectionYRef = useRef<Record<string, number>>({});

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(wsProfile);
  const activeNursingSem = (wsProfile.nursingSemester ?? 3) as NursingSemesterNumber;
  const rawSemParam = Array.isArray(params.sem) ? params.sem[0] : params.sem;
  const parsedSem = Number(rawSemParam);
  const viewingSemester = (
    isNursing && parsedSem >= 1 && parsedSem <= 8 ? parsedSem : activeNursingSem
  ) as NursingSemesterNumber;
  const isReadOnlyPreview = isNursing && viewingSemester !== activeNursingSem;

  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const linkedTopics = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linkIds.has(ct.id))
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const sheetInputTopics = useMemo(() => {
    if (!isNursing) return linkedTopics;
    const semSeed = getNursingSemesterSeed(viewingSemester);
    const out: DbCanonicalTopicRow[] = [];
    for (const course of semSeed.courses) {
      const dbUnits = linkedTopics
        .filter((tp) => tp.subject === course.shortLabel && tp.skipped !== 1)
        .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
      if (isReadOnlyPreview && dbUnits.length === 0) {
        course.units.forEach((u, idx) => {
          out.push({
            id: buildNursingUnitTopicId(viewingSemester, course.courseCode, u.unitNumber),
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
          });
        });
      } else {
        out.push(...dbUnits);
      }
    }
    return out;
  }, [isNursing, viewingSemester, linkedTopics, isReadOnlyPreview]);

  const sheetSubjects = useMemo(() => {
    if (!isNursing) return subjects;
    return getNursingSemesterSeed(viewingSemester).courses.map((c) => c.shortLabel);
  }, [isNursing, viewingSemester, subjects]);

  const sections = useMemo(
    () => buildSyllabusSheetSections(sheetSubjects, sheetInputTopics),
    [sheetSubjects, sheetInputTopics],
  );

  const totals = useMemo(() => {
    let doneCount = 0;
    let totalCount = 0;
    let donePoints = 0;
    let totalPoints = 0;
    for (const s of sections) {
      doneCount += s.doneCount;
      totalCount += s.totalCount;
      donePoints += s.donePoints;
      totalPoints += s.totalPoints;
    }
    return { doneCount, totalCount, donePoints, totalPoints };
  }, [sections]);

  const dm = getSheetDensityMetrics(density);

  const handleModeChange = (next: SheetMode) => {
    Haptics.selectionAsync().catch(() => undefined);
    setMode(next);
    setPref(PREF_MODE_KEY, next);
  };

  const handleToggleDensity = () => {
    const next: SheetDensity = density === 'COMPACT' ? 'NORMAL' : 'COMPACT';
    Haptics.selectionAsync().catch(() => undefined);
    setDensity(next);
    setPref(PREF_DENSITY_KEY, next);
  };

  const jumpToSubject = (sub: string) => {
    setActiveJump(sub);
    Haptics.selectionAsync().catch(() => undefined);
    const y = sectionYRef.current[sub];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 4), animated: true });
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
      {/* Slim dedicated full-screen top bar (no bottom tab bar) */}
      <View style={[styles.topBar, { borderBottomColor: t.hairline, backgroundColor: t.bg }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to syllabus"
          style={styles.backBtn}
        >
          <ArrowLeft size={21} strokeWidth={2} color={t.fg} />
        </Pressable>

        <View style={styles.segWrap}>
          <Segmented
            options={MODE_OPTIONS}
            value={mode}
            onChange={handleModeChange}
          />
        </View>

        <Pressable
          onPress={handleToggleDensity}
          accessibilityRole="button"
          accessibilityLabel={`Text size ${density === 'COMPACT' ? 'compact' : 'normal'}. Tap to switch.`}
          style={[
            styles.densityBtn,
            {
              borderColor: density === 'COMPACT' ? t.actionFill : t.controlOutline,
              backgroundColor: density === 'COMPACT' ? t.plane : t.bg,
            },
          ]}
        >
          <Text
            style={[
              styles.densityText,
              {
                color: density === 'COMPACT' ? t.actionText : t.fg,
                fontSize: density === 'COMPACT' ? 12 : 14,
              },
            ]}
          >
            Aa
          </Text>
        </Pressable>
      </View>

      {/* Quiet count line */}
      <View style={[styles.countStrip, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
        <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]} numberOfLines={1}>
          {isNursing
            ? `SEM ${viewingSemester}${isReadOnlyPreview ? ' · PREVIEW' : ''}`
            : (ws?.name ?? 'SYLLABUS').toUpperCase()}
        </Text>
        <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
          {isNursing
            ? `${totals.donePoints}/${totals.totalPoints} POINTS`
            : `${totals.doneCount}/${totals.totalCount} DONE`}
        </Text>
      </View>

      {/* Sticky subject jump strip for Whole mode (and non-Nursing Full mode) */}
      {(mode === 'WHOLE' || !isNursing) && sections.length > 0 ? (
        <View style={[styles.jumpBar, { borderBottomColor: t.hairline, backgroundColor: t.bg }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpInner}
          >
            {sections.map((sec) => {
              const selected = activeJump === sec.subject;
              const numLabel = isNursing
                ? `${sec.donePoints}/${sec.totalPoints}`
                : `${sec.doneCount}/${sec.totalCount}`;
              return (
                <Pressable
                  key={sec.subject}
                  onPress={() => jumpToSubject(sec.subject)}
                  accessibilityRole="button"
                  accessibilityLabel={`Jump to ${sec.subject}`}
                  style={[
                    styles.jumpChip,
                    {
                      borderColor: selected ? t.actionFill : t.hairline,
                      backgroundColor: selected ? t.actionFill : t.bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.label,
                      { fontSize: 10, color: selected ? t.onFill : t.fg },
                    ]}
                  >
                    {sec.subject} · {numLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Main full-screen body */}
      {mode === 'WHOLE' ? (
        sections.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[TYPE.title, { color: t.fg }]}>No topics yet</Text>
            <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center', marginTop: 4 }]}>
              Go back and import a syllabus file or add subjects to see the full sheet.
            </Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.wholeScroll, { gap: dm.subjectGap }]}
          >
            {sections.map((sec) => {
              const countText = isNursing
                ? `${sec.donePoints}/${sec.totalPoints}`
                : `${sec.doneCount}/${sec.totalCount}`;
              return (
                <View
                  key={sec.subject}
                  onLayout={(e) => {
                    sectionYRef.current[sec.subject] = e.nativeEvent.layout.y;
                  }}
                  style={[
                    styles.subjectSheet,
                    { borderTopColor: t.fg, borderBottomColor: t.hairline, backgroundColor: t.bg },
                  ]}
                >
                  <View
                    style={[
                      styles.subjectHead,
                      {
                        paddingVertical: dm.subjectPadV,
                        borderBottomColor: t.hairline,
                        backgroundColor: t.plane,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.subjectAccent,
                        {
                          backgroundColor: sec.pct === 100 ? t.actionFill : t.fg,
                          marginVertical: -dm.subjectPadV,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        TYPE.screenTitle,
                        styles.flex1,
                        {
                          color: t.fg,
                          fontSize: dm.subjectTitleSize,
                          lineHeight: dm.subjectTitleLineHeight,
                        },
                      ]}
                    >
                      {sec.subject}
                    </Text>
                    <Text style={[TYPE.label, { color: sec.pct > 0 ? t.actionText : t.inkMuted, fontSize: 11 }]}>
                      {countText}
                    </Text>
                  </View>

                  <View style={[styles.miniTrack, { backgroundColor: t.hairline }]}>
                    <View
                      style={[
                        styles.miniFill,
                        { width: `${sec.pct}%`, backgroundColor: t.actionFill },
                      ]}
                    />
                  </View>

                  {/* 2-column printed-paper grid */}
                  {sec.rows.map((row, rIdx) => {
                    const isLast = rIdx === sec.rows.length - 1;
                    return (
                      <View
                        key={row.key}
                        style={[
                          styles.gridRow,
                          !isLast ? { borderBottomWidth: GRID.ruleHair, borderBottomColor: t.hairline } : null,
                        ]}
                      >
                        <Pressable
                          onPress={() => {
                            if (isReadOnlyPreview) return;
                            Haptics.selectionAsync().catch(() => undefined);
                            setActiveUnit(row.left.topic);
                          }}
                          onLongPress={() => {
                            if (isReadOnlyPreview || row.left.totalSubtopics > 0) return;
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                            cycleTopicMastery(row.left.topic.id);
                          }}
                          accessibilityRole="button"
                          style={[
                            styles.gridCell,
                            {
                              borderRightWidth: GRID.ruleHair,
                              borderRightColor: t.hairline,
                              paddingVertical: dm.cellPadV,
                              paddingHorizontal: dm.cellPadH,
                            },
                          ]}
                        >
                          <View style={styles.cellTop}>
                            <Text
                              style={[
                                styles.cellIdx,
                                { fontSize: dm.indexSize, color: row.left.isDone ? t.actionText : t.inkMuted },
                              ]}
                            >
                              {String(row.left.index).padStart(2, '0')}
                            </Text>
                            {row.left.totalSubtopics > 0 ? (
                              <Text
                                style={[
                                  styles.cellMeta,
                                  {
                                    fontSize: dm.metaSize,
                                    color: row.left.doneSubtopics > 0 ? t.actionText : t.inkMuted,
                                  },
                                ]}
                              >
                                {row.left.doneSubtopics}/{row.left.totalSubtopics}
                              </Text>
                            ) : row.left.isDone ? (
                              <Check size={12} strokeWidth={2.8} color={t.actionText} />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.cellTitle,
                              {
                                fontSize: dm.titleSize,
                                lineHeight: dm.titleLineHeight,
                                color: row.left.isDone ? t.inkMuted : t.fg,
                                textDecorationLine: row.left.isDone ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {row.left.topic.title}
                          </Text>
                        </Pressable>

                        {row.right ? (
                          <Pressable
                            onPress={() => {
                              if (isReadOnlyPreview) return;
                              Haptics.selectionAsync().catch(() => undefined);
                              setActiveUnit(row.right!.topic);
                            }}
                            onLongPress={() => {
                              if (isReadOnlyPreview || row.right!.totalSubtopics > 0) return;
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                              cycleTopicMastery(row.right!.topic.id);
                            }}
                            accessibilityRole="button"
                            style={[
                              styles.gridCell,
                              {
                                paddingVertical: dm.cellPadV,
                                paddingHorizontal: dm.cellPadH,
                              },
                            ]}
                          >
                            <View style={styles.cellTop}>
                              <Text
                                style={[
                                  styles.cellIdx,
                                  { fontSize: dm.indexSize, color: row.right.isDone ? t.actionText : t.inkMuted },
                                ]}
                              >
                                {String(row.right.index).padStart(2, '0')}
                              </Text>
                              {row.right.totalSubtopics > 0 ? (
                                <Text
                                  style={[
                                    styles.cellMeta,
                                    {
                                      fontSize: dm.metaSize,
                                      color: row.right.doneSubtopics > 0 ? t.actionText : t.inkMuted,
                                    },
                                  ]}
                                >
                                  {row.right.doneSubtopics}/{row.right.totalSubtopics}
                                </Text>
                              ) : row.right.isDone ? (
                                <Check size={12} strokeWidth={2.8} color={t.actionText} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.cellTitle,
                                {
                                  fontSize: dm.titleSize,
                                  lineHeight: dm.titleLineHeight,
                                  color: row.right.isDone ? t.inkMuted : t.fg,
                                  textDecorationLine: row.right.isDone ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {row.right.topic.title}
                            </Text>
                          </Pressable>
                        ) : (
                          <View style={[styles.gridCell, { backgroundColor: t.bg }]} />
                        )}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        )
      ) : isNursing ? (
        <FullPaperSyllabusView
          semester={viewingSemester}
          linkedTopics={linkedTopics}
          isReadOnlyPreview={isReadOnlyPreview}
          onOpenUnitReader={(topic) => {
            if (isReadOnlyPreview) return;
            setActiveUnit(topic);
          }}
          onScheduleUnit={(topic) => {
            if (isReadOnlyPreview) return;
            openAddStudy({ initialSubject: null, initialTopicId: topic.id });
          }}
          onPlanSubject={(subjectShort) => {
            if (isReadOnlyPreview) return;
            openAddStudy({ initialSubject: subjectShort, initialTopicId: null });
          }}
        />
      ) : (
        <FullPageSyllabusView
          subjects={subjects}
          topics={linkedTopics}
          density={density}
          hideJumpBar
          externalScrollRef={scrollRef}
          onSectionLayout={(sub, y) => {
            sectionYRef.current[sub] = y;
          }}
          onOpenTopic={(tp) => setActiveUnit(tp)}
          onPlanTopic={(tp) => openAddStudy({ initialSubject: tp.subject, initialTopicId: tp.id })}
        />
      )}

      <UnitReaderModal
        visible={activeUnit !== null}
        topic={
          activeUnit
            ? linkedTopics.find((lt) => lt.id === activeUnit.id) ?? activeUnit
            : null
        }
        initialPlanMode={false}
        onEditTopic={(tp) => setEditUnit(tp)}
        onClose={() => setActiveUnit(null)}
      />
      <TopicEditorSheet
        visible={editUnit !== null}
        mode="EDIT"
        defaultSubject={editUnit?.subject ?? subjects[0] ?? 'General'}
        subjects={subjects}
        topic={editUnit}
        isDeltaInitial={false}
        onClose={() => setEditUnit(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 52,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segWrap: {
    flex: 1,
  },
  densityBtn: {
    minWidth: 44,
    height: 40,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  densityText: {
    fontFamily: FONTS.bold,
  },
  countStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 5,
    borderBottomWidth: GRID.ruleHair,
  },
  jumpBar: {
    borderBottomWidth: GRID.ruleHair,
    flexGrow: 0,
    flexShrink: 0,
  },
  jumpInner: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
  },
  jumpChip: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wholeScroll: {
    paddingBottom: 28,
  },
  subjectSheet: {
    borderTopWidth: GRID.ruleThick,
    borderBottomWidth: GRID.ruleHair,
  },
  subjectHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  subjectAccent: {
    width: 5,
    alignSelf: 'stretch',
  },
  miniTrack: {
    height: 2,
    width: '100%',
  },
  miniFill: {
    height: '100%',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  gridCell: {
    width: '50%',
  },
  cellTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  cellIdx: {
    fontFamily: FONTS.bold,
  },
  cellMeta: {
    fontFamily: FONTS.semibold,
  },
  cellTitle: {
    fontFamily: FONTS.semibold,
  },
});
