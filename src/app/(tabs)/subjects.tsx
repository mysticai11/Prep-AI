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
import {
  BoundBookShell,
  VerticalKuonSeal,
} from '../../components/book/BoundBookPrimitives';
import { LocalInkSlash } from '../../components/LocalInkSlash';
import { MangaHandTick } from '../../components/manga/MangaHandTick';
import { MangaHankoStamp } from '../../components/manga/MangaHankoStamp';
import { MangaHalftoneBand } from '../../components/manga/MangaPrimitives';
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

const HIS_SUBJECT_META: ReadonlyArray<{
  subject: TriExamSubject;
  tabLabel: string;
  officialHeader: string;
}> = [
  { subject: 'Computers', tabLabel: 'Computers', officialHeader: 'COMPUTER PROFICIENCY' },
  { subject: 'English', tabLabel: 'English', officialHeader: 'GENERAL ENGLISH' },
  { subject: 'GA & J&K UT', tabLabel: 'GA & J&K', officialHeader: 'J&K UT & GENERAL AWARENESS' },
  { subject: 'Reasoning', tabLabel: 'Reasoning', officialHeader: 'GENERAL REASONING' },
  { subject: 'Quant & Maths', tabLabel: 'Maths', officialHeader: 'QUANTITATIVE APTITUDE' },
];

interface SheetItem {
  id: string;
  title: string;
  subject: string;
  mins: number;
  isCustom: boolean;
  customTarget?: CustomTopicEditTarget;
}

interface SheetSection {
  key: string;
  title: string;
  items: SheetItem[];
}

interface SubjectSheet {
  key: string;
  tabLabel: string;
  officialHeader: string;
  sections: SheetSection[];
  done: number;
  total: number;
}

/**
 * Printed Manga-Index Syllabus Sheet:
 * - Clean horizontal scrollable top subject tabs (ZERO wrapped vertical side tabs!)
 * - Sharp 0dp subject masthead with whisper Ben-Day halftone strip
 * - Continuous single-sheet open paper (ZERO Page 1/15 pagination, ZERO card boxes!)
 * - Strict `!seedIds.has(...)` deduplication so Nursing topics NEVER render 2×
 * - Physical `済`/`花` Hanko stamp slam on every completed Module / Unit header
 */
