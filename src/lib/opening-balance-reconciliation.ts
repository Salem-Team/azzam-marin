/**
 * Explicit catalog-seed → opening-balance reconciliation (FE-only).
 *
 * Never auto-posts. Catalog qtyOnHand is a preview suggestion only when
 * the item has no warehouse ledger rows and no opening movement yet.
 * User must confirm warehouse + selected rows before posting.
 */

import { resolveItemOnHand } from "@/lib/item-on-hand";
import {
  hasOpeningBalance,
  itemHasStockBalanceRows,
  postOpeningBalance,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import type { CatalogItem } from "@/types/catalog";

export type OpeningReconcileStatus =
  | "ready"
  | "zero-seed"
  | "has-ledger"
  | "opening-posted"
  | "inactive";

export interface OpeningReconcileCandidate {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  warehouseId: string;
  catalogSeedQty: number;
  ledgerQty: number;
  suggestedQty: number;
  status: OpeningReconcileStatus;
}

export function previewCatalogOpeningCandidates(
  warehouseId: string,
  items: readonly CatalogItem[],
): OpeningReconcileCandidate[] {
  if (!warehouseId.trim()) return [];
  const rows: OpeningReconcileCandidate[] = [];
  for (const item of items) {
    const onHand = resolveItemOnHand(item);
    const hasLedger = itemHasStockBalanceRows(item.id);
    const openingPosted = hasOpeningBalance(warehouseId, item.id);
    let status: OpeningReconcileStatus = "ready";
    if (item.status !== "active") status = "inactive";
    else if (openingPosted) status = "opening-posted";
    else if (hasLedger) status = "has-ledger";
    else if (!(onHand.catalogSeedQty > 0)) status = "zero-seed";

    const suggestedQty =
      status === "ready" ? onHand.catalogSeedQty : 0;

    rows.push({
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      warehouseId,
      catalogSeedQty: onHand.catalogSeedQty,
      ledgerQty: onHand.ledgerQty,
      suggestedQty,
      status,
    });
  }
  return rows.sort((a, b) => a.itemCode.localeCompare(b.itemCode));
}

export function listReadyOpeningCandidates(
  warehouseId: string,
  items: readonly CatalogItem[],
): OpeningReconcileCandidate[] {
  return previewCatalogOpeningCandidates(warehouseId, items).filter(
    (r) => r.status === "ready" && r.suggestedQty > 0,
  );
}

/**
 * Posts opening balances only for selected item ids that are still ready.
 * Skips already-posted / ledger-bearing items. Throws on invalid qty.
 */
export function confirmPostCatalogOpenings(input: {
  warehouseId: string;
  items: readonly CatalogItem[];
  itemIds: readonly string[];
  notes?: string;
}): { posted: StockMovement[]; skipped: string[] } {
  const ready = new Map(
    listReadyOpeningCandidates(input.warehouseId, input.items).map((r) => [
      r.itemId,
      r,
    ]),
  );
  const posted: StockMovement[] = [];
  const skipped: string[] = [];
  const selected = [...new Set(input.itemIds.map((id) => id.trim()).filter(Boolean))];

  for (const itemId of selected) {
    const row = ready.get(itemId);
    if (!row) {
      skipped.push(itemId);
      continue;
    }
    if (hasOpeningBalance(input.warehouseId, itemId)) {
      skipped.push(itemId);
      continue;
    }
    if (itemHasStockBalanceRows(itemId)) {
      skipped.push(itemId);
      continue;
    }
    const movement = postOpeningBalance({
      warehouseId: input.warehouseId,
      itemId,
      qty: row.suggestedQty,
      notes:
        input.notes?.trim() ||
        "catalog-seed-reconcile (user confirmed)",
    });
    posted.push(movement);
  }

  return { posted, skipped };
}
