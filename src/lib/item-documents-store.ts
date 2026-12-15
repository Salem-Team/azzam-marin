/**
 * Browser-local item document store (IndexedDB blobs + localStorage meta).
 * Frontend adapter — not multi-user / cloud object storage (TA2-IDA-02-05).
 */

import { workspaceDbName } from "@/lib/storage-workspace";
import {
  localDbDeleteBlob,
  localDbGetBlob,
  localDbPutBlob,
  usesLocalDbBlobs,
} from "@/lib/local-db-storage";
import {
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { activityTimestampIso, currentActivityActor } from "@/lib/activity-actor";
import type {
  ItemAttachmentDocumentCategory,
  ItemDocumentMeta,
} from "@/types/item-document";

export const ITEM_DOCS_META_KEY = "azzam-marine:item-docs-meta:v1";
export const ITEM_DOCS_DB = "azzam-marine-item-documents";
export const ITEM_DOCS_STORE = "blobs";

/** Interim limit per DEC-TA2-IDA-LIMIT — matches item image cap. */
export const ITEM_DOC_MAX_BYTES = 2 * 1024 * 1024;

export const ITEM_DOC_ACCEPT = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const ITEM_DOC_ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp";

export type ItemDocValidationError =
  | "too-large"
  | "invalid-type"
  | "empty"
  | "storage-unavailable"
  | "write-failed";

function getLocalStorage(): Storage | null {
  // Workspace-aware accessor (real vs demo) — see storage-workspace.ts.
  return getBrowserLocalStorage();
}

function isMeta(value: unknown): value is ItemDocumentMeta {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<ItemDocumentMeta>;
  return (
    typeof r.id === "string" &&
    typeof r.itemId === "string" &&
    typeof r.category === "string" &&
    typeof r.fileName === "string" &&
    typeof r.mimeType === "string" &&
    typeof r.sizeBytes === "number" &&
    typeof r.uploadedAt === "string" &&
    typeof r.uploadedBy === "string"
  );
}

// DI-N1: guarded load (an unreadable payload is kept aside, not overwritten).
function loadMeta(): ItemDocumentMeta[] {
  return loadJsonRecords(ITEM_DOCS_META_KEY, isMeta, (r) => r) ?? [];
}

function saveMeta(records: readonly ItemDocumentMeta[]): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  try {
    return saveJsonRecords(ITEM_DOCS_META_KEY, records, (r) => r).ok;
  } catch {
    return false;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("indexeddb-unavailable"));
      return;
    }
    const req = indexedDB.open(workspaceDbName(ITEM_DOCS_DB), 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ITEM_DOCS_STORE)) {
        db.createObjectStore(ITEM_DOCS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("indexeddb-open-failed"));
  });
}

async function idbPut(id: string, blob: Blob): Promise<void> {
  if (usesLocalDbBlobs()) return localDbPutBlob(workspaceDbName(ITEM_DOCS_DB), id, blob);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ITEM_DOCS_STORE, "readwrite");
      tx.objectStore(ITEM_DOCS_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("idb-put-failed"));
    });
  } finally {
    db.close();
  }
}

async function idbGet(id: string): Promise<Blob | null> {
  if (usesLocalDbBlobs()) return localDbGetBlob(workspaceDbName(ITEM_DOCS_DB), id);
  const db = await openDb();
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(ITEM_DOCS_STORE, "readonly");
      const req = tx.objectStore(ITEM_DOCS_STORE).get(id);
      req.onsuccess = () => {
        const value = req.result;
        resolve(value instanceof Blob ? value : null);
      };
      req.onerror = () => reject(req.error ?? new Error("idb-get-failed"));
    });
  } finally {
    db.close();
  }
}

async function idbDelete(id: string): Promise<void> {
  if (usesLocalDbBlobs()) return localDbDeleteBlob(workspaceDbName(ITEM_DOCS_DB), id);
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ITEM_DOCS_STORE, "readwrite");
      tx.objectStore(ITEM_DOCS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("idb-delete-failed"));
    });
  } finally {
    db.close();
  }
}

function newDocId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `idoc-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `idoc-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function extensionOk(fileName: string): boolean {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return ["pdf", "png", "jpg", "jpeg", "webp"].includes(ext);
}

export function validateItemDocumentFile(
  file: File,
): { ok: true } | { ok: false; error: ItemDocValidationError } {
  if (!file || file.size <= 0) return { ok: false, error: "empty" };
  if (file.size > ITEM_DOC_MAX_BYTES) return { ok: false, error: "too-large" };
  const mimeOk =
    (ITEM_DOC_ACCEPT as readonly string[]).includes(file.type) ||
    file.type === "" ||
    file.type.startsWith("image/");
  if (!mimeOk && !extensionOk(file.name)) {
    return { ok: false, error: "invalid-type" };
  }
  return { ok: true };
}

export function listItemDocuments(itemId: string): ItemDocumentMeta[] {
  return loadMeta()
    .filter((d) => d.itemId === itemId)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function getItemDocumentMeta(id: string): ItemDocumentMeta | undefined {
  return loadMeta().find((d) => d.id === id);
}

export async function addItemDocument(input: {
  itemId: string;
  file: File;
  category: ItemAttachmentDocumentCategory;
}): Promise<
  | { ok: true; meta: ItemDocumentMeta }
  | { ok: false; error: ItemDocValidationError }
> {
  const check = validateItemDocumentFile(input.file);
  if (!check.ok) return check;

  if (typeof indexedDB === "undefined" || !getLocalStorage()) {
    return { ok: false, error: "storage-unavailable" };
  }

  const actor = currentActivityActor();
  const id = newDocId();
  const meta: ItemDocumentMeta = {
    id,
    itemId: input.itemId,
    category: input.category,
    fileName: input.file.name,
    mimeType: input.file.type || "application/octet-stream",
    sizeBytes: input.file.size,
    uploadedAt: activityTimestampIso(),
    uploadedBy: actor.userId,
    uploadedByNameEn: actor.nameEn,
    uploadedByNameAr: actor.nameAr,
  };

  try {
    await idbPut(id, input.file);
  } catch {
    return { ok: false, error: "write-failed" };
  }

  const next = [meta, ...loadMeta()];
  if (!saveMeta(next)) {
    try {
      await idbDelete(id);
    } catch {
      /* best-effort rollback */
    }
    return { ok: false, error: "write-failed" };
  }

  return { ok: true, meta };
}

export async function removeItemDocument(
  id: string,
): Promise<{ ok: true } | { ok: false; error: "not-found" | "write-failed" }> {
  const all = loadMeta();
  const existing = all.find((d) => d.id === id);
  if (!existing) return { ok: false, error: "not-found" };

  const next = all.filter((d) => d.id !== id);
  if (!saveMeta(next)) return { ok: false, error: "write-failed" };

  try {
    await idbDelete(id);
  } catch {
    /* meta removed — orphan blob acceptable in browser-local adapter */
  }
  return { ok: true };
}

export async function getItemDocumentBlob(id: string): Promise<Blob | null> {
  try {
    return await idbGet(id);
  } catch {
    return null;
  }
}

/** Test helper */
export function __resetItemDocumentsForTests(): void {
  const storage = getLocalStorage();
  storage?.removeItem(ITEM_DOCS_META_KEY);
}