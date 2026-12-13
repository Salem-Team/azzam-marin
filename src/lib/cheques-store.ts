"use client";

/**
 * Cheques register (Annex 03 Module 05 · TA3-CHQ-01…04).
 *
 * Browser-local tracking — no bank integration, not a GL, not multi-user ACID.
 *
 * Received (أوراق قبض): recording the cheque credits the customer's account
 * (oldest invoices first, like an unlinked receipt); deposit picks our bank
 * account; collection moves the money into that bank (movement
 * `referenceType: "cheque"`, a customer collection); a bounce restores the
 * customer balance (TA3-CHQ-02).
 *
 * Issued (أوراق دفع): issuing debits what we owe the supplier and names the
 * bank account it is drawn on; clearing takes the money out of that bank; a
 * cancellation restores the supplier balance (TA3-CHQ-03).
 *
 * Defaults pending client decision (recorded in traceability): balance effect
 * on receipt / issue, account-level only (no invoice link).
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
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { getCustomerById } from "@/lib/customers-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { getSupplierById } from "@/lib/suppliers-store";
import type { ChequeDirection, ChequeFormValues, ChequeRecord, ChequeStatus } from "@/types/cheque";

export const CHEQUES_STORAGE_KEY = "azzam-marine:cheques:v1";

export class ChequeError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ChequeError";
  }
}

const RECEIVED_STATUSES: readonly ChequeStatus[] = ["received", "deposited", "collected", "bounced"];
const ISSUED_STATUSES: readonly ChequeStatus[] = ["issued", "cleared", "cancelled"];

/** Cheques still waiting on the bank (in hand / deposited / issued, not cleared). */
export function isChequeOpen(c: Pick<ChequeRecord, "status">): boolean {
  return c.status === "received" || c.status === "deposited" || c.status === "issued";
}

type Listener = () => void;
const listeners = new Set<Listener>();

let cheques: readonly ChequeRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

/* ─────────────────────────── Normalize ─────────────────────────── */

function isCheque(value: unknown): value is ChequeRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ChequeRecord>;
  return typeof r.id === "string" && typeof r.number === "string";
}

