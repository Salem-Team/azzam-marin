"use client";

import { Download } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import { buildFinancialSnapshot, exportFinancialSnapshotCsv } from "@/lib/financial-reports";
import { formatMoney } from "@/lib/format";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useCustomers } from "@/lib/customers-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

export function FinancialReportsWorkspace() {
  const { locale } = useLocale();
  useCashboxes();
  useBankAccounts();
  useCustomers();
  useSuppliers();
  useReceiptsPayments();
  const rows = buildFinancialSnapshot();

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "rpt.fin.title")}</h1>
        <button
          type="button"
          className="am-btn am-btn--secondary"
          onClick={() => {
            const blob = new Blob([exportFinancialSnapshotCsv(rows)], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "financial-snapshot.csv";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download className="size-3.5" aria-hidden />
          {tif(locale, "rpt.export")}
        </button>
      </div>
      <PageSurface fill={false}>
        <table className="w-full text-[12.5px]">
          <tbody>
            {rows.map((r) => (
              <tr key={r.labelEn} className="border-t border-[var(--am-border-default)]">
                <td className="px-3 py-2">{locale === "ar" ? r.labelAr : r.labelEn}</td>
                <td className="px-3 py-2" dir="ltr">
                  {r.usd ? formatMoney(r.usd, "USD", locale) : formatMoney(r.egp, "EGP", locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </PageSurface>
    </PageFrame>
  );
}