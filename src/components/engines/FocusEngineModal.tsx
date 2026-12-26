import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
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
import { DrainingClockStage } from './DrainingClockStage';
import { computeDrainingInkRatio } from '../../core/dayScale';
import {
  canChangePreset,
  canReplaceActiveTimer,
  computeDisplaySec,
  computeElapsedSec,
  extendTimerSnapshot,
  formatTimerMmSs,
  pauseTimerSnapshot,
  startTimerSnapshot,
  type ActiveTimerSnapshot,
  type TimerMode,
} from '../../core/timerEngine';
import {
  cancelTimerDoneNotification,
  scheduleTimerDoneNotification,
} from '../../core/native/timerNotifications';
import { getPref, setPref, type DbStudyBlockRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { ThemeProvider, useTokens } from '../../theme/ThemeProvider';
import { AMOLED_SWISS, GRID, MOTION, RADIUS, TYPE } from '../../theme/tokens';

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
            <Text style={[TYPE.display, { color }]} allowFontScaling={false}>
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
  onFinishedBlock,
  onClose,
}: {
  visible: boolean;
  block: DbStudyBlockRow | null;
  initialMode?: TimerMode;
  initialMinutesOverride?: number | null;
  onFinishedBlock?: (blockId: string, allDayDone: boolean, dayIndex: number) => void;
  onClose: () => void;
}) {
  const baseTokens = useTokens();
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const studyBlocks = useExamStore((s) => s.studyBlocks);
  const toggleBlockDone = useExamStore((s) => s.toggleBlockDone);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const logTelemetry = useExamStore((s) => s.logTelemetry);
  const refreshActiveTimerBanner = useExamStore((s) => s.refreshActiveTimerBanner);
  const setZenDimActive = useSakugaStore((s) => s.setZenDimActive);
  const drainingClockEnabled = useSakugaStore((s) => s.drainingClockEnabled);
  const drainingClockEdge = useSakugaStore((s) => s.drainingClockEdge);
  const setDrainingClockEdge = useSakugaStore((s) => s.setDrainingClockEdge);
  const reducedMotionPref = useSakugaStore((s) => s.reducedMotion);

  const [zenDim, setZenDim] = useState(false);
  const [zenControlsDimmed, setZenControlsDimmed] = useState(false);
  const zenIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeBlock, setActiveBlock] = useState<DbStudyBlockRow | null>(block);
  const [snap, setSnap] = useState<ActiveTimerSnapshot>({
    running: false,
    mode: initialMode,
    targetSec: 25 * 60,
    accumulatedSec: 0,
    startedAtMs: null,
    blockId: null,
    title: 'Free Study Session',
  });
  const [preResetSnap, setPreResetSnap] = useState<ActiveTimerSnapshot | null>(null);
  const resetUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const firedDoneRef = useRef(false);
  const initialTargetSecRef = useRef(25 * 60);

  const t = zenDim ? AMOLED_SWISS : baseTokens;

  const showNotice = useCallback((msg: string, ms = 3200) => {
    setInlineNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setInlineNotice(null), ms);
  }, []);

  const persistSnap = useCallback(
    (next: ActiveTimerSnapshot | null) => {
      try {
        setPref(ACTIVE_TIMER_KEY, next ? JSON.stringify(next) : '');
      } catch {
        // non-fatal
      }
      refreshActiveTimerBanner();
    },
    [refreshActiveTimerBanner],
  );

  const syncNotificationForSnap = useCallback((next: ActiveTimerSnapshot, refNow: number) => {
    if (next.running && next.mode === 'COUNTDOWN') {
      const remaining = computeDisplaySec(next, refNow);
      if (remaining > 1) {
        void scheduleTimerDoneNotification(next.title, remaining);
      } else {
        void cancelTimerDoneNotification();
      }
    } else {
      void cancelTimerDoneNotification();
    }
  }, []);

  const linkedTopic = useMemo(
    () =>
      activeBlock?.topic_id
        ? canonicalTopics.find((ct) => ct.id === activeBlock.topic_id) ?? null
        : null,
    [activeBlock?.topic_id, canonicalTopics],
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
    return () => {
      if (resetUndoTimerRef.current) clearTimeout(resetUndoTimerRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const startFreshSessionForBlock = useCallback(
    (targetBlock: DbStudyBlockRow | null) => {
      const now = Date.now();
      const defaultMins = initialMinutesOverride ?? targetBlock?.mins ?? 25;
      const initial: ActiveTimerSnapshot = {
        running: true,
        mode: initialMode,
        targetSec: Math.max(60, defaultMins * 60),
        accumulatedSec: 0,
        startedAtMs: now,
        blockId: targetBlock?.id ?? null,
        title: targetBlock?.title ?? 'Free Study Session',
      };
      setActiveBlock(targetBlock);
      initialTargetSecRef.current = initial.targetSec;
      setNowMs(now);
      setSnap(initial);
      persistSnap(initial);
      syncNotificationForSnap(initial, now);
    },
    [initialMinutesOverride, initialMode, persistSnap, syncNotificationForSnap],
  );

  useEffect(() => {
    if (!visible) {
      setZenDimActive(false);
      return;
    }
    firedDoneRef.current = false;
    setZenDim(false);
    setPreResetSnap(null);
    setInlineNotice(null);

    const targetBlockId = block?.id ?? null;
    const now = Date.now();
    let existing: ActiveTimerSnapshot | null = null;
    try {
      const raw = getPref(ACTIVE_TIMER_KEY, '');
      if (raw) {
        existing = JSON.parse(raw) as ActiveTimerSnapshot;
      }
    } catch {
      existing = null;
    }

    if (existing && existing.blockId === targetBlockId && (existing.running || existing.accumulatedSec > 0)) {
      setActiveBlock(block);
      initialTargetSecRef.current = Math.min(
        existing.targetSec,
        (initialMinutesOverride ?? block?.mins ?? 25) * 60,
      );
      setNowMs(now);
      setSnap(existing);
      syncNotificationForSnap(existing, now);
      return;
    }

    if (existing && !canReplaceActiveTimer(existing, targetBlockId, now)) {
      const existingBlock = existing.blockId
        ? studyBlocks.find((b) => b.id === existing!.blockId) ?? null
        : null;
      // Hold existing session in view until user chooses
      setActiveBlock(existingBlock);
      setNowMs(now);
      setSnap(existing);

      showKuonAlert(
        'Another timer is active',
        `"${existing.title}" has ${formatTimerMmSs(computeElapsedSec(existing, now))} logged. What would you like to do?`,
        [
          {
            text: 'Resume active',
            style: 'cancel',
          },
          {
            text: 'Save & switch',
            onPress: () => {
              const endMs = Date.now();
              const elapsed = Math.max(1, computeElapsedSec(existing!, endMs));
              logTelemetry(endMs - elapsed * 1000, endMs, existing!.blockId, false);
              startFreshSessionForBlock(block);
            },
          },
          {
            text: 'Discard & switch',
            style: 'destructive',
            onPress: () => {
              startFreshSessionForBlock(block);
            },
          },
        ],
      );
      return;
    }

    startFreshSessionForBlock(block);
  }, [
    visible,
    block,
    studyBlocks,
    logTelemetry,
    startFreshSessionForBlock,
    syncNotificationForSnap,
    setZenDimActive,
  ]);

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
  const presetsUnlocked = canChangePreset(snap, nowMs);
  const progressRatio =
    snap.mode === 'COUNTDOWN' && snap.targetSec > 0
      ? Math.max(0, Math.min(1, displaySec / snap.targetSec))
      : 1;
  const drainInfo = computeDrainingInkRatio(
    snap,
    nowMs,
    initialTargetSecRef.current,
    reducedMotionPref,
  );
  const isZero = snap.mode === 'COUNTDOWN' && displaySec === 0;
  const clockColor = isZero ? t.nowText : t.fg;
  const clockCaption =
    snap.mode === 'COUNTDOWN'
      ? isZero
        ? 'COMPLETE · SAVE OR +5M'
        : drainInfo.isOvertime
          ? `OVERTIME · ELAPSED ${formatTimerMmSs(elapsedSec)}`
          : `ELAPSED ${formatTimerMmSs(elapsedSec)}`
      : snap.running
        ? 'RUNNING'
        : 'PAUSED';

  const confirmExit = useCallback(() => {
    if (elapsedSec <= 10) {
      persistSnap(null);
      void cancelTimerDoneNotification();
      setZenDimActive(false);
      onClose();
      return;
    }
    showKuonAlert(
      'Hide or discard timer?',
      'Keep running in the background bar above tabs, or discard this session?',
      [
        { text: 'Keep Open', style: 'cancel' },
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
            void cancelTimerDoneNotification();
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
    syncNotificationForSnap(next, now);
    if (zenDim) wakeZenControls();
  };

  const executeReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const now = Date.now();
    const snapshotBeforeReset = snap.running ? pauseTimerSnapshot(snap, now) : snap;
    setPreResetSnap(snapshotBeforeReset);
    if (resetUndoTimerRef.current) clearTimeout(resetUndoTimerRef.current);
    resetUndoTimerRef.current = setTimeout(() => setPreResetSnap(null), 6000);

    const next: ActiveTimerSnapshot = {
      ...snap,
      running: false,
      accumulatedSec: 0,
      startedAtMs: null,
    };
    firedDoneRef.current = false;
    setSnap(next);
    persistSnap(null);
    void cancelTimerDoneNotification();
  };

  const handleReset = () => {
    if (elapsedSec >= 60) {
      showKuonAlert(
        'Reset timer?',
        `This resets ${formatTimerMmSs(elapsedSec)} back to zero. You will have 6 seconds to undo.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Reset', style: 'destructive', onPress: executeReset },
        ],
      );
      return;
    }
    executeReset();
  };

  const handleUndoReset = () => {
    if (!preResetSnap) return;
    if (resetUndoTimerRef.current) clearTimeout(resetUndoTimerRef.current);
    const restored = preResetSnap;
    setPreResetSnap(null);
    const now = Date.now();
    setNowMs(now);
    setSnap(restored);
    persistSnap(restored);
    syncNotificationForSnap(restored, now);
    showNotice('Timer restored.', 2200);
  };

  const handleSelectMode = (mode: TimerMode) => {
    if (mode === snap.mode) return;
    const now = Date.now();
    const wasRunning = snap.running;
    const paused = pauseTimerSnapshot(snap, now);
    const next: ActiveTimerSnapshot = { ...paused, mode };
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
    void cancelTimerDoneNotification();
    if (wasRunning) {
      showNotice(`Paused — switched to ${mode === 'STOPWATCH' ? 'Stopwatch' : 'Timer'}.`);
    }
  };

  const handleSelectPreset = (mins: number) => {
    if (!presetsUnlocked) {
      showNotice('Presets locked while session has elapsed time. Use +5M or Reset.');
      return;
    }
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
    initialTargetSecRef.current = next.targetSec;
    setNowMs(now);
    setSnap(next);
    persistSnap(next);
    syncNotificationForSnap(next, now);
  };

  const handleExtend5 = () => {
    Haptics.selectionAsync().catch(() => undefined);
    firedDoneRef.current = false;
    const next = extendTimerSnapshot(snap, 5 * 60);
    setSnap(next);
    persistSnap(next);
    syncNotificationForSnap(next, Date.now());
    showNotice('Added +5 minutes.', 1800);
  };

  const handleFinish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const endMs = Date.now();
    const actualElapsed = Math.max(1, computeElapsedSec(snap, endMs));
    logTelemetry(endMs - actualElapsed * 1000, endMs, activeBlock?.id ?? null, true);

    const finishedId = activeBlock?.id ?? null;
    const wasPending = Boolean(activeBlock && activeBlock.status !== 'DONE');
    let res = { allDayDone: false, dayIndex: 1 };
    if (finishedId && wasPending) {
      res = toggleBlockDone(finishedId);
    }

    persistSnap(null);
    void cancelTimerDoneNotification();
    setZenDimActive(false);
    onClose();

    if (finishedId && wasPending && onFinishedBlock) {
      onFinishedBlock(finishedId, res.allDayDone, res.dayIndex);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={zenDim ? () => setZenDim(false) : confirmExit}
    >
      {visible && snap.running ? <KeepAwakeActive /> : null}
      <ThemeProvider mode={zenDim ? 'AMOLED' : baseTokens.mode}>
        <StatusBar style={zenDim || baseTokens.isDark ? 'light' : 'dark'} />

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
                {activeBlock ? activeBlock.title : 'Study timer'}
              </Text>

              <View style={styles.zenClockCenter}>
                {drainingClockEnabled ? (
                  <DrainingClockStage
                    formatted={formatted}
                    caption={clockCaption}
                    ratio={drainInfo.ratio}
                    running={snap.running}
                    isOvertime={drainInfo.isOvertime}
                    edge={drainingClockEdge}
                    zenMode
                    stageHeight={260}
                  />
                ) : (
                  <>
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
                  </>
                )}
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
          <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
            <View style={[styles.header, { borderBottomColor: t.hairline }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <OutlineButton
                  label="Zen"
                  height={40}
                  icon={<Moon size={15} strokeWidth={2} color={t.fg} />}
                  onPress={() => setZenDim(true)}
                />
                {drainingClockEnabled ? (
                  <OutlineButton
                    label={drainingClockEdge === 'HAND_CUT' ? 'Hand-cut' : 'Straight'}
                    height={40}
                    variant="action"
                    onPress={() =>
                      setDrainingClockEdge(
                        drainingClockEdge === 'HAND_CUT' ? 'STRAIGHT' : 'HAND_CUT',
                      )
                    }
                  />
                ) : null}
              </View>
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

              {inlineNotice ? (
                <View
                  style={[
                    styles.noticeBar,
                    { backgroundColor: t.plane, borderLeftColor: t.nowFill },
                  ]}
                >
                  <Text style={[TYPE.label, { color: t.fg }]}>{inlineNotice}</Text>
                </View>
              ) : null}

              {preResetSnap ? (
                <View
                  style={[
                    styles.undoBar,
                    { backgroundColor: t.fg, borderColor: t.fg },
                  ]}
                >
                  <Text style={[TYPE.label, { color: t.bg, flex: 1 }]}>
                    RESET {formatTimerMmSs(computeElapsedSec(preResetSnap, nowMs))}
                  </Text>
                  <Pressable
                    onPress={handleUndoReset}
                    accessibilityRole="button"
                    style={[styles.undoBtn, { backgroundColor: t.actionFill }]}
                  >
                    <Text style={[TYPE.label, { color: t.onFill }]}>UNDO</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.titleBlock}>
                <Text style={[TYPE.label, { color: t.inkMuted, textAlign: 'center' }]}>
                  {activeBlock
                    ? `${activeBlock.subject} · PLANNED ${activeBlock.mins}M`
                    : 'FREE FOCUS SESSION'}
                </Text>
                <Text style={[TYPE.title, { color: t.fg, textAlign: 'center', marginTop: 4 }]}>
                  {activeBlock ? activeBlock.title : 'Study timer'}
                </Text>
              </View>

              {drainingClockEnabled ? (
                <View style={styles.fullBleedStage}>
                  <DrainingClockStage
                    formatted={formatted}
                    caption={clockCaption}
                    ratio={drainInfo.ratio}
                    running={snap.running}
                    isOvertime={drainInfo.isOvertime}
                    edge={drainingClockEdge}
                    stageHeight={292}
                  />
                </View>
              ) : (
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
                    {clockCaption}
                  </Text>
                </View>
              )}

              {snap.mode === 'COUNTDOWN' ? (
                <View style={styles.presetRow}>
                  {PRESET_MINS.map((m) => {
                    const active = snap.targetSec === m * 60 && elapsedSec === 0;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => handleSelectPreset(m)}
                        disabled={!presetsUnlocked}
                        accessibilityState={{ disabled: !presetsUnlocked }}
                        style={[
                          styles.presetBtn,
                          {
                            borderColor: active ? t.actionFill : t.controlOutline,
                            backgroundColor: active ? t.actionFill : t.bg,
                            opacity: presetsUnlocked ? 1 : 0.35,
                          },
                        ]}
                      >
                        <Text style={[TYPE.label, { color: active ? t.onFill : t.fg }]}>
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

              <View style={styles.controlRow}>
                <OutlineButton
                  label="Reset"
                  height={GRID.ctaHeight}
                  icon={<RotateCcw size={16} strokeWidth={2} color={t.fg} />}
                  onPress={handleReset}
                  style={styles.flex1}
                />
                <OutlineButton
                  label={activeBlock ? 'Finish & done' : 'Finish'}
                  variant="action"
                  height={GRID.ctaHeight}
                  icon={<Check size={16} strokeWidth={2.4} color={t.actionText} />}
                  onPress={handleFinish}
                  style={styles.flex1}
                />
              </View>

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
  noticeBar: {
    borderLeftWidth: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: GRID.ruleThick,
  },
  undoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.control,
  },
  titleBlock: {
    paddingTop: 4,
  },
  clockWrap: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  fullBleedStage: {
    marginHorizontal: -GRID.outerMargin,
    marginVertical: 4,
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
  zenRoot: { flex: 1 },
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
