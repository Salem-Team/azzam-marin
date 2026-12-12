"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Boxes, Hourglass, PackageMinus, PackagePlus, Wallet, Warehouse } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FiscalYearSelect, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  CurrencyToggle,
  DeltaChip,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  WarehouseSelect,
  moneyCompact,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tirh } from "@/i18n/inventory-reports-hub";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  DEFAULT_INACTIVITY_DAYS,
  INVENTORY_GRANULARITIES,
  buildInventoryHubReport,
  changePct,
  inventoryReportItemHref,
  inventoryReportPeriodHref,
  inventoryReportWarehouseHref,
  inventorySeriesFor,
  readInventoryData,
  type InventoryGranularity,
  type InventoryHubReport,
  type InventoryReportQuery,
} from "@/lib/inventory-reports-hub";
import { previousRange, autoGranularity } from "@/lib/sales-reports-hub";
import { useItems } from "@/lib/items-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

import { NewInventoryMenu } from "./inventory-report-actions";
import {
  IdleAgingCard,
  InventoryNotes,
  InventoryReportPage,
  MovementTrendCard,
  QuantityBridgeCard,
  StockHealthCard,
  itemLabel,
  money,
  qty,
  useCanSeeCost,
  useInventoryReportData,
  warehouseLabel,
} from "./inventory-report-shared";
import {
  InventoryDetailCard,
  detailExport,
  detailRowCount,
  useDetailState,
  viewFromParams,
  viewLabel,
  visibleState,
  type DetailContext,
  type DetailGroup,
  type DetailView,
} from "./inventory-report-tables";

/* ─────────────────────────── KPIs ─────────────────────────── */

/** Six-tile KPI row shared by the hub and the warehouse report. */
export function inventoryKpis(
  report: InventoryHubReport | null,
  prev: InventoryHubReport | null,
  locale: Locale,
  canSeeCost: boolean,
  inactivityDays: number,
): FinKpi[] {
  const t = report?.totals;
  const p = prev?.totals;
  const c = report?.filters.currency ?? "USD";
  const dash = "—";
  const noCost = t ? t.unpricedLines : 0;
  return [
    {
      id: "value",
      icon: Wallet,
      tone: "blue",
      label: tirh(locale, "irh.kpi.value"),
      value: !t ? dash : !canSeeCost ? tirh(locale, "irh.masked") : t.value == null ? dash : money(t.value, c, locale),
      footer: !t || !canSeeCost ? "" : noCost > 0 ? `${formatCount(noCost, locale)} ${tirh(locale, "irh.kpi.unpriced")}` : tirh(locale, "irh.kpi.valueFoot"),
    },
    {
      id: "skus",
      icon: Boxes,
      tone: "purple",
      label: tirh(locale, "irh.kpi.skus"),
      value: t ? formatCount(t.skuCount, locale) : dash,
      footer: t ? `${qty(t.totalQty, locale)} ${tirh(locale, "irh.units")} · ${formatCount(t.warehouseCount, locale)} ${tirh(locale, "irh.kpi.warehouses")}` : "",
    },
    {
      id: "low",
      icon: AlertTriangle,
      tone: t && t.lowCount > 0 ? "orange" : "green",
      label: tirh(locale, "irh.kpi.low"),
      value: t ? formatCount(t.lowCount, locale) : dash,
      footer: t ? `${formatCount(t.outCount, locale)} ${tirh(locale, "irh.kpi.out")}` : "",
    },
    {
      id: "slow",
      icon: Hourglass,
      tone: t && t.slowCount > 0 ? "red" : "green",
      label: tirh(locale, "irh.kpi.slow"),
      value: t ? formatCount(t.slowCount, locale) : dash,
      footer: `${tirh(locale, "irh.kpi.slowFoot")} ${formatCount(inactivityDays, locale)} ${tirh(locale, "irh.days")}`,
    },
    {
      id: "in",
      icon: PackagePlus,
      tone: "green",
      label: tirh(locale, "irh.kpi.in"),
      value: t ? qty(t.flows.inQty, locale) : dash,
      footer: t ? `${tirh(locale, "irh.kpi.receipts")} ${qty(t.flows.receipts, locale)} · ${tirh(locale, "irh.kpi.transfers")} ${qty(t.flows.transfersIn, locale)}` : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.flows.inQty, p.flows.inQty)} /> : undefined,
    },
    {
      id: "out",
      icon: PackageMinus,
      tone: "orange",
      label: tirh(locale, "irh.kpi.out.qty"),
      value: t ? qty(t.flows.outQty, locale) : dash,
      footer: t
        ? `${tirh(locale, "irh.kpi.issues")} ${qty(t.flows.issues, locale)} · ${tirh(locale, "irh.kpi.turnover")} ${t.turnover == null ? dash : `${t.turnover}×`}`
        : "",
      footerEnd: t && p ? <DeltaChip value={changePct(t.flows.outQty, p.flows.outQty)} invert /> : undefined,
    },
  ];
}

