"use client";

import { useSyncExternalStore } from "react";

import { currentActivityActor } from "@/lib/activity-actor";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  isStorageKeyWriteBlocked,
  loadJsonRecords,
  nowIso,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  buildCustomerBalanceRows,
  buildFinanceOverviewKpis,
  buildSupplierBalanceRows,
} from "@/lib/finance-balances";
import { balanceAtEnd, listTreasuryAccounts } from "@/lib/finance-hub";
import {
  getFiscalYearById,
  listFiscalYears,
  markFiscalYearClosed,
} from "@/lib/fiscal-years-store";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { listItems } from "@/lib/items-store";
import { unitValueFor } from "@/lib/inventory-reports-hub";
import {
  listStockBalances,
  listStockMovements,
  movementDirection,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { computeTotalPostedPartnerCapital } from "@/lib/partners-capital-store";
import { listWarehouses } from "@/lib/warehouses-store";
import type {
  FiscalCloseRecord,
  FiscalClosingSnapshot,
  FiscalOpeningBalanceRecord,
} from "@/types/fiscal-close";
import type { WarehouseStockBalance } from "@/types/warehouse";

const CLOSES_KEY = "azzam-marine:fiscal-closes:v1";
const OPENINGS_KEY = "azzam-marine:fiscal-openings:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let closes: readonly FiscalCloseRecord[] = [];
let openings: readonly FiscalOpeningBalanceRecord[] = [];
let hydrated = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function loadArray<T>(key: string, guard: (v: unknown) => v is T): T[] {
  // Shared loader keeps a copy of unreadable / newer payloads (AM-09).
  return loadJsonRecords(key, guard, (r) => r) ?? [];
}

function saveArray<T>(key: string, records: readonly T[]): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  if (isStorageKeyWriteBlocked(key)) throw new Error("stored-data-unreadable");
  storage.setItem(key, JSON.stringify({ version: 1, records }));
}

function isClose(value: unknown): value is FiscalCloseRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<FiscalCloseRecord>;
  return (
    typeof r.id === "string" &&
    typeof r.fiscalYearId === "string" &&
    r.snapshot != null
  );
}

function isOpening(value: unknown): value is FiscalOpeningBalanceRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<FiscalOpeningBalanceRecord>;
  return typeof r.id === "string" && typeof r.fiscalYearId === "string";
}

function ensureHydrated() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  closes = loadArray(CLOSES_KEY, isClose);
  openings = loadArray(OPENINGS_KEY, isOpening);
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  queueMicrotask(() => {
    ensureHydrated();
    listener();
  });
  return () => listeners.delete(listener);
}

/** Stable SSR snapshots — a fresh `[]` per call makes React loop. */
const EMPTY_CLOSES: readonly FiscalCloseRecord[] = [];
const EMPTY_OPENINGS: readonly FiscalOpeningBalanceRecord[] = [];

export function useFiscalCloses(): readonly FiscalCloseRecord[] {
  return useSyncExternalStore(subscribe, () => closes, () => EMPTY_CLOSES);
}

export function useFiscalOpenings(): readonly FiscalOpeningBalanceRecord[] {
  return useSyncExternalStore(subscribe, () => openings, () => EMPTY_OPENINGS);
}

export function listFiscalCloses(): readonly FiscalCloseRecord[] {
  ensureHydrated();
  return closes;
}

export function getFiscalCloseForYear(
  fiscalYearId: string,
): FiscalCloseRecord | undefined {
  return listFiscalCloses().find((c) => c.fiscalYearId === fiscalYearId);
}

export function listFiscalOpenings(): readonly FiscalOpeningBalanceRecord[] {
  ensureHydrated();
  return openings;
}

export function getOpeningBalanceForYear(
  fiscalYearId: string,
): FiscalOpeningBalanceRecord | undefined {
  return listFiscalOpenings().find((o) => o.fiscalYearId === fiscalYearId);
}

/** Live operational snapshot — no GL / retained earnings posting. */
function localIsoDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Stock balances as of the end of `asOfDate`: current balances with every later
 * movement rolled back by its recorded sign (AM-07). `unsignedLater` counts
 * later movements whose sign is unknown (legacy rows) — those make the result
 * unreliable and the snapshot is marked partial.
 */
export function stockBalancesAsOf(
  balances: readonly WarehouseStockBalance[],
  movements: readonly StockMovement[],
  asOfDate: string,
): { balances: WarehouseStockBalance[]; unsignedLater: number } {
  const qty = new Map<string, WarehouseStockBalance>();
  for (const b of balances) qty.set(`${b.warehouseId}:${b.itemId}`, { ...b });
  let unsignedLater = 0;
  for (const m of movements) {
    if (localIsoDate(m.createdAt) <= asOfDate) continue;
    const dir = movementDirection(m);
    if (!dir) {
      unsignedLater += 1;
      continue;
    }
    const key = `${m.warehouseId}:${m.itemId}`;
    const row = qty.get(key) ?? { warehouseId: m.warehouseId, itemId: m.itemId, qty: 0, updatedAt: m.createdAt };
    row.qty = Math.round((row.qty + (dir === "in" ? -m.qty : m.qty)) * 10000) / 10000;
    qty.set(key, row);
  }
  return { balances: [...qty.values()].filter((b) => b.qty !== 0), unsignedLater };
}

