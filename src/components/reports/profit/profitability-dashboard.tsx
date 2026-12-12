"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, Container, Gauge, PercentCircle, ShieldOff, Table2, Truck, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinColumn } from "@/components/reports/financial/fin-shared";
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
  moneyCompact,
  periodLabel,
  useCanSeeProfit,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { RecordCardLink } from "@/components/ui/record-row";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tif, type ImportFinanceKey } from "@/i18n/import-finance";
import { tprh, type ProfitReportsHubKey } from "@/i18n/profit-reports-hub";
import { buildContainerSummaryRows, type ContainerSummaryRow } from "@/lib/container-ops";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  buildProfitReport,
  profitCustomerHref,
  profitItemHref,
  profitPeriodHref,
  profitReportsHref,
  profitSeriesFor,
  supplierProfitOf,
  type ProfitSeriesPoint,
  type SalesGranularity,
  type SupplierProfitRow,
} from "@/lib/profit-reports-hub";
import { importShipmentDetailsHref, supplierDetailsHref } from "@/lib/record-routes";
import { previousRange } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  MarginByCard,
  MarginMarkupCard,
  ProfitNotes,
  ProfitRankCard,
  ProfitRestricted,
  ProfitTrendCard,
  SectionSlot,
  maskedKpis,
  profitKpis,
  useCanSeeCost,
  useCanSeeSupplierProfit,
  useProfitReportData,
  useWarehouseName,
} from "./profit-report-shared";
import { exportTable, metricExportCols, periodColumns, supplierProfitColumns, totalsExport, type ExportCol } from "./profit-report-tables";

/** TA2-PFD-01 — daily / monthly / annual (fiscal year via the FY selector). */
const DASH_GRANULARITIES: readonly SalesGranularity[] = ["day", "month", "year"];

type Tab = "period" | "supplier" | "container";

function dashGranularity(from: string, to: string): SalesGranularity {
  const days = Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;
  if (days <= 31) return "day";
  if (days <= 800) return "month";
  return "year";
}

/**
 * Profitability dashboard (Annex 02 Module 13 · TA2-PFD-01…03, TA-12-08).
 * Consumes the profit hub calculations; KPI cards drill into Module 01 reports.
 */
