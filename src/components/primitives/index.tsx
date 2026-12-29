import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Shared 64dp left time/count column used across Today, Plan, Syllabus, and Coverage Audit
 * so condensed numerals align vertically across every screen.
 */
export interface TimeCellProps {
  value: string | number;
  unit?: string;
  color?: string;
  unitColor?: string;
  align?: 'flex-start' | 'center' | 'flex-end';
  testID?: string;
  containerRef?: React.ComponentProps<typeof View>['ref'];
}

export function TimeCell({
  value,
  unit,
  color,
  unitColor,
  align = 'flex-end',
  testID,
  containerRef,
}: TimeCellProps) {
  const t = useTokens();
  return (
    <View
      ref={containerRef}
      testID={testID}
      style={[styles.timeCell, { alignItems: align }]}
    >
      <Text
        style={[
          TYPE.numeral,
          { color: color ?? t.fg },
        ]}
        allowFontScaling={false}
      >
        {String(value)}
      </Text>
      {unit ? (
        <Text
          style={[
            TYPE.label,
            { color: unitColor ?? t.inkMuted, fontSize: 10, lineHeight: 12, letterSpacing: 0.6 },
          ]}
          allowFontScaling={false}
        >
          {unit}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Flat full-bleed row aligned to the shared 64dp time column + 1.5dp vertical rule.
 * Zero rounded card wrappers, zero shadows.
 */
export interface RowProps {
  left?: React.ReactNode;
  right?: React.ReactNode;
  showDivider?: boolean;
  showVerticalRule?: boolean;
  backgroundColor?: string;
  ruleColor?: string;
  dividerColor?: string;
  paddingVertical?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

export function Row({
  left,
  right,
  showDivider = true,
  showVerticalRule = true,
  backgroundColor,
  ruleColor,
  dividerColor,
  paddingVertical = 14,
  onPress,
  style,
  children,
}: RowProps) {
  const t = useTokens();
  const content = (
    <View
      style={[
        styles.row,
        {
          backgroundColor: backgroundColor ?? t.bg,
          paddingVertical,
          borderBottomWidth: showDivider ? GRID.ruleHair : 0,
          borderBottomColor: dividerColor ?? t.hairline,
        },
        style,
      ]}
    >
      {left !== undefined ? (
        <>
          <View style={styles.rowLeft}>{left}</View>
          {showVerticalRule ? (
            <View
              style={[
                styles.rowVerticalRule,
                { backgroundColor: ruleColor ?? t.hairline },
              ]}
            />
          ) : null}
        </>
      ) : null}
      <View style={styles.rowBody}>{children}</View>
      {right ? <View style={styles.rowRight}>{right}</View> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [pressed ? { backgroundColor: t.plane } : null]}
      >
        {content}
      </Pressable>
    );
  }
  return content;
}

/**
 * Crisp 1.5dp section break rule with uppercase label and optional right meta/action.
 */
export interface SectionRuleProps {
  label: string;
  right?: React.ReactNode;
  color?: string;
  ruleColor?: string;
  topSpacing?: number;
  onPress?: () => void;
}

export function SectionRule({
  label,
  right,
  color,
  ruleColor,
  topSpacing = 20,
  onPress,
}: SectionRuleProps) {
  const t = useTokens();
  const inner = (
    <View
      style={[
        styles.sectionRule,
        {
          marginTop: topSpacing,
          borderTopWidth: GRID.ruleThick,
          borderTopColor: ruleColor ?? t.fg,
        },
      ]}
    >
      <Text style={[TYPE.label, { color: color ?? t.fg }]}>{label}</Text>
      {right ? <View>{right}</View> : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6}>
        {inner}
      </Pressable>
    );
  }
  return inner;
}

/**
 * Flat primary action button (56dp default, 72dp large). Radius 4dp, zero shadow.
 */
export interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'action' | 'now' | 'inverse' | 'fg';
  size?: 'md' | 'lg';
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'action',
  size = 'md',
  disabled = false,
  icon,
  style,
  accessibilityLabel,
}: PrimaryButtonProps) {
  const t = useTokens();
  const bg =
    variant === 'now'
      ? t.nowFill
      : variant === 'inverse'
        ? t.onFill
        : variant === 'fg'
          ? t.fg
          : t.actionFill;
  const fg =
    variant === 'inverse'
      ? t.actionFill
      : variant === 'fg'
        ? t.bg
        : t.onFill;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.primaryBtn,
        {
          backgroundColor: bg,
          minHeight: size === 'lg' ? GRID.ctaHeightLg : GRID.ctaHeight,
          paddingVertical: 10,
          paddingHorizontal: 14,
          opacity: disabled ? 0.4 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          styles.primaryBtnText,
          { color: fg, fontSize: size === 'lg' ? 16 : 14 },
        ]}
      >
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

/**
 * Flat outlined secondary button (min 48dp height, 1.5dp border, 4dp radius).
 */
export interface OutlineButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'action' | 'now' | 'onFill';
  height?: number;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function OutlineButton({
  label,
  onPress,
  variant = 'default',
  height = GRID.touchMin,
  disabled = false,
  icon,
  style,
  accessibilityLabel,
}: OutlineButtonProps) {
  const t = useTokens();
  const borderColor =
    variant === 'action'
      ? t.actionText
      : variant === 'now'
        ? t.nowText
        : variant === 'onFill'
          ? t.onFill
          : t.controlOutline;
  const textColor =
    variant === 'action'
      ? t.actionText
      : variant === 'now'
        ? t.nowText
        : variant === 'onFill'
          ? t.onFill
          : t.fg;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.outlineBtn,
        {
          borderColor,
          minHeight: Math.max(height, GRID.touchMin),
          paddingVertical: 8,
          backgroundColor: pressed ? t.plane : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.outlineBtnText, { color: textColor }]}>
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

/**
 * Flat 1.5dp-bordered equal-width segmented control.
 */
export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedProps<T>) {
  const t = useTokens();
  return (
    <View
      style={[
        styles.segmented,
        { borderColor: t.controlOutline, backgroundColor: t.bg },
        style,
      ]}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.segItem,
              {
                backgroundColor: active ? t.actionFill : pressed ? t.plane : t.bg,
                borderLeftWidth: idx > 0 ? GRID.ruleThick : 0,
                borderLeftColor: t.controlOutline,
                borderBottomWidth: active ? 2.5 : 0,
                borderBottomColor: t.onFill,
              },
            ]}
          >
            <Text
              style={[
                TYPE.label,
                {
                  color: active ? t.onFill : t.fg,
                  fontSize: options.length >= 4 ? 10.5 : 12,
                  lineHeight: options.length >= 4 ? 14 : 16,
                  letterSpacing: options.length >= 4 ? 0.3 : 0.6,
                  textAlign: 'center',
                },
              ]}
              numberOfLines={2}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Flat 0dp-radius bottom sheet with 1.5dp top rule and 48dp close target.
 */
