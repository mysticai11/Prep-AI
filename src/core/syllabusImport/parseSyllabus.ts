export interface ParsedTopicDraft {
  title: string;
  subtopics: string[];
  estHours: number;
  yieldMarks?: number;
}

export interface ParsedSubjectDraft {
  name: string;
  suggestedClassMode: boolean;
  suggestedClassCount: number;
  topics: ParsedTopicDraft[];
}

export interface ParsedSyllabusDraft {
  workspaceName: string;
  subjects: ParsedSubjectDraft[];
  warnings: string[];
}

export interface DocxStructuredBlock {
  text: string;
  level: number; // 1 = top heading, 2 = sub-heading/topic, 3 = subtopic/detail
  isHeading: boolean;
  isBold: boolean;
  isListItem: boolean;
}

export const SAMPLE_SYLLABUS_TEXTS = {
  SEMESTER: `Module 1 — Operating Systems (12 hrs)
1.1 Processes & Threads: Process lifecycle, PCB, Context switching, Multithreading
1.2 CPU Scheduling: FCFS, SJF, Round Robin, Priority scheduling
1.3 Deadlocks: Banker's algorithm, Prevention, Detection & Recovery

Module 2 — Database Management Systems (10 hrs)
2.1 ER Modeling & Relational Algebra
2.2 Normalization: 1NF, 2NF, 3NF, BCNF
2.3 SQL & Transactions: Joins, Subqueries, ACID properties, Concurrency

Module 3 — Computer Networks (8 hrs)
3.1 OSI & TCP/IP Layers
3.2 Routing & IP Addressing: IPv4, Subnetting, CIDR, OSPF`,

  TECH_SKILL: `DSA & Algorithms
- Arrays & Hashing: Two pointers, Sliding window, Prefix sums
- Stacks, Queues & Linked Lists: Monotonic stack, Fast & slow pointers
- Trees & Graphs: BFS, DFS, Topological sort, Dijkstra
- Dynamic Programming: Memoization, Tabulation, Knapsack, LCS

System Design Basics
- Load Balancing, Caching & CDNs
- SQL vs NoSQL & Sharding`,

  COMPETITIVE: `Unit I — Quantitative Aptitude (25 marks)
- Number System: Divisibility, Trailing zeros, Remainder theorem
- Percentage, Ratio & Mixtures
- Profit, Loss & Discount
- Time, Work & Speed Distance Time

Unit II — Reasoning Ability (25 marks)
- Number & Letter Series
- Coding-Decoding & Blood Relations
- Syllogisms, Inequalities & Direction Sense

Unit III — English & General Awareness (30 marks)
- Grammar: Pronouns, Prepositions, Modals, Voice & Narration
- Vocabulary: Synonyms, Antonyms, Idioms & Cloze Test
- Static GK, Polity, Geography & Current Affairs`,
} as const;

function cleanLine(raw: string): string {
  return raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractInlineHints(raw: string): {
  text: string;
  estHours?: number;
  yieldMarks?: number;
} {
  let text = raw;
  let estHours: number | undefined;
  let yieldMarks: number | undefined;

  const hrsMatch = text.match(/[\[(]\s*(\d+(?:\.\d+)?)\s*(?:hrs?|hours?)\s*[\])]/i);
  if (hrsMatch) {
    const val = Number(hrsMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 200) estHours = val;
    text = text.replace(hrsMatch[0], ' ');
  }

  const marksMatch = text.match(/[\[(]\s*(\d+(?:\.\d+)?)\s*marks?\s*[\])]/i);
  if (marksMatch) {
    const val = Number(marksMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 500) yieldMarks = val;
    text = text.replace(marksMatch[0], ' ');
  }

  return { text: cleanLine(text), estHours, yieldMarks };
}

function stripBulletPrefix(line: string): {
  text: string;
  hadBullet: boolean;
  decimalDepth: number; // 0 = not decimal, 2 = "1.1", 3 = "1.1.1"
} {
  const dec = line.match(/^(\d+(?:\.\d+)+)[.)]?\s+(.+)$/);
  if (dec) {
    const depth = dec[1].split('.').length;
    return { text: cleanLine(dec[2]), hadBullet: true, decimalDepth: depth };
  }
  const m = line.match(/^(?:[•●▪◦‣–—\-*]+|\(?\d+[.)]|\(?[a-zA-Z][.)]|[ivxIVX]+\.)\s+(.+)$/);
  if (m) return { text: cleanLine(m[1]), hadBullet: true, decimalDepth: 0 };
  return { text: cleanLine(line), hadBullet: false, decimalDepth: 0 };
}

