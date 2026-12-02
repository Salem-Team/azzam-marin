"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tsr } from "@/i18n/sales-reports";
import { tsl, type SalesKey } from "@/i18n/sales";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatMoney } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import {
  netSoldQuantityByItem,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import {
  salesInvoiceTotal,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { SalesInvoiceStatus } from "@/types/sales";
import { cn } from "@/lib/cn";

type SalesReportTab = "invoice-summary" | "sales-by-customer" | "net-sold-by-item";

const TABS: SalesReportTab[] = [
  "invoice-summary",
  "sales-by-customer",
  "net-sold-by-item",
];

const STATUS_ORDER: SalesInvoiceStatus[] = ["draft", "posted", "cancelled"];

function tabLabel(locale: "en" | "ar", tab: SalesReportTab): string {
  const map: Record<SalesReportTab, Parameters<typeof tsr>[1]> = {
    "invoice-summary": "srp.tab.invoiceSummary",
    "sales-by-customer": "srp.tab.salesByCustomer",
    "net-sold-by-item": "srp.tab.netSoldByItem",
  };
  return tsr(locale, map[tab]);
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ReportsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const invoices = useSalesInvoices();
  useItems();
  const warehouses = useWarehouses();
  useSalesReturns();

  const [tab, setTab] = useState<SalesReportTab>("invoice-summary");
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const [warehouseId, setWarehouseId] = useState("");

  const inputClass =
    "am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[12.5px]";

  const periodInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (!isoDateInRange(inv.invoiceDate, period)) return false;
      if (warehouseId && inv.warehouseId !== warehouseId) return false;
      return true;
    });
  }, [invoices, period, warehouseId]);

  const invoiceSummary = useMemo(() => {
    const byStatus = new Map<
      SalesInvoiceStatus,
      { count: number; total: number }
    >();
    for (const s of STATUS_ORDER) byStatus.set(s, { count: 0, total: 0 });
    for (const inv of periodInvoices) {
      const row = byStatus.get(inv.status) ?? { count: 0, total: 0 };
      row.count += 1;
      row.total += salesInvoiceTotal(inv);
      byStatus.set(inv.status, row);
    }
    return STATUS_ORDER.map((status) => ({
      status,
      ...byStatus.get(status)!,
    }));
  }, [periodInvoices]);

  const salesByCustomer = useMemo(() => {
    const map = new Map<
      string,
      { count: number; total: number; currency: string }
    >();
    for (const inv of periodInvoices) {
      if (inv.status !== "posted") continue;
      const cur = map.get(inv.customerId) ?? {
        count: 0,
        total: 0,
        currency: inv.currency,
      };
      cur.count += 1;
      cur.total += salesInvoiceTotal(inv);
      if (cur.currency !== inv.currency) cur.currency = "mixed";
      map.set(inv.customerId, cur);
    }
    return [...map.entries()]
      .map(([customerId, agg]) => {
        const customer = getCustomerById(customerId);
        return {
          customerId,
          name: customer
            ? locale === "ar"
              ? customer.nameAr
              : customer.nameEn
            : customerId,
          count: agg.count,
          total: agg.total,
          currency: agg.currency,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [periodInvoices, locale]);

  const netSoldRows = useMemo(() => {
    const fromIso = period.start.toISOString().slice(0, 10);
    const toIso = period.end.toISOString().slice(0, 10);
    const net = netSoldQuantityByItem({
      warehouseId: warehouseId || undefined,
      fromIso,
      toIso,
    });
    return [...net.entries()]
      .map(([itemId, qty]) => {
        const item = getItemById(itemId);
        return {
          itemId,
          itemCode: item?.itemCode ?? itemId,
          name: item
            ? locale === "ar"
              ? item.nameAr
              : item.nameEn
            : itemId,
          qty,
        };
      })
      .sort((a, b) => b.qty - a.qty);
  }, [period, warehouseId, locale]);

  const hasRows =
    tab === "invoice-summary"
      ? invoiceSummary.some((r) => r.count > 0)
      : tab === "sales-by-customer"
        ? salesByCustomer.length > 0
        : netSoldRows.length > 0;

  function onExport() {
    let lines: string[] = [];
    let name = "sales-report.csv";
    if (tab === "invoice-summary") {
      const headers =
        locale === "ar"
          ? ["الحالة", "العدد", "الإجمالي"]
          : ["Status", "Count", "Total"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of invoiceSummary) {
        if (row.count === 0) continue;
        lines.push(
          [
            tsl(locale, `si.status.${row.status}` as SalesKey),
            String(row.count),
            String(row.total),
          ]
            .map(csvCell)
            .join(","),
        );
      }
      name = `sales-invoice-summary-${todayIsoDate()}.csv`;
    } else if (tab === "sales-by-customer") {
      const headers =
        locale === "ar"
          ? ["العميل", "فواتير", "الإجمالي"]
          : ["Customer", "Invoices", "Total"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of salesByCustomer) {
        lines.push(
          [row.name, String(row.count), String(row.total)]
            .map(csvCell)
            .join(","),
        );
      }
      name = `sales-by-customer-${todayIsoDate()}.csv`;
    } else {
      const headers =
        locale === "ar"
          ? ["كود الصنف", "الصنف", "صافي الكمية"]
          : ["Item code", "Item", "Net qty"];
      lines = [headers.map(csvCell).join(",")];
      for (const row of netSoldRows) {
        lines.push(
          [row.itemCode, row.name, String(row.qty)].map(csvCell).join(","),
        );
      }
      name = `net-sold-by-item-${todayIsoDate()}.csv`;
    }
    if (lines.length <= 1) return;
    downloadCsv(name, lines.join("\n"));
    toast.push(tsr(locale, "srp.toast.exported"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="am-text-page-title">{tsr(locale, "srp.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <select
            className={inputClass}
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label={tsr(locale, "srp.allWarehouses")}
          >
            <option value="">{tsr(locale, "srp.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === "ar" ? w.nameAr : w.nameEn} ({w.code})
              </option>
            ))}
          </select>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
            onClick={onExport}
            disabled={!hasRows}
          >
            <Download className="size-3.5" aria-hidden />
            {tsr(locale, "srp.export")}
          </button>
        </div>
      </div>

      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {tsr(locale, "srp.mixedCurrencyNote")}
      </p>

      <h2 className="sr-only" id="sales-report-tabs">
        {tsr(locale, "srp.title")}
      </h2>
      <div
        className="flex flex-wrap gap-1 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1"
        role="tablist"
        aria-labelledby="sales-report-tabs"
      >
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={cn(
              "am-focus-ring rounded-[var(--am-radius-sm)] px-3 py-1.5 text-[12.5px] font-semibold am-transition-colors",
              tab === t
                ? "bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
            onClick={() => setTab(t)}
          >
            {tabLabel(locale, t)}
          </button>
        ))}
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {!hasRows ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tsr(locale, "srp.empty")}
          </p>
        ) : tab === "invoice-summary" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-start text-[12.5px]">
              <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.status")}</th>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.count")}</th>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.total")}</th>
                </tr>
              </thead>
              <tbody>
                {invoiceSummary
                  .filter((r) => r.count > 0)
                  .map((r) => (
                    <tr
                      key={r.status}
                      className="border-t border-[var(--am-border-default)]"
                    >
                      <td className="px-3 py-2.5 font-semibold">
                        {tsl(locale, `si.status.${r.status}` as SalesKey)}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                        {r.count}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                        {formatMoney(r.total, "USD", locale)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : tab === "sales-by-customer" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-start text-[12.5px]">
              <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">
                    {tsr(locale, "srp.col.customer")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsr(locale, "srp.col.invoices")}
                  </th>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.total")}</th>
                </tr>
              </thead>
              <tbody>
                {salesByCustomer.map((r) => (
                  <tr
                    key={r.customerId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2.5 font-semibold">{r.name}</td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {r.count}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {r.currency === "mixed"
                        ? String(r.total)
                        : formatMoney(r.total, r.currency as "USD" | "EGP", locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-start text-[12.5px]">
              <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.item")}</th>
                  <th className="px-3 py-2.5">{tsr(locale, "srp.col.netQty")}</th>
                </tr>
              </thead>
              <tbody>
                {netSoldRows.map((r) => (
                  <tr
                    key={r.itemId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2.5">
                      <span className="font-mono text-[12px]" dir="ltr">
                        {r.itemCode}
                      </span>
                      <span className="mx-1.5 text-[var(--am-text-muted)]">·</span>
                      {r.name}
                    </td>
                    <td className="px-3 py-2.5 font-semibold tabular-nums" dir="ltr">
                      {r.qty}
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

export function SalesReportsWorkspace() {
  return (
    <ToastProvider>
      <ReportsInner />
    </ToastProvider>
  );
}