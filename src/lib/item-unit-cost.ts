import { getRateAsOf } from "@/lib/exchange-rates-store";
import { resolveUnitCostEstimate } from "@/lib/profitability-math";

/**
 * NEW-B04: unit cost estimate in USD for an item, converting an EGP-only
 * catalog cost at the approved rate in force on `asOf` (default today).
 * Cost basis itself (catalog vs landed vs average) stays CD-02 / DEC-TA2-COST-01.
 */
export function resolveItemUnitCost(
  item: Parameters<typeof resolveUnitCostEstimate>[0],
  asOf?: string,
): ReturnType<typeof resolveUnitCostEstimate> {
  const needsRate =
    !!item &&
    !((item.lastLandedCostUsd ?? 0) > 0) &&
    !((item.costUsd ?? 0) > 0) &&
    (item.costEgp ?? 0) > 0;
  const rate = needsRate ? getRateAsOf(asOf)?.egpPerUsd ?? null : null;
  return resolveUnitCostEstimate(item, rate);
}
