"use client";

import { Wrench } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import type { FinColumn } from "@/components/reports/financial/fin-shared";
import { money, periodLabel, periodSpan } from "@/components/reports/sales/sales-report-shared";
import { tprh, type ProfitReportsHubKey } from "@/i18n/profit-reports-hub";
import type { DocumentTableColumn, DocumentTableRow } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import type {
  BrandProfitRow,
  CategoryProfitRow,
  CostGapRow,
  CustomerProfitRow,
  InvoiceProfitRow,
  ItemProfitRow,
  ProfitFact,
  ProfitSeriesPoint,
  ProfitTotals,
  ReportCurrency,
  SupplierProfitRow,
  WarehouseProfitRow,
} from "@/lib/profit-reports-hub";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import type { Locale } from "@/types/i18n";

import {
  BasisBadge,
  FixCostButton,
  PctCell,
  ProfitAmount,
  SignedAmount,
  brandLabel,
  categoryLabel,
  pct,
} from "./profit-report-shared";

/* ─────────────────────────── Cells ─────────────────────────── */

function NameCode({ name, code }: { name: string; code: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate font-bold text-[var(--am-text-primary)]">{name}</span>
      <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
        {code}
      </span>
    </span>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <span className="font-bold text-[var(--am-text-primary)]">{children}</span>;
}

export function itemName(itemId: string, fallback: string, locale: Locale): string {
  const item = getItemById(itemId);
  return item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : fallback;
}

/* ─────────────────────────── Shared metric columns ─────────────────────────── */

/** Net sales → COGS → gross profit → margin → markup (TA2-PFI-01-05). */
export function metricColumns<T extends ProfitTotals & { salesSharePct?: number }>(
  locale: Locale,
  c: ReportCurrency,
  canSeeCost: boolean,
  opts: { share?: boolean } = {},
): FinColumn<T>[] {
  return [
    { id: "net", header: tprh(locale, "prh.col.net"), align: "end", render: (r) => <SignedAmount value={r.netSales} currency={c} strong /> },
    ...(canSeeCost
      ? [{ id: "cogs", header: tprh(locale, "prh.col.cogs"), align: "end" as const, render: (r: T) => <SignedAmount value={r.cogs} currency={c} /> }]
      : []),
    { id: "gp", header: tprh(locale, "prh.col.profit"), align: "end", mobile: "value", render: (r) => <ProfitAmount row={r} currency={c} /> },
    { id: "margin", header: tprh(locale, "prh.col.margin"), align: "end", render: (r) => <PctCell value={r.grossMarginPct} /> },
    { id: "markup", header: tprh(locale, "prh.col.markup"), align: "end", render: (r) => <PctCell value={r.markupPct} /> },
    ...(opts.share
      ? [
          {
            id: "share",
            header: tprh(locale, "prh.col.share"),
            align: "end" as const,
            render: (r: T) => (
              <span dir="ltr" className="tabular-nums">
                {formatShare(r.salesSharePct ?? 0, locale)}
              </span>
            ),
          },
        ]
      : []),
  ];
}

/* ─────────────────────────── Dimension columns ─────────────────────────── */

export function periodColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<ProfitSeriesPoint>[] {
  return [
    {
      id: "period",
      header: tprh(locale, "prh.col.period"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <Strong>{periodLabel(r.key, locale)}</Strong>
          {periodSpan(r.key, locale) ? <span className="text-[11px] text-[var(--am-text-muted)]">{periodSpan(r.key, locale)}</span> : null}
        </span>
      ),
    },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoiceCount, locale) },
    { id: "net", header: tprh(locale, "prh.col.net"), align: "end", render: (r) => <SignedAmount value={r.netSales} currency={c} strong /> },
    ...(canSeeCost
      ? [{ id: "cogs", header: tprh(locale, "prh.col.cogs"), align: "end" as const, render: (r: ProfitSeriesPoint) => <SignedAmount value={r.cogs} currency={c} /> }]
      : []),
    {
      id: "gp",
      header: tprh(locale, "prh.col.profit"),
      align: "end",
      mobile: "value",
      render: (r) => <ProfitAmount row={{ grossProfit: r.grossProfit, costIncomplete: r.costIncomplete, costedNetSales: 0 }} currency={c} />,
    },
    { id: "margin", header: tprh(locale, "prh.col.margin"), align: "end", render: (r) => <PctCell value={r.grossMarginPct} /> },
    { id: "markup", header: tprh(locale, "prh.col.markup"), align: "end", render: (r) => <PctCell value={r.markupPct} /> },
  ];
}