function detectClassHint(text: string): { suggestedClassMode: boolean; suggestedClassCount: number } {
  const m = text.match(/\b(\d{1,3})\s*(?:classes|lectures|videos|lessons)\b/i);
  if (m) {
    const n = Math.min(300, Math.max(1, Number(m[1])));
    return { suggestedClassMode: true, suggestedClassCount: n };
  }
  const r = text.match(/\b(?:class|lecture|lesson)\s*0?1\s*(?:to|[-–—])\s*(\d{1,3})\b/i);
  if (r) {
    const n = Math.min(300, Math.max(1, Number(r[1])));
    return { suggestedClassMode: true, suggestedClassCount: n };
  }
  return { suggestedClassMode: false, suggestedClassCount: 0 };
}

function looksLikeSubjectHeading(rawLine: string, nextLine?: string): boolean {
  const line = cleanLine(rawLine);
  if (!line || line.length > 100) return false;
  if (/^#{1,2}\s+/.test(line)) return true;
  if (/^(?:unit|module|chapter|section|part|paper|subject|week|track)\s+(?:[ivxlcdm]+|\d+|[a-f])\b/i.test(line)) {
    return true;
  }
  if (/^[A-Z0-9\s&/,()\-–—]+:$/.test(line) && line.length >= 4) return true;
  // ALL CAPS multi-letter heading
  const letters = line.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && line.length <= 64 && !/[.;?!]$/.test(line)) {
    return true;
  }
  // Ends with colon and next line starts with a bullet or is indented
  if (/:$/.test(line) && line.length <= 54 && nextLine && /^\s*(?:[-*•\d]|[a-z]\))/i.test(nextLine)) {
    return true;
  }
  // Bare subject heading (e.g., "Reasoning") followed directly by bullet items ("- Inequality")
  if (
    line.length <= 42 &&
    !/[.:;?!,()\-–—]/.test(line) &&
    !/^\s*(?:[-*•]|\d+[.)])/.test(line) &&
    nextLine &&
    /^\s*[-*•]\s+/.test(nextLine)
  ) {
    return true;
  }
  return false;
}

