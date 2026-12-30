// Curated 2026 Master Syllabus Seed for Kuon (Pure Single-Line Atomic Edition).
// Covers: J&K Bank Banking Associate (BA), JKSSB Junior Assistant (JA), JKSSB JKP SI (SI), JKP Constable (CONST).
// Every multi-concept mashup is split into a clean, single-sitting atomic subtopic grounded strictly in verified syllabus notes.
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
  const recommendedMins = 45;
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
  // ── A. Computer Proficiency (34 single-line atomic subtopics) ──
  mkTopic('tri_c_cpu_regs', 'Computers', 'Hardware & CPU', 'CPU Registers (PC, IR, ALU)', JA_SI_CO, 1, 'IR holds current instruction vs PC holds next address; ALU executes ops.'),
  mkTopic('tri_c_cpu_hazards', 'Computers', 'Hardware & CPU', 'Instruction Pipelining & Hazards', JA_SI_CO, 1, 'RAW/WAR/WAW hazards occur even with register-only addressing.'),
  mkTopic('tri_c_num_conv', 'Computers', 'Hardware & CPU', 'Number Systems & Binary Conversion', JA_SI, 1, 'Binary, octal, decimal, hexadecimal conversions.'),
  mkTopic('tri_c_twos_comp', 'Computers', 'Hardware & CPU', "Two's Complement Arithmetic", JA_SI, 1, "Two's complement overflow = carry-in XOR carry-out of MSB; unsigned zero extension."),
  mkTopic('tri_c_bcd_codes', 'Computers', 'Hardware & CPU', 'BCD & Character Codes', JA_SI, 1, 'BCD = 4 bits/digit; ASCII vs Unicode character encoding.'),
  mkTopic('tri_c_mem_cache', 'Computers', 'Hardware & CPU', 'Cache & Primary Memory', JA_SI_CO, 1, 'Registers > Cache > RAM speed order; volatile memory & cache hit ratio.', { tier: 2 }),
  mkTopic('tri_c_mem_sec', 'Computers', 'Hardware & CPU', 'Secondary Storage & Backup', JA_SI_CO, 1, 'HDD, SSD, optical media, flash drives & non-volatile backup devices.', { tier: 2 }),
  mkTopic('tri_c_mem_virt', 'Computers', 'Hardware & CPU', 'Virtual Memory & Paging', JA_SI_CO, 1, 'Paging, swapping & thrashing basics.', { tier: 2 }),
  mkTopic('tri_c_hw_dma', 'Computers', 'Hardware & CPU', 'Motherboard, Buses & DMA', JA_SI_CO, 1, 'DMA Controller, system buses & ALU logic gates.', { tier: 2 }),
  mkTopic('tri_c_hw_conn', 'Computers', 'Hardware & CPU', 'Ports & Connectors', JA_SI_CO, 1, 'USB, HDMI, VGA, Ethernet ports & device drivers (software).', { tier: 2 }),
  mkTopic('tri_c_io_in', 'Computers', 'Hardware & CPU', 'Input Devices (OCR/OMR/MICR)', JA_SI_CO, 1, 'Keyboard, scanner, OCR/OMR/MICR & Haptic Gloves.', { tier: 2 }),
  mkTopic('tri_c_io_out', 'Computers', 'Hardware & CPU', 'Output Devices & Printers', JA_SI_CO, 1, 'Monitors, Tactile Display, impact vs non-impact printers.', { tier: 2 }),
  mkTopic('tri_c_os_func', 'Computers', 'Operating Systems', 'OS Functions & Process States', JA_SI_CO, 1, 'Compiler vs OS; process lifecycle & multitasking.', { tier: 2 }),
  mkTopic('tri_c_os_dead', 'Computers', 'Operating Systems', 'Deadlocks & Resource Scheduling', JA_SI_CO, 1, 'Deadlock recovery = resource preemption (NOT priority boost); Priority Inversion & Inheritance.', { tier: 2 }),
  mkTopic('tri_c_os_win', 'Computers', 'Operating Systems', 'Windows Shortcuts & File System', JA_SI_CO, 1, 'Windows Explorer shortcuts, file extensions & system tools.', { tier: 2 }),
  mkTopic('tri_c_xl_ref', 'Computers', 'MS Office', 'Excel Cell Referencing ($A$1)', JA_SI_CO, 1, '$ locks coordinate right after it (A$1 row, $A1 col, $A$1 both).'),
  mkTopic('tri_c_xl_form', 'Computers', 'MS Office', 'Excel Core Formulas (IF, COUNTIFS)', JA_SI_CO, 1, 'IF, nested IF on blanks, COUNTIFS, VLOOKUP basics.'),
  mkTopic('tri_c_xl_short', 'Computers', 'MS Office', 'Excel Shortcuts & Data Tools', JA_SI_CO, 1, 'F2 edit, Ctrl+; date, sort/filter & freeze panes.'),
  mkTopic('tri_c_wd_fmt', 'Computers', 'MS Office', 'MS Word Formatting & Shortcuts', JA_SI_CO, 1, 'Ctrl+K hyperlink, styles, margins & view modes.', { tier: 2 }),
  mkTopic('tri_c_wd_sec', 'Computers', 'MS Office', 'Word Section Breaks & Headers', JA_SI_CO, 1, 'Section Break vs Page Break for headers/footers; Different First Page.', { tier: 2 }),
  mkTopic('tri_c_wd_mail', 'Computers', 'MS Office', 'Mail Merge & Track Changes', JA_SI_CO, 1, 'Mail Merge fields & data source; Track Changes & Content Controls.', { tier: 2 }),
  mkTopic('tri_c_db_keys', 'Computers', 'MS Office', 'DBMS Keys (Primary & Foreign)', JA_SI, 1, 'Tables, records, fields; Primary Key vs Foreign Key.', { tier: 2 }),
  mkTopic('tri_c_db_access', 'Computers', 'MS Office', 'MS Access Tables, Queries & Forms', JA_SI, 1, 'Forms, Queries, Reports; .accdb/.mdb extensions (JA focus).', { tier: 2 }),
  mkTopic('tri_c_ppt_master', 'Computers', 'MS Office', 'PowerPoint Slide Master & Views', JA_SI_CO, 1, 'Slide Master, Notes pane; Table cannot convert directly to SmartArt.'),
  mkTopic('tri_c_ppt_keys', 'Computers', 'MS Office', 'PowerPoint Shortcuts', JA_SI_CO, 1, 'F5 Slide 1 vs Shift+F5 current slide; Ctrl+M new slide.'),
  mkTopic('tri_c_net_osi', 'Computers', 'Networks & Security', 'OSI Model & TCP/IP Layers', JA_SI_CO, 1, '7-layer OSI model vs 4-layer TCP/IP stack.'),
  mkTopic('tri_c_net_dev', 'Computers', 'Networks & Security', 'Networking Devices (Hub, Switch, Router)', JA_SI_CO, 1, 'Layer-2 Switch (MAC tables), Layer-3 Router (IP), Modem, Repeater, Gateway; collision domains.'),
  mkTopic('tri_c_net_topo', 'Computers', 'Networks & Security', 'Network Topologies', JA_SI_CO, 1, 'Bus, Star, Ring, Mesh & LAN/MAN/WAN.'),
  mkTopic('tri_c_sec_mal', 'Computers', 'Networks & Security', 'Malware Types', SI_CO, 1, 'Viruses, worms, Trojans, spyware & ransomware.', { tier: 2 }),
  mkTopic('tri_c_sec_crypt', 'Computers', 'Networks & Security', 'Phishing, Encryption & Digital Signatures', SI_CO, 1, 'Hacking, phishing, Digital Signatures vs Encryption, 2FA & preventive measures.', { tier: 2 }),
  mkTopic('tri_c_int_ip', 'Computers', 'Networks & Security', 'IPv4 vs IPv6 Addressing', JA_SI_CO, 1, 'IPv6 (128-bit, no NAT, 40B header), BGP inter-AS & ICMP diagnostics.'),
  mkTopic('tri_c_int_http', 'Computers', 'Networks & Security', 'HTTP/HTTPS, DNS & Browsers', JA_SI_CO, 1, 'Browser cache vs history; HTTP/3 uses QUIC over UDP.'),
  mkTopic('tri_c_email_proto', 'Computers', 'Networks & Security', 'Email Protocols (SMTP, POP3, IMAP)', JA_SI_CO, 1, 'POP3 (110) vs IMAP (143) vs SMTP (25/587); CC vs BCC; MIME attachments.'),
  mkTopic('tri_c_cloud_models', 'Computers', 'Networks & Security', 'Cloud Models (IaaS, PaaS, SaaS)', JA_SI, 1, '[2026] IaaS provider manages hardware/virtualization while customer manages OS/apps; PaaS vs SaaS.', { tier: 2 }),

  // ── B. General English (29 single-line atomic subtopics) ──
  mkTopic('tri_e_articles', 'English', 'Grammar Core', 'Articles (a, an, the)', ALL4, 1, 'Phonetic sound rule (an MBA, a University, an honest man); zero article before meals/languages.'),
  mkTopic('tri_e_determiners', 'English', 'Grammar Core', 'Determiners', ALL4, 1, 'few/a few/the few, little/a little, some/any & much/many.'),
  mkTopic('tri_e_pronouns_only', 'English', 'Grammar Core', 'Pronouns', ALL4, 1, 'Who vs Whom; reflexive & relative pronouns; antecedent clarity; each/neither → singular.'),
  mkTopic('tri_e_sva', 'English', 'Grammar Core', 'Subject-Verb Agreement', ALL4, 1, 'Each/every/committee → singular verb; either...or nearer subject; along with ignores trailing noun.'),
  mkTopic('tri_e_modals', 'English', 'Grammar Core', 'Modals', ALL4, 1, 'must have + V3 (past deduction) vs should have + V3 (regret); ought to, used to, dare/need.'),
  mkTopic('tri_e_prep_time', 'English', 'Grammar Core', 'Prepositions of Time & Place', ALL4, 1, 'at/in/on time & place; since vs for; between vs among.'),
  mkTopic('tri_e_prep_fixed', 'English', 'Grammar Core', 'Fixed Prepositional Pairs', ALL4, 1, 'proficient in, impart to, comply with, abide by, fond of.'),
  mkTopic('tri_e_tense_core', 'English', 'Grammar Core', 'Tenses', ALL4, 1, 'Simple, continuous, perfect tenses; day by day present continuous.'),
  mkTopic('tri_e_tense_cond', 'English', 'Grammar Core', 'Conditionals & Sequence of Tenses', ALL4, 1, 'Past Perfect before Simple Past; Conditional Types 0/1/2/3.'),
  mkTopic('tri_e_clauses', 'English', 'Grammar Core', 'Clauses', JA_SI_CO, 1, 'Adverbial clauses include subordinator (Although...); noun & relative clauses.'),
  mkTopic('tri_e_conj', 'English', 'Grammar Core', 'Conjunctions & Correlatives', JA_SI_CO, 1, 'neither...nor, scarcely...when, no sooner...than.'),
  mkTopic('tri_e_punct', 'English', 'Grammar Core', 'Punctuation Rules', JA_SI_CO, 1, 'Non-restrictive commas (, which ..., however,); dialogue tags; semicolon vs colon; apostrophe.'),
  mkTopic('tri_e_voice_narr', 'English', 'Transformation', 'Active & Passive Voice', JA_SI, 1, 'BE + V3 across tenses; imperatives (Let + obj + be + V3); fixed-preposition verbs.'),
  mkTopic('tri_e_narration', 'English', 'Transformation', 'Direct & Indirect Narration', JA_SI, 1, 'Backshift of modals (will→would, can→could), pronouns & time markers (tomorrow→the next day).'),
  mkTopic('tri_e_err_core', 'English', 'Usage Drills', 'Error Spotting', JA_SI_BA, 2, 'Fronted negative inversion (Not until... did...); singular Each of the... was.'),
  mkTopic('tri_e_sent_imp', 'English', 'Usage Drills', 'Sentence Improvement', JA_SI_BA, 1, 'Best-fit phrase substitution & modifier placement.'),
  mkTopic('tri_e_syn', 'English', 'Vocabulary', 'Synonyms', ALL4, 1, 'High-yield JA/SI lexis (PELLUCID→Lucid, PERSPICACIOUS→Astute, ALLEVIATE→Relieve).'),
  mkTopic('tri_e_ant', 'English', 'Vocabulary', 'Antonyms', ALL4, 1, 'Contrast traps (PROFLIGATE ≠ Frugal).'),
  mkTopic('tri_e_homonyms', 'English', 'Vocabulary', 'Homonyms & Confusables', JA_SI_CO, 1, 'bear/bare, complement/compliment, cite/site, affect/effect, principal/principle.'),
  mkTopic('tri_e_idioms', 'English', 'Vocabulary', 'Idioms & Phrases', JA_SI_CO, 1, 'Match both dimensions (too little, too late) & exam-tested idioms.'),
  mkTopic('tri_e_phrasal', 'English', 'Vocabulary', 'Phrasal Verbs', JA_SI_CO, 1, 'Common verb+preposition shifts (put off, call off, look into, turn down).'),
  mkTopic('tri_e_analogies', 'English', 'Vocabulary', 'Word Analogies', JA_SI_CO, 1, 'Stimulus-to-emotion, part-to-whole, tool-to-user & degree analogies.'),
  mkTopic('tri_e_one_word', 'English', 'Vocabulary', 'One-Word Substitution', SI_ONLY, 1, 'Role contrasts (amateur vs professional), phobias, manias & government-type roots.', { tier: 2 }),
  mkTopic('tri_e_misspelt', 'English', 'Vocabulary', 'Mis-spelt Words', SI_ONLY, 1, 'Double-letter & vowel-order spelling traps (accommodate, rhythm, millennium).', { tier: 2 }),
  mkTopic('tri_e_rc', 'English', 'Comprehension', 'Reading Comprehension', JA_SI_BA, 2, 'SI: 3+ para (story + editorial); JA: single-passage inference; BA: speed.'),
  mkTopic('tri_e_parajumble', 'English', 'Comprehension', 'Para Jumbles', JA_SI_BA, 1, 'Pronoun antecedent & concessive linking (Although...).'),
  mkTopic('tri_e_cloze', 'English', 'Comprehension', 'Cloze Passage', JA_SI_BA, 1, 'Contextual grammar blanks (phrases, pronouns, prepositions, homophones).'),
  mkTopic('tri_e_bank_swap', 'English', 'Bank Only', 'Word Swap & Usage', BA_ONLY, 1, '5-option IBPS Clerk word interchange; drop after J&K Bank BA.', { tier: 3 }),
  mkTopic('tri_e_bank_sprint', 'English', 'Bank Only', '20-Min IBPS Speed Sprints', BA_ONLY, 1, '30 Qs / 20 min sectional lock; drop after J&K Bank BA.', { tier: 3 }),

  // ── C. General Awareness & J&K UT (97 single-line atomic subtopics) ──
  // J&K History & Culture
  mkTopic('tri_g_jk_ancient', 'GA & J&K UT', 'J&K History', 'Ancient J&K & Rajatarangini', JA_SI_CO, 1, 'Gonanda→Karkota→Utpala; 4th Buddhist Council (Kanishka); Ambaran; Raja Jamboolochan.'),
  mkTopic('tri_g_jk_medieval', 'GA & J&K UT', 'J&K History', 'Medieval J&K Dynasties', JA_SI_CO, 1, 'Lohara dynasty, Shah Mir, Zain-ul-Abidin (Budshah), Chak rule, Mughal & Afghan periods.'),
  mkTopic('tri_g_jk_lahore', 'GA & J&K UT', 'J&K History', 'Treaty of Lahore (1846)', JA_SI_CO, 1, 'Signed 9 Mar 1846 after First Anglo-Sikh War.'),
  mkTopic('tri_g_jk_amritsar', 'GA & J&K UT', 'J&K History', 'Treaty of Amritsar (1846)', JA_SI_CO, 1, '16 Mar 1846; Gulab Singh 75L Nanakshahi payment.'),
  mkTopic('tri_g_jk_bhairowal', 'GA & J&K UT', 'J&K History', 'Treaty of Bhairowal & Dogra Rule', JA_SI_CO, 1, '16 Dec 1846 (ratified 26 Dec); J&K Rifles & later Dogra rulers.'),
  mkTopic('tri_g_jk_textiles', 'GA & J&K UT', 'J&K History', 'J&K Shawls & Embroidery', JA_SI_CO, 1, 'Crewel, Kashida, Zalakdozi & Kani shawl.'),
  mkTopic('tri_g_jk_arts', 'GA & J&K UT', 'J&K History', 'Papier-Mache, Woodcraft & Basohli', JA_SI_CO, 1, 'Papier-mache, Khatamband woodcraft & Basohli painting.'),
  mkTopic('tri_g_jk_dances', 'GA & J&K UT', 'J&K History', 'J&K Folk Dances & Theatre', JA_SI_CO, 1, 'Bhand Pather, Rouf & Kud.'),
  mkTopic('tri_g_jk_fairs', 'GA & J&K UT', 'J&K History', 'J&K Fairs & Temples', JA_SI_CO, 1, 'Jhiri Mela, Tulip Festival & Ranbireshwar Temple (1883).'),
  mkTopic('tri_g_jk_forts', 'GA & J&K UT', 'J&K History', 'J&K Forts & Palaces', JA_SI_CO, 1, 'Bahu Fort (Raja Bahu Lochan), Hari Parbat & Mubarak Mandi.'),
  mkTopic('tri_g_jk_gardens', 'GA & J&K UT', 'J&K History', 'Mughal Gardens & Tourism Circuits', JA_SI_CO, 1, 'Bagh-e-Bahu, Shalimar, Nishat & Kashmir/Jammu heritage circuits.'),

  // J&K Geography
  mkTopic('tri_g_jk_mtns_n', 'GA & J&K UT', 'J&K Geography', 'Karakoram, Ladakh & Zanskar', JA_SI_CO, 1, 'Trans-Himalayan ranges & major glaciers.'),
  mkTopic('tri_g_jk_mtns_s', 'GA & J&K UT', 'J&K Geography', 'Pir Panjal, Dhauladhar & Shivalik', JA_SI_CO, 1, 'Trikuta, Zabarwan (Dachigam) & outer ranges.'),
  mkTopic('tri_g_jk_karewas', 'GA & J&K UT', 'J&K Geography', 'Karewas & Saffron Belt', JA_SI_CO, 1, 'Lacustrine deposits & Pampore GI saffron.'),
  mkTopic('tri_g_jk_rivers_only', 'GA & J&K UT', 'J&K Geography', 'J&K Rivers & Rigvedic Names', JA_SI_CO, 1, 'Indus=Sindhu, Jhelum=Vitasta, Chenab=Asikni, Ravi=Parushini, Beas=Vipasha; Tawi/Neeru/Ujh/Poonch.'),
  mkTopic('tri_g_jk_lakes', 'GA & J&K UT', 'J&K Geography', 'J&K Lakes', JA_SI_CO, 1, 'Wular, Dal, Manasbal, Mansar, Surinsar, Pangong, Tso Moriri & Anchar (freshwater vs brackish).'),
  mkTopic('tri_g_jk_climate', 'GA & J&K UT', 'J&K Geography', 'J&K Climate & Seasons', JA_SI_CO, 1, 'Sub-tropical Jammu vs temperate Kashmir vs arid Ladakh; Chilla-i-Kalan & Western Disturbances.'),
  mkTopic('tri_g_jk_crops_soil', 'GA & J&K UT', 'J&K Geography', 'J&K Crops & Soils', JA_SI_CO, 1, 'Rice, maize, walnut, basmati & alluvial/loamy soil belts.'),
  mkTopic('tri_g_jk_wildlife', 'GA & J&K UT', 'J&K Geography', 'J&K National Parks & Fauna', JA_SI_CO, 1, 'Hangul (Dachigam), Markhor Census 2026, Salim Ali, Kishtwar NP & wetlands.'),
  mkTopic('tri_g_jk_tunnels', 'GA & J&K UT', 'J&K Geography', 'J&K Tunnels & Highways', JA_SI_CO, 1, 'Zojila Tunnel, Chenani-Nashri, Banihal-Qazigund & NH-44.'),
  mkTopic('tri_g_jk_rail', 'GA & J&K UT', 'J&K Geography', 'USBRL Rail Link & Transport', JA_SI_CO, 1, 'Udhampur-Srinagar-Baramulla rail link & major bridges.'),
  mkTopic('tri_g_jk_hydropower', 'GA & J&K UT', 'J&K Geography', 'J&K Hydropower Projects', JA_SI_CO, 1, 'Baglihar, Salal, Dul Hasti, Ratle (Chenab); Uri, Kishanganga (Jhelum); Pakal Dul.'),
  mkTopic('tri_g_jk_economy', 'GA & J&K UT', 'J&K Geography', 'J&K Economy & GI Tags', JA_SI_CO, 1, 'Apple horticulture, handloom/tourism, GI products & tertiary share.'),
  mkTopic('tri_g_jk_econ26', 'GA & J&K UT', 'J&K Geography', 'Economic Survey 2025–26', JA_SI_CO, 1, 'Real GSDP 5.82%, Nominal 8.89%, Unemployment 6.7%→6.1%; Tertiary = 61.02% GSVA.'),

  // J&K Acts & Governance
  mkTopic('tri_g_jk_reorg_str', 'GA & J&K UT', 'J&K Acts', 'J&K Reorg Act — Structure & Dates', JA_SI_CO, 1, 'Assent 9 Aug 2019, effective 31 Oct 2019; 14 Parts, 103 Sections, 5 Schedules.'),
  mkTopic('tri_g_jk_reorg_sec', 'GA & J&K UT', 'J&K Acts', 'J&K Reorg Act — UT, Ladakh & LG', JA_SI_CO, 1, 'First Schedule; Sec 3 Ladakh (Leh+Kargil); Art 239 LG powers.'),
  mkTopic('tri_g_jk_amend23', 'GA & J&K UT', 'J&K Acts', '2023 Assembly Amendment', JA_SI_CO, 1, 'Contestable seats 83→90 (+24 PoK = 114 total); SC 6→7; 9 ST seats reserved.'),
  mkTopic('tri_g_jk_pr89', 'GA & J&K UT', 'J&K Acts', 'J&K Panchayati Raj Act 1989', JA_SI, 1, 'Halqa Majlis = all voters of Halqa Panchayat; Chapter V = Conduct of Business.'),
  mkTopic('tri_g_jk_iwt', 'GA & J&K UT', 'J&K Acts', 'Indus Waters Treaty (1960)', JA_SI_CO, 1, 'Signed 19 Sep 1960 (World Bank); Eastern (Ravi, Beas, Sutlej) vs Western (Indus, Jhelum, Chenab).'),
  mkTopic('tri_g_jk_rti', 'GA & J&K UT', 'J&K Acts', 'RTI Act 2005', JA_SI_CO, 1, 'Timelines (30d normal, 48h life/liberty), Sec 8 exemptions, CIC/SIC appeals.'),

  // India History & Polity
  mkTopic('tri_g_ind_unesco', 'GA & J&K UT', 'India Hist & Pol', 'UNESCO Heritage Sites', JA_SI_CO, 1, 'Key UNESCO monuments, states & dynasties.', { tier: 2 }),
  mkTopic('tri_g_ind_monum', 'GA & J&K UT', 'India Hist & Pol', 'Buddhist Sites & Monuments', JA_SI_CO, 1, 'Mahaparinirvana Temple, Dhamek Stupa & Sanchi.', { tier: 2 }),
  mkTopic('tri_g_ind_books', 'GA & J&K UT', 'India Hist & Pol', 'Books & Authors (Static)', JA_SI_CO, 1, 'Classical, modern & freedom-struggle books & authors.', { tier: 2 }),
  mkTopic('tri_g_ind_1916_22', 'GA & J&K UT', 'India Hist & Pol', 'Freedom Struggle (1916–1922)', JA_SI_CO, 1, '1916 Home Rule, 1919 Rowlatt/Amritsar (Motilal Nehru), 1920 NCM, 1922 Gaya (C.R. Das).'),
  mkTopic('tri_g_ind_1930_42', 'GA & J&K UT', 'India Hist & Pol', 'Freedom Struggle (1930–1942)', JA_SI_CO, 1, '1930 CDM, 1931 Karachi (Patel), 1932 Poona Pact & 1942 Quit India.'),
  mkTopic('tri_g_ind_const_as', 'GA & J&K UT', 'India Hist & Pol', 'Constituent Assembly & Making', SI_CO, 1, '389→299 (3 Jun 1947); adopted 26 Nov 1949; key committees.'),
  mkTopic('tri_g_ind_fr', 'GA & J&K UT', 'India Hist & Pol', 'Fundamental Rights (Art 12–35)', SI_CO, 1, '6 Fundamental Rights, writs & exceptions.'),
  mkTopic('tri_g_ind_dpsp', 'GA & J&K UT', 'India Hist & Pol', 'DPSP & Fundamental Duties', SI_CO, 1, 'Part IV DPSP, Part IV-A Duties & Minerva Mills.'),
  mkTopic('tri_g_ind_art', 'GA & J&K UT', 'India Hist & Pol', 'Key Constitutional Articles', SI_CO, 1, 'Art 55(3), Art 124(2), Art 280 Finance Commission & emergency articles.'),
  mkTopic('tri_g_ind_amend', 'GA & J&K UT', 'India Hist & Pol', 'Major Amendments (42nd, 44th, etc.)', SI_CO, 1, '42nd Amend (Art 39A, 43A, 48A) & landmark amendments.'),
  mkTopic('tri_g_ind_73rd', 'GA & J&K UT', 'India Hist & Pol', '73rd Amendment & Panchayati Raj', SI_CO, 1, '3-tier Panchayati Raj, 5-yr term, Art 243G/243W & 11th Schedule.'),
  mkTopic('tri_g_ind_gov_forms', 'GA & J&K UT', 'India Hist & Pol', 'Forms of Government & Institutions', SI_CO, 1, 'Parliamentary vs Presidential, federal features & constitutional bodies.'),
  mkTopic('tri_g_ind_4stmt', 'GA & J&K UT', 'India Hist & Pol', '4-Statement Elimination Drills', JA_SI_CO, 1, 'UPSC-style 4-statement & swapped-pair verification practice.'),

  // India & World Geography
  mkTopic('tri_g_geo_ind_mtn', 'GA & J&K UT', 'Geography', 'Indian Mountain Ranges', JA_SI_CO, 1, 'Nilgiri, Anamalai, Mahadeo, Vindhyan, Himadri; NE order Sikkim < Tripura < Nagaland < Mizoram.'),
  mkTopic('tri_g_geo_wld_mtn', 'GA & J&K UT', 'Geography', 'World Mountain Ranges', JA_SI_CO, 1, 'Andes, Alps, Atlas, Rockies & Ural.'),
  mkTopic('tri_g_ind_riv_him', 'GA & J&K UT', 'Geography', 'Himalayan River Systems', JA_SI_CO, 1, 'Indus, Ganga & Brahmaputra drainage & tributaries.'),
  mkTopic('tri_g_ind_riv_pen', 'GA & J&K UT', 'Geography', 'Peninsular Rivers', JA_SI_CO, 1, 'Bay of Bengal vs Arabian Sea drainage & deltas.'),
  mkTopic('tri_g_ind_wetlands', 'GA & J&K UT', 'Geography', 'Ramsar Wetlands', JA_SI_CO, 1, 'Kolleru (AP), Nanjarayan (TN), Tawa (MP), Sultanpur (HR), Chilika, Keoladeo & J&K sites.'),
  mkTopic('tri_g_ind_parks', 'GA & J&K UT', 'Geography', 'National Parks of India', JA_SI_CO, 1, 'Kaziranga, Gir, Kanha, Periyar, Corbett, Sundarbans, Hemis & Dachigam.'),
  mkTopic('tri_g_geo_nw', 'GA & J&K UT', 'Geography', 'National Waterways', JA_SI_CO, 1, 'NW-2 (Brahmaputra), NW-3 (West Coast Canal), NW-97 (Sunderbans), NW-111 (Zuari, Goa).', { tier: 2 }),
  mkTopic('tri_g_wld_straits', 'GA & J&K UT', 'Geography', 'World Straits', JA_SI_CO, 1, 'Ten-Degree, Gibraltar, Malacca, Bosporus & Hormuz.', { tier: 2 }),
  mkTopic('tri_g_wld_canals', 'GA & J&K UT', 'Geography', 'Major Canals', JA_SI_CO, 1, 'Kiel, Suez & Panama canals.', { tier: 2 }),
  mkTopic('tri_g_ind_borders', 'GA & J&K UT', 'Geography', 'International Borders', JA_SI_CO, 1, 'Radcliffe, McMahon, Durand, Palk Strait; longest border (Bangladesh).', { tier: 2 }),
  mkTopic('tri_g_ind_monsoon', 'GA & J&K UT', 'Geography', 'Indian Monsoon', JA_SI_CO, 1, 'SW vs NE monsoon, orographic/frontal/convectional rain, El Nino/La Nina & IOD.'),
  mkTopic('tri_g_ind_soils', 'GA & J&K UT', 'Geography', 'Soils of India', JA_SI_CO, 1, 'Alluvial (Khadar/Bhangar), Black/Regur (cotton), Red, Laterite & Mountain soils.'),
  mkTopic('tri_g_ind_crops', 'GA & J&K UT', 'Geography', 'Major Crops of India', JA_SI_CO, 1, 'Kharif vs Rabi vs Zaid; Jowar, Bajra, Ragi, Kangni (Foxtail millet) & leading states.'),
  mkTopic('tri_g_geo_koppen', 'GA & J&K UT', 'Geography', 'Köppen Climate Taxonomy', JA_SI_CO, 1, 'Af (evergreen), Am (monsoon), Aw (savanna), BWh (hot desert).'),
  mkTopic('tri_g_geo_census', 'GA & J&K UT', 'Geography', 'Census Act & Milestones', JA_SI_CO, 1, 'Census Act 1948, Home Ministry, Union List, 1951 first post-indep census.'),
  mkTopic('tri_g_geo_demog', 'GA & J&K UT', 'Geography', 'Demographic Dividend & Winter', JA_SI_CO, 1, 'Population pyramids, literacy, sex ratio & demographic transitions.'),

  // Economy & International Bodies
  mkTopic('tri_g_econ_gdp', 'GA & J&K UT', 'Economy & Static', 'GDP, GNP & National Income', SI_CO, 1, 'GDP/GNP/NNP, Fixed Capital & HDI basics.'),
  mkTopic('tri_g_econ_infl', 'GA & J&K UT', 'Economy & Static', 'Inflation (CPI & WPI)', SI_CO, 1, 'Inflation types, CPI vs WPI & banking basics.'),
  mkTopic('tri_g_econ_def', 'GA & J&K UT', 'Economy & Static', 'Fiscal, Revenue & Primary Deficits', SI_CO, 1, 'Budget deficit formulas vs CAD (BoP).'),
  mkTopic('tri_g_econ_bills', 'GA & J&K UT', 'Economy & Static', 'Money Bill vs Finance Bill (Art 110)', SI_CO, 1, 'Speaker certification & passage procedure.'),
  mkTopic('tri_g_econ_schemes', 'GA & J&K UT', 'Economy & Static', 'Government Schemes', SI_CO, 1, 'Atal Innovation Mission (NITI Aayog), Aspirational Districts/Blocks, PMKSY & PM-JANMAN.'),
  mkTopic('tri_g_un_org', 'GA & J&K UT', 'Economy & Static', 'UN Principal Organs', SI_CO, 1, '6 principal organs; Trusteeship Council suspended 1994.', { tier: 2 }),
  mkTopic('tri_g_un_hq', 'GA & J&K UT', 'Economy & Static', 'UN Agencies & Headquarters', SI_CO, 1, 'UNESCO, WHO, IMF, WTO & ILO headquarters.', { tier: 2 }),
  mkTopic('tri_g_saarc', 'GA & J&K UT', 'Economy & Static', 'SAARC & BIMSTEC', SI_CO, 1, 'Members, founding years & HQ (Kathmandu).', { tier: 2 }),
  mkTopic('tri_g_asean', 'GA & J&K UT', 'Economy & Static', 'ASEAN, BRICS & G20', SI_CO, 1, 'Members, HQ (Jakarta) & summits.', { tier: 2 }),
  mkTopic('tri_g_static_awd', 'GA & J&K UT', 'Economy & Static', 'Awards & Honours', SI_CO, 1, 'Bharat Ratna, Padma & Nobel prizes.', { tier: 2 }),
  mkTopic('tri_g_static_spt', 'GA & J&K UT', 'Economy & Static', 'Sports Trophies & Terms', SI_CO, 1, 'National/international trophies, events & sports terminology.', { tier: 2 }),
  mkTopic('tri_g_static_cap', 'GA & J&K UT', 'Economy & Static', 'World Capitals & Currencies', SI_CO, 1, 'High-yield countries, capitals & currencies.', { tier: 2 }),

  // Science, Environment & ISRO
  mkTopic('tri_g_sci_units', 'GA & J&K UT', 'Science & ISRO', 'Physics — SI Units & Laws', SI_CO, 1, 'SI units pair-matching & motion/force basics.'),
  mkTopic('tri_g_sci_opt', 'GA & J&K UT', 'Science & ISRO', 'Physics — Optics & Mirrors', SI_CO, 1, 'Concave/convex mirrors, lenses & defects of vision.'),
  mkTopic('tri_g_sci_heat', 'GA & J&K UT', 'Science & ISRO', 'Physics — Properties of Matter', SI_CO, 1, 'Surface tension, water density max at 4°C & boiling point at altitude.'),
  mkTopic('tri_g_sci_chem_f', 'GA & J&K UT', 'Science & ISRO', 'Chemistry — Common Formulas', SI_CO, 1, 'Blue vitriol CuSO4; Plaster of Paris CaSO4·1/2H2O; AgI artificial rain.'),
  mkTopic('tri_g_sci_chem_r', 'GA & J&K UT', 'Science & ISRO', 'Chemistry — Metals & Reactions', SI_CO, 1, 'Tin vs zinc food-can coating; physical vs chemical change.'),
  mkTopic('tri_g_sci_vit', 'GA & J&K UT', 'Science & ISRO', 'Biology — Vitamins & Deficiencies', SI_CO, 1, 'Vitamin chemical names & deficiencies (Rickets vs Osteomalacia).'),
  mkTopic('tri_g_sci_dis', 'GA & J&K UT', 'Science & ISRO', 'Biology — Human Diseases', SI_CO, 1, 'Kala-Azar, Rabies, Mumps→salivary glands, chlorophyll Mg2+ & oxalate stones.'),
  mkTopic('tri_g_sci_eco', 'GA & J&K UT', 'Science & ISRO', 'Food Chains & Ecosystems', SI_CO, 1, 'Biological community & saprophytic food chain.', { tier: 2 }),
  mkTopic('tri_g_sci_bio_div', 'GA & J&K UT', 'Science & ISRO', 'Biodiversity & Conservation', SI_CO, 1, 'Biodiversity loss causes, hotspots & in-situ/ex-situ.', { tier: 2 }),
  mkTopic('tri_g_sci_isro', 'GA & J&K UT', 'Science & ISRO', 'ISRO Missions & Space Tech', JA_SI_CO, 1, 'Aditya-L1 (Sun), XPoSat, NISAR & Gaganyaan.'),

  // Banking Only (BA)
  mkTopic('tri_g_bank_mon', 'GA & J&K UT', 'Banking & Financial (BA)', 'RBI Monetary Tools (SDF, VRRR)', BA_ONLY, 1, 'Repo, SDF/VRRR liquidity tools & NDS-OM platform.', { tier: 2 }),
  mkTopic('tri_g_bank_psl', 'GA & J&K UT', 'Banking & Financial (BA)', 'PSL, Basel III & PCA Norms', BA_ONLY, 1, 'DEA Fund, PSL sub-targets, CRAR & PCA thresholds.', { tier: 2 }),
  mkTopic('tri_g_bank_circ', 'GA & J&K UT', 'Banking & Financial (BA)', '6-Month RBI Circulars', BA_ONLY, 1, '[2026] Recent RBI digital & regulatory circulars.', { tier: 2 }),
  mkTopic('tri_g_bank_jkbank', 'GA & J&K UT', 'Banking & Financial (BA)', 'J&K Bank Profile & Local Banking', BA_ONLY, 1, 'Founded 1 Oct 1938 (Srinagar); JKGB amalgamated 1 May 2025; S.O. 176 (2024).', { tier: 2 }),

  // Current Affairs
  mkTopic('tri_g_ca_jk', 'GA & J&K UT', 'Current Affairs', 'J&K UT Current Affairs', ALL4, 1, 'Monthly J&K UT news, appointments & local initiatives.', { tier: 2 }),
  mkTopic('tri_g_ca_nat', 'GA & J&K UT', 'Current Affairs', 'National Current Affairs & Indexes', ALL4, 1, 'Defence, indexes, summits & major national appointments.', { tier: 2 }),

  // ── D. Reasoning (34 single-line atomic subtopics) ──
  mkTopic('rs_syllogism', 'Reasoning', 'JKSSB Core', 'Syllogism', ALL4, 2, 'All/Some/No/Some Not, possibility & either-or cases.'),
  mkTopic('rs_inequalities', 'Reasoning', 'JKSSB Core', 'Inequalities', ALL4, 1, 'Direct comparison & either-or cases.'),
  mkTopic('rs_coded_ineq', 'Reasoning', 'JKSSB Core', 'Coded Inequalities', JA_SI_BA, 1, '[2026] Symbol decoding & chain reduction.'),
  mkTopic('rs_stmt_conc', 'Reasoning', 'JKSSB Core', 'Statements & Conclusions', JA_SI_CO, 1, 'Strict deduction without outside assumptions.'),
  mkTopic('rs_stmt_assump', 'Reasoning', 'JKSSB Core', 'Statements & Assumptions', JA_SI_CO, 1, 'Implicit assumptions strictly tied to statement.'),
  mkTopic('rs_crit_arg', 'Reasoning', 'JKSSB Core', 'Strong & Weak Arguments', SI_ONLY, 1, 'Relevance, practicality & direct causal link.'),
  mkTopic('rs_crit_coa', 'Reasoning', 'JKSSB Core', 'Course of Action', SI_ONLY, 1, 'Balanced administrative actions solving root issue.'),
  mkTopic('rs_alpha_ser', 'Reasoning', 'JKSSB Core', 'Alphanumeric Series', ALL4, 1, 'Position counts, left/right shifts & element skips.'),
  mkTopic('rs_num_ser', 'Reasoning', 'JKSSB Core', 'Number & Letter Series', ALL4, 1, 'Difference, alternate & alphabet-gap patterns.'),
  mkTopic('rs_coding', 'Reasoning', 'JKSSB Core', 'Coding–Decoding', ALL4, 1, 'Letter shifting, substitution & Chinese coding.'),
  mkTopic('rs_blood', 'Reasoning', 'JKSSB Core', 'Blood Relations', ALL4, 1, 'Family tree & coded blood relation traps.'),
  mkTopic('rs_direction', 'Reasoning', 'JKSSB Core', 'Direction & Distance', ALL4, 1, 'Pythagoras shortest path & shadow questions.'),
  mkTopic('rs_order', 'Reasoning', 'JKSSB Core', 'Order & Ranking', ALL4, 1, 'Total = L + R − 1; minimum/maximum overlap cases.'),
  mkTopic('rs_venn', 'Reasoning', 'JKSSB Core', 'Venn Diagrams', JA_SI_CO, 1, 'Logical containment & counted-set intersections.'),
  mkTopic('rs_seat_lin', 'Reasoning', 'JKSSB Core', 'Linear Seating', ALL4, 1, 'Single-row north/south facing anchors.'),
  mkTopic('rs_seat_circ', 'Reasoning', 'JKSSB Core', 'Circular Seating', ALL4, 1, 'Inside/outside facing & left/right anchor rules.'),
  mkTopic('rs_paper_fold', 'Reasoning', 'JKSSB Core', 'Paper Folding & Cutting', SI_CO, 1, '[2026] Unfolding mirror symmetry checks.'),
  mkTopic('rs_mirror', 'Reasoning', 'JKSSB Core', 'Mirror Images', SI_CO, 1, '[2026] Lateral inversion rules.'),
  mkTopic('rs_water', 'Reasoning', 'JKSSB Core', 'Water Images', SI_CO, 1, '[2026] Vertical inversion rules.'),
  mkTopic('rs_embedded', 'Reasoning', 'JKSSB Core', 'Embedded Figures', SI_CO, 1, '[2026] Rotation disallowed unless stated.'),
  mkTopic('rs_dice', 'Reasoning', 'JKSSB Core', 'Dice', SI_CO, 1, '[2026] Common face clockwise rule & open-dice nets.'),
  mkTopic('rs_cubes', 'Reasoning', 'JKSSB Core', 'Cubes & Cuboids', SI_CO, 1, '[2026] Painted face cuts (0/1/2/3 sides painted).'),
  mkTopic('rs_si_indexing', 'Reasoning', 'JKSSB Core', 'Address & Code Matching', SI_ONLY, 1, 'Official JKP SI Sec A: address/date/city/centre-code matching.', { tier: 2 }),
  mkTopic('rs_si_ei', 'Reasoning', 'JKSSB Core', 'Emotional Intelligence', SI_ONLY, 1, 'Self-awareness, empathy & active listening.', { tier: 2 }),
  mkTopic('rs_si_social', 'Reasoning', 'JKSSB Core', 'Social Intelligence & Ethics', SI_ONLY, 1, 'Non-verbal cues, conflict resolution & ethical policing.', { tier: 2 }),
  mkTopic('rs_floor_only', 'Reasoning', 'Bank Only', 'Floor-Based Puzzles', BA_ONLY, 1, 'Single-variable vertical floor ordering.', { tier: 3 }),
  mkTopic('rs_floor_flat', 'Reasoning', 'Bank Only', 'Floor & Flat Puzzles', BA_ONLY, 1, 'Multi-variable floor/flat grid.', { tier: 3 }),
  mkTopic('rs_box_only', 'Reasoning', 'Bank Only', 'Box Puzzles', BA_ONLY, 1, 'Unnumbered vertical stack puzzles.', { tier: 3 }),
  mkTopic('rs_box_sched', 'Reasoning', 'Bank Only', 'Day & Month Scheduling Puzzles', BA_ONLY, 1, 'Day/month/year slot scheduling grids.', { tier: 3 }),
  mkTopic('rs_seat_par', 'Reasoning', 'Bank Only', 'Parallel Row Seating', BA_ONLY, 1, 'Two facing rows (north vs south).', { tier: 3 }),
  mkTopic('rs_seat_sq', 'Reasoning', 'Bank Only', 'Square Seating', BA_ONLY, 1, 'Corner vs middle side facing.', { tier: 3 }),
  mkTopic('rs_uncertain_seat', 'Reasoning', 'Bank Only', 'Uncertain Linear Seating', BA_ONLY, 1, '[2026] Variable-length rows; count from fixed anchors.', { tier: 3 }),
  mkTopic('rs_data_suff', 'Reasoning', 'Bank Only', 'Data Sufficiency', BA_ONLY, 2, '[2026] 2-statement & 3-statement puzzle DS (IBPS Mains).', { tier: 3 }),
  mkTopic('rs_machine_io', 'Reasoning', 'Bank Only', 'Machine Input-Output', BA_ONLY, 2, '[2026] Word + number shifting & coded step rules.', { tier: 3 }),

  // ── E. Quant & Maths (42 single-line atomic subtopics) ──
  mkTopic('tri_q_simp', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Simplification (VBODMAS)', ALL4, 1, 'VBODMAS, fractions, squares & cubes.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_approx', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Approximation', ALL4, 1, 'Rapid rounding & mental estimation.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_num_div', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Divisibility & Unit Digit', JA_SI_CO, 1, 'Divisibility tests, cyclicity & unit digit.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_num_hcf', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Remainders, LCM & HCF', JA_SI_CO, 1, 'Remainder theorem, HCF/LCM word problems.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_series', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Number Series', ALL4, 2, 'Missing & wrong number series patterns.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pct', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Percentage', ALL4, 2, 'Fraction equivalents, successive % & population.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pl', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Profit & Loss', ALL4, 2, 'CP/SP ratios, dishonest dealer & false weight.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_discount', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Discount', JA_SI_CO, 1, 'MP/CP relation & successive discounts.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_ratio', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Ratio & Proportion', ALL4, 2, 'Mean/third/fourth proportional & coins.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_partner', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Partnership', JA_SI_BA, 1, 'Capital × time profit sharing.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_avg', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Averages', ALL4, 1, 'Deviation method & weighted average.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_ages', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Problems on Ages', ALL4, 1, 'Age difference invariance & ratio shift.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_mix', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Mixture & Alligation', JA_SI_BA, 2, 'Replacement formula & weighted mean.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_si', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Simple Interest', ALL4, 1, 'PRT/100, instalments & rate doubling.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_ci', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Compound Interest', ALL4, 1, 'CI-SI difference & effective rate tree.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_tw', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Time & Work', ALL4, 2, 'LCM efficiency, alternate days & MDH.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_pipes', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Pipes & Cisterns', JA_SI_BA, 1, 'Negative outlet efficiency & tank filling.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_tsd', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Time, Speed & Distance', ALL4, 2, 'Relative speed, average speed & races.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_trains', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Problems on Trains', ALL4, 1, 'Train crossing poles, platforms & opposite trains.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_boats', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Boats & Streams', ALL4, 1, 'Upstream/downstream speed & still water.', { mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_di_tables', 'Quant & Maths', 'Arithmetic (Maths Hero)', 'Data Interpretation Tables', ALL4, 2, 'Table, bar & pie percentage/ratio speed sets.', { mathsHeroStatus: 'COVERED' }),

  // JKP SI Advance Maths (BEYOND Maths Hero)
  mkTopic('tri_si_adv_alg_id', 'Quant & Maths', 'JKP SI Advance Maths', 'Algebraic Identities', SI_ONLY, 1, 'Identities, factorisation & reciprocal forms.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_surds', 'Quant & Maths', 'JKP SI Advance Maths', 'Surds & Indices', SI_ONLY, 1, 'Rationalization, laws of indices & comparison.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_lin_eq', 'Quant & Maths', 'JKP SI Advance Maths', 'Linear Equations', SI_ONLY, 1, 'Unique, infinite & no solution conditions.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_coord', 'Quant & Maths', 'JKP SI Advance Maths', 'Coordinate Geometry (Lines & Slopes)', SI_ONLY, 1, '[2026] Slopes, intercepts & distance formula.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_ineq_edge', 'Quant & Maths', 'JKP SI Advance Maths', 'Inequality Edge Cases', SI_ONLY, 1, '[2026] Sign flip on negative multiply/divide & quadratic regions.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_tri_cong', 'Quant & Maths', 'JKP SI Advance Maths', 'Triangles (Congruence & Similarity)', SI_ONLY, 1, 'SSS/SAS/AAS, similarity ratios & Pythagoras.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_tri_ctr', 'Quant & Maths', 'JKP SI Advance Maths', 'Triangle Centres', SI_ONLY, 1, 'Centroid, incenter, circumcenter & orthocenter.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_cir_chd', 'Quant & Maths', 'JKP SI Advance Maths', 'Circle Chords & Angles', SI_ONLY, 1, 'Chord properties, central vs inscribed angles.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_cir_tan', 'Quant & Maths', 'JKP SI Advance Maths', 'Circle Tangents', SI_ONLY, 1, 'Alternate segment & common tangents.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_mensuration_2d', 'Quant & Maths', 'JKP SI Advance Maths', 'Mensuration 2D', SI_ONLY, 2, 'Area/perimeter of triangles, quads & sectors.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_mensuration_3d', 'Quant & Maths', 'JKP SI Advance Maths', 'Mensuration 3D', SI_ONLY, 2, 'Cylinder, cone, sphere, frustum & melting.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_trig_id', 'Quant & Maths', 'JKP SI Advance Maths', 'Trigonometric Identities', SI_ONLY, 1, 'Ratios, complementary angles & identities.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_heights', 'Quant & Maths', 'JKP SI Advance Maths', 'Heights & Distances', SI_ONLY, 1, 'Angle of elevation & depression.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_mmm', 'Quant & Maths', 'JKP SI Advance Maths', 'Mean, Median & Mode', SI_ONLY, 1, 'Central tendency & empirical relation.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_var_sd', 'Quant & Maths', 'JKP SI Advance Maths', 'Variance & Standard Deviation', SI_ONLY, 1, 'Range, variance & SD calculations.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_pnc', 'Quant & Maths', 'JKP SI Advance Maths', 'Permutation & Combination', SI_ONLY, 1, 'nPr, nCr & arrangement traps.', { mathsHeroStatus: 'BEYOND_MH' }),
  mkTopic('tri_si_adv_prob', 'Quant & Maths', 'JKP SI Advance Maths', 'Probability', SI_ONLY, 1, 'Coins, dice, balls & card probability.', { mathsHeroStatus: 'BEYOND_MH' }),

  // Bank Only Quant
  mkTopic('tri_q_bank_caselet', 'Quant & Maths', 'Bank Only', 'Caselet DI', BA_ONLY, 2, 'Bank Prelims Venn/paragraph data sets.', { tier: 3, mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_bank_quad', 'Quant & Maths', 'Bank Only', 'Quadratic Root Comparison', BA_ONLY, 1, 'Sign-table root comparison; x^2=16 (±4) vs √16 (+4).', { tier: 3, mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_bank_ds', 'Quant & Maths', 'Bank Only', 'Quant Data Sufficiency', BA_ONLY, 1, '[2026] 2-statement arithmetic DS (IBPS Mains).', { tier: 3, mathsHeroStatus: 'COVERED' }),
  mkTopic('tri_q_bank_q1q2', 'Quant & Maths', 'Bank Only', 'Quantity I vs Quantity II', BA_ONLY, 1, '[2026] Compare calculated quantities (IBPS Mains).', { tier: 3, mathsHeroStatus: 'COVERED' }),
];

/**
 * Maps legacy bundled tri-exam topic IDs -> their pure atomic topic IDs
 * so completed history carries over safely without deleting past progress.
 */
export const LEGACY_TRI_TOPIC_MAP: Record<string, readonly string[]> = {
  // Computers splits
  tri_c_cpu_pipe: ['tri_c_cpu_regs', 'tri_c_cpu_hazards'],
  tri_c_bin_bcd: ['tri_c_num_conv', 'tri_c_twos_comp', 'tri_c_bcd_codes'],
  tri_c_mem_os: ['tri_c_mem_cache', 'tri_c_mem_sec', 'tri_c_mem_virt'],
  tri_c_hardware_ports: ['tri_c_hw_dma', 'tri_c_hw_conn'],
  tri_c_io_devices: ['tri_c_io_in', 'tri_c_io_out'],
  tri_c_os_deadlock: ['tri_c_os_func', 'tri_c_os_dead', 'tri_c_os_win'],
  tri_c_excel_refs: ['tri_c_xl_ref', 'tri_c_xl_form', 'tri_c_xl_short'],
  tri_c_word_access: ['tri_c_wd_fmt', 'tri_c_wd_sec', 'tri_c_wd_mail'],
  tri_c_ms_access: ['tri_c_db_keys', 'tri_c_db_access'],
  tri_c_ppt_panes: ['tri_c_ppt_master', 'tri_c_ppt_keys'],
  tri_c_net_l2: ['tri_c_net_osi', 'tri_c_net_dev', 'tri_c_net_topo'],
  tri_c_cyber: ['tri_c_sec_mal', 'tri_c_sec_crypt'],
  tri_c_internet_ipv6: ['tri_c_int_ip', 'tri_c_int_http'],
  tri_c_email_protocols: ['tri_c_email_proto'],
  tri_c_cloud_iaas: ['tri_c_cloud_models'],

  // English splits
  tri_e_art_pro_mod: ['tri_e_articles', 'tri_e_determiners'],
  tri_e_prep_tense: ['tri_e_prep_time', 'tri_e_prep_fixed'],
  tri_e_tenses: ['tri_e_tense_core', 'tri_e_tense_cond'],
  tri_e_clause_punct: ['tri_e_clauses', 'tri_e_conj'],
  tri_e_err_spot: ['tri_e_err_core', 'tri_e_sent_imp'],
  tri_e_syn_ant: ['tri_e_syn', 'tri_e_ant'],
  tri_e_idioms_phrases: ['tri_e_idioms', 'tri_e_phrasal'],

  // GA & J&K UT splits
  tri_g_jk_dogra: ['tri_g_jk_lahore', 'tri_g_jk_amritsar', 'tri_g_jk_bhairowal'],
  tri_g_jk_crafts: ['tri_g_jk_textiles', 'tri_g_jk_arts'],
  tri_g_jk_festivals: ['tri_g_jk_dances', 'tri_g_jk_fairs'],
  tri_g_jk_places: ['tri_g_jk_forts', 'tri_g_jk_gardens'],
  tri_g_jk_physio: ['tri_g_jk_mtns_n', 'tri_g_jk_mtns_s', 'tri_g_jk_karewas'],
  tri_g_jk_crops: ['tri_g_jk_crops_soil'],
  tri_g_jk_transport: ['tri_g_jk_tunnels', 'tri_g_jk_rail'],
  tri_g_jk_reorg: ['tri_g_jk_reorg_str', 'tri_g_jk_reorg_sec'],
  tri_g_ind_cult: ['tri_g_ind_unesco', 'tri_g_ind_monum', 'tri_g_ind_books'],
  tri_g_ind_freedom: ['tri_g_ind_1916_22', 'tri_g_ind_1930_42'],
  tri_g_ind_const: ['tri_g_ind_const_as', 'tri_g_ind_fr', 'tri_g_ind_dpsp'],
  tri_g_ind_art: ['tri_g_ind_art', 'tri_g_ind_amend'],
  tri_g_ind_73rd: ['tri_g_ind_73rd', 'tri_g_ind_gov_forms'],
  tri_g_geo_mtns: ['tri_g_geo_ind_mtn', 'tri_g_geo_wld_mtn'],
  tri_g_ind_rivers: ['tri_g_ind_riv_him', 'tri_g_ind_riv_pen'],
  tri_g_world_straits: ['tri_g_wld_straits', 'tri_g_wld_canals'],
  tri_g_geo_census: ['tri_g_geo_census', 'tri_g_geo_demog'],
  tri_g_econ_basics: ['tri_g_econ_gdp', 'tri_g_econ_infl'],
  tri_g_econ_deficits_only: ['tri_g_econ_def', 'tri_g_econ_bills'],
  tri_g_un_bodies: ['tri_g_un_org', 'tri_g_un_hq'],
  tri_g_saarc_asean: ['tri_g_saarc', 'tri_g_asean'],
  tri_g_static_misc: ['tri_g_static_awd', 'tri_g_static_spt', 'tri_g_static_cap'],
  tri_g_sci_everyday: ['tri_g_sci_units', 'tri_g_sci_opt', 'tri_g_sci_heat'],
  tri_g_sci_chem: ['tri_g_sci_chem_f', 'tri_g_sci_chem_r'],
  tri_g_sci_bio: ['tri_g_sci_vit', 'tri_g_sci_dis'],
  tri_g_sci_env: ['tri_g_sci_eco', 'tri_g_sci_bio_div'],
  tri_g_bank_rbi: ['tri_g_bank_mon', 'tri_g_bank_psl', 'tri_g_bank_circ'],
  tri_g_ca_digest: ['tri_g_ca_jk', 'tri_g_ca_nat'],

  // Reasoning splits
  rs_statements: ['rs_stmt_conc', 'rs_stmt_assump'],
  rs_critical: ['rs_crit_arg', 'rs_crit_coa'],
  rs_series: ['rs_alpha_ser', 'rs_num_ser'],
  rs_basic_seating: ['rs_seat_lin', 'rs_seat_circ'],
  rs_mirror: ['rs_mirror', 'rs_water'],
  rs_dice: ['rs_dice', 'rs_cubes'],
  rs_floor_flat: ['rs_floor_only', 'rs_floor_flat'],
  rs_box_sched: ['rs_box_only', 'rs_box_sched'],
  rs_complex_seat: ['rs_seat_par', 'rs_seat_sq'],
  rs_si_ei_social: ['rs_si_ei', 'rs_si_social'],

  // Quant & Maths splits
  tri_q_simp: ['tri_q_simp', 'tri_q_approx'],
  tri_q_numsys: ['tri_q_num_div', 'tri_q_num_hcf'],
  tri_q_avg_ages: ['tri_q_avg', 'tri_q_ages'],
  tri_q_trains_boats: ['tri_q_trains', 'tri_q_boats'],
  tri_si_adv_algebra_surds: ['tri_si_adv_alg_id', 'tri_si_adv_surds'],
  tri_si_adv_linear_lines: ['tri_si_adv_lin_eq', 'tri_si_adv_coord'],
  tri_si_adv_geom_triangles: ['tri_si_adv_tri_cong', 'tri_si_adv_tri_ctr'],
  tri_si_adv_geom_circles: ['tri_si_adv_cir_chd', 'tri_si_adv_cir_tan'],
  tri_si_adv_trig_heights: ['tri_si_adv_trig_id', 'tri_si_adv_heights'],
  tri_si_adv_stats_sd: ['tri_si_adv_mmm', 'tri_si_adv_var_sd'],
  tri_si_adv_pnc_prob: ['tri_si_adv_pnc', 'tri_si_adv_prob'],
  tri_q_bank_ds_q1q2: ['tri_q_bank_ds', 'tri_q_bank_q1q2'],

  // Older legacy bundled IDs
  t_math_simp: ['tri_q_simp', 'tri_q_approx'],
  t_math_series: ['tri_q_series'],
  t_math_quad: ['tri_q_bank_quad'],
  t_math_di: ['tri_q_di_tables', 'tri_q_bank_caselet'],
  t_math_numsys: ['tri_q_num_div', 'tri_q_num_hcf'],
  t_math_pct_pl: ['tri_q_pct', 'tri_q_pl', 'tri_q_discount'],
  t_math_ratio_avg: ['tri_q_ratio', 'tri_q_partner', 'tri_q_avg', 'tri_q_ages'],
  t_math_sici: ['tri_q_si', 'tri_q_ci'],
  t_math_tw_tsd: ['tri_q_tw', 'tri_q_pipes', 'tri_q_tsd', 'tri_q_trains', 'tri_q_boats'],
  t_math_mix: ['tri_q_mix'],
  t_math_pnc_prob: ['tri_si_adv_pnc', 'tri_si_adv_prob'],
  tri_si_adv_algebra: ['tri_si_adv_alg_id', 'tri_si_adv_surds'],
  tri_si_adv_geometry: ['tri_si_adv_tri_cong', 'tri_si_adv_tri_ctr', 'tri_si_adv_cir_chd', 'tri_si_adv_cir_tan'],
  tri_si_adv_mensuration: ['tri_si_adv_mensuration_2d', 'tri_si_adv_mensuration_3d'],
  tri_si_adv_trig_stats: ['tri_si_adv_trig_id', 'tri_si_adv_heights', 'tri_si_adv_mmm', 'tri_si_adv_var_sd'],
  t_reas_puzzles: ['rs_floor_only', 'rs_floor_flat', 'rs_box_only', 'rs_box_sched', 'rs_seat_lin', 'rs_seat_circ', 'rs_seat_par', 'rs_seat_sq'],
  t_reas_syl_ineq: ['rs_syllogism', 'rs_inequalities', 'rs_stmt_conc', 'rs_stmt_assump'],
  t_reas_alpha_code: ['rs_alpha_ser', 'rs_num_ser', 'rs_coding'],
  t_reas_dir_blood: ['rs_direction', 'rs_blood', 'rs_order', 'rs_venn'],
  t_reas_analogy_nv: ['rs_paper_fold', 'rs_mirror', 'rs_water', 'rs_embedded', 'rs_dice', 'rs_cubes'],
  t_reas_ei_crit: ['rs_crit_arg', 'rs_crit_coa'],
  t_eng_rc_cloze: ['tri_e_rc', 'tri_e_cloze'],
  t_eng_err_swap: ['tri_e_err_core', 'tri_e_sent_imp', 'tri_e_bank_swap'],
  t_eng_vocab: ['tri_e_syn', 'tri_e_ant', 'tri_e_idioms', 'tri_e_phrasal', 'tri_e_analogies', 'tri_e_one_word', 'tri_e_misspelt', 'tri_e_homonyms'],
  t_eng_grammar: ['tri_e_prep_time', 'tri_e_prep_fixed', 'tri_e_articles', 'tri_e_determiners', 'tri_e_clauses', 'tri_e_conj'],
  t_eng_voice_narr: ['tri_e_voice_narr', 'tri_e_parajumble'],
  t_comp_office: ['tri_c_wd_fmt', 'tri_c_wd_sec', 'tri_c_wd_mail', 'tri_c_xl_ref', 'tri_c_xl_form', 'tri_c_xl_short', 'tri_c_ppt_master', 'tri_c_ppt_keys'],
  t_comp_fund: ['tri_c_cpu_regs', 'tri_c_cpu_hazards', 'tri_c_num_conv', 'tri_c_twos_comp', 'tri_c_bcd_codes', 'tri_c_mem_cache', 'tri_c_mem_sec'],
  t_comp_net_cyber: ['tri_c_net_osi', 'tri_c_net_dev', 'tri_c_net_topo', 'tri_c_sec_mal', 'tri_c_sec_crypt', 'tri_c_int_ip', 'tri_c_int_http', 'tri_c_email_proto'],
  t_comp_os: ['tri_c_os_func', 'tri_c_os_dead', 'tri_c_os_win'],
  t_jk_reorg: ['tri_g_jk_reorg_str', 'tri_g_jk_reorg_sec', 'tri_g_jk_amend23', 'tri_g_jk_pr89'],
  t_jk_hist_geo: ['tri_g_jk_ancient', 'tri_g_jk_medieval', 'tri_g_jk_lahore', 'tri_g_jk_amritsar', 'tri_g_jk_bhairowal', 'tri_g_jk_rivers_only', 'tri_g_jk_lakes'],
  t_gk_india: ['tri_g_ind_unesco', 'tri_g_ind_1916_22', 'tri_g_ind_1930_42', 'tri_g_ind_const_as', 'tri_g_ind_fr', 'tri_g_ind_dpsp', 'tri_g_ind_73rd'],
  t_gk_science: ['tri_g_sci_units', 'tri_g_sci_opt', 'tri_g_sci_heat', 'tri_g_sci_chem_f', 'tri_g_sci_vit', 'tri_g_sci_dis', 'tri_g_sci_isro'],
  t_gk_ca_sports: ['tri_g_un_org', 'tri_g_un_hq', 'tri_g_saarc', 'tri_g_asean', 'tri_g_static_awd', 'tri_g_static_spt', 'tri_g_static_cap'],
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
  'synonyms',
  'antonyms',
  'synonyms & antonyms',
  'idioms & phrases',
  'phrasal verbs',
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
  'excel core formulas (if, countifs)',
  'networking devices (hub, switch, router)',
  'dogra rule & 1846 treaties',
  'physiography & mountain ranges',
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
