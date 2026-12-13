"use client";

import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tsp } from "@/i18n/salespeople";
import { salespersonName, useJobTitles, useSalespeople } from "@/lib/salespeople-store";
import { useLocale } from "@/providers/locale-provider";

/** Optional salesperson picker for quotations and sales invoices (TA3-SLP-03). */
export function SalespersonPicker({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { locale } = useLocale();
  const people = useSalespeople();
  const titles = useJobTitles();
  const options = [
    { id: "", label: tsp(locale, "sp.none") },
    ...people
      .filter((p) => p.status === "active" || p.id === value)
      .map((p) => {
        const t = p.jobTitleId ? titles.find((x) => x.id === p.jobTitleId) : undefined;
        return {
          id: p.id,
          label: salespersonName(p, locale),
          secondary: t ? `${p.code} · ${locale === "ar" ? t.nameAr || t.nameEn : t.nameEn || t.nameAr}` : p.code,
          keywords: `${p.code} ${p.nameEn} ${p.nameAr} ${p.phone}`,
        };
      }),
  ];
  return (
    <SearchableEntitySelect
      className={className}
      value={value}
      onChange={onChange}
      options={options}
      label={tsp(locale, "sp.col.name")}
      placeholder={tsp(locale, "sp.none")}
      searchPlaceholder={tsp(locale, "sp.search")}
      disabled={disabled}
    />
  );
}
