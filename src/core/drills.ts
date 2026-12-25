export type DrillDeckId =
  | 'MENTAL_MATHS'
  | 'TABLES_40'
  | 'SQUARES_40'
  | 'CUBES_31'
  | 'FRACTIONS_PCT'
  | 'ALPHABET_POS'
  | 'NUMBER_SERIES'
  | 'DIRECTION_ANGLES'
  | 'CODING_SHIFT'
  | 'MS_SHORTCUTS'
  | 'PORTS_OSI'
  | 'JK_ONE_LINERS'
  | 'POLITY_SCIENCE';

export interface DrillDeckMeta {
  id: DrillDeckId;
  label: string;
  tag: 'Speed' | 'Reas';
}

export const DRILL_DECK_CATALOG: DrillDeckMeta[] = [
  { id: 'MENTAL_MATHS', label: 'Mixed Maths', tag: 'Speed' },
  { id: 'TABLES_40', label: 'Tables 12–40', tag: 'Speed' },
  { id: 'SQUARES_40', label: 'Squares 1–40', tag: 'Speed' },
  { id: 'CUBES_31', label: 'Cubes 1–31', tag: 'Speed' },
  { id: 'FRACTIONS_PCT', label: 'Fractions ↔ %', tag: 'Speed' },
  { id: 'ALPHABET_POS', label: 'A=1..Z & Pairs', tag: 'Reas' },
  { id: 'NUMBER_SERIES', label: 'Number Series', tag: 'Reas' },
  { id: 'DIRECTION_ANGLES', label: 'Directions & Turns', tag: 'Reas' },
  { id: 'CODING_SHIFT', label: 'Letter Shifts', tag: 'Reas' },
];

