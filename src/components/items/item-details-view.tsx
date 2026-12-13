"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Barcode,
  Activity,
  ArrowLeft,
  BadgePercent,
  Boxes,
  CheckCircle2,
  Cog,
  FileImage,
  FileText,
  FolderOpen,
  Info,
  LayoutDashboard,
  Package,
  PackageSearch,
  Pencil,
  Ruler,
  ScanBarcode,
  ShieldOff,
  Ship,
  ShoppingCart,
  Trash2,
  Truck,
  type LucideIcon,
  Coins,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { ItemCreateWizard } from "@/components/items/item-create-drawer";
import { ItemDeleteDialog } from "@/components/items/item-delete-dialog";
import { ItemDocumentsPanel } from "@/components/items/item-documents-panel";
import { ItemPurchaseHistoryPanel } from "@/components/items/item-purchase-history-panel";
import {
  ItemPriceTrendCard,
  ItemPricingCard,
  ItemRecordKpiRow,
  ItemStockCard,
} from "@/components/items/item-record-hub";
import {
  ItemSuppliersOverviewCard,
  ItemSuppliersPanel,
} from "@/components/items/item-suppliers-panel";
import { ItemStatusDialog } from "@/components/items/item-status-dialog";
import { BarcodeLabelsDialog } from "@/components/pos/barcode-labels-dialog";
import { ItemForeignPricesDialog } from "@/components/items/item-foreign-prices-dialog";
import { tpos } from "@/i18n/pos";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { ti } from "@/i18n/items-hub";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { itemListPricing, type ItemListPricing } from "@/lib/items-overview";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import {
  activityActorDisplayName,
  activityActorDisplayRole,
  currentActivityActor,
} from "@/lib/activity-actor";
import { cn } from "@/lib/cn";
import {
  formatDateTime,
  formatIsoDate,
  formatMoney,
  formatMoneyExact,
} from "@/lib/format";
import {
  removeLinksForItem,
  useItemSupplierLinks,
} from "@/lib/item-suppliers-store";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { useItemImageSrc } from "@/hooks/use-item-image-src";
import {
  ITEM_IMAGE_ACCEPT_ATTR,
  ITEM_IMAGE_MARKER,
  putItemImageBlob,
  removeItemImageBlob,
  validateItemImageFile,
} from "@/lib/items/item-images";
import {
  useStockMovements,
  useWarehouseStock,
  type StockMovementType,
} from "@/lib/inventory-stock-store";
import { stockMovementsHref } from "@/lib/stocktaking-integration";
import {
  balancesForCatalogItem,
  engineLinkedToItem,
  primarySpareForItem,
} from "@/lib/inventory-cross-module";
import { signedQtyFromMovement } from "@/lib/inventory-overview";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { buildItemStocktakingSummary } from "@/lib/stocktaking-integration";
import { useStocktakingSessions } from "@/lib/stocktaking-store";
import {
  stocktakingStatusLabel,
  stocktakingStatusTone,
} from "@/lib/stocktaking-ui";
import { tst } from "@/i18n/stocktaking";
import {
  getLastItemPersistError,
  setItemImageSrc,
  setItemStatus,
  updateItem,
  useItems,
  useItemsHydrated,
} from "@/lib/items-store";
import { deleteItemChecked, itemDeleteBlocker } from "@/lib/item-delete";
import { useImportShipments } from "@/lib/import-shipments-store";
import {
  importShipmentDetailsHref,
  marineEngineDetailsHref,
  sparePartDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { useSpareParts } from "@/lib/spare-parts-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  CatalogItem,
  ItemFormValues,
  ItemStatusId,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type { WarehouseStockBalance } from "@/types/warehouse";

type DetailTab =
  | "overview"
  | "basic"
  | "identity"
  | "pricing"
  | "inventory"
  | "suppliers"
  | "purchasing"
  | "attachments"
  | "activity";

const TABS: { id: DetailTab; labelKey: CatalogKey; icon: LucideIcon }[] = [
  { id: "overview", labelKey: "items.tab.overview", icon: LayoutDashboard },
  { id: "basic", labelKey: "items.tab.basic", icon: Package },
  { id: "identity", labelKey: "items.tab.identity", icon: Ruler },
  { id: "pricing", labelKey: "items.tab.pricing", icon: BadgePercent },
  { id: "inventory", labelKey: "items.tab.inventory", icon: Boxes },
  { id: "suppliers", labelKey: "items.tab.suppliers", icon: Truck },
  { id: "purchasing", labelKey: "items.tab.purchasing", icon: ShoppingCart },
  { id: "attachments", labelKey: "items.tab.attachments", icon: FolderOpen },
  { id: "activity", labelKey: "items.tab.activity", icon: Activity },
];

const TAB_IDS = TABS.map((t) => t.id);

function parseTab(raw: string | null): DetailTab {
  if (raw && (TAB_IDS as string[]).includes(raw)) return raw as DetailTab;
  return "overview";
}

function statusTone(status: ItemStatusId) {
  if (status === "active") return "approved" as const;
  if (status === "discontinued") return "out" as const;
  return "pending" as const;
}

function ItemDetailsInner({ itemCode }: { itemCode: string }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const items = useItems();
  const hydrated = useItemsHydrated();
  const itemLinks = useItemSupplierLinks();
  const marineEngines = useMarineEngines();
  const spareParts = useSpareParts();
  useWarehouseStock();
  const item = items.find(
    (i) => i.itemCode.trim().toUpperCase() === itemCode.trim().toUpperCase(),
  );
  const tab = parseTab(searchParams.get("tab"));
  const supplierLinkCount = item
    ? itemLinks.filter((l) => l.itemId === item.id).length
    : 0;
  const [editOpen, setEditOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [statusOpen, setStatusOpen] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [fxPricesOpen, setFxPricesOpen] = useState(false);
  const [statusNext, setStatusNext] = useState<ItemStatusId | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const rates = useExchangeRates();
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

  function setTab(next: DetailTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "overview") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }


  /**
   * Wait for client store hydration before rendering item HTML.
   * Avoids SSR seed vs localStorage mismatch (React #418) and false not-found
   * for client-created codes on full refresh.
   */
  if (!hydrated) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <p className="text-[13px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.loading")}
          </p>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!item) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <PackageSearch
            className="size-8 text-[var(--am-text-secondary)]"
            aria-hidden
          />
          <p className="text-[14px] font-semibold text-[var(--am-text-primary)]">
            {tc(locale, "items.notFound")}
          </p>
          <Link
            href="/items"
            className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {tc(locale, "items.backToList")}
          </Link>
        </PageSurface>
      </PageFrame>
    );
  }

  const nameAr = item.nameAr;
  const nameEn = item.nameEn;
  const relatedSpare = primarySpareForItem(item.id, spareParts);
  const relatedEngine = engineLinkedToItem(item.id, marineEngines);
  const statusAction: ItemStatusId =
    item.status === "active" ? "inactive" : "active";

  async function handleEditSubmit(values: ItemFormValues) {
    const updated = updateItem(item!.id, values);
    if (!updated) throw new Error("missing");
    if (getLastItemPersistError()) {
      toast.push(tc(locale, "items.form.saveError"), "error");
      throw new Error("persist-failed");
    }
    toast.push(tc(locale, "items.form.saveSuccess"));
    return updated;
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

  async function confirmDelete() {
    if (!item || deleteSubmitting) return;
    setDeleteSubmitting(true);
    const itemId = item.id;
    // Refuse before any cleanup: a refused delete must not drop supplier links (F7).
    const blocker = itemDeleteBlocker(itemId);
    if (blocker) {
      toast.push(tc(locale, `items.deleteBlocked.${blocker}` as CatalogKey), "error");
      setDeleteSubmitting(false);
      return;
    }
    try {
      try {
        removeLinksForItem(itemId);
      } catch {
        /* link cleanup best-effort; item delete still proceeds */
      }
      try {
        await removeItemImageBlob(itemId);
      } catch {
        /* image cleanup best-effort */
      }
      const ok = deleteItemChecked(itemId);
      if (!ok || getLastItemPersistError()) {
        toast.push(tc(locale, "items.form.saveError"), "error");
        return;
      }
      toast.push(tc(locale, "items.deleteSuccess"));
      setDeleteOpen(false);
      router.push("/items");
    } catch {
      toast.push(tc(locale, "items.form.saveError"), "error");
    } finally {
      setDeleteSubmitting(false);
    }
  }

  const onHand = resolveItemOnHand(item);
  const pricing = itemListPricing(item, approvedRate);
  const displayName = locale === "ar" ? nameAr : nameEn;
  const altName = locale === "ar" ? nameEn : nameAr;

  return (
    <PageFrame className="am-page--flow am-items-home gap-3 lg:gap-3.5">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link
              href="/items"
              className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
            >
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {ti(locale, "ih.hero.back")}
            </Link>
          }
          leading={
            <ItemThumb
              itemId={item.id}
              imageSrc={item.imageSrc}
              name={displayName}
              onOpenImage={() => setTab("attachments")}
              locale={locale}
            />
          }
          title={displayName}
          subtitle={
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate" dir={locale === "ar" ? "ltr" : "rtl"}>
                {altName}
              </span>
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-white/14 px-1.5 py-px font-mono text-[11px] font-bold text-white ring-1 ring-white/25" dir="ltr">
                <ScanBarcode className="size-3" aria-hidden />
                {item.itemCode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-white/14 px-1.5 py-px text-[11px] font-bold text-white ring-1 ring-white/25">
                <Package className="size-3" aria-hidden />
                {tc(locale, `items.type.${item.itemType}` as CatalogKey)}
              </span>
              {item.manufacturer ? (
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-white/14 px-1.5 py-px text-[11px] font-bold text-white ring-1 ring-white/25">
                  <ItemCountryFlag code={item.countryCode} />
                  {item.manufacturer}
                </span>
              ) : null}
              <StatusBadge
                label={tc(locale, `items.status.${item.status}` as CatalogKey)}
                tone={statusTone(item.status)}
                className="shrink-0 px-2"
              />
            </span>
          }
          actions={
            <>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setFxPricesOpen(true)} aria-label={locale === "ar" ? "الأسعار بعملات أخرى" : "Prices in other currencies"}>
                <Coins className="size-3.5" aria-hidden />
                <span className="hidden lg:inline" dir="ltr">EUR · GBP · TRY</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setLabelsOpen(true)} aria-label={tpos(locale, "pos.labels")}>
                <Barcode className="size-3.5" aria-hidden />
                <span className="hidden lg:inline">{tpos(locale, "pos.labels")}</span>
              </button>
              {relatedSpare ? (
                <Link href={sparePartDetailsHref(relatedSpare.id)} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Cog className="size-3.5" aria-hidden />
                  <span className="max-lg:sr-only">{tc(locale, "items.relatedSpare")}</span>
                </Link>
              ) : null}
              {relatedEngine ? (
                <Link href={marineEngineDetailsHref(relatedEngine.id)} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Ship className="size-3.5" aria-hidden />
                  <span className="max-lg:sr-only">{tc(locale, "items.relatedEngine")}</span>
                </Link>
              ) : null}
              {item.status !== "discontinued" ? (
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => {
                    setStatusNext(statusAction);
                    setStatusOpen(true);
                  }}
                >
                  {statusAction === "active" ? (
                    <CheckCircle2 className="size-3.5" aria-hidden />
                  ) : (
                    <ShieldOff className="size-3.5" aria-hidden />
                  )}
                  <span className="max-md:sr-only">
                    {tc(locale, statusAction === "active" ? "items.activate" : "items.deactivate")}
                  </span>
                </button>
              ) : null}
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                aria-label={tc(locale, "items.delete")}
                title={tc(locale, "items.delete")}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
              <button
                type="button"
                className={BANNER_BUTTON_CLASS}
                onClick={() => {
                  setFormKey((k) => k + 1);
                  setEditOpen(true);
                }}
              >
                <Pencil className="size-3.5" aria-hidden />
                <span className="max-sm:sr-only">{tc(locale, "items.edit")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <ItemRecordKpiRow
            item={item}
            locale={locale}
            pricing={pricing}
            approvedRate={approvedRate}
            supplierCount={supplierLinkCount}
            canSeeCost={canSeeCost}
            canSeeProfit={canSeeProfit}
            suppliersHref="?tab=suppliers"
          />
        </div>
      </div>

      {onHand.catalogSeedQty !== onHand.qty ? (
        <p className="relative z-[1] text-[12px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.header.catalogNotWarehouse")}{" "}
          <span dir="ltr">
            {tc(locale, "items.header.catalogQty")}: {onHand.catalogSeedQty} {item.unitOfMeasure}
          </span>
        </p>
      ) : null}

      <section className="relative z-[1] flex min-w-0 flex-col overflow-hidden rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_2px_10px_rgba(8,60,130,0.08)]">
        <nav
          role="tablist"
          aria-label={tc(locale, "items.details")}
          className="flex gap-0.5 overflow-x-auto overscroll-x-contain border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))] px-1.5 py-1.5 sm:px-2 [scrollbar-width:thin]"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const count = t.id === "suppliers" ? supplierLinkCount : null;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[8px] px-3 py-2 text-[12.5px] font-semibold am-transition-colors",
                  active
                    ? "bg-[var(--am-navy-900)] text-white shadow-[var(--am-shadow-card)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-raised)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t.id)}
              >
                <Icon className="size-3.5 opacity-90" aria-hidden />
                {tc(locale, t.labelKey)}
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

        <div role="tabpanel" className="min-w-0 p-3 sm:p-4">
          {tab === "overview" ? (
            <OverviewPanel
              item={item}
              locale={locale}
              pricing={pricing}
              approvedRate={approvedRate}
              canSeeProfit={canSeeProfit}
              onOpenSuppliers={() => setTab("suppliers")}
            />
          ) : null}
          {tab === "basic" ? <BasicPanel item={item} locale={locale} /> : null}
          {tab === "identity" ? (
            <IdentityPanel item={item} locale={locale} />
          ) : null}
          {tab === "pricing" ? (
            <PricingPanel item={item} locale={locale} />
          ) : null}
          {tab === "inventory" ? (
            <InventoryPanel item={item} locale={locale} />
          ) : null}
          {tab === "suppliers" ? (
            <ItemSuppliersPanel
              itemId={item.id}
              locale={locale}
              onToast={(message, tone) =>
                toast.push(message, tone === "error" ? "error" : "success")
              }
            />
          ) : null}
          {tab === "purchasing" ? (
            <ItemPurchaseHistoryPanel itemId={item.id} locale={locale} />
          ) : null}
          {tab === "attachments" ? (
            <AttachmentsPanel
              item={item}
              locale={locale}
              onToast={(message, tone) =>
                toast.push(message, tone === "error" ? "error" : "success")
              }
            />
          ) : null}
          {tab === "activity" ? (
            <ActivityPanel item={item} locale={locale} />
          ) : null}
        </div>
      </section>

      <ItemCreateWizard
        key={formKey}
        open={editOpen}
        locale={locale}
        dir={dir}
        mode="edit"
        item={item}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
      />

      {labelsOpen ? <BarcodeLabelsDialog item={item} onClose={() => setLabelsOpen(false)} /> : null}
      {fxPricesOpen ? <ItemForeignPricesDialog item={item} onClose={() => setFxPricesOpen(false)} /> : null}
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

      <ItemDeleteDialog
        open={deleteOpen}
        locale={locale}
        item={item}
        submitting={deleteSubmitting}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void confirmDelete()}
      />
    </PageFrame>
  );
}

