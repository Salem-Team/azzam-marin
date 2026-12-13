"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  FileSpreadsheet,
  Flag,
  Info,
  Landmark,
  LineChart as LineChartIcon,
  ListOrdered,
  PieChart as PieIcon,
  Scale,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { compactMoney } from "@/components/finance/finance-charts";
import {
  accountName,
  BannerBackLink,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_NUM,
  HUB_TD,
  HUB_TFOOT_ROW,
  HUB_TH,
  HUB_THEAD,
  HUB_TOOLTIP_STYLE,
  HubEmpty,
  HubNotice,
  Segmented,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { BankTransferDialog } from "@/components/finance/treasury-accounts-workspace";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfh, type FinanceHubKey } from "@/i18n/finance-hub";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  buildAccountStatement,
  getTreasuryAccount,
  type CashFlowCategory,
  type StatementLine,
  type TreasuryKind,
} from "@/lib/finance-hub";
import { formatCount, formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

type StatementPreset = "thisMonth" | "last30" | "thisYear" | "all";

const CATEGORY_KEY: Record<CashFlowCategory, FinanceHubKey> = {
  collection: "fh.cat.collection",
  payment: "fh.cat.payment",
  expense: "fh.cat.expense",
  financing: "fh.cat.financing",
  adjustment: "fh.cat.adjustment",
  general: "fh.cat.general",
  transfer: "fh.cat.transfer",
};

const CATEGORY_TONE: Record<CashFlowCategory, "approved" | "purchase" | "pending" | "inTransit" | "inventory" | "finance"> = {
  collection: "approved",
  payment: "purchase",
  expense: "pending",
  financing: "inTransit",
  adjustment: "inventory",
  general: "inventory",
  transfer: "finance",
};

const CATEGORY_COLOR: Record<CashFlowCategory, string> = {
  collection: AM_CHART_PALETTE.positive,
  payment: AM_CHART_PALETTE.negative,
  expense: AM_CHART_PALETTE.warning,
  financing: AM_CHART_PALETTE.primary,
  adjustment: AM_CHART_PALETTE.muted,
  general: AM_CHART_PALETTE.warning,
  transfer: AM_CHART_PALETTE.secondary,
};

function periodFor(preset: StatementPreset): DateRangeValue | undefined {
  return preset === "all" ? undefined : resolveDatePreset(preset);
}

/* ─────────────────────────── Cards ─────────────────────────── */

function BalanceTrendCard({
  opening,
  lines,
  currency,
}: {
  opening: number;
  lines: StatementLine[];
  currency: "USD" | "EGP";
}) {
  const { locale } = useLocale();
  const data = useMemo(() => {
    const points = [{ label: tfh(locale, "fh.ad.openingRow"), balance: opening }];
    for (const l of lines) points.push({ label: formatIsoDate(l.date, locale), balance: l.balance });
    // Carry the closing level forward so the last step stays visible.
    if (lines.length > 0) points.push({ label: tfh(locale, "fh.ad.closingRow"), balance: lines[lines.length - 1]!.balance });
    return points;
  }, [opening, lines, locale]);
  return (
    <DashboardCard
      title={tfh(locale, "fh.ad.trend")}
      icon={<LineChartIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {lines.length === 0 ? (
        <HubEmpty icon={LineChartIcon} message={tfh(locale, "fh.ad.statementEmpty")} compact />
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="am-fh-balance" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.3 }} />
                  <stop offset="100%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.02 }} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={24}
                reversed={locale === "ar"}
              />
              <YAxis
                tickFormatter={(v: number) => compactMoney(v, currency, locale)}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={locale === "ar" ? 78 : 62}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                formatter={(value) => [formatMoney(Number(value), currency, locale), tfh(locale, "fh.ad.col.balance")]}
                contentStyle={HUB_TOOLTIP_STYLE}
              />
              <Area
                type="stepAfter"
                dataKey="balance"
                stroke={AM_CHART_PALETTE.primary}
                strokeWidth={2.25}
                fill="url(#am-fh-balance)"
                dot={lines.length <= 40 ? { r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary } : false}
                activeDot={{ r: 4.5 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function BreakdownCard({
  lines,
  currency,
  details,
}: {
  lines: StatementLine[];
  currency: "USD" | "EGP";
  details: { label: string; value: string }[];
}) {
  const { locale } = useLocale();
  const totals = new Map<CashFlowCategory, number>();
  for (const l of lines) totals.set(l.category, (totals.get(l.category) ?? 0) + l.amount);
  const entries = [...totals.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const max = Math.max(...entries.map(([, v]) => Math.abs(v)), 0);
  return (
    <DashboardCard
      title={tfh(locale, "fh.ad.breakdown")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      {entries.length === 0 ? (
        <p className="py-3 text-center text-[12px] text-[var(--am-text-muted)]">{tfh(locale, "fh.ad.statementEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map(([cat, value]) => (
            <li key={cat} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-[var(--am-text-secondary)]">{tfh(locale, CATEGORY_KEY[cat])}</span>
                <span
                  className={cn(
                    "font-bold tabular-nums",
                    value < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
                  )}
                  dir="ltr"
                >
                  {value > 0 ? "+" : ""}
                  {formatMoney(value, currency, locale)}
                </span>
              </div>
              <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${max > 0 ? (Math.abs(value) / max) * 100 : 0}%`, background: CATEGORY_COLOR[cat] }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--am-border-default)] pt-3 text-[11.5px]">
        {details.map((d) => (
          <div key={d.label} className="min-w-0">
            <dt className="text-[var(--am-text-muted)]">{d.label}</dt>
            <dd className="truncate font-bold text-[var(--am-text-primary)]" title={d.value}>
              {d.value}
            </dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  );
}

function StatementCard({
  opening,
  closing,
  lines,
  currency,
  totalIn,
  totalOut,
  getModel,
}: {
  opening: number;
  closing: number;
  lines: StatementLine[];
  currency: "USD" | "EGP";
  totalIn: number;
  totalOut: number;
  getModel: () => DocumentExportModel | null;
}) {
  const { locale } = useLocale();
  const m = (v: number) => formatMoney(v, currency, locale);
  const debits = lines.reduce((s, l) => s + l.debit, 0);
  const credits = lines.reduce((s, l) => s + l.credit, 0);
  return (
    <DashboardCard
      title={tfh(locale, "fh.ad.statement")}
      icon={<ListOrdered className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={<DocumentExportMenu getModel={getModel} compact align="end" />}
    >
      {lines.length === 0 ? (
        <HubEmpty icon={FileSpreadsheet} message={tfh(locale, "fh.ad.statementEmpty")} />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[820px] text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tfh(locale, "fh.ad.col.date")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.ad.col.ref")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.ad.col.type")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.ad.col.desc")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.ad.col.in")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.ad.col.out")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.ad.col.balance")}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
                  <td className={HUB_TD} colSpan={6}>
                    <span className="font-bold text-[var(--am-text-secondary)]">{tfh(locale, "fh.ad.openingRow")}</span>
                  </td>
                  <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                    {m(opening)}
                  </td>
                </tr>
                {lines.map((l) => (
                  <tr key={l.id} className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[var(--am-surface-page)]">
                    <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr" title={formatDateTime(l.at, locale)}>
                      {formatIsoDate(l.date, locale)}
                    </td>
                    <td className={cn(HUB_TD, "font-mono text-[11.5px]")} dir="ltr">
                      {l.href ? (
                        <Link href={l.href} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                          {l.referenceLabel}
                        </Link>
                      ) : (
                        <span className="text-[var(--am-text-muted)]">{l.referenceLabel || "—"}</span>
                      )}
                    </td>
                    <td className={HUB_TD}>
                      <StatusBadge tone={CATEGORY_TONE[l.category]} label={tfh(locale, CATEGORY_KEY[l.category])} />
                    </td>
                    <td className={cn(HUB_TD, "max-w-[18rem] truncate text-[var(--am-text-secondary)]")} title={locale === "ar" ? l.noteAr : l.noteEn}>
                      {locale === "ar" ? l.noteAr || l.noteEn : l.noteEn || l.noteAr}
                    </td>
                    <td className={cn(HUB_NUM, "text-[var(--am-success-600)]")} dir="ltr">
                      {l.debit ? m(l.debit) : ""}
                    </td>
                    <td className={cn(HUB_NUM, "text-[var(--am-danger-600)]")} dir="ltr">
                      {l.credit ? m(l.credit) : ""}
                    </td>
                    <td className={cn(HUB_NUM, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                      {m(l.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className={HUB_TFOOT_ROW}>
                  <td className={HUB_TD} colSpan={4}>
                    {tfh(locale, "fh.ad.closingRow")}
                  </td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(debits)}
                  </td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(credits)}
                  </td>
                  <td className={cn(HUB_NUM, "text-[var(--am-blue-700)]")} dir="ltr">
                    {m(closing)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {[...lines].reverse().map((l) => (
              <li key={l.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <StatusBadge tone={CATEGORY_TONE[l.category]} label={tfh(locale, CATEGORY_KEY[l.category])} />
                  <p className="mt-1 truncate text-[12px] text-[var(--am-text-secondary)]">
                    {locale === "ar" ? l.noteAr || l.noteEn : l.noteEn || l.noteAr}
                  </p>
                  <p className="text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {formatIsoDate(l.date, locale)} · {l.referenceLabel}
                  </p>
                </div>
                <div className="shrink-0 text-end">
                  <p
                    className={cn("text-[13px] font-extrabold tabular-nums", l.amount < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")}
                    dir="ltr"
                  >
                    {l.amount > 0 ? "+" : ""}
                    {m(l.amount)}
                  </p>
                  <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {m(l.balance)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-[var(--am-border-default)] px-3.5 py-2 text-[11px] text-[var(--am-text-muted)]">
            {tfh(locale, "fh.flow.in")}: <span dir="ltr">{m(totalIn)}</span> · {tfh(locale, "fh.flow.out")}:{" "}
            <span dir="ltr">{m(totalOut)}</span> · {tfh(locale, "fh.cashNotProfit")}
          </p>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function Details({ kind, id }: { kind: TreasuryKind; id: string }) {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const [preset, setPreset] = useState<StatementPreset>("thisYear");
  const [transferOpen, setTransferOpen] = useState(false);

  const account = useMemo(() => {
    void [cashboxes, banks];
    return mounted ? getTreasuryAccount(kind, id) : undefined;
  }, [mounted, kind, id, cashboxes, banks]);

  const period = useMemo(() => periodFor(preset), [preset]);
  const statement = useMemo(() => {
    void vouchers;
    return account ? buildAccountStatement(account, period) : null;
  }, [account, period, vouchers]);

  const isCash = kind === "cashbox";
  const listHref = isCash ? "/cashboxes" : "/bank-accounts";
  const backLabel = tfh(locale, isCash ? "fh.ad.backCashboxes" : "fh.ad.backBanks");

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!account || !statement) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={isCash ? Wallet : Landmark}
            message={tfh(locale, "fh.ad.notFound")}
            action={
              <Link href={listHref} className="am-btn am-btn--primary am-focus-ring">
                {backLabel}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const ccy = account.currency;
  const m = (v: number) => formatMoney(v, ccy, locale);
  const name = accountName(account, locale);
  const transfersNet = statement.transfersIn - statement.transfersOut;

  const tiles: HubKpi[] = [
    {
      id: "current",
      icon: isCash ? Wallet : Landmark,
      tone: "blue",
      label: tfh(locale, "fh.ad.kpi.current"),
      value: m(account.balance),
      footer: tfh(locale, "fh.ad.kpi.currentFoot"),
    },
    {
      id: "opening",
      icon: Flag,
      tone: "purple",
      label: tfh(locale, "fh.ad.kpi.opening"),
      value: m(statement.opening),
      footer: tfh(locale, "fh.ad.kpi.openingFoot"),
    },
    {
      id: "in",
      icon: ArrowDownToLine,
      tone: "green",
      label: tfh(locale, "fh.tr.kpi.in"),
      value: m(statement.totalIn),
      footer: tfh(locale, "fh.tr.kpi.periodFoot"),
    },
    {
      id: "out",
      icon: ArrowUpFromLine,
      tone: "red",
      label: tfh(locale, "fh.tr.kpi.out"),
      value: m(statement.totalOut),
      footer: tfh(locale, "fh.tr.kpi.periodFoot"),
    },
    isCash
      ? {
          id: "moves",
          icon: ListOrdered,
          tone: "orange",
          label: tfh(locale, "fh.ad.kpi.moves"),
          value: formatCount(statement.lines.length, locale),
          footer: tfh(locale, "fh.ad.kpi.movesFoot"),
          valueTone: "neutral",
        }
      : {
          id: "transfers",
          icon: ArrowLeftRight,
          tone: "orange",
          label: tfh(locale, "fh.tr.kpi.transfers"),
          value: `${transfersNet > 0 ? "+" : ""}${m(transfersNet)}`,
          footer: tfh(locale, "fh.tr.kpi.transfersFoot"),
          valueTone: "neutral",
        },
    {
      id: "closing",
      icon: Scale,
      tone: "blue",
      label: tfh(locale, "fh.ad.kpi.closing"),
      value: m(statement.closing),
      footer: tfh(locale, "fh.ad.kpi.closingFoot"),
    },
  ];

  const periodLabel = period
    ? `${formatIsoDate(isoDateString(period.start), locale)} — ${formatIsoDate(isoDateString(period.end), locale)}`
    : tfh(locale, "fh.ad.p.all");

  const details = [
    { label: tfh(locale, "fh.form.code"), value: account.code },
    { label: tfh(locale, "fh.form.currency"), value: ccy },
    ...(account.bankName ? [{ label: tfh(locale, "fh.form.bankName"), value: account.bankName }] : []),
    ...(account.accountNumber ? [{ label: tfh(locale, "fh.form.accountNumber"), value: `•••• ${account.accountNumber.slice(-4)}` }] : []),
    { label: tfh(locale, "fh.vd.created"), value: formatIsoDate(account.createdAt, locale) },
    { label: tfh(locale, "fh.tr.col.status"), value: tfh(locale, account.status === "active" ? "fh.status.active" : "fh.status.inactive") },
  ];

  function getModel(): DocumentExportModel | null {
    if (!account || !statement) return null;
    return {
      documentId: `STMT-${account.code}`,
      title: `${tfh(locale, "fh.ad.statement")} — ${name}`,
      subtitle: periodLabel,
      kindLabel: tfh(locale, isCash ? "fh.kind.cashbox" : "fh.kind.bank"),
      locale,
      meta: [
        { label: tfh(locale, "fh.form.code"), value: account.code },
        { label: tfh(locale, "fh.form.currency"), value: ccy },
        { label: tfh(locale, "fh.ad.kpi.opening"), value: m(statement.opening) },
        { label: tfh(locale, "fh.ad.kpi.closing"), value: m(statement.closing) },
      ],
      columns: [
        { key: "date", label: tfh(locale, "fh.ad.col.date") },
        { key: "ref", label: tfh(locale, "fh.ad.col.ref") },
        { key: "type", label: tfh(locale, "fh.ad.col.type") },
        { key: "desc", label: tfh(locale, "fh.ad.col.desc") },
        { key: "in", label: tfh(locale, "fh.ad.col.in"), align: "end" },
        { key: "out", label: tfh(locale, "fh.ad.col.out"), align: "end" },
        { key: "balance", label: tfh(locale, "fh.ad.col.balance"), align: "end" },
      ],
      rows: statement.lines.map((l) => ({
        cells: {
          date: formatIsoDate(l.date, locale),
          ref: l.referenceLabel,
          type: tfh(locale, CATEGORY_KEY[l.category]),
          desc: locale === "ar" ? l.noteAr || l.noteEn : l.noteEn || l.noteAr,
          in: l.debit || "",
          out: l.credit || "",
          balance: l.balance,
        },
      })),
      totals: [
        { label: tfh(locale, "fh.flow.in"), value: m(statement.totalIn) },
        { label: tfh(locale, "fh.flow.out"), value: m(statement.totalOut) },
        { label: tfh(locale, "fh.ad.kpi.closing"), value: m(statement.closing) },
      ],
      notes: `${tfh(locale, "fh.cashNotProfit")} ${tfh(locale, "fh.localNote")}`,
      fileStem: `statement-${account.code}`,
    };
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={isCash ? Wallet : Landmark}
          eyebrow={<BannerBackLink href={listHref} label={backLabel} />}
          title={name}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span dir="ltr">{account.code}</span>
              {account.bankName ? <span>· {account.bankName}</span> : null}
              <span>· {ccy}</span>
              <StatusBadge
                tone={account.status === "active" ? "approved" : "inventory"}
                label={tfh(locale, account.status === "active" ? "fh.status.active" : "fh.status.inactive")}
              />
            </span>
          }
          actions={
            <>
              <Segmented
                tone="onNavy"
                value={preset}
                onChange={setPreset}
                ariaLabel={tfh(locale, "fh.ad.period")}
                options={[
                  { id: "thisMonth", label: tfh(locale, "fh.ad.p.thisMonth") },
                  { id: "last30", label: tfh(locale, "fh.ad.p.last30") },
                  { id: "thisYear", label: tfh(locale, "fh.ad.p.thisYear") },
                  { id: "all", label: tfh(locale, "fh.ad.p.all") },
                ]}
              />
              {!isCash ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setTransferOpen(true)} disabled={account.status !== "active"}>
                  <ArrowLeftRight className="size-4" aria-hidden />
                  <span className="max-lg:sr-only">{tfh(locale, "fh.xfer.title")}</span>
                </button>
              ) : null}
              <Link href="/receipts-payments?create=payment" className={BANNER_GHOST_BUTTON_CLASS}>
                <ArrowUpFromLine className="size-4" aria-hidden />
                <span className="max-lg:sr-only">{tfh(locale, "fh.ov.newPayment")}</span>
              </Link>
              <Link href="/receipts-payments?create=receipt" className={BANNER_BUTTON_CLASS}>
                <ArrowDownToLine className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, "fh.ov.newReceipt")}</span>
              </Link>
            </>
          }
        />
        <FinanceKpiRow tiles={tiles} />
      </div>

      <FinanceSectionNav />

      {statement.derivedOpening ? (
        <HubNotice tone="info">
          <Info className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tfh(locale, "fh.ad.historyCapped")}
        </HubNotice>
      ) : null}

      <div className="am-ptr-mid-grid am-fh-split-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <BalanceTrendCard opening={statement.opening} lines={statement.lines} currency={ccy} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <BreakdownCard lines={statement.lines} currency={ccy} details={details} />
        </div>
      </div>

      <div className="relative z-[1]">
        <StatementCard
          opening={statement.opening}
          closing={statement.closing}
          lines={statement.lines}
          currency={ccy}
          totalIn={statement.totalIn}
          totalOut={statement.totalOut}
          getModel={getModel}
        />
      </div>

      {!isCash ? <BankTransferDialog open={transferOpen} onClose={() => setTransferOpen(false)} defaultFromId={account.id} /> : null}
    </FinanceHome>
  );
}

export function TreasuryAccountDetails({ kind, id }: { kind: TreasuryKind; id: string }) {
  return (
    <ToastProvider>
      <Details kind={kind} id={id} />
    </ToastProvider>
  );
}
