"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlarmClock,
  BadgeDollarSign,
  CalendarCheck,
  Download,
  FileWarning,
  Handshake,
  Hourglass,
  Table2,
  Trophy,
  Upload,
  UserRoundCheck,
  Users,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ACCOUNT_COLORS, AgingBars } from "@/components/finance/finance-charts";
import {
  accountName,
  csvCell,
  CurrencySwitch,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_NUM,
  HUB_TD,
  HUB_TFOOT_ROW,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubSearch,
  Segmented,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tfh } from "@/i18n/finance-hub";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import {
  AGING_BUCKETS,
  buildApAgingSummary,
  buildArAgingSummary,
  buildPartyBalances,
  listPartyAgingDocs,
  type PartyBalance,
  type PartyKind,
} from "@/lib/finance-hub";
import { formatCount, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { usePurchaseReturns } from "@/lib/purchase-returns-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ApAgingBucket } from "@/lib/accounts-payable";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const BUCKET_TONE: Record<ApAgingBucket, "approved" | "inTransit" | "pending" | "purchase" | "out"> = {
  not_due: "approved",
  d1_30: "inTransit",
  d31_60: "pending",
  d61_90: "purchase",
  d90_plus: "out",
};

function Workspace({ kind }: { kind: PartyKind }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const salesInvoices = useSalesInvoices();
  const salesReturns = useSalesReturns();
  const purchaseInvoices = usePurchaseInvoices();
  const purchaseReturns = usePurchaseReturns();
  const vouchers = useReceiptsPayments();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currencyChoice, setCurrencyChoice] = useState<Currency | null>(null);
  const [query, setQuery] = useState("");
  const [onlyOpen, setOnlyOpen] = useState<"open" | "all">("open");
  const [bucketFilter, setBucketFilter] = useState<ApAgingBucket | "all">("all");
  const [importOpen, setImportOpen] = useState(false);

  const isCustomers = kind === "customers";
  const today = isoDateString(new Date());
  const end = isoDateString(period.end);
  const asOf = end < today ? end : today;

  const data = useMemo(() => {
    void [customers, suppliers, salesInvoices, salesReturns, purchaseInvoices, purchaseReturns, vouchers];
    if (!mounted) return null;
    return {
      balances: buildPartyBalances(kind),
      docs: listPartyAgingDocs(kind, asOf),
      aging: isCustomers ? buildArAgingSummary(asOf) : buildApAgingSummary(asOf),
    };
  }, [mounted, kind, isCustomers, asOf, customers, suppliers, salesInvoices, salesReturns, purchaseInvoices, purchaseReturns, vouchers]);

  const totals = useMemo(() => {
    const t = { EGP: 0, USD: 0 };
    for (const r of data?.balances ?? []) {
      t.EGP += r.outstanding.EGP;
      t.USD += r.outstanding.USD;
    }
    return t;
  }, [data]);
  const autoCurrency: Currency = totals.EGP < 0.005 && totals.USD > 0.005 ? "USD" : "EGP";
  const currency = currencyChoice ?? autoCurrency;
  const m = (v: number) => formatMoney(v, currency, locale);

  const aging = data?.aging;
  const share = aging?.overdueShare[currency] ?? null;
  const withBalance = (data?.balances ?? []).filter((r) => r.outstanding[currency] > 0.009);
  const surplus = (data?.balances ?? []).reduce((s, r) => s + r.surplus[currency], 0);
  const docsInCurrency = (data?.docs ?? []).filter((d) => d.currency === currency);

  const tiles: HubKpi[] = [
    {
      id: "outstanding",
      icon: isCustomers ? UserRoundCheck : Handshake,
      tone: "blue",
      label: tfh(locale, "fh.pa.kpi.outstanding"),
      value: m(totals[currency]),
      footer: tfh(locale, "fh.pa.kpi.outstandingFoot"),
    },
    {
      id: "current",
      icon: CalendarCheck,
      tone: "green",
      label: tfh(locale, "fh.pa.kpi.current"),
      value: m(aging?.buckets.find((b) => b.bucket === "not_due")?.amount[currency] ?? 0),
      footer: tfh(locale, "fh.pa.kpi.currentFoot"),
    },
    {
      id: "overdue",
      icon: AlarmClock,
      tone: "orange",
      label: tfh(locale, "fh.pa.kpi.overdue"),
      value: m(aging?.overdue[currency] ?? 0),
      footer: share == null ? tfh(locale, "fh.pa.kpi.overdueFoot") : `${formatShare(share * 100, locale)} ${tfh(locale, "fh.pa.kpi.overdueFoot")}`,
    },
    {
      id: "severe",
      icon: FileWarning,
      tone: "red",
      label: tfh(locale, "fh.pa.kpi.severe"),
      value: m(aging?.buckets.find((b) => b.bucket === "d90_plus")?.amount[currency] ?? 0),
      footer: tfh(locale, "fh.pa.kpi.severeFoot"),
    },
    {
      id: "parties",
      icon: Users,
      tone: "purple",
      label: tfh(locale, isCustomers ? "fh.pa.kpi.parties.customers" : "fh.pa.kpi.parties.suppliers"),
      value: formatCount(withBalance.length, locale),
      footer: `${formatCount(docsInCurrency.length, locale)} ${tfh(locale, "fh.pa.kpi.partiesFoot")}`,
    },
    {
      id: "surplus",
      icon: BadgeDollarSign,
      tone: "green",
      label: tfh(locale, "fh.pa.kpi.surplus"),
      value: m(surplus),
      footer: tfh(locale, "fh.pa.kpi.surplusFoot"),
      valueTone: "neutral",
    },
  ];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.balances ?? [])
      .filter((r) => {
        if (onlyOpen === "open" && r.outstanding.EGP <= 0.009 && r.outstanding.USD <= 0.009 && r.surplus.EGP <= 0.009 && r.surplus.USD <= 0.009) {
          return false;
        }
        if (!q) return true;
        return `${r.code} ${r.nameEn} ${r.nameAr}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.outstanding[currency] - a.outstanding[currency] || a.code.localeCompare(b.code));
  }, [data, query, onlyOpen, currency]);

  const docs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.docs ?? [])
      .filter((d) => (bucketFilter === "all" ? true : d.bucket === bucketFilter))
      .filter((d) => !q || `${d.number} ${d.partyCode} ${d.partyNameEn} ${d.partyNameAr}`.toLowerCase().includes(q))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data, bucketFilter, query]);

  const top = [...withBalance].sort((a, b) => b.outstanding[currency] - a.outstanding[currency]).slice(0, 6);
  const topMax = top[0]?.outstanding[currency] ?? 0;

  function exportCsv() {
    const header = ["code", "nameEn", "nameAr", "billedEgp", "billedUsd", "creditsEgp", "creditsUsd", "settledEgp", "settledUsd", "outstandingEgp", "outstandingUsd", "surplusEgp", "surplusUsd"];
    const lines = [header.join(",")];
    for (const r of rows) {
      lines.push(
        [r.code, r.nameEn, r.nameAr, r.billed.EGP, r.billed.USD, r.credits.EGP, r.credits.USD, r.settled.EGP, r.settled.USD, r.outstanding.EGP, r.outstanding.USD, r.surplus.EGP, r.surplus.USD]
          .map(csvCell)
          .join(","),
      );
    }
    downloadCsv(lines.join("\n"), isCustomers ? "customer-balances.csv" : "supplier-balances.csv");
    toast.push(tfh(locale, "fh.toast.exported"), "success");
  }

  const tableTotals = rows.reduce(
    (t, r) => ({
      billed: t.billed + r.billed[currency],
      credits: t.credits + r.credits[currency],
      settled: t.settled + r.settled[currency],
      outstanding: t.outstanding + r.outstanding[currency],
      surplus: t.surplus + r.surplus[currency],
    }),
    { billed: 0, credits: 0, settled: 0, outstanding: 0, surplus: 0 },
  );

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={isCustomers ? UserRoundCheck : Handshake}
          title={tfh(locale, isCustomers ? "fh.pa.customers.title" : "fh.pa.suppliers.title")}
          subtitle={tfh(locale, isCustomers ? "fh.pa.customers.tagline" : "fh.pa.suppliers.tagline")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrencyChoice} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tfh(locale, "fh.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} title={(rows.length === 0) ? nothingToExportTitle(locale) : undefined}>
                <Download className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tfh(locale, "fh.export")}</span>
              </button>
              <Link
                href={isCustomers ? "/receipts-payments?create=receipt" : "/receipts-payments?create=payment"}
                className={BANNER_BUTTON_CLASS}
              >
                <BadgeDollarSign className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, isCustomers ? "fh.ov.newReceipt" : "fh.ov.newPayment")}</span>
              </Link>
            </>
          }
        />
        <FinanceKpiRow tiles={tiles} />
      </div>

      <FinanceSectionNav />

      <div className="am-ptr-mid-grid am-fh-split-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={tfh(locale, "fh.pa.aging")}
            icon={<Hourglass className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
            action={
              <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {tfh(locale, "fh.aging.asOf")} <span dir="ltr">{formatIsoDate(asOf, locale)}</span>
              </span>
            }
          >
            {aging && aging.total[currency] > 0.004 ? (
              <>
                <AgingBars summary={aging} currency={currency} />
                <div className="grid grid-cols-5 gap-1.5">
                  {aging.buckets.map((b) => (
                    <button
                      key={b.bucket}
                      type="button"
                      onClick={() => setBucketFilter((cur) => (cur === b.bucket ? "all" : b.bucket))}
                      aria-pressed={bucketFilter === b.bucket}
                      className={cn(
                        "am-focus-ring flex min-w-0 flex-col items-center gap-0.5 rounded-[8px] border px-1 py-1.5 am-transition-colors",
                        bucketFilter === b.bucket
                          ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)]"
                          : "border-[var(--am-border-default)] hover:border-[var(--am-blue-700)]",
                      )}
                    >
                      <span className="text-[10.5px] font-bold text-[var(--am-text-secondary)]" dir="ltr">
                        {agingBucketLabel(b.bucket, locale)}
                      </span>
                      <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(b.count, locale)}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <HubEmpty icon={Hourglass} message={tfh(locale, "fh.aging.empty")} compact />
            )}
            <p className="mt-auto text-[11px] text-[var(--am-text-muted)]">
              {tfh(locale, isCustomers ? "fh.pa.ageBasis.customers" : "fh.pa.ageBasis.suppliers")}
            </p>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={tfh(locale, isCustomers ? "fh.pa.top.customers" : "fh.pa.top.suppliers")}
            icon={<Trophy className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            {top.length === 0 ? (
              <HubEmpty icon={Trophy} message={tfh(locale, "fh.pa.topEmpty")} compact />
            ) : (
              <ul className="divide-y divide-[var(--am-border-default)]">
                {top.map((r, i) => (
                  <li key={r.id}>
                    <RecordCardLink href={r.href} label={`${r.code} — ${accountName(r, locale)}`} className="flex flex-col gap-1.5 px-3.5 py-2.5">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                            style={{ background: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length] }}
                            aria-hidden
                          >
                            {accountName(r, locale).trim().charAt(0).toUpperCase()}
                          </span>
                          <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{accountName(r, locale)}</span>
                        </span>
                        <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {m(r.outstanding[currency])}
                        </span>
                      </span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${topMax > 0 ? (r.outstanding[currency] / topMax) * 100 : 0}%`,
                            background: ACCOUNT_COLORS[i % ACCOUNT_COLORS.length],
                          }}
                        />
                      </span>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            )}
          </DashboardCard>
        </div>
      </div>

      <div className="relative z-[1]">
        <BalancesTable
          kind={kind}
          rows={rows}
          currency={currency}
          totals={tableTotals}
          mounted={Boolean(data)}
          empty={(data?.balances.length ?? 0) === 0}
          header={
            <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
              <HubSearch value={query} onChange={setQuery} placeholder={tfh(locale, "fh.search")} />
              <Segmented
                value={onlyOpen}
                onChange={setOnlyOpen}
                ariaLabel={tfh(locale, "fh.pa.table")}
                options={[
                  { id: "open", label: tfh(locale, "fh.pa.col.outstanding") },
                  { id: "all", label: tfh(locale, "fh.status.all") },
                ]}
              />
            </div>
          }
        />
      </div>

      <div className="relative z-[1]">
        <DashboardCard
          title={tfh(locale, "fh.pa.agingTable")}
          icon={<Hourglass className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <Segmented
              size="sm"
              value={bucketFilter}
              onChange={setBucketFilter}
              ariaLabel={tfh(locale, "fh.pa.col.bucket")}
              options={[
                { id: "all", label: tfh(locale, "fh.status.all") },
                ...AGING_BUCKETS.map((b) => ({ id: b, label: agingBucketLabel(b, locale) })),
              ]}
            />
          }
        >
          {docs.length === 0 ? (
            <HubEmpty icon={Hourglass} message={tfh(locale, "fh.pa.agingEmpty")} compact />
          ) : (
            <div className="overflow-x-auto">
              <table className="am-table w-full min-w-[640px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tfh(locale, "fh.pa.col.doc")}</th>
                    <th className={HUB_TH}>{tfh(locale, isCustomers ? "fh.pa.col.party.customers" : "fh.pa.col.party.suppliers")}</th>
                    <th className={HUB_TH}>{tfh(locale, isCustomers ? "fh.pa.col.date.customers" : "fh.pa.col.date.suppliers")}</th>
                    <th className={HUB_TH}>{tfh(locale, "fh.pa.col.bucket")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.pa.col.outstanding")}</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((d) => (
                    <RecordTableRow key={d.id}>
                      <td className={cn(HUB_TD, "relative font-mono")} dir="ltr">
                        <StretchedRecordLink href={d.href} label={d.number} className="font-bold text-[var(--am-blue-700)]">
                          {d.number}
                        </StretchedRecordLink>
                      </td>
                      <td className={cn(HUB_TD, "max-w-[16rem] truncate")}>{locale === "ar" ? d.partyNameAr || d.partyNameEn : d.partyNameEn || d.partyNameAr}</td>
                      <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                        {formatIsoDate(d.date, locale)}
                      </td>
                      <td className={HUB_TD}>
                        <StatusBadge tone={BUCKET_TONE[d.bucket]} label={agingBucketLabel(d.bucket, locale)} />
                      </td>
                      <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                        {formatMoney(d.amount, d.currency, locale)}
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>
      </div>

      {isCustomers ? <p className="relative z-[1] text-[11px] text-[var(--am-text-muted)]">{tfh(locale, "fh.pa.surplusNote")}</p> : null}

      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} size="md" title={tfh(locale, "fh.importTitle")}>
        <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">{tfh(locale, "fh.importUnavailable")}</p>
      </ModalDialog>
    </FinanceHome>
  );
}

