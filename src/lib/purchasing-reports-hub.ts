/**
 * Purchasing & import reports hub — period, supplier, item, PO fulfilment and
 * container/shipment analytics over posted purchasing documents.
 *
 * Annex 01:
 *   §6.1 purchase order (number, supplier, date, currency, items, qty, price,
 *     total, status) · §6.2 shipment tracking (container, shipping company,
 *     ports, ship / expected arrival dates, status) · §6.3 / §33 import cost
 *     allocation → final (landed) item cost · §7 supplier file (orders,
 *     purchases, payments, current balance) · §10.4 supplier balances / dues.
 *   TA-11-06 purchasing / import reports route.
 * Annex 02:
 *   TA2-CSM-06 container reports — by status, expected arrivals, delayed
 *     shipments, total import costs, cost by container, item quantities by
 *     container, supplier shipments, received vs expected quantities.
 *   TA2-CSM-05 / DEC-TA2-CSM-TRACE — container sell-through profit is NOT
 *     computed (no lot/container layer in inventory).
 *   TA2-CFM-02 — unpaid (credit) supplier invoices are purchases, not cash
 *     outflows; supplier payments are reported apart.
 *   TA2-CVP-01-03 / 01-01 — supplier prices and landed cost are masked in the
 *     UI per role (browser mask only, not server authorization).
 *   TA2-APW — draft purchase invoices post only through the module's approval gate.
 *
 * Business rules:
 *   - Only posted purchase invoices count as purchases (by invoice date).
 *     Drafts are listed separately; void invoices are reported as status only.
 *   - Posted purchase returns (Annex 03 TA3-PRT-06) are netted by return date:
 *     negative facts at the returned line cost, in the return's warehouse. Invoice
 *     rows and invoice counts stay gross; void invoices / returns are excluded.
 *   - Amounts convert to the report currency at the document-date rate;
 *     documents without a rate are excluded and counted in `fxMissing`.
 *   - Supplier outstanding is the AP aging position (all posted invoices, linked
 *     + FIFO payments) — shown apart from purchases, never netted into them.
 *   - Import shipment goods values and import charges are USD (allocation runs
 *     in USD, Annex §33); landed totals use approved worksheets only when
 *     flagged, pending worksheets are shown with their status.
 *
 * Reads browser-local documents. Frontend projection — not a server ledger.
 */

import { listApAgingRows } from "@/lib/accounts-payable";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { importCostChargeTotal, importCostStatus, listImportCosts } from "@/lib/import-costs-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { getItemById } from "@/lib/items-store";
import { getPurchaseInvoiceById, listPurchaseInvoices, purchaseInvoiceLineTotal } from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById, listPurchaseOrders } from "@/lib/purchase-orders-store";
import { listPurchaseReturns } from "@/lib/purchase-returns-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  autoGranularity,
  parsePeriodKey,
  periodKeyFor,
  periodKeysBetween,
  toReportCurrency,
  type ReportCurrency,
  type SalesGranularity,
} from "@/lib/sales-reports-hub";
import { getSupplierById } from "@/lib/suppliers-store";
import type { ImportCostChargeKind, ImportCostRecord, ImportCostStatus } from "@/types/import-cost";
import type { ImportShipmentRecord, ImportShipmentStatus, ImportShipmentStatusHistoryEntry } from "@/types/import-shipment";
import type { PurchaseInvoiceOrigin, PurchaseInvoiceRecord, PurchasePaymentMethod } from "@/types/purchase-invoice";
import type { PurchaseOrderOrigin, PurchaseOrderRecord, PurchaseOrderStatus } from "@/types/purchase-order";

export {
  autoGranularity,
  changePct,
  childGranularity,
  parsePeriodKey,
  previousRange,
  shiftPeriodKey,
} from "@/lib/sales-reports-hub";
export type { ReportCurrency } from "@/lib/sales-reports-hub";

export type PurchaseGranularity = SalesGranularity;
export const PURCHASE_GRANULARITIES: readonly PurchaseGranularity[] = ["day", "week", "month", "year"];
export const PURCHASE_PAYMENT_METHODS: readonly PurchasePaymentMethod[] = ["credit", "cash", "bank_transfer"];
export const SHIPMENT_STATUSES: readonly ImportShipmentStatus[] = ["draft", "in_transit", "arrived", "cleared", "closed"];

