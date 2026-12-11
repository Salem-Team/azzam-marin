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

const FLAG_PREFIX = "azzam-marine:dashboard-reference-seed:v";
const SEED_VERSION = 7;
const FLAG_KEY = `${FLAG_PREFIX}${SEED_VERSION}`;

/**
 * Installs the dashboard demo pack next to whatever the browser already holds.
 *
 * User-created sales invoices and shipments are always kept; only records
 * with demo ids (`si-ref-*`, `ish-ref-*`) are replaced by the current pack,
 * so a browser with earlier test data still shows a populated dashboard.
 * Runs once per seed version (FLAG_KEY); removing demo records afterwards
 * sticks until the next version bump. Stock is seeded only when empty.
 */
export function ensureDashboardReferenceSeed(): boolean {
  if (typeof window === "undefined") return false;
  const storage = getBrowserLocalStorage();
  if (!storage) return false;
  if (storage.getItem(FLAG_KEY) === "1") return false;

  try {
    const userSales = listSalesInvoices().filter(
      (inv) => !isDashboardSalesSeedId(inv.id),
    );
    __resetSalesInvoicesStoreForTests([
      ...userSales,
      ...buildDashboardSalesSeed(),
    ]);

    const userShipments = listImportShipments().filter(
      (s) => !isDashboardShipmentSeedId(s.id),
    );
    __resetImportShipmentsStoreForTests([
      ...userShipments,
      ...buildDashboardShipmentSeed(),
    ]);

    if (listStockBalances().length === 0) {
      __resetInventoryStockStoreForTests({
        balances: buildDashboardStockSeed(),
        movements: [],
      });
    }

    storage.setItem(FLAG_KEY, "1");
    // Clear flags from prior seed versions.
    for (let v = 1; v < SEED_VERSION; v += 1) {
      storage.removeItem(`${FLAG_PREFIX}${v}`);
    }
    return true;
  } catch {
    return false;
  }
}
