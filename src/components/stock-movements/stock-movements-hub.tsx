"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  ClipboardList,
  Download,
  Flame,
  History,
  PieChart as PieIcon,
  Scale,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { NUM, Note, Pager, qtyTone, TableCard, TYPE_COLORS } from "@/components/stock-movements/movements-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { FlowChart } from "@/components/warehouses/warehouses-overview";
import {
  EmptyState,
  FLOW_COLORS,
  itemName,
  ItemThumb,
  MovementBadge,
  SEARCH_CLASS,
  SegmentedTabs,
  SELECT_CLASS,
  signed,
  TH,
  THEAD,
  usd,
  WAREHOUSE_SERIES,
  warehouseName,
} from "@/components/warehouses/warehouses-shared";
import { tsm, type StockMovementsHubKey } from "@/i18n/stock-movements-hub";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  allTimePeriod,
  buildBalanceTrail,
  buildLedgerRows,
  buildMovementsHub,
  MOVEMENT_GROUPS,
  MOVEMENT_TYPES,
  type LedgerRow,
  type MovementsHubReport,
} from "@/lib/inventory/stock-movements-hub";
import { useStockMovements, useWarehouseStock, type StockMovement } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { itemDetailsHref, stockMovementDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { resolveMovementDocumentLink } from "@/lib/stocktaking-integration";
import { useClientMounted } from "@/lib/use-client-mounted";
import type { MovementKindGroup } from "@/lib/warehouses/warehouses-hub";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type { WarehouseRecord, WarehouseStockBalance } from "@/types/warehouse";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const NO_WAREHOUSES: readonly WarehouseRecord[] = [];
const NO_BALANCES: readonly WarehouseStockBalance[] = [];
const NO_MOVEMENTS: readonly StockMovement[] = [];
const NO_ITEMS: readonly CatalogItem[] = [];
const PAGE = 20;

type WhMap = Map<string, WarehouseRecord>;
type ItemMap = Map<string, CatalogItem>;
type GroupFilter = MovementKindGroup | "all";

function customRange(from: string, to: string): DateRangeValue {
  return { preset: "custom", start: new Date(`${from}T00:00:00`), end: new Date(`${to}T23:59:59`) };
}

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: MovementsHubReport }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const tiles = [
    {
      id: "moves",
      icon: Activity,
      tone: "blue" as const,
      label: tsm(locale, "smx.kpi.movements"),
      value: formatCount(t.movements, locale),
      footer: `${tsm(locale, "smx.kpi.movementsFoot")}: ${formatCount(t.items, locale)}`,
    },
    {
      id: "in",
      icon: ArrowDownLeft,
      tone: "green" as const,
      label: tsm(locale, "smx.kpi.in"),
      value: signed(t.inbound, locale),
      footer: `${tsm(locale, "smx.kpi.inFoot")}: ${formatCount(t.receipts, locale)}`,
    },
    {
      id: "out",
      icon: ArrowUpRight,
      tone: "orange" as const,
      label: tsm(locale, "smx.kpi.out"),
      value: signed(-t.outbound, locale),
      footer: `${tsm(locale, "smx.kpi.outFoot")}: ${formatCount(t.issues, locale)}`,
    },
    {
      id: "net",
      icon: Scale,
      tone: t.net < 0 ? ("red" as const) : ("purple" as const),
      label: tsm(locale, "smx.kpi.net"),
      value: signed(t.net, locale),
      footer: tsm(locale, "smx.kpi.netFoot"),
    },
    {
      id: "transfers",
      icon: ArrowLeftRight,
      tone: "purple" as const,
      label: tsm(locale, "smx.kpi.transfers"),
      value: formatCount(t.transfers, locale),
      footer: `${tsm(locale, "smx.kpi.transfersFoot")}: ${formatCount(t.transferQty, locale)}`,
      href: "/stock-transfers",
    },
    {
      id: "adj",
      icon: SlidersHorizontal,
      tone: "orange" as const,
      label: tsm(locale, "smx.kpi.adjustments"),
      value: formatCount(t.adjustments, locale),
      footer: (
        <span dir="ltr" className="tabular-nums">
          {signed(t.adjustUp, locale)} · {signed(-t.adjustDown, locale)}
        </span>
      ),
      href: "/stock-adjustments",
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

/* ─────────────────────────── Mid cards ─────────────────────────── */

function TypeCard({ hub, onPick }: { hub: MovementsHubReport; onPick: (g: GroupFilter) => void }) {
  const { locale } = useLocale();
  const slices = MOVEMENT_TYPES.map((t) => ({
    id: t,
    name: twx(locale, `whx.mv.${t}` as WarehousesHubKey),
    value: hub.byType[t].count,
    color: TYPE_COLORS[t],
  })).filter((s) => s.value > 0);
  const total = hub.totals.movements;
  return (
    <DashboardCard
      title={tsm(locale, "smx.type.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
          <svg viewBox="0 0 128 128" className="size-[104px] -rotate-90" aria-hidden>
            <circle cx="64" cy="64" r="42" fill="none" stroke="color-mix(in srgb, var(--am-blue-700) 14%, var(--am-surface-page))" strokeWidth="14" />
          </svg>
          <p className="max-w-[16rem] text-[12px] font-medium text-[var(--am-text-secondary)]">{tsm(locale, "smx.type.empty")}</p>
        </div>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <button
                type="button"
                dir="ltr"
                className="am-focus-ring rounded tabular-nums hover:text-[var(--am-blue-700)] hover:underline"
                onClick={() => onPick(s.id === "transfer_in" || s.id === "transfer_out" ? "transfer" : (s.id as MovementKindGroup))}
                aria-label={`${s.name}: ${formatCount(s.value, locale)}`}
              >
                {formatCount(s.value, locale)}
              </button>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tsm(locale, "smx.type.center")}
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

function FlowCard({ hub }: { hub: MovementsHubReport }) {
  const { locale } = useLocale();
  const legend = [
    { key: "in", color: FLOW_COLORS.inbound, label: twx(locale, "whx.flow.in") },
    { key: "out", color: FLOW_COLORS.outbound, label: twx(locale, "whx.flow.out") },
    { key: "net", color: FLOW_COLORS.net, label: twx(locale, "whx.flow.net") },
  ];
  return (
    <DashboardCard
      title={tsm(locale, "smx.flow.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="hidden items-center gap-3 xl:flex">
          {legend.map((l) => (
            <li key={l.key} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden />
              {l.label}
            </li>
          ))}
        </ul>
      }
    >
      <FlowChart points={hub.trend} bucket={hub.trendBucket} emptyLabel={tsm(locale, "smx.flow.empty")} />
      <p className="text-end text-[10.5px] font-medium text-[var(--am-text-muted)]">{tsm(locale, "smx.flow.basis")}</p>
    </DashboardCard>
  );
}

function WarehouseActivityCard({ hub, whById, onPick }: { hub: MovementsHubReport; whById: WhMap; onPick: (id: string) => void }) {
  const { locale } = useLocale();
  const rows = hub.byWarehouse.slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.inbound + r.outbound));
  return (
    <DashboardCard
      title={tsm(locale, "smx.wh.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-1 p-3"
    >
      {rows.length === 0 ? (
        <EmptyState icon={BarChart3} label={tsm(locale, "smx.wh.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col justify-around gap-2">
          {rows.map((r, i) => {
            const w = whById.get(r.warehouseId);
            const inPct = (r.inbound / max) * 100;
            const outPct = (r.outbound / max) * 100;
            return (
              <li key={r.warehouseId} className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <button
                    type="button"
                    className="am-focus-ring flex min-w-0 items-center gap-1.5 rounded font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]"
                    onClick={() => onPick(r.warehouseId)}
                  >
                    <span className="size-2 shrink-0 rounded-full" style={{ background: WAREHOUSE_SERIES[i % WAREHOUSE_SERIES.length] }} aria-hidden />
                    <span className="truncate">{w ? warehouseName(w, locale) : r.warehouseId}</span>
                  </button>
                  <span className="shrink-0 text-[11px] text-[var(--am-text-muted)]">
                    {formatCount(r.movements, locale)} {tsm(locale, "smx.wh.moves")}
                  </span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span style={{ width: `${inPct}%`, background: FLOW_COLORS.inbound }} />
                  <span style={{ width: `${outPct}%`, background: FLOW_COLORS.outbound }} />
                </div>
                <div className="mt-0.5 flex justify-between text-[10.5px] font-semibold tabular-nums" dir="ltr">
                  <span className="text-[var(--am-success-600)]">{signed(r.inbound, locale)}</span>
                  <span className="text-[var(--am-blue-700)]">{signed(-r.outbound, locale)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Ledger ─────────────────────────── */

function ReferenceCell({ m }: { m: StockMovement }) {
  const doc = resolveMovementDocumentLink(m);
  if (doc?.href) {
    return (
      <Link href={doc.href} className="am-focus-ring relative z-[2] rounded font-mono font-bold text-[var(--am-blue-700)] hover:underline" data-row-ignore>
        {doc.id}
      </Link>
    );
  }
  return <span className="font-mono text-[var(--am-text-secondary)]">{m.referenceId || "—"}</span>;
}

function CounterpartyCell({ row, whById }: { row: LedgerRow; whById: WhMap }) {
  const { locale } = useLocale();
  const cp = row.counterpartyWarehouseId ? whById.get(row.counterpartyWarehouseId) : undefined;
  if (!cp) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <Link
      href={warehouseDetailsHref(cp.id)}
      className="am-focus-ring relative z-[2] inline-flex items-center gap-1 rounded font-semibold text-[var(--am-blue-700)] hover:underline"
      data-row-ignore
    >
      {row.movement.type === "transfer_out" ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownLeft className="size-3.5" aria-hidden />}
      {warehouseName(cp, locale)}
    </Link>
  );
}

function LedgerCard({
  rows,
  totalAll,
  group,
  setGroup,
  query,
  setQuery,
  warehouseId,
  setWarehouseId,
  itemId,
  setItemId,
  warehouses,
  itemOptions,
  whById,
  itemsById,
  canSeeValue,
  countsByGroup,
  page,
  setPage,
}: {
  rows: LedgerRow[];
  totalAll: number;
  group: GroupFilter;
  setGroup: (g: GroupFilter) => void;
  query: string;
  setQuery: (q: string) => void;
  warehouseId: string;
  setWarehouseId: (id: string) => void;
  itemId: string;
  setItemId: (id: string) => void;
  warehouses: readonly WarehouseRecord[];
  itemOptions: { id: string; label: string; secondary?: string; keywords?: string }[];
  whById: WhMap;
  itemsById: ItemMap;
  canSeeValue: boolean;
  countsByGroup: Record<MovementKindGroup, number>;
  page: number;
  setPage: (p: number) => void;
}) {
  const { locale } = useLocale();
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE));
  const safePage = Math.min(page, pageCount);
  const paged = rows.slice((safePage - 1) * PAGE, safePage * PAGE);

  return (
    <TableCard
      title={tsm(locale, "smx.ledger.title")}
      icon={History}
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 basis-full sm:basis-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tsm(locale, "smx.ledger.search")}
              aria-label={tsm(locale, "smx.ledger.search")}
              className={cn(SEARCH_CLASS, "sm:w-[15rem]")}
            />
          </div>
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label={tsm(locale, "smx.col.warehouse")}
            className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:flex-none")}
          >
            <option value="">{tsm(locale, "smx.ledger.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {warehouseName(w, locale)}
              </option>
            ))}
          </select>
          <div className="min-w-0 flex-1 sm:w-[13rem] sm:flex-none [&_button]:h-8 [&_button]:text-[12px]">
            <SearchableEntitySelect
              value={itemId}
              onChange={setItemId}
              options={itemOptions}
              label={tsm(locale, "smx.ledger.item")}
              placeholder={tsm(locale, "smx.ledger.allItems")}
              scannable
            />
          </div>
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={group}
          onChange={setGroup}
          label={tsm(locale, "smx.col.type")}
          options={[
            { id: "all" as const, label: twx(locale, "whx.mv.all") },
            ...MOVEMENT_GROUPS.map((g) => ({ id: g, label: twx(locale, `whx.mv.${g}` as WarehousesHubKey), count: countsByGroup[g] })),
          ]}
        />
      </div>
      {totalAll === 0 ? (
        <EmptyState icon={History} label={tsm(locale, "smx.ledger.empty")} />
      ) : rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tsm(locale, "smx.ledger.noMatch")}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[1080px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tsm(locale, "smx.col.date")}</th>
                  <th className={TH}>{tsm(locale, "smx.col.type")}</th>
                  <th className={TH}>{tsm(locale, "smx.col.item")}</th>
                  <th className={TH}>{tsm(locale, "smx.col.warehouse")}</th>
                  <th className={cn(TH, "text-end")}>{tsm(locale, "smx.col.qty")}</th>
                  <th className={cn(TH, "text-end")}>{tsm(locale, "smx.col.balance")}</th>
                  {canSeeValue ? <th className={cn(TH, "text-end")}>{tsm(locale, "smx.col.value")}</th> : null}
                  <th className={TH}>{tsm(locale, "smx.col.counterparty")}</th>
                  <th className={TH}>{tsm(locale, "smx.col.reference")}</th>
                  <th className={TH}>{tsm(locale, "smx.col.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r) => {
                  const m = r.movement;
                  const item = itemsById.get(m.itemId);
                  const wh = whById.get(m.warehouseId);
                  return (
                    <RecordTableRow key={m.id}>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                        <StretchedRecordLink href={stockMovementDetailsHref(m.id)} label={`${tsm(locale, "smx.ledger.open")} ${item ? itemName(item, locale) : m.itemId}`}>
                          <span className="font-semibold text-[var(--am-blue-700)]">{formatDateTime(m.createdAt, locale)}</span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <MovementBadge type={m.type} />
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2.5">
                          <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? m.itemId} />
                          <span className="min-w-0">
                            <span className="block max-w-[220px] truncate font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : m.itemId}</span>
                            <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {item?.itemCode ?? "—"}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-2.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">{wh ? warehouseName(wh, locale) : m.warehouseId}</td>
                      <td className={cn(NUM, "font-extrabold", qtyTone(r.signedQty))} dir="ltr">
                        {signed(r.signedQty, locale)}
                      </td>
                      <td className={cn(NUM, "text-[12px] text-[var(--am-text-secondary)]")} dir="ltr">
                        {formatCount(r.before, locale)}
                        <ArrowRight className="mx-1 inline size-3 text-[var(--am-text-muted)]" aria-hidden />
                        <span className="font-bold text-[var(--am-text-primary)]">{formatCount(r.after, locale)}</span>
                      </td>
                      {canSeeValue ? (
                        <td className={cn(NUM, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                          {usd(r.valueUsd, locale)}
                        </td>
                      ) : null}
                      <td className="px-3 py-2.5 text-[12px]">
                        <CounterpartyCell row={r} whById={whById} />
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px]" dir="ltr">
                        <ReferenceCell m={m} />
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]" title={m.reason}>
                        {m.reason || "—"}
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {paged.map((r) => {
              const m = r.movement;
              const item = itemsById.get(m.itemId);
              const wh = whById.get(m.warehouseId);
              return (
                <li key={m.id}>
                  <RecordCardLink href={stockMovementDetailsHref(m.id)} label={item ? itemName(item, locale) : m.itemId} className="flex items-center gap-3 px-3.5 py-3">
                    <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? m.itemId} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : m.itemId}</span>
                        <span className={cn("shrink-0 text-[13px] font-extrabold tabular-nums", qtyTone(r.signedQty))} dir="ltr">
                          {signed(r.signedQty, locale)}
                        </span>
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[var(--am-text-muted)]">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <MovementBadge type={m.type} />
                          <span className="truncate">{wh ? warehouseName(wh, locale) : m.warehouseId}</span>
                        </span>
                        <span className="shrink-0 tabular-nums" dir="ltr">
                          {formatCount(r.before, locale)} → {formatCount(r.after, locale)}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(m.createdAt, locale)}</span>
                    </span>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>
          <Pager page={safePage} pageCount={pageCount} total={rows.length} size={PAGE} onPage={setPage} />
        </>
      )}
    </TableCard>
  );
}

function TopItemsCard({ hub, itemsById }: { hub: MovementsHubReport; itemsById: ItemMap }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tsm(locale, "smx.items.title")}
      icon={<Flame className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {hub.topItems.length === 0 ? (
        <EmptyState icon={Flame} label={tsm(locale, "smx.items.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {hub.topItems.map((r) => {
            const item = itemsById.get(r.itemId);
            return (
              <li key={r.itemId}>
                <RecordCardLink
                  href={item ? itemDetailsHref(item.itemCode) : "/items"}
                  label={item ? itemName(item, locale) : r.itemId}
                  className="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? r.itemId} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? itemName(item, locale) : r.itemId}</span>
                      <span className="shrink-0 text-[11px] font-bold text-[var(--am-text-secondary)]">
                        {formatCount(r.movements, locale)} {tsm(locale, "smx.wh.moves")}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] tabular-nums" dir="ltr">
                      <span className="text-[var(--am-text-muted)]">{item?.itemCode ?? ""}</span>
                      <span>
                        <span className="font-bold text-[var(--am-success-600)]">{signed(r.inbound, locale)}</span>
                        <span className="mx-1 text-[var(--am-text-muted)]">·</span>
                        <span className="font-bold text-[var(--am-blue-700)]">{signed(-r.outbound, locale)}</span>
                      </span>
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

/* ─────────────────────────── Page ─────────────────────────── */

function StockMovementsHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const persona = useDemoPersona();
  const allWarehouses = useWarehouses();
  const allBalances = useWarehouseStock();
  const allMovements = useStockMovements();
  const allItems = useItems();
  const ready = mounted && whHydrated && itemsHydrated;
  const warehouses = ready ? allWarehouses : NO_WAREHOUSES;
  const balances = ready ? allBalances : NO_BALANCES;
  const movements = ready ? allMovements : NO_MOVEMENTS;
  const items = ready ? allItems : NO_ITEMS;
  const canSeeValue = mounted ? canViewCostClass("item_cost", persona) : false;

  // Deep links kept from the old directory: ?item= (id or code), ?warehouse=, ?m= (movement).
  const deepItem = (searchParams.get("item") ?? "").trim();
  const deepWh = (searchParams.get("warehouse") ?? "").trim();
  const deepMovement = (searchParams.get("m") ?? "").trim();
  const hasDeepFilter = Boolean(deepItem || deepWh);

  useEffect(() => {
    if (deepMovement) router.replace(stockMovementDetailsHref(deepMovement));
  }, [deepMovement, router]);

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [periodTouched, setPeriodTouched] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [group, setGroup] = useState<GroupFilter>("all");
  const [query, setQuery] = useState("");
  const [warehouseId, setWarehouseId] = useState(deepWh);
  const [itemPick, setItemPick] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const resolvedDeepItem = deepItem ? (items.find((i) => i.id === deepItem || i.itemCode === deepItem)?.id ?? "") : "";
  const itemId = itemPick ?? resolvedDeepItem;

  // A deep link opens on the full history, not just this year.
  const today = todayIsoDate();
  const effectivePeriod = hasDeepFilter && !periodTouched ? customRange(allTimePeriod(movements, today).from, today) : period;
  const from = isoDateString(effectivePeriod.start);
  const to = isoDateString(effectivePeriod.end);

  const hub = useMemo(() => buildMovementsHub({ movements, period: { from, to } }), [movements, from, to]);
  const trail = useMemo(() => buildBalanceTrail(movements, balances), [movements, balances]);
  const whById = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i] as const)), [items]);

  const baseFilters = { period: { from, to }, warehouseId: warehouseId || undefined, itemId: itemId || undefined, query };
  const filteredAllGroups = useMemo(
    () => buildLedgerRows({ movements, balances, items, warehouses, trail, filters: baseFilters }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [movements, balances, items, warehouses, trail, from, to, warehouseId, itemId, query],
  );
  const rows = group === "all" ? filteredAllGroups : filteredAllGroups.filter((r) => r.group === group);
  const countsByGroup = { receipt: 0, issue: 0, transfer: 0, adjustment: 0 } as Record<MovementKindGroup, number>;
  for (const r of filteredAllGroups) countsByGroup[r.group] += 1;

  const movedItemIds = useMemo(() => new Set(movements.map((m) => m.itemId)), [movements]);
  const itemOptions = useMemo(
    () => [
      { id: "", label: tsm(locale, "smx.ledger.allItems") },
      ...items
        .filter((i) => movedItemIds.has(i.id))
        .map((i) => ({
          id: i.id,
          label: itemName(i, locale),
          secondary: i.itemCode,
          keywords: `${i.itemCode} ${i.partNumber ?? ""} ${i.oemNumber ?? ""} ${i.barcode ?? ""} ${i.nameEn} ${i.nameAr}`,
        })),
    ],
    [items, movedItemIds, locale],
  );

  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };

  function scrollToLedger() {
    document.getElementById("smx-ledger")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header: StockMovementsHubKey[] = [
      "smx.col.date",
      "smx.col.type",
      "smx.col.item",
      "smx.col.warehouse",
      "smx.col.qty",
      "smx.col.before",
      "smx.col.after",
      "smx.col.counterparty",
      "smx.col.reference",
      "smx.col.reason",
    ];
    const cols = [
      tsm(locale, "smx.d.id"),
      ...header.map((k) => tsm(locale, k)),
      ...(canSeeValue ? [`${tsm(locale, "smx.col.value")} (USD)`] : []),
    ];
    const lines = [cols.map(cell).join(",")];
    for (const r of rows) {
      const m = r.movement;
      const item = itemsById.get(m.itemId);
      const cp = r.counterpartyWarehouseId ? whById.get(r.counterpartyWarehouseId) : undefined;
      lines.push(
        [
          m.id,
          formatDateTime(m.createdAt, locale),
          twx(locale, `whx.mv.${m.type}` as WarehousesHubKey),
          item ? `${item.itemCode} — ${itemName(item, locale)}` : m.itemId,
          warehouseName(whById.get(m.warehouseId), locale),
          String(r.signedQty),
          String(r.before),
          String(r.after),
          cp ? warehouseName(cp, locale) : "",
          m.referenceId ?? "",
          m.reason ?? "",
          ...(canSeeValue ? [r.valueUsd != null ? r.valueUsd.toFixed(2) : ""] : []),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(`﻿${lines.join("\n")}`, `azzam-marine-stock-movements-${today}.csv`);
    toast.push(tsm(locale, "smx.toast.exported"));
  }

  const deepItemRecord = itemId ? itemsById.get(itemId) : undefined;
  const deepWhRecord = warehouseId ? whById.get(warehouseId) : undefined;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            title={tsm(locale, "smx.title")}
            subtitle={tsm(locale, "smx.tagline")}
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <History className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <DateRangeFilter
                  value={effectivePeriod}
                  onChange={(v) => {
                    setPeriod(v);
                    setPeriodTouched(true);
                    setPage(1);
                  }}
                  tone="onNavy"
                />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tsm(locale, "smx.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tsm(locale, "smx.import")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} title={(rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tsm(locale, "smx.export")}>
                  <Download className="size-3.5" aria-hidden />
                  <span className="max-md:sr-only">{tsm(locale, "smx.export")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <KpiRow hub={hub} />
          </div>
        </div>

        <div className="am-ptr-mid-grid relative z-[1]">
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <TypeCard
              hub={hub}
              onPick={(g) => {
                setGroup(g);
                setPage(1);
                scrollToLedger();
              }}
            />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <FlowCard hub={hub} />
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            <WarehouseActivityCard
              hub={hub}
              whById={whById}
              onPick={(id) => {
                setWarehouseId(id);
                setPage(1);
                scrollToLedger();
              }}
            />
          </div>
        </div>

        {deepItemRecord || deepWhRecord ? (
          <div className="relative z-[1] flex flex-wrap items-center gap-2">
            {deepItemRecord ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] py-1 ps-3 pe-1 text-[12px] font-semibold text-[var(--am-text-primary)]">
                <span className="text-[var(--am-text-muted)]">{tsm(locale, "smx.deepItem")}:</span>
                <Link href={itemDetailsHref(deepItemRecord.itemCode)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                  {itemName(deepItemRecord, locale)}
                </Link>
                <button
                  type="button"
                  className="am-focus-ring inline-flex size-6 items-center justify-center rounded-full hover:bg-[var(--am-surface-page)]"
                  onClick={() => {
                    setItemPick("");
                    setPage(1);
                  }}
                  aria-label={tsm(locale, "smx.clearFilter")}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </span>
            ) : null}
            {deepWhRecord ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] py-1 ps-3 pe-1 text-[12px] font-semibold text-[var(--am-text-primary)]">
                <span className="text-[var(--am-text-muted)]">{tsm(locale, "smx.deepWarehouse")}:</span>
                <Link href={warehouseDetailsHref(deepWhRecord.id)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                  {warehouseName(deepWhRecord, locale)}
                </Link>
                <button
                  type="button"
                  className="am-focus-ring inline-flex size-6 items-center justify-center rounded-full hover:bg-[var(--am-surface-page)]"
                  onClick={() => {
                    setWarehouseId("");
                    setPage(1);
                  }}
                  aria-label={tsm(locale, "smx.clearFilter")}
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="am-ptr-bottom-grid relative z-[1]">
          <div id="smx-ledger" className="min-h-0 min-w-0 scroll-mt-4">
            <LedgerCard
              rows={rows}
              totalAll={movements.length}
              group={group}
              setGroup={resetPage(setGroup)}
              query={query}
              setQuery={resetPage(setQuery)}
              warehouseId={warehouseId}
              setWarehouseId={resetPage(setWarehouseId)}
              itemId={itemId}
              setItemId={resetPage((v: string) => setItemPick(v))}
              warehouses={warehouses}
              itemOptions={itemOptions}
              whById={whById}
              itemsById={itemsById}
              canSeeValue={canSeeValue}
              countsByGroup={countsByGroup}
              page={page}
              setPage={setPage}
            />
          </div>
          <div className="min-h-0 min-w-0">
            <TopItemsCard hub={hub} itemsById={itemsById} />
          </div>
        </div>

        <Note k="smx.honesty" className="relative z-[1]" />
      </div>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tsm(locale, "smx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tsm(locale, "smx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tsm(locale, "smx.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function StockMovementsHub() {
  return (
    <ToastProvider>
      <StockMovementsHubInner />
    </ToastProvider>
  );
}