/** Inactivity threshold (slow view) and fast-mover basis toggle. */
export function HealthToolbar({
  view,
  inactivityDays,
  onInactivityDays,
  fastMode,
  onFastMode,
}: {
  view: DetailView;
  inactivityDays: number;
  onInactivityDays: (n: number) => void;
  fastMode: "issue" | "all-outbound";
  onFastMode: (m: "issue" | "all-outbound") => void;
}): ReactNode {
  const { locale } = useLocale();
  if (view === "slow") {
    return (
      <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
        {tirh(locale, "irh.inactivity")}
        <input
          type="number"
          min={1}
          max={3650}
          inputMode="numeric"
          value={inactivityDays}
          onChange={(e) => {
            const n = Math.round(Number(e.target.value));
            if (Number.isFinite(n) && n > 0) onInactivityDays(Math.min(3650, n));
          }}
          className="am-focus-ring h-8 w-[4.5rem] rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px] tabular-nums"
          dir="ltr"
        />
      </label>
    );
  }
  if (view === "fast") {
    return (
      <SegmentedControl<"issue" | "all-outbound">
        value={fastMode}
        onChange={onFastMode}
        label={tirh(locale, "irh.view.fast")}
        options={[
          { id: "issue", label: tirh(locale, "irh.fast.issue") },
          { id: "all-outbound", label: tirh(locale, "irh.fast.all") },
        ]}
      />
    );
  }
  return null;
}

/** Export model for the active detail view under the current filters. */
export function buildDetailExportModel(
  c: DetailContext,
  opts: { title: string; idPrefix: string; meta: { label: string; value: string }[] },
): DocumentExportModel | null {
  const t = c.report.totals;
  const cur = c.report.filters.currency;
  const { columns, rows } = detailExport(c);
  const label = viewLabel(c.locale, c.state.view);
  const { from, to } = c.report.filters;
  return {
    documentId: `${opts.idPrefix}-${c.state.view.toUpperCase()}-${to}`,
    title: opts.title,
    subtitle: label,
    kindLabel: tirh(c.locale, "irh.export.title"),
    locale: c.locale,
    meta: [{ label: tirh(c.locale, "irh.period"), value: `${formatIsoDate(from, c.locale)} — ${formatIsoDate(to, c.locale)}` }, ...opts.meta],
    columns,
    rows,
    totals: [
      ...(c.canSeeCost && t.value != null ? [{ label: tirh(c.locale, "irh.kpi.value"), value: money(t.value, cur, c.locale) }] : []),
      { label: tirh(c.locale, "irh.kpi.onHand"), value: qty(t.totalQty, c.locale) },
      { label: tirh(c.locale, "irh.kpi.in"), value: qty(t.flows.inQty, c.locale) },
      { label: tirh(c.locale, "irh.kpi.out.qty"), value: qty(t.flows.outQty, c.locale) },
    ],
    fileStem: `${opts.idPrefix.toLowerCase()}-${c.state.view}-${from}-${to}`,
  };
}

/* ─────────────────────────── Page ─────────────────────────── */

