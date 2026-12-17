/**
 * Customers hub — dashboard and customer-profile projections.
 *
 * Annex 01 §إدارة العملاء (TA-08-*): profile, purchases, invoices, payments,
 * returns, outstanding balance, last transaction, statement, operations log.
 * Annex 01 §10.3 (TA-10-03-*): balances, dues, debt aging, statements.
 * Annex 02 TA2-PFI-02: customer profitability (sales, returns, discounts,
 * estimate COGS, gross profit, margin; net profit only when costs complete;
 * AR outstanding shown separately from profit).
 * Annex 02 TA2-SAN-01-02: overdue customer balances (aged from invoice date —
 * sales invoices carry no due-date field).
 *
 * Reads posted documents only. Balances stay split by currency; charts use a
 * USD equivalent at the document-date rate and count documents without a rate.
 * Frontend projection — not a server AR ledger.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import { listArAgingRows, type ArAgingRow } from "@/lib/customer-ar";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import { deleteCustomer, listCustomers } from "@/lib/customers-store";
import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import { getItemById } from "@/lib/items-store";
import {
  computeProfitabilityMetrics,
  } from "@/lib/profitability-math";
import { listQuotations, quotationTotal } from "@/lib/quotations-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { chequesForParty } from "@/lib/cheques-store";
import { postedSettlementDiscounts } from "@/lib/settlement-discounts-store";
import type { ApAgingBucket } from "@/lib/accounts-payable";
import type { CustomerRecord, CustomerStatus } from "@/types/customer";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { QuotationRecord } from "@/types/quotation";
import type {
  SalesInvoiceRecord,
  SalesPaymentMethod,
  SalesReturnRecord,
} from "@/types/sales";
import { resolveItemUnitCost } from "@/lib/item-unit-cost";
import { returnFxDate } from "@/lib/return-fx";

export type Currency = "USD" | "EGP";
export type Split = { USD: number; EGP: number };

export interface HubPeriod {
  /** Inclusive ISO date (YYYY-MM-DD). */
  from: string;
  /** Inclusive ISO date (YYYY-MM-DD). */
  to: string;
}

export const AGING_BUCKETS: readonly ApAgingBucket[] = [
  "not_due",
  "d1_30",
  "d31_60",
  "d61_90",
  "d90_plus",
];

/** Buckets that count as overdue (older than 30 days from invoice date). */
export const OVERDUE_BUCKETS: ReadonlySet<ApAgingBucket> = new Set([
  "d31_60",
  "d61_90",
  "d90_plus",
]);

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function emptySplit(): Split {
  return { USD: 0, EGP: 0 };
}

function inPeriod(iso: string, period?: HubPeriod): boolean {
  if (!period) return true;
  const d = iso.slice(0, 10);
  return d >= period.from && d <= period.to;
}

/** USD equivalent at the document-date rate; `null` when no rate exists. */
export function toUsd(amount: number, currency: Currency, asOf: string): number | null {
  if (currency === "USD") return amount;
  return convertEgpToUsd(amount, asOf);
}

/* ─────────────────────────── Posted document readers ─────────────────────────── */

function isLiveCustomerReceipt(v: ReceiptPaymentRecord): boolean {
  if (v.status !== "posted") return false;
  if (v.type !== "receipt" || v.partyType !== "customer") return false;
  if (v.salesInvoiceId) {
    const inv = getSalesInvoiceById(v.salesInvoiceId);
    if (!inv || inv.status === "cancelled") return false;
  }
  return true;
}

/** Return credit = invoice line net per unit × returned qty (same rule as AR). */
export function salesReturnCredit(ret: SalesReturnRecord, inv: SalesInvoiceRecord): number {
  let credit = 0;
  for (const line of ret.lines) {
    const invLine = inv.lines.find((l) => l.itemId === line.itemId);
    if (!invLine || invLine.quantity <= 0) continue;
    credit += (salesInvoiceLineNet(invLine) / invLine.quantity) * line.quantity;
  }
  return round2(credit);
}

function invoiceGross(inv: SalesInvoiceRecord): number {
  return inv.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
}

function invoiceDiscount(inv: SalesInvoiceRecord): number {
  return inv.lines.reduce(
    (s, l) => s + Math.min(l.discount, l.quantity * l.unitPrice),
    0,
  );
}

function unitCost(itemId: string): { cost: number; missing: boolean } {
  const resolved = resolveItemUnitCost(getItemById(itemId));
  return {
    cost: resolved.unitCost,
    missing: resolved.basis === "missing" || resolved.unitCost <= 0,
  };
}

