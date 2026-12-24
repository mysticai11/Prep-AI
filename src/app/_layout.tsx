import React, { useEffect } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from '@expo-google-fonts/ibm-plex-mono';
import { FocusOverlay } from '../components/FocusOverlay';
import { useCoreStore } from '../stores/useCoreStore';
import { useTimerStore } from '../stores/useTimerStore';
import { ThemeProvider, useTokens } from '../theme/ThemeProvider';
import { FONTS } from '../theme/tokens';

class StartupErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: '#0A0E10', padding: 24, justifyContent: 'center' }}>
          <Text style={{ color: '#FB7185', fontSize: 18, fontWeight: '600', marginBottom: 8 }}>
            ExamOS hit a startup error
          </Text>
          <ScrollView style={{ maxHeight: 360 }}>
            <Text selectable style={{ color: '#EEF2F5', fontSize: 13, lineHeight: 20 }}>
              {String(this.state.error.message || this.state.error)}
              {'\n\n'}
              {String(this.state.error.stack || '')}
            </Text>
          </ScrollView>
          <Pressable
            onPress={() => this.setState({ error: null })}
            style={{ marginTop: 18, backgroundColor: '#0F766E', padding: 14, borderRadius: 12, alignItems: 'center' }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

function RootShell() {
  const t = useTokens();
  const lastToast = useCoreStore((s) => s.lastToast);
  const lastDeferredTask = useCoreStore((s) => s.lastDeferredTask);
  const clearToast = useCoreStore((s) => s.clearToast);
  const undoLastDefer = useCoreStore((s) => s.undoLastDefer);
  const checkRunawayOnResume = useTimerStore((s) => s.checkRunawayOnResume);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') checkRunawayOnResume();
    });
    return () => sub.remove();
  }, [checkRunawayOnResume]);

  useEffect(() => {
    if (!lastToast) return;
    const id = setTimeout(clearToast, 3200);
    return () => clearTimeout(id);
  }, [lastToast, clearToast]);

  return (
    <View style={[styles.flex, { backgroundColor: t.canvas }]}>
      <StatusBar style={t.mode === 'DARK' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
      <FocusOverlay />
      {lastToast ? (
        <View style={[styles.toast, { backgroundColor: t.surface, borderColor: t.hairline }]}>
          <Pressable onPress={clearToast} style={styles.toastTextWrap}>
            <Text style={[styles.toastText, { color: t.text1 }]}>{lastToast}</Text>
          </Pressable>
          {lastDeferredTask ? (
            <Pressable
              onPress={undoLastDefer}
              hitSlop={8}
              style={[styles.undoBtn, { backgroundColor: t.accentSoft }]}
            >
              <Text style={[styles.undoText, { color: t.accent }]}>Undo</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  if (!fontsLoaded) return null;

  return (
    <StartupErrorBoundary>
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <ThemeProvider>
            <RootShell />
          </ThemeProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </StartupErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toast: {
    position: 'absolute',
    bottom: 82,
    left: 20,
    right: 20,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toastTextWrap: {
    flex: 1,
  },
  toastText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  undoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  undoText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
});
