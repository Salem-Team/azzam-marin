/**
 * Sales reports hub — period, customer and item analytics over posted sales.
 *
 * Annex 01 §التقارير / تقارير المبيعات:
 *   TA-11-01 daily / weekly / monthly / yearly sales reports.
 *   TA-11-02 sales by customer / by item.
 * Annex 02:
 *   TA2-PFI-01/02 — returns reduce revenue and reverse COGS for sellable qty;
 *     discounts reduce net sales; revenue ≠ profit; margin (on price) and
 *     markup (on cost) labelled separately; incomplete cost is flagged, never
 *     invented. Customer outstanding is shown apart from profit (TA2-PFI-02-04).
 *   TA2-CFM-01 — credit sales count as sales when invoiced, not as cash.
 *   TA2-FY-07 / AC-04 — reports filterable by fiscal year (period snap in UI).
 *
 * Business rules (same as the sales-invoices hub, so numbers reconcile):
 *   - Only posted invoices count as sales; drafts / cancelled are reported as
 *     document status only.
 *   - Invoice lines fall in the period by invoice date; posted returns fall in
 *     the period by return date (credit = invoice line net per unit × qty).
 *   - Amounts convert to the report currency at the document-date rate;
 *     documents without a rate are counted in `fxMissing` and excluded.
 *   - Cost is the FE estimate (last landed → catalog). Not an approved
 *     valuation engine (`DEC-TA2-COST-01`).
 *
 * Reads browser-local documents. Frontend projection — not a server ledger.
 */

import { getCustomerById } from "@/lib/customers-store";
import { convertEgpToUsd, convertUsdToEgp } from "@/lib/exchange-rates-store";
import { getItemById } from "@/lib/items-store";
import { computeProfitabilityMetrics } from "@/lib/profitability-math";
import { listReceiptsPayments, salesInvoiceEffectiveOutstanding } from "@/lib/receipts-payments-store";
import { returnCreditFor } from "@/lib/sales-invoices-hub";
import { listSalesInvoices, salesInvoiceLineNet, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import type { SalesInvoiceRecord, SalesPaymentMethod, SalesReturnCondition } from "@/types/sales";
import { resolveItemUnitCost } from "@/lib/item-unit-cost";
import { returnFxDate } from "@/lib/return-fx";

export type ReportCurrency = "USD" | "EGP";
export type SalesGranularity = "day" | "week" | "month" | "year";

export const SALES_GRANULARITIES: readonly SalesGranularity[] = ["day", "week", "month", "year"];
export const SALES_PAYMENT_METHODS: readonly SalesPaymentMethod[] = ["cash", "credit", "bank_transfer"];

export interface SalesReportFilters {
  /** Inclusive ISO date. */
  from: string;
  /** Inclusive ISO date. */
  to: string;
  currency: ReportCurrency;
  warehouseId?: string;
  customerId?: string;
  itemId?: string;
  /** TA3-SLP-04 — only invoices of this salesperson; "none" = without salesperson. */
  salespersonId?: string;
}

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function inRange(iso: string, from: string, to: string): boolean {
  const d = iso.slice(0, 10);
  return d >= from && d <= to;
}

/** Convert a document amount into the report currency at its date; `null` without a rate. */
export function toReportCurrency(
  amount: number,
  docCurrency: ReportCurrency,
  asOf: string,
  target: ReportCurrency,
): number | null {
  if (docCurrency === target) return amount;
  return target === "USD" ? convertEgpToUsd(amount, asOf) : convertUsdToEgp(amount, asOf);
}

function unitCostUsd(itemId: string): number | null {
  const r = resolveItemUnitCost(getItemById(itemId));
  return r.basis === "missing" || r.unitCost <= 0 ? null : r.unitCost;
}

/* ─────────────────────────── Period keys ─────────────────────────── */

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function utcNoon(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1, 12));
}

