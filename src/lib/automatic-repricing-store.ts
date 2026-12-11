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
  PricingCurrency,
} from "@/types/pricing";

const STORAGE_KEY = "azzam-marine:auto-reprice-rules:v1";

const SEED_RULES: readonly AutoRepriceRule[] = [
  {
    id: "ar-001",
    nameEn: "Retail margin on cost",
    nameAr: "هامش التجزئة على التكلفة",
    priceListId: "pl-001",
    ruleType: "margin_on_cost",
    marginPct: 45,
    currency: "USD",
    active: true,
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
    createdAt: "2026-01-01T08:00:00.000Z",
    updatedAt: "2026-01-01T08:00:00.000Z",
  },
];

type Listener = () => void;
const listeners = new Set<Listener>();

let rules: readonly AutoRepriceRule[] = SEED_RULES.map(normalizeRule);
let hydrated = false;
let hydrateScheduled = false;

function emit() {
  for (const l of listeners) l();
}

function canUseBrowserStorage() {
  return Boolean(getBrowserLocalStorage());
}

function isRule(value: unknown): value is AutoRepriceRule {
  if (!value || typeof value !== "object") return false;
  const r = value as Partial<AutoRepriceRule>;
  return typeof r.id === "string" && typeof r.priceListId === "string";
}