export function ProfitabilityDashboard() {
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
  const granularity = gState?.key === rangeKey ? gState.g : dashGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("period");

  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined };
  const report = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ from: f.from, to: f.to, ...scope }, "month") : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ ...previousRange(f.from, f.to), ...scope }, "month") : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const suppliers = useMemo(
    () => (report && canSeeSupplier ? supplierProfitOf(report.facts, report.totals.netSales) : null),
    [report, canSeeSupplier],
  );
  const containers = useMemo(
    () => (ready && canSeeProfit ? buildContainerSummaryRows(f.period) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, token],
  );
  const series = useMemo(() => (report ? profitSeriesFor(report, granularity) : []), [report, granularity]);

  const c = f.currency;
  const q = f.query;
  const t = report?.totals;
  const periodRows = series.filter((p) => p.invoiceCount > 0 || p.netSales !== 0);
  const supplierRows = suppliers?.rows ?? [];

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    const table =
      tab === "period"
        ? exportTable<ProfitSeriesPoint>(periodRows, [
            { key: "period", label: tprh(locale, "prh.col.period"), value: (r) => periodLabel(r.key, locale) },
            { key: "inv", label: tprh(locale, "prh.col.invoices"), align: "end", value: (r) => r.invoiceCount },
            ...(metricExportCols(locale, c, canSeeCost) as unknown as ExportCol<ProfitSeriesPoint>[]),
          ])
        : tab === "supplier"
          ? exportTable<SupplierProfitRow>(supplierRows, [
              { key: "code", label: "#", value: (r) => r.code },
              { key: "sup", label: tprh(locale, "prh.col.supplier"), value: (r) => (locale === "ar" ? r.nameAr : r.nameEn) },
              { key: "method", label: tprh(locale, "prh.col.method"), value: (r) => tprh(locale, `prh.sup.method.${r.method}` as ProfitReportsHubKey) },
              ...metricExportCols<SupplierProfitRow>(locale, c, canSeeCost),
            ])
          : exportTable<ContainerSummaryRow>(containers, [
              { key: "ship", label: "#", value: (r) => r.shipmentNumber },
              { key: "ctr", label: tprh(locale, "prh.col.container"), value: (r) => r.containerNumber || "—" },
              { key: "sup", label: tprh(locale, "prh.col.supplier"), value: (r) => (locale === "ar" ? r.supplierNameAr : r.supplierNameEn) },
              { key: "status", label: tprh(locale, "prh.col.status"), value: (r) => tif(locale, `ish.status.${r.status}` as ImportFinanceKey) },
              { key: "profit", label: tprh(locale, "prh.col.profit"), value: () => tprh(locale, "prh.bridge.unavailable") },
            ]);
    const tabLabel = tprh(locale, `prh.tab.${tab}` as ProfitReportsHubKey);
    return {
      documentId: `PROFITABILITY-${tab.toUpperCase()}-${f.to}`,
      title: tprh(locale, "prh.export.dash"),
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
      fileStem: `profitability-${tab}-${f.from}-${f.to}`,
    };
  }

  const hero = (
    <ReportHero
      title={tprh(locale, "prh.dash.title")}
      subtitle={tprh(locale, "prh.dash.tagline")}
      icon={Gauge}
      actions={
        <>
          <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
          <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
          <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
          <CurrencyToggle value={c} onChange={f.setCurrency} />
          <Link href={profitReportsHref(q)} className={BANNER_LINK_CLASS}>
            <PercentCircle className="size-3.5" aria-hidden />
            <span className="hidden md:inline">{tprh(locale, "prh.open.reports")}</span>
          </Link>
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report} compact align="end" /> : null}
          <NewOperationsMenu invoiceInitial={f.warehouseId ? { warehouseId: f.warehouseId } : undefined} />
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

  const containerCols: FinColumn<ContainerSummaryRow>[] = [
    {
      id: "ship",
      header: tprh(locale, "prh.col.container"),
      mobile: "title",
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
            {r.shipmentNumber}
          </span>
          {r.containerNumber ? (
            <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
              {r.containerNumber}
            </span>
          ) : null}
        </span>
      ),
    },
    { id: "sup", header: tprh(locale, "prh.col.supplier"), render: (r) => (locale === "ar" ? r.supplierNameAr : r.supplierNameEn) },
    { id: "status", header: tprh(locale, "prh.col.status"), render: (r) => <StatusBadge label={tif(locale, `ish.status.${r.status}` as ImportFinanceKey)} tone={r.stockPosted ? "delivered" : "inTransit"} /> },
    ...(canSeeCost
      ? [
          {
            id: "goods",
            header: tprh(locale, "prh.ctr.goods"),
            align: "end" as const,
            render: (r: ContainerSummaryRow) => <span dir="ltr">{money(r.goodsValueUsd, "USD", locale)}</span>,
          },
        ]
      : []),
    {
      id: "profit",
      header: tprh(locale, "prh.col.profit"),
      align: "end",
      mobile: "value",
      render: () => <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tprh(locale, "prh.bridge.unavailable")}</span>,
    },
  ];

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
            granularities={DASH_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            onOpen={(key) => router.push(profitPeriodHref(key, q))}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <MarginMarkupCard totals={t ?? null} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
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
        <SectionSlot>
          {canSeeSupplier ? (
            <ProfitRankCard
              title={tprh(locale, "prh.rank.suppliers")}
              icon={Truck}
              currency={c}
              rows={supplierRows.map((r) => ({
                row: r,
                label: locale === "ar" ? r.nameAr : r.nameEn,
                sub: tprh(locale, `prh.sup.method.${r.method}` as ProfitReportsHubKey),
                href: supplierDetailsHref(r.supplierId),
              }))}
            />
          ) : (
            <DashboardCard
              title={tprh(locale, "prh.rank.suppliers")}
              icon={<Truck className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0"
              bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            >
              <EmptyState icon={ShieldOff} message={tprh(locale, "prh.sup.restricted")} />
            </DashboardCard>
          )}
        </SectionSlot>
      </div>

      <div className="relative z-[1] grid min-w-0 gap-3 md:grid-cols-2">
        <SectionSlot>
          <MarginByCard report={report} query={q} warehouseName={warehouseName} />
        </SectionSlot>
        <SectionSlot>
          <DashboardCard
            title={`${tprh(locale, "prh.ctr.title")} (${formatCount(containers.length, locale)})`}
            icon={<Container className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            <p className="border-b border-[var(--am-border-default)] px-3.5 py-2 text-[11px] font-medium text-[var(--am-text-secondary)]">{tprh(locale, "prh.ctr.unavailable")}</p>
            {containers.length === 0 ? (
              <EmptyState icon={Container} message={tprh(locale, "prh.ctr.empty")} />
            ) : (
              <ul className="divide-y divide-[var(--am-border-default)]" role="list">
                {containers.slice(0, 5).map((r) => (
                  <li key={r.shipmentId}>
                    <RecordCardLink href={importShipmentDetailsHref(r.shipmentId)} label={r.shipmentNumber} className="px-3.5 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {r.shipmentNumber}
                          </span>
                          <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">{locale === "ar" ? r.supplierNameAr : r.supplierNameEn}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {canSeeCost ? (
                            <span className="text-[11px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                              {moneyCompact(r.goodsValueUsd, "USD", locale)}
                            </span>
                          ) : null}
                          <StatusBadge label={tif(locale, `ish.status.${r.status}` as ImportFinanceKey)} tone={r.stockPosted ? "delivered" : "inTransit"} />
                        </span>
                      </div>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            )}
          </DashboardCard>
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
              { id: "period", label: `${tprh(locale, "prh.tab.period")} · ${tprh(locale, `prh.g.${granularity}` as ProfitReportsHubKey)}` },
              ...(canSeeSupplier ? [{ id: "supplier" as const, label: `${tprh(locale, "prh.tab.supplier")} (${formatCount(supplierRows.length, locale)})` }] : []),
              { id: "container", label: `${tprh(locale, "prh.tab.container")} (${formatCount(containers.length, locale)})` },
            ]}
          />
        }
      >
        {tab === "period" ? (
          <FinTable<ProfitSeriesPoint>
            rows={periodRows}
            columns={periodColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.key}
            rowHref={(r) => profitPeriodHref(r.key, q)}
            rowLabel={(r) => periodLabel(r.key, locale)}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />}
            minWidth={760}
          />
        ) : tab === "supplier" && canSeeSupplier ? (
          <>
            <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
              {tprh(locale, "prh.sup.note")}
              {suppliers && suppliers.unattributedItems > 0 ? (
                <>
                  {" · "}
                  {tprh(locale, "prh.sup.unattributed")}: <span dir="ltr">{money(suppliers.unattributedNetSales, c, locale)}</span> ({formatCount(suppliers.unattributedItems, locale)}{" "}
                  {tprh(locale, "prh.kpi.items")})
                </>
              ) : null}
            </p>
            <FinTable<SupplierProfitRow>
              rows={supplierRows}
              columns={supplierProfitColumns(locale, c, canSeeCost)}
              rowKey={(r) => r.supplierId}
              rowHref={(r) => supplierDetailsHref(r.supplierId)}
              rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
              empty={<EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />}
              minWidth={960}
            />
          </>
        ) : (
          <FinTable<ContainerSummaryRow>
            rows={containers}
            columns={containerCols}
            rowKey={(r) => r.shipmentId}
            rowHref={(r) => importShipmentDetailsHref(r.shipmentId)}
            rowLabel={(r) => r.shipmentNumber}
            empty={<EmptyState icon={Container} message={tprh(locale, "prh.ctr.empty")} />}
            minWidth={720}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