function normalize(raw: ChequeRecord): ChequeRecord {
  const direction: ChequeDirection = raw.direction === "issued" ? "issued" : "received";
  const allowed = direction === "issued" ? ISSUED_STATUSES : RECEIVED_STATUSES;
  const status: ChequeStatus = allowed.includes(raw.status) ? raw.status : allowed[0]!;
  const today = todayIsoDate();
  return {
    ...raw,
    number: raw.number.trim(),
    direction,
    chequeNumber: raw.chequeNumber?.trim() ?? "",
    partyId: raw.partyId?.trim() ?? "",
    drawerBank: raw.drawerBank?.trim() ?? "",
    bankAccountId: raw.bankAccountId?.trim() || null,
    amount: Math.max(0, Number(raw.amount) || 0),
    currency: raw.currency === "USD" ? "USD" : "EGP",
    issueDate: raw.issueDate || today,
    dueDate: raw.dueDate || raw.issueDate || today,
    documentDate: raw.documentDate || today,
    closedOn: raw.closedOn || null,
    status,
    notes: raw.notes?.trim() ?? "",
    depositedAt: raw.depositedAt ?? null,
    closedAt: raw.closedAt ?? null,
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

/* ─────────────────────────── Persistence ─────────────────────────── */

function persist(): boolean {
  const result = saveJsonRecords(CHEQUES_STORAGE_KEY, cheques, normalize);
  if (result.ok) announceEntityWrite(CHEQUES_STORAGE_KEY);
  return result.ok;
}

function readStored() {
  cheques = loadJsonRecords(CHEQUES_STORAGE_KEY, isCheque, normalize) ?? [];
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  readStored();
}

/** Re-read after another tab wrote — browser-local only. */
export function reloadChequesFromStorage(): void {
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

const EMPTY: readonly ChequeRecord[] = [];

export function useCheques(): readonly ChequeRecord[] {
  return useSyncExternalStore(subscribe, () => cheques, () => EMPTY);
}

export function listCheques(): readonly ChequeRecord[] {
  ensureHydrated();
  return cheques;
}

export function getChequeById(id: string): ChequeRecord | undefined {
  ensureHydrated();
  return cheques.find((c) => c.id === id || c.number === id);
}

/* ─────────────────────────── Balance queries ─────────────────────────── */

/**
 * Cheques that currently credit a party's account: recorded on or before
 * `asOf` and not bounced / cancelled by then. Collected / cleared cheques keep
 * crediting (the money arrived / left).
 */
export function chequeCredits(opts: {
  direction: ChequeDirection;
  partyId?: string;
  asOf?: string;
}): ChequeRecord[] {
  ensureHydrated();
  return cheques.filter((c) => {
    if (c.direction !== opts.direction) return false;
    if (opts.partyId && c.partyId !== opts.partyId) return false;
    if (opts.asOf && c.documentDate > opts.asOf) return false;
    const reversed = c.status === "bounced" || c.status === "cancelled";
    if (!reversed) return true;
    // Reversed later than asOf → still counted at asOf.
    return Boolean(opts.asOf && c.closedOn && c.closedOn > opts.asOf);
  });
}

/** All cheques of a party in a direction (statement lines incl. reversals). */
export function chequesForParty(direction: ChequeDirection, partyId: string): ChequeRecord[] {
  ensureHydrated();
  return cheques.filter((c) => c.direction === direction && c.partyId === partyId);
}

export function chequeCreditByCurrency(direction: ChequeDirection, partyId: string, asOf?: string): { USD: number; EGP: number } {
  const out = { USD: 0, EGP: 0 };
  for (const c of chequeCredits({ direction, partyId, asOf })) out[c.currency] += c.amount;
  return out;
}

/* ─────────────────────────── Writes ─────────────────────────── */

function log(entityId: string, action: string, summaryEn: string, summaryAr: string) {
  try {
    logClientActivity({ entityType: "cheque", entityId, action, summaryEn, summaryAr });
  } catch {
    /* activity is best-effort */
  }
}

function commit(next: readonly ChequeRecord[], before: readonly ChequeRecord[]) {
  cheques = next;
  if (!persist()) {
    cheques = before;
    throw new ChequeError("persist-failed");
  }
  emit();
}

function assertBank(bankAccountId: string, currency: ChequeRecord["currency"]) {
  const bank = getBankAccountById(bankAccountId);
  if (!bank) throw new ChequeError("bank-required");
  if (bank.status !== "active") throw new ChequeError("bank-inactive");
  if (bank.currency !== currency) throw new ChequeError("currency-mismatch");
}

function parseValues(values: ChequeFormValues) {
  const partyId = values.partyId.trim();
  if (!partyId) throw new ChequeError("party-required");
  const party = values.direction === "received" ? getCustomerById(partyId) : getSupplierById(partyId);
  if (!party) throw new ChequeError("party-not-found");
  const chequeNumber = values.chequeNumber.trim();
  if (!chequeNumber) throw new ChequeError("cheque-number-required");
  const amount = Number(values.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new ChequeError("invalid-amount");
  if (!values.dueDate) throw new ChequeError("due-date-required");
  if (values.issueDate && values.dueDate < values.issueDate) throw new ChequeError("due-before-issue");
  const bankAccountId: string | null = values.bankAccountId.trim() || null;
  if (values.direction === "issued") {
    if (!bankAccountId) throw new ChequeError("bank-required");
    assertBank(bankAccountId, values.currency);
  } else if (bankAccountId) {
    assertBank(bankAccountId, values.currency);
  }
  return { partyId, chequeNumber, amount: Math.round(amount * 100) / 100, bankAccountId };
}

function duplicateOf(values: ChequeFormValues, chequeNumber: string, selfId?: string) {
  return cheques.find(
    (c) =>
      c.id !== selfId &&
      c.direction === values.direction &&
      c.chequeNumber.toLowerCase() === chequeNumber.toLowerCase() &&
      (values.direction === "issued"
        ? c.bankAccountId === values.bankAccountId.trim()
        : c.drawerBank.toLowerCase() === values.drawerBank.trim().toLowerCase()) &&
      c.status !== "bounced" &&
      c.status !== "cancelled",
  );
}

/** TA3-CHQ-01 — record a received or issued cheque. Its balance effect starts now. */
export function createCheque(values: ChequeFormValues): ChequeRecord {
  ensureHydrated();
  const parsed = parseValues(values);
  if (duplicateOf(values, parsed.chequeNumber)) throw new ChequeError("duplicate");
  const now = nowIso();
  const prefix = values.direction === "received" ? "CHR" : "CHI";
  const record = normalize({
    id: generatePrefixedId("chq", cheques.map((c) => c.id)),
    number: generatePrefixedId(prefix, cheques.filter((c) => c.direction === values.direction).map((c) => c.number), 4),
    direction: values.direction,
    chequeNumber: parsed.chequeNumber,
    partyId: parsed.partyId,
    drawerBank: values.drawerBank,
    bankAccountId: parsed.bankAccountId,
    amount: parsed.amount,
    currency: values.currency,
    issueDate: values.issueDate || todayIsoDate(),
    dueDate: values.dueDate,
    documentDate: values.documentDate || todayIsoDate(),
    closedOn: null,
    status: values.direction === "received" ? "received" : "issued",
    notes: values.notes,
    depositedAt: null,
    closedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  commit([record, ...cheques], cheques);
  log(
    record.id,
    "create",
    `${record.direction === "received" ? "Received" : "Issued"} cheque ${record.chequeNumber} (${record.number})`,
    `${record.direction === "received" ? "استلام" : "إصدار"} شيك ${record.chequeNumber} (${record.number})`,
  );
  return record;
}

/**
 * Edit before the bank acts (received / issued). Party, amount and currency are
 * fixed once recorded — bounce / cancel and re-record to change them.
 */
export function updateCheque(id: string, values: ChequeFormValues): ChequeRecord {
  ensureHydrated();
  const found = getChequeById(id);
  if (!found) throw new ChequeError("not-found");
  if (found.status !== "received" && found.status !== "issued") throw new ChequeError("not-editable");
  if (
    values.direction !== found.direction ||
    values.partyId.trim() !== found.partyId ||
    values.currency !== found.currency ||
    Math.abs(Number(values.amount) - found.amount) > 0.004
  ) {
    throw new ChequeError("locked-fields");
  }
  const parsed = parseValues(values);
  if (duplicateOf(values, parsed.chequeNumber, found.id)) throw new ChequeError("duplicate");
  const updated = normalize({
    ...found,
    chequeNumber: parsed.chequeNumber,
    drawerBank: values.drawerBank,
    bankAccountId: parsed.bankAccountId,
    issueDate: values.issueDate || found.issueDate,
    dueDate: values.dueDate,
    documentDate: values.documentDate || found.documentDate,
    notes: values.notes,
    updatedAt: nowIso(),
  });
  commit(cheques.map((c) => (c.id === found.id ? updated : c)), cheques);
  log(found.id, "update", `Updated cheque ${updated.number}`, `تعديل شيك ${updated.number}`);
  return updated;
}

function move(c: ChequeRecord, delta: number, noteEn: string, noteAr: string) {
  if (!c.bankAccountId) throw new ChequeError("bank-required");
  try {
    __applyBankMovement(c.bankAccountId, delta, c.id, noteEn, noteAr, "cheque");
  } catch (err) {
    if (err instanceof BankAccountError && err.code === "insufficient-funds") throw new ChequeError("insufficient-funds");
    if (err instanceof BankAccountError && err.code === "inactive") throw new ChequeError("bank-inactive");
    throw err;
  }
}

function transition(
  id: string,
  from: readonly ChequeStatus[],
  to: ChequeStatus,
  patch: (c: ChequeRecord) => Partial<ChequeRecord>,
  sideEffect?: { apply: (c: ChequeRecord) => void; undo: (c: ChequeRecord) => void },
): ChequeRecord {
  ensureHydrated();
  const found = getChequeById(id);
  if (!found) throw new ChequeError("not-found");
  if (found.status === to) return found;
  if (!from.includes(found.status)) throw new ChequeError("invalid-transition");
  const next = normalize({ ...found, ...patch(found), status: to, updatedAt: nowIso() });
  sideEffect?.apply(next);
  const before = cheques;
  cheques = cheques.map((c) => (c.id === found.id ? next : c));
  if (!persist()) {
    cheques = before;
    try {
      sideEffect?.undo(next);
    } catch {
      /* best-effort FE compensation */
    }
    throw new ChequeError("persist-failed");
  }
  emit();
  return next;
}

/** TA3-CHQ-02 — hand a received cheque to our bank (same currency). */
export function depositCheque(id: string, bankAccountId: string): ChequeRecord {
  const found = getChequeById(id);
  if (!found) throw new ChequeError("not-found");
  if (found.direction !== "received") throw new ChequeError("invalid-transition");
  if (!bankAccountId.trim()) throw new ChequeError("bank-required");
  assertBank(bankAccountId.trim(), found.currency);
  const out = transition(id, ["received"], "deposited", () => ({ bankAccountId: bankAccountId.trim(), depositedAt: nowIso() }));
  log(id, "deposit", `Deposited cheque ${out.number}`, `إيداع شيك ${out.number}`);
  return out;
}

/** TA3-CHQ-02 — the bank collected it: money in. */
export function collectCheque(id: string, on: string = todayIsoDate()): ChequeRecord {
  const out = transition(
    id,
    ["deposited"],
    "collected",
    () => ({ closedOn: on, closedAt: nowIso() }),
    {
      apply: (c) => move(c, c.amount, `Cheque collected ${c.chequeNumber} (${c.number})`, `تحصيل شيك ${c.chequeNumber} (${c.number})`),
      undo: (c) => move(c, -c.amount, `Rollback cheque ${c.number}`, `تراجع شيك ${c.number}`),
    },
  );
  log(id, "collect", `Collected cheque ${out.number}`, `تحصيل شيك ${out.number}`);
  return out;
}

/** TA3-CHQ-02 — bounced: no money moved, the customer owes it again. */
export function bounceCheque(id: string, on: string = todayIsoDate()): ChequeRecord {
  const out = transition(id, ["received", "deposited"], "bounced", () => ({ closedOn: on, closedAt: nowIso() }));
  log(id, "bounce", `Cheque bounced ${out.number}`, `ارتداد شيك ${out.number}`);
  return out;
}

/** TA3-CHQ-03 — our cheque was paid by the bank: money out. */
export function clearCheque(id: string, on: string = todayIsoDate()): ChequeRecord {
  const found = getChequeById(id);
  if (found && found.status === "issued" && found.bankAccountId) {
    const bank = getBankAccountById(found.bankAccountId);
    if (bank && bank.balance + 0.009 < found.amount) throw new ChequeError("insufficient-funds");
  }
  const out = transition(
    id,
    ["issued"],
    "cleared",
    () => ({ closedOn: on, closedAt: nowIso() }),
    {
      apply: (c) => move(c, -c.amount, `Cheque cleared ${c.chequeNumber} (${c.number})`, `صرف شيك ${c.chequeNumber} (${c.number})`),
      undo: (c) => move(c, c.amount, `Rollback cheque ${c.number}`, `تراجع شيك ${c.number}`),
    },
  );
  log(id, "clear", `Cleared cheque ${out.number}`, `صرف شيك ${out.number}`);
  return out;
}

/** TA3-CHQ-03 — cancelled before clearing: we owe the supplier again. */
export function cancelCheque(id: string, on: string = todayIsoDate()): ChequeRecord {
  const out = transition(id, ["issued"], "cancelled", () => ({ closedOn: on, closedAt: nowIso() }));
  log(id, "cancel", `Cancelled cheque ${out.number}`, `إلغاء شيك ${out.number}`);
  return out;
}

/* ─────────────────────────── Due list ─────────────────────────── */

function dayNumber(iso: string): number {
  return Math.round(new Date(`${iso.slice(0, 10)}T12:00:00Z`).getTime() / 86_400_000);
}

/** Days from `asOf` to the cheque's due date (negative = past due). */
export function chequeDaysToDue(c: Pick<ChequeRecord, "dueDate">, asOf: string = todayIsoDate()): number {
  return dayNumber(c.dueDate) - dayNumber(asOf);
}

/** TA3-CHQ-04 — open cheques due within `days` (past-due included), soonest first. */
export function chequesDueWithin(days: number, asOf: string = todayIsoDate(), direction?: ChequeDirection): ChequeRecord[] {
  ensureHydrated();
  return cheques
    .filter((c) => isChequeOpen(c) && (!direction || c.direction === direction) && chequeDaysToDue(c, asOf) <= days)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.number.localeCompare(b.number));
}

export function exportChequesCsv(rows: readonly ChequeRecord[], partyName: (c: ChequeRecord) => string): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = "number,direction,chequeNumber,party,drawerBank,bankAccount,amount,currency,issueDate,dueDate,recordedOn,status,closedOn,notes";
  const body = rows.map((r) =>
    [
      r.number,
      r.direction,
      r.chequeNumber,
      partyName(r),
      r.drawerBank,
      r.bankAccountId ? (getBankAccountById(r.bankAccountId)?.code ?? r.bankAccountId) : "",
      r.amount.toFixed(2),
      r.currency,
      r.issueDate,
      r.dueDate,
      r.documentDate,
      r.status,
      r.closedOn ?? "",
      r.notes,
    ]
      .map(cell)
      .join(","),
  );
  return [header, ...body].join("\n");
}

export function __resetChequesStoreForTests(seed: readonly ChequeRecord[] = []): void {
  cheques = seed.map(normalize);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) persist();
  emit();
}
