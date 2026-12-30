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
import { FONTS, GRID, RADIUS } from '../../theme/tokens';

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
      setSubject(defaultSubject && subjectOptions.includes(defaultSubject) ? defaultSubject : subjectOptions[0] ?? 'General');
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
      showKuonAlert('Add a title', 'Enter a short topic name before saving.');
      return;
    }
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
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.header, { borderBottomColor: t.fg }]}>
            <Text style={[styles.title, { color: t.fg }]}>
              {editTarget ? 'EDIT CUSTOM TOPIC' : 'ADD CUSTOM TOPIC'}
            </Text>
            <Pressable
              onPress={handleRequestClose}
              accessibilityRole="button"
              accessibilityLabel="Close custom topic sheet"
              style={styles.closeBtn}
            >
              <X size={22} color={t.fg} strokeWidth={2.2} />
            </Pressable>
          </View>
          <MangaHalftoneBand color={accentFill} height={8} rows={2} opacity={0.18} />

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[styles.label, { color: t.inkMuted }]}>1. TOPIC TITLE</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              autoFocus={!editTarget}
              placeholder="e.g. Extra PYQ Trap or College Lecture"
              placeholderTextColor={t.inkMuted}
              returnKeyType="next"
              style={[styles.input, { color: t.fg, borderColor: t.fg, backgroundColor: t.plane }]}
            />

            <Text style={[styles.label, { color: t.inkMuted }]}>2. SUBJECT</Text>
            <View style={styles.chipRow}>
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
                    style={[
                      styles.chip,
                      {
                        borderColor: sel ? accentFill : t.hairline,
                        backgroundColor: sel ? accentFill : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>
                      {sub.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: t.inkMuted }]}>
              3. {isHer ? 'UNIT' : 'MODULE'}
            </Text>
            <View style={styles.chipRow}>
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
                    style={[
                      styles.smallChip,
                      {
                        borderColor: sel ? accentFill : t.hairline,
                        backgroundColor: sel ? t.accentSoft : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.smallChipText, { color: sel ? accentText : t.fg }]}>
                      {u}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setCustomUnitOpen((v) => !v)}
                style={[
                  styles.smallChip,
                  { borderColor: t.fg, backgroundColor: customUnitOpen ? t.accentSoft : t.plane },
                ]}
              >
                <Text style={[styles.smallChipText, { color: t.fg }]}>
                  {customUnitOpen ? 'HIDE CUSTOM' : '+ CUSTOM UNIT...'}
                </Text>
              </Pressable>
            </View>
            {customUnitOpen || (unitLabel && !quickUnits.includes(unitLabel)) ? (
              <TextInput
                value={unitLabel}
                onChangeText={setUnitLabel}
                placeholder={isHer ? 'e.g. Unit 3 · Shock & Pain' : 'e.g. Grammar'}
                placeholderTextColor={t.inkMuted}
                returnKeyType="next"
                style={[styles.input, { color: t.fg, borderColor: t.fg, backgroundColor: t.plane }]}
              />
            ) : null}

            <Text style={[styles.label, { color: t.inkMuted }]}>4. DURATION</Text>
            <View style={styles.chipRow}>
              {DURATION_OPTIONS.map((m) => {
                const sel = mins === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => {
                      triggerHaptic('selection');
                      setMins(m);
                    }}
                    style={[
                      styles.chip,
                      {
                        borderColor: sel ? accentFill : t.hairline,
                        backgroundColor: sel ? accentFill : t.plane,
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>{m}M</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: t.inkMuted }]}>FOCUS / NOTE (OPTIONAL)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              placeholder="Short reminder shown under this card on Today & Plan"
              placeholderTextColor={t.inkMuted}
              textAlignVertical="top"
              style={[
                styles.input,
                styles.multiInput,
                { color: t.fg, borderColor: t.hairline, backgroundColor: t.plane },
              ]}
            />

            {!isHer ? (
              <>
                <Text style={[styles.label, { color: t.inkMuted }]}>
                  EXAM TAGS (OPTIONAL — BLANK = ALL 4)
                </Text>
                <View style={styles.chipRow}>
                  {EXAM_TAGS.map((ex) => {
                    const sel = Boolean(examTags[ex.id]);
                    return (
                      <Pressable
                        key={ex.id}
                        onPress={() => {
                          triggerHaptic('selection');
                          setExamTags((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }));
                        }}
                        style={[
                          styles.chip,
                          {
                            borderColor: sel ? accentFill : t.hairline,
                            backgroundColor: sel ? accentFill : t.plane,
                          },
                        ]}
                      >
                        <Text style={[styles.chipText, { color: sel ? t.onFill : t.fg }]}>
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
                style={[styles.deleteBtn, { borderColor: t.nowFill }]}
              >
                <Trash2 size={16} color={t.nowText} strokeWidth={2} />
                <Text style={[styles.deleteText, { color: t.nowText }]}>DELETE CUSTOM TOPIC</Text>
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
                {editTarget ? 'SAVE CHANGES' : 'ADD TO SYLLABUS'}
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
  title: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 26 },
  closeBtn: { width: 42, minHeight: 42, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  content: { padding: GRID.outerMargin, gap: 10, paddingBottom: 32 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  multiInput: { minHeight: 78 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    minHeight: 38,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontFamily: FONTS.medium, fontSize: 12 },
  quickUnitsRow: { gap: 6, paddingVertical: 2 },
  smallChip: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    minHeight: 38,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallChipText: { fontFamily: FONTS.medium, fontSize: 12 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    marginTop: 12,
  },
  deleteText: { fontFamily: FONTS.medium, fontSize: 14 },
  footer: { paddingHorizontal: GRID.outerMargin, paddingTop: 12, borderTopWidth: 1 },
  saveBtn: { minHeight: 50, borderRadius: RADIUS.control, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontFamily: FONTS.semibold, fontSize: 15 },
});
