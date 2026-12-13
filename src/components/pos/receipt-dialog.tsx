"use client";

import { useEffect, useRef } from "react";
import { Printer } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { thw, type HardwareKey } from "@/i18n/hardware";
import { tpos } from "@/i18n/pos";
import { directReceiptConfigured, printReceiptDirect } from "@/lib/hardware/direct-print";
import { useHardwareSettings } from "@/lib/settings/hardware-settings-store";
import { tsih, type SalesInvoicesHubKey } from "@/i18n/sales-invoices-hub";
import { currentActivityActor } from "@/lib/activity-actor";
import { getCustomerById } from "@/lib/customers-store";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { buildReceiptHtml, printHtml, rememberLastReceipt, type ReceiptModel } from "@/lib/pos-print";
import { getSalespersonById, salespersonName } from "@/lib/salespeople-store";
import {
  salesInvoiceDiscount,
  salesInvoiceFxTotals,
  salesInvoiceGross,
  salesInvoiceLineNet,
  salesInvoiceRemainingAtSale,
  salesInvoiceSettlementAmount,
  salesInvoiceTotal,
} from "@/lib/sales-invoices-store";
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
  const fx = salesInvoiceFxTotals(inv);
  const m = (v: number) => formatMoneyExact(v, fx?.currency ?? inv.currency, locale);
  const discount = fx ? fx.discount : salesInvoiceDiscount(inv);
  const spRec = inv.salespersonId ? getSalespersonById(inv.salespersonId) : undefined;
  const sp = spRec ? salespersonName(spRec, ar ? "ar" : "en") : null;
  return {
    locale: ar ? "ar" : "en",
    // DEC-TA3-D11 — a sub sales invoice prints without the company header.
    companyName: inv.subInvoice ? "" : ar ? co.nameAr || co.nameEn : co.nameEn || co.nameAr,
    companyAddress: inv.subInvoice ? "" : ar ? co.addressAr || co.addressEn : co.addressEn || co.addressAr,
    companyPhone: inv.subInvoice ? "" : co.phone,
    taxId: inv.subInvoice ? "" : co.taxId,
    title: `${tpos(locale, inv.subInvoice ? "pos.subReceiptTitle" : "pos.receiptTitle")}${inv.status === "draft" ? ` · ${tpos(locale, "pos.draft")}` : ""}`,
    number: inv.number,
    date: formatIsoDate(inv.invoiceDate, locale),
    customer: cus ? (ar ? cus.nameAr || cus.nameEn : cus.nameEn || cus.nameAr) : inv.customerId,
    salesperson: sp || null,
    payment: tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey),
    currency: fx?.currency ?? inv.currency,
    booked: fx
      ? { label: `${tsih(locale, "sih.form.fxBooked")} (1 ${fx.currency} = ${fx.rate} USD)`, value: formatMoneyExact(salesInvoiceTotal(inv), inv.currency, locale) }
      : null,
    lines: inv.lines.map((l, i) => ({
      description: ar ? l.descriptionAr || l.descriptionEn : l.descriptionEn || l.descriptionAr,
      code: l.itemCode,
      qty: l.quantity,
      unitPrice: m(fx ? inv.fx!.lines[i]!.unitPrice : l.unitPrice),
      total: m(fx ? fx.lineNet[i]! : salesInvoiceLineNet(l)),
    })),
    gross: m(fx ? fx.gross : salesInvoiceGross(inv)),
    discount: discount > 0 ? m(discount) : null,
    total: m(fx ? fx.total : salesInvoiceTotal(inv)),
    paid:
      inv.paymentMethod === "credit" && inv.paidAmount
        ? fx
          ? { paid: m(fx.paid ?? 0), remaining: m(Math.max(0, fx.total - (fx.paid ?? 0))) }
          : { paid: m(salesInvoiceSettlementAmount(inv)), remaining: m(salesInvoiceRemainingAtSale(inv)) }
        : null,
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
      paid: tsih(locale, "sih.form.paidNow"),
      remaining: tsih(locale, "sih.form.remaining"),
      printedBy: tpos(locale, "pos.l.printedBy"),
    },
  };
}

/** Cash actually taken at the till for this invoice → open the drawer. */
function takesCash(inv: SalesInvoiceRecord): boolean {
  return inv.paymentMethod === "cash" || (inv.paymentMethod === "credit" && Boolean(inv.paidAmount));
}

/**
 * Preview + print a receipt (TA3-POS-03). With a paired ESC/POS printer (CR-HW-01) Print
 * goes straight to it; `autoPrint` (F9 / F6) prints at once and closes. Falls back to the
 * browser dialog when the device fails. Needs a ToastProvider above.
 */
export function ReceiptDialog({ invoice, onClose, autoPrint = false }: { invoice: SalesInvoiceRecord | null; onClose: () => void; autoPrint?: boolean }) {
  const { locale } = useLocale();
  const toast = useToast();
  const hw = useHardwareSettings();
  const direct = hw.receiptTransport !== "browser" && hw.receiptDevice?.kind === hw.receiptTransport;
  const autoDone = useRef(false);
  const html = invoice ? buildReceiptHtml(invoiceReceiptModel(invoice, locale)) : "";

  async function print(auto = false) {
    if (!invoice) return;
    if (directReceiptConfigured()) {
      const r = await printReceiptDirect(invoiceReceiptModel(invoice, locale), { drawer: takesCash(invoice) });
      if (r.ok) {
        rememberLastReceipt(invoice.id);
        toast.push(tpos(locale, "pos.printed"), "success");
        if (auto) onClose();
        return;
      }
      toast.push(`${thw(locale, `hw.err.${r.reason}` as HardwareKey)} ${thw(locale, "hw.err.fallback")}`, "error");
    } else if (auto) {
      return; // browser mode: the preview stays open, Print is focused
    }
    const ok = printHtml(html);
    if (ok) rememberLastReceipt(invoice.id);
    toast.push(tpos(locale, ok ? "pos.printed" : "pos.printFail"), ok ? "success" : "error");
  }

  useEffect(() => {
    if (!autoPrint || autoDone.current || !invoice) return;
    autoDone.current = true;
    void print(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, invoice]);

  if (!invoice) return null;
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      title={tpos(locale, "pos.receipt")}
      subtitle={<span dir="ltr">{invoice.number}</span>}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--am-text-muted)]">
            {direct ? `${thw(locale, "hw.direct")}: ${hw.receiptDevice?.name ?? ""}` : tpos(locale, "pos.hw")}
          </span>
          <div className="flex gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tpos(locale, "pos.close")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => void print()} autoFocus>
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
