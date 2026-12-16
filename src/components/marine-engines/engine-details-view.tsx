"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CalendarClock,
  Check,
  Copy,
  Cog,
  FileText,
  FolderOpen,
  Gauge,
  GitCompareArrows,
  HandCoins,
  LayoutDashboard,
  Layers,
  Link2,
  Link2Off,
  ListChecks,
  MoreHorizontal,
  Package,
  PieChart as PieIcon,
  Pencil,
  Power,
  ReceiptText,
  Ship,
  StickyNote,
  Trash2,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { ItemDocumentsPanel } from "@/components/items/item-documents-panel";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { EngineCompatibilityReviewPanel } from "@/components/marine-engines/engine-compatibility-panel";
import { EngineDeleteDialog } from "@/components/marine-engines/engine-delete-dialog";
import { EngineAvatar } from "@/components/marine-engines/engines-directory";
import { EngineFormDialog, type EngineFormSubmitPayload } from "@/components/marine-engines/engine-form-dialog";
import { EngineStatusDialog } from "@/components/marine-engines/engine-status-dialog";
import { PartThumb, SPARE_HEALTH_COLORS, StockMeter } from "@/components/spare-parts/spare-part-visuals";
import { DropdownPanel } from "@/components/ui/dropdown-panel";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { teh, type EngineHubKey } from "@/i18n/engine-hub";
import { tsp } from "@/i18n/spare-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import type { DateRangeValue } from "@/lib/date-range";
import { useEngineCompatibilityLinks } from "@/lib/engine-compatibility-store";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatEgp, formatEgpCompact, formatIsoDate, formatShare } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import {
  ENGINE_AVAILABILITY_ORDER,
  buildEngineSummaries,
  engineAgeYears,
  engineLabel,
  engineSalesTrend,
  hpToKw,
  modelPartsForEngine,
  salesDocumentsOf,
  type EngineAlternative,
  type EngineSalesDocumentRow,
  type EngineSummary,
  type ModelParts,
} from "@/lib/marine-engines/engines-overview";
import {
  appendMarineEngineLinkActivity,
  deactivateMarineEngine,
  getLastEnginePersistError,
  setMarineEngineStatus,
  updateMarineEngine,
  useMarineEngines,
  useMarineEnginesHydrated,
} from "@/lib/marine-engines-store";
import {
  itemDetailsHref,
  marineEngineDetailsHref,
  salesInvoiceDetailsHref,
  salesReturnsHref,
  sparePartDetailsHref,
} from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import {
  buildSpareSalesPerformance,
  classifySpareStock,
  monthsInRange,
  spareSalesTotals,
  type SpareSalesRow,
} from "@/lib/spare-parts-overview";
import { deleteMarineEngineAndUnlink, syncEngineCompatibleSpares, useSpareParts, useSparePartsHydrated } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { getCountryLabel } from "@/lib/world-countries";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, MarineEngineRecord, MarineEngineStatusId, SparePartRecord } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

/* ─────────────────────────── tabs ─────────────────────────── */

type DetailTab = "overview" | "parts" | "alternatives" | "model" | "sales" | "documents" | "activity";

const TABS: { id: DetailTab; label: EngineHubKey; icon: LucideIcon }[] = [
  { id: "overview", label: "eh.tab.overview", icon: LayoutDashboard },
  { id: "parts", label: "eh.tab.parts", icon: Link2 },
  { id: "alternatives", label: "eh.tab.alternatives", icon: GitCompareArrows },
  { id: "model", label: "eh.tab.model", icon: Layers },
  { id: "sales", label: "eh.tab.sales", icon: TrendingUp },
  { id: "documents", label: "eh.tab.documents", icon: FolderOpen },
  { id: "activity", label: "eh.tab.activity", icon: Activity },
];

const TAB_IDS = TABS.map((t) => t.id) as string[];

function parseTab(raw: string | null): DetailTab {
  return raw && TAB_IDS.includes(raw) ? (raw as DetailTab) : "overview";
}

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

const TH =
  "px-2.5 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

function partName(part: SparePartRecord, item: CatalogItem | undefined, locale: Locale) {
  if (locale === "ar") return item?.nameAr?.trim() || item?.nameEn?.trim() || part.partNumber;
  return item?.nameEn?.trim() || item?.nameAr?.trim() || part.partNumber;
}

function monthLabel(month: string, locale: Locale) {
  const [y, m] = month.split("-").map(Number);
  return dateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { month: "short", numberingSystem: "latn" }).format(
    new Date(y!, (m ?? 1) - 1, 1),
  );
}

/** Trailing 12 calendar months ending today (fixed window — no date filter on record pages). */
function trailingYear(): DateRangeValue {
  const end = new Date();
  return { start: new Date(end.getFullYear(), end.getMonth() - 11, 1), end, preset: "custom" } as DateRangeValue;
}

type OnHand = (item: CatalogItem | undefined) => { qty: number; source: "ledger" | "catalog-demo" };

/* ─────────────────────────── page ─────────────────────────── */

export function EngineDetailsView({ engineId }: { engineId: string }) {
  return (
    <ToastProvider>
      <EngineRecord engineId={engineId} />
    </ToastProvider>
  );
}

