"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowLeft,
  BadgePercent,
  Boxes,
  Coins,
  Copy,
  HandCoins,
  TrendingUp,
  FileImage,
  FolderOpen,
  GitCompareArrows,
  Hash,
  LayoutDashboard,
  MoreHorizontal,
  Package,
  PackageSearch,
  Pencil,
  ShieldOff,
  Ship,
  Trash2,
  Truck,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PartThumb } from "@/components/spare-parts/spare-part-visuals";
import {
  PricingSummaryCard,
  SalesProfitTab,
  SupplierPricesTab,
} from "@/components/spare-parts/spare-part-record-panels";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ItemDocumentsPanel } from "@/components/items/item-documents-panel";
import {
  ItemSuppliersOverviewCard,
  ItemSuppliersPanel,
} from "@/components/items/item-suppliers-panel";
import { ItemStatusDialog } from "@/components/items/item-status-dialog";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SpareCompatibilityPanel } from "@/components/marine-engines/engine-compatibility-panel";
import { SparePartDeleteDialog } from "@/components/spare-parts/spare-part-delete-dialog";
import { SparePartFormDialog } from "@/components/spare-parts/spare-part-form-dialog";
import { DropdownPanel } from "@/components/ui/dropdown-panel";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { useItemImageSrc } from "@/hooks/use-item-image-src";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { tsp, type SpareHubKey } from "@/i18n/spare-hub";
import { canViewCostClass } from "@/lib/cost-visibility";
import type { DateRangeValue } from "@/lib/date-range";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import {
  buildSpareSalesPerformance,
  classifySpareStock,
  spareListPricing,
} from "@/lib/spare-parts-overview";
import { useClientMounted } from "@/lib/use-client-mounted";
import {
  activityActorDisplayName,
  activityActorDisplayRole,
  currentActivityActor,
} from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import {
  formatCount,
  formatDateTime,
  formatEgp,
  formatIsoDate,
  formatMoney,
  formatShare,
} from "@/lib/format";
import {
  useStockMovements,
  useWarehouseStock,
  type StockMovementType,
} from "@/lib/inventory-stock-store";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { useItemSupplierLinks } from "@/lib/item-suppliers-store";
import {
  ITEM_IMAGE_ACCEPT_ATTR,
  ITEM_IMAGE_MARKER,
  putItemImageBlob,
  removeItemImageBlob,
  validateItemImageFile,
} from "@/lib/items/item-images";
import {
  getLastItemPersistError,
  setItemImageSrc,
  setItemStatus,
  useItems,
  useItemsHydrated,
} from "@/lib/items-store";
import {
  itemDetailsHref,
  marineEngineDetailsHref,
  sparePartDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { sparePartDisplayNames } from "@/lib/spare-parts-display";
import {
  deleteSparePart,
  getLastSparePersistError,
  getSparePartById,
  getSparePartByPartNumber,
  updateSparePart,
  useSpareParts,
  useSparePartsHydrated,
} from "@/lib/spare-parts-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  CatalogItem,
  ItemStatusId,
  MarineEngineRecord,
  SparePartFormValues,
  SparePartRecord,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";

type DetailTab =
  | "overview"
  | "inventory"
  | "pricing"
  | "sales"
  | "supplierPrices"
  | "engines"
  | "alternatives"
  | "crossRef"
  | "suppliers"
  | "attachments"
  | "activity";

const catalogLabel = (key: CatalogKey) => (locale: Locale) => tc(locale, key);
const hubLabel = (key: SpareHubKey) => (locale: Locale) => tsp(locale, key);

const TABS: { id: DetailTab; label: (locale: Locale) => string; icon: LucideIcon }[] = [
  { id: "overview", label: catalogLabel("spare.tab.overview"), icon: LayoutDashboard },
  { id: "inventory", label: catalogLabel("spare.tab.inventory"), icon: Boxes },
  { id: "pricing", label: catalogLabel("spare.tab.pricing"), icon: BadgePercent },
  { id: "sales", label: hubLabel("sp.tab.sales"), icon: TrendingUp },
  { id: "engines", label: catalogLabel("spare.tab.engines"), icon: Ship },
  { id: "alternatives", label: catalogLabel("spare.tab.alternatives"), icon: GitCompareArrows },
  { id: "crossRef", label: catalogLabel("spare.tab.crossRef"), icon: Hash },
  { id: "suppliers", label: catalogLabel("spare.tab.suppliers"), icon: Truck },
  { id: "supplierPrices", label: hubLabel("sp.tab.supplierPrices"), icon: Coins },
  { id: "attachments", label: catalogLabel("spare.tab.attachments"), icon: FolderOpen },
  { id: "activity", label: catalogLabel("spare.tab.activity"), icon: Activity },
];

const TAB_IDS = TABS.map((t) => t.id);

function parseTab(raw: string | null): DetailTab {
  if (raw && (TAB_IDS as string[]).includes(raw)) return raw as DetailTab;
  return "overview";
}

function movementLabel(locale: Locale, type: StockMovementType): string {
  return tc(locale, `spare.movement.${type}` as CatalogKey);
}

export function SparePartDetailsView({ partId }: { partId: string }) {
  return (
    <ToastProvider>
      <SparePartDetailsInner partId={partId} />
    </ToastProvider>
  );
}

function SparePartDetailsInner({ partId }: { partId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const spareParts = useSpareParts();
  const spareHydrated = useSparePartsHydrated();
  const marineEngines = useMarineEngines();
  const items = useItems();
  const itemsHydrated = useItemsHydrated();
  const itemLinks = useItemSupplierLinks();
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const invoices = useSalesInvoices();
  const returns = useSalesReturns();
  const rates = useExchangeRates();
  const mounted = useClientMounted();
  const canSeeCost = mounted ? canViewCostClass("item_cost") : true;
  const canSeeProfit = mounted ? canViewCostClass("profitability") : true;
  const canSeeSupplier = mounted ? canViewCostClass("supplier_commercial") : true;
  const rateAsOf = useMemo(() => {
    const sorted = [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate));
    return (iso: string) => sorted.find((r) => r.effectiveDate <= iso)?.egpPerUsd ?? null;
  }, [rates]);

  const part = useMemo(() => {
    return (
      getSparePartById(partId) ??
      getSparePartByPartNumber(partId) ??
      spareParts.find((p) => p.id === partId) ??
      spareParts.find(
        (p) => p.partNumber.trim().toUpperCase() === partId.trim().toUpperCase(),
      )
    );
  }, [partId, spareParts]);

  const item = useMemo(() => {
    if (!part) return undefined;
    return items.find((i) => i.id === part.itemId);
  }, [items, part]);

  const tab = parseTab(searchParams.get("tab"));
  const supplierLinkCount = item
    ? itemLinks.filter((l) => l.itemId === item.id).length
    : 0;

  const [editOpen, setEditOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusNext, setStatusNext] = useState<ItemStatusId | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsId = useId();
  const actionsRef = useRef<HTMLDivElement>(null);

  const hydrated = spareHydrated && itemsHydrated;

  function setTab(next: DetailTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "overview") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }

  useEffect(() => {
    if (!actionsOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActionsOpen(false);
    }
    function onPointer(e: MouseEvent) {
      if (!actionsRef.current?.contains(e.target as Node)) {
        setActionsOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [actionsOpen]);

  if (!hydrated) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <p className="text-[13px] text-[var(--am-text-secondary)]">
            {tc(locale, "spare.loading")}
          </p>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!part) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <PackageSearch
            className="size-8 text-[var(--am-text-secondary)]"
            aria-hidden
          />
          <p className="text-[14px] font-semibold">{tc(locale, "spare.notFound")}</p>
          <Link
            href="/spare-parts"
            className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {tc(locale, "spare.backToList")}
          </Link>
        </PageSurface>
      </PageFrame>
    );
  }

  const activePart: SparePartRecord = part;

  const engines = marineEngines.filter((eng) =>
    activePart.compatibleEngineIds.includes(eng.id),
  );
  const alternativeLinks = activePart.alternativeLinks;
  const alternatives = alternativeLinks
    .map((link) => {
      const alt =
        getSparePartById(link.partId) ??
        spareParts.find((p) => p.id === link.partId);
      return alt ? { part: alt, link } : null;
    })
    .filter(
      (row): row is { part: SparePartRecord; link: (typeof alternativeLinks)[number] } =>
        row != null,
    );

  const onHandNow = (() => {
    const r = resolveItemOnHand(item);
    return { qty: r.qty, source: r.source };
  })();
  const approvedRate = rateAsOf(new Date().toISOString().slice(0, 10));
  const pricing = spareListPricing(item, approvedRate);
  const itemsById = new Map(items.map((i) => [i.id, i] as const));
  const salesRowFor = (range: DateRangeValue | null) =>
    buildSpareSalesPerformance({
      parts: [activePart],
      itemsById,
      invoices,
      returns,
      range,
      rateAsOf,
    })[0] ?? null;
  const sold12 = (() => {
    const end = new Date();
    return salesRowFor({
      start: new Date(end.getFullYear(), end.getMonth() - 11, 1),
      end,
      preset: "custom",
    } as DateRangeValue);
  })();

  const names = sparePartDisplayNames(activePart, item);
  const primaryName = locale === "ar" ? names.nameAr : names.nameEn;
  const statusAction: ItemStatusId =
    item?.status === "active" ? "inactive" : "active";

  const itemBalances = item
    ? balances.filter((b) => b.itemId === item.id)
    : [];
  const itemMovements = item
    ? movements.filter((m) => m.itemId === item.id).slice(0, 12)
    : [];

  async function handleEditSubmit(values: SparePartFormValues) {
    setFormSubmitting(true);
    try {
      const updated = updateSparePart(activePart.id, values);
      if (!updated) throw new Error("missing");
      if (getLastSparePersistError()) {
        toast.push(tc(locale, "spare.form.saveError"), "error");
        throw new Error("persist-failed");
      }
      toast.push(tc(locale, "spare.form.saveSuccess"));
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "duplicate-part") {
        toast.push(tc(locale, "spare.form.duplicatePart"), "error");
      } else if (msg !== "persist-failed") {
        toast.push(tc(locale, "spare.form.saveError"), "error");
      }
      throw err;
    } finally {
      setFormSubmitting(false);
    }
  }

  function handleDeleteConfirm() {
    setDeleteSubmitting(true);
    try {
      deleteSparePart(activePart.id);
      if (getLastSparePersistError()) {
        toast.push(tc(locale, "spare.form.saveError"), "error");
        return;
      }
      toast.push(tc(locale, "spare.deleteSuccess"));
      setDeleteOpen(false);
      router.push("/spare-parts");
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "has-stock") {
        toast.push(tc(locale, "spare.deleteBlocked.stock"), "error");
      } else if (code === "has-movements") {
        toast.push(tc(locale, "spare.deleteBlocked.movements"), "error");
      } else {
        toast.push(tc(locale, "spare.form.saveError"), "error");
      }
    } finally {
      setDeleteSubmitting(false);
    }
  }

  async function confirmStatus() {
    if (!statusNext || !item) return;
    setStatusSubmitting(true);
    try {
      setItemStatus(item.id, statusNext);
      if (getLastItemPersistError()) {
        toast.push(tc(locale, "items.form.saveError"), "error");
        return;
      }
      toast.push(tc(locale, "items.form.saveSuccess"));
      setStatusOpen(false);
      setStatusNext(null);
    } catch {
      toast.push(tc(locale, "items.form.saveError"), "error");
    } finally {
      setStatusSubmitting(false);
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.push(tc(locale, "spare.copied"));
    } catch {
      /* clipboard may be denied */
    }
  }

  const stockState = classifySpareStock(item, onHandNow);
  const kpis = [
    {
      id: "onHand",
      icon: Warehouse,
      tone:
        stockState === "out"
          ? ("red" as const)
          : stockState === "below_min"
            ? ("orange" as const)
            : ("green" as const),
      label: tsp(locale, "sp.rec.kpi.onHand"),
      value:
        stockState === "no_ledger"
          ? tsp(locale, "sp.list.noLedger")
          : `${formatCount(onHandNow.qty, locale)} ${item?.unitOfMeasure ?? ""}`.trim(),
      footer: `${tsp(locale, "sp.rec.kpi.min")} ${formatCount(item?.minStock ?? 0, locale)}`,
    },
    {
      id: "sell",
      icon: BadgePercent,
      tone: "blue" as const,
      label: tsp(locale, "sp.rec.kpi.sell"),
      value: item ? formatEgp(item.sellEgp, locale) : "—",
      footer:
        item && item.sellUsd > 0 ? (
          <span dir="ltr">USD {item.sellUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
        ) : undefined,
    },
    {
      id: "cost",
      icon: Coins,
      tone: "purple" as const,
      label: tsp(locale, "sp.rec.kpi.cost"),
      value: !canSeeCost
        ? tsp(locale, "sp.masked")
        : pricing.unitCostUsd == null
          ? tsp(locale, "sp.list.costMissing")
          : `USD ${pricing.unitCostUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}`,
      footer:
        canSeeCost && pricing.costBasis !== "missing"
          ? tsp(locale, pricing.costBasis === "last_landed" ? "sp.rec.kpi.costLanded" : "sp.rec.kpi.costCatalog")
          : undefined,
    },
    {
      id: "margin",
      icon: HandCoins,
      tone: "green" as const,
      label: tsp(locale, "sp.rec.kpi.margin"),
      value: !canSeeProfit
        ? tsp(locale, "sp.masked")
        : pricing.listMarginPct == null
          ? "—"
          : formatShare(Math.round(pricing.listMarginPct * 10) / 10, locale),
      footer:
        canSeeProfit && pricing.listMarkupPct != null ? (
          <span>
            {tsp(locale, "sp.kpi.markup")}{" "}
            <bdi dir="ltr">{formatShare(Math.round(pricing.listMarkupPct * 10) / 10, locale)}</bdi>
          </span>
        ) : undefined,
    },
    {
      id: "sold",
      icon: TrendingUp,
      tone: "blue" as const,
      label: tsp(locale, "sp.rec.kpi.sold"),
      value: formatCount(sold12?.netQty ?? 0, locale),
      footer: sold12 ? formatEgp(sold12.revenueEgp, locale) : tsp(locale, "sp.rec.kpi.soldFoot"),
    },
    {
      id: "links",
      icon: Ship,
      tone: "orange" as const,
      label: tsp(locale, "sp.rec.kpi.links"),
      value: formatCount(engines.length, locale),
      footer: `${formatCount(alternatives.length, locale)} ${tsp(locale, "sp.rec.kpi.linksFoot")}`,
    },
  ];

  const menuItem =
    "flex w-full items-center gap-2 px-3 py-2 text-start text-[12.5px] font-medium hover:bg-[var(--am-surface-page)]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-spr-record flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/spare-parts"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tsp(locale, "sp.rec.back")}
              </Link>
            }
            title={primaryName}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <BannerId label="PN" value={activePart.partNumber} onCopy={() => void copyText(activePart.partNumber)} />
                {activePart.oemNumber ? (
                  <BannerId label="OEM" value={activePart.oemNumber} onCopy={() => void copyText(activePart.oemNumber)} />
                ) : null}
                {item?.itemCode ? (
                  <BannerId label="SKU" value={item.itemCode} onCopy={() => void copyText(item.itemCode)} />
                ) : null}
                {item ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                      item.status === "active" ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full", item.status === "active" ? "bg-emerald-300" : "bg-white/60")}
                      aria-hidden
                    />
                    {tc(locale, `items.status.${item.status}` as CatalogKey)}
                  </span>
                ) : null}
                <span className="text-white/80">
                  {activePart.manufacturer}
                  {" · "}
                  {tc(locale, `spare.category.${activePart.partCategory}` as CatalogKey)}
                </span>
              </span>
            }
            leading={
              <button
                type="button"
                onClick={() => setTab("attachments")}
                aria-label={tc(locale, "spare.tab.attachments")}
                className="am-focus-ring block rounded-full ring-2 ring-white/30"
              >
                <PartThumb item={item} category={activePart.partCategory} size="lg" />
              </button>
            }
            actions={
              <>
                <Link href="/stock-adjustments" className={BANNER_GHOST_BUTTON_CLASS}>
                  <Boxes className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tc(locale, "spare.openStock")}</span>
                </Link>
                <button
                  type="button"
                  className={BANNER_BUTTON_CLASS}
                  onClick={() => {
                    setFormKey((k) => k + 1);
                    setEditOpen(true);
                  }}
                >
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="max-sm:sr-only">{tsp(locale, "sp.rec.edit")}</span>
                </button>
                <div ref={actionsRef} className="relative">
                  <button
                    type="button"
                    className={cn(BANNER_GHOST_BUTTON_CLASS, "px-2")}
                    aria-label={tsp(locale, "sp.rec.more")}
                    aria-haspopup="menu"
                    aria-expanded={actionsOpen}
                    aria-controls={actionsId}
                    onClick={() => setActionsOpen((v) => !v)}
                  >
                    <MoreHorizontal className="size-4" aria-hidden />
                  </button>
                  {actionsOpen ? (
                    <DropdownPanel id={actionsId} role="menu" className="min-w-[13rem]">
                      {item && item.status !== "discontinued" ? (
                        <button
                          type="button"
                          role="menuitem"
                          className={menuItem}
                          onClick={() => {
                            setActionsOpen(false);
                            setStatusNext(statusAction);
                            setStatusOpen(true);
                          }}
                        >
                          <ShieldOff className="size-3.5" aria-hidden />
                          {tc(locale, statusAction === "active" ? "items.activate" : "items.deactivate")}
                        </button>
                      ) : null}
                      {item ? (
                        <Link
                          href={itemDetailsHref(item.itemCode)}
                          role="menuitem"
                          className={menuItem}
                          onClick={() => setActionsOpen(false)}
                        >
                          <Package className="size-3.5" aria-hidden />
                          {tc(locale, "spare.openItem")}
                        </Link>
                      ) : null}
                      <Link
                        href={
                          item?.itemCode
                            ? `/stock-movements?item=${encodeURIComponent(item.itemCode)}`
                            : "/stock-movements"
                        }
                        role="menuitem"
                        className={menuItem}
                        onClick={() => setActionsOpen(false)}
                      >
                        <Activity className="size-3.5" aria-hidden />
                        {tc(locale, "spare.section.movements")}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        className={menuItem}
                        onClick={() => {
                          setActionsOpen(false);
                          setTab("attachments");
                        }}
                      >
                        <FileImage className="size-3.5" aria-hidden />
                        {tc(locale, "spare.tab.attachments")}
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
                        {tc(locale, "spare.delete")}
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
          aria-label={primaryName}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const count =
              t.id === "suppliers"
                ? supplierLinkCount
                : t.id === "engines"
                  ? engines.length
                  : t.id === "alternatives"
                    ? alternatives.length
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
                {t.label(locale)}
                {count != null && count > 0 ? (
                  <span
                    className={
                      active
                        ? "rounded-full bg-white/20 px-1.5 py-px text-[10px] font-bold text-white"
                        : "rounded-full bg-[var(--am-surface-page)] px-1.5 py-px text-[10px] font-bold text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]"
                    }
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div role="tabpanel" className="relative z-[1] min-w-0">
          {tab === "overview" ? (
            <OverviewPanel
              part={part}
              item={item}
              locale={locale}
              pricing={pricing}
              approvedRate={approvedRate}
              canSeeCost={canSeeCost}
              canSeeProfit={canSeeProfit}
              engines={engines}
              alternatives={alternatives}
              warehouses={warehouses}
              balances={itemBalances}
              movements={itemMovements}
              onOpenSuppliers={() => setTab("suppliers")}
              onOpenEngines={() => setTab("engines")}
              onOpenAlts={() => setTab("alternatives")}
            />
          ) : null}
          {tab === "inventory" ? (
            <InventoryTab
              item={item}
              locale={locale}
              warehouses={warehouses}
              balances={itemBalances}
              movements={itemMovements}
            />
          ) : null}
          {tab === "pricing" ? (
            item ? (
              <PricingTab item={item} locale={locale} />
            ) : (
              <EmptyNote>{tc(locale, "catalog.noLink")}</EmptyNote>
            )
          ) : null}
          {tab === "engines" ? (
            <EnginesTab engines={engines} locale={locale} />
          ) : null}
          {tab === "alternatives" ? (
            <AlternativesTab alternatives={alternatives} locale={locale} />
          ) : null}
          {tab === "crossRef" ? (
            <CrossRefTab part={part} locale={locale} />
          ) : null}
          {tab === "suppliers" ? (
            item ? (
              <ItemSuppliersPanel
                itemId={item.id}
                locale={locale}
                onToast={(message, tone) =>
                  toast.push(message, tone === "error" ? "error" : "success")
                }
              />
            ) : (
              <EmptyNote>{tc(locale, "catalog.noLink")}</EmptyNote>
            )
          ) : null}
          {tab === "attachments" ? (
            item ? (
              <AttachmentsTab
                item={item}
                locale={locale}
                onToast={(message, tone) =>
                  toast.push(message, tone === "error" ? "error" : "success")
                }
              />
            ) : (
              <EmptyNote>{tc(locale, "catalog.noLink")}</EmptyNote>
            )
          ) : null}
          {tab === "activity" ? (
            item ? (
              <ActivityTab item={item} locale={locale} />
            ) : (
              <EmptyNote>{tc(locale, "catalog.noLink")}</EmptyNote>
            )
          ) : null}
          {tab === "sales" ? (
            <SalesProfitTab buildRow={salesRowFor} canSeeProfit={canSeeProfit} />
          ) : null}
          {tab === "supplierPrices" ? (
            item ? (
              <SupplierPricesTab itemId={item.id} canSee={canSeeSupplier} />
            ) : (
              <EmptyNote>{tc(locale, "catalog.noLink")}</EmptyNote>
            )
          ) : null}
        </div>
      </div>

      <SparePartFormDialog
        key={formKey}
        open={editOpen}
        locale={locale}
        mode="edit"
        part={activePart}
        item={item ?? null}
        submitting={formSubmitting}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
      />

      <SparePartDeleteDialog
        open={deleteOpen}
        locale={locale}
        part={part}
        name={primaryName}
        submitting={deleteSubmitting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
      />

      {item ? (
        <ItemStatusDialog
          open={statusOpen}
          locale={locale}
          item={item}
          nextStatus={statusNext}
          submitting={statusSubmitting}
          onClose={() => {
            setStatusOpen(false);
            setStatusNext(null);
          }}
          onConfirm={() => void confirmStatus()}
        />
      ) : null}
    </PageFrame>
  );
}

/* ——— panels ——— */

function OverviewPanel({
  part,
  item,
  locale,
  pricing,
  approvedRate,
  canSeeCost,
  canSeeProfit,
  engines,
  alternatives,
  warehouses,
  balances,
  movements,
  onOpenSuppliers,
  onOpenEngines,
  onOpenAlts,
}: {
  part: SparePartRecord;
  item: CatalogItem | undefined;
  locale: Locale;
  pricing: ReturnType<typeof spareListPricing>;
  approvedRate: number | null;
  canSeeCost: boolean;
  canSeeProfit: boolean;
  engines: readonly MarineEngineRecord[];
  alternatives: readonly {
    part: SparePartRecord;
    link: SparePartRecord["alternativeLinks"][number];
  }[];
  warehouses: ReturnType<typeof useWarehouses>;
  balances: ReturnType<typeof useWarehouseStock>;
  movements: ReturnType<typeof useStockMovements>;
  onOpenSuppliers: () => void;
  onOpenEngines: () => void;
  onOpenAlts: () => void;
}) {
  const description =
    (locale === "ar" ? item?.descriptionAr : item?.descriptionEn)?.trim() ??
    "";
  const altDescription =
    (locale === "ar" ? item?.descriptionEn : item?.descriptionAr)?.trim() ??
    "";

  const quick = [
    {
      label: tc(locale, "items.col.type"),
      value: item
        ? tc(locale, `items.type.${item.itemType}` as CatalogKey)
        : "—",
    },
    { label: tc(locale, "spare.col.part"), value: part.partNumber, ltr: true },
    {
      label: tc(locale, "spare.col.oem"),
      value: part.oemNumber || "—",
      ltr: true,
    },
    {
      label: tc(locale, "spare.col.mpn"),
      value: part.manufacturerPartNumber,
      ltr: true,
    },
    {
      label: tc(locale, "spare.col.manufacturer"),
      value: part.manufacturer,
    },
    {
      label: tc(locale, "spare.col.origin"),
      value: item?.countryOfOrigin || part.countryOfOrigin,
    },
    {
      label: tc(locale, "items.col.uom"),
      value: item?.unitOfMeasure ?? "—",
      ltr: true,
    },
    {
      label: tc(locale, "items.col.minStock"),
      value: item ? `${item.minStock} ${item.unitOfMeasure}` : "—",
      ltr: true,
      alert: item
        ? resolveItemOnHand(item).qty < item.minStock
        : false,
    },
    {
      label: tc(locale, "items.col.status"),
      value: item
        ? tc(locale, `items.status.${item.status}` as CatalogKey)
        : "—",
    },
    {
      label: tc(locale, "items.updatedAt"),
      value: item ? formatIsoDate(item.updatedAt, locale) : "—",
      ltr: true,
    },
  ];

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
        <PanelCard title={tc(locale, "spare.section.quickInfo")}>
          <dl className="divide-y divide-[var(--am-border-default)]">
            {quick.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-1 gap-0.5 px-4 py-2.5 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:items-center"
              >
                <dt className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {row.label}
                </dt>
                <dd
                  className={cn(
                    "text-[12.5px] font-semibold text-[var(--am-text-primary)]",
                    row.alert && "text-[var(--am-danger-600)]",
                  )}
                  dir={row.ltr ? "ltr" : undefined}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </PanelCard>

        <div className="grid content-start gap-3">
          {item ? (
            <PricingSummaryCard
              item={item}
              pricing={pricing}
              approvedRate={approvedRate}
              canSeeCost={canSeeCost}
              canSeeProfit={canSeeProfit}
            />
          ) : null}
          {description ? (
            <PanelCard title={tc(locale, "spare.section.description")}>
              <div className="space-y-2 px-4 py-3">
                <p className="text-[13px] leading-relaxed text-[var(--am-text-primary)]">{description}</p>
                {altDescription && altDescription !== description ? (
                  <p
                    className="text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]"
                    dir={locale === "ar" ? "ltr" : "rtl"}
                  >
                    {altDescription}
                  </p>
                ) : null}
              </div>
            </PanelCard>
          ) : null}
        </div>

        <div className="grid gap-3 content-start">
          <WarehouseStockCard
            locale={locale}
            warehouses={warehouses}
            balances={balances}
            compact
          />
          <MovementsCard
            locale={locale}
            warehouses={warehouses}
            movements={movements.slice(0, 5)}
            compact
          />
        </div>
      </div>

      <SpareCompatibilityPanel sparePartId={part.id} locale={locale} />

      <div className="grid gap-3 lg:grid-cols-3">
        <PanelCard
          title={tc(locale, "spare.compatibleEngines")}
          trailing={
            <button
              type="button"
              className="text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
              onClick={onOpenEngines}
            >
              {tc(locale, "catalog.action.view")}
            </button>
          }
        >
          <EnginesList engines={engines.slice(0, 4)} locale={locale} />
        </PanelCard>
        <PanelCard
          title={tc(locale, "spare.alternatives")}
          trailing={
            <button
              type="button"
              className="text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
              onClick={onOpenAlts}
            >
              {tc(locale, "catalog.action.view")}
            </button>
          }
        >
          <AlternativesList
            alternatives={alternatives.slice(0, 4)}
            locale={locale}
          />
        </PanelCard>
        {item ? (
          <ItemSuppliersOverviewCard
            itemId={item.id}
            locale={locale}
            onManage={onOpenSuppliers}
          />
        ) : (
          <PanelCard title={tc(locale, "spare.tab.suppliers")}>
            <EmptyNote className="px-4 py-4">
              {tc(locale, "catalog.noLink")}
            </EmptyNote>
          </PanelCard>
        )}
      </div>
    </div>
  );
}

function InventoryTab({
  item,
  locale,
  warehouses,
  balances,
  movements,
}: {
  item: CatalogItem | undefined;
  locale: Locale;
  warehouses: ReturnType<typeof useWarehouses>;
  balances: ReturnType<typeof useWarehouseStock>;
  movements: ReturnType<typeof useStockMovements>;
}) {
  return (
    <div className="grid gap-3">
      <PageSurface fill={false} className="overflow-hidden !shadow-none">
        <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
          <MiniStat
            label={tc(locale, "items.inventory.onHand")}
            value={item ? String(resolveItemOnHand(item).qty) : "—"}
            tone="green"
          />
          <MiniStat
            label={tc(locale, "items.inventory.total")}
            value={item ? String(resolveItemOnHand(item).qty) : "—"}
            tone="blue"
          />
          <MiniStat
            label={tc(locale, "items.inventory.reserved")}
            value={tc(locale, "items.inventory.reservedNotTracked")}
            tone="orange"
          />
          <MiniStat
            label={tc(locale, "items.inventory.minThreshold")}
            value={item ? String(item.minStock) : "—"}
            tone="red"
          />
        </div>
        <div className="border-t border-[var(--am-border-default)] px-4 py-3">
          <Link
            href={
              balances[0]
                ? warehouseDetailsHref(balances[0].warehouseId, {
                    tab: "items",
                  })
                : "/warehouses"
            }
            className="am-focus-ring inline-flex h-9 w-full items-center justify-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
          >
            {tc(locale, "items.inventory.linkModule")}
          </Link>
        </div>
      </PageSurface>
      <WarehouseStockCard
        locale={locale}
        warehouses={warehouses}
        balances={balances}
      />
      <MovementsCard
        locale={locale}
        warehouses={warehouses}
        movements={movements}
      />
    </div>
  );
}

function PricingTab({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const history = item.priceHistory ?? [];
  const rows = [
    {
      label: tc(locale, "items.col.costUsd"),
      value: formatMoney(item.costUsd, "USD", locale),
    },
    {
      label: tc(locale, "items.col.costEgp"),
      value:
        item.costEgp != null
          ? formatMoney(item.costEgp, "EGP", locale)
          : "—",
    },
    {
      label: tc(locale, "items.col.sellUsd"),
      value: formatMoney(item.sellUsd, "USD", locale),
    },
    {
      label: tc(locale, "items.col.sellEgp"),
      value: formatMoney(item.sellEgp, "EGP", locale),
    },
    {
      label: tc(locale, "items.col.margin"),
      value: `${item.targetMarginPct}%`,
    },
    {
      label: tc(locale, "items.col.fxRate"),
      value: String(item.exchangeRate),
    },
    {
      label: tc(locale, "items.col.fxSource"),
      value: tc(
        locale,
        `items.fx.${item.exchangeRateSource}` as CatalogKey,
      ),
    },
    {
      label: tc(locale, "items.col.priceUpdated"),
      value: formatIsoDate(item.priceUpdatedAt, locale),
    },
  ];

  return (
    <div className="grid gap-3 xl:grid-cols-2">
      <PanelCard title={tc(locale, "items.section.commercial")}>
        <dl className="divide-y divide-[var(--am-border-default)]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid gap-0.5 px-4 py-2.5 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]"
            >
              <dt className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {row.label}
              </dt>
              <dd
                className="font-mono text-[13px] font-semibold tabular-nums"
                dir="ltr"
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-[var(--am-border-default)] px-4 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.pricing.noAutoFx")}
        </p>
      </PanelCard>
      <PanelCard title={tc(locale, "items.form.priceHistory")}>
        {history.length === 0 ? (
          <EmptyNote className="px-4 py-6">
            {tc(locale, "items.pricing.historyEmpty")}
          </EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[24rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">
                    {tc(locale, "items.col.priceUpdated")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tc(locale, "items.col.sellEgp")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tc(locale, "items.form.priceHistory")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--am-border-default)]">
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {formatIsoDate(entry.at, locale)}
                    </td>
                    <td
                      className="px-3 py-2.5 font-semibold tabular-nums"
                      dir="ltr"
                    >
                      {formatMoney(entry.sellEgp, "EGP", locale)}
                    </td>
                    <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">
                      {locale === "ar" ? entry.reasonAr : entry.reasonEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PanelCard>
    </div>
  );
}

function EnginesTab({
  engines,
  locale,
}: {
  engines: readonly MarineEngineRecord[];
  locale: Locale;
}) {
  return (
    <PanelCard
      title={tc(locale, "spare.compatibleEngines")}
      trailing={
        <StatusBadge
          label={tc(locale, "catalog.compatDemo")}
          tone="pending"
        />
      }
    >
      <EnginesList engines={engines} locale={locale} />
    </PanelCard>
  );
}

function AlternativesTab({
  alternatives,
  locale,
}: {
  alternatives: readonly {
    part: SparePartRecord;
    link: SparePartRecord["alternativeLinks"][number];
  }[];
  locale: Locale;
}) {
  return (
    <PanelCard title={tc(locale, "spare.alternatives")}>
      <AlternativesList alternatives={alternatives} locale={locale} />
    </PanelCard>
  );
}

function CrossRefTab({
  part,
  locale,
}: {
  part: SparePartRecord;
  locale: Locale;
}) {
  const typed = part.typedReferences ?? [];
  return (
    <PanelCard title={tc(locale, "spare.section.crossRef")}>
      <div className="space-y-3 px-4 py-3">
        <dl className="grid gap-2 sm:grid-cols-3">
          {[
            { label: tc(locale, "spare.col.part"), value: part.partNumber },
            { label: tc(locale, "spare.col.oem"), value: part.oemNumber || "—" },
            {
              label: tc(locale, "spare.col.mpn"),
              value: part.manufacturerPartNumber,
            },
          ].map((row) => (
            <div
              key={row.label}
              className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2"
            >
              <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {row.label}
              </p>
              <p
                className="mt-1 font-mono text-[13px] font-bold tabular-nums"
                dir="ltr"
              >
                {row.value}
              </p>
            </div>
          ))}
        </dl>
        {typed.length > 0 ? (
          <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
            <table className="w-full min-w-[420px] border-collapse text-start text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] am-table-head">
                  <th className="px-3 py-2">{tc(locale, "xref.col.refType")}</th>
                  <th className="px-3 py-2">{tc(locale, "xref.col.refValue")}</th>
                  <th className="px-3 py-2">
                    {tc(locale, "catalog.filter.manufacturer")}
                  </th>
                  <th className="px-3 py-2">{tc(locale, "xref.col.notes")}</th>
                </tr>
              </thead>
              <tbody>
                {typed.map((ref) => (
                  <tr
                    key={ref.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2 font-semibold text-[var(--am-text-primary)]">
                      {tc(
                        locale,
                        `xref.refType.${ref.type}` as
                          | "xref.refType.oem"
                          | "xref.refType.part_number"
                          | "xref.refType.mpn"
                          | "xref.refType.alternative"
                          | "xref.refType.compatible",
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold" dir="ltr">
                      {ref.value}
                    </td>
                    <td className="px-3 py-2" dir="ltr">
                      {ref.manufacturer || "—"}
                    </td>
                    <td className="max-w-[12rem] truncate px-3 py-2 text-[var(--am-text-secondary)]">
                      {ref.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : part.crossReferenceCodes.length === 0 ? (
          <EmptyNote>{tc(locale, "spare.noAlternatives")}</EmptyNote>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {part.crossReferenceCodes.map((code) => (
              <span
                key={code}
                className="rounded-[var(--am-radius-sm)] bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--am-blue-700)]"
                dir="ltr"
              >
                {code}
              </span>
            ))}
          </div>
        )}
      </div>
    </PanelCard>
  );
}

function AttachmentsTab({
  item,
  locale,
  onToast,
}: {
  item: CatalogItem;
  locale: Locale;
  onToast: (message: string, tone?: "success" | "error") => void;
}) {
  const resolved = useItemImageSrc(item.id, item.imageSrc);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(file: File | null) {
    if (!file || busy) return;
    const check = validateItemImageFile(file);
    if (!check.ok) {
      onToast(
        tc(
          locale,
          check.error === "too-large"
            ? "items.attachments.error.tooLarge"
            : "items.attachments.error.invalidType",
        ),
        "error",
      );
      return;
    }
    setBusy(true);
    try {
      const put = await putItemImageBlob(item.id, file);
      if (!put.ok) {
        const message = put.error === "workspace-stale"
          ? "items.attachments.error.workspaceStale"
          : "items.attachments.error.storage";
        onToast(tc(locale, message), "error");
        return;
      }
      setItemImageSrc(item.id, ITEM_IMAGE_MARKER);
      onToast(tc(locale, "items.attachments.success"));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onRemove() {
    if (busy) return;
    setBusy(true);
    try {
      await removeItemImageBlob(item.id);
      setItemImageSrc(item.id, null);
      onToast(tc(locale, "items.attachments.removed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <PanelCard title={tc(locale, "items.form.image")}>
        <div className="flex flex-col items-center gap-3 px-4 py-6">
          <div className="flex size-40 items-center justify-center overflow-hidden rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
            {resolved ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolved}
                alt=""
                className="size-full object-contain p-3"
              />
            ) : (
              <Package className="size-12 opacity-40" aria-hidden />
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-navy-900)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {item.imageSrc
                ? tc(locale, "items.attachments.replace")
                : tc(locale, "items.attachments.choose")}
            </button>
            {item.imageSrc ? (
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
                disabled={busy}
                onClick={() => void onRemove()}
              >
                {tc(locale, "items.attachments.remove")}
              </button>
            ) : null}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ITEM_IMAGE_ACCEPT_ATTR}
            className="sr-only"
            // The visible button opens this picker; keep the hidden input out of tab order and the a11y tree.
            tabIndex={-1}
            aria-hidden
            onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
          />
          <p className="text-center text-[11.5px] text-[var(--am-text-muted)]">
            {tc(locale, "items.attachments.localNote")}
          </p>
        </div>
      </PanelCard>
      <PanelCard title={tc(locale, "items.attachments.title")}>
        <div className="px-4 pb-4">
          <ItemDocumentsPanel
            itemId={item.id}
            locale={locale}
            onToast={onToast}
            showTitle={false}
          />
        </div>
      </PanelCard>
    </div>
  );
}

function ActivityTab({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const activity = item.activity ?? [];
  return (
    <PanelCard title={tc(locale, "spare.tab.activity")}>
      {activity.length === 0 ? (
        <EmptyNote className="px-4 py-6">
          {tc(locale, "items.activity.empty")}
        </EmptyNote>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {activity.map((entry) => (
            <li key={entry.id} className="px-4 py-3">
              <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
                {locale === "ar" ? entry.summaryAr : entry.summaryEn}
              </p>
              <p className="mt-1 text-[12px] text-[var(--am-text-primary)]">
                <span className="font-semibold">
                  {activityActorDisplayName(
                    locale,
                    entry.actorNameEn || entry.actorNameAr
                      ? {
                          nameEn: entry.actorNameEn || "",
                          nameAr: entry.actorNameAr || "",
                        }
                      : currentActivityActor(),
                  )}
                </span>
                <span className="text-[var(--am-text-secondary)]">
                  {" · "}
                  {activityActorDisplayRole(
                    locale,
                    entry.actorRoleEn || entry.actorRoleAr
                      ? {
                          roleEn: entry.actorRoleEn || "",
                          roleAr: entry.actorRoleAr || "",
                        }
                      : currentActivityActor(),
                  )}
                </span>
              </p>
              <p
                className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]"
                dir="ltr"
              >
                {formatDateTime(entry.at, locale)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </PanelCard>
  );
}

/* ——— shared bits ——— */

function EnginesList({
  engines,
  locale,
}: {
  engines: readonly MarineEngineRecord[];
  locale: Locale;
}) {
  if (engines.length === 0) {
    return (
      <EmptyNote className="px-4 py-6">{tc(locale, "spare.noEngines")}</EmptyNote>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] text-start text-[12.5px]">
        <thead className="am-table-head">
          <tr>
            <th className="px-3 py-2.5">
              {tc(locale, "engines.col.manufacturer")}
            </th>
            <th className="px-3 py-2.5">{tc(locale, "engines.col.model")}</th>
            <th className="px-3 py-2.5">{tc(locale, "engines.col.year")}</th>
            <th className="px-3 py-2.5">{tc(locale, "engines.col.hp")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--am-border-default)]">
          {engines.map((engine) => (
            <tr key={engine.id}>
              <td className="px-3 py-2.5 font-semibold">
                <Link
                  href={marineEngineDetailsHref(engine.id)}
                  className="text-[var(--am-blue-700)] hover:underline"
                >
                  {engine.manufacturer}
                </Link>
              </td>
              <td className="px-3 py-2.5" dir="ltr">
                {engine.model}
              </td>
              <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                {engine.year}
              </td>
              <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                {engine.horsepower} {tc(locale, "engines.hpUnit")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AlternativesList({
  alternatives,
  locale,
}: {
  alternatives: readonly {
    part: SparePartRecord;
    link: SparePartRecord["alternativeLinks"][number];
  }[];
  locale: Locale;
}) {
  if (alternatives.length === 0) {
    return (
      <EmptyNote className="px-4 py-6">
        {tc(locale, "spare.noAlternatives")}
      </EmptyNote>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[26rem] text-start text-[12.5px]">
        <thead className="am-table-head">
          <tr>
            <th className="px-3 py-2.5">{tc(locale, "spare.col.part")}</th>
            <th className="px-3 py-2.5">
              {tc(locale, "spare.col.manufacturer")}
            </th>
            <th className="px-3 py-2.5">{tc(locale, "spare.compat.degree")}</th>
            <th className="px-3 py-2.5">{tc(locale, "spare.col.oem")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--am-border-default)]">
          {alternatives.map(({ part: alt, link }) => (
            <tr key={alt.id}>
              <td className="px-3 py-2.5">
                <Link
                  href={sparePartDetailsHref(alt.id)}
                  className="font-mono font-bold text-[var(--am-blue-700)] hover:underline"
                  dir="ltr"
                >
                  {alt.partNumber}
                </Link>
              </td>
              <td className="px-3 py-2.5">{alt.manufacturer}</td>
              <td className="px-3 py-2.5">
                {tc(locale, `spare.compat.degree.${link.degree}`)}
              </td>
              <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                {alt.oemNumber || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WarehouseStockCard({
  locale,
  warehouses,
  balances,
  compact,
}: {
  locale: Locale;
  warehouses: ReturnType<typeof useWarehouses>;
  balances: ReturnType<typeof useWarehouseStock>;
  compact?: boolean;
}) {
  const rows = balances.map((b) => {
    const wh = warehouses.find((w) => w.id === b.warehouseId);
    return {
      id: `${b.warehouseId}-${b.itemId}`,
      warehouseId: b.warehouseId,
      name: wh
        ? locale === "ar"
          ? wh.nameAr
          : wh.nameEn
        : b.warehouseId,
      qty: b.qty,
    };
  });
  const total = rows.reduce((s, r) => s + r.qty, 0);

  return (
    <PanelCard title={tc(locale, "spare.section.warehouseStock")}>
      {rows.length === 0 ? (
        <EmptyNote className="px-4 py-4">
          {tc(locale, "spare.warehouseEmpty")}
        </EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2">
                  {tc(locale, "spare.movement.warehouse")}
                </th>
                <th className="px-3 py-2">{tc(locale, "spare.movement.qty")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--am-border-default)]">
              {(compact ? rows.slice(0, 4) : rows).map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2 font-medium">
                    <Link
                      href={warehouseDetailsHref(row.warehouseId, {
                        tab: "items",
                      })}
                      className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                    >
                      {row.name}
                    </Link>
                  </td>
                  <td
                    className={cn(
                      "px-3 py-2 font-bold tabular-nums",
                      row.qty <= 0 && "text-[var(--am-danger-600)]",
                    )}
                    dir="ltr"
                  >
                    {row.qty}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
                <td className="px-3 py-2 text-[11px] font-semibold">
                  {tcCount(locale, "catalog.resultCount", {
                    count: rows.length,
                  })}
                </td>
                <td
                  className="px-3 py-2 font-bold tabular-nums"
                  dir="ltr"
                >
                  {total}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </PanelCard>
  );
}

function MovementsCard({
  locale,
  warehouses,
  movements,
  compact,
}: {
  locale: Locale;
  warehouses: ReturnType<typeof useWarehouses>;
  movements: ReturnType<typeof useStockMovements>;
  compact?: boolean;
}) {
  const rows = compact ? movements.slice(0, 5) : movements;
  return (
    <PanelCard title={tc(locale, "spare.section.movements")}>
      {rows.length === 0 ? (
        <EmptyNote className="px-4 py-4">
          {tc(locale, "spare.movementsEmpty")}
        </EmptyNote>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2">{tc(locale, "spare.movement.date")}</th>
                <th className="px-3 py-2">{tc(locale, "spare.movement.type")}</th>
                <th className="px-3 py-2">{tc(locale, "spare.movement.qty")}</th>
                <th className="px-3 py-2">{tc(locale, "spare.movement.ref")}</th>
                <th className="px-3 py-2">
                  {tc(locale, "spare.movement.warehouse")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--am-border-default)]">
              {rows.map((m) => {
                const wh = warehouses.find((w) => w.id === m.warehouseId);
                const signed =
                  m.type === "issue" || m.type === "transfer_out"
                    ? -Math.abs(m.qty)
                    : Math.abs(m.qty);
                return (
                  <tr key={m.id}>
                    <td className="px-3 py-2 tabular-nums" dir="ltr">
                      {formatDateTime(m.createdAt, locale)}
                    </td>
                    <td className="px-3 py-2">
                      {movementLabel(locale, m.type)}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2 font-bold tabular-nums",
                        signed < 0
                          ? "text-[var(--am-danger-600)]"
                          : "text-[var(--am-success-600)]",
                      )}
                      dir="ltr"
                    >
                      {signed > 0 ? `+${signed}` : signed}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]" dir="ltr">
                      {m.referenceId ?? m.reason ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {wh
                        ? locale === "ar"
                          ? wh.nameAr
                          : wh.nameEn
                        : m.warehouseId}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PanelCard>
  );
}

function PanelCard({
  title,
  trailing,
  children,
}: {
  title: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DashboardCard
      title={title}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={trailing}
    >
      {children}
    </DashboardCard>
  );
}

/** Copyable identifier on the navy record banner. */
function BannerId({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[6px] bg-white/10 py-0.5 pe-0.5 ps-1.5 text-[10.5px] ring-1 ring-white/20">
      <span className="font-semibold text-white/70">{label}</span>
      <span className="font-bold tabular-nums text-white" dir="ltr">
        {value}
      </span>
      <button
        type="button"
        onClick={onCopy}
        aria-label={`${label} ${value}`}
        className="am-focus-ring inline-flex size-5 items-center justify-center rounded text-white/70 hover:bg-white/15 hover:text-white"
      >
        <Copy className="size-3" aria-hidden />
      </button>
    </span>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "green" | "blue" | "orange" | "red";
}) {
  const color =
    tone === "green"
      ? "text-[var(--am-success-600)]"
      : tone === "blue"
        ? "text-[var(--am-blue-700)]"
        : tone === "orange"
          ? "text-[var(--am-warning-600)]"
          : "text-[var(--am-danger-600)]";
  return (
    <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-3">
      <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </p>
      <p className={cn("mt-1 text-[20px] font-bold tabular-nums", color)} dir="ltr">
        {value}
      </p>
    </div>
  );
}

function EmptyNote({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]",
        className,
      )}
    >
      {children}
    </p>
  );
}
