import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { OutlineButton } from '../primitives';
import {
  bandLabel,
  evaluateSubtopicState,
  learningStatusLabel,
  rollupTopicBreakdown,
} from '../../core/syllabusIntelligence/masteryEngine';
import { suggestOfflineBreakdown } from '../../core/syllabusIntelligence/importEnhancer';
import type {
  DifficultyLevel,
  PriorityLevel,
  SourceType,
} from '../../core/syllabusIntelligence/types';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

function sourceLabel(src: SourceType): string {
  switch (src) {
    case 'IMPORTED':
      return 'Imported';
    case 'GENERATED':
      return 'Suggested';
    case 'MODIFIED':
      return 'Edited';
    default:
      return 'Manual';
  }
}

export function BreakdownSection({
  workspaceId,
  syllabusPointId,
  topicTitle,
  subjectName,
}: {
  workspaceId: string;
  syllabusPointId: string;
  topicTitle: string;
  subjectName: string;
}) {
  const t = useTokens();
  const allSubtopics = useLearningStore((s) => s.subtopics);
  const allConcepts = useLearningStore((s) => s.concepts);
  const allPractice = useLearningStore((s) => s.practiceRecords);
  const thresholds = useLearningStore((s) => s.thresholds);

  const addSubtopic = useLearningStore((s) => s.addSubtopic);
  const updateSubtopic = useLearningStore((s) => s.updateSubtopic);
  const deleteSubtopic = useLearningStore((s) => s.deleteSubtopic);
  const moveSubtopic = useLearningStore((s) => s.moveSubtopic);
  const toggleSubtopicComplete = useLearningStore((s) => s.toggleSubtopicComplete);
  const removeTopicBreakdown = useLearningStore((s) => s.removeTopicBreakdown);
  const expandTopicOffline = useLearningStore((s) => s.expandTopicOffline);
  const addConcept = useLearningStore((s) => s.addConcept);
  const toggleConceptDone = useLearningStore((s) => s.toggleConceptDone);
  const deleteConcept = useLearningStore((s) => s.deleteConcept);
  const recordPractice = useLearningStore((s) => s.recordPractice);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSubTitle, setNewSubTitle] = useState('');
  const [newSubMins, setNewSubMins] = useState('30');
  const [newSubDiff, setNewSubDiff] = useState<DifficultyLevel>('MEDIUM');
  const [newSubPrio, setNewSubPrio] = useState<PriorityLevel>('MEDIUM');
  const [newConceptDraft, setNewConceptDraft] = useState('');
  const [practiceForId, setPracticeForId] = useState<string | null>(null);
  const [pracAttempted, setPracAttempted] = useState('10');
  const [pracCorrect, setPracCorrect] = useState('');
  const [pracMins, setPracMins] = useState('15');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const subtopics = useMemo(
    () =>
      allSubtopics
        .filter((x) => x.workspace_id === workspaceId && x.syllabus_point_id === syllabusPointId)
        .sort((a, b) => a.order_index - b.order_index),
    [allSubtopics, workspaceId, syllabusPointId],
  );

  const rollup = useMemo(
    () =>
      rollupTopicBreakdown({
        syllabusPointId,
        subtopics,
        concepts: allConcepts,
        practiceRecords: allPractice,
        thresholds,
      }),
    [syllabusPointId, subtopics, allConcepts, allPractice, thresholds],
  );

  const offlineMatches = useMemo(
    () => suggestOfflineBreakdown(topicTitle, subjectName),
    [topicTitle, subjectName],
  );

  const handleAddSubtopic = () => {
    const clean = newSubTitle.trim();
    if (!clean) return;
    addSubtopic({
      workspaceId,
      syllabusPointId,
      title: clean,
      estMins: Math.max(5, Number(newSubMins) || 30),
      difficulty: newSubDiff,
      priority: newSubPrio,
      sourceType: 'MANUAL',
    });
    setNewSubTitle('');
    setShowAddForm(false);
    Haptics.selectionAsync().catch(() => undefined);
  };

  const handleExpandOffline = () => {
    if (offlineMatches.length === 0) {
      showKuonAlert(
        'No offline template',
        'No built-in breakdown matches this exact topic. Add your own subtopics manually below.',
      );
      return;
    }
    showKuonAlert(
      'Add suggested breakdown?',
      `Adds ${offlineMatches.length} editable subtopics labeled "Suggested" (offline template, not official syllabus text).`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add suggested',
          onPress: () => {
            expandTopicOffline({
              workspaceId,
              syllabusPointId,
              topicTitle,
              subjectName,
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => undefined,
            );
          },
        },
      ],
    );
  };

  const handleSavePractice = (subId: string) => {
    const attempted = Math.max(0, Math.floor(Number(pracAttempted) || 0));
    const correct = Math.max(0, Math.min(attempted, Math.floor(Number(pracCorrect) || 0)));
    if (attempted <= 0) {
      showKuonAlert('Enter questions attempted', 'Enter how many questions you practiced.');
      return;
    }
    recordPractice({
      workspaceId,
      syllabusPointId,
      subtopicId: subId,
      sourceKind: 'MANUAL',
      attempted,
      correct,
      timeSpentSec: Math.max(0, Math.round((Number(pracMins) || 0) * 60)),
    });
    setPracticeForId(null);
    setPracCorrect('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  };

  return (
    <View style={[styles.wrap, { borderTopColor: t.fg }]}>
      <View style={styles.headRow}>
        <Text style={[TYPE.label, { color: t.fg, flex: 1 }]}>
          LEARNING BREAKDOWN ({subtopics.length})
        </Text>
        {subtopics.length > 0 ? (
          <Pressable
            onPress={() =>
              showKuonAlert(
                'Remove breakdown?',
                'Removes these subtopics and concepts from this unit. Your practice records remain saved.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Remove',
                    style: 'destructive',
                    onPress: () => removeTopicBreakdown(workspaceId, syllabusPointId),
                  },
                ],
              )
            }
            hitSlop={8}
          >
            <Text style={[TYPE.label, { color: t.nowText }]}>CLEAR</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Separate Coverage vs Mastery strip (never conflate completion with mastery) */}
      <View style={[styles.meterGrid, { backgroundColor: t.plane, borderColor: t.hairline }]}>
        <View style={[styles.meterCell, { borderRightWidth: GRID.ruleHair, borderRightColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>COVERAGE</Text>
          <Text style={[TYPE.title, { color: t.fg, marginTop: 2 }]}>
            {subtopics.length > 0 ? `${rollup.subtopicsCompleted}/${rollup.subtopicsTotal}` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
            {rollup.conceptsTotal > 0
              ? `${rollup.conceptsCompleted}/${rollup.conceptsTotal} concepts`
              : 'Subtopics done'}
          </Text>
        </View>
        <View style={styles.meterCell}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>MASTERY</Text>
          <Text
            style={[
              TYPE.title,
              {
                color:
                  rollup.status === 'NEEDS_PRACTICE'
                    ? t.nowText
                    : rollup.status === 'MASTERED'
                      ? t.actionText
                      : t.fg,
                marginTop: 2,
              },
            ]}
          >
            {rollup.accuracyPct !== null ? `${rollup.accuracyPct}%` : '—'}
          </Text>
          <Text style={[TYPE.meta, { color: t.inkMuted }]}>
            {bandLabel(rollup.band)}
            {rollup.attemptedCount > 0 ? ` · ${rollup.attemptedCount} Q` : ''}
          </Text>
        </View>
      </View>

      {subtopics.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
            Optional layer: divide a broad topic into subtopics, concepts, durations, and practice accuracy.
          </Text>
          <View style={styles.btnRow}>
            {offlineMatches.length > 0 ? (
              <OutlineButton
                label={`Expand (${offlineMatches.length} suggested)`}
                variant="action"
                height={44}
                icon={<Sparkles size={15} strokeWidth={2} color={t.actionText} />}
                onPress={handleExpandOffline}
                style={styles.flex1}
              />
            ) : null}
            <OutlineButton
              label="Add subtopic"
              height={44}
              icon={<Plus size={15} strokeWidth={2} color={t.fg} />}
              onPress={() => setShowAddForm(true)}
              style={styles.flex1}
            />
          </View>
        </View>
      ) : (
        <View style={styles.list}>
          {subtopics.map((st, idx) => {
            const ev = evaluateSubtopicState({
              subtopic: st,
              concepts: allConcepts,
              practiceRecords: allPractice,
              thresholds,
            });
            const isOpen = expandedId === st.id;
            const cons = allConcepts
              .filter((c) => c.subtopic_id === st.id)
              .sort((a, b) => a.order_index - b.order_index);
            const done = ev.completionPct >= 100;
            const statusColor =
              ev.learningStatus === 'MASTERED'
                ? t.actionText
                : ev.learningStatus === 'NEEDS_PRACTICE'
                  ? t.nowText
                  : t.inkMuted;

            return (
              <View
                key={st.id}
                style={[styles.subCard, { borderBottomColor: t.hairline, backgroundColor: t.bg }]}
              >
                <View style={styles.subHead}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      toggleSubtopicComplete(st.id);
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                    accessibilityLabel={`Toggle ${st.title}`}
                    style={styles.checkHit}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: done ? t.actionFill : t.controlOutline,
                          backgroundColor: done ? t.actionFill : 'transparent',
                        },
                      ]}
                    >
                      {done ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => setExpandedId(isOpen ? null : st.id)}
                    style={styles.subInfo}
                    accessibilityRole="button"
                    accessibilityLabel={`Expand ${st.title}`}
                  >
                    <Text
                      style={[
                        TYPE.body,
                        {
                          color: done ? t.inkMuted : t.fg,
                          textDecorationLine: done ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {st.title}
                    </Text>
                    <Text style={[TYPE.meta, { color: statusColor, marginTop: 2 }]}>
                      {learningStatusLabel(ev.learningStatus)}
                      {ev.accuracyPct !== null ? ` (${ev.accuracyPct}%)` : ''}
                      {` · ${st.est_mins}m · ${st.difficulty.toLowerCase()} · ${sourceLabel(st.source_type)}`}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setExpandedId(isOpen ? null : st.id)}
                    style={styles.expandHit}
                    accessibilityLabel={isOpen ? 'Collapse subtopic' : 'Expand subtopic'}
                  >
                    {isOpen ? (
                      <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
                    ) : (
                      <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
                    )}
                  </Pressable>
                </View>

                {isOpen ? (
                  <View style={[styles.detailPane, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                    {/* Priority & difficulty & order controls */}
                    <View style={styles.metaBar}>
                      <Pressable
                        onPress={() => {
                          const nextDiff: DifficultyLevel =
                            st.difficulty === 'EASY'
                              ? 'MEDIUM'
                              : st.difficulty === 'MEDIUM'
                                ? 'HARD'
                                : 'EASY';
                          updateSubtopic(st.id, { difficulty: nextDiff });
                        }}
                        style={[styles.miniBtn, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
                      >
                        <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]}>
                          {st.difficulty}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          const nextPrio: PriorityLevel =
                            st.priority === 'LOW'
                              ? 'MEDIUM'
                              : st.priority === 'MEDIUM'
                                ? 'HIGH'
                                : 'LOW';
                          updateSubtopic(st.id, { priority: nextPrio });
                        }}
                        style={[styles.miniBtn, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
                      >
                        <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]}>
                          {st.priority} PRIO
                        </Text>
                      </Pressable>
                      <View style={styles.flex1} />
                      <Pressable
                        onPress={() => moveSubtopic(st.id, 'UP')}
                        disabled={idx === 0}
                        style={styles.iconBtn}
                        accessibilityLabel="Move up"
                      >
                        <ArrowUp size={16} strokeWidth={2} color={idx === 0 ? t.hairline : t.fg} />
                      </Pressable>
                      <Pressable
                        onPress={() => moveSubtopic(st.id, 'DOWN')}
                        disabled={idx === subtopics.length - 1}
                        style={styles.iconBtn}
                        accessibilityLabel="Move down"
                      >
                        <ArrowDown
                          size={16}
                          strokeWidth={2}
                          color={idx === subtopics.length - 1 ? t.hairline : t.fg}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          showKuonAlert('Delete subtopic?', `Remove "${st.title}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => deleteSubtopic(st.id),
                            },
                          ])
                        }
                        style={styles.iconBtn}
                        accessibilityLabel="Delete subtopic"
                      >
                        <Trash2 size={16} strokeWidth={1.9} color={t.nowText} />
                      </Pressable>
                    </View>

                    {/* Restore original wording when edited */}
                    {st.original_title && st.original_title !== st.title ? (
                      <Pressable
                        onPress={() =>
                          updateSubtopic(st.id, { title: st.original_title ?? st.title })
                        }
                        style={styles.inlineLink}
                      >
                        <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                          RESTORE: {st.original_title}
                        </Text>
                      </Pressable>
                    ) : null}

                    {/* Nested concepts */}
                    <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 4 }]}>
                      CONCEPTS ({cons.filter((c) => c.is_done === 1).length}/{cons.length})
                    </Text>
                    {cons.map((c) => (
                      <View key={c.id} style={[styles.conceptRow, { borderBottomColor: t.hairline }]}>
                        <Pressable
                          onPress={() => toggleConceptDone(c.id)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: c.is_done === 1 }}
                          style={styles.conceptMain}
                        >
                          <View
                            style={[
                              styles.checkSm,
                              {
                                borderColor: c.is_done === 1 ? t.actionFill : t.controlOutline,
                                backgroundColor: c.is_done === 1 ? t.actionFill : 'transparent',
                              },
                            ]}
                          >
                            {c.is_done === 1 ? (
                              <Check size={11} strokeWidth={2.8} color={t.onFill} />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              TYPE.bodyMuted,
                              {
                                flex: 1,
                                color: c.is_done === 1 ? t.inkMuted : t.fg,
                                textDecorationLine: c.is_done === 1 ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {c.title}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => deleteConcept(c.id)} hitSlop={8}>
                          <Trash2 size={14} strokeWidth={1.8} color={t.inkMuted} />
                        </Pressable>
                      </View>
                    ))}
                    <View style={styles.addRow}>
                      <TextInput
                        value={newConceptDraft}
                        onChangeText={setNewConceptDraft}
                        placeholder="Add concept..."
                        placeholderTextColor={t.inkMuted}
                        returnKeyType="done"
                        onSubmitEditing={() => {
                          if (!newConceptDraft.trim()) return;
                          addConcept({
                            workspaceId,
                            subtopicId: st.id,
                            title: newConceptDraft,
                            sourceType: 'MANUAL',
                          });
                          setNewConceptDraft('');
                        }}
                        style={[
                          styles.inputSm,
                          { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
                        ]}
                      />
                      <OutlineButton
                        label="Add"
                        height={40}
                        onPress={() => {
                          if (!newConceptDraft.trim()) return;
                          addConcept({
                            workspaceId,
                            subtopicId: st.id,
                            title: newConceptDraft,
                            sourceType: 'MANUAL',
                          });
                          setNewConceptDraft('');
                        }}
                      />
                    </View>

                    {/* Practice logging */}
                    <View style={styles.btnRow}>
                      <OutlineButton
                        label={practiceForId === st.id ? 'Cancel practice' : 'Log practice'}
                        variant={ev.needsAttention ? 'now' : 'action'}
                        height={42}
                        onPress={() =>
                          setPracticeForId(practiceForId === st.id ? null : st.id)
                        }
                        style={styles.flex1}
                      />
                      <OutlineButton
                        label={editingNoteId === st.id ? 'Close note' : 'Note'}
                        height={42}
                        onPress={() => {
                          if (editingNoteId === st.id) {
                            setEditingNoteId(null);
                          } else {
                            setNoteDraft(st.notes);
                            setEditingNoteId(st.id);
                          }
                        }}
                        style={styles.flex1}
                      />
                    </View>

                    {practiceForId === st.id ? (
                      <View style={[styles.subForm, { borderColor: t.hairline, backgroundColor: t.bg }]}>
                        <View style={styles.btnRow}>
                          <View style={styles.flex1}>
                            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>
                              ATTEMPTED
                            </Text>
                            <TextInput
                              value={pracAttempted}
                              onChangeText={setPracAttempted}
                              keyboardType="number-pad"
                              returnKeyType="next"
                              style={[styles.inputSm, { borderColor: t.controlOutline, color: t.fg }]}
                            />
                          </View>
                          <View style={styles.flex1}>
                            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>
                              CORRECT
                            </Text>
                            <TextInput
                              value={pracCorrect}
                              onChangeText={setPracCorrect}
                              keyboardType="number-pad"
                              returnKeyType="next"
                              style={[styles.inputSm, { borderColor: t.controlOutline, color: t.fg }]}
                            />
                          </View>
                          <View style={styles.flex1}>
                            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>
                              MINUTES
                            </Text>
                            <TextInput
                              value={pracMins}
                              onChangeText={setPracMins}
                              keyboardType="number-pad"
                              returnKeyType="done"
                              style={[styles.inputSm, { borderColor: t.controlOutline, color: t.fg }]}
                            />
                          </View>
                        </View>
                        <OutlineButton
                          label="Save practice record"
                          variant="action"
                          height={42}
                          onPress={() => handleSavePractice(st.id)}
                        />
                      </View>
                    ) : null}

                    {editingNoteId === st.id ? (
                      <View style={styles.subForm}>
                        <TextInput
                          value={noteDraft}
                          onChangeText={setNoteDraft}
                          multiline
                          placeholder="Notes, mistakes, formulas..."
                          placeholderTextColor={t.inkMuted}
                          style={[
                            styles.noteBox,
                            { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
                          ]}
                        />
                        <OutlineButton
                          label="Save note"
                          variant="action"
                          height={40}
                          onPress={() => {
                            updateSubtopic(st.id, { notes: noteDraft });
                            setEditingNoteId(null);
                          }}
                        />
                      </View>
                    ) : st.notes ? (
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>{st.notes}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {showAddForm ? (
        <View style={[styles.subForm, { borderColor: t.hairline, backgroundColor: t.plane }]}>
          <TextInput
            value={newSubTitle}
            onChangeText={setNewSubTitle}
            placeholder="Subtopic name"
            placeholderTextColor={t.inkMuted}
            returnKeyType="next"
            style={[styles.inputSm, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
          />
          <View style={styles.btnRow}>
            <TextInput
              value={newSubMins}
              onChangeText={setNewSubMins}
              keyboardType="number-pad"
              placeholder="Mins"
              placeholderTextColor={t.inkMuted}
              returnKeyType="done"
              style={[
                styles.inputSm,
                { width: 78, borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
              ]}
            />
            <Pressable
              onPress={() =>
                setNewSubDiff((d) =>
                  d === 'EASY' ? 'MEDIUM' : d === 'MEDIUM' ? 'HARD' : 'EASY',
                )
              }
              style={[styles.miniBtn, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
            >
              <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]}>{newSubDiff}</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setNewSubPrio((p) => (p === 'LOW' ? 'MEDIUM' : p === 'MEDIUM' ? 'HIGH' : 'LOW'))
              }
              style={[styles.miniBtn, { borderColor: t.controlOutline, backgroundColor: t.bg }]}
            >
              <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]}>{newSubPrio}</Text>
            </Pressable>
          </View>
          <View style={styles.btnRow}>
            <OutlineButton label="Cancel" height={42} onPress={() => setShowAddForm(false)} style={styles.flex1} />
            <OutlineButton label="Save subtopic" variant="action" height={42} onPress={handleAddSubtopic} style={styles.flex1} />
          </View>
        </View>
      ) : subtopics.length > 0 ? (
        <View style={styles.btnRow}>
          <OutlineButton
            label="Add subtopic"
            height={42}
            icon={<Plus size={15} strokeWidth={2} color={t.fg} />}
            onPress={() => setShowAddForm(true)}
            style={styles.flex1}
          />
          {offlineMatches.length > 0 ? (
            <OutlineButton
              label="Suggest more"
              variant="action"
              height={42}
              onPress={handleExpandOffline}
              style={styles.flex1}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: GRID.ruleThick,
    gap: 12,
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meterGrid: {
    flexDirection: 'row',
    borderWidth: GRID.ruleHair,
  },
  meterCell: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  emptyBox: { gap: 10 },
  list: { gap: 0 },
  subCard: { borderBottomWidth: GRID.ruleHair },
  subHead: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: GRID.touchMin,
    paddingVertical: 8,
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSm: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subInfo: { flex: 1, paddingRight: 8 },
  expandHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  detailPane: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  metaBar: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  miniBtn: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineLink: { paddingVertical: 4 },
  conceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: GRID.ruleHair,
  },
  conceptMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  subForm: { padding: 10, borderWidth: GRID.ruleHair, gap: 8 },
  inputSm: {
    flex: 1,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 40,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  noteBox: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 72,
    textAlignVertical: 'top',
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
});