function BalancesTable({
  kind,
  rows,
  currency,
  totals,
  header,
  mounted,
  empty,
}: {
  kind: PartyKind;
  rows: PartyBalance[];
  currency: Currency;
  totals: { billed: number; credits: number; settled: number; outstanding: number; surplus: number };
  header: React.ReactNode;
  mounted: boolean;
  empty: boolean;
}) {
  const { locale } = useLocale();
  const isCustomers = kind === "customers";
  const m = (v: number) => formatMoney(v, currency, locale);
  return (
    <DashboardCard
      title={tfh(locale, "fh.pa.table")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={header}
    >
      {!mounted ? (
        <div className="min-h-[8rem]" aria-hidden />
      ) : empty ? (
        <HubEmpty icon={Users} message={tfh(locale, "fh.pa.empty")} />
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tfh(locale, "fh.noMatch")}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[760px] text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tfh(locale, isCustomers ? "fh.pa.col.party.customers" : "fh.pa.col.party.suppliers")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.pa.col.billed")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.pa.col.credits")}</th>
                  <th className={cn(HUB_TH, "text-end")}>
                    {tfh(locale, isCustomers ? "fh.pa.col.settled.customers" : "fh.pa.col.settled.suppliers")}
                  </th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.pa.col.outstanding")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.pa.col.surplus")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <RecordTableRow key={r.id}>
                    <td className={cn(HUB_TD, "relative")}>
                      <StretchedRecordLink href={r.href} label={`${tfh(locale, "fh.pa.statement")} — ${accountName(r, locale)}`}>
                        <span className="block truncate font-bold text-[var(--am-text-primary)]">{accountName(r, locale)}</span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {r.code}
                        </span>
                      </StretchedRecordLink>
                    </td>
                    <td className={HUB_NUM} dir="ltr">
                      {m(r.billed[currency])}
                    </td>
                    <td className={HUB_NUM} dir="ltr">
                      {m(r.credits[currency])}
                    </td>
                    <td className={cn(HUB_NUM, "text-[var(--am-success-600)]")} dir="ltr">
                      {m(r.settled[currency])}
                    </td>
                    <td
                      className={cn(HUB_NUM, "font-extrabold", r.outstanding[currency] > 0.009 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")}
                      dir="ltr"
                    >
                      {m(r.outstanding[currency])}
                    </td>
                    <td className={cn(HUB_NUM, r.surplus[currency] > 0.009 ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                      {m(r.surplus[currency])}
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
              <tfoot>
                <tr className={HUB_TFOOT_ROW}>
                  <td className={HUB_TD}>{tfh(locale, "fh.total")}</td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(totals.billed)}
                  </td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(totals.credits)}
                  </td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(totals.settled)}
                  </td>
                  <td className={cn(HUB_NUM, "text-[var(--am-blue-700)]")} dir="ltr">
                    {m(totals.outstanding)}
                  </td>
                  <td className={HUB_NUM} dir="ltr">
                    {m(totals.surplus)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {rows.map((r) => (
              <li key={r.id}>
                <RecordCardLink href={r.href} label={accountName(r, locale)} className="px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-bold">{accountName(r, locale)}</span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.code}
                      </span>
                    </span>
                    <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {m(r.outstanding[currency])}
                    </span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <dt className="text-[var(--am-text-muted)]">{tfh(locale, "fh.pa.col.billed")}</dt>
                      <dd className="font-bold tabular-nums" dir="ltr">
                        {m(r.billed[currency])}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--am-text-muted)]">
                        {tfh(locale, isCustomers ? "fh.pa.col.settled.customers" : "fh.pa.col.settled.suppliers")}
                      </dt>
                      <dd className="font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                        {m(r.settled[currency])}
                      </dd>
                    </div>
                  </dl>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

export function PartyAccountsWorkspace({ kind }: { kind: PartyKind }) {
  return (
    <ToastProvider>
      <Workspace kind={kind} />
    </ToastProvider>
  );
}
