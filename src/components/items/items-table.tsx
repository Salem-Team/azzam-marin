"use client";

import { AlertTriangle, Package, ShieldCheck } from "lucide-react";

import { CatalogActionsMenu } from "@/components/catalog/catalog-actions-menu";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { useItemImageSrc } from "@/hooks/use-item-image-src";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { ti } from "@/i18n/items-hub";
import { cn } from "@/lib/cn";
import { formatCount, formatMoney, formatMoneyExact, formatShare } from "@/lib/format";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { classifyItemStock, itemListPricing, type ItemStockHealth } from "@/lib/items-overview";
import { itemDetailsHref } from "@/lib/record-routes";
import type { CatalogItem, ItemStatusId, ItemTypeId } from "@/types/catalog";
import type { Locale } from "@/types/i18n";

interface ItemsTableProps {
  rows: readonly CatalogItem[];
  locale: Locale;
  rowOffset: number;
  selectedIds: ReadonlySet<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (ids: readonly string[]) => void;
  onEdit: (item: CatalogItem) => void;
  onOpen: (itemCode: string) => void;
  onDelete: (item: CatalogItem) => void;
  /** Approved EGP per USD for the §27 drift check; null when none. */
  approvedRate: number | null;
  canSeeCost: boolean;
  canSeeProfit: boolean;
}

function statusTone(status: ItemStatusId) {
  if (status === "active") return "approved" as const;
  if (status === "discontinued") return "out" as const;
  return "pending" as const;
}

function typeTone(type: ItemTypeId) {
  if (type === "operating_supplies") return "pending" as const;
  if (type === "raw_materials") return "out" as const;
  if (type === "other_materials") return "inventory" as const;
  if (type === "spare_part") return "inTransit" as const;
  if (type === "uncategorized") return "pending" as const;
  return "pricing" as const;
}

const HEALTH_COLOR: Record<ItemStockHealth, string> = {
  ok: "var(--am-success-600)",
  below_min: "var(--am-warning-600)",
  out: "var(--am-danger-600)",
  no_ledger: "var(--am-text-muted)",
};

function ItemThumb({ item, size = "md" }: { item: CatalogItem; size?: "md" | "lg" }) {
  const src = useItemImageSrc(item.id, item.imageSrc);
  const box = size === "lg" ? "size-11" : "size-10";
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className={cn(box, "shrink-0 rounded-[10px] bg-white object-contain p-0.5 ring-1 ring-[var(--am-border-default)]")}
      />
    );
  }
  return (
    <span
      className={cn(
        box,
        "inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))]",
      )}
      aria-hidden
    >
      <Package className="size-[18px]" />
    </span>
  );
}

function StockMeter({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const onHand = resolveItemOnHand(item);
  const health = classifyItemStock(item, onHand);
  if (health === "no_ledger") {
    return (
      <span className="whitespace-nowrap text-[11.5px] font-medium text-[var(--am-text-muted)]">
        {ti(locale, "ih.table.noLedger")}
        <span className="ms-1 tabular-nums" dir="ltr">
          / {formatCount(item.minStock, locale)}
        </span>
      </span>
    );
  }
  const ref = Math.max(item.minStock * 2, onHand.qty, 1);
  const pct = Math.min(100, Math.round((onHand.qty / ref) * 100));
  const minPct = item.minStock > 0 ? Math.min(100, Math.round((item.minStock / ref) * 100)) : null;
  return (
    <div className="min-w-[7.5rem]">
      <div className="flex items-baseline justify-between gap-2 tabular-nums" dir="ltr">
        <span className="text-[13px] font-bold" style={{ color: HEALTH_COLOR[health] }}>
          {formatCount(onHand.qty, locale)}
          <span className="ms-0.5 text-[10.5px] font-semibold text-[var(--am-text-muted)]">{item.unitOfMeasure}</span>
        </span>
        <span className="text-[11px] text-[var(--am-text-muted)]">/ {formatCount(item.minStock, locale)}</span>
      </div>
      <div className="relative mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
        <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: HEALTH_COLOR[health] }} />
        {minPct != null ? (
          <span
            className="absolute inset-y-0 w-px bg-[var(--am-text-secondary)] opacity-60"
            style={{ left: `${minPct}%` }}
            aria-hidden
          />
        ) : null}
      </div>
    </div>
  );
}

