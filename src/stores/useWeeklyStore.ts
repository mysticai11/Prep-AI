// Zustand v5 store for Kuon Weekly & Manual Study Edition (v16).
// Keeps frozen weekly cards & simple class logs cleanly decoupled from legacy useExamStore.
import { create } from 'zustand';
import { getDatabase } from '../db/database';
import {
  clearWeeklyDay,
  loadMathsHeroLog,
  loadReasoningTopicLog,
  loadWeeklyCardsForWorkspace,
  replaceMultipleWeeklyDays,
  replaceWeeklyDayCards,
  saveClassLogState,
  updateWeeklyCardStateInDb,
  upsertWeeklyCard,
} from '../db/weeklyPlannerRepository';
import { mergeImportedDayCards } from '../core/weekly/weeklyImport';
import {
  createEmptyMathsHeroLog,
  createEmptyReasoningTopicLog,
  type MathsHeroLog,
  type ReasoningTopicLog,
  type WeeklyCard,
  type WeeklyCardState,
  type WeeklyImportPayload,
} from '../core/weekly/types';

// Module-level constants for Zustand v5 selector stability (never return inline [] or {}).
export const EMPTY_WEEKLY_CARDS: WeeklyCard[] = [];

export interface LastClassLogUndo {
  kind: 'MATHS_HERO' | 'REASONING_YT';
  prevMaths?: MathsHeroLog;
  prevReasoning?: ReasoningTopicLog;
  blockId: string;
}

export interface LastCardStateUndo {
  cardId: string;
  dateIso: string;
  prevState: WeeklyCardState;
  prevLogBlockId: string | null;
  insertedBlockId: string | null;
}

interface WeeklyStoreState {
  workspaceId: string | null;
  cardsByDate: Record<string, WeeklyCard[]>;
  mathsHero: MathsHeroLog;
  reasoning: ReasoningTopicLog;
  lastUndo: LastClassLogUndo | null;
  lastCardUndo: LastCardStateUndo | null;

  hydrateForWorkspace: (workspaceId: string | null) => void;
  resetMemoryState: () => void;

  importWeek: (
    payload: WeeklyImportPayload,
    options?: { keepDone?: boolean },
  ) => { dayCount: number; cardCount: number; removedBlockIds: string[] };

  saveManualWeek: (
    days: Record<string, WeeklyCard[]>,
  ) => { dayCount: number; cardCount: number; removedBlockIds: string[] };

  replaceWorkspaceCardsAfterResume: (
    nextCardsByDate: Record<string, WeeklyCard[]>,
  ) => void;

  addCardToDay: (
    dateIso: string,
    input: {
      subject: string;
      title: string;
      mins: number;
      note?: string;
      topicId?: string | null;
      pinned?: boolean;
    },
  ) => WeeklyCard | null;

  addCardsToDay: (
    dateIso: string,
    inputs: Array<{
      subject: string;
      title: string;
      mins: number;
      note?: string;
      topicId?: string | null;
    }>,
  ) => WeeklyCard[];

  updateCard: (
    dateIso: string,
    cardId: string,
    patch: Partial<Pick<WeeklyCard, 'title' | 'subject' | 'mins' | 'note' | 'pinned'>>,
  ) => void;

  removeCard: (dateIso: string, cardId: string) => { removedCard: WeeklyCard | null; removedBlockIds: string[] };
  reorderDayCard: (dateIso: string, cardId: string, direction: 'UP' | 'DOWN') => void;
  moveCardToDate: (
    fromDateIso: string,
    cardId: string,
    toDateIso: string,
  ) => { moved: WeeklyCard | null; removedBlockIds: string[] };
  moveUnfinishedFromDate: (fromDateIso: string, toDateIso: string) => number;
  copyDayToDates: (sourceDateIso: string, targetDateIsos: string[]) => number;
  clearDay: (dateIso: string) => string[];
  removePendingCardsByTopicId: (topicId: string) => number;

  setCardState: (
    dateIso: string,
    cardId: string,
    nextState: WeeklyCardState,
    options?: { logBlockId?: string | null },
  ) => LastCardStateUndo | null;

