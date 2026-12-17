import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  isLegacyDocKind,
  type LegacyCashRow,
  type LegacyDoc,
  type LegacyDocKind,
  type LegacyDocLine,
  type LegacyExpenseRow,
  type LegacyLedgerRow,
  type LegacyMoveRow,
  type LegacyNetWorthRow,
  type LegacyPage,
  type LegacyParty,
  type LegacyPartyKind,
  type LegacySummary,
  type LegacyTransferRow,
} from "@/lib/legacy-archive";
import { isLocalDbEnabled, localDbPath } from "@/lib/server/local-db";

/**
 * Quick Systems history archive (CR-LEGACY-ARCHIVE-01).
 *
 * A separate SQLite file (`legacy-archive.db`, next to the live database) built
 * once from the legacy export and opened read-only. It is never written by the
 * app and never feeds stock, balances or reports.
 */

/* ───────────────────────────── build ───────────────────────────── */

type Row = Record<string, unknown>;
export type LegacyTables = Record<string, readonly Row[]>;

const SCHEMA = `
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE docs (
    kind TEXT NOT NULL, number INTEGER NOT NULL, date TEXT, time TEXT, subtype TEXT,
    party_kind TEXT, party_id TEXT, party_name TEXT, warehouse TEXT, cashbox TEXT,
    seller TEXT, user TEXT, payment TEXT, total REAL NOT NULL, lines INTEGER NOT NULL, cost REAL,
    PRIMARY KEY (kind, number)
  );
  CREATE TABLE lines (
    kind TEXT NOT NULL, number INTEGER NOT NULL, seq INTEGER NOT NULL,
    item_code TEXT, item_name TEXT, brand TEXT, unit TEXT,
    qty REAL NOT NULL, price REAL NOT NULL, discount REAL NOT NULL, total REAL NOT NULL
  );
  CREATE TABLE ledger (
    party_kind TEXT NOT NULL, party_id TEXT NOT NULL, party_name TEXT, id INTEGER NOT NULL,
    date TEXT, type TEXT, ref TEXT, charge REAL NOT NULL, payment REAL NOT NULL,
    method TEXT, cashbox TEXT, note TEXT, user TEXT
  );
  CREATE TABLE cash (
    id INTEGER PRIMARY KEY, cashbox TEXT, date TEXT, time TEXT, type TEXT, ref TEXT,
    party TEXT, amount_in REAL NOT NULL, amount_out REAL NOT NULL, user TEXT
  );
  CREATE TABLE expenses (
    id INTEGER PRIMARY KEY, category TEXT, description TEXT, date TEXT, cashbox TEXT, amount REAL NOT NULL
  );
  CREATE TABLE moves (
    id INTEGER PRIMARY KEY, date TEXT, type TEXT, ref TEXT, item_code TEXT, item_name TEXT,
    warehouse TEXT, party TEXT, qty REAL NOT NULL, price REAL NOT NULL
  );
  CREATE TABLE transfers (
    id INTEGER PRIMARY KEY, kind TEXT NOT NULL, date TEXT, time TEXT, source TEXT, target TEXT,
    amount REAL NOT NULL, note TEXT
  );
  CREATE TABLE networth (
    id INTEGER PRIMARY KEY, date TEXT, stock REAL NOT NULL, cash REAL NOT NULL,
    receivables REAL NOT NULL, payables REAL NOT NULL, total REAL NOT NULL
  );
  CREATE INDEX moves_item ON moves (item_code, date, id);
  CREATE INDEX moves_date ON moves (date);
  CREATE INDEX transfers_date ON transfers (date);
  CREATE INDEX networth_date ON networth (date);
  CREATE INDEX docs_date ON docs (date);
  CREATE INDEX docs_party ON docs (party_kind, party_id);
  CREATE INDEX lines_doc ON lines (kind, number);
  CREATE INDEX ledger_party ON ledger (party_kind, party_id, date, id);
  CREATE INDEX cash_date ON cash (date);
  CREATE INDEX expenses_date ON expenses (date);
`;

