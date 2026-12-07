"use client";

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  CapitalContributionRecord,
  ContributionStatus,
  OwnershipMethod,
  OwnershipScheduleEntry,
  PartnerFormValues,
  PartnerRecord,
  PartnerStatementRow,
  PartnerStatus,
  PartnerWithdrawalRecord,
  ProfitDistributionLine,
  ProfitDistributionRecord,
  WithdrawalClassification,
  WithdrawalStatus,
} from "@/types/partner-capital";

const PARTNERS_KEY = "azzam-marine:partners:v1";
const CONTRIBUTIONS_KEY = "azzam-marine:partner-contributions:v1";
const OWNERSHIP_KEY = "azzam-marine:partner-ownership:v1";
const WITHDRAWALS_KEY = "azzam-marine:partner-withdrawals:v1";
const DISTRIBUTIONS_KEY = "azzam-marine:partner-distributions:v1";

type Listener = () => void;
const listeners = new Set<Listener>();

let partners: readonly PartnerRecord[] = [];
let contributions: readonly CapitalContributionRecord[] = [];
let ownershipEntries: readonly OwnershipScheduleEntry[] = [];
let withdrawals: readonly PartnerWithdrawalRecord[] = [];
let distributions: readonly ProfitDistributionRecord[] = [];
let ownershipMethod: OwnershipMethod = "manual_schedule";
let hydrated = false;
let hydrateScheduled = false;

