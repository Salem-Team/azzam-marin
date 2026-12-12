"use client";

import { useSyncExternalStore } from "react";

import {
  activityTimestampIso,
  currentActivityActor,
} from "@/lib/activity-actor";
import {
  scheduleStoreEmit,
  generatePrefixedId,
  getBrowserLocalStorage,
  loadJsonRecords,
  nowIso,
  saveJsonRecords,
  todayIsoDate,
} from "@/lib/browser-entity-store";
import {
  convertUsdToEgp,
  getLatestExchangeRate,
} from "@/lib/exchange-rates-store";
import {
  getItemById,
  syncCatalogSellEgpFromApprovedFx,
} from "@/lib/items-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  getPriceListById,
  setPriceListItemPrice,
} from "@/lib/price-lists-store";
import type {
  AutoRepricePreviewLine,
  AutoRepriceRule,
  AutoRepriceRuleType,
  PriceList,
  PriceListItem,
  PricingCurrency,
} from "@/types/pricing";
import { registerStorageReloader, runStorageTransaction } from "@/lib/storage-transaction";

const STORAGE_KEY = "azzam-marine:auto-reprice-rules:v1";

/* ───────────── Extended rule (store-local; `AutoRepriceRule` stays the shared contract) ───────────── */

/** Where a margin_on_cost rule reads its margin: the rule value, or each item's §27 target margin. */
export type AutoRepriceMarginSource = "rule" | "item";

/** Rounding applied to every proposed price. `cents` keeps two decimals (legacy behaviour). */
export type AutoRepriceRounding = "cents" | "whole" | "ten";

export const AUTO_REPRICE_ROUNDINGS: readonly AutoRepriceRounding[] = ["cents", "whole", "ten"];

/**
 * §29 settings layered on the shared rule shape. Older stored rules are
 * normalized with defaults that reproduce the original engine exactly.
 */
export interface AutoRepriceRuleExt extends AutoRepriceRule {
  /** margin_on_cost only — default `rule`. `item` uses CatalogItem.targetMarginPct, falling back to `marginPct`. */
  marginSource: AutoRepriceMarginSource;
  rounding: AutoRepriceRounding;
  /** Lines whose absolute change is below this % are flagged and left unselected. Default 0. */
  minChangePct: number;
  /** fx_linked + EGP only — also re-derive catalog sell EGP (USD × approved FX) on apply. Default true. */
  syncCatalogEgp: boolean;
  notes: string;
}

