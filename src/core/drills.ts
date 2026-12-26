export type DrillDeckId =
  | 'MENTAL_MATHS'
  | 'TABLES_40'
  | 'SQUARES_ROOTS'
  | 'CUBES_ROOTS'
  | 'EXACT_PCT_FRACTIONS'
  | 'FAST_ARITHMETIC'
  | 'ALPHABET_POS'
  | 'CODING_SHIFT'
  | 'NUMBER_SERIES'
  | 'DIRECTION_ANGLES'
  | 'CLOCK_MIRROR';

export interface DrillDeckMeta {
  id: DrillDeckId;
  label: string;
  subtitle: string;
  tag: 'Speed' | 'Reas';
  supportsKeypad: boolean;
}

export const DRILL_DECK_CATALOG: DrillDeckMeta[] = [
  { id: 'MENTAL_MATHS', label: 'Mixed Maths', subtitle: 'Squares, products & exact %', tag: 'Speed', supportsKeypad: true },
  { id: 'TABLES_40', label: 'Tables 12–40', subtitle: 'Fast multiplication recall', tag: 'Speed', supportsKeypad: true },
  { id: 'SQUARES_ROOTS', label: 'Squares & Roots', subtitle: 'n² and √n² (1–40)', tag: 'Speed', supportsKeypad: true },
  { id: 'CUBES_ROOTS', label: 'Cubes & Roots', subtitle: 'n³ and ∛n³ (1–30)', tag: 'Speed', supportsKeypad: true },
  { id: 'EXACT_PCT_FRACTIONS', label: 'Exact % & Fractions', subtitle: 'Integer % & a/b of N', tag: 'Speed', supportsKeypad: true },
  { id: 'FAST_ARITHMETIC', label: 'Fast Arithmetic', subtitle: 'Mental BODMAS combos', tag: 'Speed', supportsKeypad: true },
  { id: 'ALPHABET_POS', label: 'A=1..Z & Pairs', subtitle: 'Letter rank & opposite pair', tag: 'Reas', supportsKeypad: false },
  { id: 'CODING_SHIFT', label: 'Letter Shifts', subtitle: 'Wrap-around ± shift codes', tag: 'Reas', supportsKeypad: false },
  { id: 'NUMBER_SERIES', label: 'Number Series', subtitle: '5 randomized patterns', tag: 'Reas', supportsKeypad: true },
  { id: 'DIRECTION_ANGLES', label: 'Directions & Turns', subtitle: '45°/90°/135°/180° turns', tag: 'Reas', supportsKeypad: false },
  { id: 'CLOCK_MIRROR', label: 'Clock & Mirror', subtitle: 'Hand angles & mirror time', tag: 'Reas', supportsKeypad: false },
];

export interface DrillCard {
  id: string;
  deckId: DrillDeckId;
  prompt: string;
  options: string[];
  correctIndex: number;
  correctAnswer: string;
  isNumericAnswer: boolean;
  explanation: string;
}

