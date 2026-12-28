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
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import {
  buildPartCoverageSuggestion,
  matchCoveredSubtopicsFromInput,
  type TopicWrapChoice,
} from '../../core/topicContinuity';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Calm, compact check-in sheet:
 * - On Final Part: shows live coverage + 2 clear buttons (Mixed Practice tomorrow / Add 1 more day);
 *   subtopic input & checklist stay neatly collapsed behind "+ Log subtopics covered" unless tapped.
 * - On Part 1 / Part 2 (opened ONLY when user taps "Log subtopics" in the quiet toast):
 *   opens directly to the subtopic log so ticking stays effortless & never forced!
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
  const [showLogForm, setShowLogForm] = useState(!isFinalPart);

  useEffect(() => {
    if (!visible) return;
    setSelected([]);
    setTypedDraft('');
    setShowLogForm(!isFinalPart);
  }, [visible, topicTitle, partLabel, isFinalPart]);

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
      title={isFinalPart ? `Finished ${topicTitle}?` : `Log ${partLabel ?? topicTitle}`}
      subtitle={subject}
      onClose={onClose}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Clean 1-line coverage summary */}
        {coverage.totalCount > 0 ? (
          <View
            style={[
              styles.suggestionBox,
              {
                backgroundColor: t.plane,
                borderColor: coverage.allCovered ? t.actionFill : t.hairline,
              },
            ]}
          >
            <Text style={[TYPE.label, { color: t.fg }]}>
              {coverage.doneCount}/{coverage.totalCount} COVERED
            </Text>
            <Text
              style={[
                TYPE.meta,
                { color: coverage.allCovered ? t.actionText : t.inkMuted, marginTop: 2 },
              ]}
            >
              {coverage.suggestion}
            </Text>
          </View>
        ) : null}

        {/* Optional log form (collapsed on Final Part, open when user asks to Log subtopics) */}
        {isFinalPart ? (
          <Pressable
            onPress={() => setShowLogForm((v) => !v)}
            style={styles.expandToggle}
          >
            <Text style={[TYPE.label, { color: t.actionText }]}>
              {showLogForm ? 'HIDE SUBTOPIC LOG' : '+ LOG SUBTOPICS COVERED (OPTIONAL)'}
            </Text>
            {showLogForm ? (
              <ChevronUp size={15} strokeWidth={2} color={t.actionText} />
            ) : (
              <ChevronDown size={15} strokeWidth={2} color={t.actionText} />
            )}
          </Pressable>
        ) : null}

        {showLogForm ? (
          <View style={styles.field}>
            <TextInput
              value={typedDraft}
              onChangeText={setTypedDraft}
              placeholder="Type covered subtopics (comma-separated)"
              placeholderTextColor={t.inkMuted}
              returnKeyType="done"
              style={[
                styles.input,
                { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
              ]}
            />
            {parsedTyped.matchedOfficial.length > 0 ? (
              <Text style={[TYPE.meta, { color: t.actionText }]}>
                Matched: {parsedTyped.matchedOfficial.join(', ')}
              </Text>
            ) : null}
            {parsedTyped.extraCustom.length > 0 ? (
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                New: {parsedTyped.extraCustom.join(', ')}
              </Text>
            ) : null}

            {remainingToShow.length > 0 ? (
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
                      style={[styles.subRow, { borderBottomColor: t.hairline }]}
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
            ) : null}
          </View>
        ) : null}

        {/* Actions */}
        {isFinalPart ? (
          <View style={styles.actions}>
            <PrimaryButton
              label="Mixed Practice tomorrow"
              variant="action"
              onPress={() => {
                commitCoverage();
                onChooseWrap?.('MIXED_PRACTICE');
                onClose();
              }}
            />
            <OutlineButton
              label="Need 1 more day"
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
              label="Save"
              onPress={() => {
                commitCoverage();
                onClose();
              }}
            />
            <OutlineButton label="Cancel" height={46} onPress={onClose} />
          </View>
        )}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { padding: GRID.outerMargin, gap: 12, paddingBottom: 24 },
  field: { gap: 8 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 46,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  chipList: { borderTopWidth: GRID.ruleHair, maxHeight: 190 },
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
  suggestionBox: { borderWidth: GRID.ruleThick, padding: 12 },
  actions: { gap: 10 },
});
