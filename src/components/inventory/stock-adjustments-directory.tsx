"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to } from "@/i18n/ops";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildAdjustmentOpsKpis,
  buildAdjustmentReport,
  exportAdjustmentReportCsv,
} from "@/lib/inventory-operations";
import { availableQtyInWarehouse, resolveItemOnHand } from "@/lib/item-on-hand";
import {
  confirmPostCatalogOpenings,
  listReadyOpeningCandidates,
} from "@/lib/opening-balance-reconciliation";
import { createSubmitLock } from "@/lib/submit-lock";
import {
  hasOpeningBalance,
  issueStock,
  postOpeningBalance,
  receiveStock,
  StockError,
  useStockMovements,
  useWarehouseStock,
} from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

type StockOpMode = "receive" | "issue" | "adjust" | "opening";

const ADJUST_REASONS = [
  { id: "physical", en: "Physical inventory correction", ar: "تصحيح جرد فعلي" },
  { id: "damaged", en: "Damaged stock", ar: "تالف" },
  { id: "missing", en: "Missing stock", ar: "فاقد" },
  { id: "found", en: "Found stock", ar: "زيادة مكتشفة" },
  { id: "data", en: "Data correction", ar: "تصحيح بيانات" },
  { id: "other", en: "Other", ar: "أخرى" },
] as const;

function parseMode(raw: string | null): StockOpMode {
  if (
    raw === "receive" ||
    raw === "issue" ||
    raw === "adjust" ||
    raw === "opening"
  ) {
    return raw;
  }
  if (raw === "in") return "receive";
  if (raw === "out") return "issue";
  return "adjust";
}

function AdjustmentsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const search = useSearchParams();
  useWarehouseStock();
  const movements = useStockMovements();
  const allWarehouses = useWarehouses();
  const warehouses = allWarehouses.filter((w) => w.status === "active");
  const allItems = useItems();
  const items = allItems.filter((i) => i.status === "active");
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [listQuery, setListQuery] = useState("");
  const [dirFilter, setDirFilter] = useState<"" | "increase" | "decrease">("");

  const initialMode = parseMode(search.get("mode"));
  const [mode, setMode] = useState<StockOpMode>(initialMode);
  const [warehouseId, setWarehouseId] = useState(
    search.get("warehouseId") ?? "",
  );
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [countedQty, setCountedQty] = useState("");
  const [reason, setReason] = useState("");
  const [reasonPreset, setReasonPreset] = useState<string>("physical");
  const [reference, setReference] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [reconcileSelected, setReconcileSelected] = useState<string[]>([]);
  const submitLock = useRef(createSubmitLock());
  const opId = useRef<string | null>(null);

  const readyOpenings = useMemo(
    () =>
      mode === "opening" && warehouseId
        ? listReadyOpeningCandidates(warehouseId, items)
        : [],
    [mode, warehouseId, items],
  );

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  const selectedItem = allItems.find((row) => row.id === itemId);
  const onHand = selectedItem ? resolveItemOnHand(selectedItem) : null;
  const available =
    warehouseId && itemId
      ? availableQtyInWarehouse(warehouseId, itemId)
      : 0;
  const openingExists =
    warehouseId && itemId ? hasOpeningBalance(warehouseId, itemId) : false;

  const counted = Number(countedQty);
  const difference =
    mode === "adjust" && Number.isFinite(counted)
      ? counted - available
      : null;

  const adjustmentRows = useMemo(
    () =>
      buildAdjustmentReport(movements, allWarehouses, allItems, {
        period,
        query: listQuery,
        direction: dirFilter,
        // Receive / Issue / Adjust / Opening tabs all post here — list must match.
        types: ["receipt", "issue", "adjustment"],
        workspaceOnly: true,
      }),
    [movements, allWarehouses, allItems, period, listQuery, dirFilter],
  );
  const adjKpis = useMemo(
    () => buildAdjustmentOpsKpis(adjustmentRows),
    [adjustmentRows],
  );

  const modeTabs = useMemo(
    () =>
      (
        [
          ["receive", locale === "ar" ? "استلام" : "Receive"],
          ["issue", locale === "ar" ? "صرف" : "Issue"],
          ["adjust", locale === "ar" ? "تسوية" : "Adjust"],
          ["opening", locale === "ar" ? "افتتاحي" : "Opening"],
        ] as const
      ),
    [locale],
  );

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        id: w.id,
        label: locale === "ar" ? w.nameAr : w.nameEn,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    [warehouses, locale],
  );

  const itemOptions = useMemo(
    () =>
      items.map((i) => ({
        id: i.id,
        label: locale === "ar" ? i.nameAr : i.nameEn,
        secondary: i.itemCode,
        keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.barcode ?? ""}`,
      })),
    [items, locale],
  );

  const adjustReasonOptions = useMemo(
    () =>
      ADJUST_REASONS.map((r) => ({
        id: r.id,
        label: locale === "ar" ? r.ar : r.en,
        keywords: `${r.en} ${r.ar}`,
      })),
    [locale],
  );

  const dirFilterOptions = useMemo(
    () => [
      { id: "", label: to(locale, "stock.filterTypeAll") },
      { id: "increase", label: to(locale, "stock.kpi.adjUp") },
      { id: "decrease", label: to(locale, "stock.kpi.adjDown") },
    ],
    [locale],
  );

  function exportCsv() {
    const csv = exportAdjustmentReportCsv(adjustmentRows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-adjustments.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(to(locale, "ops.exportSuccess"));
  }

  function resolveReason(): string {
    if (reason.trim()) return reason.trim();
    const preset = ADJUST_REASONS.find((r) => r.id === reasonPreset);
    return preset
      ? locale === "ar"
        ? preset.ar
        : preset.en
      : reasonPreset;
  }

  function submit() {
    if (!submitLock.current.tryAcquire()) return;
    setSubmitting(true);
    try {
      if (!warehouseId || !itemId) {
        toast.push(to(locale, "ops.required"), "error");
        return;
      }

      const ref = reference.trim();

      if (mode === "opening") {
        const n = Number(qty);
        if (!Number.isFinite(n) || n <= 0) {
          toast.push(to(locale, "ops.required"), "error");
          return;
        }
        const cost = unitCost.trim() ? Number(unitCost) : undefined;
        postOpeningBalance({
          warehouseId,
          itemId,
          qty: n,
          unitCost: cost != null && Number.isFinite(cost) ? cost : undefined,
          notes: resolveReason(),
        });
        toast.push(to(locale, "stock.openingPosted"));
        setQty("1");
        setReason("");
        setUnitCost("");
        return;
      }

      if (mode === "adjust") {
        if (!Number.isFinite(counted) || counted < 0) {
          toast.push(to(locale, "ops.required"), "error");
          return;
        }
        const diff = counted - available;
        if (diff === 0) {
          toast.push(
            locale === "ar" ? "لا يوجد فرق للتسوية" : "No variance to post",
            "error",
          );
          return;
        }
        if (!opId.current) opId.current = `ui-adjust-${crypto.randomUUID()}`;
        const operationId = opId.current;
        const why = `${resolveReason()} diff=${diff > 0 ? "+" : ""}${diff}`;
        if (diff > 0) {
          receiveStock({
            warehouseId,
            itemId,
            qty: diff,
            reason: why,
            type: "adjustment",
            referenceType: "adjust-up",
            referenceId: ref || undefined,
            operationId,
          });
        } else {
          issueStock({
            warehouseId,
            itemId,
            qty: Math.abs(diff),
            reason: why,
            type: "adjustment",
            referenceType: "adjust-down",
            referenceId: ref || undefined,
            operationId,
          });
        }
        opId.current = null;
        toast.push(to(locale, "ops.saveSuccess"));
        setCountedQty("");
        setReason("");
        setReference("");
        return;
      }

      const n = Number(qty);
      if (!Number.isFinite(n) || n <= 0) {
        toast.push(to(locale, "ops.required"), "error");
        return;
      }
      if (!opId.current) opId.current = `ui-${mode}-${crypto.randomUUID()}`;
      const operationId = opId.current;
      if (mode === "receive") {
        receiveStock({
          warehouseId,
          itemId,
          qty: n,
          reason: resolveReason(),
          type: "receipt",
          referenceType: ref ? "manual-receive" : undefined,
          referenceId: ref || undefined,
          operationId,
        });
      } else {
        issueStock({
          warehouseId,
          itemId,
          qty: n,
          reason: resolveReason(),
          type: "issue",
          referenceType: ref ? "manual-issue" : undefined,
          referenceId: ref || undefined,
          operationId,
        });
      }
      opId.current = null;
      toast.push(to(locale, "ops.saveSuccess"));
      setQty("1");
      setReason("");
      setReference("");
    } catch (err) {
      const msg =
        err instanceof StockError && err.code === "insufficient-stock"
          ? to(locale, "stock.insufficient")
          : err instanceof StockError && err.code === "opening-already-posted"
            ? to(locale, "stock.openingDuplicate")
            : err instanceof StockError && err.code === "inactive-warehouse"
              ? locale === "ar"
                ? "المخزن غير نشط"
                : "Warehouse is inactive"
              : to(locale, "ops.saveError");
      toast.push(msg, "error");
    } finally {
      submitLock.current.release(() => setSubmitting(false));
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">
            {to(locale, "stock.adjustments")}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <Link
            href="/stocktaking"
            className="am-btn am-btn--secondary am-focus-ring"
          >
            {to(locale, "stock.viewStocktaking")}
          </Link>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {to(locale, "ops.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
            onClick={exportCsv}
            disabled={adjustmentRows.length === 0}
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
            label: to(locale, "stock.kpi.adjTotal"),
            value: formatCount(adjKpis.totalAdjustments, locale),
            tone: "navy",
          },
          {
            id: "up",
            label: to(locale, "stock.kpi.adjUp"),
            value: formatCount(adjKpis.positiveCount, locale),
            tone: "green",
          },
          {
            id: "down",
            label: to(locale, "stock.kpi.adjDown"),
            value: formatCount(adjKpis.negativeCount, locale),
            tone: "red",
          },
          {
            id: "qty",
            label: to(locale, "stock.kpi.adjust"),
            value: formatCount(
              adjKpis.positiveQty + adjKpis.negativeQty,
              locale,
            ),
            tone: "blue",
          },
        ]}
      />

      <PageSurface fill={false} className="overflow-hidden">
        <div
          role="tablist"
          aria-label={to(locale, "stock.adjustments")}
          className="flex gap-1 overflow-x-auto border-b border-[var(--am-border-default)] px-2"
        >
          {modeTabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={cn(
                "am-focus-ring shrink-0 border-b-2 px-3 py-2.5 text-[12.5px] font-semibold whitespace-nowrap",
                mode === id
                  ? "border-[var(--am-blue-700)] text-[var(--am-blue-700)]"
                  : "border-transparent text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
              )}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 p-4 md:grid-cols-2">
          <label className="block min-w-0">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "gr.warehouse")}
            </span>
            <EntitySelect
              quickCreate="warehouse"
              className={inputClass}
              label={to(locale, "gr.warehouse")}
              value={warehouseId}
              onChange={setWarehouseId}
              options={warehouseOptions}
              placeholder="—"
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {to(locale, "po.item")}
            </span>
            <EntitySelect
              quickCreate="item"
              className={inputClass}
              label={to(locale, "po.item")}
              value={itemId}
              onChange={setItemId}
              options={itemOptions}
              placeholder="—"
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>

          {warehouseId && itemId ? (
            <div className="md:col-span-2">
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px]">
                <span className="text-[var(--am-text-secondary)]">
                  {to(locale, "stock.available")}
                </span>
                <strong className="tabular-nums" dir="ltr">
                  {available}
                  {selectedItem ? ` ${selectedItem.unitOfMeasure}` : ""}
                </strong>
                {onHand && onHand.ledgerQty !== available ? (
                  <span className="text-[var(--am-text-secondary)]" dir="ltr">
                    {to(locale, "stock.itemTotal")}: {onHand.ledgerQty}
                  </span>
                ) : null}
                {onHand && onHand.catalogSeedQty !== onHand.ledgerQty ? (
                  <span className="text-[var(--am-text-secondary)]">
                    {to(locale, "stock.catalogSeedNote")}{" "}
                    <span dir="ltr">{onHand.catalogSeedQty}</span>
                  </span>
                ) : null}
                {mode === "opening" && openingExists ? (
                  <StatusBadge
                    label={to(locale, "stock.openingDuplicate")}
                    tone="out"
                    className="px-2"
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {mode === "adjust" ? (
            <>
              <label className="block min-w-0">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "stock.systemQty")}
                </span>
                <input
                  className={inputClass}
                  dir="ltr"
                  value={String(available)}
                  readOnly
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "stock.countedQty")}
                </span>
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={countedQty}
                  onChange={(e) => setCountedQty(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "stock.difference")}
                </span>
                <StatusBadge
                  label={
                    difference == null
                      ? "—"
                      : difference > 0
                        ? `+${difference}`
                        : String(difference)
                  }
                  tone={
                    difference == null
                      ? "inventory"
                      : difference > 0
                        ? "approved"
                        : difference < 0
                          ? "out"
                          : "inventory"
                  }
                  className="px-2.5"
                />
              </div>
              <label className="block min-w-0">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "stock.reason")}
                </span>
                <SearchableEntitySelect
                  className={inputClass}
                  label={to(locale, "stock.reason")}
                  value={reasonPreset}
                  onChange={setReasonPreset}
                  options={adjustReasonOptions}
                  searchPlaceholder={to(locale, "ops.search")}
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {locale === "ar" ? "ملاحظات إضافية" : "Additional notes"}
                </span>
                <input
                  className={inputClass}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <label className="block min-w-0">
                <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {to(locale, "stock.qty")}
                </span>
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
              </label>
              {mode === "opening" ? (
                <label className="block min-w-0">
                  <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                    {locale === "ar"
                      ? "تكلفة الوحدة (اختياري)"
                      : "Unit cost (optional)"}
                  </span>
                  <input
                    className={inputClass}
                    dir="ltr"
                    inputMode="decimal"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                  />
                </label>
              ) : (
                <label className="block min-w-0">
                  <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                    {to(locale, "stock.reason")}
                  </span>
                  <input
                    className={inputClass}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
              )}
              {mode === "opening" ? (
                <label className="block min-w-0 md:col-span-2">
                  <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                    {to(locale, "stock.reason")}
                  </span>
                  <input
                    className={inputClass}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
              ) : null}
            </>
          )}

          <label className="block min-w-0 md:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {locale === "ar" ? "مرجع المستند" : "Document reference"}
            </span>
            <input
              className={inputClass}
              dir="ltr"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </label>

          <div className="md:col-span-2">
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              onClick={submit}
              disabled={submitting || (mode === "opening" && openingExists)}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        </div>

        {mode === "opening" && warehouseId ? (
          <div className="mt-4 border-t border-[var(--am-border-default)] pt-4">
            <h3 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
              {to(locale, "stock.reconcileTitle")}
            </h3>
            <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
              {to(locale, "stock.reconcileHint")}
            </p>
            {readyOpenings.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-[var(--am-text-secondary)]">
                {to(locale, "stock.reconcileNone")}
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                <p className="text-[12px] font-medium text-[var(--am-text-secondary)]">
                  {to(locale, "stock.reconcileReady")}: {readyOpenings.length}
                </p>
                <ul className="max-h-48 space-y-1 overflow-y-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2">
                  {readyOpenings.map((row) => {
                    const checked = reconcileSelected.includes(row.itemId);
                    return (
                      <li key={row.itemId}>
                        <label className="flex cursor-pointer items-center gap-2 rounded-[var(--am-radius-sm)] px-2 py-1.5 text-[12.5px] hover:bg-[var(--am-surface-page)]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setReconcileSelected((prev) =>
                                checked
                                  ? prev.filter((id) => id !== row.itemId)
                                  : [...prev, row.itemId],
                              );
                            }}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {row.itemCode} —{" "}
                            {locale === "ar" ? row.nameAr : row.nameEn}
                          </span>
                          <span className="tabular-nums" dir="ltr">
                            {row.suggestedQty}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-focus-ring"
                  disabled={submitting || reconcileSelected.length === 0}
                  onClick={() => {
                    if (!submitLock.current.tryAcquire()) return;
                    setSubmitting(true);
                    try {
                      const result = confirmPostCatalogOpenings({
                        warehouseId,
                        items,
                        itemIds: reconcileSelected,
                        notes: reason.trim() || undefined,
                      });
                      setReconcileSelected([]);
                      toast.push(
                        result.posted.length > 0
                          ? to(locale, "stock.reconcilePosted")
                          : to(locale, "stock.reconcileNone"),
                      );
                    } catch (err) {
                      toast.push(
                        err instanceof StockError
                          ? err.code
                          : to(locale, "ops.saveError"),
                        "error",
                      );
                    } finally {
                      setSubmitting(false);
                      submitLock.current.release();
                    }
                  }}
                >
                  {to(locale, "stock.reconcilePostSelected")}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </PageSurface>

      <PageSurface fill={false} className="min-w-0 overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-[var(--am-border-default)] p-3">
          <input
            className={`${inputClass} min-w-[12rem] flex-1`}
            placeholder={to(locale, "ops.search")}
            value={listQuery}
            onChange={(e) => setListQuery(e.target.value)}
          />
          <SearchableEntitySelect
            className={`${inputClass} w-auto min-w-[10rem]`}
            label={to(locale, "stock.filterType")}
            value={dirFilter}
            onChange={(id) =>
              setDirFilter(id as "" | "increase" | "decrease")
            }
            options={dirFilterOptions}
            searchPlaceholder={to(locale, "ops.search")}
          />
        </div>
        {adjustmentRows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{to(locale, "gr.date")}</th>
                  <th className="px-3 py-2.5">{to(locale, "gr.warehouse")}</th>
                  <th className="px-3 py-2.5">{to(locale, "po.item")}</th>
                  <th className="px-3 py-2.5 text-end">
                    {to(locale, "stock.difference")}
                  </th>
                  <th className="px-3 py-2.5">{to(locale, "stock.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {adjustmentRows.map((r) => (
                  <tr
                    key={r.key}
                    className="border-t border-[var(--am-border-default)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                      {formatDateTime(r.createdAt, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      {locale === "ar" ? r.warehouseNameAr : r.warehouseNameEn}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-mono text-[11px]" dir="ltr">
                        {r.itemCode}
                      </span>
                      <p className="font-semibold">
                        {locale === "ar" ? r.nameAr : r.nameEn}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-end">
                      <StatusBadge
                        label={
                          r.direction === "increase" ? `+${r.qty}` : `−${r.qty}`
                        }
                        tone={
                          r.direction === "increase" ? "approved" : "out"
                        }
                        className="px-2"
                      />
                    </td>
                    <td
                      className="max-w-[14rem] truncate px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]"
                      title={r.reason}
                    >
                      {r.reason || "—"}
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
        footer={
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={() => setImportOpen(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "warehouses.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function StockAdjustmentsDirectory() {
  return (
    <ToastProvider>
      <AdjustmentsInner />
    </ToastProvider>
  );
}
