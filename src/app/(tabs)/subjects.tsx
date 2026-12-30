import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, Search, X } from 'lucide-react-native';
import { BoundBookShell, CelInkSlashText } from '../../components/book/BoundBookPrimitives';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import {
  CustomTopicSheet,
  type CustomTopicEditTarget,
} from '../../components/personal/CustomTopicSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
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
import { FONTS, GRID } from '../../theme/tokens';

const HIS_PAGE_SIZE = 15;

const HIS_SUBJECT_META: ReadonlyArray<{
  subject: TriExamSubject;
  code: string;
  tabColor: string;
  officialHeader: string;
}> = [
  { subject: 'Computers', code: 'CMP', tabColor: '#7B94EB', officialHeader: 'COMPUTER PROFICIENCY' },
  { subject: 'English', code: 'ENG', tabColor: '#8FC2DE', officialHeader: 'GENERAL ENGLISH' },
  { subject: 'GA & J&K UT', code: 'GA', tabColor: '#ECD074', officialHeader: 'J&K UT & GENERAL AWARENESS' },
  { subject: 'Reasoning', code: 'RSN', tabColor: '#EB97B2', officialHeader: 'GENERAL REASONING' },
  { subject: 'Quant & Maths', code: 'MTH', tabColor: '#A3CFA9', officialHeader: 'QUANTITATIVE APTITUDE' },
];

const HER_TAB_COLORS = ['#ECD074', '#EB97B2', '#8FC2DE', '#A3CFA9', '#C7B0E5'] as const;

interface SyllabusPageItem {
  id: string;
  title: string;
  sectionLabel: string;
  isCustom: boolean;
  customTarget?: CustomTopicEditTarget;
}

interface SyllabusPage {
  key: string;
  tabKey: string;
  title: string;
  officialTitle: string;
  subtitle: string;
  pageNumInGroup: number;
  pageCountInGroup: number;
  items: SyllabusPageItem[];
  subjectName: string;
}

interface IndexTab {
  key: string;
  code: string;
  color: string;
  firstPageIdx: number;
}

