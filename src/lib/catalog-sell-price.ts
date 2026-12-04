/**
 * Catalog sell-price helpers for sales line autofill.
 * Prefer currency-matched list price; fall back across USD/EGP only when one side is set.
 */

export type CatalogSellPrices = {
  sellUsd?: number | null;
  sellEgp?: number | null;
};

export function catalogSellUnitPrice(
  item: CatalogSellPrices | null | undefined,
  currency: "USD" | "EGP",
): number | null {
  if (!item) return null;
  const usd = typeof item.sellUsd === "number" && Number.isFinite(item.sellUsd)
    ? item.sellUsd
    : null;
  const egp = typeof item.sellEgp === "number" && Number.isFinite(item.sellEgp)
    ? item.sellEgp
    : null;
  if (currency === "USD") {
    if (usd != null && usd > 0) return usd;
    return null;
  }
  if (egp != null && egp > 0) return egp;
  return null;
}

export function catalogSellUnitPriceString(
  item: CatalogSellPrices | null | undefined,
  currency: "USD" | "EGP",
): string | null {
  const price = catalogSellUnitPrice(item, currency);
  if (price == null) return null;
  return String(price);
}
