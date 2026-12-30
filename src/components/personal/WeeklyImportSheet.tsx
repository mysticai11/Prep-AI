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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, Check, ChevronDown, ChevronUp, X } from 'lucide-react-native';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import { addDays, diffDays } from '../../core/time/studyDate';
import type { StudyDate } from '../../types/schema';
import type { WeeklyImportPayload } from '../../core/weekly/types';
import { getCachedLivePack } from '../../core/liveSync/liveSyncClient';
import {
  JAN_2027_WEEK_PRESETS,
  parseWeeklyImportJson,
} from '../../core/weekly/weeklyImport';
import {
  buildNursingAtomicTopicId,
  cleanNursingTopicTitle,
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { useExamStore } from '../../stores/useExamStore';
import { useWeeklyStore } from '../../stores/useWeeklyStore';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

function buildNursingSampleWeek(
  weekMondayIso: string,
  semester: NursingSemesterNumber = 3,
): WeeklyImportPayload {
  const semSeed = getNursingSemesterSeed(semester);
  const picks: Array<{ subject: string; title: string; mins: number; topicId: string; note: string }> = [];
  for (const course of semSeed.courses) {
    const unit = course.units[0];
    if (!unit) continue;
    const raw = unit.topics[0] ?? unit.title;
    picks.push({
      subject: course.shortLabel,
      title: cleanNursingTopicTitle(raw.trim()),
      mins: 45,
      topicId: buildNursingAtomicTopicId(semester, course.courseCode, unit.unitNumber, 1),
      note: `Unit ${unit.unitNumber} · ${cleanNursingUnitTitle(unit.title)}`,
    });
  }
  const days: WeeklyImportPayload['days'] = {};
  for (let i = 0; i < picks.length; i += 2) {
    const dateIso = addDays(weekMondayIso as StudyDate, Math.floor(i / 2));
    days[dateIso] = picks.slice(i, i + 2);
  }
  return { weekStart: weekMondayIso, days };
}

function shiftPayloadToMonday(
  payload: WeeklyImportPayload,
  targetMondayIso: string,
): WeeklyImportPayload {
  const sortedDates = Object.keys(payload.days).sort();
  if (sortedDates.length === 0) return payload;
  const baseDate = (payload.weekStart || sortedDates[0]) as StudyDate;
  const offset = diffDays(baseDate, targetMondayIso as StudyDate);
  if (offset === 0) return payload;

  // Preserve weekday slots (so Revision / CA digest stays on Sunday instead of shifting to Wednesday).
  const isWeeklyPreset = sortedDates.length === 7 && sortedDates.some((d) => {
    const cards = payload.days[d] ?? [];
    return cards.some((c) => c.subject === 'Revision' || c.subject === 'CA digest');
  });

  if (isWeeklyPreset) {
    const nextDays: WeeklyImportPayload['days'] = {};
    for (const dateIso of sortedDates) {
      const [y, m, d] = dateIso.split('-').map(Number);
      const dayOfWeek = new Date(y, m - 1, d, 12, 0, 0).getDay(); // 0 = Sun
      const monIndex = (dayOfWeek + 6) % 7; // Mon=0 .. Sun=6
      const targetIso = addDays(targetMondayIso as StudyDate, monIndex);
      nextDays[targetIso] = payload.days[dateIso];
    }
    return { weekStart: targetMondayIso, days: nextDays };
  }

  const nextDays: WeeklyImportPayload['days'] = {};
  for (const [dateIso, cards] of Object.entries(payload.days)) {
    const shifted = addDays(dateIso as StudyDate, offset);
    nextDays[shifted] = cards;
  }
  return {
    weekStart: targetMondayIso,
    days: nextDays,
  };
}

const SAMPLE_TEMPLATE_TEXT = `{
  "weekStart": "2027-01-04",
  "days": {
    "2027-01-04": [
      { "subject": "English", "title": "Tenses & Modals", "mins": 45 }
    ]
  }
}`;

function formatShortDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const day = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const mon = dt.toLocaleDateString('en-US', { month: 'short' });
  return `${day}, ${d} ${mon}`;
}

