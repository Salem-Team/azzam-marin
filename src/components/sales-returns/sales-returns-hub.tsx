"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  BadgeDollarSign,
  Boxes,
  ClipboardList,
  Download,
  FileClock,
  GitBranch,
  MessageSquareWarning,
  PackageCheck,
  Percent,
  PieChart,
  Plus,
  ReceiptText,
  Search,
  Table2,
  TrendingUp,
  Undo2,
  Upload,
  Users,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { ReturnFormDialog } from "@/components/sales-returns/return-form-dialog";
import { CONDITION_TONE, ConditionChip, exportReturnsCsv, ReturnStatusBadge } from "@/components/sales-returns/sales-returns-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { bucketLabel, EmptyState, ItemThumb, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD, TOOLTIP_STYLE, warehouseName } from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsr, tsrf } from "@/i18n/sales-returns-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { customerDetailsHref, itemDetailsHref, salesInvoiceDetailsHref, salesReturnDetailsHref } from "@/lib/record-routes";
import {
  buildSalesReturnsHub,
  emptySalesReturnsHub,
  filterReturnRows,
  RETURN_CONDITIONS,
  RETURN_STATUSES,
  type ReturnRow,
  type ReturnStatusTab,
  type SalesReturnsHub,
} from "@/lib/sales-returns-hub";
import { useSalesInvoices, useSalesInvoicesHydrated } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesReturnCondition } from "@/types/sales";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE_SIZE = 12;
const usd = (v: number, locale: Locale) => formatMoney(v, "USD", locale);

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: SalesReturnsHub }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const drafts = t.byStatus.draft;
  const tiles = [
    { id: "docs", icon: Undo2, tone: "blue" as const, label: tsr(locale, "srh.kpi.documents"), value: formatCount(t.documents, locale), footer: tsr(locale, "srh.kpi.documentsFoot") },
    {
      id: "credit",
      icon: BadgeDollarSign,
      tone: "red" as const,
      label: tsr(locale, "srh.kpi.credit"),
      value: usd(t.creditUsd, locale),
      footer: tsr(locale, "srh.kpi.creditFoot"),
    },
    { id: "units", icon: Boxes, tone: "purple" as const, label: tsr(locale, "srh.kpi.units"), value: formatCount(t.postedUnits, locale), footer: tsr(locale, "srh.kpi.unitsFoot") },
    {
      id: "restock",
      icon: PackageCheck,
      tone: "green" as const,
      label: tsr(locale, "srh.kpi.restocked"),
      value: formatCount(t.restockedUnits, locale),
      footer: tsrf(locale, "srh.kpi.restockedFoot", { n: formatCount(t.notRestockedUnits, locale) }),
    },
    {
      id: "drafts",
      icon: FileClock,
      tone: "orange" as const,
      label: tsr(locale, "srh.kpi.drafts"),
      value: formatCount(drafts, locale),
      footer: drafts > 0 ? tsrf(locale, "srh.kpi.draftsFoot", { v: usd(t.pendingCreditUsd, locale) }) : tsr(locale, "srh.kpi.draftsNone"),
    },
    {
      id: "rate",
      icon: Percent,
      tone: "blue" as const,
      label: tsr(locale, "srh.kpi.rate"),
      value: t.returnRatePct == null ? "—" : formatShare(t.returnRatePct, locale),
      footer: t.returnRatePct == null ? tsr(locale, "srh.kpi.rateNone") : tsr(locale, "srh.kpi.rateFoot"),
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

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: SalesReturnsHub }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.documents === 0);
  return (
    <DashboardCard
      title={tsr(locale, "srh.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tsr(locale, "srh.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={20} reversed={locale === "ar"} />
              <YAxis tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }} axisLine={false} tickLine={false} width={48} orientation={locale === "ar" ? "right" : "left"} />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, _name, item) => {
                  const p = item?.payload as { units?: number; documents?: number } | undefined;
                  return [
                    `${usd(Number(value), locale)} · ${formatCount(p?.units ?? 0, locale)} ${tsr(locale, "srh.trend.units")} · ${formatCount(p?.documents ?? 0, locale)} ${tsr(locale, "srh.reasons.docs")}`,
                    tsr(locale, "srh.trend.credit"),
                  ];
                }}
              />
              <Bar dataKey="creditUsd" fill={AM_CHART_PALETTE.negative} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Condition ─────────────────────────── */

