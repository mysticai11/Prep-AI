import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import {
  BarChart2,
  BookOpen,
  CalendarDays,
  CheckCircle2,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { ClassTestSheet } from '../../components/personal/ClassTestSheet';
import { SettingsSheet } from '../../components/personal/SettingsSheet';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, RADIUS } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'notes'] as const;

type KuonTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function StationeryTabBar({
  state,
  isHer,
}: KuonTabBarProps & { isHer: boolean }) {
  const navRouter = useRouter();
  const t = useTokens();
  const insets = useSafeAreaInsets();

  const visibleRoutes = useMemo(
    () =>
      TAB_ORDER.map((name) => state.routes.find((r) => r.name === name)).filter(
        (r): r is NonNullable<typeof r> => Boolean(r),
      ),
    [state.routes],
  );

  const activeRouteName = state.routes[state.index]?.name ?? 'index';
  const accentText = isHer ? t.nowText : t.actionText;

  return (
    <View
      style={[
        styles.tabBarRoot,
        {
          backgroundColor: t.plane,
          borderTopColor: t.hairline,
          paddingBottom: Math.max(8, insets.bottom),
        },
      ]}
    >
      {visibleRoutes.map((route) => {
        const focused = route.name === activeRouteName;
        const iconColor = focused ? accentText : t.inkMuted;
        const label =
          route.name === 'index'
            ? 'Today'
            : route.name === 'plan'
              ? 'Plan'
              : route.name === 'subjects'
                ? 'Syllabus'
                : 'Log';
        const href =
          route.name === 'index'
            ? '/'
            : route.name === 'plan'
              ? '/plan'
              : route.name === 'subjects'
                ? '/subjects'
                : '/notes';
        const Icon =
          route.name === 'index'
            ? CheckCircle2
            : route.name === 'plan'
              ? CalendarDays
              : route.name === 'subjects'
                ? BookOpen
                : BarChart2;

        return (
          <Pressable
            key={route.key}
            onPress={() => {
              if (!focused) {
                triggerHaptic('selection');
                navRouter.navigate(href as never);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.tabItem}
          >
            <View
              style={[
                styles.iconPill,
                focused ? { backgroundColor: t.accentSoft } : null,
              ]}
            >
              <Icon size={20} color={iconColor} strokeWidth={focused ? 2.2 : 1.7} />
            </View>
            <Text
              style={[
                styles.tabLabel,
                {
                  color: iconColor,
                  fontFamily: focused ? FONTS.semibold : FONTS.medium,
                },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);

  const typingLogVisible = useModalHostStore((s) => s.typingLogVisible);
  const closeTypingLog = useModalHostStore((s) => s.closeTypingLog);
  const settingsVisible = useModalHostStore((s) => s.settingsVisible);
  const closeSettings = useModalHostStore((s) => s.closeSettings);
  const classTestVisible = useModalHostStore((s) => s.classTestVisible);
  const closeClassTest = useModalHostStore((s) => s.closeClassTest);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const profile = useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );
  const isHer = Boolean(
    profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile),
  );

  return (
    <View style={styles.root}>
      <Tabs
        tabBar={(props) => <StationeryTabBar {...props} isHer={isHer} />}
        screenOptions={{
          lazy: true,
          headerShown: false,
          animation: 'none',
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Today' }} />
        <Tabs.Screen name="plan" options={{ title: 'Plan' }} />
        <Tabs.Screen name="subjects" options={{ title: 'Syllabus' }} />
        <Tabs.Screen name="notes" options={{ title: 'Log' }} />
        <Tabs.Screen name="drills" options={{ href: null }} />
      </Tabs>

      <SettingsSheet visible={settingsVisible} onClose={closeSettings} />
      <ClassTestSheet visible={classTestVisible} onClose={closeClassTest} />
      <TypingLabModal visible={typingLogVisible} onClose={closeTypingLog} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabBarRoot: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
});
