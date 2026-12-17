/**
 * TA2-CVP-* Cost visibility — frontend presentation masking only.
 * UI hiding ≠ server authorization (TA2-CVP-02-05, CR-AUTH-01).
 */

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  getDemoPersona,
  type DemoPersonaId,
} from "@/lib/settings/demo-persona-store";
import type { AnnexUserRole } from "@/types/settings";

const STORAGE_KEY = "azzam-marine:cost-visibility-prefs:v1";

export type CostVisibilityClass =
  | "item_cost"
  | "profitability"
  | "supplier_commercial"
  | "partner_capital"
  | "cash_detail";

export const COST_VISIBILITY_CLASSES: readonly CostVisibilityClass[] = [
  "item_cost",
  "profitability",
  "supplier_commercial",
  "partner_capital",
  "cash_detail",
] as const;

export const COST_VISIBILITY_HONESTY_EN =
  "These controls only hide or mask fields in the browser UI for demo personas. They are not tamper-proof security until server authorization (CR-AUTH-01) is implemented.";

export const COST_VISIBILITY_HONESTY_AR =
  "هذه الإعدادات تخفي أو تموّه الحقول في واجهة المتصفح فقط لأدوار العرض التجريبي. ليست أمانًا محميًا على الخادم حتى تنفيذ التفويض (CR-AUTH-01).";

const ALL_TRUE: Record<CostVisibilityClass, boolean> = {
  item_cost: true,
  profitability: true,
  supplier_commercial: true,
  partner_capital: true,
  cash_detail: true,
};

/** Default visibility matrix per annex role (interim until DEC-TA2-CVP-AUTH). */
export const DEFAULT_COST_VISIBILITY_BY_ROLE: Record<
  AnnexUserRole,
  Record<CostVisibilityClass, boolean>
> = {
  admin: { ...ALL_TRUE },
  accounts: { ...ALL_TRUE },
  purchasing: {
    item_cost: true,
    profitability: false,
    supplier_commercial: true,
    partner_capital: false,
    cash_detail: true,
  },
  sales: {
    item_cost: false,
    profitability: false,
    supplier_commercial: false,
    partner_capital: false,
    cash_detail: false,
  },
  warehouse_manager: {
    item_cost: false,
    profitability: false,
    supplier_commercial: false,
    partner_capital: false,
    cash_detail: false,
  },
  warehouse_employee: {
    item_cost: false,
    profitability: false,
    supplier_commercial: false,
    partner_capital: false,
    cash_detail: false,
  },
  readonly: {
    item_cost: false,
    profitability: false,
    supplier_commercial: false,
    partner_capital: false,
    cash_detail: false,
  },
};

export interface CostVisibilityPrefs {
  /** Per-role overrides; unset fields fall back to DEFAULT_COST_VISIBILITY_BY_ROLE */
  byRole: Partial<
    Record<AnnexUserRole, Partial<Record<CostVisibilityClass, boolean>>>
  >;
}

function isPrefs(v: unknown): v is CostVisibilityPrefs {
  return Boolean(v && typeof v === "object" && "byRole" in (v as object));
}

function normalizePrefs(raw: CostVisibilityPrefs): CostVisibilityPrefs {
  return { byRole: raw.byRole ?? {} };
}

let prefs: CostVisibilityPrefs = { byRole: {} };
let prefsHydrated = false;
const prefsListeners = new Set<() => void>();
const EMPTY_PREFS: CostVisibilityPrefs = { byRole: {} };

function emitPrefs() {
  for (const l of prefsListeners) l();
}

function subscribePrefs(cb: () => void) {
  prefsListeners.add(cb);
  return () => {
    prefsListeners.delete(cb);
  };
}

/** Reactive per-role overrides (settings screens). */
export function useCostVisibilityPrefs(): CostVisibilityPrefs {
  return useSyncExternalStore(
    subscribePrefs,
    () => {
      hydratePrefs();
      return prefs;
    },
    () => EMPTY_PREFS,
  );
}

function hydratePrefs() {
  if (prefsHydrated) return;
  prefsHydrated = true;
  const stored = loadJsonRecords(STORAGE_KEY, isPrefs, normalizePrefs);
  if (stored?.[0]) prefs = stored[0];
}

