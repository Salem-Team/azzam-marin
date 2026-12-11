"use client";

import { useMemo } from "react";
import { Ship } from "lucide-react";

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
  purchaseInvoiceTotal,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  purchaseInvoiceDetailsHref,
  salesInvoicesHref,
} from "@/lib/record-routes";
import {
  salesInvoiceTotal,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import type { PurchaseInvoiceStatus } from "@/types/purchase-invoice";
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

function piStatusMeta(status: PurchaseInvoiceStatus): {
  statusEn: string;
  statusAr: string;
  tone: StatusTone;
} {
  switch (status) {
    case "posted":
      return { statusEn: "Posted", statusAr: "مرحّل", tone: "finance" };
    case "void":
      return { statusEn: "Void", statusAr: "ملغى", tone: "out" };
    default:
      return { statusEn: "Draft", statusAr: "مسودة", tone: "pending" };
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
  const purchaseInvoices = usePurchaseInvoices();
  const invoices = useSalesInvoices();

  const rows = useMemo(() => {
    const next: OperationRow[] = [];

    for (const pi of purchaseInvoices) {
      if (pi.status === "void") continue;
      const meta = piStatusMeta(pi.status);
      const amount = purchaseInvoiceTotal(pi);
      next.push({
        id: pi.number || pi.id,
        href: purchaseInvoiceDetailsHref(pi.id),
        operationEn: "Purchase invoice",
        operationAr: "فاتورة شراء",
        date: pi.invoiceDate || pi.updatedAt,
        amountEgp: toEgp(amount, pi.currency, pi.invoiceDate || pi.updatedAt),
        ...meta,
      });
    }

    for (const inv of invoices) {
      if (inv.status === "cancelled") continue;
      const meta = invStatusMeta(inv.status);
      const amount = salesInvoiceTotal(inv);
      next.push({
        id: inv.number || inv.id,
        href: salesInvoicesHref({ highlight: inv.id }),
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
  }, [purchaseInvoices, invoices, period]);

  const empty = (
    <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
      {locale === "ar"
        ? "لا توجد عمليات في الفترة المحددة."
        : "No operations in the selected period."}
    </p>
  );

  const mobileList = (
    <ul className="divide-y divide-[var(--am-border-default)] @[380px]/ops:hidden">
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
    <div className="hidden min-w-0 px-2.5 pt-2 @[380px]/ops:block">
      <div className="am-table-scroll">
        <table className="w-full min-w-0 table-fixed border-separate border-spacing-0 text-start text-[12px] xl:text-[12.5px]">
          <colgroup>
            <col className="w-[6%]" />
            <col className="w-[33%]" />
            <col className="w-[22%]" />
            <col className="w-[21%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            <tr className="bg-[color-mix(in_srgb,var(--am-blue-700)_9%,var(--am-surface-raised))] text-[11.5px] text-[var(--am-text-primary)] [&>th:first-child]:rounded-s-[8px] [&>th:last-child]:rounded-e-[8px]">
              <th className="px-2 py-2 text-center font-bold">#</th>
              <th className="px-2 py-2 text-start font-bold">
                {td(locale, "ops.col.operation")}
              </th>
              <th className="px-2 py-2 text-center font-bold">
                {td(locale, "ops.col.date")}
              </th>
              <th className="px-2 py-2 text-center font-bold">
                {td(locale, "ops.col.amount")}
              </th>
              <th className="px-2 py-2 text-center font-bold">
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
                    "am-table-row-hover [&>td]:border-b [&>td]:border-[var(--am-border-default)] last:[&>td]:border-b-0",
                  )}
                >
                  <td className="relative px-2 py-2 text-center font-semibold tabular-nums text-[var(--am-text-secondary)] xl:py-2.5">
                    <StretchedRecordLink
                      href={row.href}
                      label={`${td(locale, "dash.goTo")} ${row.id}`}
                    >
                      {index + 1}
                    </StretchedRecordLink>
                  </td>
                  <td
                    className="truncate whitespace-nowrap px-2 py-2 font-semibold text-[var(--am-text-primary)] xl:py-2.5"
                    title={`${operation} ${row.id}`}
                  >
                    {operation}{" "}
                    <span dir="ltr" className="tabular-nums">
                      {row.id}
                    </span>
                  </td>
                  <td className="truncate whitespace-nowrap px-1.5 py-2 text-center text-[11.5px] text-[var(--am-text-secondary)] xl:py-2.5">
                    <span dir="ltr" className="tabular-nums">
                      {formatIsoDate(row.date, locale)}
                    </span>
                  </td>
                  <td className="truncate whitespace-nowrap px-1.5 py-2 text-center font-semibold tabular-nums text-[var(--am-text-primary)] xl:py-2.5">
                    <span dir="ltr">
                      {row.amountEgp == null
                        ? "—"
                        : formatEgp(row.amountEgp, locale)}
                    </span>
                  </td>
                  <td className="px-1 py-2 text-center xl:py-2.5">
                    <StatusBadge
                      label={statusLabel}
                      tone={row.tone}
                      className="rounded-[6px] px-2 xl:px-2.5"
                    />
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
      icon={<Ship className="size-3.5" aria-hidden />}
      headerTone="plain"
      bodyClassName="flex min-w-0 flex-col p-0"
      className="@container/ops min-w-0"
      action={
        <ViewAllLink
          href="/audit-log"
          label={td(locale, "po.viewAll")}
          tone="pill"
        />
      }
    >
      {rows.length === 0 ? empty : (
        <>
          {mobileList}
          {table}
        </>
      )}
    </DashboardCard>
  );
}