function isoOf(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function addDays(iso: string, days: number): string {
  const d = utcNoon(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return isoOf(d);
}

/** ISO-8601 week (Monday start) for a date. */
function isoWeek(iso: string): { year: number; week: number; monday: string } {
  const d = utcNoon(iso);
  const dow = d.getUTCDay() || 7;
  const monday = addDays(iso, 1 - dow);
  const thursday = utcNoon(addDays(iso, 4 - dow));
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1, 12);
  const week = Math.floor((thursday.getTime() - jan1) / 86_400_000 / 7) + 1;
  return { year, week, monday };
}

function mondayOfIsoWeek(year: number, week: number): string {
  const jan4 = new Date(Date.UTC(year, 0, 4, 12));
  const dow = jan4.getUTCDay() || 7;
  const w1 = isoOf(jan4);
  return addDays(addDays(w1, 1 - dow), (week - 1) * 7);
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Stable bucket key: `2026-03-15` · `2026-W11` · `2026-03` · `2026`. */
export function periodKeyFor(iso: string, g: SalesGranularity): string {
  if (g === "day") return iso.slice(0, 10);
  if (g === "month") return iso.slice(0, 7);
  if (g === "year") return iso.slice(0, 4);
  const w = isoWeek(iso);
  return `${w.year}-W${pad2(w.week)}`;
}

export interface SalesPeriodRange {
  key: string;
  granularity: SalesGranularity;
  from: string;
  to: string;
}

/** Parse a period key from a URL; `null` when malformed. */
export function parsePeriodKey(raw: string): SalesPeriodRange | null {
  const key = raw.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    if (isoOf(utcNoon(iso)) !== iso) return null;
    return { key, granularity: "day", from: iso, to: iso };
  }
  m = /^(\d{4})-W(\d{2})$/.exec(key);
  if (m) {
    const year = Number(m[1]);
    const week = Number(m[2]);
    if (week < 1 || week > 53) return null;
    const monday = mondayOfIsoWeek(year, week);
    if (isoWeek(monday).year !== year) return null;
    return { key, granularity: "week", from: monday, to: addDays(monday, 6) };
  }
  m = /^(\d{4})-(\d{2})$/.exec(key);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    if (month < 1 || month > 12) return null;
    return {
      key,
      granularity: "month",
      from: `${m[1]}-${m[2]}-01`,
      to: `${m[1]}-${m[2]}-${pad2(lastDayOfMonth(year, month))}`,
    };
  }
  m = /^(\d{4})$/.exec(key);
  if (m) return { key, granularity: "year", from: `${m[1]}-01-01`, to: `${m[1]}-12-31` };
  return null;
}

/** The bucket immediately before / after a period key. */
export function shiftPeriodKey(key: string, step: -1 | 1): string | null {
  const p = parsePeriodKey(key);
  if (!p) return null;
  if (p.granularity === "day") return addDays(p.from, step);
  if (p.granularity === "week") return periodKeyFor(addDays(p.from, step * 7), "week");
  if (p.granularity === "year") return String(Number(key) + step);
  let y = Number(key.slice(0, 4));
  let mo = Number(key.slice(5, 7)) + step;
  if (mo < 1) {
    mo = 12;
    y -= 1;
  } else if (mo > 12) {
    mo = 1;
    y += 1;
  }
  return `${y}-${pad2(mo)}`;
}

/** Every bucket key covering an inclusive range, in order. */
export function periodKeysBetween(from: string, to: string, g: SalesGranularity): string[] {
  const keys: string[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 800) {
    const key = periodKeyFor(cursor, g);
    if (keys[keys.length - 1] !== key) keys.push(key);
    const range = parsePeriodKey(key);
    cursor = range ? addDays(range.to, 1) : addDays(cursor, 1);
    guard += 1;
  }
  return keys;
}

/** Sensible default bucket size for a range. */
export function autoGranularity(from: string, to: string): SalesGranularity {
  const days = Math.round((utcNoon(to).getTime() - utcNoon(from).getTime()) / 86_400_000) + 1;
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  if (days <= 800) return "month";
  return "year";
}

/** Next-finer bucket used inside a period report. */
export function childGranularity(g: SalesGranularity): SalesGranularity | null {
  if (g === "year") return "month";
  if (g === "month" || g === "week") return "day";
  return null;
}

/** The same-length window immediately before a range. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const days = Math.round((utcNoon(to).getTime() - utcNoon(from).getTime()) / 86_400_000) + 1;
  const prevTo = addDays(from, -1);
  return { from: addDays(prevTo, -(days - 1)), to: prevTo };
}

/* ─────────────────────────── Facts ─────────────────────────── */

