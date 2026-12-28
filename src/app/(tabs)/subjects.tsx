import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type QuadExamId,
} from '../../core/onboarding/onboardingGuard';
import { isHisLectureSubject } from '../../core/planner/personalPlanner';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const TRI_META_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));

const HIS_FILTERS: Array<{ id: 'ALL' | QuadExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Constable' },
];

const HIS_SUBJECT_ORDER = [
  'Quant & Maths',
  'Reasoning',
  'English',
  'GA & J&K UT',
  'Computers',
] as const;

export default function SyllabusScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const togglePersonalCardDone = useExamStore((s) => s.togglePersonalCardDone);
  const toggleTopicInHisBatch = useExamStore((s) => s.toggleTopicInHisBatch);
  const openTopicEditor = useModalHostStore((s) => s.openTopicEditor);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [examFilter, setExamFilter] = useState<'ALL' | QuadExamId>('ALL');
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});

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
  const isHer = Boolean(
    profile && (profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile)),
  );
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;
  const tickTone: 'action' | 'now' = isHer ? 'now' : 'action';

  const batchSet = useMemo(
    () => new Set(profile?.activeBatchTopicIds ?? []),
    [profile?.activeBatchTopicIds],
  );

  const linkedTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => linked.has(ct.id) && ct.skipped === 0);
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const filteredTopics = useMemo(() => {
    if (isHer || examFilter === 'ALL') return linkedTopics;
    return linkedTopics.filter((ct) => {
      const meta = TRI_META_BY_ID.get(ct.id);
      if (!meta) return true;
      return meta.exams.includes(examFilter);
    });
  }, [linkedTopics, isHer, examFilter]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, typeof filteredTopics>();
    for (const ct of filteredTopics) {
      const list = map.get(ct.subject) ?? [];
      list.push(ct);
      map.set(ct.subject, list);
    }
    const keys = Array.from(map.keys());
    if (!isHer) {
      keys.sort((a, b) => {
        const ia = HIS_SUBJECT_ORDER.indexOf(a as (typeof HIS_SUBJECT_ORDER)[number]);
        const ib = HIS_SUBJECT_ORDER.indexOf(b as (typeof HIS_SUBJECT_ORDER)[number]);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    } else {
      keys.sort((a, b) => a.localeCompare(b));
    }
    return keys.map((subject) => ({
      subject,
      items: (map.get(subject) ?? []).slice().sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100)),
    }));
  }, [filteredTopics, isHer]);

  const doneCount = filteredTopics.filter((ct) => ct.mastery_status === 'SOLID').length;
  const totalCount = filteredTopics.length;
  const pct = totalCount > 0 ? Math.min(100, (doneCount / totalCount) * 100) : 0;

  const handleToggleTopic = (topicId: string, title: string, subject: string, isDone: boolean, mins: number) => {
    const res = togglePersonalCardDone({
      card: {
        id: `syl_${topicId}`,
        kind: isHer ? 'SEMESTER_TOPIC' : 'SELF_STUDY',
        dateIso: todayIso,
        subject,
        title,
        mins,
        topicId,
        isDone,
      },
      todayIso,
    });
    if (res.becameDone) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const nextNonce = Date.now();
      setSlashKeys((prev) => ({ ...prev, [topicId]: nextNonce }));
      triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <View style={[styles.header, { borderBottomColor: t.fg }]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.kicker, { color: t.inkMuted }]}>
            {isHer ? `B.SC. NURSING · SEM ${profile?.nursingSemester ?? 3}` : '4-EXAM SYLLABUS'}
          </Text>
          <View style={styles.titleRow}>
            <Text style={[styles.pageTitle, { color: t.fg }]}>SYLLABUS</Text>
            <Text style={[styles.counter, { color: accentText }]}>
              {doneCount} / {totalCount}
            </Text>
          </View>
        </View>
        {isHer ? (
          <Pressable
            onPress={() => openTopicEditor({})}
            accessibilityRole="button"
            accessibilityLabel="Add topic"
            style={[styles.addBtn, { backgroundColor: accentFill }]}
          >
            <Plus size={16} color={t.onFill} strokeWidth={2.5} />
            <Text style={[styles.addBtnText, { color: t.onFill }]}>ADD TOPIC</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Single compact progress strip */}
      <View style={[styles.progressTrack, { backgroundColor: t.hairline }]}>
        <View
          style={[styles.progressFill, { backgroundColor: accentFill, width: `${pct}%` }]}
        />
      </View>
      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        {!isHer ? (
          <View style={styles.filterRow}>
            {HIS_FILTERS.map((f) => {
              const active = examFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setExamFilter(f.id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter by ${f.label}`}
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.filterPill,
                    {
                      borderColor: active ? accentFill : t.controlOutline,
                      backgroundColor: active ? accentFill : t.bg,
                    },
                  ]}
                >
                  <Text style={[styles.filterText, { color: active ? t.onFill : t.fg }]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {groupedSections.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>No topics yet</Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              {isHer
                ? 'Tap Add Topic above to add your semester syllabus topics.'
                : 'Try switching the exam filter back to All.'}
            </Text>
          </View>
        ) : (
          groupedSections.map((section) => {
            const secDone = section.items.filter((x) => x.mastery_status === 'SOLID').length;
            const isSelfStudy = !isHer && !isHisLectureSubject(section.subject);
            return (
              <View key={section.subject} style={styles.section}>
                <View style={[styles.sectionHead, { borderBottomColor: t.fg }]}>
                  <Text style={[styles.sectionTitle, { color: t.fg }]}>
                    {section.subject.toUpperCase()}
                  </Text>
                  <Text style={[styles.sectionCount, { color: t.inkMuted }]}>
                    {secDone} / {section.items.length}
                  </Text>
                </View>

                {section.items.map((ct) => {
                  const isDone = ct.mastery_status === 'SOLID';
                  const meta = TRI_META_BY_ID.get(ct.id);
                  const mins =
                    meta?.recommendedMins ?? Math.max(20, Math.round(ct.est_hours * 60));
                  const inBatch = batchSet.has(ct.id);

                  return (
                    <View
                      key={ct.id}
                      style={[
                        styles.topicRow,
                        {
                          borderBottomColor: t.hairline,
                          backgroundColor: isDone ? t.plane : t.bg,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          if (isHer) {
                            openTopicEditor({
                              topicId: ct.id,
                              initialTitle: ct.title,
                              initialSubject: ct.subject,
                              initialMins: mins,
                            });
                          }
                        }}
                        disabled={!isHer}
                        accessibilityRole={isHer ? 'button' : 'text'}
                        accessibilityLabel={isHer ? `Edit ${ct.title}` : ct.title}
                        style={styles.topicBody}
                      >
                        <Text
                          style={[
                            styles.topicTitle,
                            {
                              color: isDone ? t.inkMuted : t.fg,
                              textDecorationLine: isDone ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {ct.title}
                        </Text>
                        <View style={styles.metaRow}>
                          <Text style={[styles.metaMins, { color: t.inkMuted }]}>
                            {mins}m
                          </Text>
                          {isSelfStudy && !isDone ? (
                            <Pressable
                              onPress={() => {
                                void Haptics.selectionAsync();
                                toggleTopicInHisBatch(ct.id);
                              }}
                              accessibilityRole="button"
                              accessibilityLabel={
                                inBatch
                                  ? `Remove ${ct.title} from batch`
                                  : `Add ${ct.title} to batch`
                              }
                              style={[
                                styles.batchChip,
                                {
                                  borderColor: inBatch ? accentFill : t.controlOutline,
                                  backgroundColor: inBatch ? accentFill : 'transparent',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.batchChipText,
                                  { color: inBatch ? t.onFill : t.fg },
                                ]}
                              >
                                {inBatch ? 'IN BATCH' : '+ BATCH'}
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </Pressable>

                      <MangaHandTick
                        checked={isDone}
                        tone={tickTone}
                        accessibilityLabel={
                          isDone ? `Unmark ${ct.title}` : `Mark ${ct.title} done`
                        }
                        onPress={() =>
                          handleToggleTopic(ct.id, ct.title, ct.subject, isDone, mins)
                        }
                      />
                      <LocalInkSlash
                        triggerKey={slashKeys[ct.id] ?? 0}
                        surface={t.isDark ? 'dark' : 'light'}
                      />
                    </View>
                  );
                })}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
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
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: GRID.ruleThick,
    gap: 10,
  },
  headerLeft: { flex: 1, gap: 2 },
  kicker: { ...TYPE.label, fontSize: 11, letterSpacing: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  pageTitle: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 34, letterSpacing: 0.6 },
  counter: { fontFamily: FONTS.bold, fontSize: 14 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
  },
  addBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  progressTrack: { height: 4, width: '100%' },
  progressFill: { height: 4 },
  content: { padding: 16, paddingBottom: 32, gap: 18 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.semibold, fontSize: 12 },
  section: { gap: 0 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingBottom: 6,
    borderBottomWidth: GRID.ruleThick,
  },
  sectionTitle: { fontFamily: FONTS.condensed, fontSize: 18, letterSpacing: 0.5 },
  sectionCount: { fontFamily: FONTS.bold, fontSize: 12 },
  topicRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingVertical: 10,
    paddingRight: 4,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  topicBody: { flex: 1, gap: 4 },
  topicTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  metaMins: { fontFamily: FONTS.regular, fontSize: 12 },
  batchChip: {
    minHeight: 28,
    paddingHorizontal: 8,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchChipText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  emptyCard: { borderWidth: GRID.ruleHair, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  emptySub: { ...TYPE.meta },
});
