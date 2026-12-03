"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to } from "@/i18n/ops";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildOperationsMovementKpis,
  withBalanceBefore,
} from "@/lib/inventory-operations";
import {
  buildStockMovementReport,
  exportMovementReportCsv,
} from "@/lib/inventory-reports";
import {
  useStockMovements,
  type StockMovementType,
} from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { resolveMovementDocumentLink } from "@/lib/stocktaking-integration";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

const TYPE_FILTERS: Array<StockMovementType | ""> = [
  "",
  "receipt",
  "issue",
  "transfer_out",
  "transfer_in",
  "adjustment",
];

function StockMovementsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const movements = useStockMovements();
  const items = useItems();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<StockMovementType | "">("");
  const [warehouseId, setWarehouseId] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const kpis = useMemo(
    () => buildOperationsMovementKpis(movements, period),
    [movements, period],
  );

  const rows = useMemo(() => {
    const base = buildStockMovementReport(movements, warehouses, items, {
      period,
      warehouseId: warehouseId || undefined,
      type: typeFilter || undefined,
      referenceQuery: query,
    });
    const q = query.trim().toLowerCase();
    const filtered = q
      ? base.filter((r) => {
          const hay = `${r.itemCode} ${r.nameEn} ${r.nameAr} ${r.movementId} ${r.referenceId} ${r.reason}`.toLowerCase();
          const item = items.find((i) => i.id === r.itemId);
          const oem = `${item?.oemNumber ?? ""} ${item?.partNumber ?? ""} ${item?.barcode ?? ""}`.toLowerCase();
          return hay.includes(q) || oem.includes(q);
        })
      : base;
    return withBalanceBefore(filtered);
  }, [movements, warehouses, items, period, warehouseId, typeFilter, query]);

  const detail = rows.find((r) => r.movementId === detailId) ?? null;

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function exportCsv() {
    const csv = exportMovementReportCsv(rows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-movements.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{to(locale, "stock.movements")}</h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.demoPersist")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <Link
            href="/stock-adjustments?mode=receive"
            className="am-btn am-btn--secondary text-[12px]"
          >
            {to(locale, "stock.createReceive")}
          </Link>
          <Link
            href="/stock-adjustments?mode=issue"
            className="am-btn am-btn--secondary text-[12px]"
          >
            {to(locale, "stock.createIssue")}
          </Link>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {to(locale, "ops.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={exportCsv}
            disabled={rows.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {to(locale, "ops.export")}
          </button>
        </div>
      </div>

      <OpsKpiStrip
        items={[
          {
            id: "total",
            label: to(locale, "stock.kpi.total"),
            value: formatCount(kpis.totalMovements, locale),
            tone: "navy",
          },
          {
            id: "in",
            label: to(locale, "stock.kpi.in"),
            value: formatCount(kpis.qtyIn, locale),
            tone: "green",
          },
          {
            id: "out",
            label: to(locale, "stock.kpi.out"),
            value: formatCount(kpis.qtyOut, locale),
            tone: "red",
          },
          {
            id: "xfer",
            label: to(locale, "stock.kpi.transfer"),
            value: formatCount(kpis.transferQty, locale),
            href: "/stock-transfers",
            tone: "blue",
          },
          {
            id: "adj",
            label: to(locale, "stock.kpi.adjust"),
            value: formatCount(kpis.adjustmentQty, locale),
            href: "/stock-adjustments",
            tone: "amber",
          },
        ]}
      />

      <PageSurface fill={false} className="overflow-hidden">
        <div className="grid gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-3">
          <input
            className={inputClass}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={inputClass}
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as StockMovementType | "")
            }
            aria-label={to(locale, "stock.filterType")}
          >
            <option value="">{to(locale, "stock.filterTypeAll")}</option>
            {TYPE_FILTERS.filter(Boolean).map((t) => (
              <option key={t} value={t}>
                {to(locale, `stock.type.${t}` as "stock.type.receipt")}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            aria-label={to(locale, "gr.warehouse")}
          >
            <option value="">{to(locale, "stock.filterWarehouseAll")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {locale === "ar" ? w.nameAr : w.nameEn}
              </option>
            ))}
          </select>
        </div>
        {rows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] text-start text-[12.5px]">
              <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5">{to(locale, "stock.movementId")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.date")}</th>
                  <th className="px-3 py-2.5">{to(locale, "po.status")}</th>
                  <th className="px-3 py-2.5">{to(locale, "po.item")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.warehouse")}</th>
                  <th className="px-3 py-2.5">{to(locale, "stock.to")}</th>
                  <th className="px-3 py-2.5 text-end">
                    {to(locale, "stock.balanceBefore")}
                  </th>
                  <th className="px-3 py-2.5 text-end">{to(locale, "stock.qtyIn")}</th>
                  <th className="px-3 py-2.5 text-end">{to(locale, "stock.qtyOut")}</th>
                  <th className="px-3 py-2.5 text-end">
                    {to(locale, "stock.balanceAfter")}
                  </th>
                  <th className="px-3 py-2.5">{to(locale, "ops.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.key}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td
                      className="px-3 py-2.5 font-mono text-[11px]"
                      dir="ltr"
                      title={r.movementId}
                    >
                      {r.movementId.slice(0, 16)}
                      {r.movementId.length > 16 ? "…" : ""}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                      {formatDateTime(r.createdAt, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      {to(
                        locale,
                        `stock.type.${r.type}` as "stock.type.receipt",
                      )}
                    </td>
                    <td
                      className="max-w-[12rem] truncate px-3 py-2.5"
                      title={`${r.itemCode} — ${locale === "ar" ? r.nameAr : r.nameEn}`}
                    >
                      <Link
                        href={`/items/${encodeURIComponent(r.itemCode)}`}
                        className="text-[var(--am-interaction)] hover:underline"
                      >
                        {r.itemCode}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5">
                      {locale === "ar" ? r.warehouseNameAr : r.warehouseNameEn}
                    </td>
                    <td className="px-3 py-2.5">{r.toWarehouseCode ?? "—"}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {r.balanceBefore ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {r.qtyIn || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {r.qtyOut || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums font-semibold" dir="ltr">
                      {r.balanceAfter ?? "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        className="text-[12px] font-semibold text-[var(--am-interaction)]"
                        onClick={() => setDetailId(r.movementId)}
                      >
                        {to(locale, "stock.details")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={to(locale, "ops.import")}
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "warehouses.importUnavailable")}
        </p>
      </ModalDialog>

      <ModalDialog
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={to(locale, "stock.details")}
      >
        {detail ? (
          <dl className="grid gap-2 text-[12.5px] sm:grid-cols-2">
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "stock.movementId")}
              </dt>
              <dd className="font-mono" dir="ltr">
                {detail.movementId}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "gr.date")}
              </dt>
              <dd dir="ltr">{formatDateTime(detail.createdAt, locale)}</dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">Type</dt>
              <dd>
                {to(
                  locale,
                  `stock.type.${detail.type}` as "stock.type.receipt",
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "po.item")}
              </dt>
              <dd>
                {detail.itemCode} —{" "}
                {locale === "ar" ? detail.nameAr : detail.nameEn}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "gr.warehouse")}
              </dt>
              <dd>
                {locale === "ar"
                  ? detail.warehouseNameAr
                  : detail.warehouseNameEn}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "stock.to")}
              </dt>
              <dd>{detail.toWarehouseCode ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "stock.balanceBefore")}
              </dt>
              <dd dir="ltr">{detail.balanceBefore ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "stock.balanceAfter")}
              </dt>
              <dd dir="ltr">{detail.balanceAfter ?? "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[var(--am-text-secondary)]">
                {to(locale, "stock.reason")}
              </dt>
              <dd>
                {[detail.reason, detail.referenceType, detail.referenceId]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
              {(() => {
                const doc = resolveMovementDocumentLink({
                  referenceType: detail.referenceType,
                  referenceId: detail.referenceId,
                  type: detail.type,
                  reason: detail.reason,
                });
                if (!doc?.href) return null;
                return (
                  <p className="mt-2">
                    <Link
                      href={doc.href}
                      className="am-focus-ring text-[12.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
                    >
                      {locale === "ar" ? doc.labelAr : doc.labelEn}
                      {" → "}
                      <span dir="ltr">{doc.id}</span>
                    </Link>
                  </p>
                );
              })()}
            </div>
          </dl>
        ) : null}
      </ModalDialog>
    </PageFrame>
  );
}

export function StockMovementsDirectory() {
  return (
    <ToastProvider>
      <StockMovementsInner />
    </ToastProvider>
  );
}
