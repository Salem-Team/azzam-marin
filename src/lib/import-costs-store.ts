"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import {
  __patchImportShipmentLines,
  getImportShipmentById,
} from "@/lib/import-shipments-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { applyItemLandedCostFromImport } from "@/lib/items-store";
import type {
  ImportCostAllocationMethod,
  ImportCostAllocationPreview,
  ImportCostChargeLine,
  ImportCostFormValues,
  ImportCostManualShare,
  ImportCostRecord,
} from "@/types/import-cost";
import type { ImportShipmentLine } from "@/types/import-shipment";

const STORAGE_KEY = "azzam-marine:import-costs:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let records: readonly ImportCostRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isRecord(value: unknown): value is ImportCostRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ImportCostRecord>;
  return typeof r.id === "string" && typeof r.shipmentId === "string";
}

function normalizeCharge(line: ImportCostChargeLine): ImportCostChargeLine {
  const methodRaw = line.allocationMethod;
  const allocationMethod =
    methodRaw === "quantity" ||
    methodRaw === "weight" ||
    methodRaw === "value" ||
    methodRaw === "manual"
      ? methodRaw
      : null;
  return {
    ...line,
    descriptionEn: line.descriptionEn?.trim() ?? "",
    descriptionAr: line.descriptionAr?.trim() ?? "",
    amount: Math.max(0, Number(line.amount) || 0),
    allocationMethod,
  };
}

function normalizeMethod(
  value: unknown,
): ImportCostAllocationMethod {
  if (
    value === "quantity" ||
    value === "weight" ||
    value === "manual" ||
    value === "value"
  ) {
    return value;
  }
  return "value";
}

function normalizeManualShares(
  shares: ImportCostManualShare[] | undefined,
): ImportCostManualShare[] {
  return (shares ?? [])
    .map((s) => ({
      itemId: String(s.itemId ?? "").trim(),
      amount: Math.max(0, Number(s.amount) || 0),
    }))
    .filter((s) => s.itemId && s.amount > 0);
}

function normalize(raw: ImportCostRecord): ImportCostRecord {
  return {
    ...raw,
    shipmentId: raw.shipmentId.trim(),
    charges: (raw.charges ?? []).map(normalizeCharge),
    allocationMethod: normalizeMethod(raw.allocationMethod),
    manualShares: normalizeManualShares(raw.manualShares),
    allocatedAt: raw.allocatedAt ?? null,
    allocationTotalCharges: Number(raw.allocationTotalCharges) || 0,
    allocationTotalAllocated: Number(raw.allocationTotalAllocated) || 0,
    catalogCostAppliedAt: raw.catalogCostAppliedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, records, normalize);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isRecord, normalize);
  records = stored ?? [];
  if (!stored) persist();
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
  scheduleHydrate();
  if (hydrated) {
    queueMicrotask(() => {
      if (listeners.has(listener)) listener();
    });
  }
  return () => listeners.delete(listener);
}

const EMPTY: readonly ImportCostRecord[] = [];

export function useImportCosts(): readonly ImportCostRecord[] {
  return useSyncExternalStore(subscribe, () => records, () => EMPTY);
}

export function listImportCosts(): readonly ImportCostRecord[] {
  ensureHydrated();
  return records;
}

export function getImportCostById(id: string): ImportCostRecord | undefined {
  ensureHydrated();
  return records.find((r) => r.id === id);
}

export function getImportCostByShipmentId(
  shipmentId: string,
): ImportCostRecord | undefined {
  ensureHydrated();
  return records.find((r) => r.shipmentId === shipmentId);
}

export function importCostChargeTotal(record: ImportCostRecord): number {
  return record.charges.reduce((s, c) => s + c.amount, 0);
}

export class ImportCostError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ImportCostError";
  }
}

function parseCharges(
  forms: ImportCostFormValues["charges"],
): ImportCostChargeLine[] {
  const charges: ImportCostChargeLine[] = [];
  for (const form of forms) {
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    charges.push(
      normalizeCharge({
        id: generatePrefixedId("icc", charges.map((c) => c.id)),
        kind: form.kind,
        descriptionEn: form.descriptionEn,
        descriptionAr: form.descriptionAr,
        amount,
        allocationMethod: form.allocationMethod
          ? normalizeMethod(form.allocationMethod)
          : null,
      }),
    );
  }
  if (!charges.length) throw new ImportCostError("charges-required");
  return charges;
}

