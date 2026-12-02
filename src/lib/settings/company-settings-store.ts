"use client";

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type { CompanySettingsRecord } from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:company:v1";

export const DEFAULT_COMPANY_SETTINGS: CompanySettingsRecord = {
  nameEn: "AZZAM MARINE",
  nameAr: "عزام مارين",
  addressEn: "Alexandria Port, Warehouse District",
  addressAr: "ميناء الإسكندرية — منطقة المستودعات",
  phone: "+20 3 1234 5678",
  email: "info@azzammarine.local",
  taxId: "EG-123456789",
  logoPath: "/brand/azzam-marine-logo.png",
  updatedAt: nowIso(),
};

let settings: CompanySettingsRecord = { ...DEFAULT_COMPANY_SETTINGS };
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function isCompanyRecord(v: unknown): v is CompanySettingsRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as CompanySettingsRecord;
  return (
    typeof r.nameEn === "string" &&
    typeof r.nameAr === "string" &&
    typeof r.logoPath === "string"
  );
}

function normalize(raw: CompanySettingsRecord): CompanySettingsRecord {
  return {
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim(),
    addressEn: raw.addressEn.trim(),
    addressAr: raw.addressAr.trim(),
    phone: raw.phone.trim(),
    email: raw.email.trim(),
    taxId: raw.taxId.trim(),
    logoPath: raw.logoPath.trim() || DEFAULT_COMPANY_SETTINGS.logoPath,
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, [settings], normalize);
}

export function hydrateCompanySettings(): void {
  if (hydrated) return;
  const stored = loadJsonRecords(STORAGE_KEY, isCompanyRecord, normalize);
  if (stored?.[0]) settings = stored[0];
  hydrated = true;
  emit();
}

export function useCompanySettings(): CompanySettingsRecord {
  hydrateCompanySettings();
  return useSyncExternalStore(subscribe, () => settings, () => DEFAULT_COMPANY_SETTINGS);
}

export function getCompanySettings(): CompanySettingsRecord {
  hydrateCompanySettings();
  return settings;
}

export type CompanySettingsPatch = Omit<
  CompanySettingsRecord,
  "logoPath" | "updatedAt"
>;

export function updateCompanySettings(patch: CompanySettingsPatch): CompanySettingsRecord {
  hydrateCompanySettings();
  const next = normalize({
    ...settings,
    ...patch,
    logoPath: settings.logoPath,
    updatedAt: nowIso(),
  });
  settings = next;
  persist();
  emit();
  logClientActivity({
    entityType: "company_settings",
    entityId: "default",
    action: "update",
    summaryEn: "Updated company profile settings",
    summaryAr: "تحديث إعدادات ملف الشركة",
  });
  return next;
}

export function __resetCompanySettingsForTests(): void {
  settings = { ...DEFAULT_COMPANY_SETTINGS };
  hydrated = false;
  getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  emit();
}