/** One posted invoice line (sale) or posted return line, in report currency. */
export interface SalesFact {
  /** Stable row id: document id + line index. */
  id: string;
  kind: "sale" | "return";
  /** Invoice date for sales, return date for returns. */
  date: string;
  invoiceId: string;
  invoiceNumber: string;
  returnId?: string;
  returnNumber?: string;
  customerId: string;
  warehouseId: string;
  paymentMethod: SalesPaymentMethod;
  docCurrency: ReportCurrency;
  itemId: string;
  itemCode: string;
  quantity: number;
  condition?: SalesReturnCondition;
  /** Report currency. Sales: qty × price. Returns: 0. */
  gross: number;
  /** Report currency. Sales: line discount. Returns: 0. */
  discount: number;
  /** Report currency, signed: + for sales, − for return credit. */
  net: number;
  /** Signed COGS estimate in report currency; `null` when the item has no cost. */
  cogs: number | null;
}

interface FactSet {
  facts: SalesFact[];
  fxMissing: number;
  /** Posted invoices in range (pre item-filter) keyed by id. */
  invoices: Map<string, SalesInvoiceRecord>;
  draftCount: number;
  cancelledCount: number;
  drafts: SalesInvoiceRecord[];
}

function collectFacts(f: SalesReportFilters): FactSet {
  const facts: SalesFact[] = [];
  const invoices = new Map<string, SalesInvoiceRecord>();
  const all = listSalesInvoices();
  const byId = new Map(all.map((i) => [i.id, i]));
  let fxMissing = 0;
  let draftCount = 0;
  let cancelledCount = 0;
  const drafts: SalesInvoiceRecord[] = [];
  const cur = f.currency;

  for (const inv of all) {
    if (!inRange(inv.invoiceDate, f.from, f.to)) continue;
    if (f.warehouseId && inv.warehouseId !== f.warehouseId) continue;
    if (f.customerId && inv.customerId !== f.customerId) continue;
    if (f.salespersonId && (inv.salespersonId ?? "none") !== f.salespersonId) continue;
    if (f.itemId && !inv.lines.some((l) => l.itemId === f.itemId)) continue;
    if (inv.status === "draft") {
      draftCount += 1;
      drafts.push(inv);
      continue;
    }
    if (inv.status === "cancelled") {
      cancelledCount += 1;
      continue;
    }
    if (inv.status !== "posted") continue;
    // Probe the rate once per document so a missing rate excludes the whole invoice.
    if (toReportCurrency(1, inv.currency, inv.invoiceDate, cur) == null) {
      fxMissing += 1;
      continue;
    }
    invoices.set(inv.id, inv);
    inv.lines.forEach((line, idx) => {
      if (f.itemId && line.itemId !== f.itemId) return;
      const conv = (n: number) => toReportCurrency(n, inv.currency, inv.invoiceDate, cur) ?? 0;
      const unit = unitCostUsd(line.itemId);
      facts.push({
        id: `${inv.id}:${idx}`,
        kind: "sale",
        date: inv.invoiceDate,
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        customerId: inv.customerId,
        warehouseId: inv.warehouseId,
        paymentMethod: inv.paymentMethod,
        docCurrency: inv.currency,
        itemId: line.itemId,
        itemCode: line.itemCode,
        quantity: line.quantity,
        gross: conv(line.quantity * line.unitPrice),
        discount: conv(Math.min(line.discount, line.quantity * line.unitPrice)),
        net: conv(salesInvoiceLineNet(line)),
        cogs: unit == null ? null : (toReportCurrency(unit * line.quantity, "USD", inv.invoiceDate, cur) ?? null),
      });
    });
  }

  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted" || !inRange(ret.returnDate, f.from, f.to)) continue;
    const inv = byId.get(ret.invoiceId);
    if (!inv || inv.status !== "posted") continue;
    if (f.warehouseId && ret.warehouseId !== f.warehouseId) continue;
    if (f.customerId && inv.customerId !== f.customerId) continue;
    // NEW-B03 / REM-CD-05: convert at the original invoice rate.
    const fxDate = returnFxDate(ret, inv);
    if (toReportCurrency(1, inv.currency, fxDate, cur) == null) {
      fxMissing += 1;
      continue;
    }
    ret.lines.forEach((line, idx) => {
      if (f.itemId && line.itemId !== f.itemId) return;
      const invLine = inv.lines.find((l) => l.itemId === line.itemId);
      if (!invLine || invLine.quantity <= 0) return;
      const credit = (salesInvoiceLineNet(invLine) / invLine.quantity) * line.quantity;
      const unit = unitCostUsd(line.itemId);
      const sellable = line.condition === "sellable";
      facts.push({
        id: `${ret.id}:${idx}`,
        kind: "return",
        date: ret.returnDate,
        invoiceId: inv.id,
        invoiceNumber: inv.number,
        returnId: ret.id,
        returnNumber: ret.number,
        customerId: inv.customerId,
        warehouseId: ret.warehouseId,
        paymentMethod: inv.paymentMethod,
        docCurrency: inv.currency,
        itemId: line.itemId,
        itemCode: invLine.itemCode,
        quantity: line.quantity,
        condition: line.condition,
        gross: 0,
        discount: 0,
        net: -(toReportCurrency(credit, inv.currency, fxDate, cur) ?? 0),
        // Damaged / quarantined returns do not restore saleable stock → COGS stays.
        cogs: !sellable
          ? 0
          : unit == null
            ? null
            : -(toReportCurrency(unit * line.quantity, "USD", fxDate, cur) ?? 0),
      });
    });
  }

  drafts.sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.number.localeCompare(a.number));
  return { facts, fxMissing, invoices, draftCount, cancelledCount, drafts };
}

