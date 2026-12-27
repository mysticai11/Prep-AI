import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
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
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  FileUp,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react-native';
import { Segmented } from '../primitives';
import { showKuonAlert } from '../../stores/useDialogStore';
import { pickAndParseSyllabusFile } from '../../core/native/syllabusFilePicker';
import {
  parseSyllabusText,
  type ParsedSyllabusDraft,
} from '../../core/syllabusImport/parseSyllabus';
import {
  computeImportSummary,
  enhanceParsedSyllabus,
  mergeDuplicateDraftTopics,
  suggestOfflineBreakdown,
  type EnhancedSubjectDraft,
  type EnhancedTopicDraft,
} from '../../core/syllabusIntelligence/importEnhancer';
import type { ImportParseMode, SourceType } from '../../core/syllabusIntelligence/types';
import { useExamStore } from '../../stores/useExamStore';
import { useLearningStore } from '../../stores/useLearningStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID, RADIUS, TYPE } from '../../theme/tokens';

const PREVIEW_TOPIC_CAP = 12;

const IMPORT_MODE_OPTIONS: ReadonlyArray<{ value: ImportParseMode; label: string }> = [
  { value: 'STRUCTURED', label: 'Keep structured' },
  { value: 'EXPAND_BROAD', label: 'Expand broad' },
];

const SAMPLE_PLACEHOLDER = `Reasoning
- Inequality
- Syllogism
- Blood Relations

Quantitative Aptitude
- Percentage: Successive %, Venn Diagrams
- Ratio & Proportion`;

