import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SheetModal } from '../SheetModal';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

export function PlanSubjectSheet({
  visible,
  subjects,
  initialSubject,
  topics,
  defaultStartDay,
  onApplied,
  onClose,
}: {
  visible: boolean;
  subjects: string[];
  initialSubject?: string;
  topics: DbCanonicalTopicRow[];
  defaultStartDay: number;
  onApplied?: (summary: string) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const applySubjectDayWisePlan = useExamStore((s) => s.applySubjectDayWisePlan);

  const [subject, setSubject] = useState(initialSubject || subjects[0] || 'Computers');
  const [sourceMode, setSourceMode] = useState<'SYLLABUS' | 'MANUAL'>('SYLLABUS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [manualText, setManualText] = useState('');
  const [startDay, setStartDay] = useState(String(defaultStartDay));
  const [perDay, setPerDay] = useState('1');
  const [mins, setMins] = useState('60');
  const [includeWeekends, setIncludeWeekends] = useState(true);
  const [replacePending, setReplacePending] = useState(true);

  const subjectTopics = useMemo(
    () =>
      topics
        .filter((tp) => tp.subject === subject && tp.skipped !== 1)
        .sort(
          (a, b) =>
            (a.priority_order ?? 100) - (b.priority_order ?? 100) ||
            a.title.localeCompare(b.title),
        ),
    [topics, subject],
  );

  useEffect(() => {
    if (!visible) return;
    const chosenSub = initialSubject && initialSubject !== 'ALL' ? initialSubject : subjects[0] || 'Computers';
    setSubject(chosenSub);
    setStartDay(String(Math.max(1, defaultStartDay)));
  }, [visible, initialSubject, subjects, defaultStartDay]);

  useEffect(() => {
    if (!visible) return;
    setSelectedIds(subjectTopics.map((tp) => tp.id));
  }, [visible, subject, subjectTopics]);

  const manualLines = useMemo(
    () =>
      manualText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    [manualText],
  );

  const count = sourceMode === 'SYLLABUS' ? selectedIds.length : manualLines.length;
  const safePerDay = Math.max(1, Math.min(6, Number(perDay) || 1));
  const safeStart = Math.max(1, Number(startDay) || 1);
  const estDays = Math.ceil(count / safePerDay);
  const endDayPreview = count > 0 ? safeStart + estDays - 1 : safeStart;

  const toggleTopic = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleApply = () => {
    const entries =
      sourceMode === 'SYLLABUS'
        ? subjectTopics
            .filter((tp) => selectedIds.includes(tp.id))
            .map((tp) => ({ topicId: tp.id, title: tp.title }))
        : manualLines.map((line) => ({ topicId: null, title: line }));
    if (entries.length === 0) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const res = applySubjectDayWisePlan({
      subject,
      entries,
      startDay: safeStart,
      topicsPerDay: safePerDay,
      minsPerBlock: Number(mins) || 60,
      includeWeekends,
      replacePendingForSubject: replacePending,
    });
    const msg = `Added ${res.count} ${subject} topics (Day ${res.startDay}–${res.endDay}).`;
    onApplied?.(msg);
    onClose();
  };

  return (
    <SheetModal visible={visible} title="Load Subject → Day Plan" onClose={onClose}>
      <View style={styles.body}>
        <Text style={[SWISS_TYPE.body, { color: t.soft }]}>
          Pick a subject and spread its topics across your days automatically. Completed blocks are never touched.
        </Text>

        {/* Subject picker */}
        <View style={styles.field}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>1. Choose subject</Text>
          <View style={styles.wrapRow}>
            {subjects.map((sub) => {
              const active = sub === subject;
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSubject(sub)}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? t.ink : t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: ANEK_FONTS.bold,
                      fontSize: 13,
                      color: active ? '#FFFFFF' : t.text,
                    }}
                  >
                    {sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Source mode */}
        <View style={styles.field}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>2. Pick topics</Text>
          <View style={styles.row}>
            {(
              [
                ['SYLLABUS', `Built-in (${subjectTopics.length})`],
                ['MANUAL', 'Type / Paste'],
              ] as const
            ).map(([id, label]) => {
              const active = sourceMode === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setSourceMode(id)}
                  style={[
                    styles.segBtn,
                    {
                      borderColor: active ? t.ink : t.rule,
                      backgroundColor: active ? t.ink : 'transparent',
                    },
                  ]}
                >
                  <Text style={[styles.segText, { color: active ? '#FFFFFF' : t.text }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {sourceMode === 'SYLLABUS' ? (
            <View style={[styles.topicBox, { borderColor: t.rule }]}>
              <View style={styles.topicBoxTop}>
                <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
                  {selectedIds.length} of {subjectTopics.length} selected
                </Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Pressable onPress={() => setSelectedIds(subjectTopics.map((tp) => tp.id))}>
                    <Text style={[styles.linkText, { color: t.ink }]}>Select all</Text>
                  </Pressable>
                  <Pressable onPress={() => setSelectedIds([])}>
                    <Text style={[styles.linkText, { color: t.soft }]}>Clear</Text>
                  </Pressable>
                </View>
              </View>
              {subjectTopics.length === 0 ? (
                <Text style={[SWISS_TYPE.meta, { color: t.soft, paddingVertical: 8 }]}>
                  No built-in topics for {subject}. Switch to "Type / Paste" above.
                </Text>
              ) : (
                subjectTopics.map((tp) => {
                  const checked = selectedIds.includes(tp.id);
                  return (
                    <Pressable
                      key={tp.id}
                      onPress={() => toggleTopic(tp.id)}
                      style={[styles.topicItem, { borderTopColor: t.line }]}
                    >
                      <View
                        style={[
                          styles.checkBox,
                          {
                            borderColor: checked ? t.donebg : t.rule,
                            backgroundColor: checked ? t.donebg : 'transparent',
                          },
                        ]}
                      >
                        {checked ? <Text style={styles.checkMark}>✓</Text> : null}
                      </View>
                      <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>
                        {tp.title}
                      </Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          ) : (
            <TextInput
              value={manualText}
              onChangeText={setManualText}
              multiline
              placeholder={'Type one topic per line:\nMS Word\nMS Excel formulas\nPowerPoint\nOperating System'}
              placeholderTextColor={t.soft}
              style={[
                styles.manualInput,
                { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
              ]}
            />
          )}
        </View>

        {/* Simple schedule settings */}
        <View style={styles.field}>
          <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>3. Schedule settings</Text>
          <View style={styles.row}>
            <View style={[styles.flex1, styles.miniField]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Start day</Text>
              <TextInput
                value={startDay}
                onChangeText={setStartDay}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
            <View style={[styles.flex1, styles.miniField]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Topics / day</Text>
              <TextInput
                value={perDay}
                onChangeText={setPerDay}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
            <View style={[styles.flex1, styles.miniField]}>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Mins each</Text>
              <TextInput
                value={mins}
                onChangeText={setMins}
                keyboardType="number-pad"
                style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
              />
            </View>
          </View>

          <View style={styles.row}>
            <Pressable
              onPress={() => setIncludeWeekends((v) => !v)}
              style={[
                styles.segBtn,
                {
                  borderColor: includeWeekends ? t.ink : t.rule,
                  backgroundColor: includeWeekends ? t.wash : 'transparent',
                },
              ]}
            >
              <Text style={[styles.segText, { color: t.text }]}>
                {includeWeekends ? 'Include weekends' : 'Mon–Fri only'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setReplacePending((v) => !v)}
              style={[
                styles.segBtn,
                {
                  borderColor: replacePending ? t.ink : t.rule,
                  backgroundColor: replacePending ? t.wash : 'transparent',
                },
              ]}
            >
              <Text style={[styles.segText, { color: t.text }]}>
                {replacePending ? 'Replace old plan' : 'Add alongside'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Plain-English preview */}
        <View style={[styles.preview, { borderColor: t.rule, backgroundColor: t.wash }]}>
          <Text style={[SWISS_TYPE.body, { color: t.text, fontFamily: ANEK_FONTS.semibold }]}>
            {count === 0
              ? 'Select or type at least 1 topic above.'
              : `Will schedule ${count} ${subject} ${count === 1 ? 'topic' : 'topics'} · Day ${safeStart} to Day ${endDayPreview} (${safePerDay}/day · ${Number(mins) || 60} min each)`}
          </Text>
        </View>

        <Pressable
          disabled={count === 0}
          onPress={handleApply}
          style={[
            styles.applyBtn,
            { backgroundColor: count === 0 ? t.line : t.donebg },
          ]}
        >
          <Text style={[styles.applyText, { color: count === 0 ? t.soft : '#FFFFFF' }]}>
            Add to Day Plan
          </Text>
        </Pressable>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16 },
  field: { gap: 8 },
  miniField: { gap: 4 },
  flex1: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: 34,
    justifyContent: 'center',
  },
  segBtn: {
    flex: 1,
    minHeight: 42,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  topicBox: { borderWidth: RULE_WIDTH, paddingHorizontal: 12, paddingVertical: 8 },
  topicBoxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
  },
  linkText: { fontFamily: ANEK_FONTS.bold, fontSize: 12.5 },
  topicItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkMark: { color: '#FFFFFF', fontFamily: ANEK_FONTS.bold, fontSize: 12, lineHeight: 14 },
  manualInput: {
    borderWidth: RULE_WIDTH,
    minHeight: 130,
    padding: 12,
    textAlignVertical: 'top',
    fontFamily: ANEK_FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  input: {
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  preview: { borderWidth: RULE_WIDTH, padding: 12 },
  applyBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: { fontFamily: ANEK_FONTS.bold, fontSize: 15 },
});
