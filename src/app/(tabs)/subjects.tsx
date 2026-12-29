import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, ChevronRight, Pin, Plus } from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type QuadExamId,
  type TopicSizeTier,
} from '../../core/onboarding/onboardingGuard';
import {
  getEstimatedRemainingMinsForTopic,
  isHisLectureSubject,
  resolveTopicLivingState,
} from '../../core/planner/personalPlanner';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { triggerHaptic } from '../../core/native/haptics';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { getSem3ExamStakeBySubject } from '../../seeds/nursing/sem3CleanChapters';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const TRI_META_BY_ID = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));

const HIS_FILTERS: Array<{ id: 'ALL' | 'WEAK' | QuadExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Constable' },
  { id: 'WEAK', label: 'Weak' },
];

const HIS_SUBJECT_ORDER = [
  'Quant & Maths',
  'Reasoning',
  'English',
  'GA & J&K UT',
  'Computers',
] as const;

const HIS_MODULE_ORDER = [
  'Arithmetic',
  'Data Interpretation',
  'Advance Maths (JKP SI)',
  'Puzzles & Seating',
  'Analytical & Logical',
  'Verbal & Non-Verbal',
  'Grammar',
  'Daily Skills',
  'Jammu & Kashmir',
  'India GK',
  'Everyday Science',
  'Daily Practice',
  'Hardware & Basics',
  'Software & MS Office',
  'Internet & Security',
] as const;

const SIZE_TIERS: readonly TopicSizeTier[] = ['S', 'M', 'L', 'HABIT'];

function formatHoursShort(mins: number): string {
  if (mins <= 0) return '0h';
  const h = mins / 60;
  return h < 1 ? `${mins}m` : `~${h.toFixed(h >= 10 ? 0 : 1)}h`;
}

