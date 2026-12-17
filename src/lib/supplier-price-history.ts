/**
 * TA2-SPH-* Supplier purchase price history — derived from PO / PI / shipments.
 * Distinct from sell-price / FX history (Annex 01 §31) and from landed cost.
 *
 * Capture rules (TA2-SPH-02-02 — posted purchasing documents only):
 * - Purchase orders: submitted onward (draft and cancelled are not commitments).
 * - Purchase invoices: posted only (draft / void excluded).
 * - Import shipments: in transit onward (draft and cancelled excluded).
 * Rows are recomputed from the source documents and never overwrite each other
 * (TA2-SPH-02-01); durable shared storage is CR-SCALE-01.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { listImportShipments } from "@/lib/import-shipments-store";
import { getItemById, listItems } from "@/lib/items-store";
import { listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import { getSupplierById } from "@/lib/suppliers-store";

export type SupplierPriceSource =
  | "purchase_order"
  | "purchase_invoice"
  | "import_shipment";

export const SUPPLIER_PRICE_SOURCES: readonly SupplierPriceSource[] = [
  "purchase_order",
  "purchase_invoice",
  "import_shipment",
] as const;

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
  /** Status of the source document when the row was derived. */
  sourceDocumentStatus: string;
  /**
   * Purchase order the observation belongs to (PO itself, the PI's matched PO,
   * or the shipment's PO) — used to recognise the same price across documents.
   */
  purchaseOrderId: string | null;
  effectiveDate: string;
  /** ISO instant the source document was recorded (created / posted). */
  recordedAt: string;
  /** Session actor on the source document when the document stores one. */
  recordedByNameEn: string | null;
  recordedByNameAr: string | null;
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

const PO_EXCLUDED = new Set(["draft", "cancelled"]);
const SHIPMENT_EXCLUDED = new Set(["draft", "cancelled"]);

/** Append-only derived history (recomputed from stores). */
export function listSupplierPriceHistory(filters?: {
  itemId?: string;
  supplierId?: string;
  range?: DateRangeValue;
}): SupplierPriceHistoryRow[] {
  const itemId = filters?.itemId?.trim();
  const supplierId = filters?.supplierId?.trim();
  const rows: SupplierPriceHistoryRow[] = [];

  // CR-PI-03: an order with a posted purchase invoice is represented by that
  // invoice's prices below — skip the order to avoid duplicate points.
  const invoicedOrderIds = new Set(
    listPurchaseInvoices()
      .filter((inv) => inv.status === "posted" && inv.purchaseOrderId)
      .map((inv) => inv.purchaseOrderId),
  );
  for (const po of listPurchaseOrders()) {
    if (PO_EXCLUDED.has(po.status)) continue;
    if (invoicedOrderIds.has(po.id)) continue;
    if (supplierId && po.supplierId !== supplierId) continue;
    const effectiveDate = po.orderDate;
    if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
      continue;
    }
    const supplier = getSupplierById(po.supplierId);
    for (const line of po.lines) {
      if (itemId && line.itemId !== itemId) continue;
      if (!(line.unitPrice > 0)) continue;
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
        sourceDocumentStatus: po.status,
        purchaseOrderId: po.id,
        effectiveDate,
        recordedAt: po.createdAt,
        recordedByNameEn: po.createdByNameEn || null,
        recordedByNameAr: po.createdByNameAr || null,
      });
    }
  }

  for (const inv of listPurchaseInvoices()) {
    if (inv.status !== "posted") continue;
    if (supplierId && inv.supplierId !== supplierId) continue;
    const effectiveDate = inv.invoiceDate;
    if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
      continue;
    }
    const supplier = getSupplierById(inv.supplierId);
    inv.lines.forEach((line, index) => {
      if (itemId && line.itemId !== itemId) return;
      if (!(line.unitPrice > 0)) return;
      const item = getItemById(line.itemId);
      rows.push({
        id: rowId(["pi", inv.id, line.id || String(index)]),
        itemId: line.itemId,
        itemCode: line.itemCode || item?.itemCode || line.itemId,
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
        sourceDocumentStatus: inv.status,
        purchaseOrderId: inv.purchaseOrderId || null,
        effectiveDate,
        recordedAt: inv.postedAt || inv.createdAt,
        recordedByNameEn: null,
        recordedByNameAr: null,
      });
    });
  }

  for (const ship of listImportShipments()) {
    if (SHIPMENT_EXCLUDED.has(ship.status)) continue;
    if (supplierId && ship.supplierId !== supplierId) continue;
    const effectiveDate =
      ship.shipDate ||
      ship.expectedArrivalDate ||
      ship.createdAt.slice(0, 10) ||
      todayIsoDate();
    if (filters?.range && !isoDateInRange(effectiveDate, filters.range)) {
      continue;
    }
    const supplier = getSupplierById(ship.supplierId);
    ship.lines.forEach((line, index) => {
      if (itemId && line.itemId !== itemId) return;
      // Original goods unit value — never the allocated landed cost (TA2-SPH-02-06).
      const price = line.unitCost;
      if (!(price > 0)) return;
      const item = getItemById(line.itemId);
      rows.push({
        id: rowId(["sh", ship.id, line.itemId, String(index)]),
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
        sourceDocumentStatus: ship.status,
        purchaseOrderId: ship.purchaseOrderId || null,
        effectiveDate,
        recordedAt: ship.createdAt,
        recordedByNameEn: null,
        recordedByNameAr: null,
      });
    });
  }

  return rows.sort(
    (a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate) ||
      b.recordedAt.localeCompare(a.recordedAt) ||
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
