import { inflateSync, strFromU8, unzlibSync } from 'fflate';
import {
  parseSyllabusText,
  type ParsedSyllabusDraft,
} from './parseSyllabus';

export const MAX_PDF_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_STREAMS = 240;
export const MAX_PDF_EXTRACTED_CHARS = 200_000;

const PDF_SYNTAX_LEAK_RE = /\b(?:endobj|startxref|FlateDecode|Type\s*\/(?:Font|Catalog|Page|XObject))\b/;

function bytesToLatin1(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let out = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    let seg = '';
    for (let j = 0; j < slice.length; j++) {
      seg += String.fromCharCode(slice[j]);
    }
    out += seg;
  }
  return out;
}

function unescapePdfString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (next >= '0' && next <= '7') {
      let oct = next;
      if (i + 1 < raw.length && raw[i + 1] >= '0' && raw[i + 1] <= '7') oct += raw[++i];
      if (i + 1 < raw.length && raw[i + 1] >= '0' && raw[i + 1] <= '7') oct += raw[++i];
      const code = parseInt(oct, 8);
      if (code >= 32 || code === 10 || code === 9) out += String.fromCharCode(code);
    } else if (next === '\r' || next === '\n') {
      if (next === '\r' && raw[i + 1] === '\n') i++;
    } else {
      out += next;
    }
  }
  return out;
}

function readBalancedPdfString(src: string, openIdx: number): { text: string; endIdx: number } {
  let depth = 0;
  let i = openIdx;
  let buf = '';
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      buf += ch;
      if (i + 1 < src.length) buf += src[++i];
      i++;
      continue;
    }
    if (ch === '(') {
      depth++;
      if (depth > 1) buf += ch;
    } else if (ch === ')') {
      depth--;
      if (depth === 0) return { text: unescapePdfString(buf), endIdx: i };
      buf += ch;
    } else {
      buf += ch;
    }
    i++;
  }
  return { text: unescapePdfString(buf), endIdx: i };
}

function extractTextOperators(content: string): string {
  // Fast skip if no text operators appear
  if (!content.includes('Tj') && !content.includes('TJ')) return '';
  const parts: string[] = [];
  let i = 0;
  let inBt = false;

  while (i < content.length) {
    const ch = content[i];

    if (ch === 'B' && content[i + 1] === 'T' && /\s/.test(content[i + 2] ?? ' ')) {
      inBt = true;
      i += 2;
      continue;
    }
    if (ch === 'E' && content[i + 1] === 'T' && /\s/.test(content[i + 2] ?? ' ')) {
      if (inBt) parts.push('\n');
      inBt = false;
      i += 2;
      continue;
    }

    if (ch === '(') {
      const { text, endIdx } = readBalancedPdfString(content, i);
      const after = content.slice(endIdx + 1, endIdx + 8).trimStart();
      if (after.startsWith('Tj') || after.startsWith("'") || after.startsWith('"')) {
        parts.push(text);
        if (after.startsWith("'") || after.startsWith('"')) parts.push('\n');
      }
      i = endIdx + 1;
      continue;
    }

    if (ch === '[') {
      let j = i + 1;
      const arrParts: string[] = [];
      let valid = true;
      while (j < content.length && content[j] !== ']') {
        if (content[j] === '(') {
          const { text, endIdx } = readBalancedPdfString(content, j);
          arrParts.push(text);
          j = endIdx + 1;
        } else if (content[j] === '-' || (content[j] >= '0' && content[j] <= '9')) {
          const numStart = j;
          j++;
          while (j < content.length && ((content[j] >= '0' && content[j] <= '9') || content[j] === '.')) j++;
          const val = Number(content.slice(numStart, j));
          if (val <= -120) arrParts.push(' ');
        } else if (/\s/.test(content[j])) {
          j++;
        } else if (content[j] === '<') {
          const close = content.indexOf('>', j + 1);
          if (close === -1) {
            valid = false;
            break;
          }
          j = close + 1;
        } else {
          valid = false;
          break;
        }
      }
      if (valid && content[j] === ']') {
        const after = content.slice(j + 1, j + 8).trimStart();
        if (after.startsWith('TJ')) {
          parts.push(arrParts.join(''));
        }
        i = j + 1;
        continue;
      }
    }

    if (
      inBt &&
      ch === 'T' &&
      (content[i + 1] === '*' || content[i + 1] === 'd' || content[i + 1] === 'D') &&
      (i === 0 || /\s/.test(content[i - 1]) || /[\d\])]/.test(content[i - 1]))
    ) {
      parts.push('\n');
      i += 2;
      continue;
    }

    i++;
  }

  return parts.join('');
}

/**
 * Checks whether a plain-text string is actually binary / garbled bytes.
 */
export function isBinaryOrGarbledText(raw: string): boolean {
  if (!raw || raw.length === 0) return false;
  const sample = raw.slice(0, 4000);
  let bad = 0;
  for (let i = 0; i < sample.length; i++) {
    const c = sample.charCodeAt(i);
    if (c === 0 || c === 0xfffd) {
      bad += 2;
    } else if (c < 32 && c !== 9 && c !== 10 && c !== 13) {
      bad += 1;
    }
  }
  return bad / sample.length > 0.12;
}