function makeRng(seed: number) {
  let state = Math.abs(Math.floor(seed)) % 2147483647;
  if (state <= 0) state += 2147483646;
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  return {
    next: nextRand,
    int: (min: number, max: number) => min + Math.floor(nextRand() * (max - min + 1)),
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(nextRand() * arr.length)],
    shuffle: <T,>(arr: T[]): T[] => {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/**
 * Generates 4 distinct, realistic, Fisher-Yates shuffled numeric options
 * (never always sorted ascending, includes plausible same-unit-digit distractors).
 */
function smartNumOptions(
  ans: number,
  rng: ReturnType<typeof makeRng>,
  allowZero = false,
): string[] {
  const candidates = new Set<number>([ans]);
  const deltas = [10, -10, 20, -20, 1, -1, 2, -2, 5, -5, 11, -11, 4, -4, 30, -30];
  const shuffledDeltas = rng.shuffle(deltas);

  for (const d of shuffledDeltas) {
    if (candidates.size >= 4) break;
    const scale = Math.abs(ans) >= 1000 ? (Math.abs(d) <= 2 ? d * 10 : d * 10) : d;
    const val = ans + scale;
    if ((allowZero ? val >= 0 : val > 0) && val !== ans) {
      candidates.add(val);
    }
  }
  let fallback = 1;
  while (candidates.size < 4) {
    candidates.add(ans + fallback * 10);
    fallback++;
  }
  return rng.shuffle(Array.from(candidates)).map(String);
}

const EXACT_PCT_SPECS: ReadonlyArray<{ pct: number; step: number; label: string }> = [
  { pct: 5, step: 20, label: '5%' },
  { pct: 10, step: 10, label: '10%' },
  { pct: 12.5, step: 8, label: '12.5%' },
  { pct: 15, step: 20, label: '15%' },
  { pct: 20, step: 5, label: '20%' },
  { pct: 25, step: 4, label: '25%' },
  { pct: 30, step: 10, label: '30%' },
  { pct: 35, step: 20, label: '35%' },
  { pct: 37.5, step: 8, label: '37.5%' },
  { pct: 40, step: 5, label: '40%' },
  { pct: 45, step: 20, label: '45%' },
  { pct: 60, step: 5, label: '60%' },
  { pct: 62.5, step: 8, label: '62.5%' },
  { pct: 75, step: 4, label: '75%' },
  { pct: 80, step: 5, label: '80%' },
  { pct: 87.5, step: 8, label: '87.5%' },
];

const EXACT_FRAC_SPECS: ReadonlyArray<{ num: number; den: number }> = [
  { num: 1, den: 6 },
  { num: 5, den: 6 },
  { num: 1, den: 7 },
  { num: 2, den: 7 },
  { num: 3, den: 7 },
  { num: 4, den: 7 },
  { num: 3, den: 8 },
  { num: 5, den: 8 },
  { num: 7, den: 8 },
  { num: 1, den: 9 },
  { num: 2, den: 9 },
  { num: 1, den: 11 },
  { num: 1, den: 12 },
  { num: 1, den: 15 },
  { num: 1, den: 16 },
];

function makeExactPctCard(id: string, deckId: DrillDeckId, rng: ReturnType<typeof makeRng>): DrillCard {
  const spec = rng.pick(EXACT_PCT_SPECS);
  const mult = rng.int(2, 18);
  const base = spec.step * mult;
  // Exact integer by construction (no Math.round hiding fractional errors!)
  const ans = (base * spec.pct) / 100;
  const opts = smartNumOptions(ans, rng);
  return {
    id,
    deckId,
    prompt: `${spec.label} of ${base} = ?`,
    options: opts,
    correctIndex: opts.indexOf(String(ans)),
    correctAnswer: String(ans),
    isNumericAnswer: true,
    explanation: `${spec.label} = ${spec.pct}/100 → (${base} × ${spec.pct}) / 100 = ${ans}`,
  };
}

function makeExactFracCard(id: string, deckId: DrillDeckId, rng: ReturnType<typeof makeRng>): DrillCard {
  const spec = rng.pick(EXACT_FRAC_SPECS);
  const mult = rng.int(2, 20);
  const base = spec.den * mult;
  const ans = spec.num * mult;
  const opts = smartNumOptions(ans, rng);
  return {
    id,
    deckId,
    prompt: `${spec.num}/${spec.den} of ${base} = ?`,
    options: opts,
    correctIndex: opts.indexOf(String(ans)),
    correctAnswer: String(ans),
    isNumericAnswer: true,
    explanation: `${base} ÷ ${spec.den} = ${mult}; ${mult} × ${spec.num} = ${ans}`,
  };
}

function makeNumberSeriesCard(id: string, deckId: DrillDeckId, idx: number, rng: ReturnType<typeof makeRng>): DrillCard {
  const kind = (idx + rng.int(0, 4)) % 5;
  let seq: number[] = [];
  let ans = 0;
  let explanation = '';

  if (kind === 0) {
    // Arithmetic progression
    const start = rng.int(4, 30);
    const step = rng.int(4, 17);
    seq = [start, start + step, start + step * 2, start + step * 3];
    ans = start + step * 4;
    explanation = `Constant step +${step}: ${seq[3]} + ${step} = ${ans}`;
  } else if (kind === 1) {
    // Rising difference
    let cur = rng.int(2, 20);
    const d0 = rng.int(2, 8);
    const inc = rng.int(2, 6);
    seq = [cur];
    for (let k = 0; k < 3; k++) {
      cur += d0 + k * inc;
      seq.push(cur);
    }
    const nextDiff = d0 + 3 * inc;
    ans = cur + nextDiff;
    explanation = `Rising gaps (+${d0}, +${d0 + inc}, +${d0 + 2 * inc}, +${nextDiff}): ${cur} + ${nextDiff} = ${ans}`;
  } else if (kind === 2) {
    // Shifted consecutive squares from random k (never fixed +16!)
    const start = rng.int(2, 18);
    const k0 = rng.int(2, 6);
    let cur = start;
    seq = [cur];
    for (let k = 0; k < 3; k++) {
      cur += (k0 + k) * (k0 + k);
      seq.push(cur);
    }
    const nextAdd = (k0 + 3) * (k0 + 3);
    ans = cur + nextAdd;
    explanation = `Add consecutive squares (+${k0 * k0}, +${(k0 + 1) ** 2}, +${(k0 + 2) ** 2}, +${nextAdd}): ${cur} + ${nextAdd} = ${ans}`;
  } else if (kind === 3) {
    // Multiply + offset
    const m = rng.pick([2, 3]);
    const c = rng.int(1, 5) * (rng.next() < 0.5 ? 1 : -1);
    let cur = rng.int(3, 9);
    seq = [cur];
    for (let k = 0; k < 3; k++) {
      cur = cur * m + c;
      seq.push(cur);
    }
    ans = cur * m + c;
    const cStr = c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`;
    explanation = `Rule: ×${m} ${cStr} → ${cur} × ${m} ${cStr} = ${ans}`;
  } else {
    // Alternating dual-series
    const a0 = rng.int(5, 25);
    const aStep = rng.int(3, 9);
    const b0 = rng.int(20, 50);
    const bStep = rng.int(2, 7) * -1;
    seq = [a0, b0, a0 + aStep, b0 + bStep, a0 + aStep * 2];
    ans = b0 + bStep * 2;
    explanation = `Alternating series: even positions step ${bStep} → ${b0 + bStep} ${bStep} = ${ans}`;
  }

  const opts = smartNumOptions(ans, rng, true);
  return {
    id,
    deckId,
    prompt: `${seq.join(', ')}, ?`,
    options: opts,
    correctIndex: opts.indexOf(String(ans)),
    correctAnswer: String(ans),
    isNumericAnswer: true,
    explanation,
  };
}

export function generateDrillDeck(
  deckId: DrillDeckId,
  count = 12,
  seed = Date.now(),
): DrillCard[] {
  const rng = makeRng(seed);

  if (deckId === 'TABLES_40') {
    return Array.from({ length: count }, (_, i) => {
      const a = rng.int(12, 40);
      const b = rng.int(3, 9);
      const ans = a * b;
      const opts = smartNumOptions(ans, rng);
      return {
        id: `tbl_${i}_${ans}`,
        deckId,
        prompt: `${a} × ${b} = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation: `${a} × ${b} = ${ans}`,
      };
    });
  }

  if (deckId === 'SQUARES_ROOTS') {
    return Array.from({ length: count }, (_, i) => {
      const n = rng.int(12, 40);
      const sq = n * n;
      const askRoot = i % 2 === 1;
      const ans = askRoot ? n : sq;
      const opts = smartNumOptions(ans, rng);
      return {
        id: `sqr_${i}_${ans}`,
        deckId,
        prompt: askRoot ? `√${sq} = ?` : `${n}² = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation: `${n} × ${n} = ${sq}`,
      };
    });
  }

  if (deckId === 'CUBES_ROOTS') {
    return Array.from({ length: count }, (_, i) => {
      const n = rng.int(4, 30);
      const cb = n * n * n;
      const askRoot = i % 2 === 1;
      const ans = askRoot ? n : cb;
      const opts = smartNumOptions(ans, rng);
      return {
        id: `cbr_${i}_${ans}`,
        deckId,
        prompt: askRoot ? `∛${cb} = ?` : `${n}³ = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation: `${n} × ${n} × ${n} = ${cb}`,
      };
    });
  }

  if (deckId === 'EXACT_PCT_FRACTIONS') {
    return Array.from({ length: count }, (_, i) =>
      i % 2 === 0
        ? makeExactPctCard(`epf_${i}`, deckId, rng)
        : makeExactFracCard(`epf_${i}`, deckId, rng),
    );
  }

  if (deckId === 'FAST_ARITHMETIC') {
    return Array.from({ length: count }, (_, i) => {
      const kind = i % 3;
      let prompt = '';
      let ans = 0;
      let explanation = '';
      if (kind === 0) {
        const a = rng.int(8, 25);
        const b = rng.int(3, 9);
        const c = rng.int(10, 60);
        ans = a * b + c;
        prompt = `${a} × ${b} + ${c} = ?`;
        explanation = `BODMAS: (${a} × ${b}) + ${c} = ${a * b} + ${c} = ${ans}`;
      } else if (kind === 1) {
        const d = rng.int(4, 12);
        const q = rng.int(6, 20);
        const a = d * q;
        const c = rng.int(12, 48);
        ans = q + c;
        prompt = `${a} ÷ ${d} + ${c} = ?`;
        explanation = `${a} ÷ ${d} = ${q}; ${q} + ${c} = ${ans}`;
      } else {
        const a = rng.int(60, 150);
        const b = rng.int(12, 35);
        const c = rng.int(10, 40);
        ans = a - b + c;
        prompt = `${a} − ${b} + ${c} = ?`;
        explanation = `${a} − ${b} = ${a - b}; ${a - b} + ${c} = ${ans}`;
      }
      const opts = smartNumOptions(ans, rng);
      return {
        id: `fa_${i}_${ans}`,
        deckId,
        prompt,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation,
      };
    });
  }

  if (deckId === 'ALPHABET_POS') {
    return Array.from({ length: count }, (_, i) => {
      const pos = rng.int(1, 26);
      const ch = String.fromCharCode(64 + pos);
      const isOpp = i % 2 === 1;
      if (isOpp) {
        const opp = String.fromCharCode(64 + (27 - pos));
        const pool = new Set<string>([opp]);
        while (pool.size < 4) pool.add(String.fromCharCode(64 + rng.int(1, 26)));
        const opts = rng.shuffle(Array.from(pool));
        return {
          id: `alp_${i}_${ch}`,
          deckId,
          prompt: `Opposite letter of "${ch}" (sum = 27)?`,
          options: opts,
          correctIndex: opts.indexOf(opp),
          correctAnswer: opp,
          isNumericAnswer: false,
          explanation: `${ch}(${pos}) + ${opp}(${27 - pos}) = 27`,
        };
      }
      const opts = smartNumOptions(pos, rng);
      return {
        id: `alp_${i}_${ch}`,
        deckId,
        prompt: `Position of "${ch}" (A=1..Z=26)?`,
        options: opts,
        correctIndex: opts.indexOf(String(pos)),
        correctAnswer: String(pos),
        isNumericAnswer: true,
        explanation: `EJOTY anchor → ${ch} = ${pos}`,
      };
    });
  }

  if (deckId === 'CODING_SHIFT') {
    const shiftChar = (ch: string, delta: number) => {
      const code = ch.charCodeAt(0) - 65;
      return String.fromCharCode(65 + (((code + delta) % 26) + 26) % 26);
    };
    return Array.from({ length: count }, (_, i) => {
      const shift = rng.pick([2, 3, -2, -3, 4, -4]);
      const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + rng.int(0, 25))).join('');
      const ans = letters.split('').map((c) => shiftChar(c, shift)).join('');
      const pool = new Set<string>([ans]);
      for (const alt of [shift + 1, shift - 1, -shift, shift + 2, shift - 2]) {
        if (pool.size >= 4) break;
        pool.add(letters.split('').map((c) => shiftChar(c, alt)).join(''));
      }
      const opts = rng.shuffle(Array.from(pool));
      const label = shift > 0 ? `+${shift}` : `${shift}`;
      return {
        id: `cs_${i}_${letters}_${shift}`,
        deckId,
        prompt: `Apply ${label} shift to "${letters}":`,
        options: opts,
        correctIndex: opts.indexOf(ans),
        correctAnswer: ans,
        isNumericAnswer: false,
        explanation: `Each letter shifts ${label} (A=1..Z=26): ${letters} → ${ans}`,
      };
    });
  }

  if (deckId === 'NUMBER_SERIES') {
    return Array.from({ length: count }, (_, i) =>
      makeNumberSeriesCard(`ns_${i}`, deckId, i, rng),
    );
  }

  if (deckId === 'DIRECTION_ANGLES') {
    const DIRS = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'] as const;
    return Array.from({ length: count }, (_, i) => {
      const startIdx = rng.int(0, 7);
      const cwDeg = rng.pick([45, 90, 135, 180, 225, 270]);
      // Guarantee non-zero net turn (mod 360 != 0)
      const acwPool = [45, 90, 135, 180, 225, 270].filter((d) => (cwDeg - d + 360) % 360 !== 0);
      const acwDeg = rng.pick(acwPool);
      const netSteps = (((cwDeg - acwDeg) / 45) % 8 + 8) % 8;
      const ans = DIRS[(startIdx + netSteps) % 8];
      const pool = new Set<string>([ans]);
      while (pool.size < 4) pool.add(rng.pick(DIRS));
      const opts = rng.shuffle(Array.from(pool));
      const diff = cwDeg - acwDeg;
      return {
        id: `dir_${i}_${startIdx}_${cwDeg}_${acwDeg}`,
        deckId,
        prompt: `Facing ${DIRS[startIdx]}. Turn ${cwDeg}° CW, then ${acwDeg}° ACW. Now facing?`,
        options: opts,
        correctIndex: opts.indexOf(ans),
        correctAnswer: ans,
        isNumericAnswer: false,
        explanation: `Net turn: ${diff >= 0 ? `+${diff}` : diff}° CW from ${DIRS[startIdx]} → ${ans}`,
      };
    });
  }

  if (deckId === 'CLOCK_MIRROR') {
    return Array.from({ length: count }, (_, i) => {
      if (i % 2 === 0) {
        // Exact angle between hour and minute hands: |30H - 5.5M|
        const h = rng.int(1, 11);
        const m = rng.pick([0, 10, 20, 30, 40, 50]);
        const raw = Math.abs(30 * h - 5.5 * m);
        const angle = Math.min(raw, 360 - raw);
        const ansStr = `${angle}°`;
        const pool = new Set<string>([ansStr]);
        for (const d of [15, -15, 30, -30, 5, -5, 45]) {
          if (pool.size >= 4) break;
          const v = angle + d;
          if (v >= 0 && v <= 180) pool.add(`${v}°`);
        }
        const opts = rng.shuffle(Array.from(pool));
        const mm = String(m).padStart(2, '0');
        return {
          id: `clk_${i}_${h}_${m}`,
          deckId,
          prompt: `Smaller angle between clock hands at ${h}:${mm}?`,
          options: opts,
          correctIndex: opts.indexOf(ansStr),
          correctAnswer: ansStr,
          isNumericAnswer: false,
          explanation: `|30×${h} − 5.5×${m}| = ${raw}° → smaller angle = ${ansStr}`,
        };
      }
      // Exact mirror image of time (11:60 - H:M)
      const h = rng.int(1, 10);
      const m = rng.pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
      const mh = 11 - h;
      const mm = 60 - m;
      const fmt = (hh: number, mn: number) => `${hh === 0 ? 12 : hh}:${String(mn).padStart(2, '0')}`;
      const ans = fmt(mh, mm);
      const pool = new Set<string>([ans, fmt((mh + 1) % 12, mm), fmt(mh, (mm + 10) % 60), fmt((mh + 11) % 12, mm)]);
      while (pool.size < 4) pool.add(fmt(rng.int(1, 11), rng.pick([10, 20, 30, 40, 50])));
      const opts = rng.shuffle(Array.from(pool));
      return {
        id: `mir_${i}_${h}_${m}`,
        deckId,
        prompt: `Mirror image of clock showing ${fmt(h, m)}?`,
        options: opts,
        correctIndex: opts.indexOf(ans),
        correctAnswer: ans,
        isNumericAnswer: false,
        explanation: `11:60 − ${fmt(h, m)} = ${ans}`,
      };
    });
  }

  return generateMentalMathsDeck(count, seed);
}