export default function SyllabusScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const syncCardsForTopicMastery = useWeeklyStore((s) => s.syncCardsForTopicMastery);
  const { todayIso } = useLiveCalendarDate();

  const [viewStyle, setViewStyle] = useState<'BOOKLET' | 'OFFICIAL'>('BOOKLET');
  const [pageIdx, setPageIdx] = useState(0);
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [customVisible, setCustomVisible] = useState(false);
  const [customEditTarget, setCustomEditTarget] = useState<CustomTopicEditTarget | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);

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
    setPageIdx(0);
    setSearchQuery('');
  }, [activeWorkspaceId, nursingSemester]);

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const { pages, tabs, totalDone, totalItems } = useMemo(() => {
    const builtPages: SyllabusPage[] = [];
    const builtTabs: IndexTab[] = [];
    let allDone = 0;
    let allTotal = 0;

    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      semSeed.courses.forEach((course, cIdx) => {
        const firstIdx = builtPages.length;
        builtTabs.push({
          key: course.courseCode,
          code: course.shortLabel.slice(0, 4).toUpperCase(),
          color: HER_TAB_COLORS[cIdx % HER_TAB_COLORS.length],
          firstPageIdx: firstIdx,
        });
        const unitCount = course.units.length;
        course.units.forEach((unit, uIdx) => {
          const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
          const items: SyllabusPageItem[] = rawTopics.map((txt, idx) => ({
            id: buildNursingAtomicTopicId(
              nursingSemester,
              course.courseCode,
              unit.unitNumber,
              idx + 1,
            ),
            title: cleanNursingTopicTitle(txt.trim()),
            sectionLabel: `UNIT ${unit.unitNumber}`,
            isCustom: false,
          }));
          // Include custom topics attached to this course & unit
          const customRows = canonicalTopics.filter((ct) => {
            if ((ct.is_custom ?? 0) !== 1) return false;
            const matchesCourse =
              ct.subject === course.shortLabel ||
              (ct.course_guidance && ct.course_guidance.includes(course.courseCode));
            if (!matchesCourse) return false;
            const mUnit = /Unit\s+(\d+)/i.exec(ct.pyq_frequency_label ?? '');
            return mUnit ? Number(mUnit[1]) === unit.unitNumber : false;
          });
          for (const ct of customRows) {
            items.push({
              id: ct.id,
              title: ct.title,
              sectionLabel: `UNIT ${unit.unitNumber}`,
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
          allTotal += items.length;
          allDone += items.filter((it) => doneById.get(it.id)).length;
          const cleanUTitle = cleanNursingUnitTitle(unit.title);
          builtPages.push({
            key: `${course.courseCode}_u${unit.unitNumber}`,
            tabKey: course.courseCode,
            title: `${course.shortLabel} · Unit ${unit.unitNumber}`,
            officialTitle: `${course.courseCode} · ${course.subjectName.toUpperCase()}`,
            subtitle: `${cleanUTitle} (${unit.hours} hrs)`,
            pageNumInGroup: uIdx + 1,
            pageCountInGroup: unitCount,
            items,
            subjectName: course.shortLabel,
          });
        });
      });
    } else {
      const hisCustom = canonicalTopics.filter(
        (ct) => (ct.is_custom ?? 0) === 1 && !ct.id.startsWith('cust_her_'),
      );
      HIS_SUBJECT_META.forEach((meta) => {
        const firstIdx = builtPages.length;
        builtTabs.push({
          key: meta.subject,
          code: meta.code,
          color: meta.tabColor,
          firstPageIdx: firstIdx,
        });
        const seedRows: SyllabusPageItem[] = TRI_EXAM_TOPICS.filter(
          (tp) => tp.subject === meta.subject,
        ).map((tp) => ({
          id: tp.id,
          title: tp.title,
          sectionLabel: tp.moduleLabel,
          isCustom: false,
        }));
        const customRows: SyllabusPageItem[] = hisCustom
          .filter((ct) => ct.subject === meta.subject)
          .map((ct) => ({
            id: ct.id,
            title: ct.title,
            sectionLabel: ct.pyq_frequency_label?.trim() || 'Custom',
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
          }));
        const allSubItems = [...seedRows, ...customRows];
        allTotal += allSubItems.length;
        allDone += allSubItems.filter((it) => doneById.get(it.id)).length;

        const chunks: SyllabusPageItem[][] = [];
        for (let i = 0; i < allSubItems.length; i += HIS_PAGE_SIZE) {
          chunks.push(allSubItems.slice(i, i + HIS_PAGE_SIZE));
        }
        chunks.forEach((chunk, cIdx) => {
          builtPages.push({
            key: `${meta.subject}_p${cIdx + 1}`,
            tabKey: meta.subject,
            title: meta.subject,
            officialTitle: meta.officialHeader,
            subtitle:
              chunks.length > 1
                ? `Official Syllabus · Part ${cIdx + 1} of ${chunks.length}`
                : `Official Syllabus · ${allSubItems.length} chapters`,
            pageNumInGroup: cIdx + 1,
            pageCountInGroup: chunks.length,
            items: chunk,
            subjectName: meta.subject,
          });
        });
      });
    }

    return { pages: builtPages, tabs: builtTabs, totalDone: allDone, totalItems: allTotal };
  }, [isHer, nursingSemester, canonicalTopics, doneById]);

  const safeIdx = Math.min(pageIdx, Math.max(0, pages.length - 1));
  const activePage = pages[safeIdx];
  const pageDoneCount = activePage
    ? activePage.items.filter((it) => doneById.get(it.id)).length
    : 0;
  const pageAllDone =
    Boolean(activePage && activePage.items.length > 0 && pageDoneCount === activePage.items.length);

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

  const goToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, idx));
    if (clamped !== safeIdx) {
      triggerHaptic('selection');
      setPageIdx(clamped);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{
      id: string;
      title: string;
      meta: string;
      done: boolean;
      targetPageIdx: number;
    }> = [];
    pages.forEach((pg, idx) => {
      for (const it of pg.items) {
        if (
          it.title.toLowerCase().includes(q) ||
          it.sectionLabel.toLowerCase().includes(q) ||
          pg.title.toLowerCase().includes(q)
        ) {
          hits.push({
            id: it.id,
            title: it.title,
            meta: `${pg.title} · p.${pg.pageNumInGroup}/${pg.pageCountInGroup}`,
            done: Boolean(doneById.get(it.id)),
            targetPageIdx: idx,
          });
        }
      }
    });
    return hits.slice(0, 40);
  }, [searchQuery, pages, doneById]);

  // Group items by sectionLabel when rendering Official Paper view
  const officialSections = useMemo(() => {
    if (!activePage) return [];
    const groups: Array<{ label: string; items: Array<SyllabusPageItem & { num: number }> }> = [];
    const byLabel = new Map<string, Array<SyllabusPageItem & { num: number }>>();
    activePage.items.forEach((it, idx) => {
      const entry = { ...it, num: (activePage.pageNumInGroup - 1) * HIS_PAGE_SIZE + idx + 1 };
      const existing = byLabel.get(it.sectionLabel);
      if (existing) {
        existing.push(entry);
      } else {
        const list = [entry];
        byLabel.set(it.sectionLabel, list);
        groups.push({ label: it.sectionLabel, items: list });
      }
    });
    return groups;
  }, [activePage]);

  const toRoman = (n: number): string => {
    const pairs: Array<[number, string]> = [
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let val = n;
    let out = '';
    for (const [num, sym] of pairs) {
      while (val >= num) {
        out += sym;
        val -= num;
      }
    }
    return out || String(n);
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Top bar: Title + Booklet/Official toggle + Search + Add */}
        <View style={[styles.topBar, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.pageHeading, { color: t.fg }]}>Syllabus</Text>
            <Text style={[styles.counterSub, { color: t.inkMuted }]}>
              {totalDone}/{totalItems} crossed off
            </Text>
          </View>
          <View style={[styles.viewToggle, { borderColor: t.fg }]}>
            {(['BOOKLET', 'OFFICIAL'] as const).map((mode) => {
              const sel = viewStyle === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => {
                    triggerHaptic('selection');
                    setViewStyle(mode);
                  }}
                  accessibilityRole="button"
                  style={[
                    styles.toggleCell,
                    { backgroundColor: sel ? accentFill : 'transparent' },
                  ]}
                >
                  <Text style={[styles.toggleText, { color: sel ? t.onFill : t.fg }]}>
                    {mode === 'BOOKLET' ? 'Book' : 'Paper'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => setSearchVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Search syllabus"
            style={styles.iconBtn}
          >
            <Search size={18} color={t.fg} strokeWidth={1.9} />
          </Pressable>
          <Pressable
            onPress={() => {
              setCustomEditTarget(null);
              setCustomVisible(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Add custom topic"
            style={styles.iconBtn}
          >
            <Plus size={19} color={t.fg} strokeWidth={2.1} />
          </Pressable>
        </View>

        {/* Main Flip-Book Area + Right-Edge Physical Index Tabs */}
        <View style={styles.bookArea}>
          <View style={styles.pageColumn}>
            {activePage ? (
              <>
                {/* Page Header (Booklet vs Official Authority Circular) */}
                {viewStyle === 'OFFICIAL' ? (
                  <View style={[styles.officialHeadBox, { borderColor: t.fg }]}>
                    <Text style={[styles.officialKicker, { color: accentText }]}>
                      {isHer ? `INC / UNIVERSITY · SEM ${nursingSemester}` : 'OFFICIAL SYLLABUS'}
                    </Text>
                    <Text style={[styles.officialTitle, { color: t.fg }]}>
                      {activePage.officialTitle}
                    </Text>
                    <Text style={[styles.officialSub, { color: t.inkMuted }]}>
                      {activePage.subtitle}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.bookletHead, { borderBottomColor: t.fg }]}>
                    <View style={styles.flex}>
                      <Text style={[styles.bookletTitle, { color: t.fg }]}>
                        {activePage.title}
                      </Text>
                      <Text style={[styles.bookletSub, { color: t.inkMuted }]}>
                        {activePage.subtitle}
                      </Text>
                    </View>
                    {pageAllDone && isHer ? (
                      <MangaHankoStamp size={24} color={t.isDark ? t.nowText : t.nowFill} />
                    ) : (
                      <Text style={[styles.pageFrac, { color: accentText }]}>
                        {pageDoneCount}/{activePage.items.length}
                      </Text>
                    )}
                  </View>
                )}

                {/* Zero-Scroll Printed Topic List (overflow ScrollView only as safety for tiny phones) */}
                <ScrollView
                  ref={scrollRef}
                  style={styles.flex}
                  contentContainerStyle={styles.listBody}
                  showsVerticalScrollIndicator={false}
                >
                  {viewStyle === 'BOOKLET'
                    ? activePage.items.map((it, idx) => {
                        const done = Boolean(doneById.get(it.id));
                        const displayNum = isHer
                          ? idx + 1
                          : (activePage.pageNumInGroup - 1) * HIS_PAGE_SIZE + idx + 1;
                        return (
                          <View
                            key={it.id}
                            style={[
                              styles.topicLine,
                              {
                                borderBottomColor: t.hairline,
                                backgroundColor: done ? t.successSoft : 'transparent',
                              },
                            ]}
                          >
                            <MangaHandTick
                              checked={done}
                              tone={isHer ? 'now' : 'action'}
                              size={20}
                              accessibilityLabel={`Toggle ${it.title}`}
                              onPress={() => handleToggle(it.id, done)}
                            />
                            <Text style={[styles.numLabel, { color: done ? accentText : t.inkMuted }]}>
                              {String(displayNum).padStart(2, '0')}
                            </Text>
                            <Pressable
                              onPress={() => handleToggle(it.id, done)}
                              onLongPress={() => {
                                if (it.customTarget) {
                                  setCustomEditTarget(it.customTarget);
                                  setCustomVisible(true);
                                }
                              }}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: done }}
                              style={styles.flex}
                            >
                              <CelInkSlashText
                                slashed={done}
                                color={done ? t.inkMuted : t.fg}
                                slashColor={accentText}
                                style={styles.topicText}
                              >
                                {it.title}
                              </CelInkSlashText>
                            </Pressable>
                            <LocalInkSlash
                              triggerKey={slashKeys[it.id] ?? 0}
                              surface={t.isDark ? 'dark' : 'light'}
                            />
                          </View>
                        );
                      })
                    : officialSections.map((sec, sIdx) => (
                        <View key={sec.label} style={styles.officialSec}>
                          <Text style={[styles.officialSecLabel, { color: t.fg, borderBottomColor: t.fg }]}>
                            {toRoman(sIdx + 1)}. {sec.label.toUpperCase()}
                          </Text>
                          {sec.items.map((it) => {
                            const done = Boolean(doneById.get(it.id));
                            return (
                              <Pressable
                                key={it.id}
                                onPress={() => handleToggle(it.id, done)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: done }}
                                style={[
                                  styles.officialLine,
                                  { borderBottomColor: t.hairline },
                                ]}
                              >
                                <Text style={[styles.officialNum, { color: done ? accentText : t.inkMuted }]}>
                                  {String(it.num).padStart(2, '0')}.
                                </Text>
                                <View style={styles.flex}>
                                  <CelInkSlashText
                                    slashed={done}
                                    color={done ? t.inkMuted : t.fg}
                                    slashColor={accentText}
                                    style={styles.officialTopicText}
                                  >
                                    {it.title}
                                  </CelInkSlashText>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                </ScrollView>

                {/* Crisp Flip-Book Folio Footer */}
                <View style={[styles.folioBar, { borderTopColor: t.fg }]}>
                  <Pressable
                    onPress={() => goToPage(safeIdx - 1)}
                    disabled={safeIdx <= 0}
                    accessibilityRole="button"
                    style={[styles.folioBtn, { opacity: safeIdx <= 0 ? 0.3 : 1 }]}
                  >
                    <Text style={[styles.folioBtnText, { color: t.fg }]}>← Prev</Text>
                  </Pressable>
                  <Text style={[styles.folioCenter, { color: t.inkMuted }]}>
                    Page {activePage.pageNumInGroup} / {activePage.pageCountInGroup}
                  </Text>
                  <Pressable
                    onPress={() => goToPage(safeIdx + 1)}
                    disabled={safeIdx >= pages.length - 1}
                    accessibilityRole="button"
                    style={[
                      styles.folioBtn,
                      { opacity: safeIdx >= pages.length - 1 ? 0.3 : 1 },
                    ]}
                  >
                    <Text style={[styles.folioBtnText, { color: t.fg }]}>Next →</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>

          {/* Right-Edge Colored Physical Index Tabs */}
          <View style={styles.tabsStrip}>
            {tabs.map((tb) => {
              const active = activePage?.tabKey === tb.key;
              return (
                <Pressable
                  key={tb.key}
                  onPress={() => goToPage(tb.firstPageIdx)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Jump to ${tb.code}`}
                  style={[
                    styles.indexTab,
                    {
                      backgroundColor: tb.color,
                      opacity: active ? 1 : 0.62,
                      paddingLeft: active ? 6 : 4,
                      borderColor: active ? '#111111' : 'rgba(0,0,0,0.22)',
                    },
                  ]}
                >
                  <Text style={styles.indexTabText}>{tb.code}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </BoundBookShell>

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
            <View style={[styles.searchHead, { borderBottomColor: t.fg }]}>
              <Search size={17} color={t.inkMuted} strokeWidth={1.9} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
                placeholder="Search any chapter or topic..."
                placeholderTextColor={t.inkMuted}
                returnKeyType="search"
                style={[styles.searchInput, { color: t.fg }]}
              />
              <Pressable onPress={() => setSearchVisible(false)} style={styles.iconBtn}>
                <X size={20} color={t.fg} strokeWidth={2} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) }}
              keyboardShouldPersistTaps="handled"
            >
              {searchQuery.trim() && searchResults.length === 0 ? (
                <Text style={[styles.searchEmpty, { color: t.inkMuted }]}>
                  No matches for &ldquo;{searchQuery.trim()}&rdquo;.
                </Text>
              ) : (
                searchResults.map((res) => (
                  <Pressable
                    key={res.id}
                    onPress={() => {
                      setSearchVisible(false);
                      goToPage(res.targetPageIdx);
                    }}
                    accessibilityRole="button"
                    style={[styles.searchRow, { borderBottomColor: t.hairline }]}
                  >
                    <Text
                      style={[
                        styles.searchTitle,
                        { color: res.done ? t.inkMuted : t.fg },
                      ]}
                    >
                      {res.title}
                    </Text>
                    <Text style={[styles.searchMeta, { color: t.inkMuted }]}>{res.meta}</Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      <CustomTopicSheet
        visible={customVisible}
        isHer={isHer}
        nursingSemester={nursingSemester}
        defaultSubject={activePage?.subjectName}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
    borderBottomWidth: 2,
    gap: 6,
  },
  pageHeading: { fontFamily: FONTS.bold, fontSize: 20 },
  counterSub: { fontFamily: FONTS.medium, fontSize: 11, fontVariant: ['tabular-nums'] },
  viewToggle: { flexDirection: 'row', borderWidth: 1.2 },
  toggleCell: { paddingHorizontal: 9, minHeight: 32, justifyContent: 'center' },
  toggleText: { fontFamily: FONTS.bold, fontSize: 11 },
  iconBtn: { width: 38, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  bookArea: { flex: 1, flexDirection: 'row' },
  pageColumn: { flex: 1, paddingLeft: 14 },
  bookletHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderBottomWidth: 1.5,
    gap: 8,
  },
  bookletTitle: { fontFamily: FONTS.bold, fontSize: 17 },
  bookletSub: { fontFamily: FONTS.regular, fontSize: 11 },
  pageFrac: { fontFamily: FONTS.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  officialHeadBox: {
    margin: 10,
    marginBottom: 4,
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 1,
  },
  officialKicker: { fontFamily: FONTS.bold, fontSize: 9.5, letterSpacing: 0.9 },
  officialTitle: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 18 },
  officialSub: { fontFamily: FONTS.medium, fontSize: 11 },
  listBody: { paddingBottom: 10 },
  topicLine: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 7,
    minHeight: 38,
    borderBottomWidth: 1,
  },
  numLabel: { fontFamily: FONTS.bold, fontSize: 10.5, width: 18, fontVariant: ['tabular-nums'] },
  topicText: { fontFamily: FONTS.medium, fontSize: 12.5, lineHeight: 16.5 },
  officialSec: { paddingHorizontal: 10, paddingTop: 8 },
  officialSecLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.7,
    paddingBottom: 3,
    borderBottomWidth: 1.2,
  },
  officialLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  officialNum: { fontFamily: FONTS.bold, fontSize: 11, width: 22, fontVariant: ['tabular-nums'] },
  officialTopicText: { fontFamily: FONTS.regular, fontSize: 12.5, lineHeight: 16.5 },
  folioBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    minHeight: 40,
    borderTopWidth: 1.5,
  },
  folioBtn: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 6 },
  folioBtnText: { fontFamily: FONTS.bold, fontSize: 12 },
  folioCenter: { fontFamily: FONTS.medium, fontSize: 11.5, fontVariant: ['tabular-nums'] },
  tabsStrip: {
    width: 30,
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
  },
  indexTab: {
    paddingVertical: 10,
    paddingRight: 4,
    borderWidth: 1,
    borderRightWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexTabText: {
    fontFamily: FONTS.bold,
    fontSize: 8.5,
    color: '#1A1A1A',
    letterSpacing: 0.4,
  },
  searchHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 54,
    borderBottomWidth: 1.5,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15 },
  searchEmpty: { padding: 20, fontFamily: FONTS.regular, fontSize: 14 },
  searchRow: { paddingHorizontal: GRID.outerMargin, paddingVertical: 12, borderBottomWidth: 1 },
  searchTitle: { fontFamily: FONTS.medium, fontSize: 14 },
  searchMeta: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
});
