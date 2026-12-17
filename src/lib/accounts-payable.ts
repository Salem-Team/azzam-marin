/**
 * Accounts payable projections from posted purchase invoices + payments.
 * Frontend-local; not server GL / multi-currency ledger.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { postedPurchaseReturnCredits } from "@/lib/purchase-returns-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  purchaseInvoiceDetailsHref,
  purchaseReturnDetailsHref,
  chequeDetailsHref,
  settlementDiscountDetailsHref,
} from "@/lib/record-routes";
import { chequeCredits, chequesForParty } from "@/lib/cheques-store";
import { postedSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { listPartyOpenings } from "@/lib/party-openings-store";
import { getSupplierById, listSuppliers } from "@/lib/suppliers-store";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

export type ApAgingBucket =
  | "not_due"
  | "d1_30"
  | "d31_60"
  | "d61_90"
  | "d90_plus";

export interface ApAgingRow {
  invoiceId: string;
  invoiceNumber: string;
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  currency: "USD" | "EGP";
  dueDate: string;
  outstandingAmount: number;
  bucket: ApAgingBucket;
}

export interface SupplierStatementDerivedLine {
  id: string;
  date: string;
  kind: "invoice" | "payment" | "credit";
  labelEn: string;
  labelAr: string;
  debit: number;
  credit: number;
  currency: "USD" | "EGP";
  href: string | null;
}

function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const a = new Date(`${fromIsoDate}T12:00:00Z`).getTime();
  const b = new Date(`${toIsoDate}T12:00:00Z`).getTime();
  return Math.floor((b - a) / 86_400_000);
}

export function apAgingBucket(
  dueDate: string,
  asOfDate = todayIsoDate(),
): ApAgingBucket {
  const overdue = daysBetween(dueDate, asOfDate);
  if (overdue <= 0) return "not_due";
  if (overdue <= 30) return "d1_30";
  if (overdue <= 60) return "d31_60";
  if (overdue <= 90) return "d61_90";
  return "d90_plus";
}

/**
 * Posted PI outstanding as of a date: reconstruct from invoice total, apply
 * linked payments and purchase-return credits (TA3-PRT-04) dated on/before
 * asOf, then FIFO unallocated payments and the return credit left over after
 * its own invoice (same currency) dated on/before asOf. Mirrors AR aging as-of semantics —
 * does not trust live `outstandingAmount` alone (which includes future-dated
 * linked payments).
 */