export function generateMentalMathsDeck(count = 10, seed = Date.now()): DrillCard[] {
  const rng = makeRng(seed);
  const cards: DrillCard[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 3;
    if (kind === 0) {
      const n = rng.int(13, 39);
      const ans = n * n;
      const opts = smartNumOptions(ans, rng);
      cards.push({
        id: `mm_${i}_${ans}`,
        deckId: 'MENTAL_MATHS',
        prompt: `${n}² = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation: `${n} × ${n} = ${ans}`,
      });
    } else if (kind === 1) {
      const a = rng.int(12, 28);
      const b = rng.int(12, 19);
      const ans = a * b;
      const opts = smartNumOptions(ans, rng);
      cards.push({
        id: `mm_${i}_${ans}`,
        deckId: 'MENTAL_MATHS',
        prompt: `${a} × ${b} = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        correctAnswer: String(ans),
        isNumericAnswer: true,
        explanation: `${a} × ${b} = ${ans}`,
      });
    } else {
      // 100% exact integer percentage (fixes Math.round bug!)
      cards.push(makeExactPctCard(`mm_${i}`, 'MENTAL_MATHS', rng));
    }
  }
  return cards;
}

export function shouldPersistDrillRun(attemptedCount: number): boolean {
  return Number.isFinite(attemptedCount) && attemptedCount >= 1;
}

