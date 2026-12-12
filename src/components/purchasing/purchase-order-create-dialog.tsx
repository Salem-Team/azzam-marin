"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ClipboardList,
  PackageSearch,
  Trash2,
  Truck,
  UserRound,
} from "lucide-react";

import {
  QuickBrandCreateDialog,
  QuickCashboxCreateDialog,
  QuickItemCreateDialog,
  QuickSupplierCreateDialog,
  QuickWarehouseCreateDialog,
} from "@/components/purchasing/quick-entity-create-dialogs";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  SearchableEntitySelect,
  SearchableMultiEntitySelect,
} from "@/components/ui/searchable-entity-select";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBrands } from "@/lib/brands-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { postedPurchaseInvoiceOutstandingByCurrency } from "@/lib/accounts-payable";
import { formatMoney } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import {
  createPurchaseOrder,
  purchaseOrderTotal,
} from "@/lib/purchase-orders-store";
import { supplierDetailsHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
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
    cashboxId: "",
    brandIds: [],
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
  const brands = useBrands();
  const cashboxes = useCashboxes();
  /** Live stores so quick-created entities appear immediately in pickers. */
  const liveItems = useItems();
  const liveSuppliers = useSuppliers();
  const liveWarehouses = useWarehouses();
  const catalogItems = liveItems.length > 0 ? liveItems : items;
  const supplierList =
    liveSuppliers.length > 0 ? liveSuppliers : suppliers;
  const warehouseList =
    liveWarehouses.length > 0 ? liveWarehouses : warehouses;
  const [step, setStep] = useState<StepId>(1);
  const [form, setForm] = useState<PurchaseOrderFormValues>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [supplierCreateOpen, setSupplierCreateOpen] = useState(false);
  const [warehouseCreateOpen, setWarehouseCreateOpen] = useState(false);
  const [cashboxCreateOpen, setCashboxCreateOpen] = useState(false);
  const [brandCreateOpen, setBrandCreateOpen] = useState(false);
  const [itemCreateOpen, setItemCreateOpen] = useState(false);
  const [itemCreateLineIndex, setItemCreateLineIndex] = useState(0);

  const activeSuppliers = supplierList.filter(
    (s) =>
      s.status === "active" &&
      (s.nameEn?.trim().length ?? 0) >= 3 &&
      (s.code?.trim().length ?? 0) >= 2,
  );
  const activeWarehouses = warehouseList.filter((w) => w.status === "active");
  const activeCashboxes = cashboxes.filter(
    (c) => c.status === "active" && c.currency === form.currency,
  );
  const selectedSupplier = activeSuppliers.find(
    (s) => s.id === form.supplierId,
  );
  const selectedWarehouse = activeWarehouses.find(
    (w) => w.id === form.warehouseId,
  );
  const selectedCashbox = activeCashboxes.find((c) => c.id === form.cashboxId);
  const selectedBrands = brands.filter((b) =>
    (form.brandIds ?? []).includes(b.id),
  );

  const supplierOptions = activeSuppliers.map((s) => ({
    id: s.id,
    label: locale === "ar" ? s.nameAr : s.nameEn,
    secondary: s.code,
    keywords: `${s.nameEn} ${s.nameAr} ${s.code} ${s.email} ${s.phone}`,
  }));

  const warehouseOptions = activeWarehouses.map((w) => ({
    id: w.id,
    label: locale === "ar" ? w.nameAr : w.nameEn,
    secondary: w.code,
    keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
  }));

  const cashboxOptions = activeCashboxes.map((c) => ({
    id: c.id,
    label: locale === "ar" ? c.nameAr : c.nameEn,
    secondary: c.code,
    keywords: `${c.nameEn} ${c.nameAr} ${c.code}`,
  }));

  const brandOptions = brands.map((b) => ({
    id: b.id,
    label: locale === "ar" ? b.nameAr : b.nameEn,
    keywords: `${b.nameEn} ${b.nameAr}`,
  }));

  const brandNames = useMemo(
    () => new Set(selectedBrands.map((b) => b.nameEn.toLowerCase())),
    [selectedBrands],
  );

  function itemOptionsForLine(selectedItemId: string) {
    return catalogItems
      .filter((item) => {
        if (item.status !== "active") return false;
        if (item.id === selectedItemId) return true;
        if (brandNames.size === 0) return true;
        return brandNames.has((item.manufacturer || "").toLowerCase());
      })
      .map((item) => ({
        id: item.id,
        label: locale === "ar" ? item.nameAr : item.nameEn,
        secondary: item.itemCode,
        keywords: [
          item.itemCode,
          item.nameEn,
          item.nameAr,
          item.manufacturer,
          item.oemNumber,
          item.partNumber,
          item.barcode,
        ]
          .filter(Boolean)
          .join(" "),
      }));
  }

  function defaultUnitPrice(item: CatalogItem): string {
    if (form.currency === "EGP" && item.costEgp != null && item.costEgp > 0) {
      return String(item.costEgp);
    }
    if (item.costUsd != null && item.costUsd > 0) return String(item.costUsd);
    return "0";
  }

  function pickItemForLine(index: number, itemId: string) {
    const item = catalogItems.find((i) => i.id === itemId);
    const patch: Partial<PurchaseOrderLineForm> = { itemId };
    if (item) {
      const current = form.lines[index];
      const currentPrice = Number(current?.unitPrice);
      if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
        patch.unitPrice = defaultUnitPrice(item);
      }
    }
    setLine(index, patch);
  }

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
    setItemCreateOpen(false);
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
            <div className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "po.supplier")} *
              </span>
              <SearchableEntitySelect
                label={to(locale, "po.supplier")}
                required
                invalid={Boolean(errors.supplierId)}
                value={form.supplierId}
                onChange={(id) => setForm({ ...form, supplierId: id })}
                options={supplierOptions}
                placeholder="—"
                searchPlaceholder={to(locale, "po.supplierSearch")}
                emptyLabel={to(locale, "po.supplierEmpty")}
                onAdd={() => setSupplierCreateOpen(true)}
                addAriaLabel={to(locale, "po.supplierAdd")}
              />
              {errors.supplierId ? (
                <p className="mt-1 text-[11.5px] text-[var(--am-danger-600)]">
                  {errors.supplierId}
                </p>
              ) : null}
            </div>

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
              <div className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.currency")} *
                </span>
                <SearchableEntitySelect
                  label={to(locale, "po.currency")}
                  required
                  invalid={Boolean(errors.currency)}
                  value={form.currency}
                  onChange={(id) =>
                    setForm({
                      ...form,
                      currency: id as PurchaseOrderCurrency,
                      cashboxId: "",
                    })
                  }
                  options={[
                    { id: "USD", label: "USD" },
                    { id: "EGP", label: "EGP" },
                  ]}
                  placeholder="—"
                  searchPlaceholder={
                    locale === "ar" ? "بحث في العملات…" : "Search currencies…"
                  }
                  emptyLabel={
                    locale === "ar" ? "لا توجد عملات" : "No currencies"
                  }
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.warehouse")} *
                </span>
                <SearchableEntitySelect
                  label={to(locale, "po.warehouse")}
                  required
                  invalid={Boolean(errors.warehouseId)}
                  value={form.warehouseId ?? ""}
                  onChange={(id) => setForm({ ...form, warehouseId: id })}
                  options={warehouseOptions}
                  placeholder="—"
                  searchPlaceholder={to(locale, "po.warehouseSearch")}
                  emptyLabel={to(locale, "po.warehouseEmpty")}
                  onAdd={() => setWarehouseCreateOpen(true)}
                  addAriaLabel={to(locale, "po.warehouseAdd")}
                />
                {errors.warehouseId ? (
                  <p className="mt-1 text-[11.5px] text-[var(--am-danger-600)]">
                    {errors.warehouseId}
                  </p>
                ) : null}
              </div>
              <div className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.treasuryOptional")}
                </span>
                <SearchableEntitySelect
                  label={to(locale, "po.treasury")}
                  value={form.cashboxId ?? ""}
                  onChange={(id) => setForm({ ...form, cashboxId: id })}
                  options={cashboxOptions}
                  placeholder="—"
                  searchPlaceholder={to(locale, "po.treasurySearch")}
                  emptyLabel={to(locale, "po.treasuryEmpty")}
                  onAdd={() => setCashboxCreateOpen(true)}
                  addAriaLabel={to(locale, "po.treasuryAdd")}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="block">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "po.brands")}
                </span>
                <SearchableMultiEntitySelect
                  label={to(locale, "po.brands")}
                  values={form.brandIds ?? []}
                  onChange={(ids) => setForm({ ...form, brandIds: ids })}
                  options={brandOptions}
                  placeholder={to(locale, "po.brandsPlaceholder")}
                  searchPlaceholder={to(locale, "po.brandsSearch")}
                  emptyLabel={to(locale, "po.brandsEmpty")}
                  onAdd={() => setBrandCreateOpen(true)}
                  addAriaLabel={to(locale, "po.brandsAdd")}
                />
              </div>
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
              const selectedItem = catalogItems.find((i) => i.id === line.itemId);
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
                      <SearchableEntitySelect
                        label={to(locale, "po.item")}
                        required
                        invalid={Boolean(lineErr?.itemId)}
                        value={line.itemId}
                        onChange={(id) => pickItemForLine(index, id)}
                        options={itemOptionsForLine(line.itemId)}
                        scannable
                        placeholder={to(locale, "po.itemSelectPlaceholder")}
                        searchPlaceholder={to(locale, "po.itemSearchPlaceholder")}
                        emptyLabel={to(locale, "po.itemEmpty")}
                        onAdd={() => {
                          setItemCreateLineIndex(index);
                          setItemCreateOpen(true);
                        }}
                        addAriaLabel={to(locale, "po.itemAdd")}
                      />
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
                    {to(locale, "po.treasury")}
                  </dt>
                  <dd className="font-semibold">
                    {selectedCashbox
                      ? locale === "ar"
                        ? selectedCashbox.nameAr
                        : selectedCashbox.nameEn
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {to(locale, "po.brands")}
                  </dt>
                  <dd className="font-semibold">
                    {selectedBrands.length
                      ? selectedBrands
                          .map((b) =>
                            locale === "ar" ? b.nameAr : b.nameEn,
                          )
                          .join(" · ")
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
                    const item = catalogItems.find((i) => i.id === line.itemId);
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

      <QuickSupplierCreateDialog
        open={supplierCreateOpen}
        onClose={() => setSupplierCreateOpen(false)}
        onCreated={(created) => {
          setForm((prev) => ({ ...prev, supplierId: created.id }));
          setErrors((prev) => ({ ...prev, supplierId: undefined }));
          setSupplierCreateOpen(false);
        }}
      />
      <QuickWarehouseCreateDialog
        open={warehouseCreateOpen}
        onClose={() => setWarehouseCreateOpen(false)}
        onCreated={(created) => {
          setForm((prev) => ({ ...prev, warehouseId: created.id }));
          setErrors((prev) => ({ ...prev, warehouseId: undefined }));
          setWarehouseCreateOpen(false);
        }}
      />
      <QuickCashboxCreateDialog
        open={cashboxCreateOpen}
        onClose={() => setCashboxCreateOpen(false)}
        defaultCurrency={form.currency}
        onCreated={(created) => {
          setForm((prev) => ({ ...prev, cashboxId: created.id }));
          setCashboxCreateOpen(false);
        }}
      />
      <QuickBrandCreateDialog
        open={brandCreateOpen}
        onClose={() => setBrandCreateOpen(false)}
        onCreated={(created) => {
          setForm((prev) => ({
            ...prev,
            brandIds: [...(prev.brandIds ?? []), created.id],
          }));
          setBrandCreateOpen(false);
        }}
      />
      <QuickItemCreateDialog
        open={itemCreateOpen}
        onClose={() => setItemCreateOpen(false)}
        defaultCurrency={form.currency}
        defaultManufacturer={
          selectedBrands[0]
            ? selectedBrands[0].nameEn
            : ""
        }
        onCreated={(created) => {
          const price =
            form.currency === "EGP" && created.costEgp != null && created.costEgp > 0
              ? String(created.costEgp)
              : created.costUsd > 0
                ? String(created.costUsd)
                : "0";
          setForm((prev) => ({
            ...prev,
            lines: prev.lines.map((line, i) =>
              i === itemCreateLineIndex
                ? { ...line, itemId: created.id, unitPrice: price }
                : line,
            ),
          }));
          setErrors((prev) => {
            if (!prev.lineErrors) return prev;
            const nextLineErrors = [...prev.lineErrors];
            if (nextLineErrors[itemCreateLineIndex]) {
              nextLineErrors[itemCreateLineIndex] = {
                ...nextLineErrors[itemCreateLineIndex],
                itemId: undefined,
              };
            }
            return { ...prev, lineErrors: nextLineErrors };
          });
          setItemCreateOpen(false);
        }}
      />
    </ModalDialog>
  );
}
