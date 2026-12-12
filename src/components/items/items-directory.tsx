"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgePercent,
  Boxes,
  CircleDollarSign,
  Coins,
  Download,
  GitCompareArrows,
  History,
  Package,
  PackagePlus,
  PieChart as PieIcon,
  Plus,
  RefreshCcw,
  Search,
  SlidersHorizontal,
  Table2,
  TrendingUp,
  Upload,
  Warehouse,
  X,
  Zap,
} from "lucide-react";

import { CatalogImportDialog } from "@/components/annex02/catalog-import-dialog";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { ItemCreateWizard } from "@/components/items/item-create-drawer";
import { ItemDeleteDialog } from "@/components/items/item-delete-dialog";
import { ItemFiltersDialog } from "@/components/items/item-filters-dialog";
import { ItemsTable } from "@/components/items/items-table";
import { PageFrame } from "@/components/layout/page-frame";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { ta2 } from "@/i18n/annex02";
import { ti, type ItemsHubKey } from "@/i18n/items-hub";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatMoney, formatShare } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import {
  buildItemsOverview,
  classifyItemStock,
  type ItemStockHealth,
  type ItemsOverview,
} from "@/lib/items-overview";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import {
  DEFAULT_ITEM_FILTERS,
  countActiveItemFilters,
  exportItemsCsv,
  filterItems,
  type ItemFilters,
  type ItemSortId,
} from "@/lib/catalog-query";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import {
  mergeManufacturerOptions,
  mergeUnitOptions,
} from "@/lib/items/item-form-options";
import {
  createItem,
  getLastItemPersistError,
  setItemsStatus,
  updateItem,
  useItems,
  useItemsHydrated,
} from "@/lib/items-store";
import { deleteItemChecked, itemDeleteBlocker } from "@/lib/item-delete";
import { itemDetailsHref } from "@/lib/record-routes";
import { getCountryLabel } from "@/lib/world-countries";
import { useLocale } from "@/providers/locale-provider";
import type {
  CatalogItem,
  ItemCategoryId,
  ItemFormValues,
  ItemStatusId,
  ItemTypeId,
  StockLevelFilterId,
} from "@/types/catalog";
import { downloadCsvFile } from "@/lib/download-blob";
import { todayIsoDate } from "@/lib/browser-entity-store";

const PAGE_SIZES = [10, 25, 50] as const;

const ITEM_TYPES: ItemTypeId[] = [
  "operating_supplies",
  "raw_materials",
  "other_materials",
  "spare_part",
  "marine_engine",
  "uncategorized",
];

const CATEGORIES: ItemCategoryId[] = [
  "oils_supplies",
  "electrical",
  "rigging",
  "cooling_fluids",
  "coatings",
  "hardware",
  "hoses",
  "sealing",
  "engine_units",
  "other",
  "uncategorized",
];

const STATUSES: ItemStatusId[] = ["active", "inactive", "discontinued"];

const STOCK_LEVELS: StockLevelFilterId[] = [
  "all",
  "below_min",
  "ok",
  "out",
];

const SORTS: ItemSortId[] = [
  "updatedDesc",
  "codeAsc",
  "codeDesc",
  "nameAsc",
  "nameDesc",
];

export function ItemsDirectory() {
  return (
    <ToastProvider>
      <ItemsDirectoryInner />
    </ToastProvider>
  );
}

