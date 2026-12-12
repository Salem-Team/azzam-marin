"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, Boxes, Coins, FileText, PercentCircle, ReceiptText, Table2, TrendingUp, UserRound, Wallet } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinKpi } from "@/components/reports/financial/fin-shared";
import { EditCustomerButton, NewOperationsMenu } from "@/components/reports/sales/sales-report-actions";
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
  money,
  useCanSeeProfit,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/profit-reports-hub";
import { useCustomers } from "@/lib/customers-store";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  buildProfitReport,
  changePts,
  profitItemHref,
  profitReportsHref,
  profitSeriesFor,
  type InvoiceProfitRow,
  type ItemProfitRow,
  type ProfitFact,
  type SalesGranularity,
} from "@/lib/profit-reports-hub";
import { customerDetailsHref, salesInvoiceDetailsHref, salesReportCustomerHref, salesReturnsHref } from "@/lib/record-routes";
import { autoGranularity, changePct, customerReceivable, previousRange, SALES_GRANULARITIES } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  BridgeSkeleton,
  ChangeChip,
  LossLinesCard,
  MarginByCard,
  ProfitBridgeCard,
  ProfitNotes,
  ProfitRankCard,
  ProfitRestricted,
  ProfitTrendCard,
  PtsChip,
  SectionSlot,
  maskedKpis,
  pct,
  useCanSeeCost,
  useProfitReportData,
  useWarehouseName,
} from "./profit-report-shared";
import {
  exportTable,
  factProfitColumns,
  invoiceProfitColumns,
  itemName,
  itemProfitColumns,
  metricExportCols,
  totalsExport,
} from "./profit-report-tables";

type Tab = "items" | "invoices" | "returns" | "loss";

/**
 * Customer profit drill-down (TA2-PFI-02): revenue ≠ profit; AR outstanding
 * is shown apart from profit metrics (TA2-PFI-02-04).
 */
