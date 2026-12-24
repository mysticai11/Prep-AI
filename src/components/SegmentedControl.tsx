import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS } from '../theme/tokens';

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (next: T) => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );
  const segWidth = trackWidth > 0 ? (trackWidth - 6) / Math.max(1, options.length) : 0;
  const translateX = useSharedValue(0);

  useEffect(() => {
    if (segWidth <= 0) return;
    const target = activeIdx * segWidth;
    if (reduced) {
      translateX.value = target;
    } else {
      translateX.value = withSpring(target, { damping: 22, stiffness: 280 });
    }
  }, [activeIdx, segWidth, reduced, translateX]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[
        styles.track,
        {
          backgroundColor: t.subtle,
          borderColor: t.hairline,
        },
      ]}
    >
      {segWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            pillStyle,
            {
              width: segWidth,
              backgroundColor: t.surface,
              borderColor: t.hairline,
            },
          ]}
        />
      ) : null}
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              if (!active) {
                Haptics.selectionAsync().catch(() => undefined);
                onChange(opt.key);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.item}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: active ? t.text1 : t.muted,
                  fontFamily: active ? FONTS.semibold : FONTS.medium,
                },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    position: 'relative',
  },
  pill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  item: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    zIndex: 1,
  },
  label: {
    fontSize: 13,
  },
});
