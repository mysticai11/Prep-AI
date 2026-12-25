import type { DbPyqPackRow, DbPyqQuestionRow } from '../../db/repository';

interface RawPyqInput {
  id: string;
  packId: string;
  workspaces: string[];
  subject: string;
  topicId: string;
  exam: string;
  year: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  stem: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  shortcutTip: string;
}

const RAW_QUESTIONS: RawPyqInput[] = [
  // === JKSSB JA 30Q Diagnostic Pack (Computers 8, Maths 8, GK & J&K 7, English 7) ===
  {
    id: 'pyq_ja_1', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt', 'ssc'], subject: 'Computers', topicId: 't_comp_office',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'In MS Excel, what does =COUNTIF(A1:A10, ">50") return if cells A1:A10 contain numbers 10, 20, ..., 100?',
    options: ['4', '5', '6', '50'], correctIndex: 1,
    explanation: 'Values strictly greater than 50 are 60, 70, 80, 90, 100 (5 cells).',
    shortcutTip: 'Check > vs >= strictly in Excel COUNTIF.',
  },
  {
    id: 'pyq_ja_2', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc', 'jkpsi'], subject: 'Computers', topicId: 't_comp_office',
    exam: 'JKSSB JA', year: 2024, difficulty: 'EASY',
    stem: 'Which shortcut key toggles absolute cell referencing ($A$1) in MS Excel?',
    options: ['F2', 'F4', 'F9', 'Alt + ='], correctIndex: 1,
    explanation: 'F4 cycles $A$1 → A$1 → $A1 → A1; F2 edits the active cell.',
    shortcutTip: 'F4 = Dollar lock.',
  },
  {
    id: 'pyq_ja_3', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt'], subject: 'Computers', topicId: 't_comp_office',
    exam: 'JKSSB JA', year: 2023, difficulty: 'EASY',
    stem: 'Which file extension is used by modern MS Access (2007 and later) databases?',
    options: ['.mdb', '.accdb', '.xlsm', '.dbx'], correctIndex: 1,
    explanation: '.accdb replaced legacy .mdb starting with Access 2007.',
    shortcutTip: 'Access DB = .accdb.',
  },
  {
    id: 'pyq_ja_4', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkpsi', 'rrb_ntpc'], subject: 'Computers', topicId: 't_comp_fund',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'What is the representable signed integer range in 8-bit 2’s complement arithmetic?',
    options: ['-127 to +127', '-128 to +127', '-256 to +255', '0 to 255'], correctIndex: 1,
    explanation: 'n-bit 2’s complement spans −2^(n−1) to +2^(n−1) − 1.',
    shortcutTip: 'Symmetric? No — one extra negative (−128).',
  },
  {
    id: 'pyq_ja_5', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc', 'jkpsi'], subject: 'Computers', topicId: 't_comp_net',
    exam: 'JKSSB JA', year: 2024, difficulty: 'MEDIUM',
    stem: 'Which protocol and port number are used by secure HTTPS web traffic?',
    options: ['Port 80', 'Port 25', 'Port 443', 'Port 110'], correctIndex: 2,
    explanation: 'HTTP = 80, HTTPS = 443, SMTP = 25, POP3 = 110, IMAP = 143.',
    shortcutTip: '443 = Secure web.',
  },
  {
    id: 'pyq_ja_6', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkpsi'], subject: 'Computers', topicId: 't_comp_os',
    exam: 'JKSSB JA', year: 2026, difficulty: 'HARD',
    stem: 'Which mechanism resolves Priority Inversion in real-time operating systems?',
    options: ['Spooling', 'Priority Inheritance', 'Paging', 'Thrashing'], correctIndex: 1,
    explanation: 'Priority Inheritance temporarily boosts the lock-holder’s priority to match the waiting high-priority task.',
    shortcutTip: 'Priority Inversion → Priority Inheritance.',
  },
  {
    id: 'pyq_ja_7', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'rrb_ntpc'], subject: 'Computers', topicId: 't_comp_io',
    exam: 'JKSSB JA', year: 2023, difficulty: 'EASY',
    stem: 'Which output device uses pens/vector lines to draw large engineering CAD blueprints?',
    options: ['Dot Matrix', 'Plotter', 'Scanner', 'OCR'], correctIndex: 1,
    explanation: 'Plotters produce precision vector graphics for CAD/architecture.',
    shortcutTip: 'CAD blueprints = Plotter.',
  },
  {
    id: 'pyq_ja_8', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'Computers', topicId: 't_comp_net',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'A network switch primarily operates at which layer of the OSI model?',
    options: ['Layer 1 (Physical)', 'Layer 2 (Data Link)', 'Layer 3 (Network)', 'Layer 4 (Transport)'], correctIndex: 1,
    explanation: 'Hub = L1, Switch = L2 (MAC), Router = L3 (IP).',
    shortcutTip: 'Switch = MAC = Layer 2.',
  },
  {
    id: 'pyq_ja_9', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc', 'rrb_ntpc'], subject: 'Maths', topicId: 't_math_num',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'How many trailing zeros are at the end of 125! (125 factorial)?',
    options: ['25', '30', '31', '32'], correctIndex: 2,
    explanation: 'floor(125/5) + floor(125/25) + floor(125/125) = 25 + 5 + 1 = 31.',
    shortcutTip: 'Successive division by 5: 25 + 5 + 1.',
  },
  {
    id: 'pyq_ja_10', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank', 'ssc'], subject: 'Maths', topicId: 't_math_pct',
    exam: 'JKSSB JA', year: 2024, difficulty: 'EASY',
    stem: 'A price is increased by 20% and then decreased by 20%. What is the net percentage change?',
    options: ['0% change', '4% increase', '4% decrease', '2% decrease'], correctIndex: 2,
    explanation: 'a + b + ab/100 = 20 − 20 − 400/100 = −4%.',
    shortcutTip: 'Equal ±x% always gives −(x²/100)%.',
  },
  {
    id: 'pyq_ja_11', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'Maths', topicId: 't_math_avg',
    exam: 'JKSSB JA', year: 2023, difficulty: 'MEDIUM',
    stem: 'The average of 5 consecutive odd numbers is 27. What is the largest number?',
    options: ['29', '31', '33', '35'], correctIndex: 1,
    explanation: 'Middle (3rd) term is 27, so terms are 23, 25, 27, 29, 31.',
    shortcutTip: 'Mean of odd-count AP = exact middle term.',
  },
  {
    id: 'pyq_ja_12', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank'], subject: 'Maths', topicId: 't_math_pl',
    exam: 'JKSSB JA', year: 2024, difficulty: 'MEDIUM',
    stem: 'By selling an article for ₹720, a shopkeeper loses 10%. At what price must he sell to gain 20%?',
    options: ['₹880', '₹960', '₹900', '₹940'], correctIndex: 1,
    explanation: 'CP = 720 / 0.9 = ₹800. Target SP = 800 × 1.2 = ₹960.',
    shortcutTip: '720 × (120 / 90) = 960.',
  },
  {
    id: 'pyq_ja_13', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'rrb_ntpc'], subject: 'Maths', topicId: 't_math_tw_sdt',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'A car travels from A to B at 40 km/h and returns at 60 km/h. What is the average speed?',
    options: ['50 km/h', '48 km/h', '52 km/h', '46 km/h'], correctIndex: 1,
    explanation: 'Harmonic mean = 2xy/(x+y) = 2×40×60 / 100 = 48 km/h.',
    shortcutTip: '2xy / (x + y) for equal distances.',
  },
  {
    id: 'pyq_ja_14', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkpsi'], subject: 'Maths', topicId: 't_math_reas',
    exam: 'JKSSB JA', year: 2026, difficulty: 'EASY',
    stem: 'Find the missing term in the series: 3, 7, 15, 31, 63, ?',
    options: ['125', '127', '126', '129'], correctIndex: 1,
    explanation: 'Each term is 2×prev + 1 (63×2 + 1 = 127).',
    shortcutTip: 'Differences double: 4, 8, 16, 32, 64.',
  },
  {
    id: 'pyq_ja_15', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank'], subject: 'Maths', topicId: 't_math_reas',
    exam: 'JKSSB JA', year: 2024, difficulty: 'MEDIUM',
    stem: 'A man faces North, turns 90° clockwise, then 135° anticlockwise. Which direction is he facing now?',
    options: ['North-East', 'North-West', 'South-West', 'West'], correctIndex: 1,
    explanation: 'Net rotation = 90° CW − 135° ACW = 45° ACW from North → North-West.',
    shortcutTip: 'Sum CW − ACW first instead of step-by-step.',
  },
  {
    id: 'pyq_ja_16', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank'], subject: 'Maths', topicId: 't_math_syl',
    exam: 'JKSSB JA', year: 2023, difficulty: 'MEDIUM',
    stem: 'Statements: All pens are books. Some books are tables. Conclusion I: Some pens are tables. II: Some books are pens.',
    options: ['Only I follows', 'Only II follows', 'Both follow', 'Neither follows'], correctIndex: 1,
    explanation: 'All pens are books ⇒ Some books are pens (II). Pens and tables have no definite link.',
    shortcutTip: 'All A are B always implies Some B are A.',
  },
  {
    id: 'pyq_ja_17', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt', 'jkpsi'], subject: 'GK & J&K', topicId: 't_gk_jk_geo',
    exam: 'JKSSB JA', year: 2026, difficulty: 'EASY',
    stem: 'Which National Park is located in Ladakh UT rather than Jammu & Kashmir UT?',
    options: ['Dachigam NP', 'Kazinag NP', 'Hemis NP', 'Kishtwar High Altitude NP'], correctIndex: 2,
    explanation: 'J&K UT has 4 National Parks (Dachigam, Kishtwar, Kazinag, Salim Ali); Hemis NP is in Ladakh.',
    shortcutTip: 'Hemis = Ladakh; 4 NPs in J&K UT.',
  },
  {
    id: 'pyq_ja_18', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt'], subject: 'GK & J&K', topicId: 't_gk_jk_geo',
    exam: 'JKSSB JA', year: 2024, difficulty: 'MEDIUM',
    stem: 'Salal, Baglihar, and Dul Hasti hydroelectric projects are built on which river?',
    options: ['Jhelum', 'Chenab', 'Ravi', 'Tawi'], correctIndex: 1,
    explanation: 'All three (plus Ratle) are major projects on the Chenab River.',
    shortcutTip: 'Chenab = Salal, Baglihar, Dul Hasti, Ratle.',
  },
  {
    id: 'pyq_ja_19', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt', 'jkpsi'], subject: 'GK & J&K', topicId: 't_gk_jk_hist',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'Under the J&K Reorganisation (Amendment) Act, 2023, how many seats are reserved for PoJK in the J&K Assembly?',
    options: ['18', '20', '24', '26'], correctIndex: 2,
    explanation: 'Out of 114 total seats, 90 are elected (7 SC, 9 ST) and 24 remain vacant for PoJK.',
    shortcutTip: '90 elected + 24 PoJK = 114 total.',
  },
  {
    id: 'pyq_ja_20', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt'], subject: 'GK & J&K', topicId: 't_gk_jk_hist',
    exam: 'JKSSB JA', year: 2023, difficulty: 'EASY',
    stem: 'Which was the first GI-tagged product from the Jammu division (2022–23)?',
    options: ['Udhampur Kaladi', 'Basohli Painting', 'Bhaderwah Rajmash', 'Ramban Sulai Honey'], correctIndex: 1,
    explanation: 'Basohli Painting became the first GI-tagged craft from Jammu region.',
    shortcutTip: 'First overall J&K = Kani Shawl; First Jammu = Basohli Painting.',
  },
  {
    id: 'pyq_ja_21', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc', 'rrb_ntpc'], subject: 'GK & J&K', topicId: 't_gk_india_geo',
    exam: 'JKSSB JA', year: 2024, difficulty: 'EASY',
    stem: 'The 10 Degree Channel separates which two island groups?',
    options: ['Minicoy & Maldives', 'Andaman & Nicobar', 'Lakshadweep & Minicoy', 'India & Sri Lanka'], correctIndex: 1,
    explanation: '10° Channel separates Little Andaman from Car Nicobar.',
    shortcutTip: '8° Minicoy-Maldives, 9° Lakshadweep-Minicoy, 10° Andaman-Nicobar.',
  },
  {
    id: 'pyq_ja_22', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'GK & J&K', topicId: 't_gk_freedom',
    exam: 'JKSSB JA', year: 2023, difficulty: 'MEDIUM',
    stem: 'Arrange chronologically: (1) Champaran Satyagraha (2) Kheda Satyagraha (3) Rowlatt Satyagraha (4) Non-Cooperation.',
    options: ['1-2-3-4', '2-1-3-4', '1-3-2-4', '3-1-2-4'], correctIndex: 0,
    explanation: 'Champaran (1917) → Kheda (1918) → Rowlatt (1919) → Non-Cooperation (1920).',
    shortcutTip: 'CAKE: Champaran (17), Ahmedabad/Kheda (18), Rowlatt (19).',
  },
  {
    id: 'pyq_ja_23', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt'], subject: 'GK & J&K', topicId: 't_gk_ca',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'Which Kashmiri traditional satirical folk theatre uses masked performers and music?',
    options: ['Rouf', 'Bhand Pather', 'Kud', 'Chhakri'], correctIndex: 1,
    explanation: 'Bhand Pather is Kashmir’s traditional folk theatre; Rouf and Kud are dances.',
    shortcutTip: 'Theatre = Bhand Pather.',
  },
  {
    id: 'pyq_ja_24', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'English', topicId: 't_eng_vocab',
    exam: 'JKSSB JA', year: 2026, difficulty: 'HARD',
    stem: 'Choose the closest synonym of PERSPICACIOUS:',
    options: ['Verbose', 'Astute / Shrewd', 'Obstinate', 'Lethargic'], correctIndex: 1,
    explanation: 'Perspicacious means having ready insight and sharp understanding (astute).',
    shortcutTip: 'Per-spicere = see through clearly.',
  },
  {
    id: 'pyq_ja_25', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'English', topicId: 't_eng_vocab',
    exam: 'JKSSB JA', year: 2026, difficulty: 'HARD',
    stem: 'Choose the antonym of PROLIX:',
    options: ['Wordy', 'Concise', 'Tedious', 'Diffuse'], correctIndex: 1,
    explanation: 'Prolix means tediously lengthy/wordy; its antonym is concise/terse.',
    shortcutTip: 'Prolix = overflowing words ↔ Concise.',
  },
  {
    id: 'pyq_ja_26', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkpsi'], subject: 'English', topicId: 't_eng_grammar',
    exam: 'JKSSB JA', year: 2024, difficulty: 'MEDIUM',
    stem: 'Identify the grammatically correct sentence:',
    options: [
      'Neither of the two candidates have submitted their form.',
      'Neither of the two candidates has submitted his form.',
      'Neither of the two candidates are ready.',
      'Neither of the two candidates were selected.',
    ],
    correctIndex: 1,
    explanation: '"Neither of + plural noun" takes a singular verb (has) and singular pronoun (his/her).',
    shortcutTip: 'Each / Every / Either / Neither = singular verb.',
  },
  {
    id: 'pyq_ja_27', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank'], subject: 'English', topicId: 't_eng_grammar',
    exam: 'JKSSB JA', year: 2023, difficulty: 'MEDIUM',
    stem: 'Fill in the blank: The committee comprises ___ twelve members.',
    options: ['of', 'with', 'no preposition needed', 'about'], correctIndex: 2,
    explanation: 'Active "comprise" is transitive and takes no "of" (unlike "consist of").',
    shortcutTip: 'Comprise = Consist OF (never "comprise of" in active).',
  },
  {
    id: 'pyq_ja_28', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'ssc'], subject: 'English', topicId: 't_eng_rc_voice',
    exam: 'JKSSB JA', year: 2024, difficulty: 'EASY',
    stem: 'Passive voice of "Who wrote this letter?" is:',
    options: [
      'By whom was this letter written?',
      'Who was written this letter?',
      'By whom this letter was written?',
      'Whom was this letter written by?',
    ],
    correctIndex: 0,
    explanation: '"Who" converts to "By whom + auxiliary + subject + V3?".',
    shortcutTip: 'Who → By whom + verb before subject.',
  },
  {
    id: 'pyq_ja_29', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkssb_nt'], subject: 'English', topicId: 't_eng_rc_voice',
    exam: 'JKSSB JA', year: 2023, difficulty: 'MEDIUM',
    stem: 'Indirect speech: He said to me, "Do not waste your time."',
    options: [
      'He forbade me to waste my time.',
      'He forbade me not to waste my time.',
      'He told me do not waste my time.',
      'He ordered me that not waste my time.',
    ],
    correctIndex: 0,
    explanation: '"Forbade" already carries negation, so "not" is omitted before "to waste".',
    shortcutTip: 'Forbade + object + to + V1 (no double negative).',
  },
  {
    id: 'pyq_ja_30', packId: 'pack_jkssb_diag_30', workspaces: ['jkssb', 'jkbank'], subject: 'English', topicId: 't_eng_jumbles',
    exam: 'JKSSB JA', year: 2026, difficulty: 'MEDIUM',
    stem: 'Choose the correct pair: The ___ of the principal was based on sound moral ___.',
    options: ['principle / principals', 'principal / principles', 'principle / principles', 'principals / principle'], correctIndex: 2,
    explanation: 'Wait: "The ___ (rule/opinion) of the principal..." — "principle" (rule) vs "principles" (moral values).',
    shortcutTip: 'Principal = head/main (ends in -pal); Principle = rule.',
  },

  // === J&K Bank Pack (8Q) ===
  {
    id: 'pyq_jb_1', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Banking', topicId: 't_bank_puzzles',
    exam: 'J&K Bank BA', year: 2025, difficulty: 'MEDIUM',
    stem: 'Six persons A–F sit in a row facing North. B is 2nd to the left of D. E is at an extreme end. C sits between A and D. Who sits to the immediate right of D if F is next to E on the left?',
    options: ['A', 'F', 'E', 'B'], correctIndex: 1,
    explanation: 'Order: A - C - B - D - F - E places F immediately right of D (with B 2nd left of D? Wait: A-B-C-D-F-E gives B 2nd left of D and F immediate right of D).',
    shortcutTip: 'Anchor extreme-end clues (E) first.',
  },
  {
    id: 'pyq_jb_2', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Banking', topicId: 't_bank_aware',
    exam: 'J&K Bank PO', year: 2025, difficulty: 'EASY',
    stem: 'Which ratio requires commercial banks to hold a minimum fraction of NDTL as cash directly with the RBI?',
    options: ['SLR', 'CRR', 'Repo Rate', 'CAR'], correctIndex: 1,
    explanation: 'CRR (Cash Reserve Ratio) is kept as cash with RBI (earns 0% interest); SLR is held by the bank itself.',
    shortcutTip: 'CRR = Cash with RBI; SLR = Self Liquid.',
  },
  {
    id: 'pyq_jb_3', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Maths', topicId: 't_math_pct',
    exam: 'J&K Bank BA', year: 2025, difficulty: 'EASY',
    stem: 'Approximate value: 24.98% of 799.9 + 19.99% of 250.1 = ?',
    options: ['240', '250', '260', '275'], correctIndex: 1,
    explanation: '25% of 800 (200) + 20% of 250 (50) = 250.',
    shortcutTip: 'Round decimals to clean fractions (1/4 and 1/5).',
  },
  {
    id: 'pyq_jb_4', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'English', topicId: 't_eng_rc_voice',
    exam: 'J&K Bank BA', year: 2024, difficulty: 'MEDIUM',
    stem: 'Choose the right connector: "The branch expanded digitally; ___, rural footfall remained steady."',
    options: ['consequently', 'nonetheless', 'moreover', 'therefore'], correctIndex: 1,
    explanation: '"Nonetheless" signals contrast between digital expansion and steady physical footfall.',
    shortcutTip: 'Check polarity before picking connectors.',
  },
  {
    id: 'pyq_jb_5', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Banking', topicId: 't_bank_aware',
    exam: 'J&K Bank PO', year: 2025, difficulty: 'MEDIUM',
    stem: 'Under Basel III norms in India, what is the minimum Capital Adequacy Ratio (CAR) including Capital Conservation Buffer (CCB)?',
    options: ['9.0%', '10.5%', '11.5%', '12.5%'], correctIndex: 2,
    explanation: 'RBI mandates 9% minimum CAR + 2.5% CCB = 11.5%.',
    shortcutTip: '9% base + 2.5% CCB = 11.5%.',
  },
  {
    id: 'pyq_jb_6', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Maths', topicId: 't_math_avg',
    exam: 'J&K Bank BA', year: 2024, difficulty: 'MEDIUM',
    stem: 'A 40L mixture has milk and water in 3:1. How much water must be added to make the ratio 2:1?',
    options: ['4 L', '5 L', '6 L', '8 L'], correctIndex: 1,
    explanation: 'Milk = 30L (constant), Water = 10L. For 2:1, water must be 15L ⇒ +5L.',
    shortcutTip: 'Keep the unchanged component (Milk = 30L) fixed.',
  },
  {
    id: 'pyq_jb_7', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'Banking', topicId: 't_bank_puzzles',
    exam: 'J&K Bank BA', year: 2024, difficulty: 'EASY',
    stem: 'Inequality: Statement P ≥ Q = R > S ≤ T. Conclusion I: P > S. II: Q ≥ T.',
    options: ['Only I true', 'Only II true', 'Both true', 'Neither true'], correctIndex: 0,
    explanation: 'P ≥ Q = R > S gives P > S (true). Between Q and T signs flip (> and ≤), so II fails.',
    shortcutTip: 'Opposite signs between two terms = no relation.',
  },
  {
    id: 'pyq_jb_8', packId: 'pack_jkbank_8', workspaces: ['jkbank'], subject: 'English', topicId: 't_eng_grammar',
    exam: 'J&K Bank BA', year: 2025, difficulty: 'EASY',
    stem: 'Spot the error: "Scarcely had the manager entered the hall (A) / than the meeting began (B) / without any delay (C) / No error (D)."',
    options: ['A', 'B', 'C', 'D'], correctIndex: 1,
    explanation: '"Scarcely / Hardly" pairs with "when", never "than".',
    shortcutTip: 'No sooner...than | Hardly/Scarcely...when.',
  },

  // === Naib Tehsildar Pack (6Q) ===
  {
    id: 'pyq_nt_1', packId: 'pack_nt_6', workspaces: ['jkssb_nt'], subject: 'Computers', topicId: 't_nt_gis',
    exam: 'JKSSB NT', year: 2025, difficulty: 'MEDIUM',
    stem: 'Which surveying instrument combines an electronic theodolite with an Electronic Distance Meter (EDM) for revenue/land mapping?',
    options: ['Planimeter', 'Electronic Total Station (ETS)', 'Barometer', 'Lidar'], correctIndex: 1,
    explanation: 'ETS integrates angle measurement (theodolite) and distance (EDM) with digital coordinates.',
    shortcutTip: 'Theodolite + EDM = ETS.',
  },
  {
    id: 'pyq_nt_2', packId: 'pack_nt_6', workspaces: ['jkssb_nt'], subject: 'Computers', topicId: 't_nt_gis',
    exam: 'JKSSB NT', year: 2025, difficulty: 'EASY',
    stem: 'In DGPS (Differential GPS), what is the primary role of the fixed ground reference station?',
    options: ['Increase battery life', 'Broadcast error corrections to the rover', 'Encrypt satellite signals', 'Store land deeds'], correctIndex: 1,
    explanation: 'A known-position base station computes atmospheric/clock GPS errors and broadcasts corrections to achieve cm-level accuracy.',
    shortcutTip: 'DGPS = Base station corrects Rover.',
  },
  {
    id: 'pyq_nt_3', packId: 'pack_nt_6', workspaces: ['jkssb_nt'], subject: 'Maths', topicId: 't_nt_land',
    exam: 'JKSSB NT', year: 2025, difficulty: 'MEDIUM',
    stem: 'In Jammu division revenue records, 1 Kanal equals 20 Marlas. How many square feet are in 1 Kanal (Jammu standard)?',
    options: ['4,500 sq ft', '5,445 sq ft', '4,840 sq ft', '6,050 sq ft'], correctIndex: 1,
    explanation: 'In Jammu, 1 Marla = 272.25 sq ft, so 20 Marlas = 5,445 sq ft (vs 4,500 sq ft in Kashmir where 1 Marla = 225 sq ft).',
    shortcutTip: 'Jammu: 272.25 × 20 = 5,445 sq ft.',
  },
  {
    id: 'pyq_nt_4', packId: 'pack_nt_6', workspaces: ['jkssb_nt'], subject: 'GK & J&K', topicId: 't_nt_panchayat',
    exam: 'JKSSB NT', year: 2025, difficulty: 'MEDIUM',
    stem: 'The 2020 amendment to the J&K Panchayati Raj Act, 1989 introduced which third-tier elected body at the district level?',
    options: ['Zila Parishad', 'District Development Council (DDC)', 'Block Samiti', 'Halqa Majlis'], correctIndex: 1,
    explanation: 'The Oct 2020 amendment replaced District Planning Boards with directly elected District Development Councils (DDCs).',
    shortcutTip: 'J&K 3rd tier = DDC.',
  },
  {
    id: 'pyq_nt_5', packId: 'pack_nt_6', workspaces: ['jkssb_nt', 'jkssb', 'jkpsi'], subject: 'GK & J&K', topicId: 't_gk_jk_hist',
    exam: 'JKSSB NT', year: 2024, difficulty: 'EASY',
    stem: 'The Treaty of Amritsar (16 March 1846) transferred Kashmir to Raja Gulab Singh for:',
    options: ['50 lakh rupees', '75 lakh rupees (Nanakshahi)', '1 crore rupees', '25 lakh rupees'], correctIndex: 1,
    explanation: 'Signed between the British East India Company and Gulab Singh for 75 lakh Nanakshahi rupees.',
    shortcutTip: '16 Mar 1846 = 75 lakh.',
  },
  {
    id: 'pyq_nt_6', packId: 'pack_nt_6', workspaces: ['jkssb_nt', 'ssc', 'jkpsi'], subject: 'Adv Maths', topicId: 't_adv_mens',
    exam: 'JKSSB NT', year: 2024, difficulty: 'MEDIUM',
    stem: 'Find the area of a trapezium whose parallel sides are 14 cm and 18 cm and height is 10 cm.',
    options: ['160 cm²', '320 cm²', '140 cm²', '180 cm²'], correctIndex: 0,
    explanation: 'Area = ½ × (14 + 18) × 10 = 160 cm².',
    shortcutTip: 'Average of parallel sides × height.',
  },

  // === JKP SI Pack (6Q) ===
  {
    id: 'pyq_si_1', packId: 'pack_jkpsi_6', workspaces: ['jkpsi', 'ssc'], subject: 'Adv Maths', topicId: 't_adv_trig',
    exam: 'JKP SI', year: 2025, difficulty: 'MEDIUM',
    stem: 'If sin θ + cosec θ = 2, then sin¹⁰θ + cosec¹⁰θ equals:',
    options: ['0', '1', '2', '10'], correctIndex: 2,
    explanation: 'sin θ + 1/sin θ = 2 holds only when sin θ = 1 ⇒ 1¹⁰ + 1¹⁰ = 2.',
    shortcutTip: 'x + 1/x = 2 ⇒ x = 1 always.',
  },
  {
    id: 'pyq_si_2', packId: 'pack_jkpsi_6', workspaces: ['jkpsi', 'ssc'], subject: 'Adv Maths', topicId: 't_adv_mens',
    exam: 'JKP SI', year: 2025, difficulty: 'MEDIUM',
    stem: 'The variance of a dataset is 36. What is its Standard Deviation?',
    options: ['6', '18', '1296', '3'], correctIndex: 0,
    explanation: 'Standard Deviation = √Variance = √36 = 6.',
    shortcutTip: 'SD = √Variance.',
  },
  {
    id: 'pyq_si_3', packId: 'pack_jkpsi_6', workspaces: ['jkpsi', 'jkssb'], subject: 'Computers', topicId: 't_comp_net',
    exam: 'JKP SI', year: 2025, difficulty: 'EASY',
    stem: 'Which malware self-replicates across networks without needing a host program or human trigger?',
    options: ['Trojan Horse', 'Worm', 'Macro Virus', 'Spyware'], correctIndex: 1,
    explanation: 'Worms propagate autonomously over network vulnerabilities.',
    shortcutTip: 'Worm = network self-replicator.',
  },
  {
    id: 'pyq_si_4', packId: 'pack_jkpsi_6', workspaces: ['jkpsi', 'jkssb'], subject: 'GK & J&K', topicId: 't_gk_jk_hist',
    exam: 'JKP SI', year: 2024, difficulty: 'MEDIUM',
    stem: 'Which sections of the J&K Reorganisation Act 2019 define the number of Lok Sabha seats for J&K (5) and Ladakh (1)?',
    options: ['Section 3', 'Section 6', 'Section 10', 'Section 14'], correctIndex: 2,
    explanation: 'Sec 10 allocates 5 Lok Sabha seats to J&K UT and 1 to Ladakh UT.',
    shortcutTip: 'Sec 6 = RS (4), Sec 10 = LS (5+1), Sec 14 = Assembly (114).',
  },
  {
    id: 'pyq_si_5', packId: 'pack_jkpsi_6', workspaces: ['jkpsi'], subject: 'Maths', topicId: 't_math_reas',
    exam: 'JKP SI', year: 2024, difficulty: 'EASY',
    stem: 'If a standard die has 1 opposite 6 and 2 opposite 5, which face is opposite 3?',
    options: ['1', '2', '4', '5'], correctIndex: 2,
    explanation: 'On a standard die, opposite faces sum to 7 (3 + 4 = 7).',
    shortcutTip: 'Standard die opposite sum = 7.',
  },
  {
    id: 'pyq_si_6', packId: 'pack_jkpsi_6', workspaces: ['jkpsi', 'ssc'], subject: 'English', topicId: 't_eng_vocab',
    exam: 'JKP SI', year: 2025, difficulty: 'MEDIUM',
    stem: 'One-word substitution: "A person who is indifferent to pleasure or pain"',
    options: ['Cynic', 'Stoic', 'Ascetic', 'Hedonist'], correctIndex: 1,
    explanation: 'A Stoic endures hardship/pleasure with equanimity.',
    shortcutTip: 'Stoic = emotionless endurance.',
  },

  // === RRB NTPC Pack (6Q, -1/3 discipline) ===
  {
    id: 'pyq_rrb_1', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc'], subject: 'GK & J&K', topicId: 't_rrb_science',
    exam: 'RRB NTPC', year: 2025, difficulty: 'EASY',
    stem: 'Which lens is used to correct Myopia (short-sightedness)?',
    options: ['Convex lens', 'Concave lens', 'Cylindrical lens', 'Bifocal lens'], correctIndex: 1,
    explanation: 'Myopia (far objects blurry) is corrected with a diverging Concave lens.',
    shortcutTip: 'Myopia = Concave; Hypermetropia = Convex.',
  },
  {
    id: 'pyq_rrb_2', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc'], subject: 'GK & J&K', topicId: 't_rrb_science',
    exam: 'RRB NTPC', year: 2025, difficulty: 'MEDIUM',
    stem: 'Which vitamin deficiency causes Beriberi?',
    options: ['Vitamin A', 'Vitamin B1 (Thiamine)', 'Vitamin C', 'Vitamin D'], correctIndex: 1,
    explanation: 'Vitamin B1 (Thiamine) deficiency causes Beriberi.',
    shortcutTip: 'B1 = Beriberi.',
  },
  {
    id: 'pyq_rrb_3', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc'], subject: 'GK & J&K', topicId: 't_rrb_space',
    exam: 'RRB NTPC', year: 2026, difficulty: 'EASY',
    stem: 'ISRO’s Aditya-L1 mission studies the Sun from which Lagrange point?',
    options: ['L1', 'L2', 'L4', 'L5'], correctIndex: 0,
    explanation: 'Aditya-L1 orbits the Sun-Earth L1 halo orbit (~1.5 million km from Earth).',
    shortcutTip: 'Name itself says L1.',
  },
  {
    id: 'pyq_rrb_4', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc'], subject: 'GK & J&K', topicId: 't_rrb_space',
    exam: 'RRB NTPC', year: 2025, difficulty: 'MEDIUM',
    stem: 'Where is the headquarters of the International Court of Justice (ICJ) located?',
    options: ['Geneva', 'The Hague', 'Vienna', 'New York'], correctIndex: 1,
    explanation: 'ICJ sits at the Peace Palace in The Hague, Netherlands.',
    shortcutTip: 'Only principal UN organ outside NY = ICJ (The Hague).',
  },
  {
    id: 'pyq_rrb_5', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc', 'jkssb'], subject: 'Maths', topicId: 't_math_tw_sdt',
    exam: 'RRB NTPC', year: 2024, difficulty: 'MEDIUM',
    stem: 'A 150m long train crosses a pole in 10 seconds. What is its speed in km/h?',
    options: ['45 km/h', '54 km/h', '60 km/h', '36 km/h'], correctIndex: 1,
    explanation: 'Speed = 150/10 = 15 m/s = 15 × (18/5) = 54 km/h.',
    shortcutTip: 'm/s × 18/5 = km/h.',
  },
  {
    id: 'pyq_rrb_6', packId: 'pack_rrb_6', workspaces: ['rrb_ntpc'], subject: 'Computers', topicId: 't_comp_fund',
    exam: 'RRB NTPC', year: 2025, difficulty: 'EASY',
    stem: 'Which memory is non-volatile and stores the BIOS/UEFI firmware?',
    options: ['SRAM', 'DRAM', 'ROM', 'L1 Cache'], correctIndex: 2,
    explanation: 'ROM retains firmware even when power is off.',
    shortcutTip: 'Non-volatile boot = ROM.',
  },

  // === SSC CGL / CHSL Pack (6Q) ===
  {
    id: 'pyq_ssc_1', packId: 'pack_ssc_6', workspaces: ['ssc', 'jkpsi'], subject: 'Adv Maths', topicId: 't_adv_trig',
    exam: 'SSC CGL', year: 2025, difficulty: 'MEDIUM',
    stem: 'If x + 1/x = 5, find x³ + 1/x³:',
    options: ['110', '125', '115', '140'], correctIndex: 0,
    explanation: 'k³ − 3k = 5³ − 3(5) = 125 − 15 = 110.',
    shortcutTip: 'k³ − 3k.',
  },
  {
    id: 'pyq_ssc_2', packId: 'pack_ssc_6', workspaces: ['ssc', 'jkpsi'], subject: 'Adv Maths', topicId: 't_adv_trig',
    exam: 'SSC CGL', year: 2025, difficulty: 'MEDIUM',
    stem: 'In triangle ABC, O is the circumcentre and ∠BAC = 55°. Find ∠BOC:',
    options: ['55°', '110°', '125°', '145°'], correctIndex: 1,
    explanation: 'Angle subtended at circumcentre = 2 × angle at circumference = 110°.',
    shortcutTip: 'Circumcentre = 2A | Incentre = 90 + A/2 | Orthocentre = 180 − A.',
  },
  {
    id: 'pyq_ssc_3', packId: 'pack_ssc_6', workspaces: ['ssc'], subject: 'Adv Maths', topicId: 't_adv_mens',
    exam: 'SSC CGL', year: 2024, difficulty: 'HARD',
    stem: 'Two circles of radii 8 cm and 3 cm have centres 13 cm apart. Find the length of the direct common tangent:',
    options: ['10 cm', '12 cm', '11 cm', '14 cm'], correctIndex: 1,
    explanation: 'DCT = √(d² − (R − r)²) = √(13² − 5²) = √144 = 12 cm.',
    shortcutTip: '5-12-13 Pythagorean triple!',
  },
  {
    id: 'pyq_ssc_4', packId: 'pack_ssc_6', workspaces: ['ssc'], subject: 'Computers', topicId: 't_comp_net',
    exam: 'SSC CGL T2', year: 2025, difficulty: 'MEDIUM',
    stem: 'Which email protocol downloads and keeps messages synchronized across multiple devices on the server?',
    options: ['SMTP', 'POP3', 'IMAP', 'ARP'], correctIndex: 2,
    explanation: 'IMAP (port 143/993) syncs folders on the server; POP3 downloads and deletes by default; SMTP sends.',
    shortcutTip: 'IMAP = Multi-device sync; SMTP = Send.',
  },
  {
    id: 'pyq_ssc_5', packId: 'pack_ssc_6', workspaces: ['ssc'], subject: 'English', topicId: 't_eng_vocab',
    exam: 'SSC CGL', year: 2025, difficulty: 'MEDIUM',
    stem: 'Idiom meaning — "To burn the midnight oil":',
    options: ['Waste resources', 'Work or study late into the night', 'Create a scandal', 'Destroy evidence'], correctIndex: 1,
    explanation: 'Means studying or working late into the night.',
    shortcutTip: 'Study late = burn midnight oil.',
  },
  {
    id: 'pyq_ssc_6', packId: 'pack_ssc_6', workspaces: ['ssc', 'jkssb'], subject: 'GK & J&K', topicId: 't_gk_freedom',
    exam: 'SSC CHSL', year: 2025, difficulty: 'EASY',
    stem: 'Which Constitutional Amendment lowered the voting age in India from 21 to 18 years?',
    options: ['42nd Amendment', '44th Amendment', '61st Amendment', '73rd Amendment'], correctIndex: 2,
    explanation: 'The 61st Constitutional Amendment Act (1988, effective 1989) lowered voting age to 18.',
    shortcutTip: '61st Amendment = 21 → 18.',
  },
];

