import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function toIso(y: number, mZeroBased: number, d: number): string {
  return `${y}-${String(mZeroBased + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatFriendlyDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Simple, flat Swiss in-app month calendar picker (zero typed YYYY-MM-DD input).
 */
export function SimpleCalendarPicker({
  selectedDate,
  minDate,
  onSelectDate,
}: {
  selectedDate: string;
  minDate: string;
  onSelectDate: (iso: string) => void;
}) {
  const t = useTokens();
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)
    ? selectedDate
    : minDate;
  const [iy, im] = initial.split('-').map(Number);
  const [viewYear, setViewYear] = useState(iy);
  const [viewMonth, setViewMonth] = useState(im - 1);

  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1, 12, 0, 0).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth],
  );

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1, 12, 0, 0);
    const mondayOffset = (first.getDay() + 6) % 7; // 0 = Mon .. 6 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const out: Array<{ iso: string | null; day: number }> = [];
    for (let i = 0; i < mondayOffset; i++) out.push({ iso: null, day: 0 });
    for (let d = 1; d <= daysInMonth; d++) {
      out.push({ iso: toIso(viewYear, viewMonth, d), day: d });
    }
    return out;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    const d = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <View style={[styles.root, { borderColor: t.hairline, backgroundColor: t.plane }]}>
      <View style={[styles.navRow, { borderBottomColor: t.hairline }]}>
        <Pressable
          onPress={() => shiftMonth(-1)}
          accessibilityLabel="Previous month"
          style={styles.navBtn}
        >
          <ChevronLeft size={20} strokeWidth={2} color={t.fg} />
        </Pressable>
        <Text style={[styles.monthText, { color: t.fg }]}>{monthLabel}</Text>
        <Pressable
          onPress={() => shiftMonth(1)}
          accessibilityLabel="Next month"
          style={styles.navBtn}
        >
          <ChevronRight size={20} strokeWidth={2} color={t.fg} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {DAY_HEADERS.map((h, i) => (
          <View key={i} style={styles.cell}>
            <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 11 }]}>{h}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((c, idx) => {
          if (!c.iso) {
            return <View key={`e_${idx}`} style={styles.cell} />;
          }
          const isSelected = c.iso === selectedDate;
          const isDisabled = c.iso < minDate;
          return (
            <Pressable
              key={c.iso}
              disabled={isDisabled}
              onPress={() => {
                Haptics.selectionAsync().catch(() => undefined);
                onSelectDate(c.iso!);
              }}
              accessibilityRole="button"
              accessibilityLabel={formatFriendlyDate(c.iso)}
              accessibilityState={{ selected: isSelected, disabled: isDisabled }}
              style={[
                styles.cell,
                styles.dayCell,
                isSelected
                  ? { backgroundColor: t.actionFill, borderRadius: RADIUS.control }
                  : null,
              ]}
            >
              <Text
                style={[
                  styles.dayNum,
                  {
                    color: isSelected
                      ? t.onFill
                      : isDisabled
                        ? t.hairline
                        : t.fg,
                  },
                ]}
              >
                {c.day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderWidth: GRID.ruleHair,
    marginTop: 6,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: GRID.ruleHair,
  },
  navBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  weekRow: {
    flexDirection: 'row',
    paddingTop: 6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 6,
  },
  cell: {
    width: '14.2857%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {},
  dayNum: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
