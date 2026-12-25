import type { SQLiteDatabase } from 'expo-sqlite';
import { Manifest, Pack, packsToFetch } from '../core/feed';

// Set to your own repo.
const BASE = 'https://raw.githubusercontent.com/YOUR_GITHUB_USERNAME/kuon-feed/main/';

/** Add to migrations.ts as v5. */
export const FEED_SCHEMA = `
CREATE TABLE IF NOT EXISTS feed_packs (id TEXT PRIMARY KEY, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS feed_items (
  id TEXT PRIMARY KEY, date TEXT NOT NULL, topic TEXT, headline TEXT, summary TEXT,
  question TEXT, options_json TEXT, answer_index INTEGER, explanation TEXT, source_url TEXT,
  answered_at TEXT, was_correct INTEGER, retracted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS feed_items_date ON feed_items(date);
`;

async function getJson(path: string): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(`${BASE}${path}`, { signal: ctl.signal });
    if (!r.ok) throw new Error(`feed ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

/** Call on app open / foreground. Offline or bad data never breaks the app. */
export async function syncFeed(db: SQLiteDatabase): Promise<Manifest | null> {
  try {
    const m = Manifest.parse(await getJson('manifest.json'));
    const rows = await db.getAllAsync<{ id: string; hash: string }>('SELECT id, hash FROM feed_packs');
    for (const ref of packsToFetch(m, new Map(rows.map((r) => [r.id, r.hash])))) {
      const pack = Pack.parse(await getJson(ref.path));
      await db.withTransactionAsync(async () => {
        for (const i of pack.items) {
          // Upsert keeps the user's answer history.
          await db.runAsync(
            `INSERT INTO feed_items (id,date,topic,headline,summary,question,options_json,answer_index,explanation,source_url)
             VALUES (?,?,?,?,?,?,?,?,?,?)
             ON CONFLICT(id) DO UPDATE SET topic=excluded.topic, headline=excluded.headline, summary=excluded.summary,
               question=excluded.question, options_json=excluded.options_json, answer_index=excluded.answer_index,
               explanation=excluded.explanation`,
            [i.id, pack.date, i.topic, i.headline, i.summary, i.question, JSON.stringify(i.options), i.answerIndex, i.explanation, i.sourceUrl],
          );
        }
        await db.runAsync('INSERT OR REPLACE INTO feed_packs (id,hash) VALUES (?,?)', [ref.id, ref.hash]);
      });
    }
    for (const id of m.retracted) await db.runAsync('UPDATE feed_items SET retracted=1 WHERE id=?', [id]);
    return m;
  } catch {
    return null;
  }
}

// Daily / weekly / monthly sets are local queries, so they work offline.
export const todaySet = (db: SQLiteDatabase) =>
  db.getAllAsync(`SELECT * FROM feed_items WHERE retracted=0 AND answered_at IS NULL ORDER BY date DESC LIMIT 10`);
export const weeklySet = (db: SQLiteDatabase) =>
  db.getAllAsync(`SELECT * FROM feed_items WHERE retracted=0 AND date >= date('now','-7 day') ORDER BY random() LIMIT 30`);
export const monthlyMistakes = (db: SQLiteDatabase) =>
  db.getAllAsync(`SELECT * FROM feed_items WHERE retracted=0 AND was_correct=0 AND date >= date('now','-31 day') ORDER BY date`);
