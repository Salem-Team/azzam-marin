/**
 * Customer AR projections from posted sales invoices, returns, and receipt vouchers.
 * Frontend-local — not a server AR ledger.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { chequeCreditByCurrency, chequeCredits, chequesForParty } from "@/lib/cheques-store";
import { postedSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { listPartyOpenings, partyOpeningNetByCurrency } from "@/lib/party-openings-store";
import {
  customerDetailsHref,
  salesInvoicesHref,
  salesReturnsHref,
  chequeDetailsHref,
  settlementDiscountDetailsHref,
} from "@/lib/record-routes";
import type { ApAgingBucket } from "@/lib/accounts-payable";
import { apAgingBucket } from "@/lib/accounts-payable";

export interface CustomerStatementLine {
  id: string;
  date: string;
  kind: "invoice" | "receipt" | "return" | "credit";
  labelEn: string;
  labelAr: string;
  debit: number;
  credit: number;
  currency: "USD" | "EGP";
  href: string | null;
}

export interface CustomerHistorySummary {
  invoiceCount: number;
  returnCount: number;
  receiptCount: number;
  invoicedTotal: number;
  returnedTotal: number;
  receiptsTotal: number;
  /** @deprecated Prefer currency-split fields — mixed sum is not a USD total. */
  outstanding: number;
  invoicedUsd: number;
  invoicedEgp: number;
  returnedUsd: number;
  returnedEgp: number;
  receiptsUsd: number;
  receiptsEgp: number;
  /** Posted discounts allowed (TA3-SDS-01) — no cash. */
  discountsUsd: number;
  discountsEgp: number;
  /** Received cheques not bounced (TA3-CHQ-02) — credit from receipt. */
  chequesUsd: number;
  chequesEgp: number;
  outstandingUsd: number;
  outstandingEgp: number;
  /** Opening balance (legacy migration): + customer owes us, − we owe them. */
  openingUsd: number;
  openingEgp: number;
}

function postedReturnCreditForInvoice(
  invoiceId: string,
  customerId: string,
  asOfDate?: string,
): number {
  const invoice = getSalesInvoiceById(invoiceId);
  if (!invoice || invoice.customerId !== customerId) return 0;
  if (invoice.status !== "posted") return 0;

  let credit = 0;
  for (const ret of listSalesReturns()) {
    if (ret.invoiceId !== invoiceId || ret.status !== "posted") continue;
    if (asOfDate && ret.returnDate > asOfDate) continue;
    for (const line of ret.lines) {
      const invLine = invoice.lines.find((l) => l.itemId === line.itemId);
      if (!invLine) continue;
      const unitNet =
        invLine.quantity > 0
          ? salesInvoiceLineNet(invLine) / invLine.quantity
          : 0;
      credit += unitNet * line.quantity;
    }
  }
  return credit;
}

export function postedSalesReturnCreditsForCustomer(
  customerId: string,
): number {
  let total = 0;
  for (const inv of listSalesInvoices()) {
    if (inv.customerId !== customerId || inv.status !== "posted") continue;
    total += postedReturnCreditForInvoice(inv.id, customerId);
  }
  return total;
}

export function postedSalesReturnCreditsForCustomerByCurrency(
  customerId: string,
): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const inv of listSalesInvoices()) {
    if (inv.customerId !== customerId || inv.status !== "posted") continue;
    out[inv.currency] += postedReturnCreditForInvoice(inv.id, customerId);
  }
  return out;
}

/** Posted discounts allowed for a customer, per currency (TA3-SDS-01). */
export function postedDiscountsAllowedByCurrency(customerId: string, asOf?: string): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const d of postedSettlementDiscounts({ kind: "allowed", partyId: customerId, asOf })) out[d.currency] += d.amount;
  return out;
}

