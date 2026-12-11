"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Plus, Trash2, Upload } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { buildQuotationDocument } from "@/lib/build-document-models";
import { to } from "@/i18n/ops";
import {
  quotationErrorMessage,
  tq,
  type QuotationKey,
} from "@/i18n/quotations";
import { tsl, type SalesKey } from "@/i18n/sales";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { catalogSellUnitPriceString } from "@/lib/catalog-sell-price";
import { getCustomerById, useCustomers } from "@/lib/customers-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import { listRowClassName } from "@/lib/list-row-highlight";
import { isQuotationDraftValid } from "@/lib/sales-draft-validation";
import {
  applyQuotationExpiryRules,
  convertAcceptedQuotationToInvoice,
  createQuotation,
  deleteQuotation,
  markQuotationAccepted,
  markQuotationRejected,
  markQuotationSent,
  quotationToForm,
  quotationTotal,
  QuotationError,
  updateQuotation,
  useQuotations,
} from "@/lib/quotations-store";
import { salesInvoicesHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  QuotationFormValues,
  QuotationRecord,
  QuotationStatus,
} from "@/types/quotation";
import type { SalesPaymentMethod } from "@/types/sales";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportQuotationsCsv(
  rows: readonly QuotationRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? [
          "الرقم",
          "العميل",
          "تاريخ العرض",
          "صلاحية حتى",
          "الحالة",
          "العملة",
          "الإجمالي",
        ]
      : [
          "Number",
          "Customer",
          "Quote date",
          "Valid until",
          "Status",
          "Currency",
          "Total",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const q of rows) {
    const customer = getCustomerById(q.customerId);
    const customerName = customer
      ? locale === "ar"
        ? customer.nameAr
        : customer.nameEn
      : q.customerId;
    lines.push(
      [
        q.number,
        customerName,
        q.quoteDate,
        q.validUntil,
        tq(locale, `qt.status.${q.status}` as QuotationKey),
        q.currency,
        String(quotationTotal(q)),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function quotationStatusTone(
  status: QuotationStatus,
): "approved" | "pending" | "out" {
  if (status === "accepted") return "approved";
  if (status === "rejected" || status === "expired") return "out";
  return "pending";
}

const EMPTY_FORM: QuotationFormValues = {
  customerId: "",
  quoteDate: "",
  validUntil: "",
  currency: "USD",
  notes: "",
  lines: [{ itemId: "", quantity: "1", unitPrice: "", discount: "0" }],
};

function QuotationsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rows = useQuotations();
  const customers = useCustomers();
  const warehouses = useWarehouses();
  const items = useItems();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importNote, setImportNote] = useState(false);
  const [channelNote, setChannelNote] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<QuotationRecord | null>(null);
  const [form, setForm] = useState<QuotationFormValues>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<QuotationRecord | null>(
    null,
  );
  const [convertWarehouseId, setConvertWarehouseId] = useState("");
  const [convertPaymentMethod, setConvertPaymentMethod] =
    useState<SalesPaymentMethod>("cash");
  const highlightId = searchParams.get("qt")?.trim() ?? "";

  useEffect(() => {
    applyQuotationExpiryRules();
  }, [rows.length]);

  useEffect(() => {
    if (!highlightId) return;
    const target = rows.find(
      (q) => q.id === highlightId || q.number === highlightId,
    );
    const el = document.getElementById(`qt-row-${target?.id ?? highlightId}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlightId, rows]);

  const activeCustomers = customers.filter((c) => c.status === "active");
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const activeItems = items.filter((i) => i.status === "active");
  const canSaveDraft = isQuotationDraftValid(form);

  const filtered = useMemo(() => {
    return [...rows]
      .filter((q) => {
        if (period && !isoDateInRange(q.quoteDate, period)) return false;
        return true;
      })
      .sort((a, b) => b.quoteDate.localeCompare(a.quoteDate));
  }, [rows, period]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  // Deep link from the customer profile: `?create=1&customer=<id>`.
  const createParam = searchParams.get("create") === "1";
  const customerParam = searchParams.get("customer")?.trim() ?? "";
  const appliedCreateLink = useRef("");
  function openCreate(customerId?: string) {
    // Read the store directly — the hook snapshot may predate hydration on deep links.
    const linked = customerId ? getCustomerById(customerId) : undefined;
    const cust = linked?.status === "active" ? linked : activeCustomers[0];
    const today = todayIsoDate();
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      customerId: cust?.id ?? "",
      quoteDate: today,
      validUntil: today,
    });
    setFormError("");
    setOpen(true);
  }


  useEffect(() => {
    const key = createParam ? `create|${customerParam}` : "";
    if (!key || appliedCreateLink.current === key) return;
    if (customerParam && !getCustomerById(customerParam)) return;
    appliedCreateLink.current = key;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link create once per query
    openCreate(customerParam || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createParam, customerParam, customers]);
  function openEdit(q: QuotationRecord) {
    setEditing(q);
    setForm(quotationToForm(q));
    setFormError("");
    setOpen(true);
  }

  function setLine(
    index: number,
    patch: Partial<QuotationFormValues["lines"][number]>,
  ) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => {
        if (i !== index) return l;
        const next = { ...l, ...patch };
        if (patch.itemId !== undefined) {
          const price = catalogSellUnitPriceString(
            getItemById(patch.itemId),
            prev.currency,
          );
          if (price != null) next.unitPrice = price;
        }
        return next;
      }),
    }));
  }

  function errToast(err: unknown) {
    const code =
      err instanceof QuotationError
        ? err.code
        : err instanceof Error
          ? err.message
          : "generic";
    return quotationErrorMessage(locale, code);
  }

  function saveDraft() {
    try {
      if (editing) {
        updateQuotation(editing.id, form);
        toast.push(tq(locale, "qt.toast.updated"));
      } else {
        createQuotation(form);
        toast.push(tq(locale, "qt.toast.created"));
      }
      setOpen(false);
      setEditing(null);
    } catch (err) {
      const msg = errToast(err);
      setFormError(msg);
      toast.push(msg, "error");
    }
  }

  function handleSend(q: QuotationRecord) {
    try {
      markQuotationSent(q.id);
      toast.push(tq(locale, "qt.toast.sent"));
    } catch (err) {
      toast.push(errToast(err), "error");
    }
  }

  function handleAccept(q: QuotationRecord) {
    try {
      markQuotationAccepted(q.id);
      toast.push(tq(locale, "qt.toast.accepted"));
    } catch (err) {
      toast.push(errToast(err), "error");
    }
  }

  function handleReject(q: QuotationRecord) {
    try {
      markQuotationRejected(q.id);
      toast.push(tq(locale, "qt.toast.rejected"));
    } catch (err) {
      toast.push(errToast(err), "error");
    }
  }

  function handleDelete(q: QuotationRecord) {
    try {
      deleteQuotation(q.id);
      toast.push(tq(locale, "qt.toast.deleted"));
    } catch (err) {
      toast.push(errToast(err), "error");
    }
  }

  function openConvert(q: QuotationRecord) {
    const wh = activeWarehouses[0];
    setConvertTarget(q);
    setConvertWarehouseId(wh?.id ?? "");
    setConvertPaymentMethod("cash");
    setConvertOpen(true);
  }

  function confirmConvert() {
    if (!convertTarget) return;
    try {
      const { invoice } = convertAcceptedQuotationToInvoice(convertTarget.id, {
        warehouseId: convertWarehouseId,
        paymentMethod: convertPaymentMethod,
      });
      toast.push(tq(locale, "qt.toast.converted"));
      setConvertOpen(false);
      setConvertTarget(null);
      router.push(salesInvoicesHref({ highlight: invoice.id }));
    } catch (err) {
      toast.push(errToast(err), "error");
    }
  }

  function handleExport() {
    const csv = exportQuotationsCsv(filtered, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-quotations-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tq(locale, "qt.toast.exported"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tq(locale, "qt.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tq(locale, "qt.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tq(locale, "qt.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={() => openCreate()}
            disabled={!activeCustomers.length}
          >
            <Plus className="size-3.5" aria-hidden />
            {tq(locale, "qt.create")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tq(locale, "qt.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{tq(locale, "qt.col.number")}</th>
                  <th className="px-3 py-2.5">{tq(locale, "qt.col.customer")}</th>
                  <th className="px-3 py-2.5">
                    {tq(locale, "qt.col.quoteDate")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tq(locale, "qt.col.validUntil")}
                  </th>
                  <th className="px-3 py-2.5">{tq(locale, "qt.col.status")}</th>
                  <th className="px-3 py-2.5">{tq(locale, "qt.col.total")}</th>
                  <th className="px-3 py-2.5">
                    {tq(locale, "qt.col.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => {
                  const customer = getCustomerById(q.customerId);
                  const highlighted =
                    highlightId === q.id || highlightId === q.number;
                  return (
                    <tr
                      key={q.id}
                      id={`qt-row-${q.id}`}
                      className={listRowClassName(highlighted)}
                    >
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {q.number}
                      </td>
                      <td className="px-3 py-2.5">
                        {customer
                          ? locale === "ar"
                            ? customer.nameAr
                            : customer.nameEn
                          : q.customerId}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(q.quoteDate, locale)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(q.validUntil, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tq(
                            locale,
                            `qt.status.${q.status}` as QuotationKey,
                          )}
                          tone={quotationStatusTone(q.status)}
                        />
                      </td>
                      <td className="px-3 py-2.5" dir="ltr">
                        {formatMoney(quotationTotal(q), q.currency, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentExportMenu
                            compact
                            getModel={() => buildQuotationDocument(q, locale)}
                          />
                          <button
                            type="button"
                            className="text-[12px] font-semibold text-[var(--am-text-secondary)] hover:underline"
                            onClick={() => setChannelNote(true)}
                          >
                            {tq(locale, "qt.whatsapp")}
                          </button>
                          <button
                            type="button"
                            className="text-[12px] font-semibold text-[var(--am-text-secondary)] hover:underline"
                            onClick={() => setChannelNote(true)}
                          >
                            {tq(locale, "qt.email")}
                          </button>
                          {q.status === "draft" ? (
                            <>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => openEdit(q)}
                              >
                                {tq(locale, "qt.edit")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => handleSend(q)}
                              >
                                {tq(locale, "qt.send")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-danger-600)] hover:underline"
                                onClick={() => handleReject(q)}
                              >
                                {tq(locale, "qt.reject")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-danger-600)] hover:underline"
                                onClick={() => handleDelete(q)}
                              >
                                {tq(locale, "qt.delete")}
                              </button>
                            </>
                          ) : null}
                          {q.status === "sent" ? (
                            <>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => handleAccept(q)}
                              >
                                {tq(locale, "qt.accept")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-danger-600)] hover:underline"
                                onClick={() => handleReject(q)}
                              >
                                {tq(locale, "qt.reject")}
                              </button>
                            </>
                          ) : null}
                          {q.status === "accepted" && !q.convertToInvoiceId ? (
                            <button
                              type="button"
                              className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                              onClick={() => openConvert(q)}
                              disabled={!activeWarehouses.length}
                            >
                              {tq(locale, "qt.convert")}
                            </button>
                          ) : null}
                          {q.convertToInvoiceId ? (
                            <Link
                              href={salesInvoicesHref({
                                highlight: q.convertToInvoiceId,
                              })}
                              className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                            >
                              {tq(locale, "qt.openInvoice")}
                            </Link>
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
        onClose={() => {
          setOpen(false);
          setEditing(null);
        }}
        title={editing ? tq(locale, "qt.edit") : tq(locale, "qt.create")}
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
              {tq(locale, "qt.customer")}
            </span>
            <EntitySelect
              quickCreate="customer"
              className="w-full"
              label={tq(locale, "qt.customer")}
              value={form.customerId}
              onChange={(id) => setForm({ ...form, customerId: id })}
              options={[
                { id: "", label: "—" },
                ...activeCustomers.map((c) => ({
                  id: c.id,
                  label: locale === "ar" ? c.nameAr : c.nameEn,
                  secondary: c.code,
                  keywords: `${c.nameEn} ${c.nameAr} ${c.code}`,
                })),
              ]}
              placeholder="—"
              searchPlaceholder={locale === "ar" ? "بحث في العملاء…" : "Search customers…"}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tq(locale, "qt.quoteDate")}
              </span>
              <input
                type="date"
                className={inputClass}
                dir="ltr"
                value={form.quoteDate}
                onChange={(e) =>
                  setForm({ ...form, quoteDate: e.target.value })
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tq(locale, "qt.validUntil")}
              </span>
              <input
                type="date"
                className={inputClass}
                dir="ltr"
                value={form.validUntil}
                onChange={(e) =>
                  setForm({ ...form, validUntil: e.target.value })
                }
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tq(locale, "qt.currency")}
            </span>
            <SearchableEntitySelect
              className="w-full"
              label={tq(locale, "qt.currency")}
              value={form.currency}
              onChange={(id) =>
                setForm({
                  ...form,
                  currency: id as "USD" | "EGP",
                })
              }
              options={[
                { id: "USD", label: "USD" },
                { id: "EGP", label: "EGP" },
              ]}
              searchPlaceholder={
                locale === "ar" ? "بحث في العملة…" : "Search currency…"
              }
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tq(locale, "qt.notes")}
            </span>
            <textarea
              className={inputClass}
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </label>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-semibold">
                {tq(locale, "qt.lines")}
              </p>
              <button
                type="button"
                className="text-[12px] font-semibold text-[var(--am-blue-700)]"
                onClick={() =>
                  setForm({
                    ...form,
                    lines: [
                      ...form.lines,
                      {
                        itemId: "",
                        quantity: "1",
                        unitPrice: "",
                        discount: "0",
                      },
                    ],
                  })
                }
              >
                {tq(locale, "qt.addLine")}
              </button>
            </div>
            {form.lines.map((line, index) => (
              <div
                key={index}
                className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2 sm:grid-cols-[1fr_4rem_5rem_5rem_auto]"
              >
                <EntitySelect
                  quickCreate="item"
                  className="w-full"
                  label={tq(locale, "qt.lines")}
                  value={line.itemId}
                  onChange={(id) => setLine(index, { itemId: id })}
                  options={[
                    { id: "", label: "—" },
                    ...activeItems.map((item) => ({
                      id: item.id,
                      label: locale === "ar" ? item.nameAr : item.nameEn,
                      secondary: item.itemCode,
                      keywords: `${item.itemCode} ${item.nameEn} ${item.nameAr} ${item.barcode ?? ""}`,
                    })),
                  ]}
                  placeholder="—"
                  searchPlaceholder={to(locale, "po.itemSearchPlaceholder")}
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(e) => setLine(index, { quantity: e.target.value })}
                  aria-label={tq(locale, "qt.qty")}
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.unitPrice}
                  onChange={(e) =>
                    setLine(index, { unitPrice: e.target.value })
                  }
                  aria-label={tq(locale, "qt.unitPrice")}
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.discount}
                  onChange={(e) =>
                    setLine(index, { discount: e.target.value })
                  }
                  aria-label={tq(locale, "qt.discount")}
                />
                <button
                  type="button"
                  className="am-focus-ring inline-flex size-9 items-center justify-center text-[var(--am-danger-600)]"
                  disabled={form.lines.length <= 1}
                  onClick={() =>
                    setForm({
                      ...form,
                      lines: form.lines.filter((_, i) => i !== index),
                    })
                  }
                  aria-label={to(locale, "stock.removeLine")}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        title={tq(locale, "qt.convertTitle")}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setConvertOpen(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              onClick={confirmConvert}
              disabled={!convertWarehouseId}
            >
              {tq(locale, "qt.convert")}
            </button>
          </div>
        }
      >
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tq(locale, "qt.warehouse")}
          </span>
          <EntitySelect
            quickCreate="warehouse"
            className="w-full"
            label={tq(locale, "qt.warehouse")}
            value={convertWarehouseId}
            onChange={setConvertWarehouseId}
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
        <label className="mt-3 block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tq(locale, "qt.payment")}
          </span>
          <SearchableEntitySelect
            className="w-full"
            label={tq(locale, "qt.payment")}
            value={convertPaymentMethod}
            onChange={(id) =>
              setConvertPaymentMethod(id as SalesPaymentMethod)
            }
            options={(["cash", "credit", "bank_transfer"] as const).map(
              (method) => ({
                id: method,
                label: tsl(locale, `si.payment.${method}` as SalesKey),
              }),
            )}
            searchPlaceholder={
              locale === "ar" ? "بحث في الدفع…" : "Search payment…"
            }
          />
        </label>
      </ModalDialog>

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tq(locale, "qt.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportNote(false)}
            >
              {tq(locale, "qt.close")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tq(locale, "qt.importUnavailable")}
        </p>
      </ModalDialog>

      <ModalDialog
        open={channelNote}
        onClose={() => setChannelNote(false)}
        title={
          locale === "ar" ? "إرسال العرض" : "Send quotation"
        }
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setChannelNote(false)}
            >
              {tq(locale, "qt.close")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tq(locale, "qt.channelUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function QuotationsDirectory() {
  return (
    <ToastProvider>
      <QuotationsInner />
    </ToastProvider>
  );
}