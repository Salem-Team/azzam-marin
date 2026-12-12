/**
 * Quotations hub — pure projections over the browser-local quotation store.
 *
 * Annex 01 §9.1 (create quotation · items/qty/prices · totals · PDF · WhatsApp ·
 * email) and §9 sales cycle (quotation → invoice, converted once). Values are
 * shown per document currency; hub totals use the USD equivalent at the quote
 * date (EGP without a rate is excluded and counted). Frontend-local only.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import { getItemById } from "@/lib/items-store";
import { quotationLineNet, quotationPastValidity } from "@/lib/quotations-store";
import { salesToUsd } from "@/lib/sales-invoices-hub";
import { getSalesInvoiceById } from "@/lib/sales-invoices-store";
import { trendKeys, type HubPeriod } from "@/lib/warehouses/warehouses-hub";
import type { QuotationRecord, QuotationStatus } from "@/types/quotation";
import type { SalesInvoiceRecord } from "@/types/sales";

type Currency = "USD" | "EGP";

export const QUOTATION_STATUSES: readonly QuotationStatus[] = ["draft", "sent", "accepted", "rejected", "expired"];
/** Days before `validUntil` that count as "expiring soon". */
export const EXPIRY_WINDOW_DAYS = 7;

const round2 = (n: number) => Math.round(n * 100) / 100;

