import { create } from 'zustand';
import { getPref, setPref } from '../db/repository';
import { playOfflineSfx, prewarmOfflineSfx } from '../core/native/sfxAndPdf';

export interface SakugaRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type SakugaEvent =
  | { kind: 'BLOCK_DONE'; nonce: number; originY?: number; rect?: SakugaRect }
  | { kind: 'START_FLIGHT'; nonce: number; text: string; rect: SakugaRect }
  | { kind: 'START_FOCUS'; nonce: number }
  | { kind: 'TAB_WIPE'; nonce: number; direction: 1 | -1 }
  | { kind: 'DAY_CLEARED'; nonce: number; dayNumber: number }
  | { kind: 'FINAL_5M'; nonce: number }
  | { kind: 'CORRECT_HIT'; nonce: number; originY?: number }
  | { kind: 'WRONG_HIT'; nonce: number; originY?: number }
  | { kind: 'CARD_PROMOTE'; nonce: number }
  | { kind: 'MOCK_SUBMIT'; nonce: number };

interface SakugaState {
  sakugaEnabled: boolean;
  reducedMotion: boolean;
  sfxEnabled: boolean;
  zenDimActive: boolean;
  lastEvent: SakugaEvent | null;

  hydratePrefs: () => void;
  setSakugaEnabled: (v: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  setSfxEnabled: (v: boolean) => void;
  setZenDimActive: (v: boolean) => void;
  trigger: (event: SakugaEvent) => void;
}

export const useSakugaStore = create<SakugaState>((set, get) => ({
  sakugaEnabled: true, // ON by default for Flagship v6 (honors Reduced Motion & Zen dim)
  reducedMotion: false,
  sfxEnabled: false, // OFF by default
  zenDimActive: false,
  lastEvent: null,

  hydratePrefs: () => {
    try {
      const sk = getPref('sakuga_enabled', '1') === '1';
      const rm = getPref('reduced_motion', '0') === '1';
      const sfx = getPref('sfx_enabled', '0') === '1';
      if (sfx) prewarmOfflineSfx();
      set({ sakugaEnabled: sk, reducedMotion: rm, sfxEnabled: sfx });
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
