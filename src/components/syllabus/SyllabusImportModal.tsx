import React, { useState } from 'react';
import { showKuonAlert } from '../../stores/useDialogStore';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { pickAndParseSyllabusFile } from '../../core/native/syllabusFilePicker';
import {
  parseSyllabusText,
  type ParsedSubjectDraft,
  type ParsedSyllabusDraft,
} from '../../core/syllabusImport/parseSyllabus';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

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

  const [step, setStep] = useState<'INPUT' | 'PREVIEW'>('INPUT');
  const [rawText, setRawText] = useState('');
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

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
    onClose();
  };

  const applyDraft = (draft: ParsedSyllabusDraft, fileLabel: string | null) => {
    setWorkspaceName(draft.workspaceName);
    setSubjects(draft.subjects);
    setWarnings(draft.warnings);
    setSourceFilename(fileLabel);
    setStep('PREVIEW');
  };

  const handlePickFile = async () => {
    setLoadingFile(true);
    try {
      const res = await pickAndParseSyllabusFile();
      if (!res.ok) {
        if (!res.cancelled) showKuonAlert('Could not import file', res.error);
        return;
      }
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      applyDraft(res.draft, res.filename);
    } finally {
      setLoadingFile(false);
    }
  };

  const handleParsePaste = () => {
    if (!rawText.trim()) {
      showKuonAlert('Paste your syllabus', 'Add subjects or topics in the text box first.');
      return;
    }
    const draft = parseSyllabusText(rawText, 'My Syllabus');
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
      showKuonAlert('Add at least one subject', 'Use "+ Add Subject" to add subjects before saving.');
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
        style={{ flex: 1 }}
      >
        <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]}>
          <View style={[styles.header, { borderBottomColor: t.rule }]}>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
                {step === 'INPUT' ? 'Import Syllabus' : 'Preview & Edit'}
              </Text>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                {step === 'INPUT'
                  ? 'Load a Word (.docx), text, CSV, or RTF file offline'
                  : `${subjects.length} subjects · ${totalTopics} topics`}
              </Text>
            </View>
            <Pressable onPress={resetAndClose} hitSlop={8} style={styles.closeBtn}>
              <Text style={[styles.btnText, { color: t.soft }]}>Close</Text>
            </Pressable>
          </View>

          {step === 'INPUT' ? (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <Pressable
                onPress={handlePickFile}
                disabled={loadingFile}
                style={[styles.fileBtn, { backgroundColor: t.ink }]}
              >
                <Text style={[styles.fileBtnText, { color: t.onInk }]}>
                  {loadingFile ? 'Reading file...' : 'Pick File (.docx, .txt, .md, .csv, .rtf)'}
                </Text>
              </Pressable>

              <Text style={[SWISS_TYPE.eyebrow, { color: t.soft, marginTop: 8 }]}>
                OR PASTE SYLLABUS TEXT
              </Text>
              <TextInput
                value={rawText}
                onChangeText={setRawText}
                multiline
                placeholder={SAMPLE_PLACEHOLDER}
                placeholderTextColor={t.soft}
                style={[
                  styles.pasteBox,
                  { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                ]}
              />

              <Pressable
                onPress={handleParsePaste}
                style={[styles.secondaryBtn, { borderColor: t.rule }]}
              >
                <Text style={[styles.btnText, { color: t.text }]}>Preview Pasted Text →</Text>
              </Pressable>

              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Tip: Old binary .doc files can’t be read offline — save as .docx in Word/Docs or copy-paste the text here.
              </Text>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {warnings.map((w, i) => (
                <View key={i} style={[styles.warnBox, { borderColor: t.rose, backgroundColor: t.wash }]}>
                  <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>{w}</Text>
                </View>
              ))}

              <View style={styles.field}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Syllabus Name</Text>
                <TextInput
                  value={workspaceName}
                  onChangeText={setWorkspaceName}
                  style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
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
                          borderColor: active ? t.ink : t.rule,
                          backgroundColor: active ? t.ink : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: active ? t.onInk : t.text }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {subjects.map((sub, sIdx) => (
                <View key={sIdx} style={[styles.subCard, { borderColor: t.rule }]}>
                  <View style={styles.row}>
                    <TextInput
                      value={sub.name}
                      onChangeText={(txt) => updateSubject(sIdx, { name: txt })}
                      placeholder="Subject name"
                      placeholderTextColor={t.soft}
                      style={[styles.subTitleInput, { color: t.text, borderBottomColor: t.line }]}
                    />
                    <Pressable onPress={() => removeSubject(sIdx)} hitSlop={8}>
                      <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>Remove</Text>
                    </Pressable>
                  </View>

                  <View style={[styles.row, { alignItems: 'center', marginTop: 4 }]}>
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
                          borderColor: sub.suggestedClassMode ? t.ink : t.rule,
                          backgroundColor: sub.suggestedClassMode ? t.ink : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontFamily: ANEK_FONTS.bold,
                          fontSize: 12,
                          color: sub.suggestedClassMode ? t.onInk : t.text,
                        }}
                      >
                        {sub.suggestedClassMode ? 'Class Mode ON' : 'Class Mode'}
                      </Text>
                    </Pressable>
                    {sub.suggestedClassMode ? (
                      <TextInput
                        value={String(sub.suggestedClassCount || 30)}
                        onChangeText={(v) =>
                          updateSubject(sIdx, { suggestedClassCount: Number(v) || 0 })
                        }
                        keyboardType="number-pad"
                        style={[
                          styles.numInput,
                          { borderColor: t.rule, color: t.text, backgroundColor: t.wash },
                        ]}
                      />
                    ) : null}
                    {sub.suggestedClassMode ? (
                      <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>classes</Text>
                    ) : null}
                  </View>

                  {sub.topics.map((tp, tIdx) => (
                    <View key={tIdx} style={styles.topicEditRow}>
                      <View style={styles.flex1}>
                        <TextInput
                          value={tp.title}
                          onChangeText={(txt) => updateTopicTitle(sIdx, tIdx, txt)}
                          placeholder="Topic title"
                          placeholderTextColor={t.soft}
                          style={[styles.topicInput, { color: t.text, borderColor: t.line }]}
                        />
                        {tp.subtopics.length > 0 ? (
                          <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>
                            Subtopics: {tp.subtopics.join(', ')}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable onPress={() => removeTopic(sIdx, tIdx)} hitSlop={8}>
                        <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>✕</Text>
                      </Pressable>
                    </View>
                  ))}

                  <Pressable onPress={() => addTopicToSub(sIdx)} style={styles.addTopicLink}>
                    <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>+ Add topic</Text>
                  </Pressable>
                </View>
              ))}

              <Pressable onPress={addEmptySubject} style={[styles.secondaryBtn, { borderColor: t.rule }]}>
                <Text style={[styles.btnText, { color: t.ink }]}>+ Add Subject</Text>
              </Pressable>

              {/* Optional auto-spread scheduler */}
              <View style={[styles.subCard, { borderColor: t.rule, backgroundColor: t.wash }]}>
                <View style={styles.rowBetween}>
                  <Text style={[SWISS_TYPE.body, { color: t.text, fontFamily: ANEK_FONTS.semibold }]}>
                    Spread across days
                  </Text>
                  <Pressable
                    onPress={() => setSpreadEnabled((v) => !v)}
                    style={[
                      styles.miniPill,
                      {
                        borderColor: spreadEnabled ? t.ink : t.rule,
                        backgroundColor: spreadEnabled ? t.ink : 'transparent',
                      },
                    ]}
                  >
                    <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: spreadEnabled ? t.onInk : t.text }}>
                      {spreadEnabled ? 'ON' : 'OFF'}
                    </Text>
                  </Pressable>
                </View>

                {spreadEnabled ? (
                  <View style={styles.row}>
                    <View style={styles.flex1}>
                      <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Topics / day</Text>
                      <TextInput
                        value={topicsPerDay}
                        onChangeText={setTopicsPerDay}
                        keyboardType="number-pad"
                        style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.paper }]}
                      />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Mins / topic</Text>
                      <TextInput
                        value={minsPerTopic}
                        onChangeText={setMinsPerTopic}
                        keyboardType="number-pad"
                        style={[styles.input, { borderColor: t.rule, color: t.text, backgroundColor: t.paper }]}
                      />
                    </View>
                    <Pressable
                      onPress={() => setIncludeWeekends((v) => !v)}
                      style={[
                        styles.miniPill,
                        { alignSelf: 'flex-end', height: 42, borderColor: t.rule, backgroundColor: t.paper },
                      ]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.text }}>
                        {includeWeekends ? 'Daily' : 'Mon–Fri'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>

              <View style={styles.row}>
                <Pressable onPress={() => setStep('INPUT')} style={[styles.secondaryBtn, styles.flex1, { borderColor: t.rule }]}>
                  <Text style={[styles.btnText, { color: t.text }]}>← Back</Text>
                </Pressable>
                <Pressable onPress={handleSave} style={[styles.fileBtn, styles.flex1, { backgroundColor: t.donebg }]}>
                  <Text style={[styles.fileBtnText, { color: t.onDone }]}>Save Syllabus</Text>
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
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: RULE_WIDTH,
    gap: 12,
  },
  closeBtn: { paddingVertical: 6, paddingHorizontal: 8 },
  btnText: { fontFamily: ANEK_FONTS.bold, fontSize: 13 },
  body: { padding: 20, gap: 16, paddingBottom: 40 },
  fileBtn: {
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  fileBtnText: { fontFamily: ANEK_FONTS.bold, fontSize: 14 },
  secondaryBtn: {
    height: 46,
    borderWidth: RULE_WIDTH,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pasteBox: {
    borderWidth: RULE_WIDTH,
    minHeight: 220,
    padding: 14,
    textAlignVertical: 'top',
    fontFamily: ANEK_FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  warnBox: { borderWidth: RULE_WIDTH, padding: 12 },
  field: { gap: 6 },
  input: {
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 14,
  },
  row: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  modeBtn: {
    flex: 1,
    height: 42,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subCard: { borderWidth: RULE_WIDTH, padding: 14, gap: 10 },
  subTitleInput: {
    flex: 1,
    fontFamily: ANEK_FONTS.bold,
    fontSize: 17,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  miniPill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  numInput: {
    width: 64,
    borderWidth: RULE_WIDTH,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontFamily: ANEK_FONTS.bold,
    fontSize: 14,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  topicEditRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topicInput: {
    borderBottomWidth: 1,
    paddingVertical: 6,
    fontFamily: ANEK_FONTS.medium,
    fontSize: 14,
  },
  addTopicLink: { paddingVertical: 4, alignSelf: 'flex-start' },
});
