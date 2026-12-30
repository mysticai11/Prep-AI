// Pure TypeScript weekly JSON importer & safe merger (zero RN / Expo imports).
import type {
  WeeklyCard,
  WeeklyImportCardInput,
  WeeklyImportPayload,
} from './types';

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateIso(s: string): boolean {
  if (!DATE_ISO_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function clampMins(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 45;
  return Math.max(10, Math.min(240, Math.round(raw)));
}

export type ParseWeeklyImportResult =
  | {
      ok: true;
      payload: WeeklyImportPayload;
      dayCount: number;
      cardCount: number;
    }
  | { ok: false; error: string };

export function parseWeeklyImportJson(rawText: string): ParseWeeklyImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste weekly plan JSON first.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Check brackets, quotes, and commas.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object with "weekStart" and "days".' };
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.weekStart !== 'string' || !isValidDateIso(obj.weekStart)) {
    return { ok: false, error: '"weekStart" must be a valid YYYY-MM-DD date.' };
  }

  if (!obj.days || typeof obj.days !== 'object' || Array.isArray(obj.days)) {
    return { ok: false, error: '"days" must be an object mapping YYYY-MM-DD dates to card arrays.' };
  }

  const daysOut: Record<string, WeeklyImportCardInput[]> = {};
  let cardCount = 0;

  for (const [dateKey, rawList] of Object.entries(obj.days as Record<string, unknown>)) {
    if (!isValidDateIso(dateKey)) {
      return { ok: false, error: `Invalid date key "${dateKey}". Use YYYY-MM-DD.` };
    }
    if (!Array.isArray(rawList)) {
      return { ok: false, error: `Day "${dateKey}" must be an array of cards.` };
    }
    const cleanCards: WeeklyImportCardInput[] = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} must be an object.` };
      }
      const c = item as Record<string, unknown>;
      const subject = typeof c.subject === 'string' ? c.subject.trim() : '';
      const title = typeof c.title === 'string' ? c.title.trim() : '';
      if (!subject) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} is missing "subject".` };
      }
      if (!title) {
        return { ok: false, error: `Card #${i + 1} on ${dateKey} is missing "title".` };
      }
      const clean: WeeklyImportCardInput = {
        subject,
        title,
        mins: clampMins(c.mins),
      };
      if (typeof c.note === 'string' && c.note.trim()) {
        clean.note = c.note.trim();
      }
      if (typeof c.topicId === 'string' && c.topicId.trim()) {
        clean.topicId = c.topicId.trim();
      }
      cleanCards.push(clean);
      cardCount += 1;
    }
    daysOut[dateKey] = cleanCards;
  }

  const dayCount = Object.keys(daysOut).length;
  if (dayCount === 0) {
    return { ok: false, error: '"days" contains no dates.' };
  }

  return {
    ok: true,
    payload: {
      weekStart: obj.weekStart,
      days: daysOut,
    },
    dayCount,
    cardCount,
  };
}

/**
 * Merges imported week cards into existing cards for each overlapping date.
 * When `keepDone` is true (default), preserves already-completed (`DONE` / `STUDIED`) cards
 * in place and appends new imported cards after them; otherwise replaces the entire day.
 */
export function mergeImportedDayCards(
  existingForDay: readonly WeeklyCard[],
  importedInputs: readonly WeeklyImportCardInput[],
  options: {
    workspaceId: string;
    dateIso: string;
    keepDone: boolean;
    now?: number;
    idFactory?: (index: number) => string;
  },
): WeeklyCard[] {
  const now = options.now ?? Date.now();
  const kept = options.keepDone
    ? existingForDay
        .filter((c) => c.state === 'DONE' || c.state === 'STUDIED')
        .sort((a, b) => a.position - b.position)
        .map((c, idx) => ({ ...c, position: idx }))
    : [];

  const keptKeys = new Set(
    kept.map((c) => `${c.subject.toLowerCase()}::${c.title.toLowerCase()}`),
  );
  const keptTopicIds = new Set(
    kept.map((c) => c.topicId).filter((id): id is string => Boolean(id)),
  );

  const appended: WeeklyCard[] = [];
  let pos = kept.length;
  for (let i = 0; i < importedInputs.length; i += 1) {
    const inp = importedInputs[i];
    const key = `${inp.subject.toLowerCase()}::${inp.title.toLowerCase()}`;
    if (options.keepDone && (keptKeys.has(key) || (inp.topicId && keptTopicIds.has(inp.topicId)))) {
      continue;
    }
    const id = options.idFactory
      ? options.idFactory(i)
      : `wk_${options.dateIso}_${now.toString(36)}_${i}`;
    appended.push({
      id,
      workspaceId: options.workspaceId,
      dateIso: options.dateIso,
      position: pos,
      subject: inp.subject,
      title: inp.title,
      mins: clampMins(inp.mins),
      note: inp.note,
      topicId: inp.topicId ?? null,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: now,
      updatedAt: now,
    });
    pos += 1;
  }

  return [...kept, ...appended];
}

