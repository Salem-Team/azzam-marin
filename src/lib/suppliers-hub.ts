/**
 * Suppliers hub — dashboard and supplier-profile projections (accounts payable).
 *
 * Annex 01 §إدارة الموردين (TA-07-*): supplier file — purchase orders,
 * purchases, payments, current balance, statement, transaction log.
 * Annex 01 §10.4 (TA-10-04-*): supplier balances, payments, amounts due,
 * debt aging, statements.
 * Annex 02 TA2-SPH: supplier purchase price history (by supplier / item),
 * kept distinct from selling-price history; masked by cost visibility
 * (TA2-CVP `supplier_commercial`) in the UI.
 *
 * Reads posted purchase invoices and posted supplier payments only. Balances
 * stay split by currency; charts use a USD equivalent at the document-date
 * rate and count documents without a rate. AP aging comes from
 * `listApAgingRows` (due-date based, linked + FIFO payments).
 * Frontend projection — not a server AP ledger.
 */

import { listApAgingRows, type ApAgingBucket, type ApAgingRow } from "@/lib/accounts-payable";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import {
  getPurchaseInvoiceById,
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listPurchaseOrders, purchaseOrderTotal } from "@/lib/purchase-orders-store";
import { postedPurchaseReturnCredits } from "@/lib/purchase-returns-store";
import { chequesForParty } from "@/lib/cheques-store";
import { postedSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import type { ReceiptPaymentRecord } from "@/types/finance";
import type { PurchaseInvoiceRecord, PurchaseInvoiceStatus } from "@/types/purchase-invoice";
import type { PurchaseOrderRecord, PurchaseOrderStatus } from "@/types/purchase-order";
import type {
  SupplierCategoryId,
  SupplierCountryCode,
  SupplierRecord,
  SupplierStatus,
} from "@/types/supplier";

export type Currency = "USD" | "EGP";
export type Split = { USD: number; EGP: number };

export interface HubPeriod {
  /** Inclusive ISO date (YYYY-MM-DD). */
  from: string;
  /** Inclusive ISO date (YYYY-MM-DD). */
  to: string;
}

export const AP_AGING_BUCKETS: readonly ApAgingBucket[] = [
  "not_due",
  "d1_30",
  "d31_60",
  "d61_90",
  "d90_plus",
];

/** Supplier invoices carry a due date — any bucket past it is overdue. */
export const AP_OVERDUE_BUCKETS: ReadonlySet<ApAgingBucket> = new Set([
  "d1_30",
  "d31_60",
  "d61_90",
  "d90_plus",
]);

/** Purchase orders still expecting goods (committed, not closed). */
export const OPEN_PO_STATUSES: ReadonlySet<PurchaseOrderStatus> = new Set([
  "submitted",
  "approved",
  "partially_received",
]);

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function emptySplit(): Split {
  return { USD: 0, EGP: 0 };
}

export function hasAmount(s: Split): boolean {
  return s.USD > EPS || s.EGP > EPS;
}

function inPeriod(iso: string, period?: HubPeriod): boolean {
  if (!period) return true;
  const d = iso.slice(0, 10);
  return d >= period.from && d <= period.to;
}

function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T12:00:00Z`).getTime();
  const b = new Date(`${to}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

/** USD equivalent at the document-date rate; `null` when no rate exists. */
export function toUsd(amount: number, currency: Currency, asOf: string): number | null {
  if (currency === "USD") return amount;
  return convertEgpToUsd(amount, asOf);
}

/* ─────────────────────────── Posted document readers ─────────────────────────── */

/** Posted supplier payment that still stands (linked invoice not voided). */
function isLiveSupplierPayment(v: ReceiptPaymentRecord): boolean {
  if (v.status !== "posted") return false;
  if (v.type !== "payment" || v.partyType !== "supplier") return false;
  if (v.purchaseInvoiceId) {
    const inv = getPurchaseInvoiceById(v.purchaseInvoiceId);
    if (inv && inv.status === "void") return false;
  }
  return true;
}

/** Remaining quantity × price still to receive on an open order. */
export function purchaseOrderOpenValue(po: PurchaseOrderRecord): number {
  return round2(
    po.lines.reduce((s, l) => s + Math.max(0, l.quantity - l.receivedQty) * l.unitPrice, 0),
  );
}

function purchaseOrderReceivedPct(po: PurchaseOrderRecord): number {
  const qty = po.lines.reduce((s, l) => s + l.quantity, 0);
  if (qty <= 0) return 0;
  const received = po.lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0);
  return round2((received / qty) * 100);
}