/* ─────────────────────────── Aggregates ─────────────────────────── */

export interface SalesTotals {
  gross: number;
  discounts: number;
  /** Invoice net (after discounts, before returns). */
  invoiceNet: number;
  returns: number;
  /** invoiceNet − returns. */
  netSales: number;
  invoiceCount: number;
  returnDocCount: number;
  avgInvoice: number;
  customerCount: number;
  itemCount: number;
  unitsSold: number;
  unitsReturned: number;
  netUnits: number;
  cogs: number | null;
  grossProfit: number | null;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
  discountPct: number;
  returnRatePct: number;
}

function totalsOf(facts: readonly SalesFact[]): SalesTotals {
  let gross = 0;
  let discounts = 0;
  let invoiceNet = 0;
  let returns = 0;
  let unitsSold = 0;
  let unitsReturned = 0;
  let cogs = 0;
  let costIncomplete = false;
  const invoices = new Set<string>();
  const returnDocs = new Set<string>();
  const customers = new Set<string>();
  const items = new Set<string>();
  for (const f of facts) {
    if (f.cogs == null) costIncomplete = true;
    else cogs += f.cogs;
    if (f.kind === "sale") {
      gross += f.gross;
      discounts += f.discount;
      invoiceNet += f.net;
      unitsSold += f.quantity;
      invoices.add(f.invoiceId);
      customers.add(f.customerId);
      items.add(f.itemId);
    } else {
      returns += -f.net;
      unitsReturned += f.quantity;
      if (f.returnId) returnDocs.add(f.returnId);
    }
  }
  const netSales = invoiceNet - returns;
  const hasSales = invoices.size > 0 || returns > 0;
  const metrics = hasSales && !costIncomplete ? computeProfitabilityMetrics(netSales, cogs) : null;
  return {
    gross: round2(gross),
    discounts: round2(discounts),
    invoiceNet: round2(invoiceNet),
    returns: round2(returns),
    netSales: round2(netSales),
    invoiceCount: invoices.size,
    returnDocCount: returnDocs.size,
    avgInvoice: invoices.size > 0 ? round2(invoiceNet / invoices.size) : 0,
    customerCount: customers.size,
    itemCount: items.size,
    unitsSold,
    unitsReturned,
    netUnits: unitsSold - unitsReturned,
    cogs: metrics ? round2(metrics.cogs) : null,
    grossProfit: metrics ? round2(metrics.grossProfit) : null,
    grossMarginPct: metrics?.grossMarginPct ?? null,
    markupPct: metrics?.markupPct ?? null,
    costIncomplete: hasSales && costIncomplete,
    discountPct: gross > 0 ? round2((discounts / gross) * 100) : 0,
    returnRatePct: invoiceNet > 0 ? round2((returns / invoiceNet) * 100) : 0,
  };
}

