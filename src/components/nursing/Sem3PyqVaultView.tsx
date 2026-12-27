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
import { ArrowLeft, Check, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  SEM3_PYQ_VAULT,
  type NursingPyqItem,
  type NursingQuestionFormat,
} from '../../seeds/nursing/sem3PyqVault';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const SUBJECT_FILTERS = ['ALL', 'AHN-I', 'Micro & IC', 'Pharm-I', 'Path-I'] as const;
const FORMAT_FILTERS: ReadonlyArray<{ value: 'ALL' | NursingQuestionFormat; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'ESSAY_15', label: '15m Essay' },
  { value: 'SHORT_5', label: '5m Short' },
  { value: 'VIVA_2', label: '2m Viva' },
  { value: 'MCQ_1', label: '1m MCQ' },
];

export function Sem3PyqVaultView({ semester = 3 }: { semester?: number }) {
  const t = useTokens();
  const [subFilter, setSubFilter] = useState<(typeof SUBJECT_FILTERS)[number]>('ALL');
  const [fmtFilter, setFmtFilter] = useState<'ALL' | NursingQuestionFormat>('ALL');
  const [activeItem, setActiveItem] = useState<NursingPyqItem | null>(null);
  const [tickedSteps, setTickedSteps] = useState<Record<string, boolean>>({});
  const [mcqPicks, setMcqPicks] = useState<Record<string, number>>({});

  const filtered = useMemo(() => {
    return SEM3_PYQ_VAULT.filter((q) => {
      if (subFilter !== 'ALL' && q.subjectShort !== subFilter) return false;
      if (fmtFilter !== 'ALL' && q.format !== fmtFilter) return false;
      return true;
    });
  }, [subFilter, fmtFilter]);

  const toggleStep = (key: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setTickedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderReader = () => {
    if (!activeItem) return null;
    const item = activeItem;
    const picked = mcqPicks[item.id];
    const isMcq = item.format === 'MCQ_1' && item.mcqOptions;

    return (
      <Modal
        visible={activeItem !== null}
        animationType="slide"
        onRequestClose={() => setActiveItem(null)}
      >
        <SafeAreaView style={[styles.readerRoot, { backgroundColor: t.bg }]} edges={['top', 'bottom']}>
          <View style={[styles.readerHeader, { borderBottomColor: t.hairline }]}>
            <Pressable
              onPress={() => setActiveItem(null)}
              style={styles.backHit}
              accessibilityLabel="Back to PYQ list"
            >
              <ArrowLeft size={22} strokeWidth={2} color={t.fg} />
            </Pressable>
            <View style={styles.flex1}>
              <Text
                style={[
                  TYPE.label,
                  { color: item.format === 'ESSAY_15' ? t.nowText : t.actionText },
                ]}
              >
                {item.subjectShort} · {item.marksLabel} · {item.unitLabel}
              </Text>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.readerScroll}>
            <Text style={[styles.readerQuestion, { color: t.fg }]}>{item.question}</Text>

            {isMcq && item.mcqOptions ? (
              <View style={styles.mcqList}>
                {item.mcqOptions.map((opt, idx) => {
                  const chosen = picked === idx;
                  const answered = picked !== undefined;
                  const isCorrect = idx === item.mcqCorrectIndex;
                  const borderColor = answered
                    ? isCorrect
                      ? t.actionFill
                      : chosen
                        ? t.nowFill
                        : t.hairline
                    : t.controlOutline;
                  const bgColor = answered
                    ? isCorrect
                      ? t.actionFill
                      : chosen
                        ? t.nowFill
                        : t.bg
                    : t.bg;
                  const txtColor = answered && (isCorrect || chosen) ? t.onFill : t.fg;

                  return (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                          () => undefined,
                        );
                        setMcqPicks((prev) => ({ ...prev, [item.id]: idx }));
                      }}
                      style={[styles.mcqOpt, { borderColor, backgroundColor: bgColor }]}
                    >
                      <Text style={[styles.readerBody, { color: txtColor }]}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 22, marginBottom: 10 }]}>
              KEY ANSWER POINTS
            </Text>
            {item.answerOutline.map((pt, i) => (
              <View key={i} style={[styles.pointRow, { borderBottomColor: t.hairline }]}>
                <Text style={[TYPE.label, { color: t.actionText, width: 22 }]}>
                  {i + 1}.
                </Text>
                <Text style={[styles.readerBody, { color: t.fg, flex: 1 }]}>{pt}</Text>
              </View>
            ))}

            {item.diagramTip ? (
              <View
                style={[
                  styles.tipBox,
                  { borderLeftColor: t.actionFill, backgroundColor: t.plane },
                ]}
              >
                <Text style={[TYPE.label, { color: t.actionText }]}>DIAGRAM TO DRAW</Text>
                <Text style={[styles.readerBody, { color: t.fg, marginTop: 6 }]}>
                  {item.diagramTip}
                </Text>
              </View>
            ) : null}

            {item.nursingChecklist && item.nursingChecklist.length > 0 ? (
              <View style={{ marginTop: 24 }}>
                <Text style={[TYPE.label, { color: t.nowText, marginBottom: 8 }]}>
                  7-STEP INC ESSAY CHECKLIST
                </Text>
                {item.nursingChecklist.map((step, i) => {
                  const key = `${item.id}_s${i}`;
                  const checked = Boolean(tickedSteps[key]);
                  return (
                    <Pressable
                      key={key}
                      onPress={() => toggleStep(key)}
                      style={[styles.stepRow, { borderBottomColor: t.hairline }]}
                    >
                      <View
                        style={[
                          styles.checkSq,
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
                          styles.readerBody,
                          {
                            color: checked ? t.inkMuted : t.fg,
                            textDecorationLine: checked ? 'line-through' : 'none',
                            flex: 1,
                          },
                        ]}
                      >
                        {step}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 24 }]}>
              Source: {item.sourceNote}
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    );
  };

  return (
    <View style={styles.root}>
      {semester !== 3 ? (
        <View
          style={[
            styles.noticeBanner,
            { backgroundColor: t.plane, borderLeftColor: t.nowFill, borderBottomColor: t.hairline },
          ]}
        >
          <Text style={[TYPE.label, { color: t.nowText }]}>CURATED FOR SEMESTER III</Text>
          <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>
            You are viewing Sem {semester}. These high-yield PYQs cover Sem III courses (AHN-I, Micro & IC, Pharm-I, Path-I).
          </Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        style={{ flexGrow: 0, flexShrink: 0 }}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {SUBJECT_FILTERS.map((s) => {
          const active = subFilter === s;
          return (
            <Pressable
              key={s}
              onPress={() => setSubFilter(s)}
              style={[
                styles.filterChip,
                {
                  borderColor: active ? t.actionFill : t.controlOutline,
                  backgroundColor: active ? t.actionFill : t.bg,
                },
              ]}
            >
              <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>{s}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        style={{ flexGrow: 0, flexShrink: 0 }}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filterRow, { borderBottomWidth: GRID.ruleHair, borderBottomColor: t.hairline }]}
      >
        {FORMAT_FILTERS.map((f) => {
          const active = fmtFilter === f.value;
          return (
            <Pressable
              key={f.value}
              onPress={() => setFmtFilter(f.value)}
              style={[
                styles.filterChip,
                {
                  borderColor: active ? t.fg : t.hairline,
                  backgroundColor: active ? t.plane : 'transparent',
                },
              ]}
            >
              <Text style={[TYPE.label, { color: active ? t.fg : t.inkMuted }]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
            No questions match these filters.
          </Text>
        </View>
      ) : (
        filtered.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              setActiveItem(item);
            }}
            accessibilityRole="button"
            style={[styles.row, { borderBottomColor: t.hairline }]}
          >
            <View style={styles.flex1}>
              <Text
                style={[
                  TYPE.label,
                  { color: item.format === 'ESSAY_15' ? t.nowText : t.actionText },
                ]}
              >
                {item.subjectShort} · {item.marksLabel} · {item.unitLabel}
              </Text>
              <Text style={[styles.rowQuestion, { color: t.fg }]}>{item.question}</Text>
            </View>
            <ChevronRight size={18} strokeWidth={2} color={t.inkMuted} />
          </Pressable>
        ))
      )}

      {renderReader()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  noticeBanner: {
    borderLeftWidth: 3,
    borderBottomWidth: GRID.ruleHair,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  filterRow: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: { padding: 32, alignItems: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 16,
    borderBottomWidth: GRID.ruleHair,
  },
  rowQuestion: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    lineHeight: 23,
    marginTop: 5,
  },
  readerRoot: { flex: 1 },
  readerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  backHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readerScroll: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 40 },
  readerQuestion: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    lineHeight: 28,
  },
  readerBody: {
    fontFamily: FONTS.medium,
    fontSize: 16,
    lineHeight: 24,
  },
  mcqList: { marginTop: 18, gap: 10 },
  mcqOpt: {
    minHeight: 50,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
  },
  tipBox: {
    borderLeftWidth: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  checkSq: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
});
