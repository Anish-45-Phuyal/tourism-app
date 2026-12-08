import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

if (existsSync('.env')) process.loadEnvFile();
const filename = resolve(process.env.ROAMLY_DB || 'data/roamly.sqlite');
mkdirSync(dirname(filename), { recursive: true });
export const db = new DatabaseSync(filename);
db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
export const get = (sql, ...args) => db.prepare(sql).get(...args);
export const all = (sql, ...args) => db.prepare(sql).all(...args);
export const run = (sql, ...args) => db.prepare(sql).run(...args);
export function transaction(action) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = action();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
for (const name of readdirSync(new URL('./migrations/', import.meta.url)).sort()) {
  const file = new URL('./migrations/' + name, import.meta.url);
  const migrate = name.endsWith('.js') ? (await import(file)).migrate : () => db.exec(readFileSync(file, 'utf8'));
  transaction(() => {
    if (get('SELECT name FROM migrations WHERE name=?', name)) return;
    migrate({ db, run });
    run('INSERT INTO migrations VALUES (?)', name);
  });
}
export const setting = key => get('SELECT value FROM settings WHERE key=?', key)?.value;
