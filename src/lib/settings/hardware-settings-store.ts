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
    barcodeScannerModel: raw.barcodeScannerModel.trim(),
    labelPrinterHost: raw.labelPrinterHost.trim(),
    scaleComPort: raw.scaleComPort.trim(),
    cashDrawerEnabled: Boolean(raw.cashDrawerEnabled),
    notes: raw.notes.trim(),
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
  settings = normalize({ ...settings, ...patch, updatedAt: nowIso() });
  persist();
  emit();
  logClientActivity({
    entityType: "hardware_settings",
    entityId: "local-draft",
    action: "update",
    summaryEn: "Saved hardware integration draft (not connected)",
    summaryAr: "حفظ مسودة تكامل الأجهزة (غير متصل)",
  });
  return settings;
}

export function __resetHardwareSettingsForTests(): void {
  settings = { ...DEFAULT_HARDWARE_SETTINGS };
  hydrated = false;
  getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  emit();
}