export function listApAgingRows(asOfDate = todayIsoDate()): ApAgingRow[] {
  type Working = {
    invoiceId: string;
    invoiceNumber: string;
    supplierId: string;
    currency: "USD" | "EGP";
    dueDate: string;
    remaining: number;
  };

  const working: Working[] = [];
  const openings = listPartyOpenings({ partyType: "supplier", asOf: asOfDate });
  for (const ob of openings) {
    if (ob.direction !== "owed_by_us") continue;
    working.push({
      invoiceId: ob.id,
      invoiceNumber: ob.number,
      supplierId: ob.partyId,
      currency: ob.currency,
      dueDate: ob.asOfDate,
      remaining: ob.amount,
    });
  }
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    if (inv.invoiceDate > asOfDate) continue;
    const remaining = purchaseInvoiceTotal(inv);
    if (remaining <= 0.009) continue;
    working.push({
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      supplierId: inv.supplierId,
      currency: inv.currency,
      dueDate: inv.dueDate,
      remaining,
    });
  }

  const payments = listReceiptsPayments().filter(
    (v) =>
      v.status === "posted" &&
      v.type === "payment" &&
      v.partyType === "supplier",
  );

  // 1) Invoice-linked payments dated on/before asOf
  for (const v of payments) {
    if (!v.purchaseInvoiceId) continue;
    if (v.documentDate > asOfDate) continue;
    const row = working.find((w) => w.invoiceId === v.purchaseInvoiceId);
    if (!row) continue;
    if (row.currency !== v.currency) continue;
    row.remaining = Math.max(0, row.remaining - v.amount);
  }

  // 1b) Purchase-return credits against their own invoice first; any excess
  //     becomes a supplier credit applied FIFO below (DEC-TA3-PRT-AP).
  const returnExcess: { partyId: string; currency: "USD" | "EGP"; amount: number; documentDate: string; id: string }[] = [];
  for (const r of postedPurchaseReturnCredits({ asOf: asOfDate })) {
    let left = r.creditAmount;
    const row = working.find((w) => w.invoiceId === r.invoiceId && w.currency === r.currency);
    if (row) {
      const apply = Math.min(row.remaining, left);
      row.remaining = Math.max(0, row.remaining - apply);
      left -= apply;
    }
    if (left > 0.009) {
      returnExcess.push({ partyId: r.supplierId, currency: r.currency, amount: left, documentDate: r.returnDate, id: r.id });
    }
  }

  // 1c) Discounts earned (TA3-SDS-02): linked ones reduce their invoice; the
  //     rest (unlinked or beyond it) join the FIFO pool like a payment.
  const discountPool: typeof returnExcess = [];
  for (const d of postedSettlementDiscounts({ kind: "earned", asOf: asOfDate })) {
    let left = d.amount;
    const row = d.purchaseInvoiceId
      ? working.find((w) => w.invoiceId === d.purchaseInvoiceId && w.currency === d.currency)
      : undefined;
    if (row) {
      const apply = Math.min(row.remaining, left);
      row.remaining = Math.max(0, row.remaining - apply);
      left -= apply;
    }
    if (left > 0.009) {
      discountPool.push({ partyId: d.partyId, currency: d.currency, amount: left, documentDate: d.documentDate, id: d.id });
    }
  }

  // 1d) Issued cheques not cancelled as of the date (TA3-CHQ-03) settle like a payment.
  const chequePool: typeof returnExcess = chequeCredits({ direction: "issued", asOf: asOfDate }).map((c) => ({
    partyId: c.partyId,
    currency: c.currency,
    amount: c.amount,
    documentDate: c.documentDate,
    id: c.id,
  }));

  // 2) FIFO unallocated payments + leftover return credits + unlinked discounts + cheques per supplier + currency (on/before asOf)
  const unallocated = [
    ...payments
      .filter((v) => !v.purchaseInvoiceId && v.documentDate <= asOfDate)
      .map((v) => ({ partyId: v.partyId, currency: v.currency, amount: v.amount, documentDate: v.documentDate, id: v.id })),
    ...returnExcess,
    ...discountPool,
    ...chequePool,
    // Opening advances (the supplier owed us) settle later invoices.
    ...openings
      .filter((ob) => ob.direction === "owed_to_us")
      .map((ob) => ({ partyId: ob.partyId, currency: ob.currency, amount: ob.amount, documentDate: ob.asOfDate, id: ob.id })),
  ].sort(
      (a, b) =>
        a.documentDate.localeCompare(b.documentDate) ||
        a.id.localeCompare(b.id),
    );

  for (const v of unallocated) {
    let left = v.amount;
    const targets = working
      .filter(
        (w) =>
          w.supplierId === v.partyId &&
          w.currency === v.currency &&
          w.remaining > 0,
      )
      .sort(
        (a, b) =>
          a.dueDate.localeCompare(b.dueDate) ||
          a.invoiceId.localeCompare(b.invoiceId),
      );
    for (const row of targets) {
      if (left <= 0) break;
      const apply = Math.min(row.remaining, left);
      row.remaining -= apply;
      left -= apply;
    }
  }

  const rows: ApAgingRow[] = [];
  for (const w of working) {
    if (w.remaining <= 0.009) continue;
    const supplier = getSupplierById(w.supplierId);
    rows.push({
      invoiceId: w.invoiceId,
      invoiceNumber: w.invoiceNumber,
      supplierId: w.supplierId,
      supplierCode: supplier?.code ?? "",
      supplierNameEn: supplier?.nameEn ?? w.supplierId,
      supplierNameAr: supplier?.nameAr ?? w.supplierId,
      currency: w.currency,
      dueDate: w.dueDate,
      outstandingAmount: w.remaining,
      bucket: apAgingBucket(w.dueDate, asOfDate),
    });
  }
  return rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Unallocated posted supplier payments remaining after FIFO aging apply. */
export function unallocatedSupplierPaymentsByCurrency(supplierId: string): {
  USD: number;
  EGP: number;
} {
  const out = { USD: 0, EGP: 0 };
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "payment" || v.partyType !== "supplier") continue;
    if (v.partyId !== supplierId || v.purchaseInvoiceId) continue;
    out[v.currency] += v.amount;
  }
  return out;
}

