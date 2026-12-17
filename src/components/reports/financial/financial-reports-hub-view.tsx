"use client";

import { DraftVouchersCard } from "@/components/reports/financial/fin-drafts-card";
import { NewOperationMenu } from "@/components/reports/financial/fin-dialogs";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Building2,
  ChevronRight,
  CircleAlert,
  FileChartColumn,
  Hourglass,
  LayoutGrid,
  PieChart as PieIcon,
  Scale,
  Users,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { ModuleBanner } from "@/components/dashboard/module-banner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { CashFlowGranularity } from "@/lib/cash-flow-statement";
import { cn } from "@/lib/cn";
import { formatDateRangeLabel, isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  AGING_BUCKETS,
  buildFinancialHubOverview,
  type FinCurrency,
  type FinancialHubOverview,
  type PartyBalanceRow,
  type TreasuryLedgerRow,
} from "@/lib/financial-reports-hub";
import { formatCount, formatDateTime } from "@/lib/format";
import { receiptsPaymentsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";

import {
  BannerMark,
  CurrencySwitch,
  FIN_REPORTS,
  FinEmpty,
  FinKpiRow,
  FinPageShell,
  FinTable,
  FiscalYearSelect,
  FlowClassBadge,
  Money,
  PeriodLabel,
  Segmented,
  SignedMoney,
  TOOLTIP_STYLE,
  money,
  moneyCompact,
  partyName,
  partyStatementHref,
  useCashVisible,
  useFinanceData,
  type FinKpi,
  type FinReportId,
} from "./fin-shared";

const ACCOUNT_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
] as const;

