import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import {
  getImportCostByShipmentId,
  importCostChargeTotal,
} from "@/lib/import-costs-store";
import {
  importShipmentGoodsValue,
  listImportShipments,
} from "@/lib/import-shipments-store";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import {
  listPurchaseInvoices,
  purchaseInvoiceTotal,
} from "@/lib/purchase-invoices-store";
import {
  listPurchaseOrders,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import type { PurchaseOrderOrigin } from "@/types/purchase-order";

export type PurchasingPoOriginFilter =
  | "all"
  | "manual"
  | "direct_invoice"
  | "employeeFacing";

function matchesPoOriginFilter(
  origin: PurchaseOrderOrigin | undefined,
  filter: PurchasingPoOriginFilter = "all",
): boolean {
  const resolved = origin === "direct_invoice" ? "direct_invoice" : "manual";
  if (filter === "all") return true;
  if (filter === "employeeFacing") return resolved === "manual";
  return resolved === filter;
}

export interface PurchasingImportRow {
  shipmentNumber: string;
  supplierId: string;
  poId: string;
  status: string;
  goodsValue: number;
  importCharges: number;
  allocated: boolean;
  grCount: number;
}

export function buildPurchasingImportReport(
  period?: DateRangeValue,
): PurchasingImportRow[] {
  const grByPo = new Map<string, number>();
  for (const gr of listGoodsReceipts()) {
    grByPo.set(
      gr.purchaseOrderId,
      (grByPo.get(gr.purchaseOrderId) ?? 0) + 1,
    );
  }
  return listImportShipments()
    .filter((s) => {
      const date = s.actualArrivalDate || s.expectedArrivalDate;
      if (period && date && !isoDateInRange(date, period)) return false;
      if (period && !date) return false;
      return true;
    })
    .map((s) => {
      const cost = getImportCostByShipmentId(s.id);
      return {
        shipmentNumber: s.number,
        supplierId: s.supplierId,
        poId: s.purchaseOrderId ?? "",
        status: s.status,
        goodsValue: importShipmentGoodsValue(s),
        importCharges: cost ? importCostChargeTotal(cost) : 0,
        allocated: Boolean(cost?.allocatedAt),
        grCount: s.purchaseOrderId ? grByPo.get(s.purchaseOrderId) ?? 0 : 0,
      };
    });
}

export function purchasingImportPoSummary(
  period?: DateRangeValue,
  originFilter: PurchasingPoOriginFilter = "all",
): { count: number; total: number } {
  const rows = listPurchaseOrders().filter((o) => {
    if (!matchesPoOriginFilter(o.origin, originFilter)) return false;
    if (period && !isoDateInRange(o.orderDate, period)) return false;
    return true;
  });
  return {
    count: rows.length,
    total: rows.reduce((s, o) => s + purchaseOrderTotal(o), 0),
  };
}

/** Per-currency PO totals — do not mix currencies into one misleading figure. */
export function purchasingPoTotalsByCurrency(
  period?: DateRangeValue,
  originFilter: PurchasingPoOriginFilter = "all",
): ReadonlyArray<{ currency: "USD" | "EGP"; count: number; total: number }> {
  const map = new Map<"USD" | "EGP", { count: number; total: number }>();
  for (const o of listPurchaseOrders()) {
    if (!matchesPoOriginFilter(o.origin, originFilter)) continue;
    if (period && !isoDateInRange(o.orderDate, period)) continue;
    if (o.status === "cancelled") continue;
    const cur = o.currency === "EGP" ? "EGP" : "USD";
    const prev = map.get(cur) ?? { count: 0, total: 0 };
    map.set(cur, {
      count: prev.count + 1,
      total: prev.total + purchaseOrderTotal(o),
    });
  }
  return (["USD", "EGP"] as const)
    .filter((c) => map.has(c))
    .map((currency) => ({ currency, ...map.get(currency)! }));
}

export function purchasingPoStatusCounts(
  period?: DateRangeValue,
  originFilter: PurchasingPoOriginFilter = "all",
): {
  draft: number;
  submitted: number;
  approved: number;
  partially_received: number;
  received: number;
  cancelled: number;
  openQty: number;
  receivedQty: number;
} {
  const counts = {
    draft: 0,
    submitted: 0,
    approved: 0,
    partially_received: 0,
    received: 0,
    cancelled: 0,
    openQty: 0,
    receivedQty: 0,
  };
  for (const o of listPurchaseOrders()) {
    if (!matchesPoOriginFilter(o.origin, originFilter)) continue;
    if (period && !isoDateInRange(o.orderDate, period)) continue;
    counts[o.status] += 1;
    for (const line of o.lines) {
      counts.receivedQty += line.receivedQty;
      counts.openQty += Math.max(0, line.quantity - line.receivedQty);
    }
  }
  return counts;
}

/** Posted purchase invoices — AP source of truth after CR-PI-02. */
export function purchasingInvoiceSummary(period?: DateRangeValue): {
  draftCount: number;
  postedCount: number;
  voidCount: number;
  postedTotalUsd: number;
  postedTotalEgp: number;
  outstandingUsd: number;
  outstandingEgp: number;
} {
  let draftCount = 0;
  let postedCount = 0;
  let voidCount = 0;
  let postedTotalUsd = 0;
  let postedTotalEgp = 0;
  let outstandingUsd = 0;
  let outstandingEgp = 0;
  for (const inv of listPurchaseInvoices()) {
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    if (inv.status === "draft") draftCount += 1;
    else if (inv.status === "void") voidCount += 1;
    else {
      postedCount += 1;
      const total = purchaseInvoiceTotal(inv);
      if (inv.currency === "EGP") {
        postedTotalEgp += total;
        outstandingEgp += inv.outstandingAmount;
      } else {
        postedTotalUsd += total;
        outstandingUsd += inv.outstandingAmount;
      }
    }
  }
  return {
    draftCount,
    postedCount,
    voidCount,
    postedTotalUsd,
    postedTotalEgp,
    outstandingUsd,
    outstandingEgp,
  };
}