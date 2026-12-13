"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Banknote,
  ChartNoAxesCombined,
  Handshake,
  Landmark,
  Receipt,
  Table2,
  UserRoundCheck,
  Vault,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { AgingCard, CashFlowChartCard, CashPositionCard, TreasuryDonutCard } from "@/components/finance/finance-charts";
import {
  accountName,
  CurrencySwitch,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  formatPair,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubNotice,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { tfh } from "@/i18n/finance-hub";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { buildFinanceOverviewKpis } from "@/lib/finance-balances";
import {
  buildApAgingSummary,
  buildArAgingSummary,
  buildCashFlowSeries,
  buildCashFlowSummaries,
  buildTreasurySnapshot,
  lastMovementAt,
  listTreasuryAccounts,
  pickGranularity,
  treasuryAccountHref,
  voucherParty,
  type TreasuryAccount,
} from "@/lib/finance-hub";
import { formatCount, formatEgp, formatIsoDate, formatMoney } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { receiptPaymentDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ReceiptPaymentRecord } from "@/types/finance";

/* ─────────────────────────── Accounts table ─────────────────────────── */

function AccountsCard({ accounts }: { accounts: TreasuryAccount[] }) {
  const { locale } = useLocale();
  const rows = accounts.filter((a) => a.status === "active").sort((a, b) => b.balance - a.balance);
  const shown = rows.slice(0, 7);
  return (
    <DashboardCard
      title={tfh(locale, "fh.acc.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/bank-accounts" className="am-focus-ring text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tfh(locale, "fh.viewAll")}
        </Link>
      }
    >
      {rows.length === 0 ? (
        <HubEmpty
          icon={Vault}
          message={tfh(locale, "fh.acc.empty")}
          action={
            <Link href="/cashboxes" className="am-btn am-btn--primary am-btn--sm am-focus-ring">
              {tfh(locale, "fh.tr.addCashbox")}
            </Link>
          }
        />
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto sm:block">
            <table className="am-table w-full text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tfh(locale, "fh.acc.account")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.acc.lastMove")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.acc.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => {
                  const last = lastMovementAt(a);
                  const Icon = a.kind === "cashbox" ? Wallet : Landmark;
                  return (
                    <RecordTableRow key={`${a.kind}-${a.id}`}>
                      <td className={cn(HUB_TD, "relative")}>
                        <StretchedRecordLink href={treasuryAccountHref(a)} label={`${a.code} — ${accountName(a, locale)}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                                a.kind === "cashbox"
                                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                                  : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                              )}
                              aria-hidden
                            >
                              <Icon className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-[var(--am-text-primary)]">{accountName(a, locale)}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]">
                                <span dir="ltr">{a.code}</span> · {tfh(locale, a.kind === "cashbox" ? "fh.kind.cashbox" : "fh.kind.bank")}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                        {last ? formatIsoDate(last, locale) : "—"}
                      </td>
                      <td className={cn(HUB_NUM, "font-bold text-[var(--am-text-primary)]")} dir="ltr">
                        {formatMoney(a.balance, a.currency, locale)}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] sm:hidden">
            {shown.map((a) => (
              <li key={`${a.kind}-${a.id}`}>
                <RecordCardLink href={treasuryAccountHref(a)} label={`${a.code} — ${accountName(a, locale)}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold">{accountName(a, locale)}</span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {a.code}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-extrabold tabular-nums" dir="ltr">
                    {formatMoney(a.balance, a.currency, locale)}
                  </span>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Recent vouchers ─────────────────────────── */

export function voucherStatusTone(status: ReceiptPaymentRecord["status"]) {
  return status === "posted" ? ("approved" as const) : status === "void" ? ("out" as const) : ("pending" as const);
}

function RecentVouchersCard({ vouchers }: { vouchers: readonly ReceiptPaymentRecord[] }) {
  const { locale } = useLocale();
  const list = [...vouchers]
    .sort((a, b) => (b.postedAt ?? b.updatedAt).localeCompare(a.postedAt ?? a.updatedAt))
    .slice(0, 6);
  return (
    <DashboardCard
      title={tfh(locale, "fh.recent.title")}
      icon={<Receipt className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link href="/receipts-payments" className="am-focus-ring text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tfh(locale, "fh.viewAll")}
        </Link>
      }
    >
      {list.length === 0 ? (
        <HubEmpty
          icon={Receipt}
          message={tfh(locale, "fh.recent.empty")}
          action={
            <Link href="/receipts-payments?create=receipt" className="am-btn am-btn--primary am-btn--sm am-focus-ring">
              {tfh(locale, "fh.ov.newReceipt")}
            </Link>
          }
        />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((v) => {
            const party = voucherParty(v);
            const isReceipt = v.type === "receipt";
            return (
              <li key={v.id}>
                <RecordCardLink
                  href={receiptPaymentDetailsHref(v.id)}
                  label={`${v.number} — ${accountName(party, locale)}`}
                  className="flex items-center gap-2.5 px-3.5 py-2.5"
                >
                  <span
                    className={cn(
                      "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                      isReceipt
                        ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                        : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                    )}
                    aria-hidden
                  >
                    {isReceipt ? <ArrowDownToLine className="size-[18px]" /> : <ArrowUpFromLine className="size-[18px]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{accountName(party, locale)}</span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]">
                      <span dir="ltr">{v.number}</span> · <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={cn(
                        "text-[12.5px] font-extrabold tabular-nums",
                        v.status === "void"
                          ? "text-[var(--am-text-muted)] line-through"
                          : isReceipt
                            ? "text-[var(--am-success-600)]"
                            : "text-[var(--am-danger-600)]",
                      )}
                      dir="ltr"
                    >
                      {isReceipt ? "+" : "−"}
                      {formatMoney(v.amount, v.currency, locale)}
                    </span>
                    <StatusBadge tone={voucherStatusTone(v.status)} label={tfh(locale, `fh.v.status.${v.status}`)} />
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

/* ─────────────────────────── Page ─────────────────────────── */

function Overview() {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  const salesReturns = useSalesReturns();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const rates = useExchangeRates();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currencyChoice, setCurrencyChoice] = useState<Currency | null>(null);
  const [agingMode, setAgingMode] = useState<"ar" | "ap">("ar");

  const today = isoDateString(new Date());
  const periodEnd = isoDateString(period.end);
  const asOf = periodEnd < today ? periodEnd : today;

  const data = useMemo(() => {
    // Store arrays are dependencies so projections refresh on every write.
    void [cashboxes, banks, vouchers, salesInvoices, purchaseInvoices, salesReturns, customers, suppliers, rates];
    if (!mounted) return null;
    const accounts = listTreasuryAccounts();
    return {
      accounts,
      treasury: buildTreasurySnapshot(),
      flows: buildCashFlowSummaries(period, accounts),
      balances: buildFinanceOverviewKpis(),
      ar: buildArAgingSummary(asOf),
      ap: buildApAgingSummary(asOf),
    };
  }, [mounted, period, asOf, cashboxes, banks, vouchers, salesInvoices, purchaseInvoices, salesReturns, customers, suppliers, rates]);

  // Default to the currency that actually holds money until the user chooses.
  const autoCurrency: Currency =
    data && Math.abs(data.treasury.total.EGP) < 0.005 && Math.abs(data.treasury.total.USD) > 0.005 ? "USD" : "EGP";
  const currency = currencyChoice ?? autoCurrency;

  const granularity = pickGranularity(period);
  const series = useMemo(
    () => (data ? buildCashFlowSeries(period, currency, granularity, data.accounts) : []),
    [data, period, currency, granularity],
  );

  const m = (v: number) => formatMoney(v, currency, locale);
  const flow = data?.flows[currency];
  const arTotal = data ? (currency === "USD" ? data.balances.accountsReceivableUsd : data.balances.accountsReceivableEgp) : 0;
  const apTotal = data ? (currency === "USD" ? data.balances.accountsPayableUsd : data.balances.accountsPayableEgp) : 0;
  const net = flow?.net ?? 0;

  const tiles: HubKpi[] = [
    {
      id: "treasury",
      icon: Vault,
      tone: "blue",
      label: tfh(locale, "fh.ov.kpi.treasury"),
      value: !data
        ? formatEgp(0, locale)
        : data.treasury.totalEgpEquivalent != null
          ? formatEgp(data.treasury.totalEgpEquivalent, locale)
          : formatPair(data.treasury.total, locale),
      footer: data?.treasury.missingFx ? tfh(locale, "fh.fxMissing") : tfh(locale, "fh.ov.kpi.treasuryFoot"),
      href: "/bank-accounts",
    },
    {
      id: "cash",
      icon: Wallet,
      tone: "green",
      label: tfh(locale, "fh.ov.kpi.cash"),
      value: m(data?.treasury.cash[currency] ?? 0),
      footer: `${formatCount(data?.treasury.activeCashboxes ?? 0, locale)} ${tfh(locale, "fh.ov.kpi.cashFoot")}`,
      href: "/cashboxes",
      valueTone: "neutral",
    },
    {
      id: "bank",
      icon: Landmark,
      tone: "purple",
      label: tfh(locale, "fh.ov.kpi.bank"),
      value: m(data?.treasury.bank[currency] ?? 0),
      footer: `${formatCount(data?.treasury.activeBanks ?? 0, locale)} ${tfh(locale, "fh.ov.kpi.bankFoot")}`,
      href: "/bank-accounts",
    },
    {
      id: "net",
      icon: ChartNoAxesCombined,
      tone: net < 0 ? "red" : "green",
      label: tfh(locale, "fh.ov.kpi.net"),
      value: `${net > 0 ? "+" : ""}${m(net)}`,
      footer: tfh(locale, "fh.ov.kpi.netFoot"),
    },
    {
      id: "ar",
      icon: UserRoundCheck,
      tone: "blue",
      label: tfh(locale, "fh.ov.kpi.ar"),
      value: m(arTotal),
      footer: `${tfh(locale, "fh.ov.kpi.overdue")}: ${m(data?.ar.overdue[currency] ?? 0)}`,
      href: "/customer-balances",
    },
    {
      id: "ap",
      icon: Handshake,
      tone: "orange",
      label: tfh(locale, "fh.ov.kpi.ap"),
      value: m(apTotal),
      footer: `${tfh(locale, "fh.ov.kpi.overdue")}: ${m(data?.ap.overdue[currency] ?? 0)}`,
      href: "/supplier-balances",
    },
  ];

  const activeInCurrency = (data?.accounts ?? []).filter((a) => a.status === "active" && a.currency === currency);
  const emptyFlow = {
    currency,
    opening: 0,
    collections: 0,
    payments: 0,
    expenses: 0,
    financingIn: 0,
    financingOut: 0,
    adjustmentsIn: 0,
    adjustmentsOut: 0,
    generalIn: 0,
    generalOut: 0,
    transferIn: 0,
    transferOut: 0,
    inflows: 0,
    outflows: 0,
    net: 0,
    closing: 0,
    heldAtEnd: 0,
    reconciled: true,
    movementCount: 0,
  };

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Banknote}
          title={tfh(locale, "fh.ov.title")}
          subtitle={tfh(locale, "fh.ov.tagline")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrencyChoice} tone="onNavy" />
              <Link href="/bank-accounts?transfer=1" className={BANNER_GHOST_BUTTON_CLASS}>
                <ArrowLeftRight className="size-4" aria-hidden />
                <span className="max-lg:sr-only">{tfh(locale, "fh.ov.transfer")}</span>
              </Link>
              <Link href="/receipts-payments?create=payment" className={BANNER_GHOST_BUTTON_CLASS}>
                <ArrowUpFromLine className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, "fh.ov.newPayment")}</span>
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

      {data?.treasury.missingFx ? <HubNotice>{tfh(locale, "fh.fxMissing")}</HubNotice> : null}

      <div className="am-ptr-mid-grid am-fin-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CashFlowChartCard
            series={series}
            granularity={granularity}
            currency={currency}
            action={
              <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tfh(locale, "fh.cashNotProfit")}</span>
            }
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CashPositionCard summary={flow ?? emptyFlow} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TreasuryDonutCard accounts={activeInCurrency} currency={currency} />
        </div>
      </div>

      <div className="am-ptr-mid-grid am-fin-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <AccountsCard accounts={data?.accounts ?? []} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          {data ? (
            <AgingCard ar={data.ar} ap={data.ap} mode={agingMode} onMode={setAgingMode} currency={currency} asOf={asOf} />
          ) : (
            <div />
          )}
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <RecentVouchersCard vouchers={mounted ? vouchers : []} />
        </div>
      </div>
    </FinanceHome>
  );
}

export function FinanceOverview() {
  return <Overview />;
}
