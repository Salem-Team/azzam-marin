"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, CircleAlert, Coins, FileText, Package, PackageCheck, PercentCircle, Table2, Tag, TrendingUp, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinKpi } from "@/components/reports/financial/fin-shared";
import { EditItemButton, NewOperationsMenu } from "@/components/reports/sales/sales-report-actions";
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
import { tprh, type ProfitReportsHubKey } from "@/i18n/profit-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { resolveUnitCostEstimate } from "@/lib/profitability-math";
import {
  buildProfitReport,
  changePts,
  profitCustomerHref,
  profitReportsHref,
  profitSeriesFor,
  type CustomerProfitRow,
  type ProfitFact,
  type ReportCurrency,
  type SalesGranularity,
} from "@/lib/profit-reports-hub";
import { itemDetailsHref, salesInvoiceDetailsHref, salesReportItemHref, salesReturnsHref } from "@/lib/record-routes";
import { salesCustomerName } from "@/lib/sales-invoices-hub";
import { autoGranularity, changePct, previousRange, SALES_GRANULARITIES } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import {
  BasisBadge,
  BridgeSkeleton,
  ChangeChip,
  FixCostButton,
  MarginByCard,
  ProfitBridgeCard,
  ProfitNotes,
  ProfitRankCard,
  ProfitRestricted,
  ProfitTrendCard,
  PtsChip,
  SectionSlot,
  basisLabel,
  maskedKpis,
  pct,
  useCanSeeCost,
  useProfitReportData,
  useWarehouseName,
} from "./profit-report-shared";
import { customerProfitColumns, exportTable, factProfitColumns, totalsExport } from "./profit-report-tables";

type Tab = "customers" | "lines" | "returns" | "loss";