function dayDiff(from: string, to: string): number {
  const a = Date.parse(`${from.slice(0, 10)}T12:00:00Z`);
  const b = Date.parse(`${to.slice(0, 10)}T12:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export interface QuotationLineView {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  imageSrc: string | null;
  unit: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gross: number;
  net: number;
}

export interface QuotationRow {
  record: QuotationRecord;
  customerNameEn: string;
  customerNameAr: string;
  customerCode: string;
  currency: Currency;
  gross: number;
  discount: number;
  discountPct: number;
  total: number;
  totalUsd: number | null;
  units: number;
  lines: QuotationLineView[];
  /** Days until `validUntil` (negative once past). */
  daysLeft: number;
  /** Open (draft/sent) and inside the expiry window. */
  expiringSoon: boolean;
  /** Open but already past validity (expiry rule not yet applied). */
  overdue: boolean;
  invoice: SalesInvoiceRecord | null;
}

export function isOpenQuotation(status: QuotationStatus): boolean {
  return status === "draft" || status === "sent";
}

export function buildQuotationRow(q: QuotationRecord, asOf: string = todayIsoDate()): QuotationRow {
  const customer = getCustomerById(q.customerId);
  const lines: QuotationLineView[] = q.lines.map((l) => {
    const item = getItemById(l.itemId);
    return {
      itemId: l.itemId,
      itemCode: item?.itemCode ?? l.itemCode,
      nameEn: item?.nameEn ?? l.descriptionEn,
      nameAr: item?.nameAr ?? l.descriptionAr,
      imageSrc: item?.imageSrc ?? null,
      unit: item?.unitOfMeasure ?? "",
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discount: l.discount,
      gross: round2(l.quantity * l.unitPrice),
      net: round2(quotationLineNet(l)),
    };
  });
  const gross = round2(lines.reduce((s, l) => s + l.gross, 0));
  const total = round2(lines.reduce((s, l) => s + l.net, 0));
  const discount = round2(gross - total);
  const daysLeft = dayDiff(asOf, q.validUntil);
  const open = isOpenQuotation(q.status);
  const usd = salesToUsd(total, q.currency, q.quoteDate);
  return {
    record: q,
    customerNameEn: customer?.nameEn ?? q.customerId,
    customerNameAr: customer?.nameAr ?? q.customerId,
    customerCode: customer?.code ?? "",
    currency: q.currency,
    gross,
    discount,
    discountPct: gross > 0 ? round2((discount / gross) * 100) : 0,
    total,
    totalUsd: usd == null ? null : round2(usd),
    units: lines.reduce((s, l) => s + l.quantity, 0),
    lines,
    daysLeft,
    expiringSoon: open && daysLeft >= 0 && daysLeft <= EXPIRY_WINDOW_DAYS,
    overdue: open && quotationPastValidity(q, asOf),
    invoice: q.convertToInvoiceId ? (getSalesInvoiceById(q.convertToInvoiceId) ?? null) : null,
  };
}

/* ─────────────────────────── Hub ─────────────────────────── */

export interface QuotationTrendPoint {
  key: string;
  quotedUsd: number;
  acceptedUsd: number;
  documents: number;
}

export interface QuotationCustomerRow {
  customerId: string;
  nameEn: string;
  nameAr: string;
  documents: number;
  quotedUsd: number;
  acceptedUsd: number;
}

export interface QuotationItemRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  imageSrc: string | null;
  units: number;
  quotes: number;
}

export interface QuotationsHub {
  rows: QuotationRow[];
  totals: {
    documents: number;
    byStatus: Record<QuotationStatus, number>;
    /** Open (draft + sent) value, USD equivalent. */
    pipelineUsd: number;
    acceptedUsd: number;
    quotedUsd: number;
    /** Accepted ÷ decided (accepted + rejected + expired); null with no decisions. */
    winRatePct: number | null;
    expiringSoon: number;
    converted: number;
    /** Accepted but not yet converted to an invoice. */
    awaitingConversion: number;
    avgDiscountPct: number;
    noRate: number;
  };
  trendBucket: "day" | "month";
  trend: QuotationTrendPoint[];
  topCustomers: QuotationCustomerRow[];
  topItems: QuotationItemRow[];
  /** Open quotations nearest to expiry (period-independent). */
  expiring: QuotationRow[];
}

export function buildQuotationsHub(all: readonly QuotationRecord[], period: HubPeriod, asOf: string = todayIsoDate()): QuotationsHub {
  const rows = all
    .filter((q) => q.quoteDate >= period.from && q.quoteDate <= period.to)
    .map((q) => buildQuotationRow(q, asOf))
    .sort((a, b) => b.record.quoteDate.localeCompare(a.record.quoteDate) || b.record.number.localeCompare(a.record.number));

  const byStatus: Record<QuotationStatus, number> = { draft: 0, sent: 0, accepted: 0, rejected: 0, expired: 0 };
  const { bucket, keys } = trendKeys(period.from, period.to);
  const trend = new Map<string, QuotationTrendPoint>(keys.map((k) => [k, { key: k, quotedUsd: 0, acceptedUsd: 0, documents: 0 }]));
  const customers = new Map<string, QuotationCustomerRow>();
  const items = new Map<string, QuotationItemRow>();
  let pipelineUsd = 0;
  let acceptedUsd = 0;
  let quotedUsd = 0;
  let noRate = 0;
  let converted = 0;
  let awaitingConversion = 0;
  let expiringSoon = 0;
  let discountSum = 0;
  let grossSum = 0;

  for (const row of rows) {
    const s = row.record.status;
    byStatus[s] += 1;
    const v = row.totalUsd ?? 0;
    if (row.totalUsd == null) noRate += 1;
    quotedUsd += v;
    if (isOpenQuotation(s)) pipelineUsd += v;
    if (s === "accepted") {
      acceptedUsd += v;
      if (row.record.convertToInvoiceId) converted += 1;
      else awaitingConversion += 1;
    }
    if (row.expiringSoon) expiringSoon += 1;
    if (row.totalUsd != null && row.total > 0) {
      const rate = row.totalUsd / row.total;
      discountSum += row.discount * rate;
      grossSum += row.gross * rate;
    }

    const point = trend.get(bucket === "day" ? row.record.quoteDate : row.record.quoteDate.slice(0, 7));
    if (point) {
      point.quotedUsd = round2(point.quotedUsd + v);
      if (s === "accepted") point.acceptedUsd = round2(point.acceptedUsd + v);
      point.documents += 1;
    }

    const c = customers.get(row.record.customerId) ?? {
      customerId: row.record.customerId,
      nameEn: row.customerNameEn,
      nameAr: row.customerNameAr,
      documents: 0,
      quotedUsd: 0,
      acceptedUsd: 0,
    };
    c.documents += 1;
    c.quotedUsd = round2(c.quotedUsd + v);
    if (s === "accepted") c.acceptedUsd = round2(c.acceptedUsd + v);
    customers.set(row.record.customerId, c);

    for (const l of row.lines) {
      const it = items.get(l.itemId) ?? { itemId: l.itemId, itemCode: l.itemCode, nameEn: l.nameEn, nameAr: l.nameAr, imageSrc: l.imageSrc, units: 0, quotes: 0 };
      it.units += l.quantity;
      it.quotes += 1;
      items.set(l.itemId, it);
    }
  }

  const decided = byStatus.accepted + byStatus.rejected + byStatus.expired;
  const expiring = all
    .map((q) => buildQuotationRow(q, asOf))
    .filter((r) => r.expiringSoon || r.overdue)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 6);

  return {
    rows,
    totals: {
      documents: rows.length,
      byStatus,
      pipelineUsd: round2(pipelineUsd),
      acceptedUsd: round2(acceptedUsd),
      quotedUsd: round2(quotedUsd),
      winRatePct: decided > 0 ? round2((byStatus.accepted / decided) * 100) : null,
      expiringSoon,
      converted,
      awaitingConversion,
      avgDiscountPct: grossSum > 0 ? round2((discountSum / grossSum) * 100) : 0,
      noRate,
    },
    trendBucket: bucket,
    trend: [...trend.values()],
    topCustomers: [...customers.values()].sort((a, b) => b.quotedUsd - a.quotedUsd).slice(0, 5),
    topItems: [...items.values()].sort((a, b) => b.quotes - a.quotes || b.units - a.units).slice(0, 6),
    expiring,
  };
}

export type QuotationStatusTab = "all" | QuotationStatus;

export function filterQuotationRows(rows: readonly QuotationRow[], opts: { query: string; status: QuotationStatusTab; currency: "" | Currency }): QuotationRow[] {
  const q = opts.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (opts.status !== "all" && row.record.status !== opts.status) return false;
    if (opts.currency && row.currency !== opts.currency) return false;
    if (!q) return true;
    return [row.record.number, row.customerNameEn, row.customerNameAr, row.customerCode, row.record.notes, ...row.lines.flatMap((l) => [l.itemCode, l.nameEn, l.nameAr])]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

/* ─────────────────────────── Sharing (Annex 01 §9.1) ─────────────────────────── */

/** Plain-text quotation summary for WhatsApp / email bodies. */
export function quotationShareText(row: QuotationRow, locale: "en" | "ar", money: (v: number) => string, date: (iso: string) => string): string {
  const r = row.record;
  const name = locale === "ar" ? row.customerNameAr : row.customerNameEn;
  const lines = row.lines.map((l, i) => `${i + 1}. ${l.itemCode} — ${locale === "ar" ? l.nameAr : l.nameEn} × ${l.quantity} = ${money(l.net)}`);
  if (locale === "ar") {
    return [`عرض سعر ${r.number}`, `العميل: ${name}`, `التاريخ: ${date(r.quoteDate)} · صالح حتى: ${date(r.validUntil)}`, "", ...lines, "", `الإجمالي: ${money(row.total)}`, "AZZAM MARINE"].join("\n");
  }
  return [`Quotation ${r.number}`, `Customer: ${name}`, `Date: ${date(r.quoteDate)} · Valid until: ${date(r.validUntil)}`, "", ...lines, "", `Total: ${money(row.total)}`, "AZZAM MARINE"].join("\n");
}

/** `wa.me` needs digits only, international form. Returns null when no usable number. */
export function whatsappDigits(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "").replace(/^00/, "");
  return digits.length >= 8 ? digits : null;
}
