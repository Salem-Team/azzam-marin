"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { PageSurface } from "@/components/layout/page-frame";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tir } from "@/i18n/inventory-reports";
import { tst } from "@/i18n/stocktaking";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildStocktakingAdjustmentHistoryReport,
  buildStocktakingItemHistoryReport,
  buildStocktakingSummaryReport,
  buildStocktakingVarianceReport,
  buildStocktakingWarehouseReport,
  exportStocktakingAdjustmentHistoryCsv,
  exportStocktakingItemHistoryCsv,
  exportStocktakingSummaryCsv,
  exportStocktakingVarianceReportCsv,
  exportStocktakingWarehouseReportCsv,
  type StocktakingPostingFilter,
  type StocktakingReportFilters,
  type StocktakingReportView,
  type StocktakingVarianceFilter,
} from "@/lib/stocktaking-reports";
import { useStocktakingSessions } from "@/lib/stocktaking-store";
import { stocktakingStatusLabel } from "@/lib/stocktaking-ui";
import type { Locale } from "@/types/i18n";
import type { StocktakingKind, StocktakingStatus } from "@/types/stocktaking";

const VIEWS: StocktakingReportView[] = [
  "summary",
  "variance",
  "warehouse",
  "item-history",
  "adjustments",
];

const STATUS_OPTIONS: StocktakingStatus[] = [
  "draft",
  "in_progress",
  "counting_completed",
  "submitted",
  "approved",
  "applying",
  "applied",
  "cancelled",
  "failed",
];

function pageSlice<T>(rows: readonly T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return rows.slice(start, start + pageSize);
}

function viewLabel(locale: Locale, view: StocktakingReportView): string {
  const map: Record<StocktakingReportView, Parameters<typeof tir>[1]> = {
    summary: "ir.stk.view.summary",
    variance: "ir.stk.view.variance",
    warehouse: "ir.stk.view.warehouse",
    "item-history": "ir.stk.view.itemHistory",
    adjustments: "ir.stk.view.adjustments",
  };
  return tir(locale, map[view]);
}

export interface StocktakingReportsPanelProps {
  locale: Locale;
  period?: DateRangeValue;
  warehouseId: string;
  onWarehouseIdChange: (id: string) => void;
  warehouses: readonly {
    id: string;
    code: string;
    nameEn: string;
    nameAr: string;
  }[];
  inputClass: string;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  initialView?: StocktakingReportView;
  initialKind?: StocktakingKind | "";
  initialStatus?: StocktakingStatus | "";
  initialVariance?: StocktakingVarianceFilter;
  initialPosting?: StocktakingPostingFilter;
  /** Called by parent export button. */
  exportRef?: { current: (() => string | null) | null };
}

