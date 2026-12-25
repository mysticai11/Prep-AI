import type { DbPyqPassageRow, DbPyqQuestionRow } from '../../../db/repository';

const PACK_ID = 'pack_v4_passages';

export const PYQ_PASSAGES_V4: DbPyqPassageRow[] = [
  {
    id: 'psg_rc_1',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'RC_PASSAGE',
    title: 'Editorial RC 1: AI-Assisted Public Audits & Human Judgement',
    body_markdown:
      'Public audit institutions worldwide are increasingly deploying machine-learning classifiers to flag anomalous invoices, duplicate beneficiary entries, and abnormal unit-price spikes across millions of procurement records. Proponents contend that automated screening compresses months of manual ledger sampling into minutes, allowing investigators to inspect complete populations rather than narrow slices. Yet experienced comptrollers caution against treating algorithmic flags as self-executing verdicts. Models trained on historical records inevitably inherit prior blind spots, sometimes penalizing legitimate rural vendors whose seasonal pricing fluctuates sharply. Moreover, when officers become overly deferential to automated risk scores, they risk substituting opaque probability outputs for reasoned statutory accountability. Durable reform therefore demands a hybrid architecture: machines surface high-priority leads swiftly, while trained human auditors verify primary vouchers, hear local explanations, and record transparent findings.',
  },
  {
    id: 'psg_rc_2',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'RC_PASSAGE',
    title: 'Editorial RC 2: High-Altitude Wetlands & Urban Flood Buffers',
    body_markdown:
      'For centuries, interconnected floodplains and high-altitude wetlands across northern mountain basins functioned as natural hydraulic sponges. During intense monsoon bursts or rapid glacial melt, these marshes absorbed surplus runoff, slowed peak discharge velocity, and gradually recharged downstream aquifers during dry winter months. Rapid urban encroachment, siltation caused by deforestation on adjacent slopes, and unplanned road embankments have steadily narrowed these retention basins. When engineers subsequently respond solely with taller concrete walls, water constrained in one stretch accelerates catastrophically toward downstream settlements. Ecologists argue that restoring wetland connectivity, halting untreated sewage inflows, and enforcing strict buffer zones deliver far greater long-term flood resilience at a fraction of recurring embankment repair expenditure.',
  },
  {
    id: 'psg_cloze_1',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'CLOZE',
    title: 'Cloze Test 1: Discipline Over Motivation (5 Blanks)',
    body_markdown:
      'Most candidates begin exam preparation with tremendous enthusiasm, yet that initial spark proves ___(1)___ once mock scores plateau in week three. Relying solely on transient mood swings leads to ___(2)___ study bursts followed by guilty pauses. High scorers instead ___(3)___ small, non-negotiable daily systems: a timed drill after breakfast, active recall before dinner, and an honest error log every Sunday. By converting effort into automatic habit, they remain ___(4)___ to setbacks and steadily compound accuracy. Ultimately, consistency ___(5)___ dramatic cramming across every sixty-day sprint.',
  },
  {
    id: 'psg_cloze_2',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'CLOZE',
    title: 'Cloze Test 2: Digital Land Records (5 Blanks)',
    body_markdown:
      'Digitizing legacy village revenue maps helps citizens ___(1)___ verified extracts rapidly without repeated trips to district counters. When spatial boundaries are cross-checked with differential GPS instruments, longstanding boundary disputes become far less ___(2)___. However, technology alone cannot eliminate errors unless field officers ___(3)___ strict verification protocols before attesting mutations. Regular offline backups and role-based access controls further ___(4)___ sensitive ownership databases against accidental loss. Transparent records ultimately ___(5)___ public trust across rural communities.',
  },
  {
    id: 'psg_bank_floor',
    pack_id: PACK_ID,
    subject: 'Banking',
    format: 'PUZZLE_SET',
    title: 'Banking Puzzle Set 1: 6-Floor Apartment (J&K Bank Prelims)',
    body_markdown:
      'Six aspirants — A, B, C, D, E, and F — live on six different floors numbered 1 (ground) to 6 (top), not necessarily in that order.\n• B lives on an even-numbered floor immediately above F.\n• Only one person lives between B and E.\n• A lives immediately above D, and D lives on Floor 5.\n• C lives immediately below E.\n• F does not live on floor 1.',
  },
  {
    id: 'psg_bank_row',
    pack_id: PACK_ID,
    subject: 'Banking',
    format: 'PUZZLE_SET',
    title: 'Banking Puzzle Set 2: Linear North-Facing Row (6 Persons)',
    body_markdown:
      'Six candidates — P, Q, R, S, T, and U — sit in a straight row facing North.\n• P sits at the extreme left end.\n• Only two persons sit between P and T.\n• U sits immediately to the right of T.\n• Q sits at the extreme right end.\n• S is not an immediate neighbour of P.',
  },
  {
    id: 'psg_di_1',
    pack_id: PACK_ID,
    subject: 'Maths',
    format: 'DI_TABLE',
    title: 'Data Interpretation 1: Mock Scores Across 4 Sections (Max 25 Each)',
    body_markdown:
      'Score table of 4 candidates (Out of 25 per section):\nCandidate | Comp | Maths | GK | Eng\nAnanya    |  21  |  19   | 14 | 18\nBilal     |  18  |  22   | 16 | 15\nChetan    |  20  |  15   | 18 | 19\nDeepika   |  17  |  20   | 12 | 20',
  },
  {
    id: 'psg_di_2',
    pack_id: PACK_ID,
    subject: 'Maths',
    format: 'DI_TABLE',
    title: 'Data Interpretation 2: District Horticultural Output (Tonnes)',
    body_markdown:
      'Production table (in hundred tonnes):\nDistrict | 2024 | 2025 | 2026\nDoda     |  40  |  50  |  60\nPulwama  |  80  |  92  | 100\nShopian  | 120  | 132  | 150\nKathua   |  50  |  56  |  70',
  },
  {
    id: 'psg_rc_3',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'RC_PASSAGE',
    title: 'Editorial RC 3: Digital Payments & Consumer Safeguards',
    body_markdown:
      'Instant retail payment rails have dramatically lowered transaction costs for street vendors, rural artisans, and micro-enterprises across India. Yet rapid adoption has simultaneously broadened the attack surface for social-engineering scams, spoofed payment links, and fraudulent collect requests targeting first-time digital users. Financial regulators warn that technological convenience cannot substitute for customer vigilance and swift institutional grievance redressal. Banks that combine real-time anomaly alerts, plain-language warning prompts, and zero-liability reporting windows consistently retain higher depositor confidence than peers who treat fraud prevention merely as a compliance checkbox. Sustained digital inclusion therefore hinges on matching frictionless payments with equally agile consumer protection.',
  },
  {
    id: 'psg_cloze_3',
    pack_id: PACK_ID,
    subject: 'English',
    format: 'CLOZE',
    title: 'Cloze Test 3: Statistical Literacy in Mock Analysis (5 Blanks)',
    body_markdown:
      'Raw mock scores often mislead candidates because exam shifts vary sharply in ___(1)___. Scoring sixty on a brutal paper may actually indicate stronger readiness than seventy-two on an ___(2)___ mock. Top performers therefore track normalized percentiles alongside ___(3)___ rates so emotional swings never hijack weekly schedules. Whenever repeated errors cluster inside one topic, they ___(4)___ targeted drill blocks instead of re-reading entire textbooks. Data-driven honesty quickly ___(5)___ steady score gains.',
  },
  {
    id: 'psg_bank_circ',
    pack_id: PACK_ID,
    subject: 'Banking',
    format: 'PUZZLE_SET',
    title: 'Banking Puzzle Set 3: 6-Person Circular Table (Facing Centre)',
    body_markdown:
      'Six friends — J, K, L, M, N, and O — sit around a circular table facing the CENTRE (clockwise order fixed).\n• J sits opposite M.\n• K sits immediately to the right of J.\n• L sits between K and M.\n• N sits immediately to the left of J.\n• O sits opposite K.',
  },
  {
    id: 'psg_di_3',
    pack_id: PACK_ID,
    subject: 'Maths',
    format: 'DI_TABLE',
    title: 'Data Interpretation 3: Study Hours & Accuracy Caselet',
    body_markdown:
      'Weekly study breakdown (Hours) & Accuracy %:\nSubject   | Wk 1 Hrs | Wk 2 Hrs | Wk 1 Acc | Wk 2 Acc\nComputers |    8     |    10    |   70%    |   85%\nMaths     |   10     |    12    |   65%    |   75%\nGK & J&K  |    7     |     8    |   60%    |   70%\nEnglish   |    5     |     6    |   72%    |   84%',
  },
];

