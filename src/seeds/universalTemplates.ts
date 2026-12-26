import type { ParsedSubjectDraft } from '../core/syllabusImport/parseSyllabus';
import type { WorkspaceGoalCategory } from '../core/onboarding/onboardingGuard';

export type TemplateCategory = 'COMPETITIVE' | 'COLLEGE' | 'SKILLS_TECH';

export interface UniversalTemplate {
  id: string;
  name: string;
  category: TemplateCategory;
  goalCategory: WorkspaceGoalCategory;
  tagline: string;
  canBeSideTrack: boolean;
  defaultProfile: {
    enableMocks: boolean;
    enableSpeedDrills: boolean;
    enableTyping: boolean;
    dailyMinutes: number;
  };
  subjects: ParsedSubjectDraft[];
}

export const UNIVERSAL_TEMPLATES: readonly UniversalTemplate[] = [
  // --- Competitive Exams ---
  {
    id: 'tpl_jkssb_ja',
    name: 'JKSSB Junior Assistant',
    category: 'COMPETITIVE',
    goalCategory: 'COMPETITIVE',
    tagline: '80 Qs written + typing benchmark (uses built-in plan)',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: true, enableSpeedDrills: true, enableTyping: true, dailyMinutes: 240 },
    subjects: [], // handled by activating existing verified `jkssb` workspace
  },
  {
    id: 'tpl_ssc_cgl',
    name: 'SSC CGL',
    category: 'COMPETITIVE',
    goalCategory: 'COMPETITIVE',
    tagline: 'Quant, Reasoning, English, General Awareness',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: true, enableSpeedDrills: true, enableTyping: true, dailyMinutes: 300 },
    subjects: [
      {
        name: 'Quant',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Number System & Divisibility', subtopics: ['Unit digit', 'Remainder theorem', 'LCM & HCF'], estHours: 3 },
          { title: 'Percentage, Profit & Loss', subtopics: ['Successive %', 'Discount chains'], estHours: 3 },
          { title: 'Ratio, Mixtures & Average', subtopics: ['Alligation', 'Weighted average'], estHours: 2.5 },
          { title: 'Algebra & Geometry', subtopics: ['Identities', 'Triangles', 'Circles'], estHours: 4 },
          { title: 'Trigonometry & Mensuration', subtopics: ['Heights & distances', '2D/3D solids'], estHours: 3.5 },
        ],
      },
      {
        name: 'Reasoning',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Number & Letter Series', subtopics: ['Missing term', 'Wrong term'], estHours: 2 },
          { title: 'Coding-Decoding & Analogy', subtopics: ['Positional rules', 'Odd one out'], estHours: 2 },
          { title: 'Syllogisms & Blood Relations', subtopics: ['Venn rules', 'Coded relations'], estHours: 2.5 },
        ],
      },
      {
        name: 'English',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Grammar & Error Spotting', subtopics: ['Tense', 'Prepositions', 'Subject-verb agreement'], estHours: 3 },
          { title: 'Vocabulary & Idioms', subtopics: ['Synonyms/Antonyms', 'One-word substitution'], estHours: 2.5 },
          { title: 'Voice, Narration & Cloze Test', subtopics: ['Direct/indirect', 'Reading comprehension'], estHours: 2.5 },
        ],
      },
      {
        name: 'General Awareness',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Indian Polity & Constitution', subtopics: ['Articles', 'Amendments', 'Parliament'], estHours: 3 },
          { title: 'History & Geography', subtopics: ['Modern history', 'Rivers', 'Climate'], estHours: 3.5 },
          { title: 'Static GK & Current Affairs', subtopics: ['Science basics', 'Awards', 'Sports'], estHours: 3 },
        ],
      },
    ],
  },
  {
    id: 'tpl_banking',
    name: 'Banking Prelims & Mains',
    category: 'COMPETITIVE',
    goalCategory: 'COMPETITIVE',
    tagline: 'Speed Quant, Puzzles, English, Banking GA',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: true, enableSpeedDrills: true, enableTyping: false, dailyMinutes: 270 },
    subjects: [
      {
        name: 'Quant',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Simplification & Approximation', subtopics: ['BODMAS', 'Squares & cubes'], estHours: 2 },
          { title: 'Quadratic Equations & Number Series', subtopics: ['Sign method', 'Missing/wrong series'], estHours: 2.5 },
          { title: 'Data Interpretation (Prelims & Mains)', subtopics: ['Bar/Pie/Line', 'Caselets'], estHours: 4 },
          { title: 'Arithmetic Core', subtopics: ['Percentage', 'Profit/Loss', 'SI/CI', 'Time & Work'], estHours: 4 },
        ],
      },
      {
        name: 'Reasoning',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Seating Arrangement & Floor Puzzles', subtopics: ['Circular', 'Linear', 'Box/Month'], estHours: 4.5 },
          { title: 'Inequalities & Syllogisms', subtopics: ['Coded', 'Only a few'], estHours: 2 },
          { title: 'Blood Relations & Direction Sense', subtopics: ['Coded clues', 'Shadow cases'], estHours: 2 },
        ],
      },
      {
        name: 'English',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Reading Comprehension & Cloze', subtopics: ['Inference', 'Vocab in context'], estHours: 3 },
          { title: 'Error Detection & Para-jumbles', subtopics: ['Connectors', 'Sentence swap'], estHours: 2.5 },
        ],
      },
      {
        name: 'Banking GA',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'RBI Circulars & Monetary Policy', subtopics: ['Repo/CRR/SLR', 'UPI & Digital'], estHours: 3 },
          { title: 'Last 6 Months Current Affairs', subtopics: ['Appointments', 'Indices', 'Budget'], estHours: 3.5 },
        ],
      },
    ],
  },

  // --- College & Academic ---
  {
    id: 'tpl_bsc_nursing_inc',
    name: 'B.Sc. Nursing (INC / Jammu Univ.)',
    category: 'COLLEGE',
    goalCategory: 'SEMESTER',
    tagline: 'All 8 Semesters (default Sem III) · Test Slicer · PYQs · Internals/SGPA · Logbook',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: false, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 180 },
    subjects: [], // handled by activateNursingWorkspace(3)
  },
  {
    id: 'tpl_semester',
    name: 'College Semester Exam',
    category: 'COLLEGE',
    goalCategory: 'SEMESTER',
    tagline: '5-subject university exam blueprint (no typing/speed-drill clutter)',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: true, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 210 },
    subjects: [
      {
        name: 'Core Subject 1',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Unit 1 — Foundations', subtopics: ['Definitions', 'Core models'], estHours: 2 },
          { title: 'Unit 2 — Core Theory', subtopics: ['Derivations', 'Key principles'], estHours: 2.5 },
          { title: 'Unit 3 — Applied Problems', subtopics: ['Solved examples', 'Previous papers'], estHours: 2.5 },
        ],
      },
      {
        name: 'Core Subject 2',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Unit 1 — Overview & Concepts', subtopics: ['Architecture', 'Terminology'], estHours: 2 },
          { title: 'Unit 2 — Methods & Techniques', subtopics: ['Algorithms', 'Comparisons'], estHours: 2.5 },
          { title: 'Unit 3 — Case Studies', subtopics: ['Past paper long answers'], estHours: 2 },
        ],
      },
      {
        name: 'Core Subject 3',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Unit 1 — Fundamentals', subtopics: ['Principles', 'Diagrams'], estHours: 2 },
          { title: 'Unit 2 — Deep Dive', subtopics: ['Key theorems', 'Proofs'], estHours: 2.5 },
        ],
      },
      {
        name: 'Lab / Applied',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Lab Programs & Practical Viva', subtopics: ['Core experiments', 'Viva Qs'], estHours: 2 },
        ],
      },
      {
        name: 'Elective',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Unit 1 & 2 Summary Notes', subtopics: ['Short answers', 'Important terms'], estHours: 2 },
        ],
      },
    ],
  },
  {
    id: 'tpl_gate_core',
    name: 'GATE / Technical Core',
    category: 'COLLEGE',
    goalCategory: 'SEMESTER',
    tagline: 'Engineering Maths, Core Theory & Aptitude',
    canBeSideTrack: false,
    defaultProfile: { enableMocks: true, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 270 },
    subjects: [
      {
        name: 'Engg Maths',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Linear Algebra & Calculus', subtopics: ['Eigenvalues', 'Rank', 'Limits'], estHours: 3.5 },
          { title: 'Probability & Discrete Maths', subtopics: ['Bayes', 'Graph theory', 'Combinatorics'], estHours: 4 },
        ],
      },
      {
        name: 'Core Systems',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Operating Systems', subtopics: ['Scheduling', 'Deadlocks', 'Virtual memory'], estHours: 4 },
          { title: 'DBMS & Networks', subtopics: ['Normalization', 'Transactions', 'TCP/IP'], estHours: 4 },
        ],
      },
      {
        name: 'General Aptitude',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Quantitative & Verbal Aptitude', subtopics: ['Data interpretation', 'Comprehension'], estHours: 2.5 },
        ],
      },
    ],
  },

  // --- Skills & Tech (also selectable as Side Tracks!) ---
  {
    id: 'tpl_dsa',
    name: 'DSA & Algorithms',
    category: 'SKILLS_TECH',
    goalCategory: 'TECH_SKILL',
    tagline: 'Patterns, problem solving & interview readiness',
    canBeSideTrack: true,
    defaultProfile: { enableMocks: false, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 90 },
    subjects: [
      {
        name: 'DSA',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Arrays & Hashing', subtopics: ['Frequency maps', 'Prefix sums'], estHours: 2 },
          { title: 'Two Pointers & Sliding Window', subtopics: ['Variable window', 'Subarray patterns'], estHours: 2 },
          { title: 'Stacks, Queues & Binary Search', subtopics: ['Monotonic stack', 'Search on answer'], estHours: 2.5 },
          { title: 'Linked Lists & Recursion', subtopics: ['Fast/slow pointers', 'Backtracking'], estHours: 2.5 },
          { title: 'Trees, BST & Heaps', subtopics: ['DFS/BFS', 'LCA', 'Priority queue'], estHours: 3 },
          { title: 'Graphs & Shortest Paths', subtopics: ['Topological sort', 'Union-Find', 'Dijkstra'], estHours: 3 },
          { title: 'Dynamic Programming', subtopics: ['1D/2D DP', 'Knapsack', 'LCS'], estHours: 3.5 },
        ],
      },
    ],
  },
  {
    id: 'tpl_ai_ml',
    name: 'AI & ML Foundations',
    category: 'SKILLS_TECH',
    goalCategory: 'TECH_SKILL',
    tagline: 'Math, classical ML, neural nets & LLM systems',
    canBeSideTrack: true,
    defaultProfile: { enableMocks: false, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 90 },
    subjects: [
      {
        name: 'AI / ML',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Math for ML', subtopics: ['Vectors/matrices', 'Gradients', 'Probability'], estHours: 2.5 },
          { title: 'Python, NumPy & Data Prep', subtopics: ['Pandas', 'Feature engineering'], estHours: 2 },
          { title: 'Classical ML Algorithms', subtopics: ['Linear/Logistic', 'Trees', 'Boosting'], estHours: 3 },
          { title: 'Neural Networks & Backprop', subtopics: ['Loss functions', 'Optimization', 'PyTorch'], estHours: 3 },
          { title: 'Transformers & LLMs', subtopics: ['Attention', 'Prompting', 'RAG & Evals'], estHours: 3 },
        ],
      },
    ],
  },
  {
    id: 'tpl_dev',
    name: 'Software Development',
    category: 'SKILLS_TECH',
    goalCategory: 'TECH_SKILL',
    tagline: 'Core language, UI, APIs, databases & shipping',
    canBeSideTrack: true,
    defaultProfile: { enableMocks: false, enableSpeedDrills: false, enableTyping: false, dailyMinutes: 90 },
    subjects: [
      {
        name: 'Software Dev',
        suggestedClassMode: false,
        suggestedClassCount: 0,
        topics: [
          { title: 'Language & Async Foundations', subtopics: ['Types', 'Promises', 'Error handling'], estHours: 2 },
          { title: 'UI Components & State', subtopics: ['Layout', 'Local state', 'Global store'], estHours: 2.5 },
          { title: 'APIs, Auth & Databases', subtopics: ['REST/JSON', 'SQL basics', 'Validation'], estHours: 2.5 },
          { title: 'Testing, Git & Deployment', subtopics: ['Unit tests', 'CI hygiene', 'Releases'], estHours: 2 },
        ],
      },
    ],
  },
];

export const SIDE_TRACK_TEMPLATES = UNIVERSAL_TEMPLATES.filter((t) => t.canBeSideTrack);