export function StocktakingReportsPanel({
  locale,
  period,
  warehouseId,
  onWarehouseIdChange,
  warehouses,
  inputClass,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  initialView = "summary",
  initialKind = "",
  initialStatus = "",
  initialVariance = "all",
  initialPosting = "all",
  exportRef,
}: StocktakingReportsPanelProps) {
  const sessions = useStocktakingSessions();
  const [view, setView] = useState<StocktakingReportView>(initialView);
  const [kind, setKind] = useState<"" | StocktakingKind>(initialKind);
  const [status, setStatus] = useState<"" | StocktakingStatus>(initialStatus);
  const [varianceType, setVarianceType] =
    useState<StocktakingVarianceFilter>(initialVariance);
  const [postingStatus, setPostingStatus] =
    useState<StocktakingPostingFilter>(initialPosting);
  const [itemQuery, setItemQuery] = useState("");

  const filters: StocktakingReportFilters = useMemo(
    () => ({
      period,
      warehouseId: warehouseId || undefined,
      kind,
      status,
      itemQuery: itemQuery || undefined,
      varianceType,
      postingStatus,
    }),
    [
      period,
      warehouseId,
      kind,
      status,
      itemQuery,
      varianceType,
      postingStatus,
    ],
  );

  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    if (!w) return id;
    return locale === "ar" ? w.nameAr : w.nameEn;
  };

  const warehouseOptions = useMemo(
    () => [
      { id: "", label: tir(locale, "ir.allWarehouses") },
      ...warehouses.map((w) => ({
        id: w.id,
        label: `${locale === "ar" ? w.nameAr : w.nameEn} (${w.code})`,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    ],
    [locale, warehouses],
  );

  const viewOptions = useMemo(
    () =>
      VIEWS.map((v) => ({
        id: v,
        label: viewLabel(locale, v),
      })),
    [locale],
  );

  const summary = useMemo(
    () => buildStocktakingSummaryReport(sessions, filters),
    [sessions, filters],
  );
  const varianceRows = useMemo(
    () => buildStocktakingVarianceReport(sessions, filters),
    [sessions, filters],
  );
  const warehouseRows = useMemo(
    () =>
      buildStocktakingWarehouseReport(
        sessions,
        filters,
        warehouses.map((w) => w.id),
      ),
    [sessions, filters, warehouses],
  );
  const itemRows = useMemo(
    () => buildStocktakingItemHistoryReport(sessions, filters),
    [sessions, filters],
  );
  const adjustmentRows = useMemo(
    () => buildStocktakingAdjustmentHistoryReport(sessions, filters),
    [sessions, filters],
  );

  const rowCount =
    view === "summary"
      ? summary.totalSessions > 0
        ? 1
        : 0
      : view === "variance"
        ? varianceRows.length
        : view === "warehouse"
          ? warehouseRows.length
          : view === "item-history"
            ? itemRows.length
            : adjustmentRows.length;

  const pageCount = Math.max(1, Math.ceil(Math.max(rowCount, 1) / pageSize));
  const safePage = Math.min(page, pageCount);

  useEffect(() => {
    if (!exportRef) return;
    exportRef.current = () => {
      if (view === "summary") {
        return exportStocktakingSummaryCsv(summary, locale);
      }
      if (view === "variance") {
        return exportStocktakingVarianceReportCsv(
          varianceRows,
          locale,
          warehouseName,
        );
      }
      if (view === "warehouse") {
        return exportStocktakingWarehouseReportCsv(
          warehouseRows,
          locale,
          warehouseName,
        );
      }
      if (view === "item-history") {
        return exportStocktakingItemHistoryCsv(itemRows, locale, warehouseName);
      }
      return exportStocktakingAdjustmentHistoryCsv(
        adjustmentRows,
        locale,
        warehouseName,
      );
    };
    return () => {
      exportRef.current = null;
    };
  });

  return (
    <div className="grid gap-3">
      <PageSurface fill={false} className="flex flex-wrap items-end gap-2 p-3">
        <label className="min-w-[9rem] flex-1">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tir(locale, "ir.col.warehouse")}
          </span>
          <SearchableEntitySelect
            className="w-full"
            label={tir(locale, "ir.col.warehouse")}
            value={warehouseId}
            options={warehouseOptions}
            onChange={(id) => {
              onWarehouseIdChange(id);
              onPageChange(1);
            }}
            searchPlaceholder={tir(locale, "ir.search")}
          />
        </label>
        <label className="min-w-[9rem]">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tir(locale, "ir.stk.reportView")}
          </span>
          <SearchableEntitySelect
            className="w-full"
            label={tir(locale, "ir.stk.reportView")}
            value={view}
            options={viewOptions}
            onChange={(id) => {
              setView(id as StocktakingReportView);
              onPageChange(1);
            }}
          />
        </label>
        <label className="min-w-[8rem]">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tst(locale, "stk.col.kind")}
          </span>
          <SearchableEntitySelect
            className="w-full"
            label={tst(locale, "stk.col.kind")}
            value={kind}
            options={[
              { id: "", label: tst(locale, "stk.filter.allKinds") },
              { id: "periodic", label: tst(locale, "stk.kind.periodic") },
              { id: "surprise", label: tst(locale, "stk.kind.surprise") },
            ]}
            onChange={(id) => {
              setKind(id as "" | StocktakingKind);
              onPageChange(1);
            }}
          />
        </label>
        <label className="min-w-[9rem]">
          <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tst(locale, "stk.col.status")}
          </span>
          <SearchableEntitySelect
            className="w-full"
            label={tst(locale, "stk.col.status")}
            value={status}
            options={[
              { id: "", label: tst(locale, "stk.filter.allStatuses") },
              ...STATUS_OPTIONS.map((st) => ({
                id: st,
                label: stocktakingStatusLabel(locale, st),
              })),
            ]}
            onChange={(id) => {
              setStatus(id as "" | StocktakingStatus);
              onPageChange(1);
            }}
          />
        </label>
        {view === "variance" ||
        view === "item-history" ||
        view === "adjustments" ? (
          <>
            <label className="min-w-[8rem]">
              <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {tir(locale, "ir.stk.varianceType")}
              </span>
              <SearchableEntitySelect
                className="w-full"
                label={tir(locale, "ir.stk.varianceType")}
                value={varianceType}
                options={[
                  { id: "all", label: tir(locale, "ir.stk.var.all") },
                  { id: "any", label: tir(locale, "ir.stk.var.any") },
                  { id: "positive", label: tir(locale, "ir.stk.var.positive") },
                  { id: "negative", label: tir(locale, "ir.stk.var.negative") },
                  { id: "zero", label: tir(locale, "ir.stk.var.zero") },
                ]}
                onChange={(id) => {
                  setVarianceType(id as StocktakingVarianceFilter);
                  onPageChange(1);
                }}
              />
            </label>
            <label className="min-w-[8rem]">
              <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {tir(locale, "ir.stk.postingStatus")}
              </span>
              <SearchableEntitySelect
                className="w-full"
                label={tir(locale, "ir.stk.postingStatus")}
                value={postingStatus}
                options={[
                  { id: "all", label: tir(locale, "ir.stk.post.all") },
                  { id: "pending", label: tir(locale, "ir.stk.post.pending") },
                  { id: "applied", label: tir(locale, "ir.stk.post.applied") },
                  { id: "skipped", label: tir(locale, "ir.stk.post.skipped") },
                  { id: "failed", label: tir(locale, "ir.stk.post.failed") },
                ]}
                onChange={(id) => {
                  setPostingStatus(id as StocktakingPostingFilter);
                  onPageChange(1);
                }}
              />
            </label>
            <label className="min-w-[10rem] flex-1">
              <span className="mb-1 block text-[11px] font-semibold text-[var(--am-text-secondary)]">
                {tir(locale, "ir.search")}
              </span>
              <input
                className={`${inputClass} w-full`}
                value={itemQuery}
                onChange={(e) => {
                  setItemQuery(e.target.value);
                  onPageChange(1);
                }}
                placeholder={tir(locale, "ir.stk.itemSearch")}
              />
            </label>
          </>
        ) : null}
      </PageSurface>

      <PageSurface className="overflow-hidden p-0">
        {view === "summary" ? (
          summary.totalSessions === 0 ? (
            <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
              {tir(locale, "ir.empty")}
            </p>
          ) : (
            <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["ir.stk.metric.totalSessions", summary.totalSessions],
                  ["ir.stk.metric.periodic", summary.periodicSessions],
                  ["ir.stk.metric.surprise", summary.surpriseSessions],
                  ["ir.stk.metric.counted", summary.totalCountedItems],
                  ["ir.stk.metric.matching", summary.matchingItems],
                  ["ir.stk.metric.variance", summary.varianceItems],
                  ["ir.stk.metric.posted", summary.postedAdjustments],
                ] as const
              ).map(([key, value]) => (
                <div
                  key={key}
                  className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3"
                >
                  <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    {tir(locale, key)}
                  </p>
                  <p
                    className="mt-1 text-[18px] font-semibold tabular-nums"
                    dir="ltr"
                  >
                    {formatCount(value, locale)}
                  </p>
                </div>
              ))}
              <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3 sm:col-span-2 lg:col-span-4">
                <p className="mb-2 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                  {tir(locale, "ir.stk.metric.byStatus")}
                </p>
                <div className="flex flex-wrap gap-2 text-[12.5px]">
                  {STATUS_OPTIONS.map((st) => (
                    <span
                      key={st}
                      className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2 py-1"
                    >
                      {stocktakingStatusLabel(locale, st)}
                      {": "}
                      <span className="tabular-nums" dir="ltr">
                        {summary.byStatus[st]}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : rowCount === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tir(locale, "ir.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[640px] text-start text-[12.5px]">
              <thead>
                <tr>
                  {view === "variance" ? (
                    <>
                      <th>{tir(locale, "ir.stk.col.session")}</th>
                      <th>{tir(locale, "ir.col.warehouse")}</th>
                      <th>{tir(locale, "ir.col.item")}</th>
                      <th>{tir(locale, "ir.stk.col.snapshot")}</th>
                      <th>{tir(locale, "ir.stk.col.postMoves")}</th>
                      <th>{tir(locale, "ir.stk.col.expected")}</th>
                      <th>{tir(locale, "ir.stk.col.physical")}</th>
                      <th>{tir(locale, "ir.stk.col.finalAdj")}</th>
                      <th>{tir(locale, "ir.stk.col.review")}</th>
                      <th>{tir(locale, "ir.stk.col.posting")}</th>
                    </>
                  ) : null}
                  {view === "warehouse" ? (
                    <>
                      <th>{tir(locale, "ir.col.warehouse")}</th>
                      <th>{tir(locale, "ir.stk.col.lastDate")}</th>
                      <th>{tir(locale, "ir.stk.col.sessions")}</th>
                      <th>{tir(locale, "ir.stk.col.counted")}</th>
                      <th>{tir(locale, "ir.stk.col.unresolved")}</th>
                      <th>{tir(locale, "ir.stk.col.posted")}</th>
                    </>
                  ) : null}
                  {view === "item-history" ? (
                    <>
                      <th>{tir(locale, "ir.col.item")}</th>
                      <th>{tir(locale, "ir.col.warehouse")}</th>
                      <th>{tir(locale, "ir.col.date")}</th>
                      <th>{tir(locale, "ir.stk.col.snapshot")}</th>
                      <th>{tir(locale, "ir.stk.col.physical")}</th>
                      <th>{tir(locale, "ir.stk.col.variance")}</th>
                      <th>{tir(locale, "ir.stk.col.finalAdj")}</th>
                      <th>{tir(locale, "ir.stk.col.session")}</th>
                    </>
                  ) : null}
                  {view === "adjustments" ? (
                    <>
                      <th>{tir(locale, "ir.stk.col.session")}</th>
                      <th>{tir(locale, "ir.stk.col.line")}</th>
                      <th>{tir(locale, "ir.stk.col.movement")}</th>
                      <th>{tir(locale, "ir.col.item")}</th>
                      <th>{tir(locale, "ir.col.warehouse")}</th>
                      <th>{tir(locale, "ir.stk.col.finalAdj")}</th>
                      <th>{tir(locale, "ir.col.date")}</th>
                      <th>{tir(locale, "ir.stk.col.posting")}</th>
                    </>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {view === "variance"
                  ? pageSlice(varianceRows, safePage, pageSize).map((r) => (
                      <tr key={r.key}>
                        <td>
                          <Link
                            href={r.sessionHref}
                            className="am-focus-ring font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {r.sessionNumber}
                          </Link>
                        </td>
                        <td>
                          <Link
                            href={r.warehouseHref}
                            className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                          >
                            {warehouseName(r.warehouseId)}
                          </Link>
                        </td>
                        <td>
                          {r.itemHref ? (
                            <Link
                              href={r.itemHref}
                              className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {r.itemCode}
                            </Link>
                          ) : (
                            <span className="font-mono" dir="ltr">
                              {r.itemCode}
                            </span>
                          )}
                          <div className="text-[11px] text-[var(--am-text-secondary)]">
                            {locale === "ar" ? r.nameAr : r.nameEn}
                          </div>
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.snapshotQty ?? "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.postSnapshotMovementCount}
                          {r.postSnapshotNetQty != null
                            ? ` (${r.postSnapshotNetQty > 0 ? "+" : ""}${r.postSnapshotNetQty})`
                            : ""}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.expectedCurrentQty ?? "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.physicalQty ?? "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.finalAdjustmentQty == null
                            ? "—"
                            : r.finalAdjustmentQty > 0
                              ? `+${r.finalAdjustmentQty}`
                              : r.finalAdjustmentQty}
                        </td>
                        <td>{r.reviewStatus}</td>
                        <td>
                          {r.postingStatus}
                          {r.reconBlocked
                            ? ` · ${tst(locale, "stk.recon.blocked")}`
                            : ""}
                        </td>
                      </tr>
                    ))
                  : null}
                {view === "warehouse"
                  ? pageSlice(warehouseRows, safePage, pageSize).map((r) => (
                      <tr key={r.key}>
                        <td>
                          <Link
                            href={r.href}
                            className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline"
                          >
                            {warehouseName(r.warehouseId)}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap" dir="ltr">
                          {r.lastStocktakingAt
                            ? formatDateTime(r.lastStocktakingAt, locale)
                            : "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.sessionCount}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.countedItems}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.unresolvedVariances}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.postedAdjustments}
                        </td>
                      </tr>
                    ))
                  : null}
                {view === "item-history"
                  ? pageSlice(itemRows, safePage, pageSize).map((r) => (
                      <tr key={r.key}>
                        <td>
                          {r.itemHref ? (
                            <Link
                              href={r.itemHref}
                              className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {r.itemCode}
                            </Link>
                          ) : (
                            <span className="font-mono" dir="ltr">
                              {r.itemCode}
                            </span>
                          )}
                          <div className="text-[11px] text-[var(--am-text-secondary)]">
                            {locale === "ar" ? r.nameAr : r.nameEn}
                          </div>
                        </td>
                        <td>
                          <Link
                            href={r.warehouseHref}
                            className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                          >
                            {warehouseName(r.warehouseId)}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap" dir="ltr">
                          {formatDateTime(r.stocktakingAt, locale)}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.snapshotQty ?? "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.physicalQty ?? "—"}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.variance == null
                            ? "—"
                            : r.variance > 0
                              ? `+${r.variance}`
                              : r.variance}
                        </td>
                        <td className="tabular-nums" dir="ltr">
                          {r.finalPostedAdjustment == null
                            ? "—"
                            : r.finalPostedAdjustment > 0
                              ? `+${r.finalPostedAdjustment}`
                              : r.finalPostedAdjustment}
                        </td>
                        <td>
                          <Link
                            href={r.sessionHref}
                            className="am-focus-ring font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {r.sessionNumber}
                          </Link>
                        </td>
                      </tr>
                    ))
                  : null}
                {view === "adjustments"
                  ? pageSlice(adjustmentRows, safePage, pageSize).map((r) => (
                      <tr key={r.key}>
                        <td>
                          <Link
                            href={r.sessionHref}
                            className="am-focus-ring font-mono font-semibold text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {r.sessionNumber}
                          </Link>
                        </td>
                        <td className="font-mono text-[11px]" dir="ltr">
                          {r.lineId || "—"}
                        </td>
                        <td>
                          <Link
                            href={r.movementHref}
                            className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline"
                            dir="ltr"
                          >
                            {r.movementId}
                          </Link>
                        </td>
                        <td>
                          {r.itemHref ? (
                            <Link
                              href={r.itemHref}
                              className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {r.itemCode}
                            </Link>
                          ) : (
                            <span className="font-mono" dir="ltr">
                              {r.itemCode}
                            </span>
                          )}
                        </td>
                        <td>{warehouseName(r.warehouseId)}</td>
                        <td className="tabular-nums" dir="ltr">
                          {r.adjustmentQty == null
                            ? "—"
                            : r.adjustmentQty > 0
                              ? `+${r.adjustmentQty}`
                              : r.adjustmentQty}
                        </td>
                        <td className="whitespace-nowrap" dir="ltr">
                          {formatDateTime(r.postingDate, locale)}
                        </td>
                        <td>{tir(locale, "ir.stk.post.applied")}</td>
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          </div>
        )}
        {view !== "summary" && rowCount > 0 ? (
          <PaginationBar
            page={safePage}
            pageCount={pageCount}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={(s) => {
              onPageSizeChange(s);
              onPageChange(1);
            }}
            label={tir(locale, "ir.pagination")}
            pageSizeLabel={tir(locale, "ir.pageSize")}
            firstLabel={tir(locale, "ir.first")}
            prevLabel={tir(locale, "ir.prev")}
            nextLabel={tir(locale, "ir.next")}
            lastLabel={tir(locale, "ir.last")}
            dir={locale === "ar" ? "rtl" : "ltr"}
          />
        ) : null}
      </PageSurface>
    </div>
  );
}
