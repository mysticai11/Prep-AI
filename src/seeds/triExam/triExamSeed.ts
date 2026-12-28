// Complete 2026 Atomic Tri-Exam Syllabus Seed (verified Dec 27, 2026).
// Covers: J&K Bank Banking Associate (Single Exam), JKSSB Junior Assistant, JKSSB Home Dept SI (JKP SI).
// Uses clean atomic `tri_*` IDs so non-tri-exam workspaces referencing legacy IDs (e.g. `t_comp_office`) remain untouched.
import type { TriExamId } from '../../core/onboarding/onboardingGuard';

export interface TriExamBlueprint {
  id: TriExamId;
  shortCode: 'BA' | 'JA' | 'SI' | 'CONST';
  name: string;
  shortName: string;
  notificationNote: string;
  modeLabel: string;
  totalQuestions: number;
  maxMarks: number;
  durationMins: number;
  negativeMark: string;
  sections: ReadonlyArray<{
    name: string;
    questions: number;
    marks: number;
    timeMins?: number;
    standard: '10th' | 'Grad' | 'IBPS Prelims';
  }>;
  extraRule: string;
  sourceNote: string;
}

export const TRI_EXAM_BLUEPRINTS: Record<TriExamId, TriExamBlueprint> = {
  jkbank_ba: {
    id: 'jkbank_ba',
    shortCode: 'BA',
    name: 'J&K Bank Banking Associate',
    shortName: 'J&K Bank BA',
    notificationNote: 'JKB/HR/Rectt/2026-493 (1,054 posts · Single Online Exam)',
    modeLabel: 'Online CBT · English only · 20m sectional locks',
    totalQuestions: 100,
    maxMarks: 100,
    durationMins: 60,
    negativeMark: '−0.25',
    sections: [
      { name: 'English', questions: 30, marks: 30, timeMins: 20, standard: 'IBPS Prelims' },
      { name: 'Quant', questions: 35, marks: 30, timeMins: 20, standard: 'IBPS Prelims' },
      { name: 'Reasoning', questions: 35, marks: 40, timeMins: 20, standard: 'IBPS Prelims' },
    ],
    extraRule: 'Single exam only (no Mains/Interview). 2026 mark re-weight: Reas 40M / Quant 30M / Eng 30M.',
    sourceNote: 'jkb.bank.in (JKB/HR/Rectt/2026-493) · IBPS Clerk Prelims pattern',
  },
  jkssb_ja: {
    id: 'jkssb_ja',
    shortCode: 'JA',
    name: 'JKSSB Junior Assistant',
    shortName: 'JKSSB JA',
    notificationNote: 'Advt No. 08 of 2025 · Syllabus Notice 23.12.2025',
    modeLabel: 'OMR Written (80M) + NIELIT Typing Test (20M)',
    totalQuestions: 80,
    maxMarks: 80,
    durationMins: 80,
    negativeMark: '−0.25',
    sections: [
      { name: 'English', questions: 20, marks: 20, standard: 'Grad' },
      { name: 'GA & J&K UT', questions: 20, marks: 20, standard: 'Grad' },
      { name: 'Quant & Reasoning', questions: 20, marks: 20, standard: '10th' },
      { name: 'Computers', questions: 20, marks: 20, standard: '10th' },
    ],
    extraRule: 'Typing: ≥35 WPM & ≥90% accuracy. Merit = (Net WPM ÷ Max WPM) × 20 (2026 max: 93 WPM).',
    sourceNote: 'jkssb.nic.in (Syllabus_JrAsstt_Steno_23122025.pdf)',
  },
  jkpsi: {
    id: 'jkpsi',
    shortCode: 'SI',
    name: 'JKSSB Home Dept Sub-Inspector (JKP SI)',
    shortName: 'JKP SI',
    notificationNote: 'Advt 02/2024 (669 SI) · Advt 14/2026 (244 SI, apply 22 Jan–20 Feb 2027, syllabus TBA)',
    modeLabel: 'OMR Written (200M · +2/−0.50) + Qualifying PST/PET',
    totalQuestions: 100,
    maxMarks: 200,
    durationMins: 120,
    negativeMark: '−0.50',
    sections: [
      { name: 'Reasoning', questions: 20, marks: 40, standard: 'Grad' },
      { name: 'GA & J&K UT', questions: 20, marks: 40, standard: 'Grad' },
      { name: 'Quant', questions: 15, marks: 30, standard: '10th' },
      { name: 'English', questions: 15, marks: 30, standard: 'Grad' },
      { name: 'Maths Abilities', questions: 15, marks: 30, standard: '10th' },
      { name: 'Computers', questions: 15, marks: 30, standard: '10th' },
    ],
    extraRule: 'NCC bonus: C +10M (+5%), B +6M (+3%), A +4M (+2%). PST/PET is qualifying (6× shortlisted).',
    sourceNote: 'jkssb.nic.in (Syllabus_SI_Home_Department_26122024.pdf · Advt 14/2026)',
  },
  jkp_constable: {
    id: 'jkp_constable',
    shortCode: 'CONST',
    name: 'JKP Constable',
    shortName: 'JKP Constable',
    notificationNote: 'Executive / Armed / IRP / SDRF',
    modeLabel: 'OMR Written (100M · +1/−0.25) + Qualifying PST/PET',
    totalQuestions: 100,
    maxMarks: 100,
    durationMins: 120,
    negativeMark: '−0.25',
    sections: [
      { name: 'General English', questions: 25, marks: 25, standard: '10th' },
      { name: 'GK & Current Affairs (India)', questions: 25, marks: 25, standard: '10th' },
      { name: 'J&K UT GK', questions: 10, marks: 10, standard: '10th' },
      { name: 'Numerical & Reasoning Ability', questions: 25, marks: 25, standard: '10th' },
      { name: 'Basic Concepts of Computers', questions: 15, marks: 15, standard: '10th' },
    ],
    extraRule: 'PST/PET is qualifying. Shared topics across J&K Bank, JA, SI & Constable count once.',
    sourceNote: 'jkssb.nic.in · JKP Constable Syllabus',
  },
};

export type TriExamSubject =
  | 'Quant & Maths'
  | 'Reasoning'
  | 'English'
  | 'Computers'
  | 'GA & J&K UT';

export const TRI_EXAM_SUBJECTS: readonly TriExamSubject[] = [
  'Quant & Maths',
  'Reasoning',
  'English',
  'Computers',
  'GA & J&K UT',
];

export type MathsHeroTag = 'COVERED' | 'BEYOND_MH';

export interface TriExamTopicSeed {
  id: string;
  title: string;
  subject: TriExamSubject;
  moduleLabel: string;
  exams: readonly TriExamId[];
  tier: 1 | 2 | 3;
  estHours: number;
  recommendedMins: number;
  yieldMarks: number;
  mathsHeroStatus?: MathsHeroTag;
  cognitiveKind: 'ANALYTICAL' | 'DECLARATIVE';
  subtopics: string[];
  beyondSyllabusNote: string;
  sourceLabel: string;
}

