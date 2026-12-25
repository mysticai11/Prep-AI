import { create } from 'zustand';
import { getPref, setPref } from '../db/repository';
import { playOfflineSfx, prewarmOfflineSfx } from '../core/native/sfxAndPdf';

export type SakugaEvent =
  | { kind: 'BLOCK_DONE'; nonce: number; originY?: number }
  | { kind: 'START_FOCUS'; nonce: number }
  | { kind: 'TAB_WIPE'; nonce: number; direction: 1 | -1 }
  | { kind: 'DAY_CLEARED'; nonce: number; dayNumber: number }
  | { kind: 'FINAL_5M'; nonce: number }
  | { kind: 'CORRECT_HIT'; nonce: number; originY?: number }
  | { kind: 'WRONG_HIT'; nonce: number; originY?: number }
  | { kind: 'CARD_PROMOTE'; nonce: number }
  | { kind: 'MOCK_SUBMIT'; nonce: number };

interface SakugaState {
  reducedMotion: boolean;
  sfxEnabled: boolean;
  zenDimActive: boolean;
  lastEvent: SakugaEvent | null;

  hydratePrefs: () => void;
  setReducedMotion: (v: boolean) => void;
  setSfxEnabled: (v: boolean) => void;
  setZenDimActive: (v: boolean) => void;
  trigger: (event: SakugaEvent) => void;
}

export const useSakugaStore = create<SakugaState>((set, get) => ({
  reducedMotion: false,
  sfxEnabled: false, // OFF by default per AGENTS.md
  zenDimActive: false,
  lastEvent: null,

  hydratePrefs: () => {
    try {
      const rm = getPref('reduced_motion', '0') === '1';
      const sfx = getPref('sfx_enabled', '0') === '1';
      if (sfx) prewarmOfflineSfx();
      set({ reducedMotion: rm, sfxEnabled: sfx });
    } catch {
      // ignore on test/web init
    }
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
    const { sfxEnabled } = get();
    if (event.kind === 'BLOCK_DONE' || event.kind === 'CORRECT_HIT') {
      playOfflineSfx('ink_snap', sfxEnabled);
    } else if (event.kind === 'START_FOCUS' || event.kind === 'CARD_PROMOTE') {
      playOfflineSfx('ignition_click', sfxEnabled);
    } else if (event.kind === 'TAB_WIPE') {
      playOfflineSfx('paper_flick', sfxEnabled);
    } else if (event.kind === 'FINAL_5M' || event.kind === 'WRONG_HIT') {
      playOfflineSfx('focus_chime', sfxEnabled);
    } else if (event.kind === 'DAY_CLEARED' || event.kind === 'MOCK_SUBMIT') {
      playOfflineSfx('day_cleared', sfxEnabled);
    }

    set({ lastEvent: event });
  },
}));
