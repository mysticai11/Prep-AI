import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

/**
 * Wraps any screen in Kuon's tactile bound-book paper surface with a subtle
 * left spine crease (3 crisp translucent ink bands, zero elevation/blur).
 */
export function BoundBookShell({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const spineBase = t.isDark ? 'rgba(0,0,0,0.48)' : 'rgba(30,22,14,0.09)';
  const spineMid = t.isDark ? 'rgba(0,0,0,0.22)' : 'rgba(30,22,14,0.04)';
  const spineEdge = t.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(30,22,14,0.015)';

  return (
    <View style={[styles.shell, { backgroundColor: t.bg }, style]}>
      {children}
      <View pointerEvents="none" style={styles.spineOverlay}>
        <View style={[styles.spineBand1, { backgroundColor: spineBase }]} />
        <View style={[styles.spineBand2, { backgroundColor: spineMid }]} />
        <View style={[styles.spineBand3, { backgroundColor: spineEdge }]} />
      </View>
    </View>
  );
}

/**
 * Renders text with an authentic irregular hand-inked SVG calligraphy brush
 * slash sweeping across the line when `slashed === true`.
 */
export function CelInkSlashText({
  children,
  slashed,
  color,
  slashColor,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  slashed: boolean;
  color: string;
  slashColor: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <View style={styles.slashWrap}>
      <Text
        style={[style, { color }]}
        numberOfLines={numberOfLines}
      >
        {children}
      </Text>
      {slashed ? (
        <View pointerEvents="none" style={styles.slashSvgWrap}>
          <Svg width="100%" height={12} viewBox="0 0 220 12" preserveAspectRatio="none">
            <Path
              d="M1 7.4C34 4.8 78 6.4 118 5.2C156 4.0 190 5.7 219 4.5"
              stroke={slashColor}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <Path
              d="M6 8.3C50 6.9 112 7.2 169 6.0C190 5.6 206 6.4 215 5.9"
              stroke={slashColor}
              strokeWidth={1.1}
              strokeLinecap="round"
              opacity={0.5}
            />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Flat editorial ink section rule header matching the bound-book aesthetic.
 */
export function BoundSectionRule({
  label,
  right,
  style,
}: {
  label: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        styles.sectionRule,
        { borderBottomColor: t.fg },
        style,
      ]}
    >
      <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>{label}</Text>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    position: 'relative',
  },
  spineOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 14,
    flexDirection: 'row',
    zIndex: 10,
  },
  spineBand1: { width: 4 },
  spineBand2: { width: 5 },
  spineBand3: { width: 5 },
  slashWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  slashSvgWrap: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: '50%',
    marginTop: -6,
    height: 12,
  },
  sectionRule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 12,
    paddingBottom: 6,
    borderBottomWidth: 1.5,
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
});