export function itemProfitColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<ItemProfitRow>[] {
  return [
    { id: "item", header: tprh(locale, "prh.col.item"), mobile: "title", render: (r) => <NameCode name={locale === "ar" ? r.nameAr : r.nameEn} code={r.itemCode} /> },
    ...(canSeeCost ? [{ id: "basis", header: tprh(locale, "prh.col.basis"), render: (r: ItemProfitRow) => <BasisBadge basis={r.costBasis} /> }] : []),
    { id: "qty", header: tprh(locale, "prh.col.netQty"), align: "end", render: (r) => formatCount(r.netUnits, locale) },
    ...metricColumns<ItemProfitRow>(locale, c, canSeeCost, { share: true }),
    ...(canSeeCost
      ? [
          {
            id: "fix",
            header: tprh(locale, "prh.col.actions"),
            align: "end" as const,
            render: (r: ItemProfitRow) => (r.costBasis === "missing" && getItemById(r.itemId) ? <FixCostButton itemId={r.itemId} compact /> : null),
          },
        ]
      : []),
  ];
}

export function customerProfitColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<CustomerProfitRow>[] {
  return [
    { id: "customer", header: tprh(locale, "prh.col.customer"), mobile: "title", render: (r) => <NameCode name={locale === "ar" ? r.nameAr : r.nameEn} code={r.code} /> },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoiceCount, locale) },
    ...metricColumns<CustomerProfitRow>(locale, c, canSeeCost, { share: true }),
  ];
}

export function categoryProfitColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<CategoryProfitRow>[] {
  return [
    { id: "cat", header: tprh(locale, "prh.col.category"), mobile: "title", render: (r) => <Strong>{categoryLabel(locale, r.categoryId)}</Strong> },
    { id: "items", header: tprh(locale, "prh.kpi.items"), align: "end", render: (r) => formatCount(r.itemCount, locale) },
    ...metricColumns<CategoryProfitRow>(locale, c, canSeeCost, { share: true }),
  ];
}

export function brandProfitColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<BrandProfitRow>[] {
  return [
    { id: "brand", header: tprh(locale, "prh.col.brand"), mobile: "title", render: (r) => <Strong>{brandLabel(locale, r)}</Strong> },
    { id: "items", header: tprh(locale, "prh.kpi.items"), align: "end", render: (r) => formatCount(r.itemCount, locale) },
    ...metricColumns<BrandProfitRow>(locale, c, canSeeCost, { share: true }),
  ];
}

export function warehouseProfitColumns(
  locale: Locale,
  c: ReportCurrency,
  canSeeCost: boolean,
  warehouseName: (id: string) => string,
): FinColumn<WarehouseProfitRow>[] {
  return [
    { id: "wh", header: tprh(locale, "prh.col.warehouse"), mobile: "title", render: (r) => <Strong>{warehouseName(r.warehouseId)}</Strong> },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoiceCount, locale) },
    ...metricColumns<WarehouseProfitRow>(locale, c, canSeeCost, { share: true }),
  ];
}

export function supplierProfitColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<SupplierProfitRow>[] {
  return [
    { id: "sup", header: tprh(locale, "prh.col.supplier"), mobile: "title", render: (r) => <NameCode name={locale === "ar" ? r.nameAr : r.nameEn} code={r.code} /> },
    {
      id: "method",
      header: tprh(locale, "prh.col.method"),
      render: (r) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          <StatusBadge label={tprh(locale, `prh.sup.method.${r.method}` as ProfitReportsHubKey)} tone={r.method === "shipment_link" ? "inTransit" : "pending"} />
          {r.mixedStock ? <StatusBadge label={tprh(locale, "prh.sup.mixed")} tone="low" /> : null}
        </span>
      ),
    },
    { id: "items", header: tprh(locale, "prh.kpi.items"), align: "end", render: (r) => formatCount(r.itemCount, locale) },
    ...metricColumns<SupplierProfitRow>(locale, c, canSeeCost),
  ];
}

