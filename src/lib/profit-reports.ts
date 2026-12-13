/**
 * Profit estimate report (Annex 01 § تقارير الأرباح / TA-11-03).
 * Posted sales revenue − estimate COGS (last landed when present, else catalog).
 * Gross margin and markup via authoritative `profitability-math`.
 * Not FIFO/WAC/specific-ID; not net profit (expenses incomplete).
 */

import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { convertEgpToUsd } from "@/lib/exchange-rates-store";
import { getItemById } from "@/lib/items-store";
import {
  computeProfitabilityMetrics,
  resolveUnitCostEstimate,
} from "@/lib/profitability-math";
import { getCustomerById } from "@/lib/customers-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listLinksForItem } from "@/lib/item-suppliers-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import {
  getSalesInvoiceById,
  listSalesInvoices,
  salesInvoiceLineNet,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import {
  listSalesReturns,
  salesReturnFinancialCredit,
} from "@/lib/sales-returns-store";
import { returnFxDate } from "@/lib/return-fx";

/**
 * COGS estimates are USD. Normalize document amounts to USD so mixed-currency
 * periods do not add EGP and USD as if they shared a unit.
 */
function amountToUsd(
  amount: number,
  currency: "USD" | "EGP",
  asOf: string,
): { usd: number; incomplete: boolean } {
  if (currency === "USD") return { usd: amount, incomplete: false };
  const usd = convertEgpToUsd(amount, asOf);
  if (usd == null) return { usd: 0, incomplete: true };
  return { usd, incomplete: false };
}

export type ProfitCostBasis =
  | "last_landed"
  | "catalog_cost"
  | "mixed"
  | "missing";

export interface ProfitReportRow {
  invoiceNumber: string;
  invoiceDate: string;
  kind: "invoice" | "return";
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  costBasis: ProfitCostBasis;
  /** true when any line lacked a positive cost estimate */
  costIncomplete: boolean;
}

export interface ProfitReportTotals {
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  costBasis: ProfitCostBasis;
  costIncomplete: boolean;
  rowCount: number;
  /** Net profit blocked until full attributable expenses exist. */
  netProfitAvailable: false;
}

function lineCost(
  itemId: string,
  quantity: number,
): {
  cost: number;
  basis: "last_landed" | "catalog_cost" | "missing";
  incomplete: boolean;
} {
  const item = getItemById(itemId);
  const resolved = resolveUnitCostEstimate(item);
  const cost = resolved.unitCost * quantity;
  return {
    cost,
    basis: resolved.basis,
    incomplete: resolved.basis === "missing" || resolved.unitCost <= 0,
  };
}

function mergeBasis(
  a: ProfitCostBasis,
  b: "last_landed" | "catalog_cost" | "missing",
): ProfitCostBasis {
  if (a === "missing") return b === "missing" ? "missing" : b;
  if (b === "missing") return a;
  if (a === b) return a;
  return "mixed";
}

export function buildProfitReport(period?: DateRangeValue): ProfitReportRow[] {
  const invoiceRows = listSalesInvoices()
    .filter((inv) => inv.status === "posted")
    .filter((inv) => !period || isoDateInRange(inv.invoiceDate, period))
    .map((inv) => {
      const rawRevenue = salesInvoiceTotal(inv);
      const revenueUsd = amountToUsd(rawRevenue, inv.currency, inv.invoiceDate);
      let estimatedCost = 0;
      let basis: ProfitCostBasis = "missing";
      let costIncomplete = revenueUsd.incomplete;
      for (const line of inv.lines) {
        const lc = lineCost(line.itemId, line.quantity);
        estimatedCost += lc.cost;
        basis = mergeBasis(basis, lc.basis);
        if (lc.incomplete) costIncomplete = true;
      }
      const metrics = computeProfitabilityMetrics(
        revenueUsd.usd,
        estimatedCost,
      );
      return {
        invoiceNumber: inv.number,
        invoiceDate: inv.invoiceDate,
        kind: "invoice" as const,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        costBasis: basis,
        costIncomplete,
      };
    });

  const returnRows = listSalesReturns()
    .filter((r) => r.status === "posted")
    .filter((r) => !period || isoDateInRange(r.returnDate, period))
    .map((ret) => {
      const credit = salesReturnFinancialCredit(ret);
      const inv = getSalesInvoiceById(ret.invoiceId);
      const creditCurrency = credit?.currency ?? inv?.currency ?? "USD";
      const rawRevenue = credit ? -Math.abs(credit.amount) : 0;
      const revenueUsd = amountToUsd(
        rawRevenue,
        creditCurrency,
        returnFxDate(ret, inv),
      );
      let estimatedCost = 0;
      let basis: ProfitCostBasis = "missing";
      let costIncomplete = revenueUsd.incomplete;
      for (const line of ret.lines) {
        if (line.condition !== "sellable") continue;
        const lc = lineCost(line.itemId, line.quantity);
        estimatedCost -= lc.cost;
        basis = mergeBasis(basis, lc.basis);
        if (lc.incomplete) costIncomplete = true;
      }
      if (!inv) costIncomplete = true;
      const metrics = computeProfitabilityMetrics(
        revenueUsd.usd,
        estimatedCost,
      );
      return {
        invoiceNumber: ret.number,
        invoiceDate: ret.returnDate,
        kind: "return" as const,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        costBasis: basis,
        costIncomplete,
      };
    });

  return [...invoiceRows, ...returnRows].sort((a, b) =>
    b.invoiceDate.localeCompare(a.invoiceDate),
  );
}

export function profitReportTotals(
  rows: readonly ProfitReportRow[],
): ProfitReportTotals {
  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const estimatedCost = rows.reduce((s, r) => s + r.estimatedCost, 0);
  const metrics = computeProfitabilityMetrics(revenue, estimatedCost);
  let basis: ProfitCostBasis = "missing";
  let costIncomplete = false;
  for (const r of rows) {
    if (r.costIncomplete) costIncomplete = true;
    if (basis === "missing") basis = r.costBasis;
    else if (r.costBasis !== "missing" && r.costBasis !== basis) basis = "mixed";
  }
  return {
    revenue: metrics.revenue,
    estimatedCost: metrics.cogs,
    estimatedProfit: metrics.grossProfit,
    grossMarginPct: metrics.grossMarginPct,
    markupPct: metrics.markupPct,
    costBasis: rows.length === 0 ? "missing" : basis,
    costIncomplete,
    rowCount: rows.length,
    netProfitAvailable: false,
  };
}

export interface ProfitByItemRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  qtySold: number;
  qtyReturned: number;
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  costIncomplete: boolean;
}

