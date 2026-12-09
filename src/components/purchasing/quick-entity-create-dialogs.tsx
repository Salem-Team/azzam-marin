"use client";

import { useState } from "react";

import { CountrySelect } from "@/components/suppliers/country-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { tc } from "@/i18n/catalog";
import { to } from "@/i18n/ops";
import { ts } from "@/i18n/suppliers";
import { BrandError, createBrand } from "@/lib/brands-store";
import { CashboxError, createCashbox } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import {
  createItem,
  generateItemCode,
  isItemCodeTaken,
} from "@/lib/items-store";
import { ITEM_UNITS } from "@/lib/items/item-form-options";
import {
  EMPTY_ITEM_FORM,
  validateItemForm,
} from "@/lib/items/item-validation";
import {
  createSupplier,
  generateSupplierCode,
  isSupplierCodeTaken,
  useSuppliers,
} from "@/lib/suppliers-store";
import {
  EMPTY_SUPPLIER_FORM,
  validateSupplierForm,
} from "@/lib/suppliers/supplier-validation";
import {
  createWarehouse,
  suggestNextWarehouseCode,
} from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { BrandRecord } from "@/types/brand";
import type { CatalogItem } from "@/types/catalog";
import type { CashboxRecord } from "@/types/finance";
import type { SupplierCountryCode, SupplierRecord } from "@/types/supplier";
import type { WarehouseRecord } from "@/types/warehouse";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]";

const NESTED_LAYER = 90;

interface QuickSupplierCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (supplier: SupplierRecord) => void;
}

