"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowLeft, FilePlus2, Receipt } from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { tpo } from "@/i18n/purchase-orders-hub";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { purchaseInvoiceForOrder } from "@/lib/purchase-document-ref";
import { canConvertPurchaseOrderToInvoice, usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { purchaseOrderTotal, usePurchaseOrders, usePurchaseOrdersHydrated } from "@/lib/purchase-orders-store";
import { purchaseInvoiceDetailsHref, purchaseInvoicesHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

/**
 * CR-PI-03 — `/purchase-orders/[id]` no longer has its own page: it forwards
 * to the purchase invoice that represents the order. Orders without an
 * invoice offer to create one (matched invoice from the order).
 */
export function PurchaseOrderResolver({ id }: { id: string }) {
  // Resolves against live PO / PI stores — skip compiler memoization.
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const hydrated = usePurchaseOrdersHydrated();
  const orders = usePurchaseOrders();
  usePurchaseInvoices();
  const order = orders.find((o) => o.id === id || o.number === id);
  const invoice = hydrated ? purchaseInvoiceForOrder(order?.id ?? id) : null;

  useEffect(() => {
    if (invoice) router.replace(purchaseInvoiceDetailsHref(invoice.id));
  }, [invoice, router]);

  const card =
    "flex flex-1 flex-col items-center justify-center gap-3 rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-10 text-center shadow-[var(--am-shadow-card)]";

  if (!hydrated || invoice) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className={card} aria-busy>
          <span className="inline-flex size-12 animate-pulse items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Receipt className="size-6" aria-hidden />
          </span>
          <p className="text-[13px] font-semibold text-[var(--am-text-secondary)]">{tpo(locale, "poh.r.opening")}</p>
        </div>
      </PageFrame>
    );
  }

  const supplier = order ? getSupplierById(order.supplierId) : undefined;
  return (
    <PageFrame className="am-page--flow gap-3">
      <div className={card}>
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Receipt className="size-6" aria-hidden />
        </span>
        <p className="text-[15px] font-bold text-[var(--am-text-primary)]">{tpo(locale, order ? "poh.r.none" : "poh.r.notFound")}</p>
        {order ? (
          <>
            <p className="max-w-md text-[12.5px] text-[var(--am-text-secondary)]">{tpo(locale, "poh.r.noneBody")}</p>
            <dl className="grid w-full max-w-md grid-cols-3 gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3 text-start text-[12px]">
              <div className="min-w-0">
                <dt className="text-[var(--am-text-muted)]">{tpo(locale, "poh.table.supplier")}</dt>
                <dd className="truncate font-semibold text-[var(--am-text-primary)]">
                  {supplier ? (locale === "ar" ? supplier.nameAr : supplier.nameEn) : order.supplierId}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[var(--am-text-muted)]">{tpo(locale, "poh.table.date")}</dt>
                <dd className="truncate font-semibold text-[var(--am-text-primary)]" dir="ltr">
                  {formatIsoDate(order.orderDate, locale)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[var(--am-text-muted)]">{tpo(locale, "poh.table.total")}</dt>
                <dd className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatMoney(purchaseOrderTotal(order), order.currency, locale)}
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="font-mono text-[12px] text-[var(--am-text-secondary)]" dir="ltr">
            {id}
          </p>
        )}
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <Link href="/purchase-invoices" className="am-btn am-btn--secondary am-focus-ring">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {tpo(locale, "poh.r.back")}
          </Link>
          {order && order.status !== "cancelled" && canConvertPurchaseOrderToInvoice(order.id) ? (
            <Link href={purchaseInvoicesHref({ po: order.id })} className="am-btn am-btn--primary am-focus-ring">
              <FilePlus2 className="size-4" aria-hidden />
              {tpo(locale, "poh.r.create")}
            </Link>
          ) : null}
        </div>
      </div>
    </PageFrame>
  );
}
