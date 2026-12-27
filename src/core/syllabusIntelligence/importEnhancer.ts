// Pure TypeScript Syllabus Import Enhancer (zero RN / Expo imports).
// Mode A (STRUCTURED): preserves original hierarchy, wording, and zero auto-expansion.
// Mode B (EXPAND_BROAD): adds optional offline curated subtopics clearly tagged GENERATED.
import type { ParsedSyllabusDraft } from '../syllabusImport/parseSyllabus';
import type {
  AmbiguousIssue,
  BreakdownSubtopicDraft,
  DifficultyLevel,
  DuplicateIssue,
  ImportParseMode,
  ImportSummaryStats,
  PriorityLevel,
  SourceType,
} from './types';

export interface EnhancedTopicDraft {
  id: string;
  title: string;
  originalTitle: string;
  estHours: number;
  yieldMarks?: number;
  sourceType: SourceType;
  subtopics: BreakdownSubtopicDraft[];
}

export interface EnhancedSubjectDraft {
  id: string;
  name: string;
  originalName: string;
  suggestedClassMode: boolean;
  suggestedClassCount: number;
  sourceType: SourceType;
  topics: EnhancedTopicDraft[];
}

export interface EnhancedSyllabusDraft {
  workspaceName: string;
  mode: ImportParseMode;
  subjects: EnhancedSubjectDraft[];
  warnings: string[];
  duplicates: DuplicateIssue[];
  ambiguous: AmbiguousIssue[];
  stats: ImportSummaryStats;
}

interface OfflineExpansionTemplate {
  keywords: string[];
  subtopics: Array<{
    title: string;
    estMins: number;
    difficulty: DifficultyLevel;
    priority: PriorityLevel;
    concepts?: string[];
  }>;
}

/**
 * Curated 100% offline broad-topic breakdown library.
 * Strictly tagged sourceType = 'GENERATED' and labeled as Suggested (editable/removable).
 * Never pretends to be official syllabus wording.
 */