function ItemThumb({
  itemId,
  imageSrc,
  name,
  onOpenImage,
  locale,
}: {
  itemId: string;
  imageSrc: string | null;
  name: string;
  onOpenImage: () => void;
  locale: Locale;
}) {
  const resolved = useItemImageSrc(itemId, imageSrc);
  return (
    <button
      type="button"
      onClick={onOpenImage}
      title={tc(locale, "items.tab.attachments")}
      aria-label={tc(locale, "items.tab.attachments")}
      className={cn(
        "am-focus-ring group relative size-14 shrink-0 overflow-hidden rounded-[var(--am-radius-xl)]",
        "bg-[linear-gradient(160deg,var(--am-blue-100)_0%,color-mix(in_srgb,var(--am-navy-900)_8%,var(--am-surface-raised))_100%)]",
        "shadow-[var(--am-shadow-card)] ring-1 ring-[var(--am-border-default)]",
        "sm:size-[4.25rem]",
        "hover:ring-[var(--am-blue-700)]",
      )}
    >
      {resolved ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolved}
          alt={name}
          className="size-full object-contain p-1.5 am-transition-transform group-hover:scale-[1.03]"
        />
      ) : (
        <span className="flex size-full flex-col items-center justify-center gap-0.5 text-[var(--am-text-primary)]">
          <Package className="size-6 opacity-45 sm:size-7" aria-hidden />
        </span>
      )}
    </button>
  );
}

