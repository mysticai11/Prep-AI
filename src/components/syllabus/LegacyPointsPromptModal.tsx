import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { OutlineButton, PrimaryButton } from '../primitives';
import { parseStringList } from '../../core/trustAudit';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Shown only when the user ticks an older session that has no stored `points_json`
 * and whose title is ambiguous. Never silently assumes the whole unit is done.
 */
export function LegacyPointsPromptModal() {
  const t = useTokens();
  const blockId = useExamStore((s) => s.pendingLegacyPointsPromptBlockId);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const confirmLegacyBlockPoints = useExamStore((s) => s.confirmLegacyBlockPoints);
  const dismissLegacyPointsPrompt = useExamStore((s) => s.dismissLegacyPointsPrompt);

  const block = useMemo(
    () => (blockId ? studyBlocks.find((b) => b.id === blockId) ?? null : null),
    [blockId, studyBlocks],
  );
  const topic = useMemo(
    () =>
      block?.topic_id
        ? canonicalTopics.find((ct) => ct.id === block.topic_id) ?? null
        : null,
    [block?.topic_id, canonicalTopics],
  );
  const allPoints = useMemo(
    () => (topic ? parseStringList(topic.subtopics_json) : []),
    [topic],
  );

  const [selected, setSelected] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelected({});
  }, [blockId]);

  if (!block || !topic) return null;

  const chosenList = allPoints.filter((p) => Boolean(selected[p]));
  const allSelected = allPoints.length > 0 && chosenList.length === allPoints.length;

  const toggleAll = () => {
    Haptics.selectionAsync().catch(() => undefined);
    if (allSelected) {
      setSelected({});
    } else {
      const next: Record<string, boolean> = {};
      for (const p of allPoints) next[p] = true;
      setSelected(next);
    }
  };

  return (
    <Modal
      visible={Boolean(block)}
      animationType="slide"
      onRequestClose={dismissLegacyPointsPrompt}
    >
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <View style={styles.flex1}>
            <Text style={[TYPE.label, { color: t.actionText }]}>{topic.subject.toUpperCase()}</Text>
            <Text style={[styles.title, { color: t.fg }]}>Which points did you cover?</Text>
          </View>
          <Pressable
            onPress={dismissLegacyPointsPrompt}
            accessibilityLabel="Cancel"
            style={styles.closeHit}
          >
            <X size={22} strokeWidth={2} color={t.fg} />
          </Pressable>
        </View>

        <View style={[styles.subBar, { borderBottomColor: t.hairline, backgroundColor: t.plane }]}>
          <Text style={[TYPE.meta, { color: t.inkMuted, flex: 1 }]}>
            {block.title}
          </Text>
          <OutlineButton
            label={allSelected ? 'Clear' : 'Select all'}
            height={38}
            onPress={toggleAll}
          />
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {allPoints.map((pt, idx) => {
            const on = Boolean(selected[pt]);
            return (
              <Pressable
                key={`${pt}_${idx}`}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setSelected((prev) => ({ ...prev, [pt]: !prev[pt] }));
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.row, { borderBottomColor: t.hairline }]}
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
                <Text style={[styles.pointText, { color: t.fg }]}>{pt}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
          <PrimaryButton
            label={
              chosenList.length === 0
                ? 'Save session only (0 points)'
                : `Save progress (${chosenList.length} point${chosenList.length === 1 ? '' : 's'})`
            }
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
              confirmLegacyBlockPoints(block.id, chosenList);
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1, minWidth: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    lineHeight: 26,
    marginTop: 2,
  },
  closeHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  list: { paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 13,
    minHeight: GRID.touchMin,
    borderBottomWidth: GRID.ruleHair,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  pointText: {
    flex: 1,
    minWidth: 0,
    fontFamily: FONTS.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: GRID.ruleHair,
  },
});
