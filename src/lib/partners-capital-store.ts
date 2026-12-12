"use client";

import { useSyncExternalStore } from "react";

import { __applyBankMovement, getBankAccountById } from "@/lib/bank-accounts-store";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
  retirePrefixedId,
} from "@/lib/browser-entity-store";
import { __applyCashboxMovement, getCashboxById } from "@/lib/cashboxes-store";
import { convertEgpToUsd, convertUsdToEgp } from "@/lib/exchange-rates-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  CapitalContributionRecord,
  ContributionShareMode,
  ContributionStatus,
  OwnershipMethod,
  OwnershipScheduleEntry,
  PartnerCapitalSummaryRow,
  PartnerCapitalTimelinePoint,
  PartnerFormValues,
  PartnerRecord,
  PartnersCapitalDashboard,
  PartnerStatementRow,
  PartnerStatus,
  PartnerWithdrawalRecord,
  ProfitDistributionLine,
  ProfitDistributionRecord,
  WithdrawalClassification,
  WithdrawalStatus,
} from "@/types/partner-capital";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

const PARTNERS_KEY = "azzam-marine:partners:v1";
const CONTRIBUTIONS_KEY = "azzam-marine:partner-contributions:v1";
const OWNERSHIP_KEY = "azzam-marine:partner-ownership:v1";
const WITHDRAWALS_KEY = "azzam-marine:partner-withdrawals:v1";
const DISTRIBUTIONS_KEY = "azzam-marine:partner-distributions:v1";
const META_KEY = "azzam-marine:partners-meta:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let partners: readonly PartnerRecord[] = [];
let contributions: readonly CapitalContributionRecord[] = [];
let ownershipEntries: readonly OwnershipScheduleEntry[] = [];
let withdrawals: readonly PartnerWithdrawalRecord[] = [];
let distributions: readonly ProfitDistributionRecord[] = [];
/** Default DEC-TA2-PIC-OWN (a): ownership from cumulative posted capital. */
let ownershipMethod: OwnershipMethod = "capital_pro_rata";
let hydrated = false;
let hydrateScheduled = false;

const EMPTY_DASHBOARD: PartnersCapitalDashboard = {
  partnerCount: 0,
  activeCount: 0,
  totalCapital: 0,
  ownershipMethod: "capital_pro_rata",
  ownershipTotal: 0,
  totalAllocatedProfit: 0,
  totalDistributed: 0,
  totalWithdrawals: 0,
  totalOutstanding: 0,
  fxMissingCount: 0,
  capitalTimeline: [],
  rows: [],
};

/** Bumped on every emit — lets range-scoped views recompute on any ledger change. */
let revision = 0;

/** Stable snapshot for useSyncExternalStore — must not allocate a new object each read. */
let dashboardSnapshot: PartnersCapitalDashboard = EMPTY_DASHBOARD;

function refreshDashboardSnapshot(): void {
  dashboardSnapshot = hydrated
    ? buildPartnersCapitalDashboard()
    : EMPTY_DASHBOARD;
}

function emit() {
  revision += 1;
  refreshDashboardSnapshot();
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function loadSimple<T>(
  key: string,
  guard: (v: unknown) => v is T,
): T[] {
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

function saveSimple<T>(key: string, records: readonly T[]): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  storage.setItem(key, JSON.stringify({ version: 1, records }));
}

function isPartner(value: unknown): value is PartnerRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<PartnerRecord>;
  return typeof r.id === "string" && typeof r.code === "string";
}

function isContribution(value: unknown): value is CapitalContributionRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<CapitalContributionRecord>;
  return typeof r.id === "string" && typeof r.partnerId === "string";
}

function normalizePartner(raw: PartnerRecord): PartnerRecord {
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    phone: raw.phone?.trim() ?? "",
    email: raw.email?.trim() ?? "",
    addressEn: raw.addressEn?.trim() ?? "",
    addressAr: raw.addressAr?.trim() ?? "",
    entryDate: raw.entryDate || todayIsoDate(),
    status: raw.status === "inactive" ? "inactive" : "active",
    notes: raw.notes?.trim() ?? "",
    createdAt: raw.createdAt || todayIsoDate(),
    updatedAt: raw.updatedAt || todayIsoDate(),
  };
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const storedPartners = loadJsonRecords(
    PARTNERS_KEY,
    isPartner,
    normalizePartner,
  );
  partners = storedPartners ?? [];
  if (!storedPartners) saveJsonRecords(PARTNERS_KEY, partners, normalizePartner);

  contributions = loadSimple(CONTRIBUTIONS_KEY, isContribution);
  ownershipEntries = loadSimple(OWNERSHIP_KEY, (v): v is OwnershipScheduleEntry =>
    Boolean(v && typeof v === "object" && typeof (v as OwnershipScheduleEntry).id === "string"),
  );
  withdrawals = loadSimple(WITHDRAWALS_KEY, (v): v is PartnerWithdrawalRecord =>
    Boolean(v && typeof v === "object" && typeof (v as PartnerWithdrawalRecord).id === "string"),
  );
  distributions = loadSimple(DISTRIBUTIONS_KEY, (v): v is ProfitDistributionRecord =>
    Boolean(v && typeof v === "object" && typeof (v as ProfitDistributionRecord).id === "string"),
  );

  try {
    const meta = getBrowserLocalStorage()?.getItem(META_KEY);
    if (meta) {
      const parsed = JSON.parse(meta) as { ownershipMethod?: OwnershipMethod };
      if (parsed.ownershipMethod === "manual_schedule") {
        ownershipMethod = "manual_schedule";
      } else if (parsed.ownershipMethod === "capital_pro_rata") {
        ownershipMethod = "capital_pro_rata";
      }
    }
  } catch {
    /* ignore */
  }
}

