"use client";

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import type {
  DocumentNumberKind,
  DocumentNumberingSettings,
  DocumentSequenceConfig,
} from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:document-numbering:v1";

const DEFAULT_SEQUENCES: DocumentSequenceConfig[] = [
  { kind: "purchase_order", prefix: "PO", nextSequence: 40, padLength: 4 },
  { kind: "goods_receipt", prefix: "GR", nextSequence: 12, padLength: 4 },
  { kind: "invoice", prefix: "INV", nextSequence: 18, padLength: 4 },
  { kind: "quotation", prefix: "QT", nextSequence: 7, padLength: 4 },
  { kind: "sales_return", prefix: "SR", nextSequence: 3, padLength: 4 },
  { kind: "shipment", prefix: "SHP", nextSequence: 5, padLength: 4 },
];

let numbering: DocumentNumberingSettings = {
  sequences: DEFAULT_SEQUENCES.map((s) => ({ ...s })),
  updatedAt: nowIso(),
};
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function isSettings(v: unknown): v is DocumentNumberingSettings {
  if (!v || typeof v !== "object") return false;
  const r = v as DocumentNumberingSettings;
  return Array.isArray(r.sequences);
}

function normalizeSequence(raw: DocumentSequenceConfig): DocumentSequenceConfig {
  return {
    kind: raw.kind,
    prefix: raw.prefix.trim().toUpperCase(),
    nextSequence: Math.max(1, Math.floor(raw.nextSequence)),
    padLength: Math.min(8, Math.max(3, Math.floor(raw.padLength))),
  };
}

function normalize(raw: DocumentNumberingSettings): DocumentNumberingSettings {
  const byKind = new Map<DocumentNumberKind, DocumentSequenceConfig>();
  for (const def of DEFAULT_SEQUENCES) {
    byKind.set(def.kind, { ...def });
  }
  for (const row of raw.sequences) {
    if (byKind.has(row.kind)) {
      byKind.set(row.kind, normalizeSequence(row));
    }
  }
  return {
    sequences: [...byKind.values()],
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, [numbering], normalize);
}

export function hydrateDocumentNumbering(): void {
  if (hydrated) return;
  const stored = loadJsonRecords(STORAGE_KEY, isSettings, normalize);
  if (stored?.[0]) numbering = stored[0];
  hydrated = true;
  emit();
}

const SERVER_NUMBERING: DocumentNumberingSettings = {
  sequences: DEFAULT_SEQUENCES.map((s) => ({ ...s })),
  updatedAt: "1970-01-01T00:00:00.000Z",
};

export function useDocumentNumbering(): DocumentNumberingSettings {
  hydrateDocumentNumbering();
  return useSyncExternalStore(
    subscribe,
    () => numbering,
    () => SERVER_NUMBERING,
  );
}

export function getDocumentSequence(
  kind: DocumentNumberKind,
): DocumentSequenceConfig | undefined {
  hydrateDocumentNumbering();
  return numbering.sequences.find((s) => s.kind === kind);
}

export function formatDocumentPreview(config: DocumentSequenceConfig): string {
  const year = new Date().getFullYear();
  const seq = String(config.nextSequence).padStart(config.padLength, "0");
  return `${config.prefix}-${seq}-${year}`;
}

/**
 * Allocates the next document number from settings and advances the sequence.
 * Frontend-local only — not multi-tab safe.
 */
export function allocateDocumentNumber(kind: DocumentNumberKind): string {
  hydrateDocumentNumbering();
  const current = numbering.sequences.find((s) => s.kind === kind);
  if (!current) {
    throw new Error(`unknown-document-kind:${kind}`);
  }
  const formatted = formatDocumentPreview(current);
  numbering = normalize({
    sequences: numbering.sequences.map((s) =>
      s.kind === kind
        ? { ...s, nextSequence: s.nextSequence + 1 }
        : s,
    ),
    updatedAt: nowIso(),
  });
  persist();
  emit();
  return formatted;
}

export function updateDocumentNumbering(
  sequences: DocumentSequenceConfig[],
): DocumentNumberingSettings {
  hydrateDocumentNumbering();
  numbering = normalize({
    sequences,
    updatedAt: nowIso(),
  });
  persist();
  emit();
  logClientActivity({
    entityType: "document_numbering",
    entityId: "default",
    action: "update",
    summaryEn: "Updated document numbering prefixes and sequences",
    summaryAr: "تحديث بادئات وسلاسل ترقيم المستندات",
  });
  return numbering;
}

export function __resetDocumentNumberingForTests(): void {
  numbering = {
    sequences: DEFAULT_SEQUENCES.map((s) => ({ ...s })),
    updatedAt: nowIso(),
  };
  hydrated = false;
  getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  emit();
}