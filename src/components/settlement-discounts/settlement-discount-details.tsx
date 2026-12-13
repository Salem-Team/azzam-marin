"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Ban, BadgePercent, CheckCircle2, CircleDot, FileText, History, Pencil, Scale, Send, Trash2 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BannerBackLink, FinanceBanner, FinanceHome, FinanceSectionNav, HubEmpty, HubNotice } from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SettlementDiscountFormDialog } from "@/components/settlement-discounts/settlement-discount-form-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { settlementDiscountErrorMessage, tsd } from "@/i18n/settlement-discounts";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { customerDetailsHref, purchaseInvoiceDetailsHref, salesInvoicesHref, supplierDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import {
  deleteSettlementDiscountDraft,
  getSettlementDiscountById,
  postSettlementDiscount,
  settlementDiscountCap,
  useSettlementDiscounts,
  voidSettlementDiscount,
} from "@/lib/settlement-discounts-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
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
  const discounts = useSettlementDiscounts();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  useReceiptsPayments();
  const lock = useRef(createSubmitLock());
  const [confirm, setConfirm] = useState<"void" | "delete" | null>(null);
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

  const found = getSettlementDiscountById(id) ?? discounts.find((x) => x.number === id);
  if (!found) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={BadgePercent}
            message={tsd(locale, "sd.notFound")}
            action={
              <Link href="/settlement-discounts" className="am-btn am-btn--primary am-focus-ring">
                {tsd(locale, "sd.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const d = found;
  const allowed = d.kind === "allowed";
  const party = allowed ? customers.find((c) => c.id === d.partyId) : suppliers.find((s) => s.id === d.partyId);
  const partyName = party ? (locale === "ar" ? party.nameAr : party.nameEn) : d.partyId;
  const partyHref = allowed ? customerDetailsHref(d.partyId, { tab: "statement" }) : supplierDetailsHref(d.partyId, { tab: "statement" });
  const invoice = allowed
    ? salesInvoices.find((i) => i.id === d.salesInvoiceId)
    : purchaseInvoices.find((i) => i.id === d.purchaseInvoiceId);
  const invoiceHref = !invoice
    ? null
    : allowed
      ? salesInvoicesHref({ highlight: invoice.id })
      : purchaseInvoiceDetailsHref(invoice.id);
  const m = (x: number) => formatMoneyExact(x, d.currency, locale);
  const capNow =
    d.status === "draft"
      ? settlementDiscountCap({ kind: d.kind, partyId: d.partyId, currency: d.currency, invoiceId: d.salesInvoiceId ?? d.purchaseInvoiceId })
      : null;
  const overCap = capNow != null && d.amount > capNow + 0.009;

  function run(action: () => void, okKey: "sd.posted" | "sd.voided" | "sd.deleted") {
    if (!lock.current.tryAcquire()) return;
    try {
      action();
      toast.push(tsd(locale, okKey), "success");
      if (okKey === "sd.deleted") router.push("/settlement-discounts");
    } catch (err) {
      toast.push(settlementDiscountErrorMessage(locale, err), "error");
    } finally {
      lock.current.release();
      setConfirm(null);
    }
  }

  const effectKey =
    d.status === "draft" ? "sd.d.effect.draft" : d.status === "void" ? "sd.d.effect.void" : allowed ? "sd.d.effect.allowed" : "sd.d.effect.earned";

  const timeline = [
    { id: "created", label: tsd(locale, "sd.d.created"), at: d.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
    { id: "posted", label: tsd(locale, "sd.d.postedAt"), at: d.postedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
    { id: "voided", label: tsd(locale, "sd.d.voidedAt"), at: d.voidedAt, tone: "text-[var(--am-danger-600)]", Icon: Ban },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={BadgePercent}
          eyebrow={<BannerBackLink href="/settlement-discounts" label={tsd(locale, "sd.back")} />}
          title={<span dir="ltr">{d.number}</span>}
          subtitle={
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{tsd(locale, `sd.kind.${d.kind}`)}</span>
              <span aria-hidden>·</span>
              <span>{partyName}</span>
              <span aria-hidden>·</span>
              <span dir="ltr">{formatIsoDate(d.documentDate, locale)}</span>
            </span>
          }
          actions={
            <>
              <StatusBadge tone={STATUS_TONE[d.status]} label={tsd(locale, `sd.status.${d.status}`)} />
              {d.status === "draft" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")} aria-label={tsd(locale, "sd.d.delete")}>
                    <Trash2 className="size-4" aria-hidden />
                    <span className="hidden sm:inline">{tsd(locale, "sd.d.delete")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                    <Pencil className="size-4" aria-hidden />
                    {tsd(locale, "sd.d.edit")}
                  </button>
                  <button
                    type="button"
                    className={BANNER_BUTTON_CLASS}
                    onClick={() => run(() => postSettlementDiscount(d.id), "sd.posted")}
                    disabled={overCap}
                  >
                    <Send className="size-4" aria-hidden />
                    {tsd(locale, "sd.d.post")}
                  </button>
                </>
              ) : null}
              {d.status === "posted" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("void")}>
                  <Ban className="size-4" aria-hidden />
                  {tsd(locale, "sd.d.void")}
                </button>
              ) : null}
            </>
          }
        />
      </div>

      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        {overCap ? (
          <HubNotice>
            {tsd(locale, "sd.d.overCap")} (<span dir="ltr">{m(capNow ?? 0)}</span>)
          </HubNotice>
        ) : null}

        <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard
            title={tsd(locale, "sd.d.details")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
          >
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-4 py-3">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tsd(locale, "sd.d.amount")}</span>
              <span
                className={cn("text-[22px] font-extrabold tabular-nums text-[var(--am-text-primary)]", d.status === "void" && "line-through opacity-60")}
                dir="ltr"
              >
                {m(d.amount)}
              </span>
            </div>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tsd(locale, "sd.form.kind")}>{tsd(locale, `sd.kind.${d.kind}`)}</Row>
              <Row label={tsd(locale, "sd.d.party")}>
                <Link href={partyHref} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                  {party ? <span dir="ltr">{party.code}</span> : null} {party ? "·" : null} {partyName}
                </Link>
              </Row>
              <Row label={tsd(locale, "sd.d.invoice")}>
                {invoice && invoiceHref ? (
                  <Link href={invoiceHref} className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {invoice.number}
                  </Link>
                ) : (
                  <span className="font-medium text-[var(--am-text-secondary)]">{tsd(locale, "sd.unlinked")}</span>
                )}
              </Row>
              <Row label={tsd(locale, "sd.d.date")}>
                <span dir="ltr">{formatIsoDate(d.documentDate, locale)}</span>
              </Row>
              {capNow != null ? (
                <Row label={tsd(locale, "sd.d.capNow")}>
                  <span dir="ltr" className={cn(overCap && "text-[var(--am-danger-600)]")}>{m(capNow)}</span>
                </Row>
              ) : null}
              {d.notes ? (
                <div className="sm:col-span-2">
                  <Row label={tsd(locale, "sd.d.notes")}>
                    <span className="whitespace-pre-wrap font-medium">{d.notes}</span>
                  </Row>
                </div>
              ) : null}
            </dl>
          </DashboardCard>

          <div className="flex min-w-0 flex-col gap-3">
            <DashboardCard
              title={tsd(locale, "sd.d.effect")}
              icon={<Scale className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="h-auto min-h-0"
              bodyClassName="flex min-h-0 flex-col gap-2.5 p-3"
            >
              <p className="text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]">{tsd(locale, effectKey)}</p>
              <Link href={partyHref} className="am-btn am-btn--secondary am-focus-ring self-start">
                {tsd(locale, "sd.d.openStatement")}
              </Link>
            </DashboardCard>

            <DashboardCard
              title={tsd(locale, "sd.d.timeline")}
              icon={<History className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0 flex-1"
              bodyClassName="flex min-h-0 flex-1 flex-col p-3"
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
            </DashboardCard>
          </div>
        </div>
      </div>

      <ModalDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="md"
        title={tsd(locale, confirm === "delete" ? "sd.d.delete" : "sd.d.void")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {tsd(locale, "sd.cancel")}
            </button>
            <button
              type="button"
              className={DANGER_BTN}
              onClick={() =>
                confirm === "delete"
                  ? run(() => deleteSettlementDiscountDraft(d.id), "sd.deleted")
                  : run(() => voidSettlementDiscount(d.id), "sd.voided")
              }
            >
              {tsd(locale, confirm === "delete" ? "sd.d.delete" : "sd.d.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {d.number} · {m(d.amount)}
          </p>
          <p className="leading-relaxed text-[var(--am-text-secondary)]">
            {tsd(locale, confirm === "delete" ? "sd.d.confirmDelete" : "sd.d.confirmVoid")}
          </p>
        </div>
      </ModalDialog>

      <SettlementDiscountFormDialog open={editOpen} onClose={() => setEditOpen(false)} editing={d} />
    </FinanceHome>
  );
}

export function SettlementDiscountDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
