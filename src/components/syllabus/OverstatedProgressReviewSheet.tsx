import React, { useMemo, useState } from 'react';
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
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { PrimaryButton } from '../primitives';
import { findOverstatedUnits } from '../../core/pointSync';
import { parseStringList } from '../../core/trustAudit';
import { getPref, setPref } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const REVIEW_PREF_KEY = 'p0_overstated_review_done';

/**
 * One-time optional review of units previously marked complete by a legacy session
 * without `points_json`. Changes nothing automatically — user unticks what wasn't studied.
 */
export function OverstatedProgressReviewSheet() {
  const t = useTokens();
  const hydrated = useExamStore((s) => s.hydrated);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);

  const [dismissed, setDismissed] = useState(() => getPref(REVIEW_PREF_KEY, '0') === '1');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const flagged = useMemo(() => {
    if (!hydrated || dismissed) return [];
    const linked = new Set(
      workspaceTopics
        .filter((wt) => wt.workspace_id === activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const activeTopics = canonicalTopics.filter((ct) => linked.has(ct.id));
    const wsBlocks = studyBlocks.filter((b) => b.workspace_id === activeWorkspaceId);
    return findOverstatedUnits({ topics: activeTopics, studyBlocks: wsBlocks });
  }, [hydrated, dismissed, workspaceTopics, activeWorkspaceId, canonicalTopics, studyBlocks]);

  if (!hydrated || dismissed || flagged.length === 0) return null;

  const handleDone = () => {
    setPref(REVIEW_PREF_KEY, '1');
    setDismissed(true);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={handleDone}>
      <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { borderBottomColor: t.hairline }]}>
          <Text style={[TYPE.label, { color: t.nowText }]}>ONE-TIME PROGRESS CHECK</Text>
          <Text style={[styles.title, { color: t.fg }]}>
            Review completed units
          </Text>
          <Text style={[TYPE.bodyMuted, { color: t.inkMuted, marginTop: 4 }]}>
            These units were marked done by an earlier session. Nothing has been changed — untick any point you have not studied yet.
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {flagged.map((tp) => {
            const fullTopic = canonicalTopics.find((c) => c.id === tp.id);
            const allSubs = fullTopic ? parseStringList(fullTopic.subtopics_json) : [];
            const doneSubs = fullTopic ? parseStringList(fullTopic.subtopics_done_json) : [];
            const open = expandedId === tp.id;

            return (
              <View key={tp.id} style={[styles.unitBlock, { borderBottomColor: t.hairline }]}>
                <Pressable
                  onPress={() => setExpandedId(open ? null : tp.id)}
                  style={styles.unitHead}
                >
                  <View style={styles.flex1}>
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      {tp.subject} · {doneSubs.length}/{allSubs.length} POINTS
                    </Text>
                    <Text style={[styles.unitTitle, { color: t.fg }]}>{tp.title}</Text>
                  </View>
                  {open ? (
                    <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
                  ) : (
                    <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
                  )}
                </Pressable>

                {open ? (
                  <View style={styles.pointsWrap}>
                    {allSubs.map((pt, idx) => {
                      const checked = doneSubs.includes(pt);
                      return (
                        <Pressable
                          key={`${tp.id}_${idx}`}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => undefined);
                            toggleTopicSubtopicDone(tp.id, pt);
                          }}
                          style={styles.pointRow}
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
                            {checked ? <Check size={13} strokeWidth={2.8} color={t.onFill} /> : null}
                          </View>
                          <Text
                            style={[
                              styles.pointText,
                              {
                                color: checked ? t.fg : t.inkMuted,
                              },
                            ]}
                          >
                            {pt}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
          <PrimaryButton label="Looks right" onPress={handleDone} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1, minWidth: 0 },
  header: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 28,
    marginTop: 4,
  },
  list: { paddingBottom: 24 },
  unitBlock: {
    paddingHorizontal: GRID.outerMargin,
    borderBottomWidth: GRID.ruleHair,
  },
  unitHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    minHeight: GRID.touchMin,
  },
  unitTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16.5,
    lineHeight: 22,
    marginTop: 2,
  },
  pointsWrap: { paddingBottom: 12, gap: 2 },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 8,
    minHeight: 40,
  },
  checkBox: {
    width: 20,
    height: 20,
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
    fontSize: 15,
    lineHeight: 21,
  },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 14,
    borderTopWidth: GRID.ruleHair,
  },
});
