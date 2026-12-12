"use client";

import { useState, type ReactNode } from "react";

import { splitInitialName } from "@/components/purchasing/quick-entity-create-dialogs";
import { priceListErrorMessage } from "@/components/pricing/price-lists/price-lists-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { to } from "@/i18n/ops";
import { partnerErrorMessage, tp } from "@/i18n/partners";
import { tpl } from "@/i18n/price-lists-hub";
import { generateItemCode, listItems } from "@/lib/items-store";
import { ITEM_MANUFACTURERS } from "@/lib/items/item-form-options";
import { createPartner, EMPTY_PARTNER_FORM } from "@/lib/partners-capital-store";
import { suggestPriceListCode } from "@/lib/price-lists-overview";
import {
  createPriceList,
  listPriceLists,
  PriceListError,
} from "@/lib/price-lists-store";
import { createSparePart, isSparePartNumberTaken } from "@/lib/spare-parts-store";
import { PART_CATEGORIES } from "@/lib/spare-parts/spare-part-persist";
import {
  EMPTY_SPARE_FORM,
  validateSparePartForm,
} from "@/lib/spare-parts/spare-part-validation";
import { useLocale } from "@/providers/locale-provider";
import type { PartCategoryId, SparePartRecord } from "@/types/catalog";
import type { PartnerRecord } from "@/types/partner-capital";
import type { PriceList, PricingCurrency } from "@/types/pricing";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]";

const NESTED_LAYER = 90;

interface QuickDialogBaseProps<T> {
  open: boolean;
  /** Prefills the name from the select search text. */
  initialName?: string;
  onClose: () => void;
  onCreated: (record: T) => void;
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
      {children}
    </span>
  );
}

