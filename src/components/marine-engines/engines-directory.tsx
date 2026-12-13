"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  BarChart3,
  CircleAlert,
  Cog,
  Coins,
  Factory,
  Gauge,
  Link2,
  Link2Off,
  PackageX,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Power,
  ReceiptText,
  RotateCcw,
  Search,
  Ship,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Upload,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { EngineDeleteDialog } from "@/components/marine-engines/engine-delete-dialog";
import { EngineFormDialog, type EngineFormSubmitPayload } from "@/components/marine-engines/engine-form-dialog";
import { EngineStatusDialog } from "@/components/marine-engines/engine-status-dialog";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { CATALOG_ITEMS } from "@/config/mock-catalog";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { teh } from "@/i18n/engine-hub";
import { tsp } from "@/i18n/spare-hub";
import {
  DEFAULT_ENGINE_FILTERS,
  countActiveEngineFilters,
  filterEngines,
  type EngineFilters,
  type EngineSortId,
} from "@/lib/catalog-query";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { useEngineCompatibilityLinks } from "@/lib/engine-compatibility-store";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatEgp, formatShare } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import {
  buildEngineSummaries,
  buildEnginesOverview,
  engineLabel,
  hpToKw,
  type EngineSummary,
} from "@/lib/marine-engines/engines-overview";
import {
  appendMarineEngineLinkActivity,
  createMarineEngine,
  deactivateMarineEngine,
  getLastEnginePersistError,
  setMarineEngineStatus,
  updateMarineEngine,
  useMarineEngines,
  useMarineEnginesHydrated,
} from "@/lib/marine-engines-store";
import { marineEngineDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { buildSpareSalesPerformance } from "@/lib/spare-parts-overview";
import {
  deleteMarineEngineAndUnlink,
  syncEngineCompatibleSpares,
  useSpareParts,
  useSparePartsHydrated,
} from "@/lib/spare-parts-store";
import { getCountryLabel } from "@/lib/world-countries";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, MarineEngineRecord, MarineEngineStatusId } from "@/types/catalog";
import { useFieldLabel } from "@/components/ui/use-field-label";

/* ─────────────────────────── constants ─────────────────────────── */

const PAGE_SIZES = [10, 25, 50] as const;

const SORTS: EngineSortId[] = ["modelAsc", "modelDesc", "hpDesc", "yearDesc", "manufacturerAsc"];

const MAKER_COLORS = [
  AM_CHART_PALETTE.primary,
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.benchmark,
  AM_CHART_PALETTE.muted,
] as const;

const inputClass =
  "am-focus-ring h-9 w-full min-w-0 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)]";

function useRateAsOf() {
  const rates = useExchangeRates();
  return useMemo(() => {
    const sorted = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
    return (iso: string) => sorted.find((r) => r.effectiveDate <= iso)?.egpPerUsd ?? null;
  }, [rates]);
}

/* ─────────────────────────── page ─────────────────────────── */

export function EnginesDirectory() {
  return (
    <ToastProvider>
      <EnginesHub />
    </ToastProvider>
  );
}