export default function SyllabusScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const finishLivingTopic = useExamStore((s) => s.finishLivingTopic);
  const togglePersonalCardDone = useExamStore((s) => s.togglePersonalCardDone);
  const toggleTopicInHisBatch = useExamStore((s) => s.toggleTopicInHisBatch);
  const updateTopicLivingMeta = useExamStore((s) => s.updateTopicLivingMeta);
  const openTopicEditor = useModalHostStore((s) => s.openTopicEditor);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [examFilter, setExamFilter] = useState<'ALL' | 'WEAK' | QuadExamId>('ALL');
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});

  const { todayIso } = useLiveCalendarDate();

  useEffect(() => {
    setExpandedSubjects({});
    setActiveTopicId(null);
  }, [activeWorkspaceId]);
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

  const livingById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveTopicLivingState>>();
    for (const ct of linkedTopics) {
      const meta = TRI_META_BY_ID.get(ct.id);
      const mins = meta?.recommendedMins ?? Math.max(20, Math.round(ct.est_hours * 60));
      map.set(
        ct.id,
        resolveTopicLivingState(
          {
            id: ct.id,
            title: ct.title,
            subject: ct.subject,
            recommendedMins: mins,
            isDone: ct.mastery_status === 'SOLID',
          },
          profile?.topicStates?.[ct.id],
          isHer,
        ),
      );
    }
    return map;
  }, [linkedTopics, profile?.topicStates, isHer]);

  const weakCount = useMemo(() => {
    let count = 0;
    for (const st of livingById.values()) {
      if (st.isWeak) count += 1;
    }
    return count;
  }, [livingById]);

  const filteredTopics = useMemo(() => {
    if (examFilter === 'WEAK') {
      return linkedTopics.filter((ct) => livingById.get(ct.id)?.isWeak);
    }
    if (isHer || examFilter === 'ALL') return linkedTopics;
    return linkedTopics.filter((ct) => {
      const meta = TRI_META_BY_ID.get(ct.id);
      if (!meta) return true;
      return meta.exams.includes(examFilter);
    });
  }, [linkedTopics, isHer, examFilter, livingById]);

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
    return keys.map((subject) => {
      const items = (map.get(subject) ?? []).slice().sort((a, b) => {
        if (!isHer) {
          const ma = TRI_META_BY_ID.get(a.id)?.moduleLabel ?? a.pyq_frequency_label ?? '';
          const mb = TRI_META_BY_ID.get(b.id)?.moduleLabel ?? b.pyq_frequency_label ?? '';
          const ia = HIS_MODULE_ORDER.indexOf(ma as (typeof HIS_MODULE_ORDER)[number]);
          const ib = HIS_MODULE_ORDER.indexOf(mb as (typeof HIS_MODULE_ORDER)[number]);
          if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        }
        return (a.priority_order ?? 100) - (b.priority_order ?? 100);
      });
      let learned = 0;
      let chapters = 0;
      let remMins = 0;
      for (const ct of items) {
        const st = livingById.get(ct.id)!;
        if (st.sizeTier === 'HABIT') continue;
        chapters += 1;
        if (st.stage === 'LEARNED') {
          learned += 1;
        } else {
          const meta = TRI_META_BY_ID.get(ct.id);
          const mins = meta?.recommendedMins ?? Math.max(20, Math.round(ct.est_hours * 60));
          remMins += getEstimatedRemainingMinsForTopic(
            { id: ct.id, title: ct.title, subject: ct.subject, recommendedMins: mins, isDone: false },
            st,
          );
        }
      }
      return { subject, items, learned, chapters, remMins };
    });
  }, [filteredTopics, isHer, livingById]);

  const doneCount = groupedSections.reduce((s, sec) => s + sec.learned, 0);
  const totalCount = groupedSections.reduce((s, sec) => s + sec.chapters, 0);
  const habitCount = useMemo(
    () =>
      filteredTopics.filter((ct) => livingById.get(ct.id)?.sizeTier === 'HABIT').length,
    [filteredTopics, livingById],
  );
  const pct = totalCount > 0 ? Math.min(100, (doneCount / totalCount) * 100) : 0;
  const allExpanded =
    groupedSections.length > 0 && groupedSections.every((sec) => expandedSubjects[sec.subject]);

  const toggleAll = () => {
    triggerHaptic('selection');
    if (allExpanded) {
      setExpandedSubjects({});
    } else {
      const next: Record<string, boolean> = {};
      for (const sec of groupedSections) next[sec.subject] = true;
      setExpandedSubjects(next);
    }
  };

  const handleToggleTopic = (topicId: string, title: string, subject: string, isDone: boolean, mins: number) => {
    if (!isDone) {
      finishLivingTopic({ topicId, title, subject, mins, dateIso: todayIso });
      triggerHaptic('success');
      const nextNonce = Date.now();
      setSlashKeys((prev) => ({ ...prev, [topicId]: nextNonce }));
      triggerSakuga({ kind: 'BLOCK_DONE', nonce: nextNonce });
      return;
    }
    togglePersonalCardDone({
      card: {
        id: `syl_${topicId}`,
        kind: isHer ? 'SEMESTER_TOPIC' : 'SELF_STUDY',
        dateIso: todayIso,
        subject,
        title,
        mins,
        topicId,
        isDone: true,
      },
      todayIso,
    });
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
              {!isHer && habitCount > 0 ? ` · ${habitCount} habits` : ''}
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
            <Text style={[styles.addBtnText, { color: t.onFill }]}>ADD</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={[styles.progressTrack, { backgroundColor: t.hairline }]}>
        <View style={[styles.progressFill, { backgroundColor: accentFill, width: `${pct}%` }]} />
      </View>
      <MangaHalftoneBand color={accentFill} height={10} rows={2} opacity={0.18} />

      <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
        <View style={styles.toolbarRow}>
          <View style={styles.filterRow}>
            {!isHer ? (
              HIS_FILTERS.filter((f) => f.id !== 'WEAK' || weakCount > 0).map((f) => {
                const active = examFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      triggerHaptic('selection');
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
              })
            ) : weakCount > 0 ? (
              <Pressable
                onPress={() => {
                  triggerHaptic('selection');
                  setExamFilter((prev) => (prev === 'WEAK' ? 'ALL' : 'WEAK'));
                }}
                accessibilityRole="button"
                accessibilityLabel="Filter weak topics"
                accessibilityState={{ selected: examFilter === 'WEAK' }}
                style={[
                  styles.filterPill,
                  {
                    borderColor: examFilter === 'WEAK' ? t.nowFill : t.controlOutline,
                    backgroundColor: examFilter === 'WEAK' ? t.nowFill : t.bg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: examFilter === 'WEAK' ? t.onFill : t.fg },
                  ]}
                >
                  Weak ({weakCount})
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={toggleAll}
            accessibilityRole="button"
            accessibilityLabel={allExpanded ? 'Collapse all subjects' : 'Expand all subjects'}
            style={[styles.expandAllBtn, { borderColor: t.controlOutline }]}
          >
            <Text style={[styles.expandAllText, { color: t.fg }]}>
              {allExpanded ? 'COLLAPSE ALL' : 'EXPAND ALL'}
            </Text>
          </Pressable>
        </View>

        {groupedSections.length === 0 ? (
          <View style={[styles.emptyCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>No topics match</Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              Switch the filter back to All to see every subject.
            </Text>
          </View>
        ) : (
          <View style={styles.subjectCards}>
            {groupedSections.map((section) => {
              const isOpen = Boolean(expandedSubjects[section.subject]);
              const isSelfStudy = !isHer && !isHisLectureSubject(section.subject);
              const secPct =
                section.chapters > 0
                  ? Math.round((section.learned / section.chapters) * 100)
                  : 0;

              return (
                <View key={section.subject} style={[styles.subjectCard, { borderColor: t.fg, backgroundColor: t.plane }]}>
                  <Pressable
                    onPress={() => {
                      triggerHaptic('selection');
                      setExpandedSubjects((prev) => ({
                        ...prev,
                        [section.subject]: !prev[section.subject],
                      }));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${section.subject}, ${section.learned} of ${section.chapters} learned`}
                    style={styles.subjectCardHead}
                  >
                    <View style={styles.subjectHeadText}>
                      <View style={styles.subjectTitleRow}>
                        <Text style={[styles.sectionTitle, { color: t.fg }]}>
                          {section.subject.toUpperCase()}
                        </Text>
                        {isHer ? (() => {
                          const stake = getSem3ExamStakeBySubject(section.subject);
                          if (!stake) return null;
                          return (
                            <Text style={[styles.stakeBadge, { color: accentText, borderColor: accentFill }]}>
                              {stake.stakePill}
                            </Text>
                          );
                        })() : null}
                      </View>
                      <Text style={[styles.subjectStats, { color: t.inkMuted }]}>
                        {section.learned} / {section.chapters} learned · {secPct}% · {formatHoursShort(section.remMins)} left
                      </Text>
                    </View>
                    {isOpen ? (
                      <ChevronDown size={20} color={t.fg} strokeWidth={2.2} />
                    ) : (
                      <ChevronRight size={20} color={t.fg} strokeWidth={2.2} />
                    )}
                  </Pressable>
                  <View style={[styles.subBarTrack, { backgroundColor: t.hairline }]}>
                    <View
                      style={[
                        styles.subBarFill,
                        { backgroundColor: accentFill, width: `${secPct}%` },
                      ]}
                    />
                  </View>

                  {isOpen ? (
                    <View style={[styles.topicList, { backgroundColor: t.bg }]}>
                      {section.items.map((ct, itemIdx) => {
                        const prevCt = itemIdx > 0 ? section.items[itemIdx - 1] : null;
                        const unitHeader = isHer
                          ? ct.pyq_frequency_label?.trim() || null
                          : TRI_META_BY_ID.get(ct.id)?.moduleLabel ||
                            ct.pyq_frequency_label?.trim() ||
                            null;
                        const prevUnitHeader = prevCt
                          ? isHer
                            ? prevCt.pyq_frequency_label?.trim() || null
                            : TRI_META_BY_ID.get(prevCt.id)?.moduleLabel ||
                              prevCt.pyq_frequency_label?.trim() ||
                              null
                          : null;
                        const showUnitHeader = Boolean(
                          unitHeader && unitHeader !== prevUnitHeader,
                        );
                        const st = livingById.get(ct.id)!;
                        const isDone = st.stage === 'LEARNED';
                        const isHabit = st.sizeTier === 'HABIT';
                        const meta = TRI_META_BY_ID.get(ct.id);
                        const mins =
                          meta?.recommendedMins ?? Math.max(20, Math.round(ct.est_hours * 60));
                        const inBatch = batchSet.has(ct.id);
                        const rowOpen = activeTopicId === ct.id;

                        const stateLabel = isHabit
                          ? `${st.practiceSetsDone} sets · ${formatHoursShort(st.minutesLogged)}`
                          : isDone
                            ? st.revisionCount > 0
                              ? `Revised ${st.revisionCount}x`
                              : 'Learned'
                            : st.stage === 'IN_PROGRESS'
                              ? `Day ${st.sessionsLogged + 1} · ${st.minutesLogged}m`
                              : `~${mins}m`;

                        return (
                          <View key={ct.id}>
                            {showUnitHeader ? (
                              <View style={[styles.unitBanner, { backgroundColor: t.plane, borderTopColor: t.hairline }]}>
                                <Text style={[styles.unitBannerText, { color: t.inkMuted }]}>
                                  {unitHeader?.toUpperCase()}
                                </Text>
                              </View>
                            ) : null}
                            <View
                              style={[
                                styles.topicOuter,
                                {
                                  borderTopColor: t.hairline,
                                  backgroundColor: isDone ? t.plane : t.bg,
                                },
                              ]}
                            >
                            <View style={styles.topicRow}>
                              <Pressable
                                onPress={() => {
                                  triggerHaptic('selection');
                                  setActiveTopicId(rowOpen ? null : ct.id);
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={`Configure ${ct.title}`}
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
                                  <Text style={[styles.metaMins, { color: st.isWeak ? t.nowText : t.inkMuted }]}>
                                    {st.sizeTier} · {stateLabel}
                                    {st.isWeak ? ' · Weak' : ''}
                                    {st.pinnedUpNext ? ' · Pinned' : ''}
                                  </Text>
                                </View>
                              </Pressable>

                              {!isHabit ? (
                                <MangaHandTick
                                  checked={isDone}
                                  tone={tickTone}
                                  accessibilityLabel={
                                    isDone ? `Unmark ${ct.title}` : `Mark ${ct.title} finished`
                                  }
                                  onPress={() =>
                                    handleToggleTopic(ct.id, ct.title, ct.subject, isDone, mins)
                                  }
                                />
                              ) : null}
                              <LocalInkSlash
                                triggerKey={slashKeys[ct.id] ?? 0}
                                surface={t.isDark ? 'dark' : 'light'}
                              />
                            </View>

                            {rowOpen ? (
                              <View style={[styles.inlineCtrl, { borderTopColor: t.hairline, backgroundColor: t.plane }]}>
                                {(() => {
                                  const noteText =
                                    ct.trap_2026_note?.trim() ||
                                    meta?.beyondSyllabusNote?.trim() ||
                                    '';
                                  if (!noteText) return null;
                                  return (
                                    <View
                                      style={[
                                        styles.trapNoteBox,
                                        { borderLeftColor: accentFill, backgroundColor: t.bg },
                                      ]}
                                    >
                                      <Text style={[styles.trapNoteLabel, { color: accentText }]}>
                                        KEY FACTS &amp; TRAPS
                                      </Text>
                                      <Text style={[styles.trapNoteText, { color: t.fg }]}>
                                        {noteText}
                                      </Text>
                                    </View>
                                  );
                                })()}
                                <View style={styles.sizeRow}>
                                  {SIZE_TIERS.map((tier) => {
                                    const active = st.sizeTier === tier;
                                    return (
                                      <Pressable
                                        key={tier}
                                        onPress={() => {
                                          triggerHaptic('selection');
                                          updateTopicLivingMeta({ topicId: ct.id, sizeTier: tier });
                                        }}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Set size ${tier}`}
                                        accessibilityState={{ selected: active }}
                                        style={[
                                          styles.sizePill,
                                          {
                                            borderColor: active ? accentFill : t.controlOutline,
                                            backgroundColor: active ? accentFill : t.bg,
                                          },
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.sizePillText,
                                            { color: active ? t.onFill : t.fg },
                                          ]}
                                        >
                                          {tier === 'HABIT' ? 'Habit' : tier}
                                        </Text>
                                      </Pressable>
                                    );
                                  })}
                                </View>
                                <View style={styles.flagRow}>
                                  <Pressable
                                    onPress={() => {
                                      triggerHaptic('selection');
                                      updateTopicLivingMeta({ topicId: ct.id, isWeak: !st.isWeak });
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Toggle weak flag"
                                    style={[
                                      styles.flagBtn,
                                      {
                                        borderColor: st.isWeak ? t.nowFill : t.controlOutline,
                                        backgroundColor: st.isWeak ? t.nowFill : t.bg,
                                      },
                                    ]}
                                  >
                                    <Text style={[styles.flagText, { color: st.isWeak ? t.onFill : t.fg }]}>
                                      Weak
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    onPress={() => {
                                      triggerHaptic('selection');
                                      updateTopicLivingMeta({
                                        topicId: ct.id,
                                        pinnedUpNext: !st.pinnedUpNext,
                                      });
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel="Toggle pin up next"
                                    style={[
                                      styles.flagBtn,
                                      {
                                        borderColor: st.pinnedUpNext ? accentFill : t.controlOutline,
                                        backgroundColor: st.pinnedUpNext ? accentFill : t.bg,
                                      },
                                    ]}
                                  >
                                    <Pin size={12} color={st.pinnedUpNext ? t.onFill : t.fg} />
                                    <Text style={[styles.flagText, { color: st.pinnedUpNext ? t.onFill : t.fg }]}>
                                      Up Next
                                    </Text>
                                  </Pressable>
                                  {isSelfStudy && !isDone && !isHabit ? (
                                    <Pressable
                                      onPress={() => {
                                        triggerHaptic('selection');
                                        toggleTopicInHisBatch(ct.id);
                                      }}
                                      accessibilityRole="button"
                                      accessibilityLabel="Toggle in batch"
                                      style={[
                                        styles.flagBtn,
                                        {
                                          borderColor: inBatch ? accentFill : t.controlOutline,
                                          backgroundColor: inBatch ? accentFill : t.bg,
                                        },
                                      ]}
                                    >
                                      <Text style={[styles.flagText, { color: inBatch ? t.onFill : t.fg }]}>
                                        {inBatch ? 'In Batch' : '+ Batch'}
                                      </Text>
                                    </Pressable>
                                  ) : null}
                                  {isHer ? (
                                    <Pressable
                                      onPress={() =>
                                        openTopicEditor({
                                          topicId: ct.id,
                                          initialTitle: ct.title,
                                          initialSubject: ct.subject,
                                          initialMins: mins,
                                        })
                                      }
                                      accessibilityRole="button"
                                      accessibilityLabel={`Rename ${ct.title}`}
                                      style={[styles.flagBtn, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
                                    >
                                      <Text style={[styles.flagText, { color: t.fg }]}>Rename</Text>
                                    </Pressable>
                                  ) : null}
                                </View>
                              </View>
                            ) : null}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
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
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
  },
  addBtnText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  progressTrack: { height: 4, width: '100%' },
  progressFill: { height: 4 },
  content: { padding: 16, paddingBottom: 32, gap: 12 },
  toolbarRow: {
    gap: 8,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: 11,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontFamily: FONTS.semibold, fontSize: 12 },
  expandAllBtn: {
    alignSelf: 'flex-start',
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandAllText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  subjectCards: { gap: 10 },
  subjectCard: { borderWidth: GRID.ruleThick, overflow: 'hidden' },
  subjectCardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 62,
    gap: 10,
  },
  subjectHeadText: { flex: 1, gap: 2 },
  subjectTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  stakeBadge: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  sectionTitle: { fontFamily: FONTS.condensed, fontSize: 18, letterSpacing: 0.5 },
  subjectStats: { fontFamily: FONTS.medium, fontSize: 12 },
  subBarTrack: { height: 3, width: '100%' },
  subBarFill: { height: 3 },
  topicList: {},
  unitBanner: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderTopWidth: GRID.ruleHair,
  },
  unitBannerText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.4,
  },
  topicOuter: { borderTopWidth: GRID.ruleHair },
  topicRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 6,
    gap: 8,
  },
  topicBody: { flex: 1, gap: 2 },
  topicTitle: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  metaMins: { fontFamily: FONTS.regular, fontSize: 11 },
  inlineCtrl: {
    borderTopWidth: GRID.ruleHair,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  trapNoteBox: {
    borderLeftWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  trapNoteLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  trapNoteText: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 17 },
  sizeRow: { flexDirection: 'row', gap: 6 },
  sizePill: {
    flex: 1,
    minHeight: 36,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePillText: { fontFamily: FONTS.bold, fontSize: 11 },
  flagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
  },
  flagText: { fontFamily: FONTS.semibold, fontSize: 11 },
  emptyCard: { borderWidth: GRID.ruleHair, padding: 20, gap: 6 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  emptySub: { ...TYPE.meta },
});
