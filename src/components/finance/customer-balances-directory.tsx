"use client";

import Link from "next/link";
import { Download, Upload } from "lucide-react";
import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import {
  FinanceEmptyState,
  financeTableClass,
  financeTdClass,
  financeThClass,
  financeTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import { listArAgingRows } from "@/lib/customer-ar";
import { useCustomers } from "@/lib/customers-store";
import {
  isoDateInRange,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { customerDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

function bucketLabel(bucket: string, locale: "en" | "ar"): string {
  return agingBucketLabel(bucket, locale);
}

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const customers = useCustomers();
  const salesInvoices = useSalesInvoices();
  const salesReturns = useSalesReturns();
  const receipts = useReceiptsPayments();
  const [importOpen, setImportOpen] = useState(false);
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  // Defer store-backed rows until after mount so SSR HTML matches the first
  // client paint (avoids hydration mismatch when localStorage ≠ seed).
  const rows = useMemo(() => {
    void customers;
    void salesInvoices;
    void salesReturns;
    void receipts;
    return mounted ? buildCustomerBalanceRows() : [];
  }, [mounted, customers, salesInvoices, salesReturns, receipts]);
  const aging = useMemo(() => {
    void customers;
    void salesInvoices;
    void salesReturns;
    void receipts;
    return mounted
      ? listArAgingRows().filter(
          (r) => !period || isoDateInRange(r.invoiceDate, period),
        )
      : [];
  }, [mounted, customers, salesInvoices, salesReturns, receipts, period]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tif(locale, "bal.cust.title")}</h1>
          <p className="mt-1 max-w-xl text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "bal.creditSurplus.note")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "cb.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              const headers = [
                "code",
                "nameEn",
                "nameAr",
                "invoiced",
                "returned",
                "receipts",
                "balance",
                "creditSurplusUsd",
                "creditSurplusEgp",
              ];
              const lines = [headers.join(",")];
              for (const r of rows) {
                lines.push(
                  [
                    r.code,
                    r.nameEn,
                    r.nameAr,
                    r.invoicedTotal,
                    r.returnedCredits,
                    r.receiptsFromVouchers,
                    r.balance,
                    r.creditSurplusUsd,
                    r.creditSurplusEgp,
                  ]
                    .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                    .join(","),
                );
              }
              const blob = new Blob([lines.join("\n")], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "customer-balances.csv";
              a.click();
              URL.revokeObjectURL(url);
              toast.push(tif(locale, "cb.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "cb.export")}
          </button>
        </div>
      </div>
      <PageSurface fill={false} className="overflow-hidden">
        {!mounted ? (
          <div className="min-h-[8rem]" aria-hidden />
        ) : rows.length === 0 ? (
          <FinanceEmptyState
            message={tif(locale, "bal.empty")}
            actionHref="/customers"
            actionLabel={tif(locale, "fin.action.ar")}
          />
        ) : (
          <div className="am-table-scroll">
            <table className={financeTableClass}>
              <thead className={financeTheadClass}>
                <tr>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "bal.code")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "bal.name")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "bal.invoiced")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "bal.returned")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "bal.receipts")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "bal.balance")}
                  </th>
                  <th
                    className={`${financeThClass} text-end`}
                    title={tif(locale, "bal.creditSurplus.note")}
                  >
                    {tif(locale, "bal.creditSurplus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.customerId}
                    className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                  >
                    <td className={`${financeTdClass} font-mono`} dir="ltr">
                      <Link
                        href={customerDetailsHref(r.customerId, {
                          tab: "statement",
                        })}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {r.code}
                      </Link>
                    </td>
                    <td className={financeTdClass}>
                      {locale === "ar" ? r.nameAr : r.nameEn}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end`}
                      dir="ltr"
                    >
                      {formatMoney(r.invoicedUsd, "USD", locale)}
                      {r.invoicedEgp > 0
                        ? ` / ${formatMoney(r.invoicedEgp, "EGP", locale)}`
                        : ""}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end`}
                      dir="ltr"
                    >
                      {formatMoney(r.returnedUsd, "USD", locale)}
                      {r.returnedEgp > 0
                        ? ` / ${formatMoney(r.returnedEgp, "EGP", locale)}`
                        : ""}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end`}
                      dir="ltr"
                    >
                      {formatMoney(r.receiptsUsd, "USD", locale)}
                      {r.receiptsEgp > 0
                        ? ` / ${formatMoney(r.receiptsEgp, "EGP", locale)}`
                        : ""}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end font-semibold`}
                      dir="ltr"
                    >
                      {formatMoney(r.outstandingUsd, "USD", locale)}
                      {r.outstandingEgp > 0
                        ? ` / ${formatMoney(r.outstandingEgp, "EGP", locale)}`
                        : ""}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end`}
                      dir="ltr"
                    >
                      {r.creditSurplusUsd > 0 || r.creditSurplusEgp > 0
                        ? [
                            r.creditSurplusUsd > 0
                              ? formatMoney(r.creditSurplusUsd, "USD", locale)
                              : null,
                            r.creditSurplusEgp > 0
                              ? formatMoney(r.creditSurplusEgp, "EGP", locale)
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" / ")
                        : formatMoney(0, "USD", locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="border-b border-[var(--am-border-default)] px-3 py-2.5">
          <p className="text-[13px] font-semibold">{tif(locale, "ar.agingTitle")}</p>
          <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">
            {tif(locale, "fin.aging.creditOnly")}
          </p>
        </div>
        {!mounted ? (
          <div className="min-h-[6rem]" aria-hidden />
        ) : aging.length === 0 ? (
          <FinanceEmptyState message={tif(locale, "ar.agingEmpty")} />
        ) : (
          <div className="am-table-scroll">
            <table className={financeTableClass}>
              <thead className={financeTheadClass}>
                <tr>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "ar.col.invoice")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "ar.col.customer")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "ar.col.date")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "ar.col.outstanding")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "ar.col.bucket")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {aging.map((row) => (
                  <tr
                    key={row.invoiceId}
                    className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                  >
                    <td className={`${financeTdClass} font-mono`} dir="ltr">
                      {row.invoiceNumber}
                    </td>
                    <td className={financeTdClass}>
                      <Link
                        href={customerDetailsHref(row.customerId)}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {locale === "ar"
                          ? row.customerNameAr
                          : row.customerNameEn}
                      </Link>
                    </td>
                    <td className={financeTdClass} dir="ltr">
                      {formatIsoDate(row.invoiceDate, locale)}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end font-semibold`}
                      dir="ltr"
                    >
                      {formatMoney(
                        row.outstandingAmount,
                        row.currency,
                        locale,
                      )}
                    </td>
                    <td className={financeTdClass}>
                      {bucketLabel(row.bucket, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "cb.import")}
      >
        <p className="text-[13px]">{tif(locale, "cb.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function CustomerBalancesDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
