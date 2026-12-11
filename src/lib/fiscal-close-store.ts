"use client";

import { useSyncExternalStore } from "react";

import { currentActivityActor } from "@/lib/activity-actor";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  nowIso,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  buildCustomerBalanceRows,
  buildFinanceOverviewKpis,
  buildSupplierBalanceRows,
} from "@/lib/finance-balances";
import {
  getFiscalYearById,
  listFiscalYears,
  markFiscalYearClosed,
} from "@/lib/fiscal-years-store";
import { listItems } from "@/lib/items-store";
import { buildInventoryValueReport } from "@/lib/inventory-reports";
import { listStockBalances } from "@/lib/inventory-stock-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { computeTotalPostedPartnerCapital } from "@/lib/partners-capital-store";
import { listWarehouses } from "@/lib/warehouses-store";
import type {
  FiscalCloseRecord,
  FiscalClosingSnapshot,
  FiscalOpeningBalanceRecord,
} from "@/types/fiscal-close";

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
  const storage = getBrowserLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; records?: unknown };
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) return [];
    return parsed.records.filter(guard);
  } catch {
    return [];
  }
}

function saveArray<T>(key: string, records: readonly T[]): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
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
export function gatherClosingSnapshot(): FiscalClosingSnapshot {
  const kpi = buildFinanceOverviewKpis();
  const customerRows = buildCustomerBalanceRows();
  const supplierRows = buildSupplierBalanceRows();
  const arParties = customerRows.filter(
    (r) => r.outstandingUsd > 0 || r.outstandingEgp > 0,
  ).length;
  const apParties = supplierRows.filter(
    (r) => r.outstandingUsd > 0 || r.outstandingEgp > 0,
  ).length;

  const balances = listStockBalances();
  const { summary } = buildInventoryValueReport(
    balances,
    listWarehouses(),
    listItems(),
  );
  let totalQty = 0;
  for (const b of balances) totalQty += b.qty;

  const inventoryIncomplete =
    summary.totalValueEgp == null && summary.totalValueUsd == null;

  let partnerCapitalTotal = 0;
  try {
    partnerCapitalTotal = computeTotalPostedPartnerCapital();
  } catch {
    partnerCapitalTotal = 0;
  }

  return {
    capturedAt: nowIso(),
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
    cash: { usd: kpi.cashUsd, egp: kpi.cashEgp },
    bank: { usd: kpi.bankUsd, egp: kpi.bankEgp },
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
    reconciliationStatus: inventoryIncomplete ? "partial" : "captured",
  };
}

function findNextFiscalYear(afterEndDate: string) {
  return listFiscalYears().find((y) => y.startDate > afterEndDate);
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

  const snapshot = gatherClosingSnapshot();
  const actor = currentActivityActor();
  const closedAt = nowIso();
  const close: FiscalCloseRecord = {
    id: generatePrefixedId(
      "fyc",
      closes.map((c) => c.id),
    ),
    fiscalYearId: fy.id,
    fiscalYearCode: fy.code,
    closingDate: (closingDate || todayIsoDate()).slice(0, 10),
    closedAt,
    closedBy: actor,
    snapshot,
    status: "closed",
  };

  closes = [close, ...closes];
  saveArray(CLOSES_KEY, closes);
  markFiscalYearClosed(fy.id, closedAt);

  let opening: FiscalOpeningBalanceRecord | undefined;
  const nextFy = findNextFiscalYear(fy.endDate);
  if (nextFy && !getOpeningBalanceForYear(nextFy.id)) {
    opening = {
      id: generatePrefixedId(
        "fyo",
        openings.map((o) => o.id),
      ),
      fiscalYearId: nextFy.id,
      fiscalYearCode: nextFy.code,
      sourceCloseId: close.id,
      createdAt: closedAt,
      createdBy: actor,
      balances: { ...snapshot, capturedAt: closedAt },
      verified: true,
    };
    openings = [opening, ...openings];
    saveArray(OPENINGS_KEY, openings);
  }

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