"use client";

/**
 * Salespeople & job titles — المندوبين والمسميات الوظيفية (Annex 03 Module 07 ·
 * TA3-SLP-01/02). Browser-local masters. A salesperson is optional on
 * quotations and sales invoices (TA3-SLP-03) and filters the sales / profit
 * reports (TA3-SLP-04). No commission (TA3-SLP-05). Records are never hard
 * deleted once used — they are deactivated.
 */

import { useSyncExternalStore } from "react";

import {
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  scheduleStoreEmit,
} from "@/lib/browser-entity-store";
import { announceEntityWrite } from "@/lib/cross-tab-sync";
import { logClientActivity } from "@/lib/log-client-activity";
import { listQuotations } from "@/lib/quotations-store";
import { listSalesInvoices } from "@/lib/sales-invoices-store";
import type {
  JobTitleFormValues,
  JobTitleRecord,
  SalespersonFormValues,
  SalespersonRecord,
} from "@/types/salesperson";

export const SALESPEOPLE_STORAGE_KEY = "azzam-marine:salespeople:v1";
export const JOB_TITLES_STORAGE_KEY = "azzam-marine:job-titles:v1";

export class SalespersonError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SalespersonError";
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();
let people: readonly SalespersonRecord[] = [];
let titles: readonly JobTitleRecord[] = [];
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

const canUse = () => Boolean(getBrowserLocalStorage());

function isPerson(v: unknown): v is SalespersonRecord {
  return Boolean(v && typeof v === "object" && typeof (v as SalespersonRecord).id === "string");
}
function isTitle(v: unknown): v is JobTitleRecord {
  return Boolean(v && typeof v === "object" && typeof (v as JobTitleRecord).id === "string");
}

function normPerson(r: SalespersonRecord): SalespersonRecord {
  return {
    ...r,
    code: r.code?.trim() || r.id,
    nameEn: r.nameEn?.trim() ?? "",
    nameAr: r.nameAr?.trim() ?? "",
    jobTitleId: r.jobTitleId?.trim() || null,
    phone: r.phone?.trim() ?? "",
    status: r.status === "inactive" ? "inactive" : "active",
    notes: r.notes?.trim() ?? "",
    createdAt: r.createdAt || nowIso(),
    updatedAt: r.updatedAt || nowIso(),
  };
}

function normTitle(r: JobTitleRecord): JobTitleRecord {
  return {
    ...r,
    nameEn: r.nameEn?.trim() ?? "",
    nameAr: r.nameAr?.trim() ?? "",
    status: r.status === "inactive" ? "inactive" : "active",
    createdAt: r.createdAt || nowIso(),
    updatedAt: r.updatedAt || nowIso(),
  };
}

function persist(): boolean {
  const a = saveJsonRecords(SALESPEOPLE_STORAGE_KEY, people, normPerson);
  const b = saveJsonRecords(JOB_TITLES_STORAGE_KEY, titles, normTitle);
  if (a.ok) announceEntityWrite(SALESPEOPLE_STORAGE_KEY);
  if (b.ok) announceEntityWrite(JOB_TITLES_STORAGE_KEY);
  return a.ok && b.ok;
}

function readStored() {
  people = loadJsonRecords(SALESPEOPLE_STORAGE_KEY, isPerson, normPerson) ?? [];
  titles = loadJsonRecords(JOB_TITLES_STORAGE_KEY, isTitle, normTitle) ?? [];
}

function applyStored() {
  if (hydrated || !canUse()) return;
  hydrated = true;
  readStored();
}

