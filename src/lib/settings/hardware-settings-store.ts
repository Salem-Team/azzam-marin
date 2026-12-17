"use client";

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type { HardwareDeviceRef, HardwareIntegrationSettings } from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:hardware:v1";

export const DEFAULT_HARDWARE_SETTINGS: HardwareIntegrationSettings = {
  barcodeScannerModel: "",
  invoicePrinterName: "",
  labelPrinterHost: "",
  scaleComPort: "",
  cashDrawerEnabled: false,
  notes: "",
  receiptTransport: "browser",
  receiptPaper: 80,
  receiptAutoCut: true,
  receiptBaud: 9600,
  receiptDevice: null,
  scannerTransport: "keyboard",
  scannerBaud: 9600,
  scannerDevice: null,
  scanAnywhere: true,
  updatedAt: nowIso(),
};

function normDevice(d: unknown): HardwareDeviceRef | null {
  if (!d || typeof d !== "object") return null;
  const r = d as Partial<HardwareDeviceRef>;
  if (r.kind !== "usb" && r.kind !== "serial") return null;
  return {
    kind: r.kind,
    vendorId: typeof r.vendorId === "number" ? r.vendorId : null,
    productId: typeof r.productId === "number" ? r.productId : null,
    name: String(r.name ?? "").slice(0, 120),
  };
}

const BAUDS = [2400, 4800, 9600, 19200, 38400, 57600, 115200];
const baud = (v: unknown) => (BAUDS.includes(Number(v)) ? Number(v) : 9600);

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
    receiptTransport: raw.receiptTransport === "usb" || raw.receiptTransport === "serial" ? raw.receiptTransport : "browser",
    receiptPaper: raw.receiptPaper === 58 ? 58 : 80,
    receiptAutoCut: raw.receiptAutoCut !== false,
    receiptBaud: baud(raw.receiptBaud),
    receiptDevice: normDevice(raw.receiptDevice),
    scannerTransport: raw.scannerTransport === "serial" ? "serial" : "keyboard",
    scannerBaud: baud(raw.scannerBaud),
    scannerDevice: normDevice(raw.scannerDevice),
    scanAnywhere: raw.scanAnywhere !== false,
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

export type HardwareSettingsPatch = Partial<Omit<HardwareIntegrationSettings, "updatedAt">>;

export const SERIAL_BAUD_RATES = BAUDS;

/** Non-hook read for event handlers / print paths. */
export function getHardwareSettings(): HardwareIntegrationSettings {
  hydrateHardwareSettings();
  return settings;
}

export function updateHardwareSettings(
  patch: HardwareSettingsPatch,
): HardwareIntegrationSettings {
  hydrateHardwareSettings();
  const before = settings;
  settings = normalize({ ...settings, ...patch, updatedAt: nowIso() });
  persist();
  emit();
  const fields = (Object.keys(patch) as (keyof HardwareSettingsPatch)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(settings[k]));
  const directOn = settings.receiptTransport !== "browser" || settings.scannerTransport === "serial";
  logClientActivity({
    entityType: "hardware_settings",
    entityId: "local-draft",
    action: "update",
    summaryEn: `Saved hardware integration settings${fields.length ? ` (${fields.join(", ")})` : ""}${directOn ? " — direct device mode" : ""}`,
    summaryAr: `حفظ إعدادات تكامل الأجهزة${fields.length ? ` (${fields.join("، ")})` : ""}${directOn ? " — اتصال مباشر بالجهاز" : ""}`,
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