export function invoiceProfitColumns(
  locale: Locale,
  c: ReportCurrency,
  canSeeCost: boolean,
  opts: { showCustomer: boolean },
): FinColumn<InvoiceProfitRow>[] {
  return [
    {
      id: "number",
      header: tprh(locale, "prh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    ...(opts.showCustomer
      ? [{ id: "customer", header: tprh(locale, "prh.col.customer"), render: (r: InvoiceProfitRow) => <span className="truncate">{salesCustomerName(r.customerId, locale)}</span> }]
      : []),
    { id: "qty", header: tprh(locale, "prh.col.qty"), align: "end", render: (r) => formatCount(r.unitsSold, locale) },
    ...metricColumns<InvoiceProfitRow>(locale, c, canSeeCost),
  ];
}

/** One sale / return line with its own profit (TA2-PFI-01-06 drill-down). */
export function factProfitColumns(
  locale: Locale,
  c: ReportCurrency,
  canSeeCost: boolean,
  opts: { showItem: boolean; showCustomer: boolean },
): FinColumn<ProfitFact>[] {
  return [
    {
      id: "doc",
      header: tprh(locale, "prh.col.invoice"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
            {r.kind === "return" ? r.returnNumber : r.invoiceNumber}
          </span>
          {r.kind === "return" ? (
            <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
              {r.invoiceNumber}
            </span>
          ) : null}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    ...(opts.showItem
      ? [{ id: "item", header: tprh(locale, "prh.col.item"), render: (r: ProfitFact) => <NameCode name={itemName(r.itemId, r.itemCode, locale)} code={r.itemCode} /> }]
      : []),
    ...(opts.showCustomer
      ? [{ id: "customer", header: tprh(locale, "prh.col.customer"), render: (r: ProfitFact) => <span className="truncate">{salesCustomerName(r.customerId, locale)}</span> }]
      : []),
    {
      id: "qty",
      header: tprh(locale, "prh.col.qty"),
      align: "end",
      render: (r) => (
        <span className="inline-flex items-center gap-1.5">
          {r.kind === "return" && r.condition ? (
            <span className="text-[10.5px] text-[var(--am-text-muted)]">{tprh(locale, `prh.cond.${r.condition}` as ProfitReportsHubKey)}</span>
          ) : null}
          {formatCount(r.kind === "return" ? -r.quantity : r.quantity, locale)}
        </span>
      ),
    },
    {
      id: "price",
      header: tprh(locale, "prh.col.price"),
      align: "end",
      render: (r) => (r.quantity > 0 ? <span dir="ltr">{money(Math.abs(r.net) / r.quantity, c, locale)}</span> : "—"),
    },
    { id: "net", header: tprh(locale, "prh.col.net"), align: "end", render: (r) => <SignedAmount value={r.net} currency={c} strong /> },
    ...(canSeeCost
      ? [{ id: "cogs", header: tprh(locale, "prh.col.cogs"), align: "end" as const, render: (r: ProfitFact) => <SignedAmount value={r.cogs} currency={c} /> }]
      : []),
    {
      id: "gp",
      header: tprh(locale, "prh.col.profit"),
      align: "end",
      mobile: "value",
      render: (r) => <ProfitAmount row={{ grossProfit: r.profit, costIncomplete: r.cogs == null, costedNetSales: 0 }} currency={c} />,
    },
    {
      id: "margin",
      header: tprh(locale, "prh.col.margin"),
      align: "end",
      render: (r) => <PctCell value={r.profit != null && r.net !== 0 ? (r.profit / r.net) * 100 : null} />,
    },
  ];
}

export function costGapColumns(locale: Locale, c: ReportCurrency, canSeeCost: boolean): FinColumn<CostGapRow>[] {
  return [
    { id: "item", header: tprh(locale, "prh.col.item"), mobile: "title", render: (r) => <NameCode name={locale === "ar" ? r.nameAr : r.nameEn} code={r.itemCode} /> },
    { id: "lines", header: tprh(locale, "prh.gaps.lines"), align: "end", render: (r) => formatCount(r.saleLines, locale) },
    { id: "inv", header: tprh(locale, "prh.col.invoices"), align: "end", render: (r) => formatCount(r.invoices, locale) },
    { id: "qty", header: tprh(locale, "prh.col.netQty"), align: "end", render: (r) => formatCount(r.units, locale) },
    { id: "net", header: tprh(locale, "prh.col.net"), align: "end", mobile: "value", render: (r) => <SignedAmount value={r.netSales} currency={c} strong /> },
    { id: "last", header: tprh(locale, "prh.col.lastSale"), render: (r) => (r.lastSale ? formatIsoDate(r.lastSale, locale) : "—") },
    ...(canSeeCost
      ? [
          {
            id: "fix",
            header: tprh(locale, "prh.col.actions"),
            align: "end" as const,
            render: (r: CostGapRow) =>
              r.exists ? (
                <FixCostButton itemId={r.itemId} compact />
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--am-text-muted)]">
                  <Wrench className="size-3" aria-hidden />
                  {tprh(locale, "prh.gaps.deleted")}
                </span>
              ),
          },
        ]
      : []),
  ];
}

/* ─────────────────────────── Export ─────────────────────────── */

export interface ExportCol<T> {
  key: string;
  label: string;
  align?: "start" | "end";
  value: (row: T) => string | number | null;
}

export function exportTable<T>(rows: readonly T[], cols: readonly ExportCol<T>[]): { columns: DocumentTableColumn[]; rows: DocumentTableRow[] } {
  return {
    columns: cols.map((c) => ({ key: c.key, label: c.label, align: c.align })),
    rows: rows.map((r) => ({ cells: Object.fromEntries(cols.map((c) => [c.key, c.value(r)])) })),
  };
}

/** Metric export columns — COGS omitted for restricted roles (TA2-CVP-02-03). */
export function metricExportCols<T extends ProfitTotals>(locale: Locale, c: ReportCurrency, canSeeCost: boolean): ExportCol<T>[] {
  return [
    { key: "net", label: tprh(locale, "prh.col.net"), align: "end", value: (r) => money(r.netSales, c, locale) },
    ...(canSeeCost
      ? [{ key: "cogs", label: tprh(locale, "prh.col.cogs"), align: "end" as const, value: (r: T) => (r.cogs == null ? "—" : money(r.cogs, c, locale)) }]
      : []),
    { key: "gp", label: tprh(locale, "prh.col.profit"), align: "end", value: (r) => (r.grossProfit == null ? "—" : money(r.grossProfit, c, locale)) },
    { key: "margin", label: tprh(locale, "prh.col.margin"), align: "end", value: (r) => pct(r.grossMarginPct, locale) },
    { key: "markup", label: tprh(locale, "prh.col.markup"), align: "end", value: (r) => pct(r.markupPct, locale) },
  ];
}

export function totalsExport(locale: Locale, c: ReportCurrency, t: ProfitTotals, canSeeCost: boolean) {
  return [
    { label: tprh(locale, "prh.kpi.netSales"), value: money(t.netSales, c, locale) },
    ...(canSeeCost ? [{ label: tprh(locale, "prh.kpi.cogs"), value: t.cogs == null ? tprh(locale, "prh.kpi.costIncomplete") : money(t.cogs, c, locale) }] : []),
    { label: tprh(locale, "prh.kpi.profit"), value: t.grossProfit == null ? tprh(locale, "prh.kpi.costIncomplete") : money(t.grossProfit, c, locale) },
    { label: tprh(locale, "prh.kpi.margin"), value: pct(t.grossMarginPct, locale) },
    { label: tprh(locale, "prh.kpi.markup"), value: pct(t.markupPct, locale) },
    { label: tprh(locale, "prh.kpi.net"), value: tprh(locale, "prh.bridge.unavailable") },
  ];
}
