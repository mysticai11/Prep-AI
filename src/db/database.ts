import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (dbInstance) return dbInstance;
  const db = SQLite.openDatabaseSync('kuon.db');
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  runMigrations(db);
  dbInstance = db;
  return db;
}
