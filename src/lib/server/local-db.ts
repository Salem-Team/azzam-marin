import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Offline on-premise persistence (CR-LOCAL-DB-01).
 *
 * One SQLite file on the machine that runs the app holds every ERP storage
 * key the browser stores would otherwise keep in localStorage. Enabled only
 * with AZZAM_LOCAL_DB=1 — the hosted demo never exposes a database.
 */

export function isLocalDbEnabled(): boolean {
  return process.env.AZZAM_LOCAL_DB === "1";
}

export function localDbPath(): string {
  return process.env.AZZAM_DB_PATH || path.join(process.cwd(), "data", "azzam.db");
}

let db: DatabaseSync | null = null;

function open(): DatabaseSync {
  if (db) return db;
  const file = localDbPath();
  mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS kv (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  return db;
}

export function readAll(): Record<string, string> {
  const rows = open().prepare("SELECT key, value FROM kv").all() as { key: string; value: string }[];
  const out: Record<string, string> = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export type KvOp = { k: string; v: string | null };

/** Applies a batch of writes atomically (all land or none). */
export function applyOps(ops: KvOp[]): void {
  const conn = open();
  const put = conn.prepare(
    "INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
  );
  const del = conn.prepare("DELETE FROM kv WHERE key = ?");
  const now = new Date().toISOString();
  conn.exec("BEGIN IMMEDIATE");
  try {
    for (const op of ops) {
      if (op.v == null) del.run(op.k);
      else put.run(op.k, op.v, now);
    }
    conn.exec("COMMIT");
  } catch (error) {
    conn.exec("ROLLBACK");
    throw error;
  }
}

export function isValidOps(body: unknown): body is { ops: KvOp[] } {
  const ops = (body as { ops?: unknown })?.ops;
  return (
    Array.isArray(ops) &&
    ops.every(
      (o) =>
        typeof (o as KvOp)?.k === "string" &&
        ((o as KvOp).v === null || typeof (o as KvOp).v === "string"),
    )
  );
}
