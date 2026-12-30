import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { triggerHaptic } from '../../core/native/haptics';
import { useSakugaStore } from '../../stores/useSakugaStore';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TactilePressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: 'selection' | 'light' | 'medium' | 'none';
  children: React.ReactNode;
}

/**
 * Zero-lag UI-thread tactile pressable (Reanimated scale 0.975 + crisp spring release).
 * Replaces flat, "dead" Pressables across cards, tiles, pills, and stationery buttons.
 */
export function TactilePressable({
  style,
  scaleTo = 0.975,
  haptic = 'none',
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  children,
  ...rest
}: TactilePressableProps) {
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduced && !disabled) {
          scale.value = withTiming(scaleTo, { duration: 70 });
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) {
          scale.value = withSpring(1, { damping: 18, stiffness: 320, mass: 0.6 });
        } else {
          scale.value = 1;
        }
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic !== 'none' && !disabled) {
          triggerHaptic(haptic);
        }
        onPress?.(e);
      }}
      style={[style, animStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}
