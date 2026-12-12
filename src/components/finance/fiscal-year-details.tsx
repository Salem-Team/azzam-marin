"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CalendarClock,
  CalendarRange,
  Camera,
  CheckCircle2,
  CircleAlert,
  CircleX,
  ClipboardCheck,
  FileStack,
  History,
  Info,
  Lock,
  Pencil,
  Scale,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { CashPositionCard } from "@/components/finance/finance-charts";
import {
  BannerBackLink,
  CurrencySwitch,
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
  HubNotice,
  formatPair,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import {
  FiscalMonthlyChartCard,
  FiscalStatusBadge,
  fyName,
  fyRange,
} from "@/components/finance/fiscal-years-ui";
import { FiscalYearFormDialog } from "@/components/finance/fiscal-year-form-dialog";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { fiscalYearErrorMessage, tfy, type FiscalYearsHubKey } from "@/i18n/fiscal-years-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import {
  defaultClosingDate,
  executeFiscalClose,
  gatherClosingSnapshot,
  useFiscalCloses,
  useFiscalOpenings,
} from "@/lib/fiscal-close-store";
import {
  buildFiscalYearMonthly,
  buildFiscalYearSummary,
  buildPreCloseChecks,
  compareSnapshots,
  preCloseCounts,
  snapshotLines,
  type PreCloseCheck,
  type PreCloseSeverity,
} from "@/lib/fiscal-year-hub";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { fiscalYearDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { FiscalClosingSnapshot, FiscalCloseRecord, FiscalOpeningBalanceRecord } from "@/types/fiscal-close";
import type { FiscalYearRecord } from "@/types/fiscal-year";
import type { Locale } from "@/types/i18n";

/* ─────────────────────────── Helpers ─────────────────────────── */

const SEVERITY_ICON: Record<PreCloseSeverity, typeof CheckCircle2> = {
  ok: CheckCircle2,
  warning: CircleAlert,
  blocker: CircleX,
  info: Info,
};

const SEVERITY_COLOR: Record<PreCloseSeverity, string> = {
  ok: "text-[var(--am-success-600)]",
  warning: "text-[var(--am-warning-600)]",
  blocker: "text-[var(--am-danger-600)]",
  info: "text-[var(--am-blue-700)]",
};

function checkLabel(c: PreCloseCheck, locale: Locale): string {
  const key = `fy.check.${c.id}.${c.severity}` as FiscalYearsHubKey;
  const text = tfy(locale, key);
  if (c.severity === "warning" && c.count) return `${formatCount(c.count, locale)} ${text}`;
  if (c.ref) return `${text} ${c.ref}`;
  return text;
}

function lineLabel(id: string, currency: Currency | null, locale: Locale): string {
  const base = tfy(locale, `fy.line.${id}` as FiscalYearsHubKey);
  return currency ? `${base} · ${currency}` : base;
}

function lineValue(value: number | null, currency: Currency | null, locale: Locale): string {
  if (value == null) return tfy(locale, "fy.line.notValued");
  return currency ? formatMoney(value, currency, locale) : formatCount(value, locale);
}

/* ─────────────────────────── Cards ─────────────────────────── */

function ResultRow({ label, value, strong, tone }: { label: string; value: React.ReactNode; strong?: boolean; tone?: "pos" | "neg" }) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-baseline justify-between gap-3 py-2",
        strong && "border-t border-[var(--am-border-default)] pt-2.5",
      )}
    >
      <dt className={cn("min-w-0 text-[12.5px]", strong ? "font-bold text-[var(--am-text-primary)]" : "text-[var(--am-text-secondary)]")}>
        {label}
      </dt>
      <dd
        className={cn(
          "shrink-0 text-end tabular-nums",
          strong ? "text-[14px] font-extrabold" : "text-[13px] font-semibold",
          tone === "pos" ? "text-[var(--am-success-600)]" : tone === "neg" ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]",
        )}
        dir="ltr"
      >
        {value}
      </dd>
    </div>
  );
}

