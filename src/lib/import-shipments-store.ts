"use client";

import { useSyncExternalStore } from "react";

import { isDashboardShipmentSeedId } from "@/config/mock-dashboard-ops";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import {
  captureInventoryStockState,
  receiveStock,
  restoreInventoryStockState,
  StockError,
} from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { canTransitionImportShipmentStatus } from "@/lib/import-shipment-status-workflow";
import {
  INITIAL_STAGES,
  isImportShipmentStage,
  resolveShipmentStage,
  STAGE_STATUS,
  stageBlockReason,
} from "@/lib/import-shipment-stages";
import { currentActivityActor } from "@/lib/activity-actor";
import { getWarehouseById } from "@/lib/warehouses-store";
import type {
  ImportShipmentFormValues,
  ImportShipmentGrDraftRef,
  ImportShipmentLine,
  ImportShipmentRecord,
  ImportShipmentStage,
  ImportShipmentStatus,
  ImportShipmentStatusHistoryEntry,
} from "@/types/import-shipment";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

function actorStamp(): Pick<ImportShipmentStatusHistoryEntry, "actorNameEn" | "actorNameAr"> {
  try {
    const actor = currentActivityActor();
    return { actorNameEn: actor.nameEn, actorNameAr: actor.nameAr };
  } catch {
    return {};
  }
}

export const IMPORT_SHIPMENTS_STORAGE_KEY = "azzam-marine:import-shipments:v1";
const STORAGE_KEY = IMPORT_SHIPMENTS_STORAGE_KEY;

type Listener = () => void;
const listeners = new Set<Listener>();

let shipments: readonly ImportShipmentRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

const STATUSES: ImportShipmentStatus[] = [
  "draft",
  "in_transit",
  "arrived",
  "cleared",
  "closed",
  "cancelled",
];

function isShipment(value: unknown): value is ImportShipmentRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ImportShipmentRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.supplierId === "string" &&
    Array.isArray(r.lines)
  );
}

function normalizeLine(line: ImportShipmentLine): ImportShipmentLine {
  return {
    itemId: line.itemId,
    quantity: Math.max(0, Number(line.quantity) || 0),
    unitCost: Math.max(0, Number(line.unitCost) || 0),
    currency: "USD",
    allocatedUnitCost:
      line.allocatedUnitCost == null
        ? null
        : Math.max(0, Number(line.allocatedUnitCost) || 0),
    weightKg: Math.max(0, Number(line.weightKg) || 0),
  };
}

function normalizeStatusHistory(
  raw: ImportShipmentRecord,
  status: ImportShipmentStatus,
): ImportShipmentStatusHistoryEntry[] {
  const fromRaw = Array.isArray(raw.statusHistory)
    ? raw.statusHistory
        .filter(
          (e) =>
            e &&
            STATUSES.includes(e.status as ImportShipmentStatus) &&
            typeof e.at === "string",
        )
        .map((e) => ({
          status: e.status as ImportShipmentStatus,
          at: e.at,
          note: e.note?.trim() || undefined,
          stage: isImportShipmentStage(e.stage) ? e.stage : undefined,
          actorNameEn: e.actorNameEn || undefined,
          actorNameAr: e.actorNameAr || undefined,
        }))
    : [];
  if (fromRaw.length > 0) return fromRaw;
  const at = raw.updatedAt || raw.createdAt || nowIso();
  return [{ status, at }];
}

function appendStatusIfChanged(
  history: readonly ImportShipmentStatusHistoryEntry[],
  status: ImportShipmentStatus,
  at: string,
  note?: string,
  stage?: ImportShipmentStage,
): ImportShipmentStatusHistoryEntry[] {
  const last = history[history.length - 1];
  if (last?.status === status && !note && (!stage || last?.stage === stage)) return [...history];
  return [
    ...history,
    { status, at, note: note?.trim() || undefined, stage, ...actorStamp() },
  ];
}