/** Legacy text with the export's NUL placeholders and padding removed; null when empty. */
export function legacyText(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).replace(/\u0000/g, "").trim();
  return s === "" ? null : s;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : 0;
}

/** `2026-12-15 00:00:00.000` → `2026-12-15`. */
export function legacyDate(value: unknown): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(legacyText(value) ?? "");
  return m ? m[1] : null;
}

/** Pulls `h:mm[:ss] AM/PM` out of Quick Systems' time fields (which also hold junk like `Label36`). */
export function legacyTime(value: unknown): string | null {
  const m = /(\d{1,2}:\d{2})(?::\d{2})?\s*([AP]M)/i.exec(legacyText(value) ?? "");
  return m ? `${m[1]} ${m[2].toUpperCase()}` : null;
}

const DOC_SOURCES: readonly {
  kind: LegacyDocKind;
  head: string;
  lines: string;
  party: LegacyPartyKind | null;
}[] = [
  { kind: "sale", head: "sale_1", lines: "sale_2", party: "customer" },
  { kind: "sale_return", head: "saleback_1", lines: "saleback_2", party: "customer" },
  { kind: "purchase", head: "buy_1", lines: "buy_2", party: "supplier" },
  { kind: "purchase_return", head: "buyback_1", lines: "buyback_2", party: "supplier" },
  { kind: "stock_adjustment", head: "Settlement_1", lines: "Settlement_2", party: null },
  { kind: "quote", head: "Quote_1", lines: "Quote_2", party: "customer" },
  { kind: "stock_transfer", head: "Conversion_1", lines: "Conversion_2", party: null },
  { kind: "opening_stock", head: "open_master1", lines: "open_master2", party: null },
];

/** Cost of goods per sales invoice / return, from Quick Systems' `bill` profit table. */
function costByDoc(bill: readonly Row[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of bill) {
    const kind = r.noa === "مبيعات" ? "sale" : r.noa === "مرتجع مبيعات" ? "sale_return" : null;
    if (!kind) continue;
    const key = `${kind}:${num(r.azn)}`;
    // Quick Systems signs return rows negative; keep cost positive like the document total.
    out.set(key, (out.get(key) ?? 0) + (kind === "sale_return" ? -num(r.total_b) : num(r.total_b)));
  }
  return out;
}