function emit() {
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
    const meta = getBrowserLocalStorage()?.getItem("azzam-marine:partners-meta:v1");
    if (meta) {
      const parsed = JSON.parse(meta) as { ownershipMethod?: OwnershipMethod };
      if (parsed.ownershipMethod === "capital_pro_rata") {
        ownershipMethod = "capital_pro_rata";
      }
    }
  } catch {
    /* ignore */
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
  emit();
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

/** Live posted capital total — updates on contribution/partner emits. */
export function usePostedPartnerCapitalTotal(): number {
  return useSyncExternalStore(
    subscribe,
    () => computeTotalPostedPartnerCapital(),
    () => 0,
  );
}

export function getOwnershipMethod(): OwnershipMethod {
  ensureHydrated();
  return ownershipMethod;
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
  const code = values.code.trim().toUpperCase();
  if (code && partners.some((p) => p.code === code)) throw new Error("duplicate-code");
  const stamp = nowIso();
  const record = normalizePartner({
    ...values,
    id: generatePrefixedId(
      "ptr",
      partners.map((p) => p.id),
    ),
    code:
      code ||
      generatePrefixedId(
        "PTR",
        partners.map((p) => p.code),
        3,
      ),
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

export function appendContribution(input: {
  partnerId: string;
  amount: number;
  currency?: "USD" | "EGP";
  contributionDate?: string;
  paymentMethod?: string;
  reference?: string;
  notes?: string;
  status?: ContributionStatus;
}): CapitalContributionRecord {
  ensureHydrated();
  if (!getPartnerById(input.partnerId)) throw new Error("partner-not-found");
  const amount = Number(input.amount);
  if (!(amount > 0)) throw new Error("invalid-amount");
  const record: CapitalContributionRecord = {
    id: generatePrefixedId(
      "pct",
      contributions.map((c) => c.id),
    ),
    partnerId: input.partnerId,
    amount,
    currency: input.currency ?? "EGP",
    contributionDate: (input.contributionDate || todayIsoDate()).slice(0, 10),
    paymentMethod: input.paymentMethod?.trim() || "cash",
    reference: input.reference?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    status: input.status ?? "posted",
    createdAt: nowIso(),
  };
  contributions = [record, ...contributions];
  saveSimple(CONTRIBUTIONS_KEY, contributions);
  emit();
  try {
    logClientActivity({
      entityType: "partner_contribution",
      entityId: record.id,
      action: "create",
      summaryEn: `Partner contribution ${amount} ${record.currency} (${record.partnerId})`,
      summaryAr: `مساهمة شريك ${amount} ${record.currency}`,
    });
  } catch {
    /* ignore */
  }
  return record;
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
    for (const c of contributions) {
      if (c.status !== "posted") continue;
      if (c.contributionDate > d) continue;
      totals.set(c.partnerId, (totals.get(c.partnerId) ?? 0) + c.amount);
      sum += c.amount;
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

export function computePostedCapitalForPartner(partnerId: string): number {
  return listContributions(partnerId)
    .filter((c) => c.status === "posted")
    .reduce((s, c) => s + c.amount, 0);
}

export function computeTotalPostedPartnerCapital(): number {
  ensureHydrated();
  return contributions
    .filter((c) => c.status === "posted")
    .reduce((s, c) => s + c.amount, 0);
}

export function recordPartnerWithdrawal(input: {
  partnerId: string;
  amount: number;
  currency?: "USD" | "EGP";
  withdrawalDate?: string;
  classification: WithdrawalClassification;
  paymentMethod?: string;
  reference?: string;
  notes?: string;
  status?: WithdrawalStatus;
}): PartnerWithdrawalRecord {
  ensureHydrated();
  if (!getPartnerById(input.partnerId)) throw new Error("partner-not-found");
  const amount = Number(input.amount);
  if (!(amount > 0)) throw new Error("invalid-amount");
  const record: PartnerWithdrawalRecord = {
    id: generatePrefixedId(
      "pwd",
      withdrawals.map((w) => w.id),
    ),
    partnerId: input.partnerId,
    amount,
    currency: input.currency ?? "EGP",
    withdrawalDate: (input.withdrawalDate || todayIsoDate()).slice(0, 10),
    paymentMethod: input.paymentMethod?.trim() || "cash",
    classification: input.classification,
    reference: input.reference?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    status: input.status ?? "posted",
    createdAt: nowIso(),
  };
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
}

export function recordProfitDistribution(input: {
  fiscalYearId: string;
  fiscalYearCode: string;
  distributableProfit: number;
  currency?: "USD" | "EGP";
  distributionDate?: string;
  notes?: string;
}): ProfitDistributionRecord {
  ensureHydrated();
  const distributableProfit = Number(input.distributableProfit);
  if (!(distributableProfit > 0)) throw new Error("invalid-amount");
  const dup = distributions.find(
    (d) =>
      d.fiscalYearId === input.fiscalYearId &&
      Math.abs(d.distributableProfit - distributableProfit) < 0.0001,
  );
  if (dup) throw new Error("duplicate-distribution");

  const asOf = (input.distributionDate || todayIsoDate()).slice(0, 10);
  const ownership = resolveOwnershipAsOf(asOf);
  const lines: ProfitDistributionLine[] = [];
  for (const [partnerId, pct] of Object.entries(ownership)) {
    lines.push({
      partnerId,
      ownershipPercent: pct,
      allocatedAmount: Math.round((distributableProfit * pct) / 100 * 100) / 100,
    });
  }
  if (lines.length === 0) throw new Error("no-ownership");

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
  const from = range?.from;
  const to = range?.to ?? todayIsoDate();

  const allContribs = listContributions(partnerId).filter(
    (c) => c.status === "posted",
  );
  const contribsBefore = allContribs
    .filter((c) => from && c.contributionDate < from.slice(0, 10))
    .reduce((s, c) => s + c.amount, 0);
  const contribsIn = allContribs
    .filter((c) => inDateRange(c.contributionDate, from, to))
    .reduce((s, c) => s + c.amount, 0);

  const allWd = listPartnerWithdrawals(partnerId).filter(
    (w) => w.status === "posted",
  );
  const wdBefore = allWd
    .filter((w) => from && w.withdrawalDate < from.slice(0, 10))
    .reduce((s, w) => s + w.amount, 0);
  const wdIn = allWd
    .filter((w) => inDateRange(w.withdrawalDate, from, to))
    .reduce((s, w) => s + w.amount, 0);

  let allocatedBefore = 0;
  let allocatedIn = 0;
  let distributedIn = 0;
  for (const dist of distributions) {
    const line = dist.lines.find((l) => l.partnerId === partnerId);
    if (!line) continue;
    if (from && dist.distributionDate < from.slice(0, 10)) {
      allocatedBefore += line.allocatedAmount;
    } else if (inDateRange(dist.distributionDate, from, to)) {
      allocatedIn += line.allocatedAmount;
      distributedIn += line.allocatedAmount;
    }
  }

  const ownershipPct = resolveOwnershipAsOf(to)[partnerId] ?? null;
  const openingBalance = contribsBefore - wdBefore + allocatedBefore;
  const closingBalance = openingBalance + contribsIn + allocatedIn - wdIn;

  return {
    partnerId: partner.id,
    partnerCode: partner.code,
    nameEn: partner.nameEn,
    nameAr: partner.nameAr,
    openingBalance,
    capitalContributions: contribsIn,
    ownershipPercent: ownershipPct,
    allocatedProfit: allocatedIn,
    approvedDistributions: distributedIn,
    withdrawals: wdIn,
    adjustments: 0,
    closingBalance,
  };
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
  return next;
}

export function __resetPartnersCapitalStoreForTests(): void {
  partners = [];
  contributions = [];
  ownershipEntries = [];
  withdrawals = [];
  distributions = [];
  ownershipMethod = "manual_schedule";
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    for (const key of [
      PARTNERS_KEY,
      CONTRIBUTIONS_KEY,
      OWNERSHIP_KEY,
      WITHDRAWALS_KEY,
      DISTRIBUTIONS_KEY,
      "azzam-marine:partners-meta:v1",
    ]) {
      getBrowserLocalStorage()?.removeItem(key);
    }
  }
  emit();
}