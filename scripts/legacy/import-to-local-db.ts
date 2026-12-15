/**
 * Builds the on-premise database (CR-LOCAL-DB-01) from a parsed Quick Systems
 * export, through the app's own store functions so the same rules apply as in
 * the UI. Master data + current position only: warehouses, items with prices
 * and cost, stock on hand per warehouse, customers and suppliers with their
 * opening balances, cashboxes with their balance, salespeople. The full transaction history stays in the JSON.
 *
 *   npx tsx scripts/legacy/import-to-local-db.ts data/legacy/export-2026-12-15/json data/azzam.db
 *
 * Refuses to write into a database that already has data.
 */
import "@/lib/test-support/install-local-storage";

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { __resetCashboxesStoreForTests, createCashbox } from "@/lib/cashboxes-store";
import { __resetBankAccountsStoreForTests } from "@/lib/bank-accounts-store";
import { __resetCustomersStoreForTests, createCustomer } from "@/lib/customers-store";
import { __resetInventoryStockStoreForTests, postOpeningBalance } from "@/lib/inventory-stock-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { __resetItemsStoreForTests, createItem } from "@/lib/items-store";
import { setPartyOpening } from "@/lib/party-openings-store";
import { applyOps, readAll } from "@/lib/server/local-db";
import { __resetSalespeopleStoreForTests, createSalesperson } from "@/lib/salespeople-store";
import { __resetSuppliersStoreForTests, createSupplier } from "@/lib/suppliers-store";
import { __resetWarehousesStoreForTests, createWarehouse } from "@/lib/warehouses-store";

const [jsonDir, dbFile] = process.argv.slice(2);
if (!jsonDir || !dbFile) throw new Error("usage: import-to-local-db.ts <json-dir> <db-file>");
process.env.AZZAM_DB_PATH = path.resolve(dbFile);

type Row = Record<string, string | number | null>;
const rows = (t: string): Row[] =>
  JSON.parse(readFileSync(path.join(jsonDir, `dbo.${t}.json`), "utf8")).rows;
/** Legacy text cells use NUL for "empty". */
const str = (v: unknown): string => (typeof v === "string" ? v.replace(/\u0000/g, "").trim() : v == null ? "" : String(v));
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const r2 = (n: number) => Math.round(n * 100) / 100;
const money = (n: number) => r2(n).toFixed(2);

/* Start empty: no demo catalog, customers, suppliers or warehouses. */
__resetItemsStoreForTests([]);
__resetWarehousesStoreForTests([]);
__resetCustomersStoreForTests([]);
__resetSuppliersStoreForTests([]);
__resetInventoryStockStoreForTests();
__resetCashboxesStoreForTests([]);
__resetBankAccountsStoreForTests([]);
__resetSalespeopleStoreForTests([]);

const report: Record<string, unknown> = {};

/* ── warehouses: the two registered stores + any store name used by stock ── */
const whByName = new Map<string, string>();
const storeNames = [
  ...rows("storg").map((s) => str(s.name_storg)),
  ...rows("master").map((m) => str(m.name_m)),
].filter((n, i, a) => n && a.indexOf(n) === i);
for (const name of storeNames) {
  const legacy = rows("storg").find((s) => str(s.name_storg) === name);
  const wh = createWarehouse({
    code: "",
    nameEn: "",
    nameAr: name,
    kind: "main",
    status: "active",
    addressEn: "",
    addressAr: str(legacy?.address),
    notes: legacy ? `Quick Systems store ${str(legacy.id_storg)}` : "Quick Systems stock location",
  });
  whByName.set(name, wh.id);
}
report.warehouses = whByName.size;

/* ── items: one per legacy serial (num); legacy part code kept as part number ── */
const stock = rows("master");
const costOf = (n: string): number => {
  const lines = stock.filter((m) => str(m.num) === n);
  const qty = lines.reduce((a, m) => a + Math.max(0, num(m.kem)), 0);
  if (qty > 0) return lines.reduce((a, m) => a + Math.max(0, num(m.kem)) * num(m.buy), 0) / qty;
  return Math.max(0, ...lines.map((m) => num(m.buy_last) || num(m.buy)));
};
const itemByNum = new Map<string, string>();
for (const it of rows("menu_items")) {
  const n = str(it.num);
  const cost = costOf(n);
  const item = createItem({
    ...EMPTY_ITEM_FORM,
    itemCode: `ITM-${n}`,
    nameAr: str(it.name_s),
    descriptionAr: str(it.dis) === str(it.name_s) ? "" : str(it.dis),
    itemType: str(it.noa) === "خدمة" ? "uncategorized" : "spare_part",
    subCategoryAr: str(it.name_g),
    manufacturer: str(it.name_g),
    partNumber: str(it.id),
    unitOfMeasure: "PCS",
    costEgp: cost > 0 ? money(cost) : "",
    sellEgp: num(it.sale_EGP) > 0 ? money(num(it.sale_EGP)) : "",
    status: "active",
  });
  itemByNum.set(n, item.id);
}
report.items = itemByNum.size;

/* ── stock on hand per warehouse, at legacy average cost ── */
let stockLines = 0;
let stockValue = 0;
for (const m of stock) {
  const qty = num(m.kem);
  if (qty <= 0) continue;
  const itemId = itemByNum.get(str(m.num));
  const warehouseId = whByName.get(str(m.name_m));
  if (!itemId || !warehouseId) throw new Error(`stock row without item/warehouse: ${str(m.num)}`);
  postOpeningBalance({
    warehouseId,
    itemId,
    qty,
    unitCost: num(m.buy),
    notes: "Quick Systems opening stock",
    asOfDate: new Date().toISOString().slice(0, 10),
  });
  stockLines += 1;
  stockValue += qty * num(m.buy);
}
report.stockLines = stockLines;
report.stockValueEgp = r2(stockValue);