/**
 * Readability quality gate for extracted PDF text.
 */
export function isReadableSyllabusText(text: string): boolean {
  const cleaned = text.trim();
  if (cleaned.length < 40) return false;
  if (isBinaryOrGarbledText(cleaned)) return false;
  if (PDF_SYNTAX_LEAK_RE.test(cleaned)) return false;
  let alphaNum = 0;
  for (let i = 0; i < Math.min(cleaned.length, 4000); i++) {
    const c = cleaned.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57)) alphaNum++;
  }
  return alphaNum >= 20 && alphaNum / Math.min(cleaned.length, 4000) >= 0.25;
}

export function isPdfMagicHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

/**
 * Pure-TS offline PDF text extractor & syllabus parser (zero RN/Expo imports).
 * Safely bounds file size, stream count, and extracted length so the UI never freezes.
 */
export function parsePdfBytes(
  bytes: Uint8Array,
  fallbackName = 'PDF Syllabus',
): { ok: true; draft: ParsedSyllabusDraft } | { ok: false; error: string } {
  if (bytes.byteLength > MAX_PDF_BYTES) {
    return {
      ok: false,
      error: 'File is larger than 8 MB. Trim it to the syllabus pages or copy-paste the text.',
    };
  }
  if (!isPdfMagicHeader(bytes)) {
    return {
      ok: false,
      error: 'This file is not a valid PDF document. Try .docx, .txt, or paste the text directly.',
    };
  }

  const rawLatin1 = bytesToLatin1(bytes);
  if (/\/Encrypt\b/.test(rawLatin1)) {
    return {
      ok: false,
      error: 'This PDF is password-protected. Unlock it or paste the text directly.',
    };
  }

  const extractedChunks: string[] = [];
  let extractedLen = 0;
  let streamCount = 0;
  let searchPos = 0;

  while (streamCount < MAX_PDF_STREAMS && extractedLen < MAX_PDF_EXTRACTED_CHARS) {
    const streamToken = rawLatin1.indexOf('stream', searchPos);
    if (streamToken === -1) break;
    const prevChar = streamToken > 0 ? rawLatin1[streamToken - 1] : '';
    const afterChar = rawLatin1[streamToken + 6] ?? '';
    // Ignore "endstream" or identifiers containing "stream"
    if (/[a-zA-Z0-9_]/.test(prevChar) || (afterChar !== '\r' && afterChar !== '\n')) {
      searchPos = streamToken + 6;
      continue;
    }

    const dictStart = Math.max(0, rawLatin1.lastIndexOf('<<', streamToken));
    const dict = rawLatin1.slice(dictStart, streamToken);
    let dataStart = streamToken + 6;
    if (rawLatin1[dataStart] === '\r' && rawLatin1[dataStart + 1] === '\n') dataStart += 2;
    else if (rawLatin1[dataStart] === '\n' || rawLatin1[dataStart] === '\r') dataStart += 1;

    const endStream = rawLatin1.indexOf('endstream', dataStart);
    if (endStream === -1) break;
    searchPos = endStream + 9;
    streamCount++;

    // Trim trailing line break before endstream
    let dataEnd = endStream;
    if (dataEnd > dataStart && rawLatin1[dataEnd - 1] === '\n') dataEnd--;
    if (dataEnd > dataStart && rawLatin1[dataEnd - 1] === '\r') dataEnd--;
    if (dataEnd <= dataStart) continue;

    // Skip obvious image/font streams to stay fast
    if (/\/Subtype\s*\/Image\b/.test(dict)) continue;

    let streamText = '';
    if (/\/FlateDecode\b/.test(dict)) {
      const slice = bytes.subarray(dataStart, dataEnd);
      try {
        const inflated = unzlibSync(slice);
        streamText = strFromU8(inflated, true);
      } catch {
        try {
          const inflated = inflateSync(slice);
          streamText = strFromU8(inflated, true);
        } catch {
          continue;
        }
      }
    } else {
      streamText = rawLatin1.slice(dataStart, dataEnd);
    }

    const extracted = extractTextOperators(streamText);
    if (extracted.trim().length > 0) {
      extractedChunks.push(extracted);
      extractedLen += extracted.length;
    }
  }

  const combined = extractedChunks
    .join('\n')
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!isReadableSyllabusText(combined)) {
    return {
      ok: false,
      error:
        'This PDF looks scanned or uses custom embedded fonts. Copy-paste the syllabus text below, or save it as .docx / .txt.',
    };
  }

  const draft = parseSyllabusText(combined, fallbackName);
  const topicCount = draft.subjects.reduce((sum, s) => sum + s.topics.length, 0);
  if (draft.subjects.length === 0 || topicCount === 0) {
    return {
      ok: false,
      error: 'No readable topics found in this PDF. Try pasting the syllabus text directly.',
    };
  }

  return { ok: true, draft };
}
