"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Plus, RotateCcw, Search, Trash2, Upload, X } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  publishTransactionFeedback,
  TransactionFeedbackHistoryButton,
} from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { buildSalesInvoiceDocument } from "@/lib/build-document-models";
import {
  salesInvoiceErrorMessage,
  tsl,
  type SalesKey,
} from "@/i18n/sales";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { catalogSellUnitPriceString } from "@/lib/catalog-sell-price";
import { cn } from "@/lib/cn";
import { getCustomerById, useCustomers } from "@/lib/customers-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import { listRowClassName } from "@/lib/list-row-highlight";
import { isSalesInvoiceDraftValid } from "@/lib/sales-draft-validation";
import {
  salesInvoiceReceiptOutstanding,
  useReceiptsPayments,
} from "@/lib/receipts-payments-store";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import {
  cancelSalesInvoice,
  createSalesInvoice,
  getSalesInvoiceById,
  postSalesInvoice,
  salesInvoiceToForm,
  salesInvoiceTotal,
  SalesInvoiceError,
  SALES_INVOICES_STORAGE_KEY,
  updateSalesInvoice,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import {
  customerDetailsHref,
  receiptsPaymentsHref,
  salesInvoicesHref,
} from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getWarehouseById, useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type {
  SalesInvoiceFormValues,
  SalesInvoiceRecord,
  SalesInvoiceStatus,
  SalesPaymentMethod,
} from "@/types/sales";

const SI_STATUSES: readonly SalesInvoiceStatus[] = [
  "draft",
  "posted",
  "cancelled",
];
const SI_PAYMENTS: readonly SalesPaymentMethod[] = [
  "cash",
  "credit",
  "bank_transfer",
];

const FILTER_FIELD =
  "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px] text-[var(--am-text-primary)] outline-none";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

function invoiceSearchHaystack(
  inv: SalesInvoiceRecord,
  locale: Locale,
): string {
  const customer = getCustomerById(inv.customerId);
  const warehouse = getWarehouseById(inv.warehouseId);
  const total = salesInvoiceTotal(inv);
  const parts = [
    inv.id,
    inv.number,
    inv.invoiceDate,
    inv.currency,
    inv.notes,
    inv.status,
    inv.paymentMethod,
    tsl(locale, `si.status.${inv.status}` as SalesKey),
    tsl(locale, `si.payment.${inv.paymentMethod}` as SalesKey),
    String(total),
    total.toFixed(2),
    formatMoney(total, inv.currency, "en"),
    formatMoney(total, inv.currency, "ar"),
    customer?.id,
    customer?.code,
    customer?.nameEn,
    customer?.nameAr,
    customer?.phone,
    customer?.email,
    customer?.whatsapp,
    customer?.taxId,
    warehouse?.id,
    warehouse?.code,
    warehouse?.nameEn,
    warehouse?.nameAr,
    ...inv.lines.flatMap((line) => [
      line.itemId,
      line.itemCode,
      line.descriptionEn,
      line.descriptionAr,
      String(line.quantity),
      String(line.unitPrice),
    ]),
  ];
  return normalizeSearchText(parts.filter(Boolean).join(" "));
}

function invoiceMatchesQuery(
  inv: SalesInvoiceRecord,
  query: string,
  locale: Locale,
): boolean {
  const tokens = normalizeSearchText(query)
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = invoiceSearchHaystack(inv, locale);
  return tokens.every((token) => haystack.includes(token));
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function exportInvoicesCsv(
  rows: readonly SalesInvoiceRecord[],
  locale: import("@/types/i18n").Locale,
): string {
  const headers =
    locale === "ar"
      ? ["الرقم", "العميل", "المخزن", "التاريخ", "الحالة", "الدفع", "العملة", "الإجمالي"]
      : [
          "Number",
          "Customer",
          "Warehouse",
          "Date",
          "Status",
          "Payment",
          "Currency",
          "Total",
        ];
  const lines = [headers.map(csvCell).join(",")];
  for (const inv of rows) {
    const customer = getCustomerById(inv.customerId);
    const customerName = customer
      ? locale === "ar"
        ? customer.nameAr
        : customer.nameEn
      : inv.customerId;
    lines.push(
      [
        inv.number,
        customerName,
        inv.warehouseId,
        inv.invoiceDate,
        tsl(locale, `si.status.${inv.status}` as SalesKey),
        tsl(locale, `si.payment.${inv.paymentMethod}` as SalesKey),
        inv.currency,
        String(salesInvoiceTotal(inv)),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

function invoiceStatusTone(
  status: SalesInvoiceStatus,
): "approved" | "pending" | "out" {
  if (status === "posted") return "approved";
  if (status === "cancelled") return "out";
  return "pending";
}

const EMPTY_FORM: SalesInvoiceFormValues = {
  customerId: "",
  warehouseId: "",
  invoiceDate: "",
  paymentMethod: "cash",
  currency: "USD",
  notes: "",
  lines: [{ itemId: "", quantity: "1", unitPrice: "", discount: "0" }],
};

function SalesInvoicesInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const submitLock = useRef(createSubmitLock());
  const searchParams = useSearchParams();
  const invoices = useSalesInvoices();
  void useReceiptsPayments();
  const customers = useCustomers();
  const warehouses = useWarehouses();
  const items = useItems();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("all");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [currencyFilter, setCurrencyFilter] = useState("all");
  const [importNote, setImportNote] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SalesInvoiceRecord | null>(null);
  const [form, setForm] = useState<SalesInvoiceFormValues>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const highlightId = searchParams.get("si")?.trim() ?? "";
  const formDirty =
    open &&
    (Boolean(form.notes?.trim()) ||
      form.lines.some((l) => Boolean(l.itemId)) ||
      Boolean(editing));
  const { externalUpdate, acknowledgeExternal, isStaleForSave } =
    useStaleFormGuard(SALES_INVOICES_STORAGE_KEY, formDirty, {
      recordId: editing?.id ?? null,
    });

  /**
   * Conflict recovery: replace this tab's unsaved edits with the version the
   * other tab saved (never overwrite it). Closes the form when the invoice is
   * no longer an editable draft.
   */
  function loadLatestVersion() {
    if (!editing) {
      acknowledgeExternal();
      return;
    }
    const latest = getSalesInvoiceById(editing.id);
    acknowledgeExternal();
    setFormError("");
    if (!latest || latest.status !== "draft") {
      setOpen(false);
      setEditing(null);
      toast.push(
        locale === "ar"
          ? "لم تعد هذه الفاتورة مسودة قابلة للتعديل — تم تحميل أحدث حالة."
          : "This invoice is no longer an editable draft — the latest state is shown.",
        "error",
      );
      return;
    }
    setEditing(latest);
    setForm(salesInvoiceToForm(latest));
  }

  const activeCustomers = customers.filter((c) => c.status === "active");
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const activeItems = items.filter((i) => i.status === "active");
  const canSaveDraft = isSalesInvoiceDraftValid(form);

  const filtersActive =
    Boolean(query.trim()) ||
    Boolean(period) ||
    customerFilter !== "all" ||
    warehouseFilter !== "all" ||
    statusFilter !== "all" ||
    paymentFilter !== "all" ||
    currencyFilter !== "all";

  const filtered = useMemo(() => {
    return [...invoices]
      .filter((inv) => {
        if (period && !isoDateInRange(inv.invoiceDate, period)) return false;
        if (customerFilter !== "all" && inv.customerId !== customerFilter) {
          return false;
        }
        if (warehouseFilter !== "all" && inv.warehouseId !== warehouseFilter) {
          return false;
        }
        if (statusFilter !== "all" && inv.status !== statusFilter) {
          return false;
        }
        if (paymentFilter !== "all" && inv.paymentMethod !== paymentFilter) {
          return false;
        }
        if (currencyFilter !== "all" && inv.currency !== currencyFilter) {
          return false;
        }
        return invoiceMatchesQuery(inv, query, locale);
      })
      .sort((a, b) => {
        const byDate = b.invoiceDate.localeCompare(a.invoiceDate);
        if (byDate !== 0) return byDate;
        return b.number.localeCompare(a.number);
      });
  }, [
    invoices,
    period,
    customerFilter,
    warehouseFilter,
    statusFilter,
    paymentFilter,
    currencyFilter,
    query,
    locale,
  ]);

  function resetFilters() {
    setQuery("");
    setPeriod(undefined);
    setCustomerFilter("all");
    setWarehouseFilter("all");
    setStatusFilter("all");
    setPaymentFilter("all");
    setCurrencyFilter("all");
  }

  useEffect(() => {
    if (!highlightId) return;
    const target = invoices.find(
      (inv) => inv.id === highlightId || inv.number === highlightId,
    );
    const el = document.getElementById(`si-row-${target?.id ?? highlightId}`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [highlightId, invoices]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function openCreate() {
    const cust = activeCustomers[0];
    const wh = activeWarehouses[0];
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      customerId: cust?.id ?? "",
      warehouseId: wh?.id ?? "",
      invoiceDate: todayIsoDate(),
    });
    setFormError("");
    setOpen(true);
  }

  function openEdit(inv: SalesInvoiceRecord) {
    setEditing(inv);
    setForm(salesInvoiceToForm(inv));
    setFormError("");
    setOpen(true);
  }

  function setLine(
    index: number,
    patch: Partial<SalesInvoiceFormValues["lines"][number]>,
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

  function saveDraft() {
    try {
      if (isStaleForSave()) {
        const msg =
          locale === "ar"
            ? "تم حفظ نسخة أحدث من هذه الفاتورة في نافذة أخرى. لم يُحفظ تعديلك حتى لا تُستبدل النسخة الأحدث. اختر «تحميل أحدث نسخة» ثم أعد تعديلاتك."
            : "A newer version of this invoice was saved in another tab. Your changes were not saved, so the newer version is not overwritten. Choose “Load latest version”, then re-apply your edits.";
        setFormError(msg);
        toast.push(msg, "error", { persistent: true });
        return;
      }
      if (editing) {
        updateSalesInvoice(editing.id, form);
        toast.push(tsl(locale, "si.toast.updated"));
      } else {
        createSalesInvoice(form);
        toast.push(tsl(locale, "si.toast.created"));
      }
      setOpen(false);
      setEditing(null);
    } catch (err) {
      const code =
        err instanceof SalesInvoiceError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      const msg = salesInvoiceErrorMessage(locale, code);
      setFormError(msg);
      toast.push(msg, "error");
    }
  }

  function handlePost(inv: SalesInvoiceRecord) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      const posted = postSalesInvoice(inv.id);
      const customer = getCustomerById(posted.customerId);
      const customerName = customer
        ? locale === "ar"
          ? customer.nameAr
          : customer.nameEn
        : posted.customerId;
      const total = salesInvoiceTotal(posted);
      const outstanding = salesInvoiceReceiptOutstanding(posted.id);
      toast.push(tsl(locale, "si.toast.posted"), "success", {
        durationMs: 1800,
      });
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Sales invoice posted",
        titleAr: "تم ترحيل فاتورة البيع بنجاح",
        reference: posted.number,
        entityType: "sales-invoice",
        entityId: posted.id,
        detailEn: [
          `Customer: ${customerName}`,
          `Total: ${formatMoney(total, posted.currency, "en")}`,
          `Outstanding: ${formatMoney(outstanding, posted.currency, "en")}`,
          "Inventory issued through the stock ledger (once per line).",
        ].join("\n"),
        detailAr: [
          `العميل: ${customerName}`,
          `الإجمالي: ${formatMoney(total, posted.currency, "ar")}`,
          `المتبقي: ${formatMoney(outstanding, posted.currency, "ar")}`,
          "تم صرف المخزون عبر دفتر الحركات مرة واحدة لكل بند.",
        ].join("\n"),
        actions: [
          {
            id: "view-si",
            labelEn: "View invoice",
            labelAr: "عرض الفاتورة",
            href: salesInvoicesHref({ highlight: posted.id }),
          },
          {
            id: "receipt",
            labelEn: "Record customer receipt",
            labelAr: "تسجيل تحصيل عميل",
            href: receiptsPaymentsHref({
              create: "receipt",
              salesInvoiceId: posted.id,
            }),
            primary: true,
          },
          {
            id: "customer",
            labelEn: "Customer statement",
            labelAr: "كشف حساب العميل",
            href: customerDetailsHref(posted.customerId, { tab: "statement" }),
          },
          {
            id: "stock",
            labelEn: "View stock movements",
            labelAr: "عرض حركات المخزون",
            href: "/stock-movements",
          },
        ],
      });
    } catch (err) {
      const code =
        err instanceof SalesInvoiceError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      const msg = salesInvoiceErrorMessage(locale, code);
      toast.push(msg, "error", { persistent: true });
      publishTransactionFeedback({
        tone: "error",
        sticky: true,
        titleEn: "Sales invoice post failed",
        titleAr: "فشل ترحيل فاتورة البيع",
        detailEn: msg,
        detailAr: msg,
        reference: inv.number,
        actions: [
          {
            id: "dismiss",
            labelEn: "Dismiss",
            labelAr: "إغلاق",
          },
        ],
      });
    } finally {
      submitLock.current.release();
    }
  }

  function handleCancel(inv: SalesInvoiceRecord) {
    try {
      cancelSalesInvoice(inv.id);
      toast.push(tsl(locale, "si.toast.cancelled"));
    } catch (err) {
      const code =
        err instanceof SalesInvoiceError
          ? err.code
          : err instanceof Error
            ? err.message
            : "generic";
      toast.push(salesInvoiceErrorMessage(locale, code), "error");
    }
  }

  function handleExport() {
    try {
      const csv = exportInvoicesCsv(filtered, locale);
      downloadCsvFile(csv, `azzam-marine-sales-invoices-${todayIsoDate()}.csv`);
      toast.push(tsl(locale, "si.toast.exported"), "success");
    } catch {
      toast.push(tsl(locale, "si.toast.exported"), "error");
    }
  }

  const resultsLabel = tsl(locale, "si.filter.results")
    .replace("{shown}", String(filtered.length))
    .replace("{total}", String(invoices.length));

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="am-text-page-title">{tsl(locale, "si.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TransactionFeedbackHistoryButton />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tsl(locale, "si.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tsl(locale, "si.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={openCreate}
            disabled={!activeCustomers.length || !activeWarehouses.length}
          >
            <Plus className="size-3.5" aria-hidden />
            {tsl(locale, "si.create")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="am-po-filter-bar p-2">
        <div className="am-po-filter-bar__row">
          <div className="relative min-w-[12rem] flex-1 basis-[14rem]">
            <Search
              className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
              aria-hidden
            />
            <input
              className={cn(FILTER_FIELD, "w-full min-w-0 ps-8 pe-8")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tsl(locale, "si.searchPlaceholder")}
              aria-label={tsl(locale, "si.search")}
            />
            {query.trim() ? (
              <button
                type="button"
                className="am-focus-ring absolute end-1.5 top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-[var(--am-radius-sm)] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]"
                aria-label={tsl(locale, "si.search.clear")}
                onClick={() => setQuery("")}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </div>

          <SearchableEntitySelect
            className="w-[9.5rem] shrink-0"
            label={tsl(locale, "si.filter.customer")}
            value={customerFilter}
            onChange={setCustomerFilter}
            options={[
              { id: "all", label: tsl(locale, "si.filter.all") },
              ...customers.map((c) => ({
                id: c.id,
                label: locale === "ar" ? c.nameAr : c.nameEn,
                secondary: c.code,
                keywords: `${c.nameEn} ${c.nameAr} ${c.code}`,
              })),
            ]}
            searchPlaceholder={locale === "ar" ? "بحث في العملاء…" : "Search customers…"}
          />

          <SearchableEntitySelect
            className="w-[9rem] shrink-0"
            label={tsl(locale, "si.filter.warehouse")}
            value={warehouseFilter}
            onChange={setWarehouseFilter}
            options={[
              { id: "all", label: tsl(locale, "si.filter.all") },
              ...warehouses.map((w) => ({
                id: w.id,
                label: locale === "ar" ? w.nameAr : w.nameEn,
                secondary: w.code,
                keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
              })),
            ]}
            searchPlaceholder={to(locale, "po.warehouseSearch")}
          />

          <SearchableEntitySelect
            className="w-[7.5rem] shrink-0"
            label={tsl(locale, "si.filter.status")}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { id: "all", label: tsl(locale, "si.filter.all") },
              ...SI_STATUSES.map((status) => ({
                id: status,
                label: tsl(locale, `si.status.${status}` as SalesKey),
              })),
            ]}
            searchPlaceholder={
              locale === "ar" ? "بحث في الحالة…" : "Search status…"
            }
          />

          <SearchableEntitySelect
            className="w-[8rem] shrink-0"
            label={tsl(locale, "si.filter.payment")}
            value={paymentFilter}
            onChange={setPaymentFilter}
            options={[
              { id: "all", label: tsl(locale, "si.filter.all") },
              ...SI_PAYMENTS.map((method) => ({
                id: method,
                label: tsl(locale, `si.payment.${method}` as SalesKey),
              })),
            ]}
            searchPlaceholder={
              locale === "ar" ? "بحث في الدفع…" : "Search payment…"
            }
          />

          <SearchableEntitySelect
            className="w-[6.5rem] shrink-0"
            label={tsl(locale, "si.filter.currency")}
            value={currencyFilter}
            onChange={setCurrencyFilter}
            options={[
              { id: "all", label: tsl(locale, "si.filter.all") },
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
            searchPlaceholder={
              locale === "ar" ? "بحث في العملة…" : "Search currency…"
            }
          />

          <div className="min-w-0 shrink-0">
            <DateRangeFilter value={period} onChange={setPeriod} />
          </div>

          <div className="ms-auto flex shrink-0 items-center gap-2">
            <span
              className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--am-text-secondary)]"
              dir="ltr"
            >
              {resultsLabel}
            </span>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold text-[var(--am-text-primary)] disabled:cursor-not-allowed disabled:opacity-45"
              onClick={resetFilters}
              disabled={!filtersActive}
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {tsl(locale, "si.filter.reset")}
            </button>
          </div>
        </div>
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="space-y-3 p-6 text-center">
            <p className="text-[13px] text-[var(--am-text-secondary)]">
              {filtersActive
                ? tsl(locale, "si.emptyFiltered")
                : tsl(locale, "si.empty")}
            </p>
            {filtersActive ? (
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
                onClick={resetFilters}
              >
                <RotateCcw className="size-3.5" aria-hidden />
                {tsl(locale, "si.filter.reset")}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-start text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2.5">{tsl(locale, "si.col.number")}</th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "si.col.customer")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "si.col.warehouse")}
                  </th>
                  <th className="px-3 py-2.5">{tsl(locale, "si.col.date")}</th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "si.col.status")}
                  </th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "si.col.payment")}
                  </th>
                  <th className="px-3 py-2.5">{tsl(locale, "si.col.total")}</th>
                  <th className="px-3 py-2.5">
                    {tsl(locale, "si.col.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const customer = getCustomerById(inv.customerId);
                  const wh = warehouses.find((w) => w.id === inv.warehouseId);
                  const highlighted =
                    highlightId === inv.id || highlightId === inv.number;
                  return (
                    <tr
                      key={inv.id}
                      id={`si-row-${inv.id}`}
                      className={listRowClassName(highlighted)}
                    >
                      <td className="px-3 py-2.5 font-mono" dir="ltr">
                        {inv.number}
                      </td>
                      <td className="px-3 py-2.5">
                        {customer
                          ? locale === "ar"
                            ? customer.nameAr
                            : customer.nameEn
                          : inv.customerId}
                      </td>
                      <td className="px-3 py-2.5">
                        {wh
                          ? locale === "ar"
                            ? wh.nameAr
                            : wh.nameEn
                          : inv.warehouseId}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                        {formatIsoDate(inv.invoiceDate, locale)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          label={tsl(
                            locale,
                            `si.status.${inv.status}` as SalesKey,
                          )}
                          tone={invoiceStatusTone(inv.status)}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        {tsl(
                          locale,
                          `si.payment.${inv.paymentMethod}` as SalesKey,
                        )}
                      </td>
                      <td className="px-3 py-2.5" dir="ltr">
                        {formatMoney(
                          salesInvoiceTotal(inv),
                          inv.currency,
                          locale,
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentExportMenu
                            compact
                            align="end"
                            getModel={() =>
                              buildSalesInvoiceDocument(inv, locale)
                            }
                          />
                          {inv.status === "draft" ? (
                            <>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => openEdit(inv)}
                              >
                                {tsl(locale, "si.edit")}
                              </button>
                              <button
                                type="button"
                                className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                                onClick={() => handlePost(inv)}
                              >
                                {tsl(locale, "si.post")}
                              </button>
                            </>
                          ) : null}
                          {inv.status === "posted" &&
                          inv.paymentMethod === "credit" &&
                          salesInvoiceReceiptOutstanding(inv.id) > 0.009 ? (
                            <Link
                              href={`/receipts-payments?create=receipt&si=${encodeURIComponent(inv.id)}`}
                              className="text-[12px] font-semibold text-[var(--am-blue-700)] hover:underline"
                            >
                              {tsl(locale, "si.receive")}
                            </Link>
                          ) : null}
                          {inv.status === "draft" || inv.status === "posted" ? (
                            <button
                              type="button"
                              className="text-[12px] font-semibold text-[var(--am-danger-600)] hover:underline"
                              onClick={() => handleCancel(inv)}
                            >
                              {tsl(locale, "si.cancel")}
                            </button>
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
        title={editing ? tsl(locale, "si.edit") : tsl(locale, "si.create")}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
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
          {externalUpdate ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-sunken)] px-3 py-2 text-[12.5px]"
            >
              <span className="min-w-0 flex-1">
                {locale === "ar"
                  ? "عُدّلت هذه الفاتورة في نافذة أخرى. لن يُسمح بالحفظ فوق النسخة الأحدث. حمّل أحدث نسخة ثم أعد تعديلاتك."
                  : "This invoice was changed in another tab. Saving over the newer version is blocked. Load the latest version, then re-apply your edits."}
              </span>
              <button
                type="button"
                data-load-latest
                className="am-focus-ring shrink-0 rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
                onClick={loadLatestVersion}
              >
                {locale === "ar" ? "تحميل أحدث نسخة" : "Load latest version"}
              </button>
            </div>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tsl(locale, "si.customer")}
            </span>
            <EntitySelect
              quickCreate="customer"
              className="w-full"
              label={tsl(locale, "si.customer")}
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
                {tsl(locale, "si.warehouse")}
              </span>
              <EntitySelect
                quickCreate="warehouse"
                className="w-full"
                label={tsl(locale, "si.warehouse")}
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
                {tsl(locale, "si.date")}
              </span>
              <input
                type="date"
                className={inputClass}
                dir="ltr"
                value={form.invoiceDate}
                onChange={(e) =>
                  setForm({ ...form, invoiceDate: e.target.value })
                }
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tsl(locale, "si.payment")}
              </span>
              <SearchableEntitySelect
                className="w-full"
                label={tsl(locale, "si.payment")}
                value={form.paymentMethod}
                onChange={(id) =>
                  setForm({
                    ...form,
                    paymentMethod: id as SalesPaymentMethod,
                  })
                }
                options={SI_PAYMENTS.map((method) => ({
                  id: method,
                  label: tsl(locale, `si.payment.${method}` as SalesKey),
                }))}
                searchPlaceholder={
                  locale === "ar" ? "بحث في الدفع…" : "Search payment…"
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tsl(locale, "si.currency")}
              </span>
              <SearchableEntitySelect
                className="w-full"
                label={tsl(locale, "si.currency")}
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
          </div>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tsl(locale, "si.notes")}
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
                {tsl(locale, "si.lines")}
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
                {tsl(locale, "si.addLine")}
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
                  label={tsl(locale, "si.lines")}
                  value={line.itemId}
                  onChange={(id) => setLine(index, { itemId: id })}
                  options={[
                    { id: "", label: "—" },
                    ...activeItems.map((item) => ({
                      id: item.id,
                      label: locale === "ar" ? item.nameAr : item.nameEn,
                      secondary: item.itemCode,
                      keywords: `${item.itemCode} ${item.nameEn} ${item.nameAr}`,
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
                  aria-label={tsl(locale, "si.qty")}
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.unitPrice}
                  onChange={(e) =>
                    setLine(index, { unitPrice: e.target.value })
                  }
                  aria-label={tsl(locale, "si.unitPrice")}
                />
                <input
                  className={inputClass}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.discount}
                  onChange={(e) =>
                    setLine(index, { discount: e.target.value })
                  }
                  aria-label={tsl(locale, "si.discount")}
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
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tsl(locale, "si.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportNote(false)}
            >
              {tsl(locale, "si.close")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tsl(locale, "si.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function SalesInvoicesDirectory() {
  return (
    <ToastProvider>
      <SalesInvoicesInner />
    </ToastProvider>
  );
}