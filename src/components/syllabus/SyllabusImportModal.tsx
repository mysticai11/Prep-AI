import React, { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { AlertCircle, FileUp, X } from 'lucide-react-native';
import { showKuonAlert } from '../../stores/useDialogStore';
import { pickAndParseSyllabusFile } from '../../core/native/syllabusFilePicker';
import {
  parseSyllabusText,
  type ParsedSubjectDraft,
  type ParsedSyllabusDraft,
} from '../../core/syllabusImport/parseSyllabus';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const PREVIEW_TOPIC_CAP = 12;

const SAMPLE_PLACEHOLDER = `Mathematics
- Number System: Divisibility, Trailing Zeros, Unit Digit
- Percentage: Successive %, Venn Diagrams
- Average & Mixtures

English
- Grammar: Pronouns, Prepositions, Modals
- Reading Comprehension`;

export function SyllabusImportModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const t = useTokens();
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const importCustomSyllabus = useExamStore((s) => s.importCustomSyllabus);
  const pasteInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [step, setStep] = useState<'INPUT' | 'PREVIEW'>('INPUT');
  const [rawText, setRawText] = useState('');
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<number, boolean>>({});

  const [workspaceName, setWorkspaceName] = useState('My Syllabus');
  const [importMode, setImportMode] = useState<'NEW' | 'APPEND'>('NEW');
  const [subjects, setSubjects] = useState<ParsedSubjectDraft[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [spreadEnabled, setSpreadEnabled] = useState(true);
  const [topicsPerDay, setTopicsPerDay] = useState('2');
  const [minsPerTopic, setMinsPerTopic] = useState('45');
  const [includeWeekends, setIncludeWeekends] = useState(false);

  const resetAndClose = () => {
    setStep('INPUT');
    setRawText('');
    setSourceFilename(null);
    setSubjects([]);
    setWarnings([]);
    setInlineError(null);
    setExpandedSubjects({});
    onClose();
  };

  const applyDraft = (draft: ParsedSyllabusDraft, fileLabel: string | null) => {
    setInlineError(null);
    setWorkspaceName(draft.workspaceName);
    setSubjects(draft.subjects);
    setWarnings(draft.warnings);
    setSourceFilename(fileLabel);
    setExpandedSubjects({});
    setStep('PREVIEW');
  };

  const handlePickFile = async () => {
    setInlineError(null);
    setLoadingFile(true);
    try {
      const res = await pickAndParseSyllabusFile();
      if (!res.ok) {
        if (!res.cancelled) setInlineError(res.error);
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      applyDraft(res.draft, res.filename);
    } finally {
      setLoadingFile(false);
    }
  };

  const handleParsePaste = () => {
    setInlineError(null);
    if (!rawText.trim()) {
      setInlineError('Paste your subjects or topics in the box below first.');
      pasteInputRef.current?.focus();
      return;
    }
    const draft = parseSyllabusText(rawText, 'My Syllabus');
    const count = draft.subjects.reduce((sum, s) => sum + s.topics.length, 0);
    if (draft.subjects.length === 0 || count === 0) {
      setInlineError('Could not detect topics. Put one subject or topic per line.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    applyDraft(draft, null);
  };

  const updateSubject = (idx: number, patch: Partial<ParsedSubjectDraft>) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const removeSubject = (idx: number) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const addEmptySubject = () => {
    setSubjects((prev) => [
      ...prev,
      {
        name: `Subject ${prev.length + 1}`,
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [{ title: 'New Topic', subtopics: [], estHours: 1.5 }],
      },
    ]);
  };

  const addTopicToSub = (sIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? { ...s, topics: [...s.topics, { title: '', subtopics: [], estHours: 1.5 }] }
          : s,
      ),
    );
    setExpandedSubjects((prev) => ({ ...prev, [sIdx]: true }));
  };

  const updateTopicTitle = (sIdx: number, tIdx: number, title: string) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              topics: s.topics.map((tp, j) => (j === tIdx ? { ...tp, title } : tp)),
            }
          : s,
      ),
    );
  };

  const removeTopic = (sIdx: number, tIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx ? { ...s, topics: s.topics.filter((_, j) => j !== tIdx) } : s,
      ),
    );
  };

  const totalTopics = subjects.reduce(
    (sum, s) => sum + s.topics.filter((tp) => tp.title.trim().length > 0).length,
    0,
  );

  const handleSave = () => {
    if (subjects.length === 0) {
      showKuonAlert('Add at least one subject', 'Use "+ Add Subject" before saving.');
      return;
    }
    const cleanedSubjects = subjects
      .map((s) => ({
        name: s.name.trim() || 'General',
        classMode: s.suggestedClassMode,
        classCount: s.suggestedClassMode ? Math.max(1, s.suggestedClassCount || 30) : 0,
        topics: s.topics
          .filter((tp) => tp.title.trim().length > 0)
          .map((tp) => ({
            title: tp.title.trim(),
            subtopics: tp.subtopics,
            estHours: tp.estHours,
          })),
      }))
      .filter((s) => s.topics.length > 0 || s.classMode);

    if (cleanedSubjects.length === 0) {
      showKuonAlert('No valid topics', 'Enter at least one topic name or turn on Class Mode.');
      return;
    }

    importCustomSyllabus({
      mode: importMode,
      workspaceName: workspaceName.trim() || 'My Syllabus',
      sourceFilename,
      subjects: cleanedSubjects,
      spreadPlan: spreadEnabled
        ? {
            enabled: true,
            startDay: selectedDayIndex,
            topicsPerDay: Math.max(1, Number(topicsPerDay) || 2),
            minsPerTopic: Math.max(15, Number(minsPerTopic) || 45),
            includeWeekends,
          }
        : undefined,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    resetAndClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={resetAndClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: t.bg }}
      >
        <SafeAreaView style={[styles.root, { backgroundColor: t.bg }]}>
          <View style={[styles.header, { borderBottomColor: t.hairline }]}>
            <View style={styles.flex1}>
              <Text style={[TYPE.screenTitle, { color: t.fg, fontSize: 24, lineHeight: 28 }]}>
                {step === 'INPUT' ? 'IMPORT SYLLABUS' : 'PREVIEW & EDIT'}
              </Text>
              <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                {step === 'INPUT'
                  ? 'Offline .pdf, .docx, .txt, .md, .csv, or .rtf'
                  : `${subjects.length} subjects · ${totalTopics} topics`}
              </Text>
            </View>
            <Pressable
              onPress={resetAndClose}
              hitSlop={8}
              accessibilityLabel="Close import"
              style={styles.closeBtn}
            >
              <X size={22} strokeWidth={2} color={t.fg} />
            </Pressable>
          </View>

          {step === 'INPUT' ? (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {inlineError ? (
                <View
                  style={[
                    styles.errorBox,
                    { borderColor: t.nowFill, backgroundColor: t.plane },
                  ]}
                >
                  <View style={styles.errorHead}>
                    <AlertCircle size={16} strokeWidth={2.2} color={t.nowText} />
                    <Text style={[TYPE.label, { color: t.nowText, flex: 1 }]}>
                      COULD NOT READ FILE
                    </Text>
                  </View>
                  <Text style={[TYPE.bodyMuted, { color: t.fg, marginTop: 4 }]}>
                    {inlineError}
                  </Text>
                  <Pressable
                    onPress={() => pasteInputRef.current?.focus()}
                    style={styles.errorAction}
                  >
                    <Text style={[TYPE.label, { color: t.actionText }]}>
                      PASTE TEXT BELOW →
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              <Pressable
                onPress={handlePickFile}
                disabled={loadingFile}
                accessibilityRole="button"
                style={[styles.fileBtn, { backgroundColor: t.actionFill, opacity: loadingFile ? 0.85 : 1 }]}
              >
                {loadingFile ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={t.onFill} />
                    <Text style={[styles.fileBtnText, { color: t.onFill }]}>
                      Reading & parsing file...
                    </Text>
                  </View>
                ) : (
                  <View style={styles.loadingRow}>
                    <FileUp size={17} strokeWidth={2.2} color={t.onFill} />
                    <Text style={[styles.fileBtnText, { color: t.onFill }]}>
                      Pick File (.pdf, .docx, .txt, .csv, .rtf)
                    </Text>
                  </View>
                )}
              </Pressable>

              <Text style={[TYPE.label, { color: t.inkMuted, marginTop: 6 }]}>
                OR PASTE SYLLABUS TEXT
              </Text>
              <TextInput
                ref={pasteInputRef}
                value={rawText}
                onChangeText={(txt) => {
                  setRawText(txt);
                  if (inlineError) setInlineError(null);
                }}
                multiline
                placeholder={SAMPLE_PLACEHOLDER}
                placeholderTextColor={t.inkMuted}
                style={[
                  styles.pasteBox,
                  { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane },
                ]}
              />

              <Pressable
                onPress={handleParsePaste}
                accessibilityRole="button"
                style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}
              >
                <Text style={[styles.btnText, { color: t.fg }]}>Preview Pasted Text →</Text>
              </Pressable>

              <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                Scanned image PDFs or password-locked files can’t be read offline — copy-paste the syllabus text above or save as .docx / .txt (max 8 MB).
              </Text>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {warnings.map((w, i) => (
                <View key={i} style={[styles.errorBox, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
                  <Text style={[TYPE.meta, { color: t.nowText }]}>{w}</Text>
                </View>
              ))}

              <View style={styles.field}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>SYLLABUS NAME</Text>
                <TextInput
                  value={workspaceName}
                  onChangeText={setWorkspaceName}
                  style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.plane }]}
                />
              </View>

              <View style={styles.row}>
                {(
                  [
                    ['NEW', 'New Syllabus'],
                    ['APPEND', 'Add to Current'],
                  ] as const
                ).map(([m, label]) => {
                  const active = importMode === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setImportMode(m)}
                      style={[
                        styles.modeBtn,
                        {
                          borderColor: active ? t.actionFill : t.controlOutline,
                          backgroundColor: active ? t.actionFill : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: active ? t.onFill : t.fg }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {subjects.map((sub, sIdx) => {
                const isExpanded = Boolean(expandedSubjects[sIdx]);
                const visibleTopics = isExpanded
                  ? sub.topics
                  : sub.topics.slice(0, PREVIEW_TOPIC_CAP);
                const hiddenCount = Math.max(0, sub.topics.length - visibleTopics.length);

                return (
                  <View key={sIdx} style={[styles.subCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                    <View style={styles.row}>
                      <TextInput
                        value={sub.name}
                        onChangeText={(txt) => updateSubject(sIdx, { name: txt })}
                        placeholder="Subject name"
                        placeholderTextColor={t.inkMuted}
                        style={[styles.subTitleInput, { color: t.fg, borderBottomColor: t.hairline }]}
                      />
                      <Pressable onPress={() => removeSubject(sIdx)} hitSlop={8}>
                        <Text style={[TYPE.meta, { color: t.nowText }]}>Remove</Text>
                      </Pressable>
                    </View>

                    <View style={[styles.row, { alignItems: 'center', marginTop: 2 }]}>
                      <Pressable
                        onPress={() =>
                          updateSubject(sIdx, {
                            suggestedClassMode: !sub.suggestedClassMode,
                            suggestedClassCount: sub.suggestedClassCount || 30,
                          })
                        }
                        style={[
                          styles.miniPill,
                          {
                            borderColor: sub.suggestedClassMode ? t.actionFill : t.controlOutline,
                            backgroundColor: sub.suggestedClassMode ? t.actionFill : 'transparent',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontFamily: FONTS.bold,
                            fontSize: 12,
                            color: sub.suggestedClassMode ? t.onFill : t.fg,
                          }}
                        >
                          {sub.suggestedClassMode ? 'Class Mode ON' : 'Class Mode'}
                        </Text>
                      </Pressable>
                      {sub.suggestedClassMode ? (
                        <>
                          <TextInput
                            value={String(sub.suggestedClassCount || 30)}
                            onChangeText={(v) =>
                              updateSubject(sIdx, { suggestedClassCount: Number(v) || 0 })
                            }
                            keyboardType="number-pad"
                            style={[
                              styles.numInput,
                              { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg },
                            ]}
                          />
                          <Text style={[TYPE.meta, { color: t.inkMuted }]}>classes</Text>
                        </>
                      ) : null}
                    </View>

                    {visibleTopics.map((tp, tIdx) => (
                      <View key={tIdx} style={styles.topicEditRow}>
                        <View style={styles.flex1}>
                          <TextInput
                            value={tp.title}
                            onChangeText={(txt) => updateTopicTitle(sIdx, tIdx, txt)}
                            placeholder="Topic title"
                            placeholderTextColor={t.inkMuted}
                            style={[styles.topicInput, { color: t.fg, borderColor: t.hairline }]}
                          />
                          {tp.subtopics.length > 0 ? (
                            <Text style={[TYPE.meta, { color: t.inkMuted, marginTop: 2 }]}>
                              Subtopics: {tp.subtopics.join(', ')}
                            </Text>
                          ) : null}
                        </View>
                        <Pressable onPress={() => removeTopic(sIdx, tIdx)} hitSlop={8}>
                          <Text style={[TYPE.meta, { color: t.inkMuted }]}>✕</Text>
                        </Pressable>
                      </View>
                    ))}

                    {hiddenCount > 0 ? (
                      <Pressable
                        onPress={() => setExpandedSubjects((prev) => ({ ...prev, [sIdx]: true }))}
                        style={styles.showMoreBtn}
                      >
                        <Text style={[TYPE.label, { color: t.actionText }]}>
                          Show all {sub.topics.length} topics ({hiddenCount} more)
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable onPress={() => addTopicToSub(sIdx)} style={styles.addTopicLink}>
                      <Text style={[TYPE.label, { color: t.actionText }]}>+ ADD TOPIC</Text>
                    </Pressable>
                  </View>
                );
              })}

              <Pressable onPress={addEmptySubject} style={[styles.secondaryBtn, { borderColor: t.controlOutline }]}>
                <Text style={[styles.btnText, { color: t.actionText }]}>+ Add Subject</Text>
              </Pressable>

              <View style={[styles.subCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                <View style={styles.rowBetween}>
                  <Text style={[TYPE.body, { color: t.fg }]}>Spread across days</Text>
                  <Pressable
                    onPress={() => setSpreadEnabled((v) => !v)}
                    style={[
                      styles.miniPill,
                      {
                        borderColor: spreadEnabled ? t.actionFill : t.controlOutline,
                        backgroundColor: spreadEnabled ? t.actionFill : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: spreadEnabled ? t.onFill : t.fg }}>
                      {spreadEnabled ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                </View>

                {spreadEnabled ? (
                  <View style={styles.row}>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>Topics / day</Text>
                      <TextInput
                        value={topicsPerDay}
                        onChangeText={setTopicsPerDay}
                        keyboardType="number-pad"
                        style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
                      />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[TYPE.meta, { color: t.inkMuted }]}>Mins / topic</Text>
                      <TextInput
                        value={minsPerTopic}
                        onChangeText={setMinsPerTopic}
                        keyboardType="number-pad"
                        style={[styles.input, { borderColor: t.controlOutline, color: t.fg, backgroundColor: t.bg }]}
                      />
                    </View>
                    <Pressable
                      onPress={() => setIncludeWeekends((v) => !v)}
                      style={[
                        styles.miniPill,
                        { alignSelf: 'flex-end', height: 42, borderColor: t.controlOutline, backgroundColor: t.bg },
                      ]}
                    >
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: t.fg }}>
                        {includeWeekends ? 'Daily' : 'Mon–Fri'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              <View style={styles.row}>
                <Pressable onPress={() => setStep('INPUT')} style={[styles.secondaryBtn, styles.flex1, { borderColor: t.controlOutline }]}>
                  <Text style={[styles.btnText, { color: t.fg }]}>← Back</Text>
                </Pressable>
                <Pressable onPress={handleSave} style={[styles.fileBtn, styles.flex1, { backgroundColor: t.actionFill }]}>
                  <Text style={[styles.fileBtnText, { color: t.onFill }]}>Save Syllabus</Text>
                </Pressable>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </KeyboardAvoidingView>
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
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontFamily: FONTS.bold, fontSize: 14 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  fileBtn: {
    minHeight: 52,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fileBtnText: { fontFamily: FONTS.bold, fontSize: 14 },
  secondaryBtn: {
    minHeight: 48,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pasteBox: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    minHeight: 200,
    padding: 14,
    textAlignVertical: 'top',
    fontFamily: FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  errorBox: {
    borderWidth: GRID.ruleThick,
    borderLeftWidth: 4,
    padding: 14,
  },
  errorHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errorAction: { marginTop: 8, alignSelf: 'flex-start', paddingVertical: 4 },
  field: { gap: 6 },
  input: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  row: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  modeBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCard: { borderWidth: GRID.ruleHair, padding: 14, gap: 10 },
  subTitleInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 17,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  miniPill: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
    minHeight: 38,
  },
  numInput: {
    width: 64,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontFamily: FONTS.bold,
    fontSize: 14,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  topicEditRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topicInput: {
    borderBottomWidth: 1,
    paddingVertical: 8,
    fontFamily: FONTS.medium,
    fontSize: 14,
  },
  showMoreBtn: { paddingVertical: 8, alignSelf: 'flex-start' },
  addTopicLink: { paddingVertical: 6, alignSelf: 'flex-start' },
});