export const SAMPLE_WEEK_1_PAYLOAD: WeeklyImportPayload = {
  weekStart: '2027-01-01',
  days: {
    '2027-01-01': [
      { subject: 'Computers', title: 'CPU Execution & Pipelining', mins: 45, note: 'IR vs PC, RAW/WAR/WAW hazards' },
      { subject: 'GA & J&K UT', title: 'Ancient & Medieval J&K', mins: 45, note: 'Rajatarangini order, Kanishka, Ambaran' },
    ],
    '2027-01-02': [
      { subject: 'English', title: 'Articles, Pronouns & Modals', mins: 45, note: 'an MBA vs a University, must have vs should have' },
      { subject: 'GA & J&K UT', title: 'Ancient & Medieval J&K (Part 2)', mins: 45, note: 'Foundation of Jammu & medieval dynasties' },
    ],
    '2027-01-03': [
      { subject: 'GA & J&K UT', title: 'Weekly CA Digest (6 Buckets)', mins: 45, note: 'J&K UT, Schemes, ISRO, Indexes, Awards, Appointments' },
      { subject: 'Revision', title: 'Week 1 Short Recap', mins: 30, note: 'Review Jan 1–2 notes & traps' },
    ],
    '2027-01-04': [
      { subject: 'Computers', title: 'CPU Pipelining Practice', mins: 45, note: 'Cache hit-ratio & addressing distractors' },
      { subject: 'GA & J&K UT', title: 'Dogra Rule & 1846 Treaties', mins: 45, note: 'Lahore 9 Mar, Amritsar 16 Mar (75L), Bhairowal 16 Dec' },
    ],
    '2027-01-05': [
      { subject: 'English', title: 'Articles & Pronouns Practice', mins: 45, note: 'Pronoun ambiguity & possessive traps' },
      { subject: 'GA & J&K UT', title: 'Dogra Rule & J&K Rifles', mins: 45, note: 'Treaty dates & Dogra administration' },
    ],
    '2027-01-06': [
      { subject: 'Computers', title: 'Memory Hierarchy, Ports & OS', mins: 45, note: 'Registers > Cache > RAM > Secondary, shortcuts' },
      { subject: 'English', title: 'Prepositions & Tenses', mins: 45, note: 'Fixed collocations & tense sequence' },
    ],
    '2027-01-07': [
      { subject: 'GA & J&K UT', title: 'J&K Heritage & Crafts', mins: 45, note: 'Crewel/Kashida, Bhand Pather, Ranbireshwar, Jhiri Mela' },
      { subject: 'GA & J&K UT', title: 'Week 1 J&K History Recap', mins: 45, note: 'Quick oral recall of dates & dynasties' },
    ],
  },
};

export interface WeeklyImportPreset {
  id: string;
  label: string;
  payload: WeeklyImportPayload;
}