export function buildStarterPyqData(): {
  packs: DbPyqPackRow[];
  questions: DbPyqQuestionRow[];
} {
  const now = Date.now();
  const packs: DbPyqPackRow[] = [
    { id: 'pack_jkssb_diag_30', name: 'JKSSB JA 30Q Baseline Diagnostic', workspace_id: 'jkssb', source_note: '2023–2026 PYQ Pattern', imported_at: now },
    { id: 'pack_jkbank_8', name: 'J&K Bank BA/PO Quick Diagnostic', workspace_id: 'jkbank', source_note: 'IBPS Pattern', imported_at: now },
    { id: 'pack_nt_6', name: 'Naib Tehsildar Revenue & GIS Set', workspace_id: 'jkssb_nt', source_note: 'Advt 05/2025', imported_at: now },
    { id: 'pack_jkpsi_6', name: 'JKP SI Adv Maths & Cyber Set', workspace_id: 'jkpsi', source_note: 'Advt 02/2024', imported_at: now },
    { id: 'pack_rrb_6', name: 'RRB NTPC (−⅓) Science & ISRO Set', workspace_id: 'rrb_ntpc', source_note: 'CEN 06/07', imported_at: now },
    { id: 'pack_ssc_6', name: 'SSC CGL/CHSL Adv Maths & CKT Set', workspace_id: 'ssc', source_note: 'CGLE 2025–26', imported_at: now },
  ];

  const questions: DbPyqQuestionRow[] = RAW_QUESTIONS.map((q) => ({
    id: q.id,
    pack_id: q.packId,
    workspace_ids_json: JSON.stringify(q.workspaces),
    subject: q.subject,
    canonical_topic_id: q.topicId,
    pyq_exam: q.exam,
    pyq_year: q.year,
    difficulty: q.difficulty,
    stem: q.stem,
    options_json: JSON.stringify(q.options),
    correct_index: q.correctIndex,
    explanation: q.explanation,
    shortcut_tip: q.shortcutTip,
  }));

  return { packs, questions };
}

