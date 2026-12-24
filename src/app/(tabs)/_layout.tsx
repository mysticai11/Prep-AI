import React from 'react';
import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { BookOpen, CalendarDays, Clock, TrendingUp } from 'lucide-react-native';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS } from '../../theme/tokens';

export default function TabsLayout() {
  const t = useTokens();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: {
          backgroundColor: t.canvas,
          borderTopColor: t.hairline,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.medium,
          fontSize: 11,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <Clock color={color} size={size - 2} strokeWidth={1.6} />,
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Plan',
          tabBarIcon: ({ color, size }) => (
            <CalendarDays color={color} size={size - 2} strokeWidth={1.6} />
          ),
        }}
      />
      <Tabs.Screen
        name="subjects"
        options={{
          title: 'Subjects',
          tabBarIcon: ({ color, size }) => (
            <BookOpen color={color} size={size - 2} strokeWidth={1.6} />
          ),
        }}
      />
      <Tabs.Screen
        name="scores"
        options={{
          title: 'Scores',
          tabBarIcon: ({ color, size }) => (
            <TrendingUp color={color} size={size - 2} strokeWidth={1.6} />
          ),
        }}
      />
    </Tabs>
  );
}