export default function SyllabusScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicLearned = useExamStore((s) => s.toggleTopicLearned);
  const logExternalStudyBlock = useExamStore((s) => s.logExternalStudyBlock);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const triggerSakuga = useSakugaStore((s) => s.trigger);
  const syncCardsForTopicMastery = useWeeklyStore((s) => s.syncCardsForTopicMastery);
  const { todayIso } = useLiveCalendarDate();

  const [activeTabKey, setActiveTabKey] = useState<string>('');
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [slashKeys, setSlashKeys] = useState<Record<string, number>>({});
  const [stampKeys, setStampKeys] = useState<Record<string, number>>({});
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

  const doneById = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const ct of canonicalTopics) {
      map.set(ct.id, ct.mastery_status === 'SOLID');
    }
    return map;
  }, [canonicalTopics]);

  const { sheets, totalDone, totalItems } = useMemo(() => {
    const built: SubjectSheet[] = [];
    let allDone = 0;
    let allTotal = 0;

    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      const seedIds = new Set<string>();
      const preCustom = canonicalTopics.filter((ct) => (ct.is_custom ?? 0) === 1);

      for (const course of semSeed.courses) {
        const sections: SheetSection[] = [];
        let sDone = 0;
        let sTotal = 0;

        for (const unit of course.units) {
          const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
          const items: SheetItem[] = rawTopics.map((txt, idx) => {
            const id = buildNursingAtomicTopicId(
              nursingSemester,
              course.courseCode,
              unit.unitNumber,
              idx + 1,
            );
            seedIds.add(id);
            return {
              id,
              title: cleanNursingTopicTitle(txt.trim()),
              subject: course.shortLabel,
              mins: 35,
              isCustom: false,
            };
          });
          sTotal += items.length;
          sDone += items.filter((it) => doneById.get(it.id)).length;
          sections.push({
            key: `${course.courseCode}_u${unit.unitNumber}`,
            title: `UNIT ${unit.unitNumber} · ${cleanNursingUnitTitle(unit.title).toUpperCase()}`,
            items,
          });
        }

        // Strict !seedIds.has(...) guard so legacy poisoned rows NEVER duplicate!
        const courseCustom = preCustom.filter(
          (ct) =>
            !seedIds.has(ct.id) &&
            (ct.subject === course.shortLabel ||
              (ct.course_guidance && ct.course_guidance.includes(course.courseCode))),
        );
        for (const ct of courseCustom) {
          const mUnit = /Unit\s+(\d+)/i.exec(ct.pyq_frequency_label ?? '');
          const targetKey = mUnit ? `${course.courseCode}_u${Number(mUnit[1])}` : null;
          const customItem: SheetItem = {
            id: ct.id,
            title: ct.title,
            subject: ct.subject,
            mins: Math.round((ct.est_hours || 0.5) * 60),
            isCustom: true,
            customTarget: {
              id: ct.id,
              title: ct.title,
              subject: ct.subject,
              unitOrModuleLabel: ct.pyq_frequency_label?.trim() || 'Custom',
              mins: Math.round((ct.est_hours || 0.5) * 60),
              note: ct.trap_2026_note ?? undefined,
              courseGuidance: ct.course_guidance,
            },
          };
          const sec = targetKey ? sections.find((s) => s.key === targetKey) : null;
          if (sec) {
            sec.items.push(customItem);
          } else {
            let customSec = sections.find((s) => s.key === `${course.courseCode}_custom`);
            if (!customSec) {
              customSec = {
                key: `${course.courseCode}_custom`,
                title: 'CUSTOM TOPICS',
                items: [],
              };
              sections.push(customSec);
            }
            customSec.items.push(customItem);
          }
          sTotal += 1;
          if (doneById.get(ct.id)) sDone += 1;
        }

        allDone += sDone;
        allTotal += sTotal;
        built.push({
          key: course.courseCode,
          tabLabel: course.shortLabel,
          officialHeader: `${course.courseCode} · ${course.subjectName.toUpperCase()}`,
          sections,
          done: sDone,
          total: sTotal,
        });
      }
    } else {
      const seedIds = new Set(TRI_EXAM_TOPICS.map((tp) => tp.id));
      const customRows = canonicalTopics.filter(
        (ct) =>
          (ct.is_custom ?? 0) === 1 &&
          !ct.id.startsWith('cust_her_') &&
          !seedIds.has(ct.id),
      );

      for (const meta of HIS_SUBJECT_META) {
        const sectionMap = new Map<string, SheetItem[]>();
        const seedItems = TRI_EXAM_TOPICS.filter((tp) => tp.subject === meta.subject);
        for (const tp of seedItems) {
          const list = sectionMap.get(tp.moduleLabel) ?? [];
          list.push({
            id: tp.id,
            title: tp.title,
            subject: tp.subject,
            mins: tp.recommendedMins,
            isCustom: false,
          });
          sectionMap.set(tp.moduleLabel, list);
        }
        for (const ct of customRows.filter((c) => c.subject === meta.subject)) {
          const mod = ct.pyq_frequency_label?.trim() || 'Custom';
          const list = sectionMap.get(mod) ?? [];
          list.push({
            id: ct.id,
            title: ct.title,
            subject: ct.subject,
            mins: Math.round((ct.est_hours || 0.75) * 60),
            isCustom: true,
            customTarget: {
              id: ct.id,
              title: ct.title,
              subject: ct.subject,
              unitOrModuleLabel: mod,
              mins: Math.round((ct.est_hours || 0.75) * 60),
              note: ct.trap_2026_note ?? undefined,
              courseGuidance: ct.course_guidance,
            },
          });
          sectionMap.set(mod, list);
        }

        const sections: SheetSection[] = [...sectionMap.entries()].map(([mod, items], idx) => ({
          key: `${meta.subject}_${idx}`,
          title: mod.toUpperCase(),
          items,
        }));
        const sTotal = sections.reduce((sum, s) => sum + s.items.length, 0);
        const sDone = sections.reduce(
          (sum, s) => sum + s.items.filter((it) => doneById.get(it.id)).length,
          0,
        );
        allDone += sDone;
        allTotal += sTotal;

        built.push({
          key: meta.subject,
          tabLabel: meta.tabLabel,
          officialHeader: `${meta.officialHeader} · ${sTotal} SUBTOPICS`,
          sections,
          done: sDone,
          total: sTotal,
        });
      }
    }

    return { sheets: built, totalDone: allDone, totalItems: allTotal };
  }, [isHer, nursingSemester, canonicalTopics, doneById]);

  useEffect(() => {
    if (!activeTabKey || !sheets.some((s) => s.key === activeTabKey)) {
      setActiveTabKey(sheets[0]?.key ?? '');
    }
  }, [sheets, activeTabKey, activeWorkspaceId, nursingSemester]);

  const activeSheet = sheets.find((s) => s.key === activeTabKey) ?? sheets[0];

  const handleToggle = useCallback(
    (item: SheetItem, section: SheetSection, currentlyDone: boolean) => {
      const nextDone = !currentlyDone;
      toggleTopicLearned(item.id);
      syncCardsForTopicMastery(item.id, todayIso, nextDone);

      // Track deterministic daily syllabus block so His Today ("Logged in Syllabus today") stays live!
      const blockId = `syl_${item.id}_${todayIso}`;
      if (nextDone) {
        logExternalStudyBlock({
          id: blockId,
          subject: item.subject,
          title: item.title,
          mins: item.mins || 30,
          topicId: item.id,
          completedAtDateIso: todayIso,
        });
        triggerHaptic('success');
        const nonce = Date.now();
        setSlashKeys((prev) => ({ ...prev, [item.id]: nonce }));
        // Check if this tick just completed the entire section/unit!
        const secDoneAfter = section.items.every((it) =>
          it.id === item.id ? true : Boolean(doneById.get(it.id)),
        );
        if (secDoneAfter) {
          setStampKeys((prev) => ({ ...prev, [section.key]: nonce }));
          triggerSakuga({
            kind: 'BLOCK_DONE',
            nonce,
          });
        }
      } else {
        removeExternalStudyBlock(blockId);
        triggerHaptic('selection');
      }
    },
    [
      toggleTopicLearned,
      syncCardsForTopicMastery,
      logExternalStudyBlock,
      removeExternalStudyBlock,
      todayIso,
      doneById,
      triggerSakuga,
      isHer,
    ],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ item: SheetItem; section: SheetSection; sheet: SubjectSheet }> = [];
    for (const sh of sheets) {
      for (const sec of sh.sections) {
        for (const it of sec.items) {
          if (
            it.title.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q) ||
            sh.tabLabel.toLowerCase().includes(q)
          ) {
            hits.push({ item: it, section: sec, sheet: sh });
          }
        }
      }
    }
    return hits.slice(0, 60);
  }, [searchQuery, sheets]);

  let runningNum = 1;

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: t.bg }]}>
      <BoundBookShell>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.flex}>
            <Text style={[styles.title, { color: t.fg }]}>SYLLABUS</Text>
            <Text style={[styles.sub, { color: t.inkMuted }]}>
              {totalDone} / {totalItems} DONE · {isHer ? `SEM ${nursingSemester}` : 'ATOMIC 2026'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <VerticalKuonSeal />
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setSearchVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Search syllabus"
              style={styles.iconBtn}
            >
              <Search size={19} color={t.fg} strokeWidth={2} />
            </Pressable>
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setCustomEditTarget(null);
                setCustomVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Add custom topic"
              style={styles.iconBtn}
            >
              <Plus size={21} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        {/* Clean Horizontal Scrollable Top Subject Tabs (ZERO wrapped side tabs!) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.tabsStrip,
            { borderBottomColor: t.fg, backgroundColor: t.bg },
          ]}
          style={styles.tabsScroll}
        >
          {sheets.map((sh) => {
            const act = sh.key === activeSheet?.key;
            return (
              <Pressable
                key={sh.key}
                onPress={() => {
                  triggerHaptic('selection');
                  setActiveTabKey(sh.key);
                  scrollRef.current?.scrollTo({ y: 0, animated: false });
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: act }}
                style={[
                  styles.tabPill,
                  act && { borderBottomWidth: 3.5, borderBottomColor: accentFill },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: act ? accentText : t.inkMuted },
                  ]}
                  numberOfLines={1}
                >
                  {sh.tabLabel.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Continuous Single-Sheet Printed Manga-Index Paper */}
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[
            styles.sheetContent,
            { paddingBottom: Math.max(insets.bottom, 28) + 20 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {activeSheet ? (
            <>
              {/* Sharp 0dp Subject Masthead Panel */}
              <View style={[styles.masthead, { borderColor: t.fg, backgroundColor: t.bgSubtle }]}>
                <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.16} />
                <View style={styles.mastheadBody}>
                  <Text style={[styles.mastheadTitle, { color: t.fg }]}>
                    {activeSheet.officialHeader}
                  </Text>
                  <Text style={[styles.mastheadFrac, { color: accentText }]}>
                    {activeSheet.done}/{activeSheet.total}
                  </Text>
                </View>
              </View>

              {activeSheet.sections.map((sec) => {
                const secDone = sec.items.filter((it) => doneById.get(it.id)).length;
                const secAllDone = sec.items.length > 0 && secDone === sec.items.length;
                return (
                  <View key={sec.key} style={styles.sectionWrap}>
                    <View style={[styles.sectionHead, { borderBottomColor: t.fg }]}>
                      <View style={styles.flex}>
                        <Text style={[styles.sectionTitle, { color: accentText }]}>
                          {sec.title}
                        </Text>
                      </View>
                      {secAllDone ? (
                        <MangaHankoStamp
                          variant={isHer ? 'her' : 'his'}
                          color={accentFill}
                          size={24}
                          animateSlam={Boolean(stampKeys[sec.key])}
                          slamKey={stampKeys[sec.key]}
                        />
                      ) : (
                        <Text style={[styles.secCount, { color: t.inkMuted }]}>
                          {secDone}/{sec.items.length}
                        </Text>
                      )}
                    </View>

                    {sec.items.map((item) => {
                      const done = Boolean(doneById.get(item.id));
                      const numLabel = String(runningNum++).padStart(2, '0');
                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.itemRow,
                            { borderBottomColor: t.hairline },
                          ]}
                        >
                          {slashKeys[item.id] ? (
                            <LocalInkSlash triggerKey={slashKeys[item.id]} surface={t.isDark ? 'dark' : 'light'} />
                          ) : null}
                          <Text
                            style={[
                              styles.itemNum,
                              { color: done ? accentText : t.inkMuted },
                            ]}
                          >
                            {numLabel}
                          </Text>
                          <Pressable
                            onPress={() => {
                              if (item.isCustom && item.customTarget) {
                                setCustomEditTarget(item.customTarget);
                                setCustomVisible(true);
                              } else {
                                handleToggle(item, sec, done);
                              }
                            }}
                            onLongPress={() => {
                              if (item.isCustom && item.customTarget) {
                                setCustomEditTarget(item.customTarget);
                                setCustomVisible(true);
                              }
                            }}
                            style={styles.itemBody}
                          >
                            <Text
                              style={[
                                styles.itemTitle,
                                {
                                  color: done ? t.inkMuted : t.fg,
                                  textDecorationLine: done ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {item.title}
                            </Text>
                            {item.isCustom ? (
                              <Text style={[styles.customTag, { color: accentText }]}>
                                CUSTOM · TAP TO EDIT
                              </Text>
                            ) : null}
                          </Pressable>
                          <MangaHandTick
                            checked={done}
                            tone={isHer ? 'now' : 'action'}
                            size={22}
                            accessibilityLabel={`Toggle ${item.title}`}
                            onPress={() => handleToggle(item, sec, done)}
                          />
                        </View>
                      );
                    })}
                  </View>
                );
              })}

              <Text style={[styles.sheetFoot, { color: t.inkMuted }]}>
                Continuous printed sheet · scroll straight through
              </Text>
            </>
          ) : null}
        </ScrollView>

        {/* Search Modal */}
        <Modal
          visible={searchVisible}
          animationType="slide"
          onRequestClose={() => setSearchVisible(false)}
        >
          <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
            <BoundBookShell>
              <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              >
                <View style={[styles.header, { borderBottomColor: t.fg }]}>
                  <Text style={[styles.title, { color: t.fg }]}>SEARCH SYLLABUS</Text>
                  <Pressable
                    onPress={() => setSearchVisible(false)}
                    accessibilityRole="button"
                    accessibilityLabel="Close search"
                    style={styles.iconBtn}
                  >
                    <X size={22} color={t.fg} strokeWidth={2.2} />
                  </Pressable>
                </View>

                <View style={[styles.searchRow, { borderBottomColor: t.fg, backgroundColor: t.plane }]}>
                  <Search size={16} color={t.inkMuted} strokeWidth={2} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    autoFocus
                    placeholder="Find any chapter or subtopic..."
                    placeholderTextColor={t.inkMuted}
                    style={[styles.searchInput, { color: t.fg }]}
                  />
                  {searchQuery ? (
                    <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
                      <X size={16} color={t.fg} strokeWidth={2} />
                    </Pressable>
                  ) : null}
                </View>

                <ScrollView
                  contentContainerStyle={[
                    styles.searchList,
                    { paddingBottom: Math.max(insets.bottom, 24) + 12 },
                  ]}
                  keyboardShouldPersistTaps="handled"
                >
                  {searchQuery.trim() && searchResults.length === 0 ? (
                    <Text style={[styles.emptySearch, { color: t.inkMuted }]}>
                      No matching subtopics found.
                    </Text>
                  ) : null}
                  {searchResults.map(({ item, section, sheet }) => {
                    const done = Boolean(doneById.get(item.id));
                    return (
                      <View
                        key={item.id}
                        style={[styles.itemRow, { borderBottomColor: t.hairline }]}
                      >
                        <Pressable
                          onPress={() => handleToggle(item, section, done)}
                          style={styles.itemBody}
                        >
                          <Text
                            style={[
                              styles.itemTitle,
                              {
                                color: done ? t.inkMuted : t.fg,
                                textDecorationLine: done ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {item.title}
                          </Text>
                          <Text style={[styles.searchMeta, { color: t.inkMuted }]}>
                            {sheet.tabLabel.toUpperCase()} · {section.title}
                          </Text>
                        </Pressable>
                        <MangaHandTick
                          checked={done}
                          tone={isHer ? 'now' : 'action'}
                          size={22}
                          accessibilityLabel={`Toggle ${item.title}`}
                          onPress={() => handleToggle(item, section, done)}
                        />
                      </View>
                    );
                  })}
                </ScrollView>
              </KeyboardAvoidingView>
            </BoundBookShell>
          </SafeAreaView>
        </Modal>

        <CustomTopicSheet
          visible={customVisible}
          isHer={isHer}
          nursingSemester={nursingSemester}
          editTarget={customEditTarget}
          defaultSubject={isHer ? activeSheet?.tabLabel : activeSheet?.key}
          onClose={() => {
            setCustomVisible(false);
            setCustomEditTarget(null);
          }}
        />
      </BoundBookShell>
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
    paddingLeft: GRID.outerMargin + 4,
    paddingRight: GRID.outerMargin - 4,
    minHeight: 62,
    paddingVertical: 10,
    borderBottomWidth: 2,
    gap: 8,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 30, lineHeight: 33, letterSpacing: 0.7 },
  sub: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, fontVariant: ['tabular-nums'], marginTop: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  iconBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabsScroll: { flexGrow: 0 },
  tabsStrip: {
    flexDirection: 'row',
    paddingHorizontal: GRID.outerMargin,
    borderBottomWidth: 1.5,
    gap: 4,
  },
  tabPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -1.5,
  },
  tabText: {
    fontFamily: FONTS.condensed,
    fontSize: 15,
    letterSpacing: 0.8,
  },
  sheetContent: {
    paddingTop: 12,
  },
  masthead: {
    marginHorizontal: GRID.outerMargin,
    borderWidth: 2,
    marginBottom: 6,
  },
  mastheadBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  mastheadTitle: {
    flex: 1,
    fontFamily: FONTS.condensed,
    fontSize: 17,
    letterSpacing: 0.6,
  },
  mastheadFrac: {
    fontFamily: FONTS.condensed,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  sectionWrap: { marginTop: 14 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: GRID.outerMargin,
    paddingBottom: 6,
    borderBottomWidth: 2,
    gap: 8,
  },
  sectionTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 15,
    letterSpacing: 0.8,
  },
  secCount: {
    fontFamily: FONTS.condensed,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: GRID.outerMargin + 2,
    paddingRight: GRID.outerMargin - 8,
    minHeight: 50,
    borderBottomWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    gap: 10,
  },
  itemNum: {
    width: 24,
    fontFamily: FONTS.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  itemBody: {
    flex: 1,
    paddingVertical: 10,
    gap: 2,
  },
  itemTitle: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  customTag: {
    fontFamily: FONTS.bold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  sheetFoot: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 20,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 48,
    borderBottomWidth: 1.5,
  },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 15, minHeight: 44 },
  searchList: { paddingTop: 4 },
  searchMeta: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  emptySearch: { fontFamily: FONTS.regular, fontSize: 14, padding: 20, textAlign: 'center' },
});
