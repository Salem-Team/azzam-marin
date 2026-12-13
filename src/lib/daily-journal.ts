/**
 * Daily journal — اليومية (Annex 03 Module 10 · TA3-DJR-01/02).
 *
 * One chronological list of every posted document in a day or range: sales,
 * purchases, returns, receipts / payments, expenses, deposits / withdrawals,
 * settlement discounts, transfers, cheques and standalone stock operations.
 * The user and exact time come from the client activity log (post, else
 * create), falling back to the record's own posted / created stamp. Amounts
 * stay in their own currency — no blending. Browser-local; not a GL journal.
 */

import { listCheques } from "@/lib/cheques-store";
import { listClientActivity, type ClientActivityEvent } from "@/lib/client-activity-store";
import { getCustomerById } from "@/lib/customers-store";
import { listExpenses } from "@/lib/expenses-store";
import { listStockMovements, type StockMovement } from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { listPurchaseInvoices, purchaseInvoiceTotal } from "@/lib/purchase-invoices-store";
import { listPurchaseReturns, purchaseReturnTotal } from "@/lib/purchase-returns-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  chequeDetailsHref,
  expenseDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseReturnDetailsHref,
  receiptPaymentDetailsHref,
  salesInvoiceDetailsHref,
  salesReturnDetailsHref,
  settlementDiscountDetailsHref,
  stockMovementDetailsHref,
  treasuryTransferDetailsHref,
  stockPermitDetailsHref,
  treasuryVoucherDetailsHref,
} from "@/lib/record-routes";
import { getSalesInvoiceById, listSalesInvoices, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import { listSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { listTreasuryTransfers, treasuryAccountInfo } from "@/lib/treasury-transfers-store";
import { listStockPermits, stockPermitTotalQty } from "@/lib/stock-permits-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import { listTreasuryVouchers } from "@/lib/treasury-vouchers-store";

export type JournalDocType =
  | "sales_invoice"
  | "sales_return"
  | "purchase_invoice"
  | "purchase_return"
  | "receipt"
  | "payment"
  | "expense"
  | "deposit"
  | "withdrawal"
  | "discount_allowed"
  | "discount_earned"
  | "transfer"
  | "cheque_received"
  | "cheque_issued"
  | "permit_issue"
  | "permit_receive"
  | "stock";

export const JOURNAL_DOC_TYPES: readonly JournalDocType[] = [
  "sales_invoice",
  "sales_return",
  "purchase_invoice",
  "purchase_return",
  "receipt",
  "payment",
  "expense",
  "deposit",
  "withdrawal",
  "discount_allowed",
  "discount_earned",
  "transfer",
  "cheque_received",
  "cheque_issued",
  "permit_issue",
  "permit_receive",
  "stock",
];

export interface JournalRow {
  key: string;
  type: JournalDocType;
  id: string;
  number: string;
  /** Business date (YYYY-MM-DD). */
  date: string;
  /** Exact ISO time it was posted / recorded. */
  at: string;
  amount: number | null;
  currency: "USD" | "EGP" | null;
  /** Units for stock operations. */
  qty: number | null;
  partyEn: string;
  partyAr: string;
  userEn: string;
  userAr: string;
  href: string;
}

export interface JournalTypeTotal {
  type: JournalDocType;
  count: number;
  usd: number;
  egp: number;
  qty: number;
}

export interface DailyJournal {
  rows: JournalRow[];
  totals: JournalTypeTotal[];
  count: number;
}

/** Stock movements already shown through their own document. */
const DOC_BACKED_STOCK = new Set([
  "sales-invoice",
  "sales-invoice-cancel",
  "sales-return",
  "purchase-return",
  "purchase-return-void",
  "stock-permit",
  "stock-permit-void",
]);
const POST_ACTIONS = /post|approve|confirm|collect|clear|deposit|receive|issue/i;

function actorIndex(events: readonly ClientActivityEvent[]): Map<string, { post?: ClientActivityEvent; create?: ClientActivityEvent }> {
  const idx = new Map<string, { post?: ClientActivityEvent; create?: ClientActivityEvent }>();
  for (const e of events) {
    const slot = idx.get(e.entityId) ?? {};
    if (POST_ACTIONS.test(e.action)) {
      if (!slot.post || e.createdAt < slot.post.createdAt) slot.post = e;
    } else if (e.action === "create") {
      if (!slot.create || e.createdAt < slot.create.createdAt) slot.create = e;
    }
    idx.set(e.entityId, slot);
  }
  return idx;
}

function party(kind: "customer" | "supplier", id: string): { en: string; ar: string } {
  const r = kind === "customer" ? getCustomerById(id) : getSupplierById(id);
  if (!r) return { en: id, ar: id };
  return { en: r.nameEn || r.nameAr, ar: r.nameAr || r.nameEn };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** TA3-DJR-01 — every posted document dated in [from, to] (inclusive ISO dates), newest first. */
export function buildDailyJournal(from: string, to: string, types?: ReadonlySet<JournalDocType>): DailyJournal {
  const idx = actorIndex(listClientActivity());
  const rows: JournalRow[] = [];
  const inRange = (d: string) => d >= from && d <= to;
  const push = (r: Omit<JournalRow, "key" | "userEn" | "userAr" | "at">, stamp: string | null | undefined, created: string) => {
    if (!inRange(r.date)) return;
    if (types && types.size > 0 && !types.has(r.type)) return;
    const ev = idx.get(r.id);
    const e = ev?.post ?? ev?.create;
    rows.push({
      ...r,
      key: `${r.type}:${r.id}`,
      at: stamp || e?.createdAt || created,
      userEn: e ? e.actorNameEn || e.actorNameAr : "",
      userAr: e ? e.actorNameAr || e.actorNameEn : "",
    });
  };

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    const p = party("customer", inv.customerId);
    push({ type: "sales_invoice", id: inv.id, number: inv.number, date: inv.invoiceDate, amount: round2(salesInvoiceTotal(inv)), currency: inv.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: salesInvoiceDetailsHref(inv.id) }, inv.stockPostedAt, inv.updatedAt);
  }
  for (const r of listSalesReturns()) {
    if (r.status !== "posted") continue;
    const inv = getSalesInvoiceById(r.invoiceId);
    const p = inv ? party("customer", inv.customerId) : { en: "", ar: "" };
    push({ type: "sales_return", id: r.id, number: r.number, date: r.returnDate, amount: r.financialCreditAmount ?? null, currency: r.financialCurrency ?? inv?.currency ?? null, qty: null, partyEn: p.en, partyAr: p.ar, href: salesReturnDetailsHref(r.id) }, r.stockPostedAt, r.updatedAt);
  }
  for (const pi of listPurchaseInvoices()) {
    if (pi.status !== "posted") continue;
    const p = party("supplier", pi.supplierId);
    push({ type: "purchase_invoice", id: pi.id, number: pi.number, date: pi.invoiceDate, amount: round2(purchaseInvoiceTotal(pi)), currency: pi.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: purchaseInvoiceDetailsHref(pi.id) }, pi.postedAt, pi.updatedAt);
  }
  for (const r of listPurchaseReturns()) {
    if (r.status !== "posted") continue;
    const p = party("supplier", r.supplierId);
    push({ type: "purchase_return", id: r.id, number: r.number, date: r.returnDate, amount: round2(purchaseReturnTotal(r)), currency: r.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: purchaseReturnDetailsHref(r.id) }, r.postedAt, r.updatedAt);
  }
  for (const v of listReceiptsPayments()) {
    if (v.status !== "posted") continue;
    const p = party(v.partyType, v.partyId);
    push({ type: v.type === "receipt" ? "receipt" : "payment", id: v.id, number: v.number, date: v.documentDate, amount: v.amount, currency: v.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: receiptPaymentDetailsHref(v.id) }, v.postedAt, v.updatedAt);
  }
  for (const x of listExpenses()) {
    if (x.status !== "posted") continue;
    push({ type: "expense", id: x.id, number: x.number, date: x.documentDate, amount: x.amount, currency: x.currency, qty: null, partyEn: x.payee, partyAr: x.payee, href: expenseDetailsHref(x.id) }, x.postedAt, x.updatedAt);
  }
  for (const v of listTreasuryVouchers()) {
    if (v.status !== "posted") continue;
    push({ type: v.direction === "deposit" ? "deposit" : "withdrawal", id: v.id, number: v.number, date: v.documentDate, amount: v.amount, currency: v.currency, qty: null, partyEn: v.counterparty, partyAr: v.counterparty, href: treasuryVoucherDetailsHref(v.id) }, v.postedAt, v.updatedAt);
  }
  for (const d of listSettlementDiscounts()) {
    if (d.status !== "posted") continue;
    const p = party(d.kind === "allowed" ? "customer" : "supplier", d.partyId);
    push({ type: d.kind === "allowed" ? "discount_allowed" : "discount_earned", id: d.id, number: d.number, date: d.documentDate, amount: d.amount, currency: d.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: settlementDiscountDetailsHref(d.id) }, d.postedAt, d.updatedAt);
  }
  for (const t of listTreasuryTransfers()) {
    if (t.status !== "posted") continue;
    const route = `${treasuryAccountInfo(t.fromKind, t.fromId)?.code ?? t.fromId} → ${treasuryAccountInfo(t.toKind, t.toId)?.code ?? t.toId}`;
    push({ type: "transfer", id: t.id, number: t.number, date: t.documentDate, amount: t.amountOut, currency: t.fromCurrency, qty: null, partyEn: route, partyAr: route, href: treasuryTransferDetailsHref(t.id) }, t.postedAt, t.updatedAt);
  }
  for (const c of listCheques()) {
    if (c.status === "cancelled") continue;
    const p = party(c.direction === "received" ? "customer" : "supplier", c.partyId);
    push({ type: c.direction === "received" ? "cheque_received" : "cheque_issued", id: c.id, number: c.number, date: c.documentDate, amount: c.amount, currency: c.currency, qty: null, partyEn: p.en, partyAr: p.ar, href: chequeDetailsHref(c.id) }, null, c.createdAt);
  }
  for (const sp of listStockPermits()) {
    if (sp.status !== "posted") continue;
    const wh = getWarehouseById(sp.warehouseId);
    const where = wh?.code ?? sp.warehouseId;
    push(
      {
        type: sp.type === "issue" ? "permit_issue" : "permit_receive",
        id: sp.id,
        number: sp.number,
        date: sp.documentDate,
        amount: null,
        currency: null,
        qty: stockPermitTotalQty(sp),
        partyEn: sp.party ? `${sp.party} · ${where}` : where,
        partyAr: sp.party ? `${sp.party} · ${where}` : where,
        href: stockPermitDetailsHref(sp.id),
      },
      sp.postedAt,
      sp.createdAt,
    );
  }
  for (const m of listStockMovements() as readonly StockMovement[]) {
    if (m.type === "transfer_in") continue; // the out leg represents the transfer
    if (m.referenceType && DOC_BACKED_STOCK.has(m.referenceType)) continue;
    const item = getItemById(m.itemId);
    push({ type: "stock", id: m.id, number: item?.itemCode ?? m.itemId, date: m.createdAt.slice(0, 10), amount: null, currency: null, qty: Math.abs(m.qty), partyEn: m.reason || m.type, partyAr: m.reason || m.type, href: stockMovementDetailsHref(m.id) }, m.createdAt, m.createdAt);
  }

  rows.sort((a, b) => (a.date === b.date ? b.at.localeCompare(a.at) : b.date.localeCompare(a.date)));

  const byType = new Map<JournalDocType, JournalTypeTotal>();
  for (const r of rows) {
    const t = byType.get(r.type) ?? { type: r.type, count: 0, usd: 0, egp: 0, qty: 0 };
    t.count += 1;
    if (r.amount != null && r.currency === "USD") t.usd = round2(t.usd + r.amount);
    if (r.amount != null && r.currency === "EGP") t.egp = round2(t.egp + r.amount);
    if (r.qty != null) t.qty += r.qty;
    byType.set(r.type, t);
  }
  const totals = JOURNAL_DOC_TYPES.filter((t) => byType.has(t)).map((t) => byType.get(t)!);
  return { rows, totals, count: rows.length };
}
