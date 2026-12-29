import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MangaHalftoneBand } from './manga/MangaPrimitives';
import { OutlineButton, PrimaryButton } from './primitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../core/onboarding/onboardingGuard';
import {
  dismissKuonAlert,
  useDialogStore,
  type KuonDialogButton,
} from '../stores/useDialogStore';
import { useExamStore } from '../stores/useExamStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../theme/tokens';

/**
 * Global Kuon-branded Swiss-editorial modal dialog host.
 * Replaces every native Android Alert.alert so warnings, errors, and confirms
 * always honor the active Light / Midnight / AMOLED theme with zero system chrome.
 */
export function KuonDialogHost() {
  const t = useTokens();
  const dialog = useDialogStore((s) => s.dialog);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const profile = React.useMemo(
    () => parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm),
    [activeWs?.profile_json, activeWs?.typing_benchmark_wpm],
  );
  const isHer = Boolean(
    profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile),
  );
  const defaultVariant: 'action' | 'now' = isHer ? 'now' : 'action';

  const handlePress = (btn?: KuonDialogButton) => {
    dismissKuonAlert();
    if (btn?.onPress) {
      // Invoke after clearing state so chained alerts work cleanly
      btn.onPress();
    }
  };

  const handleBack = () => {
    if (!dialog) return;
    const cancelBtn = dialog.buttons.find((b) => b.style === 'cancel');
    handlePress(cancelBtn);
  };

  if (!dialog) return null;

  const isNow = dialog.tone === 'now';
  const topBarColor =
    dialog.tone === 'now'
      ? t.nowFill
      : dialog.tone === 'action'
        ? t.actionFill
        : t.fg;
  const eyebrowColor =
    dialog.tone === 'now'
      ? t.nowText
      : dialog.tone === 'action'
        ? t.actionText
        : t.inkMuted;
  const eyebrowText = isNow
    ? 'WARNING'
    : dialog.buttons.length > 1
      ? 'CONFIRM'
      : 'NOTICE';

  const backdropColor = t.scrim;

  const renderButtons = () => {
    const btns = dialog.buttons;

    if (btns.length === 1) {
      const only = btns[0];
      return (
        <PrimaryButton
          label={only.text}
          variant={isNow || only.style === 'destructive' ? 'now' : defaultVariant}
          onPress={() => handlePress(only)}
        />
      );
    }

    if (btns.length === 2) {
      const cancelBtn = btns.find((b) => b.style === 'cancel') ?? btns[0];
      const actionBtn = btns.find((b) => b !== cancelBtn) ?? btns[1];
      return (
        <View style={styles.row2}>
          <OutlineButton
            label={cancelBtn.text}
            height={GRID.ctaHeight}
            onPress={() => handlePress(cancelBtn)}
            style={styles.flex1}
          />
          <PrimaryButton
            label={actionBtn.text}
            variant={actionBtn.style === 'destructive' ? 'now' : defaultVariant}
            onPress={() => handlePress(actionBtn)}
            style={styles.flex1}
          />
        </View>
      );
    }

    // 3+ buttons: stacked full-width so no label wraps or clips on narrow phones
    const sorted = [...btns].sort((a, b) => {
      const rank = (btn: KuonDialogButton) =>
        btn.style === 'destructive' ? 2 : btn.style === 'cancel' ? 1 : 0;
      return rank(a) - rank(b);
    });

    return (
      <View style={styles.stack}>
        {sorted.map((btn, idx) => {
          if (btn.style === 'destructive') {
            return (
              <OutlineButton
                key={`${btn.text}_${idx}`}
                label={btn.text}
                variant="now"
                height={GRID.touchMin}
                onPress={() => handlePress(btn)}
              />
            );
          }
          if (btn.style === 'cancel') {
            return (
              <OutlineButton
                key={`${btn.text}_${idx}`}
                label={btn.text}
                height={GRID.touchMin}
                onPress={() => handlePress(btn)}
              />
            );
          }
          return (
            <PrimaryButton
              key={`${btn.text}_${idx}`}
              label={btn.text}
              variant={idx === 0 ? 'action' : 'fg'}
              onPress={() => handlePress(btn)}
            />
          );
        })}
      </View>
    );
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleBack}
    >
      <View style={[styles.backdrop, { backgroundColor: backdropColor }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBack}
          accessibilityLabel="Dismiss dialog"
        />
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[
            styles.panel,
            {
              backgroundColor: t.bg,
              borderColor: t.fg,
            },
          ]}
        >
          <View style={[styles.topRule, { backgroundColor: topBarColor }]} />
          <MangaHalftoneBand
            color={topBarColor}
            height={6}
            rows={2}
            pitch={8}
            maxRadius={1.4}
            opacity={0.22}
          />
          <View style={styles.content}>
            <Text style={[TYPE.label, { color: eyebrowColor }]}>{eyebrowText}</Text>
            <Text style={[styles.dialogTitle, { color: t.fg, marginTop: 6 }]}>{dialog.title}</Text>
            {dialog.message ? (
              <Text style={[TYPE.bodyMuted, { color: t.inkMuted, marginTop: 10 }]}>
                {dialog.message}
              </Text>
            ) : null}
            <View style={styles.actions}>{renderButtons()}</View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  panel: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.none,
    borderWidth: 2,
    overflow: 'hidden',
  },
  dialogTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  topRule: {
    height: 4,
    width: '100%',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  actions: {
    marginTop: 22,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  stack: {
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
});