/* ── party balances: full legacy ledgers (opening + every movement) ── */
const ledger = (t: string, key: string) => {
  const out = new Map<string, number>();
  for (const r of rows(t)) out.set(str(r[key]), (out.get(str(r[key])) ?? 0) + num(r.price_in) - num(r.price_out));
  return out;
};
/** Balances carry over as dated opening balances (party-openings-store). */
const asOfDate = new Date().toISOString().slice(0, 10);
const openingNote = "Quick Systems balance";

const custBal = ledger("bill_cust", "id_cust");
const customerBalances: { code: string; nameAr: string; legacyId: string; balanceEgp: number }[] = [];
for (const c of rows("cust")) {
  const id = str(c.id_cust);
  const bal = r2(custBal.get(id) ?? 0);
  const rec = createCustomer({
    code: "",
    nameEn: "",
    nameAr: str(c.name_cust),
    countryCode: "EG",
    phone: str(c.tel),
    email: str(c.email),
    whatsapp: "",
    taxId: "",
    addressEn: "",
    addressAr: "",
    notes: `Quick Systems #${id}`,
    status: "active",
  });
  if (bal !== 0) {
    setPartyOpening({ partyType: "customer", partyId: rec.id, currency: "EGP", direction: bal > 0 ? "owed_to_us" : "owed_by_us", amount: Math.abs(bal), asOfDate, notes: openingNote });
  }
  if (bal !== 0) customerBalances.push({ code: rec.code, nameAr: rec.nameAr, legacyId: id, balanceEgp: bal });
}
report.customers = rows("cust").length;

const suppBal = ledger("bill_importer", "id_importer");
const supplierBalances: { code: string; nameAr: string; legacyId: string; balanceEgp: number }[] = [];
for (const s of rows("importer")) {
  const id = str(s.id_importer);
  const bal = r2(suppBal.get(id) ?? 0);
  const note = `Quick Systems #${id}`;
  const rec = createSupplier({
    code: "",
    nameEn: "",
    nameAr: str(s.name_importer),
    countryCode: "EG",
    category: "spareParts",
    taxId: "",
    phone: str(s.tel),
    email: str(s.email),
    whatsapp: str(s.fax),
    contactPerson: "",
    website: "",
    addressEn: "",
    addressAr: "",
    paymentTerms: "",
    notesEn: "",
    notesAr: note,
    bankName: "",
    accountName: "",
    iban: "",
    swift: "",
    status: "active",
  });
  if (bal !== 0) {
    setPartyOpening({ partyType: "supplier", partyId: rec.id, currency: "EGP", direction: bal > 0 ? "owed_by_us" : "owed_to_us", amount: Math.abs(bal), asOfDate, notes: openingNote });
  }
  if (bal !== 0) supplierBalances.push({ code: rec.code, nameAr: rec.nameAr, legacyId: id, balanceEgp: bal });
}
report.suppliers = rows("importer").length;

/* ── cashboxes with their current balance (in − out over every movement) ── */
const safeBal = new Map<string, number>();
for (const r of rows("safe_last")) {
  safeBal.set(str(r.name_safe), (safeBal.get(str(r.name_safe)) ?? 0) + num(r.sale_in) - num(r.sale_out));
}
report.cashboxes = rows("safe").map((s, i) => {
  const bal = r2(safeBal.get(str(s.name_safe)) ?? 0);
  createCashbox({
    code: `QS-SAFE-${i + 1}`,
    nameEn: "",
    nameAr: str(s.name_safe),
    currency: "EGP",
    status: "active",
    openingBalance: bal > 0 ? money(bal) : "",
  });
  return { nameAr: str(s.name_safe), balanceEgp: bal };
});

/* ── salespeople ("بدون بائع" is the legacy "no salesperson" placeholder) ── */
report.salespeople = rows("seller")
  .map((s) => str(s.name_seller))
  .filter((n) => n && n !== "بدون بائع")
  .map((n) => createSalesperson({ nameEn: "", nameAr: n, jobTitleId: "", phone: "", status: "active", notes: "" }).nameAr);

/* ── write every storage key into SQLite in one transaction ── */
if (Object.keys(readAll()).length > 0) throw new Error(`${dbFile} already has data — refusing to overwrite`);
const ops = [];
for (let i = 0; i < localStorage.length; i += 1) {
  const k = localStorage.key(i)!;
  ops.push({ k, v: localStorage.getItem(k) });
}
applyOps(ops);

report.customersWithBalance = customerBalances.length;
report.customersOweEgp = r2(customerBalances.filter((c) => c.balanceEgp > 0).reduce((a, c) => a + c.balanceEgp, 0));
report.suppliersWithBalance = supplierBalances.length;
report.weOweSuppliersEgp = r2(supplierBalances.filter((s) => s.balanceEgp > 0).reduce((a, s) => a + s.balanceEgp, 0));
report.keysWritten = ops.length;
writeFileSync(
  path.join(path.dirname(dbFile), "legacy-opening-balances.json"),
  JSON.stringify({ customers: customerBalances, suppliers: supplierBalances }, null, 2),
);
console.log(JSON.stringify(report, null, 2));
