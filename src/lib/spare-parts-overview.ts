/**
 * Spare Parts hub analytics (frontend, read-only).
 *
 * Annex 01 §3 / §5 / §27 and Annex 02 §2 (TA2-PFI-01), §10 (TA2-SAN-01-01):
 * - Stock health uses the warehouse ledger only (item-on-hand.ts). Parts whose
 *   item has no ledger rows are "no ledger" — never counted as stock.
 * - List margin and markup follow TA2 §2.2 and are always labelled apart.
 * - Items without a usable cost are "cost missing" (TA2-PFI-AC-04): excluded
 *   from margin averages and from stock value instead of inventing profit.
 * - Sales performance converts every line to EGP with the approved rate on
 *   the document date. A missing rate marks the row FX-incomplete rather than
 *   mixing USD and EGP amounts.
 * - COGS is an estimate (last landed → catalog cost). The approved cost basis
 *   is still open (DEC-TA2-COST-01); the UI labels it as an estimate.
 */

import {
  computeGrossMarginPct,
  computeMarkupPct,
  resolveUnitCostEstimate,
} from "@/lib/profitability-math";
import type { DateRangeValue } from "@/lib/date-range";
import type {
  CatalogItem,
  PartCategoryId,
  SparePartRecord,
} from "@/types/catalog";
import type {
  SalesInvoiceRecord,
  SalesReturnRecord,
} from "@/types/sales";

export type SpareStockHealth = "ok" | "below_min" | "out" | "no_ledger";

export const SPARE_STOCK_HEALTH_ORDER: readonly SpareStockHealth[] = [
  "ok",
  "below_min",
  "out",
  "no_ledger",
];

export interface SpareOnHandLike {
  qty: number;
  source: "ledger" | "catalog-demo";
}

export function classifySpareStock(
  item: Pick<CatalogItem, "minStock"> | undefined,
  onHand: SpareOnHandLike,
): SpareStockHealth {
  if (!item || onHand.source !== "ledger") return "no_ledger";
  if (onHand.qty <= 0) return "out";
  if (onHand.qty < item.minStock) return "below_min";
  return "ok";
}

export interface SpareListPricing {
  /** Unit cost in USD; null when no usable cost exists. */
  unitCostUsd: number | null;
  costBasis: "last_landed" | "catalog_cost" | "missing";
  /** (sell − cost) ÷ sell × 100 on the USD list price. */
  listMarginPct: number | null;
  /** (sell − cost) ÷ cost × 100 on the USD list price. */
  listMarkupPct: number | null;
  /** Annex §27: sell USD × approved rate. */
  expectedSellEgp: number | null;
  /** Stored EGP differs from USD × approved rate by more than 0.5%. */
  egpDrift: boolean;
}

const DRIFT_TOLERANCE = 0.005;

export function spareListPricing(
  item:
    | Pick<
        CatalogItem,
        | "costUsd"
        | "lastLandedCostUsd"
        | "sellUsd"
        | "sellEgp"
        | "excludeFromFxReprice"
      >
    | undefined,
  approvedEgpPerUsd: number | null,
): SpareListPricing {
  if (!item) {
    return {
      unitCostUsd: null,
      costBasis: "missing",
      listMarginPct: null,
      listMarkupPct: null,
      expectedSellEgp: null,
      egpDrift: false,
    };
  }
  const resolved = resolveUnitCostEstimate(item);
  // A zero or negative cost is not an approved cost (TA2-PFI-AC-04).
  const hasCost = resolved.basis !== "missing" && resolved.unitCost > 0;
  const unitCostUsd = hasCost ? resolved.unitCost : null;
  const sell =
    Number.isFinite(item.sellUsd) && item.sellUsd > 0 ? item.sellUsd : null;
  const profit =
    unitCostUsd != null && sell != null ? sell - unitCostUsd : null;
  const expectedSellEgp =
    sell != null && approvedEgpPerUsd != null && approvedEgpPerUsd > 0
      ? Math.round(sell * approvedEgpPerUsd * 100) / 100
      : null;
  return {
    unitCostUsd,
    costBasis: hasCost ? resolved.basis : "missing",
    listMarginPct:
      profit != null && sell != null ? computeGrossMarginPct(profit, sell) : null,
    listMarkupPct:
      profit != null && unitCostUsd != null
        ? computeMarkupPct(profit, unitCostUsd)
        : null,
    expectedSellEgp,
    egpDrift:
      expectedSellEgp != null &&
      !item.excludeFromFxReprice &&
      Math.abs(item.sellEgp - expectedSellEgp) >
        expectedSellEgp * DRIFT_TOLERANCE,
  };
}

