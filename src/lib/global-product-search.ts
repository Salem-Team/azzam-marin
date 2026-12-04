/**
 * Unified catalog product search for the topbar palette.
 * Uses catalog fields + ledger on-hand (never seed qty as live when ledger exists).
 */

import {
  DEFAULT_ITEM_FILTERS,
  filterItems,
} from "@/lib/catalog-query";
import { effectiveItemOnHandQty } from "@/lib/item-on-hand";
import { listItems } from "@/lib/items-store";
import { listMarineEngines } from "@/lib/marine-engines-store";
import { itemDetailsHref } from "@/lib/record-routes";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";

export interface GlobalProductHit {
  id: string;
  href: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  onHand: number;
  sellUsd: number;
  sellEgp: number;
}

export function searchGlobalProducts(
  query: string,
  locale: Locale,
  limit = 8,
): GlobalProductHit[] {
  const q = query.trim();
  if (q.length < 1) return [];

  const items = filterItems(
    listItems(),
    { ...DEFAULT_ITEM_FILTERS, query: q, statuses: "active" },
    locale,
    null,
    listMarineEngines(),
  );

  return items.slice(0, limit).map((item: CatalogItem) => ({
    id: item.id,
    href: itemDetailsHref(item.itemCode),
    itemCode: item.itemCode,
    nameEn: item.nameEn,
    nameAr: item.nameAr,
    onHand: effectiveItemOnHandQty(item),
    sellUsd: item.sellUsd,
    sellEgp: item.sellEgp,
  }));
}