function normalize(raw: ImportShipmentRecord): ImportShipmentRecord {
  const status = STATUSES.includes(raw.status) ? raw.status : "draft";
  const statusHistory = normalizeStatusHistory(raw, status);
  return {
    ...raw,
    number: raw.number.trim(),
    supplierId: raw.supplierId.trim(),
    purchaseOrderId: raw.purchaseOrderId?.trim() || null,
    status,
    statusHistory,
    stage: isImportShipmentStage(raw.stage) ? raw.stage : undefined,
    shipDate: raw.shipDate || "",
    expectedArrivalDate: raw.expectedArrivalDate || "",
    actualArrivalDate: raw.actualArrivalDate || "",
    container: {
      containerNumber: raw.container?.containerNumber?.trim() ?? "",
      sealNumber: raw.container?.sealNumber?.trim() ?? "",
      vesselName: raw.container?.vesselName?.trim() ?? "",
      billOfLading: raw.container?.billOfLading?.trim() ?? "",
      shippingCompany: raw.container?.shippingCompany?.trim() ?? "",
      loadingPort: raw.container?.loadingPort?.trim() ?? "",
      arrivalPort: raw.container?.arrivalPort?.trim() ?? "",
    },
    documentNotes: raw.documentNotes?.trim() ?? "",
    lines: (raw.lines ?? []).map(normalizeLine),
    grDraftRef: raw.grDraftRef ?? null,
    stockPostedAt: raw.stockPostedAt ?? null,
    stockPostedWarehouseId: raw.stockPostedWarehouseId ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, shipments, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isShipment, normalize);
  // No demo injection: demo shipments load only on request (Settings → Demo data).
  shipments = stored ?? [];
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  queueMicrotask(() => {
    applyStored();
    emit();
  });
}

function ensureHydrated() {
  if (hydrated || !canUseBrowserStorage()) return;
  applyStored();
  scheduleStoreEmit(emit);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  if (!hydrated && canUseBrowserStorage()) {
    applyStored();
  } else {
    scheduleHydrate();
  }
  queueMicrotask(() => {
    if (listeners.has(listener)) listener();
  });
  return () => listeners.delete(listener);
}

const EMPTY_SHIPMENTS: readonly ImportShipmentRecord[] = [];

export function useImportShipments(): readonly ImportShipmentRecord[] {
  return useSyncExternalStore(subscribe, () => shipments, () => EMPTY_SHIPMENTS);
}

export function listImportShipments(): readonly ImportShipmentRecord[] {
  ensureHydrated();
  return shipments;
}

export function getImportShipmentById(
  id: string,
): ImportShipmentRecord | undefined {
  ensureHydrated();
  return shipments.find((s) => s.id === id || s.number === id);
}

export function importShipmentToForm(
  s: ImportShipmentRecord,
): ImportShipmentFormValues {
  return {
    supplierId: s.supplierId,
    purchaseOrderId: s.purchaseOrderId ?? "",
    status: s.status,
    shipDate: s.shipDate,
    expectedArrivalDate: s.expectedArrivalDate,
    actualArrivalDate: s.actualArrivalDate,
    containerNumber: s.container.containerNumber,
    sealNumber: s.container.sealNumber,
    vesselName: s.container.vesselName,
    billOfLading: s.container.billOfLading,
    shippingCompany: s.container.shippingCompany,
    loadingPort: s.container.loadingPort,
    arrivalPort: s.container.arrivalPort,
    documentNotes: s.documentNotes,
    lines: s.lines.map((l) => ({
      itemId: l.itemId,
      quantity: String(l.quantity),
      unitCost: String(l.unitCost),
      weightKg: String(l.weightKg),
    })),
  };
}

export class ImportShipmentError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ImportShipmentError";
  }
}

function parseLines(forms: ImportShipmentFormValues["lines"]): ImportShipmentLine[] {
  const lines: ImportShipmentLine[] = [];
  const seen = new Set<string>();
  for (const form of forms) {
    const qty = Number(form.quantity);
    const unitCost = Number(form.unitCost);
    const weight = Number(form.weightKg);
    if (!form.itemId || !Number.isFinite(qty) || qty <= 0) continue;
    if (seen.has(form.itemId)) throw new ImportShipmentError("duplicate-item");
    seen.add(form.itemId);
    const item = getItemById(form.itemId);
    if (!item) throw new ImportShipmentError("unknown-item");
    if (item.status !== "active") throw new ImportShipmentError("inactive-item");
    lines.push({
      itemId: form.itemId,
      quantity: qty,
      unitCost: Number.isFinite(unitCost) && unitCost >= 0 ? unitCost : 0,
      currency: "USD",
      allocatedUnitCost: null,
      weightKg: Number.isFinite(weight) && weight >= 0 ? weight : 0,
    });
  }
  if (!lines.length) throw new ImportShipmentError("lines-required");
  return lines;
}

