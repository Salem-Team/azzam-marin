import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import {
  buildLegacyArchive,
  getLegacyDoc,
  getLegacyStatement,
  legacyTime,
  listLegacyCash,
  listLegacyDocs,
  listLegacyMoves,
  listLegacyParties,
  listLegacyTransfers,
} from "@/lib/server/legacy-archive";

const tables = {
  sale_1: [
    { azn: 7, id_cust: "C1", name_cust: "أحمد", date_entry: "2026-01-05 00:00:00.000", time_entry: "3:47:36 PM", name_storg: "مخزن", name_user: "المدير" },
    { azn: 8, id_cust: "C1", name_cust: "أحمد", date_entry: "2026-02-01 00:00:00.000", time_entry: "Label36" },
  ],
  sale_2: [
    { azn1: 7, id_s: "P-1", name_s: "طلمبة 50%", kem: 2, sale: 100, discount: 0, total_last: 200, money: "اجل" },
    { azn1: 7, id_s: "P-2", name_s: "فلتر", kem: 1, sale: 50, discount: 5, total_last: 45, money: "اجل" },
  ],
  bill_cust: [
    // Quick Systems reuses ids — both rows must survive.
    { id: 1, id_cust: "C1", name_cust: "أحمد", date: "2025-12-31", noa: "اول المدة", price_in: 100, price_out: 0 },
    { id: 1, id_cust: "C1", name_cust: "أحمد", date: "2026-01-05", noa: "فاتورة مبيعات", azn: "7", price_in: 245, price_out: 0 },
    { id: 2, id_cust: "C1", name_cust: "أحمد", date: "2026-01-10", noa: "سداد قسط", price_in: 0, price_out: 300 },
    { id: 3, id_cust: "\u0000", name_cust: "بلا كود", price_in: 9, price_out: 0 },
  ],
  safe_last: [
    { id: 5, name_safe: "الخزينة", date_entry: "2026-01-10", noa: "سداد قسط عميل", sale_in: 300, sale_out: 0 },
    { id: 5, name_safe: "الخزينة", date_entry: "2026-03-01", noa: "مصروفات", sale_in: 0, sale_out: 40 },
  ],
};

function archive(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  const counts = buildLegacyArchive(db, tables, "2026-12-15");
  assert.deepEqual(counts, { docs: 2, lines: 2, ledger: 3, cash: 2, expenses: 0, moves: 0, transfers: 0, networth: 0 });
  return db;
}

test("legacy archive: documents carry their lines and line total", () => {
  const db = archive();
  const one = getLegacyDoc(db, "sale", 7)!;
  assert.equal(one.doc.total, 245);
  assert.equal(one.doc.payment, "اجل");
  assert.equal(one.doc.time, "3:47 PM");
  assert.deepEqual(one.lines.map((l) => l.itemCode), ["P-1", "P-2"]);
  assert.equal(getLegacyDoc(db, "sale", 8)!.doc.time, null);
  assert.equal(getLegacyDoc(db, "nope", 7), null);
});

test("legacy archive: search, kind and date filters; LIKE wildcards are literal", () => {
  const db = archive();
  assert.equal(listLegacyDocs(db, { q: "فلتر" }).total, 1);
  assert.equal(listLegacyDocs(db, { q: "8" }).total, 1);
  assert.equal(listLegacyDocs(db, { q: "_" }).total, 0, "_ is not a wildcard");
  assert.equal(listLegacyDocs(db, { q: "50%" }).total, 1);
  assert.equal(listLegacyDocs(db, { from: "2026-01-20" }).total, 1);
  assert.equal(listLegacyDocs(db, { kind: "purchase" }).total, 0);
  assert.equal(listLegacyDocs(db, {}).sums.total, 245);
});

test("legacy archive: statement keeps duplicate ids and runs the balance", () => {
  const db = archive();
  const st = getLegacyStatement(db, "customer", "C1")!;
  assert.deepEqual(st.rows.map((r) => r.balance), [100, 345, 45]);
  assert.equal(st.party.balance, 45);
  const parties = listLegacyParties(db, { partyKind: "customer" });
  assert.equal(parties.total, 1, "rows without a party code are dropped");
  assert.equal(parties.sums.openBalance, 45);
});

test("legacy archive: cash rows with reused ids are all kept, sums cover every match", () => {
  const db = archive();
  const cash = listLegacyCash(db, { limit: 1 });
  assert.equal(cash.rows.length, 1);
  assert.equal(cash.total, 2);
  assert.deepEqual(cash.sums, { amountIn: 300, amountOut: 40 });
});

