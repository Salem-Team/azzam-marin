"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, CalendarRange, Container, HandCoins, Package, ReceiptText, Scale, Search, ShoppingCart, Table2, Truck, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  CurrencyToggle,
  DeltaChip,
  EmptyState,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  WarehouseSelect,
  moneyCompact,
  periodLabel,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh, type PurchasingReportsHubKey } from "@/i18n/purchasing-reports-hub";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import {
  autoGranularity,
  buildPayables,
  buildPoFulfilment,
  buildPurchaseReport,
  buildShipmentsReport,
  changePct,
  previousRange,
  PURCHASE_GRANULARITIES,
  purchaseSeriesFor,
  purchasingReportItemHref,
  purchasingReportPeriodHref,
  purchasingReportShipmentHref,
  purchasingReportSupplierHref,
  type ItemPurchaseRow,
  type PayablesSummary,
  type PoFulfilmentRow,
  type PurchaseGranularity,
  type PurchaseReport,
  type PurchaseSeriesPoint,
  type ShipmentReportRow,
  type ShipmentsReport,
  type SupplierPurchaseRow,
} from "@/lib/purchasing-reports-hub";
import { purchaseOrderDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

import { DraftPurchaseInvoicesTable, NewPurchasingMenu } from "./purchasing-report-actions";
import {
  CardSkeleton,
  ContainersCard,
  FulfilmentCard,
  PaymentTermsCard,
  PurchaseTrendCard,
  PurchasesBridgeCard,
  PurchasingNotes,
  PurchasingReportPage,
  maskedMoney,
  nameOf,
  usePurchasingMasks,
  usePurchasingReportData,
  type PurchasingMasks,
} from "./purchasing-report-shared";
import { itemColumns, periodColumns, poColumns, shipmentColumns, supplierColumns, supplierLabel } from "./purchasing-report-tables";
import { draftsNotExportedTitle } from "@/i18n/ui-reasons";

type DetailTab = "period" | "supplier" | "item" | "container" | "po" | "drafts";

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/* ─────────────────────────── KPIs ─────────────────────────── */

export function purchasingKpis(
  report: PurchaseReport | null,
  prev: PurchaseReport | null,
  payables: PayablesSummary | null,
  shipments: ShipmentsReport | null,
  locale: Locale,
  m: PurchasingMasks,
): FinKpi[] {
  const t = report?.totals;
  const c = report?.filters.currency ?? "EGP";
  const p = prev?.totals;
  const mm = (v: number | null) => maskedMoney(v, c, locale, m.values);
  const dash = "—";
  return [
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "blue",
      label: tprh(locale, "prh.kpi.purchases"),
      value: t ? mm(t.purchases) : dash,
      footer: t
        ? t.returns > 0.009
          ? `${tprh(locale, "prh.kpi.returnsLess")}: ${mm(t.returns)}`
          : `${tprh(locale, "prh.kpi.credit")}: ${formatShare(t.creditPct, locale)} ${tprh(locale, "prh.kpi.ofPurchases")}`
        : "",
      footerEnd: t && p && m.values ? <DeltaChip value={changePct(t.purchases, p.purchases)} /> : undefined,
    },
    {
      id: "invoices",
      icon: ReceiptText,
      tone: "purple",
      label: tprh(locale, "prh.kpi.invoices"),
      value: t ? formatCount(t.invoiceCount, locale) : dash,
      footer: t ? `${tprh(locale, "prh.kpi.avg")}: ${mm(t.avgInvoice)}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.invoiceCount, p.invoiceCount)} /> : undefined,
    },
    {
      id: "units",
      icon: Package,
      tone: "green",
      label: tprh(locale, "prh.kpi.units"),
      value: t ? formatCount(t.units, locale) : dash,
      footer: t ? `${formatCount(t.itemCount, locale)} ${tprh(locale, "prh.kpi.items")} · ${formatCount(t.supplierCount, locale)} ${tprh(locale, "prh.kpi.suppliers")}` : "",
    },
    {
      id: "paid",
      icon: HandCoins,
      tone: "green",
      label: tprh(locale, "prh.kpi.paid"),
      value: report ? mm(report.paidTotal) : dash,
      footer: report ? `${formatCount(report.payments.length, locale)} · ${tprh(locale, "prh.kpi.paidFoot")}` : "",
    },
    {
      id: "ap",
      icon: Scale,
      tone: payables && payables.overdue > 0 ? "red" : "orange",
      label: tprh(locale, "prh.kpi.outstanding"),
      value: payables ? mm(payables.outstanding) : dash,
      footer: payables ? `${tprh(locale, "prh.kpi.overdue")}: ${mm(payables.overdue)} · ${formatCount(payables.openInvoices, locale)} ${tprh(locale, "prh.kpi.openInvoices")}` : "",
    },
    {
      id: "containers",
      icon: Container,
      tone: shipments && shipments.delayed > 0 ? "red" : "purple",
      label: tprh(locale, "prh.kpi.containers"),
      value: shipments ? formatCount(shipments.count, locale) : dash,
      footer: shipments
        ? `${formatCount(shipments.inTransit, locale)} ${tprh(locale, "prh.kpi.inTransit")} · ${formatCount(shipments.delayed, locale)} ${tprh(locale, "prh.kpi.delayed")}`
        : "",
    },
  ];
}

/* ─────────────────────────── Page ─────────────────────────── */

export function PurchasingReportsOverview() {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = usePurchasingReportData();
  const masks = usePurchasingMasks();
  const f = useReportFilters();
  const warehouses = useWarehouses();

  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: PurchaseGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<DetailTab>("period");
  const [search, setSearch] = useState("");

  const scope = { from: f.from, to: f.to, currency: f.currency, warehouseId: f.warehouseId || undefined };
  const report = useMemo(
    () => (ready ? buildPurchaseReport(scope) : null),
    // Store snapshots: recompute whenever any linked document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(
    () => (ready ? buildPurchaseReport({ ...scope, ...previousRange(f.from, f.to) }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const payables = useMemo(
    () => (ready ? buildPayables(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.currency, f.warehouseId, token],
  );
  const po = useMemo(
    () => (ready ? buildPoFulfilment(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const shipments = useMemo(
    () => (ready ? buildShipmentsReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, token],
  );
  const series = useMemo(() => (report ? purchaseSeriesFor(report, granularity) : []), [report, granularity]);

  const kpis = purchasingKpis(report, prev, payables, shipments, locale, masks);
  const c = f.currency;
  const q = f.query;
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };

  const tokens = normalizeSearch(search).split(/\s+/).filter(Boolean);
  const match = (hay: string) => tokens.every((tk) => normalizeSearch(hay).includes(tk));

  const periodRows = series.filter((p) => p.invoiceCount > 0).filter((p) => match(`${p.key} ${periodLabel(p.key, locale)}`));
  const supplierRows = (report?.suppliers ?? []).filter((r) => match(`${r.code} ${r.nameEn} ${r.nameAr}`));
  const itemRows = (report?.items ?? []).filter((r) => match(`${r.itemCode} ${r.nameEn} ${r.nameAr}`));
  const shipmentRows = (shipments?.rows ?? []).filter((r) => match(`${r.number} ${r.containerNumber} ${supplierLabel(r.supplierId, locale)}`));
  const poRows = (po?.rows ?? []).filter((r) => match(`${r.number} ${supplierLabel(r.supplierId, locale)}`));
  const draftRows = (report?.drafts ?? []).filter((d) => match(`${d.number} ${d.supplierInvoiceNumber} ${supplierLabel(d.supplierId, locale)}`));

  const t = report?.totals;
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;
  const totalLabel = tprh(locale, "prh.total");
  const mm = (v: number) => <span dir="ltr">{maskedMoney(v, c, locale, masks.values)}</span>;
  const sum = <T,>(rows: readonly T[], pick: (r: T) => number) => rows.reduce((s, r) => s + pick(r), 0);

  /* Export — current tab, current filters; protected values omitted when masked (TA2-CVP-02-03). */
  function getExportModel(): DocumentExportModel | null {
    if (!report || !t) return null;
    const v = masks.values;
    const meta = [
      { label: tprh(locale, "prh.period"), value: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}` },
      { label: tprh(locale, "prh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
      { label: tprh(locale, "prh.currency"), value: c },
    ];
    const money = (n: number | null) => maskedMoney(n, c, locale, true);
    const base = {
      documentId: `PURCHASING-REPORT-${tab.toUpperCase()}-${f.to}`,
      title: tprh(locale, "prh.export.title"),
      kindLabel: tprh(locale, `prh.tab.${tab}` as PurchasingReportsHubKey),
      subtitle: tprh(locale, `prh.tab.${tab}` as PurchasingReportsHubKey),
      locale,
      meta,
      totals: v
        ? [
            { label: tprh(locale, "prh.kpi.purchases"), value: money(t.purchases) },
            { label: tprh(locale, "prh.bridge.credit"), value: money(t.creditPurchases) },
            { label: tprh(locale, "prh.kpi.paid"), value: money(report.paidTotal) },
          ]
        : [{ label: tprh(locale, "prh.kpi.invoices"), value: String(t.invoiceCount) }],
      fileStem: `purchasing-report-${tab}-${f.from}-${f.to}`,
    };
    const col = (key: string, label: string, align?: "end") => ({ key, label, ...(align ? { align } : {}) });
    if (tab === "period") {
      return {
        ...base,
        subtitle: `${tprh(locale, "prh.tab.period")} · ${tprh(locale, `prh.g.${granularity}` as PurchasingReportsHubKey)}`,
        columns: [
          col("period", tprh(locale, "prh.col.period")),
          col("inv", tprh(locale, "prh.col.invoices"), "end"),
          col("units", tprh(locale, "prh.col.units"), "end"),
          ...(v ? [col("credit", tprh(locale, "prh.col.credit"), "end"), col("amount", tprh(locale, "prh.col.purchases"), "end")] : []),
        ],
        rows: periodRows.map((r) => ({
          cells: { period: periodLabel(r.key, locale), inv: r.invoiceCount, units: r.units, credit: money(r.creditPurchases), amount: money(r.purchases) },
        })),
      };
    }
    if (tab === "supplier") {
      return {
        ...base,
        columns: [
          col("code", "#"),
          col("supplier", tprh(locale, "prh.col.supplier")),
          col("inv", tprh(locale, "prh.col.invoices"), "end"),
          col("units", tprh(locale, "prh.col.units"), "end"),
          ...(v ? [col("amount", tprh(locale, "prh.col.purchases"), "end"), col("share", tprh(locale, "prh.col.share"), "end"), col("out", tprh(locale, "prh.col.outstanding"), "end")] : []),
        ],
        rows: supplierRows.map((r) => ({
          cells: {
            code: r.code,
            supplier: nameOf(r, locale),
            inv: r.invoices,
            units: r.units,
            amount: money(r.purchases),
            share: formatShare(r.sharePct, locale),
            out: money(payables?.bySupplier.get(r.supplierId)?.outstanding ?? 0),
          },
        })),
      };
    }
    if (tab === "item") {
      return {
        ...base,
        columns: [
          col("code", "#"),
          col("item", tprh(locale, "prh.col.item")),
          col("qty", tprh(locale, "prh.col.qty"), "end"),
          ...(v ? [col("avg", tprh(locale, "prh.col.avgCost"), "end"), col("last", tprh(locale, "prh.col.lastCost"), "end"), col("amount", tprh(locale, "prh.col.purchases"), "end")] : []),
        ],
        rows: itemRows.map((r) => ({
          cells: { code: r.itemCode, item: nameOf(r, locale), qty: r.units, avg: money(r.avgUnitCost), last: money(r.lastUnitCost), amount: money(r.purchases) },
        })),
      };
    }
    if (tab === "po") {
      return {
        ...base,
        columns: [
          col("po", tprh(locale, "prh.col.po")),
          col("date", tprh(locale, "prh.col.date")),
          col("supplier", tprh(locale, "prh.col.supplier")),
          col("status", tprh(locale, "prh.col.status")),
          col("ordered", tprh(locale, "prh.col.ordered"), "end"),
          col("received", tprh(locale, "prh.col.received"), "end"),
          col("invoiced", tprh(locale, "prh.col.invoiced"), "end"),
          ...(v ? [col("value", tprh(locale, "prh.col.value"), "end")] : []),
        ],
        rows: poRows.map((r) => ({
          cells: {
            po: r.number,
            date: formatIsoDate(r.orderDate, locale),
            supplier: supplierLabel(r.supplierId, locale),
            status: tprh(locale, `prh.postatus.${r.status}` as PurchasingReportsHubKey),
            ordered: r.orderedQty,
            received: r.receivedQty,
            invoiced: r.invoicedQty,
            value: money(r.orderedValue),
          },
        })),
      };
    }
    return {
      ...base,
      columns: [
        col("number", tprh(locale, "prh.col.shipment")),
        col("container", tprh(locale, "prh.col.container")),
        col("supplier", tprh(locale, "prh.col.supplier")),
        col("status", tprh(locale, "prh.col.status")),
        col("expected", tprh(locale, "prh.ship.expected"), "end"),
        col("received", tprh(locale, "prh.ship.received"), "end"),
        ...(v ? [col("goods", tprh(locale, "prh.col.goods"), "end")] : []),
        ...(masks.landed && v ? [col("charges", tprh(locale, "prh.col.charges"), "end"), col("landed", tprh(locale, "prh.col.landed"), "end")] : []),
      ],
      rows: shipmentRows.map((r) => ({
        cells: {
          number: r.number,
          container: r.containerNumber,
          supplier: supplierLabel(r.supplierId, locale),
          status: tprh(locale, `prh.status.${r.status}` as PurchasingReportsHubKey),
          expected: r.expectedQty,
          received: r.receivedQty,
          goods: money(r.goodsValue),
          charges: money(r.charges),
          landed: money(r.landedTotal),
        },
      })),
    };
  }

  const tabRows = { period: periodRows.length, supplier: supplierRows.length, item: itemRows.length, container: shipmentRows.length, po: poRows.length, drafts: draftRows.length }[tab];

  return (
    <PurchasingReportPage>
      <ReportHero
        title={tprh(locale, "prh.title")}
        subtitle={tprh(locale, "prh.tagline")}
        icon={Truck}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <DocumentExportMenu getModel={getExportModel} disabled={!report || tabRows === 0 || tab === "drafts"} disabledReason={tab === "drafts" ? draftsNotExportedTitle(locale) : undefined} compact align="end" />
            <NewPurchasingMenu />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {report ? <PurchasingNotes fxMissing={report.fxMissing + (po?.fxMissing ?? 0) + (shipments?.fxMissing ?? 0)} draftCount={report.drafts.length} voidCount={report.voidCount} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PurchaseTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={PURCHASE_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            onOpen={(key) => router.push(purchasingReportPeriodHref(key, q))}
            showValues={masks.values}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PaymentTermsCard mix={report?.paymentMix ?? []} currency={c} invoiceCount={t?.invoiceCount ?? 0} showValues={masks.values} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t && report ? (
            <PurchasesBridgeCard
              input={{ purchases: t.purchases, creditPurchases: t.creditPurchases, settledOnPost: t.settledOnPost, paidTotal: report.paidTotal, outstanding: payables?.outstanding ?? null }}
              currency={c}
              showValues={masks.values}
            />
          ) : (
            <CardSkeleton />
          )}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.topSuppliers")}
            icon={Users}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={(report?.suppliers ?? []).slice(0, 5).map((r) => ({
              id: r.supplierId,
              label: nameOf(r, locale),
              sub: `${formatCount(r.invoices, locale)} ${tprh(locale, "prh.mix.invoices")}${masks.values ? ` · ${formatShare(r.sharePct, locale)}` : ""}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportSupplierHref(r.supplierId, q),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.topItems")}
            icon={Boxes}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={(report?.items ?? []).slice(0, 5).map((r) => ({
              id: r.itemId,
              label: nameOf(r, locale),
              sub: `${r.itemCode} · ${formatCount(r.units, locale)} ${tprh(locale, "prh.col.qty")}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportItemHref(r.itemId, q),
            }))}
          />
        </div>
      </div>

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-2">
        <div className="flex min-h-[260px] min-w-0 flex-col [&>*]:flex-1">
          <FulfilmentCard po={po} currency={c} showValues={masks.values} />
        </div>
        <div className="flex min-h-[260px] min-w-0 flex-col [&>*]:flex-1">
          <ContainersCard report={shipments} currency={c} showValues={masks.values} showLanded={masks.landed} rowHref={(id) => purchasingReportShipmentHref(id, q)} />
        </div>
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
            <SegmentedControl<DetailTab>
              value={tab}
              onChange={setTab}
              label={tprh(locale, "prh.table.title")}
              options={[
                { id: "period", label: tprh(locale, "prh.tab.period") },
                { id: "supplier", label: tprh(locale, "prh.tab.supplier") },
                { id: "item", label: tprh(locale, "prh.tab.item") },
                { id: "container", label: tprh(locale, "prh.tab.container") },
                { id: "po", label: tprh(locale, "prh.tab.po") },
                { id: "drafts", label: `${tprh(locale, "prh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
              ]}
            />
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
                label={tprh(locale, "prh.period")}
                options={PURCHASE_GRANULARITIES.map((g) => ({ id: g, label: tprh(locale, `prh.g.${g}` as PurchasingReportsHubKey) }))}
              />
            </div>
            <FinTable<PurchaseSeriesPoint>
              rows={periodRows}
              columns={periodColumns(locale, c, masks)}
              rowKey={(r) => r.key}
              rowHref={(r) => purchasingReportPeriodHref(r.key, q)}
              rowLabel={(r) => periodLabel(r.key, locale)}
              empty={empty}
              minWidth={640}
              footer={{
                label: totalLabel,
                cells: {
                  inv: formatCount(sum(periodRows, (r) => r.invoiceCount), locale),
                  units: formatCount(sum(periodRows, (r) => r.units), locale),
                  credit: mm(sum(periodRows, (r) => r.creditPurchases)),
                  amount: mm(sum(periodRows, (r) => r.purchases)),
                },
              }}
            />
          </>
        ) : tab === "supplier" ? (
          <FinTable<SupplierPurchaseRow>
            rows={supplierRows}
            columns={supplierColumns(locale, c, masks, payables?.bySupplier)}
            rowKey={(r) => r.supplierId}
            rowHref={(r) => purchasingReportSupplierHref(r.supplierId, q)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={980}
            footer={{
              label: totalLabel,
              cells: {
                inv: formatCount(sum(supplierRows, (r) => r.invoices), locale),
                units: formatCount(sum(supplierRows, (r) => r.units), locale),
                credit: mm(sum(supplierRows, (r) => r.creditPurchases)),
                amount: mm(sum(supplierRows, (r) => r.purchases)),
              },
            }}
          />
        ) : tab === "item" ? (
          <FinTable<ItemPurchaseRow>
            rows={itemRows}
            columns={itemColumns(locale, c, masks)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => purchasingReportItemHref(r.itemId, q)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={940}
            footer={{
              label: totalLabel,
              cells: {
                units: formatCount(sum(itemRows, (r) => r.units), locale),
                amount: mm(sum(itemRows, (r) => r.purchases)),
              },
            }}
          />
        ) : tab === "container" ? (
          <FinTable<ShipmentReportRow>
            rows={shipmentRows}
            columns={shipmentColumns(locale, c, masks, true)}
            rowKey={(r) => r.shipmentId}
            rowHref={(r) => purchasingReportShipmentHref(r.shipmentId, q)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Container} message={tprh(locale, "prh.ship.empty")} />}
            minWidth={1040}
          />
        ) : tab === "po" ? (
          <FinTable<PoFulfilmentRow>
            rows={poRows}
            columns={poColumns(locale, c, masks, true)}
            rowKey={(r) => r.poId}
            rowHref={(r) => purchaseOrderDetailsHref(r.poId)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.po.empty")} />}
            minWidth={920}
          />
        ) : (
          <DraftPurchaseInvoicesTable rows={draftRows} showValues={masks.values} />
        )}
      </DashboardCard>
    </PurchasingReportPage>
  );
}
