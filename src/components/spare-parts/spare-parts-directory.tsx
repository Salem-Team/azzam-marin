"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  CircleAlert,
  Cog,
  Coins,
  GitCompareArrows,
  HandCoins,
  LayoutGrid,
  List,
  Pencil,
  PieChart as PieIcon,
  Plus,
  RotateCcw,
  Search,
  Ship,
  SlidersHorizontal,
  Tags,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Truck,
  Upload,
  Warehouse,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { SparePartCard } from "@/components/spare-parts/spare-part-card";
import {
  PartThumb,
  SPARE_CATEGORY_ICONS,
  SPARE_HEALTH_COLORS,
  StockMeter,
} from "@/components/spare-parts/spare-part-visuals";
import { SparePartDeleteDialog } from "@/components/spare-parts/spare-part-delete-dialog";
import { SparePartFormDialog } from "@/components/spare-parts/spare-part-form-dialog";
import { SparePartsImportDialog } from "@/components/spare-parts/spare-parts-import-dialog";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { tsp, type SpareHubKey } from "@/i18n/spare-hub";
import {
  DEFAULT_SPARE_FILTERS,
  countActiveSpareFilters,
  filterSpareParts,
  type SpareFilters,
  type SpareSortId,
} from "@/lib/catalog-query";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import {
  formatCount,
  formatEgp,
  formatShare,
} from "@/lib/format";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { sparePartDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { PART_CATEGORIES } from "@/lib/spare-parts/spare-part-persist";
import {
  SPARE_STOCK_HEALTH_ORDER,
  buildSpareMovementTrend,
  buildSparePartsOverview,
  buildSpareSalesPerformance,
  classifySpareStock,
  monthsInRange,
  spareListPricing,
  spareSalesTotals,
  type SpareStockHealth,
} from "@/lib/spare-parts-overview";
import {
  createSparePart,
  deleteSparePart,
  getLastSparePersistError,
  updateSparePart,
  useSpareParts,
  useSparePartsHydrated,
} from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type {
  CatalogItem,
  ItemStatusId,
  PartCategoryId,
  SparePartFormValues,
  SparePartRecord,
  StockLevelFilterId,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

/* ─────────────────────────── constants ─────────────────────────── */

const PAGE_SIZES = [10, 25, 50] as const;

const HEALTH_FILTER: Partial<Record<SpareStockHealth, StockLevelFilterId>> = {
  ok: "ok",
  below_min: "below_min",
  out: "out",
};

const STATUS_TONE: Record<ItemStatusId, StatusTone> = {
  active: "approved",
  inactive: "pending",
  discontinued: "out",
};

const SORTS: SpareSortId[] = [
  "updatedDesc",
  "nameAsc",
  "partAsc",
  "partDesc",
  "oemAsc",
  "manufacturerAsc",
  "priceAsc",
  "priceDesc",
];

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

const inputClass =
  "am-focus-ring h-9 w-full min-w-0 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)]";

function partName(part: SparePartRecord, item: CatalogItem | undefined, locale: Locale) {
  if (locale === "ar") return item?.nameAr?.trim() || item?.nameEn?.trim() || part.partNumber;
  return item?.nameEn?.trim() || item?.nameAr?.trim() || part.partNumber;
}

function monthLabel(month: string, locale: Locale) {
  const [y, m] = month.split("-").map(Number);
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    numberingSystem: "latn",
  }).format(new Date(y!, (m ?? 1) - 1, 1));
}

function categoryLabel(locale: Locale, cat: PartCategoryId) {
  return tc(locale, `spare.category.${cat}` as CatalogKey);
}

/** Latest approved EGP-per-USD on or before a date, from the rate history. */
function useRateAsOf() {
  const rates = useExchangeRates();
  return useMemo(() => {
    const sorted = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
    return (iso: string) => sorted.find((r) => r.effectiveDate <= iso)?.egpPerUsd ?? null;
  }, [rates]);
}

/* ─────────────────────────── page ─────────────────────────── */

export function SparePartsDirectory() {
  return (
    <ToastProvider>
      <SparePartsHub />
    </ToastProvider>
  );
}

