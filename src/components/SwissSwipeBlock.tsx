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
  MoreHorizontal,
  Play,
} from 'lucide-react-native';
import { computeProportionalBlockHeight } from '../core/dayScale';
import { resolveCutInkColors } from '../core/inkContrast';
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
  scaleHeight = false,
  liveFillProgress = 0,
  isUpcoming = false,
  onToggleSubtopic,
  onPressBlock,
  onStartFocus,
  onToggleDone,
  onPushTomorrow,
  onMoveToToday,
}: {
  block: DbStudyBlockRow;
  variant?: 'next' | 'queue' | 'done';
  subtopics?: string[];
  subtopicsDone?: string[];
  scaleHeight?: boolean;
  liveFillProgress?: number;
  isUpcoming?: boolean;
  onToggleSubtopic?: (sub: string) => void;
  onPressBlock: () => void;
  onStartFocus: (numeralRect?: MeasuredRect) => void;
  onToggleDone: (rowRect?: MeasuredRect) => void;
  onPushTomorrow: () => void;
  onMoveToToday?: () => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);
  const swipeCutWidth = useSharedValue(0);
  const swipeCutThickness = useSharedValue(4);
  const crossedThreshold = useSharedValue(false);
  const [expanded, setExpanded] = useState(false);
  const [cutKey, setCutKey] = useState(0);

  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const numeralRef = useRef<ComponentRef<typeof View>>(null);

  const isNext = variant === 'next';
  const isDone = variant === 'done' || block.status === 'DONE';
  const isRevision = block.block_kind === 'REVISION';
  const showChecklist = !isRevision && subtopics.length > 1;
  const doneSet = useMemo(() => new Set(subtopicsDone), [subtopicsDone]);
  const doneSubCount = subtopics.filter((s) => doneSet.has(s)).length;

  const cleanTitle = block.title.replace(/\s*\+\s*typing\s*$/i, '');
  const surfaceKind = isNext ? 'cobalt' : t.isDark ? 'dark' : 'light';
  const cutColors = resolveCutInkColors(surfaceKind);
  const clampedFill = Math.max(0, Math.min(1, liveFillProgress));
  const scaledMinHeight =
    scaleHeight && !isDone ? computeProportionalBlockHeight(block.mins) : undefined;

  const a11yRowLabel = `${isNext ? 'Next up. ' : isDone ? 'Completed. ' : ''}${block.subject}, ${block.mins} minutes. ${cleanTitle}${showChecklist ? `. ${doneSubCount} of ${subtopics.length} subtopics done` : ''}`;

  const fireThresholdHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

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

  const handleA11yAction = (event: { nativeEvent: { actionName: string } }) => {
    if (event.nativeEvent.actionName === 'complete') measureAndToggleDone();
    else if (event.nativeEvent.actionName === 'pushTomorrow') firePush();
    else if (event.nativeEvent.actionName === 'edit') onPressBlock();
  };

  const pan = Gesture.Pan()
    .enabled(!isUpcoming)
    .activeOffsetX([-18, 18])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      const tx = Math.max(-108, Math.min(260, e.translationX));
      if (tx >= 0) {
        // Right swipe draws a velocity-weighted ink cut under the finger
        translateX.value = reduced ? 0 : tx * 0.25;
        swipeCutWidth.value = tx * 1.4;
        const speed = Math.min(1, Math.abs(e.velocityX) / 1400);
        swipeCutThickness.value = 4 + speed * 6;
        if (tx >= SWIPE_THRESHOLD && !crossedThreshold.value) {
          crossedThreshold.value = true;
          runOnJS(fireThresholdHaptic)();
        } else if (tx < SWIPE_THRESHOLD && crossedThreshold.value) {
          crossedThreshold.value = false;
        }
      } else {
        // Left swipe pushes to tomorrow
        translateX.value = tx;
        swipeCutWidth.value = 0;
        crossedThreshold.value = false;
      }
    })
    .onEnd((e) => {
      const passedRight = e.translationX >= SWIPE_THRESHOLD;
      const passedLeft = e.translationX <= -SWIPE_THRESHOLD;
      crossedThreshold.value = false;

      if (passedRight) {
        swipeCutWidth.value = reduced ? 0 : withTiming(420, { duration: MOTION.twosMs });
        runOnJS(measureAndToggleDone)();
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      } else if (passedLeft) {
        swipeCutWidth.value = 0;
        runOnJS(firePush)();
        translateX.value = reduced
          ? 0
          : withSequence(
              withTiming(-10, { duration: 60 }),
              withTiming(0, { duration: MOTION.twosMs }),
            );
      } else {
        swipeCutWidth.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 260 });
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      }
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const fingerCutStyle = useAnimatedStyle(() => ({
    width: swipeCutWidth.value,
    height: swipeCutThickness.value,
    opacity: swipeCutWidth.value > 2 ? 1 : 0,
  }));

  const a11yActions = [
    { name: 'complete', label: isDone ? 'Mark not done' : 'Mark done' },
    { name: 'pushTomorrow', label: 'Move to tomorrow' },
    { name: 'edit', label: 'Edit task' },
  ];

  // --- ONLY ONE SOLID COBALT BLOCK ON TODAY: `NEXT` ---
  if (isNext) {
    return (
      <GestureDetector gesture={pan}>
        <Animated.View
          ref={rowRef}
          collapsable={false}
          accessible={false}
          accessibilityLabel={a11yRowLabel}
          accessibilityActions={a11yActions}
          onAccessibilityAction={handleA11yAction}
          style={[styles.nextOuter, { backgroundColor: t.actionFill }, animStyle]}
        >
          <LocalInkSlash triggerKey={cutKey} surface="cobalt" />
          {/* Live running ink fill on NEXT */}
          {clampedFill > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.liveInkFill,
                {
                  width: `${clampedFill * 100}%`,
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  borderRightColor: 'rgba(255,255,255,0.72)',
                },
              ]}
            />
          ) : null}
          {/* Hand-drawn velocity-tracked finger stroke */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fingerCut,
              { backgroundColor: cutColors.slash },
              fingerCutStyle,
            ]}
          />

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
                  NEXT · {block.track_kind === 'SIDE' ? 'SIDE · ' : ''}
                  {isRevision ? 'REVIEW · ' : ''}
                  {block.subject}
                </Text>
                {showChecklist ? (
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => undefined);
                      setExpanded((v) => !v);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${doneSubCount} of ${subtopics.length} subtopics. Tap to ${expanded ? 'collapse' : 'expand'}`}
                    style={({ pressed }) => [
                      styles.nextChip,
                      pressed ? { backgroundColor: 'rgba(255,255,255,0.16)' } : null,
                    ]}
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

          {expanded && showChecklist ? (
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
            {isUpcoming ? (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                  onMoveToToday?.();
                }}
                accessibilityRole="button"
                accessibilityLabel={`Study ${cleanTitle} today instead`}
                style={({ pressed }) => [
                  styles.startBtn,
                  { backgroundColor: t.onFill, opacity: pressed ? 0.86 : 1 },
                ]}
              >
                <Text style={[styles.startBtnText, { color: t.actionFill }]}>
                  STUDY TODAY INSTEAD
                </Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  onPress={measureAndStart}
                  accessibilityRole="button"
                  accessibilityLabel={`Start timer for ${cleanTitle}`}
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
                  accessibilityLabel={isRevision ? `Mark ${cleanTitle} reviewed` : `Mark ${cleanTitle} done`}
                  style={({ pressed }) => [
                    styles.nextDoneBtn,
                    isRevision ? { width: 'auto', paddingHorizontal: 14, flexDirection: 'row', gap: 6 } : null,
                    {
                      borderColor: t.onFill,
                      backgroundColor: pressed ? 'rgba(255,255,255,0.16)' : 'transparent',
                    },
                  ]}
                >
                  <Check size={20} strokeWidth={2.6} color={t.onFill} />
                  {isRevision ? (
                    <Text style={[TYPE.label, { color: t.onFill, fontSize: 11.5 }]}>
                      Mark reviewed
                    </Text>
                  ) : null}
                </Pressable>

                <Pressable
                  onPress={onPressBlock}
                  accessibilityRole="button"
                  accessibilityLabel={`Finished part, move, or edit ${cleanTitle}`}
                  style={({ pressed }) => [
                    styles.nextDoneBtn,
                    {
                      borderColor: 'rgba(255,255,255,0.65)',
                      backgroundColor: pressed ? 'rgba(255,255,255,0.16)' : 'transparent',
                    },
                  ]}
                >
                  <MoreHorizontal size={20} strokeWidth={2.4} color={t.onFill} />
                </Pressable>
              </>
            )}
          </View>

          {/* Visible secondary actions on NEXT: Tomorrow & Edit (>= 48dp targets) */}
          <View style={styles.nextSecondaryRow}>
            <Pressable
              onPress={firePush}
              accessibilityRole="button"
              accessibilityLabel={`Move ${cleanTitle} to tomorrow`}
              style={({ pressed }) => [
                styles.nextSecondaryBtn,
                pressed ? { backgroundColor: 'rgba(255,255,255,0.14)' } : null,
              ]}
            >
              <Text style={[TYPE.label, { color: 'rgba(255,255,255,0.9)' }]}>TOMORROW</Text>
              <ArrowRight size={14} strokeWidth={2} color="rgba(255,255,255,0.9)" />
            </Pressable>
            <Pressable
              onPress={onPressBlock}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${cleanTitle}`}
              style={({ pressed }) => [
                styles.nextSecondaryBtn,
                pressed ? { backgroundColor: 'rgba(255,255,255,0.14)' } : null,
              ]}
            >
              <Edit3 size={14} strokeWidth={2} color="rgba(255,255,255,0.9)" />
              <Text style={[TYPE.label, { color: 'rgba(255,255,255,0.9)' }]}>EDIT</Text>
            </Pressable>
          </View>
        </Animated.View>
      </GestureDetector>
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
        <View style={[styles.vertRule, { backgroundColor: t.railAccent }]} />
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
          <View style={[styles.tickBox, { borderColor: t.railAccent, backgroundColor: t.railAccent }]}>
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
        <Animated.View
          style={[
            styles.surface,
            { backgroundColor: t.bg },
            scaledMinHeight ? { minHeight: scaledMinHeight } : null,
            animStyle,
          ]}
          accessibilityLabel={a11yRowLabel}
          accessibilityActions={a11yActions}
          onAccessibilityAction={handleA11yAction}
        >
          <LocalInkSlash triggerKey={cutKey} surface={t.isDark ? 'dark' : 'light'} />
          {/* Live running ink fill on queued row */}
          {clampedFill > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.liveInkFill,
                {
                  width: `${clampedFill * 100}%`,
                  backgroundColor: t.isDark
                    ? 'rgba(111,135,251,0.18)'
                    : 'rgba(43,63,203,0.10)',
                  borderRightColor: t.railAccent,
                },
              ]}
            />
          ) : null}
          {/* Hand-drawn velocity-tracked finger stroke */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fingerCut,
              { backgroundColor: cutColors.slash },
              fingerCutStyle,
            ]}
          />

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
                accessibilityLabel={`${a11yRowLabel}. Tap to ${expanded ? 'collapse' : 'expand'}`}
                style={styles.textCol}
              >
                <View style={styles.metaRow}>
                  <Text
                    style={[
                      TYPE.label,
                      {
                        color: isRevision || block.track_kind === 'SIDE' ? t.nowText : t.inkMuted,
                        flexShrink: 1,
                      },
                    ]}
                  >
                    {block.track_kind === 'SIDE' ? 'SIDE · ' : ''}
                    {isRevision ? 'REVIEW · ' : ''}
                    {block.subject}
                    {block.pushed_from_day && !isRevision ? ` · D${block.pushed_from_day}` : ''}
                  </Text>
                  {showChecklist ? (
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

              {isUpcoming ? (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    onMoveToToday?.();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Study ${cleanTitle} today instead`}
                  style={({ pressed }) => [
                    styles.inlineAction,
                    {
                      borderWidth: GRID.ruleThick,
                      borderColor: t.actionFill,
                      backgroundColor: pressed ? t.plane : 'transparent',
                    },
                  ]}
                >
                  <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                    STUDY TODAY
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={measureAndToggleDone}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: false }}
                  accessibilityLabel={`Mark ${block.subject} ${cleanTitle} complete`}
                  style={({ pressed }) => [
                    styles.tickHit,
                    pressed ? { backgroundColor: t.plane } : null,
                  ]}
                >
                  <View style={[styles.tickBox, { borderColor: t.controlOutline }]} />
                </Pressable>
              )}
            </View>

            {expanded ? (
              <View style={[styles.expandedArea, { borderTopColor: t.hairline }]}>
                {showChecklist ? (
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
                          style={({ pressed }) => [
                            styles.subRow,
                            pressed ? { backgroundColor: t.plane } : null,
                          ]}
                        >
                          <View
                            style={[
                              styles.subCheck,
                              {
                                borderColor: checked ? t.railAccent : t.controlOutline,
                                backgroundColor: checked ? t.railAccent : 'transparent',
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
                  {isRevision ? (
                    <Pressable
                      onPress={measureAndToggleDone}
                      style={({ pressed }) => [
                        styles.inlineAction,
                        pressed ? { backgroundColor: t.plane } : null,
                      ]}
                    >
                      <Check size={14} strokeWidth={2.4} color={t.actionText} />
                      <Text style={[TYPE.label, { color: t.actionText }]}>MARK REVIEWED</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={measureAndStart}
                    style={({ pressed }) => [
                      styles.inlineAction,
                      pressed ? { backgroundColor: t.plane } : null,
                    ]}
                  >
                    <Play size={14} strokeWidth={2.2} color={t.actionText} />
                    <Text style={[TYPE.label, { color: t.actionText }]}>START</Text>
                  </Pressable>
                  <Pressable
                    onPress={firePush}
                    style={({ pressed }) => [
                      styles.inlineAction,
                      pressed ? { backgroundColor: t.plane } : null,
                    ]}
                  >
                    <Text style={[TYPE.label, { color: t.inkMuted }]}>TOMORROW</Text>
                    <ArrowRight size={14} strokeWidth={2} color={t.inkMuted} />
                  </Pressable>
                  <Pressable
                    onPress={onPressBlock}
                    style={({ pressed }) => [
                      styles.inlineAction,
                      pressed ? { backgroundColor: t.plane } : null,
                    ]}
                  >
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
    paddingBottom: 6,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  fingerCut: {
    position: 'absolute',
    left: 0,
    top: '50%',
    transform: [{ rotate: '-2.2deg' }],
    zIndex: 4,
  },
  liveInkFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 2.5,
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
    paddingHorizontal: 8,
    minHeight: 32,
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
  nextSecondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  nextSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: GRID.touchMin,
    paddingHorizontal: 8,
    borderRadius: RADIUS.control,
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
    overflow: 'hidden',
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
    borderRadius: RADIUS.control,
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
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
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
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingTop: 2,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: GRID.touchMin,
    paddingHorizontal: 8,
    borderRadius: RADIUS.control,
  },
});
