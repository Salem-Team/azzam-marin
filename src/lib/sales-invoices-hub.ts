/**
 * Sales invoices hub — list dashboard and invoice record projections.
 *
 * Annex 01 §9.2 (TA-09-02-*): cash, credit and bank-transfer sales; invoice
 * carries customer, items, quantities, prices and totals.
 * Annex 01 §9.3 / §10.3: returns credit and customer dues per invoice.
 * Annex 02 TA2-PFI-01/02: gross profit, margin % (on selling price) and
 * markup % (on cost) labelled separately; incomplete cost is flagged, never
 * invented. TA2-CFM-01: credit sales are not cash until collected.
 * Annex 02 TA2-APW: discount approval gate (see sales-invoices-store).
 *
 * Reads browser-local documents. Amounts stay in the invoice currency on the
 * record; dashboard totals use a USD equivalent at the document-date rate and
 * count documents without a rate. Frontend projection — not a server ledger.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import { listStockMovements, type StockMovement } from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import {
  computeProfitabilityMetrics,
  } from "@/lib/profitability-math";
import {
  listReceiptsPayments,
  salesInvoiceEffectiveOutstanding,
} from "@/lib/receipts-payments-store";
import {
  listSalesInvoices,
  salesInvoiceDiscount,
  salesInvoiceDiscountPct,
  salesInvoiceGross,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { postedDiscountsForSalesInvoice } from "@/lib/settlement-discounts-store";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type {
  SalesInvoiceRecord,
  SalesPaymentMethod,
  SalesReturnRecord,
} from "@/types/sales";
import { resolveItemUnitCost } from "@/lib/item-unit-cost";
import { returnFxDate } from "@/lib/return-fx";

type Currency = "USD" | "EGP";

export interface SalesHubPeriod {
  /** Inclusive ISO date (YYYY-MM-DD). */
  from: string;
  /** Inclusive ISO date (YYYY-MM-DD). */
  to: string;
}

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function inPeriod(iso: string, period?: SalesHubPeriod): boolean {
  if (!period) return true;
  const d = iso.slice(0, 10);
  return d >= period.from && d <= period.to;
}

/** USD equivalent at the document-date rate; `null` when no rate exists. */
export function salesToUsd(amount: number, currency: Currency, asOf: string): number | null {
  if (currency === "USD") return amount;
  return convertEgpToUsd(amount, asOf);
}