export interface PurchaseReportFilters {
  /** Inclusive ISO date. */
  from: string;
  /** Inclusive ISO date. */
  to: string;
  currency: ReportCurrency;
  warehouseId?: string;
  supplierId?: string;
  itemId?: string;
}

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function inRange(iso: string, from: string, to: string): boolean {
  const d = iso.slice(0, 10);
  return d >= from && d <= to;
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T12:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

function invoiceWarehouse(inv: PurchaseInvoiceRecord): string {
  if (inv.warehouseId) return inv.warehouseId;
  return getPurchaseOrderById(inv.purchaseOrderId)?.warehouseId ?? "";
}

function supplierNames(id: string): { code: string; nameEn: string; nameAr: string } {
  const s = getSupplierById(id);
  return {
    code: s?.code ?? id,
    nameEn: s?.nameEn || s?.nameAr || id,
    nameAr: s?.nameAr || s?.nameEn || id,
  };
}

function itemNames(id: string, fallbackCode: string): { itemCode: string; nameEn: string; nameAr: string } {
  const it = getItemById(id);
  return {
    itemCode: it?.itemCode ?? fallbackCode ?? id,
    nameEn: it?.nameEn || it?.nameAr || fallbackCode || id,
    nameAr: it?.nameAr || it?.nameEn || fallbackCode || id,
  };
}

/** Supplier payment that still stands (linked invoice not voided). */
function isLiveSupplierPayment(v: ReturnType<typeof listReceiptsPayments>[number]): boolean {
  if (v.status !== "posted" || v.type !== "payment" || v.partyType !== "supplier") return false;
  if (v.purchaseInvoiceId) {
    const inv = getPurchaseInvoiceById(v.purchaseInvoiceId);
    if (inv && inv.status === "void") return false;
  }
  return true;
}

/* ─────────────────────────── Href helpers ─────────────────────────── */

/** Report filters carried between the hub and its drill-downs. */
export interface PurchasingReportQuery {
  from?: string;
  to?: string;
  warehouseId?: string;
  currency?: ReportCurrency;
}

function reportSearch(q?: PurchasingReportQuery, withRange = true): string {
  if (!q) return "";
  const p = new URLSearchParams();
  if (withRange && q.from) p.set("from", q.from);
  if (withRange && q.to) p.set("to", q.to);
  if (q.warehouseId) p.set("wh", q.warehouseId);
  if (q.currency && q.currency !== "EGP") p.set("cur", q.currency);
  const s = p.toString();
  return s ? `?${s}` : "";
}

const BASE = "/reports/purchasing-import";

/** Purchasing & import reports hub (TA-11-06). */
export function purchasingReportsHref(q?: PurchasingReportQuery): string {
  return `${BASE}${reportSearch(q)}`;
}

/** Supplier purchasing report (Annex §7 supplier file · TA2-CSM-06-08). */
export function purchasingReportSupplierHref(supplierId: string, q?: PurchasingReportQuery): string {
  return `${BASE}/suppliers/${encodeURIComponent(supplierId)}${reportSearch(q)}`;
}

/** Item purchasing report (purchase qty / cost history / landed cost). */
export function purchasingReportItemHref(itemId: string, q?: PurchasingReportQuery): string {
  return `${BASE}/items/${encodeURIComponent(itemId)}${reportSearch(q)}`;
}

/** Period purchasing report — key `YYYY-MM-DD` · `YYYY-Www` · `YYYY-MM` · `YYYY`. */
export function purchasingReportPeriodHref(periodKey: string, q?: PurchasingReportQuery): string {
  return `${BASE}/periods/${encodeURIComponent(periodKey)}${reportSearch(q, false)}`;
}

/** Container / shipment report (TA2-CSM-06-05/07/09). */
export function purchasingReportShipmentHref(shipmentId: string, q?: PurchasingReportQuery): string {
  return `${BASE}/shipments/${encodeURIComponent(shipmentId)}${reportSearch(q, false)}`;
}

/* ─────────────────────────── Facts ─────────────────────────── */

/** One posted purchase invoice line, in report currency. */
export interface PurchaseFact {
  /** Stable row id: invoice id + line index, or return id + line id. */
  id: string;
  /** "return" facts carry negative quantity / amount (TA3-PRT-06). */
  kind: "invoice" | "return";
  /** Purchase return id for return facts. */
  returnId?: string;
  date: string;
  invoiceId: string;
  invoiceNumber: string;
  supplierInvoiceNumber: string;
  supplierId: string;
  warehouseId: string;
  purchaseOrderId: string;
  origin: PurchaseInvoiceOrigin;
  paymentMethod: PurchasePaymentMethod;
  docCurrency: ReportCurrency;
  itemId: string;
  itemCode: string;
  quantity: number;
  /** Unit price in report currency. */
  unitPrice: number;
  /** Line total in report currency. */
  amount: number;
}

interface FactSet {
  facts: PurchaseFact[];
  fxMissing: number;
  drafts: PurchaseInvoiceRecord[];
  voidCount: number;
}

function collectFacts(f: PurchaseReportFilters): FactSet {
  const facts: PurchaseFact[] = [];
  const drafts: PurchaseInvoiceRecord[] = [];
  let fxMissing = 0;
  let voidCount = 0;
  const cur = f.currency;

  for (const inv of listPurchaseInvoices()) {
    if (!inRange(inv.invoiceDate, f.from, f.to)) continue;
    if (f.supplierId && inv.supplierId !== f.supplierId) continue;
    const wh = invoiceWarehouse(inv);
    if (f.warehouseId && wh !== f.warehouseId) continue;
    if (f.itemId && !inv.lines.some((l) => l.itemId === f.itemId)) continue;
    if (inv.status === "draft") {
      drafts.push(inv);
      continue;
    }
    if (inv.status === "void") {
      voidCount += 1;
      continue;
    }
    if (inv.status !== "posted") continue;
    // Probe once per document so a missing rate excludes the whole invoice.
    if (toReportCurrency(1, inv.currency, inv.invoiceDate, cur) == null) {
      fxMissing += 1;
      continue;
    }
    const conv = (n: number) => toReportCurrency(n, inv.currency, inv.invoiceDate, cur) ?? 0;
    inv.lines.forEach((line, idx) => {
      if (f.itemId && line.itemId !== f.itemId) return;
      facts.push({
        id: `${inv.id}:${idx}`,
        kind: "invoice",
        date: inv.invoiceDate,
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        supplierInvoiceNumber: inv.supplierInvoiceNumber,
        supplierId: inv.supplierId,
        warehouseId: wh,
        purchaseOrderId: inv.purchaseOrderId,
        origin: inv.origin,
        paymentMethod: inv.paymentMethod ?? "credit",
        docCurrency: inv.currency,
        itemId: line.itemId,
        itemCode: line.itemCode,
        quantity: line.quantity,
        unitPrice: conv(line.unitPrice),
        amount: conv(purchaseInvoiceLineTotal(line)),
      });
    });
  }

  for (const ret of listPurchaseReturns()) {
    if (ret.status !== "posted" || !inRange(ret.returnDate, f.from, f.to)) continue;
    if (f.supplierId && ret.supplierId !== f.supplierId) continue;
    if (f.warehouseId && ret.warehouseId !== f.warehouseId) continue;
    if (f.itemId && !ret.lines.some((l) => l.itemId === f.itemId)) continue;
    const inv = getPurchaseInvoiceById(ret.invoiceId);
    if (!inv) continue;
    if (toReportCurrency(1, ret.currency, ret.returnDate, cur) == null) {
      fxMissing += 1;
      continue;
    }
    const conv = (n: number) => toReportCurrency(n, ret.currency, ret.returnDate, cur) ?? 0;
    for (const line of ret.lines) {
      if (f.itemId && line.itemId !== f.itemId) continue;
      if (line.quantity <= 0) continue;
      facts.push({
        id: `${ret.id}:${line.id}`,
        kind: "return",
        returnId: ret.id,
        date: ret.returnDate,
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        supplierInvoiceNumber: inv.supplierInvoiceNumber,
        supplierId: ret.supplierId,
        warehouseId: ret.warehouseId,
        purchaseOrderId: inv.purchaseOrderId,
        origin: inv.origin,
        paymentMethod: inv.paymentMethod ?? "credit",
        docCurrency: ret.currency,
        itemId: line.itemId,
        itemCode: line.itemCode,
        quantity: -line.quantity,
        unitPrice: conv(line.unitCost),
        amount: -conv(line.quantity * line.unitCost),
      });
    }
  }

  drafts.sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.number.localeCompare(a.number));
  return { facts, fxMissing, drafts, voidCount };
}

