"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, CalendarRange, LayoutDashboard, PercentCircle, Search, Table2, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect } from "@/components/reports/financial/fin-shared";
import { NewOperationsMenu } from "@/components/reports/sales/sales-report-actions";
import {
  BANNER_LINK_CLASS,
  CurrencyToggle,
  EmptyState,
  ReportHero,
  SalesReportPage,
  SegmentedControl,
  SalespersonSelect,
  WarehouseSelect,
  money,
  periodLabel,
  useCanSeeProfit,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh, type ProfitReportsHubKey } from "@/i18n/profit-reports-hub";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  buildProfitReport,
  profitabilityDashboardHref,
  profitBrandHref,
  profitCategoryHref,
  profitCustomerHref,
  profitItemHref,
  profitPeriodHref,
  profitReportsHref,
  profitSeriesFor,
  supplierProfitOf,
  type BrandProfitRow,
  type CategoryProfitRow,
  type CostGapRow,
  type CustomerProfitRow,
  type InvoiceProfitRow,
  type ItemProfitRow,
  type LossLine,
  type ProfitFact,
  type ProfitSeriesPoint,
  type SalesGranularity,
  type SupplierProfitRow,
  type WarehouseProfitRow,
} from "@/lib/profit-reports-hub";
import { salesInvoiceDetailsHref, supplierDetailsHref } from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { autoGranularity, previousRange, SALES_GRANULARITIES } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  BridgeSkeleton,
  CostGapsCard,
  LossLinesCard,
  MarginByCard,
  ProfitBridgeCard,
  ProfitNotes,
  ProfitRankCard,
  ProfitRestricted,
  ProfitTrendCard,
  SectionSlot,
  brandLabel,
  categoryLabel,
  maskedKpis,
  normalizeSearch,
  pct,
  profitKpis,
  useCanSeeCost,
  useCanSeeSupplierProfit,
  useProfitReportData,
  useWarehouseName,
} from "./profit-report-shared";
import {
  brandProfitColumns,
  categoryProfitColumns,
  costGapColumns,
  customerProfitColumns,
  exportTable,
  factProfitColumns,
  invoiceProfitColumns,
  itemName,
  itemProfitColumns,
  metricExportCols,
  periodColumns,
  supplierProfitColumns,
  totalsExport,
  warehouseProfitColumns,
  type ExportCol,
} from "./profit-report-tables";

type DetailTab = "period" | "item" | "customer" | "category" | "brand" | "warehouse" | "supplier" | "invoice" | "loss" | "gaps";

const TABS: readonly DetailTab[] = ["period", "item", "customer", "category", "brand", "warehouse", "supplier", "invoice", "loss", "gaps"];