export function buildCustomerHistorySummary(
  customerId: string,
): CustomerHistorySummary {
  const invoices = listSalesInvoices().filter(
    (i) => i.customerId === customerId && i.status === "posted",
  );
  const invoiceIds = new Set(invoices.map((i) => i.id));
  const returns = listSalesReturns().filter(
    (r) => r.status === "posted" && invoiceIds.has(r.invoiceId),
  );
  const receipts = listReceiptsPayments().filter((v) => {
    if (v.status !== "posted") return false;
    if (v.type !== "receipt" || v.partyType !== "customer") return false;
    if (v.partyId !== customerId) return false;
    // Drop receipts bound to cancelled/missing invoices (cancel without void)
    if (v.salesInvoiceId) {
      const inv = getSalesInvoiceById(v.salesInvoiceId);
      if (!inv || inv.status === "cancelled") return false;
    }
    return true;
  });

  let invoicedUsd = 0;
  let invoicedEgp = 0;
  for (const i of invoices) {
    const t = salesInvoiceTotal(i);
    if (i.currency === "EGP") invoicedEgp += t;
    else invoicedUsd += t;
  }
  const returnedBy = postedSalesReturnCreditsForCustomerByCurrency(customerId);
  let receiptsUsd = 0;
  let receiptsEgp = 0;
  for (const v of receipts) {
    if (v.currency === "EGP") receiptsEgp += v.amount;
    else receiptsUsd += v.amount;
  }
  const invoicedTotal = invoicedUsd + invoicedEgp;
  const returnedTotal = returnedBy.USD + returnedBy.EGP;
  const receiptsTotal = receiptsUsd + receiptsEgp;
  const discountsBy = postedDiscountsAllowedByCurrency(customerId);
  const chequesBy = chequeCreditByCurrency("received", customerId);
  const opening = partyOpeningNetByCurrency("customer", customerId);
  const outstandingUsd = Math.max(0, opening.USD + invoicedUsd - returnedBy.USD - receiptsUsd - discountsBy.USD - chequesBy.USD);
  const outstandingEgp = Math.max(0, opening.EGP + invoicedEgp - returnedBy.EGP - receiptsEgp - discountsBy.EGP - chequesBy.EGP);

  return {
    invoiceCount: invoices.length,
    returnCount: returns.length,
    receiptCount: receipts.length,
    invoicedTotal,
    returnedTotal,
    receiptsTotal,
    outstanding: outstandingUsd + outstandingEgp,
    invoicedUsd,
    invoicedEgp,
    returnedUsd: returnedBy.USD,
    returnedEgp: returnedBy.EGP,
    receiptsUsd,
    receiptsEgp,
    discountsUsd: discountsBy.USD,
    discountsEgp: discountsBy.EGP,
    chequesUsd: chequesBy.USD,
    chequesEgp: chequesBy.EGP,
    outstandingUsd,
    outstandingEgp,
    openingUsd: opening.USD,
    openingEgp: opening.EGP,
  };
}