/* ─────────────────────────── Aggregates ─────────────────────────── */

export interface PurchaseTotals {
  /** Net of posted purchase returns in the period. */
  purchases: number;
  /** Posted invoice value before returns. */
  grossPurchases: number;
  /** Posted purchase returns in the period (positive). */
  returns: number;
  returnCount: number;
  invoiceCount: number;
  avgInvoice: number;
  supplierCount: number;
  itemCount: number;
  units: number;
  /** Posted on credit — AP, not cash (TA2-CFM-02). */
  creditPurchases: number;
  /** Posted as cash / bank settlement on posting. */
  settledOnPost: number;
  creditPct: number;
  directInvoices: number;
  matchedInvoices: number;
}

function totalsOf(facts: readonly PurchaseFact[]): PurchaseTotals {
  let purchases = 0;
  let returns = 0;
  let units = 0;
  let credit = 0;
  const returnDocs = new Set<string>();
  const invoices = new Set<string>();
  const direct = new Set<string>();
  const suppliers = new Set<string>();
  const items = new Set<string>();
  for (const f of facts) {
    purchases += f.amount;
    units += f.quantity;
    if (f.paymentMethod === "credit") credit += f.amount;
    suppliers.add(f.supplierId);
    items.add(f.itemId);
    if (f.kind === "return") {
      returns -= f.amount;
      if (f.returnId) returnDocs.add(f.returnId);
      continue;
    }
    invoices.add(f.invoiceId);
    if (f.origin === "direct") direct.add(f.invoiceId);
  }
  return {
    purchases: round2(purchases),
    grossPurchases: round2(purchases + returns),
    returns: round2(returns),
    returnCount: returnDocs.size,
    invoiceCount: invoices.size,
    avgInvoice: invoices.size > 0 ? round2((purchases + returns) / invoices.size) : 0,
    supplierCount: suppliers.size,
    itemCount: items.size,
    units,
    creditPurchases: round2(credit),
    settledOnPost: round2(purchases - credit),
    creditPct: purchases > EPS ? round2((credit / purchases) * 100) : 0,
    directInvoices: direct.size,
    matchedInvoices: invoices.size - direct.size,
  };
}

export interface PurchaseSeriesPoint {
  key: string;
  from: string;
  to: string;
  purchases: number;
  creditPurchases: number;
  invoiceCount: number;
  units: number;
}

function seriesOf(facts: readonly PurchaseFact[], from: string, to: string, g: PurchaseGranularity): PurchaseSeriesPoint[] {
  const map = new Map<string, PurchaseSeriesPoint & { inv: Set<string> }>();
  for (const key of periodKeysBetween(from, to, g)) {
    const r = parsePeriodKey(key)!;
    map.set(key, { key, from: r.from, to: r.to, purchases: 0, creditPurchases: 0, invoiceCount: 0, units: 0, inv: new Set() });
  }
  for (const f of facts) {
    const p = map.get(periodKeyFor(f.date, g));
    if (!p) continue;
    p.purchases += f.amount;
    if (f.paymentMethod === "credit") p.creditPurchases += f.amount;
    p.units += f.quantity;
    if (f.kind === "invoice") p.inv.add(f.invoiceId);
  }
  return [...map.values()].map(({ inv, ...p }) => ({
    ...p,
    purchases: round2(p.purchases),
    creditPurchases: round2(p.creditPurchases),
    invoiceCount: inv.size,
  }));
}

export interface PurchasePaymentMixRow {
  method: PurchasePaymentMethod;
  invoices: number;
  purchases: number;
}

function paymentMixOf(facts: readonly PurchaseFact[]): PurchasePaymentMixRow[] {
  const map = new Map(PURCHASE_PAYMENT_METHODS.map((m) => [m, { method: m, inv: new Set<string>(), purchases: 0 }]));
  for (const f of facts) {
    const row = map.get(f.paymentMethod)!;
    row.purchases += f.amount;
    if (f.kind === "invoice") row.inv.add(f.invoiceId);
  }
  return [...map.values()].map((r) => ({ method: r.method, invoices: r.inv.size, purchases: round2(r.purchases) }));
}

export interface SupplierPurchaseRow {
  supplierId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  invoices: number;
  purchases: number;
  creditPurchases: number;
  units: number;
  items: number;
  sharePct: number;
  lastPurchase: string | null;
}

function suppliersOf(facts: readonly PurchaseFact[], total: number): SupplierPurchaseRow[] {
  const map = new Map<string, PurchaseFact[]>();
  for (const f of facts) {
    const list = map.get(f.supplierId) ?? [];
    list.push(f);
    map.set(f.supplierId, list);
  }
  return [...map.entries()]
    .map(([supplierId, fs]) => {
      const t = totalsOf(fs);
      return {
        supplierId,
        ...supplierNames(supplierId),
        invoices: t.invoiceCount,
        purchases: t.purchases,
        creditPurchases: t.creditPurchases,
        units: t.units,
        items: t.itemCount,
        sharePct: total > EPS ? round2((t.purchases / total) * 100) : 0,
        lastPurchase: fs.reduce<string | null>((m, x) => (x.kind === "invoice" && (m == null || x.date > m) ? x.date : m), null),
      };
    })
    .sort((a, b) => b.purchases - a.purchases);
}