function MaskedNote() {
  const { locale } = useLocale();
  return <p className="py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">{tfr(locale, "fr.maskedCash")}</p>;
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function hubKpis(o: FinancialHubOverview, locale: "en" | "ar", cashVisible: boolean): FinKpi[] {
  const c = o.currency;
  const m = (v: number) => (cashVisible ? money(v, c, locale) : tfr(locale, "fr.masked"));
  const arOverdue = o.ar.buckets.d90_plus.amount;
  const apOverdue = o.ap.buckets.d90_plus.amount;
  return [
    {
      id: "cash",
      icon: Banknote,
      tone: "blue",
      label: tfr(locale, "fr.kpi.cash"),
      value: m(o.cashBalance),
      footer: `${formatCount(o.cashAccounts, locale)} ${tfr(locale, "fr.accounts")}`,
      href: "/reports/financial/cash-movement",
    },
    {
      id: "bank",
      icon: Building2,
      tone: "purple",
      label: tfr(locale, "fr.kpi.bank"),
      value: m(o.bankBalance),
      footer: `${formatCount(o.bankAccounts, locale)} ${tfr(locale, "fr.accounts")}`,
      href: "/reports/financial/bank-movement",
    },
    {
      id: "net",
      icon: Activity,
      tone: o.cashFlow.net < 0 ? "red" : "green",
      label: tfr(locale, "fr.kpi.net"),
      value: cashVisible ? `${o.cashFlow.net > 0 ? "+" : ""}${money(o.cashFlow.net, c, locale)}` : tfr(locale, "fr.masked"),
      footer: tfr(locale, "fr.kpi.netFoot"),
      href: "/reports/financial/cash-flow",
    },
    {
      id: "ar",
      icon: ArrowDownLeft,
      tone: "green",
      label: tfr(locale, "fr.kpi.ar"),
      value: money(o.ar.total, c, locale),
      footer: `${formatCount(o.ar.invoices.length, locale)} ${tfr(locale, "fr.invoices")}`,
      href: "/reports/financial/ar-aging",
    },
    {
      id: "ap",
      icon: ArrowUpRight,
      tone: "orange",
      label: tfr(locale, "fr.kpi.ap"),
      value: money(o.ap.total, c, locale),
      footer: `${formatCount(o.ap.invoices.length, locale)} ${tfr(locale, "fr.invoices")}`,
      href: "/reports/financial/ap-aging",
    },
    {
      id: "overdue",
      icon: CircleAlert,
      tone: arOverdue > 0 ? "red" : "blue",
      label: tfr(locale, "fr.kpi.overdue"),
      value: money(arOverdue, c, locale),
      footer: `${tfr(locale, "fr.kpi.overdueFoot")}: ${money(apOverdue, c, locale)}`,
      href: "/reports/financial/ar-aging",
    },
  ];
}

/* ─────────────────────────── Cash-flow trend ─────────────────────────── */

export function CashFlowTrendChart({
  periods,
  currency,
}: {
  periods: FinancialHubOverview["cashFlow"]["periods"];
  currency: FinCurrency;
}) {
  const { locale } = useLocale();
  const data = periods.map((p) => ({ key: p.key, inflows: p.inflows, outflows: -p.outflows, net: p.net }));
  return (
    <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} stackOffset="sign">
          <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="key"
            tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={18}
            reversed={locale === "ar"}
          />
          <YAxis
            tickFormatter={(v: number) => moneyCompact(v, currency, locale)}
            tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
            axisLine={false}
            tickLine={false}
            width={locale === "ar" ? 84 : 70}
            orientation={locale === "ar" ? "right" : "left"}
          />
          <ReferenceLine y={0} stroke={AM_CHART_PALETTE.axis} strokeOpacity={0.4} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(value, name) => [
              money(Math.abs(Number(value)), currency, locale),
              tfr(locale, name === "inflows" ? "fr.cf.inflows" : name === "outflows" ? "fr.cf.outflows" : "fr.cf.net"),
            ]}
          />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: 11.5, paddingTop: 4 }}
            formatter={(name: string) =>
              tfr(locale, name === "inflows" ? "fr.cf.inflows" : name === "outflows" ? "fr.cf.outflows" : "fr.cf.net")
            }
          />
          <Bar dataKey="inflows" stackId="flow" fill={AM_CHART_PALETTE.positive} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Bar dataKey="outflows" stackId="flow" fill={AM_CHART_PALETTE.negative} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Line
            type="monotone"
            dataKey="net"
            stroke={AM_CHART_PALETTE.primary}
            strokeWidth={2.25}
            dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function GranularitySwitch({ value, onChange }: { value: CashFlowGranularity; onChange: (g: CashFlowGranularity) => void }) {
  const { locale } = useLocale();
  return (
    <Segmented
      value={value}
      onChange={onChange}
      label={tfr(locale, "fr.cf.byPeriod")}
      className="h-7"
      options={[
        { id: "daily", label: tfr(locale, "fr.g.daily") },
        { id: "monthly", label: tfr(locale, "fr.g.monthly") },
        { id: "annual", label: tfr(locale, "fr.g.annual") },
      ]}
    />
  );
}

