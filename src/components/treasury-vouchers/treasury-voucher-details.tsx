"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Ban, CheckCircle2, CircleDot, FileText, History, Pencil, Send, Trash2 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  BannerBackLink,
  FinanceBanner,
  FinanceHome,
  FinanceSectionNav,
  HubEmpty,
  HubNotice,
  accountName,
} from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { FlowClassBadge } from "@/components/reports/financial/fin-shared";
import { TreasuryVoucherFormDialog } from "@/components/treasury-vouchers/treasury-voucher-form-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { treasuryVoucherErrorMessage, ttv, type TreasuryVouchersKey } from "@/i18n/treasury-vouchers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { bankAccountDetailsHref, cashboxDetailsHref } from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import {
  deleteTreasuryVoucherDraft,
  getTreasuryVoucherById,
  postTreasuryVoucher,
  treasuryVoucherClassification,
  treasuryVoucherShortfall,
  useTreasuryVouchers,
  voidTreasuryVoucher,
} from "@/lib/treasury-vouchers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

type Confirm = "post" | "void" | "delete";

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
  const router = useRouter();
  const mounted = useClientMounted();
  useTreasuryVouchers();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }

  const v = getTreasuryVoucherById(id);
  if (!v) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={ArrowLeftRight}
            message={ttv(locale, "tv.notFound")}
            action={
              <Link href="/treasury-vouchers" className="am-btn am-btn--primary am-focus-ring">
                {ttv(locale, "tv.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const deposit = v.direction === "deposit";
  const acct = v.cashboxId ? cashboxes.find((c) => c.id === v.cashboxId) : banks.find((b) => b.id === v.bankAccountId);
  const acctHref = v.cashboxId ? cashboxDetailsHref(v.cashboxId) : v.bankAccountId ? bankAccountDetailsHref(v.bankAccountId) : null;
  const flow = treasuryVoucherClassification(v.classification)?.flowClass;
  const clsLabel = ttv(locale, `tv.cls.${v.classification}` as TreasuryVouchersKey);
  const short = treasuryVoucherShortfall(v);
  const m = (x: number) => formatMoneyExact(x, v.currency, locale);

  function run(action: () => void, okKey: "tv.posted" | "tv.voided" | "tv.deleted") {
    if (!lock.current.tryAcquire()) return;
    try {
      action();
      toast.push(ttv(locale, okKey), "success");
      if (okKey === "tv.deleted") router.push("/treasury-vouchers");
    } catch (err) {
      toast.push(treasuryVoucherErrorMessage(locale, err), "error");
    } finally {
      lock.current.release();
      setConfirm(null);
    }
  }

  function confirmAction() {
    if (!v) return;
    if (confirm === "post") run(() => postTreasuryVoucher(v.id), "tv.posted");
    else if (confirm === "void") run(() => voidTreasuryVoucher(v.id), "tv.voided");
    else if (confirm === "delete") run(() => deleteTreasuryVoucherDraft(v.id), "tv.deleted");
  }

  const timeline = [
    { id: "created", label: ttv(locale, "tv.d.created"), at: v.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
    { id: "posted", label: ttv(locale, "tv.d.postedAt"), at: v.postedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
    { id: "voided", label: ttv(locale, "tv.d.voidedAt"), at: v.voidedAt, tone: "text-[var(--am-danger-600)]", Icon: Ban },
  ];

  const confirmLabel: Record<Confirm, TreasuryVouchersKey> = { post: "tv.d.post", void: "tv.d.void", delete: "tv.d.delete" };
  const confirmText: Record<Confirm, TreasuryVouchersKey> = {
    post: "tv.d.confirmPost",
    void: "tv.d.confirmVoid",
    delete: "tv.d.confirmDelete",
  };

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={ArrowLeftRight}
          eyebrow={<BannerBackLink href="/treasury-vouchers" label={ttv(locale, "tv.back")} />}
          title={<span dir="ltr">{v.number}</span>}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{ttv(locale, `tv.dir.${v.direction}`)}</span>
              <span aria-hidden>·</span>
              <span>{clsLabel}</span>
              <span aria-hidden>·</span>
              <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
            </span>
          }
          actions={
            <>
              <StatusBadge tone={STATUS_TONE[v.status]} label={ttv(locale, `tv.status.${v.status}`)} />
              {v.status === "draft" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")} aria-label={ttv(locale, "tv.d.delete")}>
                    <Trash2 className="size-4" aria-hidden />
                    <span className="hidden sm:inline">{ttv(locale, "tv.d.delete")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                    <Pencil className="size-4" aria-hidden />
                    {ttv(locale, "tv.d.edit")}
                  </button>
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("post")} disabled={short > 0.009}>
                    <Send className="size-4" aria-hidden />
                    {ttv(locale, "tv.d.post")}
                  </button>
                </>
              ) : null}
              {v.status === "posted" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("void")} disabled={short > 0.009}>
                  <Ban className="size-4" aria-hidden />
                  {ttv(locale, "tv.d.void")}
                </button>
              ) : null}
            </>
          }
        />
      </div>

      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        {short > 0.009 ? (
          <HubNotice>
            {ttv(locale, "tv.err.insufficient-funds")} {ttv(locale, "tv.d.short")}: <span dir="ltr">{m(short)}</span>
          </HubNotice>
        ) : null}

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard
            title={ttv(locale, "tv.table.title")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
          >
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-4 py-3">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{ttv(locale, "tv.col.amount")}</span>
              <span
                className={cn(
                  "text-[22px] font-extrabold tabular-nums",
                  deposit ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
                  v.status === "void" && "line-through opacity-60",
                )}
                dir="ltr"
              >
                {deposit ? "+" : "−"}
                {m(v.amount)}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={ttv(locale, "tv.d.kind")}>{ttv(locale, `tv.dir.${v.direction}`)}</Row>
              <Row label={ttv(locale, "tv.d.classification")}>{clsLabel}</Row>
              <Row label={ttv(locale, "tv.d.flowClass")}>{flow ? <FlowClassBadge flowClass={flow} /> : "—"}</Row>
              <Row label={ttv(locale, "tv.d.account")}>
                {acct && acctHref ? (
                  <Link href={acctHref} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    <span dir="ltr">{acct.code}</span> · {accountName(acct, locale)}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={ttv(locale, "tv.d.date")}>
                <span dir="ltr">{formatIsoDate(v.documentDate, locale)}</span>
              </Row>
              <Row label={ttv(locale, "tv.d.counterparty")}>{v.counterparty || "—"}</Row>
              {v.notes ? (
                <Row label={ttv(locale, "tv.d.notes")} className="sm:col-span-2">
                  <span className="whitespace-pre-wrap font-medium">{v.notes}</span>
                </Row>
              ) : null}
            </dl>
          </DashboardCard>

          <DashboardCard
            title={ttv(locale, "tv.d.timeline")}
            icon={<History className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-3 p-3"
          >
            <ol className="flex flex-col gap-3">
              {timeline.map(({ id: tid, label, at, tone, Icon }) => (
                <li key={tid} className={cn("flex items-start gap-2.5", !at && "opacity-45")}>
                  <Icon className={cn("mt-0.5 size-[18px] shrink-0", tone)} aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</p>
                    <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                      {at ? formatDateTime(at, locale) : "—"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            {acctHref ? (
              <Link href={acctHref} className="am-btn am-btn--secondary am-focus-ring self-start">
                {ttv(locale, "tv.d.openAccount")}
              </Link>
            ) : null}
          </DashboardCard>
        </div>
      </div>

      <ModalDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="md"
        title={confirm ? ttv(locale, confirmLabel[confirm]) : ""}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {ttv(locale, "tv.cancel")}
            </button>
            <button
              type="button"
              className={confirm === "post" ? "am-btn am-btn--primary am-focus-ring" : DANGER_BTN}
              onClick={confirmAction}
            >
              {confirm ? ttv(locale, confirmLabel[confirm]) : ""}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {v.number} · {m(v.amount)}
          </p>
          <p className="leading-relaxed text-[var(--am-text-secondary)]">{confirm ? ttv(locale, confirmText[confirm]) : ""}</p>
        </div>
      </ModalDialog>

      <TreasuryVoucherFormDialog open={editOpen} direction={v.direction} onClose={() => setEditOpen(false)} editing={v} />
    </FinanceHome>
  );
}

export function TreasuryVoucherDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
