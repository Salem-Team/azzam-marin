"use client";

import { useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, BookOpenText, Download, FileStack, ReceiptText } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  csvCell,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_INPUT,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubSearch,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { journalTypeLabel, tdj } from "@/i18n/daily-journal";
import { nothingToExportTitle } from "@/i18n/ui-reasons";
import { useCheques } from "@/lib/cheques-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { buildDailyJournal, JOURNAL_DOC_TYPES, type JournalDocType, type JournalRow, type JournalTypeTotal } from "@/lib/daily-journal";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { useExpenses } from "@/lib/expenses-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact, formatTime } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseReturns } from "@/lib/purchase-returns-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { useTreasuryTransfers } from "@/lib/treasury-transfers-store";
import { useStockPermits } from "@/lib/stock-permits-store";
import { useTreasuryVouchers } from "@/lib/treasury-vouchers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

function amountText(r: Pick<JournalRow, "amount" | "currency" | "qty">, locale: Locale): string {
  if (r.amount != null && r.currency) return formatMoneyExact(r.amount, r.currency, locale);
  if (r.qty != null) return tdj(locale, "dj.units", { n: formatCount(r.qty, locale) });
  return "—";
}

function pairText(usd: number, egp: number, locale: Locale): string {
  const parts: string[] = [];
  if (usd) parts.push(formatMoneyExact(usd, "USD", locale));
  if (egp) parts.push(formatMoneyExact(egp, "EGP", locale));
  return parts.length ? parts.join(" · ") : "—";
}

function sum(totals: readonly JournalTypeTotal[], types: readonly JournalDocType[]) {
  let usd = 0;
  let egp = 0;
  for (const t of totals) {
    if (!types.includes(t.type)) continue;
    usd += t.usd;
    egp += t.egp;
  }
  return { usd: Math.round(usd * 100) / 100, egp: Math.round(egp * 100) / 100 };
}

