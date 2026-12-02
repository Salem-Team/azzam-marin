"use client";

import { Download, Upload } from "lucide-react";
import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import { formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const [importOpen, setImportOpen] = useState(false);
  const rows = buildCustomerBalanceRows();

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "bal.cust.title")}</h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "bal.methodNote")}
          </p>
        </div>
        <div className="flex gap-2">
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
              const headers = ["code", "nameEn", "nameAr", "invoiced", "receipts", "balance"];
              const lines = [headers.join(",")];
              for (const r of rows) {
                lines.push(
                  [r.code, r.nameEn, r.nameAr, r.invoicedTotal, r.receiptsFromVouchers, r.balance]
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
      <PageSurface fill={false}>
        {rows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "rp.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.code")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.name")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bal.invoiced")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bal.receipts")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bal.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.customerId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2 font-mono" dir="ltr">
                      {r.code}
                    </td>
                    <td className="px-3 py-2">
                      {locale === "ar" ? r.nameAr : r.nameEn}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {formatMoney(r.invoicedTotal, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {formatMoney(r.receiptsFromVouchers, "USD", locale)}
                    </td>
                    <td className="px-3 py-2 text-end font-semibold" dir="ltr">
                      {formatMoney(r.balance, "USD", locale)}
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
