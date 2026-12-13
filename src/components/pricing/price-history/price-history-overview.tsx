"use client";

"use no memo";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  Coins,
  Download,
  FilterX,
  History,
  ListOrdered,
  PieChart as PieIcon,
  Search,
  Table2,
  Tags,
  TrendingUp,
  Upload,
  UserRound,
  Users,
  Waypoints,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import {
  formatFx,
  FxPair,
  KindBadge,
  PH_KIND_COLORS,
  PH_KIND_ICONS,
  PH_SOURCE_COLORS,
  phKindLabel,
  PhHonestyNote,
  PhSourceChip,
  phSourceLabel,
  phUserName,
} from "@/components/pricing/price-history/price-history-shared";
import {
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  partyName,
  resolveItem,
  SegmentedTabs,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tph } from "@/i18n/price-history-hub";
import { useAutoRepriceRules } from "@/lib/automatic-repricing-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { listPriceHistory, usePriceHistory } from "@/lib/price-history-store";
import {
  buildPriceHistoryHub,
  buildRateChanges,
  classifyPriceChange,
  filterPriceHistoryEntries,
  PRICE_HISTORY_SOURCES,
  priceChangePct,
  type PriceHistoryHubReport,
  type RateChange,
} from "@/lib/price-history-overview";
import { usePriceLists } from "@/lib/price-lists-store";
import {
  autoRepriceRuleDetailsHref,
  bulkPriceUpdateDetailsHref,
  exchangeRateDetailsHref,
  priceHistoryEntryDetailsHref,
} from "@/lib/record-routes";
import { useSpareParts } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, SparePartRecord } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type { PriceHistoryEntry, PriceHistorySource, PricingCurrency } from "@/types/pricing";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type ItemMap = ReadonlyMap<string, CatalogItem>;
type SpareMap = ReadonlyMap<string, SparePartRecord>;
type Option = { id: string; label: string; secondary?: string; keywords?: string };

function bucketLabel(key: string, bucket: "day" | "month", locale: Locale) {
  if (bucket === "day") return formatIsoDate(key, locale);
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    year: "2-digit",
  });
}

/* ─────────────────────────── KPI strip ─────────────────────────── */

