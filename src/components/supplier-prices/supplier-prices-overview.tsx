"use client";

"use no memo";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Download,
  FilterX,
  GitCompareArrows,
  History,
  Layers,
  PieChart as PieIcon,
  Scale,
  Search,
  Table2,
  Tags,
  TrendingUp,
  Trophy,
  Upload,
  Waypoints,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import {
  ChangeBadge,
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  HonestyNote,
  MOVEMENT_COLORS,
  MOVEMENT_ICONS,
  movementLabel,
  partyName,
  RangeTrack,
  resolveItem,
  RestrictedState,
  SegmentedTabs,
  SOURCE_COLORS,
  sourceLabel,
  SourceChip,
  Sparkline,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tspp } from "@/i18n/supplier-prices";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { supplierDetailsHref, supplierPurchasePriceDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSpareParts } from "@/lib/spare-parts-store";
import { listSupplierPriceHistory, type SupplierPriceHistoryRow } from "@/lib/supplier-price-history";
import {
  buildSupplierPricesHub,
  type PriceCurrency,
  type PriceMovement,
  type PriceSeries,
  type SupplierPricesHubReport,
} from "@/lib/supplier-prices-overview";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, SparePartRecord } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type ItemMap = ReadonlyMap<string, CatalogItem>;
type SpareMap = ReadonlyMap<string, SparePartRecord>;

