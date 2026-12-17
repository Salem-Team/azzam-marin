"use client";

"use no memo";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ClipboardList,
  Download,
  Layers,
  Plus,
  Route,
  Search,
  ShieldAlert,
  ShieldCheck,
  Table2,
  TrendingUp,
  Upload,
  Warehouse,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { TransferFormDialog } from "@/components/stock-transfers/transfer-form-dialog";
import {
  exportTransfersCsv,
  RouteInline,
  TransferStatusBadge,
  whLabel,
  type WhMap,
} from "@/components/stock-transfers/stock-transfers-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { bucketLabel, EmptyState, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD, TOOLTIP_STYLE, warehouseName } from "@/components/warehouses/warehouses-shared";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tst, type StockTransfersHubKey } from "@/i18n/stock-transfers-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildTransferDocuments,
  buildTransfersHub,
  filterTransferDocuments,
  findTransferDocument,
  shortTransferId,
  type TransferDocument,
  type TransfersHubReport,
} from "@/lib/inventory/stock-transfers-hub";
import { useStockMovements } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { stockTransferDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE_SIZE = 12;
type StatusTab = "all" | "paired" | "unpaired";

/* ─────────────────────────── KPIs ─────────────────────────── */

function KpiRow({ hub }: { hub: TransfersHubReport }) {
  const { locale } = useLocale();
  const t = hub.totals;
  const tiles = [
    { id: "docs", icon: ArrowLeftRight, tone: "blue" as const, label: tst(locale, "stx.kpi.documents"), value: formatCount(t.documents, locale), footer: tst(locale, "stx.kpi.documentsFoot") },
    {
      id: "lines",
      icon: Boxes,
      tone: "purple" as const,
      label: tst(locale, "stx.kpi.lines"),
      value: formatCount(t.lines, locale),
      footer: `${tst(locale, "stx.kpi.linesFoot")}: ${formatCount(t.distinctItems, locale)}`,
    },
    { id: "units", icon: Layers, tone: "green" as const, label: tst(locale, "stx.kpi.units"), value: formatCount(t.units, locale), footer: tst(locale, "stx.kpi.unitsFoot") },
    { id: "routes", icon: Route, tone: "orange" as const, label: tst(locale, "stx.kpi.routes"), value: formatCount(t.routes, locale), footer: tst(locale, "stx.kpi.routesFoot") },
    {
      id: "unpaired",
      icon: t.unpairedLines > 0 ? ShieldAlert : ShieldCheck,
      tone: t.unpairedLines > 0 ? ("red" as const) : ("green" as const),
      label: tst(locale, "stx.kpi.unpaired"),
      value: formatCount(t.unpairedLines, locale),
      footer: tst(locale, t.unpairedLines > 0 ? "stx.kpi.unpairedBad" : "stx.kpi.unpairedOk"),
    },
    { id: "wh", icon: Warehouse, tone: "blue" as const, label: tst(locale, "stx.kpi.warehouses"), value: formatCount(t.warehousesInvolved, locale), footer: tst(locale, "stx.kpi.warehousesFoot") },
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

/* ─────────────────────────── Top routes ─────────────────────────── */

function RoutesCard({ hub, whById, onPick }: { hub: TransfersHubReport; whById: WhMap; onPick: (fromId: string, toId: string) => void }) {
  const { locale } = useLocale();
  const routes = hub.routes.slice(0, 6);
  const max = Math.max(1, ...routes.map((r) => r.units));
  return (
    <DashboardCard
      title={tst(locale, "stx.routes.title")}
      icon={<Route className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {routes.length === 0 ? (
        <EmptyState icon={Route} label={tst(locale, "stx.routes.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] overflow-y-auto">
          {routes.map((r) => (
            <li key={`${r.fromWarehouseId}>${r.toWarehouseId}`}>
              <button
                type="button"
                className="am-focus-ring flex w-full flex-col gap-1.5 px-3.5 py-2.5 text-start hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]"
                onClick={() => onPick(r.fromWarehouseId, r.toWarehouseId)}
              >
                <span className="flex items-center justify-between gap-2">
                  <RouteInline fromId={r.fromWarehouseId} toId={r.toWarehouseId} whById={whById} className="text-[12.5px] font-bold text-[var(--am-text-primary)]" />
                  <span className="shrink-0 text-[12.5px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{formatCount(r.units, locale)}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                    <span className="block h-full rounded-full bg-[var(--am-blue-700)]" style={{ width: `${(r.units / max) * 100}%` }} />
                  </span>
                  <span className="shrink-0 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                    {formatCount(r.documents, locale)} {tst(locale, "stx.routes.docs")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Trend ─────────────────────────── */

function TrendCard({ hub }: { hub: TransfersHubReport }) {
  const { locale } = useLocale();
  const data = hub.trend.map((p) => ({ ...p, label: bucketLabel(p.key, hub.trendBucket, locale) }));
  const empty = data.every((p) => p.units === 0);
  return (
    <DashboardCard
      title={tst(locale, "stx.trend.title")}
      icon={<TrendingUp className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
    >
      {empty ? (
        <div className="flex min-h-[var(--am-chart-h-mobile)] flex-1 flex-col items-center justify-center gap-2 text-center lg:min-h-0">
          <div className="flex h-14 w-full max-w-[220px] items-end gap-1.5 opacity-30" aria-hidden>
            {[30, 52, 40, 66, 48, 74].map((h, i) => (
              <span key={i} className="flex-1 rounded-t-[3px] bg-[var(--am-blue-700)]" style={{ height: `${h}%` }} />
            ))}
          </div>
          <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">{tst(locale, "stx.trend.empty")}</p>
        </div>
      ) : (
        <ChartFrame useTokenHeight={false} className="min-h-[var(--am-chart-h-mobile)] w-full flex-1 lg:min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={20}
                reversed={locale === "ar"}
              />
              <YAxis
                tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                axisLine={false}
                tickLine={false}
                width={40}
                allowDecimals={false}
                orientation={locale === "ar" ? "right" : "left"}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                formatter={(value, _name, item) => {
                  const docs = (item?.payload as { documents?: number } | undefined)?.documents ?? 0;
                  return [`${formatCount(Number(value), locale)} · ${formatCount(docs, locale)} ${tst(locale, "stx.routes.docs")}`, tst(locale, "stx.trend.units")];
                }}
              />
              <Bar dataKey="units" fill="var(--am-chart-primary)" radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Sent vs received ─────────────────────────── */

function SentReceivedCard({ hub, whById }: { hub: TransfersHubReport; whById: WhMap }) {
  const { locale } = useLocale();
  const rows = hub.byWarehouse;
  const max = Math.max(1, ...rows.flatMap((r) => [r.sent, r.received]));
  return (
    <DashboardCard
      title={tst(locale, "stx.wh.title")}
      icon={<BarChart3 className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3"
      action={
        <ul className="flex items-center gap-3">
          {[
            { k: "sent", c: "var(--am-blue-700)", l: tst(locale, "stx.wh.sent") },
            { k: "received", c: "var(--am-success-600)", l: tst(locale, "stx.wh.received") },
          ].map((x) => (
            <li key={x.k} className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span className="size-2 rounded-full" style={{ background: x.c }} aria-hidden />
              {x.l}
            </li>
          ))}
        </ul>
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={Warehouse} label={tst(locale, "stx.wh.empty")} />
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col justify-center gap-2.5 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.warehouseId} className="flex flex-col gap-1">
              <span className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">{whLabel(whById, r.warehouseId, locale)}</span>
              {[
                { v: r.sent, c: "var(--am-blue-700)", l: tst(locale, "stx.wh.sent") },
                { v: r.received, c: "var(--am-success-600)", l: tst(locale, "stx.wh.received") },
              ].map((b) => (
                <span key={b.l} className="flex items-center gap-2" title={b.l}>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${(b.v / max) * 100}%`, background: b.c }} />
                  </span>
                  <span className="w-10 shrink-0 text-end text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                    <span className="sr-only">{b.l} </span>
                    {formatCount(b.v, locale)}
                  </span>
                </span>
              ))}
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

function ItemsSummary({ doc }: { doc: TransferDocument }) {
  const { locale } = useLocale();
  const first = doc.lines[0];
  if (!first) return <>—</>;
  return (
    <span className="block min-w-0">
      <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? first.nameAr : first.nameEn}</span>
      <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
        <span dir="ltr">{first.itemCode}</span>
        {doc.lines.length > 1 ? ` · ${tst(locale, "stx.table.more").replace("{n}", formatCount(doc.lines.length - 1, locale))}` : ""}
      </span>
    </span>
  );
}

function RegisterCard({
  all,
  visible,
  whById,
  warehouseOptions,
  query,
  setQuery,
  fromFilter,
  setFromFilter,
  toFilter,
  setToFilter,
  status,
  setStatus,
  onNew,
  anchorRef,
}: {
  all: readonly TransferDocument[];
  visible: TransferDocument[];
  whById: WhMap;
  warehouseOptions: { id: string; label: string }[];
  query: string;
  setQuery: (v: string) => void;
  fromFilter: string;
  setFromFilter: (v: string) => void;
  toFilter: string;
  setToFilter: (v: string) => void;
  status: StatusTab;
  setStatus: (v: StatusTab) => void;
  onNew: () => void;
  anchorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { locale } = useLocale();
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const sumUnits = visible.reduce((s, d) => s + d.units, 0);
  const sumLines = visible.reduce((s, d) => s + d.lines.length, 0);
  const counts = {
    paired: all.filter((d) => d.unpairedLines === 0).length,
    unpaired: all.filter((d) => d.unpairedLines > 0).length,
  };
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    setPage(1);
    fn(v);
  };

  return (
    <div ref={anchorRef} className="flex min-h-0 min-w-0 scroll-mt-20 flex-col">
      <DashboardCard
        title={tst(locale, "stx.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <div className="relative min-w-0 basis-full sm:basis-auto">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => resetPage(setQuery)(e.target.value)}
                placeholder={tst(locale, "stx.table.search")}
                aria-label={tst(locale, "stx.table.search")}
                className={cn(SEARCH_CLASS, "sm:w-[15rem]")}
              />
            </div>
            <select
              value={fromFilter}
              onChange={(e) => resetPage(setFromFilter)(e.target.value)}
              aria-label={tst(locale, "stx.table.from")}
              className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[10.5rem] sm:flex-none")}
            >
              <option value="">{tst(locale, "stx.table.anyFrom")}</option>
              {warehouseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={toFilter}
              onChange={(e) => resetPage(setToFilter)(e.target.value)}
              aria-label={tst(locale, "stx.table.to")}
              className={cn(SELECT_CLASS, "min-w-0 flex-1 sm:w-[10.5rem] sm:flex-none")}
            >
              <option value="">{tst(locale, "stx.table.anyTo")}</option>
              {warehouseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="border-b border-[var(--am-border-default)] px-3 py-2">
          <SegmentedTabs
            value={status}
            onChange={resetPage(setStatus)}
            label={tst(locale, "stx.table.status")}
            options={(["all", "paired", "unpaired"] as const).map((t) => ({
              id: t,
              label: tst(locale, `stx.tab.${t}` as StockTransfersHubKey),
              count: t === "all" ? undefined : counts[t],
            }))}
          />
        </div>
        {all.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} label={tst(locale, "stx.table.empty")}>
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onNew}>
              <Plus className="size-3.5" aria-hidden />
              {tst(locale, "stx.new")}
            </button>
          </EmptyState>
        ) : visible.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tst(locale, "stx.table.noMatch")}</p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[860px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tst(locale, "stx.table.doc")}</th>
                    <th className={TH}>{tst(locale, "stx.table.route")}</th>
                    <th className={TH}>{tst(locale, "stx.table.items")}</th>
                    <th className={cn(TH, "text-end")}>{tst(locale, "stx.table.units")}</th>
                    <th className={TH}>{tst(locale, "stx.table.reason")}</th>
                    <th className={TH}>{tst(locale, "stx.table.status")}</th>
                    <th className={TH}>{tst(locale, "stx.table.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <RecordTableRow key={d.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={stockTransferDetailsHref(d.id)} label={shortTransferId(d.id)}>
                          <span className="flex items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[color-mix(in_srgb,var(--am-purple-600,#7c3aed)_12%,var(--am-surface-raised))] text-[var(--am-purple-600,#7c3aed)]" aria-hidden>
                              <ArrowLeftRight className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                                {shortTransferId(d.id)}
                              </span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]">
                                {formatCount(d.lines.length, locale)} {tst(locale, "stx.d.kpi.lines")}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="max-w-[16rem] px-3 py-2.5">
                        <RouteInline fromId={d.fromWarehouseId} toId={d.toWarehouseId} whById={whById} className="font-semibold text-[var(--am-text-primary)]" />
                      </td>
                      <td className="max-w-[14rem] px-3 py-2.5">
                        <ItemsSummary doc={d} />
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(d.units, locale)}</td>
                      <td className="max-w-[12rem] truncate px-3 py-2.5 text-[var(--am-text-secondary)]">{d.reason || "—"}</td>
                      <td className="px-3 py-2.5">
                        <TransferStatusBadge doc={d} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{formatDateTime(d.createdAt, locale)}</td>
                    </RecordTableRow>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                    <td className="px-3 py-2.5">
                      {tst(locale, "stx.table.total")} · {formatCount(visible.length, locale)}
                    </td>
                    <td />
                    <td className="px-3 py-2.5">
                      {formatCount(sumLines, locale)} {tst(locale, "stx.d.kpi.lines")}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(sumUnits, locale)}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {rows.map((d) => (
                <li key={d.id}>
                  <RecordCardLink href={stockTransferDetailsHref(d.id)} label={shortTransferId(d.id)} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {shortTransferId(d.id)}
                        </p>
                        <RouteInline fromId={d.fromWarehouseId} toId={d.toWarehouseId} whById={whById} className="mt-0.5 text-[12px] font-semibold text-[var(--am-text-primary)]" />
                      </div>
                      <TransferStatusBadge doc={d} />
                    </div>
                    <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 text-[11.5px]">
                      <ItemsSummary doc={d} />
                      <span className="text-end">
                        <span className="block text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(d.units, locale)}</span>
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">{formatDateTime(d.createdAt, locale)}</span>
                      </span>
                    </div>
                  </RecordCardLink>
                </li>
              ))}
            </ul>

            {pages > 1 ? (
              <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px]">
                <span className="font-semibold text-[var(--am-text-secondary)]">
                  {tst(locale, "stx.table.page").replace("{page}", formatCount(current, locale)).replace("{pages}", formatCount(pages, locale))}
                </span>
                <div className="flex gap-1.5">
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                    {tst(locale, "stx.table.prev")}
                  </button>
                  <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                    {tst(locale, "stx.table.next")}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </DashboardCard>
    </div>
  );
}

/* ─────────────────────────── Hub ─────────────────────────── */

function StockTransfersHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const warehouses = useWarehouses();
  const items = useItems();
  const movements = useStockMovements();
  const ready = mounted && whHydrated && itemsHydrated;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [importOpen, setImportOpen] = useState(false);
  const fromParam = searchParams.get("from")?.trim() ?? "";
  const toParam = searchParams.get("to")?.trim() ?? "";
  const xferParam = searchParams.get("xfer")?.trim() ?? "";
  const [formOpen, setFormOpen] = useState(() => Boolean(fromParam) || searchParams.get("new") === "1");
  const [query, setQuery] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [status, setStatus] = useState<StatusTab>("all");
  const tableRef = useRef<HTMLDivElement>(null);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const documents = useMemo(() => (ready ? buildTransferDocuments(movements, items) : []), [ready, movements, items]);
  const hub = useMemo(() => buildTransfersHub({ documents, warehouses, period: { from, to } }), [documents, warehouses, from, to]);
  const whById: WhMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const warehouseOptions = warehouses.map((w) => ({ id: w.id, label: `${warehouseName(w, locale)} · ${w.code}` }));
  const visible = filterTransferDocuments(hub.documents, { query, fromWarehouseId: fromFilter, toWarehouseId: toFilter, status }, (id) => {
    const w = whById.get(id);
    return w ? `${w.code} ${w.nameEn} ${w.nameAr}` : id;
  });

  // Same-page navigation to a new `?from=` re-opens the popup (state adjusted during render).
  const [seenFromParam, setSeenFromParam] = useState(fromParam);
  if (fromParam !== seenFromParam) {
    setSeenFromParam(fromParam);
    if (fromParam) setFormOpen(true);
  }

  // Legacy `?xfer=` links (warehouse pages, older notifications) → the transfer's record page.
  useEffect(() => {
    if (!ready || !xferParam) return;
    const doc = findTransferDocument(documents, xferParam);
    if (doc) router.replace(stockTransferDetailsHref(doc.id));
  }, [ready, xferParam, documents, router]);

  function closeForm() {
    setFormOpen(false);
    if (fromParam || toParam || searchParams.get("new")) router.replace("/stock-transfers", { scroll: false });
  }

  function exportCsv() {
    exportTransfersCsv(visible, whById, locale, `azzam-marine-stock-transfers-${todayIsoDate()}.csv`);
    toast.push(tst(locale, "stx.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tst(locale, "stx.title")}
          subtitle={tst(locale, "stx.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ArrowLeftRight className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tst(locale, "stx.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tst(locale, "stx.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={visible.length === 0} title={(visible.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tst(locale, "stx.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tst(locale, "stx.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tst(locale, "stx.new")}</span>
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
          <RoutesCard
            hub={hub}
            whById={whById}
            onPick={(f, t) => {
              setFromFilter(f);
              setToFilter(t);
              setStatus("all");
              tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TrendCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <SentReceivedCard hub={hub} whById={whById} />
        </div>
      </div>

      <div className="relative z-[1]">
        <RegisterCard
          all={hub.documents}
          visible={visible}
          whById={whById}
          warehouseOptions={warehouseOptions}
          query={query}
          setQuery={setQuery}
          fromFilter={fromFilter}
          setFromFilter={setFromFilter}
          toFilter={toFilter}
          setToFilter={setToFilter}
          status={status}
          setStatus={setStatus}
          onNew={() => setFormOpen(true)}
          anchorRef={tableRef}
        />
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tst(locale, "stx.honesty")}
      </p>

      {ready ? (
        <TransferFormDialog
          open={formOpen}
          initialFromId={fromParam || undefined}
          initialToId={toParam || undefined}
          onClose={closeForm}
          onPosted={(id) => {
            setFormOpen(false);
            router.push(`${stockTransferDetailsHref(id)}?posted=1`);
          }}
        />
      ) : null}

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tst(locale, "stx.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tst(locale, "stx.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tst(locale, "stx.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

/** `/stock-transfers` — dashboard-style hub (Annex 01 §5 تحويل بين المخازن + تقرير التحويلات). */
export function StockTransfersHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <StockTransfersHubInner />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
