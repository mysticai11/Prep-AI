import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import { SheetModal } from '../../components/SheetModal';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { ClassMatrixPanel } from '../../components/subjects/ClassMatrixPanel';
import {
  CustomizeSubjectSheet,
  TopicEditorSheet,
} from '../../components/subjects/SubjectEditors';
import { SyllabusImportModal } from '../../components/syllabus/SyllabusImportModal';
import { computeSpreadEndDay } from '../../core/syllabusImport/spreadScheduler';
import { findClassesLinkedToTopic } from '../../core/schedule';
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export default function SyllabusScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const subjectConfigs = useExamStore((s) => s.subjectConfigs);
  const courseClasses = useExamStore((s) => s.courseClasses);
  const cheatSheets = useExamStore((s) => s.cheatSheets);

  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addSubtopicToTopic = useExamStore((s) => s.addSubtopicToTopic);
  const removeSubtopicFromTopic = useExamStore((s) => s.removeSubtopicFromTopic);
  const addTopicToDay = useExamStore((s) => s.addTopicToDay);
  const addSubjectToWorkspace = useExamStore((s) => s.addSubjectToWorkspace);
  const renameSubjectInWorkspace = useExamStore((s) => s.renameSubjectInWorkspace);
  const removeSubjectFromWorkspace = useExamStore((s) => s.removeSubjectFromWorkspace);
  const saveCheatSheet = useExamStore((s) => s.saveCheatSheet);
  const scheduleSyllabusAcrossDays = useExamStore((s) => s.scheduleSyllabusAcrossDays);

  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [newSubDraft, setNewSubDraft] = useState('');
  const [showSkipped, setShowSkipped] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showSpread, setShowSpread] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [customizeSub, setCustomizeSub] = useState<string | null>(null);
  const [notesSub, setNotesSub] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [timerBlock, setTimerBlock] = useState<DbStudyBlockRow | null>(null);
  const [showTimer, setShowTimer] = useState(false);

  const [spreadTopicsPerDay, setSpreadTopicsPerDay] = useState('2');
  const [spreadMins, setSpreadMins] = useState('45');
  const [spreadWeekends, setSpreadWeekends] = useState(false);

  const [topicEditorState, setTopicEditorState] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    defaultSubject: string;
    topic: DbCanonicalTopicRow | null;
    isDelta: boolean;
  }>({ visible: false, mode: 'CREATE', defaultSubject: 'General', topic: null, isDelta: false });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["General"]');
    } catch {
      return ['General'];
    }
  }, [ws?.subjects_json]);

  const linkedTopics = useMemo(() => {
    const linkIds = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => linkIds.has(ct.id))
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const activeTopics = useMemo(
    () =>
      linkedTopics.filter(
        (ct) => ct.skipped !== 1 && (selectedSubject === 'ALL' || ct.subject === selectedSubject),
      ),
    [linkedTopics, selectedSubject],
  );
  const skippedTopics = useMemo(
    () => linkedTopics.filter((ct) => ct.skipped === 1),
    [linkedTopics],
  );
  const totalNonSkipped = linkedTopics.filter((ct) => ct.skipped !== 1);
  const doneNonSkipped = totalNonSkipped.filter((ct) => ct.mastery_status === 'SOLID').length;
  const pctDone =
    totalNonSkipped.length > 0 ? Math.round((doneNonSkipped / totalNonSkipped.length) * 100) : 0;

  const activeClassConfig = useMemo(
    () =>
      selectedSubject !== 'ALL'
        ? subjectConfigs.find(
            (c) =>
              c.workspace_id === activeWorkspaceId &&
              c.subject_id === selectedSubject &&
              c.tracking_mode === 'class_based',
          ) ?? null
        : null,
    [subjectConfigs, activeWorkspaceId, selectedSubject],
  );

  const pendingSpreadCount = useMemo(() => {
    const targetSubs = selectedSubject !== 'ALL' ? [selectedSubject] : subjects;
    let count = 0;
    for (const sub of targetSubs) {
      const cfg = subjectConfigs.find(
        (c) => c.workspace_id === activeWorkspaceId && c.subject_id === sub && c.tracking_mode === 'class_based',
      );
      if (cfg) {
        count += courseClasses.filter(
          (c) => c.workspace_id === activeWorkspaceId && c.subject_id === sub && c.status === 'PENDING',
        ).length;
      } else {
        count += linkedTopics.filter(
          (t) => t.subject === sub && t.skipped !== 1 && t.mastery_status !== 'SOLID',
        ).length;
      }
    }
    return count;
  }, [selectedSubject, subjects, subjectConfigs, activeWorkspaceId, courseClasses, linkedTopics]);

  const previewEndDay = computeSpreadEndDay(
    selectedDayIndex,
    pendingSpreadCount,
    Math.max(1, Number(spreadTopicsPerDay) || 2),
    spreadWeekends,
  );

  const handleOpenNotes = (sub: string) => {
    const existing = cheatSheets.find((c) => c.subject_id === sub)?.markdown_content ?? '';
    setNotesDraft(existing);
    setNotesSub(sub);
  };

  const handleAddSubtopic = (topicId: string) => {
    if (!newSubDraft.trim()) return;
    addSubtopicToTopic(topicId, newSubDraft);
    setNewSubDraft('');
  };

  const handleApplySpread = () => {
    const res = scheduleSyllabusAcrossDays({
      startDay: selectedDayIndex,
      topicsPerDay: Math.max(1, Number(spreadTopicsPerDay) || 2),
      minsPerTopic: Math.max(15, Number(spreadMins) || 45),
      includeWeekends: spreadWeekends,
      subjectFilter: selectedSubject !== 'ALL' ? selectedSubject : null,
    });
    setShowSpread(false);
    Alert.alert(
      res.count > 0 ? 'Schedule created' : 'Nothing left to schedule',
      res.count > 0
        ? `Scheduled ${res.count} remaining items across Days ${res.startDay}–${res.endDay}.`
        : 'All active topics are already marked Done.',
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      {/* Clean 2-Row Masthead (Zero Title Squishing) */}
      <View style={[styles.headerCol, { borderBottomColor: t.rule }]}>
        <View style={styles.headerTitleRow}>
          <View style={styles.flex1}>
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
              {ws?.name ?? 'Syllabus'}
            </Text>
            <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
              {doneNonSkipped} of {totalNonSkipped.length} topics done ({pctDone}%) · {subjects.length} subjects
            </Text>
          </View>
          <Pressable
            onPress={() => setShowSearch(true)}
            hitSlop={8}
            accessibilityLabel="Search your syllabus"
            style={[styles.iconBtn, { borderColor: t.rule }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.text }}>⌕</Text>
          </Pressable>
        </View>

        <View style={styles.actionBar}>
          <Pressable
            onPress={() => setShowImport(true)}
            style={[styles.primaryPill, { backgroundColor: t.ink }]}
          >
            <Text style={[styles.pillText, { color: t.onInk }]}>Import File</Text>
          </Pressable>
          <Pressable
            onPress={() => setShowSpread(true)}
            style={[styles.outlinePill, { borderColor: t.rule }]}
          >
            <Text style={[styles.pillText, { color: t.text }]}>Spread Days</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setNewSubjectName('');
              setShowAddSubject(true);
            }}
            style={[styles.outlinePill, { borderColor: t.rule }]}
          >
            <Text style={[styles.pillText, { color: t.text }]}>+ Subject</Text>
          </Pressable>
        </View>
      </View>

      {/* Horizontal Subject Filter Strip */}
      <View style={[styles.hScrollWrap, { borderBottomColor: t.line }]}>
        <ScrollView
          horizontal
          style={styles.hScroll}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subBarInner}
        >
          <Pressable
            onPress={() => setSelectedSubject('ALL')}
            style={[
              styles.subPill,
              {
                borderColor: selectedSubject === 'ALL' ? t.ink : t.rule,
                backgroundColor: selectedSubject === 'ALL' ? t.ink : 'transparent',
              },
            ]}
          >
            <Text style={[styles.subPillText, { color: selectedSubject === 'ALL' ? t.onInk : t.text }]}>
              All
            </Text>
          </Pressable>
          {subjects.map((sub) => {
            const active = selectedSubject === sub;
            const isCls = subjectConfigs.some(
              (c) =>
                c.workspace_id === activeWorkspaceId &&
                c.subject_id === sub &&
                c.tracking_mode === 'class_based',
            );
            return (
              <Pressable
                key={sub}
                onPress={() => setSelectedSubject(sub)}
                style={[
                  styles.subPill,
                  {
                    borderColor: active ? t.ink : t.rule,
                    backgroundColor: active ? t.ink : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.subPillText, { color: active ? t.onInk : t.text }]}>
                  {sub}{isCls ? ' (Class)' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {/* Single-Subject Quick Controls */}
        {selectedSubject !== 'ALL' ? (
          <View style={[styles.subControls, { backgroundColor: t.wash, borderBottomColor: t.line }]}>
            <Pressable
              onPress={() =>
                setTopicEditorState({
                  visible: true,
                  mode: 'CREATE',
                  defaultSubject: selectedSubject,
                  topic: null,
                  isDelta: false,
                })
              }
              style={[styles.miniBtn, { borderColor: t.ink }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.ink, fontFamily: ANEK_FONTS.bold }]}>+ Topic</Text>
            </Pressable>
            <Pressable
              onPress={() => setCustomizeSub(selectedSubject)}
              style={[styles.miniBtn, { borderColor: t.rule }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.text }]}>Class Mode</Text>
            </Pressable>
            <Pressable
              onPress={() => handleOpenNotes(selectedSubject)}
              style={[styles.miniBtn, { borderColor: t.rule }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.text }]}>Notes</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setRenameDraft(selectedSubject);
                setRenameTarget(selectedSubject);
              }}
              style={[styles.miniBtn, { borderColor: t.rule }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.text }]}>Rename</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                Alert.alert(
                  `Remove "${selectedSubject}"?`,
                  'Removes this subject from the current syllabus view (keeps your saved history).',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove',
                      style: 'destructive',
                      onPress: () => {
                        removeSubjectFromWorkspace(selectedSubject);
                        setSelectedSubject('ALL');
                      },
                    },
                  ],
                )
              }
              style={[styles.miniBtn, { borderColor: t.rose }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Remove</Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.subControls, { backgroundColor: t.wash, borderBottomColor: t.line }]}>
            <Pressable
              onPress={() =>
                setTopicEditorState({
                  visible: true,
                  mode: 'CREATE',
                  defaultSubject: subjects[0] ?? 'General',
                  topic: null,
                  isDelta: false,
                })
              }
              style={[styles.miniBtn, { borderColor: t.ink }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.ink, fontFamily: ANEK_FONTS.bold }]}>+ Add Topic</Text>
            </Pressable>
          </View>
        )}

        {/* Class Matrix if active subject is Class-Based */}
        {activeClassConfig ? (
          <ClassMatrixPanel
            config={activeClassConfig}
            classes={courseClasses.filter(
              (c) =>
                c.workspace_id === activeWorkspaceId &&
                c.subject_id === activeClassConfig.subject_id,
            )}
            subjectTopics={activeTopics}
            onOpenCustomize={() => setCustomizeSub(activeClassConfig.subject_id)}
          />
        ) : null}

        {/* Unified Editable Topic List */}
        {activeTopics.length === 0 && !activeClassConfig ? (
          <View style={styles.emptyBox}>
            <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>No topics yet</Text>
            <Text style={[SWISS_TYPE.body, { color: t.soft, textAlign: 'center' }]}>
              Tap "Import File" to load a Word (.docx) or text syllabus, or add topics manually.
            </Text>
          </View>
        ) : (
          activeTopics.map((topic, idx) => {
            const isOpen = expandedTopicId === topic.id;
            let subtopics: string[] = [];
            let doneSubs: string[] = [];
            try {
              subtopics = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
              doneSubs = topic.subtopics_done_json ? JSON.parse(topic.subtopics_done_json) : [];
            } catch {
              subtopics = [];
              doneSubs = [];
            }
            const linkedClasses = findClassesLinkedToTopic(courseClasses, activeWorkspaceId, topic.id);

            const statusBg =
              topic.mastery_status === 'SOLID'
                ? t.donebg
                : topic.mastery_status === 'OKAY'
                ? t.wash
                : 'transparent';
            const statusFg =
              topic.mastery_status === 'SOLID'
                ? t.onDone
                : topic.mastery_status === 'OKAY'
                ? t.ink
                : t.text;
            const statusLabel =
              topic.mastery_status === 'SOLID'
                ? 'Done ✓'
                : topic.mastery_status === 'OKAY'
                ? 'Learning'
                : 'To do';

            return (
              <View
                key={topic.id}
                style={[styles.topicBlock, { borderBottomColor: t.line }]}
              >
                <View style={styles.topicRow}>
                  <Pressable
                    onPress={() => {
                      setExpandedTopicId(isOpen ? null : topic.id);
                      setNewSubDraft('');
                    }}
                    style={styles.flex1}
                  >
                    <Text style={[styles.topicTitle, { color: t.text }]}>{topic.title}</Text>
                    <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 4 }]}>
                      #{idx + 1} · {topic.subject} · {topic.est_hours} hr
                      {subtopics.length > 0 ? ` · ${doneSubs.length}/${subtopics.length} subtopics` : ''}
                      {linkedClasses.length > 0
                        ? ` · Class ${linkedClasses.map((c) => String(c.class_number).padStart(2, '0')).join(', ')}`
                        : ''}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                      cycleTopicMastery(topic.id);
                    }}
                    style={[styles.statusPill, { borderColor: topic.mastery_status === 'SOLID' ? t.donebg : t.rule, backgroundColor: statusBg }]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: statusFg }}>
                      {statusLabel}
                    </Text>
                  </Pressable>
                </View>

                {isOpen ? (
                  <Animated.View entering={FadeIn.duration(160)} style={[styles.expandBox, { backgroundColor: t.wash }]}>
                    {subtopics.map((st) => {
                      const checked = doneSubs.includes(st);
                      return (
                        <View key={st} style={styles.subItemRow}>
                          <Pressable
                            onPress={() => toggleTopicSubtopicDone(topic.id, st)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={styles.subItemMain}
                          >
                            <View
                              style={[
                                styles.checkSq,
                                {
                                  borderColor: checked ? t.donebg : t.rule,
                                  backgroundColor: checked ? t.donebg : 'transparent',
                                },
                              ]}
                            >
                              {checked ? (
                                <Text style={[styles.checkGlyph, { color: t.onDone }]}>✓</Text>
                              ) : null}
                            </View>
                            <Text
                              style={[
                                SWISS_TYPE.body,
                                {
                                  flex: 1,
                                  color: checked ? t.soft : t.text,
                                  textDecorationLine: checked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {st}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => removeSubtopicFromTopic(topic.id, st)}
                            hitSlop={8}
                          >
                            <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>✕</Text>
                          </Pressable>
                        </View>
                      );
                    })}

                    {/* Inline Add Subtopic */}
                    <View style={styles.inlineAddSub}>
                      <TextInput
                        value={newSubDraft}
                        onChangeText={setNewSubDraft}
                        placeholder="Add subtopic..."
                        placeholderTextColor={t.soft}
                        onSubmitEditing={() => handleAddSubtopic(topic.id)}
                        style={[styles.subInput, { borderColor: t.rule, color: t.text, backgroundColor: t.paper }]}
                      />
                      <Pressable
                        onPress={() => handleAddSubtopic(topic.id)}
                        style={[styles.miniBtn, { borderColor: t.ink, backgroundColor: t.paper }]}
                      >
                        <Text style={[SWISS_TYPE.meta, { color: t.ink, fontFamily: ANEK_FONTS.bold }]}>Add</Text>
                      </Pressable>
                    </View>

                    {/* Topic Actions */}
                    <View style={styles.expandActions}>
                      <Pressable
                        onPress={() => {
                          addTopicToDay({
                            dayIndex: selectedDayIndex,
                            topicId: topic.id,
                            mins: Math.round(Math.max(30, topic.est_hours * 30)),
                          });
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                        }}
                        style={[styles.miniBtn, { borderColor: t.ink, backgroundColor: t.paper }]}
                      >
                        <Text style={[SWISS_TYPE.meta, { color: t.ink, fontFamily: ANEK_FONTS.bold }]}>
                          + Add to Day {selectedDayIndex}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setTimerBlock({
                            id: `tmp_topic_${topic.id}`,
                            workspace_id: activeWorkspaceId,
                            day_index: selectedDayIndex,
                            topic_id: topic.id,
                            title: topic.title,
                            subject: topic.subject,
                            mins: Math.round(Math.max(25, topic.est_hours * 30)),
                            status: 'PENDING',
                            completed_at: null,
                            pushed_from_day: null,
                          });
                          setShowTimer(true);
                        }}
                        style={[styles.miniBtn, { borderColor: t.rose, backgroundColor: t.paper }]}
                      >
                        <Text style={[SWISS_TYPE.meta, { color: t.rose, fontFamily: ANEK_FONTS.bold }]}>
                          ▶ Timer
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          setTopicEditorState({
                            visible: true,
                            mode: 'EDIT',
                            defaultSubject: topic.subject,
                            topic,
                            isDelta: false,
                          })
                        }
                        style={[styles.miniBtn, { borderColor: t.rule, backgroundColor: t.paper }]}
                      >
                        <Text style={[SWISS_TYPE.meta, { color: t.text }]}>Edit Topic</Text>
                      </Pressable>
                    </View>
                  </Animated.View>
                ) : null}
              </View>
            );
          })
        )}

        {/* Collapsible Hidden / Skipped Footer */}
        {skippedTopics.length > 0 ? (
          <View style={styles.skippedWrap}>
            <Pressable
              onPress={() => setShowSkipped((v) => !v)}
              style={[styles.skippedHeader, { borderTopColor: t.line }]}
            >
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Hidden topics ({skippedTopics.length}) {showSkipped ? '▲' : '▼'}
              </Text>
            </Pressable>
            {showSkipped
              ? skippedTopics.map((topic) => (
                  <View key={topic.id} style={[styles.topicBlock, { borderBottomColor: t.line, opacity: 0.7 }]}>
                    <View style={styles.topicRow}>
                      <Text style={[SWISS_TYPE.body, { color: t.soft, flex: 1 }]}>{topic.title}</Text>
                      <Pressable
                        onPress={() =>
                          setTopicEditorState({
                            visible: true,
                            mode: 'EDIT',
                            defaultSubject: topic.subject,
                            topic,
                            isDelta: false,
                          })
                        }
                      >
                        <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>Restore</Text>
                      </Pressable>
                    </View>
                  </View>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Spread Across Days Modal */}
      <SheetModal visible={showSpread} title="Spread Syllabus Across Days" onClose={() => setShowSpread(false)}>
        <View style={styles.sheetGap}>
          <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
            Schedules {pendingSpreadCount} unfinished item(s) starting Day {selectedDayIndex}
            {selectedSubject !== 'ALL' ? ` for ${selectedSubject}` : ' across all subjects'}. Completed & custom tasks stay untouched.
          </Text>
          <View style={styles.row}>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Items / day</Text>
              <TextInput
                value={spreadTopicsPerDay}
                onChangeText={setSpreadTopicsPerDay}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Mins / item</Text>
              <TextInput
                value={spreadMins}
                onChangeText={setSpreadMins}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
          </View>
          <View style={styles.row}>
            {(
              [
                [false, 'Mon–Fri only'],
                [true, 'Every day'],
              ] as const
            ).map(([wk, label]) => {
              const active = spreadWeekends === wk;
              return (
                <Pressable
                  key={label}
                  onPress={() => setSpreadWeekends(wk)}
                  style={[
                    styles.toggleBtn,
                    {
                      borderColor: active ? t.ink : t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
            Preview: Day {selectedDayIndex} → Day {previewEndDay}
          </Text>
          <Pressable onPress={handleApplySpread} style={[styles.fullBtn, { backgroundColor: t.donebg }]}>
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.onDone }}>
              Apply Schedule
            </Text>
          </Pressable>
        </View>
      </SheetModal>

      {/* Add Subject Modal */}
      <SheetModal visible={showAddSubject} title="Add Subject" onClose={() => setShowAddSubject(false)}>
        <View style={styles.sheetGap}>
          <TextInput
            value={newSubjectName}
            onChangeText={setNewSubjectName}
            placeholder="e.g. Organic Chemistry, Polity"
            placeholderTextColor={t.soft}
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
          <Pressable
            onPress={() => {
              addSubjectToWorkspace(newSubjectName);
              setShowAddSubject(false);
            }}
            style={[styles.fullBtn, { backgroundColor: t.ink }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.onInk }}>Add Subject</Text>
          </Pressable>
        </View>
      </SheetModal>

      {/* Rename Subject Modal */}
      <SheetModal visible={renameTarget !== null} title="Rename Subject" onClose={() => setRenameTarget(null)}>
        <View style={styles.sheetGap}>
          <TextInput
            value={renameDraft}
            onChangeText={setRenameDraft}
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
          <Pressable
            onPress={() => {
              if (renameTarget) {
                renameSubjectInWorkspace(renameTarget, renameDraft);
                if (selectedSubject === renameTarget) setSelectedSubject(renameDraft.trim() || renameTarget);
              }
              setRenameTarget(null);
            }}
            style={[styles.fullBtn, { backgroundColor: t.ink }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.onInk }}>Save Name</Text>
          </Pressable>
        </View>
      </SheetModal>

      {/* Personal Subject Notes Sheet */}
      <SheetModal visible={notesSub !== null} title={`${notesSub ?? ''} Notes`} onClose={() => setNotesSub(null)}>
        <View style={styles.sheetGap}>
          <TextInput
            value={notesDraft}
            onChangeText={setNotesDraft}
            multiline
            placeholder="Write formulas, key points, or reminders..."
            placeholderTextColor={t.soft}
            style={[styles.notesInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
          <Pressable
            onPress={() => {
              if (notesSub) saveCheatSheet(notesSub, notesDraft);
              setNotesSub(null);
            }}
            style={[styles.fullBtn, { backgroundColor: t.donebg }]}
          >
            <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 15, color: t.onDone }}>Save Notes</Text>
          </Pressable>
        </View>
      </SheetModal>

      <CustomizeSubjectSheet
        visible={customizeSub !== null}
        subjectId={customizeSub}
        existingConfig={
          customizeSub
            ? subjectConfigs.find(
                (c) => c.workspace_id === activeWorkspaceId && c.subject_id === customizeSub,
              ) ?? null
            : null
        }
        onAddTopic={(sub) =>
          setTopicEditorState({
            visible: true,
            mode: 'CREATE',
            defaultSubject: sub,
            topic: null,
            isDelta: false,
          })
        }
        onClose={() => setCustomizeSub(null)}
      />

      <TopicEditorSheet
        visible={topicEditorState.visible}
        mode={topicEditorState.mode}
        defaultSubject={topicEditorState.defaultSubject}
        subjects={subjects}
        topic={topicEditorState.topic}
        isDeltaInitial={topicEditorState.isDelta}
        onClose={() => setTopicEditorState((prev) => ({ ...prev, visible: false }))}
      />

      <SyllabusImportModal visible={showImport} onClose={() => setShowImport(false)} />
      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      <FocusEngineModal
        visible={showTimer}
        block={timerBlock}
        onClose={() => {
          setShowTimer(false);
          setTimerBlock(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  headerCol: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: RULE_WIDTH,
    gap: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 38,
    height: 36,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primaryPill: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  outlinePill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  pillText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  hScrollWrap: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1 },
  hScroll: { flexGrow: 0, flexShrink: 0, alignSelf: 'stretch' },
  subBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 11,
  },
  subPill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subPillText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
  },
  subControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  miniBtn: {
    borderWidth: RULE_WIDTH,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  list: { paddingBottom: 40 },
  emptyBox: { padding: 36, alignItems: 'center', gap: 8 },
  topicBlock: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  topicRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  topicTitle: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.25,
  },
  statusPill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 7,
    minWidth: 78,
    alignItems: 'center',
    flexShrink: 0,
  },
  expandBox: { padding: 14, marginTop: 12, gap: 10 },
  subItemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  subItemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkSq: {
    width: 20,
    height: 20,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkGlyph: { fontFamily: ANEK_FONTS.bold, fontSize: 12, lineHeight: 14 },
  inlineAddSub: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
  subInput: {
    flex: 1,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontFamily: ANEK_FONTS.regular,
    fontSize: 14,
  },
  expandActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  skippedWrap: { marginTop: 10 },
  skippedHeader: { paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1 },
  sheetGap: { gap: 12 },
  row: { flexDirection: 'row', gap: 10 },
  input: {
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 15,
  },
  toggleBtn: {
    flex: 1,
    height: 42,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesInput: {
    borderWidth: RULE_WIDTH,
    minHeight: 180,
    padding: 12,
    textAlignVertical: 'top',
    fontFamily: ANEK_FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
});
