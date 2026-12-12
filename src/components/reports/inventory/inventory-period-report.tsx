"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { ArrowLeftRight, CalendarDays, ChevronLeft, ChevronRight, PackageMinus, PackagePlus, SlidersHorizontal, Truck, Warehouse } from "lucide-react";

import { FinKpiRow, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  DeltaChip,
  RankedListCard,
  ReportHero,
  WarehouseSelect,
  periodLabel,
  periodSpan,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tirh } from "@/i18n/inventory-reports-hub";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount } from "@/lib/format";
import {
  buildInventoryHubReport,
  changePct,
  inventoryReportPeriodHref,
  inventoryReportsHref,
  inventoryReportWarehouseHref,
  readInventoryData,
  type InventoryReportQuery,
} from "@/lib/inventory-reports-hub";
import { useItems } from "@/lib/items-store";
import { childGranularity, parsePeriodKey, shiftPeriodKey } from "@/lib/sales-reports-hub";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { NewInventoryMenu } from "./inventory-report-actions";
import {
  InventoryNotFound,
  InventoryNotes,
  InventoryReportPage,
  MovementTrendCard,
  QuantityBridgeCard,
  granularityLabel,
  qty,
  useCanSeeCost,
  useInventoryReportData,
  warehouseLabel,
} from "./inventory-report-shared";
import { InventoryDetailCard, useDetailState, visibleState, type DetailContext, type DetailView } from "./inventory-report-tables";
import { Skeleton, buildDetailExportModel } from "./inventory-reports-overview";

const NAV_BTN =
  "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)]";

