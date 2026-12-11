/**
 * Persistent transaction feedback (session + short local history).
 * Complements ephemeral toasts — critical ERP confirmations stay until dismissed.
 */

import { getBrowserLocalStorage, nowIso } from "@/lib/browser-entity-store";

export type TransactionFeedbackTone = "success" | "error" | "warning" | "info";

export type TransactionFeedbackAction = {
  id: string;
  labelEn: string;
  labelAr: string;
  href?: string;
  /** When true, dismissing happens after navigation click. */
  dismissOnNavigate?: boolean;
  primary?: boolean;
};

export type TransactionFeedback = {
  id: string;
  tone: TransactionFeedbackTone;
  titleEn: string;
  titleAr: string;
  detailEn?: string;
  detailAr?: string;
  reference?: string;
  entityType?: string;
  entityId?: string;
  actions?: TransactionFeedbackAction[];
  createdAt: string;
  /** Sticky until dismiss / replace (default true for success/error). */
  sticky?: boolean;
};

const HISTORY_KEY = "azzam-marine:tx-feedback-history:v1";
const HISTORY_MAX = 30;

type Listener = () => void;

let active: TransactionFeedback | null = null;
let history: TransactionFeedback[] = [];
let hydrated = false;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function loadHistory() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try {
    const raw = getBrowserLocalStorage()?.getItem(HISTORY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { version?: number; items?: unknown };
    if (parsed?.version !== 1 || !Array.isArray(parsed.items)) return;
    history = parsed.items.filter(
      (item): item is TransactionFeedback =>
        !!item &&
        typeof item === "object" &&
        typeof (item as TransactionFeedback).id === "string" &&
        typeof (item as TransactionFeedback).titleEn === "string",
    );
  } catch {
    history = [];
  }
}

function persistHistory() {
  if (typeof window === "undefined") return;
  try {
    getBrowserLocalStorage()?.setItem(
      HISTORY_KEY,
      JSON.stringify({ version: 1, items: history.slice(0, HISTORY_MAX) }),
    );
  } catch {
    /* ignore quota */
  }
}

function subscribe(listener: Listener) {
  loadHistory();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getActiveTransactionFeedback(): TransactionFeedback | null {
  return active;
}

export function listTransactionFeedbackHistory(): readonly TransactionFeedback[] {
  loadHistory();
  return history;
}

export function pushTransactionFeedback(
  input: Omit<TransactionFeedback, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  },
): TransactionFeedback {
  loadHistory();
  const sticky =
    input.sticky ??
    (input.tone === "success" ||
      input.tone === "error" ||
      input.tone === "warning");
  const record: TransactionFeedback = {
    ...input,
    id:
      input.id ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `txf-${Date.now()}`),
    createdAt: input.createdAt ?? nowIso(),
    sticky,
  };
  active = record;
  history = [record, ...history.filter((h) => h.id !== record.id)].slice(
    0,
    HISTORY_MAX,
  );
  persistHistory();
  emit();
  return record;
}

export function dismissTransactionFeedback(id?: string): void {
  if (!active) return;
  if (id && active.id !== id) return;
  active = null;
  emit();
}

export function clearTransactionFeedbackHistory(): void {
  loadHistory();
  history = [];
  persistHistory();
  emit();
}

export function subscribeTransactionFeedback(listener: Listener): () => void {
  return subscribe(listener);
}

export function useTransactionFeedbackActive(): TransactionFeedback | null {
  // Lazy import pattern avoided — consumers use useSyncExternalStore
  return active;
}

export function getTransactionFeedbackServerSnapshot(): null {
  return null;
}

export {
  subscribe as __subscribeTransactionFeedbackForTests,
};