export interface ItemPurchaseRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  units: number;
  purchases: number;
  /** Weighted average unit cost (report currency). */
  avgUnitCost: number;
  minUnitCost: number;
  maxUnitCost: number;
  /** Unit price on the latest posted invoice line. */
  lastUnitCost: number;
  lastPurchase: string | null;
  suppliers: number;
  invoices: number;
  sharePct: number;
}

function itemsOf(facts: readonly PurchaseFact[], total: number): ItemPurchaseRow[] {
  const map = new Map<string, PurchaseFact[]>();
  for (const f of facts) {
    const list = map.get(f.itemId) ?? [];
    list.push(f);
    map.set(f.itemId, list);
  }
  return [...map.entries()]
    .map(([itemId, fs]) => {
      const t = totalsOf(fs);
      const bought = fs.filter((x) => x.kind === "invoice");
      const latest = [...bought].sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNumber.localeCompare(a.invoiceNumber))[0];
      const prices = (bought.length > 0 ? bought : fs).map((x) => x.unitPrice);
      return {
        itemId,
        ...itemNames(itemId, fs[0]?.itemCode ?? itemId),
        units: t.units,
        purchases: t.purchases,
        avgUnitCost: t.units > 0 ? round2(t.purchases / t.units) : 0,
        minUnitCost: round2(Math.min(...prices)),
        maxUnitCost: round2(Math.max(...prices)),
        lastUnitCost: round2(latest?.unitPrice ?? 0),
        lastPurchase: latest?.date ?? null,
        suppliers: t.supplierCount,
        invoices: t.invoiceCount,
        sharePct: total > EPS ? round2((t.purchases / total) * 100) : 0,
      };
    })
    .sort((a, b) => b.purchases - a.purchases || b.units - a.units);
}

/** One posted invoice's contribution to a report (after item filter). */
export interface InvoicePurchaseRow {
  invoiceId: string;
  number: string;
  supplierInvoiceNumber: string;
  date: string;
  supplierId: string;
  warehouseId: string;
  purchaseOrderId: string;
  origin: PurchaseInvoiceOrigin;
  paymentMethod: PurchasePaymentMethod;
  docCurrency: ReportCurrency;
  units: number;
  amount: number;
  /** Remaining payable on the invoice (linked payments), report currency. */
  outstanding: number;
}

function invoicesOf(facts: readonly PurchaseFact[], currency: ReportCurrency): InvoicePurchaseRow[] {
  const map = new Map<string, InvoicePurchaseRow>();
  for (const f of facts) {
    if (f.kind !== "invoice") continue;
    let row = map.get(f.invoiceId);
    if (!row) {
      const inv = getPurchaseInvoiceById(f.invoiceId);
      const open = inv ? Math.max(0, inv.outstandingAmount) : 0;
      row = {
        invoiceId: f.invoiceId,
        number: f.invoiceNumber,
        supplierInvoiceNumber: f.supplierInvoiceNumber,
        date: f.date,
        supplierId: f.supplierId,
        warehouseId: f.warehouseId,
        purchaseOrderId: f.purchaseOrderId,
        origin: f.origin,
        paymentMethod: f.paymentMethod,
        docCurrency: f.docCurrency,
        units: 0,
        amount: 0,
        outstanding: round2(toReportCurrency(open, f.docCurrency, f.date, currency) ?? 0),
      };
      map.set(f.invoiceId, row);
    }
    row.units += f.quantity;
    row.amount = round2(row.amount + f.amount);
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

/** Posted supplier payment dated in the period (cash outflow, TA2-CFM-02-01). */
export interface SupplierPaymentRow {
  id: string;
  number: string;
  date: string;
  supplierId: string;
  purchaseInvoiceId: string | null;
  docCurrency: ReportCurrency;
  amount: number;
}

function paymentsOf(f: PurchaseReportFilters): { rows: SupplierPaymentRow[]; fxMissing: number } {
  const rows: SupplierPaymentRow[] = [];
  let fxMissing = 0;
  for (const v of listReceiptsPayments()) {
    if (!isLiveSupplierPayment(v) || !inRange(v.documentDate, f.from, f.to)) continue;
    if (f.supplierId && v.partyId !== f.supplierId) continue;
    if (f.warehouseId || f.itemId) {
      // Payments carry no warehouse / item — only those linked to an in-scope invoice qualify.
      const inv = v.purchaseInvoiceId ? getPurchaseInvoiceById(v.purchaseInvoiceId) : undefined;
      if (!inv) continue;
      if (f.warehouseId && invoiceWarehouse(inv) !== f.warehouseId) continue;
      if (f.itemId && !inv.lines.some((l) => l.itemId === f.itemId)) continue;
    }
    const amount = toReportCurrency(v.amount, v.currency, v.documentDate, f.currency);
    if (amount == null) {
      fxMissing += 1;
      continue;
    }
    rows.push({
      id: v.id,
      number: v.number,
      date: v.documentDate,
      supplierId: v.partyId,
      purchaseInvoiceId: v.purchaseInvoiceId,
      docCurrency: v.currency,
      amount: round2(amount),
    });
  }
  return { rows: rows.sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number)), fxMissing };
}

/* ─────────────────────────── Report ─────────────────────────── */

export interface PurchaseReport {
  filters: PurchaseReportFilters;
  totals: PurchaseTotals;
  granularity: PurchaseGranularity;
  series: PurchaseSeriesPoint[];
  paymentMix: PurchasePaymentMixRow[];
  suppliers: SupplierPurchaseRow[];
  items: ItemPurchaseRow[];
  invoices: InvoicePurchaseRow[];
  facts: PurchaseFact[];
  /** Supplier payments dated in the period — cash, kept apart from purchases. */
  payments: SupplierPaymentRow[];
  paidTotal: number;
  /** Draft invoices in scope — not purchases until posted; editable from the report. */
  drafts: PurchaseInvoiceRecord[];
  voidCount: number;
  /** Documents excluded for lack of an FX rate on their date. */
  fxMissing: number;
}

