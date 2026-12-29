import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

export interface TopicDetailData {
  id: string;
  title: string;
  subtitle: string;
  isLearned: boolean;
  badges: string[];
  keyFacts?: string;
  subtopics?: string[];
  stakeDetail?: string;
  unitRef?: string;
}

export function TopicDetailSheet({
  topic,
  isHer,
  accent,
  onToggleLearned,
  onClose,
}: {
  topic: TopicDetailData | null;
  isHer: boolean;
  accent: string;
  onToggleLearned: (topicId: string) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  if (!topic) return null;

  return (
    <Modal visible={Boolean(topic)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: t.scrim }]} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: t.bgSurface, borderTopColor: t.borderHairline }]}
          onPress={() => undefined}
        >
          <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
            <View style={styles.headerText}>
              <Text style={[styles.kicker, { color: t.inkSecondary }]}>{topic.subtitle}</Text>
              <Text style={[styles.title, { color: t.inkPrimary }]}>{topic.title}</Text>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeBtn}>
              <X size={20} color={t.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(insets.bottom, 16) + 16 },
            ]}
          >
            {topic.badges.length > 0 ? (
              <View style={styles.badgesRow}>
                {topic.badges.map((b) => (
                  <View key={b} style={[styles.badge, { backgroundColor: t.accentSoft }]}>
                    <Text style={[styles.badgeText, { color: isHer ? t.nowText : t.actionText }]}>
                      {b}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {isHer && topic.stakeDetail ? (
              <View style={[styles.infoBox, { backgroundColor: t.bgSubtle }]}>
                <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>Exam weight</Text>
                <Text style={[styles.infoText, { color: t.inkPrimary }]}>{topic.stakeDetail}</Text>
              </View>
            ) : null}

            {isHer && topic.unitRef ? (
              <View style={[styles.infoBox, { backgroundColor: t.bgSubtle }]}>
                <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>INC unit reference</Text>
                <Text style={[styles.infoText, { color: t.inkPrimary }]}>{topic.unitRef}</Text>
              </View>
            ) : null}

            {!isHer && topic.keyFacts ? (
              <View style={[styles.infoBox, { backgroundColor: t.bgSubtle }]}>
                <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>
                  Key facts &amp; 2026 traps
                </Text>
                <Text style={[styles.infoText, { color: t.inkPrimary }]}>{topic.keyFacts}</Text>
              </View>
            ) : null}

            {!isHer && topic.subtopics && topic.subtopics.length > 0 ? (
              <View style={styles.subWrap}>
                <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>Checklist points</Text>
                {topic.subtopics.map((pt, idx) => (
                  <View key={`${topic.id}_${idx}`} style={styles.subRow}>
                    <View style={[styles.bullet, { backgroundColor: t.inkSecondary }]} />
                    <Text style={[styles.subText, { color: t.inkPrimary }]}>{pt}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                onToggleLearned(topic.id);
              }}
              accessibilityRole="button"
              style={[
                styles.primaryBtn,
                { backgroundColor: topic.isLearned ? t.successSoft : accent },
              ]}
            >
              <Check
                size={18}
                color={topic.isLearned ? t.success : t.onFill}
                strokeWidth={2.4}
              />
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: topic.isLearned ? t.success : t.onFill },
                ]}
              >
                {topic.isLearned ? 'Marked Learned' : 'Mark Learned'}
              </Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderTopWidth: 1,
    maxHeight: '82%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
  headerText: { flex: 1, gap: 2 },
  kicker: { fontFamily: FONTS.medium, fontSize: 12 },
  title: { fontFamily: FONTS.semibold, fontSize: 19, lineHeight: 25 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: GRID.outerMargin, paddingBottom: 32, gap: 14 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontFamily: FONTS.semibold, fontSize: 12 },
  infoBox: { padding: 14, borderRadius: RADIUS.card, gap: 4 },
  infoLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  infoText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 21 },
  subWrap: { gap: 8 },
  subRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bullet: { width: 5, height: 5, borderRadius: 3, marginTop: 8 },
  subText: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
