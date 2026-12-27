import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { OutlineButton, PrimaryButton, Sheet } from '../primitives';
import type { OverdueRecoveryMode } from '../../core/trustAudit';
import type { DbStudyBlockRow } from '../../db/repository';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, TYPE } from '../../theme/tokens';

export function OverdueRecoverySheet({
  visible,
  todayDayIndex,
  overdueBlocks,
  onRecover,
  onClose,
}: {
  visible: boolean;
  todayDayIndex: number;
  overdueBlocks: readonly DbStudyBlockRow[];
  onRecover: (mode: OverdueRecoveryMode) => void;
  onClose: () => void;
}) {
  const t = useTokens();

  return (
    <Sheet
      visible={visible}
      title={`${overdueBlocks.length} overdue`}
      subtitle="Pick where to move them"
      onClose={onClose}
    >
      <ScrollView contentContainerStyle={styles.sheetBody}>
        <PrimaryButton
          label={`Move all to Day ${todayDayIndex} (Today)`}
          onPress={() => {
            onRecover('MOVE_TO_TODAY');
            onClose();
          }}
        />
        <OutlineButton
          label="Spread over next 3 days"
          onPress={() => {
            onRecover('SPREAD_3_DAYS');
            onClose();
          }}
        />
        <OutlineButton
          label="Shift schedule forward"
          onPress={() => {
            onRecover('SHIFT_SCHEDULE_1_DAY');
            onClose();
          }}
        />
        <View style={[styles.ovList, { borderTopColor: t.fg }]}>
          {overdueBlocks.map((b) => (
            <View
              key={b.id}
              style={[styles.ovItem, { borderBottomColor: t.hairline }]}
            >
              <Text style={[TYPE.label, { color: t.nowText, width: 52 }]}>
                D{b.day_index}
              </Text>
              <Text style={[TYPE.body, { color: t.fg, flex: 1 }]}>
                {b.title}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 10,
  },
  ovList: {
    marginTop: 8,
    borderTopWidth: GRID.ruleThick,
  },
  ovItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
    gap: 8,
  },
});