interface CustomerDocs {
  invoices: SalesInvoiceRecord[];
  returns: { ret: SalesReturnRecord; inv: SalesInvoiceRecord; credit: number }[];
  receipts: ReceiptPaymentRecord[];
  quotations: QuotationRecord[];
}

function indexDocs(): Map<string, CustomerDocs> {
  const map = new Map<string, CustomerDocs>();
  const bucket = (id: string) => {
    let d = map.get(id);
    if (!d) {
      d = { invoices: [], returns: [], receipts: [], quotations: [] };
      map.set(id, d);
    }
    return d;
  };
  for (const inv of listSalesInvoices()) {
    if (inv.status === "posted") bucket(inv.customerId).invoices.push(inv);
  }
  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted") continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    if (!inv || inv.status !== "posted") continue;
    bucket(inv.customerId).returns.push({ ret, inv, credit: salesReturnCredit(ret, inv) });
  }
  for (const v of listReceiptsPayments()) {
    if (isLiveCustomerReceipt(v)) bucket(v.partyId).receipts.push(v);
  }
  for (const q of listQuotations()) bucket(q.customerId).quotations.push(q);
  return map;
}

function emptyDocs(): CustomerDocs {
  return { invoices: [], returns: [], receipts: [], quotations: [] };
}

/* ─────────────────────────── Profitability (TA2-PFI-02) ─────────────────────────── */

export interface CustomerProfitability {
  /** Before line discounts (USD eq). */
  grossSales: number;
  discounts: number;
  returns: number;
  /** grossSales − discounts − returns. */
  netSales: number;
  /** Estimate COGS: sold qty − sellable returned qty × unit cost estimate. */
  estimatedCogs: number;
  grossProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  /** A line lacked a positive cost estimate — profit shown as incomplete. */
  costIncomplete: boolean;
  /** EGP documents without an exchange rate on their date (excluded). */
  fxMissing: number;
  /** Customer-specific expenses are not captured → net profit unavailable. */
  netProfit: null;
}

function computeProfitability(docs: CustomerDocs, period?: HubPeriod): CustomerProfitability {
  let grossSales = 0;
  let discounts = 0;
  let returns = 0;
  let cogs = 0;
  let costIncomplete = false;
  let fxMissing = 0;

  for (const inv of docs.invoices) {
    if (!inPeriod(inv.invoiceDate, period)) continue;
    const gross = toUsd(invoiceGross(inv), inv.currency, inv.invoiceDate);
    const disc = toUsd(invoiceDiscount(inv), inv.currency, inv.invoiceDate);
    if (gross == null || disc == null) {
      fxMissing += 1;
      continue;
    }
    grossSales += gross;
    discounts += disc;
    for (const line of inv.lines) {
      const c = unitCost(line.itemId);
      cogs += c.cost * line.quantity;
      if (c.missing) costIncomplete = true;
    }
  }

  for (const { ret, inv, credit } of docs.returns) {
    if (!inPeriod(ret.returnDate, period)) continue;
    const usd = toUsd(credit, inv.currency, returnFxDate(ret, inv));
    if (usd == null) {
      fxMissing += 1;
      continue;
    }
    returns += usd;
    for (const line of ret.lines) {
      if (line.condition !== "sellable") continue;
      const c = unitCost(line.itemId);
      cogs -= c.cost * line.quantity;
      if (c.missing) costIncomplete = true;
    }
  }

  const netSales = grossSales - discounts - returns;
  const metrics = computeProfitabilityMetrics(netSales, cogs);
  return {
    grossSales: round2(grossSales),
    discounts: round2(discounts),
    returns: round2(returns),
    netSales: round2(netSales),
    estimatedCogs: round2(metrics.cogs),
    grossProfit: round2(metrics.grossProfit),
    grossMarginPct: metrics.grossMarginPct,
    markupPct: metrics.markupPct,
    costIncomplete,
    fxMissing,
    netProfit: null,
  };
}

/* ─────────────────────────── Timeline buckets ─────────────────────────── */

export interface TrendPoint {
  /** Bucket key: YYYY-MM-DD (daily) or YYYY-MM (monthly). */
  key: string;
  sales: number;
  collections: number;
}

function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T12:00:00Z`).getTime();
  const b = new Date(`${to}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function trendGranularity(period: HubPeriod): "day" | "month" {
  return daysBetween(period.from, period.to) <= 45 ? "day" : "month";
}

