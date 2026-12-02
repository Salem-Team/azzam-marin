/**
 * Accounts payable projections from posted purchase invoices + payments.
 * Frontend-local; not server GL / multi-currency ledger.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import { purchaseInvoiceDetailsHref } from "@/lib/record-routes";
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

export function listApAgingRows(asOfDate = todayIsoDate()): ApAgingRow[] {
  const rows: ApAgingRow[] = [];
  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    if (inv.outstandingAmount <= 0) continue;
    const supplier = getSupplierById(inv.supplierId);
    rows.push({
      invoiceId: inv.id,
      invoiceNumber: inv.number,
      supplierId: inv.supplierId,
      supplierCode: supplier?.code ?? "",
      supplierNameEn: supplier?.nameEn ?? inv.supplierId,
      supplierNameAr: supplier?.nameAr ?? inv.supplierId,
      currency: inv.currency,
      dueDate: inv.dueDate,
      outstandingAmount: inv.outstandingAmount,
      bucket: apAgingBucket(inv.dueDate, asOfDate),
    });
  }
  return rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function buildSupplierDerivedStatement(
  supplierId: string,
  currency?: "USD" | "EGP",
): SupplierStatementDerivedLine[] {
  const lines: SupplierStatementDerivedLine[] = [];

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
      href: `/receipts-payments`,
    });
  }

  return lines.sort((a, b) => a.date.localeCompare(b.date));
}

export function postedPurchaseInvoiceOutstandingByCurrency(
  supplierId: string,
): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const inv of listPurchaseInvoices()) {
    if (inv.supplierId !== supplierId || inv.status !== "posted") continue;
    out[inv.currency] += inv.outstandingAmount;
  }
  return out;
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
