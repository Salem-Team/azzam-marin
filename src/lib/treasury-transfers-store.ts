"use client";

/**
 * Treasury transfer & currency conversion — تحويل بين الخزائن / تحويل عملة
 * (Annex 03 Module 06 · TA3-TFX-01…03).
 *
 * Browser-local, not a GL. One document moves money between two treasury
 * accounts (cashbox ↔ cashbox, cashbox ↔ bank, bank ↔ bank). When the
 * currencies differ it is a conversion at an entered rate (EGP per USD) and
 * both amounts are stored (TA3-TFX-02). Both legs post as movement
 * `referenceType: "transfer"`, so cash-flow reports keep them out of income and
 * expense (TA3-TFX-03). No FX gain / loss is posted (`DEC-TA3-TFX-FXD` default).
 * Posted on save; void reverses both legs once. Not multi-user ACID.
 */

import { useSyncExternalStore } from "react";

import { __applyBankMovement, BankAccountError, getBankAccountById } from "@/lib/bank-accounts-store";
import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { __applyCashboxMovement, CashboxError, getCashboxById } from "@/lib/cashboxes-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  TreasuryAccountKind,
  TreasuryTransferCurrency,
  TreasuryTransferFormValues,
  TreasuryTransferRecord,
} from "@/types/treasury-transfer";

export const TREASURY_TRANSFERS_STORAGE_KEY = "azzam-marine:treasury-transfers:v1";

export class TreasuryTransferError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "TreasuryTransferError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let transfers: readonly TreasuryTransferRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isTransfer(value: unknown): value is TreasuryTransferRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<TreasuryTransferRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

const cur = (c: unknown): TreasuryTransferCurrency => (c === "EGP" ? "EGP" : "USD");
const kind = (k: unknown): TreasuryAccountKind => (k === "bank" ? "bank" : "cashbox");
const round2 = (n: number) => Math.round(n * 100) / 100;

