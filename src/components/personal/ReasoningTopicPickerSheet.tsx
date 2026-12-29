import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import type { CompletedReasoningTopic } from '../../core/weekly/types';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

export interface ReasoningPickerItem {
  id: string;
  title: string;
  group: 'JKSSB CORE' | 'BANK ONLY';
  tag?: string;
}

export const CURATED_REASONING_TOPICS: ReasoningPickerItem[] = [
  // JKSSB Core
  { id: 'rs_syllogism', title: 'Syllogism', group: 'JKSSB CORE' },
  { id: 'rs_inequalities', title: 'Inequalities', group: 'JKSSB CORE' },
  { id: 'rs_coded_ineq', title: 'Coded Inequalities', group: 'JKSSB CORE', tag: '2026' },
  { id: 'rs_statements', title: 'Statements & Conclusions', group: 'JKSSB CORE' },
  { id: 'rs_critical', title: 'Critical Thinking', group: 'JKSSB CORE' },
  { id: 'rs_series', title: 'Alphanumeric & Number Series', group: 'JKSSB CORE' },
  { id: 'rs_coding', title: 'Coding–Decoding', group: 'JKSSB CORE' },
  { id: 'rs_blood', title: 'Blood Relations', group: 'JKSSB CORE' },
  { id: 'rs_direction', title: 'Direction & Distance', group: 'JKSSB CORE' },
  { id: 'rs_order', title: 'Order & Ranking', group: 'JKSSB CORE' },
  { id: 'rs_venn', title: 'Venn Diagrams', group: 'JKSSB CORE' },
  { id: 'rs_basic_seating', title: 'Basic Seating (Linear/Circular)', group: 'JKSSB CORE' },
  { id: 'rs_paper_fold', title: 'Paper Folding & Punching', group: 'JKSSB CORE', tag: '2026' },
  { id: 'rs_mirror', title: 'Mirror & Water Images', group: 'JKSSB CORE', tag: '2026' },
  { id: 'rs_embedded', title: 'Embedded Figures', group: 'JKSSB CORE', tag: '2026' },
  { id: 'rs_dice', title: 'Dice & Cubes', group: 'JKSSB CORE', tag: '2026' },
  // Bank Only
  { id: 'rs_floor_flat', title: 'Floor & Flat Puzzles', group: 'BANK ONLY' },
  { id: 'rs_box_sched', title: 'Box & Scheduling Puzzles', group: 'BANK ONLY' },
  { id: 'rs_complex_seat', title: 'Complex Parallel/Square Seating', group: 'BANK ONLY' },
];

export function ReasoningTopicPickerSheet({
  visible,
  activeTopicId,
  completedTopics,
  onSelect,
  onClose,
}: {
  visible: boolean;
  activeTopicId: string | null;
  completedTopics: readonly CompletedReasoningTopic[];
  onSelect: (topic: { id: string; title: string }) => void;
  onClose: () => void;
}) {
  const t = useTokens();

  const doneMap = useMemo(() => {
    const map = new Map<string, CompletedReasoningTopic>();
    for (const c of completedTopics) map.set(c.topicId, c);
    return map;
  }, [completedTopics]);

  const groups: Array<'JKSSB CORE' | 'BANK ONLY'> = ['JKSSB CORE', 'BANK ONLY'];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <Text style={[styles.title, { color: t.fg }]}>PICK REASONING TOPIC</Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close reasoning topic picker"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.content}>
          <Text style={[styles.subtitle, { color: t.inkMuted }]}>
            Choose the topic you are watching with Sachin Sir. Completed topics can still be picked for revision.
          </Text>

          {groups.map((grp) => {
            const items = CURATED_REASONING_TOPICS.filter((i) => i.group === grp);
            return (
              <View key={grp} style={styles.groupWrap}>
                <Text style={[styles.groupLabel, { color: t.inkMuted }]}>{grp}</Text>
                <View style={[styles.listBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                  {items.map((item, idx) => {
                    const isActive = activeTopicId === item.id;
                    const done = doneMap.get(item.id);
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          onSelect({ id: item.id, title: item.title });
                          onClose();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Pick ${item.title}`}
                        style={[
                          styles.row,
                          idx > 0 && { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline },
                          isActive && { backgroundColor: t.bg },
                        ]}
                      >
                        <View style={styles.rowMain}>
                          <Text style={[styles.rowTitle, { color: isActive ? t.actionText : t.fg }]}>
                            {item.title}
                          </Text>
                          {item.tag ? (
                            <Text style={[styles.tag, { color: t.actionText, borderColor: t.actionFill }]}>
                              {item.tag}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.rowRight}>
                          {done ? (
                            <View style={styles.doneBadge}>
                              <Check size={14} color={t.actionText} strokeWidth={2.6} />
                              <Text style={[styles.doneText, { color: t.actionText }]}>
                                {done.classesDone}c
                              </Text>
                            </View>
                          ) : isActive ? (
                            <Text style={[styles.activeText, { color: t.actionText }]}>ACTIVE</Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleThick,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  subtitle: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 19 },
  groupWrap: { gap: 6 },
  groupLabel: { ...TYPE.label, fontSize: 11, letterSpacing: 1 },
  listBox: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    gap: 8,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 19 },
  tag: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  doneText: { fontFamily: FONTS.bold, fontSize: 11 },
  activeText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6 },
});
