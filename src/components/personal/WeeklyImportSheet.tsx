import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertCircle, Check, FileJson, X } from 'lucide-react-native';
import { triggerHaptic } from '../../core/native/haptics';
import {
  parseWeeklyImportJson,
  SAMPLE_WEEK_1_PAYLOAD,
} from '../../core/weekly/weeklyImport';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

function formatShortDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mon = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${day} ${d} ${mon}`;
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

  const handleLoadSample = () => {
    triggerHaptic('selection');
    setRawText(JSON.stringify(SAMPLE_WEEK_1_PAYLOAD, null, 2));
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
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <View style={[styles.header, { borderBottomColor: t.fg }]}>
          <View style={styles.headerLeft}>
            <FileJson size={18} color={accent} />
            <Text style={[styles.title, { color: t.fg }]}>IMPORT WEEK</Text>
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close import week"
            style={styles.closeBtn}
          >
            <X size={20} color={t.fg} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topRow}>
            <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
              WEEKLY PLAN JSON
            </Text>
            <Pressable
              onPress={handleLoadSample}
              accessibilityRole="button"
              accessibilityLabel="Load sample week 1"
              style={[
                styles.sampleBtn,
                { borderColor: t.controlOutline, backgroundColor: t.plane },
              ]}
            >
              <Text style={[styles.sampleBtnText, { color: t.fg }]}>
                Load Sample Week 1
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={rawText}
            onChangeText={setRawText}
            multiline
            placeholder={'{\n  "weekStart": "2027-01-01",\n  "days": { ... }\n}'}
            placeholderTextColor={t.inkMuted}
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.textarea,
              {
                color: t.fg,
                backgroundColor: t.plane,
                borderColor: parsed && !parsed.ok ? t.nowFill : t.controlOutline,
              },
            ]}
          />

          {parsed && !parsed.ok ? (
            <View
              style={[
                styles.errorBox,
                { borderColor: t.nowFill, backgroundColor: t.plane },
              ]}
            >
              <AlertCircle size={16} color={t.nowText} />
              <Text style={[styles.errorText, { color: t.nowText }]}>
                {parsed.error}
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.toggleRow,
              { borderColor: t.hairline, backgroundColor: t.plane },
            ]}
          >
            <View style={styles.toggleTextWrap}>
              <Text style={[styles.toggleTitle, { color: t.fg }]}>
                Keep already-Done cards
              </Text>
              <Text style={[styles.toggleSub, { color: t.inkMuted }]}>
                Completed cards stay untouched on overlapping dates.
              </Text>
            </View>
            <Switch
              value={keepDone}
              onValueChange={(v) => {
                triggerHaptic('selection');
                setKeepDone(v);
              }}
              trackColor={{ false: t.hairline, true: accent }}
              thumbColor={t.onFill}
            />
          </View>

          {previewRows.length > 0 ? (
            <View style={styles.previewWrap}>
              <Text style={[styles.sectionLabel, { color: t.inkMuted }]}>
                PREVIEW · {parsed?.ok ? parsed.dayCount : 0} DAYS ·{' '}
                {parsed?.ok ? parsed.cardCount : 0} CARDS
              </Text>
              <View style={[styles.previewBox, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                {previewRows.map((row, idx) => (
                  <View
                    key={row.dateIso}
                    style={[
                      styles.previewRow,
                      idx > 0 && { borderTopWidth: GRID.ruleHair, borderTopColor: t.hairline },
                    ]}
                  >
                    <Text style={[styles.previewDate, { color: t.fg }]}>{row.label}</Text>
                    <Text style={[styles.previewMeta, { color: t.inkMuted }]}>
                      {row.count} {row.count === 1 ? 'card' : 'cards'} · {row.mins}m
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: t.hairline, backgroundColor: t.bg }]}>
          <Pressable
            onPress={handleSave}
            disabled={!parsed?.ok}
            accessibilityRole="button"
            accessibilityLabel="Save week"
            style={[
              styles.saveBtn,
              {
                backgroundColor: parsed?.ok ? accent : t.hairline,
              },
            ]}
          >
            <Check size={18} color={parsed?.ok ? t.onFill : t.inkMuted} strokeWidth={2.4} />
            <Text
              style={[
                styles.saveBtnText,
                { color: parsed?.ok ? t.onFill : t.inkMuted },
              ]}
            >
              SAVE WEEK
            </Text>
          </Pressable>
        </View>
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
    paddingHorizontal: 16,
    minHeight: 52,
    borderBottomWidth: GRID.ruleThick,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FONTS.condensed, fontSize: 22, letterSpacing: 0.6 },
  closeBtn: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12, paddingBottom: 24 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionLabel: { ...TYPE.label, fontSize: 11, letterSpacing: 0.9 },
  sampleBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleBtnText: { fontFamily: FONTS.semibold, fontSize: 12 },
  textarea: {
    minHeight: 200,
    maxHeight: 280,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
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
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  errorText: { flex: 1, fontFamily: FONTS.medium, fontSize: 12, lineHeight: 17 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 12,
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
  },
  toggleTextWrap: { flex: 1, gap: 2 },
  toggleTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  toggleSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  previewWrap: { gap: 6 },
  previewBox: {
    borderWidth: GRID.ruleHair,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 42,
  },
  previewDate: { fontFamily: FONTS.semibold, fontSize: 13 },
  previewMeta: { fontFamily: FONTS.medium, fontSize: 12 },
  footer: {
    padding: 16,
    borderTopWidth: GRID.ruleHair,
  },
  saveBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { fontFamily: FONTS.bold, fontSize: 14, letterSpacing: 0.8 },
});
