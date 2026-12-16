"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coins,
  Download,
  PackageX,
  PieChart as PieIcon,
  Search,
  ShieldCheck,
  Siren,
  Table2,
  TrendingDown,
  TriangleAlert,
  Upload,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, ItemThumb, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD, usd } from "@/components/warehouses/warehouses-shared";
import { tls, type LowStockHubKey } from "@/i18n/low-stock-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { buildLowStockHub, type LowStockHubRow, type LowStockSeverity } from "@/lib/inventory/low-stock-hub";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { itemDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StatusTone } from "@/components/dashboard/status-badge";
import { nothingToExportTitle } from "@/i18n/ui-reasons";
import { numberFormat } from "@/lib/intl-cache";

const PAGE_SIZE = 12;
const UNASSIGNED = "__none__";

export const SEVERITY_COLORS: Record<LowStockSeverity, string> = {
  out: "var(--am-danger-600)",
  critical: "var(--am-warning-600)",
  low: "var(--am-navy-800)",
};

const SEVERITY_TONE: Record<LowStockSeverity, StatusTone> = { out: "out", critical: "low", low: "inventory" };

function SeverityBadge({ severity }: { severity: LowStockSeverity }) {
  const { locale } = useLocale();
  return <StatusBadge label={tls(locale, `ls.sev.${severity}` as LowStockHubKey)} tone={SEVERITY_TONE[severity]} />;
}

function rowName(r: { nameEn: string; nameAr: string }, locale: string) {
  return locale === "ar" ? r.nameAr || r.nameEn : r.nameEn || r.nameAr;
}

function rowWarehouse(r: LowStockHubRow, locale: string) {
  if (!r.warehouseId) return tls(locale as "en", "ls.table.unassigned");
  return locale === "ar" ? r.warehouseNameAr || r.warehouseNameEn : r.warehouseNameEn;
}

function thumbSrc(src: string | null) {
  return src && src.startsWith("/") ? src : null;
}

function pct(v: number, locale: string) {
  return `${numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0, numberingSystem: "latn" }).format(v * 100)}%`;
}

function coverDays(v: number | null, locale: string) {
  if (v == null) return "—";
  return `${numberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: v < 10 ? 1 : 0, numberingSystem: "latn" }).format(v)} ${tls(locale as "en", "ls.table.days")}`;
}

