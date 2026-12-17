"use client";

import { useSyncExternalStore } from "react";

import {
  scheduleStoreEmit,
  getBrowserLocalStorage,
  nowIso,
  isStorageKeyWriteBlocked,
  quarantineStoredPayload,
} from "@/lib/browser-entity-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { logClientActivity } from "@/lib/log-client-activity";
import { getItemById } from "@/lib/items-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import type { WarehouseStockBalance } from "@/types/warehouse";
import { registerStorageReloader } from "@/lib/storage-transaction";

export const INVENTORY_STOCK_STORAGE_KEY = "azzam-marine:warehouse-stock:v1";
const STORAGE_KEY = INVENTORY_STOCK_STORAGE_KEY;

export type StockMovementType =
  | "receipt"
  | "issue"
  | "transfer_out"
  | "transfer_in"
  | "adjustment";

export interface StockMovement {
  id: string;
  type: StockMovementType;
  warehouseId: string;
  toWarehouseId?: string;
  itemId: string;
  qty: number;
  reason: string;
  referenceType?: string;
  referenceId?: string;
  /** Optional source line (e.g. stocktaking line id). */
  referenceLineId?: string;
  /** Client-side idempotency key; duplicate ops return without re-posting. */
  operationId?: string;
  /**
   * Sign of the movement, stamped at write time by receiveStock ("in") and
   * issueStock ("out"). Older rows may lack it — use `movementDirection`.
   */
  direction?: StockMovementDirection;
  createdAt: string;
}

export type StockMovementDirection = "in" | "out";

/**
 * Definite sign of a movement, or null when an old unsigned adjustment carries
 * no reliable signal. Never guesses from free-text wording.
 */
export function movementDirection(
  m: Pick<StockMovement, "type"> &
    Partial<Pick<StockMovement, "direction" | "referenceType" | "reason">>,
): StockMovementDirection | null {
  if (m.direction === "in" || m.direction === "out") return m.direction;
  if (m.type === "receipt" || m.type === "transfer_in") return "in";
  if (m.type === "issue" || m.type === "transfer_out") return "out";
  const ref = (m.referenceType ?? "").toLowerCase();
  if (ref === "goods-receipt-reversal" || ref.endsWith("-down")) return "out";
  if (ref.endsWith("-up")) return "in";
  const diff = /diff=([+-]?)\s*(\d+(?:\.\d+)?)/.exec(m.reason ?? "");
  if (diff && Number(diff[2]) !== 0) return diff[1] === "-" ? "out" : "in";
  return null;
}

type Listener = () => void;
const listeners = new Set<Listener>();

let balances: readonly WarehouseStockBalance[] = [];
let movements: readonly StockMovement[] = [];
let hydrated = false;
let hydrateScheduled = false;

export interface PersistedStock {
  balances: WarehouseStockBalance[];
  movements: StockMovement[];
}

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isBalance(value: unknown): value is WarehouseStockBalance {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<WarehouseStockBalance>;
  return (
    typeof r.warehouseId === "string" &&
    typeof r.itemId === "string" &&
    typeof r.qty === "number"
  );
}

function isMovement(value: unknown): value is StockMovement {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<StockMovement>;
  return (
    typeof r.id === "string" &&
    typeof r.type === "string" &&
    typeof r.warehouseId === "string" &&
    typeof r.itemId === "string" &&
    typeof r.qty === "number"
  );
}

/** Four decimal places — enough for liters and pieces, avoids binary drift. */
function roundStockQty(qty: number): number {
  if (!Number.isFinite(qty)) return 0;
  return Math.round(qty * 10000) / 10000;
}

function normalizeBalance(b: WarehouseStockBalance): WarehouseStockBalance {
  return {
    warehouseId: b.warehouseId,
    itemId: b.itemId,
    qty: roundStockQty(b.qty),
    updatedAt: b.updatedAt || nowIso(),
  };
}

function normalizeMovement(m: StockMovement): StockMovement {
  return {
    ...m,
    reason: m.reason ?? "",
    qty: roundStockQty(m.qty),
    createdAt: m.createdAt || nowIso(),
    referenceLineId: m.referenceLineId?.trim() || undefined,
    direction:
      m.direction === "in" || m.direction === "out" ? m.direction : undefined,
  };
}