/**
 * Cash and bank per currency at the end of `asOfDate`: each active account's
 * balance with later movements rolled back (same accounts as the finance KPIs).
 * EQ-40: a back-dated close used today's balances, so FY2025 froze cash that
 * only arrived in 2026 and carried it into the FY2026 opening.
 */
export function treasuryBalancesAsOf(asOfDate: string): {
  cash: { usd: number; egp: number };
  bank: { usd: number; egp: number };
} {
  const out = { cash: { usd: 0, egp: 0 }, bank: { usd: 0, egp: 0 } };
  for (const acct of listTreasuryAccounts()) {
    if (acct.status !== "active") continue;
    const bucket = acct.kind === "bank" ? out.bank : out.cash;
    const value = balanceAtEnd(acct, asOfDate);
    if (acct.currency === "EGP") bucket.egp += value;
    else bucket.usd += value;
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    cash: { usd: r(out.cash.usd), egp: r(out.cash.egp) },
    bank: { usd: r(out.bank.usd), egp: r(out.bank.egp) },
  };
}

/**
 * Operational closing snapshot. With `asOfDate`, stock, cash and bank are taken
 * as of that day (USD cost at that day's stored rate); AR and AP are the
 * balances at the moment of capture (no as-of ledger for them yet).
 */
export function gatherClosingSnapshot(asOfDate?: string): FiscalClosingSnapshot {
  const kpi = buildFinanceOverviewKpis();
  const customerRows = buildCustomerBalanceRows();
  const supplierRows = buildSupplierBalanceRows();
  const arParties = customerRows.filter(
    (r) => r.outstandingUsd > 0 || r.outstandingEgp > 0,
  ).length;
  const apParties = supplierRows.filter(
    (r) => r.outstandingUsd > 0 || r.outstandingEgp > 0,
  ).length;

  const capturedAt = nowIso();
  const asOf = asOfDate ?? localIsoDate(capturedAt);
  const { balances, unsignedLater } = stockBalancesAsOf(
    listStockBalances(),
    listStockMovements(),
    asOf,
  );
  const itemById = new Map(listItems().map((i) => [i.id, i]));
  const whIds = new Set(listWarehouses().map((w) => w.id));
  const rate = getLatestExchangeRate(asOf)?.egpPerUsd ?? null;
  let totalQty = 0;
  let egp: number | null = 0;
  let usd: number | null = 0;
  let unpriced = 0;
  for (const b of balances) {
    totalQty += b.qty;
    const item = itemById.get(b.itemId);
    if (!item || !whIds.has(b.warehouseId)) continue;
    const ue = unitValueFor(item, "EGP", rate);
    const uu = unitValueFor(item, "USD", rate);
    if (!ue && !uu && !((item.costUsd ?? 0) > 0) && !((item.costEgp ?? 0) > 0)) {
      unpriced += 1;
      continue;
    }
    // A costed line that cannot be converted makes that currency's total unknown.
    egp = egp == null || !ue ? null : egp + b.qty * ue.unit;
    usd = usd == null || !uu ? null : usd + b.qty * uu.unit;
  }
  const round2 = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100);
  const summary = { totalValueEgp: round2(egp), totalValueUsd: round2(usd) };
  const backDated = asOf < localIsoDate(capturedAt);
  const treasury = treasuryBalancesAsOf(asOf);

  const inventoryIncomplete =
    (summary.totalValueEgp == null && summary.totalValueUsd == null) ||
    unpriced > 0 ||
    unsignedLater > 0;

  let partnerCapitalTotal = 0;
  try {
    partnerCapitalTotal = computeTotalPostedPartnerCapital();
  } catch {
    partnerCapitalTotal = 0;
  }

  return {
    capturedAt,
    asOfDate: asOf,
    inventory: {
      totalValueEgp: summary.totalValueEgp,
      totalValueUsd: summary.totalValueUsd,
      totalQty,
      lineCount: balances.length,
      valuationNoteEn:
        "Catalog landed-cost × qty estimate — not a formal WAC/FIFO/GL inventory close.",
      valuationNoteAr:
        "تقدير تكلفة × كمية من الكتالوج — ليس إقفال مخزون محاسبي رسمي.",
    },
    cash: treasury.cash,
    bank: treasury.bank,
    receivables: {
      usd: kpi.accountsReceivableUsd,
      egp: kpi.accountsReceivableEgp,
      partyCount: arParties,
    },
    payables: {
      usd: kpi.accountsPayableUsd,
      egp: kpi.accountsPayableEgp,
      partyCount: apParties,
    },
    partnerCapitalTotal,
    profitLossNoteEn:
      "Operational snapshot only — no double-entry year-end GL close (DEC-TA2-GL-01).",
    profitLossNoteAr:
      "لقطة تشغيلية فقط — بدون إقفال دفتر أستاذ مزدوج (DEC-TA2-GL-01).",
    // Back-dated closes still record AR / AP at capture time, not as of the date.
    reconciliationStatus: inventoryIncomplete || backDated ? "partial" : "captured",
  };
}

