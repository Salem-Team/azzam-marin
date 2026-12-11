"use client";

import { useState, type ComponentProps } from "react";

import {
  QuickBankAccountCreateDialog,
  QuickBrandCreateDialog,
  QuickCashboxCreateDialog,
  QuickCustomerCreateDialog,
  QuickItemCreateDialog,
  QuickSupplierCreateDialog,
  QuickWarehouseCreateDialog,
} from "@/components/purchasing/quick-entity-create-dialogs";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import type { Locale } from "@/types/i18n";
import { useLocale } from "@/providers/locale-provider";

export type QuickCreateKind =
  | "supplier"
  | "customer"
  | "warehouse"
  | "cashbox"
  | "bank"
  | "item"
  | "brand";

type BaseProps = ComponentProps<typeof SearchableEntitySelect>;

interface EntitySelectProps extends Omit<BaseProps, "onAdd"> {
  /** Master-data kind: adds "+ Add …" (in-menu and side button) with a quick-create dialog. */
  quickCreate?: QuickCreateKind;
  /** Currency preset for cashbox / bank / item quick-create. */
  quickCreateCurrency?: "USD" | "EGP";
  /** Which field of the created record becomes the select value (default: id). */
  quickCreateValue?: (record: { id: string; code?: string; itemCode?: string; nameEn?: string }) => string;
  /** Custom handler instead of the built-in dialog. */
  onAdd?: BaseProps["onAdd"];
}

export function quickCreateLabel(locale: Locale, kind: QuickCreateKind): string {
  switch (kind) {
    case "supplier":
      return to(locale, "po.supplierAdd");
    case "customer":
      return to(locale, "customers.add");
    case "warehouse":
      return to(locale, "po.warehouseAdd");
    case "cashbox":
      return to(locale, "po.treasuryAdd");
    case "bank":
      return tif(locale, "bank.add");
    case "item":
      return to(locale, "po.itemAdd");
    case "brand":
      return locale === "ar" ? "إضافة ماركة" : "Add brand";
  }
}

/**
 * Searchable select + quick-create for master data, so every reference field
 * behaves like the purchase-invoice supplier picker (search, options, + add).
 */
export function EntitySelect({
  quickCreate,
  quickCreateCurrency,
  quickCreateValue,
  onAdd,
  addAriaLabel,
  onChange,
  scannable,
  ...rest
}: EntitySelectProps) {
  const { locale } = useLocale();
  const [session, setSession] = useState<{ query: string; n: number } | null>(
    null,
  );

  const close = () => setSession(null);
  const created = (record: {
    id: string;
    code?: string;
    itemCode?: string;
    nameEn?: string;
  }) => {
    setSession(null);
    onChange(quickCreateValue ? quickCreateValue(record) : record.id);
  };

  const handleAdd: BaseProps["onAdd"] =
    onAdd ??
    (quickCreate && !rest.disabled
      ? (query: string) =>
          setSession((prev) => ({ query, n: (prev?.n ?? 0) + 1 }))
      : undefined);

  const dialogKey = session ? `qc-${session.n}` : undefined;
  const common = session
    ? {
        open: true,
        initialName: session.query,
        onClose: close,
      }
    : null;

  return (
    <>
      <SearchableEntitySelect
        {...rest}
        scannable={scannable ?? quickCreate === "item"}
        onChange={onChange}
        onAdd={handleAdd}
        addAriaLabel={
          addAriaLabel ??
          (quickCreate ? quickCreateLabel(locale, quickCreate) : undefined)
        }
      />
      {common && quickCreate === "supplier" ? (
        <QuickSupplierCreateDialog key={dialogKey} {...common} onCreated={created} />
      ) : null}
      {common && quickCreate === "customer" ? (
        <QuickCustomerCreateDialog key={dialogKey} {...common} onCreated={created} />
      ) : null}
      {common && quickCreate === "warehouse" ? (
        <QuickWarehouseCreateDialog key={dialogKey} {...common} onCreated={created} />
      ) : null}
      {common && quickCreate === "cashbox" ? (
        <QuickCashboxCreateDialog
          key={dialogKey}
          {...common}
          defaultCurrency={quickCreateCurrency}
          onCreated={created}
        />
      ) : null}
      {common && quickCreate === "bank" ? (
        <QuickBankAccountCreateDialog
          key={dialogKey}
          {...common}
          defaultCurrency={quickCreateCurrency}
          onCreated={created}
        />
      ) : null}
      {common && quickCreate === "item" ? (
        <QuickItemCreateDialog
          key={dialogKey}
          {...common}
          defaultCurrency={quickCreateCurrency}
          onCreated={created}
        />
      ) : null}
      {common && quickCreate === "brand" ? (
        <QuickBrandCreateDialog key={dialogKey} {...common} onCreated={created} />
      ) : null}
    </>
  );
}
