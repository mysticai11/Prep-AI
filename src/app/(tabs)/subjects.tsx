import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarPlus, ChevronDown, ChevronRight, Search, X } from 'lucide-react-native';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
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
import { TRI_EXAM_TOPICS, type TriExamSubject } from '../../seeds/triExam/triExamSeed';
import { CustomTopicSheet, type CustomTopicEditTarget } from '../../components/personal/CustomTopicSheet';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const HIS_SUBJECT_TABS: Array<{ id: 'ALL' | TriExamSubject; label: string }> = [
  { id: 'ALL', label: 'ALL' },
  { id: 'Computers', label: 'COMP' },
  { id: 'English', label: 'ENG' },
  { id: 'GA & J&K UT', label: 'GA/J&K' },
  { id: 'Reasoning', label: 'REAS' },
  { id: 'Quant & Maths', label: 'MATHS' },
];

const HIS_EXAM_FILTERS: Array<{ id: 'ALL' | 'LEFT' | TriExamId; label: string }> = [
  { id: 'ALL', label: 'ALL EXAMS' },
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'CONST' },
  { id: 'LEFT', label: 'LEFT' },
];

const EXAM_CODE: Record<TriExamId, string> = {
  jkbank_ba: 'BA',
  jkssb_ja: 'JA',
  jkpsi: 'SI',
  jkp_constable: 'CONST',
};

const HIS_SUBJECT_ORDER: readonly TriExamSubject[] = [
  'Computers',
  'English',
  'GA & J&K UT',
  'Reasoning',
  'Quant & Maths',
];

/**
 * True One-Page Printed Paper Syllabus — Swiss Editorial + Coloured Manga Cel-Ink.
 * - Her: ALL official INC courses -> ALL 37 units -> EVERY official verbatim topic line visible & tickable right on ONE page.
 * - Him: ALL 120 un-mashed atomic topics grouped by Subject -> Module with inline subtopics, exam tags, block counts & 2026 traps right on ONE page.
 */