interface SupplierDocs {
  /** Every purchase invoice (draft / posted / void) — posted drive AP. */
  invoices: PurchaseInvoiceRecord[];
  payments: ReceiptPaymentRecord[];
  orders: PurchaseOrderRecord[];
}

function emptyDocs(): SupplierDocs {
  return { invoices: [], payments: [], orders: [] };
}

function indexDocs(): Map<string, SupplierDocs> {
  const map = new Map<string, SupplierDocs>();
  const bucket = (id: string) => {
    let d = map.get(id);
    if (!d) {
      d = emptyDocs();
      map.set(id, d);
    }
    return d;
  };
  for (const inv of listPurchaseInvoices()) bucket(inv.supplierId).invoices.push(inv);
  for (const v of listReceiptsPayments()) {
    if (isLiveSupplierPayment(v)) bucket(v.partyId).payments.push(v);
  }
  for (const po of listPurchaseOrders()) bucket(po.supplierId).orders.push(po);
  return map;
}

function postedInvoices(docs: SupplierDocs): PurchaseInvoiceRecord[] {
  return docs.invoices.filter((i) => i.status === "posted");
}

/* ─────────────────────────── Timeline buckets ─────────────────────────── */

export interface TrendPoint {
  /** Bucket key: YYYY-MM-DD (daily) or YYYY-MM (monthly). */
  key: string;
  purchases: number;
  payments: number;
}

export function trendGranularity(period: HubPeriod): "day" | "month" {
  return daysBetween(period.from, period.to) <= 45 ? "day" : "month";
}

