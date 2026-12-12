"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, FileText, Warehouse } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { FinKpiRow, FiscalYearSelect } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  RankedListCard,
  ReportHero,
  moneyCompact,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tirh } from "@/i18n/inventory-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  DEFAULT_INACTIVITY_DAYS,
  INVENTORY_GRANULARITIES,
  buildInventoryHubReport,
  inventoryReportItemHref,
  inventoryReportPeriodHref,
  inventoryReportsHref,
  inventorySeriesFor,
  readInventoryData,
  type InventoryGranularity,
  type InventoryReportQuery,
} from "@/lib/inventory-reports-hub";
import { useItems } from "@/lib/items-store";
import { warehouseDetailsHref } from "@/lib/record-routes";
import { autoGranularity, previousRange } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { EditWarehouseButton, NewInventoryMenu } from "./inventory-report-actions";
import {
  IdleAgingCard,
  InventoryNotFound,
  InventoryNotes,
  InventoryReportPage,
  MovementTrendCard,
  QuantityBridgeCard,
  StockHealthCard,
  itemLabel,
  qty,
  useCanSeeCost,
  useInventoryReportData,
  warehouseLabel,
} from "./inventory-report-shared";
import { InventoryDetailCard, useDetailState, visibleState, type DetailContext, type DetailView } from "./inventory-report-tables";
import { HealthToolbar, Skeleton, buildDetailExportModel, inventoryKpis } from "./inventory-reports-overview";

const HIDE: DetailView[] = ["warehouses"];

export function InventoryWarehouseReport({ warehouseId }: { warehouseId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useInventoryReportData();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const items = useItems();
  const detail = useDetailState("balances");
  const [inactivityDays, setInactivityDays] = useState(DEFAULT_INACTIVITY_DAYS);
  const [fastMode, setFastMode] = useState<"issue" | "all-outbound">("issue");
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: InventoryGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);

  const warehouse = warehouses.find((w) => w.id === warehouseId);
  const currency = canSeeCost ? f.currency : "USD";
  const report = useMemo(
    () => (ready ? buildInventoryHubReport({ from: f.from, to: f.to, currency, warehouseId, inactivityDays, fastMode }, undefined, readInventoryData()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, currency, warehouseId, inactivityDays, fastMode, token],
  );
  const prev = useMemo(
    () => (ready ? buildInventoryHubReport({ ...previousRange(f.from, f.to), currency, warehouseId, inactivityDays }, undefined, readInventoryData()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, currency, warehouseId, inactivityDays, token],
  );
  const series = useMemo(() => (report ? inventorySeriesFor(report, granularity) : []), [report, granularity]);

  // Item drill-downs keep this warehouse as the scope.
  const q: InventoryReportQuery = { from: f.from, to: f.to, currency, warehouseId };
  const back = inventoryReportsHref({ from: f.from, to: f.to, currency });
  if (ready && !warehouse) {
    return <InventoryNotFound message={tirh(locale, "irh.wh.notFound")} backHref={back} backLabel={tirh(locale, "irh.back")} />;
  }

  const name = warehouseLabel(warehouse, locale, warehouseId);
  const t = report?.totals;
  const kpis = inventoryKpis(report, prev, locale, canSeeCost, inactivityDays);
  const ctx: DetailContext | null = report
    ? { report, state: visibleState(detail, HIDE), locale, canSeeCost, query: q, warehouses, items, singleWarehouse: true }
    : null;

  function getExportModel(): DocumentExportModel | null {
    if (!ctx) return null;
    return buildDetailExportModel(ctx, {
      title: `${tirh(locale, "irh.wh.title")} — ${name}`,
      idPrefix: `INVENTORY-WH-${warehouse?.code ?? warehouseId}`,
      meta: [
        { label: tirh(locale, "irh.warehouse"), value: `${name} (${warehouse?.code ?? warehouseId})` },
        ...(canSeeCost ? [{ label: tirh(locale, "irh.currency"), value: currency }] : []),
      ],
    });
  }

  return (
    <InventoryReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tirh(locale, "irh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning className="inline-flex flex-wrap items-center gap-1.5">
            {tirh(locale, "irh.wh.title")} · <span dir="ltr">{warehouse?.code ?? warehouseId}</span> · {ready ? formatDateRangeLabel(f.period, locale) : ""}
            {warehouse && warehouse.status !== "active" ? <StatusBadge label={tirh(locale, "irh.wh.inactive")} tone="inventory" /> : null}
          </span>
        }
        icon={Warehouse}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            {canSeeCost ? <CurrencyToggle value={f.currency} onChange={f.setCurrency} /> : null}
            {warehouse ? (
              <Link href={warehouseDetailsHref(warehouse.id)} className={BANNER_LINK_CLASS}>
                <FileText className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tirh(locale, "irh.wh.file")}</span>
              </Link>
            ) : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!ctx} compact align="end" />
            {warehouse ? <EditWarehouseButton warehouse={warehouse} /> : null}
            <NewInventoryMenu warehouseId={warehouseId} hideWarehouse />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {t ? <InventoryNotes totals={t} canSeeCost={canSeeCost} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <MovementTrendCard
            series={series}
            granularity={granularity}
            granularities={INVENTORY_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            onOpen={(key) => router.push(inventoryReportPeriodHref(key, q))}
          />
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <StockHealthCard health={t?.health ?? { available: 0, low: 0, out: 0 }} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">{t ? <QuantityBridgeCard opening={t.opening} closing={t.closing} flows={t.flows} /> : <Skeleton />}</div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">{t ? <IdleAgingCard idle={t.idle} currency={currency} canSeeCost={canSeeCost} /> : <Skeleton />}</div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tirh(locale, "irh.topItems")}
            icon={Boxes}
            emptyMessage={tirh(locale, "irh.empty")}
            action={<span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tirh(locale, canSeeCost ? "irh.byValue" : "irh.byQty")}</span>}
            rows={[...(report?.items ?? [])]
              .sort((a, b) => (canSeeCost ? (b.value ?? -1) - (a.value ?? -1) : b.qty - a.qty))
              .slice(0, 5)
              .map((r) => ({
                id: r.itemId,
                label: itemLabel(r, locale),
                sub: `${r.itemCode} · ${qty(r.qty, locale)} ${tirh(locale, "irh.units")}`,
                value: canSeeCost ? (r.value ?? 0) : r.qty,
                display: canSeeCost ? (r.value == null ? "—" : moneyCompact(r.value, currency, locale)) : qty(r.qty, locale),
                href: inventoryReportItemHref(r.itemId, q),
              }))}
          />
        </div>
      </div>

      {ctx ? (
        <InventoryDetailCard
          ctx={ctx}
          hideViews={HIDE}
          toolbar={<HealthToolbar view={ctx.state.view} inactivityDays={inactivityDays} onInactivityDays={setInactivityDays} fastMode={fastMode} onFastMode={setFastMode} />}
        />
      ) : (
        <Skeleton tall />
      )}
    </InventoryReportPage>
  );
}