export const TRI_EXAM_TOPICS: readonly TriExamTopicSeed[] = [

  {
    id: "tri_q_simp",
    title: "Simplification & Approximation",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 11,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "BODMAS & fraction-to-percentage table (1/2 to 1/20)",
      "Squares up to 40, cubes up to 31 & Vedic multiplication",
      "Approximation rounding & decimal traps"
    ],
    beyondSyllabusNote: "PYQ trend: Simplification dominates Banking Associate (43/44 papers, ~11 marks). Covered by Maths Hero.",
    sourceLabel: "Maths Hero 2026 · IBPS Clerk Prelims PYQs",
    recommendedMins: 45
  },
  {
    id: "tri_q_numsys",
    title: "Number System",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 6,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Whole numbers, decimals, fractions & relationships",
      "Divisibility rules (3, 7, 8, 9, 11) & unit digit cyclicity",
      "Trailing zeros (2^a × 5^b), HCF, LCM & remainders"
    ],
    beyondSyllabusNote: "PYQ trend: JKSSB JA 2026 tested trailing zeros & divisibility by 3 under speed pressure.",
    sourceLabel: "Maths Hero 2026 · JKSSB JA / JKP SI Official Syllabus",
    recommendedMins: 45
  },
  {
    id: "tri_q_series",
    title: "Number Series",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Double-difference, alternate & square/cube patterns",
      "Wrong number series (dual-layer & fractional multiplier)",
      "Triangular square series (Tn²)"
    ],
    beyondSyllabusNote: "PYQ trend: Wrong-number series burns time under 20m lock; skip if >35s.",
    sourceLabel: "Maths Hero 2026 · J&K Bank BA / JKSSB JA 2026",
    recommendedMins: 40
  },
  {
    id: "tri_q_quad",
    title: "Quadratic Equations",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Sign-method root comparison (x vs y)",
      "Large-coefficient factorisation shortcuts",
      "Trap: x² = 16 (±4) vs x = √16 (+4) & CND cases"
    ],
    beyondSyllabusNote: "PYQ trend: Sign traps and root-sign CND comparisons repeat in Banking Prelims.",
    sourceLabel: "Maths Hero 2026 · IBPS Prelims PYQs",
    recommendedMins: 40
  },
  {
    id: "tri_q_pct",
    title: "Percentage",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Successive % & reverse % (−10% → +11 1/9%)",
      "Venn diagram pass/fail & election problems",
      "Population change, price-consumption & depreciation"
    ],
    beyondSyllabusNote: "PYQ trend: Foundation chapter for DI, Profit & Loss, and SI/CI across all 3 exams.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 45
  },
  {
    id: "tri_q_pl",
    title: "Profit & Loss",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "CP, SP, profit/loss % & ratio conversion",
      "Dishonest shopkeeper & false weight traps",
      "Sold-at-same-SP & mixed-lot problems"
    ],
    beyondSyllabusNote: "PYQ trend: False-weight dishonest shopkeeper questions appear reliably in JA and SI.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 45
  },
  {
    id: "tri_q_discount",
    title: "Discount",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Marked price, net discount & CP:MP ratio formula",
      "Successive discounts & buy-x-get-y free equivalence",
      "Markup + discount profit-chain problems"
    ],
    beyondSyllabusNote: "PYQ trend: Direct CP/MP = (100−D)/(100+P) saves ~30s per question.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 35
  },
  {
    id: "tri_q_ratio",
    title: "Ratio & Proportion",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Compound ratios & proportional division",
      "Mean, third & fourth proportionals",
      "Coins & income-expenditure saving shift problems"
    ],
    beyondSyllabusNote: "PYQ trend: Core multiplier tool for arithmetic word problems across all 3 exams.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 45
  },
  {
    id: "tri_q_partner",
    title: "Partnership",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Capital × Time profit sharing ratio",
      "Mid-year entry/exit & capital revision problems",
      "Active vs sleeping partner salary deductions"
    ],
    beyondSyllabusNote: "PYQ trend: Mid-year investment change is the single most common Banking & SI variant.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 35
  },
  {
    id: "tri_q_avg_ages",
    title: "Averages & Ages",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Deviation method & weighted average problems",
      "Replacement, wrong-entry & bowling/batting average",
      "Ages ratio-gap invariance & past/future shifts"
    ],
    beyondSyllabusNote: "PYQ trend: JKSSB JA 2026 favored weighted-average & ages ratio-gap shortcuts.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 40
  },
  {
    id: "tri_q_si",
    title: "Simple Interest",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "SI = PRT/100 as effective % of principal",
      "Principal split at two rates & equal-interest cases",
      "Doubling/tripling time & simple instalments"
    ],
    beyondSyllabusNote: "PYQ trend: Treat SI strictly as rate × time % for fast mental arithmetic.",
    sourceLabel: "Maths Hero 2026 · JKP SI Sec C & J&K Bank",
    recommendedMins: 35
  },
  {
    id: "tri_q_ci",
    title: "Compound Interest",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Tree & ratio method for 2-year / 3-year compounding",
      "2-year & 3-year CI−SI difference formulas",
      "Half-yearly / quarterly compounding & instalments"
    ],
    beyondSyllabusNote: "PYQ trend: Direct 2-year/3-year difference shortcuts save ~40s per question.",
    sourceLabel: "Maths Hero 2026 · JKP SI Sec C & J&K Bank",
    recommendedMins: 45
  },
  {
    id: "tri_q_tw",
    title: "Time & Work",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "LCM efficiency method & men-days-hours (M1D1H1/W1)",
      "Leaving x days before completion & alternate days",
      "Work & wages ratio division"
    ],
    beyondSyllabusNote: "PYQ trend: JKSSB JA 2026 tested leaving x days early under time pressure.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 45
  },
  {
    id: "tri_q_pipes",
    title: "Pipes & Cisterns",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Inlet vs outlet (negative efficiency) LCM setup",
      "Leak emptying full tank & alternating taps",
      "Closing one pipe mid-fill problems"
    ],
    beyondSyllabusNote: "PYQ trend: Watch sign traps when an emptying pipe runs alternately with inlets.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 35
  },
  {
    id: "tri_q_tsd",
    title: "Time, Speed & Distance",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "km/h ↔ m/s (5/18) & average speed (harmonic mean)",
      "Fractional-speed early/late arrival delay problems",
      "Relative speed, thief-police & circular track meets"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 tested fractional-speed delay and ratio-inverse speed/time.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 45
  },
  {
    id: "tri_q_trains",
    title: "Trains",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Train crossing pole, platform & bridge length rule",
      "Same-direction & opposite-direction relative speed",
      "Two trains meeting & time-after-crossing shortcuts"
    ],
    beyondSyllabusNote: "PYQ trend: Always add both lengths for trains crossing platforms or other trains.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)"
  },
  {
    id: "tri_q_boats",
    title: "Boats & Streams",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Upstream (u−v) & downstream (u+v) relations",
      "Still-water speed & stream speed from sum/difference",
      "Round-trip time & ratio problems"
    ],
    beyondSyllabusNote: "PYQ trend: Always add both lengths for trains crossing platforms or other trains.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)"
  },
  {
    id: "tri_q_mix",
    title: "Mixture & Alligation",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 4,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Rule of alligation cross-diagram",
      "Repeated draw-off & replacement formula",
      "Milk-water mixing & selling-price mixture traps"
    ],
    beyondSyllabusNote: "PYQ trend: Draw-off/replacement appears in both JA and JKP SI Sec C.",
    sourceLabel: "Maths Hero 2026 · Official Syllabus (All 3)",
    recommendedMins: 40
  },
  {
    id: "tri_q_di_charts",
    title: "Tables & Charts",
    subject: "Quant & Maths",
    moduleLabel: "Data Interpretation",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 6,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Table, bar, line & pie-chart fast reads",
      "Bar+line combo & missing-table DI",
      "Percentage-change & degree-to-% traps"
    ],
    beyondSyllabusNote: "PYQ trend: Core Banking Prelims scoring block; practice ratio estimation over exact division.",
    sourceLabel: "Maths Hero 2026 · J&K Bank & IBPS Prelims",
    recommendedMins: 50
  },
  {
    id: "tri_q_di_caselet",
    title: "Caselets",
    subject: "Quant & Maths",
    moduleLabel: "Data Interpretation",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Paragraph-to-table / Venn diagram conversion",
      "Ratio & percentage arithmetic caselets",
      "Trap: double-counting overlapping Venn categories"
    ],
    beyondSyllabusNote: "PYQ trend: Arithmetic word problems are increasingly disguised inside Caselet DI.",
    sourceLabel: "Maths Hero 2026 · J&K Bank & IBPS Prelims",
    recommendedMins: 45
  },
  {
    id: "tri_q_pnc",
    title: "Permutation & Combination",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 3,
    estHours: 1.7,
    recommendedMins: 50,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Fundamental counting principle & factorial rules",
      "nPr (arrangements) vs nCr (selections)",
      "Word arrangements, vowels together & circular basics"
    ],
    beyondSyllabusNote: "PYQ trend: Probability sits in JKP SI Sec E and is covered in Maths Hero.",
    sourceLabel: "Maths Hero 2026 · JKP SI Official Syllabus Sec E"
  },
  {
    id: "tri_q_prob",
    title: "Probability",
    subject: "Quant & Maths",
    moduleLabel: "Arithmetic",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 3,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    mathsHeroStatus: "COVERED",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Sample space, coins, dice & playing cards",
      "Balls-in-bag (with & without replacement)",
      "At-least-one complement rule (1 − P(none))"
    ],
    beyondSyllabusNote: "PYQ trend: Probability sits in JKP SI Sec E and is covered in Maths Hero.",
    sourceLabel: "Maths Hero 2026 · JKP SI Official Syllabus Sec E"
  },
  {
    id: "tri_si_adv_algebra_surds",
    title: "Algebra & Surds",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2.5,
    yieldMarks: 7,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Algebraic identities (a±b)², a³±b³ & x + 1/x patterns",
      "Elementary surds, indices & rationalisation",
      "Linear equation graphs & intersection points"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Not in Maths Hero. Required in JKP SI Section E (Mathematical Abilities).",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 50
  },
  {
    id: "tri_si_adv_geom_triangles",
    title: "Triangles & Centres",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2.5,
    yieldMarks: 4,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Triangle angle-sum & exterior-angle theorems",
      "4 centres: incentre, circumcentre, centroid & orthocentre",
      "Congruence & similarity area/side ratio rules"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Prioritise angle and centre formulas over lengthy proofs.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 50
  },
  {
    id: "tri_si_adv_geom_circles",
    title: "Circles & Tangents",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2,
    yieldMarks: 4,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Chords, perpendicular bisectors & angles at centre/circumference",
      "Cyclic quadrilaterals & alternate segment theorem",
      "Direct & transverse common tangents between circles"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Memorise common-tangent length formulas directly for fast OMR marks.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 45
  },
  {
    id: "tri_si_adv_mensuration_2d",
    title: "Mensuration 2D",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 1.7,
    recommendedMins: 50,
    yieldMarks: 2,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Triangles (Heron, equilateral, right) & quadrilaterals",
      "Regular polygons, circles, sectors & segments",
      "Pathways, inscribed & circumscribed figure traps"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Drill 3D volume/TSA formula sheet directly (high ROI in SI Sec E).",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)"
  },
  {
    id: "tri_si_adv_mensuration_3d",
    title: "Mensuration 3D",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2,
    recommendedMins: 60,
    yieldMarks: 2,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Cube, cuboid, right prism & rectangular parallelepiped",
      "Cylinder, right circular cone, sphere & hemisphere",
      "Regular right pyramid, frustum & melting/recasting"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Drill 3D volume/TSA formula sheet directly (high ROI in SI Sec E).",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)"
  },
  {
    id: "tri_si_adv_trig_heights",
    title: "Trigonometry & Heights",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2.5,
    yieldMarks: 4,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Trig ratios, standard angles (0°–90°) & identities",
      "Complementary angles (sin↔cos, tan↔cot)",
      "Simple heights & distances (30°/45°/60° ratios)"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Use 30°/45°/60° side-ratio shortcuts instead of full trig expansion.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 45
  },
  {
    id: "tri_si_adv_stats_sd",
    title: "Statistics & Std. Deviation",
    subject: "Quant & Maths",
    moduleLabel: "Advance Maths (JKP SI)",
    exams: [
      "jkpsi"
    ],
    tier: 3,
    estHours: 2,
    yieldMarks: 3,
    mathsHeroStatus: "BEYOND_MH",
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Histogram, frequency polygon, bar & pie representation",
      "Mean, Median, Mode & Mode = 3 Median − 2 Mean",
      "Range, variance & standard deviation (variance = SD²)"
    ],
    beyondSyllabusNote: "Extra for JKP SI: Lock empirical Mode-Median-Mean & SD formulas first.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 40
  },
  {
    id: "tri_r_puz_floor",
    title: "Floor & Flat Puzzles",
    subject: "Reasoning",
    moduleLabel: "Puzzles & Seating",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 8,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Single-variable floor puzzles (7–10 floors)",
      "Floor + Flat (2-column) puzzles with variable constraints",
      "Vacant-floor & gap-count clue traps"
    ],
    beyondSyllabusNote: "PYQ trend: Core Banking Associate 5-mark set; draw a fixed vertical grid immediately.",
    sourceLabel: "IBPS Clerk Prelims / J&K Bank BA PYQ analysis",
    recommendedMins: 50
  },
  {
    id: "tri_r_puz_box",
    title: "Box & Scheduling Puzzles",
    subject: "Reasoning",
    moduleLabel: "Puzzles & Seating",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 6,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Box stacking puzzles (no fixed positions)",
      "Day / Month / Date / Year scheduling puzzles",
      "Designation & age-order puzzles"
    ],
    beyondSyllabusNote: "PYQ trend: Month/Date 2-variable sets appear in nearly every Banking Prelims shift.",
    sourceLabel: "IBPS Clerk Prelims / J&K Bank BA PYQ analysis",
    recommendedMins: 50
  },
  {
    id: "tri_r_seat_linear",
    title: "Linear & Parallel Seating",
    subject: "Reasoning",
    moduleLabel: "Puzzles & Seating",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Single-row linear (North / South / mixed facing)",
      "Parallel two-row facing each other",
      "Uncertain number of persons row puzzles"
    ],
    beyondSyllabusNote: "PYQ trend: Uncertain-count linear rows are high-frequency in J&K Bank BA Prelims.",
    sourceLabel: "IBPS Clerk Prelims / J&K Bank BA PYQ analysis",
    recommendedMins: 45
  },
  {
    id: "tri_r_seat_circ",
    title: "Circular & Square Seating",
    subject: "Reasoning",
    moduleLabel: "Puzzles & Seating",
    exams: [
      "jkbank_ba",
      "jkpsi"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Circular seating (all inside / outside / mixed)",
      "Square & rectangular table (corner vs middle facing)",
      "Blood-relation + seating hybrid basics"
    ],
    beyondSyllabusNote: "PYQ trend: Always use two parallel diagrams for the first split instead of erasing.",
    sourceLabel: "IBPS Clerk Prelims / J&K Bank BA PYQ analysis",
    recommendedMins: 45
  },
  {
    id: "tri_r_syllogism",
    title: "Syllogism",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Standard Venn rules (All, Some, No, Some Not)",
      "Only / Only a few & Either-Or complementary pairs",
      "Possibility & reverse syllogism cases"
    ],
    beyondSyllabusNote: "PYQ trend: \"Only a few\" appears in nearly every Banking Prelims shift.",
    sourceLabel: "Official Syllabi (All 3) · 2026 Banking PYQs",
    recommendedMins: 45
  },
  {
    id: "tri_r_ineq",
    title: "Inequalities",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Direct comparison chain (>, <, ≥, ≤, =)",
      "Either-Or rules & open/closed gate shortcut",
      "Coded symbol inequalities"
    ],
    beyondSyllabusNote: "PYQ trend: Fastest 5 marks in Banking Prelims (solve in under 90s total).",
    sourceLabel: "Official Syllabi (All 3) · 2026 Banking PYQs",
    recommendedMins: 35
  },
  {
    id: "tri_r_coding",
    title: "Coding-Decoding",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Letter shift, opposite pairs (A↔Z) & wrap-around codes",
      "Substitutional (Chinese) sentence coding",
      "Vowel/consonant & reverse-position codes"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 used BALLOON→N1515LL1B style hybrid letter+position codes.",
    sourceLabel: "J&K Bank BA · JKSSB JA 2026 PYQ analysis",
    recommendedMins: 35
  },
  {
    id: "tri_r_blood",
    title: "Blood Relations",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 3,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Family-tree notation (generation levels & gender)",
      "Pointing-to-photo & puzzle-paragraph blood relations",
      "Coded blood-relation symbols"
    ],
    beyondSyllabusNote: "PYQ trend: Never assume gender from a person name alone unless stated.",
    sourceLabel: "Official Syllabi (All 3)",
    recommendedMins: 35
  },
  {
    id: "tri_r_direction",
    title: "Direction & Distance",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 3,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Shortest distance (Pythagoras triples 3-4-5, 5-12-13)",
      "Angular turns (135° CW − 90° ACW net angle)",
      "Morning/evening shadow & coded direction basics"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 tested combined angular turns; reliable quick marks across all 3 exams.",
    sourceLabel: "Official Syllabi (All 3) · JA 2026 PYQ",
    recommendedMins: 35
  },
  {
    id: "tri_r_alpha_series",
    title: "Alphanumeric & Number Series",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 5,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Alphanumeric + symbol positional counts (L+R, L−L)",
      "Word-based & 3-digit number group operations",
      "Letter pair & missing letter series"
    ],
    beyondSyllabusNote: "PYQ trend: 43/45 Banking Associate papers feature alphanumeric series for 5 easy marks.",
    sourceLabel: "J&K Bank BA · JKSSB JA 2026 PYQ analysis",
    recommendedMins: 35
  },
  {
    id: "tri_r_order_ranking",
    title: "Order & Ranking",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Total = Left + Right − 1 & position swap",
      "Maximum vs minimum overlap cases",
      "Height/weight/marks comparison chains"
    ],
    beyondSyllabusNote: "PYQ trend: Banking Prelims frequently asks a 3-question comparison order mini-set.",
    sourceLabel: "Official Syllabi (All 3)"
  },
  {
    id: "tri_r_venn",
    title: "Venn Diagrams",
    subject: "Reasoning",
    moduleLabel: "Analytical & Logical",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "3-circle logical category relations",
      "Set-based number count interpretation",
      "Inclusive vs mutually exclusive traps"
    ],
    beyondSyllabusNote: "PYQ trend: Banking Prelims frequently asks a 3-question comparison order mini-set.",
    sourceLabel: "Official Syllabi (All 3)"
  },
  {
    id: "tri_r_nonverbal",
    title: "Paper Folding & Embedded",
    subject: "Reasoning",
    moduleLabel: "Verbal & Non-Verbal",
    exams: [
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "ANALYTICAL",
    subtopics: [
      "Paper folding, unfolding & punched-hole patterns",
      "Embedded figures & figure completion",
      "Mirror/water images, analogy & classification"
    ],
    beyondSyllabusNote: "JKP SI focus: Official syllabus explicitly lists punched hole, folding, and embedded figures.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 40
  },
  {
    id: "tri_r_critical_ei",
    title: "Critical Thinking",
    subject: "Reasoning",
    moduleLabel: "Verbal & Non-Verbal",
    exams: [
      "jkpsi"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 6,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Decision making, social intelligence & ethical policing scenarios",
      "Active listening, proxemics & communication barriers",
      "Conflict resolution & empathy judgement"
    ],
    beyondSyllabusNote: "JKP SI focus: Interpersonal skills sit inside Emotional & Social Intelligence in 2024 SI.",
    sourceLabel: "jkssb.nic.in · SI Home Dept Syllabus (26.12.2024)",
    recommendedMins: 40
  },
  {
    id: "tri_r_stmt_conc",
    title: "Statements & Conclusions",
    subject: "Reasoning",
    moduleLabel: "Verbal & Non-Verbal",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Statement–Assumption vs Statement–Conclusion",
      "Cause & effect & course of action",
      "Trap: avoiding outside real-world assumptions"
    ],
    beyondSyllabusNote: "JA/SI focus: Stick strictly to what the statement logically entails — ignore personal opinion.",
    sourceLabel: "Official Syllabi (JA & JKP SI)",
    recommendedMins: 35
  },
  {
    id: "tri_c_arch",
    title: "Architecture & CPU",
    subject: "Computers",
    moduleLabel: "Hardware & Basics",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "von Neumann architecture, ALU, CU & pipelining hazards",
      "Program Counter (next) vs Instruction Register (current)",
      "Immediate/direct addressing & CPU bus types"
    ],
    beyondSyllabusNote: "PYQ trend: Grad-CS register & hazard questions appeared in Apr 2026 JKSSB JA.",
    sourceLabel: "JKSSB JA 2026 & JKP SI Official Syllabus",
    recommendedMins: 40
  },
  {
    id: "tri_c_mem_hierarchy",
    title: "Memory Hierarchy",
    subject: "Computers",
    moduleLabel: "Hardware & Basics",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Registers, Cache, RAM, ROM & Secondary storage",
      "Volatility order, speed-cost trade-off & hit ratio",
      "Virtual memory, paging & DMA Controller basics"
    ],
    beyondSyllabusNote: "PYQ trend: Memorise volatility order, speed-cost trade-off, and 2s complement overflow.",
    sourceLabel: "JKSSB JA 2026 & JKP SI Official Syllabus"
  },
  {
    id: "tri_c_numsys",
    title: "Number Systems & Binary",
    subject: "Computers",
    moduleLabel: "Hardware & Basics",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Binary, Octal, Decimal & Hexadecimal conversion",
      "2s complement & signed/unsigned arithmetic",
      "4-bit BCD, ASCII & Unicode basics"
    ],
    beyondSyllabusNote: "PYQ trend: Memorise volatility order, speed-cost trade-off, and 2s complement overflow.",
    sourceLabel: "JKSSB JA 2026 & JKP SI Official Syllabus"
  },
  {
    id: "tri_c_io_devices",
    title: "Input & Output Devices",
    subject: "Computers",
    moduleLabel: "Hardware & Basics",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Input: keyboard, mouse, OCR, OMR, MICR, biometric",
      "Output: impact vs non-impact printers, monitors, plotters",
      "Touchscreen, haptic I/O & accessibility devices"
    ],
    beyondSyllabusNote: "PYQ trend: Distinguish device drivers (software) from hardware controllers.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus"
  },
  {
    id: "tri_c_hw_ports",
    title: "Hardware & Ports",
    subject: "Computers",
    moduleLabel: "Hardware & Basics",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Motherboard, chipset, BIOS/UEFI & expansion slots",
      "Ports: USB, HDMI, VGA, RJ-45, SATA & Thunderbolt",
      "Backup media & device drivers (software vs hardware)"
    ],
    beyondSyllabusNote: "PYQ trend: Distinguish device drivers (software) from hardware controllers.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus"
  },
  {
    id: "tri_c_os",
    title: "Operating Systems",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "OS types (batch, multiprogramming, real-time, open-source)",
      "Deadlock 4 conditions & recovery (resource preemption)",
      "Priority inversion & Priority Inheritance Protocol"
    ],
    beyondSyllabusNote: "PYQ trend: 2026 JKSSB jumped into Priority Inheritance & preemption traps.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis",
    recommendedMins: 40
  },
  {
    id: "tri_c_word",
    title: "MS Word",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 3,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Section Break vs Page Break headers & footers",
      "Track Changes, Mail Merge fields & Content Controls",
      "Essential shortcuts (Ctrl+K, Ctrl+Shift+E, F7, F12)"
    ],
    beyondSyllabusNote: "PYQ trend: Section Break vs Page Break behavior tested verbatim in JA 2026.",
    sourceLabel: "JKSSB JA 2023/2024/2026 PYQs",
    recommendedMins: 35
  },
  {
    id: "tri_c_excel_formulas",
    title: "Excel Formulas & Functions",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Nested IF on blank/text, COUNTIFS(\">=80\") & SUMPRODUCT",
      "VLOOKUP/XLOOKUP, LEFT/MID/RIGHT & cell refs ($A$1)",
      "Formula errors (#N/A, #VALUE!, #REF!, #DIV/0!, #NAME?)"
    ],
    beyondSyllabusNote: "PYQ trend: Highest-yield single Computers chapter across JA & SI papers.",
    sourceLabel: "JKSSB JA 2023/2024/2026 PYQs",
    recommendedMins: 45
  },
  {
    id: "tri_c_excel_tools",
    title: "Excel Shortcuts & Tools",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 3,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "PivotTable, Freeze Panes, Conditional Formatting & Validation",
      "Charts, Sort/Filter, Macros & VBA basics",
      "Workbook shortcuts & row/column limits (.xlsx)"
    ],
    beyondSyllabusNote: "PYQ trend: Know the exact difference between Freeze Panes, Split, and Filter.",
    sourceLabel: "JKSSB JA 2023/2024/2026 PYQs",
    recommendedMins: 35
  },
  {
    id: "tri_c_ppt",
    title: "MS PowerPoint",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Slide Master, Handout Master & slide layouts",
      "Shortcuts: F5 vs Shift+F5, Ctrl+M vs Ctrl+N",
      "Transitions, animations & SmartArt rules"
    ],
    beyondSyllabusNote: "PYQ trend: Trap — a PowerPoint table cannot convert directly into SmartArt.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_c_access_dbms",
    title: "MS Access & DBMS",
    subject: "Computers",
    moduleLabel: "Software & MS Office",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Access (.accdb): Tables, Queries, Forms & Reports",
      "Primary Key, Foreign Key & relational schema basics",
      "Basic SQL SELECT, WHERE & normalization concepts"
    ],
    beyondSyllabusNote: "PYQ trend: Trap — a PowerPoint table cannot convert directly into SmartArt.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_c_net_proto",
    title: "Internet, Email & Protocols",
    subject: "Computers",
    moduleLabel: "Internet & Security",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "POP3 vs IMAP vs SMTP, CC vs BCC & MIME attachments",
      "HTTP/HTTPS, HTTP/3 (QUIC over UDP), DNS & DHCP",
      "IPv4 vs IPv6 (128-bit, 40B fixed header, no NAT)"
    ],
    beyondSyllabusNote: "PYQ trend: 2026 tested HTTP/3 QUIC over UDP and IPv6 header size explicitly.",
    sourceLabel: "JKSSB JA 2026 · JKP SI Official Syllabus",
    recommendedMins: 40
  },
  {
    id: "tri_c_net_devices",
    title: "Networking & Topologies",
    subject: "Computers",
    moduleLabel: "Internet & Security",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.3,
    recommendedMins: 40,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Hub, Switch, Router, Gateway, Bridge & Repeater",
      "LAN, MAN, WAN & star/ring/bus/mesh topologies",
      "BGP (inter-AS), OSPF & ICMP diagnostics"
    ],
    beyondSyllabusNote: "PYQ trend: 2026 asked BGP vs OSPF and Cloud IaaS responsibility split.",
    sourceLabel: "JKSSB JA 2026 · JKP SI Official Syllabus"
  },
  {
    id: "tri_c_cloud",
    title: "Cloud Computing",
    subject: "Computers",
    moduleLabel: "Internet & Security",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 0.8,
    recommendedMins: 25,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "IaaS, PaaS & SaaS models and examples",
      "Public, private & hybrid cloud deployment",
      "Shared-responsibility model basics"
    ],
    beyondSyllabusNote: "PYQ trend: 2026 asked BGP vs OSPF and Cloud IaaS responsibility split.",
    sourceLabel: "JKSSB JA 2026 · JKP SI Official Syllabus"
  },
  {
    id: "tri_c_cyber",
    title: "Cyber Security & Malware",
    subject: "Computers",
    moduleLabel: "Internet & Security",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Virus, Worm, Trojan, Ransomware, Spyware & Rootkit",
      "Phishing, DoS/DDoS, Spoofing & SQL injection basics",
      "Firewall, VPN, Encryption vs Digital Signatures"
    ],
    beyondSyllabusNote: "PYQ trend: Distinguish Digital Signature (authenticity/integrity) from Encryption (confidentiality).",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus",
    recommendedMins: 35
  },
  {
    id: "tri_e_rc",
    title: "Reading Comprehension",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 8,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Story vs editorial/report passages (3+ paragraphs in JKP SI)",
      "Inference vs stated-fact traps & tone/title selection",
      "Passage-based vocab-in-context questions"
    ],
    beyondSyllabusNote: "PYQ trend: Largest single English scoring block in J&K Bank BA & JKP SI.",
    sourceLabel: "Official Syllabi (All 3)",
    recommendedMins: 50
  },
  {
    id: "tri_e_cloze",
    title: "Cloze Test",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Reading whole paragraph once before filling blanks",
      "Collocation, tone polarity & connector elimination",
      "Single vs double filler cloze traps"
    ],
    beyondSyllabusNote: "PYQ trend: Eliminate by part-of-speech first, then contextual tone.",
    sourceLabel: "Official Syllabi (All 3)",
    recommendedMins: 40
  },
  {
    id: "tri_e_error_core",
    title: "Error Spotting",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Parts of speech confusion (adverb vs adjective)",
      "Parallelism, misplaced modifiers & redundancy",
      "Sentence improvement & proofreading checklists"
    ],
    beyondSyllabusNote: "PYQ trend: Core error spotting appears in every single BA, JA, and SI shift.",
    sourceLabel: "Official Syllabi (All 3)",
    recommendedMins: 40
  },
  {
    id: "tri_e_tenses",
    title: "Tenses",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Present, past & future aspect time-markers (since/for)",
      "Past perfect pairing & sequence of tenses",
      "Conditionals (Type 0, 1, 2, 3 & inversion)"
    ],
    beyondSyllabusNote: "PYQ trend: Past deduction modals tested specifically in JKSSB JA.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_modals",
    title: "Modals",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Can/could, may/might, shall/should, must/ought to",
      "Past deduction modals (must have + V3, could have + V3)",
      "Semi-modals (need, dare, used to)"
    ],
    beyondSyllabusNote: "PYQ trend: Past deduction modals tested specifically in JKSSB JA.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_sva",
    title: "Subject-Verb Agreement",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.3,
    recommendedMins: 40,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Each/every/neither/either + singular verb",
      "Along with / as well as vs Neither...nor proximity rule",
      "Collective nouns, amounts & fraction subjects"
    ],
    beyondSyllabusNote: "PYQ trend: Singular pronoun agreement after \"each/every\" is a repeat error-spotting trap.",
    sourceLabel: "IBPS Prelims PYQs · Official Syllabi"
  },
  {
    id: "tri_e_pronouns",
    title: "Pronouns",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Personal, reflexive, emphatic & demonstrative pronouns",
      "Relative pronouns (who/whom/whose/which/that)",
      "2-3-1 ordering rule & strict antecedent agreement"
    ],
    beyondSyllabusNote: "PYQ trend: Singular pronoun agreement after \"each/every\" is a repeat error-spotting trap.",
    sourceLabel: "IBPS Prelims PYQs · Official Syllabi"
  },
  {
    id: "tri_e_voice",
    title: "Active & Passive Voice",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Tense preservation matrix (never shift tense in voice)",
      "Imperative, interrogative (who→by whom) & modal passives",
      "Fixed prepositions replacing \"by\" (known to, surprised at)"
    ],
    beyondSyllabusNote: "PYQ trend: Near-100% accuracy marks in JA and JKP SI — master elimination by verb form.",
    sourceLabel: "Official Syllabi (JA & JKP SI)",
    recommendedMins: 35
  },
  {
    id: "tri_e_narration",
    title: "Direct & Indirect Speech",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Backshift of tenses, time/place adverbs & pronoun rules",
      "Universal truths (no backshift) & interrogative framing",
      "Imperative, exclamatory & optative sentences"
    ],
    beyondSyllabusNote: "PYQ trend: Spot wrong time-word shifts (yesterday → the previous day) first.",
    sourceLabel: "Official Syllabi (JA & JKP SI)",
    recommendedMins: 35
  },
  {
    id: "tri_e_prepositions",
    title: "Prepositions",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.3,
    recommendedMins: 40,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Time/place prepositions (in/on/at, between/among)",
      "Fixed prepositions (proficient in, abstain from, comply with)",
      "Beside vs besides, over vs above, since vs for"
    ],
    beyondSyllabusNote: "PYQ trend: Official JA syllabus lists Articles & Prepositions separately.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_articles",
    title: "Articles",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 0.8,
    recommendedMins: 25,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Definite (the) vs indefinite (a/an by sound)",
      "Zero article rules (meals, languages, proper nouns)",
      "Superlatives, ordinals & geographic exceptions"
    ],
    beyondSyllabusNote: "PYQ trend: Official JA syllabus lists Articles & Prepositions separately.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_clauses",
    title: "Clauses",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Independent vs dependent clauses",
      "Noun, adjective & adverb clauses",
      "Restrictive (that) vs non-restrictive (, which)"
    ],
    beyondSyllabusNote: "PYQ trend: Explicitly broken out inside JKSSB JA English syllabus.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_punctuation",
    title: "Punctuation",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 0.8,
    recommendedMins: 25,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Comma splice, semicolon, colon & dash",
      "Apostrophe possession vs contraction traps",
      "Quotation marks, hyphen & question-mark placement"
    ],
    beyondSyllabusNote: "PYQ trend: Explicitly broken out inside JKSSB JA English syllabus.",
    sourceLabel: "jkssb.nic.in · JA Syllabus (23.12.2025)"
  },
  {
    id: "tri_e_parajumble",
    title: "Para Jumbles",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 5,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Opening sentence (noun intro) & mandatory pairs",
      "Pronoun, article (a→the) & chronological linkers",
      "PQRS & 5-sentence Banking Prelims rearrangement"
    ],
    beyondSyllabusNote: "PYQ trend: Lock one mandatory pair first to eliminate 3 of 4 options immediately.",
    sourceLabel: "Official Syllabi (All 3)",
    recommendedMins: 40
  },
  {
    id: "tri_e_wordswap",
    title: "Word Swap & Spelling",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkbank_ba"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 5,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Highlighted word-swap position matching by part of speech",
      "Misspelt vs contextually misused bold words",
      "Quick collocation check under 20s per question"
    ],
    beyondSyllabusNote: "Banking Associate focus: Hit 57/70 PO & 37/44 BA papers for 4–5 quick marks.",
    sourceLabel: "IBPS Clerk Prelims / J&K Bank BA PYQs",
    recommendedMins: 30
  },
  {
    id: "tri_e_synonyms",
    title: "Synonyms",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Formal/academic register synonyms",
      "Root words, prefixes & suffixes",
      "Contextual synonym elimination"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 moved decisively toward formal academic register synonyms/antonyms.",
    sourceLabel: "JKSSB JA 2026 · JKP SI Official Syllabus"
  },
  {
    id: "tri_e_antonyms",
    title: "Antonyms",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkbank_ba",
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Polarity check (positive vs negative tone)",
      "High-frequency exam antonym pairs",
      "Prefix-based negation traps"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 moved decisively toward formal academic register synonyms/antonyms.",
    sourceLabel: "JKSSB JA 2026 · JKP SI Official Syllabus"
  },
  {
    id: "tri_e_idioms",
    title: "Idioms & Phrases",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "High-frequency competitive exam idioms",
      "Figurative meaning vs literal-word traps",
      "Core phrasal verbs (get, put, turn, break, bring)"
    ],
    beyondSyllabusNote: "PYQ trend: Focus on context-based usage rather than rote dictionary lists.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus"
  },
  {
    id: "tri_e_ows",
    title: "One-Word Substitution",
    subject: "English",
    moduleLabel: "Daily Skills",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Governance, society & law terms",
      "Phobias, manias & fields of study (-logy/-cracy)",
      "Personality & literary substitutions"
    ],
    beyondSyllabusNote: "PYQ trend: Focus on context-based usage rather than rote dictionary lists.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus"
  },
  {
    id: "tri_e_homonyms",
    title: "Homonyms & Confusables",
    subject: "English",
    moduleLabel: "Grammar",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Cite/site/sight, compliment/complement, stationery/stationary",
      "Affect/effect, principal/principle, elicit/illicit",
      "Contextual blank fill eliminating homophone pairs"
    ],
    beyondSyllabusNote: "PYQ trend: Quick guaranteed accuracy once high-frequency pairs are drilled.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus",
    recommendedMins: 25
  },
  {
    id: "tri_g_jk_hist",
    title: "Ancient & Medieval History",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Rajatarangini order: Gonanda → Karkota → Utpala → Lohara",
      "Lalitaditya, Avantivarman, Zain-ul-Abidin & Dogra rule",
      "Treaty of Amritsar (1846) & Bahu Fort (Bahu Lochan)"
    ],
    beyondSyllabusNote: "PYQ trend: Exact chronological order of dynasties tested repeatedly in JA & SI.",
    sourceLabel: "JKSSB JA 2026 · JKP SI OMR PYQs",
    recommendedMins: 45
  },
  {
    id: "tri_g_jk_culture",
    title: "Culture & Heritage",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.5,
    yieldMarks: 3,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Folk arts & dances (Bhand Pather, Rouf, Kud, Dumhal)",
      "Crafts (Kashida, Sozni, Kani, Papier-Mâché, Basohli Painting)",
      "Mughal Gardens (Nishat, Shalimar, Achabal, Chashma Shahi)"
    ],
    beyondSyllabusNote: "PYQ trend: Pair-matching builder/location questions hit both JA and SI.",
    sourceLabel: "JKSSB JA / JKP SI Official Syllabus",
    recommendedMins: 35
  },
  {
    id: "tri_g_jk_rivers",
    title: "Rivers & Hydropower",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Indus, Jhelum, Chenab, Ravi & Tawi origin points",
      "Exact left/right-bank tributaries (Ujh = Ravi, Poonch = Jhelum)",
      "HEPs: Baglihar, Salal, Dul Hasti, Ratle, Pakal Dul & Kishanganga"
    ],
    beyondSyllabusNote: "PYQ trend: 2026 JA & SI tested exact tributary banks (Tawi & Neeru = Chenab).",
    sourceLabel: "JKSSB JA 2026 · JKP SI 29 Nov 2026 OMR",
    recommendedMins: 40
  },
  {
    id: "tri_g_jk_lakes_passes",
    title: "Lakes & Mountain Passes",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Wular, Dal, Manasbal (deepest), Mansar & Surinsar",
      "Banihal, Zoji La, Pir Panjal, Sinthan Top & Khardung La",
      "Glaciers & valleys of Jammu & Kashmir"
    ],
    beyondSyllabusNote: "PYQ trend: Classic trap — Dal Lake is NOT one of J&K’s 5 Ramsar wetlands.",
    sourceLabel: "JKSSB JA 2026 · JKP SI 29 Nov 2026 OMR"
  },
  {
    id: "tri_g_jk_wildlife",
    title: "Wildlife & National Parks",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Dachigam NP (Hangul), Kishtwar NP & Kazinag NP",
      "Wildlife census highlights (Markhor) & sanctuaries",
      "5 Ramsar wetlands of J&K (trap: Dal Lake is NOT one)"
    ],
    beyondSyllabusNote: "PYQ trend: Classic trap — Dal Lake is NOT one of J&K’s 5 Ramsar wetlands.",
    sourceLabel: "JKSSB JA 2026 · JKP SI 29 Nov 2026 OMR"
  },
  {
    id: "tri_g_jk_reorg",
    title: "Reorganisation Act 2019",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2.5,
    yieldMarks: 7,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Act 34 of 2019 · \"5-6-9-31\" dates (9 Aug Assent, 31 Oct Appointed)",
      "Art 239A (J&K UT) vs Art 239 (Ladakh w/o legislature)",
      "Sec 14 (90 seats: Jammu 43, Kashmir 47; 24 PoK vacant)",
      "Sec 32 (Police/Public Order), Sec 53 (≤10% CoM), Sec 57(1) (LC abolished)"
    ],
    beyondSyllabusNote: "PYQ trend: Multi-statement questions test exact section numbers & seat counts.",
    sourceLabel: "India Code · JKSSB JA & JKP SI PYQs",
    recommendedMins: 45
  },
  {
    id: "tri_g_jk_census",
    title: "Census 2011",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.2,
    recommendedMins: 35,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Population (1,25,48,926), density & growth rate",
      "Literacy (67.16%) & sex ratio (883) rankings",
      "Top & bottom districts by population and literacy"
    ],
    beyondSyllabusNote: "PYQ trend: Pair-matching GI tags to districts appears repeatedly in JKSSB.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_g_jk_economy_gi",
    title: "Economy, Crops & GI Tags",
    subject: "GA & J&K UT",
    moduleLabel: "Jammu & Kashmir",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 1.3,
    recommendedMins: 40,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "GI tags: Saffron, Mushkbudji, Basohli Painting, Sulai Honey, Kaladi, Rajmash",
      "Horticulture, sericulture, handicrafts & tourism",
      "Key J&K UT economic schemes & corridors"
    ],
    beyondSyllabusNote: "PYQ trend: Pair-matching GI tags to districts appears repeatedly in JKSSB.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_g_ind_geo",
    title: "Indian Geography & Climate",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Koppen climate codes (Af/Am/Aw/BWh) & Indian monsoon",
      "Major river basins, soils & National Waterways (NW-111 Goa)",
      "Ramsar \"how many pairs\" & UNESCO Tentative vs Inscribed"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 shifted toward UPSC-style \"how many pairs\" & Koppen factual traps.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis",
    recommendedMins: 45
  },
  {
    id: "tri_g_freedom",
    title: "Indian History & Freedom",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "1857 revolt, socio-religious reforms & early Congress",
      "Tribal uprisings (Tilka Majhi, Sidhu-Kanhu, Birsa Munda)",
      "1919–1947 chronology (1929–32, Quit India, Cabinet Mission)"
    ],
    beyondSyllabusNote: "PYQ trend: Exact year ordering & tribal movement leaders tested in JA 2026.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis",
    recommendedMins: 45
  },
  {
    id: "tri_g_polity",
    title: "Constitution & Polity",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 1,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Preamble, Fundamental Rights, DPSPs & Duties",
      "Parliament, President, Governor & Supreme Court writs",
      "73rd/74th Amendments & J&K Panchayati Raj Act"
    ],
    beyondSyllabusNote: "PYQ trend: High overlap between Articles 12–51 and J&K UT local governance.",
    sourceLabel: "Official Syllabi (JA & JKP SI)",
    recommendedMins: 45
  },
  {
    id: "tri_g_ind_economy",
    title: "Economy & Union Budget",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "GDP, GNP, inflation (CPI vs WPI) & fiscal deficit",
      "RBI monetary policy tools (repo, CRR, SLR)",
      "Union Budget highlights & demographic terms"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 tested AgriStack and demographic terminology directly.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_g_schemes",
    title: "Government Schemes",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1.3,
    recommendedMins: 40,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Digital Agriculture Mission (AgriStack) & PM-KISAN",
      "Health, housing, rural & financial inclusion schemes",
      "Education, skill & women-welfare flagship schemes"
    ],
    beyondSyllabusNote: "PYQ trend: JA 2026 tested AgriStack and demographic terminology directly.",
    sourceLabel: "JKSSB JA 2026 PYQ analysis"
  },
  {
    id: "tri_g_sci_bio",
    title: "Biology & Human Diseases",
    subject: "GA & J&K UT",
    moduleLabel: "Everyday Science",
    exams: [
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 4,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Diseases & agents (Kala-Azar, Rabies, Mumps → salivary glands)",
      "Vitamins, chemical names & deficiency traps (Rickets vs Osteomalacia)",
      "Human systems, blood groups & cell organelles (NCERT 8–10)"
    ],
    beyondSyllabusNote: "JKP SI focus: Multi-statement & pair-matching from NCERT Class 8–10 Biology.",
    sourceLabel: "jkssb.nic.in · JKP SI Official Syllabus",
    recommendedMins: 45
  },
  {
    id: "tri_g_sci_physics",
    title: "Physics",
    subject: "GA & J&K UT",
    moduleLabel: "Everyday Science",
    exams: [
      "jkpsi"
    ],
    tier: 2,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "SI units, motion, force & work/energy basics",
      "Optics (mirrors, lenses, eye defects) & sound",
      "Electricity, magnetism & boiling point at altitude"
    ],
    beyondSyllabusNote: "JKP SI focus: Focus on everyday applications and exact chemical names.",
    sourceLabel: "jkssb.nic.in · JKP SI Official Syllabus"
  },
  {
    id: "tri_g_sci_chemistry",
    title: "Chemistry",
    subject: "GA & J&K UT",
    moduleLabel: "Everyday Science",
    exams: [
      "jkpsi"
    ],
    tier: 2,
    estHours: 1.5,
    recommendedMins: 45,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Common formulas: CuSO4, POP, baking soda, AgI",
      "Acids, bases, pH scale & neutralization",
      "Metals, alloys, corrosion & tin vs zinc coating"
    ],
    beyondSyllabusNote: "JKP SI focus: Focus on everyday applications and exact chemical names.",
    sourceLabel: "jkssb.nic.in · JKP SI Official Syllabus"
  },
  {
    id: "tri_g_ca_static",
    title: "Current Affairs & Static GK",
    subject: "GA & J&K UT",
    moduleLabel: "Daily Practice",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 2,
    yieldMarks: 5,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "Last 6–12 months National & International current events",
      "Sports, awards, environment & scientific missions",
      "International organisations, headquarters & important days"
    ],
    beyondSyllabusNote: "Note: J&K Bank BA has no GA section — study GA solely for JA & JKP SI.",
    sourceLabel: "Official Syllabi (JA & JKP SI)",
    recommendedMins: 40
  },
  {
    id: "tri_g_rti",
    title: "RTI Act",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "RTI Act 2005 scope, PIO & 30-day / 48-hour timelines",
      "Exemptions under Section 8 & appeal hierarchy (FAA → CIC)",
      "Extension to J&K post-2019 Reorganisation Act"
    ],
    beyondSyllabusNote: "Key static governance topic asked in JKP Constable & JKSSB exams.",
    sourceLabel: "India Code · JKSSB / JKP Constable Syllabus"
  },
  {
    id: "tri_g_indus_water",
    title: "Indus Water Treaty",
    subject: "GA & J&K UT",
    moduleLabel: "India GK",
    exams: [
      "jkssb_ja",
      "jkpsi",
      "jkp_constable"
    ],
    tier: 2,
    estHours: 1,
    recommendedMins: 30,
    yieldMarks: 2,
    cognitiveKind: "DECLARATIVE",
    subtopics: [
      "1960 Treaty (World Bank mediated): Eastern vs Western rivers",
      "Eastern (Ravi, Beas, Sutlej) vs Western (Indus, Jhelum, Chenab)",
      "Permanent Indus Commission, Kishanganga & Ratle disputes"
    ],
    beyondSyllabusNote: "High-frequency J&K geography & current affairs overlap.",
    sourceLabel: "JKSSB / JKP Constable Syllabus"
  }


];

