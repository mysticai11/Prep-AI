import React, { useEffect, useRef } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { runLiveSync } from '../core/liveSync/liveSyncClient';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SplashScreen from 'expo-splash-screen';
import {
  AnekLatin_400Regular,
  AnekLatin_500Medium,
  AnekLatin_600SemiBold,
  AnekLatin_700Bold,
  AnekLatin_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/anek-latin';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SakugaOverlay } from '../components/SakugaOverlay';
import { KuonDialogHost } from '../components/KuonDialogHost';
import { PersonalLaunchScreen } from '../components/onboarding/PersonalLaunchScreen';
import { Toast } from '../components/primitives';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
} from '../core/onboarding/onboardingGuard';
import { useExamStore } from '../stores/useExamStore';
import { useSakugaStore } from '../stores/useSakugaStore';
import { useWeeklyStore } from '../stores/useWeeklyStore';
import { ThemeProvider, useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, MIDNIGHT_SWISS, MOTION, RADIUS } from '../theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

class StartupErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      const t = MIDNIGHT_SWISS;
      const handleEmergencyExport = async () => {
        try {
          const raw = useExamStore.getState().exportBackupJson();
          const file = new FileSystem.File(
            FileSystem.Paths.cache,
            `kuon-emergency-backup-${Date.now()}.json`,
          );
          file.write(raw);
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(file.uri, {
              mimeType: 'application/json',
              dialogTitle: 'Export Kuon backup',
            });
          }
        } catch {
          // Safe fallback: keep recovery screen intact
        }
      };
      return (
        <View style={[errStyles.wrap, { backgroundColor: t.bg }]}>
          <Text style={[errStyles.title, { color: t.nowText }]}>KUON COULD NOT OPEN</Text>
          <Text style={[errStyles.msg, { color: t.fg }]}>
            Something went wrong while opening Kuon. Your data is still saved on this device.
          </Text>
          <Text style={[errStyles.tech, { color: t.inkMuted }]}>
            {this.state.error.message}
          </Text>
          <Pressable
            onPress={() => this.setState({ error: null })}
            accessibilityRole="button"
            style={[errStyles.btn, { backgroundColor: t.actionFill }]}
          >
            <Text style={[errStyles.btnText, { color: t.onFill }]}>TRY AGAIN</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              void handleEmergencyExport();
            }}
            accessibilityRole="button"
            style={[errStyles.outlineBtn, { borderColor: t.controlOutline }]}
          >
            <Text style={[errStyles.btnText, { color: t.fg }]}>EXPORT BACKUP</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const errStyles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    gap: 16,
    borderTopWidth: 3,
    borderTopColor: MIDNIGHT_SWISS.nowFill,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, letterSpacing: 1.0 },
  msg: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22 },
  tech: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  btn: {
    minHeight: GRID.ctaHeight,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  outlineBtn: {
    minHeight: GRID.ctaHeight,
    borderRadius: RADIUS.none,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  btnText: { fontFamily: FONTS.condensed, fontSize: 18, letterSpacing: 1.0 },
});

function RootShell() {
  const t = useTokens();
  const toastMessage = useExamStore((s) => s.toastMessage);
  const toastUndo = useExamStore((s) => s.toastUndo);
  const clearToast = useExamStore((s) => s.clearToast);
  const undoLastToastAction = useExamStore((s) => s.undoLastToastAction);
  const showSetupWizard = useExamStore((s) => s.showSetupWizard);
  const setupWizardCanDismiss = useExamStore((s) => s.setupWizardCanDismiss);
  const dismissSetupWizard = useExamStore((s) => s.dismissSetupWizard);
  const workspaces = useExamStore((s) => s.workspaces);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const isHer = React.useMemo(() => {
    const profile = parseWorkspaceProfile(activeWs?.profile_json, activeWs?.typing_benchmark_wpm);
    return Boolean(profile.personalRole === 'her_nursing' || isNursingWorkspaceProfile(profile));
  }, [activeWs?.profile_json, activeWs?.typing_benchmark_wpm]);
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      clearToast();
    }
  }, [pathname, clearToast]);

  useEffect(() => {
    if (!toastMessage) return;
    const ms = toastUndo ? 4200 : MOTION.toastMs;
    const id = setTimeout(clearToast, ms);
    return () => clearTimeout(id);
  }, [toastMessage, toastUndo, clearToast]);

  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
      <SakugaOverlay />
      <Toast
        message={toastMessage}
        actionLabel={toastUndo ? 'Undo' : undefined}
        onAction={toastUndo ? undoLastToastAction : undefined}
        onDismiss={clearToast}
        isHer={isHer}
      />
      <PersonalLaunchScreen
        visible={showSetupWizard}
        canDismiss={setupWizardCanDismiss}
        onClose={dismissSetupWizard}
      />
      <KuonDialogHost />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    AnekLatin_400Regular,
    AnekLatin_500Medium,
    AnekLatin_600SemiBold,
    AnekLatin_700Bold,
    AnekLatin_800ExtraBold,
    AnekLatinCondensed_700Bold: require('../../assets/fonts/AnekLatinCondensed_700Bold.ttf'),
    IBMPlexMono_400Regular,
  });

  const theme = useExamStore((s) => s.theme);
  const hydrated = useExamStore((s) => s.hydrated);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const hydrate = useExamStore((s) => s.hydrate);
  const hydrateSakuga = useSakugaStore((s) => s.hydratePrefs);

  useEffect(() => {
    hydrate();
    hydrateSakuga();
  }, [hydrate, hydrateSakuga]);

  useEffect(() => {
    if (!hydrated) return;
    useWeeklyStore.getState().hydrateForWorkspace(activeWorkspaceId);
    const syncNow = () => {
      void runLiveSync({
        force: false,
        onPack: (pack) => {
          if (pack.syllabusUpdates && pack.syllabusUpdates.length > 0) {
            useExamStore.getState().applyLiveSyllabusUpdates(pack.syllabusUpdates);
          }
        },
      });
    };
    syncNow();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });
    return () => sub.remove();
  }, [hydrated, activeWorkspaceId]);

  useEffect(() => {
    if (fontsLoaded && hydrated) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated) {
    // Matches Android native splash background (#0B0F2A) to eliminate cold-start flash
    return (
      <View
        style={[
          styles.flex,
          {
            backgroundColor: MIDNIGHT_SWISS.bg,
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <StatusBar style="light" />
        <Text
          style={
            fontsLoaded
              ? {
                  fontFamily: FONTS.condensed,
                  fontSize: 40,
                  letterSpacing: 4,
                  color: MIDNIGHT_SWISS.fg,
                }
              : {
                  fontSize: 36,
                  fontWeight: '800',
                  letterSpacing: 4,
                  color: MIDNIGHT_SWISS.fg,
                }
          }
        >
          KUON
        </Text>
      </View>
    );
  }

  return (
    <StartupErrorBoundary>
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <ThemeProvider mode={theme}>
            <RootShell />
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </StartupErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
