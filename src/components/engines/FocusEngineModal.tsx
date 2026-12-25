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
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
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
import { useTokens } from '../../theme/ThemeProvider';
import { AMOLED_SWISS, ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

const PRESET_MINS = [15, 25, 45, 60] as const;
const ACTIVE_TIMER_KEY = 'active_timer_json';

function KeepAwakeActive() {
  useKeepAwake();
  return null;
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

  // Use full AMOLED_SWISS palette in Zen dim mode so contrast never drops below AAA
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

  // Hydrate saved timer anchor or initialize cleanly on open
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
        if (parsed && parsed.blockId === targetBlockId && (parsed.running || parsed.accumulatedSec > 0)) {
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

  // Wall-clock tick (resilient to lock / backgrounding)
  useEffect(() => {
    if (!visible || !snap.running) return;
    const id = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (snap.mode === 'COUNTDOWN' && computeDisplaySec(snap, now) === 0 && !firedDoneRef.current) {
        firedDoneRef.current = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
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
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, confirmExit]);

  const handleToggleRun = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const now = Date.now();
    const next = snap.running ? pauseTimerSnapshot(snap, now) : startTimerSnapshot(snap, now);
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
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
    // Single authoritative telemetry log (never duplicated by toggleBlockDone!)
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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmExit}>
      {visible && snap.running ? <KeepAwakeActive /> : null}
      <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: t.rule }]}>
          <Pressable
            onPress={() => setZenDim((v) => !v)}
            style={[
              styles.zenPill,
              {
                borderColor: zenDim ? t.ink : t.rule,
                backgroundColor: zenDim ? t.ink : 'transparent',
              },
            ]}
          >
            <Text style={[styles.pillText, { color: zenDim ? t.onInk : t.text }]}>
              {zenDim ? 'Zen ON' : 'Zen'}
            </Text>
          </Pressable>

          <Pressable onPress={confirmExit} hitSlop={8} style={styles.closeBtn}>
            <Text style={[styles.pillText, { color: t.soft }]}>Close</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {/* Mode Switch: Timer | Stopwatch */}
          <View style={[styles.modeBox, { borderColor: t.rule }]}>
            {(
              [
                ['COUNTDOWN', 'Timer'],
                ['STOPWATCH', 'Stopwatch'],
              ] as const
            ).map(([m, label], i) => {
              const active = snap.mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => handleSelectMode(m)}
                  style={[
                    styles.modeSeg,
                    i === 0 && { borderRightWidth: RULE_WIDTH, borderRightColor: t.rule },
                    active && { backgroundColor: t.ink },
                  ]}
                >
                  <Text style={[styles.pillText, { color: active ? t.onInk : t.text }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Task Context */}
          <View style={styles.titleBlock}>
            <Text style={[SWISS_TYPE.meta, { color: t.soft, textAlign: 'center' }]}>
              {block ? `${block.subject} · Planned ${block.mins}m` : 'Standalone Focus Session'}
            </Text>
            <Text style={[styles.taskTitle, { color: t.text }]}>
              {block ? block.title : 'Free Study Timer'}
            </Text>
          </View>

          {/* Hero Wall-Clock Digits */}
          <View style={styles.clockWrap}>
            <Text
              style={[
                styles.clockText,
                { color: snap.mode === 'COUNTDOWN' && displaySec === 0 ? t.rose : t.text },
              ]}
            >
              {formatted}
            </Text>
            {snap.mode === 'COUNTDOWN' ? (
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                {displaySec === 0
                  ? 'Time complete — save or add +5 min'
                  : `Elapsed ${formatTimerMmSs(elapsedSec)}`}
              </Text>
            ) : (
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                {snap.running ? 'Counting accurately in background' : 'Paused'}
              </Text>
            )}
          </View>

          {/* Duration Presets (Countdown only) */}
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
                        borderColor: active ? t.ink : t.rule,
                        backgroundColor: active ? t.ink : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? t.onInk : t.text }]}>
                      {m}m
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={handleExtend5}
                style={[styles.presetBtn, { borderColor: t.rose }]}
              >
                <Text style={[styles.pillText, { color: t.rose }]}>+5m</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Primary Controls */}
          <View style={styles.controlRow}>
            <Pressable
              onPress={handleReset}
              style={[styles.ctrlOutline, { borderColor: t.rule }]}
            >
              <Text style={[styles.ctrlText, { color: t.text }]}>Reset</Text>
            </Pressable>
            <Pressable
              onPress={handleToggleRun}
              style={[
                styles.ctrlPrimary,
                { backgroundColor: snap.running ? t.ink : t.rose },
              ]}
            >
              <Text style={[styles.ctrlText, { color: snap.running ? t.onInk : t.onRose }]}>
                {snap.running ? 'Pause' : 'Resume'}
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={handleFinish}
            style={[styles.finishBtn, { backgroundColor: t.donebg }]}
          >
            <Text style={[styles.ctrlText, { color: t.onDone }]}>
              {block ? 'Finish & Mark Done ✓' : 'Finish & Save Session'}
            </Text>
          </Pressable>

          {/* Inline Checkable Subtopics for Task-Linked Timer */}
          {linkedTopic && subtopics.length > 0 ? (
            <View style={[styles.subPanel, { borderColor: t.rule, backgroundColor: t.wash }]}>
              <Text style={[SWISS_TYPE.eyebrow, { color: t.soft }]}>
                TOPIC CHECKLIST ({doneSubtopics.length}/{subtopics.length})
              </Text>
              {subtopics.map((st) => {
                const checked = doneSubtopics.includes(st);
                return (
                  <Pressable
                    key={st}
                    onPress={() => toggleTopicSubtopicDone(linkedTopic.id, st)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    style={[styles.subRow, { borderTopColor: t.line }]}
                  >
                    <View
                      style={[
                        styles.checkSq,
                        {
                          borderColor: checked ? t.donebg : t.rule,
                          backgroundColor: checked ? t.donebg : 'transparent',
                        },
                      ]}
                    >
                      {checked ? (
                        <Text style={[styles.checkGlyph, { color: t.onDone }]}>✓</Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        SWISS_TYPE.body,
                        {
                          flex: 1,
                          color: checked ? t.soft : t.text,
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
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
  },
  zenPill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  closeBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  pillText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  body: { padding: 20, gap: 20, paddingBottom: 44 },
  modeBox: { flexDirection: 'row', borderWidth: RULE_WIDTH },
  modeSeg: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  titleBlock: { gap: 6, paddingTop: 4 },
  taskTitle: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 21,
    lineHeight: 28,
    textAlign: 'center',
    letterSpacing: -0.35,
  },
  clockWrap: { alignItems: 'center', gap: 8, paddingVertical: 18 },
  clockText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  presetBtn: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minWidth: 54,
    alignItems: 'center',
  },
  controlRow: { flexDirection: 'row', gap: 12 },
  ctrlOutline: {
    flex: 1,
    height: 50,
    borderWidth: RULE_WIDTH,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlPrimary: {
    flex: 2,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishBtn: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlText: { fontFamily: ANEK_FONTS.bold, fontSize: 15 },
  subPanel: { borderWidth: RULE_WIDTH, padding: 14, gap: 6, marginTop: 6 },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  checkSq: {
    width: 20,
    height: 20,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkGlyph: { fontFamily: ANEK_FONTS.bold, fontSize: 12, lineHeight: 14 },
});