export function WeeklyImportSheet({
  visible,
  isHer,
  nursingSemester = 3,
  selectedWeekMondayIso,
  accent,
  onClose,
  onSaved,
}: {
  visible: boolean;
  isHer: boolean;
  nursingSemester?: NursingSemesterNumber;
  selectedWeekMondayIso: string;
  accent: string;
  onClose: () => void;
  onSaved?: (summary: {
    dayCount: number;
    cardCount: number;
    firstDateIso: string | null;
  }) => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const cardsByDate = useWeeklyStore((s) => s.cardsByDate);
  const importWeek = useWeeklyStore((s) => s.importWeek);
  const removeExternalStudyBlock = useExamStore((s) => s.removeExternalStudyBlock);
  const reconcileTopicMasteryOnUndo = useExamStore((s) => s.reconcileTopicMasteryOnUndo);

  const [rawText, setRawText] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [keepDone, setKeepDone] = useState(true);
  // Presets default mapToSelectedWeek=true; raw JSON pastes default false (preserve exact JSON dates)
  const [mapToSelectedWeek, setMapToSelectedWeek] = useState(false);
  const [jsonDrawerOpen, setJsonDrawerOpen] = useState(false);
  const [showSampleBox, setShowSampleBox] = useState(false);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseWeeklyImportJson(rawText);
  }, [rawText]);

  const effectivePayload = useMemo(() => {
    if (!parsed || !parsed.ok) return null;
    return mapToSelectedWeek
      ? shiftPayloadToMonday(parsed.payload, selectedWeekMondayIso)
      : parsed.payload;
  }, [parsed, mapToSelectedWeek, selectedWeekMondayIso]);

  const previewRows = useMemo(() => {
    if (!effectivePayload) return [];
    return Object.entries(effectivePayload.days)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateIso, cards]) => ({
        dateIso,
        label: formatShortDate(dateIso),
        count: cards.length,
        mins: cards.reduce((sum, c) => sum + (c.mins ?? 45), 0),
      }));
  }, [effectivePayload]);

  const availablePresets = useMemo(() => {
    const live = getCachedLivePack();
    const extra = isHer ? live?.herWeeklyPresets ?? [] : live?.hisWeeklyPresets ?? [];
    if (isHer) return extra;
    const seen = new Set(JAN_2027_WEEK_PRESETS.map((p) => p.id));
    return [...JAN_2027_WEEK_PRESETS, ...extra.filter((p) => !seen.has(p.id))];
  }, [isHer, visible]);

  const destDateRange = useMemo(() => {
    if (previewRows.length === 0) return null;
    const first = previewRows[0].label;
    const last = previewRows[previewRows.length - 1].label;
    return first === last ? first : `${first} – ${last}`;
  }, [previewRows]);

  const handleLoadPreset = (index: number) => {
    const preset = availablePresets[index];
    if (!preset) return;
    triggerHaptic('selection');
    setSelectedPresetId(preset.id);
    setMapToSelectedWeek(true);
    setRawText(JSON.stringify(preset.payload, null, 2));
  };

  const handleLoadNursingSample = () => {
    triggerHaptic('selection');
    setSelectedPresetId('nursing_sample');
    setMapToSelectedWeek(true);
    setRawText(
      JSON.stringify(buildNursingSampleWeek(selectedWeekMondayIso, nursingSemester), null, 2),
    );
  };

  const handlePasteChange = (txt: string) => {
    // Switching from a preset to manual/pasted JSON preserves exact JSON dates by default
    if (selectedPresetId !== null) {
      setSelectedPresetId(null);
      setMapToSelectedWeek(false);
    }
    setRawText(txt);
  };

  const handleSave = () => {
    if (!effectivePayload) {
      showKuonAlert(
        'Cannot import yet',
        parsed && !parsed.ok
          ? parsed.error
          : 'Pick a ready-made week or paste a valid schedule first.',
      );
      return;
    }
    const overwrittenTopicIds = !keepDone
      ? Object.keys(effectivePayload.days)
          .flatMap((d) => cardsByDate[d] ?? [])
          .filter((c) => c.state === 'DONE' && c.topicId)
          .map((c) => c.topicId!)
      : [];
    const res = importWeek(effectivePayload, { keepDone });
    for (const blkId of res.removedBlockIds) {
      removeExternalStudyBlock(blkId);
    }
    if (overwrittenTopicIds.length > 0) {
      const remainingCards = Object.values(useWeeklyStore.getState().cardsByDate).flat();
      for (const topicId of new Set(overwrittenTopicIds)) {
        const stillDone = remainingCards.some(
          (c) => c.topicId === topicId && c.state === 'DONE',
        );
        reconcileTopicMasteryOnUndo(topicId, stillDone);
      }
    }
    const firstDateIso = Object.keys(effectivePayload.days).sort()[0] ?? null;
    triggerHaptic('success');
    onSaved?.({ dayCount: res.dayCount, cardCount: res.cardCount, firstDateIso });
    setRawText('');
    setSelectedPresetId(null);
    setMapToSelectedWeek(false);
    setJsonDrawerOpen(false);
    setKeepDone(true);
    setShowSampleBox(false);
    onClose();
  };

  const handleRequestClose = () => {
    if (rawText.trim().length > 0) {
      showKuonAlert('Discard import?', 'Your selected or pasted week has not been imported yet.', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            setRawText('');
            setSelectedPresetId(null);
            setMapToSelectedWeek(false);
            setJsonDrawerOpen(false);
            onClose();
          },
        },
      ]);
      return;
    }
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleRequestClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: t.bg }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: t.fg }]}>READY-MADE WEEKS</Text>
              <Text style={[styles.headerSub, { color: t.inkMuted }]}>
                Tap a preset week, or expand Advanced to paste JSON
              </Text>
            </View>
            <Pressable
              onPress={handleRequestClose}
              accessibilityRole="button"
              accessibilityLabel="Close import week"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accent} height={8} rows={2} opacity={0.18} />

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.label, { color: t.inkMuted }]}>
              {isHer ? 'SAMPLE NURSING WEEKS' : 'READY-MADE WEEKS'}
            </Text>

            <View style={[styles.presetList, { borderColor: t.fg, backgroundColor: t.plane }]}>
              {isHer ? (
                <Pressable
                  onPress={handleLoadNursingSample}
                  accessibilityRole="button"
                  style={[
                    styles.presetCardRow,
                    selectedPresetId === 'nursing_sample' && { backgroundColor: t.accentSoft },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.presetTitle, { color: t.fg }]}>
                      Sem {nursingSemester} starter week
                    </Text>
                    <Text style={[styles.presetMeta, { color: t.inkMuted }]}>
                      1st unit of each active course · maps to viewed week
                    </Text>
                  </View>
                  {selectedPresetId === 'nursing_sample' ? (
                    <Check size={18} color={accent} strokeWidth={2.6} />
                  ) : null}
                </Pressable>
              ) : null}
              {availablePresets.map((preset, idx) => {
                const isSel = selectedPresetId === preset.id;
                const dayCount = Object.keys(preset.payload.days).length;
                const cardCount = Object.values(preset.payload.days).reduce(
                  (sum, list) => sum + list.length,
                  0,
                );
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => handleLoadPreset(idx)}
                    accessibilityRole="button"
                    style={[
                      styles.presetCardRow,
                      (isHer || idx > 0) && { borderTopWidth: 1, borderTopColor: t.hairline },
                      isSel && { backgroundColor: t.accentSoft },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.presetTitle, { color: t.fg }]}>
                        {preset.label}
                      </Text>
                      <Text style={[styles.presetMeta, { color: t.inkMuted }]}>
                        {dayCount} days · {cardCount} tasks
                      </Text>
                    </View>
                    {isSel ? <Check size={18} color={accent} strokeWidth={2.6} /> : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Collapsible Advanced JSON Drawer */}
            <Pressable
              onPress={() => {
                triggerHaptic('selection');
                setJsonDrawerOpen((v) => !v);
              }}
              accessibilityRole="button"
              style={[styles.advToggle, { borderColor: t.fg, backgroundColor: t.plane }]}
            >
              <Text style={[styles.advToggleText, { color: t.fg }]}>
                ADVANCED: PASTE SCHEDULE JSON
              </Text>
              {jsonDrawerOpen ? (
                <ChevronUp size={18} color={t.fg} strokeWidth={2.2} />
              ) : (
                <ChevronDown size={18} color={t.fg} strokeWidth={2.2} />
              )}
            </Pressable>

            {jsonDrawerOpen ? (
              <View style={styles.advBody}>
                <View style={styles.topRow}>
                  <Text style={[styles.label, { color: t.inkMuted }]}>
                    RAW JSON (PRESERVES DATES BY DEFAULT)
                  </Text>
                  <Pressable
                    onPress={() => setShowSampleBox((v) => !v)}
                    accessibilityRole="button"
                    style={styles.sampleToggleBtn}
                  >
                    <Text style={[styles.sampleToggleText, { color: t.isDark ? (isHer ? t.nowText : t.actionText) : accent }]}>
                      {showSampleBox ? 'Hide format' : 'Sample format'}
                    </Text>
                  </Pressable>
                </View>

                {showSampleBox ? (
                  <TextInput
                    value={SAMPLE_TEMPLATE_TEXT}
                    editable={false}
                    multiline
                    selectTextOnFocus
                    style={[
                      styles.sampleBox,
                      {
                        color: t.inkMuted,
                        backgroundColor: t.bgSubtle,
                        borderColor: t.hairline,
                      },
                    ]}
                  />
                ) : null}

                <TextInput
                  value={rawText}
                  onChangeText={handlePasteChange}
                  multiline
                  placeholder={'Paste schedule JSON here...'}
                  placeholderTextColor={t.inkMuted}
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.textarea,
                    {
                      color: t.fg,
                      backgroundColor: t.plane,
                      borderColor: parsed && !parsed.ok ? t.nowFill : t.fg,
                    },
                  ]}
                />
              </View>
            ) : null}

            {parsed && !parsed.ok ? (
              <View style={[styles.errorBox, { backgroundColor: t.plane, borderColor: t.nowFill }]}>
                <AlertCircle size={16} color={t.nowText} />
                <Text style={[styles.errorText, { color: t.nowText }]}>{parsed.error}</Text>
              </View>
            ) : null}

            <View style={[styles.toggleCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.toggleTitle, { color: t.fg }]}>
                  Map to viewed week
                </Text>
                <Text style={[styles.toggleSub, { color: t.inkMuted }]}>
                  {mapToSelectedWeek
                    ? `Shifting dates to week of ${formatShortDate(selectedWeekMondayIso)}.`
                    : 'Keeping the exact dates stored inside the schedule.'}
                </Text>
              </View>
              <Switch
                value={mapToSelectedWeek}
                onValueChange={(v) => {
                  triggerHaptic('selection');
                  setMapToSelectedWeek(v);
                }}
                trackColor={{ false: t.hairline, true: accent }}
                thumbColor={t.onFill}
              />
            </View>

            <View style={[styles.toggleCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
              <View style={styles.toggleTextCol}>
                <Text style={[styles.toggleTitle, { color: t.fg }]}>
                  Keep finished tasks
                </Text>
                <Text style={[styles.toggleSub, { color: t.inkMuted }]}>
                  Already-done tasks stay safe on matching dates.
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
                <Text style={[styles.label, { color: t.fg }]}>
                  DESTINATION: {destDateRange?.toUpperCase()} · {parsed?.ok ? parsed.dayCount : 0} DAYS ·{' '}
                  {parsed?.ok ? parsed.cardCount : 0} TASKS
                </Text>
                <View style={[styles.previewCard, { backgroundColor: t.plane, borderColor: t.fg }]}>
                  {previewRows.map((row, idx) => (
                    <View
                      key={row.dateIso}
                      style={[
                        styles.previewRow,
                        idx > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
                      ]}
                    >
                      <Text style={[styles.previewDate, { color: t.fg }]}>{row.label}</Text>
                      <Text style={[styles.previewMeta, { color: t.inkMuted }]}>
                        {row.count} {row.count === 1 ? 'task' : 'tasks'} · {row.mins}m
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                backgroundColor: t.bg,
                borderTopColor: t.fg,
                paddingBottom: Math.max(insets.bottom, 12),
              },
            ]}
          >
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
              <Check size={18} color={parsed?.ok ? t.onFill : t.inkMuted} strokeWidth={2.4} />
              <Text
                style={[
                  styles.saveBtnText,
                  { color: parsed?.ok ? t.onFill : t.inkMuted },
                ]}
              >
                IMPORT WEEK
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
  title: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 28 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  closeBtn: { width: 42, minHeight: 42, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 12, paddingBottom: 24 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sampleToggleBtn: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 4 },
  sampleToggleText: { fontFamily: FONTS.semibold, fontSize: 12 },
  label: { fontFamily: FONTS.semibold, fontSize: 12 },
  presetList: { borderWidth: 1, borderRadius: RADIUS.card, overflow: 'hidden' },
  presetCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 54,
    gap: 10,
  },
  presetTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  presetMeta: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1, fontVariant: ['tabular-nums'] },
  advToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: RADIUS.card,
  },
  advToggleText: { fontFamily: FONTS.semibold, fontSize: 13 },
  advBody: { gap: 8 },
  sampleBox: {
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 10,
    fontFamily: FONTS.mono,
    fontSize: 11,
    lineHeight: 16,
  },
  textarea: {
    minHeight: 150,
    maxHeight: 220,
    borderRadius: RADIUS.control,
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
  toggleTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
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
    paddingTop: 12,
    borderTopWidth: 1,
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
