import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import {
  parseCsvSyllabus,
  parseDocxBytes,
  stripRtf,
} from '../syllabusImport/docxReader';
import {
  parseSyllabusText,
  type ParsedSyllabusDraft,
} from '../syllabusImport/parseSyllabus';
import {
  isBinaryOrGarbledText,
  isPdfMagicHeader,
  MAX_PDF_BYTES,
  parsePdfBytes,
} from '../syllabusImport/pdfReader';

const MAX_FILE_BYTES = MAX_PDF_BYTES; // 8 MB safe offline limit

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 32));
}

function base64ToUint8Array(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const padLen = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = Math.floor((clean.length * 3) / 4) - padLen;
  const out = new Uint8Array(outLen);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = chars.indexOf(clean[i]);
    const b = chars.indexOf(clean[i + 1]);
    const c = chars.indexOf(clean[i + 2]);
    const d = chars.indexOf(clean[i + 3]);
    const n = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
    if (p < outLen) out[p++] = (n >> 16) & 0xff;
    if (p < outLen) out[p++] = (n >> 8) & 0xff;
    if (p < outLen) out[p++] = n & 0xff;
  }
  return out;
}

function hasTopics(draft: ParsedSyllabusDraft): boolean {
  return draft.subjects.some((s) => s.topics.length > 0 || s.suggestedClassMode);
}

export async function pickAndParseSyllabusFile(): Promise<
  | { ok: true; draft: ParsedSyllabusDraft; filename: string }
  | { ok: false; cancelled?: boolean; error: string }
> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'text/plain',
        'text/markdown',
        'text/csv',
        'application/rtf',
        'text/rtf',
        'application/json',
        '*/*',
      ],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets[0]) {
      return { ok: false, cancelled: true, error: 'Cancelled' };
    }
    const asset = res.assets[0];
    const filename = asset.name || 'syllabus.txt';
    const baseName =
      filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'My Syllabus';
    const ext = (filename.split('.').pop() ?? '').toLowerCase();

    // Check file size BEFORE reading into memory
    let knownSize = typeof asset.size === 'number' ? asset.size : 0;
    if (knownSize <= 0) {
      try {
        const info = await FileSystem.getInfoAsync(asset.uri);
        if (info.exists && typeof info.size === 'number') knownSize = info.size;
      } catch {
        // non-fatal, proceed carefully
      }
    }
    if (knownSize > MAX_FILE_BYTES) {
      return {
        ok: false,
        error: 'File is larger than 8 MB. Trim it to the syllabus pages or copy-paste the text.',
      };
    }

    // Let React paint the loading spinner cleanly before synchronous decode/parse work
    await yieldToUi();

    if (ext === 'pdf' || ext === 'docx' || ext === 'doc') {
      const b64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await yieldToUi();
      const bytes = base64ToUint8Array(b64);
      if (bytes.byteLength > MAX_FILE_BYTES) {
        return {
          ok: false,
          error: 'File is larger than 8 MB. Trim it to the syllabus pages or copy-paste the text.',
        };
      }
      if (ext === 'pdf' || isPdfMagicHeader(bytes)) {
        const parsed = parsePdfBytes(bytes, baseName);
        if (!parsed.ok) return { ok: false, error: parsed.error };
        return { ok: true, draft: parsed.draft, filename };
      }
      const parsed = parseDocxBytes(bytes, baseName);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      if (!hasTopics(parsed.draft)) {
        return {
          ok: false,
          error: 'No readable topics found in this file. Try pasting the syllabus text directly.',
        };
      }
      return { ok: true, draft: parsed.draft, filename };
    }

    const raw = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    if (raw.startsWith('%PDF-')) {
      const b64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await yieldToUi();
      const parsed = parsePdfBytes(base64ToUint8Array(b64), baseName);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      return { ok: true, draft: parsed.draft, filename };
    }
    if (isBinaryOrGarbledText(raw)) {
      return {
        ok: false,
        error: 'This file format is not plain text. Pick a .pdf, .docx, or .txt file, or paste the text below.',
      };
    }

    await yieldToUi();

    let draft: ParsedSyllabusDraft;
    if (ext === 'csv') {
      draft = parseCsvSyllabus(raw, baseName);
    } else if (ext === 'rtf') {
      draft = parseSyllabusText(stripRtf(raw), baseName);
    } else if (ext === 'json') {
      try {
        const obj = JSON.parse(raw) as Partial<ParsedSyllabusDraft>;
        if (Array.isArray(obj.subjects)) {
          draft = {
            workspaceName: obj.workspaceName || baseName,
            subjects: obj.subjects.map((s) => ({
              name: String(s.name || 'General'),
              suggestedClassMode: Boolean(s.suggestedClassMode),
              suggestedClassCount: Number(s.suggestedClassCount || 0),
              topics: Array.isArray(s.topics)
                ? s.topics.map((t) => ({
                    title: String(t.title || ''),
                    subtopics: Array.isArray(t.subtopics) ? t.subtopics.map(String) : [],
                    estHours: Number(t.estHours || 1.5),
                  }))
                : [],
            })),
            warnings: [],
          };
        } else {
          draft = parseSyllabusText(raw, baseName);
        }
      } catch {
        draft = parseSyllabusText(raw, baseName);
      }
    } else {
      draft = parseSyllabusText(raw, baseName);
    }

    if (!hasTopics(draft)) {
      return {
        ok: false,
        error: 'No readable topics found in this file. Try pasting the syllabus text directly.',
      };
    }
    return { ok: true, draft, filename };
  } catch {
    return {
      ok: false,
      error: 'Could not read that file. Try saving as .pdf / .docx / .txt or paste the text directly.',
    };
  }
}
