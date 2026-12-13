"use client";

import { useRef, useState, type ReactNode } from "react";
import { Ban, Boxes, CircleAlert, Landmark, Lock, Pencil, Send, ShieldCheck, UserRound, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { publishTransactionFeedback } from "@/components/ui/transaction-feedback";
import { useToast } from "@/components/ui/toast";
import { salesInvoiceHubErrorMessage, tsih, tsihf } from "@/i18n/sales-invoices-hub";
import { getCustomerById } from "@/lib/customers-store";
import { formatMoneyExact } from "@/lib/format";
import { salesInvoiceFinancials } from "@/lib/sales-invoices-hub";
import {
  cancelSalesInvoice,
  postSalesInvoice,
  reviseSalesInvoice,
  requestSalesInvoiceDiscountApproval,
  salesInvoiceCancelBlockers,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { customerDetailsHref, receiptsPaymentsHref, salesInvoiceDetailsHref } from "@/lib/record-routes";
import { getWarehouseById } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { SalesInvoiceRecord } from "@/types/sales";

type Pending =
  | { kind: "post"; invoice: SalesInvoiceRecord }
  | { kind: "cancel"; invoice: SalesInvoiceRecord }
  | { kind: "revise"; invoice: SalesInvoiceRecord }
  | { kind: "approval"; invoice: SalesInvoiceRecord };

function Effect({ icon: Icon, children, tone = "blue" }: { icon: typeof Boxes; children: ReactNode; tone?: "blue" | "red" | "muted" }) {
  const color =
    tone === "red" ? "var(--am-danger-600)" : tone === "muted" ? "var(--am-text-secondary)" : "var(--am-blue-700)";
  return (
    <li className="flex items-start gap-2.5 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px] text-[var(--am-text-primary)]">
      <Icon className="mt-0.5 size-4 shrink-0" style={{ color }} aria-hidden />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/**
 * Post / cancel / discount-approval flows shared by the invoices hub and the
 * invoice record page. Every irreversible step goes through a confirm dialog
 * that states the stock and money effect before it happens.
 */
export function useSalesInvoiceActions() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const lock = useRef(createSubmitLock());
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  function open(next: Pending) {
    setError("");
    setReason("");
    setPending(next);
  }

  function customerName(inv: SalesInvoiceRecord) {
    const c = getCustomerById(inv.customerId);
    return c ? (locale === "ar" ? c.nameAr : c.nameEn) : inv.customerId;
  }

  function doPost(inv: SalesInvoiceRecord) {
    if (!lock.current.tryAcquire()) return;
    try {
      const posted = postSalesInvoice(inv.id);
      const total = salesInvoiceTotal(posted);
      const outstanding = salesInvoiceFinancials(posted).outstanding;
      toast.push(tsih(locale, "sih.toast.posted"), "success", { durationMs: 1800 });
      setPending(null);
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Sales invoice posted",
        titleAr: "تم ترحيل فاتورة البيع بنجاح",
        reference: posted.number,
        entityType: "sales-invoice",
        entityId: posted.id,
        detailEn: [
          `Customer: ${customerName(posted)}`,
          `Total: ${formatMoneyExact(total, posted.currency, "en")}`,
          `Outstanding: ${formatMoneyExact(outstanding, posted.currency, "en")}`,
          "Inventory issued through the stock ledger (once per line).",
        ].join("\n"),
        detailAr: [
          `العميل: ${customerName(posted)}`,
          `الإجمالي: ${formatMoneyExact(total, posted.currency, "ar")}`,
          `المتبقي: ${formatMoneyExact(outstanding, posted.currency, "ar")}`,
          "تم صرف المخزون عبر دفتر الحركات مرة واحدة لكل بند.",
        ].join("\n"),
        actions: [
          { id: "view-si", labelEn: "View invoice", labelAr: "عرض الفاتورة", href: salesInvoiceDetailsHref(posted.id) },
          ...(outstanding > 0.009
            ? [
                {
                  id: "receipt",
                  labelEn: "Record customer receipt",
                  labelAr: "تسجيل تحصيل عميل",
                  href: receiptsPaymentsHref({ create: "receipt", salesInvoiceId: posted.id }),
                  primary: true,
                },
              ]
            : []),
          {
            id: "customer",
            labelEn: "Customer statement",
            labelAr: "كشف حساب العميل",
            href: customerDetailsHref(posted.customerId, { tab: "statement" }),
          },
        ],
      });
    } catch (err) {
      const msg = salesInvoiceHubErrorMessage(locale, err);
      setError(msg);
      toast.push(msg, "error", { persistent: true });
    } finally {
      lock.current.release();
    }
  }

  function doCancel(inv: SalesInvoiceRecord) {
    if (!lock.current.tryAcquire()) return;
    try {
      cancelSalesInvoice(inv.id);
      toast.push(tsih(locale, "sih.toast.cancelled"), "success");
      setPending(null);
    } catch (err) {
      const msg = salesInvoiceHubErrorMessage(locale, err);
      setError(msg);
      toast.push(msg, "error");
    } finally {
      lock.current.release();
    }
  }

  function doRevise(inv: SalesInvoiceRecord) {
    if (!lock.current.tryAcquire()) return;
    try {
      const draft = reviseSalesInvoice(inv.id);
      toast.push(tsihf(locale, "sih.toast.revised", { number: draft.number }), "success");
      setPending(null);
      router.push(`${salesInvoiceDetailsHref(draft.id)}?edit=1`);
    } catch (err) {
      const msg = salesInvoiceHubErrorMessage(locale, err);
      setError(msg);
      toast.push(msg, "error");
    } finally {
      lock.current.release();
    }
  }

  function doRequestApproval(inv: SalesInvoiceRecord) {
    try {
      requestSalesInvoiceDiscountApproval(inv.id, reason);
      toast.push(tsih(locale, "sih.toast.approvalRequested"), "success");
      setPending(null);
    } catch (err) {
      setError(salesInvoiceHubErrorMessage(locale, err));
    }
  }

  let dialog: ReactNode = null;
  if (pending) {
    const inv = pending.invoice;
    const money = (v: number) => formatMoneyExact(v, inv.currency, locale);
    const close = () => setPending(null);
    const errorEl = error ? (
      <p role="alert" className="flex items-start gap-2 rounded-[8px] bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-danger-600)]">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        {error}
      </p>
    ) : null;

    if (pending.kind === "post") {
      const wh = getWarehouseById(inv.warehouseId);
      const qty = inv.lines.reduce((s, l) => s + l.quantity, 0);
      const total = salesInvoiceTotal(inv);
      dialog = (
        <ModalDialog
          open
          onClose={close}
          title={`${tsih(locale, "sih.confirm.postTitle")} · ${inv.number}`}
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
                {tsih(locale, "sih.confirm.back")}
              </button>
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => doPost(inv)}>
                <Send className="size-4 rtl:-scale-x-100" aria-hidden />
                {tsih(locale, "sih.act.post")}
              </button>
            </div>
          }
        >
          <div className="space-y-2.5">
            {errorEl}
            <ul className="space-y-2">
              <Effect icon={Boxes}>
                {tsihf(locale, "sih.confirm.post.stock", {
                  qty,
                  warehouse: wh ? (locale === "ar" ? wh.nameAr : wh.nameEn) : inv.warehouseId,
                })}
              </Effect>
              <Effect icon={inv.paymentMethod === "credit" ? UserRound : inv.paymentMethod === "cash" ? Wallet : Landmark}>
                {tsihf(locale, `sih.confirm.post.${inv.paymentMethod}`, { amount: money(total) })}
              </Effect>
              <Effect icon={Lock} tone="muted">
                {tsih(locale, "sih.confirm.post.locked")}
              </Effect>
            </ul>
          </div>
        </ModalDialog>
      );
    } else if (pending.kind === "revise") {
      const blockers = salesInvoiceCancelBlockers(inv);
      const blocked = blockers.returns.length + blockers.receipts.length > 0;
      dialog = (
        <ModalDialog
          open
          onClose={close}
          title={`${tsih(locale, "sih.confirm.reviseTitle")} · ${inv.number}`}
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
                {tsih(locale, "sih.confirm.back")}
              </button>
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => doRevise(inv)} disabled={blocked}>
                <Pencil className="size-4" aria-hidden />
                {tsih(locale, "sih.act.editPosted")}
              </button>
            </div>
          }
        >
          <div className="space-y-2.5">
            {errorEl}
            {blocked ? (
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold text-[var(--am-danger-600)]">{tsih(locale, "sih.confirm.cancel.blocked")}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {[...blockers.returns, ...blockers.receipts].map((n) => (
                    <li key={n} className="rounded-full bg-[var(--am-surface-page)] px-2.5 py-1 font-mono text-[11.5px] font-semibold" dir="ltr">
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="space-y-2">
                <Effect icon={Pencil}>{tsih(locale, "sih.confirm.revise.body")}</Effect>
              </ul>
            )}
          </div>
        </ModalDialog>
      );
    } else if (pending.kind === "cancel") {
      const blockers = salesInvoiceCancelBlockers(inv);
      const blocked = blockers.returns.length + blockers.receipts.length > 0;
      dialog = (
        <ModalDialog
          open
          onClose={close}
          title={`${tsih(locale, "sih.confirm.cancelTitle")} · ${inv.number}`}
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
                {tsih(locale, "sih.confirm.back")}
              </button>
              <button type="button" className="am-btn am-btn--danger am-focus-ring" onClick={() => doCancel(inv)} disabled={blocked}>
                <Ban className="size-4" aria-hidden />
                {tsih(locale, "sih.act.cancel")}
              </button>
            </div>
          }
        >
          <div className="space-y-2.5">
            {errorEl}
            {blocked ? (
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold text-[var(--am-danger-600)]">{tsih(locale, "sih.confirm.cancel.blocked")}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {[...blockers.returns, ...blockers.receipts].map((n) => (
                    <li key={n} className="rounded-full bg-[var(--am-surface-page)] px-2.5 py-1 font-mono text-[11.5px] font-semibold" dir="ltr">
                      {n}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="space-y-2">
                <Effect icon={inv.status === "posted" ? Boxes : Ban} tone="red">
                  {tsih(locale, inv.status === "posted" ? "sih.confirm.cancel.posted" : "sih.confirm.cancel.draft")}
                </Effect>
              </ul>
            )}
          </div>
        </ModalDialog>
      );
    } else {
      dialog = (
        <ModalDialog
          open
          onClose={close}
          title={`${tsih(locale, "sih.approval.title")} · ${inv.number}`}
          size="md"
          footer={
            <div className="flex justify-end gap-2">
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
                {tsih(locale, "sih.confirm.back")}
              </button>
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring"
                onClick={() => doRequestApproval(inv)}
                disabled={!reason.trim()}
              >
                <ShieldCheck className="size-4" aria-hidden />
                {tsih(locale, "sih.approval.submit")}
              </button>
            </div>
          }
        >
          <div className="space-y-2.5">
            {errorEl}
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-bold text-[var(--am-text-secondary)]">
                {tsih(locale, "sih.approval.reason")}
              </span>
              <textarea
                className="am-focus-ring min-h-[88px] w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-2 text-[13px]"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <p className="text-[11.5px] text-[var(--am-text-secondary)]">{tsih(locale, "sih.d.approval.local")}</p>
          </div>
        </ModalDialog>
      );
    }
  }

  return {
    requestPost: (invoice: SalesInvoiceRecord) => open({ kind: "post", invoice }),
    requestCancel: (invoice: SalesInvoiceRecord) => open({ kind: "cancel", invoice }),
    requestRevise: (invoice: SalesInvoiceRecord) => open({ kind: "revise", invoice }),
    requestApproval: (invoice: SalesInvoiceRecord) => open({ kind: "approval", invoice }),
    dialog,
  };
}
