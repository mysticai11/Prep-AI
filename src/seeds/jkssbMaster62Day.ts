import { addDays, diffDays } from '../core/time/studyDate';
import type {
  CanonicalTopic,
  DailyTask,
  ExamTopicBinding,
  PlanDaySlot,
  StudyDate,
  SubjectSection,
  WorkspaceProfile,
} from '../types/schema';

export const JKSSB_PROFILE_ID = 'profile_jkssb_ja';

export const JKSSB_PROFILE: WorkspaceProfile = {
  id: JKSSB_PROFILE_ID,
  name: 'JKSSB Junior Assistant',
  shortLabel: 'JKSSB JA',
  mode: 'EXAM_TARGET',
  templateId: 'JKSSB_JA',
  createdAtMs: Date.UTC(2026, 11, 24),
  dayRolloverHour: 4,
  startDate: '2026-12-25',
  targetDate: '2027-02-24',
  horizonDays: 62,
  isMaintenanceMode: false,
  peakStartDate: '2027-01-11',
  dailyMinutes: {
    floor: 240,
    peak: 360,
    maintenance: 90,
    maxCatchUpExtra: 45,
  },
  activeTiers: {
    COMP: ['T1', 'T2', 'T3'],
    MATH: ['T1', 'T2'],
    REAS: ['T1'],
    ENG: ['T1', 'T2', 'T3'],
    GK: ['T1', 'T2', 'T3'],
  },
  mockInventory: {
    platformCounts: {
      Testbook: 8,
      Anno: 3,
      Adda247: 6,
    },
    reserveFloor: 3,
  },
  examSpec: {
    totalSelectionMarks: 100,
    writtenMaxMarks: 80,
    totalQuestions: 80,
    durationMinutes: 80,
    marksPerCorrect: 1,
    negativePerWrong: 0.25,
    wrongAnswerCap: 12,
    discardedQuestionRule: 'PRO_RATA',
    categoryCutoffs: {
      OM: 53.35,
      RBA: 50.93,
      'ALC/IB': 50.86,
      OBC: 49.33,
      'ST-2': 47.82,
      EWS: 47.17,
      SC: 46.25,
      'ST-1': 43.46,
    },
    selectedCategory: 'OM',
    attemptOrder: [
      { sectionId: 'sec_jkssb_comp', minutes: 15, label: 'Computers' },
      { sectionId: 'sec_jkssb_eng', minutes: 15, label: 'English' },
      { sectionId: 'sec_jkssb_gk', minutes: 15, label: 'GK & J&K' },
      { sectionId: 'sec_jkssb_math', minutes: 30, label: 'Maths & Reas' },
      { sectionId: 'check', minutes: 5, label: 'Check' },
    ],
    mockPlatforms: ['Testbook', 'Anno', 'Adda247', 'PracticeMock'],
  },
  skillSpec: {
    name: 'Wired USB typing test (NIELIT)',
    maxMarks: 20,
    durationMinutes: 10,
    minQualifyingNetWpm: 35,
    minQualifyingAccuracyPct: 95,
    formula: 'RELATIVE_TO_TOPPER',
    referenceTopperWpm: 93,
    targetNetWpmRange: [45, 50],
  },
  enabledModules: {
    TYPING_SKILL: true,
    MOCK_ANALYTICS: true,
    MISTAKE_NOTEBOOK: true,
    VOCAB_COUNTER: true,
    SPACED_137: true,
    EXAM_TIMER_80M: true,
    MAINTENANCE_MODE: true,
  },
};

export const JKSSB_SECTIONS: SubjectSection[] = [
  {
    id: 'sec_jkssb_comp',
    profileId: JKSSB_PROFILE_ID,
    name: 'Basic Concepts of Computers',
    shortName: 'Computers',
    accentHex: '#0F766E',
    maxMarks: 20,
    targetMarks: 16,
    floorDailyMinutes: 50,
    peakDailyMinutes: 75,
    weeklyTargetMinutes: 350,
    primaryResource: 'Lucent/Arihant Computer + hands-on PC Office',
    order: 1,
  },
  {
    id: 'sec_jkssb_math',
    profileId: JKSSB_PROFILE_ID,
    name: 'Numerical & Reasoning Ability',
    shortName: 'Maths & Reas',
    accentHex: '#2563EB',
    maxMarks: 20,
    targetMarks: 17,
    floorDailyMinutes: 60,
    peakDailyMinutes: 90,
    weeklyTargetMinutes: 420,
    primaryResource: 'Maths Hero (Aashish Arora) + Sachin Modi (PW)',
    order: 2,
  },
  {
    id: 'sec_jkssb_gk',
    profileId: JKSSB_PROFILE_ID,
    name: 'General Awareness (J&K UT)',
    shortName: 'GK & J&K',
    accentHex: '#D97706',
    maxMarks: 20,
    targetMarks: 13,
    floorDailyMinutes: 45,
    peakDailyMinutes: 75,
    weeklyTargetMinutes: 315,
    primaryResource: 'Arihant Know Your State: J&K + Lucent GK',
    order: 3,
  },
  {
    id: 'sec_jkssb_eng',
    profileId: JKSSB_PROFILE_ID,
    name: 'General English',
    shortName: 'English',
    accentHex: '#6366F1',
    maxMarks: 20,
    targetMarks: 15,
    floorDailyMinutes: 35,
    peakDailyMinutes: 60,
    weeklyTargetMinutes: 245,
    primaryResource: 'Neetu Singh Vol 1 + daily editorial words',
    order: 4,
  },
];

interface TopicSeedRow {
  canonicalKey: string;
  subjectCategory: CanonicalTopic['subjectCategory'];
  sectionId: string;
  unitTitle: string;
  title: string;
  tier: 'T1' | 'T2' | 'T3';
  courseFilter: 'KEEP' | 'SKIP' | 'SUPPLEMENT';
  subtopics: string[];
  estimatedMinutes: number;
  pyqQ?: number;
  pyqPapers?: number;
  trend2026?: boolean;
  trendNote?: string;
  resTitle: string;
  resUrl: string;
}

