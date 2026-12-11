"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { buildSalesReturnDocument } from "@/lib/build-document-models";
import {
  salesReturnErrorMessage,
  tsl,
  type SalesKey,
} from "@/i18n/sales";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { getCustomerById } from "@/lib/customers-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import { listRowClassName } from "@/lib/list-row-highlight";
import { isSalesReturnDraftValid } from "@/lib/sales-draft-validation";
import {
  getSalesInvoiceById,
  useSalesInvoices,
  useSalesInvoicesHydrated,
} from "@/lib/sales-invoices-store";
import {
  cancelSalesReturn,
  createSalesReturn,
  eligibleReturnQty,
  postSalesReturn,
  rejectSalesReturn,
  salesReturnFinancialCredit,
  SalesReturnError,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  SalesReturnCondition,
  SalesReturnFormValues,
  SalesReturnRecord,
  SalesReturnStatus,
} from "@/types/sales";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportReturnsCsv(
  rows: readonly SalesReturnRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? ["الرقم", "الفاتورة", "المخزن", "التاريخ", "الحالة", "السبب"]
      : ["Number", "Invoice", "Warehouse", "Date", "Status", "Reason"];
  const lines = [headers.map(csvCell).join(",")];
  for (const ret of rows) {
    const inv = getSalesInvoiceById(ret.invoiceId);
    lines.push(
      [
        ret.number,
        inv?.number ?? ret.invoiceId,
        ret.warehouseId,
        ret.returnDate,
        tsl(locale, `sr.status.${ret.status}` as SalesKey),
        ret.reason,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function returnStatusTone(
  status: SalesReturnStatus,
): "approved" | "pending" | "out" {
  if (status === "posted") return "approved";
  if (status === "rejected" || status === "cancelled") return "out";
  return "pending";
}

const SR_CONDITIONS: readonly SalesReturnCondition[] = [
  "sellable",
  "damaged",
  "quarantine",
];

const EMPTY_FORM: SalesReturnFormValues = {
  invoiceId: "",
  warehouseId: "",
  returnDate: "",
  reason: "",
  notes: "",
  lines: [],
};

function linesForInvoice(invoiceId: string): SalesReturnFormValues["lines"] {
  const inv = getSalesInvoiceById(invoiceId);
  if (!inv || inv.status !== "posted") return [];
  return inv.lines
    .filter((l) => eligibleReturnQty(invoiceId, l.itemId) > 0)
    .map((l) => ({
      itemId: l.itemId,
      quantity: "",
      condition: "sellable" as SalesReturnCondition,
    }));
}

function SalesReturnsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const submitLock = useRef(createSubmitLock());
  const searchParams = useSearchParams();
  const returns = useSalesReturns();
  const invoices = useSalesInvoices();
  const invoicesHydrated = useSalesInvoicesHydrated();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importNote, setImportNote] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<SalesReturnFormValues>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const highlightId = searchParams.get("sr")?.trim() ?? "";

  const postedInvoices = useMemo(
    () => invoices.filter((i) => i.status === "posted"),
    [invoices],
  );
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const canSaveDraft = isSalesReturnDraftValid(form);

  const filtered = useMemo(() => {
    return [...returns]
      .filter((ret) => {
        if (period && !isoDateInRange(ret.returnDate, period)) return false;
        return true;
      })
      .sort((a, b) => b.returnDate.localeCompare(a.returnDate));
  }, [returns, period]);

  useEffect(() => {
    if (!highlightId) return;
    const target = returns.find(
      (ret) => ret.id === highlightId || ret.number === highlightId,
    );
    const el = document.getElementById(`sr-row-${target?.id ?? highlightId}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlightId, returns]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function openCreate() {
    const inv = postedInvoices.find((i) =>
      i.lines.some((l) => eligibleReturnQty(i.id, l.itemId) > 0),
    );
    const wh =
      activeWarehouses.find((w) => w.id === inv?.warehouseId) ??
      activeWarehouses[0];
    setForm({
      ...EMPTY_FORM,
      invoiceId: inv?.id ?? "",
      warehouseId: wh?.id ?? inv?.warehouseId ?? "",
      returnDate: todayIsoDate(),
      lines: inv ? linesForInvoice(inv.id) : [],
    });
    setFormError("");
    setOpen(true);
  }

  function onInvoiceChange(invoiceId: string) {
    const inv = getSalesInvoiceById(invoiceId);
    setForm({
      ...form,
      invoiceId,
      warehouseId: inv?.warehouseId ?? form.warehouseId,
      lines: linesForInvoice(invoiceId),
    });
  }

  function setLine(
    itemId: string,
    patch: Partial<SalesReturnFormValues["lines"][number]>,
  ) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.itemId === itemId ? { ...l, ...patch } : l,
      ),
    }));
  }

  function saveDraft() {
    if (!submitLock.current.tryAcquire()) return;
    try {
      const withQty = {
        ...form,
        lines: form.lines.filter((l) => l.quantity.trim() !== ""),
      };
      createSalesReturn(withQty);
      toast.push(tsl(locale, "sr.toast.created"));
      setOpen(false);
    } catch (err) {
      const code =
        err instanceof SalesReturnError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      const msg = salesReturnErrorMessage(locale, code);
      setFormError(msg);
      toast.push(msg, "error");
    } finally {
      submitLock.current.release();
    }
  }

  function handlePost(ret: SalesReturnRecord) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      postSalesReturn(ret.id);
      toast.push(tsl(locale, "sr.toast.posted"));
    } catch (err) {
      const code =
        err instanceof SalesReturnError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      toast.push(salesReturnErrorMessage(locale, code), "error");
    } finally {
      submitLock.current.release();
    }
  }

  function handleReject(ret: SalesReturnRecord) {
    try {
      rejectSalesReturn(ret.id);
      toast.push(tsl(locale, "sr.toast.rejected"));
    } catch (err) {
      const code =
        err instanceof SalesReturnError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      toast.push(salesReturnErrorMessage(locale, code), "error");
    }
  }

  function handleCancel(ret: SalesReturnRecord) {
    try {
      cancelSalesReturn(ret.id);
      toast.push(tsl(locale, "sr.toast.cancelled"));
    } catch (err) {
      const code =
        err instanceof SalesReturnError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      toast.push(salesReturnErrorMessage(locale, code), "error");
    }
  }

  function handleExport() {
    const csv = exportReturnsCsv(filtered, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-sales-returns-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tsl(locale, "sr.toast.exported"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tsl(locale, "sr.title")}</h1>
          <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
            {tsl(locale, "sr.localHint")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tsl(locale, "sr.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tsl(locale, "sr.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={openCreate}
            disabled={
              !invoicesHydrated ||
              !postedInvoices.some((inv) =>
                inv.lines.some(
                  (l) => eligibleReturnQty(inv.id, l.itemId) > 0,
                ),
              ) ||
              !activeWarehouses.length
            }
          >
            <Plus className="size-3.5" aria-hidden />
            {tsl(locale, "sr.create")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tsl(locale, "sr.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{tsl(locale, "sr.col.number")}</th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.invoice")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.customer")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.warehouse")}
                  </th>
                  <th className="px-3 py-2.5">{tsl(locale, "sr.col.date")}</th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.status")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.reason")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.credit")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "sr.col.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ret) => {
                  const inv = getSalesInvoiceById(ret.invoiceId);
                  const customer = inv
                    ? getCustomerById(inv.customerId)
                    : undefined;
                  const wh = warehouses.find((w) => w.id === ret.warehouseId);
                  const highlighted =
                    highlightId === ret.id || highlightId === ret.number;
                  return (
                    <tr
                      key={ret.id}
                      id={`sr-row-${ret.id}`}
                      className={listRowClassName(highlighted)}
                    >
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {ret.number}
                      </td>
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {inv?.number ?? ret.invoiceId}
                      </td>
                      <td className="px-3 py-2.5">
                        {customer
                          ? locale === "ar"
                            ? customer.nameAr
                            : customer.nameEn
                          : inv?.customerId ?? "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        {wh
                          ? locale === "ar"
                            ? wh.nameAr
                            : wh.nameEn
                          : ret.warehouseId}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(ret.returnDate, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tsl(
                            locale,
                            `sr.status.${ret.status}` as SalesKey,
                          )}
                          tone={returnStatusTone(ret.status)}
                        />
                      </td>
                      <td className="px-3 py-2.5 max-w-[12rem] truncate">
                        {ret.reason || "—"}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                        {(() => {
                          const stamped =
                            ret.financialCreditAmount != null
                              ? {
                                  amount: ret.financialCreditAmount,
                                  currency:
                                    ret.financialCurrency ??
                                    inv?.currency ??
                                    "USD",
                                }
                              : salesReturnFinancialCredit(ret);
                          if (!stamped) return "—";
                          return `${stamped.amount} ${stamped.currency}`;
                        })()}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentExportMenu
                            compact
                            getModel={() =>
                              buildSalesReturnDocument(ret, locale)
                            }
                          />
                          {ret.status === "draft" ? (
                            <>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => handlePost(ret)}
                              >
                                {tsl(locale, "sr.post")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-text-secondary)] hover:underline"
                                onClick={() => handleReject(ret)}
                              >
                                {tsl(locale, "sr.reject")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-danger-600)] hover:underline"
                                onClick={() => handleCancel(ret)}
                              >
                                {tsl(locale, "sr.cancel")}
                              </button>
                            </>
                          ) : null}
                        </div>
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
        open={open}
        onClose={() => setOpen(false)}
        title={tsl(locale, "sr.create")}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              onClick={saveDraft}
              disabled={!canSaveDraft}
              aria-disabled={!canSaveDraft}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {formError ? (
            <p className="text-[12.5px] font-medium text-[var(--am-danger-600)]">
              {formError}
            </p>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tsl(locale, "sr.invoice")}
            </span>
            <SearchableEntitySelect
              className="w-full"
              label={tsl(locale, "sr.invoice")}
              value={form.invoiceId}
              onChange={onInvoiceChange}
              options={[
                { id: "", label: "—" },
                ...postedInvoices.map((inv) => ({
                  id: inv.id,
                  label: inv.number,
                  keywords: inv.number,
                })),
              ]}
              placeholder="—"
              searchPlaceholder={
                locale === "ar"
                  ? "بحث في فواتير المبيعات…"
                  : "Search sales invoices…"
              }
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tsl(locale, "sr.warehouse")}
              </span>
              <EntitySelect
                quickCreate="warehouse"
                className="w-full"
                label={tsl(locale, "sr.warehouse")}
                value={form.warehouseId}
                onChange={(id) => setForm({ ...form, warehouseId: id })}
                options={[
                  { id: "", label: "—" },
                  ...activeWarehouses.map((w) => ({
                    id: w.id,
                    label: locale === "ar" ? w.nameAr : w.nameEn,
                    secondary: w.code,
                    keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
                  })),
                ]}
                placeholder="—"
                searchPlaceholder={to(locale, "po.warehouseSearch")}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tsl(locale, "sr.date")}
              </span>
              <input
                type="date"
                className={inputClass}
                dir="ltr"
                value={form.returnDate}
                onChange={(e) =>
                  setForm({ ...form, returnDate: e.target.value })
                }
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tsl(locale, "sr.reason")}
            </span>
            <input
              className={inputClass}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tsl(locale, "sr.notes")}
            </span>
            <textarea
              className={inputClass}
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
          <div className="space-y-2">
            <p className="text-[12.5px] font-semibold">
              {tsl(locale, "sr.lines")}
            </p>
            {form.lines.length === 0 ? (
              <p className="text-[12px] text-[var(--am-text-secondary)]">
                {tsl(locale, "sr.empty")}
              </p>
            ) : (
              form.lines.map((line) => {
                const item = getItemById(line.itemId);
                const eligible = form.invoiceId
                  ? eligibleReturnQty(form.invoiceId, line.itemId)
                  : 0;
                const label = item
                  ? `${item.itemCode} — ${locale === "ar" ? item.nameAr : item.nameEn}`
                  : line.itemId;
                return (
                  <div
                    key={line.itemId}
                    className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2 sm:grid-cols-[1fr_4rem_6rem_auto]"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium">{label}</p>
                      <p className="text-[11px] text-[var(--am-text-secondary)]">
                        {tsl(locale, "sr.eligible")}:{" "}
                        <span dir="ltr">{eligible}</span>
                      </p>
                    </div>
                    <input
                      className={inputClass}
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="0"
                      value={line.quantity}
                      onChange={(e) =>
                        setLine(line.itemId, { quantity: e.target.value })
                      }
                      aria-label={tsl(locale, "sr.qty")}
                    />
                    <SearchableEntitySelect
                      className="w-full"
                      label={tsl(locale, "sr.condition")}
                      value={line.condition}
                      onChange={(id) =>
                        setLine(line.itemId, {
                          condition: id as SalesReturnCondition,
                        })
                      }
                      options={SR_CONDITIONS.map((condition) => ({
                        id: condition,
                        label: tsl(
                          locale,
                          `sr.condition.${condition}` as SalesKey,
                        ),
                      }))}
                      searchPlaceholder={
                        locale === "ar" ? "بحث في الحالة…" : "Search condition…"
                      }
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tsl(locale, "sr.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportNote(false)}
            >
              {tsl(locale, "sr.close")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tsl(locale, "sr.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function SalesReturnsDirectory() {
  return (
    <ToastProvider>
      <SalesReturnsInner />
    </ToastProvider>
  );
}