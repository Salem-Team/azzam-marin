/**
 * Cross-module purchasing selectors — derived from shared stores only.
 * No duplicated stock/balances; frontend-local.
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { getItemById } from "@/lib/items-store";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { listPurchaseInvoices } from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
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
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  PurchaseOrderCurrency,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
} from "@/types/purchase-order";
import type { PurchaseInvoiceStatus } from "@/types/purchase-invoice";
import type { Locale } from "@/types/i18n";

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

export type ItemPurchaseHistoryReceipt = {
  id: string;
  number: string;
  date: string;
  quantity: number;
};

export type ItemPurchaseHistoryInvoice = {
  id: string;
  number: string;
  date: string;
  status: PurchaseInvoiceStatus;
  quantity: number;
  unitPrice: number;
};

export type ItemPurchaseHistoryRow = {
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  purchaseOrderLineId: string;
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
  /** @deprecated Prefer `receipts` — kept for existing callers. */
  receiptNumbers: string[];
  receipts: ItemPurchaseHistoryReceipt[];
  invoices: ItemPurchaseHistoryInvoice[];
  lastLandedCostUsd: number | null;
  lastLandedCostAt: string | null;
  status: PurchaseOrderStatus;
};

export function listItemPurchaseHistory(
  itemId: string,
): ItemPurchaseHistoryRow[] {
  const id = itemId.trim();
  if (!id) return [];
  const item = getItemById(id);
  const receiptsByPo = new Map<string, ItemPurchaseHistoryReceipt[]>();
  for (const r of listGoodsReceipts()) {
    const line = r.lines.find((l) => l.itemId === id);
    if (!line) continue;
    const prev = receiptsByPo.get(r.purchaseOrderId) ?? [];
    prev.push({
      id: r.id,
      number: r.number,
      date: r.receiptDate,
      quantity: line.quantity,
    });
    receiptsByPo.set(r.purchaseOrderId, prev);
  }

  const invoicesByPo = new Map<string, ItemPurchaseHistoryInvoice[]>();
  for (const inv of listPurchaseInvoices()) {
    if (inv.status === "void") continue;
    const line = inv.lines.find((l) => l.itemId === id);
    if (!line) continue;
    const prev = invoicesByPo.get(inv.purchaseOrderId) ?? [];
    prev.push({
      id: inv.id,
      number: inv.number,
      date: inv.invoiceDate,
      status: inv.status,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
    });
    invoicesByPo.set(inv.purchaseOrderId, prev);
  }

  const rows: ItemPurchaseHistoryRow[] = [];
  for (const po of listPurchaseOrders()) {
    const line = po.lines.find((l) => l.itemId === id);
    if (!line) continue;
    const supplier = getSupplierById(po.supplierId);
    const receipts = receiptsByPo.get(po.id) ?? [];
    rows.push({
      purchaseOrderId: po.id,
      purchaseOrderNumber: po.number,
      purchaseOrderLineId: line.id,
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
      receiptNumbers: receipts.map((r) => r.number),
      receipts,
      invoices: invoicesByPo.get(po.id) ?? [],
      lastLandedCostUsd: item?.lastLandedCostUsd ?? null,
      lastLandedCostAt: item?.lastLandedCostAt ?? null,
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

export type PurchaseReceiptReportRow = {
  key: string;
  receiptId: string;
  receiptNumber: string;
  receiptDate: string;
  purchaseOrderId: string;
  purchaseOrderNumber: string;
  supplierId: string;
  supplierNameEn: string;
  supplierNameAr: string;
  warehouseId: string;
  warehouseCode: string;
  lineCount: number;
  totalQty: number;
  href: string;
  poHref: string;
};

/** Posted goods receipts for inventory reports — never invents draft stock. */
export function buildPurchaseReceiptReport(opts: {
  period?: DateRangeValue | null;
  warehouseId?: string;
  query?: string;
} = {}): PurchaseReceiptReportRow[] {
  const q = opts.query?.trim().toLowerCase() ?? "";
  const rows: PurchaseReceiptReportRow[] = [];
  for (const gr of listGoodsReceipts()) {
    if (opts.period && !isoDateInRange(gr.receiptDate, opts.period)) continue;
    if (opts.warehouseId && gr.warehouseId !== opts.warehouseId) continue;
    const po = getPurchaseOrderById(gr.purchaseOrderId);
    const supplier = po ? getSupplierById(po.supplierId) : undefined;
    const wh = getWarehouseById(gr.warehouseId);
    const totalQty = gr.lines.reduce((s, l) => s + l.quantity, 0);
    // CR-PI-03: show the purchase invoice that carries the order.
    const ref = purchaseDocumentRef(gr.purchaseOrderId, po?.number);
    const hay = `${gr.number} ${ref?.number ?? ""} ${po?.number ?? ""} ${supplier?.nameEn ?? ""} ${supplier?.nameAr ?? ""} ${wh?.code ?? ""}`.toLowerCase();
    if (q && !hay.includes(q)) continue;
    rows.push({
      key: gr.id,
      receiptId: gr.id,
      receiptNumber: gr.number,
      receiptDate: gr.receiptDate,
      purchaseOrderId: gr.purchaseOrderId,
      purchaseOrderNumber: ref?.number ?? po?.number ?? gr.purchaseOrderId,
      supplierId: po?.supplierId ?? "",
      supplierNameEn: supplier?.nameEn ?? "",
      supplierNameAr: supplier?.nameAr ?? "",
      warehouseId: gr.warehouseId,
      warehouseCode: wh?.code ?? gr.warehouseId,
      lineCount: gr.lines.length,
      totalQty,
      href: goodsReceiptsHref({ highlight: gr.id, po: gr.purchaseOrderId }),
      poHref: ref?.href ?? purchaseOrderDetailsHref(gr.purchaseOrderId),
    });
  }
  return rows.sort((a, b) => b.receiptDate.localeCompare(a.receiptDate));
}

export function exportPurchaseReceiptReportCsv(
  rows: readonly PurchaseReceiptReportRow[],
  locale: Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الاستلام",
          "التاريخ",
          "أمر الشراء",
          "المورد",
          "المخزن",
          "البنود",
          "الكمية",
        ]
      : [
          "Receipt",
          "Date",
          "PO",
          "Supplier",
          "Warehouse",
          "Lines",
          "Qty",
        ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    const supplier = locale === "ar" ? r.supplierNameAr : r.supplierNameEn;
    lines.push(
      [
        r.receiptNumber,
        r.receiptDate,
        r.purchaseOrderNumber,
        `"${supplier.replaceAll('"', '""')}"`,
        r.warehouseCode,
        String(r.lineCount),
        String(r.totalQty),
      ].join(","),
    );
  }
  return lines.join("\n");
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
