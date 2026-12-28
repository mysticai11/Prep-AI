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
import { X } from 'lucide-react-native';
import { parseWorkspaceProfile } from '../../core/onboarding/onboardingGuard';
import { isHisLectureSubject } from '../../core/planner/personalPlanner';
import { getCurrentCalendarDate } from '../../core/time/studyDate';
import { triggerHaptic } from '../../core/native/haptics';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Quiet optional 1-tap sheet shown after marking a Maths Hero or Reasoning
 * lecture card Done. Supports 2-way progress per topic:
 * - Studied (Keep Going): logs lecture session, keeps chapter in progress
 * - Finished: marks topic Learned and schedules spaced revision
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
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const logTopicSessionKeepGoing = useExamStore((s) => s.logTopicSessionKeepGoing);
  const finishLivingTopic = useExamStore((s) => s.finishLivingTopic);

  const activeWs = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );
  const topicStates = useMemo(
    () =>
      activeWs
        ? parseWorkspaceProfile(activeWs.profile_json, activeWs.typing_benchmark_wpm).topicStates ?? {}
        : {},
    [activeWs],
  );

  const candidates = useMemo(() => {
    if (!subject) return [];
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    return canonicalTopics
      .filter((ct) => {
        if (!linked.has(ct.id) || ct.mastery_status === 'SOLID' || ct.skipped !== 0) {
          return false;
        }
        if (!isHisLectureSubject(ct.subject)) return false;
        if (subject === 'Maths') {
          return ct.subject.toLowerCase().includes('math') || ct.subject.toLowerCase().includes('quant');
        }
        return ct.subject.toLowerCase().includes('reas');
      })
      .slice()
      .sort((a, b) => {
        const aIn = topicStates[a.id]?.stage === 'IN_PROGRESS' ? 0 : 1;
        const bIn = topicStates[b.id]?.stage === 'IN_PROGRESS' ? 0 : 1;
        if (aIn !== bIn) return aIn - bIn;
        return (a.priority_order ?? 100) - (b.priority_order ?? 100);
      });
  }, [subject, canonicalTopics, workspaceTopics, activeWorkspaceId, topicStates]);

  const handleStudied = (topicId: string, title: string, topicSubject: string) => {
    triggerHaptic('selection');
    const todayIso = getCurrentCalendarDate(Date.now());
    logTopicSessionKeepGoing({
      topicId,
      title,
      subject: topicSubject,
      mins: 60,
      dateIso: todayIso,
      skipStudyBlock: true,
    });
    onClose();
  };

  const handleFinished = (topicId: string, title: string, topicSubject: string) => {
    triggerHaptic('success');
    const todayIso = getCurrentCalendarDate(Date.now());
    finishLivingTopic({
      topicId,
      title,
      subject: topicSubject,
      mins: 60,
      dateIso: todayIso,
      skipStudyBlock: true,
    });
    onClose();
  };

  return (
    <Modal visible={visible && Boolean(subject)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Dismiss" />
        <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: t.bg, borderTopColor: t.fg }]}>
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: t.fg }]}>
                {subject === 'Maths' ? 'MATHS' : 'REASONING'} LECTURE TOPIC
              </Text>
              <Text style={[styles.sub, { color: t.inkMuted }]}>
                Optional. Log progress on a chapter, or skip.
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
            {candidates.map((ct) => {
              const st = topicStates[ct.id];
              const meta =
                st && st.sessionsLogged > 0
                  ? `${st.sessionsLogged} class${st.sessionsLogged === 1 ? '' : 'es'} · ${st.minutesLogged}m`
                  : 'Not started';
              return (
                <View key={ct.id} style={[styles.row, { borderBottomColor: t.hairline }]}>
                  <View style={styles.rowText}>
                    <Text style={[styles.rowTitle, { color: t.fg }]}>{ct.title}</Text>
                    <Text style={[styles.rowMeta, { color: t.inkMuted }]}>{meta}</Text>
                  </View>
                  <View style={styles.rowBtns}>
                    <Pressable
                      onPress={() => handleStudied(ct.id, ct.title, ct.subject)}
                      accessibilityRole="button"
                      accessibilityLabel={`Studied ${ct.title}, keep going`}
                      style={[styles.keepBtn, { borderColor: t.actionFill }]}
                    >
                      <Text style={[styles.keepText, { color: t.actionText }]}>Studied</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleFinished(ct.id, ct.title, ct.subject)}
                      accessibilityRole="button"
                      accessibilityLabel={`Finished ${ct.title}`}
                      style={[styles.doneBtn, { backgroundColor: t.actionFill }]}
                    >
                      <Text style={[styles.doneText, { color: t.onFill }]}>Finished</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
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
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '76%',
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
  list: { maxHeight: 380 },
  listContent: { paddingHorizontal: 16 },
  row: {
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
  rowText: { gap: 2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  rowMeta: { fontFamily: FONTS.regular, fontSize: 11 },
  rowBtns: { flexDirection: 'row', gap: 8 },
  keepBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepText: { fontFamily: FONTS.bold, fontSize: 12 },
  doneBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: { fontFamily: FONTS.bold, fontSize: 12 },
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
