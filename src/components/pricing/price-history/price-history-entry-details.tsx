"use client";

"use no memo";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  Boxes,
  CalendarClock,
  ChevronRight,
  Clock,
  Coins,
  FileCheck2,
  History,
  LineChart as LineIcon,
  Link2,
  MessageSquareText,
  Tag,
  Tags,
  TrendingDown,
  TrendingUp,
  UserRound,
  Wrench,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import {
  formatFx,
  FxPair,
  KindBadge,
  PH_KIND_COLORS,
  PH_SOURCE_ICONS,
  phKindLabel,
  PhHonestyNote,
  PhSourceChip,
  phSourceLabel,
  phSummary,
  phUserName,
} from "@/components/pricing/price-history/price-history-shared";
import {
  EmptyState,
  formatSignedPct,
  formatUnitPrice,
  partyName,
  resolveItem,
  TH,
  THEAD,
  TOOLTIP_STYLE,
} from "@/components/supplier-prices/supplier-prices-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tph } from "@/i18n/price-history-hub";
import { useAutoRepriceRules } from "@/lib/automatic-repricing-store";
import { cn } from "@/lib/cn";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { listPriceHistory, usePriceHistory } from "@/lib/price-history-store";
import {
  buildPriceHistoryEntryDetail,
  classifyPriceChange,
  findRateRecord,
  hasFxChange,
  priceChangePct,
  productDay,
  type PriceHistoryEntryDetail,
} from "@/lib/price-history-overview";
import { usePriceLists } from "@/lib/price-lists-store";
import {
  approvalRequestDetailsHref,
  autoRepriceRuleDetailsHref,
  bulkPriceUpdateDetailsHref,
  exchangeRateDetailsHref,
  priceHistoryEntryDetailsHref,
  priceListDetailsHref,
} from "@/lib/record-routes";
import { useSpareParts } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PriceHistoryEntry } from "@/types/pricing";

/* ─────────────────────────── Source job link ─────────────────────────── */

interface SourceLink {
  label: string;
  value: string;
  href: string | null;
  icon: typeof Tag;
}

/**
 * `sourceRef` holds the bulk job id (bulk_update) or the automatic rule id
 * (auto_reprice); an `arq…` reference is an approval request.
 */