/**
 * Maps legacy bundled tri-exam topic IDs -> their new clean atomic chapter IDs
 * so completed history carries over safely without deleting past progress or
 * breaking non-tri-exam workspaces that still reference legacy IDs (e.g. `t_comp_office`).
 */
export const LEGACY_TRI_TOPIC_MAP: Record<string, readonly string[]> = {
  t_math_simp: ['tri_q_simp'],
  t_math_series: ['tri_q_series'],
  t_math_quad: ['tri_q_quad'],
  t_math_di: ['tri_q_di_charts', 'tri_q_di_caselet'],
  t_math_numsys: ['tri_q_numsys'],
  t_math_pct_pl: ['tri_q_pct', 'tri_q_pl', 'tri_q_discount'],
  t_math_ratio_avg: ['tri_q_ratio', 'tri_q_partner', 'tri_q_avg_ages'],
  t_math_sici: ['tri_q_si', 'tri_q_ci'],
  t_math_tw_tsd: ['tri_q_tw', 'tri_q_pipes', 'tri_q_tsd', 'tri_q_trains', 'tri_q_boats'],
  t_math_mix: ['tri_q_mix'],
  t_math_pnc_prob: ['tri_q_pnc', 'tri_q_prob'],
  tri_si_adv_algebra: ['tri_si_adv_algebra_surds'],
  tri_si_adv_geometry: ['tri_si_adv_geom_triangles', 'tri_si_adv_geom_circles'],
  tri_si_adv_mensuration: ['tri_si_adv_mensuration_2d', 'tri_si_adv_mensuration_3d'],
  tri_si_adv_trig_stats: ['tri_si_adv_trig_heights', 'tri_si_adv_stats_sd'],
  t_reas_puzzles: ['tri_r_puz_floor', 'tri_r_puz_box', 'tri_r_seat_linear', 'tri_r_seat_circ'],
  t_reas_syl_ineq: ['tri_r_syllogism', 'tri_r_ineq', 'tri_r_stmt_conc'],
  t_reas_alpha_code: ['tri_r_alpha_series', 'tri_r_coding'],
  t_reas_dir_blood: ['tri_r_direction', 'tri_r_blood', 'tri_r_order_ranking', 'tri_r_venn'],
  t_reas_analogy_nv: ['tri_r_nonverbal'],
  t_reas_ei_crit: ['tri_r_critical_ei'],
  t_eng_rc_cloze: ['tri_e_rc', 'tri_e_cloze'],
  t_eng_err_swap: ['tri_e_error_core', 'tri_e_sva', 'tri_e_pronouns', 'tri_e_wordswap'],
  t_eng_vocab: ['tri_e_synonyms', 'tri_e_antonyms', 'tri_e_idioms', 'tri_e_ows', 'tri_e_homonyms'],
  t_eng_grammar: ['tri_e_tenses', 'tri_e_modals', 'tri_e_prepositions', 'tri_e_articles', 'tri_e_clauses', 'tri_e_punctuation'],
  t_eng_voice_narr: ['tri_e_voice', 'tri_e_narration', 'tri_e_parajumble'],
  t_comp_office: ['tri_c_word', 'tri_c_excel_formulas', 'tri_c_excel_tools', 'tri_c_ppt', 'tri_c_access_dbms'],
  t_comp_fund: ['tri_c_arch', 'tri_c_mem_hierarchy', 'tri_c_numsys', 'tri_c_io_devices', 'tri_c_hw_ports'],
  t_comp_net_cyber: ['tri_c_net_proto', 'tri_c_net_devices', 'tri_c_cloud', 'tri_c_cyber'],
  t_comp_os: ['tri_c_os'],
  t_jk_reorg: ['tri_g_jk_reorg', 'tri_g_polity'],
  t_jk_hist_geo: ['tri_g_jk_hist', 'tri_g_jk_culture', 'tri_g_jk_rivers', 'tri_g_jk_lakes_passes', 'tri_g_jk_wildlife', 'tri_g_jk_census', 'tri_g_jk_economy_gi'],
  t_gk_india: ['tri_g_ind_geo', 'tri_g_freedom', 'tri_g_ind_economy', 'tri_g_schemes'],
  t_gk_science: ['tri_g_sci_bio', 'tri_g_sci_physics', 'tri_g_sci_chemistry'],
  t_gk_ca_sports: ['tri_g_ca_static'],
  tri_c_mem_numsys: ['tri_c_mem_hierarchy', 'tri_c_numsys'],
  tri_c_hw_io: ['tri_c_io_devices', 'tri_c_hw_ports'],
  tri_c_ppt_access: ['tri_c_ppt', 'tri_c_access_dbms'],
  tri_c_net_cloud: ['tri_c_net_devices', 'tri_c_cloud'],
  tri_e_tenses_modals: ['tri_e_tenses', 'tri_e_modals'],
  tri_e_sva_pronouns: ['tri_e_sva', 'tri_e_pronouns'],
  tri_e_prep_art: ['tri_e_prepositions', 'tri_e_articles'],
  tri_e_punct_clauses: ['tri_e_clauses', 'tri_e_punctuation'],
  tri_e_idioms_ows: ['tri_e_idioms', 'tri_e_ows'],
  tri_e_syn_ant: ['tri_e_synonyms', 'tri_e_antonyms'],
  tri_g_jk_lakes: ['tri_g_jk_lakes_passes', 'tri_g_jk_wildlife'],
  tri_g_jk_econ_gi: ['tri_g_jk_census', 'tri_g_jk_economy_gi'],
  tri_g_economy: ['tri_g_ind_economy', 'tri_g_schemes'],
  tri_g_sci_pc: ['tri_g_sci_physics', 'tri_g_sci_chemistry'],
  tri_q_trains_boats: ['tri_q_trains', 'tri_q_boats'],
  tri_q_pnc_prob: ['tri_q_pnc', 'tri_q_prob'],
  tri_r_order_venn: ['tri_r_order_ranking', 'tri_r_venn'],
};