export function buildCustomerDerivedStatement(
  customerId: string,
): CustomerStatementLine[] {
  const lines: CustomerStatementLine[] = [];

  for (const ob of listPartyOpenings({ partyType: "customer", partyId: customerId })) {
    const owes = ob.direction === "owed_to_us";
    lines.push({
      id: ob.id,
      date: ob.asOfDate,
      kind: owes ? "invoice" : "credit",
      labelEn: `Opening balance ${ob.number}`,
      labelAr: `رصيد افتتاحي ${ob.number}`,
      debit: owes ? ob.amount : 0,
      credit: owes ? 0 : ob.amount,
      currency: ob.currency,
      href: null,
    });
  }

  for (const inv of listSalesInvoices()) {
    if (inv.customerId !== customerId || inv.status !== "posted") continue;
    lines.push({
      id: inv.id,
      date: inv.invoiceDate,
      kind: "invoice",
      labelEn: `Sales invoice ${inv.number}`,
      labelAr: `فاتورة مبيعات ${inv.number}`,
      debit: salesInvoiceTotal(inv),
      credit: 0,
      currency: inv.currency,
      href: salesInvoicesHref({ highlight: inv.id }),
    });
  }

  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted") continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    if (!inv || inv.customerId !== customerId) continue;
    let thisCredit = 0;
    for (const line of ret.lines) {
      const invLine = inv.lines.find((l) => l.itemId === line.itemId);
      if (!invLine) continue;
      const unitNet =
        invLine.quantity > 0
          ? salesInvoiceLineNet(invLine) / invLine.quantity
          : 0;
      thisCredit += unitNet * line.quantity;
    }
    lines.push({
      id: ret.id,
      date: ret.returnDate,
      kind: "return",
      labelEn: `Sales return ${ret.number}`,
      labelAr: `مرتجع مبيعات ${ret.number}`,
      debit: 0,
      credit: thisCredit,
      currency: inv.currency,
      href: salesReturnsHref({ highlight: ret.id }),
    });
  }

  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    if (v.type !== "receipt" || v.partyType !== "customer") continue;
    if (v.partyId !== customerId) continue;
    if (v.salesInvoiceId) {
      const linked = getSalesInvoiceById(v.salesInvoiceId);
      if (!linked || linked.status === "cancelled") continue;
    }
    lines.push({
      id: v.id,
      date: v.documentDate,
      kind: "receipt",
      labelEn: `Receipt ${v.number}`,
      labelAr: `سند قبض ${v.number}`,
      debit: 0,
      credit: v.amount,
      currency: v.currency,
      href: `/receipts-payments?rp=${encodeURIComponent(v.id)}`,
    });
  }

  for (const d of postedSettlementDiscounts({ kind: "allowed", partyId: customerId })) {
    lines.push({
      id: d.id,
      date: d.documentDate,
      kind: "credit",
      labelEn: `Discount allowed ${d.number}`,
      labelAr: `خصم مسموح به ${d.number}`,
      debit: 0,
      credit: d.amount,
      currency: d.currency,
      href: settlementDiscountDetailsHref(d.id),
    });
  }

  // TA3-CHQ-02 — a received cheque credits on receipt; a bounce debits it back.
  for (const c of chequesForParty("received", customerId)) {
    lines.push({
      id: c.id,
      date: c.documentDate,
      kind: "credit",
      labelEn: `Cheque received ${c.chequeNumber} (${c.number})`,
      labelAr: `شيك مستلم ${c.chequeNumber} (${c.number})`,
      debit: 0,
      credit: c.amount,
      currency: c.currency,
      href: chequeDetailsHref(c.id),
    });
    if (c.status === "bounced" && c.closedOn) {
      lines.push({
        id: `${c.id}:bounce`,
        date: c.closedOn,
        kind: "credit",
        labelEn: `Cheque bounced ${c.chequeNumber} (${c.number})`,
        labelAr: `شيك مرتد ${c.chequeNumber} (${c.number})`,
        debit: c.amount,
        credit: 0,
        currency: c.currency,
        href: chequeDetailsHref(c.id),
      });
    }
  }

  return lines.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function customerProfileHref(customerId: string, tab?: string): string {
  return customerDetailsHref(customerId, tab ? { tab } : undefined);
}

export interface ArAgingRow {
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerCode: string;
  customerNameEn: string;
  customerNameAr: string;
  currency: "USD" | "EGP";
  /** Sales invoices have no due-date field — age from invoice date. */
  invoiceDate: string;
  outstandingAmount: number;
  bucket: ApAgingBucket;
}

/**
 * Posted sales invoices with remaining amount after return credits and receipts.
 * Invoice-linked receipts reduce that invoice first; remaining unallocated
 * receipts for the same customer+currency apply FIFO (oldest invoice date).
 * Customer-level AR (`buildCustomerHistorySummary`) remains the party SoT.
 */
