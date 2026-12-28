// Focused Zustand v5 store for Syllabus Intelligence & Adaptive Learning (v15).
// Uses module-level empty constants so selectors never return unstable inline [] / {} references.
import { create } from 'zustand';
import { getDatabase } from '../db/database';
import {
  deleteLearningConcept,
  deleteLearningSubtopic,
  insertPracticeRecord,
  linkDrillRecordToSyllabus,
  loadLearningConcepts,
  loadLearningSubtopics,
  loadPracticeRecords,
  removeBreakdownForTopic,
  updateBlockLearningMetadata,
  upsertLearningConcept,
  upsertLearningConceptsBatch,
  upsertLearningSubtopic,
  upsertLearningSubtopicsBatch,
} from '../db/learningRepository';
import { getPref, setPref } from '../db/repository';
import {
  evaluateSubtopicState,
  normalizeMasteryThresholds,
  parseMasteryThresholdsJson,
} from '../core/syllabusIntelligence/masteryEngine';
import { findMatchingLearningSubtopicIds } from '../core/syllabusIntelligence/subtopicSync';
import {
  suggestOfflineBreakdown,
  type EnhancedSubjectDraft,
} from '../core/syllabusIntelligence/importEnhancer';
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type DbLearningConceptRow,
  type DbLearningSubtopicRow,
  type DbPracticeRecordRow,
  type DifficultyLevel,
  type LearningTaskType,
  type MasteryThresholds,
  type PracticeSourceKind,
  type PriorityLevel,
  type SourceType,
} from '../core/syllabusIntelligence/types';

export const EMPTY_SUBTOPICS: DbLearningSubtopicRow[] = [];
export const EMPTY_CONCEPTS: DbLearningConceptRow[] = [];
export const EMPTY_PRACTICE: DbPracticeRecordRow[] = [];
export const EMPTY_LOCKED_DAYS: number[] = [];

const PREF_THRESHOLDS = 'mastery_thresholds_json';
const PREF_LOCKED_DAYS = 'locked_study_days_json';
const PREF_DRILL_LINKS = 'drill_topic_links_json';

type CanonicalSyncCallback = (
  workspaceId: string,
  syllabusPointId: string,
  subtopicTitle: string,
  isDone: boolean,
) => void;

let canonicalSyncListener: CanonicalSyncCallback | null = null;

export function registerLearningToCanonicalSync(cb: CanonicalSyncCallback): void {
  canonicalSyncListener = cb;
}

export interface DrillTopicLink {
  topicId: string;
  subtopicId?: string | null;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function parseLockedDaysMap(raw: string): Record<string, number[]> {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number[]> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        out[k] = v.map((n) => Math.floor(Number(n))).filter((n) => Number.isFinite(n) && n >= 1);
      }
    }
    return out;
  } catch {
    return {};
  }
}

