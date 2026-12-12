"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  Download,
  FileClock,
  HandCoins,
  Layers,
  PieChart,
  Plus,
  Receipt,
  Tags,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ExpenseFormDialog } from "@/components/expenses/expense-form-dialog";
import { ExpenseTypesDialog } from "@/components/expenses/expense-types-dialog";
import {
  accountName,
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
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tex } from "@/i18n/expenses-hub";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { exportExpensesCsv, useExpenses, useExpenseTypes } from "@/lib/expenses-store";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact, formatShare } from "@/lib/format";
import { buildProfitReport } from "@/lib/profit-reports-hub";
import { expenseDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ExpenseRecord, ExpenseStatus } from "@/types/expense";

type StatusFilter = "all" | ExpenseStatus;

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function ExpensesInner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const expenses = useExpenses();
  const types = useExpenseTypes();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  useSalesInvoices();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisMonth"));
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [typesOpen, setTypesOpen] = useState(false);

  const typeName = useMemo(() => {
    const map = new Map(types.map((t) => [t.id, t]));
    return (id: string) => {
      const t = map.get(id);
      return t ? (locale === "ar" ? t.nameAr : t.nameEn) : "—";
    };
  }, [types, locale]);

  const accountLabel = (e: ExpenseRecord) => {
    const acc = e.cashboxId ? cashboxes.find((c) => c.id === e.cashboxId) : banks.find((b) => b.id === e.bankAccountId);
    return acc ? accountName(acc, locale) : "—";
  };

  const inPeriod = mounted ? expenses.filter((e) => isoDateInRange(e.documentDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((e) => (status === "all" ? true : e.status === status))
    .filter((e) => {
      if (!q) return true;
      const t = types.find((x) => x.id === e.expenseTypeId);
      return [e.number, e.payee, e.notes, t?.nameEn ?? "", t?.nameAr ?? ""].some((s) => s.toLowerCase().includes(q));
    })
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number));

  const posted = inPeriod.filter((e) => e.status === "posted" && e.currency === currency);
  const total = posted.reduce((s, e) => s + e.amount, 0);
  const drafts = inPeriod.filter((e) => e.status === "draft").length;

  const byTypeMap = new Map<string, { id: string; amount: number; count: number }>();
  for (const e of posted) {
    const row = byTypeMap.get(e.expenseTypeId) ?? { id: e.expenseTypeId, amount: 0, count: 0 };
    row.amount += e.amount;
    row.count += 1;
    byTypeMap.set(e.expenseTypeId, row);
  }
  const byType = [...byTypeMap.values()].sort((a, b) => b.amount - a.amount);
  const top = byType[0];

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const net = mounted ? buildProfitReport({ from, to, currency }).net : null;

  const m = (x: number) => formatMoney(x, currency, locale);
  const tiles: HubKpi[] = [
    {
      id: "total",
      icon: HandCoins,
      tone: "orange",
      label: tex(locale, "ex.kpi.total"),
      value: m(total),
      footer: tex(locale, "ex.kpi.totalFoot"),
      valueTone: "neutral",
    },
    {
      id: "count",
      icon: Receipt,
      tone: "blue",
      label: tex(locale, "ex.kpi.count"),
      value: formatCount(posted.length, locale),
      footer: tex(locale, "ex.kpi.countFoot"),
      valueTone: "neutral",
    },
    {
      id: "top",
      icon: PieChart,
      tone: "purple",
      label: tex(locale, "ex.kpi.top"),
      value: top ? typeName(top.id) : "—",
      footer: top ? <span dir="ltr">{m(top.amount)}</span> : undefined,
      valueTone: "neutral",
    },
    {
      id: "drafts",
      icon: FileClock,
      tone: "orange",
      label: tex(locale, "ex.kpi.drafts"),
      value: formatCount(drafts, locale),
      footer: tex(locale, "ex.kpi.draftsFoot"),
      valueTone: "neutral",
    },
    {
      id: "net",
      icon: Banknote,
      tone: net?.available && net.netProfit < 0 ? "red" : "green",
      label: tex(locale, "ex.kpi.net"),
      value: net?.available ? m(net.netProfit) : "—",
      footer: net?.available ? tex(locale, "ex.kpi.netFoot") : tex(locale, "ex.kpi.netNa"),
      href: "/reports/profit",
    },
  ];

  function exportCsv() {
    downloadCsv(exportExpensesCsv(rows), `expenses-${todayIsoDate()}.csv`);
    toast.push(tex(locale, "ex.exported"), "success");
  }

  const statusOptions: { id: StatusFilter; label: string }[] = [
    { id: "all", label: tex(locale, "ex.all") },
    { id: "posted", label: tex(locale, "ex.status.posted") },
    { id: "draft", label: tex(locale, "ex.status.draft") },
    { id: "void", label: tex(locale, "ex.status.void") },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={HandCoins}
          title={tex(locale, "ex.title")}
          subtitle={tex(locale, "ex.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => setTypesOpen(true)}
                aria-label={tex(locale, "ex.types")}
                title={tex(locale, "ex.types")}
              >
                <Tags className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tex(locale, "ex.types")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={rows.length === 0}
                aria-label={tex(locale, "ex.export")}
                title={tex(locale, "ex.export")}
              >
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tex(locale, "ex.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden />
                {tex(locale, "ex.add")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        <DashboardCard
          title={tex(locale, "ex.byType.title")}
          icon={<Layers className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-3"
        >
          {byType.length === 0 ? (
            <HubEmpty icon={PieChart} message={tex(locale, "ex.empty")} compact />
          ) : (
            <ul className={cn("grid grid-cols-1 gap-x-6 gap-y-2.5", byType.length > 1 && "md:grid-cols-2")} role="list">
              {byType.map((r) => {
                const share = total > 0 ? (r.amount / total) * 100 : 0;
                return (
                  <li key={r.id} className="flex min-w-0 flex-col gap-1">
                    <div className="flex min-w-0 items-baseline justify-between gap-2 text-[12.5px]">
                      <span className="min-w-0 truncate font-semibold text-[var(--am-text-primary)]">{typeName(r.id)}</span>
                      <span className="inline-flex shrink-0 items-baseline gap-1.5 tabular-nums text-[var(--am-text-secondary)]">
                        <span dir="ltr" className="font-semibold text-[var(--am-text-primary)]">{m(r.amount)}</span>
                        <span dir="ltr" className="text-[11.5px]">{formatShare(Math.round(share * 10) / 10, locale)}</span>
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                      <span className="block h-full rounded-full bg-[var(--am-chart-warning)]" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DashboardCard>

        <DashboardCard
          title={tex(locale, "ex.table.title")}
          icon={<Receipt className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented value={status} onChange={setStatus} options={statusOptions} ariaLabel={tex(locale, "ex.col.status")} size="sm" />
              <HubSearch value={query} onChange={setQuery} placeholder={tex(locale, "ex.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={HandCoins}
              message={tex(locale, "ex.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setFormOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  {tex(locale, "ex.emptyCta")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[720px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{tex(locale, "ex.col.number")}</th>
                      <th className={HUB_TH}>{tex(locale, "ex.col.date")}</th>
                      <th className={HUB_TH}>{tex(locale, "ex.col.type")}</th>
                      <th className={HUB_TH}>{tex(locale, "ex.col.payee")}</th>
                      <th className={HUB_TH}>{tex(locale, "ex.col.account")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tex(locale, "ex.col.amount")}</th>
                      <th className={HUB_TH}>{tex(locale, "ex.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((e) => (
                      <RecordTableRow key={e.id}>
                        <td className={HUB_TD}>
                          <StretchedRecordLink
                            href={expenseDetailsHref(e.id)}
                            label={`${e.number} — ${typeName(e.expenseTypeId)}`}
                            className="font-mono font-bold text-[var(--am-blue-700)]"
                          >
                            <span dir="ltr">{e.number}</span>
                          </StretchedRecordLink>
                        </td>
                        <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                          {formatIsoDate(e.documentDate, locale)}
                        </td>
                        <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{typeName(e.expenseTypeId)}</td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{e.payee || "—"}</td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{accountLabel(e)}</td>
                        <td className={cn(HUB_NUM, "font-bold", e.status === "void" && "line-through opacity-60")} dir="ltr">
                          {formatMoneyExact(e.amount, e.currency, locale)}
                        </td>
                        <td className={HUB_TD}>
                          <StatusBadge tone={STATUS_TONE[e.status]} label={tex(locale, `ex.status.${e.status}`)} />
                        </td>
                      </RecordTableRow>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((e) => (
                  <li key={e.id}>
                    <RecordCardLink
                      href={expenseDetailsHref(e.id)}
                      label={`${e.number} — ${typeName(e.expenseTypeId)}`}
                      className="flex flex-col gap-1 px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {e.number}
                        </span>
                        <StatusBadge tone={STATUS_TONE[e.status]} label={tex(locale, `ex.status.${e.status}`)} />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{typeName(e.expenseTypeId)}</span>
                        <span className="shrink-0 text-[12.5px] font-bold tabular-nums" dir="ltr">
                          {formatMoneyExact(e.amount, e.currency, locale)}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        {formatIsoDate(e.documentDate, locale)}
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tex(locale, "ex.honesty")}</p>
      </div>
      <ExpenseFormDialog open={formOpen} onClose={() => setFormOpen(false)} />
      <ExpenseTypesDialog open={typesOpen} onClose={() => setTypesOpen(false)} />
    </FinanceHome>
  );
}

export function ExpensesWorkspace() {
  return (
    <ToastProvider>
      <ExpensesInner />
    </ToastProvider>
  );
}