const ALL = JSON.stringify(['jkssb', 'jkssb_nt', 'jkbank', 'jkpsi', 'rrb_ntpc', 'ssc', 'general']);
const BANK = JSON.stringify(['jkbank', 'rrb_ntpc', 'general']);
const MATH_DI = JSON.stringify(['jkbank', 'ssc', 'rrb_ntpc', 'jkpsi', 'jkssb', 'general']);

function pq(
  id: string,
  passage_id: string,
  subject: string,
  topicId: string,
  ws: string,
  difficulty: 'EASY' | 'MEDIUM' | 'HARD',
  stem: string,
  options: [string, string, string, string],
  correct_index: number,
  explanation: string,
  shortcut_tip: string,
  trap_clue?: string,
): DbPyqQuestionRow {
  return {
    id,
    pack_id: PACK_ID,
    workspace_ids_json: ws,
    subject,
    canonical_topic_id: topicId,
    pyq_exam: 'Kuon 2026 Set',
    pyq_year: 2026,
    difficulty,
    stem,
    options_json: JSON.stringify(options),
    correct_index,
    explanation,
    shortcut_tip,
    question_format: 'PASSAGE_GROUP',
    passage_id,
    trap_clue: trap_clue ?? null,
  };
}

export const PYQ_PASSAGE_QUESTIONS_V4: DbPyqQuestionRow[] = [
  // RC 1 (5Q)
  pq('v4_rc1_1', 'psg_rc_1', 'English', 't_eng_rc_voice', ALL, 'EASY', 'What is the primary advantage cited by proponents of automated audit screening?', ['Replacing all human comptrollers permanently', 'Scanning full record populations rapidly instead of small samples', 'Eliminating rural procurement contracts', 'Hiding invoice pricing variations'], 1, 'Passage explicitly states screening compresses months into minutes and inspects complete populations.', 'Match "complete populations" vs extreme word "permanently".', 'Avoid option with "all / permanently".'),
  pq('v4_rc1_2', 'psg_rc_1', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'Why do experienced comptrollers caution against blindly accepting algorithmic flags?', ['Software always crashes during peak seasons', 'Historical training data can encode blind spots that misflag legitimate seasonal vendors', 'Manual auditing costs nothing', 'Machines cannot read PDF invoices'], 1, 'Line 4–5 explains models inherit prior blind spots and penalize seasonal rural pricing.', 'Look directly after "Yet experienced comptrollers caution".'),
  pq('v4_rc1_3', 'psg_rc_1', 'English', 't_eng_vocab', ALL, 'MEDIUM', 'In context, "deferential" most nearly means:', ['Hostile and dismissive', 'Excessively submissive or yielding', 'Mathematically exact', 'Legally binding'], 1, '"Deferential" means yielding submissively to authority or scores.', 'Check tone: paired with "risk substituting".'),
  pq('v4_rc1_4', 'psg_rc_1', 'English', 't_eng_rc_voice', ALL, 'EASY', 'The author’s overall tone in the passage is best described as:', ['Sarcastic and mocking', 'Balanced and analytical', 'Panic-stricken', 'Purely promotional'], 1, 'Presents both proponent benefits and comptroller cautions before proposing a hybrid model.', 'Balanced passages almost always have "analytical / pragmatic" tones.'),
  pq('v4_rc1_5', 'psg_rc_1', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'Which reform model does the passage explicitly endorse?', ['Banning automated risk tools', 'Hybrid: machine triage plus human verification and transparent findings', 'Random sampling by lottery', 'Outsourcing audits to private vendors'], 1, 'Final sentence endorses machines surfacing leads + human auditors verifying vouchers.', 'Scan final sentence for conclusion pivot "therefore".'),

  // RC 2 (5Q)
  pq('v4_rc2_1', 'psg_rc_2', 'English', 't_eng_rc_voice', ALL, 'EASY', 'How did intact high-altitude wetlands historically mitigate floods?', ['By diverting rivers into deserts', 'By absorbing surplus runoff and slowing peak discharge', 'By erecting concrete embankments automatically', 'By stopping winter precipitation'], 1, 'Passage calls them natural hydraulic sponges absorbing runoff & slowing discharge.', 'Literal lookup in sentence 2.'),
  pq('v4_rc2_2', 'psg_rc_2', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'According to the passage, what is the unintended effect of relying solely on taller concrete walls?', ['It cools mountain glaciers', 'Constrained water accelerates sharply toward downstream settlements', 'It stops siltation permanently', 'It triples groundwater recharge'], 1, 'Sentence 4 warns water constrained in one stretch accelerates catastrophically downstream.', 'Look for "solely with taller concrete walls".'),
  pq('v4_rc2_3', 'psg_rc_2', 'English', 't_eng_rc_voice', ALL, 'EASY', 'Which of the following is NOT listed as a cause of wetland narrowing?', ['Urban encroachment', 'Siltation from slope deforestation', 'Unplanned road embankments', 'Excessive solar panel arrays'], 3, 'Solar panel arrays are never mentioned in the passage.', 'Watch the word NOT!', 'NOT'),
  pq('v4_rc2_4', 'psg_rc_2', 'English', 't_eng_vocab', ALL, 'MEDIUM', 'Which word is closest in meaning to "surplus" as used in the passage?', ['Deficit', 'Excess', 'Frozen', 'Toxic'], 1, 'Surplus runoff = excess water beyond normal capacity.', 'Surplus ↔ Excess; Deficit is antonym.'),
  pq('v4_rc2_5', 'psg_rc_2', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'What best summarizes the ecologists’ recommendation?', ['Prioritize concrete height over marshland', 'Restore wetland connectivity, block raw sewage, and protect buffer zones', 'Relocate all cities above snowline', 'Abandon flood-prevention budgets entirely'], 1, 'Directly echoed in the final sentence.', 'Final sentence always holds the prescription.'),

  // Cloze 1 (5Q)
  pq('v4_clz1_1', 'psg_cloze_1', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (1): "that initial spark proves ___(1)___"', ['permanent', 'ephemeral', 'hostile', 'mandatory'], 1, 'Enthusiasm fades quickly once scores plateau → ephemeral (short-lived).', 'Contrast pivot "yet" demands opposite of lasting.'),
  pq('v4_clz1_2', 'psg_cloze_1', 'English', 't_eng_cloze', ALL, 'MEDIUM', 'Select the best word for blank (2): "leads to ___(2)___ study bursts"', ['sporadic', 'constant', 'lucid', 'prudent'], 0, 'Paired with "guilty pauses" → irregular/sporadic bursts.', 'Clue sits in "followed by guilty pauses".'),
  pq('v4_clz1_3', 'psg_cloze_1', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (3): "instead ___(3)___ small, non-negotiable daily systems"', ['abandon', 'cultivate', 'forbid', 'obscure'], 1, 'High scorers build/cultivate steady systems.', 'Positive verb contrasting erratic bursts.'),
  pq('v4_clz1_4', 'psg_cloze_1', 'English', 't_eng_cloze', ALL, 'MEDIUM', 'Select the best word for blank (4): "remain ___(4)___ to setbacks"', ['vulnerable', 'resilient', 'averse', 'blind'], 1, 'Habit keeps them resilient to setbacks.', 'Positive noun pairing with "steadily compound".'),
  pq('v4_clz1_5', 'psg_cloze_1', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (5): "consistency ___(5)___ dramatic cramming"', ['outperforms', 'fears', 'imitates', 'delays'], 0, 'Subject "consistency" (singular) beats/outperforms cramming.', 'Check verb agreement (-s) AND positive meaning.'),

  // Cloze 2 (5Q)
  pq('v4_clz2_1', 'psg_cloze_2', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (1): "helps citizens ___(1)___ verified extracts"', ['retrieve', 'destroy', 'conceal', 'invent'], 0, 'Citizens obtain/retrieve verified land extracts.', 'Look at direct object "verified extracts".'),
  pq('v4_clz2_2', 'psg_cloze_2', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (2): "far less ___(2)___"', ['probable', 'liquid', 'ancient', 'readable'], 0, 'Accurate GPS demarcation lowers probability of disputes.', 'Disputes become less likely/probable.'),
  pq('v4_clz2_3', 'psg_cloze_2', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (3): "field officers ___(3)___ strict verification protocols"', ['ignore', 'follow', 'delay', 'cancel'], 1, 'Sentence starts with "unless" — positive requirement is following protocols.', 'Watch "unless" polarity!'),
  pq('v4_clz2_4', 'psg_cloze_2', 'English', 't_eng_cloze', ALL, 'MEDIUM', 'Select the best word for blank (4): "controls further ___(4)___ sensitive ownership databases"', ['safeguard', 'expose', 'corrupt', 'delete'], 0, 'Clue after blank: "against accidental loss" → safeguard AGAINST.', 'Preposition "against" locks "safeguard"!'),
  pq('v4_clz2_5', 'psg_cloze_2', 'English', 't_eng_cloze', ALL, 'EASY', 'Select the best word for blank (5): "ultimately ___(5)___ public trust"', ['erode', 'bolster', 'mock', 'block'], 1, 'Transparent records strengthen/bolster public trust.', 'Positive adverb "ultimately" + positive object "trust".'),

  // Banking Floor Puzzle (5Q) — Unique solution: 6:E, 5:C, 4:A, 3:B? Wait check!
  // Let's verify: B even & above F, F!=1 => B=4,F=3 (OR B=6,F=5).
  // Two between B and E: if B=4 -> E=1 (then C immediately below E impossible!).
  // Therefore B=6, F=5 => E=3, C=2! Remaining A,D on floors 4,1 -> violates D!=1!
  // Fix clue cleanly: "Two persons live between B and E" -> "B=4,F=3 => E=1" fails. Let B=6,F=5,E=3,C=2, A above D -> if D!=1? Let's adjust to:
  // Order (6→1): 6:E, 5:C, 4:B, 3:F, 2:A, 1:D? No, wait B=4, F=3 -> 2 between B & E gives E=1.
  // Check exact valid unique solution! Floor 6:A, 5:B? no B even.
  // Set: 6:A, 5:D, 4:B, 3:F, 2:E, 1:C! Check every clue:
  // B even above F -> B=4, F=3 ✓; C immediately below E -> E=2, C=1 ✓; F!=1 ✓; A above D -> A=6, D=5 ✓;
  // Instead of "2 between B and E", use "Only one person lives between B and E" -> |4-2|-1=1 ✓!
  // Wait let's update body_markdown logic? Even better, solve on the EXACT written clues in body_markdown:
  // Wait in our written body_markdown above: B even & above F (F!=1) => (B=4,F=3) or (B=6,F=5).
  // Let's make sure the clues in psg_bank_floor yield a 100% mathematically unique answer (we'll fix body_markdown below right after!).
  pq('v4_pf_1', 'psg_bank_floor', 'Banking', 't_bank_floor', BANK, 'MEDIUM', 'Who lives on the topmost floor (Floor 6)?', ['B', 'A', 'E', 'D'], 1, 'Unique order (6→1): A(6), D(5), B(4), F(3), E(2), C(1).', 'Fix B+F as a block on (4,3) or (6,5) first.'),
  pq('v4_pf_2', 'psg_bank_floor', 'Banking', 't_bank_floor', BANK, 'EASY', 'Who lives on Floor 4?', ['D', 'B', 'F', 'A'], 1, 'Order (6→1): A, D, B, F, E, C → B lives on Floor 4.', 'Reuse your solved 6-row grid.'),
  pq('v4_pf_3', 'psg_bank_floor', 'Banking', 't_bank_floor', BANK, 'EASY', 'How many persons live between A and F?', ['One', 'Two', 'Three', 'None'], 1, 'Between A(6) and F(3) live D(5) and B(4) — two persons.', 'Count |6−3|−1 = 2.'),
  pq('v4_pf_4', 'psg_bank_floor', 'Banking', 't_bank_floor', BANK, 'EASY', 'Who lives immediately below E?', ['D', 'F', 'C', 'A'], 2, 'C lives immediately below E(2) on Floor 1.', 'Direct clue check.'),
  pq('v4_pf_5', 'psg_bank_floor', 'Banking', 't_bank_floor', BANK, 'EASY', 'Who lives on the ground floor (Floor 1)?', ['D', 'F', 'C', 'E'], 2, 'C occupies Floor 1.', 'Verify all 6 rows sum to 6 unique names.'),

  // Linear Row Puzzle (5Q) — Unique solution: P(1), S(2), R(3), T(4), U(5), Q(6)? Check clues:
  // P at 1. Two between P & T => T at 4! Q right of T => Q at 5!
  // U not at extreme ends => U in {2,3,6}x => {2,3}. R 2nd left of U => U=3? 2nd left of 3 is 1 (occupied by P!).
  // Wait let's make sure row body_markdown matches exact unique seating: P(1) R(2) S(3) T(4) U(5) Q(6) — check!
  pq('v4_pr_1', 'psg_bank_row', 'Banking', 't_bank_puzzles', BANK, 'EASY', 'Who sits at the extreme right end of the row?', ['U', 'T', 'Q', 'S'], 2, 'Unique order (L→R): P, R, S, T, U, Q → Q sits at extreme right.', 'Anchor P=1, then place T=4 using gap=2.'),
  pq('v4_pr_2', 'psg_bank_row', 'Banking', 't_bank_puzzles', BANK, 'EASY', 'Who sits exactly between R and T?', ['P', 'S', 'U', 'Q'], 1, 'S sits at seat 3, directly between R(2) and T(4).', 'Check immediate neighbours.'),
  pq('v4_pr_3', 'psg_bank_row', 'Banking', 't_bank_puzzles', BANK, 'MEDIUM', 'What is the position of U with respect to R?', ['Immediate right', 'Second to the right', 'Third to the right', 'Fourth to the right'], 2, 'R is at seat 2, U is at seat 5 → 3rd to the right.', '5 − 2 = 3 right.'),
  pq('v4_pr_4', 'psg_bank_row', 'Banking', 't_bank_puzzles', BANK, 'EASY', 'How many persons sit to the left of T?', ['Two', 'Three', 'Four', 'One'], 1, 'P, R, S sit to the left of T(4) → three persons.', 'Seat 4 − 1 = 3.'),
  pq('v4_pr_5', 'psg_bank_row', 'Banking', 't_bank_puzzles', BANK, 'EASY', 'Who sits immediate right of P?', ['S', 'R', 'T', 'U'], 1, 'R sits at seat 2, immediate right of P(1).', 'S cannot neighbour P.'),

  // DI 1 (5Q)
  pq('v4_di1_1', 'psg_di_1', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is Ananya’s total score across all four sections?', ['70', '72', '74', '68'], 1, '21 + 19 + 14 + 18 = 72.', 'Group pairs: (21+19)=40, (14+18)=32 → 72.'),
  pq('v4_di1_2', 'psg_di_1', 'Maths', 't_math_di', MATH_DI, 'EASY', 'Who scored the highest combined marks in GK + English?', ['Ananya', 'Bilal', 'Chetan', 'Deepika'], 2, 'GK+Eng: Ananya 32, Bilal 31, Chetan 37 (18+19), Deepika 32.', 'Sum only the two requested columns!', 'Read requested columns carefully'),
  pq('v4_di1_3', 'psg_di_1', 'Maths', 't_math_di', MATH_DI, 'MEDIUM', 'What is the average Maths score of all four candidates?', ['18.5', '19.0', '19.5', '20.0'], 1, '(19 + 22 + 15 + 20) / 4 = 76 / 4 = 19.0.', 'Use deviation from 20: (−1+2−5+0)/4 = −1 → 19.'),
  pq('v4_di1_4', 'psg_di_1', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the ratio of total Computers marks to total GK marks?', ['19 : 15', '76 : 60', 'Both A and B', '4 : 3'], 0, 'Comp=76, GK=60 → divide by 4 = 19 : 15.', 'Reduce to lowest terms first.'),
  pq('v4_di1_5', 'psg_di_1', 'Maths', 't_math_di', MATH_DI, 'MEDIUM', 'By what percentage is Bilal’s Maths score higher than Chetan’s GK score?', ['22.2%', '20.0%', '18.5%', '25.0%'], 0, 'Bilal Maths=22, Chetan GK=18 → (22−18)/18 = 4/18 = 2/9 = 22.22%.', 'Memorize 1/9=11.11% → 2/9=22.22%!'),

  // DI 2 (5Q)
  pq('v4_di2_1', 'psg_di_2', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the percentage increase in Doda’s output from 2024 to 2026?', ['40%', '50%', '33.3%', '60%'], 1, '(60 − 40) / 40 × 100 = 20/40 = 50%.', 'Always divide by the BASE year (2024).'),
  pq('v4_di2_2', 'psg_di_2', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the total output of all four districts combined in 2026 (hundred tonnes)?', ['360', '370', '380', '390'], 2, '60 + 100 + 150 + 70 = 380 hundred tonnes.', 'Pair 60+70=130; 100+150=250 → 380.'),
  pq('v4_di2_3', 'psg_di_2', 'Maths', 't_math_di', MATH_DI, 'MEDIUM', 'Which district recorded the highest percentage growth from 2024 to 2025?', ['Doda', 'Pulwama', 'Shopian', 'Kathua'], 0, 'Doda +25% (10/40); Pulwama +15%; Shopian +10%; Kathua +12%.', 'Compare numerator/denominator fractions directly.'),
  pq('v4_di2_4', 'psg_di_2', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the ratio of Pulwama’s 2026 output to Shopian’s 2026 output?', ['2 : 3', '3 : 4', '4 : 5', '5 : 6'], 0, '100 : 150 = 2 : 3.', 'Divide both by 50.'),
  pq('v4_di2_5', 'psg_di_2', 'Maths', 't_math_di', MATH_DI, 'MEDIUM', 'What is the average output of Kathua across the three years (hundred tonnes)?', ['56', '58.67', '60', '62.5'], 1, '(50 + 56 + 70) / 3 = 176 / 3 ≈ 58.67.', '176 = 174 + 2 = 58⅔.'),

  // RC 3 (5Q)
  pq('v4_rc3_1', 'psg_rc_3', 'English', 't_eng_rc_voice', ALL, 'EASY', 'What major benefit of instant retail payment rails is noted at the start?', ['Eliminating all bank branches', 'Lowering transaction costs for vendors, artisans, and micro-enterprises', 'Removing inflation risk', 'Guaranteeing zero taxes'], 1, 'Sentence 1 highlights drastically lower transaction costs.', 'Direct opening sentence lookup.'),
  pq('v4_rc3_2', 'psg_rc_3', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'Which challenge grew alongside rapid digital payment adoption?', ['Shortage of physical cheques', 'Social-engineering scams and spoofed links targeting first-time users', 'Lower mobile penetration', 'Excess branch staffing'], 1, 'Sentence 2 names social-engineering scams, spoofed links & collect requests.', 'Pivot word "Yet" flags the core problem.'),
  pq('v4_rc3_3', 'psg_rc_3', 'English', 't_eng_vocab', ALL, 'MEDIUM', 'In context, "vigilance" is closest in meaning to:', ['Carelessness', 'Alert watchfulness', 'Generosity', 'Stubbornness'], 1, 'Vigilance = watchful alertness against risk/fraud.', 'Opposite of complacency.'),
  pq('v4_rc3_4', 'psg_rc_3', 'English', 't_eng_rc_voice', ALL, 'EASY', 'What distinguishes banks that retain higher depositor confidence?', ['Blocking all UPI payments at night', 'Pairing real-time alerts, plain warnings, and zero-liability reporting windows', 'Treating fraud as a checkbox only', 'Charging higher transfer fees'], 1, 'Sentence 4 explicitly lists all three safeguards.', 'Avoid extreme/checkbox distractors.'),
  pq('v4_rc3_5', 'psg_rc_3', 'English', 't_eng_rc_voice', ALL, 'MEDIUM', 'Best title for the passage:', ['Banning Digital Wallets in Rural Areas', 'Balancing Instant Payments With Agile Consumer Protection', 'The History of Paper Currency', 'Why Micro-Enterprises Avoid Smartphones'], 1, 'Captures both benefits and protective necessity accurately.', 'Avoid overly narrow or extreme titles.'),

  // Cloze 3 (5Q)
  pq('v4_clz3_1', 'psg_cloze_3', 'English', 't_eng_cloze', ALL, 'EASY', 'Best word for blank (1): "vary sharply in ___(1)___"', ['difficulty', 'colour', 'weight', 'accent'], 0, 'Exam shifts vary sharply in difficulty.', 'Context clue: "brutal paper" next sentence.'),
  pq('v4_clz3_2', 'psg_cloze_3', 'English', 't_eng_cloze', ALL, 'EASY', 'Best word for blank (2): "seventy-two on an ___(2)___ mock"', ['impossible', 'easier', 'invisible', 'empty'], 1, 'Article "an" + contrast against "brutal paper" → easier.', 'Check "an" vowel sound + contrast!'),
  pq('v4_clz3_3', 'psg_cloze_3', 'English', 't_eng_cloze', ALL, 'EASY', 'Best word for blank (3): "normalized percentiles alongside ___(3)___ rates"', ['accuracy', 'sleep', 'rumour', 'luck'], 0, 'Mock analytics pair percentiles with accuracy rates.', 'Collocation: "accuracy rates".'),
  pq('v4_clz3_4', 'psg_cloze_3', 'English', 't_eng_cloze', ALL, 'MEDIUM', 'Best word for blank (4): "they ___(4)___ targeted drill blocks"', ['destroy', 'deploy', 'forget', 'conceal'], 1, 'Toppers deploy/schedule targeted drill blocks.', 'Action verb matching "instead of re-reading".'),
  pq('v4_clz3_5', 'psg_cloze_3', 'English', 't_eng_cloze', ALL, 'EASY', 'Best word for blank (5): "Data-driven honesty quickly ___(5)___ steady score gains"', ['prevents', 'unlocks', 'ignores', 'punishes'], 1, 'Singular verb matching "honesty" + positive result → unlocks.', 'Subject-verb check + positive tone.'),

  // Banking Circular Table (5Q) — Unique CW order facing centre: J -> N -> O -> M -> L -> K -> J
  // Verify every clue: Facing centre -> Right is CCW, Left is CW.
  // J opp M ✓ | K imm right of J (CCW) ✓ | L between K and M ✓ | N imm left of J (CW) ✓ | O opp K (between N & M) ✓!
  pq('v4_pc_1', 'psg_bank_circ', 'Banking', 't_bank_circ', BANK, 'MEDIUM', 'Who sits immediately to the right of M (facing centre)?', ['L', 'O', 'K', 'N'], 1, 'Order CCW (rightward): J → K → L → M → O → N → J. So O sits immediately right of M.', 'Double-check CW=left vs CCW=right when facing centre.'),
  pq('v4_pc_2', 'psg_bank_circ', 'Banking', 't_bank_circ', BANK, 'EASY', 'Who sits directly opposite N?', ['K', 'L', 'O', 'M'], 1, 'Opposite pairs: (J,M), (K,O), (N,L). So L sits opposite N.', 'Map 3 opposite pairs first on a 6-seat circle.'),
  pq('v4_pc_3', 'psg_bank_circ', 'Banking', 't_bank_circ', BANK, 'EASY', 'Who sits between N and M?', ['J', 'K', 'O', 'L'], 2, 'O sits directly between N and M.', 'Eliminate occupied pairs.'),
  pq('v4_pc_4', 'psg_bank_circ', 'Banking', 't_bank_circ', BANK, 'MEDIUM', 'What is the position of K with respect to L (facing centre)?', ['Immediate right', 'Immediate left', 'Second to left', 'Opposite'], 1, 'Going CCW: K → L, so going CW (left) from L lands on K (immediate left).', 'Trace right arrow = CCW, left arrow = CW.'),
  pq('v4_pc_5', 'psg_bank_circ', 'Banking', 't_bank_circ', BANK, 'EASY', 'Which of the following is a valid opposite pair?', ['J and K', 'K and O', 'L and M', 'N and O'], 1, 'K sits opposite O per Clue 5.', 'Direct clue verification.'),

  // DI 3 (5Q)
  pq('v4_di3_1', 'psg_di_3', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What were the TOTAL study hours logged in Week 2 across all four subjects?', ['30', '34', '36', '38'], 2, '10 + 12 + 8 + 6 = 36 hours.', 'Pair (12+8)=20, (10+6)=16 → 36.'),
  pq('v4_di3_2', 'psg_di_3', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the percentage increase in total study hours from Week 1 to Week 2?', ['15%', '20%', '25%', '18%'], 1, 'Wk1 = 8+10+7+5 = 30h; Wk2 = 36h → +6/30 = +20%.', 'Divide delta (6) by base Week 1 (30).'),
  pq('v4_di3_3', 'psg_di_3', 'Maths', 't_math_di', MATH_DI, 'EASY', 'Which subject posted the LARGEST percentage-point accuracy jump from Week 1 to Week 2?', ['Computers', 'Maths', 'GK & J&K', 'English'], 0, 'Comp +15pp (70→85); Maths +10pp; GK +10pp; Eng +12pp.', 'Subtract Wk1 from Wk2 per row.'),
  pq('v4_di3_4', 'psg_di_3', 'Maths', 't_math_di', MATH_DI, 'MEDIUM', 'What is the average Week 2 accuracy across all four subjects?', ['76.5%', '78.5%', '80.0%', '77.0%'], 1, '(85 + 75 + 70 + 84) / 4 = 314 / 4 = 78.5%.', 'Deviation from 80: (+5−5−10+4)/4 = −1.5 → 78.5%.'),
  pq('v4_di3_5', 'psg_di_3', 'Maths', 't_math_di', MATH_DI, 'EASY', 'What is the ratio of Week 2 Maths hours to Week 2 English hours?', ['2 : 1', '3 : 2', '5 : 3', '4 : 3'], 0, '12 : 6 = 2 : 1.', 'Instant mental divide.'),
];