function EngineRecord({ engineId }: { engineId: string }) {
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const mounted = useClientMounted();

  const engines = useMarineEngines();
  const enginesHydrated = useMarineEnginesHydrated();
  const spareParts = useSpareParts();
  const spareHydrated = useSparePartsHydrated();
  const items = useItems();
  const itemsHydrated = useItemsHydrated();
  const balances = useWarehouseStock();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const compatLinks = useEngineCompatibilityLinks();
  const rates = useExchangeRates();

  const canSeeProfit = mounted ? canViewCostClass("profitability") : true;
  const ready = mounted && enginesHydrated && spareHydrated && itemsHydrated;
  const tab = parseTab(searchParams.get("tab"));

  const [formOpen, setFormOpen] = useState(false);
  const [formStep, setFormStep] = useState<1 | 3>(1);
  const [formKey, setFormKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsId = useId();

  useEffect(() => {
    if (!actionsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setActionsOpen(false);
    const onPointer = (e: MouseEvent) => {
      if (!actionsRef.current?.contains(e.target as Node)) setActionsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [actionsOpen]);

  const rateAsOf = useMemo(() => {
    const sorted = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
    return (iso: string) => sorted.find((r) => r.effectiveDate <= iso)?.egpPerUsd ?? null;
  }, [rates]);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const engine = ready ? engines.find((e) => e.id === engineId) : undefined;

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
  const onHandOf: OnHand = (item) => (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" };

  const compatible = useMemo(
    () => (engine ? spareParts.filter((p) => p.compatibleEngineIds.includes(engine.id)) : []),
    [engine, spareParts],
  );
  // Trailing-year rows drive KPIs + trend; all-time rows drive the document list.
  const salesYear = useMemo(
    () =>
      engine
        ? buildSpareSalesPerformance({ parts: compatible, itemsById, invoices, returns, range: trailingYear(), rateAsOf })
        : [],
    [engine, compatible, itemsById, invoices, returns, rateAsOf],
  );
  const salesAll = useMemo(
    () =>
      engine ? buildSpareSalesPerformance({ parts: compatible, itemsById, invoices, returns, range: null, rateAsOf }) : [],
    [engine, compatible, itemsById, invoices, returns, rateAsOf],
  );
  const summary = useMemo<EngineSummary | null>(() => {
    if (!engine) return null;
    return (
      buildEngineSummaries({
        engines: [engine],
        spareParts,
        itemsById,
        onHandOf: (item) => (item && onHand.get(item.id)) || { qty: 0, source: "catalog-demo" },
        salesRows: salesYear,
        compatibilityLinks: compatLinks,
      })[0] ?? null
    );
  }, [engine, spareParts, itemsById, onHand, salesYear, compatLinks]);
  const modelParts = useMemo(
    () => (engine ? modelPartsForEngine(engine, engines, spareParts) : null),
    [engine, engines, spareParts],
  );

  if (!ready) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <p className="text-[13px] text-[var(--am-text-secondary)]">{teh(locale, "eh.rec.loading")}</p>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!engine || !summary || !modelParts) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <Ship className="size-8 text-[var(--am-text-secondary)]" aria-hidden />
          <p className="text-[14px] font-semibold">{teh(locale, "eh.rec.notFound")}</p>
          <Link href="/marine-engines" className="am-btn am-btn--secondary am-focus-ring">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {teh(locale, "eh.rec.back")}
          </Link>
        </PageSurface>
      </PageFrame>
    );
  }

  const current: MarineEngineRecord = engine;
  const item = current.itemId ? itemsById.get(current.itemId) : undefined;
  const originLabel = getCountryLabel(current.countryCode, locale) || current.countryOfOrigin;
  const verified = compatLinks.filter((l) => l.engineId === current.id && l.status === "verified").length;
  const yearTotals = spareSalesTotals(salesYear);
  const age = engineAgeYears(current.year);
  const nextStatus: MarineEngineStatusId = current.status === "active" ? "inactive" : "active";

  function setTab(next: DetailTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "overview") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }

  function openForm(step: 1 | 3) {
    setFormStep(step);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  async function handleSubmit(payload: EngineFormSubmitPayload) {
    setSubmitting(true);
    try {
      const updated = updateMarineEngine(current.id, payload.values);
      if (!updated || getLastEnginePersistError()) {
        throw new Error(`persist-failed:${getLastEnginePersistError() ?? "unknown"}`);
      }
      const sync = syncEngineCompatibleSpares(current.id, payload.linkedSpareIds);
      if (sync.changed > 0) return appendMarineEngineLinkActivity(current.id, sync.linked) ?? updated;
      return updated;
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code !== "duplicate-serial" && !code.startsWith("persist-failed")) {
        toast.push(tc(locale, "engines.form.saveFailed"), "error");
      }
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  function confirmStatus() {
    setStatusSubmitting(true);
    try {
      if (nextStatus === "inactive") {
        deactivateMarineEngine(current.id);
        toast.push(tc(locale, "engines.deactivateSuccess"));
      } else {
        setMarineEngineStatus(current.id, "active");
        toast.push(tc(locale, "engines.activateSuccess"));
      }
      setStatusOpen(false);
    } catch {
      toast.push(tc(locale, "engines.form.saveFailed"), "error");
    } finally {
      setStatusSubmitting(false);
    }
  }

  function confirmDelete() {
    setDeleteSubmitting(true);
    try {
      deleteMarineEngineAndUnlink(current.id);
      if (getLastEnginePersistError()) {
        toast.push(tc(locale, "engines.form.saveFailed"), "error");
        return;
      }
      toast.push(tc(locale, "engines.deleteSuccess"));
      setDeleteOpen(false);
      router.push("/marine-engines");
    } catch {
      toast.push(tc(locale, "engines.form.saveFailed"), "error");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  async function copySerial() {
    try {
      await navigator.clipboard.writeText(current.serialNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.push(tc(locale, "spare.copied"));
    } catch {
      /* clipboard may be denied */
    }
  }

  const pct = summary.availabilityPct;
  const kpis = [
    {
      id: "power",
      icon: Gauge,
      tone: "blue" as const,
      label: teh(locale, "eh.rec.kpi.power"),
      value: `${formatCount(current.horsepower, locale)} HP`,
      footer: <bdi dir="ltr">{hpToKw(current.horsepower)} kW</bdi>,
    },
    {
      id: "year",
      icon: CalendarClock,
      tone: "purple" as const,
      label: teh(locale, "eh.rec.kpi.year"),
      value: String(current.year),
      footer: age == null ? undefined : `${formatCount(age, locale)} ${teh(locale, "eh.rec.kpi.yearFoot")}`,
    },
    {
      id: "parts",
      icon: Link2,
      tone: summary.compatible.length > 0 ? ("blue" as const) : ("orange" as const),
      label: teh(locale, "eh.rec.kpi.parts"),
      value: formatCount(summary.compatible.length, locale),
      footer: `${formatCount(verified, locale)} ${teh(locale, "eh.rec.kpi.partsFoot")}`,
    },
    {
      id: "alts",
      icon: GitCompareArrows,
      tone: "purple" as const,
      label: teh(locale, "eh.rec.kpi.alts"),
      value: formatCount(summary.alternatives.length, locale),
      footer: teh(locale, "eh.rec.kpi.altsFoot"),
    },
    {
      id: "availability",
      icon: Package,
      tone: pct == null ? ("orange" as const) : pct >= 80 ? ("green" as const) : pct >= 40 ? ("orange" as const) : ("red" as const),
      label: teh(locale, "eh.rec.kpi.availability"),
      value: pct == null ? "—" : formatShare(pct, locale),
      footer: (
        <span>
          <bdi dir="ltr">
            {summary.inStock}/{summary.compatible.length}
          </bdi>{" "}
          {teh(locale, "eh.rec.kpi.availabilityFoot")}
        </span>
      ),
    },
    {
      id: "sales",
      icon: TrendingUp,
      tone: "green" as const,
      label: teh(locale, "eh.rec.kpi.sales"),
      value: formatEgp(yearTotals.revenueEgp, locale),
      footer: `${formatCount(yearTotals.qtySold, locale)} ${teh(locale, "eh.rec.kpi.salesFoot")}`,
    },
  ];

  const menuItem =
    "flex w-full items-center gap-2 px-3 py-2 text-start text-[12.5px] font-medium hover:bg-[var(--am-surface-page)]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-eng-record flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/marine-engines"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {teh(locale, "eh.rec.back")}
              </Link>
            }
            title={<span dir="ltr">{engineLabel(current)}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <button
                  type="button"
                  onClick={() => void copySerial()}
                  title={teh(locale, "eh.rec.copy")}
                  className="am-focus-ring inline-flex items-center gap-1.5 rounded-[6px] bg-white/12 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <span className="text-white/70">S/N</span>
                  <span className="font-mono" dir="ltr">
                    {current.serialNumber}
                  </span>
                  {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3 opacity-80" aria-hidden />}
                </button>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    current.status === "active" ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span
                    className={cn("size-1.5 rounded-full", current.status === "active" ? "bg-emerald-300" : "bg-white/60")}
                    aria-hidden
                  />
                  {tc(locale, `items.status.${current.status}` as CatalogKey)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-white/85">
                  <ItemCountryFlag code={current.countryCode} className="h-3 w-[18px] rounded-[2px]" />
                  {originLabel}
                </span>
                <span className="text-white/80" dir="ltr">
                  {current.year} · {formatCount(current.horsepower, locale)} HP
                </span>
              </span>
            }
            leading={<span className="block rounded-full ring-2 ring-white/30"><EngineAvatar engine={current} size="lg" /></span>}
            actions={
              <>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => openForm(3)}
                  aria-label={teh(locale, "eh.rec.linkParts")}
                  title={teh(locale, "eh.rec.linkParts")}
                >
                  <Link2 className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{teh(locale, "eh.rec.linkParts")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_BUTTON_CLASS}
                  onClick={() => openForm(1)}
                  aria-label={teh(locale, "eh.rec.edit")}
                  title={teh(locale, "eh.rec.edit")}
                >
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="max-sm:sr-only">{teh(locale, "eh.rec.edit")}</span>
                </button>
                <div ref={actionsRef} className="relative">
                  <button
                    type="button"
                    className={cn(BANNER_GHOST_BUTTON_CLASS, "px-2")}
                    aria-label={teh(locale, "eh.rec.more")}
                    aria-haspopup="menu"
                    aria-expanded={actionsOpen}
                    aria-controls={actionsId}
                    onClick={() => setActionsOpen((v) => !v)}
                  >
                    <MoreHorizontal className="size-4" aria-hidden />
                  </button>
                  {actionsOpen ? (
                    <DropdownPanel id={actionsId} role="menu" className="min-w-[13rem]">
                      <button
                        type="button"
                        role="menuitem"
                        className={menuItem}
                        onClick={() => {
                          setActionsOpen(false);
                          setStatusOpen(true);
                        }}
                      >
                        <Power className="size-3.5" aria-hidden />
                        {tc(locale, nextStatus === "active" ? "engines.activate" : "engines.deactivate")}
                      </button>
                      {item ? (
                        <Link
                          href={itemDetailsHref(item.itemCode)}
                          role="menuitem"
                          className={menuItem}
                          onClick={() => setActionsOpen(false)}
                        >
                          <Package className="size-3.5" aria-hidden />
                          {teh(locale, "eh.rec.openItem")}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        role="menuitem"
                        className={menuItem}
                        onClick={() => {
                          setActionsOpen(false);
                          setTab("documents");
                        }}
                      >
                        <FileText className="size-3.5" aria-hidden />
                        {teh(locale, "eh.tab.documents")}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className={cn(menuItem, "border-t border-[var(--am-border-default)] text-[var(--am-danger-600)]")}
                        onClick={() => {
                          setActionsOpen(false);
                          setDeleteOpen(true);
                        }}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        {tc(locale, "engines.delete")}
                      </button>
                    </DropdownPanel>
                  ) : null}
                </div>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <nav
          role="tablist"
          aria-label={engineLabel(current)}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const count =
              t.id === "parts"
                ? summary.compatible.length
                : t.id === "alternatives"
                  ? summary.alternatives.length
                  : t.id === "model"
                    ? modelParts.gapCount
                    : null;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  active
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t.id)}
              >
                <Icon className="size-3.5" aria-hidden />
                {teh(locale, t.label)}
                {count != null && count > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[10px] font-bold",
                      active
                        ? "bg-white/20 text-white"
                        : t.id === "model"
                          ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
                          : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div role="tabpanel" className="relative z-[1] flex min-w-0 flex-col gap-3">
          {tab === "overview" ? (
            <OverviewTab
              engine={current}
              item={item}
              originLabel={originLabel}
              summary={summary}
              itemsById={itemsById}
              salesAll={salesAll}
              onOpenSales={() => setTab("sales")}
              onOpenParts={() => setTab("parts")}
              onLink={() => openForm(3)}
            />
          ) : null}
          {tab === "parts" ? (
            <>
              <PartsCard parts={summary.compatible} itemsById={itemsById} onHandOf={onHandOf} salesRows={salesYear} onLink={() => openForm(3)} />
              <EngineCompatibilityReviewPanel engineId={current.id} locale={locale} />
            </>
          ) : null}
          {tab === "alternatives" ? (
            <AlternativesCard rows={summary.alternatives} itemsById={itemsById} onHandOf={onHandOf} spareParts={spareParts} />
          ) : null}
          {tab === "model" ? (
            <ModelCard engine={current} model={modelParts} itemsById={itemsById} onHandOf={onHandOf} onLink={() => openForm(3)} />
          ) : null}
          {tab === "sales" ? (
            <SalesTab compatible={summary.compatible} salesYear={salesYear} salesAll={salesAll} itemsById={itemsById} canSeeProfit={canSeeProfit} />
          ) : null}
          {tab === "documents" ? <DocumentsCard item={item} onEdit={() => openForm(1)} /> : null}
          {tab === "activity" ? <ActivityCard engine={current} /> : null}
        </div>
      </div>

      {formOpen ? (
        <EngineFormDialog
          key={formKey}
          open={formOpen}
          locale={locale}
          mode="edit"
          engine={current}
          initialStep={formStep}
          submitting={submitting}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSubmit}
        />
      ) : null}

      <EngineStatusDialog
        open={statusOpen}
        locale={locale}
        engine={current}
        nextStatus={nextStatus}
        submitting={statusSubmitting}
        onClose={() => setStatusOpen(false)}
        onConfirm={confirmStatus}
      />

      <EngineDeleteDialog
        open={deleteOpen}
        locale={locale}
        engine={current}
        submitting={deleteSubmitting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
      />
    </PageFrame>
  );
}

/* ─────────────────────────── shared bits ─────────────────────────── */

function EmptyState({ icon: Icon, children, action }: { icon: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="max-w-[24rem] text-[12.5px] font-medium text-[var(--am-text-secondary)]">{children}</p>
      {action}
    </div>
  );
}

function CountPill({ value }: { value: number }) {
  return (
    <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
      {value}
    </span>
  );
}

function LinkButton({ onClick }: { onClick: () => void }) {
  const { locale } = useLocale();
  return (
    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onClick}>
      <Link2 className="size-3.5" aria-hidden />
      {teh(locale, "eh.rec.linkParts")}
    </button>
  );
}

function ProfileRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="shrink-0 text-[12px] text-[var(--am-text-secondary)]">{label}</dt>
      <dd className="min-w-0 truncate text-end text-[12.5px] font-semibold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

/* ─────────────────────────── overview ─────────────────────────── */

function OverviewTab({
  engine,
  item,
  originLabel,
  summary,
  itemsById,
  salesAll,
  onOpenSales,
  onOpenParts,
  onLink,
}: {
  engine: MarineEngineRecord;
  item: CatalogItem | undefined;
  originLabel: string;
  summary: EngineSummary;
  itemsById: ReadonlyMap<string, CatalogItem>;
  salesAll: readonly SpareSalesRow[];
  onOpenSales: () => void;
  onOpenParts: () => void;
  onLink: () => void;
}) {
  const { locale, dir } = useLocale();
  const specs = engine.specs ?? [];
  const recent = salesDocumentsOf(summary.compatible, salesAll).slice(0, 5);
  const partById = new Map(summary.compatible.map((p) => [p.id, p] as const));
  const availability = summary.availability;
  const slices = ENGINE_AVAILABILITY_ORDER.filter((h) => availability[h] > 0).map((h) => ({
    id: h,
    name: tsp(locale, `sp.health.${h}`),
    value: availability[h],
    color: SPARE_HEALTH_COLORS[h],
  }));
  const healthLabel = (h: (typeof ENGINE_AVAILABILITY_ORDER)[number]) => tsp(locale, `sp.health.${h}`);

  return (
    <>
      <div className="am-eng-mid-grid">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={teh(locale, "eh.profile.title")}
            icon={<Ship className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col px-3.5 py-1.5"
          >
            <dl className="divide-y divide-[var(--am-border-default)]">
              <ProfileRow label={teh(locale, "eh.profile.manufacturer")}>{engine.manufacturer}</ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.model")}>
                <span dir="ltr">{engine.model}</span>
              </ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.serial")}>
                <span className="font-mono" dir="ltr">
                  {engine.serialNumber}
                </span>
              </ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.power")}>
                <span dir="ltr">
                  {formatCount(engine.horsepower, locale)} HP · {hpToKw(engine.horsepower)} kW
                </span>
              </ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.origin")}>
                <span className="inline-flex items-center gap-1.5">
                  <ItemCountryFlag code={engine.countryCode} className="h-3 w-[18px] rounded-[2px]" />
                  {originLabel}
                </span>
              </ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.item")}>
                {item ? (
                  <Link href={itemDetailsHref(item.itemCode)} className="font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {item.itemCode}
                  </Link>
                ) : (
                  <span className="text-[var(--am-text-muted)]">{teh(locale, "eh.profile.noItem")}</span>
                )}
              </ProfileRow>
              <ProfileRow label={teh(locale, "eh.profile.updated")}>
                <span dir="ltr">{formatIsoDate(engine.updatedAt, locale)}</span>
              </ProfileRow>
            </dl>
          </DashboardCard>
        </div>

        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DashboardCard
            title={teh(locale, "eh.avail.title")}
            icon={<PieIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
          >
            {summary.compatible.length === 0 ? (
              <EmptyState icon={Link2Off} action={<LinkButton onClick={onLink} />}>
                {teh(locale, "eh.avail.empty")}
              </EmptyState>
            ) : (
              <DonutChartPanel
                data={slices}
                legendItems={ENGINE_AVAILABILITY_ORDER.map((h) => ({
                  id: h,
                  label: healthLabel(h),
                  color: SPARE_HEALTH_COLORS[h],
                  value: <span className="tabular-nums">{formatCount(availability[h], locale)}</span>,
                }))}
                centerPrimary={formatCount(summary.compatible.length, locale)}
                centerSecondary={teh(locale, "eh.avail.center")}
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
          <DashboardCard
            title={teh(locale, "eh.specs.title")}
            icon={<ListChecks className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col px-3.5 py-1.5"
          >
            {specs.length === 0 ? (
              <EmptyState icon={ListChecks}>{teh(locale, "eh.specs.empty")}</EmptyState>
            ) : (
              <dl className="divide-y divide-[var(--am-border-default)]">
                {specs.map((row, i) => (
                  <ProfileRow key={`${row.keyEn}-${i}`} label={locale === "ar" ? row.keyAr || row.keyEn : row.keyEn || row.keyAr}>
                    {locale === "ar" ? row.valueAr || row.valueEn : row.valueEn || row.valueAr}
                  </ProfileRow>
                ))}
              </dl>
            )}
            {engine.notes.trim() ? (
              <div className="mt-auto border-t border-[var(--am-border-default)] py-2.5">
                <p className="mb-1 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">
                  <StickyNote className="size-3.5" aria-hidden />
                  {teh(locale, "eh.notes.title")}
                </p>
                <p className="whitespace-pre-wrap text-[12.5px] text-[var(--am-text-primary)]">{engine.notes}</p>
              </div>
            ) : null}
          </DashboardCard>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <DashboardCard
          title={teh(locale, "eh.parts.title")}
          icon={<Link2 className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={<CountPill value={summary.compatible.length} />}
        >
          {summary.compatible.length === 0 ? (
            <EmptyState icon={Link2Off} action={<LinkButton onClick={onLink} />}>
              {teh(locale, "eh.parts.empty")}
            </EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-[var(--am-border-default)]">
                {summary.compatible.slice(0, 5).map((part) => {
                  const it = itemsById.get(part.itemId);
                  return (
                    <li key={part.id}>
                      <RecordCardLink href={sparePartDetailsHref(part.id)} label={part.partNumber} className="flex items-center gap-2.5 px-3.5 py-2.5">
                        <PartThumb item={it} category={part.partCategory} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                            {partName(part, it, locale)}
                          </span>
                          <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {part.partNumber}
                            {part.oemNumber ? ` · OEM ${part.oemNumber}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {it ? formatEgp(it.sellEgp, locale) : "—"}
                        </span>
                      </RecordCardLink>
                    </li>
                  );
                })}
              </ul>
              {summary.compatible.length > 5 ? (
                <button
                  type="button"
                  onClick={onOpenParts}
                  className="am-focus-ring border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-center text-[12px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
                >
                  {teh(locale, "eh.tab.parts")} ({summary.compatible.length})
                </button>
              ) : null}
            </>
          )}
        </DashboardCard>

        <DashboardCard
          title={teh(locale, "eh.recent.title")}
          icon={<ReceiptText className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        >
          {recent.length === 0 ? (
            <EmptyState icon={TrendingUp}>{teh(locale, "eh.sales.empty")}</EmptyState>
          ) : (
            <>
              <ul className="divide-y divide-[var(--am-border-default)]">
                {recent.map((doc) => (
                  <SalesDocItem key={`${doc.kind}-${doc.id}-${doc.partId}`} doc={doc} part={partById.get(doc.partId)} />
                ))}
              </ul>
              <button
                type="button"
                onClick={onOpenSales}
                className="am-focus-ring mt-auto border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-center text-[12px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
              >
                {teh(locale, "eh.recent.viewAll")}
              </button>
            </>
          )}
        </DashboardCard>
      </div>
    </>
  );
}

function SalesDocItem({ doc, part }: { doc: EngineSalesDocumentRow; part: SparePartRecord | undefined }) {
  const { locale } = useLocale();
  const isReturn = doc.kind === "return";
  const href = isReturn ? salesReturnsHref({ highlight: doc.id }) : salesInvoiceDetailsHref(doc.id);
  return (
    <li>
      <RecordCardLink href={href} label={doc.number} className="flex items-center gap-2.5 px-3.5 py-2.5">
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
            isReturn
              ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
              : "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
          )}
          aria-hidden
        >
          {isReturn ? <Undo2 className="size-[18px]" /> : <ReceiptText className="size-[18px]" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
            {doc.number}
          </span>
          <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
            <bdi dir="ltr">{formatIsoDate(doc.date, locale)}</bdi>
            {part ? (
              <>
                {" · "}
                <bdi dir="ltr">{part.partNumber}</bdi>
              </>
            ) : null}
            {" · "}
            <bdi dir="ltr">{formatCount(doc.qty, locale)}</bdi>
          </span>
        </span>
        <span
          className={cn(
            "shrink-0 text-[12.5px] font-extrabold tabular-nums",
            isReturn ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-primary)]",
          )}
          dir="ltr"
        >
          {doc.revenueEgp == null ? teh(locale, "eh.sales.noFx") : formatEgp(doc.revenueEgp, locale)}
        </span>
      </RecordCardLink>
    </li>
  );
}

/* ─────────────────────────── compatible parts ─────────────────────────── */

function PartsCard({
  parts,
  itemsById,
  onHandOf,
  salesRows,
  onLink,
}: {
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHand;
  salesRows: readonly SpareSalesRow[];
  onLink: () => void;
}) {
  const { locale } = useLocale();
  const soldByPart = new Map(salesRows.map((r) => [r.partId, r.netQty] as const));
  return (
    <DashboardCard
      title={teh(locale, "eh.parts.title")}
      icon={<Link2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <span className="flex items-center gap-2">
          <CountPill value={parts.length} />
          <LinkButton onClick={onLink} />
        </span>
      }
    >
      {parts.length === 0 ? (
        <EmptyState icon={Link2Off}>{teh(locale, "eh.parts.empty")}</EmptyState>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[760px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{teh(locale, "eh.parts.part")}</th>
                  <th className={TH}>{teh(locale, "eh.parts.manufacturer")}</th>
                  <th className={cn(TH, "min-w-[130px]")}>{teh(locale, "eh.parts.stock")}</th>
                  <th className={cn(TH, "text-end")}>{teh(locale, "eh.parts.sell")}</th>
                  <th className={cn(TH, "text-end")}>{teh(locale, "eh.parts.sold")}</th>
                  <th className={TH}>{teh(locale, "eh.parts.status")}</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((part) => {
                  const it = itemsById.get(part.itemId);
                  const stock = onHandOf(it);
                  const name = partName(part, it, locale);
                  return (
                    <RecordTableRow key={part.id}>
                      <td className="relative px-3 py-2">
                        <StretchedRecordLink href={sparePartDetailsHref(part.id)} label={`${part.partNumber} — ${name}`}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <PartThumb item={it} category={part.partCategory} />
                            <span className="min-w-0">
                              <span className="block max-w-[15rem] truncate font-bold text-[var(--am-text-primary)]">{name}</span>
                              <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {part.partNumber}
                                {part.oemNumber ? ` · OEM ${part.oemNumber}` : ""}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-2.5 py-2">{part.manufacturer || "—"}</td>
                      <td className="px-2.5 py-2">
                        <StockMeter qty={stock.qty} min={it?.minStock ?? 0} unit={it?.unitOfMeasure ?? ""} health={classifySpareStock(it, stock)} />
                      </td>
                      <td className="px-2.5 py-2 text-end font-semibold tabular-nums whitespace-nowrap" dir="ltr">
                        {it ? formatEgp(it.sellEgp, locale) : "—"}
                      </td>
                      <td className="px-2.5 py-2 text-end tabular-nums" dir="ltr">
                        {formatCount(soldByPart.get(part.id) ?? 0, locale)}
                      </td>
                      <td className="px-2.5 py-2">
                        {it ? (
                          <StatusBadge
                            label={tc(locale, `items.status.${it.status}` as CatalogKey)}
                            tone={it.status === "active" ? "approved" : it.status === "inactive" ? "pending" : "out"}
                          />
                        ) : null}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {parts.map((part) => {
              const it = itemsById.get(part.itemId);
              const stock = onHandOf(it);
              return (
                <li key={part.id}>
                  <RecordCardLink href={sparePartDetailsHref(part.id)} label={part.partNumber} className="block px-3.5 py-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <PartThumb item={it} category={part.partCategory} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{partName(part, it, locale)}</span>
                        <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {part.partNumber}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-extrabold tabular-nums" dir="ltr">
                        {it ? formatEgp(it.sellEgp, locale) : "—"}
                      </span>
                    </span>
                    <span className="mt-2 block">
                      <StockMeter qty={stock.qty} min={it?.minStock ?? 0} unit={it?.unitOfMeasure ?? ""} health={classifySpareStock(it, stock)} />
                    </span>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── alternatives ─────────────────────────── */

function AlternativesCard({
  rows,
  itemsById,
  onHandOf,
  spareParts,
}: {
  rows: readonly EngineAlternative[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHand;
  spareParts: readonly SparePartRecord[];
}) {
  const { locale } = useLocale();
  const byId = new Map(spareParts.map((p) => [p.id, p] as const));
  return (
    <DashboardCard
      title={teh(locale, "eh.alts.title")}
      icon={<GitCompareArrows className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={<CountPill value={rows.length} />}
    >
      {rows.length === 0 ? (
        <EmptyState icon={GitCompareArrows}>{teh(locale, "eh.alts.empty")}</EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map(({ part, link, viaPartId }) => {
            const it = itemsById.get(part.itemId);
            const via = byId.get(viaPartId);
            const stock = onHandOf(it);
            return (
              <li key={part.id} className="grid gap-2 px-3.5 py-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(9rem,0.8fr)_auto] md:items-center">
                <Link href={sparePartDetailsHref(part.id)} className="am-focus-ring flex min-w-0 items-center gap-2.5 rounded-[6px]">
                  <PartThumb item={it} category={part.partCategory} />
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)] hover:underline">
                      {partName(part, it, locale)}
                    </span>
                    <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {part.partNumber}
                    </span>
                  </span>
                </Link>
                <span className="min-w-0 text-[11.5px] text-[var(--am-text-secondary)]">
                  {teh(locale, "eh.alts.via")}{" "}
                  {via ? (
                    <Link href={sparePartDetailsHref(via.id)} className="font-mono font-semibold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                      {via.partNumber}
                    </Link>
                  ) : (
                    "—"
                  )}
                  {link.notes ? <span className="block truncate text-[var(--am-text-muted)]">{link.notes}</span> : null}
                </span>
                <StockMeter qty={stock.qty} min={it?.minStock ?? 0} unit={it?.unitOfMeasure ?? ""} health={classifySpareStock(it, stock)} />
                <span className="inline-flex items-center gap-1 justify-self-start rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)] md:justify-self-end">
                  {tc(locale, `spare.compat.degree.${link.degree}`)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── model parts ─────────────────────────── */

function ModelCard({
  engine,
  model,
  itemsById,
  onHandOf,
  onLink,
}: {
  engine: MarineEngineRecord;
  model: ModelParts;
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHand;
  onLink: () => void;
}) {
  const { locale } = useLocale();
  const siblingById = new Map(model.siblings.map((e) => [e.id, e] as const));
  return (
    <DashboardCard
      title={`${teh(locale, "eh.model.title")} · ${engineLabel(engine)}`}
      icon={<Layers className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        model.gapCount > 0 ? (
          <span className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold text-[var(--am-warning-600)]">
              {formatCount(model.gapCount, locale)} {teh(locale, "eh.model.gaps")}
            </span>
            <LinkButton onClick={onLink} />
          </span>
        ) : null
      }
    >
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] px-3.5 py-2.5">
        <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{teh(locale, "eh.model.siblings")}:</span>
        {model.siblings.length === 0 ? (
          <span className="text-[11.5px] text-[var(--am-text-muted)]">{teh(locale, "eh.model.noSiblings")}</span>
        ) : (
          model.siblings.map((s) => (
            <Link
              key={s.id}
              href={marineEngineDetailsHref(s.id)}
              className="am-focus-ring inline-flex items-center gap-1 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]"
              dir="ltr"
            >
              <Ship className="size-3" aria-hidden />
              {s.serialNumber}
            </Link>
          ))
        )}
      </div>
      <p className="px-3.5 pt-2.5 text-[11.5px] text-[var(--am-text-secondary)]">{teh(locale, "eh.model.hint")}</p>
      {model.rows.length === 0 ? (
        <EmptyState icon={Layers}>{teh(locale, "eh.model.empty")}</EmptyState>
      ) : (
        <ul className="mt-1.5 divide-y divide-[var(--am-border-default)]">
          {model.rows.map((row) => {
            const it = itemsById.get(row.part.itemId);
            const stock = onHandOf(it);
            return (
              <li key={row.part.id} className="grid gap-2 px-3.5 py-2.5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(9rem,0.8fr)_auto] md:items-center">
                <Link href={sparePartDetailsHref(row.part.id)} className="am-focus-ring flex min-w-0 items-center gap-2.5 rounded-[6px]">
                  <PartThumb item={it} category={row.part.partCategory} />
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)] hover:underline">
                      {partName(row.part, it, locale)}
                    </span>
                    <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {row.part.partNumber}
                    </span>
                  </span>
                </Link>
                <span className="min-w-0 truncate text-[11.5px] text-[var(--am-text-secondary)]">
                  {row.siblingEngineIds.length > 0 ? (
                    <>
                      {teh(locale, "eh.model.usedBy")}{" "}
                      <bdi dir="ltr" className="font-mono font-semibold text-[var(--am-text-primary)]">
                        {row.siblingEngineIds.map((id) => siblingById.get(id)?.serialNumber ?? id).join(", ")}
                      </bdi>
                    </>
                  ) : (
                    "—"
                  )}
                </span>
                <StockMeter qty={stock.qty} min={it?.minStock ?? 0} unit={it?.unitOfMeasure ?? ""} health={classifySpareStock(it, stock)} />
                <StatusBadge
                  label={teh(locale, row.linkedHere ? "eh.model.linked" : "eh.model.gap")}
                  tone={row.linkedHere ? "approved" : "low"}
                  className="justify-self-start md:justify-self-end"
                />
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── sales history ─────────────────────────── */

function SalesTab({
  compatible,
  salesYear,
  salesAll,
  itemsById,
  canSeeProfit,
}: {
  compatible: readonly SparePartRecord[];
  salesYear: readonly SpareSalesRow[];
  salesAll: readonly SpareSalesRow[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const totals = spareSalesTotals(salesYear);
  const months = monthsInRange(trailingYear(), 12);
  const trend = engineSalesTrend(salesDocumentsOf(compatible, salesYear), months).map((p) => ({
    ...p,
    label: monthLabel(p.month, locale),
  }));
  const docs = salesDocumentsOf(compatible, salesAll);
  const partById = new Map(compatible.map((p) => [p.id, p] as const));
  const empty = trend.every((p) => p.revenueEgp === 0 && p.qty === 0);
  const masked = teh(locale, "eh.masked");

  const stats: { id: string; icon: LucideIcon; label: string; value: string; tone: string }[] = [
    { id: "rev", icon: TrendingUp, label: teh(locale, "eh.sales.revenueLabel"), value: formatEgp(totals.revenueEgp, locale), tone: "text-[var(--am-text-primary)]" },
    { id: "qty", icon: Cog, label: teh(locale, "eh.sales.units"), value: formatCount(totals.qtySold, locale), tone: "text-[var(--am-text-primary)]" },
    {
      id: "gp",
      icon: HandCoins,
      label: teh(locale, "eh.sales.profit"),
      value: canSeeProfit ? (totals.costIncomplete ? "—" : formatEgp(totals.grossProfitEgp, locale)) : masked,
      tone: "text-[var(--am-success-600)]",
    },
    {
      id: "gm",
      icon: BarChart3,
      label: teh(locale, "eh.sales.margin"),
      value: canSeeProfit
        ? totals.grossMarginPct == null
          ? "—"
          : formatShare(Math.round(totals.grossMarginPct * 10) / 10, locale)
        : masked,
      tone: "text-[var(--am-success-600)]",
    },
  ];

  return (
    <>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <DashboardCard
          title={teh(locale, "eh.sales.trend")}
          icon={<BarChart3 className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="min-h-[300px]"
          bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{teh(locale, "eh.egp")}</span>}
        >
          {empty ? (
            <EmptyState icon={BarChart3}>{teh(locale, "eh.sales.empty")}</EmptyState>
          ) : (
            <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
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
                    tickFormatter={(v: number) => formatEgpCompact(v, locale)}
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                    axisLine={false}
                    tickLine={false}
                    width={locale === "ar" ? 84 : 64}
                    orientation={locale === "ar" ? "right" : "left"}
                  />
                  <Tooltip
                    cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(value) => [formatEgp(Number(value), locale), teh(locale, "eh.sales.revenueLabel")]}
                  />
                  <Bar dataKey="revenueEgp" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          )}
        </DashboardCard>

        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className="flex min-w-0 flex-col justify-between gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] p-3 shadow-[0_2px_10px_rgba(8,60,130,0.08)]"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-[10px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{s.label}</span>
                <span className={cn("truncate text-[17px] font-extrabold tabular-nums", s.tone)} dir="ltr">
                  {s.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <DashboardCard
        title={teh(locale, "eh.sales.docs")}
        icon={<ReceiptText className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={<CountPill value={docs.length} />}
      >
        <p className="px-3.5 pt-2.5 text-[11.5px] text-[var(--am-text-secondary)]">{teh(locale, "eh.sales.hint")}</p>
        {docs.length === 0 ? (
          <EmptyState icon={ReceiptText}>{teh(locale, "eh.sales.empty")}</EmptyState>
        ) : (
          <>
            <div className="mt-2 hidden overflow-x-auto md:block">
              <table className="am-table w-full min-w-[640px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{teh(locale, "eh.sales.doc")}</th>
                    <th className={TH}>{teh(locale, "eh.sales.date")}</th>
                    <th className={TH}>{teh(locale, "eh.sales.part")}</th>
                    <th className={cn(TH, "text-end")}>{teh(locale, "eh.sales.qty")}</th>
                    <th className={cn(TH, "text-end")}>{teh(locale, "eh.sales.revenue")}</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => {
                    const part = partById.get(doc.partId);
                    const it = part ? itemsById.get(part.itemId) : undefined;
                    const isReturn = doc.kind === "return";
                    const href = isReturn ? salesReturnsHref({ highlight: doc.id }) : salesInvoiceDetailsHref(doc.id);
                    return (
                      <RecordTableRow key={`${doc.kind}-${doc.id}-${doc.partId}`}>
                        <td className="relative px-3 py-2">
                          <StretchedRecordLink href={href} label={doc.number}>
                            <span className="flex items-center gap-2">
                              <StatusBadge
                                label={teh(locale, isReturn ? "eh.sales.return" : "eh.sales.invoice")}
                                tone={isReturn ? "low" : "approved"}
                              />
                              <span className="font-mono font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {doc.number}
                              </span>
                            </span>
                          </StretchedRecordLink>
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap" dir="ltr">
                          {formatIsoDate(doc.date, locale)}
                        </td>
                        <td className="px-2.5 py-2">
                          {part ? (
                            <span className="block min-w-0">
                              <span className="block max-w-[16rem] truncate font-semibold">{partName(part, it, locale)}</span>
                              <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {part.partNumber}
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className={cn("px-2.5 py-2 text-end tabular-nums", isReturn && "text-[var(--am-warning-600)]")} dir="ltr">
                          {formatCount(doc.qty, locale)}
                        </td>
                        <td
                          className={cn(
                            "px-2.5 py-2 text-end font-semibold tabular-nums whitespace-nowrap",
                            isReturn && "text-[var(--am-warning-600)]",
                          )}
                          dir="ltr"
                        >
                          {doc.revenueEgp == null ? teh(locale, "eh.sales.noFx") : formatEgp(doc.revenueEgp, locale)}
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="mt-1 divide-y divide-[var(--am-border-default)] md:hidden">
              {docs.map((doc) => (
                <SalesDocItem key={`${doc.kind}-${doc.id}-${doc.partId}`} doc={doc} part={partById.get(doc.partId)} />
              ))}
            </ul>
          </>
        )}
      </DashboardCard>
    </>
  );
}

/* ─────────────────────────── documents ─────────────────────────── */

function DocumentsCard({ item, onEdit }: { item: CatalogItem | undefined; onEdit: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  return (
    <DashboardCard
      title={teh(locale, "eh.docs.title")}
      icon={<FolderOpen className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {item ? (
        <div className="px-3.5 py-3">
          <ItemDocumentsPanel
            itemId={item.id}
            locale={locale}
            showTitle={false}
            onToast={(message, tone) => toast.push(message, tone === "error" ? "error" : "success")}
          />
        </div>
      ) : (
        <EmptyState
          icon={FolderOpen}
          action={
            <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onEdit}>
              <Pencil className="size-3.5" aria-hidden />
              {teh(locale, "eh.rec.edit")}
            </button>
          }
        >
          {teh(locale, "eh.docs.needItem")}
        </EmptyState>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── activity ─────────────────────────── */

function ActivityCard({ engine }: { engine: MarineEngineRecord }) {
  const { locale } = useLocale();
  const activity = [...(engine.activity ?? [])].sort((a, b) => b.at.localeCompare(a.at));
  const icon = (action: string) =>
    action === "create" ? Ship : action === "status" ? Power : action === "link" ? Link2 : Pencil;
  return (
    <DashboardCard
      title={teh(locale, "eh.activity.title")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={<CountPill value={activity.length} />}
    >
      {activity.length === 0 ? (
        <EmptyState icon={Activity}>{teh(locale, "eh.activity.empty")}</EmptyState>
      ) : (
        <ol className="relative px-3.5 py-3">
          {activity.map((entry, i) => {
            const Icon = icon(entry.action);
            const actor =
              entry.actorNameEn || entry.actorNameAr
                ? { nameEn: entry.actorNameEn ?? "", nameAr: entry.actorNameAr ?? "" }
                : currentActivityActor();
            const role =
              entry.actorRoleEn || entry.actorRoleAr
                ? { roleEn: entry.actorRoleEn ?? "", roleAr: entry.actorRoleAr ?? "" }
                : currentActivityActor();
            return (
              <li key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
                {i < activity.length - 1 ? (
                  <span className="absolute start-[17px] top-9 bottom-0 w-px bg-[var(--am-border-default)]" aria-hidden />
                ) : null}
                <span className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      {locale === "ar" ? entry.summaryAr : entry.summaryEn}
                    </p>
                    <time className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]" dateTime={entry.at} dir="ltr">
                      {formatDateTime(entry.at, locale)}
                    </time>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                    {activityActorDisplayName(locale, actor)} · {activityActorDisplayRole(locale, role)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}
