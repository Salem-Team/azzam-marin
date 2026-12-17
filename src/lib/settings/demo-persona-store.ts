/**
 * Frontend-only demo persona for nav visibility preview.
 * NOT server authorization — disclosed in settings UI.
 */

"use client";

import { useSyncExternalStore } from "react";

import {
  getBrowserLocalStorage,
  loadJsonRecords,
  saveJsonRecords,
} from "@/lib/browser-entity-store";
import type { AnnexUserRole } from "@/types/settings";

const STORAGE_KEY = "azzam-marine:settings:demo-persona:v1";

export type DemoPersonaId = "all" | AnnexUserRole;

const ROLE_PERMISSIONS: Record<Exclude<DemoPersonaId, "all">, readonly string[]> =
  {
    admin: [], // empty + null semantics = show all via special case
    warehouse_manager: [
      "dashboard.view",
      "alerts.view",
      "products.view",
      "spare_parts.view",
      "engines.view",
      "cross_reference.view",
      "warehouses.view",
      "stock.movements.view",
      "stock.transfers.view",
      "stock.adjustments.view",
      "stock.permits.view",
      "stock.search.view",
      "stock.stocktaking.view",
      "stock.low.view",
      "purchasing.receipts.view",
      "reports.inventory.view",
    ],
    warehouse_employee: [
      "dashboard.view",
      "warehouses.view",
      "stock.movements.view",
      "stock.transfers.view",
      "stock.adjustments.view",
      "stock.permits.view",
      "stock.search.view",
      "stock.stocktaking.view",
      "stock.low.view",
      "products.view",
    ],
    sales: [
      "dashboard.view",
      "alerts.view",
      "products.view",
      "spare_parts.view",
      "engines.view",
      "cross_reference.view",
      "customers.view",
      "sales.quotations.view",
      "sales.invoices.view",
      "sales.returns.view",
      "finance.customer_balances.view",
      "reports.sales.view",
      "pricing.lists.view",
    ],
    accounts: [
      "dashboard.view",
      "alerts.view",
      "purchasing.prices.view",
      "settings.cost_visibility.view",
      "finance.overview.view",
      "finance.cashboxes.view",
      "finance.banks.view",
      "finance.payments.view",
      "finance.expenses.view",
      "finance.discounts.view",
      "finance.treasury_vouchers.view",
      "finance.cheques.view",
      "finance.treasury_transfers.view",
      "sales.salespeople.view",
      "finance.net_worth.view",
      "finance.daily_journal.view",
      "finance.customer_balances.view",
      "finance.supplier_balances.view",
      "reports.financial.view",
      "reports.profit.view",
      "customers.view",
      "suppliers.view",
    ],
    purchasing: [
      "dashboard.view",
      "alerts.view",
      "products.view",
      "suppliers.view",
      "purchasing.prices.view",
      "purchasing.invoices.view",
      "purchasing.returns.view",
      "purchasing.orders.view",
      "purchasing.receipts.view",
      "import.shipments.view",
      "import.costs.view",
      "finance.supplier_balances.view",
      "reports.purchasing.view",
      "warehouses.view",
    ],
    readonly: ["dashboard.view", "reports.sales.view", "reports.inventory.view"],
  };

interface PersonaState {
  persona: DemoPersonaId;
}

const DEFAULT: PersonaState = { persona: "all" };

let state: PersonaState = DEFAULT;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function isState(v: unknown): v is PersonaState {
  return Boolean(v && typeof v === "object" && "persona" in (v as object));
}

function normalize(raw: PersonaState): PersonaState {
  const p = raw.persona;
  if (
    p === "all" ||
    p === "admin" ||
    p === "warehouse_manager" ||
    p === "warehouse_employee" ||
    p === "sales" ||
    p === "accounts" ||
    p === "purchasing" ||
    p === "readonly"
  ) {
    return { persona: p };
  }
  return DEFAULT;
}

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  if (!getBrowserLocalStorage()) return;
  const stored = loadJsonRecords(STORAGE_KEY, isState, normalize);
  if (stored?.[0]) state = stored[0];
}

function persist() {
  saveJsonRecords(STORAGE_KEY, [state], normalize);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  hydrate();
  return () => listeners.delete(cb);
}

export function useDemoPersona(): DemoPersonaId {
  return useSyncExternalStore(
    subscribe,
    () => {
      hydrate();
      return state.persona;
    },
    () => DEFAULT.persona,
  );
}

export function getDemoPersona(): DemoPersonaId {
  hydrate();
  return state.persona;
}

export function setDemoPersona(persona: DemoPersonaId): void {
  hydrate();
  state = { persona };
  persist();
  emit();
}

/** Permission keys a role grants in the frontend preview; `null` = everything (admin). */
export function rolePermissionKeys(role: AnnexUserRole): readonly string[] | null {
  if (role === "admin") return null;
  return ROLE_PERMISSIONS[role] ?? [];
}

/** null = show all (admin / all). Otherwise a Set of permission keys. */
export function permissionsForDemoPersona(
  persona: DemoPersonaId = getDemoPersona(),
): ReadonlySet<string> | null {
  if (persona === "all" || persona === "admin") return null;
  const keys = ROLE_PERMISSIONS[persona] ?? [];
  return new Set(keys);
}

export function __resetDemoPersonaForTests(): void {
  state = DEFAULT;
  hydrated = true;
  try {
    getBrowserLocalStorage()?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  emit();
}
