"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRightLeft, CheckCircle2, History, Info, Repeat, XCircle } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BannerBackLink, FinanceBanner, FinanceHome, FinanceSectionNav, HubEmpty } from "@/components/finance/finance-hub-ui";
import { treasuryAccountHref, treasuryAccountLabel } from "@/components/treasury-transfers/treasury-account-label";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { treasuryTransferErrorMessage, ttt } from "@/i18n/treasury-transfers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import {
  getTreasuryTransferById,
  isConversion,
  treasuryTransferVoidShortfall,
  useTreasuryTransfers,
  voidTreasuryTransfer,
} from "@/lib/treasury-transfers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN = "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2", className)}>
      <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[13px] font-bold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

function Details({ id }: { id: string }) {
  // Reads module stores during render — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  useTreasuryTransfers();
  useCashboxes();
  useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }
  const t = getTreasuryTransferById(id);
  if (!t) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={Repeat}
            message={ttt(locale, "tt.notFound")}
            action={
              <Link href="/treasury-transfers" className="am-btn am-btn--primary am-focus-ring">
                {ttt(locale, "tt.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }
  const shortfall = treasuryTransferVoidShortfall(t);

  function doVoid() {
    if (!t || !lock.current.tryAcquire()) return;
    try {
      voidTreasuryTransfer(t.id);
      toast.push(ttt(locale, "tt.voided"), "success");
      setConfirming(false);
    } catch (e) {
      setError(treasuryTransferErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Repeat}
          eyebrow={<BannerBackLink href="/treasury-transfers" label={ttt(locale, "tt.back")} />}
          title={<span dir="ltr">{t.number}</span>}
          subtitle={ttt(locale, isConversion(t) ? "tt.kind.conversion" : "tt.kind.transfer")}
          actions={
            <>
              <StatusBadge tone={t.status === "posted" ? "approved" : "out"} label={ttt(locale, `tt.status.${t.status}`)} />
              {t.status === "posted" ? (
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => {
                    setError(null);
                    setConfirming(true);
                  }}
                >
                  <XCircle className="size-4" aria-hidden />
                  {ttt(locale, "tt.d.void")}
                </button>
              ) : null}
            </>
          }
        />
      </div>
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard title={ttt(locale, "tt.d.details")} icon={<ArrowRightLeft className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5 rounded-[12px] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))] px-4 py-3">
                <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{ttt(locale, "tt.d.out")}</span>
                <span className={cn("text-[20px] font-extrabold tabular-nums text-[var(--am-danger-600)]", t.status === "void" && "line-through opacity-60")} dir="ltr">
                  −{formatMoneyExact(t.amountOut, t.fromCurrency, locale)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 rounded-[12px] bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))] px-4 py-3">
                <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{ttt(locale, "tt.d.in")}</span>
                <span className={cn("text-[20px] font-extrabold tabular-nums text-[var(--am-success-600)]", t.status === "void" && "line-through opacity-60")} dir="ltr">
                  +{formatMoneyExact(t.amountIn, t.toCurrency, locale)}
                </span>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={ttt(locale, "tt.d.from")}>
                <Link href={treasuryAccountHref(t.fromKind, t.fromId)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                  {treasuryAccountLabel(t.fromKind, t.fromId, locale)}
                </Link>
              </Row>
              <Row label={ttt(locale, "tt.d.to")}>
                <Link href={treasuryAccountHref(t.toKind, t.toId)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                  {treasuryAccountLabel(t.toKind, t.toId, locale)}
                </Link>
              </Row>
              <Row label={ttt(locale, "tt.d.date")}>
                <span dir="ltr">{formatIsoDate(t.documentDate, locale)}</span>
              </Row>
              <Row label={ttt(locale, "tt.d.rate")}>
                <span dir="ltr">{t.rate != null ? `${formatCount(t.rate, locale)} EGP / USD` : "—"}</span>
              </Row>
              {t.notes ? (
                <Row label={ttt(locale, "tt.d.notes")} className="sm:col-span-2">
                  <span className="whitespace-pre-wrap font-medium">{t.notes}</span>
                </Row>
              ) : null}
            </dl>
            <p className="flex items-start gap-1.5 text-[11.5px] text-[var(--am-text-muted)]">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden />
              {ttt(locale, "tt.d.flowNote")}
            </p>
          </DashboardCard>
          <DashboardCard title={ttt(locale, "tt.d.timeline")} icon={<History className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-3">
            <ol className="flex flex-col gap-3">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-[18px] shrink-0 text-[var(--am-success-600)]" aria-hidden />
                <div>
                  <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{ttt(locale, "tt.d.posted")}</p>
                  <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                    {formatDateTime(t.postedAt, locale)}
                  </p>
                </div>
              </li>
              {t.voidedAt ? (
                <li className="flex items-start gap-2.5">
                  <XCircle className="mt-0.5 size-[18px] shrink-0 text-[var(--am-danger-600)]" aria-hidden />
                  <div>
                    <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{ttt(locale, "tt.d.voidedAt")}</p>
                    <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                      {formatDateTime(t.voidedAt, locale)}
                    </p>
                  </div>
                </li>
              ) : null}
            </ol>
          </DashboardCard>
        </div>
      </div>
      <ModalDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        size="md"
        title={ttt(locale, "tt.d.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirming(false)}>
              {ttt(locale, "tt.cancel")}
            </button>
            <button type="button" className={DANGER_BTN} onClick={doVoid} disabled={shortfall > 0.009}>
              {ttt(locale, "tt.d.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="text-[var(--am-text-secondary)]">{ttt(locale, "tt.d.voidConfirm")}</p>
          {shortfall > 0.009 ? (
            <p className="font-semibold text-[var(--am-danger-600)]" dir="auto">
              {ttt(locale, "tt.d.voidShort", { amt: formatMoneyExact(shortfall, t.toCurrency, locale) })}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="font-semibold text-[var(--am-danger-600)]">
              {error}
            </p>
          ) : null}
        </div>
      </ModalDialog>
    </FinanceHome>
  );
}

export function TreasuryTransferDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
