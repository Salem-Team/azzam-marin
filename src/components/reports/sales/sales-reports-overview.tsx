"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  BarChart3,
  Boxes,
  CalendarRange,
  Package,
  PercentCircle,
  ReceiptText,
  Search,
  Table2,
  TrendingUp,
  Undo2,
  Users,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinColumn, type FinKpi } from "@/components/reports/financial/fin-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tsrh } from "@/i18n/sales-reports-hub";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import { salesReportCustomerHref, salesReportItemHref, salesReportPeriodHref, salesReportsHref } from "@/lib/record-routes";
import {
  autoGranularity,
  buildSalesReport,
  changePct,
  previousRange,
  SALES_GRANULARITIES,
  salesSeriesFor,
  type CustomerSalesRow,
  type ItemSalesRow,
  type SalesGranularity,
  type SalesReport,
  type SalesSeriesPoint,
  type WarehouseSalesRow,
} from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

import {
  CurrencyToggle,
  DeltaChip,
  EmptyState,
  NetSalesBridgeCard,
  PaymentMixCard,
  RankedListCard,
  ReportHero,
  ReportNotes,
  SalesReportPage,
  SalesTrendCard,
  SegmentedControl,
  SalespersonSelect,
  WarehouseSelect,
  money,
  moneyCompact,
  periodLabel,
  periodSpan,
  useCanSeeProfit,
  useReportFilters,
  useSalesReportData,
} from "./sales-report-shared";
import { DraftInvoicesTable, NewOperationsMenu } from "./sales-report-actions";
import { customerColumns, customerLabel, itemColumns, ShareCell } from "./sales-report-tables";
import { draftsNotExportedTitle } from "@/i18n/ui-reasons";

type DetailTab = "period" | "customer" | "item" | "warehouse" | "drafts";