/** Writes a fresh archive into an empty database. Returns row counts per table. */
export function buildLegacyArchive(db: DatabaseSync, tables: LegacyTables, sourceDate: string): Record<string, number> {
  const t = (name: string) => tables[name] ?? [];
  db.exec("BEGIN");
  try {
    db.exec(SCHEMA);
    const insDoc = db.prepare(
      "INSERT INTO docs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    const insLine = db.prepare("INSERT INTO lines VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    const costs = costByDoc(t("bill"));
    for (const src of DOC_SOURCES) {
      const byDoc = new Map<number, Row[]>();
      for (const l of t(src.lines)) {
        const n = num(l.azn1);
        const list = byDoc.get(n) ?? [];
        list.push(l);
        byDoc.set(n, list);
      }
      for (const h of t(src.head)) {
        const n = num(h.azn);
        const lines = byDoc.get(n) ?? [];
        const total = lines.reduce((s, l) => s + num(l.total_last), 0);
        const partyId = src.party === "customer" ? legacyText(h.id_cust) : src.party === "supplier" ? legacyText(h.id_importer) : null;
        const partyName = src.party === "customer" ? legacyText(h.name_cust) : src.party === "supplier" ? legacyText(h.name_importer) : null;
        insDoc.run(
          src.kind,
          n,
          legacyDate(h.date_entry),
          legacyTime(h.time_entry),
          src.kind === "stock_adjustment" ? legacyText(h.noa) : src.kind === "stock_transfer" ? legacyText(h.name_storg) : null,
          src.party,
          partyId,
          partyName,
          // A stock transfer goes from name_storg_me to name_storg.
          src.kind === "stock_transfer" ? legacyText(h.name_storg_me) : legacyText(h.name_storg),
          legacyText(h.name_safe),
          legacyText(h.name_seller),
          legacyText(h.name_user),
          legacyText(lines[0]?.money),
          Math.round(total * 100) / 100,
          lines.length,
          costs.has(`${src.kind}:${n}`) ? Math.round(costs.get(`${src.kind}:${n}`)! * 100) / 100 : null,
        );
        lines.forEach((l, i) =>
          insLine.run(
            src.kind,
            n,
            i + 1,
            legacyText(l.id_s),
            legacyText(l.name_s),
            legacyText(l.name_g),
            legacyText(l.unit),
            num(l.kem),
            num(l.sale),
            num(l.discount),
            num(l.total_last),
          ),
        );
      }
    }

    // Stock counts: one document per count number; lines valued at cost.
    const counts = new Map<number, Row[]>();
    for (const r of t("inventory")) {
      if (r.azn == null) continue; // unnumbered rows are the open working sheet, i.e. today's stock
      const list = counts.get(num(r.azn)) ?? [];
      list.push(r);
      counts.set(num(r.azn), list);
    }
    for (const [n, rows] of counts) {
      const value = rows.reduce((s, r) => s + num(r.egm_b), 0);
      const warehouses = [...new Set(rows.map((r) => legacyText(r.name_m)).filter(Boolean))].join(" / ");
      insDoc.run("stock_count", n, legacyDate(rows[0].date), null, null, null, null, null, warehouses || null, null, null, null, null, Math.round(value * 100) / 100, rows.length, null);
      rows.forEach((r, i) =>
        insLine.run("stock_count", n, i + 1, legacyText(r.id_s), legacyText(r.name_s), legacyText(r.name_g), legacyText(r.unit), num(r.kem), num(r.buy), 0, num(r.egm_b)),
      );
    }

    const insLedger = db.prepare("INSERT INTO ledger VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
    for (const [table, kind, idCol, nameCol] of [
      ["bill_cust", "customer", "id_cust", "name_cust"],
      ["bill_importer", "supplier", "id_importer", "name_importer"],
    ] as const) {
      // Quick Systems reuses movement ids, so rows are numbered in export (entry) order instead.
      t(table).forEach((r, i) => {
        const partyId = legacyText(r[idCol]);
        if (!partyId) return;
        insLedger.run(
          kind,
          partyId,
          legacyText(r[nameCol]),
          i + 1,
          legacyDate(r.date),
          legacyText(r.noa),
          legacyText(r.azn),
          num(r.price_in),
          num(r.price_out),
          legacyText(r.name_order),
          legacyText(r.name_safe),
          legacyText(r.under) ?? legacyText(r.num_check),
          legacyText(r.name_user),
        );
      });
    }

    const insCash = db.prepare("INSERT INTO cash VALUES (?,?,?,?,?,?,?,?,?,?)");
    t("safe_last").forEach((r, i) => {
      insCash.run(
        i + 1,
        legacyText(r.name_safe),
        legacyDate(r.date_entry),
        legacyTime(r.time_entry),
        legacyText(r.noa),
        legacyText(r.azn),
        legacyText(r.name_cust),
        num(r.sale_in),
        num(r.sale_out),
        legacyText(r.name_user),
      );
    });

    const insExp = db.prepare("INSERT INTO expenses VALUES (?,?,?,?,?,?)");
    t("cost_items").forEach((r, i) => {
      insExp.run(i + 1, legacyText(r.name_g), legacyText(r.showing), legacyDate(r.date), legacyText(r.safe), num(r.price));
    });

    const insMove = db.prepare("INSERT INTO moves VALUES (?,?,?,?,?,?,?,?,?,?)");
    t("harka").forEach((r, i) => {
      insMove.run(
        i + 1,
        legacyDate(r.date),
        legacyText(r.noa),
        legacyText(r.azn),
        legacyText(r.id_s),
        legacyText(r.name_s),
        legacyText(r.name_m),
        legacyText(r.name_c),
        num(r.kem),
        num(r.price),
      );
    });

    const insTransfer = db.prepare("INSERT INTO transfers VALUES (?,?,?,?,?,?,?,?)");
    let tid = 0;
    for (const r of t("safe_transfer")) {
      insTransfer.run(++tid, "cashbox", legacyDate(r.date_entry), legacyTime(r.time_entry), legacyText(r.safe_1), legacyText(r.safe_2), num(r.total_in_egypt ?? r.price), legacyText(r.mol));
    }
    for (const r of t("partner_transfer")) {
      // Positive = paid into the cash box by the partner, negative = withdrawn by the partner.
      const amount = num(r.total_in_egypt ?? r.price);
      const partner = legacyText(r.name_partner);
      const cashbox = legacyText(r.safe);
      insTransfer.run(++tid, "partner", legacyDate(r.date_entry), legacyTime(r.time_entry), amount >= 0 ? partner : cashbox, amount >= 0 ? cashbox : partner, Math.abs(amount), null);
    }
    for (const r of t("partner_transfer_c")) {
      // Partner capital paid into the cash box.
      const note = ["رأس مال", legacyText(r.mol)].filter(Boolean).join(" — ");
      insTransfer.run(++tid, "partner", legacyDate(r.date_entry), legacyTime(r.time_entry), legacyText(r.name_partner), legacyText(r.safe), num(r.total_in_egypt ?? r.price), note);
    }
    for (const r of t("tawred")) {
      // Cash deposited into a cash box for goods of a warehouse ("توريد").
      insTransfer.run(++tid, "cashbox", legacyDate(r.date_entry), legacyTime(r.time_entry), legacyText(r.name_m), legacyText(r.safe), num(r.total_in_egypt ?? r.price), "توريد");
    }

    const insNet = db.prepare("INSERT INTO networth VALUES (?,?,?,?,?,?,?)");
    t("equity_capital").forEach((r, i) => {
      insNet.run(i + 1, legacyDate(r.date), num(r.sum_master), num(r.sum_safe), num(r.sum_cust), num(r.sum_importer), num(r.total));
    });

    const insMeta = db.prepare("INSERT INTO meta VALUES (?,?)");
    insMeta.run("sourceDate", sourceDate);
    insMeta.run("builtAt", new Date().toISOString());
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  const counts: Record<string, number> = {};
  for (const table of ["docs", "lines", "ledger", "cash", "expenses", "moves", "transfers", "networth"]) {
    counts[table] = Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
  }
  return counts;
}

/* ───────────────────────────── read ───────────────────────────── */

export function legacyArchivePath(): string {
  return process.env.AZZAM_ARCHIVE_PATH || path.join(path.dirname(localDbPath()), "legacy-archive.db");
}

let cached: DatabaseSync | null = null;

/** The archive, opened read-only; null when the local database is off or no archive file was installed. */
export function openLegacyArchive(): DatabaseSync | null {
  if (cached) return cached;
  if (!isLocalDbEnabled()) return null;
  const file = legacyArchivePath();
  if (!existsSync(file)) return null;
  cached = new DatabaseSync(file, { readOnly: true });
  return cached;
}

export interface LegacyQuery {
  q?: string;
  from?: string;
  to?: string;
  kind?: string;
  partyKind?: string;
  offset?: number;
  limit?: number;
}

const MAX_LIMIT = 200;

function paging(query: LegacyQuery): { limit: number; offset: number } {
  const limit = Math.min(Math.max(Math.trunc(query.limit ?? 100), 1), MAX_LIMIT);
  const offset = Math.max(Math.trunc(query.offset ?? 0), 0);
  return { limit, offset };
}

function isoOrNull(value: string | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/** LIKE pattern with the user's text treated literally. */
function like(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

type SqlValue = string | number | null;

function where(clauses: string[]): string {
  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
}

function dateClauses(column: string, query: LegacyQuery, clauses: string[], params: SqlValue[]): void {
  const from = isoOrNull(query.from);
  const to = isoOrNull(query.to);
  if (from) {
    clauses.push(`${column} >= ?`);
    params.push(from);
  }
  if (to) {
    clauses.push(`${column} <= ?`);
    params.push(to);
  }
}

function toDoc(r: Row): LegacyDoc {
  return {
    kind: r.kind as LegacyDocKind,
    number: Number(r.number),
    date: (r.date as string) ?? null,
    time: (r.time as string) ?? null,
    subtype: (r.subtype as string) ?? null,
    partyKind: (r.party_kind as LegacyPartyKind) ?? null,
    partyId: (r.party_id as string) ?? null,
    partyName: (r.party_name as string) ?? null,
    warehouse: (r.warehouse as string) ?? null,
    cashbox: (r.cashbox as string) ?? null,
    seller: (r.seller as string) ?? null,
    user: (r.user as string) ?? null,
    payment: (r.payment as string) ?? null,
    total: Number(r.total),
    lines: Number(r.lines),
    cost: r.cost == null ? null : Number(r.cost),
  };
}

export function legacySummary(db: DatabaseSync): LegacySummary {
  const meta = Object.fromEntries(
    (db.prepare("SELECT key, value FROM meta").all() as { key: string; value: string }[]).map((m) => [m.key, m.value]),
  );
  const counts: Record<string, number> = {};
  for (const r of db.prepare("SELECT kind, COUNT(*) AS n FROM docs GROUP BY kind").all() as { kind: string; n: number }[]) {
    counts[r.kind] = Number(r.n);
  }
  for (const table of ["ledger", "cash", "expenses", "moves", "transfers", "networth"]) {
    counts[table] = Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
  }
  const range = db.prepare("SELECT MIN(date) AS a, MAX(date) AS b FROM docs").get() as { a: string | null; b: string | null };
  return {
    builtAt: meta.builtAt ?? null,
    sourceDate: meta.sourceDate ?? null,
    firstDate: range.a,
    lastDate: range.b,
    counts,
  };
}

export function listLegacyDocs(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyDoc> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  if (query.kind && isLegacyDocKind(query.kind)) {
    clauses.push("d.kind = ?");
    params.push(query.kind);
  }
  dateClauses("d.date", query, clauses, params);
  const q = query.q?.trim();
  if (q) {
    const p = like(q);
    clauses.push(
      `(CAST(d.number AS TEXT) = ? OR d.party_name LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM lines l WHERE l.kind = d.kind AND l.number = d.number AND (l.item_name LIKE ? ESCAPE '\\' OR l.item_code LIKE ? ESCAPE '\\')))`,
    );
    params.push(q, p, p, p);
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(d.total), 0) AS total FROM docs d ${w}`).get(...params) as {
    n: number;
    total: number;
  };
  const rows = db
    .prepare(`SELECT d.* FROM docs d ${w} ORDER BY d.date DESC, d.number DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Row[];
  return { rows: rows.map(toDoc), total: Number(agg.n), sums: { total: Number(agg.total) } };
}

export function getLegacyDoc(db: DatabaseSync, kind: string, number: number): { doc: LegacyDoc; lines: LegacyDocLine[] } | null {
  if (!isLegacyDocKind(kind) || !Number.isFinite(number)) return null;
  const head = db.prepare("SELECT * FROM docs WHERE kind = ? AND number = ?").get(kind, number) as Row | undefined;
  if (!head) return null;
  const lines = (db.prepare("SELECT * FROM lines WHERE kind = ? AND number = ? ORDER BY seq").all(kind, number) as Row[]).map(
    (l): LegacyDocLine => ({
      seq: Number(l.seq),
      itemCode: (l.item_code as string) ?? null,
      itemName: (l.item_name as string) ?? null,
      brand: (l.brand as string) ?? null,
      unit: (l.unit as string) ?? null,
      qty: Number(l.qty),
      price: Number(l.price),
      discount: Number(l.discount),
      total: Number(l.total),
    }),
  );
  return { doc: toDoc(head), lines };
}

export function listLegacyParties(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyParty> {
  const partyKind: LegacyPartyKind = query.partyKind === "supplier" ? "supplier" : "customer";
  const clauses = ["party_kind = ?"];
  const params: SqlValue[] = [partyKind];
  const q = query.q?.trim();
  if (q) {
    clauses.push("(party_name LIKE ? ESCAPE '\\' OR party_id = ?)");
    params.push(like(q), q);
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const grouped = `SELECT party_id, MAX(party_name) AS party_name, COUNT(*) AS entries, SUM(charge) AS charges,
      SUM(payment) AS payments, SUM(charge) - SUM(payment) AS balance, MAX(date) AS last_date
    FROM ledger ${w} GROUP BY party_id`;
  const agg = db
    .prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN balance > 0.005 THEN balance ELSE 0 END), 0) AS open FROM (${grouped})`)
    .get(...params) as { n: number; open: number };
  const rows = db
    .prepare(`${grouped} ORDER BY ABS(balance) > 0.005 DESC, last_date DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      partyKind,
      partyId: String(r.party_id),
      partyName: (r.party_name as string) ?? String(r.party_id),
      entries: Number(r.entries),
      charges: Number(r.charges),
      payments: Number(r.payments),
      balance: Math.round(Number(r.balance) * 100) / 100,
      lastDate: (r.last_date as string) ?? null,
    })),
    total: Number(agg.n),
    sums: { openBalance: Math.round(Number(agg.open) * 100) / 100 },
  };
}

/** Full statement for one party, oldest first, with a running balance (charges − payments). */
export function getLegacyStatement(
  db: DatabaseSync,
  partyKind: string,
  partyId: string,
): { party: LegacyParty; rows: LegacyLedgerRow[] } | null {
  if (partyKind !== "customer" && partyKind !== "supplier") return null;
  const raw = db
    .prepare("SELECT * FROM ledger WHERE party_kind = ? AND party_id = ? ORDER BY date, id")
    .all(partyKind, partyId) as Row[];
  if (raw.length === 0) return null;
  let balance = 0;
  let charges = 0;
  let payments = 0;
  const rows = raw.map((r): LegacyLedgerRow => {
    const charge = Number(r.charge);
    const payment = Number(r.payment);
    charges += charge;
    payments += payment;
    balance = Math.round((balance + charge - payment) * 100) / 100;
    return {
      id: Number(r.id),
      date: (r.date as string) ?? null,
      type: (r.type as string) ?? null,
      ref: (r.ref as string) ?? null,
      charge,
      payment,
      balance,
      method: (r.method as string) ?? null,
      cashbox: (r.cashbox as string) ?? null,
      note: (r.note as string) ?? null,
      user: (r.user as string) ?? null,
    };
  });
  const name = raw.reduce<string | null>((n, r) => (r.party_name as string) ?? n, null);
  return {
    party: {
      partyKind,
      partyId,
      partyName: name ?? partyId,
      entries: rows.length,
      charges,
      payments,
      balance,
      lastDate: rows[rows.length - 1]?.date ?? null,
    },
    rows,
  };
}

export function listLegacyCash(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyCashRow> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  dateClauses("date", query, clauses, params);
  const q = query.q?.trim();
  if (q) {
    clauses.push("(party LIKE ? ESCAPE '\\' OR type LIKE ? ESCAPE '\\' OR ref = ? OR cashbox LIKE ? ESCAPE '\\')");
    params.push(like(q), like(q), q, like(q));
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db
    .prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount_in), 0) AS i, COALESCE(SUM(amount_out), 0) AS o FROM cash ${w}`)
    .get(...params) as { n: number; i: number; o: number };
  const rows = db.prepare(`SELECT * FROM cash ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      cashbox: (r.cashbox as string) ?? null,
      date: (r.date as string) ?? null,
      time: (r.time as string) ?? null,
      type: (r.type as string) ?? null,
      ref: (r.ref as string) ?? null,
      party: (r.party as string) ?? null,
      amountIn: Number(r.amount_in),
      amountOut: Number(r.amount_out),
      user: (r.user as string) ?? null,
    })),
    total: Number(agg.n),
    sums: { amountIn: Number(agg.i), amountOut: Number(agg.o) },
  };
}

