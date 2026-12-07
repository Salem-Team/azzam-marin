/**
 * Shared item on-hand quantity rule (frontend inventory ledger).
 *
 * Operational quantity (qty / availableQty) is the warehouse ledger only:
 * - Balance rows exist → sum of those rows, including a real zero.
 * - No balance rows → operational qty is 0. Source stays `catalog-demo`
 *   so the UI can disclose CatalogItem.qtyOnHand as catalogSeedQty.
 *   That seed is not stock in any warehouse and must never be treated as
 *   transferable, sellable, or on-hand.
 * - Viewing / rendering never mutates inventory and never invents warehouse rows.
 */

import {
  getStockQty,
  sumStockQtyForItem,
} from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";

export type ItemOnHandSource = "ledger" | "catalog-demo";

export interface ItemOnHandResolution {
  /** Operational on-hand: ledger sum, or 0 when the item has no ledger rows. */
  qty: number;
  source: ItemOnHandSource;
  /**
   * Reserved quantity is not tracked in the FE ledger.
   * Always 0 with an honest disclosure — never invent reservations.
   */
  reservedQty: number;
  /** Same as qty. Reserved is not subtracted because it is not tracked. */
  availableQty: number;
  /** Ledger sum, or 0 when no rows exist. */
  ledgerQty: number;
  /** Catalog master qtyOnHand. Informational only — not warehouse stock. */
  catalogSeedQty: number;
}

function emptyResolution(): ItemOnHandResolution {
  return {
    qty: 0,
    source: "catalog-demo",
    reservedQty: 0,
    availableQty: 0,
    ledgerQty: 0,
    catalogSeedQty: 0,
  };
}

export function resolveItemOnHand(
  item: CatalogItem | undefined,
): ItemOnHandResolution {
  if (!item) return emptyResolution();
  const catalogSeedQty = item.qtyOnHand;
  const ledgerSum = sumStockQtyForItem(item.id);
  if (ledgerSum != null) {
    return {
      qty: ledgerSum,
      source: "ledger",
      reservedQty: 0,
      availableQty: ledgerSum,
      ledgerQty: ledgerSum,
      catalogSeedQty,
    };
  }
  return {
    qty: 0,
    source: "catalog-demo",
    reservedQty: 0,
    availableQty: 0,
    ledgerQty: 0,
    catalogSeedQty,
  };
}

/** Qty that can leave this warehouse. Ledger row only — never catalog seed. */
export function availableQtyInWarehouse(
  warehouseId: string,
  itemId: string,
): number {
  if (!warehouseId || !itemId) return 0;
  return getStockQty(warehouseId, itemId);
}

/** Numeric on-hand for badges, filters, and cross-module display. */
export function effectiveItemOnHandQty(
  item: CatalogItem | undefined,
): number {
  return resolveItemOnHand(item).qty;
}

/** Reserved is not tracked — always 0 in FE-only architecture. */
export function reservedQtyForItem(item?: CatalogItem): number {
  void item;
  return 0;
}
