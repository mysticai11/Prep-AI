import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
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
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS } from '../../theme/tokens';

const HIS_TABS = [
  { name: 'index', label: 'Today', href: '/' },
  { name: 'subjects', label: 'Syllabus', href: '/subjects' },
  { name: 'progress', label: 'Progress', href: '/progress' },
] as const;

const HER_TABS = [
  { name: 'index', label: 'Today', href: '/' },
  { name: 'plan', label: 'Plan', href: '/plan' },
  { name: 'subjects', label: 'Syllabus', href: '/subjects' },
] as const;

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
  const sysReduced = useReducedMotion();
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reduced = Boolean(sysReduced || !sakugaEnabled);

  const tabDefs = isHer ? HER_TABS : HIS_TABS;
  const activeRouteName = state.routes[state.index]?.name ?? 'index';
  const activeSlot = Math.max(
    0,
    tabDefs.findIndex((td) => td.name === activeRouteName),
  );
  const accentText = isHer ? t.nowText : t.actionText;
  const accentFill = isHer ? t.nowFill : t.actionFill;

  const [barWidth, setBarWidth] = useState(0);
  const slotWidth = barWidth > 0 ? barWidth / tabDefs.length : 0;
  const indicatorX = useSharedValue(0);

  useEffect(() => {
    if (slotWidth <= 0) return;
    const target = activeSlot * slotWidth + 18;
    if (reduced) {
      indicatorX.value = target;
    } else {
      indicatorX.value = withSpring(target, { damping: 18, stiffness: 320, mass: 0.65 });
    }
  }, [activeSlot, slotWidth, reduced, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  return (
    <View
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={[
        styles.tabBarRoot,
        {
          backgroundColor: t.bg,
          borderTopColor: t.fg,
          paddingBottom: Math.max(8, insets.bottom),
        },
      ]}
    >
      {slotWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.slidingIndicator,
            {
              width: Math.max(24, slotWidth - 36),
              backgroundColor: accentFill,
            },
            indicatorStyle,
          ]}
        />
      ) : null}

      {tabDefs.map((td) => {
        const focused = td.name === activeRouteName;
        const color = focused ? accentText : t.inkMuted;
        return (
          <Pressable
            key={td.name}
            onPress={() => {
              if (!focused) {
                triggerHaptic('selection');
                navRouter.navigate(td.href as never);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={td.label}
            style={styles.tabItem}
          >
            <Text
              style={[
                styles.tabLabel,
                {
                  color,
                  fontFamily: focused ? FONTS.condensed : FONTS.bold,
                  fontSize: focused ? 14 : 12,
                },
              ]}
            >
              {td.label.toUpperCase()}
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
        <Tabs.Screen name="plan" options={{ title: 'Plan', href: isHer ? '/plan' : null }} />
        <Tabs.Screen name="subjects" options={{ title: 'Syllabus' }} />
        <Tabs.Screen
          name="progress"
          options={{ title: 'Progress', href: isHer ? null : '/progress' }}
        />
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
    borderTopWidth: 2,
    position: 'relative',
  },
  slidingIndicator: {
    position: 'absolute',
    top: -2,
    left: 0,
    height: 3.5,
    zIndex: 5,
  },
  tabItem: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  tabLabel: {
    letterSpacing: 1.1,
  },
});
