/**
 * Builds the read-only Quick Systems history archive (CR-LEGACY-ARCHIVE-01)
 * from a parsed export: invoices with their lines, returns, stock adjustments,
 * quotes, customer/supplier ledgers, cash-box movements and expenses.
 *
 *   npx tsx scripts/legacy/build-archive.ts data/legacy/export-final-2026-12-15/json data/legacy-archive.db
 *
 * Ships next to the live database as `legacy-archive.db`; it never touches azzam.db.
 */
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { buildLegacyArchive, type LegacyTables } from "@/lib/server/legacy-archive";

const [jsonDir, outFile] = process.argv.slice(2);
if (!jsonDir || !outFile) throw new Error("usage: build-archive.ts <json-dir> <out.db>");
if (existsSync(outFile)) throw new Error(`${outFile} already exists — remove it first`);

const tables: LegacyTables = {};
for (const f of readdirSync(jsonDir)) {
  const m = /^dbo\.(.+)\.json$/.exec(f);
  if (m) tables[m[1]] = (JSON.parse(readFileSync(path.join(jsonDir, f), "utf8")) as { rows: Record<string, unknown>[] }).rows;
}

const sourceDate = /(\d{4}-\d{2}-\d{2})/.exec(jsonDir)?.[1] ?? new Date().toISOString().slice(0, 10);
const db = new DatabaseSync(outFile);
let counts: Record<string, number>;
try {
  counts = buildLegacyArchive(db, tables, sourceDate);
} catch (error) {
  db.close();
  rmSync(outFile, { force: true });
  throw error;
}
db.exec("VACUUM");
db.close();
console.log(JSON.stringify({ outFile, sourceDate, counts }, null, 2));
