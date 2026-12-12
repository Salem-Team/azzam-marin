"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, CalendarDays, ChevronLeft, ChevronRight, ReceiptText, Table2, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { FinKpiRow, FinTable } from "@/components/reports/financial/fin-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tsrh } from "@/i18n/sales-reports-hub";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import {
  salesInvoiceDetailsHref,
  salesReportCustomerHref,
  salesReportItemHref,
  salesReportPeriodHref,
  salesReportsHref,
} from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import {
  buildSalesReport,
  childGranularity,
  parsePeriodKey,
  shiftPeriodKey,
  type CustomerSalesRow,
  type InvoiceSalesRow,
  type ItemSalesRow,
} from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { salesKpis } from "./sales-reports-overview";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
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
  granularityLabel,
  money,
  moneyCompact,
  periodLabel,
  periodSpan,
  useCanSeeProfit,
  useReportFilters,
  useSalesReportData,
} from "./sales-report-shared";
import { DraftInvoicesTable, NewOperationsMenu } from "./sales-report-actions";
import { customerColumns, customerLabel, invoiceColumns, itemColumns } from "./sales-report-tables";

type Tab = "invoices" | "customers" | "items" | "drafts";

export function SalesPeriodReport({ periodKey }: { periodKey: string }) {
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useSalesReportData();
  const canSeeProfit = useCanSeeProfit();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const [tab, setTab] = useState<Tab>("invoices");

  const range = parsePeriodKey(periodKey);
  const child = range ? childGranularity(range.granularity) : null;
  const prevKey = range ? shiftPeriodKey(range.key, -1) : null;
  const nextKey = range ? shiftPeriodKey(range.key, 1) : null;
  // Drill-down keeps scope (warehouse, currency); the period itself comes from the key.
  const scopeQuery = { warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, currency: f.currency };
  const rangeQuery = range ? { ...scopeQuery, from: range.from, to: range.to } : scopeQuery;

  const report = useMemo(
    () =>
      ready && range
        ? buildSalesReport({ from: range.from, to: range.to, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined }, child ?? "day")
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, periodKey, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(() => {
    const pr = prevKey ? parsePeriodKey(prevKey) : null;
    return ready && pr ? buildSalesReport({ from: pr.from, to: pr.to, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined }) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, prevKey, f.currency, f.warehouseId, token]);

  if (!range) {
    return <NotFoundCard message={tsrh(locale, "srh.period.invalid")} backHref={salesReportsHref(scopeQuery)} backLabel={tsrh(locale, "srh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const title = periodLabel(range.key, locale);
  const span = periodSpan(range.key, locale);
  const kpis = salesKpis(report, prev, locale, canSeeProfit);
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const invoiceRows = report?.invoices ?? [];
  const customerRows = report?.customers ?? [];
  const itemRows = report?.items ?? [];
  const empty = <EmptyState icon={Table2} message={tsrh(locale, "srh.empty")} />;
  // The hub opens with the year that contains this period, so "back" lands in context.
  const backHref = salesReportsHref({ ...scopeQuery, from: `${range.from.slice(0, 4)}-01-01`, to: `${range.to.slice(0, 4)}-12-31` });

  const navBtn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)]";

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !range) return null;
    return {
      documentId: `SALES-PERIOD-${range.key}`,
      title: `${tsrh(locale, "srh.period.title")} — ${title}`,
      subtitle: `${formatIsoDate(range.from, locale)} — ${formatIsoDate(range.to, locale)}`,
      kindLabel: tsrh(locale, "srh.export.title"),
      locale,
      meta: [
        { label: tsrh(locale, "srh.period"), value: `${granularityLabel(locale, range.granularity)} · ${title}` },
        { label: tsrh(locale, "srh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tsrh(locale, "srh.allWarehouses") },
        { label: tsrh(locale, "srh.currency"), value: c },
      ],
      columns: [
        { key: "number", label: tsrh(locale, "srh.col.invoice") },
        { key: "date", label: tsrh(locale, "srh.col.date") },
        { key: "customer", label: tsrh(locale, "srh.col.customer") },
        { key: "pay", label: tsrh(locale, "srh.col.payment") },
        { key: "gross", label: tsrh(locale, "srh.col.gross"), align: "end" },
        { key: "disc", label: tsrh(locale, "srh.col.discounts"), align: "end" },
        { key: "net", label: tsrh(locale, "srh.col.net"), align: "end" },
      ],
      rows: invoiceRows.map((r) => ({
        cells: {
          number: r.number,
          date: formatIsoDate(r.date, locale),
          customer: salesCustomerName(r.customerId, locale),
          pay: tsrh(locale, `srh.pay.${r.paymentMethod}`),
          gross: money(r.gross, c, locale),
          disc: money(r.discounts, c, locale),
          net: money(r.netSales, c, locale),
        },
      })),
      totals: [
        { label: tsrh(locale, "srh.kpi.gross"), value: money(t.gross, c, locale) },
        { label: tsrh(locale, "srh.kpi.discounts"), value: money(t.discounts, c, locale) },
        { label: tsrh(locale, "srh.kpi.returns"), value: money(t.returns, c, locale) },
        { label: tsrh(locale, "srh.kpi.netSales"), value: money(t.netSales, c, locale) },
      ],
      fileStem: `sales-period-${range.key}`,
    };
  }

  return (
    <SalesReportPage>
      <ReportHero
        eyebrow={<BackLink href={backHref} label={tsrh(locale, "srh.back")} />}
        title={title}
        subtitle={
          <span dir="auto">
            {tsrh(locale, "srh.period.title")} · {granularityLabel(locale, range.granularity)}
            {span ? ` · ${span}` : ""}
          </span>
        }
        icon={CalendarDays}
        actions={
          <>
            <div className="inline-flex items-center gap-1">
              {prevKey ? (
                <Link
                  href={salesReportPeriodHref(prevKey, scopeQuery)}
                  className={navBtn}
                  aria-label={tsrh(locale, "srh.period.prev")}
                  title={`${tsrh(locale, "srh.period.prev")} · ${periodLabel(prevKey, locale)}`}
                >
                  <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
              {nextKey ? (
                <Link
                  href={salesReportPeriodHref(nextKey, scopeQuery)}
                  className={navBtn}
                  aria-label={tsrh(locale, "srh.period.next")}
                  title={`${tsrh(locale, "srh.period.next")} · ${periodLabel(nextKey, locale)}`}
                >
                  <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
            </div>
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <Link href={backHref} className={cn(BANNER_LINK_CLASS, "hidden lg:inline-flex")}>
              <CalendarDays className="size-3.5" aria-hidden />
              {range.from.slice(0, 4)}
            </Link>
            <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" />
            <NewOperationsMenu
              invoiceInitial={{
                ...(range.granularity === "day" ? { invoiceDate: range.from } : {}),
                ...(f.warehouseId ? { warehouseId: f.warehouseId } : {}),
              }}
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
          {child ? (
            <SalesTrendCard
              title={`${tsrh(locale, "srh.period.breakdown")} · ${granularityLabel(locale, child)}`}
              series={report?.series ?? []}
              currency={c}
              granularity={child}
              onOpen={(key) => router.push(salesReportPeriodHref(key, scopeQuery))}
            />
          ) : (
            <RankedListCard
              title={tsrh(locale, "srh.period.invoices")}
              icon={ReceiptText}
              emptyMessage={tsrh(locale, "srh.empty")}
              rows={[...invoiceRows]
                .sort((a, b) => b.netSales - a.netSales)
                .slice(0, 8)
                .map((r) => ({
                  id: r.invoiceId,
                  label: r.number,
                  sub: salesCustomerName(r.customerId, locale),
                  value: r.netSales,
                  display: moneyCompact(r.netSales, c, locale),
                  href: salesInvoiceDetailsHref(r.invoiceId),
                }))}
            />
          )}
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
            title={tsrh(locale, "srh.topCustomers")}
            icon={Users}
            emptyMessage={tsrh(locale, "srh.empty")}
            rows={customerRows.slice(0, 5).map((r) => ({
              id: r.customerId,
              label: customerLabel(r, locale),
              sub: `${formatCount(r.invoices, locale)} ${tsrh(locale, "srh.mix.invoices")} · ${formatShare(r.sharePct, locale)}`,
              value: r.netSales,
              display: moneyCompact(r.netSales, c, locale),
              href: salesReportCustomerHref(r.customerId, rangeQuery),
            }))}
          />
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
              href: salesReportItemHref(r.itemId, rangeQuery),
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
          <SegmentedControl<Tab>
            value={tab}
            onChange={setTab}
            label={tsrh(locale, "srh.table.title")}
            options={[
              { id: "invoices", label: `${tsrh(locale, "srh.period.invoices")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "customers", label: `${tsrh(locale, "srh.tab.customer")} (${formatCount(customerRows.length, locale)})` },
              { id: "items", label: `${tsrh(locale, "srh.tab.item")} (${formatCount(itemRows.length, locale)})` },
              { id: "drafts", label: `${tsrh(locale, "srh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "invoices" ? (
          <FinTable<InvoiceSalesRow>
            rows={invoiceRows}
            columns={invoiceColumns(locale, c, { showCustomer: true, warehouseName })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={960}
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
        ) : tab === "customers" ? (
          <FinTable<CustomerSalesRow>
            rows={customerRows}
            columns={customerColumns(locale, c, canSeeProfit)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => salesReportCustomerHref(r.customerId, rangeQuery)}
            rowLabel={(r) => customerLabel(r, locale)}
            empty={empty}
            minWidth={960}
          />
        ) : tab === "drafts" ? (
          <DraftInvoicesTable rows={report?.drafts ?? []} />
        ) : (
          <FinTable<ItemSalesRow>
            rows={itemRows}
            columns={itemColumns(locale, c, canSeeProfit)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => salesReportItemHref(r.itemId, rangeQuery)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={900}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
