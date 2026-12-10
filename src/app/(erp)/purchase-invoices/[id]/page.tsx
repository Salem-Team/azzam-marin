"use client";

import Link from "next/link";
import { use, useMemo, useState } from "react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SupplierPaymentDialog } from "@/components/purchasing/supplier-payment-dialog";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ToastProvider, useToast } from "@/components/ui/toast";
import {
  buildPurchaseInvoiceDocument,
  buildReceiptPaymentDocument,
} from "@/lib/build-document-models";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { buildPurchaseInvoiceApBreakdown } from "@/lib/accounts-payable";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import { evaluateInvoiceMatch } from "@/lib/purchase-invoice-matching";
import {
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  purchaseInvoiceCanReceiveGoods,
  purchaseInvoiceLineTotal,
  purchaseInvoiceOutstandingReceiveQty,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import {
  decodeRecordParam,
  goodsReceiptsHref,
  itemDetailsHref,
  purchaseOrderDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

function MoneyCell({
  amount,
  currency,
  locale,
  strong = false,
}: {
  amount: number;
  currency: "USD" | "EGP";
  locale: "en" | "ar";
  strong?: boolean;
}) {
  return (
    <td
      className={`px-3 py-2.5 text-end tabular-nums ${strong ? "font-semibold text-[var(--am-text-primary)]" : ""}`}
    >
      <span dir="ltr">{formatMoney(amount, currency, locale)}</span>
    </td>
  );
}

function Inner({ id }: { id: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const invoices = usePurchaseInvoices();
  const vouchers = useReceiptsPayments();
  const [payOpen, setPayOpen] = useState(false);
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
  const apBreakdown = useMemo(() => {
    void vouchers;
    return invoice ? buildPurchaseInvoiceApBreakdown(invoice) : null;
  }, [invoice, vouchers]);
  const paymentVouchers = useMemo(() => {
    if (!invoice) return [];
    return vouchers.filter(
      (v) =>
        v.type === "payment" &&
        v.purchaseInvoiceId === invoice.id &&
        v.status !== "void",
    );
  }, [vouchers, invoice]);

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
  const treasuryBox = invoice.cashboxId
    ? getCashboxById(invoice.cashboxId)
    : undefined;
  const treasuryBank = invoice.bankAccountId
    ? getBankAccountById(invoice.bankAccountId)
    : undefined;
  const treasuryName = treasuryBox
    ? `${treasuryBox.code} — ${locale === "ar" ? treasuryBox.nameAr : treasuryBox.nameEn}`
    : treasuryBank
      ? `${treasuryBank.code} — ${locale === "ar" ? treasuryBank.nameAr : treasuryBank.nameEn}`
      : "—";
  const total = purchaseInvoiceTotal(invoice);
  const breakdown = apBreakdown!;
  const canReceive = purchaseInvoiceCanReceiveGoods(invoice);
  const remainingReceive = purchaseInvoiceOutstandingReceiveQty(invoice);

  function post() {
    try {
      postPurchaseInvoice(invoice!.id);
      toast.push(tif(locale, "pi.post"));
    } catch (e) {
      toast.push(
        e instanceof PurchaseInvoiceError
          ? purchaseInvoiceErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  const meta = [
    {
      label: tif(locale, "pi.supplier"),
      value: (
        <Link
          href={supplierDetailsHref(invoice.supplierId)}
          className="text-[var(--am-interactive)] hover:underline"
        >
          {locale === "ar" ? supplier?.nameAr : supplier?.nameEn}
        </Link>
      ),
    },
    {
      label: locale === "ar" ? "المصدر" : "Origin",
      value: tif(
        locale,
        invoice.origin === "direct" ? "pi.origin.direct" : "pi.origin.matched",
      ),
    },
    {
      label: tif(locale, "pi.po"),
      value: (
        <Link
          href={purchaseOrderDetailsHref(invoice.purchaseOrderId)}
          className="font-mono text-[var(--am-interactive)] hover:underline"
          dir="ltr"
        >
          {po?.number ?? invoice.purchaseOrderId}
        </Link>
      ),
    },
    {
      label: tif(locale, "pi.gr"),
      value: (
        <Link
          href={goodsReceiptsHref({ po: invoice.purchaseOrderId })}
          className="font-mono text-[var(--am-interactive)] hover:underline"
          dir="ltr"
        >
          {invoice.goodsReceiptIds.join(", ") ||
            (locale === "ar" ? "عرض الإيصالات" : "View receipts")}
        </Link>
      ),
    },
    {
      label: tif(locale, "pi.payment"),
      value: tif(
        locale,
        invoice.paymentMethod === "cash"
          ? "pi.payment.cash"
          : invoice.paymentMethod === "bank_transfer"
            ? "pi.payment.bank"
            : "pi.payment.credit",
      ),
    },
    {
      label: tif(locale, "pi.treasury"),
      value: treasuryBank ? (
        <Link href="/bank-accounts" className="text-[var(--am-interactive)] hover:underline">
          {treasuryName}
        </Link>
      ) : treasuryBox ? (
        <Link href="/cashboxes" className="text-[var(--am-interactive)] hover:underline">
          {treasuryName}
        </Link>
      ) : (
        treasuryName
      ),
    },
    {
      label: tif(locale, "pi.due"),
      value: (
        <span dir="ltr">{formatIsoDate(invoice.dueDate, locale)}</span>
      ),
    },
    {
      label: tif(locale, "pi.total"),
      value: (
        <span dir="ltr" className="font-semibold tabular-nums">
          {formatMoney(total, invoice.currency, locale)}
        </span>
      ),
    },
    {
      label: tif(locale, "pi.linkedPayments"),
      value: (
        <span dir="ltr" className="tabular-nums">
          {formatMoney(breakdown.linkedPayments, invoice.currency, locale)}
        </span>
      ),
    },
    {
      label: tif(locale, "pi.linkedOutstanding"),
      hint: tif(locale, "pi.linkedOutstanding.hint"),
      value: (
        <span dir="ltr" className="font-semibold tabular-nums">
          {formatMoney(breakdown.linkedOutstanding, invoice.currency, locale)}
        </span>
      ),
    },
    {
      label: tif(locale, "pi.fifoAbsorbed"),
      hint: tif(locale, "pi.fifoAbsorbed.hint"),
      value: (
        <span dir="ltr" className="tabular-nums">
          {formatMoney(breakdown.fifoAbsorbed, invoice.currency, locale)}
        </span>
      ),
    },
    {
      label: tif(locale, "pi.apAgingRemaining"),
      hint: tif(locale, "pi.apAgingRemaining.hint"),
      value: (
        <span
          dir="ltr"
          className="font-semibold tabular-nums text-[var(--am-blue-700)]"
        >
          {formatMoney(breakdown.apAgingRemaining, invoice.currency, locale)}
        </span>
      ),
    },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title font-mono" dir="ltr">
            {invoice.number}
          </h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            <span dir="ltr">{invoice.supplierInvoiceNumber || "—"}</span>
            {" · "}
            {match}
            {canReceive ? (
              <>
                {" · "}
                <span dir="ltr">
                  {locale === "ar"
                    ? `متبقي للاستلام: ${remainingReceive}`
                    : `Remaining to receive: ${remainingReceive}`}
                </span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
          <DocumentExportMenu
            getModel={() => buildPurchaseInvoiceDocument(invoice, locale)}
          />
          {invoice.status === "draft" ? (
            <button
              type="button"
              className="am-btn am-btn--primary"
              onClick={post}
            >
              {tif(locale, "pi.post")}
            </button>
          ) : null}
          {canReceive ? (
            <Link
              href={goodsReceiptsHref({ po: invoice.purchaseOrderId })}
              className="am-btn am-btn--primary"
            >
              {tif(locale, "pi.receive")}
            </Link>
          ) : null}
          {invoice.status === "posted" && invoice.outstandingAmount > 0.009 ? (
            <button
              type="button"
              className="am-btn am-btn--primary"
              onClick={() => setPayOpen(true)}
            >
              {tif(locale, "pi.pay")}
            </button>
          ) : null}
          <Link
            href={supplierDetailsHref(invoice.supplierId, { tab: "statement" })}
            className="am-btn am-btn--secondary"
          >
            {tif(locale, "pi.viewSupplier")}
          </Link>
          <Link
            href={purchaseOrderDetailsHref(invoice.purchaseOrderId)}
            className="am-btn am-btn--secondary"
          >
            {tif(locale, "pi.viewPo")}
          </Link>
          <Link
            href={goodsReceiptsHref({ po: invoice.purchaseOrderId })}
            className="am-btn am-btn--secondary"
          >
            {tif(locale, "pi.viewGr")}
          </Link>
          <Link href="/stock-movements" className="am-btn am-btn--secondary">
            {tif(locale, "pi.viewMovements")}
          </Link>
        </div>
      </div>

      <PageSurface fill={false}>
        <div className="border-b border-[var(--am-border-default)] px-4 py-2.5">
          <p className="text-[12px] font-semibold text-[var(--am-text-primary)]">
            {tif(locale, "pi.apBreakdownTitle")}
          </p>
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2 lg:grid-cols-3">
          {meta.map((row) => (
            <div key={row.label} className="min-w-0">
              <dt
                className="text-[11px] font-medium uppercase tracking-[0.04em] text-[var(--am-text-secondary)]"
                title={"hint" in row ? row.hint : undefined}
              >
                {row.label}
              </dt>
              <dd className="mt-1 truncate text-[13px] text-[var(--am-text-primary)]">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-[var(--am-border-default)]">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <h2 className="text-[12px] font-semibold text-[var(--am-text-primary)]">
              {tif(locale, "pi.lines")}
            </h2>
            <span
              className="text-[11px] text-[var(--am-text-secondary)]"
              dir="ltr"
            >
              {invoice.lines.length}
            </span>
          </div>
          <div className="am-table-scroll border-t border-[var(--am-border-default)]">
            <table className="w-full min-w-[36rem] table-fixed text-[12.5px]">
              <colgroup>
                <col className="w-[42%]" />
                <col className="w-[14%]" />
                <col className="w-[22%]" />
                <col className="w-[22%]" />
              </colgroup>
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5 text-start">
                    {tif(locale, "pi.col.item")}
                  </th>
                  <th className="px-3 py-2.5 text-end">
                    {tif(locale, "pi.col.qty")}
                  </th>
                  <th className="px-3 py-2.5 text-end">
                    {tif(locale, "pi.col.price")}
                  </th>
                  <th className="px-3 py-2.5 text-end">
                    {tif(locale, "pi.col.line")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => {
                  const item = getItemById(line.itemId);
                  const name =
                    locale === "ar"
                      ? (item?.nameAr ?? line.descriptionAr ?? line.itemCode)
                      : (item?.nameEn ?? line.descriptionEn ?? line.itemCode);
                  return (
                    <tr
                      key={line.id}
                      className="border-t border-[var(--am-border-default)]"
                    >
                      <td className="px-3 py-2.5">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <Link
                            href={itemDetailsHref(line.itemCode)}
                            className="font-mono text-[11px] text-[var(--am-interactive)] hover:underline"
                            dir="ltr"
                          >
                            {line.itemCode}
                          </Link>
                          <span className="truncate text-[12.5px] text-[var(--am-text-primary)]">
                            {name}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums">
                        <span dir="ltr">{line.quantity}</span>
                      </td>
                      <MoneyCell
                        amount={line.unitPrice}
                        currency={invoice.currency}
                        locale={locale}
                      />
                      <MoneyCell
                        amount={purchaseInvoiceLineTotal(line)}
                        currency={invoice.currency}
                        locale={locale}
                        strong
                      />
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
                  <td
                    colSpan={3}
                    className="px-3 py-2.5 text-end text-[11px] font-semibold text-[var(--am-text-secondary)]"
                  >
                    {tif(locale, "pi.total")}
                  </td>
                  <td className="px-3 py-2.5 text-end text-[13px] font-semibold tabular-nums">
                    <span dir="ltr">
                      {formatMoney(total, invoice.currency, locale)}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </PageSurface>

      {paymentVouchers.length > 0 ? (
        <PageSurface fill={false}>
          <div className="border-b border-[var(--am-border-default)] px-4 py-2.5">
            <p className="text-[12px] font-semibold text-[var(--am-text-primary)]">
              {tif(locale, "pi.linkedPayments")}
            </p>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {paymentVouchers.map((v) => (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-semibold" dir="ltr">
                    {v.number}
                  </p>
                  <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                    <span dir="ltr">
                      {formatIsoDate(v.documentDate, locale)}
                    </span>
                    {" · "}
                    <span dir="ltr">
                      {formatMoney(v.amount, v.currency, locale)}
                    </span>
                    {" · "}
                    {v.status}
                  </p>
                </div>
                <DocumentExportMenu
                  compact
                  getModel={() => buildReceiptPaymentDocument(v, locale)}
                />
              </li>
            ))}
          </ul>
        </PageSurface>
      ) : null}

      <SupplierPaymentDialog
        open={payOpen}
        invoice={invoice}
        onClose={() => setPayOpen(false)}
      />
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