function ResultsCard({ summary }: { summary: ReturnType<typeof buildFiscalYearSummary> }) {
  const { locale } = useLocale();
  const { docs, profit } = summary;
  return (
    <DashboardCard
      title={tfy(locale, "fy.results.title")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
    >
      <dl className="flex flex-col divide-y divide-[var(--am-border-default)]">
        <ResultRow label={tfy(locale, "fy.results.sales")} value={formatPair(docs.sales, locale)} />
        <ResultRow label={tfy(locale, "fy.results.purchases")} value={formatPair(docs.purchases, locale)} />
        <ResultRow label={tfy(locale, "fy.results.collected")} value={formatPair(docs.receipts, locale)} />
        <ResultRow label={tfy(locale, "fy.results.paid")} value={formatPair(docs.payments, locale)} />
      </dl>
      <dl className="mt-1 flex flex-col rounded-[10px] bg-[var(--am-surface-page)] px-3 py-1">
        <ResultRow label={tfy(locale, "fy.results.revenueUsd")} value={formatMoney(profit.revenue, "USD", locale)} />
        <ResultRow label={tfy(locale, "fy.results.cost")} value={formatMoney(profit.estimatedCost, "USD", locale)} />
        <ResultRow
          strong
          label={tfy(locale, "fy.results.gross")}
          value={
            <>
              {formatMoney(profit.estimatedProfit, "USD", locale)}
              {profit.grossMarginPct != null ? (
                <span className="ms-1.5 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  ({formatShare(Math.round(profit.grossMarginPct * 10) / 10, locale)})
                </span>
              ) : null}
            </>
          }
          tone={profit.estimatedProfit < 0 ? "neg" : profit.estimatedProfit > 0 ? "pos" : undefined}
        />
      </dl>
      {profit.costIncomplete ? (
        <p className="flex items-start gap-1.5 text-[11.5px] font-medium text-[var(--am-warning-600)]">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {tfy(locale, "fy.results.costIncomplete")}
        </p>
      ) : null}
      <p className="mt-auto text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.results.note")}</p>
    </DashboardCard>
  );
}

