import { create } from 'zustand';

export interface KuonDialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export type KuonDialogTone = 'default' | 'action' | 'now';

export interface KuonDialogPayload {
  title: string;
  message?: string;
  tone: KuonDialogTone;
  buttons: KuonDialogButton[];
}

const WARNING_TITLE_RE =
  /\b(invalid|failed|error|could not|delete|remove|discard|reset|stop|abort|warning|required|no valid)\b/i;

export function inferDialogTone(
  title: string,
  buttons: readonly KuonDialogButton[],
): KuonDialogTone {
  if (buttons.some((b) => b.style === 'destructive')) return 'now';
  if (WARNING_TITLE_RE.test(title)) return 'now';
  return 'action';
}

interface DialogStoreState {
  dialog: KuonDialogPayload | null;
  show: (payload: KuonDialogPayload) => void;
  dismiss: () => void;
}

export const useDialogStore = create<DialogStoreState>((set) => ({
  dialog: null,
  show: (payload) => set({ dialog: payload }),
  dismiss: () => set({ dialog: null }),
}));

export function showKuonAlert(
  title: string,
  message?: string,
  buttons?: KuonDialogButton[],
  tone?: KuonDialogTone,
): void {
  const normalizedButtons: KuonDialogButton[] =
    buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' }];
  const resolvedTone = tone ?? inferDialogTone(title, normalizedButtons);
  useDialogStore.getState().show({
    title,
    message,
    tone: resolvedTone,
    buttons: normalizedButtons,
  });
}

export function dismissKuonAlert(): void {
  useDialogStore.getState().dismiss();
}
