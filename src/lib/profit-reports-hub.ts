/**
 * Profit reports hub — gross / net profit analytics over posted sales.
 *
 * Annex 01 §تقارير الأرباح:
 *   TA-11-03 sales total, cost of goods, gross profit, net profit "per the
 *     data recorded in the system".
 *   TA-12-08 dashboard profit indicator.
 * Annex 02:
 *   TA2-PFI-01 item profit (qty sold / returned / net, net revenue, COGS,
 *     gross profit, margin %, markup %, drill-down to documents); filter by
 *     category / brand (catalog `mainCategory` / `manufacturer`), warehouse,
 *     date range.
 *   TA2-PFI-02 customer profit — revenue ≠ profit, AR kept apart.
 *   TA2-PFI-03 supplier-associated profit — labelled attribution, never exact.
 *   TA2-PFI-AC-05 / PFD-03-06 — no false net profit; incomplete cost is
 *     flagged, never invented.
 *   TA2-PFD-01 daily / monthly / annual (fiscal-year) views.
 *
 * Every figure is derived from `buildSalesReport` facts, so for the same
 * period / warehouse / currency the profit hub and the sales hub show the
 * same net sales, COGS and gross profit (posted invoices only; returns reduce
 * revenue and reverse COGS only for sellable qty; discounts reduce net sales;
 * document-date FX with missing rates excluded and counted).
 *
 * Net profit (Annex 03 TA3-EXP-08): company-level gross profit − posted
 * operating expenses (`expenses-store`) in the same period, converted to the
 * report currency at their document-date rate. Unavailable when cost is
 * incomplete, when the view is scoped (warehouse / customer / item / category
 * / brand — company expenses are not attributable, TA2-PFI-02-05) or when an
 * expense lacks an FX rate.
 *
 * Cost basis is the FE estimate (last landed → catalog), not an approved
 * valuation engine (`DEC-TA2-COST-01`). Frontend projection — not a server ledger.
 */