export const JAN_2027_WEEK_PRESETS: ReadonlyArray<WeeklyImportPreset> = [
  {
    id: 'jan_w1',
    label: 'Jan W1',
    payload: {
      weekStart: '2027-01-01',
      days: {
        '2027-01-01': [
          { subject: 'Computers', title: 'CPU pipelining 1/2', mins: 45, topicId: 'tri_c_cpu_pipe', note: 'PC vs IR; RAW, WAR, WAW hazards' },
          { subject: 'GA & J&K UT', title: 'Ancient J&K 1/3', mins: 45, topicId: 'tri_g_jk_ancient', note: 'Gonanda → Karkota → Utpala → Lohara' },
        ],
        '2027-01-02': [
          { subject: 'Computers', title: 'CPU pipelining 2/2', mins: 45, topicId: 'tri_c_cpu_pipe', note: 'Bottlenecks and "always" traps' },
          { subject: 'GA & J&K UT', title: 'Ancient J&K 2/3', mins: 45, topicId: 'tri_g_jk_ancient', note: '4th Buddhist Council, Ambaran, Jammu founding' },
        ],
        '2027-01-03': [
          { subject: 'Revision', title: 'W1 Revision & MCQs', mins: 60, note: 'Registers, hazards, dynasties; 10–15 MCQs' },
          { subject: 'CA digest', title: 'Weekly CA digest', mins: 45, note: 'J&K UT, schemes, ISRO, indexes, awards, appointments' },
        ],
        '2027-01-04': [
          { subject: 'English', title: 'Articles, pronouns, modals 1/2', mins: 45, topicId: 'tri_e_art_pro_mod', note: 'an MBA, a university' },
          { subject: 'GA & J&K UT', title: 'Ancient J&K 3/3', mins: 45, topicId: 'tri_g_jk_medieval', note: 'Dynasty and site recall' },
        ],
        '2027-01-05': [
          { subject: 'Computers', title: 'Memory, ports, OS', mins: 45, topicId: 'tri_c_mem_os', note: 'Speed order, compiler vs OS' },
          { subject: 'GA & J&K UT', title: 'Dogra rule 1/3', mins: 45, topicId: 'tri_g_jk_dogra', note: 'Lahore 9 Mar, Amritsar 16 Mar 1846' },
        ],
        '2027-01-06': [
          { subject: 'English', title: 'Articles, pronouns, modals 2/2', mins: 45, topicId: 'tri_e_art_pro_mod', note: 'must have + V3 vs should have' },
          { subject: 'GA & J&K UT', title: 'Dogra rule 2/3', mins: 45, topicId: 'tri_g_jk_dogra', note: 'Gulab Singh 75L (Amritsar); Bhairowal 16 Dec (ratified 26 Dec)' },
        ],
        '2027-01-07': [
          { subject: 'English', title: 'Prepositions & tenses 1/2', mins: 45, topicId: 'tri_e_prep_tense', note: 'Fixed pairs, tense sequence' },
          { subject: 'GA & J&K UT', title: 'Dogra rule 3/3', mins: 45, topicId: 'tri_g_jk_dogra', note: 'J&K Rifles, treaty chronology' },
        ],
      },
    },
  },
  {
    id: 'jan_w2',
    label: 'Jan W2',
    payload: {
      weekStart: '2027-01-08',
      days: {
        '2027-01-08': [
          { subject: 'Computers', title: 'Binary 1/2', mins: 45, topicId: 'tri_c_bin_bcd', note: "Two's complement overflow" },
          { subject: 'GA & J&K UT', title: 'Heritage 1/4', mins: 45, topicId: 'tri_g_jk_crafts', note: 'Crewel (Kashida, Zalakdozi)' },
        ],
        '2027-01-09': [
          { subject: 'Computers', title: 'Binary 2/2', mins: 45, topicId: 'tri_c_bin_bcd', note: 'Zero extension, 4-bit BCD' },
          { subject: 'GA & J&K UT', title: 'Heritage 2/4', mins: 45, topicId: 'tri_g_jk_festivals', note: 'Bhand Pather, Jhiri Mela' },
        ],
        '2027-01-10': [
          { subject: 'Revision', title: 'W2 Revision', mins: 60, note: 'Overflow, clause types, crafts and temples' },
          { subject: 'CA digest', title: 'Weekly CA digest', mins: 45, note: 'J&K UT, schemes, ISRO, indexes, awards' },
        ],
        '2027-01-11': [
          { subject: 'English', title: 'Prepositions & tenses 2/2', mins: 45, topicId: 'tri_e_prep_tense', note: 'Mixed errors' },
          { subject: 'GA & J&K UT', title: 'Heritage 3/4', mins: 45, topicId: 'tri_g_jk_festivals', note: 'Ranbireshwar Temple, shrines' },
        ],
        '2027-01-12': [
          { subject: 'Computers', title: 'Word & Access', mins: 45, topicId: 'tri_c_word_access', note: 'Mail Merge, Track Changes, Different First Page' },
          { subject: 'GA & J&K UT', title: 'Heritage 4/4', mins: 45, topicId: 'tri_g_jk_crafts', note: 'Consolidation' },
        ],
        '2027-01-13': [
          { subject: 'English', title: 'Clauses 1/2', mins: 45, topicId: 'tri_e_clause_punct', note: 'Subordinators; phrase vs clause' },
          { subject: 'GA & J&K UT', title: 'Places 1/4', mins: 45, topicId: 'tri_g_jk_places', note: 'Bahu Fort, Bagh-e-Bahu' },
        ],
        '2027-01-14': [
          { subject: 'English', title: 'Clauses 2/2', mins: 45, topicId: 'tri_e_clause_punct', note: 'Dialogue-tag and conjunction commas' },
          { subject: 'GA & J&K UT', title: 'Places 2/4', mins: 45, topicId: 'tri_g_jk_places', note: 'Hari Parbat, Mughal Gardens, Mubarak Mandi' },
        ],
      },
    },
  },
  {
    id: 'jan_w3',
    label: 'Jan W3',
    payload: {
      weekStart: '2027-01-15',
      days: {
        '2027-01-15': [
          { subject: 'Computers', title: 'Excel 1/3', mins: 45, topicId: 'tri_c_excel_refs', note: 'A1, $A1, A$1, $A$1' },
          { subject: 'GA & J&K UT', title: 'Places 3/4', mins: 45, topicId: 'tri_g_jk_places', note: 'Jammu and Kashmir circuits' },
        ],
        '2027-01-16': [
          { subject: 'Computers', title: 'Excel 2/3', mins: 45, topicId: 'tri_c_excel_refs', note: 'IF and nested IF' },
          { subject: 'GA & J&K UT', title: 'Places 4/4', mins: 45, topicId: 'tri_g_jk_places', note: 'PYQ review' },
        ],
        '2027-01-17': [
          { subject: 'Revision', title: 'W3 Revision', mins: 60, note: '10 Excel outputs, narration backshifts' },
          { subject: 'CA digest', title: 'Weekly CA digest', mins: 45, note: 'J&K UT, schemes, ISRO, indexes, awards' },
        ],
        '2027-01-18': [
          { subject: 'English', title: 'Voice & narration 1/2', mins: 45, topicId: 'tri_e_voice_narr', note: 'Tenses and modals' },
          { subject: 'Computers', title: 'Excel 3/3', mins: 45, topicId: 'tri_c_excel_refs', note: 'COUNTIFS, output traps' },
        ],
        '2027-01-19': [
          { subject: 'English', title: 'Voice & narration 2/2', mins: 45, topicId: 'tri_e_voice_narr', note: 'will → would, tomorrow → the next day' },
          { subject: 'GA & J&K UT', title: 'Ranges 1/3', mins: 45, topicId: 'tri_g_jk_physio', note: 'Ladakh to Shivalik' },
        ],
        '2027-01-20': [
          { subject: 'Computers', title: 'PowerPoint 1/2', mins: 45, topicId: 'tri_c_ppt_panes', note: 'F5 vs Shift+F5, Notes pane' },
          { subject: 'GA & J&K UT', title: 'Ranges 2/3', mins: 45, topicId: 'tri_g_jk_physio', note: 'Trikuta, Zabarwan, Dachigam' },
        ],
        '2027-01-21': [
          { subject: 'English', title: 'Error spotting 1/3', mins: 45, topicId: 'tri_e_err_spot', note: 'Subject-verb agreement' },
          { subject: 'GA & J&K UT', title: 'Ranges 3/3', mins: 45, topicId: 'tri_g_jk_physio', note: 'Karewas, saffron, divisions' },
        ],
      },
    },
  },
  {
    id: 'jan_w4',
    label: 'Jan W4',
    payload: {
      weekStart: '2027-01-22',
      days: {
        '2027-01-22': [
          { subject: 'Computers', title: 'PowerPoint 2/2', mins: 45, topicId: 'tri_c_ppt_panes', note: 'Views, presenter tools' },
          { subject: 'GA & J&K UT', title: 'Rivers 1/4', mins: 45, topicId: 'tri_g_jk_rivers_only', note: 'Sindhu, Vitasta, Asikni, Parushni, Vipasha' },
        ],
        '2027-01-23': [
          { subject: 'Computers', title: 'Networking 1/3', mins: 45, topicId: 'tri_c_net_l2', note: 'Switch (MAC) vs router (IP)' },
          { subject: 'GA & J&K UT', title: 'Rivers 2/4', mins: 45, topicId: 'tri_g_jk_rivers_only', note: 'Tawi, Neeru → Chenab; Ujh → Ravi; Poonch → Jhelum' },
        ],
        '2027-01-24': [
          { subject: 'Revision', title: 'W4 Revision', mins: 60, note: 'River matching; switch, router, modem, gateway' },
          { subject: 'CA digest', title: 'Weekly CA digest', mins: 45, note: 'J&K UT, schemes, ISRO, indexes, awards' },
        ],
        '2027-01-25': [
          { subject: 'English', title: 'Error spotting 2/3', mins: 45, topicId: 'tri_e_err_spot', note: 'Inversion after "Not until"' },
          { subject: 'Computers', title: 'Networking 2/3', mins: 45, topicId: 'tri_c_net_l2', note: 'Modem, repeater, hub, gateway' },
        ],
        '2027-01-26': [
          { subject: 'English', title: 'Error spotting 3/3', mins: 45, topicId: 'tri_e_err_spot', note: 'Sentence improvement PYQs' },
          { subject: 'GA & J&K UT', title: 'Rivers 3/4', mins: 45, topicId: 'tri_g_jk_lakes', note: 'Lakes, drainage' },
        ],
        '2027-01-27': [
          { subject: 'Computers', title: 'Networking 3/3', mins: 45, topicId: 'tri_c_net_l2', note: 'IPv6, 2026 Constable PYQs' },
          { subject: 'GA & J&K UT', title: 'Rivers 4/4', mins: 45, topicId: 'tri_g_jk_rivers_only', note: 'Swapped-pair drill' },
        ],
        '2027-01-28': [
          { subject: 'English', title: 'Vocab 1/2', mins: 45, topicId: 'tri_e_syn_ant', note: 'pellucid = lucid, perspicacious = astute, profligate ≠ frugal' },
          { subject: 'GA & J&K UT', title: 'Climate & fauna 1/3', mins: 45, topicId: 'tri_g_jk_climate', note: 'Zones, crops' },
        ],
      },
    },
  },
  {
    id: 'jan_wrap',
    label: 'Jan 29–31',
    payload: {
      weekStart: '2027-01-29',
      days: {
        '2027-01-29': [
          { subject: 'Computers', title: 'Cyber security', mins: 45, topicId: 'tri_c_cyber', note: 'Malware types, 2FA' },
          { subject: 'GA & J&K UT', title: 'Climate & fauna 2/3', mins: 45, topicId: 'tri_g_jk_wildlife', note: 'Hangul, Markhor census' },
        ],
        '2027-01-30': [
          { subject: 'Computers', title: 'Internet & e-banking 1/2', mins: 45, topicId: 'tri_c_internet_ipv6', note: 'Cache vs history' },
          { subject: 'English', title: 'Vocab 2/2', mins: 45, topicId: 'tri_e_syn_ant', note: 'Close synonyms in context' },
        ],
        '2027-01-31': [
          { subject: 'Revision', title: 'Month test (Jan)', mins: 60, note: '16 C, 13 E, 23 GA blocks' },
          { subject: 'CA digest', title: 'Merge Jan CA digest', mins: 45, note: 'Merge all 5 digests into one sheet' },
        ],
      },
    },
  },
];