const SEED_RULES: readonly AutoRepriceRuleExt[] = [
  {
    id: "ar-001",
    nameEn: "Retail margin on cost",
    nameAr: "هامش التجزئة على التكلفة",
    priceListId: "pl-001",
    ruleType: "margin_on_cost",
    marginPct: 45,
    currency: "USD",
    active: true,
    marginSource: "rule",
    rounding: "cents",
    minChangePct: 0,
    syncCatalogEgp: true,
    notes: "",
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
  {
    id: "ar-002",
    nameEn: "EGP list from FX",
    nameAr: "قائمة الجنيه من سعر الصرف",
    priceListId: "pl-002",
    ruleType: "fx_linked",
    marginPct: 0,
    currency: "EGP",
    active: true,
    marginSource: "rule",
    rounding: "cents",
    minChangePct: 0,
    syncCatalogEgp: true,
    notes: "",
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let rules: readonly AutoRepriceRuleExt[] = SEED_RULES.map(normalizeRule);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isRule(value: unknown): value is AutoRepriceRuleExt {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<AutoRepriceRule>;
  return typeof r.id === "string" && typeof r.priceListId === "string";
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeRule(raw: AutoRepriceRule | AutoRepriceRuleExt): AutoRepriceRuleExt {
  const ext = raw as Partial<AutoRepriceRuleExt> & AutoRepriceRule;
  return {
    ...raw,
    nameEn: (raw.nameEn ?? "").trim(),
    nameAr: (raw.nameAr ?? "").trim() || (raw.nameEn ?? "").trim(),
    marginPct: Number(raw.marginPct) || 0,
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    ruleType:
      raw.ruleType === "fx_linked" ? "fx_linked" : ("margin_on_cost" as AutoRepriceRuleType),
    active: Boolean(raw.active),
    marginSource: ext.marginSource === "item" ? "item" : "rule",
    rounding: AUTO_REPRICE_ROUNDINGS.includes(ext.rounding as AutoRepriceRounding)
      ? (ext.rounding as AutoRepriceRounding)
      : "cents",
    minChangePct: clampNumber(ext.minChangePct, 0, 100, 0),
    syncCatalogEgp: ext.syncCatalogEgp !== false,
    notes: typeof ext.notes === "string" ? ext.notes.trim() : "",
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function persist() {
  saveJsonRecords(STORAGE_KEY, rules, normalizeRule);
}

function applyStored() {
  if (hydrated || !canUseBrowserStorage()) return;
  hydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isRule, normalizeRule);
  if (stored?.length) rules = stored;
  else {
    rules = SEED_RULES.map(normalizeRule);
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

const getServerSnapshot = () => SEED_RULES;

export function useAutoRepriceRules(): readonly AutoRepriceRuleExt[] {
  return useSyncExternalStore(subscribe, () => rules, getServerSnapshot);
}

/** True once browser storage has been read (avoids a seed → stored flash on record pages). */
export function useAutoRepriceRulesHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated || !canUseBrowserStorage(),
    () => false,
  );
}

export function listAutoRepriceRules(): readonly AutoRepriceRuleExt[] {
  ensureHydrated();
  return rules.map(normalizeRule);
}

export function getAutoRepriceRule(id: string): AutoRepriceRuleExt | undefined {
  ensureHydrated();
  const r = rules.find((x) => x.id === id);
  return r ? normalizeRule(r) : undefined;
}

/* ───────────── Form values & validation ───────────── */

export interface AutoRepriceRuleFormValues {
  nameEn: string;
  nameAr: string;
  priceListId: string;
  ruleType: AutoRepriceRuleType;
  marginPct: string;
  currency: PricingCurrency;
  active: boolean;
  marginSource?: AutoRepriceMarginSource;
  rounding?: AutoRepriceRounding;
  minChangePct?: string;
  syncCatalogEgp?: boolean;
  notes?: string;
}

export const EMPTY_AUTO_REPRICE_FORM: Required<AutoRepriceRuleFormValues> = {
  nameEn: "",
  nameAr: "",
  priceListId: "",
  ruleType: "fx_linked",
  marginPct: "0",
  currency: "EGP",
  active: true,
  marginSource: "rule",
  rounding: "cents",
  minChangePct: "0",
  syncCatalogEgp: true,
  notes: "",
};

export const AUTO_REPRICE_NOTES_MAX = 500;
export const AUTO_REPRICE_MARGIN_MAX = 1000;

export function autoRepriceRuleToForm(rule: AutoRepriceRuleExt): Required<AutoRepriceRuleFormValues> {
  return {
    nameEn: rule.nameEn,
    nameAr: rule.nameAr,
    priceListId: rule.priceListId,
    ruleType: rule.ruleType,
    marginPct: String(rule.marginPct),
    currency: rule.currency,
    active: rule.active,
    marginSource: rule.marginSource,
    rounding: rule.rounding,
    minChangePct: String(rule.minChangePct),
    syncCatalogEgp: rule.syncCatalogEgp,
    notes: rule.notes,
  };
}

export type AutoRepriceFieldError =
  | "required"
  | "list-not-found"
  | "invalid-number"
  | "out-of-range"
  | "too-long";

export type AutoRepriceFieldErrors = Partial<
  Record<"nameEn" | "nameAr" | "priceListId" | "marginPct" | "minChangePct" | "notes", AutoRepriceFieldError>
>;

/** Inline validation shared by the rule dialog and the store. */
export function validateAutoRepriceRuleForm(
  values: AutoRepriceRuleFormValues,
  opts?: { requireArabic?: boolean },
): AutoRepriceFieldErrors {
  const errors: AutoRepriceFieldErrors = {};
  if (!values.nameEn.trim()) errors.nameEn = "required";
  if (opts?.requireArabic && !values.nameAr.trim()) errors.nameAr = "required";
  if (!values.priceListId) errors.priceListId = "required";
  else if (!getPriceListById(values.priceListId)) errors.priceListId = "list-not-found";
  if (values.ruleType === "margin_on_cost") {
    const raw = values.marginPct.trim();
    const margin = Number(raw);
    if (!raw) errors.marginPct = "required";
    else if (!Number.isFinite(margin)) errors.marginPct = "invalid-number";
    else if (margin < 0 || margin > AUTO_REPRICE_MARGIN_MAX) errors.marginPct = "out-of-range";
  }
  const minRaw = (values.minChangePct ?? "0").trim();
  if (minRaw) {
    const min = Number(minRaw);
    if (!Number.isFinite(min)) errors.minChangePct = "invalid-number";
    else if (min < 0 || min > 100) errors.minChangePct = "out-of-range";
  }
  if ((values.notes ?? "").trim().length > AUTO_REPRICE_NOTES_MAX) errors.notes = "too-long";
  return errors;
}

function ruleFromForm(
  base: Pick<AutoRepriceRuleExt, "id" | "createdAt" | "updatedAt">,
  values: AutoRepriceRuleFormValues,
): AutoRepriceRuleExt {
  return normalizeRule({
    ...base,
    nameEn: values.nameEn.trim(),
    nameAr: values.nameAr.trim() || values.nameEn.trim(),
    priceListId: values.priceListId,
    ruleType: values.ruleType,
    marginPct: values.ruleType === "margin_on_cost" ? Number(values.marginPct) || 0 : 0,
    currency: values.currency,
    active: values.active,
    marginSource: values.marginSource ?? "rule",
    rounding: values.rounding ?? "cents",
    minChangePct: Number(values.minChangePct ?? 0) || 0,
    syncCatalogEgp: values.syncCatalogEgp ?? true,
    notes: values.notes ?? "",
  });
}

function snapshot(rule: AutoRepriceRuleExt): string {
  return JSON.stringify({
    nameEn: rule.nameEn,
    nameAr: rule.nameAr,
    priceListId: rule.priceListId,
    ruleType: rule.ruleType,
    marginPct: rule.marginPct,
    marginSource: rule.marginSource,
    currency: rule.currency,
    rounding: rule.rounding,
    minChangePct: rule.minChangePct,
    syncCatalogEgp: rule.syncCatalogEgp,
    active: rule.active,
    notes: rule.notes,
  });
}

/* ───────────── Mutations (each stamps session actor + ISO datetime) ───────────── */

export function createAutoRepriceRule(
  values: AutoRepriceRuleFormValues,
): AutoRepriceRuleExt {
  ensureHydrated();
  if (!values.nameEn.trim() || !values.priceListId) throw new Error("invalid-form");
  if (!getPriceListById(values.priceListId)) throw new Error("list-not-found");
  const errors = validateAutoRepriceRuleForm(values);
  if (Object.keys(errors).length > 0) throw new Error("invalid-form");
  const ts = activityTimestampIso();
  const record = ruleFromForm(
    {
      id: generatePrefixedId(
        "ar",
        rules.map((r) => r.id),
      ),
      createdAt: ts,
      updatedAt: ts,
    },
    values,
  );
  rules = [record, ...rules.map(normalizeRule)];
  persist();
  emit();
  logClientActivity({
    entityType: "auto_reprice_rule",
    entityId: record.id,
    action: "create",
    summaryEn: `Auto reprice rule ${record.nameEn} created`,
    summaryAr: `تم إنشاء قاعدة إعادة التسعير ${record.nameAr}`,
    actor: currentActivityActor(),
    createdAt: ts,
    detailAfter: snapshot(record),
  });
  return record;
}

export function updateAutoRepriceRule(
  id: string,
  values: Partial<AutoRepriceRuleFormValues>,
): AutoRepriceRuleExt {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new Error("not-found");
  if (values.priceListId && !getPriceListById(values.priceListId)) throw new Error("list-not-found");
  const merged: AutoRepriceRuleFormValues = {
    ...autoRepriceRuleToForm(normalizeRule(existing)),
    ...Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)),
  };
  const errors = validateAutoRepriceRuleForm(merged);
  if (Object.keys(errors).length > 0) throw new Error("invalid-form");
  const ts = activityTimestampIso();
  const updated = ruleFromForm(
    { id: existing.id, createdAt: existing.createdAt, updatedAt: ts },
    merged,
  );
  rules = rules.map((r) => (r.id === id ? updated : normalizeRule(r)));
  persist();
  emit();
  const statusOnly =
    Object.keys(values).length === 1 && values.active !== undefined;
  logClientActivity({
    entityType: "auto_reprice_rule",
    entityId: updated.id,
    action: statusOnly ? (updated.active ? "activate" : "deactivate") : "update",
    summaryEn: statusOnly
      ? `Auto reprice rule ${updated.nameEn} ${updated.active ? "activated" : "deactivated"}`
      : `Auto reprice rule ${updated.nameEn} updated`,
    summaryAr: statusOnly
      ? `${updated.active ? "تفعيل" : "إيقاف"} قاعدة إعادة التسعير ${updated.nameAr}`
      : `تم تحديث قاعدة إعادة التسعير ${updated.nameAr}`,
    actor: currentActivityActor(),
    createdAt: ts,
    detailBefore: snapshot(normalizeRule(existing)),
    detailAfter: snapshot(updated),
  });
  return updated;
}

export function setAutoRepriceRuleActive(id: string, active: boolean): AutoRepriceRuleExt {
  return updateAutoRepriceRule(id, { active });
}

/* ───────────── Calculation engine (§27 / §29) ───────────── */

export class AutoRepriceError extends Error {
  constructor(readonly code: "missing-cost-fx") {
    super(code);
    this.name = "AutoRepriceError";
  }
}

export type AutoRepriceLineStatus = "change" | "unchanged" | "below_threshold";
export type AutoRepriceBasis = "fx" | "cost_margin" | "catalog_usd";

export interface AutoRepricePreviewLineExt extends AutoRepricePreviewLine {
  itemNameEn: string;
  itemNameAr: string;
  status: AutoRepriceLineStatus;
  basis: AutoRepriceBasis;
  /** Signed % vs the current list price (null when the current price is 0). */
  changePct: number | null;
  /** Margin actually used (margin_on_cost only). */
  marginPct: number | null;
  /** Approved FX used for this proposal (null when FX played no part). */
  fxEgpPerUsd: number | null;
  /** FX stamped on the list line at its last pricing, when known. */
  lineFxEgpPerUsd: number | null;
  /** Catalog sell USD at preview time — kept unchanged by every rule. */
  sellUsd: number;
}

export type AutoRepriceSkipReason =
  | "currency"
  | "excluded"
  | "missing_cost"
  | "no_fx"
  | "no_usd_sell"
  | "pending_approval"
  | "unknown_item";

export interface AutoRepriceSkippedLine {
  itemId: string;
  itemCode: string;
  reason: AutoRepriceSkipReason;
  price: number;
  currency: PricingCurrency;
}

export interface AutoRepricePreviewResult {
  ruleId: string;
  priceListId: string;
  fx: { egpPerUsd: number; effectiveDate: string } | null;
  lines: AutoRepricePreviewLineExt[];
  skipped: AutoRepriceSkippedLine[];
}

export function roundRepricedValue(value: number, rounding: AutoRepriceRounding): number {
  if (!Number.isFinite(value)) return value;
  if (rounding === "whole") return Math.round(value);
  if (rounding === "ten") return Math.round(value / 10) * 10;
  return Math.round(value * 100) / 100;
}

type Evaluation =
  | { kind: "line"; line: AutoRepricePreviewLineExt }
  | { kind: "skip"; reason: AutoRepriceSkipReason };

function evaluateLine(
  rule: AutoRepriceRuleExt,
  list: PriceList,
  row: PriceListItem,
): Evaluation {
  if (row.currency !== rule.currency) return { kind: "skip", reason: "currency" };
  const item = getItemById(row.itemId);
  if (!item) return { kind: "skip", reason: "unknown_item" };
  if (rule.ruleType === "fx_linked" && item.excludeFromFxReprice) {
    return { kind: "skip", reason: "excluded" };
  }
  if ((list.pending ?? []).some((p) => p.itemId === row.itemId)) {
    return { kind: "skip", reason: "pending_approval" };
  }

  let raw: number;
  let reasonEn: string;
  let reasonAr: string;
  let basis: AutoRepriceBasis;
  let marginPct: number | null = null;
  let fxUsed: number | null = null;

  if (rule.ruleType === "margin_on_cost") {
    const margin =
      rule.marginSource === "item" && item.targetMarginPct > 0
        ? item.targetMarginPct
        : rule.marginPct;
    const marginLabelEn = rule.marginSource === "item" && item.targetMarginPct > 0 ? "item margin" : "margin";
    const marginLabelAr = rule.marginSource === "item" && item.targetMarginPct > 0 ? "هامش الصنف" : "هامش";
    const fx =
      rule.currency === "EGP" && item.costEgp == null ? getLatestExchangeRate() : undefined;
    const convertedCost =
      rule.currency === "EGP" && item.costEgp == null && fx
        ? convertUsdToEgp(item.costUsd, fx.effectiveDate)
        : null;
    const cost = rule.currency === "USD" ? item.costUsd : item.costEgp ?? convertedCost;
    // A zero cost is "no cost" (catalog stores 0 when unset) — pricing from it
    // wrote 0 to the price list (BL-B NEW-01).
    if (cost == null || !(cost > 0)) return { kind: "skip", reason: "missing_cost" };
    raw = cost * (1 + margin / 100);
    basis = "cost_margin";
    marginPct = margin;
    if (rule.currency === "EGP" && item.costEgp == null && fx) {
      fxUsed = fx.egpPerUsd;
      reasonEn = `USD cost ${item.costUsd} converted at ${fx.egpPerUsd} EGP/USD on ${fx.effectiveDate} + ${margin}% ${marginLabelEn}`;
      reasonAr = `تكلفة ${item.costUsd} دولار محولة بسعر ${fx.egpPerUsd} جنيه/دولار بتاريخ ${fx.effectiveDate} + ${marginLabelAr} ${margin}%`;
    } else {
      reasonEn = `Cost ${cost} + ${margin}% ${marginLabelEn}`;
      reasonAr = `تكلفة ${cost} + ${marginLabelAr} ${margin}%`;
    }
  } else {
    // An item with no USD sell price (EGP-only) has nothing to convert — deriving
    // from 0 wrote a 0 price to the list (NEW-BLA-01). Keep its own price.
    if (!(item.sellUsd > 0)) return { kind: "skip", reason: "no_usd_sell" };
    const fx = getLatestExchangeRate();
    if (!fx) return { kind: "skip", reason: "no_fx" };
    if (rule.currency === "EGP") {
      const fromUsd = convertUsdToEgp(item.sellUsd, fx.effectiveDate);
      if (fromUsd == null) return { kind: "skip", reason: "no_fx" };
      raw = fromUsd;
      basis = "fx";
      fxUsed = fx.egpPerUsd;
      reasonEn = `FX ${fx.egpPerUsd} EGP/USD on sell USD ${item.sellUsd}`;
      reasonAr = `سعر صرف ${fx.egpPerUsd} جنيه/دولار على سعر البيع ${item.sellUsd}$`;
    } else {
      raw = item.sellUsd;
      basis = "catalog_usd";
      reasonEn = `Catalog sell USD ${item.sellUsd}`;
      reasonAr = `سعر البيع بالدولار ${item.sellUsd}`;
    }
  }

  const proposed = roundRepricedValue(raw, rule.rounding);
  const changePct =
    row.price > 0 ? Math.round(((proposed - row.price) / row.price) * 10000) / 100 : null;
  const status: AutoRepriceLineStatus =
    proposed === row.price
      ? "unchanged"
      : changePct != null && Math.abs(changePct) < rule.minChangePct
        ? "below_threshold"
        : "change";

  return {
    kind: "line",
    line: {
      itemId: row.itemId,
      itemCode: item.itemCode ?? row.itemId,
      itemNameEn: item.nameEn,
      itemNameAr: item.nameAr,
      previousPrice: row.price,
      proposedPrice: proposed,
      currency: row.currency,
      reasonEn,
      reasonAr,
      status,
      basis,
      changePct,
      marginPct,
      fxEgpPerUsd: fxUsed,
      lineFxEgpPerUsd: row.fxEgpPerUsd ?? null,
      sellUsd: item.sellUsd,
    },
  };
}

function previewForRule(
  rule: AutoRepriceRuleExt,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewResult {
  const list = getPriceListById(rule.priceListId);
  if (!list) throw new Error("list-not-found");
  const idFilter = opts?.itemIds?.length ? new Set(opts.itemIds) : null;
  const fx = getLatestExchangeRate();
  const lines: AutoRepricePreviewLineExt[] = [];
  const skipped: AutoRepriceSkippedLine[] = [];
  for (const row of list.items) {
    if (idFilter && !idFilter.has(row.itemId)) continue;
    const result = evaluateLine(rule, list, row);
    if (result.kind === "line") lines.push(result.line);
    else {
      skipped.push({
        itemId: row.itemId,
        itemCode: getItemById(row.itemId)?.itemCode ?? row.itemId,
        reason: result.reason,
        price: row.price,
        currency: row.currency,
      });
    }
  }
  return {
    ruleId: rule.id,
    priceListId: list.id,
    fx: fx ? { egpPerUsd: fx.egpPerUsd, effectiveDate: fx.effectiveDate } : null,
    lines,
    skipped,
  };
}

/**
 * Non-throwing preview with skipped lines and reasons — drives the record page
 * and hub drift/pending figures. Never mutates any store.
 */
export function previewAutoRepriceDetailed(
  ruleId: string,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewResult {
  ensureHydrated();
  const rule = getAutoRepriceRule(ruleId);
  if (!rule) throw new Error("rule-not-found");
  return previewForRule(rule, opts);
}

/** Preview an unsaved rule (rule dialog live calculation). Never mutates any store. */
export function previewDraftAutoReprice(
  values: AutoRepriceRuleFormValues,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewResult | null {
  if (!values.priceListId || !getPriceListById(values.priceListId)) return null;
  const draft = ruleFromForm(
    { id: "draft", createdAt: nowIso(), updatedAt: nowIso() },
    { ...values, nameEn: values.nameEn || "draft" },
  );
  return previewForRule(draft, opts);
}

/**
 * Strict dry run (legacy contract): proposals for every in-scope line; throws
 * `AutoRepriceError("missing-cost-fx")` when a margin line cannot be costed.
 */
export function dryRunAutoReprice(
  ruleId: string,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewLineExt[] {
  ensureHydrated();
  const rule = getAutoRepriceRule(ruleId);
  if (!rule) throw new Error("rule-not-found");
  const result = previewForRule(rule, opts);
  if (result.skipped.some((s) => s.reason === "missing_cost")) {
    throw new AutoRepriceError("missing-cost-fx");
  }
  return result.lines;
}

/**
 * Commit a reprice. With `itemIds`, exactly those lines are written (the
 * user's explicit preview selection). Without, only lines that actually change
 * and clear the rule's minimum change are written. Every write goes through
 * `setPriceListItemPrice` (history source `auto_reprice`, ref = rule id, FX
 * stamped by the price stores).
 */
export function applyAutoReprice(
  ruleId: string,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewLineExt[] {
  // AM-52: all stores written here commit together or roll back together.
  return runStorageTransaction(() => {
    ensureHydrated();
    const rule = getAutoRepriceRule(ruleId);
    if (!rule) throw new Error("rule-not-found");
    if (!rule.active) throw new Error("rule-inactive");
    const preview = dryRunAutoReprice(ruleId, opts);
    const toApply = opts?.itemIds?.length
      ? preview
      : preview.filter((l) => l.status === "change");
    const list = getPriceListById(rule.priceListId);
    if (!list) throw new Error("list-not-found");
    const fx = getLatestExchangeRate();
  
    for (const line of toApply) {
      const existing = list.items.find((i) => i.itemId === line.itemId);
      setPriceListItemPrice(
        rule.priceListId,
        line.itemId,
        line.proposedPrice,
        line.currency,
        existing?.effectiveFrom ?? todayIsoDate(),
        existing?.effectiveTo ?? null,
        {
          historySource: "auto_reprice",
          historySourceRef: rule.id,
          reason: line.reasonEn,
          summaryEn: `Auto reprice: ${line.itemCode} ${line.previousPrice} → ${line.proposedPrice} (${line.reasonEn})`,
          summaryAr: `إعادة تسعير تلقائي: ${line.itemCode} ${line.previousPrice} → ${line.proposedPrice}`,
        },
      );
    }
  
    if (
      rule.ruleType === "fx_linked" &&
      rule.currency === "EGP" &&
      rule.syncCatalogEgp &&
      fx &&
      toApply.length > 0
    ) {
      syncCatalogSellEgpFromApprovedFx({
        itemIds: toApply.map((l) => l.itemId),
        egpPerUsd: fx.egpPerUsd,
        reasonEn: `Catalog sell EGP synced after auto reprice ${rule.nameEn}`,
        reasonAr: `مزامنة سعر البيع بالجنيه بعد إعادة التسعير ${rule.nameAr}`,
      });
    }
  
    logClientActivity({
      entityType: "auto_reprice_rule",
      entityId: rule.id,
      action: "apply",
      summaryEn: `Auto reprice applied: ${rule.nameEn} (${toApply.length} lines)`,
      summaryAr: `تم تطبيق إعادة التسعير: ${rule.nameAr} (${toApply.length} سطر)`,
      actor: currentActivityActor(),
      createdAt: activityTimestampIso(),
      detailAfter: JSON.stringify({
        priceListId: rule.priceListId,
        fxEgpPerUsd: fx?.egpPerUsd ?? null,
        fxEffectiveDate: fx?.effectiveDate ?? null,
        lines: toApply.map((l) => ({
          itemId: l.itemId,
          from: l.previousPrice,
          to: l.proposedPrice,
          currency: l.currency,
        })),
      }),
    });
  
    return toApply;
  });
}

/** Active fx_linked rules — used after FX update confirmation (never silent). */
export function listActiveFxLinkedRules(): readonly AutoRepriceRuleExt[] {
  ensureHydrated();
  return rules.filter((r) => r.active && r.ruleType === "fx_linked").map(normalizeRule);
}

export function __resetAutomaticRepricingStoreForTests(
  seed: readonly (AutoRepriceRule | AutoRepriceRuleExt)[] = SEED_RULES,
): void {
  rules = seed.map(normalizeRule);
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
