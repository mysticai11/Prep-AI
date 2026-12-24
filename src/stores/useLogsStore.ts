import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Grade } from 'ts-fsrs';
import {
  createNewFsrsCard,
  gradeMistakeReview,
  gradeVocabReview,
} from '../core/engine/memoryEngine';
import { computeMockScore, computeTypingScore } from '../core/engine/scoring';
import { createNamespacedKvStorage } from '../core/storage/kvStorage';
import type {
  DailyVocabCounter,
  MistakeEntry,
  MistakeReason,
  MockAttemptLog,
  MockSectionScore,
  StudyDate,
  StudySessionLog,
  TypingRunLog,
  VocabCard,
} from '../types/schema';

interface LogsState {
  sessions: StudySessionLog[];
  mocks: MockAttemptLog[];
  typingRuns: TypingRunLog[];
  mistakes: MistakeEntry[];
  vocabCards: VocabCard[];
  dailyVocab: Record<string, DailyVocabCounter>;

  logStudySession: (entry: Omit<StudySessionLog, 'id'>) => void;
  logMockAttempt: (params: {
    profileId: string;
    studyDate: StudyDate;
    kind: MockAttemptLog['kind'];
    platform: string;
    title: string;
    durationMinutesUsed: number;
    discardedQuestions: number;
    sections: MockSectionScore[];
    writtenMaxMarks: number;
    negativePerWrong: number;
    wrongAnswerCap: number;
  }) => MockAttemptLog;
  logTypingRun: (params: {
    profileId: string;
    studyDate: StudyDate;
    durationMinutes: number;
    grossWpm: number;
    netWpm: number;
    accuracyPct: number;
    keyboardType: TypingRunLog['keyboardType'];
    referenceTopperWpm: number;
  }) => TypingRunLog;
  addMistake: (params: {
    profileId: string;
    studyDate: StudyDate;
    sectionId: string;
    canonicalTopicId?: string;
    sourceMockId?: string;
    reason: MistakeReason;
    promptSummary: string;
    correctRuleOrFix: string;
    imageUri?: string;
    inlineWebpBase64?: string;
  }) => void;
  reviewMistake: (id: string, rating: Grade, isSaturdayBlindMode: boolean, today: StudyDate) => void;
  stepDailyVocab: (studyDate: StudyDate, field: 'words' | 'idioms', delta: number) => void;
  addVocabCard: (params: {
    profileId: string;
    kind: 'WORD' | 'IDIOM';
    term: string;
    meaning: string;
    today: StudyDate;
  }) => void;
  reviewVocabCard: (id: string, rating: Grade) => void;
  replaceFromBackup: (
    logs: Pick<LogsState, 'sessions' | 'mocks' | 'typingRuns' | 'mistakes' | 'vocabCards' | 'dailyVocab'>,
  ) => void;
}

const seedMistakes: MistakeEntry[] = [
  {
    id: 'mistake_seed_1',
    profileId: 'profile_jkssb_ja',
    createdDate: '2026-12-24',
    sectionId: 'sec_jkssb_comp',
    canonicalTopicId: 'ct_comp_ms_office',
    reason: 'MULTI_STATEMENT_TRAP',
    promptSummary: 'Excel COUNTIF formula when checking numbers greater than 50',
    correctRuleOrFix: '=COUNTIF(A1:A10, ">50") — always wrap comparison operator + number in double quotes.',
    saturdayStreak: 1,
    status: 'ACTIVE',
    fsrsCard: createNewFsrsCard(Date.UTC(2026, 11, 24)),
  },
  {
    id: 'mistake_seed_2',
    profileId: 'profile_jkssb_ja',
    createdDate: '2026-12-24',
    sectionId: 'sec_jkssb_comp',
    canonicalTopicId: 'ct_comp_os',
    reason: 'CONCEPT_GAP',
    promptSummary: 'Which OS technique prevents priority inversion in real-time systems?',
    correctRuleOrFix: 'Priority Inheritance Protocol temporarily raises the low-priority lock holder to the waiting high-priority task level.',
    saturdayStreak: 0,
    status: 'ACTIVE',
    fsrsCard: createNewFsrsCard(Date.UTC(2026, 11, 24)),
  },
];

