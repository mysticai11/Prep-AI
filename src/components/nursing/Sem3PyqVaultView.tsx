import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  SEM3_PYQ_VAULT,
  type NursingPyqItem,
  type NursingQuestionFormat,
} from '../../seeds/nursing/sem3PyqVault';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';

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
  const [expandedId, setExpandedId] = useState<string | null>(SEM3_PYQ_VAULT[0]?.id ?? null);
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

  const renderCard = (item: NursingPyqItem) => {
    const isOpen = expandedId === item.id;
    const picked = mcqPicks[item.id];
    const isMcq = item.format === 'MCQ_1' && item.mcqOptions;

    return (
      <View
        key={item.id}
        style={[
          styles.row,
          { borderBottomColor: t.hairline, backgroundColor: isOpen ? t.plane : t.bg },
        ]}
      >
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            setExpandedId(isOpen ? null : item.id);
          }}
          accessibilityRole="button"
          style={styles.rowHeader}
        >
          <View style={styles.flex1}>
            <Text style={[TYPE.label, { color: item.format === 'ESSAY_15' ? t.nowText : t.actionText }]}>
              {item.subjectShort} · {item.marksLabel} · {item.unitLabel}
            </Text>
            <Text style={[TYPE.body, { color: t.fg, marginTop: 4 }]}>{item.question}</Text>
          </View>
          {isOpen ? (
            <ChevronUp size={18} strokeWidth={2} color={t.inkMuted} />
          ) : (
            <ChevronDown size={18} strokeWidth={2} color={t.inkMuted} />
          )}
        </Pressable>

        {isOpen ? (
          <View style={styles.expanded}>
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
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                        setMcqPicks((prev) => ({ ...prev, [item.id]: idx }));
                      }}
                      style={[styles.mcqOpt, { borderColor, backgroundColor: bgColor }]}
                    >
                      <Text style={[TYPE.body, { color: txtColor }]}>
                        {String.fromCharCode(65 + idx)}. {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <Text style={[TYPE.label, { color: t.fg, marginTop: 6, marginBottom: 4 }]}>
              KEY ANSWER POINTS
            </Text>
            {item.answerOutline.map((pt, i) => (
              <Text key={i} style={[TYPE.bodyMuted, { color: t.fg, marginBottom: 4 }]}>
                • {pt}
              </Text>
            ))}

            {item.diagramTip ? (
              <View style={[styles.tipBox, { borderLeftColor: t.actionFill, backgroundColor: t.bg }]}>
                <Text style={[TYPE.label, { color: t.actionText }]}>DIAGRAM TO DRAW</Text>
                <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>{item.diagramTip}</Text>
              </View>
            ) : null}

            {item.nursingChecklist && item.nursingChecklist.length > 0 ? (
              <View style={{ marginTop: 10 }}>
                <Text style={[TYPE.label, { color: t.nowText, marginBottom: 4 }]}>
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
                        {checked ? <Check size={11} strokeWidth={2.8} color={t.onFill} /> : null}
                      </View>
                      <Text
                        style={[
                          TYPE.meta,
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

            <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 10 }]}>
              Source: {item.sourceNote}
            </Text>
          </View>
        ) : null}
      </View>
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
          <Text style={[TYPE.label, { color: t.nowText }]}>
            CURATED FOR SEMESTER III
          </Text>
          <Text style={[TYPE.meta, { color: t.fg, marginTop: 2 }]}>
            You are viewing Sem {semester}. These high-yield PYQs cover Sem III courses (AHN-I, Micro & IC, Pharm-I, Path-I).
          </Text>
        </View>
      ) : null}
      <ScrollView
        horizontal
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
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filterRow, { paddingTop: 0 }]}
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
                  borderColor: active ? t.nowFill : t.hairline,
                  backgroundColor: active ? t.nowFill : t.bg,
                },
              ]}
            >
              <Text style={[TYPE.label, { color: active ? t.onFill : t.inkMuted }]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.countStrip, { borderTopColor: t.hairline, borderBottomColor: t.hairline }]}>
        <Text style={[TYPE.label, { color: t.inkMuted }]}>
          {filtered.length} HIGH-YIELD QUESTIONS · SEM III (INC BLUEPRINT)
        </Text>
      </View>

      {filtered.map(renderCard)}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  noticeBanner: {
    borderLeftWidth: 4,
    borderBottomWidth: GRID.ruleHair,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
  },
  filterChip: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  countStrip: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 8,
    borderTopWidth: GRID.ruleHair,
    borderBottomWidth: GRID.ruleHair,
  },
  row: {
    borderBottomWidth: GRID.ruleHair,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  expanded: {
    paddingHorizontal: GRID.outerMargin,
    paddingBottom: 16,
  },
  mcqList: { gap: 8, marginBottom: 10 },
  mcqOpt: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  tipBox: {
    borderLeftWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: GRID.ruleHair,
  },
  checkSq: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
