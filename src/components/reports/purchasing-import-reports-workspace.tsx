"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif } from "@/i18n/import-finance";
import type { DateRangeValue } from "@/lib/date-range";
import {
  buildPurchasingImportReport,
  purchasingImportPoSummary,
  purchasingInvoiceSummary,
} from "@/lib/purchasing-import-reports";
import { useImportShipments } from "@/lib/import-shipments-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useLocale } from "@/providers/locale-provider";

export function PurchasingImportReportsWorkspace() {
  const { locale } = useLocale();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  useImportShipments();
  usePurchaseOrders();
  usePurchaseInvoices();
  const rows = useMemo(() => buildPurchasingImportReport(period), [period]);
  const po = useMemo(
    () => purchasingImportPoSummary(period, "employeeFacing"),
    [period],
  );
  const invoices = useMemo(() => purchasingInvoiceSummary(period), [period]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "rpt.pi.title")}</h1>
        <div className="flex gap-2 items-center">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button type="button" className="am-btn am-btn--secondary">
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "rpt.export")}
          </button>
        </div>
      </div>
      <p className="text-[12px] text-[var(--am-text-secondary)]" dir="ltr">
        PI posted: {invoices.postedCount} · Legacy PO: {po.count} · PO total:{" "}
        {po.total}
      </p>
      <PageSurface fill={false}>
        <table className="w-full text-[12.5px]">
          <thead className="am-table-head">
            <tr>
              <th className="px-3 py-2 text-start">Shipment</th>
              <th className="px-3 py-2 text-start">Goods</th>
              <th className="px-3 py-2 text-start">Charges</th>
              <th className="px-3 py-2 text-start">GRs</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.shipmentNumber} className="border-t border-[var(--am-border-default)]">
                <td className="px-3 py-2 font-mono" dir="ltr">{r.shipmentNumber}</td>
                <td className="px-3 py-2" dir="ltr">{r.goodsValue}</td>
                <td className="px-3 py-2" dir="ltr">{r.importCharges}</td>
                <td className="px-3 py-2" dir="ltr">{r.grCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </PageSurface>
    </PageFrame>
  );
}