export function listLegacyExpenses(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyExpenseRow> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  dateClauses("date", query, clauses, params);
  const q = query.q?.trim();
  if (q) {
    clauses.push("(category LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
    params.push(like(q), like(q));
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS a FROM expenses ${w}`).get(...params) as {
    n: number;
    a: number;
  };
  const rows = db.prepare(`SELECT * FROM expenses ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      category: (r.category as string) ?? null,
      description: (r.description as string) ?? null,
      date: (r.date as string) ?? null,
      cashbox: (r.cashbox as string) ?? null,
      amount: Number(r.amount),
    })),
    total: Number(agg.n),
    sums: { amount: Number(agg.a) },
  };
}

export function listLegacyMoves(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyMoveRow> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  dateClauses("date", query, clauses, params);
  const q = query.q?.trim();
  if (q) {
    clauses.push("(item_code = ? OR item_name LIKE ? ESCAPE '\\' OR ref = ?)");
    params.push(q, like(q), q);
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(qty), 0) AS qty FROM moves ${w}`).get(...params) as { n: number; qty: number };
  const rows = db.prepare(`SELECT * FROM moves ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      date: (r.date as string) ?? null,
      type: (r.type as string) ?? null,
      ref: (r.ref as string) ?? null,
      itemCode: (r.item_code as string) ?? null,
      itemName: (r.item_name as string) ?? null,
      warehouse: (r.warehouse as string) ?? null,
      party: (r.party as string) ?? null,
      qty: Number(r.qty),
      price: Number(r.price),
    })),
    total: Number(agg.n),
    sums: { qty: Number(agg.qty) },
  };
}

