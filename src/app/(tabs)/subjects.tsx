import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn } from 'react-native-reanimated';
import { GlobalSearchModal } from '../../components/GlobalSearchModal';
import { RichAtlasBody, RichQuestionStem } from '../../components/RichEditorialText';
import { SheetModal } from '../../components/SheetModal';
import { ClassMatrixPanel } from '../../components/subjects/ClassMatrixPanel';
import { FullSyllabusLedger } from '../../components/subjects/FullSyllabusLedger';
import {
  CustomizeSubjectSheet,
  TopicEditorSheet,
} from '../../components/subjects/SubjectEditors';
import { PlanSubjectSheet } from '../../components/subjects/PlanSubjectSheet';
import { CbtPyqMockModal } from '../../components/engines/CbtPyqMockModal';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { computeSharedAndDeltaCounts } from '../../core/maintenanceLoop';
import {
  computeCrossExamReadinessPct,
  projectWorkspaceTopics,
} from '../../core/knowledgeGraph';
import { formatDiagnosticBandLabel } from '../../core/diagnosticEngine';
import { findClassesLinkedToTopic } from '../../core/schedule';
import { openPersistedPdf, pickAndPersistPdf } from '../../core/native/sfxAndPdf';
import type { DbCanonicalTopicRow } from '../../db/repository';
import { useExamStore } from '../../stores/useExamStore';
import { useTokens } from '../../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../../theme/tokens';

type BbCategoryFilter = 'ALL' | 'SYN_ANT' | 'IDIOM' | 'OWS' | 'PREPOSITION' | 'HOMONYM' | 'SPELLING';

