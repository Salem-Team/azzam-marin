"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ClipboardList,
  Download,
  FileText,
  ListOrdered,
  Plus,
  Upload,
  Warehouse,
} from "lucide-react";

import { listApAgingRows } from "@/lib/accounts-payable";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  publishTransactionFeedback,
  TransactionFeedbackHistoryButton,
} from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { buildPurchaseMatchLines } from "@/lib/purchase-invoice-matching";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import {
  createPurchaseInvoice,
  postPurchaseInvoice,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  PURCHASE_INVOICES_STORAGE_KEY,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import {
  purchaseInvoiceDetailsHref,
  receiptsPaymentsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseInvoiceFormValues } from "@/types/purchase-invoice";

const PI_WIZARD_STEPS = [
  { id: 1, label: "Source", icon: Warehouse },
  { id: 2, label: "Details", icon: FileText },
  { id: 3, label: "Lines", icon: ListOrdered },
  { id: 4, label: "Review", icon: ClipboardList },
] as const;

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const submitLock = useRef(createSubmitLock());
  const autoOpenedPo = useRef<string | null>(null);
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardError, setWizardError] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [purchaseOrderId, setPurchaseOrderId] = useState("");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIsoDate());
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");
  const requestedPoId = searchParams.get("po")?.trim() ?? "";
  const highlightId = searchParams.get("pi")?.trim() ?? "";
  const wizardDirty =
    createOpen &&
    Boolean(
      supplierId ||
        purchaseOrderId ||
        supplierInvoiceNumber.trim() ||
        wizardStep > 1,
    );
  const { externalUpdate, acknowledgeExternal, isStaleForSave } =
    useStaleFormGuard(PURCHASE_INVOICES_STORAGE_KEY, wizardDirty);

  const filtered = useMemo(
    () =>
      invoices.filter((inv) => {
        if (period && !isoDateInRange(inv.invoiceDate, period)) return false;
        return true;
      }),
    [invoices, period],
  );

  const eligiblePos = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.supplierId === supplierId &&
          (o.status === "approved" ||
            o.status === "partially_received" ||
            o.status === "received"),
      ),
    [orders, supplierId],
  );

  const matchLines = useMemo(
    () =>
      purchaseOrderId ? buildPurchaseMatchLines(purchaseOrderId) : [],
    // invoices subscription invalidates reserved qty when drafts change
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoices drives rematch
    [purchaseOrderId, invoices],
  );

  const aging = useMemo(
    () => listApAgingRows(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoices drives aging
    [invoices],
  );

  function resetWizardFields() {
    setWizardStep(1);
    setWizardError("");
    setSupplierInvoiceNumber("");
    setInvoiceDate(todayIsoDate());
    setDueDate(todayIsoDate());
  }

  function openCreateBlank() {
    resetWizardFields();
    setSupplierId("");
    setPurchaseOrderId("");
    setCurrency("USD");
    setCreateOpen(true);
  }

  function openCreateForPo(poId: string) {
    const po = getPurchaseOrderById(poId);
    if (!po) return false;
    resetWizardFields();
    setSupplierId(po.supplierId);
    setPurchaseOrderId(po.id);
    setCurrency(po.currency === "EGP" ? "EGP" : "USD");
    setWizardStep(2);
    setCreateOpen(true);
    return true;
  }

  const invoiceableLines = useMemo(
    () => matchLines.filter((l) => l.remainingInvoiceableQty > 0),
    [matchLines],
  );

  const draftTotal = useMemo(
    () =>
      invoiceableLines.reduce(
        (sum, l) => sum + l.remainingInvoiceableQty * l.poUnitPrice,
        0,
      ),
    [invoiceableLines],
  );

  function validateWizardStep(step: number): string {
    if (step === 1) {
      if (!supplierId) {
        return locale === "ar" ? "اختر المورد." : "Select a supplier.";
      }
      if (!purchaseOrderId) {
        return locale === "ar"
          ? "اختر أمر الشراء."
          : "Select a purchase order.";
      }
    }
    if (step === 2) {
      if (!invoiceDate || !dueDate) {
        return locale === "ar"
          ? "تاريخ الفاتورة وتاريخ الاستحقاق مطلوبان."
          : "Invoice date and due date are required.";
      }
    }
    if (step === 3 || step === 4) {
      if (!invoiceableLines.length) {
        return locale === "ar"
          ? "لا توجد كميات قابلة للفوترة على أمر الشراء."
          : "No invoiceable quantities remain on this purchase order.";
      }
    }
    return "";
  }

  function goWizardNext() {
    const err = validateWizardStep(wizardStep);
    if (err) {
      setWizardError(err);
      return;
    }
    setWizardError("");
    setWizardStep((s) => Math.min(4, s + 1));
  }

  useEffect(() => {
    if (!requestedPoId) {
      autoOpenedPo.current = null;
      return;
    }
    if (autoOpenedPo.current === requestedPoId) return;
    const opened = openCreateForPo(requestedPoId);
    if (!opened) return;
    autoOpenedPo.current = requestedPoId;
    router.replace("/purchase-invoices", { scroll: false });
  }, [requestedPoId, router, orders]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-pi-id="${highlightId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, invoices]);

  function exportCsv() {
    const lines = [
      "number,supplier,po,date,due,status,currency,total,outstanding",
    ];
    for (const inv of filtered) {
      const s = getSupplierById(inv.supplierId);
      lines.push(
        [
          inv.number,
          s?.code ?? inv.supplierId,
          getPurchaseOrderById(inv.purchaseOrderId)?.number ??
            inv.purchaseOrderId,
          inv.invoiceDate,
          inv.dueDate,
          inv.status,
          inv.currency,
          String(purchaseInvoiceTotal(inv)),
          String(inv.outstandingAmount),
        ].join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "purchase-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tif(locale, "cb.toast.exported"));
  }

  function submitCreate() {
    if (!submitLock.current.tryAcquire()) return;
    if (isStaleForSave()) {
      setWizardError(
        locale === "ar"
          ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
          : "This data was updated in another tab. Review before continuing.",
      );
      submitLock.current.release();
      return;
    }
    const stepErr = validateWizardStep(4);
    if (stepErr) {
      setWizardError(stepErr);
      submitLock.current.release();
      return;
    }
    try {
      const po = getPurchaseOrderById(purchaseOrderId);
      if (!po) throw new PurchaseInvoiceError("unknown-po");
      const grIds = listGoodsReceipts()
        .filter((g) => g.purchaseOrderId === po.id)
        .map((g) => g.id);
      const lines: PurchaseInvoiceFormValues["lines"] = invoiceableLines.map(
        (l) => ({
          itemId: l.itemId,
          quantity: String(l.remainingInvoiceableQty),
          unitPrice: String(l.poUnitPrice),
        }),
      );
      if (!lines.length) throw new PurchaseInvoiceError("no-lines");
      const created = createPurchaseInvoice({
        supplierId,
        purchaseOrderId,
        goodsReceiptIds: grIds,
        supplierInvoiceNumber,
        invoiceDate,
        dueDate,
        currency,
        notes: "",
        lines,
      });
      setCreateOpen(false);
      toast.push(to(locale, "ops.saveSuccess"), "success", {
        durationMs: 1800,
      });
      const total = purchaseInvoiceTotal(created);
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Purchase invoice draft created",
        titleAr: "تم إنشاء مسودة فاتورة المشتريات",
        reference: created.number,
        entityType: "purchase-invoice",
        entityId: created.id,
        detailEn: [
          `PO: ${po.number}`,
          `Total: ${formatMoney(total, created.currency, "en")}`,
          "Inventory was not increased — stock remains linked to goods receipts.",
          "Post the invoice when ready to update AP.",
        ].join("\n"),
        detailAr: [
          `أمر الشراء: ${po.number}`,
          `الإجمالي: ${formatMoney(total, created.currency, "ar")}`,
          "لم يُزد المخزون — المخزون مرتبط بإيصالات الاستلام فقط.",
          "رحّل الفاتورة عند الجاهزية لتحديث ذمم المورد.",
        ].join("\n"),
        actions: [
          {
            id: "view",
            labelEn: "View invoice",
            labelAr: "عرض الفاتورة",
            href: purchaseInvoiceDetailsHref(created.id),
          },
          {
            id: "list",
            labelEn: "Stay on list",
            labelAr: "البقاء في القائمة",
          },
        ],
      });
      return created;
    } catch (e) {
      const msg =
        e instanceof PurchaseInvoiceError
          ? e.code
          : to(locale, "ops.saveError");
      setWizardError(msg);
      toast.push(msg, "error", { persistent: true });
      return null;
    } finally {
      submitLock.current.release();
    }
  }

  function post(id: string) {
    if (!submitLock.current.tryAcquire()) return;
    try {
      const posted = postPurchaseInvoice(id);
      const supplier = getSupplierById(posted.supplierId);
      const total = purchaseInvoiceTotal(posted);
      toast.push(tif(locale, "pi.post"), "success", { durationMs: 1800 });
      publishTransactionFeedback({
        tone: "success",
        sticky: true,
        titleEn: "Purchase invoice posted",
        titleAr: "تم ترحيل فاتورة المشتريات",
        reference: posted.number,
        entityType: "purchase-invoice",
        entityId: posted.id,
        detailEn: [
          `Supplier: ${supplier ? supplier.nameEn : posted.supplierId}`,
          `Outstanding: ${formatMoney(posted.outstandingAmount, posted.currency, "en")}`,
          `Total: ${formatMoney(total, posted.currency, "en")}`,
          "Stock was not increased again.",
        ].join("\n"),
        detailAr: [
          `المورد: ${supplier ? supplier.nameAr : posted.supplierId}`,
          `المتبقي: ${formatMoney(posted.outstandingAmount, posted.currency, "ar")}`,
          `الإجمالي: ${formatMoney(total, posted.currency, "ar")}`,
          "لم يُزد المخزون مرة أخرى.",
        ].join("\n"),
        actions: [
          {
            id: "view",
            labelEn: "View invoice",
            labelAr: "عرض الفاتورة",
            href: purchaseInvoiceDetailsHref(posted.id),
          },
          {
            id: "pay",
            labelEn: "Record supplier payment",
            labelAr: "تسجيل سداد المورد",
            href: receiptsPaymentsHref({
              create: "payment",
              purchaseInvoiceId: posted.id,
            }),
            primary: true,
          },
          {
            id: "supplier",
            labelEn: "Supplier statement",
            labelAr: "كشف حساب المورد",
            href: supplierDetailsHref(posted.supplierId, { tab: "statement" }),
          },
        ],
      });
    } catch (e) {
      const msg =
        e instanceof PurchaseInvoiceError
          ? e.code
          : to(locale, "ops.saveError");
      toast.push(msg, "error", { persistent: true });
    } finally {
      submitLock.current.release();
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tif(locale, "pi.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <TransactionFeedbackHistoryButton />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "cb.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={exportCsv}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "cb.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={openCreateBlank}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "pi.add")}
          </button>
        </div>
      </div>

      <PageSurface fill={false}>
        {filtered.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "pi.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.code")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.name")}</th>
                  <th className="px-3 py-2 text-start">PO</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "pi.due")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bal.balance")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bal.code")}</th>
                  <th className="px-3 py-2 text-end" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const s = getSupplierById(inv.supplierId);
                  const po = getPurchaseOrderById(inv.purchaseOrderId);
                  return (
                    <tr
                      key={inv.id}
                      data-pi-id={inv.id}
                      className="border-t border-[var(--am-border-default)]"
                    >
                      <td className="px-3 py-2 font-mono font-semibold" dir="ltr">
                        <Link
                          href={purchaseInvoiceDetailsHref(inv.id)}
                          className="text-[var(--am-interactive)] hover:underline"
                        >
                          {inv.number}
                        </Link>
                      </td>
                      <td className="px-3 py-2">
                        {locale === "ar" ? s?.nameAr : s?.nameEn}
                      </td>
                      <td className="px-3 py-2 font-mono" dir="ltr">
                        {po?.number ?? inv.purchaseOrderId}
                      </td>
                      <td className="px-3 py-2" dir="ltr">
                        {formatIsoDate(inv.dueDate, locale)}
                      </td>
                      <td className="px-3 py-2 text-end" dir="ltr">
                        {formatMoney(
                          inv.status === "posted"
                            ? inv.outstandingAmount
                            : purchaseInvoiceTotal(inv),
                          inv.currency,
                          locale,
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge
                          tone={
                            inv.status === "posted"
                              ? "approved"
                              : inv.status === "void"
                                ? "out"
                                : "pending"
                          }
                          label={inv.status}
                        />
                      </td>
                      <td className="px-3 py-2 text-end">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {inv.status === "draft" ? (
                            <button
                              type="button"
                              className="am-btn am-btn--secondary am-btn--sm"
                              onClick={() => post(inv.id)}
                            >
                              {tif(locale, "pi.post")}
                            </button>
                          ) : null}
                          {inv.status === "posted" &&
                          inv.outstandingAmount > 0.009 ? (
                            <Link
                              href={receiptsPaymentsHref({
                                create: "payment",
                                purchaseInvoiceId: inv.id,
                              })}
                              className="am-btn am-btn--secondary am-btn--sm"
                            >
                              {tif(locale, "pi.pay")}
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

      <PageSurface fill={false} className="!shadow-none">
        <h2 className="px-4 pt-3 text-[13px] font-semibold">
          {tif(locale, "pi.agingTitle")}
        </h2>
        {aging.length === 0 ? (
          <p className="px-4 py-6 text-[12.5px] text-[var(--am-text-secondary)]">
            —
          </p>
        ) : (
          <div className="overflow-x-auto px-2 pb-3">
            <table className="w-full min-w-[40rem] text-[12.5px]">
              <thead className="am-table-head">
                <tr>
                  <th className="px-2 py-2 text-start">Invoice</th>
                  <th className="px-2 py-2 text-start">Supplier</th>
                  <th className="px-2 py-2 text-start">{tif(locale, "pi.due")}</th>
                  <th className="px-2 py-2 text-start">Bucket</th>
                  <th className="px-2 py-2 text-end">{tif(locale, "bal.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {aging.map((row) => (
                  <tr
                    key={row.invoiceId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-2 py-2 font-mono" dir="ltr">
                      {row.invoiceNumber}
                    </td>
                    <td className="px-2 py-2">
                      {locale === "ar"
                        ? row.supplierNameAr
                        : row.supplierNameEn}
                    </td>
                    <td className="px-2 py-2" dir="ltr">
                      {formatIsoDate(row.dueDate, locale)}
                    </td>
                    <td className="px-2 py-2 font-mono" dir="ltr">
                      {row.bucket}
                    </td>
                    <td className="px-2 py-2 text-end" dir="ltr">
                      {formatMoney(
                        row.outstandingAmount,
                        row.currency,
                        locale,
                      )}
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
        title={tif(locale, "cb.import")}
      >
        <p className="text-[13px]">{tif(locale, "cb.importUnavailable")}</p>
      </ModalDialog>

      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tif(locale, "pi.add")}
        footer={
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold disabled:opacity-50"
              disabled={wizardStep <= 1}
              onClick={() => {
                setWizardError("");
                setWizardStep((s) => Math.max(1, s - 1));
              }}
            >
              {locale === "ar" ? "رجوع" : "Back"}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
                onClick={() => setCreateOpen(false)}
              >
                {to(locale, "ops.cancel")}
              </button>
              {wizardStep < 4 ? (
                <button
                  type="button"
                  className="am-btn am-btn--primary"
                  onClick={goWizardNext}
                >
                  {locale === "ar" ? "متابعة" : "Continue"}
                </button>
              ) : (
                <button
                  type="button"
                  className="am-btn am-btn--primary"
                  onClick={submitCreate}
                >
                  {locale === "ar" ? "إنشاء المسودة" : "Create draft"}
                </button>
              )}
            </div>
          </div>
        }
      >
        <div className="grid gap-3">
          <WizardStepper
            steps={PI_WIZARD_STEPS.map((s) => ({
              ...s,
              label:
                locale === "ar"
                  ? (["المصدر", "التفاصيل", "البنود", "المراجعة"] as const)[
                      s.id - 1
                    ]!
                  : s.label,
            }))}
            current={wizardStep}
            progressLabel={
              locale === "ar"
                ? `الخطوة ${wizardStep} من 4`
                : `Step ${wizardStep} of 4`
            }
            onStepSelect={(id) => {
              if (id < wizardStep) {
                setWizardError("");
                setWizardStep(id);
              }
            }}
          />
          {wizardError ? (
            <p className="text-[12.5px] font-medium text-[var(--am-danger-600)]">
              {wizardError}
            </p>
          ) : null}
          {externalUpdate ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-warning-border,var(--am-border-default))] bg-[var(--am-warning-soft,var(--am-surface-muted))] px-3 py-2 text-[12.5px] text-[var(--am-text-primary)]"
            >
              <span className="min-w-0 flex-1">
                {locale === "ar"
                  ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة. لم يتم تجاهل إدخالك."
                  : "This data was updated in another tab. Review before continuing. Your unsaved input was kept."}
              </span>
              <button
                type="button"
                className="am-focus-ring shrink-0 rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
                onClick={acknowledgeExternal}
              >
                {locale === "ar" ? "حسناً" : "Got it"}
              </button>
            </div>
          ) : null}

          {wizardStep === 1 ? (
            <div className="grid gap-3">
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "pi.supplier")}
                <select
                  className="am-input"
                  value={supplierId}
                  onChange={(e) => {
                    setSupplierId(e.target.value);
                    setPurchaseOrderId("");
                  }}
                >
                  <option value="">—</option>
                  {suppliers
                    .filter(
                      (s) =>
                        (s.nameEn?.trim().length ?? 0) >= 3 &&
                        (s.code?.trim().length ?? 0) >= 2,
                    )
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {locale === "ar" ? s.nameAr : s.nameEn}
                      </option>
                    ))}
                </select>
              </label>
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "pi.po")}
                <select
                  className="am-input"
                  value={purchaseOrderId}
                  onChange={(e) => setPurchaseOrderId(e.target.value)}
                >
                  <option value="">—</option>
                  {eligiblePos.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.number}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {wizardStep === 2 ? (
            <div className="grid gap-3">
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "pi.supplierInv")}
                <input
                  className="am-input"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  placeholder={
                    locale === "ar" ? "اختياري" : "Optional"
                  }
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-[12px]">
                  {tif(locale, "pi.date")}
                  <input
                    type="date"
                    className="am-input"
                    dir="ltr"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-[12px]">
                  {tif(locale, "pi.due")}
                  <input
                    type="date"
                    className="am-input"
                    dir="ltr"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </label>
              </div>
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "cb.currency")}
                <select
                  className="am-input"
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value === "EGP" ? "EGP" : "USD")
                  }
                >
                  <option value="USD">USD</option>
                  <option value="EGP">EGP</option>
                </select>
              </label>
            </div>
          ) : null}

          {wizardStep === 3 ? (
            <div className="space-y-2">
              <p className="text-[12px] font-semibold">{tif(locale, "pi.match")}</p>
              {invoiceableLines.length === 0 ? (
                <p className="text-[12.5px] text-[var(--am-text-secondary)]">
                  {locale === "ar"
                    ? "لا توجد بنود قابلة للفوترة."
                    : "No invoiceable lines."}
                </p>
              ) : (
                <ul className="space-y-1.5 text-[12px]">
                  {invoiceableLines.map((l) => (
                    <li
                      key={l.itemId}
                      className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 py-2"
                      dir="ltr"
                    >
                      <span className="font-semibold">{l.itemCode}</span>
                      <span className="text-[var(--am-text-secondary)]">
                        {" "}
                        · ordered {l.orderedQty} / recv {l.receivedQty} / inv{" "}
                        {l.invoicedQty} / remain {l.remainingInvoiceableQty} @{" "}
                        {l.poUnitPrice}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {wizardStep === 4 ? (
            <div className="space-y-2 text-[12.5px]">
              <p>
                <span className="text-[var(--am-text-secondary)]">
                  {tif(locale, "pi.po")}:{" "}
                </span>
                <span className="font-mono font-semibold" dir="ltr">
                  {getPurchaseOrderById(purchaseOrderId)?.number ??
                    purchaseOrderId}
                </span>
              </p>
              <p>
                <span className="text-[var(--am-text-secondary)]">
                  {tif(locale, "pi.supplier")}:{" "}
                </span>
                {(() => {
                  const s = getSupplierById(supplierId);
                  return s
                    ? locale === "ar"
                      ? s.nameAr
                      : s.nameEn
                    : supplierId;
                })()}
              </p>
              <p dir="ltr">
                <span className="text-[var(--am-text-secondary)]">
                  {tif(locale, "pi.total")}:{" "}
                </span>
                <span className="font-semibold">
                  {formatMoney(draftTotal, currency, locale)}
                </span>
              </p>
              <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                {locale === "ar"
                  ? "الإنشاء يحفظ مسودة فقط. المخزون لا يزيد — مرتبط بإيصال الاستلام."
                  : "Creates a draft only. Inventory does not increase — it stays linked to goods receipts."}
              </p>
            </div>
          ) : null}
        </div>
      </ModalDialog>
    </PageFrame>
  );
}

export function PurchaseInvoicesDirectory() {
  return (
    <ToastProvider>
      <Suspense
        fallback={
          <PageFrame>
            <PageSurface fill={false} className="min-h-[160px] animate-pulse">
              <span className="sr-only">Loading</span>
            </PageSurface>
          </PageFrame>
        }
      >
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
