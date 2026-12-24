import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTokens } from '../theme/ThemeProvider';

export function StudioCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        styles.shadowWrap,
        {
          borderRadius: t.radius.studio,
          shadowColor: t.mode === 'DARK' ? '#000000' : '#0C2320',
        },
        style,
      ]}
    >
      <LinearGradient
        colors={[t.studioTop, t.studioBot]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[
          styles.inner,
          {
            borderRadius: t.radius.studio,
            borderColor: t.studioRim,
          },
        ]}
      >
        {children}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 4,
  },
  inner: {
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    overflow: 'hidden',
  },
});
