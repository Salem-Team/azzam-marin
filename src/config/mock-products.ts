import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { effectiveItemOnHandQty } from "@/lib/item-on-hand";
import type { CatalogItem } from "@/types/catalog";

/**
 * Compatibility shim for older product-detail consumers.
 * Operational `current` uses the warehouse ledger (0 when no rows) —
 * never CatalogItem.qtyOnHand as available stock.
 */
export type ProductRecord = {
  partNumber: string;
  nameEn: string;
  nameAr: string;
  current: number;
  min: number;
  status: "low" | "out" | "ok";
  categoryEn: string;
  categoryAr: string;
  warehouseEn: string;
  warehouseAr: string;
};

function stockStatus(
  qty: number,
  min: number,
): "low" | "out" | "ok" {
  if (qty <= 0) return "out";
  if (qty < min) return "low";
  return "ok";
}

function toProductRecord(item: CatalogItem): ProductRecord {
  const current = effectiveItemOnHandQty(item);
  return {
    partNumber: item.partNumber!,
    nameEn: item.nameEn,
    nameAr: item.nameAr,
    current,
    min: item.minStock,
    status: stockStatus(current, item.minStock),
    categoryEn: item.itemType.replaceAll("_", " "),
    categoryAr: item.itemType,
    warehouseEn: "Main Warehouse",
    warehouseAr: "المخزن الرئيسي",
  };
}

/** Snapshot at module load — prefer live `listItems` + `effectiveItemOnHandQty` in new UI. */
export const PRODUCTS: readonly ProductRecord[] = CATALOG_ITEMS.filter(
  (item) => item.partNumber,
).map(toProductRecord);

export function findProductByPartNumber(
  partNumber: string,
): ProductRecord | undefined {
  const item = CATALOG_ITEMS.find((row) => row.partNumber === partNumber);
  return item?.partNumber ? toProductRecord(item) : undefined;
}
