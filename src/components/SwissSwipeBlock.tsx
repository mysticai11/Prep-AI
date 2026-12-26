import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Play,
} from 'lucide-react-native';
import { LocalInkSlash } from './LocalInkSlash';
import type { DbStudyBlockRow } from '../db/repository';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, MOTION, RADIUS, TYPE } from '../theme/tokens';

const SWIPE_THRESHOLD = 72;

export interface MeasuredRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function SwissSwipeBlock({
  block,
  variant = 'queue',
  subtopics = [],
  subtopicsDone = [],
  onToggleSubtopic,
  onPressBlock,
  onStartFocus,
  onToggleDone,
  onPushTomorrow,
}: {
  block: DbStudyBlockRow;
  variant?: 'next' | 'queue' | 'done';
  subtopics?: string[];
  subtopicsDone?: string[];
  onToggleSubtopic?: (sub: string) => void;
  onPressBlock: () => void;
  onStartFocus: (numeralRect?: MeasuredRect) => void;
  onToggleDone: (rowRect?: MeasuredRect) => void;
  onPushTomorrow: () => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);
  const [expanded, setExpanded] = useState(false);
  const [cutKey, setCutKey] = useState(0);

  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const numeralRef = useRef<ComponentRef<typeof View>>(null);

  const isNext = variant === 'next';
  const isDone = variant === 'done' || block.status === 'DONE';
  const isRevision = block.block_kind === 'REVISION';
  const doneSet = useMemo(() => new Set(subtopicsDone), [subtopicsDone]);
  const doneSubCount = subtopics.filter((s) => doneSet.has(s)).length;

  const measureAndToggleDone = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    if (!isDone) {
      setCutKey(Date.now());
    }
    const node = rowRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        onToggleDone({ x, y, width, height });
      });
    } else {
      onToggleDone();
    }
  };

  const measureAndStart = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const node = numeralRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        onStartFocus({ x, y, width, height });
      });
    } else {
      onStartFocus();
    }
  };

  const firePush = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPushTomorrow();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      translateX.value = Math.max(-108, Math.min(108, e.translationX));
    })
    .onEnd((e) => {
      if (e.translationX >= SWIPE_THRESHOLD) {
        runOnJS(measureAndToggleDone)();
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      } else if (e.translationX <= -SWIPE_THRESHOLD) {
        runOnJS(firePush)();
        translateX.value = reduced
          ? 0
          : withSequence(
              withTiming(-10, { duration: 60 }),
              withTiming(0, { duration: MOTION.twosMs }),
            );
      } else {
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      }
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const cleanTitle = block.title.replace(/\s*\+\s*typing\s*$/i, '');

  // --- ONLY ONE SOLID COBALT BLOCK ON TODAY: `NEXT` ---
  if (isNext) {
    return (
      <View
        ref={rowRef}
        collapsable={false}
        style={[styles.nextOuter, { backgroundColor: t.actionFill }]}
      >
        <LocalInkSlash triggerKey={cutKey} surface="cobalt" />
        <View style={styles.nextTopRow}>
          <View ref={numeralRef} collapsable={false} style={styles.timeCol}>
            <Text style={[TYPE.numeral, { color: t.onFill }]} allowFontScaling={false}>
              {block.mins}
            </Text>
            <Text
              style={[TYPE.label, { color: 'rgba(255,255,255,0.78)', fontSize: 10, lineHeight: 12 }]}
              allowFontScaling={false}
            >
              MIN
            </Text>
          </View>

          <View style={[styles.vertRule, { backgroundColor: 'rgba(255,255,255,0.32)' }]} />

          <View style={styles.nextContent}>
            <View style={styles.metaRow}>
              <Text style={[TYPE.label, { color: 'rgba(255,255,255,0.88)', flexShrink: 1 }]}>
                NEXT · {isRevision ? 'REVIEW · ' : ''}
                {block.subject}
              </Text>
              {subtopics.length > 0 ? (
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setExpanded((v) => !v);
                  }}
                  hitSlop={8}
                  style={styles.nextChip}
                >
                  <Text style={[TYPE.label, { color: t.onFill, fontSize: 11, lineHeight: 14 }]}>
                    {doneSubCount}/{subtopics.length}
                  </Text>
                  {expanded ? (
                    <ChevronUp size={13} strokeWidth={2.2} color={t.onFill} />
                  ) : (
                    <ChevronDown size={13} strokeWidth={2.2} color={t.onFill} />
                  )}
                </Pressable>
              ) : null}
            </View>

            <Pressable onPress={onPressBlock} accessibilityRole="button">
              <Text style={[TYPE.title, { color: t.onFill, marginTop: 6 }]}>
                {cleanTitle}
              </Text>
            </Pressable>
          </View>
        </View>

        {expanded && subtopics.length > 0 ? (
          <View style={[styles.nextSubList, { borderTopColor: 'rgba(255,255,255,0.24)' }]}>
            {subtopics.map((st) => {
              const checked = doneSet.has(st);
              return (
                <Pressable
                  key={st}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    onToggleSubtopic?.(st);
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={styles.subRow}
                >
                  <View
                    style={[
                      styles.subCheck,
                      {
                        borderColor: t.onFill,
                        backgroundColor: checked ? t.onFill : 'transparent',
                      },
                    ]}
                  >
                    {checked ? <Check size={12} strokeWidth={2.8} color={t.actionFill} /> : null}
                  </View>
                  <Text
                    style={[
                      styles.subText,
                      {
                        color: checked ? 'rgba(255,255,255,0.68)' : t.onFill,
                        textDecorationLine: checked ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {st}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={styles.nextActions}>
          <Pressable
            onPress={measureAndStart}
            accessibilityRole="button"
            accessibilityLabel={`Start ${cleanTitle}`}
            style={({ pressed }) => [
              styles.startBtn,
              { backgroundColor: t.onFill, opacity: pressed ? 0.86 : 1 },
            ]}
          >
            <Play size={16} strokeWidth={2.4} color={t.actionFill} fill={t.actionFill} />
            <Text style={[styles.startBtnText, { color: t.actionFill }]}>START</Text>
          </Pressable>

          <Pressable
            onPress={measureAndToggleDone}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: false }}
            accessibilityLabel={`Mark ${cleanTitle} done`}
            style={({ pressed }) => [
              styles.nextDoneBtn,
              { borderColor: t.onFill, opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <Check size={22} strokeWidth={2.6} color={t.onFill} />
          </Pressable>
        </View>
      </View>
    );
  }

  // --- COMPACT DONE ROW ---
  if (isDone) {
    return (
      <View
        ref={rowRef}
        collapsable={false}
        style={[
          styles.doneRow,
          { backgroundColor: t.bg, borderBottomColor: t.hairline },
        ]}
      >
        <View style={styles.timeCol}>
          <Text
            style={[TYPE.numeral, { color: t.inkMuted, fontSize: 24, lineHeight: 26 }]}
            allowFontScaling={false}
          >
            {block.mins}
          </Text>
        </View>
        <View style={[styles.vertRule, { backgroundColor: t.actionFill }]} />
        <Pressable onPress={onPressBlock} style={styles.doneBody}>
          <Text style={[TYPE.label, { color: t.actionText, fontSize: 10.5, lineHeight: 13 }]}>
            {block.subject}
          </Text>
          <Text
            style={[
              TYPE.bodyMuted,
              { color: t.inkMuted, textDecorationLine: 'line-through', marginTop: 2 },
            ]}
          >
            {cleanTitle}
          </Text>
        </Pressable>
        <Pressable
          onPress={measureAndToggleDone}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: true }}
          accessibilityLabel={`Undo done for ${cleanTitle}`}
          style={styles.tickHit}
        >
          <View style={[styles.tickBox, { borderColor: t.actionFill, backgroundColor: t.actionFill }]}>
            <Check size={16} strokeWidth={2.6} color={t.onFill} />
          </View>
        </Pressable>
      </View>
    );
  }

  // --- FLAT QUEUED ROW ---
  return (
    <View
      ref={rowRef}
      collapsable={false}
      style={[
        styles.outer,
        { borderBottomColor: t.hairline, backgroundColor: t.plane },
      ]}
    >
      <View style={styles.underlay} pointerEvents="none">
        <Text style={[TYPE.label, { color: t.actionText }]}>DONE</Text>
        <Text style={[TYPE.label, { color: t.nowText }]}>TOMORROW</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.surface, { backgroundColor: t.bg }, animStyle]}>
          <LocalInkSlash triggerKey={cutKey} surface={t.isDark ? 'dark' : 'light'} />
          <View ref={numeralRef} collapsable={false} style={styles.timeCol}>
            <Text style={[TYPE.numeral, { color: t.fg }]} allowFontScaling={false}>
              {block.mins}
            </Text>
            <Text
              style={[TYPE.label, { color: t.inkMuted, fontSize: 10, lineHeight: 12 }]}
              allowFontScaling={false}
            >
              MIN
            </Text>
          </View>

          <View style={[styles.vertRule, { backgroundColor: t.hairline }]} />

          <View style={styles.queueBody}>
            <View style={styles.mainRow}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setExpanded((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${cleanTitle}. Tap to ${expanded ? 'collapse' : 'expand'}`}
                style={styles.textCol}
              >
                <View style={styles.metaRow}>
                  <Text style={[TYPE.label, { color: isRevision ? t.nowText : t.inkMuted, flexShrink: 1 }]}>
                    {isRevision ? 'REVIEW · ' : ''}
                    {block.subject}
                    {block.pushed_from_day && !isRevision ? ` · D${block.pushed_from_day}` : ''}
                  </Text>
                  {subtopics.length > 0 ? (
                    <View style={styles.chipInline}>
                      <Text style={[TYPE.label, { color: t.actionText, fontSize: 11, lineHeight: 14 }]}>
                        {doneSubCount}/{subtopics.length}
                      </Text>
                      {expanded ? (
                        <ChevronUp size={13} strokeWidth={2.2} color={t.actionText} />
                      ) : (
                        <ChevronDown size={13} strokeWidth={2.2} color={t.actionText} />
                      )}
                    </View>
                  ) : null}
                </View>

                <Text style={[TYPE.body, { color: t.fg, marginTop: 3 }]}>
                  {cleanTitle}
                </Text>
              </Pressable>

              <Pressable
                onPress={measureAndToggleDone}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: false }}
                accessibilityLabel={`Mark ${cleanTitle} complete`}
                style={styles.tickHit}
              >
                <View style={[styles.tickBox, { borderColor: t.controlOutline }]} />
              </Pressable>
            </View>

            {expanded ? (
              <View style={[styles.expandedArea, { borderTopColor: t.hairline }]}>
                {subtopics.length > 0 ? (
                  <View style={styles.subList}>
                    {subtopics.map((st) => {
                      const checked = doneSet.has(st);
                      return (
                        <Pressable
                          key={st}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => undefined);
                            onToggleSubtopic?.(st);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          style={styles.subRow}
                        >
                          <View
                            style={[
                              styles.subCheck,
                              {
                                borderColor: checked ? t.actionFill : t.controlOutline,
                                backgroundColor: checked ? t.actionFill : 'transparent',
                              },
                            ]}
                          >
                            {checked ? <Check size={12} strokeWidth={2.6} color={t.onFill} /> : null}
                          </View>
                          <Text
                            style={[
                              styles.subText,
                              {
                                color: checked ? t.inkMuted : t.fg,
                                textDecorationLine: checked ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                <View style={styles.expandedActions}>
                  <Pressable onPress={measureAndStart} hitSlop={8} style={styles.inlineAction}>
                    <Play size={14} strokeWidth={2.2} color={t.actionText} />
                    <Text style={[TYPE.label, { color: t.actionText }]}>START</Text>
                  </Pressable>
                  <Pressable onPress={firePush} hitSlop={8} style={styles.inlineAction}>
                    <Text style={[TYPE.label, { color: t.inkMuted }]}>TOMORROW</Text>
                    <ArrowRight size={14} strokeWidth={2} color={t.inkMuted} />
                  </Pressable>
                  <Pressable onPress={onPressBlock} hitSlop={8} style={styles.inlineAction}>
                    <Edit3 size={14} strokeWidth={2} color={t.fg} />
                    <Text style={[TYPE.label, { color: t.fg }]}>EDIT</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  nextOuter: {
    marginHorizontal: 0,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 16,
    paddingBottom: 14,
    borderRadius: RADIUS.none,
  },
  nextTopRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  nextContent: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  nextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: RADIUS.control,
  },
  nextSubList: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: GRID.ruleHair,
    gap: 2,
  },
  nextActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  startBtn: {
    flex: 1,
    height: GRID.ctaHeight,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    letterSpacing: 1.2,
  },
  nextDoneBtn: {
    width: 52,
    height: GRID.ctaHeight,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outer: {
    borderBottomWidth: GRID.ruleHair,
    overflow: 'hidden',
  },
  underlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  surface: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 14,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 11,
    borderBottomWidth: GRID.ruleHair,
  },
  doneBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  timeCol: {
    width: GRID.timeColWidth,
    paddingRight: 10,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  vertRule: {
    width: GRID.ruleThick,
    marginRight: 12,
  },
  queueBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chipInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  tickHit: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickBox: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedArea: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: GRID.ruleHair,
    gap: 10,
  },
  subList: {
    gap: 2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  subText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  expandedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingTop: 2,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
  },
});