function normalize(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

const customerName = customerLabel;

/* ─────────────────────────── KPIs ─────────────────────────── */

export function salesKpis(
  report: SalesReport | null,
  prev: SalesReport | null,
  locale: Locale,
  canSeeProfit: boolean,
): FinKpi[] {
  const t = report?.totals;
  const c = report?.filters.currency ?? "EGP";
  const p = prev?.totals;
  const m = (v: number) => money(v, c, locale);
  const dash = "—";
  const profitValue = !t ? dash : !canSeeProfit ? tsrh(locale, "srh.masked") : t.grossProfit == null ? dash : m(t.grossProfit);
  const profitFoot = !t || !canSeeProfit
    ? ""
    : t.costIncomplete
      ? tsrh(locale, "srh.kpi.costIncomplete")
      : t.grossProfit == null
        ? ""
        : `${tsrh(locale, "srh.kpi.margin")} ${t.grossMarginPct == null ? dash : formatShare(t.grossMarginPct, locale)} · ${tsrh(locale, "srh.kpi.markup")} ${t.markupPct == null ? dash : formatShare(t.markupPct, locale)}`;
  return [
    {
      id: "net",
      icon: TrendingUp,
      tone: "blue",
      label: tsrh(locale, "srh.kpi.netSales"),
      value: t ? m(t.netSales) : dash,
      footer: tsrh(locale, "srh.kpi.netSalesFoot"),
      footerEnd: t && p ? <DeltaChip value={changePct(t.netSales, p.netSales)} /> : undefined,
    },
    {
      id: "gross",
      icon: BarChart3,
      tone: "purple",
      label: tsrh(locale, "srh.kpi.gross"),
      value: t ? m(t.gross) : dash,
      footer: t ? `${tsrh(locale, "srh.kpi.discounts")}: ${m(t.discounts)} (${formatShare(t.discountPct, locale)})` : "",
    },
    {
      id: "returns",
      icon: Undo2,
      tone: "orange",
      label: tsrh(locale, "srh.kpi.returns"),
      value: t ? m(t.returns) : dash,
      footer: t ? `${formatCount(t.returnDocCount, locale)} ${tsrh(locale, "srh.kpi.returnDocs")} · ${formatShare(t.returnRatePct, locale)} ${tsrh(locale, "srh.kpi.returnRate")}` : "",
    },
    {
      id: "invoices",
      icon: ReceiptText,
      tone: "purple",
      label: tsrh(locale, "srh.kpi.invoices"),
      value: t ? formatCount(t.invoiceCount, locale) : dash,
      footer: t ? `${tsrh(locale, "srh.kpi.avg")}: ${m(t.avgInvoice)}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.invoiceCount, p.invoiceCount)} /> : undefined,
    },
    {
      id: "units",
      icon: Package,
      tone: "green",
      label: tsrh(locale, "srh.kpi.units"),
      value: t ? formatCount(t.netUnits, locale) : dash,
      footer: t ? `${formatCount(t.itemCount, locale)} ${tsrh(locale, "srh.kpi.items")} · ${formatCount(t.customerCount, locale)} ${tsrh(locale, "srh.kpi.customers")}` : "",
    },
    {
      id: "profit",
      icon: PercentCircle,
      tone: t?.grossProfit != null && t.grossProfit < 0 ? "red" : "green",
      label: tsrh(locale, "srh.kpi.profit"),
      value: profitValue,
      footer: profitFoot,
    },
  ];
}

/* ─────────────────────────── Page ─────────────────────────── */

export function SalesReportsOverview() {
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useSalesReportData();
  const canSeeProfit = useCanSeeProfit();
  const f = useReportFilters();
  const warehouses = useWarehouses();

  const rangeKey = `${f.from}|${f.to}`;
  const [granularityState, setGranularityState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = granularityState?.key === rangeKey ? granularityState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<DetailTab>("period");
  const [search, setSearch] = useState("");

  const report = useMemo(
    () => (ready ? buildSalesReport({ from: f.from, to: f.to, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined }) : null),
    // Store snapshots: recompute whenever any linked document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(() => {
    if (!ready) return null;
    const r = previousRange(f.from, f.to);
    return buildSalesReport({ ...r, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, f.from, f.to, f.currency, f.warehouseId, token]);
  const series = useMemo(() => (report ? salesSeriesFor(report, granularity) : []), [report, granularity]);

  const kpis = salesKpis(report, prev, locale, canSeeProfit);
  const c = f.currency;
  const q = f.query;
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };

  const tokens = normalize(search).split(/\s+/).filter(Boolean);
  const match = (hay: string) => tokens.every((tk) => normalize(hay).includes(tk));

  const periodRows = series.filter((p) => p.invoiceCount > 0 || p.returns !== 0).filter((p) => match(`${p.key} ${periodLabel(p.key, locale)}`));
  const customerRows = (report?.customers ?? []).filter((r) => match(`${r.code} ${r.nameEn} ${r.nameAr}`));
  const itemRows = (report?.items ?? []).filter((r) => match(`${r.itemCode} ${r.nameEn} ${r.nameAr}`));
  const warehouseRows = (report?.warehouses ?? []).filter((r) => match(`${warehouseName(r.warehouseId)} ${r.warehouseId}`));

  const totals = report?.totals;
  const sumNet = (rows: readonly { netSales: number }[]) => rows.reduce((s, r) => s + r.netSales, 0);

  /* Columns */
  const periodCols: FinColumn<SalesSeriesPoint>[] = [
    {
      id: "period",
      header: tsrh(locale, "srh.col.period"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-bold text-[var(--am-text-primary)]">{periodLabel(r.key, locale)}</span>
          {periodSpan(r.key, locale) ? <span className="text-[11px] text-[var(--am-text-muted)]">{periodSpan(r.key, locale)}</span> : null}
        </span>
      ),
    },
    { id: "inv", header: tsrh(locale, "srh.col.invoices"), align: "end", render: (r) => formatCount(r.invoiceCount, locale) },
    { id: "gross", header: tsrh(locale, "srh.col.gross"), align: "end", render: (r) => <span dir="ltr">{money(r.gross, c, locale)}</span> },
    { id: "disc", header: tsrh(locale, "srh.col.discounts"), align: "end", render: (r) => <span dir="ltr">{money(r.discounts, c, locale)}</span> },
    { id: "ret", header: tsrh(locale, "srh.col.returns"), align: "end", render: (r) => <span dir="ltr" className={r.returns > 0 ? "text-[var(--am-danger-600)]" : undefined}>{money(r.returns, c, locale)}</span> },
    { id: "units", header: tsrh(locale, "srh.col.units"), align: "end", render: (r) => formatCount(r.netUnits, locale) },
    { id: "net", header: tsrh(locale, "srh.col.net"), align: "end", mobile: "value", render: (r) => <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">{money(r.netSales, c, locale)}</span> },
  ];

  const customerCols = customerColumns(locale, c, canSeeProfit);
  const itemCols = itemColumns(locale, c, canSeeProfit);

  const warehouseCols: FinColumn<WarehouseSalesRow>[] = [
    { id: "wh", header: tsrh(locale, "srh.col.warehouse"), mobile: "title", render: (r) => <span className="font-bold text-[var(--am-text-primary)]">{warehouseName(r.warehouseId)}</span> },
    { id: "inv", header: tsrh(locale, "srh.col.invoices"), align: "end", render: (r) => formatCount(r.invoices, locale) },
    { id: "units", header: tsrh(locale, "srh.col.units"), align: "end", render: (r) => formatCount(r.netUnits, locale) },
    { id: "net", header: tsrh(locale, "srh.col.net"), align: "end", mobile: "value", render: (r) => <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">{money(r.netSales, c, locale)}</span> },
    { id: "share", header: tsrh(locale, "srh.col.share"), align: "end", render: (r) => <ShareCell value={r.sharePct} /> },
  ];

  const empty = <EmptyState icon={Table2} message={tsrh(locale, "srh.empty")} />;
  const footerLabel = tsrh(locale, "srh.total");

  /* Export — current tab, current filters. */
  function getExportModel(): DocumentExportModel | null {
    if (!report || !totals) return null;
    const meta = [
      { label: tsrh(locale, "srh.period"), value: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}` },
      { label: tsrh(locale, "srh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tsrh(locale, "srh.allWarehouses") },
      { label: tsrh(locale, "srh.currency"), value: c },
    ];
    const totalsMeta = [
      { label: tsrh(locale, "srh.kpi.gross"), value: money(totals.gross, c, locale) },
      { label: tsrh(locale, "srh.kpi.discounts"), value: money(totals.discounts, c, locale) },
      { label: tsrh(locale, "srh.kpi.returns"), value: money(totals.returns, c, locale) },
      { label: tsrh(locale, "srh.kpi.netSales"), value: money(totals.netSales, c, locale) },
    ];
    const base = {
      documentId: `SALES-REPORT-${tab.toUpperCase()}-${f.to}`,
      title: tsrh(locale, "srh.export.title"),
      kindLabel: tsrh(locale, `srh.tab.${tab}`),
      subtitle: tsrh(locale, `srh.tab.${tab}`),
      locale,
      meta,
      totals: totalsMeta,
      fileStem: `sales-report-${tab}-${f.from}-${f.to}`,
    };
    if (tab === "period") {
      return {
        ...base,
        subtitle: `${tsrh(locale, "srh.tab.period")} · ${tsrh(locale, `srh.g.${granularity}`)}`,
        columns: [
          { key: "period", label: tsrh(locale, "srh.col.period") },
          { key: "inv", label: tsrh(locale, "srh.col.invoices"), align: "end" },
          { key: "gross", label: tsrh(locale, "srh.col.gross"), align: "end" },
          { key: "disc", label: tsrh(locale, "srh.col.discounts"), align: "end" },
          { key: "ret", label: tsrh(locale, "srh.col.returns"), align: "end" },
          { key: "units", label: tsrh(locale, "srh.col.units"), align: "end" },
          { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
        ],
        rows: periodRows.map((r) => ({
          cells: {
            period: periodLabel(r.key, locale),
            inv: r.invoiceCount,
            gross: money(r.gross, c, locale),
            disc: money(r.discounts, c, locale),
            ret: money(r.returns, c, locale),
            units: r.netUnits,
            net: money(r.netSales, c, locale),
          },
        })),
      };
    }
    if (tab === "customer") {
      return {
        ...base,
        columns: [
          { key: "code", label: "#" },
          { key: "customer", label: tsrh(locale, "srh.col.customer") },
          { key: "inv", label: tsrh(locale, "srh.col.invoices"), align: "end" },
          { key: "gross", label: tsrh(locale, "srh.col.gross"), align: "end" },
          { key: "disc", label: tsrh(locale, "srh.col.discounts"), align: "end" },
          { key: "ret", label: tsrh(locale, "srh.col.returns"), align: "end" },
          { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
          { key: "share", label: tsrh(locale, "srh.col.share"), align: "end" },
        ],
        rows: customerRows.map((r) => ({
          cells: {
            code: r.code,
            customer: customerName(r, locale),
            inv: r.invoices,
            gross: money(r.gross, c, locale),
            disc: money(r.discounts, c, locale),
            ret: money(r.returns, c, locale),
            net: money(r.netSales, c, locale),
            share: formatShare(r.sharePct, locale),
          },
        })),
      };
    }
    if (tab === "item") {
      return {
        ...base,
        columns: [
          { key: "code", label: "#" },
          { key: "item", label: tsrh(locale, "srh.col.item") },
          { key: "sold", label: tsrh(locale, "srh.col.qtySold"), align: "end" },
          { key: "ret", label: tsrh(locale, "srh.col.qtyReturned"), align: "end" },
          { key: "units", label: tsrh(locale, "srh.col.units"), align: "end" },
          { key: "avg", label: tsrh(locale, "srh.col.avgPrice"), align: "end" },
          { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
          { key: "share", label: tsrh(locale, "srh.col.share"), align: "end" },
        ],
        rows: itemRows.map((r) => ({
          cells: {
            code: r.itemCode,
            item: locale === "ar" ? r.nameAr : r.nameEn,
            sold: r.unitsSold,
            ret: r.unitsReturned,
            units: r.netUnits,
            avg: money(r.avgPrice, c, locale),
            net: money(r.netSales, c, locale),
            share: formatShare(r.sharePct, locale),
          },
        })),
      };
    }
    return {
      ...base,
      columns: [
        { key: "wh", label: tsrh(locale, "srh.col.warehouse") },
        { key: "inv", label: tsrh(locale, "srh.col.invoices"), align: "end" },
        { key: "units", label: tsrh(locale, "srh.col.units"), align: "end" },
        { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
        { key: "share", label: tsrh(locale, "srh.col.share"), align: "end" },
      ],
      rows: warehouseRows.map((r) => ({
        cells: {
          wh: warehouseName(r.warehouseId),
          inv: r.invoices,
          units: r.netUnits,
          net: money(r.netSales, c, locale),
          share: formatShare(r.sharePct, locale),
        },
      })),
    };
  }

  const tabRowsCount = tab === "period" ? periodRows.length : tab === "customer" ? customerRows.length : tab === "item" ? itemRows.length : warehouseRows.length;

  return (
    <SalesReportPage>
      <ReportHero
        title={tsrh(locale, "srh.title")}
        subtitle={tsrh(locale, "srh.tagline")}
        icon={BarChart3}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <DocumentExportMenu getModel={getExportModel} disabled={!report || tabRowsCount === 0 || tab === "drafts"} disabledReason={tab === "drafts" ? draftsNotExportedTitle(locale) : undefined} compact align="end" />
            <NewOperationsMenu invoiceInitial={f.warehouseId ? { warehouseId: f.warehouseId } : undefined} />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {report ? (
        <ReportNotes
          fxMissing={report.fxMissing}
          costIncomplete={report.totals.costIncomplete}
          draftCount={report.draftCount}
          cancelledCount={report.cancelledCount}
          showEstimate={canSeeProfit && report.totals.invoiceCount > 0}
        />
      ) : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <SalesTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={SALES_GRANULARITIES}
            onGranularity={(g) => setGranularityState({ key: rangeKey, g })}
            onOpen={(key) => router.push(salesReportPeriodHref(key, q))}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PaymentMixCard mix={report?.paymentMix ?? []} currency={c} invoiceCount={totals?.invoiceCount ?? 0} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {totals ? <NetSalesBridgeCard totals={totals} currency={c} canSeeProfit={canSeeProfit} /> : <BridgeSkeleton />}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tsrh(locale, "srh.topCustomers")}
            icon={Users}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={(report?.customers ?? []).slice(0, 5).map((r) => ({
              id: r.customerId,
              label: customerName(r, locale),
              sub: `${formatCount(r.invoices, locale)} ${tsrh(locale, "srh.mix.invoices")} · ${formatShare(r.sharePct, locale)}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
              href: salesReportCustomerHref(r.customerId, q),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tsrh(locale, "srh.topItems")}
            icon={Boxes}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={(report?.items ?? []).slice(0, 5).map((r) => ({
              id: r.itemId,
              label: locale === "ar" ? r.nameAr : r.nameEn,
              sub: `${r.itemCode} · ${formatCount(r.netUnits, locale)} ${tsrh(locale, "srh.col.qty")}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
              href: salesReportItemHref(r.itemId, q),
            }))}
          />
        </div>
      </div>

      <DashboardCard
        title={tsrh(locale, "srh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <label className="relative min-w-0 basis-full sm:basis-auto">
              <span className="sr-only">{tsrh(locale, "srh.search")}</span>
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tsrh(locale, "srh.search")}
                className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[13rem]"
              />
            </label>
            <SegmentedControl<DetailTab>
              value={tab}
              onChange={setTab}
              label={tsrh(locale, "srh.table.title")}
              options={[
                { id: "period", label: tsrh(locale, "srh.tab.period") },
                { id: "customer", label: tsrh(locale, "srh.tab.customer") },
                { id: "item", label: tsrh(locale, "srh.tab.item") },
                { id: "warehouse", label: tsrh(locale, "srh.tab.warehouse") },
                { id: "drafts", label: `${tsrh(locale, "srh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
              ]}
            />
          </div>
        }
      >
        {tab === "period" ? (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
              <CalendarRange className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
              <SegmentedControl
                value={granularity}
                onChange={(g) => setGranularityState({ key: rangeKey, g })}
                label={tsrh(locale, "srh.period")}
                options={SALES_GRANULARITIES.map((g) => ({ id: g, label: tsrh(locale, `srh.g.${g}`) }))}
              />
            </div>
            <FinTable<SalesSeriesPoint>
              rows={periodRows}
              columns={periodCols}
              rowKey={(r) => r.key}
              rowHref={(r) => salesReportPeriodHref(r.key, q)}
              rowLabel={(r) => periodLabel(r.key, locale)}
              empty={empty}
              minWidth={820}
              footer={{
                label: footerLabel,
                cells: {
                  inv: formatCount(periodRows.reduce((s, r) => s + r.invoiceCount, 0), locale),
                  gross: <span dir="ltr">{money(periodRows.reduce((s, r) => s + r.gross, 0), c, locale)}</span>,
                  disc: <span dir="ltr">{money(periodRows.reduce((s, r) => s + r.discounts, 0), c, locale)}</span>,
                  ret: <span dir="ltr">{money(periodRows.reduce((s, r) => s + r.returns, 0), c, locale)}</span>,
                  units: formatCount(periodRows.reduce((s, r) => s + r.netUnits, 0), locale),
                  net: <span dir="ltr">{money(sumNet(periodRows), c, locale)}</span>,
                },
              }}
            />
          </>
        ) : tab === "customer" ? (
          <FinTable<CustomerSalesRow>
            rows={customerRows}
            columns={customerCols}
            rowKey={(r) => r.customerId}
            rowHref={(r) => salesReportCustomerHref(r.customerId, q)}
            rowLabel={(r) => customerName(r, locale)}
            empty={empty}
            minWidth={960}
            footer={{
              label: footerLabel,
              cells: {
                inv: formatCount(customerRows.reduce((s, r) => s + r.invoices, 0), locale),
                gross: <span dir="ltr">{money(customerRows.reduce((s, r) => s + r.gross, 0), c, locale)}</span>,
                disc: <span dir="ltr">{money(customerRows.reduce((s, r) => s + r.discounts, 0), c, locale)}</span>,
                ret: <span dir="ltr">{money(customerRows.reduce((s, r) => s + r.returns, 0), c, locale)}</span>,
                net: <span dir="ltr">{money(sumNet(customerRows), c, locale)}</span>,
              },
            }}
          />
        ) : tab === "item" ? (
          <FinTable<ItemSalesRow>
            rows={itemRows}
            columns={itemCols}
            rowKey={(r) => r.itemId}
            rowHref={(r) => salesReportItemHref(r.itemId, q)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={920}
            footer={{
              label: footerLabel,
              cells: {
                sold: formatCount(itemRows.reduce((s, r) => s + r.unitsSold, 0), locale),
                ret: formatCount(itemRows.reduce((s, r) => s + r.unitsReturned, 0), locale),
                units: formatCount(itemRows.reduce((s, r) => s + r.netUnits, 0), locale),
                net: <span dir="ltr">{money(sumNet(itemRows), c, locale)}</span>,
              },
            }}
          />
        ) : tab === "drafts" ? (
          <DraftInvoicesTable rows={(report?.drafts ?? []).filter((d) => match(`${d.number} ${d.notes}`))} />
        ) : (
          <FinTable<WarehouseSalesRow>
            rows={warehouseRows}
            columns={warehouseCols}
            rowKey={(r) => r.warehouseId}
            rowHref={(r) => salesReportsHref({ ...q, warehouseId: r.warehouseId })}
            rowLabel={(r) => warehouseName(r.warehouseId)}
            empty={empty}
            minWidth={560}
            footer={{
              label: footerLabel,
              cells: {
                inv: formatCount(warehouseRows.reduce((s, r) => s + r.invoices, 0), locale),
                units: formatCount(warehouseRows.reduce((s, r) => s + r.netUnits, 0), locale),
                net: <span dir="ltr">{money(sumNet(warehouseRows), c, locale)}</span>,
              },
            }}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}

function BridgeSkeleton() {
  return <div className="h-full min-h-[248px] animate-pulse rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]" aria-hidden />;
}

