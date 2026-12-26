import React, { useRef } from 'react';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { BookOpen, CalendarRange, CheckSquare, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'drills'] as const;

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
        tabBarActiveTintColor: t.actionText,
        tabBarInactiveTintColor: t.inkMuted,
        tabBarStyle: {
          backgroundColor: t.bg,
          borderTopColor: t.fg,
          borderTopWidth: GRID.ruleThick,
          height: 62 + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(8, insets.bottom),
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.bold,
          fontSize: 11.5,
          letterSpacing: 0.6,
          textTransform: 'uppercase',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        listeners={{ focus: () => onTabFocus('index') }}
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => <CheckSquare size={19} strokeWidth={2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="plan"
        listeners={{ focus: () => onTabFocus('plan') }}
        options={{
          title: 'Plan',
          tabBarIcon: ({ color }) => <CalendarRange size={19} strokeWidth={2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="subjects"
        listeners={{ focus: () => onTabFocus('subjects') }}
        options={{
          title: 'Syllabus',
          tabBarIcon: ({ color }) => <BookOpen size={19} strokeWidth={2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="drills"
        listeners={{ focus: () => onTabFocus('drills') }}
        options={{
          title: 'Drills',
          tabBarIcon: ({ color }) => <Zap size={19} strokeWidth={2} color={color} />,
        }}
      />
      <Tabs.Screen name="scores" options={{ href: null }} />
    </Tabs>
  );
}
