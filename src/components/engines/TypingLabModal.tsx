import React, { useMemo, useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
import {
  Image,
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
import { triggerHaptic } from '../../core/native/haptics';
import { pickAndPersistTypingScreenshot } from '../../core/native/sfxAndPdf';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { AMOLED_SWISS, FONTS, GRID, TYPE } from '../../theme/tokens';

const SOURCE_PRESETS = ['Monkeytype', 'TypingClub', '10FastFingers', 'Other'] as const;

function formatLogDate(ms: number): string {
  const d = new Date(ms);
  const mon = d.toLocaleString('en-US', { month: 'short' });
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} · ${hh}:${mm}`;
}

export function TypingLabModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const logTypingSession = useExamStore((s) => s.logTypingSession);
  const typingSessions = useExamStore((s) => s.typingSessions);

  const [sourcePick, setSourcePick] = useState<(typeof SOURCE_PRESETS)[number]>('Monkeytype');
  const [customSource, setCustomSource] = useState('');
  const [mode, setMode] = useState<'1M' | '10M'>('1M');
  const [wpmText, setWpmText] = useState('');
  const [accText, setAccText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [failedUris, setFailedUris] = useState<Record<string, boolean>>({});

  const sortedHistory = useMemo(
    () => [...typingSessions].sort((a, b) => b.taken_at - a.taken_at),
    [typingSessions],
  );

  const handlePickScreenshot = async () => {
    const picked = await pickAndPersistTypingScreenshot();
    if (picked) {
      setScreenshotUri(picked.uri);
      triggerHaptic('light');
    }
  };

  const resetDraft = () => {
    setWpmText('');
    setAccText('');
    setNoteText('');
    setScreenshotUri(null);
    setCustomSource('');
  };

  const handleSave = () => {
    if (saving) return;
    const rawWpm = wpmText.trim();
    const rawAcc = accText.trim();
    const hasNumeric = rawWpm.length > 0 || rawAcc.length > 0;

    if (!hasNumeric && !screenshotUri) {
      showKuonAlert(
        'Nothing to save',
        'Enter WPM and accuracy, or attach a screenshot of your typing result.',
      );
      return;
    }

    let netWpm = 0;
    let accuracy = 0;

    if (hasNumeric) {
      const parsedWpm = Number(rawWpm);
      const parsedAcc = rawAcc.length > 0 ? Number(rawAcc) : NaN;
      if (!Number.isFinite(parsedWpm) || parsedWpm <= 0 || parsedWpm > 300) {
        showKuonAlert('Invalid WPM', 'Enter a Net WPM between 1 and 300.');
        return;
      }
      if (!Number.isFinite(parsedAcc) || parsedAcc < 0 || parsedAcc > 100) {
        showKuonAlert('Invalid accuracy', 'Enter an accuracy percentage between 0 and 100.');
        return;
      }
      netWpm = Number(parsedWpm.toFixed(1));
      accuracy = Number(parsedAcc.toFixed(1));
    }

    const site =
      sourcePick === 'Other' ? customSource.trim() || 'Other' : sourcePick;

    setSaving(true);
    try {
      logTypingSession({
        id: `typ_${Date.now()}`,
        taken_at: Date.now(),
        mode,
        strict_no_backspace: 0,
        net_wpm: netWpm,
        accuracy,
        weak_keys_json: '{}',
        eval_profile: 'JKSSB_JA',
        full_mistakes: 0,
        half_mistakes: 0,
        error_pct: 0,
        key_depressions: 0,
        source_site: site,
        screenshot_uri: screenshotUri,
        note: noteText.trim() || null,
      });
      triggerHaptic('success');
      resetDraft();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
          <View style={[styles.header, { borderBottomColor: t.rule }]}>
            <View style={styles.flex1}>
              <Text style={[TYPE.screenTitle, { color: t.text }]}>Typing Score Log</Text>
              <Text style={[TYPE.meta, { color: t.inkSecondary }]}>
                Save scores or screenshots from Monkeytype or any typing site
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Text style={[styles.btnText, { color: t.inkSecondary }]}>Close</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* Source Website Selector */}
            <View style={styles.section}>
              <Text style={[TYPE.meta, { color: t.inkSecondary }]}>Website / Source</Text>
              <View style={styles.pillRow}>
                {SOURCE_PRESETS.map((src) => {
                  const active = sourcePick === src;
                  return (
                    <Pressable
                      key={src}
                      onPress={() => setSourcePick(src)}
                      style={[
                        styles.pill,
                        {
                          borderColor: active ? t.ink : t.rule,
                          backgroundColor: active ? t.ink : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: active ? t.onInk : t.text },
                        ]}
                      >
                        {src}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {sourcePick === 'Other' ? (
                <TextInput
                  value={customSource}
                  onChangeText={setCustomSource}
                  placeholder="Site name (e.g. TypingMaster, Keybr)"
                  placeholderTextColor={t.inkSecondary}
                  style={[
                    styles.input,
                    { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                  ]}
                />
              ) : null}
            </View>

            {/* Duration Toggle */}
            <View style={styles.section}>
              <Text style={[TYPE.meta, { color: t.inkSecondary }]}>Test Length</Text>
              <View style={styles.pillRow}>
                {(
                  [
                    ['1M', 'Short (1m)'],
                    ['10M', 'Full (10m)'],
                  ] as const
                ).map(([val, label]) => {
                  const active = mode === val;
                  return (
                    <Pressable
                      key={val}
                      onPress={() => setMode(val)}
                      style={[
                        styles.pill,
                        {
                          borderColor: active ? t.ink : t.rule,
                          backgroundColor: active ? t.ink : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: active ? t.onInk : t.text },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Manual Numeric Inputs (Zero Fake Defaults) */}
            <View style={styles.row}>
              <View style={[styles.section, styles.flex1]}>
                <Text style={[TYPE.meta, { color: t.inkSecondary }]}>Net WPM</Text>
                <TextInput
                  value={wpmText}
                  onChangeText={setWpmText}
                  placeholder="e.g. 48"
                  placeholderTextColor={t.inkSecondary}
                  keyboardType="decimal-pad"
                  style={[
                    styles.numInput,
                    { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                  ]}
                />
              </View>
              <View style={[styles.section, styles.flex1]}>
                <Text style={[TYPE.meta, { color: t.inkSecondary }]}>Accuracy (%)</Text>
                <TextInput
                  value={accText}
                  onChangeText={setAccText}
                  placeholder="e.g. 96.5"
                  placeholderTextColor={t.inkSecondary}
                  keyboardType="decimal-pad"
                  style={[
                    styles.numInput,
                    { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                  ]}
                />
              </View>
            </View>

            {/* Optional Note */}
            <View style={styles.section}>
              <Text style={[TYPE.meta, { color: t.inkSecondary }]}>Note (optional)</Text>
              <TextInput
                value={noteText}
                onChangeText={setNoteText}
                placeholder="e.g. Wired USB keyboard, English 1k"
                placeholderTextColor={t.inkSecondary}
                style={[
                  styles.input,
                  { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                ]}
              />
            </View>

            {/* Screenshot Attach / Preview */}
            <View style={[styles.shotBox, { borderColor: t.rule, backgroundColor: t.wash }]}>
              <View style={styles.shotHeader}>
                <View style={styles.flex1}>
                  <Text style={[TYPE.meta, { color: t.text }]}>Result Screenshot</Text>
                  <Text style={[TYPE.meta, { color: t.inkSecondary }]}>
                    {screenshotUri
                      ? 'Saved inside app storage'
                      : 'Optional — you can also save screenshot only'}
                  </Text>
                </View>
                <Pressable
                  onPress={handlePickScreenshot}
                  style={[styles.pill, { borderColor: t.ink }]}
                >
                  <Text style={[styles.pillText, { color: t.ink }]}>
                    {screenshotUri ? 'Replace' : 'Attach'}
                  </Text>
                </Pressable>
              </View>

              {screenshotUri ? (
                <View style={styles.shotPreviewWrap}>
                  <Pressable onPress={() => setPreviewUri(screenshotUri)}>
                    {failedUris[screenshotUri] ? (
                      <View style={[styles.shotPreview, { borderColor: t.rule, alignItems: 'center', justifyContent: 'center' }]}>
                        <Text style={[TYPE.meta, { color: t.inkMuted }]}>Screenshot unavailable</Text>
                      </View>
                    ) : (
                      <Image
                        source={{ uri: screenshotUri }}
                        style={[styles.shotPreview, { borderColor: t.rule }]}
                        resizeMode="cover"
                        onError={() => setFailedUris((prev) => ({ ...prev, [screenshotUri]: true }))}
                      />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => setScreenshotUri(null)}
                    style={[styles.removeShotBtn, { borderColor: t.rose }]}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.rose }}>
                      Remove screenshot
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Save Button */}
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={[styles.saveBtn, { backgroundColor: t.ink, opacity: saving ? 0.6 : 1 }]}
            >
              <Text style={[styles.saveText, { color: t.onInk }]}>Save Typing Score</Text>
            </Pressable>

            {/* History List */}
            <View style={[styles.historyHeader, { borderTopColor: t.rule }]}>
              <Text style={[TYPE.label, { color: t.inkSecondary }]}>
                SAVED TYPING LOGS ({sortedHistory.length})
              </Text>
            </View>

            {sortedHistory.length === 0 ? (
              <Text style={[TYPE.body, { color: t.inkSecondary }]}>
                No typing scores saved yet. Log your latest result or attach a screenshot above.
              </Text>
            ) : (
              sortedHistory.map((row) => {
                const isShotOnly = row.net_wpm <= 0;
                return (
                  <View
                    key={row.id}
                    style={[styles.histRow, { borderBottomColor: t.rule }]}
                  >
                    <View style={styles.flex1}>
                      <Text style={[styles.histScore, { color: t.text }]}>
                        {isShotOnly
                          ? 'Screenshot saved'
                          : `${row.net_wpm} WPM · ${row.accuracy}%`}
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkSecondary, marginTop: 2 }]}>
                        {(row.source_site || 'Manual log')} · {row.mode} · {formatLogDate(row.taken_at)}
                      </Text>
                      {row.note ? (
                        <Text style={[TYPE.body, { color: t.text, marginTop: 3 }]}>
                          {row.note}
                        </Text>
                      ) : null}
                    </View>
                    {row.screenshot_uri ? (
                      <Pressable
                        onPress={() => setPreviewUri(row.screenshot_uri ?? null)}
                        accessibilityRole="button"
                        accessibilityLabel="View saved typing screenshot"
                      >
                        {failedUris[row.screenshot_uri] ? (
                          <View style={[styles.histThumb, { borderColor: t.rule, alignItems: 'center', justifyContent: 'center' }]}>
                            <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 10, textAlign: 'center' }]}>N/A</Text>
                          </View>
                        ) : (
                          <Image
                            source={{ uri: row.screenshot_uri }}
                            style={[styles.histThumb, { borderColor: t.rule }]}
                            resizeMode="cover"
                            onError={() =>
                              setFailedUris((prev) => ({ ...prev, [row.screenshot_uri!]: true }))
                            }
                          />
                        )}
                      </Pressable>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>

      {/* Full-Screen Screenshot Preview */}
      <Modal
        visible={previewUri !== null}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <SafeAreaView style={[styles.previewRoot, { backgroundColor: AMOLED_SWISS.bg }]}>
          <View style={styles.previewHeader}>
            <Pressable
              onPress={() => setPreviewUri(null)}
              style={[styles.previewClose, { borderColor: AMOLED_SWISS.fg }]}
            >
              <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: AMOLED_SWISS.fg }}>
                Close
              </Text>
            </Pressable>
          </View>
          {previewUri ? (
            failedUris[previewUri] ? (
              <View style={[styles.previewImage, { alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={[TYPE.body, { color: AMOLED_SWISS.fg }]}>Screenshot unavailable</Text>
              </View>
            ) : (
              <Image
                source={{ uri: previewUri }}
                style={styles.previewImage}
                resizeMode="contain"
                onError={() => setFailedUris((prev) => ({ ...prev, [previewUri]: true }))}
              />
            )
          ) : null}
        </SafeAreaView>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: GRID.ruleThick,
    gap: 12,
  },
  closeBtn: { paddingVertical: 6, paddingHorizontal: 10 },
  btnText: { fontFamily: FONTS.bold, fontSize: 13 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  section: { gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    borderWidth: GRID.ruleThick,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillText: { fontFamily: FONTS.bold, fontSize: 12 },
  input: {
    borderWidth: GRID.ruleThick,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  numInput: {
    borderWidth: GRID.ruleThick,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.bold,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  shotBox: {
    borderWidth: GRID.ruleThick,
    padding: 12,
    gap: 10,
  },
  shotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  shotPreviewWrap: { gap: 8 },
  shotPreview: {
    width: '100%',
    height: 160,
    borderWidth: GRID.ruleThick,
  },
  removeShotBtn: {
    alignSelf: 'flex-start',
    borderWidth: GRID.ruleThick,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  saveBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: FONTS.bold, fontSize: 14 },
  historyHeader: {
    borderTopWidth: GRID.ruleThick,
    paddingTop: 14,
    marginTop: 4,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: GRID.ruleThick,
  },
  histScore: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  histThumb: {
    width: 64,
    height: 64,
    borderWidth: GRID.ruleThick,
  },
  previewRoot: { flex: 1 },
  previewHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'flex-end',
  },
  previewClose: {
    borderWidth: GRID.ruleThick,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
});