const JKSSB_TOPIC_ROWS: TopicSeedRow[] = [
  // Unit IV — Computers (Highest yield)
  {
    canonicalKey: 'comp_ms_office',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'MS Word, Excel, Access & PowerPoint',
    tier: 'T2',
    courseFilter: 'KEEP',
    subtopics: ['Excel IF / nested IF / COUNTIF / SUMIF', 'VBA macros & AutoSum', 'Slide Master & SmartArt', 'Word Track Changes & shortcuts', 'Access .accdb / .mdb'],
    estimatedMinutes: 180,
    pyqQ: 19,
    pyqPapers: 3,
    trend2026: true,
    trendNote: 'Highest-yield topic overall across 2023, 2024 & 2026.',
    resTitle: 'Sanfoundry Excel & Office MCQs',
    resUrl: 'https://www.sanfoundry.com/ms-excel-questions-answers/',
  },
  {
    canonicalKey: 'comp_fundamentals',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'Computer Fundamentals, CPU & Memory',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['ALU/CU instruction cycle', 'Memory hierarchy (Cache/SRAM/DRAM)', '2s complement overflow', 'Generations & DMA', 'Compilers & interpreters'],
    estimatedMinutes: 120,
    pyqQ: 13,
    pyqPapers: 3,
    resTitle: 'JKPrep Computer Question Bank',
    resUrl: 'https://jkprep.com',
  },
  {
    canonicalKey: 'comp_internet_email',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'Email, Internet, Protocols & Cloud',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Routing & TCP/IP/DNS/HTTP', 'SMTP / POP3 / IMAP & email folders', 'Cloud models (IaaS / PaaS / SaaS)', 'Firewalls & malware'],
    estimatedMinutes: 120,
    pyqQ: 13,
    pyqPapers: 3,
    resTitle: 'GeeksforGeeks Networking Basics',
    resUrl: 'https://www.geeksforgeeks.org/computer-network-tutorials/',
  },
  {
    canonicalKey: 'comp_hardware_software',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'Hardware, Software & Storage',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['System vs application software', 'IC chips & internal hardware', 'Secondary storage devices'],
    estimatedMinutes: 60,
    pyqQ: 6,
    pyqPapers: 3,
    resTitle: 'Testbook Computer Quizzes',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'comp_os',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'Operating Systems (Scheduling & Deadlock)',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Preemptive priority scheduling', 'Priority inheritance (RTOS)', 'Deadlock conditions & recovery', 'Linux kernel & device drivers'],
    estimatedMinutes: 100,
    pyqQ: 5,
    pyqPapers: 3,
    trend2026: true,
    trendNote: 'Major 2026 depth increase toward scheduling & deadlock.',
    resTitle: 'GeeksforGeeks OS Scheduling',
    resUrl: 'https://www.geeksforgeeks.org/cpu-scheduling-in-operating-systems/',
  },
  {
    canonicalKey: 'comp_io_devices',
    subjectCategory: 'COMP',
    sectionId: 'sec_jkssb_comp',
    unitTitle: 'Computers',
    title: 'Input & Output Devices',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Plotter', 'Haptic gloves', 'Graphics tablet & light pen', 'Sound card'],
    estimatedMinutes: 45,
    pyqQ: 3,
    pyqPapers: 2,
    resTitle: 'Adda247 Computer Quiz',
    resUrl: 'https://www.adda247.com',
  },

  // Unit III — Maths & Reasoning (KEEP + explicit SKIP filters)
  {
    canonicalKey: 'math_average',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Average & Weighted Mean',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Consecutive odd/even', 'Weighted average', 'Misread observations & replacement'],
    estimatedMinutes: 90,
    pyqQ: 6,
    pyqPapers: 3,
    resTitle: 'Maths Hero + Testbook Average',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_number_system',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Number System (Divisibility & Trailing Zeros)',
    tier: 'T1',
    courseFilter: 'SUPPLEMENT',
    subtopics: ['Divisibility rules (2,3,4,8,9,11)', 'Unit digits', 'Trailing zeros (2^n * 5^m)'],
    estimatedMinutes: 90,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Testbook Number System Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_percentage',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Percentage & Venn Diagrams',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Fraction-to-% table', 'Successive % change', 'Pass/fail Venn diagrams'],
    estimatedMinutes: 90,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Maths Hero + PracticeMock',
    resUrl: 'https://www.practicemock.com',
  },
  {
    canonicalKey: 'math_profit_loss',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Profit, Loss & Discount',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['CP/SP/MP chains', 'Successive discounts', 'Transport & overhead cost'],
    estimatedMinutes: 90,
    pyqQ: 4,
    pyqPapers: 2,
    resTitle: 'Testbook Profit & Loss Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_ratio_mixtures',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Ratio, Proportion & Mixtures',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Combining ratios', 'Compound ratio', 'Alligation & replacement fraction'],
    estimatedMinutes: 80,
    pyqQ: 3,
    pyqPapers: 2,
    resTitle: 'Maths Hero Ratio Module',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_time_work',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Time & Work',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['LCM method & efficiency', 'Leaving before completion', 'Alternate days'],
    estimatedMinutes: 75,
    pyqQ: 2,
    pyqPapers: 2,
    resTitle: 'Testbook Time & Work Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_sdt',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Speed, Distance, Time & Boats',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['km/h to m/s', 'Fractional speed delay', 'Trains & boats/streams'],
    estimatedMinutes: 75,
    pyqQ: 3,
    pyqPapers: 2,
    resTitle: 'Testbook SDT Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'reas_number_series',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Number & Letter Series',
    tier: 'T1',
    courseFilter: 'SUPPLEMENT',
    subtopics: ['Missing & wrong number term', 'Letter series pattern jumps'],
    estimatedMinutes: 60,
    pyqQ: 7,
    pyqPapers: 3,
    resTitle: 'PracticeMock Series Drill',
    resUrl: 'https://www.practicemock.com',
  },
  {
    canonicalKey: 'reas_direction',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Direction Sense (Angles & Shadows)',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['45/90/135 degree clockwise turns', 'Pythagoras shortest distance', 'Shadow rules'],
    estimatedMinutes: 60,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Sachin Modi PW + Testbook',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'reas_blood_relations',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Blood Relations',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Family tree diagrams', 'Pointing-to-photo clues'],
    estimatedMinutes: 50,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Sachin Modi PW Notes',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'reas_coding_decoding',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Coding-Decoding',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Opposite pairs', 'Reverse order', 'Vowel/positional shift rules'],
    estimatedMinutes: 60,
    pyqQ: 4,
    pyqPapers: 3,
    resTitle: 'Testbook Coding-Decoding Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'reas_statements_syllogism',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Statements, Conclusions & Syllogisms',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Some / All / No Venn diagrams', 'Logical inferences'],
    estimatedMinutes: 60,
    pyqQ: 4,
    pyqPapers: 2,
    resTitle: 'Sachin Modi Syllogisms',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'reas_inequalities',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Maths & Reasoning',
    title: 'Mathematical Reasoning & Inequalities',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['P >= Q > R chains', 'Heads/legs word equations'],
    estimatedMinutes: 50,
    pyqQ: 3,
    pyqPapers: 2,
    resTitle: 'Testbook Inequalities Quiz',
    resUrl: 'https://testbook.com',
  },
  // Explicit SKIP Course Filters (protects study hours!)
  {
    canonicalKey: 'reas_puzzles_seating',
    subjectCategory: 'REAS',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Skipped for JKSSB JA',
    title: 'Seating Arrangements & Floor/Box Puzzles',
    tier: 'T2',
    courseFilter: 'SKIP',
    subtopics: ['Linear/Circular seating', 'Floor/Box/Month puzzles (Needed for J&K Bank)'],
    estimatedMinutes: 180,
    pyqQ: 0,
    pyqPapers: 0,
    resTitle: 'Turn on for J&K Bank BA only',
    resUrl: 'https://www.practicemock.com',
  },
  {
    canonicalKey: 'math_di_caselets',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Skipped for JKSSB JA',
    title: 'Mains Data Interpretation & Caselets',
    tier: 'T2',
    courseFilter: 'SKIP',
    subtopics: ['Tables, bar/line/pie caselets (Needed for Banking)'],
    estimatedMinutes: 180,
    pyqQ: 0,
    pyqPapers: 0,
    resTitle: 'Skip in Maths Hero for JKSSB JA',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'math_quadratic_perm',
    subjectCategory: 'MATH',
    sectionId: 'sec_jkssb_math',
    unitTitle: 'Skipped for JKSSB JA',
    title: 'Quadratic Eq., P&C, Probability & Pipes',
    tier: 'T2',
    courseFilter: 'SKIP',
    subtopics: ['Quadratic roots', 'Permutation/Combination', 'Probability & Pipes/Cisterns'],
    estimatedMinutes: 150,
    pyqQ: 0,
    pyqPapers: 0,
    resTitle: 'Skip in Maths Hero for JKSSB JA',
    resUrl: 'https://testbook.com',
  },

  // Unit II — GK & J&K UT
  {
    canonicalKey: 'gk_jk_geo_culture',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'J&K Geography, Rivers, Lakes & Passes',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Chenab/Jhelum/Tawi', 'Wular/Dal/Manasbal', 'Zojila & Banihal', 'Dachigam & Hangul'],
    estimatedMinutes: 120,
    pyqQ: 7,
    pyqPapers: 3,
    resTitle: 'jkexam.in J&K Geography',
    resUrl: 'https://jkexam.in',
  },
  {
    canonicalKey: 'gk_jk_heritage_dams',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'J&K Culture, Crafts, Mughal Gardens & Dams',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Rouf/Kud/Bhand Pather', 'Kashida & Pashmina', 'Bahu Fort & Gardens', 'Salal/Baglihar/Kiru/Ratle'],
    estimatedMinutes: 120,
    pyqQ: 9,
    pyqPapers: 3,
    resTitle: 'jkprep.com J&K Culture MCQs',
    resUrl: 'https://jkprep.com',
  },
  {
    canonicalKey: 'gk_jk_history_reorg',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'J&K History & Reorganisation Act 2019',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Rajtarangini dynasties', 'Medieval & Dogra rule', 'Treaty of Amritsar 1846', 'Reorg Act 2019 (31 Oct 2019)'],
    estimatedMinutes: 100,
    pyqQ: 3,
    pyqPapers: 3,
    resTitle: 'jkexam.in Reorg Act 2019 Notes',
    resUrl: 'https://jkexam.in',
  },
  {
    canonicalKey: 'gk_india_divisions',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Political & Physical Divisions of India',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Borders & coasts', 'Mountain ranges', '10-degree channel & Indira Col'],
    estimatedMinutes: 90,
    pyqQ: 9,
    pyqPapers: 3,
    resTitle: 'Lucent GK + Testbook Geography',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'gk_current_affairs',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Current Events (National, Intl & J&K)',
    tier: 'T2',
    courseFilter: 'KEEP',
    subtopics: ['Digital Agriculture Mission', 'J&K conservation census', 'Eco-sensitive zones & appointments'],
    estimatedMinutes: 120,
    pyqQ: 6,
    pyqPapers: 2,
    trend2026: true,
    trendNote: 'Asked increasingly as I/II/III multi-statement questions.',
    resTitle: 'Last 12m CA Compilation',
    resUrl: 'https://www.adda247.com',
  },
  {
    canonicalKey: 'gk_freedom_struggle',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Indian Culture, Heritage & Freedom Struggle',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['1857-1947 chronology', 'Satyagrahas', 'Tribal fighters & UNESCO sites'],
    estimatedMinutes: 90,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Lucent Modern History',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'gk_india_rivers_ramsar',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Rivers, Lakes & Ramsar Wetlands of India',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Himalayan vs Peninsular tributaries', 'Chilika/Kolleru/Loktak Ramsar sites'],
    estimatedMinutes: 60,
    pyqQ: 5,
    pyqPapers: 2,
    resTitle: 'Testbook Rivers & Lakes Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'gk_climate_crops_transport',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Climate, Crops & Transport of India',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Koppen climate types', 'Kharif/Rabi/Zaid', 'National Waterways & tunnels'],
    estimatedMinutes: 60,
    pyqQ: 4,
    pyqPapers: 3,
    resTitle: 'Testbook Static GK',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'gk_demography_census',
    subjectCategory: 'GK',
    sectionId: 'sec_jkssb_gk',
    unitTitle: 'GK & J&K UT',
    title: 'Demography & Census 2011',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Population & literacy extremes', 'Demographic dividend'],
    estimatedMinutes: 45,
    pyqQ: 3,
    pyqPapers: 2,
    resTitle: 'Official JKSSB PYQs (jkssb.nic.in)',
    resUrl: 'https://jkssb.nic.in',
  },

  // Unit I — General English
  {
    canonicalKey: 'eng_vocab_synonyms',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Synonyms & Antonyms (Editorial Vocab)',
    tier: 'T2',
    courseFilter: 'KEEP',
    subtopics: ['perspicacious, prolix, cogent, equanimous', 'Daily 10-15 words'],
    estimatedMinutes: 60,
    pyqQ: 7,
    pyqPapers: 3,
    trend2026: true,
    trendNote: 'Sharp 2026 jump toward editorial vocabulary.',
    resTitle: 'Neetu Singh Vol 1 + Daily Deck',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'eng_idioms',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Idioms & Phrases',
    tier: 'T2',
    courseFilter: 'KEEP',
    subtopics: ['Daily 5 idioms in sentence context'],
    estimatedMinutes: 45,
    pyqQ: 7,
    pyqPapers: 3,
    resTitle: 'Testbook Idioms Quiz',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'eng_pronouns',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Pronouns & Agreement',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Personal/relative/reflexive', 'Unambiguous reference'],
    estimatedMinutes: 50,
    pyqQ: 5,
    pyqPapers: 3,
    resTitle: 'Neetu Singh Vol 1',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'eng_jumbles_modals_prep',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Para-jumbles, Modals, Homonyms & Prepositions',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Jumbled sentence links', 'Fixed prepositions', 'Modals & homophones'],
    estimatedMinutes: 90,
    pyqQ: 16,
    pyqPapers: 3,
    resTitle: 'PracticeMock English Drills',
    resUrl: 'https://www.practicemock.com',
  },
  {
    canonicalKey: 'eng_rc_cloze',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Reading Comprehension & Cloze Test',
    tier: 'T3',
    courseFilter: 'KEEP',
    subtopics: ['Skim questions first', 'Context & collocation blanks'],
    estimatedMinutes: 75,
    pyqQ: 8,
    pyqPapers: 1,
    trend2026: true,
    trendNote: 'Started early in Week 2 (1 passage/week before Week 5 push).',
    resTitle: 'PracticeMock RC & Cloze',
    resUrl: 'https://www.practicemock.com',
  },
  {
    canonicalKey: 'eng_articles_punct_voice',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Articles, Punctuation, Voice & Narration',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Zero article rules', 'Semicolons & commas', 'Active/Passive & Direct/Indirect'],
    estimatedMinutes: 90,
    pyqQ: 10,
    pyqPapers: 2,
    resTitle: 'Testbook English Grammar',
    resUrl: 'https://testbook.com',
  },
  {
    canonicalKey: 'eng_editing_clauses',
    subjectCategory: 'ENG',
    sectionId: 'sec_jkssb_eng',
    unitTitle: 'English',
    title: 'Editing, Proofreading & Clauses',
    tier: 'T1',
    courseFilter: 'KEEP',
    subtopics: ['Subject-verb errors', 'Independent vs dependent clauses'],
    estimatedMinutes: 45,
    pyqQ: 2,
    pyqPapers: 1,
    resTitle: 'Adda247 English Quiz',
    resUrl: 'https://www.adda247.com',
  },
];

