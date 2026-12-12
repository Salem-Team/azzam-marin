"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Boxes,
  FileText,
  HandCoins,
  Package,
  PercentCircle,
  ReceiptText,
  Scale,
  Table2,
  TrendingUp,
  Undo2,
  UserRound,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, partyStatementHref, type FinKpi } from "@/components/reports/financial/fin-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tsrh } from "@/i18n/sales-reports-hub";
import { getCustomerById } from "@/lib/customers-store";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import {
  customerDetailsHref,
  salesInvoiceDetailsHref,
  salesReportItemHref,
  salesReportsHref,
  salesReturnsHref,
} from "@/lib/record-routes";
import {
  autoGranularity,
  buildSalesReport,
  changePct,
  customerReceivable,
  previousRange,
  SALES_GRANULARITIES,
  salesSeriesFor,
  type InvoiceSalesRow,
  type ItemSalesRow,
  type ReturnSalesRow,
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
import { DraftInvoicesTable, EditCustomerButton, NewOperationsMenu } from "./sales-report-actions";
import { invoiceColumns, itemColumns, returnColumns } from "./sales-report-tables";

type Tab = "items" | "invoices" | "returns" | "drafts";

export function SalesCustomerReport({ customerId }: { customerId: string }) {
  const { locale } = useLocale();
  const { ready, token } = useSalesReportData();
  const canSeeProfit = useCanSeeProfit();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("items");

  const customer = ready ? getCustomerById(customerId) : undefined;
  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, customerId: customer?.id ?? customerId };

  const report = useMemo(
    () => (ready ? buildSalesReport({ from: f.from, to: f.to, ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, customerId, token],
  );
  const prev = useMemo(
    () => (ready ? buildSalesReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, customerId, token],
  );
  const receivable = useMemo(
    () => (ready ? customerReceivable(scope.customerId, { from: f.from, to: f.to, currency: f.currency }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, customerId, token],
  );
  const series = useMemo(() => (report ? salesSeriesFor(report, granularity) : []), [report, granularity]);

  const back = salesReportsHref(f.query);
  if (ready && !customer) {
    return <NotFoundCard message={tsrh(locale, "srh.customer.notFound")} backHref={back} backLabel={tsrh(locale, "srh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const name = customer ? (locale === "ar" ? customer.nameAr || customer.nameEn : customer.nameEn || customer.nameAr) : "";
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "net",
      icon: TrendingUp,
      tone: "blue",
      label: tsrh(locale, "srh.kpi.netSales"),
      value: t ? money(t.netSales, c, locale) : dash,
      footer: tsrh(locale, "srh.kpi.netSalesFoot"),
      footerEnd: t && p ? <DeltaChip value={changePct(t.netSales, p.netSales)} /> : undefined,
    },
    {
      id: "inv",
      icon: ReceiptText,
      tone: "purple",
      label: tsrh(locale, "srh.kpi.invoices"),
      value: t ? formatCount(t.invoiceCount, locale) : dash,
      footer: t ? `${tsrh(locale, "srh.kpi.avg")}: ${money(t.avgInvoice, c, locale)}` : "",
    },
    {
      id: "ret",
      icon: Undo2,
      tone: "orange",
      label: tsrh(locale, "srh.kpi.returns"),
      value: t ? money(t.returns, c, locale) : dash,
      footer: t ? `${tsrh(locale, "srh.kpi.discounts")}: ${money(t.discounts, c, locale)}` : "",
    },
    {
      id: "units",
      icon: Package,
      tone: "green",
      label: tsrh(locale, "srh.kpi.units"),
      value: t ? formatCount(t.netUnits, locale) : dash,
      footer: t ? `${formatCount(t.itemCount, locale)} ${tsrh(locale, "srh.kpi.items")}` : "",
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
              : `${tsrh(locale, "srh.kpi.margin")} ${formatShare(t.grossMarginPct, locale)}`,
    },
    {
      id: "ar",
      icon: Scale,
      tone: receivable && receivable.outstanding > 0 ? "red" : "blue",
      label: tsrh(locale, "srh.kpi.outstanding"),
      value: receivable ? money(receivable.outstanding, c, locale) : dash,
      footer: receivable ? `${formatCount(receivable.openInvoices, locale)} ${tsrh(locale, "srh.kpi.outstandingFoot")}` : "",
      href: partyStatementHref("customer", customerId),
    },
  ];

  const itemRows = report?.items ?? [];
  const invoiceRows = report?.invoices ?? [];
  const returnRows = report?.returns ?? [];
  const empty = <EmptyState icon={Table2} message={tsrh(locale, "srh.empty")} />;

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !customer) return null;
    return {
      documentId: `SALES-CUST-${customer.code}-${f.to}`,
      title: `${tsrh(locale, "srh.customer.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tsrh(locale, "srh.export.title"),
      locale,
      meta: [
        { label: tsrh(locale, "srh.col.customer"), value: `${name} (${customer.code})` },
        { label: tsrh(locale, "srh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tsrh(locale, "srh.allWarehouses") },
        { label: tsrh(locale, "srh.currency"), value: c },
        { label: tsrh(locale, "srh.kpi.outstanding"), value: receivable ? money(receivable.outstanding, c, locale) : dash },
      ],
      columns: [
        { key: "number", label: tsrh(locale, "srh.col.invoice") },
        { key: "date", label: tsrh(locale, "srh.col.date") },
        { key: "pay", label: tsrh(locale, "srh.col.payment") },
        { key: "units", label: tsrh(locale, "srh.col.qty"), align: "end" },
        { key: "gross", label: tsrh(locale, "srh.col.gross"), align: "end" },
        { key: "disc", label: tsrh(locale, "srh.col.discounts"), align: "end" },
        { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
      ],
      rows: invoiceRows.map((r) => ({
        cells: {
          number: r.number,
          date: formatIsoDate(r.date, locale),
          pay: tsrh(locale, `srh.pay.${r.paymentMethod}`),
          units: r.units,
          gross: money(r.gross, c, locale),
          disc: money(r.discounts, c, locale),
          net: money(r.netSales, c, locale),
        },
      })),
      totals: [
        { label: tsrh(locale, "srh.kpi.gross"), value: money(t.gross, c, locale) },
        { label: tsrh(locale, "srh.kpi.returns"), value: money(t.returns, c, locale) },
        { label: tsrh(locale, "srh.kpi.netSales"), value: money(t.netSales, c, locale) },
      ],
      fileStem: `sales-customer-${customer.code}-${f.from}-${f.to}`,
    };
  }

  return (
    <SalesReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tsrh(locale, "srh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning>
            {tsrh(locale, "srh.customer.title")}
            {customer ? ` · ${customer.code}` : ""} · {ready ? formatDateRangeLabel(f.period, locale) : ""}
          </span>
        }
        icon={UserRound}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <Link href={customerDetailsHref(customerId)} className={BANNER_LINK_CLASS}>
              <FileText className="size-3.5" aria-hidden />
              <span className="hidden md:inline">{tsrh(locale, "srh.customer.file")}</span>
            </Link>
            <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" />
            {customer ? <EditCustomerButton customerId={customer.id} /> : null}
            <NewOperationsMenu
              customerId={customer?.id ?? customerId}
              invoiceInitial={{ customerId: customer?.id ?? customerId, ...(f.warehouseId ? { warehouseId: f.warehouseId } : {}) }}
            />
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
          <PaymentMixCard mix={report?.paymentMix ?? []} currency={c} invoiceCount={t?.invoiceCount ?? 0} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t ? <NetSalesBridgeCard totals={t} currency={c} canSeeProfit={canSeeProfit} /> : <div aria-hidden />}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tsrh(locale, "srh.topItems")}
            icon={Boxes}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={itemRows.slice(0, 5).map((r) => ({
              id: r.itemId,
              label: locale === "ar" ? r.nameAr : r.nameEn,
              sub: `${r.itemCode} · ${formatCount(r.netUnits, locale)} ${tsrh(locale, "srh.col.qty")}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
              href: salesReportItemHref(r.itemId, f.query),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <DashboardCard
            title={tsrh(locale, "srh.customer.receivable")}
            icon={<HandCoins className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
          >
            <dl className="grid grid-cols-1 gap-2">
              {[
                { id: "out", label: tsrh(locale, "srh.kpi.outstanding"), value: receivable ? money(receivable.outstanding, c, locale) : dash, tone: "text-[var(--am-danger-600)]" },
                { id: "open", label: tsrh(locale, "srh.customer.openInvoices"), value: receivable ? formatCount(receivable.openInvoices, locale) : dash, tone: "text-[var(--am-text-primary)]" },
                { id: "col", label: tsrh(locale, "srh.kpi.collected"), value: receivable ? money(receivable.collectedInPeriod, c, locale) : dash, tone: "text-[var(--am-success-600)]" },
              ].map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2">
                  <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
                  <dd className={`text-[13.5px] font-extrabold tabular-nums ${r.tone}`} dir="ltr">
                    {r.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[10.5px] leading-snug text-[var(--am-text-muted)]">{tsrh(locale, "srh.customer.receivableNote")}</p>
            <Link href={partyStatementHref("customer", customerId)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring mt-auto self-start">
              <FileText className="size-3.5" aria-hidden />
              {tsrh(locale, "srh.kpi.outstanding")}
            </Link>
          </DashboardCard>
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
              { id: "items", label: `${tsrh(locale, "srh.customer.items")} (${formatCount(itemRows.length, locale)})` },
              { id: "invoices", label: `${tsrh(locale, "srh.customer.invoices")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "returns", label: `${tsrh(locale, "srh.customer.returns")} (${formatCount(returnRows.length, locale)})` },
              { id: "drafts", label: `${tsrh(locale, "srh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "items" ? (
          <FinTable<ItemSalesRow>
            rows={itemRows}
            columns={itemColumns(locale, c, canSeeProfit)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => salesReportItemHref(r.itemId, f.query)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={900}
          />
        ) : tab === "invoices" ? (
          <FinTable<InvoiceSalesRow>
            rows={invoiceRows}
            columns={invoiceColumns(locale, c, { showCustomer: false, warehouseName })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={860}
            footer={{
              label: tsrh(locale, "srh.total"),
              cells: {
                units: formatCount(invoiceRows.reduce((s, r) => s + r.units, 0), locale),
                gross: <span dir="ltr">{money(invoiceRows.reduce((s, r) => s + r.gross, 0), c, locale)}</span>,
                disc: <span dir="ltr">{money(invoiceRows.reduce((s, r) => s + r.discounts, 0), c, locale)}</span>,
                net: <span dir="ltr">{money(invoiceRows.reduce((s, r) => s + r.netSales, 0), c, locale)}</span>,
              },
            }}
          />
        ) : tab === "drafts" ? (
          <DraftInvoicesTable rows={report?.drafts ?? []} showCustomer={false} />
        ) : (
          <FinTable<ReturnSalesRow>
            rows={returnRows}
            columns={returnColumns(locale, c, { showCustomer: false })}
            rowKey={(r) => r.returnId}
            rowHref={(r) => salesReturnsHref({ highlight: r.returnId })}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={680}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
