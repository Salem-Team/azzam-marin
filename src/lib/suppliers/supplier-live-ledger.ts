/**
 * Live supplier purchase/payment rows derived from posted documents.
 * Prefer these over demo mock-supplier-ledger when presenting operational history.
 */

import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  purchaseInvoiceDetailsHref,
} from "@/lib/record-routes";

export type LiveSupplierPurchaseStatus = "received" | "pending";
export type LiveSupplierPaymentMethod = "bankTransfer" | "swift" | "cash";

export interface LiveSupplierPurchase {
  id: string;
  date: string;
  amount: number;
  currency: "USD" | "EGP";
  status: LiveSupplierPurchaseStatus;
  href: string;
}

export interface LiveSupplierPayment {
  id: string;
  date: string;
  amount: number;
  currency: "USD" | "EGP";
  method: LiveSupplierPaymentMethod;
  status: "posted" | "pending";
  href: string;
}

export function listLiveSupplierPurchases(
  supplierId: string,
): LiveSupplierPurchase[] {
  return listPurchaseInvoices()
    .filter((inv) => inv.supplierId === supplierId)
    .map((inv) => ({
      id: inv.id,
      date: inv.invoiceDate,
      amount: purchaseInvoiceTotal(inv),
      currency: inv.currency,
      status:
        inv.status === "posted" || inv.status === "void"
          ? ("received" as const)
          : ("pending" as const),
      href: purchaseInvoiceDetailsHref(inv.id),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function listLiveSupplierPayments(
  supplierId: string,
): LiveSupplierPayment[] {
  return listReceiptsPayments()
    .filter(
      (v) =>
        v.partyType === "supplier" &&
        v.partyId === supplierId &&
        v.type === "payment",
    )
    .map((v) => ({
      id: v.id,
      date: v.documentDate,
      amount: v.amount,
      currency: v.currency,
      method: (v.bankAccountId ? "bankTransfer" : "cash") as LiveSupplierPaymentMethod,
      status: v.status === "posted" ? ("posted" as const) : ("pending" as const),
      href: `/receipts-payments?rp=${encodeURIComponent(v.id)}`,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
