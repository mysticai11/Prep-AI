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
import * as Haptics from 'expo-haptics';
import { isHisLectureSubject } from '../../core/planner/personalPlanner';
import { getLogicalStudyDate } from '../../core/time/studyDate';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Quiet optional 1-tap sheet shown after marking a Maths Hero or Reasoning
 * lecture card Done, letting him optionally tick off an atomic syllabus topic.
 */
export function LectureTopicTickSheet({
  visible,
  subject,
  onClose,
}: {
  visible: boolean;
  subject: 'Maths' | 'Reasoning' | null;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const toggleTopicDone = useExamStore((s) => s.togglePersonalCardDone);

  const candidates = useMemo(() => {
    if (!subject) return [];
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics.filter((ct) => {
      if (!linked.has(ct.id) || ct.mastery_status === 'SOLID' || ct.skipped !== 0) {
        return false;
      }
      if (!isHisLectureSubject(ct.subject)) return false;
      if (subject === 'Maths') {
        return ct.subject.toLowerCase().includes('math') || ct.subject.toLowerCase().includes('quant');
      }
      return ct.subject.toLowerCase().includes('reas');
    });
  }, [subject, canonicalTopics, workspaceTopics, activeWorkspaceId]);

  const handlePick = (topicId: string, title: string, topicSubject: string) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const todayIso = getLogicalStudyDate(Date.now());
    toggleTopicDone({
      card: {
        id: `self_${topicId}`,
        kind: 'SELF_STUDY',
        dateIso: todayIso,
        subject: topicSubject,
        title,
        mins: 40,
        topicId,
        isDone: false,
      },
      todayIso,
    });
    onClose();
  };

  return (
    <Modal visible={visible && Boolean(subject)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Dismiss" />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: t.bg, borderTopColor: t.fg }]}>
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: t.fg }]}>
                FINISHED A {subject === 'Maths' ? 'MATHS' : 'REASONING'} TOPIC?
              </Text>
              <Text style={[styles.sub, { color: t.inkMuted }]}>
                Optional. Pick one to update your syllabus, or skip.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Skip"
              style={styles.closeBtn}
            >
              <X size={20} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {candidates.map((ct) => (
              <Pressable
                key={ct.id}
                onPress={() => handlePick(ct.id, ct.title, ct.subject)}
                accessibilityRole="button"
                accessibilityLabel={`Mark ${ct.title} done`}
                style={[styles.row, { borderBottomColor: t.hairline }]}
              >
                <Text style={[styles.rowTitle, { color: t.fg }]}>{ct.title}</Text>
                <Check size={16} color={t.actionText} strokeWidth={2.4} />
              </Pressable>
            ))}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: t.hairline }]}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Skip ticking a syllabus topic"
              style={[styles.skipBtn, { borderColor: t.controlOutline }]}
            >
              <Text style={[styles.skipText, { color: t.fg }]}>SKIP</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 15, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '72%',
    borderTopWidth: GRID.ruleThick,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontFamily: FONTS.condensed, fontSize: 19, letterSpacing: 0.4 },
  sub: { ...TYPE.meta },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  list: { maxHeight: 340 },
  listContent: { paddingHorizontal: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
    gap: 10,
  },
  rowTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 14 },
  footer: {
    padding: 16,
    borderTopWidth: GRID.ruleHair,
  },
  skipBtn: {
    minHeight: 48,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
