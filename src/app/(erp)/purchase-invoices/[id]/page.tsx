"use client";

import Link from "next/link";
import { use, useMemo } from "react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { evaluateInvoiceMatch } from "@/lib/purchase-invoice-matching";
import {
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import {
  decodeRecordParam,
  goodsReceiptsHref,
  purchaseOrderDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getSupplierById } from "@/lib/suppliers-store";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { useLocale } from "@/providers/locale-provider";

function Inner({ id }: { id: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const invoices = usePurchaseInvoices();
  // Bind status/UI to the subscribed snapshot so Post updates the badge immediately.
  const invoice = useMemo(
    () =>
      invoices.find((row) => row.id === id || row.number === id) ??
      getPurchaseInvoiceById(id),
    [invoices, id],
  );
  const match = useMemo(
    () => (invoice ? evaluateInvoiceMatch(invoice) : null),
    [invoice],
  );

  if (!invoice) {
    return (
      <PageFrame>
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tif(locale, "pi.empty")}
        </p>
      </PageFrame>
    );
  }

  const supplier = getSupplierById(invoice.supplierId);
  const po = getPurchaseOrderById(invoice.purchaseOrderId);

  function post() {
    try {
      postPurchaseInvoice(invoice!.id);
      toast.push(tif(locale, "pi.post"));
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError ? e.code : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="am-text-page-title font-mono" dir="ltr">
            {invoice.number}
          </h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {invoice.supplierInvoiceNumber || "—"} · {match}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            tone={
              invoice.status === "posted"
                ? "approved"
                : invoice.status === "void"
                  ? "out"
                  : "pending"
            }
            label={invoice.status}
          />
          {invoice.status === "draft" ? (
            <button type="button" className="am-btn am-btn--primary" onClick={post}>
              {tif(locale, "pi.post")}
            </button>
          ) : null}
        </div>
      </div>

      <PageSurface fill={false}>
        <dl className="grid gap-2 px-4 py-3 text-[12.5px] sm:grid-cols-2">
          <div>
            <dt className="text-[var(--am-text-secondary)]">Supplier</dt>
            <dd>
              <Link
                href={supplierDetailsHref(invoice.supplierId)}
                className="text-[var(--am-interactive)] hover:underline"
              >
                {locale === "ar" ? supplier?.nameAr : supplier?.nameEn}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-[var(--am-text-secondary)]">PO</dt>
            <dd>
              <Link
                href={purchaseOrderDetailsHref(invoice.purchaseOrderId)}
                className="font-mono text-[var(--am-interactive)] hover:underline"
                dir="ltr"
              >
                {po?.number ?? invoice.purchaseOrderId}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-[var(--am-text-secondary)]">GR</dt>
            <dd>
              <Link
                href={goodsReceiptsHref({ po: invoice.purchaseOrderId })}
                className="text-[var(--am-interactive)] hover:underline"
              >
                {invoice.goodsReceiptIds.join(", ") || "—"}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-[var(--am-text-secondary)]">{tif(locale, "pi.due")}</dt>
            <dd dir="ltr">{formatIsoDate(invoice.dueDate, locale)}</dd>
          </div>
          <div>
            <dt className="text-[var(--am-text-secondary)]">Total</dt>
            <dd dir="ltr">
              {formatMoney(purchaseInvoiceTotal(invoice), invoice.currency, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--am-text-secondary)]">Outstanding</dt>
            <dd dir="ltr">
              {formatMoney(invoice.outstandingAmount, invoice.currency, locale)}
            </dd>
          </div>
        </dl>
        {invoice.status === "posted" && invoice.outstandingAmount > 0.009 ? (
          <div className="border-t border-[var(--am-border-default)] px-3 py-3">
            <Link
              href={`/receipts-payments?create=payment&pi=${encodeURIComponent(invoice.id)}`}
              className="am-btn am-btn--primary"
            >
              {tif(locale, "fin.action.payment")}
            </Link>
          </div>
        ) : null}
        <div className="overflow-x-auto border-t border-[var(--am-border-default)]">
          <table className="w-full min-w-[32rem] text-[12.5px]">
            <thead className="text-[11px] text-[var(--am-text-secondary)]">
              <tr>
                <th className="px-3 py-2 text-start">Item</th>
                <th className="px-3 py-2 text-end">Qty</th>
                <th className="px-3 py-2 text-end">Price</th>
                <th className="px-3 py-2 text-end">Line</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => (
                <tr
                  key={line.id}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2 font-mono" dir="ltr">
                    {line.itemCode}
                  </td>
                  <td className="px-3 py-2 text-end" dir="ltr">
                    {line.quantity}
                  </td>
                  <td className="px-3 py-2 text-end" dir="ltr">
                    {formatMoney(line.unitPrice, invoice.currency, locale)}
                  </td>
                  <td className="px-3 py-2 text-end" dir="ltr">
                    {formatMoney(
                      line.quantity * line.unitPrice,
                      invoice.currency,
                      locale,
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageSurface>
    </PageFrame>
  );
}

export default function PurchaseInvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: raw } = use(params);
  return (
    <ToastProvider>
      <Inner id={decodeRecordParam(raw)} />
    </ToastProvider>
  );
}