export interface DrillSessionLike {
  date_iso: string;
  taken_at: number;
  correct_count: number;
  total_count: number;
  avg_sec: number;
}

export interface DrillSummaryStats {
  hasAnyHistory: boolean;
  totalRuns: number;
  todayCount: number;
  allTimeBestSec: number | null;
  todayAccPct: number | null;
  trendLabel: 'FASTER' | 'SLOWER' | 'STEADY' | 'NO DATA';
}

/**
 * Pure all-time + today summary so morning rollover at 04:00 AM never erases
 * visible sprint history or falsely displays "NO SPRINTS YET".
 */
export function computeDrillSummary(
  sessions: readonly DrillSessionLike[],
  todayIso: string,
): DrillSummaryStats {
  if (sessions.length === 0) {
    return {
      hasAnyHistory: false,
      totalRuns: 0,
      todayCount: 0,
      allTimeBestSec: null,
      todayAccPct: null,
      trendLabel: 'NO DATA',
    };
  }

  const todayRuns = sessions.filter((s) => s.date_iso === todayIso);
  const allTimeBestSec = Math.min(...sessions.map((s) => s.avg_sec));

  const accPool = todayRuns.length > 0 ? todayRuns : sessions;
  const right = accPool.reduce((sum, r) => sum + r.correct_count, 0);
  const total = accPool.reduce((sum, r) => sum + r.total_count, 0);
  const todayAccPct = total > 0 ? Math.round((right / total) * 100) : null;

  let trendLabel: DrillSummaryStats['trendLabel'] = 'STEADY';
  const sorted = [...sessions].sort((a, b) => a.taken_at - b.taken_at);
  if (sorted.length >= 2) {
    const windowSize = Math.min(3, Math.floor(sorted.length / 2));
    const recent = sorted.slice(-windowSize);
    const earlier = sorted.slice(-windowSize * 2, -windowSize);
    const recentAvg = recent.reduce((sum, r) => sum + r.avg_sec, 0) / recent.length;
    const earlierAvg = earlier.reduce((sum, r) => sum + r.avg_sec, 0) / earlier.length;
    if (recentAvg <= earlierAvg - 0.3) trendLabel = 'FASTER';
    else if (recentAvg >= earlierAvg + 0.3) trendLabel = 'SLOWER';
    else trendLabel = 'STEADY';
  }

  return {
    hasAnyHistory: true,
    totalRuns: sessions.length,
    todayCount: todayRuns.length,
    allTimeBestSec: Number(allTimeBestSec.toFixed(1)),
    todayAccPct,
    trendLabel,
  };
}
