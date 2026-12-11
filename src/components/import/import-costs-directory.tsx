"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Ship,
  Upload,
  Warehouse,
} from "lucide-react";

import { CatalogKpiStrip } from "@/components/catalog/catalog-kpi-strip";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { importCostErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatCount, formatDateTime, formatMoney } from "@/lib/format";
import {
  approveImportCostAllocation,
  getImportCostByShipmentId,
  ImportCostError,
  importCostChargeTotal,
  listImportCosts,
  previewImportCostAllocation,
  upsertImportCost,
  useImportCosts,
} from "@/lib/import-costs-store";
import {
  getImportShipmentById,
  ImportShipmentError,
  postImportShipmentReceipt,
  prepareImportShipmentGrDraft,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { getItemById } from "@/lib/items-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  ImportCostAllocationMethod,
  ImportCostAllocationPreview,
  ImportCostChargeKind,
  ImportCostRecord,
} from "@/types/import-cost";

const CHARGE_KINDS: ImportCostChargeKind[] = [
  "freight",
  "customs",
  "insurance",
  "other",
];

const EMPTY_CHARGES: Record<ImportCostChargeKind, string> = {
  freight: "0",
  customs: "0",
  insurance: "0",
  other: "0",
};

const EMPTY_CHARGE_METHODS: Record<
  ImportCostChargeKind,
  ImportCostAllocationMethod | ""
