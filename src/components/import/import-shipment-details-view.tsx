"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { tif, type ImportFinanceKey } from "@/i18n/import-finance";
import { formatIsoDate } from "@/lib/format";
import {
  getImportShipmentById,
  useImportShipments,
} from "@/lib/import-shipments-store";
import {
  goodsReceiptsHref,
  purchaseOrderDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

export function ImportShipmentDetailsView({ shipmentId }: { shipmentId: string }) {
  const { locale } = useLocale();
  useImportShipments();
  const shipment = getImportShipmentById(shipmentId);

  if (!shipment) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tif(locale, "ish.detail.notFound")}
        </p>
        <Link
          href="/import-shipments"
          className="am-focus-ring inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-[var(--am-blue-700)]"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {tif(locale, "ish.detail.back")}
        </Link>
      </PageFrame>
    );
  }

  const supplier = getSupplierById(shipment.supplierId);
  const po = shipment.purchaseOrderId
    ? getPurchaseOrderById(shipment.purchaseOrderId)
    : undefined;

  const meta = [
    [tif(locale, "ish.container"), shipment.container.containerNumber],
    [tif(locale, "ish.seal"), shipment.container.sealNumber],
    [tif(locale, "ish.vessel"), shipment.container.vesselName],
    [tif(locale, "ish.bl"), shipment.container.billOfLading],
    [tif(locale, "ish.shippingCompany"), shipment.container.shippingCompany],
    [tif(locale, "ish.loadingPort"), shipment.container.loadingPort],
    [tif(locale, "ish.arrivalPort"), shipment.container.arrivalPort],
  ] as const;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <Link
          href="/import-shipments"
          className="am-focus-ring mb-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {tif(locale, "ish.detail.back")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="am-text-page-title font-mono" dir="ltr">
            {shipment.number}
          </h1>
          <StatusBadge
            label={tif(
              locale,
              `ish.status.${shipment.status}` as ImportFinanceKey,
            )}
            tone="inTransit"
          />
        </div>
      </div>

      <PageSurface fill={false} className="grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "ish.supplier")}
          </p>
          {supplier ? (
            <Link
              href={supplierDetailsHref(supplier.id)}
              className="am-focus-ring text-[13px] font-semibold text-[var(--am-blue-700)] hover:underline"
            >
              {locale === "ar" ? supplier.nameAr : supplier.nameEn}
            </Link>
          ) : (
            <p className="text-[13px]">—</p>
          )}
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "ish.po")}
          </p>
          {po ? (
            <Link
              href={purchaseOrderDetailsHref(po.id)}
              className="am-focus-ring font-mono text-[13px] font-semibold text-[var(--am-blue-700)] hover:underline"
              dir="ltr"
            >
              {po.number}
            </Link>
          ) : (
            <p className="text-[13px]">—</p>
          )}
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "ish.expected")}
          </p>
          <p className="text-[13px]" dir="ltr">
            {formatIsoDate(shipment.expectedArrivalDate, locale)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "ish.actual")}
          </p>
          <p className="text-[13px]" dir="ltr">
            {shipment.actualArrivalDate
              ? formatIsoDate(shipment.actualArrivalDate, locale)
              : "—"}
          </p>
        </div>
        {meta.map(([label, value]) => (
          <div key={label}>
            <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {label}
            </p>
            <p className="text-[13px]" dir="ltr">
              {value || "—"}
            </p>
          </div>
        ))}
        <div className="sm:col-span-2">
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "ish.notes")}
          </p>
          <p className="text-[13px]">{shipment.documentNotes || "—"}</p>
        </div>
        {po ? (
          <div className="sm:col-span-2">
            <Link
              href={goodsReceiptsHref({ po: po.id })}
              className="am-focus-ring text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
            >
              Goods receipts for PO {po.number}
            </Link>
          </div>
        ) : null}
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[32rem] text-start text-[12.5px]">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Unit cost</th>
                <th>Weight kg</th>
                <th>Allocated</th>
              </tr>
            </thead>
            <tbody>
              {shipment.lines.map((l) => (
                <tr key={l.itemId}>
                  <td className="font-mono" dir="ltr">
                    {l.itemId}
                  </td>
                  <td dir="ltr">{l.quantity}</td>
                  <td dir="ltr">{l.unitCost}</td>
                  <td dir="ltr">{l.weightKg}</td>
                  <td dir="ltr">{l.allocatedUnitCost ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageSurface>
    </PageFrame>
  );
}
