import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarPlus, Check, Plus, X } from 'lucide-react-native';
import { SimpleCalendarPicker } from '../primitives/SimpleCalendarPicker';
import { useLiveCalendarDate } from '../../core/native/useLiveCalendarDate';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

export interface TopicDetailData {
  id: string;
  subject: string;
  title: string;
  subtitle: string;
  isLearned: boolean;
  badges: string[];
  keyFacts?: string;
  subtopics?: string[];
  stakeDetail?: string;
  unitRef?: string;
  defaultMins?: number;
}

export function TopicDetailSheet({
  topic,
  isHer,
  accent,
  subtopicsDone,
  onToggleLearned,
  onToggleSubtopic,
  onAddToDate,
  onClose,
}: {
  topic: TopicDetailData | null;
  isHer: boolean;
  accent: string;
  subtopicsDone?: readonly string[];
  onToggleLearned: (topicId: string) => void;
  onToggleSubtopic?: (topicId: string, subtopic: string) => void;
  onAddToDate?: (topic: TopicDetailData, dateIso: string) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { todayIso } = useLiveCalendarDate();
  const [pickingDay, setPickingDay] = useState(false);

  useEffect(() => {
    setPickingDay(false);
  }, [topic?.id]);

  if (!topic) return null;

  const doneSet = new Set(subtopicsDone ?? []);
  const accentTextColor = t.isDark ? (isHer ? t.nowText : t.actionText) : accent;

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
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close topic details"
              style={styles.closeBtn}
            >
              <X size={20} color={t.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(insets.bottom, 16) + 16 },
            ]}
          >
            {pickingDay && onAddToDate ? (
              <View style={styles.pickWrap}>
                <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>
                  Choose a day to study this topic
                </Text>
                <SimpleCalendarPicker
                  selectedDate={todayIso}
                  minDate={todayIso}
                  accentColor={accent}
                  onSelectDate={(iso) => {
                    onAddToDate(topic, iso);
                    setPickingDay(false);
                    onClose();
                  }}
                />
                <Pressable
                  onPress={() => setPickingDay(false)}
                  accessibilityRole="button"
                  style={[styles.outlineBtn, { borderColor: t.borderHairline }]}
                >
                  <Text style={[styles.outlineBtnText, { color: t.inkPrimary }]}>Back</Text>
                </Pressable>
              </View>
            ) : (
              <>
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
                    <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>Official INC unit</Text>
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

                {topic.subtopics && topic.subtopics.length > 0 ? (
                  <View style={styles.subWrap}>
                    <Text style={[styles.infoLabel, { color: t.inkSecondary }]}>
                      {isHer ? 'Official INC key points' : 'Checklist points (tap to tick)'}
                    </Text>
                    {topic.subtopics.map((pt, idx) => {
                      const ticked = doneSet.has(pt);
                      if (!isHer && onToggleSubtopic) {
                        return (
                          <Pressable
                            key={`${topic.id}_${idx}`}
                            onPress={() => onToggleSubtopic(topic.id, pt)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: ticked }}
                            style={styles.subCheckRow}
                          >
                            <View
                              style={[
                                styles.miniCheck,
                                {
                                  borderColor: ticked ? t.success : t.controlOutline,
                                  backgroundColor: ticked ? t.success : 'transparent',
                                },
                              ]}
                            >
                              {ticked ? (
                                <Check size={11} color={t.onSuccess} strokeWidth={2.8} />
                              ) : null}
                            </View>
                            <Text
                              style={[
                                styles.subText,
                                {
                                  color: ticked ? t.inkSecondary : t.inkPrimary,
                                  textDecorationLine: ticked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {pt}
                            </Text>
                          </Pressable>
                        );
                      }
                      return (
                        <View key={`${topic.id}_${idx}`} style={styles.subRow}>
                          <View style={[styles.bullet, { backgroundColor: accentTextColor }]} />
                          <Text style={[styles.subText, { color: t.inkPrimary }]}>{pt}</Text>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {onAddToDate ? (
                  <View style={styles.planBtnRow}>
                    <Pressable
                      onPress={() => {
                        onAddToDate(topic, todayIso);
                        onClose();
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.outlineBtn,
                        { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                      ]}
                    >
                      <Plus size={16} color={accentTextColor} strokeWidth={2.2} />
                      <Text style={[styles.outlineBtnText, { color: t.inkPrimary }]}>
                        Add to Today
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPickingDay(true)}
                      accessibilityRole="button"
                      style={[
                        styles.outlineBtn,
                        { borderColor: t.borderHairline, backgroundColor: t.bgPaper },
                      ]}
                    >
                      <CalendarPlus size={16} color={accentTextColor} strokeWidth={2} />
                      <Text style={[styles.outlineBtnText, { color: t.inkPrimary }]}>
                        Pick Day
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                <Pressable
                  onPress={() => onToggleLearned(topic.id)}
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
                    {topic.isLearned ? 'Marked Done' : 'Mark Done'}
                  </Text>
                </Pressable>
              </>
            )}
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
    maxHeight: '86%',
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
  body: { padding: GRID.outerMargin, gap: 14 },
  pickWrap: { gap: 10 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontFamily: FONTS.semibold, fontSize: 12 },
  infoBox: { padding: 14, borderRadius: RADIUS.card, gap: 4 },
  infoLabel: { fontFamily: FONTS.semibold, fontSize: 11 },
  infoText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  subWrap: { gap: 8 },
  subRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  subCheckRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 3 },
  miniCheck: {
    width: 18,
    height: 18,
    marginTop: 2,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bullet: { width: 5, height: 5, borderRadius: 2.5, marginTop: 8 },
  subText: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, lineHeight: 20 },
  planBtnRow: { flexDirection: 'row', gap: 10 },
  outlineBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  outlineBtnText: { fontFamily: FONTS.medium, fontSize: 14 },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  primaryBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
