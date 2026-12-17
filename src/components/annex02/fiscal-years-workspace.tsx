"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CalendarClock,
  CalendarRange,
  Download,
  Layers,
  Plus,
  ShoppingCart,
  TrendingUp,
  Scale,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  CurrencySwitch,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  csvCell,
  downloadCsv,
  formatPair,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import {
  FiscalMonthlyChartCard,
  FiscalStatusBadge,
  fyName,
  fyRange,
} from "@/components/finance/fiscal-years-ui";
import { FiscalYearFormDialog } from "@/components/finance/fiscal-year-form-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tfy } from "@/i18n/fiscal-years-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useFiscalCloses, useFiscalOpenings } from "@/lib/fiscal-close-store";
import {
  buildFiscalYearDocTotals,
  buildFiscalYearMonthly,
  buildFiscalYearSummary,
  fiscalYearTimeline,
  pickCurrentFiscalYear,
  type FiscalYearDocTotals,
} from "@/lib/fiscal-year-hub";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatCount, formatDateTime, formatMoney, formatShare } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { fiscalYearDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { FiscalYearRecord } from "@/types/fiscal-year";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

/* ─────────────────────────── Fiscal calendar ─────────────────────────── */

function FiscalCalendarCard({
  years,
  today,
  openingIds,
}: {
  years: readonly FiscalYearRecord[];
  today: string;
  openingIds: ReadonlySet<string>;
}) {
  const { locale } = useLocale();
  const ordered = [...years].sort((a, b) => b.startDate.localeCompare(a.startDate));
  return (
    <DashboardCard
      title={tfy(locale, "fy.timeline.title")}
      icon={<CalendarRange className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {ordered.length === 0 ? (
        <HubEmpty icon={CalendarRange} message={tfy(locale, "fy.empty")} compact />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {ordered.map((fy) => {
            const tl = fiscalYearTimeline(fy, today);
            const barColor =
              fy.status === "closed"
                ? "var(--am-navy-800)"
                : tl.phase === "current"
                  ? "var(--am-blue-700)"
                  : tl.phase === "past"
                    ? "var(--am-warning-600)"
                    : "var(--am-border-strong)";
            return (
              <li key={fy.id}>
                <RecordCardLink
                  href={fiscalYearDetailsHref(fy.id)}
                  label={`${fy.code} — ${fyName(fy, locale)}`}
                  className="flex flex-col gap-1.5 px-3.5 py-3 hover:bg-[var(--am-surface-page)]"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">
                        <span dir="ltr" className="font-mono">
                          {fy.code}
                        </span>
                        <span className="mx-1.5 text-[var(--am-text-muted)]">·</span>
                        {fyName(fy, locale)}
                      </p>
                      <p className="text-[11.5px] tabular-nums text-[var(--am-text-secondary)]">
                        {fyRange(fy, locale)}
                      </p>
                    </div>
                    <FiscalStatusBadge fy={fy} phase={tl.phase} />
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]"
                      role="progressbar"
                      aria-valuenow={tl.progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={fy.code}
                    >
                      <span className="block h-full rounded-full" style={{ width: `${tl.progressPct}%`, background: barColor }} />
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--am-text-secondary)]">
                      {formatShare(tl.progressPct, locale)}
                    </span>
                  </div>
                  {openingIds.has(fy.id) ? (
                    <p className="text-[11px] font-semibold text-[var(--am-success-600)]">{tfy(locale, "fy.col.opening")} ✓</p>
                  ) : null}
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Table ─────────────────────────── */

interface YearRow {
  fy: FiscalYearRecord;
  docs: FiscalYearDocTotals;
  days: number;
  phase: ReturnType<typeof fiscalYearTimeline>["phase"];
  hasOpening: boolean;
}

function YearsTableCard({ rows, onAdd }: { rows: YearRow[]; onAdd: () => void }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfy(locale, "fy.table.title")}
      icon={<Layers className="size-3.5" aria-hidden />}
      headerTone="plain"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <HubEmpty
          icon={CalendarRange}
          message={tfy(locale, "fy.empty")}
          action={
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {tfy(locale, "fy.emptyCta")}
            </button>
          }
        />
      ) : (
        <>
          <div className="hidden min-w-0 overflow-x-auto md:block">
            <table className="w-full min-w-[860px] text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.code")}</th>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.name")}</th>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.period")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.col.days")}</th>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.status")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.col.sales")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.col.purchases")}</th>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.closedAt")}</th>
                  <th className={HUB_TH}>{tfy(locale, "fy.col.opening")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ fy, docs, days, phase, hasOpening }) => (
                  <RecordTableRow key={fy.id}>
                    <td className={HUB_TD}>
                      <StretchedRecordLink
                        href={fiscalYearDetailsHref(fy.id)}
                        label={`${fy.code} — ${fyName(fy, locale)}`}
                        className="font-mono font-bold text-[var(--am-blue-700)]"
                      >
                        <span dir="ltr">{fy.code}</span>
                      </StretchedRecordLink>
                    </td>
                    <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{fyName(fy, locale)}</td>
                    <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")}>
                      {fyRange(fy, locale)}
                    </td>
                    <td className={HUB_NUM}>{formatCount(days, locale)}</td>
                    <td className={HUB_TD}>
                      <FiscalStatusBadge fy={fy} phase={phase} />
                    </td>
                    <td className={HUB_NUM} dir="ltr">
                      {formatPair(docs.sales, locale)}
                    </td>
                    <td className={HUB_NUM} dir="ltr">
                      {formatPair(docs.purchases, locale)}
                    </td>
                    <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")}>
                      {fy.closedAt ? formatDateTime(fy.closedAt, locale) : "—"}
                    </td>
                    <td className={HUB_TD}>
                      {hasOpening ? (
                        <span className="font-semibold text-[var(--am-success-600)]">{tfy(locale, "fy.opening.linked")}</span>
                      ) : (
                        <span className="text-[var(--am-text-muted)]">{tfy(locale, "fy.opening.none")}</span>
                      )}
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
            {rows.map(({ fy, docs, phase }) => (
              <li key={fy.id}>
                <RecordCardLink
                  href={fiscalYearDetailsHref(fy.id)}
                  label={`${fy.code} — ${fyName(fy, locale)}`}
                  className="flex flex-col gap-1 px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                      {fy.code}
                    </span>
                    <FiscalStatusBadge fy={fy} phase={phase} />
                  </div>
                  <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{fyName(fy, locale)}</p>
                  <p className="text-[11.5px] tabular-nums text-[var(--am-text-secondary)]">
                    {fyRange(fy, locale)}
                  </p>
                  <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                    {tfy(locale, "fy.col.sales")}:{" "}
                    <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatPair(docs.sales, locale)}
                    </span>
                  </p>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Workspace ─────────────────────────── */

function FiscalYearsInner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const fiscalYears = useFiscalYears();
  // Subscriptions so aggregates refresh when documents change.
  useSalesInvoices();
  usePurchaseInvoices();
  useReceiptsPayments();
  useFiscalCloses();
  const openings = useFiscalOpenings();

  const [currencyPref, setCurrencyPref] = useState<Currency | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  // `today` only after mount — keeps SSR and first client render identical.
  const today = mounted ? todayIsoDate() : "";
  const years = useMemo(() => [...fiscalYears].sort((a, b) => b.startDate.localeCompare(a.startDate)), [fiscalYears]);
  const openingIds = useMemo(() => new Set(openings.map((o) => o.fiscalYearId)), [openings]);
  const current = mounted ? pickCurrentFiscalYear(years, today) : undefined;

  const summary = mounted && current ? buildFiscalYearSummary(current, today) : null;
  const autoCurrency: Currency =
    summary && summary.docs.sales.EGP === 0 && summary.docs.purchases.EGP === 0 && (summary.docs.sales.USD || summary.docs.purchases.USD)
      ? "USD"
      : "EGP";
  const currency = currencyPref ?? autoCurrency;
  const monthly = mounted && current ? buildFiscalYearMonthly(current, currency) : [];

  const rows: YearRow[] = mounted
    ? years.map((fy) => {
        const tl = fiscalYearTimeline(fy, today);
        return { fy, docs: buildFiscalYearDocTotals(fy), days: tl.totalDays, phase: tl.phase, hasOpening: openingIds.has(fy.id) };
      })
    : [];

  const openCount = years.filter((y) => y.status === "open").length;
  const closedCount = years.length - openCount;
  const dash = "—";

  const tiles: HubKpi[] = [
    {
      id: "current",
      icon: CalendarCheck2,
      tone: "blue",
      label: tfy(locale, "fy.kpi.current"),
      value: current ? current.code : tfy(locale, "fy.none"),
      footer: current ? (
        <span className="tabular-nums">
          {fyRange(current, locale)}
        </span>
      ) : undefined,
      href: current ? fiscalYearDetailsHref(current.id) : undefined,
      valueTone: "neutral",
    },
    {
      id: "remaining",
      icon: CalendarClock,
      tone: "orange",
      label: tfy(locale, "fy.kpi.remaining"),
      value: summary ? formatCount(summary.timeline.remainingDays, locale) : dash,
      footer: summary ? `${formatShare(summary.timeline.progressPct, locale)} ${tfy(locale, "fy.kpi.elapsed")}` : undefined,
      valueTone: "neutral",
    },
    {
      id: "sales",
      icon: TrendingUp,
      tone: "green",
      label: tfy(locale, "fy.kpi.sales"),
      value: summary ? formatMoney(summary.docs.sales[currency], currency, locale) : dash,
      footer: summary ? `${formatCount(summary.docs.salesCount, locale)} ${tfy(locale, "fy.kpi.invoices")}` : undefined,
      href: "/sales-invoices",
    },
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "purple",
      label: tfy(locale, "fy.kpi.purchases"),
      value: summary ? formatMoney(summary.docs.purchases[currency], currency, locale) : dash,
      footer: summary ? `${formatCount(summary.docs.purchaseCount, locale)} ${tfy(locale, "fy.kpi.invoices")}` : undefined,
      href: "/purchase-invoices",
    },
    {
      id: "gross",
      icon: Scale,
      tone: "blue",
      label: tfy(locale, "fy.kpi.gross"),
      value: summary ? formatMoney(summary.profit.estimatedProfit, "USD", locale) : dash,
      footer:
        summary && summary.profit.grossMarginPct != null
          ? `${tfy(locale, "fy.kpi.margin")} ${formatShare(Math.round(summary.profit.grossMarginPct * 10) / 10, locale)}`
          : undefined,
      href: "/reports/profitability-dashboard",
      valueTone: summary && summary.profit.estimatedProfit < 0 ? "red" : "neutral",
    },
    {
      id: "years",
      icon: Layers,
      tone: "purple",
      label: tfy(locale, "fy.kpi.years"),
      value: formatCount(years.length, locale),
      // Each count next to its own word (EQ-39): was "1 · 0 open · closed".
      footer: `${formatCount(openCount, locale)} ${tfy(locale, "fy.status.open")} · ${formatCount(closedCount, locale)} ${tfy(locale, "fy.status.closed")}`,
      valueTone: "neutral",
    },
  ];

  function exportCsv() {
    const header = ["code", "nameEn", "nameAr", "startDate", "endDate", "days", "status", "salesEGP", "salesUSD", "purchasesEGP", "purchasesUSD", "closedAt", "opening"];
    const lines = rows.map(({ fy, docs, days, hasOpening }) =>
      [
        fy.code,
        fy.nameEn,
        fy.nameAr,
        fy.startDate,
        fy.endDate,
        days,
        fy.status,
        docs.sales.EGP.toFixed(2),
        docs.sales.USD.toFixed(2),
        docs.purchases.EGP.toFixed(2),
        docs.purchases.USD.toFixed(2),
        fy.closedAt ?? "",
        hasOpening ? "yes" : "no",
      ]
        .map(csvCell)
        .join(","),
    );
    downloadCsv([header.map(csvCell).join(","), ...lines].join("\n"), `fiscal-years-${todayIsoDate()}.csv`);
    toast.push(tfy(locale, "fy.exported"), "success");
  }

  return (
    <FinanceHome>
      <FinanceBanner
        icon={CalendarRange}
        title={tfy(locale, "fy.title")}
        subtitle={
          current ? (
            <span>
              {fyName(current, locale)} ·{" "}
              <span className="tabular-nums">
                {fyRange(current, locale)}
              </span>
            </span>
          ) : (
            tfy(locale, "fy.subtitle")
          )
        }
        actions={
          <>
            <CurrencySwitch value={currency} onChange={setCurrencyPref} tone="onNavy" />
            <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={!rows.length} title={(!rows.length) ? nothingToExportTitle(locale) : undefined}>
              <Download className="size-4" aria-hidden />
              {tfy(locale, "fy.export")}
            </button>
            <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
              <Plus className="size-4" aria-hidden />
              {tfy(locale, "fy.add")}
            </button>
          </>
        }
      />
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <div className="am-fh-split-grid grid min-w-0 grid-cols-1 gap-3">
          <FiscalMonthlyChartCard
            points={monthly}
            currency={currency}
            title={current ? `${tfy(locale, "fy.chart.title")} · ${current.code}` : undefined}
            action={
              current ? (
                <Link
                  href={fiscalYearDetailsHref(current.id)}
                  className="am-focus-ring rounded-[6px] text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline"
                >
                  {current.code}
                </Link>
              ) : undefined
            }
          />
          <FiscalCalendarCard years={years} today={today} openingIds={openingIds} />
        </div>
        <YearsTableCard rows={rows} onAdd={() => setFormOpen(true)} />
        <p className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.honesty")}</p>
      </div>
      <FiscalYearFormDialog open={formOpen} onClose={() => setFormOpen(false)} years={years} today={today || todayIsoDate()} />
    </FinanceHome>
  );
}

export function FiscalYearsWorkspace() {
  return (
    <ToastProvider>
      <FiscalYearsInner />
    </ToastProvider>
  );
}
