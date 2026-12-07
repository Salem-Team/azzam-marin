/**
 * Client-side draft validity mirrors for sales create/edit dialogs.
 * Keep predicates aligned with store parse/validate rules — no throws.
 */

import type { QuotationFormValues } from "@/types/quotation";
import type {
  SalesInvoiceFormValues,
  SalesReturnFormValues,
} from "@/types/sales";

export function isQuotationDraftValid(form: QuotationFormValues): boolean {
  if (!form.customerId.trim()) return false;
  if (!form.quoteDate.trim() || !form.validUntil.trim()) return false;
  const lines = form.lines.filter((l) => l.itemId.trim());
  if (lines.length === 0) return false;
  for (const line of lines) {
    const qty = Number(line.quantity);
    const price = Number(line.unitPrice);
    const discount = Number(line.discount || 0);
    if (!Number.isFinite(qty) || qty <= 0) return false;
    if (!Number.isFinite(price) || price <= 0) return false;
    if (!Number.isFinite(discount) || discount < 0) return false;
  }
  return true;
}

export function isSalesInvoiceDraftValid(form: SalesInvoiceFormValues): boolean {
  if (!form.customerId.trim()) return false;
  if (!form.warehouseId.trim()) return false;
  if (!form.invoiceDate.trim()) return false;
  const lines = form.lines.filter((l) => l.itemId.trim());
  if (lines.length === 0) return false;
  for (const line of lines) {
    const qty = Number(line.quantity);
    const price = Number(line.unitPrice);
    const discount = Number(line.discount || 0);
    if (!Number.isFinite(qty) || qty <= 0) return false;
    if (!Number.isFinite(price) || price <= 0) return false;
    if (!Number.isFinite(discount) || discount < 0) return false;
  }
  return true;
}

export function isSalesReturnDraftValid(form: SalesReturnFormValues): boolean {
  if (!form.invoiceId.trim()) return false;
  if (!form.warehouseId.trim()) return false;
  if (!form.returnDate.trim()) return false;
  const lines = form.lines.filter((l) => l.itemId.trim());
  if (lines.length === 0) return false;
  for (const line of lines) {
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty <= 0) return false;
  }
  return true;
}
