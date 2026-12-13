"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlarmClock,
  Anchor,
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardList,
  Coins,
  Container as ContainerIcon,
  Download,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Ship,
  Table2,
  Upload,
  Workflow,
} from "lucide-react";

import { ContainerFormDialog } from "@/components/containers/container-form-dialog";
import {
  EmptyState,
  formatPct,
  formatUsd,
  HonestyNote,
  SegmentedTabs,
  STAGE_COLORS,
  STAGE_ICONS,
  StageBadge,
  StageIconWell,
  stageLabel,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/containers/containers-shared";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tcn, type ContainersKey } from "@/i18n/containers-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatIsoDate } from "@/lib/format";
import { useImportCosts } from "@/lib/import-costs-store";
import { IMPORT_SHIPMENT_STAGES } from "@/lib/import-shipment-stages";
import { buildImportShipmentsHub, type ImportShipmentsHubReport, type ShipmentRow } from "@/lib/import-shipments-overview";
import { useImportShipments } from "@/lib/import-shipments-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { containerDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportShipmentRecord, ImportShipmentStage } from "@/types/import-shipment";
import type { SupplierRecord } from "@/types/supplier";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type SupplierMap = Map<string, SupplierRecord>;

function supplierName(locale: Locale, suppliers: SupplierMap, id: string | undefined) {
  const s = id ? suppliers.get(id) : undefined;
  if (!s) return id || "—";
  return locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr;
}

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", { month: "short", year: "2-digit" });
}

/* ─────────────────────────── Register tabs ─────────────────────────── */

type TableTab = "all" | "pre" | "water" | "port" | "landed" | "closed" | "cancelled";

const TAB_STAGES: Record<Exclude<TableTab, "all" | "cancelled">, readonly ImportShipmentStage[]> = {
  pre: ["at_factory", "preparing"],
  water: ["in_transit"],
  port: ["at_port", "in_customs"],
  landed: ["customs_cleared", "arrived", "received"],
  closed: ["closed"],
};

function rowTab(r: ShipmentRow): Exclude<TableTab, "all"> {
  if (r.status === "cancelled") return "cancelled";
  for (const [tab, stages] of Object.entries(TAB_STAGES)) if (stages.includes(r.stage)) return tab as Exclude<TableTab, "all">;
  return "pre";
}