export function buildJkssbTopicsAndBindings(): {
  canonicalTopics: Record<string, CanonicalTopic>;
  bindings: ExamTopicBinding[];
} {
  const canonicalTopics: Record<string, CanonicalTopic> = {};
  const bindings: ExamTopicBinding[] = [];

  for (const row of JKSSB_TOPIC_ROWS) {
    const cid = `ct_${row.canonicalKey}`;
    canonicalTopics[cid] = {
      id: cid,
      canonicalKey: row.canonicalKey,
      subjectCategory: row.subjectCategory,
      tier: row.tier,
      title: row.title,
      subtopics: row.subtopics,
      status: 'NOT_STARTED',
      confidence: 2,
      totalLoggedMinutes: 0,
    };

    bindings.push({
      id: `bind_jkssb_${row.canonicalKey}`,
      profileId: JKSSB_PROFILE_ID,
      canonicalTopicId: cid,
      sectionId: row.sectionId,
      unitTitle: row.unitTitle,
      courseFilter: row.courseFilter,
      tier: row.tier,
      estimatedMinutes: row.estimatedMinutes,
      pyqStats:
        row.pyqQ !== undefined
          ? {
              totalQuestions: row.pyqQ,
              papersAppeared: row.pyqPapers ?? 0,
              totalPapers: 3,
              trendNote: row.trendNote,
            }
          : undefined,
      trend2026: row.trend2026,
      resources: [
        {
          title: row.resTitle,
          url: row.resUrl,
          kind: row.resUrl.includes('jkssb') ? 'PYQ' : 'PRACTICE',
        },
        {
          title: 'Official JKSSB PYQs (jkssb.nic.in)',
          url: 'https://jkssb.nic.in',
          kind: 'PYQ',
        },
      ],
    });
  }

  return { canonicalTopics, bindings };
}