function persist() {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  // Unreadable ledger that could not be preserved: never overwrite it (AM-09).
  if (isStorageKeyWriteBlocked(STORAGE_KEY)) return;
  try {
    const payload: { version: 1 } & PersistedStock = {
      version: 1,
      balances: balances.map(normalizeBalance),
      movements: movements.map(normalizeMovement),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    announceEntityWrite(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function readPersistedStock(): {
  balances: WarehouseStockBalance[];
  movements: StockMovement[];
} | null {
  const storage = getBrowserLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { balances: [], movements: [] };
    const parsed = JSON.parse(raw) as PersistedStock & { version?: number };
    if (parsed?.version !== 1) {
      quarantineStoredPayload(storage, STORAGE_KEY, raw, "unsupported-version");
      return { balances: [], movements: [] };
    }
    const rawBalances = Array.isArray(parsed.balances) ? parsed.balances : [];
    const rawMovements = Array.isArray(parsed.movements) ? parsed.movements : [];
    const balancesOk = rawBalances.filter(isBalance);
    const movementsOk = rawMovements.filter(isMovement);
    if (
      balancesOk.length !== rawBalances.length ||
      movementsOk.length !== rawMovements.length ||
      (parsed.balances != null && !Array.isArray(parsed.balances)) ||
      (parsed.movements != null && !Array.isArray(parsed.movements))
    ) {
      quarantineStoredPayload(storage, STORAGE_KEY, raw, "invalid-records");
    }
    return {
      balances: balancesOk.map(normalizeBalance),
      movements: movementsOk.map(normalizeMovement),
    };
  } catch {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) quarantineStoredPayload(storage, STORAGE_KEY, raw, "unparseable");
    return { balances: [], movements: [] };
  }
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const next = readPersistedStock();
  if (!next) return;
  // An empty ledger stays empty: demo stock loads only on request and is
  // posted as receipt movements (Settings → Demo data).
  balances = next.balances;
  movements = next.movements;
}

/** Re-read localStorage after another tab wrote — not a server sync. */
export function reloadInventoryStockFromStorage(): void {
  if (!canUseBrowserStorage()) return;
  hydrated = true;
  hydrateScheduled = true;
  const next = readPersistedStock();
  if (!next) return;
  balances = next.balances;
  movements = next.movements;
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
  return () => {
    listeners.delete(listener);
  };
}

const EMPTY_BALANCES: readonly WarehouseStockBalance[] = [];
const EMPTY_MOVEMENTS: readonly StockMovement[] = [];

export function useWarehouseStock(): readonly WarehouseStockBalance[] {
  return useSyncExternalStore(subscribe, () => balances, () => EMPTY_BALANCES);
}

export function useStockMovements(): readonly StockMovement[] {
  return useSyncExternalStore(subscribe, () => movements, () => EMPTY_MOVEMENTS);
}

export function listStockBalances(): readonly WarehouseStockBalance[] {
  ensureHydrated();
  return balances;
}

export function listStockMovements(): readonly StockMovement[] {
  ensureHydrated();
  return movements;
}

// Per-item indexes, rebuilt when `balances` / `movements` is replaced (they are
// never mutated in place). Item lists call these once per row: without the
// index each call scanned every balance — O(items × balances) per render.
let balancesIndexFor: readonly WarehouseStockBalance[] | null = null;
let balancesByItem = new Map<string, WarehouseStockBalance[]>();
let movementsIndexFor: readonly StockMovement[] | null = null;
let itemsWithMovements = new Set<string>();

function itemBalances(itemId: string): readonly WarehouseStockBalance[] | undefined {
  ensureHydrated();
  if (balancesIndexFor !== balances) {
    balancesByItem = new Map();
    for (const b of balances) {
      const rows = balancesByItem.get(b.itemId);
      if (rows) rows.push(b);
      else balancesByItem.set(b.itemId, [b]);
    }
    balancesIndexFor = balances;
  }
  return balancesByItem.get(itemId);
}

export function getStockQty(warehouseId: string, itemId: string): number {
  return (
    itemBalances(itemId)?.find((b) => b.warehouseId === warehouseId)?.qty ?? 0
  );
}

/**
 * Sum of warehouse balances for an item, or `null` when no balance rows exist
 * Callers must treat null as operational zero, not as CatalogItem.qtyOnHand.
 */
export function sumStockQtyForItem(itemId: string): number | null {
  const rows = itemBalances(itemId);
  if (!rows) return null;
  return rows.reduce((sum, b) => sum + b.qty, 0);
}

/** True when the item has any balance row (including qty 0). */
export function itemHasStockBalanceRows(itemId: string): boolean {
  return itemBalances(itemId) !== undefined;
}

/** True when the item appears on any stock movement in the ledger. */
export function itemHasStockMovements(itemId: string): boolean {
  ensureHydrated();
  if (movementsIndexFor !== movements) {
    itemsWithMovements = new Set(movements.map((m) => m.itemId));
    movementsIndexFor = movements;
  }
  return itemsWithMovements.has(itemId);
}

/**
 * Inventory history that should block hard-delete of a catalog item /
 * spare overlay (balances and/or movement ledger).
 */
export function itemHasInventoryHistory(itemId: string): {
  hasBalances: boolean;
  hasMovements: boolean;
} {
  return {
    hasBalances: itemHasStockBalanceRows(itemId),
    hasMovements: itemHasStockMovements(itemId),
  };
}

export class StockError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "StockError";
  }
}

