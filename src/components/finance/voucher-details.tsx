"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  CheckCircle2,
  CircleDot,
  FileText,
  History,
  Receipt,
  Send,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  accountName,
  BannerBackLink,
  FinanceBanner,
  FinanceHome,
  FinanceSectionNav,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubNotice,
} from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tfh } from "@/i18n/finance-hub";
import { receiptPaymentErrorMessage } from "@/i18n/import-finance";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { listTreasuryAccounts, treasuryAccountHref, voucherAccount, voucherParty } from "@/lib/finance-hub";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import {
  getReceiptPaymentById,
  paymentFundingShortfall,
  postReceiptPayment,
  ReceiptPaymentError,
  useReceiptsPayments,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import { purchaseInvoiceDetailsHref, salesInvoicesHref } from "@/lib/record-routes";
import { getSalesInvoiceById } from "@/lib/sales-invoices-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
      <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 truncate text-[13px] font-bold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

function Details({ id }: { id: string }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const vouchers = useReceiptsPayments();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [confirmVoid, setConfirmVoid] = useState(false);

  const voucher = useMemo(() => {
    void vouchers;
    return mounted ? (getReceiptPaymentById(id) ?? vouchers.find((v) => v.number === id)) : undefined;
  }, [mounted, id, vouchers]);

  const movements = useMemo(() => {
    void [cashboxes, banks];
    if (!voucher) return [];
    return listTreasuryAccounts()
      .flatMap((a) => a.movements.filter((m) => m.referenceId === voucher.id).map((m) => ({ m, a })))
      .sort((x, y) => x.m.at.localeCompare(y.m.at));
  }, [voucher, cashboxes, banks]);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!voucher) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={Receipt}
            message={tfh(locale, "fh.vd.notFound")}
            action={
              <Link href="/receipts-payments" className="am-btn am-btn--primary am-focus-ring">
                {tfh(locale, "fh.nav.vouchers")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const v = voucher;
  const isReceipt = v.type === "receipt";
  const party = voucherParty(v);
  const account = voucherAccount(v);
  const m = (x: number) => formatMoneyExact(x, v.currency, locale);
  const shortfall = v.status === "draft" ? paymentFundingShortfall(v) : 0;
  const linkedSi = v.salesInvoiceId ? getSalesInvoiceById(v.salesInvoiceId) : undefined;
  const linkedPi = v.purchaseInvoiceId ? getPurchaseInvoiceById(v.purchaseInvoiceId) : undefined;
  const statusTone = v.status === "posted" ? "approved" : v.status === "void" ? "out" : "pending";
  const allocation =
    v.status === "draft"
      ? tfh(locale, "fh.vd.alloc.draft")
      : linkedSi || linkedPi
        ? tfh(locale, "fh.vd.alloc.linked")
        : tfh(locale, "fh.vd.alloc.fifo");

  function post() {
    if (!lock.current.tryAcquire()) return;
    try {
      postReceiptPayment(v.id);
      toast.push(tfh(locale, "fh.vd.posted"), "success");
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError ? receiptPaymentErrorMessage(locale, e.code) : tfh(locale, "fh.err.generic"),
        "error",
        { persistent: true },
      );
    } finally {
      lock.current.release();
    }
  }

  function doVoid() {
    try {
      voidReceiptPayment(v.id);
      toast.push(tfh(locale, "fh.vd.voided"), "success");
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError ? receiptPaymentErrorMessage(locale, e.code) : tfh(locale, "fh.err.generic"),
        "error",
        { persistent: true },
      );
    } finally {
      setConfirmVoid(false);
    }
  }

  function getModel(): DocumentExportModel {
    return {
      documentId: v.number,
      title: tfh(locale, isReceipt ? "fh.vd.receipt" : "fh.vd.payment"),
      subtitle: accountName(party, locale),
      kindLabel: tfh(locale, isReceipt ? "fh.v.type.receipt" : "fh.v.type.payment"),
      statusLabel: tfh(locale, `fh.v.status.${v.status}`),
      locale,
      meta: [
        { label: tfh(locale, "fh.vd.party"), value: `${party.code} — ${accountName(party, locale)}` },
        { label: tfh(locale, "fh.vd.date"), value: formatIsoDate(v.documentDate, locale) },
        { label: tfh(locale, "fh.vd.account"), value: account ? `${account.code} — ${accountName(account, locale)}` : "—" },
        { label: tfh(locale, "fh.vd.invoice"), value: linkedSi?.number ?? linkedPi?.number ?? "—" },
      ],
      columns: [
        { key: "desc", label: tfh(locale, "fh.ad.col.desc") },
        { key: "amount", label: tfh(locale, "fh.vd.amount"), align: "end" },
      ],
      rows: [{ cells: { desc: allocation, amount: m(v.amount) } }],
      totals: [{ label: tfh(locale, "fh.vd.amount"), value: m(v.amount) }],
      notes: v.notes || undefined,
      fileStem: `voucher-${v.number}`,
    };
  }

  const timeline: { id: string; label: string; at: string | null; tone: string; Icon: typeof CircleDot }[] = [
    { id: "created", label: tfh(locale, "fh.vd.created"), at: v.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
    { id: "posted", label: tfh(locale, "fh.vd.postedAt"), at: v.postedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
    { id: "voided", label: tfh(locale, "fh.vd.voidedAt"), at: v.voidedAt, tone: "text-[var(--am-danger-600)]", Icon: Ban },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={isReceipt ? ArrowDownToLine : ArrowUpFromLine}
          eyebrow={<BannerBackLink href="/receipts-payments" label={tfh(locale, "fh.nav.vouchers")} />}
          title={<span dir="ltr">{v.number}</span>}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{tfh(locale, isReceipt ? "fh.vd.receipt" : "fh.vd.payment")}</span>
              <span>·</span>
              <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
              <StatusBadge tone={statusTone} label={tfh(locale, `fh.v.status.${v.status}`)} />
            </span>
          }
          actions={
            <>
              {v.status === "posted" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirmVoid(true)}>
                  <Ban className="size-4" aria-hidden />
                  {tfh(locale, "fh.vd.void")}
                </button>
              ) : null}
              {v.status === "draft" ? (
                <button
                  type="button"
                  className={BANNER_BUTTON_CLASS}
                  onClick={post}
                  disabled={shortfall > 0.009}
                  title={shortfall > 0.009 ? tfh(locale, "fh.vd.blockedFunds") : undefined}
                >
                  <Send className="size-4" aria-hidden />
                  {tfh(locale, "fh.vd.post")}
                </button>
              ) : null}
            </>
          }
        />
      </div>

      <FinanceSectionNav />

      {shortfall > 0.009 ? (
        <HubNotice>
          {tfh(locale, "fh.vd.blockedFunds")} (<span dir="ltr">{m(shortfall)}</span>)
        </HubNotice>
      ) : null}

      <div className="am-ptr-mid-grid am-fh-split-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={tfh(locale, "fh.vd.details")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
            action={<DocumentExportMenu getModel={getModel} compact align="end" />}
          >
            <div
              className={cn(
                "flex items-center justify-between gap-3 rounded-[12px] px-4 py-3",
                isReceipt
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))]"
                  : "bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))]",
              )}
            >
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tfh(locale, "fh.vd.amount")}</span>
              <span
                className={cn(
                  "text-[24px] font-extrabold tabular-nums",
                  v.status === "void" && "line-through opacity-60",
                  isReceipt ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]",
                )}
                dir="ltr"
              >
                {m(v.amount)}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tfh(locale, "fh.vd.party")}>
                {party.href ? (
                  <Link href={party.href} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    {accountName(party, locale)}
                  </Link>
                ) : (
                  accountName(party, locale)
                )}
              </Row>
              <Row label={tfh(locale, "fh.vd.account")}>
                {account ? (
                  <Link href={treasuryAccountHref(account)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    <span dir="ltr">{account.code}</span> · {accountName(account, locale)}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={tfh(locale, "fh.vd.date")}>
                <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
              </Row>
              <Row label={tfh(locale, "fh.vd.invoice")}>
                {linkedPi ? (
                  <Link href={purchaseInvoiceDetailsHref(linkedPi.id)} className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {linkedPi.number}
                  </Link>
                ) : linkedSi ? (
                  <Link href={salesInvoicesHref({ highlight: linkedSi.id })} className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {linkedSi.number}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <div className="sm:col-span-2">
                <Row label={tfh(locale, "fh.vd.allocation")}>
                  <span className="whitespace-normal font-semibold">{allocation}</span>
                </Row>
              </div>
              {v.notes ? (
                <div className="sm:col-span-2">
                  <Row label={tfh(locale, "fh.vd.notes")}>
                    <span className="whitespace-normal font-medium">{v.notes}</span>
                  </Row>
                </div>
              ) : null}
            </dl>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={tfh(locale, "fh.vd.timeline")}
            icon={<History className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          >
            <ol className="relative flex flex-col gap-4 ps-6 before:absolute before:inset-y-1 before:start-[9px] before:w-px before:bg-[var(--am-border-default)]">
              {timeline.map(({ id: tid, label, at, tone, Icon }) => (
                <li key={tid} className={cn("relative", !at && "opacity-45")}>
                  <span className={cn("absolute -start-6 top-0.5 inline-flex size-[18px] items-center justify-center rounded-full bg-[var(--am-surface-raised)]", tone)}>
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</p>
                  <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                    {at ? formatDateTime(at, locale) : "—"}
                  </p>
                </li>
              ))}
            </ol>
          </DashboardCard>
        </div>
      </div>

      <div className="relative z-[1]">
        <DashboardCard
          title={tfh(locale, "fh.vd.effect")}
          icon={<Wallet className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        >
          {movements.length === 0 ? (
            <HubEmpty icon={Wallet} message={tfh(locale, "fh.vd.effectEmpty")} compact />
          ) : (
            <div className="overflow-x-auto">
              <table className="am-table w-full min-w-[620px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tfh(locale, "fh.ad.col.date")}</th>
                    <th className={HUB_TH}>{tfh(locale, "fh.acc.account")}</th>
                    <th className={HUB_TH}>{tfh(locale, "fh.ad.col.desc")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.vd.amount")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.ad.col.balance")}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map(({ m: mv, a }) => (
                    <tr key={mv.id} className="border-t border-[var(--am-border-default)]">
                      <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                        {formatDateTime(mv.at, locale)}
                      </td>
                      <td className={HUB_TD}>
                        <Link href={treasuryAccountHref(a)} className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline">
                          <span dir="ltr">{a.code}</span> · {accountName(a, locale)}
                        </Link>
                      </td>
                      <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{locale === "ar" ? mv.noteAr || mv.noteEn : mv.noteEn || mv.noteAr}</td>
                      <td
                        className={cn(HUB_NUM, "font-bold", mv.amount < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")}
                        dir="ltr"
                      >
                        {mv.amount > 0 ? "+" : ""}
                        {formatMoneyExact(mv.amount, a.currency, locale)}
                      </td>
                      <td className={HUB_NUM} dir="ltr">
                        {formatMoneyExact(mv.balanceAfter, a.currency, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>
      </div>

      <ModalDialog
        open={confirmVoid}
        onClose={() => setConfirmVoid(false)}
        size="md"
        title={tfh(locale, "fh.vd.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmVoid(false)}>
              {tfh(locale, "fh.cancel")}
            </button>
            <button type="button" className={DANGER_BTN} onClick={doVoid}>
              {tfh(locale, "fh.vd.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {v.number} · {m(v.amount)}
          </p>
          <p className="leading-relaxed text-[var(--am-text-secondary)]">{tfh(locale, "fh.vd.voidBody")}</p>
        </div>
      </ModalDialog>
    </FinanceHome>
  );
}

export function VoucherDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
