export interface TypingTelemetry {
  grossWpm: number;
  netWpm: number;
  accuracyPct: number;
  errorCount: number;
  weakKeys: Record<string, number>;
}

export type TypingGuardMode = 'JKSSB_WORD_LOCK' | 'STRICT_NO_BS' | 'FREE';

/**
 * Dual-layer keyboard guard for Android USB OTG + soft keyboards:
 * - 'STRICT_NO_BS': rejects any character deletion.
 * - 'JKSSB_WORD_LOCK': allows Backspace ONLY inside the current word; once a space
 *   commits a word, previous words are permanently locked.
 * - 'FREE': allows unrestricted editing.
 */
export function enforceTypingGuard(
  prevText: string,
  nextText: string,
  mode: TypingGuardMode,
): string {
  if (mode === 'FREE' || nextText.length >= prevText.length) {
    return nextText;
  }
  if (mode === 'STRICT_NO_BS') {
    return prevText;
  }
  // JKSSB_WORD_LOCK: lock everything up to and including the last space in prevText
  const lastSpaceIdx = prevText.lastIndexOf(' ');
  if (lastSpaceIdx >= 0 && nextText.length <= lastSpaceIdx) {
    return prevText;
  }
  return nextText;
}

export function enforceStrictNoBackspace(
  prevText: string,
  nextText: string,
  strictNoBackspace: boolean,
): string {
  return enforceTypingGuard(prevText, nextText, strictNoBackspace ? 'STRICT_NO_BS' : 'FREE');
}

export function computeJkssbRelativeTyping(
  netWpm: number,
  accuracyPct: number,
  topperWpm = 93,
): { disqualified: boolean; reason: string | null; marksOutOf20: number } {
  if (accuracyPct < 90) {
    return {
      disqualified: true,
      reason: 'Instant DQ: Accuracy dropped below 90% JKSSB minimum.',
      marksOutOf20: 0,
    };
  }
  if (netWpm < 35) {
    return {
      disqualified: true,
      reason: 'Below 35 WPM qualifying minimum.',
      marksOutOf20: 0,
    };
  }
  const denom = Math.max(35, topperWpm);
  const marksOutOf20 = Number(Math.min(20, (netWpm / denom) * 20).toFixed(2));
  return { disqualified: false, reason: null, marksOutOf20 };
}

export function evaluateTypingInput(params: {
  passage: string;
  typed: string;
  elapsedSeconds: number;
}): TypingTelemetry {
  const { passage, typed, elapsedSeconds } = params;
  const mins = Math.max(1 / 60, elapsedSeconds / 60);
  const compareLen = Math.min(typed.length, passage.length);

  let errors = 0;
  const weakKeys: Record<string, number> = {};

  for (let i = 0; i < compareLen; i++) {
    if (typed[i] !== passage[i]) {
      errors += 1;
      const expectedChar = passage[i] === ' ' ? 'Space' : passage[i];
      weakKeys[expectedChar] = (weakKeys[expectedChar] ?? 0) + 1;
    }
  }
  if (typed.length > passage.length) {
    errors += typed.length - passage.length;
  }

  const grossWpm = Math.round((typed.length / 5) / mins);
  const netChars = Math.max(0, typed.length - errors);
  const netWpm = Math.round((netChars / 5) / mins);
  const accuracyPct =
    typed.length === 0 ? 100 : Number((((typed.length - errors) / typed.length) * 100).toFixed(1));

  return {
    grossWpm,
    netWpm,
    accuracyPct: Math.max(0, Math.min(100, accuracyPct)),
    errorCount: errors,
    weakKeys,
  };
}

export function aggregateWeakKeys(
  sessions: Array<{ weak_keys_json: string }>,
): Array<{ key: string; count: number }> {
  const totals: Record<string, number> = {};
  for (const s of sessions) {
    try {
      const parsed = JSON.parse(s.weak_keys_json) as Record<string, number>;
      for (const [k, v] of Object.entries(parsed)) {
        totals[k] = (totals[k] ?? 0) + v;
      }
    } catch {
      // ignore
    }
  }
  return Object.entries(totals)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export interface DestEvaluation {
  fullMistakes: number;
  halfMistakes: number;
  totalPenalty: number;
  errorPct: number;
  keyDepressions: number;
  passesCpt5: boolean;
  passesLdc7: boolean;
  passesUr20: boolean;
}

function stripEdgePunct(w: string): string {
  return w.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '');
}

/**
 * Word-aligned SSC CGL/CHSL DEST error evaluator:
 *  - Full Mistake (1.0): omission, substitution (wrong spelling/word), addition
 *  - Half Mistake (0.5): capitalization mismatch, punctuation mismatch, spacing error
 *  - Error % = ((Full + Half/2) / Master Word Count) * 100
 */
