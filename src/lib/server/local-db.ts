import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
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
    CREATE TABLE IF NOT EXISTS blob (
      bucket TEXT NOT NULL,
      id TEXT NOT NULL,
      type TEXT NOT NULL,
      data BLOB NOT NULL,
      PRIMARY KEY (bucket, id)
    );
    CREATE TABLE IF NOT EXISTS auth_password (
      user_id TEXT PRIMARY KEY,
      hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  backupIfDue();
  setInterval(backupIfDue, 60 * 60 * 1000).unref();
  return db;
}

/* ───────────── automatic daily backup ───────────── */

const BACKUP_KEEP = 30;

export function backupDir(): string {
  return process.env.AZZAM_BACKUP_DIR || path.join(path.dirname(localDbPath()), "backups");
}

/**
 * Once per calendar day, writes a consistent copy of the database
 * (`VACUUM INTO`, safe while the app is in use) and keeps the newest 30.
 * Returns the file written, or null when today's copy already exists.
 */
export function backupIfDue(now = new Date()): string | null {
  if (!db) return null;
  try {
    const dir = backupDir();
    mkdirSync(dir, { recursive: true });
    const day = now.toISOString().slice(0, 10);
    const file = path.join(dir, `azzam-${day}.db`);
    if (existsSync(file)) {
      mirrorBackup(file);
      return null;
    }
    db.prepare("VACUUM INTO ?").run(file);
    pruneBackups(dir);
    mirrorBackup(file);
    return file;
  } catch (error) {
    console.error("[azzam] database backup failed:", error);
    return null;
  }
}

const BACKUP_NAME = /^azzam-\d{4}-\d{2}-\d{2}\.db$/;

function pruneBackups(dir: string): void {
  const old = readdirSync(dir).filter((f) => BACKUP_NAME.test(f)).sort().slice(0, -BACKUP_KEEP);
  for (const f of old) rmSync(path.join(dir, f));
}

/**
 * Second copy of each daily backup outside the data folder (TA-BK-02).
 * Folders come from `data/backup-mirror.txt` (one per line: another drive, a USB disk
 * or a cloud-synced folder); without it, on Windows, C:\AzzamMarine-backups when the
 * database is on another drive.
 */
export function backupMirrorDirs(): string[] {
  const file = path.join(path.dirname(localDbPath()), "backup-mirror.txt");
  if (existsSync(file)) {
    return readFileSync(file, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));
  }
  const db = path.resolve(localDbPath());
  if (process.platform === "win32" && !/^c:/i.test(db)) return ["C:\\AzzamMarine-backups"];
  return [];
}

let lastMirrorError: string | null = null;

function mirrorBackup(file: string): void {
  lastMirrorError = null;
  for (const dir of backupMirrorDirs()) {
    try {
      mkdirSync(dir, { recursive: true });
      const target = path.join(dir, path.basename(file));
      if (!existsSync(target)) copyFileSync(file, target);
      pruneBackups(dir);
    } catch (error) {
      lastMirrorError = `${dir}: ${String(error)}`;
      console.error("[azzam] backup copy failed:", lastMirrorError);
    }
  }
}

export interface BackupFolderStatus {
  dir: string;
  ok: boolean;
  files: { name: string; bytes: number }[];
}

/** What the Settings → Backup page shows on the offline install. */
export function backupStatus(): { folders: BackupFolderStatus[]; mirrorError: string | null } {
  open();
  backupIfDue(); // also fills a newly added second-copy folder
  const folders = [backupDir(), ...backupMirrorDirs()].map((dir) => {
    try {
      const files = readdirSync(dir)
        .filter((f) => BACKUP_NAME.test(f))
        .sort()
        .reverse()
        .map((name) => ({ name, bytes: statSync(path.join(dir, name)).size }));
      return { dir, ok: true, files };
    } catch {
      return { dir, ok: false, files: [] };
    }
  });
  return { folders, mirrorError: lastMirrorError };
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

/* ───────────── binary files (item images, documents) ───────────── */

export function getBlob(bucket: string, id: string): { type: string; data: Uint8Array } | null {
  const row = open().prepare("SELECT type, data FROM blob WHERE bucket = ? AND id = ?").get(bucket, id) as
    | { type: string; data: Uint8Array }
    | undefined;
  return row ?? null;
}

export function putBlob(bucket: string, id: string, type: string, data: Uint8Array): void {
  open()
    .prepare(
      "INSERT INTO blob (bucket, id, type, data) VALUES (?, ?, ?, ?) ON CONFLICT(bucket, id) DO UPDATE SET type = excluded.type, data = excluded.data",
    )
    .run(bucket, id, type, data);
}

export function deleteBlob(bucket: string, id: string): void {
  open().prepare("DELETE FROM blob WHERE bucket = ? AND id = ?").run(bucket, id);
}

/* ───────────── sign-in passwords (offline install) ───────────── */

/** One stored value, or null. */
export function readKey(key: string): string | null {
  const row = open().prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function getPasswordHash(userId: string): string | null {
  const row = open().prepare("SELECT hash FROM auth_password WHERE user_id = ?").get(userId) as
    | { hash: string }
    | undefined;
  return row?.hash ?? null;
}

export function setPasswordHash(userId: string, hash: string): void {
  open()
    .prepare(
      "INSERT INTO auth_password (user_id, hash, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET hash = excluded.hash, updated_at = excluded.updated_at",
    )
    .run(userId, hash, new Date().toISOString());
}

export function countPasswords(): number {
  return (open().prepare("SELECT COUNT(*) AS n FROM auth_password").get() as { n: number }).n;
}

/** Used by the on-site reset tool: every user must sign in through first-run setup again. */
export function clearPasswords(): void {
  open().exec("DELETE FROM auth_password");
}
