"use client";

import { DraftVouchersCard } from "@/components/reports/financial/fin-drafts-card";
import { EditAccountButton, NewOperationMenu, pickMenu } from "@/components/reports/financial/fin-dialogs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Hash,
  LineChart as LineChartIcon,
  Wallet,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import { cn } from "@/lib/cn";
import { formatDateRangeLabel, isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  buildCashFlowAccountRows,
  listTreasuryLedger,
  type CashFlowAccountRow,
  type FinCurrency,
  type TreasuryKind,
  type TreasuryLedgerRow,
} from "@/lib/financial-reports-hub";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

import { movementHref } from "./financial-reports-hub-view";
import {
  CurrencySwitch,
  FinEmpty,
  FinReportFrame,
  FinRestricted,
  FinTable,
  FiscalYearSelect,
  FlowClassBadge,
  Money,
  PeriodLabel,
  SearchField,
  Segmented,
  SignedMoney,
  TOOLTIP_STYLE,
  money,
  moneyCompact,
  partyName,
  useCashVisible,
  useFinanceData,
  type FinKpi,
} from "./fin-shared";
import { hiddenForRoleTitle } from "@/i18n/ui-reasons";

type Direction = "all" | "in" | "out" | "transfer";

/** Daily closing balance across the selected accounts (period start → end). */
function balanceSeries(accounts: readonly CashFlowAccountRow[], ledger: readonly TreasuryLedgerRow[], period: DateRangeValue) {
  const opening = accounts.reduce((s, a) => s + a.opening, 0);
  const byDay = new Map<string, number>();
  for (const r of ledger) {
    const d = r.at.slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + r.amount);
  }
  const days = [...byDay.keys()].sort();
  const from = isoDateString(period.start);
  const today = isoDateString(new Date());
  const end = isoDateString(period.end) < today ? isoDateString(period.end) : today;
  const points: { date: string; balance: number }[] = [{ date: from, balance: opening }];
  let running = opening;
  for (const d of days) {
    running += byDay.get(d)!;
    if (d === from) points[0] = { date: d, balance: running };
    else points.push({ date: d, balance: running });
  }
  if (points[points.length - 1]!.date < end) points.push({ date: end, balance: running });
  return points;
}