function trendKeys(period: HubPeriod): string[] {
  const keys: string[] = [];
  if (trendGranularity(period) === "day") {
    const d = new Date(`${period.from}T12:00:00Z`);
    const end = period.to;
    for (let i = 0; i < 400; i += 1) {
      const iso = d.toISOString().slice(0, 10);
      if (iso > end) break;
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

function buildTrend(docs: CustomerDocs[], period: HubPeriod): TrendPoint[] {
  const keys = trendKeys(period);
  const daily = trendGranularity(period) === "day";
  const map = new Map(keys.map((k) => [k, { key: k, sales: 0, collections: 0 }]));
  const keyOf = (iso: string) => (daily ? iso.slice(0, 10) : iso.slice(0, 7));
  for (const d of docs) {
    for (const inv of d.invoices) {
      if (!inPeriod(inv.invoiceDate, period)) continue;
      const usd = toUsd(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
      const p = map.get(keyOf(inv.invoiceDate));
      if (p && usd != null) p.sales += usd;
    }
    for (const { ret, inv, credit } of d.returns) {
      if (!inPeriod(ret.returnDate, period)) continue;
      const usd = toUsd(credit, inv.currency, returnFxDate(ret, inv));
      const p = map.get(keyOf(ret.returnDate));
      if (p && usd != null) p.sales -= usd;
    }
    for (const v of d.receipts) {
      if (!inPeriod(v.documentDate, period)) continue;
      const usd = toUsd(v.amount, v.currency, v.documentDate);
      const p = map.get(keyOf(v.documentDate));
      if (p && usd != null) p.collections += usd;
    }
  }
  return keys.map((k) => {
    const p = map.get(k)!;
    return { key: k, sales: round2(p.sales), collections: round2(p.collections) };
  });
}

/* ─────────────────────────── Hub (list / dashboard) ─────────────────────────── */

export interface CustomerHubRow {
  customerId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  status: CustomerStatus;
  countryCode: string;
  phone: string;
  email: string;
  taxId: string;
  createdAt: string;
  /** Net sales in period (after discounts and returns), USD eq. */
  periodNetSales: number;
  periodInvoiceCount: number;
  /** Receipts in period, USD eq. */
  periodCollections: number;
  periodGrossProfit: number;
  periodCostIncomplete: boolean;
  /** All-time AR position, split by currency. */
  outstanding: Split;
  creditSurplus: Split;
  /** Outstanding older than 30 days (aging), split by currency. */
  overdue: Split;
  worstBucket: ApAgingBucket | null;
  openQuotations: number;
  /** Latest posted invoice / return / receipt date (TA-08 «آخر تعامل»). */
  lastTransaction: string | null;
}

export interface AgingBucketTotal {
  bucket: ApAgingBucket;
  USD: number;
  EGP: number;
  /** USD equivalent at today's rate (EGP without rate excluded). */
  usdEq: number;
  invoiceCount: number;
}

export interface CustomersHub {
  period: HubPeriod;
  customerCount: number;
  activeCount: number;
  inactiveCount: number;
  newInPeriod: number;
  periodNetSales: number;
  periodCollections: number;
  periodInvoiceCount: number;
  /** Net sales / collections ratio inputs. */
  collectionRatePct: number | null;
  outstanding: Split;
  creditSurplus: Split;
  overdue: Split;
  overdueCustomerCount: number;
  openQuotations: { count: number; USD: number; EGP: number };
  profitability: CustomerProfitability;
  aging: AgingBucketTotal[];
  trend: TrendPoint[];
  paymentMix: { method: SalesPaymentMethod; amount: number; count: number }[];
  fxMissing: number;
  rows: CustomerHubRow[];
}

function lastTransactionOf(docs: CustomerDocs): string | null {
  let last: string | null = null;
  const bump = (iso: string) => {
    if (!last || iso > last) last = iso;
  };
  for (const inv of docs.invoices) bump(inv.invoiceDate);
  for (const r of docs.returns) bump(r.ret.returnDate);
  for (const v of docs.receipts) bump(v.documentDate);
  return last;
}

function isOpenQuotation(q: QuotationRecord): boolean {
  return (q.status === "draft" || q.status === "sent") && !q.convertToInvoiceId;
}

export function buildCustomersHub(
  period: HubPeriod,
  options?: { asOf?: string; customers?: readonly CustomerRecord[] },
): CustomersHub {
  const asOf = options?.asOf ?? todayIsoDate();
  const customers = options?.customers ?? listCustomers();
  const docsBy = indexDocs();
  const aging = listArAgingRows(asOf);
  const agingBy = new Map<string, ArAgingRow[]>();
  for (const row of aging) {
    const list = agingBy.get(row.customerId) ?? [];
    list.push(row);
    agingBy.set(row.customerId, list);
  }

  const rows: CustomerHubRow[] = [];
  const allDocs: CustomerDocs[] = [];
  const outstanding = emptySplit();
  const creditSurplus = emptySplit();
  const overdue = emptySplit();
  let overdueCustomerCount = 0;
  let periodNetSales = 0;
  let periodCollections = 0;
  let periodInvoiceCount = 0;
  let fxMissing = 0;
  const quotes = { count: 0, USD: 0, EGP: 0 };
  const mix = new Map<SalesPaymentMethod, { amount: number; count: number }>();

  for (const c of customers) {
    const docs = docsBy.get(c.id) ?? emptyDocs();
    allDocs.push(docs);
    const summary = buildCustomerHistorySummary(c.id);
    const profit = computeProfitability(docs, period);
    fxMissing += profit.fxMissing;

    let collections = 0;
    for (const v of docs.receipts) {
      if (!inPeriod(v.documentDate, period)) continue;
      const usd = toUsd(v.amount, v.currency, v.documentDate);
      if (usd == null) fxMissing += 1;
      else collections += usd;
    }

    let invoiceCount = 0;
    for (const inv of docs.invoices) {
      if (!inPeriod(inv.invoiceDate, period)) continue;
      invoiceCount += 1;
      const usd = toUsd(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
      const m = mix.get(inv.paymentMethod) ?? { amount: 0, count: 0 };
      m.count += 1;
      if (usd != null) m.amount += usd;
      mix.set(inv.paymentMethod, m);
    }

    const cOverdue = emptySplit();
    let worst: ApAgingBucket | null = null;
    for (const a of agingBy.get(c.id) ?? []) {
      if (OVERDUE_BUCKETS.has(a.bucket)) cOverdue[a.currency] += a.outstandingAmount;
      if (worst == null || AGING_BUCKETS.indexOf(a.bucket) > AGING_BUCKETS.indexOf(worst)) {
        worst = a.bucket;
      }
    }
    if (cOverdue.USD > EPS || cOverdue.EGP > EPS) overdueCustomerCount += 1;

    const surplusUsd = Math.max(0, summary.receiptsUsd + summary.returnedUsd - summary.invoicedUsd);
    const surplusEgp = Math.max(0, summary.receiptsEgp + summary.returnedEgp - summary.invoicedEgp);

    let openQ = 0;
    for (const q of docs.quotations) {
      if (!isOpenQuotation(q)) continue;
      openQ += 1;
      quotes.count += 1;
      quotes[q.currency] += quotationTotal(q);
    }

    outstanding.USD += summary.outstandingUsd;
    outstanding.EGP += summary.outstandingEgp;
    creditSurplus.USD += surplusUsd;
    creditSurplus.EGP += surplusEgp;
    overdue.USD += cOverdue.USD;
    overdue.EGP += cOverdue.EGP;
    periodNetSales += profit.netSales;
    periodCollections += collections;
    periodInvoiceCount += invoiceCount;

    rows.push({
      customerId: c.id,
      code: c.code,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      status: c.status,
      countryCode: c.countryCode,
      phone: c.phone,
      email: c.email,
      taxId: c.taxId,
      createdAt: c.createdAt,
      periodNetSales: profit.netSales,
      periodInvoiceCount: invoiceCount,
      periodCollections: round2(collections),
      periodGrossProfit: profit.grossProfit,
      periodCostIncomplete: profit.costIncomplete,
      outstanding: { USD: round2(summary.outstandingUsd), EGP: round2(summary.outstandingEgp) },
      creditSurplus: { USD: round2(surplusUsd), EGP: round2(surplusEgp) },
      overdue: { USD: round2(cOverdue.USD), EGP: round2(cOverdue.EGP) },
      worstBucket: worst,
      openQuotations: openQ,
      lastTransaction: lastTransactionOf(docs),
    });
  }

  // Portfolio profitability: merge every customer's documents.
  const merged: CustomerDocs = emptyDocs();
  for (const d of allDocs) {
    merged.invoices.push(...d.invoices);
    merged.returns.push(...d.returns);
  }
  const profitability = computeProfitability(merged, period);

  const agingTotals: AgingBucketTotal[] = AGING_BUCKETS.map((bucket) => {
    const list = aging.filter((a) => a.bucket === bucket);
    const USD = list.filter((a) => a.currency === "USD").reduce((s, a) => s + a.outstandingAmount, 0);
    const EGP = list.filter((a) => a.currency === "EGP").reduce((s, a) => s + a.outstandingAmount, 0);
    const egpUsd = EGP > 0 ? (convertEgpToUsd(EGP, asOf) ?? 0) : 0;
    return {
      bucket,
      USD: round2(USD),
      EGP: round2(EGP),
      usdEq: round2(USD + egpUsd),
      invoiceCount: list.length,
    };
  });

  const order: SalesPaymentMethod[] = ["cash", "credit", "bank_transfer"];
  const paymentMix = order.map((method) => {
    const m = mix.get(method) ?? { amount: 0, count: 0 };
    return { method, amount: round2(m.amount), count: m.count };
  });

  const activeCount = customers.filter((c) => c.status === "active").length;

  return {
    period,
    customerCount: customers.length,
    activeCount,
    inactiveCount: customers.length - activeCount,
    newInPeriod: customers.filter((c) => inPeriod(c.createdAt, period)).length,
    periodNetSales: round2(periodNetSales),
    periodCollections: round2(periodCollections),
    periodInvoiceCount,
    collectionRatePct:
      periodNetSales > EPS ? round2((periodCollections / periodNetSales) * 100) : null,
    outstanding: { USD: round2(outstanding.USD), EGP: round2(outstanding.EGP) },
    creditSurplus: { USD: round2(creditSurplus.USD), EGP: round2(creditSurplus.EGP) },
    overdue: { USD: round2(overdue.USD), EGP: round2(overdue.EGP) },
    overdueCustomerCount,
    openQuotations: { count: quotes.count, USD: round2(quotes.USD), EGP: round2(quotes.EGP) },
    profitability,
    aging: agingTotals,
    trend: buildTrend(allDocs, period),
    paymentMix,
    fxMissing,
    rows,
  };
}

/* ─────────────────────────── Customer profile (details page) ─────────────────────────── */

export type InvoiceSettlement = "paid" | "partial" | "open";

export interface ProfileInvoiceRow {
  id: string;
  number: string;
  date: string;
  paymentMethod: SalesPaymentMethod;
  currency: Currency;
  total: number;
  discount: number;
  returned: number;
  outstanding: number;
  settlement: InvoiceSettlement;
  bucket: ApAgingBucket | null;
  lineCount: number;
}

export interface ProfileReturnRow {
  id: string;
  number: string;
  date: string;
  invoiceId: string;
  invoiceNumber: string;
  currency: Currency;
  credit: number;
  quantity: number;
  reason: string;
}

export interface ProfileReceiptRow {
  id: string;
  number: string;
  date: string;
  currency: Currency;
  amount: number;
  invoiceId: string | null;
  invoiceNumber: string | null;
  funding: "cashbox" | "bank";
}

export interface ProfileQuotationRow {
  id: string;
  number: string;
  date: string;
  validUntil: string;
  status: QuotationRecord["status"];
  currency: Currency;
  total: number;
  convertedInvoiceId: string | null;
}

export interface PurchasedItemRow {
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  returnedQty: number;
  /** Net sales after discounts and returns, USD eq. */
  netSales: number;
  lastDate: string;
}

export interface StatementEntry {
  id: string;
  date: string;
  kind: "invoice" | "return" | "receipt" | "discount" | "cheque" | "chequeBounced";
  number: string;
  currency: Currency;
  debit: number;
  credit: number;
  /** Running balance in the entry's currency (debit − credit). */
  balance: number;
  /** Linked invoice for returns / allocated receipts. */
  refNumber: string | null;
}

export interface CurrencyStatement {
  currency: Currency;
  opening: number;
  debit: number;
  credit: number;
  closing: number;
  entries: StatementEntry[];
}

export interface CustomerProfile {
  outstanding: Split;
  creditSurplus: Split;
  invoiced: Split;
  returned: Split;
  received: Split;
  overdue: Split;
  lastTransaction: string | null;
  firstTransaction: string | null;
  invoiceCount: number;
  returnCount: number;
  receiptCount: number;
  quotationCount: number;
  openQuotations: number;
  /** Lifetime average net invoice (USD eq). */
  averageInvoice: number | null;
  aging: { bucket: ApAgingBucket; USD: number; EGP: number; invoiceCount: number }[];
  invoices: ProfileInvoiceRow[];
  returns: ProfileReturnRow[];
  receipts: ProfileReceiptRow[];
  quotations: ProfileQuotationRow[];
  items: PurchasedItemRow[];
  profitability: CustomerProfitability;
  /** Monthly sales vs collections across the customer's lifetime (last 12 months). */
  trend: TrendPoint[];
  paymentMix: { method: SalesPaymentMethod; amount: number; count: number }[];
}

export function buildCustomerProfile(
  customerId: string,
  options?: { asOf?: string; profitPeriod?: HubPeriod },
): CustomerProfile {
  const asOf = options?.asOf ?? todayIsoDate();
  const docs = indexDocs().get(customerId) ?? emptyDocs();
  const summary = buildCustomerHistorySummary(customerId);
  const aging = listArAgingRows(asOf).filter((a) => a.customerId === customerId);
  const agingByInvoice = new Map(aging.map((a) => [a.invoiceId, a] as const));

  const returnedByInvoice = new Map<string, number>();
  for (const r of docs.returns) {
    returnedByInvoice.set(r.inv.id, (returnedByInvoice.get(r.inv.id) ?? 0) + r.credit);
  }

  const invoices: ProfileInvoiceRow[] = docs.invoices
    .map((inv) => {
      const total = round2(salesInvoiceTotal(inv));
      const returned = round2(returnedByInvoice.get(inv.id) ?? 0);
      const ag = agingByInvoice.get(inv.id);
      // Cash / bank-transfer invoices settle on post; credit sales age until paid.
      const outstanding = inv.paymentMethod === "credit" ? round2(ag?.outstandingAmount ?? 0) : 0;
      const due = Math.max(0, total - returned);
      const settlement: InvoiceSettlement =
        outstanding <= EPS ? "paid" : outstanding < due - EPS ? "partial" : "open";
      return {
        id: inv.id,
        number: inv.number,
        date: inv.invoiceDate,
        paymentMethod: inv.paymentMethod,
        currency: inv.currency,
        total,
        discount: round2(invoiceDiscount(inv)),
        returned,
        outstanding,
        settlement,
        bucket: outstanding > EPS ? (ag?.bucket ?? null) : null,
        lineCount: inv.lines.length,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));

  const returns: ProfileReturnRow[] = docs.returns
    .map(({ ret, inv, credit }) => ({
      id: ret.id,
      number: ret.number,
      date: ret.returnDate,
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      currency: inv.currency,
      credit,
      quantity: ret.lines.reduce((s, l) => s + l.quantity, 0),
      reason: ret.reason,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const receipts: ProfileReceiptRow[] = docs.receipts
    .map((v) => ({
      id: v.id,
      number: v.number,
      date: v.documentDate,
      currency: v.currency,
      amount: round2(v.amount),
      invoiceId: v.salesInvoiceId,
      invoiceNumber: v.salesInvoiceId ? (getSalesInvoiceById(v.salesInvoiceId)?.number ?? null) : null,
      funding: (v.bankAccountId ? "bank" : "cashbox") as "bank" | "cashbox",
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const quotations: ProfileQuotationRow[] = docs.quotations
    .map((q) => ({
      id: q.id,
      number: q.number,
      date: q.quoteDate,
      validUntil: q.validUntil,
      status: q.status,
      currency: q.currency,
      total: round2(quotationTotal(q)),
      convertedInvoiceId: q.convertToInvoiceId ?? null,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  // Items purchased by the customer (Annex 01 «المشتريات» in the customer record).
  const itemMap = new Map<string, PurchasedItemRow>();
  for (const inv of docs.invoices) {
    for (const line of inv.lines) {
      const row =
        itemMap.get(line.itemId) ??
        ({
          itemId: line.itemId,
          itemCode: line.itemCode,
          descriptionEn: line.descriptionEn,
          descriptionAr: line.descriptionAr,
          quantity: 0,
          returnedQty: 0,
          netSales: 0,
          lastDate: inv.invoiceDate,
        } satisfies PurchasedItemRow);
      row.quantity += line.quantity;
      const usd = toUsd(salesInvoiceLineNet(line), inv.currency, inv.invoiceDate);
      if (usd != null) row.netSales += usd;
      if (inv.invoiceDate > row.lastDate) row.lastDate = inv.invoiceDate;
      itemMap.set(line.itemId, row);
    }
  }
  for (const { ret, inv } of docs.returns) {
    for (const line of ret.lines) {
      const row = itemMap.get(line.itemId);
      const invLine = inv.lines.find((l) => l.itemId === line.itemId);
      if (!row || !invLine || invLine.quantity <= 0) continue;
      row.returnedQty += line.quantity;
      const usd = toUsd(
        (salesInvoiceLineNet(invLine) / invLine.quantity) * line.quantity,
        inv.currency,
        ret.returnDate,
      );
      if (usd != null) row.netSales -= usd;
    }
  }
  const items = [...itemMap.values()]
    .map((r) => ({ ...r, netSales: round2(r.netSales) }))
    .sort((a, b) => b.netSales - a.netSales);

  const overdue = emptySplit();
  const agingTotals = AGING_BUCKETS.map((bucket) => {
    const list = aging.filter((a) => a.bucket === bucket);
    const USD = round2(list.filter((a) => a.currency === "USD").reduce((s, a) => s + a.outstandingAmount, 0));
    const EGP = round2(list.filter((a) => a.currency === "EGP").reduce((s, a) => s + a.outstandingAmount, 0));
    if (OVERDUE_BUCKETS.has(bucket)) {
      overdue.USD += USD;
      overdue.EGP += EGP;
    }
    return { bucket, USD, EGP, invoiceCount: list.length };
  });

  let first: string | null = null;
  for (const d of [
    ...docs.invoices.map((i) => i.invoiceDate),
    ...docs.returns.map((r) => r.ret.returnDate),
    ...docs.receipts.map((v) => v.documentDate),
  ]) {
    if (!first || d < first) first = d;
  }

  const lifetime = computeProfitability(docs);
  const mix = new Map<SalesPaymentMethod, { amount: number; count: number }>();
  for (const inv of docs.invoices) {
    const m = mix.get(inv.paymentMethod) ?? { amount: 0, count: 0 };
    m.count += 1;
    const usd = toUsd(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    if (usd != null) m.amount += usd;
    mix.set(inv.paymentMethod, m);
  }

  // Trailing 12 months ending at asOf.
  const end = asOf;
  const startDate = new Date(`${asOf.slice(0, 7)}-01T12:00:00Z`);
  startDate.setUTCMonth(startDate.getUTCMonth() - 11);
  const trendPeriod: HubPeriod = { from: startDate.toISOString().slice(0, 10), to: end };

  return {
    outstanding: { USD: round2(summary.outstandingUsd), EGP: round2(summary.outstandingEgp) },
    creditSurplus: {
      USD: round2(Math.max(0, summary.receiptsUsd + summary.returnedUsd - summary.invoicedUsd)),
      EGP: round2(Math.max(0, summary.receiptsEgp + summary.returnedEgp - summary.invoicedEgp)),
    },
    invoiced: { USD: round2(summary.invoicedUsd), EGP: round2(summary.invoicedEgp) },
    returned: { USD: round2(summary.returnedUsd), EGP: round2(summary.returnedEgp) },
    received: { USD: round2(summary.receiptsUsd), EGP: round2(summary.receiptsEgp) },
    overdue: { USD: round2(overdue.USD), EGP: round2(overdue.EGP) },
    lastTransaction: lastTransactionOf(docs),
    firstTransaction: first,
    invoiceCount: docs.invoices.length,
    returnCount: docs.returns.length,
    receiptCount: docs.receipts.length,
    quotationCount: docs.quotations.length,
    openQuotations: docs.quotations.filter(isOpenQuotation).length,
    averageInvoice:
      docs.invoices.length > 0 ? round2(lifetime.grossSales - lifetime.discounts) / docs.invoices.length : null,
    aging: agingTotals,
    invoices,
    returns,
    receipts,
    quotations,
    items,
    profitability: computeProfitability(docs, options?.profitPeriod),
    trend: buildTrend([docs], trendPeriod),
    paymentMix: (["cash", "credit", "bank_transfer"] as const).map((method) => {
      const m = mix.get(method) ?? { amount: 0, count: 0 };
      return { method, amount: round2(m.amount), count: m.count };
    }),
  };
}

/* ─────────────────────────── Statement (Annex 01 §10.3 / TA-08-05) ─────────────────────────── */

/**
 * Customer statement for a date range, one ledger per currency with opening
 * balance (activity before `from`), period debits/credits and running balance.
 * Debit = posted sales invoice; credit = posted return credit or receipt.
 */
export function buildCustomerStatement(customerId: string, period: HubPeriod): CurrencyStatement[] {
  const docs = indexDocs().get(customerId) ?? emptyDocs();
  type Raw = Omit<StatementEntry, "balance">;
  const raw: Raw[] = [];
  for (const inv of docs.invoices) {
    raw.push({
      id: inv.id,
      date: inv.invoiceDate,
      kind: "invoice",
      number: inv.number,
      currency: inv.currency,
      debit: round2(salesInvoiceTotal(inv)),
      credit: 0,
      refNumber: null,
    });
  }
  for (const { ret, inv, credit } of docs.returns) {
    raw.push({
      id: ret.id,
      date: ret.returnDate,
      kind: "return",
      number: ret.number,
      currency: inv.currency,
      debit: 0,
      credit,
      refNumber: inv.number,
    });
  }
  for (const v of docs.receipts) {
    raw.push({
      id: v.id,
      date: v.documentDate,
      kind: "receipt",
      number: v.number,
      currency: v.currency,
      debit: 0,
      credit: round2(v.amount),
      refNumber: v.salesInvoiceId ? (getSalesInvoiceById(v.salesInvoiceId)?.number ?? null) : null,
    });
  }
  // TA3-SDS-01 — posted discounts allowed reduce the balance like a credit.
  for (const d of postedSettlementDiscounts({ kind: "allowed", partyId: customerId })) {
    raw.push({
      id: d.id,
      date: d.documentDate,
      kind: "discount",
      number: d.number,
      currency: d.currency,
      debit: 0,
      credit: round2(d.amount),
      refNumber: d.salesInvoiceId ? (getSalesInvoiceById(d.salesInvoiceId)?.number ?? null) : null,
    });
  }
  // TA3-CHQ-02 — received cheques credit on receipt; a bounce debits them back.
  for (const c of chequesForParty("received", customerId)) {
    raw.push({ id: c.id, date: c.documentDate, kind: "cheque", number: c.number, currency: c.currency, debit: 0, credit: round2(c.amount), refNumber: c.chequeNumber });
    if (c.status === "bounced" && c.closedOn) {
      raw.push({ id: c.id, date: c.closedOn, kind: "chequeBounced", number: c.number, currency: c.currency, debit: round2(c.amount), credit: 0, refNumber: c.chequeNumber });
    }
  }
  const kindOrder = { invoice: 0, return: 1, receipt: 2, discount: 3, cheque: 4, chequeBounced: 5 } as const;
  raw.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || kindOrder[a.kind] - kindOrder[b.kind] || a.number.localeCompare(b.number),
  );

  const out: CurrencyStatement[] = [];
  for (const currency of ["USD", "EGP"] as const) {
    const lines = raw.filter((r) => r.currency === currency);
    if (lines.length === 0) continue;
    let opening = 0;
    for (const l of lines) if (l.date < period.from) opening += l.debit - l.credit;
    let running = opening;
    let debit = 0;
    let credit = 0;
    const entries: StatementEntry[] = [];
    for (const l of lines) {
      if (l.date < period.from || l.date > period.to) continue;
      running += l.debit - l.credit;
      debit += l.debit;
      credit += l.credit;
      entries.push({ ...l, balance: round2(running) });
    }
    out.push({
      currency,
      opening: round2(opening),
      debit: round2(debit),
      credit: round2(credit),
      closing: round2(running),
      entries,
    });
  }
  return out;
}

/** Documents that block hard-deleting a customer (append-only history). */
export function customerDocumentCount(customerId: string): number {
  let n = 0;
  for (const inv of listSalesInvoices()) if (inv.customerId === customerId) n += 1;
  for (const q of listQuotations()) if (q.customerId === customerId) n += 1;
  for (const v of listReceiptsPayments()) {
    if (v.partyType === "customer" && v.partyId === customerId) n += 1;
  }
  return n;
}

/**
 * Delete only when the customer has no quotations, sales invoices or receipts.
 * Returns `"blocked"` otherwise so the UI can offer deactivation instead.
 */
export function deleteCustomerIfUnused(customerId: string): "deleted" | "blocked" | "missing" {
  if (customerDocumentCount(customerId) > 0) return "blocked";
  return deleteCustomer(customerId) ? "deleted" : "missing";
}
