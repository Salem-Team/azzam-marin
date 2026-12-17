"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlarmClock,
  Anchor,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Container,
  Download,
  Factory,
  FileCheck2,
  History,
  Lock,
  PackageCheck,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Search,
  Ship,
  Table2,
  Upload,
  Users,
  Workflow,
} from "lucide-react";

import { ShipmentFormDialog } from "@/components/import-shipments/shipment-form-dialog";
import {
  etaHint,
  ReceiptMeter,
  ShipmentsHonestyNote,
  ShipmentStatusBadge,
  STAGE_COLORS,
  STAGE_ICONS,
  StageChip,
  stageLabel,
  statusLabel,
  supplierName,
} from "@/components/import-shipments/shipments-shared";
import { EmptyState, SegmentedTabs, TH, THEAD, TOOLTIP_STYLE } from "@/components/import-costs/import-costs-shared";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tis } from "@/i18n/import-shipments";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import { useImportCosts } from "@/lib/import-costs-store";
import { IMPORT_SHIPMENT_STAGES } from "@/lib/import-shipment-stages";
import { buildImportShipmentsHub, type ImportShipmentsHubReport, type ShipmentRow } from "@/lib/import-shipments-overview";
import { useImportShipments } from "@/lib/import-shipments-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { importShipmentDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportShipmentRecord, ImportShipmentStage, ImportShipmentStatus } from "@/types/import-shipment";
import type { SupplierRecord } from "@/types/supplier";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const NO_SHIPMENTS: readonly ImportShipmentRecord[] = [];

type SupplierMap = Map<string, SupplierRecord>;
type TableTab = "all" | "active" | "delayed" | ImportShipmentStatus;