function ChecksList({ checks }: { checks: PreCloseCheck[] }) {
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-1">
      {checks.map((c) => {
        const Icon = SEVERITY_ICON[c.severity];
        return (
          <li key={c.id} className="flex min-w-0 items-start gap-2 rounded-[8px] px-1.5 py-1.5">
            <Icon className={cn("mt-0.5 size-4 shrink-0", SEVERITY_COLOR[c.severity])} aria-hidden />
            <span className="min-w-0 flex-1 text-[12.5px] text-[var(--am-text-primary)]">{checkLabel(c, locale)}</span>
            {c.href && c.severity !== "ok" ? (
              <Link
                href={c.href}
                className="am-focus-ring shrink-0 rounded-[6px] text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline"
              >
                {tfy(locale, "fy.check.open")}
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function ChecksCard({ checks, closed }: { checks: PreCloseCheck[]; closed: boolean }) {
  const { locale } = useLocale();
  const counts = preCloseCounts(checks);
  const badge = closed ? null : counts.blockers ? (
    <StatusBadge tone="out" label={tfy(locale, "fy.checks.summary.blocked")} />
  ) : counts.warnings ? (
    <StatusBadge tone="pending" label={`${formatCount(counts.warnings, locale)} ${tfy(locale, "fy.checks.summary.warn")}`} />
  ) : (
    <StatusBadge tone="approved" label={tfy(locale, "fy.checks.summary.ok")} />
  );
  return (
    <DashboardCard
      title={tfy(locale, "fy.checks.title")}
      icon={<ClipboardCheck className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={badge}
    >
      <ChecksList checks={checks} />
    </DashboardCard>
  );
}

function AuditCard({
  fy,
  close,
  ownOpening,
  carried,
}: {
  fy: FiscalYearRecord;
  close?: FiscalCloseRecord;
  ownOpening?: FiscalOpeningBalanceRecord;
  carried?: FiscalOpeningBalanceRecord;
}) {
  const { locale } = useLocale();
  const events: { at: string; label: string; by?: string; extra?: React.ReactNode; icon: typeof History }[] = [];
  if (fy.createdAt) events.push({ at: fy.createdAt, label: tfy(locale, "fy.audit.created"), icon: CalendarRange });
  if (ownOpening)
    events.push({
      at: ownOpening.createdAt,
      label: tfy(locale, "fy.audit.opening"),
      by: locale === "ar" ? ownOpening.createdBy.nameAr : ownOpening.createdBy.nameEn,
      icon: Wallet,
    });
  if (fy.updatedAt && fy.updatedAt !== fy.createdAt && fy.updatedAt !== fy.closedAt)
    events.push({ at: fy.updatedAt, label: tfy(locale, "fy.audit.updated"), icon: Pencil });
  if (close)
    events.push({
      at: close.closedAt,
      label: tfy(locale, "fy.audit.closed"),
      by: locale === "ar" ? close.closedBy.nameAr : close.closedBy.nameEn,
      icon: Lock,
      extra: carried ? (
        <Link href={fiscalYearDetailsHref(carried.fiscalYearId)} className="font-bold text-[var(--am-blue-700)] hover:underline">
          {tfy(locale, "fy.opening.carriedTo")} {carried.fiscalYearCode}
        </Link>
      ) : undefined,
    });
  events.sort((a, b) => b.at.localeCompare(a.at));

  return (
    <DashboardCard
      title={tfy(locale, "fy.audit.title")}
      icon={<History className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {events.length === 0 ? (
        <HubEmpty icon={History} message="—" compact />
      ) : (
        <ol className="relative flex flex-col gap-3 ps-5 before:absolute before:inset-y-1 before:start-[7px] before:w-px before:bg-[var(--am-border-default)]">
          {events.map((e, i) => {
            const Icon = e.icon;
            return (
              <li key={`${e.at}-${i}`} className="relative min-w-0">
                <span className="absolute -start-5 top-0 inline-flex size-[15px] items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)] ring-2 ring-[var(--am-surface-raised)]">
                  <Icon className="size-2.5" aria-hidden />
                </span>
                <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{e.label}</p>
                <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                  {formatDateTime(e.at, locale)}
                  {e.by ? ` · ${e.by}` : ""}
                </p>
                {e.extra ? <p className="mt-0.5 text-[11.5px]">{e.extra}</p> : null}
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}

function SnapshotTable({ snapshot }: { snapshot: FiscalClosingSnapshot }) {
  const { locale } = useLocale();
  const lines = snapshotLines(snapshot).filter((l) => l.id === "capital" || l.value !== 0);
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="w-full text-[12.5px]">
        <thead className={HUB_THEAD}>
          <tr>
            <th className={HUB_TH}>{tfy(locale, "fy.snapshot.line")}</th>
            <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.snapshot.value")}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="border-t border-[var(--am-border-default)]">
              <td className={HUB_TD}>
                {lineLabel(l.id, l.currency, locale)}
                {l.id === "ar-egp" || l.id === "ar-usd" ? (
                  <span className="ms-1 text-[11px] text-[var(--am-text-muted)]">
                    ({formatCount(snapshot.receivables.partyCount, locale)} {tfy(locale, "fy.snapshot.parties")})
                  </span>
                ) : null}
                {l.id === "ap-egp" || l.id === "ap-usd" ? (
                  <span className="ms-1 text-[11px] text-[var(--am-text-muted)]">
                    ({formatCount(snapshot.payables.partyCount, locale)} {tfy(locale, "fy.snapshot.parties")})
                  </span>
                ) : null}
              </td>
              <td className={cn(HUB_NUM, l.value == null && "text-[var(--am-text-muted)]")} dir="ltr">
                {lineValue(l.value, l.currency, locale)}
              </td>
            </tr>
          ))}
          <tr className="border-t border-[var(--am-border-default)]">
            <td className={HUB_TD}>{tfy(locale, "fy.snapshot.qty")}</td>
            <td className={HUB_NUM}>{formatCount(snapshot.inventory.totalQty, locale)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function SnapshotCard({ close, live }: { close?: FiscalCloseRecord; live: FiscalClosingSnapshot | null }) {
  const { locale } = useLocale();
  const snapshot = close?.snapshot ?? live;
  return (
    <DashboardCard
      title={tfy(locale, close ? "fy.snapshot.titleFrozen" : "fy.snapshot.titleLive")}
      icon={<Camera className="size-3.5" aria-hidden />}
      headerTone="plain"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
      action={<StatusBadge tone={close ? "inventory" : "inTransit"} label={tfy(locale, close ? "fy.snapshot.frozen" : "fy.snapshot.live")} />}
    >
      {!snapshot ? null : (
        <>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12px] sm:grid-cols-4">
            {close ? (
              <>
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.snapshot.closingDate")}</dt>
                  <dd className="font-semibold tabular-nums" dir="ltr">
                    {formatIsoDate(close.closingDate, locale)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.snapshot.closedBy")}</dt>
                  <dd className="truncate font-semibold">{locale === "ar" ? close.closedBy.nameAr : close.closedBy.nameEn}</dd>
                </div>
              </>
            ) : null}
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.snapshot.capturedAt")}</dt>
              <dd className="font-semibold">{formatDateTime(snapshot.capturedAt, locale)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.snapshot.reconciliation")}</dt>
              <dd>
                <StatusBadge
                  tone={snapshot.reconciliationStatus === "captured" ? "approved" : "pending"}
                  label={tfy(locale, snapshot.reconciliationStatus === "captured" ? "fy.snapshot.captured" : "fy.snapshot.partial")}
                />
              </dd>
            </div>
          </dl>
          <SnapshotTable snapshot={snapshot} />
          <p className="text-[11px] text-[var(--am-text-muted)]">
            {tfy(locale, "fy.snapshot.timing")} {locale === "ar" ? snapshot.inventory.valuationNoteAr : snapshot.inventory.valuationNoteEn}
          </p>
        </>
      )}
    </DashboardCard>
  );
}

function OpeningCard({ opening, source }: { opening?: FiscalOpeningBalanceRecord; source?: FiscalCloseRecord }) {
  const { locale } = useLocale();
  const comparison = opening && source ? compareSnapshots(source.snapshot, opening.balances) : null;
  return (
    <DashboardCard
      title={tfy(locale, "fy.opening.title")}
      icon={<Wallet className="size-3.5" aria-hidden />}
      headerTone="plain"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
      action={
        comparison ? (
          <StatusBadge
            tone={comparison.matched ? "approved" : "out"}
            label={tfy(locale, comparison.matched ? "fy.opening.matched" : "fy.opening.variance")}
          />
        ) : null
      }
    >
      {!opening ? (
        <HubEmpty icon={Wallet} message={tfy(locale, "fy.opening.empty")} compact />
      ) : (
        <>
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tfy(locale, "fy.opening.from")}{" "}
            {source ? (
              <Link href={fiscalYearDetailsHref(source.fiscalYearId)} className="font-bold text-[var(--am-blue-700)] hover:underline">
                {source.fiscalYearCode}
              </Link>
            ) : (
              <span className="font-mono">{opening.sourceCloseId}</span>
            )}{" "}
            · {formatDateTime(opening.createdAt, locale)}
          </p>
          {comparison ? (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[420px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tfy(locale, "fy.snapshot.line")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.opening.col.closing")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.opening.col.opening")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfy(locale, "fy.opening.col.variance")}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.lines
                    .filter((l) => l.id === "capital" || l.closing !== 0 || l.opening !== 0)
                    .map((l) => (
                      <tr key={l.id} className="border-t border-[var(--am-border-default)]">
                        <td className={HUB_TD}>{lineLabel(l.id, l.currency, locale)}</td>
                        <td className={HUB_NUM} dir="ltr">
                          {lineValue(l.closing, l.currency, locale)}
                        </td>
                        <td className={HUB_NUM} dir="ltr">
                          {lineValue(l.opening, l.currency, locale)}
                        </td>
                        <td
                          className={cn(HUB_NUM, Math.abs(l.variance) >= 0.005 ? "font-bold text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}
                          dir="ltr"
                        >
                          {Math.abs(l.variance) >= 0.005 ? lineValue(l.variance, l.currency, locale) : "—"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <SnapshotTable snapshot={opening.balances} />
          )}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Close dialog (TA2-FYC-03) ─────────────────────────── */

function CloseYearDialog({
  open,
  onClose,
  fy,
  checks,
  today,
}: {
  open: boolean;
  onClose: () => void;
  fy: FiscalYearRecord;
  checks: PreCloseCheck[];
  today: string;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const counts = preCloseCounts(checks);
  const initialDate = defaultClosingDate(fy, today);
  const [closingDate, setClosingDate] = useState(initialDate);
  const [ack, setAck] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setAck(false);
    setError(null);
    setClosingDate(initialDate);
  }

  function dismiss() {
    reset();
    onClose();
  }

  function confirm() {
    setError(null);
    try {
      const { opening } = executeFiscalClose(fy.id, closingDate);
      toast.push(
        opening ? `${tfy(locale, "fy.toast.closedOpening")} ${opening.fiscalYearCode}` : tfy(locale, "fy.toast.closed"),
        "success",
      );
      dismiss();
    } catch (e) {
      setError(fiscalYearErrorMessage(locale, e));
    }
  }

  const canConfirm = ack && counts.blockers === 0 && Boolean(closingDate);

  return (
    <ModalDialog
      open={open}
      onClose={dismiss}
      size="md"
      title={`${tfy(locale, "fy.closeDlg.title")} · ${fy.code}`}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={dismiss}>
            {tfy(locale, "fy.cancel")}
          </button>
          <button
            type="button"
            className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)] disabled:opacity-50"
            onClick={confirm}
            disabled={!canConfirm}
          >
            <Lock className="size-4" aria-hidden />
            {tfy(locale, "fy.closeDlg.confirm")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">{tfy(locale, "fy.closeDlg.lead")}</p>
        <div className="rounded-[10px] border border-[var(--am-border-default)] p-2">
          <ChecksList checks={checks} />
        </div>
        <div className="flex max-w-[16rem] flex-col gap-1">
          <label htmlFor="fy-close-date" className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
            {tfy(locale, "fy.closeDlg.date")}
          </label>
          <input
            id="fy-close-date"
            type="date"
            className={HUB_INPUT}
            value={closingDate}
            min={fy.startDate}
            max={fy.endDate < today ? fy.endDate : today}
            onChange={(e) => setClosingDate(e.target.value)}
            dir="ltr"
          />
        </div>
        <p className="text-[11.5px] text-[var(--am-text-muted)]">{tfy(locale, "fy.snapshot.timing")}</p>
        <label className="flex cursor-pointer items-start gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--am-blue-700)]"
            checked={ack}
            onChange={(e) => setAck(e.target.checked)}
            disabled={counts.blockers > 0}
          />
          <span>
            {tfy(locale, "fy.closeDlg.ack")}
            {counts.warnings ? (
              <span className="ms-1 font-medium text-[var(--am-warning-600)]">
                {formatCount(counts.warnings, locale)} {tfy(locale, "fy.closeDlg.ackWarnings")}
              </span>
            ) : null}
          </span>
        </label>
        {error ? (
          <p role="alert" className="text-[12px] font-semibold text-[var(--am-danger-600)]">
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function FiscalYearDetailsInner({ id }: { id: string }) {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const years = useFiscalYears();
  useSalesInvoices();
  usePurchaseInvoices();
  useReceiptsPayments();
  const closes = useFiscalCloses();
  const openings = useFiscalOpenings();

  const [currencyPref, setCurrencyPref] = useState<Currency | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);

  const key = id.trim();
  const fy = years.find((y) => y.id === key || y.code === key.toUpperCase());
  const today = mounted ? todayIsoDate() : "";

  const summary = mounted && fy ? buildFiscalYearSummary(fy, today) : null;
  const checks = summary && fy ? buildPreCloseChecks(fy, summary, today, years) : [];
  const close = fy ? closes.find((c) => c.fiscalYearId === fy.id) : undefined;
  const ownOpening = fy ? openings.find((o) => o.fiscalYearId === fy.id) : undefined;
  const openingSource = ownOpening ? closes.find((c) => c.id === ownOpening.sourceCloseId) : undefined;
  const carried = close ? openings.find((o) => o.sourceCloseId === close.id) : undefined;

  // Live preview only for open years; frozen snapshot comes from the close record.
  const live = useMemo(
    () => (mounted && fy && fy.status === "open" ? gatherClosingSnapshot() : null),
    // Recompute when the year or any subscribed store changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mounted, fy?.id, fy?.status, summary?.docs.voucherCount, summary?.docs.salesCount, summary?.docs.purchaseCount],
  );

  const autoCurrency: Currency =
    summary && summary.docs.sales.EGP === 0 && summary.docs.purchases.EGP === 0 && (summary.docs.sales.USD || summary.docs.purchases.USD)
      ? "USD"
      : "EGP";
  const currency = currencyPref ?? autoCurrency;
  const monthly = mounted && fy ? buildFiscalYearMonthly(fy, currency) : [];

  if (mounted && !fy) {
    return (
      <PageFrame>
        <PageSurface className="flex flex-col items-center justify-center gap-3 p-8">
          <HubEmpty
            icon={CalendarRange}
            message={tfy(locale, "fy.notFound")}
            action={
              <Link href="/fiscal-years" className="am-btn am-btn--secondary am-focus-ring">
                {tfy(locale, "fy.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const dash = "—";
  const cash = summary?.cash[currency];
  const docCount = summary ? summary.docs.salesCount + summary.docs.purchaseCount + summary.docs.voucherCount : 0;

  const tiles: HubKpi[] = [
    {
      id: "sales",
      icon: TrendingUp,
      tone: "green",
      label: tfy(locale, "fy.kpi.sales"),
      value: summary ? formatMoney(summary.docs.sales[currency], currency, locale) : dash,
      footer: summary ? `${formatCount(summary.docs.salesCount, locale)} ${tfy(locale, "fy.kpi.invoices")}` : undefined,
    },
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "purple",
      label: tfy(locale, "fy.kpi.purchases"),
      value: summary ? formatMoney(summary.docs.purchases[currency], currency, locale) : dash,
      footer: summary ? `${formatCount(summary.docs.purchaseCount, locale)} ${tfy(locale, "fy.kpi.invoices")}` : undefined,
    },
    {
      id: "gross",
      icon: Scale,
      tone: "blue",
      label: tfy(locale, "fy.kpi.gross"),
      value: summary ? formatMoney(summary.profit.estimatedProfit, "USD", locale) : dash,
      footer:
        summary && summary.profit.grossMarginPct != null
          ? `${tfy(locale, "fy.kpi.margin")} ${formatShare(Math.round(summary.profit.grossMarginPct * 10) / 10, locale)}`
          : undefined,
      valueTone: summary && summary.profit.estimatedProfit < 0 ? "red" : "neutral",
    },
    {
      id: "net-cash",
      icon: Wallet,
      tone: "orange",
      label: tfy(locale, "fy.kpi.netCash"),
      value: cash ? formatMoney(cash.net, currency, locale) : dash,
      valueTone: cash && cash.net < 0 ? "red" : "neutral",
    },
    {
      id: "docs",
      icon: FileStack,
      tone: "purple",
      label: tfy(locale, "fy.kpi.docs"),
      value: formatCount(docCount, locale),
      footer: summary ? `${formatCount(summary.docs.voucherCount, locale)} ${tfy(locale, "fy.kpi.vouchers")}` : undefined,
      valueTone: "neutral",
    },
    {
      id: "days",
      icon: CalendarClock,
      tone: "blue",
      label: tfy(locale, "fy.kpi.remaining"),
      value: summary ? formatCount(summary.timeline.remainingDays, locale) : dash,
      footer: summary
        ? `${formatShare(summary.timeline.progressPct, locale)} ${tfy(locale, "fy.kpi.elapsed")} · ${formatCount(summary.timeline.totalDays, locale)} ${tfy(locale, "fy.timeline.days")}`
        : undefined,
      valueTone: "neutral",
    },
  ];

  const isOpen = fy?.status === "open";

  return (
    <FinanceHome>
      <FinanceBanner
        icon={CalendarRange}
        eyebrow={<BannerBackLink href="/fiscal-years" label={tfy(locale, "fy.back")} />}
        title={
          fy ? (
            <span>
              <span dir="ltr" className="font-mono">
                {fy.code}
              </span>{" "}
              · {fyName(fy, locale)}
            </span>
          ) : (
            dash
          )
        }
        subtitle={
          fy ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="tabular-nums">
                {fyRange(fy, locale)}
              </span>
              <FiscalStatusBadge fy={fy} phase={summary?.timeline.phase} />
            </span>
          ) : undefined
        }
        actions={
          fy ? (
            <>
              <CurrencySwitch value={currency} onChange={setCurrencyPref} tone="onNavy" />
              {isOpen ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                  <Pencil className="size-4" aria-hidden />
                  {tfy(locale, "fy.edit")}
                </button>
              ) : null}
              {isOpen ? (
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCloseOpen(true)} disabled={!mounted}>
                  <Lock className="size-4" aria-hidden />
                  {tfy(locale, "fy.close")}
                </button>
              ) : null}
            </>
          ) : undefined
        }
      />
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        {!isOpen && fy ? (
          <HubNotice tone="info">
            <Lock className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
            {tfy(locale, "fy.check.status.blocker")}
            {fy.closedAt ? ` · ${formatDateTime(fy.closedAt, locale)}` : ""}
          </HubNotice>
        ) : null}
        <div className="am-fh-split-grid grid min-w-0 grid-cols-1 gap-3">
          <FiscalMonthlyChartCard points={monthly} currency={currency} />
          {summary ? <ResultsCard summary={summary} /> : <div />}
        </div>
        {summary && fy ? (
          <div className="am-fin-bottom-grid grid min-w-0 grid-cols-1 gap-3">
            <CashPositionCard
              summary={summary.cash[currency]}
              action={<span className="text-[11px] font-bold text-[var(--am-text-secondary)]">{tfy(locale, "fy.cash.title")}</span>}
            />
            <ChecksCard checks={checks} closed={!isOpen} />
            <AuditCard fy={fy} close={close} ownOpening={ownOpening} carried={carried} />
          </div>
        ) : null}
        {fy ? (
          <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
            <SnapshotCard close={close} live={live} />
            <OpeningCard opening={ownOpening} source={openingSource} />
          </div>
        ) : null}
        <p className="text-[11px] text-[var(--am-text-muted)]">{tfy(locale, "fy.honesty")}</p>
      </div>
      {fy ? (
        <>
          <FiscalYearFormDialog open={editOpen} onClose={() => setEditOpen(false)} editing={fy} years={years} today={today || todayIsoDate()} />
          {closeOpen ? (
            <CloseYearDialog open={closeOpen} onClose={() => setCloseOpen(false)} fy={fy} checks={checks} today={today} />
          ) : null}
        </>
      ) : null}
    </FinanceHome>
  );
}

export function FiscalYearDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <FiscalYearDetailsInner id={id} />
    </ToastProvider>
  );
}