export interface SalesSeriesPoint {
  key: string;
  from: string;
  to: string;
  gross: number;
  discounts: number;
  returns: number;
  netSales: number;
  invoiceCount: number;
  netUnits: number;
}

function seriesOf(facts: readonly SalesFact[], from: string, to: string, g: SalesGranularity): SalesSeriesPoint[] {
  const map = new Map<string, SalesSeriesPoint & { inv: Set<string> }>();
  for (const key of periodKeysBetween(from, to, g)) {
    const r = parsePeriodKey(key)!;
    map.set(key, { key, from: r.from, to: r.to, gross: 0, discounts: 0, returns: 0, netSales: 0, invoiceCount: 0, netUnits: 0, inv: new Set() });
  }
  for (const f of facts) {
    const p = map.get(periodKeyFor(f.date, g));
    if (!p) continue;
    if (f.kind === "sale") {
      p.gross += f.gross;
      p.discounts += f.discount;
      p.netUnits += f.quantity;
      p.inv.add(f.invoiceId);
    } else {
      p.returns += -f.net;
      p.netUnits -= f.quantity;
    }
    p.netSales += f.net;
  }
  return [...map.values()].map(({ inv, ...p }) => ({
    ...p,
    gross: round2(p.gross),
    discounts: round2(p.discounts),
    returns: round2(p.returns),
    netSales: round2(p.netSales),
    invoiceCount: inv.size,
  }));
}

export interface PaymentMixRow {
  method: SalesPaymentMethod;
  invoices: number;
  netSales: number;
}

function paymentMixOf(facts: readonly SalesFact[]): PaymentMixRow[] {
  const map = new Map(SALES_PAYMENT_METHODS.map((m) => [m, { method: m, inv: new Set<string>(), netSales: 0 }]));
  for (const f of facts) {
    const row = map.get(f.paymentMethod)!;
    row.netSales += f.net;
    if (f.kind === "sale") row.inv.add(f.invoiceId);
  }
  return [...map.values()].map((r) => ({ method: r.method, invoices: r.inv.size, netSales: round2(r.netSales) }));
}

export interface CustomerSalesRow {
  customerId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  invoices: number;
  gross: number;
  discounts: number;
  returns: number;
  netSales: number;
  netUnits: number;
  sharePct: number;
  grossProfit: number | null;
  lastSale: string | null;
}

function customersOf(facts: readonly SalesFact[], netTotal: number): CustomerSalesRow[] {
  const map = new Map<string, { facts: SalesFact[] }>();
  for (const f of facts) {
    const row = map.get(f.customerId) ?? { facts: [] };
    row.facts.push(f);
    map.set(f.customerId, row);
  }
  return [...map.entries()]
    .map(([customerId, { facts: fs }]) => {
      const t = totalsOf(fs);
      const c = getCustomerById(customerId);
      const last = fs.filter((x) => x.kind === "sale").reduce<string | null>((m, x) => (m == null || x.date > m ? x.date : m), null);
      return {
        customerId,
        code: c?.code ?? customerId,
        nameEn: c?.nameEn || c?.nameAr || customerId,
        nameAr: c?.nameAr || c?.nameEn || customerId,
        invoices: t.invoiceCount,
        gross: t.gross,
        discounts: t.discounts,
        returns: t.returns,
        netSales: t.netSales,
        netUnits: t.netUnits,
        sharePct: netTotal > EPS ? round2((t.netSales / netTotal) * 100) : 0,
        grossProfit: t.grossProfit,
        lastSale: last,
      };
    })
    .sort((a, b) => b.netSales - a.netSales);
}

export interface ItemSalesRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  unitsSold: number;
  unitsReturned: number;
  netUnits: number;
  netSales: number;
  avgPrice: number;
  customers: number;
  sharePct: number;
  grossProfit: number | null;
  grossMarginPct: number | null;
}

