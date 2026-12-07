"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ClipboardList,
  PackageSearch,
  Search,
  Trash2,
  Truck,
  UserRound,
} from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import { formatMoney } from "@/lib/format";
import {
  createPurchaseOrder,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import { supplierDetailsHref } from "@/lib/record-routes";
import type { Locale } from "@/types/i18n";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type {
  PurchaseOrderCurrency,
  PurchaseOrderFormValues,
  PurchaseOrderLineForm,
  PurchaseOrderRecord,
} from "@/types/purchase-order";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseRecord } from "@/types/warehouse";

function formatSupplierDerivedAp(supplierId: string, locale: Locale): string {
  const ap = postedPurchaseInvoiceOutstandingByCurrency(supplierId);
  const parts = [
    ap.USD > 0.009 ? formatMoney(ap.USD, "USD", locale) : null,
    ap.EGP > 0.009 ? formatMoney(ap.EGP, "EGP", locale) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : formatMoney(0, "USD", locale);
}

type StepId = 1 | 2 | 3 | 4;

type FormErrors = {
  supplierId?: string;
  currency?: string;
  warehouseId?: string;
  lines?: string;
  lineErrors?: Array<{
    itemId?: string;
    quantity?: string;
    unitPrice?: string;
  }>;
};

function emptyForm(): PurchaseOrderFormValues {
  return {
    supplierId: "",
    orderDate: todayIsoDate(),
    expectedDeliveryDate: "",
    currency: "USD",
    notes: "",
    warehouseId: "",
    referenceNumber: "",
    lines: [{ itemId: "", quantity: "1", unitPrice: "0" }],
  };
}

/** Drop blank/extra lines so "Add line" accidents do not block Continue. */
export function pruneEmptyPoLines(
  lines: PurchaseOrderFormValues["lines"],
): PurchaseOrderFormValues["lines"] {
  return lines.filter((line) => line.itemId.trim() !== "");
}

function validateForm(
  form: PurchaseOrderFormValues,
  locale: import("@/types/i18n").Locale,
): FormErrors {
  const errors: FormErrors = {};
  if (!form.supplierId.trim()) {
    errors.supplierId = to(locale, "po.validation.supplier");
  }
  if (!form.currency) {
    errors.currency = to(locale, "po.validation.currency");
  }
  if (!form.warehouseId?.trim()) {
    errors.warehouseId = to(locale, "po.validation.warehouse");
  }
  const lines = pruneEmptyPoLines(form.lines);
  if (!lines.length) {
    errors.lines = to(locale, "po.validation.lines");
  }
  const lineErrors = lines.map((line) => {
    const row: { itemId?: string; quantity?: string; unitPrice?: string } = {};
    if (!line.itemId.trim()) row.itemId = to(locale, "po.validation.item");
    const qty = Number(line.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      row.quantity = to(locale, "po.validation.qty");
    }
    const price = Number(line.unitPrice);
    if (!Number.isFinite(price) || price < 0) {
      row.unitPrice = to(locale, "po.validation.price");
    }
    return row;
  });
  if (lineErrors.some((row) => row.itemId || row.quantity || row.unitPrice)) {
    errors.lineErrors = lineErrors;
    if (!errors.lines) errors.lines = to(locale, "po.validation.lines");
  }
  return errors;
}

function itemMatchesQuery(item: CatalogItem, q: string): boolean {
  if (!q) return true;
  const hay = [
    item.itemCode,
    item.nameEn,
    item.nameAr,
    item.manufacturer,
    item.oemNumber,
    item.partNumber,
    item.barcode,
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

interface PurchaseOrderCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (order: PurchaseOrderRecord) => void;
  onError: () => void;
  suppliers: readonly SupplierRecord[];
  items: readonly CatalogItem[];
  warehouses: readonly WarehouseRecord[];
}

export function PurchaseOrderCreateDialog({
  open,
  onClose,
  onCreated,
  onError,
  suppliers,
  items,
  warehouses,
}: PurchaseOrderCreateDialogProps) {
  const { locale } = useLocale();
  const [step, setStep] = useState<StepId>(1);
  const [form, setForm] = useState<PurchaseOrderFormValues>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [itemQuery, setItemQuery] = useState("");

  const activeSuppliers = suppliers.filter(
    (s) =>
      s.status === "active" &&
      (s.nameEn?.trim().length ?? 0) >= 3 &&
      (s.code?.trim().length ?? 0) >= 2,
  );
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const selectedSupplier = activeSuppliers.find(
    (s) => s.id === form.supplierId,
  );
  const selectedWarehouse = activeWarehouses.find(
    (w) => w.id === form.warehouseId,
  );

  const filteredItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return items.filter(
      (item) => item.status === "active" && itemMatchesQuery(item, q),
    );
  }, [items, itemQuery]);

  const previewTotal = useMemo(() => {
    return form.lines.reduce((sum, line) => {
      const qty = Number(line.quantity);
      const price = Number(line.unitPrice);
      if (!Number.isFinite(qty) || !Number.isFinite(price)) return sum;
      return sum + qty * price;
    }, 0);
  }, [form.lines]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]";

  const steps = [
    {
      id: 1,
      label: to(locale, "po.wizard.supplier"),
      icon: UserRound,
    },
    {
      id: 2,
      label: to(locale, "po.wizard.header"),
      icon: ClipboardList,
    },
    {
      id: 3,
      label: to(locale, "po.wizard.lines"),
      icon: PackageSearch,
    },
    {
      id: 4,
      label: to(locale, "po.wizard.review"),
      icon: Truck,
    },
  ] as const;

  function reset() {
    setStep(1);
    setForm(emptyForm());
    setErrors({});
    setItemQuery("");
  }

  function handleClose() {
    reset();
    onClose();
  }

  function setLine(index: number, patch: Partial<PurchaseOrderLineForm>) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => (i === index ? { ...l, ...patch } : l)),
    }));
  }

  function goNext() {
    if (step === 1) {
      if (!form.supplierId.trim()) {
        setErrors({ supplierId: to(locale, "po.validation.supplier") });
        return;
      }
      setErrors({});
      setStep(2);
      return;
    }
    if (step === 2) {
      const nextErrors: FormErrors = {};
      if (!form.currency) {
        nextErrors.currency = to(locale, "po.validation.currency");
      }
      if (!form.warehouseId?.trim()) {
        nextErrors.warehouseId = to(locale, "po.validation.warehouse");
      }
      if (nextErrors.currency || nextErrors.warehouseId) {
        setErrors(nextErrors);
        return;
      }
      setErrors({});
      setStep(3);
      return;
    }
    if (step === 3) {
      const pruned = {
        ...form,
        lines: pruneEmptyPoLines(form.lines),
      };
      const nextErrors = validateForm(pruned, locale);
      if (nextErrors.lineErrors || nextErrors.lines) {
        setErrors(nextErrors);
        return;
      }
      setForm(pruned);
      setErrors({});
      setStep(4);
    }
  }

  function save() {
    const pruned = {
      ...form,
      lines: pruneEmptyPoLines(form.lines),
    };
    const nextErrors = validateForm(pruned, locale);
    setErrors(nextErrors);
    if (
      nextErrors.supplierId ||
      nextErrors.currency ||
      nextErrors.warehouseId ||
      nextErrors.lineErrors ||
      nextErrors.lines
    ) {
      onError();
      return;
    }
    try {
      const po = createPurchaseOrder(pruned);
      void purchaseOrderTotal(po);
      reset();
      onCreated(po);
    } catch {
      onError();
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={to(locale, "po.add")}
      size="xl"
      footer={
        <div className="flex flex-wrap justify-between gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <div className="flex flex-wrap gap-2">
            {step > 1 ? (
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
                onClick={() => setStep((s) => (s - 1) as StepId)}
              >
                {to(locale, "po.wizard.back")}
              </button>
            ) : null}
            {step < 4 ? (
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
                onClick={goNext}
              >
                {to(locale, "po.wizard.next")}
              </button>
            ) : (
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
                onClick={save}
              >
                {to(locale, "po.wizard.confirmSave")}
              </button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <WizardStepper
          steps={[...steps]}
          current={step}
          progressLabel={to(locale, "po.wizard.progress").replace(
            "{step}",
            String(step),
          )}
        />

        {step === 1 ? (
          <div className="space-y-3">
            <label className="block" htmlFor="po-create-supplier">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.supplier")} *
              </span>
              <select
                id="po-create-supplier"
                aria-label={`${to(locale, "po.supplier")} *`}
                className={cn(
                  inputClass,
                  errors.supplierId && "border-[var(--am-danger-600)]",
                )}
                value={form.supplierId}
                onChange={(e) =>
                  setForm({ ...form, supplierId: e.target.value })
                }
              >
                <option value="">—</option>
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {locale === "ar" ? s.nameAr : s.nameEn} ({s.code})
                  </option>
                ))}
              </select>
              {errors.supplierId ? (
                <p className="mt-1 text-[11.5px] text-[var(--am-danger-600)]">
                  {errors.supplierId}
                </p>
              ) : null}
            </label>

            {selectedSupplier ? (
              <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3 text-[12.5px]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[var(--am-text-primary)]">
                      {locale === "ar"
                        ? selectedSupplier.nameAr
                        : selectedSupplier.nameEn}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px]" dir="ltr">
                      {selectedSupplier.code}
                    </p>
                  </div>
                  <Link
                    href={supplierDetailsHref(selectedSupplier.id)}
                    className="font-semibold text-[var(--am-blue-700)] hover:underline"
                  >
                    {to(locale, "po.openSupplier")}
                  </Link>
                </div>
                <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {to(locale, "po.supplierCountry")}
                    </dt>
                    <dd className="font-medium" dir="ltr">
                      {selectedSupplier.countryCode || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {to(locale, "po.supplierPhone")}
                    </dt>
                    <dd className="font-medium" dir="ltr">
                      {selectedSupplier.phone || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {to(locale, "po.supplierEmail")}
                    </dt>
                    <dd className="font-medium" dir="ltr">
                      {selectedSupplier.email || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {to(locale, "po.supplierBalance")}
                    </dt>
                    <dd className="font-medium tabular-nums" dir="ltr">
                      {formatSupplierDerivedAp(selectedSupplier.id, locale)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] text-[var(--am-text-secondary)]">
                  {to(locale, "po.supplierBalanceNote")}
                </p>
              </div>
            ) : (
              <p className="text-[12.5px] text-[var(--am-text-secondary)]">
                {to(locale, "po.noSupplierHint")}{" "}
                <Link
                  href="/suppliers"
                  className="font-semibold text-[var(--am-blue-700)] hover:underline"
                >
                  {to(locale, "po.goSuppliers")}
                </Link>
              </p>
            )}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.date")}
                </span>
                <input
                  type="date"
                  className={inputClass}
                  dir="ltr"
                  value={form.orderDate}
                  onChange={(e) =>
                    setForm({ ...form, orderDate: e.target.value })
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.expected")}
                </span>
                <input
                  type="date"
                  className={inputClass}
                  dir="ltr"
                  value={form.expectedDeliveryDate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      expectedDeliveryDate: e.target.value,
                    })
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.currency")} *
                </span>
                <select
                  className={cn(
                    inputClass,
                    errors.currency && "border-[var(--am-danger-600)]",
                  )}
                  value={form.currency}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      currency: e.target.value as PurchaseOrderCurrency,
                    })
                  }
                >
                  <option value="USD">USD</option>
                  <option value="EGP">EGP</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.warehouse")} *
                </span>
                <select
                  className={cn(
                    inputClass,
                    errors.warehouseId && "border-[var(--am-danger-600)]",
                  )}
                  value={form.warehouseId ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, warehouseId: e.target.value })
                  }
                >
                  <option value="">—</option>
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {locale === "ar" ? w.nameAr : w.nameEn}
                    </option>
                  ))}
                </select>
                {errors.warehouseId ? (
                  <p className="mt-1 text-[11.5px] text-[var(--am-danger-600)]">
                    {errors.warehouseId}
                  </p>
                ) : null}
              </label>
              <label className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.reference")}
                </span>
                <input
                  className={inputClass}
                  dir="ltr"
                  value={form.referenceNumber ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, referenceNumber: e.target.value })
                  }
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.notes")}
              </span>
              <textarea
                className={cn(inputClass, "min-h-[4.5rem] resize-y")}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.itemSearch")}
              </span>
              <span className="relative block">
                <Search
                  className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
                  aria-hidden
                />
                <input
                  className={cn(inputClass, "ps-8")}
                  value={itemQuery}
                  onChange={(e) => setItemQuery(e.target.value)}
                  placeholder={to(locale, "po.itemSearchPlaceholder")}
                />
              </span>
            </label>

            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-semibold">
                {to(locale, "po.lines")} *
              </p>
              <button
                type="button"
                className="text-[12px] font-semibold text-[var(--am-blue-700)]"
                onClick={() =>
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      { itemId: "", quantity: "1", unitPrice: "0" },
                    ],
                  })
                }
              >
                {to(locale, "po.addLine")}
              </button>
            </div>

            {form.lines.map((line, index) => {
              const lineErr = errors.lineErrors?.[index];
              const selectedItem = items.find((i) => i.id === line.itemId);
              const qty = Number(line.quantity);
              const price = Number(line.unitPrice);
              const lineTotal =
                Number.isFinite(qty) && Number.isFinite(price)
                  ? qty * price
                  : 0;
              return (
                <div
                  key={index}
                  className="space-y-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2.5"
                >
                  <div className="grid gap-2 lg:grid-cols-[minmax(0,1.6fr)_5.5rem_6.5rem_6.5rem_auto]">
                    <div>
                      <select
                        className={cn(
                          inputClass,
                          lineErr?.itemId && "border-[var(--am-danger-600)]",
                        )}
                        value={line.itemId}
                        onChange={(e) =>
                          setLine(index, { itemId: e.target.value })
                        }
                      >
                        <option value="">—</option>
                        {filteredItems.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.itemCode} —{" "}
                            {locale === "ar" ? item.nameAr : item.nameEn}
                          </option>
                        ))}
                      </select>
                      {selectedItem ? (
                        <p className="mt-1 truncate text-[11px] text-[var(--am-text-secondary)]">
                          {[
                            selectedItem.manufacturer,
                            selectedItem.oemNumber,
                            selectedItem.partNumber,
                          ]
                            .filter(Boolean)
                            .join(" · ") || selectedItem.itemCode}
                        </p>
                      ) : null}
                      {lineErr?.itemId ? (
                        <p className="mt-1 text-[11px] text-[var(--am-danger-600)]">
                          {lineErr.itemId}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <input
                        className={cn(
                          inputClass,
                          lineErr?.quantity && "border-[var(--am-danger-600)]",
                        )}
                        dir="ltr"
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(e) =>
                          setLine(index, { quantity: e.target.value })
                        }
                        aria-label={to(locale, "po.qty")}
                      />
                      {lineErr?.quantity ? (
                        <p className="mt-1 text-[11px] text-[var(--am-danger-600)]">
                          {lineErr.quantity}
                        </p>
                      ) : null}
                    </div>
                    <div>
                      <input
                        className={cn(
                          inputClass,
                          lineErr?.unitPrice &&
                            "border-[var(--am-danger-600)]",
                        )}
                        dir="ltr"
                        inputMode="decimal"
                        value={line.unitPrice}
                        onChange={(e) =>
                          setLine(index, { unitPrice: e.target.value })
                        }
                        aria-label={to(locale, "po.unitPrice")}
                      />
                      {lineErr?.unitPrice ? (
                        <p className="mt-1 text-[11px] text-[var(--am-danger-600)]">
                          {lineErr.unitPrice}
                        </p>
                      ) : null}
                    </div>
                    <div
                      className="flex h-[42px] items-center justify-end px-1 text-[12.5px] font-semibold tabular-nums"
                      dir="ltr"
                    >
                      {formatMoney(lineTotal, form.currency, locale)}
                    </div>
                    <button
                      type="button"
                      className="am-focus-ring inline-flex size-9 items-center justify-center text-[var(--am-danger-600)]"
                      disabled={form.lines.length <= 1}
                      onClick={() =>
                        setForm({
                          ...form,
                          lines: form.lines.filter((_, i) => i !== index),
                        })
                      }
                      aria-label={to(locale, "stock.removeLine")}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              );
            })}

            <p className="text-end text-[13px] font-bold tabular-nums" dir="ltr">
              {to(locale, "po.grandTotal")}:{" "}
              {formatMoney(previewTotal, form.currency, locale)}
            </p>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-3 text-[12.5px]">
            <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
                {to(locale, "po.wizard.review")}
              </p>
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.supplier")}
                  </dt>
                  <dd className="font-semibold">
                    {selectedSupplier
                      ? locale === "ar"
                        ? selectedSupplier.nameAr
                        : selectedSupplier.nameEn
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.warehouse")}
                  </dt>
                  <dd className="font-semibold">
                    {selectedWarehouse
                      ? locale === "ar"
                        ? selectedWarehouse.nameAr
                        : selectedWarehouse.nameEn
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.date")}
                  </dt>
                  <dd className="font-semibold" dir="ltr">
                    {form.orderDate || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.currency")}
                  </dt>
                  <dd className="font-semibold" dir="ltr">
                    {form.currency}
                  </dd>
                </div>
              </dl>
              {form.notes.trim() ? (
                <p className="mt-2 text-[var(--am-text-secondary)]">
                  {form.notes}
                </p>
              ) : null}
            </div>

            <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
              <table className="w-full min-w-[28rem] text-start">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2">{to(locale, "po.item")}</th>
                    <th className="px-3 py-2 text-end">{to(locale, "po.qty")}</th>
                    <th className="px-3 py-2 text-end">
                      {to(locale, "po.unitPrice")}
                    </th>
                    <th className="px-3 py-2 text-end">
                      {to(locale, "po.lineTotal")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {form.lines.map((line, index) => {
                    const item = items.find((i) => i.id === line.itemId);
                    const qty = Number(line.quantity) || 0;
                    const price = Number(line.unitPrice) || 0;
                    return (
                      <tr
                        key={index}
                        className="border-t border-[var(--am-border-default)]"
                      >
                        <td className="px-3 py-2">
                          {item
                            ? `${item.itemCode} — ${
                                locale === "ar" ? item.nameAr : item.nameEn
                              }`
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                          {qty}
                        </td>
                        <td className="px-3 py-2 text-end" dir="ltr">
                          {formatMoney(price, form.currency, locale)}
                        </td>
                        <td className="px-3 py-2 text-end font-semibold" dir="ltr">
                          {formatMoney(qty * price, form.currency, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-end text-[14px] font-bold text-[var(--am-blue-700)] tabular-nums" dir="ltr">
              {to(locale, "po.grandTotal")}:{" "}
              {formatMoney(previewTotal, form.currency, locale)}
            </p>
            <p className="text-[11.5px] text-[var(--am-text-secondary)]">
              {to(locale, "po.createStockNote")}
            </p>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}
