/**
 * Live supplier purchase/payment rows derived from posted documents.
 * Prefer these over demo mock-supplier-ledger when presenting operational history.
 */

import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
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

/** Posted purchase-invoice totals in USD (EGP converted when FX available). */
export function liveSupplierPostedPurchasesUsd(supplierId: string): number {
  let total = 0;
  for (const inv of listPurchaseInvoices()) {
    if (inv.supplierId !== supplierId || inv.status !== "posted") continue;
    const amount = purchaseInvoiceTotal(inv);
    if (inv.currency === "USD") {
      total += amount;
      continue;
    }
    const usd = convertEgpToUsd(amount, inv.invoiceDate);
    if (usd != null) total += usd;
  }
  return total;
}

/** Posted supplier payment totals in USD (EGP converted when FX available). */
export function liveSupplierPostedPaymentsUsd(supplierId: string): number {
  let total = 0;
  for (const v of listReceiptsPayments()) {
    if (
      v.partyType !== "supplier" ||
      v.partyId !== supplierId ||
      v.type !== "payment" ||
      v.status !== "posted"
    ) {
      continue;
    }
    if (v.currency === "USD") {
      total += v.amount;
      continue;
    }
    const usd = convertEgpToUsd(v.amount, v.documentDate);
    if (usd != null) total += usd;
  }
  return total;
}

export function liveSupplierCatalogTotalsUsd(supplierIds: readonly string[]): {
  totalPurchases: number;
  totalPayments: number;
} {
  let totalPurchases = 0;
  let totalPayments = 0;
  for (const id of supplierIds) {
    totalPurchases += liveSupplierPostedPurchasesUsd(id);
    totalPayments += liveSupplierPostedPaymentsUsd(id);
  }
  return { totalPurchases, totalPayments };
}

/** True when supplier has any live PO / posted PI / posted payment. */
export function supplierHasLiveOperationalHistory(supplierId: string): boolean {
  if (listPurchaseOrders().some((po) => po.supplierId === supplierId)) {
    return true;
  }
  const live = liveSupplierCatalogTotalsUsd([supplierId]);
  return live.totalPurchases > 0.009 || live.totalPayments > 0.009;
}
