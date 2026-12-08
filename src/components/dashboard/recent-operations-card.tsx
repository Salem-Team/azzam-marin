"use client";

import { useMemo } from "react";
import { ClipboardList } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import {
  RecordCardLink,
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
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

  const rows = useMemo(() => {
    const next: OperationRow[] = [];

    for (const po of orders) {
      if (po.status === "cancelled") continue;
      const meta = poStatusMeta(po.status);
      const amount = purchaseOrderTotal(po);
      next.push({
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
      next.push({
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
      ? next.filter((r) => isoDateInRange(r.date, period))
      : next;

    return scoped
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [orders, invoices, period]);

  const empty = (
    <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
      {locale === "ar"
        ? "لا توجد عمليات في الفترة المحددة."
        : "No operations in the selected period."}
    </p>
  );

  const mobileList = (
    <ul className="divide-y divide-[var(--am-border-default)] @[560px]/ops:hidden">
      {rows.map((row) => {
        const operation = locale === "ar" ? row.operationAr : row.operationEn;
        const statusLabel = locale === "ar" ? row.statusAr : row.statusEn;
        return (
          <li key={row.id}>
            <RecordCardLink
              href={row.href}
              label={`${td(locale, "dash.goTo")} ${row.id}`}
              className="flex flex-col gap-2 px-3.5 py-3 sm:px-4"
            >
              <div className="flex min-w-0 items-start justify-between gap-2">
                <div className="min-w-0">
                  <p
                    dir="ltr"
                    className="truncate text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]"
                  >
                    {row.id}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] font-medium text-[var(--am-text-secondary)]">
                    {operation}
                  </p>
                </div>
                <StatusBadge label={statusLabel} tone={row.tone} />
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 text-[12px]">
                <span
                  dir="ltr"
                  className="tabular-nums text-[var(--am-text-secondary)]"
                >
                  {formatIsoDate(row.date, locale)}
                </span>
                <span className="am-text-financial font-semibold tabular-nums text-[var(--am-text-primary)]">
                  {row.amountEgp == null
                    ? "—"
                    : formatEgp(row.amountEgp, locale)}
                </span>
              </div>
            </RecordCardLink>
          </li>
        );
      })}
    </ul>
  );

  const table = (
    <div className="hidden min-w-0 @[560px]/ops:block">
      <div className="am-table-scroll">
        <table className="w-full min-w-0 table-fixed border-collapse text-start text-[12px] xl:text-[12.5px]">
          <colgroup>
            <col className="w-[20%]" />
            <col className="w-[24%]" />
            <col className="w-[18%]" />
            <col className="w-[20%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            <tr className="am-table-head">
              <th className="px-3 py-2.5 font-semibold xl:px-3.5">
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
              <th className="px-3 py-2.5 text-end font-semibold xl:px-3.5">
                {td(locale, "ops.col.status")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const operation =
                locale === "ar" ? row.operationAr : row.operationEn;
              const statusLabel =
                locale === "ar" ? row.statusAr : row.statusEn;

              return (
                <RecordTableRow
                  key={row.id}
                  className={cn(
                    "am-table-row-hover",
                    index === 0 && "border-t-0",
                  )}
                >
                  <td className="relative px-3 py-2.5 xl:px-3.5 xl:py-3">
                    <StretchedRecordLink
                      href={row.href}
                      label={`${td(locale, "dash.goTo")} ${row.id}`}
                    >
                      <span
                        dir="ltr"
                        className="block truncate font-bold tabular-nums text-[var(--am-text-primary)]"
                      >
                        {row.id}
                      </span>
                    </StretchedRecordLink>
                  </td>
                  <td className="truncate px-2 py-2.5 font-medium text-[var(--am-text-primary)] xl:py-3">
                    {operation}
                  </td>
                  <td className="px-2 py-2.5 text-[var(--am-text-secondary)] xl:py-3">
                    <span dir="ltr" className="tabular-nums">
                      {formatIsoDate(row.date, locale)}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)] xl:py-3">
                    {row.amountEgp == null
                      ? "—"
                      : formatEgp(row.amountEgp, locale)}
                  </td>
                  <td className="px-3 py-2.5 text-end xl:px-3.5 xl:py-3">
                    <StatusBadge label={statusLabel} tone={row.tone} />
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <DashboardCard
      title={td(locale, "ops.title")}
      href="/audit-log"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "ops.title")}`}
      icon={<ClipboardList className="size-3.5" aria-hidden />}
      headerTone="navy"
      bodyClassName="flex min-w-0 flex-col p-0"
      className="@container/ops min-w-0"
      action={
        <ViewAllLink
          href="/audit-log"
          label={td(locale, "po.viewAll")}
          tone="onNavy"
        />
      }
    >
      {rows.length === 0 ? (
        empty
      ) : (
        <>
          {mobileList}
          {table}
        </>
      )}
    </DashboardCard>
  );
}
