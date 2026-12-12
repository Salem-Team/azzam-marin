"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { ArrowLeftRight, ArrowRight, MoveRight, type LucideIcon } from "lucide-react";

import { PartThumb, SPARE_HEALTH_COLORS } from "@/components/spare-parts/spare-part-visuals";
import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { tc } from "@/i18n/catalog";
import { txh, type CrossRefHubKey } from "@/i18n/cross-reference-hub";
import { cn } from "@/lib/cn";
import { buildCrossRefRows, type CrossRefRelationshipRow } from "@/lib/cross-reference-query";
import { degreeRank, type CrossRefPartStock, type OnHandOf } from "@/lib/cross-reference-overview";
import { formatCount } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { crossReferenceDetailsHref } from "@/lib/record-routes";
import { useSpareParts, useSparePartsHydrated } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type {
  AlternativeRelationshipTypeId,
  CatalogItem,
  CompatibilityDegreeId,
  SparePartRecord,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";

/* ─────────────────────────── data ─────────────────────────── */

export interface CrossRefData {
  ready: boolean;
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  rows: CrossRefRelationshipRow[];
  onHandOf: OnHandOf;
}

/** One read of every store the module depends on (spares, items, stock ledger). */
export function useCrossRefData(): CrossRefData {
  // On-hand reads the stock ledger by item id: keep this out of the compiler cache.
  "use no memo";
  const mounted = useClientMounted();
  const parts = useSpareParts();
  const partsHydrated = useSparePartsHydrated();
  const items = useItems();
  const itemsHydrated = useItemsHydrated();
  const balances = useWarehouseStock();
  const ready = mounted && partsHydrated && itemsHydrated;

  const itemsById = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of itemsHydrated ? items : CATALOG_ITEMS) map.set(item.id, item);
    return map;
  }, [itemsHydrated, items]);

  const onHand = useMemo(() => {
    const map = new Map<string, { qty: number; source: "ledger" | "catalog-demo" }>();
    if (!ready) return map;
    for (const part of parts) {
      const r = resolveItemOnHand(itemsById.get(part.itemId));
      map.set(part.itemId, { qty: r.qty, source: r.source });
    }
    return map;
  }, [ready, parts, itemsById, balances]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => (ready ? buildCrossRefRows(parts, itemsById) : []), [ready, parts, itemsById]);
  const onHandOf: OnHandOf = (item) => (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" };

  return { ready, parts: ready ? parts : [], itemsById, rows, onHandOf };
}

export function partName(part: SparePartRecord, item: CatalogItem | undefined, locale: Locale): string {
  if (locale === "ar") return item?.nameAr?.trim() || item?.nameEn?.trim() || part.partNumber;
  return item?.nameEn?.trim() || item?.nameAr?.trim() || part.partNumber;
}

/* ─────────────────────────── tones ─────────────────────────── */

export const DEGREE_COLOR: Record<CompatibilityDegreeId, string> = {
  exact: "var(--am-success-600)",
  high: "var(--am-blue-700)",
  partial: "var(--am-warning-600)",
  functional: "var(--am-danger-600)",
};

/** Four-step strength bar — reads at a glance, no colour-only meaning (label beside it). */
export function DegreeMeter({ degree, showLabel = true }: { degree: CompatibilityDegreeId; showLabel?: boolean }) {
  const { locale } = useLocale();
  const filled = 4 - degreeRank(degree);
  const color = DEGREE_COLOR[degree];
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={tc(locale, `spare.compat.degree.${degree}`)}>
      <span className="inline-flex shrink-0 items-end gap-[2px]" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="w-[4px] rounded-[1px]"
            style={{
              height: `${6 + i * 2.5}px`,
              background: i < filled ? color : "color-mix(in srgb, var(--am-text-muted) 22%, transparent)",
            }}
          />
        ))}
      </span>
      {showLabel ? (
        <span className="truncate text-[11.5px] font-bold" style={{ color }}>
          {tc(locale, `spare.compat.degree.${degree}`)}
        </span>
      ) : (
        <span className="sr-only">{tc(locale, `spare.compat.degree.${degree}`)}</span>
      )}
    </span>
  );
}

export function KindBadge({ kind }: { kind: AlternativeRelationshipTypeId }) {
  const { locale } = useLocale();
  const alt = kind === "alternative";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold",
        alt
          ? "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)]"
          : "bg-[color-mix(in_srgb,var(--am-chart-secondary)_14%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
      )}
    >
      {alt ? <MoveRight className="size-3 rtl:rotate-180" aria-hidden /> : <ArrowLeftRight className="size-3" aria-hidden />}
      {tc(locale, `xref.kind.${kind}`)}
    </span>
  );
}

export function StockChip({ stock, unit }: { stock: CrossRefPartStock; unit?: string }) {
  const { locale } = useLocale();
  if (stock.health === "no_ledger") {
    return <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{txh(locale, "xh.stock.noLedger")}</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="size-2 shrink-0 rounded-full" style={{ background: SPARE_HEALTH_COLORS[stock.health] }} aria-hidden />
      <span className="text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {formatCount(stock.qty, locale)}
      </span>
      {unit ? <span className="text-[10.5px] text-[var(--am-text-muted)]">{unit}</span> : null}
      <span className="sr-only">{txh(locale, `xh.stock.${stock.health}` as CrossRefHubKey)}</span>
    </span>
  );
}

/** Thumb + localized name + part number; links to the cross-reference profile. */
export function PartIdentity({
  part,
  item,
  href,
  meta,
  size = "md",
  className,
}: {
  part: SparePartRecord;
  item: CatalogItem | undefined;
  href?: string | null;
  meta?: ReactNode;
  size?: "md" | "lg";
  className?: string;
}) {
  const { locale } = useLocale();
  const target = href === undefined ? crossReferenceDetailsHref(part.id) : href;
  const name = partName(part, item, locale);
  const body = (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <PartThumb item={item} category={part.partCategory} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
          <bdi dir="ltr" className="truncate font-mono">
            {part.partNumber}
          </bdi>
          {meta ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">{meta}</span>
            </>
          ) : null}
        </span>
      </span>
    </span>
  );
  if (!target) return body;
  return (
    <Link href={target} className="am-focus-ring block min-w-0 rounded-[6px] hover:[&_span.block]:text-[var(--am-blue-700)]">
      {body}
    </Link>
  );
}

/** Original → alternative pair, compact, direction-aware in RTL. */
export function PairLine({ row }: { row: CrossRefRelationshipRow }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 font-mono text-[11.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
      <span className="truncate">{row.original.partNumber}</span>
      <ArrowRight className="size-3 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
      <span className="truncate">{row.alternative.partNumber}</span>
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  tone = "blue",
  children,
  action,
}: {
  icon: LucideIcon;
  tone?: "blue" | "success";
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
      <span
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-full",
          tone === "success"
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
            : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-[22rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{children}</p>
      {action}
    </div>
  );
}

export function CountPill({ value, tone = "blue" }: { value: number; tone?: "blue" | "danger" | "warning" }) {
  return (
    <span
      className={cn(
        "inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
        tone === "danger"
          ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
          : tone === "warning"
            ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
            : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
      )}
    >
      {value}
    </span>
  );
}

export const TH =
  "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
export const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

export const ICON_BTN =
  "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]";
export const ICON_BTN_DANGER =
  "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]";