export function findMovementByOperationId(
  operationId: string,
): StockMovement | undefined {
  ensureHydrated();
  if (!operationId.trim()) return undefined;
  return movements.find((m) => m.operationId === operationId);
}

/** Snapshot for browser-local rollback (e.g. goods receipt). Not a DB transaction. */
export function captureInventoryStockState(): PersistedStock {
  ensureHydrated();
  return {
    balances: balances.map(normalizeBalance),
    movements: movements.map(normalizeMovement),
  };
}

export function restoreInventoryStockState(state: PersistedStock): void {
  ensureHydrated();
  balances = (state.balances ?? []).map(normalizeBalance);
  movements = (state.movements ?? []).map(normalizeMovement);
  persist();
  emit();
}

function assertPositiveQty(qty: number) {
  if (!Number.isFinite(qty) || roundStockQty(qty) <= 0) {
    throw new StockError("invalid-qty");
  }
}

function assertActiveWarehouse(warehouseId: string) {
  const wh = getWarehouseById(warehouseId);
  if (!wh) throw new StockError("unknown-warehouse");
  if (wh.status !== "active") throw new StockError("inactive-warehouse");
  return wh;
}

function assertStockableItem(itemId: string) {
  const item = getItemById(itemId);
  if (!item) throw new StockError("unknown-item");
  if (item.status !== "active") throw new StockError("inactive-item");
  return item;
}

function setBalance(warehouseId: string, itemId: string, qty: number) {
  const stamp = nowIso();
  const idx = balances.findIndex(
    (b) => b.warehouseId === warehouseId && b.itemId === itemId,
  );
  if (idx === -1) {
    balances = [
      ...balances,
      normalizeBalance({ warehouseId, itemId, qty, updatedAt: stamp }),
    ];
  } else {
    balances = balances.map((b, i) =>
      i === idx ? normalizeBalance({ ...b, qty, updatedAt: stamp }) : b,
    );
  }
}

function pushMovement(
  movement: Omit<StockMovement, "id" | "createdAt">,
): StockMovement {
  const record: StockMovement = {
    ...movement,
    id: `stm-${movements.length + 1}-${Date.now().toString(36)}`,
    createdAt: nowIso(),
  };
  movements = [record, ...movements];
  return record;
}

function logStockMutation(input: {
  action: string;
  itemId: string;
  summaryEn: string;
  summaryAr: string;
}) {
  logClientActivity({
    entityType: "stock",
    entityId: input.itemId,
    action: input.action,
    summaryEn: input.summaryEn,
    summaryAr: input.summaryAr,
  });
}

