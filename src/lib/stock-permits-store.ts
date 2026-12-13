"use client";

/**
 * Goods issue / receipt permits — إذن صرف بضاعة / إذن استلام بضاعة
 * (Annex 03 D-04 · DEC-TA3-D04 = legacy parity).
 *
 * A numbered, printable multi-line document. Posted on save: each line issues
 * (or receives) stock in one warehouse through the inventory ledger with
 * `referenceType: "stock-permit"`. Void reverses every line once. All lines
 * commit together or not at all (storage transaction). Browser-local, not
 * multi-user ACID.
 */

import { useSyncExternalStore } from "react";

import { currentActivityActor } from "@/lib/activity-actor";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { getStockQty, issueStock, receiveStock, StockError } from "@/lib/inventory-stock-store";
import { getItemById } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { runStorageTransaction } from "@/lib/storage-transaction";
import { getWarehouseById } from "@/lib/warehouses-store";
import type { StockPermitFormValues, StockPermitLine, StockPermitRecord, StockPermitType } from "@/types/stock-permit";

export const STOCK_PERMITS_STORAGE_KEY = "azzam-marine:stock-permits:v1";

export class StockPermitError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "StockPermitError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let permits: readonly StockPermitRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isPermit(value: unknown): value is StockPermitRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<StockPermitRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

const roundQty = (n: number) => Math.round(n * 1000) / 1000;

