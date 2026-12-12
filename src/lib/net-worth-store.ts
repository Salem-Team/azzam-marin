"use client";

/**
 * Net-worth snapshot — لقطة صافي الثروة (Annex 03 Module 08 · TA3-NWS-01…03).
 *
 * What the legacy program called "income statement" is really a position at a
 * moment: inventory + cashboxes + banks + customer receivables − supplier
 * payables. Figures stay per currency (no blending). Inventory uses the
 * catalogue cost (estimate until `DEC-TA2-COST-01`): an item with a USD cost is
 * valued in USD, one with only an EGP cost in EGP; the share of stock lines
 * with a cost is shown as coverage. Snapshots are saved browser-local with the
 * session user and datetime. Not a GL balance sheet.
 */

import { useSyncExternalStore } from "react";

import { listBankAccounts } from "@/lib/bank-accounts-store";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
} from "@/lib/browser-entity-store";
import { listCashboxes } from "@/lib/cashboxes-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { currentActivityActor } from "@/lib/activity-actor";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { buildCustomerBalanceRows, buildSupplierBalanceRows } from "@/lib/finance-balances";
import { listStockBalances } from "@/lib/inventory-stock-store";
import { listItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type { NetWorthCurrencyFigures, NetWorthFigures, NetWorthSnapshotRecord } from "@/types/net-worth";

export const NET_WORTH_STORAGE_KEY = "azzam-marine:net-worth-snapshots:v1";

export class NetWorthError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "NetWorthError";
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number | null | undefined) => (n != null && Number.isFinite(n) && n > 0 ? n : null);

function empty(): NetWorthCurrencyFigures {
  return { inventory: 0, cash: 0, bank: 0, receivables: 0, payables: 0, netWorth: 0 };
}

/** TA3-NWS-01 — compute the position now. */
export function computeNetWorth(): NetWorthFigures {
  const usd = empty();
  const egp = empty();
  const items = new Map(listItems().map((i) => [i.id, i]));
  let stockLines = 0;
  let pricedLines = 0;
  for (const b of listStockBalances()) {
    if (!(b.qty > 0)) continue;
    stockLines += 1;
    const item = items.get(b.itemId);
    const costUsd = pos(item?.costUsd);
    const costEgp = pos(item?.costEgp);
    if (costUsd != null) {
      usd.inventory += b.qty * costUsd;
      pricedLines += 1;
    } else if (costEgp != null) {
      egp.inventory += b.qty * costEgp;
      pricedLines += 1;
    }
  }
  for (const c of listCashboxes()) {
    if (c.status !== "active") continue;
    (c.currency === "EGP" ? egp : usd).cash += c.balance;
  }
  for (const b of listBankAccounts()) {
    if (b.status !== "active") continue;
    (b.currency === "EGP" ? egp : usd).bank += b.balance;
  }
  for (const r of buildCustomerBalanceRows()) {
    usd.receivables += Math.max(0, r.outstandingUsd);
    egp.receivables += Math.max(0, r.outstandingEgp);
  }
  for (const r of buildSupplierBalanceRows()) {
    usd.payables += Math.max(0, r.outstandingUsd);
    egp.payables += Math.max(0, r.outstandingEgp);
  }
  for (const f of [usd, egp]) {
    for (const k of ["inventory", "cash", "bank", "receivables", "payables"] as const) f[k] = round2(f[k]);
    f.netWorth = round2(f.inventory + f.cash + f.bank + f.receivables - f.payables);
  }
  return {
    usd,
    egp,
    stockLines,
    pricedLines,
    coverage: stockLines === 0 ? 1 : pricedLines / stockLines,
    egpPerUsd: pos(getLatestExchangeRate()?.egpPerUsd) ?? null,
  };
}

/** Both currencies in one figure at the snapshot rate — an estimate, `null` without a rate. */
export function combinedNetWorth(f: NetWorthFigures, currency: "USD" | "EGP"): number | null {
  if (!f.egpPerUsd) return null;
  return currency === "USD" ? round2(f.usd.netWorth + f.egp.netWorth / f.egpPerUsd) : round2(f.egp.netWorth + f.usd.netWorth * f.egpPerUsd);
}