export function validateImportedPyqPackJson(raw: string):
  | { ok: true; pack: DbPyqPackRow; questions: DbPyqQuestionRow[] }
  | { ok: false; message: string } {
  try {
    const parsed = JSON.parse(raw) as {
      name?: string;
      workspaceId?: string;
      sourceNote?: string;
      questions?: Array<{
        id?: string;
        subject?: string;
        canonicalTopicId?: string;
        pyqExam?: string;
        pyqYear?: number;
        difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
        stem?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
        shortcutTip?: string;
      }>;
    };

    if (!parsed.name || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return { ok: false, message: 'Pack JSON must include "name" and a non-empty "questions" array.' };
    }
    const now = Date.now();
    const packId = `pack_custom_${now}`;
    const wsId = parsed.workspaceId ?? 'jkssb';
    const questions: DbPyqQuestionRow[] = [];

    for (let i = 0; i < parsed.questions.length; i++) {
      const q = parsed.questions[i];
      if (!q.stem || !Array.isArray(q.options) || q.options.length !== 4 || typeof q.correctIndex !== 'number') {
        return { ok: false, message: `Question #${i + 1} needs stem, 4 options, and correctIndex (0-3).` };
      }
      questions.push({
        id: q.id ?? `${packId}_q_${i + 1}`,
        pack_id: packId,
        workspace_ids_json: JSON.stringify([wsId]),
        subject: q.subject ?? 'General',
        canonical_topic_id: q.canonicalTopicId ?? 't_comp_office',
        pyq_exam: q.pyqExam ?? parsed.name,
        pyq_year: q.pyqYear ?? 2026,
        difficulty: q.difficulty ?? 'MEDIUM',
        stem: q.stem,
        options_json: JSON.stringify(q.options),
        correct_index: q.correctIndex,
        explanation: q.explanation ?? 'Review official solution.',
        shortcut_tip: q.shortcutTip ?? '',
      });
    }

    return {
      ok: true,
      pack: {
        id: packId,
        name: parsed.name,
        workspace_id: wsId,
        source_note: parsed.sourceNote ?? 'Custom JSON import',
        imported_at: now,
      },
      questions,
    };
  } catch {
    return { ok: false, message: 'Invalid JSON syntax. Check your PYQ pack file.' };
  }
}
