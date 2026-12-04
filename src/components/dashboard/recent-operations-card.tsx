"use client";

import { useMemo } from "react";
import { ClipboardList } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import {
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { RECENT_OPERATIONS } from "@/config/mock-dashboard";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { convertUsdToEgp } from "@/lib/exchange-rates-store";
import { formatEgp, formatIsoDate } from "@/lib/format";
import {
  purchaseOrderTotal,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import { purchaseOrderDetailsHref } from "@/lib/record-routes";
import {
  salesInvoiceTotal,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import type { PurchaseOrderStatus } from "@/types/purchase-order";
import type { SalesInvoiceStatus } from "@/types/sales";
import { useLocale } from "@/providers/locale-provider";

interface OperationRow {
  id: string;
  href: string;
  operationEn: string;
  operationAr: string;
  date: string;
  amountEgp: number | null;
  statusEn: string;
  statusAr: string;
  tone: StatusTone;
}

function poStatusMeta(status: PurchaseOrderStatus): {
  statusEn: string;
  statusAr: string;
  tone: StatusTone;
} {
  switch (status) {
    case "approved":
      return { statusEn: "Approved", statusAr: "معتمد", tone: "approved" };
    case "partially_received":
      return {
        statusEn: "In transit",
        statusAr: "قيد الشحن",
        tone: "inTransit",
      };
    case "received":
      return {
        statusEn: "Delivered",
        statusAr: "تم التسليم",
        tone: "delivered",
      };
    case "submitted":
      return { statusEn: "Submitted", statusAr: "مُرسل", tone: "pending" };
    case "cancelled":
      return { statusEn: "Cancelled", statusAr: "ملغى", tone: "out" };
    default:
      return { statusEn: "Pending", statusAr: "قيد الانتظار", tone: "pending" };
  }
}

function invStatusMeta(status: SalesInvoiceStatus): {
  statusEn: string;
  statusAr: string;
  tone: StatusTone;
} {
  switch (status) {
    case "posted":
      return { statusEn: "Posted", statusAr: "مرحّل", tone: "finance" };
    case "cancelled":
      return { statusEn: "Cancelled", statusAr: "ملغى", tone: "out" };
    default:
      return { statusEn: "Draft", statusAr: "مسودة", tone: "pending" };
  }
}

function toEgp(
  amount: number,
  currency: "USD" | "EGP",
  asOf: string,
): number | null {
  if (currency === "EGP") return amount;
  return convertUsdToEgp(amount, asOf);
}

export function RecentOperationsCard({
  period,
}: {
  period?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const orders = usePurchaseOrders();
  const invoices = useSalesInvoices();

  const liveRows = useMemo(() => {
    const rows: OperationRow[] = [];

    for (const po of orders) {
      if (po.status === "cancelled") continue;
      const meta = poStatusMeta(po.status);
      const amount = purchaseOrderTotal(po);
      rows.push({
        id: po.number || po.id,
        href: purchaseOrderDetailsHref(po.id),
        operationEn: "Purchase order",
        operationAr: "أمر شراء",
        date: po.orderDate || po.updatedAt,
        amountEgp: toEgp(amount, po.currency, po.orderDate || po.updatedAt),
        ...meta,
      });
    }

    for (const inv of invoices) {
      if (inv.status === "cancelled") continue;
      const meta = invStatusMeta(inv.status);
      const amount = salesInvoiceTotal(inv);
      rows.push({
        id: inv.number || inv.id,
        href: "/sales-invoices",
        operationEn: "Sales invoice",
        operationAr: "فاتورة مبيعات",
        date: inv.invoiceDate || inv.updatedAt,
        amountEgp: toEgp(
          amount,
          inv.currency,
          inv.invoiceDate || inv.updatedAt,
        ),
        ...meta,
      });
    }

    const scoped = period
      ? rows.filter((r) => isoDateInRange(r.date, period))
      : rows;

    return scoped
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [orders, invoices, period]);

  const rows =
    liveRows.length > 0
      ? liveRows
      : RECENT_OPERATIONS.map((row) => ({
          id: row.id,
          href: undefined as string | undefined,
          operationEn: row.operationEn,
          operationAr: row.operationAr,
          date: row.date,
          amountEgp: row.amountEgp,
          statusEn: row.statusEn,
          statusAr: row.statusAr,
          tone: row.tone,
        }));

  return (
    <DashboardCard
      title={td(locale, "ops.title")}
      href="/audit-log"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "ops.title")}`}
      icon={<ClipboardList className="size-3.5" aria-hidden />}
      bodyClassName="flex flex-col p-0"
      action={
        <ViewAllLink href="/audit-log" label={td(locale, "po.viewAll")} />
      }
    >
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[520px] table-fixed border-collapse text-start text-[12.5px]">
          <colgroup>
            <col className="w-[18%]" />
            <col className="w-[26%]" />
            <col className="w-[18%]" />
            <col className="w-[20%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            <tr className="bg-[color-mix(in_srgb,var(--am-blue-100)_88%,var(--am-surface-raised))] text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <th className="px-3.5 py-2.5 font-semibold">
                {td(locale, "ops.col.id")}
              </th>
              <th className="px-2 py-2.5 font-semibold">
                {td(locale, "ops.col.operation")}
              </th>
              <th className="px-2 py-2.5 font-semibold">
                {td(locale, "ops.col.date")}
              </th>
              <th className="px-2 py-2.5 text-end font-semibold">
                {td(locale, "ops.col.amount")}
              </th>
              <th className="px-3.5 py-2.5 text-end font-semibold">
                {td(locale, "ops.col.status")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const amount =
                "amountEgp" in row
                  ? row.amountEgp
                  : (row as { amountEgp: number | null }).amountEgp;
              const statusLabel =
                locale === "ar" ? row.statusAr : row.statusEn;
              const operation =
                locale === "ar" ? row.operationAr : row.operationEn;
              const href = "href" in row ? row.href : undefined;

              return (
                <RecordTableRow
                  key={row.id}
                  className={cn(
                    index === 0 && "border-t-0",
                  )}
                >
                  <td className="relative px-3.5 py-3">
                    {href ? (
                      <StretchedRecordLink
                        href={href}
                        label={`${td(locale, "dash.goTo")} ${row.id}`}
                      >
                        <span
                          dir="ltr"
                          className="font-bold tabular-nums text-[var(--am-text-primary)]"
                        >
                          {row.id}
                        </span>
                      </StretchedRecordLink>
                    ) : (
                      <span
                        dir="ltr"
                        className="font-bold tabular-nums text-[var(--am-text-primary)]"
                      >
                        {row.id}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-3 font-medium text-[var(--am-text-primary)]">
                    {operation}
                  </td>
                  <td className="px-2 py-3 text-[var(--am-text-secondary)]">
                    <span dir="ltr">{formatIsoDate(row.date, locale)}</span>
                  </td>
                  <td className="px-2 py-3 text-end font-semibold tabular-nums text-[var(--am-text-primary)]">
                    {amount == null ? "—" : formatEgp(amount, locale)}
                  </td>
                  <td className="px-3.5 py-3 text-end">
                    <StatusBadge label={statusLabel} tone={row.tone} />
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </DashboardCard>
  );
}
