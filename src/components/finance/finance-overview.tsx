"use client";

import Link from "next/link";
import { useMemo, useState, type ComponentType } from "react";
import {
  ArrowLeftRight,
  Banknote,
  ChartNoAxesCombined,
  Handshake,
  Landmark,
  Receipt,
  UserRoundCheck,
  Wallet,
  Zap,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import {
  FinanceEmptyState,
  FinanceKpiCard,
  financeTableClass,
  financeTdClass,
  financeThClass,
  financeTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame } from "@/components/layout/page-frame";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tif } from "@/i18n/import-finance";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { useCustomers } from "@/lib/customers-store";
import {
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import {
  buildFinanceIndicators,
  buildFinancePeriodTotals,
  buildTreasuryDistribution,
  listFinanceAccountSummaries,
  listFinanceTrendMonths,
  listRecentFinanceActivity,
} from "@/lib/finance-dashboard";
import { formatDateTime, formatMoney, formatPercent } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { cn } from "@/lib/cn";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

function formatAxis(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

const DIST_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
];

const SHORTCUT_TONE = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[var(--am-blue-700)] group-hover:bg-[var(--am-blue-700)] group-hover:text-white",
  navy: "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-page))] text-[var(--am-blue-700)] group-hover:bg-[var(--am-navy-900)] group-hover:text-white",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-page))] text-[var(--am-success-600)] group-hover:bg-[var(--am-success-600)] group-hover:text-white",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-page))] text-[var(--am-warning-600)] group-hover:bg-[var(--am-warning-600)] group-hover:text-white",
} as const;

