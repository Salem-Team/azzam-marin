"use client";

import { useState } from "react";
import { ArrowRightLeft, Download, Gauge, Repeat } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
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
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { treasuryAccountLabel } from "@/components/treasury-transfers/treasury-account-label";
import { TreasuryTransferFormDialog } from "@/components/treasury-transfers/treasury-transfer-form-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ttt } from "@/i18n/treasury-transfers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { treasuryTransferDetailsHref } from "@/lib/record-routes";
import { exportTreasuryTransfersCsv, isConversion, useTreasuryTransfers } from "@/lib/treasury-transfers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

type KindFilter = "all" | "transfer" | "conversion";
const STATUS_TONE = { posted: "approved", void: "out" } as const;

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const transfers = useTreasuryTransfers();
  useCashboxes();
  useBankAccounts();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisMonth"));
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const label = (k: "cashbox" | "bank", id: string) => treasuryAccountLabel(k, id, locale);
  const inPeriod = mounted ? transfers.filter((t) => isoDateInRange(t.documentDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((t) => (kind === "all" ? true : kind === "conversion" ? isConversion(t) : !isConversion(t)))
    .filter((t) => !q || [t.number, label(t.fromKind, t.fromId), label(t.toKind, t.toId), t.notes].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number));

  const posted = inPeriod.filter((t) => t.status === "posted");
  const toUsd = posted.filter((t) => t.fromCurrency === "EGP" && t.toCurrency === "USD");
  const toEgp = posted.filter((t) => t.fromCurrency === "USD" && t.toCurrency === "EGP");
  const sum = (list: typeof posted, f: (t: (typeof posted)[number]) => number) => list.reduce((s, t) => s + f(t), 0);
  const conv = [...toUsd, ...toEgp];
  const usdSide = sum(toUsd, (t) => t.amountIn) + sum(toEgp, (t) => t.amountOut);
  const egpSide = sum(toUsd, (t) => t.amountOut) + sum(toEgp, (t) => t.amountIn);
  const avgRate = usdSide > 0 ? egpSide / usdSide : null;

  const tiles: HubKpi[] = [
    { id: "count", icon: Repeat, tone: "blue", label: ttt(locale, "tt.kpi.count"), value: formatCount(posted.length, locale), footer: ttt(locale, "tt.kpi.countFoot"), valueTone: "neutral" },
    { id: "toUsd", icon: ArrowRightLeft, tone: "green", label: ttt(locale, "tt.kpi.toUsd"), value: formatMoney(sum(toUsd, (t) => t.amountOut), "EGP", locale), footer: ttt(locale, "tt.kpi.toUsdFoot", { amt: formatMoney(sum(toUsd, (t) => t.amountIn), "USD", locale) }), valueTone: "neutral" },
    { id: "toEgp", icon: ArrowRightLeft, tone: "orange", label: ttt(locale, "tt.kpi.toEgp"), value: formatMoney(sum(toEgp, (t) => t.amountOut), "USD", locale), footer: ttt(locale, "tt.kpi.toEgpFoot", { amt: formatMoney(sum(toEgp, (t) => t.amountIn), "EGP", locale) }), valueTone: "neutral" },
    { id: "rate", icon: Gauge, tone: "purple", label: ttt(locale, "tt.kpi.rate"), value: avgRate != null && conv.length > 0 ? formatCount(Math.round(avgRate * 100) / 100, locale) : "—", footer: ttt(locale, "tt.kpi.rateFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    downloadCsv(exportTreasuryTransfersCsv(rows, label), `treasury-transfers-${todayIsoDate()}.csv`);
    toast.push(ttt(locale, "tt.exported"), "success");
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Repeat}
          title={ttt(locale, "tt.title")}
          subtitle={ttt(locale, "tt.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} aria-label={ttt(locale, "tt.export")} title={ttt(locale, "tt.export")}>
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{ttt(locale, "tt.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreating(true)}>
                <ArrowRightLeft className="size-4" aria-hidden />
                {ttt(locale, "tt.add")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <DashboardCard
          title={ttt(locale, "tt.table.title")}
          icon={<Repeat className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={kind}
                onChange={setKind}
                size="sm"
                ariaLabel={ttt(locale, "tt.kind.transfer")}
                options={[
                  { id: "all", label: ttt(locale, "tt.all") },
                  { id: "transfer", label: ttt(locale, "tt.kind.transfer") },
                  { id: "conversion", label: ttt(locale, "tt.kind.conversion") },
                ]}
              />
              <HubSearch value={query} onChange={setQuery} placeholder={ttt(locale, "tt.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={Repeat}
              message={ttt(locale, "tt.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setCreating(true)}>
                  <ArrowRightLeft className="size-4" aria-hidden />
                  {ttt(locale, "tt.add")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[900px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{ttt(locale, "tt.col.number")}</th>
                      <th className={HUB_TH}>{ttt(locale, "tt.col.date")}</th>
                      <th className={HUB_TH}>{ttt(locale, "tt.col.from")}</th>
                      <th className={HUB_TH}>{ttt(locale, "tt.col.to")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{ttt(locale, "tt.col.out")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{ttt(locale, "tt.col.in")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{ttt(locale, "tt.col.rate")}</th>
                      <th className={HUB_TH}>{ttt(locale, "tt.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t) => (
                      <RecordTableRow key={t.id}>
                        <td className={HUB_TD}>
                          <StretchedRecordLink href={treasuryTransferDetailsHref(t.id)} label={t.number} className="font-mono font-bold text-[var(--am-blue-700)]">
                            <span dir="ltr">{t.number}</span>
                          </StretchedRecordLink>
                          <span className="block text-[11px] text-[var(--am-text-muted)]">{ttt(locale, isConversion(t) ? "tt.kind.conversion" : "tt.kind.transfer")}</span>
                        </td>
                        <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                          {formatIsoDate(t.documentDate, locale)}
                        </td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{label(t.fromKind, t.fromId)}</td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{label(t.toKind, t.toId)}</td>
                        <td className={cn(HUB_NUM, "font-bold text-[var(--am-danger-600)]", t.status === "void" && "line-through opacity-60")} dir="ltr">
                          −{formatMoneyExact(t.amountOut, t.fromCurrency, locale)}
                        </td>
                        <td className={cn(HUB_NUM, "font-bold text-[var(--am-success-600)]", t.status === "void" && "line-through opacity-60")} dir="ltr">
                          +{formatMoneyExact(t.amountIn, t.toCurrency, locale)}
                        </td>
                        <td className={cn(HUB_NUM, "text-[var(--am-text-secondary)]")} dir="ltr">
                          {t.rate != null ? formatCount(t.rate, locale) : "—"}
                        </td>
                        <td className={HUB_TD}>
                          <StatusBadge tone={STATUS_TONE[t.status]} label={ttt(locale, `tt.status.${t.status}`)} />
                        </td>
                      </RecordTableRow>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((t) => (
                  <li key={t.id}>
                    <RecordCardLink href={treasuryTransferDetailsHref(t.id)} label={t.number} className="flex flex-col gap-1 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {t.number}
                        </span>
                        <StatusBadge tone={STATUS_TONE[t.status]} label={ttt(locale, `tt.status.${t.status}`)} />
                      </div>
                      <p className="min-w-0 truncate text-[12px] text-[var(--am-text-secondary)]">
                        {label(t.fromKind, t.fromId)} → {label(t.toKind, t.toId)}
                      </p>
                      <p className="flex flex-wrap justify-between gap-x-2 text-[12.5px] font-bold tabular-nums" dir="ltr">
                        <span className="text-[var(--am-danger-600)]">−{formatMoneyExact(t.amountOut, t.fromCurrency, locale)}</span>
                        <span className="text-[var(--am-success-600)]">+{formatMoneyExact(t.amountIn, t.toCurrency, locale)}</span>
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{ttt(locale, "tt.honesty")}</p>
      </div>
      <TreasuryTransferFormDialog open={creating} onClose={() => setCreating(false)} />
    </FinanceHome>
  );
}

export function TreasuryTransfersWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
