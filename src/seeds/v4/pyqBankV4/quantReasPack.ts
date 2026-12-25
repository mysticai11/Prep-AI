import type { DbPyqQuestionRow } from '../../../db/repository';

const PACK_ID = 'pack_v4_quant_reas';
const ALL = JSON.stringify(['jkssb', 'jkssb_nt', 'jkbank', 'jkpsi', 'rrb_ntpc', 'ssc', 'general']);
const NON_BANK = JSON.stringify(['jkssb', 'jkssb_nt', 'jkpsi', 'rrb_ntpc', 'ssc', 'general']);
const ADV = JSON.stringify(['ssc', 'jkpsi', 'rrb_ntpc', 'jkssb_nt', 'general']);
const NT = JSON.stringify(['jkssb_nt', 'general']);
const BANK = JSON.stringify(['jkbank', 'general']);

function qr(
  id: string,
  subject: string,
  topicId: string,
  ws: string,
  exam: string,
  year: number,
  difficulty: 'EASY' | 'MEDIUM' | 'HARD',
  stem: string,
  options: [string, string, string, string],
  correct_index: number,
  explanation: string,
  shortcut_tip: string,
): DbPyqQuestionRow {
  return {
    id,
    pack_id: PACK_ID,
    workspace_ids_json: ws,
    subject,
    canonical_topic_id: topicId,
    pyq_exam: exam,
    pyq_year: year,
    difficulty,
    stem,
    options_json: JSON.stringify(options),
    correct_index,
    explanation,
    shortcut_tip,
    question_format: 'SINGLE',
    passage_id: null,
    trap_clue: null,
  };
}

