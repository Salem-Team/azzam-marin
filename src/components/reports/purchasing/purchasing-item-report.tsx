"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Box, Coins, Container, FileText, Layers, Package, ReceiptText, ShoppingCart, Table2, Tag, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, type FinColumn, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  DeltaChip,
  EmptyState,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  WarehouseSelect,
  moneyCompact,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/purchasing-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import {
  autoGranularity,
  buildPoFulfilment,
  buildPurchaseReport,
  buildShipmentsReport,
  changePct,
  itemLandedCost,
  previousRange,
  PURCHASE_GRANULARITIES,
  purchaseSeriesFor,
  purchasingReportShipmentHref,
  purchasingReportSupplierHref,
  purchasingReportsHref,
  type InvoicePurchaseRow,
  type ItemLandedCost,
  type PoFulfilmentRow,
  type PurchaseGranularity,
  type SupplierPurchaseRow,
} from "@/lib/purchasing-reports-hub";
import { itemDetailsHref, purchaseInvoiceDetailsHref, purchaseOrderDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { DraftPurchaseInvoicesTable, EditItemButton, NewPurchasingMenu } from "./purchasing-report-actions";
import {
  FulfilmentCard,
  PurchaseTrendCard,
  PurchasingNotes,
  PurchasingNotFound,
  PurchasingReportPage,
  maskedMoney,
  nameOf,
  usePurchasingMasks,
  usePurchasingReportData,
} from "./purchasing-report-shared";
import { invoiceColumns, poColumns, supplierColumns, supplierLabel } from "./purchasing-report-tables";

type Tab = "invoices" | "suppliers" | "landed" | "po" | "drafts";
type LandedRow = ItemLandedCost["shipments"][number];

/** Item purchasing report — quantities, purchase cost history and landed cost (Annex §6.1 / §6.3 / §33). */
export function PurchasingItemReport({ itemId }: { itemId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = usePurchasingReportData();
  const masks = usePurchasingMasks();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: PurchaseGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("invoices");

  const item = ready ? getItemById(itemId) : undefined;
  const iid = item?.id ?? itemId;
  const scope = { from: f.from, to: f.to, currency: f.currency, warehouseId: f.warehouseId || undefined, itemId: iid };

  const report = useMemo(
    () => (ready ? buildPurchaseReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const prev = useMemo(
    () => (ready ? buildPurchaseReport({ ...scope, ...previousRange(f.from, f.to) }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const po = useMemo(
    () => (ready ? buildPoFulfilment(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const shipments = useMemo(
    () => (ready ? buildShipmentsReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, itemId, token],
  );
  const landed = useMemo(
    () => (ready ? itemLandedCost(iid, f.currency) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.currency, itemId, token],
  );
  const series = useMemo(() => (report ? purchaseSeriesFor(report, granularity) : []), [report, granularity]);

  const back = purchasingReportsHref(f.query);
  if (ready && !item) {
    return <PurchasingNotFound message={tprh(locale, "prh.item.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const row = report?.items.find((r) => r.itemId === iid) ?? null;
  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : "";
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const mm = (v: number | null) => maskedMoney(v, c, locale, masks.values);
  const ml = (v: number | null) => maskedMoney(v, c, locale, masks.landed);
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "qty",
      icon: Package,
      tone: "blue",
      label: tprh(locale, "prh.kpi.qty"),
      value: t ? formatCount(t.units, locale) : dash,
      footer: t ? `${formatCount(t.invoiceCount, locale)} ${tprh(locale, "prh.mix.invoices")}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.units, p.units)} /> : undefined,
    },
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "purple",
      label: tprh(locale, "prh.kpi.purchases"),
      value: t ? mm(t.purchases) : dash,
      footer: t && t.returns > 0.009 ? `${tprh(locale, "prh.kpi.returnsLess")}: ${mm(t.returns)}` : tprh(locale, "prh.kpi.purchasesFoot"),
    },
    {
      id: "avg",
      icon: Coins,
      tone: "green",
      label: tprh(locale, "prh.kpi.avgCost"),
      value: row ? mm(row.avgUnitCost) : dash,
      footer: row && masks.values ? `${tprh(locale, "prh.kpi.range")}: ${mm(row.minUnitCost)} – ${mm(row.maxUnitCost)}` : "",
    },
    {
      id: "last",
      icon: Tag,
      tone: "orange",
      label: tprh(locale, "prh.kpi.lastCost"),
      value: row ? mm(row.lastUnitCost) : dash,
      footer: row?.lastPurchase ? formatIsoDate(row.lastPurchase, locale) : "",
    },
    {
      id: "landed",
      icon: Layers,
      tone: "blue",
      label: tprh(locale, "prh.kpi.landed"),
      value: landed ? ml(landed.lastLandedCost) : dash,
      footer: landed && masks.landed ? (landed.lastLandedAt ? formatIsoDate(landed.lastLandedAt.slice(0, 10), locale) : tprh(locale, "prh.kpi.landedNone")) : "",
    },
    {
      id: "suppliers",
      icon: Users,
      tone: "purple",
      label: tprh(locale, "prh.col.suppliers"),
      value: t ? formatCount(t.supplierCount, locale) : dash,
      footer: shipments ? `${formatCount(shipments.count, locale)} ${tprh(locale, "prh.kpi.containers")}` : "",
    },
  ];

  const supplierRows = report?.suppliers ?? [];
  const invoiceRows = report?.invoices ?? [];
  const poRows = po?.rows ?? [];
  const landedRows = landed?.shipments ?? [];
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;

  const landedCols: FinColumn<LandedRow>[] = [
    {
      id: "number",
      header: tprh(locale, "prh.col.shipment"),
      mobile: "title",
      render: (r) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {r.number}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (r) => formatIsoDate(r.date, locale) },
    { id: "qty", header: tprh(locale, "prh.col.qty"), align: "end", render: (r) => formatCount(r.quantity, locale) },
    { id: "unit", header: tprh(locale, "prh.col.unitPrice"), align: "end", render: (r) => <span dir="ltr">{mm(r.unitCost)}</span> },
    {
      id: "landed",
      header: tprh(locale, "prh.col.landedUnit"),
      align: "end",
      mobile: "value",
      render: (r) => (
        <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">
          {ml(r.landedUnitCost)}
        </span>
      ),
    },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !item) return null;
    const v = masks.values;
    const money = (n: number) => maskedMoney(n, c, locale, true);
    return {
      documentId: `PURCHASING-ITEM-${item.itemCode}-${f.to}`,
      title: `${tprh(locale, "prh.item.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.item"), value: `${name} (${item.itemCode})` },
        { label: tprh(locale, "prh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      columns: [
        { key: "number", label: tprh(locale, "prh.col.invoice") },
        { key: "date", label: tprh(locale, "prh.col.date") },
        { key: "supplier", label: tprh(locale, "prh.col.supplier") },
        { key: "qty", label: tprh(locale, "prh.col.qty"), align: "end" },
        ...(v ? [{ key: "unit", label: tprh(locale, "prh.col.unitPrice"), align: "end" as const }, { key: "amount", label: tprh(locale, "prh.col.amount"), align: "end" as const }] : []),
      ],
      rows: invoiceRows.map((r) => ({
        cells: {
          number: r.number,
          date: formatIsoDate(r.date, locale),
          supplier: supplierLabel(r.supplierId, locale),
          qty: r.units,
          unit: money(r.units > 0 ? Math.round((r.amount / r.units) * 100) / 100 : 0),
          amount: money(r.amount),
        },
      })),
      totals: v ? [{ label: tprh(locale, "prh.kpi.purchases"), value: money(t.purchases) }] : [{ label: tprh(locale, "prh.kpi.qty"), value: String(t.units) }],
      fileStem: `purchasing-item-${item.itemCode}-${f.from}-${f.to}`,
    };
  }

  const costRows = [
    { id: "catalog", label: tprh(locale, "prh.item.catalogCost"), value: landed ? mm(landed.catalogCost) : dash },
    { id: "last", label: tprh(locale, "prh.item.lastPurchase"), value: row ? mm(row.lastUnitCost) : dash },
    { id: "landed", label: tprh(locale, "prh.item.lastLanded"), value: landed ? ml(landed.lastLandedCost) : dash, strong: true },
  ];

  return (
    <PurchasingReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning>
            {tprh(locale, "prh.item.title")}
            {item ? ` · ${item.itemCode}` : ""} · {ready ? formatDateRangeLabel(f.period, locale) : ""}
          </span>
        }
        icon={Box}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            {item ? (
              <Link href={itemDetailsHref(item.itemCode)} className={BANNER_LINK_CLASS}>
                <FileText className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tprh(locale, "prh.item.file")}</span>
              </Link>
            ) : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" />
            {item ? <EditItemButton item={item} /> : null}
            <NewPurchasingMenu />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {report ? <PurchasingNotes fxMissing={report.fxMissing} draftCount={report.drafts.length} voidCount={report.voidCount} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PurchaseTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={PURCHASE_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            showValues={masks.values}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <DashboardCard
            title={tprh(locale, "prh.item.cost")}
            icon={<Layers className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
          >
            <dl className="grid grid-cols-1 gap-2">
              {costRows.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2">
                  <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
                  <dd className={r.strong ? "text-[14px] font-extrabold tabular-nums text-[var(--am-blue-700)]" : "text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]"} dir="ltr">
                    {r.value}
                  </dd>
                </div>
              ))}
            </dl>
            {landedRows.length > 0 && masks.landed ? (
              <ul className="flex flex-col gap-1" role="list">
                {landedRows.slice(0, 3).map((r) => (
                  <li key={`${r.shipmentId}-${r.date}`} className="flex items-center justify-between gap-2 text-[11.5px]">
                    <Link href={purchasingReportShipmentHref(r.shipmentId, f.query)} className="am-focus-ring truncate rounded font-mono font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                      {r.number}
                    </Link>
                    <span className="tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {ml(r.unitCost)} → <span className="font-bold text-[var(--am-text-primary)]">{ml(r.landedUnitCost)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-auto text-[10.5px] leading-snug text-[var(--am-text-muted)]">{tprh(locale, "prh.item.costNote")}</p>
          </DashboardCard>
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.topSuppliers")}
            icon={Users}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={supplierRows.slice(0, 5).map((r) => ({
              id: r.supplierId,
              label: nameOf(r, locale),
              sub: `${formatCount(r.units, locale)} ${tprh(locale, "prh.col.qty")}${masks.values && r.units > 0 ? ` · ${mm(Math.round((r.purchases / r.units) * 100) / 100)}` : ""}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportSupplierHref(r.supplierId, f.query),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <FulfilmentCard po={po} currency={c} showValues={masks.values} />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.item.containers")}
            icon={Container}
            emptyMessage={tprh(locale, "prh.ship.empty")}
            rows={(shipments?.rows ?? []).slice(0, 5).map((r) => ({
              id: r.shipmentId,
              label: r.number,
              sub: `${r.containerNumber || "—"} · ${tprh(locale, `prh.status.${r.status}`)}`,
              value: r.expectedQty,
              display: `${formatCount(r.receivedQty, locale)} / ${formatCount(r.expectedQty, locale)}`,
              href: purchasingReportShipmentHref(r.shipmentId, f.query),
            }))}
          />
        </div>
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
              { id: "invoices", label: `${tprh(locale, "prh.tab.invoices")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "suppliers", label: `${tprh(locale, "prh.tab.supplier")} (${formatCount(supplierRows.length, locale)})` },
              { id: "landed", label: `${tprh(locale, "prh.tab.landed")} (${formatCount(landedRows.length, locale)})` },
              { id: "po", label: `${tprh(locale, "prh.tab.po")} (${formatCount(poRows.length, locale)})` },
              { id: "drafts", label: `${tprh(locale, "prh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "invoices" ? (
          <FinTable<InvoicePurchaseRow>
            rows={invoiceRows}
            columns={invoiceColumns(locale, c, masks, { showSupplier: true, warehouseName, unitPrice: true })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => purchaseInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={1000}
            footer={{
              label: tprh(locale, "prh.total"),
              cells: {
                units: formatCount(invoiceRows.reduce((s, r) => s + r.units, 0), locale),
                amount: <span dir="ltr">{mm(invoiceRows.reduce((s, r) => s + r.amount, 0))}</span>,
              },
            }}
          />
        ) : tab === "suppliers" ? (
          <FinTable<SupplierPurchaseRow>
            rows={supplierRows}
            columns={supplierColumns(locale, c, masks)}
            rowKey={(r) => r.supplierId}
            rowHref={(r) => purchasingReportSupplierHref(r.supplierId, f.query)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={880}
          />
        ) : tab === "landed" ? (
          <FinTable<LandedRow>
            rows={landedRows}
            columns={landedCols}
            rowKey={(r) => `${r.shipmentId}-${r.date}`}
            rowHref={(r) => purchasingReportShipmentHref(r.shipmentId, f.query)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Layers} message={tprh(locale, "prh.kpi.landedNone")} />}
            minWidth={620}
          />
        ) : tab === "po" ? (
          <FinTable<PoFulfilmentRow>
            rows={poRows}
            columns={poColumns(locale, c, masks, true)}
            rowKey={(r) => r.poId}
            rowHref={(r) => purchaseOrderDetailsHref(r.poId)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={ReceiptText} message={tprh(locale, "prh.po.empty")} />}
            minWidth={900}
          />
        ) : (
          <DraftPurchaseInvoicesTable rows={report?.drafts ?? []} showValues={masks.values} />
        )}
      </DashboardCard>
    </PurchasingReportPage>
  );
}