export function TreasuryMovementReportView({ kind }: { kind: TreasuryKind }) {
  const { locale } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const accountId = params.get("account") ?? "";
  const { ready, token } = useFinanceData();
  const cashVisible = useCashVisible();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currencyPick, setCurrency] = useState<FinCurrency>("USD");
  const [direction, setDirection] = useState<Direction>("all");
  const [query, setQuery] = useState("");
  const report = kind === "cash" ? "cash-movement" : "bank-movement";

  const allAccounts = useMemo(
    () => (ready ? buildCashFlowAccountRows(period, { kind }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, period, kind, token],
  );
  const selected = allAccounts.find((a) => a.accountId === accountId);
  // A selected account pins the currency to its own.
  const currency: FinCurrency = selected?.currency ?? currencyPick;
  const accounts = useMemo(
    () => allAccounts.filter((a) => a.currency === currency && (!accountId || a.accountId === accountId)),
    [allAccounts, currency, accountId],
  );
  const ledgerAll = useMemo(
    () => (ready ? listTreasuryLedger(kind, period, accountId || undefined).filter((r) => r.currency === currency) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, kind, period, accountId, currency, token],
  );
  const ledger = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ledgerAll.filter((r) => {
      const xfer = r.referenceType === "transfer";
      if (direction === "in" && (xfer || r.amount < 0)) return false;
      if (direction === "out" && (xfer || r.amount >= 0)) return false;
      if (direction === "transfer" && !xfer) return false;
      if (!q) return true;
      return `${r.accountCode} ${r.accountNameEn} ${r.accountNameAr} ${r.referenceId} ${r.noteEn} ${r.noteAr}`.toLowerCase().includes(q);
    });
  }, [ledgerAll, direction, query]);

  const totals = accounts.reduce(
    (t, a) => ({
      opening: t.opening + a.opening,
      inflows: t.inflows + a.inflows,
      outflows: t.outflows + a.outflows,
      xferIn: t.xferIn + a.transferIn,
      xferOut: t.xferOut + a.transferOut,
      closing: t.closing + a.closing,
      count: t.count + a.movementCount,
    }),
    { opening: 0, inflows: 0, outflows: 0, xferIn: 0, xferOut: 0, closing: 0, count: 0 },
  );
  const series = useMemo(() => (ready ? balanceSeries(accounts, ledgerAll, period) : []), [ready, accounts, ledgerAll, period]);

  function selectAccount(id: string) {
    const next = new URLSearchParams(params.toString());
    if (id) next.set("account", id);
    else next.delete("account");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const c = currency;
  const KindIcon = kind === "cash" ? Banknote : Building2;
  const kpis: FinKpi[] = [
    { id: "opening", icon: Wallet, tone: "blue", label: tfr(locale, "fr.cf.opening"), value: money(totals.opening, c, locale), footer: <PeriodLabel period={period} /> },
    { id: "in", icon: ArrowDownLeft, tone: "green", label: tfr(locale, "fr.cf.inflows"), value: money(totals.inflows, c, locale), footer: tfr(locale, "fr.kpi.netFoot") },
    { id: "out", icon: ArrowUpRight, tone: "red", label: tfr(locale, "fr.cf.outflows"), value: money(totals.outflows, c, locale), footer: tfr(locale, "fr.kpi.netFoot") },
    {
      id: "xfer",
      icon: ArrowLeftRight,
      tone: "orange",
      label: tfr(locale, "fr.cf.transfers"),
      value: `${totals.xferIn - totals.xferOut > 0 ? "+" : ""}${money(totals.xferIn - totals.xferOut, c, locale)}`,
      footer: `+${money(totals.xferIn, c, locale)} / −${money(totals.xferOut, c, locale)}`,
    },
    { id: "closing", icon: KindIcon, tone: "purple", label: tfr(locale, "fr.cf.closing"), value: money(totals.closing, c, locale), footer: `${formatCount(accounts.length, locale)} ${tfr(locale, "fr.accounts")}` },
    { id: "count", icon: Hash, tone: "blue", label: tfr(locale, "fr.movements"), value: formatCount(totals.count, locale), footer: tfr(locale, "fr.tr.movementsFoot") },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!ready || !cashVisible) return null;
    const to = isoDateString(period.end);
    return {
      documentId: `${kind === "cash" ? "CASH" : "BANK"}-${c}-${to}`,
      title: tfr(locale, kind === "cash" ? "fr.r.cashMovement" : "fr.r.bankMovement"),
      subtitle: formatDateRangeLabel(period, locale),
      kindLabel: tfr(locale, "fr.title"),
      locale,
      meta: [
        { label: tfr(locale, "fr.currency"), value: c },
        { label: tfr(locale, "fr.cf.col.account"), value: selected ? `${selected.code} — ${partyName(selected, locale)}` : tfr(locale, "fr.tr.allAccounts") },
        { label: tfr(locale, "fr.cf.opening"), value: money(totals.opening, c, locale) },
        { label: tfr(locale, "fr.cf.closing"), value: money(totals.closing, c, locale) },
      ],
      columns: [
        { key: "when", label: tfr(locale, "fr.cf.col.when") },
        { key: "account", label: tfr(locale, "fr.cf.col.account") },
        { key: "class", label: tfr(locale, "fr.cf.col.class") },
        { key: "ref", label: tfr(locale, "fr.cf.col.reference") },
        { key: "amount", label: tfr(locale, "fr.cf.col.amount"), align: "end" },
        { key: "balance", label: tfr(locale, "fr.cf.col.balance"), align: "end" },
      ],
      rows: ledger.map((r) => ({
        cells: {
          when: formatDateTime(r.at, locale),
          account: r.accountCode,
          class: tfr(locale, `fr.class.${r.flowClass}` as FinancialReportsKey),
          ref: r.referenceId || "—",
          amount: money(r.amount, c, locale),
          balance: money(r.balanceAfter, c, locale),
        },
      })),
      totals: [
        { label: tfr(locale, "fr.cf.inflows"), value: money(totals.inflows, c, locale) },
        { label: tfr(locale, "fr.cf.outflows"), value: money(totals.outflows, c, locale) },
      ],
      fileStem: `${kind}-movement-${c}-${to}`,
    };
  }

  const actions = (
    <>
      {selected ? null : <CurrencySwitch value={currency} onChange={setCurrency} />}
      <FiscalYearSelect period={period} onPeriod={setPeriod} />
      <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
      <NewOperationMenu items={pickMenu(kind === "bank" ? ["receipt", "payment", "transfer", "bank"] : ["receipt", "payment", "cashbox"])} />
      <DocumentExportMenu getModel={getExportModel} disabled={!ready || !cashVisible} disabledReason={ready && !cashVisible ? hiddenForRoleTitle(locale) : undefined} compact align="end" />
    </>
  );

  const subtitle = (
    <span className="flex flex-wrap items-center gap-x-2">
      <PeriodLabel period={period} />
      {selected ? (
        <>
          <span aria-hidden>·</span>
          <span className="font-bold text-white" dir="auto">
            {selected.code} — {partyName(selected, locale)}
          </span>
        </>
      ) : null}
    </span>
  );

  if (!cashVisible) {
    return (
      <FinReportFrame report={report} subtitle={subtitle} actions={actions}>
        <FinRestricted />
      </FinReportFrame>
    );
  }

  const accountsOfCurrency = allAccounts.filter((a) => a.currency === currency);

  return (
    <FinReportFrame report={report} subtitle={subtitle} actions={actions} kpis={kpis}>
      <div className="am-fin-split-grid relative z-[1]">
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.cf.closing")}
            icon={<LineChartIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-[260px] flex-1 flex-col p-3"
            action={<span className="text-[11px] font-bold text-[var(--am-text-secondary)]" dir="ltr">{c}</span>}
          >
            {accounts.length === 0 ? (
              <FinEmpty icon={LineChartIcon} message={tfr(locale, "fr.empty")} />
            ) : (
              <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`am-fin-bal-${kind}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.3 }} />
                        <stop offset="100%" style={{ stopColor: "var(--am-chart-primary)", stopOpacity: 0.02 }} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(d: string) => formatIsoDate(d, locale)}
                      tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                      minTickGap={28}
                      reversed={locale === "ar"}
                    />
                    <YAxis
                      tickFormatter={(v: number) => moneyCompact(v, c, locale)}
                      tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                      axisLine={false}
                      tickLine={false}
                      width={locale === "ar" ? 84 : 70}
                      orientation={locale === "ar" ? "right" : "left"}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelFormatter={(d) => formatIsoDate(String(d), locale)}
                      formatter={(v) => [money(Number(v), c, locale), tfr(locale, "fr.st.col.balance")]}
                    />
                    <Area
                      type="stepAfter"
                      dataKey="balance"
                      stroke={AM_CHART_PALETTE.primary}
                      strokeWidth={2.25}
                      fill={`url(#am-fin-bal-${kind})`}
                      dot={{ r: 3, strokeWidth: 2, stroke: "var(--am-surface-raised)", fill: AM_CHART_PALETTE.primary }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartFrame>
            )}
          </DashboardCard>
        </div>
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, kind === "cash" ? "fr.tr.cashAccounts" : "fr.tr.bankAccounts")}
            icon={<KindIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            {accountsOfCurrency.length === 0 ? (
              <FinEmpty icon={KindIcon} message={tfr(locale, "fr.empty")} />
            ) : (
              <ul className="flex-1 divide-y divide-[var(--am-border-default)]">
                <li>
                  <button
                    type="button"
                    onClick={() => selectAccount("")}
                    aria-pressed={!accountId}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start outline-none am-transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]",
                      !accountId ? "bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]" : "hover:bg-[var(--am-surface-page)]",
                    )}
                  >
                    <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tfr(locale, "fr.tr.allAccounts")}</span>
                    <Money value={accountsOfCurrency.reduce((s, a) => s + a.closing, 0)} currency={c} className="text-[12.5px] font-extrabold text-[var(--am-text-primary)]" />
                  </button>
                </li>
                {accountsOfCurrency.map((a) => {
                  const on = a.accountId === accountId;
                  return (
                    <li
                      key={a.accountId}
                      className={cn("flex items-center", on && "bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]")}
                    >
                      <button
                        type="button"
                        onClick={() => selectAccount(on ? "" : a.accountId)}
                        aria-pressed={on}
                        className={cn(
                          "flex min-w-0 flex-1 items-center gap-3 py-2.5 ps-3.5 pe-2 text-start outline-none am-transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--am-blue-700)]",
                          on ? "" : "hover:bg-[var(--am-surface-page)]",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                            on ? "bg-[var(--am-blue-700)] text-white" : "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
                          )}
                        >
                          <KindIcon className="size-[18px]" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{partyName(a, locale)}</span>
                            {a.status !== "active" ? <StatusBadge label={tfr(locale, "fr.inactive")} tone="inventory" /> : null}
                          </span>
                          <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                            {a.code} · {formatCount(a.movementCount, locale)} {tfr(locale, "fr.movements")}
                          </span>
                        </span>
                        <span className="shrink-0 text-end">
                          <Money value={a.closing} currency={c} className="block text-[12.5px] font-extrabold text-[var(--am-text-primary)]" />
                          <SignedMoney value={a.inflows - a.outflows + a.transferIn - a.transferOut} currency={c} className="block text-[10.5px]" />
                        </span>
                      </button>
                      <span className="pe-2">
                        <EditAccountButton account={kind} accountId={a.accountId} code={a.code} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </DashboardCard>
        </div>
      </div>

      <DraftVouchersCard filter={{ treasury: kind, currency: c }} className="relative z-[1]" />

      <DashboardCard
        title={tfr(locale, "fr.tr.ledger")}
        icon={<Activity className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <SearchField value={query} onChange={setQuery} className="basis-full sm:basis-auto" />
            <Segmented
              value={direction}
              onChange={setDirection}
              label={tfr(locale, "fr.cf.col.type")}
              options={[
                { id: "all", label: tfr(locale, "fr.dir.all") },
                { id: "in", label: tfr(locale, "fr.dir.in") },
                { id: "out", label: tfr(locale, "fr.dir.out") },
                { id: "transfer", label: tfr(locale, "fr.dir.transfer") },
              ]}
            />
          </div>
        }
      >
        <FinTable
          rows={ledger}
          rowKey={(r) => r.id}
          rowHref={movementHref}
          rowLabel={(r) => r.referenceId || r.accountCode}
          minWidth={900}
          empty={<FinEmpty icon={Activity} message={ledgerAll.length === 0 ? tfr(locale, "fr.empty") : tfr(locale, "fr.noMatch")} />}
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
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-[var(--am-text-primary)]">
                    {partyName({ nameEn: r.accountNameEn, nameAr: r.accountNameAr }, locale)}
                  </span>
                  <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                    {r.accountCode}
                  </span>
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
              id: "note",
              header: tfr(locale, "fr.cf.col.note"),
              mobile: "hidden",
              className: "max-w-[15rem]",
              render: (r) => <span className="line-clamp-1 text-[var(--am-text-secondary)]">{(locale === "ar" ? r.noteAr || r.noteEn : r.noteEn || r.noteAr) || "—"}</span>,
            },
            { id: "amount", header: tfr(locale, "fr.cf.col.amount"), align: "end", mobile: "value", render: (r) => <SignedMoney value={r.amount} currency={c} /> },
            {
              id: "balance",
              header: tfr(locale, "fr.cf.col.balance"),
              align: "end",
              render: (r) => <Money value={r.balanceAfter} currency={c} className="font-semibold text-[var(--am-text-primary)]" />,
            },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}
