import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AnekLatin_400Regular,
  AnekLatin_500Medium,
  AnekLatin_600SemiBold,
  AnekLatin_700Bold,
  useFonts,
} from '@expo-google-fonts/anek-latin';
import {
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
} from '@expo-google-fonts/ibm-plex-mono';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SakugaOverlay } from '../components/SakugaOverlay';
import { useExamStore } from '../stores/useExamStore';
import { useSakugaStore } from '../stores/useSakugaStore';
import { ThemeProvider, useTokens } from '../theme/ThemeProvider';
import { FONTS, getSwissTokens, RADIUS } from '../theme/tokens';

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
      return (
        <View style={errStyles.wrap}>
          <Text style={errStyles.title}>Kuon hit a startup error</Text>
          <Text style={errStyles.msg}>{this.state.error.message}</Text>
          <Pressable onPress={() => this.setState({ error: null })} style={errStyles.btn}>
            <Text style={errStyles.btnText}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const errStyles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0B0F2A', padding: 24, justifyContent: 'center', gap: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#FF8FB3' },
  msg: { fontSize: 13, color: '#F2F3FF', lineHeight: 20 },
  btn: { backgroundColor: '#2B3FCB', paddingVertical: 14, borderRadius: 24, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});

function RootShell() {
  const t = useTokens();
  const toastMessage = useExamStore((s) => s.toastMessage);
  const lastUndoPush = useExamStore((s) => s.lastUndoPush);
  const clearToast = useExamStore((s) => s.clearToast);
  const undoLastPush = useExamStore((s) => s.undoLastPush);

  useEffect(() => {
    if (!toastMessage) return;
    const id = setTimeout(clearToast, 3400);
    return () => clearTimeout(id);
  }, [toastMessage, clearToast]);

  return (
    <View style={[styles.flex, { backgroundColor: t.paper }]}>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
      <SakugaOverlay />
      {toastMessage ? (
        <View style={[styles.toast, { backgroundColor: t.surface, borderColor: t.rule }]}>
          <Pressable onPress={clearToast} style={styles.flex}>
            <Text style={[styles.toastText, { color: t.text }]}>{toastMessage}</Text>
          </Pressable>
          {lastUndoPush ? (
            <Pressable
              onPress={undoLastPush}
              style={[styles.undoBtn, { backgroundColor: t.ctaBg }]}
              hitSlop={8}
            >
              <Text style={[styles.undoText, { color: t.ctaFg }]}>Undo</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    AnekLatin_400Regular,
    AnekLatin_500Medium,
    AnekLatin_600SemiBold,
    AnekLatin_700Bold,
    AnekLatinCondensed_700Bold: require('../../assets/fonts/AnekLatinCondensed_700Bold.ttf'),
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });

  const theme = useExamStore((s) => s.theme);
  const hydrated = useExamStore((s) => s.hydrated);
  const hydrate = useExamStore((s) => s.hydrate);
  const hydrateSakuga = useSakugaStore((s) => s.hydratePrefs);

  useEffect(() => {
    hydrate();
    hydrateSakuga();
  }, [hydrate, hydrateSakuga]);

  if (!fontsLoaded || !hydrated) {
    const tokens = getSwissTokens(theme);
    return (
      <View
        style={[
          styles.flex,
          { backgroundColor: tokens.paper, alignItems: 'center', justifyContent: 'center', gap: 10 },
        ]}
      >
        <Text style={{ fontSize: 28, fontWeight: '800', letterSpacing: 2, color: tokens.rose }}>
          KUON
        </Text>
        <Text style={{ fontSize: 13, fontWeight: '600', color: tokens.soft }}>
          Loading your study plan…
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
  toast: {
    position: 'absolute',
    bottom: 78,
    left: 16,
    right: 16,
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toastText: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
  },
  undoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  undoText: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
  },
});
