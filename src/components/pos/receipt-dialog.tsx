"use client";

import { Printer } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tpos } from "@/i18n/pos";
import { tsih, type SalesInvoicesHubKey } from "@/i18n/sales-invoices-hub";
import { currentActivityActor } from "@/lib/activity-actor";
import { getCustomerById } from "@/lib/customers-store";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { buildReceiptHtml, printHtml, rememberLastReceipt, type ReceiptModel } from "@/lib/pos-print";
import { getSalespersonById, salespersonName } from "@/lib/salespeople-store";
import { salesInvoiceDiscount, salesInvoiceGross, salesInvoiceLineNet, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { getCompanySettings } from "@/lib/settings/company-settings-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesInvoiceRecord } from "@/types/sales";

/** Receipt model for one sales invoice (TA3-POS-03). */
export function invoiceReceiptModel(inv: SalesInvoiceRecord, locale: Locale): ReceiptModel {
  const ar = locale === "ar";
  const co = getCompanySettings();
  const cus = getCustomerById(inv.customerId);
  const actor = currentActivityActor();
  const m = (v: number) => formatMoneyExact(v, inv.currency, locale);
  const discount = salesInvoiceDiscount(inv);
  const spRec = inv.salespersonId ? getSalespersonById(inv.salespersonId) : undefined;
  const sp = spRec ? salespersonName(spRec, ar ? "ar" : "en") : null;
  return {
    locale: ar ? "ar" : "en",
    companyName: ar ? co.nameAr || co.nameEn : co.nameEn || co.nameAr,
    companyAddress: ar ? co.addressAr || co.addressEn : co.addressEn || co.addressAr,
    companyPhone: co.phone,
    taxId: co.taxId,
    title: inv.status === "draft" ? `${tpos(locale, "pos.receiptTitle")} · ${tpos(locale, "pos.draft")}` : tpos(locale, "pos.receiptTitle"),
    number: inv.number,
    date: formatIsoDate(inv.invoiceDate, locale),
    customer: cus ? (ar ? cus.nameAr || cus.nameEn : cus.nameEn || cus.nameAr) : inv.customerId,
    salesperson: sp || null,
    payment: tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey),
    currency: inv.currency,
    lines: inv.lines.map((l) => ({
      description: ar ? l.descriptionAr || l.descriptionEn : l.descriptionEn || l.descriptionAr,
      code: l.itemCode,
      qty: l.quantity,
      unitPrice: m(l.unitPrice),
      total: m(salesInvoiceLineNet(l)),
    })),
    gross: m(salesInvoiceGross(inv)),
    discount: discount > 0 ? m(discount) : null,
    total: m(salesInvoiceTotal(inv)),
    printedBy: ar ? actor.nameAr || actor.nameEn : actor.nameEn || actor.nameAr,
    printedAt: formatDateTime(new Date().toISOString(), locale),
    footer: tpos(locale, "pos.footer"),
    labels: {
      number: tpos(locale, "pos.l.number"),
      date: tpos(locale, "pos.l.date"),
      customer: tpos(locale, "pos.l.customer"),
      salesperson: tpos(locale, "pos.l.salesperson"),
      payment: tpos(locale, "pos.l.payment"),
      item: tpos(locale, "pos.l.item"),
      qty: tpos(locale, "pos.l.qty"),
      total: tpos(locale, "pos.l.total"),
      gross: tpos(locale, "pos.l.gross"),
      discount: tpos(locale, "pos.l.discount"),
      net: tpos(locale, "pos.l.net"),
      printedBy: tpos(locale, "pos.l.printedBy"),
    },
  };
}

/** Preview + print an 80 mm receipt (TA3-POS-03). Needs a ToastProvider above. */
export function ReceiptDialog({ invoice, onClose }: { invoice: SalesInvoiceRecord | null; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  if (!invoice) return null;
  const html = buildReceiptHtml(invoiceReceiptModel(invoice, locale));
  function print() {
    if (!invoice) return;
    const ok = printHtml(html);
    if (ok) rememberLastReceipt(invoice.id);
    toast.push(tpos(locale, ok ? "pos.printed" : "pos.printFail"), ok ? "success" : "error");
  }
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      title={tpos(locale, "pos.receipt")}
      subtitle={<span dir="ltr">{invoice.number}</span>}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--am-text-muted)]">{tpos(locale, "pos.hw")}</span>
          <div className="flex gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tpos(locale, "pos.close")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={print} autoFocus>
              <Printer className="size-4" aria-hidden />
              {tpos(locale, "pos.print")}
            </button>
          </div>
        </div>
      }
    >
      <div className="flex justify-center rounded-[10px] bg-[var(--am-surface-page)] p-3">
        <iframe title={tpos(locale, "pos.receipt")} srcDoc={html} className="h-[min(60dvh,560px)] w-[80mm] max-w-full rounded-[6px] border border-[var(--am-border-default)] bg-white shadow-[var(--am-shadow-sm)]" />
      </div>
    </ModalDialog>
  );
}