/** Item profit drill-down (TA2-PFI-01-01…06). */
export function ProfitItemReport({ itemId }: { itemId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = useProfitReportData();
  const canSeeProfit = useCanSeeProfit();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const items = useItems();
  const warehouses = useWarehouses();
  const warehouseName = useWarehouseName(warehouses);
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: SalesGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("customers");

  // From the live list so a saved cost refreshes the page immediately.
  const item = ready ? items.find((i) => i.id === itemId) : undefined;
  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, itemId };
  const report = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ from: f.from, to: f.to, ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const prev = useMemo(
    () => (ready && canSeeProfit ? buildProfitReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const series = useMemo(() => (report ? profitSeriesFor(report, granularity) : []), [report, granularity]);

  const back = profitReportsHref(f.query);
  if (ready && canSeeProfit && !item && report && report.facts.length === 0) {
    return <NotFoundCard message={tprh(locale, "prh.item.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const code = item?.itemCode ?? report?.facts[0]?.itemCode ?? itemId;
  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : code;
  const resolved = resolveUnitCostEstimate(item);
  const basis = resolved.basis === "missing" || resolved.unitCost <= 0 ? "missing" : resolved.basis;
  const unitCost = basis === "missing" ? null : (report?.facts.find((x) => x.kind === "sale" && x.cogs != null && x.quantity > 0) ?? null);
  // Unit cost in report currency: derived from a costed line (document-date FX), else the USD estimate.
  const unitCostReport = unitCost && unitCost.cogs != null ? unitCost.cogs / unitCost.quantity : c === "USD" && basis !== "missing" ? resolved.unitCost : null;
  const avgPrice = t && t.unitsSold > 0 ? t.invoiceNet / t.unitsSold : null;
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "qty",
      icon: PackageCheck,
      tone: "blue",
      label: tprh(locale, "prh.kpi.netQty"),
      value: t ? formatCount(t.netUnits, locale) : dash,
      footer: t ? `${formatCount(t.unitsSold, locale)} ${tprh(locale, "prh.kpi.qtySold")} · ${formatCount(t.unitsReturned, locale)} ${tprh(locale, "prh.kpi.returned")}` : "",
    },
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
      id: "cost",
      icon: Coins,
      tone: basis === "missing" ? "red" : "orange",
      label: tprh(locale, "prh.kpi.unitCost"),
      value: !canSeeCost ? tprh(locale, "prh.masked") : unitCostReport == null ? dash : money(unitCostReport, c, locale),
      footer: canSeeCost ? basisLabel(locale, basis) : "",
    },
    {
      id: "price",
      icon: Tag,
      tone: "purple",
      label: tprh(locale, "prh.kpi.avgPrice"),
      value: avgPrice == null ? dash : money(avgPrice, c, locale),
      footer:
        avgPrice != null && unitCostReport != null && canSeeCost
          ? `${tprh(locale, "prh.kpi.unitProfit")}: ${money(avgPrice - unitCostReport, c, locale)}`
          : "",
    },
    {
      id: "gp",
      icon: PercentCircle,
      tone: t?.grossProfit != null && t.grossProfit < 0 ? "red" : "green",
      label: tprh(locale, "prh.kpi.profit"),
      value: !t ? dash : t.grossProfit == null ? dash : money(t.grossProfit, c, locale),
      footer: t && t.grossProfit == null ? tprh(locale, "prh.kpi.costIncomplete") : "",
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
  ];

  const facts = report?.facts ?? [];
  const saleFacts = facts.filter((x) => x.kind === "sale").sort((a, b) => b.date.localeCompare(a.date));
  const returnFacts = facts.filter((x) => x.kind === "return").sort((a, b) => b.date.localeCompare(a.date));
  const lossFacts = report?.lossLines ?? [];
  const customerRows = report?.customers ?? [];
  const lineRows = tab === "lines" ? saleFacts : tab === "returns" ? returnFacts : lossFacts;
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    const table = exportTable<ProfitFact>([...saleFacts, ...returnFacts], [
      { key: "doc", label: tprh(locale, "prh.col.invoice"), value: (x) => (x.kind === "return" ? `${x.returnNumber} (${x.invoiceNumber})` : x.invoiceNumber) },
      { key: "date", label: tprh(locale, "prh.col.date"), value: (x) => formatIsoDate(x.date, locale) },
      { key: "customer", label: tprh(locale, "prh.col.customer"), value: (x) => salesCustomerName(x.customerId, locale) },
      { key: "qty", label: tprh(locale, "prh.col.qty"), align: "end", value: (x) => (x.kind === "return" ? -x.quantity : x.quantity) },
      { key: "net", label: tprh(locale, "prh.col.net"), align: "end", value: (x) => money(x.net, c, locale) },
      ...(canSeeCost ? [{ key: "cogs", label: tprh(locale, "prh.col.cogs"), align: "end" as const, value: (x: ProfitFact) => (x.cogs == null ? "—" : money(x.cogs, c, locale)) }] : []),
      { key: "gp", label: tprh(locale, "prh.col.profit"), align: "end", value: (x) => (x.profit == null ? "—" : money(x.profit, c, locale)) },
    ]);
    return {
      documentId: `PROFIT-ITEM-${code}-${f.to}`,
      title: `${tprh(locale, "prh.item.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.item"), value: `${name} (${code})` },
        ...(canSeeCost ? [{ label: tprh(locale, "prh.col.basis"), value: basisLabel(locale, basis) }] : []),
        { label: tprh(locale, "prh.col.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      ...table,
      totals: totalsExport(locale, c, t, canSeeCost),
      notes: tprh(locale, "prh.note.estimate"),
      fileStem: `profit-item-${code}-${f.from}-${f.to}`,
    };
  }

  const hero = (
    <ReportHero
      eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
      title={name || " "}
      subtitle={
        <span dir="auto" suppressHydrationWarning>
          {tprh(locale, "prh.item.title")} · <span dir="ltr">{code}</span> · {ready ? formatDateRangeLabel(f.period, locale) : ""}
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
              <span className="hidden md:inline">{tprh(locale, "prh.item.file")}</span>
            </Link>
          ) : null}
          <Link href={salesReportItemHref(itemId, f.query)} className={BANNER_LINK_CLASS}>
            <BarChart3 className="size-3.5" aria-hidden />
            <span className="hidden md:inline">{tprh(locale, "prh.open.sales")}</span>
          </Link>
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report || facts.length === 0} compact align="end" /> : null}
          {item && canSeeCost ? <EditItemButton item={item} /> : null}
          <NewOperationsMenu invoiceInitial={f.warehouseId ? { warehouseId: f.warehouseId } : undefined} />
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

      {item && basis === "missing" && canSeeCost ? (
        <div
          role="status"
          className="relative z-[1] flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2"
        >
          <span className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {tprh(locale, "prh.item.costMissing")}
          </span>
          <FixCostButton itemId={item.id} />
        </div>
      ) : report ? (
        <ProfitNotes report={report} />
      ) : null}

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
            title={tprh(locale, "prh.rank.customers")}
            icon={Users}
            currency={c}
            rows={customerRows.map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, href: profitCustomerHref(r.customerId, f.query) }))}
          />
        </SectionSlot>
        <SectionSlot>
          <MarginByCard report={report} query={f.query} warehouseName={warehouseName} dimensions={["warehouse"]} />
        </SectionSlot>
        <SectionSlot>
          <PriceVsCostCard avgPrice={avgPrice} unitCost={canSeeCost ? unitCostReport : null} basisBadge={canSeeCost ? <BasisBadge basis={basis} /> : null} currency={c} />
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
              { id: "customers", label: `${tprh(locale, "prh.tab.customer")} (${formatCount(customerRows.length, locale)})` },
              { id: "lines", label: `${tprh(locale, "prh.tab.lines")} (${formatCount(saleFacts.length, locale)})` },
              { id: "returns", label: `${tprh(locale, "prh.tab.returns")} (${formatCount(returnFacts.length, locale)})` },
              { id: "loss", label: `${tprh(locale, "prh.tab.loss")} (${formatCount(lossFacts.length, locale)})` },
            ]}
          />
        }
      >
        {tab === "customers" ? (
          <FinTable<CustomerProfitRow>
            rows={customerRows}
            columns={customerProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => profitCustomerHref(r.customerId, f.query)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={empty}
            minWidth={900}
          />
        ) : (
          <FinTable<ProfitFact>
            rows={lineRows}
            columns={factProfitColumns(locale, c, canSeeCost, { showItem: false, showCustomer: true })}
            rowKey={(r) => r.id}
            rowHref={(r) => (r.kind === "return" && r.returnId ? salesReturnsHref({ highlight: r.returnId }) : salesInvoiceDetailsHref(r.invoiceId))}
            rowLabel={(r) => (r.kind === "return" ? (r.returnNumber ?? r.invoiceNumber) : r.invoiceNumber)}
            empty={tab === "loss" ? <EmptyState icon={Table2} message={tprh(locale, "prh.loss.empty")} /> : empty}
            minWidth={940}
            footer={
              lineRows.length > 0 && tab !== "loss"
                ? {
                    label: tprh(locale, "prh.total"),
                    cells: {
                      qty: formatCount(lineRows.reduce((s, r) => s + (r.kind === "return" ? -r.quantity : r.quantity), 0), locale),
                      net: <span dir="ltr">{money(lineRows.reduce((s, r) => s + r.net, 0), c, locale)}</span>,
                    },
                  }
                : undefined
            }
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}

/** Average selling price vs estimate unit cost (TA2-PFI §2.2). */
function PriceVsCostCard({
  avgPrice,
  unitCost,
  basisBadge,
  currency,
}: {
  avgPrice: number | null;
  unitCost: number | null;
  basisBadge: React.ReactNode;
  currency: ReportCurrency;
}) {
  const { locale } = useLocale();
  const max = Math.max(1, avgPrice ?? 0, unitCost ?? 0);
  const unitProfit = avgPrice != null && unitCost != null ? avgPrice - unitCost : null;
  const rows: { id: string; label: ProfitReportsHubKey; value: number | null; color: string }[] = [
    { id: "price", label: "prh.kpi.avgPrice", value: avgPrice, color: "var(--am-chart-primary)" },
    { id: "cost", label: "prh.kpi.unitCost", value: unitCost, color: "var(--am-chart-muted)" },
  ];
  return (
    <DashboardCard
      title={tprh(locale, "prh.item.priceVsCost")}
      icon={<Tag className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-3 p-3.5"
      action={basisBadge}
    >
      {rows.map((r) => (
        <div key={r.id} className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-[12px] font-semibold text-[var(--am-text-secondary)]">{tprh(locale, r.label)}</span>
            <span className="shrink-0 text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {r.value == null ? "—" : money(r.value, currency, locale)}
            </span>
          </div>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
            <span className="block h-full rounded-full" style={{ width: `${r.value == null ? 0 : Math.max(2, (r.value / max) * 100)}%`, background: r.color }} />
          </span>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-1.5">
        <span className="text-[12px] font-bold text-[var(--am-text-primary)]">{tprh(locale, "prh.kpi.unitProfit")}</span>
        <span
          className={
            unitProfit == null
              ? "text-[13px] font-bold text-[var(--am-text-muted)]"
              : unitProfit < 0
                ? "text-[14px] font-extrabold tabular-nums text-[var(--am-danger-600)]"
                : "text-[14px] font-extrabold tabular-nums text-[var(--am-success-600)]"
          }
          dir="ltr"
        >
          {unitProfit == null ? "—" : money(unitProfit, currency, locale)}
        </span>
      </div>
    </DashboardCard>
  );
}