function usd(value: number, locale: Locale, show = true) {
  return show ? formatMoney(value, "USD", locale) : "—";
}

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", { month: "short", year: "2-digit" });
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, showCost }: { hub: ImportShipmentsHubReport; showCost: boolean }) {
  const { locale } = useLocale();
  const transitUnits = hub.rows.filter((r) => r.stage === "in_transit" && r.status !== "cancelled").reduce((s, r) => s + r.units, 0);
  const tiles = [
    {
      id: "total",
      icon: Container,
      tone: "blue" as const,
      label: tis(locale, "shp.kpi.total"),
      value: formatCount(hub.rows.filter((r) => r.status !== "cancelled").length, locale),
      footer: `${tis(locale, "shp.kpi.totalFoot")}: ${formatCount(hub.active, locale)}`,
    },
    {
      id: "transit",
      icon: Ship,
      tone: "blue" as const,
      label: tis(locale, "shp.kpi.transit"),
      value: formatCount(hub.inTransit, locale),
      footer: `${tis(locale, "shp.kpi.transitFoot")}: ${formatCount(transitUnits, locale)}`,
    },
    {
      id: "port",
      icon: Anchor,
      tone: "orange" as const,
      label: tis(locale, "shp.kpi.port"),
      value: formatCount(hub.atPortCustoms, locale),
      footer: tis(locale, "shp.kpi.portFoot"),
    },
    {
      id: "delayed",
      icon: AlarmClock,
      tone: hub.delayed.length > 0 ? ("red" as const) : ("green" as const),
      label: tis(locale, "shp.kpi.delayed"),
      value: formatCount(hub.delayed.length, locale),
      footer: tis(locale, "shp.kpi.delayedFoot"),
    },
    {
      id: "goods",
      icon: BarChart3,
      tone: "purple" as const,
      label: tis(locale, "shp.kpi.goods"),
      value: usd(hub.goodsValue, locale, showCost),
      footer: `${tis(locale, "shp.kpi.goodsFoot")}: ${formatCount(hub.units, locale)}`,
    },
    {
      id: "received",
      icon: PackageCheck,
      tone: "green" as const,
      label: tis(locale, "shp.kpi.received"),
      value: formatCount(hub.received, locale),
      footer: `${tis(locale, "shp.kpi.receivedFoot")}: ${hub.onTimePct == null ? "—" : `${formatCount(Math.round(hub.onTimePct), locale)}%`}`,
    },
  ];
  return (
    <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── Stage mix (TA2-CSM-06-01) ─────────────────────────── */

function StageMixCard({ hub }: { hub: ImportShipmentsHubReport }) {
  const { locale } = useLocale();
  const slices = IMPORT_SHIPMENT_STAGES.filter((s) => s !== "closed" && hub.stageCounts[s] > 0).map((s) => ({
    id: s,
    name: stageLabel(locale, s),
    value: hub.stageCounts[s],
    color: STAGE_COLORS[s],
  }));
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <DashboardCard
      title={tis(locale, "shp.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tis(locale, "shp.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tis(locale, "shp.mix.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Arrivals schedule (TA2-CSM-06-02) ─────────────────────────── */

function ArrivalsCard({ hub, showCost }: { hub: ImportShipmentsHubReport; showCost: boolean }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.expected + p.arrived === 0);
  const legend = [
    { key: "expected", color: AM_CHART_PALETTE.primary, label: tis(locale, "shp.trend.expected") },
    { key: "arrived", color: AM_CHART_PALETTE.positive, label: tis(locale, "shp.trend.arrived") },
    ...(showCost ? [{ key: "goods", color: AM_CHART_PALETTE.warning, label: tis(locale, "shp.trend.goods") }] : []),
  ];
  return (
    <DashboardCard
      title={tis(locale, "shp.trend.title")}
      icon={<CalendarClock className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 xl:flex">
          {legend.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
              {l.label}
            </li>
          ))}
        </ul>
      }
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tis(locale, "shp.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={20}
                reversed={locale === "ar"}
              />
              <YAxis
                yAxisId="count"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={30}
                orientation={locale === "ar" ? "right" : "left"}
              />
              {showCost ? (
                <YAxis
                  yAxisId="usd"
                  tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                  orientation={locale === "ar" ? "left" : "right"}
                />
              ) : null}
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  name === "goods" ? usd(Number(value), locale) : formatCount(Number(value), locale),
                  legend.find((l) => l.key === name)?.label ?? String(name),
                ]}
              />
              <Bar yAxisId="count" dataKey="expected" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar yAxisId="count" dataKey="arrived" fill={AM_CHART_PALETTE.positive} radius={[4, 4, 0, 0]} maxBarSize={18} />
              {showCost ? (
                <Line
                  yAxisId="usd"
                  type="monotone"
                  dataKey="goods"
                  stroke={AM_CHART_PALETTE.warning}
                  strokeWidth={2.25}
                  dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.warning }}
                  activeDot={{ r: 4.5 }}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Tracking pipeline (TA2-CSM-02) ─────────────────────────── */

function PipelineCard({ hub, onFilter }: { hub: ImportShipmentsHubReport; onFilter: (tab: TableTab) => void }) {
  const { locale } = useLocale();
  const c = hub.stageCounts;
  const stages: { id: string; label: string; count: number; color: string; icon: typeof Ship; tab: TableTab }[] = [
    { id: "prep", label: tis(locale, "shp.flow.prep"), count: c.at_factory + c.preparing, color: STAGE_COLORS.preparing, icon: Factory, tab: "draft" },
    { id: "transit", label: tis(locale, "shp.flow.transit"), count: c.in_transit, color: STAGE_COLORS.in_transit, icon: Ship, tab: "in_transit" },
    { id: "port", label: tis(locale, "shp.flow.port"), count: c.at_port + c.in_customs, color: STAGE_COLORS.in_customs, icon: Anchor, tab: "arrived" },
    { id: "cleared", label: tis(locale, "shp.flow.cleared"), count: c.customs_cleared + c.arrived, color: STAGE_COLORS.customs_cleared, icon: FileCheck2, tab: "cleared" },
    { id: "received", label: tis(locale, "shp.flow.received"), count: c.received, color: STAGE_COLORS.received, icon: PackageCheck, tab: "cleared" },
    { id: "closed", label: tis(locale, "shp.flow.closed"), count: c.closed, color: STAGE_COLORS.closed, icon: Lock, tab: "closed" },
  ];
  const total = Math.max(1, stages.reduce((s, x) => s + x.count, 0));
  return (
    <DashboardCard
      title={tis(locale, "shp.flow.title")}
      icon={<Workflow className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-1.5 p-3"
    >
      <ol className="flex flex-1 flex-col justify-between gap-1">
        {stages.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onFilter(s.tab)}
                className="am-focus-ring group flex w-full items-center gap-2.5 rounded-[9px] px-1.5 py-1 text-start am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
              >
                <span className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: s.color }} aria-hidden>
                  <Icon className="size-4" />
                  <span className="absolute -end-1 -top-1 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-surface-raised)] text-[9px] font-extrabold text-[var(--am-text-secondary)] shadow-[var(--am-shadow-sm)]">
                    {i + 1}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">{s.label}</span>
                    <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(s.count, locale)}</span>
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (s.count / total) * 100)}%`, background: s.color }} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </DashboardCard>
  );
}

/* ─────────────────────────── Shipments register ─────────────────────────── */

function ShipmentsTableCard({
  hub,
  suppliers,
  tab,
  onTab,
  showCost,
  getExportModel,
  onCreate,
  onEdit,
  anchorRef,
}: {
  hub: ImportShipmentsHubReport;
  suppliers: SupplierMap;
  tab: TableTab;
  onTab: (t: TableTab) => void;
  showCost: boolean;
  getExportModel: (rows: ShipmentRow[]) => DocumentExportModel | null;
  onCreate: () => void;
  onEdit: (record: ImportShipmentRecord) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const rows = hub.rows;

  const counts = {
    all: rows.length,
    active: rows.filter((r) => r.status !== "cancelled" && r.status !== "closed").length,
    delayed: rows.filter((r) => r.delayed).length,
    draft: 0,
    in_transit: 0,
    arrived: 0,
    cleared: 0,
    closed: 0,
    cancelled: 0,
  } as Record<TableTab, number>;
  for (const r of rows) counts[r.status] += 1;

  const q = query.trim().toLowerCase();
  const visible = rows
    .filter((r) => {
      if (tab === "all") return true;
      if (tab === "active") return r.status !== "cancelled" && r.status !== "closed";
      if (tab === "delayed") return r.delayed;
      return r.status === tab;
    })
    .filter((r) => {
      if (!q) return true;
      const s = r.shipment;
      const sup = suppliers.get(s.supplierId);
      return `${s.number} ${s.container.containerNumber} ${s.container.billOfLading} ${s.container.vesselName} ${s.container.shippingCompany} ${s.container.loadingPort} ${s.container.arrivalPort} ${sup?.nameEn ?? ""} ${sup?.nameAr ?? ""} ${sup?.code ?? ""}`
        .toLowerCase()
        .includes(q);
    });

  const tabs: TableTab[] = ["all", "active", "delayed", "draft", "in_transit", "arrived", "cleared", "closed", "cancelled"];
  const tabLabel = (t: TableTab) =>
    t === "active" ? tis(locale, "shp.kpi.totalFoot") : t === "delayed" ? tis(locale, "shp.kpi.delayed") : t === "all" ? tis(locale, "shp.status.all") : statusLabel(locale, t);

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tis(locale, "shp.table.search")}
          aria-label={tis(locale, "shp.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[17rem]"
        />
      </div>
      <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tis(locale, "shp.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tis(locale, "shp.table.status")}
            options={tabs
              .filter((t) => t === "all" || t === "active" || counts[t] > 0 || t === tab)
              .map((t) => ({ id: t, label: tabLabel(t), count: t === "all" ? undefined : counts[t] }))}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tis(locale, "shp.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onCreate}>
              <Plus className="size-3.5" aria-hidden />
              {tis(locale, "shp.new")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tis(locale, "shp.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[880px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tis(locale, "shp.table.shipment")}</th>
                    <th className={TH}>{tis(locale, "shp.table.supplier")}</th>
                    <th className={TH}>{tis(locale, "shp.table.route")}</th>
                    <th className={TH}>{tis(locale, "shp.table.eta")}</th>
                    <th className={TH}>{tis(locale, "shp.table.stage")}</th>
                    <th className={cn(TH, "text-end")}>{tis(locale, "shp.table.goods")}</th>
                    <th className={cn(TH, "text-end")}>{tis(locale, "shp.table.receipt")}</th>
                    <th className={TH}>{tis(locale, "shp.table.status")}</th>
                    <th className={cn(TH, "w-12")}>
                      <span className="sr-only">{tis(locale, "shp.table.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const s = r.shipment;
                    const editable = s.status !== "closed" && s.status !== "cancelled";
                    const hint = etaHint(locale, r.daysToEta, r.delayed);
                    return (
                      <RecordTableRow key={s.id}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={importShipmentDetailsHref(s.id)} label={`${tis(locale, "shp.table.shipment")} ${s.number}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white"
                                style={{ background: s.status === "cancelled" ? "var(--am-text-muted)" : STAGE_COLORS[r.stage] }}
                                aria-hidden
                              >
                                <Container className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {s.number}
                                </span>
                                <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                                  <span dir="ltr" className="font-mono">
                                    {s.container.containerNumber || "—"}
                                  </span>{" "}
                                  · {formatCount(r.lineCount, locale)} {tis(locale, "shp.table.lines")}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="max-w-[160px] px-3 py-2.5">
                          <span className="block truncate text-[var(--am-text-primary)]">{supplierName(locale, suppliers.get(s.supplierId), s.supplierId)}</span>
                          {s.container.shippingCompany ? (
                            <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{s.container.shippingCompany}</span>
                          ) : null}
                        </td>
                        <td className="max-w-[170px] px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-1 text-[12px] text-[var(--am-text-primary)]" dir="auto">
                            <span className="truncate">{s.container.loadingPort || "—"}</span>
                            <span className="shrink-0 text-[var(--am-text-muted)]">→</span>
                            <span className="truncate">{s.container.arrivalPort || "—"}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="block tabular-nums text-[var(--am-text-primary)]">
                            {s.actualArrivalDate ? formatIsoDate(s.actualArrivalDate, locale) : s.expectedArrivalDate ? formatIsoDate(s.expectedArrivalDate, locale) : "—"}
                          </span>
                          {!s.actualArrivalDate && hint && s.status !== "cancelled" ? (
                            <span className={cn("block text-[11px] font-semibold", r.delayed ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}>{hint}</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <StageChip stage={r.stage} cancelled={s.status === "cancelled"} short />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {usd(r.goodsValue, locale, showCost)}
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <ReceiptMeter pct={r.receiptPct} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ShipmentStatusBadge status={s.status} />
                        </td>
                        <td className="relative z-[2] px-2 py-2.5 text-end">
                          {editable ? (
                            <button
                              type="button"
                              onClick={() => onEdit(s)}
                              title={tis(locale, "shp.d.edit")}
                              aria-label={`${tis(locale, "shp.d.edit")} ${s.number}`}
                              className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]"
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                          ) : null}
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((r) => {
                const s = r.shipment;
                const hint = etaHint(locale, r.daysToEta, r.delayed);
                return (
                  <li key={s.id}>
                    <RecordCardLink href={importShipmentDetailsHref(s.id)} label={`${tis(locale, "shp.table.shipment")} ${s.number}`} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {s.number}
                            <span className="ms-2 font-mono text-[11px] font-semibold text-[var(--am-text-muted)]">{s.container.containerNumber}</span>
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">{supplierName(locale, suppliers.get(s.supplierId), s.supplierId)}</p>
                        </div>
                        <ShipmentStatusBadge status={s.status} className="shrink-0" />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <StageChip stage={r.stage} cancelled={s.status === "cancelled"} short />
                        <span className={cn("text-[11px] font-semibold", r.delayed ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-secondary)]")}>
                          {s.expectedArrivalDate ? formatIsoDate(s.expectedArrivalDate, locale) : "—"}
                          {hint && !s.actualArrivalDate ? ` · ${hint}` : ""}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tis(locale, "shp.table.goods")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {usd(r.goodsValue, locale, showCost)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tis(locale, "shp.table.receipt")}</p>
                          <ReceiptMeter pct={r.receiptPct} className="justify-start" />
                        </div>
                      </div>
                    </RecordCardLink>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Arrivals watch (TA2-CSM-06-02/03) ─────────────────────────── */

function WatchCard({ hub, suppliers }: { hub: ImportShipmentsHubReport; suppliers: SupplierMap }) {
  const { locale } = useLocale();
  const [view, setView] = useState<"delayed" | "upcoming">(hub.delayed.length > 0 ? "delayed" : "upcoming");
  const list = (view === "delayed" ? hub.delayed : hub.upcoming).slice(0, 6);
  return (
    <DashboardCard
      title={tis(locale, "shp.watch.title")}
      icon={<AlarmClock className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={view}
          onChange={setView}
          label={tis(locale, "shp.watch.title")}
          options={[
            { id: "delayed" as const, label: tis(locale, "shp.watch.delayed"), count: hub.delayed.length },
            { id: "upcoming" as const, label: tis(locale, "shp.watch.upcoming"), count: hub.upcoming.length },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <EmptyState icon={view === "delayed" ? PackageCheck : CalendarClock} label={tis(locale, view === "delayed" ? "shp.watch.emptyDelayed" : "shp.watch.emptyUpcoming")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((r) => {
            const s = r.shipment;
            const Icon = STAGE_ICONS[r.stage];
            return (
              <li key={s.id}>
                <Link href={importShipmentDetailsHref(s.id)} className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2.5 am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))]">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-white" style={{ background: STAGE_COLORS[r.stage] }} aria-hidden>
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {s.number}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                      {supplierName(locale, suppliers.get(s.supplierId), s.supplierId)} · {formatIsoDate(s.expectedArrivalDate, locale)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                      r.delayed
                        ? "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                        : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                    )}
                  >
                    {etaHint(locale, r.daysToEta, r.delayed)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Supplier shipments (TA2-CSM-06-08) ─────────────────────────── */

function SupplierCard({ hub, suppliers, showCost }: { hub: ImportShipmentsHubReport; suppliers: SupplierMap; showCost: boolean }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.bySupplier.map((s) => (showCost ? s.goodsValue : s.count)));
  return (
    <DashboardCard
      title={tis(locale, "shp.supplier.title")}
      icon={<Users className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
    >
      {hub.bySupplier.length === 0 ? (
        <EmptyState icon={Users} label={tis(locale, "shp.supplier.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {hub.bySupplier.map((row) => {
            const value = showCost ? row.goodsValue : row.count;
            return (
              <li key={row.supplierId}>
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="truncate font-bold text-[var(--am-text-primary)]">{supplierName(locale, suppliers.get(row.supplierId), row.supplierId)}</span>
                  <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    {showCost ? <span className="font-bold text-[var(--am-text-primary)]">{usd(row.goodsValue, locale)}</span> : null}
                  </span>
                </div>
                <span className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${Math.max(6, (value / max) * 100)}%` }} />
                </span>
                <p className="mt-1 text-[11px] text-[var(--am-text-muted)]">
                  {formatCount(row.count, locale)} {tis(locale, "shp.kpi.total")} · {formatCount(row.active, locale)} {tis(locale, "shp.supplier.active")}
                  {row.delayed > 0 ? (
                    <span className="font-semibold text-[var(--am-danger-600)]">
                      {" "}
                      · {formatCount(row.delayed, locale)} {tis(locale, "shp.supplier.delayed")}
                    </span>
                  ) : null}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Tracking log (TA2-CSM-02-02) ─────────────────────────── */

function TrackingLogCard({ hub }: { hub: ImportShipmentsHubReport }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tis(locale, "shp.log.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.events.length === 0 ? (
        <EmptyState icon={History} label={tis(locale, "shp.log.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.events.map(({ entry, row }, i) => {
            const stage: ImportShipmentStage = entry.stage ?? row.stage;
            const Icon = entry.status === "cancelled" ? Lock : STAGE_ICONS[entry.stage ?? stage];
            const label = entry.stage ? stageLabel(locale, entry.stage) : statusLabel(locale, entry.status);
            const actor = locale === "ar" ? entry.actorNameAr || entry.actorNameEn : entry.actorNameEn || entry.actorNameAr;
            return (
              <li key={`${row.shipment.id}-${entry.at}-${i}`}>
                <RecordCardLink href={importShipmentDetailsHref(row.shipment.id)} label={`${row.shipment.number} · ${label}`} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white"
                    style={{ background: entry.status === "cancelled" ? "var(--am-danger-600)" : STAGE_COLORS[entry.stage ?? stage] }}
                    aria-hidden
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</span>
                      <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(entry.at, locale)}</span>
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">
                      <span dir="ltr">{row.shipment.number}</span>
                      {actor ? ` · ${actor}` : ""}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </span>
                  </span>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function ImportShipmentsOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const allShipments = useImportShipments();
  const orders = usePurchaseOrders();
  const costs = useImportCosts();
  const supplierList = useSuppliers();
  const shipments = mounted ? allShipments : NO_SHIPMENTS;
  const suppliers = useMemo(() => new Map(supplierList.map((s) => [s.id, s] as const)), [supplierList]);
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<TableTab>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [initial, setInitial] = useState<{ supplierId?: string; purchaseOrderId?: string } | undefined>();
  const [editing, setEditing] = useState<ImportShipmentRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const showCost = canViewCostClass("item_cost", persona);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const today = todayIsoDate();
  const hub = useMemo(() => buildImportShipmentsHub(shipments, orders, costs, { from, to }, today), [shipments, orders, costs, from, to, today]);

  // Deep links: `?shipment=` opens the record, `?po=` starts a shipment for that PO.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!mounted || deepLinked.current) return;
    const shipmentId = searchParams.get("shipment")?.trim();
    const poId = searchParams.get("po")?.trim();
    if (!shipmentId && !poId) return;
    deepLinked.current = true;
    if (shipmentId) {
      router.replace(importShipmentDetailsHref(shipmentId));
      return;
    }
    const po = orders.find((o) => o.id === poId);
    if (!po) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot deep link
    setInitial({ supplierId: po.supplierId, purchaseOrderId: po.id });
    setCreateOpen(true);
  }, [mounted, searchParams, router, orders]);

  function filterTable(next: TableTab) {
    setTab(next);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openCreate() {
    setInitial(undefined);
    setCreateOpen(true);
  }

  const columns = [
    { key: "number", label: tis(locale, "shp.table.shipment") },
    { key: "container", label: tis(locale, "shp.table.container") },
    { key: "bl", label: tis(locale, "shp.table.bl") },
    { key: "supplier", label: tis(locale, "shp.table.supplier") },
    { key: "carrier", label: tis(locale, "shp.table.carrier") },
    { key: "loading", label: tis(locale, "shp.table.loading") },
    { key: "arrival", label: tis(locale, "shp.table.arrival") },
    { key: "ship", label: tis(locale, "shp.table.ship") },
    { key: "eta", label: tis(locale, "shp.table.eta") },
    { key: "actual", label: tis(locale, "shp.table.actual") },
    { key: "stage", label: tis(locale, "shp.table.stage") },
    { key: "status", label: tis(locale, "shp.table.status") },
    { key: "units", label: tis(locale, "shp.table.units") },
    ...(showCost ? [{ key: "goods", label: `${tis(locale, "shp.table.goods")} (USD)` }] : []),
    { key: "received", label: tis(locale, "shp.table.receipt") },
  ];

  function exportRow(r: ShipmentRow): Record<string, string> {
    const s = r.shipment;
    return {
      number: s.number,
      container: s.container.containerNumber,
      bl: s.container.billOfLading,
      supplier: supplierName(locale, suppliers.get(s.supplierId), s.supplierId),
      carrier: s.container.shippingCompany,
      loading: s.container.loadingPort,
      arrival: s.container.arrivalPort,
      ship: s.shipDate,
      eta: s.expectedArrivalDate,
      actual: s.actualArrivalDate,
      stage: stageLabel(locale, r.stage),
      status: statusLabel(locale, s.status),
      units: String(r.units),
      goods: r.goodsValue.toFixed(2),
      received: `${Math.round(r.receiptPct)}%`,
    };
  }

  function getExportModel(rows: ShipmentRow[]): DocumentExportModel | null {
    return {
      documentId: `IMPORT-SHIPMENTS-${to}`,
      title: tis(locale, "shp.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tis(locale, "shp.title"),
      locale,
      meta: [
        { label: tis(locale, "shp.kpi.total"), value: formatCount(hub.rows.length, locale) },
        { label: tis(locale, "shp.kpi.transit"), value: formatCount(hub.inTransit, locale) },
        { label: tis(locale, "shp.kpi.delayed"), value: formatCount(hub.delayed.length, locale) },
        ...(showCost ? [{ label: tis(locale, "shp.kpi.goods"), value: usd(hub.goodsValue, locale) }] : []),
      ],
      columns,
      rows: rows.map((r) => ({ cells: exportRow(r) })),
      notes: tis(locale, "shp.honesty"),
      fileStem: `import-shipments-${to}`,
    };
  }

  function exportCsv() {
    const cell = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of hub.rows) {
      const row = exportRow(r);
      lines.push(columns.map((c) => cell(row[c.key] ?? "")).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-import-shipments-${todayIsoDate()}.csv`);
    toast.push(tis(locale, "shp.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tis(locale, "shp.title")}
          subtitle={tis(locale, "shp.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Ship className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tis(locale, "shp.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tis(locale, "shp.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tis(locale, "shp.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tis(locale, "shp.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={openCreate}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tis(locale, "shp.new")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} showCost={showCost} />
        </div>
      </div>

      <ShipmentsHonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <StageMixCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ArrivalsCard hub={hub} showCost={showCost} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <PipelineCard hub={hub} onFilter={filterTable} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ShipmentsTableCard
            hub={hub}
            suppliers={suppliers}
            tab={tab}
            onTab={setTab}
            showCost={showCost}
            getExportModel={getExportModel}
            onCreate={openCreate}
            onEdit={setEditing}
            anchorRef={tableRef}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <WatchCard key={`${hub.delayed.length > 0}`} hub={hub} suppliers={suppliers} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <SupplierCard hub={hub} suppliers={suppliers} showCost={showCost} />
        </div>
        <div className="min-h-0 min-w-0">
          <TrackingLogCard hub={hub} />
        </div>
      </div>

      <ShipmentFormDialog
        key={editing?.id ?? `new:${initial?.purchaseOrderId ?? ""}:${createOpen}`}
        open={createOpen || editing != null}
        editing={editing}
        initial={initial}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        onSaved={(rec, created) => {
          if (created) router.push(importShipmentDetailsHref(rec.id));
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tis(locale, "shp.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tis(locale, "shp.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tis(locale, "shp.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