export interface SpareReorderRow {
  partId: string;
  itemId: string;
  partNumber: string;
  nameEn: string;
  nameAr: string;
  qty: number;
  minStock: number;
  unit: string;
  health: "below_min" | "out";
  /** Units needed to reach the minimum level. */
  shortfall: number;
}

export interface SparePartsOverview {
  total: number;
  active: number;
  inactive: number;
  discontinued: number;
  stock: Record<SpareStockHealth, number>;
  byCategory: { category: PartCategoryId; count: number }[];
  /** Parts linked to at least one marine engine (Annex 01 §4). */
  engineLinked: number;
  /** Parts with at least one alternative (Annex 01 §32). */
  withAlternatives: number;
  costMissing: number;
  egpDrift: number;
  avgListMarginPct: number | null;
  avgListMarkupPct: number | null;
  /** Ledger qty × unit cost (USD), parts with cost and ledger rows only. */
  stockValueUsd: number;
  /** Active parts at or below their minimum, most urgent first. */
  reorder: SpareReorderRow[];
}

export function buildSparePartsOverview(
  parts: readonly SparePartRecord[],
  itemsById: ReadonlyMap<string, CatalogItem>,
  resolveOnHand: (item: CatalogItem | undefined) => SpareOnHandLike,
  approvedEgpPerUsd: number | null,
  categories: readonly PartCategoryId[],
): SparePartsOverview {
  const stock: Record<SpareStockHealth, number> = {
    ok: 0,
    below_min: 0,
    out: 0,
    no_ledger: 0,
  };
  const byCategory = new Map<PartCategoryId, number>(
    categories.map((c) => [c, 0]),
  );
  let active = 0;
  let inactive = 0;
  let discontinued = 0;
  let engineLinked = 0;
  let withAlternatives = 0;
  let costMissing = 0;
  let egpDrift = 0;
  let marginSum = 0;
  let markupSum = 0;
  let priced = 0;
  let stockValueUsd = 0;
  const reorder: SpareReorderRow[] = [];

  for (const part of parts) {
    const item = itemsById.get(part.itemId);
    const status = item?.status ?? "active";
    if (status === "active") active += 1;
    else if (status === "discontinued") discontinued += 1;
    else inactive += 1;

    byCategory.set(part.partCategory, (byCategory.get(part.partCategory) ?? 0) + 1);
    if (part.compatibleEngineIds.length > 0) engineLinked += 1;
    if (part.alternativeLinks.length > 0) withAlternatives += 1;

    const onHand = resolveOnHand(item);
    const health = classifySpareStock(item, onHand);
    stock[health] += 1;

    const pricing = spareListPricing(item, approvedEgpPerUsd);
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

    if (
      item &&
      status === "active" &&
      (health === "out" || health === "below_min")
    ) {
      reorder.push({
        partId: part.id,
        itemId: item.id,
        partNumber: part.partNumber,
        nameEn: item.nameEn || part.partNumber,
        nameAr: item.nameAr || part.partNumber,
        qty: onHand.qty,
        minStock: item.minStock,
        unit: item.unitOfMeasure,
        health,
        shortfall: Math.max(0, item.minStock - onHand.qty),
      });
    }
  }

  reorder.sort((a, b) => {
    if (a.health !== b.health) return a.health === "out" ? -1 : 1;
    const ra = a.minStock > 0 ? a.qty / a.minStock : 1;
    const rb = b.minStock > 0 ? b.qty / b.minStock : 1;
    return ra - rb || b.shortfall - a.shortfall;
  });

  return {
    total: parts.length,
    active,
    inactive,
    discontinued,
    stock,
    byCategory: [...byCategory.entries()].map(([category, count]) => ({
      category,
      count,
    })),
    engineLinked,
    withAlternatives,
    costMissing,
    egpDrift,
    avgListMarginPct: priced > 0 ? marginSum / priced : null,
    avgListMarkupPct: priced > 0 ? markupSum / priced : null,
    stockValueUsd: Math.round(stockValueUsd * 100) / 100,
    reorder,
  };
}

/* ───────────── Sales performance (TA2-PFI-01, EGP-normalised) ───────────── */

export type RateAsOf = (isoDate: string) => number | null;

export interface SpareSalesDocument {
  kind: "invoice" | "return";
  id: string;
  number: string;
  date: string;
  qty: number;
  /** Net revenue in EGP (negative for returns); null when FX is missing. */
  revenueEgp: number | null;
}

