import * as Haptics from 'expo-haptics';
import { useSakugaStore } from '../../stores/useSakugaStore';

export type HapticKind = 'selection' | 'light' | 'medium' | 'success';

/**
 * Central guarded haptics bridge honoring persisted hapticsEnabled preference.
 * Zero raw expo-haptics calls should live outside this module.
 */
export function triggerHaptic(kind: HapticKind): void {
  try {
    if (!useSakugaStore.getState().hapticsEnabled) return;
    if (kind === 'selection') {
      Haptics.selectionAsync().catch(() => undefined);
    } else if (kind === 'light') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } else if (kind === 'medium') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  } catch {
    // Ignore on web/test environments without haptic hardware
  }
}