export function listLegacyTransfers(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyTransferRow> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  if (query.kind === "cashbox" || query.kind === "partner") {
    clauses.push("kind = ?");
    params.push(query.kind);
  }
  dateClauses("date", query, clauses, params);
  const q = query.q?.trim();
  if (q) {
    clauses.push("(source LIKE ? ESCAPE '\\' OR target LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\')");
    params.push(like(q), like(q), like(q));
  }
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS a FROM transfers ${w}`).get(...params) as { n: number; a: number };
  const rows = db.prepare(`SELECT * FROM transfers ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      kind: r.kind as LegacyTransferRow["kind"],
      date: (r.date as string) ?? null,
      time: (r.time as string) ?? null,
      source: (r.source as string) ?? null,
      target: (r.target as string) ?? null,
      amount: Number(r.amount),
      note: (r.note as string) ?? null,
    })),
    total: Number(agg.n),
    sums: { amount: Number(agg.a) },
  };
}

export function listLegacyNetWorth(db: DatabaseSync, query: LegacyQuery): LegacyPage<LegacyNetWorthRow> {
  const clauses: string[] = [];
  const params: SqlValue[] = [];
  dateClauses("date", query, clauses, params);
  const w = where(clauses);
  const { limit, offset } = paging(query);
  const agg = db.prepare(`SELECT COUNT(*) AS n FROM networth ${w}`).get(...params) as { n: number };
  const rows = db.prepare(`SELECT * FROM networth ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset) as Row[];
  return {
    rows: rows.map((r) => ({
      id: Number(r.id),
      date: (r.date as string) ?? null,
      stock: Number(r.stock),
      cash: Number(r.cash),
      receivables: Number(r.receivables),
      payables: Number(r.payables),
      total: Number(r.total),
    })),
    total: Number(agg.n),
    sums: {},
  };
}