function normalize(raw: TreasuryTransferRecord): TreasuryTransferRecord {
  return {
    ...raw,
    number: raw.number.trim(),
    fromKind: kind(raw.fromKind),
    toKind: kind(raw.toKind),
    fromCurrency: cur(raw.fromCurrency),
    toCurrency: cur(raw.toCurrency),
    amountOut: Math.max(0, Number(raw.amountOut) || 0),
    amountIn: Math.max(0, Number(raw.amountIn) || 0),
    rate: raw.rate == null ? null : Number(raw.rate) || null,
    documentDate: raw.documentDate || todayIsoDate(),
    notes: raw.notes?.trim() ?? "",
    status: raw.status === "void" ? "void" : "posted",
    postedAt: raw.postedAt || raw.createdAt || nowIso(),
    voidedAt: raw.voidedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist(): boolean {
  const result = saveJsonRecords(TREASURY_TRANSFERS_STORAGE_KEY, transfers, normalize);
  if (result.ok) announceEntityWrite(TREASURY_TRANSFERS_STORAGE_KEY);
  return result.ok;
}

function readStored() {
  transfers = loadJsonRecords(TREASURY_TRANSFERS_STORAGE_KEY, isTransfer, normalize) ?? [];
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  readStored();
}

export function reloadTreasuryTransfersFromStorage(): void {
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

const EMPTY: readonly TreasuryTransferRecord[] = [];

export function useTreasuryTransfers(): readonly TreasuryTransferRecord[] {
  return useSyncExternalStore(subscribe, () => transfers, () => EMPTY);
}

export function listTreasuryTransfers(): readonly TreasuryTransferRecord[] {
  ensureHydrated();
  return transfers;
}

export function getTreasuryTransferById(id: string): TreasuryTransferRecord | undefined {
  ensureHydrated();
  return transfers.find((t) => t.id === id || t.number === id);
}

export function isConversion(t: Pick<TreasuryTransferRecord, "fromCurrency" | "toCurrency">): boolean {
  return t.fromCurrency !== t.toCurrency;
}

/** Destination amount for an amount out at `rate` (EGP per USD). */
export function convertedAmount(
  amountOut: number,
  from: TreasuryTransferCurrency,
  to: TreasuryTransferCurrency,
  rate: number,
): number {
  if (from === to) return round2(amountOut);
  return from === "USD" ? round2(amountOut * rate) : round2(amountOut / rate);
}

interface AccountInfo {
  currency: TreasuryTransferCurrency;
  balance: number;
  active: boolean;
  code: string;
}

export function treasuryAccountInfo(k: TreasuryAccountKind, id: string): AccountInfo | null {
  if (k === "cashbox") {
    const b = getCashboxById(id);
    return b ? { currency: cur(b.currency), balance: b.balance, active: b.status === "active", code: b.code } : null;
  }
  const b = getBankAccountById(id);
  return b ? { currency: cur(b.currency), balance: b.balance, active: b.status === "active", code: b.code } : null;
}

function applyLeg(k: TreasuryAccountKind, id: string, amount: number, refId: string, noteEn: string, noteAr: string) {
  try {
    if (k === "cashbox") __applyCashboxMovement(id, amount, refId, noteEn, noteAr, "transfer");
    else __applyBankMovement(id, amount, refId, noteEn, noteAr, "transfer");
  } catch (err) {
    if ((err instanceof CashboxError || err instanceof BankAccountError) && err.code === "insufficient-funds") {
      throw new TreasuryTransferError("insufficient-funds");
    }
    throw err;
  }
}

function log(entityId: string, action: string, summaryEn: string, summaryAr: string) {
  try {
    logClientActivity({ entityType: "treasury-transfer", entityId, action, summaryEn, summaryAr });
  } catch {
    /* activity is best-effort */
  }
}

/** TA3-TFX-01/02 — validate and post at once: debit source, credit destination. */
export function createTreasuryTransfer(values: TreasuryTransferFormValues): TreasuryTransferRecord {
  ensureHydrated();
  if (!values.fromId.trim()) throw new TreasuryTransferError("from-required");
  if (!values.toId.trim()) throw new TreasuryTransferError("to-required");
  if (values.fromKind === values.toKind && values.fromId === values.toId) throw new TreasuryTransferError("same-account");
  const from = treasuryAccountInfo(values.fromKind, values.fromId);
  const to = treasuryAccountInfo(values.toKind, values.toId);
  if (!from) throw new TreasuryTransferError("from-required");
  if (!to) throw new TreasuryTransferError("to-required");
  if (!from.active || !to.active) throw new TreasuryTransferError("account-inactive");
  const amountOut = round2(Number(values.amountOut));
  if (!Number.isFinite(amountOut) || amountOut <= 0) throw new TreasuryTransferError("invalid-amount");
  let rate: number | null = null;
  if (from.currency !== to.currency) {
    rate = Number(values.rate);
    if (!Number.isFinite(rate) || rate <= 0) throw new TreasuryTransferError("rate-required");
  }
  const amountIn = convertedAmount(amountOut, from.currency, to.currency, rate ?? 1);
  if (amountIn <= 0) throw new TreasuryTransferError("invalid-amount");
  if (from.balance + 0.009 < amountOut) throw new TreasuryTransferError("insufficient-funds");

  const now = nowIso();
  const record = normalize({
    id: generatePrefixedId("ttr", transfers.map((t) => t.id)),
    number: generatePrefixedId("TRF", transfers.map((t) => t.number), 4),
    fromKind: values.fromKind,
    fromId: values.fromId,
    fromCurrency: from.currency,
    toKind: values.toKind,
    toId: values.toId,
    toCurrency: to.currency,
    amountOut,
    amountIn,
    rate,
    documentDate: values.documentDate || todayIsoDate(),
    notes: values.notes,
    status: "posted",
    postedAt: now,
    voidedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  const conv = rate != null;
  const labelEn = conv ? "Currency conversion" : "Transfer";
  const labelAr = conv ? "تحويل عملة" : "تحويل";
  applyLeg(record.fromKind, record.fromId, -amountOut, record.id, `${labelEn} ${record.number} → ${to.code}`, `${labelAr} ${record.number} ← ${to.code}`);
  try {
    applyLeg(record.toKind, record.toId, amountIn, record.id, `${labelEn} ${record.number} ← ${from.code}`, `${labelAr} ${record.number} → ${from.code}`);
  } catch (err) {
    applyLeg(record.fromKind, record.fromId, amountOut, record.id, `Rollback ${record.number}`, `تراجع ${record.number}`);
    throw err;
  }
  transfers = [record, ...transfers];
  if (!persist()) {
    transfers = transfers.filter((t) => t.id !== record.id);
    try {
      applyLeg(record.toKind, record.toId, -amountIn, record.id, `Rollback ${record.number}`, `تراجع ${record.number}`);
      applyLeg(record.fromKind, record.fromId, amountOut, record.id, `Rollback ${record.number}`, `تراجع ${record.number}`);
    } catch {
      /* best-effort FE compensation */
    }
    throw new TreasuryTransferError("persist-failed");
  }
  emit();
  log(
    record.id,
    "post",
    `${labelEn} ${record.number}: ${record.fromCurrency} ${amountOut} ${from.code} → ${record.toCurrency} ${amountIn} ${to.code}${conv ? ` @ ${rate}` : ""}`,
    `${labelAr} ${record.number}: ${record.fromCurrency} ${amountOut} ${from.code} ← ${record.toCurrency} ${amountIn} ${to.code}${conv ? ` بسعر ${rate}` : ""}`,
  );
  return record;
}

/** Destination short of the money to give back on void (already spent). */
export function treasuryTransferVoidShortfall(t: TreasuryTransferRecord): number {
  if (t.status !== "posted") return 0;
  const to = treasuryAccountInfo(t.toKind, t.toId);
  if (!to) return t.amountIn;
  return Math.max(0, round2(t.amountIn - to.balance));
}

/** Reverse both legs once. */
export function voidTreasuryTransfer(id: string): TreasuryTransferRecord {
  ensureHydrated();
  const found = getTreasuryTransferById(id);
  if (!found) throw new TreasuryTransferError("not-found");
  if (found.status === "void") return found;
  if (treasuryTransferVoidShortfall(found) > 0.009) throw new TreasuryTransferError("insufficient-funds");
  applyLeg(found.toKind, found.toId, -found.amountIn, found.id, `Void ${found.number}`, `إلغاء ${found.number}`);
  try {
    applyLeg(found.fromKind, found.fromId, found.amountOut, found.id, `Void ${found.number}`, `إلغاء ${found.number}`);
  } catch (err) {
    applyLeg(found.toKind, found.toId, found.amountIn, found.id, `Rollback ${found.number}`, `تراجع ${found.number}`);
    throw err;
  }
  const now = nowIso();
  const voided = normalize({ ...found, status: "void", voidedAt: now, updatedAt: now });
  transfers = transfers.map((t) => (t.id === found.id ? voided : t));
  if (!persist()) {
    transfers = transfers.map((t) => (t.id === found.id ? found : t));
    throw new TreasuryTransferError("persist-failed");
  }
  emit();
  log(found.id, "void", `Voided ${found.number}`, `إلغاء ${found.number}`);
  return voided;
}

export function exportTreasuryTransfersCsv(rows: readonly TreasuryTransferRecord[], accountLabel: (k: TreasuryAccountKind, id: string) => string): string {
  const head = ["Number", "Date", "From", "Amount out", "Currency out", "To", "Amount in", "Currency in", "Rate (EGP/USD)", "Status", "Notes"];
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((t) =>
    [t.number, t.documentDate, accountLabel(t.fromKind, t.fromId), t.amountOut, t.fromCurrency, accountLabel(t.toKind, t.toId), t.amountIn, t.toCurrency, t.rate ?? "", t.status, t.notes]
      .map(esc)
      .join(","),
  );
  return [head.join(","), ...lines].join("\n");
}

export function __resetTreasuryTransfersStoreForTests(rows: readonly TreasuryTransferRecord[] = []): void {
  transfers = rows.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
}