export type ReceiveStockInput = {
  warehouseId: string;
  itemId: string;
  qty: number;
  reason?: string;
  referenceType?: string;
  referenceId?: string;
  referenceLineId?: string;
  type?: StockMovementType;
  operationId?: string;
  /** When true, caller logs activity (e.g. atomic transfer). */
  skipActivity?: boolean;
  toWarehouseId?: string;
};

/** Increase stock (receipt / transfer in / positive adjustment). */
export function receiveStock(input: ReceiveStockInput): StockMovement {
  ensureHydrated();
  if (input.operationId) {
    const existing = findMovementByOperationId(input.operationId);
    if (existing) return existing;
  }
  assertActiveWarehouse(input.warehouseId);
  assertStockableItem(input.itemId);
  const qty = roundStockQty(input.qty);
  assertPositiveQty(qty);

  const type = input.type ?? "receipt";
  const next = getStockQty(input.warehouseId, input.itemId) + qty;
  setBalance(input.warehouseId, input.itemId, next);
  const movement = pushMovement({
    type,
    direction: "in",
    warehouseId: input.warehouseId,
    toWarehouseId: input.toWarehouseId,
    itemId: input.itemId,
    qty,
    reason: input.reason ?? "",
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    referenceLineId: input.referenceLineId,
    operationId: input.operationId,
  });
  persist();
  emit();
  if (!input.skipActivity) {
    const action =
      type === "adjustment"
        ? "adjust"
        : type === "transfer_in"
          ? "transfer"
          : "receive";
    logStockMutation({
      action,
      itemId: input.itemId,
      summaryEn: `Stock ${type}: +${qty} at warehouse ${input.warehouseId}`,
      summaryAr: `مخزون ${type}: +${qty} في المخزن ${input.warehouseId}`,
    });
  }
  return movement;
}

export type IssueStockInput = {
  warehouseId: string;
  itemId: string;
  qty: number;
  reason?: string;
  referenceType?: string;
  referenceId?: string;
  referenceLineId?: string;
  type?: StockMovementType;
  allowNegative?: boolean;
  operationId?: string;
  skipActivity?: boolean;
  toWarehouseId?: string;
};

/** Decrease stock (issue / transfer out / negative adjustment). */
export function issueStock(input: IssueStockInput): StockMovement {
  ensureHydrated();
  if (input.operationId) {
    const existing = findMovementByOperationId(input.operationId);
    if (existing) return existing;
  }
  assertActiveWarehouse(input.warehouseId);
  assertStockableItem(input.itemId);
  const qty = roundStockQty(input.qty);
  assertPositiveQty(qty);

  const current = getStockQty(input.warehouseId, input.itemId);
  if (!input.allowNegative && current < qty) {
    throw new StockError("insufficient-stock");
  }
  const type = input.type ?? "issue";
  setBalance(input.warehouseId, input.itemId, current - qty);
  const movement = pushMovement({
    type,
    direction: "out",
    warehouseId: input.warehouseId,
    toWarehouseId: input.toWarehouseId,
    itemId: input.itemId,
    qty,
    reason: input.reason ?? "",
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    referenceLineId: input.referenceLineId,
    operationId: input.operationId,
  });
  persist();
  emit();
  if (!input.skipActivity) {
    const action =
      type === "adjustment"
        ? "adjust"
        : type === "transfer_out"
          ? "transfer"
          : "issue";
    logStockMutation({
      action,
      itemId: input.itemId,
      summaryEn: `Stock ${type}: -${qty} from warehouse ${input.warehouseId}`,
      summaryAr: `مخزون ${type}: -${qty} من المخزن ${input.warehouseId}`,
    });
  }
  return movement;
}

export type TransferStockInput = {
  fromWarehouseId: string;
  toWarehouseId: string;
  itemId: string;
  qty: number;
  reason?: string;
  referenceType?: string;
  referenceId?: string;
  operationId?: string;
  /** When true, caller owns activity (e.g. batch with snapshot restore). */
  skipActivity?: boolean;
};

