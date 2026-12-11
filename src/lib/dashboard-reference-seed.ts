/**
 * Ensures dashboard demo ops exist for empty browser sessions.
 * Primary install path is now store hydrate (sales / shipments / stock).
 * This helper remains for remounts and older empty localStorage payloads.
 */

import {
  buildDashboardSalesSeed,
  buildDashboardShipmentSeed,
  buildDashboardStockSeed,
  isDashboardSalesSeedId,
  isDashboardShipmentSeedId,
} from "@/config/mock-dashboard-ops";
import { getBrowserLocalStorage } from "@/lib/browser-entity-store";
import { __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import {
  listStockBalances,
  __resetInventoryStockStoreForTests,
} from "@/lib/inventory-stock-store";
import {
  listSalesInvoices,
  __resetSalesInvoicesStoreForTests,
} from "@/lib/sales-invoices-store";
import { listImportShipments } from "@/lib/import-shipments-store";

const FLAG_KEY = "azzam-marine:dashboard-reference-seed:v6";

/**
 * Seeds stock / sales / shipments when the session has no real user docs.
 * Safe to call from the dashboard client mount.
 */
export function ensureDashboardReferenceSeed(): boolean {
  if (typeof window === "undefined") return false;
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  if (storage.getItem(FLAG_KEY) === "1") return false;

  try {
    const existingSales = listSalesInvoices();
    const hasUserPosted = existingSales.some(
      (inv) => inv.status === "posted" && !isDashboardSalesSeedId(inv.id),
    );
    if (hasUserPosted) {
      storage.setItem(FLAG_KEY, "1");
      return false;
    }

    const needsSales =
      existingSales.length === 0 ||
      existingSales.every((inv) => isDashboardSalesSeedId(inv.id));
    // Refresh older demo packs (seed ids only) — never touch user shipments.
    const existingShipments = listImportShipments();
    const needsShipments =
      existingShipments.length === 0 ||
      existingShipments.every((s) => isDashboardShipmentSeedId(s.id));
    const needsStock = listStockBalances().length === 0;

    if (!needsSales && !needsShipments && !needsStock) {
      storage.setItem(FLAG_KEY, "1");
      return false;
    }

    if (needsStock) {
      __resetInventoryStockStoreForTests({
        balances: buildDashboardStockSeed(),
        movements: [],
      });
    }
    if (needsSales) {
      __resetSalesInvoicesStoreForTests(buildDashboardSalesSeed());
    }
    if (needsShipments) {
      __resetImportShipmentsStoreForTests(buildDashboardShipmentSeed());
    }

    storage.setItem(FLAG_KEY, "1");
    // Clear older flags from prior seed versions.
    storage.removeItem("azzam-marine:dashboard-reference-seed:v1");
    storage.removeItem("azzam-marine:dashboard-reference-seed:v2");
    storage.removeItem("azzam-marine:dashboard-reference-seed:v3");
    storage.removeItem("azzam-marine:dashboard-reference-seed:v4");
    storage.removeItem("azzam-marine:dashboard-reference-seed:v5");
    return true;
  } catch {
    return false;
  }
}
