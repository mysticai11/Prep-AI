import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { BookOpen, CalendarRange, CheckSquare, Pause, Play, Zap } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FocusEngineModal } from '../../components/engines/FocusEngineModal';
import { computeDisplaySec, formatTimerMmSs } from '../../core/timerEngine';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, TYPE } from '../../theme/tokens';

const TAB_ORDER = ['index', 'plan', 'subjects', 'drills'] as const;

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

export default function TabsLayout() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const trigger = useSakugaStore((s) => s.trigger);
  const banner = useExamStore((s) => s.activeTimerBanner);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const prevIdx = useRef(0);
  const [showResumeModal, setShowResumeModal] = useState(false);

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
      </View>

      <RunningTimerBar
        bottomOffset={62 + insets.bottom}
        onOpen={() => setShowResumeModal(true)}
      />

      <FocusEngineModal
        visible={showResumeModal}
        block={resumedBlock}
        onClose={() => setShowResumeModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  timerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
    height: 46,
    borderTopWidth: GRID.ruleThick,
  },
});