function KpiRow({ hub, rateChanges }: { hub: PriceHistoryHubReport; rateChanges: number }) {
  const { locale } = useLocale();
  const top = hub.users[0];
  const tiles = [
    {
      id: "changes",
      icon: History,
      tone: "blue" as const,
      label: tph(locale, "ph.kpi.changes"),
      value: formatCount(hub.rows.length, locale),
      footer: `${tph(locale, "ph.kpi.changesFoot")}: ${formatCount(hub.priceListCount, locale)}`,
    },
    {
      id: "items",
      icon: Boxes,
      tone: "purple" as const,
      label: tph(locale, "ph.kpi.items"),
      value: formatCount(hub.itemCount, locale),
      footer: `${tph(locale, "ph.kpi.itemsFoot")}: ${formatCount(hub.withReason, locale)}`,
    },
    {
      id: "direction",
      icon: ArrowLeftRight,
      tone: "orange" as const,
      label: tph(locale, "ph.kpi.direction"),
      value: `${formatCount(hub.kinds.increase, locale)} / ${formatCount(hub.kinds.decrease, locale)}`,
      footer: `${tph(locale, "ph.kpi.directionFoot")}: ${formatCount(hub.kinds.new, locale)}`,
    },
    {
      id: "avg",
      icon: TrendingUp,
      tone: (hub.avgChangePct ?? 0) > 0 ? ("orange" as const) : ("blue" as const),
      label: tph(locale, "ph.kpi.avg"),
      value: formatSignedPct(hub.avgChangePct, locale),
      footer: `${tph(locale, "ph.kpi.avgFoot")} ${formatSignedPct(hub.avgIncreasePct, locale)} · ${tph(locale, "ph.kpi.avgFootDown")} ${formatSignedPct(hub.avgDecreasePct, locale)}`,
    },
    {
      id: "fx",
      icon: Coins,
      tone: "blue" as const,
      label: tph(locale, "ph.kpi.fx"),
      value: formatCount(hub.fxDriven, locale),
      footer: `${tph(locale, "ph.kpi.fxFoot")}: ${formatCount(rateChanges, locale)}`,
    },
    {
      id: "users",
      icon: Users,
      tone: "green" as const,
      label: tph(locale, "ph.kpi.users"),
      value: formatCount(hub.users.length, locale),
      footer: `${tph(locale, "ph.kpi.usersFoot")}: ${top ? partyName(locale, top.nameEn, top.nameAr) : "—"}`,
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
  lists,
  items,
  users,
  listId,
  itemId,
  source,
  userId,
  currency,
  onList,
  onItem,
  onSource,
  onUser,
  onCurrency,
}: {
  lists: Option[];
  items: Option[];
  users: Option[];
  listId: string;
  itemId: string;
  source: PriceHistorySource | "";
  userId: string;
  currency: PricingCurrency | "all";
  onList: (id: string) => void;
  onItem: (id: string) => void;
  onSource: (s: PriceHistorySource | "") => void;
  onUser: (id: string) => void;
  onCurrency: (c: PricingCurrency | "all") => void;
}) {
  const { locale } = useLocale();
  const active = Boolean(listId || itemId || source || userId || currency !== "all");
  return (
    <div className="relative z-[1] grid gap-2 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-2.5 shadow-[var(--am-shadow-card)] sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto] xl:items-center">
      <SearchableEntitySelect
        className="w-full"
        label={tph(locale, "ph.f.list")}
        placeholder={tph(locale, "ph.f.allLists")}
        value={listId}
        options={[{ id: "", label: tph(locale, "ph.f.allLists") }, ...lists]}
        onChange={onList}
      />
      <SearchableEntitySelect
        className="w-full"
        label={tph(locale, "ph.f.item")}
        placeholder={tph(locale, "ph.f.allItems")}
        value={itemId}
        options={[{ id: "", label: tph(locale, "ph.f.allItems") }, ...items]}
        onChange={onItem}
      />
      <SearchableEntitySelect
        className="w-full"
        label={tph(locale, "ph.f.source")}
        placeholder={tph(locale, "ph.f.allSources")}
        value={source}
        options={[
          { id: "", label: tph(locale, "ph.f.allSources") },
          ...PRICE_HISTORY_SOURCES.map((s) => ({ id: s, label: phSourceLabel(locale, s) })),
        ]}
        onChange={(id) => onSource(id as PriceHistorySource | "")}
      />
      <SearchableEntitySelect
        className="w-full"
        label={tph(locale, "ph.f.user")}
        placeholder={tph(locale, "ph.f.allUsers")}
        value={userId}
        options={[{ id: "", label: tph(locale, "ph.f.allUsers") }, ...users]}
        onChange={onUser}
      />
      <SegmentedTabs
        value={currency}
        onChange={onCurrency}
        label={tph(locale, "ph.f.currency")}
        options={[
          { id: "all", label: tph(locale, "ph.f.allCurrencies") },
          { id: "USD", label: "USD" },
          { id: "EGP", label: "EGP" },
        ]}
      />
      <button
        type="button"
        className="am-btn am-btn--secondary am-btn--sm am-focus-ring justify-self-start"
        onClick={() => {
          onList("");
          onItem("");
          onSource("");
          onUser("");
          onCurrency("all");
        }}
        disabled={!active}
        aria-label={tph(locale, "ph.f.reset")}
        title={tph(locale, "ph.f.reset")}
      >
        <FilterX className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/* ─────────────────────────── Source mix ─────────────────────────── */

function SourcesCard({ hub }: { hub: PriceHistoryHubReport }) {
  const { locale } = useLocale();
  const total = hub.rows.length;
  const slices = hub.sourceMix.map((s) => ({
    id: s.source,
    name: phSourceLabel(locale, s.source),
    value: s.count,
    color: PH_SOURCE_COLORS[s.source],
  }));
  return (
    <DashboardCard
      title={tph(locale, "ph.mix.title")}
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
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tph(locale, "ph.mix.empty")}</p>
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
          centerSecondary={tph(locale, "ph.mix.center")}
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

/* ─────────────────────────── Changes over time ─────────────────────────── */

function TrendCard({ hub }: { hub: PriceHistoryHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.points.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trend.bucket, locale) }));
  const empty = data.every((p) => p.total === 0);
  const stackOrder: PriceHistorySource[] = ["price_list_manual", "bulk_update", "auto_reprice"];
  return (
    <DashboardCard
      title={tph(locale, "ph.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {stackOrder.map((s) => (
          <li key={s} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
            <span className="size-2 rounded-full" style={{ background: PH_SOURCE_COLORS[s] }} aria-hidden />
            {phSourceLabel(locale, s)}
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
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tph(locale, "ph.trend.empty")}</p>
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
                formatter={(value, name) => [formatCount(Number(value), locale), phSourceLabel(locale, name as PriceHistorySource)]}
              />
              {stackOrder.map((s, i) => (
                <Bar
                  key={s}
                  dataKey={s}
                  stackId="src"
                  fill={PH_SOURCE_COLORS[s]}
                  radius={i === stackOrder.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  maxBarSize={18}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Direction & top movers ─────────────────────────── */

function DirectionCard({ hub, items, spares }: { hub: PriceHistoryHubReport; items: ItemMap; spares: SpareMap }) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.rows.length);
  const order = (["increase", "decrease", "new", "unchanged", "removed"] as const).filter(
    (k) => k !== "removed" || hub.kinds.removed > 0,
  );
  return (
    <DashboardCard
      title={tph(locale, "ph.dir.title")}
      icon={<Waypoints className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
          {order.map((k) =>
            hub.kinds[k] > 0 ? (
              <span key={k} className="h-full" style={{ width: `${(hub.kinds[k] / total) * 100}%`, background: PH_KIND_COLORS[k] }} />
            ) : null,
          )}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {order.map((k) => {
            const Icon = PH_KIND_ICONS[k];
            return (
              <li key={k} className="flex items-center gap-2 px-1.5 py-1">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-[7px] text-white" style={{ background: PH_KIND_COLORS[k] }} aria-hidden>
                  <Icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{phKindLabel(locale, k)}</span>
                <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(hub.kinds[k], locale)}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--am-border-default)] pt-2">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">{tph(locale, "ph.dir.top")}</p>
        {hub.topMovers.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-secondary)]">
            {tph(locale, "ph.dir.empty")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {hub.topMovers.slice(0, 3).map((e) => {
              const ref = resolveItem(locale, e.itemId, e.itemCode, items, spares);
              return (
                <li key={e.id}>
                  <Link
                    href={priceHistoryEntryDetailsHref(e.id)}
                    className="am-focus-ring group flex items-center gap-2 rounded-[7px] px-1 py-1 hover:bg-[var(--am-surface-page)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                        {e.itemCode}
                      </span>
                      <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{e.priceListCode}</span>
                        {ref.name ? ` · ${ref.name}` : ""}
                      </span>
                    </span>
                    <KindBadge kind={classifyPriceChange(e)} pct={priceChangePct(e)} />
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

/* ─────────────────────────── Change log table ─────────────────────────── */

type SourceTab = PriceHistorySource | "all";

function LogCard({
  hub,
  items,
  spares,
  anchorRef,
}: {
  hub: PriceHistoryHubReport;
  items: ItemMap;
  spares: SpareMap;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SourceTab>("all");
  const q = query.trim().toLowerCase();
  const counts = Object.fromEntries(hub.sourceMix.map((s) => [s.source, s.count])) as Partial<Record<PriceHistorySource, number>>;
  const visible = hub.rows
    .filter((e) => tab === "all" || e.source === tab)
    .filter((e) => {
      if (!q) return true;
      const ref = resolveItem(locale, e.itemId, e.itemCode, items, spares);
      return `${e.itemCode} ${ref.item?.nameEn ?? ""} ${ref.item?.nameAr ?? ""} ${ref.partNumber} ${e.priceListCode} ${e.userNameEn} ${e.userNameAr} ${e.reason ?? ""} ${e.summaryEn} ${e.summaryAr} ${e.sourceRef ?? ""}`
        .toLowerCase()
        .includes(q);
    });

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 flex-1 scroll-mt-20 flex-col">
      <DashboardCard
        title={tph(locale, "ph.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="relative w-full min-w-0 sm:w-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tph(locale, "ph.table.search")}
              aria-label={tph(locale, "ph.table.search")}
              className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[16rem]"
            />
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            label={tph(locale, "ph.table.sources")}
            options={(["all", ...PRICE_HISTORY_SOURCES] as const).map((t) => ({
              id: t,
              label: t === "all" ? tph(locale, "ph.tab.all") : phSourceLabel(locale, t),
              color: t === "all" ? undefined : PH_SOURCE_COLORS[t],
              count: t === "all" ? hub.rows.length : counts[t] ?? 0,
            }))}
          />
        </div>
        {hub.rows.length === 0 ? (
          <EmptyState icon={ClipboardList} label={tph(locale, "ph.table.empty")}>
            <p className="max-w-md text-[11.5px] text-[var(--am-text-muted)]">{tph(locale, "ph.table.emptyHint")}</p>
            <Link href="/price-lists" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              <Tags className="size-3.5" aria-hidden />
              {tph(locale, "ph.priceLists")}
            </Link>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tph(locale, "ph.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[1040px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tph(locale, "ph.col.at")}</th>
                    <th className={TH}>{tph(locale, "ph.col.item")}</th>
                    <th className={cn(TH, "text-end")}>{tph(locale, "ph.col.old")}</th>
                    <th className={cn(TH, "text-end")}>{tph(locale, "ph.col.new")}</th>
                    <th className={TH}>{tph(locale, "ph.col.change")}</th>
                    <th className={TH}>{tph(locale, "ph.col.fx")}</th>
                    <th className={TH}>{tph(locale, "ph.col.source")}</th>
                    <th className={TH}>{tph(locale, "ph.col.user")}</th>
                    <th className={TH}>{tph(locale, "ph.col.reason")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((e) => {
                    const ref = resolveItem(locale, e.itemId, e.itemCode, items, spares);
                    return (
                      <RecordTableRow key={e.id}>
                        <td className="relative whitespace-nowrap px-3 py-2.5">
                          <StretchedRecordLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${e.priceListCode} · ${formatDateTime(e.at, locale)}`}>
                            <span className="block font-semibold tabular-nums text-[var(--am-text-primary)]">{formatDateTime(e.at, locale)}</span>
                            <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {e.priceListCode}
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {e.itemCode}
                          </span>
                          <span className="block max-w-[180px] truncate text-[11px] text-[var(--am-text-muted)]">{ref.name || "—"}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatUnitPrice(e.previousPrice, e.currency, locale)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatUnitPrice(e.newPrice, e.currency, locale)}
                        </td>
                        <td className="px-3 py-2.5">
                          <KindBadge kind={classifyPriceChange(e)} pct={priceChangePct(e)} />
                        </td>
                        <td className="px-3 py-2.5 text-[12px]">
                          <FxPair entry={e} />
                        </td>
                        <td className="px-3 py-2.5">
                          <PhSourceChip source={e.source} className="text-[12px]" />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block max-w-[140px] truncate font-semibold text-[var(--am-text-primary)]">{phUserName(locale, e)}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          {e.reason ? (
                            <span className="block max-w-[200px] truncate text-[var(--am-text-secondary)]" title={e.reason}>
                              {e.reason}
                            </span>
                          ) : (
                            <span className="text-[11px] text-[var(--am-text-muted)]">{tph(locale, "ph.reason.none")}</span>
                          )}
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {visible.map((e) => {
                const ref = resolveItem(locale, e.itemId, e.itemCode, items, spares);
                return (
                  <li key={e.id}>
                    <RecordCardLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${e.priceListCode}`} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {e.itemCode}
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                            <span dir="ltr">{e.priceListCode}</span>
                            {ref.name ? ` · ${ref.name}` : ""}
                          </p>
                        </div>
                        <KindBadge kind={classifyPriceChange(e)} pct={priceChangePct(e)} />
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tph(locale, "ph.col.old")}</p>
                          <p className="truncate font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                            {formatUnitPrice(e.previousPrice, e.currency, locale)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tph(locale, "ph.col.new")}</p>
                          <p className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatUnitPrice(e.newPrice, e.currency, locale)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--am-text-muted)]">{tph(locale, "ph.col.fx")}</p>
                          <FxPair entry={e} className="text-[11px]" />
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                        <PhSourceChip source={e.source} className="text-[11.5px]" />
                        <span className="min-w-0 truncate text-end">
                          {phUserName(locale, e)} · <span className="tabular-nums">{formatDateTime(e.at, locale)}</span>
                        </span>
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

/* ─────────────────────────── FX rate changes ─────────────────────────── */

function RatesCard({ changes }: { changes: RateChange[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tph(locale, "ph.rates.title")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        changes.length > 0 ? (
          <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
            {formatCount(changes.length, locale)}
          </span>
        ) : null
      }
    >
      {changes.length === 0 ? (
        <EmptyState icon={Coins} label={tph(locale, "ph.rates.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {changes.slice(0, 8).map((c) => {
            const up = (c.changePct ?? 0) > 0;
            return (
              <li key={c.rate.id}>
                <RecordCardLink
                  href={exchangeRateDetailsHref(c.rate.id)}
                  label={`${formatIsoDate(c.rate.effectiveDate, locale)} · ${formatFx(c.rate.egpPerUsd, locale)}`}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]" aria-hidden>
                    <Coins className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatFx(c.rate.egpPerUsd, locale)}
                      </span>
                      {c.changePct != null ? (
                        <span
                          className={cn(
                            "shrink-0 text-[11.5px] font-bold tabular-nums",
                            up ? "text-[var(--am-warning-600)]" : "text-[var(--am-blue-700)]",
                          )}
                          dir="ltr"
                        >
                          {formatSignedPct(c.changePct, locale)}
                        </span>
                      ) : (
                        <span className="shrink-0 text-[11px] font-semibold text-[var(--am-text-muted)]">{tph(locale, "ph.rates.first")}</span>
                      )}
                    </span>
                    <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                      <span className="truncate tabular-nums">
                        {formatIsoDate(c.rate.effectiveDate, locale)}
                        {c.previous ? (
                          <span dir="ltr"> · {formatFx(c.previous.egpPerUsd, locale)} →</span>
                        ) : null}
                      </span>
                      {c.linkedEntries > 0 ? (
                        <span className="shrink-0 tabular-nums">
                          {formatCount(c.linkedEntries, locale)} {tph(locale, "ph.rates.linked")}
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

/* ─────────────────────────── Runs & users ─────────────────────────── */

function JobsCard({ hub, ruleNames }: { hub: PriceHistoryHubReport; ruleNames: ReadonlyMap<string, string> }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tph(locale, "ph.jobs.title")}
      icon={<ListOrdered className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.jobs.length === 0 ? (
        <EmptyState icon={ListOrdered} label={tph(locale, "ph.jobs.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.jobs.slice(0, 7).map((j) => {
            const href = j.source === "bulk_update" ? bulkPriceUpdateDetailsHref(j.sourceRef) : autoRepriceRuleDetailsHref(j.sourceRef);
            const title = j.source === "auto_reprice" ? ruleNames.get(j.sourceRef) ?? j.sourceRef : j.sourceRef;
            return (
              <li key={j.key}>
                <RecordCardLink href={href} label={`${phSourceLabel(locale, j.source)} · ${title}`} className="flex items-center gap-3 px-3.5 py-2.5">
                  <PhSourceChip source={j.source} iconOnly className="shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir={j.source === "bulk_update" ? "ltr" : undefined}>
                        {title}
                      </span>
                      {j.avgChangePct != null ? (
                        <span className="shrink-0 text-[11.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatSignedPct(j.avgChangePct, locale)}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--am-text-secondary)]">
                      <span className="truncate">
                        {formatCount(j.itemCount, locale)} {tph(locale, "ph.jobs.items")} · {formatCount(j.entries.length, locale)} {tph(locale, "ph.jobs.changes")} ·{" "}
                        <span dir="ltr">{j.priceListCodes.join(", ")}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-[var(--am-text-muted)]">{formatDateTime(j.lastAt, locale)}</span>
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

function UsersCard({ hub, onUser }: { hub: PriceHistoryHubReport; onUser: (id: string) => void }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.users.map((u) => u.count));
  return (
    <DashboardCard
      title={tph(locale, "ph.users.title")}
      icon={<UserRound className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.users.length === 0 ? (
        <EmptyState icon={Users} label={tph(locale, "ph.users.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.users.slice(0, 7).map((u) => {
            const name = partyName(locale, u.nameEn, u.nameAr);
            return (
              <li key={u.userId}>
                <button
                  type="button"
                  onClick={() => onUser(u.userId)}
                  className="am-focus-ring flex w-full items-center gap-3 px-3.5 py-2.5 text-start am-transition-colors hover:bg-[var(--am-surface-page)]"
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-surface-page)] text-[12px] font-extrabold text-[var(--am-blue-700)]" aria-hidden>
                    {(name[0] ?? "?").toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(u.count, locale)}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(u.count / max) * 100}%` }} />
                      </span>
                      <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                        ↑{u.increases} · ↓{u.decreases}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[10.5px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(u.lastAt, locale)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function PriceHistoryOverview() {
  const { locale, dir } = useLocale();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();
  const historyVersion = usePriceHistory();
  const priceLists = usePriceLists();
  const rates = useExchangeRates();
  const rules = useAutoRepriceRules();
  const itemList = useItems();
  const spareList = useSpareParts();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [listId, setListId] = useState(() => searchParams.get("list")?.trim() ?? "");
  const [itemId, setItemId] = useState(() => searchParams.get("item")?.trim() ?? "");
  const [source, setSource] = useState<PriceHistorySource | "">(() => {
    const s = searchParams.get("source")?.trim() ?? "";
    return (PRICE_HISTORY_SOURCES as readonly string[]).includes(s) ? (s as PriceHistorySource) : "";
  });
  const [userId, setUserId] = useState("");
  const [currency, setCurrency] = useState<PricingCurrency | "all">("all");
  const [importOpen, setImportOpen] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => new Map(itemList.map((i) => [i.id, i] as const)), [itemList]);
  const spares = useMemo(() => new Map(spareList.map((s) => [s.itemId, s] as const)), [spareList]);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  // `listPriceHistory` hydrates synchronously; gated until mount so SSR HTML matches.
  const all = useMemo<readonly PriceHistoryEntry[]>(() => {
    if (!mounted) return [];
    void historyVersion;
    return listPriceHistory();
  }, [mounted, historyVersion]);

  const fxRuleIds = useMemo(() => new Set(rules.filter((r) => r.ruleType === "fx_linked").map((r) => r.id)), [rules]);
  const ruleNames = useMemo(() => new Map(rules.map((r) => [r.id, partyName(locale, r.nameEn, r.nameAr)] as const)), [rules, locale]);

  const rows = filterPriceHistoryEntries(all, {
    from,
    to,
    priceListId: listId || undefined,
    itemId: itemId || undefined,
    source: source || undefined,
    userId: userId || undefined,
    currency: currency === "all" ? undefined : currency,
  });
  const hub = buildPriceHistoryHub(rows, { from, to }, { fxRuleIds });
  const rateChanges = mounted ? buildRateChanges(rates, { from, to }, rows) : [];

  const listOptions: Option[] = priceLists.map((l) => ({
    id: l.id,
    label: l.code,
    secondary: partyName(locale, l.nameEn, l.nameAr),
    keywords: `${l.code} ${l.nameEn} ${l.nameAr}`,
  }));
  const itemOptions: Option[] = itemList.map((i) => ({
    id: i.id,
    label: i.itemCode,
    secondary: partyName(locale, i.nameEn, i.nameAr),
    keywords: `${i.nameEn} ${i.nameAr} ${i.partNumber ?? ""}`,
  }));
  const userOptions: Option[] = [
    ...new Map(all.map((e) => [e.userId, { id: e.userId, label: phUserName(locale, e) }] as const)).values(),
  ];

  function focusTable() {
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Export = the current filtered set, with every §31 field.
  function exportCsv() {
    if (hub.rows.length === 0) return;
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const headers = [
      "ph.col.entry",
      "ph.col.at",
      "ph.col.list",
      "ph.col.item",
      "ph.col.currency",
      "ph.col.old",
      "ph.col.new",
      "ph.col.changePct",
      "ph.col.type",
      "ph.col.oldFx",
      "ph.col.newFx",
      "ph.col.source",
      "ph.col.sourceRef",
      "ph.col.user",
      "ph.col.reason",
      "ph.col.effective",
    ] as const;
    const lines = [headers.map((h) => cell(tph(locale, h))).join(",")];
    for (const e of hub.rows) {
      const pct = priceChangePct(e);
      lines.push(
        [
          e.id,
          formatDateTime(e.at, locale),
          e.priceListCode,
          e.itemCode,
          e.currency,
          e.previousPrice == null ? "" : e.previousPrice.toFixed(2),
          e.newPrice.toFixed(2),
          pct == null ? "" : pct.toFixed(2),
          phKindLabel(locale, classifyPriceChange(e)),
          e.previousFxEgpPerUsd == null ? "" : String(e.previousFxEgpPerUsd),
          e.newFxEgpPerUsd == null ? "" : String(e.newFxEgpPerUsd),
          phSourceLabel(locale, e.source),
          e.sourceRef ?? "",
          phUserName(locale, e),
          e.reason ?? "",
          e.effectiveFrom,
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-price-history-${todayIsoDate()}.csv`);
    toast.push(tph(locale, "ph.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tph(locale, "ph.title")}
          subtitle={tph(locale, "ph.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <History className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tph(locale, "ph.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tph(locale, "ph.import")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined}
                aria-label={tph(locale, "ph.export")}
              >
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tph(locale, "ph.export")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} rateChanges={rateChanges.length} />
        </div>
      </div>

      <PhHonestyNote className="relative z-[1]" />

      <FilterBar
        lists={listOptions}
        items={itemOptions}
        users={userOptions}
        listId={listId}
        itemId={itemId}
        source={source}
        userId={userId}
        currency={currency}
        onList={setListId}
        onItem={setItemId}
        onSource={setSource}
        onUser={setUserId}
        onCurrency={setCurrency}
      />

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <SourcesCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DirectionCard hub={hub} items={items} spares={spares} />
        </div>
      </div>

      <div className="am-ptr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <LogCard hub={hub} items={items} spares={spares} anchorRef={tableRef} />
        </div>
        <div className="min-h-0 min-w-0">
          <RatesCard changes={rateChanges} />
        </div>
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <JobsCard hub={hub} ruleNames={ruleNames} />
        </div>
        <div className="min-h-0 min-w-0">
          <UsersCard
            hub={hub}
            onUser={(id) => {
              setUserId(id);
              focusTable();
            }}
          />
        </div>
      </div>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tph(locale, "ph.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tph(locale, "ph.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tph(locale, "ph.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}