export interface SpareSalesRow {
  partId: string;
  itemId: string;
  qtySold: number;
  qtyReturned: number;
  netQty: number;
  revenueEgp: number;
  cogsEgp: number;
  grossProfitEgp: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  /** Any line lacked a usable unit cost (TA2-PFI-AC-04). */
  costIncomplete: boolean;
  /** Any line lacked an approved FX rate on its document date. */
  fxIncomplete: boolean;
  documents: SpareSalesDocument[];
}

export interface SpareSalesTotals {
  qtySold: number;
  revenueEgp: number;
  cogsEgp: number;
  grossProfitEgp: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
  fxIncomplete: boolean;
}

function inRange(date: string, range: DateRangeValue | null | undefined) {
  if (!range) return true;
  const day = date.slice(0, 10);
  const pad = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return day >= pad(range.start) && day <= pad(range.end);
}

function toEgp(
  amount: number,
  currency: "USD" | "EGP",
  date: string,
  rateAsOf: RateAsOf,
): number | null {
  if (currency === "EGP") return amount;
  const rate = rateAsOf(date.slice(0, 10));
  return rate != null && rate > 0 ? amount * rate : null;
}

function lineNet(line: { quantity: number; unitPrice: number; discount: number }) {
  return Math.max(0, line.quantity * line.unitPrice - line.discount);
}

/**
 * Per-part sales performance in a period from posted invoices and returns.
 * Rows are only built for spare parts; sorted by net revenue (EGP).
 */
export function buildSpareSalesPerformance(input: {
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  invoices: readonly SalesInvoiceRecord[];
  returns: readonly SalesReturnRecord[];
  range?: DateRangeValue | null;
  rateAsOf: RateAsOf;
}): SpareSalesRow[] {
  const { parts, itemsById, invoices, returns, range, rateAsOf } = input;
  const partByItem = new Map(parts.map((p) => [p.itemId, p] as const));
  const rows = new Map<string, SpareSalesRow>();
  const invoiceById = new Map(invoices.map((inv) => [inv.id, inv] as const));

  const row = (part: SparePartRecord): SpareSalesRow => {
    let r = rows.get(part.id);
    if (!r) {
      r = {
        partId: part.id,
        itemId: part.itemId,
        qtySold: 0,
        qtyReturned: 0,
        netQty: 0,
        revenueEgp: 0,
        cogsEgp: 0,
        grossProfitEgp: 0,
        grossMarginPct: null,
        markupPct: null,
        costIncomplete: false,
        fxIncomplete: false,
        documents: [],
      };
      rows.set(part.id, r);
    }
    return r;
  };

  const unitCostEgp = (itemId: string, date: string) => {
    const cost = spareListPricing(itemsById.get(itemId), null).unitCostUsd;
    if (cost == null) return { value: 0, costMissing: true, fxMissing: false };
    const egp = toEgp(cost, "USD", date, rateAsOf);
    return egp == null
      ? { value: 0, costMissing: false, fxMissing: true }
      : { value: egp, costMissing: false, fxMissing: false };
  };

  for (const inv of invoices) {
    if (inv.status !== "posted" || !inRange(inv.invoiceDate, range)) continue;
    for (const line of inv.lines) {
      const part = partByItem.get(line.itemId);
      if (!part) continue;
      const r = row(part);
      const revenue = toEgp(lineNet(line), inv.currency, inv.invoiceDate, rateAsOf);
      const cost = unitCostEgp(line.itemId, inv.invoiceDate);
      r.qtySold += line.quantity;
      if (revenue == null) r.fxIncomplete = true;
      else r.revenueEgp += revenue;
      r.cogsEgp += cost.value * line.quantity;
      if (cost.costMissing) r.costIncomplete = true;
      if (cost.fxMissing) r.fxIncomplete = true;
      r.documents.push({
        kind: "invoice",
        id: inv.id,
        number: inv.number,
        date: inv.invoiceDate,
        qty: line.quantity,
        revenueEgp: revenue,
      });
    }
  }

  for (const ret of returns) {
    if (ret.status !== "posted" || !inRange(ret.returnDate, range)) continue;
    const inv = invoiceById.get(ret.invoiceId);
    for (const line of ret.lines) {
      const part = partByItem.get(line.itemId);
      if (!part) continue;
      const r = row(part);
      r.qtyReturned += line.quantity;
      let credit: number | null = 0;
      const invLine = inv?.lines.find((l) => l.itemId === line.itemId);
      if (inv && invLine && invLine.quantity > 0) {
        const unit = lineNet(invLine) / invLine.quantity;
        credit = toEgp(unit * line.quantity, inv.currency, inv.invoiceDate, rateAsOf);
      }
      if (credit == null) r.fxIncomplete = true;
      else r.revenueEgp -= credit;
      // Only sellable returns go back to stock and reverse COGS.
      if (line.condition === "sellable") {
        const cost = unitCostEgp(line.itemId, inv?.invoiceDate ?? ret.returnDate);
        r.cogsEgp -= cost.value * line.quantity;
        if (cost.costMissing) r.costIncomplete = true;
        if (cost.fxMissing) r.fxIncomplete = true;
      }
      r.documents.push({
        kind: "return",
        id: ret.id,
        number: ret.number,
        date: ret.returnDate,
        qty: -line.quantity,
        revenueEgp: credit == null ? null : -credit,
      });
    }
  }

  return [...rows.values()]
    .map((r) => {
      const grossProfitEgp = r.revenueEgp - r.cogsEgp;
      const blocked = r.costIncomplete;
      return {
        ...r,
        netQty: r.qtySold - r.qtyReturned,
        revenueEgp: round2(r.revenueEgp),
        cogsEgp: round2(r.cogsEgp),
        grossProfitEgp: round2(grossProfitEgp),
        grossMarginPct: blocked ? null : computeGrossMarginPct(grossProfitEgp, r.revenueEgp),
        markupPct: blocked ? null : computeMarkupPct(grossProfitEgp, r.cogsEgp),
        documents: [...r.documents].sort((a, b) => b.date.localeCompare(a.date)),
      };
    })
    .sort((a, b) => b.revenueEgp - a.revenueEgp);
}

