"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import {
  __patchImportShipmentLines,
  getImportShipmentById,
} from "@/lib/import-shipments-store";
import { currentActivityActor } from "@/lib/activity-actor";
import { logClientActivity } from "@/lib/log-client-activity";
import { applyItemLandedCostFromImport } from "@/lib/items-store";
import type {
  ImportCostAllocationMethod,
  ImportCostAllocationPreview,
  ImportCostAllocationPreviewLine,
  ImportCostChargeKind,
  ImportCostChargeLine,
  ImportCostEvent,
  ImportCostEventKind,
  ImportCostFormValues,
  ImportCostManualShare,
  ImportCostRecord,
  ImportCostStatus,
} from "@/types/import-cost";
import type {
  ImportShipmentLine,
  ImportShipmentRecord,
} from "@/types/import-shipment";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

/** Charge kinds in annex order (§6.3 + TA2-CSM-04). */
export const IMPORT_COST_CHARGE_KINDS: readonly ImportCostChargeKind[] = [
  "freight",
  "insurance",
  "customs",
  "clearance",
  "port",
  "local_transport",
  "admin",
  "other",
] as const;

export const IMPORT_COST_METHODS: readonly ImportCostAllocationMethod[] = [
  "value",
  "quantity",
  "weight",
  "manual",
] as const;

function normalizeKind(value: unknown): ImportCostChargeKind {
  return IMPORT_COST_CHARGE_KINDS.includes(value as ImportCostChargeKind)
    ? (value as ImportCostChargeKind)
    : "other";
}

export const IMPORT_COSTS_STORAGE_KEY = "azzam-marine:import-costs:v1";
const STORAGE_KEY = IMPORT_COSTS_STORAGE_KEY;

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
  const amount = Math.max(0, Number(line.amount) || 0);
  const currency = line.currency === "EGP" ? "EGP" : "USD";
  const fx = Number(line.fxRate);
  return {
    ...line,
    kind: normalizeKind(line.kind),
    descriptionEn: line.descriptionEn?.trim() ?? "",
    descriptionAr: line.descriptionAr?.trim() ?? "",
    amount,
    allocationMethod,
    reference: line.reference?.trim() ?? "",
    currency,
    originalAmount:
      currency === "EGP"
        ? Math.max(0, Number(line.originalAmount) || 0)
        : amount,
    fxRate: currency === "EGP" && fx > 0 ? fx : null,
  };
}

function isEvent(value: unknown): value is ImportCostEvent {
  if (!value || typeof value !== "object") return false;
  const e = value as Partial<ImportCostEvent>;
  return typeof e.id === "string" && typeof e.kind === "string" && typeof e.at === "string";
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
    notes: raw.notes?.trim() ?? "",
    submittedAt: raw.submittedAt ?? null,
    returnNote: raw.returnNote ?? null,
    allocationSnapshot: Array.isArray(raw.allocationSnapshot)
      ? raw.allocationSnapshot
      : null,
    history: Array.isArray(raw.history) ? raw.history.filter(isEvent) : [],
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

export function useImportCostsHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

/** Workflow status derived from stamps (annex §33 review → approve). */
export function importCostStatus(record: ImportCostRecord): ImportCostStatus {
  if (record.allocatedAt) return "approved";
  if (record.submittedAt) return "pending_review";
  return "draft";
}

function makeEvent(
  record: Pick<ImportCostRecord, "history">,
  kind: ImportCostEventKind,
  extra: Partial<Pick<ImportCostEvent, "note" | "totalCharges" | "method">> = {},
): ImportCostEvent {
  const actor = currentActivityActor();
  return {
    id: generatePrefixedId(
      "ice",
      (record.history ?? []).map((e) => e.id),
    ),
    kind,
    at: nowIso(),
    actorUserId: actor.userId,
    actorNameEn: actor.nameEn,
    actorNameAr: actor.nameAr,
    actorRoleEn: actor.roleEn,
    actorRoleAr: actor.roleAr,
    ...extra,
  };
}

function withEvent(
  record: ImportCostRecord,
  kind: ImportCostEventKind,
  extra: Partial<Pick<ImportCostEvent, "note" | "totalCharges" | "method">> = {},
): ImportCostRecord {
  return {
    ...record,
    history: [...(record.history ?? []), makeEvent(record, kind, extra)],
  };
}

function replaceRecord(next: ImportCostRecord) {
  records = records.map((r) => (r.id === next.id ? next : r));
  persist();
  emit();
}

function safeLog(input: Parameters<typeof logClientActivity>[0]) {
  try {
    logClientActivity(input);
  } catch {
    /* ignore */
  }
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
  allowEmpty = false,
): ImportCostChargeLine[] {
  const charges: ImportCostChargeLine[] = [];
  for (const form of forms) {
    const entered = Number(form.amount);
    if (!Number.isFinite(entered) || entered <= 0) continue;
    const currency = form.currency === "EGP" ? "EGP" : "USD";
    let amount = entered;
    let fxRate: number | null = null;
    if (currency === "EGP") {
      fxRate = Number(form.fxRate);
      if (!Number.isFinite(fxRate) || fxRate <= 0) {
        throw new ImportCostError("missing-fx");
      }
      amount = Math.round((entered / fxRate) * 100) / 100;
    }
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
        reference: form.reference ?? "",
        currency,
        originalAmount: entered,
        fxRate,
      }),
    );
  }
  if (!charges.length && !allowEmpty) {
    throw new ImportCostError("charges-required");
  }
  return charges;
}