function OverviewPanel({
  item,
  locale,
  pricing,
  approvedRate,
  canSeeProfit,
  onOpenSuppliers,
}: {
  item: CatalogItem;
  locale: Locale;
  pricing: ItemListPricing;
  approvedRate: number | null;
  canSeeProfit: boolean;
  onOpenSuppliers: () => void;
}) {
  const description =
    locale === "ar" ? item.descriptionAr : item.descriptionEn;
  const altDescription =
    locale === "ar" ? item.descriptionEn : item.descriptionAr;

  const quick = useMemo(
    () => [
      {
        label: tc(locale, "items.col.category"),
        value: tc(locale, `items.category.${item.mainCategory}` as CatalogKey),
      },
      {
        label: tc(locale, "items.col.subCategory"),
        value: (locale === "ar" ? item.subCategoryAr : item.subCategoryEn) || "—",
      },
      { label: tc(locale, "items.col.manufacturer"), value: item.manufacturer || "—" },
      { label: tc(locale, "items.col.origin"), value: item.countryOfOrigin || "—" },
      { label: tc(locale, "items.col.part"), value: item.partNumber ?? "—", ltr: true },
      { label: tc(locale, "items.col.oem"), value: item.oemNumber ?? "—", ltr: true },
      { label: tc(locale, "items.col.barcode"), value: item.barcode ?? "—", ltr: true },
      {
        label: tc(locale, "items.col.relatedEngineType"),
        value: item.relatedEngineType ?? "—",
      },
      { label: tc(locale, "items.col.uom"), value: item.unitOfMeasure, ltr: true },
      {
        label: tc(locale, "items.createdAt"),
        value: formatIsoDate(item.createdAt ?? item.updatedAt, locale),
        ltr: true,
      },
      {
        label: tc(locale, "items.updatedAt"),
        value: formatIsoDate(item.updatedAt, locale),
        ltr: true,
      },
    ],
    [item, locale],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="am-ptr-mid-grid">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ItemPricingCard
            item={item}
            locale={locale}
            pricing={pricing}
            approvedRate={approvedRate}
            canSeeProfit={canSeeProfit}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ItemStockCard item={item} locale={locale} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ItemPriceTrendCard item={item} locale={locale} />
        </div>
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <DashboardCard
          title={tc(locale, "items.overview.description")}
          icon={<FileText className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col gap-2 px-4 py-3"
        >
          {description.trim() ? (
            <>
              <p className="text-[13px] leading-relaxed text-[var(--am-text-primary)]">
                {description}
              </p>
              {altDescription.trim() && altDescription !== description ? (
                <p
                  className="text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]"
                  dir={locale === "ar" ? "ltr" : "rtl"}
                >
                  {altDescription}
                </p>
              ) : null}
            </>
          ) : (
            <EmptyNote>{tc(locale, "items.overview.descriptionEmpty")}</EmptyNote>
          )}
        </DashboardCard>

        <DashboardCard
          title={tc(locale, "items.overview.quickInfo")}
          icon={<Info className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="h-auto min-h-0"
          bodyClassName="p-0"
        >
          <dl className="divide-y divide-[var(--am-border-default)]">
            {quick.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] items-center gap-2 px-4 py-2"
              >
                <dt className="truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {row.label}
                </dt>
                <dd
                  className="truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]"
                  dir={row.ltr ? "ltr" : undefined}
                  title={row.value}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </DashboardCard>

        <ItemSuppliersOverviewCard
          itemId={item.id}
          locale={locale}
          onManage={onOpenSuppliers}
        />
      </div>
    </div>
  );
}

function BasicPanel({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const rows = [
    { label: tc(locale, "items.col.code"), value: item.itemCode, mono: true },
    { label: tc(locale, "items.col.nameAr"), value: item.nameAr },
    { label: tc(locale, "items.col.nameEn"), value: item.nameEn },
    {
      label: tc(locale, "items.overview.description"),
      value:
        (locale === "ar" ? item.descriptionAr : item.descriptionEn) || "—",
    },
    {
      label: tc(locale, "items.col.type"),
      value: tc(locale, `items.type.${item.itemType}` as CatalogKey),
    },
    {
      label: tc(locale, "items.col.category"),
      value: tc(
        locale,
        `items.category.${item.mainCategory}` as CatalogKey,
      ),
    },
    {
      label: tc(locale, "items.col.subCategory"),
      value: locale === "ar" ? item.subCategoryAr : item.subCategoryEn,
    },
    { label: tc(locale, "items.col.manufacturer"), value: item.manufacturer },
    { label: tc(locale, "items.col.origin"), value: item.countryOfOrigin },
    {
      label: tc(locale, "items.col.oem"),
      value: item.oemNumber ?? "—",
      mono: true,
    },
    {
      label: tc(locale, "items.col.part"),
      value: item.partNumber ?? "—",
      mono: true,
    },
    {
      label: tc(locale, "items.col.relatedEngineType"),
      value: item.relatedEngineType ?? "—",
    },
    {
      label: tc(locale, "items.col.uom"),
      value: item.unitOfMeasure,
      mono: true,
    },
    {
      label: tc(locale, "items.col.minStock"),
      value: String(item.minStock),
      mono: true,
    },
    {
      label: tc(locale, "items.col.costUsd"),
      // Unit costs keep cents — whole-dollar rounding showed 3.20 as "USD 3" (EQ-35).
      value: formatMoneyExact(item.costUsd, "USD", locale),
      mono: true,
    },
    {
      label: tc(locale, "items.col.sellEgp"),
      value: formatMoney(item.sellEgp, "EGP", locale),
      mono: true,
    },
    {
      label: tc(locale, "items.col.status"),
      value: tc(locale, `items.status.${item.status}` as CatalogKey),
    },
  ];
  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      <dl className="divide-y divide-[var(--am-border-default)]">
        {rows.map((row) => (
          <DetailRow key={row.label} {...row} />
        ))}
      </dl>
    </PageSurface>
  );
}

function IdentityPanel({
  item,
  locale,
}: {
  item: CatalogItem;
  locale: Locale;
}) {
  const rows = [
    {
      label: tc(locale, "items.col.code"),
      value: item.itemCode,
      mono: true,
      hint: "SKU",
    },
    {
      label: tc(locale, "items.col.barcode"),
      value: item.barcode ?? "—",
      mono: true,
    },
    {
      label: tc(locale, "items.col.part"),
      value: item.partNumber ?? "—",
      mono: true,
    },
    {
      label: tc(locale, "items.col.oem"),
      value: item.oemNumber ?? "—",
      mono: true,
    },
    {
      label: tc(locale, "items.col.relatedEngineType"),
      value: item.relatedEngineType ?? "—",
    },
    {
      label: tc(locale, "items.col.serial"),
      value: item.serialTracked
        ? tc(locale, "items.serialTracked")
        : tc(locale, "items.serialNotTracked"),
    },
    {
      label: tc(locale, "items.col.uom"),
      value: item.unitOfMeasure,
      mono: true,
    },
  ];
  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      <dl className="divide-y divide-[var(--am-border-default)]">
        {rows.map((row) => (
          <DetailRow key={row.label} {...row} />
        ))}
      </dl>
    </PageSurface>
  );
}

function PricingPanel({ item, locale }: { item: CatalogItem; locale: Locale }) {
  const history = item.priceHistory ?? [];
  const shipments = useImportShipments();
  const landedShipment = item.lastLandedShipmentId
    ? shipments.find((s) => s.id === item.lastLandedShipmentId)
    : undefined;
  const rows = [
    {
      label: tc(locale, "items.col.costUsd"),
      // Per-unit amounts keep cents (EQ-35): landed 7.6667 showed as "USD 8".
      value: formatMoneyExact(item.costUsd, "USD", locale),
    },
    {
      label: tc(locale, "items.col.costEgp"),
      value:
        item.costEgp != null
          ? formatMoney(item.costEgp, "EGP", locale)
          : "—",
    },
    {
      label: tc(locale, "items.col.landedUsd"),
      value:
        item.lastLandedCostUsd != null
          ? formatMoneyExact(item.lastLandedCostUsd, "USD", locale)
          : "—",
    },
    {
      label: tc(locale, "items.col.landedAt"),
      value: item.lastLandedCostAt
        ? formatDateTime(item.lastLandedCostAt, locale)
        : "—",
    },
    {
      label: tc(locale, "items.col.landedShipment"),
      // Shipment number + link, not the internal store id (EQ-36).
      value: landedShipment ? (
        <Link
          href={importShipmentDetailsHref(landedShipment.id)}
          className="font-semibold text-[var(--am-text-link)] hover:underline"
        >
          {landedShipment.number}
        </Link>
      ) : (
        item.lastLandedShipmentId ?? "—"
      ),
    },
    {
      label: tc(locale, "items.col.sellUsd"),
      value: formatMoneyExact(item.sellUsd, "USD", locale),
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
    <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <PageSurface fill={false} className="overflow-hidden !shadow-none">
        <CardHeader title={tc(locale, "items.section.commercial")} />
        <dl className="divide-y divide-[var(--am-border-default)]">
          {rows.map((row) => (
            <DetailRow
              key={row.label}
              label={row.label}
              value={row.value}
              mono
            />
          ))}
        </dl>
        <p className="border-t border-[var(--am-border-default)] px-4 py-3 text-[12px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.pricing.noAutoFx")}
        </p>
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden !shadow-none">
        <CardHeader title={tc(locale, "items.form.priceHistory")} />
        {history.length === 0 ? (
          <p className="px-4 py-6 text-[12.5px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.pricing.historyEmpty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">
                    {tc(locale, "items.col.priceUpdated")}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {tc(locale, "items.col.sellEgp")}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
                    {tc(locale, "items.col.fxRate")}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">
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
                    <td className="px-3 py-2.5 font-semibold tabular-nums" dir="ltr">
                      {formatMoney(entry.sellEgp, "EGP", locale)}
                    </td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      {entry.exchangeRate}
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
        <p className="border-t border-[var(--am-border-default)] px-4 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.form.priceHistoryHint")}
        </p>
      </PageSurface>
    </div>
  );
}

