"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Download,
  FileText,
  Hash,
  History,
  Layers,
  MapPin,
  NotebookPen,
  Pencil,
  PieChart as PieIcon,
  Power,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { DropdownPanel } from "@/components/ui/dropdown-panel";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { WarehouseDialogs, type WarehouseDialogState } from "@/components/warehouses/warehouse-dialogs";
import { FlowChart, FlowLegend, OperationsCard } from "@/components/warehouses/warehouses-overview";
import {
  BAND_COLORS,
  CoverageMeter,
  egp,
  EmptyState,
  GROUP_COLORS,
  GROUP_ICONS,
  HonestyNote,
  itemName,
  ItemThumb,
  kindLabel,
  MovementBadge,
  SEARCH_CLASS,
  SegmentedTabs,
  SELECT_CLASS,
  signed,
  STOCK_OP_ICONS,
  stockOpHref,
  StockStatusBadge,
  TH,
  THEAD,
  usd,
  WAREHOUSE_SERIES,
  warehouseName,
  type StockOpId,
} from "@/components/warehouses/warehouses-shared";
import { tc } from "@/i18n/catalog";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import type { StockBalanceStatus } from "@/lib/inventory-overview";
import { resolveCatalogModuleLinks } from "@/lib/inventory-cross-module";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { listReadyOpeningCandidates } from "@/lib/opening-balance-reconciliation";
import { itemDetailsHref, stockMovementDetailsHref, stocktakingDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSpareParts } from "@/lib/spare-parts-store";
import { buildWarehouseStocktakingSummary, resolveMovementDocumentLink, stockMovementsHref } from "@/lib/stocktaking-integration";
import { summarizeStocktaking, useStocktakingSessions } from "@/lib/stocktaking-store";
import { stocktakingStatusLabel, stocktakingStatusTone } from "@/lib/stocktaking-ui";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import type { WarehouseStockBand } from "@/lib/warehouses/warehouse-details";
import { WAREHOUSE_KIND_ICON } from "@/lib/warehouses/warehouse-ui";
import {
  buildWarehouseProfile,
  type MovementKindGroup,
  type WarehouseMovementRow,
  type WarehouseProfile,
  type WarehouseStockRow,
} from "@/lib/warehouses/warehouses-hub";
import { useLocale } from "@/providers/locale-provider";
import type { ItemTypeId } from "@/types/catalog";
import type { WarehouseRecord } from "@/types/warehouse";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const TABS = [
  { id: "overview", icon: Warehouse },
  { id: "items", icon: Boxes },
  { id: "movements", icon: History },
  { id: "transfers", icon: ArrowLeftRight },
  { id: "stocktaking", icon: ClipboardCheck },
  { id: "activity", icon: Activity },
] as const;

type Tab = (typeof TABS)[number]["id"];
type GroupFilter = MovementKindGroup | "all";

/** Older deep links (`?tab=receipts` …) land on the ledger with the matching filter. */
function resolveTab(raw: string | null): { tab: Tab; group: GroupFilter } {
  switch (raw) {
    case "items":
    case "movements":
    case "transfers":
    case "stocktaking":
    case "activity":
      return { tab: raw, group: "all" };
    case "receipts":
      return { tab: "movements", group: "receipt" };
    case "issues":
      return { tab: "movements", group: "issue" };
    case "adjustments":
      return { tab: "movements", group: "adjustment" };
    default:
      return { tab: "overview", group: "all" };
  }
}

const NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
const BANDS: WarehouseStockBand[] = ["healthy", "near", "low", "out", "stagnant"];
const GROUPS: MovementKindGroup[] = ["receipt", "issue", "transfer", "adjustment"];

/* ─────────────────────────── Small blocks ─────────────────────────── */

