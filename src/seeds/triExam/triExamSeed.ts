// Curated 2026 Master Syllabus Seed for Kuon (Un-Mashed Atomic Edition).
// Covers: J&K Bank Banking Associate (BA), JKSSB Junior Assistant (JA), JKSSB JKP SI (SI), JKP Constable (CONST).
// 120 atomic topics: 13 Computers, 19 English, 36 GA & J&K UT, 24 Reasoning, 28 Quant & Maths.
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

function mkTopic(
  id: string,
  subject: TriExamSubject,
  moduleLabel: string,
  title: string,
  exams: readonly TriExamId[],
  blocks: number,
  note: string,
  opts?: {
    tier?: 1 | 2 | 3;
    mathsHeroStatus?: MathsHeroTag;
    cognitiveKind?: 'ANALYTICAL' | 'DECLARATIVE';
    subtopics?: string[];
  },
): TriExamTopicSeed {
  const recommendedMins = Math.max(30, Math.min(90, blocks * 45 >= 60 ? 45 : 45));
  const estHours = Math.max(0.75, blocks * 0.75);
  const parts = note
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    id,
    title,
    subject,
    moduleLabel,
    exams,
    tier: opts?.tier ?? 1,
    estHours,
    recommendedMins,
    yieldMarks: blocks * 2,
    mathsHeroStatus: opts?.mathsHeroStatus,
    cognitiveKind:
      opts?.cognitiveKind ??
      (subject === 'Quant & Maths' || subject === 'Reasoning' ? 'ANALYTICAL' : 'DECLARATIVE'),
    subtopics: opts?.subtopics && opts.subtopics.length > 0 ? opts.subtopics : parts.length > 0 ? parts : [title],
    beyondSyllabusNote: note,
    sourceLabel: 'Kuon 2026 Master Syllabus',
  };
}

const JA_SI_CO: readonly TriExamId[] = ['jkssb_ja', 'jkpsi', 'jkp_constable'];
const ALL4: readonly TriExamId[] = ['jkbank_ba', 'jkssb_ja', 'jkpsi', 'jkp_constable'];
const JA_SI_BA: readonly TriExamId[] = ['jkbank_ba', 'jkssb_ja', 'jkpsi'];
const JA_SI: readonly TriExamId[] = ['jkssb_ja', 'jkpsi'];
const SI_CO: readonly TriExamId[] = ['jkpsi', 'jkp_constable'];
const BA_ONLY: readonly TriExamId[] = ['jkbank_ba'];
const SI_ONLY: readonly TriExamId[] = ['jkpsi'];

