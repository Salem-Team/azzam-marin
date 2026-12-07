/**
 * TA2-SPH-* Supplier purchase price history — derived from PO / PI / shipments.
 * Distinct from sell-price / FX history (Annex 01 §31).
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { listImportShipments } from "@/lib/import-shipments-store";
import { getItemById, listItems } from "@/lib/items-store";
import {
  listPurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import { getSupplierById } from "@/lib/suppliers-store";

export type SupplierPriceSource =
  | "purchase_order"
  | "purchase_invoice"
  | "import_shipment";

export interface SupplierPriceHistoryRow {
  id: string;
  itemId: string;
  itemCode: string;
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  unitPrice: number;
  currency: "USD" | "EGP";
  quantity: number;
  source: SupplierPriceSource;
  sourceDocumentId: string;
  sourceDocumentNumber: string;
  effectiveDate: string;
  /** Informational — derived row, not a separate audit store */
  recordedAt: string;
}

export interface SupplierPriceStats {
  count: number;
  last: SupplierPriceHistoryRow | null;
  min: number | null;
  max: number | null;
  avg: number | null;
  currency: "USD" | "EGP" | "mixed";
}

function rowId(parts: string[]): string {
  return parts.join(":");
}

/** Append-only derived history (recomputed from stores). */
export function listSupplierPriceHistory(filters?: {
  itemId?: string;
  supplierId?: string;
  range?: DateRangeValue;
}): SupplierPriceHistoryRow[] {
  const itemId = filters?.itemId?.trim();
  const supplierId = filters?.supplierId?.trim();
  const rows: SupplierPriceHistoryRow[] = [];
  const recordedAt = new Date().toISOString();

  for (const po of listPurchaseOrders()) {
    if (po.status === "cancelled") continue;
    if (supplierId && po.supplierId !== supplierId) continue;
    const supplier = getSupplierById(po.supplierId);
    for (const line of po.lines) {
      if (itemId && line.itemId !== itemId) continue;
      if (line.unitPrice <= 0) continue;
      const effectiveDate = po.orderDate;
      if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
        continue;
      }
      const item = getItemById(line.itemId);
      rows.push({
        id: rowId(["po", po.id, line.id]),
        itemId: line.itemId,
        itemCode: line.itemCode || item?.itemCode || line.itemId,
        supplierId: po.supplierId,
        supplierCode: supplier?.code ?? "",
        supplierNameEn: supplier?.nameEn ?? po.supplierId,
        supplierNameAr: supplier?.nameAr ?? po.supplierId,
        unitPrice: line.unitPrice,
        currency: po.currency,
        quantity: line.quantity,
        source: "purchase_order",
        sourceDocumentId: po.id,
        sourceDocumentNumber: po.number,
        effectiveDate,
        recordedAt,
      });
    }
  }

  for (const inv of listPurchaseInvoices()) {
    if (inv.status === "void" || inv.status === "draft") continue;
    if (supplierId && inv.supplierId !== supplierId) continue;
    const supplier = getSupplierById(inv.supplierId);
    for (const line of inv.lines) {
      if (itemId && line.itemId !== itemId) continue;
      if (line.unitPrice <= 0) continue;
      const effectiveDate = inv.invoiceDate;
      if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
        continue;
      }
      const item = getItemById(line.itemId);
      rows.push({
        id: rowId(["pi", inv.id, line.itemId, String(line.unitPrice)]),
        itemId: line.itemId,
        itemCode: item?.itemCode ?? line.itemId,
        supplierId: inv.supplierId,
        supplierCode: supplier?.code ?? "",
        supplierNameEn: supplier?.nameEn ?? inv.supplierId,
        supplierNameAr: supplier?.nameAr ?? inv.supplierId,
        unitPrice: line.unitPrice,
        currency: inv.currency,
        quantity: line.quantity,
        source: "purchase_invoice",
        sourceDocumentId: inv.id,
        sourceDocumentNumber: inv.number,
        effectiveDate,
        recordedAt,
      });
    }
  }

  for (const ship of listImportShipments()) {
    if (ship.status === "cancelled") continue;
    if (supplierId && ship.supplierId !== supplierId) continue;
    const supplier = getSupplierById(ship.supplierId);
    const effectiveDate =
      ship.shipDate ||
      ship.expectedArrivalDate ||
      ship.createdAt.slice(0, 10) ||
      todayIsoDate();
    if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
      continue;
    }
    for (const line of ship.lines) {
      if (itemId && line.itemId !== itemId) continue;
      const price = line.unitCost;
      if (price <= 0) continue;
      const item = getItemById(line.itemId);
      rows.push({
        id: rowId(["sh", ship.id, line.itemId, String(price)]),
        itemId: line.itemId,
        itemCode: item?.itemCode ?? line.itemId,
        supplierId: ship.supplierId,
        supplierCode: supplier?.code ?? "",
        supplierNameEn: supplier?.nameEn ?? ship.supplierId,
        supplierNameAr: supplier?.nameAr ?? ship.supplierId,
        unitPrice: price,
        currency: "USD",
        quantity: line.quantity,
        source: "import_shipment",
        sourceDocumentId: ship.id,
        sourceDocumentNumber: ship.number,
        effectiveDate,
        recordedAt,
      });
    }
  }

  return rows.sort(
    (a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate) ||
      b.sourceDocumentNumber.localeCompare(a.sourceDocumentNumber),
  );
}

export function summarizeSupplierPriceHistory(
  rows: readonly SupplierPriceHistoryRow[],
): SupplierPriceStats {
  if (rows.length === 0) {
    return {
      count: 0,
      last: null,
      min: null,
      max: null,
      avg: null,
      currency: "USD",
    };
  }
  const currencies = new Set(rows.map((r) => r.currency));
  const currency: SupplierPriceStats["currency"] =
    currencies.size > 1 ? "mixed" : rows[0]!.currency;
  const prices = rows.map((r) => r.unitPrice);
  const sum = prices.reduce((a, b) => a + b, 0);
  return {
    count: rows.length,
    last: rows[0] ?? null,
    min: Math.min(...prices),
    max: Math.max(...prices),
    avg: sum / prices.length,
    currency,
  };
}

export function listSupplierPriceHistoryItemOptions(): Array<{
  id: string;
  code: string;
  labelEn: string;
  labelAr: string;
}> {
  return listItems().map((i) => ({
    id: i.id,
    code: i.itemCode,
    labelEn: `${i.itemCode} · ${i.nameEn}`,
    labelAr: `${i.itemCode} · ${i.nameAr}`,
  }));
}