export const useLogsStore = create<LogsState>()(
  persist(
    (set, get) => ({
      sessions: [],
      mocks: [],
      typingRuns: [],
      mistakes: seedMistakes,
      vocabCards: [],
      dailyVocab: {},

      logStudySession: (entry) => {
        set((s) => ({
          sessions: [...s.sessions, { ...entry, id: `sess_${Date.now()}` }],
        }));
      },

      logMockAttempt: (params) => {
        const computed = computeMockScore({
          sections: params.sections,
          writtenMaxMarks: params.writtenMaxMarks,
          negativePerWrong: params.negativePerWrong,
          wrongAnswerCap: params.wrongAnswerCap,
          discardedQuestions: params.discardedQuestions,
        });
        const record: MockAttemptLog = {
          id: `mock_${Date.now()}`,
          profileId: params.profileId,
          studyDate: params.studyDate,
          kind: params.kind,
          platform: params.platform,
          title: params.title,
          durationMinutesUsed: params.durationMinutesUsed,
          discardedQuestions: params.discardedQuestions,
          sections: params.sections,
          totalCorrect: computed.totalCorrect,
          totalWrong: computed.totalWrong,
          negativeLoss: computed.negativeLoss,
          rawNetScore: computed.rawNetScore,
          scaledNetScore: computed.scaledNetScore,
          accuracyPct: computed.accuracyPct,
          breachedWrongCap: computed.breachedWrongCap,
          evCleanSimulatedScore: computed.evCleanSimulatedScore,
        };
        set((s) => ({ mocks: [...s.mocks, record] }));
        return record;
      },

      logTypingRun: (params) => {
        const score = computeTypingScore({
          netWpm: params.netWpm,
          accuracyPct: params.accuracyPct,
          referenceTopperWpm: params.referenceTopperWpm,
        });
        const run: TypingRunLog = {
          id: `type_${Date.now()}`,
          profileId: params.profileId,
          studyDate: params.studyDate,
          durationMinutes: params.durationMinutes,
          grossWpm: params.grossWpm,
          netWpm: params.netWpm,
          accuracyPct: params.accuracyPct,
          keyboardType: params.keyboardType,
          qualified: score.qualified,
          projectedMarksOutOf20: score.projectedMarksOutOf20,
        };
        set((s) => ({ typingRuns: [...s.typingRuns, run] }));
        return run;
      },

      addMistake: (params) => {
        const entry: MistakeEntry = {
          id: `mistake_${Date.now()}`,
          profileId: params.profileId,
          createdDate: params.studyDate,
          sectionId: params.sectionId,
          canonicalTopicId: params.canonicalTopicId,
          sourceMockId: params.sourceMockId,
          reason: params.reason,
          promptSummary: params.promptSummary.trim(),
          correctRuleOrFix: params.correctRuleOrFix.trim(),
          imageUri: params.imageUri,
          inlineWebpBase64: params.inlineWebpBase64,
          saturdayStreak: 0,
          status: 'ACTIVE',
          fsrsCard: createNewFsrsCard(),
        };
        set((s) => ({ mistakes: [entry, ...s.mistakes] }));
      },

      reviewMistake: (id, rating, isSaturdayBlindMode, today) => {
        set((s) => ({
          mistakes: s.mistakes.map((m) =>
            m.id === id ? gradeMistakeReview({ entry: m, rating, isSaturdayBlindMode, today }) : m,
          ),
        }));
      },

      stepDailyVocab: (studyDate, field, delta) => {
        const curr = get().dailyVocab[studyDate] ?? { words: 0, idioms: 0 };
        const max = field === 'words' ? 30 : 15;
        const nextVal = Math.max(0, Math.min(max, curr[field] + delta));
        set((s) => ({
          dailyVocab: {
            ...s.dailyVocab,
            [studyDate]: { ...curr, [field]: nextVal },
          },
        }));
      },

      addVocabCard: ({ profileId, kind, term, meaning, today }) => {
        if (!term.trim()) return;
        const card: VocabCard = {
          id: `vocab_${Date.now()}`,
          profileId,
          kind,
          term: term.trim(),
          meaning: meaning.trim(),
          createdDate: today,
          fsrsCard: createNewFsrsCard(),
        };
        set((s) => ({ vocabCards: [card, ...s.vocabCards] }));
      },

      reviewVocabCard: (id, rating) => {
        set((s) => ({
          vocabCards: s.vocabCards.map((c) => (c.id === id ? gradeVocabReview(c, rating) : c)),
        }));
      },

      replaceFromBackup: (logs) => set({ ...logs }),
    }),
    {
      name: 'state',
      storage: createJSONStorage(() => createNamespacedKvStorage('logs')),
      partialize: (s) => ({
        sessions: s.sessions,
        mocks: s.mocks,
        typingRuns: s.typingRuns,
        mistakes: s.mistakes,
        vocabCards: s.vocabCards,
        dailyVocab: s.dailyVocab,
      }),
    },
  ),
);
