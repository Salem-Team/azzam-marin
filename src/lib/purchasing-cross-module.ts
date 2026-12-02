/**
 * Cross-module purchasing selectors — derived from shared stores only.
 * No duplicated stock/balances; frontend-local.
 */

import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import {
  listPurchaseOrders,
  outstandingQty,
  purchaseOrderLineTotal,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import {
  goodsReceiptsHref,
  importShipmentsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  supplierDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import type {
  PurchaseOrderCurrency,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from "@/types/purchase-order";

/** Ordered / received qty & value snapshot for a PO (commitment values, not stock). */
export function purchaseOrderReceivingProgress(order: PurchaseOrderRecord): {
  orderedQty: number;
  receivedQty: number;
  pct: number;
  receivedValue: number;
  remainingValue: number;
} {
  let orderedQty = 0;
  let receivedQty = 0;
  let receivedValue = 0;
  let remainingValue = 0;
  for (const line of order.lines) {
    orderedQty += line.quantity;
    receivedQty += line.receivedQty;
    receivedValue += line.receivedQty * line.unitPrice;
    remainingValue += outstandingQty(line) * line.unitPrice;
  }
  const pct =
    orderedQty > 0
      ? Math.min(100, Math.round((receivedQty / orderedQty) * 100))
      : 0;
  return { orderedQty, receivedQty, pct, receivedValue, remainingValue };
}

export type ItemPurchaseHistoryRow = {
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  supplierId: string;
  supplierNameEn: string;
  supplierNameAr: string;
  orderDate: string;
  currency: PurchaseOrderCurrency;
  unitPrice: number;
  orderedQty: number;
  receivedQty: number;
  remainingQty: number;
  lineTotal: number;
  receiptNumbers: string[];
  status: PurchaseOrderStatus;
};

export function listItemPurchaseHistory(
  itemId: string,
): ItemPurchaseHistoryRow[] {
  const id = itemId.trim();
  if (!id) return [];
  const receipts = listGoodsReceipts().filter((r) =>
    r.lines.some((l) => l.itemId === id),
  );
  const receiptNumbersByPo = new Map<string, string[]>();
  for (const r of receipts) {
    const prev = receiptNumbersByPo.get(r.purchaseOrderId) ?? [];
    prev.push(r.number);
    receiptNumbersByPo.set(r.purchaseOrderId, prev);
  }

  const rows: ItemPurchaseHistoryRow[] = [];
  for (const po of listPurchaseOrders()) {
    const line = po.lines.find((l) => l.itemId === id);
    if (!line) continue;
    const supplier = getSupplierById(po.supplierId);
    rows.push({
      purchaseOrderId: po.id,
      purchaseOrderNumber: po.number,
      supplierId: po.supplierId,
      supplierNameEn: supplier?.nameEn ?? po.supplierId,
      supplierNameAr: supplier?.nameAr ?? po.supplierId,
      orderDate: po.orderDate,
      currency: po.currency,
      unitPrice: line.unitPrice,
      orderedQty: line.quantity,
      receivedQty: line.receivedQty,
      remainingQty: outstandingQty(line),
      lineTotal: purchaseOrderLineTotal(line),
      receiptNumbers: receiptNumbersByPo.get(po.id) ?? [],
      status: po.status,
    });
  }
  return rows.sort((a, b) => b.orderDate.localeCompare(a.orderDate));
}

export type SupplierPurchasingSnapshot = {
  totalOrders: number;
  draft: number;
  pending: number;
  confirmed: number;
  partiallyReceived: number;
  fullyReceived: number;
  cancelled: number;
  orderedValueByCurrency: Record<PurchaseOrderCurrency, number>;
  receivedValueByCurrency: Record<PurchaseOrderCurrency, number>;
  outstandingLineQty: number;
  receiptCount: number;
  linkedShipmentCount: number;
};

export function getSupplierPurchasingSnapshot(
  supplierId: string,
): SupplierPurchasingSnapshot {
  const orders = listPurchaseOrders().filter(
    (o) => o.supplierId === supplierId,
  );
  const byStatus = (status: PurchaseOrderStatus) =>
    orders.filter((o) => o.status === status).length;
  const orderedValueByCurrency: Record<PurchaseOrderCurrency, number> = {
    USD: 0,
    EGP: 0,
  };
  const receivedValueByCurrency: Record<PurchaseOrderCurrency, number> = {
    USD: 0,
    EGP: 0,
  };
  let outstandingLineQty = 0;
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    orderedValueByCurrency[o.currency] += purchaseOrderTotal(o);
    for (const line of o.lines) {
      receivedValueByCurrency[o.currency] += line.receivedQty * line.unitPrice;
      outstandingLineQty += outstandingQty(line);
    }
  }
  const poIds = new Set(orders.map((o) => o.id));
  const receiptCount = listGoodsReceipts().filter((r) =>
    poIds.has(r.purchaseOrderId),
  ).length;
  const linkedShipmentCount = listImportShipments().filter(
    (s) => s.purchaseOrderId && poIds.has(s.purchaseOrderId),
  ).length;

  return {
    totalOrders: orders.length,
    draft: byStatus("draft"),
    pending: byStatus("submitted"),
    confirmed: byStatus("approved"),
    partiallyReceived: byStatus("partially_received"),
    fullyReceived: byStatus("received"),
    cancelled: byStatus("cancelled"),
    orderedValueByCurrency,
    receivedValueByCurrency,
    outstandingLineQty,
    receiptCount,
    linkedShipmentCount,
  };
}

/** Resolve deep link for client-activity / notification entity types. */
export function activityEntityHref(
  entityType: string,
  entityId: string,
): string | null {
  const id = entityId.trim();
  if (!id) return null;
  switch (entityType) {
    case "purchase_order":
    case "purchase-order":
      return purchaseOrderDetailsHref(id);
    case "goods-receipt":
    case "goods_receipt":
      return goodsReceiptsHref({ po: undefined, highlight: id });
    case "import-shipment":
    case "import_shipment":
      return importShipmentsHref({ shipment: id });
    case "supplier":
      return supplierDetailsHref(id);
    case "warehouse":
      return warehouseDetailsHref(id);
    case "purchase-invoice":
    case "purchase_invoice":
      return purchaseInvoiceDetailsHref(id);
    case "import-cost":
    case "import_cost":
      return "/import-costs";
    case "engine-compatibility":
    case "engine_compatibility":
      return "/marine-engines";
    default:
      return null;
  }
}