function SparePartsHub() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();

  const parts = useSpareParts();
  const spareHydrated = useSparePartsHydrated();
  const itemsRaw = useItems();
  const itemsHydrated = useItemsHydrated();
  const engines = useMarineEngines();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const rateAsOf = useRateAsOf();

  const ready = mounted && spareHydrated && itemsHydrated;
  const canSeeCost = mounted ? canViewCostClass("item_cost") : true;
  const canSeeProfit = mounted ? canViewCostClass("profitability") : true;

  const itemsById = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of itemsHydrated ? itemsRaw : CATALOG_ITEMS) map.set(item.id, item);
    return map;
  }, [itemsHydrated, itemsRaw]);

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const today = isoDateString(new Date());
  const approvedRate = ready ? rateAsOf(today) : null;

  // Ledger reads happen client-side only; `balances` re-runs on any stock write.
  const onHand = useMemo(() => {
    const map = new Map<string, { qty: number; source: "ledger" | "catalog-demo" }>();
    if (!ready) return map;
    for (const part of parts) {
      const r = resolveItemOnHand(itemsById.get(part.itemId));
      map.set(part.itemId, { qty: r.qty, source: r.source });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, parts, itemsById, balances]);
  const onHandOf = (item: CatalogItem | undefined) =>
    (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" as const };

  const overview = useMemo(
    () =>
      buildSparePartsOverview(
        ready ? parts : [],
        itemsById,
        (item) => (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" },
        approvedRate,
        PART_CATEGORIES,
      ),
    [ready, parts, itemsById, onHand, approvedRate],
  );

  const sales = useMemo(
    () =>
      ready
        ? buildSpareSalesPerformance({ parts, itemsById, invoices, returns, range: period, rateAsOf })
        : [],
    [ready, parts, itemsById, invoices, returns, period, rateAsOf],
  );
  const salesTotals = useMemo(() => spareSalesTotals(sales), [sales]);

  const trend = useMemo(() => {
    const months = monthsInRange(period, 12);
    const ids = new Set(parts.map((p) => p.itemId));
    return buildSpareMovementTrend(ready ? movements : [], ids, months).map((p) => ({
      ...p,
      label: monthLabel(p.month, locale),
    }));
  }, [ready, movements, parts, period, locale]);

  /* dialogs */
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editing, setEditing] = useState<SparePartRecord | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SparePartRecord | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [stockFilter, setStockFilter] = useState<{ value: StockLevelFilterId; nonce: number } | null>(null);

  function openAdd() {
    setFormMode("create");
    setEditing(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(part: SparePartRecord) {
    setFormMode("edit");
    setEditing(part);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  async function handleFormSubmit(values: SparePartFormValues) {
    setFormSubmitting(true);
    try {
      const result =
        formMode === "create"
          ? createSparePart(values)
          : (() => {
              if (!editing) throw new Error("missing");
              const updated = updateSparePart(editing.id, values);
              if (!updated) throw new Error("missing");
              return updated;
            })();
      if (getLastSparePersistError()) {
        toast.push(tc(locale, "spare.form.saveError"), "error");
        throw new Error("persist-failed");
      }
      toast.push(tc(locale, "spare.form.saveSuccess"));
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "duplicate-part") toast.push(tc(locale, "spare.form.duplicatePart"), "error");
      else if (msg !== "persist-failed") toast.push(tc(locale, "spare.form.saveError"), "error");
      throw err;
    } finally {
      setFormSubmitting(false);
    }
  }

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    try {
      deleteSparePart(deleteTarget.id);
      if (getLastSparePersistError()) {
        toast.push(tc(locale, "spare.form.saveError"), "error");
        return;
      }
      toast.push(tc(locale, "spare.deleteSuccess"));
      setDeleteTarget(null);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "has-stock") toast.push(tc(locale, "spare.deleteBlocked.stock"), "error");
      else if (code === "has-movements") toast.push(tc(locale, "spare.deleteBlocked.movements"), "error");
      else toast.push(tc(locale, "spare.form.saveError"), "error");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  const egp = (v: number) => formatEgp(v, locale);
  const stockValueEgp = approvedRate != null ? overview.stockValueUsd * approvedRate : null;
  const reorderCount = overview.stock.below_min + overview.stock.out;

  const kpis = [
    {
      id: "total",
      icon: Cog,
      tone: "blue" as const,
      label: tsp(locale, "sp.kpi.total"),
      value: formatCount(overview.total, locale),
      footer: `${formatCount(overview.active, locale)} ${tsp(locale, "sp.kpi.totalFoot")}`,
    },
    {
      id: "value",
      icon: Warehouse,
      tone: "purple" as const,
      label: tsp(locale, "sp.kpi.value"),
      value: !canSeeCost ? tsp(locale, "sp.masked") : stockValueEgp == null ? "—" : egp(stockValueEgp),
      footer: tsp(locale, "sp.kpi.valueFoot"),
    },
    {
      id: "reorder",
      icon: TriangleAlert,
      tone: reorderCount > 0 ? ("red" as const) : ("green" as const),
      label: tsp(locale, "sp.kpi.reorder"),
      value: formatCount(reorderCount, locale),
      footer: `${formatCount(overview.stock.out, locale)} ${tsp(locale, "sp.kpi.reorderFoot")}`,
      href: "/low-stock",
    },
    {
      id: "sales",
      icon: TrendingUp,
      tone: "blue" as const,
      label: tsp(locale, "sp.kpi.sales"),
      value: egp(salesTotals.revenueEgp),
      footer: `${formatCount(salesTotals.qtySold, locale)} ${tsp(locale, "sp.kpi.salesFoot")}`,
    },
    {
      id: "profit",
      icon: HandCoins,
      tone: "green" as const,
      label: tsp(locale, "sp.kpi.profit"),
      value: !canSeeProfit ? tsp(locale, "sp.masked") : egp(salesTotals.grossProfitEgp),
      footer: !canSeeProfit ? undefined : (
        <span className="tabular-nums">
          {tsp(locale, "sp.kpi.margin")}{" "}
          <bdi dir="ltr">
            {salesTotals.grossMarginPct == null ? "—" : formatShare(Math.round(salesTotals.grossMarginPct * 10) / 10, locale)}
          </bdi>
          {" · "}
          {tsp(locale, "sp.kpi.markup")}{" "}
          <bdi dir="ltr">
            {salesTotals.markupPct == null ? "—" : formatShare(Math.round(salesTotals.markupPct * 10) / 10, locale)}
          </bdi>
        </span>
      ),
    },
    {
      id: "engines",
      icon: Ship,
      tone: "orange" as const,
      label: tsp(locale, "sp.kpi.engines"),
      value:
        overview.total === 0 ? "—" : formatShare(Math.round((overview.engineLinked / overview.total) * 100), locale),
      footer: `${formatCount(overview.withAlternatives, locale)} ${tsp(locale, "sp.kpi.enginesFoot")}`,
    },
  ];

  return (
    <div className="am-spr-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tsp(locale, "sp.title")}
          subtitle={tsp(locale, "sp.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Cog className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" onClick={() => setImportOpen(true)} className={BANNER_GHOST_BUTTON_CLASS}>
                <Upload className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tsp(locale, "sp.import")}</span>
              </button>
              <button type="button" onClick={openAdd} className={BANNER_BUTTON_CLASS}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tsp(locale, "sp.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
            {kpis.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {ready && (salesTotals.fxIncomplete || overview.egpDrift > 0) ? (
        <div className="relative z-[1] flex flex-col gap-1.5">
          {salesTotals.fxIncomplete ? <Notice>{tsp(locale, "sp.fxIncomplete")}</Notice> : null}
          {overview.egpDrift > 0 ? (
            <Notice
              action={
                <Link href="/bulk-price-updates" className="font-bold text-[var(--am-blue-700)] hover:underline">
                  {tsp(locale, "sp.driftAction")}
                </Link>
              }
            >
              <span className="font-bold tabular-nums">{formatCount(overview.egpDrift, locale)}</span>{" "}
              {tsp(locale, "sp.drift")}
            </Notice>
          ) : null}
        </div>
      ) : null}

      <div className="am-spr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <StockHealthCard
            stock={overview.stock}
            total={overview.total}
            onPick={(h) => {
              const value = HEALTH_FILTER[h];
              if (value) setStockFilter({ value, nonce: Date.now() });
            }}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <MovementCard data={trend} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard onAdd={openAdd} />
        </div>
      </div>

      <div className="am-spr-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <CatalogCard
            ready={ready}
            parts={parts}
            itemsById={itemsById}
            engines={engines}
            onHandOf={onHandOf}
            approvedRate={approvedRate}
            canSeeCost={canSeeCost}
            canSeeProfit={canSeeProfit}
            stockFilter={stockFilter}
            onAdd={openAdd}
            onEdit={openEdit}
            onDelete={setDeleteTarget}
            onOpen={(id) => router.push(sparePartDetailsHref(id))}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <ReorderCard rows={overview.reorder} />
          <TopSellersCard
            rows={sales.slice(0, 5)}
            parts={parts}
            itemsById={itemsById}
            canSeeProfit={canSeeProfit}
          />
        </div>
      </div>

      <SparePartFormDialog
        key={formKey}
        open={formOpen}
        locale={locale}
        mode={formMode}
        part={editing}
        item={editing ? (itemsById.get(editing.itemId) ?? null) : null}
        submitting={formSubmitting}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleFormSubmit}
        onOpenRecord={(id) => {
          setFormOpen(false);
          setEditing(null);
          router.push(sparePartDetailsHref(id));
        }}
      />

      <SparePartDeleteDialog
        open={Boolean(deleteTarget)}
        locale={locale}
        part={deleteTarget}
        name={deleteTarget ? partName(deleteTarget, itemsById.get(deleteTarget.itemId), locale) : ""}
        submitting={deleteSubmitting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />

      <SparePartsImportDialog
        open={importOpen}
        locale={locale}
        onClose={() => setImportOpen(false)}
        onImported={(r) => {
          setImportOpen(false);
          toast.push(
            `${tsp(locale, "sp.import.done")}: ${r.created} + ${r.updated} · ${r.skipped} · ${r.failed}`,
            r.failed > 0 ? "error" : "success",
          );
        }}
      />
    </div>
  );
}

/* ─────────────────────────── notices ─────────────────────────── */

function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <p
      role="status"
      className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
    >
      <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </p>
  );
}

/* ─────────────────────────── stock health ─────────────────────────── */

function StockHealthCard({
  stock,
  total,
  onPick,
}: {
  stock: Record<SpareStockHealth, number>;
  total: number;
  onPick: (h: SpareStockHealth) => void;
}) {
  const { locale } = useLocale();
  const slices = SPARE_STOCK_HEALTH_ORDER.filter((h) => stock[h] > 0).map((h) => ({
    id: h,
    name: tsp(locale, `sp.health.${h}` as SpareHubKey),
    value: stock[h],
    color: SPARE_HEALTH_COLORS[h],
  }));
  return (
    <DashboardCard
      title={tsp(locale, "sp.health.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {total === 0 ? (
        <EmptyState icon={PieIcon}>{tsp(locale, "sp.health.empty")}</EmptyState>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={SPARE_STOCK_HEALTH_ORDER.map((h) => ({
            id: h,
            label: tsp(locale, `sp.health.${h}` as SpareHubKey),
            color: SPARE_HEALTH_COLORS[h],
            value: HEALTH_FILTER[h] && stock[h] > 0 ? (
              <button
                type="button"
                onClick={() => onPick(h)}
                title={tsp(locale, "sp.list.filters")}
                className="am-focus-ring rounded-[4px] px-1 tabular-nums text-[var(--am-blue-700)] underline-offset-2 hover:underline"
              >
                {formatCount(stock[h], locale)}
              </button>
            ) : (
              <span className="tabular-nums">{formatCount(stock[h], locale)}</span>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tsp(locale, "sp.health.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── movement ─────────────────────────── */

function MovementCard({ data }: { data: { label: string; inQty: number; outQty: number }[] }) {
  const { locale } = useLocale();
  const empty = data.every((d) => d.inQty === 0 && d.outQty === 0);
  return (
    <DashboardCard
      title={tsp(locale, "sp.flow.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <LegendDot color={AM_CHART_PALETTE.primary}>{tsp(locale, "sp.flow.in")}</LegendDot>
          <LegendDot color={AM_CHART_PALETTE.warning}>{tsp(locale, "sp.flow.out")}</LegendDot>
        </span>
      }
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[34, 52, 28, 60, 44, 70].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tsp(locale, "sp.flow.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                reversed={locale === "ar"}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={36}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, name) => [
                  `${formatCount(Number(value), locale)} ${tsp(locale, "sp.flow.units")}`,
                  name === "inQty" ? tsp(locale, "sp.flow.in") : tsp(locale, "sp.flow.out"),
                ]}
              />
              <Bar dataKey="inQty" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="outQty" fill={AM_CHART_PALETTE.warning} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

function LegendDot({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

/* ─────────────────────────── operations ─────────────────────────── */

function OperationsCard({ onAdd }: { onAdd: () => void }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: LucideIcon; href?: string }[] = [
    { id: "add", label: tsp(locale, "sp.ops.add"), icon: Plus },
    { id: "stock", label: tsp(locale, "sp.ops.stock"), icon: Boxes, href: "/stock-adjustments" },
    { id: "xref", label: tsp(locale, "sp.ops.xref"), icon: ArrowLeftRight, href: "/cross-reference" },
    { id: "engines", label: tsp(locale, "sp.ops.engines"), icon: Ship, href: "/marine-engines" },
    { id: "reprice", label: tsp(locale, "sp.ops.reprice"), icon: Tags, href: "/bulk-price-updates" },
    { id: "supplier", label: tsp(locale, "sp.ops.supplierPrices"), icon: Truck, href: "/supplier-purchase-prices" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={tsp(locale, "sp.ops.title")}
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
            <button key={a.id} type="button" className={tileClass} onClick={onAdd}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── catalog ─────────────────────────── */

type ViewMode = "table" | "grid";

function CatalogCard({
  ready,
  parts,
  itemsById,
  engines,
  onHandOf,
  approvedRate,
  canSeeCost,
  canSeeProfit,
  stockFilter,
  onAdd,
  onEdit,
  onDelete,
  onOpen,
}: {
  ready: boolean;
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  engines: ReturnType<typeof useMarineEngines>;
  onHandOf: (item: CatalogItem | undefined) => { qty: number; source: "ledger" | "catalog-demo" };
  approvedRate: number | null;
  canSeeCost: boolean;
  canSeeProfit: boolean;
  stockFilter: { value: StockLevelFilterId; nonce: number } | null;
  onAdd: () => void;
  onEdit: (part: SparePartRecord) => void;
  onDelete: (part: SparePartRecord) => void;
  onOpen: (id: string) => void;
}) {
  const { locale, dir } = useLocale();
  const [draft, setDraft] = useState("");
  const [filters, setFilters] = useState<SpareFilters>(DEFAULT_SPARE_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<ViewMode>("table");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) => (prev.query === draft ? prev : { ...prev, query: draft }));
      setPage(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [draft]);

  // Donut legend → stock level filter.
  useEffect(() => {
    if (!stockFilter) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external filter request
    setFilters((prev) => ({ ...prev, stockLevel: stockFilter.value }));
    setPage(1);
    document.getElementById("spare-catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [stockFilter]);

  const scoped = useMemo(() => (ready ? parts : []), [ready, parts]);
  const filtered = useMemo(
    () => filterSpareParts(scoped, itemsById, filters, null, engines),
    [scoped, itemsById, filters, engines],
  );
  const categoryCounts = useMemo(() => {
    const base = filterSpareParts(scoped, itemsById, { ...filters, categories: [] }, null, engines);
    const counts = new Map<PartCategoryId | "all", number>([["all", base.length]]);
    for (const cat of PART_CATEGORIES) counts.set(cat, base.filter((p) => p.partCategory === cat).length);
    return counts;
  }, [scoped, itemsById, filters, engines]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const activeCount = countActiveSpareFilters(filters, false);
  const selectedCategory = filters.categories.length === 1 ? filters.categories[0]! : "";

  function patch(partial: Partial<SpareFilters>) {
    setFilters((prev) => ({ ...prev, ...partial }));
    setPage(1);
  }

  function reset() {
    setDraft("");
    setFilters(DEFAULT_SPARE_FILTERS);
    setPage(1);
  }

  const all = tc(locale, "catalog.filter.all");
  const manufacturers = useMemo(
    () => [...new Set(scoped.map((p) => p.manufacturer).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [scoped],
  );
  const units = useMemo(
    () =>
      [...new Set(scoped.map((p) => itemsById.get(p.itemId)?.unitOfMeasure ?? "").filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [scoped, itemsById],
  );
  const subCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of scoped) {
      const it = itemsById.get(p.itemId);
      if (it?.subCategoryEn) map.set(it.subCategoryEn, locale === "ar" && it.subCategoryAr ? it.subCategoryAr : it.subCategoryEn);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [scoped, itemsById, locale]);

  function getExportModel(): DocumentExportModel | null {
    if (filtered.length === 0) return null;
    const columns = [
      { key: "code", label: tsp(locale, "sp.export.code") },
      { key: "name", label: tsp(locale, "sp.export.name") },
      { key: "pn", label: tsp(locale, "sp.export.pn") },
      { key: "oem", label: tsp(locale, "sp.list.oem") },
      { key: "manufacturer", label: tsp(locale, "sp.list.manufacturer") },
      { key: "category", label: tsp(locale, "sp.list.category") },
      { key: "qty", label: tsp(locale, "sp.export.qty"), align: "end" as const },
      { key: "min", label: tsp(locale, "sp.export.min"), align: "end" as const },
      ...(canSeeCost ? [{ key: "cost", label: tsp(locale, "sp.export.cost"), align: "end" as const }] : []),
      { key: "sellUsd", label: tsp(locale, "sp.export.sellUsd"), align: "end" as const },
      { key: "sellEgp", label: tsp(locale, "sp.export.sellEgp"), align: "end" as const },
      { key: "status", label: tsp(locale, "sp.list.status") },
    ];
    return {
      documentId: `SPARE-PARTS-${isoDateString(new Date())}`,
      title: tsp(locale, "sp.title"),
      kindLabel: tsp(locale, "sp.export.kind"),
      locale,
      meta: [{ label: tsp(locale, "sp.export.count"), value: formatCount(filtered.length, locale) }],
      columns,
      rows: filtered.map((part) => {
        const item = itemsById.get(part.itemId);
        const pricing = spareListPricing(item, approvedRate);
        return {
          cells: {
            code: item?.itemCode ?? "",
            name: partName(part, item, locale),
            pn: part.partNumber,
            oem: part.oemNumber,
            manufacturer: part.manufacturer,
            category: categoryLabel(locale, part.partCategory),
            qty: onHandOf(item).qty,
            min: item?.minStock ?? 0,
            cost: pricing.unitCostUsd ?? "",
            sellUsd: item?.sellUsd ?? "",
            sellEgp: item?.sellEgp ?? "",
            status: item ? tc(locale, `items.status.${item.status}` as CatalogKey) : "",
          },
        };
      }),
      fileStem: `spare-parts-${isoDateString(new Date())}`,
    };
  }

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search
          className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
          aria-hidden
        />
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={tsp(locale, "sp.list.search")}
          aria-label={tsp(locale, "sp.list.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-8 text-[12px] sm:w-[16rem]"
        />
        <BarcodeScanButton
          className="absolute end-0.5 top-1/2 size-7 -translate-y-1/2"
          onDetected={(code) => setDraft(code)}
        />
      </div>
      <button
        type="button"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
        aria-controls="spare-filters"
        className={cn(
          "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[7px] border px-2.5 text-[12px] font-bold am-transition-colors",
          filtersOpen || activeCount > 0
            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
        )}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden />
        {tsp(locale, "sp.list.filters")}
        {activeCount > 0 ? (
          <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] px-1 text-[10px] text-white">
            {activeCount}
          </span>
        ) : null}
      </button>
      <div
        role="radiogroup"
        aria-label={tsp(locale, "sp.list.viewTable")}
        className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
      >
        {(
          [
            ["table", List, "sp.list.viewTable"],
            ["grid", LayoutGrid, "sp.list.viewGrid"],
          ] as const
        ).map(([mode, Icon, key]) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={view === mode}
            aria-label={tsp(locale, key)}
            title={tsp(locale, key)}
            onClick={() => setView(mode)}
            className={cn(
              "am-focus-ring inline-flex h-full w-7 items-center justify-center rounded-[5px] am-transition-colors",
              view === mode
                ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
          </button>
        ))}
      </div>
      <DocumentExportMenu getModel={getExportModel} disabled={filtered.length === 0} compact align="end" />
    </div>
  );

  const th =
    "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";

  return (
    <div id="spare-catalog" className="flex h-full min-h-0 scroll-mt-4 flex-col">
      <DashboardCard
        title={tsp(locale, "sp.list.title")}
        icon={<Cog className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        {filtersOpen ? (
          <div
            id="spare-filters"
            className="grid gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] px-3.5 py-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5"
          >
            <Field label={tc(locale, "spare.filter.subCategory")}>
              <SearchableEntitySelect
                label={tc(locale, "spare.filter.subCategory")}
                value={filters.subCategory}
                onChange={(id) => patch({ subCategory: id })}
                options={[{ id: "", label: all }, ...subCategories.map(([id, label]) => ({ id, label, keywords: id }))]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "catalog.filter.manufacturer")}>
              <SearchableEntitySelect
                label={tc(locale, "catalog.filter.manufacturer")}
                value={filters.manufacturer}
                onChange={(id) => patch({ manufacturer: id })}
                options={[{ id: "", label: all }, ...manufacturers.map((m) => ({ id: m, label: m, keywords: m }))]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.engine")}>
              <SearchableEntitySelect
                label={tc(locale, "spare.filter.engine")}
                value={filters.engineId}
                onChange={(id) => patch({ engineId: id })}
                options={[
                  { id: "", label: all },
                  ...engines.map((e) => ({
                    id: e.id,
                    label: `${e.manufacturer} ${e.model}`,
                    secondary: e.serialNumber || e.id,
                    keywords: `${e.manufacturer} ${e.model} ${e.serialNumber} ${e.id}`,
                  })),
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.status")}>
              <SearchableEntitySelect
                label={tc(locale, "spare.filter.status")}
                value={filters.status}
                onChange={(id) => patch({ status: id as ItemStatusId | "" })}
                options={[
                  { id: "", label: all },
                  ...(["active", "inactive", "discontinued"] as const).map((s) => ({
                    id: s,
                    label: tc(locale, `items.status.${s}` as CatalogKey),
                  })),
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.stock")}>
              <SearchableEntitySelect
                label={tc(locale, "spare.filter.stock")}
                value={filters.stockLevel}
                onChange={(id) => patch({ stockLevel: id as StockLevelFilterId })}
                options={(["all", "below_min", "ok", "out"] as const).map((s) => ({
                  id: s,
                  label: tc(locale, `items.stockLevel.${s}` as CatalogKey),
                }))}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.origin")}>
              <WorldCountrySelect
                value={filters.countryCode}
                locale={locale}
                label={tc(locale, "spare.filter.origin")}
                allowEmpty
                emptyLabel={all}
                searchPlaceholder={tc(locale, "items.form.originSearch")}
                onChange={(code) => patch({ countryCode: code })}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.uom")}>
              <SearchableEntitySelect
                label={tc(locale, "spare.filter.uom")}
                value={filters.unitOfMeasure}
                onChange={(id) => patch({ unitOfMeasure: id })}
                options={[{ id: "", label: all }, ...units.map((u) => ({ id: u, label: u }))]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.priceMin")}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                dir="ltr"
                className={inputClass}
                value={filters.priceMinEgp}
                onChange={(e) => patch({ priceMinEgp: e.target.value })}
              />
            </Field>
            <Field label={tc(locale, "spare.filter.priceMax")}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                dir="ltr"
                className={inputClass}
                value={filters.priceMaxEgp}
                onChange={(e) => patch({ priceMaxEgp: e.target.value })}
              />
            </Field>
            <Field label={tsp(locale, "sp.list.sort")}>
              <SearchableEntitySelect
                label={tsp(locale, "sp.list.sort")}
                value={filters.sort}
                onChange={(id) => patch({ sort: id as SpareSortId })}
                options={SORTS.map((id) => ({ id, label: tc(locale, `spare.sort.${id}` as CatalogKey) }))}
              />
            </Field>
          </div>
        ) : null}

        <div className="flex items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
          <div
            role="tablist"
            aria-label={tsp(locale, "sp.list.category")}
            className="-my-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 [scrollbar-width:thin]"
          >
            <CategoryChip
              selected={!selectedCategory}
              label={tsp(locale, "sp.list.allCategories")}
              count={categoryCounts.get("all") ?? 0}
              icon={Cog}
              onClick={() => patch({ categories: [] })}
            />
            {PART_CATEGORIES.map((cat) => (
              <CategoryChip
                key={cat}
                selected={selectedCategory === cat}
                label={categoryLabel(locale, cat)}
                count={categoryCounts.get(cat) ?? 0}
                icon={SPARE_CATEGORY_ICONS[cat]}
                onClick={() => patch({ categories: [cat] })}
              />
            ))}
          </div>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={reset}
              className="am-focus-ring inline-flex h-7 shrink-0 items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {tsp(locale, "sp.list.reset")}
            </button>
          ) : null}
        </div>

        {ready && parts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
              <Cog className="size-6" aria-hidden />
            </span>
            <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{tsp(locale, "sp.list.empty")}</p>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {tsp(locale, "sp.add")}
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="flex-1 px-4 py-12 text-center text-[13px] text-[var(--am-text-secondary)]">
            {ready ? tsp(locale, "sp.list.noMatch") : "…"}
          </p>
        ) : view === "grid" ? (
          <div className="grid flex-1 grid-cols-1 content-start gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rows.map((part) => (
              <SparePartCard
                key={part.id}
                part={part}
                item={itemsById.get(part.itemId)}
                locale={locale}
                onOpen={onOpen}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </div>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[780px] text-[12.5px]">
                <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                  <tr>
                    <th className={th}>{tsp(locale, "sp.list.part")}</th>
                    <th className={th}>{tsp(locale, "sp.list.manufacturer")}</th>
                    <th className={cn(th, "text-center")}>{tsp(locale, "sp.list.engines")}</th>
                    <th className={cn(th, "min-w-[120px]")}>{tsp(locale, "sp.list.stock")}</th>
                    <th className={cn(th, "text-end")}>{tsp(locale, "sp.list.sell")}</th>
                    <th className={cn(th, "text-end")}>{tsp(locale, "sp.list.margin")}</th>
                    <th className={th}>{tsp(locale, "sp.list.status")}</th>
                    <th className={cn(th, "w-[72px] text-center")}>
                      <span className="sr-only">{tsp(locale, "sp.list.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((part) => {
                    const item = itemsById.get(part.itemId);
                    const name = partName(part, item, locale);
                    const stock = onHandOf(item);
                    const health = classifySpareStock(item, stock);
                    const pricing = spareListPricing(item, approvedRate);
                    return (
                      <RecordTableRow key={part.id}>
                        <td className="relative px-3 py-2">
                          <StretchedRecordLink href={sparePartDetailsHref(part.id)} label={`${part.partNumber} — ${name}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <PartThumb item={item} category={part.partCategory} />
                              <span className="min-w-0">
                                <span className="block max-w-[13rem] truncate font-bold text-[var(--am-text-primary)]">
                                  {name}
                                </span>
                                <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                  <span className="font-semibold text-[var(--am-text-secondary)]">{part.partNumber}</span>
                                  {part.oemNumber ? ` · OEM ${part.oemNumber}` : ""}
                                </span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-2.5 py-2">
                          <span className="block font-semibold text-[var(--am-text-primary)]">{part.manufacturer || "—"}</span>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--am-text-muted)]">
                            {(() => {
                              const Icon = SPARE_CATEGORY_ICONS[part.partCategory];
                              return <Icon className="size-3 shrink-0" aria-hidden />;
                            })()}
                            <span className="whitespace-nowrap">{categoryLabel(locale, part.partCategory)}</span>
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-center">
                          {part.compatibleEngineIds.length > 0 ? (
                            <span className="inline-flex min-w-6 items-center justify-center gap-1 rounded-full bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)]">
                              <Ship className="size-3" aria-hidden />
                              {part.compatibleEngineIds.length}
                            </span>
                          ) : (
                            <span className="text-[var(--am-text-muted)]">—</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <StockMeter qty={stock.qty} min={item?.minStock ?? 0} unit={item?.unitOfMeasure ?? ""} health={health} />
                        </td>
                        <td className="px-2.5 py-2 text-end tabular-nums whitespace-nowrap" dir="ltr">
                          <span className="block font-semibold text-[var(--am-text-primary)]">
                            {item ? formatEgp(item.sellEgp, locale) : "—"}
                          </span>
                          {item && item.sellUsd > 0 ? (
                            <span className="block text-[11px] text-[var(--am-text-muted)]">
                              USD {item.sellUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-2.5 py-2 text-end tabular-nums whitespace-nowrap">
                          <MarginCell pricing={pricing} canSee={canSeeProfit} />
                        </td>
                        <td className="px-2.5 py-2">
                          {item ? (
                            <StatusBadge
                              label={tc(locale, `items.status.${item.status}` as CatalogKey)}
                              tone={STATUS_TONE[item.status]}
                            />
                          ) : null}
                        </td>
                        <td className="relative z-[2] px-1.5 py-2" data-row-ignore>
                          <RowActions name={name} onEdit={() => onEdit(part)} onDelete={() => onDelete(part)} />
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((part) => {
                const item = itemsById.get(part.itemId);
                const name = partName(part, item, locale);
                const stock = onHandOf(item);
                const health = classifySpareStock(item, stock);
                return (
                  <li key={part.id} className="relative">
                    <div className="absolute end-2 top-2 z-[2]">
                      <RowActions name={name} onEdit={() => onEdit(part)} onDelete={() => onDelete(part)} />
                    </div>
                    <RecordCardLink href={sparePartDetailsHref(part.id)} label={`${part.partNumber} — ${name}`} className="px-3.5 py-3 pe-20">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PartThumb item={item} category={part.partCategory} />
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                          <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {part.partNumber}
                            {part.oemNumber ? ` · ${part.oemNumber}` : ""}
                          </span>
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 items-end gap-3">
                        <StockMeter qty={stock.qty} min={item?.minStock ?? 0} unit={item?.unitOfMeasure ?? ""} health={health} />
                        <span className="text-end text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {item ? formatEgp(item.sellEgp, locale) : "—"}
                        </span>
                      </div>
                    </RecordCardLink>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {rows.length > 0 ? (
          <PaginationBar
            page={safePage}
            pageCount={pageCount}
            pageSize={pageSize}
            pageSizeOptions={[...PAGE_SIZES]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            label={tcCount(locale, "catalog.showingRange", {
              from: (safePage - 1) * pageSize + 1,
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
        ) : null}
      </DashboardCard>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1 text-[11.5px]">
      <span className="font-semibold text-[var(--am-text-secondary)]">{label}</span>
      {children}
    </label>
  );
}

function CategoryChip({
  selected,
  label,
  count,
  icon: Icon,
  onClick,
}: {
  selected: boolean;
  label: string;
  count: number;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        "am-focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-bold am-transition-colors",
        selected
          ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="whitespace-nowrap">{label}</span>
      <span className={cn("tabular-nums", selected ? "text-white/80" : "text-[var(--am-text-muted)]")}>{count}</span>
    </button>
  );
}

function MarginCell({ pricing, canSee }: { pricing: ReturnType<typeof spareListPricing>; canSee: boolean }) {
  const { locale } = useLocale();
  if (!canSee) return <span className="text-[11.5px] text-[var(--am-text-muted)]">{tsp(locale, "sp.masked")}</span>;
  if (pricing.listMarginPct == null) {
    return <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tsp(locale, "sp.list.costMissing")}</span>;
  }
  return (
    <span className="inline-flex flex-col items-end">
      <bdi
        dir="ltr"
        className={cn(
          "font-bold",
          pricing.listMarginPct < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
        )}
      >
        {formatShare(Math.round(pricing.listMarginPct * 10) / 10, locale)}
      </bdi>
      <span className="text-[10.5px] text-[var(--am-text-muted)]">
        {tsp(locale, "sp.kpi.markup")}{" "}
        <bdi dir="ltr">{formatShare(Math.round((pricing.listMarkupPct ?? 0) * 10) / 10, locale)}</bdi>
      </span>
    </span>
  );
}

function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const { locale } = useLocale();
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";
  return (
    <div className="flex items-center justify-center gap-0.5">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${tsp(locale, "sp.list.edit")} ${name}`}
        title={tsp(locale, "sp.list.edit")}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`${tsp(locale, "sp.list.delete")} ${name}`}
        title={tsp(locale, "sp.list.delete")}
        className={cn(
          btn,
          "hover:bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)]",
        )}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/* ─────────────────────────── side cards ─────────────────────────── */

function ReorderCard({ rows }: { rows: ReturnType<typeof buildSparePartsOverview>["reorder"] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tsp(locale, "sp.reorder.title")}
      icon={<TriangleAlert className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        rows.length > 0 ? (
          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold text-[var(--am-danger-600)]">
            {formatCount(rows.length, locale)}
          </span>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={Boxes} tone="success">
          {tsp(locale, "sp.reorder.empty")}
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {rows.slice(0, 6).map((r) => (
              <li key={r.partId}>
                <RecordCardLink href={sparePartDetailsHref(r.partId)} label={r.partNumber} className="flex items-center gap-2.5 px-3.5 py-2.5">
                  <span
                    className={cn(
                      "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                      r.health === "out"
                        ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                        : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                    )}
                    aria-hidden
                  >
                    <Boxes className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      {locale === "ar" ? r.nameAr : r.nameEn}
                    </span>
                    <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {r.partNumber} · {formatCount(r.qty, locale)} / {formatCount(r.minStock, locale)} {r.unit}
                    </span>
                  </span>
                  <span className="shrink-0 text-end">
                    <span
                      className={cn(
                        "block text-[13px] font-extrabold tabular-nums",
                        r.health === "out" ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]",
                      )}
                      dir="ltr"
                    >
                      −{formatCount(r.shortfall, locale)}
                    </span>
                    <span className="block text-[10.5px] text-[var(--am-text-muted)]">{tsp(locale, "sp.reorder.short")}</span>
                  </span>
                </RecordCardLink>
              </li>
            ))}
          </ul>
          <Link
            href="/low-stock"
            className="am-focus-ring border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-center text-[12px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
          >
            {tsp(locale, "sp.reorder.viewAll")}
          </Link>
        </>
      )}
    </DashboardCard>
  );
}

function TopSellersCard({
  rows,
  parts,
  itemsById,
  canSeeProfit,
}: {
  rows: ReturnType<typeof buildSpareSalesPerformance>;
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const partById = new Map(parts.map((p) => [p.id, p] as const));
  const max = Math.max(1, ...rows.map((r) => r.revenueEgp));
  return (
    <DashboardCard
      title={tsp(locale, "sp.top.title")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={GitCompareArrows}>{tsp(locale, "sp.top.empty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r, i) => {
            const part = partById.get(r.partId);
            if (!part) return null;
            const item = itemsById.get(part.itemId);
            return (
              <li key={r.partId}>
                <RecordCardLink
                  href={`${sparePartDetailsHref(r.partId)}?tab=sales`}
                  label={part.partNumber}
                  className="block px-3.5 py-2.5"
                >
                  <span className="flex items-center gap-2">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      {partName(part, item, locale)}
                    </span>
                    <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatEgp(r.revenueEgp, locale)}
                    </span>
                  </span>
                  <span className="mt-1.5 flex items-center gap-2 ps-8">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span
                        className="block h-full rounded-full bg-[var(--am-blue-700)]"
                        style={{ width: `${Math.max(4, (r.revenueEgp / max) * 100)}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--am-text-muted)]">
                      <bdi dir="ltr">{formatCount(r.netQty, locale)}</bdi> {tsp(locale, "sp.top.units")}
                      {canSeeProfit && r.grossMarginPct != null ? (
                        <>
                          {" · "}
                          <bdi dir="ltr">{formatShare(Math.round(r.grossMarginPct * 10) / 10, locale)}</bdi>
                        </>
                      ) : null}
                    </span>
                  </span>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function EmptyState({
  icon: Icon,
  tone = "blue",
  children,
}: {
  icon: LucideIcon;
  tone?: "blue" | "success";
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-8 text-center">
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
      <p className="max-w-[18rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{children}</p>
    </div>
  );
}