function InventoryPanel({
  item,
  locale,
}: {
  item: CatalogItem;
  locale: Locale;
}) {
  const onHand = resolveItemOnHand(item);
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const allMovements = useStockMovements();
  useStocktakingSessions();
  const itemBalances = balancesForCatalogItem(balances, item.id);
  const itemMovements = useMemo(
    () =>
      allMovements
        .filter((m) => m.itemId === item.id)
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8),
    [allMovements, item.id],
  );
  const stkSummary = buildItemStocktakingSummary(item.id);
  const warehouseName = (id: string) => {
    const wh = warehouses.find((w) => w.id === id);
    if (!wh) return id;
    return locale === "ar" ? wh.nameAr : wh.nameEn;
  };
  const movementTypeLabel = (type: StockMovementType) =>
    tc(locale, `spare.movement.${type}` as CatalogKey);

  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
        <MiniStock
          label={tc(locale, "items.inventory.available")}
          value={String(onHand.qty)}
          tone="green"
          large
        />
        <MiniStock
          label={tc(locale, "items.inventory.total")}
          value={String(onHand.ledgerQty)}
          tone="blue"
          large
        />
        <MiniStock
          label={tc(locale, "items.inventory.reserved")}
          value={tc(locale, "items.inventory.reservedNotTracked")}
          tone="orange"
          large
        />
        <MiniStock
          label={tc(locale, "items.inventory.minThreshold")}
          value={String(item.minStock)}
          tone="red"
          large
        />
      </div>
      <div className="border-t border-[var(--am-border-default)]">
        <h3 className="px-4 pt-3 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          {tc(locale, "items.inventory.warehouseBalances")}
        </h3>
        {onHand.catalogSeedQty !== onHand.ledgerQty ? (
          <p className="px-4 pt-2 text-[12px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.header.catalogNotWarehouse")}{" "}
            <span dir="ltr">
              {onHand.catalogSeedQty} {item.unitOfMeasure}
            </span>
          </p>
        ) : null}
        {itemBalances.length === 0 ? (
          <p className="px-4 py-3 text-[12.5px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.inventory.noBalances")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-4 py-2">
                    {tc(locale, "items.inventory.warehouse")}
                  </th>
                  <th className="px-4 py-2">
                    {tc(locale, "items.inventory.balanceQty")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--am-border-default)]">
                {itemBalances.map((row: WarehouseStockBalance) => (
                  <tr key={`${row.warehouseId}-${row.itemId}`}>
                    <td className="px-4 py-2 font-medium">
                      <Link
                        href={warehouseDetailsHref(row.warehouseId, {
                          tab: "items",
                        })}
                        className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                      >
                        {warehouseName(row.warehouseId)}
                      </Link>
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2 font-bold tabular-nums",
                        row.qty <= 0 && "text-[var(--am-danger-600)]",
                      )}
                      dir="ltr"
                    >
                      {row.qty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="border-t border-[var(--am-border-default)] px-4 py-3">
        <Link
          href={
            itemBalances[0]
              ? warehouseDetailsHref(itemBalances[0].warehouseId, {
                  tab: "items",
                })
              : "/warehouses"
          }
          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
        >
          <Boxes className="size-3.5" aria-hidden />
          {tc(locale, "items.inventory.viewDetails")}
        </Link>
      </div>
      <div className="border-t border-[var(--am-border-default)]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
          <h3 className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            {tc(locale, "items.inventory.movements")}
          </h3>
          <Link
            href={stockMovementsHref({ item: item.itemCode })}
            className="am-focus-ring text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
          >
            {tc(locale, "items.inventory.viewAllMovements")}
          </Link>
        </div>
        {itemMovements.length === 0 ? (
          <p className="px-4 py-3 text-[12.5px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.inventory.movementsEmpty")}
          </p>
        ) : (
          <div className="overflow-x-auto px-0 pb-2">
            <table className="w-full min-w-[28rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-4 py-2">
                    {tc(locale, "spare.movement.date")}
                  </th>
                  <th className="px-4 py-2">
                    {tc(locale, "spare.movement.type")}
                  </th>
                  <th className="px-4 py-2">
                    {tc(locale, "spare.movement.qty")}
                  </th>
                  <th className="px-4 py-2">
                    {tc(locale, "spare.movement.warehouse")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--am-border-default)]">
                {itemMovements.map((m) => {
                  const signed = signedQtyFromMovement(m);
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-2 tabular-nums" dir="ltr">
                        <Link
                          href={stockMovementsHref({
                            item: item.itemCode,
                            highlight: m.id,
                          })}
                          className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                        >
                          {formatDateTime(m.createdAt, locale)}
                        </Link>
                      </td>
                      <td className="px-4 py-2">
                        {movementTypeLabel(m.type)}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-2 font-bold tabular-nums",
                          signed < 0
                            ? "text-[var(--am-danger-600)]"
                            : "text-[var(--am-success-600)]",
                        )}
                        dir="ltr"
                      >
                        {signed > 0 ? `+${signed}` : signed}
                      </td>
                      <td className="px-4 py-2">
                        {warehouseName(m.warehouseId)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="border-t border-[var(--am-border-default)]">
        <h3 className="px-4 pt-3 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          {tc(locale, "items.inventory.stocktaking")}
        </h3>
        {stkSummary.history.length === 0 ? (
          <p className="px-4 py-3 text-[12.5px] text-[var(--am-text-secondary)]">
            {tc(locale, "items.inventory.stkEmpty")}
          </p>
        ) : (
          <div className="space-y-2 px-4 py-3">
            <div className="grid grid-cols-2 gap-2 text-[12px] lg:grid-cols-3">
              <div>
                <p className="text-[var(--am-text-secondary)]">
                  {tc(locale, "items.inventory.stkLast")}
                </p>
                <p dir="ltr">
                  {stkSummary.lastCountedAt
                    ? formatDateTime(stkSummary.lastCountedAt, locale)
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-[var(--am-text-secondary)]">
                  {tc(locale, "items.inventory.stkPhysical")}
                </p>
                <p dir="ltr">
                  {stkSummary.lastPhysicalQty == null
                    ? "—"
                    : stkSummary.lastPhysicalQty}
                </p>
              </div>
              <div>
                <p className="text-[var(--am-text-secondary)]">
                  {tc(locale, "items.inventory.stkVariance")}
                </p>
                <p dir="ltr">
                  {stkSummary.lastVariance == null
                    ? "—"
                    : stkSummary.lastVariance > 0
                      ? `+${stkSummary.lastVariance}`
                      : stkSummary.lastVariance}
                </p>
              </div>
            </div>
            <ul className="grid gap-1.5">
              {stkSummary.history.slice(0, 5).map((row) => (
                <li
                  key={row.sessionId}
                  className="flex flex-wrap items-center gap-2 text-[12.5px]"
                >
                  <Link
                    href={row.href}
                    className="am-focus-ring font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                    dir="ltr"
                  >
                    {row.number}
                  </Link>
                  <StatusBadge
                    label={stocktakingStatusLabel(locale, row.status)}
                    tone={stocktakingStatusTone(row.status)}
                  />
                  {row.variance != null ? (
                    <span
                      className="text-[var(--am-text-secondary)] tabular-nums"
                      dir="ltr"
                    >
                      {tst(locale, "stk.col.variance")}
                      {": "}
                      {row.variance > 0 ? `+${row.variance}` : row.variance}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            {stkSummary.lastSessionHref ? (
              <Link
                href={stkSummary.lastSessionHref}
                className="inline-flex text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
              >
                {tc(locale, "items.inventory.stkOpen")}
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </PageSurface>
  );
}

function AttachmentsPanel({
  item,
  locale,
  onToast,
}: {
  item: CatalogItem;
  locale: Locale;
  onToast: (message: string, tone?: "success" | "error") => void;
}) {
  const preview = useItemImageSrc(item.id, item.imageSrc);
  const [busy, setBusy] = useState(false);
  const fileInputId = useId();

  async function applyFile(file: File | undefined) {
    if (!file || busy) return;
    const check = validateItemImageFile(file);
    if (!check.ok) {
      const key =
        check.error === "too-large"
          ? "items.attachments.error.tooLarge"
          : check.error === "invalid-type" || check.error === "empty"
            ? "items.attachments.error.invalidType"
            : "items.attachments.error.storage";
      onToast(tc(locale, key), "error");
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
      const next = setItemImageSrc(item.id, ITEM_IMAGE_MARKER);
      if (!next || getLastItemPersistError()) {
        await removeItemImageBlob(item.id);
        onToast(tc(locale, "items.attachments.error.storage"), "error");
        return;
      }
      onToast(tc(locale, "items.attachments.success"));
    } finally {
      setBusy(false);
    }
  }

  async function removeImage() {
    if (busy) return;
    setBusy(true);
    try {
      await removeItemImageBlob(item.id);
      const next = setItemImageSrc(item.id, null);
      if (!next || getLastItemPersistError()) {
        onToast(tc(locale, "items.form.saveError"), "error");
        return;
      }
      onToast(tc(locale, "items.attachments.removed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <PageSurface fill={false} className="overflow-hidden !shadow-none">
        <CardHeader title={tc(locale, "items.form.image")} />
        <div className="flex flex-col items-center gap-3 px-4 py-6">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt=""
              className="max-h-48 rounded-[var(--am-radius-lg)] object-contain ring-1 ring-[var(--am-border-default)]"
            />
          ) : (
            <div className="flex size-40 flex-col items-center justify-center gap-2 rounded-[var(--am-radius-lg)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
              <FileImage className="size-8 opacity-40" aria-hidden />
              <p className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                {tc(locale, "items.attachments.galleryEmpty")}
              </p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label
              htmlFor={fileInputId}
              className={cn(
                "am-focus-ring inline-flex h-9 cursor-pointer items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white",
                busy && "pointer-events-none opacity-60",
              )}
            >
              {preview
                ? tc(locale, "items.attachments.replace")
                : tc(locale, "items.attachments.choose")}
            </label>
            <input
              id={fileInputId}
              type="file"
              accept={ITEM_IMAGE_ACCEPT_ATTR}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void applyFile(file);
              }}
            />
            {item.imageSrc ? (
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold text-[var(--am-danger-600)] disabled:opacity-60"
                disabled={busy}
                onClick={() => void removeImage()}
              >
                {tc(locale, "items.attachments.remove")}
              </button>
            ) : null}
          </div>
          <p className="text-center text-[11.5px] text-[var(--am-text-muted)]">
            {tc(locale, "items.form.imageHint")}
          </p>
        </div>
      </PageSurface>
      <PageSurface fill={false} className="overflow-hidden !shadow-none">
        <CardHeader title={tc(locale, "items.attachments.title")} />
        <div className="px-4 pb-4">
          <ItemDocumentsPanel
            itemId={item.id}
            locale={locale}
            onToast={onToast}
            showTitle={false}
          />
        </div>
      </PageSurface>
    </div>
  );
}

function ActivityPanel({
  item,
  locale,
}: {
  item: CatalogItem;
  locale: Locale;
}) {
  const activity = item.activity ?? [];
  return (
    <PageSurface fill={false} className="overflow-hidden !shadow-none">
      {activity.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)]">
          {tc(locale, "items.activity.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {activity.map((entry) => (
            <li key={entry.id} className="flex gap-3 px-4 py-3">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CheckCircle2 className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                  {locale === "ar" ? entry.summaryAr : entry.summaryEn}
                </p>
                <p className="mt-0.5 text-[12px] text-[var(--am-text-primary)]">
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
                  {formatDateTime(entry.at, locale)} · {entry.action}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageSurface>
  );
}

function CardHeader({
  title,
  trailing,
}: {
  title: string;
  trailing?: ReactNode;
}) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))] px-4 py-2.5">
      <h2 className="flex items-center gap-2 text-[13px] font-bold text-[var(--am-text-primary)]">
        <span className="h-4 w-1 rounded-full bg-[var(--am-blue-700)]" aria-hidden />
        {title}
      </h2>
      {trailing}
    </header>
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
        "rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]",
        className,
      )}
    >
      {children}
    </p>
  );
}

function MiniStock({
  label,
  value,
  tone,
  large,
}: {
  label: string;
  value: string;
  tone: "green" | "blue" | "orange" | "red";
  large?: boolean;
}) {
  const tones = {
    green:
      "border-[color-mix(in_srgb,var(--am-success-600)_28%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))]",
    blue: "border-[color-mix(in_srgb,var(--am-blue-700)_28%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-100)_60%,var(--am-surface-raised))]",
    orange:
      "border-[color-mix(in_srgb,var(--am-warning-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))]",
    red: "border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))]",
  } as const;
  return (
    <div
      className={cn(
        "rounded-[var(--am-radius-md)] border px-2.5 py-2",
        tones[tone],
        large && "px-3 py-3",
      )}
    >
      <p className="text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-bold tabular-nums text-[var(--am-text-primary)]",
          large ? "text-[20px]" : "text-[16px]",
        )}
        dir="ltr"
      >
        {value}
      </p>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
  hint,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  hint?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
      <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
        {hint ? (
          <span className="ms-1 text-[10.5px] font-medium text-[var(--am-text-muted)]">
            ({hint})
          </span>
        ) : null}
      </dt>
      <dd
        className={
          mono
            ? "font-mono text-[13px] tabular-nums text-[var(--am-text-primary)]"
            : "text-[13px] font-medium text-[var(--am-text-primary)]"
        }
        dir={mono ? "ltr" : undefined}
      >
        {value}
      </dd>
    </div>
  );
}

export function ItemDetailsView({ itemCode }: { itemCode: string }) {
  return (
    <ToastProvider>
      <ItemDetailsInner itemCode={itemCode} />
    </ToastProvider>
  );
}