/** Start an empty draft worksheet for a shipment (one worksheet per shipment). */
export function createImportCostDraft(
  shipmentId: string,
  method: ImportCostAllocationMethod = "value",
): ImportCostRecord {
  ensureHydrated();
  const shipment = getImportShipmentById(shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");
  if (shipment.status === "cancelled") {
    throw new ImportCostError("shipment-cancelled");
  }
  const existing = getImportCostByShipmentId(shipmentId);
  if (existing) return existing;
  const now = nowIso();
  const base: ImportCostRecord = normalize({
    id: generatePrefixedId("ic", records.map((r) => r.id)),
    shipmentId: shipment.id,
    charges: [],
    allocationMethod: normalizeMethod(method),
    manualShares: [],
    allocatedAt: null,
    allocationTotalCharges: 0,
    allocationTotalAllocated: 0,
    catalogCostAppliedAt: null,
    history: [],
    createdAt: now,
    updatedAt: now,
  });
  const next = withEvent(base, "created", { method: base.allocationMethod });
  records = [next, ...records];
  persist();
  emit();
  safeLog({
    entityType: "import-cost",
    entityId: next.id,
    action: "create",
    summaryEn: `Created import cost worksheet for shipment ${shipment.number}`,
    summaryAr: `إنشاء ورقة تكاليف استيراد للشحنة ${shipment.number}`,
  });
  return next;
}

/** Delete a draft worksheet that was never approved. */
export function deleteImportCostDraft(id: string): void {
  ensureHydrated();
  const record = getImportCostById(id);
  if (!record) throw new ImportCostError("cost-not-found");
  if (record.allocatedAt) throw new ImportCostError("already-allocated");
  records = records.filter((r) => r.id !== id);
  retirePrefixedId(record.id); // AM-12
  persist();
  emit();
  const shipment = getImportShipmentById(record.shipmentId);
  safeLog({
    entityType: "import-cost",
    entityId: id,
    action: "delete",
    summaryEn: `Deleted import cost worksheet for shipment ${shipment?.number ?? record.shipmentId}`,
    summaryAr: `حذف ورقة تكاليف استيراد للشحنة ${shipment?.number ?? record.shipmentId}`,
  });
}

export function upsertImportCost(
  values: ImportCostFormValues,
  options: { allowEmpty?: boolean } = {},
): ImportCostRecord {
  ensureHydrated();
  const shipment = getImportShipmentById(values.shipmentId);
  if (!shipment) throw new ImportCostError("unknown-shipment");
  const charges = parseCharges(values.charges, options.allowEmpty);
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
  const base: ImportCostRecord = normalize(
    existing
      ? {
          ...existing,
          charges,
          allocationMethod: method,
          manualShares,
          notes: values.notes ?? existing.notes ?? "",
          // Editing after submission sends the worksheet back to draft.
          submittedAt: null,
          updatedAt: now,
        }
      : {
          id: generatePrefixedId("ic", records.map((r) => r.id)),
          shipmentId: values.shipmentId.trim(),
          charges,
          allocationMethod: method,
          manualShares,
          notes: values.notes ?? "",
          allocatedAt: null,
          allocationTotalCharges: 0,
          allocationTotalAllocated: 0,
          catalogCostAppliedAt: null,
          history: [],
          createdAt: now,
          updatedAt: now,
        },
  );
  const next = withEvent(base, existing ? "updated" : "created", {
    totalCharges: charges.reduce((sum, c) => sum + c.amount, 0),
    method,
  });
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

/** Effective method for one charge (manual charges fall back to value). */
export function effectiveChargeMethod(
  charge: Pick<ImportCostChargeLine, "allocationMethod">,
  documentMethod: ImportCostAllocationMethod,
): ImportCostAllocationMethod {
  if (charge.allocationMethod && charge.allocationMethod !== "manual") {
    return charge.allocationMethod;
  }
  return documentMethod === "manual" ? "value" : documentMethod;
}

/**
 * Pure allocation engine (annex §33) — used by the saved preview and the
 * live worksheet editor. Throws ImportCostError for invalid inputs.
 */
export function computeImportCostAllocation(
  shipment: Pick<ImportShipmentRecord, "id" | "lines">,
  input: {
    charges: readonly Pick<
      ImportCostChargeLine,
      "id" | "amount" | "allocationMethod"
    >[];
    allocationMethod: ImportCostAllocationMethod;
    manualShares: readonly ImportCostManualShare[];
  },
): ImportCostAllocationPreview {
  if (!shipment.lines.length) throw new ImportCostError("no-lines");
  const charges = input.charges.filter((c) => c.amount > 0);
  const totalCharges = charges.reduce((s, c) => s + c.amount, 0);
  if (totalCharges <= 0) throw new ImportCostError("no-charges");

  // A manual worksheet applies its shares to every charge — the form disables
  // per-charge methods in that mode, so a stale per-charge method must not
  // silently replace the user's shares (AM-14b: 70/10/10 became 30/30/30).
  const usesDocumentManual = input.allocationMethod === "manual";
  if (!usesDocumentManual && charges.some((c) => c.allocationMethod === "manual")) {
    // Manual shares are document-level; a single manual charge cannot be split.
    throw new ImportCostError("manual-needs-manual-worksheet");
  }

  const finish = (
    shares: number[],
    chargeShares: Record<string, number>[],
    method: ImportCostAllocationMethod,
  ): ImportCostAllocationPreview => {
    let allocated = 0;
    const lines: ImportCostAllocationPreviewLine[] = shipment.lines.map(
      (line, index) => {
        const shareTotal = shares[index] ?? 0;
        allocated += shareTotal;
        const perUnit = line.quantity > 0 ? shareTotal / line.quantity : 0;
        return {
          itemId: line.itemId,
          quantity: line.quantity,
          unitCost: line.unitCost,
          weightKg: line.weightKg,
          shareTotal,
          allocatedUnitCost: line.unitCost + perUnit,
          chargeShares: chargeShares[index] ?? {},
        };
      },
    );
    return {
      shipmentId: shipment.id,
      method,
      totalCharges,
      totalAllocated: allocated,
      lines,
    };
  };

  if (usesDocumentManual) {
    const shareByItem = new Map(
      input.manualShares.map((s) => [s.itemId, s.amount] as const),
    );
    const shares = shipment.lines.map((l) => shareByItem.get(l.itemId) ?? 0);
    const shareSum = shares.reduce((a, b) => a + b, 0);
    if (Math.abs(shareSum - totalCharges) > 0.01) {
      throw new ImportCostError("unbalanced-manual");
    }
    // Spread each charge pro-rata to the manual shares for the breakdown.
    const chargeShares = shares.map((share) => {
      const out: Record<string, number> = {};
      for (const c of charges) {
        out[c.id] = shareSum > 0 ? (share / shareSum) * c.amount : 0;
      }
      return out;
    });
    return finish(shares, chargeShares, "manual");
  }

  const shares = shipment.lines.map(() => 0);
  const chargeShares = shipment.lines.map(() => ({}) as Record<string, number>);
  for (const charge of charges) {
    const method = effectiveChargeMethod(charge, input.allocationMethod);
    const bases = shipment.lines.map((l) => allocationBasis(l, method));
    const basisSum = bases.reduce((a, b) => a + b, 0);
    if (basisSum <= 0) throw new ImportCostError("zero-basis");
    shipment.lines.forEach((_, index) => {
      const share = (bases[index]! / basisSum) * charge.amount;
      shares[index] = (shares[index] ?? 0) + share;
      chargeShares[index]![charge.id] = share;
    });
  }
  return finish(shares, chargeShares, input.allocationMethod);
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
  return computeImportCostAllocation(shipment, cost);
}

/** Submit a draft worksheet for review — validates the allocation first. */
export function submitImportCostForReview(id: string): ImportCostRecord {
  ensureHydrated();
  const cost = getImportCostById(id);
  if (!cost) throw new ImportCostError("cost-not-found");
  if (cost.allocatedAt) throw new ImportCostError("already-allocated");
  const preview = previewImportCostAllocation(cost.shipmentId);
  if (cost.submittedAt) return cost;
  const next = withEvent(
    { ...cost, submittedAt: nowIso(), returnNote: null, updatedAt: nowIso() },
    "submitted",
    { totalCharges: preview.totalCharges, method: cost.allocationMethod },
  );
  replaceRecord(next);
  const shipment = getImportShipmentById(cost.shipmentId);
  safeLog({
    entityType: "import-cost",
    entityId: id,
    action: "submit",
    summaryEn: `Submitted import costs for shipment ${shipment?.number ?? cost.shipmentId} for review`,
    summaryAr: `إرسال تكاليف الشحنة ${shipment?.number ?? cost.shipmentId} للمراجعة`,
  });
  return next;
}

/** Reviewer returns a submitted worksheet to draft with a note. */
export function returnImportCostForRevision(
  id: string,
  note: string,
): ImportCostRecord {
  ensureHydrated();
  const cost = getImportCostById(id);
  if (!cost) throw new ImportCostError("cost-not-found");
  if (cost.allocatedAt) throw new ImportCostError("already-allocated");
  if (!cost.submittedAt) throw new ImportCostError("not-submitted");
  const trimmed = note.trim();
  if (!trimmed) throw new ImportCostError("note-required");
  const next = withEvent(
    { ...cost, submittedAt: null, returnNote: trimmed, updatedAt: nowIso() },
    "returned",
    { note: trimmed },
  );
  replaceRecord(next);
  const shipment = getImportShipmentById(cost.shipmentId);
  safeLog({
    entityType: "import-cost",
    entityId: id,
    action: "return",
    summaryEn: `Returned import costs for shipment ${shipment?.number ?? cost.shipmentId}: ${trimmed}`,
    summaryAr: `إعادة تكاليف الشحنة ${shipment?.number ?? cost.shipmentId} للتعديل: ${trimmed}`,
  });
  return next;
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
  // D11: approval follows review. The UI offers Approve only on a submitted
  // worksheet; the store now enforces the same rule.
  if (!cost.submittedAt) throw new ImportCostError("not-submitted");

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
  const updated = withEvent(
    normalize({
      ...cost,
      allocatedAt: now,
      allocationTotalCharges: Math.round(preview.totalCharges * 100) / 100,
      allocationTotalAllocated: Math.round(preview.totalAllocated * 100) / 100,
      allocationSnapshot: preview.lines,
      updatedAt: now,
    }),
    "approved",
    { totalCharges: preview.totalCharges, method: cost.allocationMethod },
  );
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
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    allocateImportCosts(shipmentId);
    return applyImportCostsToCatalog(shipmentId);
  });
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
      shipmentNumber: shipment.number,
      importCostId: cost.id,
      originalUnitCostUsd: line.unitCost,
    });
  }

  const now = nowIso();
  const updated = withEvent(
    normalize({
      ...cost,
      catalogCostAppliedAt: now,
      updatedAt: now,
    }),
    "catalog_applied",
  );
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

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