export interface DrillCard {
  id: string;
  deckId: DrillDeckId;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function makeRng(seed: number) {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  const nextRand = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  return (min: number, max: number) => min + Math.floor(nextRand() * (max - min + 1));
}

function numOptions(ans: number, spread: number, randInt: (a: number, b: number) => number): string[] {
  const set = new Set<number>([ans]);
  while (set.size < 4) {
    const d = randInt(-spread, spread);
    if (d !== 0 && ans + d > 0) set.add(ans + d);
  }
  return Array.from(set).sort((x, y) => x - y).map(String);
}

export const STATIC_DRILL_DECKS: Record<
  'FRACTIONS_PCT' | 'MS_SHORTCUTS' | 'PORTS_OSI' | 'JK_ONE_LINERS' | 'POLITY_SCIENCE',
  DrillCard[]
> = {
  FRACTIONS_PCT: [
    { id: 'f1', deckId: 'FRACTIONS_PCT', prompt: '1 / 6 = ?', options: ['16.67%', '14.28%', '12.5%', '18.33%'], correctIndex: 0, explanation: '1/6 = 16⅔% ≈ 16.67%' },
    { id: 'f2', deckId: 'FRACTIONS_PCT', prompt: '1 / 7 = ?', options: ['12.5%', '14.28%', '11.11%', '16.67%'], correctIndex: 1, explanation: '1/7 ≈ 14.28% (2/7 = 28.56%)' },
    { id: 'f3', deckId: 'FRACTIONS_PCT', prompt: '1 / 8 = ?', options: ['11.11%', '12.5%', '13.5%', '14.28%'], correctIndex: 1, explanation: '1/8 = 12.5% (3/8 = 37.5%, 5/8 = 62.5%)' },
    { id: 'f4', deckId: 'FRACTIONS_PCT', prompt: '1 / 9 = ?', options: ['9.09%', '11.11%', '12.5%', '10.5%'], correctIndex: 1, explanation: '1/9 = 11.11% while 1/11 = 9.09%' },
    { id: 'f5', deckId: 'FRACTIONS_PCT', prompt: '3 / 8 = ?', options: ['33.33%', '37.5%', '42.85%', '35%'], correctIndex: 1, explanation: '3 × 12.5% = 37.5%' },
    { id: 'f6', deckId: 'FRACTIONS_PCT', prompt: '5 / 8 = ?', options: ['62.5%', '66.67%', '58.33%', '75%'], correctIndex: 0, explanation: '5 × 12.5% = 62.5%' },
    { id: 'f7', deckId: 'FRACTIONS_PCT', prompt: '7 / 8 = ?', options: ['83.33%', '87.5%', '85.71%', '88.89%'], correctIndex: 1, explanation: '100% − 12.5% = 87.5%' },
    { id: 'f8', deckId: 'FRACTIONS_PCT', prompt: '4 / 7 = ?', options: ['55.55%', '57.14%', '54.54%', '62.5%'], correctIndex: 1, explanation: '4 × 14.285% = 57.14%' },
    { id: 'f9', deckId: 'FRACTIONS_PCT', prompt: '1 / 12 = ?', options: ['8.33%', '7.69%', '9.09%', '6.25%'], correctIndex: 0, explanation: '1/12 = 8⅓% = 8.33%' },
    { id: 'f10', deckId: 'FRACTIONS_PCT', prompt: '1 / 13 = ?', options: ['7.14%', '7.69%', '8.33%', '6.67%'], correctIndex: 1, explanation: '1/13 ≈ 7.69%' },
    { id: 'f11', deckId: 'FRACTIONS_PCT', prompt: '1 / 14 = ?', options: ['7.14%', '6.67%', '7.69%', '8.33%'], correctIndex: 0, explanation: 'Half of 1/7 (14.28%) = 7.14%' },
    { id: 'f12', deckId: 'FRACTIONS_PCT', prompt: '1 / 15 = ?', options: ['6.25%', '6.67%', '7.14%', '5.88%'], correctIndex: 1, explanation: '1/15 = 6⅔% = 6.67%' },
    { id: 'f13', deckId: 'FRACTIONS_PCT', prompt: '1 / 16 = ?', options: ['6.25%', '5.88%', '7.14%', '8.33%'], correctIndex: 0, explanation: '1/16 = 6.25%' },
    { id: 'f14', deckId: 'FRACTIONS_PCT', prompt: '5 / 6 = ?', options: ['78.5%', '83.33%', '87.5%', '80%'], correctIndex: 1, explanation: '100% − 16.67% = 83.33%' },
  ],
  MS_SHORTCUTS: [
    { id: 'ms1', deckId: 'MS_SHORTCUTS', prompt: 'Excel: Edit active cell', options: ['F2', 'F4', 'F5', 'Ctrl + E'], correctIndex: 0, explanation: 'F2 enters cell edit mode.' },
    { id: 'ms2', deckId: 'MS_SHORTCUTS', prompt: 'Excel: Toggle $A$1 absolute reference', options: ['F2', 'F4', 'F9', 'Alt + ='], correctIndex: 1, explanation: 'F4 cycles $A$1 → A$1 → $A1 → A1.' },
    { id: 'ms3', deckId: 'MS_SHORTCUTS', prompt: 'Excel: AutoSum shortcut', options: ['Ctrl + S', 'Alt + =', 'Shift + F3', 'Ctrl + Shift + ='], correctIndex: 1, explanation: 'Alt + = inserts =SUM(...).' },
    { id: 'ms4', deckId: 'MS_SHORTCUTS', prompt: 'Excel: Insert today’s date', options: ['Ctrl + ;', 'Ctrl + Shift + ;', 'Ctrl + D', 'F12'], correctIndex: 0, explanation: 'Ctrl+; = date; Ctrl+Shift+; = time.' },
    { id: 'ms5', deckId: 'MS_SHORTCUTS', prompt: 'Excel error for deleted row reference', options: ['#N/A', '#REF!', '#VALUE!', '#NAME?'], correctIndex: 1, explanation: '#REF! signals invalid/deleted cell reference.' },
    { id: 'ms6', deckId: 'MS_SHORTCUTS', prompt: 'Word: Open Font dialog box', options: ['Ctrl + D', 'Ctrl + F', 'Ctrl + Shift + P', 'Alt + F'], correctIndex: 0, explanation: 'Ctrl + D opens Font formatting.' },
    { id: 'ms7', deckId: 'MS_SHORTCUTS', prompt: 'PowerPoint: Start from current slide', options: ['F5', 'Shift + F5', 'Ctrl + F5', 'Alt + F5'], correctIndex: 1, explanation: 'Shift + F5 starts at current slide.' },
    { id: 'ms8', deckId: 'MS_SHORTCUTS', prompt: 'MS Access modern extension', options: ['.mdb', '.accdb', '.xlsx', '.pptx'], correctIndex: 1, explanation: '.accdb (2007+); legacy was .mdb.' },
    { id: 'ms9', deckId: 'MS_SHORTCUTS', prompt: 'Word: Toggle Track Changes', options: ['Ctrl + Shift + E', 'Ctrl + T', 'Ctrl + Alt + M', 'Ctrl + H'], correctIndex: 0, explanation: 'Ctrl + Shift + E toggles Track Changes.' },
    { id: 'ms10', deckId: 'MS_SHORTCUTS', prompt: 'Windows: Open Task Manager directly', options: ['Ctrl + Shift + Esc', 'Win + L', 'Shift + Del', 'Win + E'], correctIndex: 0, explanation: 'Ctrl+Shift+Esc skips menu.' },
  ],
  PORTS_OSI: [
    { id: 'po1', deckId: 'PORTS_OSI', prompt: 'HTTPS default TCP port', options: ['80', '443', '22', '143'], correctIndex: 1, explanation: 'HTTP=80, HTTPS=443.' },
    { id: 'po2', deckId: 'PORTS_OSI', prompt: 'SMTP email-sending port', options: ['25', '110', '143', '53'], correctIndex: 0, explanation: 'SMTP=25 (send), POP3=110, IMAP=143.' },
    { id: 'po3', deckId: 'PORTS_OSI', prompt: 'IMAP synced email port', options: ['21', '110', '143', '443'], correctIndex: 2, explanation: 'IMAP=143 keeps folders synced.' },
    { id: 'po4', deckId: 'PORTS_OSI', prompt: 'FTP data/control ports', options: ['20/21', '22/23', '53/80', '25/110'], correctIndex: 0, explanation: 'FTP=20/21, SSH=22, Telnet=23.' },
    { id: 'po5', deckId: 'PORTS_OSI', prompt: 'DNS lookup port', options: ['23', '53', '80', '3389'], correctIndex: 1, explanation: 'DNS uses port 53.' },
    { id: 'po6', deckId: 'PORTS_OSI', prompt: 'Switch operates on which OSI layer?', options: ['L1 Physical', 'L2 Data Link (MAC)', 'L3 Network (IP)', 'L4 Transport'], correctIndex: 1, explanation: 'Switch=L2 MAC; Router=L3 IP; Hub=L1.' },
    { id: 'po7', deckId: 'PORTS_OSI', prompt: 'Router forwards packets using:', options: ['MAC addresses', 'IP addresses', 'HTML tags', 'BIOS ROM'], correctIndex: 1, explanation: 'Router = Layer 3 IP forwarding.' },
    { id: 'po8', deckId: 'PORTS_OSI', prompt: 'Self-replicating malware with NO host file', options: ['Virus', 'Worm', 'Trojan', 'Spyware'], correctIndex: 1, explanation: 'Worm replicates autonomously.' },
  ],
  JK_ONE_LINERS: [
    { id: 'jk1', deckId: 'JK_ONE_LINERS', prompt: 'J&K Reorg Act 2019 effective date:', options: ['5 Aug 2019', '31 Oct 2019', '9 Aug 2019', '26 Jan 2020'], correctIndex: 1, explanation: 'Enforced 31 Oct 2019 (Unity Day).' },
    { id: 'jk2', deckId: 'JK_ONE_LINERS', prompt: 'Author of Rajatarangini (1148 CE):', options: ['Jonaraja', 'Kalhana', 'Srivara', 'Bilhana'], correctIndex: 1, explanation: 'Kalhana wrote the original chronicle.' },
    { id: 'jk3', deckId: 'JK_ONE_LINERS', prompt: 'Treaty of Amritsar (1846) signed with:', options: ['Ranjit Singh', 'Gulab Singh', 'Ranbir Singh', 'Hari Singh'], correctIndex: 1, explanation: 'Maharaja Gulab Singh, Rs. 75 lakh.' },
    { id: 'jk4', deckId: 'JK_ONE_LINERS', prompt: 'Dachigam NP flagship species:', options: ['Snow Leopard', 'Hangul', 'Markhor', 'Ibex'], correctIndex: 1, explanation: 'Hangul (Kashmir Stag).' },
    { id: 'jk5', deckId: 'JK_ONE_LINERS', prompt: 'Salal, Baglihar & Dul Hasti river:', options: ['Jhelum', 'Chenab', 'Ravi', 'Indus'], correctIndex: 1, explanation: 'All sit on the Chenab River.' },
    { id: 'jk6', deckId: 'JK_ONE_LINERS', prompt: 'First GI tag of Jammu division:', options: ['Kani Shawl', 'Basohli Painting', 'Kaladi', 'Saffron'], correctIndex: 1, explanation: 'Basohli Painting (1st Jammu GI).' },
    { id: 'jk7', deckId: 'JK_ONE_LINERS', prompt: '1 Kanal in Jammu equals:', options: ['4,500 sq ft', '5,445 sq ft', '6,000 sq ft', '2,722 sq ft'], correctIndex: 1, explanation: 'Jammu Marla=272.25; Kashmir=225.' },
    { id: 'jk8', deckId: 'JK_ONE_LINERS', prompt: 'Satirical Kashmiri folk theatre:', options: ['Kud', 'Bhand Pather', 'Rouf', 'Hafiza'], correctIndex: 1, explanation: 'Bhand Pather = folk theatre.' },
    { id: 'jk9', deckId: 'JK_ONE_LINERS', prompt: 'Hemis National Park is in:', options: ['J&K UT', 'Ladakh UT', 'HP', 'Uttarakhand'], correctIndex: 1, explanation: 'Hemis NP is in Ladakh UT (classic trap!).' },
    { id: 'jk10', deckId: 'JK_ONE_LINERS', prompt: 'J&K Assembly total seats (incl. PoJK):', options: ['90', '107', '114', '118'], correctIndex: 2, explanation: '90 elected + 24 vacant PoJK = 114.' },
  ],
  POLITY_SCIENCE: [
    { id: 'ps1', deckId: 'POLITY_SCIENCE', prompt: 'Article for Finance Commission:', options: ['148', '280', '315', '324'], correctIndex: 1, explanation: '280=FC, 148=CAG, 315=UPSC, 324=EC.' },
    { id: 'ps2', deckId: 'POLITY_SCIENCE', prompt: 'Amendment introducing GST (Art 279A):', options: ['86th', '101st', '103rd', '106th'], correctIndex: 1, explanation: '101st Amendment Act, 2016.' },
    { id: 'ps3', deckId: 'POLITY_SCIENCE', prompt: 'Right to Property sits in Article:', options: ['31', '300A', '19(1)(f)', '21A'], correctIndex: 1, explanation: '44th Amend moved it to 300A.' },
    { id: 'ps4', deckId: 'POLITY_SCIENCE', prompt: 'Formula of Baking Soda:', options: ['Na₂CO₃·10H₂O', 'NaHCO₃', 'CaOCl₂', 'CaSO₄·2H₂O'], correctIndex: 1, explanation: 'Sodium bicarbonate = NaHCO₃.' },
    { id: 'ps5', deckId: 'POLITY_SCIENCE', prompt: 'Brass is an alloy of:', options: ['Cu + Sn', 'Cu + Zn', 'Pb + Sn', 'Fe + Cr'], correctIndex: 1, explanation: 'Brass=Cu+Zn; Bronze=Cu+Sn.' },
    { id: 'ps6', deckId: 'POLITY_SCIENCE', prompt: 'Vitamin required for blood clotting:', options: ['A', 'C', 'D', 'K'], correctIndex: 3, explanation: 'Vitamin K (Koagulation).' },
    { id: 'ps7', deckId: 'POLITY_SCIENCE', prompt: 'Rear-view mirror type:', options: ['Concave', 'Convex', 'Plane', 'Bifocal'], correctIndex: 1, explanation: 'Virtual, erect, wide-angle field.' },
    { id: 'ps8', deckId: 'POLITY_SCIENCE', prompt: 'Census 2011 negative-growth state:', options: ['Kerala', 'Nagaland', 'Goa', 'Tripura'], correctIndex: 1, explanation: 'Nagaland (−0.6%).' },
  ],
};

export function generateDrillDeck(deckId: DrillDeckId, count = 12, seed = Date.now()): DrillCard[] {
  const randInt = makeRng(seed);

  if (deckId === 'TABLES_40') {
    return Array.from({ length: count }, (_, i) => {
      const a = randInt(12, 39);
      const b = randInt(3, 9);
      const ans = a * b;
      const opts = numOptions(ans, 18, randInt);
      return {
        id: `tbl_${i}_${ans}`,
        deckId,
        prompt: `${a} × ${b} = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        explanation: `${a} × ${b} = ${ans}`,
      };
    });
  }

  if (deckId === 'SQUARES_40') {
    return Array.from({ length: count }, (_, i) => {
      const n = randInt(13, 40);
      const ans = n * n;
      const opts = numOptions(ans, 45, randInt);
      return {
        id: `sq_${i}_${ans}`,
        deckId,
        prompt: `${n}² = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        explanation: `${n} × ${n} = ${ans}`,
      };
    });
  }

  if (deckId === 'CUBES_31') {
    return Array.from({ length: count }, (_, i) => {
      const n = randInt(7, 25);
      const ans = n * n * n;
      const opts = numOptions(ans, Math.max(80, Math.round(ans * 0.08)), randInt);
      return {
        id: `cb_${i}_${ans}`,
        deckId,
        prompt: `${n}³ = ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        explanation: `${n} × ${n} × ${n} = ${ans}`,
      };
    });
  }

  if (deckId === 'ALPHABET_POS') {
    return Array.from({ length: count }, (_, i) => {
      const pos = randInt(1, 26);
      const ch = String.fromCharCode(64 + pos);
      const isOpp = i % 2 === 1;
      if (isOpp) {
        const opp = String.fromCharCode(64 + (27 - pos));
        const pool = new Set<string>([opp]);
        while (pool.size < 4) pool.add(String.fromCharCode(64 + randInt(1, 26)));
        const opts = Array.from(pool).sort();
        return {
          id: `alp_${i}_${ch}`,
          deckId,
          prompt: `Opposite letter of ${ch} (sum=27)?`,
          options: opts,
          correctIndex: opts.indexOf(opp),
          explanation: `${ch}(${pos}) + ${opp}(${27 - pos}) = 27`,
        };
      }
      const opts = numOptions(pos, 4, randInt);
      return {
        id: `alp_${i}_${ch}`,
        deckId,
        prompt: `Position of letter "${ch}" (A=1..Z=26)?`,
        options: opts,
        correctIndex: opts.indexOf(String(pos)),
        explanation: `EJOTY anchor → ${ch} = ${pos}`,
      };
    });
  }

  if (deckId === 'NUMBER_SERIES') {
    return Array.from({ length: count }, (_, i) => {
      const kind = i % 3;
      let seq: number[] = [];
      let ans = 0;
      let explanation = '';
      if (kind === 0) {
        const start = randInt(3, 25);
        const step = randInt(4, 15);
        seq = [start, start + step, start + step * 2, start + step * 3];
        ans = start + step * 4;
        explanation = `Constant difference +${step}: ${seq[3]} + ${step} = ${ans}`;
      } else if (kind === 1) {
        let cur = randInt(2, 18);
        const d0 = randInt(2, 7);
        const inc = randInt(2, 5);
        seq = [cur];
        for (let k = 0; k < 3; k++) {
          cur += d0 + k * inc;
          seq.push(cur);
        }
        const nextDiff = d0 + 3 * inc;
        ans = cur + nextDiff;
        explanation = `Rising gaps (+${d0}, +${d0 + inc}, +${d0 + 2 * inc}, +${nextDiff}): ${cur} + ${nextDiff} = ${ans}`;
      } else {
        const start = randInt(2, 12);
        seq = [start];
        let cur = start;
        for (let k = 1; k <= 3; k++) {
          cur += k * k;
          seq.push(cur);
        }
        ans = cur + 16;
        explanation = `Add consecutive squares (+1, +4, +9, +16): ${cur} + 16 = ${ans}`;
      }
      const opts = numOptions(ans, Math.max(8, Math.round(ans * 0.12)), randInt);
      return {
        id: `ns_${i}_${ans}`,
        deckId,
        prompt: `${seq.join(', ')}, ?`,
        options: opts,
        correctIndex: opts.indexOf(String(ans)),
        explanation,
      };
    });
  }

  if (deckId === 'DIRECTION_ANGLES') {
    const DIRS = ['North', 'East', 'South', 'West'] as const;
    return Array.from({ length: count }, (_, i) => {
      const startIdx = randInt(0, 3);
      const cwDeg = [90, 180, 270][randInt(0, 2)];
      const ccwDeg = [90, 180, 270][randInt(0, 2)];
      const netSteps = (((cwDeg - ccwDeg) / 90) % 4 + 4) % 4;
      const ans = DIRS[(startIdx + netSteps) % 4];
      return {
        id: `dir_${i}_${startIdx}_${cwDeg}_${ccwDeg}`,
        deckId,
        prompt: `Facing ${DIRS[startIdx]}. Turn ${cwDeg}° CW, then ${ccwDeg}° ACW. Now facing?`,
        options: [...DIRS],
        correctIndex: DIRS.indexOf(ans),
        explanation: `Net turn: ${cwDeg - ccwDeg >= 0 ? `+${cwDeg - ccwDeg}` : cwDeg - ccwDeg}° CW from ${DIRS[startIdx]} → ${ans}`,
      };
    });
  }

  if (deckId === 'CODING_SHIFT') {
    const shiftChar = (ch: string, delta: number) => {
      const code = ch.charCodeAt(0) - 65;
      return String.fromCharCode(65 + (((code + delta) % 26) + 26) % 26);
    };
    return Array.from({ length: count }, (_, i) => {
      const shift = [2, 3, -2, -3, 4][randInt(0, 4)];
      const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + randInt(0, 25))).join('');
      const ans = letters.split('').map((c) => shiftChar(c, shift)).join('');
      const pool = new Set<string>([ans]);
      const altShifts = [shift + 1, shift - 1, -shift, shift + 2];
      for (const alt of altShifts) {
        if (pool.size >= 4) break;
        pool.add(letters.split('').map((c) => shiftChar(c, alt)).join(''));
      }
      const opts = Array.from(pool).sort();
      const label = shift > 0 ? `+${shift}` : `${shift}`;
      return {
        id: `cs_${i}_${letters}_${shift}`,
        deckId,
        prompt: `Apply ${label} letter shift to "${letters}":`,
        options: opts,
        correctIndex: opts.indexOf(ans),
        explanation: `Each letter shifts ${label} positions (A=1..Z=26): ${letters} → ${ans}`,
      };
    });
  }

  if (deckId === 'MENTAL_MATHS') {
    return generateMentalMathsDeck(count, seed);
  }

  return STATIC_DRILL_DECKS[deckId];
}

export function generateMentalMathsDeck(count = 10, seed = Date.now()): DrillCard[] {
  const randInt = makeRng(seed);
  const cards: DrillCard[] = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 3;
    let prompt = '';
    let ans = 0;
    let explanation = '';

    if (kind === 0) {
      const n = randInt(13, 39);
      prompt = `${n}² = ?`;
      ans = n * n;
      explanation = `${n} × ${n} = ${ans}`;
    } else if (kind === 1) {
      const a = randInt(12, 28);
      const b = randInt(12, 19);
      prompt = `${a} × ${b} = ?`;
      ans = a * b;
      explanation = `${a} × ${b} = ${ans}`;
    } else {
      const base = randInt(4, 16) * 25;
      const pct = [12, 15, 20, 24, 30, 35][randInt(0, 5)];
      prompt = `${pct}% of ${base} = ?`;
      ans = Math.round((pct / 100) * base);
      explanation = `${pct} × ${base} / 100 = ${ans}`;
    }
    const opts = numOptions(ans, 18, randInt);
    cards.push({
      id: `mm_${i}_${ans}`,
      deckId: 'MENTAL_MATHS',
      prompt,
      options: opts,
      correctIndex: opts.indexOf(String(ans)),
      explanation,
    });
  }
  return cards;
}