interface DayPlanSpec {
  date: StudyDate;
  week: number;
  kind: PlanDaySlot['slotKind'];
  target: number;
  wpm?: [number, number];
  gate?: boolean;
  tasks: Array<{
    sec?: string;
    kind: DailyTask['kind'];
    title: string;
    detail: string;
    mins: number;
    anchored?: boolean;
    resLabel?: string;
    resUrl?: string;
    topicKeys?: string[];
  }>;
}

const PRE_AND_MONTH_1_SPECS: DayPlanSpec[] = [
  {
    date: '2026-12-25',
    week: 0,
    kind: 'PRE_START',
    target: 180,
    tasks: [
      { kind: 'PC_COMBO_BLOCK', title: 'Setup syllabus, OMR sheets & wired USB keyboard', detail: 'Download JKSSB PDF, print 5 blank 80-bubble OMR sheets, bookmark Keep chapters in Maths Hero & Sachin Modi PW.', mins: 90, resLabel: 'jkssb.nic.in', resUrl: 'https://jkssb.nic.in' },
      { kind: 'VOCAB_IDIOM', title: 'Start 4-tab Mistake Notebook & accounts', detail: 'Create Testbook, Adda247, PracticeMock & Anno accounts.', mins: 45 },
      { sec: 'sec_jkssb_comp', kind: 'TYPING_DRILL', title: 'Check wired USB keyboard desk setup', detail: '15m comfortable home-row warm-up on wired USB keyboard.', mins: 20, resLabel: 'Monkeytype (10m)', resUrl: 'https://monkeytype.com' },
    ],
  },
  {
    date: '2026-12-26',
    week: 0,
    kind: 'PRE_START',
    target: 160,
    tasks: [
      { sec: 'sec_jkssb_comp', kind: 'FULL_MOCK', title: 'Diagnostic Test: 19 Apr 2026 Official PYQ', detail: '80 minutes on printed OMR with -0.25 negative marking.', mins: 80, anchored: true, resLabel: 'Official PYQ (Anno/Testbook)', resUrl: 'https://testbook.com' },
      { sec: 'sec_jkssb_gk', kind: 'MOCK_REVIEW', title: 'Tag every error (Never Studied / Misread / Guess)', detail: '60-minute calm baseline review inside Scores.', mins: 60 },
      { sec: 'sec_jkssb_comp', kind: 'TYPING_DRILL', title: '15m relaxed typing warm-up', detail: 'Wired USB membrane keyboard.', mins: 15 },
    ],
  },
  {
    date: '2026-12-27',
    week: 0,
    kind: 'PRE_START',
    target: 90,
    tasks: [
      { sec: 'sec_jkssb_comp', kind: 'TYPING_DRILL', title: '10-min Typing Baseline test', detail: 'Log Gross WPM, Net WPM, accuracy % and top 5 error keys.', mins: 30, anchored: true, resLabel: 'Monkeytype', resUrl: 'https://monkeytype.com' },
      { sec: 'sec_jkssb_eng', kind: 'VOCAB_IDIOM', title: 'First 15 editorial words & 5 idioms', detail: 'Start with Apr 2026 words: perspicacious, prolix, cogent, equanimous.', mins: 35, topicKeys: ['eng_vocab_synonyms', 'eng_idioms'] },
    ],
  },
  // Week 1 (28 Dec - 3 Jan)
  {
    date: '2026-12-28',
    week: 1,
    kind: 'STUDY_DAY',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: 'Number System: divisibility rules (2,3,4,8,9,11)', detail: 'Types of numbers + divisibility + 15Q Testbook quiz.', mins: 60, topicKeys: ['math_number_system'] },
      { sec: 'sec_jkssb_comp', kind: 'PC_COMBO_BLOCK', title: 'Computer Basics, CPU cycle & 30m typing', detail: 'Paired PC block: ALU/CU/Registers + wired USB typing drill.', mins: 80, topicKeys: ['comp_fundamentals'] },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'J&K physical divisions', detail: 'Jammu plains, Shivaliks, Pir Panjal & Kashmir Valley.', mins: 45, topicKeys: ['gk_jk_geo_culture'] },
      { sec: 'sec_jkssb_eng', kind: 'STUDY_TOPIC', title: 'Articles + 12 words & 5 idioms', detail: 'a/an/the/zero-article rules + 10Q Testbook quiz.', mins: 35, topicKeys: ['eng_articles_punct_voice'] },
    ],
  },
  {
    date: '2026-12-29',
    week: 1,
    kind: 'STUDY_DAY',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: 'Number System: unit digits & trailing zeros', detail: '2^n * 5^m trailing zeros + 15Q Testbook quiz.', mins: 60, topicKeys: ['math_number_system'] },
      { sec: 'sec_jkssb_comp', kind: 'PC_COMBO_BLOCK', title: 'Memory hierarchy (Cache/RAM/ROM) & 30m typing', detail: 'SRAM/DRAM, bits/bytes/MB + wired USB typing.', mins: 80, topicKeys: ['comp_fundamentals'] },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'J&K Rivers & tributaries', detail: 'Indus, Jhelum, Chenab, Ravi, Tawi, Ujh & Poonch.', mins: 45, topicKeys: ['gk_jk_geo_culture'] },
      { sec: 'sec_jkssb_eng', kind: 'STUDY_TOPIC', title: 'Prepositions + 12 words & 5 idioms', detail: 'Fixed prepositions + at/in/on/by/under.', mins: 35, topicKeys: ['eng_jumbles_modals_prep'] },
    ],
  },
  {
    date: '2026-12-30',
    week: 1,
    kind: 'STUDY_DAY',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: 'Percentage: fraction table & base change', detail: 'Maths Hero core base-change rules.', mins: 60, topicKeys: ['math_percentage'] },
      { sec: 'sec_jkssb_comp', kind: 'PC_COMBO_BLOCK', title: 'Hardware vs Software, DMA & 30m typing', detail: 'System/app/utility software, compilers + typing.', mins: 80, topicKeys: ['comp_hardware_software'] },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'J&K Lakes & districts', detail: 'Wular, Dal, Manasbal, Mansar, Surinsar facts.', mins: 45, topicKeys: ['gk_jk_geo_culture'] },
      { sec: 'sec_jkssb_eng', kind: 'SPEED_SECTIONAL', title: '15m PracticeMock/Testbook sectional + Prepositions', detail: 'Timed speed practice (Wed slot).', mins: 35, topicKeys: ['eng_jumbles_modals_prep'] },
    ],
  },
  {
    date: '2026-12-31',
    week: 1,
    kind: 'STUDY_DAY',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: 'Percentage: successive % & Venn diagrams', detail: '15Q Testbook Percentage quiz right after.', mins: 60, topicKeys: ['math_percentage'] },
      { sec: 'sec_jkssb_comp', kind: 'PC_COMBO_BLOCK', title: 'I/O Devices & 30m typing', detail: 'Plotter, haptic gloves, graphics tablet, light pen, sound card.', mins: 80, topicKeys: ['comp_io_devices'] },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'J&K Mountain Passes & seasons', detail: 'Zojila, Banihal, Pir Ki Gali, Burzil.', mins: 45, topicKeys: ['gk_jk_geo_culture'] },
      { sec: 'sec_jkssb_eng', kind: 'STUDY_TOPIC', title: 'Modals + 12 words & 5 idioms', detail: 'Obligation, necessity & past deduction.', mins: 35, topicKeys: ['eng_jumbles_modals_prep'] },
    ],
  },
  {
    date: '2027-01-01',
    week: 1,
    kind: 'STUDY_DAY',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: 'Number & Letter Series drill', detail: 'Missing & wrong term + 15m PracticeMock speed drill.', mins: 60, topicKeys: ['reas_number_series'] },
      { sec: 'sec_jkssb_comp', kind: 'PC_COMBO_BLOCK', title: 'Week-1 multi-statement revision & 30m typing', detail: 'Match-the-pair traps in Fundamentals & I/O + typing.', mins: 80 },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'J&K Flora, Fauna & National Parks', detail: 'Dachigam, Kishtwar, Kazinag & Hangul.', mins: 45, topicKeys: ['gk_jk_geo_culture'] },
      { sec: 'sec_jkssb_eng', kind: 'STUDY_TOPIC', title: 'Mixed Articles, Prepositions & Modals (30Q)', detail: 'Timed accuracy check.', mins: 35 },
    ],
  },
  {
    date: '2027-01-02',
    week: 1,
    kind: 'SATURDAY_RETEST',
    target: 240,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_comp', kind: 'BLIND_RETEST', title: 'Mistake Practice (45m closed-book)', detail: 'Solve wrong questions without looking. Clears after 2 blind solves.', mins: 45, anchored: true },
      { sec: 'sec_jkssb_math', kind: 'STUDY_TOPIC', title: '20Q mixed Maths & Reasoning (22m timer)', detail: 'Strict 90-second skip rule.', mins: 45 },
      { sec: 'sec_jkssb_gk', kind: 'STUDY_TOPIC', title: 'Revise Week-1 J&K Geo notes + Adda quiz', detail: '60 vocab words & 25 idioms flashcard sweep.', mins: 60 },
      { sec: 'sec_jkssb_comp', kind: 'TYPING_DRILL', title: '30m wired USB typing drill', detail: 'Target 30-32 WPM with >=95% accuracy.', mins: 30 },
    ],
  },
  {
    date: '2027-01-03',
    week: 1,
    kind: 'SUNDAY_MOCK',
    target: 190,
    wpm: [30, 32],
    tasks: [
      { sec: 'sec_jkssb_comp', kind: 'FULL_MOCK', title: 'Full Mock #1 (Testbook Full 1 · 80m OMR)', detail: '15m Comp -> 15m Eng -> 15m GK -> 30m Maths -> 5m Check.', mins: 80, anchored: true, resLabel: 'Testbook', resUrl: 'https://testbook.com' },
      { sec: 'sec_jkssb_gk', kind: 'MOCK_REVIEW', title: '80m error review & save mistakes', detail: 'Check wrong-answer count <= 12.', mins: 80 },
      { sec: 'sec_jkssb_comp', kind: 'TYPING_DRILL', title: '30m wired USB typing drill', detail: 'Keep daily muscle memory unbroken.', mins: 30 },
    ],
  },
];

