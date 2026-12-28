import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from './config.ts';
import { seed } from './seed.ts';

export type Row = Record<string, any>;

let db: DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  login TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  role TEXT NOT NULL,
  branch TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
-- rc is unique by application logic (AC-CLI-13), not by constraint.
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  rc TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  street TEXT NOT NULL,
  city TEXT NOT NULL,
  psc TEXT NOT NULL,
  branch TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_by INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,
  client_id INTEGER NOT NULL,
  product TEXT NOT NULL,
  params TEXT NOT NULL,
  status TEXT NOT NULL,
  branch TEXT NOT NULL,
  created_by INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  signature_id TEXT,
  signature_strokes TEXT,
  reject_reason TEXT
);
CREATE TABLE IF NOT EXISTS order_history (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  status TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  at TEXT NOT NULL,
  note TEXT
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY,
  client_id INTEGER NOT NULL,
  author_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
`;

const TABLES = ['users', 'sessions', 'clients', 'orders', 'order_history', 'documents', 'notes', 'counters'];

export function openDb() {
  mkdirSync(dirname(config.dbPath), { recursive: true });
  db = new DatabaseSync(config.dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  // Migration for DBs created before signatures were stored with the order.
  const cols = all('PRAGMA table_info(orders)').map((c) => c.name);
  if (!cols.includes('signature_strokes')) db.exec('ALTER TABLE orders ADD COLUMN signature_strokes TEXT');
  const users = get('SELECT COUNT(*) AS n FROM users');
  if (!users || users.n === 0) resetDb();
}

export function resetDb() {
  db.exec('BEGIN');
  try {
    for (const t of TABLES) db.exec(`DELETE FROM ${t}`);
    seed();
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export function all(sql: string, ...params: any[]): Row[] {
  return db.prepare(sql).all(...params) as Row[];
}

export function get(sql: string, ...params: any[]): Row | undefined {
  return db.prepare(sql).get(...params) as Row | undefined;
}

export function run(sql: string, ...params: any[]): number {
  const res = db.prepare(sql).run(...params);
  return Number(res.lastInsertRowid);
}

export function nextCounter(name: string): number {
  const row = get('SELECT value FROM counters WHERE name = ?', name);
  const value = (row?.value ?? 0) + 1;
  run('INSERT INTO counters (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value', name, value);
  return value;
}

export const nowIso = () => new Date().toISOString();