export const PST_PET_CHECKLIST: ReadonlyArray<{
  id: string;
  group: 'PST' | 'PET' | 'BONUS';
  label: string;
  detail: string;
}> = [
  { id: 'pst_m_ht', group: 'PST', label: 'Height (Male)', detail: '5\'-6" minimum (2" relaxation for Gorkha & Bot Tribe)' },
  { id: 'pst_m_ch', group: 'PST', label: 'Chest (Male)', detail: '32" unexpanded / 33½" expanded' },
  { id: 'pst_f_ht', group: 'PST', label: 'Height (Female)', detail: '5\'-2" minimum (2" relaxation for Gorkha & Bot Tribe)' },
  { id: 'pet_m_run', group: 'PET', label: '1600 m Run (Male)', detail: 'Qualify within 6½ minutes' },
  { id: 'pet_m_push', group: 'PET', label: '20 Push-ups (Male)', detail: 'Qualifying standard' },
  { id: 'pet_f_run', group: 'PET', label: '1000 m Run (Female)', detail: 'Qualify within 6½ minutes' },
  { id: 'pet_f_shot', group: 'PET', label: 'Shot put 4 kg (Female)', detail: '14½ ft within 3 attempts' },
  { id: 'ncc_c', group: 'BONUS', label: 'NCC "C" Certificate', detail: '+5% bonus (+10 marks in written)' },
  { id: 'ncc_b', group: 'BONUS', label: 'NCC "B" Certificate', detail: '+3% bonus (+6 marks in written)' },
  { id: 'ncc_a', group: 'BONUS', label: 'NCC "A" Certificate', detail: '+2% bonus (+4 marks in written)' },
];

