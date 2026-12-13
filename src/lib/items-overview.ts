/**
 * Items hub analytics (frontend, read-only).
 *
 * - Stock health uses the warehouse ledger on-hand only (see item-on-hand.ts);
 *   items with no ledger rows are counted separately — never as stock.
 * - List-price margin / markup follow TA2 §2.2 formulas and are always
 *   labeled distinctly (never present markup as margin).
 * - Items without a usable cost are "cost missing" (TA2-PFI-AC-04) and are
 *   excluded from margin averages instead of inventing profit.
 * - EGP price drift checks annex §27: sell USD × approved rate = sell EGP.
 */

import {
  computeGrossMarginPct,
  computeMarkupPct,
  resolveUnitCostEstimate,
} from "@/lib/profitability-math";
import type { CatalogItem, ItemTypeId } from "@/types/catalog";

export type ItemStockHealth = "ok" | "below_min" | "out" | "no_ledger";

export interface ItemOnHandLike {
  qty: number;
  source: "ledger" | "catalog-demo";
}

export function classifyItemStock(
  item: Pick<CatalogItem, "minStock">,
  onHand: ItemOnHandLike,
): ItemStockHealth {
  if (onHand.source !== "ledger") return "no_ledger";
  if (onHand.qty <= 0) return "out";
  if (onHand.qty < item.minStock) return "below_min";
  return "ok";
}

export interface ItemListPricing {
  /** Unit cost in USD used for list metrics; null when missing. */
  unitCostUsd: number | null;
  costBasis: "last_landed" | "catalog_cost" | "missing";
  /** (sell − cost) ÷ sell × 100 on USD list price. */
  listMarginPct: number | null;
  /** (sell − cost) ÷ cost × 100 on USD list price. */
  listMarkupPct: number | null;
  /** sellUsd × approved rate, when both exist. */
  expectedSellEgp: number | null;
  /** True when stored EGP differs from USD × approved rate by > 0.5%. */
  egpDrift: boolean;
}

const DRIFT_TOLERANCE = 0.005;

export function itemListPricing(
  item: Pick<
    CatalogItem,
    "costUsd" | "lastLandedCostUsd" | "sellUsd" | "sellEgp" | "excludeFromFxReprice"
  > & { costEgp?: number | null },
  approvedEgpPerUsd: number | null,
): ItemListPricing {
  // NEW-B04: an EGP-only cost is expressed in USD at the approved rate, not read as 0.
  const resolved = resolveUnitCostEstimate(item, approvedEgpPerUsd);
  // A zero/negative cost is not an approved cost — treat as missing (TA2-PFI-AC-04).
  const cost =
    resolved.basis !== "missing" && resolved.unitCost > 0
      ? resolved
      : { unitCost: 0, basis: "missing" as const };
  const unitCostUsd = cost.basis === "missing" ? null : cost.unitCost;
  const sell = Number.isFinite(item.sellUsd) && item.sellUsd > 0 ? item.sellUsd : null;
  const profit = unitCostUsd != null && sell != null ? sell - unitCostUsd : null;
  const listMarginPct = profit != null && sell != null ? computeGrossMarginPct(profit, sell) : null;
  const listMarkupPct =
    profit != null && unitCostUsd != null ? computeMarkupPct(profit, unitCostUsd) : null;
  const expectedSellEgp =
    sell != null && approvedEgpPerUsd != null && approvedEgpPerUsd > 0
      ? Math.round(sell * approvedEgpPerUsd * 100) / 100
      : null;
  const egpDrift =
    expectedSellEgp != null &&
    !item.excludeFromFxReprice &&
    Math.abs(item.sellEgp - expectedSellEgp) > expectedSellEgp * DRIFT_TOLERANCE;
  return {
    unitCostUsd,
    costBasis: cost.basis,
    listMarginPct,
    listMarkupPct,
    expectedSellEgp,
    egpDrift,
  };
}

export interface ItemsOverview {
  total: number;
  active: number;
  inactive: number;
  discontinued: number;
  stock: Record<ItemStockHealth, number>;
  byType: { type: ItemTypeId; count: number }[];
  costMissing: number;
  fxProtected: number;
  egpDrift: number;
  /** Simple mean over items with a cost and a USD list price. */
  avgListMarginPct: number | null;
  avgListMarkupPct: number | null;
  /** Ledger qty × unit cost USD (items with cost and ledger rows only). */
  stockValueUsd: number;
}

export function buildItemsOverview(
  items: readonly CatalogItem[],
  resolveOnHand: (item: CatalogItem) => ItemOnHandLike,
  approvedEgpPerUsd: number | null,
): ItemsOverview {
  const stock: Record<ItemStockHealth, number> = { ok: 0, below_min: 0, out: 0, no_ledger: 0 };
  const types = new Map<ItemTypeId, number>();
  let active = 0;
  let inactive = 0;
  let discontinued = 0;
  let costMissing = 0;
  let fxProtected = 0;
  let egpDrift = 0;
  let marginSum = 0;
  let markupSum = 0;
  let priced = 0;
  let stockValueUsd = 0;

  for (const item of items) {
    if (item.status === "active") active += 1;
    else if (item.status === "discontinued") discontinued += 1;
    else inactive += 1;

    types.set(item.itemType, (types.get(item.itemType) ?? 0) + 1);

    const onHand = resolveOnHand(item);
    stock[classifyItemStock(item, onHand)] += 1;

    if (item.excludeFromFxReprice) fxProtected += 1;

    const pricing = itemListPricing(item, approvedEgpPerUsd);
    if (pricing.costBasis === "missing") costMissing += 1;
    if (pricing.egpDrift) egpDrift += 1;
    if (pricing.listMarginPct != null && pricing.listMarkupPct != null) {
      marginSum += pricing.listMarginPct;
      markupSum += pricing.listMarkupPct;
      priced += 1;
    }
    if (onHand.source === "ledger" && onHand.qty > 0 && pricing.unitCostUsd != null) {
      stockValueUsd += onHand.qty * pricing.unitCostUsd;
    }
  }

  return {
    total: items.length,
    active,
    inactive,
    discontinued,
    stock,
    byType: [...types.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    costMissing,
    fxProtected,
    egpDrift,
    avgListMarginPct: priced > 0 ? marginSum / priced : null,
    avgListMarkupPct: priced > 0 ? markupSum / priced : null,
    stockValueUsd: Math.round(stockValueUsd * 100) / 100,
  };
}
