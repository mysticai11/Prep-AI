import { strFromU8, unzipSync } from 'fflate';
import {
  parseDocxBlocks,
  type DocxStructuredBlock,
  type ParsedSubjectDraft,
  type ParsedSyllabusDraft,
} from './parseSyllabus';

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function isLegacyBinaryDoc(bytes: Uint8Array): boolean {
  // OLE2 Compound File magic header: D0 CF 11 E0 A1 B1 1A E1
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

function extractTextFromXmlFragment(xml: string): string {
  const withBreaks = xml
    .replace(/<w:tab\b[^>]*\/>/gi, ' ')
    .replace(/<w:br\b[^>]*\/>/gi, '\n');
  const textParts: string[] = [];
  const tRe = /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>/gi;
  let m: RegExpExecArray | null;
  while ((m = tRe.exec(withBreaks)) !== null) {
    textParts.push(decodeXmlEntities(m[1]));
  }
  return textParts.join('').replace(/\s+/g, ' ').trim();
}

/**
 * Pure-TS WordprocessingML (.docx -> word/document.xml) structured block extractor.
 */
export function extractDocxXmlBlocks(xml: string): DocxStructuredBlock[] {
  const blocks: DocxStructuredBlock[] = [];
  const body = xml.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/i)?.[1] ?? xml;

  // Walk direct paragraphs & table rows in order
  const tokenRe = /<w:tr\b[^>]*>[\s\S]*?<\/w:tr>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/gi;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(body)) !== null) {
    const chunk = match[0];
    if (/^<w:tr\b/i.test(chunk)) {
      const cells = Array.from(chunk.matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/gi)).map((c) =>
        extractTextFromXmlFragment(c[1]),
      ).filter(Boolean);
      if (cells.length === 0) continue;
      if (cells.length >= 2) {
        blocks.push({
          text: `${cells[0]}: ${cells.slice(1).join(', ')}`,
          level: 2,
          isHeading: false,
          isBold: false,
          isListItem: false,
        });
      } else {
        blocks.push({
          text: cells[0],
          level: 2,
          isHeading: false,
          isBold: false,
          isListItem: false,
        });
      }
      continue;
    }

    const text = extractTextFromXmlFragment(chunk);
    if (!text) continue;

    const styleMatch = chunk.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/i);
    const styleVal = (styleMatch?.[1] ?? '').toLowerCase();
    const isHeading = /^(title|subtitle|heading[1-6])$/.test(styleVal);
    let level = 2;
    if (styleVal === 'title' || styleVal === 'heading1') level = 1;
    else if (styleVal === 'heading2') level = 2;
    else if (styleVal.startsWith('heading')) level = 3;

    const hasNumPr = /<w:numPr\b/i.test(chunk);
    const ilvlMatch = chunk.match(/<w:ilvl\b[^>]*w:val="(\d+)"/i);
    const ilvl = ilvlMatch ? Number(ilvlMatch[1]) : 0;
    if (hasNumPr) {
      level = ilvl >= 1 ? 2 + ilvl : 1;
    }

    const hasBold = /<w:b(?:\s+w:val="(?:1|true)")?\s*\/>/i.test(chunk);
    blocks.push({
      text,
      level,
      isHeading,
      isBold: hasBold,
      isListItem: hasNumPr,
    });
  }

  return blocks;
}

/**
 * Unzips a .docx binary buffer offline using fflate and parses it into a ParsedSyllabusDraft.
 */
export function parseDocxBytes(
  bytes: Uint8Array,
  fallbackName = 'Word Syllabus',
): { ok: true; draft: ParsedSyllabusDraft } | { ok: false; error: string } {
  if (isLegacyBinaryDoc(bytes)) {
    return {
      ok: false,
      error:
        'Old .doc format is not supported offline. Save as .docx in Word/Google Docs or copy-paste the syllabus text.',
    };
  }
  try {
    const files = unzipSync(bytes);
    const docEntry = files['word/document.xml'];
    if (!docEntry) {
      return {
        ok: false,
        error: 'This file is not a valid Word (.docx) document (missing word/document.xml).',
      };
    }
    const xml = strFromU8(docEntry);
    const blocks = extractDocxXmlBlocks(xml);
    return { ok: true, draft: parseDocxBlocks(blocks, fallbackName) };
  } catch {
    return {
      ok: false,
      error: 'Could not open this .docx file. Make sure it is not corrupted or password-protected.',
    };
  }
}

/**
 * Lightweight pure-TS RTF control-word stripper for offline .rtf syllabus files.
 */
export function stripRtf(raw: string): string {
  return String(raw ?? '')
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, ' ')
    .replace(/\\par[d]?\b/gi, '\n')
    .replace(/\\line\b/gi, '\n')
    .replace(/\\tab\b/gi, ' ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Parses 2- or 3-column CSV (Subject, Topic, Optional Subtopics separated by ; or |).
 */
export function parseCsvSyllabus(raw: string, fallbackName = 'CSV Syllabus'): ParsedSyllabusDraft {
  const lines = String(raw ?? '').split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { workspaceName: fallbackName, subjects: [], warnings: ['CSV file was empty.'] };
  }

  const first = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const startIdx = first[0] === 'subject' || first[1] === 'topic' ? 1 : 0;
  const map = new Map<string, ParsedSubjectDraft>();

  for (let i = startIdx; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const subName = cols[0] || 'General';
    const topicTitle = cols[1] || cols[0];
    if (!topicTitle) continue;
    const subtopics = (cols[2] ?? '')
      .split(/[;|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let sub = map.get(subName);
    if (!sub) {
      sub = { name: subName, suggestedClassMode: false, suggestedClassCount: 0, topics: [] };
      map.set(subName, sub);
    }
    sub.topics.push({
      title: topicTitle,
      subtopics,
      estHours: Math.max(1, Number((1 + subtopics.length * 0.4).toFixed(1))),
    });
  }

  return {
    workspaceName: fallbackName,
    subjects: Array.from(map.values()),
    warnings: [],
  };
}