function ConditionCard({ hub, onPick }: { hub: SalesReturnsHub; onPick: (c: SalesReturnCondition) => void }) {
  const { locale } = useLocale();
  const total = RETURN_CONDITIONS.reduce((s, c) => s + hub.conditionUnits[c], 0);
  const data = RETURN_CONDITIONS.map((c) => ({ id: c, name: tsr(locale, `srh.condition.${c}`), value: hub.conditionUnits[c], color: CONDITION_TONE[c].color }));
  return (
    <DashboardCard
      title={tsr(locale, "srh.cond.title")}
      icon={<PieChart className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      {total === 0 ? (
        <EmptyState icon={PieChart} label={tsr(locale, "srh.cond.empty")} />
      ) : (
        <>
          <DonutChartPanel
            data={data.filter((d) => d.value > 0)}
            legendItems={data.map((d) => ({
              id: d.id,
              label: d.name,
              color: d.color,
              value: (
                <button type="button" className="am-focus-ring rounded font-bold tabular-nums hover:underline" onClick={() => onPick(d.id)}>
                  {formatCount(d.value, locale)} · {formatShare((d.value / total) * 100, locale)}
                </button>
              ),
            }))}
            centerPrimary={formatCount(total, locale)}
            centerSecondary={tsr(locale, "srh.cond.center")}
            size="sm"
            fillHeight
            className="flex-1"
          />
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)]">
            <PackageCheck className="size-3.5 text-[var(--am-success-600)]" aria-hidden />
            {tsr(locale, "srh.cond.restockNote")}
          </p>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Workflow ─────────────────────────── */

const STATUS_COLOR = {
  draft: "var(--am-warning-600)",
  posted: "var(--am-success-600)",
  rejected: "var(--am-text-muted)",
  cancelled: "var(--am-danger-600)",
} as const;

function WorkflowCard({ hub, onPick }: { hub: SalesReturnsHub; onPick: (s: ReturnStatusTab) => void }) {
  const { locale } = useLocale();
  const total = Math.max(1, hub.totals.documents);
  return (
    <DashboardCard
      title={tsr(locale, "srh.pipe.title")}
      icon={<GitBranch className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
    >
      <ul className="flex flex-1 flex-col justify-center gap-2.5">
        {RETURN_STATUSES.map((s) => {
          const n = hub.totals.byStatus[s];
          return (
            <li key={s}>
              <button type="button" onClick={() => onPick(s)} className="am-focus-ring flex w-full flex-col gap-1.5 rounded-[8px] text-start">
                <span className="flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="flex items-center gap-2 font-bold text-[var(--am-text-primary)]">
                    <span className="size-2 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden />
                    {tsr(locale, `srh.status.${s}`)}
                  </span>
                  <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(n, locale)}</span>
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(n / total) * 100}%`, background: STATUS_COLOR[s] }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-[var(--am-border-default)] pt-2 text-[11px] font-medium text-[var(--am-text-muted)]">{tsr(locale, "srh.pipe.hint")}</p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Insight row ─────────────────────────── */

function ReasonsCard({ hub }: { hub: SalesReturnsHub }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.reasons.map((r) => r.documents));
  return (
    <DashboardCard
      title={tsr(locale, "srh.reasons.title")}
      icon={<MessageSquareWarning className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.reasons.length === 0 ? (
        <EmptyState icon={MessageSquareWarning} label={tsr(locale, "srh.reasons.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.reasons.map((r) => (
            <li key={r.reason || "—"} className="flex flex-col gap-1.5 px-3.5 py-2.5">
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{r.reason || tsr(locale, "srh.reasons.none")}</span>
                <span className="shrink-0 text-[11px] font-semibold text-[var(--am-text-muted)]">
                  {formatCount(r.documents, locale)} {tsr(locale, "srh.reasons.docs")} · {formatCount(r.units, locale)}
                </span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(r.documents / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function ItemsCard({ hub }: { hub: SalesReturnsHub }) {
  const { locale } = useLocale();
  const items = useItems();
  const img = new Map(items.map((i) => [i.id, i.imageSrc] as const));
  return (
    <DashboardCard
      title={tsr(locale, "srh.items.title")}
      icon={<Boxes className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topItems.length === 0 ? (
        <EmptyState icon={Boxes} label={tsr(locale, "srh.items.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.topItems.map((it) => (
            <li key={it.itemId}>
              <Link href={itemDetailsHref(it.itemCode)} className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <ItemThumb src={img.get(it.itemId) ?? null} code={it.itemCode} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? it.nameAr : it.nameEn}</span>
                  <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {it.itemCode}
                  </span>
                </span>
                <span className="text-end">
                  <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(it.units, locale)}</span>
                  <span className="block text-[10.5px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
                    {usd(it.creditUsd, locale)}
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

function ReturnableCard({ hub, onStart }: { hub: SalesReturnsHub; onStart: (invoiceId: string) => void }) {
  const { locale } = useLocale();
  const list = hub.returnable.slice(0, 6);
  return (
    <DashboardCard
      title={tsr(locale, "srh.returnable.title")}
      icon={<ReceiptText className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        hub.returnable.length > 0 ? (
          <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(hub.returnable.length, locale)}</span>
        ) : null
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={ReceiptText} label={tsr(locale, "srh.returnable.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {list.map((r) => (
            <li key={r.invoice.id} className="flex items-center gap-2.5 px-3.5 py-2">
              <Link href={salesInvoiceDetailsHref(r.invoice.id)} className="am-focus-ring min-w-0 flex-1 rounded">
                <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                  {r.invoice.number}
                </span>
                <span className="block truncate text-[11.5px] text-[var(--am-text-secondary)]">
                  {locale === "ar" ? r.customerNameAr : r.customerNameEn} · {formatIsoDate(r.invoice.invoiceDate, locale)}
                </span>
              </Link>
              <span className="hidden shrink-0 text-[11px] font-semibold text-[var(--am-text-muted)] sm:inline">{tsrf(locale, "srh.returnable.units", { n: formatCount(r.eligibleUnits, locale) })}</span>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring shrink-0" onClick={() => onStart(r.invoice.id)}>
                <Undo2 className="size-3.5" aria-hidden />
                {tsr(locale, "srh.returnable.start")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

function ItemsSummary({ row }: { row: ReturnRow }) {
  const { locale } = useLocale();
  const first = row.lines[0];
  if (!first) return <>—</>;
  return (
    <span className="block min-w-0">
      <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? first.nameAr : first.nameEn}</span>
      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
        <span dir="ltr">{first.itemCode}</span>
        {row.lines.length > 1 ? ` · ${tsrf(locale, "srh.table.more", { n: formatCount(row.lines.length - 1, locale) })}` : ""}
      </span>
    </span>
  );
}

function ConditionDots({ row }: { row: ReturnRow }) {
  return (
    <span className="flex flex-wrap gap-1">
      {RETURN_CONDITIONS.filter((c) => row.unitsByCondition[c] > 0).map((c) => (
        <ConditionChip key={c} condition={c} className="px-1.5 text-[10.5px]" />
      ))}
    </span>
  );
}

interface RegisterProps {
  all: readonly ReturnRow[];
  visible: ReturnRow[];
  query: string;
  setQuery: (v: string) => void;
  status: ReturnStatusTab;
  setStatus: (v: ReturnStatusTab) => void;
  condition: "" | SalesReturnCondition;
  setCondition: (v: "" | SalesReturnCondition) => void;
  warehouseFilter: string;
  setWarehouseFilter: (v: string) => void;
  warehouseOptions: { id: string; label: string }[];
  onNew: () => void;
  canCreate: boolean;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}

function RegisterCard({ anchorRef, ...p }: RegisterProps) {
  const { locale } = useLocale();
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(p.visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = p.visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const sumUnits = p.visible.reduce((s, r) => s + r.units, 0);
  const sums = { USD: 0, EGP: 0 };
  for (const r of p.visible) if (r.record.status === "posted" || r.record.status === "draft") sums[r.currency] += r.credit;
  const counts = Object.fromEntries(RETURN_STATUSES.map((s) => [s, p.all.filter((r) => r.record.status === s).length])) as Record<(typeof RETURN_STATUSES)[number], number>;
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    setPage(1);
    fn(v);
  };

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 scroll-mt-20 flex-col">
      <DashboardCard
        title={tsr(locale, "srh.table.title")}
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
                placeholder={tsr(locale, "srh.table.search")}
                aria-label={tsr(locale, "srh.table.search")}
                className={cn(SEARCH_CLASS, "sm:w-[16rem]")}
              />
            </div>
            <select
              value={p.condition}
              onChange={(e) => resetPage(p.setCondition)(e.target.value as "" | SalesReturnCondition)}
              aria-label={tsr(locale, "srh.f.col.condition")}
              className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[9.5rem] sm:flex-none")}
            >
              <option value="">{tsr(locale, "srh.table.anyCondition")}</option>
              {RETURN_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {tsr(locale, `srh.condition.${c}`)}
                </option>
              ))}
            </select>
            <select
              value={p.warehouseFilter}
              onChange={(e) => resetPage(p.setWarehouseFilter)(e.target.value)}
              aria-label={tsr(locale, "srh.table.warehouse")}
              className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[10.5rem] sm:flex-none")}
            >
              <option value="">{tsr(locale, "srh.table.anyWarehouse")}</option>
              {p.warehouseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={p.status}
            onChange={resetPage(p.setStatus)}
            label={tsr(locale, "srh.table.status")}
            options={(["all", ...RETURN_STATUSES] as const).map((s) => ({
              id: s,
              label: s === "all" ? tsr(locale, "srh.tab.all") : tsr(locale, `srh.status.${s}`),
              count: s === "all" ? undefined : counts[s],
            }))}
          />
        </div>
        {p.all.length === 0 ? (
          <EmptyState icon={Undo2} label={tsr(locale, "srh.table.empty")}>
            {p.canCreate ? (
              <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={p.onNew}>
                <Plus className="size-3.5" aria-hidden />
                {tsr(locale, "srh.new")}
              </button>
            ) : null}
          </EmptyState>
        ) : p.visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tsr(locale, "srh.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[980px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tsr(locale, "srh.table.number")}</th>
                    <th className={TH}>{tsr(locale, "srh.table.customer")}</th>
                    <th className={TH}>{tsr(locale, "srh.table.items")}</th>
                    <th className={TH}>{tsr(locale, "srh.f.col.condition")}</th>
                    <th className={cn(TH, "text-end")}>{tsr(locale, "srh.table.units")}</th>
                    <th className={cn(TH, "text-end")}>{tsr(locale, "srh.table.credit")}</th>
                    <th className={TH}>{tsr(locale, "srh.table.status")}</th>
                    <th className={TH}>{tsr(locale, "srh.table.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <RecordTableRow key={r.record.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={salesReturnDetailsHref(r.record.id)} label={r.record.number}>
                          <span className="flex items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]" aria-hidden>
                              <Undo2 className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                                {r.record.number}
                              </span>
                              <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {r.invoice?.number ?? r.record.invoiceId}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[13rem] px-3 py-2.5">
                        <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? r.customerNameAr : r.customerNameEn}</span>
                        <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{r.record.reason || "—"}</span>
                      </td>
                      <td className="max-w-[14rem] px-3 py-2.5">
                        <ItemsSummary row={r} />
                      </td>
                      <td className="px-3 py-2.5">
                        <ConditionDots row={r} />
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(r.units, locale)}</td>
                      <td className={cn("whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums", r.record.status === "posted" ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                        {formatMoney(r.credit, r.currency, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <ReturnStatusBadge status={r.record.status} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{formatIsoDate(r.record.returnDate, locale)}</td>
                    </RecordTableRow>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                    <td className="px-3 py-2.5">
                      {tsr(locale, "srh.table.total")} · {formatCount(p.visible.length, locale)}
                    </td>
                    <td colSpan={3} />
                    <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(sumUnits, locale)}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {(["USD", "EGP"] as const)
                        .filter((c) => sums[c] > 0)
                        .map((c) => (
                          <span key={c} className="block">
                            {formatMoney(sums[c], c, locale)}
                          </span>
                        ))}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((r) => (
                <li key={r.record.id}>
                  <RecordCardLink href={salesReturnDetailsHref(r.record.id)} label={r.record.number} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {r.record.number}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? r.customerNameAr : r.customerNameEn}</p>
                      </div>
                      <ReturnStatusBadge status={r.record.status} />
                    </div>
                    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 text-[11.5px]">
                      <ItemsSummary row={r} />
                      <span className="text-end">
                        <span className="block text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatMoney(r.credit, r.currency, locale)}
                        </span>
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                          {formatCount(r.units, locale)} · {formatIsoDate(r.record.returnDate, locale)}
                        </span>
                      </span>
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>

            {pages > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px]">
                <span className="font-semibold text-[var(--am-text-secondary)]">
                  {tsrf(locale, "srh.table.page", { page: formatCount(current, locale), pages: formatCount(pages, locale) })}
                </span>
                <div className="flex gap-1.5">
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                    {tsr(locale, "srh.table.prev")}
                  </button>
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                    {tsr(locale, "srh.table.next")}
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

/* ─────────────────────────── Customers strip ─────────────────────────── */

function CustomersCard({ hub }: { hub: SalesReturnsHub }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...hub.topCustomers.map((c) => c.creditUsd));
  return (
    <DashboardCard
      title={tsr(locale, "srh.customers.title")}
      icon={<Users className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topCustomers.length === 0 ? (
        <EmptyState icon={Users} label={tsr(locale, "srh.customers.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {hub.topCustomers.map((c) => (
            <li key={c.customerId}>
              <Link href={customerDetailsHref(c.customerId, { tab: "returns" })} className="am-focus-ring flex flex-col gap-1.5 px-3.5 py-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? c.nameAr : c.nameEn}</span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                    {usd(c.creditUsd, locale)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                    <span className="block h-full rounded-full bg-[var(--am-danger-600)]" style={{ width: `${(c.creditUsd / max) * 100}%` }} />
                  </span>
                  <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                    {formatCount(c.documents, locale)} {tsr(locale, "srh.reasons.docs")}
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

/* ─────────────────────────── Hub ─────────────────────────── */

function SalesReturnsHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const invoicesHydrated = useSalesInvoicesHydrated();
  const returns = useSalesReturns();
  const invoices = useSalesInvoices();
  const warehouses = useWarehouses();
  const customers = useCustomers();
  const items = useItems();
  const rates = useExchangeRates();
  const ready = mounted && invoicesHydrated;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [importOpen, setImportOpen] = useState(false);
  const invoiceParam = searchParams.get("invoice")?.trim() ?? "";
  const legacyParam = searchParams.get("sr")?.trim() ?? "";
  const [formOpen, setFormOpen] = useState(() => Boolean(invoiceParam) || searchParams.get("new") === "1");
  const [startInvoice, setStartInvoice] = useState(invoiceParam);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ReturnStatusTab>("all");
  const [condition, setCondition] = useState<"" | SalesReturnCondition>("");
  const [warehouseFilter, setWarehouseFilter] = useState("");
  const tableRef = useRef<HTMLDivElement>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const hub = useMemo(
    () => (ready ? buildSalesReturnsHub({ from, to }) : emptySalesReturnsHub({ from, to })),
    // Store snapshots: recompute on any linked write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from, to, ready, returns, invoices, customers, items, rates],
  );
  const visible = filterReturnRows(hub.rows, { query, status, condition, warehouseId: warehouseFilter });
  const whById = new Map(warehouses.map((w) => [w.id, w] as const));
  const warehouseOptions = warehouses.map((w) => ({ id: w.id, label: `${warehouseName(w, locale)} · ${w.code}` }));
  const canCreate = ready && hub.returnable.length > 0 && warehouses.some((w) => w.status === "active");

  // Same-page navigation to a new `?invoice=` re-opens the popup (state adjusted during render).
  const [seenInvoiceParam, setSeenInvoiceParam] = useState(invoiceParam);
  if (invoiceParam !== seenInvoiceParam) {
    setSeenInvoiceParam(invoiceParam);
    if (invoiceParam) {
      setStartInvoice(invoiceParam);
      setFormOpen(true);
    }
  }

  // Legacy `?sr=` highlight links → the return's record page.
  useEffect(() => {
    if (!ready || !legacyParam) return;
    const hit = returns.find((r) => r.id === legacyParam || r.number === legacyParam);
    router.replace(hit ? salesReturnDetailsHref(hit.id) : "/sales-returns");
  }, [ready, legacyParam, returns, router]);

  function openNew(invoiceId = "") {
    setStartInvoice(invoiceId);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    if (invoiceParam || searchParams.get("new")) router.replace("/sales-returns", { scroll: false });
  }

  function focusTable() {
    tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportCsv() {
    exportReturnsCsv(visible, locale, (id) => whById.get(id)?.code ?? id, `azzam-marine-sales-returns-${todayIsoDate()}.csv`);
    toast.push(tsr(locale, "srh.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsr(locale, "srh.title")}
          subtitle={tsr(locale, "srh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Undo2 className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tsr(locale, "srh.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tsr(locale, "srh.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tsr(locale, "srh.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tsr(locale, "srh.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openNew()} disabled={!canCreate}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tsr(locale, "srh.new")}</span>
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
          <ConditionCard
            hub={hub}
            onPick={(c) => {
              setCondition(c);
              setStatus("posted");
              focusTable();
            }}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <WorkflowCard
            hub={hub}
            onPick={(s) => {
              setStatus(s);
              focusTable();
            }}
          />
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
          condition={condition}
          setCondition={setCondition}
          warehouseFilter={warehouseFilter}
          setWarehouseFilter={setWarehouseFilter}
          warehouseOptions={warehouseOptions}
          onNew={() => openNew()}
          canCreate={canCreate}
          anchorRef={tableRef}
        />
      </div>

      <div className="relative z-[1] grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4 [&_>_*]:min-h-[248px]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ReturnableCard hub={hub} onStart={(id) => openNew(id)} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ReasonsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ItemsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CustomersCard hub={hub} />
        </div>
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tsr(locale, "srh.honesty")}
        {hub.totals.noRate > 0 ? ` ${tsrf(locale, "srh.noRate", { n: formatCount(hub.totals.noRate, locale) })}` : ""}
      </p>

      {ready ? (
        <ReturnFormDialog
          open={formOpen}
          initialInvoiceId={startInvoice || undefined}
          onClose={closeForm}
          onSaved={(id) => {
            setFormOpen(false);
            router.push(`${salesReturnDetailsHref(id)}?saved=created`);
          }}
        />
      ) : null}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tsr(locale, "srh.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tsr(locale, "srh.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tsr(locale, "srh.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

/** `/sales-returns` — dashboard-style hub (Annex 01 §9.3 مرتجعات المبيعات). */
export function SalesReturnsHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <SalesReturnsHubInner />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
