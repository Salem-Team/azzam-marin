"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatMoney } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { listImportShipments } from "@/lib/import-shipments-store";
import { listPurchaseOrders } from "@/lib/purchase-orders-store";
import {
  buildPurchasingImportReport,
  purchasingInvoiceSummary,
  purchasingPoStatusCounts,
  purchasingPoTotalsByCurrency,
} from "@/lib/purchasing-import-reports";
import { useLocale } from "@/providers/locale-provider";

function PurchasingImportReportInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();

  const summary = useMemo(() => {
    const legacyPos = listPurchaseOrders().filter((po) => {
      if (po.origin === "direct_invoice") return false;
      if (period && !isoDateInRange(po.orderDate, period)) return false;
      return true;
    });
    const grs = listGoodsReceipts().filter((gr) => {
      const d = gr.receiptDate ?? gr.createdAt?.slice(0, 10);
      if (period && d && !isoDateInRange(d, period)) return false;
      return true;
    });
    const ships = listImportShipments().filter((s) => {
      const d = s.expectedArrivalDate || s.createdAt.slice(0, 10);
      if (period && !isoDateInRange(d, period)) return false;
      return true;
    });
    const byCurrency = purchasingPoTotalsByCurrency(period, "employeeFacing");
    const usd = byCurrency.find((r) => r.currency === "USD")?.total ?? 0;
    const egp = byCurrency.find((r) => r.currency === "EGP")?.total ?? 0;
    const status = purchasingPoStatusCounts(period, "all");
    const invoices = purchasingInvoiceSummary(period);
    const open =
      status.draft +
      status.submitted +
      status.approved +
      status.partially_received;
    return {
      poCount: legacyPos.length,
      usd,
      egp,
      grCount: grs.length,
      shipCount: ships.length,
      open,
      partial: status.partially_received,
      received: status.received,
      openQty: status.openQty,
      receivedQty: status.receivedQty,
      invoices,
    };
  }, [period]);

  const shipmentRows = useMemo(
    () => buildPurchasingImportReport(period),
    [period],
  );

  function exportCsv() {
    const headers =
      locale === "ar"
        ? ["الشحنة", "المورد", "أمر الشراء", "الحالة", "قيمة البضاعة", "تكاليف", "استلامات"]
        : [
            "Shipment",
            "Supplier",
            "PO",
            "Status",
            "Goods value",
            "Charges",
            "GR count",
          ];
    const lines = [
      headers.map((h) => `"${h}"`).join(","),
      ...shipmentRows.map((r) =>
        [
          r.shipmentNumber,
          r.supplierId,
          r.poId,
          r.status,
          String(r.goodsValue),
          String(r.importCharges),
          String(r.grCount),
        ]
          .map((c) => `"${c.replace(/"/g, '""')}"`)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-purchasing-import-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "rpt.pi.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={exportCsv}
            disabled={shipmentRows.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {to(locale, "ops.export")}
          </button>
        </div>
      </div>
      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "فواتير الشراء (مرحّلة)" : "Purchase invoices (posted)"}
          </p>
          <p className="mt-2 text-[18px] font-bold" dir="ltr">
            {summary.invoices.postedCount}
          </p>
          <p className="mt-1 text-[12px]" dir="ltr">
            {formatMoney(summary.invoices.postedTotalUsd, "USD", locale)} ·{" "}
            {formatMoney(summary.invoices.postedTotalEgp, "EGP", locale)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--am-text-secondary)]" dir="ltr">
            {locale === "ar" ? "مسودة" : "Draft"}: {summary.invoices.draftCount}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "أوامر شراء قديمة (يدوية)"
              : "Legacy purchase orders (manual)"}
          </p>
          <p className="mt-2 text-[18px] font-bold" dir="ltr">
            {summary.poCount}
          </p>
          <p className="mt-1 text-[12px]" dir="ltr">
            {formatMoney(summary.usd, "USD", locale)} ·{" "}
            {formatMoney(summary.egp, "EGP", locale)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "مفتوحة / جزئية / مستلمة" : "Open / Partial / Received"}
          </p>
          <p className="mt-2 text-[18px] font-bold tabular-nums" dir="ltr">
            {summary.open} / {summary.partial} / {summary.received}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "استلامات" : "Goods receipts"}
          </p>
          <p className="mt-2 text-[18px] font-bold" dir="ltr">
            {summary.grCount}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar" ? "شحنات استيراد" : "Import shipments"}
          </p>
          <p className="mt-2 text-[18px] font-bold" dir="ltr">
            {summary.shipCount}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "كمية مستلمة / متبقية"
              : "Received qty / outstanding"}
          </p>
          <p className="mt-2 text-[18px] font-bold tabular-nums" dir="ltr">
            {summary.receivedQty} / {summary.openQty}
          </p>
        </PageSurface>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {shipmentRows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {locale === "ar"
              ? "لا توجد شحنات استيراد في الفترة."
              : "No import shipments in this period."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "الشحنة" : "Shipment"}
                  </th>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "أمر الشراء" : "PO"}
                  </th>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "الحالة" : "Status"}
                  </th>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "قيمة البضاعة" : "Goods"}
                  </th>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "تكاليف" : "Charges"}
                  </th>
                  <th className="px-3 py-2.5">
                    {locale === "ar" ? "استلامات" : "GRs"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shipmentRows.map((r) => (
                  <tr
                    key={r.shipmentNumber}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2.5 font-mono" dir="ltr">
                      {r.shipmentNumber}
                    </td>
                    <td className="px-3 py-2.5 font-mono" dir="ltr">
                      {r.poId || "—"}
                    </td>
                    <td className="px-3 py-2.5">{r.status}</td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {formatMoney(r.goodsValue, "USD", locale)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {formatMoney(r.importCharges, "USD", locale)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {r.grCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>
    </PageFrame>
  );
}

export function PurchasingImportReportWorkspace() {
  return (
    <ToastProvider>
      <PurchasingImportReportInner />
    </ToastProvider>
  );
}
