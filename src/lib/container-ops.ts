/**
 * Import shipment / container operations (Annex 02 Module 06 · TA2-CSM-*).
 * Status workflow, operational reports, and honest container profitability.
 */

import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  importShipmentGoodsValue,
  listImportShipments,
} from "@/lib/import-shipments-store";
import { getSupplierById } from "@/lib/suppliers-store";
import {
  allowedImportShipmentTransitions,
  canTransitionImportShipmentStatus,
} from "@/lib/import-shipment-status-workflow";
import type {
  ImportShipmentRecord,
  ImportShipmentStatus,
  ImportShipmentStatusHistoryEntry,
} from "@/types/import-shipment";

export {
  allowedImportShipmentTransitions,
  canTransitionImportShipmentStatus,
};

export function resolveImportShipmentStatusHistory(
  shipment: ImportShipmentRecord,
): ImportShipmentStatusHistoryEntry[] {
  if (shipment.statusHistory?.length) {
    return [...shipment.statusHistory].sort((a, b) => a.at.localeCompare(b.at));
  }
  const at = shipment.updatedAt || shipment.createdAt;
  return [{ status: shipment.status, at }];
}

export interface ContainersByStatusRow {
  status: ImportShipmentStatus;
  count: number;
  goodsValueUsd: number;
}

export function reportContainersByStatus(): ContainersByStatusRow[] {
  const map = new Map<ImportShipmentStatus, ContainersByStatusRow>();
  for (const s of listImportShipments()) {
    if (s.status === "cancelled") continue;
    const prev = map.get(s.status);
    const goods = importShipmentGoodsValue(s);
    if (prev) {
      prev.count += 1;
      prev.goodsValueUsd += goods;
    } else {
      map.set(s.status, { status: s.status, count: 1, goodsValueUsd: goods });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export interface ExpectedArrivalRow {
  shipmentId: string;
  shipmentNumber: string;
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  containerNumber: string;
  expectedArrivalDate: string;
  status: ImportShipmentStatus;
  goodsValueUsd: number;
}

export function reportExpectedArrivals(
  period?: DateRangeValue,
): ExpectedArrivalRow[] {
  const today = todayIsoDate();
  return listImportShipments()
    .filter((s) => s.status === "in_transit" || s.status === "draft")
    .filter((s) => s.expectedArrivalDate)
    .filter((s) => {
      if (!period) return s.expectedArrivalDate >= today;
      return isoDateInRange(s.expectedArrivalDate, period);
    })
    .map((s) => {
      const sup = getSupplierById(s.supplierId);
      return {
        shipmentId: s.id,
        shipmentNumber: s.number,
        supplierId: s.supplierId,
        supplierCode: sup?.code ?? s.supplierId,
        supplierNameEn: sup?.nameEn ?? s.supplierId,
        supplierNameAr: sup?.nameAr ?? s.supplierId,
        containerNumber: s.container.containerNumber,
        expectedArrivalDate: s.expectedArrivalDate,
        status: s.status,
        goodsValueUsd: importShipmentGoodsValue(s),
      };
    })
    .sort((a, b) =>
      a.expectedArrivalDate.localeCompare(b.expectedArrivalDate),
    );
}

export interface DelayedShipmentRow extends ExpectedArrivalRow {
  daysLate: number;
}

export function reportDelayedShipments(asOf = todayIsoDate()): DelayedShipmentRow[] {
  const asOfDay = asOf.slice(0, 10);
  return listImportShipments()
    .filter((s) => s.status === "in_transit" || s.status === "draft")
    .filter((s) => s.expectedArrivalDate && s.expectedArrivalDate < asOfDay)
    .map((s) => {
      const sup = getSupplierById(s.supplierId);
      const daysLate = Math.max(
        0,
        Math.floor(
          (Date.parse(asOfDay) - Date.parse(s.expectedArrivalDate)) /
            86_400_000,
        ),
      );
      return {
        shipmentId: s.id,
        shipmentNumber: s.number,
        supplierId: s.supplierId,
        supplierCode: sup?.code ?? s.supplierId,
        supplierNameEn: sup?.nameEn ?? s.supplierId,
        supplierNameAr: sup?.nameAr ?? s.supplierId,
        containerNumber: s.container.containerNumber,
        expectedArrivalDate: s.expectedArrivalDate,
        status: s.status,
        goodsValueUsd: importShipmentGoodsValue(s),
        daysLate,
      };
    })
    .sort((a, b) => b.daysLate - a.daysLate);
}

export type ContainerProfitabilityResult =
  | {
      available: true;
      shipmentId: string;
      shipmentNumber: string;
      goodsValueUsd: number;
      importCostUsd: number | null;
      note: "partial_document_linkage_only";
    }
  | {
      available: false;
      reason: "DEC-TA2-CSM-TRACE";
      shipmentId: string;
      shipmentNumber: string;
    };

/**
 * Container sell-through profit is blocked — inventory has no container/lot layer
 * tying sales consumption to a shipment (`DEC-TA2-CSM-TRACE`).
 */
export function resolveContainerProfitability(
  shipmentId: string,
): ContainerProfitabilityResult {
  const shipment = listImportShipments().find(
    (s) => s.id === shipmentId || s.number === shipmentId,
  );
  if (!shipment) {
    return {
      available: false,
      reason: "DEC-TA2-CSM-TRACE",
      shipmentId,
      shipmentNumber: shipmentId,
    };
  }
  return {
    available: false,
    reason: "DEC-TA2-CSM-TRACE",
    shipmentId: shipment.id,
    shipmentNumber: shipment.number,
  };
}

export interface ContainerSummaryRow {
  shipmentId: string;
  shipmentNumber: string;
  supplierId: string;
  supplierCode: string;
  supplierNameEn: string;
  supplierNameAr: string;
  status: ImportShipmentStatus;
  containerNumber: string;
  expectedArrivalDate: string;
  actualArrivalDate: string;
  goodsValueUsd: number;
  stockPosted: boolean;
  profitability: ContainerProfitabilityResult;
}

export function buildContainerSummaryRows(
  period?: DateRangeValue,
): ContainerSummaryRow[] {
  return listImportShipments()
    .filter((s) => s.status !== "cancelled")
    .filter((s) => {
      if (!period) return true;
      const anchor =
        s.actualArrivalDate ||
        s.expectedArrivalDate ||
        s.shipDate ||
        s.createdAt.slice(0, 10);
      return isoDateInRange(anchor, period);
    })
    .map((s) => {
      const sup = getSupplierById(s.supplierId);
      return {
        shipmentId: s.id,
        shipmentNumber: s.number,
        supplierId: s.supplierId,
        supplierCode: sup?.code ?? s.supplierId,
        supplierNameEn: sup?.nameEn ?? s.supplierId,
        supplierNameAr: sup?.nameAr ?? s.supplierId,
        status: s.status,
        containerNumber: s.container.containerNumber,
        expectedArrivalDate: s.expectedArrivalDate,
        actualArrivalDate: s.actualArrivalDate,
        goodsValueUsd: importShipmentGoodsValue(s),
        stockPosted: Boolean(s.stockPostedAt),
        profitability: resolveContainerProfitability(s.id),
      };
    })
    .sort((a, b) => b.shipmentNumber.localeCompare(a.shipmentNumber));
}