export interface ProfitByCustomerRow {
  customerId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  /** AR outstanding — displayed separately from profit (not part of margin). */
  outstandingUsd: number;
  outstandingEgp: number;
  costIncomplete: boolean;
}

/**
 * Item profitability (Annex 01 sales-by-item + profit reports).
 * Estimate COGS only — not supplier-lot exact attribution.
 */
export function buildProfitByItem(period?: DateRangeValue): ProfitByItemRow[] {
  type Acc = {
    itemId: string;
    qtySold: number;
    qtyReturned: number;
    revenue: number;
    estimatedCost: number;
    costIncomplete: boolean;
  };
  const map = new Map<string, Acc>();

  const bump = (itemId: string): Acc => {
    let a = map.get(itemId);
    if (!a) {
      a = {
        itemId,
        qtySold: 0,
        qtyReturned: 0,
        revenue: 0,
        estimatedCost: 0,
        costIncomplete: false,
      };
      map.set(itemId, a);
    }
    return a;
  };

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    for (const line of inv.lines) {
      const a = bump(line.itemId);
      a.qtySold += line.quantity;
      a.revenue += salesInvoiceLineNet(line);
      const lc = lineCost(line.itemId, line.quantity);
      a.estimatedCost += lc.cost;
      if (lc.incomplete) a.costIncomplete = true;
    }
  }

  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted") continue;
    if (period && !isoDateInRange(ret.returnDate, period)) continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    for (const line of ret.lines) {
      const a = bump(line.itemId);
      a.qtyReturned += line.quantity;
      const invLine = inv?.lines.find((l) => l.itemId === line.itemId);
      if (invLine && invLine.quantity > 0) {
        const unitNet = salesInvoiceLineNet(invLine) / invLine.quantity;
        a.revenue -= unitNet * line.quantity;
      }
      if (line.condition === "sellable") {
        const lc = lineCost(line.itemId, line.quantity);
        a.estimatedCost -= lc.cost;
        if (lc.incomplete) a.costIncomplete = true;
      }
    }
  }

  return [...map.values()]
    .map((a) => {
      const item = getItemById(a.itemId);
      const metrics = computeProfitabilityMetrics(a.revenue, a.estimatedCost);
      return {
        itemId: a.itemId,
        itemCode: item?.itemCode ?? a.itemId,
        nameEn: item?.nameEn ?? a.itemId,
        nameAr: item?.nameAr ?? a.itemId,
        qtySold: a.qtySold,
        qtyReturned: a.qtyReturned,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        costIncomplete: a.costIncomplete,
      };
    })
    .sort((x, y) => y.estimatedProfit - x.estimatedProfit);
}