/* ─────────────────────────── Saved snapshots (TA3-NWS-02) ─────────────────────────── */

type Listener = () => void;
const listeners = new Set<Listener>();
let snapshots: readonly NetWorthSnapshotRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}
const canUse = () => Boolean(getBrowserLocalStorage());

function isSnapshot(v: unknown): v is NetWorthSnapshotRecord {
  return Boolean(v && typeof v === "object" && typeof (v as NetWorthSnapshotRecord).id === "string" && (v as NetWorthSnapshotRecord).figures);
}
function normalize(r: NetWorthSnapshotRecord): NetWorthSnapshotRecord {
  return { ...r, notes: r.notes?.trim() ?? "", takenAt: r.takenAt || r.createdAt || nowIso(), createdAt: r.createdAt || nowIso() };
}
function persist(): boolean {
  const res = saveJsonRecords(NET_WORTH_STORAGE_KEY, snapshots, normalize);
  if (res.ok) announceEntityWrite(NET_WORTH_STORAGE_KEY);
  return res.ok;
}
function readStored() {
  snapshots = loadJsonRecords(NET_WORTH_STORAGE_KEY, isSnapshot, normalize) ?? [];
}
function applyStored() {
  if (hydrated || !canUse()) return;
  hydrated = true;
  readStored();
}
export function reloadNetWorthFromStorage(): void {
  if (!canUse()) return;
  hydrated = true;
  hydrateScheduled = true;
  readStored();
  emit();
}
function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUse()) return;
  hydrateScheduled = true;
  queueMicrotask(() => {
    applyStored();
    emit();
  });
}
function ensureHydrated() {
  if (hydrated || !canUse()) return;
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

const EMPTY: readonly NetWorthSnapshotRecord[] = [];
export function useNetWorthSnapshots(): readonly NetWorthSnapshotRecord[] {
  return useSyncExternalStore(subscribe, () => snapshots, () => EMPTY);
}
export function listNetWorthSnapshots(): readonly NetWorthSnapshotRecord[] {
  ensureHydrated();
  return snapshots;
}
export function getNetWorthSnapshotById(id: string): NetWorthSnapshotRecord | undefined {
  ensureHydrated();
  return snapshots.find((s) => s.id === id || s.number === id);
}

/** Freeze the current position with notes, user and datetime. */
export function saveNetWorthSnapshot(notes: string): NetWorthSnapshotRecord {
  ensureHydrated();
  const actor = currentActivityActor();
  const now = nowIso();
  const rec = normalize({
    id: generatePrefixedId("nws", snapshots.map((s) => s.id)),
    number: generatePrefixedId("NWS", snapshots.map((s) => s.number), 4),
    takenAt: now,
    figures: computeNetWorth(),
    notes,
    userId: actor.userId,
    userNameEn: actor.nameEn,
    userNameAr: actor.nameAr,
    createdAt: now,
  });
  snapshots = [rec, ...snapshots];
  if (!persist()) {
    snapshots = snapshots.filter((s) => s.id !== rec.id);
    throw new NetWorthError("persist-failed");
  }
  emit();
  try {
    logClientActivity({
      entityType: "net-worth-snapshot",
      entityId: rec.id,
      action: "create",
      summaryEn: `Saved net-worth snapshot ${rec.number}: USD ${rec.figures.usd.netWorth} · EGP ${rec.figures.egp.netWorth}`,
      summaryAr: `حفظ لقطة صافي الثروة ${rec.number}: دولار ${rec.figures.usd.netWorth} · جنيه ${rec.figures.egp.netWorth}`,
    });
  } catch {
    /* best-effort */
  }
  return rec;
}

export function __resetNetWorthStoreForTests(rows: readonly NetWorthSnapshotRecord[] = []): void {
  snapshots = rows.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
}