function validateForm(values: ImportShipmentFormValues) {
  if (!getSupplierById(values.supplierId)) {
    throw new ImportShipmentError("unknown-supplier");
  }
  const ship = values.shipDate || "";
  if (ship && values.expectedArrivalDate && values.expectedArrivalDate < ship) {
    throw new ImportShipmentError("eta-before-ship");
  }
  if (ship && values.actualArrivalDate && values.actualArrivalDate < ship) {
    throw new ImportShipmentError("arrival-before-ship");
  }
  if (values.purchaseOrderId.trim()) {
    const po = getPurchaseOrderById(values.purchaseOrderId.trim());
    if (!po) throw new ImportShipmentError("unknown-po");
    if (po.supplierId !== values.supplierId.trim()) {
      throw new ImportShipmentError("po-supplier-mismatch");
    }
  }
  return parseLines(values.lines);
}

function sameLines(a: readonly ImportShipmentLine[], b: readonly ImportShipmentLine[]): boolean {
  if (a.length !== b.length) return false;
  const key = (l: ImportShipmentLine) => `${l.itemId}:${l.quantity}`;
  const left = a.map(key).sort().join("|");
  const right = b.map(key).sort().join("|");
  return left === right;
}

function nextNumber(): string {
  return generatePrefixedId(
    "SHP",
    shipments.map((s) => s.number),
    4,
  );
}

export function importShipmentGoodsValue(
  record: ImportShipmentRecord,
): number {
  return record.lines.reduce(
    (sum, l) => sum + l.quantity * l.unitCost,
    0,
  );
}

export function createImportShipment(
  values: ImportShipmentFormValues,
): ImportShipmentRecord {
  ensureHydrated();
  const lines = validateForm(values);
  const now = nowIso();
  const stage: ImportShipmentStage | undefined =
    values.stage && INITIAL_STAGES.includes(values.stage) ? values.stage : undefined;
  const status: ImportShipmentStatus = stage ? STAGE_STATUS[stage] : values.status;
  const record = normalize({
    id: generatePrefixedId("ish", shipments.map((s) => s.id)),
    number: nextNumber(),
    supplierId: values.supplierId.trim(),
    purchaseOrderId: values.purchaseOrderId.trim() || null,
    status,
    stage,
    statusHistory: [{ status, at: now, stage, ...actorStamp() }],
    shipDate: values.shipDate || "",
    expectedArrivalDate: values.expectedArrivalDate || "",
    actualArrivalDate: values.actualArrivalDate || "",
    container: {
      containerNumber: values.containerNumber,
      sealNumber: values.sealNumber,
      vesselName: values.vesselName,
      billOfLading: values.billOfLading,
      shippingCompany: values.shippingCompany ?? "",
      loadingPort: values.loadingPort ?? "",
      arrivalPort: values.arrivalPort ?? "",
    },
    documentNotes: values.documentNotes,
    lines,
    grDraftRef: null,
    stockPostedAt: null,
    stockPostedWarehouseId: null,
    createdAt: now,
    updatedAt: now,
  });
  shipments = [record, ...shipments];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-shipment",
      entityId: record.id,
      action: "create",
      summaryEn: `Created import shipment ${record.number}`,
      summaryAr: `إنشاء شحنة استيراد ${record.number}`,
    });
  } catch {
    /* activity must not abort CRUD */
  }
  return record;
}