function normalizeRule(raw: AutoRepriceRule): AutoRepriceRule {
  return {
    ...raw,
    nameEn: raw.nameEn.trim(),
    nameAr: raw.nameAr.trim() || raw.nameEn.trim(),
    marginPct: Number(raw.marginPct) || 0,
    currency: raw.currency === "EGP" ? "EGP" : "USD",
    ruleType:
      raw.ruleType === "fx_linked" ? "fx_linked" : ("margin_on_cost" as AutoRepriceRuleType),
    active: Boolean(raw.active),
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

export function useAutoRepriceRules(): readonly AutoRepriceRule[] {
  return useSyncExternalStore(subscribe, () => rules, () => SEED_RULES);
}

export function listAutoRepriceRules(): readonly AutoRepriceRule[] {
  ensureHydrated();
  return rules.map(normalizeRule);
}

export function getAutoRepriceRule(id: string): AutoRepriceRule | undefined {
  ensureHydrated();
  const r = rules.find((x) => x.id === id);
  return r ? normalizeRule(r) : undefined;
}

export interface AutoRepriceRuleFormValues {
  nameEn: string;
  nameAr: string;
  priceListId: string;
  ruleType: AutoRepriceRuleType;
  marginPct: string;
  currency: PricingCurrency;
  active: boolean;
}

export function createAutoRepriceRule(
  values: AutoRepriceRuleFormValues,
): AutoRepriceRule {
  ensureHydrated();
  if (!values.nameEn.trim() || !values.priceListId) throw new Error("invalid-form");
  if (!getPriceListById(values.priceListId)) throw new Error("list-not-found");
  const ts = activityTimestampIso();
  const record = normalizeRule({
    id: generatePrefixedId(
      "ar",
      rules.map((r) => r.id),
    ),
    nameEn: values.nameEn.trim(),
    nameAr: values.nameAr.trim() || values.nameEn.trim(),
    priceListId: values.priceListId,
    ruleType: values.ruleType,
    marginPct: Number(values.marginPct) || 0,
    currency: values.currency,
    active: values.active,
    createdAt: ts,
    updatedAt: ts,
  });
  rules = [record, ...rules.map(normalizeRule)];
  persist();
  emit();
  logClientActivity({
    entityType: "auto_reprice_rule",
    entityId: record.id,
    action: "create",
    summaryEn: `Auto reprice rule ${record.nameEn} created`,
    summaryAr: `تم إنشاء قاعدة إعادة التسعير ${record.nameAr}`,
    createdAt: ts,
  });
  return record;
}

export function updateAutoRepriceRule(
  id: string,
  values: Partial<AutoRepriceRuleFormValues>,
): AutoRepriceRule {
  ensureHydrated();
  const existing = rules.find((r) => r.id === id);
  if (!existing) throw new Error("not-found");
  const updated = normalizeRule({
    ...existing,
    nameEn: values.nameEn?.trim() ?? existing.nameEn,
    nameAr: values.nameAr?.trim() ?? existing.nameAr,
    priceListId: values.priceListId ?? existing.priceListId,
    ruleType: values.ruleType ?? existing.ruleType,
    marginPct:
      values.marginPct != null
        ? Number(values.marginPct) || 0
        : existing.marginPct,
    currency: values.currency ?? existing.currency,
    active: values.active ?? existing.active,
    updatedAt: activityTimestampIso(),
  });
  rules = rules.map((r) => (r.id === id ? updated : normalizeRule(r)));
  persist();
  emit();
  return updated;
}

export class AutoRepriceError extends Error {
  constructor(readonly code: "missing-cost-fx") {
    super(code);
    this.name = "AutoRepriceError";
  }
}

function proposedPriceForLine(
  rule: AutoRepriceRule,
  itemId: string,
): { price: number; reasonEn: string; reasonAr: string } | null {
  const item = getItemById(itemId);
  if (!item) return null;

  if (rule.ruleType === "margin_on_cost") {
    const fx = rule.currency === "EGP" && item.costEgp == null
      ? getLatestExchangeRate()
      : undefined;
    const convertedCost =
      rule.currency === "EGP" && item.costEgp == null && fx
        ? convertUsdToEgp(item.costUsd, fx.effectiveDate)
        : null;
    const cost =
      rule.currency === "USD"
        ? item.costUsd
        : item.costEgp ?? convertedCost;
    if (cost == null) throw new AutoRepriceError("missing-cost-fx");

    const price = Math.round(cost * (1 + rule.marginPct / 100) * 100) / 100;
    const reasonEn =
      rule.currency === "EGP" && item.costEgp == null && fx
        ? `USD cost ${item.costUsd} converted at ${fx.egpPerUsd} EGP/USD on ${fx.effectiveDate} + ${rule.marginPct}% margin`
        : `Cost ${cost} + ${rule.marginPct}% margin`;
    const reasonAr =
      rule.currency === "EGP" && item.costEgp == null && fx
        ? `تكلفة ${item.costUsd} دولار محولة بسعر ${fx.egpPerUsd} جنيه/دولار بتاريخ ${fx.effectiveDate} + هامش ${rule.marginPct}%`
        : `تكلفة ${cost} + هامش ${rule.marginPct}%`;
    return { price, reasonEn, reasonAr };
  }

  const fx = getLatestExchangeRate();
  if (!fx) return null;
  if (rule.currency === "EGP") {
    const fromUsd = convertUsdToEgp(item.sellUsd, fx.effectiveDate);
    if (fromUsd == null) return null;
    return {
      price: fromUsd,
      reasonEn: `FX ${fx.egpPerUsd} EGP/USD on sell USD ${item.sellUsd}`,
      reasonAr: `سعر صرف ${fx.egpPerUsd} جنيه/دولار على سعر البيع ${item.sellUsd}$`,
    };
  }
  return {
    price: item.sellUsd,
    reasonEn: `Catalog sell USD ${item.sellUsd}`,
    reasonAr: `سعر البيع بالدولار ${item.sellUsd}`,
  };
}

export function dryRunAutoReprice(
  ruleId: string,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewLine[] {
  ensureHydrated();
  const rule = getAutoRepriceRule(ruleId);
  if (!rule) throw new Error("rule-not-found");
  const list = getPriceListById(rule.priceListId);
  if (!list) throw new Error("list-not-found");
  const idFilter = opts?.itemIds?.length ? new Set(opts.itemIds) : null;

  const lines: AutoRepricePreviewLine[] = [];
  for (const row of list.items) {
    if (row.currency !== rule.currency) continue;
    if (idFilter && !idFilter.has(row.itemId)) continue;
    const item = getItemById(row.itemId);
    if (rule.ruleType === "fx_linked" && item?.excludeFromFxReprice) {
      continue;
    }
    const proposal = proposedPriceForLine(rule, row.itemId);
    if (!proposal) continue;
    lines.push({
      itemId: row.itemId,
      itemCode: item?.itemCode ?? row.itemId,
      previousPrice: row.price,
      proposedPrice: proposal.price,
      currency: row.currency,
      reasonEn: proposal.reasonEn,
      reasonAr: proposal.reasonAr,
    });
  }
  return lines;
}

export function applyAutoReprice(
  ruleId: string,
  opts?: { itemIds?: readonly string[] },
): AutoRepricePreviewLine[] {
  ensureHydrated();
  const rule = getAutoRepriceRule(ruleId);
  if (!rule) throw new Error("rule-not-found");
  if (!rule.active) throw new Error("rule-inactive");
  const preview = dryRunAutoReprice(ruleId, opts);
  const list = getPriceListById(rule.priceListId);
  if (!list) throw new Error("list-not-found");
  const fx = getLatestExchangeRate();

  for (const line of preview) {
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
        summaryEn: `Auto reprice: ${line.itemCode} ${line.previousPrice} → ${line.proposedPrice} (${line.reasonEn})`,
        summaryAr: `إعادة تسعير تلقائي: ${line.itemCode} ${line.previousPrice} → ${line.proposedPrice}`,
      },
    );
  }

  if (rule.ruleType === "fx_linked" && fx && rule.currency === "EGP") {
    syncCatalogSellEgpFromApprovedFx({
      itemIds: preview.map((l) => l.itemId),
      egpPerUsd: fx.egpPerUsd,
      reasonEn: `Catalog sell EGP synced after auto reprice ${rule.nameEn}`,
      reasonAr: `مزامنة سعر البيع بالجنيه بعد إعادة التسعير ${rule.nameAr}`,
    });
  }

  const actor = currentActivityActor();
  logClientActivity({
    entityType: "auto_reprice_rule",
    entityId: rule.id,
    action: "apply",
    summaryEn: `Auto reprice applied: ${rule.nameEn} (${preview.length} lines)`,
    summaryAr: `تم تطبيق إعادة التسعير: ${rule.nameAr} (${preview.length} سطر)`,
    actor,
    createdAt: activityTimestampIso(),
  });

  return preview;
}

/** Active fx_linked rules — used after FX update confirmation (never silent). */
export function listActiveFxLinkedRules(): readonly AutoRepriceRule[] {
  ensureHydrated();
  return rules.filter((r) => r.active && r.ruleType === "fx_linked");
}

export function __resetAutomaticRepricingStoreForTests(
  seed: readonly AutoRepriceRule[] = SEED_RULES,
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