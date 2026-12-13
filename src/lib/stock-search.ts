/**
 * Stock search (legacy "بحث في المخزن", Annex 03 §0.2 → TA3-SSR).
 * Pure builder: one row per item (or per item × warehouse when a warehouse is
 * chosen) with sell price, average purchase cost, last purchase cost and
 * on-hand quantity, plus purchase / sale value totals.
 *
 * Purchase cost comes from posted purchase invoices in the chosen currency.
 * A manual value (legacy F1 / F2) wins until a newer purchase is posted.
 * With no purchase and no manual value, the catalog cost is used.
 * Browser-local estimate — not FIFO / GL valuation (DEC-TA2-COST-01).
 */

import type { CatalogItem, ItemCategoryId, StockCostKind } from "@/types/catalog";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";

export type StockSearchCurrency = "USD" | "EGP";
export type StockCostSource = "purchases" | "manual" | "catalog" | "none";

export interface StockSearchFilters {
  query?: string;
  /** "code" matches item code / part / OEM / barcode only; "name" matches names too. */
  queryField?: "name" | "code";
  warehouseId?: string | null;
  category?: ItemCategoryId | null;
  /** Hide rows whose quantity is zero (legacy "اظهار" unchecked). */
  hideZero?: boolean;
  includeInactive?: boolean;
}

export interface StockSearchRow {
  key: string;
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  category: ItemCategoryId;
  /** Chosen warehouse, or every warehouse holding the item when none is chosen. */
  warehouseIds: string[];
  qty: number;
  sellPrice: number;
  avgCost: number | null;
  avgSource: StockCostSource;
  lastCost: number | null;
  lastSource: StockCostSource;
  /** qty × sell price */
  saleValue: number;
  /** qty × average cost (null when no cost) */
  purchaseValue: number | null;
}

export interface StockSearchResult {
  rows: StockSearchRow[];
  totals: {
    qty: number;
    saleValue: number;
    purchaseValue: number;
    /** Rows with stock but no cost — left out of purchaseValue. */
    unpricedRows: number;
  };
}

