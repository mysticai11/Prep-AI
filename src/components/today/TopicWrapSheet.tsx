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
  buildPartCoverageSuggestion,
  matchCoveredSubtopicsFromInput,
  type TopicWrapChoice,
} from '../../core/topicContinuity';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Calm, optional coverage log + smart suggestion sheet shown when ticking a study part:
 * - Works for BOTH non-final parts (Part 1/3, Part 2/3) and final parts (Part 3/3).
 * - Lets user tick any syllabus subtopics covered OR type comma-separated lecture topics.
 * - Matches typed entries offline against official/existing subtopics and keeps extras.
 * - Shows honest coverage (X/Y covered) and suggests Mixed Practice vs keeping another day.
 */
export function TopicWrapSheet({
  visible,
  topicTitle,
  subject,
  partLabel,
  isFinalPart,
  subtopics,
  alreadyDoneSubtopics,
  onSaveCoverage,
  onChooseWrap,
  onClose,
}: {
  visible: boolean;
  topicTitle: string;
  subject: string;
  partLabel: string | null;
  isFinalPart: boolean;
  subtopics: readonly string[];
  alreadyDoneSubtopics: readonly string[];
  onSaveCoverage: (matchedSubtopics: string[], extraCustomSubtopics: string[]) => void;
  onChooseWrap?: (choice: TopicWrapChoice) => void;
  onClose: () => void;
}) {
  const t = useTokens();
  const [selected, setSelected] = useState<string[]>([]);
  const [typedDraft, setTypedDraft] = useState('');

  useEffect(() => {
    if (!visible) return;
    setSelected([]);
    setTypedDraft('');
  }, [visible, topicTitle, partLabel]);

  const parsedTyped = useMemo(
    () => matchCoveredSubtopicsFromInput(typedDraft, subtopics),
    [typedDraft, subtopics],
  );

  const previewDoneList = useMemo(() => {
    const merged = new Set([
      ...alreadyDoneSubtopics,
      ...selected,
      ...parsedTyped.matchedOfficial,
    ]);
    return Array.from(merged);
  }, [alreadyDoneSubtopics, selected, parsedTyped.matchedOfficial]);

  const coverage = useMemo(
    () => buildPartCoverageSuggestion(subtopics, previewDoneList),
    [subtopics, previewDoneList],
  );

  const remainingToShow = useMemo(() => {
    const alreadySet = new Set(alreadyDoneSubtopics);
    return subtopics.filter((s) => !alreadySet.has(s));
  }, [subtopics, alreadyDoneSubtopics]);

  const commitCoverage = () => {
    const finalMatched = Array.from(
      new Set([...selected, ...parsedTyped.matchedOfficial]),
    );
    if (finalMatched.length > 0 || parsedTyped.extraCustom.length > 0) {
      onSaveCoverage(finalMatched, parsedTyped.extraCustom);
    }
  };

  const toggleItem = (st: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    setSelected((prev) =>
      prev.includes(st) ? prev.filter((x) => x !== st) : [...prev, st],
    );
  };

  return (
    <Sheet
      visible={visible}
      title={isFinalPart ? `Finished ${topicTitle}?` : `Logged ${partLabel ?? topicTitle}`}
      subtitle={subject}
      onClose={onClose}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Optional free-text entry for what was covered in this lecture/part */}
        <View style={styles.field}>
          <Text style={[TYPE.label, { color: t.inkMuted }]}>
            WHAT SUBTOPICS DID YOU COVER? (OPTIONAL)
          </Text>
          <TextInput
            value={typedDraft}
            onChangeText={setTypedDraft}
            placeholder="e.g. Basic rules, Venn diagrams, Either-Or"
            placeholderTextColor={t.inkMuted}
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
          {parsedTyped.matchedOfficial.length > 0 ? (
            <Text style={[TYPE.meta, { color: t.actionText }]}>
              Matched: {parsedTyped.matchedOfficial.join(', ')}
            </Text>
          ) : null}
          {parsedTyped.extraCustom.length > 0 ? (
            <Text style={[TYPE.meta, { color: t.inkMuted }]}>
              Will save as new: {parsedTyped.extraCustom.join(', ')}
            </Text>
          ) : null}
        </View>

        {/* Check remaining syllabus subtopics directly (in any lecture order) */}
        {remainingToShow.length > 0 ? (
          <View style={styles.field}>
            <Text style={[TYPE.label, { color: t.inkMuted }]}>
              OR TAP REMAINING SUBTOPICS ({remainingToShow.length})
            </Text>
            <View style={[styles.chipList, { borderColor: t.hairline }]}>
              {remainingToShow.map((st) => {
                const isOn =
                  selected.includes(st) || parsedTyped.matchedOfficial.includes(st);
                return (
                  <Pressable
                    key={st}
                    onPress={() => toggleItem(st)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isOn }}
                    style={[
                      styles.subRow,
                      { borderBottomColor: t.hairline },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkBox,
                        {
                          borderColor: isOn ? t.actionFill : t.controlOutline,
                          backgroundColor: isOn ? t.actionFill : 'transparent',
                        },
                      ]}
                    >
                      {isOn ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
                    </View>
                    <Text
                      style={[
                        TYPE.bodyMuted,
                        { color: isOn ? t.actionText : t.fg, flex: 1 },
                      ]}
                    >
                      {st}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Honest live coverage & suggestion strip */}
        <View
          style={[
            styles.suggestionBox,
            {
              backgroundColor: t.plane,
              borderColor: coverage.allCovered ? t.actionFill : t.hairline,
            },
          ]}
        >
          {coverage.totalCount > 0 ? (
            <Text style={[TYPE.label, { color: t.fg }]}>
              COVERAGE: {coverage.doneCount}/{coverage.totalCount} SUBTOPICS
            </Text>
          ) : null}
          <Text
            style={[
              TYPE.meta,
              {
                color: coverage.allCovered ? t.actionText : t.inkMuted,
                marginTop: coverage.totalCount > 0 ? 3 : 0,
              },
            ]}
          >
            {coverage.suggestion}
          </Text>
          {coverage.remaining.length > 0 && coverage.remaining.length <= 5 ? (
            <Text style={[TYPE.meta, { color: t.fg, marginTop: 3 }]}>
              Left: {coverage.remaining.join(', ')}
            </Text>
          ) : null}
        </View>

        {/* Actions */}
        {isFinalPart ? (
          <View style={styles.actions}>
            <PrimaryButton
              label="All concepts covered → Mixed Practice tomorrow"
              variant="action"
              onPress={() => {
                commitCoverage();
                onChooseWrap?.('MIXED_PRACTICE');
                onClose();
              }}
            />
            <OutlineButton
              label="Still have concepts left → Add 1 more day"
              variant={!coverage.allCovered && coverage.totalCount > 0 ? 'now' : 'default'}
              height={GRID.ctaHeight}
              onPress={() => {
                commitCoverage();
                onChooseWrap?.('EXTRA_DAY');
                onClose();
              }}
            />
          </View>
        ) : (
          <View style={styles.actions}>
            <PrimaryButton
              label={
                selected.length > 0 || typedDraft.trim().length > 0
                  ? 'Save covered subtopics'
                  : 'Done'
              }
              onPress={() => {
                commitCoverage();
                onClose();
              }}
            />
            <OutlineButton label="Skip" height={46} onPress={onClose} />
          </View>
        )}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: GRID.outerMargin,
    gap: 14,
    paddingBottom: 28,
  },
  field: { gap: 6 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 46,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  chipList: {
    borderTopWidth: GRID.ruleHair,
    maxHeight: 200,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleHair,
    minHeight: 44,
  },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  suggestionBox: {
    borderWidth: GRID.ruleThick,
    padding: 12,
  },
  actions: { gap: 10 },
});
