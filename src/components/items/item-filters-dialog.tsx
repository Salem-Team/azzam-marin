"use client";

import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { tc, type CatalogKey } from "@/i18n/catalog";
import type { ItemFilters } from "@/lib/catalog-query";
import { cn } from "@/lib/cn";
import type {
  ItemCategoryId,
  ItemStatusId,
  ItemTypeId,
  StockLevelFilterId,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";

interface ItemFiltersDialogProps {
  open: boolean;
  locale: Locale;
  draft: ItemFilters;
  onDraftChange: (next: ItemFilters) => void;
  /** Form manufacturers ∪ catalog data. */
  manufacturers: readonly string[];
  /** Form units ∪ catalog data. */
  units: readonly string[];
  itemTypes: readonly ItemTypeId[];
  categories: readonly ItemCategoryId[];
  statuses: readonly ItemStatusId[];
  stockLevels: readonly StockLevelFilterId[];
  onClose: () => void;
  onClear: () => void;
  onApply: () => void;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-[12px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-secondary)]">
        {title}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block min-w-0", className)}>
      <span className="mb-1 block text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </span>
      {children}
    </label>
  );
}

export function ItemFiltersDialog({
  open,
  locale,
  draft,
  onDraftChange,
  manufacturers,
  units,
  itemTypes,
  categories,
  statuses,
  stockLevels,
  onClose,
  onClear,
  onApply,
}: ItemFiltersDialogProps) {
  function patch(partial: Partial<ItemFilters>) {
    onDraftChange({ ...draft, ...partial });
  }

  const allLabel = tc(locale, "catalog.filter.all");
  const searchPh = locale === "ar" ? "بحث…" : "Search…";
  const emptyPh = locale === "ar" ? "لا نتائج" : "No matches";

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={tc(locale, "catalog.filters")}
      size="md"
      footer={
        <>
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring"
            onClick={onClear}
          >
            {tc(locale, "catalog.clearFilters")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={onApply}
          >
            <SlidersHorizontal className="size-3.5" aria-hidden />
            {tc(locale, "catalog.applyFilters")}
          </button>
        </>
      }
    >
      <div className="grid gap-3.5">
        <Section title={tc(locale, "items.filters.section.classify")}>
          <Field label={tc(locale, "items.filter.type")}>
            <SearchableEntitySelect
              label={tc(locale, "items.filter.type")}
              value={draft.type}
              onChange={(id) => patch({ type: id as ItemTypeId | "" })}
              options={[
                { id: "", label: allLabel },
                ...itemTypes.map((type) => ({
                  id: type,
                  label: tc(locale, `items.type.${type}` as CatalogKey),
                })),
              ]}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
          <Field label={tc(locale, "items.filter.category")}>
            <SearchableEntitySelect
              label={tc(locale, "items.filter.category")}
              value={draft.category}
              onChange={(id) =>
                patch({ category: id as ItemCategoryId | "" })
              }
              options={[
                { id: "", label: allLabel },
                ...categories.map((cat) => ({
                  id: cat,
                  label: tc(locale, `items.category.${cat}` as CatalogKey),
                })),
              ]}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
        </Section>

        <Section title={tc(locale, "items.filters.section.source")}>
          <Field label={tc(locale, "catalog.filter.manufacturer")}>
            <SearchableEntitySelect
              label={tc(locale, "catalog.filter.manufacturer")}
              value={draft.manufacturer}
              onChange={(id) => patch({ manufacturer: id })}
              options={[
                { id: "", label: allLabel },
                ...manufacturers.map((m) => ({ id: m, label: m })),
              ]}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
          <Field label={tc(locale, "items.filter.origin")}>
            <WorldCountrySelect
              value={draft.countryCode}
              locale={locale}
              label={tc(locale, "items.filter.origin")}
              allowEmpty
              emptyLabel={tc(locale, "catalog.filter.all")}
              searchPlaceholder={tc(locale, "items.form.originSearch")}
              onChange={(code) => patch({ countryCode: code })}
            />
          </Field>
        </Section>

        <Section title={tc(locale, "items.filters.section.status")}>
          <Field label={tc(locale, "items.filter.status")}>
            <SearchableEntitySelect
              label={tc(locale, "items.filter.status")}
              value={draft.statuses}
              onChange={(id) =>
                patch({ statuses: id as ItemStatusId | "" })
              }
              options={[
                { id: "", label: allLabel },
                ...statuses.map((status) => ({
                  id: status,
                  label: tc(locale, `items.status.${status}` as CatalogKey),
                })),
              ]}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
          <Field label={tc(locale, "items.filter.uom")}>
            <SearchableEntitySelect
              label={tc(locale, "items.filter.uom")}
              value={draft.unitOfMeasure}
              onChange={(id) => patch({ unitOfMeasure: id })}
              options={[
                { id: "", label: allLabel },
                ...units.map((u) => ({ id: u, label: u })),
              ]}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
          <Field
            label={tc(locale, "items.filter.stockLevel")}
            className="sm:col-span-2"
          >
            <SearchableEntitySelect
              label={tc(locale, "items.filter.stockLevel")}
              value={draft.stockLevel}
              onChange={(id) =>
                patch({ stockLevel: id as StockLevelFilterId })
              }
              options={stockLevels.map((level) => ({
                id: level,
                label: tc(locale, `items.stockLevel.${level}` as CatalogKey),
              }))}
              placeholder="—"
              searchPlaceholder={searchPh}
              emptyLabel={emptyPh}
            />
          </Field>
        </Section>

        <Section title={tc(locale, "items.filters.section.price")}>
          <Field label={tc(locale, "items.filter.priceFrom")}>
            <input
              inputMode="decimal"
              value={draft.priceMinEgp}
              onChange={(e) => patch({ priceMinEgp: e.target.value })}
              placeholder="0"
              className="am-focus-ring h-10 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)] outline-none"
              dir="ltr"
            />
          </Field>
          <Field label={tc(locale, "items.filter.priceTo")}>
            <input
              inputMode="decimal"
              value={draft.priceMaxEgp}
              onChange={(e) => patch({ priceMaxEgp: e.target.value })}
              placeholder="∞"
              className="am-focus-ring h-10 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)] outline-none"
              dir="ltr"
            />
          </Field>
        </Section>
      </div>
    </ModalDialog>
  );
}
