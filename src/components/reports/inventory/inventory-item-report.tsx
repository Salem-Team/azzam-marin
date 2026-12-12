"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Activity, Boxes, ClipboardCheck, FileText, Gauge, Hourglass, Package, PackageMinus, PackagePlus, Table2, Wallet, Warehouse } from "lucide-react";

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
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tirh } from "@/i18n/inventory-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import type { TransferReportRow } from "@/lib/inventory-reports";
import {
  INVENTORY_GRANULARITIES,
  buildInventoryItemReport,
  changePct,
  inventoryReportsHref,
  inventoryReportWarehouseHref,
  itemSeriesFor,
  readInventoryData,
  type InventoryGranularity,
  type InventoryReportQuery,
  type ItemWarehouseRow,
  type LedgerRow,
} from "@/lib/inventory-reports-hub";
import { itemDetailsHref, stockMovementDetailsHref, stockTransferDetailsHref } from "@/lib/record-routes";
import { autoGranularity, previousRange } from "@/lib/sales-reports-hub";
import type { StocktakingItemHistoryRow } from "@/lib/stocktaking-reports";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { EditItemButton, NewInventoryMenu } from "./inventory-report-actions";
import {
  FactsCard,
  InventoryNotFound,
  InventoryNotes,
  InventoryReportPage,
  MovementTrendCard,
  QuantityBridgeCard,
  SignedQty,
  SlowClassBadge,
  StockStatusBadge,
  money,
  qty,
  unitMoney,
  useCanSeeCost,
  useInventoryReportData,
  warehouseLabel,
} from "./inventory-report-shared";
import { ledgerColumns, ledgerExportCols, transferColumns } from "./inventory-report-tables";

type Tab = "ledger" | "warehouses" | "transfers" | "counts";

