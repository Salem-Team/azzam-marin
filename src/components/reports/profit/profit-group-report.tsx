"use client";

import { useMemo, useState } from "react";
import { Boxes, Factory, Layers, Table2, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect } from "@/components/reports/financial/fin-shared";
import { NewOperationsMenu } from "@/components/reports/sales/sales-report-actions";
import {
  BackLink,
  CurrencyToggle,
  EmptyState,
  NotFoundCard,
  ReportHero,
  SalesReportPage,
  SegmentedControl,
  SalespersonSelect,
  WarehouseSelect,
  useCanSeeProfit,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/profit-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import {
  BRAND_NONE,
  brandKeyOf,
  brandNames,
  buildProfitReport,
  profitCustomerHref,
  profitItemHref,
  profitReportsHref,
  profitSeriesFor,
  type CostGapRow,
  type CustomerProfitRow,
  type ItemProfitRow,
  type ProfitFact,
  type SalesGranularity,
} from "@/lib/profit-reports-hub";
import { salesInvoiceDetailsHref } from "@/lib/record-routes";
import { autoGranularity, previousRange, SALES_GRANULARITIES } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { ItemCategoryId } from "@/types/catalog";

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
  categoryLabel,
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
  itemName,
  itemProfitColumns,
  metricExportCols,
  totalsExport,
} from "./profit-report-tables";

const CATEGORY_IDS: readonly ItemCategoryId[] = [
  "oils_supplies",
  "electrical",
  "rigging",
  "cooling_fluids",
  "coatings",
  "hardware",
  "hoses",
  "sealing",
  "engine_units",
  "other",
  "uncategorized",
];

type Tab = "items" | "customers" | "loss" | "gaps";

/** Category or brand profit drill-down (TA2-PFI-01-04). */
export function ProfitGroupReport({ kind, groupKey }: { kind: "category" | "brand"; groupKey: string }) {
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
  const [tab, setTab] = useState<Tab>("items");

  const key = kind === "brand" ? groupKey.trim().toLowerCase() || BRAND_NONE : groupKey;
  const validCategory = kind !== "category" || CATEGORY_IDS.includes(key as ItemCategoryId);
  const groupFilter = kind === "category" ? { categoryId: key } : { brandKey: key };
  const scope = { currency: f.currency, warehouseId: f.warehouseId || undefined, salespersonId: f.salespersonId || undefined, ...groupFilter };

  const report = useMemo(
    () => (ready && canSeeProfit && validCategory ? buildProfitReport({ from: f.from, to: f.to, ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, validCategory, f.from, f.to, f.currency, f.warehouseId, kind, key, token],
  );
  const prev = useMemo(
    () => (ready && canSeeProfit && validCategory ? buildProfitReport({ ...previousRange(f.from, f.to), ...scope }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, canSeeProfit, validCategory, f.from, f.to, f.currency, f.warehouseId, kind, key, token],
  );
  const series = useMemo(() => (report ? profitSeriesFor(report, granularity) : []), [report, granularity]);

  const back = profitReportsHref(f.query);
  const brandKnown = kind !== "brand" || key === BRAND_NONE || items.some((i) => brandKeyOf(i.manufacturer) === key);
  if (!validCategory) {
    return <NotFoundCard message={tprh(locale, "prh.category.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }
  if (ready && canSeeProfit && kind === "brand" && !brandKnown && report && report.facts.length === 0) {
    return <NotFoundCard message={tprh(locale, "prh.brand.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const names = kind === "brand" && ready ? brandNames(key) : null;
  const rawBrand = kind === "brand" ? items.find((i) => brandKeyOf(i.manufacturer) === key)?.manufacturer?.trim() : undefined;
  const title =
    kind === "category"
      ? categoryLabel(locale, key)
      : key === BRAND_NONE
        ? tprh(locale, "prh.brand.none")
        : names && names.nameEn !== key
          ? locale === "ar"
            ? names.nameAr
            : names.nameEn
          : (rawBrand ?? key);
  const kindTitle = tprh(locale, kind === "category" ? "prh.category.title" : "prh.brand.title");

  const itemRows = report?.items ?? [];
  const customerRows = report?.customers ?? [];
  const lossRows = report?.lossLines ?? [];
  const gapRows = report?.costGaps ?? [];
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
      documentId: `PROFIT-${kind.toUpperCase()}-${key}-${f.to}`,
      title: `${kindTitle} — ${title}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, kind === "category" ? "prh.col.category" : "prh.col.brand"), value: title },
        { label: tprh(locale, "prh.col.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      ...table,
      totals: totalsExport(locale, c, t, canSeeCost),
      notes: tprh(locale, "prh.note.estimate"),
      fileStem: `profit-${kind}-${key}-${f.from}-${f.to}`,
    };
  }

  const hero = (
    <ReportHero
      eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
      title={title || " "}
      subtitle={
        <span dir="auto" suppressHydrationWarning>
          {kindTitle} · {ready ? formatDateRangeLabel(f.period, locale) : ""}
        </span>
      }
      icon={kind === "category" ? Layers : Factory}
      actions={
        <>
          <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
          <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
          <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
          <SalespersonSelect value={f.salespersonId} onChange={f.setSalesperson} />
          <CurrencyToggle value={c} onChange={f.setCurrency} />
          {canSeeProfit ? <DocumentExportMenu getModel={getExportModel} disabled={!report || report.facts.length === 0} compact align="end" /> : null}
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
          <ProfitRankCard
            title={tprh(locale, "prh.rank.customers")}
            icon={Users}
            currency={c}
            rows={customerRows.map((r) => ({ row: r, label: locale === "ar" ? r.nameAr : r.nameEn, href: profitCustomerHref(r.customerId, f.query) }))}
          />
        </SectionSlot>
        <SectionSlot>
          <MarginByCard
            report={report}
            query={f.query}
            warehouseName={warehouseName}
            dimensions={kind === "category" ? ["brand", "warehouse"] : ["category", "warehouse"]}
          />
        </SectionSlot>
      </div>

      {gapRows.length > 0 ? (
        <div className="relative z-[1] min-w-0">
          <CostGapsCard gaps={gapRows} currency={c} itemHref={(id) => profitItemHref(id, f.query)} limit={3} />
        </div>
      ) : null}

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
              { id: "customers", label: `${tprh(locale, "prh.tab.customer")} (${formatCount(customerRows.length, locale)})` },
              { id: "loss", label: `${tprh(locale, "prh.tab.loss")} (${formatCount(lossRows.length, locale)})` },
              { id: "gaps", label: `${tprh(locale, "prh.tab.gaps")} (${formatCount(gapRows.length, locale)})` },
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
        ) : tab === "customers" ? (
          <FinTable<CustomerProfitRow>
            rows={customerRows}
            columns={customerProfitColumns(locale, c, canSeeCost)}
            rowKey={(r) => r.customerId}
            rowHref={(r) => profitCustomerHref(r.customerId, f.query)}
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
            rowHref={(r) => profitItemHref(r.itemId, f.query)}
            rowLabel={(r) => (locale === "ar" ? r.nameAr : r.nameEn)}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.gaps.empty")} />}
            minWidth={860}
          />
        )}
      </DashboardCard>
    </SalesReportPage>
  );
}
