"use client";

import { DraftVouchersCard } from "@/components/reports/financial/fin-drafts-card";
import { NewOperationMenu, pickMenu } from "@/components/reports/financial/fin-dialogs";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CircleAlert,
  Info,
  Landmark,
  Layers,
  ListTree,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import type { CashFlowGranularity } from "@/lib/cash-flow-statement";
import { cn } from "@/lib/cn";
import { formatDateRangeLabel, isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import {
  buildCashFlowReport,
  type CashFlowClassTotal,
  type CashFlowReport,
  type ClassifiedCashFlowLine,
  type FinCurrency,
} from "@/lib/financial-reports-hub";
import { formatCount, formatDateTime, formatShare, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

import { CashFlowTrendChart, GranularitySwitch, movementHref } from "./financial-reports-hub-view";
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
  SelectField,
  SignedMoney,
  money,
  partyName,
  treasuryReportHref,
  useCashVisible,
  useFinanceData,
  type FinKpi,
} from "./fin-shared";
import { hiddenForRoleTitle } from "@/i18n/ui-reasons";

type Direction = "all" | "in" | "out" | "transfer";

function emptyReport(currency: FinCurrency): CashFlowReport {
  return {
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
    periods: [],
    lines: [],
  };
}

/* ─────────────────────────── Formula strip ─────────────────────────── */

function FormulaStrip({ r }: { r: CashFlowReport }) {
  const { locale } = useLocale();
  const c = r.currency;
  const part = (label: FinancialReportsKey, value: number, tone?: string) => (
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tfr(locale, label)}</span>
      <span className={cn("am-text-financial truncate text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]", tone)} dir="ltr">
        {money(value, c, locale)}
      </span>
    </span>
  );
  const op = (s: string) => (
    <span className="shrink-0 self-end pb-0.5 text-[16px] font-bold text-[var(--am-text-muted)]" aria-hidden>
      {s}
    </span>
  );
  return (
    <section className="relative z-[1] grid gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 py-3 shadow-[var(--am-shadow-card)] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center">
      <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-bold text-[var(--am-text-primary)]">{tfr(locale, "fr.cf.formula")}</span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
              r.formulaOk
                ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                : "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
            )}
          >
            {r.formulaOk ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5" aria-hidden />}
            {tfr(locale, r.formulaOk ? "fr.cf.formulaOk" : "fr.cf.formulaBad")}
          </span>
        </div>
        <div className="flex min-w-0 flex-wrap items-end gap-x-3 gap-y-2" dir="ltr">
          {part("fr.cf.opening", r.opening)}
          {op("+")}
          {part("fr.cf.inflows", r.inflows, "text-[var(--am-success-600)]")}
          {op("−")}
          {part("fr.cf.outflows", r.outflows, "text-[var(--am-danger-600)]")}
          {op("=")}
          {part("fr.cf.closing", r.closing, "text-[var(--am-blue-700)]")}
        </div>
      </div>
      <p className="flex items-start gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2 text-[11.5px] font-medium leading-relaxed text-[var(--am-text-secondary)]">
        <Info className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
        {tfr(locale, "fr.cf.notProfit")}
      </p>
    </section>
  );
}

/* ─────────────────────────── Composition ─────────────────────────── */