/**
 * Customer profitability (Annex 01 sales-by-customer + profit).
 * Revenue ≠ profit. Outstanding AR is separate from margin metrics.
 */
export function buildProfitByCustomer(
  period?: DateRangeValue,
): ProfitByCustomerRow[] {
  type Acc = {
    customerId: string;
    revenue: number;
    estimatedCost: number;
    costIncomplete: boolean;
  };
  const map = new Map<string, Acc>();

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    let acc = map.get(inv.customerId);
    if (!acc) {
      acc = {
        customerId: inv.customerId,
        revenue: 0,
        estimatedCost: 0,
        costIncomplete: false,
      };
      map.set(inv.customerId, acc);
    }
    acc.revenue += salesInvoiceTotal(inv);
    for (const line of inv.lines) {
      const lc = lineCost(line.itemId, line.quantity);
      acc.estimatedCost += lc.cost;
      if (lc.incomplete) acc.costIncomplete = true;
    }
  }

  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted") continue;
    if (period && !isoDateInRange(ret.returnDate, period)) continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    const customerId = inv?.customerId;
    if (!customerId) continue;
    let acc = map.get(customerId);
    if (!acc) {
      acc = {
        customerId,
        revenue: 0,
        estimatedCost: 0,
        costIncomplete: false,
      };
      map.set(customerId, acc);
    }
    const credit = salesReturnFinancialCredit(ret);
    if (credit) acc.revenue -= Math.abs(credit.amount);
    for (const line of ret.lines) {
      if (line.condition !== "sellable") continue;
      const lc = lineCost(line.itemId, line.quantity);
      acc.estimatedCost -= lc.cost;
      if (lc.incomplete) acc.costIncomplete = true;
    }
  }

  const balances = new Map(
    buildCustomerBalanceRows().map((r) => [r.customerId, r] as const),
  );

  return [...map.values()]
    .map((a) => {
      const c = getCustomerById(a.customerId);
      const bal = balances.get(a.customerId);
      const metrics = computeProfitabilityMetrics(a.revenue, a.estimatedCost);
      return {
        customerId: a.customerId,
        code: c?.code ?? a.customerId,
        nameEn: c?.nameEn ?? a.customerId,
        nameAr: c?.nameAr ?? a.customerId,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        outstandingUsd: bal?.outstandingUsd ?? 0,
        outstandingEgp: bal?.outstandingEgp ?? 0,
        costIncomplete: a.costIncomplete,
      };
    })
    .sort((x, y) => y.estimatedProfit - x.estimatedProfit);
}

/** Annex 02 TA2-PFI-03 — estimate only; never exact lot trace. */
export type SupplierProfitAttributionMethod =
  | "purchase_shipment_link"
  | "primary_item_supplier"
  | "unattributed";

export interface ProfitBySupplierRow {
  supplierId: string;
  code: string;
  nameEn: string;
  nameAr: string;
  revenue: number;
  estimatedCost: number;
  estimatedProfit: number;
  grossMarginPct: number | null;
  markupPct: number | null;
  qtySold: number;
  qtyReturned: number;
  itemCount: number;
  costIncomplete: boolean;
  /** Always false until specific-identification / lot layers exist. */
  isExact: false;
  attributionMethod: SupplierProfitAttributionMethod;
  /** True when posted receipts tie the item to multiple suppliers or multiple active links exist. */
  mixedStock: boolean;
}

function postedShipmentSuppliersForItem(itemId: string): Set<string> {
  const ids = new Set<string>();
  for (const s of listImportShipments()) {
    if (!s.stockPostedAt) continue;
    if (s.lines.some((l) => l.itemId === itemId)) ids.add(s.supplierId);
  }
  return ids;
}

function resolveSupplierForProfitLine(itemId: string): {
  supplierId: string | null;
  attributionMethod: SupplierProfitAttributionMethod;
  mixedStock: boolean;
} {
  const fromShipments = postedShipmentSuppliersForItem(itemId);
  if (fromShipments.size === 1) {
    return {
      supplierId: [...fromShipments][0]!,
      attributionMethod: "purchase_shipment_link",
      mixedStock: false,
    };
  }

  const activeLinks = listLinksForItem(itemId).filter((l) => l.status === "active");
  const mixedFromReceipts = fromShipments.size > 1;
  if (activeLinks.length === 1) {
    return {
      supplierId: activeLinks[0]!.supplierId,
      attributionMethod: "primary_item_supplier",
      mixedStock: mixedFromReceipts,
    };
  }
  if (activeLinks.length > 1) {
    const sorted = [...activeLinks].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    return {
      supplierId: sorted[0]!.supplierId,
      attributionMethod: "primary_item_supplier",
      mixedStock: true,
    };
  }

  return {
    supplierId: null,
    attributionMethod: "unattributed",
    mixedStock: mixedFromReceipts,
  };
}