function QuickShell({
  open,
  title,
  onClose,
  onSave,
  error,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  error: string | null;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      layer={NESTED_LAYER}
      footer={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
            onClick={onClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={onSave}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      }
    >
      <div className="grid gap-3">
        {children}
        {error ? (
          <p className="text-[12px] text-[var(--am-danger-600)]">{error}</p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Partner ─────────────────────────── */

export function QuickPartnerCreateDialog({
  open,
  onClose,
  onCreated,
  initialName = "",
}: QuickDialogBaseProps<PartnerRecord>) {
  const { locale } = useLocale();
  const [nameEn, setNameEn] = useState(() => splitInitialName(initialName).en);
  const [nameAr, setNameAr] = useState(() => splitInitialName(initialName).ar);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!nameEn.trim() || !nameAr.trim()) {
      setError(to(locale, "po.quickAdd.required"));
      return;
    }
    try {
      const created = createPartner({
        ...EMPTY_PARTNER_FORM,
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
        phone: phone.trim(),
        status: "active",
      });
      onCreated(created);
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  return (
    <QuickShell
      open={open}
      title={tp(locale, "ptr.addPartner")}
      onClose={onClose}
      onSave={save}
      error={error}
    >
      <label className="block">
        <FieldLabel>{tp(locale, "ptr.f.nameEn")} *</FieldLabel>
        <input dir="ltr" className={inputClass} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </label>
      <label className="block">
        <FieldLabel>{tp(locale, "ptr.f.nameAr")} *</FieldLabel>
        <input dir="rtl" className={inputClass} value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
      </label>
      <label className="block">
        <FieldLabel>{tp(locale, "ptr.f.phone")}</FieldLabel>
        <input dir="ltr" type="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
    </QuickShell>
  );
}

/* ─────────────────────────── Spare part ─────────────────────────── */

export function QuickSparePartCreateDialog({
  open,
  onClose,
  onCreated,
  initialName = "",
}: QuickDialogBaseProps<SparePartRecord>) {
  const { locale } = useLocale();
  const [partNumber, setPartNumber] = useState("");
  const [nameEn, setNameEn] = useState(() => splitInitialName(initialName).en);
  const [nameAr, setNameAr] = useState(() => splitInitialName(initialName).ar);
  const [manufacturer, setManufacturer] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [countryOfOrigin, setCountryOfOrigin] = useState("");
  const [partCategory, setPartCategory] = useState<PartCategoryId>(EMPTY_SPARE_FORM.partCategory);
  const [error, setError] = useState<string | null>(null);

  function save() {
    const values = {
      ...EMPTY_SPARE_FORM,
      itemCode: generateItemCode(listItems()),
      partNumber: partNumber.trim(),
      nameEn: nameEn.trim(),
      nameAr: nameAr.trim(),
      manufacturer: manufacturer.trim(),
      countryCode,
      countryOfOrigin,
      partCategory,
    };
    const errors = validateSparePartForm(values, locale, "all", {
      duplicatePartNumber: isSparePartNumberTaken(values.partNumber),
    });
    const first =
      errors.partNumber ||
      errors.nameEn ||
      errors.nameAr ||
      errors.manufacturer ||
      errors.countryCode ||
      Object.values(errors)[0];
    if (first) {
      setError(first);
      return;
    }
    try {
      const { part } = createSparePart(values);
      onCreated(part);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        msg === "duplicate-part"
          ? tc(locale, "spare.form.duplicatePart")
          : tc(locale, "items.form.saveError"),
      );
    }
  }

  return (
    <QuickShell
      open={open}
      title={tc(locale, "spare.add")}
      onClose={onClose}
      onSave={save}
      error={error}
    >
      <label className="block">
        <FieldLabel>{tc(locale, "spare.col.part")} *</FieldLabel>
        <input dir="ltr" className={inputClass} value={partNumber} onChange={(e) => setPartNumber(e.target.value)} />
      </label>
      <label className="block">
        <FieldLabel>{tc(locale, "items.col.nameEn")} *</FieldLabel>
        <input dir="ltr" className={inputClass} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </label>
      <label className="block">
        <FieldLabel>{tc(locale, "items.col.nameAr")} *</FieldLabel>
        <input dir="rtl" className={inputClass} value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
      </label>
      <div className="block">
        <FieldLabel>{tc(locale, "catalog.filter.manufacturer")} *</FieldLabel>
        <SearchableEntitySelect
          label={tc(locale, "catalog.filter.manufacturer")}
          required
          creatable
          value={manufacturer}
          onChange={setManufacturer}
          options={ITEM_MANUFACTURERS.map((name) => ({ id: name, label: name }))}
          placeholder="—"
        />
      </div>
      <div className="block">
        <FieldLabel>{tc(locale, "spare.col.origin")} *</FieldLabel>
        <WorldCountrySelect
          locale={locale}
          label={tc(locale, "spare.col.origin")}
          value={countryCode}
          required
          onChange={(code, label) => {
            setCountryCode(code || "");
            setCountryOfOrigin(label || "");
          }}
        />
      </div>
      <div className="block">
        <FieldLabel>{tc(locale, "spare.filter.category")} *</FieldLabel>
        <SearchableEntitySelect
          label={tc(locale, "spare.filter.category")}
          required
          value={partCategory}
          onChange={(id) => setPartCategory(id as PartCategoryId)}
          options={PART_CATEGORIES.map((c) => ({
            id: c,
            label: tc(locale, `spare.category.${c}` as CatalogKey),
          }))}
        />
      </div>
    </QuickShell>
  );
}

/* ─────────────────────────── Price list ─────────────────────────── */

export function QuickPriceListCreateDialog({
  open,
  onClose,
  onCreated,
  initialName = "",
  defaultCurrency = "USD",
}: QuickDialogBaseProps<PriceList> & { defaultCurrency?: PricingCurrency }) {
  const { locale } = useLocale();
  const [code, setCode] = useState(() =>
    suggestPriceListCode(listPriceLists().map((l) => l.code)),
  );
  const [nameEn, setNameEn] = useState(() => splitInitialName(initialName).en);
  const [nameAr, setNameAr] = useState(() => splitInitialName(initialName).ar);
  const [currency, setCurrency] = useState<PricingCurrency>(defaultCurrency);
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!code.trim() || !nameEn.trim() || !nameAr.trim()) {
      setError(to(locale, "po.quickAdd.required"));
      return;
    }
    try {
      const created = createPriceList({
        code: code.trim(),
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
        currency,
        status: "active",
        basis: "manual",
      });
      onCreated(created);
    } catch (e) {
      setError(priceListErrorMessage(locale, e instanceof PriceListError ? e.code : ""));
    }
  }

  return (
    <QuickShell
      open={open}
      title={tpl(locale, "pl.new")}
      onClose={onClose}
      onSave={save}
      error={error}
    >
      <label className="block">
        <FieldLabel>{tpl(locale, "pl.f.code")} *</FieldLabel>
        <input dir="ltr" className={inputClass} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      </label>
      <label className="block">
        <FieldLabel>{tpl(locale, "pl.f.nameEn")} *</FieldLabel>
        <input dir="ltr" className={inputClass} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </label>
      <label className="block">
        <FieldLabel>{tpl(locale, "pl.f.nameAr")} *</FieldLabel>
        <input dir="rtl" className={inputClass} value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
      </label>
      <div className="block">
        <FieldLabel>{tpl(locale, "pl.f.currency")}</FieldLabel>
        <SearchableEntitySelect
          label={tpl(locale, "pl.f.currency")}
          value={currency}
          onChange={(id) => setCurrency(id as PricingCurrency)}
          options={[
            { id: "USD", label: "USD" },
            { id: "EGP", label: "EGP" },
          ]}
        />
      </div>
    </QuickShell>
  );
}