export default function SubjectsScreen() {
  const t = useTokens();
  const activeWorkspaceId = useExamStore((s) => s.activeWorkspaceId);
  const selectedDayIndex = useExamStore((s) => s.selectedDayIndex);
  const workspaces = useExamStore((s) => s.workspaces);
  const canonicalTopics = useExamStore((s) => s.canonicalTopics);
  const workspaceTopics = useExamStore((s) => s.workspaceTopics);
  const subjectConfigs = useExamStore((s) => s.subjectConfigs);
  const courseClasses = useExamStore((s) => s.courseClasses);
  const cheatSheets = useExamStore((s) => s.cheatSheets);
  const atlasChapters = useExamStore((s) => s.atlasChapters);
  const blackbookItems = useExamStore((s) => s.blackbookItems);
  const pyqQuestions = useExamStore((s) => s.pyqQuestions);

  const cycleTopicMastery = useExamStore((s) => s.cycleTopicMastery);
  const toggleTopicSubtopicDone = useExamStore((s) => s.toggleTopicSubtopicDone);
  const toggleTopicSkipped = useExamStore((s) => s.toggleTopicSkipped);
  const attachTopicPdf = useExamStore((s) => s.attachTopicPdf);
  const saveCheatSheet = useExamStore((s) => s.saveCheatSheet);
  const toggleUrduPaper2 = useExamStore((s) => s.toggleUrduPaper2);
  const cycleBlackbookPass = useExamStore((s) => s.cycleBlackbookPass);
  const subjectsViewMode = useExamStore((s) => s.subjectsViewMode);
  const setSubjectsViewMode = useExamStore((s) => s.setSubjectsViewMode);
  const subjectsSegment = useExamStore((s) => s.subjectsSegment);
  const setSubjectsSegment = useExamStore((s) => s.setSubjectsSegment);
  const triggerSakuga = useSakugaStore((s) => s.trigger);

  const segment = subjectsSegment;
  const setSegment = setSubjectsSegment;
  const [sortByYield, setSortByYield] = useState(true);
  const [deltaOnly, setDeltaOnly] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [showSkipped, setShowSkipped] = useState(false);
  const [bbPassFilter, setBbPassFilter] = useState<0 | 1 | 2 | 3>(0);
  const [bbCatFilter, setBbCatFilter] = useState<BbCategoryFilter>('ALL');
  const [bbRevealed, setBbRevealed] = useState<Record<string, boolean>>({});
  const [pyqFormatFilter, setPyqFormatFilter] = useState<'ALL' | 'MULTI_STATEMENT' | 'PASSAGE_GROUP' | 'MATCH_LIST'>('ALL');
  const [drawerSubject, setDrawerSubject] = useState<string | null>(null);
  const [draftSheet, setDraftSheet] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [showCbt, setShowCbt] = useState(false);
  const [cbtTopicFilter, setCbtTopicFilter] = useState<string | null>(null);
  const [customizeSub, setCustomizeSub] = useState<string | null>(null);
  const [showPlanSubject, setShowPlanSubject] = useState(false);
  const [topicEditorState, setTopicEditorState] = useState<{
    visible: boolean;
    mode: 'CREATE' | 'EDIT';
    defaultSubject: string;
    topic: DbCanonicalTopicRow | null;
    isDelta: boolean;
  }>({ visible: false, mode: 'CREATE', defaultSubject: 'Computers', topic: null, isDelta: false });

  const ws = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const subjects: string[] = useMemo(() => {
    try {
      return JSON.parse(ws?.subjects_json ?? '["Computers","Maths","GK & J&K","English"]');
    } catch {
      return ['Computers', 'Maths', 'GK & J&K', 'English'];
    }
  }, [ws?.subjects_json]);

  const enriched = useMemo(
    () =>
      projectWorkspaceTopics({
        workspaceId: activeWorkspaceId,
        canonicalTopics,
        workspaceTopics,
        sortByYield,
      }),
    [activeWorkspaceId, canonicalTopics, workspaceTopics, sortByYield],
  );
  const readiness = useMemo(() => computeCrossExamReadinessPct(enriched), [enriched]);
  const sharedDelta = useMemo(
    () =>
      computeSharedAndDeltaCounts({
        workspaceId: activeWorkspaceId,
        canonicalTopics,
        workspaceTopics,
      }),
    [activeWorkspaceId, canonicalTopics, workspaceTopics],
  );

  const activeTopics = useMemo(
    () =>
      enriched.filter(
        (e) =>
          e.topic.skipped !== 1 &&
          (selectedSubject === 'ALL' || e.topic.subject === selectedSubject) &&
          (!deltaOnly || e.isDelta),
      ),
    [enriched, selectedSubject, deltaOnly],
  );
  const skippedTopics = useMemo(
    () => enriched.filter((e) => e.topic.skipped === 1),
    [enriched],
  );

  const filteredAtlas = useMemo(
    () =>
      atlasChapters.filter((ch) => {
        if (selectedSubject !== 'ALL' && ch.subject !== selectedSubject) return false;
        try {
          const ids = JSON.parse(ch.workspace_ids_json) as string[];
          return activeWorkspaceId === 'general' || ids.includes(activeWorkspaceId);
        } catch {
          return true;
        }
      }),
    [atlasChapters, selectedSubject, activeWorkspaceId],
  );

  const filteredBlackbook = useMemo(
    () =>
      blackbookItems.filter((bb) => {
        if (bbPassFilter !== 0 && bb.pass_level !== bbPassFilter) return false;
        if (bbCatFilter !== 'ALL' && bb.category !== bbCatFilter) return false;
        return true;
      }),
    [blackbookItems, bbPassFilter, bbCatFilter],
  );

  const filteredPyqs = useMemo(
    () =>
      pyqQuestions
        .filter((q) => {
          if (pyqFormatFilter !== 'ALL' && (q.question_format ?? 'SINGLE') !== pyqFormatFilter) return false;
          if (selectedSubject !== 'ALL' && q.subject !== selectedSubject) return false;
          return true;
        })
        .slice(0, 60),
    [pyqQuestions, pyqFormatFilter, selectedSubject],
  );

  const activeClassConfig = useMemo(
    () =>
      selectedSubject !== 'ALL'
        ? subjectConfigs.find(
            (c) =>
              c.workspace_id === activeWorkspaceId &&
              c.subject_id === selectedSubject &&
              c.tracking_mode === 'class_based',
          ) ?? null
        : null,
    [subjectConfigs, activeWorkspaceId, selectedSubject],
  );

  const allWsClassConfigs = useMemo(
    () =>
      subjectConfigs.filter(
        (c) => c.workspace_id === activeWorkspaceId && c.tracking_mode === 'class_based',
      ),
    [subjectConfigs, activeWorkspaceId],
  );

  const openCheatDrawer = (sub: string) => {
    const existing = cheatSheets.find((c) => c.subject_id === sub)?.markdown_content ?? '';
    setDraftSheet(existing);
    setDrawerSubject(sub);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.paper }]} edges={['top']}>
      {/* Simple Masthead */}
      <View style={[styles.header, { borderBottomColor: t.rule }]}>
        <View style={styles.flex1}>
          <Text style={[SWISS_TYPE.headerTitle, { color: t.text }]}>
            {ws?.name}
          </Text>
          <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 3 }]}>
            {sharedDelta.deltaTotal > 0
              ? `${sharedDelta.sharedDone}/${sharedDelta.sharedTotal} shared done · ${sharedDelta.deltaDone}/${sharedDelta.deltaTotal} extra for this exam`
              : `${readiness.done} of ${readiness.total} shared topics done (${readiness.pct}%)`}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowPlanSubject(true)}
          style={[styles.sortPill, { borderColor: t.ink, backgroundColor: t.wash }]}
          hitSlop={6}
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.ink }}>
            Plan Subject
          </Text>
        </Pressable>
        <Pressable
          onPress={() =>
            setTopicEditorState({
              visible: true,
              mode: 'CREATE',
              defaultSubject: selectedSubject !== 'ALL' ? selectedSubject : subjects[0] ?? 'Computers',
              topic: null,
              isDelta: false,
            })
          }
          style={[styles.sortPill, { borderColor: t.rule }]}
          hitSlop={6}
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.text }}>+ Topic</Text>
        </Pressable>
        <Pressable
          onPress={() => setShowSearch(true)}
          style={[styles.searchIconPill, { borderColor: t.rule }]}
          hitSlop={6}
          accessibilityLabel="Search notes and topics"
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: t.text }}>⌕</Text>
        </Pressable>
      </View>

      {/* Primary Flat 1.5dp 2-Segment Toggle: Progress | Full Syllabus */}
      <View style={[styles.topToggleWrap, { borderBottomColor: t.rule }]}>
        <View style={[styles.topToggleBox, { borderColor: t.rule }]}>
          {(
            [
              { id: 'PROGRESS', label: 'Progress' },
              { id: 'FULL_SYLLABUS', label: 'Full Syllabus' },
            ] as const
          ).map((tab, i) => {
            const active = subjectsViewMode === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setSubjectsViewMode(tab.id);
                }}
                style={[
                  styles.topToggleSeg,
                  i === 0 && { borderRightWidth: RULE_WIDTH, borderRightColor: t.rule },
                  active && { backgroundColor: t.ink },
                ]}
              >
                <Text
                  style={{
                    fontFamily: ANEK_FONTS.bold,
                    fontSize: 13.5,
                    color: active ? t.onInk : t.text,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {subjectsViewMode === 'FULL_SYLLABUS' && ws ? (
        <ScrollView contentContainerStyle={styles.list}>
          <FullSyllabusLedger
            workspace={ws}
            subjects={subjects}
            enrichedTopics={enriched}
            subjectConfigs={subjectConfigs}
            courseClasses={courseClasses}
            onEditTopic={(topic) => {
              const wt = workspaceTopics.find(
                (w) => w.workspace_id === activeWorkspaceId && w.topic_id === topic.id,
              );
              setTopicEditorState({
                visible: true,
                mode: 'EDIT',
                defaultSubject: topic.subject,
                topic,
                isDelta: wt?.is_delta === 1,
              });
            }}
            onCustomizeSubject={(sub) => setCustomizeSub(sub)}
          />
        </ScrollView>
      ) : (
        <>
          {/* Compact Sub-Pill Strip Inside Progress: Topics | Notes | Vocab | Practice */}
          <View style={[styles.hScrollWrap, { borderBottomColor: t.rule, backgroundColor: t.wash }]}>
            <ScrollView
              horizontal
              style={styles.hScroll}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subBarInner}
            >
              {(
                [
                  { id: 'SYLLABUS', label: 'Topics' },
                  { id: 'ATLAS', label: 'Notes' },
                  { id: 'BLACKBOOK', label: 'Vocab' },
                  { id: 'PYQ', label: 'Practice' },
                ] as const
              ).map((s) => {
                const active = segment === s.id;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setSegment(s.id)}
                    style={[
                      styles.subPill,
                      {
                        borderColor: active ? t.rose : t.rule,
                        backgroundColor: active ? t.rose : t.paper,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.subPillText,
                        { color: active ? t.onRose : t.text },
                      ]}
                    >
                      {s.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

      {/* Subject Filter Strip (shared across Topics / Notes / Past Qs) */}
      {segment !== 'BLACKBOOK' ? (
        <View style={[styles.hScrollWrap, { borderBottomColor: t.rule }]}>
          <ScrollView
            horizontal
            style={styles.hScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.subBarInner}
          >
            {['ALL', ...subjects].map((sub) => {
              const active = selectedSubject === sub;
              const isClass =
                sub !== 'ALL' &&
                subjectConfigs.some(
                  (c) =>
                    c.workspace_id === activeWorkspaceId &&
                    c.subject_id === sub &&
                    c.tracking_mode === 'class_based',
                );
              return (
                <Pressable
                  key={sub}
                  onPress={() => setSelectedSubject(sub)}
                  style={[
                    styles.subPill,
                    { borderColor: t.rule, backgroundColor: active ? t.text : 'transparent' },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.subPillText,
                      { color: active ? t.paper : t.text },
                    ]}
                  >
                    {sub === 'ALL' ? 'All Subjects' : isClass ? `${sub} (Class)` : sub}
                  </Text>
                </Pressable>
              );
            })}
            {segment === 'SYLLABUS' && selectedSubject !== 'ALL' ? (
              <Pressable
                onPress={() => setCustomizeSub(selectedSubject)}
                style={[styles.subPill, { borderColor: t.ink }]}
              >
                <Text numberOfLines={1} style={[styles.subPillText, { color: t.ink }]}>
                  Settings
                </Text>
              </Pressable>
            ) : null}
            {segment === 'SYLLABUS' ? (
              <Pressable
                onPress={() => setSortByYield((v) => !v)}
                style={[
                  styles.subPill,
                  { borderColor: t.ink, backgroundColor: sortByYield ? t.ink : 'transparent' },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.subPillText, { color: sortByYield ? t.onInk : t.ink }]}
                >
                  {sortByYield ? 'Important first' : 'My order'}
                </Text>
              </Pressable>
            ) : null}
            {segment === 'SYLLABUS' && sharedDelta.deltaTotal > 0 ? (
              <Pressable
                onPress={() => setDeltaOnly((v) => !v)}
                style={[
                  styles.subPill,
                  { borderColor: t.rose, backgroundColor: deltaOnly ? t.rose : 'transparent' },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.subPillText, { color: deltaOnly ? t.onRose : t.rose }]}
                >
                  Extra ({sharedDelta.deltaTotal})
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : (
        <View style={[styles.bbControls, { borderBottomColor: t.rule }]}>
          <ScrollView horizontal style={styles.hScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bbRow}>
            {([0, 1, 2, 3] as const).map((p) => {
              const active = bbPassFilter === p;
              const lbl = p === 0 ? 'All' : p === 1 ? 'New' : p === 2 ? 'Tricky' : 'Hard';
              return (
                <Pressable
                  key={p}
                  onPress={() => setBbPassFilter(p)}
                  style={[styles.subPill, { borderColor: p === 3 ? t.rose : t.rule, backgroundColor: active ? (p === 3 ? t.rose : t.ink) : 'transparent' }]}
                >
                  <Text numberOfLines={1} style={[styles.subPillText, { color: active ? (p === 3 ? t.onRose : t.onInk) : t.text }]}>
                    {lbl}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView horizontal style={styles.hScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bbRow}>
            {([
              ['ALL', 'All'],
              ['SYN_ANT', 'Words'],
              ['IDIOM', 'Idioms'],
              ['OWS', 'One-word'],
              ['PREPOSITION', 'Prepositions'],
              ['HOMONYM', 'Confusing'],
              ['SPELLING', 'Spelling'],
            ] as const).map(([c, label]) => {
              const active = bbCatFilter === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => setBbCatFilter(c)}
                  style={[styles.subPill, { borderColor: t.rule, backgroundColor: active ? t.text : 'transparent' }]}
                >
                  <Text numberOfLines={1} style={[styles.subPillText, { color: active ? t.paper : t.text }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Naib Tehsildar Paper-II Urdu Qualifying Toggle */}
      {segment === 'SYLLABUS' && ws?.id === 'jkssb_nt' ? (
        <View style={[styles.cheatStrip, { borderBottomColor: t.rule }]}>
          <View style={styles.urduRow}>
            <View style={styles.flex1}>
              <Text style={[SWISS_TYPE.meta, { color: t.text }]}>
                Paper-II Urdu (50M Qualifying · 40% overall & ≥33% Read/Write)
              </Text>
              <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                Deferred since Jul 2025 (CAT O.A. 975/2025) · Unverified — check official notice
              </Text>
            </View>
            <Pressable
              onPress={toggleUrduPaper2}
              style={[styles.subPill, { borderColor: t.rule, backgroundColor: ws.urdu_paper2_enabled === 1 ? t.ink : 'transparent' }]}
            >
              <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: ws.urdu_paper2_enabled === 1 ? t.onInk : t.text }}>
                {ws.urdu_paper2_enabled === 1 ? 'Active' : 'Deferred'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.list}>
        {segment === 'SYLLABUS' ? (
          <>
            {/* Class-Based Subject Summary Strip (when ALL is selected) */}
            {selectedSubject === 'ALL' && allWsClassConfigs.length > 0 ? (
              <View style={[styles.classSummaryBand, { borderBottomColor: t.rule, backgroundColor: t.wash }]}>
                {allWsClassConfigs.map((cfg) => {
                  const subCls = courseClasses.filter(
                    (c) => c.workspace_id === cfg.workspace_id && c.subject_id === cfg.subject_id,
                  );
                  const doneCnt = subCls.filter((c) => c.status === 'DONE').length;
                  return (
                    <Pressable
                      key={cfg.subject_id}
                      onPress={() => setSelectedSubject(cfg.subject_id)}
                      style={[styles.classSummaryRow, { borderColor: t.rule, backgroundColor: t.paper }]}
                    >
                      <View style={styles.flex1}>
                        <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
                          CLASS TRACKER · {cfg.subject_id.toUpperCase()}
                        </Text>
                        <Text style={[SWISS_TYPE.blockTitle, { color: t.text, marginTop: 1 }]}>
                          {cfg.course_name || cfg.subject_id}
                        </Text>
                        <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                          {doneCnt} of {subCls.length} classes done · {cfg.classes_per_day}/day
                        </Text>
                      </View>
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 13, color: t.ink }}>
                        Open classes →
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Full Swiss-Editorial Class Matrix when a class_based subject is selected */}
            {activeClassConfig ? (
              <ClassMatrixPanel
                config={activeClassConfig}
                classes={courseClasses}
                subjectTopics={canonicalTopics.filter((ct) => ct.subject === activeClassConfig.subject_id)}
                onOpenCustomize={() => setCustomizeSub(activeClassConfig.subject_id)}
              />
            ) : null}

            {activeTopics.map((item, idx) => {
              const { topic, ptsPerHour, sharedAcrossCount, isDelta } = item;
              const isOpen = expandedTopicId === topic.id;
              const linkedClasses = findClassesLinkedToTopic(
                courseClasses,
                activeWorkspaceId,
                topic.id,
              );
              let subtopics: string[] = [];
              let doneSubs: string[] = [];
              try {
                subtopics = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
                doneSubs = topic.subtopics_done_json ? JSON.parse(topic.subtopics_done_json) : [];
              } catch {
                subtopics = [];
              }
              const statusBg =
                topic.mastery_status === 'SOLID' ? t.donebg : topic.mastery_status === 'OKAY' ? t.wash : 'transparent';
              const statusFg =
                topic.mastery_status === 'SOLID' ? '#FFFFFF' : topic.mastery_status === 'OKAY' ? t.ink : t.text;
              const statusLabel =
                topic.mastery_status === 'SOLID' ? 'Done ✓' : topic.mastery_status === 'OKAY' ? 'Learning' : 'Not started';

              return (
                <View
                  key={topic.id}
                  style={[styles.topicBlock, idx > 0 && { borderTopWidth: RULE_WIDTH, borderTopColor: t.line }]}
                >
                  <View style={styles.topicRow}>
                    <Pressable onPress={() => setExpandedTopicId(isOpen ? null : topic.id)} style={styles.flex1}>
                      <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>{topic.title}</Text>
                      <View style={styles.tagRow}>
                        <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>{topic.subject} · {topic.est_hours} hr</Text>
                        {topic.is_high_yield === 1 ? (
                          <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>· Important</Text>
                        ) : null}
                        {isDelta ? <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>· Extra</Text> : null}
                        {linkedClasses.length > 0 ? (
                          <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
                            · Class {linkedClasses.map((c) => String(c.class_number).padStart(2, '0')).join(', ')}
                          </Text>
                        ) : null}
                        {topic.diagnostic_band ? (
                          <Text style={[SWISS_TYPE.meta, { color: topic.diagnostic_band === 'STRENGTH' ? t.ink : t.rose }]}>
                            · {formatDiagnosticBandLabel(topic.diagnostic_band)}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                        triggerSakuga({ kind: 'CARD_PROMOTE', nonce: Date.now() });
                        cycleTopicMastery(topic.id);
                      }}
                      style={[styles.statusPill, { borderColor: t.rule, backgroundColor: statusBg }]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: statusFg }}>{statusLabel}</Text>
                    </Pressable>
                  </View>

                  {isOpen ? (
                    <Animated.View entering={FadeIn.duration(180)} style={[styles.expandBox, { backgroundColor: t.wash }]}>
                      {topic.trap_2026_note ? (
                        <Text style={[SWISS_TYPE.meta, { color: t.rose }]}>
                          Study note (unverified): {topic.trap_2026_note}
                        </Text>
                      ) : null}
                      {topic.course_guidance ? (
                        <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                          Course: {topic.course_guidance}
                        </Text>
                      ) : null}
                      {subtopics.map((st) => {
                        const checked = doneSubs.includes(st);
                        return (
                          <Pressable
                            key={st}
                            onPress={() => toggleTopicSubtopicDone(topic.id, st)}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            style={styles.subItem}
                          >
                            <View
                              style={[
                                styles.checkSq,
                                { borderColor: checked ? t.donebg : t.rule, backgroundColor: checked ? t.donebg : 'transparent' },
                              ]}
                            >
                              {checked ? <Text style={styles.checkGlyph}>✓</Text> : null}
                            </View>
                            <Text style={[SWISS_TYPE.body, { color: checked ? t.soft : t.text, textDecorationLine: checked ? 'line-through' : 'none', flex: 1 }]}>
                              {st}
                            </Text>
                          </Pressable>
                        );
                      })}
                      <View style={styles.expandActions}>
                        <Pressable
                          onPress={() => {
                            setTopicEditorState({
                              visible: true,
                              mode: 'EDIT',
                              defaultSubject: topic.subject,
                              topic,
                              isDelta,
                            });
                          }}
                          style={[styles.subPill, { borderColor: t.ink }]}
                        >
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.ink }}>
                            Edit Topic
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={async () => {
                            if (topic.pdf_uri) {
                              await openPersistedPdf(topic.pdf_uri, topic.pdf_page);
                            } else {
                              const picked = await pickAndPersistPdf();
                              if (picked) attachTopicPdf(topic.id, picked.uri, null);
                            }
                          }}
                          style={[styles.subPill, { borderColor: t.rule }]}
                        >
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.ink }}>
                            {topic.pdf_uri ? 'Open PDF' : '+ PDF'}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => openCheatDrawer(topic.subject)} style={[styles.subPill, { borderColor: t.rule }]}>
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.text }}>
                            Edit Notes
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setCbtTopicFilter(topic.id);
                            setShowCbt(true);
                          }}
                          style={[styles.subPill, { borderColor: t.rose }]}
                        >
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.rose }}>
                            Practice Qs
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => toggleTopicSkipped(topic.id)} style={[styles.subPill, { borderColor: t.rule }]}>
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12.5, color: t.soft }}>
                            Hide topic
                          </Text>
                        </Pressable>
                      </View>
                    </Animated.View>
                  ) : null}
                </View>
              );
            })}

            {skippedTopics.length > 0 ? (
              <View style={{ borderTopWidth: RULE_WIDTH, borderTopColor: t.rule }}>
                <Pressable onPress={() => setShowSkipped((v) => !v)} style={styles.skippedHeader}>
                  <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                    {showSkipped ? '▼' : '▶'} Skipped for {ws?.name} ({skippedTopics.length})
                  </Text>
                </Pressable>
                {showSkipped
                  ? skippedTopics.map((it) => (
                      <View key={it.topic.id} style={[styles.topicRow, { opacity: 0.55 }]}>
                        <Text style={[SWISS_TYPE.body, { color: t.text, flex: 1 }]}>{it.topic.title}</Text>
                        <Pressable onPress={() => toggleTopicSkipped(it.topic.id)}>
                          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.ink }}>Restore</Text>
                        </Pressable>
                      </View>
                    ))
                  : null}
              </View>
            ) : null}
          </>
        ) : null}

        {segment === 'ATLAS' ? (
          filteredAtlas.map((ch, idx) => (
            <View
              key={ch.id}
              style={[styles.atlasCard, idx > 0 && { borderTopWidth: RULE_WIDTH + 0.5, borderTopColor: t.rule }]}
            >
              <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
                {ch.subject.toUpperCase()} · {ch.tag_label.toUpperCase()}
              </Text>
              <Text style={[SWISS_TYPE.headerTitle, { color: t.text, marginTop: 2 }]}>{ch.title}</Text>
              <RichAtlasBody text={ch.markdown_body} />
            </View>
          ))
        ) : null}

        {segment === 'BLACKBOOK' ? (
          filteredBlackbook.map((bb, idx) => {
            const isOpen = bbRevealed[bb.id];
            const passColor = bb.pass_level === 3 ? t.rose : bb.pass_level === 2 ? t.ink : t.soft;
            const passLbl = bb.pass_level === 3 ? 'HARD' : bb.pass_level === 2 ? 'TRICKY' : 'NEW';
            return (
              <View
                key={bb.id}
                style={[styles.bbItem, idx > 0 && { borderTopWidth: RULE_WIDTH, borderTopColor: t.line }]}
              >
                <Pressable
                  onPress={() => setBbRevealed((prev) => ({ ...prev, [bb.id]: !prev[bb.id] }))}
                  style={styles.flex1}
                >
                  <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>
                    {bb.category.replace('_', '/')} · Curated
                  </Text>
                  <Text style={[SWISS_TYPE.blockTitle, { color: t.text }]}>{bb.term}</Text>
                  {isOpen ? (
                    <Animated.View entering={FadeIn.duration(160)} style={{ marginTop: 8, gap: 4 }}>
                      <Text style={[SWISS_TYPE.body, { color: t.text, fontFamily: ANEK_FONTS.medium }]}>{bb.meaning}</Text>
                      {bb.synonyms_antonyms ? (
                        <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>{bb.synonyms_antonyms}</Text>
                      ) : null}
                      <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Ex: {bb.exam_example}</Text>
                    </Animated.View>
                  ) : (
                    <Text style={[SWISS_TYPE.meta, { color: t.soft, marginTop: 2 }]}>Tap to recall meaning</Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                    triggerSakuga({ kind: 'CARD_PROMOTE', nonce: Date.now() });
                    cycleBlackbookPass(bb.id, true);
                  }}
                  style={[styles.statusPill, { borderColor: passColor }]}
                >
                  <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: passColor }}>{passLbl}</Text>
                </Pressable>
              </View>
            );
          })
        ) : null}

        {segment === 'PYQ' ? (
          <>
            <View style={[styles.pyqBar, { borderBottomColor: t.line }]}>
              <ScrollView horizontal style={styles.hScroll} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bbRow}>
                {(
                  [
                    { id: 'ALL', label: 'All Types' },
                    { id: 'MULTI_STATEMENT', label: 'Statements' },
                    { id: 'PASSAGE_GROUP', label: 'Passages' },
                    { id: 'MATCH_LIST', label: 'Match' },
                  ] as const
                ).map((f) => {
                  const active = pyqFormatFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setPyqFormatFilter(f.id)}
                      style={[styles.subPill, { borderColor: t.rule, backgroundColor: active ? t.ink : 'transparent' }]}
                    >
                      <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: active ? t.onInk : t.text }}>
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Pressable onPress={() => setShowCbt(true)} style={[styles.launchBtn, { backgroundColor: t.rose }]}>
                <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 12, color: t.onRose }}>
                  Start Practice Test
                </Text>
              </Pressable>
            </View>
            {filteredPyqs.map((q, idx) => (
              <View
                key={q.id}
                style={[styles.atlasCard, idx > 0 && { borderTopWidth: RULE_WIDTH, borderTopColor: t.line }]}
              >
                <Text style={[SWISS_TYPE.eyebrow, { color: t.rose }]}>
                  PRACTICE · {(q.question_format ?? 'SINGLE').replace('_', ' ')} · {q.difficulty}
                </Text>
                <RichQuestionStem stem={q.stem} />
                <View style={{ borderLeftWidth: 3, borderLeftColor: t.ink, paddingLeft: 10, marginTop: 4 }}>
                  <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
                    Shortcut: {q.shortcut_tip}
                  </Text>
                </View>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
        </>
      )}

      <SheetModal
        visible={drawerSubject !== null}
        title={`${drawerSubject ?? ''} Personal Notes`}
        onClose={() => setDrawerSubject(null)}
      >
        <TextInput
          value={draftSheet}
          onChangeText={setDraftSheet}
          multiline
          style={[styles.sheetInput, { borderColor: t.rule, color: t.text, backgroundColor: t.wash }]}
        />
        <Pressable
          onPress={() => {
            if (drawerSubject) saveCheatSheet(drawerSubject, draftSheet);
            setDrawerSubject(null);
          }}
          style={[styles.launchBtn, { backgroundColor: t.donebg, alignItems: 'center', marginTop: 10 }]}
        >
          <Text style={{ fontFamily: ANEK_FONTS.bold, fontSize: 14, color: '#FFFFFF' }}>Save notes</Text>
        </Pressable>
      </SheetModal>

      <CustomizeSubjectSheet
        visible={customizeSub !== null}
        subjectId={customizeSub}
        existingConfig={
          customizeSub
            ? subjectConfigs.find(
                (c) => c.workspace_id === activeWorkspaceId && c.subject_id === customizeSub,
              ) ?? null
            : null
        }
        onAddTopic={(sub) =>
          setTopicEditorState({
            visible: true,
            mode: 'CREATE',
            defaultSubject: sub,
            topic: null,
            isDelta: false,
          })
        }
        onClose={() => setCustomizeSub(null)}
      />

      <TopicEditorSheet
        visible={topicEditorState.visible}
        mode={topicEditorState.mode}
        defaultSubject={topicEditorState.defaultSubject}
        subjects={subjects}
        topic={topicEditorState.topic}
        isDeltaInitial={topicEditorState.isDelta}
        onClose={() => setTopicEditorState((prev) => ({ ...prev, visible: false }))}
      />

      <PlanSubjectSheet
        visible={showPlanSubject}
        subjects={subjects}
        initialSubject={selectedSubject !== 'ALL' ? selectedSubject : subjects[0]}
        topics={canonicalTopics}
        defaultStartDay={selectedDayIndex}
        onClose={() => setShowPlanSubject(false)}
      />

      <GlobalSearchModal visible={showSearch} onClose={() => setShowSearch(false)} />
      <CbtPyqMockModal
        visible={showCbt}
        initialTopicId={cbtTopicFilter}
        onClose={() => {
          setShowCbt(false);
          setCbtTopicFilter(null);
        }}
      />
    </SafeAreaView>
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
    paddingVertical: 12,
    borderBottomWidth: RULE_WIDTH,
    gap: 10,
  },
  sortPill: { borderWidth: RULE_WIDTH, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
  searchIconPill: { borderWidth: RULE_WIDTH, borderRadius: 18, width: 38, height: 36, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  topToggleWrap: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: RULE_WIDTH },
  topToggleBox: { flexDirection: 'row', borderWidth: RULE_WIDTH },
  topToggleSeg: { flex: 1, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  classSummaryBand: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: RULE_WIDTH, gap: 8 },
  classSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: RULE_WIDTH },
  segBar: { flexDirection: 'row', borderBottomWidth: RULE_WIDTH },
  segTab: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  hScrollWrap: {
    flexGrow: 0,
    flexShrink: 0,
    borderBottomWidth: RULE_WIDTH,
  },
  hScroll: {
    flexGrow: 0,
    flexShrink: 0,
    alignSelf: 'stretch',
  },
  subBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  subBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: RULE_WIDTH },
  subPill: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subPillText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
    lineHeight: 17,
    includeFontPadding: false,
  },
  bbControls: { flexGrow: 0, flexShrink: 0, gap: 8, paddingVertical: 10, borderBottomWidth: RULE_WIDTH },
  bbRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  cheatStrip: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: RULE_WIDTH },
  urduRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  list: { paddingBottom: 40 },
  topicBlock: { paddingHorizontal: 18, paddingVertical: 17 },
  topicRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  statusPill: { borderWidth: RULE_WIDTH, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, minWidth: 82, alignItems: 'center', flexShrink: 0 },
  expandBox: { padding: 16, marginTop: 12, gap: 10 },
  subItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  checkSq: { width: 20, height: 20, borderWidth: RULE_WIDTH, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  checkGlyph: { color: '#FFFFFF', fontFamily: ANEK_FONTS.bold, fontSize: 12, lineHeight: 14 },
  expandActions: { flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  skippedHeader: { paddingHorizontal: 18, paddingVertical: 16 },
  atlasCard: { paddingHorizontal: 18, paddingVertical: 20, gap: 10 },
  bbItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 17 },
  pyqBar: { padding: 12, gap: 10, borderBottomWidth: RULE_WIDTH },
  launchBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, alignSelf: 'flex-start' },
  sheetInput: { borderWidth: RULE_WIDTH, minHeight: 180, padding: 12, textAlignVertical: 'top', fontFamily: ANEK_FONTS.regular, fontSize: 14, lineHeight: 20 },
});
