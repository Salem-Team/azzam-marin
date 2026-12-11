"use client";

import { useMemo, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif, type ImportFinanceKey } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate } from "@/lib/format";
import {
  createImportShipment,
  exportImportShipmentsCsv,
  ImportShipmentError,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { importShipmentDetailsHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { ImportShipmentFormValues } from "@/types/import-shipment";

const EMPTY_FORM: ImportShipmentFormValues = {
  supplierId: "",
  purchaseOrderId: "",
  status: "draft",
  shipDate: todayIsoDate(),
  expectedArrivalDate: todayIsoDate(),
  actualArrivalDate: "",
  containerNumber: "",
  sealNumber: "",
  vesselName: "",
  billOfLading: "",
  shippingCompany: "",
  loadingPort: "",
  arrivalPort: "",
  documentNotes: "",
  lines: [{ itemId: "", quantity: "1", unitCost: "0", weightKg: "0" }],
};

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const shipments = useImportShipments();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const items = useItems();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<ImportShipmentFormValues>({
    ...EMPTY_FORM,
    expectedArrivalDate: todayIsoDate(),
  });

  const filtered = useMemo(() => {
    return [...shipments]
      .filter((s) => {
        const d = s.actualArrivalDate || s.expectedArrivalDate;
        if (period && d && !isoDateInRange(d, period)) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [shipments, period]);

  const supplierOptions = useMemo(
    () =>
      suppliers.map((s) => ({
        id: s.id,
        label: locale === "ar" ? s.nameAr : s.nameEn,
        secondary: s.code,
        keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
      })),
    [suppliers, locale],
  );

  const purchaseOrderOptions = useMemo(
    () =>
      orders
        .filter((o) => o.supplierId === form.supplierId)
        .map((o) => ({
          id: o.id,
          label: o.number,
          keywords: o.number,
        })),
    [orders, form.supplierId],
  );

  const itemOptions = useMemo(
    () =>
      items.map((item) => ({
        id: item.id,
        label: item.itemCode,
        secondary: locale === "ar" ? item.nameAr : item.nameEn,
        keywords: `${item.itemCode} ${item.nameEn} ${item.nameAr} ${item.barcode ?? ""}`,
      })),
    [items, locale],
  );

  function save() {
    try {
      createImportShipment(form);
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      setError(e instanceof ImportShipmentError ? e.code : "save");
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "ish.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button type="button" className="am-btn am-btn--secondary" onClick={() => setImportOpen(true)}>
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "ish.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              downloadCsv("import-shipments.csv", exportImportShipmentsCsv(filtered));
              toast.push(tif(locale, "ish.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "ish.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={() => {
              const sup = suppliers.find((s) => s.status === "active");
              setForm({
                ...EMPTY_FORM,
                expectedArrivalDate: todayIsoDate(),
                supplierId: sup?.id ?? "",
                lines: [
                  {
                    itemId: items[0]?.id ?? "",
                    quantity: "1",
                    unitCost: "0",
                    weightKg: "0",
                  },
                ],
              });
              setError("");
              setOpen(true);
            }}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "ish.add")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "ish.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{tif(locale, "ish.number")}</th>
                  <th className="px-3 py-2.5">{tif(locale, "ish.supplier")}</th>
                  <th className="px-3 py-2.5">{tif(locale, "ish.po")}</th>
                  <th className="px-3 py-2.5">{tif(locale, "ish.status")}</th>
                  <th className="px-3 py-2.5">{tif(locale, "ish.expected")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const sup = suppliers.find((x) => x.id === s.supplierId);
                  const po = orders.find((o) => o.id === s.purchaseOrderId);
                  const href = importShipmentDetailsHref(s.id);
                  return (
                    <RecordTableRow key={s.id}>
                      <td className="relative px-3 py-2.5 font-mono" dir="ltr">
                        <StretchedRecordLink href={href} label={s.number}>
                          {s.number}
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        {locale === "ar" ? sup?.nameAr : sup?.nameEn}
                      </td>
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {po?.number ?? "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tif(
                            locale,
                            `ish.status.${s.status}` as ImportFinanceKey,
                          )}
                          tone="inTransit"
                        />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(s.expectedArrivalDate, locale)}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={tif(locale, "ish.add")}
        size="lg"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {error ? (
            <p className="sm:col-span-2 text-sm text-[var(--am-danger-600)]">
              {error}
            </p>
          ) : null}
          <div className="grid gap-1 text-sm">
            <span>{tif(locale, "ish.supplier")}</span>
            <EntitySelect
              quickCreate="supplier"
              className={inputClass}
              label={tif(locale, "ish.supplier")}
              value={form.supplierId}
              onChange={(supplierId) =>
                setForm({ ...form, supplierId, purchaseOrderId: "" })
              }
              options={supplierOptions}
              placeholder="—"
              searchPlaceholder={to(locale, "ops.search")}
            />
          </div>
          <div className="grid gap-1 text-sm">
            <span>{tif(locale, "ish.po")}</span>
            <SearchableEntitySelect
              className={inputClass}
              label={tif(locale, "ish.po")}
              value={form.purchaseOrderId}
              onChange={(purchaseOrderId) =>
                setForm({ ...form, purchaseOrderId })
              }
              options={purchaseOrderOptions}
              placeholder="—"
              searchPlaceholder={to(locale, "ops.search")}
            />
          </div>
          <label className="grid gap-1 text-sm">
            {tif(locale, "ish.shipDate")}
            <input
              type="date"
              className={inputClass}
              dir="ltr"
              value={form.shipDate || ""}
              onChange={(e) => setForm({ ...form, shipDate: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            {tif(locale, "ish.expected")}
            <input
              type="date"
              className={inputClass}
              dir="ltr"
              value={form.expectedArrivalDate}
              onChange={(e) =>
                setForm({ ...form, expectedArrivalDate: e.target.value })
              }
            />
          </label>
          {(
            [
              ["containerNumber", "ish.container"],
              ["sealNumber", "ish.seal"],
              ["vesselName", "ish.vessel"],
              ["billOfLading", "ish.bl"],
              ["shippingCompany", "ish.shippingCompany"],
              ["loadingPort", "ish.loadingPort"],
              ["arrivalPort", "ish.arrivalPort"],
            ] as const
          ).map(([field, key]) => (
            <label key={field} className="grid gap-1 text-sm">
              {tif(locale, key)}
              <input
                className={inputClass}
                dir="ltr"
                value={form[field]}
                onChange={(e) =>
                  setForm({ ...form, [field]: e.target.value })
                }
              />
            </label>
          ))}
          <div className="sm:col-span-2 border-t border-[var(--am-border-default)] pt-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                {tif(locale, "ish.lines")}
              </h3>
              <button
                type="button"
                className="am-btn am-btn--secondary text-[12px]"
                onClick={() =>
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      {
                        itemId: items[0]?.id ?? "",
                        quantity: "1",
                        unitCost: "0",
                        weightKg: "0",
                      },
                    ],
                  })
                }
              >
                {tif(locale, "ish.addLine")}
              </button>
            </div>
            <ul className="grid gap-2">
              {form.lines.map((line, index) => (
                <li
                  key={`line-${index}`}
                  className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-2 sm:grid-cols-4"
                >
                  <div className="grid gap-1 text-[12px] sm:col-span-1">
                    <span>{tif(locale, "ish.item")}</span>
                    <EntitySelect
                      quickCreate="item"
                      className={inputClass}
                      label={tif(locale, "ish.item")}
                      value={line.itemId}
                      onChange={(itemId) => {
                        const next = form.lines.map((l, i) =>
                          i === index ? { ...l, itemId } : l,
                        );
                        setForm({ ...form, lines: next });
                      }}
                      options={itemOptions}
                      placeholder="—"
                      searchPlaceholder={to(locale, "ops.search")}
                    />
                  </div>
                  <label className="grid gap-1 text-[12px]">
                    {tif(locale, "ish.qty")}
                    <input
                      className={inputClass}
                      dir="ltr"
                      inputMode="decimal"
                      value={line.quantity}
                      onChange={(e) => {
                        const next = form.lines.map((l, i) =>
                          i === index ? { ...l, quantity: e.target.value } : l,
                        );
                        setForm({ ...form, lines: next });
                      }}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px]">
                    {tif(locale, "ish.unitCost")}
                    <input
                      className={inputClass}
                      dir="ltr"
                      inputMode="decimal"
                      value={line.unitCost}
                      onChange={(e) => {
                        const next = form.lines.map((l, i) =>
                          i === index ? { ...l, unitCost: e.target.value } : l,
                        );
                        setForm({ ...form, lines: next });
                      }}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px]">
                    {tif(locale, "ish.weight")}
                    <input
                      className={inputClass}
                      dir="ltr"
                      inputMode="decimal"
                      value={line.weightKg}
                      onChange={(e) => {
                        const next = form.lines.map((l, i) =>
                          i === index ? { ...l, weightKg: e.target.value } : l,
                        );
                        setForm({ ...form, lines: next });
                      }}
                    />
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-[var(--am-border-default)] pt-4">
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>

      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} title={tif(locale, "ish.import")}>
        <p className="text-[13px] text-[var(--am-text-secondary)]">{tif(locale, "ish.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function ImportShipmentsDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}