function itemsOf(facts: readonly SalesFact[], netTotal: number): ItemSalesRow[] {
  const map = new Map<string, SalesFact[]>();
  for (const f of facts) {
    const list = map.get(f.itemId) ?? [];
    list.push(f);
    map.set(f.itemId, list);
  }
  return [...map.entries()]
    .map(([itemId, fs]) => {
      const t = totalsOf(fs);
      const item = getItemById(itemId);
      return {
        itemId,
        itemCode: item?.itemCode ?? fs[0]?.itemCode ?? itemId,
        nameEn: item?.nameEn || item?.nameAr || fs[0]?.itemCode || itemId,
        nameAr: item?.nameAr || item?.nameEn || fs[0]?.itemCode || itemId,
        unitsSold: t.unitsSold,
        unitsReturned: t.unitsReturned,
        netUnits: t.netUnits,
        netSales: t.netSales,
        avgPrice: t.unitsSold > 0 ? round2(t.invoiceNet / t.unitsSold) : 0,
        customers: t.customerCount,
        sharePct: netTotal > EPS ? round2((t.netSales / netTotal) * 100) : 0,
        grossProfit: t.grossProfit,
        grossMarginPct: t.grossMarginPct,
      };
    })
    .sort((a, b) => b.netSales - a.netSales || b.netUnits - a.netUnits);
}

export interface WarehouseSalesRow {
  warehouseId: string;
  invoices: number;
  netSales: number;
  netUnits: number;
  sharePct: number;
}

function warehousesOf(facts: readonly SalesFact[], netTotal: number): WarehouseSalesRow[] {
  const map = new Map<string, { inv: Set<string>; net: number; units: number }>();
  for (const f of facts) {
    const row = map.get(f.warehouseId) ?? { inv: new Set<string>(), net: 0, units: 0 };
    row.net += f.net;
    row.units += f.kind === "sale" ? f.quantity : -f.quantity;
    if (f.kind === "sale") row.inv.add(f.invoiceId);
    map.set(f.warehouseId, row);
  }
  return [...map.entries()]
    .map(([warehouseId, r]) => ({
      warehouseId,
      invoices: r.inv.size,
      netSales: round2(r.net),
      netUnits: r.units,
      sharePct: netTotal > EPS ? round2((r.net / netTotal) * 100) : 0,
    }))
    .sort((a, b) => b.netSales - a.netSales);
}

/** One invoice's contribution to a report (after item filter). */
export interface InvoiceSalesRow {
  invoiceId: string;
  number: string;
  date: string;
  customerId: string;
  warehouseId: string;
  paymentMethod: SalesPaymentMethod;
  docCurrency: ReportCurrency;
  units: number;
  gross: number;
  discounts: number;
  netSales: number;
}

