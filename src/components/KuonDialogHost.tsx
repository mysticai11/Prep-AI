import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { FONTS, GRID, RADIUS } from '../theme/tokens';

/**
 * Warm Japanese stationery modal dialog host (zero harsh black cages, sentence-case).
 * Replaces every native Alert.alert across the app.
 */
export function KuonDialogHost() {
  const t = useTokens();
  const dialog = useDialogStore((s) => s.dialog);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const isHer = React.useMemo(() => {
    const profile = parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm);
    return Boolean(profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile));
  }, [activeWs?.profile_json, activeWs?.typing_benchmark_wpm]);

  const handlePress = (btn?: KuonDialogButton) => {
    dismissKuonAlert();
    if (btn?.onPress) btn.onPress();
  };

  const handleBack = () => {
    if (!dialog) return;
    const cancelBtn = dialog.buttons.find((b) => b.style === 'cancel');
    handlePress(cancelBtn);
  };

  if (!dialog) return null;

  const isNow = dialog.tone === 'now';
  const defaultFill = isHer ? t.nowFill : t.actionFill;

  const renderBtn = (btn: KuonDialogButton, idx: number, flex: boolean) => {
    const isCancel = btn.style === 'cancel';
    const isDestructive = btn.style === 'destructive';
    const bg = isCancel
      ? t.wash
      : isDestructive || isNow
        ? t.nowFill
        : defaultFill;
    const color = isCancel ? t.fg : t.onFill;
    return (
      <Pressable
        key={`${btn.text}_${idx}`}
        onPress={() => handlePress(btn)}
        accessibilityRole="button"
        style={[
          styles.btn,
          flex ? styles.flex1 : null,
          { backgroundColor: bg },
        ]}
      >
        <Text style={[styles.btnText, { color }]}>{btn.text}</Text>
      </Pressable>
    );
  };

  const renderButtons = () => {
    const btns = dialog.buttons;
    if (btns.length === 1) {
      return renderBtn(btns[0], 0, false);
    }
    if (btns.length === 2) {
      const cancelBtn = btns.find((b) => b.style === 'cancel') ?? btns[0];
      const actionBtn = btns.find((b) => b !== cancelBtn) ?? btns[1];
      return (
        <View style={styles.row2}>
          {renderBtn(cancelBtn, 0, true)}
          {renderBtn(actionBtn, 1, true)}
        </View>
      );
    }
    const sorted = [...btns].sort((a, b) => {
      const rank = (btn: KuonDialogButton) =>
        btn.style === 'destructive' ? 2 : btn.style === 'cancel' ? 1 : 0;
      return rank(a) - rank(b);
    });
    return <View style={styles.stack}>{sorted.map((b, i) => renderBtn(b, i, false))}</View>;
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleBack}
    >
      <View style={[styles.backdrop, { backgroundColor: t.scrim }]}>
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
            { backgroundColor: t.plane, borderColor: t.hairline },
          ]}
        >
          <Text style={[styles.title, { color: t.fg }]}>{dialog.title}</Text>
          {dialog.message ? (
            <Text style={[styles.message, { color: t.inkMuted }]}>{dialog.message}</Text>
          ) : null}
          <View style={styles.actions}>{renderButtons()}</View>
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
    paddingHorizontal: 24,
  },
  panel: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 18,
    borderWidth: 1,
    padding: 22,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 19,
    lineHeight: 24,
  },
  message: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  actions: {
    marginTop: 22,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  stack: {
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  btn: {
    minHeight: GRID.touchMin,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnText: {
    fontFamily: FONTS.semibold,
    fontSize: 15,
  },
});
