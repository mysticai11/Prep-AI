import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, Check, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import {
  JAN_2027_WEEK_PRESETS,
  parseWeeklyImportJson,
} from '../../core/weekly/weeklyImport';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

function formatShortDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const day = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mon = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${day}, ${d} ${mon}`;
}

export function WeeklyImportSheet({
  visible,
  accent,
  onClose,
  onSaved,
}: {
  visible: boolean;
  accent: string;
  onClose: () => void;
  onSaved?: (summary: { dayCount: number; cardCount: number }) => void;
}) {
  const t = useTokens();
  const importWeek = useWeeklyStore((s) => s.importWeek);

  const [rawText, setRawText] = useState('');
  const [keepDone, setKeepDone] = useState(true);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseWeeklyImportJson(rawText);
  }, [rawText]);

  const previewRows = useMemo(() => {
    if (!parsed || !parsed.ok) return [];
    return Object.entries(parsed.payload.days)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateIso, cards]) => ({
        dateIso,
        label: formatShortDate(dateIso),
        count: cards.length,
        mins: cards.reduce((sum, c) => sum + (c.mins ?? 45), 0),
      }));
  }, [parsed]);

  const handleLoadPreset = (index: number) => {
    const preset = JAN_2027_WEEK_PRESETS[index];
    if (!preset) return;
    triggerHaptic('selection');
    setRawText(JSON.stringify(preset.payload, null, 2));
  };

  const handleSave = () => {
    if (!parsed || !parsed.ok) {
      showKuonAlert(
        'Cannot import yet',
        parsed?.error ?? 'Paste valid weekly plan JSON first.',
      );
      return;
    }
    const res = importWeek(parsed.payload, { keepDone });
    triggerHaptic('success');
    onSaved?.(res);
    setRawText('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bgPaper }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.borderHairline }]}>
            <Text style={[styles.title, { color: t.inkPrimary }]}>Import Week</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close import week"
              style={styles.closeBtn}
            >
              <X size={20} color={t.inkSecondary} strokeWidth={2} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.label, { color: t.inkSecondary }]}>Weekly plan JSON</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetRow}
            >
              {JAN_2027_WEEK_PRESETS.map((preset, idx) => (
                <Pressable
                  key={preset.id}
                  onPress={() => handleLoadPreset(idx)}
                  accessibilityRole="button"
                  style={[styles.samplePill, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}
                >
                  <Text style={[styles.sampleText, { color: t.inkPrimary }]}>
                    {preset.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <TextInput
              value={rawText}
              onChangeText={setRawText}
              multiline
              placeholder={'{\n  "weekStart": "2027-01-01",\n  "days": { ... }\n}'}
              placeholderTextColor={t.inkSecondary}
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.textarea,
                {
                  color: t.inkPrimary,
                  backgroundColor: t.bgSurface,
                  borderColor: parsed && !parsed.ok ? t.nowFill : t.borderHairline,
                },
              ]}
            />

            {parsed && !parsed.ok ? (
              <View style={[styles.errorBox, { backgroundColor: t.bgSurface, borderColor: t.nowFill }]}>
                <AlertCircle size={16} color={t.nowText} />
                <Text style={[styles.errorText, { color: t.nowText }]}>{parsed.error}</Text>
              </View>
            ) : null}

            <View style={[styles.toggleCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.toggleTitle, { color: t.inkPrimary }]}>
                  Keep already-Done cards
                </Text>
                <Text style={[styles.toggleSub, { color: t.inkSecondary }]}>
                  Completed cards stay untouched on overlapping dates.
                </Text>
              </View>
              <Switch
                value={keepDone}
                onValueChange={(v) => {
                  triggerHaptic('selection');
                  setKeepDone(v);
                }}
                trackColor={{ false: t.borderHairline, true: accent }}
                thumbColor={t.onFill}
              />
            </View>

            {previewRows.length > 0 ? (
              <View style={styles.previewWrap}>
                <Text style={[styles.label, { color: t.inkSecondary }]}>
                  Preview · {parsed?.ok ? parsed.dayCount : 0} days ·{' '}
                  {parsed?.ok ? parsed.cardCount : 0} cards
                </Text>
                <View style={[styles.previewCard, { backgroundColor: t.bgSurface, borderColor: t.borderHairline }]}>
                  {previewRows.map((row, idx) => (
                    <View
                      key={row.dateIso}
                      style={[
                        styles.previewRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.borderHairline },
                      ]}
                    >
                      <Text style={[styles.previewDate, { color: t.inkPrimary }]}>{row.label}</Text>
                      <Text style={[styles.previewMeta, { color: t.inkSecondary }]}>
                        {row.count} {row.count === 1 ? 'card' : 'cards'} · {row.mins}m
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Fixed keyboard-safe footer outside ScrollView */}
          <View style={[styles.footer, { backgroundColor: t.bgPaper, borderTopColor: t.borderHairline }]}>
            <Pressable
              onPress={handleSave}
              disabled={!parsed?.ok}
              accessibilityRole="button"
              accessibilityLabel="Import week"
              style={[
                styles.saveBtn,
                { backgroundColor: parsed?.ok ? accent : t.bgSubtle },
              ]}
            >
              <Check size={18} color={parsed?.ok ? t.onFill : t.inkSecondary} strokeWidth={2.4} />
              <Text
                style={[
                  styles.saveBtnText,
                  { color: parsed?.ok ? t.onFill : t.inkSecondary },
                ]}
              >
                Import Week
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    minHeight: 56,
    borderBottomWidth: 1,
  },
  title: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.3 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 24 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 2,
  },
  label: { fontFamily: FONTS.semibold, fontSize: 12 },
  samplePill: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleText: { fontFamily: FONTS.medium, fontSize: 12 },
  textarea: {
    minHeight: 180,
    maxHeight: 240,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    padding: 12,
    fontFamily: FONTS.mono,
    fontSize: 12,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  errorText: { flex: 1, fontFamily: FONTS.medium, fontSize: 12, lineHeight: 17 },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: 1,
  },
  toggleTextCol: { flex: 1, gap: 2 },
  toggleTitle: { fontFamily: FONTS.medium, fontSize: 14 },
  toggleSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  previewWrap: { gap: 8 },
  previewCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    minHeight: 42,
  },
  previewDate: { fontFamily: FONTS.medium, fontSize: 13 },
  previewMeta: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: {
    paddingHorizontal: GRID.outerMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
