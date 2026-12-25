export interface ParsedTopicDraft {
  title: string;
  subtopics: string[];
  estHours: number;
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

function cleanLine(raw: string): string {
  return raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function stripBulletPrefix(line: string): { text: string; hadBullet: boolean } {
  const m = line.match(/^(?:[•●▪◦‣–—\-*]+|\(?\d+[.)]|\(?[a-zA-Z][.)]|[ivxIVX]+\.)\s+(.+)$/);
  if (m) return { text: cleanLine(m[1]), hadBullet: true };
  return { text: cleanLine(line), hadBullet: false };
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
  if (!line || line.length > 90) return false;
  if (/^#{1,2}\s+/.test(line)) return true;
  if (/^(?:unit|section|part|paper|module|subject)\s+(?:[ivxlcdm]+|\d+|[a-f])\b/i.test(line)) {
    return true;
  }
  if (/^[A-Z0-9\s&/,()\-–—]+:$/.test(line) && line.length >= 4) return true;
  // ALL CAPS multi-letter heading
  const letters = line.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && line.length <= 60 && !/[.;?!]$/.test(line)) {
    return true;
  }
  // Ends with colon and next line starts with a bullet or is indented
  if (/:$/.test(line) && line.length <= 50 && nextLine && /^\s*(?:[-*•\d]|[a-z]\))/i.test(nextLine)) {
    return true;
  }
  return false;
}

function cleanSubjectName(raw: string): string {
  return cleanLine(
    raw
      .replace(/^#{1,3}\s+/, '')
      .replace(/\s*\(\s*\d+\s*marks?\s*\)\s*/gi, '')
      .replace(/\s*[:\-–—]\s*$/, ''),
  );
}

function splitInlineSubtopics(line: string): { title: string; subtopics: string[] } {
  const colonIdx = line.indexOf(':');
  if (colonIdx > 2 && colonIdx < 55) {
    const left = cleanLine(line.slice(0, colonIdx));
    const right = cleanLine(line.slice(colonIdx + 1));
    if (right.length > 0 && /[,;|]/.test(right)) {
      const parts = right
        .split(/[,;|]+/)
        .map((p) => cleanLine(p.replace(/\.$/, '')))
        .filter((p) => p.length > 1 && p.length <= 100);
      if (parts.length >= 2) {
        return { title: left, subtopics: parts };
      }
    }
    if (right.length > 0 && right.length <= 100) {
      return { title: left, subtopics: [right.replace(/\.$/, '')] };
    }
  }
  return { title: line.replace(/\.$/, ''), subtopics: [] };
}

function finalizeDraft(
  workspaceName: string,
  subjects: ParsedSubjectDraft[],
  warnings: string[],
): ParsedSyllabusDraft {
  const cleaned = subjects
    .map((s) => ({
      ...s,
      name: cleanSubjectName(s.name) || 'General',
      topics: s.topics
        .map((t) => ({
          title: cleanLine(t.title),
          subtopics: Array.from(new Set(t.subtopics.map(cleanLine).filter(Boolean))),
          estHours: t.estHours > 0 ? t.estHours : Math.max(1, Number((1 + t.subtopics.length * 0.4).toFixed(1))),
        }))
        .filter((t) => t.title.length > 0),
    }))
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
 * Never silently drops flat lists — falls back to a single "General" subject.
 */
export function parseSyllabusText(raw: string, fallbackName = 'My Syllabus'): ParsedSyllabusDraft {
  const warnings: string[] = [];
  const rawLines = String(raw ?? '').split(/\r?\n/);
  const lines = rawLines.filter((l) => cleanLine(l).length > 0);
  if (lines.length === 0) {
    return { workspaceName: cleanLine(fallbackName) || 'My Syllabus', subjects: [], warnings: ['The text was empty.'] };
  }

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

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const indent = (rawLine.match(/^(\s*)/)?.[1] ?? '').replace(/\t/g, '  ').length;
    const trimmed = cleanLine(rawLine);
    const nextRaw = lines[i + 1];

    if (indent === 0 && looksLikeSubjectHeading(trimmed, nextRaw)) {
      const name = cleanSubjectName(trimmed);
      const hint = detectClassHint(trimmed);
      // Avoid creating duplicate empty heading if unit title has inline colon topic list
      const afterColon = trimmed.includes(':') ? cleanLine(trimmed.slice(trimmed.indexOf(':') + 1)) : '';
      if (afterColon.length > 0 && /[,;]/.test(afterColon) && /^unit|section|paper/i.test(trimmed)) {
        const subName = cleanSubjectName(trimmed.slice(0, trimmed.indexOf(':')));
        currentSub = {
          name: subName || name,
          suggestedClassMode: hint.suggestedClassMode,
          suggestedClassCount: hint.suggestedClassCount,
          topics: [],
        };
        subjects.push(currentSub);
        const parts = afterColon.split(/[,;]+/).map(cleanLine).filter(Boolean);
        for (const p of parts) {
          currentSub.topics.push({ title: p, subtopics: [], estHours: 1.5 });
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

    const { text: body, hadBullet } = stripBulletPrefix(trimmed);
    const classHint = detectClassHint(body);
    if (classHint.suggestedClassMode && currentSub && currentSub.topics.length === 0 && !hadBullet) {
      currentSub.suggestedClassMode = true;
      currentSub.suggestedClassCount = classHint.suggestedClassCount;
      continue;
    }

    // Indented line beneath a topic becomes a subtopic
    if (indent >= 2 && currentTopic) {
      currentTopic.subtopics.push(body.replace(/\.$/, ''));
      continue;
    }

    const sub = ensureSubject('General');
    const parsedTopic = splitInlineSubtopics(body);
    if (!parsedTopic.title) continue;

    currentTopic = {
      title: parsedTopic.title,
      subtopics: parsedTopic.subtopics,
      estHours: Math.max(1, Number((1 + parsedTopic.subtopics.length * 0.4).toFixed(1))),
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
    const text = cleanLine(blk.text);
    if (!text) continue;

    const isTopHeading =
      (blk.isHeading && blk.level <= 1) ||
      (!blk.isListItem && blk.isBold && text.length <= 55 && !/[.;?!]$/.test(text));

    if (isTopHeading || (!blk.isListItem && looksLikeSubjectHeading(text))) {
      const hint = detectClassHint(text);
      currentSub = {
        name: cleanSubjectName(text) || 'General',
        suggestedClassMode: hint.suggestedClassMode,
        suggestedClassCount: hint.suggestedClassCount,
        topics: [],
      };
      subjects.push(currentSub);
      currentTopic = null;
      continue;
    }

    const { text: body } = stripBulletPrefix(text);
    if (blk.isListItem && blk.level >= 2 && currentTopic) {
      currentTopic.subtopics.push(body.replace(/\.$/, ''));
      continue;
    }

    const sub = ensureSubject('General');
    const parsedTopic = splitInlineSubtopics(body);
    currentTopic = {
      title: parsedTopic.title,
      subtopics: parsedTopic.subtopics,
      estHours: Math.max(1, Number((1 + parsedTopic.subtopics.length * 0.4).toFixed(1))),
    };
    sub.topics.push(currentTopic);
  }

  return finalizeDraft(fallbackName, subjects, warnings);
}
