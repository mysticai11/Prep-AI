import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Plus, Search } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import {
  matchSyllabusTopicsForLog,
  partitionOfficialAndExtraTopics,
} from '../../core/logStudied';
import { parseStringList } from '../../core/trustAudit';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const MINS_OPTIONS = [15, 30, 45, 60] as const;

export function LogStudiedSheet({
  visible,
  dayIndex,
  subjects,
  onClose,
}: {
  visible: boolean;
  dayIndex: number;
  subjects: string[];
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const logStudiedTopic = useExamStore((s) => s.logStudiedTopic);

  const [query, setQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<DbCanonicalTopicRow | null>(null);
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [extraSubject, setExtraSubject] = useState(subjects[0] ?? 'General');
  const [mins, setMins] = useState<number>(30);
  const [queueRevs, setQueueRevs] = useState(true);

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setSelectedTopic(null);
    setSelectedSubs([]);
    setExtraSubject(subjects[0] ?? 'General');
    setMins(30);
    setQueueRevs(true);
  }, [visible, subjects]);

  const linkedTopics = useMemo(() => {
    const ids = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return partitionOfficialAndExtraTopics(
      canonicalTopics.filter((ct) => ids.has(ct.id)),
    ).official;
  }, [canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const matches = useMemo(
    () => matchSyllabusTopicsForLog(query, linkedTopics, 6),
    [query, linkedTopics],
  );

  const selectedTopicSubs = useMemo(
    () => (selectedTopic ? parseStringList(selectedTopic.subtopics_json) : []),
    [selectedTopic],
  );
  const selectedDoneSet = useMemo(
    () => new Set(selectedTopic ? parseStringList(selectedTopic.subtopics_done_json) : []),
    [selectedTopic],
  );

  const handlePickExisting = (tp: DbCanonicalTopicRow) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedTopic(tp);
    const allSubs = parseStringList(tp.subtopics_json);
    const doneSet = new Set(parseStringList(tp.subtopics_done_json));
    const remaining = allSubs.filter((x) => !doneSet.has(x));
    setSelectedSubs(remaining.length > 0 ? remaining : allSubs);
  };

  const toggleSub = (sub: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelectedSubs((prev) =>
      prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub],
    );
  };

  const handleSave = () => {
    const cleanTitle = selectedTopic ? selectedTopic.title : query.trim();
    if (!cleanTitle) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    logStudiedTopic({
      dayIndex,
      existingTopicId: selectedTopic?.id ?? null,
      title: cleanTitle,
      subject: selectedTopic ? selectedTopic.subject : extraSubject,
      mins,
      selectedSubtopics: selectedTopic ? selectedSubs : undefined,
      queueRevisions: queueRevs,
    });
    onClose();
  };

  const canSave = Boolean(selectedTopic || query.trim().length >= 2);

  return (
    <Sheet
      visible={visible}
      title="Log studied"
      subtitle={`Day ${dayIndex}`}
      onClose={onClose}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!selectedTopic ? (
          <>
            <View
              style={[
                styles.searchWrap,
                { borderColor: t.controlOutline, backgroundColor: t.plane },
              ]}
            >
              <Search size={16} strokeWidth={1.8} color={t.inkMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Topic you studied"
                placeholderTextColor={t.inkMuted}
                accessibilityLabel="Topic you studied"
                returnKeyType="done"
                style={[styles.searchInput, { color: t.fg }]}
              />
            </View>

            {matches.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
                  In your syllabus
                </Text>
                <View style={[styles.list, { borderTopColor: t.hairline }]}>
                  {matches.map(({ topic: tp }) => {
                    const allSubs = parseStringList(tp.subtopics_json);
                    const doneSet = new Set(parseStringList(tp.subtopics_done_json));
                    const doneCount = allSubs.filter((x) => doneSet.has(x)).length;
                    return (
                      <Pressable
                        key={tp.id}
                        onPress={() => handlePickExisting(tp)}
                        accessibilityRole="button"
                        style={[styles.matchRow, { borderBottomColor: t.hairline }]}
                      >
                        <View style={styles.flex1}>
                          <Text style={[TYPE.body, { color: t.fg }]}>{tp.title}</Text>
                          <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                            {tp.subject}
                            {allSubs.length > 0 ? ` · ${doneCount}/${allSubs.length} done` : ''}
                          </Text>
                        </View>
                        <Text style={[styles.actionLink, { color: t.actionText }]}>
                          Log
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {query.trim().length >= 2 ? (
              <View
                style={[
                  styles.extraBox,
                  { backgroundColor: t.plane, borderColor: t.hairline },
                ]}
              >
                <View style={styles.extraHead}>
                  <Plus size={16} strokeWidth={2} color={t.actionText} />
                  <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>
                    Add as extra topic: {query.trim()}
                  </Text>
                </View>
                <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                  Saved under Extra in Syllabus so official exam totals stay accurate.
                </Text>

                <Text style={[styles.sectionLabel, { color: t.inkMuted, marginTop: 4 }]}>
                  Subject
                </Text>
                <View style={styles.chipWrap}>
                  {subjects.map((sub) => {
                    const active = extraSubject === sub;
                    return (
                      <Pressable
                        key={sub}
                        onPress={() => setExtraSubject(sub)}
                        accessibilityRole="button"
                        style={[
                          styles.chip,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? t.onFill : t.fg },
                          ]}
                        >
                          {sub}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.section}>
            <View style={[styles.selectedCard, { backgroundColor: t.plane, borderColor: t.hairline }]}>
              <View style={styles.flex1}>
                <Text style={[TYPE.meta, { color: t.actionText }]}>
                  {selectedTopic.subject}
                </Text>
                <Text style={[TYPE.body, { color: t.fg, marginTop: 2 }]}>
                  {selectedTopic.title}
                </Text>
              </View>
              <OutlineButton
                label="Change"
                height={40}
                onPress={() => {
                  setSelectedTopic(null);
                  setSelectedSubs([]);
                }}
              />
            </View>

            {selectedTopicSubs.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
                  Concepts covered
                </Text>
                <View style={[styles.list, { borderTopColor: t.hairline }]}>
                  {selectedTopicSubs.map((st) => {
                    const checked = selectedSubs.includes(st);
                    const wasDone = selectedDoneSet.has(st);
                    return (
                      <Pressable
                        key={st}
                        onPress={() => toggleSub(st)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        style={[styles.matchRow, { borderBottomColor: t.hairline }]}
                      >
                        <View
                          style={[
                            styles.checkBox,
                            {
                              borderColor: checked ? t.actionFill : t.controlOutline,
                              backgroundColor: checked ? t.actionFill : t.bg,
                            },
                          ]}
                        >
                          {checked ? (
                            <Check size={12} strokeWidth={3} color={t.onFill} />
                          ) : null}
                        </View>
                        <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                          {st}
                          {wasDone ? ' (done)' : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        )}

        {canSave ? (
          <>
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
                Time spent
              </Text>
              <View style={styles.chipWrap}>
                {MINS_OPTIONS.map((m) => {
                  const active = mins === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMins(m)}
                      accessibilityRole="button"
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : t.bg,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.chipText, { color: active ? t.onFill : t.fg }]}
                      >
                        {m} min
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={() => setQueueRevs((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: queueRevs }}
              style={[
                styles.revToggle,
                { borderColor: t.hairline, backgroundColor: t.plane },
              ]}
            >
              <View
                style={[
                  styles.checkBox,
                  {
                    borderColor: queueRevs ? t.actionFill : t.controlOutline,
                    backgroundColor: queueRevs ? t.actionFill : t.bg,
                  },
                ]}
              >
                {queueRevs ? <Check size={12} strokeWidth={3} color={t.onFill} /> : null}
              </View>
              <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                Queue revision reminders (D+1, D+3, D+7, D+14)
              </Text>
            </Pressable>

            <PrimaryButton
              label={selectedTopic ? 'Mark studied' : 'Add extra & mark studied'}
              onPress={handleSave}
            />
          </>
        ) : null}

        <OutlineButton label="Cancel" onPress={onClose} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 16,
  },
  flex1: { flex: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 16,
    paddingVertical: 10,
  },
  section: { gap: 8 },
  sectionLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    lineHeight: 16,
  },
  list: { borderTopWidth: GRID.ruleHair },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 48,
  },
  actionLink: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
  },
  extraBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    gap: 8,
  },
  extraHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: GRID.ruleHair,
    padding: 12,
    minHeight: 48,
  },
});