function invoicesOf(facts: readonly SalesFact[]): InvoiceSalesRow[] {
  const map = new Map<string, InvoiceSalesRow>();
  for (const f of facts) {
    if (f.kind !== "sale") continue;
    const row =
      map.get(f.invoiceId) ??
      ({
        invoiceId: f.invoiceId,
        number: f.invoiceNumber,
        date: f.date,
        customerId: f.customerId,
        warehouseId: f.warehouseId,
        paymentMethod: f.paymentMethod,
        docCurrency: f.docCurrency,
        units: 0,
        gross: 0,
        discounts: 0,
        netSales: 0,
      } satisfies InvoiceSalesRow);
    row.units += f.quantity;
    row.gross = round2(row.gross + f.gross);
    row.discounts = round2(row.discounts + f.discount);
    row.netSales = round2(row.netSales + f.net);
    map.set(f.invoiceId, row);
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

/** One posted return document's contribution to a report. */
export interface ReturnSalesRow {
  returnId: string;
  number: string;
  date: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  units: number;
  sellableUnits: number;
  credit: number;
}

function returnsOf(facts: readonly SalesFact[]): ReturnSalesRow[] {
  const map = new Map<string, ReturnSalesRow>();
  for (const f of facts) {
    if (f.kind !== "return" || !f.returnId) continue;
    const row =
      map.get(f.returnId) ??
      ({
        returnId: f.returnId,
        number: f.returnNumber ?? f.returnId,
        date: f.date,
        invoiceId: f.invoiceId,
        invoiceNumber: f.invoiceNumber,
        customerId: f.customerId,
        units: 0,
        sellableUnits: 0,
        credit: 0,
      } satisfies ReturnSalesRow);
    row.units += f.quantity;
    if (f.condition === "sellable") row.sellableUnits += f.quantity;
    row.credit = round2(row.credit - f.net);
    map.set(f.returnId, row);
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/* ─────────────────────────── Report ─────────────────────────── */

export interface SalesReport {
  filters: SalesReportFilters;
  totals: SalesTotals;
  granularity: SalesGranularity;
  series: SalesSeriesPoint[];
  paymentMix: PaymentMixRow[];
  customers: CustomerSalesRow[];
  items: ItemSalesRow[];
  warehouses: WarehouseSalesRow[];
  invoices: InvoiceSalesRow[];
  returns: ReturnSalesRow[];
  facts: SalesFact[];
  draftCount: number;
  cancelledCount: number;
  /** Draft invoices in scope — not sales until posted; editable from the report. */
  drafts: SalesInvoiceRecord[];
  /** Documents excluded for lack of an FX rate on their date. */
  fxMissing: number;
}

export function buildSalesReport(filters: SalesReportFilters, granularity?: SalesGranularity): SalesReport {
  const { facts, fxMissing, draftCount, cancelledCount, drafts } = collectFacts(filters);
  const totals = totalsOf(facts);
  const g = granularity ?? autoGranularity(filters.from, filters.to);
  return {
    filters,
    totals,
    granularity: g,
    series: seriesOf(facts, filters.from, filters.to, g),
    paymentMix: paymentMixOf(facts),
    customers: customersOf(facts, totals.netSales),
    items: itemsOf(facts, totals.netSales),
    warehouses: warehousesOf(facts, totals.netSales),
    invoices: invoicesOf(facts),
    returns: returnsOf(facts),
    facts,
    draftCount,
    cancelledCount,
    drafts,
    fxMissing,
  };
}

/** Re-bucket an existing report's facts without re-reading the stores. */
export function salesSeriesFor(report: SalesReport, g: SalesGranularity): SalesSeriesPoint[] {
  if (g === report.granularity) return report.series;
  return seriesOf(report.facts, report.filters.from, report.filters.to, g);
}

/** Period-over-period change in %, `null` when the base is zero. */
export function changePct(current: number, previous: number): number | null {
  if (Math.abs(previous) < EPS) return null;
  return round2(((current - previous) / Math.abs(previous)) * 100);
}

/* ─────────────────────────── Customer extras ─────────────────────────── */

export interface CustomerReceivable {
  /** Open balance on all posted invoices (not period-limited), report currency. */
  outstanding: number;
  openInvoices: number;
  /** Invoice-linked receipts dated in the period (TA2-CFM-01). */
  collectedInPeriod: number;
}

/**
 * AR position for a customer — kept apart from sales/profit (TA2-PFI-02-04).
 * Same open-balance rule as the invoices hub: total − posted returns − posted receipts.
 */
export function customerReceivable(
  customerId: string,
  filters: Pick<SalesReportFilters, "from" | "to" | "currency">,
): CustomerReceivable {
  const receipts = listReceiptsPayments().filter((v) => v.type === "receipt" && v.status === "posted" && v.salesInvoiceId);
  const returns = listSalesReturns().filter((r) => r.status === "posted");
  let outstanding = 0;
  let openInvoices = 0;
  let collectedInPeriod = 0;
  for (const inv of listSalesInvoices()) {
    if (inv.customerId !== customerId || inv.status !== "posted") continue;
    const credit = returns.filter((r) => r.invoiceId === inv.id).reduce((s, r) => s + returnCreditFor(r, inv), 0);
    const linked = receipts.filter((v) => v.salesInvoiceId === inv.id);
    const collected = linked.reduce((s, v) => s + v.amount, 0);
    // Linked figure, then the FIFO share of unlinked receipts (same rule as AR aging — D2).
    const open = Math.min(salesInvoiceTotal(inv) - credit - collected, salesInvoiceEffectiveOutstanding(inv.id));
    if (open > EPS) {
      const conv = toReportCurrency(open, inv.currency, inv.invoiceDate, filters.currency);
      if (conv != null) {
        outstanding += conv;
        openInvoices += 1;
      }
    }
    for (const v of linked) {
      if (!inRange(v.documentDate, filters.from, filters.to)) continue;
      collectedInPeriod += toReportCurrency(v.amount, v.currency, v.documentDate, filters.currency) ?? 0;
    }
  }
  return { outstanding: round2(outstanding), openInvoices, collectedInPeriod: round2(collectedInPeriod) };
}