function daysBetween(from: string, to: string): number {
  const a = new Date(`${from.slice(0, 10)}T12:00:00Z`).getTime();
  const b = new Date(`${to.slice(0, 10)}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/* ─────────────────────────── Per-invoice financials ─────────────────────────── */

/** Where the invoice stands on collection. */
export type InvoiceSettlementState =
  | "draft"
  | "cancelled"
  | "unpaid"
  | "partial"
  | "settled";

export interface InvoiceFinancials {
  /** Before line discounts. */
  gross: number;
  discount: number;
  discountPct: number;
  /** Invoice total (after discounts). */
  total: number;
  /** Posted sales returns credited against the invoice. */
  returnsCredit: number;
  /** Posted customer receipts linked to the invoice (incl. cash settlement). */
  collected: number;
  /**
   * Customer receipts not linked to any invoice that FIFO applies to this one
   * (oldest invoice first) — the rule AR aging, statements and the receipt cap use.
   */
  onAccountApplied: number;
  /** Posted discounts allowed linked to the invoice (TA3-SDS-01) — no cash. */
  settlementDiscount: number;
  /** total − returns − collected − settlement discounts − onAccountApplied, floored at 0 (posted only). */
  outstanding: number;
  settlement: InvoiceSettlementState;
  /** Days since invoice date (no due-date field on sales invoices). */
  ageDays: number;
}

/** Return credit = invoice line net per unit × returned qty (same rule as AR). */
export function returnCreditFor(ret: SalesReturnRecord, inv: SalesInvoiceRecord): number {
  let credit = 0;
  for (const line of ret.lines) {
    const invLine = inv.lines.find((l) => l.itemId === line.itemId);
    if (!invLine || invLine.quantity <= 0) continue;
    credit += (salesInvoiceLineNet(invLine) / invLine.quantity) * line.quantity;
  }
  return round2(credit);
}

interface DocIndex {
  returnsByInvoice: Map<string, SalesReturnRecord[]>;
  receiptsByInvoice: Map<string, ReceiptPaymentRecord[]>;
}

function buildDocIndex(): DocIndex {
  const returnsByInvoice = new Map<string, SalesReturnRecord[]>();
  for (const ret of listSalesReturns()) {
    const list = returnsByInvoice.get(ret.invoiceId) ?? [];
    list.push(ret);
    returnsByInvoice.set(ret.invoiceId, list);
  }
  const receiptsByInvoice = new Map<string, ReceiptPaymentRecord[]>();
  for (const v of listReceiptsPayments()) {
    if (!v.salesInvoiceId || v.type !== "receipt") continue;
    const list = receiptsByInvoice.get(v.salesInvoiceId) ?? [];
    list.push(v);
    receiptsByInvoice.set(v.salesInvoiceId, list);
  }
  return { returnsByInvoice, receiptsByInvoice };
}

function financialsWith(
  inv: SalesInvoiceRecord,
  index: DocIndex,
  asOf: string,
): InvoiceFinancials {
  const gross = round2(salesInvoiceGross(inv));
  const discount = round2(salesInvoiceDiscount(inv));
  const total = round2(salesInvoiceTotal(inv));
  const base = {
    gross,
    discount,
    discountPct: salesInvoiceDiscountPct(inv),
    total,
    ageDays: Math.max(0, daysBetween(inv.invoiceDate, asOf)),
  };
  if (inv.status !== "posted") {
    return {
      ...base,
      returnsCredit: 0,
      collected: 0,
      onAccountApplied: 0,
      settlementDiscount: 0,
      outstanding: 0,
      settlement: inv.status === "draft" ? "draft" : "cancelled",
    };
  }
  const returnsCredit = round2(
    (index.returnsByInvoice.get(inv.id) ?? [])
      .filter((r) => r.status === "posted")
      .reduce((s, r) => s + returnCreditFor(r, inv), 0),
  );
  const collected = round2(
    (index.receiptsByInvoice.get(inv.id) ?? [])
      .filter((v) => v.status === "posted")
      .reduce((s, v) => s + v.amount, 0),
  );
  const settlementDiscount = round2(postedDiscountsForSalesInvoice(inv.id).reduce((s, d) => s + d.amount, 0));
  const linked = round2(Math.max(0, total - returnsCredit - collected - settlementDiscount));
  // EQ-14: unlinked receipts settle the oldest invoices first. Without this the
  // invoice showed more due than aging and the receipt form would accept.
  // The FIFO figure already nets settlement discounts (TA3-SDS-01).
  const outstanding = round2(Math.min(linked, salesInvoiceEffectiveOutstanding(inv.id)));
  const onAccountApplied = round2(linked - outstanding);
  const settlement: InvoiceSettlementState =
    outstanding <= EPS
      ? "settled"
      : collected + settlementDiscount > EPS || onAccountApplied > EPS
        ? "partial"
        : "unpaid";
  return { ...base, returnsCredit, collected, settlementDiscount, onAccountApplied, outstanding, settlement };
}

export function salesInvoiceFinancials(
  inv: SalesInvoiceRecord,
  asOf: string = todayIsoDate(),
): InvoiceFinancials {
  return financialsWith(inv, buildDocIndex(), asOf);
}

/* ─────────────────────────── Profitability (TA2-PFI-01) ─────────────────────────── */

export interface InvoiceLineProfit {
  itemId: string;
  quantity: number;
  returnedSellable: number;
  /** Line net in invoice currency. */
  netRevenue: number;
  /** Estimate unit cost (USD) — null when the item has no positive cost. */
  unitCostUsd: number | null;
  costBasis: "last_landed" | "catalog_cost" | "missing";
}

export interface InvoiceProfitability {
  /** Net revenue after returns (USD eq). */
  revenueUsd: number | null;
  cogsUsd: number | null;
  grossProfitUsd: number | null;
  grossMarginPct: number | null;
  markupPct: number | null;
  /** A line lacked a positive cost estimate — profit not shown. */
  costIncomplete: boolean;
  /** EGP invoice without a rate on its date. */
  fxMissing: boolean;
  lines: InvoiceLineProfit[];
}

function unitCostOf(itemId: string) {
  const r = resolveItemUnitCost(getItemById(itemId));
  const missing = r.basis === "missing" || r.unitCost <= 0;
  return { cost: missing ? null : r.unitCost, basis: missing ? ("missing" as const) : r.basis };
}

/**
 * Invoice-level estimate profit. Returns reduce revenue by their credit and
 * reverse COGS for sellable returned qty (default `DEC-TA2-PFI-RET`). Cost
 * basis is the FE estimate (`DEC-TA2-COST-01` open) — not an approved engine.
 */
export function salesInvoiceProfitability(
  inv: SalesInvoiceRecord,
  returns: readonly SalesReturnRecord[] = listSalesReturns(),
): InvoiceProfitability {
  const posted = returns.filter((r) => r.invoiceId === inv.id && r.status === "posted");
  const lines: InvoiceLineProfit[] = inv.lines.map((l) => {
    const c = unitCostOf(l.itemId);
    const returnedSellable = posted.reduce(
      (s, r) =>
        s +
        r.lines
          .filter((rl) => rl.itemId === l.itemId && rl.condition === "sellable")
          .reduce((t, rl) => t + rl.quantity, 0),
      0,
    );
    return {
      itemId: l.itemId,
      quantity: l.quantity,
      returnedSellable,
      netRevenue: round2(salesInvoiceLineNet(l)),
      unitCostUsd: c.cost,
      costBasis: c.basis,
    };
  });
  const costIncomplete = lines.some((l) => l.unitCostUsd == null);
  const returnsCredit = posted.reduce((s, r) => s + returnCreditFor(r, inv), 0);
  const revenue = salesToUsd(salesInvoiceTotal(inv) - returnsCredit, inv.currency, inv.invoiceDate);
  const fxMissing = revenue == null;
  if (fxMissing || costIncomplete) {
    return {
      revenueUsd: revenue == null ? null : round2(revenue),
      cogsUsd: null,
      grossProfitUsd: null,
      grossMarginPct: null,
      markupPct: null,
      costIncomplete,
      fxMissing,
      lines,
    };
  }
  const cogs = lines.reduce(
    (s, l) => s + (l.unitCostUsd ?? 0) * Math.max(0, l.quantity - l.returnedSellable),
    0,
  );
  const m = computeProfitabilityMetrics(revenue, cogs);
  return {
    revenueUsd: round2(m.revenue),
    cogsUsd: round2(m.cogs),
    grossProfitUsd: round2(m.grossProfit),
    grossMarginPct: m.grossMarginPct,
    markupPct: m.markupPct,
    costIncomplete: false,
    fxMissing: false,
    lines,
  };
}

/* ─────────────────────────── Hub (list / dashboard) ─────────────────────────── */

export interface SalesInvoiceHubRow {
  invoice: SalesInvoiceRecord;
  fin: InvoiceFinancials;
}

export interface SalesTrendPoint {
  /** YYYY-MM-DD (daily) or YYYY-MM (monthly). */
  key: string;
  /** Net sales (invoices − returns), USD eq. */
  sales: number;
  /** Invoice-linked collections, USD eq. */
  collections: number;
}

export interface PaymentMixSlice {
  method: SalesPaymentMethod;
  count: number;
  valueUsd: number;
}

export interface TopCustomerRow {
  customerId: string;
  invoices: number;
  netSalesUsd: number;
}

export type SalesAgingBucket = "d0_30" | "d31_60" | "d61_90" | "d90_plus";

export const SALES_AGING_BUCKETS: readonly SalesAgingBucket[] = [
  "d0_30",
  "d31_60",
  "d61_90",
  "d90_plus",
];

export function salesAgingBucket(ageDays: number): SalesAgingBucket {
  if (ageDays <= 30) return "d0_30";
  if (ageDays <= 60) return "d31_60";
  if (ageDays <= 90) return "d61_90";
  return "d90_plus";
}

export interface SalesInvoicesHub {
  /** Posted invoices dated in the period. */
  postedCount: number;
  /** Invoice totals in period minus returns posted in period (USD eq). */
  netSalesUsd: number;
  grossSalesUsd: number;
  discountsUsd: number;
  returnsUsd: number;
  avgInvoiceUsd: number;
  /** Invoice-linked receipts dated in the period (TA2-CFM-01). */
  collectedUsd: number;
  /** Open balance on all posted invoices (not period-limited). */
  outstandingUsd: number;
  openCount: number;
  /** Open invoices older than 30 days. */
  overdueCount: number;
  draftCount: number;
  draftValueUsd: number;
  cancelledCount: number;
  grossProfitUsd: number | null;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
  /** EGP documents without a rate (excluded from USD totals). */
  fxMissing: number;
  granularity: "day" | "month";
  trend: SalesTrendPoint[];
  paymentMix: PaymentMixSlice[];
  topCustomers: TopCustomerRow[];
  aging: { bucket: SalesAgingBucket; count: number; amountUsd: number }[];
  /** Open posted invoices, oldest first. */
  openInvoices: SalesInvoiceHubRow[];
  /** All invoices (any status) dated in the period, newest first. */
  rows: SalesInvoiceHubRow[];
}

export function salesTrendGranularity(period: SalesHubPeriod): "day" | "month" {
  return daysBetween(period.from, period.to) <= 45 ? "day" : "month";
}

function trendKeys(period: SalesHubPeriod): string[] {
  const keys: string[] = [];
  if (salesTrendGranularity(period) === "day") {
    const d = new Date(`${period.from}T12:00:00Z`);
    for (let i = 0; i < 400; i += 1) {
      const iso = d.toISOString().slice(0, 10);
      if (iso > period.to) break;
      keys.push(iso);
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return keys;
  }
  let y = Number(period.from.slice(0, 4));
  let m = Number(period.from.slice(5, 7));
  const endKey = period.to.slice(0, 7);
  for (let i = 0; i < 240; i += 1) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > endKey) break;
    keys.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return keys;
}

export function buildSalesInvoicesHub(
  period: SalesHubPeriod,
  asOf: string = todayIsoDate(),
): SalesInvoicesHub {
  const index = buildDocIndex();
  const invoices = listSalesInvoices();
  const byId = new Map(invoices.map((i) => [i.id, i]));
  const returns = listSalesReturns();
  const daily = salesTrendGranularity(period) === "day";
  const keyOf = (iso: string) => (daily ? iso.slice(0, 10) : iso.slice(0, 7));
  const trendMap = new Map(trendKeys(period).map((k) => [k, { key: k, sales: 0, collections: 0 }]));

  let postedCount = 0;
  let grossSales = 0;
  let discounts = 0;
  let invoiceNet = 0;
  let returnsUsd = 0;
  let collected = 0;
  let outstanding = 0;
  let openCount = 0;
  let overdueCount = 0;
  let draftCount = 0;
  let draftValue = 0;
  let cancelledCount = 0;
  let fxMissing = 0;
  let revenueForProfit = 0;
  let cogs = 0;
  let costIncomplete = false;

  const mix = new Map<SalesPaymentMethod, PaymentMixSlice>(
    (["cash", "credit", "bank_transfer"] as const).map((m) => [m, { method: m, count: 0, valueUsd: 0 }]),
  );
  const customers = new Map<string, TopCustomerRow>();
  const aging = new Map(SALES_AGING_BUCKETS.map((b) => [b, { bucket: b, count: 0, amountUsd: 0 }]));
  const rows: SalesInvoiceHubRow[] = [];
  const openInvoices: SalesInvoiceHubRow[] = [];

  for (const inv of invoices) {
    const fin = financialsWith(inv, index, asOf);
    const inRange = inPeriod(inv.invoiceDate, period);
    if (inRange) rows.push({ invoice: inv, fin });

    if (inv.status === "cancelled") {
      if (inRange) cancelledCount += 1;
      continue;
    }
    if (inv.status === "draft") {
      if (inRange) {
        draftCount += 1;
        const usd = salesToUsd(fin.total, inv.currency, inv.invoiceDate);
        if (usd == null) fxMissing += 1;
        else draftValue += usd;
      }
      continue;
    }

    // Posted — open balance is a position, not period-limited.
    if (fin.outstanding > EPS) {
      const usd = salesToUsd(fin.outstanding, inv.currency, inv.invoiceDate);
      openCount += 1;
      if (fin.ageDays > 30) overdueCount += 1;
      openInvoices.push({ invoice: inv, fin });
      if (usd != null) {
        outstanding += usd;
        const b = aging.get(salesAgingBucket(fin.ageDays))!;
        b.count += 1;
        b.amountUsd += usd;
      }
    }

    if (!inRange) continue;
    const total = salesToUsd(fin.total, inv.currency, inv.invoiceDate);
    const gross = salesToUsd(fin.gross, inv.currency, inv.invoiceDate);
    const disc = salesToUsd(fin.discount, inv.currency, inv.invoiceDate);
    if (total == null || gross == null || disc == null) {
      fxMissing += 1;
      continue;
    }
    postedCount += 1;
    grossSales += gross;
    discounts += disc;
    invoiceNet += total;
    const slice = mix.get(inv.paymentMethod)!;
    slice.count += 1;
    slice.valueUsd += total;
    const cust = customers.get(inv.customerId) ?? { customerId: inv.customerId, invoices: 0, netSalesUsd: 0 };
    cust.invoices += 1;
    cust.netSalesUsd += total;
    customers.set(inv.customerId, cust);
    const p = trendMap.get(keyOf(inv.invoiceDate));
    if (p) p.sales += total;

    revenueForProfit += total;
    for (const line of inv.lines) {
      const c = unitCostOf(line.itemId);
      if (c.cost == null) costIncomplete = true;
      else cogs += c.cost * line.quantity;
    }
  }

  for (const ret of returns) {
    if (ret.status !== "posted" || !inPeriod(ret.returnDate, period)) continue;
    const inv = byId.get(ret.invoiceId);
    if (!inv || inv.status !== "posted") continue;
    const usd = salesToUsd(returnCreditFor(ret, inv), inv.currency, returnFxDate(ret, inv));
    if (usd == null) {
      fxMissing += 1;
      continue;
    }
    returnsUsd += usd;
    revenueForProfit -= usd;
    const cust = customers.get(inv.customerId);
    if (cust) cust.netSalesUsd -= usd;
    const p = trendMap.get(keyOf(ret.returnDate));
    if (p) p.sales -= usd;
    for (const line of ret.lines) {
      if (line.condition !== "sellable") continue;
      const c = unitCostOf(line.itemId);
      if (c.cost == null) costIncomplete = true;
      else cogs -= c.cost * line.quantity;
    }
  }

  for (const [invoiceId, vouchers] of index.receiptsByInvoice) {
    const inv = byId.get(invoiceId);
    if (!inv || inv.status !== "posted") continue;
    for (const v of vouchers) {
      if (v.status !== "posted" || !inPeriod(v.documentDate, period)) continue;
      const usd = salesToUsd(v.amount, v.currency, v.documentDate);
      if (usd == null) {
        fxMissing += 1;
        continue;
      }
      collected += usd;
      const p = trendMap.get(keyOf(v.documentDate));
      if (p) p.collections += usd;
    }
  }

  const netSales = invoiceNet - returnsUsd;
  const hasProfit = postedCount > 0 && !costIncomplete;
  const metrics = hasProfit ? computeProfitabilityMetrics(revenueForProfit, cogs) : null;

  rows.sort((a, b) => {
    const byDate = b.invoice.invoiceDate.localeCompare(a.invoice.invoiceDate);
    return byDate !== 0 ? byDate : b.invoice.number.localeCompare(a.invoice.number);
  });
  openInvoices.sort((a, b) => b.fin.ageDays - a.fin.ageDays || b.fin.outstanding - a.fin.outstanding);

  return {
    postedCount,
    netSalesUsd: round2(netSales),
    grossSalesUsd: round2(grossSales),
    discountsUsd: round2(discounts),
    returnsUsd: round2(returnsUsd),
    avgInvoiceUsd: postedCount > 0 ? round2(invoiceNet / postedCount) : 0,
    collectedUsd: round2(collected),
    outstandingUsd: round2(outstanding),
    openCount,
    overdueCount,
    draftCount,
    draftValueUsd: round2(draftValue),
    cancelledCount,
    grossProfitUsd: metrics ? round2(metrics.grossProfit) : null,
    grossMarginPct: metrics?.grossMarginPct ?? null,
    markupPct: metrics?.markupPct ?? null,
    costIncomplete: postedCount > 0 && costIncomplete,
    fxMissing,
    granularity: daily ? "day" : "month",
    trend: [...trendMap.values()].map((p) => ({
      key: p.key,
      sales: round2(p.sales),
      collections: round2(p.collections),
    })),
    paymentMix: [...mix.values()].map((s) => ({ ...s, valueUsd: round2(s.valueUsd) })),
    topCustomers: [...customers.values()]
      .map((c) => ({ ...c, netSalesUsd: round2(c.netSalesUsd) }))
      .sort((a, b) => b.netSalesUsd - a.netSalesUsd)
      .slice(0, 5),
    aging: [...aging.values()].map((b) => ({ ...b, amountUsd: round2(b.amountUsd) })),
    openInvoices,
    rows,
  };
}

/* ─────────────────────────── Invoice record ─────────────────────────── */

export interface InvoiceReturnLineView {
  itemId: string;
  sold: number;
  returned: number;
  /** Still returnable (sold − posted returns). */
  eligible: number;
}

export interface SalesInvoiceRecordView {
  invoice: SalesInvoiceRecord;
  fin: InvoiceFinancials;
  profit: InvoiceProfitability;
  receipts: ReceiptPaymentRecord[];
  returns: SalesReturnRecord[];
  returnLines: InvoiceReturnLineView[];
  movements: StockMovement[];
  /** Customer's other open posted invoices (same currency). */
  customerOpenCount: number;
  customerOpenAmount: number;
}

export function buildSalesInvoiceRecordView(
  inv: SalesInvoiceRecord,
  asOf: string = todayIsoDate(),
): SalesInvoiceRecordView {
  const index = buildDocIndex();
  const fin = financialsWith(inv, index, asOf);
  const returns = [...(index.returnsByInvoice.get(inv.id) ?? [])].sort((a, b) =>
    b.returnDate.localeCompare(a.returnDate),
  );
  const receipts = [...(index.receiptsByInvoice.get(inv.id) ?? [])].sort((a, b) =>
    b.documentDate.localeCompare(a.documentDate),
  );
  const returnLines = inv.lines.map((l) => {
    const returned = returns
      .filter((r) => r.status === "posted")
      .reduce((s, r) => s + r.lines.filter((rl) => rl.itemId === l.itemId).reduce((t, rl) => t + rl.quantity, 0), 0);
    return { itemId: l.itemId, sold: l.quantity, returned, eligible: Math.max(0, l.quantity - returned) };
  });
  const returnIds = new Set(returns.map((r) => r.id));
  const movements = listStockMovements()
    .filter(
      (m) =>
        m.referenceId === inv.id ||
        (m.referenceId != null && returnIds.has(m.referenceId) && (m.referenceType ?? "").startsWith("sales-return")),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  let customerOpenCount = 0;
  let customerOpenAmount = 0;
  for (const other of listSalesInvoices()) {
    if (other.customerId !== inv.customerId || other.status !== "posted") continue;
    if (other.currency !== inv.currency) continue;
    const f = financialsWith(other, index, asOf);
    if (f.outstanding <= EPS) continue;
    customerOpenCount += 1;
    customerOpenAmount += f.outstanding;
  }

  return {
    invoice: inv,
    fin,
    profit: salesInvoiceProfitability(inv),
    receipts,
    returns,
    returnLines,
    movements,
    customerOpenCount,
    customerOpenAmount: round2(customerOpenAmount),
  };
}

/** Customer display name for a sales document. */
export function salesCustomerName(customerId: string, locale: "en" | "ar"): string {
  const c = getCustomerById(customerId);
  if (!c) return customerId;
  return locale === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr;
}

/** Open balance on a customer's posted invoices in one currency. */
export function customerOpenInvoiceBalance(
  customerId: string,
  currency: Currency,
  excludeInvoiceId?: string,
): { count: number; amount: number; unappliedCredit: number } {
  const index = buildDocIndex();
  const asOf = todayIsoDate();
  let count = 0;
  let amount = 0;
  let invoiced = 0;
  let returned = 0;
  for (const inv of listSalesInvoices()) {
    if (inv.customerId !== customerId || inv.currency !== currency) continue;
    if (inv.status !== "posted" || inv.id === excludeInvoiceId) continue;
    const f = financialsWith(inv, index, asOf);
    invoiced += f.total;
    returned += f.returnsCredit;
    if (f.outstanding <= EPS) continue;
    count += 1;
    amount += f.outstanding;
  }
  // EQ-14: receipts no open invoice has absorbed yet (an advance) reduce the
  // next invoice — the customer balance (receipts − invoices) already counts them.
  let received = 0;
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted" || v.type !== "receipt" || v.partyType !== "customer") continue;
    if (v.partyId !== customerId || v.currency !== currency) continue;
    if (v.salesInvoiceId) {
      const linkedTo = listSalesInvoices().find((i) => i.id === v.salesInvoiceId);
      if (!linkedTo || linkedTo.status === "cancelled" || linkedTo.id === excludeInvoiceId) continue;
    }
    received += v.amount;
  }
  const unappliedCredit = round2(Math.max(0, received + returned - invoiced));
  return { count, amount: round2(amount), unappliedCredit };
}
