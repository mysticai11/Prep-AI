import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronRight, Search, X } from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import {
  TopicDetailSheet,
  type TopicDetailData,
} from '../../components/personal/TopicDetailSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type TriExamId,
} from '../../core/onboarding/onboardingGuard';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import {
  getIncTopicsForCleanChapter,
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../../seeds/nursing/sem3CleanChapters';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const HIS_FILTERS: Array<{ id: 'ALL' | 'REMAINING' | 'LEARNED' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'REMAINING', label: 'Remaining' },
  { id: 'LEARNED', label: 'Done' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Constable' },
];

const HER_FILTERS: Array<{ id: 'ALL' | '75M' | 'INTERNAL' | 'REMAINING'; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: '75M', label: '75M Univ' },
  { id: 'INTERNAL', label: 'Internal' },
  { id: 'REMAINING', label: 'Remaining' },
];

const HIS_SUBJECT_ORDER = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Reasoning',
  'Quant & Maths',
] as const;

const EXAM_BADGE_MAP: Record<TriExamId, string> = {
  jkbank_ba: 'BA',
  jkssb_ja: 'JA',
  jkpsi: 'SI',
  jkp_constable: 'Constable',
};

const EMPTY_SUBS: string[] = [];

interface SyllabusRowItem extends TopicDetailData {
  pills: string[];
  isFirstInSection: boolean;
  isLastInSection: boolean;
}

interface SyllabusSection {
  key: string;
  title: string;
  done: number;
  total: number;
  stakePill?: string;
  data: SyllabusRowItem[];
}