export function updateImportShipment(
  id: string,
  values: ImportShipmentFormValues,
): ImportShipmentRecord {
  ensureHydrated();
  const existing = getImportShipmentById(id);
  if (!existing) throw new ImportShipmentError("not-found");
  if (existing.status === "closed" || existing.status === "cancelled") {
    throw new ImportShipmentError("not-editable");
  }
  const lines = validateForm(values);
  if (existing.stockPostedAt && !sameLines(existing.lines, lines)) {
    throw new ImportShipmentError("lines-locked-posted");
  }
  if (
    existing.stockPostedAt &&
    (existing.purchaseOrderId ?? "") !== values.purchaseOrderId.trim()
  ) {
    throw new ImportShipmentError("po-locked-posted");
  }
  const mergedLines = lines.map((l) => {
    const prev = existing.lines.find((x) => x.itemId === l.itemId);
    if (prev?.allocatedUnitCost != null) {
      return {
        ...l,
        unitCost: prev.unitCost,
        allocatedUnitCost: prev.allocatedUnitCost,
      };
    }
    return l;
  });
  const now = nowIso();
  const nextStatus = values.status;
  if (
    nextStatus !== existing.status &&
    !canTransitionImportShipmentStatus(existing.status, nextStatus)
  ) {
    throw new ImportShipmentError("invalid-status-transition");
  }
  const statusHistory =
    nextStatus !== existing.status
      ? appendStatusIfChanged(existing.statusHistory, nextStatus, now)
      : existing.statusHistory;
  const updated = normalize({
    ...existing,
    supplierId: values.supplierId.trim(),
    purchaseOrderId: values.purchaseOrderId.trim() || null,
    status: nextStatus,
    statusHistory,
    shipDate: values.shipDate ?? existing.shipDate,
    expectedArrivalDate: values.expectedArrivalDate,
    actualArrivalDate: values.actualArrivalDate,
    container: {
      containerNumber: values.containerNumber,
      sealNumber: values.sealNumber,
      vesselName: values.vesselName,
      billOfLading: values.billOfLading,
      shippingCompany: values.shippingCompany ?? "",
      loadingPort: values.loadingPort ?? "",
      arrivalPort: values.arrivalPort ?? "",
    },
    documentNotes: values.documentNotes,
    lines: mergedLines,
    updatedAt: now,
  });
  shipments = shipments.map((s) => (s.id === existing.id ? updated : s));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-shipment",
      entityId: updated.id,
      action: "update",
      summaryEn: `Updated import shipment ${updated.number}`,
      summaryAr: `تحديث شحنة استيراد ${updated.number}`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

export function setImportShipmentStatus(
  id: string,
  status: ImportShipmentStatus,
  note?: string,
): ImportShipmentRecord {
  ensureHydrated();
  const existing = getImportShipmentById(id);
  if (!existing) throw new ImportShipmentError("not-found");
  if (existing.status === "closed" || existing.status === "cancelled") {
    throw new ImportShipmentError("not-editable");
  }
  if (!canTransitionImportShipmentStatus(existing.status, status)) {
    throw new ImportShipmentError("invalid-status-transition");
  }
  const previous = existing.status;
  const at = nowIso();
  if (status === "cancelled" && existing.stockPostedAt) {
    throw new ImportShipmentError("cancel-after-receipt");
  }
  const statusHistory = appendStatusIfChanged(
    existing.statusHistory,
    status,
    at,
    note,
  );
  const updated = normalize({
    ...existing,
    status,
    statusHistory,
    updatedAt: at,
  });
  shipments = shipments.map((s) => (s.id === existing.id ? updated : s));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-shipment",
      entityId: updated.id,
      action: "status",
      summaryEn: `Shipment ${updated.number} status ${previous} → ${status}`,
      summaryAr: `حالة الشحنة ${updated.number}: ${previous} → ${status}`,
      detailBefore: JSON.stringify({ status: previous }),
      detailAfter: JSON.stringify({ status }),
    });
  } catch {
    /* ignore */
  }
  return updated;
}

/**
 * Advance the Annex 02 tracking stage (TA2-CSM-02-01/02/03). Forward only;
 * may not skip a lifecycle status; received/closed need posted stock.
 * Reaching "at_port" stamps the actual arrival date when it is empty.
 */
export function advanceImportShipmentStage(
  id: string,
  stage: ImportShipmentStage,
  options?: { note?: string; actualArrivalDate?: string },
): ImportShipmentRecord {
  ensureHydrated();
  const existing = getImportShipmentById(id);
  if (!existing) throw new ImportShipmentError("not-found");
  if (!isImportShipmentStage(stage)) throw new ImportShipmentError("invalid-stage");
  const blocked = stageBlockReason(existing, stage);
  if (blocked === "terminal") throw new ImportShipmentError("not-editable");
  if (blocked === "stock-required") throw new ImportShipmentError("stock-required");
  if (blocked) throw new ImportShipmentError("invalid-status-transition");
  const previousStage = resolveShipmentStage(existing);
  const status = STAGE_STATUS[stage];
  const at = nowIso();
  const reachesPort = status === "arrived" || status === "cleared" || status === "closed";
  let actualArrivalDate = existing.actualArrivalDate;
  if (options?.actualArrivalDate) {
    if (existing.shipDate && options.actualArrivalDate < existing.shipDate) {
      throw new ImportShipmentError("arrival-before-ship");
    }
    actualArrivalDate = options.actualArrivalDate;
  } else if (reachesPort && !actualArrivalDate) {
    actualArrivalDate = at.slice(0, 10);
  }
  const updated = normalize({
    ...existing,
    status,
    stage,
    statusHistory: [
      ...existing.statusHistory,
      { status, at, stage, note: options?.note?.trim() || undefined, ...actorStamp() },
    ],
    actualArrivalDate,
    updatedAt: at,
  });
  shipments = shipments.map((s) => (s.id === existing.id ? updated : s));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-shipment",
      entityId: updated.id,
      action: "status",
      summaryEn: `Shipment ${updated.number} stage ${previousStage} → ${stage}`,
      summaryAr: `مرحلة الشحنة ${updated.number}: ${previousStage} → ${stage}`,
      detailBefore: JSON.stringify({ stage: previousStage, status: existing.status }),
      detailAfter: JSON.stringify({ stage, status }),
    });
  } catch {
    /* ignore */
  }
  return updated;
}

