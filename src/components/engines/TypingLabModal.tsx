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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, X } from 'lucide-react-native';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import { pickAndPersistTypingScreenshot } from '../../core/native/sfxAndPdf';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { AMOLED_SWISS, FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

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
  const insets = useSafeAreaInsets();
  const logTypingSession = useExamStore((s) => s.logTypingSession);
  const deleteTypingSession = useExamStore((s) => s.deleteTypingSession);
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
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
        eval_profile: activeWorkspaceId.includes('ssc')
          ? 'SSC_DEST'
          : activeWorkspaceId.includes('chsl')
            ? 'CHSL_LDC'
            : undefined,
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
        <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.flex1}>
              <Text style={[styles.mastheadTitle, { color: t.fg }]}>TYPING SCORE LOG</Text>
              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Save scores or screenshots from any typing site
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close typing log"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={t.actionFill} height={8} rows={2} opacity={0.18} />

          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(insets.bottom, 24) + 16 },
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {/* Source Website Selector */}
            <View style={styles.section}>
              <Text style={[styles.secLabel, { color: t.inkMuted }]}>WEBSITE / SOURCE</Text>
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
                          borderColor: active ? t.actionFill : t.fg,
                          backgroundColor: active ? t.actionFill : t.plane,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: active ? t.onFill : t.fg },
                        ]}
                      >
                        {src.toUpperCase()}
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
                  placeholderTextColor={t.inkMuted}
                  style={[
                    styles.input,
                    { borderColor: t.fg, color: t.fg, backgroundColor: t.plane },
                  ]}
                />
              ) : null}
            </View>

            {/* Duration Toggle */}
            <View style={styles.section}>
              <Text style={[styles.secLabel, { color: t.inkMuted }]}>TEST LENGTH</Text>
              <View style={styles.pillRow}>
                {(
                  [
                    ['1M', 'SHORT (1M)'],
                    ['10M', 'FULL (10M)'],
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
                          borderColor: active ? t.actionFill : t.fg,
                          backgroundColor: active ? t.actionFill : t.plane,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: active ? t.onFill : t.fg },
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
                <Text style={[styles.secLabel, { color: t.inkMuted }]}>NET WPM</Text>
                <TextInput
                  value={wpmText}
                  onChangeText={setWpmText}
                  placeholder="e.g. 48"
                  placeholderTextColor={t.inkMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.numInput,
                    { borderColor: t.fg, color: t.fg, backgroundColor: t.plane },
                  ]}
                />
              </View>
              <View style={[styles.section, styles.flex1]}>
                <Text style={[styles.secLabel, { color: t.inkMuted }]}>ACCURACY (%)</Text>
                <TextInput
                  value={accText}
                  onChangeText={setAccText}
                  placeholder="e.g. 96.5"
                  placeholderTextColor={t.inkMuted}
                  keyboardType="decimal-pad"
                  style={[
                    styles.numInput,
                    { borderColor: t.fg, color: t.fg, backgroundColor: t.plane },
                  ]}
                />
              </View>
            </View>

            {/* Optional Note */}
            <View style={styles.section}>
              <Text style={[styles.secLabel, { color: t.inkMuted }]}>NOTE (OPTIONAL)</Text>
              <TextInput
                value={noteText}
                onChangeText={setNoteText}
                placeholder="e.g. Wired USB keyboard, English 1k"
                placeholderTextColor={t.inkMuted}
                style={[
                  styles.input,
                  { borderColor: t.fg, color: t.fg, backgroundColor: t.plane },
                ]}
              />
            </View>

            {/* Screenshot Attach / Preview */}
            <View style={[styles.shotBox, { borderColor: t.fg, backgroundColor: t.plane }]}>
              <View style={styles.shotHeader}>
                <View style={styles.flex1}>
                  <Text style={[styles.secLabel, { color: t.fg }]}>RESULT SCREENSHOT</Text>
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    {screenshotUri
                      ? 'Saved inside app storage'
                      : 'Optional — you can also save screenshot only'}
                  </Text>
                </View>
                <Pressable
                  onPress={handlePickScreenshot}
                  style={[styles.pill, { borderColor: t.actionFill, backgroundColor: t.bg }]}
                >
                  <Text style={[styles.pillText, { color: t.actionText }]}>
                    {screenshotUri ? 'REPLACE' : 'ATTACH'}
                  </Text>
                </Pressable>
              </View>

              {screenshotUri ? (
                <View style={styles.shotPreviewWrap}>
                  <Pressable onPress={() => setPreviewUri(screenshotUri)}>
                    {failedUris[screenshotUri] ? (
                      <View style={[styles.shotPreview, { borderColor: t.fg, alignItems: 'center', justifyContent: 'center' }]}>
                        <Text style={[TYPE.meta, { color: t.inkMuted }]}>Screenshot unavailable</Text>
                      </View>
                    ) : (
                      <Image
                        source={{ uri: screenshotUri }}
                        style={[styles.shotPreview, { borderColor: t.fg }]}
                        resizeMode="cover"
                        onError={() => setFailedUris((prev) => ({ ...prev, [screenshotUri]: true }))}
                      />
                    )}
                  </Pressable>
                  <Pressable
                    onPress={() => setScreenshotUri(null)}
                    style={[styles.removeShotBtn, { borderColor: t.nowFill }]}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: t.nowText, letterSpacing: 0.5 }}>
                      REMOVE SCREENSHOT
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Save Button */}
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={[styles.saveBtn, { backgroundColor: t.actionFill, opacity: saving ? 0.6 : 1 }]}
            >
              <Text style={[styles.saveText, { color: t.onFill }]}>SAVE TYPING SCORE</Text>
            </Pressable>

            {/* History List */}
            <View style={[styles.historyHeader, { borderTopColor: t.fg }]}>
              <Text style={[styles.secLabel, { color: t.inkMuted }]}>
                SAVED TYPING LOGS ({sortedHistory.length})
              </Text>
            </View>

            {sortedHistory.length === 0 ? (
              <Text style={[TYPE.body, { color: t.inkMuted }]}>
                No typing scores saved yet. Log your latest result or attach a screenshot above.
              </Text>
            ) : (
              sortedHistory.map((row) => {
                const isShotOnly = row.net_wpm <= 0;
                return (
                  <View
                    key={row.id}
                    style={[styles.histRow, { borderBottomColor: t.hairline }]}
                  >
                    <View style={styles.flex1}>
                      <Text style={[styles.histScore, { color: t.fg }]}>
                        {isShotOnly
                          ? 'Screenshot saved'
                          : `${row.net_wpm} WPM · ${row.accuracy}%`}
                      </Text>
                      <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                        {(row.source_site || 'Manual log')} · {row.mode} · {formatLogDate(row.taken_at)}
                      </Text>
                      {row.note ? (
                        <Text style={[TYPE.body, { color: t.fg, marginTop: 3 }]}>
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
                          <View style={[styles.histThumb, { borderColor: t.fg, alignItems: 'center', justifyContent: 'center' }]}>
                            <Text style={[TYPE.meta, { color: t.inkMuted, fontSize: 10, textAlign: 'center' }]}>N/A</Text>
                          </View>
                        ) : (
                          <Image
                            source={{ uri: row.screenshot_uri }}
                            style={[styles.histThumb, { borderColor: t.fg }]}
                            resizeMode="cover"
                            onError={() =>
                              setFailedUris((prev) => ({ ...prev, [row.screenshot_uri!]: true }))
                            }
                          />
                        )}
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() =>
                        showKuonAlert(
                          'Delete typing score?',
                          'This log entry will be removed.',
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => {
                                triggerHaptic('selection');
                                deleteTypingSession(row.id);
                              },
                            },
                          ],
                        )
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Delete typing score"
                      style={styles.delHistBtn}
                    >
                      <Trash2 size={18} color={t.nowText} strokeWidth={2} />
                    </Pressable>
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
              accessibilityRole="button"
              accessibilityLabel="Close screenshot preview"
              style={[styles.previewClose, { borderColor: AMOLED_SWISS.fg }]}
            >
              <X size={22} color={AMOLED_SWISS.fg} strokeWidth={2.2} />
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
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderBottomWidth: 2,
    gap: 12,
  },
  mastheadTitle: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  closeBtn: { width: GRID.touchMin, minHeight: GRID.touchMin, alignItems: 'center', justifyContent: 'center' },
  secLabel: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  body: { padding: GRID.outerMargin, gap: 14 },
  section: { gap: 6 },
  row: { flexDirection: 'row', gap: 10 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5 },
  input: {
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    paddingHorizontal: 12,
    minHeight: 48,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  numInput: {
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    paddingHorizontal: 12,
    minHeight: 50,
    fontFamily: FONTS.condensed,
    fontSize: 24,
    fontVariant: ['tabular-nums'],
  },
  shotBox: {
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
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
    borderWidth: 1.5,
  },
  removeShotBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    minHeight: 38,
    justifyContent: 'center',
  },
  saveBtn: {
    minHeight: 52,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: FONTS.condensed, fontSize: 20, letterSpacing: 1.0 },
  historyHeader: {
    borderTopWidth: 2,
    paddingTop: 14,
    marginTop: 4,
  },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  histScore: {
    fontFamily: FONTS.condensed,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  histThumb: {
    width: 56,
    height: 56,
    borderWidth: 1.5,
  },
  delHistBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRoot: { flex: 1 },
  previewHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'flex-end',
  },
  previewClose: {
    width: GRID.touchMin,
    height: GRID.touchMin,
    borderWidth: 1.5,
    borderRadius: RADIUS.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    flex: 1,
    width: '100%',
  },
});