/** Stock movement report for one day / week / month / year (TA-05-18). */
export function InventoryPeriodReport({ periodKey }: { periodKey: string }) {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = useInventoryReportData();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const items = useItems();
  const detail = useDetailState("ledger");

  const range = parsePeriodKey(periodKey);
  const child = range ? childGranularity(range.granularity) : null;
  const prevKey = range ? shiftPeriodKey(range.key, -1) : null;
  const nextKey = range ? shiftPeriodKey(range.key, 1) : null;
  const warehouseId = f.warehouseId || undefined;
  const currency = canSeeCost ? f.currency : "USD";
  const scope: InventoryReportQuery = { warehouseId, currency };

  const report = useMemo(
    () => (ready && range ? buildInventoryHubReport({ from: range.from, to: range.to, currency, warehouseId }, child ?? "day", readInventoryData()) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, periodKey, currency, warehouseId, token],
  );
  const prev = useMemo(() => {
    const pr = prevKey ? parsePeriodKey(prevKey) : null;
    return ready && pr ? buildInventoryHubReport({ from: pr.from, to: pr.to, currency, warehouseId }, undefined, readInventoryData()) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, prevKey, currency, warehouseId, token]);

  const yearBack = range
    ? inventoryReportsHref({ ...scope, from: `${range.from.slice(0, 4)}-01-01`, to: `${range.to.slice(0, 4)}-12-31` })
    : inventoryReportsHref(scope);
  if (!range) {
    return <InventoryNotFound message={tirh(locale, "irh.period.notFound")} backHref={yearBack} backLabel={tirh(locale, "irh.back")} />;
  }

  const t = report?.totals;
  const p = prev?.totals;
  const title = periodLabel(range.key, locale, "long");
  const span = periodSpan(range.key, locale);
  const dash = "—";
  const q: InventoryReportQuery = { ...scope, from: range.from, to: range.to };
  const hide: DetailView[] = warehouseId ? ["warehouses"] : [];
  const ctx: DetailContext | null = report
    ? { report, state: visibleState(detail, hide), locale, canSeeCost, query: q, warehouses, items, singleWarehouse: Boolean(warehouseId) }
    : null;

  const kpis: FinKpi[] = [
    {
      id: "in",
      icon: PackagePlus,
      tone: "green",
      label: tirh(locale, "irh.kpi.in"),
      value: t ? qty(t.flows.inQty, locale) : dash,
      footer: t ? `${formatCount(t.flows.count, locale)} ${tirh(locale, "irh.kpi.movements")}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.flows.inQty, p.flows.inQty)} /> : undefined,
    },
    {
      id: "out",
      icon: PackageMinus,
      tone: "orange",
      label: tirh(locale, "irh.kpi.out.qty"),
      value: t ? qty(t.flows.outQty, locale) : dash,
      footer: t ? `${tirh(locale, "irh.kpi.turnover")} ${t.turnover == null ? dash : `${t.turnover}×`}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.flows.outQty, p.flows.outQty)} invert /> : undefined,
    },
    { id: "rcv", icon: Truck, tone: "blue", label: tirh(locale, "irh.kpi.receipts"), value: t ? qty(t.flows.receipts, locale) : dash, footer: t ? `${formatCount(report?.receipts.length ?? 0, locale)} ${tirh(locale, "irh.view.receipts")}` : "" },
    { id: "iss", icon: PackageMinus, tone: "purple", label: tirh(locale, "irh.kpi.issues"), value: t ? qty(t.flows.issues, locale) : dash, footer: "" },
    {
      id: "xfer",
      icon: ArrowLeftRight,
      tone: "blue",
      label: tirh(locale, "irh.kpi.transfers"),
      value: t ? qty(t.flows.transfersIn, locale) : dash,
      footer: t ? `${formatCount(report?.transfers.length ?? 0, locale)} ${tirh(locale, "irh.view.transfers")}` : "",
    },
    {
      id: "adj",
      icon: SlidersHorizontal,
      tone: t && t.flows.adjustDown > t.flows.adjustUp ? "red" : "green",
      label: tirh(locale, "irh.kpi.adjustments"),
      value: t ? `${t.flows.adjustUp - t.flows.adjustDown > 0 ? "+" : ""}${qty(t.flows.adjustUp - t.flows.adjustDown, locale)}` : dash,
      footer: t ? `+${qty(t.flows.adjustUp, locale)} / −${qty(t.flows.adjustDown, locale)}` : "",
    },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!ctx || !range) return null;
    return buildDetailExportModel(ctx, {
      title: `${tirh(locale, "irh.period.title")} — ${title}`,
      idPrefix: `INVENTORY-PERIOD-${range.key}`,
      meta: [{ label: tirh(locale, "irh.warehouse"), value: warehouseId ? warehouseLabel(warehouses.find((w) => w.id === warehouseId), locale, warehouseId) : tirh(locale, "irh.allWarehouses") }],
    });
  }

  return (
    <InventoryReportPage>
      <ReportHero
        eyebrow={<BackLink href={yearBack} label={tirh(locale, "irh.back")} />}
        title={title}
        subtitle={
          <span dir="auto">
            {tirh(locale, "irh.period.title")} · {granularityLabel(locale, range.granularity)}
            {span ? ` · ${span}` : ""}
          </span>
        }
        icon={CalendarDays}
        actions={
          <>
            <div className="inline-flex items-center gap-1">
              {prevKey ? (
                <Link href={inventoryReportPeriodHref(prevKey, scope)} className={NAV_BTN} aria-label={tirh(locale, "irh.period.prev")} title={periodLabel(prevKey, locale)}>
                  <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
              {nextKey ? (
                <Link href={inventoryReportPeriodHref(nextKey, scope)} className={NAV_BTN} aria-label={tirh(locale, "irh.period.next")} title={periodLabel(nextKey, locale)}>
                  <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
            </div>
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            <Link href={yearBack} className={cn(BANNER_LINK_CLASS, "hidden lg:inline-flex")}>
              <CalendarDays className="size-3.5" aria-hidden />
              {range.from.slice(0, 4)}
            </Link>
            <DocumentExportMenu getModel={getExportModel} disabled={!ctx} compact align="end" />
            <NewInventoryMenu warehouseId={warehouseId} />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {t ? <InventoryNotes totals={t} canSeeCost={canSeeCost} showCounts={false} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          {child ? (
            <MovementTrendCard
              title={`${tirh(locale, "irh.trend.title")} · ${granularityLabel(locale, child)}`}
              series={report?.series ?? []}
              granularity={child}
              onOpen={(key) => router.push(inventoryReportPeriodHref(key, scope))}
            />
          ) : t ? (
            <QuantityBridgeCard opening={t.opening} closing={t.closing} flows={t.flows} />
          ) : (
            <Skeleton />
          )}
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <RankedListCard
            title={tirh(locale, "irh.byWarehouse")}
            icon={Warehouse}
            emptyMessage={tirh(locale, "irh.empty")}
            rows={(report?.warehouses ?? [])
              .filter((w) => w.movementCount > 0)
              .sort((a, b) => b.inQty + b.outQty - (a.inQty + a.outQty))
              .slice(0, 6)
              .map((w) => ({
                id: w.warehouseId,
                label: warehouseLabel(w, locale),
                sub: `+${qty(w.inQty, locale)} / −${qty(w.outQty, locale)}`,
                value: w.inQty + w.outQty,
                display: formatCount(w.movementCount, locale),
                href: inventoryReportWarehouseHref(w.warehouseId, q),
              }))}
          />
        </div>
      </div>

      {child && t ? (
        <div className="relative z-[1] min-w-0 [&>*]:h-full">
          <QuantityBridgeCard opening={t.opening} closing={t.closing} flows={t.flows} />
        </div>
      ) : null}

      {ctx ? <InventoryDetailCard ctx={ctx} groups={["movements", "stock"]} hideViews={hide} /> : <Skeleton tall />}
    </InventoryReportPage>
  );
}