function ClassBars({
  title,
  totals,
  sum,
  currency,
  color,
  icon: Icon,
}: {
  title: string;
  totals: readonly CashFlowClassTotal[];
  sum: number;
  currency: FinCurrency;
  color: string;
  icon: typeof ArrowDownLeft;
}) {
  const { locale } = useLocale();
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--am-text-primary)]">
          <Icon className="size-3.5 rtl:-scale-x-100" style={{ color }} aria-hidden />
          {title}
        </span>
        <Money value={sum} currency={currency} className="text-[12.5px] font-extrabold text-[var(--am-text-primary)]" />
      </div>
      {totals.length === 0 ? (
        <p className="rounded-[8px] bg-[var(--am-surface-page)] px-3 py-2 text-[11.5px] text-[var(--am-text-muted)]">—</p>
      ) : (
        <ul className="space-y-2">
          {totals.map((t) => {
            const share = sum > 0 ? (t.amount / sum) * 100 : 0;
            return (
              <li key={t.flowClass} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
                  <span className="truncate font-semibold text-[var(--am-text-secondary)]">
                    {tfr(locale, `fr.class.${t.flowClass}` as FinancialReportsKey)}
                    <span className="ms-1 text-[var(--am-text-muted)]">({formatCount(t.count, locale)})</span>
                  </span>
                  <span className="shrink-0 tabular-nums font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {money(t.amount, currency, locale)} · {formatShare(Math.round(share * 10) / 10, locale)}
                  </span>
                </div>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span className="block h-full rounded-full" style={{ width: `${Math.max(2, share)}%`, background: color }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function CompositionCard({ r }: { r: CashFlowReport }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tfr(locale, "fr.cf.composition")}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-4 p-3.5"
    >
      <ClassBars
        title={tfr(locale, "fr.cf.inflows")}
        totals={r.inflowByClass}
        sum={r.inflows}
        currency={r.currency}
        color={AM_CHART_PALETTE.positive}
        icon={ArrowDownLeft}
      />
      <ClassBars
        title={tfr(locale, "fr.cf.outflows")}
        totals={r.outflowByClass}
        sum={r.outflows}
        currency={r.currency}
        color={AM_CHART_PALETTE.negative}
        icon={ArrowUpRight}
      />
      <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] px-3 py-2 text-[11.5px]">
        <span className="flex items-center gap-1.5 font-semibold text-[var(--am-text-secondary)]">
          <ArrowLeftRight className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
          {tfr(locale, "fr.cf.transfers")}
        </span>
        <span className="tabular-nums font-bold text-[var(--am-text-primary)]" dir="ltr">
          +{money(r.transferIn, r.currency, locale)} / −{money(r.transferOut, r.currency, locale)}
        </span>
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

export function CashFlowReportView() {
  const { locale } = useLocale();
  const { ready, token } = useFinanceData();
  const cashVisible = useCashVisible();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currency, setCurrency] = useState<FinCurrency>("USD");
  const [granularity, setGranularity] = useState<CashFlowGranularity>("monthly");
  const [direction, setDirection] = useState<Direction>("all");
  const [accountId, setAccountId] = useState("");
  const [query, setQuery] = useState("");

  const r = useMemo(
    () => (ready ? buildCashFlowReport(period, currency, granularity) : emptyReport(currency)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, period, currency, granularity, token],
  );

  const lines = useMemo(() => {
    const q = query.trim().toLowerCase();
    return r.lines.filter((l) => {
      if (accountId && l.accountId !== accountId) return false;
      if (direction === "in" && l.bucket !== "external_in") return false;
      if (direction === "out" && l.bucket !== "external_out") return false;
      if (direction === "transfer" && l.bucket !== "transfer") return false;
      if (!q) return true;
      return `${l.accountCode} ${l.accountNameEn} ${l.accountNameAr} ${l.referenceId} ${l.noteEn} ${l.noteAr}`.toLowerCase().includes(q);
    });
  }, [r.lines, query, accountId, direction]);

  const c = currency;
  const kpis: FinKpi[] = [
    { id: "opening", icon: Wallet, tone: "blue", label: tfr(locale, "fr.cf.opening"), value: money(r.opening, c, locale), footer: <PeriodLabel period={period} /> },
    {
      id: "in",
      icon: ArrowDownLeft,
      tone: "green",
      label: tfr(locale, "fr.cf.inflows"),
      value: money(r.inflows, c, locale),
      footer: `${formatCount(r.lines.filter((l) => l.bucket === "external_in").length, locale)} ${tfr(locale, "fr.movements")}`,
    },
    {
      id: "out",
      icon: ArrowUpRight,
      tone: "red",
      label: tfr(locale, "fr.cf.outflows"),
      value: money(r.outflows, c, locale),
      footer: `${formatCount(r.lines.filter((l) => l.bucket === "external_out").length, locale)} ${tfr(locale, "fr.movements")}`,
    },
    {
      id: "net",
      icon: Activity,
      tone: r.net < 0 ? "red" : "green",
      label: tfr(locale, "fr.cf.net"),
      value: `${r.net > 0 ? "+" : ""}${money(r.net, c, locale)}`,
      footer: tfr(locale, "fr.kpi.netFoot"),
    },
    { id: "closing", icon: Landmark, tone: "purple", label: tfr(locale, "fr.cf.closing"), value: money(r.closing, c, locale), footer: tfr(locale, "fr.cf.formula") },
    {
      id: "transfers",
      icon: ArrowLeftRight,
      tone: "orange",
      label: tfr(locale, "fr.cf.transfers"),
      value: money(r.transferIn, c, locale),
      footer: tfr(locale, "fr.cf.transfersFoot"),
    },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!ready || !cashVisible) return null;
    const to = isoDateString(period.end);
    return {
      documentId: `CF-${c}-${to}`,
      title: tfr(locale, "fr.r.cashFlow"),
      subtitle: formatDateRangeLabel(period, locale),
      kindLabel: tfr(locale, "fr.title"),
      locale,
      meta: [
        { label: tfr(locale, "fr.currency"), value: c },
        { label: tfr(locale, "fr.cf.opening"), value: money(r.opening, c, locale) },
        { label: tfr(locale, "fr.cf.inflows"), value: money(r.inflows, c, locale) },
        { label: tfr(locale, "fr.cf.outflows"), value: money(r.outflows, c, locale) },
        { label: tfr(locale, "fr.cf.transfers"), value: `+${money(r.transferIn, c, locale)} / −${money(r.transferOut, c, locale)}` },
      ],
      columns: [
        { key: "when", label: tfr(locale, "fr.cf.col.when") },
        { key: "account", label: tfr(locale, "fr.cf.col.account") },
        { key: "class", label: tfr(locale, "fr.cf.col.class") },
        { key: "ref", label: tfr(locale, "fr.cf.col.reference") },
        { key: "amount", label: tfr(locale, "fr.cf.col.amount"), align: "end" },
      ],
      rows: lines.map((l) => ({
        cells: {
          when: formatIsoDate(l.date, locale),
          account: `${l.accountCode} — ${partyName({ nameEn: l.accountNameEn, nameAr: l.accountNameAr }, locale)}`,
          class: tfr(locale, `fr.class.${l.flowClass}` as FinancialReportsKey),
          ref: l.referenceId || "—",
          amount: money(l.amount, c, locale),
        },
      })),
      totals: [
        { label: tfr(locale, "fr.cf.net"), value: money(r.net, c, locale) },
        { label: tfr(locale, "fr.cf.closing"), value: money(r.closing, c, locale) },
      ],
      notes: tfr(locale, "fr.cf.notProfit"),
      fileStem: `cash-flow-${c}-${to}`,
    };
  }

  const actions = (
    <>
      <CurrencySwitch value={currency} onChange={setCurrency} />
      <FiscalYearSelect period={period} onPeriod={setPeriod} />
      <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
      <NewOperationMenu items={pickMenu(["receipt", "payment", "transfer"])} />
      <DocumentExportMenu getModel={getExportModel} disabled={!ready || !cashVisible} disabledReason={ready && !cashVisible ? hiddenForRoleTitle(locale) : undefined} compact align="end" />
    </>
  );

  if (!cashVisible) {
    return (
      <FinReportFrame report="cash-flow" subtitle={<PeriodLabel period={period} />} actions={actions}>
        <FinRestricted />
      </FinReportFrame>
    );
  }

  return (
    <FinReportFrame report="cash-flow" subtitle={<PeriodLabel period={period} />} actions={actions} kpis={kpis}>
      <FormulaStrip r={r} />

      <div className="am-fin-split-grid relative z-[1]">
        <div className="min-h-[300px] min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.cf.trend")}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-[260px] flex-1 flex-col p-3"
            action={<GranularitySwitch value={granularity} onChange={setGranularity} />}
          >
            {r.periods.length === 0 ? (
              <FinEmpty icon={BarChart3} message={tfr(locale, "fr.empty")} />
            ) : (
              <CashFlowTrendChart periods={r.periods} currency={c} />
            )}
          </DashboardCard>
        </div>
        <div className="min-w-0">
          <CompositionCard r={r} />
        </div>
      </div>

      <div className="am-fin-split-grid relative z-[1]">
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.cf.byAccount")}
            icon={<Layers className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            <FinTable
              rows={r.accounts}
              rowKey={(a) => a.accountId}
              rowHref={(a) => treasuryReportHref(a.kind, a.accountId)}
              rowLabel={(a) => `${a.code} — ${partyName(a, locale)}`}
              minWidth={600}
              empty={<FinEmpty icon={Layers} message={tfr(locale, "fr.empty")} />}
              footer={{
                label: tfr(locale, "fr.total"),
                cells: {
                  opening: <Money value={r.opening} currency={c} />,
                  in: <Money value={r.inflows} currency={c} className="text-[var(--am-success-600)]" />,
                  out: <Money value={r.outflows} currency={c} className="text-[var(--am-danger-600)]" />,
                  closing: <Money value={r.accounts.reduce((s, a) => s + a.closing, 0)} currency={c} />,
                },
              }}
              columns={[
                {
                  id: "account",
                  header: tfr(locale, "fr.cf.col.account"),
                  mobile: "title",
                  render: (a) => (
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[var(--am-text-primary)]">{partyName(a, locale)}</span>
                      <span className="block text-[11px] text-[var(--am-text-muted)] rtl:text-right" dir="ltr">
                        {a.code} · {tfr(locale, a.kind === "cash" ? "fr.tr.kind.cash" : "fr.tr.kind.bank")}
                      </span>
                    </span>
                  ),
                },
                { id: "opening", header: tfr(locale, "fr.cf.opening"), align: "end", render: (a) => <Money value={a.opening} currency={c} /> },
                { id: "in", header: tfr(locale, "fr.cf.inflows"), align: "end", render: (a) => <Money value={a.inflows} currency={c} className="text-[var(--am-success-600)]" /> },
                { id: "out", header: tfr(locale, "fr.cf.outflows"), align: "end", render: (a) => <Money value={a.outflows} currency={c} className="text-[var(--am-danger-600)]" /> },
                {
                  id: "xfer",
                  header: tfr(locale, "fr.cf.col.transfers"),
                  align: "end",
                  render: (a) => <SignedMoney value={a.transferIn - a.transferOut} currency={c} className="font-medium" />,
                },
                {
                  id: "closing",
                  header: tfr(locale, "fr.cf.closing"),
                  align: "end",
                  mobile: "value",
                  render: (a) => <Money value={a.closing} currency={c} className="font-bold text-[var(--am-text-primary)]" />,
                },
              ]}
            />
          </DashboardCard>
        </div>
        <div className="min-w-0">
          <DashboardCard
            title={tfr(locale, "fr.cf.byPeriod")}
            icon={<ListTree className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            action={<GranularitySwitch value={granularity} onChange={setGranularity} />}
          >
            <FinTable
              rows={[...r.periods].reverse()}
              rowKey={(p) => p.key}
              minWidth={400}
              empty={<FinEmpty icon={ListTree} message={tfr(locale, "fr.empty")} />}
              columns={[
                {
                  id: "period",
                  header: tfr(locale, "fr.cf.col.period"),
                  mobile: "title",
                  render: (p) => (
                    <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {p.key}
                    </span>
                  ),
                },
                { id: "in", header: tfr(locale, "fr.cf.inflows"), align: "end", render: (p) => <Money value={p.inflows} currency={c} className="text-[var(--am-success-600)]" /> },
                { id: "out", header: tfr(locale, "fr.cf.outflows"), align: "end", render: (p) => <Money value={p.outflows} currency={c} className="text-[var(--am-danger-600)]" /> },
                { id: "net", header: tfr(locale, "fr.cf.net"), align: "end", mobile: "value", render: (p) => <SignedMoney value={p.net} currency={c} /> },
              ]}
            />
          </DashboardCard>
        </div>
      </div>

      <DraftVouchersCard filter={{ currency }} className="relative z-[1]" />

      <DashboardCard
        title={tfr(locale, "fr.cf.lines")}
        icon={<Activity className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <SearchField value={query} onChange={setQuery} className="basis-full sm:basis-auto" />
            <SelectField
              value={accountId}
              onChange={setAccountId}
              label={tfr(locale, "fr.cf.col.account")}
              className="max-w-[12rem]"
              options={[
                { id: "", label: tfr(locale, "fr.tr.allAccounts") },
                ...r.accounts.map((a) => ({ id: a.accountId, label: `${a.code} — ${partyName(a, locale)}` })),
              ]}
            />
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
        <FinTable<ClassifiedCashFlowLine>
          rows={lines}
          rowKey={(l) => `${l.accountId}-${l.at}-${l.referenceId}-${l.amount}`}
          rowHref={movementHref}
          rowLabel={(l) => l.referenceId || l.accountCode}
          minWidth={880}
          empty={<FinEmpty icon={Activity} message={r.lines.length === 0 ? tfr(locale, "fr.empty") : tfr(locale, "fr.noMatch")} />}
          columns={[
            {
              id: "when",
              header: tfr(locale, "fr.cf.col.when"),
              mobile: "subtitle",
              render: (l) => (
                <span className="whitespace-nowrap text-[var(--am-text-secondary)]" dir="ltr" title={formatDateTime(l.at, locale)}>
                  {formatIsoDate(l.date, locale)}
                </span>
              ),
            },
            {
              id: "account",
              header: tfr(locale, "fr.cf.col.account"),
              mobile: "title",
              render: (l) => (
                <span className="truncate font-semibold text-[var(--am-text-primary)]">
                  {partyName({ nameEn: l.accountNameEn, nameAr: l.accountNameAr }, locale)}
                </span>
              ),
            },
            { id: "class", header: tfr(locale, "fr.cf.col.class"), render: (l) => <FlowClassBadge flowClass={l.flowClass} /> },
            {
              id: "ref",
              header: tfr(locale, "fr.cf.col.reference"),
              render: (l) => (
                <span className="font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                  {l.referenceId || "—"}
                </span>
              ),
            },
            {
              id: "note",
              header: tfr(locale, "fr.cf.col.note"),
              mobile: "hidden",
              className: "max-w-[16rem]",
              render: (l) => <span className="line-clamp-1 text-[var(--am-text-secondary)]">{(locale === "ar" ? l.noteAr || l.noteEn : l.noteEn || l.noteAr) || "—"}</span>,
            },
            { id: "amount", header: tfr(locale, "fr.cf.col.amount"), align: "end", mobile: "value", render: (l) => <SignedMoney value={l.amount} currency={c} /> },
          ]}
        />
      </DashboardCard>
    </FinReportFrame>
  );
}