export function QuickSupplierCreateDialog({
  open,
  onClose,
  onCreated,
}: QuickSupplierCreateDialogProps) {
  const { locale } = useLocale();
  const suppliers = useSuppliers();
  const [code, setCode] = useState(() => generateSupplierCode(suppliers));
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [countryCode, setCountryCode] = useState<SupplierCountryCode>("EG");
  const [phone, setPhone] = useState("+20");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCode(generateSupplierCode());
    setNameEn("");
    setNameAr("");
    setCountryCode("EG");
    setPhone("+20");
    setEmail("");
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function save() {
    const values = {
      ...EMPTY_SUPPLIER_FORM,
      code: code.trim() || generateSupplierCode(),
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim() || nameEn.trim(),
      countryCode,
      phone: phone.trim(),
      email: email.trim(),
      status: "active" as const,
    };
    const fieldErrors = validateSupplierForm(values, locale, "all", {
      duplicateCode: isSupplierCodeTaken(values.code),
    });
    if (Object.keys(fieldErrors).length > 0) {
      setError(
        fieldErrors.nameEn ||
          fieldErrors.phone ||
          fieldErrors.email ||
          fieldErrors.code ||
          fieldErrors.countryCode ||
          ts(locale, "suppliers.form.required"),
      );
      return;
    }
    if (values.nameAr.trim().length < 3) {
      setError(
        locale === "ar"
          ? "الاسم بالعربية يجب ألا يقل عن 3 أحرف."
          : "Arabic name must be at least 3 characters.",
      );
      return;
    }
    try {
      const created = createSupplier(values);
      reset();
      onCreated(created);
    } catch {
      setError(ts(locale, "suppliers.toast.persistError"));
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={to(locale, "po.quickAdd.supplier")}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.code")}
          </span>
          <input
            className={inputClass}
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.nameEn")} *
          </span>
          <input
            className={inputClass}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.nameAr")} *
          </span>
          <input
            className={inputClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.country")} *
          </span>
          <CountrySelect
            locale={locale}
            label={ts(locale, "suppliers.form.country")}
            value={countryCode}
            onChange={setCountryCode}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.phone")} *
          </span>
          <input
            className={inputClass}
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, "suppliers.form.email")} *
          </span>
          <input
            className={inputClass}
            dir="ltr"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

interface QuickWarehouseCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (warehouse: WarehouseRecord) => void;
}

export function QuickWarehouseCreateDialog({
  open,
  onClose,
  onCreated,
}: QuickWarehouseCreateDialogProps) {
  const { locale } = useLocale();
  const [code, setCode] = useState(() => suggestNextWarehouseCode());
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCode(suggestNextWarehouseCode());
    setNameEn("");
    setNameAr("");
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function save() {
    if (!nameEn.trim() || !nameAr.trim()) {
      setError(to(locale, "po.quickAdd.required"));
      return;
    }
    try {
      const created = createWarehouse({
        code: code.trim() || suggestNextWarehouseCode(),
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
        kind: "other",
        status: "active",
        addressEn: "",
        addressAr: "",
        notes: "",
      });
      reset();
      onCreated(created);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "duplicate-code"
          ? to(locale, "po.quickAdd.duplicateCode")
          : to(locale, "ops.saveError"),
      );
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={to(locale, "po.quickAdd.warehouse")}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.code")}
          </span>
          <input
            className={inputClass}
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameEn")} *
          </span>
          <input
            className={inputClass}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameAr")} *
          </span>
          <input
            className={inputClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
        </label>
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

interface QuickCashboxCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (cashbox: CashboxRecord) => void;
  defaultCurrency?: "USD" | "EGP";
}

export function QuickCashboxCreateDialog({
  open,
  onClose,
  onCreated,
  defaultCurrency = "USD",
}: QuickCashboxCreateDialogProps) {
  const { locale } = useLocale();
  const [code, setCode] = useState("CB");
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [currency, setCurrency] = useState<"USD" | "EGP">(defaultCurrency);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCode("CB");
    setNameEn("");
    setNameAr("");
    setCurrency(defaultCurrency);
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function save() {
    if (!code.trim() || !nameEn.trim() || !nameAr.trim()) {
      setError(to(locale, "po.quickAdd.required"));
      return;
    }
    try {
      const created = createCashbox({
        code: code.trim(),
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
        currency,
        status: "active",
        openingBalance: "0",
      });
      reset();
      onCreated(created);
    } catch (e) {
      setError(
        e instanceof CashboxError && e.code === "duplicate-code"
          ? to(locale, "po.quickAdd.duplicateCode")
          : to(locale, "ops.saveError"),
      );
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={to(locale, "po.quickAdd.cashbox")}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.code")} *
          </span>
          <input
            className={inputClass}
            dir="ltr"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameEn")} *
          </span>
          <input
            className={inputClass}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameAr")} *
          </span>
          <input
            className={inputClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.currency")}
          </span>
          <select
            className={inputClass}
            value={currency}
            onChange={(e) =>
              setCurrency(e.target.value === "EGP" ? "EGP" : "USD")
            }
          >
            <option value="USD">USD</option>
            <option value="EGP">EGP</option>
          </select>
        </label>
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

interface QuickBrandCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (brand: BrandRecord) => void;
}

export function QuickBrandCreateDialog({
  open,
  onClose,
  onCreated,
}: QuickBrandCreateDialogProps) {
  const { locale } = useLocale();
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setNameEn("");
    setNameAr("");
    setError(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function save() {
    if (!nameEn.trim() || !nameAr.trim()) {
      setError(to(locale, "po.quickAdd.required"));
      return;
    }
    try {
      const created = createBrand({
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
      });
      reset();
      onCreated(created);
    } catch (e) {
      setError(
        e instanceof BrandError && e.code === "duplicate"
          ? to(locale, "po.quickAdd.brandDuplicate")
          : to(locale, "ops.saveError"),
      );
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={to(locale, "po.quickAdd.brand")}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameEn")} *
          </span>
          <input
            className={cn(inputClass)}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {to(locale, "po.quickAdd.nameAr")} *
          </span>
          <input
            className={inputClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
        </label>
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

interface QuickItemCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (item: CatalogItem) => void;
  /** Prefill manufacturer from PO brands when available. */
  defaultManufacturer?: string;
  defaultCurrency?: "USD" | "EGP";
}

export function QuickItemCreateDialog(props: QuickItemCreateDialogProps) {
  if (!props.open) return null;
  return (
    <QuickItemCreateDialogSession
      key={`item-${props.defaultManufacturer ?? ""}-${props.defaultCurrency ?? "USD"}`}
      {...props}
    />
  );
}

function QuickItemCreateDialogSession({
  onClose,
  onCreated,
  defaultManufacturer = "",
  defaultCurrency = "USD",
}: QuickItemCreateDialogProps) {
  const { locale } = useLocale();
  const [itemCode, setItemCode] = useState(() => generateItemCode());
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [manufacturer, setManufacturer] = useState(defaultManufacturer);
  const [countryCode, setCountryCode] = useState("JP");
  const [unitOfMeasure, setUnitOfMeasure] = useState("PCS");
  const [unitCost, setUnitCost] = useState("0");
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    onClose();
  }

  function save() {
    const values = {
      ...EMPTY_ITEM_FORM,
      itemCode: itemCode.trim() || generateItemCode(),
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim(),
      manufacturer: manufacturer.trim(),
      countryCode: countryCode.trim(),
      countryOfOrigin: countryCode.trim(),
      unitOfMeasure: unitOfMeasure.trim() || "PCS",
      minStock: "0",
      costUsd: defaultCurrency === "USD" ? unitCost.trim() || "0" : "",
      costEgp: defaultCurrency === "EGP" ? unitCost.trim() || "0" : "",
      status: "active" as const,
    };
    const fieldErrors = validateItemForm(values, locale, "all", {
      duplicateCode: isItemCodeTaken(values.itemCode),
    });
    if (Object.keys(fieldErrors).length > 0) {
      setError(
        fieldErrors.nameEn ||
          fieldErrors.nameAr ||
          fieldErrors.manufacturer ||
          fieldErrors.countryCode ||
          fieldErrors.itemCode ||
          fieldErrors.unitOfMeasure ||
          tc(locale, "items.form.required"),
      );
      return;
    }
    try {
      const created = createItem(values);
      onCreated(created);
    } catch {
      setError(tc(locale, "items.form.saveError"));
    }
  }

  return (
    <ModalDialog
      open
      onClose={handleClose}
      title={to(locale, "po.quickAdd.item")}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={handleClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.col.code")} *
          </span>
          <input
            className={inputClass}
            dir="ltr"
            value={itemCode}
            onChange={(e) => setItemCode(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.col.nameEn")} *
          </span>
          <input
            className={inputClass}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.col.nameAr")} *
          </span>
          <input
            className={inputClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.col.manufacturer")} *
          </span>
          <input
            className={inputClass}
            value={manufacturer}
            onChange={(e) => setManufacturer(e.target.value)}
            list="po-quick-item-manufacturers"
          />
          <datalist id="po-quick-item-manufacturers">
            {["Yanmar", "Volvo Penta", "Caterpillar", "Cummins", "Parker"].map(
              (name) => (
                <option key={name} value={name} />
              ),
            )}
          </datalist>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tc(locale, "items.col.origin")} *
          </span>
          <WorldCountrySelect
            locale={locale}
            label={tc(locale, "items.col.origin")}
            value={countryCode}
            required
            onChange={(code) => setCountryCode(code || "")}
            searchPlaceholder={tc(locale, "items.form.originSearch")}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tc(locale, "items.col.uom")} *
            </span>
            <select
              className={inputClass}
              value={unitOfMeasure}
              onChange={(e) => setUnitOfMeasure(e.target.value)}
            >
              {ITEM_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "po.unitPrice")} ({defaultCurrency})
            </span>
            <input
              className={inputClass}
              dir="ltr"
              inputMode="decimal"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </label>
        </div>
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}