> = {
  freight: "",
  customs: "",
  insurance: "",
  other: "",
};

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportImportCostsCsv(
  rows: readonly ImportCostRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الشحنة",
          "طريقة التوزيع",
          "إجمالي المصاريف",
          "تاريخ التوزيع",
          "تطبيق التكلفة",
          "التحديث",
        ]
      : [
          "Shipment",
          "Allocation method",
          "Total charges",
          "Allocated at",
          "Catalog applied",
          "Updated",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    const shipment = getImportShipmentById(row.shipmentId);
    lines.push(
      [
        shipment?.number ?? row.shipmentId,
        row.allocationMethod,
        String(importCostChargeTotal(row)),
        row.allocatedAt ?? "",
        row.catalogCostAppliedAt ?? "",
        row.updatedAt,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function methodLabel(
  locale: import("@/types/i18n").Locale,
  method: ImportCostAllocationMethod,
): string {
  return tif(locale, `ic.method.${method}` as "ic.method.value");
}

function worksheetStatus(
  record: ImportCostRecord,
  locale: import("@/types/i18n").Locale,
): { label: string; tone: "pending" | "inTransit" | "approved" } {
  if (record.catalogCostAppliedAt) {
    return { label: tif(locale, "ic.status.catalog"), tone: "approved" };
  }
  if (record.allocatedAt) {
    return { label: tif(locale, "ic.status.allocated"), tone: "inTransit" };
  }
  return { label: tif(locale, "ic.status.draft"), tone: "pending" };
}

function Inner() {
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const costs = useImportCosts();
  const shipments = useImportShipments();
  const warehouses = useWarehouses();
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === "active"),
    [warehouses],
  );

  const shipmentOptions = useMemo(
    () =>
      shipments.map((s) => ({
        id: s.id,
        label: s.number,
        keywords: s.number,
      })),
    [shipments],
  );

  const allocationMethodOptions = useMemo(
    () =>
      (
        ["value", "quantity", "weight", "manual"] as ImportCostAllocationMethod[]
      ).map((id) => ({
        id,
        label: tif(locale, `ic.method.${id}` as "ic.method.value"),
      })),
    [locale],
  );

  const chargeMethodOptions = useMemo(
    () => [
      { id: "", label: tif(locale, "ic.chargeMethod.default") },
      ...(
        ["value", "quantity", "weight", "manual"] as ImportCostAllocationMethod[]
      ).map((id) => ({
        id,
        label: tif(locale, `ic.method.${id}` as "ic.method.value"),
      })),
    ],
    [locale],
  );

  const warehouseOptions = useMemo(() => {
    if (activeWarehouses.length === 0) {
      return [{ id: "", label: tif(locale, "ic.noWarehouse") }];
    }
    return activeWarehouses.map((w) => ({
      id: w.id,
      label: locale === "ar" ? w.nameAr : w.nameEn,
      secondary: w.code,
      keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
    }));
  }, [activeWarehouses, locale]);

  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importOpen, setImportOpen] = useState(false);
  const [shipmentId, setShipmentId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [method, setMethod] = useState<ImportCostAllocationMethod>("value");
  const [charges, setCharges] =
    useState<Record<ImportCostChargeKind, string>>(EMPTY_CHARGES);
  const [chargeMethods, setChargeMethods] = useState(EMPTY_CHARGE_METHODS);
  const [manualShares, setManualShares] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<ImportCostAllocationPreview | null>(
    null,
  );

  const selectedShipment = shipmentId
    ? getImportShipmentById(shipmentId)
    : undefined;
  const existingCost = shipmentId
    ? getImportCostByShipmentId(shipmentId)
    : undefined;
  const locked = Boolean(existingCost?.allocatedAt);

  const resolvedWarehouseId =
    warehouseId && activeWarehouses.some((w) => w.id === warehouseId)
      ? warehouseId
      : (activeWarehouses[0]?.id ?? "");

  useEffect(() => {
    const fromQuery = searchParams.get("shipment")?.trim() ?? "";
    if (!fromQuery || shipmentId) return;
    if (!getImportShipmentById(fromQuery)) return;
    loadShipmentWorksheet(fromQuery);
    // One-shot deep-link hydrate from ?shipment=
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  function loadShipmentWorksheet(nextId: string) {
    setShipmentId(nextId);
    setPreview(null);
    const cost = getImportCostByShipmentId(nextId);
    const shipment = getImportShipmentById(nextId);
    if (!cost) {
      setMethod("value");
      setCharges({ ...EMPTY_CHARGES, freight: "100" });
      setChargeMethods({ ...EMPTY_CHARGE_METHODS });
      setManualShares({});
      return;
    }
    setMethod(cost.allocationMethod);
    const nextCharges = { ...EMPTY_CHARGES };
    const nextMethods = { ...EMPTY_CHARGE_METHODS };
    for (const kind of CHARGE_KINDS) {
      const line = cost.charges.find((c) => c.kind === kind);
      nextCharges[kind] = line ? String(line.amount) : "0";
      nextMethods[kind] = line?.allocationMethod ?? "";
    }
    setCharges(nextCharges);
    setChargeMethods(nextMethods);
    const shares: Record<string, string> = {};
    for (const share of cost.manualShares) {
      shares[share.itemId] = String(share.amount);
    }
    if (shipment && cost.allocationMethod === "manual") {
      for (const line of shipment.lines) {
        if (!(line.itemId in shares)) shares[line.itemId] = "0";
      }
    }
    setManualShares(shares);
  }

  const filtered = useMemo(
    () =>
      costs.filter((c) => {
        const sh = getImportShipmentById(c.shipmentId);
        const d = sh?.actualArrivalDate || sh?.expectedArrivalDate;
        if (period && d && !isoDateInRange(d, period)) return false;
        return true;
      }),
    [costs, period],
  );

  const kpis = useMemo(() => {
    const allocated = filtered.filter((c) => c.allocatedAt).length;
    const catalog = filtered.filter((c) => c.catalogCostAppliedAt).length;
    const chargeSum = filtered.reduce(
      (sum, c) => sum + importCostChargeTotal(c),
      0,
    );
    return [
      {
        id: "worksheets",
        label: tif(locale, "ic.kpi.worksheets"),
        value: formatCount(filtered.length, locale),
        icon: FileSpreadsheet,
        tone: "navy" as const,
      },
      {
        id: "allocated",
        label: tif(locale, "ic.kpi.allocated"),
        value: formatCount(allocated, locale),
        icon: CheckCircle2,
        tone: "blue" as const,
      },
      {
        id: "catalog",
        label: tif(locale, "ic.kpi.catalog"),
        value: formatCount(catalog, locale),
        icon: ClipboardList,
        tone: "green" as const,
      },
      {
        id: "charges",
        label: tif(locale, "ic.kpi.charges"),
        value: formatMoney(chargeSum, "USD", locale),
        icon: Ship,
        tone: "orange" as const,
      },
    ];
  }, [filtered, locale]);

  const chargeTotalDraft = useMemo(
    () =>
      CHARGE_KINDS.reduce((sum, kind) => sum + (Number(charges[kind]) || 0), 0),
    [charges],
  );

  function saveCharges(): boolean {
    try {
      const chargeForms = CHARGE_KINDS.map((kind) => ({
        kind,
        descriptionEn: tif("en", `ic.charge.${kind}`),
        descriptionAr: tif("ar", `ic.charge.${kind}`),
        amount: charges[kind] || "0",
        allocationMethod: chargeMethods[kind] || undefined,
      })).filter((c) => Number(c.amount) > 0);

      if (!chargeForms.length) {
        toast.push(tif(locale, "ic.err.charges-required"), "error");
        return false;
      }

      upsertImportCost({
        shipmentId,
        allocationMethod: method,
        charges: chargeForms,
        manualShares:
          method === "manual"
            ? (selectedShipment?.lines ?? []).map((l) => ({
                itemId: l.itemId,
                amount: manualShares[l.itemId] ?? "0",
              }))
            : undefined,
      });
      setPreview(null);
      toast.push(to(locale, "ops.saveSuccess"));
      return true;
    } catch (e) {
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
      return false;
    }
  }

  function runPreview() {
    try {
      if (!saveCharges()) return;
      const next = previewImportCostAllocation(shipmentId);
      setPreview(next);
      toast.push(tif(locale, "ic.previewRun"));
    } catch (e) {
      setPreview(null);
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function allocate() {
    try {
      if (!saveCharges()) return;
      const next = previewImportCostAllocation(shipmentId);
      setPreview(next);
      approveImportCostAllocation(shipmentId);
      toast.push(tif(locale, "ic.toast.allocated"));
    } catch (e) {
      toast.push(
        e instanceof ImportCostError
          ? importCostErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function handleExport() {
    const rows = filtered.length ? filtered : listImportCosts();
    if (!rows.length) {
      toast.push(tif(locale, "ic.empty"), "error");
      return;
    }
    const csv = exportImportCostsCsv(rows, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-import-costs-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tif(locale, "ic.toast.exported"));
  }

  function resolveWarehouse(): string | null {
    if (resolvedWarehouseId) return resolvedWarehouseId;
    toast.push(tif(locale, "ic.noWarehouse"), "error");
    return null;
  }

  function grDraft() {
    const wh = resolveWarehouse();
    if (!wh || !shipmentId) return;
    try {
      const draft = prepareImportShipmentGrDraft(shipmentId, wh);
      toast.push(tif(locale, "ic.grDraft"));
      router.push(
        `/goods-receipts?po=${encodeURIComponent(draft.purchaseOrderId)}`,
      );
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function postStock() {
    const wh = resolveWarehouse();
    if (!wh || !shipmentId) return;
    try {
      postImportShipmentReceipt(shipmentId, wh);
      toast.push(tif(locale, "ic.toast.stockPosted"));
    } catch (e) {
      const code = e instanceof ImportShipmentError ? e.code : "";
      if (code === "use-goods-receipt") {
        toast.push(tif(locale, "ic.toast.useGoodsReceipt"), "error");
        try {
          const draft = prepareImportShipmentGrDraft(shipmentId, wh);
          router.push(
            `/goods-receipts?po=${encodeURIComponent(draft.purchaseOrderId)}`,
          );
        } catch {
          /* draft may fail if PO missing */
        }
        return;
      }
      toast.push(
        code === "already-posted"
          ? tif(locale, "ic.toast.stockAlready")
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  const canAct = Boolean(shipmentId);
  const canEdit = canAct && !locked;
  const selectedStatus = existingCost
    ? worksheetStatus(existingCost, locale)
    : null;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "ic.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "ic.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={handleExport}
            disabled={filtered.length === 0 && costs.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "ic.export")}
          </button>
        </div>
      </div>

      <CatalogKpiStrip cards={kpis} />

      <PageSurface fill={false} className="p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
            {tif(locale, "ic.section.worksheet")}
          </h2>
          {selectedStatus ? (
            <StatusBadge
              label={selectedStatus.label}
              tone={selectedStatus.tone}
            />
          ) : null}
        </div>

        {locked ? (
          <p
            role="status"
            className="mt-3 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-text-secondary)]"
          >
            {tif(locale, "ic.locked")}
          </p>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tif(locale, "ic.shipment")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={tif(locale, "ic.shipment")}
              value={shipmentId}
              onChange={loadShipmentWorksheet}
              options={shipmentOptions}
              placeholder={tif(locale, "ic.selectShipment")}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>

          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tif(locale, "ic.method")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={tif(locale, "ic.method")}
              value={method}
              disabled={!canEdit}
              onChange={(id) => {
                setMethod(id as ImportCostAllocationMethod);
                setPreview(null);
              }}
              options={allocationMethodOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>

          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tif(locale, "ic.warehouse")}
            </span>
            <EntitySelect
              quickCreate="warehouse"
              className={inputClass}
              label={tif(locale, "ic.warehouse")}
              value={resolvedWarehouseId}
              onChange={setWarehouseId}
              disabled={activeWarehouses.length === 0}
              options={warehouseOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
        </div>

        {shipments.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-[var(--am-text-secondary)]">
            {tif(locale, "ic.noShipments")}
          </p>
        ) : null}

        {selectedShipment ? (
          <p className="mt-3 text-[12px] text-[var(--am-text-secondary)]">
            {tif(locale, "ic.lines")}:{" "}
            <span className="font-semibold text-[var(--am-text-primary)]" dir="ltr">
              {formatCount(selectedShipment.lines.length, locale)}
            </span>
            <span className="mx-2 text-[var(--am-text-tertiary)]">·</span>
            {tif(locale, "ic.charges")}:{" "}
            <span className="font-semibold text-[var(--am-text-primary)]" dir="ltr">
              {formatMoney(chargeTotalDraft, "USD", locale)}
            </span>
          </p>
        ) : null}

        <div className="mt-5 border-t border-[var(--am-border-subtle)] pt-4">
          <h3 className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            {tif(locale, "ic.section.charges")}
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {CHARGE_KINDS.map((kind) => (
              <div
                key={kind}
                className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-base)] p-3"
              >
                <p className="text-[12px] font-semibold text-[var(--am-text-primary)]">
                  {tif(locale, `ic.charge.${kind}` as "ic.charge.freight")}
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="flex min-w-0 flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                      {tif(locale, "ic.amount")}
                    </span>
                    <input
                      className={inputClass}
                      value={charges[kind]}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setCharges((prev) => ({
                          ...prev,
                          [kind]: e.target.value,
                        }))
                      }
                      dir="ltr"
                      inputMode="decimal"
                      aria-label={tif(
                        locale,
                        `ic.charge.${kind}` as "ic.charge.freight",
                      )}
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1">
                    <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                      {tif(locale, "ic.chargeMethod")}
                    </span>
                    <SearchableEntitySelect
                      className={inputClass}
                      label={tif(locale, "ic.chargeMethod")}
                      value={chargeMethods[kind]}
                      disabled={!canEdit}
                      onChange={(id) => {
                        setChargeMethods((prev) => ({
                          ...prev,
                          [kind]: id as ImportCostAllocationMethod | "",
                        }));
                        setPreview(null);
                      }}
                      options={chargeMethodOptions}
                      searchPlaceholder={to(locale, "ops.search")}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {method === "manual" && selectedShipment ? (
          <div className="mt-4 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3">
            <p className="mb-2 text-[12px] font-semibold text-[var(--am-text-secondary)]">
              {tif(locale, "ic.manualShare")}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {selectedShipment.lines.map((line) => {
                const item = getItemById(line.itemId);
                return (
                  <li
                    key={line.itemId}
                    className="flex items-center justify-between gap-2 text-[12.5px]"
                  >
                    <span className="font-mono" dir="ltr">
                      {item?.itemCode ?? line.itemId}
                    </span>
                    <input
                      className={`${inputClass} w-28`}
                      dir="ltr"
                      disabled={!canEdit}
                      value={manualShares[line.itemId] ?? ""}
                      onChange={(e) =>
                        setManualShares((prev) => ({
                          ...prev,
                          [line.itemId]: e.target.value,
                        }))
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 border-t border-[var(--am-border-subtle)] pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 text-[12.5px] font-semibold text-[var(--am-text-primary)] disabled:opacity-50"
              disabled={!canEdit}
              onClick={() => saveCharges()}
            >
              {to(locale, "ops.save")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 text-[12.5px] font-semibold text-[var(--am-text-primary)] disabled:opacity-50"
              disabled={!canEdit}
              onClick={runPreview}
            >
              {tif(locale, "ic.previewRun")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
              disabled={!canEdit}
              onClick={allocate}
            >
              {tif(locale, "ic.approveCatalog")}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)]">
              <Warehouse className="size-3.5" aria-hidden />
              {tif(locale, "ic.section.receive")}
            </span>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 text-[12.5px] font-semibold text-[var(--am-text-primary)] disabled:opacity-50"
              disabled={!canAct}
              onClick={grDraft}
            >
              {tif(locale, "ic.grDraft")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-interaction)] px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
              disabled={!canAct}
              onClick={postStock}
            >
              {tif(locale, "ic.postStock")}
            </button>
          </div>
        </div>
      </PageSurface>

      {preview ? (
        <PageSurface fill={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--am-border-default)] px-4 py-3">
            <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
              {tif(locale, "ic.section.preview")}
            </h2>
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {methodLabel(locale, preview.method)}
              <span className="mx-2 text-[var(--am-text-tertiary)]">·</span>
              <span dir="ltr">
                {formatMoney(preview.totalCharges, "USD", locale)}
              </span>
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[32rem] text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[var(--am-text-secondary)]">
                  <th className="px-3 py-2 text-start font-semibold">
                    {tif(locale, "ic.col.item")}
                  </th>
                  <th className="px-3 py-2 text-end font-semibold">
                    {tif(locale, "ic.col.qty")}
                  </th>
                  <th className="px-3 py-2 text-end font-semibold">
                    {tif(locale, "ic.col.share")}
                  </th>
                  <th className="px-3 py-2 text-end font-semibold">
                    {tif(locale, "ic.col.unit")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.lines.map((line) => {
                  const item = getItemById(line.itemId);
                  return (
                    <tr
                      key={line.itemId}
                      className="border-b border-[var(--am-border-subtle)]"
                    >
                      <td className="px-3 py-2 font-mono" dir="ltr">
                        {item?.itemCode ?? line.itemId}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {line.quantity}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(line.shareTotal, "USD", locale)}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(line.allocatedUnitCost, "USD", locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </PageSurface>
      ) : null}

      <PageSurface fill={false} className="overflow-hidden">
        <div className="border-b border-[var(--am-border-default)] px-4 py-3">
          <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
            {tif(locale, "ic.section.list")}
          </h2>
        </div>
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "ic.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[40rem] text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[var(--am-text-secondary)]">
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.shipment")}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.method")}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.charges")}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.col.status")}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.allocated")}
                  </th>
                  <th className="px-3 py-2.5 text-start font-semibold">
                    {tif(locale, "ic.catalogApplied")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const sh = getImportShipmentById(c.shipmentId);
                  const status = worksheetStatus(c, locale);
                  const selected = c.shipmentId === shipmentId;
                  return (
                    <tr
                      key={c.id}
                      className={`border-b border-[var(--am-border-subtle)] ${
                        selected
                          ? "bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]"
                          : "hover:bg-[var(--am-surface-base)]"
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          className="am-focus-ring rounded-md font-mono text-[var(--am-interaction)] underline-offset-2 hover:underline"
                          dir="ltr"
                          onClick={() => loadShipmentWorksheet(c.shipmentId)}
                        >
                          {sh?.number ?? c.shipmentId}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        {methodLabel(locale, c.allocationMethod)}
                      </td>
                      <td className="px-3 py-2.5" dir="ltr">
                        {formatMoney(importCostChargeTotal(c), "USD", locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={status.label} tone={status.tone} />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {c.allocatedAt
                          ? formatDateTime(c.allocatedAt, locale)
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {c.catalogCostAppliedAt
                          ? formatDateTime(c.catalogCostAppliedAt, locale)
                          : "—"}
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
        title={tif(locale, "ic.import")}
      >
        <p className="text-[13px]">{tif(locale, "ic.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function ImportCostsDirectory() {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
