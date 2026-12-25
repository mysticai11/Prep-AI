import React, { useRef } from 'react';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'scores'] as const;

export default function TabsLayout() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const trigger = useSakugaStore((s) => s.trigger);
  const prevIdx = useRef(0);

  const onTabFocus = (name: (typeof TAB_ORDER)[number]) => {
    const nextIdx = TAB_ORDER.indexOf(name);
    if (nextIdx !== prevIdx.current) {
      const dir: 1 | -1 = nextIdx > prevIdx.current ? 1 : -1;
      prevIdx.current = nextIdx;
      Haptics.selectionAsync().catch(() => undefined);
      trigger({ kind: 'TAB_WIPE', nonce: Date.now(), direction: dir });
    }
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarActiveTintColor: t.ink,
        tabBarInactiveTintColor: t.soft,
        tabBarStyle: {
          backgroundColor: t.paper,
          borderTopColor: t.rule,
          borderTopWidth: RULE_WIDTH,
          height: 60 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(8, insets.bottom),
        },
        tabBarLabelStyle: {
          fontFamily: ANEK_FONTS.semibold,
          fontSize: 12,
          letterSpacing: -0.2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        listeners={{ focus: () => onTabFocus('index') }}
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
              <Path d="M12 7v5l3.5 2" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        listeners={{ focus: () => onTabFocus('plan') }}
        options={{
          title: 'Plan',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Rect x="3" y="4" width="18" height="17" stroke={color} strokeWidth={1.8} />
              <Path d="M3 9h18M8 2v4M16 2v4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
        }}
      />
      <Tabs.Screen
        name="subjects"
        listeners={{ focus: () => onTabFocus('subjects') }}
        options={{
          title: 'Subjects',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M4 5h12a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3V5z" stroke={color} strokeWidth={1.8} />
              <Path d="M8 9h7M8 13h5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
        }}
      />
      <Tabs.Screen
        name="scores"
        listeners={{ focus: () => onTabFocus('scores') }}
        options={{
          title: 'Scores',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M4 19h16M6 15l4-4 3 3 5-6" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          ),
        }}
      />
    </Tabs>
  );
}