function cleanSubjectName(raw: string): string {
  const { text } = extractInlineHints(raw);
  return cleanLine(
    text
      .replace(/^#{1,3}\s+/, '')
      .replace(/\s*[:\-–—]\s*$/, ''),
  );
}

function splitInlineSubtopics(line: string): { title: string; subtopics: string[] } {
  const colonIdx = line.indexOf(':');
  if (colonIdx > 2 && colonIdx < 60) {
    const left = cleanLine(line.slice(0, colonIdx));
    const right = cleanLine(line.slice(colonIdx + 1));
    if (right.length > 0 && /[,;|]/.test(right)) {
      const parts = right
        .split(/[,;|]+/)
        .map((p) => cleanLine(p.replace(/\.$/, '')))
        .filter((p) => p.length > 1 && p.length <= 120);
      if (parts.length >= 2) {
        return { title: left, subtopics: parts };
      }
    }
    if (right.length > 0 && right.length <= 120) {
      return { title: left, subtopics: [right.replace(/\.$/, '')] };
    }
  }
  return { title: line.replace(/\.$/, ''), subtopics: [] };
}

/**
 * Splits dense college-syllabus comma/semicolon paragraphs (>110 chars, >=4 segments)
 * into clean discrete topic drafts so nothing collapses into one giant unreadable row.
 */
function expandDenseParagraph(body: string): ParsedTopicDraft[] | null {
  if (body.length <= 110) return null;
  const colonIdx = body.indexOf(':');
  if (colonIdx > 2 && colonIdx < 60) {
    const label = cleanLine(body.slice(0, colonIdx));
    const rest = cleanLine(body.slice(colonIdx + 1));
    const parts = rest
      .split(/[,;|]+/)
      .map((p) => cleanLine(p.replace(/\.$/, '')))
      .filter((p) => p.length > 1);
    if (parts.length >= 4) {
      return [
        {
          title: label,
          subtopics: parts,
          estHours: Math.max(1.5, Number((1 + parts.length * 0.35).toFixed(1))),
        },
      ];
    }
    return null;
  }

  const parts = body
    .split(/[,;|]+/)
    .map((p) => cleanLine(p.replace(/\.$/, '')))
    .filter((p) => p.length > 1 && p.length <= 100);
  if (parts.length >= 4) {
    return parts.map((p) => ({
      title: p,
      subtopics: [],
      estHours: 1.25,
    }));
  }
  return null;
}

function finalizeDraft(
  workspaceName: string,
  subjects: ParsedSubjectDraft[],
  warnings: string[],
): ParsedSyllabusDraft {
  const cleaned = subjects
    .map((s) => {
      const mergedByTitle = new Map<string, ParsedTopicDraft>();
      for (const t of s.topics) {
        const title = cleanLine(t.title);
        if (!title) continue;
        const key = title.toLowerCase();
        const existing = mergedByTitle.get(key);
        const subtopics = Array.from(new Set(t.subtopics.map(cleanLine).filter(Boolean)));
        if (existing) {
          existing.subtopics = Array.from(new Set([...existing.subtopics, ...subtopics]));
          existing.estHours = Math.max(existing.estHours, t.estHours);
          if (t.yieldMarks && !existing.yieldMarks) existing.yieldMarks = t.yieldMarks;
        } else {
          mergedByTitle.set(key, {
            title,
            subtopics,
            estHours:
              t.estHours > 0
                ? t.estHours
                : Math.max(1, Number((1 + subtopics.length * 0.4).toFixed(1))),
            yieldMarks: t.yieldMarks,
          });
        }
      }
      return {
        ...s,
        name: cleanSubjectName(s.name) || 'General',
        topics: Array.from(mergedByTitle.values()),
      };
    })
    .filter((s) => s.topics.length > 0 || s.suggestedClassMode);

  if (cleaned.length === 0) {
    warnings.push('No topics were detected. You can add subjects and topics manually below.');
    return {
      workspaceName: cleanLine(workspaceName) || 'My Syllabus',
      subjects: [],
      warnings,
    };
  }

  return {
    workspaceName: cleanLine(workspaceName) || 'My Syllabus',
    subjects: cleaned,
    warnings,
  };
}

/**
 * Pure TypeScript parser for plain text / Markdown / pasted WhatsApp or PDF syllabus text.
 * Handles headings, decimal outlines (1.1 / 1.1.1), inline (X hrs)/(Y marks),
 * dense comma-packed college paragraphs, and duplicate merging.
 */
export function parseSyllabusText(raw: string, fallbackName = 'My Syllabus'): ParsedSyllabusDraft {
  const warnings: string[] = [];
  const rawLines = String(raw ?? '').split(/\r?\n/);
  const lines = rawLines.filter((l) => cleanLine(l).length > 0);
  if (lines.length === 0) {
    return {
      workspaceName: cleanLine(fallbackName) || 'My Syllabus',
      subjects: [],
      warnings: ['The text was empty.'],
    };
  }

  const subjects: ParsedSubjectDraft[] = [];
  let currentSub: ParsedSubjectDraft | null = null;
  let currentTopic: ParsedTopicDraft | null = null;
  let currentSubjectHours: number | undefined;

  const ensureSubject = (name = 'General'): ParsedSubjectDraft => {
    if (!currentSub) {
      currentSub = { name, suggestedClassMode: false, suggestedClassCount: 0, topics: [] };
      subjects.push(currentSub);
    }
    return currentSub;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const indent = (rawLine.match(/^(\s*)/)?.[1] ?? '').replace(/\t/g, '  ').length;
    const trimmed = cleanLine(rawLine);
    const nextRaw = lines[i + 1];

    if (indent === 0 && looksLikeSubjectHeading(trimmed, nextRaw)) {
      const topHints = extractInlineHints(trimmed);
      currentSubjectHours = topHints.estHours;
      const name = cleanSubjectName(topHints.text);
      const hint = detectClassHint(topHints.text);

      // Handle inline unit list: "Unit I: Algebra, Geometry, Trigonometry"
      const afterColon = topHints.text.includes(':')
        ? cleanLine(topHints.text.slice(topHints.text.indexOf(':') + 1))
        : '';
      if (
        afterColon.length > 0 &&
        /[,;]/.test(afterColon) &&
        /^(?:unit|module|chapter|section|paper)/i.test(topHints.text)
      ) {
        const subName = cleanSubjectName(topHints.text.slice(0, topHints.text.indexOf(':')));
        currentSub = {
          name: subName || name,
          suggestedClassMode: hint.suggestedClassMode,
          suggestedClassCount: hint.suggestedClassCount,
          topics: [],
        };
        subjects.push(currentSub);
        const parts = afterColon.split(/[,;]+/).map(cleanLine).filter(Boolean);
        const perTopicHrs = currentSubjectHours
          ? Math.max(0.5, Number((currentSubjectHours / Math.max(1, parts.length)).toFixed(1)))
          : 1.5;
        for (const p of parts) {
          const pHints = extractInlineHints(p);
          currentSub.topics.push({
            title: pHints.text,
            subtopics: [],
            estHours: pHints.estHours ?? perTopicHrs,
            yieldMarks: pHints.yieldMarks,
          });
        }
        currentTopic = null;
        continue;
      }

      currentSub = {
        name: name || 'General',
        suggestedClassMode: hint.suggestedClassMode,
        suggestedClassCount: hint.suggestedClassCount,
        topics: [],
      };
      subjects.push(currentSub);
      currentTopic = null;
      continue;
    }

    const { text: strippedBody, hadBullet, decimalDepth } = stripBulletPrefix(trimmed);
    const bodyHints = extractInlineHints(strippedBody);
    const body = bodyHints.text;
    if (!body) continue;

    const classHint = detectClassHint(body);
    if (classHint.suggestedClassMode && currentSub && currentSub.topics.length === 0 && !hadBullet) {
      currentSub.suggestedClassMode = true;
      currentSub.suggestedClassCount = classHint.suggestedClassCount;
      continue;
    }

    // Decimal depth >= 3 (e.g., 1.1.1) or indented line becomes a subtopic
    if ((decimalDepth >= 3 || indent >= 2) && currentTopic) {
      currentTopic.subtopics.push(body.replace(/\.$/, ''));
      continue;
    }

    const sub = ensureSubject('General');

    // Expand dense comma/semicolon-packed college syllabus paragraphs
    const expanded = expandDenseParagraph(body);
    if (expanded) {
      for (const item of expanded) {
        const enriched: ParsedTopicDraft = {
          ...item,
          estHours: bodyHints.estHours ?? item.estHours,
          yieldMarks: bodyHints.yieldMarks,
        };
        sub.topics.push(enriched);
        currentTopic = enriched;
      }
      continue;
    }

    const parsedTopic = splitInlineSubtopics(body);
    if (!parsedTopic.title) continue;

    currentTopic = {
      title: parsedTopic.title,
      subtopics: parsedTopic.subtopics,
      estHours:
        bodyHints.estHours ??
        Math.max(1, Number((1 + parsedTopic.subtopics.length * 0.4).toFixed(1))),
      yieldMarks: bodyHints.yieldMarks,
    };
    sub.topics.push(currentTopic);
  }

  return finalizeDraft(fallbackName, subjects, warnings);
}

/**
 * Converts structured Word (.docx) blocks into the same editable ParsedSyllabusDraft.
 */
export function parseDocxBlocks(
  blocks: DocxStructuredBlock[],
  fallbackName = 'Imported Syllabus',
): ParsedSyllabusDraft {
  const warnings: string[] = [];
  const subjects: ParsedSubjectDraft[] = [];
  let currentSub: ParsedSubjectDraft | null = null;
  let currentTopic: ParsedTopicDraft | null = null;

  const ensureSubject = (name = 'General'): ParsedSubjectDraft => {
    if (!currentSub) {
      currentSub = { name, suggestedClassMode: false, suggestedClassCount: 0, topics: [] };
      subjects.push(currentSub);
    }
    return currentSub;
  };

  for (const blk of blocks) {
    const rawText = cleanLine(blk.text);
    if (!rawText) continue;

    const isTopHeading =
      (blk.isHeading && blk.level <= 1) ||
      (!blk.isListItem && blk.isBold && rawText.length <= 60 && !/[.;?!]$/.test(rawText));

    if (isTopHeading || (!blk.isListItem && looksLikeSubjectHeading(rawText))) {
      const hint = detectClassHint(rawText);
      currentSub = {
        name: cleanSubjectName(rawText) || 'General',
        suggestedClassMode: hint.suggestedClassMode,
        suggestedClassCount: hint.suggestedClassCount,
        topics: [],
      };
      subjects.push(currentSub);
      currentTopic = null;
      continue;
    }

    const { text: strippedBody, decimalDepth } = stripBulletPrefix(rawText);
    const bodyHints = extractInlineHints(strippedBody);
    const body = bodyHints.text;
    if (!body) continue;

    if (((blk.isListItem && blk.level >= 2) || decimalDepth >= 3) && currentTopic) {
      currentTopic.subtopics.push(body.replace(/\.$/, ''));
      continue;
    }

    const sub = ensureSubject('General');
    const expanded = expandDenseParagraph(body);
    if (expanded) {
      for (const item of expanded) {
        const enriched: ParsedTopicDraft = {
          ...item,
          estHours: bodyHints.estHours ?? item.estHours,
          yieldMarks: bodyHints.yieldMarks,
        };
        sub.topics.push(enriched);
        currentTopic = enriched;
      }
      continue;
    }

    const parsedTopic = splitInlineSubtopics(body);
    currentTopic = {
      title: parsedTopic.title,
      subtopics: parsedTopic.subtopics,
      estHours:
        bodyHints.estHours ??
        Math.max(1, Number((1 + parsedTopic.subtopics.length * 0.4).toFixed(1))),
      yieldMarks: bodyHints.yieldMarks,
    };
    sub.topics.push(currentTopic);
  }

  return finalizeDraft(fallbackName, subjects, warnings);
}
