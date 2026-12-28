import { create } from 'zustand';
import { getPref, setPref } from '../db/repository';
import { playOfflineSfx, prewarmOfflineSfx } from '../core/native/sfxAndPdf';

export type DrainingClockEdge = 'STRAIGHT' | 'HAND_CUT';
export type TimerInstrument = 'VESSEL' | 'CHRONO' | 'ZEN';

export interface SakugaRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type SakugaVariant = 'SHONEN' | 'SAKURA';

export type SakugaEvent =
  | { kind: 'BLOCK_DONE'; nonce: number; originY?: number; rect?: SakugaRect }
  | { kind: 'START_FLIGHT'; nonce: number; text: string; rect: SakugaRect }
  | { kind: 'START_FOCUS'; nonce: number }
  | { kind: 'TAB_WIPE'; nonce: number; direction: 1 | -1 }
  | { kind: 'DAY_CLEARED'; nonce: number; dayNumber: number; variant?: SakugaVariant; label?: string }
  | { kind: 'FINAL_5M'; nonce: number }
  | { kind: 'CORRECT_HIT'; nonce: number; originY?: number }
  | { kind: 'WRONG_HIT'; nonce: number; originY?: number }
  | { kind: 'CARD_PROMOTE'; nonce: number }
  | { kind: 'MOCK_SUBMIT'; nonce: number; variant?: SakugaVariant };

interface SakugaState {
  sakugaEnabled: boolean;
  reducedMotion: boolean;
  sfxEnabled: boolean;
  hapticsEnabled: boolean;
  zenDimActive: boolean;
  drainingClockEnabled: boolean;
  drainingClockEdge: DrainingClockEdge;
  timerInstrument: TimerInstrument;
  dayToScaleEnabled: boolean;
  lastEvent: SakugaEvent | null;

  hydratePrefs: () => void;
  setSakugaEnabled: (v: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  setSfxEnabled: (v: boolean) => void;
  setHapticsEnabled: (v: boolean) => void;
  setZenDimActive: (v: boolean) => void;
  setDrainingClockEnabled: (v: boolean) => void;
  setDrainingClockEdge: (edge: DrainingClockEdge) => void;
  setTimerInstrument: (inst: TimerInstrument) => void;
  setDayToScaleEnabled: (v: boolean) => void;
  trigger: (event: SakugaEvent) => void;
}

export const useSakugaStore = create<SakugaState>((set, get) => ({
  sakugaEnabled: true,
  reducedMotion: false,
  sfxEnabled: false,
  hapticsEnabled: true,
  zenDimActive: false,
  drainingClockEnabled: true,
  drainingClockEdge: 'HAND_CUT',
  timerInstrument: 'VESSEL',
  dayToScaleEnabled: true,
  lastEvent: null,

  hydratePrefs: () => {
    try {
      const sk = getPref('sakuga_enabled', '1') === '1';
      const rm = getPref('reduced_motion', '0') === '1';
      const sfx = getPref('sfx_enabled', '0') === '1';
      const haptics = getPref('haptics_enabled', '1') === '1';
      const dc = getPref('draining_clock_enabled', '1') === '1';
      const edgeRaw = getPref('draining_clock_edge', 'HAND_CUT');
      const edge: DrainingClockEdge = edgeRaw === 'STRAIGHT' ? 'STRAIGHT' : 'HAND_CUT';
      const instRaw = getPref('timer_instrument', 'VESSEL');
      const timerInstrument: TimerInstrument =
        instRaw === 'CHRONO' || instRaw === 'ZEN' ? instRaw : 'VESSEL';
      const scale = getPref('day_to_scale_enabled', '1') === '1';
      if (sfx) prewarmOfflineSfx();
      set({
        sakugaEnabled: sk,
        reducedMotion: rm,
        sfxEnabled: sfx,
        hapticsEnabled: haptics,
        drainingClockEnabled: dc,
        drainingClockEdge: edge,
        timerInstrument,
        dayToScaleEnabled: scale,
      });
    } catch {
      // ignore on test/web init
    }
  },

  setSakugaEnabled: (v) => {
    try {
      setPref('sakuga_enabled', v ? '1' : '0');
    } catch {
      // ignore
    }
    set({ sakugaEnabled: v });
  },

  setReducedMotion: (v) => {
    try {
      setPref('reduced_motion', v ? '1' : '0');
    } catch {
      // ignore
    }
    set({ reducedMotion: v });
  },

  setSfxEnabled: (v) => {
    try {
      setPref('sfx_enabled', v ? '1' : '0');
      if (v) prewarmOfflineSfx();
    } catch {
      // ignore
    }
    set({ sfxEnabled: v });
  },

  setHapticsEnabled: (v) => {
    try {
      setPref('haptics_enabled', v ? '1' : '0');
    } catch {
      // ignore
    }
    set({ hapticsEnabled: v });
  },

  setDrainingClockEnabled: (v) => {
    try {
      setPref('draining_clock_enabled', v ? '1' : '0');
    } catch {
      // ignore
    }
    set({ drainingClockEnabled: v });
  },

  setDrainingClockEdge: (edge) => {
    try {
      setPref('draining_clock_edge', edge);
    } catch {
      // ignore
    }
    set({ drainingClockEdge: edge });
  },

  setTimerInstrument: (inst) => {
    try {
      setPref('timer_instrument', inst);
    } catch {
      // ignore
    }
    set({ timerInstrument: inst });
  },

  setDayToScaleEnabled: (v) => {
    try {
      setPref('day_to_scale_enabled', v ? '1' : '0');
    } catch {
      // ignore
    }
    set({ dayToScaleEnabled: v });
  },

  setZenDimActive: (v) => set({ zenDimActive: v }),

  trigger: (event) => {
    const { sfxEnabled, sakugaEnabled } = get();
    if (event.kind === 'BLOCK_DONE' || event.kind === 'CORRECT_HIT') {
      playOfflineSfx('ink_snap', sfxEnabled);
    } else if (
      event.kind === 'START_FOCUS' ||
      event.kind === 'START_FLIGHT' ||
      event.kind === 'CARD_PROMOTE'
    ) {
      playOfflineSfx('ignition_click', sfxEnabled);
    } else if (event.kind === 'TAB_WIPE') {
      playOfflineSfx('paper_flick', sfxEnabled);
    } else if (event.kind === 'FINAL_5M' || event.kind === 'WRONG_HIT') {
      playOfflineSfx('focus_chime', sfxEnabled);
    } else if (event.kind === 'DAY_CLEARED' || event.kind === 'MOCK_SUBMIT') {
      playOfflineSfx('day_cleared', sfxEnabled);
    }

    if (sakugaEnabled) {
      set({ lastEvent: event });
    }
  },
}));
