/**
 * Sales ↔ inventory integration.
 *
 * Operational stores: sales-invoices-store, sales-returns-store.
 * Stock mutations use inventory-stock-store with referenceType
 * "sales-invoice" / "sales-return" and idempotent operationIds.
 *
 * Frontend-local only — not a server transaction guarantee.
 */

import {
  cancelSalesInvoice,
  postSalesInvoice,
} from "@/lib/sales-invoices-store";
import {
  postSalesReturn,
  rejectSalesReturn,
} from "@/lib/sales-returns-store";

export type SalesInventoryIntegrationStatus = {
  available: true;
  mode: "frontend-local";
  reasonEn: string;
  reasonAr: string;
};

export function getSalesInventoryIntegrationStatus(): SalesInventoryIntegrationStatus {
  return {
    available: true,
    mode: "frontend-local",
    reasonEn:
      "Sales invoices and returns post/restock through the browser inventory ledger with idempotent operationIds. Not a multi-user database transaction.",
    reasonAr:
      "فواتير البيع والمرتجعات ترحّل/تعيد التخزين عبر دفتر المخزون المحلي في المتصفح بمفاتيح عملية غير مكررة. ليست معاملة قاعدة بيانات متعددة المستخدمين.",
  };
}

export function isSalesInventoryIntegrationAvailable(): boolean {
  return true;
}

/** Post invoice → issue stock (idempotent). */
export function postSalesIssueFromInvoice(invoiceId: string) {
  return postSalesInvoice(invoiceId);
}

/** Cancel posted invoice → reverse stock. */
export function reverseSalesIssueFromInvoice(invoiceId: string) {
  return cancelSalesInvoice(invoiceId);
}

/** Post accepted return → restock sellable lines. */
export function postSalesReturnRestock(returnId: string) {
  return postSalesReturn(returnId);
}

/** Reject draft return — no stock effect. */
export function rejectSalesReturnWithoutStock(returnId: string) {
  return rejectSalesReturn(returnId);
}
