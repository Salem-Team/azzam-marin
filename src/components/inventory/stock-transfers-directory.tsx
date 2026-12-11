"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Plus, Trash2, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to } from "@/i18n/ops";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildTransferOpsKpis,
  listTransfersForOps,
} from "@/lib/inventory-operations";
import { exportTransferReportCsv } from "@/lib/inventory-reports";
import {
  availableQtyInWarehouse,
  resolveItemOnHand,
} from "@/lib/item-on-hand";
import {
  StockError,
  transferStockBatch,
  useStockMovements,
  useWarehouseStock,
} from "@/lib/inventory-stock-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useItems } from "@/lib/items-store";
import { listRowClassName } from "@/lib/list-row-highlight";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

type LineDraft = { key: string; itemId: string; qty: string };

function newLine(): LineDraft {
  return { key: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, itemId: "", qty: "" };
}

function StockTransfersInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("xfer")?.trim() ?? "";
  const movements = useStockMovements();
  useWarehouseStock();
  const items = useItems();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([newLine()]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const submitLock = useRef(createSubmitLock());
  const batchOpId = useRef<string | null>(null);

  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const activeItems = items.filter((i) => i.status === "active");

  const warehouseOptions = useMemo(
    () =>
      activeWarehouses.map((w) => ({
        id: w.id,
        label: locale === "ar" ? w.nameAr : w.nameEn,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    [activeWarehouses, locale],
  );

  const itemOptions = useMemo(
    () =>
      activeItems.map((item) => ({
        id: item.id,
        label: locale === "ar" ? item.nameAr : item.nameEn,
        secondary: item.itemCode,
        keywords: `${item.itemCode} ${item.nameEn} ${item.nameAr} ${item.barcode ?? ""}`,
      })),
    [activeItems, locale],
  );

  const transfers = useMemo(() => {
    const rows = listTransfersForOps(movements, warehouses, items, {
      period,
      fromWarehouseId: fromWarehouseId || undefined,
      toWarehouseId: toWarehouseId || undefined,
      query,
    });
    if (!highlightId) return rows;
    const hit = listTransfersForOps(movements, warehouses, items).find(
      (t) =>
        t.transferKey === highlightId ||
        t.key === highlightId ||
        t.referenceId === highlightId,
    );
    if (!hit) return rows;
    if (rows.some((t) => t.key === hit.key)) return rows;
    return [hit, ...rows];
  }, [
    movements,
    warehouses,
    items,
    period,
    fromWarehouseId,
    toWarehouseId,
    query,
    highlightId,
  ]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-xfer-id="${CSS.escape(highlightId)}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, transfers]);

  const kpis = useMemo(() => buildTransferOpsKpis(transfers), [transfers]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function exportCsv() {
    const csv = exportTransferReportCsv(transfers, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-transfers.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  function updateLine(key: string, patch: Partial<LineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!submitLock.current.tryAcquire()) return;
    setSubmitting(true);
    try {
      const parsed = lines
        .map((l) => ({ itemId: l.itemId, qty: Number(l.qty) }))
        .filter((l) => l.itemId && Number.isFinite(l.qty) && l.qty > 0);
      if (!fromWarehouseId || !toWarehouseId || parsed.length === 0) {
        throw new StockError("no-lines");
      }
      if (!batchOpId.current) {
        batchOpId.current = `ui-batch-${crypto.randomUUID()}`;
      }
      transferStockBatch({
        fromWarehouseId,
        toWarehouseId,
        lines: parsed,
        reason,
        operationId: batchOpId.current,
      });
      batchOpId.current = null;
      toast.push(to(locale, "stock.transferSuccess"));
      setLines([newLine()]);
      setReason("");
    } catch (err) {
      const code =
        err instanceof StockError
          ? err.code
          : err instanceof Error
            ? err.message
            : "unknown";
      const msg =
        code === "insufficient-stock"
          ? to(locale, "stock.insufficient")
          : code === "same-warehouse"
            ? to(locale, "stock.sameWarehouse")
            : code === "duplicate-item"
              ? to(locale, "stock.duplicateItem")
              : to(locale, "ops.saveError");
      setError(msg);
      toast.push(msg, "error");
    } finally {
      submitLock.current.release(() => setSubmitting(false));
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{to(locale, "stock.transfers")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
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
            disabled={transfers.length === 0}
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
            label: to(locale, "stock.kpi.transfers"),
            value: formatCount(kpis.totalTransfers, locale),
            tone: "navy",
          },
          {
            id: "ok",
            label: to(locale, "stock.kpi.completed"),
            value: formatCount(kpis.completedTransfers, locale),
            tone: "green",
          },
          {
            id: "bad",
            label: to(locale, "stock.kpi.incomplete"),
            value: formatCount(kpis.incompleteTransfers, locale),
            tone: "amber",
          },
          {
            id: "qty",
            label: to(locale, "stock.kpi.transferQty"),
            value: formatCount(kpis.totalQty, locale),
            tone: "blue",
          },
        ]}
      />

      <PageSurface fill={false} className="p-4">
        <form className="grid gap-3" onSubmit={submit}>
          {error ? (
            <p className="text-[12.5px] font-medium text-[var(--am-danger-600)]">
              {error}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.from")}
              </span>
              <EntitySelect
                quickCreate="warehouse"
                className={inputClass}
                label={to(locale, "stock.from")}
                required
                value={fromWarehouseId}
                onChange={setFromWarehouseId}
                options={warehouseOptions}
                placeholder="—"
                searchPlaceholder={to(locale, "ops.search")}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {to(locale, "stock.to")}
              </span>
              <EntitySelect
                quickCreate="warehouse"
                className={inputClass}
                label={to(locale, "stock.to")}
                required
                value={toWarehouseId}
                onChange={setToWarehouseId}
                options={warehouseOptions}
                placeholder="—"
                searchPlaceholder={to(locale, "ops.search")}
              />
            </label>
          </div>

          <div className="space-y-2">
            {lines.map((line) => {
              const item = items.find((row) => row.id === line.itemId);
              const onHand = item ? resolveItemOnHand(item) : null;
              const available =
                fromWarehouseId && line.itemId
                  ? availableQtyInWarehouse(fromWarehouseId, line.itemId)
                  : 0;
              const showTotal =
                onHand != null && onHand.ledgerQty !== available;
              const showCatalog =
                onHand != null &&
                onHand.catalogSeedQty !== onHand.ledgerQty;
              return (
                <div
                  key={line.key}
                  className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3 sm:grid-cols-[1fr_8rem_auto]"
                >
                  <label className="block min-w-0">
                    <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                      {to(locale, "po.item")}
                    </span>
                    <EntitySelect
                      quickCreate="item"
                      className={inputClass}
                      label={to(locale, "po.item")}
                      required
                      value={line.itemId}
                      onChange={(id) => updateLine(line.key, { itemId: id })}
                      options={itemOptions}
                      placeholder="—"
                      searchPlaceholder={to(locale, "ops.search")}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                      {to(locale, "stock.qty")}
                    </span>
                    <input
                      className={inputClass}
                      dir="ltr"
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) =>
                        updateLine(line.key, { qty: e.target.value })
                      }
                      required
                    />
                    {fromWarehouseId && line.itemId && onHand ? (
                      <div className="mt-1 space-y-0.5 text-[11px] text-[var(--am-text-secondary)]">
                        <p>
                          {to(locale, "stock.availableInSource")}:{" "}
                          <span dir="ltr">
                            {available}
                            {item ? ` ${item.unitOfMeasure}` : ""}
                          </span>
                        </p>
                        {showTotal && onHand ? (
                          <p>
                            {to(locale, "stock.itemTotal")}:{" "}
                            <span dir="ltr">
                              {onHand.ledgerQty}
                              {item ? ` ${item.unitOfMeasure}` : ""}
                            </span>
                          </p>
                        ) : null}
                        {showCatalog && onHand ? (
                          <p>
                            {to(locale, "stock.catalogSeedNote")}{" "}
                            <span dir="ltr">
                              {onHand.catalogSeedQty}
                              {item ? ` ${item.unitOfMeasure}` : ""}
                            </span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      className="am-focus-ring inline-flex h-9 items-center gap-1 rounded-[var(--am-radius-md)] px-2 text-[12px] text-[var(--am-danger-600)] disabled:opacity-40"
                      disabled={lines.length <= 1}
                      onClick={() =>
                        setLines((prev) => prev.filter((l) => l.key !== line.key))
                      }
                      aria-label={to(locale, "stock.removeLine")}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      {to(locale, "stock.removeLine")}
                    </button>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              className="am-btn am-btn--secondary text-[12px]"
              onClick={() => setLines((prev) => [...prev, newLine()])}
            >
              <Plus className="size-3.5" aria-hidden />
              {to(locale, "stock.addLine")}
            </button>
          </div>

          <label className="block max-w-xl">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "stock.reason")}
            </span>
            <input
              className={inputClass}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <div>
            <button
              type="submit"
              disabled={submitting}
              className="am-btn am-btn--primary am-focus-ring"
            >
              {to(locale, "stock.batchTransfer")}
            </button>
          </div>
        </form>
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="border-b border-[var(--am-border-default)] p-3">
          <input
            className={inputClass}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {transfers.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{to(locale, "stock.movementId")}</th>
                  <th className="px-3 py-2.5">{to(locale, "po.item")}</th>
                  <th className="px-3 py-2.5">{to(locale, "stock.from")}</th>
                  <th className="px-3 py-2.5">{to(locale, "stock.to")}</th>
                  <th className="px-3 py-2.5 text-end">{to(locale, "stock.qty")}</th>
                  <th className="px-3 py-2.5">{to(locale, "po.status")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.date")}</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => {
                  const highlighted =
                    highlightId === t.transferKey ||
                    highlightId === t.key ||
                    highlightId === t.referenceId;
                  return (
                  <tr
                    key={t.key}
                    data-xfer-id={t.transferKey}
                    className={listRowClassName(highlighted)}
                  >
                    <td className="px-3 py-2.5 align-top" dir="ltr">
                      <div className="flex max-w-[16rem] flex-col gap-1 sm:max-w-[22rem]">
                        <code
                          className="break-all text-[11px] font-mono leading-snug text-[var(--am-text-primary)]"
                          title={t.transferKey}
                        >
                          {t.transferKey}
                        </code>
                        <button
                          type="button"
                          className="am-focus-ring w-fit text-start text-[10px] font-semibold text-[var(--am-blue-700)] hover:underline"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(t.transferKey);
                              toast.push(to(locale, "stock.copyOk"));
                            } catch {
                              toast.push(to(locale, "stock.copyFail"), "error");
                            }
                          }}
                        >
                          {to(locale, "stock.copyRef")}
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {t.itemCode} — {locale === "ar" ? t.nameAr : t.nameEn}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">
                      {t.fromWarehouseCode}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]" dir="ltr">
                      {t.toWarehouseCode}
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {t.qty}
                    </td>
                    <td className="px-3 py-2.5">
                      {t.status === "complete"
                        ? to(locale, "stock.kpi.completed")
                        : to(locale, "stock.kpi.incomplete")}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                      {formatDateTime(t.createdAt, locale)}
                    </td>
                  </tr>
                  );
                })}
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
    </PageFrame>
  );
}

export function StockTransfersDirectory() {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <StockTransfersInner />
      </Suspense>
    </ToastProvider>
  );
}