export function buildPurchaseReport(filters: PurchaseReportFilters, granularity?: PurchaseGranularity): PurchaseReport {
  const { facts, fxMissing, drafts, voidCount } = collectFacts(filters);
  const pay = paymentsOf(filters);
  const totals = totalsOf(facts);
  const g = granularity ?? autoGranularity(filters.from, filters.to);
  return {
    filters,
    totals,
    granularity: g,
    series: seriesOf(facts, filters.from, filters.to, g),
    paymentMix: paymentMixOf(facts),
    suppliers: suppliersOf(facts, totals.purchases),
    items: itemsOf(facts, totals.purchases),
    invoices: invoicesOf(facts, filters.currency),
    facts,
    payments: pay.rows,
    paidTotal: round2(pay.rows.reduce((s, r) => s + r.amount, 0)),
    drafts,
    voidCount,
    fxMissing: fxMissing + pay.fxMissing,
  };
}

/** Re-bucket an existing report's facts without re-reading the stores. */
export function purchaseSeriesFor(report: PurchaseReport, g: PurchaseGranularity): PurchaseSeriesPoint[] {
  if (g === report.granularity) return report.series;
  return seriesOf(report.facts, report.filters.from, report.filters.to, g);
}

/* ─────────────────────────── Payables (AP) ─────────────────────────── */

export interface SupplierPayable {
  outstanding: number;
  overdue: number;
  openInvoices: number;
}

export interface PayablesSummary {
  /** Open AP on all posted invoices (not period-limited), report currency. */
  outstanding: number;
  overdue: number;
  openInvoices: number;
  overdueInvoices: number;
  bySupplier: Map<string, SupplierPayable>;
  fxMissing: number;
}

/**
 * AP position — same aging source as the suppliers hub (linked + FIFO payments,
 * due-date buckets). Shown apart from purchases (Annex §10.4).
 */
export function buildPayables(
  filters: Pick<PurchaseReportFilters, "currency" | "supplierId" | "warehouseId">,
  asOf = todayIsoDate(),
): PayablesSummary {
  const bySupplier = new Map<string, SupplierPayable>();
  let outstanding = 0;
  let overdue = 0;
  let openInvoices = 0;
  let overdueInvoices = 0;
  let fxMissing = 0;
  for (const row of listApAgingRows(asOf)) {
    if (row.outstandingAmount <= EPS) continue;
    if (filters.supplierId && row.supplierId !== filters.supplierId) continue;
    const inv = getPurchaseInvoiceById(row.invoiceId);
    if (filters.warehouseId && (!inv || invoiceWarehouse(inv) !== filters.warehouseId)) continue;
    const amount = toReportCurrency(row.outstandingAmount, row.currency, inv?.invoiceDate ?? asOf, filters.currency);
    if (amount == null) {
      fxMissing += 1;
      continue;
    }
    const late = row.bucket !== "not_due";
    const s = bySupplier.get(row.supplierId) ?? { outstanding: 0, overdue: 0, openInvoices: 0 };
    s.outstanding = round2(s.outstanding + amount);
    s.openInvoices += 1;
    if (late) s.overdue = round2(s.overdue + amount);
    bySupplier.set(row.supplierId, s);
    outstanding += amount;
    openInvoices += 1;
    if (late) {
      overdue += amount;
      overdueInvoices += 1;
    }
  }
  return { outstanding: round2(outstanding), overdue: round2(overdue), openInvoices, overdueInvoices, bySupplier, fxMissing };
}

/* ─────────────────────────── PO → invoice fulfilment ─────────────────────────── */

export interface PoFulfilmentRow {
  poId: string;
  number: string;
  supplierId: string;
  orderDate: string;
  expectedDeliveryDate: string;
  status: PurchaseOrderStatus;
  origin: PurchaseOrderOrigin;
  docCurrency: ReportCurrency;
  orderedQty: number;
  receivedQty: number;
  invoicedQty: number;
  /** Ordered value in report currency; `null` without a rate. */
  orderedValue: number | null;
  /** Remaining qty × price still to receive, report currency. */
  openValue: number | null;
  receivedPct: number;
  invoicedPct: number;
  /** Expected delivery passed with quantity still open. */
  late: boolean;
}

export interface PoFulfilmentReport {
  rows: PoFulfilmentRow[];
  orderedQty: number;
  receivedQty: number;
  invoicedQty: number;
  orderedValue: number;
  openValue: number;
  receivedPct: number;
  invoicedPct: number;
  openOrders: number;
  lateOrders: number;
  byStatus: Record<PurchaseOrderStatus, number>;
  fxMissing: number;
}

const OPEN_PO: ReadonlySet<PurchaseOrderStatus> = new Set(["submitted", "approved", "partially_received"]);

/**
 * Ordered → received → invoiced quantities per purchase order (Annex §6.1).
 * Includes commitment orders behind direct invoices; drafts / cancelled excluded.
 */
export function buildPoFulfilment(filters: PurchaseReportFilters, asOf = todayIsoDate()): PoFulfilmentReport {
  const invoiced = new Map<string, Map<string, number>>();
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted" || !inv.purchaseOrderId) continue;
    const m = invoiced.get(inv.purchaseOrderId) ?? new Map<string, number>();
    for (const l of inv.lines) m.set(l.itemId, (m.get(l.itemId) ?? 0) + l.quantity);
    invoiced.set(inv.purchaseOrderId, m);
  }
  const byStatus: Record<PurchaseOrderStatus, number> = {
    draft: 0,
    submitted: 0,
    approved: 0,
    partially_received: 0,
    received: 0,
    cancelled: 0,
  };
  const rows: PoFulfilmentRow[] = [];
  let fxMissing = 0;
  for (const po of listPurchaseOrders()) {
    if (!inRange(po.orderDate, filters.from, filters.to)) continue;
    if (filters.supplierId && po.supplierId !== filters.supplierId) continue;
    if (filters.warehouseId && po.warehouseId !== filters.warehouseId) continue;
    const lines = filters.itemId ? po.lines.filter((l) => l.itemId === filters.itemId) : po.lines;
    if (lines.length === 0) continue;
    byStatus[po.status] += 1;
    if (po.status === "draft" || po.status === "cancelled") continue;
    rows.push(fulfilmentRow(po, lines, invoiced.get(po.id), filters.currency, asOf, () => (fxMissing += 1)));
  }
  rows.sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.number.localeCompare(a.number));
  const orderedQty = rows.reduce((s, r) => s + r.orderedQty, 0);
  const receivedQty = rows.reduce((s, r) => s + r.receivedQty, 0);
  const invoicedQty = rows.reduce((s, r) => s + r.invoicedQty, 0);
  return {
    rows,
    orderedQty,
    receivedQty,
    invoicedQty,
    orderedValue: round2(rows.reduce((s, r) => s + (r.orderedValue ?? 0), 0)),
    openValue: round2(rows.reduce((s, r) => s + (r.openValue ?? 0), 0)),
    receivedPct: orderedQty > 0 ? round2((receivedQty / orderedQty) * 100) : 0,
    invoicedPct: orderedQty > 0 ? round2((invoicedQty / orderedQty) * 100) : 0,
    openOrders: rows.filter((r) => OPEN_PO.has(r.status)).length,
    lateOrders: rows.filter((r) => r.late).length,
    byStatus,
    fxMissing,
  };
}

