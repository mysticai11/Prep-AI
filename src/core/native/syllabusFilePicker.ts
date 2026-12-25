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

export async function pickAndParseSyllabusFile(): Promise<
  | { ok: true; draft: ParsedSyllabusDraft; filename: string }
  | { ok: false; cancelled?: boolean; error: string }
> {
  try {
    const res = await DocumentPicker.getDocumentAsync({
      type: [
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
    const baseName = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'My Syllabus';
    const ext = (filename.split('.').pop() ?? '').toLowerCase();

    if (ext === 'docx' || ext === 'doc') {
      const b64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const bytes = base64ToUint8Array(b64);
      const parsed = parseDocxBytes(bytes, baseName);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      return { ok: true, draft: parsed.draft, filename };
    }

    const raw = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    if (ext === 'csv') {
      return { ok: true, draft: parseCsvSyllabus(raw, baseName), filename };
    }
    if (ext === 'rtf') {
      return { ok: true, draft: parseSyllabusText(stripRtf(raw), baseName), filename };
    }
    if (ext === 'json') {
      try {
        const obj = JSON.parse(raw) as Partial<ParsedSyllabusDraft>;
        if (Array.isArray(obj.subjects)) {
          return {
            ok: true,
            draft: {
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
            },
            filename,
          };
        }
      } catch {
        // fall through to plain text parser
      }
    }
    return { ok: true, draft: parseSyllabusText(raw, baseName), filename };
  } catch {
    return {
      ok: false,
      error: 'Could not read that file. Try saving as .docx/.txt or paste the text directly.',
    };
  }
}