export function evaluateDestMistakes(passage: string, typed: string): DestEvaluation {
  const masterWords = passage.trim().split(/\s+/).filter(Boolean);
  const typedWords = typed.trim() ? typed.trim().split(/\s+/).filter(Boolean) : [];
  const keyDepressions = typed.length;

  if (masterWords.length === 0) {
    return {
      fullMistakes: 0,
      halfMistakes: 0,
      totalPenalty: 0,
      errorPct: 0,
      keyDepressions,
      passesCpt5: true,
      passesLdc7: true,
      passesUr20: true,
    };
  }

  let fullMistakes = 0;
  let halfMistakes = 0;

  // Penalize double spaces as half mistakes (spacing errors)
  const doubleSpaces = (typed.match(/ {2,}/g) ?? []).length;
  halfMistakes += doubleSpaces;

  const compareCount = Math.min(typedWords.length, masterWords.length);
  for (let i = 0; i < compareCount; i++) {
    const exp = masterWords[i];
    const got = typedWords[i];
    if (exp === got) continue;

    const expCore = stripEdgePunct(exp);
    const gotCore = stripEdgePunct(got);
    if (expCore.toLowerCase() === gotCore.toLowerCase()) {
      // Only capitalization and/or edge punctuation differs -> Half Mistake
      halfMistakes += 1;
    } else {
      fullMistakes += 1;
    }
  }

  // Only penalize omitted words against the attempted window OR full passage if shorter
  if (typedWords.length < masterWords.length) {
    fullMistakes += masterWords.length - typedWords.length;
  } else if (typedWords.length > masterWords.length) {
    fullMistakes += typedWords.length - masterWords.length;
  }

  const totalPenalty = Number((fullMistakes + halfMistakes * 0.5).toFixed(2));
  const errorPct = Number(((totalPenalty / masterWords.length) * 100).toFixed(2));

  return {
    fullMistakes,
    halfMistakes,
    totalPenalty,
    errorPct,
    keyDepressions,
    passesCpt5: errorPct <= 5.0,
    passesLdc7: errorPct <= 7.0,
    passesUr20: errorPct <= 20.0,
  };
}

const WEAK_KEY_WORD_BANK = [
  'accountability', 'accommodation', 'administrative', 'amendment', 'analysis', 'anomalous',
  'appointment', 'assessment', 'authority', 'benchmark', 'bureaucracy', 'calculation',
  'candidate', 'capitalization', 'certificate', 'chronology', 'committee', 'compliance',
  'comprehension', 'conditional', 'constitution', 'correspondence', 'database', 'deadline',
  'demarcation', 'department', 'differential', 'discipline', 'disqualification', 'district',
  'document', 'efficiency', 'electronic', 'elimination', 'employment', 'endurance',
  'examination', 'executive', 'extension', 'financial', 'formula', 'foundation', 'function',
  'governance', 'government', 'hierarchy', 'horticulture', 'hydropower', 'implementation',
  'independent', 'inflation', 'infrastructure', 'inheritance', 'inspection', 'instruction',
  'integrity', 'interval', 'jamabandi', 'judgment', 'jurisdiction', 'keyboard', 'knowledge',
  'legislative', 'lieutenant', 'liquidity', 'maintenance', 'management', 'measurement',
  'membrane', 'methodology', 'millennium', 'monetary', 'mutation', 'necessary', 'network',
  'notification', 'numerical', 'objective', 'occurrence', 'official', 'operating', 'parliamentary',
  'percentage', 'performance', 'permission', 'perseverance', 'personnel', 'population',
  'possession', 'precision', 'preference', 'preliminary', 'preparation', 'privilege',
  'probability', 'procedure', 'professional', 'projection', 'proportional', 'protocol',
  'punctuation', 'qualifying', 'quarterly', 'questionnaire', 'quiet', 'quorum', 'ratio',
  'recognition', 'recommend', 'recruitment', 'reference', 'regional', 'register', 'regression',
  'relational', 'reorganisation', 'replacement', 'repository', 'requirement', 'resilience',
  'resolution', 'responsibility', 'revenue', 'rhythm', 'schedule', 'screening', 'secondary',
  'secretariat', 'security', 'selection', 'sentence', 'separate', 'settlement', 'shortcut',
  'spreadsheet', 'standard', 'statement', 'statistics', 'statutory', 'strategy', 'structure',
  'substitution', 'successive', 'supervisory', 'surveillance', 'syllogism', 'syntax',
  'system', 'threshold', 'timetable', 'tolerance', 'transparency', 'tributary', 'typing',
  'uncertainty', 'uniform', 'utility', 'vacuum', 'validation', 'velocity', 'verification',
  'vocabulary', 'wetland', 'wireless', 'workflow', 'xerox', 'yield', 'zealous', 'zone',
];

/**
 * Dynamically synthesizes a targeted practice passage packed with words
 * containing the user's top historical mistyped characters.
 */
export function synthesizeWeakKeyDrill(
  weakKeys: Array<{ key: string; count: number }>,
  targetWords = 80,
): string {
  const focusChars = weakKeys
    .map((w) => (w.key === 'Space' ? '' : w.key.toLowerCase()))
    .filter((ch) => ch.length === 1 && /[a-z]/.test(ch))
    .slice(0, 4);

  if (focusChars.length === 0) {
    return WEAK_KEY_WORD_BANK.slice(0, targetWords).join(' ');
  }

  const scored = WEAK_KEY_WORD_BANK.map((word) => {
    let hits = 0;
    for (const ch of focusChars) {
      for (const c of word) if (c === ch) hits += 1;
    }
    return { word, hits };
  })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);

  const pool =
    scored.length >= 1
      ? scored.slice(0, Math.min(28, scored.length)).map((x) => x.word)
      : WEAK_KEY_WORD_BANK.slice(0, 32);
  const out: string[] = [];
  for (let i = 0; i < targetWords; i++) {
    out.push(pool[i % pool.length]);
  }
  return out.join(' ');
}