export default function SyllabusScreen() {
  const t = useTokens();
  const { todayIso } = useLiveCalendarDate();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);
  const addCardToDay = useWeeklyStore((s) => s.addCardToDay);

  const [hisFilter, setHisFilter] = useState<'ALL' | 'REMAINING' | 'LEARNED' | TriExamId>('ALL');
  const [herFilter, setHerFilter] = useState<'ALL' | '75M' | 'INTERNAL' | 'REMAINING'>('ALL');
  const [query, setQuery] = useState('');
  const [detailTopicId, setDetailTopicId] = useState<string | null>(null);
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});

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

  const { doneById, subsDoneById } = useMemo(() => {
    const doneMap = new Map<string, boolean>();
    const subsMap = new Map<string, string[]>();
    for (const ct of canonicalTopics) {
      doneMap.set(ct.id, ct.mastery_status === 'SOLID');
      try {
        const parsed = ct.subtopics_done_json ? JSON.parse(ct.subtopics_done_json) : [];
        if (Array.isArray(parsed)) subsMap.set(ct.id, parsed);
      } catch {
        subsMap.set(ct.id, []);
      }
    }
    return { doneById: doneMap, subsDoneById: subsMap };
  }, [canonicalTopics]);

  const { sections, totalDone, totalCount } = useMemo((): {
    sections: SyllabusSection[];
    totalDone: number;
    totalCount: number;
  } => {
    const q = query.trim().toLowerCase();

    if (isHer) {
      const built: SyllabusSection[] = SEM3_EXAM_STAKES.map((stake) => {
        if (herFilter === '75M' && stake.stakePill !== '75M Univ') return null;
        if (herFilter === 'INTERNAL' && stake.stakePill !== 'Sem 3 Internal') return null;
        const chs = SEM3_CLEAN_CHAPTERS.filter((c) => {
          if (c.subjectShort !== stake.shortName) return false;
          if (herFilter === 'REMAINING' && doneById.get(c.id)) return false;
          if (!q) return true;
          return (
            c.title.toLowerCase().includes(q) ||
            c.unitLabel.toLowerCase().includes(q) ||
            stake.subjectName.toLowerCase().includes(q)
          );
        });
        if (chs.length === 0) return null;
        const rows: SyllabusRowItem[] = chs.map((ch, idx) => ({
          id: ch.id,
          subject: ch.subjectShort,
          title: ch.title,
          subtitle: `${stake.subjectName} · ${ch.unitLabel}`,
          isLearned: Boolean(doneById.get(ch.id)),
          pills: [],
          badges: [stake.stakePill, stake.courseCode],
          stakeDetail: stake.stakeDetail,
          unitRef: ch.unitLabel,
          subtopics: [...getIncTopicsForCleanChapter(ch)],
          defaultMins: ch.defaultMins,
          isFirstInSection: idx === 0,
          isLastInSection: idx === chs.length - 1,
        }));
        const done = rows.filter((r) => r.isLearned).length;
        return {
          key: stake.shortName,
          title: stake.subjectName,
          done,
          total: rows.length,
          stakePill: stake.stakePill,
          data: rows,
        };
      }).filter((sec): sec is NonNullable<typeof sec> => Boolean(sec));
      return {
        sections: built,
        totalDone: SEM3_CLEAN_CHAPTERS.filter((c) => doneById.get(c.id)).length,
        totalCount: SEM3_CLEAN_CHAPTERS.length,
      };
    }

    // His Mode: ALL 100 curated topics counted uniformly (English = 14, Total = 100)
    const built: SyllabusSection[] = HIS_SUBJECT_ORDER.map((sub) => {
      const filtered = TRI_EXAM_TOPICS.filter((tp) => {
        if (tp.subject !== sub) return false;
        if (hisFilter === 'REMAINING' && doneById.get(tp.id)) return false;
        if (hisFilter === 'LEARNED' && !doneById.get(tp.id)) return false;
        if (
          hisFilter !== 'ALL' &&
          hisFilter !== 'REMAINING' &&
          hisFilter !== 'LEARNED' &&
          !tp.exams.includes(hisFilter)
        ) {
          return false;
        }
        if (!q) return true;
        return (
          tp.title.toLowerCase().includes(q) ||
          tp.moduleLabel.toLowerCase().includes(q) ||
          sub.toLowerCase().includes(q)
        );
      });
      const rows: SyllabusRowItem[] = filtered.map((tp, idx) => {
        const isBankOnly = tp.exams.length === 1 && tp.exams[0] === 'jkbank_ba';
        const is2026 =
          tp.beyondSyllabusNote.includes('[2026]') || tp.beyondSyllabusNote.includes('2026');
        const pills: string[] = [];
        if (isBankOnly) pills.push('Bank only');
        if (is2026) pills.push('2026');
        return {
          id: tp.id,
          subject: tp.subject,
          title: tp.title,
          subtitle: `${tp.subject} · ${tp.moduleLabel}`,
          isLearned: Boolean(doneById.get(tp.id)),
          pills,
          badges: tp.exams.map((e) => EXAM_BADGE_MAP[e]),
          keyFacts: tp.beyondSyllabusNote,
          subtopics: tp.subtopics,
          defaultMins: 45,
          isFirstInSection: idx === 0,
          isLastInSection: idx === filtered.length - 1,
        };
      });
      const done = rows.filter((r) => r.isLearned).length;
      return {
        key: sub,
        title: sub,
        done,
        total: rows.length,
        data: rows,
      };
    }).filter((sec) => sec.data.length > 0);

    return {
      sections: built,
      totalDone: TRI_EXAM_TOPICS.filter((tp) => doneById.get(tp.id)).length,
      totalCount: TRI_EXAM_TOPICS.length,
    };
  }, [isHer, hisFilter, herFilter, query, doneById]);

  const activeDetailTopic: TopicDetailData | null = useMemo(() => {
    if (!detailTopicId) return null;
    for (const sec of sections) {
      const found = sec.data.find((d) => d.id === detailTopicId);
      if (found) return found;
    }
    return null;
  }, [detailTopicId, sections]);

  const handleToggle = (id: string, currentlyLearned: boolean) => {
    toggleTopicLearned(id);
    if (!currentlyLearned) {
      triggerHaptic('success');
      setSlashKeys((prev) => ({ ...prev, [id]: Date.now() }));
    } else {
      triggerHaptic('selection');
    }
  };

  const handleAddToDate = (topic: TopicDetailData, dateIso: string) => {
    addCardToDay(dateIso, {
      subject: topic.subject,
      title: topic.title,
      mins: topic.defaultMins ?? 45,
      note: isHer ? undefined : topic.keyFacts,
      topicId: topic.id,
    });
    triggerHaptic('success');
    showToastWithUndo(
      dateIso === todayIso ? `Added to Today: ${topic.title}` : `Scheduled: ${topic.title}`,
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bgPaper }]}>
      {/* Sticky Top Header */}
      <View
        style={[styles.header, { borderBottomColor: t.borderHairline, backgroundColor: t.bgPaper }]}
      >
        <View style={styles.headerTop}>
          <Text style={[styles.pageTitle, { color: t.inkPrimary }]}>Syllabus</Text>
          <Text style={[styles.totalCounter, { color: t.inkSecondary }]}>
            {totalDone} / {totalCount} done
          </Text>
        </View>
        <Text style={[styles.helperLine, { color: t.inkSecondary }]}>
          Tap circle to mark done · Tap name for key points or to plan
        </Text>

        {/* Compact Search */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
          ]}
        >
          <Search size={15} color={t.inkSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={isHer ? 'Search chapter or unit' : 'Search topic or module'}
            placeholderTextColor={t.inkSecondary}
            returnKeyType="search"
            style={[styles.searchInput, { color: t.inkPrimary }]}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} accessibilityRole="button">
              <X size={15} color={t.inkSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {isHer
            ? HER_FILTERS.map((f) => {
                const sel = herFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      triggerHaptic('selection');
                      setHerFilter(f.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sel }}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: sel ? accentFill : t.bgSurface,
                        borderColor: sel ? accentFill : t.borderHairline,
                      },
                    ]}
                  >
                    <Text style={[styles.filterText, { color: sel ? t.onFill : t.inkPrimary }]}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })
            : HIS_FILTERS.map((f) => {
                const sel = hisFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      triggerHaptic('selection');
                      setHisFilter(f.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: sel }}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: sel ? accentFill : t.bgSurface,
                        borderColor: sel ? accentFill : t.borderHairline,
                      },
                    ]}
                  >
                    <Text style={[styles.filterText, { color: sel ? t.onFill : t.inkPrimary }]}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
        </ScrollView>
      </View>

      {/* Single-Page Continuous Paper SectionList — zero collapsed boxes */}
      <SectionList<SyllabusRowItem, SyllabusSection>
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        initialNumToRender={25}
        windowSize={7}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: t.bgSurface, borderColor: t.borderHairline },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: t.inkPrimary }]}>No topics match</Text>
            <Text style={[styles.emptySub, { color: t.inkSecondary }]}>
              Try clearing your search or switching the filter above.
            </Text>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <View style={styles.secLeft}>
              <Text style={[styles.secTitle, { color: t.inkPrimary }]}>{section.title}</Text>
              {section.stakePill ? (
                <View style={[styles.stakePill, { backgroundColor: t.accentSoft }]}>
                  <Text style={[styles.stakeText, { color: accentText }]}>
                    {section.stakePill}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.secCounter, { color: t.inkSecondary }]}>
              {section.done} / {section.total}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View
            style={[
              styles.rowWrap,
              {
                backgroundColor: item.isLearned ? t.successSoft : t.bgSurface,
                borderColor: t.borderHairline,
                borderTopLeftRadius: item.isFirstInSection ? RADIUS.card : 0,
                borderTopRightRadius: item.isFirstInSection ? RADIUS.card : 0,
                borderBottomLeftRadius: item.isLastInSection ? RADIUS.card : 0,
                borderBottomRightRadius: item.isLastInSection ? RADIUS.card : 0,
                borderTopWidth: item.isFirstInSection ? 1 : 0,
                borderBottomWidth: 1,
                borderLeftWidth: 1,
                borderRightWidth: 1,
              },
            ]}
          >
            <Pressable
              onPress={() => handleToggle(item.id, item.isLearned)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.isLearned }}
              accessibilityLabel={`Toggle ${item.title}`}
              style={[
                styles.checkbox,
                {
                  borderColor: item.isLearned ? t.success : t.controlOutline,
                  backgroundColor: item.isLearned ? t.success : 'transparent',
                },
              ]}
            >
              {item.isLearned ? (
                <Check size={13} color={t.onSuccess} strokeWidth={2.8} />
              ) : null}
            </Pressable>

            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setDetailTopicId(item.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open details for ${item.title}`}
              style={styles.rowBody}
            >
              <Text
                style={[
                  styles.rowTitle,
                  {
                    color: item.isLearned ? t.inkSecondary : t.inkPrimary,
                    textDecorationLine: item.isLearned ? 'line-through' : 'none',
                  },
                ]}
              >
                {item.title}
              </Text>
            </Pressable>

            {item.pills.length > 0 ? (
              <View style={styles.pillsCol}>
                {item.pills.map((p) => (
                  <View key={p} style={[styles.tagPill, { backgroundColor: t.bgSubtle }]}>
                    <Text style={[styles.tagText, { color: t.inkSecondary }]}>{p}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <ChevronRight size={15} color={t.inkSecondary} strokeWidth={1.6} />
            <LocalInkSlash
              triggerKey={slashKeys[item.id] ?? 0}
              surface={t.isDark ? 'dark' : 'light'}
            />
          </View>
        )}
      />

      <TopicDetailSheet
        topic={activeDetailTopic}
        isHer={isHer}
        accent={accentFill}
        subtopicsDone={
          activeDetailTopic ? (subsDoneById.get(activeDetailTopic.id) ?? EMPTY_SUBS) : EMPTY_SUBS
        }
        onToggleLearned={(id) => {
          const cur = Boolean(doneById.get(id));
          handleToggle(id, cur);
        }}
        onToggleSubtopic={(id, sub) => {
          triggerHaptic('selection');
          toggleTopicSubtopicDone(id, sub);
        }}
        onAddToDate={handleAddToDate}
        onClose={() => setDetailTopicId(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  totalCounter: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  helperLine: { fontFamily: FONTS.regular, fontSize: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14 },
  filterRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  filterPill: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.medium, fontSize: 12 },
  listContent: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 36,
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 18,
    marginTop: 12,
    gap: 4,
  },
  emptyTitle: { fontFamily: FONTS.medium, fontSize: 15 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    paddingBottom: 8,
    gap: 8,
  },
  secLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  secTitle: { fontFamily: FONTS.semibold, fontSize: 16 },
  stakePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill },
  stakeText: { fontFamily: FONTS.semibold, fontSize: 11 },
  secCounter: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  rowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 48,
    gap: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1, justifyContent: 'center' },
  rowTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  pillsCol: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tagPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.pill },
  tagText: { fontFamily: FONTS.medium, fontSize: 10 },
});
