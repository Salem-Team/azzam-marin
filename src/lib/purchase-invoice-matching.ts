/**
 * Three-way match helpers: PO qty vs GR qty vs posted purchase-invoice qty.
 * Frontend-local; not server AP matching.
 */

import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import type {
  PurchaseInvoiceMatchState,
  PurchaseInvoiceRecord,
} from "@/types/purchase-invoice";

export interface PurchaseMatchLine {
  itemId: string;
  itemCode: string;
  orderedQty: number;
  receivedQty: number;
  invoicedQty: number;
  remainingInvoiceableQty: number;
  poUnitPrice: number;
  lastInvoiceUnitPrice: number | null;
  priceVariance: number | null;
  matchState: PurchaseInvoiceMatchState;
}

export function receivedQtyByItemForPo(purchaseOrderId: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const gr of listGoodsReceipts()) {
    if (gr.purchaseOrderId !== purchaseOrderId) continue;
    for (const line of gr.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
    }
  }
  return map;
}

export function invoicedQtyByItemForPo(
  purchaseOrderId: string,
  excludeInvoiceId?: string,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const inv of listPurchaseInvoices()) {
    if (inv.purchaseOrderId !== purchaseOrderId) continue;
    if (inv.status === "void") continue;
    if (excludeInvoiceId && inv.id === excludeInvoiceId) continue;
    /** Draft + posted both reserve quantity to prevent double-booking drafts. */
    for (const line of inv.lines) {
      map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
    }
  }
  return map;
}

export function buildPurchaseMatchLines(
  purchaseOrderId: string,
  excludeInvoiceId?: string,
): PurchaseMatchLine[] {
  const po = getPurchaseOrderById(purchaseOrderId);
  if (!po) return [];
  const received = receivedQtyByItemForPo(purchaseOrderId);
  const invoiced = invoicedQtyByItemForPo(purchaseOrderId, excludeInvoiceId);

  const invoicesNewestFirst = listPurchaseInvoices()
    .filter(
      (inv) =>
        inv.purchaseOrderId === purchaseOrderId &&
        inv.status !== "void" &&
        inv.id !== excludeInvoiceId,
    )
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return po.lines.map((line) => {
    const receivedQty = received.get(line.itemId) ?? 0;
    const invoicedQty = invoiced.get(line.itemId) ?? 0;
    const remaining = Math.max(0, receivedQty - invoicedQty);
    let matchState: PurchaseInvoiceMatchState = "pending_review";
    if (receivedQty <= 0 && invoicedQty <= 0) {
      matchState = "pending_review";
    } else if (invoicedQty === 0 && receivedQty > 0) {
      matchState = "partial";
    } else if (invoicedQty > receivedQty) {
      matchState = "quantity_mismatch";
    } else if (invoicedQty === receivedQty && receivedQty === line.quantity) {
      matchState = "matched";
    } else if (invoicedQty > 0 && invoicedQty < receivedQty) {
      matchState = "partial";
    } else if (receivedQty < line.quantity) {
      matchState = "partial";
    } else {
      matchState = "matched";
    }

    let lastInvoiceUnitPrice: number | null = null;
    let priceVariance: number | null = null;
    for (const inv of invoicesNewestFirst) {
      const invLine = inv.lines.find((l) => l.itemId === line.itemId);
      if (!invLine) continue;
      lastInvoiceUnitPrice = invLine.unitPrice;
      priceVariance = invLine.unitPrice - line.unitPrice;
      if (
        Math.abs(priceVariance) > 0.009 &&
        matchState !== "quantity_mismatch"
      ) {
        matchState = "price_mismatch";
      }
      break;
    }

    return {
      itemId: line.itemId,
      itemCode: line.itemCode,
      orderedQty: line.quantity,
      receivedQty,
      invoicedQty,
      remainingInvoiceableQty: remaining,
      poUnitPrice: line.unitPrice,
      lastInvoiceUnitPrice,
      priceVariance,
      matchState,
    };
  });
}

export function evaluateInvoiceMatch(
  invoice: PurchaseInvoiceRecord,
): PurchaseInvoiceMatchState {
  const lines = buildPurchaseMatchLines(invoice.purchaseOrderId, invoice.id);
  const byItem = new Map(lines.map((l) => [l.itemId, l] as const));
  let anyQtyMismatch = false;
  let anyPriceMismatch = false;
  let anyPartial = false;
  let allMatched = true;

  for (const line of invoice.lines) {
    const match = byItem.get(line.itemId);
    if (!match) {
      anyQtyMismatch = true;
      allMatched = false;
      continue;
    }
    if (line.quantity > match.remainingInvoiceableQty + 1e-9) {
      anyQtyMismatch = true;
      allMatched = false;
    }
    if (Math.abs(line.unitPrice - match.poUnitPrice) > 0.009) {
      anyPriceMismatch = true;
      allMatched = false;
    }
    if (line.quantity < match.remainingInvoiceableQty) {
      anyPartial = true;
    }
  }

  if (anyQtyMismatch) return "quantity_mismatch";
  if (anyPriceMismatch) return "price_mismatch";
  if (anyPartial) return "partial";
  if (allMatched && invoice.lines.length > 0) return "matched";
  return "pending_review";
}

export function postedInvoiceAmountForSupplier(
  supplierId: string,
  currency: "USD" | "EGP",
): number {
  return listPurchaseInvoices()
    .filter(
      (i) =>
        i.supplierId === supplierId &&
        i.status === "posted" &&
        i.currency === currency,
    )
    .reduce((s, i) => s + purchaseInvoiceTotal(i), 0);
}