function fulfilmentRow(
  po: PurchaseOrderRecord,
  lines: PurchaseOrderRecord["lines"],
  invoicedByItem: Map<string, number> | undefined,
  currency: ReportCurrency,
  asOf: string,
  onFxMissing: () => void,
): PoFulfilmentRow {
  const orderedQty = lines.reduce((s, l) => s + l.quantity, 0);
  const receivedQty = lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0);
  const items = new Set(lines.map((l) => l.itemId));
  let invoicedQty = 0;
  for (const [itemId, q] of invoicedByItem ?? []) if (items.has(itemId)) invoicedQty += q;
  const value = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
  const open = lines.reduce((s, l) => s + Math.max(0, l.quantity - l.receivedQty) * l.unitPrice, 0);
  const rate = toReportCurrency(1, po.currency, po.orderDate, currency);
  if (rate == null) onFxMissing();
  const conv = (n: number) => (rate == null ? null : round2(toReportCurrency(n, po.currency, po.orderDate, currency) ?? 0));
  return {
    poId: po.id,
    number: po.number,
    supplierId: po.supplierId,
    orderDate: po.orderDate,
    expectedDeliveryDate: po.expectedDeliveryDate,
    status: po.status,
    origin: po.origin,
    docCurrency: po.currency,
    orderedQty,
    receivedQty,
    invoicedQty,
    orderedValue: conv(value),
    openValue: conv(open),
    receivedPct: orderedQty > 0 ? round2((receivedQty / orderedQty) * 100) : 0,
    invoicedPct: orderedQty > 0 ? round2((Math.min(invoicedQty, orderedQty) / orderedQty) * 100) : 0,
    late: Boolean(po.expectedDeliveryDate) && po.expectedDeliveryDate < asOf && receivedQty < orderedQty && OPEN_PO.has(po.status),
  };
}

/* ─────────────────────────── Containers / shipments ─────────────────────────── */

/** Reference date for period filters: actual → expected arrival → ship date → created. */
export function shipmentReferenceDate(s: ImportShipmentRecord): string {
  return (s.actualArrivalDate || s.expectedArrivalDate || s.shipDate || s.createdAt).slice(0, 10);
}

function shipmentWarehouse(s: ImportShipmentRecord): string {
  if (s.stockPostedWarehouseId) return s.stockPostedWarehouseId;
  if (s.grDraftRef?.warehouseId) return s.grDraftRef.warehouseId;
  return s.purchaseOrderId ? (getPurchaseOrderById(s.purchaseOrderId)?.warehouseId ?? "") : "";
}

/**
 * Received qty per shipment item. PO-linked shipments receive through goods
 * receipts → PO line received qty (capped by the shipment qty); non-PO
 * shipments post stock once (`stockPostedAt`).
 */
function shipmentReceivedByItem(s: ImportShipmentRecord): Map<string, number> {
  const out = new Map<string, number>();
  const po = s.purchaseOrderId ? getPurchaseOrderById(s.purchaseOrderId) : undefined;
  for (const l of s.lines) {
    let got = 0;
    if (po) {
      const rec = po.lines.filter((pl) => pl.itemId === l.itemId).reduce((sum, pl) => sum + pl.receivedQty, 0);
      got = Math.min(l.quantity, rec);
    } else if (s.stockPostedAt) {
      got = l.quantity;
    }
    out.set(l.itemId, (out.get(l.itemId) ?? 0) + got);
  }
  return out;
}

function delayDays(s: ImportShipmentRecord, asOf: string): number {
  if (s.status !== "draft" && s.status !== "in_transit") return 0;
  if (!s.expectedArrivalDate || s.expectedArrivalDate >= asOf) return 0;
  return daysBetween(s.expectedArrivalDate, asOf);
}

export interface ShipmentReportRow {
  shipmentId: string;
  number: string;
  containerNumber: string;
  shippingCompany: string;
  loadingPort: string;
  arrivalPort: string;
  supplierId: string;
  purchaseOrderId: string | null;
  status: ImportShipmentStatus;
  shipDate: string;
  expectedArrivalDate: string;
  actualArrivalDate: string;
  refDate: string;
  expectedQty: number;
  receivedQty: number;
  receivedPct: number;
  /** Goods value (purchase value) in report currency. */
  goodsValue: number;
  /** Import charges in report currency (any worksheet status). */
  charges: number;
  costStatus: ImportCostStatus | null;
  importCostId: string | null;
  /** Goods + charges. */
  landedTotal: number;
  upliftPct: number | null;
  allocated: boolean;
  delayedDays: number;
}

export interface ShipmentsReport {
  rows: ShipmentReportRow[];
  count: number;
  byStatus: Record<ImportShipmentStatus, number>;
  goodsValue: number;
  charges: number;
  /** Charges on approved (allocated) worksheets only. */
  approvedCharges: number;
  landedTotal: number;
  upliftPct: number | null;
  expectedQty: number;
  receivedQty: number;
  receivedPct: number;
  delayed: number;
  inTransit: number;
  /** Shipments without any cost worksheet. */
  awaitingCosts: number;
  chargesByKind: { kind: ImportCostChargeKind; amount: number }[];
  fxMissing: number;
}

