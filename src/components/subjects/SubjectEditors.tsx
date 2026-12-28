import React, { useEffect, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SheetModal } from '../SheetModal';
import { PartialSplitSheet } from './PartialSplitSheet';
import { SimpleCalendarPicker } from '../primitives/SimpleCalendarPicker';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { matchCoveredSubtopicsFromInput } from '../../core/topicContinuity';
import { parseStringList } from '../../core/trustAudit';
import type { StudyDate } from '../../types/schema';
import type {
  DbCanonicalTopicRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
} from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, TYPE } from '../../theme/tokens';

export function CustomizeSubjectSheet({
  visible,
  subjectId,
  existingConfig,
  onAddTopic,
  onClose,
}: {
  visible: boolean;
  subjectId: string | null;
  existingConfig?: DbSubjectConfigRow | null;
  onAddTopic: (sub: string) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const configureSubjectMode = useExamStore((s) => s.configureSubjectMode);

  const [mode, setMode] = useState<'topic_based' | 'class_based'>('topic_based');
  const [courseName, setCourseName] = useState('');
  const [totalClasses, setTotalClasses] = useState('90');
  const [perDay, setPerDay] = useState('1');

  useEffect(() => {
    if (!visible || !subjectId) return;
    setMode(existingConfig?.tracking_mode ?? 'topic_based');
    setCourseName(existingConfig?.course_name ?? (subjectId === 'Maths' ? 'Maths Hero' : `${subjectId} Course`));
    setTotalClasses(String(existingConfig?.total_classes ?? 90));
    setPerDay(String(existingConfig?.classes_per_day ?? 1));
  }, [visible, subjectId, existingConfig]);

  return (
    <SheetModal
      visible={visible}
      title={`Customize ${subjectId ?? 'Subject'}`}
      onClose={onClose}
    >
      <View style={styles.body}>
        <Text style={[TYPE.meta, { color: t.soft }]}>Tracking Mode</Text>
        <View style={styles.row}>
          {(
            [
              ['topic_based', 'Topic-Based'],
              ['class_based', 'Class-Based'],
            ] as const
          ).map(([id, label]) => {
            const active = mode === id;
            return (
              <Pressable
                key={id}
                onPress={() => setMode(id)}
                style={[
                  styles.segBtn,
                  {
                    borderColor: active ? t.ink : t.rule,
                    backgroundColor: active ? t.ink : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.segText, { color: active ? t.onInk : t.text }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {mode === 'class_based' ? (
          <>
            <View style={styles.field}>
              <Text style={[TYPE.meta, { color: t.soft }]}>Course Name</Text>
              <TextInput
                value={courseName}
                onChangeText={setCourseName}
                placeholder="e.g. Maths Hero"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Course name"
                returnKeyType="next"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
            <View style={styles.row}>
              <View style={[styles.field, styles.flex1]}>
                <Text style={[TYPE.meta, { color: t.soft }]}>Total Classes</Text>
                <TextInput
                  value={totalClasses}
                  onChangeText={setTotalClasses}
                  keyboardType="number-pad"
                  style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
                />
              </View>
              <View style={[styles.field, styles.flex1]}>
                <Text style={[TYPE.meta, { color: t.soft }]}>Classes / Day</Text>
                <TextInput
                  value={perDay}
                  onChangeText={setPerDay}
                  keyboardType="number-pad"
                  style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
                />
              </View>
            </View>
            <Text style={[TYPE.meta, { color: t.soft }]}>
              Existing completed classes, notes, PDFs, and topic tags are always preserved when resizing.
            </Text>
          </>
        ) : (
          <Text style={[TYPE.meta, { color: t.soft }]}>
            Schedules remaining syllabus topics in your exact syllabus order across study days.
          </Text>
        )}

        <Pressable
          onPress={() => {
            if (!subjectId) return;
            configureSubjectMode({
              subjectId,
              trackingMode: mode,
              courseName,
              totalClasses: Number(totalClasses) || 90,
              classesPerDay: Number(perDay) || 1,
            });
            onClose();
          }}
          style={[styles.primaryBtn, { backgroundColor: t.donebg }]}
        >
          <Text style={[styles.primaryText, { color: t.onFill }]}>Save Mode</Text>
        </Pressable>

        {subjectId ? (
          <Pressable
            onPress={() => {
              onClose();
              onAddTopic(subjectId);
            }}
            style={[styles.outlineBtn, { borderColor: t.rule }]}
          >
            <Text style={[styles.segText, { color: t.ink }]}>+ Add Custom Topic to {subjectId}</Text>
          </Pressable>
        ) : null}
      </View>
    </SheetModal>
  );
}

export function TopicEditorSheet({
  visible,
  mode,
  defaultSubject,
  subjects,
  topic,
  isDeltaInitial,
  onClose,
}: {
  visible: boolean;
  mode: 'CREATE' | 'EDIT';
  defaultSubject: string;
  subjects: string[];
  topic: DbCanonicalTopicRow | null;
  isDeltaInitial?: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const addCustomTopic = useExamStore((s) => s.addCustomTopic);
  const updateTopicDetails = useExamStore((s) => s.updateTopicDetails);
  const moveTopicPriority = useExamStore((s) => s.moveTopicPriority);
  const deleteCustomTopic = useExamStore((s) => s.deleteCustomTopic);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(defaultSubject);
  const [yieldMarks, setYieldMarks] = useState('3');
  const [estHours, setEstHours] = useState('3');
  const [subtopicsText, setSubtopicsText] = useState('');
  const [courseGuidance, setCourseGuidance] = useState('');
  const [isHighYield, setIsHighYield] = useState(false);
  const [isDelta, setIsDelta] = useState(false);
  const [skipped, setSkipped] = useState(0);

  useEffect(() => {
    if (!visible) return;
    if (mode === 'EDIT' && topic) {
      setTitle(topic.title);
      setSubject(topic.subject);
      setYieldMarks(String(topic.yield_marks));
      setEstHours(String(topic.est_hours));
      try {
        const arr = JSON.parse(topic.subtopics_json || '[]') as string[];
        setSubtopicsText(arr.join('\n'));
      } catch {
        setSubtopicsText('');
      }
      setCourseGuidance(topic.course_guidance ?? '');
      setIsHighYield(topic.is_high_yield === 1);
      setIsDelta(Boolean(isDeltaInitial));
      setSkipped(topic.skipped);
    } else {
      setTitle('');
      setSubject(defaultSubject || subjects[0] || 'Computers');
      setYieldMarks('3');
      setEstHours('3');
      setSubtopicsText('');
      setCourseGuidance('');
      setIsHighYield(false);
      setIsDelta(false);
      setSkipped(0);
    }
  }, [visible, mode, topic, defaultSubject, subjects, isDeltaInitial]);

  const handleSave = () => {
    if (!title.trim()) {
      showKuonAlert('Title required', 'Enter a topic name.');
      return;
    }
    const subtopics = subtopicsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (mode === 'EDIT' && topic) {
      updateTopicDetails({
        topicId: topic.id,
        title,
        subject,
        yieldMarks: Number(yieldMarks) || topic.yield_marks,
        estHours: Number(estHours) || topic.est_hours,
        subtopics,
        courseGuidance: courseGuidance.trim() || null,
        isHighYield,
        isDelta,
        skipped,
      });
    } else {
      addCustomTopic({
        title,
        subject,
        yieldMarks: Number(yieldMarks) || 3,
        estHours: Number(estHours) || 3,
        subtopics,
        courseGuidance: courseGuidance.trim() || null,
        isHighYield,
        isDelta,
      });
    }
    onClose();
  };

  return (
    <SheetModal
      visible={visible}
      title={mode === 'EDIT' ? 'Edit Topic' : 'Add Custom Topic'}
      onClose={onClose}
    >
      <View style={styles.body}>
        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Topic Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. J&K Panchayati Raj Act 1989"
            placeholderTextColor={t.inkMuted}
            accessibilityLabel="Topic title"
            returnKeyType="next"
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Subject</Text>
          <View style={styles.wrapRow}>
            {subjects.map((sub) => {
              const active = subject === sub;
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSubject(sub)}
                  style={[
                    styles.chip,
                    { borderColor: active ? t.ink : t.rule, backgroundColor: active ? t.ink : 'transparent' },
                  ]}
                >
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                    {sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Marks Weightage</Text>
            <TextInput
              value={yieldMarks}
              onChangeText={setYieldMarks}
              keyboardType="decimal-pad"
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
            />
          </View>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Est. Hours</Text>
            <TextInput
              value={estHours}
              onChangeText={setEstHours}
              keyboardType="decimal-pad"
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
            />
          </View>
        </View>

        <View style={styles.row}>
          <Pressable
            onPress={() => setIsHighYield((v) => !v)}
            style={[styles.segBtn, { borderColor: isHighYield ? t.ink : t.rule, backgroundColor: isHighYield ? t.wash : 'transparent' }]}
          >
            <Text style={[styles.segText, { color: isHighYield ? t.ink : t.text }]}>
              {isHighYield ? 'High-Yield ✓' : 'High-Yield'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setIsDelta((v) => !v)}
            style={[styles.segBtn, { borderColor: isDelta ? t.rose : t.rule, backgroundColor: isDelta ? t.wash : 'transparent' }]}
          >
            <Text style={[styles.segText, { color: isDelta ? t.rose : t.text }]}>
              {isDelta ? 'Exam-Delta ✓' : 'Exam-Delta'}
            </Text>
          </Pressable>
        </View>

        {mode === 'EDIT' && topic ? (
          <View style={styles.row}>
            <Pressable
              onPress={() => moveTopicPriority(topic.id, 'UP')}
              style={[styles.segBtn, { borderColor: t.rule }]}
            >
              <Text style={[styles.segText, { color: t.text }]}>↑ Priority</Text>
            </Pressable>
            <Pressable
              onPress={() => moveTopicPriority(topic.id, 'DOWN')}
              style={[styles.segBtn, { borderColor: t.rule }]}
            >
              <Text style={[styles.segText, { color: t.text }]}>↓ Priority</Text>
            </Pressable>
            <Pressable
              onPress={() => setSkipped((v) => (v === 1 ? 0 : 1))}
              style={[styles.segBtn, { borderColor: skipped === 1 ? t.rose : t.rule }]}
            >
              <Text style={[styles.segText, { color: skipped === 1 ? t.rose : t.text }]}>
                {skipped === 1 ? 'Restore' : 'Skip'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Subtopics (one per line)</Text>
          <TextInput
            value={subtopicsText}
            onChangeText={setSubtopicsText}
            multiline
            placeholder={'Section 1\nSection 2\nKey Amendments'}
            placeholderTextColor={t.soft}
            style={[styles.input, styles.multiInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Course / Keep-Skip note</Text>
          <TextInput
            value={courseGuidance}
            onChangeText={setCourseGuidance}
            placeholder="e.g. KEEP — Chapter 4"
            placeholderTextColor={t.soft}
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
        </View>

        <Pressable onPress={handleSave} style={[styles.primaryBtn, { backgroundColor: t.donebg }]}>
          <Text style={[styles.primaryText, { color: t.onFill }]}>{mode === 'EDIT' ? 'Save Changes' : 'Add Topic'}</Text>
        </Pressable>

        {mode === 'EDIT' && topic && (topic.is_custom ?? 0) === 1 ? (
          <Pressable
            onPress={() => {
              showKuonAlert('Delete custom topic?', `Remove "${topic.title}" permanently?`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    deleteCustomTopic(topic.id);
                    onClose();
                  },
                },
              ]);
            }}
            style={[styles.outlineBtn, { borderColor: t.rose }]}
          >
            <Text style={[styles.segText, { color: t.rose }]}>Delete Custom Topic</Text>
          </Pressable>
        ) : null}
      </View>
    </SheetModal>
  );
}

export function StudyBlockEditorSheet({
  visible,
  mode,
  defaultDayIndex,
  subjects,
  block,
  onClose,
}: {
  visible: boolean;
  mode: 'CREATE' | 'EDIT';
  defaultDayIndex: number;
  subjects: string[];
  block: DbStudyBlockRow | null;
  onClose: () => void;
}) {
  const t = useTokens();
  const addCustomStudyBlock = useExamStore((s) => s.addCustomStudyBlock);
  const updateStudyBlock = useExamStore((s) => s.updateStudyBlock);
  const deleteStudyBlock = useExamStore((s) => s.deleteStudyBlock);
  const makeBlockNext = useExamStore((s) => s.makeBlockNext);
  const pushBlockToTomorrow = useExamStore((s) => s.pushBlockToTomorrow);
  const moveBlockToDay = useExamStore((s) => s.moveBlockToDay);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const updateBlockMeta = useLearningStore((s) => s.updateBlockMeta);
  const recordPractice = useLearningStore((s) => s.recordPractice);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const addSubtopicToTopic = useExamStore((s) => s.addSubtopicToTopic);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(subjects[0] ?? 'Computers');
  const [mins, setMins] = useState('45');
  const [actualMins, setActualMins] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [pracAttempted, setPracAttempted] = useState('');
  const [pracCorrect, setPracCorrect] = useState('');
  const [coveredInput, setCoveredInput] = useState('');
  const [dayIndex, setDayIndex] = useState(String(defaultDayIndex));
  const [showPartial, setShowPartial] = useState(false);
  const [showPickDay, setShowPickDay] = useState(false);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;
  const wsStart = (
    ws?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(ws.start_date)
      ? ws.start_date
      : todayIso
  ) as StudyDate;

  useEffect(() => {
    if (!visible) return;
    if (mode === 'EDIT' && block) {
      setTitle(block.title);
      setSubject(block.subject);
      setMins(String(block.mins));
      setActualMins(block.actual_mins ? String(block.actual_mins) : '');
      setIsLocked((block.is_locked ?? 0) === 1);
      setPracAttempted('');
      setPracCorrect('');
      setCoveredInput('');
      setDayIndex(String(block.day_index));
    } else {
      setTitle('');
      setSubject(subjects[0] ?? 'Computers');
      setMins('45');
      setActualMins('');
      setIsLocked(false);
      setPracAttempted('');
      setPracCorrect('');
      setCoveredInput('');
      setDayIndex(String(defaultDayIndex));
    }
  }, [visible, mode, block, defaultDayIndex, subjects]);

  return (
    <SheetModal
      visible={visible}
      title={mode === 'EDIT' ? 'Edit Study Block' : `Add Block (Day ${defaultDayIndex})`}
      onClose={onClose}
    >
      <View style={styles.body}>
        {mode === 'EDIT' && block && block.status === 'PENDING' ? (
          <View style={styles.field}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Quick actions</Text>
            <View style={styles.wrapRow}>
              <Pressable
                onPress={() => setShowPartial(true)}
                accessibilityRole="button"
                accessibilityLabel="Finished part of this task"
                style={[styles.chip, { borderColor: t.actionFill, backgroundColor: t.plane, minHeight: 44 }]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.actionText }}>
                  Finished part
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  makeBlockNext(block.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Make this task next up"
                style={[styles.chip, { borderColor: t.rule, minHeight: 44 }]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.text }}>
                  Make Next
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  pushBlockToTomorrow(block.id);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Move to tomorrow"
                style={[styles.chip, { borderColor: t.rule, minHeight: 44 }]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.text }}>
                  Tomorrow
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowPickDay((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel="Pick another day"
                style={[styles.chip, { borderColor: showPickDay ? t.actionFill : t.rule, minHeight: 44 }]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.actionText }}>
                  {showPickDay ? 'Close calendar' : 'Pick day'}
                </Text>
              </Pressable>
            </View>
            {showPickDay ? (
              <SimpleCalendarPicker
                selectedDate={addDays(wsStart, Math.max(0, block.day_index - 1))}
                minDate={todayIso}
                onSelectDate={(iso) => {
                  const targetIdx = Math.max(1, diffDays(wsStart, iso as StudyDate) + 1);
                  moveBlockToDay(block.id, targetIdx);
                  setShowPickDay(false);
                  onClose();
                }}
              />
            ) : null}
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Block Title</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Revision: Excel Formulas + 20 PYQs"
            placeholderTextColor={t.inkMuted}
            accessibilityLabel="Block title"
            returnKeyType="next"
            style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[TYPE.meta, { color: t.soft }]}>Subject</Text>
          <View style={styles.wrapRow}>
            {subjects.map((sub) => {
              const active = subject === sub;
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSubject(sub)}
                  style={[
                    styles.chip,
                    { borderColor: active ? t.ink : t.rule, backgroundColor: active ? t.ink : 'transparent' },
                  ]}
                >
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                    {sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Minutes</Text>
            <TextInput
              value={mins}
              onChangeText={setMins}
              keyboardType="number-pad"
              accessibilityLabel="Minutes"
              returnKeyType="next"
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
            />
          </View>
          <View style={[styles.field, styles.flex1]}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Day #</Text>
            <TextInput
              value={dayIndex}
              onChangeText={setDayIndex}
              keyboardType="number-pad"
              accessibilityLabel="Day number"
              returnKeyType="done"
              style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash, fontVariant: ['tabular-nums'] }]}
            />
          </View>
        </View>

        <View style={styles.wrapRow}>
          {[20, 30, 45, 60, 90].map((m) => (
            <Pressable
              key={m}
              onPress={() => setMins(String(m))}
              style={[styles.chip, { borderColor: Number(mins) === m ? t.ink : t.rule }]}
            >
              <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: Number(mins) === m ? t.ink : t.text }}>
                {m}m
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'EDIT' && block ? (
          <View style={styles.field}>
            <Text style={[TYPE.meta, { color: t.soft }]}>Execution & lock</Text>
            <View style={styles.row}>
              <View style={[styles.field, styles.flex1]}>
                <Text style={[TYPE.meta, { color: t.inkMuted }]}>Actual mins</Text>
                <TextInput
                  value={actualMins}
                  onChangeText={setActualMins}
                  keyboardType="number-pad"
                  placeholder="Optional"
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="done"
                  style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
                />
              </View>
              <Pressable
                onPress={() => setIsLocked((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isLocked }}
                style={[
                  styles.chip,
                  {
                    alignSelf: 'flex-end',
                    minHeight: 46,
                    justifyContent: 'center',
                    borderColor: isLocked ? t.actionFill : t.rule,
                    backgroundColor: isLocked ? t.actionFill : 'transparent',
                  },
                ]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: isLocked ? t.onFill : t.text }}>
                  {isLocked ? 'Locked' : 'Lock task'}
                </Text>
              </Pressable>
            </View>
            {block.topic_id ? (
              <>
                <View style={styles.field}>
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    Subtopics covered in this part (optional)
                  </Text>
                  <TextInput
                    value={coveredInput}
                    onChangeText={setCoveredInput}
                    placeholder="e.g. Basic rules, Either-Or"
                    placeholderTextColor={t.inkMuted}
                    returnKeyType="done"
                    style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
                  />
                </View>
                <View style={styles.row}>
                <View style={[styles.field, styles.flex1]}>
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>Q attempted</Text>
                  <TextInput
                    value={pracAttempted}
                    onChangeText={setPracAttempted}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={t.inkMuted}
                    style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
                  />
                </View>
                <View style={[styles.field, styles.flex1]}>
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>Q correct</Text>
                  <TextInput
                    value={pracCorrect}
                    onChangeText={setPracCorrect}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={t.inkMuted}
                    style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
                  />
                </View>
              </View>
              </>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            if (mode === 'EDIT' && block) {
              updateStudyBlock({
                blockId: block.id,
                title,
                subject,
                mins: Number(mins) || block.mins,
                dayIndex: Number(dayIndex) || block.day_index,
              });
              const parsedActual = parseInt(actualMins, 10);
              const nextActual = Number.isFinite(parsedActual) && parsedActual > 0 ? parsedActual : null;
              const nextLocked = isLocked ? 1 : 0;
              updateBlockMeta(block.id, {
                actualMins: nextActual,
                isLocked: nextLocked,
                isManualEdit: 1,
              });
              useExamStore.setState((st) => ({
                studyBlocks: st.studyBlocks.map((b) =>
                  b.id === block.id
                    ? { ...b, actual_mins: nextActual, is_locked: nextLocked, is_manual_edit: 1 }
                    : b,
                ),
              }));
              if (coveredInput.trim().length > 0 && block.topic_id) {
                const ct = canonicalTopics.find((x) => x.id === block.topic_id);
                const official = parseStringList(ct?.subtopics_json);
                const doneSet = new Set(parseStringList(ct?.subtopics_done_json));
                const matched = matchCoveredSubtopicsFromInput(coveredInput, official);
                for (const st of matched.matchedOfficial) {
                  if (!doneSet.has(st)) {
                    toggleTopicSubtopicDone(block.topic_id, st);
                    doneSet.add(st);
                  }
                }
                for (const ex of matched.extraCustom) {
                  addSubtopicToTopic(block.topic_id, ex);
                  toggleTopicSubtopicDone(block.topic_id, ex);
                }
              }
              const att = parseInt(pracAttempted, 10);
              const cor = parseInt(pracCorrect, 10);
              if (Number.isFinite(att) && att > 0 && block.topic_id) {
                recordPractice({
                  workspaceId: block.workspace_id,
                  syllabusPointId: block.topic_id,
                  subtopicId: block.subtopic_id ?? null,
                  conceptId: block.concept_id ?? null,
                  sourceKind: 'PRACTICE_TASK',
                  attempted: att,
                  correct: Number.isFinite(cor) ? cor : 0,
                  timeSpentSec: (Number.isFinite(parsedActual) && parsedActual > 0 ? parsedActual : Number(mins) || 0) * 60,
                });
              }
            } else {
              addCustomStudyBlock({
                dayIndex: Number(dayIndex) || defaultDayIndex,
                subject,
                title,
                mins: Number(mins) || 45,
              });
            }
            onClose();
          }}
          style={[styles.primaryBtn, { backgroundColor: t.donebg }]}
        >
          <Text style={[styles.primaryText, { color: t.onFill }]}>{mode === 'EDIT' ? 'Save Block' : 'Add Block'}</Text>
        </Pressable>

        {mode === 'EDIT' && block ? (
          <Pressable
            onPress={() => {
              deleteStudyBlock(block.id);
              onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel="Delete session"
            style={[styles.outlineBtn, { borderColor: t.nowFill }]}
          >
            <Text style={[styles.segText, { color: t.nowText }]}>Delete Session</Text>
          </Pressable>
        ) : null}
      </View>
      <PartialSplitSheet
        visible={showPartial}
        block={block}
        onDone={() => {
          setShowPartial(false);
          onClose();
        }}
        onClose={() => setShowPartial(false)}
      />
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  body: { gap: 14 },
  row: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flex1: { flex: 1 },
  field: { gap: 6 },
  segBtn: { flex: 1, height: 42, borderWidth: GRID.ruleThick, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: FONTS.bold, fontSize: 13 },
  chip: { borderWidth: GRID.ruleThick, paddingHorizontal: 10, paddingVertical: 6 },
  input: { borderWidth: GRID.ruleThick, paddingHorizontal: 12, paddingVertical: 10, fontFamily: FONTS.regular, fontSize: 15 },
  multiInput: { minHeight: 88, textAlignVertical: 'top' },
  primaryBtn: { height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryText: { fontFamily: FONTS.bold, fontSize: 15 },
  outlineBtn: { height: 42, borderWidth: GRID.ruleThick, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