  undoLastCardState: () => LastCardStateUndo | null;
  syncCardsForTopicMastery: (topicId: string, dateIso: string, isDone: boolean) => number;

  // His simple class logs
  setMathsHeroClassNumber: (classNumber: number) => void;
  logMathsHeroClass: (todayIso: string, blockId: string, note?: string) => MathsHeroLog | null;
  pickReasoningTopic: (topicId: string, topicTitle: string) => void;
  logReasoningClass: (todayIso: string, blockId: string) => ReasoningTopicLog | null;
  finishReasoningTopic: (todayIso: string) => { topicId: string; topicTitle: string; classesDone: number } | null;
  undoTodayClassLog: (
    kind: 'MATHS_HERO' | 'REASONING_YT',
    todayIso: string,
    topicId?: string | null,
  ) => { removed: boolean; removedBlockId: string | null };
  undoLastClassLog: () => LastClassLogUndo | null;
  clearLastUndo: () => void;
}

function groupByDate(cards: WeeklyCard[]): Record<string, WeeklyCard[]> {
  const out: Record<string, WeeklyCard[]> = {};
  for (const c of cards) {
    const list = out[c.dateIso] ?? [];
    list.push(c);
    out[c.dateIso] = list;
  }
  for (const key of Object.keys(out)) {
    out[key].sort((a, b) => a.position - b.position);
  }
  return out;
}

function makeCardId(dateIso: string, suffix: string | number): string {
  return `wk_${dateIso}_${Date.now().toString(36)}_${suffix}_${Math.random().toString(36).slice(2, 6)}`;
}

