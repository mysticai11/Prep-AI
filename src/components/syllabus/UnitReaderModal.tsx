import React, { useEffect, useMemo, useState } from 'react';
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
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react-native';
import { OutlineButton, PrimaryButton } from '../primitives';
import { BreakdownSection } from './BreakdownSection';
import { useLearningStore } from '../../stores/useLearningStore';
import { buildMicroTargetBlocks } from '../../core/syllabusSearchTarget';
import { computeTopicProgress } from '../../core/trustAudit';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const DAY_CHOICES = [1, 2, 3, 5, 7] as const;
const MIN_CHOICES = [30, 45, 60, 90] as const;

export function UnitReaderModal({
  visible,
  topic,
  initialPlanMode = false,
  onEditTopic,
  onClose,
}: {
  visible: boolean;
  topic: DbCanonicalTopicRow | null;
  initialPlanMode?: boolean;
  onEditTopic: (topic: DbCanonicalTopicRow) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const todayDayIndex = useExamStore((s) => s.todayDayIndex);
  const setSelectedDayIndex = useExamStore((s) => s.setSelectedDayIndex);
  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addSubtopicToTopic = useExamStore((s) => s.addSubtopicToTopic);
  const removeSubtopicFromTopic = useExamStore((s) => s.removeSubtopicFromTopic);
  const scheduleUnitMicroPlan = useExamStore((s) => s.scheduleUnitMicroPlan);

  const [planMode, setPlanMode] = useState(initialPlanMode);
  const [scope, setScope] = useState<'REMAINING' | 'CUSTOM'>('REMAINING');
  const [pickedSubs, setPickedSubs] = useState<Record<string, boolean>>({});
  const [spreadDays, setSpreadDays] = useState<number>(3);
  const [minsPerDay, setMinsPerDay] = useState<number>(45);
  const [newSub, setNewSub] = useState('');
  const [showAddSub, setShowAddSub] = useState(false);
  const [showAdvancedBreakdown, setShowAdvancedBreakdown] = useState(false);
  const learnSubtopics = useLearningStore((s) => s.subtopics);
  const hasBreakdown = useMemo(
    () =>
      Boolean(
        topic &&
          learnSubtopics.some(
            (x) => x.workspace_id === activeWorkspaceId && x.syllabus_point_id === topic.id,
          ),
      ),
    [learnSubtopics, activeWorkspaceId, topic],
  );

  useEffect(() => {
    if (visible) {
      setPlanMode(initialPlanMode);
      setScope('REMAINING');
      setPickedSubs({});
      setShowAddSub(false);
    }
  }, [visible, topic?.id, initialPlanMode]);

  const prog = useMemo(() => (topic ? computeTopicProgress(topic) : null), [topic]);
  const allSubs = prog?.subtopics ?? [];
  const doneList = prog?.doneList ?? [];
  const remainingSubs = useMemo(
    () => allSubs.filter((s) => !doneList.includes(s)),
    [allSubs, doneList],
  );

  const customPickedList = useMemo(
    () => allSubs.filter((s) => Boolean(pickedSubs[s])),
    [allSubs, pickedSubs],
  );

  const previewBlocks = useMemo(() => {
    if (!topic) return [];
    const selectedSubtopics = scope === 'CUSTOM' ? customPickedList : null;
    if (scope === 'CUSTOM' && customPickedList.length === 0) return [];
    const selections =
      selectedSubtopics && selectedSubtopics.length > 0
        ? selectedSubtopics.map((sub, i) => ({
            key: `s_${i}`,
            kind: 'SUBTOPIC' as const,
            topicId: topic.id,
            subject: topic.subject,
            topicTitle: topic.title,
            subtopic: sub,
            isDone: doneList.includes(sub),
            estHours: 1,
          }))
        : [
            {
              key: `t_${topic.id}`,
              kind: 'TOPIC' as const,
              topicId: topic.id,
              subject: topic.subject,
              topicTitle: topic.title,
              remainingSubtopics: remainingSubs.length > 0 ? remainingSubs : allSubs,
              isDone: false,
              estHours: topic.est_hours,
            },
          ];

    return buildMicroTargetBlocks({
      selections,
      startDayIndex: todayDayIndex,
      spreadDays,
      minsPerItem: minsPerDay,
    });
  }, [topic, scope, customPickedList, doneList, remainingSubs, allSubs, todayDayIndex, spreadDays, minsPerDay]);

  if (!topic || !prog) return null;

  const isDone = prog.isStrictlyDone;
  const statusLabel =
    prog.totalSubtopics > 0
      ? `${prog.doneSubtopics}/${prog.totalSubtopics} DONE`
      : isDone
        ? 'DONE'
        : 'NOT STARTED';

  const handleClose = () => {
    setPlanMode(false);
    setShowAddSub(false);
    setNewSub('');
    setPickedSubs({});
    onClose();
  };

  const handleAddSub = () => {
    const clean = newSub.trim();
    if (!clean) return;
    addSubtopicToTopic(topic.id, clean);
    setNewSub('');
    setShowAddSub(false);
  };

  const handleConfirmSchedule = () => {
    if (scope === 'CUSTOM' && customPickedList.length === 0) {
      showKuonAlert('Pick subtopics', 'Select at least one subtopic to schedule.');
      return;
    }
    const added = scheduleUnitMicroPlan({
      topicId: topic.id,
      selectedSubtopics: scope === 'CUSTOM' ? customPickedList : null,
      spreadDays,
      minsPerDay,
      startDayIndex: todayDayIndex,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setPlanMode(false);
    setPickedSubs({});
    const goToday = spreadDays <= 1;
    showKuonAlert(
      'Added to schedule',
      `Scheduled ${added} day${added === 1 ? '' : 's'} starting Day ${todayDayIndex}. Completing each day updates this unit automatically.`,
      [
        { text: 'Stay here', style: 'cancel' },
        {
          text: goToday ? 'Open Today' : 'Open Plan',
          onPress: () => {
            setSelectedDayIndex(todayDayIndex);
            handleClose();
            router.push(goToday ? '/(tabs)' : '/(tabs)/plan');
          },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <Pressable
            onPress={() => (planMode ? setPlanMode(false) : handleClose())}
            style={styles.backHit}
            accessibilityLabel={planMode ? 'Back to unit' : 'Close unit reader'}
          >
            <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
          </Pressable>
          <View style={styles.flex1}>
            <Text style={[TYPE.label, { color: t.actionText }]}>
              {planMode ? 'SCHEDULE THIS UNIT' : topic.subject.toUpperCase()}
            </Text>
          </View>
          {!planMode ? (
            <Pressable
              onPress={() => {
                handleClose();
                onEditTopic(topic);
              }}
              style={styles.iconHit}
              accessibilityLabel="Edit unit"
            >
              <Edit3 size={18} strokeWidth={2} color={t.fg} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.unitTitle, { color: t.fg }]}>{topic.title}</Text>

          <View style={styles.metaRow}>
            <Text style={[TYPE.label, { color: isDone ? t.actionText : t.inkMuted }]}>
              {statusLabel}
            </Text>
            {topic.est_hours > 0 ? (
              <Text style={[TYPE.label, { color: t.inkMuted }]}>· {topic.est_hours}H EST</Text>
            ) : null}
            {!planMode && allSubs.length === 0 ? (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                  cycleTopicMastery(topic.id);
                }}
                style={[
                  styles.quickDoneBtn,
                  {
                    borderColor: isDone ? t.actionFill : t.controlOutline,
                    backgroundColor: isDone ? t.actionFill : 'transparent',
                  },
                ]}
              >
                <Text style={[TYPE.label, { color: isDone ? t.onFill : t.fg }]}>
                  {isDone ? 'DONE ✓' : 'MARK DONE'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {allSubs.length > 0 ? (
            <View style={[styles.progTrack, { backgroundColor: t.hairline }]}>
              <View
                style={[
                  styles.progFill,
                  {
                    width: `${Math.round((prog.doneSubtopics / Math.max(1, prog.totalSubtopics)) * 100)}%`,
                    backgroundColor: isDone ? t.actionFill : t.nowFill,
                  },
                ]}
              />
            </View>
          ) : null}

          {!planMode ? (
            hasBreakdown || showAdvancedBreakdown ? (
              <BreakdownSection
                workspaceId={activeWorkspaceId}
                syllabusPointId={topic.id}
                topicTitle={topic.title}
                subjectName={topic.subject}
              />
            ) : (
            <>
              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 22, marginBottom: 8 }]}>
                SUBTOPICS ({allSubs.length})
              </Text>
              {allSubs.length === 0 ? (
                <Text style={[styles.readerEmpty, { color: t.inkMuted }]}>
                  No subtopics listed yet. Add subtopics below to track partial progress or split this unit across multiple days.
                </Text>
              ) : (
                allSubs.map((st, idx) => {
                  const checked = doneList.includes(st);
                  return (
                    <View key={`${st}_${idx}`} style={[styles.subRow, { borderBottomColor: t.hairline }]}>
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => undefined);
                          toggleTopicSubtopicDone(topic.id, st);
                        }}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        style={styles.subMain}
                      >
                        <View
                          style={[
                            styles.checkBox,
                            {
                              borderColor: checked ? t.actionFill : t.controlOutline,
                              backgroundColor: checked ? t.actionFill : 'transparent',
                            },
                          ]}
                        >
                          {checked ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                        </View>
                        <Text
                          style={[
                            styles.subText,
                            {
                              color: checked ? t.inkMuted : t.fg,
                              textDecorationLine: checked ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {st}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          showKuonAlert('Remove subtopic?', `Remove "${st}"?`, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Remove',
                              style: 'destructive',
                              onPress: () => removeSubtopicFromTopic(topic.id, st),
                            },
                          ])
                        }
                        hitSlop={8}
                        style={styles.trashHit}
                      >
                        <Trash2 size={16} strokeWidth={1.8} color={t.inkMuted} />
                      </Pressable>
                    </View>
                  );
                })
              )}

              {showAddSub ? (
                <View style={styles.addSubForm}>
                  <TextInput
                    value={newSub}
                    onChangeText={setNewSub}
                    placeholder="Add a subtopic"
                    placeholderTextColor={t.inkMuted}
                    autoFocus
                    onSubmitEditing={handleAddSub}
                    style={[
                      styles.addSubInput,
                      { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                    ]}
                  />
                  <OutlineButton label="Add" variant="action" height={44} onPress={handleAddSub} />
                </View>
              ) : (
                <Pressable
                  onPress={() => setShowAddSub(true)}
                  style={styles.addSubTrigger}
                >
                  <Plus size={16} strokeWidth={2.2} color={t.actionText} />
                  <Text style={[TYPE.label, { color: t.actionText }]}>ADD SUBTOPIC</Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => setShowAdvancedBreakdown(true)}
                style={styles.addSubTrigger}
              >
                <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                  Open detailed breakdown (difficulty, practice & mastery) →
                </Text>
              </Pressable>
            </>
            )
          ) : (
            <View style={styles.planBody}>
              {allSubs.length > 0 ? (
                <>
                  <Text style={[TYPE.label, { color: t.inkMuted }]}>WHAT TO SCHEDULE</Text>
                  <View style={styles.chipRow}>
                    <Pressable
                      onPress={() => setScope('REMAINING')}
                      style={[
                        styles.chip,
                        {
                          borderColor: scope === 'REMAINING' ? t.actionFill : t.controlOutline,
                          backgroundColor: scope === 'REMAINING' ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: scope === 'REMAINING' ? t.onFill : t.fg }]}>
                        Remaining ({remainingSubs.length || allSubs.length})
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setScope('CUSTOM')}
                      style={[
                        styles.chip,
                        {
                          borderColor: scope === 'CUSTOM' ? t.actionFill : t.controlOutline,
                          backgroundColor: scope === 'CUSTOM' ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: scope === 'CUSTOM' ? t.onFill : t.fg }]}>
                        Pick specific ({customPickedList.length})
                      </Text>
                    </Pressable>
                  </View>

                  {scope === 'CUSTOM' ? (
                    <View style={[styles.pickList, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                      {allSubs.map((st, idx) => {
                        const on = Boolean(pickedSubs[st]);
                        return (
                          <Pressable
                            key={`${st}_${idx}`}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => undefined);
                              setPickedSubs((prev) => ({ ...prev, [st]: !prev[st] }));
                            }}
                            style={[styles.pickRow, { borderBottomColor: t.hairline }]}
                          >
                            <View
                              style={[
                                styles.checkBox,
                                {
                                  borderColor: on ? t.actionFill : t.controlOutline,
                                  backgroundColor: on ? t.actionFill : 'transparent',
                                },
                              ]}
                            >
                              {on ? <Check size={14} strokeWidth={2.8} color={t.onFill} /> : null}
                            </View>
                            <Text style={[styles.subText, { color: t.fg }]}>{st}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </>
              ) : null}

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 8 }]}>
                SPREAD ACROSS DAYS
              </Text>
              <View style={styles.chipRow}>
                {DAY_CHOICES.map((d) => {
                  const active = spreadDays === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setSpreadDays(d)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                        {d === 1 ? 'Today' : `${d}d`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 8 }]}>
                MINUTES PER DAY
              </Text>
              <View style={styles.chipRow}>
                {MIN_CHOICES.map((m) => {
                  const active = minsPerDay === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMinsPerDay(m)}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>{m}m</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 12 }]}>
                DAY-BY-DAY PREVIEW
              </Text>
              {previewBlocks.length === 0 ? (
                <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
                  Pick at least one subtopic above to see how your days split.
                </Text>
              ) : (
                previewBlocks.map((b, i) => (
                  <View
                    key={`${b.dayIndex}_${i}`}
                    style={[styles.previewRow, { borderColor: t.hairline, backgroundColor: t.plane }]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      DAY {b.dayIndex} · {b.mins}M
                    </Text>
                    <Text style={[TYPE.body, { color: t.fg, marginTop: 4 }]}>{b.title}</Text>
                    {b.targetSubtopics && b.targetSubtopics.length > 0 ? (
                      <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 4 }]}>
                        {b.targetSubtopics.join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
          {planMode ? (
            <PrimaryButton
              label={`Add ${previewBlocks.length || ''} Day${previewBlocks.length === 1 ? '' : 's'} to Schedule`}
              onPress={handleConfirmSchedule}
            />
          ) : (
            <PrimaryButton
              label="Schedule Unit / Subtopics"
              icon={<CalendarPlus size={17} strokeWidth={2.2} color={t.onFill} />}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                setPlanMode(true);
              }}
            />
          )}
        </View>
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
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },
  unitTitle: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 29,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  quickDoneBtn: {
    marginLeft: 'auto',
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  progTrack: {
    height: 4,
    marginTop: 14,
    overflow: 'hidden',
  },
  progFill: { height: 4 },
  readerEmpty: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 6,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: GRID.ruleHair,
    paddingVertical: 10,
    gap: 8,
  },
  subMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 40,
    paddingVertical: 4,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  subText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 16,
    lineHeight: 24,
  },
  trashHit: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSubTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 10,
  },
  addSubForm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  addSubInput: {
    flex: 1,
    height: 44,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  planBody: { marginTop: 20, gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickList: {
    borderWidth: GRID.ruleHair,
    marginTop: 4,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  previewRow: {
    borderWidth: GRID.ruleHair,
    padding: 14,
    marginTop: 4,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: GRID.ruleHair,
  },
});