test("legacy archive: time parser", () => {
  assert.equal(legacyTime("10:05 am"), "10:05 AM");
  assert.equal(legacyTime(null), null);
});

test("legacy archive: stock transfers, item movements, transfers and net worth", () => {
  const db = new DatabaseSync(":memory:");
  const counts = buildLegacyArchive(
    db,
    {
      Conversion_1: [{ azn: 3, name_storg_me: "المطرية", name_storg: "السويس", date_entry: "2025-07-24", time_entry: "1/1/0001 2:02:42 PM" }],
      Conversion_2: [{ azn1: 3, id_s: "P-1", name_s: "شاسيه", kem: 10, sale: 250, total_last: 2500 }],
      harka: [
        { noa: "محول منه", azn: "3", id_s: "P-1", name_s: "شاسيه", name_m: "المطرية", kem: -10, price: 250 },
        { noa: "محول اليه", azn: "3", id_s: "P-1", name_s: "شاسيه", name_m: "السويس", kem: 10, price: 250 },
      ],
      safe_transfer: [{ safe_1: "السويس", safe_2: "المطرية", total_in_egypt: 3000, mol: "فون كاش" }],
      partner_transfer: [
        { name_partner: "شريك 1", safe: "المطرية", total_in_egypt: -500 },
        { name_partner: "شريك 1", safe: "المطرية", total_in_egypt: 200 },
      ],
      equity_capital: [{ date: "2026-04-10", sum_master: 10, sum_safe: 2, sum_cust: 3, sum_importer: 4, total: 11 }],
    },
    "2026-12-15",
  );
  assert.equal(counts.transfers, 3);
  assert.equal(counts.networth, 1);
  const doc = getLegacyDoc(db, "stock_transfer", 3)!;
  assert.equal(doc.doc.warehouse, "المطرية");
  assert.equal(doc.doc.subtype, "السويس");
  assert.equal(doc.doc.time, "2:02 PM");
  const moves = listLegacyMoves(db, { q: "P-1" });
  assert.equal(moves.total, 2);
  assert.equal(moves.sums.qty, 0);
  const partner = listLegacyTransfers(db, { kind: "partner" }).rows;
  // A withdrawal goes from the cash box to the partner; amounts are always positive.
  assert.deepEqual(
    partner.map((r) => [r.source, r.target, r.amount]).sort(),
    [["المطرية", "شريك 1", 500], ["شريك 1", "المطرية", 200]].sort(),
  );
});

test("legacy archive: invoice cost from the profit table, stock counts, partner capital", () => {
  const db = new DatabaseSync(":memory:");
  buildLegacyArchive(
    db,
    {
      sale_1: [{ azn: 7, id_cust: "C1", name_cust: "أحمد", date_entry: "2026-01-05" }],
      sale_2: [{ azn1: 7, id_s: "P-1", kem: 2, sale: 100, total_last: 200 }],
      bill: [
        { noa: "مبيعات", azn: "7", total_b: 120 },
        { noa: "توريدات اخرى", azn: "7", total_b: 999 },
      ],
      inventory: [
        { azn: 100001, date: "2023-01-03", name_m: "المطرية", id_s: "P-1", kem: 3, buy: 20, egm_b: 60 },
        { azn: 100001, date: "2023-01-03", name_m: "السويس", id_s: "P-2", kem: 1, buy: 5, egm_b: 5 },
        { azn: null, name_m: "المطرية", id_s: "P-1", kem: 9, egm_b: 180 },
      ],
      partner_transfer_c: [{ name_partner: "شريك 1", safe: "المطرية", total_in_egypt: 400000, mol: "احمد" }],
    },
    "2026-12-15",
  );
  assert.equal(getLegacyDoc(db, "sale", 7)!.doc.cost, 120);
  const count = getLegacyDoc(db, "stock_count", 100001)!;
  assert.equal(count.doc.total, 65);
  assert.equal(count.doc.warehouse, "المطرية / السويس");
  assert.equal(listLegacyDocs(db, { kind: "stock_count" }).total, 1, "the unnumbered working sheet is skipped");
  const capital = listLegacyTransfers(db, { kind: "partner" }).rows[0];
  assert.deepEqual([capital.source, capital.target, capital.amount, capital.note], ["شريك 1", "المطرية", 400000, "رأس مال — احمد"]);
});