export const PYQ_QUANT_REAS_V4: DbPyqQuestionRow[] = [
  // ==================== ARITHMETIC & NUMBER SYSTEM (26) ====================
  qr('qr_m1', 'Maths', 't_math_num', NON_BANK, 'JKSSB JA', 2026, 'MEDIUM', 'How many trailing zeros are there at the end of 100! (100 factorial)?', ['20', '22', '24', '25'], 2, '⌊100/5⌋ + ⌊100/25⌋ = 20 + 4 = 24.', 'Divide repeatedly by 5 until quotient < 5.'),
  qr('qr_m2', 'Maths', 't_math_num', NON_BANK, 'SSC CGL', 2025, 'EASY', 'What is the unit digit of 7⁴³?', ['1', '3', '7', '9'], 1, '43 mod 4 = 3 → unit digit of 7³ = 343 → 3.', '7’s cyclicity is 4: {7,9,3,1}.'),
  qr('qr_m3', 'Maths', 't_math_num', NON_BANK, 'SSC CGL', 2025, 'MEDIUM', 'If the 5-digit number 43x28 is divisible by 88, what is the value of x?', ['2', '4', '6', '8'], 1, '88 = 8 × 11. 328 is divisible by 8. By 11 rule: |(4 + x + 8) − (3 + 2)| = |7 + x| = 11 ⇒ x = 4.', 'Check 8 rule first, then alternating sum for 11.'),
  qr('qr_m4', 'Maths', 't_math_lcm', NON_BANK, 'RRB NTPC', 2025, 'EASY', 'Three bells toll at intervals of 12, 18, and 24 seconds. If they toll together at 9:00 AM, when do they next toll together?', ['9:01:00 AM', '9:01:12 AM', '9:02:00 AM', '9:00:48 AM'], 1, 'LCM(12, 18, 24) = 72 seconds = 1 min 12 sec.', 'Take highest prime powers: 2³ × 3² = 72.'),
  qr('qr_m5', 'Maths', 't_math_pct', ALL, 'JKSSB JA', 2026, 'EASY', 'If A is 25% MORE than B, by what percentage is B LESS than A?', ['25%', '20%', '16.67%', '30%'], 1, '+1/4 (+25%) reverses to −1/(4+1) = −1/5 = 20%.', 'Use fraction reversal: +1/n ↔ −1/(n+1)!'),
  qr('qr_m6', 'Maths', 't_math_pct', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'In an exam, 65% passed in Computers, 55% passed in Maths, and 30% passed in both. What % failed in BOTH?', ['10%', '15%', '20%', '5%'], 0, 'Passed ≥1 = 65 + 55 − 30 = 90% ⇒ failed both = 10%.', 'Venn: 100 − (A + B − Both).'),
  qr('qr_m7', 'Maths', 't_math_pct', ALL, 'SSC CGL', 2025, 'MEDIUM', 'A number is increased by 20% and then decreased by 20%. What is the net percentage change?', ['0%', '4% increase', '4% decrease', '2% decrease'], 2, 'a + b + ab/100 = 20 − 20 − 400/100 = −4%.', 'Always −x²/100%.'),
  qr('qr_m8', 'Maths', 't_math_avg', ALL, 'JKSSB JA', 2026, 'EASY', 'A car travels A→B at 40 km/h and returns B→A at 60 km/h. What is the average speed for the entire trip?', ['50 km/h', '48 km/h', '45 km/h', '52 km/h'], 1, 'Harmonic mean: 2×40×60 / (40+60) = 4800 / 100 = 48 km/h.', 'NEVER average speeds as (40+60)/2!'),
  qr('qr_m9', 'Maths', 't_math_avg', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'The average age of 10 students is 18 years. When the teacher joins, the average increases by 2 years. What is the teacher’s age?', ['38 years', '40 years', '36 years', '42 years'], 1, 'Teacher = old avg + (new count × rise) = 18 + (11 × 2) = 40 years.', 'Deviation shortcut beats multiplying 11×20−10×18.'),
  qr('qr_m10', 'Maths', 't_math_ratio', ALL, 'JKSSB JA', 2025, 'EASY', 'If A : B = 2 : 3 and B : C = 4 : 5, what is A : B : C?', ['8 : 12 : 15', '2 : 3 : 5', '4 : 6 : 15', '6 : 12 : 15'], 0, 'Scale B to LCM(3,4)=12: (8:12) and (12:15) → 8:12:15.', 'Cross-multiply adjacent columns.'),
  qr('qr_m11', 'Maths', 't_math_ratio', ALL, 'SSC CGL', 2025, 'EASY', 'What is the mean proportional between 9 and 16?', ['12', '12.5', '14', '10'], 0, '√(9 × 16) = √144 = 12.', 'Mean prop = √(ab).'),
  qr('qr_m12', 'Maths', 't_math_mix', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'In what ratio must tea at ₹180/kg be mixed with tea at ₹240/kg to get a mixture worth ₹200/kg?', ['2 : 1', '1 : 2', '3 : 1', '1 : 3'], 0, 'Alligation: (240−200) : (200−180) = 40 : 20 = 2 : 1.', 'Diagonal differences flip left↔right.'),
  qr('qr_m13', 'Maths', 't_math_mix', ALL, 'SSC CGL', 2025, 'HARD', 'A vessel has 40L pure milk. 4L is removed and replaced with water, and this is done TWICE in total. How much milk remains?', ['32.0 L', '32.4 L', '33.2 L', '31.6 L'], 1, '40 × (1 − 4/40)² = 40 × 0.9² = 40 × 0.81 = 32.4 L.', 'Use V(1 − x/V)^n.'),
  qr('qr_m14', 'Maths', 't_math_pl', ALL, 'JKSSB JA', 2026, 'EASY', 'What single discount is equivalent to two successive discounts of 20% and 10%?', ['30%', '28%', '26%', '25%'], 1, '20 + 10 − (20×10)/100 = 28%.', 'a + b − ab/100 for discounts.'),
  qr('qr_m15', 'Maths', 't_math_pl', ALL, 'SSC CGL', 2025, 'MEDIUM', 'A "Buy 3 Get 2 Free" festive offer equals what percentage discount?', ['66.67%', '40%', '50%', '33.33%'], 1, 'Free items / Total items handed = 2 / (3+2) = 2/5 = 40%.', 'Divide by TOTAL items received!'),
  qr('qr_m16', 'Maths', 't_math_pl', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'A dishonest dealer claims to sell at cost price but uses an 800g weight instead of 1 kg. What is his profit %?', ['20%', '25%', '16.67%', '30%'], 1, '(1000 − 800) / 800 × 100 = 200/800 = 25%.', 'Divide error by FALSE weight given.'),
  qr('qr_m17', 'Maths', 't_math_si_ci', ALL, 'RRB NTPC', 2025, 'MEDIUM', 'What is the difference between CI and SI on ₹10,000 for 2 years at 10% p.a. compounded annually?', ['₹100', '₹200', '₹50', '₹110'], 0, 'P(R/100)² = 10000 × (0.1)² = ₹100.', '2-year CI−SI = P(R/100)²!'),
  qr('qr_m18', 'Maths', 't_math_si_ci', ALL, 'SSC CGL', 2025, 'MEDIUM', 'At 10% p.a. compounded annually, what is the effective compound interest rate over 3 years?', ['30.0%', '31.0%', '33.1%', '32.4%'], 2, '(1.1)³ − 1 = 1.331 − 1 = 33.1%.', 'Memorize 10%: 2y=21%, 3y=33.1%!'),
  qr('qr_m19', 'Maths', 't_math_tw_sdt', ALL, 'JKSSB JA', 2026, 'MEDIUM', 'A can finish a job in 12 days and B in 18 days. They work together, but A leaves 3 days before completion. Total days taken?', ['8 days', '9 days', '10 days', '7.2 days'], 1, 'LCM=36 (A=3/d, B=2/d). Add A’s missed 3 days: 36 + 9 = 45. 45 / (3+2) = 9 days.', 'Add the leaving worker’s last N days to total work!'),
  qr('qr_m20', 'Maths', 't_math_tw_sdt', ALL, 'RRB NTPC', 2025, 'EASY', 'Pipe A fills a tank in 6h and leak B empties it in 12h. Opened together, how long to fill the empty tank?', ['9h', '12h', '10h', '18h'], 1, 'Net rate = 2 − 1 = 1 unit/h out of 12 → 12 hours.', 'LCM = 12.'),
  qr('qr_m21', 'Maths', 't_math_tsd', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'Excluding stoppages, a bus runs at 60 km/h; including stoppages, at 48 km/h. How many minutes per hour does it stop?', ['10 min', '12 min', '15 min', '8 min'], 1, '(60 − 48) / 60 × 60 = 12 min/hour.', 'Formula: ΔS / S_fast × 60.'),
  qr('qr_m22', 'Maths', 't_math_tsd', ALL, 'RRB NTPC', 2025, 'EASY', 'A 150 m train running at 54 km/h crosses an electric pole in how many seconds?', ['8 s', '10 s', '12 s', '15 s'], 1, '54 × 5/18 = 15 m/s → 150 / 15 = 10 seconds.', 'Multiply km/h by 5/18 for m/s.'),
  qr('qr_m23', 'Maths', 't_math_quad', BANK, 'J&K Bank BA', 2025, 'EASY', 'Compare roots: I. x² − 5x + 6 = 0   II. y² − 9y + 20 = 0', ['x > y', 'x ≥ y', 'x < y', 'x ≤ y'], 2, 'x ∈ {2, 3}; y ∈ {4, 5} → every x < every y.', 'Instant sign check: both roots positive.'),
  qr('qr_m24', 'Maths', 't_math_quad', BANK, 'J&K Bank BA', 2025, 'EASY', 'Compare roots: I. x² + 3x − 10 = 0   II. y² − 2y − 15 = 0', ['x > y', 'x < y', 'x ≥ y', 'No relation (CND)'], 3, 'Both constant terms are NEGATIVE ⇒ one positive & one negative root each ⇒ CND instantly!', 'Both c < 0 → ALWAYS CND in 2 seconds!'),
  qr('qr_m25', 'Maths', 't_nt_land', NT, 'JKSSB NT Spec', 2026, 'MEDIUM', 'In Jammu division, 2 Kanals of land equals how many square feet?', ['9,000 sq ft', '10,890 sq ft', '5,445 sq ft', '11,250 sq ft'], 1, 'Jammu: 1 Marla = 272.25 sq ft → 1 Kanal (20M) = 5,445 sq ft → 2 Kanals = 10,890 sq ft.', 'Jammu=5,445 · Kashmir=4,500.'),
  qr('qr_m26', 'Maths', 't_nt_land', NT, 'JKSSB NT Spec', 2026, 'EASY', 'How many Marlas are equal to 1 Acre in J&K revenue measurement?', ['80 Marlas', '120 Marlas', '160 Marlas', '200 Marlas'], 2, '1 Acre = 8 Kanals × 20 Marlas = 160 Marlas.', '1 Jareeb = 4 Kanals; 1 Acre = 8 Kanals.'),

  // ==================== ADV MATHS (14) ====================
  qr('qr_a1', 'Adv Maths', 't_adv_alg', ADV, 'SSC CGL', 2025, 'EASY', 'If x + 1/x = 5, what is the value of x² + 1/x²?', ['23', '25', '27', '21'], 0, 'k² − 2 = 25 − 2 = 23.', 'x²+1/x² = k²−2.'),
  qr('qr_a2', 'Adv Maths', 't_adv_alg', ADV, 'SSC CGL', 2025, 'MEDIUM', 'If x + 1/x = 4, what is the value of x³ + 1/x³?', ['64', '52', '48', '76'], 1, 'k³ − 3k = 64 − 12 = 52.', 'x³+1/x³ = k³−3k.'),
  qr('qr_a3', 'Adv Maths', 't_adv_alg', ADV, 'SSC T2', 2025, 'MEDIUM', 'If a + b + c = 0, then a³ + b³ + c³ is equal to:', ['0', '3abc', 'abc', '(a+b+c)³'], 1, 'Standard conditional identity: a³+b³+c³ = 3abc.', 'Instant 1-second identity.'),
  qr('qr_a4', 'Adv Maths', 't_adv_tri', ADV, 'SSC CGL', 2025, 'MEDIUM', 'In △ABC, the internal bisectors of ∠B and ∠C meet at I. If ∠A = 64°, find ∠BIC.', ['112°', '122°', '128°', '116°'], 1, '∠BIC = 90° + A/2 = 90° + 32° = 122°.', 'Internal = 90° + A/2; External = 90° − A/2.'),
  qr('qr_a5', 'Adv Maths', 't_adv_tri', ADV, 'JKP SI', 2025, 'EASY', 'Two similar triangles have corresponding sides in the ratio 3 : 5. What is the ratio of their areas?', ['3 : 5', '9 : 25', '27 : 125', '6 : 10'], 1, 'Area ratio = (side ratio)² = 9 : 25.', 'Square linear ratio for area!'),
  qr('qr_a6', 'Adv Maths', 't_adv_cir', ADV, 'SSC CGL', 2025, 'HARD', 'Two circles of radii 8 cm and 3 cm have centres 13 cm apart. Length of Direct Common Tangent (DCT)?', ['10 cm', '12 cm', '14 cm', '11 cm'], 1, 'DCT = √(d² − (r₁−r₂)²) = √(169 − 25) = √144 = 12 cm.', 'Spot the 5-12-13 triplet!'),
  qr('qr_a7', 'Adv Maths', 't_adv_mens', ADV, 'JKSSB NT', 2025, 'EASY', 'What is the sum of interior angles of a regular hexagon (6 sides)?', ['540°', '720°', '900°', '360°'], 1, '(n − 2) × 180° = 4 × 180° = 720°.', 'Hexagon = 6 triangles minus 360° = 720°.'),
  qr('qr_a8', 'Adv Maths', 't_adv_mens', ADV, 'JKSSB NT', 2025, 'EASY', 'A rhombus has diagonals 14 cm and 10 cm. What is its area?', ['140 cm²', '70 cm²', '48 cm²', '100 cm²'], 1, 'Area = ½ d₁ d₂ = ½ × 14 × 10 = 70 cm².', 'Rhombus = ½ product of diagonals.'),
  qr('qr_a9', 'Adv Maths', 't_adv_mens3d', ADV, 'SSC CGL', 2025, 'MEDIUM', 'What is the TOTAL surface area (TSA) of a SOLID hemisphere of radius 7 cm? (π = 22/7)', ['308 cm²', '462 cm²', '616 cm²', '231 cm²'], 1, 'Solid hemisphere TSA = 3πr² = 3 × (22/7) × 49 = 462 cm².', '3πr² (NOT 2πr²!) — also divisible by 11.'),
  qr('qr_a10', 'Adv Maths', 't_adv_trig', ADV, 'SSC CGL', 2025, 'MEDIUM', 'If secθ + tanθ = 4, what is the value of secθ − tanθ?', ['1/4', '4', '1/2', '−4'], 0, 'Since sec²θ − tan²θ = 1, (sec+tan)(sec−tan) = 1 → 1/4.', 'Reciprocal instantly!'),
  qr('qr_a11', 'Adv Maths', 't_adv_trig', ADV, 'RRB NTPC', 2025, 'MEDIUM', 'What is the maximum value of 3 sinθ + 4 cosθ?', ['7', '5', '1', '12'], 1, '√(a² + b²) = √(9 + 16) = 5.', '3-4-5 triplet again!'),
  qr('qr_a12', 'Adv Maths', 't_adv_hd', ADV, 'SSC CGL', 2025, 'EASY', 'A 30 m pole casts a shadow of length 10√3 m. Find the sun’s angle of elevation.', ['30°', '45°', '60°', '75°'], 2, 'tanθ = 30 / (10√3) = √3 ⇒ θ = 60°.', '√3 ratio opposite → 60°.'),
  qr('qr_a13', 'Adv Maths', 't_adv_stat', ADV, 'SSC T2', 2025, 'EASY', 'If Mean = 20 and Median = 22, find the empirical Mode.', ['24', '26', '28', '21'], 1, 'Mode = 3Median − 2Mean = 66 − 40 = 26.', 'Remember 3M − 2Mean.'),
  qr('qr_a14', 'Adv Maths', 't_adv_stat', ADV, 'JKP SI', 2025, 'MEDIUM', 'If every observation in a dataset with Standard Deviation 6 is increased by +10, the new SD is:', ['16', '6', '60', '10'], 1, 'Shifting data by a constant leaves spread (Variance & SD) completely unchanged.', 'Shift = NO change to SD!'),

  // ==================== REASONING (20) ====================
  qr('qr_r1', 'Maths', 't_math_reas', ALL, 'JKSSB JA', 2026, 'EASY', 'Find the missing term: 3, 8, 18, 38, 78, ?', ['148', '156', '158', '162'], 2, 'Rule: ×2 + 2 each step → 78×2 + 2 = 158.', 'Spot near-doubling immediately.'),
  qr('qr_r2', 'Maths', 't_math_reas', ALL, 'JKSSB JA', 2026, 'MEDIUM', 'Find the WRONG term: 2, 5, 10, 17, 27, 37, 50', ['10', '17', '27', '37'], 2, 'Pattern is n² + 1: 1²+1=2, 2²+1=5, 3²+1=10, 4²+1=17, 5²+1=26 (NOT 27!).', 'Recognize ±1 from squares.'),
  qr('qr_r3', 'Maths', 't_reas_code', ALL, 'JKSSB JA', 2025, 'EASY', 'In a code, Z=1, Y=2, ..., A=26. What is the code for CAT?', ['24-26-7', '3-1-20', '24-25-7', '23-26-7'], 0, 'Opposite position = 27 − pos: C(27−3=24), A(26), T(7).', 'Reverse sum ALWAYS equals 27.'),
  qr('qr_r4', 'Maths', 't_reas_dir', ALL, 'JKSSB JA', 2026, 'EASY', 'Facing North, you turn 135° clockwise, then 90° anticlockwise, then 45° clockwise. Which direction do you face now?', ['North', 'East', 'South-East', 'South'], 1, 'Net = 135 + 45 − 90 = +90° clockwise from North = East.', 'Cancel CW − ACW FIRST; zero sketching.'),
  qr('qr_r5', 'Maths', 't_reas_dir', ALL, 'SSC CGL', 2025, 'MEDIUM', 'A person walks 6 km East then 8 km North. Shortest straight-line distance from start?', ['14 km', '10 km', '12 km', '9 km'], 1, '√(6² + 8²) = 10 km.', 'Scaled 3-4-5 triplet!'),
  qr('qr_r6', 'Maths', 't_reas_blood', ALL, 'JKSSB JA', 2025, 'MEDIUM', 'Pointing to a photograph, Maya says, "He is the only son of my father’s only daughter." How is the boy related to Maya?', ['Brother', 'Son', 'Nephew', 'Cousin'], 1, '"My father’s only daughter" = Maya herself → only son of Maya = her Son.', 'Translate "my father’s only daughter" from inside out!'),
  qr('qr_r7', 'Maths', 't_math_syl', ALL, 'J&K Bank BA', 2026, 'MEDIUM', 'Statements: Only a few Cats are Dogs. All Dogs are Pets.\nConclusions:\nI. Some Cats are Pets.\nII. Some Cats are NOT Dogs.', ['Only I follows', 'Only II follows', 'Both I and II follow', 'Neither follows'], 2, '"Only a few" strictly guarantees BOTH Some AND Some NOT; All Dogs⊂Pets makes Some Cats Pets.', 'Only a few = Some + Some NOT.'),
  qr('qr_r8', 'Maths', 't_reas_ineq', ALL, 'J&K Bank BA', 2025, 'EASY', 'Statement: P > Q ≥ R = S < T\nWhich conclusion is DEFINITELY TRUE?', ['P > S', 'Q > T', 'R ≥ T', 'P < T'], 0, 'Open path P > Q ≥ R = S has priority sign > → P > S.', 'One opposite sign (<) breaks path to T.'),
  qr('qr_r9', 'Maths', 't_reas_ord', ALL, 'RRB NTPC', 2025, 'EASY', 'In a queue, Aman is 14th from the left and 18th from the right. Total persons in the queue?', ['32', '31', '33', '30'], 1, 'L + R − 1 = 14 + 18 − 1 = 31.', 'Subtract 1 to avoid double-counting Aman.'),
  qr('qr_r10', 'Maths', 't_reas_ord', ALL, 'SSC CGL', 2025, 'MEDIUM', 'What is the smaller angle between hour and minute hands of a clock at 3:20?', ['10°', '20°', '30°', '15°'], 1, '|30(3) − 5.5(20)| = |90 − 110| = 20°.', 'Always |30H − 5.5M|.'),
  qr('qr_r11', 'Maths', 't_reas_ord', ALL, 'RRB NTPC', 2025, 'EASY', 'Which of the following years is NOT a leap year?', ['2000', '2024', '1900', '1600'], 2, 'Century years must be divisible by 400; 1900 is not.', 'Century → divide by 400!'),
  qr('qr_r12', 'Maths', 't_reas_dice', ADV, 'SSC CGL', 2025, 'MEDIUM', 'A painted 4×4×4 cube is cut into 64 unit cubes. How many unit cubes have NO face painted?', ['4', '8', '12', '16'], 1, '(n − 2)³ = (4 − 2)³ = 2³ = 8.', '0-face = (n−2)³; 3-face = always 8.'),
];
