import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Check, Moon, Pause, Play, RotateCcw, X } from 'lucide-react-native';
import {
  OutlineButton,
  PrimaryButton,
  SectionRule,
  Segmented,
} from '../primitives';
import {
  computeDisplaySec,
  computeElapsedSec,
  extendTimerSnapshot,
  formatTimerMmSs,
  pauseTimerSnapshot,
  startTimerSnapshot,
  type ActiveTimerSnapshot,
  type TimerMode,
} from '../../core/timerEngine';
import { getPref, setPref, type DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { ThemeProvider, useTokens } from '../../theme/ThemeProvider';
import { AMOLED_SWISS, FONTS, GRID, MOTION, RADIUS, TYPE } from '../../theme/tokens';

const PRESET_MINS = [15, 25, 45, 60] as const;
const ACTIVE_TIMER_KEY = 'active_timer_json';

const MODE_OPTIONS: ReadonlyArray<{ value: TimerMode; label: string }> = [
  { value: 'COUNTDOWN', label: 'TIMER' },
  { value: 'STOPWATCH', label: 'STOPWATCH' },
];

function KeepAwakeActive() {
  useKeepAwake();
  return null;
}

/**
 * Fixed-width digit clock so Android condensed numerals never jitter horizontally.
 */
function PinnedClock({ value, color }: { value: string; color: string }) {
  return (
    <View style={styles.clockDigitsRow} accessibilityLabel={value}>
      {value.split('').map((ch, i) => {
        const isColon = ch === ':';
        return (
          <View
            key={`${i}_${ch}`}
            style={{ width: isColon ? 26 : 52, alignItems: 'center' }}
          >
            <Text
              style={[TYPE.display, { color }]}
              allowFontScaling={false}
            >
              {ch}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function FocusEngineModal({
  visible,
  block,
  initialMode = 'COUNTDOWN',
  initialMinutesOverride = null,
  onClose,
}: {
  visible: boolean;
  block: DbStudyBlockRow | null;
  initialMode?: TimerMode;
  initialMinutesOverride?: number | null;
  onClose: () => void;
}) {
  const baseTokens = useTokens();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const logTelemetry = useExamStore((s) => s.logTelemetry);
  const setZenDimActive = useSakugaStore((s) => s.setZenDimActive);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const [zenDim, setZenDim] = useState(false);
  const [zenControlsDimmed, setZenControlsDimmed] = useState(false);
  const zenIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [snap, setSnap] = useState<ActiveTimerSnapshot>({
    running: false,
    mode: initialMode,
    targetSec: 25 * 60,
    accumulatedSec: 0,
    startedAtMs: null,
    blockId: null,
    title: 'Free Study Session',
  });
  const [nowMs, setNowMs] = useState(Date.now());
  const sessionStartRef = useRef<number>(Date.now());
  const firedDoneRef = useRef(false);

  const t = zenDim ? AMOLED_SWISS : baseTokens;

  const linkedTopic = useMemo(
    () =>
      block?.topic_id
        ? canonicalTopics.find((ct) => ct.id === block.topic_id) ?? null
        : null,
    [block?.topic_id, canonicalTopics],
  );

  const subtopics = useMemo<string[]>(() => {
    if (!linkedTopic?.subtopics_json) return [];
    try {
      const parsed = JSON.parse(linkedTopic.subtopics_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [linkedTopic?.subtopics_json]);

  const doneSubtopics = useMemo<string[]>(() => {
    if (!linkedTopic?.subtopics_done_json) return [];
    try {
      const parsed = JSON.parse(linkedTopic.subtopics_done_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [linkedTopic?.subtopics_done_json]);

  const persistSnap = useCallback((next: ActiveTimerSnapshot | null) => {
    try {
      setPref(ACTIVE_TIMER_KEY, next ? JSON.stringify(next) : '');
    } catch {
      // non-fatal
    }
  }, []);

  const wakeZenControls = useCallback(() => {
    setZenControlsDimmed(false);
    if (zenIdleTimerRef.current) clearTimeout(zenIdleTimerRef.current);
    zenIdleTimerRef.current = setTimeout(() => {
      setZenControlsDimmed(true);
    }, MOTION.zenIdleMs);
  }, []);

  useEffect(() => {
    if (!visible || !zenDim) {
      setZenControlsDimmed(false);
      if (zenIdleTimerRef.current) clearTimeout(zenIdleTimerRef.current);
      return;
    }
    wakeZenControls();
    return () => {
      if (zenIdleTimerRef.current) clearTimeout(zenIdleTimerRef.current);
    };
  }, [visible, zenDim, wakeZenControls]);

  useEffect(() => {
    if (!visible) {
      setZenDimActive(false);
      return;
    }
    firedDoneRef.current = false;
    setZenDim(false);
    const defaultMins = initialMinutesOverride ?? block?.mins ?? 25;
    const targetBlockId = block?.id ?? null;

    let restored: ActiveTimerSnapshot | null = null;
    try {
      const raw = getPref(ACTIVE_TIMER_KEY, '');
      if (raw) {
        const parsed = JSON.parse(raw) as ActiveTimerSnapshot;
        if (
          parsed &&
          parsed.blockId === targetBlockId &&
          (parsed.running || parsed.accumulatedSec > 0)
        ) {
          restored = parsed;
        }
      }
    } catch {
      restored = null;
    }

    const now = Date.now();
    sessionStartRef.current = now;
    setNowMs(now);
    const initial: ActiveTimerSnapshot = restored ?? {
      running: true,
      mode: initialMode,
      targetSec: Math.max(60, defaultMins * 60),
      accumulatedSec: 0,
      startedAtMs: now,
      blockId: targetBlockId,
      title: block?.title ?? 'Free Study Session',
    };
    setSnap(initial);
    persistSnap(initial);
  }, [visible, block, initialMode, initialMinutesOverride, persistSnap, setZenDimActive]);

  useEffect(() => {
    setZenDimActive(visible && zenDim);
  }, [visible, zenDim, setZenDimActive]);

  useEffect(() => {
    if (!visible || !snap.running) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (
        snap.mode === 'COUNTDOWN' &&
        computeDisplaySec(snap, now) === 0 &&
        !firedDoneRef.current
      ) {
        firedDoneRef.current = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => undefined,
        );
      }
    }, 500);
    return () => clearInterval(id);
  }, [visible, snap]);

  useEffect(() => {
    if (!visible) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNowMs(Date.now());
    });
    return () => sub.remove();
  }, [visible]);

  const elapsedSec = computeElapsedSec(snap, nowMs);
  const displaySec = computeDisplaySec(snap, nowMs);
  const formatted = formatTimerMmSs(displaySec);
  const progressRatio =
    snap.mode === 'COUNTDOWN' && snap.targetSec > 0
      ? Math.max(0, Math.min(1, displaySec / snap.targetSec))
      : 1;

  const confirmExit = useCallback(() => {
    if (elapsedSec <= 10) {
      persistSnap(null);
      setZenDimActive(false);
      onClose();
      return;
    }
    Alert.alert(
      'Pause or clear timer?',
      'Keep running in background, or discard this session?',
      [
        { text: 'Keep Studying', style: 'cancel' },
        {
          text: 'Hide (Keep Running)',
          onPress: () => {
            persistSnap(snap);
            setZenDimActive(false);
            onClose();
          },
        },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            persistSnap(null);
            setZenDimActive(false);
            onClose();
          },
        },
      ],
    );
  }, [elapsedSec, onClose, persistSnap, setZenDimActive, snap]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (zenDim) {
        setZenDim(false);
        return true;
      }
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, zenDim, confirmExit]);

  const handleToggleRun = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const now = Date.now();
    const next = snap.running ? pauseTimerSnapshot(snap, now) : startTimerSnapshot(snap, now);
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
    if (zenDim) wakeZenControls();
  };

  const handleReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const next: ActiveTimerSnapshot = {
      ...snap,
      running: false,
      accumulatedSec: 0,
      startedAtMs: null,
    };
    firedDoneRef.current = false;
    setSnap(next);
    persistSnap(null);
  };

  const handleSelectMode = (mode: TimerMode) => {
    const now = Date.now();
    const paused = pauseTimerSnapshot(snap, now);
    const next: ActiveTimerSnapshot = { ...paused, mode };
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
  };

  const handleSelectPreset = (mins: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    const now = Date.now();
    firedDoneRef.current = false;
    const next: ActiveTimerSnapshot = {
      ...snap,
      mode: 'COUNTDOWN',
      targetSec: mins * 60,
      accumulatedSec: 0,
      startedAtMs: snap.running ? now : null,
    };
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
  };

  const handleExtend5 = () => {
    Haptics.selectionAsync().catch(() => undefined);
    firedDoneRef.current = false;
    const next = extendTimerSnapshot(snap, 5 * 60);
    setSnap(next);
    persistSnap(next);
  };

  const handleFinish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const endMs = Date.now();
    const actualElapsed = Math.max(1, computeElapsedSec(snap, endMs));
    logTelemetry(endMs - actualElapsed * 1000, endMs, block?.id ?? null, true);
    if (block && block.status !== 'DONE') {
      const res = toggleBlockDone(block.id);
      if (res.allDayDone) {
        triggerSakuga({ kind: 'DAY_CLEARED', nonce: endMs, dayNumber: res.dayIndex });
      } else {
        triggerSakuga({ kind: 'BLOCK_DONE', nonce: endMs });
      }
    }
    persistSnap(null);
    setZenDimActive(false);
    onClose();
  };

  const isZero = snap.mode === 'COUNTDOWN' && displaySec === 0;
  const clockColor = isZero ? t.nowText : t.fg;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={zenDim ? () => setZenDim(false) : confirmExit}>
      {visible && snap.running ? <KeepAwakeActive /> : null}
      <ThemeProvider mode={zenDim ? 'AMOLED' : baseTokens.mode}>
        <StatusBar style={zenDim || baseTokens.isDark ? 'light' : 'dark'} />

        {/* --- ZEN MODE: pure #000000, title + 112sp clock + Pause + Exit only --- */}
        {zenDim ? (
          <Pressable
            onPress={wakeZenControls}
            style={[styles.zenRoot, { backgroundColor: t.bg }]}
          >
            <SafeAreaView style={styles.zenSafe}>
              <Text
                style={[
                  TYPE.body,
                  {
                    color: t.inkMuted,
                    textAlign: 'center',
                    paddingHorizontal: 24,
                    opacity: zenControlsDimmed ? 0.4 : 1,
                  },
                ]}
              >
                {block ? block.title : 'Study timer'}
              </Text>

              <View style={styles.zenClockCenter}>
                <PinnedClock value={formatted} color={clockColor} />
                <View style={[styles.drainTrack, { backgroundColor: t.hairline, width: '78%' }]}>
                  <View
                    style={[
                      styles.drainFill,
                      {
                        width: `${progressRatio * 100}%`,
                        backgroundColor: isZero ? t.nowFill : t.actionFill,
                      },
                    ]}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.zenControls,
                  { opacity: zenControlsDimmed ? 0.4 : 1 },
                ]}
              >
                <PrimaryButton
                  label={snap.running ? 'Pause' : 'Resume'}
                  size="lg"
                  onPress={handleToggleRun}
                  style={styles.flex2}
                />
                <OutlineButton
                  label="Exit"
                  height={GRID.ctaHeightLg}
                  onPress={() => setZenDim(false)}
                  style={styles.flex1}
                />
              </View>
            </SafeAreaView>
          </Pressable>
        ) : (
          /* --- STANDARD TIMER MODE --- */
          <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
            <View style={[styles.header, { borderBottomColor: t.hairline }]}>
              <OutlineButton
                label="Zen"
                height={40}
                icon={<Moon size={15} strokeWidth={2} color={t.fg} />}
                onPress={() => setZenDim(true)}
              />
              <Pressable
                onPress={confirmExit}
                hitSlop={8}
                accessibilityLabel="Close timer"
                style={styles.closeBtn}
              >
                <X size={22} strokeWidth={2} color={t.fg} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <Segmented
                options={MODE_OPTIONS}
                value={snap.mode}
                onChange={handleSelectMode}
              />

              <View style={styles.titleBlock}>
                <Text style={[TYPE.label, { color: t.inkMuted, textAlign: 'center' }]}>
                  {block ? `${block.subject} · PLANNED ${block.mins}M` : 'FREE FOCUS SESSION'}
                </Text>
                <Text style={[TYPE.title, { color: t.fg, textAlign: 'center', marginTop: 4 }]}>
                  {block ? block.title : 'Study timer'}
                </Text>
              </View>

              {/* 112sp Pinned Tabular Clock + Draining Horizontal Rule */}
              <View style={styles.clockWrap}>
                <PinnedClock value={formatted} color={clockColor} />
                <View style={[styles.drainTrack, { backgroundColor: t.hairline }]}>
                  <View
                    style={[
                      styles.drainFill,
                      {
                        width: `${progressRatio * 100}%`,
                        backgroundColor: isZero ? t.nowFill : t.actionFill,
                      },
                    ]}
                  />
                </View>
                <Text style={[TYPE.label, { color: isZero ? t.nowText : t.inkMuted }]}>
                  {snap.mode === 'COUNTDOWN'
                    ? isZero
                      ? 'COMPLETE · SAVE OR +5M'
                      : `ELAPSED ${formatTimerMmSs(elapsedSec)}`
                    : snap.running
                      ? 'RUNNING'
                      : 'PAUSED'}
                </Text>
              </View>

              {/* Duration Presets */}
              {snap.mode === 'COUNTDOWN' ? (
                <View style={styles.presetRow}>
                  {PRESET_MINS.map((m) => {
                    const active = snap.targetSec === m * 60 && elapsedSec === 0;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => handleSelectPreset(m)}
                        style={[
                          styles.presetBtn,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.label,
                            { color: active ? t.onFill : t.fg },
                          ]}
                        >
                          {m}M
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={handleExtend5}
                    style={[styles.presetBtn, { borderColor: t.nowText, backgroundColor: t.bg }]}
                  >
                    <Text style={[TYPE.label, { color: t.nowText }]}>+5M</Text>
                  </Pressable>
                </View>
              ) : null}

              {/* 72dp Cobalt PAUSE / RESUME */}
              <PrimaryButton
                label={snap.running ? 'Pause' : 'Resume'}
                variant={snap.running ? 'action' : 'now'}
                size="lg"
                icon={
                  snap.running ? (
                    <Pause size={20} strokeWidth={2.2} color={t.onFill} />
                  ) : (
                    <Play size={20} strokeWidth={2.2} color={t.onFill} fill={t.onFill} />
                  )
                }
                onPress={handleToggleRun}
              />

              {/* Outlined Reset & Finish */}
              <View style={styles.controlRow}>
                <OutlineButton
                  label="Reset"
                  height={GRID.ctaHeight}
                  icon={<RotateCcw size={16} strokeWidth={2} color={t.fg} />}
                  onPress={handleReset}
                  style={styles.flex1}
                />
                <OutlineButton
                  label={block ? 'Finish & done' : 'Finish'}
                  variant="action"
                  height={GRID.ctaHeight}
                  icon={<Check size={16} strokeWidth={2.4} color={t.actionText} />}
                  onPress={handleFinish}
                  style={styles.flex1}
                />
              </View>

              {/* Unboxed Hairline Checklist */}
              {linkedTopic && subtopics.length > 0 ? (
                <View style={styles.checklistWrap}>
                  <SectionRule
                    label={`CHECKLIST ${doneSubtopics.length}/${subtopics.length}`}
                    topSpacing={8}
                  />
                  {subtopics.map((st) => {
                    const checked = doneSubtopics.includes(st);
                    return (
                      <Pressable
                        key={st}
                        onPress={() => toggleTopicSubtopicDone(linkedTopic.id, st)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        style={[styles.subRow, { borderBottomColor: t.hairline }]}
                      >
                        <View
                          style={[
                            styles.checkSq,
                            {
                              borderColor: checked ? t.actionFill : t.controlOutline,
                              backgroundColor: checked ? t.actionFill : 'transparent',
                            },
                          ]}
                        >
                          {checked ? <Check size={12} strokeWidth={2.8} color={t.onFill} /> : null}
                        </View>
                        <Text
                          style={[
                            TYPE.body,
                            {
                              flex: 1,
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
            </ScrollView>
          </SafeAreaView>
        )}
      </ThemeProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    height: 56,
    borderBottomWidth: GRID.ruleHair,
  },
  closeBtn: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  body: {
    padding: GRID.outerMargin,
    gap: 16,
    paddingBottom: 40,
  },
  titleBlock: {
    paddingTop: 4,
  },
  clockWrap: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  clockDigitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drainTrack: {
    height: 6,
    width: '100%',
  },
  drainFill: {
    height: '100%',
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  presetBtn: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    height: 44,
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  checklistWrap: {
    marginTop: 4,
    marginHorizontal: -GRID.outerMargin,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleHair,
  },
  checkSq: {
    width: 20,
    height: 20,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  zenRoot: {
    flex: 1,
  },
  zenSafe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingVertical: 32,
  },
  zenClockCenter: {
    alignItems: 'center',
    gap: 18,
  },
  zenControls: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: GRID.outerMargin,
  },
});