export function InventoryItemReport({ itemId }: { itemId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = useInventoryReportData();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: InventoryGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("ledger");

  const warehouseId = f.warehouseId || undefined;
  const currency = canSeeCost ? f.currency : "USD";
  const report = useMemo(
    () => (ready ? buildInventoryItemReport(itemId, { from: f.from, to: f.to, currency, warehouseId }, undefined, readInventoryData()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, itemId, f.from, f.to, currency, warehouseId, token],
  );
  const prev = useMemo(
    () => (ready ? buildInventoryItemReport(itemId, { ...previousRange(f.from, f.to), currency, warehouseId }, undefined, readInventoryData()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, itemId, f.from, f.to, currency, warehouseId, token],
  );
  const series = useMemo(() => (report ? itemSeriesFor(report, granularity) : []), [report, granularity]);

  const q: InventoryReportQuery = { ...f.query, currency };
  const back = inventoryReportsHref(q);
  if (report && !report.item && !report.hasHistory) {
    return <InventoryNotFound message={tirh(locale, "irh.item.notFound")} backHref={back} backLabel={tirh(locale, "irh.back")} />;
  }

  const item = report?.item;
  const code = item?.itemCode ?? itemId;
  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : code;
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const whName = (id: string) => warehouseLabel(whById.get(id), locale, id);
  const r = report;
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "onhand",
      icon: Package,
      tone: r?.status === "out" ? "red" : r?.status === "low" ? "orange" : "blue",
      label: tirh(locale, "irh.kpi.onHand"),
      value: r ? qty(r.qty, locale) : dash,
      footer: r ? `${tirh(locale, "irh.kpi.min")} ${qty(r.minStock, locale)} · ${tirh(locale, `irh.status.${r.status}`)}` : "",
    },
    {
      id: "value",
      icon: Wallet,
      tone: "purple",
      label: tirh(locale, "irh.kpi.value"),
      value: !r ? dash : !canSeeCost ? tirh(locale, "irh.masked") : r.value == null ? dash : money(r.value, currency, locale),
      footer:
        !r || !canSeeCost
          ? ""
          : r.unitCost == null
            ? tirh(locale, r.unpriced === "fx" ? "irh.unpriced.fx" : "irh.unpriced.cost")
            : `${tirh(locale, "irh.kpi.unitCost")} ${unitMoney(r.unitCost, currency, locale)}${r.converted ? ` · ${tirh(locale, "irh.converted")}` : ""}`,
    },
    {
      id: "in",
      icon: PackagePlus,
      tone: "green",
      label: tirh(locale, "irh.kpi.in"),
      value: r ? qty(r.flows.inQty, locale) : dash,
      footer: r ? `${tirh(locale, "irh.kpi.receipts")} ${qty(r.flows.receipts, locale)} · ${tirh(locale, "irh.kpi.transfers")} ${qty(r.flows.transfersIn, locale)}` : "",
      footerEnd: r && prev ? <DeltaChip value={changePct(r.flows.inQty, prev.flows.inQty)} /> : undefined,
    },
    {
      id: "out",
      icon: PackageMinus,
      tone: "orange",
      label: tirh(locale, "irh.kpi.out.qty"),
      value: r ? qty(r.flows.outQty, locale) : dash,
      footer: r ? `${tirh(locale, "irh.kpi.issues")} ${qty(r.flows.issues, locale)} · ${tirh(locale, "irh.kpi.transfers")} ${qty(r.flows.transfersOut, locale)}` : "",
      footerEnd: r && prev ? <DeltaChip value={changePct(r.flows.outQty, prev.flows.outQty)} invert /> : undefined,
    },
    {
      id: "turn",
      icon: Gauge,
      tone: "blue",
      label: tirh(locale, "irh.kpi.turnover"),
      value: r ? (r.turnover == null ? dash : `${r.turnover}×`) : dash,
      footer: r ? `${tirh(locale, "irh.kpi.cover")}: ${r.daysCover == null ? dash : formatCount(r.daysCover, locale)}` : "",
    },
    {
      id: "idle",
      icon: Hourglass,
      tone: r?.slowClass === "slow" ? "red" : "green",
      label: tirh(locale, "irh.kpi.idle"),
      value: r ? (r.daysIdle == null ? dash : formatCount(r.daysIdle, locale)) : dash,
      footer: r ? (r.lastMovementAt ? `${tirh(locale, "irh.kpi.lastMove")} ${formatIsoDate(r.lastMovementAt.slice(0, 10), locale)}` : tirh(locale, "irh.kpi.never")) : "",
    },
  ];

  const singleWarehouse = Boolean(warehouseId);
  const ledgerCols = ledgerColumns({ locale, whById, singleWarehouse }, { showItem: false });
  const warehouseCols: FinColumn<ItemWarehouseRow>[] = [
    { id: "wh", header: tirh(locale, "irh.col.warehouse"), mobile: "title", render: (w) => <span className="font-bold text-[var(--am-text-primary)]">{warehouseLabel(w, locale)}</span> },
    { id: "status", header: tirh(locale, "irh.col.status"), mobile: "subtitle", render: (w) => <StockStatusBadge status={w.status} /> },
    { id: "open", header: tirh(locale, "irh.col.opening"), align: "end", render: (w) => <span dir="ltr">{qty(w.opening, locale)}</span> },
    { id: "in", header: tirh(locale, "irh.col.in"), align: "end", render: (w) => <span dir="ltr">{qty(w.inQty, locale)}</span> },
    { id: "out", header: tirh(locale, "irh.col.out"), align: "end", render: (w) => <span dir="ltr">{qty(w.outQty, locale)}</span> },
    { id: "close", header: tirh(locale, "irh.col.closing"), align: "end", render: (w) => <span dir="ltr">{qty(w.closing, locale)}</span> },
    { id: "qty", header: tirh(locale, "irh.col.qty"), align: "end", mobile: "value", render: (w) => <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">{qty(w.qty, locale)}</span> },
    ...(canSeeCost
      ? [{ id: "value", header: tirh(locale, "irh.col.value"), align: "end" as const, render: (w: ItemWarehouseRow) => <span dir="ltr">{w.value == null ? dash : money(w.value, currency, locale)}</span> }]
      : []),
    { id: "last", header: tirh(locale, "irh.col.lastMove"), render: (w) => (w.lastMovementAt ? formatDateTime(w.lastMovementAt, locale) : dash) },
  ];
  const countCols: FinColumn<StocktakingItemHistoryRow>[] = [
    { id: "session", header: tirh(locale, "irh.col.session"), mobile: "title", render: (c) => <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">{c.sessionNumber}</span> },
    { id: "date", header: tirh(locale, "irh.col.date"), mobile: "subtitle", render: (c) => formatDateTime(c.stocktakingAt, locale) },
    ...(singleWarehouse ? [] : [{ id: "wh", header: tirh(locale, "irh.col.warehouse"), render: (c: StocktakingItemHistoryRow) => whName(c.warehouseId) }]),
    { id: "sys", header: tirh(locale, "irh.col.system"), align: "end", render: (c) => <span dir="ltr">{c.snapshotQty == null ? dash : qty(c.snapshotQty, locale)}</span> },
    { id: "phy", header: tirh(locale, "irh.col.physical"), align: "end", render: (c) => <span dir="ltr">{c.physicalQty == null ? dash : qty(c.physicalQty, locale)}</span> },
    { id: "var", header: tirh(locale, "irh.col.variance"), align: "end", mobile: "value", render: (c) => (c.variance == null ? dash : <SignedQty value={c.variance} />) },
    { id: "adj", header: tirh(locale, "irh.kpi.adjustments"), align: "end", render: (c) => (c.finalPostedAdjustment == null ? dash : <SignedQty value={c.finalPostedAdjustment} />) },
  ];

  const empty = <EmptyState icon={Table2} message={tirh(locale, "irh.empty")} />;
  const tabs: { id: Tab; label: string }[] = [
    { id: "ledger", label: `${tirh(locale, "irh.view.ledger")} (${formatCount(r?.ledger.length ?? 0, locale)})` },
    { id: "warehouses", label: `${tirh(locale, "irh.view.warehouses")} (${formatCount(r?.warehouses.length ?? 0, locale)})` },
    { id: "transfers", label: `${tirh(locale, "irh.view.transfers")} (${formatCount(r?.transfers.length ?? 0, locale)})` },
    { id: "counts", label: `${tirh(locale, "irh.item.counts")} (${formatCount(r?.counts.length ?? 0, locale)})` },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!r) return null;
    const cols = ledgerExportCols(locale, whById);
    return {
      documentId: `INVENTORY-ITEM-${code}-${f.to}`,
      title: `${tirh(locale, "irh.item.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tirh(locale, "irh.export.title"),
      locale,
      meta: [
        { label: tirh(locale, "irh.col.item"), value: `${name} (${code})` },
        { label: tirh(locale, "irh.warehouse"), value: warehouseId ? whName(warehouseId) : tirh(locale, "irh.allWarehouses") },
        ...(canSeeCost ? [{ label: tirh(locale, "irh.currency"), value: currency }] : []),
      ],
      columns: cols.map(({ key, label, align }) => ({ key, label, align })),
      rows: r.ledger.map((row) => ({ cells: Object.fromEntries(cols.map((c) => [c.key, c.value(row)])) })),
      totals: [
        { label: tirh(locale, "irh.bridge.opening"), value: qty(r.opening, locale) },
        { label: tirh(locale, "irh.kpi.in"), value: qty(r.flows.inQty, locale) },
        { label: tirh(locale, "irh.kpi.out.qty"), value: qty(r.flows.outQty, locale) },
        { label: tirh(locale, "irh.bridge.closing"), value: qty(r.closing, locale) },
        ...(canSeeCost && r.value != null ? [{ label: tirh(locale, "irh.kpi.value"), value: money(r.value, currency, locale) }] : []),
      ],
      fileStem: `inventory-item-${code}-${f.from}-${f.to}`,
    };
  }

  return (
    <InventoryReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tirh(locale, "irh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning>
            {tirh(locale, "irh.item.title")} · <span dir="ltr">{code}</span> · {ready ? formatDateRangeLabel(f.period, locale) : ""}
          </span>
        }
        icon={Package}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            {canSeeCost ? <CurrencyToggle value={f.currency} onChange={f.setCurrency} /> : null}
            {item ? (
              <Link href={itemDetailsHref(item.itemCode)} className={BANNER_LINK_CLASS}>
                <FileText className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tirh(locale, "irh.item.file")}</span>
              </Link>
            ) : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!r || r.ledger.length === 0} compact align="end" />
            {item ? <EditItemButton item={item} /> : null}
            <NewInventoryMenu warehouseId={warehouseId} />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {r ? (
        <InventoryNotes
          totals={{
            pricedLines: r.unitCost != null && r.warehouses.length > 0 ? 1 : 0,
            unpricedLines: r.unitCost == null && r.warehouses.length > 0 ? 1 : 0,
            fxMissingLines: r.unpriced === "fx" && r.warehouses.length > 0 ? 1 : 0,
            convertedLines: r.converted ? 1 : 0,
            flows: r.flows,
            openCounts: 0,
          }}
          canSeeCost={canSeeCost}
          showCounts={false}
        />
      ) : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <MovementTrendCard series={series} granularity={granularity} granularities={INVENTORY_GRANULARITIES} onGranularity={(g) => setGState({ key: rangeKey, g })} />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <RankedListCard
            title={tirh(locale, "irh.byWarehouse")}
            icon={Warehouse}
            emptyMessage={tirh(locale, "irh.empty")}
            rows={(r?.warehouses ?? []).map((w) => ({
              id: w.warehouseId,
              label: warehouseLabel(w, locale),
              sub: `${tirh(locale, "irh.col.in")} ${qty(w.inQty, locale)} · ${tirh(locale, "irh.col.out")} ${qty(w.outQty, locale)}`,
              value: w.qty,
              display: qty(w.qty, locale),
              href: inventoryReportWarehouseHref(w.warehouseId, q),
            }))}
          />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">{r ? <QuantityBridgeCard opening={r.opening} closing={r.closing} flows={r.flows} /> : <div aria-hidden />}</div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <FactsCard
            title={tirh(locale, "irh.item.profile")}
            icon={Activity}
            rows={[
              { id: "class", label: tirh(locale, "irh.item.slowClass"), value: r?.slowClass ? <SlowClassBadge value={r.slowClass} /> : dash },
              { id: "inb", label: tirh(locale, "irh.item.lastReceipt"), value: r?.lastInboundAt ? formatDateTime(r.lastInboundAt, locale) : dash },
              { id: "iss", label: tirh(locale, "irh.item.lastIssue"), value: r?.lastIssueAt ? formatDateTime(r.lastIssueAt, locale) : dash },
              { id: "avg", label: tirh(locale, "irh.item.avgDaily"), value: <span dir="ltr">{r ? qty(r.avgDailyIssue, locale) : dash}</span> },
              { id: "cover", label: tirh(locale, "irh.kpi.cover"), value: <span dir="ltr">{r?.daysCover == null ? dash : formatCount(r.daysCover, locale)}</span> },
              { id: "sold", label: tirh(locale, "irh.item.netSold"), value: <span dir="ltr">{r ? qty(r.netSold, locale) : dash}</span> },
              ...(canSeeCost
                ? [
                    {
                      id: "basis",
                      label: tirh(locale, "irh.item.costBasis"),
                      value: <span dir="ltr">{r?.unitCost == null ? dash : unitMoney(r.unitCost, currency, locale)}</span>,
                    },
                    {
                      id: "landed",
                      label: tirh(locale, "irh.item.lastLanded"),
                      value: <span dir="ltr">{item?.lastLandedCostUsd != null ? unitMoney(item.lastLandedCostUsd, "USD", locale) : dash}</span>,
                    },
                  ]
                : []),
            ]}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tirh(locale, "irh.item.counts")}
            icon={ClipboardCheck}
            emptyMessage={tirh(locale, "irh.empty")}
            rows={(r?.counts ?? []).slice(0, 5).map((c) => ({
              id: c.key,
              label: c.sessionNumber,
              sub: `${formatIsoDate(c.stocktakingAt.slice(0, 10), locale)} · ${whName(c.warehouseId)}`,
              value: c.variance ?? 0,
              display: c.variance == null ? dash : `${c.variance > 0 ? "+" : ""}${qty(c.variance, locale)}`,
              href: c.sessionHref,
            }))}
          />
        </div>
      </div>

      <DashboardCard
        title={tirh(locale, "irh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={<SegmentedControl<Tab> value={tab} onChange={setTab} label={tirh(locale, "irh.table.title")} options={tabs} />}
      >
        {tab === "ledger" ? (
          <FinTable<LedgerRow>
            rows={r?.ledger ?? []}
            columns={ledgerCols}
            rowKey={(x) => x.movementId}
            rowHref={(x) => stockMovementDetailsHref(x.movementId)}
            rowLabel={(x) => `${x.flow} ${formatDateTime(x.createdAt, locale)}`}
            empty={empty}
            minWidth={880}
            footer={
              r
                ? {
                    label: tirh(locale, "irh.kpi.net"),
                    cells: { qty: <SignedQty value={r.flows.net} />, bal: <span dir="ltr">{qty(r.closing, locale)}</span> },
                  }
                : undefined
            }
          />
        ) : tab === "warehouses" ? (
          <FinTable<ItemWarehouseRow>
            rows={r?.warehouses ?? []}
            columns={warehouseCols}
            rowKey={(w) => w.warehouseId}
            rowHref={(w) => inventoryReportWarehouseHref(w.warehouseId, q)}
            rowLabel={(w) => warehouseLabel(w, locale)}
            empty={empty}
            minWidth={canSeeCost ? 960 : 860}
            footer={
              r
                ? {
                    label: tirh(locale, "irh.total"),
                    cells: {
                      open: <span dir="ltr">{qty(r.opening, locale)}</span>,
                      in: <span dir="ltr">{qty(r.flows.inQty, locale)}</span>,
                      out: <span dir="ltr">{qty(r.flows.outQty, locale)}</span>,
                      close: <span dir="ltr">{qty(r.closing, locale)}</span>,
                      qty: <span dir="ltr">{qty(r.qty, locale)}</span>,
                      ...(canSeeCost ? { value: <span dir="ltr">{r.value == null ? dash : money(r.value, currency, locale)}</span> } : {}),
                    },
                  }
                : undefined
            }
          />
        ) : tab === "transfers" ? (
          <FinTable<TransferReportRow>
            rows={r?.transfers ?? []}
            columns={transferColumns({ locale, whById }, false)}
            rowKey={(x) => x.key}
            rowHref={(x) => stockTransferDetailsHref(x.transferKey)}
            rowLabel={(x) => `${x.fromWarehouseCode} → ${x.toWarehouseCode}`}
            empty={empty}
            minWidth={720}
          />
        ) : (
          <FinTable<StocktakingItemHistoryRow>
            rows={r?.counts ?? []}
            columns={countCols}
            rowKey={(c) => c.key}
            rowHref={(c) => c.sessionHref}
            rowLabel={(c) => c.sessionNumber}
            empty={<EmptyState icon={Boxes} message={tirh(locale, "irh.empty")} />}
            minWidth={820}
          />
        )}
      </DashboardCard>
    </InventoryReportPage>
  );
}
