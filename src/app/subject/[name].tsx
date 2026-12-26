import React, { useMemo, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  MoreHorizontal,
  Plus,
  Trash2,
} from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  Sheet,
} from '../../components/primitives';
import { ClassMatrixPanel } from '../../components/subjects/ClassMatrixPanel';
import {
  CustomizeSubjectSheet,
  TopicEditorSheet,
} from '../../components/subjects/SubjectEditors';
import { computeTopicProgress } from '../../core/trustAudit';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

export default function SubjectDetailRoute() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ name?: string | string[] }>();
  const rawName = Array.isArray(params.name) ? params.name[0] : params.name;
  const activeSubject = rawName ? decodeURIComponent(rawName) : 'Subject';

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
  const renameSubjectInWorkspace = useExamStore((s) => s.renameSubjectInWorkspace);
  const removeSubjectFromWorkspace = useExamStore((s) => s.removeSubjectFromWorkspace);
  const saveCheatSheet = useExamStore((s) => s.saveCheatSheet);
  const reorderTopicPriority = useExamStore((s) => s.reorderTopicPriority);

  const [editMode, setEditMode] = useState(false);
  const [subDraftByTopic, setSubDraftByTopic] = useState<Record<string, string>>({});
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);
  const [showSubjectMenu, setShowSubjectMenu] = useState(false);
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [customizeSub, setCustomizeSub] = useState<string | null>(null);
  const [notesSub, setNotesSub] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const [topicEditorState, setTopicEditorState] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    defaultSubject: string;
    topic: DbCanonicalTopicRow | null;
    isDelta: boolean;
  }>({
    visible: false,
    mode: 'CREATE',
    defaultSubject: activeSubject,
    topic: null,
    isDelta: false,
  });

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

  const subjectTopics = useMemo(
    () => linkedTopics.filter((ct) => ct.skipped !== 1 && ct.subject === activeSubject),
    [linkedTopics, activeSubject],
  );
  const subjectSkipped = useMemo(
    () => linkedTopics.filter((ct) => ct.skipped === 1 && ct.subject === activeSubject),
    [linkedTopics, activeSubject],
  );

  const activeClassConfig = useMemo(
    () =>
      subjectConfigs.find(
        (c) =>
          c.workspace_id === activeWorkspaceId &&
          c.subject_id === activeSubject &&
          c.tracking_mode === 'class_based',
      ) ?? null,
    [subjectConfigs, activeWorkspaceId, activeSubject],
  );

  const handleOpenNotes = (sub: string) => {
    const existing = cheatSheets.find((c) => c.subject_id === sub)?.markdown_content ?? '';
    setNotesDraft(existing);
    setNotesSub(sub);
  };

  const handleAddSubtopic = (topicId: string) => {
    const val = (subDraftByTopic[topicId] ?? '').trim();
    if (!val) return;
    addSubtopicToTopic(topicId, val);
    setSubDraftByTopic((prev) => ({ ...prev, [topicId]: '' }));
    setAddingSubFor(null);
  };

  const subDoneCount = subjectTopics.filter((tp) => computeTopicProgress(tp).isStrictlyDone).length;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: t.bg,
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={[styles.detailHeader, { borderBottomColor: t.hairline }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backHit}
          accessibilityRole="button"
          accessibilityLabel="Back to syllabus"
        >
          <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
        </Pressable>
        <View style={styles.flex1}>
          <Text style={[TYPE.screenTitle, { color: t.fg, fontSize: 22, lineHeight: 26 }]}>
            {activeSubject}
          </Text>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            {subDoneCount}/{subjectTopics.length} DONE
          </Text>
        </View>
        <OutlineButton
          label={editMode ? 'Done' : 'Edit'}
          variant={editMode ? 'action' : 'default'}
          height={40}
          onPress={() => setEditMode((v) => !v)}
        />
        <Pressable
          onPress={() =>
            setTopicEditorState({
              visible: true,
              mode: 'CREATE',
              defaultSubject: activeSubject,
              topic: null,
              isDelta: false,
            })
          }
          style={styles.iconHit}
          accessibilityLabel="Add topic"
        >
          <Plus size={22} strokeWidth={2} color={t.actionText} />
        </Pressable>
        <Pressable
          onPress={() => setShowSubjectMenu(true)}
          style={styles.iconHit}
          accessibilityLabel="Subject options"
        >
          <MoreHorizontal size={21} strokeWidth={1.9} color={t.fg} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listScroll}>
        {activeClassConfig ? (
          <View style={[styles.classStripWrap, { borderBottomColor: t.hairline }]}>
            <ClassMatrixPanel
              config={activeClassConfig}
              classes={courseClasses.filter(
                (c) =>
                  c.workspace_id === activeWorkspaceId &&
                  c.subject_id === activeClassConfig.subject_id,
              )}
              subjectTopics={subjectTopics}
              onOpenCustomize={() => setCustomizeSub(activeClassConfig.subject_id)}
            />
          </View>
        ) : null}

        {subjectTopics.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[TYPE.title, { color: t.fg }]}>No topics yet</Text>
            <Text style={[TYPE.bodyMuted, { color: t.inkMuted, textAlign: 'center' }]}>
              Tap + above to add topics to {activeSubject}.
            </Text>
          </View>
        ) : (
          subjectTopics.map((topic) => {
            const prog = computeTopicProgress(topic);
            const isDone = prog.isStrictlyDone;
            const statusText =
              prog.totalSubtopics > 0
                ? `${prog.doneSubtopics}/${prog.totalSubtopics}`
                : isDone
                  ? 'DONE'
                  : '';

            return (
              <View
                key={topic.id}
                style={[styles.topicRow, { borderBottomColor: t.hairline }]}
              >
                <View
                  style={[
                    styles.rail,
                    {
                      backgroundColor: isDone
                        ? t.railAccent
                        : prog.doneSubtopics > 0
                          ? t.nowFill
                          : 'transparent',
                    },
                  ]}
                />
                <View style={styles.topicBody}>
                  <View style={styles.topicHead}>
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                          () => undefined,
                        );
                        cycleTopicMastery(topic.id);
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isDone }}
                      style={styles.checkHit}
                    >
                      <View
                        style={[
                          styles.checkBox,
                          {
                            borderColor: isDone ? t.railAccent : t.controlOutline,
                            backgroundColor: isDone ? t.railAccent : 'transparent',
                          },
                        ]}
                      >
                        {isDone ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                      </View>
                    </Pressable>

                    <Text
                      style={[
                        TYPE.body,
                        {
                          flex: 1,
                          color: isDone ? t.inkMuted : t.fg,
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {topic.title}
                    </Text>

                    {statusText ? (
                      <Text
                        style={[
                          TYPE.label,
                          { color: isDone ? t.actionText : t.inkMuted, marginTop: 3 },
                        ]}
                      >
                        {statusText}
                      </Text>
                    ) : null}
                  </View>

                  {prog.subtopics.length > 0 ? (
                    <View style={styles.subList}>
                      {prog.subtopics.map((st) => {
                        const checked = prog.doneList.includes(st);
                        return (
                          <View key={st} style={styles.subRow}>
                            <Pressable
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => undefined);
                                toggleTopicSubtopicDone(topic.id, st);
                              }}
                              style={styles.subMain}
                            >
                              <View
                                style={[
                                  styles.subCheck,
                                  {
                                    borderColor: checked ? t.actionFill : t.controlOutline,
                                    backgroundColor: checked ? t.actionFill : 'transparent',
                                  },
                                ]}
                              >
                                {checked ? (
                                  <Check size={11} strokeWidth={2.8} color={t.onFill} />
                                ) : null}
                              </View>
                              <Text
                                style={[
                                  TYPE.bodyMuted,
                                  {
                                    flex: 1,
                                    color: checked ? t.inkMuted : t.fg,
                                    textDecorationLine: checked ? 'line-through' : 'none',
                                  },
                                ]}
                              >
                                {st}
                              </Text>
                            </Pressable>
                            {editMode ? (
                              <Pressable
                                onPress={() => removeSubtopicFromTopic(topic.id, st)}
                                hitSlop={8}
                                style={styles.subTrash}
                              >
                                <Trash2 size={15} strokeWidth={1.8} color={t.nowText} />
                              </Pressable>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {addingSubFor === topic.id ? (
                    <View style={styles.inlineSubForm}>
                      <TextInput
                        value={subDraftByTopic[topic.id] ?? ''}
                        onChangeText={(txt) =>
                          setSubDraftByTopic((prev) => ({ ...prev, [topic.id]: txt }))
                        }
                        placeholder="New subtopic"
                        placeholderTextColor={t.inkMuted}
                        autoFocus
                        onSubmitEditing={() => handleAddSubtopic(topic.id)}
                        style={[
                          styles.inlineInput,
                          { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                        ]}
                      />
                      <OutlineButton
                        label="Add"
                        variant="action"
                        height={40}
                        onPress={() => handleAddSubtopic(topic.id)}
                      />
                    </View>
                  ) : null}

                  <View style={styles.topicActions}>
                    <Pressable
                      onPress={() =>
                        setAddingSubFor((prev) => (prev === topic.id ? null : topic.id))
                      }
                      hitSlop={6}
                    >
                      <Text style={[TYPE.label, { color: t.actionText }]}>+ SUBTOPIC</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        addTopicToDay({
                          dayIndex: selectedDayIndex,
                          topicId: topic.id,
                          mins: Math.round(Math.max(30, (topic.est_hours || 1) * 30)),
                        });
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                          () => undefined,
                        );
                      }}
                      hitSlop={6}
                    >
                      <Text style={[TYPE.label, { color: t.inkMuted }]}>
                        + DAY {selectedDayIndex}
                      </Text>
                    </Pressable>
                    {editMode ? (
                      <>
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
                          hitSlop={6}
                        >
                          <Text style={[TYPE.label, { color: t.fg }]}>EDIT</Text>
                        </Pressable>
                        <View style={styles.reorderBtns}>
                          <Pressable
                            onPress={() => reorderTopicPriority(topic.id, 'UP')}
                            accessibilityLabel={`Move ${topic.title} up`}
                            style={styles.iconHit48}
                          >
                            <ArrowUp size={18} strokeWidth={2} color={t.fg} />
                          </Pressable>
                          <Pressable
                            onPress={() => reorderTopicPriority(topic.id, 'DOWN')}
                            accessibilityLabel={`Move ${topic.title} down`}
                            style={styles.iconHit48}
                          >
                            <ArrowDown size={18} strokeWidth={2} color={t.fg} />
                          </Pressable>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
              </View>
            );
          })
        )}

        {subjectSkipped.length > 0 ? (
          <View style={[styles.skippedWrap, { borderBottomColor: t.hairline }]}>
            <Pressable onPress={() => setShowSkipped((v) => !v)} style={styles.skippedHead}>
              <Text style={[TYPE.label, { color: t.inkMuted }]}>
                SKIPPED ({subjectSkipped.length})
              </Text>
              {showSkipped ? (
                <ChevronUp size={16} strokeWidth={2} color={t.inkMuted} />
              ) : (
                <ChevronDown size={16} strokeWidth={2} color={t.inkMuted} />
              )}
            </Pressable>
            {showSkipped
              ? subjectSkipped.map((st) => (
                  <Pressable
                    key={st.id}
                    onPress={() =>
                      setTopicEditorState({
                        visible: true,
                        mode: 'EDIT',
                        defaultSubject: st.subject,
                        topic: st,
                        isDelta: false,
                      })
                    }
                    style={[styles.skippedRow, { borderTopColor: t.hairline }]}
                  >
                    <Text style={[TYPE.body, { color: t.inkMuted, flex: 1 }]}>{st.title}</Text>
                    <Text style={[TYPE.label, { color: t.actionText }]}>RESTORE</Text>
                  </Pressable>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      <Sheet
        visible={showSubjectMenu}
        title={activeSubject}
        onClose={() => setShowSubjectMenu(false)}
      >
        <View style={styles.menuList}>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              setCustomizeSub(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Class mode settings</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              handleOpenNotes(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Subject notes</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              setRenameTarget(activeSubject);
              setRenameDraft(activeSubject);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.fg }]}>Rename subject</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setShowSubjectMenu(false);
              showKuonAlert('Remove subject', `Remove "${activeSubject}" from this syllabus?`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Remove',
                  style: 'destructive',
                  onPress: () => {
                    removeSubjectFromWorkspace(activeSubject);
                    router.back();
                  },
                },
              ]);
            }}
            style={[styles.menuRow, { borderBottomColor: t.hairline }]}
          >
            <Text style={[TYPE.body, { color: t.nowText }]}>Remove subject</Text>
          </Pressable>
        </View>
      </Sheet>

      <Sheet
        visible={renameTarget !== null}
        title="RENAME SUBJECT"
        onClose={() => setRenameTarget(null)}
      >
        <View style={styles.sheetBody}>
          <TextInput
            value={renameDraft}
            onChangeText={setRenameDraft}
            placeholder="New subject name"
            placeholderTextColor={t.inkMuted}
            style={[
              styles.input,
              { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
            ]}
          />
          <PrimaryButton
            label="Save name"
            onPress={() => {
              const clean = renameDraft.trim();
              if (!renameTarget || !clean) return;
              renameSubjectInWorkspace(renameTarget, clean);
              setRenameTarget(null);
              router.setParams({ name: clean });
            }}
          />
        </View>
      </Sheet>

      <Sheet
        visible={notesSub !== null}
        title={`${notesSub ?? ''} NOTES`}
        onClose={() => setNotesSub(null)}
      >
        <View style={styles.sheetBody}>
          <TextInput
            value={notesDraft}
            onChangeText={setNotesDraft}
            placeholder="Write formulas, shortcuts, or key reminders"
            placeholderTextColor={t.inkMuted}
            multiline
            style={[
              styles.input,
              {
                minHeight: 160,
                textAlignVertical: 'top',
                borderColor: t.controlOutline,
                color: t.fg,
                backgroundColor: t.plane,
              },
            ]}
          />
          <PrimaryButton
            label="Save notes"
            onPress={() => {
              if (!notesSub) return;
              saveCheatSheet(notesSub, notesDraft);
              setNotesSub(null);
            }}
          />
        </View>
      </Sheet>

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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  backHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listScroll: { paddingBottom: 36 },
  classStripWrap: {
    padding: GRID.outerMargin,
    borderBottomWidth: GRID.ruleHair,
  },
  emptyWrap: { padding: 40, alignItems: 'center', gap: 8 },
  topicRow: {
    flexDirection: 'row',
    borderBottomWidth: GRID.ruleHair,
  },
  rail: { width: 4 },
  topicBody: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: GRID.outerMargin,
    paddingVertical: 14,
    gap: 10,
  },
  topicHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -12,
    marginLeft: -10,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subList: { paddingLeft: 42, gap: 4 },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: GRID.touchMin,
    paddingVertical: 4,
  },
  subMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  subTrash: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconHit48: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineSubForm: {
    paddingLeft: 42,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
    height: 40,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  topicActions: {
    paddingLeft: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingTop: 2,
  },
  reorderBtns: {
    flexDirection: 'row',
    gap: 12,
    marginLeft: 'auto',
  },
  skippedWrap: { borderBottomWidth: GRID.ruleHair },
  skippedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  skippedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: GRID.ruleHair,
  },
  menuList: { paddingBottom: 16 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 15,
    borderBottomWidth: GRID.ruleHair,
  },
  sheetBody: { padding: GRID.outerMargin, gap: 12 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    height: 48,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
});
