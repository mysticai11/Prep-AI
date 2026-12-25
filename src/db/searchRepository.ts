import { getDatabase } from './database';

export type SearchDocKind = 'TOPIC' | 'ATLAS' | 'BLACKBOOK' | 'PYQ';

export interface SearchHit {
  docId: string;
  kind: SearchDocKind;
  subject: string;
  title: string;
  snippet: string;
}

export interface SearchDocInput {
  doc_id: string;
  kind: SearchDocKind;
  subject: string;
  title: string;
  snippet: string;
  body: string;
}

let ftsAvailableCache: boolean | null = null;

function isFtsAvailable(): boolean {
  if (ftsAvailableCache !== null) return ftsAvailableCache;
  try {
    const db = getDatabase();
    const row = db.getFirstSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='search_index_fts';",
    );
    ftsAvailableCache = Boolean(row?.name);
    return ftsAvailableCache;
  } catch {
    ftsAvailableCache = false;
    return false;
  }
}

export function rebuildOfflineSearchIndex(docs: SearchDocInput[]): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM search_documents;');
    for (const d of docs) {
      db.runSync(
        `INSERT OR REPLACE INTO search_documents (doc_id, kind, subject, title, snippet, body)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [d.doc_id, d.kind, d.subject, d.title, d.snippet, d.body],
      );
    }
    if (isFtsAvailable()) {
      try {
        db.runSync('DELETE FROM search_index_fts;');
        for (const d of docs) {
          db.runSync(
            `INSERT INTO search_index_fts (doc_id, kind, subject, title, body)
             VALUES (?, ?, ?, ?, ?);`,
            [d.doc_id, d.kind, d.subject, d.title, d.body],
          );
        }
      } catch {
        ftsAvailableCache = false;
      }
    }
  });
}

function sanitizeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2)
    .slice(0, 6);
  return tokens.map((tok) => `${tok}*`).join(' AND ');
}

export function searchOfflineVault(
  query: string,
  kindFilter: 'ALL' | SearchDocKind = 'ALL',
  limit = 40,
): SearchHit[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const db = getDatabase();

  if (isFtsAvailable()) {
    const ftsExpr = sanitizeFtsQuery(trimmed);
    if (ftsExpr) {
      try {
        const sql =
          kindFilter === 'ALL'
            ? `SELECT d.doc_id, d.kind, d.subject, d.title, d.snippet
               FROM search_index_fts f
               JOIN search_documents d ON d.doc_id = f.doc_id
               WHERE search_index_fts MATCH ?
               ORDER BY bm25(search_index_fts, 1.0, 1.0, 1.0, 5.0, 1.0)
               LIMIT ?;`
            : `SELECT d.doc_id, d.kind, d.subject, d.title, d.snippet
               FROM search_index_fts f
               JOIN search_documents d ON d.doc_id = f.doc_id
               WHERE search_index_fts MATCH ? AND d.kind = ?
               ORDER BY bm25(search_index_fts, 1.0, 1.0, 1.0, 5.0, 1.0)
               LIMIT ?;`;
        const rows =
          kindFilter === 'ALL'
            ? db.getAllSync<{
                doc_id: string;
                kind: SearchDocKind;
                subject: string;
                title: string;
                snippet: string;
              }>(sql, [ftsExpr, limit])
            : db.getAllSync<{
                doc_id: string;
                kind: SearchDocKind;
                subject: string;
                title: string;
                snippet: string;
              }>(sql, [ftsExpr, kindFilter, limit]);
        return rows.map((r) => ({
          docId: r.doc_id,
          kind: r.kind,
          subject: r.subject,
          title: r.title,
          snippet: r.snippet,
        }));
      } catch {
        // Fall through cleanly to deterministic LIKE fallback
      }
    }
  }

  const pattern = `%${trimmed.toLowerCase()}%`;
  const sql =
    kindFilter === 'ALL'
      ? `SELECT doc_id, kind, subject, title, snippet FROM search_documents
         WHERE lower(title) LIKE ? OR lower(body) LIKE ?
         ORDER BY CASE WHEN lower(title) LIKE ? THEN 0 ELSE 1 END, title ASC
         LIMIT ?;`
      : `SELECT doc_id, kind, subject, title, snippet FROM search_documents
         WHERE kind = ? AND (lower(title) LIKE ? OR lower(body) LIKE ?)
         ORDER BY CASE WHEN lower(title) LIKE ? THEN 0 ELSE 1 END, title ASC
         LIMIT ?;`;
  const rows =
    kindFilter === 'ALL'
      ? db.getAllSync<{
          doc_id: string;
          kind: SearchDocKind;
          subject: string;
          title: string;
          snippet: string;
        }>(sql, [pattern, pattern, pattern, limit])
      : db.getAllSync<{
          doc_id: string;
          kind: SearchDocKind;
          subject: string;
          title: string;
          snippet: string;
        }>(sql, [kindFilter, pattern, pattern, pattern, limit]);

  return rows.map((r) => ({
    docId: r.doc_id,
    kind: r.kind,
    subject: r.subject,
    title: r.title,
    snippet: r.snippet,
  }));
}
