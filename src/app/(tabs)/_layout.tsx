import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { ClassTestSheet } from '../../components/personal/ClassTestSheet';
import { NotesModal } from '../../components/personal/NotesModal';
import { ProgressModal } from '../../components/personal/ProgressModal';
import { SettingsSheet } from '../../components/personal/SettingsSheet';
import { triggerHaptic } from '../../core/native/haptics';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects'] as const;

type KuonTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function BoundBookTabBar({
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
  const accentFill = isHer ? t.nowFill : t.actionFill;

  return (
    <View
      style={[
        styles.tabBarRoot,
        {
          backgroundColor: t.bg,
          borderTopColor: t.fg,
          paddingBottom: Math.max(8, insets.bottom),
        },
      ]}
    >
      {visibleRoutes.map((route) => {
        const focused = route.name === activeRouteName;
        const color = focused ? accentText : t.inkMuted;
        const label =
          route.name === 'index'
            ? 'Today'
            : route.name === 'plan'
              ? 'Plan'
              : 'Syllabus';
        const href =
          route.name === 'index'
            ? '/'
            : route.name === 'plan'
              ? '/plan'
              : '/subjects';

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
            style={[
              styles.tabItem,
              {
                borderTopColor: focused ? accentFill : 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                {
                  color,
                  fontFamily: focused ? FONTS.bold : FONTS.medium,
                },
              ]}
            >
              {label.toUpperCase()}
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
  const notesOpen = useModalHostStore((s) => s.notesOpen);
  const closeNotes = useModalHostStore((s) => s.closeNotes);
  const progressOpen = useModalHostStore((s) => s.progressOpen);
  const closeProgress = useModalHostStore((s) => s.closeProgress);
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
        tabBar={(props) => <BoundBookTabBar {...props} isHer={isHer} />}
        screenOptions={{
          lazy: true,
          headerShown: false,
          animation: 'none',
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Today' }} />
        <Tabs.Screen name="plan" options={{ title: 'Plan' }} />
        <Tabs.Screen name="subjects" options={{ title: 'Syllabus' }} />
        <Tabs.Screen name="notes" options={{ href: null }} />
        <Tabs.Screen name="drills" options={{ href: null }} />
      </Tabs>

      <ProgressModal visible={progressOpen} onClose={closeProgress} />
      <NotesModal visible={notesOpen} onClose={closeNotes} />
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
    alignItems: 'stretch',
    borderTopWidth: 1.5,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2.5,
    marginTop: -1.5,
    paddingTop: 4,
  },
  tabLabel: {
    fontSize: 12,
    letterSpacing: 1.0,
  },
});
