"use client";

import { useSyncExternalStore } from "react";

import {
  getQuarantineVersion,
  listQuarantinedPayloads,
  listWriteBlockedKeys,
  subscribeQuarantine,
} from "@/lib/browser-entity-store";

/**
 * FE-10: which pages read which stored list, so an unreadable list is
 * reported on the page that shows it. A key's own route is implied
 * (`azzam-marine:sales-invoices:v1` → `/sales-invoices`); extra readers are
 * listed here. The dashboard reports any unreadable list.
 */
const EXTRA_READERS: Record<string, readonly string[]> = {
  items: ["/spare-parts", "/low-stock", "/price-lists", "/cross-reference"],
  "spare-parts": ["/items", "/cross-reference"],
  "engine-compatibility": ["/marine-engines", "/cross-reference"],
  "warehouse-stock": [
    "/warehouses", "/stock-movements", "/stock-transfers", "/stock-adjustments",
    "/stocktaking", "/low-stock", "/items", "/spare-parts", "/reports/inventory",
  ],
  "item-suppliers": ["/items", "/suppliers", "/supplier-purchase-prices"],
  "sales-invoices": ["/customers", "/customer-balances", "/sales-returns", "/receipts-payments", "/reports/sales", "/reports/profit"],
  "sales-returns": ["/customers", "/reports/sales", "/reports/profit"],
  "purchase-invoices": ["/suppliers", "/supplier-balances", "/goods-receipts", "/purchase-returns", "/receipts-payments", "/reports/purchasing-import"],
  "goods-receipts": ["/purchase-invoices", "/stock-movements"],
  "import-shipments": ["/containers", "/import-costs", "/goods-receipts", "/reports/purchasing-import"],
  "import-costs": ["/import-shipments"],
  "receipts-payments": ["/cashboxes", "/bank-accounts", "/finance", "/customer-balances", "/supplier-balances", "/reports/financial"],
  cashboxes: ["/receipts-payments", "/finance", "/expenses", "/partners", "/reports/financial"],
  "bank-accounts": ["/receipts-payments", "/finance", "/expenses", "/partners", "/reports/financial"],
  "exchange-rates": ["/price-lists", "/bulk-price-updates", "/automatic-repricing", "/reports/financial"],
  "auto-reprice-rules": ["/automatic-repricing"],
  "smart-alert-rules": ["/alerts"],
  "smart-alerts-state": ["/alerts"],
  "approval-requests": ["/approvals"],
  "approval-rules": ["/approvals", "/settings/approvals"],
  "client-activity": ["/audit-log"],
  "supplier-audit": ["/audit-log", "/suppliers"],
  "partner-contributions": ["/partners"],
  "partner-distributions": ["/partners"],
  "partner-ownership": ["/partners"],
  "partner-withdrawals": ["/partners"],
  "partners-meta": ["/partners"],
  "fiscal-closes": ["/fiscal-years"],
  "fiscal-openings": ["/fiscal-years"],
  "expense-types": ["/expenses"],
  "item-docs-meta": ["/items", "/spare-parts"],
  "supplier-docs-meta": ["/suppliers"],
  "settings:company": ["/settings/company"],
  "settings:users": ["/settings/users"],
  "settings:hardware": ["/settings/hardware"],
  "settings:document-numbering": ["/settings/numbering"],
};

/** `azzam-marine:sales-invoices:v1` → `sales-invoices`. */
export function storedListSlug(storageKey: string): string {
  return storageKey.replace(/^azzam-marine:/, "").replace(/:v\d+$/, "");
}

function underRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

/** Unreadable keys that the page at `pathname` reads (none on Backup, which lists them all). */
export function unreadableKeysForPath(pathname: string, keys: readonly string[]): string[] {
  if (underRoute(pathname, "/settings/backup")) return [];
  const all = pathname === "/dashboard" || pathname === "/";
  return [...new Set(keys)].filter((key) => {
    if (all) return true;
    const slug = storedListSlug(key);
    return [`/${slug}`, ...(EXTRA_READERS[slug] ?? [])].some((r) => underRoute(pathname, r));
  });
}

export type StoredDataHealth = { kept: string[]; blocked: string[] };

let cacheVersion = -1;
let cache = "";

function snapshot(): string {
  const v = getQuarantineVersion();
  if (v !== cacheVersion) {
    cacheVersion = v;
    const kept = [...new Set(listQuarantinedPayloads().map((q) => q.key))].sort();
    cache = JSON.stringify({ kept, blocked: listWriteBlockedKeys().sort() });
  }
  return cache;
}

function subscribe(listener: () => void): () => void {
  const off = subscribeQuarantine(listener);
  // Another tab may keep a payload aside in this workspace.
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.includes("quarantine:")) {
      cacheVersion = -1;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    off();
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY = JSON.stringify({ kept: [], blocked: [] });

/** Unreadable stored lists in the active workspace (kept aside / save-blocked). */
export function useStoredDataHealth(): StoredDataHealth {
  return JSON.parse(useSyncExternalStore(subscribe, snapshot, () => EMPTY)) as StoredDataHealth;
}