function ProfileRow({ icon: Icon, label, value, ltr }: { icon: typeof Hash; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <p className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

function TableCard({ title, icon: Icon, action, children }: { title: string; icon: typeof Hash; action?: ReactNode; children: ReactNode }) {
  return (
    <DashboardCard
      title={title}
      icon={<Icon className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={action}
    >
      {children}
    </DashboardCard>
  );
}

function typeLabel(locale: "en" | "ar", id: ItemTypeId | "unknown") {
  return id === "unknown" ? "—" : tc(locale, `items.type.${id}` as Parameters<typeof tc>[1]);
}

/* ─────────────────────────── Overview ─────────────────────────── */

function ProfileCard({ warehouse }: { warehouse: WarehouseRecord }) {
  const { locale } = useLocale();
  const address = locale === "ar" ? warehouse.addressAr || warehouse.addressEn : warehouse.addressEn || warehouse.addressAr;
  return (
    <DashboardCard
      title={twx(locale, "whx.d.profile.title")}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] px-3.5 py-1"
    >
      <ProfileRow icon={Hash} label={twx(locale, "whx.d.profile.code")} value={warehouse.code} ltr />
      <ProfileRow icon={Tag} label={twx(locale, "whx.d.profile.kind")} value={kindLabel(locale, warehouse.kind)} />
      <ProfileRow icon={MapPin} label={twx(locale, "whx.d.profile.address")} value={address} />
      <ProfileRow icon={NotebookPen} label={twx(locale, "whx.d.profile.notes")} value={warehouse.notes} />
      <ProfileRow
        icon={CalendarClock}
        label={`${twx(locale, "whx.d.profile.created")} · ${twx(locale, "whx.d.profile.updated")}`}
        value={`${formatIsoDate(warehouse.createdAt.slice(0, 10), locale)} · ${formatIsoDate(warehouse.updatedAt.slice(0, 10), locale)}`}
      />
    </DashboardCard>
  );
}

function HealthCard({ profile }: { profile: WarehouseProfile }) {
  const { locale } = useLocale();
  const slices = BANDS.map((b) => ({
    id: b,
    name: twx(locale, `whx.health.${b}` as WarehousesHubKey),
    value: profile.totals[b],
    color: BAND_COLORS[b],
  })).filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={twx(locale, "whx.d.health.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <EmptyState icon={Boxes} label={twx(locale, "whx.d.health.empty")} />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={BANDS.map((b) => ({
            id: b,
            label: twx(locale, `whx.health.${b}` as WarehousesHubKey),
            color: BAND_COLORS[b],
            value: <span className="tabular-nums">{formatCount(profile.totals[b], locale)}</span>,
          }))}
          centerPrimary={formatCount(profile.totals.distinctItems, locale)}
          centerSecondary={twx(locale, "whx.d.health.center")}
          tooltipFormatter={(v) => formatCount(v, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

function WarehouseFlowCard({ profile }: { profile: WarehouseProfile }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={twx(locale, "whx.d.flow.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={<FlowLegend />}
    >
      <FlowChart points={profile.trend} bucket={profile.trendBucket} emptyLabel={twx(locale, "whx.d.flow.empty")} />
    </DashboardCard>
  );
}

function TopItemsCard({ profile, canSeeValue }: { profile: WarehouseProfile; canSeeValue: boolean }) {
  const { locale } = useLocale();
  const byValue = canSeeValue && profile.totals.pricedLines > 0;
  const rows = [...profile.stock]
    .sort((a, b) => (byValue ? (b.valueUsd ?? 0) - (a.valueUsd ?? 0) : b.qty - a.qty))
    .slice(0, 5);
  const max = Math.max(1, ...rows.map((r) => (byValue ? r.valueUsd ?? 0 : r.qty)));
  return (
    <DashboardCard
      title={twx(locale, byValue ? "whx.d.top.title" : "whx.d.top.titleQty")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={Boxes} label={twx(locale, "whx.d.top.empty")} />
      ) : (
        <ol className="flex flex-1 flex-col justify-between divide-y divide-[var(--am-border-default)]">
          {rows.map((r, i) => {
            const metric = byValue ? r.valueUsd ?? 0 : r.qty;
            return (
              <li key={r.key}>
                <RecordCardLink href={itemDetailsHref(r.item.itemCode)} label={itemName(r.item, locale)} className="flex items-center gap-2.5 px-3.5 py-2">
                  <span className="w-4 text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">{i + 1}</span>
                  <ItemThumb src={r.item.imageSrc} code={r.item.itemCode} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{itemName(r.item, locale)}</span>
                      <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {byValue ? usd(r.valueUsd, locale) : `${formatCount(r.qty, locale)} ${r.item.unitOfMeasure}`}
                      </span>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${(metric / max) * 100}%`, background: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length] }} />
                    </span>
                  </span>
                </RecordCardLink>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}

function AttentionCard({ profile, warehouseId }: { profile: WarehouseProfile; warehouseId: string }) {
  const { locale } = useLocale();
  const rows = profile.stock
    .filter((r) => r.status !== "available")
    .sort((a, b) => (a.status === b.status ? (a.coverage ?? 0) - (b.coverage ?? 0) : a.status === "out" ? -1 : 1));
  return (
    <DashboardCard
      title={twx(locale, "whx.attention.title")}
      icon={<TriangleAlert className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={twx(locale, "whx.attention.empty")} />
      ) : (
        <>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {rows.slice(0, 5).map((r) => (
              <li key={r.key}>
                <RecordCardLink href={itemDetailsHref(r.item.itemCode)} label={itemName(r.item, locale)} className="flex items-center gap-2.5 px-3.5 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{itemName(r.item, locale)}</span>
                      <span className="shrink-0 text-[12px] font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                        {formatCount(r.qty, locale)} / {formatCount(r.minStock, locale)}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                      <span dir="ltr">{r.item.itemCode}</span>
                      <span className="font-semibold">
                        {twx(locale, "whx.attention.short")} <span dir="ltr">{formatCount(Math.max(0, r.minStock - r.qty), locale)}</span>
                      </span>
                    </span>
                  </span>
                </RecordCardLink>
              </li>
            ))}
          </ul>
          <Link
            href={stockOpHref("receive", warehouseId)}
            className="am-focus-ring mt-auto flex items-center justify-center gap-1 border-t border-[var(--am-border-default)] px-3 py-2.5 text-[12px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
          >
            {twx(locale, "whx.ops.receive")}
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
          </Link>
        </>
      )}
    </DashboardCard>
  );
}

function MixCard({ profile }: { profile: WarehouseProfile }) {
  const { locale } = useLocale();
  const total = GROUPS.reduce((s, g) => s + profile.byGroup[g], 0);
  const typeMax = Math.max(1, ...profile.byType.map((t) => t.lines));
  return (
    <DashboardCard
      title={twx(locale, "whx.d.mix.title")}
      icon={<Layers className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-4 p-3.5"
    >
      {total === 0 ? (
        <EmptyState icon={History} label={twx(locale, "whx.d.mix.empty")} />
      ) : (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {GROUPS.map((g) => {
            const Icon = GROUP_ICONS[g];
            const n = profile.byGroup[g];
            return (
              <li key={g} className="rounded-[10px] border border-[var(--am-border-default)] p-2.5">
                <span className="flex items-center gap-2">
                  <span className="inline-flex size-7 items-center justify-center rounded-[8px] text-white" style={{ background: GROUP_COLORS[g] }} aria-hidden>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="truncate text-[11.5px] font-bold text-[var(--am-text-secondary)]">{twx(locale, `whx.mv.${g}` as WarehousesHubKey)}</span>
                </span>
                <span className="mt-2 block text-[18px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(n, locale)}</span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(n / total) * 100}%`, background: GROUP_COLORS[g] }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {profile.byType.length > 0 ? (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]">{twx(locale, "whx.d.types.title")}</p>
          <ul className="flex flex-col gap-2">
            {profile.byType.map((t, i) => (
              <li key={t.id}>
                <span className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="truncate font-semibold text-[var(--am-text-primary)]">{typeLabel(locale, t.id)}</span>
                  <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]">
                    <span className="font-bold text-[var(--am-text-primary)]">{formatCount(t.lines, locale)}</span> · {formatCount(t.qty, locale)}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(t.lines / typeMax) * 100}%`, background: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length] }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </DashboardCard>
  );
}

function RecentCard({ profile, whById, onAll }: { profile: WarehouseProfile; whById: Map<string, WarehouseRecord>; onAll: () => void }) {
  const { locale } = useLocale();
  const rows = profile.movements.slice(0, 7);
  return (
    <DashboardCard
      title={twx(locale, "whx.recent.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <button type="button" onClick={onAll} className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {twx(locale, "whx.recent.all")}
        </button>
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={History} label={twx(locale, "whx.d.mv.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r) => (
            <MovementListItem key={r.movement.id} row={r} whById={whById} />
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function MovementListItem({ row, whById }: { row: WarehouseMovementRow; whById: Map<string, WarehouseRecord> }) {
  const { locale } = useLocale();
  const items = useItems();
  const m = row.movement;
  const item = items.find((i) => i.id === m.itemId);
  return (
    <li>
      <RecordCardLink
        href={stockMovementDetailsHref(m.id)}
        label={item ? itemName(item, locale) : m.itemId}
        className="flex items-center gap-3 px-3.5 py-2.5"
      >
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : m.itemId}</span>
            <span className={cn("shrink-0 text-[12.5px] font-extrabold tabular-nums", row.signedQty < 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-success-600)]")} dir="ltr">
              {signed(row.signedQty, locale)}
            </span>
          </span>
          <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
            <span className="flex min-w-0 items-center gap-1.5">
              <MovementBadge type={m.type} />
              {row.counterpartyWarehouseId ? <span className="truncate">{warehouseName(whById.get(row.counterpartyWarehouseId), locale)}</span> : null}
            </span>
            <span className="shrink-0 tabular-nums">{formatDateTime(m.createdAt, locale)}</span>
          </span>
        </span>
      </RecordCardLink>
    </li>
  );
}

function OverviewTab({
  warehouse,
  profile,
  canSeeValue,
  whById,
  onAllMovements,
}: {
  warehouse: WarehouseRecord;
  profile: WarehouseProfile;
  canSeeValue: boolean;
  whById: Map<string, WarehouseRecord>;
  onAllMovements: () => void;
}) {
  const { dir } = useLocale();
  const cell = "min-h-0 min-w-0 [&_>_*]:h-full";
  return (
    <div className="flex flex-col gap-3">
      <div className="am-ptr-mid-grid">
        <div className={cell} dir={dir}>
          <ProfileCard warehouse={warehouse} />
        </div>
        <div className={cell} dir={dir}>
          <HealthCard profile={profile} />
        </div>
        <div className={cell} dir={dir}>
          <WarehouseFlowCard profile={profile} />
        </div>
      </div>
      <div className="am-ptr-mid-grid">
        <div className={cell} dir={dir}>
          <TopItemsCard profile={profile} canSeeValue={canSeeValue} />
        </div>
        <div className={cell} dir={dir}>
          <AttentionCard profile={profile} warehouseId={warehouse.id} />
        </div>
        <div className={cell} dir={dir}>
          <OperationsCard warehouseId={warehouse.id} disabled={warehouse.status !== "active"} />
        </div>
      </div>
      <div className="am-apw-report-grid">
        <div className="min-h-0 min-w-0">
          <RecentCard profile={profile} whById={whById} onAll={onAllMovements} />
        </div>
        <div className="min-h-0 min-w-0">
          <MixCard profile={profile} />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Stock tab ─────────────────────────── */

type StockSort = "code" | "qty" | "value" | "coverage";
const STOCK_PAGE = 15;

function StockTab({ warehouse, profile, canSeeValue }: { warehouse: WarehouseRecord; profile: WarehouseProfile; canSeeValue: boolean }) {
  const { locale } = useLocale();
  const toast = useToast();
  const spareParts = useSpareParts();
  const engines = useMarineEngines();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"" | ItemTypeId>("");
  const [status, setStatus] = useState<"" | StockBalanceStatus>("");
  const [sort, setSort] = useState<StockSort>("code");
  const [page, setPage] = useState(1);

  const q = query.trim().toLowerCase();
  const scoped = profile.stock.filter((r) => {
    if (type && r.item.itemType !== type) return false;
    if (!q) return true;
    const i = r.item;
    return `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.partNumber ?? ""} ${i.oemNumber ?? ""} ${i.barcode ?? ""} ${i.manufacturer ?? ""}`
      .toLowerCase()
      .includes(q);
  });
  const counts = {
    available: scoped.filter((r) => r.status === "available").length,
    low: scoped.filter((r) => r.status === "low").length,
    out: scoped.filter((r) => r.status === "out").length,
  };
  const filtered = (status ? scoped.filter((r) => r.status === status) : scoped).sort((a, b) => {
    if (sort === "qty") return b.qty - a.qty;
    if (sort === "value") return (b.valueUsd ?? -1) - (a.valueUsd ?? -1);
    if (sort === "coverage") return (a.coverage ?? Infinity) - (b.coverage ?? Infinity);
    return a.item.itemCode.localeCompare(b.item.itemCode);
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / STOCK_PAGE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * STOCK_PAGE, safePage * STOCK_PAGE);
  const types = [...new Set(profile.stock.map((r) => r.item.itemType))];

  function exportCsv(rows: WarehouseStockRow[]) {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const head = [
      twx(locale, "whx.col.item"),
      "Code",
      twx(locale, "whx.col.type"),
      twx(locale, "whx.col.part"),
      twx(locale, "whx.col.qty"),
      twx(locale, "whx.col.min"),
      ...(canSeeValue ? [`${twx(locale, "whx.col.value")} (USD)`] : []),
      twx(locale, "whx.col.lastMove"),
      twx(locale, "whx.col.status"),
    ];
    const lines = [head.map(cell).join(",")];
    for (const r of rows) {
      lines.push(
        [
          itemName(r.item, locale),
          r.item.itemCode,
          typeLabel(locale, r.item.itemType),
          `${r.item.partNumber ?? ""} ${r.item.oemNumber ?? ""}`.trim(),
          String(r.qty),
          String(r.minStock),
          ...(canSeeValue ? [r.valueUsd != null ? r.valueUsd.toFixed(2) : ""] : []),
          r.lastMovedAt ? formatDateTime(r.lastMovedAt, locale) : "",
          twx(locale, `whx.status.${r.status}` as WarehousesHubKey),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(`﻿${lines.join("\n")}`, `azzam-marine-${warehouse.code}-stock-${todayIsoDate()}.csv`);
    toast.push(twx(locale, "whx.toast.exported"));
  }

  return (
    <TableCard
      title={twx(locale, "whx.d.stock.title")}
      icon={Boxes}
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 basis-full sm:basis-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={twx(locale, "whx.d.stock.search")}
              aria-label={twx(locale, "whx.d.stock.search")}
              className={cn(SEARCH_CLASS, "sm:w-[16rem]")}
            />
          </div>
          <select
            className={SELECT_CLASS}
            value={type}
            aria-label={twx(locale, "whx.col.type")}
            onChange={(e) => {
              setType(e.target.value as "" | ItemTypeId);
              setPage(1);
            }}
          >
            <option value="">{twx(locale, "whx.d.stock.allTypes")}</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {typeLabel(locale, t)}
              </option>
            ))}
          </select>
          <select className={SELECT_CLASS} value={sort} aria-label={twx(locale, "whx.d.stock.sort")} onChange={(e) => setSort(e.target.value as StockSort)}>
            {(["code", "qty", ...(canSeeValue ? (["value"] as const) : []), "coverage"] as StockSort[]).map((s) => (
              <option key={s} value={s}>
                {twx(locale, "whx.d.stock.sort")}: {twx(locale, `whx.d.sort.${s}` as WarehousesHubKey)}
              </option>
            ))}
          </select>
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={filtered.length === 0} title={(filtered.length === 0) ? nothingToExportTitle(locale) : undefined} onClick={() => exportCsv(filtered)}>
            <Download className="size-3.5" aria-hidden />
            {twx(locale, "whx.export")}
          </button>
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          label={twx(locale, "whx.col.status")}
          options={[
            { id: "" as const, label: twx(locale, "whx.tab.all") },
            { id: "available" as const, label: twx(locale, "whx.status.available"), count: counts.available },
            { id: "low" as const, label: twx(locale, "whx.status.low"), count: counts.low },
            { id: "out" as const, label: twx(locale, "whx.status.out"), count: counts.out },
          ]}
        />
      </div>
      {profile.stock.length === 0 ? (
        <EmptyState icon={Boxes} label={twx(locale, "whx.d.stock.empty")}>
          {warehouse.status === "active" ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Link href={stockOpHref("receiveGoods")} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
                {twx(locale, "whx.ops.receiveGoods")}
              </Link>
              <Link href={stockOpHref("opening", warehouse.id)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
                {twx(locale, "whx.ops.opening")}
              </Link>
            </div>
          ) : null}
        </EmptyState>
      ) : filtered.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{twx(locale, "whx.d.stock.noMatch")}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[980px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{twx(locale, "whx.col.item")}</th>
                  <th className={TH}>{twx(locale, "whx.col.type")}</th>
                  <th className={TH}>{twx(locale, "whx.col.part")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.qty")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.min")}</th>
                  <th className={TH}>{twx(locale, "whx.col.coverage")}</th>
                  {canSeeValue ? <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.value")}</th> : null}
                  <th className={TH}>{twx(locale, "whx.col.lastMove")}</th>
                  <th className={TH}>{twx(locale, "whx.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const links = resolveCatalogModuleLinks(r.item, { spareParts, engines });
                  return (
                    <RecordTableRow key={r.key}>
                      <td className="px-3 py-2">
                        <StretchedRecordLink href={itemDetailsHref(r.item.itemCode)} label={itemName(r.item, locale)}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <ItemThumb src={r.item.imageSrc} code={r.item.itemCode} />
                            <span className="min-w-0">
                              <span className="block max-w-[240px] truncate font-bold text-[var(--am-text-primary)]">{itemName(r.item, locale)}</span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                {r.item.itemCode}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                        {links.spareHref || links.engineHref ? (
                          <span className="relative z-[2] ms-[42px] mt-0.5 flex gap-2 text-[11px]" data-row-ignore>
                            {links.spareHref ? (
                              <Link href={links.spareHref} className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline">
                                {twx(locale, "whx.d.stock.openSpare")}
                              </Link>
                            ) : null}
                            {links.engineHref ? (
                              <Link href={links.engineHref} className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline">
                                {twx(locale, "whx.d.stock.openEngine")}
                              </Link>
                            ) : null}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">{typeLabel(locale, r.item.itemType)}</td>
                      <td className="px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        <span className="block font-semibold text-[var(--am-text-primary)]">{r.item.partNumber || "—"}</span>
                        <span className="block">{r.item.oemNumber || "—"}</span>
                      </td>
                      <td
                        className={cn(NUM, "font-extrabold", r.status === "out" ? "text-[var(--am-danger-600)]" : r.status === "low" ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-primary)]")}
                        dir="ltr"
                      >
                        {formatCount(r.qty, locale)} <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{r.item.unitOfMeasure}</span>
                      </td>
                      <td className={cn(NUM, "text-[var(--am-text-secondary)]")} dir="ltr">
                        {r.minStock > 0 ? formatCount(r.minStock, locale) : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <CoverageMeter coverage={r.coverage} status={r.status} />
                      </td>
                      {canSeeValue ? (
                        <td className={cn(NUM, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                          {usd(r.valueUsd, locale)}
                        </td>
                      ) : null}
                      <td className="whitespace-nowrap px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
                        {r.lastMovedAt ? formatIsoDate(r.lastMovedAt.slice(0, 10), locale) : "—"}
                        {r.band === "stagnant" ? (
                          <span className="ms-1.5 rounded-full bg-[var(--am-surface-page)] px-1.5 text-[10px] font-bold text-[var(--am-text-muted)]">
                            {twx(locale, "whx.health.stagnant")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <StockStatusBadge status={r.status} />
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {paged.map((r) => (
              <li key={r.key}>
                <RecordCardLink href={itemDetailsHref(r.item.itemCode)} label={itemName(r.item, locale)} className="px-3.5 py-3">
                  <div className="flex items-start gap-2.5">
                    <ItemThumb src={r.item.imageSrc} code={r.item.itemCode} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{itemName(r.item, locale)}</p>
                      <p className="truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.item.itemCode} · {r.item.partNumber || "—"}
                      </p>
                    </div>
                    <StockStatusBadge status={r.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatCount(r.qty, locale)} / {r.minStock > 0 ? formatCount(r.minStock, locale) : "—"} {r.item.unitOfMeasure}
                    </span>
                    <CoverageMeter coverage={r.coverage} status={r.status} />
                  </div>
                </RecordCardLink>
              </li>
            ))}
          </ul>
          <Pager page={safePage} pageCount={pageCount} total={filtered.length} size={STOCK_PAGE} onPage={setPage} />
        </>
      )}
    </TableCard>
  );
}

function Pager({ page, pageCount, total, size, onPage }: { page: number; pageCount: number; total: number; size: number; onPage: (p: number) => void }) {
  const { locale } = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
      <span className="tabular-nums">
        {twx(locale, "whx.balances.showing")} {formatCount((page - 1) * size + 1, locale)}–{formatCount(Math.min(page * size, total), locale)}{" "}
        {twx(locale, "whx.balances.of")} {formatCount(total, locale)}
      </span>
      <span className="flex items-center gap-1.5">
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {twx(locale, "whx.balances.prev")}
        </button>
        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {page} / {pageCount}
        </span>
        <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
          {twx(locale, "whx.balances.next")}
        </button>
      </span>
    </div>
  );
}

/* ─────────────────────────── Movements tab ─────────────────────────── */

const MV_PAGE = 20;

function MovementsTab({
  warehouse,
  profile,
  whById,
  initialGroup,
}: {
  warehouse: WarehouseRecord;
  profile: WarehouseProfile;
  whById: Map<string, WarehouseRecord>;
  initialGroup: GroupFilter;
}) {
  const { locale } = useLocale();
  const items = useItems();
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const [group, setGroup] = useState<GroupFilter>(initialGroup);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const q = query.trim().toLowerCase();
  const filtered = profile.movements.filter((r) => {
    if (group !== "all" && r.group !== group) return false;
    if (!q) return true;
    const item = itemsById.get(r.movement.itemId);
    return `${item?.itemCode ?? ""} ${item?.nameEn ?? ""} ${item?.nameAr ?? ""} ${r.movement.referenceId ?? ""} ${r.movement.reason}`.toLowerCase().includes(q);
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / MV_PAGE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * MV_PAGE, safePage * MV_PAGE);

  return (
    <TableCard
      title={twx(locale, "whx.d.mv.title")}
      icon={History}
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 basis-full sm:basis-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={twx(locale, "whx.d.mv.search")}
              aria-label={twx(locale, "whx.d.mv.search")}
              className={cn(SEARCH_CLASS, "sm:w-[14rem]")}
            />
          </div>
          <Link href={stockMovementsHref({ warehouse: warehouse.id })} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
            {twx(locale, "whx.d.mv.openAll")}
          </Link>
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={group}
          onChange={(g) => {
            setGroup(g);
            setPage(1);
          }}
          label={twx(locale, "whx.col.movement")}
          options={[
            { id: "all" as const, label: twx(locale, "whx.mv.all") },
            ...GROUPS.map((g) => ({ id: g, label: twx(locale, `whx.mv.${g}` as WarehousesHubKey), count: profile.byGroup[g] })),
          ]}
        />
      </div>
      {profile.movements.length === 0 ? (
        <EmptyState icon={History} label={twx(locale, "whx.d.mv.empty")} />
      ) : filtered.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{twx(locale, "whx.d.mv.noMatch")}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[900px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{twx(locale, "whx.col.date")}</th>
                  <th className={TH}>{twx(locale, "whx.col.movement")}</th>
                  <th className={TH}>{twx(locale, "whx.col.item")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.qty")}</th>
                  <th className={TH}>{twx(locale, "whx.col.counterparty")}</th>
                  <th className={TH}>{twx(locale, "whx.col.reference")}</th>
                  <th className={TH}>{twx(locale, "whx.col.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const m = r.movement;
                  const item = itemsById.get(m.itemId);
                  const doc = resolveMovementDocumentLink(m);
                  const cp = r.counterpartyWarehouseId ? whById.get(r.counterpartyWarehouseId) : undefined;
                  return (
                    <tr key={m.id} className="border-t border-[var(--am-border-default)] hover:bg-[var(--am-surface-page)]">
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                        <Link href={stockMovementDetailsHref(m.id)} className="am-focus-ring rounded font-semibold text-[var(--am-blue-700)] hover:underline">
                          {formatDateTime(m.createdAt, locale)}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <MovementBadge type={m.type} />
                      </td>
                      <td className="px-3 py-2.5">
                        {item ? (
                          <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring group block min-w-0 rounded">
                            <span className="block max-w-[220px] truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]">{itemName(item, locale)}</span>
                            <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {item.itemCode}
                            </span>
                          </Link>
                        ) : (
                          <span dir="ltr">{m.itemId}</span>
                        )}
                      </td>
                      <td className={cn(NUM, "font-extrabold", r.signedQty < 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-success-600)]")} dir="ltr">
                        {signed(r.signedQty, locale)}
                      </td>
                      <td className="px-3 py-2.5 text-[12px]">
                        {cp ? (
                          <Link href={warehouseDetailsHref(cp.id)} className="am-focus-ring inline-flex items-center gap-1 font-semibold text-[var(--am-blue-700)] hover:underline">
                            {m.type === "transfer_out" ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownLeft className="size-3.5" aria-hidden />}
                            {warehouseName(cp, locale)}
                          </Link>
                        ) : (
                          <span className="text-[var(--am-text-muted)]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px]" dir="ltr">
                        {doc?.href ? (
                          <Link href={doc.href} className="am-focus-ring font-mono font-bold text-[var(--am-blue-700)] hover:underline">
                            {doc.id}
                          </Link>
                        ) : (
                          <span className="font-mono text-[var(--am-text-secondary)]">{m.referenceId ?? "—"}</span>
                        )}
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]" title={m.reason}>
                        {m.reason || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {paged.map((r) => (
              <MovementListItem key={r.movement.id} row={r} whById={whById} />
            ))}
          </ul>
          <Pager page={safePage} pageCount={pageCount} total={filtered.length} size={MV_PAGE} onPage={setPage} />
        </>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── Transfers tab ─────────────────────────── */

function TransfersTab({ warehouse, profile, whById }: { warehouse: WarehouseRecord; profile: WarehouseProfile; whById: Map<string, WarehouseRecord> }) {
  const { locale } = useLocale();
  const items = useItems();
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);
  const rows = profile.movements.filter((r) => r.group === "transfer");
  const sent = rows.filter((r) => r.movement.type === "transfer_out");
  const received = rows.filter((r) => r.movement.type === "transfer_in");
  const qty = (list: WarehouseMovementRow[]) => list.reduce((s, r) => s + Math.abs(r.signedQty), 0);

  // Counterparty breakdown — where stock goes to / comes from.
  const partners = new Map<string, { sent: number; received: number }>();
  for (const r of rows) {
    const id = r.counterpartyWarehouseId ?? "";
    const p = partners.get(id) ?? { sent: 0, received: 0 };
    if (r.movement.type === "transfer_out") p.sent += Math.abs(r.signedQty);
    else p.received += Math.abs(r.signedQty);
    partners.set(id, p);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="am-kpi-grid" data-count="4" role="list" aria-label="KPIs">
        {[
          { id: "sent", icon: ArrowUpRight, tone: "blue" as const, label: twx(locale, "whx.d.tr.sent"), value: formatCount(qty(sent), locale), footer: `${formatCount(sent.length, locale)} ${twx(locale, "whx.d.kpi.moves")}` },
          { id: "received", icon: ArrowDownLeft, tone: "green" as const, label: twx(locale, "whx.d.tr.received"), value: formatCount(qty(received), locale), footer: `${formatCount(received.length, locale)} ${twx(locale, "whx.d.kpi.moves")}` },
          { id: "net", icon: ArrowLeftRight, tone: "purple" as const, label: twx(locale, "whx.flow.net"), value: signed(qty(received) - qty(sent), locale), footer: twx(locale, "whx.d.tr.title") },
          { id: "partners", icon: Warehouse, tone: "orange" as const, label: twx(locale, "whx.col.counterparty"), value: formatCount([...partners.keys()].filter(Boolean).length, locale), footer: twx(locale, "whx.kpi.warehouses") },
        ].map(({ id, ...k }) => (
          <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
            <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
          </div>
        ))}
      </div>
      <TableCard
        title={twx(locale, "whx.d.tr.title")}
        icon={ArrowLeftRight}
        action={
          warehouse.status === "active" ? (
            <Link href={stockOpHref("transfer", warehouse.id)} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
              <ArrowLeftRight className="size-3.5" aria-hidden />
              {twx(locale, "whx.d.tr.new")}
            </Link>
          ) : null
        }
      >
        {rows.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} label={twx(locale, "whx.d.tr.empty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[720px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{twx(locale, "whx.col.date")}</th>
                  <th className={TH}>{twx(locale, "whx.col.counterparty")}</th>
                  <th className={TH}>{twx(locale, "whx.col.item")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.qty")}</th>
                  <th className={TH}>{twx(locale, "whx.col.reference")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 100).map((r) => {
                  const m = r.movement;
                  const out = m.type === "transfer_out";
                  const cp = r.counterpartyWarehouseId ? whById.get(r.counterpartyWarehouseId) : undefined;
                  const item = itemsById.get(m.itemId);
                  return (
                    <tr key={m.id} className="border-t border-[var(--am-border-default)] hover:bg-[var(--am-surface-page)]">
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                        <Link href={stockMovementDetailsHref(m.id)} className="am-focus-ring rounded font-semibold text-[var(--am-blue-700)] hover:underline">
                          {formatDateTime(m.createdAt, locale)}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]",
                              out ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
                            )}
                            aria-hidden
                          >
                            {out ? <ArrowUpRight className="size-3.5" /> : <ArrowDownLeft className="size-3.5" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[11px] text-[var(--am-text-muted)]">{twx(locale, out ? "whx.d.tr.outbound" : "whx.d.tr.inbound")}</span>
                            {cp ? (
                              <Link href={warehouseDetailsHref(cp.id)} className="am-focus-ring block truncate font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]">
                                {warehouseName(cp, locale)}
                              </Link>
                            ) : (
                              <span className="font-bold text-[var(--am-text-muted)]">—</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {item ? (
                          <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring block truncate font-semibold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]">
                            {itemName(item, locale)} <span className="text-[11px] font-normal text-[var(--am-text-muted)]" dir="ltr">{item.itemCode}</span>
                          </Link>
                        ) : (
                          m.itemId
                        )}
                      </td>
                      <td className={cn(NUM, "font-extrabold", out ? "text-[var(--am-blue-700)]" : "text-[var(--am-success-600)]")} dir="ltr">
                        {signed(r.signedQty, locale)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        <Link href={`/stock-transfers?xfer=${encodeURIComponent(m.id)}`} className="am-focus-ring font-bold text-[var(--am-blue-700)] hover:underline">
                          {m.referenceId || m.id.slice(0, 10)}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </TableCard>
    </div>
  );
}

/* ─────────────────────────── Stocktaking tab ─────────────────────────── */

function StocktakingTab({ warehouse }: { warehouse: WarehouseRecord }) {
  const { locale } = useLocale();
  useStocktakingSessions();
  const summary = buildWarehouseStocktakingSummary(warehouse.id);
  const tiles = [
    { id: "sessions", icon: ClipboardList, tone: "blue" as const, label: twx(locale, "whx.d.stk.sessions"), value: formatCount(summary.sessionCount, locale) },
    { id: "open", icon: ClipboardCheck, tone: "purple" as const, label: twx(locale, "whx.d.stk.open"), value: formatCount(summary.openSessions, locale) },
    { id: "review", icon: FileText, tone: "orange" as const, label: twx(locale, "whx.d.stk.review"), value: formatCount(summary.underReview, locale) },
    { id: "variance", icon: TriangleAlert, tone: summary.unresolvedVarianceLines > 0 ? ("red" as const) : ("green" as const), label: twx(locale, "whx.d.stk.unresolved"), value: formatCount(summary.unresolvedVarianceLines, locale) },
    {
      id: "posted",
      icon: ShieldCheck,
      tone: "green" as const,
      label: twx(locale, "whx.d.stk.posted"),
      value: formatCount(summary.postedAdjustments, locale),
      footer: summary.lastStocktakingAt ? `${twx(locale, "whx.d.stk.last")}: ${formatIsoDate(summary.lastStocktakingAt.slice(0, 10), locale)}` : undefined,
    },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="am-kpi-grid" data-count="5" role="list" aria-label="KPIs">
        {tiles.map(({ id, ...k }) => (
          <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
            <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
          </div>
        ))}
      </div>
      <TableCard
        title={twx(locale, "whx.d.stk.title")}
        icon={ClipboardCheck}
        action={
          <div className="flex flex-wrap gap-1.5">
            <Link href={`/stocktaking?warehouse=${encodeURIComponent(warehouse.id)}`} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              {twx(locale, "whx.d.stk.list")}
            </Link>
            {warehouse.status === "active" ? (
              <Link href={stockOpHref("stocktaking", warehouse.id)} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
                <ClipboardCheck className="size-3.5" aria-hidden />
                {twx(locale, "whx.d.stk.new")}
              </Link>
            ) : null}
          </div>
        }
      >
        {summary.sessions.length === 0 ? (
          <EmptyState icon={ClipboardCheck} label={twx(locale, "whx.d.stk.empty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[720px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{twx(locale, "whx.col.sessions")}</th>
                  <th className={TH}>{twx(locale, "whx.col.kind")}</th>
                  <th className={TH}>{twx(locale, "whx.col.status")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.col.lines")}</th>
                  <th className={cn(TH, "text-end")}>{twx(locale, "whx.d.stk.unresolved")}</th>
                  <th className={TH}>{twx(locale, "whx.col.date")}</th>
                </tr>
              </thead>
              <tbody>
                {summary.sessions.map((s) => {
                  const sum = summarizeStocktaking(s);
                  return (
                    <RecordTableRow key={s.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={stocktakingDetailsHref(s.id)} label={s.number}>
                          <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
                            {s.number}
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5 text-[12px] font-semibold text-[var(--am-text-primary)]">{twx(locale, `whx.d.stk.kind.${s.kind}` as WarehousesHubKey)}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={stocktakingStatusLabel(locale, s.status)} tone={stocktakingStatusTone(s.status)} />
                      </td>
                      <td className={cn(NUM, "text-[var(--am-text-primary)]")}>
                        <span className="font-bold">{formatCount(sum.counted, locale)}</span>
                        <span className="text-[var(--am-text-muted)]"> / {formatCount(sum.total, locale)}</span>
                      </td>
                      <td className={cn(NUM, sum.shortageLines + sum.surplusLines > 0 ? "font-bold text-[var(--am-danger-600)]" : "text-[var(--am-text-secondary)]")}>
                        {formatCount(sum.shortageLines + sum.surplusLines, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(s.createdAt, locale)}</td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </TableCard>
    </div>
  );
}

/* ─────────────────────────── Activity tab ─────────────────────────── */

function ActivityTab({ warehouseId }: { warehouseId: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => e.entityType === "warehouse" && e.entityId === warehouseId);
  return (
    <TableCard title={twx(locale, "whx.d.act.title")} icon={Activity}>
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={twx(locale, "whx.d.act.empty")} />
      ) : (
        <ol className="flex flex-col px-3.5 py-2">
          {rows.map((ev) => (
            <li key={ev.id} className="flex gap-3 py-2.5 ps-1">
              <span className="mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CalendarClock className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 border-b border-[var(--am-border-default)] pb-2.5">
                <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  <span>{formatDateTime(ev.createdAt, locale)}</span>
                  {" · "}
                  {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </TableCard>
  );
}

/* ─────────────────────────── New operation menu ─────────────────────────── */

function NewOperationMenu({ warehouseId, disabled }: { warehouseId: string; disabled: boolean }) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const ops: StockOpId[] = ["receiveGoods", "receive", "issue", "transfer", "adjust", "opening", "stocktaking"];
  return (
    <div className="relative">
      <button
        type="button"
        className={BANNER_BUTTON_CLASS}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="menu"
        title={disabled ? twx(locale, "whx.ops.inactive") : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Boxes className="size-3.5" aria-hidden />
        <span className="max-sm:sr-only">{twx(locale, "whx.ops.new")}</span>
        <ChevronDown className="size-3.5" aria-hidden />
      </button>
      {open ? (
        <DropdownPanel role="menu" className="min-w-[13rem] py-1" onDismiss={() => setOpen(false)}>
          {ops.map((op) => {
            const Icon = STOCK_OP_ICONS[op];
            return (
              <Link
                key={op}
                role="menuitem"
                href={stockOpHref(op, warehouseId)}
                onClick={() => setOpen(false)}
                className="am-focus-ring flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)]"
              >
                <Icon className="size-4 text-[var(--am-blue-700)]" aria-hidden />
                {twx(locale, `whx.ops.${op}` as WarehousesHubKey)}
              </Link>
            );
          })}
        </DropdownPanel>
      ) : null}
    </div>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function WarehouseDetailsInner({ warehouseId }: { warehouseId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const persona = useDemoPersona();
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const items = useItems();
  const ready = mounted && whHydrated && itemsHydrated;
  const canSeeValue = mounted ? canViewCostClass("item_cost", persona) : false;

  const initial = resolveTab(searchParams.get("tab"));
  const [tab, setTab] = useState<Tab>(initial.tab);
  const [group, setGroup] = useState<GroupFilter>(initial.group);
  const [dialog, setDialog] = useState<WarehouseDialogState>(null);

  const warehouse = ready ? warehouses.find((w) => w.id === warehouseId) : undefined;
  const whById = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const profile = useMemo(
    () => (warehouse ? buildWarehouseProfile({ warehouseId: warehouse.id, balances, movements, items }) : null),
    [warehouse, balances, movements, items],
  );
  const readyOpening = useMemo(() => (warehouse ? listReadyOpeningCandidates(warehouse.id, items).length : 0), [warehouse, items]);

  function selectTab(next: Tab, nextGroup: GroupFilter = "all") {
    setTab(next);
    setGroup(nextGroup);
    router.replace(warehouseDetailsHref(warehouseId, next === "overview" ? undefined : { tab: next }), { scroll: false });
  }

  if (!ready) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="am-kpi-grid" data-count="6" data-compact="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-[88px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
          ))}
        </div>
        <span className="sr-only">{twx(locale, "whx.d.loading")}</span>
      </PageFrame>
    );
  }

  if (!warehouse || !profile) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={Warehouse} label={twx(locale, "whx.d.notFound")} />
        <Link href="/warehouses" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {twx(locale, "whx.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const name = warehouseName(warehouse, locale);
  const active = warehouse.status === "active";
  const KindIcon = WAREHOUSE_KIND_ICON[warehouse.kind] ?? Warehouse;
  const address = locale === "ar" ? warehouse.addressAr || warehouse.addressEn : warehouse.addressEn || warehouse.addressAr;
  const t = profile.totals;
  const w = profile.window;
  const days = String(w.days);

  const kpis = [
    {
      id: "qty",
      icon: Layers,
      tone: "blue" as const,
      label: twx(locale, "whx.d.kpi.qty"),
      value: formatCount(t.totalQty, locale),
      footer: `${twx(locale, "whx.d.kpi.qtyFoot")}: ${formatCount(t.distinctItems, locale)}`,
    },
    {
      id: "value",
      icon: Coins,
      tone: "purple" as const,
      label: twx(locale, "whx.d.kpi.value"),
      value: !canSeeValue ? twx(locale, "whx.valueHidden") : t.valueUsd != null ? usd(t.valueUsd, locale) : "—",
      footer: !canSeeValue
        ? twx(locale, "whx.valueHiddenFoot")
        : t.pricedLines === 0
          ? twx(locale, "whx.d.kpi.valueNone")
          : t.unpricedLines > 0
            ? `${twx(locale, "whx.d.kpi.valueUnpriced")}: ${formatCount(t.unpricedLines, locale)}`
            : egp(t.valueEgp, locale),
    },
    {
      id: "low",
      icon: TriangleAlert,
      tone: t.low + t.out > 0 ? ("red" as const) : ("green" as const),
      label: twx(locale, "whx.d.kpi.low"),
      value: formatCount(t.low, locale),
      footer: `${twx(locale, "whx.d.kpi.lowFoot")}: ${formatCount(t.out, locale)}`,
    },
    {
      id: "in",
      icon: ArrowDownLeft,
      tone: "green" as const,
      label: twx(locale, "whx.d.kpi.in").replace("{days}", days),
      value: signed(w.inbound, locale),
      footer: `${formatCount(profile.byGroup.receipt, locale)} ${twx(locale, "whx.mv.receipt")}`,
    },
    {
      id: "out",
      icon: ArrowUpRight,
      tone: "orange" as const,
      label: twx(locale, "whx.d.kpi.out").replace("{days}", days),
      value: signed(-w.outbound, locale),
      footer: `${formatCount(w.movements, locale)} ${twx(locale, "whx.d.kpi.moves")}`,
    },
    {
      id: "last",
      icon: CalendarClock,
      tone: "blue" as const,
      label: twx(locale, "whx.d.kpi.last"),
      value: profile.lastMovementAt ? formatIsoDate(profile.lastMovementAt.slice(0, 10), locale) : "—",
      footer: profile.lastMovementAt ? formatDateTime(profile.lastMovementAt, locale) : twx(locale, "whx.d.kpi.lastNone"),
    },
  ];

  const tabCount: Partial<Record<Tab, number>> = {
    items: t.distinctItems,
    movements: profile.movements.length,
    transfers: profile.byGroup.transfer,
  };

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/warehouses" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {twx(locale, "whx.d.back")}
              </Link>
            }
            title={name}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span dir="ltr" className="font-bold text-white">
                  {warehouse.code}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {twx(locale, active ? "whx.status.active" : "whx.status.inactive")}
                </span>
                <span className="text-white/80">{kindLabel(locale, warehouse.kind)}</span>
                {address ? (
                  <span className="inline-flex items-center gap-1 text-white/75">
                    <MapPin className="size-3" aria-hidden />
                    {address}
                  </span>
                ) : null}
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
                <KindIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ type: "edit", warehouse })} aria-label={twx(locale, "whx.d.edit")}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{twx(locale, "whx.d.edit")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => setDialog({ type: "status", warehouse })}
                  aria-label={twx(locale, active ? "whx.d.deactivate" : "whx.d.activate")}
                >
                  <Power className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{twx(locale, active ? "whx.d.deactivate" : "whx.d.activate")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog({ type: "delete", warehouse })} aria-label={twx(locale, "whx.d.delete")}>
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{twx(locale, "whx.d.delete")}</span>
                </button>
                <NewOperationMenu warehouseId={warehouse.id} disabled={!active} />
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

        {!active ? (
          <p
            role="status"
            className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-semibold text-[var(--am-danger-600)]"
          >
            <Power className="size-4 shrink-0" aria-hidden />
            {twx(locale, "whx.d.inactiveBanner")}
          </p>
        ) : null}

        {active && t.distinctItems === 0 && readyOpening > 0 ? (
          <div className="relative z-[1] flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
            <span className="min-w-0 flex-1">{twx(locale, "whx.d.seedNotice").replace("{count}", formatCount(readyOpening, locale))}</span>
            <Link href={stockOpHref("opening", warehouse.id)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              {twx(locale, "whx.d.postOpening")}
            </Link>
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label={name}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)]"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const selected = tab === id;
            const count = tabCount[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(id)}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  selected
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {twx(locale, `whx.d.tab.${id}` as WarehousesHubKey)}
                {count != null && count > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10.5px] font-extrabold tabular-nums",
                      selected ? "bg-white/20 text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                    )}
                  >
                    {formatCount(count, locale)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative z-[1]" dir={dir}>
          {tab === "overview" ? (
            <OverviewTab warehouse={warehouse} profile={profile} canSeeValue={canSeeValue} whById={whById} onAllMovements={() => selectTab("movements")} />
          ) : null}
          {tab === "items" ? <StockTab warehouse={warehouse} profile={profile} canSeeValue={canSeeValue} /> : null}
          {tab === "movements" ? <MovementsTab key={group} warehouse={warehouse} profile={profile} whById={whById} initialGroup={group} /> : null}
          {tab === "transfers" ? <TransfersTab warehouse={warehouse} profile={profile} whById={whById} /> : null}
          {tab === "stocktaking" ? <StocktakingTab warehouse={warehouse} /> : null}
          {tab === "activity" ? <ActivityTab warehouseId={warehouse.id} /> : null}
        </div>

        <HonestyNote className="relative z-[1]" />
      </div>

      <WarehouseDialogs state={dialog} onChange={setDialog} onDeleted={() => router.push("/warehouses")} openCreatedRecord={false} />
    </PageFrame>
  );
}

export function WarehouseDetailsView({ warehouseId }: { warehouseId: string }) {
  return (
    <ToastProvider>
      <WarehouseDetailsInner warehouseId={warehouseId} />
    </ToastProvider>
  );
}
