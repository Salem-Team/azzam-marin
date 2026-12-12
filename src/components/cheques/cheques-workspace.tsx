"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlarmClock, ArrowDownLeft, ArrowUpRight, Ban, Download, FileText, HandCoins } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ChequeFormDialog, type ChequePreset } from "@/components/cheques/cheque-form-dialog";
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
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tcq } from "@/i18n/cheques";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { chequeDaysToDue, exportChequesCsv, isChequeOpen, useCheques } from "@/lib/cheques-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { chequeDetailsHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ChequeDirection, ChequeRecord, ChequeStatus } from "@/types/cheque";

type DirFilter = "all" | ChequeDirection;
type View = "open" | "due" | "all";
type Window = "7" | "14" | "30";

export const CHEQUE_STATUS_TONE: Record<ChequeStatus, "pending" | "approved" | "out" | "inTransit" | "inventory"> = {
  received: "pending",
  deposited: "inTransit",
  collected: "approved",
  bounced: "out",
  issued: "pending",
  cleared: "approved",
  cancelled: "inventory",
};

function presetFromParams(params: URLSearchParams): ChequePreset | null {
  const d = params.get("create");
  if (d !== "received" && d !== "issued") return null;
  return { direction: d, partyId: params.get("party") ?? undefined };
}

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const mounted = useClientMounted();
  const cheques = useCheques();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const banks = useBankAccounts();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [dir, setDir] = useState<DirFilter>("all");
  const [view, setView] = useState<View>("open");
  const [win, setWin] = useState<Window>("7");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<ChequeDirection | null>(null);
  const urlPreset = presetFromParams(new URLSearchParams(params?.toString() ?? ""));
  const [dismissedUrl, setDismissedUrl] = useState(false);
  const showUrl = urlPreset != null && !dismissedUrl;

  function closeDialog() {
    setCreating(null);
    if (showUrl) {
      setDismissedUrl(true);
      router.replace("/cheques");
    }
  }

  const today = todayIsoDate();
  const days = Number(win);
  const partyName = (c: ChequeRecord) => {
    const p = c.direction === "received" ? customers.find((x) => x.id === c.partyId) : suppliers.find((x) => x.id === c.partyId);
    return p ? (locale === "ar" ? p.nameAr : p.nameEn) : c.partyId;
  };
  const bankLabel = (c: ChequeRecord) => {
    const b = c.bankAccountId ? banks.find((x) => x.id === c.bankAccountId) : undefined;
    if (c.direction === "received") return c.drawerBank || (b ? b.code : "—");
    return b ? b.code : "—";
  };

  const all = mounted ? cheques : [];
  const q = query.trim().toLowerCase();
  const rows = all
    .filter((c) => (dir === "all" ? true : c.direction === dir))
    .filter((c) =>
      view === "open"
        ? isChequeOpen(c)
        : view === "due"
          ? isChequeOpen(c) && chequeDaysToDue(c, today) <= days
          : isoDateInRange(c.documentDate, period),
    )
    .filter((c) => !q || [c.number, c.chequeNumber, partyName(c), c.drawerBank, c.notes].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) =>
      view === "all" ? b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number) : a.dueDate.localeCompare(b.dueDate),
    );

  const inCur = all.filter((c) => c.currency === currency);
  const toCollect = inCur.filter((c) => c.direction === "received" && isChequeOpen(c));
  const payable = inCur.filter((c) => c.direction === "issued" && isChequeOpen(c));
  const dueSoon = inCur.filter((c) => isChequeOpen(c) && chequeDaysToDue(c, today) <= days);
  const bounced = inCur.filter((c) => c.status === "bounced" && c.closedOn && isoDateInRange(c.closedOn, period));
  const sum = (list: ChequeRecord[]) => list.reduce((s, c) => s + c.amount, 0);
  const m = (x: number) => formatMoney(x, currency, locale);
  const n = (x: number) => formatCount(x, locale);

  const tiles: HubKpi[] = [
    { id: "collect", icon: ArrowDownLeft, tone: "green", label: tcq(locale, "cq.kpi.inHand"), value: m(sum(toCollect)), footer: tcq(locale, "cq.kpi.inHandFoot", { n: n(toCollect.length) }), valueTone: "neutral" },
    { id: "payable", icon: ArrowUpRight, tone: "orange", label: tcq(locale, "cq.kpi.payable"), value: m(sum(payable)), footer: tcq(locale, "cq.kpi.payableFoot", { n: n(payable.length) }), valueTone: "neutral" },
    { id: "due", icon: AlarmClock, tone: dueSoon.length > 0 ? "red" : "blue", label: tcq(locale, "cq.kpi.due", { d: n(days) }), value: m(sum(dueSoon)), footer: tcq(locale, "cq.kpi.dueFoot", { n: n(dueSoon.length) }), valueTone: "neutral" },
    { id: "bounced", icon: Ban, tone: "purple", label: tcq(locale, "cq.kpi.bounced"), value: m(sum(bounced)), footer: tcq(locale, "cq.kpi.bouncedFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    downloadCsv(exportChequesCsv(rows, partyName), `cheques-${todayIsoDate()}.csv`);
    toast.push(tcq(locale, "cq.exported"), "success");
  }

  const dueText = (c: ChequeRecord) => {
    if (!isChequeOpen(c)) return null;
    const d = chequeDaysToDue(c, today);
    if (d < 0) return { text: tcq(locale, "cq.pastDue", { n: n(-d) }), tone: "text-[var(--am-danger-600)]" };
    if (d === 0) return { text: tcq(locale, "cq.dueToday"), tone: "text-[var(--am-warning-600)]" };
    return { text: tcq(locale, "cq.dueIn", { n: n(d) }), tone: d <= days ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-muted)]" };
  };

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={FileText}
          title={tcq(locale, "cq.title")}
          subtitle={tcq(locale, "cq.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={rows.length === 0}
                aria-label={tcq(locale, "cq.export")}
                title={tcq(locale, "cq.export")}
              >
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tcq(locale, "cq.export")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setCreating("issued")}>
                <ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden />
                {tcq(locale, "cq.addIssued")}
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreating("received")}>
                <ArrowDownLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                {tcq(locale, "cq.addReceived")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        <DashboardCard
          title={tcq(locale, "cq.table.title")}
          icon={<FileText className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={view}
                onChange={setView}
                size="sm"
                ariaLabel={tcq(locale, "cq.col.status")}
                options={[
                  { id: "open", label: tcq(locale, "cq.view.open") },
                  { id: "due", label: tcq(locale, "cq.view.due") },
                  { id: "all", label: tcq(locale, "cq.view.all") },
                ]}
              />
              {view === "due" ? (
                <Segmented
                  value={win}
                  onChange={setWin}
                  size="sm"
                  ariaLabel={tcq(locale, "cq.dueWithin")}
                  options={(["7", "14", "30"] as const).map((d) => ({ id: d, label: tcq(locale, "cq.days", { n: n(Number(d)) }) }))}
                />
              ) : null}
              <Segmented
                value={dir}
                onChange={setDir}
                size="sm"
                ariaLabel={tcq(locale, "cq.col.party")}
                options={[
                  { id: "all", label: tcq(locale, "cq.view.all") },
                  { id: "received", label: tcq(locale, "cq.dir.received") },
                  { id: "issued", label: tcq(locale, "cq.dir.issued") },
                ]}
              />
              <HubSearch value={query} onChange={setQuery} placeholder={tcq(locale, "cq.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={HandCoins}
              message={tcq(locale, "cq.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setCreating("received")}>
                  <ArrowDownLeft className="size-4 rtl:-scale-x-100" aria-hidden />
                  {tcq(locale, "cq.addReceived")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[880px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.number")}</th>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.cheque")}</th>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.party")}</th>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.bank")}</th>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.due")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tcq(locale, "cq.col.amount")}</th>
                      <th className={HUB_TH}>{tcq(locale, "cq.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((c) => {
                      const due = dueText(c);
                      return (
                        <RecordTableRow key={c.id}>
                          <td className={HUB_TD}>
                            <StretchedRecordLink
                              href={chequeDetailsHref(c.id)}
                              label={`${c.number} — ${c.chequeNumber}`}
                              className="font-mono font-bold text-[var(--am-blue-700)]"
                            >
                              <span dir="ltr">{c.number}</span>
                            </StretchedRecordLink>
                            <span className="block text-[11px] text-[var(--am-text-muted)]">{tcq(locale, `cq.dir.${c.direction}`)}</span>
                          </td>
                          <td className={cn(HUB_TD, "font-mono")} dir="ltr">
                            {c.chequeNumber}
                          </td>
                          <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{partyName(c)}</td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{bankLabel(c)}</td>
                          <td className={cn(HUB_TD, "whitespace-nowrap")}>
                            <span className="tabular-nums" dir="ltr">
                              {formatIsoDate(c.dueDate, locale)}
                            </span>
                            {due ? <span className={cn("block text-[11px] font-semibold", due.tone)}>{due.text}</span> : null}
                          </td>
                          <td
                            className={cn(
                              HUB_NUM,
                              "font-bold",
                              c.direction === "received" ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
                              (c.status === "bounced" || c.status === "cancelled") && "line-through opacity-60",
                            )}
                            dir="ltr"
                          >
                            {formatMoneyExact(c.amount, c.currency, locale)}
                          </td>
                          <td className={HUB_TD}>
                            <StatusBadge tone={CHEQUE_STATUS_TONE[c.status]} label={tcq(locale, `cq.status.${c.status}`)} />
                          </td>
                        </RecordTableRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((c) => {
                  const due = dueText(c);
                  return (
                    <li key={c.id}>
                      <RecordCardLink href={chequeDetailsHref(c.id)} label={`${c.number} — ${c.chequeNumber}`} className="flex flex-col gap-1 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                            {c.chequeNumber}
                          </span>
                          <StatusBadge tone={CHEQUE_STATUS_TONE[c.status]} label={tcq(locale, `cq.status.${c.status}`)} />
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{partyName(c)}</span>
                          <span
                            className={cn(
                              "shrink-0 text-[12.5px] font-bold tabular-nums",
                              c.direction === "received" ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
                            )}
                            dir="ltr"
                          >
                            {formatMoneyExact(c.amount, c.currency, locale)}
                          </span>
                        </div>
                        <p className="flex flex-wrap gap-x-2 text-[11.5px] text-[var(--am-text-secondary)]">
                          <span>{tcq(locale, `cq.dir.${c.direction}`)}</span>
                          <span aria-hidden>·</span>
                          <span dir="ltr">{formatIsoDate(c.dueDate, locale)}</span>
                          {due ? <span className={cn("font-semibold", due.tone)}>{due.text}</span> : null}
                        </p>
                      </RecordCardLink>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tcq(locale, "cq.honesty")}</p>
      </div>
      <ChequeFormDialog
        open={creating != null || showUrl}
        direction={creating ?? urlPreset?.direction ?? "received"}
        preset={creating ? undefined : (urlPreset ?? undefined)}
        onClose={closeDialog}
      />
    </FinanceHome>
  );
}

export function ChequesWorkspace() {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
