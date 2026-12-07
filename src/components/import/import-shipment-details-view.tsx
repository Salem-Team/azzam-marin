"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif, type ImportFinanceKey } from "@/i18n/import-finance";
import { formatIsoDate } from "@/lib/format";
import {
  getImportShipmentById,
  setImportShipmentStatus,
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
import type { ImportShipmentStatus } from "@/types/import-shipment";

const STATUS_FLOW: ImportShipmentStatus[] = [
  "draft",
  "in_transit",
  "arrived",
  "cleared",
  "closed",
];

function ImportShipmentDetailsInner({ shipmentId }: { shipmentId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  useImportShipments();
  const shipment = getImportShipmentById(shipmentId);
  const [busy, setBusy] = useState(false);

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

  const current = shipment;
  const supplier = getSupplierById(current.supplierId);
  const po = current.purchaseOrderId
    ? getPurchaseOrderById(current.purchaseOrderId)
    : undefined;
  const locked =
    current.status === "closed" || current.status === "cancelled";

  function changeStatus(next: ImportShipmentStatus) {
    if (busy || locked || next === current.status) return;
    setBusy(true);
    try {
      setImportShipmentStatus(current.id, next);
      toast.push(
        locale === "ar" ? "تم تحديث حالة الشحنة" : "Shipment status updated",
      );
    } catch {
      toast.push(
        locale === "ar" ? "تعذر تحديث الحالة" : "Could not update status",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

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
        {!locked ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {STATUS_FLOW.map((status) => (
              <button
                key={status}
                type="button"
                disabled={busy || status === shipment.status}
                className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[11.5px] font-semibold disabled:opacity-50"
                onClick={() => changeStatus(status)}
              >
                {tif(locale, `ish.status.${status}` as ImportFinanceKey)}
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--am-danger-700)]"
              onClick={() => changeStatus("cancelled")}
            >
              {tif(locale, "ish.status.cancelled")}
            </button>
          </div>
        ) : null}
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
            {tif(locale, "ish.shipDate")}
          </p>
          <p className="text-[13px]" dir="ltr">
            {shipment.shipDate
              ? formatIsoDate(shipment.shipDate, locale)
              : "—"}
          </p>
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

export function ImportShipmentDetailsView({ shipmentId }: { shipmentId: string }) {
  return (
    <ToastProvider>
      <ImportShipmentDetailsInner shipmentId={shipmentId} />
    </ToastProvider>
  );
}