export function buildJkssbFullSchedule(startDateOverride?: StudyDate): {
  daySlots: PlanDaySlot[];
  tasks: DailyTask[];
} {
  const daySlots: PlanDaySlot[] = [];
  const tasks: DailyTask[] = [];
  let idSeq = 0;

  for (const spec of PRE_AND_MONTH_1_SPECS) {
    daySlots.push({
      date: spec.date,
      profileId: JKSSB_PROFILE_ID,
      weekNumber: spec.week,
      slotKind: spec.kind,
      targetMinutes: spec.target,
      wpmTargetRange: spec.wpm,
      isGateCheckDay: spec.gate,
    });
    for (const t of spec.tasks) {
      tasks.push({
        id: `jkssb_${spec.date}_${++idSeq}`,
        profileId: JKSSB_PROFILE_ID,
        scheduledDate: spec.date,
        sectionId: t.sec,
        topicIds: (t.topicKeys ?? []).map((k) => `ct_${k}`),
        kind: t.kind,
        title: t.title,
        detail: t.detail,
        resourceLabel: t.resLabel,
        resourceUrl: t.resUrl,
        plannedMinutes: t.mins,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: Boolean(t.anchored),
        isCatchUp: false,
      });
    }
  }

  // Weeks 2 through 8 + Taper (4 Jan -> 24 Feb 2027)
  const weekPlans: Array<{
    startDayOffset: number;
    week: number;
    target: number;
    wpm: [number, number];
    themes: Array<{ math: string; comp: string; gk: string; eng: string; test?: string }>;
    sundayMockTitle: string;
    gate?: boolean;
  }> = [
    {
      startDayOffset: 0, // 4 Jan
      week: 2,
      target: 240,
      wpm: [33, 35],
      sundayMockTitle: 'Full Mock #2 (Testbook Full 2 · 80m OMR)',
      themes: [
        { math: 'Profit & Loss: CP/SP & overhead cost', comp: 'MS Word Pt 1 (Hands-on) + 30m typing', gk: 'Ancient Kashmir: Rajtarangini dynasties', eng: 'Pronouns + 12 words & 5 idioms' },
        { math: 'Marked Price & successive discounts', comp: 'MS Word Pt 2 (Track Changes/Mail Merge) + typing', gk: 'Medieval Kashmir: Shah Mir to Mughals', eng: 'Pronoun reference errors + 1 RC passage (early drill)' },
        { math: 'P&L mixed timed drill (25 Qs)', comp: 'MS PowerPoint (Slide Master/SmartArt) + typing', gk: 'Afghan, Sikh & Dogra rule (1846)', eng: 'Clauses + 20m Testbook sectional', test: '20m MS PPT & Clauses sectional' },
        { math: 'Coding-Decoding Pt 1 (opposite/reverse)', comp: 'Binary/Hex, ASCII & 2s complement + typing', gk: 'J&K Reorganisation Act 2019', eng: 'Punctuation + multi-statement practice' },
        { math: 'Coding-Decoding Pt 2 (vowel rules)', comp: 'Word & PPT statement traps + typing', gk: 'Current Affairs (last 3 months)', eng: 'Mixed Pronouns, Clauses & Punctuation', test: '15m PracticeMock P&L + Coding' },
      ],
    },
    {
      startDayOffset: 7, // 11 Jan
      week: 3,
      target: 300,
      wpm: [36, 38],
      sundayMockTitle: 'Full Mock #3 (Adda247/TB Full 3 · 80m OMR)',
      themes: [
        { math: 'Ratio & Proportion (compound ratio)', comp: 'MS Excel Pt 1 ($A$1 refs, AutoSum) + typing', gk: 'J&K Culture: folk dances & Bhand Pather', eng: 'Active & Passive Voice + 12 words' },
        { math: 'Mixtures & Alligation replacement', comp: 'MS Excel Pt 2 (IF, nested IF, COUNTIF, VBA) + typing', gk: 'J&K Crafts: Kashida, Pashmina, languages', eng: 'Active/Passive practice (25Q)' },
        { math: 'Average Pt 1: weighted & consecutive', comp: 'MS Access (.accdb/.mdb, keys, queries) + typing', gk: 'Mughal Gardens & Bahu Fort', eng: 'Narration (Direct/Indirect) + 1 RC', test: '25Q MS Office sectional' },
        { math: 'Average Pt 2 + Direction Sense Pt 1', comp: 'Excel nested IF/AND hard drill + typing', gk: 'J&K Hydropower Dams (Salal to Uri)', eng: 'Narration interrogative/imperative' },
        { math: 'Direction Sense Pt 2 (45/90/135 angles)', comp: 'Office statement-based drill + typing', gk: 'J&K Tourism + 30m CA', eng: 'Voice + Narration mixed drill', test: '20m PracticeMock speed drill' },
      ],
    },
    {
      startDayOffset: 14, // 18 Jan
      week: 4,
      target: 300,
      wpm: [39, 40],
      gate: true,
      sundayMockTitle: 'Full Mock #4 (Testbook Full 4 · Month-1 Gate Check)',
      themes: [
        { math: 'Time & Work Pt 1 (LCM & efficiency)', comp: 'OS Pt 1: Linux, RTOS & Drivers + typing', gk: 'India Political & Physical Divisions', eng: 'Homonyms & Homophones + 12 words' },
        { math: 'Time & Work Pt 2 (leaving early)', comp: 'OS Pt 2: Preemptive Priority & Deadlock + typing', gk: 'India Hills, Coasts & 10° channel', eng: 'Editing & Proofreading (25Q)' },
        { math: 'Blood Relations (pointing clues)', comp: '30Q mixed OS/Hardware statement drill + typing', gk: 'Important Rivers of India', eng: 'Para-jumbles (15 sets)', test: '15m PracticeMock Blood Rel' },
        { math: 'Math Reasoning & Inequalities (P>=Q)', comp: 'Internet, URL, IP & Email folders + typing', gk: 'Lakes & Ramsar Wetlands of India', eng: 'Mixed Grammar + Para-jumbles' },
        { math: '40Q Month-1 Maths/Reas timed set', comp: 'OS & Fundamentals error sweep + typing', gk: 'Major Tribes + 30m CA', eng: '15m English sectional + 50 idioms', test: 'Subject Tests: Comp + Maths' },
      ],
    },
    {
      startDayOffset: 21, // 25 Jan
      week: 5,
      target: 330,
      wpm: [41, 43],
      sundayMockTitle: 'Full Mock #6 (Testbook Full 5 · 80m OMR)',
      themes: [
        { math: 'Speed, Distance & Time (fractional delay)', comp: 'Networking, TCP/IP, DNS, HTTP + typing', gk: 'Freedom Struggle Pt 1 (1857-1919)', eng: 'Reading Comprehension (2 passages)' },
        { math: 'Boats, Streams & Trains', comp: 'Email SMTP/POP3/IMAP & Firewalls + typing', gk: 'Freedom Struggle Pt 2 (1919-1947)', eng: 'RC + Cloze Test (2 sets)' },
        { math: 'Statements & Conclusions (Anchor PYQ Day)', comp: 'Cloud IaaS/PaaS/SaaS + FULL MOCK #5 (21 Sept 2023 PYQ)', gk: 'UNESCO & Indian Culture', eng: 'Cloze paragraphs + vocab', test: 'FULL MOCK #5 (21 Sept 2023 PYQ)' },
        { math: 'Syllogisms (Venn diagrams)', comp: 'Deep review of Sept 2023 PYQ + typing', gk: 'Demography & Census 2011', eng: 'Review Sept 2023 English' },
        { math: 'Mixed SDT + Syllogisms (25Q)', comp: '30Q Internet/Cloud statement drill + typing', gk: 'J&K Economy & budget', eng: 'Timed RC + Cloze + Para-jumbles', test: '20m PracticeMock speed' },
      ],
    },
    {
      startDayOffset: 28, // 1 Feb
      week: 6,
      target: 330,
      wpm: [44, 45],
      sundayMockTitle: 'Full Mock #8 (Testbook Full 6 · 80m OMR)',
      themes: [
        { math: 'Weak-topic patch #1 (lowest accuracy Maths)', comp: 'DMA, Cache & 2s complement + typing', gk: 'Koppen climate & monsoon', eng: 'Hard editorial Synonyms/Antonyms' },
        { math: 'Weak-topic patch #2 (slowest Reasoning)', comp: '30Q 2026-depth Office statements + typing', gk: 'Crops & National Waterways', eng: 'Grammar error-spotting (30Q)' },
        { math: '20Q mixed Quant+Reas (strict 90s skip)', comp: 'FULL MOCK #7 (25 Aug 2024 Official PYQ)', gk: 'National Missions & Digital Agri', eng: '2 RC + 2 Cloze timed', test: 'FULL MOCK #7 (25 Aug 2024 PYQ)' },
        { math: 'Deep review Aug 2024 PYQ Maths/Reas', comp: 'Deep review Aug 2024 Computer + typing', gk: 'J&K CA: wildlife censuses/zones', eng: 'Review Aug 2024 English' },
        { math: 'Speed drill: Series + Coding + Inequalities', comp: 'IT in Governance & terms + typing', gk: 'Intl summits & appointments', eng: 'Top 100 idioms revision', test: '20m PracticeMock Quant + Eng' },
      ],
    },
    {
      startDayOffset: 35, // 8 Feb
      week: 7,
      target: 330,
      wpm: [46, 48],
      sundayMockTitle: 'Full Mock #11 (Testbook Full 8 · 80m OMR)',
      themes: [
        { math: 'Re-solve wrong Maths/Reas Qs (Mocks #1-#8)', comp: 'Full MS Office shortcut audit + typing', gk: 'Last 6 months CA Pt 1', eng: '15m English sectional' },
        { math: 'Formula & shortcut speed check', comp: '50Q OS + Architecture + Cloud drill + typing', gk: 'Last 6 months CA Pt 2', eng: 'Adda247 GK & J&K sectional' },
        { math: 'RETAKE 19 Apr 2026 Official PYQ (Mock #9)', comp: '80m full post-mortem vs Dec 26 Diagnostic', gk: 'Patch top 2 weak topics', eng: 'Review remaining vocab misses', test: 'FULL MOCK #9 (Apr 2026 Retake)' },
        { math: 'Mixed 20m PracticeMock Quant/Reas', comp: 'Multi-statement & match-pair drill + typing', gk: 'Freedom Struggle & Polity sweep', eng: 'Timed grammar + 2 RC' },
        { math: 'Full Mock #10 (Adda247/TB Full 7 · 80m)', comp: '80m full review (check <=12 wrongs)', gk: 'Update Mistake Notebook', eng: 'Typing 47-48 WPM', test: 'FULL MOCK #10 (80m OMR)' },
      ],
    },
    {
      startDayOffset: 42, // 15 Feb
      week: 8,
      target: 300,
      wpm: [48, 50],
      sundayMockTitle: 'Final Full Mock #14 (10:00 AM exam simulation)',
      themes: [
        { math: 'Rapid Revision Day 1: Formulas', comp: 'Complete Computer short notes + typing', gk: '15m Computer sectional', eng: 'Typing 48+ WPM' },
        { math: 'Full Mock #12 (80m OMR + 80m review)', comp: 'Complete J&K 4-page fact sheet', gk: 'India Geo & Ramsar wetlands', eng: '30m typing', test: 'FULL MOCK #12 (80m OMR)' },
        { math: 'Maths formulas + Reasoning patterns', comp: '20m PracticeMock speed drill + typing', gk: 'English grammar rules', eng: 'Hard vocab list' },
        { math: 'Full Mock #13 (80m OMR + 80m review)', comp: 'Last 12m CA + Census 2011', gk: 'Freedom Struggle chronology', eng: '30m typing', test: 'FULL MOCK #13 (80m OMR)' },
        { math: 'Re-attempt every miss from 2023/24/26 PYQs', comp: 'Lock >=96% typing accuracy', gk: 'Quick fact sheet check', eng: 'Calm revision' },
      ],
    },
  ];

  const startAnchor = new Date(2027, 0, 4, 12, 0, 0);
  const fmt = (d: Date): StudyDate =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` as StudyDate;

  for (const wp of weekPlans) {
    for (let i = 0; i < 5; i++) {
      const dt = new Date(startAnchor);
      dt.setDate(startAnchor.getDate() + wp.startDayOffset + i);
      const dateStr = fmt(dt);
      const th = wp.themes[i];
      daySlots.push({
        date: dateStr,
        profileId: JKSSB_PROFILE_ID,
        weekNumber: wp.week,
        slotKind: 'STUDY_DAY',
        targetMinutes: wp.target,
        wpmTargetRange: wp.wpm,
      });
      tasks.push(
        {
          id: `jkssb_${dateStr}_${++idSeq}`,
          profileId: JKSSB_PROFILE_ID,
          scheduledDate: dateStr,
          sectionId: 'sec_jkssb_math',
          topicIds: [],
          kind: th.test?.includes('FULL MOCK') ? 'FULL_MOCK' : 'STUDY_TOPIC',
          title: th.math,
          detail: '60m focused practice + 15Q topic quiz (90s skip rule).',
          plannedMinutes: 60,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: Boolean(th.test?.includes('FULL MOCK')),
          isCatchUp: false,
        },
        {
          id: `jkssb_${dateStr}_${++idSeq}`,
          profileId: JKSSB_PROFILE_ID,
          scheduledDate: dateStr,
          sectionId: 'sec_jkssb_comp',
          topicIds: [],
          kind: 'PC_COMBO_BLOCK',
          title: th.comp,
          detail: '45m hands-on PC / concept notes + 30m wired USB typing.',
          plannedMinutes: 75,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: false,
          isCatchUp: false,
        },
        {
          id: `jkssb_${dateStr}_${++idSeq}`,
          profileId: JKSSB_PROFILE_ID,
          scheduledDate: dateStr,
          sectionId: 'sec_jkssb_gk',
          topicIds: [],
          kind: 'STUDY_TOPIC',
          title: th.gk,
          detail: '50m active notes + 10Q quick recall check.',
          plannedMinutes: 50,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: false,
          isCatchUp: false,
        },
        {
          id: `jkssb_${dateStr}_${++idSeq}`,
          profileId: JKSSB_PROFILE_ID,
          scheduledDate: dateStr,
          sectionId: 'sec_jkssb_eng',
          topicIds: [],
          kind: th.test ? 'SPEED_SECTIONAL' : 'STUDY_TOPIC',
          title: th.eng,
          detail: th.test ?? '30m grammar/RC + 10m editorial vocab & idioms.',
          plannedMinutes: 40,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: false,
          isCatchUp: false,
        },
      );
    }

    // Saturday Mistake Practice
    const sat = new Date(startAnchor);
    sat.setDate(startAnchor.getDate() + wp.startDayOffset + 5);
    const satStr = fmt(sat);
    daySlots.push({
      date: satStr,
      profileId: JKSSB_PROFILE_ID,
      weekNumber: wp.week,
      slotKind: 'SATURDAY_RETEST',
      targetMinutes: wp.target,
      wpmTargetRange: wp.wpm,
    });
    tasks.push({
      id: `jkssb_${satStr}_${++idSeq}`,
      profileId: JKSSB_PROFILE_ID,
      scheduledDate: satStr,
      sectionId: 'sec_jkssb_comp',
      topicIds: [],
      kind: 'BLIND_RETEST',
      title: `Week ${wp.week} Mistake Practice (closed-book)`,
      detail: 'Solve wrong questions without looking. Clears after 2 consecutive blind solves.',
      plannedMinutes: 60,
      loggedMinutes: 0,
      status: 'PENDING',
      isAnchored: true,
      isCatchUp: false,
    });

    // Sunday Full Mock
    const sun = new Date(startAnchor);
    sun.setDate(startAnchor.getDate() + wp.startDayOffset + 6);
    const sunStr = fmt(sun);
    daySlots.push({
      date: sunStr,
      profileId: JKSSB_PROFILE_ID,
      weekNumber: wp.week,
      slotKind: 'SUNDAY_MOCK',
      targetMinutes: 190,
      wpmTargetRange: wp.wpm,
      isGateCheckDay: wp.gate,
    });
    tasks.push({
      id: `jkssb_${sunStr}_${++idSeq}`,
      profileId: JKSSB_PROFILE_ID,
      scheduledDate: sunStr,
      sectionId: 'sec_jkssb_comp',
      topicIds: [],
      kind: 'FULL_MOCK',
      title: wp.sundayMockTitle,
      detail: '80-min printed OMR + 80-min full review. Keep wrong answers <= 12.',
      plannedMinutes: 160,
      loggedMinutes: 0,
      status: 'PENDING',
      isAnchored: true,
      isCatchUp: false,
    });
  }

  // Final Taper Window: 22-24 Feb 2027 (3 days)
  const taperDates: StudyDate[] = ['2027-02-22', '2027-02-23', '2027-02-24'];
  taperDates.forEach((d, idx) => {
    daySlots.push({
      date: d,
      profileId: JKSSB_PROFILE_ID,
      weekNumber: 9,
      slotKind: 'TAPER_DAY',
      targetMinutes: 120,
      wpmTargetRange: [48, 50],
      notes: 'Light review only, zero new topics, 8 hours sleep.',
    });
    tasks.push({
      id: `jkssb_${d}_taper`,
      profileId: JKSSB_PROFILE_ID,
      scheduledDate: d,
      kind: 'REVISION_137',
      topicIds: [],
      title:
        idx === 0
          ? 'Taper Day 1: Formulas, shortcuts & optional light mock'
          : idx === 1
          ? 'Taper Day 2: J&K fact sheet & last 2 months CA'
          : 'Taper Day 3: Final calm glance & 8 hours sleep',
      detail: 'Two relaxed 10m typing runs/day. Switch to 90m Maintenance if exam date slips.',
      plannedMinutes: 90,
      loggedMinutes: 0,
      status: 'PENDING',
      isAnchored: false,
      isCatchUp: false,
    });
  });

  const offsetDays = startDateOverride ? diffDays('2026-12-25', startDateOverride) : 0;
  if (offsetDays === 0) {
    return { daySlots, tasks };
  }

  return {
    daySlots: daySlots.map((slot) => ({
      ...slot,
      date: addDays(slot.date, offsetDays),
    })),
    tasks: tasks.map((task) => ({
      ...task,
      scheduledDate: addDays(task.scheduledDate, offsetDays),
    })),
  };
}