function costFor(shipmentId: string, costs: readonly ImportCostRecord[]): ImportCostRecord | undefined {
  return costs.find((c) => c.shipmentId === shipmentId);
}

function shipmentRow(
  s: ImportShipmentRecord,
  cost: ImportCostRecord | undefined,
  currency: ReportCurrency,
  itemId: string | undefined,
  asOf: string,
): ShipmentReportRow | null {
  const ref = shipmentReferenceDate(s);
  const rate = toReportCurrency(1, "USD", ref, currency);
  if (rate == null) return null;
  const conv = (usd: number) => toReportCurrency(usd, "USD", ref, currency) ?? 0;
  const lines = itemId ? s.lines.filter((l) => l.itemId === itemId) : s.lines;
  const received = shipmentReceivedByItem(s);
  const expectedQty = lines.reduce((sum, l) => sum + l.quantity, 0);
  const receivedQty = [...new Set(lines.map((l) => l.itemId))].reduce((sum, id) => sum + (received.get(id) ?? 0), 0);
  const goodsUsd = lines.reduce((sum, l) => sum + l.quantity * l.unitCost, 0);
  let chargesUsd = 0;
  if (cost) {
    if (!itemId) chargesUsd = importCostChargeTotal(cost);
    else {
      // Item share from the frozen allocation (or allocated unit costs) — never estimated.
      const snap = cost.allocationSnapshot?.filter((l) => l.itemId === itemId);
      if (snap && snap.length) chargesUsd = snap.reduce((sum, l) => sum + l.shareTotal, 0);
      else chargesUsd = lines.reduce((sum, l) => sum + (l.allocatedUnitCost == null ? 0 : (l.allocatedUnitCost - l.unitCost) * l.quantity), 0);
    }
  }
  const goodsValue = round2(conv(goodsUsd));
  const charges = round2(conv(chargesUsd));
  return {
    shipmentId: s.id,
    number: s.number,
    containerNumber: s.container.containerNumber,
    shippingCompany: s.container.shippingCompany,
    loadingPort: s.container.loadingPort,
    arrivalPort: s.container.arrivalPort,
    supplierId: s.supplierId,
    purchaseOrderId: s.purchaseOrderId,
    status: s.status,
    shipDate: s.shipDate,
    expectedArrivalDate: s.expectedArrivalDate,
    actualArrivalDate: s.actualArrivalDate,
    refDate: ref,
    expectedQty,
    receivedQty,
    receivedPct: expectedQty > 0 ? round2((receivedQty / expectedQty) * 100) : 0,
    goodsValue,
    charges,
    costStatus: cost ? importCostStatus(cost) : null,
    importCostId: cost?.id ?? null,
    landedTotal: round2(goodsValue + charges),
    upliftPct: goodsValue > EPS && cost ? round2((charges / goodsValue) * 100) : null,
    allocated: Boolean(cost?.allocatedAt),
    delayedDays: delayDays(s, asOf),
  };
}

/** Container / shipment operational report (TA2-CSM-06). */
export function buildShipmentsReport(filters: PurchaseReportFilters, asOf = todayIsoDate()): ShipmentsReport {
  const costs = listImportCosts();
  const byStatus: Record<ImportShipmentStatus, number> = { draft: 0, in_transit: 0, arrived: 0, cleared: 0, closed: 0, cancelled: 0 };
  const kinds = new Map<ImportCostChargeKind, number>();
  const rows: ShipmentReportRow[] = [];
  let fxMissing = 0;
  let approvedCharges = 0;
  for (const s of listImportShipments()) {
    if (s.status === "cancelled") continue;
    if (!inRange(shipmentReferenceDate(s), filters.from, filters.to)) continue;
    if (filters.supplierId && s.supplierId !== filters.supplierId) continue;
    if (filters.warehouseId && shipmentWarehouse(s) !== filters.warehouseId) continue;
    if (filters.itemId && !s.lines.some((l) => l.itemId === filters.itemId)) continue;
    const cost = costFor(s.id, costs);
    const row = shipmentRow(s, cost, filters.currency, filters.itemId, asOf);
    if (!row) {
      fxMissing += 1;
      continue;
    }
    rows.push(row);
    byStatus[s.status] += 1;
    if (row.allocated) approvedCharges += row.charges;
    if (cost && !filters.itemId) {
      for (const c of cost.charges) {
        const amt = toReportCurrency(c.amount, "USD", row.refDate, filters.currency) ?? 0;
        kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + amt);
      }
    }
  }
  rows.sort((a, b) => b.refDate.localeCompare(a.refDate) || b.number.localeCompare(a.number));
  const goodsValue = round2(rows.reduce((s, r) => s + r.goodsValue, 0));
  const charges = round2(rows.reduce((s, r) => s + r.charges, 0));
  const expectedQty = rows.reduce((s, r) => s + r.expectedQty, 0);
  const receivedQty = rows.reduce((s, r) => s + r.receivedQty, 0);
  return {
    rows,
    count: rows.length,
    byStatus,
    goodsValue,
    charges,
    approvedCharges: round2(approvedCharges),
    landedTotal: round2(goodsValue + charges),
    upliftPct: goodsValue > EPS ? round2((charges / goodsValue) * 100) : null,
    expectedQty,
    receivedQty,
    receivedPct: expectedQty > 0 ? round2((receivedQty / expectedQty) * 100) : 0,
    delayed: rows.filter((r) => r.delayedDays > 0).length,
    inTransit: byStatus.in_transit,
    awaitingCosts: rows.filter((r) => r.costStatus == null).length,
    chargesByKind: [...kinds.entries()]
      .map(([kind, amount]) => ({ kind, amount: round2(amount) }))
      .filter((k) => k.amount > EPS)
      .sort((a, b) => b.amount - a.amount),
    fxMissing,
  };
}