/** Patch lines after cost allocation — internal use from import-costs-store. */
export function __patchImportShipmentLines(
  id: string,
  lines: ImportShipmentLine[],
): ImportShipmentRecord {
  ensureHydrated();
  const existing = getImportShipmentById(id);
  if (!existing) throw new ImportShipmentError("not-found");
  const updated = normalize({
    ...existing,
    lines: lines.map(normalizeLine),
    updatedAt: nowIso(),
  });
  shipments = shipments.map((s) => (s.id === existing.id ? updated : s));
  persist();
  emit();
  return updated;
}

/**
 * Post import shipment lines into warehouse stock once.
 * Uses stable operationIds per line; shipment-level flag prevents re-post.
 * Browser-local snapshot/restore — not server ACID.
 */
export function postImportShipmentReceipt(
  shipmentId: string,
  warehouseId: string,
): ImportShipmentRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const shipment = getImportShipmentById(shipmentId);
    if (!shipment) throw new ImportShipmentError("not-found");
    if (shipment.stockPostedAt) {
      throw new ImportShipmentError("already-posted");
    }
    if (shipment.status === "cancelled") {
      throw new ImportShipmentError("cancelled");
    }
    /**
     * PO-linked shipments must receive via goods-receipts-store so PO
     * receivedQty / status and ledger referenceType stay consistent.
     * Direct stock post is only for non-PO import shipments.
     */
    if (shipment.purchaseOrderId?.trim()) {
      throw new ImportShipmentError("use-goods-receipt");
    }
    const wh = getWarehouseById(warehouseId.trim());
    if (!wh || wh.status !== "active") {
      throw new ImportShipmentError("invalid-warehouse");
    }
    const lines = shipment.lines.filter((l) => l.quantity > 0);
    if (lines.length === 0) throw new ImportShipmentError("no-lines");
  
    const snapshot = captureInventoryStockState();
    try {
      for (const line of lines) {
        receiveStock({
          warehouseId: wh.id,
          itemId: line.itemId,
          qty: line.quantity,
          type: "receipt",
          reason: `Import shipment ${shipment.number}`,
          referenceType: "import-shipment",
          referenceId: shipment.id,
          operationId: `import-receipt:${shipment.id}:${line.itemId}`,
          skipActivity: true,
        });
      }
    } catch (err) {
      restoreInventoryStockState(snapshot);
      if (err instanceof StockError) {
        throw new ImportShipmentError(err.code);
      }
      throw err;
    }
  
    const stamp = nowIso();
    const updated = normalize({
      ...shipment,
      stockPostedAt: stamp,
      stockPostedWarehouseId: wh.id,
      status:
        shipment.status === "draft" || shipment.status === "in_transit"
          ? "arrived"
          : shipment.status,
      actualArrivalDate: shipment.actualArrivalDate || stamp.slice(0, 10),
      updatedAt: stamp,
    });
    shipments = shipments.map((s) => (s.id === shipment.id ? updated : s));
    persist();
    emit();
    try {
      logClientActivity({
        entityType: "import-shipment",
        entityId: shipment.id,
        action: "stock-post",
        summaryEn: `Posted import receipt ${shipment.number} into ${wh.code}`,
        summaryAr: `ترحيل استلام شحنة ${shipment.number} إلى ${wh.code}`,
      });
    } catch {
      /* ignore */
    }
    return updated;
  });
}

/**
 * Prepare a goods-receipt draft reference only — does not post stock.
 * User completes receiving via goods-receipts-store.
 */