function sourceLinkFor(locale: Locale, entry: PriceHistoryEntry, ruleNames: ReadonlyMap<string, string>): SourceLink {
  const ref = entry.sourceRef;
  if (ref && ref.startsWith("arq")) {
    return { label: tph(locale, "ph.d.links.approval"), value: ref, href: approvalRequestDetailsHref(ref), icon: FileCheck2 };
  }
  if (entry.source === "bulk_update" && ref) {
    return { label: tph(locale, "ph.d.links.bulk"), value: ref, href: bulkPriceUpdateDetailsHref(ref), icon: PH_SOURCE_ICONS.bulk_update };
  }
  if (entry.source === "auto_reprice" && ref) {
    const name = ruleNames.get(ref);
    return {
      label: tph(locale, "ph.d.links.rule"),
      value: name ?? ref,
      href: name ? autoRepriceRuleDetailsHref(ref) : null,
      icon: PH_SOURCE_ICONS.auto_reprice,
    };
  }
  return { label: tph(locale, "ph.d.links.job"), value: tph(locale, "ph.d.links.manual"), href: null, icon: PH_SOURCE_ICONS.price_list_manual };
}

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Tag; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function LinkRow({
  icon: Icon,
  label,
  value,
  href,
  hint,
  ltr,
}: {
  icon: typeof Tag;
  label: string;
  value: string;
  href: string | null;
  hint?: string;
  ltr?: boolean;
}) {
  const body = (
    <>
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-[var(--am-text-muted)]">{label}</span>
        <span
          className={cn("block truncate text-[12.5px] font-bold", href ? "text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" : "text-[var(--am-text-secondary)]")}
          dir={ltr ? "ltr" : undefined}
        >
          {value}
        </span>
        {hint ? <span className="block truncate text-[10.5px] text-[var(--am-text-muted)]">{hint}</span> : null}
      </span>
      {href ? <ChevronRight className="size-4 shrink-0 text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden /> : null}
    </>
  );
  return href ? (
    <Link href={href} className="am-focus-ring group flex items-center gap-2.5 rounded-[9px] px-1.5 py-2 am-transition-colors hover:bg-[var(--am-surface-page)]">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-2.5 px-1.5 py-2">{body}</div>
  );
}

/* ─────────────────────────── Who / when / why ─────────────────────────── */

function WhoCard({ detail }: { detail: PriceHistoryEntryDetail }) {
  const { locale } = useLocale();
  const e = detail.entry;
  const summary = phSummary(locale, e);
  return (
    <DashboardCard
      title={tph(locale, "ph.d.who.title")}
      icon={<UserRound className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3 pt-1"
    >
      <div className="divide-y divide-[var(--am-border-default)]">
        <InfoRow icon={UserRound} label={tph(locale, "ph.d.who.user")} value={phUserName(locale, e)} />
        <InfoRow icon={Clock} label={tph(locale, "ph.d.who.at")} value={<span className="tabular-nums">{formatDateTime(e.at, locale, { weekday: true })}</span>} />
        <InfoRow
          icon={MessageSquareText}
          label={tph(locale, "ph.d.who.reason")}
          value={e.reason ? e.reason : <span className="font-medium text-[var(--am-text-muted)]">{tph(locale, "ph.reason.none")}</span>}
        />
        <InfoRow
          icon={CalendarClock}
          label={tph(locale, "ph.d.who.effective")}
          value={
            <span className="tabular-nums">
              {formatIsoDate(e.effectiveFrom, locale)} — {e.effectiveTo ? formatIsoDate(e.effectiveTo, locale) : tph(locale, "ph.d.who.openEnded")}
            </span>
          }
        />
        {summary ? <InfoRow icon={History} label={tph(locale, "ph.d.who.summary")} value={<span className="font-medium">{summary}</span>} /> : null}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Timeline chart ─────────────────────────── */

function TimelineCard({ detail }: { detail: PriceHistoryEntryDetail }) {
  const { locale } = useLocale();
  const e = detail.entry;
  const data = detail.timeline.map((t, i) => ({
    id: t.id,
    idx: i,
    label: formatIsoDate(productDay(t.at), locale),
    at: t.at,
    price: t.newPrice,
  }));
  const current = data[detail.timelineIndex];
  const single = data.length < 2;
  return (
    <DashboardCard
      title={tph(locale, "ph.d.chart.title")}
      icon={<LineIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
          {tph(locale, "ph.d.chart.price")} <span dir="ltr">({e.currency})</span>
        </li>
        <li className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <span className="size-2.5 rounded-full border-2 border-[var(--am-surface-raised)] ring-2" style={{ background: PH_KIND_COLORS[detail.kind], ["--tw-ring-color" as string]: PH_KIND_COLORS[detail.kind] }} aria-hidden />
          {tph(locale, "ph.d.chart.this")}
        </li>
      </ul>
      {single ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--am-blue-100)] px-3 py-1.5 text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {formatUnitPrice(e.newPrice, e.currency, locale)}
          </span>
          <p className="max-w-xs text-[12px] font-medium text-[var(--am-text-secondary)]">{tph(locale, "ph.d.chart.single")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="idx"
                type="number"
                domain={[0, data.length - 1]}
                ticks={data.map((d) => d.idx)}
                tickFormatter={(v: number) => data[v]?.label ?? ""}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={18}
                reversed={locale === "ar"}
              />
              <YAxis
                domain={[(min: number) => Math.max(0, min * 0.95), (max: number) => max * 1.05]}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(v < 10 ? 1 : 0))}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value) => [formatUnitPrice(Number(value), e.currency, locale), tph(locale, "ph.d.chart.price")]}
                labelFormatter={(_label, payload) => {
                  const at = payload?.[0]?.payload?.at as string | undefined;
                  return at ? formatDateTime(at, locale) : "";
                }}
              />
              <Line
                type="stepAfter"
                dataKey="price"
                stroke="var(--am-navy-800)"
                strokeWidth={2.25}
                dot={{ r: 3.5, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: "var(--am-navy-800)" }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
              {current ? (
                <ReferenceDot
                  x={current.idx}
                  y={current.price}
                  r={7}
                  fill={PH_KIND_COLORS[detail.kind]}
                  stroke="var(--am-surface-raised)"
                  strokeWidth={3}
                />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Linked records ─────────────────────────── */

function LinksCard({
  detail,
  listName,
  itemName,
  itemHref,
  isSpare,
  source,
  fxOld,
  fxNew,
}: {
  detail: PriceHistoryEntryDetail;
  listName: string;
  itemName: string;
  itemHref: string | null;
  isSpare: boolean;
  source: SourceLink;
  fxOld: { id: string; date: string } | null;
  fxNew: { id: string; date: string } | null;
}) {
  const { locale } = useLocale();
  const e = detail.entry;
  const fxMoved = hasFxChange(e);
  return (
    <DashboardCard
      title={tph(locale, "ph.d.links.title")}
      icon={<Link2 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-0.5 p-2"
    >
      <LinkRow
        icon={Tags}
        label={tph(locale, "ph.d.links.list")}
        value={e.priceListCode}
        hint={listName || undefined}
        href={priceListDetailsHref(e.priceListId, { item: e.itemId })}
        ltr
      />
      <LinkRow
        icon={isSpare ? Wrench : Boxes}
        label={tph(locale, isSpare ? "ph.d.links.spare" : "ph.d.links.item")}
        value={e.itemCode}
        hint={itemName || undefined}
        href={itemHref}
        ltr
      />
      <LinkRow icon={source.icon} label={source.label} value={source.value} href={source.href} />
      {e.previousFxEgpPerUsd != null && fxMoved ? (
        <LinkRow
          icon={Coins}
          label={tph(locale, "ph.d.links.fxOld")}
          value={formatFx(e.previousFxEgpPerUsd, locale)}
          hint={fxOld ? formatIsoDate(fxOld.date, locale) : tph(locale, "ph.d.links.missing")}
          href={fxOld ? exchangeRateDetailsHref(fxOld.id) : null}
          ltr
        />
      ) : null}
      {e.newFxEgpPerUsd != null ? (
        <LinkRow
          icon={Coins}
          label={tph(locale, fxMoved ? "ph.d.links.fxNew" : "ph.rates.inForce")}
          value={formatFx(e.newFxEgpPerUsd, locale)}
          hint={fxNew ? formatIsoDate(fxNew.date, locale) : tph(locale, "ph.d.links.missing")}
          href={fxNew ? exchangeRateDetailsHref(fxNew.id) : null}
          ltr
        />
      ) : null}
    </DashboardCard>
  );
}

/* ─────────────────────────── Entry tables ─────────────────────────── */

function EntryTable({
  title,
  icon,
  rows,
  currentId,
  showItem,
  itemName,
  empty,
}: {
  title: string;
  icon: ReactNode;
  rows: PriceHistoryEntry[];
  currentId: string;
  showItem: boolean;
  itemName: (e: PriceHistoryEntry) => string;
  empty?: string;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={title}
      icon={icon}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
          {formatCount(rows.length, locale)}
        </span>
      }
    >
      {empty ? (
        <EmptyState icon={Boxes} label={empty} />
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[560px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{showItem ? tph(locale, "ph.col.item") : tph(locale, "ph.col.at")}</th>
                  <th className={cn(TH, "text-end")}>{tph(locale, "ph.col.old")}</th>
                  <th className={cn(TH, "text-end")}>{tph(locale, "ph.col.new")}</th>
                  <th className={TH}>{tph(locale, "ph.col.change")}</th>
                  <th className={TH}>{showItem ? tph(locale, "ph.col.list") : tph(locale, "ph.col.source")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isThis = r.id === currentId;
                  return (
                    <RecordTableRow key={r.id} className={isThis ? "bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]" : undefined}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={priceHistoryEntryDetailsHref(r.id)} label={`${r.itemCode} · ${formatDateTime(r.at, locale)}`}>
                          {showItem ? (
                            <>
                              <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {r.itemCode}
                              </span>
                              <span className="block max-w-[180px] truncate text-[11px] text-[var(--am-text-muted)]">{itemName(r) || "—"}</span>
                            </>
                          ) : (
                            <span className="block whitespace-nowrap font-semibold tabular-nums text-[var(--am-text-primary)]">{formatDateTime(r.at, locale)}</span>
                          )}
                          {isThis ? <span className="mt-0.5 block text-[10.5px] font-bold text-[var(--am-blue-700)]">{tph(locale, "ph.d.this")}</span> : null}
                        </StretchedRecordLink>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {formatUnitPrice(r.previousPrice, r.currency, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUnitPrice(r.newPrice, r.currency, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <KindBadge kind={classifyPriceChange(r)} pct={priceChangePct(r)} />
                      </td>
                      <td className="px-3 py-2.5">
                        {showItem ? (
                          <span className="font-semibold text-[var(--am-text-secondary)]" dir="ltr">
                            {r.priceListCode}
                          </span>
                        ) : (
                          <PhSourceChip source={r.source} className="text-[12px]" />
                        )}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <RecordCardLink href={priceHistoryEntryDetailsHref(r.id)} label={`${r.itemCode} · ${formatDateTime(r.at, locale)}`} className="px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir={showItem ? "ltr" : undefined}>
                        {showItem ? r.itemCode : formatDateTime(r.at, locale)}
                      </p>
                      <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                        {showItem ? itemName(r) || "—" : phSourceLabel(locale, r.source)}
                        {r.id === currentId ? <span className="font-bold text-[var(--am-blue-700)]"> · {tph(locale, "ph.d.this")}</span> : null}
                      </p>
                    </div>
                    <span className="shrink-0 text-end">
                      <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUnitPrice(r.newPrice, r.currency, locale)}
                      </span>
                      <span className="mt-0.5 block">
                        <KindBadge kind={classifyPriceChange(r)} pct={priceChangePct(r)} />
                      </span>
                    </span>
                  </div>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function NotFound({ locale }: { locale: Locale }) {
  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <EmptyState icon={History} label={tph(locale, "ph.d.notFound")}>
          <Link href="/price-history" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {tph(locale, "ph.d.back")}
          </Link>
        </EmptyState>
      </div>
    </PageFrame>
  );
}

export function PriceHistoryEntryDetails({ entryId }: { entryId: string }) {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const itemsHydrated = useItemsHydrated();
  const historyVersion = usePriceHistory();
  const priceLists = usePriceLists();
  const rates = useExchangeRates();
  const rules = useAutoRepriceRules();
  const itemList = useItems();
  const spareList = useSpareParts();

  const detail = useMemo(() => {
    if (!mounted) return null;
    void historyVersion;
    return buildPriceHistoryEntryDetail(listPriceHistory(), entryId);
  }, [mounted, historyVersion, entryId]);

  if (!mounted || !itemsHydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  if (!detail) return <NotFound locale={locale} />;

  const e = detail.entry;
  const items = new Map(itemList.map((i) => [i.id, i] as const));
  const spares = new Map(spareList.map((s) => [s.itemId, s] as const));
  const ref = resolveItem(locale, e.itemId, e.itemCode, items, spares);
  const list = priceLists.find((l) => l.id === e.priceListId);
  const listName = list ? partyName(locale, list.nameEn, list.nameAr) : "";
  const ruleNames = new Map(rules.map((r) => [r.id, partyName(locale, r.nameEn, r.nameAr)] as const));
  const source = sourceLinkFor(locale, e, ruleNames);
  const day = productDay(e.at);
  const fxOldRec = findRateRecord(rates, e.previousFxEgpPerUsd, day);
  const fxNewRec = findRateRecord(rates, e.newFxEgpPerUsd, day);
  const fxMoved = hasFxChange(e);
  const isManual = !e.sourceRef;
  const itemNameOf = (r: PriceHistoryEntry) => resolveItem(locale, r.itemId, r.itemCode, items, spares).name;
  const kindTone =
    detail.kind === "increase" ? ("orange" as const) : detail.kind === "decrease" ? ("blue" as const) : ("purple" as const);

  const kpis = [
    {
      id: "old",
      icon: Tag,
      tone: "purple" as const,
      label: tph(locale, "ph.d.kpi.old"),
      value: formatUnitPrice(e.previousPrice, e.currency, locale),
      footer: e.previousPrice == null ? tph(locale, "ph.d.noPrevious") : e.priceListCode,
    },
    {
      id: "new",
      icon: Tag,
      tone: "blue" as const,
      label: tph(locale, "ph.d.kpi.new"),
      value: formatUnitPrice(e.newPrice, e.currency, locale),
      footer: `${tph(locale, "ph.col.effective")}: ${formatIsoDate(e.effectiveFrom, locale)}`,
    },
    {
      id: "change",
      icon: detail.kind === "decrease" ? TrendingDown : TrendingUp,
      tone: kindTone,
      label: tph(locale, "ph.d.kpi.change"),
      value: detail.changePct != null ? formatSignedPct(detail.changePct, locale) : "—",
      footer: phKindLabel(locale, detail.kind),
    },
    {
      id: "oldFx",
      icon: Coins,
      tone: "purple" as const,
      label: tph(locale, "ph.d.kpi.oldFx"),
      value: formatFx(e.previousFxEgpPerUsd, locale),
      footer: e.previousFxEgpPerUsd == null ? tph(locale, "ph.fx.none") : tph(locale, "ph.d.egpPerUsd"),
    },
    {
      id: "newFx",
      icon: Coins,
      tone: fxMoved ? ("orange" as const) : ("blue" as const),
      label: tph(locale, "ph.d.kpi.newFx"),
      value: formatFx(e.newFxEgpPerUsd, locale),
      footer:
        e.newFxEgpPerUsd == null
          ? tph(locale, "ph.fx.none")
          : fxMoved
            ? `${tph(locale, "ph.d.fxMoved")}: ${formatSignedPct(detail.fxPct, locale)}`
            : tph(locale, "ph.d.fxSame"),
    },
    {
      id: "source",
      icon: PH_SOURCE_ICONS[e.source],
      tone: "green" as const,
      label: tph(locale, "ph.d.kpi.source"),
      value: phSourceLabel(locale, e.source),
      footer: e.sourceRef ? source.value : tph(locale, "ph.d.links.manual"),
    },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/price-history" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tph(locale, "ph.d.back")}
              </Link>
            }
            title={
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span dir="ltr">{e.itemCode}</span>
                {ref.name ? <span className="text-[0.8em] font-semibold text-white/85">{ref.name}</span> : null}
              </span>
            }
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                  <Tags className="size-3" aria-hidden />
                  {e.priceListCode}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span className="size-1.5 rounded-full" style={{ background: PH_KIND_COLORS[detail.kind] }} aria-hidden />
                  {phKindLabel(locale, detail.kind)}
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                  {e.currency}
                </span>
                <span className="tabular-nums text-white/75">{formatDateTime(e.at, locale)}</span>
                <span className="text-white/60" dir="ltr">
                  {e.id}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <History className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <Link href={priceListDetailsHref(e.priceListId, { item: e.itemId })} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Tags className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tph(locale, "ph.d.openList")}</span>
                </Link>
                {ref.href ? (
                  <Link href={ref.href} className={BANNER_GHOST_BUTTON_CLASS}>
                    {ref.spare ? <Wrench className="size-3.5" aria-hidden /> : <Boxes className="size-3.5" aria-hidden />}
                    <span className="hidden md:inline">{tph(locale, "ph.d.openItem")}</span>
                  </Link>
                ) : null}
                {source.href ? (
                  <Link href={source.href} className={BANNER_GHOST_BUTTON_CLASS}>
                    <source.icon className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tph(locale, "ph.d.openJob")}</span>
                  </Link>
                ) : null}
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <PhHonestyNote className="relative z-[1]" />

        <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <WhoCard detail={detail} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <TimelineCard detail={detail} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <LinksCard
              detail={detail}
              listName={listName}
              itemName={ref.name}
              itemHref={ref.href}
              isSpare={Boolean(ref.spare)}
              source={source}
              fxOld={fxOldRec ? { id: fxOldRec.id, date: fxOldRec.effectiveDate } : null}
              fxNew={fxNewRec ? { id: fxNewRec.id, date: fxNewRec.effectiveDate } : null}
            />
          </div>
        </div>

        <div className="relative z-[1] flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-2.5 text-[12px] shadow-[var(--am-shadow-card)]">
          <span className="font-semibold text-[var(--am-text-muted)]">{tph(locale, "ph.col.change")}</span>
          <span className="inline-flex items-center gap-2 tabular-nums" dir="ltr">
            <span className="text-[var(--am-text-secondary)]">{formatUnitPrice(e.previousPrice, e.currency, locale)}</span>
            <ArrowRight className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
            <span className="font-extrabold text-[var(--am-text-primary)]">{formatUnitPrice(e.newPrice, e.currency, locale)}</span>
          </span>
          <KindBadge kind={detail.kind} pct={detail.changePct} size="md" />
          <span className="font-semibold text-[var(--am-text-muted)]">{tph(locale, "ph.col.fx")}</span>
          <FxPair entry={e} className="text-[12.5px]" />
          <PhSourceChip source={e.source} className="ms-auto text-[12px]" />
        </div>

        <div className="am-apw-report-grid relative z-[1]">
          <div className="min-h-0 min-w-0">
            <EntryTable
              title={tph(locale, "ph.d.sib.title")}
              icon={<Boxes className="size-[18px]" aria-hidden />}
              rows={detail.siblings}
              currentId={e.id}
              showItem
              itemName={itemNameOf}
              empty={isManual ? tph(locale, "ph.d.sib.single") : undefined}
            />
          </div>
          <div className="min-h-0 min-w-0">
            <EntryTable
              title={tph(locale, "ph.d.hist.title")}
              icon={<History className="size-[18px]" aria-hidden />}
              rows={[...detail.timeline].reverse()}
              currentId={e.id}
              showItem={false}
              itemName={itemNameOf}
            />
          </div>
        </div>
      </div>
    </PageFrame>
  );
}
