"use client";

import { useSyncExternalStore } from "react";

import { activityTimestampIso } from "@/lib/activity-actor";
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
import {
  approvalActionsFor,
  cancelApprovalRequest,
  createApprovalRequest,
  getApprovalRequestById,
  rulesRequiringApproval,
} from "@/lib/approvals-store";
import { getLatestExchangeRate, getRateAsOf } from "@/lib/exchange-rates-store";
import { getItemById, listItems } from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { appendPriceHistory } from "@/lib/price-history-store";
import type { ApprovalRequestRecord, ApprovalRuleRecord } from "@/types/approval-workflow";
import type {
  PendingPriceChange,
  PriceList,
  PriceListBasis,
  PriceListFormValues,
  PriceListItem,
  PriceListStatus,
  PricingCurrency,
} from "@/types/pricing";
import { registerStorageReloader } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:price-lists:v1";

const SEED: readonly PriceList[] = [
  {
    id: "pl-001",
    code: "PL-RETAIL",
    nameEn: "Retail price list",
    nameAr: "قائمة أسعار التجزئة",
    currency: "USD",
    status: "active",
    items: [
      {
        itemId: "item-001",
        price: 17.5,
        currency: "USD",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
      {
        itemId: "item-002",
        price: 42,
        currency: "USD",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ],
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
  {
    id: "pl-002",
    code: "PL-EGP",
    nameEn: "Local EGP list",
    nameAr: "قائمة الجنيه المصري",
    currency: "EGP",
    status: "active",
    items: [
      {
        itemId: "item-001",
        price: 850,
        currency: "EGP",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ],
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let lists: readonly PriceList[] = SEED.map(normalizeList);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isList(value: unknown): value is PriceList {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<PriceList>;
  return typeof p.id === "string" && typeof p.code === "string" && Array.isArray(p.items);
}

const BASES: readonly PriceListBasis[] = ["manual", "fx_linked", "margin_on_cost"];

function finiteOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeItem(raw: PriceListItem): PriceListItem {
  return {
    itemId: raw.itemId,
    price: Number(raw.price) || 0,
    currency: raw.currency === "USD" ? "USD" : "EGP",
    effectiveFrom: raw.effectiveFrom || todayIsoDate(),
    effectiveTo: raw.effectiveTo?.trim() || null,
    fxEgpPerUsd: finiteOrNull(raw.fxEgpPerUsd),
    updatedAt: raw.updatedAt || null,
  };
}

function normalizePending(raw: PendingPriceChange): PendingPriceChange {
  return {
    requestId: raw.requestId,
    itemId: raw.itemId,
    price: Number(raw.price) || 0,
    currency: raw.currency === "USD" ? "USD" : "EGP",
    previousPrice: finiteOrNull(raw.previousPrice),
    changePct: finiteOrNull(raw.changePct),
    effectiveFrom: raw.effectiveFrom || todayIsoDate(),
    effectiveTo: raw.effectiveTo?.trim() || null,
    reason: raw.reason?.trim() ?? "",
    requestedAt: raw.requestedAt || nowIso(),
  };
}

function normalizeList(raw: PriceList): PriceList {
  const margin = finiteOrNull(raw.defaultMarginPct);
  return {
    ...raw,
    code: raw.code.trim().toUpperCase(),
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim() || raw.nameEn.trim(),
    currency: raw.currency === "USD" ? "USD" : "EGP",
    status: raw.status === "inactive" ? "inactive" : "active",
    basis: raw.basis && BASES.includes(raw.basis) ? raw.basis : "manual",
    defaultMarginPct: margin,
    notes: raw.notes?.trim() ?? "",
    items: (raw.items ?? []).map(normalizeItem),
    pending: (raw.pending ?? []).filter((p) => p && typeof p.requestId === "string").map(normalizePending),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function currentFx(): number | null {
  const fx = getLatestExchangeRate()?.egpPerUsd ?? null;
  return fx != null && fx > 0 ? fx : null;
}

function localDayOf(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The rate a line was priced under (TA-31 "old exchange rate"). Lines written
 * before FX was stamped (seed / legacy) fall back to the approved rate on the
 * day the line was last set, else its effective date — never today's rate,
 * which made a reprice record old FX = new FX (EQ-43). Unknown stays null.
 */
function lineRecordedFx(line: PriceListItem): number | null {
  if (line.fxEgpPerUsd != null && line.fxEgpPerUsd > 0) return line.fxEgpPerUsd;
  const day = (line.updatedAt && localDayOf(line.updatedAt)) || line.effectiveFrom;
  const rate = day ? getRateAsOf(day)?.egpPerUsd ?? null : null;
  return rate != null && rate > 0 ? rate : null;
}

function parseMargin(value: string | undefined, fallback: number | null): number | null {
  if (value === undefined) return fallback;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0 || n > 1000) throw new PriceListError("invalid-margin");
  return round2(n);
}

function persist() {
  saveJsonRecords(STORAGE_KEY, lists, normalizeList);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isList, normalizeList);
  if (stored?.length) lists = stored;
  else {
    lists = SEED.map(normalizeList);
    persist();
  }
}

function scheduleHydrate() {
  if (hydrated || hydrateScheduled || !canUseBrowserStorage()) return;
  hydrateScheduled = true;
  setTimeout(() => {
    applyStored();
    emit();
  }, 0);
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

export function usePriceLists(): readonly PriceList[] {
  return useSyncExternalStore(subscribe, () => lists, () => SEED);
}

export function listPriceLists(): readonly PriceList[] {
  ensureHydrated();
  return lists.map((l) => normalizeList(l));
}

export function getPriceListById(id: string): PriceList | undefined {
  ensureHydrated();
  const found = lists.find((l) => l.id === id);
  return found ? normalizeList(found) : undefined;
}

export function getPriceListByCode(code: string): PriceList | undefined {
  ensureHydrated();
  const normalized = code.trim().toUpperCase();
  const found = lists.find((l) => l.code === normalized);
  return found ? normalizeList(found) : undefined;
}

export class PriceListError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "PriceListError";
  }
}

export function isPriceListCodeTaken(code: string, excludeId?: string): boolean {
  ensureHydrated();
  const normalized = code.trim().toUpperCase();
  if (!normalized) return false;
  return lists.some(
    (l) => l.code === normalized && (excludeId == null || l.id !== excludeId),
  );
}

function stampActivity(
  action: string,
  entityId: string,
  summaryEn: string,
  summaryAr: string,
) {
  logClientActivity({
    entityType: "price_list",
    entityId,
    action,
    summaryEn,
    summaryAr,
    createdAt: activityTimestampIso(),
  });
}

export function createPriceList(values: PriceListFormValues): PriceList {
  ensureHydrated();
  const code = values.code.trim().toUpperCase();
  if (!code || !values.nameAr.trim()) {
    throw new PriceListError("invalid-form");
  }
  if (isPriceListCodeTaken(code)) throw new PriceListError("duplicate-code");
  const margin = parseMargin(values.defaultMarginPct, null);
  const source = values.copyFromListId ? lists.find((l) => l.id === values.copyFromListId) : undefined;
  if (values.copyFromListId && !source) throw new PriceListError("copy-source-not-found");
  const fx = currentFx();
  const ts = activityTimestampIso();
  const today = todayIsoDate();

  // §27 — copied lines convert into the new list currency with the approved FX.
  const copied: PriceListItem[] = [];
  if (source) {
    for (const line of source.items) {
      if (line.effectiveTo && line.effectiveTo < today) continue;
      let price = line.price;
      if (line.currency !== values.currency) {
        if (!fx) throw new PriceListError("fx-required");
        price = values.currency === "EGP" ? line.price * fx : line.price / fx;
      }
      copied.push(
        normalizeItem({
          itemId: line.itemId,
          price: round2(price),
          currency: values.currency,
          effectiveFrom: today,
          effectiveTo: null,
          fxEgpPerUsd: fx,
          updatedAt: ts,
        }),
      );
    }
  }

  const record = normalizeList({
    id: generatePrefixedId(
      "pl",
      lists.map((l) => l.id),
    ),
    code,
    nameEn: values.nameEn.trim() || values.nameAr.trim(),
    nameAr: values.nameAr.trim() || values.nameEn.trim(),
    currency: values.currency,
    status: values.status,
    basis: values.basis ?? "manual",
    defaultMarginPct: margin,
    notes: values.notes ?? "",
    items: copied,
    createdAt: ts,
    updatedAt: ts,
  });
  lists = [record, ...lists.map(normalizeList)];
  persist();
  emit();
  stampActivity(
    "create",
    record.id,
    source
      ? `Price list ${record.code} created from ${source.code} (${copied.length} lines)`
      : `Price list ${record.code} created`,
    source
      ? `تم إنشاء قائمة الأسعار ${record.code} من ${source.code} (${copied.length} سطر)`
      : `تم إنشاء قائمة الأسعار ${record.code}`,
  );
  if (source) {
    for (const line of copied) {
      const catalog = getItemById(line.itemId);
      appendPriceHistory({
        priceListId: record.id,
        priceListCode: record.code,
        itemId: line.itemId,
        itemCode: catalog?.itemCode ?? line.itemId,
        previousPrice: null,
        newPrice: line.price,
        currency: line.currency,
        effectiveFrom: line.effectiveFrom,
        effectiveTo: null,
        source: "price_list_manual",
        sourceRef: source.id,
        reason: `Copied from ${source.code}`,
        summaryEn: `Copied ${catalog?.itemCode ?? line.itemId} from ${source.code} to ${record.code}`,
        summaryAr: `نسخ ${catalog?.itemCode ?? line.itemId} من ${source.code} إلى ${record.code}`,
      });
    }
  }
  return record;
}

export function updatePriceList(
  id: string,
  values: Partial<PriceListFormValues>,
): PriceList {
  ensureHydrated();
  const existing = lists.find((l) => l.id === id);
  if (!existing) throw new PriceListError("not-found");
  const code = values.code?.trim().toUpperCase() ?? existing.code;
  if (values.code && isPriceListCodeTaken(code, id)) {
    throw new PriceListError("duplicate-code");
  }
  if (values.nameAr !== undefined && !values.nameAr.trim()) {
    throw new PriceListError("invalid-form");
  }
  const updated = normalizeList({
    ...existing,
    code,
    nameEn: values.nameEn?.trim() || values.nameAr?.trim() || existing.nameEn,
    nameAr: values.nameAr?.trim() ?? existing.nameAr,
    currency: values.currency ?? existing.currency,
    status: values.status ?? existing.status,
    basis: values.basis ?? existing.basis,
    defaultMarginPct: parseMargin(values.defaultMarginPct, existing.defaultMarginPct ?? null),
    notes: values.notes ?? existing.notes,
    updatedAt: activityTimestampIso(),
  });
  lists = lists.map((l) => (l.id === id ? updated : normalizeList(l)));
  persist();
  emit();
  stampActivity(
    "update",
    id,
    `Price list ${updated.code} updated`,
    `تم تحديث قائمة الأسعار ${updated.code}`,
  );
  return updated;
}

export function setPriceListStatus(id: string, status: PriceListStatus): PriceList {
  return updatePriceList(id, { status });
}

export interface SetItemPriceOptions {
  skipHistory?: boolean;
  historySource?: import("@/types/pricing").PriceHistorySource;
  historySourceRef?: string | null;
  /** §31 — change reason stored on the history entry. */
  reason?: string | null;
  summaryEn?: string;
  summaryAr?: string;
}

export function setPriceListItemPrice(
  listId: string,
  itemId: string,
  price: number,
  currency: PricingCurrency,
  effectiveFrom: string,
  effectiveTo: string | null,
  options?: SetItemPriceOptions,
): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  if (!Number.isFinite(price) || price < 0) throw new PriceListError("invalid-price");
  if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) {
    throw new PriceListError("invalid-dates");
  }

  const catalog = getItemById(itemId) ?? listItems().find((i) => i.id === itemId);
  if (!catalog) throw new PriceListError("unknown-item");

  const existingLine = list.items.find((i) => i.itemId === itemId);
  const previousPrice = existingLine?.price ?? null;

  const stamp = activityTimestampIso();
  const line = normalizeItem({
    itemId,
    price: round2(price),
    currency,
    effectiveFrom: effectiveFrom || todayIsoDate(),
    effectiveTo,
    fxEgpPerUsd: currentFx(),
    updatedAt: stamp,
  });

  const nextItems = existingLine
    ? list.items.map((i) => (i.itemId === itemId ? line : normalizeItem(i)))
    : [...list.items.map(normalizeItem), line];

  const updated = normalizeList({
    ...list,
    items: nextItems,
    updatedAt: stamp,
  });

  lists = lists.map((l) => (l.id === listId ? updated : normalizeList(l)));
  persist();
  emit();

  if (!options?.skipHistory) {
    const source = options?.historySource ?? "price_list_manual";
    appendPriceHistory({
      priceListId: list.id,
      priceListCode: list.code,
      itemId,
      itemCode: catalog.itemCode,
      previousPrice,
      newPrice: line.price,
      currency: line.currency,
      effectiveFrom: line.effectiveFrom,
      effectiveTo: line.effectiveTo,
      source,
      sourceRef: options?.historySourceRef ?? null,
      previousFxEgpPerUsd: existingLine ? lineRecordedFx(existingLine) : undefined,
      newFxEgpPerUsd: line.fxEgpPerUsd ?? undefined,
      reason: options?.reason ?? null,
      summaryEn:
        options?.summaryEn ??
        `Price for ${catalog.itemCode} on ${list.code}: ${line.price} ${line.currency}`,
      summaryAr:
        options?.summaryAr ??
        `سعر ${catalog.itemCode} في ${list.code}: ${line.price} ${line.currency}`,
    });
    stampActivity(
      "price",
      listId,
      `Item ${catalog.itemCode} price set on ${list.code}`,
      `تعيين سعر الصنف ${catalog.itemCode} في ${list.code}`,
    );
  }

  return updated;
}

export function removePriceListItem(listId: string, itemId: string, reason?: string): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  const line = list.items.find((i) => i.itemId === itemId);
  if (!line) throw new PriceListError("line-not-found");
  if ((list.pending ?? []).some((p) => p.itemId === itemId)) throw new PriceListError("line-pending");
  const catalog = getItemById(itemId);
  const updated = normalizeList({
    ...list,
    items: list.items.filter((i) => i.itemId !== itemId).map(normalizeItem),
    updatedAt: activityTimestampIso(),
  });
  lists = lists.map((l) => (l.id === listId ? updated : normalizeList(l)));
  persist();
  emit();
  if (catalog) {
    appendPriceHistory({
      priceListId: list.id,
      priceListCode: list.code,
      itemId,
      itemCode: catalog.itemCode,
      previousPrice: line.price,
      newPrice: line.price,
      currency: line.currency,
      effectiveFrom: line.effectiveFrom,
      effectiveTo: line.effectiveTo,
      source: "price_list_manual",
      sourceRef: null,
      reason: reason?.trim() || null,
      previousFxEgpPerUsd: lineRecordedFx(line),
      newFxEgpPerUsd: lineRecordedFx(line),
      summaryEn: `Removed ${catalog.itemCode} from ${list.code}`,
      summaryAr: `إزالة ${catalog.itemCode} من ${list.code}`,
    });
  }
  stampActivity(
    "remove-line",
    listId,
    `Item ${catalog?.itemCode ?? itemId} removed from ${list.code}`,
    `إزالة الصنف ${catalog?.itemCode ?? itemId} من ${list.code}`,
  );
  return updated;
}

export function deletePriceList(id: string): void {
  ensureHydrated();
  const list = lists.find((l) => l.id === id);
  if (!list) throw new PriceListError("not-found");
  // Priced lists are retired by deactivation so their history keeps a home.
  if (list.items.length > 0) throw new PriceListError("has-lines");
  if ((list.pending ?? []).length > 0) throw new PriceListError("line-pending");
  lists = lists.filter((l) => l.id !== id).map(normalizeList);
  retirePrefixedId(list.id, list.code); // AM-12
  persist();
  emit();
  stampActivity(
    "delete",
    id,
    `Price list ${list.code} deleted`,
    `تم حذف قائمة الأسعار ${list.code}`,
  );
}


/* ───────────── Line lifecycle (effective dates) ───────────── */

export type PriceLineStatus = "active" | "scheduled" | "expired";

export function priceLineStatus(
  line: Pick<PriceListItem, "effectiveFrom" | "effectiveTo">,
  today: string = todayIsoDate(),
): PriceLineStatus {
  if (line.effectiveFrom > today) return "scheduled";
  if (line.effectiveTo && line.effectiveTo < today) return "expired";
  return "active";
}

/* ───────────── Selling price change approval (TA2-APW, selling_price_change) ───────────── */

export const PRICE_LINE_ENTITY = "price-list-line";

export function priceLineEntityId(listId: string, itemId: string): string {
  return `${listId}~${itemId}`;
}

export type PriceChangeGateStatus = "new_line" | "not_required" | "required";

export interface PriceChangeGate {
  status: PriceChangeGateStatus;
  previousPrice: number | null;
  /** Absolute % change vs the current line (converted with approved FX across currencies). */
  changePct: number | null;
  rule: ApprovalRuleRecord | null;
}

/**
 * Whether a manual price write needs a manager decision: an active
 * `selling_price_change` rule whose % threshold the change meets. New lines
 * have no previous price and are never gated. Browser-local guidance — not
 * server-enforced authorization (CR-AUTH-01).
 */
export function priceChangeGate(
  list: Pick<PriceList, "items">,
  itemId: string,
  price: number,
  currency: PricingCurrency,
): PriceChangeGate {
  const existing = list.items.find((i) => i.itemId === itemId);
  if (!existing) return { status: "new_line", previousPrice: null, changePct: null, rule: null };
  let previous = existing.price;
  if (existing.currency !== currency) {
    const fx = currentFx();
    previous = fx ? (currency === "EGP" ? existing.price * fx : existing.price / fx) : NaN;
  }
  const changePct =
    Number.isFinite(previous) && previous > 0 ? round2(Math.abs(((price - previous) / previous) * 100)) : null;
  const rules = rulesRequiringApproval("selling_price_change", changePct == null ? {} : { proposedNumeric: changePct });
  if (rules.length === 0 || changePct === 0) {
    return { status: "not_required", previousPrice: existing.price, changePct, rule: null };
  }
  const rule = [...rules].sort((a, b) => (b.threshold ?? 0) - (a.threshold ?? 0))[0] ?? null;
  return { status: "required", previousPrice: existing.price, changePct, rule };
}

export interface SavePriceLineInput {
  listId: string;
  itemId: string;
  price: number;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string;
}

export type SavePriceLineResult =
  | { kind: "applied"; list: PriceList }
  | { kind: "pending"; list: PriceList; request: ApprovalRequestRecord };

function fmtPrice(price: number, currency: PricingCurrency) {
  return `${price.toFixed(2)} ${currency}`;
}

/** Manual price write from the list screens — applies, or holds for approval. */
export function savePriceListLine(input: SavePriceLineInput): SavePriceLineResult {
  ensureHydrated();
  const list = lists.find((l) => l.id === input.listId);
  if (!list) throw new PriceListError("not-found");
  if (!Number.isFinite(input.price) || input.price < 0) throw new PriceListError("invalid-price");
  if (input.effectiveTo && input.effectiveTo < input.effectiveFrom) throw new PriceListError("invalid-dates");
  if ((list.pending ?? []).some((p) => p.itemId === input.itemId)) throw new PriceListError("line-pending");
  const catalog = getItemById(input.itemId);
  if (!catalog) throw new PriceListError("unknown-item");

  const price = round2(input.price);
  const gate = priceChangeGate(list, input.itemId, price, input.currency);
  if (gate.status !== "required") {
    const updated = setPriceListItemPrice(
      list.id,
      input.itemId,
      price,
      input.currency,
      input.effectiveFrom,
      input.effectiveTo,
      { reason: input.reason },
    );
    return { kind: "applied", list: updated };
  }

  if (!input.reason.trim()) throw new PriceListError("reason-required");
  const existing = list.items.find((i) => i.itemId === input.itemId)!;
  const request = createApprovalRequest({
    ruleId: gate.rule?.id ?? null,
    operationType: "selling_price_change",
    entityType: PRICE_LINE_ENTITY,
    entityId: priceLineEntityId(list.id, input.itemId),
    originalValue: fmtPrice(existing.price, existing.currency),
    proposedValue: fmtPrice(price, input.currency),
    reason: input.reason,
    relatedTransactionId: `${list.code} · ${catalog.itemCode}`,
    proposedNumeric: gate.changePct,
  });
  const pending = normalizePending({
    requestId: request.id,
    itemId: input.itemId,
    price,
    currency: input.currency,
    previousPrice: existing.price,
    changePct: gate.changePct,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    reason: input.reason,
    requestedAt: request.requestedAt,
  });
  const updated = normalizeList({ ...list, pending: [...(list.pending ?? []), pending], updatedAt: activityTimestampIso() });
  lists = lists.map((l) => (l.id === list.id ? updated : normalizeList(l)));
  persist();
  emit();
  stampActivity(
    "price-approval-requested",
    list.id,
    `Price change for ${catalog.itemCode} on ${list.code} sent for approval (${request.id})`,
    `إرسال تغيير سعر ${catalog.itemCode} في ${list.code} للموافقة (${request.id})`,
  );
  return { kind: "pending", list: updated, request };
}

function dropPending(listId: string, requestId: string): PriceList {
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  const updated = normalizeList({
    ...list,
    pending: (list.pending ?? []).filter((p) => p.requestId !== requestId),
    updatedAt: activityTimestampIso(),
  });
  lists = lists.map((l) => (l.id === listId ? updated : normalizeList(l)));
  persist();
  emit();
  return updated;
}

/** Apply a held price change once its approval request is approved. */
export function applyApprovedPriceChange(listId: string, requestId: string): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  const pending = (list.pending ?? []).find((p) => p.requestId === requestId);
  if (!pending) throw new PriceListError("pending-not-found");
  const request = getApprovalRequestById(requestId);
  if (!request || request.status !== "approved") throw new PriceListError("not-approved");
  dropPending(listId, requestId);
  return setPriceListItemPrice(listId, pending.itemId, pending.price, pending.currency, pending.effectiveFrom, pending.effectiveTo, {
    historySourceRef: requestId,
    reason: pending.reason,
  });
}

/** Withdraw a held change (cancels the request when it is still open). */
export function withdrawPendingPriceChange(listId: string, requestId: string): PriceList {
  ensureHydrated();
  const list = lists.find((l) => l.id === listId);
  if (!list) throw new PriceListError("not-found");
  const pending = (list.pending ?? []).find((p) => p.requestId === requestId);
  if (!pending) throw new PriceListError("pending-not-found");
  const request = getApprovalRequestById(requestId);
  if (request && approvalActionsFor(request.status).includes("cancel")) {
    cancelApprovalRequest(requestId);
  }
  const updated = dropPending(listId, requestId);
  const catalog = getItemById(pending.itemId);
  stampActivity(
    "price-approval-withdrawn",
    listId,
    `Held price change for ${catalog?.itemCode ?? pending.itemId} on ${list.code} withdrawn`,
    `سحب تغيير السعر المعلق لـ ${catalog?.itemCode ?? pending.itemId} في ${list.code}`,
  );
  return updated;
}

/* ───────────── §27 calculation helpers ───────────── */

/** USD × approved FX = EGP (§27). */
export function egpFromUsd(usd: number, fx: number | null): number | null {
  return fx && fx > 0 && Number.isFinite(usd) ? round2(usd * fx) : null;
}

/** Cost × (1 + margin %) — cost in the line currency. */
export function priceFromMargin(cost: number, marginPct: number): number | null {
  return Number.isFinite(cost) && cost > 0 && Number.isFinite(marginPct) ? round2(cost * (1 + marginPct / 100)) : null;
}

export function approvedFxRate(): number | null {
  return currentFx();
}

export function __resetPriceListsStoreForTests(
  seed: readonly PriceList[] = SEED,
): void {
  lists = seed.map(normalizeList);
  hydrated = true;
  hydrateScheduled = true;
  if (canUseBrowserStorage()) {
    try {
      getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    persist();
  }
  emit();
}

/** AM-52: re-read from storage after a rolled-back transaction. */
function reloadFromStorageForTransaction(): void {
  hydrated = false;
  applyStored();
  emit();
}
registerStorageReloader(STORAGE_KEY, reloadFromStorageForTransaction);