export default function SyllabusScreen() {
  const t = useTokens();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const showToastWithUndo = useExamStore((s) => s.showToastWithUndo);

  const [hisSubjectTab, setHisSubjectTab] = useState<'ALL' | TriExamSubject>('ALL');
  const [hisExamFilter, setHisExamFilter] = useState<'ALL' | 'LEFT' | TriExamId>('ALL');
  const [herCourseTab, setHerCourseTab] = useState<string>('ALL');
  const [herFilter, setHerFilter] = useState<'ALL' | 'UNIV' | 'INTERNAL' | 'LEFT'>('ALL');
  const [viewMode, setViewMode] = useState<'FULL' | 'BY_SUBJECT'>('FULL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});
  const [foldDone, setFoldDone] = useState(false);
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionYRef = useRef<Record<string, number>>({});
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [planVisible, setPlanVisible] = useState(false);
  const [planPreselectedIds, setPlanPreselectedIds] = useState<string[] | undefined>(undefined);
  const [planTitle, setPlanTitle] = useState<string | undefined>(undefined);
  const [customSheetVisible, setCustomSheetVisible] = useState(false);
  const [customEditTarget, setCustomEditTarget] = useState<CustomTopicEditTarget | null>(null);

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

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const { todayIso } = useLiveCalendarDate();
  const syncCardsForTopicMastery = useWeeklyStore((s) => s.syncCardsForTopicMastery);

  const handleToggle = (id: string, currentlyDone: boolean) => {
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
  };

  const toggleUnitCollapsed = (key: string) => {
    triggerHaptic('selection');
    setCollapsedUnits((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleSubjectExpanded = (key: string) => {
    triggerHaptic('selection');
    setExpandedSubjects((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const jumpToKey = (key: string) => {
    triggerHaptic('selection');
    setCollapsedUnits((prev) => (prev[key] ? { ...prev, [key]: false } : prev));
    const y = sectionYRef.current[key];
    if (typeof y === 'number') {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
    }
  };

  const openPlanFor = (ids: string[], title: string) => {
    triggerHaptic('selection');
    setPlanPreselectedIds(ids);
    setPlanTitle(title);
    setPlanVisible(true);
  };

  // ── HER: Full Official INC Semester Syllabus (all courses, all units, all real topic points) ──
  const herData = useMemo(() => {
    if (!isHer) return null;
    const semSeed = getNursingSemesterSeed(nursingSemester);
    let totalPoints = 0;
    let totalDone = 0;

    const courses = semSeed.courses
      .map((course) => {
        const isUniv = course.examType === 'UNIVERSITY_75';
        const units = course.units
          .map((unit) => {
            const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
            const items = rawTopics.map((text, idx) => {
              const id = buildNursingAtomicTopicId(
                nursingSemester,
                course.courseCode,
                unit.unitNumber,
                idx + 1,
              );
              const done = Boolean(doneById.get(id));
              return { id, text: cleanNursingTopicTitle(text.trim()), done, isCustom: false, ct: undefined as typeof canonicalTopics[number] | undefined };
            });
            // Merge custom topics belonging to this course + unit inline
            const customForUnit = canonicalTopics.filter((ct) => {
              if ((ct.is_custom ?? 0) !== 1) return false;
              const matchesCourse =
                ct.subject === course.shortLabel ||
                (ct.course_guidance && ct.course_guidance.includes(course.courseCode));
              if (!matchesCourse) return false;
              const matchesSem =
                ct.id.startsWith(`cust_her_s${nursingSemester}_`) ||
                (!/^cust_her_s\d+_/.test(ct.id) &&
                  (!ct.course_guidance || !/^SEM\s*\d+/i.test(ct.course_guidance) || new RegExp(`^SEM\\s*${nursingSemester}\\b`, 'i').test(ct.course_guidance)));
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
                ct,
              });
            }
            const unitDone = items.filter((i) => i.done).length;
            totalPoints += items.length;
            totalDone += unitDone;

            const cleanUTitle = cleanNursingUnitTitle(unit.title);
            const q = searchQuery.trim().toLowerCase();
            const visibleItems = items.filter((i) => {
              if ((herFilter === 'LEFT' || foldDone) && i.done) return false;
              if (q && !i.text.toLowerCase().includes(q) && !cleanUTitle.toLowerCase().includes(q)) return false;
              return true;
            });
            return {
              unitNumber: unit.unitNumber,
              title: cleanUTitle,
              hours: unit.hours,
              done: unitDone,
              total: items.length,
              items: visibleItems,
              leftIds: items.filter((i) => !i.done).map((i) => i.id),
            };
          })
          .filter((u) => u.items.length > 0);

        const cDone = course.units.reduce((acc, u) => {
          const rts = u.topics.length > 0 ? u.topics : [u.title];
          return (
            acc +
            rts.filter((_, idx) =>
              doneById.get(
                buildNursingAtomicTopicId(
                  nursingSemester,
                  course.courseCode,
                  u.unitNumber,
                  idx + 1,
                ),
              ),
            ).length
          );
        }, 0);
        const cTotal = course.units.reduce(
          (acc, u) => acc + (u.topics.length > 0 ? u.topics.length : 1),
          0,
        );

        return {
          courseCode: course.courseCode,
          shortLabel: course.shortLabel,
          subjectName: course.subjectName,
          paperLabel: course.paperBlueprintLabel,
          isUniv,
          stakeTag: isUniv ? '75M UNIV' : 'INTERNAL',
          done: cDone,
          total: cTotal,
          units,
        };
      })
      .filter((c) => {
        if (herCourseTab !== 'ALL' && c.shortLabel !== herCourseTab) return false;
        if (herFilter === 'UNIV' && !c.isUniv) return false;
        if (herFilter === 'INTERNAL' && c.isUniv) return false;
        return c.units.length > 0;
      });

    return {
      semLabel: semSeed.label,
      courseTabs: semSeed.courses.map((c) => c.shortLabel),
      courses,
      totalDone,
      totalPoints,
    };
  }, [isHer, nursingSemester, herCourseTab, herFilter, doneById, canonicalTopics, searchQuery, foldDone]);

  // ── HIM: Complete Un-Mashed 120-Topic 4-Exam Syllabus + Custom Topics ──
  const hisData = useMemo(() => {
    if (isHer) return null;
    const hisCustomTopics = canonicalTopics.filter(
      (ct) => (ct.is_custom ?? 0) === 1 && !ct.id.startsWith('cust_her_'),
    );
    const totalDone =
      TRI_EXAM_TOPICS.filter((tp) => doneById.get(tp.id)).length +
      hisCustomTopics.filter((ct) => doneById.get(ct.id)).length;
    const totalCount = TRI_EXAM_TOPICS.length + hisCustomTopics.length;

    const subjects = HIS_SUBJECT_ORDER.filter(
      (sub) => hisSubjectTab === 'ALL' || sub === hisSubjectTab,
    )
      .map((sub) => {
        const subSeed = TRI_EXAM_TOPICS.filter((tp) => tp.subject === sub);
        const subCustom = hisCustomTopics.filter((ct) => ct.subject === sub);
        const subAll = [
          ...subSeed.map((tp) => ({
            id: tp.id,
            subject: tp.subject,
            moduleLabel: tp.moduleLabel,
            title: tp.title,
            exams: tp.exams,
            estHours: tp.estHours,
            mathsHeroStatus: tp.mathsHeroStatus,
            beyondSyllabusNote: tp.beyondSyllabusNote,
            isCustom: false,
            ct: undefined as (typeof canonicalTopics)[number] | undefined,
          })),
          ...subCustom.map((ct) => {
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
              moduleLabel: ct.pyq_frequency_label?.trim() || 'Custom Topics',
              title: ct.title,
              exams: parsedExams,
              estHours: ct.est_hours || 0.75,
              mathsHeroStatus: undefined as (typeof TRI_EXAM_TOPICS)[number]['mathsHeroStatus'],
              beyondSyllabusNote: ct.trap_2026_note?.trim() || '',
              isCustom: true,
              ct,
            };
          }),
        ];

        const subDone = subAll.filter((tp) => doneById.get(tp.id)).length;
        const q = searchQuery.trim().toLowerCase();
        const filtered = subAll.filter((tp) => {
          if ((hisExamFilter === 'LEFT' || foldDone) && doneById.get(tp.id)) return false;
          if (
            hisExamFilter !== 'ALL' &&
            hisExamFilter !== 'LEFT' &&
            tp.exams.length > 0 &&
            !tp.exams.includes(hisExamFilter)
          ) {
            return false;
          }
          if (
            q &&
            !tp.title.toLowerCase().includes(q) &&
            !tp.moduleLabel.toLowerCase().includes(q) &&
            !tp.beyondSyllabusNote.toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });

        const moduleOrder: string[] = [];
        const byModule = new Map<string, typeof filtered>();
        for (const tp of filtered) {
          if (!byModule.has(tp.moduleLabel)) {
            byModule.set(tp.moduleLabel, []);
            moduleOrder.push(tp.moduleLabel);
          }
          byModule.get(tp.moduleLabel)!.push(tp);
        }

        const modules = moduleOrder.map((mLabel) => {
          const topics = byModule.get(mLabel)!;
          const allInMod = subAll.filter((tp) => tp.moduleLabel === mLabel);
          return {
            label: mLabel,
            done: allInMod.filter((tp) => doneById.get(tp.id)).length,
            total: allInMod.length,
            leftIds: allInMod.filter((tp) => !doneById.get(tp.id)).map((tp) => tp.id),
            topics,
          };
        });

        return {
          subject: sub,
          done: subDone,
          total: subAll.length,
          modules,
          canPlan: sub === 'Computers' || sub === 'English' || sub === 'GA & J&K UT',
        };
      })
      .filter((s) => s.modules.length > 0);

    return { subjects, totalDone, totalCount };
  }, [isHer, hisSubjectTab, hisExamFilter, doneById, canonicalTopics, searchQuery, foldDone]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      {/* Swiss-Manga Masthead */}
      <View style={[styles.masthead, { borderBottomColor: t.fg }]}>
        <View style={styles.mastheadTop}>
          <View>
            <Text style={[styles.pageTitle, { color: t.fg }]}>
              {isHer ? `SEM ${nursingSemester} SYLLABUS` : 'SYLLABUS'}
            </Text>
            <Text style={[styles.counterLine, { color: t.inkMuted }]}>
              {isHer
                ? `${herData?.totalDone ?? 0} / ${herData?.totalPoints ?? 0} OFFICIAL POINTS DONE`
                : `${hisData?.totalDone ?? 0} / ${hisData?.totalCount ?? 0} TOPICS DONE · 4 EXAMS`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setCustomEditTarget(null);
                setCustomSheetVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.makePlanBtn, { backgroundColor: t.plane, borderWidth: 1.5, borderColor: t.fg }]}
            >
              <Text style={[styles.makePlanText, { color: t.fg }]}>+ TOPIC</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setPlanPreselectedIds(undefined);
                setPlanTitle('MAKE A PLAN');
                setPlanVisible(true);
              }}
              accessibilityRole="button"
              style={[styles.makePlanBtn, { backgroundColor: accentFill }]}
            >
              <CalendarPlus size={14} color={t.onFill} strokeWidth={2.2} />
              <Text style={[styles.makePlanText, { color: t.onFill }]}>MAKE PLAN</Text>
            </Pressable>
          </View>
        </View>
      </View>
      <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

      {/* Fast Subject Jump Bar + 2-Way View Mode Toggle + Collapsible Search */}
      <View style={[styles.tabStripWrap, { borderBottomColor: t.hairline }]}>
        <View style={styles.viewModeRow}>
          <View style={[styles.viewSeg, { borderColor: t.fg }]}>
            {(['FULL', 'BY_SUBJECT'] as const).map((mode) => {
              const sel = viewMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => {
                    triggerHaptic('selection');
                    setViewMode(mode);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sel }}
                  style={[
                    styles.viewSegBtn,
                    { backgroundColor: sel ? accentFill : t.plane },
                  ]}
                >
                  <Text style={[styles.viewSegText, { color: sel ? t.onFill : t.fg }]}>
                    {mode === 'FULL' ? 'FULL PAGE' : 'BY SUBJECT'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setFoldDone((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: foldDone }}
            style={[
              styles.foldDoneBtn,
              {
                borderColor: foldDone ? accentFill : t.fg,
                backgroundColor: foldDone ? t.accentSoft : t.plane,
              },
            ]}
          >
            <Text style={[styles.miniFilterText, { color: foldDone ? accentText : t.fg }]}>
              {foldDone ? 'SHOW DONE' : 'FOLD DONE'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              triggerHaptic('selection');
              setSearchOpen((v) => {
                if (v && searchQuery) setSearchQuery('');
                return !v;
              });
            }}
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search syllabus'}
            style={[
              styles.searchIconBtn,
              {
                borderColor: searchOpen || searchQuery ? accentFill : t.fg,
                backgroundColor: searchOpen || searchQuery ? accentFill : t.plane,
              },
            ]}
          >
            {searchOpen ? (
              <X size={18} color={t.onFill} strokeWidth={2.2} />
            ) : (
              <Search size={18} color={searchQuery ? t.onFill : t.fg} strokeWidth={2.2} />
            )}
          </Pressable>
        </View>

        {searchOpen || searchQuery ? (
          <View style={[styles.searchRow, { borderColor: t.fg, backgroundColor: t.bg }]}>
            <Search size={15} color={t.inkMuted} strokeWidth={2} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus={searchOpen && !searchQuery}
              placeholder={isHer ? 'Search units or topics...' : 'Search chapters or subtopics...'}
              placeholderTextColor={t.inkMuted}
              returnKeyType="search"
              style={[styles.searchInput, { color: t.fg }]}
            />
            {searchQuery ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear syllabus search"
                style={styles.clearSearchBtn}
              >
                <X size={16} color={t.fg} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {viewMode === 'FULL' ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabStrip}
            >
              {isHer && herData
                ? ['ALL', ...herData.courseTabs].map((tab) => {
                    const sel = herCourseTab === tab;
                    return (
                      <Pressable
                        key={tab}
                        onPress={() => {
                          triggerHaptic('selection');
                          setHerCourseTab(tab);
                        }}
                        style={[
                          styles.tabBox,
                          {
                            backgroundColor: sel ? accentFill : t.plane,
                            borderColor: sel ? accentFill : t.fg,
                          },
                        ]}
                      >
                        <Text style={[styles.tabBoxText, { color: sel ? t.onFill : t.fg }]}>
                          {tab.toUpperCase()}
                        </Text>
                      </Pressable>
                    );
                  })
                : HIS_SUBJECT_TABS.map((tab) => {
                    const sel = hisSubjectTab === tab.id;
                    return (
                      <Pressable
                        key={tab.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setHisSubjectTab(tab.id);
                        }}
                        style={[
                          styles.tabBox,
                          {
                            backgroundColor: sel ? accentFill : t.plane,
                            borderColor: sel ? accentFill : t.fg,
                          },
                        ]}
                      >
                        <Text style={[styles.tabBoxText, { color: sel ? t.onFill : t.fg }]}>
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterStrip}
            >
              {isHer
                ? (
                    [
                      { id: 'ALL', label: 'ALL UNITS' },
                      { id: 'UNIV', label: '75M UNIV' },
                      { id: 'INTERNAL', label: 'INTERNAL' },
                      { id: 'LEFT', label: 'LEFT ONLY' },
                    ] as const
                  ).map((f) => {
                    const sel = herFilter === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setHerFilter(f.id);
                        }}
                        style={[
                          styles.miniFilter,
                          {
                            borderColor: sel ? accentText : t.hairline,
                            backgroundColor: sel ? t.accentSoft : 'transparent',
                          },
                        ]}
                      >
                        <Text style={[styles.miniFilterText, { color: sel ? accentText : t.inkMuted }]}>
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })
                : HIS_EXAM_FILTERS.map((f) => {
                    const sel = hisExamFilter === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setHisExamFilter(f.id);
                        }}
                        style={[
                          styles.miniFilter,
                          {
                            borderColor: sel ? accentText : t.hairline,
                            backgroundColor: sel ? t.accentSoft : 'transparent',
                          },
                        ]}
                      >
                        <Text style={[styles.miniFilterText, { color: sel ? accentText : t.inkMuted }]}>
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
            </ScrollView>

            {/* Quick-jump rail for active single Her course */}
            {isHer && herData && herCourseTab !== 'ALL' && herData.courses[0]?.units.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterStrip}
              >
                {herData.courses[0].units.map((u) => {
                  const uKey = `${herData.courses[0].courseCode}_u${u.unitNumber}`;
                  return (
                    <Pressable
                      key={uKey}
                      onPress={() => jumpToKey(uKey)}
                      accessibilityRole="button"
                      style={[styles.jumpUnitPill, { borderColor: t.fg, backgroundColor: t.plane }]}
                    >
                      <Text style={[styles.jumpUnitText, { color: t.fg }]}>U{u.unitNumber}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </>
        ) : null}
      </View>

      {/* TWO-MODE SYLLABUS: FULL PAGE (all topics visible, collapsible units) OR BY SUBJECT (collapsed subject cards) */}
      <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.pageContent}>
        {(isHer && herData && herData.courses.length === 0) ||
        (!isHer && hisData && hisData.subjects.length === 0) ? (
          <View style={[styles.emptyBox, { borderColor: t.fg, backgroundColor: t.plane }]}>
            <Text style={[styles.emptyTitle, { color: t.fg }]}>
              {searchQuery ? 'NO MATCHES' : 'ALL CAUGHT UP'}
            </Text>
            <Text style={[styles.emptySub, { color: t.inkMuted }]}>
              {searchQuery
                ? 'Try a shorter keyword or clear your search filter.'
                : 'Every topic in this view is already checked off.'}
            </Text>
          </View>
        ) : null}
        {isHer && herData
          ? herData.courses.map((course) => {
              const isSubjectOpen = viewMode === 'FULL' || Boolean(expandedSubjects[course.courseCode]);
              return (
              <View key={course.courseCode} style={[styles.coursePanel, { borderColor: t.fg }]}>
                <Pressable
                  onPress={viewMode === 'BY_SUBJECT' ? () => toggleSubjectExpanded(course.courseCode) : undefined}
                  accessibilityRole={viewMode === 'BY_SUBJECT' ? 'button' : 'header'}
                  style={[styles.courseHead, { backgroundColor: t.plane, borderBottomColor: isSubjectOpen ? t.fg : 'transparent' }]}
                >
                  {viewMode === 'BY_SUBJECT' ? (
                    isSubjectOpen ? (
                      <ChevronDown size={18} color={t.fg} strokeWidth={2.2} />
                    ) : (
                      <ChevronRight size={18} color={t.fg} strokeWidth={2.2} />
                    )
                  ) : null}
                  <View style={styles.flex}>
                    <View style={styles.courseTitleRow}>
                      <Text style={[styles.courseTitle, { color: t.fg }]}>
                        {course.subjectName.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.courseMeta, { color: t.inkMuted }]}>
                      {course.courseCode} · {course.stakeTag} · {course.paperLabel}
                    </Text>
                  </View>
                  <Text style={[styles.courseNum, { color: accentText }]}>
                    {course.done}/{course.total}
                  </Text>
                </Pressable>

                {isSubjectOpen ? course.units.map((unit) => {
                  const uKey = `${course.courseCode}_u${unit.unitNumber}`;
                  const isFolded = Boolean(collapsedUnits[uKey]);
                  return (
                  <View
                    key={uKey}
                    onLayout={(e) => {
                      sectionYRef.current[uKey] = e.nativeEvent.layout.y;
                    }}
                  >
                    <View
                      style={[
                        styles.unitBar,
                        { backgroundColor: t.wash, borderBottomColor: t.hairline, borderTopColor: t.fg },
                      ]}
                    >
                      <Pressable
                        onPress={() => toggleUnitCollapsed(uKey)}
                        accessibilityRole="button"
                        style={styles.unitFoldTap}
                      >
                        <Text style={[styles.foldGlyph, { color: t.fg }]}>
                          {isFolded ? '[+]' : '[−]'}
                        </Text>
                        <View style={styles.flex}>
                          <Text style={[styles.unitTitle, { color: t.fg }]}>
                            UNIT {unit.unitNumber} · {unit.title.toUpperCase()}
                          </Text>
                          <Text style={[styles.unitMeta, { color: t.inkMuted }]}>
                            {unit.hours}H · {unit.done}/{unit.total} POINTS
                          </Text>
                        </View>
                      </Pressable>
                      {unit.leftIds.length > 0 ? (
                        <Pressable
                          onPress={() =>
                            openPlanFor(
                              unit.leftIds,
                              `${course.shortLabel} U${unit.unitNumber}`,
                            )
                          }
                          accessibilityRole="button"
                          style={[styles.planUnitBtn, { borderColor: accentFill }]}
                        >
                          <Text style={[styles.planUnitText, { color: accentText }]}>
                            + PLAN UNIT
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {!isFolded ? unit.items.map((item, idx) => (
                      <View
                        key={item.id}
                        style={[
                          styles.pointRow,
                          idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                          item.done && { backgroundColor: t.successSoft },
                        ]}
                      >
                        <MangaHandTick
                          checked={item.done}
                          tone="now"
                          size={24}
                          accessibilityLabel={`Toggle ${item.text}`}
                          onPress={() => handleToggle(item.id, item.done)}
                        />
                        <Pressable
                          onPress={() => {
                            if (item.isCustom && item.ct) {
                              setCustomEditTarget({
                                id: item.ct.id,
                                subject: item.ct.subject,
                                unitOrModuleLabel: item.ct.pyq_frequency_label ?? `Unit ${unit.unitNumber} · ${unit.title}`,
                                title: item.ct.title,
                                note: item.ct.trap_2026_note ?? undefined,
                                mins: Math.round((item.ct.est_hours || 0.75) * 60),
                                courseGuidance: item.ct.course_guidance,
                              });
                              setCustomSheetVisible(true);
                              return;
                            }
                            handleToggle(item.id, item.done);
                          }}
                          style={styles.pointBody}
                        >
                          <Text
                            style={[
                              styles.pointText,
                              {
                                color: item.done ? t.inkMuted : t.fg,
                                textDecorationLine: item.done ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {item.text}
                          </Text>
                          {item.isCustom ? (
                            <Text style={[styles.unitMeta, { color: accentText }]}>
                              CUSTOM · TAP TO EDIT
                            </Text>
                          ) : null}
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            openPlanFor(
                              [item.id],
                              item.done ? `REVISE: ${item.text}` : `PLAN: ${item.text}`,
                            )
                          }
                          accessibilityRole="button"
                          accessibilityLabel={item.done ? `Revise ${item.text}` : `Plan ${item.text}`}
                          style={styles.rowIconAction}
                        >
                          <CalendarPlus size={18} color={accentText} strokeWidth={1.9} />
                        </Pressable>
                        <LocalInkSlash
                          triggerKey={slashKeys[item.id] ?? 0}
                          surface={t.isDark ? 'dark' : 'light'}
                        />
                      </View>
                    )) : null}
                  </View>
                  );
                }) : null}
              </View>
              );
            })
          : hisData?.subjects.map((sub) => {
              const isSubjectOpen = viewMode === 'FULL' || Boolean(expandedSubjects[sub.subject]);
              return (
              <View key={sub.subject} style={[styles.coursePanel, { borderColor: t.fg }]}>
                <Pressable
                  onPress={viewMode === 'BY_SUBJECT' ? () => toggleSubjectExpanded(sub.subject) : undefined}
                  accessibilityRole={viewMode === 'BY_SUBJECT' ? 'button' : 'header'}
                  style={[styles.courseHead, { backgroundColor: t.plane, borderBottomColor: isSubjectOpen ? t.fg : 'transparent' }]}
                >
                  {viewMode === 'BY_SUBJECT' ? (
                    isSubjectOpen ? (
                      <ChevronDown size={18} color={t.fg} strokeWidth={2.2} />
                    ) : (
                      <ChevronRight size={18} color={t.fg} strokeWidth={2.2} />
                    )
                  ) : null}
                  <View style={styles.flex}>
                    <Text style={[styles.courseTitle, { color: t.fg }]}>
                      {sub.subject.toUpperCase()}
                    </Text>
                    <Text style={[styles.courseMeta, { color: t.inkMuted }]}>
                      {sub.canPlan
                        ? 'SELF-STUDY · TAP CALENDAR ICON TO PLAN'
                        : 'TRACKED BY DAILY CLASS LOG'}
                    </Text>
                  </View>
                  <Text style={[styles.courseNum, { color: accentText }]}>
                    {sub.done}/{sub.total}
                  </Text>
                </Pressable>

                {isSubjectOpen ? sub.modules.map((mod) => {
                  const mKey = `${sub.subject}_${mod.label}`;
                  const isFolded = Boolean(collapsedUnits[mKey]);
                  return (
                  <View key={mKey}>
                    <View
                      style={[
                        styles.unitBar,
                        { backgroundColor: t.wash, borderBottomColor: t.hairline, borderTopColor: t.fg },
                      ]}
                    >
                      <Pressable
                        onPress={() => toggleUnitCollapsed(mKey)}
                        accessibilityRole="button"
                        style={styles.unitFoldTap}
                      >
                        <Text style={[styles.foldGlyph, { color: t.fg }]}>
                          {isFolded ? '[+]' : '[−]'}
                        </Text>
                        <Text style={[styles.unitTitle, { color: t.fg, flex: 1 }]}>
                          {mod.label.toUpperCase()}
                        </Text>
                      </Pressable>
                      <Text style={[styles.unitMeta, { color: t.inkMuted }]}>
                        {mod.done}/{mod.total}
                      </Text>
                      {sub.canPlan && mod.leftIds.length > 0 ? (
                        <Pressable
                          onPress={() => openPlanFor(mod.leftIds, `${sub.subject} · ${mod.label}`)}
                          accessibilityRole="button"
                          style={[styles.planUnitBtn, { borderColor: accentFill }]}
                        >
                          <Text style={[styles.planUnitText, { color: accentText }]}>
                            + PLAN
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {!isFolded ? mod.topics.map((tp, idx) => {
                      const done = Boolean(doneById.get(tp.id));
                      const blocks = Math.max(1, Math.round(tp.estHours / 0.75));
                      const is2026 =
                        tp.beyondSyllabusNote.includes('[2026]') ||
                        tp.beyondSyllabusNote.includes('2026');
                      return (
                        <View
                          key={tp.id}
                          style={[
                            styles.hisTopicRow,
                            idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                            done && { backgroundColor: t.successSoft },
                          ]}
                        >
                          <View style={styles.hisTickAlign}>
                            <MangaHandTick
                              checked={done}
                              tone="action"
                              size={26}
                              accessibilityLabel={`Toggle ${tp.title}`}
                              onPress={() => handleToggle(tp.id, done)}
                            />
                          </View>
                          <Pressable
                            onPress={() => {
                              if (tp.isCustom && tp.ct) {
                                setCustomEditTarget({
                                  id: tp.ct.id,
                                  subject: tp.ct.subject,
                                  unitOrModuleLabel: tp.moduleLabel,
                                  title: tp.ct.title,
                                  note: tp.ct.trap_2026_note ?? undefined,
                                  mins: Math.round((tp.ct.est_hours || 0.75) * 60),
                                  courseGuidance: tp.ct.course_guidance,
                                });
                                setCustomSheetVisible(true);
                                return;
                              }
                              handleToggle(tp.id, done);
                            }}
                            style={styles.hisTopicBody}
                          >
                            <Text
                              style={[
                                styles.hisTopicTitle,
                                {
                                  color: done ? t.inkMuted : t.fg,
                                  textDecorationLine: done ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {tp.title}
                            </Text>
                            <View style={styles.tagsRow}>
                              <Text style={[styles.blockMeta, { color: accentText }]}>
                                {blocks}×45M
                              </Text>
                              {tp.exams.map((ex) => (
                                <View
                                  key={ex}
                                  style={[styles.codeTag, { borderColor: t.hairline }]}
                                >
                                  <Text style={[styles.codeTagText, { color: t.inkMuted }]}>
                                    {EXAM_CODE[ex]}
                                  </Text>
                                </View>
                              ))}
                              {tp.isCustom ? (
                                <View style={[styles.codeTag, { borderColor: accentFill }]}>
                                  <Text style={[styles.codeTagText, { color: accentText }]}>
                                    CUSTOM
                                  </Text>
                                </View>
                              ) : null}
                              {tp.mathsHeroStatus === 'COVERED' ? (
                                <View style={[styles.codeTag, { borderColor: accentFill }]}>
                                  <Text style={[styles.codeTagText, { color: accentText }]}>
                                    MH
                                  </Text>
                                </View>
                              ) : tp.mathsHeroStatus === 'BEYOND_MH' ? (
                                <View style={[styles.codeTag, { borderColor: t.nowFill }]}>
                                  <Text style={[styles.codeTagText, { color: t.nowText }]}>
                                    SI ADV
                                  </Text>
                                </View>
                              ) : null}
                              {is2026 ? (
                                <View style={[styles.codeTag, { borderColor: t.nowFill }]}>
                                  <Text style={[styles.codeTagText, { color: t.nowText }]}>
                                    2026
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                            {tp.beyondSyllabusNote ? (
                              <Text style={[styles.subtopicsLine, { color: t.inkMuted }]}>
                                {tp.beyondSyllabusNote}
                              </Text>
                            ) : null}
                          </Pressable>
                          {sub.canPlan || tp.mathsHeroStatus === 'BEYOND_MH' ? (
                            <Pressable
                              onPress={() =>
                                openPlanFor(
                                  [tp.id],
                                  done ? `REVISE: ${tp.title}` : `PLAN: ${tp.title}`,
                                )
                              }
                              accessibilityRole="button"
                              accessibilityLabel={done ? `Revise ${tp.title}` : `Plan ${tp.title}`}
                              style={styles.rowIconAction}
                            >
                              <CalendarPlus size={18} color={accentText} strokeWidth={1.9} />
                            </Pressable>
                          ) : null}
                          <LocalInkSlash
                            triggerKey={slashKeys[tp.id] ?? 0}
                            surface={t.isDark ? 'dark' : 'light'}
                          />
                        </View>
                      );
                    }) : null}
                  </View>
                  );
                }) : null}
              </View>
              );
            })}
      </ScrollView>

      <PlanTargetSheet
        visible={planVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        preselectedIds={planPreselectedIds}
        titleOverride={planTitle}
        onClose={() => setPlanVisible(false)}
        onBuilt={({ dayCount, cardCount }) => {
          showToastWithUndo(`Plan built: ${cardCount} tasks across ${dayCount} days`);
        }}
      />

      <CustomTopicSheet
        visible={customSheetVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        editTarget={customEditTarget}
        onClose={() => {
          setCustomSheetVisible(false);
          setCustomEditTarget(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  masthead: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 10,
    borderBottomWidth: 2,
  },
  mastheadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: 0.6,
  },
  counterLine: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  makePlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  makePlanText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  tabStripWrap: { borderBottomWidth: 1, paddingVertical: 8, gap: 6 },
  viewModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: GRID.outerMargin,
  },
  viewSeg: {
    flex: 1,
    flexDirection: 'row',
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  viewSegBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSegText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
  foldDoneBtn: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIconBtn: {
    width: 44,
    minHeight: 40,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpUnitPill: {
    minWidth: 38,
    minHeight: 34,
    paddingHorizontal: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpUnitText: { fontFamily: FONTS.condensed, fontSize: 14, letterSpacing: 0.4 },
  unitFoldTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
  },
  foldGlyph: { fontFamily: FONTS.condensed, fontSize: 15, width: 22 },
  rowIconAction: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hisTickAlign: { marginTop: -6 },
  tabStrip: { paddingHorizontal: GRID.outerMargin, gap: 6 },
  tabBox: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBoxText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  filterStrip: { paddingHorizontal: GRID.outerMargin, gap: 6 },
  miniFilter: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniFilterText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: GRID.outerMargin,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    minHeight: 44,
  },
  searchInput: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, paddingVertical: 6 },
  clearSearchBtn: { width: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { borderWidth: 1.5, padding: 18, gap: 4 },
  emptyTitle: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.5 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  pageContent: {
    padding: GRID.outerMargin,
    gap: 18,
    paddingBottom: 40,
  },
  coursePanel: { borderWidth: 1.5, overflow: 'hidden' },
  courseHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    gap: 10,
  },
  courseTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  courseTitle: { fontFamily: FONTS.condensed, fontSize: 20, lineHeight: 23, letterSpacing: 0.4 },
  courseMeta: { fontFamily: FONTS.semibold, fontSize: 11, marginTop: 2 },
  courseNum: {
    fontFamily: FONTS.condensed,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  unitBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    gap: 8,
  },
  unitTitle: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.4 },
  unitMeta: { fontFamily: FONTS.semibold, fontSize: 10, letterSpacing: 0.4, marginTop: 1, fontVariant: ['tabular-nums'] },
  planUnitBtn: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planUnitText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
    minHeight: 46,
    position: 'relative',
    overflow: 'hidden',
  },
  pointBody: { flex: 1, paddingVertical: 10 },
  pointText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20 },
  hisTopicRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingRight: 10,
    paddingVertical: 8,
    gap: 2,
    position: 'relative',
    overflow: 'hidden',
  },
  hisTopicBody: { flex: 1, gap: 4, paddingTop: 6 },
  hisTopicTitle: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 20 },
  tagsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  blockMeta: { fontFamily: FONTS.bold, fontSize: 10, fontVariant: ['tabular-nums'], marginRight: 2 },
  codeTag: { borderWidth: 1, paddingHorizontal: 5, paddingVertical: 1 },
  codeTagText: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.4 },
  subtopicsLine: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 17 },
});
