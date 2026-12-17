"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BarChart3, Boxes, CalendarDays, ChevronLeft, ChevronRight, Table2, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { FinKpiRow, FinTable } from "@/components/reports/financial/fin-shared";
import { NewOperationsMenu } from "@/components/reports/sales/sales-report-actions";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  EmptyState,
  NotFoundCard,
  ReportHero,
  SalesReportPage,
  SegmentedControl,
  SalespersonSelect,
  WarehouseSelect,
  periodLabel,
  periodSpan,
  useCanSeeProfit,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/profit-reports-hub";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  buildProfitReport,
  profitCustomerHref,
  profitItemHref,
  profitPeriodHref,
  profitReportsHref,
  type CostGapRow,
  type CustomerProfitRow,
  type InvoiceProfitRow,
  type ItemProfitRow,
  type ProfitFact,
} from "@/lib/profit-reports-hub";
import { salesInvoiceDetailsHref, salesReportPeriodHref } from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { childGranularity, parsePeriodKey, shiftPeriodKey } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  BridgeSkeleton,
  CostGapsCard,
  MarginByCard,
  ProfitBridgeCard,
  ProfitNotes,
  ProfitRankCard,
  ProfitRestricted,
  ProfitTrendCard,
  SectionSlot,
  granularityLabel,
  maskedKpis,
  profitKpis,
  useCanSeeCost,
  useProfitReportData,
  useWarehouseName,
} from "./profit-report-shared";
import {
  costGapColumns,
  customerProfitColumns,
  exportTable,
  factProfitColumns,
  invoiceProfitColumns,
  itemName,
  itemProfitColumns,
  metricExportCols,
  totalsExport,
} from "./profit-report-tables";

type Tab = "invoices" | "items" | "customers" | "loss" | "gaps";

