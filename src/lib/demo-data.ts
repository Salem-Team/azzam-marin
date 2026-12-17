"use client";

/**
 * Demo data (Settings → Backup → Demo data). Frontend-local only.
 *
 * Isolation model: demo data lives in its own storage workspace
 * (`storage-workspace.ts`). Entering the demo workspace never reads or writes
 * a real key; exiting deletes only demo-workspace keys and demo IndexedDB
 * databases. Real records, real balances and real reports are therefore never
 * mixed with demo records. Anything entered while in the demo workspace is
 * demo data and is discarded on exit.
 *
 * Legacy cleanup: builds ≤ 0.7.32 wrote demo records (`si-ref-*`,
 * `ish-ref-*`, seeded stock, seeded cash/bank openings) straight into the real
 * keys. `cleanLegacyDemoRecords()` removes those from the real workspace and
 * refuses when a real document depends on them.
 */

import { useSyncExternalStore } from "react";

import {
  buildDashboardSalesSeed,
  buildDashboardShipmentSeed,
  buildDashboardStockSeed,
  isDashboardSalesSeedId,
  isDashboardShipmentSeedId,
} from "@/config/mock-dashboard-ops";
import {
  hasDemoBankAccountOpenings,
  installDemoBankAccountOpenings,
  listBankAccounts,
  removeDemoBankAccountOpenings,
  useBankAccounts,
} from "@/lib/bank-accounts-store";
import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
import {
  hasDemoCashboxOpenings,
  installDemoCashboxOpenings,
  listCashboxes,
  removeDemoCashboxOpenings,
  useCashboxes,
} from "@/lib/cashboxes-store";
import { DEMO_OPENING_MOVEMENT_IDS } from "@/lib/demo-opening-movements";
import {
  installDemoImportShipments,
  listImportShipments,
  removeDemoImportShipments,
  useImportShipments,
} from "@/lib/import-shipments-store";
import {
  DEMO_STOCK_REFERENCE_TYPE,
  demoStockRemovalConflicts,
  isDemoStockMovement,
  listStockBalances,
  listStockMovements,
  receiveStock,
  removeDemoStock,
  useStockMovements,
  useWarehouseStock,
} from "@/lib/inventory-stock-store";
import { ITEM_DOCS_DB } from "@/lib/item-documents-store";
import { ITEM_IMAGES_DB } from "@/lib/items/item-images";
import { listReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  installDemoSalesInvoices,
  listSalesInvoices,
  removeDemoSalesInvoices,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { listSalesReturns } from "@/lib/sales-returns-store";
import {
  DEMO_KEY_PREFIX,
  WORKSPACE_FLAG_KEY,
  getBootWorkspace,
  getRawLocalStorage,
  listRawDemoKeys,
  type StorageWorkspace,
} from "@/lib/storage-workspace";
import { SUPPLIER_DOCS_DB } from "@/lib/suppliers/supplier-documents";

/* ────────────────────────── workspace switching ────────────────────────── */

/** Marker (inside the demo workspace) that the demo pack was installed. */
const DEMO_PACK_MARKER_KEY = "azzam-marine:demo-pack:v1";

/** Real-workspace keys counted in the exit report. */
const RECORD_KEYS: ReadonlyArray<readonly [string, string]> = [
  ["salesInvoices", "sales-invoices:v1"],
  ["salesReturns", "sales-returns:v1"],
  ["receiptsPayments", "receipts-payments:v1"],
  ["importShipments", "import-shipments:v1"],
  ["purchaseOrders", "purchase-orders:v1"],
  ["purchaseInvoices", "purchase-invoices:v1"],
];

const DEMO_DB_BASES = [ITEM_IMAGES_DB, ITEM_DOCS_DB, SUPPLIER_DOCS_DB];

export function getActiveWorkspace(): StorageWorkspace {
  return getBootWorkspace();
}

const noopSubscribe = () => () => {};

/** Workspace this page runs in ("real" during SSR). */
export function useActiveWorkspace(): StorageWorkspace {
  return useSyncExternalStore(noopSubscribe, getBootWorkspace, () => "real");
}

function countRawRecords(raw: Storage, key: string): number {
  try {
    const value = raw.getItem(key);
    if (!value) return 0;
    const parsed = JSON.parse(value) as { records?: unknown } | unknown[];
    if (Array.isArray(parsed)) return parsed.length;
    const records = (parsed as { records?: unknown }).records;
    return Array.isArray(records) ? records.length : 0;
  } catch {
    return 0;
  }
}

function countRecords(prefix: string): Record<string, number> {
  const raw = getRawLocalStorage();
  const out: Record<string, number> = {};
  for (const [name, key] of RECORD_KEYS) {
    out[name] = raw ? countRawRecords(raw, `${prefix}${key}`) : 0;
  }
  return out;
}

/** Record counts of the REAL workspace (read-only; works from either workspace). */
export function countRealRecords(): Record<string, number> {
  return countRecords("azzam-marine:");
}

function deleteDemoDatabases(): void {
  if (typeof indexedDB === "undefined") return;
  for (const base of DEMO_DB_BASES) {
    try {
      indexedDB.deleteDatabase(`${base}::demo-ws`);
    } catch {
      /* ignore */
    }
  }
}

function clearDemoWorkspaceKeys(raw: Storage): number {
  const keys = listRawDemoKeys(raw);
  for (const k of keys) raw.removeItem(k);
  return keys.length;
}

/**
 * Switches the browser to a fresh demo workspace. Real keys are not read or
 * written. The caller must reload the page; other tabs reload on their own.
 */
export function enterDemoWorkspace(): void {
  const raw = getRawLocalStorage();
  if (!raw) throw new DemoDataError("storage-unavailable");
  if (getBootWorkspace() === "demo") throw new DemoDataError("already-demo");
  clearDemoWorkspaceKeys(raw); // leftovers from an interrupted exit
  deleteDemoDatabases();
  raw.setItem(WORKSPACE_FLAG_KEY, "demo");
}

/**
 * Installs the demo pack once per demo workspace (no-op in the real workspace
 * or when already installed). Stock is posted as receipt movements so
 * balances equal the movement history.
 */
export function ensureDemoPackInstalled(): boolean {
  if (getBootWorkspace() !== "demo") return false;
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  if (storage.getItem(DEMO_PACK_MARKER_KEY) === "1") return false;

  installDemoSalesInvoices(buildDashboardSalesSeed());
  installDemoImportShipments(buildDashboardShipmentSeed());
  installDemoCashboxOpenings();
  installDemoBankAccountOpenings();
  for (const row of buildDashboardStockSeed()) {
    receiveStock({
      warehouseId: row.warehouseId,
      itemId: row.itemId,
      qty: row.qty,
      type: "receipt",
      reason: "demo-data",
      referenceType: DEMO_STOCK_REFERENCE_TYPE,
      referenceId: `demo-opening:${row.warehouseId}:${row.itemId}`,
      operationId: `demo-opening:${row.warehouseId}:${row.itemId}`,
      skipActivity: true,
    });
  }
  storage.setItem(DEMO_PACK_MARKER_KEY, "1");
  return true;
}

export type DemoExitReport = {
  discardedKeys: number;
  discardedRecords: Record<string, number>;
  preservedRealRecords: Record<string, number>;
};

/** What exiting would discard (demo workspace) and keep (real workspace). */
export function previewDemoExit(): DemoExitReport {
  const raw = getRawLocalStorage();
  return {
    discardedKeys: raw ? listRawDemoKeys(raw).length : 0,
    discardedRecords: countRecords(DEMO_KEY_PREFIX),
    preservedRealRecords: countRealRecords(),
  };
}

/**
 * Leaves the demo workspace: removes the flag first (so no open page can
 * write demo data anywhere), then deletes demo keys and demo databases.
 * Real keys are never touched. The caller must reload the page.
 */
export function exitDemoWorkspace(): DemoExitReport {
  const raw = getRawLocalStorage();
  if (!raw) throw new DemoDataError("storage-unavailable");
  const report = previewDemoExit();
  raw.removeItem(WORKSPACE_FLAG_KEY);
  report.discardedKeys = clearDemoWorkspaceKeys(raw);
  deleteDemoDatabases();
  return report;
}

/* ──────────────────── legacy demo records in real data ─────────────────── */

const LEGACY_SEED_FLAG_PREFIX = "azzam-marine:dashboard-reference-seed:v";
const LEGACY_SEED_MAX_VERSION = 7;

function legacySeedFlagKeys(): string[] {
  const keys: string[] = [];
  for (let v = 1; v <= LEGACY_SEED_MAX_VERSION; v += 1) {
    keys.push(`${LEGACY_SEED_FLAG_PREFIX}${v}`);
  }
  return keys;
}

function hasLegacySeedFlag(): boolean {
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  return legacySeedFlagKeys().some((k) => storage.getItem(k) === "1");
}

/** True when demo records from older builds sit in the REAL workspace. */
export function hasLegacyDemoRecords(): boolean {
  if (getBootWorkspace() !== "real") return false;
  return (
    listSalesInvoices().some((inv) => isDashboardSalesSeedId(inv.id)) ||
    listImportShipments().some((s) => isDashboardShipmentSeedId(s.id)) ||
    listStockMovements().some(isDemoStockMovement) ||
    hasDemoCashboxOpenings(listCashboxes()) ||
    hasDemoBankAccountOpenings(listBankAccounts()) ||
    (hasLegacySeedFlag() && listStockBalances().length > 0)
  );
}

/** Reactive variant for the shell banner (false on the server / in demo). */
export function useLegacyDemoRecordsPresent(): boolean {
  const workspace = useActiveWorkspace();
  const invoices = useSalesInvoices();
  const shipments = useImportShipments();
  const movements = useStockMovements();
  const balances = useWarehouseStock();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const legacyFlag = useSyncExternalStore(
    noopSubscribe,
    hasLegacySeedFlag,
    () => false,
  );
  if (workspace !== "real") return false;
  return (
    invoices.some((inv) => isDashboardSalesSeedId(inv.id)) ||
    shipments.some((s) => isDashboardShipmentSeedId(s.id)) ||
    movements.some(isDemoStockMovement) ||
    hasDemoCashboxOpenings(cashboxes) ||
    hasDemoBankAccountOpenings(banks) ||
    (legacyFlag && balances.length > 0)
  );
}

export type DemoDataErrorCode =
  | "storage-unavailable"
  | "already-demo"
  | "not-real-workspace"
  | "linked-documents"
  | "stock-consumed"
  | "cash-consumed";

export class DemoDataError extends Error {
  constructor(
    readonly code: DemoDataErrorCode,
    readonly detail: readonly string[] = [],
  ) {
    super(code);
    this.name = "DemoDataError";
  }
}

/** Real receipts/returns that point at legacy demo invoices. */
export function documentsLinkedToDemoInvoices(): string[] {
  const linked: string[] = [];
  for (const r of listReceiptsPayments()) {
    if (r.salesInvoiceId && isDashboardSalesSeedId(r.salesInvoiceId)) {
      linked.push(r.number);
    }
  }
  for (const ret of listSalesReturns()) {
    if (isDashboardSalesSeedId(ret.invoiceId)) linked.push(ret.number);
  }
  return linked;
}

type AccountLike = {
  id: string;
  code: string;
  balance: number;
  movements: ReadonlyArray<{ id: string; amount: number; balanceAfter: number }>;
};

/** True when removing the demo opening would push a real running balance below zero. */
function demoOpeningWouldGoNegative(account: AccountLike): boolean {
  const opening = account.movements.find((m) =>
    DEMO_OPENING_MOVEMENT_IDS.has(m.id),
  );
  if (!opening) return false;
  if (account.balance - opening.amount < -0.009) return true;
  return account.movements.some(
    (m) => m.id !== opening.id && m.balanceAfter - opening.amount < -0.009,
  );
}

export type LegacyCleanupReport = {
  removed: {
    invoices: number;
    shipments: number;
    stockRows: number;
    treasuryAccounts: number;
  };
  preserved: {
    invoices: number;
    shipments: number;
    stockRows: number;
    stockMovements: number;
    receiptsPayments: number;
    salesReturns: number;
  };
};

/**
 * Removes legacy demo records from the REAL workspace. Changes nothing and
 * throws while a real receipt/return references a demo invoice, while real
 * stock issues consumed demo stock, or while real payments consumed a demo
 * cash/bank opening — removing them would invalidate real documents.
 */
export function cleanLegacyDemoRecords(): LegacyCleanupReport {
  if (getBootWorkspace() !== "real") {
    throw new DemoDataError("not-real-workspace");
  }
  const linked = documentsLinkedToDemoInvoices();
  if (linked.length > 0) throw new DemoDataError("linked-documents", linked);

  const legacyRows = hasLegacySeedFlag() ? buildDashboardStockSeed() : [];
  const stockConflicts = demoStockRemovalConflicts(legacyRows);
  if (stockConflicts.length > 0) {
    throw new DemoDataError("stock-consumed", stockConflicts);
  }
  const cashConflicts = [...listCashboxes(), ...listBankAccounts()]
    .filter(demoOpeningWouldGoNegative)
    .map((a) => a.code);
  if (cashConflicts.length > 0) {
    throw new DemoDataError("cash-consumed", cashConflicts);
  }

  const removed = {
    invoices: removeDemoSalesInvoices(),
    shipments: removeDemoImportShipments(),
    stockRows: removeDemoStock(legacyRows),
    treasuryAccounts:
      removeDemoCashboxOpenings() + removeDemoBankAccountOpenings(),
  };
  const storage = getBrowserLocalStorage();
  if (storage) {
    for (const k of legacySeedFlagKeys()) storage.removeItem(k);
  }
  return {
    removed,
    preserved: {
      invoices: listSalesInvoices().length,
      shipments: listImportShipments().length,
      stockRows: listStockBalances().length,
      stockMovements: listStockMovements().length,
      receiptsPayments: listReceiptsPayments().length,
      salesReturns: listSalesReturns().length,
    },
  };
}
