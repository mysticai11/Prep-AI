import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  GraduationCap,
  Pause,
  Play,
  Zap,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { ExamSheetModal } from '../../components/engines/ExamSheetModal';
import { TypingLabModal } from '../../components/engines/TypingLabModal';
import { ProfileCockpitModal } from '../../components/profile/ProfileCockpitModal';
import { MicroTargetSearchModal } from '../../components/syllabus/MicroTargetSearchModal';
import { SyllabusImportModal } from '../../components/syllabus/SyllabusImportModal';
import { LegacyPointsPromptModal } from '../../components/syllabus/LegacyPointsPromptModal';
import { OverstatedProgressReviewSheet } from '../../components/syllabus/OverstatedProgressReviewSheet';
import { NursingFreshPlanOfferSheet } from '../../components/nursing/NursingFreshPlanOfferSheet';
import { useModalHostStore } from '../../stores/useModalHostStore';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../../core/onboarding/onboardingGuard';
import { computeDisplaySec, formatTimerMmSs } from '../../core/timerEngine';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, TYPE } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'drills'] as const;

type KuonTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

function RunningTimerBar({ onOpen, bottomOffset }: { onOpen: () => void; bottomOffset: number }) {
  const t = useTokens();
  const banner = useExamStore((s) => s.activeTimerBanner);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!banner || !banner.running) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [banner]);

  if (!banner) return null;
  const formatted = formatTimerMmSs(computeDisplaySec(banner, nowMs));

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Resume timer for ${banner.title}, ${formatted}`}
      style={[
        styles.timerBar,
        {
          bottom: bottomOffset,
          backgroundColor: banner.running ? t.actionFill : t.plane,
          borderTopColor: t.fg,
        },
      ]}
    >
      {banner.running ? (
        <Play size={14} strokeWidth={2.4} color={t.onFill} fill={t.onFill} />
      ) : (
        <Pause size={14} strokeWidth={2.4} color={t.nowText} />
      )}
      <Text
        numberOfLines={1}
        style={[
          TYPE.label,
          { color: banner.running ? t.onFill : t.fg, flex: 1 },
        ]}
      >
        {banner.title}
      </Text>
      <Text
        style={[
          TYPE.numeral,
          {
            fontSize: 22,
            lineHeight: 24,
            color: banner.running ? t.onFill : t.nowText,
          },
        ]}
        allowFontScaling={false}
      >
        {formatted}
      </Text>
    </Pressable>
  );
}

/**
 * Custom Swiss + Editorial Manga tab bar with a spring-gliding 3dp Cobalt ink indicator.
 */
function KuonGlidingTabBar({
  state,
  tab4Label,
  isNursing,
}: KuonTabBarProps & { tab4Label: string; isNursing: boolean }) {
  const { router: navRouter } = require('expo-router') as typeof import('expo-router');
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);

  const visibleRoutes = state.routes.filter((r) =>
    (TAB_ORDER as readonly string[]).includes(r.name),
  );
  const activeRouteName = state.routes[state.index]?.name ?? 'index';
  const activeIdx = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.name === activeRouteName),
  );

  const tabWidth = width / Math.max(1, visibleRoutes.length);
  const barX = useSharedValue(activeIdx * tabWidth);

  useEffect(() => {
    const target = activeIdx * tabWidth;
    if (reduced) {
      barX.value = target;
    } else {
      barX.value = withSpring(target, { damping: 20, stiffness: 260, mass: 0.7 });
    }
  }, [activeIdx, tabWidth, reduced, barX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: barX.value }],
    width: tabWidth,
  }));

  return (
    <View
      style={[
        styles.tabBarRoot,
        {
          backgroundColor: t.bg,
          borderTopColor: t.fg,
          paddingBottom: Math.max(8, insets.bottom),
          minHeight: 62 + insets.bottom,
        },
      ]}
    >
      {/* Gliding solid Cobalt ink bar */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glideBar,
          { backgroundColor: t.railAccent },
          indicatorStyle,
        ]}
      />
      {visibleRoutes.map((route) => {
        const focused = route.name === activeRouteName;
        const color = focused ? t.actionText : t.inkMuted;
        const label =
          route.name === 'index'
            ? 'Today'
            : route.name === 'plan'
              ? 'Plan'
              : route.name === 'subjects'
                ? 'Syllabus'
                : tab4Label;

        const renderIcon = () => {
          if (route.name === 'index') return <CheckSquare size={19} strokeWidth={focused ? 2.3 : 1.9} color={color} />;
          if (route.name === 'plan') return <CalendarRange size={19} strokeWidth={focused ? 2.3 : 1.9} color={color} />;
          if (route.name === 'subjects') return <BookOpen size={19} strokeWidth={focused ? 2.3 : 1.9} color={color} />;
          if (isNursing) return <GraduationCap size={20} strokeWidth={focused ? 2.3 : 1.9} color={color} />;
          return <Zap size={19} strokeWidth={focused ? 2.3 : 1.9} color={color} />;
        };

        const onPress = () => {
          if (!focused) {
            const path =
              route.name === 'index'
                ? '/'
                : route.name === 'plan'
                  ? '/plan'
                  : route.name === 'subjects'
                    ? '/subjects'
                    : '/drills';
            navRouter.navigate(path);
          }
        };

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            style={styles.tabItem}
          >
            {renderIcon()}
            <Text style={[styles.tabLabel, { color, textAlign: 'center' }]} numberOfLines={2}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const trigger = useSakugaStore((s) => s.trigger);
  const banner = useExamStore((s) => s.activeTimerBanner);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const prevIdx = useRef(0);
  const focusVisible = useModalHostStore((s) => s.focusVisible);
  const focusParams = useModalHostStore((s) => s.focusParams);
  const openFocus = useModalHostStore((s) => s.openFocus);
  const closeFocus = useModalHostStore((s) => s.closeFocus);
  const addStudyVisible = useModalHostStore((s) => s.addStudyVisible);
  const addStudyParams = useModalHostStore((s) => s.addStudyParams);
  const closeAddStudy = useModalHostStore((s) => s.closeAddStudy);
  const examSheetVisible = useModalHostStore((s) => s.examSheetVisible);
  const closeExamSheet = useModalHostStore((s) => s.closeExamSheet);
  const profileVisible = useModalHostStore((s) => s.profileVisible);
  const closeProfile = useModalHostStore((s) => s.closeProfile);
  const importVisible = useModalHostStore((s) => s.importVisible);
  const closeImport = useModalHostStore((s) => s.closeImport);
  const typingLogVisible = useModalHostStore((s) => s.typingLogVisible);
  const closeTypingLog = useModalHostStore((s) => s.closeTypingLog);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const profile = useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );
  const isNursing = isNursingWorkspaceProfile(profile);
  const tab4Label = isNursing
    ? 'Nursing'
    : profile.enableSpeedDrills
      ? 'Drills'
      : 'Practice';

  const onTabFocus = (name: (typeof TAB_ORDER)[number]) => {
    const nextIdx = TAB_ORDER.indexOf(name);
    if (nextIdx !== -1 && nextIdx !== prevIdx.current) {
      const dir: 1 | -1 = nextIdx > prevIdx.current ? 1 : -1;
      prevIdx.current = nextIdx;
      Haptics.selectionAsync().catch(() => undefined);
      trigger({ kind: 'TAB_WIPE', nonce: Date.now(), direction: dir });
    }
  };

  const resumedBlock = banner?.blockId
    ? studyBlocks.find((b) => b.id === banner.blockId) ?? null
    : null;

  return (
    <View style={styles.root}>
      <View style={styles.root}>
        <Tabs
          tabBar={(props) => (
            <KuonGlidingTabBar
              {...props}
              tab4Label={tab4Label}
              isNursing={isNursing}
            />
          )}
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
            name="drills"
            listeners={{ focus: () => onTabFocus('drills') }}
            options={{ title: tab4Label }}
          />
        </Tabs>
      </View>

      <RunningTimerBar
        bottomOffset={62 + insets.bottom}
        onOpen={() => openFocus({ block: resumedBlock })}
      />

      <FocusEngineModal
        visible={focusVisible}
        block={focusParams.block}
        onFinishedBlock={focusParams.onFinishedBlock}
        onClose={closeFocus}
      />
      <MicroTargetSearchModal
        visible={addStudyVisible}
        initialSubject={addStudyParams.initialSubject ?? null}
        initialTopicId={addStudyParams.initialTopicId ?? null}
        initialTargetDateIso={addStudyParams.initialTargetDateIso ?? null}
        initialPickedPoints={addStudyParams.initialPickedPoints ?? null}
        initialStep={addStudyParams.initialStep ?? null}
        initialPlanName={addStudyParams.initialPlanName ?? null}
        initialAsClassTest={addStudyParams.initialAsClassTest ?? false}
        onWriteOwn={addStudyParams.onWriteOwn}
        onClose={closeAddStudy}
      />
      <ExamSheetModal visible={examSheetVisible} onClose={closeExamSheet} />
      <ProfileCockpitModal visible={profileVisible} onClose={closeProfile} />
      <SyllabusImportModal visible={importVisible} onClose={closeImport} />
      <TypingLabModal visible={typingLogVisible} onClose={closeTypingLog} />

      <LegacyPointsPromptModal />
      <OverstatedProgressReviewSheet />
      <NursingFreshPlanOfferSheet />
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
  timerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 10,
    borderTopWidth: GRID.ruleThick,
  },
});