export const useWeeklyStore = create<WeeklyStoreState>((set, get) => ({
  workspaceId: null,
  cardsByDate: {},
  mathsHero: createEmptyMathsHeroLog(),
  reasoning: createEmptyReasoningTopicLog(),
  lastUndo: null,
  lastCardUndo: null,

  hydrateForWorkspace: (workspaceId) => {
    if (!workspaceId) {
      set({
        workspaceId: null,
        cardsByDate: {},
        mathsHero: createEmptyMathsHeroLog(),
        reasoning: createEmptyReasoningTopicLog(),
        lastUndo: null,
        lastCardUndo: null,
      });
      return;
    }
    const db = getDatabase();
    const cards = loadWeeklyCardsForWorkspace(db, workspaceId);
    const mathsHero = loadMathsHeroLog(db, workspaceId);
    const reasoning = loadReasoningTopicLog(db, workspaceId);
    set({
      workspaceId,
      cardsByDate: groupByDate(cards),
      mathsHero,
      reasoning,
      lastUndo: null,
      lastCardUndo: null,
    });
  },

  resetMemoryState: () => {
    set({
      cardsByDate: {},
      mathsHero: createEmptyMathsHeroLog(),
      reasoning: createEmptyReasoningTopicLog(),
      lastUndo: null,
      lastCardUndo: null,
    });
  },

  importWeek: (payload, options) => {
    const wsId = get().workspaceId;
    if (!wsId) return { dayCount: 0, cardCount: 0, removedBlockIds: [] };
    const keepDone = options?.keepDone ?? true;
    const now = Date.now();
    const currentByDate = get().cardsByDate;
    const mergedDays: Record<string, WeeklyCard[]> = {};
    const removedBlockIds: string[] = [];
    let totalCards = 0;

    for (const [dateIso, inputs] of Object.entries(payload.days)) {
      const existing = currentByDate[dateIso] ?? [];
      const merged = mergeImportedDayCards(existing, inputs, {
        workspaceId: wsId,
        dateIso,
        keepDone,
        now,
        idFactory: (idx) => makeCardId(dateIso, idx),
      });
      const keptBlockIds = new Set(merged.map((c) => c.logBlockId).filter(Boolean) as string[]);
      for (const old of existing) {
        if (old.logBlockId && !keptBlockIds.has(old.logBlockId)) {
          removedBlockIds.push(old.logBlockId);
        }
      }
      mergedDays[dateIso] = merged;
      totalCards += merged.length;
    }

    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, mergedDays);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, ...mergedDays },
    }));
    return { dayCount: Object.keys(mergedDays).length, cardCount: totalCards, removedBlockIds };
  },

  saveManualWeek: (days) => {
    const wsId = get().workspaceId;
    if (!wsId) return { dayCount: 0, cardCount: 0, removedBlockIds: [] };
    const currentByDate = get().cardsByDate;
    const normalized: Record<string, WeeklyCard[]> = {};
    const removedBlockIds: string[] = [];
    let totalCards = 0;
    for (const [dateIso, list] of Object.entries(days)) {
      const existing = currentByDate[dateIso] ?? [];
      const clean = list.map((c, idx) => ({
        ...c,
        workspaceId: wsId,
        dateIso,
        position: idx,
        mins: Math.max(10, Math.min(240, Math.round(c.mins || 45))),
      }));
      const keptBlockIds = new Set(clean.map((c) => c.logBlockId).filter(Boolean) as string[]);
      for (const old of existing) {
        if (old.logBlockId && !keptBlockIds.has(old.logBlockId)) {
          removedBlockIds.push(old.logBlockId);
        }
      }
      normalized[dateIso] = clean;
      totalCards += clean.length;
    }
    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, normalized);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, ...normalized },
    }));
    return { dayCount: Object.keys(normalized).length, cardCount: totalCards, removedBlockIds };
  },

  replaceWorkspaceCardsAfterResume: (nextCardsByDate) => {
    const wsId = get().workspaceId;
    if (!wsId) return;
    const prevByDate = get().cardsByDate;
    const allDates = new Set<string>([
      ...Object.keys(prevByDate),
      ...Object.keys(nextCardsByDate),
    ]);
    const normalized: Record<string, WeeklyCard[]> = {};
    for (const dateIso of allDates) {
      normalized[dateIso] = (nextCardsByDate[dateIso] ?? []).map((c, idx) => ({
        ...c,
        workspaceId: wsId,
        dateIso,
        position: idx,
      }));
    }
    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, normalized);
    set({ cardsByDate: normalized });
  },

  addCardToDay: (dateIso, input) => {
    const created = get().addCardsToDay(dateIso, [input]);
    return created[0] ?? null;
  },

  addCardsToDay: (dateIso, inputs) => {
    const wsId = get().workspaceId;
    if (!wsId || inputs.length === 0) return [];
    const now = Date.now();
    const existing = get().cardsByDate[dateIso] ?? [];
    const newCards: WeeklyCard[] = inputs.map((inp, idx) => ({
      id: makeCardId(dateIso, existing.length + idx),
      workspaceId: wsId,
      dateIso,
      position: existing.length + idx,
      subject: inp.subject.trim() || 'General',
      title: inp.title.trim(),
      mins: Math.max(10, Math.min(240, Math.round(inp.mins || 45))),
      note: inp.note?.trim() || undefined,
      topicId: inp.topicId ?? null,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: now,
      updatedAt: now,
    }));

    const db = getDatabase();
    db.withTransactionSync(() => {
      for (const c of newCards) {
        upsertWeeklyCard(db, c);
      }
    });
    const nextList = [...existing, ...newCards];
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [dateIso]: nextList },
    }));
    return newCards;
  },

  updateCard: (dateIso, cardId, patch) => {
    const wsId = get().workspaceId;
    if (!wsId) return;
    const existing = get().cardsByDate[dateIso] ?? [];
    const idx = existing.findIndex((c) => c.id === cardId);
    if (idx < 0) return;
    const updated: WeeklyCard = {
      ...existing[idx],
      ...patch,
      mins:
        patch.mins !== undefined
          ? Math.max(10, Math.min(240, Math.round(patch.mins)))
          : existing[idx].mins,
      updatedAt: Date.now(),
    };
    const db = getDatabase();
    upsertWeeklyCard(db, updated);
    const nextList = existing.slice();
    nextList[idx] = updated;
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [dateIso]: nextList },
    }));
  },

  removeCard: (dateIso, cardId) => {
    const wsId = get().workspaceId;
    if (!wsId) return { removedCard: null, removedBlockIds: [] };
    const existing = get().cardsByDate[dateIso] ?? [];
    const target = existing.find((c) => c.id === cardId) ?? null;
    const removedBlockIds = target?.logBlockId ? [target.logBlockId] : [];
    const nextList = existing
      .filter((c) => c.id !== cardId)
      .map((c, idx) => ({ ...c, position: idx }));
    const db = getDatabase();
    replaceWeeklyDayCards(db, wsId, dateIso, nextList);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [dateIso]: nextList },
    }));
    return { removedCard: target, removedBlockIds };
  },

  reorderDayCard: (dateIso, cardId, direction) => {
    const wsId = get().workspaceId;
    if (!wsId) return;
    const existing = get().cardsByDate[dateIso] ?? [];
    const idx = existing.findIndex((c) => c.id === cardId);
    if (idx < 0) return;
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= existing.length) return;
    const nextList = existing.slice();
    const tmp = nextList[idx];
    nextList[idx] = nextList[swapIdx];
    nextList[swapIdx] = tmp;
    const reindexed = nextList.map((c, i) => ({ ...c, position: i }));
    const db = getDatabase();
    replaceWeeklyDayCards(db, wsId, dateIso, reindexed);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [dateIso]: reindexed },
    }));
  },

  moveCardToDate: (fromDateIso, cardId, toDateIso) => {
    const wsId = get().workspaceId;
    if (!wsId || fromDateIso === toDateIso) return { moved: null, removedBlockIds: [] };
    const fromList = get().cardsByDate[fromDateIso] ?? [];
    const target = fromList.find((c) => c.id === cardId);
    if (!target) return { moved: null, removedBlockIds: [] };
    const removedBlockIds = target.logBlockId ? [target.logBlockId] : [];
    const nextFrom = fromList
      .filter((c) => c.id !== cardId)
      .map((c, i) => ({ ...c, position: i }));
    const toList = get().cardsByDate[toDateIso] ?? [];
    const moved: WeeklyCard = {
      ...target,
      dateIso: toDateIso,
      position: toList.length,
      state: 'PENDING',
      logBlockId: null,
      updatedAt: Date.now(),
    };
    const nextTo = [...toList, moved];
    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, {
      [fromDateIso]: nextFrom,
      [toDateIso]: nextTo,
    });
    set((s) => ({
      cardsByDate: {
        ...s.cardsByDate,
        [fromDateIso]: nextFrom,
        [toDateIso]: nextTo,
      },
    }));
    return { moved, removedBlockIds };
  },

  moveUnfinishedFromDate: (fromDateIso, toDateIso) => {
    const wsId = get().workspaceId;
    if (!wsId || fromDateIso === toDateIso) return 0;
    const fromList = get().cardsByDate[fromDateIso] ?? [];
    const pending = fromList.filter((c) => c.state === 'PENDING');
    if (pending.length === 0) return 0;
    const keptFrom = fromList
      .filter((c) => c.state !== 'PENDING')
      .map((c, i) => ({ ...c, position: i }));
    const toList = get().cardsByDate[toDateIso] ?? [];
    const now = Date.now();
    const moved = pending.map((c, i) => ({
      ...c,
      dateIso: toDateIso,
      position: toList.length + i,
      updatedAt: now,
    }));
    const nextTo = [...toList, ...moved];
    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, {
      [fromDateIso]: keptFrom,
      [toDateIso]: nextTo,
    });
    set((s) => ({
      cardsByDate: {
        ...s.cardsByDate,
        [fromDateIso]: keptFrom,
        [toDateIso]: nextTo,
      },
    }));
    return moved.length;
  },

  copyDayToDates: (sourceDateIso, targetDateIsos) => {
    const wsId = get().workspaceId;
    if (!wsId) return 0;
    const source = get().cardsByDate[sourceDateIso] ?? [];
    if (source.length === 0) return 0;
    const targets = targetDateIsos.filter((d) => d !== sourceDateIso);
    if (targets.length === 0) return 0;

    const now = Date.now();
    const updates: Record<string, WeeklyCard[]> = {};
    for (const targetDate of targets) {
      const existing = get().cardsByDate[targetDate] ?? [];
      const cloned: WeeklyCard[] = source.map((c, i) => ({
        ...c,
        id: makeCardId(targetDate, `cp${i}`),
        dateIso: targetDate,
        position: existing.length + i,
        state: 'PENDING',
        logBlockId: null,
        createdAt: now,
        updatedAt: now,
      }));
      updates[targetDate] = [...existing, ...cloned];
    }

    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, updates);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, ...updates },
    }));
    return targets.length;
  },

  clearDay: (dateIso) => {
    const wsId = get().workspaceId;
    if (!wsId) return [];
    const existing = get().cardsByDate[dateIso] ?? [];
    const removedBlockIds = existing
      .map((c) => c.logBlockId)
      .filter(Boolean) as string[];
    const db = getDatabase();
    clearWeeklyDay(db, wsId, dateIso);
    set((s) => {
      const next = { ...s.cardsByDate };
      delete next[dateIso];
      return { cardsByDate: next };
    });
    return removedBlockIds;
  },

  removePendingCardsByTopicId: (topicId) => {
    const wsId = get().workspaceId;
    if (!wsId || !topicId) return 0;
    const updates: Record<string, WeeklyCard[]> = {};
    let removedCount = 0;
    for (const [dateIso, list] of Object.entries(get().cardsByDate)) {
      const hasMatch = list.some((c) => c.topicId === topicId && c.state === 'PENDING');
      if (!hasMatch) continue;
      const kept = list
        .filter((c) => !(c.topicId === topicId && c.state === 'PENDING'))
        .map((c, idx) => ({ ...c, position: idx }));
      removedCount += list.length - kept.length;
      updates[dateIso] = kept;
    }
    if (removedCount === 0) return 0;
    const db = getDatabase();
    replaceMultipleWeeklyDays(db, wsId, updates);
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, ...updates },
    }));
    return removedCount;
  },

  setCardState: (dateIso, cardId, nextState, options) => {
    const wsId = get().workspaceId;
    if (!wsId) return null;
    const existing = get().cardsByDate[dateIso] ?? [];
    const idx = existing.findIndex((c) => c.id === cardId);
    if (idx < 0) return null;
    const prev = existing[idx];
    const logBlockId =
      options?.logBlockId !== undefined ? options.logBlockId : prev.logBlockId ?? null;
    const now = Date.now();
    const db = getDatabase();
    updateWeeklyCardStateInDb(db, cardId, wsId, nextState, logBlockId, now);
    const nextList = existing.slice();
    // Order invariant: NEVER reorder cards on state change.
    nextList[idx] = { ...prev, state: nextState, logBlockId, updatedAt: now };
    const undo: LastCardStateUndo = {
      cardId,
      dateIso,
      prevState: prev.state,
      prevLogBlockId: prev.logBlockId ?? null,
      insertedBlockId: nextState === 'DONE' || nextState === 'STUDIED' ? logBlockId : null,
    };
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [dateIso]: nextList },
      lastCardUndo: undo,
    }));
    return undo;
  },

  undoLastCardState: () => {
    const wsId = get().workspaceId;
    const undo = get().lastCardUndo;
    if (!wsId || !undo) return null;
    const existing = get().cardsByDate[undo.dateIso] ?? [];
    const idx = existing.findIndex((c) => c.id === undo.cardId);
    if (idx < 0) {
      set({ lastCardUndo: null });
      return null;
    }
    const now = Date.now();
    const db = getDatabase();
    updateWeeklyCardStateInDb(
      db,
      undo.cardId,
      wsId,
      undo.prevState,
      undo.prevLogBlockId,
      now,
    );
    const nextList = existing.slice();
    nextList[idx] = {
      ...nextList[idx],
      state: undo.prevState,
      logBlockId: undo.prevLogBlockId,
      updatedAt: now,
    };
    set((s) => ({
      cardsByDate: { ...s.cardsByDate, [undo.dateIso]: nextList },
      lastCardUndo: null,
    }));
    return undo;
  },

  syncCardsForTopicMastery: (topicId, dateIso, isDone) => {
    const wsId = get().workspaceId;
    if (!wsId || !topicId) return 0;
    const allCards = Object.values(get().cardsByDate).flat();
    const totalWithTopic = allCards.filter((c) => c.topicId === topicId).length;
    const dayList = get().cardsByDate[dateIso] ?? [];
    const matchingToday = dayList.filter((c) => c.topicId === topicId);
    // Avoid auto-closing multi-part (1/3)..(3/3) spreads from a single syllabus tick.
    if (matchingToday.length !== 1 || totalWithTopic > 1) return 0;
    const card = matchingToday[0];
    const nextState: WeeklyCardState = isDone ? 'DONE' : 'PENDING';
    if (isDone && card.state !== 'PENDING') return 0;
    if (!isDone && card.state !== 'DONE') return 0;
    const now = Date.now();
    const db = getDatabase();
    updateWeeklyCardStateInDb(db, card.id, wsId, nextState, card.logBlockId ?? null, now);
    set((s) => ({
      cardsByDate: {
        ...s.cardsByDate,
        [dateIso]: (s.cardsByDate[dateIso] ?? []).map((c) =>
          c.id === card.id ? { ...c, state: nextState, updatedAt: now } : c,
        ),
      },
    }));
    return 1;
  },

  setMathsHeroClassNumber: (classNumber) => {
    const wsId = get().workspaceId;
    if (!wsId) return;
    const safeNum = Math.max(0, Math.min(500, Math.floor(classNumber)));
    const prev = get().mathsHero;
    const next: MathsHeroLog = {
      ...prev,
      classesDone: safeNum,
    };
    const db = getDatabase();
    saveClassLogState(db, wsId, 'MATHS_HERO', next);
    set({ mathsHero: next });
  },

  logMathsHeroClass: (todayIso, blockId, note) => {
    const wsId = get().workspaceId;
    if (!wsId) return null;
    const prev = get().mathsHero;
    const nextNumber = prev.classesDone + 1;
    const next: MathsHeroLog = {
      classesDone: nextNumber,
      history: [
        ...prev.history,
        { classNumber: nextNumber, dateIso: todayIso, loggedAt: Date.now(), note, blockId },
      ],
    };
    const db = getDatabase();
    saveClassLogState(db, wsId, 'MATHS_HERO', next);
    set({
      mathsHero: next,
      lastUndo: { kind: 'MATHS_HERO', prevMaths: prev, blockId },
    });
    return next;
  },

  pickReasoningTopic: (topicId, topicTitle) => {
    const wsId = get().workspaceId;
    if (!wsId) return;
    const prev = get().reasoning;
    if (prev.activeTopicId === topicId) return;
    const completedEntry = prev.completedTopics.find((c) => c.topicId === topicId);
    const priorCount = prev.history.filter(
      (h) =>
        h.topicId === topicId &&
        (!completedEntry ||
          (completedEntry.completedAt !== undefined
            ? h.loggedAt > completedEntry.completedAt
            : h.dateIso > completedEntry.finishedOn)),
    ).length;
    const next: ReasoningTopicLog = {
      ...prev,
      activeTopicId: topicId,
      activeTopicTitle: topicTitle,
      activeClassesDone: priorCount,
    };
    const db = getDatabase();
    saveClassLogState(db, wsId, 'REASONING_YT', next);
    set({ reasoning: next, lastUndo: null });
  },

  logReasoningClass: (todayIso, blockId) => {
    const wsId = get().workspaceId;
    if (!wsId) return null;
    const prev = get().reasoning;
    if (!prev.activeTopicId || !prev.activeTopicTitle) return null;
    const nextClass = prev.activeClassesDone + 1;
    const next: ReasoningTopicLog = {
      ...prev,
      activeClassesDone: nextClass,
      history: [
        ...prev.history,
        {
          topicId: prev.activeTopicId,
          topicTitle: prev.activeTopicTitle,
          classNumber: nextClass,
          dateIso: todayIso,
          loggedAt: Date.now(),
          blockId,
        },
      ],
    };
    const db = getDatabase();
    saveClassLogState(db, wsId, 'REASONING_YT', next);
    set({
      reasoning: next,
      lastUndo: { kind: 'REASONING_YT', prevReasoning: prev, blockId },
    });
    return next;
  },

  finishReasoningTopic: (todayIso) => {
    const wsId = get().workspaceId;
    if (!wsId) return null;
    const prev = get().reasoning;
    if (!prev.activeTopicId || !prev.activeTopicTitle) return null;
    const finished = {
      topicId: prev.activeTopicId,
      topicTitle: prev.activeTopicTitle,
      classesDone: prev.activeClassesDone,
      finishedOn: todayIso,
      completedAt: Date.now(),
    };
    const nextCompleted = [
      ...prev.completedTopics.filter((t) => t.topicId !== finished.topicId),
      finished,
    ];
    const next: ReasoningTopicLog = {
      ...prev,
      activeTopicId: null,
      activeTopicTitle: null,
      activeClassesDone: 0,
      completedTopics: nextCompleted,
    };
    const db = getDatabase();
    saveClassLogState(db, wsId, 'REASONING_YT', next);
    set({ reasoning: next, lastUndo: null });
    return {
      topicId: finished.topicId,
      topicTitle: finished.topicTitle,
      classesDone: finished.classesDone,
    };
  },

  undoTodayClassLog: (kind, todayIso, topicId) => {
    const wsId = get().workspaceId;
    if (!wsId) return { removed: false, removedBlockId: null };
    const db = getDatabase();
    if (kind === 'MATHS_HERO') {
      const prev = get().mathsHero;
      let idx = -1;
      for (let i = prev.history.length - 1; i >= 0; i -= 1) {
        if (prev.history[i].dateIso === todayIso) {
          idx = i;
          break;
        }
      }
      if (idx < 0) return { removed: false, removedBlockId: null };
      const removedEntry = prev.history[idx];
      const nextHistory = prev.history.filter((_, i) => i !== idx);
      const next: MathsHeroLog = {
        classesDone: Math.max(0, prev.classesDone - 1),
        history: nextHistory,
      };
      saveClassLogState(db, wsId, 'MATHS_HERO', next);
      set({ mathsHero: next, lastUndo: null });
      return { removed: true, removedBlockId: removedEntry.blockId ?? null };
    }
    const prev = get().reasoning;
    const completedForTopic = topicId
      ? prev.completedTopics.find((c) => c.topicId === topicId)
      : undefined;
    let idx = -1;
    for (let i = prev.history.length - 1; i >= 0; i -= 1) {
      const entry = prev.history[i];
      const matchesTopic = !topicId || entry.topicId === topicId;
      const inCurrentRun =
        !completedForTopic ||
        (completedForTopic.completedAt !== undefined
          ? entry.loggedAt > completedForTopic.completedAt
          : entry.dateIso > completedForTopic.finishedOn);
      if (entry.dateIso === todayIso && matchesTopic && (prev.activeTopicId ? inCurrentRun : true)) {
        idx = i;
        break;
      }
    }
    if (idx < 0) return { removed: false, removedBlockId: null };
    const removed = prev.history[idx];
    const nextHistory = prev.history.filter((_, i) => i !== idx);
    const sameTopic = prev.activeTopicId === removed.topicId;
    const next: ReasoningTopicLog = {
      ...prev,
      activeClassesDone: sameTopic
        ? Math.max(0, prev.activeClassesDone - 1)
        : prev.activeClassesDone,
      history: nextHistory,
    };
    saveClassLogState(db, wsId, 'REASONING_YT', next);
    set({ reasoning: next, lastUndo: null });
    return { removed: true, removedBlockId: removed.blockId ?? null };
  },

  undoLastClassLog: () => {
    const wsId = get().workspaceId;
    const undo = get().lastUndo;
    if (!wsId || !undo) return null;
    const db = getDatabase();
    if (undo.kind === 'MATHS_HERO' && undo.prevMaths) {
      saveClassLogState(db, wsId, 'MATHS_HERO', undo.prevMaths);
      set({ mathsHero: undo.prevMaths, lastUndo: null });
      return undo;
    }
    if (undo.kind === 'REASONING_YT' && undo.prevReasoning) {
      saveClassLogState(db, wsId, 'REASONING_YT', undo.prevReasoning);
      set({ reasoning: undo.prevReasoning, lastUndo: null });
      return undo;
    }
    set({ lastUndo: null });
    return null;
  },

  clearLastUndo: () => set({ lastUndo: null }),
}));