function persistPrefs(): void {
  saveJsonRecords(STORAGE_KEY, [prefs], normalizePrefs);
}

export function getCostVisibilityPrefs(): CostVisibilityPrefs {
  hydratePrefs();
  return {
    byRole: { ...prefs.byRole },
  };
}

export function setCostVisibilityPrefs(next: CostVisibilityPrefs): void {
  hydratePrefs();
  prefs = { byRole: { ...next.byRole } };
  persistPrefs();
  emitPrefs();
}

/**
 * Save a reviewed matrix change and log it (Annex 01 §34 "تعديل الصلاحيات").
 * `changes` lists the cells that flipped, for the activity before/after.
 */
export function saveCostVisibilityPrefs(
  next: CostVisibilityPrefs,
  changes: readonly { role: AnnexUserRole; costClass: CostVisibilityClass; from: boolean; to: boolean }[],
): void {
  setCostVisibilityPrefs(next);
  if (changes.length === 0) return;
  logClientActivity({
      entityType: "cost_visibility",
      entityId: "matrix",
      action: "update",
      summaryEn: `Changed cost visibility: ${changes.length} permission${changes.length === 1 ? "" : "s"} (${[...new Set(changes.map((c) => c.role))].join(", ")})`,
      summaryAr: `تعديل صلاحيات رؤية التكلفة: ${changes.length} صلاحية (${[...new Set(changes.map((c) => c.role))].join("، ")})`,
      detailBefore: JSON.stringify(Object.fromEntries(changes.map((c) => [`${c.role}.${c.costClass}`, c.from]))),
      detailAfter: JSON.stringify(Object.fromEntries(changes.map((c) => [`${c.role}.${c.costClass}`, c.to]))),
  });
}

export function setRoleCostVisibility(
  role: AnnexUserRole,
  matrix: Partial<Record<CostVisibilityClass, boolean>>,
): void {
  hydratePrefs();
  prefs = {
    byRole: {
      ...prefs.byRole,
      [role]: { ...(prefs.byRole[role] ?? {}), ...matrix },
    },
  };
  persistPrefs();
  emitPrefs();
}

function resolveRoleForPersona(persona: DemoPersonaId): AnnexUserRole | null {
  if (persona === "all" || persona === "admin") return "admin";
  return persona;
}

export function resolveCostVisibilityMatrix(
  persona: DemoPersonaId = getDemoPersona(),
): Record<CostVisibilityClass, boolean> {
  hydratePrefs();
  const role = resolveRoleForPersona(persona);
  if (!role) return { ...ALL_TRUE };
  const base = { ...DEFAULT_COST_VISIBILITY_BY_ROLE[role] };
  const overrides = prefs.byRole[role] ?? {};
  for (const key of COST_VISIBILITY_CLASSES) {
    if (overrides[key] !== undefined) {
      base[key] = overrides[key]!;
    }
  }
  if (persona === "all") {
    return { ...ALL_TRUE };
  }
  return base;
}

export function canViewCostClass(
  costClass: CostVisibilityClass,
  persona: DemoPersonaId = getDemoPersona(),
): boolean {
  return resolveCostVisibilityMatrix(persona)[costClass];
}

export function maskCostValue(
  value: string,
  costClass: CostVisibilityClass,
  persona?: DemoPersonaId,
): string {
  if (canViewCostClass(costClass, persona)) return value;
  return "—";
}

export function omitCostColumnsForExport<T extends string>(
  headers: readonly T[],
  costClass: CostVisibilityClass,
  persona?: DemoPersonaId,
): T[] {
  if (canViewCostClass(costClass, persona)) return [...headers];
  const blocked = new Set([
    "costUsd",
    "costEgp",
    "cost_usd",
    "cost_egp",
    "unitCost",
    "landedCost",
    "margin",
    "markup",
    "profit",
    "purchasePrice",
    "supplierPrice",
  ]);
  return headers.filter((h) => !blocked.has(h));
}

export function __resetCostVisibilityPrefsForTests(): void {
  prefs = { byRole: {} };
  prefsHydrated = true;
  try {
    getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}