const DEFAULT_HABIT_TITLES = new Set<string>([
  'reading comprehension',
  'cloze test',
  'para jumbles',
  'para jumbles & rearrangement',
  'error spotting',
  'error spotting & grammar core',
  'current affairs & static gk',
  'synonyms',
  'antonyms',
  'idioms & phrases',
  'one-word substitution',
]);

const DEFAULT_LARGE_TITLES = new Set<string>([
  'ancient & medieval history',
  'j&k history & rajatarangini',
  'constitution & polity',
  'indian polity & panchayati raj',
  'indian geography & climate',
  'economy & union budget',
  'indian economy & union budget',
  'physics',
  'everyday science — physics',
  'chemistry',
  'everyday science — chemistry',
  'biology & human diseases',
  'general science — biology & diseases',
]);

const DEFAULT_MEDIUM_TITLES = new Set<string>([
  'culture & heritage',
  'j&k culture, folk arts & mughal gardens',
  'rivers & hydropower',
  'j&k geography — rivers & hydropower',
  'government schemes',
  'centrally sponsored schemes',
  'tenses',
  'tenses & sequence of tenses',
  'excel formulas & functions',
  'ms excel — formulas & functions',
  'operating systems',
  'operating systems & deadlocks',
]);

/**
 * Smart default TopicSizeTier for any competitive or B.Sc. Nursing topic.
 * Pure TypeScript, zero RN/Expo imports.
 */
export function inferDefaultTopicSizeTier(
  title: string,
  recommendedMins = 45,
  isNursing = false,
): 'S' | 'M' | 'L' | 'HABIT' {
  const norm = title.trim().toLowerCase();
  if (!isNursing && DEFAULT_HABIT_TITLES.has(norm)) return 'HABIT';
  if (isNursing) {
    if (recommendedMins >= 180) return 'L';
    if (recommendedMins >= 90) return 'M';
    return 'S';
  }
  if (DEFAULT_LARGE_TITLES.has(norm)) return 'L';
  if (DEFAULT_MEDIUM_TITLES.has(norm)) return 'M';
  return 'S';
}