function CashFlowCard({
  o,
  granularity,
  onGranularity,
  cashVisible,
}: {
  o: FinancialHubOverview;
  granularity: CashFlowGranularity;
  onGranularity: (g: CashFlowGranularity) => void;
  cashVisible: boolean;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.flow")}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={<GranularitySwitch value={granularity} onChange={onGranularity} />}
    >
      {!cashVisible ? (
        <MaskedNote />
      ) : o.cashFlow.periods.length === 0 ? (
        <FinEmpty icon={BarChart3} message={tfr(locale, "fr.empty")} />
      ) : (
        <CashFlowTrendChart periods={o.cashFlow.periods} currency={o.currency} />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Liquidity ─────────────────────────── */

function LiquidityCard({ o, cashVisible }: { o: FinancialHubOverview; cashVisible: boolean }) {
  const { locale } = useLocale();
  const accounts = o.cashFlow.accounts.filter((a) => a.status === "active" && a.closing > 0);
  const slices = [...accounts]
    .sort((a, b) => b.closing - a.closing)
    .map((a, i) => ({
      id: a.accountId,
      name: partyName(a, locale),
      value: a.closing,
      color: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length]!,
    }));
  const total = slices.reduce((s, x) => s + x.value, 0);
  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.liquidity")}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
      action={<span className="text-[11px] font-bold text-[var(--am-text-secondary)]" dir="ltr">{o.currency}</span>}
    >
      {!cashVisible ? (
        <MaskedNote />
      ) : slices.length === 0 ? (
        <FinEmpty icon={PieIcon} message={tfr(locale, "fr.hub.liquidityEmpty")} />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span dir="ltr">{moneyCompact(s.value, o.currency, locale)}</span>,
          }))}
          centerPrimary={moneyCompact(total, o.currency, locale)}
          centerSecondary={`${formatCount(slices.length, locale)} ${tfr(locale, "fr.hub.liquidityCenter")}`}
          tooltipFormatter={(value) => money(value, o.currency, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Aging comparison ─────────────────────────── */

function AgingCompareCard({ o }: { o: FinancialHubOverview }) {
  const { locale } = useLocale();
  const data = AGING_BUCKETS.map((b) => ({
    bucket: agingBucketLabel(b, locale),
    ar: o.ar.buckets[b].amount,
    ap: o.ap.buckets[b].amount,
  }));
  const empty = o.ar.total === 0 && o.ap.total === 0;
  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.aging")}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {empty ? (
        <FinEmpty icon={Hourglass} message={tfr(locale, "fr.hub.noBalances")} />
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} barGap={3}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="bucket"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => moneyCompact(v, o.currency, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 84 : 70}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                formatter={(value, name) => [
                  money(Number(value), o.currency, locale),
                  tfr(locale, name === "ar" ? "fr.ag.receivables" : "fr.ag.payables"),
                ]}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 11.5, paddingTop: 4 }}
                formatter={(name: string) => tfr(locale, name === "ar" ? "fr.ag.receivables" : "fr.ag.payables")}
              />
              <Bar dataKey="ar" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="ap" fill={AM_CHART_PALETTE.warning} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Report catalog ─────────────────────────── */

function ReportsCatalogCard({ o, cashVisible }: { o: FinancialHubOverview; cashVisible: boolean }) {
  const { locale } = useLocale();
  const c = o.currency;
  const masked = tfr(locale, "fr.masked");
  const stats: Record<FinReportId, { value: string; foot: string; tone?: string }> = {
    "cash-flow": {
      value: cashVisible ? `${o.cashFlow.net > 0 ? "+" : ""}${money(o.cashFlow.net, c, locale)}` : masked,
      foot: tfr(locale, "fr.cf.net"),
      tone: o.cashFlow.net < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
    },
    "cash-movement": {
      value: cashVisible ? money(o.cashBalance, c, locale) : masked,
      foot: `${formatCount(o.cashAccounts, locale)} ${tfr(locale, "fr.accounts")}`,
    },
    "bank-movement": {
      value: cashVisible ? money(o.bankBalance, c, locale) : masked,
      foot: `${formatCount(o.bankAccounts, locale)} ${tfr(locale, "fr.accounts")}`,
    },
    "ar-aging": {
      value: money(o.ar.total, c, locale),
      foot: `${formatCount(o.ar.invoices.length, locale)} ${tfr(locale, "fr.invoices")}`,
    },
    "ap-aging": {
      value: money(o.ap.total, c, locale),
      foot: `${formatCount(o.ap.invoices.length, locale)} ${tfr(locale, "fr.invoices")}`,
    },
    "customer-statements": {
      value: formatCount(o.ar.parties.length, locale),
      foot: tfr(locale, "fr.st.withBalance"),
    },
    "supplier-statements": {
      value: formatCount(o.ap.parties.length, locale),
      foot: tfr(locale, "fr.st.withBalance"),
    },
    "legacy-archive": {
      value: tfr(locale, "fr.r.legacyArchive.foot"),
      foot: "",
    },
  };

  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.reports")}
      icon={<LayoutGrid className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      <ul className="am-fin-catalog grid min-h-0 flex-1 gap-2.5">
        {FIN_REPORTS.map((r, i) => {
          const Icon = r.icon;
          const s = stats[r.id];
          const featured = i === 0;
          // The archive closes the grid on its own full row (no orphaned half-width card).
          const wide = featured || r.id === "legacy-archive";
          return (
            <li key={r.id} className={cn("min-w-0", wide && "am-fin-catalog__featured")}>
              <Link
                href={r.href}
                className={cn(
                  "group flex h-full min-h-[68px] min-w-0 items-center gap-3 rounded-[10px] border px-3 py-2.5 outline-none am-transition-colors",
                  "border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
                  "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
                  "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
                  featured &&
                    "bg-[linear-gradient(90deg,color-mix(in_srgb,var(--am-blue-700)_9%,var(--am-surface-raised)),var(--am-surface-raised))] rtl:bg-[linear-gradient(270deg,color-mix(in_srgb,var(--am-blue-700)_9%,var(--am-surface-raised)),var(--am-surface-raised))]",
                )}
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_13%,var(--am-surface-raised))] text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.05]">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-[12.5px] font-bold leading-snug text-[var(--am-text-primary)]" dir="auto">
                    {tfr(locale, r.label)}
                  </span>
                  <span className="mt-0.5 flex min-w-0 items-baseline gap-1.5">
                    <span className={cn("am-text-financial truncate text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]", s.tone)} dir="ltr">
                      {s.value}
                    </span>
                    <span className="truncate text-[10.5px] font-medium text-[var(--am-text-muted)]">{s.foot}</span>
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-[var(--am-text-muted)] am-transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--am-blue-700)] rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

/* ─────────────────────────── Open balances ─────────────────────────── */

function OpenBalancesCard({ o }: { o: FinancialHubOverview }) {
  const { locale } = useLocale();
  const [side, setSide] = useState<"customer" | "supplier">("customer");
  const rows: PartyBalanceRow[] = side === "customer" ? o.topDebtors : o.topCreditors;
  const max = rows.reduce((m, r) => Math.max(m, r.balance), 0) || 1;
  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.balances")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Segmented
          value={side}
          onChange={setSide}
          label={tfr(locale, "fr.hub.balances")}
          className="h-7"
          options={[
            { id: "customer", label: tfr(locale, "fr.hub.debtors") },
            { id: "supplier", label: tfr(locale, "fr.hub.creditors") },
          ]}
        />
      }
    >
      {rows.length === 0 ? (
        <FinEmpty icon={Users} message={tfr(locale, "fr.hub.noBalances")} />
      ) : (
        <ul className="flex-1 divide-y divide-[var(--am-border-default)]">
          {rows.map((r, i) => {
            const name = partyName(r, locale);
            return (
              <li key={r.partyId}>
                <Link
                  href={partyStatementHref(side, r.partyId)}
                  className="am-record-row flex items-center gap-3 px-3.5 py-2.5 outline-none am-transition-colors hover:bg-[var(--am-surface-page)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]"
                >
                  <span
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white"
                    style={{ background: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length] }}
                    aria-hidden
                  >
                    {name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                      <Money value={r.balance} currency={o.currency} className="shrink-0 text-[12.5px] font-extrabold text-[var(--am-text-primary)]" />
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (r.balance / max) * 100)}%`,
                          background: side === "customer" ? AM_CHART_PALETTE.primary : AM_CHART_PALETTE.warning,
                        }}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="border-t border-[var(--am-border-default)] px-3.5 py-2">
        <Link
          href={side === "customer" ? "/reports/financial/customer-statements" : "/reports/financial/supplier-statements"}
          className="am-focus-ring inline-flex items-center gap-1 rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline"
        >
          {tfr(locale, "fr.viewAll")}
          <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
        </Link>
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Recent movements ─────────────────────────── */

export function movementHref(row: Pick<TreasuryLedgerRow, "referenceType" | "referenceId">): string | null {
  if (row.referenceType === "receipt-payment" && row.referenceId) return receiptsPaymentsHref({ highlight: row.referenceId });
  return null;
}

function RecentMovementsCard({ o, cashVisible }: { o: FinancialHubOverview; cashVisible: boolean }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfr(locale, "fr.hub.recent")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link
          href="/reports/financial/cash-flow"
          className="am-focus-ring inline-flex items-center gap-1 rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline"
        >
          {tfr(locale, "fr.viewReport")}
          <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
        </Link>
      }
    >
      {!cashVisible ? (
        <MaskedNote />
      ) : (
        <FinTable
          rows={o.recent}
          rowKey={(r) => r.id}
          rowHref={movementHref}
          rowLabel={(r) => r.referenceId || r.accountCode}
          pageSize={8}
          minWidth={820}
          empty={<FinEmpty icon={Activity} message={tfr(locale, "fr.empty")} />}
          columns={[
            {
              id: "when",
              header: tfr(locale, "fr.cf.col.when"),
              mobile: "subtitle",
              render: (r) => (
                <span className="whitespace-nowrap text-[var(--am-text-secondary)]" dir="ltr">
                  {formatDateTime(r.at, locale)}
                </span>
              ),
            },
            {
              id: "account",
              header: tfr(locale, "fr.cf.col.account"),
              mobile: "title",
              render: (r) => (
                <span className="flex min-w-0 items-center gap-2">
                  {r.kind === "cash" ? (
                    <Banknote className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
                  ) : (
                    <Building2 className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
                  )}
                  <span className="truncate font-semibold text-[var(--am-text-primary)]">{partyName({ nameEn: r.accountNameEn, nameAr: r.accountNameAr }, locale)}</span>
                </span>
              ),
            },
            { id: "class", header: tfr(locale, "fr.cf.col.class"), render: (r) => <FlowClassBadge flowClass={r.flowClass} /> },
            {
              id: "ref",
              header: tfr(locale, "fr.cf.col.reference"),
              render: (r) => (
                <span className="font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                  {r.referenceId || "—"}
                </span>
              ),
            },
            {
              id: "amount",
              header: tfr(locale, "fr.cf.col.amount"),
              align: "end",
              mobile: "value",
              render: (r) => <SignedMoney value={r.amount} currency={r.currency} />,
            },
            {
              id: "balance",
              header: tfr(locale, "fr.cf.col.balance"),
              align: "end",
              render: (r) => <Money value={r.balanceAfter} currency={r.currency} className="text-[var(--am-text-primary)]" />,
            },
          ]}
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

const EMPTY_PERIODS: never[] = [];

export function FinancialReportsHubView() {
  const { locale, dir } = useLocale();
  const { ready, token } = useFinanceData();
  const cashVisible = useCashVisible();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currency, setCurrency] = useState<FinCurrency>("EGP");
  const [granularity, setGranularity] = useState<CashFlowGranularity>("monthly");
  const asOf = ready ? todayIsoDate() : "1970-01-01";

  const o = useMemo<FinancialHubOverview | null>(
    () => (ready ? buildFinancialHubOverview(period, currency, asOf, granularity) : null),
    // token: recompute on any store write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, period, currency, asOf, granularity, token],
  );

  const overview: FinancialHubOverview =
    o ??
    ({
      currency,
      cashBalance: 0,
      cashAccounts: 0,
      bankBalance: 0,
      bankAccounts: 0,
      cashFlow: {
        currency,
        opening: 0,
        inflows: 0,
        outflows: 0,
        net: 0,
        transferIn: 0,
        transferOut: 0,
        closing: 0,
        formulaOk: true,
        inflowByClass: [],
        outflowByClass: [],
        accounts: [],
        periods: EMPTY_PERIODS,
        lines: [],
      },
      ar: emptyAging("ar", currency),
      ap: emptyAging("ap", currency),
      topDebtors: [],
      topCreditors: [],
      recent: [],
    } satisfies FinancialHubOverview);

  function getExportModel(): DocumentExportModel | null {
    if (!o) return null;
    const c = o.currency;
    const rows: { metric: FinancialReportsKey; value: string }[] = [
      ...(cashVisible
        ? ([
            { metric: "fr.kpi.cash", value: money(o.cashBalance, c, locale) },
            { metric: "fr.kpi.bank", value: money(o.bankBalance, c, locale) },
            { metric: "fr.cf.opening", value: money(o.cashFlow.opening, c, locale) },
            { metric: "fr.cf.inflows", value: money(o.cashFlow.inflows, c, locale) },
            { metric: "fr.cf.outflows", value: money(o.cashFlow.outflows, c, locale) },
            { metric: "fr.cf.closing", value: money(o.cashFlow.closing, c, locale) },
          ] as const)
        : []),
      { metric: "fr.kpi.ar", value: money(o.ar.total, c, locale) },
      { metric: "fr.kpi.ap", value: money(o.ap.total, c, locale) },
      { metric: "fr.kpi.overdue", value: money(o.ar.buckets.d90_plus.amount, c, locale) },
    ];
    const to = isoDateString(period.end);
    return {
      documentId: `FIN-${c}-${to}`,
      title: tfr(locale, "fr.title"),
      subtitle: formatDateRangeLabel(period, locale),
      kindLabel: tfr(locale, "fr.title"),
      locale,
      meta: [{ label: tfr(locale, "fr.currency"), value: c }],
      columns: [
        { key: "metric", label: tfr(locale, "fr.st.col.document") },
        { key: "value", label: tfr(locale, "fr.cf.col.amount"), align: "end" },
      ],
      rows: rows.map((r) => ({ cells: { metric: tfr(locale, r.metric), value: r.value } })),
      notes: tfr(locale, "fr.cf.notProfit"),
      fileStem: `financial-reports-${c}-${to}`,
    };
  }

  return (
    <FinPageShell>
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tfr(locale, "fr.title")}
          subtitle={<PeriodLabel period={period} />}
          leading={<BannerMark icon={FileChartColumn} />}
          actions={
            <>
              <CurrencySwitch value={currency} onChange={setCurrency} />
              <FiscalYearSelect period={period} onPeriod={setPeriod} />
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <NewOperationMenu />
              <DocumentExportMenu getModel={getExportModel} disabled={!o} compact align="end" />
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <FinKpiRow tiles={hubKpis(overview, locale, cashVisible)} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CashFlowCard o={overview} granularity={granularity} onGranularity={setGranularity} cashVisible={cashVisible} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <LiquidityCard o={overview} cashVisible={cashVisible} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <AgingCompareCard o={overview} />
        </div>
      </div>

      <div className="am-fin-split-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <ReportsCatalogCard o={overview} cashVisible={cashVisible} />
        </div>
        <div className="min-h-0 min-w-0">
          <OpenBalancesCard o={overview} />
        </div>
      </div>

      <div className="relative z-[1] min-w-0">
        <DraftVouchersCard filter={{ currency }} className="relative z-[1]" />
        <RecentMovementsCard o={overview} cashVisible={cashVisible} />
      </div>
    </FinPageShell>
  );
}

function emptyAging(kind: "ar" | "ap", currency: FinCurrency): FinancialHubOverview["ar"] {
  const b = () => ({ amount: 0, count: 0 });
  return {
    kind,
    asOf: "",
    currency,
    total: 0,
    buckets: { not_due: b(), d1_30: b(), d31_60: b(), d61_90: b(), d90_plus: b() },
    invoices: [],
    parties: [],
  };
}