/**
 * Atomic browser-local transfer: both balances + both movements commit together
 * in one persist. Not a server transaction — concurrent tabs can still race.
 */
export type OpeningBalanceInput = {
  warehouseId: string;
  itemId: string;
  qty: number;
  /** Optional unit cost note — stored in reason metadata only (no cost ledger). */
  unitCost?: number;
  notes?: string;
  asOfDate?: string;
};

/**
 * Opening balance receipt — one per warehouse+item via stable operationId.
 * Duplicate calls return the existing movement without changing qty again.
 */
export function postOpeningBalance(input: OpeningBalanceInput): StockMovement {
  ensureHydrated();
  assertActiveWarehouse(input.warehouseId);
  assertStockableItem(input.itemId);
  assertPositiveQty(input.qty);

  const operationId = `opening:${input.warehouseId}:${input.itemId}`;
  const existing = findMovementByOperationId(operationId);
  if (existing) {
    throw new StockError("opening-already-posted");
  }

  const costNote =
    input.unitCost != null && Number.isFinite(input.unitCost)
      ? ` unitCost=${input.unitCost}`
      : "";
  const dateNote = input.asOfDate?.trim() ? ` asOf=${input.asOfDate.trim()}` : "";
  const notes = (input.notes ?? "").trim();

  return receiveStock({
    warehouseId: input.warehouseId,
    itemId: input.itemId,
    qty: input.qty,
    type: "receipt",
    reason: `opening-balance${costNote}${dateNote}${notes ? ` — ${notes}` : ""}`,
    referenceType: "opening-balance",
    referenceId: operationId,
    operationId,
  });
}

/** True when an opening-balance movement exists for the warehouse+item pair. */
export function hasOpeningBalance(
  warehouseId: string,
  itemId: string,
): boolean {
  ensureHydrated();
  return Boolean(
    findMovementByOperationId(`opening:${warehouseId}:${itemId}`),
  );
}

export function transferStock(input: TransferStockInput): {
  out: StockMovement;
  in: StockMovement;
} {
  ensureHydrated();
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new StockError("same-warehouse");
  }
  const outOp = input.operationId
    ? `${input.operationId}:out`
    : undefined;
  const inOp = input.operationId ? `${input.operationId}:in` : undefined;
  if (outOp && inOp) {
    const existingOut = findMovementByOperationId(outOp);
    const existingIn = findMovementByOperationId(inOp);
    if (existingOut && existingIn) {
      return { out: existingOut, in: existingIn };
    }
  }

  assertActiveWarehouse(input.fromWarehouseId);
  assertActiveWarehouse(input.toWarehouseId);
  assertStockableItem(input.itemId);
  const qty = roundStockQty(input.qty);
  assertPositiveQty(qty);

  const fromQty = getStockQty(input.fromWarehouseId, input.itemId);
  if (fromQty < qty) {
    throw new StockError("insufficient-stock");
  }

  const toQty = getStockQty(input.toWarehouseId, input.itemId);
  setBalance(input.fromWarehouseId, input.itemId, fromQty - qty);
  setBalance(input.toWarehouseId, input.itemId, toQty + qty);

  const out = pushMovement({
    type: "transfer_out",
    direction: "out",
    warehouseId: input.fromWarehouseId,
    toWarehouseId: input.toWarehouseId,
    itemId: input.itemId,
    qty,
    reason: input.reason ?? "",
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    operationId: outOp,
  });
  const inbound = pushMovement({
    type: "transfer_in",
    direction: "in",
    warehouseId: input.toWarehouseId,
    itemId: input.itemId,
    qty,
    reason: input.reason ?? "",
    referenceType: input.referenceType,
    referenceId: input.referenceId,
    operationId: inOp,
  });

  persist();
  emit();
  if (!input.skipActivity) {
    logStockMutation({
      action: "transfer",
      itemId: input.itemId,
      summaryEn: `Transferred ${qty} from ${input.fromWarehouseId} to ${input.toWarehouseId}`,
      summaryAr: `تحويل ${qty} من ${input.fromWarehouseId} إلى ${input.toWarehouseId}`,
    });
  }
  return { out, in: inbound };
}