export function buildSupplierDerivedStatement(
  supplierId: string,
  currency?: "USD" | "EGP",
): SupplierStatementDerivedLine[] {
  const lines: SupplierStatementDerivedLine[] = [];

  for (const ob of listPartyOpenings({ partyType: "supplier", partyId: supplierId })) {
    if (currency && ob.currency !== currency) continue;
    const weOwe = ob.direction === "owed_by_us";
    lines.push({
      id: ob.id,
      date: ob.asOfDate,
      kind: weOwe ? "invoice" : "credit",
      labelEn: `Opening balance ${ob.number}`,
      labelAr: `رصيد افتتاحي ${ob.number}`,
      debit: weOwe ? ob.amount : 0,
      credit: weOwe ? 0 : ob.amount,
      currency: ob.currency,
      href: null,
    });
  }

  for (const inv of listPurchaseInvoices()) {
    if (inv.supplierId !== supplierId || inv.status !== "posted") continue;
    if (currency && inv.currency !== currency) continue;
    const total = purchaseInvoiceTotal(inv);
    lines.push({
      id: inv.id,
      date: inv.invoiceDate,
      kind: "invoice",
      labelEn: `Purchase invoice ${inv.number}`,
      labelAr: `فاتورة مشتريات ${inv.number}`,
      debit: total,
      credit: 0,
      currency: inv.currency,
      href: purchaseInvoiceDetailsHref(inv.id),
    });
  }

  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "payment" || v.partyType !== "supplier") continue;
    if (v.partyId !== supplierId) continue;
    if (currency && v.currency !== currency) continue;
    lines.push({
      id: v.id,
      date: v.documentDate,
      kind: "payment",
      labelEn: `Payment ${v.number}`,
      labelAr: `سند صرف ${v.number}`,
      debit: 0,
      credit: v.amount,
      currency: v.currency,
      href: `/receipts-payments?rp=${encodeURIComponent(v.id)}`,
    });
  }

  for (const r of postedPurchaseReturnCredits({ supplierId })) {
    if (currency && r.currency !== currency) continue;
    lines.push({
      id: r.id,
      date: r.returnDate,
      kind: "credit",
      labelEn: `Purchase return ${r.number}`,
      labelAr: `مرتجع مشتريات ${r.number}`,
      debit: 0,
      credit: r.creditAmount,
      currency: r.currency,
      href: purchaseReturnDetailsHref(r.id),
    });
  }

  for (const d of postedSettlementDiscounts({ kind: "earned", partyId: supplierId })) {
    if (currency && d.currency !== currency) continue;
    lines.push({
      id: d.id,
      date: d.documentDate,
      kind: "credit",
      labelEn: `Discount earned ${d.number}`,
      labelAr: `خصم مكتسب ${d.number}`,
      debit: 0,
      credit: d.amount,
      currency: d.currency,
      href: settlementDiscountDetailsHref(d.id),
    });
  }

  // TA3-CHQ-03 — an issued cheque settles on issue; a cancellation reinstates it.
  for (const c of chequesForParty("issued", supplierId)) {
    if (currency && c.currency !== currency) continue;
    lines.push({
      id: c.id,
      date: c.documentDate,
      kind: "payment",
      labelEn: `Cheque issued ${c.chequeNumber} (${c.number})`,
      labelAr: `شيك صادر ${c.chequeNumber} (${c.number})`,
      debit: 0,
      credit: c.amount,
      currency: c.currency,
      href: chequeDetailsHref(c.id),
    });
    if (c.status === "cancelled" && c.closedOn) {
      lines.push({
        id: `${c.id}:cancel`,
        date: c.closedOn,
        kind: "credit",
        labelEn: `Cheque cancelled ${c.chequeNumber} (${c.number})`,
        labelAr: `شيك ملغى ${c.chequeNumber} (${c.number})`,
        debit: c.amount,
        credit: 0,
        currency: c.currency,
        href: chequeDetailsHref(c.id),
      });
    }
  }

  return lines.sort((a, b) => a.date.localeCompare(b.date));
}

/** Posted discounts earned from a supplier, per currency (TA3-SDS-02). */
export function postedDiscountsEarnedByCurrency(supplierId: string): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const d of postedSettlementDiscounts({ kind: "earned", partyId: supplierId })) out[d.currency] += d.amount;
  return out;
}