function ItemsDirectoryInner() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const catalogItemsRaw = useItems();
  const marineEngines = useMarineEngines();
  const hydrated = useItemsHydrated();
  /** Stable empty list until hydrated — avoids SSR/localStorage text mismatch (#418). */
  const catalogItems = useMemo(
    () => (hydrated ? catalogItemsRaw : []),
    [hydrated, catalogItemsRaw],
  );

  /** Undefined = all dates (master catalog); match suppliers/spare-parts directories. */
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [draftQuery, setDraftQuery] = useState("");
  const [filters, setFilters] = useState<ItemFilters>(DEFAULT_ITEM_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<ItemFilters>(DEFAULT_ITEM_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [ioNote, setIoNote] = useState<"import" | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<ItemStatusId | null>(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [deletingItem, setDeletingItem] = useState<CatalogItem | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  /** Stock-health card filter (ledger classification, distinct from dialog stock level). */
  const [stockHealth, setStockHealth] = useState<ItemStockHealth | null>(null);

  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const rates = useExchangeRates();
  /** Re-render on any ledger write so on-hand / health stay current. */
  const stockBalances = useWarehouseStock();
  const canSeeCost = mounted ? canViewCostClass("item_cost", persona) : true;
  const canSeeProfit = mounted ? canViewCostClass("profitability", persona) : true;
  const approvedRate = useMemo(() => {
    if (!mounted) return null;
    const today = new Date().toISOString().slice(0, 10);
    const row = [...rates]
      .filter((r) => r.effectiveDate <= today && r.egpPerUsd > 0)
      .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0];
    return row?.egpPerUsd ?? null;
  }, [mounted, rates]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) => {
        if (prev.query === draftQuery) return prev;
        return { ...prev, query: draftQuery };
      });
      setPage(1);
      setSelectedIds(new Set());
    }, 220);
    return () => window.clearTimeout(t);
  }, [draftQuery]);

  const manufacturers = useMemo(
    () =>
      mergeManufacturerOptions(catalogItems.map((i) => i.manufacturer)),
    [catalogItems],
  );
  const units = useMemo(
    () => mergeUnitOptions(catalogItems.map((i) => i.unitOfMeasure)),
    [catalogItems],
  );

  const catalogFilterAll = tc(locale, "catalog.filter.all");

  const statusQuickOptions = useMemo(
    () => [
      {
        id: "",
        label: `${tc(locale, "items.filter.status")}: ${catalogFilterAll}`,
      },
      ...STATUSES.map((status) => ({
        id: status,
        label: tc(locale, `items.status.${status}` as CatalogKey),
      })),
    ],
    [locale, catalogFilterAll],
  );

  const typeQuickOptions = useMemo(
    () => [
      {
        id: "",
        label: `${tc(locale, "items.filter.type")}: ${catalogFilterAll}`,
      },
      ...ITEM_TYPES.map((type) => ({
        id: type,
        label: tc(locale, `items.type.${type}` as CatalogKey),
      })),
    ],
    [locale, catalogFilterAll],
  );

  const categoryQuickOptions = useMemo(
    () => [
      {
        id: "",
        label: `${tc(locale, "items.filter.category")}: ${catalogFilterAll}`,
      },
      ...CATEGORIES.map((cat) => ({
        id: cat,
        label: tc(locale, `items.category.${cat}` as CatalogKey),
      })),
    ],
    [locale, catalogFilterAll],
  );

  const manufacturerQuickOptions = useMemo(
    () => [
      {
        id: "",
        label: `${tc(locale, "catalog.filter.manufacturer")}: ${catalogFilterAll}`,
      },
      ...manufacturers.map((m) => ({ id: m, label: m, keywords: m })),
    ],
    [locale, catalogFilterAll, manufacturers],
  );

  const sortQuickOptions = useMemo(
    () =>
      SORTS.map((sort) => ({
        id: sort,
        label: tc(locale, `items.sort.${sort}` as CatalogKey),
      })),
    [locale],
  );

  /** Period-scoped catalog for KPIs (date-range rule: KPIs respect committed range). */
  const periodScoped = useMemo(
    () =>
      filterItems(
        catalogItems,
        DEFAULT_ITEM_FILTERS,
        locale,
        period ?? null,
        marineEngines,
      ),
    [catalogItems, locale, marineEngines, period],
  );

  const filtered = useMemo(() => {
    const base = filterItems(
      catalogItems,
      filters,
      locale,
      period ?? null,
      marineEngines,
    );
    if (!stockHealth) return base;
    return base.filter(
      (item) => classifyItemStock(item, resolveItemOnHand(item)) === stockHealth,
    );
    // stockBalances: recompute when the ledger changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogItems, filters, locale, marineEngines, period, stockHealth, stockBalances]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const periodCountsAsFilter = Boolean(period);
  const activeFilterCount =
    countActiveItemFilters(filters, periodCountsAsFilter) + (stockHealth ? 1 : 0);

  const overview = useMemo(
    () => buildItemsOverview(periodScoped, resolveItemOnHand, approvedRate),
    // stockBalances: recompute when the ledger changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [periodScoped, approvedRate, stockBalances],
  );

  function pickStockHealth(next: ItemStockHealth | null) {
    setStockHealth((prev) => (prev === next ? null : next));
    setPage(1);
    setSelectedIds(new Set());
  }

  function openFilters() {
    setDraftFilters(filters);
    setFiltersOpen(true);
  }

  function applyDraftFilters() {
    setFilters({ ...draftFilters, query: draftQuery });
    setPage(1);
    setSelectedIds(new Set());
    setFiltersOpen(false);
  }

  function clearFilters() {
    setDraftQuery("");
    setDraftFilters(DEFAULT_ITEM_FILTERS);
    setFilters(DEFAULT_ITEM_FILTERS);
    setStockHealth(null);
    setPeriod(undefined);
    setPage(1);
    setSelectedIds(new Set());
    setFiltersOpen(false);
  }

  function patchFilters(partial: Partial<ItemFilters>) {
    setFilters((prev) => ({ ...prev, ...partial }));
    setDraftFilters((prev) => ({ ...prev, ...partial }));
    setPage(1);
    setSelectedIds(new Set());
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll(ids: readonly string[]) {
    setSelectedIds((prev) => {
      const allSelected = ids.every((id) => prev.has(id));
      if (allSelected) return new Set();
      return new Set(ids);
    });
  }

  function openCreate() {
    setFormMode("create");
    setEditingItem(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(item: CatalogItem) {
    setFormMode("edit");
    setEditingItem(item);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  async function handleSubmit(values: ItemFormValues) {
    if (formMode === "edit" && editingItem) {
      const updated = updateItem(editingItem.id, values);
      if (!updated) throw new Error("missing");
      if (getLastItemPersistError()) {
        toast.push(tc(locale, "items.form.saveError"), "error");
        throw new Error("persist-failed");
      }
      toast.push(tc(locale, "items.form.saveSuccess"));
      return updated;
    }
    const created = createItem(values);
    if (getLastItemPersistError()) {
      toast.push(tc(locale, "items.form.saveError"), "error");
      throw new Error("persist-failed");
    }
    toast.push(tc(locale, "items.form.saveSuccess"));
    return created;
  }

  function handleExportCsv() {
    const source =
      selectedIds.size > 0
        ? filtered.filter((item) => selectedIds.has(item.id))
        : filtered;
    // FE-06: UTF-8 BOM so Excel reads Arabic names; local-day filename.
    downloadCsvFile(exportItemsCsv(source, locale), `azzam-marine-items-${todayIsoDate()}.csv`);
    toast.push(tc(locale, "items.exportSuccess"));
  }

  function confirmBulkStatus() {
    if (!bulkStatus || selectedIds.size === 0 || bulkSubmitting) return;
    setBulkSubmitting(true);
    try {
      const count = setItemsStatus([...selectedIds], bulkStatus);
      if (getLastItemPersistError()) {
        toast.push(tc(locale, "items.form.saveError"), "error");
        return;
      }
      toast.push(
        tcCount(locale, "items.bulk.success", { count: String(count) }),
      );
      setSelectedIds(new Set());
      setBulkStatus(null);
    } catch {
      toast.push(tc(locale, "items.form.saveError"), "error");
    } finally {
      setBulkSubmitting(false);
    }
  }

  function openDelete(item: CatalogItem) {
    setDeletingItem(item);
  }

  function confirmDelete() {
    if (!deletingItem || deleteSubmitting) return;
    setDeleteSubmitting(true);
    try {
      const id = deletingItem.id;
      const blocker = itemDeleteBlocker(id);
      if (blocker) {
        toast.push(tc(locale, `items.deleteBlocked.${blocker}` as CatalogKey), "error");
        return;
      }
      const ok = deleteItemChecked(id);
      if (!ok || getLastItemPersistError()) {
        toast.push(tc(locale, "items.form.saveError"), "error");
        return;
      }
      setSelectedIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      toast.push(tc(locale, "items.deleteSuccess"));
      setDeletingItem(null);
    } catch {
      toast.push(tc(locale, "items.form.saveError"), "error");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  const typeSlices = overview.byType.map((row, i) => ({
    id: row.type,
    name: tc(locale, `items.type.${row.type}` as CatalogKey),
    value: row.count,
    color: TYPE_COLORS[i % TYPE_COLORS.length]!,
  }));

  return (
    <PageFrame className="am-page--flow am-items-home gap-3 lg:gap-3.5">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tc(locale, "items.title")}
          subtitle={ti(locale, "ih.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Package className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter
                value={period}
                tone="onNavy"
                onChange={(range) => {
                  setPeriod(range);
                  setPage(1);
                  setSelectedIds(new Set());
                }}
              />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => setIoNote("import")}
              >
                <Upload className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{ti(locale, "ih.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={handleExportCsv}>
                <Download className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{ti(locale, "ih.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={openCreate}>
                <Plus className="size-4" aria-hidden />
                <span className="hidden sm:inline">{tc(locale, "items.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <ItemsKpiRow
            overview={overview}
            canSeeCost={canSeeCost}
            canSeeProfit={canSeeProfit}
          />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={ti(locale, "ih.types.title")}
            icon={<PieIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
          >
            {typeSlices.length === 0 ? (
              <p className="py-10 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">
                {ti(locale, "ih.types.empty")}
              </p>
            ) : (
              <DonutChartPanel
                data={typeSlices}
                legendItems={typeSlices.map((s) => ({
                  id: s.id,
                  label: s.name,
                  color: s.color,
                  value: <span dir="ltr">{formatCount(s.value, locale)}</span>,
                }))}
                centerPrimary={formatCount(overview.total, locale)}
                centerSecondary={ti(locale, "ih.types.center")}
                tooltipFormatter={(value) => formatCount(value, locale)}
                size="md"
                legendStart
                fillHeight
                className="min-h-0 w-full flex-1"
              />
            )}
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <StockHealthCard overview={overview} active={stockHealth} onPick={pickStockHealth} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <QuickActionsCard onAdd={openCreate} />
        </div>
      </div>

      <DashboardCard
        title={ti(locale, "ih.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <span className="text-[12px] font-semibold tabular-nums text-[var(--am-text-secondary)]">
            {tcCount(locale, "catalog.resultCount", { count: filtered.length })}
            {selectedIds.size > 0
              ? ` · ${tcCount(locale, "items.selected", { count: String(selectedIds.size) })}`
              : null}
          </span>
        }
      >
        <div className="flex flex-col gap-2.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-0 flex-1 basis-[16rem]">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
                aria-hidden
              />
              <input
                type="search"
                value={draftQuery}
                onChange={(e) => setDraftQuery(e.target.value)}
                placeholder={tc(locale, "items.searchPlaceholder")}
                className="am-focus-ring h-9 w-full rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] pe-9 ps-8 text-[13px] text-[var(--am-text-primary)] placeholder:text-[var(--am-text-muted)]"
                aria-label={tc(locale, "catalog.search")}
              />
              <BarcodeScanButton
                className="absolute end-1 top-1/2 -translate-y-1/2 size-7"
                onDetected={(code) => setDraftQuery(code)}
              />
            </label>

            <SearchableEntitySelect
              label={tc(locale, "items.filter.status")}
              className="min-w-0 flex-1 sm:flex-none sm:min-w-[9.5rem]"
              value={filters.statuses}
              onChange={(id) => patchFilters({ statuses: id as ItemStatusId | "" })}
              options={statusQuickOptions}
            />
            <SearchableEntitySelect
              label={tc(locale, "items.filter.type")}
              className="min-w-0 flex-1 sm:flex-none sm:min-w-[10rem]"
              value={filters.type}
              onChange={(id) => patchFilters({ type: id as ItemTypeId | "" })}
              options={typeQuickOptions}
            />
            <SearchableEntitySelect
              label={tc(locale, "items.filter.category")}
              className="hidden min-w-[10.5rem] md:block"
              value={filters.category}
              onChange={(id) => patchFilters({ category: id as ItemCategoryId | "" })}
              options={categoryQuickOptions}
            />
            <SearchableEntitySelect
              label={tc(locale, "catalog.filter.manufacturer")}
              className="hidden min-w-[9rem] 2xl:block"
              value={filters.manufacturer}
              onChange={(id) => patchFilters({ manufacturer: id })}
              options={manufacturerQuickOptions}
            />
            <SearchableEntitySelect
              label={tc(locale, "items.sort.label")}
              className="hidden min-w-[9.5rem] lg:block"
              value={filters.sort}
              onChange={(id) => patchFilters({ sort: id as ItemSortId })}
              options={sortQuickOptions}
            />
            <button
              type="button"
              className="am-focus-ring relative inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] bg-[var(--am-blue-100)] px-3 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-100)_70%,var(--am-surface-raised))]"
              onClick={openFilters}
              aria-haspopup="dialog"
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              {tc(locale, "catalog.filters")}
              {activeFilterCount > 0 ? (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--am-blue-700)] px-1.5 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center gap-1 rounded-[8px] px-2.5 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
                onClick={clearFilters}
              >
                <X className="size-3.5" aria-hidden />
                {tc(locale, "catalog.clearFilters")}
              </button>
            ) : null}
          </div>

          {selectedIds.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-[8px] border border-[color-mix(in_srgb,var(--am-blue-700)_24%,var(--am-border-default))] bg-[var(--am-blue-100)] px-2.5 py-2">
              <span className="me-auto text-[12px] font-bold text-[var(--am-blue-700)]">
                {tcCount(locale, "items.selected", { count: String(selectedIds.size) })}
              </span>
              <button
                type="button"
                className="am-focus-ring inline-flex h-8 items-center rounded-[8px] bg-[var(--am-blue-700)] px-2.5 text-[12px] font-semibold text-white hover:opacity-90"
                onClick={() => setBulkStatus("active")}
              >
                {tc(locale, "items.bulk.activate")}
              </button>
              <button
                type="button"
                className="am-focus-ring inline-flex h-8 items-center rounded-[8px] bg-[var(--am-danger-600)] px-2.5 text-[12px] font-semibold text-white hover:opacity-90"
                onClick={() => setBulkStatus("inactive")}
              >
                {tc(locale, "items.bulk.deactivate")}
              </button>
              <button
                type="button"
                className="am-focus-ring inline-flex h-8 items-center rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold text-[var(--am-text-primary)]"
                onClick={() => setSelectedIds(new Set())}
              >
                {tc(locale, "items.bulk.clear")}
              </button>
            </div>
          ) : null}

          {activeFilterCount > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {stockHealth ? (
                <FilterChip
                  label={ti(locale, `ih.stock.${stockHealth}` as ItemsHubKey)}
                  onRemove={() => pickStockHealth(null)}
                />
              ) : null}
              {filters.query.trim() ? (
                <FilterChip
                  label={filters.query.trim()}
                  onRemove={() => {
                    setDraftQuery("");
                    patchFilters({ query: "" });
                  }}
                />
              ) : null}
              {filters.type ? (
                <FilterChip
                  label={tc(locale, `items.type.${filters.type}` as CatalogKey)}
                  onRemove={() => patchFilters({ type: "" })}
                />
              ) : null}
              {filters.category ? (
                <FilterChip
                  label={tc(locale, `items.category.${filters.category}` as CatalogKey)}
                  onRemove={() => patchFilters({ category: "" })}
                />
              ) : null}
              {filters.statuses ? (
                <FilterChip
                  label={tc(locale, `items.status.${filters.statuses}` as CatalogKey)}
                  onRemove={() => patchFilters({ statuses: "" })}
                />
              ) : null}
              {filters.manufacturer ? (
                <FilterChip label={filters.manufacturer} onRemove={() => patchFilters({ manufacturer: "" })} />
              ) : null}
              {filters.countryCode ? (
                <FilterChip
                  label={getCountryLabel(filters.countryCode, locale) || filters.countryCode}
                  onRemove={() => patchFilters({ countryCode: "" })}
                />
              ) : null}
              {filters.unitOfMeasure ? (
                <FilterChip label={filters.unitOfMeasure} onRemove={() => patchFilters({ unitOfMeasure: "" })} />
              ) : null}
              {filters.stockLevel !== "all" ? (
                <FilterChip
                  label={tc(locale, `items.stockLevel.${filters.stockLevel}` as CatalogKey)}
                  onRemove={() => patchFilters({ stockLevel: "all" })}
                />
              ) : null}
              {filters.priceMinEgp.trim() || filters.priceMaxEgp.trim() ? (
                <FilterChip
                  label={`${tc(locale, "items.filter.priceRange")}: ${filters.priceMinEgp || "…"}–${filters.priceMaxEgp || "…"}`}
                  onRemove={() => patchFilters({ priceMinEgp: "", priceMaxEgp: "" })}
                />
              ) : null}
              {periodCountsAsFilter ? (
                <FilterChip
                  label={tc(locale, "items.filter.period")}
                  onRemove={() => {
                    setPeriod(undefined);
                    setPage(1);
                  }}
                />
              ) : null}
            </ul>
          ) : null}
        </div>

        {!hydrated ? (
          <div className="flex flex-1 items-center justify-center px-4 py-16 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.loading")}
          </div>
        ) : pageRows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-14 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
              <Package className="size-6" aria-hidden />
            </span>
            <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">
              {tc(locale, "catalog.emptyFiltered")}
            </p>
            {activeFilterCount > 0 ? (
              <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={clearFilters}>
                <X className="size-4" aria-hidden />
                {tc(locale, "catalog.clearFilters")}
              </button>
            ) : (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={openCreate}>
                <Plus className="size-4" aria-hidden />
                {tc(locale, "items.add")}
              </button>
            )}
          </div>
        ) : (
          <ItemsTable
            rows={pageRows}
            locale={locale}
            rowOffset={(safePage - 1) * pageSize}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onEdit={openEdit}
            onOpen={(code) => router.push(itemDetailsHref(code))}
            onDelete={openDelete}
            approvedRate={approvedRate}
            canSeeCost={canSeeCost}
            canSeeProfit={canSeeProfit}
          />
        )}

        <PaginationBar
          page={safePage}
          pageCount={pageCount}
          pageSize={pageSize}
          pageSizeOptions={PAGE_SIZES}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          label={tcCount(locale, "catalog.showingRange", {
            from: filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1,
            to: Math.min(safePage * pageSize, filtered.length),
            total: filtered.length,
          })}
          pageSizeLabel={tc(locale, "catalog.pageSize")}
          firstLabel={tc(locale, "catalog.first")}
          prevLabel={tc(locale, "catalog.prev")}
          nextLabel={tc(locale, "catalog.next")}
          lastLabel={tc(locale, "catalog.last")}
          dir={dir}
          showPageNumbers
        />
      </DashboardCard>

      <ItemCreateWizard
        key={formKey}
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        locale={locale}
        dir={dir}
        mode={formMode}
        item={editingItem}
        onSubmit={handleSubmit}
        onOpenProfile={(record) =>
          router.push(itemDetailsHref(record.itemCode))
        }
      />

      <ItemFiltersDialog
        open={filtersOpen}
        locale={locale}
        draft={draftFilters}
        onDraftChange={setDraftFilters}
        manufacturers={manufacturers}
        units={units}
        itemTypes={ITEM_TYPES}
        categories={CATEGORIES}
        statuses={STATUSES}
        stockLevels={STOCK_LEVELS}
        onClose={() => setFiltersOpen(false)}
        onClear={clearFilters}
        onApply={applyDraftFilters}
      />

      <ItemDeleteDialog
        open={deletingItem != null}
        locale={locale}
        item={deletingItem}
        submitting={deleteSubmitting}
        onClose={() => {
          if (deleteSubmitting) return;
          setDeletingItem(null);
        }}
        onConfirm={confirmDelete}
      />

      <CatalogImportDialog
        open={ioNote === "import"}
        locale={locale}
        onClose={() => setIoNote(null)}
        onImported={() => {
          toast.push(ta2(locale, "annex02.import.toast.done"));
          setIoNote(null);
        }}
      />

      <ModalDialog
        open={bulkStatus != null}
        onClose={() => {
          if (!bulkSubmitting) setBulkStatus(null);
        }}
        title={tc(
          locale,
          bulkStatus === "active"
            ? "items.bulk.activateTitle"
            : "items.bulk.deactivateTitle",
        )}
        size="md"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3.5 text-[12.5px] font-semibold"
              disabled={bulkSubmitting}
              onClick={() => setBulkStatus(null)}
            >
              {tc(locale, "items.form.cancel")}
            </button>
            <button
              type="button"
              className={cn(
                "am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] px-3.5 text-[12.5px] font-semibold text-white disabled:opacity-60",
                bulkStatus === "active"
                  ? "bg-[var(--am-blue-700)]"
                  : "bg-[var(--am-danger-600)]",
              )}
              disabled={bulkSubmitting}
              onClick={confirmBulkStatus}
            >
              {tc(
                locale,
                bulkStatus === "active"
                  ? "items.bulk.activate"
                  : "items.bulk.deactivate",
              )}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tc(
            locale,
            bulkStatus === "active"
              ? "items.bulk.activateBody"
              : "items.bulk.deactivateBody",
          )}
        </p>
        <p className="mt-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          {tcCount(locale, "items.selected", {
            count: String(selectedIds.size),
          })}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

function FilterChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="am-focus-ring inline-flex h-7 max-w-full items-center gap-1 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-page)] pe-1.5 ps-2.5 text-[11.5px] font-semibold text-[var(--am-text-primary)] hover:bg-[var(--am-blue-100)]"
        onClick={onRemove}
      >
        <span className="truncate">{label}</span>
        <X
          className="size-3.5 shrink-0 text-[var(--am-text-secondary)]"
          aria-hidden
        />
      </button>
    </li>
  );
}

/* ─────────────────────────── Dashboard pieces ─────────────────────────── */

const TYPE_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
] as const;

function roundPct(value: number) {
  return Math.round(value * 10) / 10;
}

function ItemsKpiRow({
  overview,
  canSeeCost,
  canSeeProfit,
}: {
  overview: ItemsOverview;
  canSeeCost: boolean;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const masked = ti(locale, "ih.masked");
  const tiles = [
    {
      id: "total",
      icon: Boxes,
      tone: "blue" as const,
      label: ti(locale, "ih.kpi.total"),
      value: formatCount(overview.total, locale),
      footer: `${ti(locale, "ih.kpi.totalFoot")}: ${formatCount(overview.active, locale)}`,
    },
    {
      id: "below",
      icon: AlertTriangle,
      tone: overview.stock.below_min + overview.stock.out > 0 ? ("red" as const) : ("green" as const),
      label: ti(locale, "ih.kpi.belowMin"),
      value: formatCount(overview.stock.below_min, locale),
      footer: `${ti(locale, "ih.kpi.belowMinFoot")}: ${formatCount(overview.stock.out, locale)}`,
      href: "/low-stock",
    },
    {
      id: "value",
      icon: CircleDollarSign,
      tone: "green" as const,
      label: ti(locale, "ih.kpi.stockValue"),
      value: canSeeCost ? formatMoney(overview.stockValueUsd, "USD", locale) : masked,
      footer: ti(locale, "ih.kpi.stockValueFoot"),
      href: "/warehouses",
    },
    {
      id: "markup",
      icon: BadgePercent,
      tone: "purple" as const,
      label: ti(locale, "ih.kpi.markup"),
      value: !canSeeProfit
        ? masked
        : overview.avgListMarkupPct == null
          ? "—"
          : formatShare(roundPct(overview.avgListMarkupPct), locale),
      footer: `${ti(locale, "ih.kpi.marginFoot")}: ${
        !canSeeProfit
          ? masked
          : overview.avgListMarginPct == null
            ? "—"
            : formatShare(roundPct(overview.avgListMarginPct), locale)
      }`,
    },
    {
      id: "cost",
      icon: Coins,
      tone: overview.costMissing > 0 ? ("orange" as const) : ("green" as const),
      label: ti(locale, "ih.kpi.costMissing"),
      value: formatCount(overview.costMissing, locale),
      footer: ti(locale, "ih.kpi.costMissingFoot"),
    },
    {
      id: "drift",
      icon: RefreshCcw,
      tone: overview.egpDrift > 0 ? ("orange" as const) : ("blue" as const),
      label: ti(locale, "ih.kpi.drift"),
      value: formatCount(overview.egpDrift, locale),
      footer: ti(locale, "ih.kpi.driftFoot"),
      href: "/automatic-repricing",
    },
  ];
  return (
    <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
      {tiles.map(({ id, ...tile }) => (
        <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
          <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
        </div>
      ))}
    </div>
  );
}

const HEALTH_ORDER: ItemStockHealth[] = ["ok", "below_min", "out", "no_ledger"];

const HEALTH_TONE: Record<ItemStockHealth, string> = {
  ok: "var(--am-success-600)",
  below_min: "var(--am-warning-600)",
  out: "var(--am-danger-600)",
  no_ledger: "var(--am-text-muted)",
};

function StockHealthCard({
  overview,
  active,
  onPick,
}: {
  overview: ItemsOverview;
  active: ItemStockHealth | null;
  onPick: (next: ItemStockHealth) => void;
}) {
  const { locale } = useLocale();
  const total = Math.max(overview.total, 1);
  return (
    <DashboardCard
      title={ti(locale, "ih.stock.title")}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
      action={
        <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
          {ti(locale, "ih.stock.ledgerNote")}
        </span>
      }
    >
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        {HEALTH_ORDER.map((h) =>
          overview.stock[h] > 0 ? (
            <span
              key={h}
              className="h-full"
              style={{ width: `${(overview.stock[h] / total) * 100}%`, background: HEALTH_TONE[h] }}
            />
          ) : null,
        )}
      </div>
      <ul className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        {HEALTH_ORDER.map((h) => {
          const count = overview.stock[h];
          const pressed = active === h;
          return (
            <li key={h} className="min-w-0">
              <button
                type="button"
                aria-pressed={pressed}
                onClick={() => onPick(h)}
                disabled={count === 0 && !pressed}
                className={cn(
                  "am-focus-ring flex h-full w-full min-w-0 flex-col justify-between gap-1 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                  "disabled:cursor-not-allowed disabled:opacity-55",
                  pressed
                    ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]"
                    : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                )}
              >
                <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: HEALTH_TONE[h] }} aria-hidden />
                  <span className="truncate">{ti(locale, `ih.stock.${h}` as ItemsHubKey)}</span>
                </span>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[20px] font-extrabold tabular-nums leading-none text-[var(--am-text-primary)]" dir="ltr">
                    {formatCount(count, locale)}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {formatShare(Math.round((count / total) * 100), locale)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

function QuickActionsCard({ onAdd }: { onAdd: () => void }) {
  const { locale } = useLocale();
  const actions: {
    id: string;
    label: string;
    icon: typeof PackagePlus;
    href?: string;
    onClick?: () => void;
  }[] = [
    { id: "add", label: ti(locale, "ih.actions.add"), icon: PackagePlus, onClick: onAdd },
    { id: "bulk", label: ti(locale, "ih.actions.bulk"), icon: TrendingUp, href: "/bulk-price-updates" },
    { id: "reprice", label: ti(locale, "ih.actions.reprice"), icon: RefreshCcw, href: "/automatic-repricing" },
    { id: "fx", label: ti(locale, "ih.actions.fx"), icon: ArrowLeftRight, href: "/exchange-rates" },
    { id: "xref", label: ti(locale, "ih.actions.xref"), icon: GitCompareArrows, href: "/cross-reference" },
    { id: "history", label: ti(locale, "ih.actions.history"), icon: History, href: "/price-history" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={ti(locale, "ih.actions.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
        {actions.map((a) => {
          const Icon = a.icon;
          const content = (
            <>
              <Icon
                className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8"
                aria-hidden
              />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {a.label}
              </span>
            </>
          );
          return a.href ? (
            <Link key={a.id} href={a.href} className={tileClass}>
              {content}
            </Link>
          ) : (
            <button key={a.id} type="button" className={tileClass} onClick={a.onClick}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}