function Inner() {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  const activity = useClientActivity();
  useCustomers();
  useSuppliers();
  useSalesReturns();

  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );

  void cashboxes;
  void banks;
  void vouchers;
  void salesInvoices;
  void purchaseInvoices;
  void activity;

  // Gate store-backed projections until after mount so SSR HTML matches the
  // first client paint (localStorage QA/session data ≠ seed defaults).
  const kpi = mounted
    ? buildFinanceOverviewKpis()
    : {
        cashUsd: 0,
        cashEgp: 0,
        bankUsd: 0,
        bankEgp: 0,
        accountsReceivableUsd: 0,
        accountsReceivableEgp: 0,
        accountsPayableUsd: 0,
        accountsPayableEgp: 0,
      };
  const periodTotals = mounted
    ? buildFinancePeriodTotals(period)
    : {
        salesUsd: 0,
        salesEgp: 0,
        purchasesUsd: 0,
        purchasesEgp: 0,
        spreadUsd: 0,
        spreadEgp: 0,
        salesEgpProjected: null,
        purchasesEgpProjected: null,
        spreadEgpProjected: null,
      };
  const treasury = mounted
    ? buildTreasuryDistribution()
    : { slices: [], totalEgp: null, missingFx: false };
  const recent = mounted ? listRecentFinanceActivity(8) : [];
  const accounts = mounted ? listFinanceAccountSummaries() : [];
  const indicators = mounted
    ? buildFinanceIndicators()
    : {
        overdueArUsd: 0,
        overdueArEgp: 0,
        overdueApUsd: 0,
        overdueApEgp: 0,
        arTotalUsd: 0,
        arTotalEgp: 0,
        apTotalUsd: 0,
        apTotalEgp: 0,
        overdueArRatioUsd: null,
        overdueApRatioUsd: null,
        arAgingCount: 0,
        apAgingCount: 0,
      };

  const chartRows = useMemo(() => {
    void salesInvoices;
    void purchaseInvoices;
    const trend = mounted ? listFinanceTrendMonths() : [];
    return trend.map((row) => ({
      month: locale === "ar" ? row.labelAr : row.labelEn,
      sales: row.sales,
      purchases: row.purchases,
      spread: row.profit,
    }));
  }, [mounted, locale, salesInvoices, purchaseInvoices]);

  const chartHasSignal = chartRows.some(
    (r) => r.sales > 0 || r.purchases > 0 || r.spread !== 0,
  );

  const donutSlices = treasury.slices
    .filter((s) => (s.egpValue ?? 0) > 0 || (!treasury.missingFx && s.amount > 0))
    .map((s, i) => ({
      id: s.id,
      name: locale === "ar" ? s.nameAr : s.nameEn,
      value: s.egpValue ?? Math.abs(s.amount),
      color: DIST_COLORS[i % DIST_COLORS.length]!,
    }));

  const legendItems = donutSlices.map((s) => ({
    id: s.id,
    label: s.name,
    color: s.color,
    value: s.value,
  }));

  const iconSm = "size-3.5";
  const iconKpi = "size-[18px] stroke-[1.75]";
  const toneBlue =
    "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]";
  const toneGreen =
    "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]";
  const toneNavy =
    "bg-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-surface-raised))] text-[var(--am-blue-700)]";
  const toneWarn =
    "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]";

  const treasuryLabel =
    kpi.cashUsd + kpi.bankUsd > 0 || kpi.cashEgp + kpi.bankEgp > 0
      ? [
          kpi.cashUsd + kpi.bankUsd > 0
            ? formatMoney(kpi.cashUsd + kpi.bankUsd, "USD", locale)
            : null,
          kpi.cashEgp + kpi.bankEgp > 0
            ? formatMoney(kpi.cashEgp + kpi.bankEgp, "EGP", locale)
            : null,
        ]
          .filter(Boolean)
          .join(" · ") || formatMoney(0, "USD", locale)
      : formatMoney(0, "USD", locale);

  const salesLabel =
    periodTotals.salesUsd > 0 || periodTotals.salesEgp > 0
      ? [
          periodTotals.salesUsd > 0
            ? formatMoney(periodTotals.salesUsd, "USD", locale)
            : null,
          periodTotals.salesEgp > 0
            ? formatMoney(periodTotals.salesEgp, "EGP", locale)
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : formatMoney(0, "USD", locale);

  const purchasesLabel =
    periodTotals.purchasesUsd > 0 || periodTotals.purchasesEgp > 0
      ? [
          periodTotals.purchasesUsd > 0
            ? formatMoney(periodTotals.purchasesUsd, "USD", locale)
            : null,
          periodTotals.purchasesEgp > 0
            ? formatMoney(periodTotals.purchasesEgp, "EGP", locale)
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : formatMoney(0, "USD", locale);

  const spreadLabel =
    periodTotals.spreadEgpProjected != null
      ? formatMoney(periodTotals.spreadEgpProjected, "EGP", locale)
      : periodTotals.spreadUsd !== 0 || periodTotals.spreadEgp !== 0
        ? [
            periodTotals.spreadUsd !== 0
              ? formatMoney(periodTotals.spreadUsd, "USD", locale)
              : null,
            periodTotals.spreadEgp !== 0
              ? formatMoney(periodTotals.spreadEgp, "EGP", locale)
              : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : formatMoney(0, "USD", locale);

  const shortcuts: Array<{
    href: string;
    key:
      | "fin.action.receipt"
      | "fin.action.payment"
      | "fin.action.transfer"
      | "fin.action.cashboxes"
      | "fin.action.ar"
      | "fin.action.ap";
    Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
    tone: keyof typeof SHORTCUT_TONE;
  }> = [
    {
      href: "/receipts-payments?create=receipt",
      key: "fin.action.receipt",
      Icon: Receipt,
      tone: "blue",
    },
    {
      href: "/receipts-payments?create=payment",
      key: "fin.action.payment",
      Icon: Banknote,
      tone: "orange",
    },
    {
      href: "/bank-accounts?transfer=1",
      key: "fin.action.transfer",
      Icon: ArrowLeftRight,
      tone: "navy",
    },
    {
      href: "/cashboxes",
      key: "fin.action.cashboxes",
      Icon: Wallet,
      tone: "blue",
    },
    {
      href: "/customer-balances",
      key: "fin.action.ar",
      Icon: UserRoundCheck,
      tone: "green",
    },
    {
      href: "/supplier-balances",
      key: "fin.action.ap",
      Icon: Handshake,
      tone: "orange",
    },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tif(locale, "fin.title")}</h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "fin.period.hint")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <Link href="/reports/financial" className="am-btn am-btn--secondary">
            {tif(locale, "fin.action.reports")}
          </Link>
          <Link
            href="/receipts-payments?create=receipt"
            className="am-btn am-btn--primary"
          >
            {tif(locale, "fin.action.receipt")}
          </Link>
        </div>
      </div>

      <div className="am-kpi-grid" data-count="6" role="list" aria-label="KPIs">
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/cashboxes"
            label={tif(locale, "fin.kpi.treasury")}
            value={treasuryLabel}
            basis={tif(locale, "fin.kpi.basis.treasury")}
            icon={<Wallet className={iconKpi} aria-hidden />}
            toneClass={toneBlue}
          />
        </div>
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/customer-balances"
            label={tif(locale, "fin.ar")}
            value={[
              formatMoney(kpi.accountsReceivableUsd, "USD", locale),
              kpi.accountsReceivableEgp > 0
                ? formatMoney(kpi.accountsReceivableEgp, "EGP", locale)
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            basis={tif(locale, "fin.kpi.basis.ar")}
            icon={<UserRoundCheck className={iconKpi} aria-hidden />}
            toneClass={toneGreen}
          />
        </div>
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/supplier-balances"
            label={tif(locale, "fin.ap")}
            value={[
              formatMoney(kpi.accountsPayableUsd, "USD", locale),
              kpi.accountsPayableEgp > 0
                ? formatMoney(kpi.accountsPayableEgp, "EGP", locale)
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            basis={tif(locale, "fin.kpi.basis.ap")}
            icon={<Handshake className={iconKpi} aria-hidden />}
            toneClass={toneWarn}
          />
        </div>
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/sales-invoices"
            label={tif(locale, "fin.kpi.sales")}
            value={salesLabel}
            basis={tif(locale, "fin.kpi.basis.sales")}
            icon={<ChartNoAxesCombined className={iconKpi} aria-hidden />}
            toneClass={toneNavy}
          />
        </div>
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/purchase-invoices"
            label={tif(locale, "fin.kpi.purchases")}
            value={purchasesLabel}
            basis={tif(locale, "fin.kpi.basis.purchases")}
            icon={<Banknote className={iconKpi} aria-hidden />}
            toneClass={toneBlue}
          />
        </div>
        <div role="listitem" className="min-w-0">
          <FinanceKpiCard
            href="/reports/profit"
            label={tif(locale, "fin.kpi.spread")}
            value={spreadLabel}
            basis={tif(locale, "fin.kpi.basis.spread")}
            icon={<Landmark className={iconKpi} aria-hidden />}
            toneClass={toneGreen}
          />
        </div>
      </div>

      <div className="am-ops-grid">
        <DashboardCard
          title={tif(locale, "fin.chart.salesPurchases")}
          icon={<ChartNoAxesCombined className={iconSm} aria-hidden />}
          className="min-h-[280px]"
        >
          {!chartHasSignal ? (
            <FinanceEmptyState
              message={tif(locale, "fin.chart.empty")}
              actionHref="/sales-invoices"
              actionLabel={tif(locale, "fin.kpi.sales")}
            />
          ) : (
            <ChartFrame useTokenHeight={false} height={220}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartRows}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke={AM_CHART_PALETTE.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "var(--am-text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatAxis}
                    tick={{ fontSize: 11, fill: "var(--am-text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatMoney(Number(value) || 0, "EGP", locale),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: 8,
                      border: "1px solid var(--am-border-default)",
                      background: "var(--am-surface-raised)",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="sales"
                    name={tif(locale, "fin.chart.sales")}
                    fill={AM_CHART_PALETTE.primary}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="purchases"
                    name={tif(locale, "fin.chart.purchases")}
                    fill={AM_CHART_PALETTE.secondary}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="spread"
                    name={tif(locale, "fin.chart.spread")}
                    stroke={AM_CHART_PALETTE.positive}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartFrame>
          )}
        </DashboardCard>

        <DashboardCard
          title={tif(locale, "fin.dist.title")}
          icon={<Wallet className={iconSm} aria-hidden />}
          className="min-h-[280px]"
        >
          {donutSlices.length === 0 ? (
            <FinanceEmptyState
              message={tif(locale, "fin.dist.empty")}
              actionHref="/cashboxes"
              actionLabel={tif(locale, "fin.action.cashboxes")}
            />
          ) : (
            <>
              {treasury.missingFx ? (
                <p className="mb-2 text-[11px] text-[var(--am-text-muted)]">
                  {tif(locale, "fin.dist.missingFx")}
                </p>
              ) : null}
              <DonutChartPanel
                data={donutSlices}
                legendItems={legendItems}
                centerPrimary={
                  treasury.totalEgp != null && !treasury.missingFx
                    ? formatMoney(treasury.totalEgp, "EGP", locale)
                    : tif(locale, "fin.kpi.treasury")
                }
                centerSecondary={
                  locale === "ar" ? "خزينة" : "Treasury"
                }
                size="sm"
              />
            </>
          )}
        </DashboardCard>

        <DashboardCard
          title={tif(locale, "fin.actions.title")}
          icon={<Zap className={iconSm} aria-hidden />}
          className="min-h-[280px]"
          bodyClassName="flex min-h-0 flex-1 flex-col justify-center"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {shortcuts.map((item) => {
              const Icon = item.Icon;
              return (
                <Link
                  key={item.key + item.href}
                  href={item.href}
                  className={cn(
                    "group flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 py-3 text-center outline-none am-transition-colors",
                    "hover:border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] hover:shadow-[var(--am-shadow-sm)]",
                    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-10 items-center justify-center rounded-[12px] am-transition-colors",
                      SHORTCUT_TONE[item.tone],
                    )}
                  >
                    <Icon className={iconKpi} aria-hidden />
                  </span>
                  <span className="text-[11.5px] font-semibold leading-snug text-[var(--am-text-primary)]">
                    {tif(locale, item.key)}
                  </span>
                </Link>
              );
            })}
          </div>
        </DashboardCard>
      </div>

      <div className="am-ops-grid">
        <DashboardCard
          title={tif(locale, "fin.recent.title")}
          href="/receipts-payments"
          action={
            <ViewAllLink
              href="/receipts-payments"
              label={locale === "ar" ? "عرض الكل" : "View all"}
            />
          }
          className="min-h-[240px]"
          bodyClassName="p-0"
        >
          {recent.length === 0 ? (
            <FinanceEmptyState
              message={tif(locale, "fin.recent.empty")}
              actionHref="/receipts-payments?create=receipt"
              actionLabel={tif(locale, "fin.action.receipt")}
            />
          ) : (
            <ul className="divide-y divide-[var(--am-border-default)]">
              {recent.map((row) => (
                <li key={row.id}>
                  <Link
                    href={row.href}
                    className="am-focus-ring flex items-center gap-2 px-3.5 py-2.5 text-[12.5px] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--am-text-primary)]">
                        {locale === "ar" ? row.labelAr : row.labelEn}
                      </p>
                      <p
                        className="text-[11px] text-[var(--am-text-muted)]"
                        dir="ltr"
                      >
                        {formatDateTime(row.at, locale)}
                      </p>
                    </div>
                    {row.amount != null && row.currency ? (
                      <span
                        className={cn(
                          "am-text-financial shrink-0 font-semibold",
                          row.amount < 0
                            ? "text-[var(--am-danger-600)]"
                            : "text-[var(--am-success-600)]",
                        )}
                        dir="ltr"
                      >
                        {formatMoney(row.amount, row.currency, locale)}
                      </span>
                    ) : null}
                    <StatusBadge
                      tone={
                        row.status === "posted"
                          ? "approved"
                          : row.status === "void"
                            ? "out"
                            : "pending"
                      }
                      label={
                        row.status === "posted"
                          ? tif(locale, "rp.status.posted")
                          : row.status === "void"
                            ? tif(locale, "rp.status.void")
                            : tif(locale, "rp.status.draft")
                      }
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DashboardCard>

        <DashboardCard
          title={tif(locale, "fin.accounts.title")}
          href="/bank-accounts"
          action={
            <ViewAllLink
              href="/bank-accounts"
              label={locale === "ar" ? "عرض الكل" : "View all"}
            />
          }
          className="min-h-[240px]"
          bodyClassName="p-0"
        >
          {accounts.length === 0 ? (
            <FinanceEmptyState
              message={tif(locale, "fin.accounts.empty")}
              actionHref="/cashboxes"
              actionLabel={tif(locale, "fin.action.cashboxes")}
            />
          ) : (
            <div className="am-table-scroll">
              <table className={financeTableClass}>
                <thead className={financeTheadClass}>
                  <tr>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "bal.code")}
                    </th>
                    <th className={`${financeThClass} text-start`}>
                      {tif(locale, "bal.name")}
                    </th>
                    <th className={`${financeThClass} text-end`}>
                      {tif(locale, "cb.balance")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.slice(0, 8).map((a) => (
                    <tr
                      key={a.id}
                      className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                    >
                      <td
                        className={`${financeTdClass} font-mono`}
                        dir="ltr"
                      >
                        <Link
                          href={a.href}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {a.code}
                        </Link>
                      </td>
                      <td className={financeTdClass}>
                        <span className="text-[11px] text-[var(--am-text-muted)]">
                          {tif(
                            locale,
                            a.kind === "cashbox"
                              ? "fin.accounts.kind.cashbox"
                              : "fin.accounts.kind.bank",
                          )}
                        </span>{" "}
                        {locale === "ar" ? a.nameAr : a.nameEn}
                      </td>
                      <td
                        className={`${financeTdClass} am-text-financial text-end font-semibold`}
                        dir="ltr"
                      >
                        {formatMoney(a.balance, a.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>

        <DashboardCard
          title={tif(locale, "fin.ind.title")}
          href="/reports/financial"
          className="min-h-[240px]"
        >
          <dl className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] pb-2">
              <dt className="text-[12px] text-[var(--am-text-secondary)]">
                {tif(locale, "fin.ind.overdueArRatio")}
              </dt>
              <dd className="font-semibold tabular-nums" dir="ltr">
                {indicators.overdueArRatioUsd == null
                  ? tif(locale, "fin.unavailable")
                  : formatPercent(indicators.overdueArRatioUsd * 100, locale)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] pb-2">
              <dt className="text-[12px] text-[var(--am-text-secondary)]">
                {tif(locale, "fin.ind.overdueApRatio")}
              </dt>
              <dd className="font-semibold tabular-nums" dir="ltr">
                {indicators.overdueApRatioUsd == null
                  ? tif(locale, "fin.unavailable")
                  : formatPercent(indicators.overdueApRatioUsd * 100, locale)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] pb-2">
              <dt className="text-[12px] text-[var(--am-text-secondary)]">
                {tif(locale, "fin.ind.arAgingCount")}
              </dt>
              <dd className="font-semibold tabular-nums" dir="ltr">
                {indicators.arAgingCount}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[12px] text-[var(--am-text-secondary)]">
                {tif(locale, "fin.ind.apAgingCount")}
              </dt>
              <dd className="font-semibold tabular-nums" dir="ltr">
                {indicators.apAgingCount}
              </dd>
            </div>
            <p className="text-[11px] text-[var(--am-text-muted)]">
              {tif(locale, "fin.demoNote")}
            </p>
          </dl>
        </DashboardCard>
      </div>
    </PageFrame>
  );
}

export function FinanceOverview() {
  return <Inner />;
}