/** Posted purchase-return credits for a supplier, per currency (TA3-PRT-04). */
export function postedPurchaseReturnCreditsByCurrency(supplierId: string): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const r of postedPurchaseReturnCredits({ supplierId })) out[r.currency] += r.creditAmount;
  return out;
}

/**
 * AP outstanding after FIFO unallocated payments — aligns with aging totals.
 */
export function postedPurchaseInvoiceOutstandingByCurrency(
  supplierId: string,
): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const row of listApAgingRows()) {
    if (row.supplierId !== supplierId) continue;
    out[row.currency] += row.outstandingAmount;
  }
  return out;
}

/**
 * Linked-payment remaining on the invoice record.
 * Decrements only when a payment is posted with `purchaseInvoiceId` set.
 * Does **not** include FIFO application of unallocated supplier payments.
 */
export function purchaseInvoiceLinkedOutstanding(
  invoice: PurchaseInvoiceRecord,
): number {
  return Math.max(0, invoice.outstandingAmount);
}

/** Sum of posted payments explicitly linked to this purchase invoice. */
export function purchaseInvoiceLinkedPaymentsTotal(invoiceId: string): number {
  let sum = 0;
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "payment" || v.partyType !== "supplier") continue;
    if (v.purchaseInvoiceId !== invoiceId) continue;
    sum += v.amount;
  }
  return sum;
}

/**
 * AP aging remaining for one invoice after linked + FIFO unallocated apply.
 * Returns 0 when the invoice is fully covered (row omitted from aging).
 */
export function purchaseInvoiceApAgingRemaining(
  invoiceId: string,
  asOfDate = todayIsoDate(),
): number {
  const row = listApAgingRows(asOfDate).find((r) => r.invoiceId === invoiceId);
  return row?.outstandingAmount ?? 0;
}

/**
 * Portion of the invoice's linked outstanding that FIFO unallocated payments
 * have already absorbed in aging (linkedOutstanding − agingRemaining).
 */
export function purchaseInvoiceFifoAbsorbedAmount(
  invoice: PurchaseInvoiceRecord,
  asOfDate = todayIsoDate(),
): number {
  const linked = purchaseInvoiceLinkedOutstanding(invoice);
  const aging = purchaseInvoiceApAgingRemaining(invoice.id, asOfDate);
  return Math.max(0, Math.round((linked - aging) * 1000) / 1000);
}

export interface PurchaseInvoiceApBreakdown {
  invoiceTotal: number;
  linkedPayments: number;
  linkedOutstanding: number;
  fifoAbsorbed: number;
  apAgingRemaining: number;
  currency: "USD" | "EGP";
}

/** Single-invoice AP breakdown for UI / reconciliation. */
export function buildPurchaseInvoiceApBreakdown(
  invoice: PurchaseInvoiceRecord,
  asOfDate = todayIsoDate(),
): PurchaseInvoiceApBreakdown {
  const invoiceTotal = purchaseInvoiceTotal(invoice);
  const linkedPayments = purchaseInvoiceLinkedPaymentsTotal(invoice.id);
  const linkedOutstanding = purchaseInvoiceLinkedOutstanding(invoice);
  const apAgingRemaining = purchaseInvoiceApAgingRemaining(
    invoice.id,
    asOfDate,
  );
  const fifoAbsorbed = purchaseInvoiceFifoAbsorbedAmount(invoice, asOfDate);
  return {
    invoiceTotal,
    linkedPayments,
    linkedOutstanding,
    fifoAbsorbed,
    apAgingRemaining,
    currency: invoice.currency,
  };
}

export function listPostedInvoicesForSupplier(
  supplierId: string,
): PurchaseInvoiceRecord[] {
  return listPurchaseInvoices().filter(
    (i) => i.supplierId === supplierId && i.status === "posted",
  );
}

export function suppliersWithPostedPayables(): string[] {
  const ids = new Set<string>();
  for (const inv of listPurchaseInvoices()) {
    if (inv.status === "posted" && inv.outstandingAmount > 0) {
      ids.add(inv.supplierId);
    }
  }
  return listSuppliers()
    .filter((s) => ids.has(s.id))
    .map((s) => s.id);
}