/* ─────────────────────────── Single shipment ─────────────────────────── */

export interface ShipmentLineReport {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  quantity: number;
  receivedQty: number;
  weightKg: number;
  /** Purchase unit cost, report currency. */
  unitCost: number;
  goodsValue: number;
  /** Allocated charges for the line, report currency (`null` until allocated). */
  allocatedCharges: number | null;
  /** Landed unit cost after approved allocation (`null` until allocated). */
  landedUnitCost: number | null;
}

export interface ShipmentDetail {
  shipment: ImportShipmentRecord;
  row: ShipmentReportRow;
  lines: ShipmentLineReport[];
  charges: { id: string; kind: ImportCostChargeKind; descriptionEn: string; descriptionAr: string; reference: string; amount: number }[];
  allocationMethod: ImportCostRecord["allocationMethod"] | null;
  history: ImportShipmentStatusHistoryEntry[];
  /** Posted / draft purchase invoices on the shipment's PO. */
  invoices: PurchaseInvoiceRecord[];
  receipts: ReturnType<typeof listGoodsReceipts>;
}

/** Full container / shipment report; `null` when unknown or no FX for its date. */
export function buildShipmentDetail(shipmentId: string, currency: ReportCurrency, asOf = todayIsoDate()): ShipmentDetail | null {
  const s = listImportShipments().find((x) => x.id === shipmentId || x.number === shipmentId);
  if (!s) return null;
  const cost = costFor(s.id, listImportCosts());
  const row = shipmentRow(s, cost, currency, undefined, asOf);
  if (!row) return null;
  const conv = (usd: number) => round2(toReportCurrency(usd, "USD", row.refDate, currency) ?? 0);
  const received = shipmentReceivedByItem(s);
  const snapshot = cost?.allocationSnapshot ?? null;
  const lines: ShipmentLineReport[] = s.lines.map((l) => {
    const snap = snapshot?.find((x) => x.itemId === l.itemId);
    const landedUsd = l.allocatedUnitCost ?? snap?.allocatedUnitCost ?? null;
    const chargesUsd = snap ? snap.shareTotal : landedUsd != null ? (landedUsd - l.unitCost) * l.quantity : null;
    return {
      itemId: l.itemId,
      ...itemNames(l.itemId, l.itemId),
      quantity: l.quantity,
      receivedQty: Math.min(l.quantity, received.get(l.itemId) ?? 0),
      weightKg: l.weightKg,
      unitCost: conv(l.unitCost),
      goodsValue: conv(l.unitCost * l.quantity),
      allocatedCharges: cost?.allocatedAt && chargesUsd != null ? conv(chargesUsd) : null,
      landedUnitCost: cost?.allocatedAt && landedUsd != null ? conv(landedUsd) : null,
    };
  });
  const history = s.statusHistory?.length
    ? [...s.statusHistory].sort((a, b) => a.at.localeCompare(b.at))
    : [{ status: s.status, at: s.updatedAt || s.createdAt }];
  const invoices = s.purchaseOrderId
    ? listPurchaseInvoices()
        .filter((inv) => inv.purchaseOrderId === s.purchaseOrderId && inv.status !== "void")
        .slice()
        .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate))
    : [];
  const receipts = s.purchaseOrderId
    ? listGoodsReceipts()
        .filter((gr) => gr.purchaseOrderId === s.purchaseOrderId)
        .slice()
        .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate))
    : [];
  return {
    shipment: s,
    row,
    lines,
    charges: (cost?.charges ?? []).map((c) => ({
      id: c.id,
      kind: c.kind,
      descriptionEn: c.descriptionEn,
      descriptionAr: c.descriptionAr,
      reference: c.reference ?? "",
      amount: conv(c.amount),
    })),
    allocationMethod: cost?.allocationMethod ?? null,
    history,
    invoices,
    receipts,
  };
}

/* ─────────────────────────── Item extras ─────────────────────────── */

export interface ItemLandedCost {
  /** Catalog purchase / master cost, report currency (`null` when missing / no FX). */
  catalogCost: number | null;
  /** Last approved landed unit cost (Annex §6.3 final item cost), report currency. */
  lastLandedCost: number | null;
  lastLandedAt: string | null;
  lastLandedShipmentId: string | null;
  /** Landed unit cost per allocated shipment containing the item. */
  shipments: { shipmentId: string; number: string; date: string; quantity: number; unitCost: number; landedUnitCost: number }[];
}

/** Landed cost trail for an item — approved allocations only, never estimated. */
export function itemLandedCost(itemId: string, currency: ReportCurrency, asOf = todayIsoDate()): ItemLandedCost {
  const item = getItemById(itemId);
  const catalog = item && item.costUsd > 0 ? toReportCurrency(item.costUsd, "USD", asOf, currency) : null;
  const landedAt = item?.lastLandedCostAt?.slice(0, 10) ?? asOf;
  const last =
    item?.lastLandedCostUsd != null && item.lastLandedCostUsd > 0
      ? toReportCurrency(item.lastLandedCostUsd, "USD", landedAt, currency)
      : null;
  const shipments: ItemLandedCost["shipments"] = [];
  for (const s of listImportShipments()) {
    if (s.status === "cancelled") continue;
    const ref = shipmentReferenceDate(s);
    for (const l of s.lines) {
      if (l.itemId !== itemId || l.allocatedUnitCost == null) continue;
      const unit = toReportCurrency(l.unitCost, "USD", ref, currency);
      const landed = toReportCurrency(l.allocatedUnitCost, "USD", ref, currency);
      if (unit == null || landed == null) continue;
      shipments.push({ shipmentId: s.id, number: s.number, date: ref, quantity: l.quantity, unitCost: round2(unit), landedUnitCost: round2(landed) });
    }
  }
  shipments.sort((a, b) => b.date.localeCompare(a.date));
  return {
    catalogCost: catalog == null ? null : round2(catalog),
    lastLandedCost: last == null ? null : round2(last),
    lastLandedAt: item?.lastLandedCostAt ?? null,
    lastLandedShipmentId: item?.lastLandedShipmentId ?? null,
    shipments,
  };
}
