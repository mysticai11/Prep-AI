import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import {
  aggregateWeakKeys,
  computeJkssbRelativeTyping,
  enforceTypingGuard,
  evaluateDestMistakes,
  evaluateTypingInput,
  synthesizeWeakKeyDrill,
  type TypingGuardMode,
} from '../../core/typing';
import { TYPING_PASSAGES_V4 } from '../../seeds/v4/typingPassagesV4';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

function KeepAwakeTyping() {
  useKeepAwake();
  return null;
}

type EvalProfile = 'JKSSB_JA' | 'SSC_DEST' | 'CHSL_LDC';

export function TypingLabModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const logTypingSession = useExamStore((s) => s.logTypingSession);
  const typingSessions = useExamStore((s) => s.typingSessions);

  const [evalProfile, setEvalProfile] = useState<EvalProfile>(
    activeWorkspaceId === 'ssc' ? 'SSC_DEST' : 'JKSSB_JA',
  );
  const [mode, setMode] = useState<'1M' | '10M'>('10M');
  const [guardMode, setGuardMode] = useState<TypingGuardMode>('JKSSB_WORD_LOCK');
  const [passageIdx, setPassageIdx] = useState(0);
  const [customPassage, setCustomPassage] = useState<string | null>(null);
  const [topperWpm, setTopperWpm] = useState('93');
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const weakKeyList = useMemo(() => aggregateWeakKeys(typingSessions), [typingSessions]);
  const basePassage = TYPING_PASSAGES_V4[passageIdx % TYPING_PASSAGES_V4.length];
  const passageText = customPassage ?? basePassage.text;
  const passageTitle = customPassage
    ? 'Synthesized Weak-Key Drill (Top 4 Errors)'
    : `${basePassage.title} (${basePassage.wordCount}w)`;
  const durationLimit = evalProfile === 'SSC_DEST' ? 900 : mode === '1M' ? 60 : 600;

  useEffect(() => {
    if (!visible) return;
    setTyped('');
    setStartedAt(null);
    setElapsedSec(0);
  }, [visible, mode, passageIdx, customPassage, evalProfile]);

  useEffect(() => {
    if (!visible || !startedAt) return;
    const id = setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      setElapsedSec(Math.min(durationLimit, sec));
    }, 500);
    return () => clearInterval(id);
  }, [visible, startedAt, durationLimit]);

  const confirmExit = useCallback(() => {
    if (typed.length === 0) {
      onClose();
      return;
    }
    Alert.alert('Exit typing run?', 'Your unsaved typing session will be discarded.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Exit', style: 'destructive', onPress: onClose },
    ]);
  }, [typed.length, onClose]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmExit();
      return true;
    });
    return () => sub.remove();
  }, [visible, confirmExit]);

  const telemetry = evaluateTypingInput({
    passage: passageText,
    typed,
    elapsedSeconds: Math.max(1, elapsedSec),
  });
  const jkssbEval = computeJkssbRelativeTyping(
    telemetry.netWpm,
    telemetry.accuracyPct,
    Number(topperWpm) || 93,
  );
  // Compare DEST only against the attempted prefix length during live typing so error% reflects accuracy realistically
  const attemptedWordCount = Math.max(1, typed.trim().split(/\s+/).filter(Boolean).length);
  const destSlice = useMemo(
    () => passageText.trim().split(/\s+/).slice(0, attemptedWordCount).join(' '),
    [passageText, attemptedWordCount],
  );
  const destEval = evaluateDestMistakes(destSlice, typed);

  const handleChangeText = (next: string) => {
    if (!startedAt && next.length > 0) setStartedAt(Date.now());
    const guarded = enforceTypingGuard(typed, next, guardMode);
    if (guarded === typed && next.length < typed.length && guardMode !== 'FREE') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    setTyped(guarded);
  };

  const handleSave = () => {
    logTypingSession({
      id: `typ_${Date.now()}`,
      taken_at: Date.now(),
      mode,
      strict_no_backspace: guardMode === 'FREE' ? 0 : 1,
      net_wpm: telemetry.netWpm,
      accuracy: telemetry.accuracyPct,
      weak_keys_json: JSON.stringify(telemetry.weakKeys),
      eval_profile: evalProfile,
      full_mistakes: destEval.fullMistakes,
      half_mistakes: destEval.halfMistakes,
      error_pct: destEval.errorPct,
      key_depressions: destEval.keyDepressions,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    onClose();
  };

  const remaining = Math.max(0, durationLimit - elapsedSec);
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={confirmExit}>
      {visible ? <KeepAwakeTyping /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
          <View style={[styles.header, { borderBottomColor: t.rule }]}>
            <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>Typing Test</Text>
            <Pressable onPress={confirmExit} style={styles.closeBtn} hitSlop={8}>
              <Text style={[styles.btnText, { color: t.soft }]}>Close</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* Profile Switcher */}
            <View style={styles.controlsRow}>
              {(
                [
                  { id: 'JKSSB_JA', label: 'JKSSB JA' },
                  { id: 'SSC_DEST', label: 'SSC DEST' },
                  { id: 'CHSL_LDC', label: 'CHSL LDC' },
                ] as const
              ).map((p) => {
                const active = evalProfile === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => setEvalProfile(p.id)}
                    style={[
                      styles.pill,
                      { borderColor: t.rule, backgroundColor: active ? t.ink : 'transparent' },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : t.text }]}>
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.controlsRow}>
              {evalProfile !== 'SSC_DEST' ? (
                <Pressable
                  onPress={() => setMode((m) => (m === '1M' ? '10M' : '1M'))}
                  style={[styles.pill, { borderColor: t.rule }]}
                >
                  <Text style={[styles.pillText, { color: t.text }]}>
                    {mode === '1M' ? '1m Sprint' : '10m Endurance'}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() =>
                  setGuardMode((g) =>
                    g === 'JKSSB_WORD_LOCK'
                      ? 'STRICT_NO_BS'
                      : g === 'STRICT_NO_BS'
                      ? 'FREE'
                      : 'JKSSB_WORD_LOCK',
                  )
                }
                style={[
                  styles.pill,
                  {
                    borderColor: guardMode !== 'FREE' ? t.rose : t.rule,
                    backgroundColor: guardMode !== 'FREE' ? t.rose : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: guardMode !== 'FREE' ? '#FFFFFF' : t.text }]}>
                  {guardMode === 'JKSSB_WORD_LOCK'
                    ? 'Word-Lock'
                    : guardMode === 'STRICT_NO_BS'
                    ? 'No-BS'
                    : 'Free Edit'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const synth = synthesizeWeakKeyDrill(weakKeyList, 90);
                  setCustomPassage(synth);
                }}
                style={[styles.pill, { borderColor: t.ink }]}
              >
                <Text style={[styles.pillText, { color: t.ink }]}>Practice weak keys</Text>
              </Pressable>
            </View>

            {evalProfile === 'JKSSB_JA' && typed.length > 10 && telemetry.accuracyPct < 90 ? (
              <View style={[styles.dqBanner, { borderColor: t.rose, backgroundColor: t.wash }]}>
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.rose }}>
                  Low accuracy warning: {telemetry.accuracyPct}% (need 90%+ for JKSSB)
                </Text>
              </View>
            ) : null}

            {/* KPI Strip */}
            <View style={[styles.kpiStrip, { borderColor: t.rule, backgroundColor: t.wash }]}>
              <View style={styles.kpiCell}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Net WPM</Text>
                <Text style={[styles.kpiVal, { color: t.text }]}>{telemetry.netWpm}</Text>
              </View>
              <View style={styles.kpiCell}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Accuracy</Text>
                <Text style={[styles.kpiVal, { color: telemetry.accuracyPct < 90 ? t.rose : t.ink }]}>
                  {telemetry.accuracyPct}%
                </Text>
              </View>
              <View style={styles.kpiCell}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                  {evalProfile === 'JKSSB_JA' ? `/${topperWpm}→20` : 'DEST Err%'}
                </Text>
                <Text style={[styles.kpiVal, { color: t.text }]}>
                  {evalProfile === 'JKSSB_JA'
                    ? jkssbEval.marksOutOf20.toFixed(1)
                    : `${destEval.errorPct}%`}
                </Text>
              </View>
              <View style={styles.kpiCell}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Left</Text>
                <Text style={[styles.kpiVal, { color: t.text }]}>{mm}:{ss}</Text>
              </View>
            </View>

            {evalProfile !== 'JKSSB_JA' ? (
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Full: {destEval.fullMistakes} · Half: {destEval.halfMistakes} · Keystrokes: {destEval.keyDepressions} · Gates: CPT ≤5% {destEval.passesCpt5 ? '✓' : '✗'} · LDC ≤7% {destEval.passesLdc7 ? '✓' : '✗'} · UR ≤20% {destEval.passesUr20 ? '✓' : '✗'}
              </Text>
            ) : (
              <View style={styles.topperRow}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Top speed (WPM):</Text>
                <TextInput
                  value={topperWpm}
                  onChangeText={setTopperWpm}
                  keyboardType="numeric"
                  style={[styles.topperInput, { borderColor: t.rule, color: t.text }]}
                />
              </View>
            )}

            {/* Passage Box */}
            <View style={[styles.passageBox, { borderColor: t.rule }]}>
              <View style={styles.passageHeader}>
                <Text style={[SWISS_TYPE.meta, { color: t.ink, flex: 1 }]}>{passageTitle}</Text>
                <Pressable
                  onPress={() => {
                    setCustomPassage(null);
                    setPassageIdx((i) => i + 1);
                  }}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.rose }}>
                    Next ({(passageIdx % TYPING_PASSAGES_V4.length) + 1}/{TYPING_PASSAGES_V4.length}) →
                  </Text>
                </Pressable>
              </View>
              <Text style={[SWISS_TYPE.body, { color: t.text, lineHeight: 22 }]}>{passageText}</Text>
            </View>

            <TextInput
              value={typed}
              onChangeText={handleChangeText}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              placeholder="Connect a wired USB OTG keyboard and start typing here..."
              placeholderTextColor={t.soft}
              style={[styles.inputBox, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
            />

            {weakKeyList.length > 0 ? (
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Historical weak keys: {weakKeyList.slice(0, 6).map((w) => `${w.key}(${w.count})`).join(' · ')}
              </Text>
            ) : null}

            <Pressable
              onPress={handleSave}
              disabled={typed.length < 15}
              style={[
                styles.saveBtn,
                { backgroundColor: typed.length < 15 ? t.line : t.donebg },
              ]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: typed.length < 15 ? t.soft : '#FFFFFF' }}>
                Save Typing Session
              </Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: RULE_WIDTH,
  },
  closeBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  btnText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  body: { padding: 14, gap: 12, paddingBottom: 36 },
  controlsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, minHeight: 34, justifyContent: 'center' },
  pillText: { fontFamily: ANEK_FONTS.bold, fontSize: 12 },
  dqBanner: { borderWidth: RULE_WIDTH, padding: 10 },
  kpiStrip: { flexDirection: 'row', borderWidth: RULE_WIDTH, paddingVertical: 10 },
  kpiCell: { flex: 1, alignItems: 'center', gap: 2 },
  kpiVal: { fontFamily: ANEK_FONTS.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  topperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topperInput: { borderWidth: RULE_WIDTH, width: 64, paddingHorizontal: 8, paddingVertical: 4, fontFamily: ANEK_FONTS.bold, textAlign: 'center' },
  passageBox: { borderWidth: RULE_WIDTH, padding: 12, gap: 8 },
  passageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  inputBox: { borderWidth: RULE_WIDTH, minHeight: 120, padding: 12, textAlignVertical: 'top', fontFamily: ANEK_FONTS.regular, fontSize: 15, lineHeight: 22 },
  saveBtn: { paddingVertical: 14, borderRadius: 24, alignItems: 'center' },
});