function normalize(raw: StockPermitRecord): StockPermitRecord {
  return {
    ...raw,
    number: raw.number.trim(),
    type: raw.type === "receive" ? "receive" : "issue",
    warehouseId: raw.warehouseId?.trim() ?? "",
    documentDate: raw.documentDate || todayIsoDate(),
    party: raw.party?.trim() ?? "",
    reference: raw.reference?.trim() ?? "",
    notes: raw.notes?.trim() ?? "",
    lines: (raw.lines ?? []).map((l) => ({
      itemId: l.itemId,
      itemCode: l.itemCode ?? "",
      nameEn: l.nameEn ?? "",
      nameAr: l.nameAr ?? "",
      qty: Math.max(0, Number(l.qty) || 0),
    })),
    status: raw.status === "void" ? "void" : "posted",
    userId: raw.userId ?? "",
    userNameEn: raw.userNameEn ?? "",
    userNameAr: raw.userNameAr ?? "",
    postedAt: raw.postedAt || raw.createdAt || nowIso(),
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

/** Save `next`, then adopt it in memory — a failed save leaves memory untouched. */
function commit(next: readonly StockPermitRecord[]) {
  const result = saveJsonRecords(STOCK_PERMITS_STORAGE_KEY, next, normalize);
  if (!result.ok) throw new StockPermitError("persist-failed");
  permits = next;
  announceEntityWrite(STOCK_PERMITS_STORAGE_KEY);
}

function readStored() {
  permits = loadJsonRecords(STOCK_PERMITS_STORAGE_KEY, isPermit, normalize) ?? [];
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  readStored();
}

export function reloadStockPermitsFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  readStored();
  emit();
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

const EMPTY: readonly StockPermitRecord[] = [];

export function useStockPermits(): readonly StockPermitRecord[] {
  return useSyncExternalStore(subscribe, () => permits, () => EMPTY);
}

export function listStockPermits(): readonly StockPermitRecord[] {
  ensureHydrated();
  return permits;
}

export function getStockPermitById(id: string): StockPermitRecord | undefined {
  ensureHydrated();
  return permits.find((p) => p.id === id || p.number === id);
}

export function stockPermitTotalQty(p: Pick<StockPermitRecord, "lines">): number {
  return roundQty(p.lines.reduce((s, l) => s + l.qty, 0));
}

const PREFIX: Record<StockPermitType, string> = { issue: "ISS", receive: "RCV" };

function stockCode(err: unknown): never {
  if (err instanceof StockError) throw new StockPermitError(err.code);
  throw err;
}

function log(entityId: string, action: string, summaryEn: string, summaryAr: string) {
  try {
    logClientActivity({ entityType: "stock-permit", entityId, action, summaryEn, summaryAr });
  } catch {
    /* activity is best-effort */
  }
}

function parseLines(values: StockPermitFormValues): StockPermitLine[] {
  const merged = new Map<string, number>();
  for (const raw of values.lines) {
    const itemId = raw.itemId.trim();
    if (!itemId) continue;
    const qty = Number(raw.qty);
    if (!Number.isFinite(qty) || qty <= 0) throw new StockPermitError("invalid-qty");
    merged.set(itemId, roundQty((merged.get(itemId) ?? 0) + qty));
  }
  if (merged.size === 0) throw new StockPermitError("no-lines");
  return [...merged].map(([itemId, qty]) => {
    const item = getItemById(itemId);
    if (!item) throw new StockPermitError("unknown-item");
    return { itemId, itemCode: item.itemCode, nameEn: item.nameEn, nameAr: item.nameAr, qty };
  });
}

/** Validate and post at once: every line moves stock, or none does. */
export function createStockPermit(values: StockPermitFormValues): StockPermitRecord {
  ensureHydrated();
  const wh = getWarehouseById(values.warehouseId);
  if (!wh) throw new StockPermitError("warehouse-required");
  if (wh.status !== "active") throw new StockPermitError("warehouse-inactive");
  const type: StockPermitType = values.type === "receive" ? "receive" : "issue";
  const lines = parseLines(values);
  if (type === "issue") {
    for (const l of lines) {
      if (getStockQty(wh.id, l.itemId) + 1e-9 < l.qty) throw new StockPermitError("insufficient-stock");
    }
  }
  return runStorageTransaction(() => {
    const now = nowIso();
    const actor = currentActivityActor();
    const id = generatePrefixedId("spm", permits.map((p) => p.id));
    const number = generatePrefixedId(
      PREFIX[type],
      permits.filter((p) => p.type === type).map((p) => p.number),
      4,
    );
    const record = normalize({
      id,
      number,
      type,
      warehouseId: wh.id,
      documentDate: values.documentDate || todayIsoDate(),
      party: values.party,
      reference: values.reference,
      notes: values.notes,
      lines,
      status: "posted",
      userId: actor.userId,
      userNameEn: actor.nameEn,
      userNameAr: actor.nameAr,
      postedAt: now,
      voidedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    try {
      lines.forEach((l, i) => {
        const input = {
          warehouseId: wh.id,
          itemId: l.itemId,
          qty: l.qty,
          reason: `${type === "issue" ? "Goods issue permit" : "Goods receipt permit"} ${number}`,
          referenceType: "stock-permit",
          referenceId: id,
          operationId: `stock-permit:${id}:${i}`,
          skipActivity: true,
        };
        if (type === "issue") issueStock({ ...input, type: "issue" });
        else receiveStock({ ...input, type: "receipt" });
      });
    } catch (err) {
      stockCode(err);
    }
    commit([record, ...permits]);
    emit();
    const qty = stockPermitTotalQty(record);
    log(
      record.id,
      "post",
      `${type === "issue" ? "Goods issue permit" : "Goods receipt permit"} ${number}: ${lines.length} lines, qty ${qty} · ${wh.code}`,
      `${type === "issue" ? "إذن صرف بضاعة" : "إذن استلام بضاعة"} ${number}: ${lines.length} أصناف، كمية ${qty} · ${wh.code}`,
    );
    return record;
  });
}

/** Lines that can't be reversed because the stock was already used (receive permits). */
export function stockPermitVoidShortLines(p: StockPermitRecord): StockPermitLine[] {
  if (p.status !== "posted" || p.type !== "receive") return [];
  return p.lines.filter((l) => getStockQty(p.warehouseId, l.itemId) + 1e-9 < l.qty);
}

/** Reverse every line once. */
export function voidStockPermit(id: string): StockPermitRecord {
  ensureHydrated();
  const found = getStockPermitById(id);
  if (!found) throw new StockPermitError("not-found");
  if (found.status === "void") return found;
  if (stockPermitVoidShortLines(found).length > 0) throw new StockPermitError("insufficient-stock");
  return runStorageTransaction(() => {
    try {
      found.lines.forEach((l, i) => {
        const input = {
          warehouseId: found.warehouseId,
          itemId: l.itemId,
          qty: l.qty,
          reason: `Void ${found.number}`,
          referenceType: "stock-permit-void",
          referenceId: found.id,
          operationId: `stock-permit:${found.id}:void:${i}`,
          skipActivity: true,
        };
        if (found.type === "issue") receiveStock({ ...input, type: "receipt" });
        else issueStock({ ...input, type: "issue" });
      });
    } catch (err) {
      stockCode(err);
    }
    const now = nowIso();
    const voided = normalize({ ...found, status: "void", voidedAt: now, updatedAt: now });
    commit(permits.map((p) => (p.id === found.id ? voided : p)));
    emit();
    log(found.id, "void", `Voided ${found.number}`, `إلغاء ${found.number}`);
    return voided;
  });
}

export function exportStockPermitsCsv(rows: readonly StockPermitRecord[], warehouseLabel: (id: string) => string): string {
  const head = ["Number", "Type", "Date", "Warehouse", "Party", "Reference", "Item code", "Item", "Qty", "Status", "User"];
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.flatMap((p) =>
    p.lines.map((l) =>
      [p.number, p.type, p.documentDate, warehouseLabel(p.warehouseId), p.party, p.reference, l.itemCode, l.nameEn, l.qty, p.status, p.userNameEn]
        .map(esc)
        .join(","),
    ),
  );
  return [head.join(","), ...lines].join("\n");
}

export function __resetStockPermitsStoreForTests(rows: readonly StockPermitRecord[] = []): void {
  permits = rows.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
}
