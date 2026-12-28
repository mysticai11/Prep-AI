import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { CalendarPlus, Check } from 'lucide-react-native';
import { MangaHandTick } from '../manga/MangaHandTick';
import { getSheetDensityMetrics, type SheetDensity } from '../../core/syllabusSheet';
import { computeTopicProgress, parseStringList } from '../../core/trustAudit';
import {
  EMPTY_SUBTOPICS,
  useLearningStore,
} from '../../stores/useLearningStore';
import { useExamStore } from '../../stores/useExamStore';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Clean, uncollapsed printed-paper Full Page Syllabus view:
 * - Fixed-height horizontal Subject Jump Chips at the top
 * - Every subject -> every topic -> ALL subtopics laid out openly (nothing minimized/hidden)
 * - Clean manga tick boxes you can check in whatever order your lecture teaches
 */
export function FullPageSyllabusView({
  subjects,
  topics,
  density = 'NORMAL',
  hideJumpBar = false,
  externalScrollRef,
  onSectionLayout,
  onOpenTopic,
  onPlanTopic,
}: {
  subjects: readonly string[];
  topics: readonly DbCanonicalTopicRow[];
  density?: SheetDensity;
  hideJumpBar?: boolean;
  externalScrollRef?: React.RefObject<ComponentRef<typeof ScrollView> | null>;
  onSectionLayout?: (subject: string, y: number) => void;
  onOpenTopic: (topic: DbCanonicalTopicRow) => void;
  onPlanTopic: (topic: DbCanonicalTopicRow) => void;
}) {
  const t = useTokens();
  const dm = getSheetDensityMetrics(density);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const learnSubtopics = useLearningStore((s) => s.subtopics ?? EMPTY_SUBTOPICS);
  const toggleLearnSubDone = useLearningStore((s) => s.toggleSubtopicComplete);

  const internalScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollRef = externalScrollRef ?? internalScrollRef;
  const sectionYRef = useRef<Record<string, number>>({});
  const [activeJump, setActiveJump] = useState<string>(subjects[0] ?? '');

  const grouped = useMemo(() => {
    const active = topics.filter((tp) => tp.skipped !== 1);
    const out = subjects
      .map((sub) => {
        const rows = active
          .filter((tp) => tp.subject === sub)
          .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
        const done = rows.filter((tp) => computeTopicProgress(tp).isStrictlyDone).length;
        return { subject: sub, rows, done };
      })
      .filter((g) => g.rows.length > 0);
    return out;
  }, [subjects, topics]);

  const jumpToSubject = (sub: string) => {
    setActiveJump(sub);
    Haptics.selectionAsync().catch(() => undefined);
    const y = sectionYRef.current[sub];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 6), animated: true });
    }
  };

  if (grouped.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={[TYPE.title, { color: t.fg }]}>No topics yet</Text>
        <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center', marginTop: 4 }]}>
          Import a syllabus file or add subjects to see your full page.
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {/* Fixed-height quick-jump subject bar */}
      {!hideJumpBar ? (
        <View style={[styles.jumpBar, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpInner}
          >
            {grouped.map((g) => {
              const active = activeJump === g.subject;
              return (
                <Pressable
                  key={g.subject}
                  onPress={() => jumpToSubject(g.subject)}
                  accessibilityRole="button"
                  accessibilityLabel={`Jump to ${g.subject}`}
                  style={[
                    styles.jumpChip,
                    {
                      borderColor: active ? t.actionFill : t.controlOutline,
                      backgroundColor: active ? t.actionFill : t.bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.label,
                      { fontSize: 11, color: active ? t.onFill : t.fg },
                    ]}
                  >
                    {g.subject} ({g.done}/{g.rows.length})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Single continuous uncollapsed printed-paper syllabus sheet */}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sheetScroll}
      >
        {grouped.map((g) => (
          <View
            key={g.subject}
            onLayout={(e) => {
              sectionYRef.current[g.subject] = e.nativeEvent.layout.y;
              onSectionLayout?.(g.subject, e.nativeEvent.layout.y);
            }}
            style={[styles.subjectSection, { marginTop: dm.subjectGap }]}
          >
            {/* Subject Header */}
            <View
              style={[
                styles.subjectHeader,
                {
                  borderTopColor: t.fg,
                  borderBottomColor: t.hairline,
                  backgroundColor: t.plane,
                  paddingVertical: dm.subjectPadV,
                },
              ]}
            >
              <View
                style={[
                  styles.subjectBar,
                  { backgroundColor: t.actionFill, marginVertical: -dm.subjectPadV },
                ]}
              />
              <Text
                style={[
                  TYPE.screenTitle,
                  styles.subjectTitle,
                  {
                    color: t.fg,
                    fontSize: dm.subjectTitleSize,
                    lineHeight: dm.subjectTitleLineHeight,
                  },
                ]}
              >
                {g.subject}
              </Text>
              <Text style={[TYPE.label, { color: t.actionText }]}>
                {g.done}/{g.rows.length} DONE
              </Text>
            </View>

            {/* Every topic + ALL its subtopics laid out openly */}
            {g.rows.map((tp, tIdx) => {
              const prog = computeTopicProgress(tp);
              const canonicalSubs = parseStringList(tp.subtopics_json);
              const doneSet = new Set(parseStringList(tp.subtopics_done_json));
              const breakdownSubs = learnSubtopics
                .filter(
                  (ls) =>
                    ls.workspace_id === activeWorkspaceId &&
                    ls.syllabus_point_id === tp.id,
                )
                .sort((a, b) => a.order_index - b.order_index);

              const hasCanonical = canonicalSubs.length > 0;
              const hasBreakdown = breakdownSubs.length > 0;

              return (
                <View
                  key={tp.id}
                  style={[
                    styles.topicBlock,
                    {
                      borderBottomColor: t.hairline,
                      paddingVertical: density === 'COMPACT' ? 8 : 12,
                    },
                  ]}
                >
                  <View style={styles.topicHead}>
                    <Text style={[TYPE.label, { color: t.inkMuted, width: 24, fontSize: dm.indexSize }]}>
                      {String(tIdx + 1).padStart(2, '0')}
                    </Text>
                    <Pressable
                      onPress={() => onOpenTopic(tp)}
                      accessibilityRole="button"
                      style={styles.topicTitleWrap}
                    >
                      <Text
                        style={[
                          TYPE.title,
                          {
                            fontSize: density === 'COMPACT' ? 15 : 18,
                            lineHeight: density === 'COMPACT' ? 19 : 23,
                            color: prog.isStrictlyDone ? t.inkMuted : t.fg,
                            textDecorationLine: prog.isStrictlyDone ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {tp.title}
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 1, fontSize: dm.metaSize }]}>
                        {hasBreakdown
                          ? `${breakdownSubs.filter((b) => b.completion_pct >= 100).length}/${breakdownSubs.length} concepts`
                          : hasCanonical
                            ? `${prog.doneSubtopics}/${prog.totalSubtopics} concepts`
                            : tp.est_hours > 0
                              ? `${tp.est_hours}h est`
                              : 'Single topic'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => onPlanTopic(tp)}
                      accessibilityRole="button"
                      accessibilityLabel={`Plan ${tp.title}`}
                      style={styles.planHit}
                    >
                      <CalendarPlus size={18} strokeWidth={1.9} color={t.actionText} />
                    </Pressable>
                    {!hasCanonical && !hasBreakdown ? (
                      <MangaHandTick
                        checked={prog.isStrictlyDone}
                        size={26}
                        accessibilityLabel={`Mark ${tp.title} done`}
                        onPress={() => cycleTopicMastery(tp.id)}
                      />
                    ) : null}
                  </View>

                  {/* Uncollapsed open subtopics list */}
                  {hasBreakdown ? (
                    <View style={[styles.subList, { borderLeftColor: t.hairline }]}>
                      {breakdownSubs.map((bs) => {
                        const checked = bs.completion_pct >= 100;
                        return (
                          <Pressable
                            key={bs.id}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => undefined);
                              toggleLearnSubDone(bs.id);
                            }}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={[styles.subItem, { paddingVertical: dm.subPadV, minHeight: density === 'COMPACT' ? 28 : 36 }]}
                          >
                            <View
                              style={[
                                styles.checkSq,
                                {
                                  borderColor: checked ? t.actionFill : t.controlOutline,
                                  backgroundColor: checked ? t.actionFill : 'transparent',
                                },
                              ]}
                            >
                              {checked ? (
                                <Check size={11} strokeWidth={2.8} color={t.onFill} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.subLabel,
                                {
                                  fontSize: dm.subLabelSize,
                                  lineHeight: dm.subLabelLineHeight,
                                  color: checked ? t.inkMuted : t.fg,
                                  textDecorationLine: checked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {bs.title}
                              {bs.source_type === 'GENERATED' ? ' (Suggested)' : ''}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : hasCanonical ? (
                    <View style={[styles.subList, { borderLeftColor: t.hairline }]}>
                      {canonicalSubs.map((st, sIdx) => {
                        const checked = doneSet.has(st);
                        return (
                          <Pressable
                            key={`${tp.id}_${sIdx}`}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => undefined);
                              toggleTopicSubtopicDone(tp.id, st);
                            }}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={[styles.subItem, { paddingVertical: dm.subPadV, minHeight: density === 'COMPACT' ? 28 : 36 }]}
                          >
                            <View
                              style={[
                                styles.checkSq,
                                {
                                  borderColor: checked ? t.actionFill : t.controlOutline,
                                  backgroundColor: checked ? t.actionFill : 'transparent',
                                },
                              ]}
                            >
                              {checked ? (
                                <Check size={11} strokeWidth={2.8} color={t.onFill} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.subLabel,
                                {
                                  fontSize: dm.subLabelSize,
                                  lineHeight: dm.subLabelLineHeight,
                                  color: checked ? t.inkMuted : t.fg,
                                  textDecorationLine: checked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {st}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  emptyWrap: {
    flex: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpBar: {
    borderBottomWidth: GRID.ruleHair,
    flexGrow: 0,
    flexShrink: 0,
  },
  jumpInner: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    gap: 8,
  },
  jumpChip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
    justifyContent: 'center',
  },
  sheetScroll: {
    paddingBottom: 40,
  },
  subjectSection: {
    marginTop: 8,
  },
  subjectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleThick,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  subjectBar: {
    width: 6,
    alignSelf: 'stretch',
    marginVertical: -12,
  },
  subjectTitle: {
    flex: 1,
    fontSize: 22,
    lineHeight: 26,
  },
  topicBlock: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  topicHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topicTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  planHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subList: {
    marginTop: 8,
    marginLeft: 12,
    paddingLeft: 14,
    borderLeftWidth: GRID.ruleThick,
    gap: 2,
  },
  subItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  checkSq: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subLabel: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 20,
  },
});