function badgeText(src: SourceType): string {
  switch (src) {
    case 'IMPORTED':
      return 'Imported';
    case 'GENERATED':
      return 'Suggested';
    case 'MODIFIED':
      return 'Edited';
    default:
      return 'Manual';
  }
}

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
  const importEnhancedDraftMetadata = useLearningStore((s) => s.importEnhancedDraftMetadata);
  const pasteInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [step, setStep] = useState<'INPUT' | 'PREVIEW'>('INPUT');
  const [parseMode, setParseMode] = useState<ImportParseMode>('STRUCTURED');
  const [rawText, setRawText] = useState('');
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<number, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});

  const [workspaceName, setWorkspaceName] = useState('My Syllabus');
  const [importMode, setImportMode] = useState<'NEW' | 'APPEND'>('NEW');
  const [subjects, setSubjects] = useState<EnhancedSubjectDraft[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [newSubDraft, setNewSubDraft] = useState<Record<string, string>>({});

  const [spreadEnabled, setSpreadEnabled] = useState(true);
  const [topicsPerDay, setTopicsPerDay] = useState('2');
  const [minsPerTopic, setMinsPerTopic] = useState('45');
  const [includeWeekends, setIncludeWeekends] = useState(false);

  const summary = useMemo(() => computeImportSummary(subjects), [subjects]);

  const resetAndClose = () => {
    setStep('INPUT');
    setRawText('');
    setSourceFilename(null);
    setSubjects([]);
    setWarnings([]);
    setInlineError(null);
    setExpandedSubjects({});
    setExpandedTopics({});
    setNewSubDraft({});
    onClose();
  };

  const applyDraft = (draft: ParsedSyllabusDraft, fileLabel: string | null) => {
    setInlineError(null);
    const enhanced = enhanceParsedSyllabus(draft, parseMode);
    setWorkspaceName(enhanced.workspaceName);
    setSubjects(enhanced.subjects);
    setWarnings(enhanced.warnings);
    setSourceFilename(fileLabel);
    setExpandedSubjects({});
    setExpandedTopics({});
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

  const updateSubject = (idx: number, patch: Partial<EnhancedSubjectDraft>) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const removeSubject = (idx: number) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const addEmptySubject = () => {
    const id = `subgrp_${Date.now()}`;
    setSubjects((prev) => [
      ...prev,
      {
        id,
        name: `Subject ${prev.length + 1}`,
        originalName: `Subject ${prev.length + 1}`,
        suggestedClassMode: false,
        suggestedClassCount: 0,
        sourceType: 'MANUAL',
        topics: [
          {
            id: `top_${Date.now()}`,
            title: 'New Topic',
            originalTitle: 'New Topic',
            estHours: 1.5,
            sourceType: 'MANUAL',
            subtopics: [],
          },
        ],
      },
    ]);
  };

  const addTopicToSub = (sIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              topics: [
                ...s.topics,
                {
                  id: `top_${Date.now()}_${s.topics.length}`,
                  title: '',
                  originalTitle: '',
                  estHours: 1.5,
                  sourceType: 'MANUAL',
                  subtopics: [],
                },
              ],
            }
          : s,
      ),
    );
    setExpandedSubjects((prev) => ({ ...prev, [sIdx]: true }));
  };

  const updateTopic = (sIdx: number, tIdx: number, patch: Partial<EnhancedTopicDraft>) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx
          ? {
              ...s,
              topics: s.topics.map((tp, j) => (j === tIdx ? { ...tp, ...patch } : tp)),
            }
          : s,
      ),
    );
  };

  const moveTopic = (sIdx: number, tIdx: number, dir: -1 | 1) => {
    setSubjects((prev) =>
      prev.map((s, i) => {
        if (i !== sIdx) return s;
        const swap = tIdx + dir;
        if (swap < 0 || swap >= s.topics.length) return s;
        const next = [...s.topics];
        const tmp = next[tIdx];
        next[tIdx] = next[swap];
        next[swap] = tmp;
        return { ...s, topics: next };
      }),
    );
  };

  const moveTopicToNextSubject = (sIdx: number, tIdx: number) => {
    if (subjects.length < 2) return;
    const targetSIdx = (sIdx + 1) % subjects.length;
    setSubjects((prev) => {
      const tp = prev[sIdx]?.topics[tIdx];
      if (!tp) return prev;
      return prev.map((s, i) => {
        if (i === sIdx) return { ...s, topics: s.topics.filter((_, j) => j !== tIdx) };
        if (i === targetSIdx) return { ...s, topics: [...s.topics, tp] };
        return s;
      });
    });
  };

  const removeTopic = (sIdx: number, tIdx: number) => {
    setSubjects((prev) =>
      prev.map((s, i) =>
        i === sIdx ? { ...s, topics: s.topics.filter((_, j) => j !== tIdx) } : s,
      ),
    );
  };

  const expandOneTopicOffline = (sIdx: number, tIdx: number) => {
    const sub = subjects[sIdx];
    const tp = sub?.topics[tIdx];
    if (!tp) return;
    const sugg = suggestOfflineBreakdown(tp.title, sub.name);
    if (sugg.length === 0) {
      showKuonAlert(
        'No offline template',
        'No built-in breakdown matched this topic. You can add subtopics manually below.',
      );
      return;
    }
    const existingKeys = new Set(tp.subtopics.map((x) => x.title.toLowerCase().trim()));
    const fresh = sugg.filter((x) => !existingKeys.has(x.title.toLowerCase().trim()));
    updateTopic(sIdx, tIdx, { subtopics: [...tp.subtopics, ...fresh] });
    setExpandedTopics((prev) => ({ ...prev, [tp.id]: true }));
  };

  const addSubtopicToTopic = (sIdx: number, tIdx: number, topicId: string) => {
    const text = (newSubDraft[topicId] ?? '').trim();
    if (!text) return;
    const tp = subjects[sIdx]?.topics[tIdx];
    if (!tp) return;
    updateTopic(sIdx, tIdx, {
      subtopics: [
        ...tp.subtopics,
        {
          id: `sub_${Date.now()}`,
          title: text,
          originalTitle: null,
          estMins: 25,
          difficulty: 'MEDIUM',
          priority: 'MEDIUM',
          sourceType: 'MANUAL',
          concepts: [],
        },
      ],
    });
    setNewSubDraft((prev) => ({ ...prev, [topicId]: '' }));
  };

  const removeSubtopicFromTopic = (sIdx: number, tIdx: number, subId: string) => {
    const tp = subjects[sIdx]?.topics[tIdx];
    if (!tp) return;
    updateTopic(sIdx, tIdx, {
      subtopics: tp.subtopics.filter((x) => x.id !== subId),
    });
  };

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
            subtopics: tp.subtopics.map((st) => st.title.trim()).filter(Boolean),
            estHours: tp.estHours,
          })),
      }))
      .filter((s) => s.topics.length > 0 || s.classMode);

    if (cleanedSubjects.length === 0) {
      showKuonAlert('No valid topics', 'Enter at least one topic name or turn on Class Mode.');
      return;
    }

    const res = importCustomSyllabus({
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

    if (res.topicIdBySubjectAndTitle && res.topicIdBySubjectAndTitle.size > 0) {
      importEnhancedDraftMetadata({
        workspaceId: res.workspaceId,
        topicIdBySubjectAndTitle: res.topicIdBySubjectAndTitle,
        subjects,
      });
    }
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
                  : `${summary.stats.subjectsCount} subjects · ${summary.stats.syllabusPointsCount} topics`}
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
                <View style={[styles.errorBox, { borderColor: t.nowFill, backgroundColor: t.plane }]}>
                  <View style={styles.errorHead}>
                    <AlertCircle size={16} strokeWidth={2.2} color={t.nowText} />
                    <Text style={[TYPE.label, { color: t.nowText, flex: 1 }]}>
                      COULD NOT READ FILE
                    </Text>
                  </View>
                  <Text style={[TYPE.bodyMuted, { color: t.fg, marginTop: 4 }]}>
                    {inlineError}
                  </Text>
                  <Pressable onPress={() => pasteInputRef.current?.focus()} style={styles.errorAction}>
                    <Text style={[TYPE.label, { color: t.actionText }]}>PASTE TEXT BELOW →</Text>
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={[TYPE.label, { color: t.inkMuted }]}>IMPORT MODE</Text>
                <Segmented
                  options={IMPORT_MODE_OPTIONS}
                  value={parseMode}
                  onChange={setParseMode}
                />
                <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                  {parseMode === 'STRUCTURED'
                    ? 'Preserves your exact headings, numbering, and wording.'
                    : 'Offers offline editable subtopics for broad topics, labeled "Suggested" (never mixed with official text).'}
                </Text>
              </View>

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
                Scanned image PDFs or password-locked files can’t be read offline — copy-paste text above or save as .docx / .txt (max 8 MB).
              </Text>
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {/* Summary Strip */}
              <View style={[styles.summaryStrip, { backgroundColor: t.plane, borderColor: t.hairline }]}>
                <Text style={[TYPE.meta, { color: t.fg }]}>
                  {`${summary.stats.subjectsCount} subjects · ${summary.stats.syllabusPointsCount} topics · ${summary.stats.detectedSubtopicsCount} imported subtopics`}
                  {summary.stats.generatedSubtopicsCount > 0
                    ? ` · ${summary.stats.generatedSubtopicsCount} suggested`
                    : ''}
                  {summary.stats.duplicatesCount > 0
                    ? ` · ${summary.stats.duplicatesCount} dupes`
                    : ''}
                  {summary.stats.ambiguousCount > 0
                    ? ` · ${summary.stats.ambiguousCount} review`
                    : ''}
                </Text>
                {summary.stats.duplicatesCount > 0 ? (
                  <Pressable
                    onPress={() => setSubjects((prev) => mergeDuplicateDraftTopics(prev))}
                    style={styles.mergeLink}
                  >
                    <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                      MERGE DUPLICATES
                    </Text>
                  </Pressable>
                ) : null}
              </View>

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
                  returnKeyType="done"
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
                  <View key={sub.id} style={[styles.subCard, { borderColor: t.hairline, backgroundColor: t.plane }]}>
                    <View style={styles.row}>
                      <TextInput
                        value={sub.name}
                        onChangeText={(txt) =>
                          updateSubject(sIdx, {
                            name: txt,
                            sourceType:
                              sub.originalName && txt !== sub.originalName
                                ? 'MODIFIED'
                                : sub.sourceType,
                          })
                        }
                        placeholder="Subject name"
                        placeholderTextColor={t.inkMuted}
                        style={[styles.subTitleInput, { color: t.fg, borderBottomColor: t.hairline }]}
                      />
                      <Pressable onPress={() => removeSubject(sIdx)} hitSlop={8}>
                        <Text style={[TYPE.meta, { color: t.nowText }]}>Remove</Text>
                      </Pressable>
                    </View>

                    {visibleTopics.map((tp, tIdx) => {
                      const tpOpen = Boolean(expandedTopics[tp.id]);
                      const hasDiffOrig = tp.originalTitle && tp.originalTitle !== tp.title;
                      return (
                        <View key={tp.id} style={[styles.topicBox, { borderBottomColor: t.hairline }]}>
                          <View style={styles.topicEditRow}>
                            <View style={styles.flex1}>
                              <TextInput
                                value={tp.title}
                                onChangeText={(txt) =>
                                  updateTopic(sIdx, tIdx, {
                                    title: txt,
                                    sourceType:
                                      tp.originalTitle && txt !== tp.originalTitle
                                        ? 'MODIFIED'
                                        : tp.sourceType,
                                  })
                                }
                                placeholder="Topic title"
                                placeholderTextColor={t.inkMuted}
                                style={[styles.topicInput, { color: t.fg, borderColor: t.hairline }]}
                              />
                              <Text style={[TYPE.meta, { color: tp.sourceType === 'GENERATED' ? t.actionText : t.inkMuted, marginTop: 2 }]}>
                                {badgeText(tp.sourceType)} · {tp.subtopics.length} subtopic{tp.subtopics.length === 1 ? '' : 's'}
                              </Text>
                            </View>
                            <Pressable
                              onPress={() => moveTopic(sIdx, tIdx, -1)}
                              disabled={tIdx === 0}
                              style={styles.tinyHit}
                              accessibilityLabel="Move topic up"
                            >
                              <ArrowUp size={15} strokeWidth={2} color={tIdx === 0 ? t.hairline : t.fg} />
                            </Pressable>
                            <Pressable
                              onPress={() => moveTopic(sIdx, tIdx, 1)}
                              disabled={tIdx === sub.topics.length - 1}
                              style={styles.tinyHit}
                              accessibilityLabel="Move topic down"
                            >
                              <ArrowDown size={15} strokeWidth={2} color={tIdx === sub.topics.length - 1 ? t.hairline : t.fg} />
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                setExpandedTopics((prev) => ({ ...prev, [tp.id]: !tpOpen }))
                              }
                              style={styles.tinyHit}
                              accessibilityLabel="Toggle subtopics"
                            >
                              {tpOpen ? (
                                <ChevronUp size={16} strokeWidth={2} color={t.inkMuted} />
                              ) : (
                                <ChevronDown size={16} strokeWidth={2} color={t.inkMuted} />
                              )}
                            </Pressable>
                            <Pressable onPress={() => removeTopic(sIdx, tIdx)} style={styles.tinyHit}>
                              <Trash2 size={15} strokeWidth={1.9} color={t.inkMuted} />
                            </Pressable>
                          </View>

                          {tpOpen ? (
                            <View style={styles.topicDetail}>
                              <View style={styles.detailActionRow}>
                                <Pressable onPress={() => expandOneTopicOffline(sIdx, tIdx)}>
                                  <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                                    EXPAND OFFLINE
                                  </Text>
                                </Pressable>
                                {subjects.length > 1 ? (
                                  <Pressable onPress={() => moveTopicToNextSubject(sIdx, tIdx)}>
                                    <Text style={[TYPE.label, { color: t.fg, fontSize: 11 }]}>
                                      MOVE TO NEXT SUBJECT
                                    </Text>
                                  </Pressable>
                                ) : null}
                                {hasDiffOrig ? (
                                  <Pressable
                                    onPress={() =>
                                      updateTopic(sIdx, tIdx, {
                                        title: tp.originalTitle,
                                        sourceType: 'IMPORTED',
                                      })
                                    }
                                    style={styles.restoreRow}
                                  >
                                    <RotateCcw size={12} strokeWidth={2} color={t.actionText} />
                                    <Text style={[TYPE.label, { color: t.actionText, fontSize: 11 }]}>
                                      RESTORE
                                    </Text>
                                  </Pressable>
                                ) : null}
                              </View>

                              {tp.subtopics.map((st) => (
                                <View key={st.id} style={styles.stRow}>
                                  <Text style={[TYPE.meta, { color: t.fg, flex: 1 }]}>
                                    • {st.title}{' '}
                                    <Text style={{ color: t.inkMuted }}>({badgeText(st.sourceType)})</Text>
                                  </Text>
                                  <Pressable
                                    onPress={() => removeSubtopicFromTopic(sIdx, tIdx, st.id)}
                                    hitSlop={6}
                                  >
                                    <Text style={[TYPE.meta, { color: t.nowText }]}>×</Text>
                                  </Pressable>
                                </View>
                              ))}

                              <View style={styles.addStRow}>
                                <TextInput
                                  value={newSubDraft[tp.id] ?? ''}
                                  onChangeText={(txt) =>
                                    setNewSubDraft((prev) => ({ ...prev, [tp.id]: txt }))
                                  }
                                  placeholder="Add subtopic..."
                                  placeholderTextColor={t.inkMuted}
                                  returnKeyType="done"
                                  onSubmitEditing={() => addSubtopicToTopic(sIdx, tIdx, tp.id)}
                                  style={[
                                    styles.stInput,
                                    { borderColor: t.hairline, color: t.fg, backgroundColor: t.bg },
                                  ]}
                                />
                                <Pressable
                                  onPress={() => addSubtopicToTopic(sIdx, tIdx, tp.id)}
                                  style={[styles.stAddBtn, { borderColor: t.controlOutline }]}
                                >
                                  <Plus size={14} strokeWidth={2.2} color={t.actionText} />
                                </Pressable>
                              </View>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}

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
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: FONTS.bold, fontSize: 14 },
  body: { padding: 16, gap: 14, paddingBottom: 40 },
  summaryStrip: {
    borderWidth: GRID.ruleHair,
    padding: 12,
    gap: 6,
  },
  mergeLink: { alignSelf: 'flex-start', paddingVertical: 2 },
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
    minHeight: 180,
    padding: 14,
    textAlignVertical: 'top',
    fontFamily: FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  errorBox: { borderWidth: GRID.ruleThick, borderLeftWidth: 4, padding: 14 },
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
  topicBox: { borderBottomWidth: GRID.ruleHair, paddingBottom: 8 },
  topicEditRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  topicInput: { borderBottomWidth: 1, paddingVertical: 6, fontFamily: FONTS.medium, fontSize: 14 },
  tinyHit: { width: 34, height: 38, alignItems: 'center', justifyContent: 'center' },
  topicDetail: { paddingTop: 8, gap: 6 },
  detailActionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
  restoreRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  addStRow: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 4 },
  stInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 8,
    minHeight: 36,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  stAddBtn: {
    width: 38,
    height: 36,
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  showMoreBtn: { paddingVertical: 8, alignSelf: 'flex-start' },
  addTopicLink: { paddingVertical: 6, alignSelf: 'flex-start' },
});