export function reloadSalespeopleFromStorage(): void {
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

const EMPTY_P: readonly SalespersonRecord[] = [];
const EMPTY_T: readonly JobTitleRecord[] = [];

export function useSalespeople(): readonly SalespersonRecord[] {
  return useSyncExternalStore(subscribe, () => people, () => EMPTY_P);
}
export function useJobTitles(): readonly JobTitleRecord[] {
  return useSyncExternalStore(subscribe, () => titles, () => EMPTY_T);
}
export function listSalespeople(): readonly SalespersonRecord[] {
  ensureHydrated();
  return people;
}
export function listJobTitles(): readonly JobTitleRecord[] {
  ensureHydrated();
  return titles;
}
export function getSalespersonById(id: string): SalespersonRecord | undefined {
  ensureHydrated();
  return people.find((p) => p.id === id || p.code === id);
}
export function getJobTitleById(id: string): JobTitleRecord | undefined {
  ensureHydrated();
  return titles.find((t) => t.id === id);
}

export function salespersonName(p: Pick<SalespersonRecord, "nameEn" | "nameAr">, locale: "en" | "ar"): string {
  return locale === "ar" ? p.nameAr || p.nameEn : p.nameEn || p.nameAr;
}

function log(entityType: string, entityId: string, action: string, en: string, ar: string) {
  try {
    logClientActivity({ entityType, entityId, action, summaryEn: en, summaryAr: ar });
  } catch {
    /* best-effort */
  }
}

/* ───────────── Job titles (TA3-SLP-02) ───────────── */

function checkTitle(values: JobTitleFormValues, exceptId?: string) {
  const en = values.nameEn.trim();
  const ar = values.nameAr.trim();
  if (!ar) throw new SalespersonError("name-required");
  const clash = titles.some(
    (t) => t.id !== exceptId && ((en && t.nameEn.toLowerCase() === en.toLowerCase()) || (ar && t.nameAr === ar)),
  );
  if (clash) throw new SalespersonError("duplicate");
}

export function createJobTitle(values: JobTitleFormValues): JobTitleRecord {
  ensureHydrated();
  checkTitle(values);
  const now = nowIso();
  const rec = normTitle({ id: generatePrefixedId("jbt", titles.map((t) => t.id)), nameEn: values.nameEn.trim() || values.nameAr, nameAr: values.nameAr, status: values.status, createdAt: now, updatedAt: now });
  const before = titles;
  titles = [...titles, rec];
  if (!persist()) {
    titles = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("job-title", rec.id, "create", `Created job title ${rec.nameEn || rec.nameAr}`, `إنشاء مسمى وظيفي ${rec.nameAr || rec.nameEn}`);
  return rec;
}

export function updateJobTitle(id: string, values: JobTitleFormValues): JobTitleRecord {
  ensureHydrated();
  const found = getJobTitleById(id);
  if (!found) throw new SalespersonError("not-found");
  checkTitle(values, id);
  const rec = normTitle({ ...found, nameEn: values.nameEn.trim() || values.nameAr, nameAr: values.nameAr, status: values.status, updatedAt: nowIso() });
  const before = titles;
  titles = titles.map((t) => (t.id === id ? rec : t));
  if (!persist()) {
    titles = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("job-title", id, "update", `Updated job title ${rec.nameEn || rec.nameAr}`, `تعديل مسمى وظيفي ${rec.nameAr || rec.nameEn}`);
  return rec;
}

/** A title in use by any salesperson can only be deactivated. */
export function deleteJobTitle(id: string): void {
  ensureHydrated();
  const found = getJobTitleById(id);
  if (!found) throw new SalespersonError("not-found");
  if (people.some((p) => p.jobTitleId === id)) throw new SalespersonError("in-use");
  const before = titles;
  titles = titles.filter((t) => t.id !== id);
  if (!persist()) {
    titles = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("job-title", id, "delete", `Deleted job title ${found.nameEn || found.nameAr}`, `حذف مسمى وظيفي ${found.nameAr || found.nameEn}`);
}

/* ───────────── Salespeople (TA3-SLP-01) ───────────── */

function checkPerson(values: SalespersonFormValues, exceptId?: string) {
  const en = values.nameEn.trim();
  const ar = values.nameAr.trim();
  if (!ar) throw new SalespersonError("name-required");
  if (values.jobTitleId && !getJobTitleById(values.jobTitleId)) throw new SalespersonError("title-not-found");
  const clash = people.some(
    (p) => p.id !== exceptId && ((en && p.nameEn.toLowerCase() === en.toLowerCase()) || (ar && p.nameAr === ar)),
  );
  if (clash) throw new SalespersonError("duplicate");
}

export function createSalesperson(values: SalespersonFormValues): SalespersonRecord {
  ensureHydrated();
  checkPerson(values);
  const now = nowIso();
  const rec = normPerson({
    id: generatePrefixedId("slp", people.map((p) => p.id)),
    code: generatePrefixedId("SLP", people.map((p) => p.code), 4),
    nameEn: values.nameEn.trim() || values.nameAr,
    nameAr: values.nameAr,
    jobTitleId: values.jobTitleId || null,
    phone: values.phone,
    status: values.status,
    notes: values.notes,
    createdAt: now,
    updatedAt: now,
  });
  const before = people;
  people = [...people, rec];
  if (!persist()) {
    people = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("salesperson", rec.id, "create", `Created salesperson ${rec.code} ${rec.nameEn || rec.nameAr}`, `إنشاء مندوب ${rec.code} ${rec.nameAr || rec.nameEn}`);
  return rec;
}

export function updateSalesperson(id: string, values: SalespersonFormValues): SalespersonRecord {
  ensureHydrated();
  const found = getSalespersonById(id);
  if (!found) throw new SalespersonError("not-found");
  checkPerson(values, found.id);
  const rec = normPerson({ ...found, nameEn: values.nameEn.trim() || values.nameAr, nameAr: values.nameAr, jobTitleId: values.jobTitleId || null, phone: values.phone, status: values.status, notes: values.notes, updatedAt: nowIso() });
  const before = people;
  people = people.map((p) => (p.id === found.id ? rec : p));
  if (!persist()) {
    people = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("salesperson", rec.id, "update", `Updated salesperson ${rec.code}`, `تعديل المندوب ${rec.code}`);
  return rec;
}

/** Documents that name this salesperson (any status). */
export function salespersonUsage(id: string): { invoices: number; quotations: number } {
  return {
    invoices: listSalesInvoices().filter((i) => i.salespersonId === id).length,
    quotations: listQuotations().filter((q) => q.salespersonId === id).length,
  };
}

/** Only a salesperson no document names can be deleted; others are deactivated. */
export function deleteSalesperson(id: string): void {
  ensureHydrated();
  const found = getSalespersonById(id);
  if (!found) throw new SalespersonError("not-found");
  const u = salespersonUsage(found.id);
  if (u.invoices + u.quotations > 0) throw new SalespersonError("in-use");
  const before = people;
  people = people.filter((p) => p.id !== found.id);
  if (!persist()) {
    people = before;
    throw new SalespersonError("persist-failed");
  }
  emit();
  log("salesperson", found.id, "delete", `Deleted salesperson ${found.code}`, `حذف المندوب ${found.code}`);
}

export function exportSalespeopleCsv(rows: readonly SalespersonRecord[]): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const head = "Code,Name (EN),Name (AR),Job title,Phone,Status,Notes";
  return [
    head,
    ...rows.map((p) => {
      const t = p.jobTitleId ? getJobTitleById(p.jobTitleId) : undefined;
      return [p.code, p.nameEn, p.nameAr, t ? t.nameEn || t.nameAr : "", p.phone, p.status, p.notes].map(esc).join(",");
    }),
  ].join("\n");
}

export function __resetSalespeopleStoreForTests(seedPeople: readonly SalespersonRecord[] = [], seedTitles: readonly JobTitleRecord[] = []): void {
  people = seedPeople.map(normPerson);
  titles = seedTitles.map(normTitle);
  hydrated = true;
  hydrateScheduled = true;
}
