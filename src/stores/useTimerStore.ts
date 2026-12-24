import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createNamespacedKvStorage } from '../core/storage/kvStorage';

export type TimerStatus = 'IDLE' | 'RUNNING' | 'PAUSED';
export type TimerMode = 'STUDY' | 'EXAM_80M';

interface TimerState {
  status: TimerStatus;
  mode: TimerMode;
  startedAtEpochMs: number | null;
  accumulatedMs: number;
  sum90StartedAtMs: number | null;
  activeTaskId: string | null;
  activeTitle: string;
  activeSubject: string;
  activeSectionId: string | null;
  runawayMinutesPending: number | null;
  isFocusOpen: boolean;

  startSession: (params?: {
    taskId?: string | null;
    title?: string;
    subject?: string;
    sectionId?: string | null;
    mode?: TimerMode;
  }) => void;
  pauseSession: () => void;
  resumeSession: () => void;
  toggleMode: () => void;
  reset90sSumTimer: () => void;
  setFocusOpen: (open: boolean) => void;
  checkRunawayOnResume: () => void;
  resolveRunaway: (action: 'KEEP' | 'CAP_90' | 'DISCARD') => number;
  finishAndGetSeconds: () => number;
  getElapsedSeconds: (nowMs?: number) => number;
  getSum90Remaining: (nowMs?: number) => number;
}

const RUNAWAY_LIMIT_MS = 180 * 60 * 1000;

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      status: 'IDLE',
      mode: 'STUDY',
      startedAtEpochMs: null,
      accumulatedMs: 0,
      sum90StartedAtMs: null,
      activeTaskId: null,
      activeTitle: 'Typing practice + MS Word on PC',
      activeSubject: 'Computers & Typing',
      activeSectionId: 'sec_jkssb_comp',
      runawayMinutesPending: null,
      isFocusOpen: false,

      startSession: (params) => {
        const now = Date.now();
        set({
          status: 'RUNNING',
          mode: params?.mode ?? get().mode,
          startedAtEpochMs: now,
          accumulatedMs: 0,
          sum90StartedAtMs: now,
          activeTaskId: params?.taskId ?? get().activeTaskId,
          activeTitle: params?.title ?? get().activeTitle,
          activeSubject: params?.subject ?? get().activeSubject,
          activeSectionId: params?.sectionId ?? get().activeSectionId,
          runawayMinutesPending: null,
          isFocusOpen: true,
        });
      },

      pauseSession: () => {
        const s = get();
        if (s.status !== 'RUNNING' || !s.startedAtEpochMs) return;
        const delta = Math.max(0, Date.now() - s.startedAtEpochMs);
        set({
          status: 'PAUSED',
          startedAtEpochMs: null,
          accumulatedMs: s.accumulatedMs + delta,
        });
      },

      resumeSession: () => {
        const s = get();
        if (s.status === 'RUNNING') return;
        set({
          status: 'RUNNING',
          startedAtEpochMs: Date.now(),
          sum90StartedAtMs: Date.now(),
        });
      },

      toggleMode: () => {
        set((s) => ({ mode: s.mode === 'STUDY' ? 'EXAM_80M' : 'STUDY' }));
      },

      reset90sSumTimer: () => {
        set({ sum90StartedAtMs: Date.now() });
      },

      setFocusOpen: (open) => set({ isFocusOpen: open }),

      checkRunawayOnResume: () => {
        const s = get();
        if (s.status !== 'RUNNING' || !s.startedAtEpochMs) return;
        const totalMs = s.accumulatedMs + Math.max(0, Date.now() - s.startedAtEpochMs);
        if (totalMs > RUNAWAY_LIMIT_MS) {
          set({
            status: 'PAUSED',
            startedAtEpochMs: null,
            accumulatedMs: totalMs,
            runawayMinutesPending: Math.round(totalMs / 60_000),
          });
        }
      },

      resolveRunaway: (action) => {
        const s = get();
        const mins =
          action === 'DISCARD'
            ? 0
            : action === 'CAP_90'
            ? 90
            : Math.round(s.accumulatedMs / 60_000);
        set({
          status: 'IDLE',
          startedAtEpochMs: null,
          accumulatedMs: 0,
          sum90StartedAtMs: null,
          runawayMinutesPending: null,
          isFocusOpen: false,
        });
        return mins;
      },

      finishAndGetSeconds: () => {
        const s = get();
        const totalMs =
          s.accumulatedMs +
          (s.status === 'RUNNING' && s.startedAtEpochMs
            ? Math.max(0, Date.now() - s.startedAtEpochMs)
            : 0);
        set({
          status: 'IDLE',
          startedAtEpochMs: null,
          accumulatedMs: 0,
          sum90StartedAtMs: null,
          runawayMinutesPending: null,
          isFocusOpen: false,
        });
        return Math.round(totalMs / 1000);
      },

      getElapsedSeconds: (nowMs = Date.now()) => {
        const s = get();
        const live =
          s.status === 'RUNNING' && s.startedAtEpochMs
            ? Math.max(0, nowMs - s.startedAtEpochMs)
            : 0;
        return Math.floor((s.accumulatedMs + live) / 1000);
      },

      getSum90Remaining: (nowMs = Date.now()) => {
        const s = get();
        if (!s.sum90StartedAtMs) return 90;
        const elapsed = Math.floor(Math.max(0, nowMs - s.sum90StartedAtMs) / 1000);
        return Math.max(0, 90 - elapsed);
      },
    }),
    {
      name: 'state',
      storage: createJSONStorage(() => createNamespacedKvStorage('timer')),
      partialize: (s) => ({
        status: s.status,
        mode: s.mode,
        startedAtEpochMs: s.startedAtEpochMs,
        accumulatedMs: s.accumulatedMs,
        sum90StartedAtMs: s.sum90StartedAtMs,
        activeTaskId: s.activeTaskId,
        activeTitle: s.activeTitle,
        activeSubject: s.activeSubject,
        activeSectionId: s.activeSectionId,
      }),
    },
  ),
);
