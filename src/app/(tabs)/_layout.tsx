import React, { useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Tabs } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  BookOpen,
  CalendarRange,
  CheckSquare,
  FileText,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { BatchPlannerSheet } from '../../components/personal/BatchPlannerSheet';
import { ClassTestSheet } from '../../components/personal/ClassTestSheet';
import { EditScheduleSheet } from '../../components/personal/EditScheduleSheet';
import { SettingsSheet } from '../../components/personal/SettingsSheet';
import { SimpleTopicEditorSheet } from '../../components/personal/SimpleTopicEditorSheet';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { useExamStore } from '../../stores/useExamStore';
import { useModalHostStore } from '../../stores/useModalHostStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'notes'] as const;

type KuonTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function KuonGlidingTabBar({
  state,
  isHer,
}: KuonTabBarProps & { isHer: boolean }) {
  const { router: navRouter } = require('expo-router') as typeof import('expo-router');
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);

  const visibleRoutes = useMemo(
    () =>
      TAB_ORDER.map((name) => state.routes.find((r) => r.name === name)).filter(
        (r): r is NonNullable<typeof r> => Boolean(r),
      ),
    [state.routes],
  );

  const activeRouteName = state.routes[state.index]?.name ?? 'index';
  const activeIdx = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.name === activeRouteName),
  );
  const tabWidth = width / Math.max(1, visibleRoutes.length);
  const translateX = useSharedValue(activeIdx * tabWidth);

  React.useEffect(() => {
    const target = activeIdx * tabWidth;
    if (reduced) {
      translateX.value = target;
    } else {
      translateX.value = withSpring(target, { damping: 20, stiffness: 260, mass: 0.7 });
    }
  }, [activeIdx, tabWidth, reduced, translateX]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    width: tabWidth,
  }));

  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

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
      <Animated.View
        pointerEvents="none"
        style={[styles.glideBar, { backgroundColor: accentFill }, barStyle]}
      />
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
                : 'Notes';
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
            ? CheckSquare
            : route.name === 'plan'
              ? CalendarRange
              : route.name === 'subjects'
                ? BookOpen
                : FileText;

        return (
          <Pressable
            key={route.key}
            onPress={() => {
              if (!focused) {
                Haptics.selectionAsync().catch(() => undefined);
                navRouter.navigate(href as never);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.tabItem}
          >
            <Icon size={20} color={iconColor} strokeWidth={focused ? 2.4 : 1.9} />
            <Text style={[styles.tabLabel, { color: iconColor }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const trigger = useSakugaStore((s) => s.trigger);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const prevIdx = useRef(0);

  const typingLogVisible = useModalHostStore((s) => s.typingLogVisible);
  const closeTypingLog = useModalHostStore((s) => s.closeTypingLog);
  const settingsVisible = useModalHostStore((s) => s.settingsVisible);
  const closeSettings = useModalHostStore((s) => s.closeSettings);
  const editScheduleVisible = useModalHostStore((s) => s.editScheduleVisible);
  const closeEditSchedule = useModalHostStore((s) => s.closeEditSchedule);
  const batchPlannerVisible = useModalHostStore((s) => s.batchPlannerVisible);
  const closeBatchPlanner = useModalHostStore((s) => s.closeBatchPlanner);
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
    <View style={styles.root}>
      <Tabs
        tabBar={(props) => <KuonGlidingTabBar {...props} isHer={isHer} />}
        screenOptions={{
          headerShown: false,
          animation: 'none',
        }}
      >
        <Tabs.Screen
          name="index"
          listeners={{ focus: () => onTabFocus('index') }}
          options={{ title: 'Today' }}
        />
        <Tabs.Screen
          name="plan"
          listeners={{ focus: () => onTabFocus('plan') }}
          options={{ title: 'Plan' }}
        />
        <Tabs.Screen
          name="subjects"
          listeners={{ focus: () => onTabFocus('subjects') }}
          options={{ title: 'Syllabus' }}
        />
        <Tabs.Screen
          name="notes"
          listeners={{ focus: () => onTabFocus('notes') }}
          options={{ title: 'Notes' }}
        />
        <Tabs.Screen name="drills" options={{ href: null }} />
      </Tabs>

      {/* Single root host for Personal Edition sheets (+ Typing Lab tucked inside His Settings) */}
      <SettingsSheet visible={settingsVisible} onClose={closeSettings} />
      <EditScheduleSheet visible={editScheduleVisible} onClose={closeEditSchedule} />
      <BatchPlannerSheet visible={batchPlannerVisible} onClose={closeBatchPlanner} />
      <ClassTestSheet visible={classTestVisible} onClose={closeClassTest} />
      <SimpleTopicEditorSheet />
      <TypingLabModal visible={typingLogVisible} onClose={closeTypingLog} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabBarRoot: {
    flexDirection: 'row',
    borderTopWidth: GRID.ruleThick,
    paddingTop: 8,
    position: 'relative',
  },
  glideBar: {
    position: 'absolute',
    top: -1.5,
    left: 0,
    height: 3.5,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