const OFFLINE_EXPANSION_TEMPLATES: OfflineExpansionTemplate[] = [
  {
    keywords: ['inequality', 'inequalities'],
    subtopics: [
      { title: 'Basic Inequality Rules', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Direct Comparison', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Coded Inequalities', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH', concepts: ['Symbol replacement', 'Chained statements'] },
      { title: 'Either-Or Cases', estMins: 35, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'Conclusion-Based Questions', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['syllogism', 'syllogisms'],
    subtopics: [
      { title: 'Basic Statements', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'All, Some, No & Some Not', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Venn Diagram Method', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Possibility-Based Questions', estMins: 40, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'Either-Or Cases', estMins: 35, difficulty: 'HARD', priority: 'HIGH' },
    ],
  },
  {
    keywords: ['blood relation', 'blood relations'],
    subtopics: [
      { title: 'Family Tree Basics', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Pointing / Dialogue Questions', estMins: 30, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Coded Blood Relations', estMins: 40, difficulty: 'HARD', priority: 'MEDIUM' },
      { title: 'Multi-Generation Puzzles', estMins: 35, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['seating arrangement', 'sitting arrangement'],
    subtopics: [
      { title: 'Linear Seating (Single & Dual Row)', estMins: 45, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Circular Seating (Inward & Outward)', estMins: 45, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Square & Rectangular Tables', estMins: 40, difficulty: 'HARD', priority: 'MEDIUM' },
      { title: 'Mixed Conditions & Variables', estMins: 50, difficulty: 'HARD', priority: 'HIGH' },
    ],
  },
  {
    keywords: ['coding decoding', 'coding-decoding'],
    subtopics: [
      { title: 'Letter & Number Shift', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Substitution / Chinese Coding', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'New-Pattern / Conditional Coding', estMins: 40, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['direction sense', 'directions'],
    subtopics: [
      { title: 'Basic Directions & Turns', estMins: 20, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Shortest Distance (Pythagoras)', estMins: 30, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Shadow & Coded Directions', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['percentage', 'percentages'],
    subtopics: [
      { title: 'Fraction-to-Percent Equivalents', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Successive Percentage Change', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Population, Election & Consumption', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Venn Diagram Percentage Sets', estMins: 35, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['profit and loss', 'profit & loss', 'profit, loss'],
    subtopics: [
      { title: 'CP, SP, MP & Markup Basics', estMins: 30, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Successive Discounts & Free Articles', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Dishonest Dealer & Faulty Weights', estMins: 40, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['ratio and proportion', 'ratio & proportion', 'mixtures', 'alligation'],
    subtopics: [
      { title: 'Ratio Combining & Balancing', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Proportion & Partnership', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Mixtures & Rule of Alligation', estMins: 40, difficulty: 'HARD', priority: 'HIGH' },
    ],
  },
  {
    keywords: ['time and work', 'time & work', 'pipes and cisterns'],
    subtopics: [
      { title: 'LCM Efficiency Method', estMins: 30, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Alternate Days & Leaving Mid-Way', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Wages & Pipes-Cisterns', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['time speed distance', 'speed distance', 'trains', 'boats and streams'],
    subtopics: [
      { title: 'Unit Conversion & Average Speed', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Relative Speed & Trains', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Boats & Streams', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['simple interest', 'compound interest', 'si & ci', 'si ci'],
    subtopics: [
      { title: 'Simple Interest Basics', estMins: 25, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Compound Interest Tree / Ratio Method', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'CI–SI Difference & Installments', estMins: 45, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['number system', 'number theory'],
    subtopics: [
      { title: 'Divisibility Rules & Unit Digit', estMins: 30, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'HCF, LCM & Trailing Zeros', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Remainder Theorem & Factors', estMins: 45, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['reading comprehension', 'comprehension'],
    subtopics: [
      { title: 'Skimming & Main Idea Identification', estMins: 30, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Inference & Tone Questions', estMins: 40, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'Contextual Vocabulary Practice', estMins: 25, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['error spotting', 'grammar'],
    subtopics: [
      { title: 'Subject-Verb Agreement & Tenses', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Prepositions, Articles & Pronouns', estMins: 35, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Active/Passive & Narration', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['operating system', 'operating systems'],
    subtopics: [
      { title: 'Processes, Threads & Context Switching', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'CPU Scheduling Algorithms', estMins: 45, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Deadlocks & Banker Algorithm', estMins: 40, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'Memory Management & Paging', estMins: 45, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['database', 'dbms', 'sql'],
    subtopics: [
      { title: 'ER Model & Relational Algebra', estMins: 35, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'Normalization (1NF–BCNF)', estMins: 45, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'SQL Joins & Subqueries', estMins: 40, difficulty: 'MEDIUM', priority: 'HIGH' },
      { title: 'Transactions, ACID & Indexing', estMins: 40, difficulty: 'HARD', priority: 'MEDIUM' },
    ],
  },
  {
    keywords: ['computer network', 'computer networks', 'networking'],
    subtopics: [
      { title: 'OSI & TCP/IP Model Layers', estMins: 35, difficulty: 'EASY', priority: 'HIGH' },
      { title: 'IPv4 Addressing & Subnetting', estMins: 45, difficulty: 'HARD', priority: 'HIGH' },
      { title: 'Routing Protocols & Devices', estMins: 35, difficulty: 'MEDIUM', priority: 'MEDIUM' },
    ],
  },
];

let seq = 0;
function makeDraftId(prefix: string): string {
  seq++;
  return `${prefix}_${seq}_${Date.now().toString(36)}`;
}

function normKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns offline suggested subtopics for a broad topic title.
 * Returns empty array if no curated offline template matches (never fabricates unknown content).
 */
export function suggestOfflineBreakdown(
  topicTitle: string,
  _subjectName?: string,
): BreakdownSubtopicDraft[] {
  const titleKey = normKey(topicTitle);
  if (!titleKey) return [];
  const match = OFFLINE_EXPANSION_TEMPLATES.find((tpl) =>
    tpl.keywords.some((kw) => titleKey.includes(kw)),
  );
  if (!match) return [];

  return match.subtopics.map((st) => ({
    id: makeDraftId('sub'),
    title: st.title,
    originalTitle: st.title,
    estMins: st.estMins,
    difficulty: st.difficulty,
    priority: st.priority,
    sourceType: 'GENERATED',
    concepts: (st.concepts ?? []).map((c) => ({
      id: makeDraftId('con'),
      title: c,
      originalTitle: c,
      estMins: 15,
      sourceType: 'GENERATED',
    })),
  }));
}

export function computeImportSummary(
  subjects: EnhancedSubjectDraft[],
): {
  duplicates: DuplicateIssue[];
  ambiguous: AmbiguousIssue[];
  stats: ImportSummaryStats;
} {
  const duplicates: DuplicateIssue[] = [];
  const ambiguous: AmbiguousIssue[] = [];

  const subCounts = new Map<string, { label: string; count: number }>();
  let syllabusPointsCount = 0;
  let detectedSubtopicsCount = 0;
  let generatedSubtopicsCount = 0;
  let generatedConceptsCount = 0;

  for (const sub of subjects) {
    const sKey = normKey(sub.name);
    if (sKey) {
      const prev = subCounts.get(sKey);
      subCounts.set(sKey, { label: sub.name, count: (prev?.count ?? 0) + 1 });
    }
    if (sKey === 'general' && sub.topics.length > 0) {
      ambiguous.push({
        subjectName: sub.name,
        title: sub.name,
        reason: 'No subject heading detected — assigned to General.',
      });
    }

    const topicCounts = new Map<string, { label: string; count: number }>();
    for (const tp of sub.topics) {
      const tTitle = tp.title.trim();
      if (!tTitle) {
        ambiguous.push({
          subjectName: sub.name,
          title: '(blank topic)',
          reason: 'Empty title — will be skipped unless filled.',
        });
        continue;
      }
      syllabusPointsCount++;
      const tKey = normKey(tTitle);
      if (tKey) {
        const prev = topicCounts.get(tKey);
        topicCounts.set(tKey, { label: tTitle, count: (prev?.count ?? 0) + 1 });
      }
      if (tTitle.length < 3) {
        ambiguous.push({
          subjectName: sub.name,
          title: tTitle,
          reason: 'Very short title — verify it is not a stray symbol or page number.',
        });
      }
      if (tTitle.length > 100 && tp.subtopics.length === 0) {
        ambiguous.push({
          subjectName: sub.name,
          title: tTitle,
          reason: 'Long line without subtopics — consider splitting into subtopics.',
        });
      }
      for (const st of tp.subtopics) {
        if (st.sourceType === 'GENERATED') {
          generatedSubtopicsCount++;
        } else {
          detectedSubtopicsCount++;
        }
        generatedConceptsCount += st.concepts.filter((c) => c.sourceType === 'GENERATED').length;
      }
    }

    for (const entry of topicCounts.values()) {
      if (entry.count > 1) {
        duplicates.push({
          kind: 'TOPIC',
          subjectName: sub.name,
          title: entry.label,
          count: entry.count,
        });
      }
    }
  }

  for (const entry of subCounts.values()) {
    if (entry.count > 1) {
      duplicates.push({
        kind: 'SUBJECT',
        subjectName: entry.label,
        title: entry.label,
        count: entry.count,
      });
    }
  }

  return {
    duplicates,
    ambiguous,
    stats: {
      subjectsCount: subjects.length,
      syllabusPointsCount,
      detectedSubtopicsCount,
      generatedSubtopicsCount,
      generatedConceptsCount,
      duplicatesCount: duplicates.length,
      ambiguousCount: ambiguous.length,
    },
  };
}

/**
 * Wraps a ParsedSyllabusDraft into an EnhancedSyllabusDraft with source tracking,
 * originalTitle backup, optional offline expansion (Mode B), and duplicate/ambiguity report.
 */
export function enhanceParsedSyllabus(
  draft: ParsedSyllabusDraft,
  mode: ImportParseMode,
): EnhancedSyllabusDraft {
  const subjects: EnhancedSubjectDraft[] = draft.subjects.map((sub) => ({
    id: makeDraftId('subgrp'),
    name: sub.name,
    originalName: sub.name,
    suggestedClassMode: sub.suggestedClassMode,
    suggestedClassCount: sub.suggestedClassCount,
    sourceType: 'IMPORTED',
    topics: sub.topics.map((tp) => {
      const existingSubs: BreakdownSubtopicDraft[] = tp.subtopics.map((st) => ({
        id: makeDraftId('sub'),
        title: st,
        originalTitle: st,
        estMins: 25,
        difficulty: 'MEDIUM',
        priority: 'MEDIUM',
        sourceType: 'IMPORTED',
        concepts: [],
      }));

      const finalSubs =
        mode === 'EXPAND_BROAD' && existingSubs.length === 0
          ? suggestOfflineBreakdown(tp.title, sub.name)
          : existingSubs;

      return {
        id: makeDraftId('top'),
        title: tp.title,
        originalTitle: tp.title,
        estHours: tp.estHours,
        yieldMarks: tp.yieldMarks,
        sourceType: 'IMPORTED',
        subtopics: finalSubs,
      };
    }),
  }));

  const { duplicates, ambiguous, stats } = computeImportSummary(subjects);
  return {
    workspaceName: draft.workspaceName,
    mode,
    subjects,
    warnings: draft.warnings,
    duplicates,
    ambiguous,
    stats,
  };
}

/**
 * Merges duplicate topics within each subject (combining subtopics and keeping max estHours).
 */
export function mergeDuplicateDraftTopics(
  subjects: EnhancedSubjectDraft[],
): EnhancedSubjectDraft[] {
  return subjects.map((sub) => {
    const byKey = new Map<string, EnhancedTopicDraft>();
    for (const tp of sub.topics) {
      const key = normKey(tp.title);
      if (!key) continue;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { ...tp, subtopics: [...tp.subtopics] });
      } else {
        const subKeys = new Set(existing.subtopics.map((s) => normKey(s.title)));
        for (const st of tp.subtopics) {
          const sk = normKey(st.title);
          if (sk && !subKeys.has(sk)) {
            subKeys.add(sk);
            existing.subtopics.push(st);
          }
        }
        existing.estHours = Math.max(existing.estHours, tp.estHours);
      }
    }
    return { ...sub, topics: Array.from(byKey.values()) };
  });
}
