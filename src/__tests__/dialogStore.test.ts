import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dismissKuonAlert,
  inferDialogTone,
  showKuonAlert,
  useDialogStore,
} from '../stores/useDialogStore';

describe('useDialogStore & Kuon alert tone inference', () => {
  beforeEach(() => {
    dismissKuonAlert();
  });

  it('infers now (Rose) tone when any button is destructive', () => {
    expect(
      inferDialogTone('Rebuild plan?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Rebuild', style: 'destructive' },
      ]),
    ).toBe('now');
  });

  it('infers now (Rose) tone for error, invalid, failed, or delete titles', () => {
    expect(inferDialogTone('Invalid date', [])).toBe('now');
    expect(inferDialogTone('Restore failed', [])).toBe('now');
    expect(inferDialogTone('Could not open PDF', [])).toBe('now');
    expect(inferDialogTone('Delete custom topic?', [])).toBe('now');
    expect(inferDialogTone('Title required', [])).toBe('now');
  });

  it('infers action (Cobalt) tone for neutral info or confirmation titles', () => {
    expect(inferDialogTone('Backup ready', [{ text: 'OK' }])).toBe('action');
    expect(inferDialogTone('Restored', [{ text: 'OK' }])).toBe('action');
    expect(
      inferDialogTone('Open study PDF', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open', style: 'default' },
      ]),
    ).toBe('action');
  });

  it('defaults to a single OK button when buttons are omitted', () => {
    showKuonAlert('Backup ready', 'Saved locally.');
    const state = useDialogStore.getState().dialog;
    expect(state).not.toBeNull();
    expect(state?.title).toBe('Backup ready');
    expect(state?.message).toBe('Saved locally.');
    expect(state?.tone).toBe('action');
    expect(state?.buttons).toEqual([{ text: 'OK', style: 'default' }]);
  });

  it('respects explicit tone override and preserves button callbacks', () => {
    const onConfirm = vi.fn();
    showKuonAlert(
      'Custom notice',
      'Body copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Proceed', style: 'default', onPress: onConfirm },
      ],
      'now',
    );
    const state = useDialogStore.getState().dialog;
    expect(state?.tone).toBe('now');
    expect(state?.buttons[1]?.onPress).toBe(onConfirm);
  });

  it('clears dialog state cleanly on dismiss', () => {
    showKuonAlert('Invalid WPM', 'Enter 1–300.');
    expect(useDialogStore.getState().dialog).not.toBeNull();
    dismissKuonAlert();
    expect(useDialogStore.getState().dialog).toBeNull();
  });
});