export function spareSalesTotals(rows: readonly SpareSalesRow[]): SpareSalesTotals {
  const t = rows.reduce(
    (acc, r) => ({
      qtySold: acc.qtySold + r.netQty,
      revenueEgp: acc.revenueEgp + r.revenueEgp,
      cogsEgp: acc.cogsEgp + r.cogsEgp,
      costIncomplete: acc.costIncomplete || r.costIncomplete,
      fxIncomplete: acc.fxIncomplete || r.fxIncomplete,
    }),
    { qtySold: 0, revenueEgp: 0, cogsEgp: 0, costIncomplete: false, fxIncomplete: false },
  );
  const grossProfitEgp = t.revenueEgp - t.cogsEgp;
  return {
    ...t,
    revenueEgp: round2(t.revenueEgp),
    cogsEgp: round2(t.cogsEgp),
    grossProfitEgp: round2(grossProfitEgp),
    grossMarginPct: t.costIncomplete ? null : computeGrossMarginPct(grossProfitEgp, t.revenueEgp),
    markupPct: t.costIncomplete ? null : computeMarkupPct(grossProfitEgp, t.cogsEgp),
  };
}

/* ───────────── Stock movement trend (Annex 01 §5 item movement) ───────────── */

export interface SpareMovementPoint {
  /** YYYY-MM */
  month: string;
  inQty: number;
  outQty: number;
}

/**
 * Monthly inbound vs outbound units for a set of items. Transfers between
 * warehouses are internal and excluded; adjustments count by sign.
 */
export function buildSpareMovementTrend(
  movements: readonly {
    type: string;
    itemId: string;
    qty: number;
    createdAt: string;
  }[],
  itemIds: ReadonlySet<string>,
  months: readonly string[],
): SpareMovementPoint[] {
  const byMonth = new Map(months.map((m) => [m, { month: m, inQty: 0, outQty: 0 }]));
  for (const mv of movements) {
    if (!itemIds.has(mv.itemId)) continue;
    const bucket = byMonth.get(mv.createdAt.slice(0, 7));
    if (!bucket) continue;
    if (mv.type === "receipt") bucket.inQty += Math.abs(mv.qty);
    else if (mv.type === "issue") bucket.outQty += Math.abs(mv.qty);
    else if (mv.type === "adjustment") {
      if (mv.qty >= 0) bucket.inQty += mv.qty;
      else bucket.outQty += -mv.qty;
    }
  }
  return months.map((m) => byMonth.get(m)!);
}

/** Calendar months (YYYY-MM) covering a range, capped to the last `max`. */
export function monthsInRange(range: DateRangeValue, max = 12): string[] {
  const out: string[] = [];
  const cursor = new Date(range.start.getFullYear(), range.start.getMonth(), 1);
  const end = new Date(range.end.getFullYear(), range.end.getMonth(), 1);
  while (cursor <= end) {
    out.push(
      `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`,
    );
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return out.slice(-max);
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