export function ItemsTable({
  rows,
  locale,
  rowOffset,
  selectedIds,
  onToggleSelect,
  onToggleSelectAll,
  onEdit,
  onOpen,
  onDelete,
  approvedRate,
  canSeeCost,
  canSeeProfit,
}: ItemsTableProps) {
  const allIds = rows.map((r) => r.id);
  const allSelected = rows.length > 0 && rows.every((r) => selectedIds.has(r.id));
  const someSelected = rows.some((r) => selectedIds.has(r.id)) && !allSelected;
  const masked = ti(locale, "ih.masked");

  const th =
    "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";

  return (
    <>
      {/* Mobile / tablet: record cards */}
      <ul className="divide-y divide-[var(--am-border-default)] xl:hidden">
        {rows.map((item, index) => {
          const name = locale === "ar" ? item.nameAr : item.nameEn;
          const secondary = locale === "ar" ? item.nameEn : item.nameAr;
          const pricing = itemListPricing(item, approvedRate);
          return (
            <li
              key={item.id}
              className="flex items-start gap-2 px-3 py-3 am-transition-colors hover:bg-[var(--am-surface-page)]"
            >
              <input
                type="checkbox"
                className="am-focus-ring mt-3 size-4 shrink-0 rounded border-[var(--am-border-default)]"
                checked={selectedIds.has(item.id)}
                onChange={() => onToggleSelect(item.id)}
                aria-label={`${tc(locale, "items.col.select")} ${name}`}
              />
              <RecordCardLink
                href={itemDetailsHref(item.itemCode)}
                label={`${tc(locale, "catalog.openRecord")} ${name}`}
                className="min-w-0 flex-1"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <ItemThumb item={item} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[13.5px] font-bold leading-snug text-[var(--am-text-primary)]">
                      <span className="me-1 text-[11px] font-medium text-[var(--am-text-muted)]">
                        {rowOffset + index + 1}.
                      </span>
                      {name}
                    </p>
                    <p className="truncate text-[11px] text-[var(--am-text-secondary)]">{secondary}</p>
                    <p className="mt-0.5 truncate font-mono text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {item.itemCode}
                      {item.partNumber ? ` · ${item.partNumber}` : ""}
                      {item.oemNumber ? ` · OEM ${item.oemNumber}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusBadge
                        label={tc(locale, `items.status.${item.status}` as CatalogKey)}
                        tone={statusTone(item.status)}
                      />
                      <StatusBadge
                        label={tc(locale, `items.type.${item.itemType}` as CatalogKey)}
                        tone={typeTone(item.itemType)}
                      />
                      {pricing.egpDrift ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--am-warning-600)]">
                          <AlertTriangle className="size-3" aria-hidden />
                          {ti(locale, "ih.table.drift")}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <StockMeter item={item} locale={locale} />
                      </div>
                      <span className="shrink-0 text-end tabular-nums" dir="ltr">
                        <span className="block text-[13.5px] font-extrabold text-[var(--am-blue-700)]">
                          {formatMoney(item.sellEgp, "EGP", locale)}
                        </span>
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                          {formatMoneyExact(item.sellUsd, "USD", locale)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </RecordCardLink>
              <CatalogActionsMenu
                locale={locale}
                onView={() => onOpen(item.itemCode)}
                onEdit={() => onEdit(item)}
                onDelete={() => onDelete(item)}
                deleteLabel={tc(locale, "items.delete")}
              />
            </li>
          );
        })}
      </ul>

      {/* Desktop: dense table */}
      <div className="am-table-scroll hidden min-w-0 xl:block">
        <table className="w-full min-w-[1120px] border-collapse text-start text-[12.5px]">
          <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
            <tr className="border-b border-[var(--am-border-default)]">
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  className="am-focus-ring size-4 rounded border-[var(--am-border-default)]"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected;
                  }}
                  onChange={() => onToggleSelectAll(allIds)}
                  aria-label={tc(locale, "items.col.select")}
                />
              </th>
              <th className={th}>{ti(locale, "ih.table.item")}</th>
              <th className={th}>{ti(locale, "ih.table.class")}</th>
              <th className={th}>{ti(locale, "ih.table.maker")}</th>
              <th className={th}>{ti(locale, "ih.table.stock")}</th>
              <th className={cn(th, "text-end")}>{ti(locale, "ih.table.cost")}</th>
              <th className={cn(th, "text-end")}>{ti(locale, "ih.table.sell")}</th>
              <th className={cn(th, "text-end")}>{ti(locale, "ih.table.markup")}</th>
              <th className={th}>{tc(locale, "items.col.status")}</th>
              <th className="w-12 px-3 py-2.5">
                <span className="sr-only">{tc(locale, "catalog.col.actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const name = locale === "ar" ? item.nameAr : item.nameEn;
              const secondary = locale === "ar" ? item.nameEn : item.nameAr;
              const pricing = itemListPricing(item, approvedRate);
              return (
                <RecordTableRow key={item.id}>
                  <td className="relative z-[2] px-3 py-2.5" data-row-ignore>
                    <input
                      type="checkbox"
                      className="am-focus-ring size-4 rounded border-[var(--am-border-default)]"
                      checked={selectedIds.has(item.id)}
                      onChange={() => onToggleSelect(item.id)}
                      aria-label={`${tc(locale, "items.col.select")} ${name}`}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <StretchedRecordLink
                      href={itemDetailsHref(item.itemCode)}
                      label={`${tc(locale, "catalog.openRecord")} ${name}`}
                    >
                      <span className="flex min-w-0 max-w-[19rem] items-center gap-2.5">
                        <ItemThumb item={item} />
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                          <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">{secondary}</span>
                          <span className="mt-0.5 block truncate font-mono text-[11px] tabular-nums" dir="ltr">
                            <span className="font-semibold text-[var(--am-blue-700)]">{item.itemCode}</span>
                            {item.partNumber ? (
                              <span className="text-[var(--am-text-muted)]"> · {item.partNumber}</span>
                            ) : null}
                            {item.oemNumber ? (
                              <span className="text-[var(--am-text-muted)]"> · OEM {item.oemNumber}</span>
                            ) : null}
                          </span>
                        </span>
                      </span>
                    </StretchedRecordLink>
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={tc(locale, `items.type.${item.itemType}` as CatalogKey)}
                      tone={typeTone(item.itemType)}
                    />
                    <span className="mt-1 block max-w-[10rem] truncate text-[11px] text-[var(--am-text-secondary)]">
                      {tc(locale, `items.category.${item.mainCategory}` as CatalogKey)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="flex max-w-[10rem] items-center gap-1.5">
                      <ItemCountryFlag code={item.countryCode} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[var(--am-text-primary)]">
                          {item.manufacturer || "—"}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                          {item.countryOfOrigin}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <StockMeter item={item} locale={locale} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {!canSeeCost ? (
                      <span className="text-[var(--am-text-muted)]">{masked}</span>
                    ) : pricing.unitCostUsd == null ? (
                      <span className="text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                        {ti(locale, "ih.table.costMissing")}
                      </span>
                    ) : (
                      <span className="text-[var(--am-text-primary)]">
                        {formatMoneyExact(pricing.unitCostUsd, "USD", locale)}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums">
                    <span className="flex items-center justify-end gap-1" dir="ltr">
                      {pricing.egpDrift ? (
                        <AlertTriangle
                          className="size-3.5 text-[var(--am-warning-600)]"
                          aria-label={ti(locale, "ih.table.drift")}
                        />
                      ) : null}
                      {item.excludeFromFxReprice ? (
                        <ShieldCheck
                          className="size-3.5 text-[var(--am-text-muted)]"
                          aria-label={ti(locale, "ih.table.fxProtected")}
                        />
                      ) : null}
                      <span className="font-bold text-[var(--am-text-primary)]">
                        {formatMoney(item.sellEgp, "EGP", locale)}
                      </span>
                    </span>
                    <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {formatMoneyExact(item.sellUsd, "USD", locale)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {!canSeeProfit ? (
                      <span className="text-[var(--am-text-muted)]">{masked}</span>
                    ) : pricing.listMarkupPct == null ? (
                      <span className="text-[var(--am-text-muted)]">—</span>
                    ) : (
                      <span
                        className={cn(
                          "font-bold",
                          pricing.listMarkupPct < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
                        )}
                      >
                        {formatShare(Math.round(pricing.listMarkupPct * 10) / 10, locale)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge
                      label={tc(locale, `items.status.${item.status}` as CatalogKey)}
                      tone={statusTone(item.status)}
                    />
                  </td>
                  <td className="relative z-[2] px-3 py-2.5" data-row-ignore>
                    <CatalogActionsMenu
                      locale={locale}
                      onView={() => onOpen(item.itemCode)}
                      onEdit={() => onEdit(item)}
                      onDelete={() => onDelete(item)}
                      deleteLabel={tc(locale, "items.delete")}
                    />
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
