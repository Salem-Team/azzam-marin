"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { importCostErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  approveImportCostAllocation,
  ImportCostError,
  importCostChargeTotal,
  listImportCosts,
  previewImportCostAllocation,
  upsertImportCost,
  useImportCosts,
} from "@/lib/import-costs-store";
import {
  getImportShipmentById,
  ImportShipmentError,
  postImportShipmentReceipt,
  prepareImportShipmentGrDraft,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { getItemById } from "@/lib/items-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  ImportCostAllocationMethod,
  ImportCostAllocationPreview,
  ImportCostChargeKind,
  ImportCostRecord,
} from "@/types/import-cost";

const CHARGE_KINDS: ImportCostChargeKind[] = [
  "freight",
  "customs",
  "insurance",
  "other",
];

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportImportCostsCsv(
  rows: readonly ImportCostRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الشحنة",
          "طريقة التوزيع",
          "إجمالي المصاريف",
          "تاريخ التوزيع",
          "تطبيق التكلفة",
          "التحديث",
        ]
      : [
          "Shipment",
          "Allocation method",
          "Total charges",
          "Allocated at",
          "Catalog applied",
          "Updated",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    const shipment = getImportShipmentById(row.shipmentId);
    lines.push(
      [
        shipment?.number ?? row.shipmentId,
        row.allocationMethod,
        String(importCostChargeTotal(row)),
        row.allocatedAt ?? "",
        row.catalogCostAppliedAt ?? "",
        row.updatedAt,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function Inner() {
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const costs = useImportCosts();
  const shipments = useImportShipments();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importOpen, setImportOpen] = useState(false);
  const [shipmentId, setShipmentId] = useState("");
  const [method, setMethod] = useState<ImportCostAllocationMethod>("value");
  const [charges, setCharges] = useState<
    Record<ImportCostChargeKind, string>
  >({
    freight: "100",
    customs: "0",
    insurance: "0",
    other: "0",
  });
  const [chargeMethods, setChargeMethods] = useState<
    Record<ImportCostChargeKind, ImportCostAllocationMethod | "">
  >({
    freight: "",
    customs: "",
    insurance: "",
    other: "",
  });
  const [manualShares, setManualShares] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<ImportCostAllocationPreview | null>(
    null,
  );

  const selectedShipment = shipmentId
    ? getImportShipmentById(shipmentId)
    : undefined;

  const filtered = useMemo(
    () =>
      costs.filter((c) => {
        const sh = getImportShipmentById(c.shipmentId);
        const d = sh?.actualArrivalDate || sh?.expectedArrivalDate;
        if (period && d && !isoDateInRange(d, period)) return false;
        return true;
      }),
    [costs, period],
  );

  function saveCharges(): boolean {
    try {
      const chargeForms = CHARGE_KINDS.map((kind) => ({
        kind,
        descriptionEn: tif("en", `ic.charge.${kind}`),
        descriptionAr: tif("ar", `ic.charge.${kind}`),
        amount: charges[kind] || "0",
        allocationMethod: chargeMethods[kind] || undefined,
      })).filter((c) => Number(c.amount) > 0);

      if (!chargeForms.length) {
        toast.push(to(locale, "ops.saveError"), "error");
        return false;
      }

      upsertImportCost({
        shipmentId,
        allocationMethod: method,
        charges: chargeForms,
        manualShares:
          method === "manual"
            ? (selectedShipment?.lines ?? []).map((l) => ({
                itemId: l.itemId,
                amount: manualShares[l.itemId] ?? "0",
              }))
            : undefined,
      });
      setPreview(null);
      toast.push(to(locale, "ops.saveSuccess"));
      return true;
    } catch (e) {
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
      return false;
    }
  }

  function runPreview() {
    try {
      if (!saveCharges()) return;
      const next = previewImportCostAllocation(shipmentId);
      setPreview(next);
      toast.push(tif(locale, "ic.previewRun"));
    } catch (e) {
      setPreview(null);
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function allocate() {
    try {
      if (!saveCharges()) return;
      const next = previewImportCostAllocation(shipmentId);
      setPreview(next);
      approveImportCostAllocation(shipmentId);
      toast.push(tif(locale, "ic.toast.allocated"));
    } catch (e) {
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function handleExport() {
    const rows = filtered.length ? filtered : listImportCosts();
    if (!rows.length) {
      toast.push(tif(locale, "ic.empty"), "error");
      return;
    }
    const csv = exportImportCostsCsv(rows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-import-costs-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tif(locale, "ic.toast.exported"));
  }

  function grDraft() {
    const wh = warehouses.find((w) => w.status === "active");
    if (!wh) return;
    try {
      const draft = prepareImportShipmentGrDraft(shipmentId, wh.id);
      toast.push(tif(locale, "ic.grDraft"));
      router.push(
        `/goods-receipts?po=${encodeURIComponent(draft.purchaseOrderId)}`,
      );
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function postStock() {
    const wh = warehouses.find((w) => w.status === "active");
    if (!wh || !shipmentId) return;
    try {
      postImportShipmentReceipt(shipmentId, wh.id);
      toast.push(tif(locale, "ic.toast.stockPosted"));
    } catch (e) {
      const code = e instanceof ImportShipmentError ? e.code : "";
      if (code === "use-goods-receipt") {
        toast.push(tif(locale, "ic.toast.useGoodsReceipt"), "error");
        try {
          const draft = prepareImportShipmentGrDraft(shipmentId, wh.id);
          router.push(
            `/goods-receipts?po=${encodeURIComponent(draft.purchaseOrderId)}`,
          );
        } catch {
          /* draft may fail if PO missing */
        }
        return;
      }
      toast.push(
        code === "already-posted"
          ? tif(locale, "ic.toast.stockAlready")
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "ic.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "ic.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={handleExport}
            disabled={filtered.length === 0 && costs.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "ic.export")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="gap-4 p-4">
        <div className="flex flex-wrap gap-2 items-end">
          <label className="grid gap-1 text-sm">
            {tif(locale, "ic.shipment")}
            <select
              className="am-input min-w-[12rem]"
              value={shipmentId}
              onChange={(e) => {
                setShipmentId(e.target.value);
                setPreview(null);
                setManualShares({});
              }}
            >
              <option value="">—</option>
              {shipments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.number}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            {tif(locale, "ic.method")}
            <select
              className="am-input min-w-[10rem]"
              value={method}
              onChange={(e) => {
                setMethod(e.target.value as ImportCostAllocationMethod);
                setPreview(null);
              }}
            >
              <option value="value">{tif(locale, "ic.method.value")}</option>
              <option value="quantity">
                {tif(locale, "ic.method.quantity")}
              </option>
              <option value="weight">{tif(locale, "ic.method.weight")}</option>
              <option value="manual">{tif(locale, "ic.method.manual")}</option>
            </select>
          </label>
          {CHARGE_KINDS.map((kind) => (
            <div key={kind} className="grid gap-1 text-sm">
              <span>{tif(locale, `ic.charge.${kind}` as "ic.charge.freight")}</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="am-input w-24"
                  value={charges[kind]}
                  onChange={(e) =>
                    setCharges((prev) => ({ ...prev, [kind]: e.target.value }))
                  }
                  dir="ltr"
                  aria-label={tif(locale, `ic.charge.${kind}` as "ic.charge.freight")}
                />
                <select
                  className="am-input min-w-[8rem]"
                  value={chargeMethods[kind]}
                  onChange={(e) => {
                    setChargeMethods((prev) => ({
                      ...prev,
                      [kind]: e.target.value as ImportCostAllocationMethod | "",
                    }));
                    setPreview(null);
                  }}
                  aria-label={tif(locale, "ic.chargeMethod")}
                >
                  <option value="">{tif(locale, "ic.chargeMethod.default")}</option>
                  <option value="value">{tif(locale, "ic.method.value")}</option>
                  <option value="quantity">
                    {tif(locale, "ic.method.quantity")}
                  </option>
                  <option value="weight">{tif(locale, "ic.method.weight")}</option>
                  <option value="manual">{tif(locale, "ic.method.manual")}</option>
                </select>
              </div>
            </div>
          ))}
        </div>

        {method === "manual" && selectedShipment ? (
          <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3">
            <p className="mb-2 text-[12px] font-semibold text-[var(--am-text-secondary)]">
              {tif(locale, "ic.manualShare")}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {selectedShipment.lines.map((line) => {
                const item = getItemById(line.itemId);
                return (
                  <li
                    key={line.itemId}
                    className="flex items-center justify-between gap-2 text-[12.5px]"
                  >
                    <span className="font-mono" dir="ltr">
                      {item?.itemCode ?? line.itemId}
                    </span>
                    <input
                      className="am-input w-28"
                      dir="ltr"
                      value={manualShares[line.itemId] ?? ""}
                      onChange={(e) =>
                        setManualShares((prev) => ({
                          ...prev,
                          [line.itemId]: e.target.value,
                        }))
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary"
            disabled={!shipmentId}
            onClick={saveCharges}
          >
            {to(locale, "ops.save")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            disabled={!shipmentId}
            onClick={runPreview}
          >
            {tif(locale, "ic.previewRun")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            disabled={!shipmentId}
            onClick={allocate}
          >
            {tif(locale, "ic.approveCatalog")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            disabled={!shipmentId}
            onClick={grDraft}
          >
            {tif(locale, "ic.grDraft")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            disabled={!shipmentId}
            onClick={postStock}
          >
            {tif(locale, "ic.postStock")}
          </button>
        </div>

        {preview ? (
          <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
            <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[12px] font-semibold">
              {tif(locale, "ic.preview")} · {preview.method} ·{" "}
              <span dir="ltr">
                {formatMoney(preview.totalCharges, "USD", locale)}
              </span>
            </p>
            <table className="w-full text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2">Item</th>
                  <th className="px-3 py-2 text-end">Qty</th>
                  <th className="px-3 py-2 text-end">Share</th>
                  <th className="px-3 py-2 text-end">Allocated unit</th>
                </tr>
              </thead>
              <tbody>
                {preview.lines.map((line) => {
                  const item = getItemById(line.itemId);
                  return (
                    <tr
                      key={line.itemId}
                      className="border-t border-[var(--am-border-default)]"
                    >
                      <td className="px-3 py-2 font-mono" dir="ltr">
                        {item?.itemCode ?? line.itemId}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {line.quantity}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(line.shareTotal, "USD", locale)}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(line.allocatedUnitCost, "USD", locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <p className="text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "ic.empty")}
          </p>
        ) : (
          <table className="w-full text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="py-2">{tif(locale, "ic.shipment")}</th>
                <th>{tif(locale, "ic.method")}</th>
                <th>{tif(locale, "ic.charges")}</th>
                <th>{tif(locale, "ic.allocated")}</th>
                <th>{tif(locale, "ic.catalogApplied")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const sh = getImportShipmentById(c.shipmentId);
                return (
                  <tr
                    key={c.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="py-2 font-mono" dir="ltr">
                      {sh?.number ?? c.shipmentId}
                    </td>
                    <td>{c.allocationMethod}</td>
                    <td dir="ltr">{importCostChargeTotal(c)}</td>
                    <td dir="ltr">
                      {c.allocatedAt
                        ? formatDateTime(c.allocatedAt, locale)
                        : "—"}
                    </td>
                    <td dir="ltr">
                      {c.catalogCostAppliedAt
                        ? formatDateTime(c.catalogCostAppliedAt, locale)
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </PageSurface>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "ic.import")}
      >
        <p className="text-[13px]">{tif(locale, "ic.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function ImportCostsDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