/**
 * Supplier-associated profit estimate (TA2-PFI-03).
 * Uses posted shipment receipt link when unique; else earliest active item↔supplier link.
 * Not supplier purchase-price ranking; not exact sell-through without lot trace.
 */
export function buildProfitBySupplier(
  period?: DateRangeValue,
): ProfitBySupplierRow[] {
  type Acc = {
    supplierId: string;
    revenue: number;
    estimatedCost: number;
    costIncomplete: boolean;
    qtySold: number;
    qtyReturned: number;
    items: Set<string>;
    attributionMethods: Set<SupplierProfitAttributionMethod>;
    mixedStock: boolean;
  };
  const map = new Map<string, Acc>();

  const bump = (
    itemId: string,
    qty: number,
    revenueDelta: number,
    costDelta: number,
    costIncomplete: boolean,
    returned?: boolean,
  ) => {
    const resolved = resolveSupplierForProfitLine(itemId);
    if (!resolved.supplierId) return;
    let acc = map.get(resolved.supplierId);
    if (!acc) {
      acc = {
        supplierId: resolved.supplierId,
        revenue: 0,
        estimatedCost: 0,
        costIncomplete: false,
        qtySold: 0,
        qtyReturned: 0,
        items: new Set(),
        attributionMethods: new Set(),
        mixedStock: false,
      };
      map.set(resolved.supplierId, acc);
    }
    acc.revenue += revenueDelta;
    acc.estimatedCost += costDelta;
    if (costIncomplete) acc.costIncomplete = true;
    acc.items.add(itemId);
    acc.attributionMethods.add(resolved.attributionMethod);
    if (resolved.mixedStock) acc.mixedStock = true;
    if (returned) acc.qtyReturned += qty;
    else acc.qtySold += qty;
  };

  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    if (period && !isoDateInRange(inv.invoiceDate, period)) continue;
    for (const line of inv.lines) {
      const lc = lineCost(line.itemId, line.quantity);
      bump(
        line.itemId,
        line.quantity,
        salesInvoiceLineNet(line),
        lc.cost,
        lc.incomplete,
      );
    }
  }

  for (const ret of listSalesReturns()) {
    if (ret.status !== "posted") continue;
    if (period && !isoDateInRange(ret.returnDate, period)) continue;
    const inv = getSalesInvoiceById(ret.invoiceId);
    for (const line of ret.lines) {
      const invLine = inv?.lines.find((l) => l.itemId === line.itemId);
      let revenueDelta = 0;
      if (invLine && invLine.quantity > 0) {
        const unitNet = salesInvoiceLineNet(invLine) / invLine.quantity;
        revenueDelta = -unitNet * line.quantity;
      }
      if (line.condition === "sellable") {
        const lc = lineCost(line.itemId, line.quantity);
        bump(
          line.itemId,
          line.quantity,
          revenueDelta,
          -lc.cost,
          lc.incomplete,
          true,
        );
      } else {
        bump(line.itemId, line.quantity, revenueDelta, 0, false, true);
      }
    }
  }

  const pickMethod = (
    methods: Set<SupplierProfitAttributionMethod>,
  ): SupplierProfitAttributionMethod => {
    if (methods.has("purchase_shipment_link")) return "purchase_shipment_link";
    if (methods.has("primary_item_supplier")) return "primary_item_supplier";
    return "primary_item_supplier";
  };

  return [...map.values()]
    .map((a) => {
      const sup = getSupplierById(a.supplierId);
      const metrics = computeProfitabilityMetrics(a.revenue, a.estimatedCost);
      return {
        supplierId: a.supplierId,
        code: sup?.code ?? a.supplierId,
        nameEn: sup?.nameEn ?? a.supplierId,
        nameAr: sup?.nameAr ?? a.supplierId,
        revenue: metrics.revenue,
        estimatedCost: metrics.cogs,
        estimatedProfit: metrics.grossProfit,
        grossMarginPct: metrics.grossMarginPct,
        markupPct: metrics.markupPct,
        qtySold: a.qtySold,
        qtyReturned: a.qtyReturned,
        itemCount: a.items.size,
        costIncomplete: a.costIncomplete,
        isExact: false as const,
        attributionMethod: pickMethod(a.attributionMethods),
        mixedStock: a.mixedStock,
      };
    })
    .sort((x, y) => y.estimatedProfit - x.estimatedProfit);
}
