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
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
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
import { FONTS, GRID } from '../../theme/tokens';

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
  const [inlineError, setInlineError] = useState<string | null>(null);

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
      setInlineError(
        parsed && !parsed.ok
          ? parsed.error
          : 'Pick a ready-made week or paste a valid schedule first.',
      );
      return;
    }
    setInlineError(null);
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
        <BoundBookShell>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <View style={[styles.header, { borderBottomColor: t.fg }]}>
              <View style={styles.flex}>
                <Text style={[styles.title, { color: t.fg }]}>READY-MADE WEEKS</Text>
                <Text style={[styles.headerSub, { color: t.inkMuted }]}>
                  Pick a printed week or paste raw JSON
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
            <MangaHalftoneBand color={accent} height={6} rows={2} opacity={0.2} />

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <BoundSectionRule
                label={isHer ? 'SAMPLE NURSING WEEKS' : 'PRINTED PRESETS'}
                style={styles.ruleNoPad}
              />

              <View style={[styles.listBlock, { borderBottomColor: t.fg }]}>
                {isHer ? (
                  <Pressable
                    onPress={handleLoadNursingSample}
                    accessibilityRole="button"
                    style={[
                      styles.presetRow,
                      { borderBottomColor: t.hairline },
                      selectedPresetId === 'nursing_sample' && {
                        backgroundColor: t.accentSoft,
                        borderLeftWidth: 4,
                        borderLeftColor: accent,
                      },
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
                        styles.presetRow,
                        (isHer || idx < availablePresets.length - 1) && {
                          borderBottomWidth: 1,
                          borderBottomColor: t.hairline,
                        },
                        isSel && {
                          backgroundColor: t.accentSoft,
                          borderLeftWidth: 4,
                          borderLeftColor: accent,
                        },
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
                style={[styles.advToggle, { borderTopColor: t.fg, borderBottomColor: t.fg, backgroundColor: t.plane }]}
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
                    <Text style={[styles.monoLabel, { color: t.inkMuted }]}>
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
                <View style={[styles.errorRow, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
                  <AlertCircle size={16} color={t.nowText} />
                  <Text style={[styles.errorText, { color: t.nowText }]}>{parsed.error}</Text>
                </View>
              ) : null}

              <BoundSectionRule label="IMPORT OPTIONS" style={styles.ruleNoPad} />

              <View style={[styles.toggleRow, { borderBottomColor: t.hairline }]}>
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

              <View style={[styles.toggleRow, { borderBottomColor: t.fg }]}>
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
                  <BoundSectionRule
                    label={`DESTINATION: ${destDateRange?.toUpperCase()} · ${parsed?.ok ? parsed.dayCount : 0}D · ${parsed?.ok ? parsed.cardCount : 0}T`}
                    style={styles.ruleNoPad}
                  />
                  {previewRows.map((row) => (
                    <View
                      key={row.dateIso}
                      style={[styles.previewRow, { borderBottomColor: t.hairline }]}
                    >
                      <Text style={[styles.previewDate, { color: t.fg }]}>{row.label}</Text>
                      <Text style={[styles.previewMeta, { color: t.inkMuted }]}>
                        {row.count} {row.count === 1 ? 'task' : 'tasks'} · {row.mins}m
                      </Text>
                    </View>
                  ))}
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
              {inlineError ? (
                <Text style={[styles.inlineErr, { color: t.nowText }]}>
                  {inlineError}
                </Text>
              ) : null}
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
        </BoundBookShell>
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
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 2,
  },
  title: { fontFamily: FONTS.condensed, fontSize: 28, lineHeight: 32, letterSpacing: 0.6 },
  headerSub: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 1 },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 10,
  },
  ruleNoPad: { paddingHorizontal: 0, marginTop: 6 },
  listBlock: { borderBottomWidth: 1 },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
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
    paddingHorizontal: 10,
    minHeight: 48,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginTop: 6,
  },
  advToggleText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.6 },
  advBody: { gap: 8 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  monoLabel: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.5 },
  sampleToggleBtn: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 },
  sampleToggleText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.3 },
  sampleBox: {
    borderWidth: 1,
    padding: 10,
    fontFamily: FONTS.mono,
    fontSize: 11,
    lineHeight: 16,
  },
  textarea: {
    minHeight: 150,
    maxHeight: 220,
    borderWidth: 1.5,
    padding: 12,
    fontFamily: FONTS.mono,
    fontSize: 12,
    lineHeight: 18,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1.5,
  },
  errorText: { flex: 1, fontFamily: FONTS.medium, fontSize: 12, lineHeight: 17 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 56,
  },
  toggleTextCol: { flex: 1, gap: 2 },
  toggleTitle: { fontFamily: FONTS.semibold, fontSize: 14 },
  toggleSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16 },
  previewWrap: { gap: 2 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
    borderBottomWidth: 1,
  },
  previewDate: { fontFamily: FONTS.medium, fontSize: 13 },
  previewMeta: { fontFamily: FONTS.regular, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 12,
    borderTopWidth: 1.5,
    gap: 6,
  },
  inlineErr: { fontFamily: FONTS.semibold, fontSize: 12 },
  saveBtn: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveBtnText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