export const TRI_EXAM_TOPICS: readonly TriExamTopicSeed[] = [
  // ── A. Computer Proficiency (13 atomic topics) ──
  mkTopic(
    'tri_c_cpu_pipe',
    'Computers',
    'Hardware & CPU',
    'CPU Execution & Pipelining',
    JA_SI_CO,
    2,
    'IR holds current instruction vs PC holds next address; RAW/WAR/WAW hazards occur even with register-only addressing.',
  ),
  mkTopic(
    'tri_c_bin_bcd',
    'Computers',
    'Hardware & CPU',
    'Binary Arithmetic & BCD',
    JA_SI,
    2,
    "Two's complement overflow = carry-in XOR carry-out of MSB; unsigned widening uses zero extension; BCD = 4 bits/digit.",
  ),
  mkTopic(
    'tri_c_mem_os',
    'Computers',
    'Hardware & CPU',
    'Memory Hierarchy & Storage',
    JA_SI_CO,
    1,
    'Registers > Cache > RAM > Secondary; volatile vs non-volatile; backup devices; cache hit ratio; virtual memory.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_hw_ports',
    'Computers',
    'Hardware & CPU',
    'Hardware, Ports & I/O Devices',
    JA_SI_CO,
    1,
    'USB/HDMI/VGA/Ethernet ports; DMA Controller; ALU logic gates; Haptic Gloves vs Tactile Display; Device Driver is software.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_os_deadlock',
    'Computers',
    'Hardware & CPU',
    'Operating Systems & Deadlocks',
    JA_SI_CO,
    1,
    'Deadlock recovery = resource preemption (NOT priority boost); Priority Inversion & Inheritance; Compiler vs OS; Windows Explorer shortcuts.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_excel_refs',
    'Computers',
    'MS Office',
    'Excel Formulas & $ Refs',
    JA_SI_CO,
    3,
    '$ locks coordinate right after it (A$1 row, $A1 col, $A$1 both); IF, nested IF on blanks, COUNTIFS, F2 edit, Ctrl+; date.',
  ),
  mkTopic(
    'tri_c_word_access',
    'Computers',
    'MS Office',
    'MS Word — Mail Merge & Breaks',
    JA_SI_CO,
    1,
    'Section Break vs Page Break for headers/footers; Mail Merge fields; Track Changes; Content Controls; Different First Page; Ctrl+K.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_ms_access',
    'Computers',
    'MS Office',
    'MS Access & DBMS Basics',
    JA_SI,
    1,
    'Tables, records, fields; Primary Key vs Foreign Key; Forms, Queries, Reports; .accdb/.mdb extensions (JA focus).',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_ppt_panes',
    'Computers',
    'MS Office',
    'PowerPoint Shortcuts & Panes',
    JA_SI_CO,
    2,
    'F5 Slide 1 vs Shift+F5 current slide; Ctrl+M new slide; Slide Master; Notes pane; Table cannot convert directly to SmartArt.',
  ),
  mkTopic(
    'tri_c_net_l2',
    'Computers',
    'Networks & Security',
    'Networking & Layer-2 Switching',
    JA_SI_CO,
    3,
    'Layer-2 Switch forwards via MAC tables; Router via Layer-3 IP; Modem, Repeater, Gateway; Hub vs Switch collision domains.',
  ),
  mkTopic(
    'tri_c_cyber',
    'Computers',
    'Networks & Security',
    'Cyber Security & Malware',
    SI_CO,
    1,
    'Hacking, phishing, viruses, worms, Trojans, ransomware; Digital Signatures vs Encryption; 2FA & preventive measures.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_c_internet_cache',
    'Computers',
    'Networks & Security',
    'Internet, IPv6, HTTP/3 & Email',
    JA_SI_CO,
    2,
    'Browser cache vs history; IPv6 (128-bit, no NAT, 40B header); HTTP/3 uses QUIC over UDP; BGP inter-AS; ICMP diagnostics; POP3/IMAP/SMTP; CC/BCC.',
  ),
  mkTopic(
    'tri_c_cloud_iaas',
    'Computers',
    'Networks & Security',
    'Cloud Computing (IaaS/PaaS/SaaS)',
    JA_SI,
    1,
    '[2026] IaaS provider manages hardware/virtualization while customer manages OS/apps; PaaS vs SaaS shared responsibility.',
    { tier: 2 },
  ),

  // ── B. General English (19 atomic topics: 17 Core + 2 Bank Only) ──
  mkTopic(
    'tri_e_art_pro_mod',
    'English',
    'Grammar Core',
    'Articles & Determiners',
    ALL4,
    1,
    'Phonetic sound rule (an MBA, a University, an honest man); zero article before meals/languages/general plurals; few/a few/little.',
  ),
  mkTopic(
    'tri_e_pronouns',
    'English',
    'Grammar Core',
    'Pronouns & Subject-Verb Agreement',
    ALL4,
    1,
    'Each/neither/either/committee → singular pronoun & verb; Who vs Whom; Pronoun antecedent clarity.',
  ),
  mkTopic(
    'tri_e_modals',
    'English',
    'Grammar Core',
    'Modals & Past Deduction',
    ALL4,
    1,
    'must have + V3 (past deduction) vs should have + V3 (regret); ought to, used to, dare/need semi-modals.',
  ),
  mkTopic(
    'tri_e_prep_tense',
    'English',
    'Grammar Core',
    'Prepositions & Fixed Pairs',
    ALL4,
    1,
    'Fixed collocations (proficient in, impart to, comply with, abide by); at/in/on time & place; since vs for.',
  ),
  mkTopic(
    'tri_e_tenses',
    'English',
    'Grammar Core',
    'Tenses & Sequence of Tenses',
    ALL4,
    1,
    'Tense consistency across clauses; Past Perfect before Simple Past; Conditional Types 0/1/2/3; day by day present continuous.',
  ),
  mkTopic(
    'tri_e_clause_punct',
    'English',
    'Grammar Core',
    'Clauses & Conjunctions',
    JA_SI_CO,
    1,
    'Adverbial clauses include subordinator (Although...); correlative pairs (neither...nor, scarcely...when, no sooner...than).',
  ),
  mkTopic(
    'tri_e_punct',
    'English',
    'Grammar Core',
    'Punctuation Rules',
    JA_SI_CO,
    1,
    'Non-restrictive relative clause commas (, which ..., however,); comma after dialogue tags; semicolon vs colon; apostrophe traps.',
  ),
  mkTopic(
    'tri_e_voice_narr',
    'English',
    'Transformation',
    'Active & Passive Voice',
    JA_SI,
    1,
    'BE + V3 transformation across all tenses; imperatives (Let + obj + be + V3); verbs with fixed prepositions.',
  ),
  mkTopic(
    'tri_e_narration',
    'English',
    'Transformation',
    'Direct & Indirect Narration',
    JA_SI,
    1,
    'Simultaneous backshift of modals (will→would, can→could), pronouns, and time markers (tomorrow→the next day, yesterday→previous day).',
  ),
  mkTopic(
    'tri_e_err_spot',
    'English',
    'Usage Drills',
    'Error Spotting & Improvement',
    JA_SI_BA,
    3,
    'Fronted negative inversion (Not until... did...); singular Each of the... was.',
  ),
  mkTopic(
    'tri_e_syn_ant',
    'English',
    'Vocabulary',
    'Synonyms & Antonyms',
    ALL4,
    2,
    'High-yield JA/SI lexis (PELLUCID→Lucid, PERSPICACIOUS→Astute, PROFLIGATE ≠ Frugal (antonyms), ALLEVIATE→Relieve (check key vs Abate)).',
  ),
  mkTopic(
    'tri_e_homonyms',
    'English',
    'Vocabulary',
    'Homonyms & Homophones',
    JA_SI_CO,
    2,
    'bear/bare, complement/compliment, cite/site, affect/effect, principal/principle.',
  ),
  mkTopic(
    'tri_e_idioms',
    'English',
    'Vocabulary',
    'Idioms, Phrases & Analogies',
    JA_SI_CO,
    2,
    'Match both dimensions (too little, too late); Constable stimulus-to-emotion analogies.',
  ),
  mkTopic(
    'tri_e_ows_spell',
    'English',
    'Vocabulary',
    'One-Word & Mis-spelt Words',
    SI_ONLY,
    2,
    'Role contrasts (amateur vs professional) & high-frequency spelling traps.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_e_rc',
    'English',
    'Comprehension',
    'Reading Comprehension',
    JA_SI_BA,
    3,
    'SI: 3+ para (1 story + 2 editorial); JA: single-passage inference; BA: speed.',
  ),
  mkTopic(
    'tri_e_parajumble',
    'English',
    'Comprehension',
    'Para Jumbles',
    JA_SI_BA,
    2,
    'Pronoun antecedent & concessive linking (Although...).',
  ),
  mkTopic(
    'tri_e_cloze',
    'English',
    'Comprehension',
    'Cloze Passage',
    JA_SI_BA,
    2,
    'Contextual grammar blanks (phrases, pronouns, prepositions, homophones).',
  ),
  mkTopic(
    'tri_e_bank_swap',
    'English',
    'Bank Only',
    'Word Swap & Usage',
    BA_ONLY,
    2,
    '5-option IBPS Clerk word interchange; drop after J&K Bank BA.',
    { tier: 3 },
  ),
  mkTopic(
    'tri_e_bank_sprint',
    'English',
    'Bank Only',
    '20-Min IBPS Speed Sprints',
    BA_ONLY,
    2,
    '30 Qs / 20 min sectional lock; drop after J&K Bank BA.',
    { tier: 3 },
  ),

  // ── C. General Awareness & J&K UT (31 topics) ──
  mkTopic(
    'tri_g_jk_anc',
    'GA & J&K UT',
    'J&K History',
    'Ancient & Medieval J&K',
    JA_SI_CO,
    3,
    'Rajatarangini order (Gonanda→Karkota→Utpala→Lohara); 4th Buddhist Council (Kanishka); Ambaran; Raja Jamboolochan.',
  ),
  mkTopic(
    'tri_g_jk_dogra',
    'GA & J&K UT',
    'J&K History',
    'Dogra Rule & 1846 Treaties',
    JA_SI_CO,
    3,
    'Lahore (9 Mar 1846), Amritsar (16 Mar 1846, Gulab Singh 75L Nanakshahi payment), Bhairowal (16 Dec 1846; ratified 26 Dec), J&K Rifles.',
  ),
  mkTopic(
    'tri_g_jk_heritage',
    'GA & J&K UT',
    'J&K History',
    'Heritage, Crafts & Festivals',
    JA_SI_CO,
    4,
    'Crewel/Kashida/Zalakdozi, Bhand Pather, Ranbireshwar Temple (1883), Jhiri Mela.',
  ),
  mkTopic(
    'tri_g_jk_places',
    'GA & J&K UT',
    'J&K History',
    'Historical Places & Tourism',
    JA_SI_CO,
    4,
    'Bahu Fort (Raja Bahu Lochan, Bagh-e-Bahu), Hari Parbat, Mughal Gardens, Mubarak Mandi.',
  ),
  mkTopic(
    'tri_g_jk_physio',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Physiography & Mountain Ranges',
    JA_SI_CO,
    3,
    'Ladakh, Zanskar, Karakoram, Pir Panjal, Dhauladhar, Shivalik, Trikuta, Zabarwan (Dachigam), Karewas.',
  ),
  mkTopic(
    'tri_g_jk_rivers',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Rivers, Rigvedic Names & Lakes',
    JA_SI_CO,
    4,
    'Indus=Sindhu, Jhelum=Vitasta, Chenab=Asikni, Ravi=Parushini, Beas=Vipasha; Tawi/Neeru→Chenab, Ujh→Ravi, Poonch→Jhelum.',
  ),
  mkTopic(
    'tri_g_jk_fauna',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Climate, Crops & Fauna',
    JA_SI_CO,
    3,
    'Climate zones, Saffron/Karewas, Hangul, Markhor Census 2026.',
  ),
  mkTopic(
    'tri_g_jk_trans',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Transport, Power & Economy',
    JA_SI_CO,
    3,
    'Zojila Tunnel, hydropower projects, apple horticulture, tourism & services.',
  ),
  mkTopic(
    'tri_g_jk_econ26',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Economic Survey 2025–26',
    JA_SI_CO,
    2,
    'Real GSDP 5.82%, Nominal 8.89%, Unemployment 6.7%→6.1%; Tertiary = 61.02% GSVA (watch Secondary swap trap).',
  ),
  mkTopic(
    'tri_g_jk_reorg',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'J&K Reorganisation Act 2019',
    JA_SI_CO,
    4,
    'Assent 9 Aug 2019, effective 31 Oct 2019; 14 Parts, 103 Sections, 5 Schedules, First Schedule; Sec 3 Ladakh (Leh+Kargil); Art 239 LG.',
  ),
  mkTopic(
    'tri_g_jk_amend23',
    'GA & J&K UT',
    'J&K Geo & Acts',
    '2023 Assembly Amendment',
    JA_SI_CO,
    2,
    'Contestable seats 83→90 (+24 PoK = 114 total); SC 6→7; 9 ST seats reserved for first time.',
  ),
  mkTopic(
    'tri_g_jk_pr89',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'J&K Panchayati Raj Act 1989',
    JA_SI,
    2,
    'Halqa Majlis = all voters of Halqa Panchayat; Chapter V = Conduct of Business.',
  ),
  mkTopic(
    'tri_g_jk_iwt_rti',
    'GA & J&K UT',
    'J&K Geo & Acts',
    'Indus Waters Treaty & RTI Act',
    JA_SI_CO,
    3,
    'IWT economic impact on J&K irrigation/hydropower + core RTI Act provisions.',
  ),
  mkTopic(
    'tri_g_ind_cult',
    'GA & J&K UT',
    'India Hist & Pol',
    'Indian Culture & Monuments',
    JA_SI_CO,
    4,
    'UNESCO sites, Mahaparinirvana Temple, Dhamek Stupa, Sanchi, Books & Authors.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_ind_freedom',
    'GA & J&K UT',
    'India Hist & Pol',
    'Freedom Struggle & INC Sessions',
    JA_SI_CO,
    6,
    '1916 Home Rule → 1919 Rowlatt/Amritsar (Motilal Nehru) → 1920 NCM → 1922 Gaya (C.R. Das) → 1930 CDM → 1931 Karachi (Patel) → 1932 Poona Pact → 1942 Quit India.',
  ),
  mkTopic(
    'tri_g_ind_const',
    'GA & J&K UT',
    'India Hist & Pol',
    'Constitution, FR & DPSP',
    SI_CO,
    4,
    'Constituent Assembly 389→299 (3 Jun 1947); adopted 26 Nov 1949; Fundamental Rights & DPSP.',
  ),
  mkTopic(
    'tri_g_ind_art',
    'GA & J&K UT',
    'India Hist & Pol',
    'Key Articles & Amendments',
    SI_CO,
    4,
    '42nd Amend (Art 39A, 43A, 48A), Minerva Mills, Art 55(3), Art 124(2), Art 280 Finance Commission.',
  ),
  mkTopic(
    'tri_g_ind_73rd',
    'GA & J&K UT',
    'India Hist & Pol',
    '73rd Amendment & Institutions',
    SI_CO,
    4,
    '3-tier Panchayati Raj, 5-yr term, Art 243G/243W, 11th Schedule, Forms of Government.',
  ),
  mkTopic(
    'tri_g_ind_4stmt',
    'GA & J&K UT',
    'India Hist & Pol',
    '4-Statement Elimination Drills',
    JA_SI_CO,
    4,
    'UPSC-style 4-statement & swapped-pair verification practice.',
  ),
  mkTopic(
    'tri_g_geo_mtns',
    'GA & J&K UT',
    'Geo & Economy',
    'India & World Mountain Ranges',
    JA_SI_CO,
    4,
    'Nilgiri, Anamalai, Mahadeo, Vindhyan, Himadri; Sikkim < Tripura < Nagaland < Mizoram; Andes, Alps, Atlas, Rockies.',
  ),
  mkTopic(
    'tri_g_geo_wetlands',
    'GA & J&K UT',
    'Geo & Economy',
    'Rivers, Wetlands & Parks',
    JA_SI_CO,
    4,
    'BoB vs Arabian Sea drainage; Kolleru (AP), Nanjarayan (TN), Tawa (MP), Sultanpur (HR); Kaziranga, Gir, Kanha, Periyar.',
  ),
  mkTopic(
    'tri_g_geo_nw',
    'GA & J&K UT',
    'Geo & Economy',
    'National Waterways',
    JA_SI_CO,
    3,
    'NW-2 (Brahmaputra), NW-3 (West Coast Canal), NW-97 (Sunderbans), NW-111 (Zuari, Goa).',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_geo_straits',
    'GA & J&K UT',
    'Geo & Economy',
    'Straits, Canals & Borders',
    JA_SI_CO,
    3,
    'Ten-Degree, Gibraltar, Malacca, Kiel, Bosporus, Hormuz, Suez.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_geo_monsoon',
    'GA & J&K UT',
    'Geo & Economy',
    'Monsoon, Soils & Crops',
    JA_SI_CO,
    3,
    'Orographic/frontal/convectional rain, Black/Regur soil, Jowar/Bajra/Ragi/Kangni (Foxtail millet).',
  ),
  mkTopic(
    'tri_g_geo_koppen',
    'GA & J&K UT',
    'Geo & Economy',
    'Köppen Climate Taxonomy',
    JA_SI_CO,
    2,
    'Af (>18°C, >2000mm even rain, evergreen), Am (monsoon), Aw (savanna), BWh (hot desert).',
  ),
  mkTopic(
    'tri_g_geo_census',
    'GA & J&K UT',
    'Geo & Economy',
    'Demography & Census',
    JA_SI_CO,
    3,
    'Census Act 1948, Home Ministry, Union List, 1951 first post-indep census; Demographic Dividend vs Winter.',
  ),
  mkTopic(
    'tri_g_econ_deficits',
    'GA & J&K UT',
    'Geo & Economy',
    'Economy, Deficits & Schemes',
    SI_CO,
    4,
    'Fiscal/Revenue/Primary Deficits vs CAD (BoP); Fixed Capital, HDI; Atal Innovation Mission (NITI Aayog), Aspirational Districts/Blocks, PMKSY.',
  ),
  mkTopic(
    'tri_g_un_misc',
    'GA & J&K UT',
    'Geo & Economy',
    'UN, SAARC, ASEAN & Misc GK',
    SI_CO,
    2,
    'Trusteeship Council suspended 1994; SAARC, ASEAN, Awards, Sports, Capitals/Currencies.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_sci_everyday',
    'GA & J&K UT',
    'Science & ISRO',
    'Physics (Everyday & Optics)',
    SI_CO,
    2,
    'SI units pair-matching; mirrors & lenses; surface tension; water density max at 4°C; boiling point at altitude.',
  ),
  mkTopic(
    'tri_g_sci_chem',
    'GA & J&K UT',
    'Science & ISRO',
    'Chemistry (Formulas & Everyday)',
    SI_CO,
    2,
    'Blue vitriol CuSO4; Plaster of Paris CaSO4·1/2H2O; AgI artificial rain; tin vs zinc food-can coating; physical vs chemical change.',
  ),
  mkTopic(
    'tri_g_sci_bio',
    'GA & J&K UT',
    'Science & ISRO',
    'Biology (Vitamins & Diseases)',
    SI_CO,
    2,
    'Vitamin chemical names & deficiencies (Rickets vs Osteomalacia); Kala-Azar, Rabies, Mumps→salivary glands; chlorophyll Mg2+; calcium oxalate stones.',
  ),
  mkTopic(
    'tri_g_sci_env',
    'GA & J&K UT',
    'Science & ISRO',
    'Environment & Ecology',
    SI_CO,
    5,
    'Biological community, saprophytic food chain, biodiversity loss causes.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_sci_isro',
    'GA & J&K UT',
    'Science & ISRO',
    'ISRO Missions & Space Tech',
    JA_SI_CO,
    3,
    'Aditya-L1 (Sun), XPoSat (X-ray polarisation), NISAR (SAR Earth obs), Gaganyaan.',
  ),
  mkTopic(
    'tri_g_bank_rbi',
    'GA & J&K UT',
    'Banking & Financial (BA)',
    'RBI Circulars, Monetary & Digital',
    BA_ONLY,
    2,
    '[2026] SDF/VRRR liquidity tools; NDS-OM platform; DEA Fund; PSL sub-targets; Basel III / CRAR; PCA thresholds; 6-month RBI circulars.',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_bank_jkbank',
    'GA & J&K UT',
    'Banking & Financial (BA)',
    'J&K Bank Profile & Local Banking',
    BA_ONLY,
    1,
    'Founded 1 Oct 1938 (HQ M.A. Road Srinagar, "Serving to Empower"); JKGB amalgamated 1 May 2025; J&K reservation S.O. 176 (2024).',
    { tier: 2 },
  ),
  mkTopic(
    'tri_g_ca_digest',
    'GA & J&K UT',
    'Current Affairs',
    'Current Affairs & Static GK',
    ALL4,
    2,
    'J&K UT news; schemes (ministry + year); ISRO & defence; indexes, awards, sports, summits & appointments.',
    { tier: 2 },
  ),

  // ── D. Reasoning (19 topics: 16 JKSSB Core + 3 Bank Only) ──
  mkTopic('rs_syllogism', 'Reasoning', 'JKSSB Core', 'Syllogism', ALL4, 2, 'All/Some/No/Some Not, possibility & either-or cases.'),
  mkTopic('rs_inequalities', 'Reasoning', 'JKSSB Core', 'Inequalities', ALL4, 1, 'Direct comparison & either-or cases.'),
  mkTopic('rs_coded_ineq', 'Reasoning', 'JKSSB Core', 'Coded Inequalities', JA_SI_BA, 1, '[2026] Symbol decoding & chain reduction.'),
  mkTopic('rs_statements', 'Reasoning', 'JKSSB Core', 'Statements & Conclusions', JA_SI_CO, 1, 'Strict deduction without outside assumptions.'),
  mkTopic('rs_critical', 'Reasoning', 'JKSSB Core', 'Critical Thinking', SI_ONLY, 2, 'Assumptions, arguments, course of action & emotional intelligence.'),
  mkTopic('rs_series', 'Reasoning', 'JKSSB Core', 'Alphanumeric & Number Series', ALL4, 1, 'Position values, shifts & pattern gaps.'),
  mkTopic('rs_coding', 'Reasoning', 'JKSSB Core', 'Coding–Decoding', ALL4, 1, 'Letter shifting, substitution & Chinese coding.'),
  mkTopic('rs_blood', 'Reasoning', 'JKSSB Core', 'Blood Relations', ALL4, 1, 'Family tree & coded blood relation traps.'),
  mkTopic('rs_direction', 'Reasoning', 'JKSSB Core', 'Direction & Distance', ALL4, 1, 'Pythagoras shortest path & shadow questions.'),
  mkTopic('rs_order', 'Reasoning', 'JKSSB Core', 'Order & Ranking', ALL4, 1, 'Total = L + R − 1; minimum/maximum overlap cases.'),
  mkTopic('rs_venn', 'Reasoning', 'JKSSB Core', 'Venn Diagrams', JA_SI_CO, 1, 'Logical containment & counted-set intersections.'),
  mkTopic('rs_basic_seating', 'Reasoning', 'JKSSB Core', 'Basic Seating (Linear/Circular)', ALL4, 2, 'Inside/outside facing & left/right anchor rules.'),
  mkTopic('rs_paper_fold', 'Reasoning', 'JKSSB Core', 'Paper Folding & Punching', SI_CO, 1, '[2026] Unfolding mirror symmetry checks.'),
  mkTopic('rs_mirror', 'Reasoning', 'JKSSB Core', 'Mirror & Water Images', SI_CO, 1, '[2026] Lateral vs vertical inversion rules.'),
  mkTopic('rs_embedded', 'Reasoning', 'JKSSB Core', 'Embedded Figures', SI_CO, 1, '[2026] Rotation disallowed unless stated.'),
  mkTopic('rs_dice', 'Reasoning', 'JKSSB Core', 'Dice & Cubes', SI_CO, 1, '[2026] Common face clockwise rule & open-dice nets.'),
  mkTopic('rs_floor_flat', 'Reasoning', 'Bank Only', 'Floor & Flat Puzzles', BA_ONLY, 2, 'Bank Prelims multi-variable floor/flat grid.', { tier: 3 }),
  mkTopic('rs_box_sched', 'Reasoning', 'Bank Only', 'Box & Scheduling Puzzles', BA_ONLY, 2, 'Bank Prelims box/month/day stack puzzles.', { tier: 3 }),
  mkTopic('rs_complex_seat', 'Reasoning', 'Bank Only', 'Complex Parallel/Square Seating', BA_ONLY, 2, 'Bank Prelims parallel row & square corner/side seating.', { tier: 3 }),
  mkTopic('rs_uncertain_seat', 'Reasoning', 'Bank Only', 'Uncertain Linear Seating', BA_ONLY, 1, '[2026] Variable-length linear rows; count from fixed anchors.', { tier: 3 }),
  mkTopic('rs_data_suff', 'Reasoning', 'Bank Only', 'Data Sufficiency', BA_ONLY, 2, '[2026] 2-statement & 3-statement puzzle-based DS (IBPS Mains).', { tier: 3 }),
  mkTopic('rs_machine_io', 'Reasoning', 'Bank Only', 'Machine Input-Output', BA_ONLY, 2, '[2026] Word + number shifting & coded step rules (IBPS Mains).', { tier: 3 }),
  mkTopic('rs_si_indexing', 'Reasoning', 'JKSSB Core', 'Indexing, Address & Code Matching', SI_ONLY, 1, 'Official JKP SI Sec A: address/date/city/centre-code matching.', { tier: 2 }),
  mkTopic('rs_si_ei_social', 'Reasoning', 'JKSSB Core', 'Emotional & Social Intelligence', SI_ONLY, 1, 'Active listening; non-verbal cues/proxemics; conflict resolution; ethical policing.', { tier: 2 }),

  // ── E. Quant & Maths (27 topics: 15 Arithmetic + 10 JKP SI Advance + 2 Bank Only) ──
  mkTopic('tri_q_simp', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Simplification & Approximation', ALL4, 2, 'VBODMAS, squares/cubes & rapid approximation.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_numsys', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Number System', JA_SI_CO, 2, 'Divisibility, unit digit, remainders & LCM/HCF.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_series', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Number Series', ALL4, 2, 'Missing & wrong number series patterns.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pct', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Percentage', ALL4, 2, 'Fraction equivalents, successive % & population.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pl', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Profit & Loss', ALL4, 2, 'CP/SP ratios, dishonest dealer & false weight.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_discount', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Discount', JA_SI_CO, 1, 'MP/CP relation & successive discounts.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_ratio', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Ratio & Proportion', ALL4, 2, 'Mean/third/fourth proportional & coins.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_partner', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Partnership', JA_SI_BA, 1, 'Capital × time profit sharing.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_avg_ages', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Averages & Ages', ALL4, 2, 'Deviation method & age difference invariance.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_mix', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Mixture & Alligation', JA_SI_BA, 2, 'Replacement formula & weighted mean.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_sici', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Simple & Compound Interest', ALL4, 2, 'CI-SI difference & effective rate tree.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_tw', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Time & Work', ALL4, 2, 'LCM efficiency, alternate days & MDH.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pipes', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Pipes & Cisterns', JA_SI_BA, 1, 'Negative outlet efficiency & tank filling.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_speed', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Speed, Trains & Boats', ALL4, 3, 'Relative speed, train crossing & upstream/downstream.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_di_tables', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Data Interpretation Tables', ALL4, 2, 'Table, bar & pie percentage/ratio speed sets.', { mathsHeroStatus: 'COVERED' }),

  mkTopic('tri_si_adv_algebra_surds', 'Quant & Maths', 'JKP SI Advance Maths', 'Algebra & Surds', SI_ONLY, 2, 'Identities, rationalization & indices.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_linear_lines', 'Quant & Maths', 'JKP SI Advance Maths', 'Linear Equations & Lines', SI_ONLY, 2, '[2026] Slopes, intercepts & unique/infinite/no solution.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_ineq_edge', 'Quant & Maths', 'JKP SI Advance Maths', 'Inequality Edge Cases', SI_ONLY, 1, '[2026] Sign flip on negative multiply/divide & quadratic regions.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_geom_triangles', 'Quant & Maths', 'JKP SI Advance Maths', 'Triangles & Centres', SI_ONLY, 2, 'Congruence, similarity, centroid/incenter/circumcenter.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_geom_circles', 'Quant & Maths', 'JKP SI Advance Maths', 'Circles & Tangents', SI_ONLY, 2, 'Chords, alternate segment & common tangents.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_mensuration_2d', 'Quant & Maths', 'JKP SI Advance Maths', 'Mensuration 2D', SI_ONLY, 2, 'Area/perimeter of triangles, quads, sectors.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_mensuration_3d', 'Quant & Maths', 'JKP SI Advance Maths', 'Mensuration 3D', SI_ONLY, 2, 'Cylinder, cone, sphere, frustum & melting.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_trig_heights', 'Quant & Maths', 'JKP SI Advance Maths', 'Trigonometry & Heights', SI_ONLY, 2, 'Ratios, identities & angle of elevation/depression.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_stats_sd', 'Quant & Maths', 'JKP SI Advance Maths', 'Statistics & Std Deviation', SI_ONLY, 2, 'Mean, median, mode, variance & SD.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_pnc_prob', 'Quant & Maths', 'JKP SI Advance Maths', 'Permutation & Probability', SI_ONLY, 2, 'nPr, nCr, coins, dice & card probability.', { mathsHeroStatus: 'BEYOND_MH' }),

  mkTopic('tri_q_bank_caselet', 'Quant & Maths', 'Bank Only', 'Caselet DI', BA_ONLY, 2, 'Bank Prelims Venn/paragraph data sets.', { tier: 3, mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_bank_quad', 'Quant & Maths', 'Bank Only', 'Quadratic Root Comparison', BA_ONLY, 1, 'Bank Prelims sign-table root comparison; x^2=16 (±4) vs √16 (+4).', { tier: 3, mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_bank_ds_q1q2', 'Quant & Maths', 'Bank Only', 'Data Sufficiency & Q1 vs Q2', BA_ONLY, 2, '[2026] Quantity I vs II & 2-statement arithmetic DS (IBPS Mains).', { tier: 3, mathsHeroStatus: 'COVERED' }),
];

/**
 * Maps legacy bundled tri-exam topic IDs -> their curated topic IDs
 * so completed history carries over safely without deleting past progress.
 */
export const LEGACY_TRI_TOPIC_MAP: Record<string, readonly string[]> = {
  t_math_simp: ['tri_q_simp'],
  t_math_series: ['tri_q_series'],
  t_math_quad: ['tri_q_bank_quad'],
  t_math_di: ['tri_q_di_tables', 'tri_q_bank_caselet'],
  t_math_numsys: ['tri_q_numsys'],
  t_math_pct_pl: ['tri_q_pct', 'tri_q_pl', 'tri_q_discount'],
  t_math_ratio_avg: ['tri_q_ratio', 'tri_q_partner', 'tri_q_avg_ages'],
  t_math_sici: ['tri_q_sici'],
  t_math_tw_tsd: ['tri_q_tw', 'tri_q_pipes', 'tri_q_speed'],
  t_math_mix: ['tri_q_mix'],
  t_math_pnc_prob: ['tri_si_adv_pnc_prob'],
  tri_si_adv_algebra: ['tri_si_adv_algebra_surds'],
  tri_si_adv_geometry: ['tri_si_adv_geom_triangles', 'tri_si_adv_geom_circles'],
  tri_si_adv_mensuration: ['tri_si_adv_mensuration_2d', 'tri_si_adv_mensuration_3d'],
  tri_si_adv_trig_stats: ['tri_si_adv_trig_heights', 'tri_si_adv_stats_sd'],
  t_reas_puzzles: ['rs_floor_flat', 'rs_box_sched', 'rs_basic_seating', 'rs_complex_seat'],
  t_reas_syl_ineq: ['rs_syllogism', 'rs_inequalities', 'rs_statements'],
  t_reas_alpha_code: ['rs_series', 'rs_coding'],
  t_reas_dir_blood: ['rs_direction', 'rs_blood', 'rs_order', 'rs_venn'],
  t_reas_analogy_nv: ['rs_paper_fold', 'rs_mirror', 'rs_embedded', 'rs_dice'],
  t_reas_ei_crit: ['rs_critical'],
  t_eng_rc_cloze: ['tri_e_rc', 'tri_e_cloze'],
  t_eng_err_swap: ['tri_e_err_spot', 'tri_e_bank_swap'],
  t_eng_vocab: ['tri_e_syn_ant', 'tri_e_idioms', 'tri_e_ows_spell', 'tri_e_homonyms'],
  t_eng_grammar: ['tri_e_prep_tense', 'tri_e_art_pro_mod', 'tri_e_clause_punct'],
  t_eng_voice_narr: ['tri_e_voice_narr', 'tri_e_parajumble'],
  t_comp_office: ['tri_c_word_access', 'tri_c_excel_refs', 'tri_c_ppt_panes'],
  t_comp_fund: ['tri_c_cpu_pipe', 'tri_c_bin_bcd', 'tri_c_mem_os'],
  t_comp_net_cyber: ['tri_c_net_l2', 'tri_c_cyber', 'tri_c_internet_cache'],
  t_comp_os: ['tri_c_mem_os'],
  t_jk_reorg: ['tri_g_jk_reorg', 'tri_g_jk_amend23', 'tri_g_jk_pr89'],
  t_jk_hist_geo: ['tri_g_jk_anc', 'tri_g_jk_dogra', 'tri_g_jk_heritage', 'tri_g_jk_places', 'tri_g_jk_physio', 'tri_g_jk_rivers', 'tri_g_jk_fauna', 'tri_g_jk_trans'],
  t_gk_india: ['tri_g_ind_cult', 'tri_g_ind_freedom', 'tri_g_ind_const', 'tri_g_ind_art', 'tri_g_ind_73rd'],
  t_gk_science: ['tri_g_sci_everyday', 'tri_g_sci_env', 'tri_g_sci_isro'],
  t_gk_ca_sports: ['tri_g_un_misc'],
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
  'cloze passage',
  'para jumbles',
  'error spotting',
  'error spotting & improvement',
  'current affairs & static gk',
  'synonyms & antonyms',
  'idioms, phrases & analogies',
]);

const DEFAULT_LARGE_TITLES = new Set<string>([
  'ancient & medieval j&k',
  'heritage, crafts & festivals',
  'historical places & tourism',
  'rivers, rigvedic names & lakes',
  'j&k reorganisation act 2019',
  'freedom struggle & inc sessions',
  'constitution, fr & dpsp',
  'key articles & amendments',
  '73rd amendment & institutions',
  'everyday physics, chem & bio',
  'environment & ecology',
]);

const DEFAULT_MEDIUM_TITLES = new Set<string>([
  'excel formulas & $ refs',
  'networking & layer-2 switching',
  'dogra rule & 1846 treaties',
  'physiography & mountain ranges',
  'climate, crops & fauna',
  'transport, power & economy',
  'indus waters treaty & rti act',
  'india & world mountain ranges',
  'rivers, wetlands & parks',
  'economy, deficits & schemes',
  'isro missions & space tech',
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
