"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Download, FileClock, Scale } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  CurrencySwitch,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubSearch,
  Segmented,
  accountName,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { FlowClassBadge } from "@/components/reports/financial/fin-shared";
import { TreasuryVoucherFormDialog } from "@/components/treasury-vouchers/treasury-voucher-form-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ttv, type TreasuryVouchersKey } from "@/i18n/treasury-vouchers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { treasuryVoucherDetailsHref } from "@/lib/record-routes";
import {
  exportTreasuryVouchersCsv,
  treasuryVoucherClassification,
  useTreasuryVouchers,
} from "@/lib/treasury-vouchers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { TreasuryVoucherDirection, TreasuryVoucherRecord } from "@/types/treasury-voucher";

type DirFilter = "all" | TreasuryVoucherDirection;

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const vouchers = useTreasuryVouchers();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisMonth"));
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [dir, setDir] = useState<DirFilter>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<TreasuryVoucherDirection | null>(null);

  const clsLabel = (v: TreasuryVoucherRecord) => ttv(locale, `tv.cls.${v.classification}` as TreasuryVouchersKey);
  const account = (v: TreasuryVoucherRecord) => {
    const a = v.cashboxId ? cashboxes.find((c) => c.id === v.cashboxId) : banks.find((b) => b.id === v.bankAccountId);
    return a ? accountName(a, locale) : (v.cashboxId ?? v.bankAccountId ?? "—");
  };

  const inPeriod = mounted ? vouchers.filter((v) => isoDateInRange(v.documentDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((v) => (dir === "all" ? true : v.direction === dir))
    .filter((v) => !q || [v.number, clsLabel(v), v.counterparty, account(v), v.notes].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number));

  const posted = inPeriod.filter((v) => v.status === "posted" && v.currency === currency);
  const deposits = posted.filter((v) => v.direction === "deposit").reduce((s, v) => s + v.amount, 0);
  const withdrawals = posted.filter((v) => v.direction === "withdrawal").reduce((s, v) => s + v.amount, 0);
  const net = deposits - withdrawals;
  const drafts = inPeriod.filter((v) => v.status === "draft").length;
  const m = (x: number) => formatMoney(x, currency, locale);

  const tiles: HubKpi[] = [
    { id: "dep", icon: ArrowDownLeft, tone: "green", label: ttv(locale, "tv.kpi.deposits"), value: m(deposits), footer: ttv(locale, "tv.kpi.depositsFoot"), valueTone: "neutral" },
    { id: "wdr", icon: ArrowUpRight, tone: "orange", label: ttv(locale, "tv.kpi.withdrawals"), value: m(withdrawals), footer: ttv(locale, "tv.kpi.withdrawalsFoot"), valueTone: "neutral" },
    { id: "net", icon: Scale, tone: net < 0 ? "red" : "blue", label: ttv(locale, "tv.kpi.net"), value: m(net), footer: ttv(locale, "tv.kpi.netFoot"), href: "/reports/financial" },
    { id: "drafts", icon: FileClock, tone: "purple", label: ttv(locale, "tv.kpi.drafts"), value: formatCount(drafts, locale), footer: ttv(locale, "tv.kpi.draftsFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    downloadCsv(exportTreasuryVouchersCsv(rows), `treasury-vouchers-${todayIsoDate()}.csv`);
    toast.push(ttv(locale, "tv.exported"), "success");
  }

  const dirOptions: { id: DirFilter; label: string }[] = [
    { id: "all", label: ttv(locale, "tv.all") },
    { id: "deposit", label: ttv(locale, "tv.dir.deposit") },
    { id: "withdrawal", label: ttv(locale, "tv.dir.withdrawal") },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={ArrowLeftRight}
          title={ttv(locale, "tv.title")}
          subtitle={ttv(locale, "tv.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={rows.length === 0}
                aria-label={ttv(locale, "tv.export")}
                title={ttv(locale, "tv.export")}
              >
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{ttv(locale, "tv.export")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setCreating("withdrawal")}>
                <ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden />
                {ttv(locale, "tv.addWithdrawal")}
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreating("deposit")}>
                <ArrowDownLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                {ttv(locale, "tv.addDeposit")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        <DashboardCard
          title={ttv(locale, "tv.table.title")}
          icon={<ArrowLeftRight className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented value={dir} onChange={setDir} options={dirOptions} ariaLabel={ttv(locale, "tv.col.direction")} size="sm" />
              <HubSearch value={query} onChange={setQuery} placeholder={ttv(locale, "tv.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={ArrowLeftRight}
              message={ttv(locale, "tv.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setCreating("deposit")}>
                  <ArrowDownLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                  {ttv(locale, "tv.addDeposit")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[860px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.number")}</th>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.date")}</th>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.classification")}</th>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.flowClass")}</th>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.account")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{ttv(locale, "tv.col.amount")}</th>
                      <th className={HUB_TH}>{ttv(locale, "tv.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((v) => {
                      const flow = treasuryVoucherClassification(v.classification)?.flowClass;
                      return (
                        <RecordTableRow key={v.id}>
                          <td className={HUB_TD}>
                            <StretchedRecordLink
                              href={treasuryVoucherDetailsHref(v.id)}
                              label={`${v.number} — ${clsLabel(v)}`}
                              className="font-mono font-bold text-[var(--am-blue-700)]"
                            >
                              <span dir="ltr">{v.number}</span>
                            </StretchedRecordLink>
                          </td>
                          <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                            {formatIsoDate(v.documentDate, locale)}
                          </td>
                          <td className={HUB_TD}>
                            <span className="font-semibold text-[var(--am-text-primary)]">{clsLabel(v)}</span>
                            {v.counterparty ? (
                              <span className="block text-[11.5px] text-[var(--am-text-secondary)]">{v.counterparty}</span>
                            ) : null}
                          </td>
                          <td className={HUB_TD}>{flow ? <FlowClassBadge flowClass={flow} /> : "—"}</td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{account(v)}</td>
                          <td
                            className={cn(
                              HUB_NUM,
                              "font-bold",
                              v.direction === "deposit" ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
                              v.status === "void" && "line-through opacity-60",
                            )}
                            dir="ltr"
                          >
                            {v.direction === "deposit" ? "+" : "−"}
                            {formatMoneyExact(v.amount, v.currency, locale)}
                          </td>
                          <td className={HUB_TD}>
                            <StatusBadge tone={STATUS_TONE[v.status]} label={ttv(locale, `tv.status.${v.status}`)} />
                          </td>
                        </RecordTableRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((v) => (
                  <li key={v.id}>
                    <RecordCardLink href={treasuryVoucherDetailsHref(v.id)} label={`${v.number} — ${clsLabel(v)}`} className="flex flex-col gap-1 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {v.number}
                        </span>
                        <StatusBadge tone={STATUS_TONE[v.status]} label={ttv(locale, `tv.status.${v.status}`)} />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{clsLabel(v)}</span>
                        <span
                          className={cn(
                            "shrink-0 text-[12.5px] font-bold tabular-nums",
                            v.direction === "deposit" ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
                          )}
                          dir="ltr"
                        >
                          {v.direction === "deposit" ? "+" : "−"}
                          {formatMoneyExact(v.amount, v.currency, locale)}
                        </span>
                      </div>
                      <p className="flex flex-wrap gap-x-2 text-[11.5px] text-[var(--am-text-secondary)]">
                        <span>{account(v)}</span>
                        <span aria-hidden>·</span>
                        <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{ttv(locale, "tv.honesty")}</p>
      </div>
      <TreasuryVoucherFormDialog
        open={creating != null}
        direction={creating ?? "deposit"}
        onClose={() => setCreating(null)}
      />
    </FinanceHome>
  );
}

export function TreasuryVouchersWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
