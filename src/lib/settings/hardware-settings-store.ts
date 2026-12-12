"use client";

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type { HardwareIntegrationSettings } from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:hardware:v1";

export const DEFAULT_HARDWARE_SETTINGS: HardwareIntegrationSettings = {
  barcodeScannerModel: "",
  invoicePrinterName: "",
  labelPrinterHost: "",
  scaleComPort: "",
  cashDrawerEnabled: false,
  notes: "",
  updatedAt: nowIso(),
};

let settings: HardwareIntegrationSettings = { ...DEFAULT_HARDWARE_SETTINGS };
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function isRecord(v: unknown): v is HardwareIntegrationSettings {
  return Boolean(v && typeof v === "object");
}

function normalize(
  raw: HardwareIntegrationSettings,
): HardwareIntegrationSettings {
  return {
    barcodeScannerModel: (raw.barcodeScannerModel ?? "").trim(),
    invoicePrinterName: (raw.invoicePrinterName ?? "").trim(),
    labelPrinterHost: (raw.labelPrinterHost ?? "").trim(),
    scaleComPort: (raw.scaleComPort ?? "").trim(),
    cashDrawerEnabled: Boolean(raw.cashDrawerEnabled),
    notes: (raw.notes ?? "").trim(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, [settings], normalize);
}

export function hydrateHardwareSettings(): void {
  if (hydrated) return;
  const stored = loadJsonRecords(STORAGE_KEY, isRecord, normalize);
  if (stored?.[0]) settings = stored[0];
  hydrated = true;
  emit();
}

export function useHardwareSettings(): HardwareIntegrationSettings {
  hydrateHardwareSettings();
  return useSyncExternalStore(
    subscribe,
    () => settings,
    () => DEFAULT_HARDWARE_SETTINGS,
  );
}

export type HardwareSettingsPatch = Omit<HardwareIntegrationSettings, "updatedAt">;

export function updateHardwareSettings(
  patch: HardwareSettingsPatch,
): HardwareIntegrationSettings {
  hydrateHardwareSettings();
  const before = settings;
  settings = normalize({ ...settings, ...patch, updatedAt: nowIso() });
  persist();
  emit();
  const fields = (Object.keys(patch) as (keyof HardwareSettingsPatch)[]).filter((k) => before[k] !== settings[k]);
  logClientActivity({
    entityType: "hardware_settings",
    entityId: "local-draft",
    action: "update",
    summaryEn: `Saved hardware integration settings${fields.length ? ` (${fields.join(", ")})` : ""} — not connected`,
    summaryAr: `حفظ إعدادات تكامل الأجهزة${fields.length ? ` (${fields.join("، ")})` : ""} — غير متصل`,
    detailBefore: fields.length ? JSON.stringify(Object.fromEntries(fields.map((f) => [f, before[f]]))) : null,
    detailAfter: fields.length ? JSON.stringify(Object.fromEntries(fields.map((f) => [f, settings[f]]))) : null,
  });
  return settings;
}

export function __resetHardwareSettingsForTests(): void {
  settings = { ...DEFAULT_HARDWARE_SETTINGS };
  hydrated = false;
  getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  emit();
}