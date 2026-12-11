"use client";

import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { SUPPLIER_COUNTRY_LABELS } from "@/config/mock-suppliers";
import type { Locale } from "@/types/i18n";
import type { SupplierCountryCode } from "@/types/supplier";

const COUNTRIES = Object.keys(SUPPLIER_COUNTRY_LABELS) as SupplierCountryCode[];

interface CountrySelectProps {
  value: SupplierCountryCode;
  onChange: (code: SupplierCountryCode) => void;
  locale: Locale;
  label: string;
  invalid?: boolean;
  required?: boolean;
  className?: string;
}

function countryLabel(code: SupplierCountryCode, locale: Locale) {
  return locale === "ar"
    ? SUPPLIER_COUNTRY_LABELS[code].ar
    : SUPPLIER_COUNTRY_LABELS[code].en;
}

export function CountrySelect({
  value,
  onChange,
  locale,
  label,
  invalid = false,
  required = false,
  className,
}: CountrySelectProps) {
  return (
    <SearchableEntitySelect
      className={className}
      label={label}
      required={required}
      invalid={invalid}
      value={value}
      onChange={(id) => onChange(id as SupplierCountryCode)}
      options={COUNTRIES.map((code) => ({
        id: code,
        label: countryLabel(code, locale),
        secondary: code,
        keywords: `${SUPPLIER_COUNTRY_LABELS[code].en} ${SUPPLIER_COUNTRY_LABELS[code].ar} ${code}`,
      }))}
      placeholder="—"
      searchPlaceholder={
        locale === "ar" ? "بحث في الدول…" : "Search countries…"
      }
      emptyLabel={locale === "ar" ? "لا توجد نتائج" : "No matches"}
    />
  );
}
