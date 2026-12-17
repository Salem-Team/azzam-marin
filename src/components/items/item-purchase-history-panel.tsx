"use client";

import Link from "next/link";
import { useMemo } from "react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { tc } from "@/i18n/catalog";
import { to, type OpsKey } from "@/i18n/ops";
import { tpo } from "@/i18n/purchase-orders-hub";
import { formatIsoDate, formatMoneyExact } from "@/lib/format";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { listItemPurchaseHistory } from "@/lib/purchasing-cross-module";
import {
  goodsReceiptsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import type { Locale } from "@/types/i18n";
import type { PurchaseOrderStatus } from "@/types/purchase-order";

function poTone(status: PurchaseOrderStatus): StatusTone {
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

export function ItemPurchaseHistoryPanel({
  itemId,
  locale,
}: {
  itemId: string;
  locale: Locale;
}) {
  const rows = useMemo(() => listItemPurchaseHistory(itemId), [itemId]);

  if (rows.length === 0) {
    return (
      <p className="py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
        {tc(locale, "items.purchaseHistory.empty")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-[12px] text-[var(--am-text-secondary)]">
        {tc(locale, "items.purchaseHistory.note")}
      </p>
      <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
        <table className="w-full min-w-[52rem] text-start text-[12.5px]">
          <thead className="am-table-head">
            <tr>
              <th className="px-3 py-2">{tpo(locale, "poh.ref.invoice")}</th>
              <th className="px-3 py-2">{to(locale, "po.supplier")}</th>
              <th className="px-3 py-2">{to(locale, "po.date")}</th>
              <th className="px-3 py-2">{to(locale, "po.currency")}</th>
              <th className="px-3 py-2 text-end">{to(locale, "po.unitPrice")}</th>
              <th className="px-3 py-2 text-end">{to(locale, "po.qty")}</th>
              <th className="px-3 py-2 text-end">{to(locale, "po.received")}</th>
              <th className="px-3 py-2 text-end">{to(locale, "po.outstanding")}</th>
              <th className="px-3 py-2">{to(locale, "po.status")}</th>
              <th className="px-3 py-2">{tc(locale, "items.purchaseHistory.receipts")}</th>
              <th className="px-3 py-2">{tc(locale, "items.purchaseHistory.invoices")}</th>
              <th className="px-3 py-2 text-end">
                {tc(locale, "items.purchaseHistory.landed")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={`${row.purchaseOrderId}-${row.purchaseOrderLineId}`}
                className="border-t border-[var(--am-border-default)]"
              >
                <td className="px-3 py-2 font-mono font-semibold" dir="ltr">
                  {(() => {
                    const ref = purchaseDocumentRef(row.purchaseOrderId, row.purchaseOrderNumber);
                    return (
                      <Link
                        href={ref?.href ?? purchaseOrderDetailsHref(row.purchaseOrderId)}
                        className="text-[var(--am-blue-700)] hover:underline"
                      >
                        {ref?.number ?? row.purchaseOrderNumber}
                      </Link>
                    );
                  })()}
                </td>
                <td className="px-3 py-2">
                  <Link
                    href={supplierDetailsHref(row.supplierId, { tab: "invoices" })}
                    className="font-medium text-[var(--am-text-primary)] hover:underline"
                  >
                    {locale === "ar" ? row.supplierNameAr : row.supplierNameEn}
                  </Link>
                </td>
                <td className="px-3 py-2 tabular-nums" dir="ltr">
                  {formatIsoDate(row.orderDate, locale)}
                </td>
                <td className="px-3 py-2 font-semibold" dir="ltr">
                  {row.currency}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {formatMoneyExact(row.unitPrice, row.currency, locale)}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {row.orderedQty}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {row.receivedQty}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {row.remainingQty}
                </td>
                <td className="px-3 py-2">
                  <StatusBadge
                    label={to(locale, `po.status.${row.status}` as OpsKey)}
                    tone={poTone(row.status)}
                  />
                </td>
                <td className="px-3 py-2 text-[12px]">
                  {row.receipts.length === 0 ? (
                    <span className="text-[var(--am-text-secondary)]">—</span>
                  ) : (
                    <ul className="space-y-0.5">
                      {row.receipts.map((r) => (
                        <li key={r.id}>
                          <Link
                            href={goodsReceiptsHref({
                              po: row.purchaseOrderId,
                              highlight: r.id,
                            })}
                            className="text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {r.number}
                          </Link>
                          <span className="text-[var(--am-text-muted)]" dir="ltr">
                            {" "}
                            · {formatIsoDate(r.date, locale)} · ×{r.quantity}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-3 py-2 text-[12px]">
                  {row.invoices.length === 0 ? (
                    <span className="text-[var(--am-text-secondary)]">—</span>
                  ) : (
                    <ul className="space-y-0.5">
                      {row.invoices.map((inv) => (
                        <li key={inv.id}>
                          <Link
                            href={purchaseInvoiceDetailsHref(inv.id)}
                            className="text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {inv.number}
                          </Link>
                          <span className="text-[var(--am-text-muted)]">
                            {" "}
                            · {inv.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                  {row.lastLandedCostUsd != null
                    ? formatMoneyExact(row.lastLandedCostUsd, "USD", locale)
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-[var(--am-text-secondary)]">
        {tc(locale, "items.purchaseHistory.priceNote")}
      </p>
    </div>
  );
}
