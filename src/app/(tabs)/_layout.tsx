import React, { useRef } from 'react';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH } from '../../theme/tokens';

const TAB_ORDER = ['index', 'subjects', 'drills'] as const;

export default function TabsLayout() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const trigger = useSakugaStore((s) => s.trigger);
  const prevIdx = useRef(0);

  const onTabFocus = (name: (typeof TAB_ORDER)[number]) => {
    const nextIdx = TAB_ORDER.indexOf(name);
    if (nextIdx !== -1 && nextIdx !== prevIdx.current) {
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
          height: 62 + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(8, insets.bottom),
        },
        tabBarLabelStyle: {
          fontFamily: ANEK_FONTS.semibold,
          fontSize: 12.5,
          letterSpacing: -0.1,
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
              <Rect x="4" y="4" width="16" height="16" rx="2" stroke={color} strokeWidth={1.8} />
              <Path d="M8 10h8M8 14h5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
        }}
      />
      <Tabs.Screen
        name="subjects"
        listeners={{ focus: () => onTabFocus('subjects') }}
        options={{
          title: 'Syllabus',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path d="M5 4h11a3 3 0 0 1 3 3v13H7a2 2 0 0 1-2-2V4z" stroke={color} strokeWidth={1.8} />
              <Path d="M9 8h6M9 12h6M9 16h4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
        }}
      />
      <Tabs.Screen
        name="drills"
        listeners={{ focus: () => onTabFocus('drills') }}
        options={{
          title: 'Drills',
          tabBarIcon: ({ color }) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.8} />
              <Path d="M13 7l-3 5h4l-3 5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          ),
        }}
      />
      {/* Legacy routes kept hidden so deep links never crash */}
      <Tabs.Screen name="plan" options={{ href: null }} />
      <Tabs.Screen name="scores" options={{ href: null }} />
    </Tabs>
  );
}
