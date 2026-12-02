"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileText, PackageCheck } from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { PageSurface } from "@/components/layout/page-frame";
import { to, type OpsKey } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import { formatDateTime, formatIsoDate, formatMoney } from "@/lib/format";
import { useClientActivity } from "@/lib/client-activity-store";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { getItemById } from "@/lib/items-store";
import {
  outstandingQty,
  purchaseOrderLineTotal,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import { purchaseOrderDetailsHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { getWarehouseById } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseOrderRecord, PurchaseOrderStatus } from "@/types/purchase-order";

type DetailTab = "items" | "receipts" | "attachments" | "notes" | "activity";

function poStatusTone(status: PurchaseOrderStatus): StatusTone {
  switch (status) {
    case "draft":
      return "inventory";
    case "submitted":
      return "pending";
    case "approved":
      return "inTransit";
    case "partially_received":
      return "purchase";
    case "received":
      return "delivered";
    case "cancelled":
      return "out";
  }
}

const TABS: Array<{ id: DetailTab; label: OpsKey }> = [
  { id: "items", label: "po.tab.items" },
  { id: "receipts", label: "po.tab.receipts" },
  { id: "attachments", label: "po.tab.attachments" },
  { id: "notes", label: "po.tab.notes" },
  { id: "activity", label: "po.tab.activity" },
];

export function PurchaseOrderWorkspacePanel({
  order,
}: {
  order: PurchaseOrderRecord;
}) {
  const { locale } = useLocale();
  const [tab, setTab] = useState<DetailTab>("items");
  const receipts = useGoodsReceipts();
  const activity = useClientActivity();

  const supplier = getSupplierById(order.supplierId);
  const warehouse = order.warehouseId
    ? getWarehouseById(order.warehouseId)
    : undefined;
  const supplierLabel = supplier
    ? locale === "ar"
      ? supplier.nameAr
      : supplier.nameEn
    : order.supplierId;
  const warehouseLabel = warehouse
    ? locale === "ar"
      ? warehouse.nameAr
      : warehouse.nameEn
    : order.warehouseId || "—";

  const linkedReceipts = useMemo(
    () =>
      receipts
        .filter((r) => r.purchaseOrderId === order.id)
        .sort((a, b) => b.receiptDate.localeCompare(a.receiptDate)),
    [receipts, order.id],
  );

  const orderActivity = useMemo(
    () =>
      activity
        .filter(
          (e) =>
            e.entityType === "purchase_order" && e.entityId === order.id,
        )
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [activity, order.id],
  );

  const total = purchaseOrderTotal(order);
  const canReceive =
    (order.status === "approved" || order.status === "partially_received") &&
    order.lines.some((l) => outstandingQty(l) > 0);

  const metaRows: Array<{ label: OpsKey; value: string; ltr?: boolean }> = [
    { label: "po.supplier", value: supplierLabel },
    {
      label: "po.date",
      value: formatIsoDate(order.orderDate, locale),
      ltr: true,
    },
    {
      label: "po.expected",
      value: order.expectedDeliveryDate
        ? formatIsoDate(order.expectedDeliveryDate, locale)
        : "—",
      ltr: true,
    },
    { label: "po.warehouse", value: warehouseLabel },
    { label: "po.currency", value: order.currency, ltr: true },
  ];

  return (
    <div className="am-po-workspace grid gap-3 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
      <PageSurface fill={false} className="am-po-summary-card overflow-hidden p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="am-po-summary-card__eyebrow text-[11px] font-semibold uppercase tracking-wide">
              {to(locale, "po.orderInfo")}
            </p>
            <p
              className="am-po-summary-card__title mt-1 truncate font-mono text-[17px] font-bold tracking-tight"
              dir="ltr"
            >
              {order.number}
            </p>
          </div>
          <StatusBadge
            label={to(locale, `po.status.${order.status}` as OpsKey)}
            tone={poStatusTone(order.status)}
          />
        </div>

        <dl className="mt-4 space-y-2.5">
          {metaRows.map((row) => (
            <div
              key={row.label}
              className="am-po-summary-card__row flex items-start justify-between gap-3 border-b pb-2 last:border-b-0 last:pb-0"
            >
              <dt className="am-po-summary-card__label shrink-0 text-[11.5px] font-medium">
                {to(locale, row.label)}
              </dt>
              <dd
                className="am-po-summary-card__value min-w-0 text-end text-[12.5px] font-semibold"
                dir={row.ltr ? "ltr" : undefined}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        {order.notes.trim() ? (
          <p className="am-po-summary-card__notes mt-3 line-clamp-3 rounded-[var(--am-radius-md)] px-2.5 py-2 text-[12px]">
            {order.notes}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={purchaseOrderDetailsHref(order.id)}
            className="am-po-summary-card__btn am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--am-radius-md)] border px-2.5 text-[12px] font-semibold"
          >
            <FileText className="size-3.5" aria-hidden />
            {to(locale, "po.viewDetails")}
          </Link>
          {canReceive ? (
            <Link
              href={`/goods-receipts?po=${encodeURIComponent(order.id)}`}
              className="am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-2.5 text-[12px] font-semibold text-white"
            >
              <PackageCheck className="size-3.5" aria-hidden />
              {to(locale, "po.receiveGoods")}
            </Link>
          ) : null}
        </div>
      </PageSurface>

      <PageSurface fill={false} className="flex min-w-0 flex-col overflow-hidden">
        <div
          className="flex flex-wrap gap-1 border-b border-[var(--am-border-default)] px-2 pt-2 sm:px-3"
          role="tablist"
          aria-label={to(locale, "po.orderInfo")}
        >
          {TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring relative rounded-t-[var(--am-radius-md)] px-3 py-2 text-[12.5px] font-semibold am-transition-colors",
                  active
                    ? "text-[var(--am-blue-700)]"
                    : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(entry.id)}
              >
                {to(locale, entry.label)}
                {active ? (
                  <span
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--am-blue-700)]"
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="min-h-[12rem] flex-1 p-3 sm:p-4" role="tabpanel">
          {tab === "items" ? (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
                <table className="w-full min-w-[40rem] text-start text-[12.5px]">
                  <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    <tr>
                      <th className="px-3 py-2">{to(locale, "po.itemCode")}</th>
                      <th className="px-3 py-2">{to(locale, "po.itemName")}</th>
                      <th className="px-3 py-2">{to(locale, "po.manufacturer")}</th>
                      <th className="px-3 py-2 text-end">{to(locale, "po.qty")}</th>
                      <th className="px-3 py-2 text-end">{to(locale, "po.received")}</th>
                      <th className="px-3 py-2 text-end">
                        {to(locale, "po.outstanding")}
                      </th>
                      <th className="px-3 py-2">{to(locale, "po.uom")}</th>
                      <th className="px-3 py-2 text-end">
                        {to(locale, "po.unitPrice")}
                      </th>
                      <th className="px-3 py-2 text-end">
                        {to(locale, "po.lineTotal")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => {
                      const item = getItemById(line.itemId);
                      const name =
                        locale === "ar"
                          ? line.descriptionAr
                          : line.descriptionEn;
                      const remaining = outstandingQty(line);
                      const partial =
                        line.receivedQty > 0 && remaining > 0;
                      return (
                        <tr
                          key={line.id}
                          className={cn(
                            "border-t border-[var(--am-border-default)]",
                            partial &&
                              "bg-[color-mix(in_srgb,var(--am-warning-600)_7%,transparent)]",
                          )}
                        >
                          <td className="px-3 py-2 font-mono" dir="ltr">
                            {line.itemCode}
                          </td>
                          <td className="px-3 py-2 font-medium">{name}</td>
                          <td className="px-3 py-2 text-[var(--am-text-secondary)]">
                            {item?.manufacturer || "—"}
                          </td>
                          <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                            {line.quantity}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-end tabular-nums",
                              partial && "font-semibold text-[var(--am-warning-600)]",
                            )}
                            dir="ltr"
                          >
                            {line.receivedQty}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-end tabular-nums",
                              partial && "font-semibold text-[var(--am-warning-600)]",
                            )}
                            dir="ltr"
                          >
                            {remaining}
                          </td>
                          <td className="px-3 py-2" dir="ltr">
                            {item?.unitOfMeasure || "—"}
                          </td>
                          <td className="px-3 py-2 text-end" dir="ltr">
                            {formatMoney(line.unitPrice, order.currency, locale)}
                          </td>
                          <td className="px-3 py-2 text-end font-semibold" dir="ltr">
                            {formatMoney(
                              purchaseOrderLineTotal(line),
                              order.currency,
                              locale,
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="ms-auto w-full max-w-[16rem] rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
                  {to(locale, "po.financialSummary")}
                </p>
                <div className="mt-2 space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-[var(--am-text-secondary)]">
                      {to(locale, "po.subtotal")}
                    </span>
                    <span className="font-semibold tabular-nums" dir="ltr">
                      {formatMoney(total, order.currency, locale)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-[var(--am-border-default)] pt-1.5">
                    <span className="font-semibold text-[var(--am-text-primary)]">
                      {to(locale, "po.grandTotal")}
                    </span>
                    <span
                      className="text-[14px] font-bold tabular-nums text-[var(--am-blue-700)]"
                      dir="ltr"
                    >
                      {formatMoney(total, order.currency, locale)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {tab === "receipts" ? (
            linkedReceipts.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
                {to(locale, "po.receiptsEmpty")}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
                <table className="w-full min-w-[28rem] text-start text-[12.5px]">
                  <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    <tr>
                      <th className="px-3 py-2">{to(locale, "gr.po")}</th>
                      <th className="px-3 py-2">{to(locale, "gr.date")}</th>
                      <th className="px-3 py-2">{to(locale, "gr.warehouse")}</th>
                      <th className="px-3 py-2 text-end">{to(locale, "gr.lines")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linkedReceipts.map((receipt) => {
                      const wh = getWarehouseById(receipt.warehouseId);
                      return (
                        <tr
                          key={receipt.id}
                          className="border-t border-[var(--am-border-default)]"
                        >
                          <td className="px-3 py-2 font-mono font-semibold" dir="ltr">
                            <Link
                              href="/goods-receipts"
                              className="text-[var(--am-blue-700)] hover:underline"
                            >
                              {receipt.number}
                            </Link>
                          </td>
                          <td className="px-3 py-2" dir="ltr">
                            {formatIsoDate(receipt.receiptDate, locale)}
                          </td>
                          <td className="px-3 py-2">
                            {wh
                              ? locale === "ar"
                                ? wh.nameAr
                                : wh.nameEn
                              : receipt.warehouseId}
                          </td>
                          <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                            {receipt.lines.length}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : null}

          {tab === "attachments" ? (
            <p className="py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
              {to(locale, "po.attachmentsUnavailable")}
            </p>
          ) : null}

          {tab === "notes" ? (
            order.notes.trim() ? (
              <p className="whitespace-pre-wrap rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3 text-[13px] leading-relaxed text-[var(--am-text-primary)]">
                {order.notes}
              </p>
            ) : (
              <p className="py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
                {to(locale, "po.notesEmpty")}
              </p>
            )
          ) : null}

          {tab === "activity" ? (
            orderActivity.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
                {to(locale, "po.activityEmpty")}
              </p>
            ) : (
              <ul className="space-y-2">
                {orderActivity.map((event) => (
                  <li
                    key={event.id}
                    className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5"
                  >
                    <p className="text-[12.5px] font-medium text-[var(--am-text-primary)]">
                      {locale === "ar" ? event.summaryAr : event.summaryEn}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--am-text-secondary)]">
                      <span>
                        {locale === "ar"
                          ? event.actorNameAr
                          : event.actorNameEn}
                      </span>
                      <span aria-hidden> · </span>
                      <span dir="ltr">
                        {formatDateTime(event.createdAt, locale)}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      </PageSurface>
    </div>
  );
}