export function DailyJournalWorkspace() {
  // Render reads many module stores — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const mounted = useClientMounted();
  useSalesInvoices();
  useSalesReturns();
  usePurchaseInvoices();
  usePurchaseReturns();
  useReceiptsPayments();
  useExpenses();
  useTreasuryVouchers();
  useSettlementDiscounts();
  useTreasuryTransfers();
  useStockPermits();
  useCheques();
  useClientActivity();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("today"));
  const [type, setType] = useState<JournalDocType | "">("");
  const [q, setQ] = useState("");
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const journal = mounted ? buildDailyJournal(from, to) : { rows: [], totals: [], count: 0 };
  const needle = q.trim().toLowerCase();
  const rows = journal.rows.filter(
    (r) =>
      (!type || r.type === type) &&
      (!needle || [r.number, r.partyEn, r.partyAr, r.userEn, r.userAr].some((v) => v.toLowerCase().includes(needle))),
  );
  const sales = sum(journal.totals, ["sales_invoice"]);
  const moneyIn = sum(journal.totals, ["receipt", "deposit"]);
  const moneyOut = sum(journal.totals, ["payment", "expense", "withdrawal"]);

  const tiles: HubKpi[] = [
    { id: "docs", icon: FileStack, tone: "blue", label: tdj(locale, "dj.kpi.docs"), value: formatCount(journal.count, locale), footer: tdj(locale, "dj.kpi.docsFoot"), valueTone: "neutral" },
    { id: "sales", icon: ReceiptText, tone: "green", label: tdj(locale, "dj.kpi.sales"), value: pairText(sales.usd, sales.egp, locale), footer: journalTypeLabel(locale, "sales_invoice"), valueTone: "neutral" },
    { id: "in", icon: ArrowDownToLine, tone: "purple", label: tdj(locale, "dj.kpi.in"), value: pairText(moneyIn.usd, moneyIn.egp, locale), footer: tdj(locale, "dj.kpi.inFoot"), valueTone: "neutral" },
    { id: "out", icon: ArrowUpFromLine, tone: "orange", label: tdj(locale, "dj.kpi.out"), value: pairText(moneyOut.usd, moneyOut.egp, locale), footer: tdj(locale, "dj.kpi.outFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    const head = [tdj(locale, "dj.col.time"), tdj(locale, "dj.col.type"), tdj(locale, "dj.col.number"), tdj(locale, "dj.col.party"), tdj(locale, "dj.col.amount"), "Currency", tdj(locale, "dj.col.user")];
    const lines = rows.map((r) =>
      [formatDateTime(r.at, locale), journalTypeLabel(locale, r.type), r.number, locale === "ar" ? r.partyAr : r.partyEn, r.amount ?? r.qty ?? "", r.currency ?? "", locale === "ar" ? r.userAr : r.userEn].map(csvCell).join(","),
    );
    downloadCsv([head.map(csvCell).join(","), ...lines].join("\n"), `daily-journal-${from}_${to}.csv`);
  }

  const user = (r: JournalRow) => (locale === "ar" ? r.userAr : r.userEn) || "—";
  const partyOf = (r: JournalRow) => (locale === "ar" ? r.partyAr : r.partyEn) || "—";
  const multiDay = from !== to;

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={BookOpenText}
          title={tdj(locale, "dj.title")}
          subtitle={tdj(locale, "dj.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} title={rows.length === 0 ? nothingToExportTitle(locale) : undefined} aria-label={tdj(locale, "dj.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tdj(locale, "dj.export")}</span>
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <DashboardCard title={tdj(locale, "dj.byType")} icon={<FileStack className="size-3.5" aria-hidden />} headerTone="plain" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
            {journal.totals.length === 0 ? (
              <p className="px-3.5 py-4 text-[12.5px] text-[var(--am-text-muted)]">{tdj(locale, "dj.empty")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)]">
                {journal.totals.map((t) => (
                  <li key={t.type}>
                    <button
                      type="button"
                      onClick={() => setType(type === t.type ? "" : t.type)}
                      aria-pressed={type === t.type}
                      className={cn(
                        "am-focus-ring flex w-full items-start justify-between gap-2 px-3.5 py-2.5 text-start am-transition-colors hover:bg-[var(--am-surface-page)]",
                        type === t.type && "bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{journalTypeLabel(locale, t.type)}</span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">
                          {tdj(locale, "dj.col.count")}: {formatCount(t.count, locale)}
                        </span>
                      </span>
                      <span className="shrink-0 text-end text-[12px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {t.type === "stock" ? tdj(locale, "dj.units", { n: formatCount(t.qty, locale) }) : pairText(t.usd, t.egp, locale)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DashboardCard>
          <DashboardCard
            title={tdj(locale, "dj.entries")}
            icon={<BookOpenText className="size-3.5" aria-hidden />}
            headerTone="plain"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            action={<span className="text-[11.5px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(rows.length, locale)}</span>}
          >
            <div className="flex flex-col gap-2 border-b border-[var(--am-border-default)] px-3.5 py-2.5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <HubSearch value={q} onChange={setQ} placeholder={tdj(locale, "dj.search")} />
              </div>
              <select aria-label={tdj(locale, "dj.type")} className={cn(HUB_INPUT, "sm:w-56")} value={type} onChange={(e) => setType(e.target.value as JournalDocType | "")}>
                <option value="">{tdj(locale, "dj.allTypes")}</option>
                {JOURNAL_DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {journalTypeLabel(locale, t)}
                  </option>
                ))}
              </select>
            </div>
            {rows.length === 0 ? (
              <HubEmpty icon={BookOpenText} message={tdj(locale, "dj.empty")} />
            ) : (
              <>
                <div className="hidden min-w-0 overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] text-[12.5px]">
                    <thead className={HUB_THEAD}>
                      <tr>
                        <th className={HUB_TH}>{tdj(locale, "dj.col.time")}</th>
                        <th className={HUB_TH}>{tdj(locale, "dj.col.type")}</th>
                        <th className={HUB_TH}>{tdj(locale, "dj.col.number")}</th>
                        <th className={HUB_TH}>{tdj(locale, "dj.col.party")}</th>
                        <th className={cn(HUB_TH, "text-end")}>{tdj(locale, "dj.col.amount")}</th>
                        <th className={HUB_TH}>{tdj(locale, "dj.col.user")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <RecordTableRow key={r.key}>
                          <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                            {multiDay ? formatDateTime(r.at, locale) : formatTime(r.at, locale)}
                          </td>
                          <td className={cn(HUB_TD, "whitespace-nowrap font-semibold text-[var(--am-text-primary)]")}>{journalTypeLabel(locale, r.type)}</td>
                          <td className={HUB_TD}>
                            <StretchedRecordLink href={r.href} label={r.number} className="font-mono font-bold text-[var(--am-blue-700)]">
                              <span dir="ltr">{r.number}</span>
                            </StretchedRecordLink>
                          </td>
                          <td className={cn(HUB_TD, "max-w-[16rem] truncate")} dir="auto">
                            {partyOf(r)}
                          </td>
                          <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                            {amountText(r, locale)}
                          </td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{user(r)}</td>
                        </RecordTableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                  {rows.map((r) => (
                    <li key={r.key}>
                      <RecordCardLink href={r.href} label={r.number} className="flex flex-col gap-1 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{journalTypeLabel(locale, r.type)}</span>
                          <span className="text-[12.5px] font-bold tabular-nums" dir="ltr">
                            {amountText(r, locale)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--am-text-muted)]">
                          <span className="font-mono text-[var(--am-blue-700)]" dir="ltr">
                            {r.number}
                          </span>
                          <span dir="ltr">{multiDay ? formatIsoDate(r.date, locale) : formatDateTime(r.at, locale)}</span>
                        </div>
                        <p className="truncate text-[11.5px] text-[var(--am-text-secondary)]" dir="auto">
                          {partyOf(r)} · {user(r)}
                        </p>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DashboardCard>
        </div>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tdj(locale, "dj.honesty")}</p>
      </div>
    </FinanceHome>
  );
}
