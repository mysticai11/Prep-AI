import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react-native';
import { MasteryDots } from '../../components/MasteryDots';
import { OmrBubble } from '../../components/OmrBubble';
import { StudioCard } from '../../components/StudioCard';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useCoreStore } from '../../stores/useCoreStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, TYPE } from '../../theme/tokens';

export default function SubjectsScreen() {
  const t = useTokens();
  const reduced = useReducedMotion();
  const today = useMemo(() => getLogicalStudyDate(), []);

  const activeProfileId = useCoreStore((s) => s.activeProfileId);
  const profiles = useCoreStore((s) => s.profiles);
  const sections = useCoreStore((s) => s.sections);
  const bindings = useCoreStore((s) => s.bindings);
  const canonicalTopics = useCoreStore((s) => s.canonicalTopics);
  const cycleTopicConfidence = useCoreStore((s) => s.cycleTopicConfidence);
  const setTopicStatus = useCoreStore((s) => s.setTopicStatus);
  const toggleSubtopic = useCoreStore((s) => s.toggleSubtopic);
  const toggleBindingFilter = useCoreStore((s) => s.toggleBindingFilter);

  const profile = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  const profileSections = useMemo(
    () => sections.filter((s) => s.profileId === profile.id),
    [sections, profile.id],
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);

  const activeSecId =
    selectedSectionId && profileSections.some((s) => s.id === selectedSectionId)
      ? selectedSectionId
      : profileSections[0]?.id ?? '';

  // Overall coverage across all active topics in the selected workspace
  const allActiveBindings = useMemo(
    () => bindings.filter((b) => b.profileId === profile.id && b.courseFilter !== 'SKIP'),
    [bindings, profile.id],
  );
  const totalTopicsCount = allActiveBindings.length;
  const totalDoneCount = allActiveBindings.filter((b) => {
    const c = canonicalTopics[b.canonicalTopicId];
    return c && (c.status === 'FIRST_PASS_DONE' || c.status === 'MASTERED');
  }).length;
  const overallPct = totalTopicsCount > 0 ? Math.round((totalDoneCount / totalTopicsCount) * 100) : 0;

  const secBindings = useMemo(
    () => bindings.filter((b) => b.profileId === profile.id && b.sectionId === activeSecId),
    [bindings, profile.id, activeSecId],
  );
  const activeBindings = useMemo(
    () => secBindings.filter((b) => b.courseFilter !== 'SKIP'),
    [secBindings],
  );
  const skippedBindings = useMemo(
    () => secBindings.filter((b) => b.courseFilter === 'SKIP'),
    [secBindings],
  );

  const activeSection = profileSections.find((s) => s.id === activeSecId);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.canvas }]} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <Text style={[styles.title, { color: t.text1 }]}>Subjects</Text>
          <Text style={[TYPE.taskSub, { color: t.text2 }]}>
            Tap any topic to expand sub-topics, course Keep/Skip notes & quizzes.
          </Text>
        </View>

        {/* Single Focal Mastery Header */}
        <StudioCard>
          <View style={styles.masteryHead}>
            <View>
              <Text style={[TYPE.sectionLabel, { color: t.studioAccent }]}>
                {profile.shortLabel} Coverage
              </Text>
              <View style={styles.masteryRow}>
                <Text style={[TYPE.heroTelemetry, { color: t.studioText }]}>
                  {overallPct}%
                </Text>
                <Text style={[styles.masterySlash, { color: t.studioSub }]}>
                  {totalDoneCount} / {totalTopicsCount} topics done
                </Text>
              </View>
            </View>
          </View>
          <View style={[styles.barBg, { backgroundColor: t.subtle }]}>
            <View style={[styles.barFill, { width: `${overallPct}%`, backgroundColor: t.accent }]} />
          </View>
        </StudioCard>

        {/* Smooth Unclipped Horizontal Subject Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {profileSections.map((sec) => {
            const active = sec.id === activeSecId;
            return (
              <Pressable
                key={sec.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setSelectedSectionId(sec.id);
                  setExpandedTopicId(null);
                }}
                style={[
                  styles.subjectTab,
                  active && { borderBottomWidth: 2, borderBottomColor: t.accent },
                ]}
              >
                <Text
                  style={{
                    color: active ? t.text1 : t.muted,
                    fontFamily: active ? FONTS.semibold : FONTS.medium,
                    fontSize: 14,
                  }}
                >
                  {sec.shortName}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {activeSection?.primaryResource ? (
          <Text style={[TYPE.taskSub, { color: t.muted }]}>
            Primary source: {activeSection.primaryResource}
          </Text>
        ) : null}

        {/* Borderless Expandable Hairline Accordion */}
        <View>
          {activeBindings.length === 0 ? (
            <Text style={[TYPE.taskSub, { color: t.text2, paddingVertical: 16 }]}>
              No active topics in this subject.
            </Text>
          ) : (
            activeBindings.map((b, idx) => {
              const topic = canonicalTopics[b.canonicalTopicId];
              if (!topic) return null;
              const isDone = topic.status === 'FIRST_PASS_DONE' || topic.status === 'MASTERED';
              const isExpanded = expandedTopicId === b.id;
              const completedSubs = topic.completedSubtopics ?? [];
              const pyqTag =
                b.pyqStats && b.pyqStats.totalQuestions > 0
                  ? `${b.pyqStats.totalQuestions} Qs · ${b.pyqStats.papersAppeared}/${b.pyqStats.totalPapers}`
                  : b.tier === 'T1'
                  ? 'Core Basics'
                  : b.tier === 'T2'
                  ? 'Exam Speed'
                  : 'Advanced';

              return (
                <Animated.View
                  key={b.id}
                  layout={reduced ? undefined : LinearTransition.springify()}
                  style={[
                    styles.topicRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
                  ]}
                >
                  <View style={styles.topicTop}>
                    <OmrBubble
                      checked={isDone}
                      onToggle={() =>
                        setTopicStatus(
                          topic.id,
                          isDone ? 'NOT_STARTED' : 'FIRST_PASS_DONE',
                          today,
                          b.sectionId,
                        )
                      }
                      accessibilityLabel={`Mark ${topic.title} complete`}
                    />
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => undefined);
                        setExpandedTopicId(isExpanded ? null : b.id);
                      }}
                      style={styles.flex1}
                    >
                      <Text
                        style={[
                          TYPE.taskTitle,
                          { color: isDone ? t.muted : t.text1 },
                          isDone && styles.strike,
                        ]}
                      >
                        {topic.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Text style={[styles.pyqTag, { color: t.muted }]}>{pyqTag}</Text>
                        {topic.subtopics.length > 0 ? (
                          <Text style={[styles.pyqTag, { color: t.muted }]}>
                            · {completedSubs.length}/{topic.subtopics.length} sub-topics
                          </Text>
                        ) : null}
                        {b.trend2026 ? (
                          <Text style={[styles.pyqTag, { color: t.accent }]}>· 2026 focus</Text>
                        ) : null}
                      </View>
                    </Pressable>
                    <MasteryDots
                      confidence={topic.confidence}
                      onPress={() => cycleTopicConfidence(topic.id)}
                    />
                  </View>

                  {isExpanded ? (
                    <View style={styles.accordionBody}>
                      {topic.subtopics.length > 0 ? (
                        <View style={styles.subList}>
                          {topic.subtopics.map((sub) => {
                            const subDone = completedSubs.includes(sub);
                            return (
                              <Pressable
                                key={sub}
                                onPress={() =>
                                  toggleSubtopic(topic.id, sub, today, b.sectionId)
                                }
                                style={styles.subRow}
                              >
                                <OmrBubble
                                  checked={subDone}
                                  onToggle={() =>
                                    toggleSubtopic(topic.id, sub, today, b.sectionId)
                                  }
                                  accessibilityLabel={`Mark ${sub} complete`}
                                />
                                <Text
                                  style={[
                                    styles.subText,
                                    { color: subDone ? t.muted : t.text2 },
                                    subDone && styles.strike,
                                  ]}
                                >
                                  {sub}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}

                      <View style={styles.accordionFooter}>
                        {b.resources[0] ? (
                          <Pressable
                            onPress={() => Linking.openURL(b.resources[0].url).catch(() => undefined)}
                            style={styles.linkRow}
                          >
                            <ExternalLink color={t.accent} size={13} strokeWidth={1.6} />
                            <Text style={[styles.linkText, { color: t.accent }]}>
                              {b.resources[0].title}
                            </Text>
                          </Pressable>
                        ) : (
                          <View />
                        )}
                        <Pressable
                          onPress={() => toggleBindingFilter(b.id, 'SKIP')}
                          hitSlop={8}
                        >
                          <Text style={[styles.skipText, { color: t.muted }]}>
                            Skip for {profile.shortLabel}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </Animated.View>
              );
            })
          )}
        </View>

        {/* Muted Collapsible Skipped Topics Footer */}
        {skippedBindings.length > 0 ? (
          <View style={[styles.skippedFooter, { borderTopColor: t.hairline }]}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setShowSkipped((v) => !v);
              }}
              style={styles.skippedHeader}
            >
              <Text style={[TYPE.sectionLabel, { color: t.muted }]}>
                Skipped for {profile.shortLabel} ({skippedBindings.length})
              </Text>
              {showSkipped ? (
                <ChevronDown color={t.muted} size={16} strokeWidth={1.6} />
              ) : (
                <ChevronRight color={t.muted} size={16} strokeWidth={1.6} />
              )}
            </Pressable>
            {showSkipped ? (
              <View>
                {skippedBindings.map((b, idx) => {
                  const topic = canonicalTopics[b.canonicalTopicId];
                  if (!topic) return null;
                  return (
                    <View
                      key={b.id}
                      style={[
                        styles.skippedRow,
                        idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
                      ]}
                    >
                      <Text style={[TYPE.taskSub, { color: t.muted, flex: 1 }]}>
                        {topic.title}
                      </Text>
                      <Pressable
                        onPress={() => toggleBindingFilter(b.id, 'KEEP')}
                        hitSlop={8}
                      >
                        <Text style={[styles.linkText, { color: t.accent }]}>Turn on</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32, gap: 18 },
  head: { gap: 4 },
  title: { fontFamily: FONTS.semibold, fontSize: 24 },
  masteryHead: { marginBottom: 14 },
  masteryRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 },
  masterySlash: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 13 },
  barBg: { height: 5, borderRadius: 2.5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2.5 },
  tabRow: {
    gap: 20,
    paddingRight: 28,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.16)',
  },
  subjectTab: { paddingBottom: 10 },
  topicRow: { paddingVertical: 14 },
  topicTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 },
  pyqTag: { fontFamily: FONTS.mono, fontVariant: ['tabular-nums'], fontSize: 11 },
  strike: { textDecorationLine: 'line-through' },
  accordionBody: { marginTop: 10, marginLeft: 38, gap: 10 },
  subList: { gap: 4 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  subText: { fontFamily: FONTS.regular, fontSize: 13, flex: 1, lineHeight: 18 },
  accordionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  linkText: { fontFamily: FONTS.medium, fontSize: 12 },
  skipText: { fontFamily: FONTS.medium, fontSize: 12 },
  skippedFooter: {
    marginTop: 8,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  skippedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  skippedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    gap: 12,
  },
});