function trendKeys(period: HubPeriod): string[] {
  const keys: string[] = [];
  if (trendGranularity(period) === "day") {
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

function buildTrend(docs: readonly SupplierDocs[], period: HubPeriod): TrendPoint[] {
  const keys = trendKeys(period);
  const daily = trendGranularity(period) === "day";
  const map = new Map(keys.map((k) => [k, { key: k, purchases: 0, payments: 0 }]));
  const keyOf = (iso: string) => (daily ? iso.slice(0, 10) : iso.slice(0, 7));
  for (const d of docs) {
    for (const inv of postedInvoices(d)) {
      if (!inPeriod(inv.invoiceDate, period)) continue;
      const usd = toUsd(purchaseInvoiceTotal(inv), inv.currency, inv.invoiceDate);
      const p = map.get(keyOf(inv.invoiceDate));
      if (p && usd != null) p.purchases += usd;
    }
    for (const v of d.payments) {
      if (!inPeriod(v.documentDate, period)) continue;
      const usd = toUsd(v.amount, v.currency, v.documentDate);
      const p = map.get(keyOf(v.documentDate));
      if (p && usd != null) p.payments += usd;
    }
  }
  return keys.map((k) => {
    const p = map.get(k)!;
    return { key: k, purchases: round2(p.purchases), payments: round2(p.payments) };
  });
}

/* ─────────────────────────── Aging helpers ─────────────────────────── */

export interface AgingBucketTotal {
  bucket: ApAgingBucket;
  USD: number;
  EGP: number;
  /** USD equivalent at the as-of rate (EGP without rate excluded). */
  usdEq: number;
  invoiceCount: number;
}

function agingTotals(rows: readonly ApAgingRow[], asOf: string): AgingBucketTotal[] {
  return AP_AGING_BUCKETS.map((bucket) => {
    const list = rows.filter((a) => a.bucket === bucket);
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
}

function worstBucketOf(rows: readonly ApAgingRow[]): ApAgingBucket | null {
  let worst: ApAgingBucket | null = null;
  for (const a of rows) {
    if (worst == null || AP_AGING_BUCKETS.indexOf(a.bucket) > AP_AGING_BUCKETS.indexOf(worst)) {
      worst = a.bucket;
    }
  }
  return worst;
}

function sumSplit<T>(rows: readonly T[], currency: (r: T) => Currency, amount: (r: T) => number): Split {
  const out = emptySplit();
  for (const r of rows) out[currency(r)] += amount(r);
  return { USD: round2(out.USD), EGP: round2(out.EGP) };
}

/** Advance paid beyond posted purchases, per currency (unapplied credit). */
function advanceSplit(purchased: Split, paid: Split): Split {
  const over = (p: number, q: number) => (p - q > EPS ? round2(p - q) : 0);
  return { USD: over(paid.USD, purchased.USD), EGP: over(paid.EGP, purchased.EGP) };
}

function lastTransactionOf(docs: SupplierDocs): string | null {
  let last: string | null = null;
  const bump = (iso: string) => {
    if (!last || iso > last) last = iso;
  };
  for (const inv of postedInvoices(docs)) bump(inv.invoiceDate);
  for (const v of docs.payments) bump(v.documentDate);
  for (const po of docs.orders) if (po.status !== "draft" && po.status !== "cancelled") bump(po.orderDate);
  return last;
}

/* ─────────────────────────── Hub (list / dashboard) ─────────────────────────── */

export interface SupplierHubRow {
  supplierId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  status: SupplierStatus;
  countryCode: SupplierCountryCode;
  category: SupplierCategoryId;
  phone: string;
  email: string;
  taxId: string;
  /** Posted purchase invoices in period, USD eq. */
  periodPurchases: number;
  periodInvoiceCount: number;
  /** Posted payments in period, USD eq. */
  periodPayments: number;
  /** All-time AP position (aging), split by currency. */
  outstanding: Split;
  /** Payments beyond posted purchases (advance), split by currency. */
  advance: Split;
  /** Outstanding past the invoice due date, split by currency. */
  overdue: Split;
  worstBucket: ApAgingBucket | null;
  openOrders: number;
  /** Latest posted invoice / payment / committed PO date (Annex «سجل التعاملات»). */
  lastTransaction: string | null;
}

export interface RecentSupplierDoc {
  id: string;
  kind: "invoice" | "payment" | "order";
  number: string;
  supplierId: string;
  date: string;
  amount: number;
  currency: Currency;
}

export interface SuppliersHub {
  period: HubPeriod;
  supplierCount: number;
  activeCount: number;
  inactiveCount: number;
  /** Suppliers with any posted purchase in the period. */
  activeInPeriod: number;
  periodPurchases: number;
  periodPayments: number;
  periodInvoiceCount: number;
  periodPaymentCount: number;
  /** Payments / purchases in period (%). */
  paymentRatePct: number | null;
  outstanding: Split;
  overdue: Split;
  overdueSupplierCount: number;
  overdueInvoiceCount: number;
  openOrders: { count: number; USD: number; EGP: number };
  draftInvoices: number;
  aging: AgingBucketTotal[];
  trend: TrendPoint[];
  /** Purchases by supplier country in period (USD eq) — sourcing mix. */
  byCountry: { countryCode: SupplierCountryCode; purchases: number; suppliers: number }[];
  recent: RecentSupplierDoc[];
  fxMissing: number;
  rows: SupplierHubRow[];
}

export function buildSuppliersHub(
  period: HubPeriod,
  options: { suppliers: readonly SupplierRecord[]; asOf?: string },
): SuppliersHub {
  const asOf = options.asOf ?? todayIsoDate();
  const suppliers = options.suppliers;
  const docsBy = indexDocs();
  const aging = listApAgingRows(asOf);
  const agingBy = new Map<string, ApAgingRow[]>();
  for (const row of aging) {
    const list = agingBy.get(row.supplierId) ?? [];
    list.push(row);
    agingBy.set(row.supplierId, list);
  }

  const rows: SupplierHubRow[] = [];
  const allDocs: SupplierDocs[] = [];
  const outstanding = emptySplit();
  const overdue = emptySplit();
  const openOrders = { count: 0, USD: 0, EGP: 0 };
  const countries = new Map<SupplierCountryCode, { purchases: number; suppliers: Set<string> }>();
  const recent: RecentSupplierDoc[] = [];
  let overdueSupplierCount = 0;
  let overdueInvoiceCount = 0;
  let periodPurchases = 0;
  let periodPayments = 0;
  let periodInvoiceCount = 0;
  let periodPaymentCount = 0;
  let activeInPeriod = 0;
  let draftInvoices = 0;
  let fxMissing = 0;

  for (const s of suppliers) {
    const docs = docsBy.get(s.id) ?? emptyDocs();
    allDocs.push(docs);
    const posted = postedInvoices(docs);

    let purchases = 0;
    let invoiceCount = 0;
    for (const inv of posted) {
      recent.push({
        id: inv.id,
        kind: "invoice",
        number: inv.number,
        supplierId: s.id,
        date: inv.invoiceDate,
        amount: round2(purchaseInvoiceTotal(inv)),
        currency: inv.currency,
      });
      if (!inPeriod(inv.invoiceDate, period)) continue;
      invoiceCount += 1;
      const usd = toUsd(purchaseInvoiceTotal(inv), inv.currency, inv.invoiceDate);
      if (usd == null) fxMissing += 1;
      else purchases += usd;
    }
    draftInvoices += docs.invoices.filter((i) => i.status === "draft").length;

    let payments = 0;
    for (const v of docs.payments) {
      recent.push({
        id: v.id,
        kind: "payment",
        number: v.number,
        supplierId: s.id,
        date: v.documentDate,
        amount: round2(v.amount),
        currency: v.currency,
      });
      if (!inPeriod(v.documentDate, period)) continue;
      periodPaymentCount += 1;
      const usd = toUsd(v.amount, v.currency, v.documentDate);
      if (usd == null) fxMissing += 1;
      else payments += usd;
    }

    let open = 0;
    // CR-PI-03: an order carried by a purchase invoice is shown as that invoice.
    const invoicedOrders = new Set(docs.invoices.filter((i) => i.status !== "void").map((i) => i.purchaseOrderId));
    for (const po of docs.orders) {
      if (po.status !== "draft" && po.status !== "cancelled" && !invoicedOrders.has(po.id) && !po.linkedPurchaseInvoiceId) {
        recent.push({
          id: po.id,
          kind: "order",
          number: po.number,
          supplierId: s.id,
          date: po.orderDate,
          amount: round2(purchaseOrderTotal(po)),
          currency: po.currency,
        });
      }
      if (!OPEN_PO_STATUSES.has(po.status)) continue;
      open += 1;
      openOrders.count += 1;
      openOrders[po.currency] += purchaseOrderOpenValue(po);
    }

    const sAging = agingBy.get(s.id) ?? [];
    const sOutstanding = sumSplit(sAging, (a) => a.currency, (a) => a.outstandingAmount);
    const sOverdueRows = sAging.filter((a) => AP_OVERDUE_BUCKETS.has(a.bucket));
    const sOverdue = sumSplit(sOverdueRows, (a) => a.currency, (a) => a.outstandingAmount);
    if (hasAmount(sOverdue)) overdueSupplierCount += 1;
    overdueInvoiceCount += sOverdueRows.length;

    const purchased = sumSplit(posted, (i) => i.currency, (i) => purchaseInvoiceTotal(i));
    const paid = sumSplit(docs.payments, (v) => v.currency, (v) => v.amount);

    if (invoiceCount > 0) {
      activeInPeriod += 1;
      const c = countries.get(s.countryCode) ?? { purchases: 0, suppliers: new Set<string>() };
      c.purchases += purchases;
      c.suppliers.add(s.id);
      countries.set(s.countryCode, c);
    }

    outstanding.USD += sOutstanding.USD;
    outstanding.EGP += sOutstanding.EGP;
    overdue.USD += sOverdue.USD;
    overdue.EGP += sOverdue.EGP;
    periodPurchases += purchases;
    periodPayments += payments;
    periodInvoiceCount += invoiceCount;

    rows.push({
      supplierId: s.id,
      code: s.code,
      nameEn: s.nameEn,
      nameAr: s.nameAr,
      status: s.status,
      countryCode: s.countryCode,
      category: s.category,
      phone: s.phone,
      email: s.email,
      taxId: s.taxId,
      periodPurchases: round2(purchases),
      periodInvoiceCount: invoiceCount,
      periodPayments: round2(payments),
      outstanding: sOutstanding,
      advance: advanceSplit(purchased, paid),
      overdue: sOverdue,
      worstBucket: worstBucketOf(sAging),
      openOrders: open,
      lastTransaction: lastTransactionOf(docs),
    });
  }

  const activeCount = suppliers.filter((s) => s.status === "active").length;

  return {
    period,
    supplierCount: suppliers.length,
    activeCount,
    inactiveCount: suppliers.length - activeCount,
    activeInPeriod,
    periodPurchases: round2(periodPurchases),
    periodPayments: round2(periodPayments),
    periodInvoiceCount,
    periodPaymentCount,
    paymentRatePct:
      periodPurchases > EPS ? round2((periodPayments / periodPurchases) * 100) : null,
    outstanding: { USD: round2(outstanding.USD), EGP: round2(outstanding.EGP) },
    overdue: { USD: round2(overdue.USD), EGP: round2(overdue.EGP) },
    overdueSupplierCount,
    overdueInvoiceCount,
    openOrders: { count: openOrders.count, USD: round2(openOrders.USD), EGP: round2(openOrders.EGP) },
    draftInvoices,
    aging: agingTotals(
      aging.filter((a) => suppliers.some((s) => s.id === a.supplierId)),
      asOf,
    ),
    trend: buildTrend(allDocs, period),
    byCountry: [...countries.entries()]
      .map(([countryCode, c]) => ({
        countryCode,
        purchases: round2(c.purchases),
        suppliers: c.suppliers.size,
      }))
      .sort((a, b) => b.purchases - a.purchases),
    recent: recent
      .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
      .slice(0, 8),
    fxMissing,
    rows,
  };
}

/* ─────────────────────────── Supplier profile (details page) ─────────────────────────── */

export type InvoiceSettlement = "paid" | "partial" | "open";

export interface ProfileInvoiceRow {
  id: string;
  number: string;
  supplierInvoiceNumber: string;
  date: string;
  dueDate: string;
  status: PurchaseInvoiceStatus;
  currency: Currency;
  total: number;
  /** Total − AP outstanding (linked + FIFO payments). Posted only. */
  paid: number;
  outstanding: number;
  settlement: InvoiceSettlement | null;
  bucket: ApAgingBucket | null;
  /** Days past due (0 when not yet due). */
  daysOverdue: number;
  purchaseOrderId: string;
  purchaseOrderNumber: string | null;
  lineCount: number;
}

export interface ProfilePaymentRow {
  id: string;
  number: string;
  date: string;
  currency: Currency;
  amount: number;
  invoiceId: string | null;
  invoiceNumber: string | null;
  funding: "cashbox" | "bank";
}

export interface ProfileOrderRow {
  id: string;
  number: string;
  date: string;
  expectedDate: string;
  status: PurchaseOrderStatus;
  currency: Currency;
  total: number;
  openValue: number;
  receivedPct: number;
  lineCount: number;
  invoiceCount: number;
}

export interface SuppliedItemRow {
  itemId: string;
  itemCode: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  /** Posted purchases of this item, USD eq. */
  value: number;
  lastUnitPrice: number;
  lastCurrency: Currency;
  lastDate: string;
  invoiceCount: number;
}

export interface SupplierProfile {
  purchased: Split;
  paid: Split;
  outstanding: Split;
  overdue: Split;
  advance: Split;
  openOrders: { count: number; USD: number; EGP: number };
  lastTransaction: string | null;
  firstTransaction: string | null;
  lastPurchase: string | null;
  lastPayment: string | null;
  orderCount: number;
  invoiceCount: number;
  draftInvoiceCount: number;
  paymentCount: number;
  /** Lifetime average posted invoice (USD eq). */
  averageInvoice: number | null;
  /**
   * Average days from invoice date to full settlement over invoices that are
   * fully paid by explicitly linked payments (informational).
   */
  averagePaymentDays: number | null;
  aging: AgingBucketTotal[];
  invoices: ProfileInvoiceRow[];
  payments: ProfilePaymentRow[];
  orders: ProfileOrderRow[];
  items: SuppliedItemRow[];
  /** Monthly purchases vs payments, trailing 12 months. */
  trend: TrendPoint[];
  fxMissing: number;
}

export function buildSupplierProfile(
  supplierId: string,
  options?: { asOf?: string },
): SupplierProfile {
  const asOf = options?.asOf ?? todayIsoDate();
  const docs = indexDocs().get(supplierId) ?? emptyDocs();
  const posted = postedInvoices(docs);
  const aging = listApAgingRows(asOf).filter((a) => a.supplierId === supplierId);
  const agingByInvoice = new Map(aging.map((a) => [a.invoiceId, a] as const));
  const ordersById = new Map(docs.orders.map((o) => [o.id, o] as const));
  let fxMissing = 0;

  const invoices: ProfileInvoiceRow[] = docs.invoices
    .map((inv) => {
      const total = round2(purchaseInvoiceTotal(inv));
      const ag = agingByInvoice.get(inv.id);
      const isPosted = inv.status === "posted";
      const outstanding = isPosted ? round2(ag?.outstandingAmount ?? 0) : 0;
      const paid = isPosted ? round2(Math.max(0, total - outstanding)) : 0;
      const settlement: InvoiceSettlement | null = !isPosted
        ? null
        : outstanding <= EPS
          ? "paid"
          : outstanding < total - EPS
            ? "partial"
            : "open";
      return {
        id: inv.id,
        number: inv.number,
        supplierInvoiceNumber: inv.supplierInvoiceNumber,
        date: inv.invoiceDate,
        dueDate: inv.dueDate,
        status: inv.status,
        currency: inv.currency,
        total,
        paid,
        outstanding,
        settlement,
        bucket: outstanding > EPS ? (ag?.bucket ?? null) : null,
        daysOverdue: outstanding > EPS ? Math.max(0, daysBetween(inv.dueDate, asOf)) : 0,
        purchaseOrderId: inv.purchaseOrderId,
        purchaseOrderNumber: inv.purchaseOrderId ? (ordersById.get(inv.purchaseOrderId)?.number ?? null) : null,
        lineCount: inv.lines.length,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));

  const payments: ProfilePaymentRow[] = docs.payments
    .map((v) => ({
      id: v.id,
      number: v.number,
      date: v.documentDate,
      currency: v.currency,
      amount: round2(v.amount),
      invoiceId: v.purchaseInvoiceId,
      invoiceNumber: v.purchaseInvoiceId ? (getPurchaseInvoiceById(v.purchaseInvoiceId)?.number ?? null) : null,
      funding: (v.bankAccountId ? "bank" : "cashbox") as "bank" | "cashbox",
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));

  const invoicesPerOrder = new Map<string, number>();
  for (const inv of docs.invoices) {
    if (!inv.purchaseOrderId || inv.status === "void") continue;
    invoicesPerOrder.set(inv.purchaseOrderId, (invoicesPerOrder.get(inv.purchaseOrderId) ?? 0) + 1);
  }

  const orders: ProfileOrderRow[] = docs.orders
    .map((po) => ({
      id: po.id,
      number: po.number,
      date: po.orderDate,
      expectedDate: po.expectedDeliveryDate || po.orderDate,
      status: po.status,
      currency: po.currency,
      total: round2(purchaseOrderTotal(po)),
      openValue: OPEN_PO_STATUSES.has(po.status) ? purchaseOrderOpenValue(po) : 0,
      receivedPct: purchaseOrderReceivedPct(po),
      lineCount: po.lines.length,
      invoiceCount: invoicesPerOrder.get(po.id) ?? 0,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));

  // Items supplied (Annex «المشتريات» in the supplier file) — posted invoices.
  const itemMap = new Map<string, SuppliedItemRow & { invoices: Set<string> }>();
  for (const inv of [...posted].sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate))) {
    for (const line of inv.lines) {
      const row =
        itemMap.get(line.itemId) ??
        {
          itemId: line.itemId,
          itemCode: line.itemCode,
          descriptionEn: line.descriptionEn,
          descriptionAr: line.descriptionAr,
          quantity: 0,
          value: 0,
          lastUnitPrice: line.unitPrice,
          lastCurrency: inv.currency,
          lastDate: inv.invoiceDate,
          invoiceCount: 0,
          invoices: new Set<string>(),
        };
      row.quantity += line.quantity;
      const usd = toUsd(line.quantity * line.unitPrice, inv.currency, inv.invoiceDate);
      if (usd != null) row.value += usd;
      if (inv.invoiceDate >= row.lastDate) {
        row.lastDate = inv.invoiceDate;
        row.lastUnitPrice = line.unitPrice;
        row.lastCurrency = inv.currency;
      }
      row.invoices.add(inv.id);
      itemMap.set(line.itemId, row);
    }
  }
  const items: SuppliedItemRow[] = [...itemMap.values()]
    .map(({ invoices: set, ...r }) => ({ ...r, value: round2(r.value), invoiceCount: set.size }))
    .sort((a, b) => b.value - a.value);

  const purchased = sumSplit(posted, (i) => i.currency, (i) => purchaseInvoiceTotal(i));
  const paid = sumSplit(docs.payments, (v) => v.currency, (v) => v.amount);
  const outstanding = sumSplit(aging, (a) => a.currency, (a) => a.outstandingAmount);
  const overdue = sumSplit(
    aging.filter((a) => AP_OVERDUE_BUCKETS.has(a.bucket)),
    (a) => a.currency,
    (a) => a.outstandingAmount,
  );

  const openOrders = { count: 0, USD: 0, EGP: 0 };
  for (const po of docs.orders) {
    if (!OPEN_PO_STATUSES.has(po.status)) continue;
    openOrders.count += 1;
    openOrders[po.currency] += purchaseOrderOpenValue(po);
  }

  let lifetimeUsd = 0;
  for (const inv of posted) {
    const usd = toUsd(purchaseInvoiceTotal(inv), inv.currency, inv.invoiceDate);
    if (usd == null) fxMissing += 1;
    else lifetimeUsd += usd;
  }

  // Average settlement days — invoices fully covered by linked payments.
  const linkedByInvoice = new Map<string, ReceiptPaymentRecord[]>();
  for (const v of docs.payments) {
    if (!v.purchaseInvoiceId) continue;
    const list = linkedByInvoice.get(v.purchaseInvoiceId) ?? [];
    list.push(v);
    linkedByInvoice.set(v.purchaseInvoiceId, list);
  }
  const settleDays: number[] = [];
  for (const inv of posted) {
    const linked = (linkedByInvoice.get(inv.id) ?? []).sort((a, b) => a.documentDate.localeCompare(b.documentDate));
    const total = purchaseInvoiceTotal(inv);
    let acc = 0;
    for (const v of linked) {
      if (v.currency !== inv.currency) continue;
      acc += v.amount;
      if (acc >= total - EPS) {
        settleDays.push(Math.max(0, daysBetween(inv.invoiceDate, v.documentDate)));
        break;
      }
    }
  }

  const dates = [
    ...posted.map((i) => i.invoiceDate),
    ...docs.payments.map((v) => v.documentDate),
    ...docs.orders.filter((o) => o.status !== "draft" && o.status !== "cancelled").map((o) => o.orderDate),
  ].sort();

  const startDate = new Date(`${asOf.slice(0, 7)}-01T12:00:00Z`);
  startDate.setUTCMonth(startDate.getUTCMonth() - 11);
  const trendPeriod: HubPeriod = { from: startDate.toISOString().slice(0, 10), to: asOf };

  return {
    purchased,
    paid,
    outstanding,
    overdue,
    advance: advanceSplit(purchased, paid),
    openOrders: { count: openOrders.count, USD: round2(openOrders.USD), EGP: round2(openOrders.EGP) },
    lastTransaction: lastTransactionOf(docs),
    firstTransaction: dates[0] ?? null,
    lastPurchase: posted.map((i) => i.invoiceDate).sort().at(-1) ?? null,
    lastPayment: docs.payments.map((v) => v.documentDate).sort().at(-1) ?? null,
    orderCount: docs.orders.length,
    invoiceCount: posted.length,
    draftInvoiceCount: docs.invoices.filter((i) => i.status === "draft").length,
    paymentCount: docs.payments.length,
    averageInvoice: posted.length > 0 ? round2(lifetimeUsd / posted.length) : null,
    averagePaymentDays:
      settleDays.length > 0 ? Math.round(settleDays.reduce((s, d) => s + d, 0) / settleDays.length) : null,
    aging: agingTotals(aging, asOf),
    invoices,
    payments,
    orders,
    items,
    trend: buildTrend([docs], trendPeriod),
    fxMissing,
  };
}

/* ─────────────────────────── Statement (Annex 01 §10.4 / كشف حساب المورد) ─────────────────────────── */

export interface StatementEntry {
  id: string;
  date: string;
  kind: "invoice" | "payment" | "return" | "discount" | "cheque" | "chequeCancelled";
  number: string;
  currency: Currency;
  /** Purchase invoice amount — increases what we owe. */
  purchases: number;
  /** Payment amount — reduces what we owe. */
  payments: number;
  /** Running payable in the entry's currency (purchases − payments). */
  balance: number;
  /** Linked invoice for allocated payments; supplier ref for invoices. */
  refNumber: string | null;
}

export interface CurrencyStatement {
  currency: Currency;
  opening: number;
  purchases: number;
  payments: number;
  closing: number;
  entries: StatementEntry[];
}

/**
 * Supplier statement for a date range — one ledger per currency with opening
 * balance (activity before `from`), period purchases / payments and running
 * payable balance.
 */
export function buildSupplierStatement(supplierId: string, period: HubPeriod): CurrencyStatement[] {
  const docs = indexDocs().get(supplierId) ?? emptyDocs();
  type Raw = Omit<StatementEntry, "balance">;
  const raw: Raw[] = [];
  for (const inv of postedInvoices(docs)) {
    raw.push({
      id: inv.id,
      date: inv.invoiceDate,
      kind: "invoice",
      number: inv.number,
      currency: inv.currency,
      purchases: round2(purchaseInvoiceTotal(inv)),
      payments: 0,
      refNumber: inv.supplierInvoiceNumber || null,
    });
  }
  for (const v of docs.payments) {
    raw.push({
      id: v.id,
      date: v.documentDate,
      kind: "payment",
      number: v.number,
      currency: v.currency,
      purchases: 0,
      payments: round2(v.amount),
      refNumber: v.purchaseInvoiceId ? (getPurchaseInvoiceById(v.purchaseInvoiceId)?.number ?? null) : null,
    });
  }
  for (const r of postedPurchaseReturnCredits({ supplierId })) {
    raw.push({
      id: r.id,
      date: r.returnDate,
      kind: "return",
      number: r.number,
      currency: r.currency,
      purchases: 0,
      payments: round2(r.creditAmount),
      refNumber: getPurchaseInvoiceById(r.invoiceId)?.number ?? null,
    });
  }
  // TA3-SDS-02 — discounts earned reduce what is owed, like a payment (no cash).
  for (const d of postedSettlementDiscounts({ kind: "earned", partyId: supplierId })) {
    raw.push({
      id: d.id,
      date: d.documentDate,
      kind: "discount",
      number: d.number,
      currency: d.currency,
      purchases: 0,
      payments: round2(d.amount),
      refNumber: d.purchaseInvoiceId ? (getPurchaseInvoiceById(d.purchaseInvoiceId)?.number ?? null) : null,
    });
  }
  // TA3-CHQ-03 — issued cheques settle on issue; a cancellation reinstates the debt.
  for (const c of chequesForParty("issued", supplierId)) {
    raw.push({ id: c.id, date: c.documentDate, kind: "cheque", number: c.number, currency: c.currency, purchases: 0, payments: round2(c.amount), refNumber: c.chequeNumber });
    if (c.status === "cancelled" && c.closedOn) {
      raw.push({ id: c.id, date: c.closedOn, kind: "chequeCancelled", number: c.number, currency: c.currency, purchases: round2(c.amount), payments: 0, refNumber: c.chequeNumber });
    }
  }
  const kindOrder = { invoice: 0, payment: 1, return: 2, discount: 3, cheque: 4, chequeCancelled: 5 } as const;
  raw.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || kindOrder[a.kind] - kindOrder[b.kind] || a.number.localeCompare(b.number),
  );

  const out: CurrencyStatement[] = [];
  for (const currency of ["USD", "EGP"] as const) {
    const lines = raw.filter((r) => r.currency === currency);
    if (lines.length === 0) continue;
    let opening = 0;
    for (const l of lines) if (l.date < period.from) opening += l.purchases - l.payments;
    let running = opening;
    let purchases = 0;
    let payments = 0;
    const entries: StatementEntry[] = [];
    for (const l of lines) {
      if (l.date < period.from || l.date > period.to) continue;
      running += l.purchases - l.payments;
      purchases += l.purchases;
      payments += l.payments;
      entries.push({ ...l, balance: round2(running) });
    }
    out.push({
      currency,
      opening: round2(opening),
      purchases: round2(purchases),
      payments: round2(payments),
      closing: round2(running),
      entries,
    });
  }
  return out;
}