/** Period profit — day / ISO week / month / year (TA2-PFD-01). */
export function ProfitPeriodReport({ periodKey }: { periodKey: string }) {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useProfitReportData();
  const canSeeProfit = useCanSeeProfit();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const warehouseName = useWarehouseName(warehouses);
  const [tab, setTab] = useState<Tab>("invoices");

  const range = parsePeriodKey(periodKey);
  const child = range ? childGranularity(range.granularity) : null;
  const prevKey = range ? shiftPeriodKey(range.key, -1) : null;
  const nextKey = range ? shiftPeriodKey(range.key, 1) : null;
  // Scope (warehouse, currency) carries over; the period itself comes from the key.
  const scopeQuery = { warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, currency: f.currency };
  const rangeQuery = range ? { ...scopeQuery, from: range.from, to: range.to } : scopeQuery;

  const report = useMemo(
    () =>
      ready && canSeeProfit && range
        ? buildProfitReport({ from: range.from, to: range.to, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined }, child ?? "day")
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, periodKey, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(() => {
    const pr = prevKey ? parsePeriodKey(prevKey) : null;
    return ready && canSeeProfit && pr ? buildProfitReport({ from: pr.from, to: pr.to, currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined }) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, canSeeProfit, prevKey, f.currency, f.warehouseId, token]);

  if (!range) {
    return <NotFoundCard message={tprh(locale, "prh.period.invalid")} backHref={profitReportsHref(scopeQuery)} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const title = periodLabel(range.key, locale);
  const span = periodSpan(range.key, locale);
  // Back lands on the year containing this period.
  const backHref = profitReportsHref({ ...scopeQuery, from: `${range.from.slice(0, 4)}-01-01`, to: `${range.to.slice(0, 4)}-12-31` });
  const navBtn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)]";

  const invoiceRows = report?.invoices ?? [];
  const itemRows = report?.items ?? [];
  const customerRows = report?.customers ?? [];
  const lossRows = report?.lossLines ?? [];
  const gapRows = report?.costGaps ?? [];
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !range) return null;
    const table = exportTable<InvoiceProfitRow>(invoiceRows, [
      { key: "number", label: tprh(locale, "prh.col.invoice"), value: (r) => r.number },
      { key: "date", label: tprh(locale, "prh.col.date"), value: (r) => formatIsoDate(r.date, locale) },
      { key: "customer", label: tprh(locale, "prh.col.customer"), value: (r) => salesCustomerName(r.customerId, locale) },
      ...metricExportCols<InvoiceProfitRow>(locale, c, canSeeCost),
    ]);
    return {
      documentId: `PROFIT-PERIOD-${range.key}`,
      title: `${tprh(locale, "prh.period.title")} — ${title}`,
      subtitle: `${formatIsoDate(range.from, locale)} — ${formatIsoDate(range.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.period"), value: `${granularityLabel(locale, range.granularity)} · ${title}` },
        { label: tprh(locale, "prh.col.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      ...table,
      totals: totalsExport(locale, c, t, canSeeCost),
      notes: tprh(locale, "prh.note.estimate"),
      fileStem: `profit-period-${range.key}`,
    };
  }

  const hero = (
    <ReportHero
      eyebrow={<BackLink href={backHref} label={tprh(locale, "prh.back")} />}
      title={title}
      subtitle={
        <span dir="auto">
          {tprh(locale, "prh.period.title")} · {granularityLabel(locale, range.granularity)}
          {span ? ` · ${span}` : ""}
        </span>
      }
      icon={CalendarDays}
      actions={
        <>
          <div className="inline-flex items-center gap-1">
            {prevKey ? (
              <Link
                href={profitPeriodHref(prevKey, scopeQuery)}
                className={navBtn}
                aria-label={tprh(locale, "prh.period.prev")}
                title={`${tprh(locale, "prh.period.prev")} · ${periodLabel(prevKey, locale)}`}
              >
                <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            ) : null}
            {nextKey ? (
              <Link
                href={profitPeriodHref(nextKey, scopeQuery)}
                className={navBtn}
                aria-label={tprh(locale, "prh.period.next")}
                title={`${tprh(locale, "prh.period.next")} · ${periodLabel(nextKey, locale)}`}
              >
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            ) : null}
          </div>
          <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
          <CurrencyToggle value={c} onChange={f.setCurrency} />
          <Link href={salesReportPeriodHref(range.key, scopeQuery)} className={cn(BANNER_LINK_CLASS, "hidden lg:inline-flex")}>
            <BarChart3 className="size-3.5" aria-hidden />
            {tprh(locale, "prh.open.sales")}
          </Link>
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" /> : null}
          <NewOperationsMenu
            invoiceInitial={{
              ...(range.granularity === "day" ? { invoiceDate: range.from } : {}),
              ...(f.warehouseId ? { warehouseId: f.warehouseId } : {}),
            }}
          />
        </>
      }
      kpis={<FinKpiRow tiles={canSeeProfit ? profitKpis(report, prev, locale, canSeeCost) : maskedKpis(locale)} />}
    />
  );

  if (ready && !canSeeProfit) {
    return (
      <SalesReportPage>
        {hero}
        <ProfitRestricted />
      </SalesReportPage>
    );
  }

  return (
    <SalesReportPage>
      {hero}

      {report ? <ProfitNotes report={report} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          {child ? (
            <ProfitTrendCard
              series={report?.series ?? []}
              currency={c}
              granularity={child}
              title={`${tprh(locale, "prh.trend.title")} · ${granularityLabel(locale, child)}`}
              onOpen={(key) => router.push(profitPeriodHref(key, scopeQuery))}
            />
          ) : (
            <MarginByCard report={report} query={rangeQuery} warehouseName={warehouseName} />
          )}
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          {report ? <ProfitBridgeCard totals={report.totals} net={report.net} currency={c} canSeeCost={canSeeCost} /> : <BridgeSkeleton />}
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <SectionSlot>
          <ProfitRankCard
            title={tprh(locale, "prh.rank.items")}
            icon={Boxes}
            currency={c}
            rows={itemRows.map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, sub: r.itemCode, href: profitItemHref(r.itemId, rangeQuery) }))}
          />
        </SectionSlot>
        <SectionSlot>
          <ProfitRankCard
            title={tprh(locale, "prh.rank.customers")}
            icon={Users}
            currency={c}
            rows={customerRows.map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, href: profitCustomerHref(r.customerId, rangeQuery) }))}
          />
        </SectionSlot>
        <SectionSlot>
          {child ? (
            <MarginByCard report={report} query={rangeQuery} warehouseName={warehouseName} />
          ) : (
            <CostGapsCard gaps={gapRows} currency={c} itemHref={(id) => profitItemHref(id, rangeQuery)} />
          )}
        </SectionSlot>
      </div>

      <DashboardCard
        title={tprh(locale, "prh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <SegmentedControl<Tab>
            value={tab}
            onChange={setTab}
            label={tprh(locale, "prh.table.title")}
            options={[
              { id: "invoices", label: `${tprh(locale, "prh.tab.invoice")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "items", label: `${tprh(locale, "prh.tab.item")} (${formatCount(itemRows.length, locale)})` },
              { id: "customers", label: `${tprh(locale, "prh.tab.customer")} (${formatCount(customerRows.length, locale)})` },
              { id: "loss", label: `${tprh(locale, "prh.tab.loss")} (${formatCount(lossRows.length, locale)})` },
              { id: "gaps", label: `${tprh(locale, "prh.tab.gaps")} (${formatCount(gapRows.length, locale)})` },
            ]}
          />
        }
      >
        {tab === "invoices" ? (
          <FinTable<InvoiceProfitRow>
            rows={invoiceRows}
            columns={invoiceProfitColumns(locale, c, canSeeCost, { showCustomer: true })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={960}
          />
        ) : tab === "items" ? (
          <FinTable<ItemProfitRow>
            rows={itemRows}
            columns={itemProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => profitItemHref(r.itemId, rangeQuery)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={1040}
          />
        ) : tab === "customers" ? (
          <FinTable<CustomerProfitRow>
            rows={customerRows}
            columns={customerProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => profitCustomerHref(r.customerId, rangeQuery)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={900}
          />
        ) : tab === "loss" ? (
          <FinTable<ProfitFact>
            rows={lossRows}
            columns={factProfitColumns(locale, c, canSeeCost, { showItem: true, showCustomer: true })}
            rowKey={(r) => r.id}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => `${r.invoiceNumber} · ${itemName(r.itemId, r.itemCode, locale)}`}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.loss.empty")} />}
            minWidth={1040}
          />
        ) : (
          <FinTable<CostGapRow>
            rows={gapRows}
            columns={costGapColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => profitItemHref(r.itemId, rangeQuery)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.gaps.empty")} />}
            minWidth={860}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
