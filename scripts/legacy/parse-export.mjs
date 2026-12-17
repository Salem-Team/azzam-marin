#!/usr/bin/env node
/**
 * Converts the Quick Systems export (scripts/legacy/export-qs.bat output) into
 * one JSON file per table, using the column metadata, and checks every table's
 * row count against the server's own count. Exit 1 on any mismatch.
 *
 *   node scripts/legacy/parse-export.mjs data/legacy/export-2026-12-15
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("usage: parse-export.mjs <export-dir>");
const outDir = path.join(dir, "json");
mkdirSync(outDir, { recursive: true });

const utf16 = (f) => readFileSync(path.join(dir, f)).toString("utf16le").replace(/^﻿/, "");
const tsvRows = (f) =>
  utf16(f)
    .split(/\r?\n/)
    .map((l) => l.split("\t").map((c) => c.trim()))
    .filter((r) => r.length > 1 && !/^-+$/.test(r[0]) && r[0] !== "");

// TABLE_SCHEMA TABLE_NAME ORDINAL COLUMN_NAME DATA_TYPE MAXLEN NULLABLE
const columns = {};
for (const [schema, table, , name, type] of tsvRows("_columns.tsv").slice(1)) {
  (columns[`${schema}.${table}`] ??= []).push({ name, type });
}
const expected = Object.fromEntries(tsvRows("_rowcounts.tsv").map(([t, n]) => [t, Number(n)]));

const NUMERIC = /int|decimal|numeric|money|float|real|bit/;
let failed = false;
const summary = [];
for (const file of readdirSync(dir).filter((f) => f.endsWith(".dat"))) {
  const table = file.slice(0, -4);
  const cols = columns[table];
  if (!cols) throw new Error(`no columns for ${table}`);
  const raw = utf16(file);
  const records = raw.length <= 1 ? [] : raw.split(/\|#\|\r?\n/).filter((r) => r.length > 0);
  const rows = records.map((rec, i) => {
    const cells = rec.split("|~|");
    if (cells.length !== cols.length) {
      throw new Error(`${table} row ${i}: ${cells.length} cells, expected ${cols.length}`);
    }
    const o = {};
    cols.forEach((c, j) => {
      const v = cells[j];
      o[c.name] = v === "" ? null : NUMERIC.test(c.type) ? Number(v) : v;
    });
    return o;
  });
  const ok = rows.length === expected[table];
  if (!ok) failed = true;
  summary.push(`${ok ? "ok  " : "FAIL"} ${table} ${rows.length}/${expected[table]}`);
  writeFileSync(path.join(outDir, `${table}.json`), JSON.stringify({ columns: cols, rows }));
}
console.log(summary.sort().join("\n"));
if (failed) process.exit(1);
