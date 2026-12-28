import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import type { TopicWrapChoice } from '../../core/topicContinuity';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, TYPE } from '../../theme/tokens';

/**
 * Tiny 2-button check-in sheet shown strictly after ticking the final planned part of a multi-part topic.
 */
export function TopicWrapSheet({
  visible,
  topicTitle,
  subject,
  onChoose,
  onClose,
}: {
  visible: boolean;
  topicTitle: string;
  subject: string;
  onChoose: (choice: TopicWrapChoice) => void;
  onClose: () => void;
}) {
  const t = useTokens();

  return (
    <Sheet
      visible={visible}
      title={`Finished ${topicTitle}?`}
      subtitle={subject}
      onClose={onClose}
    >
      <View style={styles.body}>
        <Text style={[TYPE.bodyMuted, { color: t.inkMuted }]}>
          Before moving to the next {subject} topic, choose what should go on tomorrow:
        </Text>
        <PrimaryButton
          label="All concepts covered → Mixed Practice tomorrow"
          onPress={() => onChoose('MIXED_PRACTICE')}
        />
        <OutlineButton
          label="Still have concepts left → Add 1 more day"
          height={GRID.ctaHeight}
          onPress={() => onChoose('EXTRA_DAY')}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: {
    padding: GRID.outerMargin,
    gap: 12,
    paddingBottom: 24,
  },
});