/** Year end, or today while the year is still running (start date for a future year). */
export function defaultClosingDate(
  fy: { startDate: string; endDate: string },
  today: string = todayIsoDate(),
): string {
  if (fy.endDate < today) return fy.endDate;
  return today < fy.startDate ? fy.startDate : today;
}

/** The closing date must be a real day inside the fiscal year and not in the future (AM-07). */
export function validateClosingDate(
  fy: { startDate: string; endDate: string },
  date: string,
  today: string = todayIsoDate(),
): void {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!m || !d || d.toISOString().slice(0, 10) !== date) throw new Error("closing-date-invalid");
  if (date < fy.startDate || date > fy.endDate) throw new Error("closing-date-outside-year");
  if (date > today) throw new Error("closing-date-future");
}

/** Opening balances for the year after `close`, when that year exists and has none. */
function createOpeningFromClose(
  close: FiscalCloseRecord,
  closedYearEnd: string,
): FiscalOpeningBalanceRecord | undefined {
  // One opening per close (TA2-FYC-02-05), and one per year.
  if (openings.some((o) => o.sourceCloseId === close.id)) return undefined;
  const nextFy = findNextFiscalYear(closedYearEnd);
  if (!nextFy || getOpeningBalanceForYear(nextFy.id)) return undefined;
  const at = nowIso();
  const opening: FiscalOpeningBalanceRecord = {
    id: generatePrefixedId(
      "fyo",
      openings.map((o) => o.id),
    ),
    fiscalYearId: nextFy.id,
    fiscalYearCode: nextFy.code,
    sourceCloseId: close.id,
    createdAt: at,
    createdBy: currentActivityActor(),
    balances: { ...close.snapshot },
    verified: true,
  };
  openings = [opening, ...openings];
  saveArray(OPENINGS_KEY, openings);
  return opening;
}

/**
 * Carry each close forward to a next year created after the close (AM-27):
 * previously the opening was only made when the next year already existed.
 */
export function carryForwardFiscalOpenings(): FiscalOpeningBalanceRecord[] {
  ensureHydrated();
  const created: FiscalOpeningBalanceRecord[] = [];
  for (const close of closes) {
    const fy = getFiscalYearById(close.fiscalYearId);
    if (!fy) continue;
    const opening = createOpeningFromClose(close, fy.endDate);
    if (opening) created.push(opening);
  }
  if (created.length > 0) emit();
  return created;
}

/** The year starting soonest after `afterEndDate` (list order is not date order). */
function findNextFiscalYear(afterEndDate: string) {
  let next: ReturnType<typeof listFiscalYears>[number] | undefined;
  for (const y of listFiscalYears()) {
    if (y.startDate > afterEndDate && (!next || y.startDate < next.startDate)) next = y;
  }
  return next;
}

export function executeFiscalClose(
  fiscalYearId: string,
  closingDate?: string,
): { close: FiscalCloseRecord; opening?: FiscalOpeningBalanceRecord } {
  ensureHydrated();
  const fy = getFiscalYearById(fiscalYearId);
  if (!fy) throw new Error("not-found");
  if (fy.status === "closed") throw new Error("already-closed");
  if (getFiscalCloseForYear(fy.id)) throw new Error("duplicate-close");

  const today = todayIsoDate();
  const date = (closingDate ?? defaultClosingDate(fy, today)).slice(0, 10);
  validateClosingDate(fy, date, today);
  const snapshot = gatherClosingSnapshot(date);
  const actor = currentActivityActor();
  const closedAt = nowIso();
  const close: FiscalCloseRecord = {
    id: generatePrefixedId(
      "fyc",
      closes.map((c) => c.id),
    ),
    fiscalYearId: fy.id,
    fiscalYearCode: fy.code,
    closingDate: date,
    closedAt,
    closedBy: actor,
    snapshot,
    status: "closed",
  };

  closes = [close, ...closes];
  saveArray(CLOSES_KEY, closes);
  markFiscalYearClosed(fy.id, closedAt);

  const opening = createOpeningFromClose(close, fy.endDate);

  emit();
  try {
    logClientActivity({
      entityType: "fiscal_close",
      entityId: close.id,
      action: "close",
      summaryEn: `Closed fiscal year ${fy.code} — operational snapshot (no GL)`,
      summaryAr: `إقفال سنة مالية ${fy.code} — لقطة تشغيلية (بدون دفتر أستاذ)`,
    });
  } catch {
    /* ignore */
  }

  return { close, opening };
}

export function __resetFiscalCloseStoreForTests(): void {
  closes = [];
  openings = [];
  hydrated = true;
  if (canUseBrowserStorage()) {
    getBrowserLocalStorage()?.removeItem(CLOSES_KEY);
    getBrowserLocalStorage()?.removeItem(OPENINGS_KEY);
  }
  emit();
}