export function listArAgingRows(asOfDate = todayIsoDate()): ArAgingRow[] {
  type Working = {
    invoiceId: string;
    invoiceNumber: string;
    customerId: string;
    currency: "USD" | "EGP";
    invoiceDate: string;
    remaining: number;
  };

  const working: Working[] = [];
  const openings = listPartyOpenings({ partyType: "customer", asOf: asOfDate });
  for (const ob of openings) {
    if (ob.direction !== "owed_to_us") continue;
    working.push({
      invoiceId: ob.id,
      invoiceNumber: ob.number,
      customerId: ob.partyId,
      currency: ob.currency,
      invoiceDate: ob.asOfDate,
      remaining: ob.amount,
    });
  }
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    // Cash/bank sales normally net to 0 via their linked settlement receipt; if
    // that receipt is voided the debt is real and must age (AM-16: aging 100 vs
    // balance 150). Settled ones drop out below once linked receipts apply.
    if (inv.invoiceDate > asOfDate) continue;
    const total = salesInvoiceTotal(inv);
    const returned = postedReturnCreditForInvoice(
      inv.id,
      inv.customerId,
      asOfDate,
    );
    const remaining = Math.max(0, total - returned);
    if (remaining <= 0) continue;
    working.push({
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      customerId: inv.customerId,
      currency: inv.currency,
      invoiceDate: inv.invoiceDate,
      remaining,
    });
  }

  const receipts = listReceiptsPayments().filter((v) => {
    if (v.status !== "posted") return false;
    if (v.type !== "receipt" || v.partyType !== "customer") return false;
    if (v.salesInvoiceId) {
      const inv = getSalesInvoiceById(v.salesInvoiceId);
      if (!inv || inv.status === "cancelled") return false;
    }
    return true;
  });

  // 1) Apply invoice-linked receipts dated on/before asOf
  for (const v of receipts) {
    if (!v.salesInvoiceId) continue;
    if (v.documentDate > asOfDate) continue;
    const row = working.find((w) => w.invoiceId === v.salesInvoiceId);
    if (!row) continue;
    if (row.currency !== v.currency) continue;
    row.remaining = Math.max(0, row.remaining - v.amount);
  }

  // 1b) Invoice-linked discounts allowed (TA3-SDS-01) dated on/before asOf
  const discounts = postedSettlementDiscounts({ kind: "allowed", asOf: asOfDate });
  for (const d of discounts) {
    if (!d.salesInvoiceId) continue;
    const row = working.find((w) => w.invoiceId === d.salesInvoiceId && w.currency === d.currency);
    if (row) row.remaining = Math.max(0, row.remaining - d.amount);
  }

  // 2) FIFO unallocated receipts + unlinked discounts per customer + currency (on/before asOf)
  const unallocated = [
    ...receipts
      .filter((v) => !v.salesInvoiceId && v.documentDate <= asOfDate)
      .map((v) => ({ id: v.id, partyId: v.partyId, currency: v.currency, amount: v.amount, documentDate: v.documentDate })),
    ...discounts
      .filter((d) => !d.salesInvoiceId)
      .map((d) => ({ id: d.id, partyId: d.partyId, currency: d.currency, amount: d.amount, documentDate: d.documentDate })),
    // TA3-CHQ-02 — received cheques not bounced as of the date.
    ...chequeCredits({ direction: "received", asOf: asOfDate }).map((c) => ({
      id: c.id,
      partyId: c.partyId,
      currency: c.currency,
      amount: c.amount,
      documentDate: c.documentDate,
    })),
    // Opening credits (we owed the customer) settle their later invoices.
    ...openings
      .filter((ob) => ob.direction === "owed_by_us")
      .map((ob) => ({ id: ob.id, partyId: ob.partyId, currency: ob.currency, amount: ob.amount, documentDate: ob.asOfDate })),
  ]
    .sort(
      (a, b) =>
        a.documentDate.localeCompare(b.documentDate) ||
        a.id.localeCompare(b.id),
    );

  for (const v of unallocated) {
    let left = v.amount;
    const targets = working
      .filter(
        (w) =>
          w.customerId === v.partyId &&
          w.currency === v.currency &&
          w.remaining > 0 &&
          w.invoiceDate <= asOfDate,
      )
      .sort(
        (a, b) =>
          a.invoiceDate.localeCompare(b.invoiceDate) ||
          a.invoiceId.localeCompare(b.invoiceId),
      );
    for (const row of targets) {
      if (left <= 0) break;
      const apply = Math.min(row.remaining, left);
      row.remaining -= apply;
      left -= apply;
    }
  }

  const rows: ArAgingRow[] = [];
  for (const w of working) {
    if (w.remaining <= 0.009) continue;
    const customer = getCustomerById(w.customerId);
    rows.push({
      invoiceId: w.invoiceId,
      invoiceNumber: w.invoiceNumber,
      customerId: w.customerId,
      customerCode: customer?.code ?? "",
      customerNameEn: customer?.nameEn ?? w.customerId,
      customerNameAr: customer?.nameAr ?? w.customerId,
      currency: w.currency,
      invoiceDate: w.invoiceDate,
      outstandingAmount: w.remaining,
      bucket: apAgingBucket(w.invoiceDate, asOfDate),
    });
  }
  return rows.sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate));
}