const FILTER_FIELD = "w-full";

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub }: { hub: SupplierPricesHubReport }) {
  const { locale } = useLocale();
  const widest = hub.comparisons[0];
  const tiles = [
    {
      id: "lines",
      icon: Tags,
      tone: "blue" as const,
      label: tspp(locale, "spp.kpi.lines"),
      value: formatCount(hub.series.length, locale),
      footer: `${formatCount(hub.itemCount, locale)} ${tspp(locale, "spp.items")} · ${formatCount(hub.supplierCount, locale)} ${tspp(locale, "spp.suppliers")}`,
    },
    {
      id: "observations",
      icon: History,
      tone: "purple" as const,
      label: tspp(locale, "spp.kpi.observations"),
      value: formatCount(hub.rows.length, locale),
      footer: `${tspp(locale, "spp.kpi.observationsFoot")}: ${formatCount(hub.documentCount, locale)}`,
    },
    {
      id: "increases",
      icon: ArrowUpRight,
      tone: "red" as const,
      label: tspp(locale, "spp.kpi.increases"),
      value: formatCount(hub.counts.up, locale),
      footer: `${tspp(locale, "spp.kpi.increasesFoot")}: ${formatSignedPct(hub.avgIncreasePct, locale)}`,
    },
    {
      id: "decreases",
      icon: ArrowDownRight,
      tone: "green" as const,
      label: tspp(locale, "spp.kpi.decreases"),
      value: formatCount(hub.counts.down, locale),
      footer: `${tspp(locale, "spp.kpi.decreasesFoot")}: ${formatCount(hub.counts.flat, locale)}`,
    },
    {
      id: "avg",
      icon: TrendingUp,
      tone: (hub.avgChangePct ?? 0) > 0 ? ("orange" as const) : ("blue" as const),
      label: tspp(locale, "spp.kpi.avgChange"),
      value: formatSignedPct(hub.avgChangePct, locale),
      footer: tspp(locale, "spp.kpi.avgChangeFoot"),
    },
    {
      id: "multi",
      icon: GitCompareArrows,
      tone: "blue" as const,
      label: tspp(locale, "spp.kpi.multi"),
      value: formatCount(hub.comparisons.length, locale),
      footer: `${tspp(locale, "spp.kpi.multiFoot")}: ${widest ? formatSignedPct(widest.spreadPct, locale) : "—"}`,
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

/* ─────────────────────────── Filter bar ─────────────────────────── */

function FilterBar({
  items,
  suppliers,
  itemId,
  supplierId,
  currency,
  onItem,
  onSupplier,
  onCurrency,
}: {
  items: { id: string; label: string; secondary?: string; keywords?: string }[];
  suppliers: { id: string; label: string; secondary?: string; keywords?: string }[];
  itemId: string;
  supplierId: string;
  currency: PriceCurrency | "all";
  onItem: (id: string) => void;
  onSupplier: (id: string) => void;
  onCurrency: (c: PriceCurrency | "all") => void;
}) {
  const { locale } = useLocale();
  const active = Boolean(itemId || supplierId || currency !== "all");
  return (
    <div className="relative z-[1] grid gap-2 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-2.5 shadow-[var(--am-shadow-card)] sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_auto] lg:items-center">
      <SearchableEntitySelect
        className={FILTER_FIELD}
        label={tspp(locale, "spp.table.item")}
        placeholder={tspp(locale, "spp.table.item")}
        value={itemId}
        options={[{ id: "", label: `${tspp(locale, "spp.tab.all")} — ${tspp(locale, "spp.table.item")}` }, ...items]}
        onChange={onItem}
      />
      <SearchableEntitySelect
        className={FILTER_FIELD}
        label={tspp(locale, "spp.table.supplier")}
        placeholder={tspp(locale, "spp.table.allSuppliers")}
        value={supplierId}
        options={[{ id: "", label: tspp(locale, "spp.table.allSuppliers") }, ...suppliers]}
        onChange={onSupplier}
      />
      <SegmentedTabs
        value={currency}
        onChange={onCurrency}
        label={tspp(locale, "spp.table.currency")}
        options={[
          { id: "all", label: tspp(locale, "spp.table.allCurrencies") },
          { id: "USD", label: "USD" },
          { id: "EGP", label: "EGP" },
        ]}
      />
      <button
        type="button"
        className="am-btn am-btn--secondary am-btn--sm am-focus-ring justify-self-start"
        onClick={() => {
          onItem("");
          onSupplier("");
          onCurrency("all");
        }}
        disabled={!active}
        aria-label={tspp(locale, "spp.tab.all")}
      >
        <FilterX className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/* ─────────────────────────── Sources donut ─────────────────────────── */

function SourcesCard({ hub }: { hub: SupplierPricesHubReport }) {
  const { locale } = useLocale();
  const total = hub.rows.length;
  const slices = hub.sourceMix.map((s) => ({
    id: s.source,
    name: sourceLabel(locale, s.source),
    value: s.count,
    color: SOURCE_COLORS[s.source],
  }));
  return (
    <DashboardCard
      title={tspp(locale, "spp.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tspp(locale, "spp.mix.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {formatCount(s.value, locale)} · {Math.round((s.value / total) * 100)}%
              </span>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tspp(locale, "spp.mix.center")}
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

/* ─────────────────────────── Price index trend ─────────────────────────── */

function IndexTrendCard({ hub }: { hub: SupplierPricesHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.points.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trend.bucket, locale) }));
  const empty = data.every((p) => p.observations === 0);
  const legend = [
    { key: "observations", color: "color-mix(in srgb, var(--am-blue-700) 32%, var(--am-surface-page))", label: tspp(locale, "spp.trend.obs") },
    { key: "index", color: "var(--am-navy-800)", label: tspp(locale, "spp.trend.index") },
  ];
  return (
    <DashboardCard
      title={tspp(locale, "spp.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {legend.map((l) => (
          <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
            {l.label}
          </li>
        ))}
      </ul>
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tspp(locale, "spp.trend.empty")}</p>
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
                yAxisId="obs"
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={28}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <YAxis
                yAxisId="idx"
                domain={["dataMin - 5", "dataMax + 5"]}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={34}
                tickFormatter={(v: number) => String(Math.round(v))}
                orientation={locale === "ar" ? "left" : "right"}
              />
              <ReferenceLine yAxisId="idx" y={100} stroke={AM_CHART_PALETTE.benchmark} strokeDasharray="4 4" />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  name === "index" ? String(value) : formatCount(Number(value), locale),
                  legend.find((l) => l.key === name)?.label ?? String(name),
                ]}
              />
              <Bar
                yAxisId="obs"
                dataKey="observations"
                fill="color-mix(in srgb, var(--am-blue-700) 32%, var(--am-surface-page))"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              />
              <Line
                yAxisId="idx"
                type="monotone"
                dataKey="index"
                stroke="var(--am-navy-800)"
                strokeWidth={2.25}
                connectNulls
                dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 4.5 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Movement ─────────────────────────── */

function MovementCard({
  hub,
  items,
  spares,
  onFilter,
}: {
  hub: SupplierPricesHubReport;
  items: ItemMap;
  spares: SpareMap;
  onFilter: (m: PriceMovement) => void;
}) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.series.length);
  const order: PriceMovement[] = ["up", "down", "flat", "single"];
  return (
    <DashboardCard
      title={tspp(locale, "spp.move.title")}
      icon={<Waypoints className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
          {order.map((m) =>
            hub.counts[m] > 0 ? (
              <span key={m} className="h-full" style={{ width: `${(hub.counts[m] / total) * 100}%`, background: MOVEMENT_COLORS[m] }} />
            ) : null,
          )}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {order.map((m) => {
            const Icon = MOVEMENT_ICONS[m];
            return (
              <li key={m}>
                <button
                  type="button"
                  onClick={() => onFilter(m)}
                  className="am-focus-ring flex w-full items-center gap-2 rounded-[8px] px-1.5 py-1 text-start am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
                >
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: MOVEMENT_COLORS[m] }} aria-hidden>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{movementLabel(locale, m)}</span>
                  <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(hub.counts[m], locale)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--am-border-default)] pt-2">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">{tspp(locale, "spp.move.top")}</p>
        {hub.topMovers.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-secondary)]">
            {tspp(locale, "spp.move.empty")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {hub.topMovers.slice(0, 3).map((s) => {
              const ref = resolveItem(locale, s.itemId, s.itemCode, items, spares);
              return (
                <li key={s.key}>
                  <Link
                    href={supplierPurchasePriceDetailsHref(s.itemId, s.supplierId, s.currency)}
                    className="am-focus-ring group flex items-center gap-2 rounded-[7px] px-1 py-1 hover:bg-[var(--am-surface-page)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                        {s.itemCode}
                      </span>
                      <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">
                        {partyName(locale, s.supplierNameEn, s.supplierNameAr)}
                        {ref.name ? ` · ${ref.name}` : ""}
                      </span>
                    </span>
                    <ChangeBadge pct={s.changePct} movement={s.movement} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Price lines table ─────────────────────────── */

type MoveTab = PriceMovement | "all";

function PriceLinesCard({
  hub,
  items,
  spares,
  tab,
  onTab,
  getExportModel,
  anchorRef,
}: {
  hub: SupplierPricesHubReport;
  items: ItemMap;
  spares: SpareMap;
  tab: MoveTab;
  onTab: (t: MoveTab) => void;
  getExportModel: (rows: PriceSeries[]) => DocumentExportModel | null;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const visible = hub.series
    .filter((s) => tab === "all" || s.movement === tab)
    .filter((s) => {
      if (!q) return true;
      const ref = resolveItem(locale, s.itemId, s.itemCode, items, spares);
      return `${s.itemCode} ${ref.item?.nameEn ?? ""} ${ref.item?.nameAr ?? ""} ${ref.partNumber} ${s.supplierNameEn} ${s.supplierNameAr} ${s.supplierCode}`
        .toLowerCase()
        .includes(q);
    });

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
        <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={tspp(locale, "spp.table.search")}
          aria-label={tspp(locale, "spp.table.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
        />
      </div>
      <DocumentExportMenu getModel={() => getExportModel(visible)} disabled={visible.length === 0} compact align="end" />
    </div>
  );

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tspp(locale, "spp.table.title")}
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
            label={tspp(locale, "spp.table.movement")}
            options={(["all", "up", "down", "flat", "single"] as const).map((t) => ({
              id: t,
              label: t === "all" ? tspp(locale, "spp.tab.all") : movementLabel(locale, t),
              color: t === "all" ? undefined : MOVEMENT_COLORS[t],
              count: t === "all" ? undefined : hub.counts[t],
            }))}
          />
        </div>
        {hub.series.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tspp(locale, "spp.table.empty")} />
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tspp(locale, "spp.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[780px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tspp(locale, "spp.table.item")}</th>
                    <th className={TH}>{tspp(locale, "spp.table.supplier")}</th>
                    <th className={cn(TH, "text-end")}>{tspp(locale, "spp.table.last")}</th>
                    <th className={TH}>{tspp(locale, "spp.table.change")}</th>
                    <th className={cn(TH, "w-[136px]")}>{tspp(locale, "spp.table.range")}</th>
                    <th className={cn(TH, "text-end")}>{tspp(locale, "spp.table.avg")}</th>
                    <th className={cn(TH, "text-end")}>{tspp(locale, "spp.table.obs")}</th>
                    <th className={TH}>{tspp(locale, "spp.table.lastDate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((s) => {
                    const ref = resolveItem(locale, s.itemId, s.itemCode, items, spares);
                    const href = supplierPurchasePriceDetailsHref(s.itemId, s.supplierId, s.currency);
                    return (
                      <RecordTableRow key={s.key}>
                        <td className="relative px-3 py-2.5">
                          <StretchedRecordLink href={href} label={`${s.itemCode} · ${partyName(locale, s.supplierNameEn, s.supplierNameAr)}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                                <Boxes className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {s.itemCode}
                                </span>
                                <span className="block max-w-[200px] truncate text-[11px] text-[var(--am-text-muted)]">
                                  {ref.name || "—"}
                                  {ref.partNumber ? <span dir="ltr"> · {ref.partNumber}</span> : null}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block max-w-[170px] truncate font-semibold text-[var(--am-text-primary)]">
                            {partyName(locale, s.supplierNameEn, s.supplierNameAr)}
                          </span>
                          <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {s.supplierCode || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatUnitPrice(s.last.unitPrice, s.currency, locale)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="flex items-center gap-2">
                            <ChangeBadge pct={s.changePct} movement={s.movement} />
                            <Sparkline values={s.points.map((p) => p.unitPrice)} color={MOVEMENT_COLORS[s.movement]} />
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <RangeTrack min={s.min} max={s.max} value={s.last.unitPrice} />
                          <span className="mt-1 flex justify-between gap-2 text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                            <span>{formatUnitPrice(s.min, s.currency, locale)}</span>
                            <span>{formatUnitPrice(s.max, s.currency, locale)}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatUnitPrice(s.avg, s.currency, locale)}
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">{formatCount(s.rows.length, locale)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[var(--am-text-secondary)]">{formatIsoDate(s.last.date, locale)}</td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((s) => {
                const ref = resolveItem(locale, s.itemId, s.itemCode, items, spares);
                return (
                  <li key={s.key}>
                    <RecordCardLink
                      href={supplierPurchasePriceDetailsHref(s.itemId, s.supplierId, s.currency)}
                      label={`${s.itemCode} · ${partyName(locale, s.supplierNameEn, s.supplierNameAr)}`}
                      className="px-3.5 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {s.itemCode}
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                            {partyName(locale, s.supplierNameEn, s.supplierNameAr)}
                            {ref.name ? ` · ${ref.name}` : ""}
                          </p>
                        </div>
                        <ChangeBadge pct={s.changePct} movement={s.movement} />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tspp(locale, "spp.table.last")}</p>
                          <p className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatUnitPrice(s.last.unitPrice, s.currency, locale)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tspp(locale, "spp.table.avg")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatUnitPrice(s.avg, s.currency, locale)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tspp(locale, "spp.table.lastDate")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]">{formatIsoDate(s.last.date, locale)}</p>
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

/* ─────────────────────────── Supplier scorecard ─────────────────────────── */

function ScorecardCard({ hub }: { hub: SupplierPricesHubReport }) {
  const { locale } = useLocale();
  const list = hub.suppliers.slice(0, 6);
  return (
    <DashboardCard
      title={tspp(locale, "spp.scores.title")}
      icon={<Trophy className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.suppliers.length > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(hub.suppliers.length, locale)}
          </span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={Trophy} label={tspp(locale, "spp.scores.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((s) => {
            const bestShare = s.contested > 0 ? (s.bestPrice / s.contested) * 100 : null;
            return (
              <li key={s.supplierId}>
                <RecordCardLink
                  href={supplierDetailsHref(s.supplierId, { tab: "prices" })}
                  label={partyName(locale, s.supplierNameEn, s.supplierNameAr)}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-surface-page)] text-[12px] font-extrabold text-[var(--am-blue-700)]" aria-hidden>
                    {(partyName(locale, s.supplierNameEn, s.supplierNameAr)[0] ?? "?").toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                        {partyName(locale, s.supplierNameEn, s.supplierNameAr)}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]">
                        {formatCount(s.lines, locale)} {tspp(locale, "spp.lines")} · {formatCount(s.observations, locale)} {tspp(locale, "spp.obs")}
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tspp(locale, "spp.scores.best")}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span
                          className="block h-full rounded-full bg-[var(--am-success-600)]"
                          style={{ width: `${bestShare ?? 0}%` }}
                        />
                      </span>
                      <span className="text-[10.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {s.contested > 0 ? `${s.bestPrice}/${s.contested}` : "—"}
                      </span>
                      {s.avgChangePct != null ? (
                        <ChangeBadge
                          pct={s.avgChangePct}
                          movement={s.avgChangePct > 0.5 ? "up" : s.avgChangePct < -0.5 ? "down" : "flat"}
                        />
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

/* ─────────────────────────── Comparison & recent ─────────────────────────── */

function ComparisonCard({ hub, items, spares }: { hub: SupplierPricesHubReport; items: ItemMap; spares: SpareMap }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tspp(locale, "spp.compare.title")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.comparisons.length === 0 ? (
        <EmptyState icon={GitCompareArrows} label={tspp(locale, "spp.compare.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.comparisons.slice(0, 6).map((c) => {
            const ref = resolveItem(locale, c.itemId, c.itemCode, items, spares);
            const max = c.worst.last.unitPrice || 1;
            return (
              <li key={`${c.itemId}|${c.currency}`} className="px-3.5 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    href={supplierPurchasePriceDetailsHref(c.best.itemId, c.best.supplierId, c.currency)}
                    className="am-focus-ring min-w-0 truncate rounded text-[12.5px] font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]"
                  >
                    <span dir="ltr">{c.itemCode}</span>
                    {ref.name ? <span className="font-medium text-[var(--am-text-muted)]"> · {ref.name}</span> : null}
                  </Link>
                  <span className="shrink-0 text-[11px] text-[var(--am-text-muted)]">
                    {tspp(locale, "spp.compare.spread")}{" "}
                    <span className="font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                      {formatSignedPct(c.spreadPct, locale)}
                    </span>
                  </span>
                </div>
                <ul className="mt-1.5 flex flex-col gap-1">
                  {c.entries.slice(0, 3).map((e, i) => (
                    <li key={e.key}>
                      <Link
                        href={supplierPurchasePriceDetailsHref(e.itemId, e.supplierId, e.currency)}
                        className="am-focus-ring group grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-2 rounded text-[11px]"
                      >
                        <span className="truncate font-semibold text-[var(--am-text-secondary)] group-hover:text-[var(--am-blue-700)]">
                          {partyName(locale, e.supplierNameEn, e.supplierNameAr)}
                        </span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${Math.max(6, (e.last.unitPrice / max) * 100)}%`,
                              background: i === 0 ? "var(--am-success-600)" : "color-mix(in srgb, var(--am-blue-700) 45%, var(--am-surface-page))",
                            }}
                          />
                        </span>
                        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatUnitPrice(e.last.unitPrice, e.currency, locale)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function RecentCard({ rows }: { rows: SupplierPriceHistoryRow[] }) {
  const { locale } = useLocale();
  const list = rows.slice(0, 7);
  return (
    <DashboardCard
      title={tspp(locale, "spp.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {list.length === 0 ? (
        <EmptyState icon={History} label={tspp(locale, "spp.recent.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((r) => (
            <li key={r.id}>
              <RecordCardLink
                href={supplierPurchasePriceDetailsHref(r.itemId, r.supplierId, r.currency)}
                label={`${r.itemCode} · ${r.sourceDocumentNumber}`}
                className="flex items-center gap-3 px-3.5 py-2.5"
              >
                <SourceChip source={r.source} className="w-auto shrink-0 [&>span:last-child]:hidden" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {r.itemCode}
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-[12.5px] text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(r.unitPrice, r.currency, locale)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                    <span className="truncate">
                      {partyName(locale, r.supplierNameEn, r.supplierNameAr)} · <span dir="ltr">{r.sourceDocumentNumber}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]">{formatIsoDate(r.effectiveDate, locale)}</span>
                  </span>
                </span>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function SupplierPricesOverview() {
  const { locale, dir } = useLocale();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const purchaseOrders = usePurchaseOrders();
  const purchaseInvoices = usePurchaseInvoices();
  const shipments = useImportShipments();
  const itemList = useItems();
  const spareList = useSpareParts();
  const supplierList = useSuppliers();
  const canView = canViewCostClass("supplier_commercial", persona);

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [itemId, setItemId] = useState(() => searchParams.get("item")?.trim() ?? "");
  const [supplierId, setSupplierId] = useState(() => searchParams.get("supplier")?.trim() ?? "");
  const [currency, setCurrency] = useState<PriceCurrency | "all">("all");
  const [tab, setTab] = useState<MoveTab>("all");
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => new Map(itemList.map((i) => [i.id, i] as const)), [itemList]);
  const spares = useMemo(() => new Map(spareList.map((s) => [s.itemId, s] as const)), [spareList]);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  // Recomputed whenever a purchasing store changes; gated until mount so SSR HTML matches.
  const rows = useMemo(() => {
    if (!mounted || !canView) return [];
    void purchaseOrders;
    void purchaseInvoices;
    void shipments;
    void supplierList;
    const all = listSupplierPriceHistory({
      itemId: itemId || undefined,
      supplierId: supplierId || undefined,
      range: period,
    });
    return currency === "all" ? all : all.filter((r) => r.currency === currency);
  }, [mounted, canView, purchaseOrders, purchaseInvoices, shipments, supplierList, itemId, supplierId, period, currency]);

  const hub = useMemo(() => buildSupplierPricesHub(rows, { from, to }), [rows, from, to]);

  const itemOptions = useMemo(
    () =>
      itemList.map((i) => ({
        id: i.id,
        label: i.itemCode,
        secondary: partyName(locale, i.nameEn, i.nameAr),
        keywords: `${i.nameEn} ${i.nameAr} ${i.partNumber ?? ""} ${i.oemNumber ?? ""}`,
      })),
    [itemList, locale],
  );
  const supplierOptions = useMemo(
    () =>
      supplierList.map((s) => ({
        id: s.id,
        label: partyName(locale, s.nameEn, s.nameAr),
        secondary: s.code,
        keywords: `${s.code} ${s.nameEn} ${s.nameAr}`,
      })),
    [supplierList, locale],
  );

  function filterTable(next: MoveTab) {
    setTab(next);
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const columns = [
    { key: "date", label: tspp(locale, "spp.d.h.date") },
    { key: "item", label: tspp(locale, "spp.table.item") },
    { key: "supplier", label: tspp(locale, "spp.table.supplier") },
    { key: "price", label: tspp(locale, "spp.d.h.price") },
    { key: "currency", label: tspp(locale, "spp.table.currency") },
    { key: "qty", label: tspp(locale, "spp.d.h.qty") },
    { key: "source", label: tspp(locale, "spp.d.h.source") },
    { key: "doc", label: tspp(locale, "spp.d.h.doc") },
    { key: "recorded", label: tspp(locale, "spp.d.h.recorded") },
  ] as const;

  function observationCells(r: SupplierPriceHistoryRow): Record<(typeof columns)[number]["key"], string> {
    return {
      date: r.effectiveDate,
      item: r.itemCode,
      supplier: partyName(locale, r.supplierNameEn, r.supplierNameAr),
      price: r.unitPrice.toFixed(2),
      currency: r.currency,
      qty: String(r.quantity),
      source: sourceLabel(locale, r.source),
      doc: r.sourceDocumentNumber,
      recorded: formatDateTime(r.recordedAt, locale),
    };
  }

  // TA2-SPH-02-07 / TA2-CVP-02-03 — export only exists when prices are visible.
  function exportCsv() {
    if (!canView || hub.rows.length === 0) return;
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => cell(c.label)).join(",")];
    for (const r of hub.rows) {
      const cells = observationCells(r);
      lines.push(columns.map((c) => cell(cells[c.key])).join(","));
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-supplier-purchase-prices-${todayIsoDate()}.csv`);
    toast.push(tspp(locale, "spp.toast.exported"));
  }

  function getExportModel(list: PriceSeries[]): DocumentExportModel | null {
    if (!canView) return null;
    return {
      documentId: `SUPPLIER-PRICES-${to}`,
      title: tspp(locale, "spp.table.title"),
      subtitle: `${formatIsoDate(from, locale)} — ${formatIsoDate(to, locale)}`,
      kindLabel: tspp(locale, "spp.title"),
      locale,
      meta: [
        { label: tspp(locale, "spp.kpi.lines"), value: formatCount(hub.series.length, locale) },
        { label: tspp(locale, "spp.kpi.observations"), value: formatCount(hub.rows.length, locale) },
        { label: tspp(locale, "spp.kpi.increases"), value: formatCount(hub.counts.up, locale) },
        { label: tspp(locale, "spp.kpi.avgChange"), value: formatSignedPct(hub.avgChangePct, locale) },
      ],
      columns: [
        { key: "item", label: tspp(locale, "spp.table.item") },
        { key: "supplier", label: tspp(locale, "spp.table.supplier") },
        { key: "last", label: tspp(locale, "spp.table.last"), align: "end" },
        { key: "change", label: tspp(locale, "spp.table.change"), align: "end" },
        { key: "min", label: tspp(locale, "spp.d.kpi.min"), align: "end" },
        { key: "max", label: tspp(locale, "spp.d.kpi.max"), align: "end" },
        { key: "avg", label: tspp(locale, "spp.table.avg"), align: "end" },
        { key: "obs", label: tspp(locale, "spp.table.obs"), align: "end" },
        { key: "date", label: tspp(locale, "spp.table.lastDate") },
      ],
      rows: list.map((s) => ({
        cells: {
          item: s.itemCode,
          supplier: partyName(locale, s.supplierNameEn, s.supplierNameAr),
          last: formatUnitPrice(s.last.unitPrice, s.currency, locale),
          change: s.movement === "single" ? movementLabel(locale, "single") : formatSignedPct(s.changePct, locale),
          min: formatUnitPrice(s.min, s.currency, locale),
          max: formatUnitPrice(s.max, s.currency, locale),
          avg: formatUnitPrice(s.avg, s.currency, locale),
          obs: s.rows.length,
          date: formatIsoDate(s.last.date, locale),
        },
      })),
      notes: tspp(locale, "spp.honesty"),
      fileStem: `supplier-purchase-prices-${to}`,
    };
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tspp(locale, "spp.title")}
          subtitle={tspp(locale, "spp.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Layers className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            canView ? (
              <>
                <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tspp(locale, "spp.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tspp(locale, "spp.import")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={exportCsv}
                  disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined}
                  aria-label={tspp(locale, "spp.export")}
                >
                  <Download className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tspp(locale, "spp.export")}</span>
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

          <FilterBar
            items={itemOptions}
            suppliers={supplierOptions}
            itemId={itemId}
            supplierId={supplierId}
            currency={currency}
            onItem={setItemId}
            onSupplier={setSupplierId}
            onCurrency={setCurrency}
          />

          <div className="am-ptr-mid-grid relative z-[1]">
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <SourcesCard hub={hub} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <IndexTrendCard hub={hub} />
            </div>
            <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
              <MovementCard hub={hub} items={items} spares={spares} onFilter={filterTable} />
            </div>
          </div>

          <div className="am-ptr-bottom-grid relative z-[1]">
            <div className="min-h-0 min-w-0">
              <PriceLinesCard
                hub={hub}
                items={items}
                spares={spares}
                tab={tab}
                onTab={setTab}
                getExportModel={getExportModel}
                anchorRef={tableRef}
              />
            </div>
            <div className="min-h-0 min-w-0">
              <ScorecardCard hub={hub} />
            </div>
          </div>

          <div className="am-apw-report-grid relative z-[1]">
            <div className="min-h-0 min-w-0">
              <ComparisonCard hub={hub} items={items} spares={spares} />
            </div>
            <div className="min-h-0 min-w-0">
              <RecentCard rows={hub.rows} />
            </div>
          </div>
        </>
      )}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tspp(locale, "spp.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tspp(locale, "spp.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tspp(locale, "spp.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