export function prepareImportShipmentGrDraft(
  shipmentId: string,
  warehouseId: string,
): ImportShipmentGrDraftRef {
  ensureHydrated();
  const shipment = getImportShipmentById(shipmentId);
  if (!shipment) throw new ImportShipmentError("not-found");
  if (!shipment.purchaseOrderId) {
    throw new ImportShipmentError("po-required");
  }
  const draft: ImportShipmentGrDraftRef = {
    purchaseOrderId: shipment.purchaseOrderId,
    warehouseId: warehouseId.trim(),
    lines: shipment.lines
      .filter((l) => l.quantity > 0)
      .map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
    notes: `Import shipment ${shipment.number} — draft GR reference (not posted)`,
    preparedAt: nowIso(),
  };
  const updated = normalize({
    ...shipment,
    grDraftRef: draft,
    updatedAt: nowIso(),
  });
  shipments = shipments.map((s) => (s.id === shipment.id ? updated : s));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-shipment",
      entityId: shipment.id,
      action: "gr-draft",
      summaryEn: `Prepared GR draft reference for shipment ${shipment.number}`,
      summaryAr: `إعداد مرجع مسودة استلام لشحنة ${shipment.number}`,
    });
  } catch {
    /* ignore */
  }
  return draft;
}

/**
 * After a goods receipt posts for a PO, stamp linked import shipments so
 * direct stock posting cannot double-count the same goods.
 * Partial receipts set stockPostedAt only — status becomes arrived only when
 * the PO is fully received (avoids false “fully arrived” on partial GR).
 */
export function markImportShipmentsStockPostedForPo(
  purchaseOrderId: string,
  warehouseId: string,
): void {
  ensureHydrated();
  const poId = purchaseOrderId.trim();
  if (!poId) return;
  const stamp = nowIso();
  const po = getPurchaseOrderById(poId);
  const fullyReceived = po?.status === "received";
  let changed = false;
  shipments = shipments.map((s) => {
    if (s.purchaseOrderId !== poId) return s;
    const nextStatus =
      fullyReceived && (s.status === "draft" || s.status === "in_transit")
        ? ("arrived" as const)
        : s.status;
    const nextActual =
      fullyReceived
        ? s.actualArrivalDate || stamp.slice(0, 10)
        : s.actualArrivalDate;
    const next = normalize({
      ...s,
      stockPostedAt: s.stockPostedAt || stamp,
      stockPostedWarehouseId: s.stockPostedWarehouseId || warehouseId,
      status: nextStatus,
      actualArrivalDate: nextActual,
      updatedAt: stamp,
    });
    if (
      next.stockPostedAt !== s.stockPostedAt ||
      next.status !== s.status ||
      next.actualArrivalDate !== s.actualArrivalDate ||
      next.stockPostedWarehouseId !== s.stockPostedWarehouseId
    ) {
      changed = true;
    }
    return next;
  });
  if (!changed) return;
  persist();
  emit();
}

export function exportImportShipmentsCsv(
  rows: readonly ImportShipmentRecord[],
): string {
  const header =
    "number,supplierId,poId,status,expectedArrival,actualArrival,lineCount,goodsValue";
  const body = rows.map((s) =>
  [
    s.number,
    s.supplierId,
    s.purchaseOrderId ?? "",
    s.status,
    s.expectedArrivalDate,
    s.actualArrivalDate,
    String(s.lines.length),
    String(importShipmentGoodsValue(s)),
  ].join(","),
  );
  return [header, ...body].join("\n");
}

/** Demo mode only: replaces demo-id shipments (`ish-ref-*`) with `records`. */
export function installDemoImportShipments(
  records: readonly ImportShipmentRecord[],
): void {
  ensureHydrated();
  shipments = [
    ...shipments.filter((s) => !isDashboardShipmentSeedId(s.id)),
    ...records.filter((s) => isDashboardShipmentSeedId(s.id)).map(normalize),
  ];
  persist();
  emit();
}

/** Demo mode only: removes demo-id shipments. Returns how many were removed. */
export function removeDemoImportShipments(): number {
  ensureHydrated();
  const before = shipments.length;
  shipments = shipments.filter((s) => !isDashboardShipmentSeedId(s.id));
  const removed = before - shipments.length;
  if (removed > 0) {
    persist();
    emit();
  }
  return removed;
}

export function __resetImportShipmentsStoreForTests(
  seed: readonly ImportShipmentRecord[] = [],
): void {
  shipments = seed.map((s) => normalize(s));
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    try {
      getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    persist();
  }
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