/** Severity-tinted qty ÷ min meter (100% = at minimum). */
function Coverage({ row }: { row: LowStockHubRow }) {
  const { locale } = useLocale();
  const width = Math.max(row.coverage > 0 ? 4 : 0, Math.min(100, row.coverage * 100));
  return (
    <span className="flex min-w-[96px] items-center gap-2">
      <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${width}%`, background: SEVERITY_COLORS[row.severity] }} />
      </span>
      <span className="text-[11.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {pct(row.coverage, locale)}
      </span>
    </span>
  );
}

/* ─────────────────────────── Cards ─────────────────────────── */

function SeverityCard({ totals }: { totals: { out: number; critical: number; low: number; lines: number } }) {
  const { locale } = useLocale();
  const slices = (["out", "critical", "low"] as const)
    .map((s) => ({ id: s, name: tls(locale, `ls.sev.${s}` as LowStockHubKey), value: totals[s], color: SEVERITY_COLORS[s] }))
    .filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={tls(locale, "ls.sev.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tls(locale, "ls.sev.empty")} />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span className="tabular-nums">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(totals.lines, locale)}
          centerSecondary={tls(locale, "ls.sev.center")}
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

function WarehouseShortageCard({ hub }: { hub: ReturnType<typeof buildLowStockHub> }) {
  const { locale } = useLocale();
  const slices = hub.byWarehouse.slice(0, 6);
  const max = Math.max(1, ...slices.map((s) => s.lines));
  return (
    <DashboardCard
      title={tls(locale, "ls.wh.title")}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3"
    >
      {slices.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tls(locale, "ls.wh.empty")} />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {slices.map((s) => {
            const name = s.warehouseId ? (locale === "ar" ? s.nameAr || s.nameEn : s.nameEn) : tls(locale, "ls.wh.none");
            const label = (
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{name}</span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--am-text-secondary)]">
                  {formatCount(s.lines, locale)} {tls(locale, "ls.wh.lines")} · {formatCount(s.deficit, locale)} {tls(locale, "ls.wh.units")}
                </span>
              </span>
            );
            return (
              <li key={s.warehouseId || "none"}>
                {s.warehouseId ? (
                  <Link href={warehouseDetailsHref(s.warehouseId)} className="am-focus-ring block rounded-[6px] hover:opacity-90">
                    {label}
                  </Link>
                ) : (
                  label
                )}
                <span className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" style={{ width: `${(s.lines / max) * 100}%` }} aria-hidden>
                  {(["out", "critical", "low"] as const).map((k) =>
                    s[k] > 0 ? <span key={k} className="h-full" style={{ width: `${(s[k] / s.lines) * 100}%`, background: SEVERITY_COLORS[k] }} /> : null,
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function TopShortagesCard({ rows }: { rows: LowStockHubRow[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tls(locale, "ls.top.title")}
      icon={<TrendingDown className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tls(locale, "ls.top.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((r) => (
            <li key={r.key}>
              <RecordCardLink href={itemDetailsHref(r.itemCode)} label={rowName(r, locale)} className="flex items-center gap-2.5 px-3 py-2">
                <ItemThumb src={thumbSrc(r.imageSrc)} code={r.itemCode} size={30} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{rowName(r, locale)}</span>
                  <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                    <span dir="ltr">{r.itemCode}</span> · {rowWarehouse(r, locale)}
                  </span>
                </span>
                <span className="shrink-0 text-end">
                  <span className="block text-[12.5px] font-extrabold tabular-nums" style={{ color: SEVERITY_COLORS[r.severity] }} dir="ltr">
                    −{formatCount(r.deficit, locale)}
                  </span>
                  <span className="block text-[10.5px] font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {formatCount(r.qty, locale)} / {formatCount(r.minStock, locale)}
                  </span>
                </span>
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

type SevTab = "all" | LowStockSeverity;

function RegisterCard({
  rows,
  canSeeValue,
  warehouseOptions,
  onExport,
}: {
  rows: LowStockHubRow[];
  canSeeValue: boolean;
  warehouseOptions: { id: string; label: string }[];
  onExport: (rows: LowStockHubRow[]) => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [tab, setTab] = useState<SevTab>("all");
  const [page, setPage] = useState(0);

  const q = query.trim().toLowerCase();
  const scoped = rows.filter((r) => {
    if (warehouseId === UNASSIGNED) return !r.warehouseId;
    if (warehouseId) return r.warehouseId === warehouseId;
    return true;
  });
  const searched = scoped.filter((r) => {
    if (!q) return true;
    return `${r.itemCode} ${r.partNumber} ${r.nameEn} ${r.nameAr} ${r.warehouseCode} ${r.warehouseNameEn} ${r.warehouseNameAr}`
      .toLowerCase()
      .includes(q);
  });
  const counts: Record<SevTab, number> = {
    all: searched.length,
    out: searched.filter((r) => r.severity === "out").length,
    critical: searched.filter((r) => r.severity === "critical").length,
    low: searched.filter((r) => r.severity === "low").length,
  };
  const visible = tab === "all" ? searched : searched.filter((r) => r.severity === tab);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = visible.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const sum = visible.reduce(
    (a, r) => {
      a.qty += r.qty;
      a.min += r.minStock;
      a.deficit += r.deficit;
      a.out += r.periodOutbound;
      a.value += r.reorderValueUsd ?? 0;
      return a;
    },
    { qty: 0, min: 0, deficit: 0, out: 0, value: 0 },
  );
  const reset = () => setPage(0);

  return (
    <DashboardCard
      title={tls(locale, "ls.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
              placeholder={tls(locale, "ls.table.search")}
              aria-label={tls(locale, "ls.table.search")}
              className={cn(SEARCH_CLASS, "pe-9 sm:w-[16rem]")}
            />
            <BarcodeScanButton
              className="absolute end-1 top-1/2 -translate-y-1/2"
              onDetected={(code) => {
                setQuery(code);
                reset();
              }}
            />
          </div>
          <select
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              reset();
            }}
            aria-label={tls(locale, "ls.table.warehouse")}
            className={cn(SELECT_CLASS, "max-w-[12rem]")}
          >
            {warehouseOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
            onClick={() => onExport(visible)}
            disabled={visible.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            CSV
          </button>
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={tab}
          onChange={(t) => {
            setTab(t);
            reset();
          }}
          label={tls(locale, "ls.table.severity")}
          options={(["all", "out", "critical", "low"] as const).map((t) => ({
            id: t,
            label: tls(locale, t === "all" ? "ls.tab.all" : (`ls.sev.${t}` as LowStockHubKey)),
            count: t === "all" ? undefined : counts[t],
          }))}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tls(locale, "ls.table.empty")} />
      ) : visible.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tls(locale, "ls.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[980px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tls(locale, "ls.table.item")}</th>
                  <th className={TH}>{tls(locale, "ls.table.warehouse")}</th>
                  <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.qty")}</th>
                  <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.min")}</th>
                  <th className={TH}>{tls(locale, "ls.table.coverage")}</th>
                  <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.deficit")}</th>
                  <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.outbound")}</th>
                  <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.cover")}</th>
                  {canSeeValue ? <th className={cn(TH, "text-end")}>{tls(locale, "ls.table.value")}</th> : null}
                  <th className={TH}>{tls(locale, "ls.table.last")}</th>
                  <th className={TH}>{tls(locale, "ls.table.severity")}</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((r) => (
                  <RecordTableRow key={r.key}>
                    <td className="px-3 py-2.5">
                      <StretchedRecordLink href={itemDetailsHref(r.itemCode)} label={rowName(r, locale)}>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <ItemThumb src={thumbSrc(r.imageSrc)} code={r.itemCode} />
                          <span className="min-w-0">
                            <span className="block max-w-[16rem] truncate font-bold text-[var(--am-text-primary)]">{rowName(r, locale)}</span>
                            <span className="block truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {r.itemCode}
                              {r.partNumber !== r.itemCode ? ` · ${r.partNumber}` : ""}
                            </span>
                          </span>
                        </span>
                      </StretchedRecordLink>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="block max-w-[11rem] truncate font-semibold text-[var(--am-text-primary)]">{rowWarehouse(r, locale)}</span>
                      {r.warehouseId ? (
                        <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {r.warehouseCode}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-end font-bold tabular-nums" style={{ color: SEVERITY_COLORS[r.severity] }} dir="ltr">
                      {formatCount(r.qty, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatCount(r.minStock, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Coverage row={r} />
                    </td>
                    <td className="px-3 py-2.5 text-end font-extrabold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                      −{formatCount(r.deficit, locale)}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {r.periodOutbound > 0 ? formatCount(r.periodOutbound, locale) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">{coverDays(r.daysOfCover, locale)}</td>
                    {canSeeValue ? (
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {usd(r.reorderValueUsd, locale)}
                      </td>
                    ) : null}
                    <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                      {r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <SeverityBadge severity={r.severity} />
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
                  <td className="px-3 py-2.5" colSpan={2}>
                    {tls(locale, "ls.table.total")} · {formatCount(visible.length, locale)}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {formatCount(sum.qty, locale)}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {formatCount(sum.min, locale)}
                  </td>
                  <td />
                  <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                    −{formatCount(sum.deficit, locale)}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {formatCount(sum.out, locale)}
                  </td>
                  <td />
                  {canSeeValue ? (
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {usd(sum.value, locale)}
                    </td>
                  ) : null}
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {slice.map((r) => (
              <li key={r.key}>
                <RecordCardLink href={itemDetailsHref(r.itemCode)} label={rowName(r, locale)} className="px-3.5 py-3">
                  <div className="flex items-start gap-2.5">
                    <ItemThumb src={thumbSrc(r.imageSrc)} code={r.itemCode} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{rowName(r, locale)}</p>
                      <p className="truncate text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{r.itemCode}</span> · {rowWarehouse(r, locale)}
                      </p>
                    </div>
                    <SeverityBadge severity={r.severity} />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tls(locale, "ls.table.qty")}</p>
                      <p className="font-bold tabular-nums" style={{ color: SEVERITY_COLORS[r.severity] }} dir="ltr">
                        {formatCount(r.qty, locale)} / {formatCount(r.minStock, locale)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tls(locale, "ls.table.deficit")}</p>
                      <p className="font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                        −{formatCount(r.deficit, locale)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tls(locale, canSeeValue ? "ls.table.value" : "ls.table.cover")}</p>
                      <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {canSeeValue ? usd(r.reorderValueUsd, locale) : coverDays(r.daysOfCover, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <Coverage row={r} />
                  </div>
                </RecordCardLink>
              </li>
            ))}
          </ul>

          {pages > 1 ? (
            <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
              <span>
                {tls(locale, "ls.table.page")} {formatCount(current + 1, locale)} {tls(locale, "ls.table.of")} {formatCount(pages, locale)}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                  aria-label={tls(locale, "ls.table.prev")}
                >
                  <ChevronLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                </button>
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  disabled={current >= pages - 1}
                  onClick={() => setPage(current + 1)}
                  aria-label={tls(locale, "ls.table.next")}
                >
                  <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Hub ─────────────────────────── */

function LowStockHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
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
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("last30"));
  const [importOpen, setImportOpen] = useState(false);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const hub = useMemo(
    () =>
      ready
        ? buildLowStockHub({ balances, warehouses, items, movements, period: { from, to } })
        : buildLowStockHub({ balances: [], warehouses: [], items: [], movements: [], period: { from, to } }),
    [ready, balances, warehouses, items, movements, from, to],
  );
  const t = hub.totals;

  const warehouseOptions = useMemo(() => {
    const opts = [{ id: "", label: tls(locale, "ls.table.allWarehouses") }];
    for (const w of warehouses) opts.push({ id: w.id, label: `${locale === "ar" ? w.nameAr || w.nameEn : w.nameEn} (${w.code})` });
    if (hub.rows.some((r) => !r.warehouseId)) opts.push({ id: UNASSIGNED, label: tls(locale, "ls.table.unassigned") });
    return opts;
  }, [warehouses, hub.rows, locale]);

  function exportCsv(rows: LowStockHubRow[]) {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const head = [
      tls(locale, "ls.table.item"),
      "Code",
      "Part No.",
      tls(locale, "ls.table.warehouse"),
      tls(locale, "ls.table.qty"),
      tls(locale, "ls.table.min"),
      tls(locale, "ls.table.coverage"),
      tls(locale, "ls.table.deficit"),
      `${tls(locale, "ls.table.outbound")} (${from} – ${to})`,
      tls(locale, "ls.table.cover"),
      ...(canSeeValue ? [`${tls(locale, "ls.table.value")} (USD)`] : []),
      tls(locale, "ls.table.last"),
      tls(locale, "ls.table.severity"),
    ];
    const lines = [head.map(cell).join(",")];
    for (const r of rows) {
      lines.push(
        [
          rowName(r, locale),
          r.itemCode,
          r.partNumber,
          r.warehouseId ? `${rowWarehouse(r, locale)} (${r.warehouseCode})` : rowWarehouse(r, locale),
          String(r.qty),
          String(r.minStock),
          `${Math.round(r.coverage * 100)}%`,
          String(r.deficit),
          String(r.periodOutbound),
          r.daysOfCover == null ? "" : r.daysOfCover.toFixed(1),
          ...(canSeeValue ? [r.reorderValueUsd == null ? "" : r.reorderValueUsd.toFixed(2)] : []),
          r.lastMovementAt ? formatDateTime(r.lastMovementAt, locale) : "",
          tls(locale, `ls.sev.${r.severity}` as LowStockHubKey),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(`﻿${lines.join("\n")}`, `azzam-marine-low-stock-${todayIsoDate()}.csv`);
    toast.push(tls(locale, "ls.toast.exported"));
  }

  const tiles = [
    {
      id: "lines",
      icon: TriangleAlert,
      tone: t.lines > 0 ? ("red" as const) : ("green" as const),
      label: tls(locale, "ls.kpi.lines"),
      value: formatCount(t.lines, locale),
      footer: `${tls(locale, "ls.kpi.linesFoot")}: ${formatCount(t.items, locale)}`,
    },
    {
      id: "out",
      icon: PackageX,
      tone: t.out > 0 ? ("red" as const) : ("green" as const),
      label: tls(locale, "ls.kpi.out"),
      value: formatCount(t.out, locale),
      footer: tls(locale, "ls.kpi.outFoot"),
    },
    {
      id: "critical",
      icon: Siren,
      tone: t.critical > 0 ? ("orange" as const) : ("green" as const),
      label: tls(locale, "ls.kpi.critical"),
      value: formatCount(t.critical, locale),
      footer: tls(locale, "ls.kpi.criticalFoot"),
    },
    {
      id: "warehouses",
      icon: Warehouse,
      tone: "purple" as const,
      label: tls(locale, "ls.kpi.warehouses"),
      value: formatCount(t.warehouses, locale),
      footer: `${tls(locale, "ls.kpi.warehousesFoot")}: ${formatCount(t.activeMinItems, locale)}`,
    },
    {
      id: "deficit",
      icon: Boxes,
      tone: "blue" as const,
      label: tls(locale, "ls.kpi.deficit"),
      value: formatCount(t.deficit, locale),
      footer: tls(locale, "ls.kpi.deficitFoot"),
    },
    {
      id: "value",
      icon: Coins,
      tone: "purple" as const,
      label: tls(locale, "ls.kpi.value"),
      value: canSeeValue ? usd(t.reorderValueUsd, locale) : tls(locale, "ls.hidden"),
      footer: canSeeValue ? `${tls(locale, "ls.kpi.valueUnpriced")}: ${formatCount(t.unpricedLines, locale)}` : tls(locale, "ls.hiddenFoot"),
    },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tls(locale, "ls.title")}
          subtitle={tls(locale, "ls.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <TriangleAlert className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tls(locale, "ls.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tls(locale, "ls.import")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={() => exportCsv(hub.rows)}
                disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined}
                aria-label={tls(locale, "ls.export")}
              >
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tls(locale, "ls.export")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
            {tiles.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <SeverityCard totals={t} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <WarehouseShortageCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TopShortagesCard rows={hub.top} />
        </div>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-col">
        <RegisterCard rows={hub.rows} canSeeValue={canSeeValue} warehouseOptions={warehouseOptions} onExport={exportCsv} />
      </div>

      <div className="relative z-[1] flex flex-wrap items-center justify-between gap-2">
        <p
          role="note"
          className="min-w-0 flex-1 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
        >
          {tls(locale, "ls.honesty")} {tls(locale, "ls.periodNote")}
          {mounted ? (
            <span className="ms-1 whitespace-nowrap" dir="ltr">
              ({formatIsoDate(from, locale)} — {formatIsoDate(to, locale)})
            </span>
          ) : null}
        </p>
        <Link
          href="/reports/inventory?tab=slow-moving"
          className="am-focus-ring inline-flex items-center gap-1 rounded-[8px] px-2 py-1.5 text-[12px] font-bold text-[var(--am-blue-700)] hover:underline"
        >
          {tls(locale, "ls.slowLink")}
          <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
        </Link>
      </div>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tls(locale, "ls.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tls(locale, "ls.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tls(locale, "ls.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

export function LowStockHub() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <LowStockHubInner />
      </PageFrame>
    </ToastProvider>
  );
}
