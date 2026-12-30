import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import { getCurrentCalendarDate } from '../../core/time/studyDate';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function toIso(y: number, mZeroBased: number, d: number): string {
  return `${y}-${String(mZeroBased + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function formatFriendlyDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const currentYear = new Date().getFullYear();
  return new Date(y, m - 1, d, 12, 0, 0).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    ...(y !== currentYear ? { year: 'numeric' as const } : {}),
  });
}

/**
 * Calm warm-stationery month calendar picker (48dp touch cells, zero typed YYYY-MM-DD).
 */
export function SimpleCalendarPicker({
  selectedDate,
  minDate,
  todayIso,
  accentColor,
  onSelectDate,
}: {
  selectedDate: string;
  minDate: string;
  todayIso?: string;
  accentColor?: string;
  onSelectDate: (iso: string) => void;
}) {
  const t = useTokens();
  const resolvedToday = todayIso ?? getCurrentCalendarDate();
  const activeAccent = accentColor ?? t.actionFill;
  const initial = /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : minDate;
  const [iy, im] = initial.split('-').map(Number);
  const [viewYear, setViewYear] = useState(iy);
  const [viewMonth, setViewMonth] = useState(im - 1);

  const [minY, minM] = /^\d{4}-\d{2}-\d{2}$/.test(minDate)
    ? minDate.split('-').map(Number)
    : [0, 1];
  const canGoPrev = viewYear > minY || (viewYear === minY && viewMonth > minM - 1);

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
    const mondayOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const out: Array<{ iso: string | null; day: number }> = [];
    for (let i = 0; i < mondayOffset; i += 1) out.push({ iso: null, day: 0 });
    for (let d = 1; d <= daysInMonth; d += 1) {
      out.push({ iso: toIso(viewYear, viewMonth, d), day: d });
    }
    return out;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    if (delta < 0 && !canGoPrev) return;
    triggerHaptic('selection');
    const d = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <View style={[styles.root, { borderColor: t.hairline, backgroundColor: t.plane }]}>
      <View style={[styles.navRow, { borderBottomColor: t.hairline }]}>
        <Pressable
          onPress={() => shiftMonth(-1)}
          disabled={!canGoPrev}
          accessibilityLabel="Previous month"
          style={[styles.navBtn, { opacity: canGoPrev ? 1 : 0.3 }]}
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
          <View key={i} style={styles.headCell}>
            <Text style={[styles.headLabel, { color: t.inkMuted }]}>{h}</Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((c, idx) => {
          if (!c.iso) {
            return <View key={`e_${idx}`} style={styles.cellWrap} />;
          }
          const isSelected = c.iso === selectedDate;
          const isToday = c.iso === resolvedToday;
          const isDisabled = c.iso < minDate;
          return (
            <Pressable
              key={c.iso}
              disabled={isDisabled}
              onPress={() => {
                triggerHaptic('selection');
                onSelectDate(c.iso!);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${formatFriendlyDate(c.iso)}${isToday ? ', today' : ''}`}
              accessibilityState={{ selected: isSelected, disabled: isDisabled }}
              style={styles.cellWrap}
            >
              <View
                style={[
                  styles.dayPill,
                  isSelected
                    ? { backgroundColor: activeAccent }
                    : isToday
                      ? { borderWidth: 1.5, borderColor: activeAccent }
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
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderWidth: 1,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    marginTop: 6,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  navBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
  weekRow: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingBottom: 2,
  },
  headCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  headLabel: {
    fontFamily: FONTS.medium,
    fontSize: 11,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 6,
  },
  cellWrap: {
    width: '14.2857%',
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPill: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