export type TransferBatchLine = {
  itemId: string;
  qty: number;
};

export type TransferStockBatchInput = {
  fromWarehouseId: string;
  toWarehouseId: string;
  lines: readonly TransferBatchLine[];
  reason?: string;
  referenceType?: string;
  referenceId?: string;
  /** Shared batch id — each line uses `${operationId}:${itemId}`. */
  operationId: string;
};

/**
 * Multi-line transfer with snapshot/restore. One persist after all lines.
 * Frontend-local — not server ACID.
 */
export function transferStockBatch(input: TransferStockBatchInput): Array<{
  out: StockMovement;
  in: StockMovement;
}> {
  ensureHydrated();
  if (input.fromWarehouseId === input.toWarehouseId) {
    throw new StockError("same-warehouse");
  }
  if (!input.operationId.trim()) throw new StockError("invalid-operation");
  if (!input.lines.length) throw new StockError("no-lines");

  const seen = new Set<string>();
  for (const line of input.lines) {
    if (seen.has(line.itemId)) throw new StockError("duplicate-item");
    seen.add(line.itemId);
    assertPositiveQty(line.qty);
  }

  assertActiveWarehouse(input.fromWarehouseId);
  assertActiveWarehouse(input.toWarehouseId);

  // Idempotent: if every line already posted, return existing pairs.
  const existingPairs: Array<{ out: StockMovement; in: StockMovement }> = [];
  let allExist = true;
  for (const line of input.lines) {
    const base = `${input.operationId}:${line.itemId}`;
    const existingOut = findMovementByOperationId(`${base}:out`);
    const existingIn = findMovementByOperationId(`${base}:in`);
    if (existingOut && existingIn) {
      existingPairs.push({ out: existingOut, in: existingIn });
    } else {
      allExist = false;
      break;
    }
  }
  if (allExist && existingPairs.length === input.lines.length) {
    return existingPairs;
  }

  const snapshot = captureInventoryStockState();
  const results: Array<{ out: StockMovement; in: StockMovement }> = [];
  try {
    for (const line of input.lines) {
      assertStockableItem(line.itemId);
      const fromQty = getStockQty(input.fromWarehouseId, line.itemId);
      if (fromQty < roundStockQty(line.qty)) {
        throw new StockError("insufficient-stock");
      }
      const pair = transferStock({
        fromWarehouseId: input.fromWarehouseId,
        toWarehouseId: input.toWarehouseId,
        itemId: line.itemId,
        qty: line.qty,
        reason: input.reason,
        referenceType: input.referenceType ?? "transfer-batch",
        referenceId: input.referenceId ?? input.operationId,
        operationId: `${input.operationId}:${line.itemId}`,
        skipActivity: true,
      });
      results.push(pair);
    }
  } catch (err) {
    restoreInventoryStockState(snapshot);
    throw err;
  }
  try {
    logStockMutation({
      action: "transfer",
      itemId: input.lines[0]!.itemId,
      summaryEn: `Batch transfer ${input.lines.length} line(s) ${input.fromWarehouseId} → ${input.toWarehouseId}`,
      summaryAr: `تحويل دفعة ${input.lines.length} بند/بنود ${input.fromWarehouseId} → ${input.toWarehouseId}`,
    });
  } catch {
    /* ignore */
  }
  return results;
}

/** Reference type stamped on demo-mode stock receipts. */
export const DEMO_STOCK_REFERENCE_TYPE = "demo-opening";

export function isDemoStockMovement(movement: StockMovement): boolean {
  return movement.referenceType === DEMO_STOCK_REFERENCE_TYPE;
}

/** A balance seeded by an older build (no movement), with its seeded qty. */
export type LegacyStockSeedRow = {
  warehouseId: string;
  itemId: string;
  qty: number;
};

const stockPairKey = (w: string, i: string) => `${w}::${i}`;

