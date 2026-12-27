import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { OutlineButton, PrimaryButton } from '../primitives';
import {
  buildMicroTargetBlocks,
  type SyllabusSearchHit,
} from '../../core/syllabusSearchTarget';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { addDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { parseStringList } from '../../core/trustAudit';
import type { NursingSemesterNumber } from '../../seeds/nursing/incBscNursingCurriculum';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

const DURATION_OPTIONS = [30, 45, 60, 90] as const;
const SPREAD_OPTIONS = [1, 2, 3, 5, 7, 14] as const;

export function MicroTargetSearchModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const createMicroTargetFromSearch = useExamStore((s) => s.createMicroTargetFromSearch);
  const createExamMilestone = useExamStore((s) => s.createExamMilestone);

  const [step, setStep] = useState<1 | 2>(1);
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});
  const [selectedMap, setSelectedMap] = useState<Record<string, SyllabusSearchHit>>({});
  const [minsPerItem, setMinsPerItem] = useState<number>(45);
  const [spreadDays, setSpreadDays] = useState<number>(1);
  const [saveAsTest, setSaveAsTest] = useState(false);
  const [testTitle, setTestTitle] = useState('');

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const wsProfile = useMemo(
    () => parseWorkspaceProfile(ws?.profile_json, ws?.typing_benchmark_wpm),
    [ws?.profile_json, ws?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(wsProfile);
  const activeNursingSem = (wsProfile.nursingSemester ?? 3) as NursingSemesterNumber;

  const activeTopics = useMemo(() => {
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linked.has(ct.id) && ct.skipped !== 1)
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const tp of activeTopics) set.add(tp.subject);
    return ['ALL', ...Array.from(set)];
  }, [activeTopics]);

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tokens = q.length > 0 ? q.split(/\s+/).filter(Boolean) : [];
    return activeTopics.filter((tp) => {
      if (subjectFilter !== 'ALL' && tp.subject !== subjectFilter) return false;
      if (tokens.length === 0) return true;
      const subs = parseStringList(tp.subtopics_json).join(' ');
      const hay = `${tp.subject} ${tp.title} ${subs}`.toLowerCase();
      return tokens.every((tk) => hay.includes(tk));
    });
  }, [activeTopics, subjectFilter, query]);

  const selectedList = useMemo(() => Object.values(selectedMap), [selectedMap]);
  const unitCount = selectedList.filter((x) => x.kind === 'TOPIC').length;
  const subCount = selectedList.filter((x) => x.kind === 'SUBTOPIC').length;

  const previewBlocks = useMemo(
    () =>
      buildMicroTargetBlocks({
        selections: selectedList,
        startDayIndex: todayDayIndex,
        spreadDays,
        minsPerItem,
      }),
    [selectedList, todayDayIndex, spreadDays, minsPerItem],
  );

  const previewByDay = useMemo(() => {
    const map = new Map<number, typeof previewBlocks>();
    for (const b of previewBlocks) {
      const arr = map.get(b.dayIndex) ?? [];
      arr.push(b);
      map.set(b.dayIndex, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [previewBlocks]);

  const toggleWholeUnit = (tp: (typeof activeTopics)[number]) => {
    Haptics.selectionAsync().catch(() => undefined);
    const key = `t_${tp.id}`;
    const subs = parseStringList(tp.subtopics_json);
    const doneSubs = parseStringList(tp.subtopics_done_json);
    const isDone = subs.length > 0 ? doneSubs.length >= subs.length : tp.mastery_status === 'SOLID';
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        // Clear individual subtopics of this unit if whole unit is ticked
        for (const k of Object.keys(next)) {
          if (k.startsWith(`s_${tp.id}_`)) delete next[k];
        }
        const remainingSubtopics = subs.filter((s) => !doneSubs.includes(s));
        next[key] = {
          key,
          kind: 'TOPIC',
          topicId: tp.id,
          subject: tp.subject,
          topicTitle: tp.title,
          remainingSubtopics: remainingSubtopics.length > 0 ? remainingSubtopics : subs,
          isDone,
          estHours: tp.est_hours,
        };
      }
      return next;
    });
  };

  const toggleSubtopic = (
    tp: (typeof activeTopics)[number],
    sub: string,
    subIdx: number,
  ) => {
    Haptics.selectionAsync().catch(() => undefined);
    const key = `s_${tp.id}_${subIdx}`;
    const doneSubs = new Set(parseStringList(tp.subtopics_done_json));
    setSelectedMap((prev) => {
      const next = { ...prev };
      // If whole unit was checked, uncheck it so only selected subtopics remain
      delete next[`t_${tp.id}`];
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = {
          key,
          kind: 'SUBTOPIC',
          topicId: tp.id,
          subject: tp.subject,
          topicTitle: tp.title,
          subtopic: sub,
          isDone: doneSubs.has(sub),
          estHours: Math.max(0.5, Math.round((tp.est_hours / Math.max(1, parseStringList(tp.subtopics_json).length)) * 10) / 10),
        };
      }
      return next;
    });
  };

  const resetAll = () => {
    setStep(1);
    setQuery('');
    setSubjectFilter('ALL');
    setSelectedMap({});
    setSpreadDays(1);
    setMinsPerItem(45);
    setSaveAsTest(false);
    setTestTitle('');
  };

  const requestClose = () => {
    if (selectedList.length > 0) {
      showKuonAlert(
        'Discard selection?',
        `You have ${selectedList.length} item${selectedList.length === 1 ? '' : 's'} selected.`,
        [
          { text: 'Keep editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => {
              resetAll();
              onClose();
            },
          },
        ],
      );
      return;
    }
    resetAll();
    onClose();
  };

  const handleCreateSchedule = () => {
    if (selectedList.length === 0) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

    const addedCount = createMicroTargetFromSearch({
      selections: selectedList,
      spreadDays,
      minsPerItem,
    });

    if (saveAsTest && isNursing) {
      const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;
      const examDate = addDays(todayIso, Math.max(1, spreadDays));
      const uniqueTopicIds = Array.from(new Set(selectedList.map((s) => s.topicId)));
      createExamMilestone({
        title: testTitle.trim() || `Study Target (${spreadDays}d)`,
        kind: spreadDays <= 2 ? 'CLASS_TEST' : 'PRE_SEM',
        examDate,
        unitTopicIds: uniqueTopicIds,
        dailyMins: minsPerItem * Math.max(1, Math.ceil(selectedList.length / spreadDays)),
        semester: activeNursingSem,
      });
    }

    const goToday = spreadDays <= 1;
    resetAll();
    onClose();

    showKuonAlert(
      'Schedule created',
      `Added ${addedCount} study block${addedCount === 1 ? '' : 's'} ${goToday ? 'to Today' : `across ${spreadDays} days`}.`,
      [
        { text: 'Stay here', style: 'cancel' },
        {
          text: goToday ? 'Open Today' : 'Open Plan',
          onPress: () => {
            if (goToday) {
              setSelectedDayIndex(todayDayIndex);
              router.push('/');
            } else {
              router.push('/(tabs)/plan');
            }
          },
        },
      ],
    );
  };

  const summaryParts: string[] = [];
  if (unitCount > 0) summaryParts.push(`${unitCount} unit${unitCount === 1 ? '' : 's'}`);
  if (subCount > 0) summaryParts.push(`${subCount} subtopic${subCount === 1 ? '' : 's'}`);
  const selectionSummary =
    summaryParts.length > 0 ? summaryParts.join(' + ') : 'Nothing selected yet';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={requestClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          {step === 2 ? (
            <Pressable
              onPress={() => setStep(1)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back to topic selection"
              style={styles.iconBtn}
            >
              <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
            </Pressable>
          ) : null}
          <View style={styles.flex1}>
            <Text style={[TYPE.screenTitle, { color: t.fg }]}>
              {step === 1 ? 'PLAN STUDY' : 'SET DAYS'}
            </Text>
            <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 2 }]}>
              {step === 1
                ? 'STEP 1 OF 2 · PICK UNITS OR HALF-UNITS'
                : `STEP 2 OF 2 · ${selectionSummary.toUpperCase()}`}
            </Text>
          </View>
          <Pressable
            onPress={requestClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close study planner"
            style={styles.iconBtn}
          >
            <X size={22} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>

        {step === 1 ? (
          <>
            {/* Search Input */}
            <View style={[styles.searchWrap, { borderBottomColor: t.hairline }]}>
              <Search size={18} strokeWidth={2} color={t.inkMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
                placeholder="Search unit, topic, or subtopic..."
                placeholderTextColor={t.inkMuted}
                style={[styles.searchInput, { color: t.fg }]}
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery('')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <X size={18} strokeWidth={2} color={t.inkMuted} />
                </Pressable>
              ) : null}
            </View>

            {/* Subject Filter Chips */}
            <ScrollView
              horizontal
              style={{ flexGrow: 0, flexShrink: 0 }}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.filterRow, { borderBottomColor: t.hairline }]}
            >
              {subjects.map((sub) => {
                const active = subjectFilter === sub;
                return (
                  <Pressable
                    key={sub}
                    onPress={() => setSubjectFilter(sub)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? t.actionFill : t.controlOutline,
                        backgroundColor: active ? t.actionFill : t.bg,
                      },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                      {sub === 'ALL' ? 'All subjects' : sub}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Units & Expandable Subtopics List */}
            <ScrollView style={styles.flex1} contentContainerStyle={styles.list}>
              {filteredTopics.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={[TYPE.body, { color: t.fg }]}>No matching units found</Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4, marginBottom: 14 }]}>
                    Try another keyword or clear your search filter.
                  </Text>
                  <OutlineButton
                    label="Clear search"
                    onPress={() => {
                      setQuery('');
                      setSubjectFilter('ALL');
                    }}
                  />
                </View>
              ) : (
                filteredTopics.map((tp) => {
                  const subs = parseStringList(tp.subtopics_json);
                  const wholeChecked = Boolean(selectedMap[`t_${tp.id}`]);
                  const pickedSubsCount = subs.filter((_, idx) =>
                    Boolean(selectedMap[`s_${tp.id}_${idx}`]),
                  ).length;
                  const isOpen =
                    Boolean(expandedTopicIds[tp.id]) ||
                    (query.trim().length > 0 && subs.length > 0);

                  return (
                    <View
                      key={tp.id}
                      style={[
                        styles.unitBlock,
                        {
                          borderBottomColor: t.hairline,
                          backgroundColor: wholeChecked ? t.plane : t.bg,
                        },
                      ]}
                    >
                      <View style={styles.unitHeader}>
                        <Pressable
                          onPress={() => toggleWholeUnit(tp)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: wholeChecked }}
                          accessibilityLabel={`Select full ${tp.title}`}
                          style={styles.unitMainTap}
                        >
                          <View
                            style={[
                              styles.checkSq,
                              {
                                borderColor: wholeChecked
                                  ? t.actionFill
                                  : pickedSubsCount > 0
                                    ? t.nowFill
                                    : t.controlOutline,
                                backgroundColor: wholeChecked
                                  ? t.actionFill
                                  : 'transparent',
                              },
                            ]}
                          >
                            {wholeChecked ? (
                              <Check size={13} strokeWidth={2.8} color={t.onFill} />
                            ) : pickedSubsCount > 0 ? (
                              <View style={[styles.partialDot, { backgroundColor: t.nowFill }]} />
                            ) : null}
                          </View>
                          <View style={styles.flex1}>
                            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10.5 }]}>
                              {tp.subject}
                              {pickedSubsCount > 0 && !wholeChecked
                                ? ` · ${pickedSubsCount}/${subs.length} picked`
                                : ''}
                            </Text>
                            <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
                              {tp.title}
                            </Text>
                          </View>
                        </Pressable>

                        {subs.length > 0 ? (
                          <Pressable
                            onPress={() =>
                              setExpandedTopicIds((prev) => ({
                                ...prev,
                                [tp.id]: !prev[tp.id],
                              }))
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`${isOpen ? 'Collapse' : 'Expand'} subtopics for ${tp.title}`}
                            style={[styles.expandBtn, { borderColor: t.hairline }]}
                          >
                            <Text style={[TYPE.label, { color: t.actionText, fontSize: 10 }]}>
                              {subs.length}
                            </Text>
                            {isOpen ? (
                              <ChevronUp size={15} strokeWidth={2.2} color={t.actionText} />
                            ) : (
                              <ChevronDown size={15} strokeWidth={2.2} color={t.actionText} />
                            )}
                          </Pressable>
                        ) : null}
                      </View>

                      {isOpen && subs.length > 0 ? (
                        <View style={[styles.subList, { backgroundColor: t.plane }]}>
                          {subs.map((sub, idx) => {
                            const subChecked =
                              wholeChecked || Boolean(selectedMap[`s_${tp.id}_${idx}`]);
                            return (
                              <Pressable
                                key={`${tp.id}_${idx}`}
                                onPress={() => toggleSubtopic(tp, sub, idx)}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: subChecked }}
                                style={[styles.subRow, { borderTopColor: t.hairline }]}
                              >
                                <View
                                  style={[
                                    styles.checkSqSmall,
                                    {
                                      borderColor: subChecked ? t.nowFill : t.controlOutline,
                                      backgroundColor: subChecked ? t.nowFill : 'transparent',
                                    },
                                  ]}
                                >
                                  {subChecked ? (
                                    <Check size={11} strokeWidth={2.8} color={t.onFill} />
                                  ) : null}
                                </View>
                                <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                                  {sub}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Step 1 Sticky Footer */}
            <View style={[styles.dock, { backgroundColor: t.plane, borderTopColor: t.fg }]}>
              <Text style={[TYPE.label, { color: t.fg }]}>{selectionSummary}</Text>
              <PrimaryButton
                label="Next: Choose Days"
                disabled={selectedList.length === 0}
                icon={<ArrowRight size={17} strokeWidth={2.2} color={t.onFill} />}
                onPress={() => setStep(2)}
              />
            </View>
          </>
        ) : (
          <>
            <ScrollView style={styles.flex1} contentContainerStyle={styles.step2Body}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                HOW MANY DAYS TO SPREAD THIS?
              </Text>
              <View style={styles.chipWrap}>
                {SPREAD_OPTIONS.map((d) => {
                  const active = spreadDays === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setSpreadDays(d)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {d === 1 ? 'Today (1d)' : `${d} days`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 18 }]}>
                TIME PER ITEM
              </Text>
              <View style={styles.chipWrap}>
                {DURATION_OPTIONS.map((m) => {
                  const active = minsPerItem === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMinsPerItem(m)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.nowFill : t.controlOutline,
                          backgroundColor: active ? t.nowFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {m} min
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {isNursing ? (
                <View style={[styles.testToggleBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                  <Pressable
                    onPress={() => setSaveAsTest((v) => !v)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: saveAsTest }}
                    style={styles.testToggleRow}
                  >
                    <View
                      style={[
                        styles.checkSq,
                        {
                          borderColor: saveAsTest ? t.actionFill : t.controlOutline,
                          backgroundColor: saveAsTest ? t.actionFill : 'transparent',
                        },
                      ]}
                    >
                      {saveAsTest ? <Check size={13} strokeWidth={2.8} color={t.onFill} /> : null}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.body, { color: t.fg }]}>
                        Track as Test / Pre-Sem countdown
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                        Shows a countdown banner on Today until exam day.
                      </Text>
                    </View>
                  </Pressable>
                  {saveAsTest ? (
                    <TextInput
                      value={testTitle}
                      onChangeText={setTestTitle}
                      returnKeyType="done"
                      placeholder="e.g. Class Test — Respiratory, Sessional 1"
                      placeholderTextColor={t.inkMuted}
                      style={[
                        styles.testInput,
                        { color: t.fg, borderColor: t.controlOutline, backgroundColor: t.bg },
                      ]}
                    />
                  ) : null}
                </View>
              ) : null}

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 20, marginBottom: 8 }]}>
                DAY-BY-DAY PREVIEW ({previewBlocks.length} BLOCKS)
              </Text>
              {previewByDay.map(([dayIdx, items]) => (
                <View key={dayIdx} style={[styles.previewDay, { borderTopColor: t.fg }]}>
                  <Text style={[TYPE.label, { color: t.actionText, marginBottom: 6 }]}>
                    {dayIdx === todayDayIndex
                      ? `TODAY (DAY ${dayIdx})`
                      : `DAY ${dayIdx}`}
                  </Text>
                  {items.map((b, i) => (
                    <View key={i} style={[styles.previewItem, { borderBottomColor: t.hairline }]}>
                      <Text style={[TYPE.meta, { color: b.blockKind === 'REVISION' ? t.nowText : t.fg, flex: 1 }]}>
                        {b.blockKind === 'REVISION' ? '↻ ' : '• '}
                        {b.title}
                      </Text>
                      <Text style={[TYPE.label, { color: t.inkMuted }]}>{b.mins}M</Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>

            <View style={[styles.dock, { backgroundColor: t.plane, borderTopColor: t.fg }]}>
              <PrimaryButton
                label={
                  spreadDays === 1
                    ? `Add ${previewBlocks.length} block${previewBlocks.length === 1 ? '' : 's'} to Today`
                    : `Create ${spreadDays}-Day Schedule`
                }
                onPress={handleCreateSchedule}
              />
            </View>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  iconBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    minHeight: 52,
    borderBottomWidth: GRID.ruleHair,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 15,
    paddingVertical: 10,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  chip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingBottom: 24 },
  empty: { padding: 24, alignItems: 'flex-start' },
  unitBlock: {
    borderBottomWidth: GRID.ruleHair,
  },
  unitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    gap: 10,
  },
  unitMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 44,
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 40,
  },
  checkSq: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  partialDot: {
    width: 10,
    height: 10,
  },
  subList: {
    paddingLeft: 50,
    paddingRight: GRID.outerMargin,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    paddingVertical: 8,
    borderTopWidth: GRID.ruleHair,
  },
  checkSqSmall: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step2Body: {
    padding: GRID.outerMargin,
    paddingBottom: 32,
  },
  testToggleBox: {
    marginTop: 20,
    borderWidth: GRID.ruleHair,
    padding: 12,
    gap: 10,
  },
  testToggleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 44,
  },
  testInput: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 46,
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
  previewDay: {
    borderTopWidth: GRID.ruleThick,
    paddingTop: 10,
    marginBottom: 14,
  },
  previewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: GRID.ruleHair,
  },
  dock: {
    borderTopWidth: GRID.ruleThick,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
});