function persistMeta(): void {
  const storage = getBrowserLocalStorage();
  if (!storage) return;
  storage.setItem(
    META_KEY,
    JSON.stringify({ ownershipMethod, version: 1 }),
  );
}

function applyTreasuryInflow(input: {
  amount: number;
  currency: "USD" | "EGP";
  referenceId: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  noteEn: string;
  noteAr: string;
  signedAmount: number;
}): void {
  const cashboxId = input.cashboxId?.trim() || null;
  const bankAccountId = input.bankAccountId?.trim() || null;
  if (!cashboxId && !bankAccountId) return;

  if (cashboxId && bankAccountId) throw new Error("dual-funding");

  if (cashboxId) {
    const box = getCashboxById(cashboxId);
    if (!box) throw new Error("cashbox-not-found");
    if (box.currency !== input.currency) throw new Error("currency-mismatch");
    __applyCashboxMovement(
      cashboxId,
      input.signedAmount,
      input.referenceId,
      input.noteEn,
      input.noteAr,
      "partner-capital",
    );
    return;
  }

  if (bankAccountId) {
    const bank = getBankAccountById(bankAccountId);
    if (!bank) throw new Error("bank-not-found");
    if (bank.currency !== input.currency) throw new Error("currency-mismatch");
    __applyBankMovement(
      bankAccountId,
      input.signedAmount,
      input.referenceId,
      input.noteEn,
      input.noteAr,
      "partner-capital",
    );
  }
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

export function usePartners(): readonly PartnerRecord[] {
  return useSyncExternalStore(subscribe, () => partners, () => []);
}

export function usePartnersHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => hydrated, () => false);
}

/** Live posted capital total — updates on contribution/partner emits. */
export function usePostedPartnerCapitalTotal(): number {
  return useSyncExternalStore(
    subscribe,
    () => computeTotalPostedPartnerCapital(),
    () => 0,
  );
}

/** Ledger revision — changes on any partner / contribution / withdrawal / distribution write. */
export function usePartnersRevision(): number {
  return useSyncExternalStore(subscribe, () => revision, () => 0);
}

export function usePartnersCapitalDashboard(): PartnersCapitalDashboard {
  return useSyncExternalStore(
    subscribe,
    () => dashboardSnapshot,
    () => EMPTY_DASHBOARD,
  );
}

export function getOwnershipMethod(): OwnershipMethod {
  ensureHydrated();
  return ownershipMethod;
}

export function setOwnershipMethod(method: OwnershipMethod): OwnershipMethod {
  ensureHydrated();
  ownershipMethod = method;
  persistMeta();
  emit();
  try {
    logClientActivity({
      entityType: "partner_ownership",
      entityId: "method",
      action: "update",
      summaryEn: `Ownership method set to ${method}`,
      summaryAr:
        method === "capital_pro_rata"
          ? "طريقة الملكية: نسبة من رأس المال"
          : "طريقة الملكية: جدول يدوي",
    });
  } catch {
    /* ignore */
  }
  return ownershipMethod;
}

/** Next auto partner code (PTR-NNN) — not editable in UI. */
export function peekNextPartnerCode(): string {
  ensureHydrated();
  return generatePrefixedId(
    "PTR",
    partners.map((p) => p.code),
    3,
  );
}

export function listPartners(): readonly PartnerRecord[] {
  ensureHydrated();
  return partners;
}

export function getPartnerById(id: string): PartnerRecord | undefined {
  ensureHydrated();
  const key = id.trim();
  return partners.find((p) => p.id === key || p.code === key.toUpperCase());
}

export function listContributions(partnerId?: string): readonly CapitalContributionRecord[] {
  ensureHydrated();
  const rows = contributions;
  if (!partnerId) return rows;
  return rows.filter((c) => c.partnerId === partnerId);
}

export function listOwnershipSchedule(): readonly OwnershipScheduleEntry[] {
  ensureHydrated();
  return [...ownershipEntries].sort((a, b) =>
    a.effectiveDate.localeCompare(b.effectiveDate),
  );
}

export function listPartnerWithdrawals(
  partnerId?: string,
): readonly PartnerWithdrawalRecord[] {
  ensureHydrated();
  if (!partnerId) return withdrawals;
  return withdrawals.filter((w) => w.partnerId === partnerId);
}

export function listProfitDistributions(): readonly ProfitDistributionRecord[] {
  ensureHydrated();
  return distributions;
}

export const EMPTY_PARTNER_FORM: PartnerFormValues = {
  code: "",
  nameEn: "",
  nameAr: "",
  phone: "",
  email: "",
  addressEn: "",
  addressAr: "",
  entryDate: todayIsoDate(),
  status: "active",
  notes: "",
};

