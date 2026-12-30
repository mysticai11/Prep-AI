import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarPlus, Info, Plus, Search, X } from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { TactilePressable } from '../../components/primitives/TactilePressable';
import {
  CustomTopicSheet,
  type CustomTopicEditTarget,
} from '../../components/personal/CustomTopicSheet';
import { PlanTargetSheet } from '../../components/personal/PlanTargetSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  type TriExamId,
} from '../../core/onboarding/onboardingGuard';
import { triggerHaptic } from '../../core/native/haptics';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import {
  buildNursingAtomicTopicId,
  cleanNursingTopicTitle,
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import {
  TRI_EXAM_TOPICS,
  type TriExamSubject,
} from '../../seeds/triExam/triExamSeed';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const HIS_SUBJECT_ORDER: readonly TriExamSubject[] = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Reasoning',
  'Quant & Maths',
];

const HIS_SHORT_LABEL: Record<TriExamSubject, string> = {
  Computers: 'Computers',
  English: 'English',
  'GA & J&K UT': 'GA & J&K',
  Reasoning: 'Reasoning',
  'Quant & Maths': 'Maths',
};

const HIS_EXAM_FILTERS: ReadonlyArray<{ id: 'ALL' | 'LEFT' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'Constable' },
  { id: 'LEFT', label: 'Left' },
];

const EXAM_CODE: Record<TriExamId, string> = {
  jkbank_ba: 'BA',
  jkssb_ja: 'JA',
  jkpsi: 'SI',
  jkp_constable: 'Const',
};

interface HisTopicItem {
  id: string;
  subject: TriExamSubject;
  moduleLabel: string;
  title: string;
  exams: readonly TriExamId[];
  estHours: number;
  beyondSyllabusNote: string;
  isCustom: boolean;
  customTarget?: CustomTopicEditTarget;
}

interface HerUnitItem {
  courseCode: string;
  shortLabel: string;
  unitNumber: number;
  title: string;
  hours: number;
  done: number;
  total: number;
  leftIds: string[];
  items: Array<{
    id: string;
    text: string;
    done: boolean;
    isCustom: boolean;
    customTarget?: CustomTopicEditTarget;
  }>;
}

interface HerCoursePage {
  kind: 'HER';
  key: string;
  courseCode: string;
  shortLabel: string;
  subjectName: string;
  paperLabel: string;
  stakeTag: string;
  done: number;
  total: number;
  units: HerUnitItem[];
}

interface HisSubjectPage {
  kind: 'HIS';
  key: string;
  subject: TriExamSubject;
  label: string;
  done: number;
  total: number;
  modules: Array<{
    label: string;
    topics: HisTopicItem[];
  }>;
  leftIds: string[];
}

type PaperPage = HerCoursePage | HisSubjectPage;

