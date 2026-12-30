import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { BoundBookShell, BoundSectionRule } from '../book/BoundBookPrimitives';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { triggerHaptic } from '../../core/native/haptics';
import type { TriExamId } from '../../core/onboarding/onboardingGuard';
import {
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../../seeds/nursing/incBscNursingCurriculum';
import { TRI_EXAM_TOPICS } from '../../seeds/triExam/triExamSeed';
import { showKuonAlert } from '../../stores/useDialogStore';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

const DURATION_OPTIONS = [30, 45, 60, 90] as const;
const HIS_SUBJECTS = ['Computers', 'English', 'GA & J&K UT', 'Quant & Maths'] as const;
const EXAM_TAGS: ReadonlyArray<{ id: TriExamId; label: string }> = [
  { id: 'jkbank_ba', label: 'BA' },
  { id: 'jkssb_ja', label: 'JA' },
  { id: 'jkpsi', label: 'SI' },
  { id: 'jkp_constable', label: 'CONST' },
];

export interface CustomTopicEditTarget {
  id: string;
  subject: string;
  unitOrModuleLabel: string;
  title: string;
  note?: string;
  mins: number;
  courseGuidance?: string | null;
}

export function CustomTopicSheet({
  visible,
  isHer,
  nursingSemester,
  editTarget,
  defaultSubject,
  defaultUnit,
  onClose,
}: {
  visible: boolean;
  isHer: boolean;
  nursingSemester: NursingSemesterNumber;
  editTarget?: CustomTopicEditTarget | null;
  defaultSubject?: string;
  defaultUnit?: string;
  onClose: () => void;
}) {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const saveInlineCustomTopic = useExamStore((s) => s.saveInlineCustomTopic);
  const deleteInlineCustomTopic = useExamStore((s) => s.deleteInlineCustomTopic);

  const accentFill = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;

  const subjectOptions = useMemo(() => {
    if (isHer) {
      return getNursingSemesterSeed(nursingSemester).courses.map((c) => c.shortLabel);
    }
    return [...HIS_SUBJECTS];
  }, [isHer, nursingSemester]);

  const [subject, setSubject] = useState<string>(subjectOptions[0] ?? 'General');
  const [unitLabel, setUnitLabel] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [mins, setMins] = useState<number>(45);
  const [examTags, setExamTags] = useState<Record<string, boolean>>({});
  const [customUnitOpen, setCustomUnitOpen] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editTarget) {
      setSubject(editTarget.subject);
      setUnitLabel(editTarget.unitOrModuleLabel);
      setTitle(editTarget.title);
      setNote(editTarget.note ?? '');
      setMins(editTarget.mins || 45);
      const map: Record<string, boolean> = {};
      if (!isHer && editTarget.courseGuidance) {
        for (const raw of editTarget.courseGuidance.split(',')) {
          const id = raw.trim();
          if (id) map[id] = true;
        }
      }
      setExamTags(map);
    } else {
      setSubject(
        defaultSubject && subjectOptions.includes(defaultSubject)
          ? defaultSubject
          : subjectOptions[0] ?? 'General',
      );
      setUnitLabel(defaultUnit ?? '');
      setTitle('');
      setNote('');
      setMins(45);
      setExamTags({});
      setCustomUnitOpen(false);
    }
  }, [visible, editTarget, defaultSubject, defaultUnit, subjectOptions, isHer]);

  const quickUnits = useMemo(() => {
    if (isHer) {
      const semSeed = getNursingSemesterSeed(nursingSemester);
      const course = semSeed.courses.find((c) => c.shortLabel === subject) ?? semSeed.courses[0];
      if (!course) return [];
      return course.units.map((u) => `Unit ${u.unitNumber} · ${cleanNursingUnitTitle(u.title)}`);
    }
    const set = new Set<string>();
    for (const tp of TRI_EXAM_TOPICS) {
      if (tp.subject === subject) set.add(tp.moduleLabel);
    }
    return [...set];
  }, [isHer, nursingSemester, subject]);

  const handleSave = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setInlineError('Enter a short topic name before saving.');
      return;
    }
    setInlineError(null);
    const selectedExams = Object.entries(examTags)
      .filter(([, on]) => on)
      .map(([id]) => id);
    const courseGuidance = isHer
      ? `SEM ${nursingSemester}`
      : selectedExams.length > 0
        ? selectedExams.join(',')
        : undefined;
    saveInlineCustomTopic({
      id: editTarget?.id,
      subject,
      unitOrModuleLabel: unitLabel.trim() || (quickUnits[0] ?? 'Custom'),
      title: cleanTitle,
      note: note.trim() || undefined,
      mins,
      courseGuidance,
    });
    triggerHaptic('success');
    onClose();
  };

  const handleDelete = () => {
    if (!editTarget) return;
    showKuonAlert(
      'Delete custom topic?',
      `Remove "${editTarget.title}" and any uncompleted planned cards for it?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteInlineCustomTopic(editTarget.id);
            triggerHaptic('selection');
            onClose();
          },
        },
      ],
    );
  };

  const isDirty = editTarget
    ? title.trim() !== editTarget.title ||
      note.trim() !== (editTarget.note ?? '').trim() ||
      unitLabel.trim() !== editTarget.unitOrModuleLabel ||
      mins !== (editTarget.mins || 45)
    : title.trim().length > 0 || note.trim().length > 0;

  const handleRequestClose = () => {
    if (isDirty) {
      showKuonAlert('Discard topic?', 'Unsaved changes will be lost.', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: onClose },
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
                <Text style={[styles.title, { color: t.fg }]}>
                  {editTarget ? 'EDIT TOPIC ENTRY' : 'NEW TOPIC ENTRY'}
                </Text>
                <Text style={[styles.subtitle, { color: t.inkMuted }]}>
                  {isHer ? `B.SC. NURSING · SEM ${nursingSemester}` : 'CUSTOM SYLLABUS CHAPTER'}
                </Text>
              </View>
              <Pressable
                onPress={handleRequestClose}
                accessibilityRole="button"
                accessibilityLabel="Close custom topic sheet"
                style={styles.closeBtn}
              >
                <X size={22} color={t.fg} strokeWidth={2.2} />
              </Pressable>
            </View>
            <MangaHalftoneBand color={accentFill} height={6} rows={2} opacity={0.2} />

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <BoundSectionRule label="01 · TITLE" style={styles.ruleNoPad} />
              <TextInput
                value={title}
                onChangeText={(v) => {
                  setTitle(v);
                  if (inlineError) setInlineError(null);
                }}
                autoFocus={!editTarget}
                placeholder="e.g. Extra PYQ Trap or College Lecture"
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                style={[
                  styles.ruledInput,
                  { color: t.fg, borderBottomColor: t.fg, backgroundColor: t.plane },
                ]}
              />

              <BoundSectionRule label="02 · SUBJECT" style={styles.ruleNoPad} />
              <View style={styles.tagWrap}>
                {subjectOptions.map((sub) => {
                  const sel = subject === sub;
                  return (
                    <Pressable
                      key={sub}
                      onPress={() => {
                        triggerHaptic('selection');
                        setSubject(sub);
                        if (!editTarget) setUnitLabel('');
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      style={[
                        styles.tabChip,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? accentFill : t.plane,
                          borderLeftColor: sel ? accentFill : t.fg,
                        },
                      ]}
                    >
                      <Text style={[styles.tabChipText, { color: sel ? t.onFill : t.fg }]}>
                        {sub.toUpperCase()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <BoundSectionRule
                label={isHer ? '03 · UNIT' : '03 · MODULE'}
                style={styles.ruleNoPad}
              />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.unitScrollRow}
              >
                {quickUnits.map((u) => {
                  const sel = unitLabel === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => {
                        triggerHaptic('selection');
                        setUnitLabel(u);
                        setCustomUnitOpen(false);
                      }}
                      accessibilityRole="button"
                      style={[
                        styles.unitChip,
                        {
                          borderColor: sel ? accentFill : t.hairline,
                          backgroundColor: sel ? t.accentSoft : t.plane,
                        },
                      ]}
                    >
                      <Text style={[styles.unitChipText, { color: sel ? accentText : t.fg }]}>
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setCustomUnitOpen((v) => !v)}
                  accessibilityRole="button"
                  style={[
                    styles.unitChip,
                    { borderColor: t.fg, backgroundColor: customUnitOpen ? t.accentSoft : t.plane },
                  ]}
                >
                  <Text style={[styles.unitChipText, { color: t.fg }]}>
                    {customUnitOpen ? 'HIDE CUSTOM' : '+ CUSTOM UNIT'}
                  </Text>
                </Pressable>
              </ScrollView>
              {customUnitOpen || (unitLabel && !quickUnits.includes(unitLabel)) ? (
                <TextInput
                  value={unitLabel}
                  onChangeText={setUnitLabel}
                  placeholder={isHer ? 'e.g. Unit 3 · Shock & Pain' : 'e.g. Grammar'}
                  placeholderTextColor={t.inkMuted}
                  returnKeyType="next"
                  style={[
                    styles.ruledInput,
                    { color: t.fg, borderBottomColor: t.fg, backgroundColor: t.plane },
                  ]}
                />
              ) : null}

              <BoundSectionRule label="04 · DURATION" style={styles.ruleNoPad} />
              <View style={[styles.durRow, { borderColor: t.fg }]}>
                {DURATION_OPTIONS.map((m, idx) => {
                  const sel = mins === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => {
                        triggerHaptic('selection');
                        setMins(m);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      style={[
                        styles.durCell,
                        idx > 0 && { borderLeftWidth: 1, borderLeftColor: t.fg },
                        { backgroundColor: sel ? accentFill : t.plane },
                      ]}
                    >
                      <Text style={[styles.durText, { color: sel ? t.onFill : t.fg }]}>
                        {m} MIN
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <BoundSectionRule label="05 · MARGIN NOTE (OPTIONAL)" style={styles.ruleNoPad} />
              <TextInput
                value={note}
                onChangeText={setNote}
                multiline
                placeholder="Short reminder shown under this chapter on Today & Plan"
                placeholderTextColor={t.inkMuted}
                textAlignVertical="top"
                style={[
                  styles.ruledInput,
                  styles.multiInput,
                  { color: t.fg, borderBottomColor: t.hairline, backgroundColor: t.plane },
                ]}
              />

              {!isHer ? (
                <>
                  <BoundSectionRule
                    label="EXAM TAGS (BLANK = ALL 4)"
                    style={styles.ruleNoPad}
                  />
                  <View style={[styles.durRow, { borderColor: t.fg }]}>
                    {EXAM_TAGS.map((ex, idx) => {
                      const sel = Boolean(examTags[ex.id]);
                      return (
                        <Pressable
                          key={ex.id}
                          onPress={() => {
                            triggerHaptic('selection');
                            setExamTags((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }));
                          }}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                          style={[
                            styles.durCell,
                            idx > 0 && { borderLeftWidth: 1, borderLeftColor: t.fg },
                            { backgroundColor: sel ? accentFill : t.plane },
                          ]}
                        >
                          <Text style={[styles.durText, { color: sel ? t.onFill : t.fg }]}>
                            {ex.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {editTarget ? (
                <Pressable
                  onPress={handleDelete}
                  accessibilityRole="button"
                  style={[styles.deleteRow, { borderTopColor: t.nowFill, borderBottomColor: t.nowFill }]}
                >
                  <Trash2 size={16} color={t.nowText} strokeWidth={2} />
                  <Text style={[styles.deleteText, { color: t.nowText }]}>
                    DELETE CUSTOM TOPIC
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>

            <View
              style={[
                styles.footer,
                {
                  borderTopColor: t.fg,
                  backgroundColor: t.bg,
                  paddingBottom: Math.max(insets.bottom, 16),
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
                disabled={!title.trim()}
                accessibilityRole="button"
                style={[
                  styles.saveBtn,
                  { backgroundColor: title.trim() ? accentFill : t.bgSubtle },
                ]}
              >
                <Text
                  style={[
                    styles.saveText,
                    { color: title.trim() ? t.onFill : t.inkMuted },
                  ]}
                >
                  {editTarget ? 'SAVE CHANGES' : 'WRITE INTO SYLLABUS'}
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
  subtitle: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.7 },
  closeBtn: {
    width: GRID.touchMin,
    minHeight: GRID.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 10,
  },
  ruleNoPad: { paddingHorizontal: 0, marginTop: 6 },
  ruledInput: {
    borderBottomWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 11,
    minHeight: 46,
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  multiInput: { minHeight: 82 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  unitScrollRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  inlineErr: { fontFamily: FONTS.semibold, fontSize: 12, marginBottom: 6 },
  tabChip: {
    borderWidth: 1,
    borderLeftWidth: 3,
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabChipText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5 },
  unitChip: {
    borderWidth: 1,
    minHeight: 40,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitChipText: { fontFamily: FONTS.medium, fontSize: 12 },
  durRow: { flexDirection: 'row', borderWidth: 1.5 },
  durCell: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  durText: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 0.5, fontVariant: ['tabular-nums'] },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginTop: 14,
  },
  deleteText: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 0.6 },
  footer: {
    paddingLeft: GRID.outerMargin + 6,
    paddingRight: GRID.outerMargin,
    paddingTop: 12,
    borderTopWidth: 1.5,
  },
  saveBtn: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: FONTS.bold, fontSize: 13, letterSpacing: 0.8 },
});