export function createPartner(values: PartnerFormValues): PartnerRecord {
  ensureHydrated();
  if (!values.nameEn.trim() || !values.nameAr.trim()) throw new Error("required");
  // Codes are always system-assigned — ignore any client-supplied code.
  const code = peekNextPartnerCode();
  const stamp = nowIso();
  const record = normalizePartner({
    ...values,
    id: generatePrefixedId(
      "ptr",
      partners.map((p) => p.id),
    ),
    code,
    createdAt: stamp,
    updatedAt: stamp,
  });
  partners = [record, ...partners];
  saveJsonRecords(PARTNERS_KEY, partners, normalizePartner);
  emit();
  try {
    logClientActivity({
      entityType: "partner",
      entityId: record.id,
      action: "create",
      summaryEn: `Created partner ${record.code}`,
      summaryAr: `إنشاء شريك ${record.code}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/**
 * Capital amount required so the new contribution yields `targetPercent`
 * of company capital after posting: C = T × P / (100 − P).
 */
export function contributionAmountForOwnershipPercent(
  targetPercent: number,
  asOfDate?: string,
): number {
  ensureHydrated();
  const p = Number(targetPercent);
  if (!(p > 0) || p >= 100) throw new Error("invalid-percent");
  const d = (asOfDate || todayIsoDate()).slice(0, 10);
  const total = computeTotalPostedPartnerCapital(d);
  if (!(total > 0)) throw new Error("need-base-capital");
  return Math.round(((total * p) / (100 - p)) * 100) / 100;
}

export function appendContribution(input: {
  partnerId: string;
  amount: number;
  currency?: "USD" | "EGP";
  contributionDate?: string;
  paymentMethod?: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  reference?: string;
  notes?: string;
  status?: ContributionStatus;
}): CapitalContributionRecord {
  ensureHydrated();
  const partner = getPartnerById(input.partnerId);
  if (!partner) throw new Error("partner-not-found");
  const amount = Number(input.amount);
  if (!(amount > 0)) throw new Error("invalid-amount");
  const currency = input.currency ?? "EGP";
  const status: ContributionStatus = input.status ?? "posted";
  const contributionDate = (input.contributionDate || todayIsoDate()).slice(0, 10);
  const record: CapitalContributionRecord = {
    id: generatePrefixedId(
      "pct",
      contributions.map((c) => c.id),
    ),
    partnerId: input.partnerId,
    amount,
    currency,
    contributionDate,
    paymentMethod: input.paymentMethod?.trim() || "cash",
    cashboxId: input.cashboxId?.trim() || null,
    bankAccountId: input.bankAccountId?.trim() || null,
    reference: input.reference?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    status,
    createdAt: nowIso(),
  };

  if (status === "posted") {
    applyTreasuryInflow({
      amount,
      currency,
      referenceId: record.id,
      cashboxId: record.cashboxId,
      bankAccountId: record.bankAccountId,
      signedAmount: amount,
      noteEn: `Partner capital ${partner.code} +${amount} ${currency}`,
      noteAr: `رأس مال شريك ${partner.code} +${amount} ${currency}`,
    });
  }

  contributions = [record, ...contributions];
  saveSimple(CONTRIBUTIONS_KEY, contributions);
  emit();
  try {
    logClientActivity({
      entityType: "partner_contribution",
      entityId: record.id,
      action: "create",
      summaryEn: `Partner contribution ${amount} ${record.currency} (${partner.code})`,
      summaryAr: `مساهمة شريك ${partner.code}: ${amount} ${record.currency}`,
    });
  } catch {
    /* ignore */
  }
  return record;
}

/**
 * Record capital share as money or as ownership % of company capital.
 * Percent mode derives the cash contribution from current posted capital
 * (capital_pro_rata): C = T × P / (100 − P).
 */
export function recordPartnerShare(input: {
  partnerId: string;
  mode: ContributionShareMode;
  /** Required when mode === "amount". */
  amount?: number;
  /** Required when mode === "percent" (0 < p < 100). */
  percent?: number;
  currency?: "USD" | "EGP";
  contributionDate?: string;
  paymentMethod?: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  reference?: string;
  notes?: string;
}): CapitalContributionRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    if (input.mode === "amount") {
      return appendContribution({
        partnerId: input.partnerId,
        amount: Number(input.amount),
        currency: input.currency,
        contributionDate: input.contributionDate,
        paymentMethod: input.paymentMethod,
        cashboxId: input.cashboxId,
        bankAccountId: input.bankAccountId,
        reference: input.reference,
        notes: input.notes,
      });
    }
  
    const percent = Number(input.percent);
    const amountEgp = contributionAmountForOwnershipPercent(
      percent,
      input.contributionDate,
    );
    // Capital base is EGP; a USD contribution needs the dated FX rate.
    let amount = amountEgp;
    if ((input.currency ?? "EGP") === "USD") {
      const usd = convertEgpToUsd(amountEgp, input.contributionDate);
      if (usd == null) throw new Error("fx-missing");
      amount = usd;
    }
    const note =
      input.notes?.trim() ||
      `Ownership target ${percent}% → contribution ${amount}`;
    return appendContribution({
      partnerId: input.partnerId,
      amount,
      currency: input.currency,
      contributionDate: input.contributionDate,
      paymentMethod: input.paymentMethod,
      cashboxId: input.cashboxId,
      bankAccountId: input.bankAccountId,
      reference: input.reference,
      notes: note,
    });
  });
}

export function validateOwnershipPercents(
  partnerPercentages: Record<string, number>,
): void {
  const total = Object.values(partnerPercentages).reduce((s, p) => s + p, 0);
  const rounded = Math.round(total * 100) / 100;
  if (Math.abs(rounded - 100) > 0.01) throw new Error("ownership-not-100");
}

export function addOwnershipScheduleEntry(input: {
  effectiveDate: string;
  partnerPercentages: Record<string, number>;
  notes?: string;
}): OwnershipScheduleEntry {
  ensureHydrated();
  validateOwnershipPercents(input.partnerPercentages);
  const entry: OwnershipScheduleEntry = {
    id: generatePrefixedId(
      "own",
      ownershipEntries.map((e) => e.id),
    ),
    effectiveDate: input.effectiveDate.slice(0, 10),
    partnerPercentages: { ...input.partnerPercentages },
    notes: input.notes?.trim() ?? "",
    createdAt: nowIso(),
  };
  ownershipEntries = [...ownershipEntries, entry];
  saveSimple(OWNERSHIP_KEY, ownershipEntries);
  emit();
  try {
    logClientActivity({
      entityType: "partner_ownership",
      entityId: entry.id,
      action: "create",
      summaryEn: `Ownership schedule effective ${entry.effectiveDate}`,
      summaryAr: `جدول ملكية بتاريخ ${entry.effectiveDate}`,
    });
  } catch {
    /* ignore */
  }
  return entry;
}

export function resolveOwnershipAsOf(
  asOfDate: string,
): Record<string, number> {
  ensureHydrated();
  const d = asOfDate.slice(0, 10);
  if (ownershipMethod === "capital_pro_rata") {
    const totals = new Map<string, number>();
    let sum = 0;
    for (const p of partners) {
      const amt = netCapitalForPartner(p.id, d);
      if (amt <= 0) continue;
      totals.set(p.id, amt);
      sum += amt;
    }
    if (sum <= 0) return {};
    const out: Record<string, number> = {};
    for (const [pid, amt] of totals) {
      out[pid] = Math.round((amt / sum) * 10000) / 100;
    }
    return out;
  }
  const entries = listOwnershipSchedule().filter((e) => e.effectiveDate <= d);
  const latest = entries.at(-1);
  return latest ? { ...latest.partnerPercentages } : {};
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * EGP base amount for a ledger line. USD lines convert at the FX rate in
 * force on the transaction date; with no rate the line is excluded (null)
 * instead of being summed as if it were EGP.
 */
function baseEgp(
  amount: number,
  currency: "USD" | "EGP",
  date: string,
): number | null {
  if (currency !== "USD") return amount;
  return convertUsdToEgp(amount, date.slice(0, 10));
}

function contributionEgp(c: CapitalContributionRecord): number {
  return baseEgp(c.amount, c.currency, c.contributionDate) ?? 0;
}

function withdrawalEgp(w: PartnerWithdrawalRecord): number {
  return baseEgp(w.amount, w.currency, w.withdrawalDate) ?? 0;
}

function countFxMissing(): number {
  let n = 0;
  for (const c of contributions) {
    if (c.status === "posted" && baseEgp(c.amount, c.currency, c.contributionDate) == null) n += 1;
  }
  for (const w of withdrawals) {
    if (w.status === "posted" && baseEgp(w.amount, w.currency, w.withdrawalDate) == null) n += 1;
  }
  return n;
}

/** Contributions − capital reductions (EGP base) up to `asOf`. */
function netCapitalForPartner(partnerId: string, asOf?: string): number {
  const d = asOf?.slice(0, 10);
  let total = 0;
  for (const c of contributions) {
    if (c.partnerId !== partnerId || c.status !== "posted") continue;
    if (d && c.contributionDate > d) continue;
    total += contributionEgp(c);
  }
  for (const w of withdrawals) {
    if (w.partnerId !== partnerId || w.status !== "posted") continue;
    if (w.classification !== "capital_reduction") continue;
    if (d && w.withdrawalDate > d) continue;
    total -= withdrawalEgp(w);
  }
  return round2(total);
}

export function computePostedCapitalForPartner(
  partnerId: string,
  asOf?: string,
): number {
  ensureHydrated();
  return netCapitalForPartner(partnerId, asOf);
}

export function computeTotalPostedPartnerCapital(asOf?: string): number {
  ensureHydrated();
  return round2(
    partners.reduce((s, p) => s + netCapitalForPartner(p.id, asOf), 0),
  );
}

/** Cumulative entitlement / paid / offsets for one partner up to `asOf`. */
function partnerEntitlementPosition(partnerId: string, asOf?: string) {
  const d = asOf?.slice(0, 10);
  let entitlement = 0;
  for (const dist of distributions) {
    if (d && dist.distributionDate > d) continue;
    const line = dist.lines.find((l) => l.partnerId === partnerId);
    if (line) entitlement += line.allocatedAmount;
  }
  let paid = 0;
  let advances = 0;
  let draws = 0;
  for (const w of withdrawals) {
    if (w.partnerId !== partnerId || w.status !== "posted") continue;
    if (d && w.withdrawalDate > d) continue;
    const egp = withdrawalEgp(w);
    if (w.classification === "approved_profit_distribution") paid += egp;
    else if (w.classification === "advance_against_profit") advances += egp;
    else if (w.classification === "current_account_draw") draws += egp;
  }
  return {
    entitlement: round2(entitlement),
    paid: round2(paid),
    advances: round2(advances),
    draws: round2(draws),
    /**
     * Outstanding due = entitlement − distributed − classified offsets.
     * Default offsets (pending DEC-TA2-PIC-WD): advances against profit and
     * current-account draws. Capital reductions never offset entitlement.
     */
    outstanding: round2(entitlement - paid - advances - draws),
  };
}

/** Remaining approved entitlement a partner can still be paid. */
export function partnerUnpaidEntitlement(partnerId: string): number {
  ensureHydrated();
  const pos = partnerEntitlementPosition(partnerId);
  return round2(pos.entitlement - pos.paid);
}

export function recordPartnerWithdrawal(input: {
  partnerId: string;
  amount: number;
  currency?: "USD" | "EGP";
  withdrawalDate?: string;
  classification: WithdrawalClassification;
  paymentMethod?: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  reference?: string;
  notes?: string;
  status?: WithdrawalStatus;
}): PartnerWithdrawalRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const partner = getPartnerById(input.partnerId);
    if (!partner) throw new Error("partner-not-found");
    const amount = Number(input.amount);
    if (!(amount > 0)) throw new Error("invalid-amount");
    const currency = input.currency ?? "EGP";
    const status: WithdrawalStatus = input.status ?? "posted";
    const withdrawalDate = (input.withdrawalDate || todayIsoDate()).slice(0, 10);
    if (status === "posted") {
      const egp = baseEgp(amount, currency, withdrawalDate);
      if (egp == null) throw new Error("fx-missing");
      if (input.classification === "capital_reduction") {
        if (egp > netCapitalForPartner(partner.id, withdrawalDate) + 0.005) {
          throw new Error("exceeds-capital");
        }
      }
      if (input.classification === "approved_profit_distribution") {
        const pos = partnerEntitlementPosition(partner.id, withdrawalDate);
        if (egp > pos.entitlement - pos.paid + 0.005) {
          throw new Error("exceeds-entitlement");
        }
      }
    }
    const record: PartnerWithdrawalRecord = {
      id: generatePrefixedId(
        "pwd",
        withdrawals.map((w) => w.id),
      ),
      partnerId: input.partnerId,
      amount,
      currency,
      withdrawalDate,
      paymentMethod: input.paymentMethod?.trim() || "cash",
      cashboxId: input.cashboxId?.trim() || null,
      bankAccountId: input.bankAccountId?.trim() || null,
      classification: input.classification,
      reference: input.reference?.trim() ?? "",
      notes: input.notes?.trim() ?? "",
      status,
      createdAt: nowIso(),
    };
  
    if (status === "posted") {
      applyTreasuryInflow({
        amount,
        currency,
        referenceId: record.id,
        cashboxId: record.cashboxId,
        bankAccountId: record.bankAccountId,
        signedAmount: -amount,
        noteEn: `Partner draw ${partner.code} −${amount} ${currency} (${input.classification})`,
        noteAr: `سحب شريك ${partner.code} −${amount} ${currency}`,
      });
    }
  
    withdrawals = [record, ...withdrawals];
    saveSimple(WITHDRAWALS_KEY, withdrawals);
    emit();
    try {
      logClientActivity({
        entityType: "partner_withdrawal",
        entityId: record.id,
        action: "create",
        summaryEn: `Partner withdrawal ${amount} (${input.classification}) — not OpEx`,
        summaryAr: `سحب شريك ${amount} (${input.classification}) — ليس مصروف تشغيل`,
      });
    } catch {
      /* ignore */
    }
    return record;
  });
}

/**
 * Split `amount` by `shares` to the cent so the parts add up exactly
 * (largest remainder). Rounding each part on its own leaked money: three
 * 33.33% partners on 100,000 received 99,990 in total (AM-24).
 */
export function allocateByShares(amount: number, shares: readonly number[]): number[] {
  const totalShares = shares.reduce((s, x) => s + x, 0);
  if (!(totalShares > 0)) return shares.map(() => 0);
  const cents = Math.round(amount * 100);
  const exact = shares.map((s) => (cents * s) / totalShares);
  const floors = exact.map((x) => Math.floor(x));
  let left = cents - floors.reduce((s, x) => s + x, 0);
  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] = floors[i]! + 1;
    left -= 1;
  }
  return floors.map((c) => c / 100);
}

export function recordProfitDistribution(input: {
  fiscalYearId: string;
  fiscalYearCode: string;
  distributableProfit: number;
  currency?: "USD" | "EGP";
  distributionDate?: string;
  notes?: string;
}): ProfitDistributionRecord {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const distributableProfit = Number(input.distributableProfit);
    if (!(distributableProfit > 0)) throw new Error("invalid-amount");
    // TA2-PIC-04-07: one approved allocation per fiscal year / period.
    const dup = distributions.find((d) => d.fiscalYearId === input.fiscalYearId);
    if (dup) throw new Error("duplicate-distribution");
  
    const asOf = (input.distributionDate || todayIsoDate()).slice(0, 10);
    const ownership = resolveOwnershipAsOf(asOf);
    const entries = Object.entries(ownership);
    if (entries.length === 0) throw new Error("no-ownership");
    const ownershipSum = entries.reduce((s, [, pct]) => s + pct, 0);
    // TA2-PIC-03-02: allocation needs a complete 100% ownership base.
    if (Math.abs(ownershipSum - 100) > 0.05) throw new Error("ownership-not-100");
    const lines: ProfitDistributionLine[] = allocateByShares(
      distributableProfit,
      entries.map(([, pct]) => pct),
    ).map((allocatedAmount, i) => ({
      partnerId: entries[i]![0],
      ownershipPercent: entries[i]![1],
      allocatedAmount,
    }));
  
    const record: ProfitDistributionRecord = {
      id: generatePrefixedId(
        "pdi",
        distributions.map((d) => d.id),
      ),
      fiscalYearId: input.fiscalYearId,
      fiscalYearCode: input.fiscalYearCode,
      distributableProfit,
      currency: input.currency ?? "EGP",
      distributionDate: asOf,
      lines,
      notes: input.notes?.trim() ?? "",
      createdAt: nowIso(),
    };
    distributions = [record, ...distributions];
    saveSimple(DISTRIBUTIONS_KEY, distributions);
    emit();
    try {
      logClientActivity({
        entityType: "partner_distribution",
        entityId: record.id,
        action: "create",
        summaryEn: `Approved distributable profit ${distributableProfit} for ${input.fiscalYearCode}`,
        summaryAr: `توزيع ربح قابل للتوزيع ${distributableProfit} للسنة ${input.fiscalYearCode}`,
      });
    } catch {
      /* ignore */
    }
    return record;
  });
}

function inDateRange(iso: string, from?: string, to?: string): boolean {
  const d = iso.slice(0, 10);
  if (from && d < from.slice(0, 10)) return false;
  if (to && d > to.slice(0, 10)) return false;
  return true;
}

export function partnerStatement(
  partnerId: string,
  range?: { from?: string; to?: string },
): PartnerStatementRow | undefined {
  ensureHydrated();
  const partner = getPartnerById(partnerId);
  if (!partner) return undefined;
  const from = range?.from?.slice(0, 10);
  const to = (range?.to ?? todayIsoDate()).slice(0, 10);
  const before = (iso: string) => Boolean(from && iso.slice(0, 10) < from);

  let contribsBefore = 0;
  let contribsIn = 0;
  for (const c of contributions) {
    if (c.partnerId !== partner.id || c.status !== "posted") continue;
    const egp = contributionEgp(c);
    if (before(c.contributionDate)) contribsBefore += egp;
    else if (inDateRange(c.contributionDate, from, to)) contribsIn += egp;
  }

  let wdBefore = 0;
  let wdIn = 0;
  let reductionsIn = 0;
  let paidIn = 0;
  let advancesIn = 0;
  let drawsIn = 0;
  for (const w of withdrawals) {
    if (w.partnerId !== partner.id || w.status !== "posted") continue;
    const egp = withdrawalEgp(w);
    if (before(w.withdrawalDate)) {
      wdBefore += egp;
      continue;
    }
    if (!inDateRange(w.withdrawalDate, from, to)) continue;
    wdIn += egp;
    if (w.classification === "capital_reduction") reductionsIn += egp;
    else if (w.classification === "approved_profit_distribution") paidIn += egp;
    else if (w.classification === "advance_against_profit") advancesIn += egp;
    else drawsIn += egp;
  }

  let allocatedBefore = 0;
  let allocatedIn = 0;
  for (const dist of distributions) {
    const line = dist.lines.find((l) => l.partnerId === partner.id);
    if (!line) continue;
    if (before(dist.distributionDate)) allocatedBefore += line.allocatedAmount;
    else if (inDateRange(dist.distributionDate, from, to)) {
      allocatedIn += line.allocatedAmount;
    }
  }

  const ownershipPct = resolveOwnershipAsOf(to)[partner.id] ?? null;
  const openingBalance = round2(contribsBefore - wdBefore + allocatedBefore);
  const closingBalance = round2(openingBalance + contribsIn + allocatedIn - wdIn);
  const pos = partnerEntitlementPosition(partner.id, to);

  return {
    partnerId: partner.id,
    partnerCode: partner.code,
    nameEn: partner.nameEn,
    nameAr: partner.nameAr,
    openingBalance,
    capitalContributions: round2(contribsIn),
    capitalReductions: round2(reductionsIn),
    ownershipPercent: ownershipPct,
    allocatedProfit: round2(allocatedIn),
    approvedDistributions: round2(paidIn),
    withdrawals: round2(wdIn),
    advances: round2(advancesIn),
    currentDraws: round2(drawsIn),
    adjustments: 0,
    closingBalance,
    capitalBalance: netCapitalForPartner(partner.id, to),
    entitlementToDate: pos.entitlement,
    distributedToDate: pos.paid,
    withdrawalsToDate: round2(
      withdrawals
        .filter((w) => w.partnerId === partner.id && w.status === "posted" && w.withdrawalDate <= to)
        .reduce((sum, w) => sum + withdrawalEgp(w), 0),
    ),
    outstandingDue: pos.outstanding,
  };
}

export type PartnerLedgerKind =
  | "contribution"
  | "allocation"
  | WithdrawalClassification;

export interface PartnerLedgerRow {
  id: string;
  date: string;
  kind: PartnerLedgerKind;
  /** Original transaction amount / currency (allocations are EGP). */
  amount: number;
  currency: "USD" | "EGP";
  /** Signed effect on the partner balance in EGP base (null = FX missing). */
  effectEgp: number | null;
  balance: number;
  reference: string;
  /** Fiscal year code for allocations. */
  period?: string;
}

/** Dated movements with running balance — statement drill-down (TA2-PIC-06). */
export function partnerLedger(
  partnerId: string,
  range?: { from?: string; to?: string },
): { opening: number; rows: PartnerLedgerRow[]; closing: number } {
  ensureHydrated();
  const stmt = partnerStatement(partnerId, range);
  const from = range?.from?.slice(0, 10);
  const to = (range?.to ?? todayIsoDate()).slice(0, 10);
  if (!stmt) return { opening: 0, rows: [], closing: 0 };
  const raw: Omit<PartnerLedgerRow, "balance">[] = [];
  for (const c of contributions) {
    if (c.partnerId !== partnerId || c.status !== "posted") continue;
    if (!inDateRange(c.contributionDate, from, to)) continue;
    const egp = baseEgp(c.amount, c.currency, c.contributionDate);
    raw.push({
      id: c.id,
      date: c.contributionDate,
      kind: "contribution",
      amount: c.amount,
      currency: c.currency,
      effectEgp: egp,
      reference: c.reference,
    });
  }
  for (const w of withdrawals) {
    if (w.partnerId !== partnerId || w.status !== "posted") continue;
    if (!inDateRange(w.withdrawalDate, from, to)) continue;
    const egp = baseEgp(w.amount, w.currency, w.withdrawalDate);
    raw.push({
      id: w.id,
      date: w.withdrawalDate,
      kind: w.classification,
      amount: w.amount,
      currency: w.currency,
      effectEgp: egp == null ? null : -egp,
      reference: w.reference,
    });
  }
  for (const d of distributions) {
    const line = d.lines.find((l) => l.partnerId === partnerId);
    if (!line || !inDateRange(d.distributionDate, from, to)) continue;
    raw.push({
      id: d.id,
      date: d.distributionDate,
      kind: "allocation",
      amount: line.allocatedAmount,
      currency: "EGP",
      effectEgp: line.allocatedAmount,
      reference: d.fiscalYearCode,
      period: d.fiscalYearCode,
    });
  }
  raw.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  let balance = stmt.openingBalance;
  const rows = raw.map((r) => {
    balance = round2(balance + (r.effectEgp ?? 0));
    return { ...r, balance };
  });
  return { opening: stmt.openingBalance, rows, closing: stmt.closingBalance };
}

/** True when the partner has any capital / profit / ownership history. */
export function partnerHasLedger(id: string): boolean {
  ensureHydrated();
  return (
    contributions.some((c) => c.partnerId === id) ||
    withdrawals.some((w) => w.partnerId === id) ||
    distributions.some((d) => d.lines.some((l) => l.partnerId === id)) ||
    ownershipEntries.some((e) => id in e.partnerPercentages)
  );
}

/** Edit profile fields. Code is system-assigned and never changes. */
export function updatePartner(id: string, values: PartnerFormValues): PartnerRecord {
  ensureHydrated();
  const existing = getPartnerById(id);
  if (!existing) throw new Error("partner-not-found");
  if (!values.nameEn.trim() || !values.nameAr.trim()) throw new Error("required");
  const next = normalizePartner({
    ...existing,
    ...values,
    id: existing.id,
    code: existing.code,
    createdAt: existing.createdAt,
    updatedAt: nowIso(),
  });
  partners = partners.map((p) => (p.id === existing.id ? next : p));
  saveJsonRecords(PARTNERS_KEY, partners, normalizePartner);
  emit();
  try {
    logClientActivity({
      entityType: "partner",
      entityId: existing.id,
      action: "update",
      summaryEn: `Updated partner ${existing.code}`,
      summaryAr: `تعديل بيانات الشريك ${existing.code}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

/**
 * Delete a partner profile. Blocked once any capital / profit / ownership
 * history exists (TA2-PIC-02-10, AC-03 append-only) — deactivate instead.
 */
export function deletePartner(id: string): void {
  ensureHydrated();
  const existing = getPartnerById(id);
  if (!existing) throw new Error("partner-not-found");
  if (partnerHasLedger(existing.id)) throw new Error("partner-has-ledger");
  partners = partners.filter((p) => p.id !== existing.id);
  retirePrefixedId(existing.id, existing.code); // AM-12
  saveJsonRecords(PARTNERS_KEY, partners, normalizePartner);
  emit();
  try {
    logClientActivity({
      entityType: "partner",
      entityId: existing.id,
      action: "delete",
      summaryEn: `Deleted partner ${existing.code} (no ledger history)`,
      summaryAr: `حذف الشريك ${existing.code} (بدون حركات)`,
    });
  } catch {
    /* ignore */
  }
}

export function setPartnerStatus(
  id: string,
  status: PartnerStatus,
): PartnerRecord | undefined {
  ensureHydrated();
  const existing = getPartnerById(id);
  if (!existing) return undefined;
  const next = normalizePartner({ ...existing, status, updatedAt: nowIso() });
  partners = partners.map((p) => (p.id === id ? next : p));
  saveJsonRecords(PARTNERS_KEY, partners, normalizePartner);
  emit();
  try {
    logClientActivity({
      entityType: "partner",
      entityId: id,
      action: "status",
      summaryEn: `Partner ${existing.code} status → ${status}`,
      summaryAr: `حالة الشريك ${existing.code} ← ${status}`,
    });
  } catch {
    /* ignore */
  }
  return next;
}

export interface PartnersRange {
  from?: string;
  to?: string;
}

function normalizeRange(range?: PartnersRange | string): PartnersRange {
  if (typeof range === "string") return { to: range.slice(0, 10) };
  return {
    from: range?.from?.slice(0, 10),
    to: (range?.to || todayIsoDate()).slice(0, 10),
  };
}

export function buildPartnerCapitalSummary(
  partnerId: string,
  range?: PartnersRange | string,
): PartnerCapitalSummaryRow | undefined {
  ensureHydrated();
  const partner = getPartnerById(partnerId);
  if (!partner) return undefined;
  const r = normalizeRange(range);
  const stmt = partnerStatement(partner.id, r);
  if (!stmt) return undefined;
  return {
    partnerId: partner.id,
    partnerCode: partner.code,
    nameEn: partner.nameEn,
    nameAr: partner.nameAr,
    status: partner.status,
    capital: stmt.capitalBalance,
    ownershipPercent: stmt.ownershipPercent,
    allocatedProfit: stmt.allocatedProfit,
    distributed: stmt.approvedDistributions,
    withdrawals: stmt.withdrawals,
    outstandingDue: stmt.outstandingDue,
    closingBalance: stmt.closingBalance,
  };
}

/** Company net capital after each dated movement (TA2-PIC-07-07). */
function buildCapitalTimeline(to: string): PartnerCapitalTimelinePoint[] {
  const deltas = new Map<string, number>();
  for (const c of contributions) {
    if (c.status !== "posted" || c.contributionDate > to) continue;
    deltas.set(c.contributionDate, (deltas.get(c.contributionDate) ?? 0) + contributionEgp(c));
  }
  for (const w of withdrawals) {
    if (w.status !== "posted" || w.classification !== "capital_reduction") continue;
    if (w.withdrawalDate > to) continue;
    deltas.set(w.withdrawalDate, (deltas.get(w.withdrawalDate) ?? 0) - withdrawalEgp(w));
  }
  let running = 0;
  return [...deltas.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, delta]) => {
      running += delta;
      return { date, capital: round2(running) };
    });
}

export function buildPartnersCapitalDashboard(
  range?: PartnersRange | string,
): PartnersCapitalDashboard {
  ensureHydrated();
  const r = normalizeRange(range);
  const rows: PartnerCapitalSummaryRow[] = [];
  for (const p of partners) {
    const row = buildPartnerCapitalSummary(p.id, r);
    if (row) rows.push(row);
  }
  rows.sort((a, b) => b.capital - a.capital || a.partnerCode.localeCompare(b.partnerCode));
  const ownership = resolveOwnershipAsOf(r.to!);
  return {
    partnerCount: partners.length,
    activeCount: partners.filter((p) => p.status === "active").length,
    totalCapital: computeTotalPostedPartnerCapital(r.to),
    ownershipMethod,
    ownershipTotal: round2(Object.values(ownership).reduce((s, v) => s + v, 0)),
    totalAllocatedProfit: round2(rows.reduce((s, x) => s + x.allocatedProfit, 0)),
    totalDistributed: round2(rows.reduce((s, x) => s + x.distributed, 0)),
    totalWithdrawals: round2(rows.reduce((s, x) => s + x.withdrawals, 0)),
    totalOutstanding: round2(rows.reduce((s, x) => s + x.outstandingDue, 0)),
    fxMissingCount: countFxMissing(),
    capitalTimeline: buildCapitalTimeline(r.to!),
    rows,
  };
}

export function __resetPartnersCapitalStoreForTests(): void {
  partners = [];
  contributions = [];
  ownershipEntries = [];
  withdrawals = [];
  distributions = [];
  ownershipMethod = "capital_pro_rata";
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    for (const key of [
      PARTNERS_KEY,
      CONTRIBUTIONS_KEY,
      OWNERSHIP_KEY,
      WITHDRAWALS_KEY,
      DISTRIBUTIONS_KEY,
      META_KEY,
    ]) {
      getBrowserLocalStorage()?.removeItem(key);
    }
  }
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(PARTNERS_KEY, reloadFromStorageForTransaction);
registerStorageReloader(CONTRIBUTIONS_KEY, reloadFromStorageForTransaction);
registerStorageReloader(OWNERSHIP_KEY, reloadFromStorageForTransaction);
registerStorageReloader(WITHDRAWALS_KEY, reloadFromStorageForTransaction);
registerStorageReloader(DISTRIBUTIONS_KEY, reloadFromStorageForTransaction);
registerStorageReloader(META_KEY, reloadFromStorageForTransaction);