export default function SyllabusScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const syncCardsForTopicMastery = useWeeklyStore((s) => s.syncCardsForTopicMastery);
  const { todayIso } = useLiveCalendarDate();

  const pagerRef = useRef<FlatList<PaperPage>>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | 'LEFT' | TriExamId>('ALL');
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});

  // Detail sheets
  const [selectedHerUnitKey, setSelectedHerUnitKey] = useState<{
    courseCode: string;
    unitNumber: number;
  } | null>(null);
  const [detailTopic, setDetailTopic] = useState<HisTopicItem | null>(null);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Action sheets
  const [planVisible, setPlanVisible] = useState(false);
  const [planPreselectedIds, setPlanPreselectedIds] = useState<string[] | undefined>(undefined);
  const [planTitle, setPlanTitle] = useState<string | undefined>(undefined);
  const [customVisible, setCustomVisible] = useState(false);
  const [customEditTarget, setCustomEditTarget] = useState<CustomTopicEditTarget | null>(null);
  const [customDefaultSubject, setCustomDefaultSubject] = useState<string | undefined>(undefined);
  const [customDefaultUnit, setCustomDefaultUnit] = useState<number | undefined>(undefined);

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
  const nursingSemester = (profile?.nursingSemester ?? 3) as NursingSemesterNumber;
  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  useEffect(() => {
    setPageIndex(0);
    setSelectedHerUnitKey(null);
    setDetailTopic(null);
    setSearchQuery('');
  }, [activeWorkspaceId, nursingSemester]);

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const handleToggle = useCallback(
    (id: string, currentlyDone: boolean) => {
      toggleTopicLearned(id);
      syncCardsForTopicMastery(id, todayIso, !currentlyDone);
      if (!currentlyDone) {
        triggerHaptic('success');
        const nonce = Date.now();
        setSlashKeys((prev) => ({ ...prev, [id]: nonce }));
        triggerSakuga({ kind: 'BLOCK_DONE', nonce });
      } else {
        triggerHaptic('selection');
      }
    },
    [toggleTopicLearned, syncCardsForTopicMastery, todayIso, triggerSakuga],
  );

  // Build horizontal paper pages
  const { pages, totalDone, totalCount } = useMemo(() => {
    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      let allDone = 0;
      let allTotal = 0;
      const builtPages: HerCoursePage[] = semSeed.courses.map((course) => {
        let cDone = 0;
        let cTotal = 0;
        const units: HerUnitItem[] = course.units.map((unit) => {
          const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
          const items: HerUnitItem['items'] = rawTopics.map((text, idx) => {
            const id = buildNursingAtomicTopicId(
              nursingSemester,
              course.courseCode,
              unit.unitNumber,
              idx + 1,
            );
            return {
              id,
              text: cleanNursingTopicTitle(text.trim()),
              done: Boolean(doneById.get(id)),
              isCustom: false,
            };
          });
          // Merge custom topics for this course + unit
          const customForUnit = canonicalTopics.filter((ct) => {
            if ((ct.is_custom ?? 0) !== 1) return false;
            const matchesCourse =
              ct.subject === course.shortLabel ||
              (ct.course_guidance && ct.course_guidance.includes(course.courseCode));
            if (!matchesCourse) return false;
            const matchesSem =
              ct.id.startsWith(`cust_her_s${nursingSemester}_`) ||
              (!/^cust_her_s\d+_/.test(ct.id) &&
                (!ct.course_guidance ||
                  !/^SEM\s*\d+/i.test(ct.course_guidance) ||
                  new RegExp(`^SEM\\s*${nursingSemester}\\b`, 'i').test(ct.course_guidance)));
            if (!matchesSem) return false;
            const mUnit = /Unit\s+(\d+)/i.exec(ct.pyq_frequency_label ?? '');
            return mUnit ? Number(mUnit[1]) === unit.unitNumber : false;
          });
          for (const ct of customForUnit) {
            items.push({
              id: ct.id,
              text: ct.title,
              done: Boolean(doneById.get(ct.id)),
              isCustom: true,
              customTarget: {
                id: ct.id,
                title: ct.title,
                subject: ct.subject,
                unitOrModuleLabel: ct.pyq_frequency_label?.trim() || `Unit ${unit.unitNumber}`,
                mins: Math.round((ct.est_hours || 0.5) * 60),
                note: ct.trap_2026_note ?? undefined,
                courseGuidance: ct.course_guidance,
              },
            });
          }
          const uDone = items.filter((i) => i.done).length;
          cDone += uDone;
          cTotal += items.length;
          return {
            courseCode: course.courseCode,
            shortLabel: course.shortLabel,
            unitNumber: unit.unitNumber,
            title: cleanNursingUnitTitle(unit.title),
            hours: unit.hours,
            done: uDone,
            total: items.length,
            leftIds: items.filter((i) => !i.done).map((i) => i.id),
            items,
          };
        });
        allDone += cDone;
        allTotal += cTotal;
        return {
          kind: 'HER',
          key: course.courseCode,
          courseCode: course.courseCode,
          shortLabel: course.shortLabel,
          subjectName: course.subjectName,
          paperLabel: course.paperBlueprintLabel,
          stakeTag: course.examType === 'UNIVERSITY_75' ? '75M Univ' : 'Internal',
          done: cDone,
          total: cTotal,
          units,
        };
      });
      return { pages: builtPages as PaperPage[], totalDone: allDone, totalCount: allTotal };
    }

    // His 5 subject sheets
    const hisCustomTopics = canonicalTopics.filter(
      (ct) => (ct.is_custom ?? 0) === 1 && !ct.id.startsWith('cust_her_'),
    );
    const allDone =
      TRI_EXAM_TOPICS.filter((tp) => doneById.get(tp.id)).length +
      hisCustomTopics.filter((ct) => doneById.get(ct.id)).length;
    const allTotal = TRI_EXAM_TOPICS.length + hisCustomTopics.length;

    const builtPages: HisSubjectPage[] = HIS_SUBJECT_ORDER.map((sub) => {
      const seedItems: HisTopicItem[] = TRI_EXAM_TOPICS.filter((tp) => tp.subject === sub).map(
        (tp) => ({
          id: tp.id,
          subject: sub,
          moduleLabel: tp.moduleLabel,
          title: tp.title,
          exams: tp.exams,
          estHours: tp.estHours,
          beyondSyllabusNote: tp.beyondSyllabusNote,
          isCustom: false,
        }),
      );
      const customItems: HisTopicItem[] = hisCustomTopics
        .filter((ct) => ct.subject === sub)
        .map((ct) => {
          const parsedExams = (ct.course_guidance ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(
              (s): s is TriExamId =>
                s === 'jkbank_ba' ||
                s === 'jkssb_ja' ||
                s === 'jkpsi' ||
                s === 'jkp_constable',
            );
          return {
            id: ct.id,
            subject: sub,
            moduleLabel: ct.pyq_frequency_label?.trim() || 'Custom',
            title: ct.title,
            exams: parsedExams,
            estHours: ct.est_hours || 0.75,
            beyondSyllabusNote: ct.trap_2026_note?.trim() || '',
            isCustom: true,
            customTarget: {
              id: ct.id,
              title: ct.title,
              subject: ct.subject,
              unitOrModuleLabel: ct.pyq_frequency_label?.trim() || 'Custom',
              mins: Math.round((ct.est_hours || 0.75) * 60),
              note: ct.trap_2026_note ?? undefined,
              courseGuidance: ct.course_guidance,
            },
          };
        });
      const subAll = [...seedItems, ...customItems];
      const subDone = subAll.filter((i) => doneById.get(i.id)).length;
      const filtered = subAll.filter((tp) => {
        if (hisExamFilter === 'LEFT') return !doneById.get(tp.id);
        if (hisExamFilter !== 'ALL' && tp.exams.length > 0 && !tp.exams.includes(hisExamFilter)) {
          return false;
        }
        return true;
      });
      const modOrder: string[] = [];
      const byMod = new Map<string, HisTopicItem[]>();
      for (const tp of filtered) {
        if (!byMod.has(tp.moduleLabel)) {
          byMod.set(tp.moduleLabel, []);
          modOrder.push(tp.moduleLabel);
        }
        byMod.get(tp.moduleLabel)!.push(tp);
      }
      return {
        kind: 'HIS',
        key: sub,
        subject: sub,
        label: HIS_SHORT_LABEL[sub],
        done: subDone,
        total: subAll.length,
        modules: modOrder.map((m) => ({ label: m, topics: byMod.get(m)! })),
        leftIds: subAll.filter((tp) => !doneById.get(tp.id)).map((tp) => tp.id),
      };
    });
    return { pages: builtPages as PaperPage[], totalDone: allDone, totalCount: allTotal };
  }, [isHer, nursingSemester, canonicalTopics, doneById, hisExamFilter]);

  const safeIndex = Math.min(pageIndex, Math.max(0, pages.length - 1));

  // Resolve currently open Her unit sheet
  const activeHerUnit = useMemo(() => {
    if (!isHer || !selectedHerUnitKey) return null;
    const course = (pages as HerCoursePage[]).find(
      (p) => p.courseCode === selectedHerUnitKey.courseCode,
    );
    return (
      course?.units.find((u) => u.unitNumber === selectedHerUnitKey.unitNumber) ?? null
    );
  }, [isHer, selectedHerUnitKey, pages]);

  // Search results across all pages
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{
      id: string;
      title: string;
      meta: string;
      done: boolean;
      pageIdx: number;
      herUnit?: { courseCode: string; unitNumber: number };
      hisTopic?: HisTopicItem;
    }> = [];
    pages.forEach((pg, idx) => {
      if (pg.kind === 'HER') {
        for (const u of pg.units) {
          if (u.title.toLowerCase().includes(q)) {
            out.push({
              id: `u_${pg.courseCode}_${u.unitNumber}`,
              title: `Unit ${u.unitNumber}: ${u.title}`,
              meta: `${pg.shortLabel} · ${u.done}/${u.total} points`,
              done: u.total > 0 && u.done === u.total,
              pageIdx: idx,
              herUnit: { courseCode: pg.courseCode, unitNumber: u.unitNumber },
            });
          }
          for (const it of u.items) {
            if (it.text.toLowerCase().includes(q)) {
              out.push({
                id: it.id,
                title: it.text,
                meta: `${pg.shortLabel} · Unit ${u.unitNumber}`,
                done: it.done,
                pageIdx: idx,
                herUnit: { courseCode: pg.courseCode, unitNumber: u.unitNumber },
              });
            }
          }
        }
      } else {
        for (const m of pg.modules) {
          for (const tp of m.topics) {
            if (
              tp.title.toLowerCase().includes(q) ||
              m.label.toLowerCase().includes(q) ||
              tp.beyondSyllabusNote.toLowerCase().includes(q)
            ) {
              out.push({
                id: tp.id,
                title: tp.title,
                meta: `${pg.label} · ${m.label}`,
                done: Boolean(doneById.get(tp.id)),
                pageIdx: idx,
                hisTopic: tp,
              });
            }
          }
        }
      }
    });
    return out.slice(0, 40);
  }, [searchQuery, pages, doneById]);

  const jumpToPage = (idx: number) => {
    triggerHaptic('selection');
    setPageIndex(idx);
    pagerRef.current?.scrollToIndex({ index: idx, animated: true });
  };

  const handlePagerScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth));
    if (idx !== pageIndex && idx >= 0 && idx < pages.length) {
      setPageIndex(idx);
    }
  };

  const openPlanFor = (ids: string[], title: string) => {
    triggerHaptic('selection');
    setPlanPreselectedIds(ids);
    setPlanTitle(title);
    setPlanVisible(true);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      {/* Compact Header */}
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.pageTitle, { color: t.fg }]}>
            {isHer ? `Sem ${nursingSemester} syllabus` : 'Syllabus'}
          </Text>
          <Text style={[styles.counterLine, { color: t.inkMuted }]}>
            {totalDone} of {totalCount} done · Swipe pages
          </Text>
        </View>
        <View style={styles.headerIcons}>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setSearchVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Search syllabus"
            style={[styles.iconBtn, { backgroundColor: t.plane, borderColor: t.hairline }]}
          >
            <Search size={19} color={t.fg} strokeWidth={1.9} />
          </Pressable>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              const current = pages[safeIndex];
              setCustomEditTarget(null);
              setCustomDefaultSubject(
                current?.kind === 'HER' ? current.shortLabel : current?.subject,
              );
              setCustomDefaultUnit(undefined);
              setCustomVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add custom topic"
            style={[styles.iconBtn, { backgroundColor: accentFill, borderColor: accentFill }]}
          >
            <Plus size={19} color={t.onFill} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>

      {/* Horizontal Subject Pills synced with pager */}
      <View style={styles.tabBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabRow}
        >
          {pages.map((pg, idx) => {
            const active = idx === safeIndex;
            const label = pg.kind === 'HER' ? pg.shortLabel : pg.label;
            return (
              <Pressable
                key={pg.key}
                onPress={() => jumpToPage(idx)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? accentFill : t.plane,
                    borderColor: active ? accentFill : t.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabPillText,
                    { color: active ? t.onFill : t.fg },
                  ]}
                >
                  {label}
                </Text>
                <Text
                  style={[
                    styles.tabPillCount,
                    { color: active ? t.onFill : t.inkMuted },
                  ]}
                >
                  {pg.done}/{pg.total}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Quiet exam filter strip for His mode */}
        {!isHer ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {HIS_EXAM_FILTERS.map((f) => {
              const sel = hisExamFilter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    triggerHaptic('selection');
                    setHisExamFilter(f.id);
                  }}
                  accessibilityRole="button"
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: sel ? t.accentSoft : 'transparent',
                      borderColor: sel ? accentFill : t.hairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: sel ? accentText : t.inkMuted },
                    ]}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Full-Page Swipeable Printed Paper Sheets (1 Subject = 1 Page) */}
      <FlatList
        ref={pagerRef}
        data={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.key}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        getItemLayout={(_, index) => ({
          length: screenWidth,
          offset: screenWidth * index,
          index,
        })}
        onMomentumScrollEnd={handlePagerScrollEnd}
        renderItem={({ item: pg }) => {
          const pct = pg.total > 0 ? Math.min(1, pg.done / pg.total) : 0;
          return (
            <View style={{ width: screenWidth, flex: 1, paddingHorizontal: GRID.outerMargin, paddingBottom: 14 }}>
              <View
                style={[
                  styles.paperSheet,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                {/* 3dp top accent progress rule */}
                <View style={[styles.sheetProgressTrack, { backgroundColor: t.hairline }]}>
                  <View
                    style={[
                      styles.sheetProgressFill,
                      { backgroundColor: accentFill, width: `${Math.round(pct * 100)}%` },
                    ]}
                  />
                </View>

                {/* Sheet header */}
                <View style={[styles.sheetHead, { borderBottomColor: t.hairline }]}>
                  <View style={styles.flex}>
                    <Text style={[styles.sheetTitle, { color: t.fg }]} numberOfLines={2}>
                      {pg.kind === 'HER' ? pg.subjectName : pg.subject}
                    </Text>
                    <Text style={[styles.sheetMeta, { color: t.inkMuted }]}>
                      {pg.kind === 'HER'
                        ? `${pg.courseCode} · ${pg.stakeTag} · ${pg.done}/${pg.total} points`
                        : `${pg.done}/${pg.total} chapters done`}
                    </Text>
                  </View>
                  {pg.kind === 'HIS' && pg.leftIds.length > 0 ? (
                    <Pressable
                      onPress={() => openPlanFor(pg.leftIds, `Plan ${pg.label}`)}
                      accessibilityRole="button"
                      style={[styles.planSheetBtn, { backgroundColor: t.accentSoft }]}
                    >
                      <CalendarPlus size={14} color={accentText} strokeWidth={2} />
                      <Text style={[styles.planSheetText, { color: accentText }]}>
                        Plan
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.sheetBody}
                >
                  {pg.kind === 'HER' ? (
                    <View style={styles.gridWrap}>
                      {pg.units.map((u) => {
                        const uPct = u.total > 0 ? Math.min(1, u.done / u.total) : 0;
                        const complete = u.total > 0 && u.done === u.total;
                        return (
                          <TactilePressable
                            key={`${pg.courseCode}_u${u.unitNumber}`}
                            onPress={() => {
                              triggerHaptic('selection');
                              setSelectedHerUnitKey({
                                courseCode: pg.courseCode,
                                unitNumber: u.unitNumber,
                              });
                            }}
                            style={[
                              styles.unitCard,
                              {
                                backgroundColor: complete ? t.successSoft : t.bg,
                                borderColor: complete ? accentFill : t.hairline,
                              },
                            ]}
                          >
                            <View style={styles.unitCardTop}>
                              <Text style={[styles.unitNumLabel, { color: accentText }]}>
                                Unit {u.unitNumber}
                              </Text>
                              <Text style={[styles.unitFrac, { color: t.inkMuted }]}>
                                {u.done}/{u.total}
                              </Text>
                            </View>
                            <Text style={[styles.unitCardTitle, { color: t.fg }]} numberOfLines={3}>
                              {u.title}
                            </Text>
                            <View style={[styles.miniBarTrack, { backgroundColor: t.hairline }]}>
                              <View
                                style={[
                                  styles.miniBarFill,
                                  {
                                    backgroundColor: accentFill,
                                    width: `${Math.round(uPct * 100)}%`,
                                  },
                                ]}
                              />
                            </View>
                          </TactilePressable>
                        );
                      })}
                    </View>
                  ) : pg.modules.length === 0 ? (
                    <View style={styles.sheetEmpty}>
                      <Text style={[styles.sheetEmptyText, { color: t.inkMuted }]}>
                        No chapters match this filter.
                      </Text>
                    </View>
                  ) : (
                    pg.modules.map((mod) => (
                      <View key={mod.label} style={styles.modBlock}>
                        <Text style={[styles.modLabel, { color: t.inkMuted }]}>
                          {mod.label}
                        </Text>
                        <View style={styles.gridWrap}>
                          {mod.topics.map((tp) => {
                            const done = Boolean(doneById.get(tp.id));
                            return (
                              <Pressable
                                key={tp.id}
                                onPress={() => handleToggle(tp.id, done)}
                                onLongPress={() => {
                                  triggerHaptic('selection');
                                  setDetailTopic(tp);
                                }}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: done }}
                                style={[
                                  styles.chapterTile,
                                  {
                                    backgroundColor: done ? t.successSoft : t.bg,
                                    borderColor: done ? accentFill : t.hairline,
                                  },
                                ]}
                              >
                                <View style={styles.chapterTileTop}>
                                  <MangaHandTick
                                    checked={done}
                                    tone="action"
                                    size={20}
                                    accessibilityLabel={`Toggle ${tp.title}`}
                                    onPress={() => handleToggle(tp.id, done)}
                                  />
                                  <Pressable
                                    onPress={() => {
                                      triggerHaptic('selection');
                                      setDetailTopic(tp);
                                    }}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Details for ${tp.title}`}
                                  >
                                    <Info size={15} color={t.inkMuted} strokeWidth={1.8} />
                                  </Pressable>
                                </View>
                                <Text
                                  style={[
                                    styles.chapterTitle,
                                    {
                                      color: done ? t.inkMuted : t.fg,
                                      textDecorationLine: done ? 'line-through' : 'none',
                                    },
                                  ]}
                                >
                                  {tp.title}
                                </Text>
                                <LocalInkSlash
                                  triggerKey={slashKeys[tp.id] ?? 0}
                                  surface={t.isDark ? 'dark' : 'light'}
                                />
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    ))
                  )}
                </ScrollView>
              </View>
            </View>
          );
        }}
      />

      {/* Her Unit Subtopics Paper Sheet */}
      {isHer && activeHerUnit ? (
        <Modal
          visible
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setSelectedHerUnitKey(null)}
        >
          <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setSelectedHerUnitKey(null)}
            />
            <View
              style={[
                styles.subtopicSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.modalHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.modalKicker, { color: accentText }]}>
                    {activeHerUnit.shortLabel} · Unit {activeHerUnit.unitNumber} · {activeHerUnit.done}/{activeHerUnit.total}
                  </Text>
                  <Text style={[styles.modalTitle, { color: t.fg }]}>
                    {activeHerUnit.title}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedHerUnitKey(null)}
                  accessibilityRole="button"
                  style={[styles.closeBtn, { backgroundColor: t.plane }]}
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.subtopicBody}>
                <View style={[styles.subtopicCard, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  {activeHerUnit.items.map((it, idx) => (
                    <View
                      key={it.id}
                      style={[
                        styles.subtopicRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                        it.done && { backgroundColor: t.successSoft },
                      ]}
                    >
                      <MangaHandTick
                        checked={it.done}
                        tone="now"
                        size={24}
                        accessibilityLabel={`Toggle ${it.text}`}
                        onPress={() => handleToggle(it.id, it.done)}
                      />
                      <Pressable
                        onPress={() => handleToggle(it.id, it.done)}
                        onLongPress={() => {
                          if (it.customTarget) {
                            setSelectedHerUnitKey(null);
                            setCustomEditTarget(it.customTarget);
                            setCustomVisible(true);
                          }
                        }}
                        accessibilityRole="button"
                        style={styles.flex}
                      >
                        <Text
                          style={[
                            styles.subtopicText,
                            {
                              color: it.done ? t.inkMuted : t.fg,
                              textDecorationLine: it.done ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {it.text}
                        </Text>
                      </Pressable>
                      <LocalInkSlash
                        triggerKey={slashKeys[it.id] ?? 0}
                        surface={t.isDark ? 'dark' : 'light'}
                      />
                    </View>
                  ))}
                </View>
              </ScrollView>
              <View style={[styles.subtopicFooter, { borderTopColor: t.hairline }]}>
                <Pressable
                  onPress={() => {
                    const sub = activeHerUnit.shortLabel;
                    const uNum = activeHerUnit.unitNumber;
                    setSelectedHerUnitKey(null);
                    setCustomEditTarget(null);
                    setCustomDefaultSubject(sub);
                    setCustomDefaultUnit(uNum);
                    setCustomVisible(true);
                  }}
                  accessibilityRole="button"
                  style={[styles.footerOutlineBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
                >
                  <Plus size={15} color={t.fg} strokeWidth={2} />
                  <Text style={[styles.footerOutlineText, { color: t.fg }]}>Add topic</Text>
                </Pressable>
                {activeHerUnit.leftIds.length > 0 ? (
                  <Pressable
                    onPress={() => {
                      const ids = activeHerUnit.leftIds;
                      const label = `${activeHerUnit.shortLabel} Unit ${activeHerUnit.unitNumber}`;
                      setSelectedHerUnitKey(null);
                      openPlanFor(ids, label);
                    }}
                    accessibilityRole="button"
                    style={[styles.footerPrimaryBtn, { backgroundColor: accentFill }]}
                  >
                    <Text style={[styles.footerPrimaryText, { color: t.onFill }]}>
                      Plan this unit
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* His Chapter Detail Modal */}
      {!isHer && detailTopic ? (
        <Modal
          visible
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setDetailTopic(null)}
        >
          <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailTopic(null)} />
            <View
              style={[
                styles.detailSheet,
                {
                  backgroundColor: t.bgPaper,
                  borderTopColor: t.hairline,
                  paddingBottom: Math.max(insets.bottom, 16),
                },
              ]}
            >
              <View style={styles.handleRow}>
                <View style={[styles.handle, { backgroundColor: t.hairline }]} />
              </View>
              <View style={[styles.modalHead, { borderBottomColor: t.hairline }]}>
                <View style={styles.flex}>
                  <Text style={[styles.modalKicker, { color: accentText }]}>
                    {detailTopic.subject} · {detailTopic.moduleLabel}
                  </Text>
                  <Text style={[styles.modalTitle, { color: t.fg }]}>
                    {detailTopic.title}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setDetailTopic(null)}
                  accessibilityRole="button"
                  style={[styles.closeBtn, { backgroundColor: t.plane }]}
                >
                  <X size={20} color={t.fg} strokeWidth={2} />
                </Pressable>
              </View>
              <View style={styles.detailBody}>
                {detailTopic.exams.length > 0 ? (
                  <View style={styles.examChipsRow}>
                    {detailTopic.exams.map((ex) => (
                      <View key={ex} style={[styles.examChip, { backgroundColor: t.accentSoft }]}>
                        <Text style={[styles.examChipText, { color: accentText }]}>
                          {EXAM_CODE[ex]}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {detailTopic.beyondSyllabusNote ? (
                  <View
                    style={[
                      styles.noteBox,
                      { backgroundColor: t.plane, borderColor: t.hairline },
                    ]}
                  >
                    <Text style={[styles.noteBoxLabel, { color: t.inkMuted }]}>
                      Focus notes
                    </Text>
                    <Text style={[styles.noteBoxText, { color: t.fg }]}>
                      {detailTopic.beyondSyllabusNote}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.detailActions}>
                  <TactilePressable
                    onPress={() => {
                      const done = Boolean(doneById.get(detailTopic.id));
                      handleToggle(detailTopic.id, done);
                      setDetailTopic(null);
                    }}
                    style={[styles.footerPrimaryBtn, { backgroundColor: accentFill }]}
                  >
                    <Text style={[styles.footerPrimaryText, { color: t.onFill }]}>
                      {doneById.get(detailTopic.id) ? 'Mark not done' : 'Mark done'}
                    </Text>
                  </TactilePressable>
                  <Pressable
                    onPress={() => {
                      const tp = detailTopic;
                      setDetailTopic(null);
                      openPlanFor([tp.id], `Plan ${tp.title}`);
                    }}
                    accessibilityRole="button"
                    style={[styles.footerOutlineBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
                  >
                    <Text style={[styles.footerOutlineText, { color: t.fg }]}>
                      Plan chapter
                    </Text>
                  </Pressable>
                </View>
                {detailTopic.isCustom && detailTopic.customTarget ? (
                  <Pressable
                    onPress={() => {
                      const target = detailTopic.customTarget!;
                      setDetailTopic(null);
                      setCustomEditTarget(target);
                      setCustomVisible(true);
                    }}
                    accessibilityRole="button"
                    style={[styles.editCustomBtn, { borderColor: t.hairline, backgroundColor: t.plane }]}
                  >
                    <Text style={[styles.footerOutlineText, { color: t.fg }]}>
                      Edit custom topic
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}

      {/* Instant Search Modal */}
      <Modal
        visible={searchVisible}
        animationType="slide"
        onRequestClose={() => setSearchVisible(false)}
      >
        <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.searchHeader, { borderBottomColor: t.hairline }]}>
              <View style={[styles.searchInputWrap, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                <Search size={17} color={t.inkMuted} strokeWidth={2} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                  placeholder={isHer ? 'Search units or subtopics...' : 'Search chapters or notes...'}
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="search"
                  style={[styles.searchInput, { color: t.fg }]}
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery('')} accessibilityRole="button">
                    <X size={16} color={t.inkMuted} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable
                onPress={() => setSearchVisible(false)}
                accessibilityRole="button"
                style={styles.cancelSearchBtn}
              >
                <Text style={[styles.cancelSearchText, { color: accentText }]}>Close</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.searchResultsBody} keyboardShouldPersistTaps="handled">
              {!searchQuery.trim() ? (
                <Text style={[styles.searchHint, { color: t.inkMuted }]}>
                  Type any topic, unit, or keyword to jump straight to its page.
                </Text>
              ) : searchResults.length === 0 ? (
                <Text style={[styles.searchHint, { color: t.inkMuted }]}>
                  No matches for &ldquo;{searchQuery.trim()}&rdquo;.
                </Text>
              ) : (
                <View style={[styles.searchListCard, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                  {searchResults.map((res, idx) => (
                    <Pressable
                      key={res.id}
                      onPress={() => {
                        setSearchVisible(false);
                        jumpToPage(res.pageIdx);
                        if (res.herUnit) {
                          setSelectedHerUnitKey(res.herUnit);
                        } else if (res.hisTopic) {
                          setDetailTopic(res.hisTopic);
                        }
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.searchResultRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                      ]}
                    >
                      <Text
                        style={[
                          styles.searchResultTitle,
                          {
                            color: res.done ? t.inkMuted : t.fg,
                            textDecorationLine: res.done ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {res.title}
                      </Text>
                      <Text style={[styles.searchResultMeta, { color: t.inkMuted }]}>
                        {res.meta}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      <PlanTargetSheet
        visible={planVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        preselectedIds={planPreselectedIds}
        titleOverride={planTitle}
        onClose={() => setPlanVisible(false)}
      />

      <CustomTopicSheet
        visible={customVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        defaultSubject={customDefaultSubject}
        defaultUnit={
          typeof customDefaultUnit === 'number'
            ? `Unit ${customDefaultUnit}`
            : undefined
        }
        editTarget={customEditTarget}
        onClose={() => {
          setCustomVisible(false);
          setCustomEditTarget(null);
        }}
      />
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
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.2 },
  counterLine: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBarWrap: { paddingBottom: 10, gap: 8 },
  tabRow: { paddingHorizontal: GRID.outerMargin, gap: 8 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tabPillText: { fontFamily: FONTS.semibold, fontSize: 13 },
  tabPillCount: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  filterRow: { paddingHorizontal: GRID.outerMargin, gap: 6 },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: { fontFamily: FONTS.medium, fontSize: 12 },
  paperSheet: {
    flex: 1,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetProgressTrack: { height: 3, width: '100%' },
  sheetProgressFill: { height: 3 },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 24 },
  sheetMeta: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  planSheetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
  },
  planSheetText: { fontFamily: FONTS.semibold, fontSize: 13 },
  sheetBody: { padding: 14, gap: 16, paddingBottom: 24 },
  sheetEmpty: { paddingVertical: 32, alignItems: 'center' },
  sheetEmptyText: { fontFamily: FONTS.regular, fontSize: 14 },
  modBlock: { gap: 8 },
  modLabel: { fontFamily: FONTS.semibold, fontSize: 12, paddingHorizontal: 2 },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  unitCard: {
    width: '48.6%',
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  unitCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unitNumLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  unitFrac: { fontFamily: FONTS.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  unitCardTitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18, minHeight: 36 },
  miniBarTrack: { height: 3, borderRadius: 2, overflow: 'hidden' },
  miniBarFill: { height: 3, borderRadius: 2 },
  chapterTile: {
    width: '48.6%',
    position: 'relative',
    overflow: 'hidden',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  chapterTileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chapterTitle: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 18 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  subtopicSheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    maxHeight: '86%',
  },
  detailSheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
  },
  handleRow: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  handle: { width: 36, height: 4, borderRadius: RADIUS.pill },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  modalKicker: { fontFamily: FONTS.semibold, fontSize: 12, fontVariant: ['tabular-nums'] },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25, marginTop: 2 },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtopicBody: { padding: GRID.outerMargin, paddingBottom: 12 },
  subtopicCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  subtopicRow: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    minHeight: 54,
  },
  subtopicText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  subtopicFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  footerOutlineBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerOutlineText: { fontFamily: FONTS.medium, fontSize: 14 },
  footerPrimaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPrimaryText: { fontFamily: FONTS.semibold, fontSize: 14 },
  detailBody: { padding: GRID.outerMargin, gap: 12 },
  examChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  examChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  examChipText: { fontFamily: FONTS.semibold, fontSize: 12 },
  noteBox: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  noteBoxLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  noteBoxText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  detailActions: { flexDirection: 'row', gap: 10 },
  editCustomBtn: {
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15 },
  cancelSearchBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  cancelSearchText: { fontFamily: FONTS.semibold, fontSize: 15 },
  searchResultsBody: { padding: GRID.outerMargin, paddingBottom: 32 },
  searchHint: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  searchListCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchResultRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 2,
  },
  searchResultTitle: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20 },
  searchResultMeta: { fontFamily: FONTS.regular, fontSize: 12 },
});
