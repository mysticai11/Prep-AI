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
import { Check } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import {
  formatFriendlyDate,
  SimpleCalendarPicker,
} from '../primitives/SimpleCalendarPicker';
import { buildPartialBlockSplit } from '../../core/partialCompletion';
import { getBlockPoints } from '../../core/pointSync';
import { addDays, diffDays, getLogicalStudyDate } from '../../core/time/studyDate';
import { parseStringList } from '../../core/trustAudit';
import type { DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';
import type { StudyDate } from '../../types/schema';

export function PartialSplitSheet({
  visible,
  block,
  onDone,
  onClose,
}: {
  visible: boolean;
  block: DbStudyBlockRow | null;
  onDone: () => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const completePartialBlock = useExamStore((s) => s.completePartialBlock);

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const todayIso = getLogicalStudyDate(Date.now()) as StudyDate;
  const wsStart = (
    ws?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(ws.start_date)
      ? ws.start_date
      : todayIso
  ) as StudyDate;

  const topic = useMemo(
    () =>
      block?.topic_id
        ? canonicalTopics.find((ct) => ct.id === block.topic_id)
        : undefined,
    [block?.topic_id, canonicalTopics],
  );

  const blockPoints = useMemo(() => {
    if (!block) return [];
    const scoped = getBlockPoints(block) ?? [];
    if (scoped.length > 0) return scoped;
    return topic ? parseStringList(topic.subtopics_json) : [];
  }, [block, topic]);

  const isSubtopicMode = blockPoints.length >= 2;

  const [pickedPts, setPickedPts] = useState<string[]>([]);
  const [stoppedNote, setStoppedNote] = useState('');
  const [donePct, setDonePct] = useState<25 | 50 | 75>(50);
  const [targetDayIndex, setTargetDayIndex] = useState<number>(2);
  const [showCal, setShowCal] = useState(false);

  useEffect(() => {
    if (!visible || !block) return;
    setPickedPts(blockPoints.length >= 2 ? [blockPoints[0]] : []);
    setStoppedNote('');
    setDonePct(50);
    setTargetDayIndex(block.day_index + 1);
    setShowCal(false);
  }, [visible, block, blockPoints]);

  if (!block) return null;

  const doneMinsOverride = isSubtopicMode
    ? null
    : Math.max(5, Math.round((block.mins * donePct) / 100));

  const preview = buildPartialBlockSplit({
    block,
    blockPoints,
    finishedPoints: pickedPts,
    stoppedAtNote: stoppedNote,
    doneMinsOverride,
    targetDayIndex,
    nowStamp: 0,
  });

  const targetDateIso = addDays(wsStart, Math.max(0, targetDayIndex - 1));
  const tomorrowIdx = block.day_index + 1;
  const plusTwoIdx = block.day_index + 2;

  const togglePoint = (pt: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setPickedPts((prev) =>
      prev.includes(pt) ? prev.filter((x) => x !== pt) : [...prev, pt],
    );
  };

  const canSave = isSubtopicMode ? pickedPts.length > 0 : true;

  const handleSave = () => {
    if (!canSave) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => undefined,
    );
    completePartialBlock({
      blockId: block.id,
      finishedPoints: pickedPts,
      stoppedAtNote: stoppedNote,
      doneMinsOverride,
      targetDayIndex,
    });
    onDone();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="FINISHED PART"
      subtitle={block.title}
      onClose={onClose}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isSubtopicMode ? (
          <View style={styles.section}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              TICK WHAT YOU FINISHED TODAY
            </Text>
            <View style={[styles.list, { borderTopColor: t.hairline }]}>
              {blockPoints.map((pt) => {
                const checked = pickedPts.includes(pt);
                return (
                  <Pressable
                    key={pt}
                    onPress={() => togglePoint(pt)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={[
                      styles.ptRow,
                      {
                        borderBottomColor: t.hairline,
                        backgroundColor: checked ? t.plane : t.bg,
                      },
                    ]}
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
                        <Check size={14} strokeWidth={3} color={t.onFill} />
                      ) : null}
                    </View>
                    <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>{pt}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              STOPPED AT (OPTIONAL NOTE)
            </Text>
            <TextInput
              value={stoppedNote}
              onChangeText={setStoppedNote}
              placeholder="e.g. page 22 or 38:00"
              placeholderTextColor={t.inkMuted}
              accessibilityLabel="Stopped at note"
              returnKeyType="done"
              style={[
                styles.input,
                {
                  borderColor: t.controlOutline,
                  color: t.fg,
                  backgroundColor: t.plane,
                },
              ]}
            />
            <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 6 }]}>
              HOW MUCH DID YOU FINISH?
            </Text>
            <View style={styles.chipRow}>
              {([25, 50, 75] as const).map((pct) => {
                const active = donePct === pct;
                return (
                  <Pressable
                    key={pct}
                    onPress={() => setDonePct(pct)}
                    accessibilityRole="button"
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? t.actionFill : t.controlOutline,
                        backgroundColor: active ? t.actionFill : t.bg,
                      },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
                      {pct}% ({Math.max(5, Math.round((block.mins * pct) / 100))}M)
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            MOVE REMAINING TO · DAY {targetDayIndex} ({formatFriendlyDate(targetDateIso)})
          </Text>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => {
                setShowCal(false);
                setTargetDayIndex(tomorrowIdx);
              }}
              accessibilityRole="button"
              style={[
                styles.chip,
                {
                  borderColor: !showCal && targetDayIndex === tomorrowIdx ? t.actionFill : t.controlOutline,
                  backgroundColor: !showCal && targetDayIndex === tomorrowIdx ? t.actionFill : t.bg,
                },
              ]}
            >
              <Text
                style={[
                  TYPE.label,
                  { color: !showCal && targetDayIndex === tomorrowIdx ? t.onFill : t.fg },
                ]}
              >
                TOMORROW
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setShowCal(false);
                setTargetDayIndex(plusTwoIdx);
              }}
              accessibilityRole="button"
              style={[
                styles.chip,
                {
                  borderColor: !showCal && targetDayIndex === plusTwoIdx ? t.actionFill : t.controlOutline,
                  backgroundColor: !showCal && targetDayIndex === plusTwoIdx ? t.actionFill : t.bg,
                },
              ]}
            >
              <Text
                style={[
                  TYPE.label,
                  { color: !showCal && targetDayIndex === plusTwoIdx ? t.onFill : t.fg },
                ]}
              >
                +2 DAYS
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setShowCal((v) => !v)}
              accessibilityRole="button"
              style={[
                styles.chip,
                {
                  borderColor: showCal ? t.actionFill : t.controlOutline,
                  backgroundColor: showCal ? t.plane : t.bg,
                },
              ]}
            >
              <Text style={[TYPE.label, { color: t.actionText }]}>
                {showCal ? 'CLOSE' : 'PICK DAY'}
              </Text>
            </Pressable>
          </View>
          {showCal ? (
            <SimpleCalendarPicker
              selectedDate={targetDateIso}
              minDate={todayIso}
              onSelectDate={(iso) => {
                const idx = Math.max(1, diffDays(wsStart, iso as StudyDate) + 1);
                setTargetDayIndex(idx);
                setShowCal(false);
              }}
            />
          ) : null}
        </View>

        <View
          style={[
            styles.summaryBox,
            { backgroundColor: t.plane, borderColor: t.hairline },
          ]}
        >
          <Text style={[TYPE.meta, { color: t.fg }]}>
            Today: {preview.doneBlock.title} ({preview.doneBlock.mins}m)
          </Text>
          {preview.continuationBlock ? (
            <Text style={[TYPE.meta, { color: t.actionText, marginTop: 4 }]}>
              Day {preview.continuationBlock.day_index}: {preview.continuationBlock.title} ({preview.continuationBlock.mins}m)
            </Text>
          ) : (
            <Text style={[TYPE.meta, { color: t.actionText, marginTop: 4 }]}>
              All concepts ticked — completes the whole block cleanly.
            </Text>
          )}
        </View>

        <PrimaryButton
          label={preview.continuationBlock ? 'Save partial & carry forward' : 'Mark all done'}
          disabled={!canSave}
          onPress={handleSave}
        />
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
  section: { gap: 8 },
  list: { borderTopWidth: GRID.ruleHair },
  ptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 48,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 48,
    fontSize: 16,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryBox: {
    borderWidth: GRID.ruleHair,
    padding: 12,
  },
});
