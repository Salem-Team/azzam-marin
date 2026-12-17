"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  BadgeCheck,
  Boxes,
  ClipboardList,
  Download,
  FileOutput,
  FileText,
  Filter,
  Hourglass,
  Plus,
  Search,
  Table2,
  Target,
  TrendingUp,
  Upload,
  Users,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { QuotationFormDialog } from "@/components/quotations/quotation-form-dialog";
import { exportQuotationsCsv, QUOTATION_STATUS_COLOR, QuotationStatusBadge } from "@/components/quotations/quotations-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { bucketLabel, EmptyState, ItemThumb, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD, TOOLTIP_STYLE } from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tqh, tqhf } from "@/i18n/quotations-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import {
  buildQuotationsHub,
  EXPIRY_WINDOW_DAYS,
  filterQuotationRows,
  QUOTATION_STATUSES,
  type QuotationRow,
  type QuotationsHub,
  type QuotationStatusTab,
} from "@/lib/quotations-hub";
import { applyQuotationExpiryRules, useQuotations } from "@/lib/quotations-store";
import { customerDetailsHref, itemDetailsHref, quotationDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE_SIZE = 12;
const usd = (v: number, locale: Locale) => formatMoney(v, "USD", locale);

function expiryLabel(row: QuotationRow, locale: Locale): string {
  if (row.daysLeft < 0) return tqh(locale, "qth.expiring.past");
  if (row.daysLeft === 0) return tqh(locale, "qth.expiring.today");
  return tqhf(locale, "qth.expiring.in", { n: formatCount(row.daysLeft, locale) });
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: QuotationsHub }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const tiles = [
    { id: "docs", icon: FileText, tone: "blue" as const, label: tqh(locale, "qth.kpi.documents"), value: formatCount(t.documents, locale), footer: tqh(locale, "qth.kpi.documentsFoot") },
    { id: "pipe", icon: Wallet, tone: "purple" as const, label: tqh(locale, "qth.kpi.pipeline"), value: usd(t.pipelineUsd, locale), footer: tqh(locale, "qth.kpi.pipelineFoot") },
    {
      id: "acc",
      icon: BadgeCheck,
      tone: "green" as const,
      label: tqh(locale, "qth.kpi.accepted"),
      value: usd(t.acceptedUsd, locale),
      footer: tqhf(locale, "qth.kpi.acceptedFoot", { n: formatCount(t.byStatus.accepted, locale) }),
    },
    {
      id: "win",
      icon: Target,
      tone: "blue" as const,
      label: tqh(locale, "qth.kpi.win"),
      value: t.winRatePct == null ? "—" : formatShare(t.winRatePct, locale),
      footer: tqh(locale, t.winRatePct == null ? "qth.kpi.winNone" : "qth.kpi.winFoot"),
    },
    {
      id: "exp",
      icon: Hourglass,
      tone: t.expiringSoon > 0 ? ("red" as const) : ("orange" as const),
      label: tqh(locale, "qth.kpi.expiring"),
      value: formatCount(t.expiringSoon, locale),
      footer: tqhf(locale, "qth.kpi.expiringFoot", { n: formatCount(EXPIRY_WINDOW_DAYS, locale) }),
    },
    {
      id: "conv",
      icon: FileOutput,
      tone: "orange" as const,
      label: tqh(locale, "qth.kpi.convert"),
      value: formatCount(t.awaitingConversion, locale),
      footer: tqhf(locale, "qth.kpi.convertFoot", { n: formatCount(t.converted, locale) }),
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

/* ─────────────────────────── Charts / cards ─────────────────────────── */

function TrendCard({ hub }: { hub: QuotationsHub }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.documents === 0);
  return (
    <DashboardCard
      title={tqh(locale, "qth.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="flex items-center gap-3">
          {[
            { k: "q", c: AM_CHART_PALETTE.primary, l: tqh(locale, "qth.trend.quoted") },
            { k: "a", c: AM_CHART_PALETTE.positive, l: tqh(locale, "qth.trend.accepted") },
          ].map((x) => (
            <li key={x.k} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: x.c }} aria-hidden />
              {x.l}
            </li>
          ))}
        </ul>
      }
    >
      {empty ? (
        <EmptyState icon={TrendingUp} label={tqh(locale, "qth.trend.empty")} />
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={20} reversed={locale === "ar"} />
              <YAxis tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }} axisLine={false} tickLine={false} width={52} orientation={locale === "ar" ? "right" : "left"} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [usd(Number(value), locale), name === "quotedUsd" ? tqh(locale, "qth.trend.quoted") : tqh(locale, "qth.trend.accepted")]} />
              <Bar dataKey="quotedUsd" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="acceptedUsd" fill={AM_CHART_PALETTE.positive} radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function FunnelCard({ hub, onPick }: { hub: QuotationsHub; onPick: (s: QuotationStatusTab) => void }) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.totals.documents);
  return (
    <DashboardCard
      title={tqh(locale, "qth.funnel.title")}
      icon={<Filter className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
    >
      <ul className="flex flex-1 flex-col justify-center gap-2.5">
        {QUOTATION_STATUSES.map((s) => {
          const n = hub.totals.byStatus[s];
          return (
            <li key={s}>
              <button type="button" onClick={() => onPick(s)} className="am-focus-ring flex w-full flex-col gap-1.5 rounded-[8px] text-start">
                <span className="flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="flex items-center gap-2 font-bold text-[var(--am-text-primary)]">
                    <span className="size-2 rounded-full" style={{ background: QUOTATION_STATUS_COLOR[s] }} aria-hidden />
                    {tqh(locale, `qth.status.${s}`)}
                  </span>
                  <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(n, locale)}</span>
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(n / total) * 100}%`, background: QUOTATION_STATUS_COLOR[s] }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-[var(--am-border-default)] pt-2 text-[11px] font-medium text-[var(--am-text-muted)]">
        {tqhf(locale, "qth.funnel.avgDiscount", { v: formatShare(hub.totals.avgDiscountPct, locale) })}
      </p>
    </DashboardCard>
  );
}

function ExpiringCard({ hub }: { hub: QuotationsHub }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tqh(locale, "qth.expiring.title")}
      icon={<Hourglass className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.expiring.length === 0 ? (
        <EmptyState icon={Hourglass} label={tqh(locale, "qth.expiring.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.expiring.map((r) => (
            <li key={r.record.id}>
              <Link href={quotationDetailsHref(r.record.id)} className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                    {r.record.number}
                  </span>
                  <span className="block truncate text-[11.5px] text-[var(--am-text-secondary)]">{locale === "ar" ? r.customerNameAr : r.customerNameEn}</span>
                </span>
                <span className="text-end">
                  <span className="block text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatMoney(r.total, r.currency, locale)}
                  </span>
                  <span className={cn("block text-[10.5px] font-bold", r.daysLeft <= 2 ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]")}>{expiryLabel(r, locale)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function CustomersCard({ hub }: { hub: QuotationsHub }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.topCustomers.map((c) => c.quotedUsd));
  return (
    <DashboardCard
      title={tqh(locale, "qth.customers.title")}
      icon={<Users className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topCustomers.length === 0 ? (
        <EmptyState icon={Users} label={tqh(locale, "qth.customers.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.topCustomers.map((c) => (
            <li key={c.customerId}>
              <Link href={customerDetailsHref(c.customerId, { tab: "quotations" })} className="am-focus-ring flex flex-col gap-1.5 px-3.5 py-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? c.nameAr : c.nameEn}</span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                    {usd(c.quotedUsd, locale)}
                  </span>
                </span>
                <span className="relative h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="absolute inset-y-0 start-0 rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_35%,transparent)]" style={{ width: `${(c.quotedUsd / max) * 100}%` }} />
                  <span className="absolute inset-y-0 start-0 rounded-full bg-[var(--am-success-600)]" style={{ width: `${(c.acceptedUsd / max) * 100}%` }} />
                </span>
                <span className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                  {formatCount(c.documents, locale)} · <span dir="ltr">{usd(c.acceptedUsd, locale)}</span> {tqh(locale, "qth.customers.accepted")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function ItemsCard({ hub }: { hub: QuotationsHub }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tqh(locale, "qth.items.title")}
      icon={<Boxes className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topItems.length === 0 ? (
        <EmptyState icon={Boxes} label={tqh(locale, "qth.items.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.topItems.map((it) => (
            <li key={it.itemId}>
              <Link href={itemDetailsHref(it.itemCode)} className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <ItemThumb src={it.imageSrc} code={it.itemCode} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? it.nameAr : it.nameEn}</span>
                  <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {it.itemCode}
                  </span>
                </span>
                <span className="text-end">
                  <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(it.units, locale)}</span>
                  <span className="block text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                    {formatCount(it.quotes, locale)} {tqh(locale, "qth.items.quotes")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

function ItemsSummary({ row }: { row: QuotationRow }) {
  const { locale } = useLocale();
  const first = row.lines[0];
  if (!first) return <>—</>;
  return (
    <span className="block min-w-0">
      <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? first.nameAr : first.nameEn}</span>
      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
        <span dir="ltr">{first.itemCode}</span>
        {row.lines.length > 1 ? ` · ${tqhf(locale, "qth.table.more", { n: formatCount(row.lines.length - 1, locale) })}` : ""}
      </span>
    </span>
  );
}

function ValidityCell({ row }: { row: QuotationRow }) {
  const { locale } = useLocale();
  return (
    <span className="block">
      <span className="block text-[12px] text-[var(--am-text-secondary)]">{formatIsoDate(row.record.validUntil, locale)}</span>
      {row.expiringSoon || row.overdue ? <span className={cn("block text-[10.5px] font-bold", row.daysLeft <= 2 ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]")}>{expiryLabel(row, locale)}</span> : null}
    </span>
  );
}

interface RegisterProps {
  all: readonly QuotationRow[];
  visible: QuotationRow[];
  query: string;
  setQuery: (v: string) => void;
  status: QuotationStatusTab;
  setStatus: (v: QuotationStatusTab) => void;
  currency: "" | "USD" | "EGP";
  setCurrency: (v: "" | "USD" | "EGP") => void;
  onNew: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}

function RegisterCard({ anchorRef, ...p }: RegisterProps) {
  const { locale } = useLocale();
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(p.visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = p.visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const sums = { USD: 0, EGP: 0 };
  for (const r of p.visible) sums[r.currency] += r.total;
  const counts = Object.fromEntries(QUOTATION_STATUSES.map((s) => [s, p.all.filter((r) => r.record.status === s).length])) as Record<(typeof QUOTATION_STATUSES)[number], number>;
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    setPage(1);
    fn(v);
  };

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 scroll-mt-20 flex-col">
      <DashboardCard
        title={tqh(locale, "qth.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <div className="relative min-w-0 basis-full sm:basis-auto">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={p.query}
                onChange={(e) => resetPage(p.setQuery)(e.target.value)}
                placeholder={tqh(locale, "qth.table.search")}
                aria-label={tqh(locale, "qth.table.search")}
                className={cn(SEARCH_CLASS, "sm:w-[16rem]")}
              />
            </div>
            <select
              value={p.currency}
              onChange={(e) => resetPage(p.setCurrency)(e.target.value as "" | "USD" | "EGP")}
              aria-label={tqh(locale, "qth.f.currency")}
              className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[9rem] sm:flex-none")}
            >
              <option value="">{tqh(locale, "qth.table.anyCurrency")}</option>
              <option value="USD">USD</option>
              <option value="EGP">EGP</option>
            </select>
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={p.status}
            onChange={resetPage(p.setStatus)}
            label={tqh(locale, "qth.table.status")}
            options={(["all", ...QUOTATION_STATUSES] as const).map((s) => ({
              id: s,
              label: s === "all" ? tqh(locale, "qth.tab.all") : tqh(locale, `qth.status.${s}`),
              count: s === "all" ? undefined : counts[s],
            }))}
          />
        </div>
        {p.all.length === 0 ? (
          <EmptyState icon={FileText} label={tqh(locale, "qth.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={p.onNew}>
              <Plus className="size-3.5" aria-hidden />
              {tqh(locale, "qth.new")}
            </button>
          </EmptyState>
        ) : p.visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tqh(locale, "qth.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[920px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tqh(locale, "qth.table.number")}</th>
                    <th className={TH}>{tqh(locale, "qth.table.customer")}</th>
                    <th className={TH}>{tqh(locale, "qth.table.items")}</th>
                    <th className={TH}>{tqh(locale, "qth.table.validity")}</th>
                    <th className={cn(TH, "text-end")}>{tqh(locale, "qth.table.total")}</th>
                    <th className={TH}>{tqh(locale, "qth.table.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <RecordTableRow key={r.record.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={quotationDetailsHref(r.record.id)} label={r.record.number}>
                          <span className="flex items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                              <FileText className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                                {r.record.number}
                              </span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]">{formatIsoDate(r.record.quoteDate, locale)}</span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[13rem] px-3 py-2.5">
                        <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? r.customerNameAr : r.customerNameEn}</span>
                        {r.customerCode ? (
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {r.customerCode}
                          </span>
                        ) : null}
                      </td>
                      <td className="max-w-[15rem] px-3 py-2.5">
                        <ItemsSummary row={r} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <ValidityCell row={r} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end" dir="ltr">
                        <span className="block font-bold tabular-nums text-[var(--am-text-primary)]">{formatMoney(r.total, r.currency, locale)}</span>
                        {r.discount > 0 ? <span className="block text-[10.5px] font-semibold text-[var(--am-text-muted)]">−{formatShare(r.discountPct, locale)}</span> : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <QuotationStatusBadge status={r.record.status} />
                          {r.record.convertToInvoiceId ? <span className="rounded-full bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--am-blue-700)]">{tqh(locale, "qth.table.invoiced")}</span> : null}
                        </span>
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                    <td className="px-3 py-2.5">
                      {tqh(locale, "qth.table.sum")} · {formatCount(p.visible.length, locale)}
                    </td>
                    <td colSpan={3} />
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {(["USD", "EGP"] as const)
                        .filter((c) => sums[c] > 0)
                        .map((c) => (
                          <span key={c} className="block">
                            {formatMoney(sums[c], c, locale)}
                          </span>
                        ))}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((r) => (
                <li key={r.record.id}>
                  <RecordCardLink href={quotationDetailsHref(r.record.id)} label={r.record.number} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {r.record.number}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? r.customerNameAr : r.customerNameEn}</p>
                      </div>
                      <QuotationStatusBadge status={r.record.status} />
                    </div>
                    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 text-[11.5px]">
                      <ItemsSummary row={r} />
                      <span className="text-end">
                        <span className="block text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatMoney(r.total, r.currency, locale)}
                        </span>
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">{formatIsoDate(r.record.validUntil, locale)}</span>
                      </span>
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>

            {pages > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px]">
                <span className="font-semibold text-[var(--am-text-secondary)]">{tqhf(locale, "qth.table.page", { page: formatCount(current, locale), pages: formatCount(pages, locale) })}</span>
                <div className="flex gap-1.5">
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                    {tqh(locale, "qth.table.prev")}
                  </button>
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                    {tqh(locale, "qth.table.next")}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Hub ─────────────────────────── */

function QuotationsHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const quotations = useQuotations();
  const customers = useCustomers();
  const items = useItems();
  const invoices = useSalesInvoices();
  const rates = useExchangeRates();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [importOpen, setImportOpen] = useState(false);
  const createParam = searchParams.get("create") === "1" || searchParams.get("new") === "1";
  const customerParam = searchParams.get("customer")?.trim() ?? "";
  const legacyParam = searchParams.get("qt")?.trim() ?? "";
  const [formOpen, setFormOpen] = useState(createParam);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<QuotationStatusTab>("all");
  const [currency, setCurrency] = useState<"" | "USD" | "EGP">("");
  const tableRef = useRef<HTMLDivElement>(null);

  const [seenCreate, setSeenCreate] = useState(`${createParam}|${customerParam}`);
  if (`${createParam}|${customerParam}` !== seenCreate) {
    setSeenCreate(`${createParam}|${customerParam}`);
    if (createParam) setFormOpen(true);
  }

  // Draft / sent quotations past validity become expired (Annex 01 §9.1 validity rule).
  useEffect(() => {
    if (mounted) applyQuotationExpiryRules();
  }, [mounted, quotations.length]);

  // Legacy `?qt=` highlight links → the quotation's record page.
  useEffect(() => {
    if (!mounted || !legacyParam) return;
    const hit = quotations.find((q) => q.id === legacyParam || q.number === legacyParam);
    router.replace(hit ? quotationDetailsHref(hit.id) : "/quotations");
  }, [mounted, legacyParam, quotations, router]);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const hub = useMemo(
    () => buildQuotationsHub(mounted ? quotations : [], { from, to }),
    // Store snapshots: recompute on any linked write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, quotations, from, to, customers, items, invoices, rates],
  );
  const visible = filterQuotationRows(hub.rows, { query, status, currency });

  function closeForm() {
    setFormOpen(false);
    if (createParam || customerParam) router.replace("/quotations", { scroll: false });
  }

  function exportCsv() {
    exportQuotationsCsv(visible, locale, `azzam-marine-quotations-${todayIsoDate()}.csv`);
    toast.push(tqh(locale, "qth.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tqh(locale, "qth.title")}
          subtitle={tqh(locale, "qth.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <FileText className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tqh(locale, "qth.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tqh(locale, "qth.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tqh(locale, "qth.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tqh(locale, "qth.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tqh(locale, "qth.new")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <KpiRow hub={hub} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <FunnelCard
            hub={hub}
            onPick={(s) => {
              setStatus(s);
              tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ExpiringCard hub={hub} />
        </div>
      </div>

      <div className="relative z-[1]">
        <RegisterCard
          all={hub.rows}
          visible={visible}
          query={query}
          setQuery={setQuery}
          status={status}
          setStatus={setStatus}
          currency={currency}
          setCurrency={setCurrency}
          onNew={() => setFormOpen(true)}
          anchorRef={tableRef}
        />
      </div>

      <div className="am-apw-report-grid relative z-[1] [&_>_*]:min-h-[248px]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CustomersCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ItemsCard hub={hub} />
        </div>
      </div>

      <p role="note" className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tqh(locale, "qth.honesty")}
        {hub.totals.noRate > 0 ? ` ${tqhf(locale, "qth.noRate", { n: formatCount(hub.totals.noRate, locale) })}` : ""}
      </p>

      {mounted ? (
        <QuotationFormDialog
          open={formOpen}
          initialCustomerId={customerParam || undefined}
          onClose={closeForm}
          onSaved={(id) => {
            setFormOpen(false);
            router.push(`${quotationDetailsHref(id)}?saved=created`);
          }}
        />
      ) : null}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tqh(locale, "qth.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tqh(locale, "qth.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tqh(locale, "qth.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

/** `/quotations` — dashboard-style hub (Annex 01 §9.1 عروض الأسعار). */
export function QuotationsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <QuotationsHubInner />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