/** Profit reports hub — Annex 01 تقارير الأرباح (TA-11-03) + TA2-PFI. */
export function ProfitReportsOverview() {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useProfitReportData();
  const canSeeProfit = useCanSeeProfit();
  const canSeeCost = useCanSeeCost();
  const canSeeSupplier = useCanSeeSupplierProfit();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const warehouseName = useWarehouseName(warehouses);

  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<DetailTab>("period");
  const [search, setSearch] = useState("");

  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined };
  const report = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ from: f.from, to: f.to, ...scope }) : null),
    // Store snapshots: recompute whenever any linked document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const series = useMemo(() => (report ? profitSeriesFor(report, granularity) : []), [report, granularity]);
  const suppliers = useMemo(
    () => (report && canSeeSupplier ? supplierProfitOf(report.facts, report.totals.netSales) : null),
    [report, canSeeSupplier],
  );

  const c = f.currency;
  const q = f.query;
  const t = report?.totals;

  /* Search + rows per tab */
  const tokens = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const match = (hay: string) => tokens.every((tk) => normalizeSearch(hay).includes(tk));
  const periodRows = series.filter((p) => p.invoiceCount > 0 || p.netSales !== 0).filter((p) => match(`${p.key} ${periodLabel(p.key, locale)}`));
  const itemRows = (report?.items ?? []).filter((r) => match(`${r.itemCode} ${r.nameEn} ${r.nameAr}`));
  const customerRows = (report?.customers ?? []).filter((r) => match(`${r.code} ${r.nameEn} ${r.nameAr}`));
  const categoryRows = (report?.categories ?? []).filter((r) => match(`${r.categoryId} ${categoryLabel(locale, r.categoryId)}`));
  const brandRows = (report?.brands ?? []).filter((r) => match(`${r.brandKey} ${brandLabel(locale, r)}`));
  const warehouseRows = (report?.warehouses ?? []).filter((r) => match(`${r.warehouseId} ${warehouseName(r.warehouseId)}`));
  const supplierRows = (suppliers?.rows ?? []).filter((r) => match(`${r.code} ${r.nameEn} ${r.nameAr}`));
  const invoiceRows = (report?.invoices ?? []).filter((r) => match(`${r.number} ${salesCustomerName(r.customerId, locale)}`));
  const lossRows = (report?.lossLines ?? []).filter((r) => match(`${r.invoiceNumber} ${r.itemCode} ${itemName(r.itemId, r.itemCode, locale)} ${salesCustomerName(r.customerId, locale)}`));
  const gapRows = (report?.costGaps ?? []).filter((r) => match(`${r.itemCode} ${r.nameEn} ${r.nameAr}`));

  const hero = (
    <ReportHero
      title={tprh(locale, "prh.title")}
      subtitle={tprh(locale, "prh.tagline")}
      icon={PercentCircle}
      actions={
        <>
          <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
          <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
          <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
          <CurrencyToggle value={c} onChange={f.setCurrency} />
          <Link href={profitabilityDashboardHref(q)} className={BANNER_LINK_CLASS}>
            <LayoutDashboard className="size-3.5" aria-hidden />
            <span className="hidden md:inline">{tprh(locale, "prh.dash.open")}</span>
          </Link>
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report || tabRows().length === 0} compact align="end" /> : null}
          <NewOperationsMenu invoiceInitial={f.warehouseId ? { warehouseId: f.warehouseId } : undefined} />
        </>
      }
      kpis={<FinKpiRow tiles={canSeeProfit ? profitKpis(report, prev, locale, canSeeCost) : maskedKpis(locale)} />}
    />
  );

  function tabRows(): readonly unknown[] {
    switch (tab) {
      case "period":
        return periodRows;
      case "item":
        return itemRows;
      case "customer":
        return customerRows;
      case "category":
        return categoryRows;
      case "brand":
        return brandRows;
      case "warehouse":
        return warehouseRows;
      case "supplier":
        return supplierRows;
      case "invoice":
        return invoiceRows;
      case "loss":
        return lossRows;
      default:
        return gapRows;
    }
  }

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    const metric = metricExportCols(locale, c, canSeeCost);
    const name = (en: string, ar: string) => (locale === "ar" ? ar : en);
    const tables: Record<DetailTab, () => ReturnType<typeof exportTable>> = {
      period: () =>
        exportTable<ProfitSeriesPoint>(periodRows, [
          { key: "period", label: tprh(locale, "prh.col.period"), value: (r) => periodLabel(r.key, locale) },
          { key: "inv", label: tprh(locale, "prh.col.invoices"), align: "end", value: (r) => r.invoiceCount },
          ...(metric as unknown as ExportCol<ProfitSeriesPoint>[]),
        ]),
      item: () =>
        exportTable<ItemProfitRow>(itemRows, [
          { key: "code", label: "#", value: (r) => r.itemCode },
          { key: "item", label: tprh(locale, "prh.col.item"), value: (r) => name(r.nameEn, r.nameAr) },
          { key: "qty", label: tprh(locale, "prh.col.netQty"), align: "end", value: (r) => r.netUnits },
          ...metric,
        ]),
      customer: () =>
        exportTable<CustomerProfitRow>(customerRows, [
          { key: "code", label: "#", value: (r) => r.code },
          { key: "customer", label: tprh(locale, "prh.col.customer"), value: (r) => name(r.nameEn, r.nameAr) },
          { key: "inv", label: tprh(locale, "prh.col.invoices"), align: "end", value: (r) => r.invoiceCount },
          ...metric,
        ]),
      category: () =>
        exportTable<CategoryProfitRow>(categoryRows, [{ key: "cat", label: tprh(locale, "prh.col.category"), value: (r) => categoryLabel(locale, r.categoryId) }, ...metric]),
      brand: () => exportTable<BrandProfitRow>(brandRows, [{ key: "brand", label: tprh(locale, "prh.col.brand"), value: (r) => brandLabel(locale, r) }, ...metric]),
      warehouse: () =>
        exportTable<WarehouseProfitRow>(warehouseRows, [{ key: "wh", label: tprh(locale, "prh.col.warehouse"), value: (r) => warehouseName(r.warehouseId) }, ...metric]),
      supplier: () =>
        exportTable<SupplierProfitRow>(supplierRows, [
          { key: "code", label: "#", value: (r) => r.code },
          { key: "sup", label: tprh(locale, "prh.col.supplier"), value: (r) => name(r.nameEn, r.nameAr) },
          { key: "method", label: tprh(locale, "prh.col.method"), value: (r) => tprh(locale, `prh.sup.method.${r.method}` as ProfitReportsHubKey) },
          ...metric,
        ]),
      invoice: () =>
        exportTable<InvoiceProfitRow>(invoiceRows, [
          { key: "number", label: tprh(locale, "prh.col.invoice"), value: (r) => r.number },
          { key: "date", label: tprh(locale, "prh.col.date"), value: (r) => formatIsoDate(r.date, locale) },
          { key: "customer", label: tprh(locale, "prh.col.customer"), value: (r) => salesCustomerName(r.customerId, locale) },
          ...metric,
        ]),
      loss: () =>
        exportTable<LossLine>(lossRows, [
          { key: "invoice", label: tprh(locale, "prh.col.invoice"), value: (r) => r.invoiceNumber },
          { key: "date", label: tprh(locale, "prh.col.date"), value: (r) => formatIsoDate(r.date, locale) },
          { key: "item", label: tprh(locale, "prh.col.item"), value: (r) => `${itemName(r.itemId, r.itemCode, locale)} (${r.itemCode})` },
          { key: "qty", label: tprh(locale, "prh.col.qty"), align: "end", value: (r) => r.quantity },
          { key: "net", label: tprh(locale, "prh.col.net"), align: "end", value: (r) => money(r.net, c, locale) },
          ...(canSeeCost ? [{ key: "cogs", label: tprh(locale, "prh.col.cogs"), align: "end" as const, value: (r: LossLine) => money(r.cogs, c, locale) }] : []),
          { key: "gp", label: tprh(locale, "prh.col.profit"), align: "end", value: (r) => money(r.profit, c, locale) },
          { key: "margin", label: tprh(locale, "prh.col.margin"), align: "end", value: (r) => pct(r.marginPct, locale) },
        ]),
      gaps: () =>
        exportTable<CostGapRow>(gapRows, [
          { key: "code", label: "#", value: (r) => r.itemCode },
          { key: "item", label: tprh(locale, "prh.col.item"), value: (r) => name(r.nameEn, r.nameAr) },
          { key: "lines", label: tprh(locale, "prh.gaps.lines"), align: "end", value: (r) => r.saleLines },
          { key: "net", label: tprh(locale, "prh.col.net"), align: "end", value: (r) => money(r.netSales, c, locale) },
        ]),
    };
    const table = tables[tab]();
    const tabLabel = tprh(locale, `prh.tab.${tab}` as ProfitReportsHubKey);
    return {
      documentId: `PROFIT-REPORT-${tab.toUpperCase()}-${f.to}`,
      title: tprh(locale, "prh.export.title"),
      kindLabel: tabLabel,
      subtitle: tab === "period" ? `${tabLabel} · ${tprh(locale, `prh.g.${granularity}` as ProfitReportsHubKey)}` : tabLabel,
      locale,
      meta: [
        { label: tprh(locale, "prh.col.period"), value: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}` },
        { label: tprh(locale, "prh.col.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      ...table,
      totals: totalsExport(locale, c, t, canSeeCost),
      notes: tab === "supplier" ? tprh(locale, "prh.sup.note") : tprh(locale, "prh.note.estimate"),
      fileStem: `profit-report-${tab}-${f.from}-${f.to}`,
    };
  }

  if (ready && !canSeeProfit) {
    return (
      <SalesReportPage>
        {hero}
        <ProfitRestricted />
      </SalesReportPage>
    );
  }

  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;
  const footerLabel = tprh(locale, "prh.total");
  const totalCells = t
    ? {
        net: <span dir="ltr">{money(t.netSales, c, locale)}</span>,
        ...(canSeeCost ? { cogs: <span dir="ltr">{t.cogs == null ? "—" : money(t.cogs, c, locale)}</span> } : {}),
        gp: <span dir="ltr">{t.grossProfit == null ? "—" : money(t.grossProfit, c, locale)}</span>,
        margin: <span dir="ltr">{pct(t.grossMarginPct, locale)}</span>,
        markup: <span dir="ltr">{pct(t.markupPct, locale)}</span>,
      }
    : {};
  // Footer totals only make sense when the table is the full, unfiltered set.
  const footer = tokens.length === 0 && t ? { label: footerLabel, cells: totalCells } : undefined;

  const tabLabel = (id: DetailTab) => {
    const base = tprh(locale, `prh.tab.${id}` as ProfitReportsHubKey);
    if (id === "loss") return `${base} (${formatCount(report?.lossLines.length ?? 0, locale)})`;
    if (id === "gaps") return `${base} (${formatCount(report?.costGaps.length ?? 0, locale)})`;
    if (id === "supplier") return `${base} (${formatCount(suppliers?.rows.length ?? 0, locale)})`;
    return base;
  };

  return (
    <SalesReportPage>
      {hero}

      {report ? <ProfitNotes report={report} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <ProfitTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={SALES_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            onOpen={(key) => router.push(profitPeriodHref(key, q))}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          {report ? <ProfitBridgeCard totals={report.totals} net={report.net} currency={c} canSeeCost={canSeeCost} /> : <BridgeSkeleton />}
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <SectionSlot>
          <MarginByCard report={report} query={q} warehouseName={warehouseName} />
        </SectionSlot>
        <SectionSlot>
          <ProfitRankCard
            title={tprh(locale, "prh.rank.items")}
            icon={Boxes}
            currency={c}
            rows={(report?.items ?? []).map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, sub: r.itemCode, href: profitItemHref(r.itemId, q) }))}
          />
        </SectionSlot>
        <SectionSlot>
          <ProfitRankCard
            title={tprh(locale, "prh.rank.customers")}
            icon={Users}
            currency={c}
            rows={(report?.customers ?? []).map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, href: profitCustomerHref(r.customerId, q) }))}
          />
        </SectionSlot>
      </div>

      <div className="relative z-[1] grid min-w-0 gap-3 md:grid-cols-2">
        <SectionSlot>
          <LossLinesCard lines={report?.lossLines ?? []} currency={c} />
        </SectionSlot>
        <SectionSlot>
          <CostGapsCard gaps={report?.costGaps ?? []} currency={c} itemHref={(id) => profitItemHref(id, q)} />
        </SectionSlot>
      </div>

      <DashboardCard
        title={tprh(locale, "prh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <label className="relative min-w-0 basis-full sm:basis-auto">
              <span className="sr-only">{tprh(locale, "prh.search")}</span>
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tprh(locale, "prh.search")}
                className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
              />
            </label>
            <SegmentedControl<DetailTab> value={tab} onChange={setTab} label={tprh(locale, "prh.table.title")} options={TABS.filter((id) => id !== "supplier" || canSeeSupplier).map((id) => ({ id, label: tabLabel(id) }))} />
          </div>
        }
      >
        {tab === "period" ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
              <CalendarRange className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
              <SegmentedControl
                value={granularity}
                onChange={(g) => setGState({ key: rangeKey, g })}
                label={tprh(locale, "prh.col.period")}
                options={SALES_GRANULARITIES.map((g) => ({ id: g, label: tprh(locale, `prh.g.${g}` as ProfitReportsHubKey) }))}
              />
            </div>
            <FinTable<ProfitSeriesPoint>
              rows={periodRows}
              columns={periodColumns(locale, c, canSeeCost)}
              rowKey={(r) => r.key}
              rowHref={(r) => profitPeriodHref(r.key, q)}
              rowLabel={(r) => periodLabel(r.key, locale)}
              empty={empty}
              minWidth={760}
              footer={footer ? { label: footerLabel, cells: { inv: formatCount(t?.invoiceCount ?? 0, locale), ...totalCells } } : undefined}
            />
          </>
        ) : tab === "item" ? (
          <FinTable<ItemProfitRow>
            rows={itemRows}
            columns={itemProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => profitItemHref(r.itemId, q)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={1040}
            footer={footer}
          />
        ) : tab === "customer" ? (
          <FinTable<CustomerProfitRow>
            rows={customerRows}
            columns={customerProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => profitCustomerHref(r.customerId, q)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={900}
            footer={footer}
          />
        ) : tab === "category" ? (
          <FinTable<CategoryProfitRow>
            rows={categoryRows}
            columns={categoryProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.categoryId}
            rowHref={(r) => profitCategoryHref(r.categoryId, q)}
            rowLabel={(r) => categoryLabel(locale, r.categoryId)}
            empty={empty}
            minWidth={820}
            footer={footer}
          />
        ) : tab === "brand" ? (
          <FinTable<BrandProfitRow>
            rows={brandRows}
            columns={brandProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.brandKey}
            rowHref={(r) => profitBrandHref(r.brandKey, q)}
            rowLabel={(r) => brandLabel(locale, r)}
            empty={empty}
            minWidth={820}
            footer={footer}
          />
        ) : tab === "warehouse" ? (
          <FinTable<WarehouseProfitRow>
            rows={warehouseRows}
            columns={warehouseProfitColumns(locale, c, canSeeCost, warehouseName)}
            rowKey={(r) => r.warehouseId}
            rowHref={(r) => profitReportsHref({ ...q, warehouseId: r.warehouseId })}
            rowLabel={(r) => warehouseName(r.warehouseId)}
            empty={empty}
            minWidth={820}
            footer={footer}
          />
        ) : tab === "supplier" && canSeeSupplier ? (
          <>
            <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
              {tprh(locale, "prh.sup.note")}
              {suppliers && suppliers.unattributedItems > 0 ? (
                <>
                  {" · "}
                  {tprh(locale, "prh.sup.unattributed")}: <span dir="ltr">{money(suppliers.unattributedNetSales, c, locale)}</span>
                </>
              ) : null}
            </p>
            <FinTable<SupplierProfitRow>
              rows={supplierRows}
              columns={supplierProfitColumns(locale, c, canSeeCost)}
              rowKey={(r) => r.supplierId}
              rowHref={(r) => supplierDetailsHref(r.supplierId)}
              rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
              empty={empty}
              minWidth={960}
            />
          </>
        ) : tab === "invoice" ? (
          <FinTable<InvoiceProfitRow>
            rows={invoiceRows}
            columns={invoiceProfitColumns(locale, c, canSeeCost, { showCustomer: true })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={960}
          />
        ) : tab === "loss" ? (
          <FinTable<ProfitFact>
            rows={lossRows}
            columns={factProfitColumns(locale, c, canSeeCost, { showItem: true, showCustomer: true })}
            rowKey={(r) => r.id}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => `${r.invoiceNumber} · ${r.itemCode}`}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.loss.empty")} />}
            minWidth={1040}
          />
        ) : (
          <FinTable<CostGapRow>
            rows={gapRows}
            columns={costGapColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => profitItemHref(r.itemId, q)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.gaps.empty")} />}
            minWidth={860}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