export function upsertImportCost(
  values: ImportCostFormValues,
): ImportCostRecord {
  ensureHydrated();
  const shipment = getImportShipmentById(values.shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");
  const charges = parseCharges(values.charges);
  const existing = getImportCostByShipmentId(values.shipmentId);
  if (existing?.allocatedAt) {
    throw new ImportCostError("already-allocated");
  }
  const method = normalizeMethod(values.allocationMethod);
  const manualShares = normalizeManualShares(
    (values.manualShares ?? []).map((s) => ({
      itemId: s.itemId,
      amount: Number(s.amount),
    })),
  );
  const now = nowIso();
  const next: ImportCostRecord = normalize(
    existing
      ? {
          ...existing,
          charges,
          allocationMethod: method,
          manualShares,
          updatedAt: now,
        }
      : {
          id: generatePrefixedId("ic", records.map((r) => r.id)),
          shipmentId: values.shipmentId.trim(),
          charges,
          allocationMethod: method,
          manualShares,
          allocatedAt: null,
          allocationTotalCharges: 0,
          allocationTotalAllocated: 0,
          catalogCostAppliedAt: null,
          createdAt: now,
          updatedAt: now,
        },
  );
  records = existing
    ? records.map((r) => (r.id === existing.id ? next : r))
    : [next, ...records];
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-cost",
      entityId: next.id,
      action: existing ? "update" : "create",
      summaryEn: `${existing ? "Updated" : "Created"} import costs for shipment ${shipment.number}`,
      summaryAr: `${existing ? "تحديث" : "إنشاء"} تكاليف استيراد للشحنة ${shipment.number}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

function allocationBasis(
  line: ImportShipmentLine,
  method: ImportCostAllocationMethod,
): number {
  if (method === "quantity") return line.quantity;
  if (method === "weight") {
    if (!(line.weightKg > 0)) throw new ImportCostError("missing-weight");
    return line.weightKg * line.quantity;
  }
  return line.quantity * line.unitCost;
}

/**
 * Preview allocation without writing shipment or catalog.
 * Draft/unapproved preview must not mutate costing.
 */
export function previewImportCostAllocation(
  shipmentId: string,
): ImportCostAllocationPreview {
  ensureHydrated();
  const cost = getImportCostByShipmentId(shipmentId);
  if (!cost) throw new ImportCostError("cost-not-found");
  const shipment = getImportShipmentById(shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");
  if (!shipment.lines.length) throw new ImportCostError("no-lines");

  const totalCharges = importCostChargeTotal(cost);
  if (totalCharges <= 0) throw new ImportCostError("no-charges");

  const usesDocumentManual =
    cost.allocationMethod === "manual" &&
    cost.charges.every(
      (c) => !c.allocationMethod || c.allocationMethod === "manual",
    );

  if (usesDocumentManual) {
    const shareByItem = new Map(
      cost.manualShares.map((s) => [s.itemId, s.amount] as const),
    );
    const shares = shipment.lines.map((line) => shareByItem.get(line.itemId) ?? 0);
    const shareSum = shares.reduce((a, b) => a + b, 0);
    if (Math.abs(shareSum - totalCharges) > 0.01) {
      throw new ImportCostError("unbalanced-manual");
    }
    const lines = shipment.lines.map((line, index) => {
      const shareTotal = shares[index]!;
      const perUnit = line.quantity > 0 ? shareTotal / line.quantity : 0;
      return {
        itemId: line.itemId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        shareTotal,
        allocatedUnitCost: line.unitCost + perUnit,
      };
    });
    return {
      shipmentId,
      method: "manual",
      totalCharges,
      totalAllocated: shareSum,
      lines,
    };
  }

  /** Per-charge allocation (annex §33) with document method as default. */
  const shareByItemId = new Map<string, number>();
  for (const line of shipment.lines) shareByItemId.set(line.itemId, 0);

  for (const charge of cost.charges) {
    if (!(charge.amount > 0)) continue;
    const method =
      charge.allocationMethod && charge.allocationMethod !== "manual"
        ? charge.allocationMethod
        : cost.allocationMethod === "manual"
          ? "value"
          : cost.allocationMethod;

    const bases = shipment.lines.map((l) => allocationBasis(l, method));
    const basisSum = bases.reduce((a, b) => a + b, 0);
    if (basisSum <= 0) throw new ImportCostError("zero-basis");

    shipment.lines.forEach((line, index) => {
      const share = (bases[index]! / basisSum) * charge.amount;
      shareByItemId.set(
        line.itemId,
        (shareByItemId.get(line.itemId) ?? 0) + share,
      );
    });
  }

  let allocatedSum = 0;
  const lines = shipment.lines.map((line) => {
    const shareTotal = shareByItemId.get(line.itemId) ?? 0;
    allocatedSum += shareTotal;
    const perUnit = line.quantity > 0 ? shareTotal / line.quantity : 0;
    return {
      itemId: line.itemId,
      quantity: line.quantity,
      unitCost: line.unitCost,
      shareTotal,
      allocatedUnitCost: line.unitCost + perUnit,
    };
  });

  const mixed = cost.charges.some(
    (c) => c.allocationMethod && c.allocationMethod !== cost.allocationMethod,
  );

  return {
    shipmentId,
    method: mixed ? cost.allocationMethod : cost.allocationMethod,
    totalCharges,
    totalAllocated: allocatedSum,
    lines,
  };
}

/**
 * Allocate shipment charges to lines once. Idempotent when allocatedAt is set.
 * Preserves original unitCost; writes allocatedUnitCost on each line.
 * Does not update catalog costing — call applyImportCostsToCatalog / approveImportCostAllocation.
 */
export function allocateImportCosts(shipmentId: string): ImportCostRecord {
  ensureHydrated();
  const cost = getImportCostByShipmentId(shipmentId);
  if (!cost) throw new ImportCostError("cost-not-found");
  if (cost.allocatedAt) return cost;

  const preview = previewImportCostAllocation(shipmentId);
  const shipment = getImportShipmentById(shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");

  const byItem = new Map(preview.lines.map((l) => [l.itemId, l] as const));
  const nextLines: ImportShipmentLine[] = shipment.lines.map((line) => {
    const previewLine = byItem.get(line.itemId);
    return {
      ...line,
      unitCost: line.unitCost,
      allocatedUnitCost: previewLine?.allocatedUnitCost ?? line.unitCost,
    };
  });

  __patchImportShipmentLines(shipment.id, nextLines);

  const now = nowIso();
  const updated = normalize({
    ...cost,
    allocatedAt: now,
    allocationTotalCharges: Math.round(preview.totalCharges * 100) / 100,
    allocationTotalAllocated: Math.round(preview.totalAllocated * 100) / 100,
    updatedAt: now,
  });
  records = records.map((r) => (r.id === cost.id ? updated : r));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-cost",
      entityId: updated.id,
      action: "allocate",
      summaryEn: `Allocated import costs to shipment ${shipment.number} (${updated.allocationMethod})`,
      summaryAr: `توزيع تكاليف الاستيراد على الشحنة ${shipment.number} (${updated.allocationMethod})`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

/** Approve allocation and apply landed costs to catalog (idempotent). */
export function approveImportCostAllocation(
  shipmentId: string,
): ImportCostRecord {
  allocateImportCosts(shipmentId);
  return applyImportCostsToCatalog(shipmentId);
}

/**
 * Apply approved allocation to catalog landed-cost fields (not PO prices).
 * Idempotent via catalogCostAppliedAt. Creates no inventory movements.
 */
export function applyImportCostsToCatalog(
  shipmentId: string,
): ImportCostRecord {
  ensureHydrated();
  const cost = getImportCostByShipmentId(shipmentId);
  if (!cost) throw new ImportCostError("cost-not-found");
  if (!cost.allocatedAt) throw new ImportCostError("not-allocated");
  if (cost.catalogCostAppliedAt) return cost;

  const shipment = getImportShipmentById(shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");

  for (const line of shipment.lines) {
    if (line.allocatedUnitCost == null) continue;
    applyItemLandedCostFromImport({
      itemId: line.itemId,
      landedUnitCostUsd: line.allocatedUnitCost,
      shipmentId: shipment.id,
      importCostId: cost.id,
      originalUnitCostUsd: line.unitCost,
    });
  }

  const now = nowIso();
  const updated = normalize({
    ...cost,
    catalogCostAppliedAt: now,
    updatedAt: now,
  });
  records = records.map((r) => (r.id === cost.id ? updated : r));
  persist();
  emit();
  try {
    logClientActivity({
      entityType: "import-cost",
      entityId: updated.id,
      action: "catalog-cost",
      summaryEn: `Applied landed costs from shipment ${shipment.number} to catalog`,
      summaryAr: `تطبيق التكلفة النهائية من الشحنة ${shipment.number} على الكتالوج`,
    });
  } catch {
    /* ignore */
  }
  return updated;
}

export function __resetImportCostsStoreForTests(): void {
  records = [];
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