import { listBrands } from "@/lib/brands-store";
import { getCustomerById } from "@/lib/customers-store";
import { listSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { listExpenses } from "@/lib/expenses-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listLinksForItem } from "@/lib/item-suppliers-store";
import { getItemById } from "@/lib/items-store";
import { computeProfitabilityMetrics } from "@/lib/profitability-math";
import {
  autoGranularity,
  buildSalesReport,
  parsePeriodKey,
  periodKeyFor,
  periodKeysBetween,
  toReportCurrency,
  type ReportCurrency,
  type SalesFact,
  type SalesGranularity,
  type SalesReportFilters,
} from "@/lib/sales-reports-hub";
import { getSupplierById } from "@/lib/suppliers-store";
import type { ItemCategoryId } from "@/types/catalog";
import type { SalesInvoiceRecord } from "@/types/sales";
import { resolveItemUnitCost } from "@/lib/item-unit-cost";

export type { ReportCurrency, SalesGranularity } from "@/lib/sales-reports-hub";

/** Brand key for items without a manufacturer. */
export const BRAND_NONE = "~none";

export interface ProfitReportFilters extends SalesReportFilters {
  categoryId?: string;
  /** Lower-cased manufacturer name, or `BRAND_NONE`. */
  brandKey?: string;
}

export type ProfitCostBasis = "last_landed" | "catalog_cost" | "missing";

const EPS = 0.009;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function brandKeyOf(manufacturer: string | null | undefined): string {
  const k = (manufacturer ?? "").trim().toLowerCase();
  return k || BRAND_NONE;
}

/* ─────────────────────────── Facts ─────────────────────────── */

/** A sales fact enriched with catalog dimensions and its line profit. */
export interface ProfitFact extends SalesFact {
  categoryId: ItemCategoryId;
  brandKey: string;
  costBasis: ProfitCostBasis;
  /** net − cogs; `null` when the line has no cost. */
  profit: number | null;
}

function enrich(facts: readonly SalesFact[]): ProfitFact[] {
  const itemCache = new Map<string, { categoryId: ItemCategoryId; brandKey: string; basis: ProfitCostBasis }>();
  return facts.map((f) => {
    let meta = itemCache.get(f.itemId);
    if (!meta) {
      const item = getItemById(f.itemId);
      const r = resolveItemUnitCost(item);
      meta = {
        categoryId: item?.mainCategory ?? "uncategorized",
        brandKey: brandKeyOf(item?.manufacturer),
        basis: r.basis === "missing" || r.unitCost <= 0 ? "missing" : r.basis,
      };
      itemCache.set(f.itemId, meta);
    }
    return {
      ...f,
      categoryId: meta.categoryId,
      brandKey: meta.brandKey,
      costBasis: meta.basis,
      profit: f.cogs == null ? null : f.net - f.cogs,
    };
  });
}

/* ─────────────────────────── Totals ─────────────────────────── */

export interface ProfitTotals {
  gross: number;
  discounts: number;
  invoiceNet: number;
  returns: number;
  netSales: number;
  invoiceCount: number;
  returnDocCount: number;
  customerCount: number;
  itemCount: number;
  unitsSold: number;
  unitsReturned: number;
  netUnits: number;
  /** Full COGS — `null` when any line lacks cost (never partial). */
  cogs: number | null;
  /** Full gross profit — `null` when cost is incomplete. */
  grossProfit: number | null;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
  /** Net sales of lines that have a cost. */
  costedNetSales: number;
  /** COGS of costed lines. */
  costedCogs: number;
  /** Gross profit of costed lines only — labelled, never shown as the total. */
  costedProfit: number;
  costedMarginPct: number | null;
  /** Share of net sales covered by a cost estimate. */
  coveragePct: number;
  uncostedLines: number;
  uncostedItems: number;
  lossLines: number;
  discountPct: number;
  returnRatePct: number;
}

/** Same rules as the sales hub totals, plus cost-coverage metrics. */
export function profitTotalsOf(facts: readonly ProfitFact[]): ProfitTotals {
  let gross = 0;
  let discounts = 0;
  let invoiceNet = 0;
  let returns = 0;
  let unitsSold = 0;
  let unitsReturned = 0;
  let cogs = 0;
  let costedNet = 0;
  let costIncomplete = false;
  let uncostedLines = 0;
  let lossLines = 0;
  const invoices = new Set<string>();
  const returnDocs = new Set<string>();
  const customers = new Set<string>();
  const items = new Set<string>();
  const uncostedItems = new Set<string>();
  for (const f of facts) {
    if (f.cogs == null) {
      costIncomplete = true;
      uncostedItems.add(f.itemId);
      if (f.kind === "sale") uncostedLines += 1;
    } else {
      cogs += f.cogs;
      costedNet += f.net;
      if (f.kind === "sale" && f.net - f.cogs < -EPS) lossLines += 1;
    }
    if (f.kind === "sale") {
      gross += f.gross;
      discounts += f.discount;
      invoiceNet += f.net;
      unitsSold += f.quantity;
      invoices.add(f.invoiceId);
      customers.add(f.customerId);
      items.add(f.itemId);
    } else {
      returns += -f.net;
      unitsReturned += f.quantity;
      if (f.returnId) returnDocs.add(f.returnId);
    }
  }
  const netSales = invoiceNet - returns;
  const hasSales = invoices.size > 0 || returns > 0;
  const metrics = hasSales && !costIncomplete ? computeProfitabilityMetrics(netSales, cogs) : null;
  const costed = computeProfitabilityMetrics(costedNet, cogs);
  return {
    gross: round2(gross),
    discounts: round2(discounts),
    invoiceNet: round2(invoiceNet),
    returns: round2(returns),
    netSales: round2(netSales),
    invoiceCount: invoices.size,
    returnDocCount: returnDocs.size,
    customerCount: customers.size,
    itemCount: items.size,
    unitsSold,
    unitsReturned,
    netUnits: unitsSold - unitsReturned,
    cogs: metrics ? round2(metrics.cogs) : null,
    grossProfit: metrics ? round2(metrics.grossProfit) : null,
    grossMarginPct: metrics?.grossMarginPct ?? null,
    markupPct: metrics?.markupPct ?? null,
    costIncomplete: hasSales && costIncomplete,
    costedNetSales: round2(costedNet),
    costedCogs: round2(cogs),
    costedProfit: round2(costed.grossProfit),
    costedMarginPct: costed.grossMarginPct,
    coveragePct: netSales > EPS ? Math.min(100, Math.max(0, round2((costedNet / netSales) * 100))) : hasSales ? 0 : 100,
    uncostedLines,
    uncostedItems: uncostedItems.size,
    lossLines,
    discountPct: gross > 0 ? round2((discounts / gross) * 100) : 0,
    returnRatePct: invoiceNet > 0 ? round2((returns / invoiceNet) * 100) : 0,
  };
}

/* ─────────────────────────── Series ─────────────────────────── */

export interface ProfitSeriesPoint {
  key: string;
  from: string;
  to: string;
  netSales: number;
  cogs: number | null;
  grossProfit: number | null;
  grossMarginPct: number | null;
  markupPct: number | null;
  costedProfit: number;
  costIncomplete: boolean;
  invoiceCount: number;
}

function seriesOf(facts: readonly ProfitFact[], from: string, to: string, g: SalesGranularity): ProfitSeriesPoint[] {
  const buckets = new Map<string, ProfitFact[]>();
  for (const key of periodKeysBetween(from, to, g)) buckets.set(key, []);
  for (const f of facts) buckets.get(periodKeyFor(f.date, g))?.push(f);
  return [...buckets.entries()].map(([key, fs]) => {
    const r = parsePeriodKey(key)!;
    const t = profitTotalsOf(fs);
    return {
      key,
      from: r.from,
      to: r.to,
      netSales: t.netSales,
      cogs: t.cogs,
      grossProfit: t.grossProfit,
      grossMarginPct: t.grossMarginPct,
      markupPct: t.markupPct,
      costedProfit: t.costedProfit,
      costIncomplete: t.costIncomplete,
      invoiceCount: t.invoiceCount,
    };
  });
}

/* ─────────────────────────── Dimensions ─────────────────────────── */

export interface ProfitRowBase extends ProfitTotals {
  id: string;
  /** Share of the report's net sales. */
  salesSharePct: number;
}

function group(facts: readonly ProfitFact[], keyOf: (f: ProfitFact) => string): Map<string, ProfitFact[]> {
  const map = new Map<string, ProfitFact[]>();
  for (const f of facts) {
    const k = keyOf(f);
    const list = map.get(k);
    if (list) list.push(f);
    else map.set(k, [f]);
  }
  return map;
}

function baseRow(id: string, fs: readonly ProfitFact[], netTotal: number): ProfitRowBase {
  const t = profitTotalsOf(fs);
  return { id, ...t, salesSharePct: netTotal > EPS ? round2((t.netSales / netTotal) * 100) : 0 };
}

/** Rank helper: full profit first, then costed-only profit. */
export function profitRankValue(r: Pick<ProfitTotals, "grossProfit" | "costedProfit">): number {
  return r.grossProfit ?? r.costedProfit;
}

const byProfitDesc = (a: ProfitRowBase, b: ProfitRowBase) => profitRankValue(b) - profitRankValue(a) || b.netSales - a.netSales;

export interface ItemProfitRow extends ProfitRowBase {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  categoryId: ItemCategoryId;
  brandKey: string;
  costBasis: ProfitCostBasis;
  /** Current estimate unit cost (USD); `null` when missing. */
  unitCostUsd: number | null;
  avgPrice: number;
}

function itemsOf(facts: readonly ProfitFact[], netTotal: number): ItemProfitRow[] {
  return [...group(facts, (f) => f.itemId).entries()]
    .map(([itemId, fs]) => {
      const item = getItemById(itemId);
      const base = baseRow(itemId, fs, netTotal);
      const r = resolveItemUnitCost(item);
      return {
        ...base,
        itemId,
        itemCode: item?.itemCode ?? fs[0]?.itemCode ?? itemId,
        nameEn: item?.nameEn || item?.nameAr || fs[0]?.itemCode || itemId,
        nameAr: item?.nameAr || item?.nameEn || fs[0]?.itemCode || itemId,
        categoryId: fs[0]!.categoryId,
        brandKey: fs[0]!.brandKey,
        costBasis: fs[0]!.costBasis,
        unitCostUsd: r.basis === "missing" || r.unitCost <= 0 ? null : r.unitCost,
        avgPrice: base.unitsSold > 0 ? round2(base.invoiceNet / base.unitsSold) : 0,
      };
    })
    .sort(byProfitDesc);
}

export interface CustomerProfitRow extends ProfitRowBase {
  customerId: string;
  code: string;
  nameEn: string;
  nameAr: string;
}

function customersOf(facts: readonly ProfitFact[], netTotal: number): CustomerProfitRow[] {
  return [...group(facts, (f) => f.customerId).entries()]
    .map(([customerId, fs]) => {
      const c = getCustomerById(customerId);
      return {
        ...baseRow(customerId, fs, netTotal),
        customerId,
        code: c?.code ?? customerId,
        nameEn: c?.nameEn || c?.nameAr || customerId,
        nameAr: c?.nameAr || c?.nameEn || customerId,
      };
    })
    .sort(byProfitDesc);
}

export interface CategoryProfitRow extends ProfitRowBase {
  categoryId: ItemCategoryId;
}

function categoriesOf(facts: readonly ProfitFact[], netTotal: number): CategoryProfitRow[] {
  return [...group(facts, (f) => f.categoryId).entries()]
    .map(([id, fs]) => ({ ...baseRow(id, fs, netTotal), categoryId: id as ItemCategoryId }))
    .sort(byProfitDesc);
}

export interface BrandProfitRow extends ProfitRowBase {
  brandKey: string;
  nameEn: string;
  nameAr: string;
}

/** Display names for a brand key (brand master when present, else the item manufacturer). */
export function brandNames(brandKey: string): { nameEn: string; nameAr: string } | null {
  if (brandKey === BRAND_NONE) return null;
  const b = listBrands().find((x) => x.nameEn.trim().toLowerCase() === brandKey || x.nameAr.trim().toLowerCase() === brandKey);
  if (b) return { nameEn: b.nameEn || b.nameAr, nameAr: b.nameAr || b.nameEn };
  return { nameEn: brandKey, nameAr: brandKey };
}

function brandsOf(facts: readonly ProfitFact[], netTotal: number): BrandProfitRow[] {
  return [...group(facts, (f) => f.brandKey).entries()]
    .map(([key, fs]) => {
      const raw = getItemById(fs[0]!.itemId)?.manufacturer?.trim();
      const names = brandNames(key);
      return {
        ...baseRow(key, fs, netTotal),
        brandKey: key,
        nameEn: names ? (names.nameEn === key && raw ? raw : names.nameEn) : "",
        nameAr: names ? (names.nameAr === key && raw ? raw : names.nameAr) : "",
      };
    })
    .sort(byProfitDesc);
}

export interface WarehouseProfitRow extends ProfitRowBase {
  warehouseId: string;
}

function warehousesOf(facts: readonly ProfitFact[], netTotal: number): WarehouseProfitRow[] {
  return [...group(facts, (f) => f.warehouseId).entries()]
    .map(([id, fs]) => ({ ...baseRow(id, fs, netTotal), warehouseId: id }))
    .sort(byProfitDesc);
}

/* ─────────────── Supplier attribution (TA2-PFI-03, labelled) ─────────────── */

/**
 * B = posted shipment receipt links the item to exactly one supplier.
 * P = earliest active item↔supplier link (approximate).
 * Never exact: the FE inventory model has no supplier lot layers.
 */
export type SupplierAttribution = "shipment_link" | "primary_link";

interface ResolvedSupplier {
  supplierId: string | null;
  method: SupplierAttribution | null;
  mixedStock: boolean;
}

function supplierResolver(): (itemId: string) => ResolvedSupplier {
  const cache = new Map<string, ResolvedSupplier>();
  const posted = listImportShipments().filter((s) => Boolean(s.stockPostedAt));
  return (itemId) => {
    const hit = cache.get(itemId);
    if (hit) return hit;
    const fromShipments = new Set(posted.filter((s) => s.lines.some((l) => l.itemId === itemId)).map((s) => s.supplierId));
    let out: ResolvedSupplier;
    if (fromShipments.size === 1) {
      out = { supplierId: [...fromShipments][0]!, method: "shipment_link", mixedStock: false };
    } else {
      const links = listLinksForItem(itemId)
        .filter((l) => l.status === "active")
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      out = links.length
        ? { supplierId: links[0]!.supplierId, method: "primary_link", mixedStock: fromShipments.size > 1 || links.length > 1 }
        : { supplierId: null, method: null, mixedStock: fromShipments.size > 1 };
    }
    cache.set(itemId, out);
    return out;
  };
}

export interface SupplierProfitRow extends ProfitRowBase {
  supplierId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  method: SupplierAttribution;
  mixedStock: boolean;
  isExact: false;
}

export interface SupplierProfitView {
  rows: SupplierProfitRow[];
  /** Net sales of items with no supplier link (not attributed). */
  unattributedNetSales: number;
  unattributedItems: number;
}

/** Supplier-associated profit estimate on the report's facts. */
export function supplierProfitOf(facts: readonly ProfitFact[], netTotal: number): SupplierProfitView {
  const resolve = supplierResolver();
  const buckets = new Map<string, { facts: ProfitFact[]; methods: Set<SupplierAttribution>; mixed: boolean }>();
  let unattributed = 0;
  const unattributedItems = new Set<string>();
  for (const f of facts) {
    const r = resolve(f.itemId);
    if (!r.supplierId || !r.method) {
      unattributed += f.net;
      unattributedItems.add(f.itemId);
      continue;
    }
    const b = buckets.get(r.supplierId) ?? { facts: [], methods: new Set<SupplierAttribution>(), mixed: false };
    b.facts.push(f);
    b.methods.add(r.method);
    if (r.mixedStock) b.mixed = true;
    buckets.set(r.supplierId, b);
  }
  const rows = [...buckets.entries()]
    .map(([supplierId, b]) => {
      const s = getSupplierById(supplierId);
      return {
        ...baseRow(supplierId, b.facts, netTotal),
        supplierId,
        code: s?.code ?? supplierId,
        nameEn: s?.nameEn || s?.nameAr || supplierId,
        nameAr: s?.nameAr || s?.nameEn || supplierId,
        // Weakest method wins so the label never overstates exactness.
        method: b.methods.has("primary_link") ? ("primary_link" as const) : ("shipment_link" as const),
        mixedStock: b.mixed,
        isExact: false as const,
      };
    })
    .sort(byProfitDesc);
  return { rows, unattributedNetSales: round2(unattributed), unattributedItems: unattributedItems.size };
}

/* ─────────────────────────── Documents ─────────────────────────── */

export interface InvoiceProfitRow extends ProfitRowBase {
  invoiceId: string;
  number: string;
  date: string;
  customerId: string;
  warehouseId: string;
  docCurrency: ReportCurrency;
}

function invoicesOf(facts: readonly ProfitFact[], netTotal: number): InvoiceProfitRow[] {
  return [...group(
    facts.filter((f) => f.kind === "sale"),
    (f) => f.invoiceId,
  ).entries()]
    .map(([invoiceId, fs]) => ({
      ...baseRow(invoiceId, fs, netTotal),
      invoiceId,
      number: fs[0]!.invoiceNumber,
      date: fs[0]!.date,
      customerId: fs[0]!.customerId,
      warehouseId: fs[0]!.warehouseId,
      docCurrency: fs[0]!.docCurrency,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
}

/** A costed sale line sold below its estimate cost. */
export interface LossLine extends ProfitFact {
  profit: number;
  cogs: number;
  marginPct: number | null;
}

function lossLinesOf(facts: readonly ProfitFact[]): LossLine[] {
  return facts
    .filter((f): f is ProfitFact & { cogs: number; profit: number } => f.kind === "sale" && f.cogs != null && f.profit != null && f.profit < -EPS)
    .map((f) => ({ ...f, marginPct: f.net !== 0 ? round2((f.profit / f.net) * 100) : null }))
    .sort((a, b) => a.profit - b.profit);
}

/** An item whose lines carry no cost — the fix is the item's cost field. */
export interface CostGapRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  /** Item still exists in the catalog (editable). */
  exists: boolean;
  saleLines: number;
  invoices: number;
  units: number;
  netSales: number;
  lastSale: string | null;
}

function costGapsOf(facts: readonly ProfitFact[]): CostGapRow[] {
  const missing = facts.filter((f) => f.cogs == null);
  return [...group(missing, (f) => f.itemId).entries()]
    .map(([itemId, fs]) => {
      const item = getItemById(itemId);
      const sales = fs.filter((f) => f.kind === "sale");
      return {
        itemId,
        itemCode: item?.itemCode ?? fs[0]?.itemCode ?? itemId,
        nameEn: item?.nameEn || item?.nameAr || fs[0]?.itemCode || itemId,
        nameAr: item?.nameAr || item?.nameEn || fs[0]?.itemCode || itemId,
        exists: Boolean(item),
        saleLines: sales.length,
        invoices: new Set(sales.map((f) => f.invoiceId)).size,
        units: sales.reduce((s, f) => s + f.quantity, 0) - fs.filter((f) => f.kind === "return").reduce((s, f) => s + f.quantity, 0),
        netSales: round2(fs.reduce((s, f) => s + f.net, 0)),
        lastSale: sales.reduce<string | null>((m, f) => (m == null || f.date > m ? f.date : m), null),
      };
    })
    .sort((a, b) => b.netSales - a.netSales);
}

/* ─────────────────────────── Net profit ─────────────────────────── */

/**
 * Net profit = gross profit − posted operating expenses − discounts allowed +
 * discounts earned (TA-11-03 "per the data recorded in the system", Annex 03
 * TA3-EXP-08, TA3-SDS-04 / DEC-TA3-SDS-PL). Company level only: a scoped
 * view never subtracts company expenses (TA2-PFI-02-05). Never invented when
 * cost is incomplete or an expense cannot be converted (TA2-PFI-AC-05).
 */
export type NetProfitStatus =
  | {
      available: true;
      expenses: number;
      expenseCount: number;
      /** Settlement discounts in the period (TA3-SDS-04), report currency. */
      discountsAllowed: number;
      discountsEarned: number;
      netProfit: number;
    }
  | { available: false; reason: "scoped" | "cost_incomplete" | "expense_fx"; expenses: number | null };

export interface ExpenseTotal {
  /** Posted expenses in the report currency, or `null` when a rate is missing. */
  amount: number | null;
  count: number;
  fxMissing: number;
}

/** Posted operating expenses within [from, to] in the report currency. */
export function postedExpensesIn(from: string, to: string, currency: ReportCurrency): ExpenseTotal {
  let amount = 0;
  let count = 0;
  let fxMissing = 0;
  for (const e of listExpenses()) {
    if (e.status !== "posted") continue;
    if (e.documentDate < from || e.documentDate > to) continue;
    const v = toReportCurrency(e.amount, e.currency, e.documentDate, currency);
    count += 1;
    if (v == null) {
      fxMissing += 1;
      continue;
    }
    amount += v;
  }
  return { amount: fxMissing > 0 ? null : round2(amount), count, fxMissing };
}

/** Posted settlement discounts in [from, to], report currency; null when a rate is missing. */
export function postedDiscountsIn(
  from: string,
  to: string,
  currency: ReportCurrency,
): { allowed: number; earned: number } | null {
  const out = { allowed: 0, earned: 0 };
  for (const d of listSettlementDiscounts()) {
    if (d.status !== "posted" || d.documentDate < from || d.documentDate > to) continue;
    const v = toReportCurrency(d.amount, d.currency, d.documentDate, currency);
    if (v == null) return null;
    out[d.kind] += v;
  }
  return { allowed: round2(out.allowed), earned: round2(out.earned) };
}

export function netProfitStatus(
  totals: Pick<ProfitTotals, "costIncomplete" | "grossProfit">,
  scope: { from: string; to: string; currency: ReportCurrency; scoped: boolean },
): NetProfitStatus {
  if (scope.scoped) return { available: false, reason: "scoped", expenses: null };
  const exp = postedExpensesIn(scope.from, scope.to, scope.currency);
  if (totals.costIncomplete || totals.grossProfit == null) {
    return { available: false, reason: "cost_incomplete", expenses: exp.amount };
  }
  if (exp.amount == null) return { available: false, reason: "expense_fx", expenses: null };
  const disc = postedDiscountsIn(scope.from, scope.to, scope.currency);
  if (disc == null) return { available: false, reason: "expense_fx", expenses: exp.amount };
  return {
    available: true,
    expenses: exp.amount,
    expenseCount: exp.count,
    discountsAllowed: disc.allowed,
    discountsEarned: disc.earned,
    netProfit: round2(totals.grossProfit - exp.amount - disc.allowed + disc.earned),
  };
}

/* ─────────────────────────── Report ─────────────────────────── */

export interface ProfitReport {
  filters: ProfitReportFilters;
  granularity: SalesGranularity;
  totals: ProfitTotals;
  net: NetProfitStatus;
  series: ProfitSeriesPoint[];
  items: ItemProfitRow[];
  customers: CustomerProfitRow[];
  categories: CategoryProfitRow[];
  brands: BrandProfitRow[];
  warehouses: WarehouseProfitRow[];
  invoices: InvoiceProfitRow[];
  lossLines: LossLine[];
  costGaps: CostGapRow[];
  facts: ProfitFact[];
  fxMissing: number;
  draftCount: number;
  cancelledCount: number;
  drafts: SalesInvoiceRecord[];
}

export function buildProfitReport(filters: ProfitReportFilters, granularity?: SalesGranularity): ProfitReport {
  const { categoryId, brandKey, ...salesFilters } = filters;
  const sales = buildSalesReport(salesFilters);
  let facts = enrich(sales.facts);
  if (categoryId) facts = facts.filter((f) => f.categoryId === categoryId);
  if (brandKey) facts = facts.filter((f) => f.brandKey === brandKey);
  const totals = profitTotalsOf(facts);
  const g = granularity ?? autoGranularity(filters.from, filters.to);
  const scoped = Boolean(categoryId || brandKey);
  const netScoped = scoped || Boolean(salesFilters.warehouseId || salesFilters.customerId || salesFilters.itemId || salesFilters.salespersonId);
  const itemIds = scoped ? new Set(facts.map((f) => f.itemId)) : null;
  const drafts = itemIds ? sales.drafts.filter((d) => d.lines.some((l) => itemIds.has(l.itemId))) : sales.drafts;
  return {
    filters,
    granularity: g,
    totals,
    net: netProfitStatus(totals, {
      from: filters.from,
      to: filters.to,
      currency: filters.currency,
      scoped: netScoped,
    }),
    series: seriesOf(facts, filters.from, filters.to, g),
    items: itemsOf(facts, totals.netSales),
    customers: customersOf(facts, totals.netSales),
    categories: categoriesOf(facts, totals.netSales),
    brands: brandsOf(facts, totals.netSales),
    warehouses: warehousesOf(facts, totals.netSales),
    invoices: invoicesOf(facts, totals.netSales),
    lossLines: lossLinesOf(facts),
    costGaps: costGapsOf(facts),
    facts,
    fxMissing: sales.fxMissing,
    draftCount: scoped ? drafts.length : sales.draftCount,
    cancelledCount: scoped ? 0 : sales.cancelledCount,
    drafts,
  };
}

/** Re-bucket an existing report without re-reading the stores. */
export function profitSeriesFor(report: ProfitReport, g: SalesGranularity): ProfitSeriesPoint[] {
  if (g === report.granularity) return report.series;
  return seriesOf(report.facts, report.filters.from, report.filters.to, g);
}

/** Change in percentage points (margins); `null` when either side is unknown. */
export function changePts(current: number | null, previous: number | null): number | null {
  if (current == null || previous == null) return null;
  return round2(current - previous);
}

/* ─────────────────────────── Routes ─────────────────────────── */

/** Filters carried between the profit hub, its drill-downs and the dashboard. */
export interface ProfitReportQuery {
  from?: string;
  to?: string;
  warehouseId?: string;
  salespersonId?: string;
  currency?: ReportCurrency;
}

function search(q?: ProfitReportQuery, withRange = true): string {
  if (!q) return "";
  const p = new URLSearchParams();
  if (withRange && q.from) p.set("from", q.from);
  if (withRange && q.to) p.set("to", q.to);
  if (q.warehouseId) p.set("wh", q.warehouseId);
  if (q.salespersonId) p.set("sp", q.salespersonId);
  if (q.currency && q.currency !== "USD") p.set("cur", q.currency);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Profit reports hub (Annex 01 §تقارير الأرباح, TA-11-03). */
export function profitReportsHref(q?: ProfitReportQuery): string {
  return `/reports/profit${search(q)}`;
}

/** Profitability dashboard (TA2-PFD, TA-12-08). */
export function profitabilityDashboardHref(q?: ProfitReportQuery): string {
  return `/reports/profitability-dashboard${search(q)}`;
}

/** Item profit drill-down (TA2-PFI-01). */
export function profitItemHref(itemId: string, q?: ProfitReportQuery): string {
  return `/reports/profit/items/${encodeURIComponent(itemId)}${search(q)}`;
}

/** Customer profit drill-down (TA2-PFI-02). */
export function profitCustomerHref(customerId: string, q?: ProfitReportQuery): string {
  return `/reports/profit/customers/${encodeURIComponent(customerId)}${search(q)}`;
}

/** Period profit — key `YYYY-MM-DD` · `YYYY-Www` · `YYYY-MM` · `YYYY` (TA2-PFD-01). */
export function profitPeriodHref(periodKey: string, q?: ProfitReportQuery): string {
  return `/reports/profit/periods/${encodeURIComponent(periodKey)}${search(q, false)}`;
}

/** Category profit (TA2-PFI-01-04). */
export function profitCategoryHref(categoryId: string, q?: ProfitReportQuery): string {
  return `/reports/profit/categories/${encodeURIComponent(categoryId)}${search(q)}`;
}

/** Brand profit (TA2-PFI-01-04) — key from `brandKeyOf`. */
export function profitBrandHref(brandKey: string, q?: ProfitReportQuery): string {
  return `/reports/profit/brands/${encodeURIComponent(brandKey)}${search(q)}`;
}
