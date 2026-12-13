"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BadgeCheck,
  BarChart3,
  CalendarClock,
  ClipboardList,
  Coins,
  Download,
  FilePenLine,
  FileSpreadsheet,
  History,
  Hourglass,
  Layers,
  PackageCheck,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Scale,
  Search,
  Ship,
  Table2,
  TrendingUp,
  Upload,
  Workflow,
} from "lucide-react";

import { ImportCostFormDialog } from "@/components/import-costs/import-cost-form-dialog";
import {
  CHARGE_KIND_COLORS,
  chargeKindLabel,
  EmptyState,
  formatPct,
  HonestyNote,
  ImportCostStatusBadge,
  methodLabel,
  personName,
  RestrictedState,
  SegmentedTabs,
  STATUS_COLORS,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/import-costs/import-costs-shared";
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
import { tic, type ImportCostsKey } from "@/i18n/import-costs";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import { buildImportCostsHub, shipmentGoodsValue, type ImportCostRow, type ImportCostsHubReport } from "@/lib/import-costs-overview";
import { getImportCostByShipmentId, useImportCosts, useImportCostsHydrated } from "@/lib/import-costs-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { importCostDetailsHref, importShipmentDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ImportCostRecord, ImportCostStatus } from "@/types/import-cost";
import type { ImportShipmentRecord } from "@/types/import-shipment";
import type { SupplierRecord } from "@/types/supplier";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const NO_COSTS: readonly ImportCostRecord[] = [];
const NO_SHIPMENTS: readonly ImportShipmentRecord[] = [];

type SupplierMap = Map<string, SupplierRecord>;

function supplierName(locale: Locale, suppliers: SupplierMap, id: string | undefined) {
  const s = id ? suppliers.get(id) : undefined;
  if (!s) return id || "—";
  return locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr;
}

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

function usd(value: number, locale: Locale) {
  return formatMoney(value, "USD", locale);
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub }: { hub: ImportCostsHubReport }) {
  const { locale } = useLocale();
  const tiles = [
    {
      id: "worksheets",
      icon: FileSpreadsheet,
      tone: "blue" as const,
      label: tic(locale, "icx.kpi.worksheets"),
      value: formatCount(hub.rows.length, locale),
      footer: `${tic(locale, "icx.kpi.worksheetsFoot")}: ${formatCount(hub.awaiting.length, locale)}`,
    },
    {
      id: "pending",
      icon: Hourglass,
      tone: "orange" as const,
      label: tic(locale, "icx.kpi.pending"),
      value: formatCount(hub.counts.pending_review, locale),
      footer: `${tic(locale, "icx.kpi.pendingFoot")}: ${formatCount(hub.counts.draft, locale)}`,
    },
    {
      id: "approved",
      icon: BadgeCheck,
      tone: "green" as const,
      label: tic(locale, "icx.kpi.approved"),
      value: formatCount(hub.counts.approved, locale),
      footer: `${tic(locale, "icx.kpi.approvedFoot")}: ${formatCount(hub.catalogApplied, locale)}`,
    },
    {
      id: "charges",
      icon: Coins,
      tone: "purple" as const,
      label: tic(locale, "icx.kpi.charges"),
      value: usd(hub.totalCharges, locale),
      footer: `${tic(locale, "icx.kpi.chargesFoot")}: ${usd(hub.approvedCharges, locale)}`,
    },
    {
      id: "goods",
      icon: PackageCheck,
      tone: "blue" as const,
      label: tic(locale, "icx.kpi.goods"),
      value: usd(hub.goodsValue, locale),
      footer: `${tic(locale, "icx.kpi.goodsFoot")}: ${usd(hub.landedTotal, locale)}`,
    },
    {
      id: "uplift",
      icon: TrendingUp,
      tone: "orange" as const,
      label: tic(locale, "icx.kpi.uplift"),
      value: formatPct(hub.upliftPct, locale),
      footer: tic(locale, "icx.kpi.upliftFoot"),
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

/* ─────────────────────────── Charges mix ─────────────────────────── */

function ChargesMixCard({ hub }: { hub: ImportCostsHubReport }) {
  const { locale } = useLocale();
  const slices = hub.byKind.map((k) => ({
    id: k.kind,
    name: chargeKindLabel(locale, k.kind),
    value: k.amount,
    color: CHARGE_KIND_COLORS[k.kind],
  }));
  return (
    <DashboardCard
      title={tic(locale, "icx.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tic(locale, "icx.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{formatPct((s.value / hub.totalCharges) * 100, locale)}</span>,
          }))}
          centerPrimary={usd(hub.totalCharges, locale)}
          centerSecondary={tic(locale, "icx.mix.center")}
          tooltipFormatter={(value) => usd(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: ImportCostsHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.goods + p.charges === 0);
  const legend = [
    { key: "goods", color: "var(--am-navy-800)", label: tic(locale, "icx.trend.goods") },
    { key: "charges", color: AM_CHART_PALETTE.primary, label: tic(locale, "icx.trend.charges") },
    { key: "upliftPct", color: AM_CHART_PALETTE.warning, label: tic(locale, "icx.trend.uplift") },
  ];
  return (
    <DashboardCard
      title={tic(locale, "icx.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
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
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tic(locale, "icx.trend.empty")}</p>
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
                yAxisId="usd"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={44}
                tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <YAxis
                yAxisId="pct"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={34}
                tickFormatter={(v: number) => `${v}%`}
                orientation={locale === "ar" ? "left" : "right"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  name === "upliftPct" ? formatPct(Number(value), locale) : usd(Number(value), locale),
                  legend.find((l) => l.key === name)?.label ?? String(name),
                ]}
              />
              <Bar yAxisId="usd" dataKey="goods" fill="var(--am-navy-800)" radius={[4, 4, 0, 0]} maxBarSize={20} />
              <Bar yAxisId="usd" dataKey="charges" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={20} />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="upliftPct"
                stroke={AM_CHART_PALETTE.warning}
                strokeWidth={2.25}
                connectNulls
                dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.warning }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Workflow pipeline ─────────────────────────── */

function WorkflowCard({
  hub,
  onFilter,
  onCreate,
}: {
  hub: ImportCostsHubReport;
  onFilter: (tab: TableTab) => void;
  onCreate: () => void;
}) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.awaiting.length + hub.rows.length);
  const stages: {
    id: string;
    label: string;
    count: number;
    color: string;
    icon: typeof Ship;
    onClick: () => void;
  }[] = [
    { id: "awaiting", label: tic(locale, "icx.flow.awaiting"), count: hub.awaiting.length, color: AM_CHART_PALETTE.muted, icon: Ship, onClick: onCreate },
    { id: "draft", label: tic(locale, "icx.flow.draft"), count: hub.counts.draft, color: STATUS_COLORS.draft, icon: FilePenLine, onClick: () => onFilter("draft") },
    { id: "review", label: tic(locale, "icx.flow.review"), count: hub.counts.pending_review, color: STATUS_COLORS.pending_review, icon: Hourglass, onClick: () => onFilter("pending_review") },
    { id: "approved", label: tic(locale, "icx.flow.approved"), count: hub.counts.approved, color: STATUS_COLORS.approved, icon: BadgeCheck, onClick: () => onFilter("approved") },
    { id: "catalog", label: tic(locale, "icx.flow.catalog"), count: hub.catalogApplied, color: AM_CHART_PALETTE.primary, icon: Layers, onClick: () => onFilter("approved") },
  ];
  return (
    <DashboardCard
      title={tic(locale, "icx.flow.title")}
      icon={<Workflow className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-1.5 p-3"
    >
      <ol className="flex flex-1 flex-col justify-between gap-1.5">
        {stages.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={s.onClick}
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

/* ─────────────────────────── Worksheets table ─────────────────────────── */

type TableTab = ImportCostStatus | "all";

function UpliftBar({ pct }: { pct: number | null }) {
  const { locale } = useLocale();
  return (
    <span className="flex min-w-[88px] items-center justify-end gap-2">
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span
          className="block h-full rounded-full bg-[var(--am-warning-600)]"
          style={{ width: `${Math.min(100, Math.max(0, pct ?? 0) * 2)}%` }}
        />
      </span>
      <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {formatPct(pct, locale)}
      </span>
    </span>
  );
}

function WorksheetsTableCard({
  rows,
  suppliers,
  tab,
  onTab,
  getExportModel,
  onCreate,
  onEdit,
  anchorRef,
}: {
  rows: ImportCostRow[];
  suppliers: SupplierMap;
  tab: TableTab;
  onTab: (t: TableTab) => void;
  getExportModel: (rows: ImportCostRow[]) => DocumentExportModel | null;
  onCreate: () => void;
  onEdit: (record: ImportCostRecord) => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");

  const counts: Record<TableTab, number> = { draft: 0, pending_review: 0, approved: 0, all: rows.length };
  for (const r of rows) counts[r.status] += 1;

  const q = query.trim().toLowerCase();
  const visible = rows
    .filter((r) => tab === "all" || r.status === tab)
    .filter((r) => {
      if (!q) return true;
      const s = r.shipment;
      const sup = s ? suppliers.get(s.supplierId) : undefined;
      return `${s?.number ?? r.record.shipmentId} ${s?.container.containerNumber ?? ""} ${s?.container.billOfLading ?? ""} ${sup?.nameEn ?? ""} ${sup?.nameAr ?? ""} ${sup?.code ?? ""}`
        .toLowerCase()
        .includes(q);
    });

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tic(locale, "icx.table.search")}
          aria-label={tic(locale, "icx.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
        />
      </div>
      <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tic(locale, "icx.table.title")}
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
            label={tic(locale, "icx.table.status")}
            options={(["all", "draft", "pending_review", "approved"] as const).map((t) => ({
              id: t,
              label: tic(locale, `icx.status.${t}` as ImportCostsKey),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tic(locale, "icx.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onCreate}>
              <Plus className="size-3.5" aria-hidden />
              {tic(locale, "icx.newWorksheet")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tic(locale, "icx.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[760px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tic(locale, "icx.table.shipment")}</th>
                    <th className={TH}>{tic(locale, "icx.table.supplier")}</th>
                    <th className={TH}>{tic(locale, "icx.table.method")}</th>
                    <th className={cn(TH, "text-end")}>{tic(locale, "icx.table.goods")}</th>
                    <th className={cn(TH, "text-end")}>{tic(locale, "icx.table.charges")}</th>
                    <th className={cn(TH, "text-end")}>{tic(locale, "icx.table.landed")}</th>
                    <th className={cn(TH, "text-end")}>{tic(locale, "icx.table.uplift")}</th>
                    <th className={TH}>{tic(locale, "icx.table.status")}</th>
                    <th className={cn(TH, "w-12")}>
                      <span className="sr-only">{tic(locale, "icx.table.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const s = r.shipment;
                    const number = s?.number ?? r.record.shipmentId;
                    return (
                      <RecordTableRow key={r.record.id}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={importCostDetailsHref(r.record.id)} label={`${tic(locale, "icx.d.worksheet")} ${number}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={cn(
                                  "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                                  r.status === "pending_review"
                                    ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
                                    : r.status === "approved"
                                      ? "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                                      : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                                )}
                                aria-hidden
                              >
                                <Ship className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {number}
                                </span>
                                <span className="block text-[11px] text-[var(--am-text-muted)]">
                                  <span dir="ltr">{s?.container.containerNumber || "—"}</span> · {formatCount(r.lineCount, locale)} {tic(locale, "icx.table.lines")}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="max-w-[150px] truncate px-3 py-2.5 text-[var(--am-text-primary)]">{supplierName(locale, suppliers, s?.supplierId)}</td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-[var(--am-text-primary)]">{methodLabel(locale, r.record.allocationMethod)}</span>
                          {r.mixedMethods ? <span className="ms-1 text-[10.5px] font-bold text-[var(--am-blue-700)]">+</span> : null}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {usd(r.goodsValue, locale)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                          {usd(r.charges, locale)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {usd(r.landedTotal, locale)}
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <UpliftBar pct={r.upliftPct} />
                        </td>
                        <td className="px-3 py-2.5">
                          <ImportCostStatusBadge status={r.status} />
                        </td>
                        <td className="relative z-[2] px-2 py-2.5 text-end">
                          {r.status === "draft" ? (
                            <button
                              type="button"
                              onClick={() => onEdit(r.record)}
                              title={tic(locale, "icx.d.edit")}
                              aria-label={`${tic(locale, "icx.d.edit")} ${number}`}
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
                const number = r.shipment?.number ?? r.record.shipmentId;
                return (
                  <li key={r.record.id}>
                    <RecordCardLink href={importCostDetailsHref(r.record.id)} label={`${tic(locale, "icx.d.worksheet")} ${number}`} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {number}
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">{supplierName(locale, suppliers, r.shipment?.supplierId)}</p>
                        </div>
                        <ImportCostStatusBadge status={r.status} className="shrink-0" />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tic(locale, "icx.table.goods")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">{usd(r.goodsValue, locale)}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tic(locale, "icx.table.charges")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">{usd(r.charges, locale)}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tic(locale, "icx.table.uplift")}</p>
                          <p className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">{formatPct(r.upliftPct, locale)}</p>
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

/* ─────────────────────────── Awaiting shipments ─────────────────────────── */

function AwaitingCard({
  shipments,
  suppliers,
  onStart,
}: {
  shipments: ImportShipmentRecord[];
  suppliers: SupplierMap;
  onStart: (shipmentId: string) => void;
}) {
  const { locale } = useLocale();
  const list = shipments.slice(0, 5);
  return (
    <DashboardCard
      title={tic(locale, "icx.awaiting.title")}
      icon={<CalendarClock className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        shipments.length > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(shipments.length, locale)}
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={BadgeCheck} label={tic(locale, "icx.awaiting.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]" aria-hidden>
                <Ship className="size-[18px]" />
              </span>
              <Link href={importShipmentDetailsHref(s.id)} className="am-focus-ring min-w-0 flex-1 rounded">
                <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {s.number}
                </p>
                <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                  {supplierName(locale, suppliers, s.supplierId)}
                  {s.expectedArrivalDate ? ` · ${tic(locale, "icx.awaiting.eta")} ${formatIsoDate(s.expectedArrivalDate, locale)}` : ""}
                </p>
                <p className="text-[11px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {usd(shipmentGoodsValue(s), locale)}
                </p>
              </Link>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring shrink-0" onClick={() => onStart(s.id)}>
                <Plus className="size-3.5" aria-hidden />
                {tic(locale, "icx.awaiting.start")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Reports ─────────────────────────── */

function CostByShipmentCard({ hub }: { hub: ImportCostsHubReport }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.byShipment.map((s) => s.row.charges));
  return (
    <DashboardCard
      title={tic(locale, "icx.byShipment.title")}
      icon={<BarChart3 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
    >
      {hub.byShipment.length === 0 ? (
        <EmptyState icon={Scale} label={tic(locale, "icx.byShipment.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {hub.byShipment.map(({ row, byKind }) => (
            <li key={row.record.id}>
              <Link href={importCostDetailsHref(row.record.id)} className="am-focus-ring group block rounded-[8px]">
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                    {row.shipment?.number ?? row.record.shipmentId}
                  </span>
                  <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    <span className="font-bold text-[var(--am-text-primary)]">{usd(row.charges, locale)}</span>
                    <span className="ms-1.5">({formatPct(row.upliftPct, locale)})</span>
                  </span>
                </div>
                <span className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" style={{ width: `${Math.max(8, (row.charges / max) * 100)}%` }}>
                  {Object.entries(byKind).map(([kind, amount]) => (
                    <span
                      key={kind}
                      className="h-full"
                      title={`${chargeKindLabel(locale, kind as keyof typeof CHARGE_KIND_COLORS)}: ${usd(amount ?? 0, locale)}`}
                      style={{ width: `${((amount ?? 0) / row.charges) * 100}%`, background: CHARGE_KIND_COLORS[kind as keyof typeof CHARGE_KIND_COLORS] }}
                    />
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

const EVENT_ICON = {
  created: FileSpreadsheet,
  updated: FilePenLine,
  submitted: Hourglass,
  returned: History,
  approved: BadgeCheck,
  catalog_applied: Layers,
} as const;

function AllocationLogCard({ hub }: { hub: ImportCostsHubReport }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tic(locale, "icx.log.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.events.length === 0 ? (
        <EmptyState icon={History} label={tic(locale, "icx.log.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.events.map(({ event, row }) => {
            const Icon = EVENT_ICON[event.kind];
            return (
              <li key={`${row.record.id}-${event.id}`}>
                <RecordCardLink href={importCostDetailsHref(row.record.id)} label={tic(locale, `icx.d.ev.${event.kind}` as ImportCostsKey)} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {tic(locale, `icx.d.ev.${event.kind}` as ImportCostsKey)}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(event.at, locale)}</span>
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">
                      <span dir="ltr">{row.shipment?.number ?? row.record.shipmentId}</span> · {personName(locale, event.actorNameEn, event.actorNameAr)}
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

export function ImportCostsOverview() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const hydrated = useImportCostsHydrated();
  const persona = useDemoPersona();
  const allCosts = useImportCosts();
  const allShipments = useImportShipments();
  const supplierList = useSuppliers();
  const ready = mounted && hydrated;
  const costs = ready ? allCosts : NO_COSTS;
  const shipments = mounted ? allShipments : NO_SHIPMENTS;
  const suppliers = useMemo(() => new Map(supplierList.map((s) => [s.id, s] as const)), [supplierList]);
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [tab, setTab] = useState<TableTab>("all");
  const [createFor, setCreateFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<ImportCostRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const canView = canViewCostClass("item_cost", persona);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const hub = useMemo(() => buildImportCostsHub(costs, shipments, { from, to }), [costs, shipments, from, to]);

  // Deep link `?shipment=` (PO details, shipments): open its worksheet or start one.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!ready || deepLinked.current) return;
    const shipmentId = searchParams.get("shipment")?.trim();
    if (!shipmentId) return;
    deepLinked.current = true;
    const existing = getImportCostByShipmentId(shipmentId);
    if (existing) {
      router.replace(importCostDetailsHref(existing.id));
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot deep link
    setCreateFor(shipmentId);
  }, [ready, searchParams, router]);

  function filterTable(next: TableTab) {
    setTab(next);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportRow(r: ImportCostRow) {
    return {
      shipment: r.shipment?.number ?? r.record.shipmentId,
      supplier: supplierName(locale, suppliers, r.shipment?.supplierId),
      method: methodLabel(locale, r.record.allocationMethod),
      goods: r.goodsValue.toFixed(2),
      charges: r.charges.toFixed(2),
      landed: r.landedTotal.toFixed(2),
      uplift: formatPct(r.upliftPct, locale),
      status: tic(locale, `icx.status.${r.status}` as ImportCostsKey),
      updated: formatDateTime(r.record.updatedAt, locale),
    };
  }

  const columns = [
    { key: "shipment", label: tic(locale, "icx.table.shipment") },
    { key: "supplier", label: tic(locale, "icx.table.supplier") },
    { key: "method", label: tic(locale, "icx.table.method") },
    { key: "goods", label: `${tic(locale, "icx.table.goods")} (USD)` },
    { key: "charges", label: `${tic(locale, "icx.table.charges")} (USD)` },
    { key: "landed", label: `${tic(locale, "icx.table.landed")} (USD)` },
    { key: "uplift", label: tic(locale, "icx.table.uplift") },
    { key: "status", label: tic(locale, "icx.table.status") },
    { key: "updated", label: tic(locale, "icx.table.updated") },
  ] as const;

  function getExportModel(rows: ImportCostRow[]): DocumentExportModel | null {
    return {
      documentId: `IMPORT-COSTS-${to}`,
      title: tic(locale, "icx.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tic(locale, "icx.title"),
      locale,
      meta: [
        { label: tic(locale, "icx.kpi.charges"), value: usd(hub.totalCharges, locale) },
        { label: tic(locale, "icx.kpi.goods"), value: usd(hub.goodsValue, locale) },
        { label: tic(locale, "icx.kpi.uplift"), value: formatPct(hub.upliftPct, locale) },
        { label: tic(locale, "icx.kpi.approved"), value: formatCount(hub.counts.approved, locale) },
      ],
      columns: columns.map((c) => ({ key: c.key, label: c.label })),
      rows: rows.map((r) => ({ cells: exportRow(r) })),
      notes: tic(locale, "icx.honesty"),
      fileStem: `import-costs-${to}`,
    };
  }

  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of hub.rows) {
      const row = exportRow(r);
      lines.push(columns.map((c) => cell(row[c.key])).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-import-costs-${todayIsoDate()}.csv`);
    toast.push(tic(locale, "icx.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tic(locale, "icx.title")}
          subtitle={tic(locale, "icx.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Scale className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            canView ? (
              <>
                <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tic(locale, "icx.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tic(locale, "icx.import")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tic(locale, "icx.export")}>
                  <Download className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tic(locale, "icx.export")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateFor("")}>
                  <Plus className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">{tic(locale, "icx.newWorksheet")}</span>
                </button>
              </>
            ) : null
          }
        />
        {canView ? (
          <div className="am-dash-kpi-overlap relative z-10">
            <KpiRow hub={hub} />
          </div>
        ) : null}
      </div>

      {!canView ? (
        <RestrictedState />
      ) : (
        <>
          <HonestyNote className="relative z-[1]" />

          <div className="am-ptr-mid-grid relative z-[1]">
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <ChargesMixCard hub={hub} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <TrendCard hub={hub} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <WorkflowCard hub={hub} onFilter={filterTable} onCreate={() => setCreateFor("")} />
            </div>
          </div>

          <div className="am-ptr-bottom-grid relative z-[1]">
            <div className="min-h-0 min-w-0">
              <WorksheetsTableCard
                rows={hub.rows}
                suppliers={suppliers}
                tab={tab}
                onTab={setTab}
                getExportModel={getExportModel}
                onCreate={() => setCreateFor("")}
                onEdit={setEditing}
                anchorRef={tableRef}
              />
            </div>
            <div className="min-h-0 min-w-0">
              <AwaitingCard shipments={hub.awaiting} suppliers={suppliers} onStart={(id) => setCreateFor(id)} />
            </div>
          </div>

          <div className="am-apw-report-grid relative z-[1]">
            <div className="min-h-0 min-w-0">
              <CostByShipmentCard hub={hub} />
            </div>
            <div className="min-h-0 min-w-0">
              <AllocationLogCard hub={hub} />
            </div>
          </div>
        </>
      )}

      <ImportCostFormDialog
        key={editing?.id ?? `new:${createFor ?? ""}`}
        open={createFor != null || editing != null}
        editing={editing}
        initialShipmentId={createFor ?? ""}
        onClose={() => {
          setCreateFor(null);
          setEditing(null);
        }}
        onSaved={(rec) => {
          if (!editing) router.push(importCostDetailsHref(rec.id));
        }}
      />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tic(locale, "icx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tic(locale, "icx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tic(locale, "icx.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