export function InventoryReportsOverview() {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { ready, token } = useInventoryReportData();
  const canSeeCost = useCanSeeCost();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const items = useItems();

  // Legacy `?warehouse=` links (dashboard cards, older report URLs) → `wh`.
  const legacyWarehouse = params.get("warehouse");
  useEffect(() => {
    if (!legacyWarehouse) return;
    const next = new URLSearchParams(params.toString());
    next.delete("warehouse");
    if (!next.get("wh")) next.set("wh", legacyWarehouse);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [legacyWarehouse, params, pathname, router]);

  const rawVariance = params.get("variance");
  const detail = useDetailState(
    viewFromParams(params.get("tab"), params.get("view")),
    rawVariance === "positive" || rawVariance === "negative" ? rawVariance : "any",
  );
  const [inactivityDays, setInactivityDays] = useState(DEFAULT_INACTIVITY_DAYS);
  const [fastMode, setFastMode] = useState<"issue" | "all-outbound">("issue");
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: InventoryGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);

  const warehouseId = f.warehouseId || undefined;
  const currency = canSeeCost ? f.currency : "USD";
  const report = useMemo(
    () => (ready ? buildInventoryHubReport({ from: f.from, to: f.to, currency, warehouseId, inactivityDays, fastMode }, undefined, readInventoryData()) : null),
    // Store snapshots: recompute whenever any linked document changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, currency, warehouseId, inactivityDays, fastMode, token],
  );
  const prev = useMemo(() => {
    if (!ready) return null;
    return buildInventoryHubReport({ ...previousRange(f.from, f.to), currency, warehouseId, inactivityDays }, undefined, readInventoryData());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, f.from, f.to, currency, warehouseId, inactivityDays, token]);
  const series = useMemo(() => (report ? inventorySeriesFor(report, granularity) : []), [report, granularity]);

  const q: InventoryReportQuery = { ...f.query, currency };
  const kpis = inventoryKpis(report, prev, locale, canSeeCost, inactivityDays);
  const whName = (id: string) => warehouseLabel(warehouses.find((w) => w.id === id), locale, id);

  const hideViews: DetailView[] = warehouseId ? ["warehouses"] : [];
  const ctx: DetailContext | null = report
    ? { report, state: visibleState(detail, hideViews), locale, canSeeCost, query: q, warehouses, items, singleWarehouse: Boolean(warehouseId) }
    : null;

  function getExportModel(): DocumentExportModel | null {
    if (!ctx) return null;
    return buildDetailExportModel(ctx, {
      title: tirh(locale, "irh.title"),
      idPrefix: "INVENTORY-REPORT",
      meta: [
        { label: tirh(locale, "irh.warehouse"), value: warehouseId ? whName(warehouseId) : tirh(locale, "irh.allWarehouses") },
        ...(canSeeCost ? [{ label: tirh(locale, "irh.currency"), value: currency }] : []),
      ],
    });
  }

  const t = report?.totals;
  const groups: DetailGroup[] = ["stock", "health", "movements", "counts"];

  return (
    <InventoryReportPage>
      <ReportHero
        title={tirh(locale, "irh.title")}
        subtitle={tirh(locale, "irh.tagline")}
        icon={Boxes}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            {canSeeCost ? <CurrencyToggle value={f.currency} onChange={f.setCurrency} /> : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!ctx || detailRowCount(ctx) === 0} compact align="end" />
            <NewInventoryMenu warehouseId={warehouseId} />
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
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t ? <QuantityBridgeCard opening={t.opening} closing={t.closing} flows={t.flows} /> : <Skeleton />}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t ? <IdleAgingCard idle={t.idle} currency={currency} canSeeCost={canSeeCost} /> : <Skeleton />}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {warehouseId ? (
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
          ) : (
            <RankedListCard
              title={tirh(locale, "irh.topWarehouses")}
              icon={Warehouse}
              emptyMessage={tirh(locale, "irh.empty")}
              action={<span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tirh(locale, canSeeCost ? "irh.byValue" : "irh.byQty")}</span>}
              rows={(report?.warehouses ?? [])
                .filter((r) => r.qty !== 0 || r.movementCount > 0)
                .sort((a, b) => (canSeeCost ? (b.value ?? -1) - (a.value ?? -1) : b.qty - a.qty))
                .slice(0, 5)
                .map((r) => ({
                  id: r.warehouseId,
                  label: warehouseLabel(r, locale),
                  sub: `${formatCount(r.skuCount, locale)} ${tirh(locale, "irh.health.items")} · ${qty(r.qty, locale)} ${tirh(locale, "irh.units")}`,
                  value: canSeeCost ? (r.value ?? 0) : r.qty,
                  display: canSeeCost ? (r.value == null ? "—" : moneyCompact(r.value, currency, locale)) : qty(r.qty, locale),
                  href: inventoryReportWarehouseHref(r.warehouseId, q),
                }))}
            />
          )}
        </div>
      </div>

      {ctx ? (
        <InventoryDetailCard
          ctx={ctx}
          groups={groups}
          hideViews={hideViews}
          toolbar={
            <HealthToolbar
              view={ctx.state.view}
              inactivityDays={inactivityDays}
              onInactivityDays={setInactivityDays}
              fastMode={fastMode}
              onFastMode={setFastMode}
            />
          }
        />
      ) : (
        <Skeleton tall />
      )}
    </InventoryReportPage>
  );
}

export function Skeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div
      className={`relative z-[1] h-full animate-pulse rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ${tall ? "min-h-[360px]" : "min-h-[248px]"}`}
      aria-hidden
    />
  );
}