export interface PurchaseCostStats {
  avg: number | null;
  last: number | null;
  /** postedAt of the newest purchase line (ISO), or null. */
  lastAt: string | null;
  qty: number;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Weighted average and last unit price from posted purchase invoices in one currency. */
export function purchaseCostStats(
  invoices: readonly PurchaseInvoiceRecord[],
  currency: StockSearchCurrency,
): Map<string, PurchaseCostStats> {
  const acc = new Map<string, { qty: number; amount: number; last: number; lastAt: string }>();
  const posted = invoices
    .filter((inv) => inv.status === "posted" && inv.currency === currency)
    .slice()
    .sort((a, b) => (a.postedAt ?? a.invoiceDate).localeCompare(b.postedAt ?? b.invoiceDate));
  for (const inv of posted) {
    const at = inv.postedAt ?? inv.invoiceDate;
    for (const line of inv.lines) {
      if (!(line.quantity > 0) || !(line.unitPrice >= 0)) continue;
      const cur = acc.get(line.itemId) ?? { qty: 0, amount: 0, last: 0, lastAt: "" };
      cur.qty += line.quantity;
      cur.amount += line.quantity * line.unitPrice;
      cur.last = line.unitPrice;
      cur.lastAt = at;
      acc.set(line.itemId, cur);
    }
  }
  const out = new Map<string, PurchaseCostStats>();
  for (const [itemId, a] of acc) {
    out.set(itemId, {
      avg: a.qty > 0 ? round4(a.amount / a.qty) : null,
      last: a.last,
      lastAt: a.lastAt || null,
      qty: a.qty,
    });
  }
  return out;
}

function catalogCost(item: CatalogItem, currency: StockSearchCurrency): number | null {
  const v = currency === "USD" ? item.costUsd : item.costEgp;
  return v != null && Number.isFinite(v) && v > 0 ? v : null;
}

/** Resolve one cost: manual (if newer than the last purchase) → purchases → catalog. */
export function resolveStockCost(
  item: CatalogItem,
  kind: StockCostKind,
  currency: StockSearchCurrency,
  stats: PurchaseCostStats | undefined,
): { value: number | null; source: StockCostSource } {
  const manual = item.stockCostOverrides?.[kind]?.[currency];
  const fromPurchases = stats ? (kind === "avg" ? stats.avg : stats.last) : null;
  if (manual && Number.isFinite(manual.value) && (!stats?.lastAt || manual.at >= stats.lastAt)) {
    return { value: manual.value, source: "manual" };
  }
  if (fromPurchases != null) return { value: fromPurchases, source: "purchases" };
  const cat = catalogCost(item, currency);
  return cat != null ? { value: cat, source: "catalog" } : { value: null, source: "none" };
}

function matches(item: CatalogItem, q: string, field: "name" | "code"): boolean {
  if (!q) return true;
  const codes = [item.itemCode, item.partNumber ?? "", item.oemNumber ?? "", item.barcode ?? ""];
  const hay = field === "code" ? codes : [...codes, item.nameEn, item.nameAr];
  return hay.some((s) => s.toLowerCase().includes(q));
}

export function buildStockSearch(input: {
  items: readonly CatalogItem[];
  balances: readonly WarehouseStockBalance[];
  invoices: readonly PurchaseInvoiceRecord[];
  currency: StockSearchCurrency;
  filters?: StockSearchFilters;
}): StockSearchResult {
  const { items, balances, invoices, currency } = input;
  const f = input.filters ?? {};
  const q = (f.query ?? "").trim().toLowerCase();
  const field = f.queryField ?? "name";
  const stats = purchaseCostStats(invoices, currency);

  const byItem = new Map<string, { qty: number; warehouses: Map<string, number> }>();
  for (const b of balances) {
    const cur = byItem.get(b.itemId) ?? { qty: 0, warehouses: new Map<string, number>() };
    cur.qty += b.qty;
    cur.warehouses.set(b.warehouseId, (cur.warehouses.get(b.warehouseId) ?? 0) + b.qty);
    byItem.set(b.itemId, cur);
  }

  const rows: StockSearchRow[] = [];
  for (const item of items) {
    if (!f.includeInactive && item.status !== "active") continue;
    if (f.category && item.mainCategory !== f.category) continue;
    if (!matches(item, q, field)) continue;
    const stock = byItem.get(item.id);
    let qty: number;
    let warehouseIds: string[];
    if (f.warehouseId) {
      qty = stock?.warehouses.get(f.warehouseId) ?? 0;
      warehouseIds = [f.warehouseId];
    } else {
      qty = stock?.qty ?? 0;
      warehouseIds = stock ? [...stock.warehouses].filter(([, v]) => v !== 0).map(([id]) => id) : [];
    }
    qty = round4(qty);
    if (f.hideZero && qty === 0) continue;
    const st = stats.get(item.id);
    const avg = resolveStockCost(item, "avg", currency, st);
    const last = resolveStockCost(item, "last", currency, st);
    const sellPrice = currency === "USD" ? item.sellUsd : item.sellEgp;
    rows.push({
      key: f.warehouseId ? `${f.warehouseId}:${item.id}` : item.id,
      itemId: item.id,
      itemCode: item.itemCode,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      category: item.mainCategory,
      warehouseIds,
      qty,
      sellPrice: Number.isFinite(sellPrice) ? sellPrice : 0,
      avgCost: avg.value,
      avgSource: avg.source,
      lastCost: last.value,
      lastSource: last.source,
      saleValue: round4(qty * (Number.isFinite(sellPrice) ? sellPrice : 0)),
      purchaseValue: avg.value != null ? round4(qty * avg.value) : null,
    });
  }
  rows.sort((a, b) => a.itemCode.localeCompare(b.itemCode));

  let totalQty = 0;
  let sale = 0;
  let purchase = 0;
  let unpriced = 0;
  for (const r of rows) {
    totalQty += r.qty;
    sale += r.saleValue;
    if (r.purchaseValue != null) purchase += r.purchaseValue;
    else if (r.qty !== 0) unpriced += 1;
  }
  return {
    rows,
    totals: {
      qty: round4(totalQty),
      saleValue: Math.round(sale * 100) / 100,
      purchaseValue: Math.round(purchase * 100) / 100,
      unpricedRows: unpriced,
    },
  };
}

export function warehouseNames(
  ids: readonly string[],
  warehouses: readonly WarehouseRecord[],
  locale: "en" | "ar",
): string {
  if (ids.length === 0) return "—";
  const byId = new Map(warehouses.map((w) => [w.id, w]));
  return ids
    .map((id) => {
      const w = byId.get(id);
      return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn) : id;
    })
    .join("، ");
}
