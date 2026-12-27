import { zlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  isBinaryOrGarbledText,
  isReadableSyllabusText,
  MAX_PDF_BYTES,
  parsePdfBytes,
} from '../core/syllabusImport/pdfReader';

function strToBytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

describe('pdfReader offline safe parser', () => {
  it('extracts syllabus text from uncompressed Tj and TJ PDF operators', () => {
    const content = `BT
(Unit I - Pharmacology) Tj T*
(- Antibiotics: Penicillins, Cephalosporins, Macrolides) Tj T*
[(Autonomic ) -150 (Nervous ) -150 (System Drugs)] TJ T*
ET`;
    const pdf = strToBytes(`%PDF-1.4\n1 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n%%EOF`);
    const res = parsePdfBytes(pdf, 'Pharm');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.draft.subjects.length).toBeGreaterThanOrEqual(1);
      const allText = JSON.stringify(res.draft);
      expect(allText).toContain('Pharmacology');
      expect(allText).toContain('Antibiotics');
    }
  });

  it('decompresses FlateDecode zlib streams offline', () => {
    const content = `BT\n(Unit II - Pathology) Tj T*\n(- Cell Injury: Necrosis, Apoptosis, Inflammation) Tj T*\n(- Neoplasia: Benign vs Malignant Tumors) Tj T*\nET`;
    const compressed = zlibSync(strToBytes(content));
    const pdf = concatBytes(
      strToBytes(`%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`),
      compressed,
      strToBytes('\nendstream\nendobj\n%%EOF'),
    );
    const res = parsePdfBytes(pdf, 'Pathology');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(JSON.stringify(res.draft)).toContain('Pathology');
      expect(JSON.stringify(res.draft)).toContain('Cell Injury');
    }
  });

  it('rejects password-protected /Encrypt PDFs with a friendly message', () => {
    const pdf = strToBytes('%PDF-1.4\n1 0 obj\n<< /Encrypt 2 0 R >>\nendobj\n%%EOF');
    const res = parsePdfBytes(pdf, 'Locked');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.toLowerCase()).toContain('password');
  });

  it('rejects scanned/empty PDFs and garbled binary text cleanly', () => {
    const pdf = strToBytes('%PDF-1.4\n1 0 obj\n<< /Subtype /Image >>\nstream\n\x00\x01\x02\x03\nendstream\nendobj\n%%EOF');
    const res = parsePdfBytes(pdf, 'Scan');
    expect(res.ok).toBe(false);
    expect(isBinaryOrGarbledText('abc\x00\x01\x02\x03\x04\x05\x06')).toBe(true);
    expect(isReadableSyllabusText('endobj startxref FlateDecode')).toBe(false);
  });

  it('rejects oversized PDFs before parsing', () => {
    const huge = new Uint8Array(MAX_PDF_BYTES + 1);
    huge[0] = 0x25;
    huge[1] = 0x50;
    huge[2] = 0x44;
    huge[3] = 0x46;
    huge[4] = 0x2d;
    const res = parsePdfBytes(huge, 'Huge');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('8 MB');
  });
});
