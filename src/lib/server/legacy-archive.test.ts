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
  listLegacyParties,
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
  assert.deepEqual(counts, { docs: 2, lines: 2, ledger: 3, cash: 2, expenses: 0 });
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