function stageTab(stage: ImportShipmentStage): TableTab {
  for (const [tab, stages] of Object.entries(TAB_STAGES)) if (stages.includes(stage)) return tab as TableTab;
  return "all";
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, canCost }: { hub: ImportShipmentsHubReport; canCost: boolean }) {
  const { locale } = useLocale();
  const live = hub.rows.filter((r) => r.status !== "cancelled");
  const soon = hub.upcoming.filter((r) => r.daysToEta != null && r.daysToEta <= 14).length;
  const charges = live.reduce((s, r) => s + r.charges, 0);
  const masked = tcn(locale, "cnt.masked");
  const tiles = [
    {
      id: "active",
      icon: ContainerIcon,
      tone: "blue" as const,
      label: tcn(locale, "cnt.kpi.active"),
      value: formatCount(hub.active, locale),
      footer: `${tcn(locale, "cnt.kpi.activeFoot")}: ${formatCount(live.length, locale)}`,
    },
    {
      id: "transit",
      icon: Ship,
      tone: "blue" as const,
      label: tcn(locale, "cnt.kpi.transit"),
      value: formatCount(hub.inTransit, locale),
      footer: `${tcn(locale, "cnt.kpi.transitFoot")}: ${formatCount(soon, locale)}`,
    },
    {
      id: "port",
      icon: Anchor,
      tone: "purple" as const,
      label: tcn(locale, "cnt.kpi.port"),
      value: formatCount(hub.atPortCustoms, locale),
      footer: `${tcn(locale, "cnt.kpi.portFoot")}: ${formatCount(hub.stageCounts.in_customs, locale)}`,
    },
    {
      id: "delayed",
      icon: AlarmClock,
      tone: hub.delayed.length > 0 ? ("red" as const) : ("green" as const),
      label: tcn(locale, "cnt.kpi.delayed"),
      value: formatCount(hub.delayed.length, locale),
      footer: `${tcn(locale, "cnt.kpi.delayedFoot")}: ${formatCount(hub.delayed[0]?.daysLate ?? 0, locale)}`,
    },
    {
      id: "goods",
      icon: Coins,
      tone: "orange" as const,
      label: tcn(locale, "cnt.kpi.goods"),
      value: canCost ? formatUsd(hub.goodsValue, locale) : masked,
      footer: `${tcn(locale, "cnt.kpi.goodsFoot")}: ${canCost ? formatUsd(charges, locale) : masked}`,
    },
    {
      id: "received",
      icon: PackageCheck,
      tone: "green" as const,
      label: tcn(locale, "cnt.kpi.received"),
      value: formatCount(hub.received, locale),
      footer: `${tcn(locale, "cnt.kpi.receivedFoot")}: ${formatPct(hub.onTimePct, locale)}`,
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

/* ─────────────────────────── Stage pipeline (TA2-CSM-02 / 06-01) ─────────────────────────── */

function PipelineCard({ hub, onFilter }: { hub: ImportShipmentsHubReport; onFilter: (tab: TableTab) => void }) {
  const { locale } = useLocale();
  const total = Math.max(1, ...IMPORT_SHIPMENT_STAGES.map((s) => hub.stageCounts[s]));
  return (
    <DashboardCard
      title={tcn(locale, "cnt.pipe.title")}
      icon={<Workflow className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-0.5 p-2.5"
    >
      <ol className="flex flex-1 flex-col justify-between gap-0.5">
        {IMPORT_SHIPMENT_STAGES.map((s, i) => {
          const Icon = STAGE_ICONS[s];
          const count = hub.stageCounts[s];
          return (
            <li key={s}>
              <button
                type="button"
                onClick={() => onFilter(stageTab(s))}
                className="am-focus-ring group flex w-full items-center gap-2 rounded-[8px] px-1.5 py-[3px] text-start am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
              >
                <span className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: STAGE_COLORS[s] }} aria-hidden>
                  <Icon className="size-3.5" />
                </span>
                <span className="w-4 shrink-0 text-center text-[10px] font-extrabold tabular-nums text-[var(--am-text-muted)]">{formatCount(i + 1, locale)}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11.5px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, s)}</span>
                    <span className={cn("text-[12.5px] font-extrabold tabular-nums", count ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                      {formatCount(count, locale)}
                    </span>
                  </span>
                  <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                    <span className="block h-full rounded-full" style={{ width: `${(count / total) * 100}%`, background: STAGE_COLORS[s] }} />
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

/* ─────────────────────────── Arrivals trend (TA2-CSM-06-02) ─────────────────────────── */

function ArrivalsCard({ hub }: { hub: ImportShipmentsHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.expected + p.arrived === 0);
  const legend = [
    { key: "expected", color: AM_CHART_PALETTE.primary, label: tcn(locale, "cnt.trend.expected") },
    { key: "arrived", color: AM_CHART_PALETTE.positive, label: tcn(locale, "cnt.trend.arrived") },
  ];
  return (
    <DashboardCard
      title={tcn(locale, "cnt.trend.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 sm:flex">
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
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tcn(locale, "cnt.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={28}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                formatter={(value, name) => [formatCount(Number(value), locale), legend.find((l) => l.key === name)?.label ?? String(name)]}
              />
              <Bar dataKey="expected" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="arrived" fill={AM_CHART_PALETTE.positive} radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Arrival watch (TA2-CSM-06-02/03) ─────────────────────────── */

function ArrivalWatchCard({ hub, suppliers }: { hub: ImportShipmentsHubReport; suppliers: SupplierMap }) {
  const { locale } = useLocale();
  const list = [...hub.delayed.slice(0, 4), ...hub.upcoming.slice(0, Math.max(0, 6 - Math.min(4, hub.delayed.length)))];
  return (
    <DashboardCard
      title={tcn(locale, "cnt.radar.title")}
      icon={<CalendarClock className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto p-0 lg:max-h-[330px]"
      action={
        hub.delayed.length > 0 ? (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-danger-600)]">
            {formatCount(hub.delayed.length, locale)} {tcn(locale, "cnt.radar.delayed")}
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={Ship} label={tcn(locale, "cnt.radar.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((r) => {
            const s = r.shipment;
            const late = r.delayed;
            return (
              <li key={s.id}>
                <RecordCardLink href={containerDetailsHref(s.id)} label={`${tcn(locale, "cnt.d.container")} ${s.container.containerNumber || s.number}`} className="flex items-center gap-2.5 px-3.5 py-2.5">
                  <StageIconWell stage={r.stage} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {s.container.containerNumber || s.number}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums",
                          late
                            ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                            : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                        )}
                      >
                        {late
                          ? `${formatCount(r.daysLate, locale)} ${tcn(locale, "cnt.radar.daysLate")}`
                          : r.daysToEta === 0
                            ? tcn(locale, "cnt.radar.today")
                            : tcn(locale, "cnt.radar.inDays", { n: formatCount(r.daysToEta ?? 0, locale) })}
                      </span>
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                      {supplierName(locale, suppliers, s.supplierId)} · {formatIsoDate(s.expectedArrivalDate, locale)}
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

/* ─────────────────────────── Register table ─────────────────────────── */

function ReceiptBar({ pct, show }: { pct: number; show: boolean }) {
  const { locale } = useLocale();
  if (!show) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <span className="flex min-w-[84px] items-center justify-end gap-2">
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.min(100, pct)}%`, background: pct >= 100 ? "var(--am-success-600)" : "var(--am-warning-600)" }}
        />
      </span>
      <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {formatPct(pct, locale)}
      </span>
    </span>
  );
}

function RegisterCard({
  rows,
  suppliers,
  tab,
  onTab,
  canCost,
  getExportModel,
  onCreate,
  onEdit,
  anchorRef,
}: {
  rows: ShipmentRow[];
  suppliers: SupplierMap;
  tab: TableTab;
  onTab: (t: TableTab) => void;
  canCost: boolean;
  getExportModel: (rows: ShipmentRow[]) => DocumentExportModel | null;
  onCreate: () => void;
  onEdit: (record: ImportShipmentRecord) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const counts: Record<TableTab, number> = { all: rows.length, pre: 0, water: 0, port: 0, landed: 0, closed: 0, cancelled: 0 };
  for (const r of rows) counts[rowTab(r)] += 1;

  const q = query.trim().toLowerCase();
  const visible = rows
    .filter((r) => tab === "all" || rowTab(r) === tab)
    .filter((r) => {
      if (!q) return true;
      const s = r.shipment;
      const sup = suppliers.get(s.supplierId);
      return `${s.number} ${s.container.containerNumber} ${s.container.billOfLading} ${s.container.vesselName} ${s.container.loadingPort} ${s.container.arrivalPort} ${sup?.nameEn ?? ""} ${sup?.nameAr ?? ""} ${sup?.code ?? ""}`
        .toLowerCase()
        .includes(q);
    });

  const tabs: TableTab[] = ["all", "pre", "water", "port", "landed", "closed", "cancelled"];

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tcn(locale, "cnt.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <div className="relative min-w-0 basis-full sm:basis-auto">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tcn(locale, "cnt.table.search")}
                aria-label={tcn(locale, "cnt.table.search")}
                className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
              />
            </div>
            <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={onTab}
            label={tcn(locale, "cnt.table.stage")}
            options={tabs.map((t) => ({ id: t, label: tcn(locale, `cnt.tab.${t}` as ContainersKey), count: t === "all" ? undefined : counts[t] }))}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tcn(locale, "cnt.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onCreate}>
              <Plus className="size-3.5" aria-hidden />
              {tcn(locale, "cnt.new")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tcn(locale, "cnt.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[860px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tcn(locale, "cnt.table.container")}</th>
                    <th className={TH}>{tcn(locale, "cnt.table.supplier")}</th>
                    <th className={TH}>{tcn(locale, "cnt.table.route")}</th>
                    <th className={TH}>{tcn(locale, "cnt.table.eta")}</th>
                    <th className={TH}>{tcn(locale, "cnt.table.stage")}</th>
                    <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.table.goods")}</th>
                    <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.table.receipt")}</th>
                    <th className={cn(TH, "w-12")}>
                      <span className="sr-only">{tcn(locale, "cnt.table.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const s = r.shipment;
                    const editable = s.status !== "closed" && s.status !== "cancelled";
                    const arrived = Boolean(s.actualArrivalDate);
                    return (
                      <RecordTableRow key={s.id}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={containerDetailsHref(s.id)} label={`${tcn(locale, "cnt.d.container")} ${s.container.containerNumber || s.number}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <StageIconWell stage={r.stage} cancelled={r.status === "cancelled"} />
                              <span className="min-w-0">
                                <span className="block truncate font-mono font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {s.container.containerNumber || "—"}
                                </span>
                                <span className="block text-[11px] text-[var(--am-text-muted)]">
                                  <span dir="ltr">{s.number}</span> · {formatCount(r.lineCount, locale)} {tcn(locale, "cnt.table.lines")}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="max-w-[150px] truncate px-3 py-2.5 text-[var(--am-text-primary)]">{supplierName(locale, suppliers, s.supplierId)}</td>
                        <td className="max-w-[180px] px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-1 text-[12px] text-[var(--am-text-primary)]">
                            <span className="truncate">{s.container.loadingPort || "—"}</span>
                            <Ship className="size-3 shrink-0 text-[var(--am-text-muted)] rtl:-scale-x-100" aria-hidden />
                            <span className="truncate">{s.container.arrivalPort || "—"}</span>
                          </span>
                          {s.container.shippingCompany ? <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{s.container.shippingCompany}</span> : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className={cn("block font-semibold tabular-nums", arrived ? "text-[var(--am-success-600)]" : r.delayed ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")}>
                            {arrived
                              ? formatIsoDate(s.actualArrivalDate, locale)
                              : s.expectedArrivalDate
                                ? formatIsoDate(s.expectedArrivalDate, locale)
                                : "—"}
                          </span>
                          {r.delayed ? (
                            <span className="text-[10.5px] font-bold text-[var(--am-danger-600)]">
                              {formatCount(r.daysLate, locale)} {tcn(locale, "cnt.radar.daysLate")}
                            </span>
                          ) : arrived ? (
                            <span className="text-[10.5px] text-[var(--am-text-muted)]">{tcn(locale, "cnt.d.kpi.arrivedOn")}</span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5">
                          <StageBadge stage={r.stage} cancelled={r.status === "cancelled"} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {canCost ? formatUsd(r.goodsValue, locale) : "•••"}
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <ReceiptBar pct={r.receiptPct} show={Boolean(s.stockPostedAt) || r.receivedUnits > 0} />
                        </td>
                        <td className="relative z-[2] px-2 py-2.5 text-end">
                          {editable ? (
                            <button
                              type="button"
                              onClick={() => onEdit(s)}
                              title={tcn(locale, "cnt.d.edit")}
                              aria-label={`${tcn(locale, "cnt.d.edit")} ${s.container.containerNumber || s.number}`}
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
                return (
                  <li key={s.id}>
                    <RecordCardLink href={containerDetailsHref(s.id)} label={`${tcn(locale, "cnt.d.container")} ${s.container.containerNumber || s.number}`} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <StageIconWell stage={r.stage} cancelled={r.status === "cancelled"} />
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                              {s.container.containerNumber || s.number}
                            </p>
                            <p className="truncate text-[11px] text-[var(--am-text-muted)]">{supplierName(locale, suppliers, s.supplierId)}</p>
                          </div>
                        </div>
                        <StageBadge stage={r.stage} cancelled={r.status === "cancelled"} className="shrink-0" />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.table.eta")}</p>
                          <p className={cn("truncate font-semibold tabular-nums", r.delayed ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")}>
                            {s.actualArrivalDate || s.expectedArrivalDate ? formatIsoDate(s.actualArrivalDate || s.expectedArrivalDate, locale) : "—"}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.table.goods")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {canCost ? formatUsd(r.goodsValue, locale) : "•••"}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.table.receipt")}</p>
                          <p className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {s.stockPostedAt || r.receivedUnits > 0 ? formatPct(r.receiptPct, locale) : "—"}
                          </p>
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

/* ─────────────────────────── Supplier shipments (TA2-CSM-06-08) ─────────────────────────── */

function SupplierShipmentsCard({ hub, suppliers, canCost }: { hub: ImportShipmentsHubReport; suppliers: SupplierMap; canCost: boolean }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.bySupplier.map((s) => s.count));
  return (
    <DashboardCard
      title={tcn(locale, "cnt.rpt.supplier.title")}
      icon={<Building2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
    >
      {hub.bySupplier.length === 0 ? (
        <EmptyState icon={Building2} label={tcn(locale, "cnt.rpt.supplier.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {hub.bySupplier.map((s) => (
            <li key={s.supplierId}>
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="truncate font-bold text-[var(--am-text-primary)]">{supplierName(locale, suppliers, s.supplierId)}</span>
                <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]">
                  <span className="font-bold text-[var(--am-text-primary)]">{formatCount(s.count, locale)}</span>
                  <span className="ms-1">
                    · {formatCount(s.active, locale)} {tcn(locale, "cnt.rpt.supplier.active")}
                  </span>
                </span>
              </div>
              <span className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span className="h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(s.count / max) * 100}%` }} />
              </span>
              <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--am-text-muted)]">
                <span dir="ltr">{canCost ? formatUsd(s.goodsValue, locale) : "•••"}</span>
                {s.delayed > 0 ? (
                  <span className="font-bold text-[var(--am-danger-600)]">
                    {formatCount(s.delayed, locale)} {tcn(locale, "cnt.radar.delayed")}
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Cost by container (TA2-CSM-06-04/05) ─────────────────────────── */

function CostByContainerCard({ hub, canCost }: { hub: ImportShipmentsHubReport; canCost: boolean }) {
  const { locale } = useLocale();
  const rows = hub.rows
    .filter((r) => r.status !== "cancelled" && r.goodsValue + r.charges > 0)
    .sort((a, b) => b.goodsValue + b.charges - (a.goodsValue + a.charges))
    .slice(0, 7);
  const max = Math.max(1, ...rows.map((r) => r.goodsValue + r.charges));
  return (
    <DashboardCard
      title={tcn(locale, "cnt.rpt.cost.title")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
      action={
        <ul className="flex items-center gap-3">
          <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
            {tcn(locale, "cnt.rpt.cost.goods")}
          </li>
          <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full" style={{ background: AM_CHART_PALETTE.primary }} aria-hidden />
            {tcn(locale, "cnt.rpt.cost.charges")}
          </li>
        </ul>
      }
    >
      {!canCost ? (
        <EmptyState icon={Coins} label={tcn(locale, "cnt.masked")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Coins} label={tcn(locale, "cnt.rpt.cost.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const total = r.goodsValue + r.charges;
            return (
              <li key={r.shipment.id}>
                <Link href={containerDetailsHref(r.shipment.id)} className="am-focus-ring group block rounded-[8px]">
                  <div className="flex items-baseline justify-between gap-2 text-[12px]">
                    <span className="truncate font-mono font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                      {r.shipment.container.containerNumber || r.shipment.number}
                    </span>
                    <span className="shrink-0 tabular-nums" dir="ltr">
                      <span className="font-bold text-[var(--am-text-primary)]">{formatUsd(total, locale)}</span>
                      {r.charges > 0 ? <span className="ms-1.5 text-[var(--am-text-secondary)]">(+{formatPct((r.charges / Math.max(1, r.goodsValue)) * 100, locale)})</span> : null}
                    </span>
                  </div>
                  <span className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" style={{ width: `${Math.max(8, (total / max) * 100)}%` }}>
                    <span className="h-full bg-[var(--am-navy-800)]" style={{ width: `${(r.goodsValue / total) * 100}%` }} />
                    <span className="h-full" style={{ width: `${(r.charges / total) * 100}%`, background: AM_CHART_PALETTE.primary }} />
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

/* ─────────────────────────── Received vs expected (TA2-CSM-06-07/09) ─────────────────────────── */

function ReceiptCard({ hub }: { hub: ImportShipmentsHubReport }) {
  const { locale } = useLocale();
  const rows = hub.rows
    .filter((r) => r.status !== "cancelled" && (r.shipment.stockPostedAt || r.receivedUnits > 0 || r.shipment.actualArrivalDate))
    .slice(0, 7);
  return (
    <DashboardCard
      title={tcn(locale, "cnt.rpt.receipt.title")}
      icon={<PackageCheck className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={PackageCheck} label={tcn(locale, "cnt.rpt.receipt.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r) => {
            const short = Math.max(0, r.units - r.receivedUnits);
            return (
              <li key={r.shipment.id}>
                <RecordCardLink href={containerDetailsHref(r.shipment.id)} label={r.shipment.container.containerNumber || r.shipment.number} className="flex items-center gap-3 px-3.5 py-2.5">
                  <StageIconWell stage={r.stage} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {r.shipment.container.containerNumber || r.shipment.number}
                      </span>
                      <span className="shrink-0 text-[11.5px] tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        <span className="font-bold text-[var(--am-text-primary)]">{formatCount(r.receivedUnits, locale)}</span> / {formatCount(r.units, locale)}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${Math.min(100, r.receiptPct)}%`, background: r.receiptPct >= 100 ? "var(--am-success-600)" : "var(--am-warning-600)" }}
                        />
                      </span>
                      {short > 0 ? (
                        <span className="shrink-0 text-[10.5px] font-bold text-[var(--am-warning-600)]">
                          {formatCount(short, locale)} {tcn(locale, "cnt.rpt.receipt.short")}
                        </span>
                      ) : null}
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

export function ContainersOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const allShipments = useImportShipments();
  const orders = usePurchaseOrders();
  const costs = useImportCosts();
  const supplierList = useSuppliers();
  const suppliers = useMemo(() => new Map(supplierList.map((s) => [s.id, s] as const)), [supplierList]);
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<TableTab>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ImportShipmentRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const canCost = canViewCostClass("item_cost", persona);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const today = todayIsoDate();
  const hub = useMemo(
    () => buildImportShipmentsHub(mounted ? allShipments : [], orders, costs, { from, to }, today),
    [mounted, allShipments, orders, costs, from, to, today],
  );

  function filterTable(next: TableTab) {
    setTab(next);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const columns = [
    { key: "container", label: tcn(locale, "cnt.table.container") },
    { key: "shipment", label: tcn(locale, "cnt.d.f.id") },
    { key: "supplier", label: tcn(locale, "cnt.table.supplier") },
    { key: "origin", label: tcn(locale, "cnt.d.f.origin") },
    { key: "destination", label: tcn(locale, "cnt.d.f.destination") },
    { key: "departure", label: tcn(locale, "cnt.d.f.departure") },
    { key: "eta", label: tcn(locale, "cnt.d.f.eta") },
    { key: "actual", label: tcn(locale, "cnt.d.f.actual") },
    { key: "stage", label: tcn(locale, "cnt.table.stage") },
    { key: "goods", label: `${tcn(locale, "cnt.table.goods")} (USD)` },
    { key: "received", label: tcn(locale, "cnt.table.receipt") },
  ] as const;

  function exportRow(r: ShipmentRow): Record<(typeof columns)[number]["key"], string> {
    const s = r.shipment;
    return {
      container: s.container.containerNumber,
      shipment: s.number,
      supplier: supplierName(locale, suppliers, s.supplierId),
      origin: s.container.loadingPort,
      destination: s.container.arrivalPort,
      departure: s.shipDate,
      eta: s.expectedArrivalDate,
      actual: s.actualArrivalDate,
      stage: stageLabel(locale, r.status === "cancelled" ? "cancelled" : r.stage),
      goods: canCost ? r.goodsValue.toFixed(2) : "",
      received: s.stockPostedAt || r.receivedUnits > 0 ? formatPct(r.receiptPct, locale) : "",
    };
  }

  function getExportModel(rows: ShipmentRow[]): DocumentExportModel {
    return {
      documentId: `CONTAINERS-${to}`,
      title: tcn(locale, "cnt.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tcn(locale, "cnt.title"),
      locale,
      meta: [
        { label: tcn(locale, "cnt.kpi.active"), value: formatCount(hub.active, locale) },
        { label: tcn(locale, "cnt.kpi.delayed"), value: formatCount(hub.delayed.length, locale) },
        { label: tcn(locale, "cnt.kpi.goods"), value: canCost ? formatUsd(hub.goodsValue, locale) : tcn(locale, "cnt.masked") },
      ],
      columns: columns.map((c) => ({ key: c.key, label: c.label })),
      rows: rows.map((r) => ({ cells: exportRow(r) })),
      notes: tcn(locale, "cnt.honesty"),
      fileStem: `containers-${to}`,
    };
  }

  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of hub.rows) {
      const row = exportRow(r);
      lines.push(columns.map((c) => cell(row[c.key])).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-containers-${today}.csv`);
    toast.push(tcn(locale, "cnt.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tcn(locale, "cnt.title")}
          subtitle={tcn(locale, "cnt.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ContainerIcon className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tcn(locale, "cnt.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tcn(locale, "cnt.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tcn(locale, "cnt.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tcn(locale, "cnt.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tcn(locale, "cnt.new")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} canCost={canCost} />
        </div>
      </div>

      <HonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <PipelineCard hub={hub} onFilter={filterTable} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ArrivalsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ArrivalWatchCard hub={hub} suppliers={suppliers} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RegisterCard
            rows={hub.rows}
            suppliers={suppliers}
            tab={tab}
            onTab={setTab}
            canCost={canCost}
            getExportModel={getExportModel}
            onCreate={() => setCreateOpen(true)}
            onEdit={setEditing}
            anchorRef={tableRef}
          />
        </div>
        <div className="min-h-0 min-w-0">
          <SupplierShipmentsCard hub={hub} suppliers={suppliers} canCost={canCost} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <CostByContainerCard hub={hub} canCost={canCost} />
        </div>
        <div className="min-h-0 min-w-0">
          <ReceiptCard hub={hub} />
        </div>
      </div>

      <ContainerFormDialog
        key={editing?.id ?? (createOpen ? "new" : "closed")}
        open={createOpen || editing != null}
        editing={editing}
        onClose={() => {
          setCreateOpen(false);
          setEditing(null);
        }}
        onSaved={(rec) => {
          if (!editing) router.push(containerDetailsHref(rec.id));
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tcn(locale, "cnt.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tcn(locale, "cnt.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tcn(locale, "cnt.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
