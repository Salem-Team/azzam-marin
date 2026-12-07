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
import { listApAgingRows } from "@/lib/accounts-payable";
import { agingBucketLabel } from "@/lib/aging-bucket-label";
import {
  isoDateInRange,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { buildSupplierBalanceRows } from "@/lib/finance-balances";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { supplierDetailsHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

function bucketLabel(bucket: string, locale: "en" | "ar"): string {
  return agingBucketLabel(bucket, locale);
}

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const suppliers = useSuppliers();
  const purchaseInvoices = usePurchaseInvoices();
  const receipts = useReceiptsPayments();
  const [importOpen, setImportOpen] = useState(false);
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const rows = useMemo(() => {
    void suppliers;
    void purchaseInvoices;
    void receipts;
    return mounted ? buildSupplierBalanceRows() : [];
  }, [mounted, suppliers, purchaseInvoices, receipts]);
  const aging = useMemo(() => {
    void suppliers;
    void purchaseInvoices;
    void receipts;
    return mounted
      ? listApAgingRows().filter(
          (r) => !period || isoDateInRange(r.dueDate, period),
        )
      : [];
  }, [mounted, suppliers, purchaseInvoices, receipts, period]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tif(locale, "bal.supp.title")}</h1>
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
                "outstandingUsd",
                "outstandingEgp",
                "payments",
                "poCommit",
              ];
              const lines = [headers.join(",")];
              for (const r of rows) {
                lines.push(
                  [
                    r.code,
                    r.nameEn,
                    r.nameAr,
                    r.outstandingUsd,
                    r.outstandingEgp,
                    r.paymentsFromVouchers,
                    r.poApprovedTotal,
                  ]
                    .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                    .join(","),
                );
              }
              const blob = new Blob([lines.join("\n")], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "supplier-balances.csv";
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
      <PageSurface fill={false}>
        {!mounted ? (
          <div className="min-h-[8rem]" aria-hidden />
        ) : rows.length === 0 ? (
          <FinanceEmptyState
            message={tif(locale, "bal.empty")}
            actionHref="/suppliers"
            actionLabel={tif(locale, "fin.action.ap")}
          />
        ) : (
        <div className="am-table-scroll">
          <table className={financeTableClass}>
            <thead className={financeTheadClass}>
              <tr>
                <th className={`${financeThClass} text-start`}>{tif(locale, "bal.code")}</th>
                <th className={`${financeThClass} text-start`}>{tif(locale, "bal.name")}</th>
                <th className={`${financeThClass} text-end`}>{tif(locale, "bal.poCommit")}</th>
                <th className={`${financeThClass} text-end`}>{tif(locale, "bal.invoiced")}</th>
                <th className={`${financeThClass} text-end`}>{tif(locale, "bal.payments")}</th>
                <th
                  className={`${financeThClass} text-end`}
                  title={tif(locale, "bal.balance.hint")}
                >
                  {tif(locale, "bal.balance")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.supplierId}
                  className="border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]"
                >
                  <td className={`${financeTdClass} font-mono`} dir="ltr">
                    <Link
                      href={supplierDetailsHref(r.supplierId, {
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
                    {formatMoney(r.poApprovedTotal, "USD", locale)}
                  </td>
                  <td
                    className={`${financeTdClass} am-text-financial text-end`}
                    dir="ltr"
                  >
                    {formatMoney(r.postedInvoicesUsd, "USD", locale)}
                    {r.postedInvoicesEgp > 0
                      ? ` / ${formatMoney(r.postedInvoicesEgp, "EGP", locale)}`
                      : ""}
                  </td>
                  <td
                    className={`${financeTdClass} am-text-financial text-end`}
                    dir="ltr"
                  >
                    {formatMoney(r.paymentsUsd, "USD", locale)}
                    {r.paymentsEgp > 0
                      ? ` / ${formatMoney(r.paymentsEgp, "EGP", locale)}`
                      : ""}
                  </td>
                  <td className={`${financeTdClass} am-text-financial text-end font-semibold`} dir="ltr">
                    {formatMoney(r.outstandingUsd, "USD", locale)}
                    {r.outstandingEgp > 0
                      ? ` / ${formatMoney(r.outstandingEgp, "EGP", locale)}`
                      : ""}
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
          <p className="text-[13px] font-semibold">{tif(locale, "pi.agingTitle")}</p>
          <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">
            {tif(locale, "fin.aging.filterHint")} · {tif(locale, "bal.balance.hint")}
          </p>
        </div>
        {!mounted ? (
          <div className="min-h-[6rem]" aria-hidden />
        ) : aging.length === 0 ? (
          <FinanceEmptyState
            message={tif(locale, "ap.agingEmpty")}
            actionHref="/suppliers"
            actionLabel={tif(locale, "fin.action.ap")}
          />
        ) : (
          <div className="am-table-scroll">
            <table className={financeTableClass}>
              <thead className={financeTheadClass}>
                <tr>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "ar.col.invoice")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "bal.name")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "pi.due")}
                  </th>
                  <th
                    className={`${financeThClass} text-end`}
                    title={tif(locale, "pi.apAgingRemaining.hint")}
                  >
                    {tif(locale, "bal.apAgingCol")}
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
                        href={supplierDetailsHref(row.supplierId)}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {locale === "ar"
                          ? row.supplierNameAr
                          : row.supplierNameEn}
                      </Link>
                    </td>
                    <td className={financeTdClass} dir="ltr">
                      {formatIsoDate(row.dueDate, locale)}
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

export function SupplierBalancesDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
