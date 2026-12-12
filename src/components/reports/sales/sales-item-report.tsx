"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  FileText,
  Package,
  PackageCheck,
  PackageMinus,
  PercentCircle,
  Table2,
  Tag,
  TrendingUp,
  Users,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinKpi } from "@/components/reports/financial/fin-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tsrh } from "@/i18n/sales-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import {
  itemDetailsHref,
  salesInvoiceDetailsHref,
  salesReportCustomerHref,
  salesReportsHref,
  salesReturnsHref,
} from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import {
  autoGranularity,
  buildSalesReport,
  changePct,
  previousRange,
  SALES_GRANULARITIES,
  salesSeriesFor,
  type CustomerSalesRow,
  type SalesFact,
  type SalesGranularity,
} from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  DeltaChip,
  EmptyState,
  NetSalesBridgeCard,
  NotFoundCard,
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
  useCanSeeProfit,
  useReportFilters,
  useSalesReportData,
} from "./sales-report-shared";
import { DraftInvoicesTable, EditItemButton, NewOperationsMenu } from "./sales-report-actions";
import { customerColumns, customerLabel, factColumns } from "./sales-report-tables";

type Tab = "customers" | "lines" | "returns" | "drafts";

export function SalesItemReport({ itemId }: { itemId: string }) {
  const { locale } = useLocale();
  const { ready, token } = useSalesReportData();
  const canSeeProfit = useCanSeeProfit();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("customers");

  const item = ready ? getItemById(itemId) : undefined;
  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, itemId };

  const report = useMemo(
    () => (ready ? buildSalesReport({ from: f.from, to: f.to, ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const prev = useMemo(
    () => (ready ? buildSalesReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const series = useMemo(() => (report ? salesSeriesFor(report, granularity) : []), [report, granularity]);

  const back = salesReportsHref(f.query);
  // Items can be archived/deleted after sale — keep the report when documents still reference it.
  if (ready && !item && report && report.facts.length === 0) {
    return <NotFoundCard message={tsrh(locale, "srh.item.notFound")} backHref={back} backLabel={tsrh(locale, "srh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const code = item?.itemCode ?? report?.facts[0]?.itemCode ?? itemId;
  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : code;
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const dash = "—";
  const avgPrice = t && t.unitsSold > 0 ? t.invoiceNet / t.unitsSold : 0;
  const prevAvg = p && p.unitsSold > 0 ? p.invoiceNet / p.unitsSold : 0;

  const kpis: FinKpi[] = [
    {
      id: "sold",
      icon: PackageCheck,
      tone: "blue",
      label: tsrh(locale, "srh.kpi.qtySold"),
      value: t ? formatCount(t.unitsSold, locale) : dash,
      footer: t ? `${formatCount(t.invoiceCount, locale)} ${tsrh(locale, "srh.mix.invoices")}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.unitsSold, p.unitsSold)} /> : undefined,
    },
    {
      id: "ret",
      icon: PackageMinus,
      tone: "orange",
      label: tsrh(locale, "srh.kpi.qtyReturned"),
      value: t ? formatCount(t.unitsReturned, locale) : dash,
      footer: t ? `${formatCount(t.returnDocCount, locale)} ${tsrh(locale, "srh.kpi.returnDocs")}` : "",
    },
    {
      id: "net",
      icon: Package,
      tone: "green",
      label: tsrh(locale, "srh.kpi.netQty"),
      value: t ? formatCount(t.netUnits, locale) : dash,
      footer: t ? `${formatCount(t.customerCount, locale)} ${tsrh(locale, "srh.kpi.customers")}` : "",
    },
    {
      id: "rev",
      icon: TrendingUp,
      tone: "blue",
      label: tsrh(locale, "srh.kpi.netSales"),
      value: t ? money(t.netSales, c, locale) : dash,
      footer: tsrh(locale, "srh.kpi.netSalesFoot"),
      footerEnd: t && p ? <DeltaChip value={changePct(t.netSales, p.netSales)} /> : undefined,
    },
    {
      id: "avg",
      icon: Tag,
      tone: "purple",
      label: tsrh(locale, "srh.kpi.avgPrice"),
      value: t ? money(avgPrice, c, locale) : dash,
      footer: t ? `${tsrh(locale, "srh.kpi.discounts")}: ${formatShare(t.discountPct, locale)}` : "",
      footerEnd: t && p && prevAvg > 0 ? <DeltaChip value={changePct(avgPrice, prevAvg)} /> : undefined,
    },
    {
      id: "gp",
      icon: PercentCircle,
      tone: t?.grossProfit != null && t.grossProfit < 0 ? "red" : "green",
      label: tsrh(locale, "srh.kpi.profit"),
      value: !t ? dash : !canSeeProfit ? tsrh(locale, "srh.masked") : t.grossProfit == null ? dash : money(t.grossProfit, c, locale),
      footer:
        !t || !canSeeProfit
          ? ""
          : t.costIncomplete
            ? tsrh(locale, "srh.kpi.costIncomplete")
            : t.grossMarginPct == null
              ? ""
              : `${tsrh(locale, "srh.kpi.margin")} ${formatShare(t.grossMarginPct, locale)} · ${tsrh(locale, "srh.kpi.markup")} ${t.markupPct == null ? dash : formatShare(t.markupPct, locale)}`,
    },
  ];

  const customerRows = report?.customers ?? [];
  const saleFacts = (report?.facts ?? []).filter((x) => x.kind === "sale").sort((a, b) => b.date.localeCompare(a.date));
  const returnFacts = (report?.facts ?? []).filter((x) => x.kind === "return").sort((a, b) => b.date.localeCompare(a.date));
  const empty = <EmptyState icon={Table2} message={tsrh(locale, "srh.empty")} />;

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    return {
      documentId: `SALES-ITEM-${code}-${f.to}`,
      title: `${tsrh(locale, "srh.item.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tsrh(locale, "srh.export.title"),
      locale,
      meta: [
        { label: tsrh(locale, "srh.col.item"), value: `${name} (${code})` },
        { label: tsrh(locale, "srh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tsrh(locale, "srh.allWarehouses") },
        { label: tsrh(locale, "srh.currency"), value: c },
      ],
      columns: [
        { key: "doc", label: tsrh(locale, "srh.col.invoice") },
        { key: "date", label: tsrh(locale, "srh.col.date") },
        { key: "customer", label: tsrh(locale, "srh.col.customer") },
        { key: "qty", label: tsrh(locale, "srh.col.qty"), align: "end" },
        { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
      ],
      rows: [...saleFacts, ...returnFacts].map((x) => ({
        cells: {
          doc: x.kind === "return" ? `${x.returnNumber} (${x.invoiceNumber})` : x.invoiceNumber,
          date: formatIsoDate(x.date, locale),
          customer: salesCustomerName(x.customerId, locale),
          qty: x.kind === "return" ? -x.quantity : x.quantity,
          net: money(x.net, c, locale),
        },
      })),
      totals: [
        { label: tsrh(locale, "srh.kpi.netQty"), value: formatCount(t.netUnits, locale) },
        { label: tsrh(locale, "srh.kpi.netSales"), value: money(t.netSales, c, locale) },
      ],
      fileStem: `sales-item-${code}-${f.from}-${f.to}`,
    };
  }

  return (
    <SalesReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tsrh(locale, "srh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning>
            {tsrh(locale, "srh.item.title")} · <span dir="ltr">{code}</span> · {ready ? formatDateRangeLabel(f.period, locale) : ""}
          </span>
        }
        icon={Package}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            {item ? (
              <Link href={itemDetailsHref(item.itemCode)} className={BANNER_LINK_CLASS}>
                <FileText className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tsrh(locale, "srh.item.file")}</span>
              </Link>
            ) : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!report || report.facts.length === 0} compact align="end" />
            {item ? <EditItemButton item={item} /> : null}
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
            onGranularity={(g) => setGState({ key: rangeKey, g })}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <RankedListCard
            title={tsrh(locale, "srh.topCustomers")}
            icon={Users}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={customerRows.slice(0, 6).map((r) => ({
              id: r.customerId,
              label: customerLabel(r, locale),
              sub: `${formatCount(r.netUnits, locale)} ${tsrh(locale, "srh.col.qty")} · ${formatShare(r.sharePct, locale)}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
              href: salesReportCustomerHref(r.customerId, f.query),
            }))}
          />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t ? <NetSalesBridgeCard totals={t} currency={c} canSeeProfit={canSeeProfit} /> : <div aria-hidden />}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tsrh(locale, "srh.byWarehouse")}
            icon={Warehouse}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={(report?.warehouses ?? []).map((r) => ({
              id: r.warehouseId,
              label: warehouseName(r.warehouseId),
              sub: `${formatCount(r.netUnits, locale)} ${tsrh(locale, "srh.col.qty")} · ${formatShare(r.sharePct, locale)}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <PaymentMixCard mix={report?.paymentMix ?? []} currency={c} invoiceCount={t?.invoiceCount ?? 0} />
        </div>
      </div>

      <DashboardCard
        title={tsrh(locale, "srh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <SegmentedControl<Tab>
            value={tab}
            onChange={setTab}
            label={tsrh(locale, "srh.table.title")}
            options={[
              { id: "customers", label: `${tsrh(locale, "srh.item.customers")} (${formatCount(customerRows.length, locale)})` },
              { id: "lines", label: `${tsrh(locale, "srh.item.lines")} (${formatCount(saleFacts.length, locale)})` },
              { id: "returns", label: `${tsrh(locale, "srh.item.returns")} (${formatCount(returnFacts.length, locale)})` },
              { id: "drafts", label: `${tsrh(locale, "srh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "customers" ? (
          <FinTable<CustomerSalesRow>
            rows={customerRows}
            columns={customerColumns(locale, c, canSeeProfit)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => salesReportCustomerHref(r.customerId, f.query)}
            rowLabel={(r) => customerLabel(r, locale)}
            empty={empty}
            minWidth={960}
          />
        ) : tab === "drafts" ? (
          <DraftInvoicesTable rows={report?.drafts ?? []} />
        ) : (
          <FinTable<SalesFact>
            rows={tab === "lines" ? saleFacts : returnFacts}
            columns={factColumns(locale, c)}
            rowKey={(r) => r.id}
            rowHref={(r) => (r.kind === "return" && r.returnId ? salesReturnsHref({ highlight: r.returnId }) : salesInvoiceDetailsHref(r.invoiceId))}
            rowLabel={(r) => (r.kind === "return" ? (r.returnNumber ?? r.invoiceNumber) : r.invoiceNumber)}
            empty={empty}
            minWidth={820}
            footer={{
              label: tsrh(locale, "srh.total"),
              cells: {
                qty: formatCount((tab === "lines" ? saleFacts : returnFacts).reduce((s, r) => s + (r.kind === "return" ? -r.quantity : r.quantity), 0), locale),
                net: <span dir="ltr">{money((tab === "lines" ? saleFacts : returnFacts).reduce((s, r) => s + r.net, 0), c, locale)}</span>,
              },
            }}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