/** Pairs that have at least one non-demo movement (either side of a transfer). */
function pairsWithRealHistory(): Set<string> {
  return new Set(
    movements
      .filter((m) => !isDemoStockMovement(m))
      .flatMap((m) =>
        m.toWarehouseId
          ? [stockPairKey(m.warehouseId, m.itemId), stockPairKey(m.toWarehouseId, m.itemId)]
          : [stockPairKey(m.warehouseId, m.itemId)],
      ),
  );
}

/**
 * Demo quantity to take out of each balance: demo receipts plus, for legacy
 * seeded rows that later got real movements, the known seeded quantity
 * (Codex P1 — the seed is not in the ledger, so keeping it inflates stock).
 * Legacy rows without real history are dropped whole and are not listed.
 */
function demoQtyToRemove(
  legacyRows: ReadonlyArray<LegacyStockSeedRow>,
  withHistory: Set<string>,
): Map<string, number> {
  const delta = new Map<string, number>();
  for (const m of movements) {
    if (!isDemoStockMovement(m)) continue;
    const k = stockPairKey(m.warehouseId, m.itemId);
    delta.set(k, (delta.get(k) ?? 0) + m.qty);
  }
  for (const row of legacyRows) {
    const k = stockPairKey(row.warehouseId, row.itemId);
    if (!withHistory.has(k)) continue;
    delta.set(k, (delta.get(k) ?? 0) + row.qty);
  }
  return delta;
}

/**
 * Warehouse/item pairs where removing demo stock (demo receipts and legacy
 * seeded quantities) would push the balance below zero, i.e. real issues
 * consumed demo stock. Empty = safe to remove.
 */
export function demoStockRemovalConflicts(
  legacyRows: ReadonlyArray<LegacyStockSeedRow> = [],
): string[] {
  ensureHydrated();
  const delta = demoQtyToRemove(legacyRows, pairsWithRealHistory());
  const conflicts: string[] = [];
  for (const b of balances) {
    const d = delta.get(stockPairKey(b.warehouseId, b.itemId));
    if (d != null && b.qty - d < -0.0001) conflicts.push(`${b.warehouseId}/${b.itemId}`);
  }
  return conflicts;
}

/**
 * Reverses demo stock receipts (movement + balance). For browsers seeded by
 * older builds, `legacyRows` balances with no real movement are dropped and
 * those with real movements lose exactly the seeded quantity. Callers must
 * check `demoStockRemovalConflicts(legacyRows)` first. Returns rows changed.
 */
export function removeDemoStock(
  legacyRows: ReadonlyArray<LegacyStockSeedRow> = [],
): number {
  ensureHydrated();
  const demo = movements.filter(isDemoStockMovement);
  const remaining = movements.filter((m) => !isDemoStockMovement(m));
  const withHistory = pairsWithRealHistory();
  const qtyDelta = demoQtyToRemove(legacyRows, withHistory);
  const legacy = new Set(legacyRows.map((r) => stockPairKey(r.warehouseId, r.itemId)));
  let changed = demo.length;
  const nextBalances: WarehouseStockBalance[] = [];
  for (const b of balances) {
    const k = stockPairKey(b.warehouseId, b.itemId);
    if (legacy.has(k) && !withHistory.has(k)) {
      changed += 1;
      continue;
    }
    const delta = qtyDelta.get(k) ?? 0;
    if (delta === 0) {
      nextBalances.push(b);
      continue;
    }
    if (legacy.has(k)) changed += 1;
    const qty = roundStockQty(Math.max(0, b.qty - delta));
    if (qty === 0 && !withHistory.has(k)) continue;
    nextBalances.push({ ...b, qty, updatedAt: nowIso() });
  }
  if (changed === 0) return 0;
  balances = nextBalances;
  movements = remaining;
  persist();
  emit();
  return changed;
}

export function __resetInventoryStockStoreForTests(
  seed?: PersistedStock,
): void {
  balances = (seed?.balances ?? []).map(normalizeBalance);
  movements = (seed?.movements ?? []).map(normalizeMovement);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    persist();
  }
  emit();
}

registerStorageReloader(INVENTORY_STOCK_STORAGE_KEY, reloadInventoryStockFromStorage); // AM-52