function parseDrillLinksMap(raw: string): Record<string, DrillTopicLink> {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, DrillTopicLink> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v === 'object' && typeof (v as DrillTopicLink).topicId === 'string') {
        out[k] = {
          topicId: (v as DrillTopicLink).topicId,
          subtopicId: (v as DrillTopicLink).subtopicId ?? null,
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

interface LearningStoreState {
  hydrated: boolean;
  subtopics: DbLearningSubtopicRow[];
  concepts: DbLearningConceptRow[];
  practiceRecords: DbPracticeRecordRow[];
  thresholds: MasteryThresholds;
  lockedDaysByWorkspace: Record<string, number[]>;
  drillTopicLinks: Record<string, DrillTopicLink>;

  hydrate: () => void;
  setThresholds: (patch: Partial<MasteryThresholds>) => void;
  toggleLockedDay: (workspaceId: string, dayIndex: number) => void;
  setDrillTopicLink: (deckId: string, link: DrillTopicLink | null) => void;

  addSubtopic: (params: {
    workspaceId: string;
    syllabusPointId: string;
    title: string;
    description?: string;
    estMins?: number;
    difficulty?: DifficultyLevel;
    priority?: PriorityLevel;
    practiceTarget?: number;
    sourceType?: SourceType;
    originalTitle?: string | null;
  }) => DbLearningSubtopicRow;

  updateSubtopic: (
    subtopicId: string,
    patch: Partial<{
      title: string;
      description: string;
      est_mins: number;
      difficulty: DifficultyLevel;
      priority: PriorityLevel;
      practice_target: number;
      notes: string;
      completion_pct: number;
      last_studied_at: number | null;
    }>,
  ) => void;

  deleteSubtopic: (subtopicId: string) => void;
  moveSubtopic: (subtopicId: string, direction: 'UP' | 'DOWN') => void;
  toggleSubtopicComplete: (subtopicId: string) => void;
  syncFromCanonicalSubtopic: (
    workspaceId: string,
    syllabusPointId: string,
    subtopicTitle: string,
    isDone: boolean,
  ) => void;
  removeTopicBreakdown: (workspaceId: string, syllabusPointId: string) => void;

  expandTopicOffline: (params: {
    workspaceId: string;
    syllabusPointId: string;
    topicTitle: string;
    subjectName?: string;
  }) => number;

  importEnhancedDraftMetadata: (params: {
    workspaceId: string;
    topicIdBySubjectAndTitle: Map<string, string>;
    subjects: EnhancedSubjectDraft[];
  }) => number;

  addConcept: (params: {
    workspaceId: string;
    subtopicId: string;
    title: string;
    estMins?: number;
    sourceType?: SourceType;
  }) => DbLearningConceptRow;

  toggleConceptDone: (conceptId: string) => void;
  deleteConcept: (conceptId: string) => void;

  recordPractice: (params: {
    workspaceId: string;
    syllabusPointId: string | null;
    subtopicId?: string | null;
    conceptId?: string | null;
    sourceKind: PracticeSourceKind;
    deckId?: string | null;
    attempted: number;
    correct: number;
    timeSpentSec?: number;
    drillSessionId?: string | null;
  }) => DbPracticeRecordRow | null;

  updateBlockMeta: (
    blockId: string,
    patch: {
      actualMins?: number | null;
      isLocked?: number;
      isManualEdit?: number;
      taskType?: LearningTaskType | null;
      subtopicId?: string | null;
      conceptId?: string | null;
    },
  ) => void;
}

function recomputeAndPersistSubtopic(
  subtopic: DbLearningSubtopicRow,
  allConcepts: DbLearningConceptRow[],
  allPractice: DbPracticeRecordRow[],
  thresholds: MasteryThresholds,
): DbLearningSubtopicRow {
  const ev = evaluateSubtopicState({
    subtopic,
    concepts: allConcepts,
    practiceRecords: allPractice,
    thresholds,
  });
  const next: DbLearningSubtopicRow = {
    ...subtopic,
    completion_pct: ev.completionPct,
    mastery_pct: ev.accuracyPct,
    learning_status: ev.learningStatus,
    updated_at: Date.now(),
  };
  upsertLearningSubtopic(getDatabase(), next);
  return next;
}

export const useLearningStore = create<LearningStoreState>((set, get) => ({
  hydrated: false,
  subtopics: EMPTY_SUBTOPICS,
  concepts: EMPTY_CONCEPTS,
  practiceRecords: EMPTY_PRACTICE,
  thresholds: DEFAULT_MASTERY_THRESHOLDS,
  lockedDaysByWorkspace: {},
  drillTopicLinks: {},

  hydrate: () => {
    const db = getDatabase();
    const subtopics = loadLearningSubtopics(db);
    const concepts = loadLearningConcepts(db);
    const practiceRecords = loadPracticeRecords(db);
    const thresholds = parseMasteryThresholdsJson(getPref(PREF_THRESHOLDS, ''));
    const lockedDaysByWorkspace = parseLockedDaysMap(getPref(PREF_LOCKED_DAYS, '{}'));
    const drillTopicLinks = parseDrillLinksMap(getPref(PREF_DRILL_LINKS, '{}'));
    set({
      hydrated: true,
      subtopics,
      concepts,
      practiceRecords,
      thresholds,
      lockedDaysByWorkspace,
      drillTopicLinks,
    });
  },

  setThresholds: (patch) => {
    const next = normalizeMasteryThresholds({ ...get().thresholds, ...patch });
    setPref(PREF_THRESHOLDS, JSON.stringify(next));
    // Re-evaluate all subtopics against updated thresholds without losing history.
    const { concepts, practiceRecords, subtopics } = get();
    const updated = subtopics.map((st) =>
      recomputeAndPersistSubtopic(st, concepts, practiceRecords, next),
    );
    set({ thresholds: next, subtopics: updated });
  },

  toggleLockedDay: (workspaceId, dayIndex) => {
    const cur = get().lockedDaysByWorkspace;
    const existing = new Set(cur[workspaceId] ?? []);
    if (existing.has(dayIndex)) existing.delete(dayIndex);
    else existing.add(dayIndex);
    const nextMap = {
      ...cur,
      [workspaceId]: Array.from(existing).sort((a, b) => a - b),
    };
    setPref(PREF_LOCKED_DAYS, JSON.stringify(nextMap));
    set({ lockedDaysByWorkspace: nextMap });
  },

  setDrillTopicLink: (deckId, link) => {
    const next = { ...get().drillTopicLinks };
    if (link) next[deckId] = link;
    else delete next[deckId];
    setPref(PREF_DRILL_LINKS, JSON.stringify(next));
    set({ drillTopicLinks: next });
  },

  addSubtopic: (params) => {
    const now = Date.now();
    const existing = get().subtopics.filter(
      (s) =>
        s.workspace_id === params.workspaceId &&
        s.syllabus_point_id === params.syllabusPointId,
    );
    const row: DbLearningSubtopicRow = {
      id: makeId('lsub'),
      workspace_id: params.workspaceId,
      syllabus_point_id: params.syllabusPointId,
      title: params.title.trim(),
      description: (params.description ?? '').trim(),
      difficulty: params.difficulty ?? 'MEDIUM',
      priority: params.priority ?? 'MEDIUM',
      est_mins: Math.max(5, Math.min(240, Math.round(params.estMins ?? 30))),
      order_index: existing.length,
      source_type: params.sourceType ?? 'MANUAL',
      original_title: params.originalTitle ?? null,
      learning_status: 'NOT_STARTED',
      completion_pct: 0,
      mastery_pct: null,
      practice_target: Math.max(0, Math.round(params.practiceTarget ?? 10)),
      last_studied_at: null,
      notes: '',
      created_at: now,
      updated_at: now,
    };
    upsertLearningSubtopic(getDatabase(), row);
    set((s) => ({ subtopics: [...s.subtopics, row] }));
    return row;
  },

  updateSubtopic: (subtopicId, patch) => {
    const s = get();
    const target = s.subtopics.find((x) => x.id === subtopicId);
    if (!target) return;
    const titleChanged =
      patch.title !== undefined && patch.title.trim() !== target.title;
    const merged: DbLearningSubtopicRow = {
      ...target,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() : target.title,
      source_type:
        titleChanged && (target.source_type === 'IMPORTED' || target.source_type === 'GENERATED')
          ? 'MODIFIED'
          : target.source_type,
      original_title: target.original_title ?? (titleChanged ? target.title : null),
      updated_at: Date.now(),
    };
    const next = recomputeAndPersistSubtopic(
      merged,
      s.concepts,
      s.practiceRecords,
      s.thresholds,
    );
    set((st) => ({
      subtopics: st.subtopics.map((x) => (x.id === subtopicId ? next : x)),
    }));
  },

  deleteSubtopic: (subtopicId) => {
    deleteLearningSubtopic(getDatabase(), subtopicId);
    set((s) => ({
      subtopics: s.subtopics.filter((x) => x.id !== subtopicId),
      concepts: s.concepts.filter((c) => c.subtopic_id !== subtopicId),
    }));
  },

  moveSubtopic: (subtopicId, direction) => {
    const s = get();
    const target = s.subtopics.find((x) => x.id === subtopicId);
    if (!target) return;
    const siblings = s.subtopics
      .filter(
        (x) =>
          x.workspace_id === target.workspace_id &&
          x.syllabus_point_id === target.syllabus_point_id,
      )
      .sort((a, b) => a.order_index - b.order_index);
    const idx = siblings.findIndex((x) => x.id === subtopicId);
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const reordered = [...siblings];
    const tmp = reordered[idx];
    reordered[idx] = reordered[swapIdx];
    reordered[swapIdx] = tmp;
    const updatedSiblings = reordered.map((row, i) => ({
      ...row,
      order_index: i,
      updated_at: Date.now(),
    }));
    upsertLearningSubtopicsBatch(getDatabase(), updatedSiblings);
    const byId = new Map(updatedSiblings.map((r) => [r.id, r]));
    set((st) => ({
      subtopics: st.subtopics.map((x) => byId.get(x.id) ?? x),
    }));
  },

  toggleSubtopicComplete: (subtopicId) => {
    const s = get();
    const target = s.subtopics.find((x) => x.id === subtopicId);
    if (!target) return;
    const nextPct = target.completion_pct >= 100 ? 0 : 100;
    const now = Date.now();
    // If concepts exist, mirror completion down so concept & subtopic progress stay honest.
    const linkedConcepts = s.concepts.filter((c) => c.subtopic_id === subtopicId);
    let nextConcepts = s.concepts;
    if (linkedConcepts.length > 0) {
      const flag = nextPct === 100 ? 1 : 0;
      const updatedCons = linkedConcepts.map((c) => ({
        ...c,
        is_done: flag,
        updated_at: now,
      }));
      upsertLearningConceptsBatch(getDatabase(), updatedCons);
      const cMap = new Map(updatedCons.map((c) => [c.id, c]));
      nextConcepts = s.concepts.map((c) => cMap.get(c.id) ?? c);
    }

    const updatedSub = recomputeAndPersistSubtopic(
      {
        ...target,
        completion_pct: nextPct,
        last_studied_at: nextPct === 100 ? now : target.last_studied_at,
      },
      nextConcepts,
      s.practiceRecords,
      s.thresholds,
    );
    set((st) => ({
      concepts: nextConcepts,
      subtopics: st.subtopics.map((x) => (x.id === subtopicId ? updatedSub : x)),
    }));
    canonicalSyncListener?.(
      target.workspace_id,
      target.syllabus_point_id,
      target.title,
      nextPct >= 100,
    );
  },

  syncFromCanonicalSubtopic: (workspaceId, syllabusPointId, subtopicTitle, isDone) => {
    const s = get();
    const matchedIds = findMatchingLearningSubtopicIds(
      subtopicTitle,
      syllabusPointId,
      s.subtopics,
      workspaceId,
    );
    if (matchedIds.length === 0) return;
    const matchSet = new Set(matchedIds);
    const nextPct = isDone ? 100 : 0;
    const now = Date.now();
    let nextConcepts = s.concepts;
    const updatedMap = new Map<string, DbLearningSubtopicRow>();
    for (const sub of s.subtopics) {
      if (!matchSet.has(sub.id)) continue;
      if ((sub.completion_pct >= 100) === isDone) continue;
      const linkedCons = nextConcepts.filter((c) => c.subtopic_id === sub.id);
      if (linkedCons.length > 0) {
        const flag = isDone ? 1 : 0;
        const patchedCons = linkedCons.map((c) => ({ ...c, is_done: flag, updated_at: now }));
        upsertLearningConceptsBatch(getDatabase(), patchedCons);
        const cMap = new Map(patchedCons.map((c) => [c.id, c]));
        nextConcepts = nextConcepts.map((c) => cMap.get(c.id) ?? c);
      }
      const nextSub = recomputeAndPersistSubtopic(
        {
          ...sub,
          completion_pct: nextPct,
          last_studied_at: isDone ? now : sub.last_studied_at,
        },
        nextConcepts,
        s.practiceRecords,
        s.thresholds,
      );
      updatedMap.set(sub.id, nextSub);
    }
    if (updatedMap.size === 0) return;
    set((st) => ({
      concepts: nextConcepts,
      subtopics: st.subtopics.map((x) => updatedMap.get(x.id) ?? x),
    }));
  },

  removeTopicBreakdown: (workspaceId, syllabusPointId) => {
    removeBreakdownForTopic(getDatabase(), workspaceId, syllabusPointId);
    set((s) => {
      const removedIds = new Set(
        s.subtopics
          .filter(
            (x) =>
              x.workspace_id === workspaceId &&
              x.syllabus_point_id === syllabusPointId,
          )
          .map((x) => x.id),
      );
      return {
        subtopics: s.subtopics.filter((x) => !removedIds.has(x.id)),
        concepts: s.concepts.filter((c) => !removedIds.has(c.subtopic_id)),
      };
    });
  },

  expandTopicOffline: ({ workspaceId, syllabusPointId, topicTitle, subjectName }) => {
    const suggested = suggestOfflineBreakdown(topicTitle, subjectName);
    if (suggested.length === 0) return 0;

    const s = get();
    const existing = s.subtopics.filter(
      (x) => x.workspace_id === workspaceId && x.syllabus_point_id === syllabusPointId,
    );
    const existingKeys = new Set(existing.map((x) => x.title.toLowerCase().trim()));
    const now = Date.now();
    const newSubs: DbLearningSubtopicRow[] = [];
    const newCons: DbLearningConceptRow[] = [];
    let order = existing.length;

    for (const draft of suggested) {
      if (existingKeys.has(draft.title.toLowerCase().trim())) continue;
      const subId = makeId('lsub');
      newSubs.push({
        id: subId,
        workspace_id: workspaceId,
        syllabus_point_id: syllabusPointId,
        title: draft.title,
        description: '',
        difficulty: draft.difficulty,
        priority: draft.priority,
        est_mins: draft.estMins,
        order_index: order++,
        source_type: 'GENERATED',
        original_title: draft.title,
        learning_status: 'NOT_STARTED',
        completion_pct: 0,
        mastery_pct: null,
        practice_target: 10,
        last_studied_at: null,
        notes: '',
        created_at: now,
        updated_at: now,
      });
      draft.concepts.forEach((con, ci) => {
        newCons.push({
          id: makeId('lcon'),
          workspace_id: workspaceId,
          subtopic_id: subId,
          title: con.title,
          description: '',
          est_mins: con.estMins,
          order_index: ci,
          source_type: 'GENERATED',
          original_title: con.originalTitle,
          is_done: 0,
          practice_target: 5,
          accuracy_pct: null,
          notes: '',
          created_at: now,
          updated_at: now,
        });
      });
    }

    if (newSubs.length === 0) return 0;
    const db = getDatabase();
    upsertLearningSubtopicsBatch(db, newSubs);
    upsertLearningConceptsBatch(db, newCons);
    set((st) => ({
      subtopics: [...st.subtopics, ...newSubs],
      concepts: [...st.concepts, ...newCons],
    }));
    return newSubs.length;
  },

  importEnhancedDraftMetadata: ({ workspaceId, topicIdBySubjectAndTitle, subjects }) => {
    const now = Date.now();
    const newSubs: DbLearningSubtopicRow[] = [];
    const newCons: DbLearningConceptRow[] = [];

    for (const sub of subjects) {
      const subKey = sub.name.trim().toLowerCase();
      for (const tp of sub.topics) {
        if (tp.subtopics.length === 0) continue;
        const topicId = topicIdBySubjectAndTitle.get(`${subKey}::${tp.title.trim().toLowerCase()}`);
        if (!topicId) continue;

        tp.subtopics.forEach((st, idx) => {
          const subId = makeId('lsub');
          newSubs.push({
            id: subId,
            workspace_id: workspaceId,
            syllabus_point_id: topicId,
            title: st.title.trim(),
            description: '',
            difficulty: st.difficulty,
            priority: st.priority,
            est_mins: st.estMins,
            order_index: idx,
            source_type: st.sourceType,
            original_title: st.originalTitle,
            learning_status: 'NOT_STARTED',
            completion_pct: 0,
            mastery_pct: null,
            practice_target: 10,
            last_studied_at: null,
            notes: '',
            created_at: now,
            updated_at: now,
          });
          st.concepts.forEach((con, ci) => {
            newCons.push({
              id: makeId('lcon'),
              workspace_id: workspaceId,
              subtopic_id: subId,
              title: con.title.trim(),
              description: '',
              est_mins: con.estMins,
              order_index: ci,
              source_type: con.sourceType,
              original_title: con.originalTitle,
              is_done: 0,
              practice_target: 5,
              accuracy_pct: null,
              notes: '',
              created_at: now,
              updated_at: now,
            });
          });
        });
      }
    }

    if (newSubs.length === 0) return 0;
    const db = getDatabase();
    upsertLearningSubtopicsBatch(db, newSubs);
    upsertLearningConceptsBatch(db, newCons);
    set((st) => ({
      subtopics: [...st.subtopics, ...newSubs],
      concepts: [...st.concepts, ...newCons],
    }));
    return newSubs.length;
  },

  addConcept: ({ workspaceId, subtopicId, title, estMins = 15, sourceType = 'MANUAL' }) => {
    const now = Date.now();
    const existing = get().concepts.filter((c) => c.subtopic_id === subtopicId);
    const row: DbLearningConceptRow = {
      id: makeId('lcon'),
      workspace_id: workspaceId,
      subtopic_id: subtopicId,
      title: title.trim(),
      description: '',
      est_mins: Math.max(5, Math.min(180, Math.round(estMins))),
      order_index: existing.length,
      source_type: sourceType,
      original_title: sourceType === 'IMPORTED' || sourceType === 'GENERATED' ? title.trim() : null,
      is_done: 0,
      practice_target: 5,
      accuracy_pct: null,
      notes: '',
      created_at: now,
      updated_at: now,
    };
    upsertLearningConcept(getDatabase(), row);
    const nextConcepts = [...get().concepts, row];
    const parent = get().subtopics.find((s) => s.id === subtopicId);
    const updatedParent = parent
      ? recomputeAndPersistSubtopic(parent, nextConcepts, get().practiceRecords, get().thresholds)
      : null;
    set((st) => ({
      concepts: nextConcepts,
      subtopics: updatedParent
        ? st.subtopics.map((x) => (x.id === subtopicId ? updatedParent : x))
        : st.subtopics,
    }));
    return row;
  },

  toggleConceptDone: (conceptId) => {
    const s = get();
    const target = s.concepts.find((c) => c.id === conceptId);
    if (!target) return;
    const updatedConcept: DbLearningConceptRow = {
      ...target,
      is_done: target.is_done === 1 ? 0 : 1,
      updated_at: Date.now(),
    };
    upsertLearningConcept(getDatabase(), updatedConcept);
    const nextConcepts = s.concepts.map((c) => (c.id === conceptId ? updatedConcept : c));
    const parent = s.subtopics.find((x) => x.id === target.subtopic_id);
    const updatedParent = parent
      ? recomputeAndPersistSubtopic(
          { ...parent, last_studied_at: Date.now() },
          nextConcepts,
          s.practiceRecords,
          s.thresholds,
        )
      : null;
    set((st) => ({
      concepts: nextConcepts,
      subtopics: updatedParent
        ? st.subtopics.map((x) => (x.id === target.subtopic_id ? updatedParent : x))
        : st.subtopics,
    }));
  },

  deleteConcept: (conceptId) => {
    const s = get();
    const target = s.concepts.find((c) => c.id === conceptId);
    if (!target) return;
    deleteLearningConcept(getDatabase(), conceptId);
    const nextConcepts = s.concepts.filter((c) => c.id !== conceptId);
    const parent = s.subtopics.find((x) => x.id === target.subtopic_id);
    const updatedParent = parent
      ? recomputeAndPersistSubtopic(parent, nextConcepts, s.practiceRecords, s.thresholds)
      : null;
    set((st) => ({
      concepts: nextConcepts,
      subtopics: updatedParent
        ? st.subtopics.map((x) => (x.id === target.subtopic_id ? updatedParent : x))
        : st.subtopics,
    }));
  },

  recordPractice: (params) => {
    const attempted = Math.max(0, Math.round(params.attempted));
    if (attempted <= 0) return null;
    const correct = Math.max(0, Math.min(attempted, Math.round(params.correct)));
    const row: DbPracticeRecordRow = {
      id: makeId('pr'),
      workspace_id: params.workspaceId,
      syllabus_point_id: params.syllabusPointId ?? null,
      subtopic_id: params.subtopicId ?? null,
      concept_id: params.conceptId ?? null,
      source_kind: params.sourceKind,
      deck_id: params.deckId ?? null,
      questions_attempted: attempted,
      correct_answers: correct,
      incorrect_answers: attempted - correct,
      time_spent_sec: Math.max(0, Math.round(params.timeSpentSec ?? 0)),
      attempted_at: Date.now(),
    };
    const db = getDatabase();
    insertPracticeRecord(db, row);
    if (params.drillSessionId) {
      linkDrillRecordToSyllabus(
        db,
        params.drillSessionId,
        params.syllabusPointId ?? null,
        params.subtopicId ?? null,
      );
    }

    const nextPractice = [row, ...get().practiceRecords];
    let nextSubs = get().subtopics;
    if (row.subtopic_id) {
      const target = get().subtopics.find((x) => x.id === row.subtopic_id);
      if (target) {
        const updatedSub = recomputeAndPersistSubtopic(
          { ...target, last_studied_at: row.attempted_at },
          get().concepts,
          nextPractice,
          get().thresholds,
        );
        nextSubs = nextSubs.map((x) => (x.id === target.id ? updatedSub : x));
      }
    }

    set({ practiceRecords: nextPractice, subtopics: nextSubs });
    return row;
  },

  updateBlockMeta: (blockId, patch) => {
    updateBlockLearningMetadata(getDatabase(), blockId, patch);
  },
}));