export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxHeightPct?: `${number}%`;
  dirty?: boolean;
  contentPadding?: boolean;
  children: React.ReactNode;
}

export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  maxHeightPct = '88%',
  dirty = false,
  contentPadding = false,
  children,
}: SheetProps) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const toastMessage = useExamStore((s) => s.toastMessage);
  const clearToast = useExamStore((s) => s.clearToast);

  const handleRequestClose = () => {
    if (dirty) {
      showKuonAlert(
        'Discard changes?',
        'You have unsaved changes.',
        [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ],
      );
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={handleRequestClose}
    >
      <KeyboardAvoidingView
        style={styles.sheetRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable
          style={[styles.sheetScrim, { backgroundColor: t.scrim }]}
          onPress={handleRequestClose}
          accessibilityLabel="Close sheet"
        />
        <View
          style={[
            styles.sheetPanel,
            {
              backgroundColor: t.bg,
              borderTopColor: t.fg,
              maxHeight: maxHeightPct,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.sheetHeader, { borderBottomColor: t.hairline }]}>
            <View style={styles.sheetHeaderText}>
              <Text style={[TYPE.screenTitle, { color: t.fg, fontSize: 26, lineHeight: 30 }]}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={handleRequestClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
              style={styles.sheetClose}
            >
              <X size={22} color={t.fg} strokeWidth={1.8} />
            </Pressable>
          </View>
          {visible && toastMessage ? (
            <Pressable
              onPress={clearToast}
              accessibilityLiveRegion="polite"
              style={[
                styles.sheetToast,
                { backgroundColor: t.fg, borderBottomColor: t.fg },
              ]}
            >
              <Text style={[styles.toastText, { color: t.bg }]}>{toastMessage}</Text>
            </Pressable>
          ) : null}
          {contentPadding ? (
            <View style={styles.sheetPaddedBody}>{children}</View>
          ) : (
            children
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * Flat bottom toast bar (0dp radius, 1.5dp rule, zero shadow).
 */
export interface ToastProps {
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  isHer?: boolean;
}

export function Toast({ message, actionLabel, onAction, onDismiss, isHer = false }: ToastProps) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  if (!message) return null;
  const accent = isHer ? t.nowFill : t.actionFill;
  return (
    <View
      style={[
        styles.toast,
        {
          bottom: Math.max(insets.bottom, 12) + 74,
          backgroundColor: t.fg,
          borderColor: t.fg,
          borderLeftColor: accent,
        },
      ]}
    >
      <Pressable onPress={onDismiss} style={styles.flex} accessibilityLiveRegion="polite">
        <Text style={[styles.toastText, { color: t.bg }]}>{message}</Text>
      </Pressable>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={[styles.toastAction, { backgroundColor: accent }]}
          hitSlop={8}
        >
          <Text style={[TYPE.label, { color: t.onFill, fontFamily: FONTS.condensed, fontSize: 15, letterSpacing: 1.0 }]}>
            {actionLabel.toUpperCase()}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Segmented horizontal progress rule: one crisp segment per study block.
 */
export type SegmentState = 'done' | 'now' | 'overdue' | 'todo';

export interface ProgressSegmentsProps {
  states: readonly SegmentState[];
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export function ProgressSegments({ states, height = 6, style }: ProgressSegmentsProps) {
  const t = useTokens();
  if (states.length === 0) return null;
  const doneCount = states.filter((st) => st === 'done').length;
  const activeCount = states.filter((st) => st === 'now' || st === 'overdue').length;
  return (
    <View
      style={[styles.progressSegs, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={`${doneCount} of ${states.length} done${activeCount > 0 ? `, ${activeCount} current` : ''}`}
    >
      {states.map((st, idx) => {
        const bg =
          st === 'done'
            ? t.railAccent
            : st === 'now' || st === 'overdue'
              ? t.nowFill
              : t.hairline;
        const segHeight = st === 'now' || st === 'overdue' ? height + 2 : height;
        return (
          <View
            key={idx}
            style={[
              styles.progressSeg,
              { height: segHeight, backgroundColor: bg },
            ]}
          />
        );
      })}
    </View>
  );
}

/**
 * Drawn coverage tally grid: small flat squares that ink Cobalt when done
 * and Rose when current/active.
 */
export type TallyCellState = 'done' | 'now' | 'todo';

export interface TallyProps {
  cells: readonly TallyCellState[];
  cellSize?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}

export function Tally({ cells, cellSize = 10, gap = 3, style }: TallyProps) {
  const t = useTokens();
  return (
    <View style={[styles.tally, { gap }, style]}>
      {cells.map((st, i) => (
        <View
          key={i}
          style={{
            width: cellSize,
            height: cellSize,
            backgroundColor:
              st === 'done'
                ? t.railAccent
                : st === 'now'
                  ? t.nowFill
                  : t.plane,
            borderWidth: st === 'todo' ? 1 : 0,
            borderColor: t.hairline,
          }}
        />
      ))}
    </View>
  );
}

/**
 * Persistent flat Japanese-inspired chop stamp (e.g. CLEARED) angled -5deg.
 */
export interface StampProps {
  label: string;
  tone?: 'action' | 'now';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Stamp({ label, tone = 'action', compact = false, style }: StampProps) {
  const t = useTokens();
  const color = tone === 'now' ? t.nowText : t.actionText;
  return (
    <View
      style={[
        styles.stamp,
        compact ? styles.stampCompact : null,
        { borderColor: color },
        style,
      ]}
    >
      <Text
        style={[
          compact ? styles.stampTextCompact : styles.stampText,
          { color },
        ]}
        allowFontScaling={false}
      >
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  timeCell: {
    width: GRID.timeColWidth,
    paddingRight: 10,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
  },
  rowLeft: {
    width: GRID.timeColWidth,
    justifyContent: 'center',
  },
  rowVerticalRule: {
    width: GRID.ruleThick,
    marginRight: 12,
  },
  rowBody: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  rowRight: {
    justifyContent: 'center',
    marginLeft: 8,
  },
  sectionRule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8,
    marginHorizontal: GRID.outerMargin,
  },
  primaryBtn: {
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    letterSpacing: 0.9,
  },
  outlineBtn: {
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  outlineBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    letterSpacing: 0.8,
  },
  segmented: {
    flexDirection: 'row',
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  segItem: {
    flex: 1,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheetPanel: {
    borderTopWidth: GRID.ruleThick,
    borderRadius: RADIUS.none,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleHair,
  },
  sheetHeaderText: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  sheetClose: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetToast: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderBottomWidth: GRID.ruleThick,
  },
  sheetPaddedBody: {
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 16,
  },
  toast: {
    position: 'absolute',
    left: GRID.outerMargin,
    right: GRID.outerMargin,
    borderWidth: 1.5,
    borderLeftWidth: 4,
    borderRadius: RADIUS.none,
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toastText: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    lineHeight: 19,
  },
  toastAction: {
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.none,
  },
  progressSegs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  progressSeg: {
    flex: 1,
  },
  tally: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  stamp: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    paddingVertical: 3,
    transform: [{ rotate: '-5deg' }],
    alignSelf: 'flex-start',
  },
  stampCompact: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  stampText: {
    fontFamily: FONTS.condensed,
    fontSize: 13,
    lineHeight: 15,
    letterSpacing: 1.1,
  },
  stampTextCompact: {
    fontFamily: FONTS.condensed,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.9,
  },
});