export function ProfitCustomerReport({ customerId }: { customerId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = useProfitReportData();
  const canSeeProfit = useCanSeeProfit();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const customers = useCustomers();
  const warehouses = useWarehouses();
  const warehouseName = useWarehouseName(warehouses);
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("items");

  const customer = ready ? customers.find((x) => x.id === customerId) : undefined;
  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, customerId };
  const report = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ from: f.from, to: f.to, ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, customerId, token],
  );
  const prev = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, customerId, token],
  );
  const receivable = useMemo(
    () => (ready ? customerReceivable(customerId, { from: f.from, to: f.to, currency: f.currency }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, customerId, token],
  );
  const series = useMemo(() => (report ? profitSeriesFor(report, granularity) : []), [report, granularity]);

  const back = profitReportsHref(f.query);
  if (ready && !customer) {
    return <NotFoundCard message={tprh(locale, "prh.customer.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const name = customer ? (locale === "ar" ? customer.nameAr || customer.nameEn : customer.nameEn || customer.nameAr) : "";
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "net",
      icon: TrendingUp,
      tone: "blue",
      label: tprh(locale, "prh.kpi.netSales"),
      value: t ? money(t.netSales, c, locale) : dash,
      footer: tprh(locale, "prh.kpi.netSalesFoot"),
      footerEnd: t && p ? <ChangeChip value={changePct(t.netSales, p.netSales)} /> : undefined,
    },
    {
      id: "cogs",
      icon: Coins,
      tone: "orange",
      label: tprh(locale, "prh.kpi.cogs"),
      value: !t ? dash : !canSeeCost ? tprh(locale, "prh.masked") : t.cogs == null ? dash : money(t.cogs, c, locale),
      footer: t && canSeeCost && t.costIncomplete ? tprh(locale, "prh.kpi.costIncomplete") : "",
    },
    {
      id: "gp",
      icon: PercentCircle,
      tone: t?.grossProfit != null && t.grossProfit < 0 ? "red" : "green",
      label: tprh(locale, "prh.kpi.profit"),
      value: !t || t.grossProfit == null ? dash : money(t.grossProfit, c, locale),
      footer: t && t.grossProfit == null ? `${tprh(locale, "prh.kpi.costedOnly")}: ${money(t.costedProfit, c, locale)}` : "",
      footerEnd: t?.grossProfit != null && p?.grossProfit != null ? <ChangeChip value={changePct(t.grossProfit, p.grossProfit)} /> : undefined,
    },
    {
      id: "margin",
      icon: BarChart3,
      tone: "purple",
      label: tprh(locale, "prh.kpi.margin"),
      value: t ? pct(t.grossMarginPct, locale) : dash,
      footer: t ? `${tprh(locale, "prh.kpi.markup")} ${pct(t.markupPct, locale)}` : "",
      footerEnd: t && p ? <PtsChip value={changePts(t.grossMarginPct, p.grossMarginPct)} /> : undefined,
    },
    {
      id: "inv",
      icon: ReceiptText,
      tone: "purple",
      label: tprh(locale, "prh.kpi.invoices"),
      value: t ? formatCount(t.invoiceCount, locale) : dash,
      footer: t ? `${formatCount(t.itemCount, locale)} ${tprh(locale, "prh.kpi.items")}` : "",
    },
    {
      id: "ar",
      icon: Wallet,
      tone: receivable && receivable.outstanding > 0 ? "orange" : "green",
      label: tprh(locale, "prh.kpi.outstanding"),
      value: receivable ? money(receivable.outstanding, c, locale) : dash,
      footer: tprh(locale, "prh.kpi.outstandingFoot"),
    },
  ];

  const itemRows = report?.items ?? [];
  const invoiceRows = report?.invoices ?? [];
  const returnFacts = (report?.facts ?? []).filter((x) => x.kind === "return").sort((a, b) => b.date.localeCompare(a.date));
  const lossFacts = report?.lossLines ?? [];
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    const table = exportTable<ItemProfitRow>(itemRows, [
      { key: "code", label: "#", value: (r) => r.itemCode },
      { key: "item", label: tprh(locale, "prh.col.item"), value: (r) => (locale === "ar" ? r.nameAr : r.nameEn) },
      { key: "qty", label: tprh(locale, "prh.col.netQty"), align: "end", value: (r) => r.netUnits },
      ...metricExportCols<ItemProfitRow>(locale, c, canSeeCost),
    ]);
    return {
      documentId: `PROFIT-CUSTOMER-${customer?.code ?? customerId}-${f.to}`,
      title: `${tprh(locale, "prh.customer.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.customer"), value: `${name} (${customer?.code ?? customerId})` },
        { label: tprh(locale, "prh.col.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
        ...(receivable ? [{ label: tprh(locale, "prh.kpi.outstanding"), value: money(receivable.outstanding, c, locale) }] : []),
      ],
      ...table,
      totals: totalsExport(locale, c, t, canSeeCost),
      notes: tprh(locale, "prh.note.estimate"),
      fileStem: `profit-customer-${customer?.code ?? customerId}-${f.from}-${f.to}`,
    };
  }

  const hero = (
    <ReportHero
      eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
      title={name || " "}
      subtitle={
        <span dir="auto" suppressHydrationWarning>
          {tprh(locale, "prh.customer.title")} · <span dir="ltr">{customer?.code ?? ""}</span> · {ready ? formatDateRangeLabel(f.period, locale) : ""}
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
            <span className="hidden md:inline">{tprh(locale, "prh.customer.file")}</span>
          </Link>
          <Link href={salesReportCustomerHref(customerId, f.query)} className={BANNER_LINK_CLASS}>
            <BarChart3 className="size-3.5" aria-hidden />
            <span className="hidden md:inline">{tprh(locale, "prh.open.sales")}</span>
          </Link>
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report || report.facts.length === 0} compact align="end" /> : null}
          <EditCustomerButton customerId={customerId} />
          <NewOperationsMenu
            customerId={customerId}
            invoiceInitial={{ customerId, ...(f.warehouseId ? { warehouseId: f.warehouseId } : {}) }}
          />
        </>
      }
      kpis={<FinKpiRow tiles={canSeeProfit ? kpis : maskedKpis(locale)} />}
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
          <ProfitTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={SALES_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
          />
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
            rows={itemRows.map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, sub: r.itemCode, href: profitItemHref(r.itemId, f.query) }))}
          />
        </SectionSlot>
        <SectionSlot>
          <MarginByCard report={report} query={f.query} warehouseName={warehouseName} dimensions={["category", "brand"]} />
        </SectionSlot>
        <SectionSlot>
          <LossLinesCard lines={lossFacts} currency={c} />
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
              { id: "items", label: `${tprh(locale, "prh.tab.item")} (${formatCount(itemRows.length, locale)})` },
              { id: "invoices", label: `${tprh(locale, "prh.tab.invoice")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "returns", label: `${tprh(locale, "prh.tab.returns")} (${formatCount(returnFacts.length, locale)})` },
              { id: "loss", label: `${tprh(locale, "prh.tab.loss")} (${formatCount(lossFacts.length, locale)})` },
            ]}
          />
        }
      >
        {tab === "items" ? (
          <FinTable<ItemProfitRow>
            rows={itemRows}
            columns={itemProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => profitItemHref(r.itemId, f.query)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={1040}
          />
        ) : tab === "invoices" ? (
          <FinTable<InvoiceProfitRow>
            rows={invoiceRows}
            columns={invoiceProfitColumns(locale, c, canSeeCost, { showCustomer: false })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => salesInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={860}
          />
        ) : (
          <FinTable<ProfitFact>
            rows={tab === "returns" ? returnFacts : lossFacts}
            columns={factProfitColumns(locale, c, canSeeCost, { showItem: true, showCustomer: false })}
            rowKey={(r) => r.id}
            rowHref={(r) => (r.kind === "return" && r.returnId ? salesReturnsHref({ highlight: r.returnId }) : salesInvoiceDetailsHref(r.invoiceId))}
            rowLabel={(r) => `${r.kind === "return" ? (r.returnNumber ?? r.invoiceNumber) : r.invoiceNumber} · ${itemName(r.itemId, r.itemCode, locale)}`}
            empty={tab === "loss" ? <EmptyState icon={Table2} message={tprh(locale, "prh.loss.empty")} /> : empty}
            minWidth={940}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
