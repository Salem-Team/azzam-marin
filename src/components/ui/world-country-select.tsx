"use client";

import { useMemo } from "react";

import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  filterWorldCountries,
  getCountryLabel,
  isWorldCountryCode,
  type WorldCountryCode,
} from "@/lib/world-countries";
import type { Locale } from "@/types/i18n";

interface WorldCountrySelectProps {
  value: string;
  onChange: (code: WorldCountryCode | "", label: string) => void;
  locale: Locale;
  label: string;
  invalid?: boolean;
  required?: boolean;
  /** When true, empty value is allowed (e.g. list filters “All”). */
  allowEmpty?: boolean;
  emptyLabel?: string;
  searchPlaceholder?: string;
  className?: string;
}

export function WorldCountrySelect({
  value,
  onChange,
  locale,
  label,
  invalid = false,
  required = false,
  allowEmpty = false,
  emptyLabel,
  searchPlaceholder,
  className,
}: WorldCountrySelectProps) {
  const options = useMemo(() => {
    const countries = filterWorldCountries(locale, "").map((opt) => ({
      id: opt.code,
      label: opt.label,
      secondary: opt.code,
      keywords: `${opt.label} ${opt.code}`,
    }));
    if (!allowEmpty) return countries;
    return [
      {
        id: "",
        label: emptyLabel || (locale === "ar" ? "الكل" : "All"),
        keywords: "all empty",
      },
      ...countries,
    ];
  }, [locale, allowEmpty, emptyLabel]);

  return (
    <SearchableEntitySelect
      className={className}
      label={label}
      required={required}
      invalid={invalid}
      value={value}
      onChange={(id) => {
        if (!id) {
          onChange("", emptyLabel || "");
          return;
        }
        if (!isWorldCountryCode(id)) return;
        onChange(id, getCountryLabel(id, locale));
      }}
      options={options}
      placeholder={emptyLabel || "—"}
      searchPlaceholder={
        searchPlaceholder ||
        (locale === "ar" ? "بحث في الدول…" : "Search countries…")
      }
      emptyLabel={locale === "ar" ? "لا توجد نتائج" : "No matches"}
    />
  );
}