function EnginesHub() {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const mounted = useClientMounted();

  const engines = useMarineEngines();
  const enginesHydrated = useMarineEnginesHydrated();
  const spareParts = useSpareParts();
  const spareHydrated = useSparePartsHydrated();
  const itemsRaw = useItems();
  const itemsHydrated = useItemsHydrated();
  const balances = useWarehouseStock();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const compatLinks = useEngineCompatibilityLinks();
  const rateAsOf = useRateAsOf();

  // Browser stores hydrate after mount; first paint matches the empty SSR snapshot.
  const ready = mounted && enginesHydrated && spareHydrated && itemsHydrated;

  const itemsById = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    for (const item of itemsHydrated ? itemsRaw : CATALOG_ITEMS) map.set(item.id, item);
    return map;
  }, [itemsHydrated, itemsRaw]);

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));

  const onHand = useMemo(() => {
    const map = new Map<string, { qty: number; source: "ledger" | "catalog-demo" }>();
    if (!ready) return map;
    for (const part of spareParts) {
      const r = resolveItemOnHand(itemsById.get(part.itemId));
      map.set(part.itemId, { qty: r.qty, source: r.source });
    }
    return map;
    // balances: recompute on any stock write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, spareParts, itemsById, balances]);

  const salesRows = useMemo(
    () =>
      ready
        ? buildSpareSalesPerformance({ parts: spareParts, itemsById, invoices, returns, range: period, rateAsOf })
        : [],
    [ready, spareParts, itemsById, invoices, returns, period, rateAsOf],
  );

  const summaries = useMemo(
    () =>
      ready
        ? buildEngineSummaries({
            engines,
            spareParts,
            itemsById,
            onHandOf: (item) => (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" },
            salesRows,
            compatibilityLinks: compatLinks,
          })
        : [],
    [ready, engines, spareParts, itemsById, onHand, salesRows, compatLinks],
  );
  const overview = useMemo(() => buildEnginesOverview(summaries, salesRows), [summaries, salesRows]);

  /* dialogs */
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [formStep, setFormStep] = useState<1 | 3>(1);
  const [editing, setEditing] = useState<MarineEngineRecord | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [statusEngine, setStatusEngine] = useState<MarineEngineRecord | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MarineEngineRecord | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  function openCreate() {
    setFormMode("create");
    setFormStep(1);
    setEditing(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(engine: MarineEngineRecord, step: 1 | 3 = 1) {
    setFormMode("edit");
    setFormStep(step);
    setEditing(engine);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  async function handleSubmit(payload: EngineFormSubmitPayload) {
    setFormSubmitting(true);
    try {
      const target =
        formMode === "create"
          ? createMarineEngine(payload.values)
          : editing
            ? updateMarineEngine(editing.id, payload.values)
            : undefined;
      if (!target || getLastEnginePersistError()) {
        throw new Error(`persist-failed:${getLastEnginePersistError() ?? "unknown"}`);
      }
      const sync = syncEngineCompatibleSpares(target.id, payload.linkedSpareIds);
      if (sync.changed > 0) appendMarineEngineLinkActivity(target.id, sync.linked);
      if (formMode === "edit") setEditing(target);
      return target;
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code !== "duplicate-serial" && !code.startsWith("persist-failed")) {
        toast.push(tc(locale, "engines.form.saveFailed"), "error");
      }
      throw err;
    } finally {
      setFormSubmitting(false);
    }
  }

  function confirmStatus() {
    if (!statusEngine) return;
    const next: MarineEngineStatusId = statusEngine.status === "active" ? "inactive" : "active";
    setStatusSubmitting(true);
    try {
      if (next === "inactive") {
        deactivateMarineEngine(statusEngine.id);
        toast.push(tc(locale, "engines.deactivateSuccess"));
      } else {
        setMarineEngineStatus(statusEngine.id, "active");
        toast.push(tc(locale, "engines.activateSuccess"));
      }
      setStatusEngine(null);
    } catch {
      toast.push(tc(locale, "engines.form.saveFailed"), "error");
    } finally {
      setStatusSubmitting(false);
    }
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteSubmitting(true);
    try {
      deleteMarineEngineAndUnlink(deleteTarget.id);
      if (getLastEnginePersistError()) {
        toast.push(tc(locale, "engines.form.saveFailed"), "error");
        return;
      }
      toast.push(tc(locale, "engines.deleteSuccess"));
      setDeleteTarget(null);
    } catch {
      toast.push(tc(locale, "engines.form.saveFailed"), "error");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  const egp = (v: number) => formatEgp(v, locale);
  const uncovered = overview.uncoveredActive.length;

  const kpis = [
    {
      id: "total",
      icon: Ship,
      tone: "blue" as const,
      label: teh(locale, "eh.kpi.total"),
      value: formatCount(overview.total, locale),
      footer: `${formatCount(overview.active, locale)} ${teh(locale, "eh.kpi.totalFoot")}`,
    },
    {
      id: "makers",
      icon: Factory,
      tone: "purple" as const,
      label: teh(locale, "eh.kpi.makers"),
      value: formatCount(overview.manufacturers, locale),
      footer: `${formatCount(overview.countries, locale)} ${teh(locale, "eh.kpi.makersFoot")}`,
    },
    {
      id: "coverage",
      icon: Link2,
      tone: uncovered > 0 ? ("orange" as const) : ("green" as const),
      label: teh(locale, "eh.kpi.coverage"),
      value: overview.coveragePct == null ? "—" : formatShare(overview.coveragePct, locale),
      footer: `${formatCount(uncovered, locale)} ${teh(locale, "eh.kpi.coverageFoot")}`,
    },
    {
      id: "parts",
      icon: Cog,
      tone: "blue" as const,
      label: teh(locale, "eh.kpi.parts"),
      value: formatCount(overview.distinctCompatibleParts, locale),
      footer: `${formatCount(overview.distinctAlternatives, locale)} ${teh(locale, "eh.kpi.partsFoot")}`,
      href: "/spare-parts",
    },
    {
      id: "sales",
      icon: TrendingUp,
      tone: "green" as const,
      label: teh(locale, "eh.kpi.sales"),
      value: egp(overview.revenueEgp),
      footer: `${formatCount(overview.netQty, locale)} ${teh(locale, "eh.kpi.salesFoot")}`,
    },
    {
      id: "reviews",
      icon: ShieldCheck,
      tone: overview.pendingReviews > 0 ? ("orange" as const) : ("green" as const),
      label: teh(locale, "eh.kpi.reviews"),
      value: formatCount(overview.pendingReviews, locale),
      footer: teh(locale, "eh.kpi.reviewsFoot"),
    },
  ];

  return (
    <div className="am-eng-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={teh(locale, "eh.title")}
          subtitle={teh(locale, "eh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Ship className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className={BANNER_GHOST_BUTTON_CLASS}
                aria-label={teh(locale, "eh.import")}
              >
                <Upload className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{teh(locale, "eh.import")}</span>
              </button>
              <button type="button" onClick={openCreate} className={BANNER_BUTTON_CLASS} aria-label={teh(locale, "eh.add")}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{teh(locale, "eh.add")}</span>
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

      {ready && overview.fxIncomplete ? <Notice>{teh(locale, "eh.fxIncomplete")}</Notice> : null}

      <div className="am-eng-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <ManufacturerMixCard mix={overview.manufacturerMix} total={overview.total} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CoverageCard summaries={summaries} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard onAdd={openCreate} />
        </div>
      </div>

      <div className="am-eng-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RegistryCard
            ready={ready}
            engines={engines}
            summaries={summaries}
            itemsById={itemsById}
            period={period}
            onAdd={openCreate}
            onEdit={(e) => openEdit(e)}
            onDelete={setDeleteTarget}
            onToggle={setStatusEngine}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <GapsCard
            uncovered={overview.uncoveredActive}
            atRisk={overview.atRisk}
            onLink={(e) => openEdit(e, 3)}
          />
          <TopEnginesCard summaries={summaries} />
        </div>
      </div>

      {formOpen ? (
        <EngineFormDialog
          key={formKey}
          open={formOpen}
          locale={locale}
          mode={formMode}
          engine={editing}
          initialStep={formStep}
          submitting={formSubmitting}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSubmit}
          onOpenRecord={(id) => {
            setFormOpen(false);
            router.push(marineEngineDetailsHref(id));
          }}
        />
      ) : null}

      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} title={teh(locale, "eh.importTitle")} size="md">
        <p className="text-[13px] text-[var(--am-text-secondary)]">{tc(locale, "engines.importSoon")}</p>
        <div className="mt-4 flex justify-end">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setImportOpen(false)}>
            {tc(locale, "items.form.cancel")}
          </button>
        </div>
      </ModalDialog>

      <EngineStatusDialog
        open={statusEngine != null}
        locale={locale}
        engine={statusEngine}
        nextStatus={statusEngine ? (statusEngine.status === "active" ? "inactive" : "active") : null}
        submitting={statusSubmitting}
        onClose={() => setStatusEngine(null)}
        onConfirm={confirmStatus}
      />

      <EngineDeleteDialog
        open={deleteTarget != null}
        locale={locale}
        engine={deleteTarget}
        submitting={deleteSubmitting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/* ─────────────────────────── shared bits ─────────────────────────── */

function Notice({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]"
    >
      <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
    </p>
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

export function EngineAvatar({ engine, size = "md" }: { engine: MarineEngineRecord; size?: "md" | "lg" }) {
  const active = engine.status === "active";
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
        size === "lg" ? "size-12 rounded-full" : "size-9 rounded-[9px]",
      )}
      aria-hidden
    >
      <Ship className={size === "lg" ? "size-6" : "size-[18px]"} />
      <span
        className={cn(
          "absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full ring-2 ring-[var(--am-surface-raised)]",
          active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]",
        )}
      />
    </span>
  );
}

/** Thin in-stock meter for an engine's compatible-part set. */
function AvailabilityMeter({ summary }: { summary: EngineSummary }) {
  const { locale } = useLocale();
  const total = summary.compatible.length;
  if (total === 0) {
    return <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{teh(locale, "eh.list.noParts")}</span>;
  }
  if (summary.availability.no_ledger === total) {
    return <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tsp(locale, "sp.health.no_ledger")}</span>;
  }
  const pct = summary.availabilityPct ?? 0;
  const tone =
    pct >= 80 ? "var(--am-success-600)" : pct >= 40 ? "var(--am-warning-600)" : "var(--am-danger-600)";
  return (
    <span className="flex min-w-[96px] items-center gap-2">
      <span className="h-1.5 min-w-[40px] flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
        <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 4)}%`, background: tone }} />
      </span>
      <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {summary.inStock}/{total}
      </span>
    </span>
  );
}

/* ─────────────────────────── manufacturer mix ─────────────────────────── */

function ManufacturerMixCard({ mix, total }: { mix: { name: string; count: number }[]; total: number }) {
  const { locale } = useLocale();
  const slices = mix.map((m, i) => ({
    id: m.name,
    name: m.name,
    value: m.count,
    color: MAKER_COLORS[i % MAKER_COLORS.length]!,
  }));
  return (
    <DashboardCard
      title={teh(locale, "eh.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {total === 0 ? (
        <EmptyState icon={PieIcon}>{teh(locale, "eh.mix.empty")}</EmptyState>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span className="tabular-nums">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={teh(locale, "eh.mix.center")}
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

/* ─────────────────────────── coverage ─────────────────────────── */

function CoverageCard({ summaries }: { summaries: readonly EngineSummary[] }) {
  const { locale } = useLocale();
  const rows = [...summaries]
    .filter((s) => s.compatible.length > 0)
    .sort((a, b) => b.compatible.length - a.compatible.length || b.inStock - a.inStock)
    .slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.compatible.length));
  return (
    <DashboardCard
      title={teh(locale, "eh.cov.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <LegendDot color={`color-mix(in srgb, ${AM_CHART_PALETTE.primary} 22%, transparent)`}>
            {teh(locale, "eh.cov.compatible")}
          </LegendDot>
          <LegendDot color={AM_CHART_PALETTE.primary}>{teh(locale, "eh.cov.inStock")}</LegendDot>
        </span>
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={Link2Off}>{teh(locale, "eh.cov.empty")}</EmptyState>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col justify-around gap-2">
          {rows.map((s) => (
            <li key={s.engine.id}>
              <Link
                href={`${marineEngineDetailsHref(s.engine.id)}?tab=parts`}
                className="am-focus-ring group block rounded-[8px] px-1.5 py-1 am-transition-colors hover:bg-[var(--am-surface-page)]"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-[12px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {engineLabel(s.engine)}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-secondary)]">
                    <bdi dir="ltr" className="font-bold text-[var(--am-text-primary)]">
                      {s.inStock}/{s.compatible.length}
                    </bdi>{" "}
                    {teh(locale, "eh.cov.parts")}
                  </span>
                </span>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span
                    className="relative block h-full rounded-full bg-[color-mix(in_srgb,var(--am-chart-primary)_22%,transparent)]"
                    style={{ width: `${(s.compatible.length / max) * 100}%` }}
                  >
                    <span
                      className="absolute inset-y-0 start-0 rounded-full bg-[var(--am-chart-primary)]"
                      style={{ width: `${(s.inStock / s.compatible.length) * 100}%` }}
                    />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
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
    { id: "add", label: teh(locale, "eh.ops.add"), icon: Plus },
    { id: "spares", label: teh(locale, "eh.ops.spares"), icon: Cog, href: "/spare-parts" },
    { id: "xref", label: teh(locale, "eh.ops.xref"), icon: ArrowLeftRight, href: "/cross-reference" },
    { id: "low", label: teh(locale, "eh.ops.lowStock"), icon: PackageX, href: "/low-stock" },
    { id: "sales", label: teh(locale, "eh.ops.sales"), icon: ReceiptText, href: "/sales-invoices" },
    { id: "shipments", label: teh(locale, "eh.ops.shipments"), icon: Ship, href: "/import-shipments" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={teh(locale, "eh.ops.title")}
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

/* ─────────────────────────── registry ─────────────────────────── */

function RegistryCard({
  ready,
  engines,
  summaries,
  itemsById,
  period,
  onAdd,
  onEdit,
  onDelete,
  onToggle,
}: {
  ready: boolean;
  engines: readonly MarineEngineRecord[];
  summaries: readonly EngineSummary[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  period: DateRangeValue;
  onAdd: () => void;
  onEdit: (engine: MarineEngineRecord) => void;
  onDelete: (engine: MarineEngineRecord) => void;
  onToggle: (engine: MarineEngineRecord) => void;
}) {
  const { locale, dir } = useLocale();
  const [draft, setDraft] = useState("");
  const [filters, setFilters] = useState<EngineFilters>(DEFAULT_ENGINE_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) => (prev.query === draft ? prev : { ...prev, query: draft }));
      setPage(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [draft]);

  const summaryById = useMemo(() => new Map(summaries.map((s) => [s.engine.id, s] as const)), [summaries]);
  const linkedEngineIds = useMemo(
    () => new Set(summaries.filter((s) => s.compatible.length > 0).map((s) => s.engine.id)),
    [summaries],
  );
  const extraSearchByEngineId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const engine of engines) {
      const item = engine.itemId ? itemsById.get(engine.itemId) : undefined;
      if (item) map.set(engine.id, [item.itemCode, item.nameEn, item.nameAr, item.partNumber ?? "", item.oemNumber ?? ""]);
    }
    return map;
  }, [engines, itemsById]);

  const scoped = useMemo(() => (ready ? engines : []), [ready, engines]);
  // Registry is the full engine list; the banner period scopes sales figures only.
  const filtered = useMemo(
    () => filterEngines(scoped, filters, null, { linkedEngineIds, extraSearchByEngineId }),
    [scoped, filters, linkedEngineIds, extraSearchByEngineId],
  );
  const makerCounts = useMemo(() => {
    const base = filterEngines(scoped, { ...filters, manufacturer: "" }, null, { linkedEngineIds, extraSearchByEngineId });
    const counts = new Map<string, number>([["", base.length]]);
    for (const e of base) counts.set(e.manufacturer, (counts.get(e.manufacturer) ?? 0) + 1);
    return counts;
  }, [scoped, filters, linkedEngineIds, extraSearchByEngineId]);
  const manufacturers = useMemo(
    () => [...new Set(scoped.map((e) => e.manufacturer).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [scoped],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const activeCount = countActiveEngineFilters(filters, false);
  const all = teh(locale, "eh.list.all");

  function patch(partial: Partial<EngineFilters>) {
    setFilters((prev) => ({ ...prev, ...partial }));
    setPage(1);
  }

  function reset() {
    setDraft("");
    setFilters(DEFAULT_ENGINE_FILTERS);
    setPage(1);
  }

  function getExportModel(): DocumentExportModel | null {
    if (filtered.length === 0) return null;
    const from = isoDateString(period.start);
    const to = isoDateString(period.end);
    return {
      documentId: `MARINE-ENGINES-${to}`,
      title: teh(locale, "eh.title"),
      subtitle: `${teh(locale, "eh.list.sales")}: ${from} — ${to}`,
      kindLabel: teh(locale, "eh.export.kind"),
      locale,
      meta: [{ label: teh(locale, "eh.export.count"), value: formatCount(filtered.length, locale) }],
      columns: [
        { key: "manufacturer", label: teh(locale, "eh.list.manufacturer") },
        { key: "model", label: teh(locale, "eh.profile.model") },
        { key: "serial", label: teh(locale, "eh.list.serial") },
        { key: "year", label: teh(locale, "eh.list.year"), align: "end" },
        { key: "hp", label: teh(locale, "eh.list.hp"), align: "end" },
        { key: "kw", label: teh(locale, "eh.export.kw"), align: "end" },
        { key: "origin", label: teh(locale, "eh.list.origin") },
        { key: "parts", label: teh(locale, "eh.list.parts"), align: "end" },
        { key: "alts", label: teh(locale, "eh.alts.title"), align: "end" },
        { key: "inStock", label: teh(locale, "eh.cov.inStock"), align: "end" },
        { key: "sales", label: teh(locale, "eh.list.sales"), align: "end" },
        { key: "status", label: teh(locale, "eh.list.status") },
      ],
      rows: filtered.map((e) => {
        const s = summaryById.get(e.id);
        return {
          cells: {
            manufacturer: e.manufacturer,
            model: e.model,
            serial: e.serialNumber,
            year: e.year,
            hp: e.horsepower,
            kw: hpToKw(e.horsepower),
            origin: getCountryLabel(e.countryCode, locale) || e.countryOfOrigin,
            parts: s?.compatible.length ?? 0,
            alts: s?.alternatives.length ?? 0,
            inStock: s?.inStock ?? 0,
            sales: s?.sales.revenueEgp ?? 0,
            status: tc(locale, `items.status.${e.status}` as CatalogKey),
          },
        };
      }),
      notes: teh(locale, "eh.sharedNote"),
      fileStem: `marine-engines-${to}`,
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
          placeholder={teh(locale, "eh.list.search")}
          aria-label={teh(locale, "eh.list.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[16rem]"
        />
      </div>
      <button
        type="button"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
        aria-controls="engine-filters"
        className={cn(
          "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[7px] border px-2.5 text-[12px] font-bold am-transition-colors",
          filtersOpen || activeCount > 0
            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
        )}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden />
        {teh(locale, "eh.list.filters")}
        {activeCount > 0 ? (
          <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] px-1 text-[10px] text-white">
            {activeCount}
          </span>
        ) : null}
      </button>
      <DocumentExportMenu getModel={getExportModel} disabled={filtered.length === 0} compact align="end" />
    </div>
  );

  const th =
    "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";

  return (
    <div id="engine-registry" className="flex h-full min-h-0 scroll-mt-4 flex-col">
      <DashboardCard
        title={teh(locale, "eh.list.title")}
        icon={<Ship className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        {filtersOpen ? (
          <div
            id="engine-filters"
            className="grid gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] px-3.5 py-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6"
          >
            <Field label={teh(locale, "eh.list.origin")}>
              <WorldCountrySelect
                value={filters.countryCode}
                locale={locale}
                label={teh(locale, "eh.list.origin")}
                allowEmpty
                emptyLabel={all}
                searchPlaceholder={tc(locale, "items.form.originSearch")}
                onChange={(code) => patch({ countryCode: code })}
              />
            </Field>
            <Field label={teh(locale, "eh.list.yearRange")}>
              <span className="grid grid-cols-2 gap-1.5">
                <input
                  className={inputClass}
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={teh(locale, "eh.list.from")}
                  aria-label={`${teh(locale, "eh.list.yearRange")} ${teh(locale, "eh.list.from")}`}
                  value={filters.yearMin}
                  onChange={(e) => patch({ yearMin: e.target.value })}
                />
                <input
                  className={inputClass}
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={teh(locale, "eh.list.to")}
                  aria-label={`${teh(locale, "eh.list.yearRange")} ${teh(locale, "eh.list.to")}`}
                  value={filters.yearMax}
                  onChange={(e) => patch({ yearMax: e.target.value })}
                />
              </span>
            </Field>
            <Field label={teh(locale, "eh.list.hpRange")}>
              <span className="grid grid-cols-2 gap-1.5">
                <input
                  className={inputClass}
                  inputMode="decimal"
                  dir="ltr"
                  placeholder={teh(locale, "eh.list.from")}
                  aria-label={`${teh(locale, "eh.list.hpRange")} ${teh(locale, "eh.list.from")}`}
                  value={filters.hpMin}
                  onChange={(e) => patch({ hpMin: e.target.value })}
                />
                <input
                  className={inputClass}
                  inputMode="decimal"
                  dir="ltr"
                  placeholder={teh(locale, "eh.list.to")}
                  aria-label={`${teh(locale, "eh.list.hpRange")} ${teh(locale, "eh.list.to")}`}
                  value={filters.hpMax}
                  onChange={(e) => patch({ hpMax: e.target.value })}
                />
              </span>
            </Field>
            <Field label={teh(locale, "eh.list.status")}>
              <SearchableEntitySelect
                label={teh(locale, "eh.list.status")}
                value={filters.status}
                onChange={(id) => patch({ status: id as EngineFilters["status"] })}
                options={[
                  { id: "", label: all },
                  { id: "active", label: tc(locale, "items.status.active") },
                  { id: "inactive", label: tc(locale, "items.status.inactive") },
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={teh(locale, "eh.list.link")}>
              <SearchableEntitySelect
                label={teh(locale, "eh.list.link")}
                value={filters.linkStatus}
                onChange={(id) => patch({ linkStatus: id as EngineFilters["linkStatus"] })}
                options={[
                  { id: "", label: all },
                  { id: "linked", label: teh(locale, "eh.list.linked") },
                  { id: "unlinked", label: teh(locale, "eh.list.unlinked") },
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={teh(locale, "eh.list.sort")}>
              <SearchableEntitySelect
                label={teh(locale, "eh.list.sort")}
                value={filters.sort}
                onChange={(id) => patch({ sort: id as EngineSortId })}
                options={SORTS.map((id) => ({ id, label: tc(locale, `engines.sort.${id}` as CatalogKey) }))}
              />
            </Field>
          </div>
        ) : null}

        <div className="flex items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
          <div
            role="tablist"
            aria-label={teh(locale, "eh.list.manufacturer")}
            className="-my-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 [scrollbar-width:thin]"
          >
            <MakerChip
              selected={!filters.manufacturer}
              label={teh(locale, "eh.list.allMakers")}
              count={makerCounts.get("") ?? 0}
              onClick={() => patch({ manufacturer: "" })}
            />
            {manufacturers.map((m) => (
              <MakerChip
                key={m}
                selected={filters.manufacturer === m}
                label={m}
                count={makerCounts.get(m) ?? 0}
                onClick={() => patch({ manufacturer: m })}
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
              {teh(locale, "eh.list.reset")}
            </button>
          ) : null}
        </div>

        {ready && engines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
              <Ship className="size-6" aria-hidden />
            </span>
            <p className="text-[13px] font-medium text-[var(--am-text-secondary)]">{teh(locale, "eh.list.empty")}</p>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {teh(locale, "eh.add")}
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="flex-1 px-4 py-12 text-center text-[13px] text-[var(--am-text-secondary)]">
            {ready ? teh(locale, "eh.list.noMatch") : "…"}
          </p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[860px] text-[12.5px]">
                <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                  <tr>
                    <th className={th}>{teh(locale, "eh.list.engine")}</th>
                    <th className={th}>{teh(locale, "eh.list.serial")}</th>
                    <th className={cn(th, "text-end")}>{teh(locale, "eh.list.year")}</th>
                    <th className={cn(th, "text-end")}>{teh(locale, "eh.list.hp")}</th>
                    <th className={th}>{teh(locale, "eh.list.origin")}</th>
                    <th className={cn(th, "min-w-[130px]")}>{teh(locale, "eh.list.availability")}</th>
                    <th className={cn(th, "text-end")}>{teh(locale, "eh.list.sales")}</th>
                    <th className={th}>{teh(locale, "eh.list.status")}</th>
                    <th className={cn(th, "w-[104px] text-center")}>
                      <span className="sr-only">{teh(locale, "eh.list.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((engine) => {
                    const s = summaryById.get(engine.id);
                    const label = engineLabel(engine);
                    return (
                      <RecordTableRow key={engine.id}>
                        <td className="relative px-3 py-2">
                          <StretchedRecordLink href={marineEngineDetailsHref(engine.id)} label={`${label} — ${engine.serialNumber}`}>
                            <span className="flex min-w-0 items-center gap-2.5">
                              <EngineAvatar engine={engine} />
                              <span className="min-w-0">
                                <span className="block max-w-[14rem] truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                  {engine.model}
                                </span>
                                <span className="block text-[11px] text-[var(--am-text-muted)]">{engine.manufacturer}</span>
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-2.5 py-2 font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                          {engine.serialNumber}
                        </td>
                        <td className="px-2.5 py-2 text-end tabular-nums" dir="ltr">
                          {engine.year}
                        </td>
                        <td className="px-2.5 py-2 text-end tabular-nums whitespace-nowrap" dir="ltr">
                          <span className="block font-semibold text-[var(--am-text-primary)]">{formatCount(engine.horsepower, locale)}</span>
                          <span className="block text-[10.5px] text-[var(--am-text-muted)]">{hpToKw(engine.horsepower)} kW</span>
                        </td>
                        <td className="px-2.5 py-2">
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <ItemCountryFlag code={engine.countryCode} className="h-3 w-[18px] shrink-0 rounded-[2px]" />
                            {getCountryLabel(engine.countryCode, locale) || engine.countryOfOrigin}
                          </span>
                        </td>
                        <td className="px-2.5 py-2">{s ? <AvailabilityMeter summary={s} /> : null}</td>
                        <td className="px-2.5 py-2 text-end tabular-nums whitespace-nowrap" dir="ltr">
                          <span className="block font-semibold text-[var(--am-text-primary)]">
                            {formatEgp(s?.sales.revenueEgp ?? 0, locale)}
                          </span>
                          <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                            {formatCount(s?.sales.netQty ?? 0, locale)} {teh(locale, "eh.top.units")}
                          </span>
                        </td>
                        <td className="px-2.5 py-2">
                          <StatusBadge
                            label={tc(locale, `items.status.${engine.status}` as CatalogKey)}
                            tone={engine.status === "active" ? "approved" : "pending"}
                          />
                        </td>
                        <td className="relative z-[2] px-1.5 py-2" data-row-ignore>
                          <RowActions
                            engine={engine}
                            onToggle={() => onToggle(engine)}
                            onEdit={() => onEdit(engine)}
                            onDelete={() => onDelete(engine)}
                          />
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((engine) => {
                const s = summaryById.get(engine.id);
                const label = engineLabel(engine);
                return (
                  <li key={engine.id} className="relative">
                    <div className="absolute end-2 top-2 z-[2]">
                      <RowActions
                        engine={engine}
                        onToggle={() => onToggle(engine)}
                        onEdit={() => onEdit(engine)}
                        onDelete={() => onDelete(engine)}
                      />
                    </div>
                    <RecordCardLink
                      href={marineEngineDetailsHref(engine.id)}
                      label={`${label} — ${engine.serialNumber}`}
                      className="px-3.5 py-3 pe-28"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <EngineAvatar engine={engine} />
                        <span className="min-w-0">
                          <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {label}
                          </span>
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {engine.serialNumber}
                          </span>
                        </span>
                      </div>
                      <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                        <div className="min-w-0">
                          <dt className="text-[var(--am-text-muted)]">{teh(locale, "eh.list.hp")}</dt>
                          <dd className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatCount(engine.horsepower, locale)}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[var(--am-text-muted)]">{teh(locale, "eh.list.year")}</dt>
                          <dd className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {engine.year}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[var(--am-text-muted)]">{teh(locale, "eh.list.parts")}</dt>
                          <dd className="font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                            {s ? `${s.inStock}/${s.compatible.length}` : "—"}
                          </dd>
                        </div>
                      </dl>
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
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className="grid min-w-0 gap-1 text-[11.5px]">
      <span id={labelId} className="font-semibold text-[var(--am-text-secondary)]">{label}</span>
      {children}
    </div>
  );
}

function MakerChip({
  selected,
  label,
  count,
  onClick,
}: {
  selected: boolean;
  label: string;
  count: number;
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
      <Factory className="size-3.5 shrink-0" aria-hidden />
      <span className="whitespace-nowrap">{label}</span>
      <span className={cn("tabular-nums", selected ? "text-white/80" : "text-[var(--am-text-muted)]")}>{count}</span>
    </button>
  );
}

function RowActions({
  engine,
  onToggle,
  onEdit,
  onDelete,
}: {
  engine: MarineEngineRecord;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { locale } = useLocale();
  const name = engineLabel(engine);
  const btn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors";
  const toggleLabel = tc(locale, engine.status === "active" ? "engines.deactivate" : "engines.activate");
  return (
    <div className="flex items-center justify-center gap-0.5">
      <button
        type="button"
        onClick={onToggle}
        aria-label={`${toggleLabel} ${name}`}
        title={toggleLabel}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Power className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`${teh(locale, "eh.list.edit")} ${name}`}
        title={teh(locale, "eh.list.edit")}
        className={cn(btn, "hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]")}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`${teh(locale, "eh.list.delete")} ${name}`}
        title={teh(locale, "eh.list.delete")}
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

const GAP_ACTION_CLASS =
  "am-focus-ring inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] am-transition-colors hover:border-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]";

function GapsCard({
  uncovered,
  atRisk,
  onLink,
}: {
  uncovered: readonly EngineSummary[];
  atRisk: readonly EngineSummary[];
  onLink: (engine: MarineEngineRecord) => void;
}) {
  const { locale } = useLocale();
  const rows = [
    ...uncovered.map((s) => ({ s, kind: "none" as const })),
    ...atRisk.map((s) => ({ s, kind: "risk" as const })),
  ];
  return (
    <DashboardCard
      title={teh(locale, "eh.gaps.title")}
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
        <EmptyState icon={ShieldCheck} tone="success">
          {teh(locale, "eh.gaps.empty")}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.slice(0, 6).map(({ s, kind }) => (
            <li key={s.engine.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
              <span
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                  kind === "none"
                    ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
                    : "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
                )}
                aria-hidden
              >
                {kind === "none" ? <Link2Off className="size-[18px]" /> : <PackageX className="size-[18px]" />}
              </span>
              <Link
                href={marineEngineDetailsHref(s.engine.id)}
                className="am-focus-ring min-w-0 flex-1 rounded-[4px] hover:underline"
              >
                <span className="block break-words text-[12.5px] font-bold leading-snug text-[var(--am-text-primary)]" dir="ltr">
                  {engineLabel(s.engine)}
                </span>
                <span className="block text-[11px] text-[var(--am-text-muted)]">
                  {teh(locale, kind === "none" ? "eh.gaps.noParts" : "eh.gaps.atRisk")}
                </span>
              </Link>
              {kind === "none" ? (
                <button
                  type="button"
                  onClick={() => onLink(s.engine)}
                  aria-label={`${teh(locale, "eh.gaps.link")} — ${engineLabel(s.engine)}`}
                  title={teh(locale, "eh.gaps.link")}
                  className={GAP_ACTION_CLASS}
                >
                  <Link2 className="size-4" aria-hidden />
                </button>
              ) : (
                <Link
                  href={`${marineEngineDetailsHref(s.engine.id)}?tab=parts`}
                  aria-label={`${teh(locale, "eh.tab.parts")} — ${engineLabel(s.engine)}`}
                  title={teh(locale, "eh.tab.parts")}
                  className={GAP_ACTION_CLASS}
                >
                  <Gauge className="size-4" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function TopEnginesCard({ summaries }: { summaries: readonly EngineSummary[] }) {
  const { locale } = useLocale();
  const rows = summaries
    .filter((s) => s.sales.revenueEgp > 0)
    .sort((a, b) => b.sales.revenueEgp - a.sales.revenueEgp)
    .slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => r.sales.revenueEgp));
  return (
    <DashboardCard
      title={teh(locale, "eh.top.title")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={TrendingUp}>{teh(locale, "eh.top.empty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((s, i) => (
            <li key={s.engine.id}>
              <RecordCardLink
                href={`${marineEngineDetailsHref(s.engine.id)}?tab=sales`}
                label={engineLabel(s.engine)}
                className="block px-3.5 py-2.5"
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {engineLabel(s.engine)}
                  </span>
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatEgp(s.sales.revenueEgp, locale)}
                  </span>
                </span>
                <span className="mt-1.5 flex items-center gap-2 ps-8">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                    <span
                      className="block h-full rounded-full bg-[var(--am-blue-700)]"
                      style={{ width: `${Math.max(4, (s.sales.revenueEgp / max) * 100)}%` }}
                    />
                  </span>
                  <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--am-text-muted)]">
                    <bdi dir="ltr">{formatCount(s.sales.netQty, locale)}</bdi> {teh(locale, "eh.top.units")}
                  </span>
                </span>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto border-t border-[var(--am-border-default)] px-3.5 py-2 text-[11px] text-[var(--am-text-muted)]">
        {teh(locale, "eh.sharedNote")}
      </p>
    </DashboardCard>
  );
}
