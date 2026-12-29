import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, ChevronRight } from 'lucide-react-native';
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
import { triggerHaptic } from '../../core/native/haptics';
import {
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../../seeds/nursing/sem3CleanChapters';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const HIS_FILTERS: Array<{ id: 'ALL' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Constable' },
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

interface SyllabusRowItem {
  id: string;
  title: string;
  subtitle: string;
  isLearned: boolean;
  pill?: string;
  badges: string[];
  keyFacts?: string;
  subtopics?: string[];
  stakeDetail?: string;
  unitRef?: string;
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
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);

  const [hisFilter, setHisFilter] = useState<'ALL' | TriExamId>('ALL');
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

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const { sections, totalDone, totalCount } = useMemo((): {
    sections: SyllabusSection[];
    totalDone: number;
    totalCount: number;
  } => {
    if (isHer) {
      const built: SyllabusSection[] = SEM3_EXAM_STAKES.map((stake) => {
        const chs = SEM3_CLEAN_CHAPTERS.filter((c) => c.subjectShort === stake.shortName);
        const rows: SyllabusRowItem[] = chs.map((ch, idx) => ({
          id: ch.id,
          title: ch.title,
          subtitle: stake.subjectName,
          isLearned: Boolean(doneById.get(ch.id)),
          badges: [stake.stakePill, stake.courseCode],
          stakeDetail: stake.stakeDetail,
          unitRef: ch.unitLabel,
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
      });
      return {
        sections: built,
        totalDone: built.reduce((s, sec) => s + sec.done, 0),
        totalCount: built.reduce((s, sec) => s + sec.total, 0),
      };
    }

    // His Mode: ALL 100 curated topics counted uniformly (English = 14, Total = 100)
    const built: SyllabusSection[] = HIS_SUBJECT_ORDER.map((sub) => {
      const filtered = TRI_EXAM_TOPICS.filter(
        (tp) => tp.subject === sub && (hisFilter === 'ALL' || tp.exams.includes(hisFilter)),
      );
      const rows: SyllabusRowItem[] = filtered.map((tp, idx) => {
        const isBankOnly = tp.exams.length === 1 && tp.exams[0] === 'jkbank_ba';
        const is2026 = tp.beyondSyllabusNote.includes('[2026]') || tp.beyondSyllabusNote.includes('2026');
        return {
          id: tp.id,
          title: tp.title,
          subtitle: `${tp.subject} · ${tp.moduleLabel}`,
          isLearned: Boolean(doneById.get(tp.id)),
          pill: isBankOnly ? 'Bank only' : is2026 ? '2026' : undefined,
          badges: tp.exams.map((e) => EXAM_BADGE_MAP[e]),
          keyFacts: tp.beyondSyllabusNote,
          subtopics: tp.subtopics,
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
      totalDone: built.reduce((s, sec) => s + sec.done, 0),
      totalCount: built.reduce((s, sec) => s + sec.total, 0),
    };
  }, [isHer, hisFilter, doneById]);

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

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bgPaper }]}>
      {/* Sticky Top Header */}
      <View style={[styles.header, { borderBottomColor: t.borderHairline, backgroundColor: t.bgPaper }]}>
        <View style={styles.headerTop}>
          <Text style={[styles.pageTitle, { color: t.inkPrimary }]}>Syllabus</Text>
          <Text style={[styles.totalCounter, { color: t.inkSecondary }]}>
            {totalDone} / {totalCount} learned
          </Text>
        </View>

        {!isHer ? (
          <View style={styles.filterRow}>
            {HIS_FILTERS.map((f) => {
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
          </View>
        ) : null}
      </View>

      {/* Single-Page Continuous Paper SectionList — zero collapsed boxes */}
      <SectionList<SyllabusRowItem, SyllabusSection>
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        initialNumToRender={25}
        windowSize={7}
        contentContainerStyle={styles.listContent}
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

            {item.pill ? (
              <View style={[styles.tagPill, { backgroundColor: t.bgSubtle }]}>
                <Text style={[styles.tagText, { color: t.inkSecondary }]}>{item.pill}</Text>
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
        onToggleLearned={(id) => {
          const cur = Boolean(doneById.get(id));
          handleToggle(id, cur);
        }}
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
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  totalCounter: { fontFamily: FONTS.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
    paddingTop: 4,
    paddingBottom: 40,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 2,
    gap: 8,
  },
  secLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  secTitle: { fontFamily: FONTS.semibold, fontSize: 15 },
  stakePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill },
  stakeText: { fontFamily: FONTS.semibold, fontSize: 11 },
  secCounter: { fontFamily: FONTS.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  rowWrap: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 50,
    gap: 12,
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
  tagPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  tagText: { fontFamily: FONTS.medium, fontSize: 10 },
});
