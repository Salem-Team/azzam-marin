"use client";

import { useMemo, useState } from "react";
import {
  ClipboardList,
  FileText,
  ListOrdered,
  PackageSearch,
  Search,
  Trash2,
  Warehouse,
} from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { buildPurchaseMatchLines } from "@/lib/purchase-invoice-matching";
import {
  createDirectPurchaseInvoice,
  createPurchaseInvoice,
  PurchaseInvoiceError,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type {
  DirectPurchaseInvoiceFormValues,
  PurchaseInvoiceRecord,
  PurchasePaymentMethod,
} from "@/types/purchase-invoice";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseRecord } from "@/types/warehouse";

const STEPS = [
  { id: 1, label: "Source", icon: Warehouse },
  { id: 2, label: "Details", icon: FileText },
  { id: 3, label: "Lines", icon: ListOrdered },
  { id: 4, label: "Review", icon: ClipboardList },
] as const;

type CreateMode = "direct" | "matched";

type LineDraft = { itemId: string; quantity: string; unitPrice: string };

function itemMatchesQuery(item: CatalogItem, q: string): boolean {
  if (!q) return true;
  const hay = [
    item.itemCode,
    item.nameEn,
    item.nameAr,
    item.manufacturer,
    item.oemNumber,
    item.partNumber,
    item.barcode,
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function defaultUnitPrice(item: CatalogItem, currency: "USD" | "EGP"): string {
  if (currency === "EGP" && item.costEgp != null && item.costEgp > 0) {
    return String(item.costEgp);
  }
  if (item.costUsd != null && item.costUsd > 0) return String(item.costUsd);
  return "";
}

export interface PurchaseInvoiceCreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (invoice: PurchaseInvoiceRecord) => void;
  suppliers: readonly SupplierRecord[];
  items: readonly CatalogItem[];
  warehouses: readonly WarehouseRecord[];
  /** Prefill matched mode from PO deep-link. */
  initialPoId?: string;
  initialMode?: CreateMode;
  externalUpdate?: boolean;
  onAcknowledgeExternal?: () => void;
  isStaleForSave?: () => boolean;
}

export function PurchaseInvoiceCreateDialog({
  open,
  onClose,
  onCreated,
  suppliers,
  items,
  warehouses,
  initialPoId = "",
  initialMode = "direct",
  externalUpdate = false,
  onAcknowledgeExternal,
  isStaleForSave,
}: PurchaseInvoiceCreateDialogProps) {
  const { locale } = useLocale();
  const invoices = usePurchaseInvoices();
  const orders = usePurchaseOrders();
  const cashboxes = useCashboxes();
  const bankAccounts = useBankAccounts();

  const seededPo = initialPoId ? getPurchaseOrderById(initialPoId) : undefined;
  const [mode, setMode] = useState<CreateMode>(
    initialPoId ? "matched" : initialMode,
  );
  const [wizardStep, setWizardStep] = useState(initialPoId ? 2 : 1);
  const [wizardError, setWizardError] = useState("");
  const [supplierId, setSupplierId] = useState(seededPo?.supplierId ?? "");
  const [purchaseOrderId, setPurchaseOrderId] = useState(initialPoId);
  const [warehouseId, setWarehouseId] = useState(seededPo?.warehouseId ?? "");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayIsoDate());
  const [dueDate, setDueDate] = useState(todayIsoDate());
  const [currency, setCurrency] = useState<"USD" | "EGP">(
    seededPo?.currency === "EGP" ? "EGP" : "USD",
  );
  const [paymentMethod, setPaymentMethod] =
    useState<PurchasePaymentMethod>("credit");
  const [creditFunding, setCreditFunding] = useState<"cashbox" | "bank">(
    "cashbox",
  );
  const [cashboxId, setCashboxId] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    { itemId: "", quantity: "1", unitPrice: "" },
  ]);
  const [itemQuery, setItemQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeSuppliers = suppliers.filter(
    (s) =>
      s.status === "active" &&
      (s.nameEn?.trim().length ?? 0) >= 3 &&
      (s.code?.trim().length ?? 0) >= 2,
  );
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const treasuryCashboxes = cashboxes.filter(
    (box) => box.status === "active" && box.currency === currency,
  );
  const treasuryBanks = bankAccounts.filter(
    (account) => account.status === "active" && account.currency === currency,
  );
  const usesBank =
    paymentMethod === "bank_transfer" ||
    (paymentMethod === "credit" && creditFunding === "bank");
  const selectedTreasury = usesBank
    ? treasuryBanks.find((account) => account.id === bankAccountId)
    : treasuryCashboxes.find((box) => box.id === cashboxId);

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
    // invoices reserved qty changes when other drafts exist
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional refresh on invoice snapshot
    [purchaseOrderId, invoices],
  );

  const invoiceableLines = useMemo(
    () => matchLines.filter((l) => l.remainingInvoiceableQty > 0),
    [matchLines],
  );

  const filteredItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return items.filter(
      (item) => item.status === "active" && itemMatchesQuery(item, q),
    );
  }, [items, itemQuery]);

  const filledLines = lines.filter((l) => l.itemId.trim());

  const draftTotal = useMemo(() => {
    if (mode === "matched") {
      return invoiceableLines.reduce(
        (sum, l) => sum + l.remainingInvoiceableQty * l.poUnitPrice,
        0,
      );
    }
    return filledLines.reduce((sum, l) => {
      const qty = Number(l.quantity);
      const price = Number(l.unitPrice);
      if (!Number.isFinite(qty) || !Number.isFinite(price)) return sum;
      return sum + Math.max(0, qty) * Math.max(0, price);
    }, 0);
  }, [mode, invoiceableLines, filledLines]);

  function validateStep(step: number): string {
    if (step === 1) {
      if (!supplierId) {
        return locale === "ar" ? "اختر المورد." : "Select a supplier.";
      }
      if (mode === "matched" && !purchaseOrderId) {
        return locale === "ar"
          ? "اختر أمر الشراء."
          : "Select a purchase order.";
      }
      if (mode === "direct" && !warehouseId) {
        return locale === "ar" ? "اختر المخزن." : "Select a warehouse.";
      }
    }
    if (step === 2) {
      if (!invoiceDate || !dueDate) {
        return locale === "ar"
          ? "تاريخ الفاتورة وتاريخ الاستحقاق مطلوبان."
          : "Invoice date and due date are required.";
      }
      if (!usesBank && !cashboxId) {
        return tif(locale, "pi.err.treasury-required");
      }
      if (usesBank && !bankAccountId) {
        return tif(locale, "pi.err.treasury-required");
      }
    }
    if (step === 3 || step === 4) {
      if (mode === "matched" && !invoiceableLines.length) {
        return locale === "ar"
          ? "لا توجد كميات قابلة للفوترة على أمر الشراء."
          : "No invoiceable quantities remain on this purchase order.";
      }
      if (mode === "direct") {
        if (!filledLines.length) {
          return locale === "ar"
            ? "أضف صنفًا واحدًا على الأقل."
            : "Add at least one item.";
        }
        for (const line of filledLines) {
          const qty = Number(line.quantity);
          const price = Number(line.unitPrice);
          if (!Number.isFinite(qty) || qty <= 0) {
            return locale === "ar" ? "كمية غير صالحة." : "Invalid quantity.";
          }
          if (!Number.isFinite(price) || price <= 0) {
            return locale === "ar" ? "سعر غير صالح." : "Invalid unit price.";
          }
        }
        const ids = filledLines.map((l) => l.itemId);
        if (new Set(ids).size !== ids.length) {
          return locale === "ar"
            ? "لا يمكن تكرار الصنف في بنود الفاتورة."
            : "Duplicate item lines are not allowed.";
        }
      }
    }
    return "";
  }

  function goNext() {
    const err = validateStep(wizardStep);
    if (err) {
      setWizardError(err);
      return;
    }
    setWizardError("");
    setWizardStep((s) => Math.min(4, s + 1));
  }

  function updateLine(index: number, patch: Partial<LineDraft>) {
    setLines((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function addLine() {
    setLines((prev) => [...prev, { itemId: "", quantity: "1", unitPrice: "" }]);
  }

  function removeLine(index: number) {
    setLines((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== index),
    );
  }

  function submit() {
    if (submitting) return;
    const err = validateStep(4);
    if (err) {
      setWizardError(err);
      return;
    }
    if (isStaleForSave?.()) {
      setWizardError(
        locale === "ar"
          ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
          : "This data was updated in another tab. Review before continuing.",
      );
      return;
    }
    setSubmitting(true);
    try {
      let created: PurchaseInvoiceRecord;
      if (mode === "direct") {
        const values: DirectPurchaseInvoiceFormValues = {
          supplierId,
          warehouseId,
          supplierInvoiceNumber,
          invoiceDate,
          dueDate,
          currency,
          notes,
          paymentMethod,
          cashboxId: usesBank ? "" : cashboxId,
          bankAccountId: usesBank ? bankAccountId : "",
          lines: filledLines,
        };
        created = createDirectPurchaseInvoice(values);
      } else {
        const po = getPurchaseOrderById(purchaseOrderId);
        if (!po) throw new PurchaseInvoiceError("unknown-po");
        const grIds = listGoodsReceipts()
          .filter((g) => g.purchaseOrderId === po.id)
          .map((g) => g.id);
        created = createPurchaseInvoice({
          supplierId,
          purchaseOrderId,
          goodsReceiptIds: grIds,
          supplierInvoiceNumber,
          invoiceDate,
          dueDate,
          currency,
          notes: "",
          paymentMethod,
          cashboxId: usesBank ? "" : cashboxId,
          bankAccountId: usesBank ? bankAccountId : "",
          lines: invoiceableLines.map((l) => ({
            itemId: l.itemId,
            quantity: String(l.remainingInvoiceableQty),
            unitPrice: String(l.poUnitPrice),
          })),
        });
      }
      onCreated(created);
      onClose();
    } catch (e) {
      const msg =
        e instanceof PurchaseInvoiceError
          ? purchaseInvoiceErrorMessage(locale, e.code)
          : to(locale, "ops.saveError");
      setWizardError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const stepLabelsAr = ["المصدر", "التفاصيل", "البنود", "المراجعة"] as const;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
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
              onClick={onClose}
            >
              {to(locale, "ops.cancel")}
            </button>
            {wizardStep < 4 ? (
              <button
                type="button"
                className="am-btn am-btn--primary"
                onClick={goNext}
              >
                {locale === "ar" ? "متابعة" : "Continue"}
              </button>
            ) : (
              <button
                type="button"
                className="am-btn am-btn--primary"
                disabled={submitting}
                onClick={submit}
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
          steps={STEPS.map((s) => ({
            ...s,
            label: locale === "ar" ? stepLabelsAr[s.id - 1]! : s.label,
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
            className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-warning-border,var(--am-border-default))] bg-[var(--am-warning-soft,var(--am-surface-muted))] px-3 py-2 text-[12.5px]"
          >
            <span className="min-w-0 flex-1">
              {locale === "ar"
                ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
                : "This data was updated in another tab. Review before continuing."}
            </span>
            {onAcknowledgeExternal ? (
              <button
                type="button"
                className="am-focus-ring shrink-0 rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
                onClick={onAcknowledgeExternal}
              >
                {locale === "ar" ? "حسناً" : "Got it"}
              </button>
            ) : null}
          </div>
        ) : null}

        {wizardStep === 1 ? (
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className={cn(
                  "am-focus-ring rounded-[var(--am-radius-md)] border px-3 py-2 text-start text-[12.5px] font-semibold",
                  mode === "direct"
                    ? "border-[var(--am-blue-500)] bg-[var(--am-blue-50)] text-[var(--am-blue-800)]"
                    : "border-[var(--am-border-default)]",
                )}
                onClick={() => {
                  setMode("direct");
                  setPurchaseOrderId("");
                }}
              >
                {tif(locale, "pi.mode.direct")}
              </button>
              <button
                type="button"
                className={cn(
                  "am-focus-ring rounded-[var(--am-radius-md)] border px-3 py-2 text-start text-[12.5px] font-semibold",
                  mode === "matched"
                    ? "border-[var(--am-blue-500)] bg-[var(--am-blue-50)] text-[var(--am-blue-800)]"
                    : "border-[var(--am-border-default)]",
                )}
                onClick={() => setMode("matched")}
              >
                {tif(locale, "pi.mode.matched")}
              </button>
            </div>
            <p className="text-[11.5px] text-[var(--am-text-secondary)]">
              {tif(locale, "pi.mode.hint")}
            </p>
            <label className="grid gap-1 text-[12px]">
              {tif(locale, "pi.supplier")}
              <select
                className="am-input"
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value);
                  setPurchaseOrderId("");
                  const s = activeSuppliers.find((x) => x.id === e.target.value);
                  // Supplier bank currency is currently USD-only in the model.
                  if (s?.bank?.currency === "USD") {
                    setCurrency("USD");
                  }
                }}
              >
                <option value="">—</option>
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {locale === "ar" ? s.nameAr : s.nameEn}
                  </option>
                ))}
              </select>
            </label>
            {mode === "direct" ? (
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "pi.warehouse")}
                <select
                  className="am-input"
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                >
                  <option value="">—</option>
                  {activeWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} — {locale === "ar" ? w.nameAr : w.nameEn}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="grid gap-1 text-[12px]">
                {tif(locale, "pi.po")}
                <select
                  className="am-input"
                  value={purchaseOrderId}
                  onChange={(e) => {
                    setPurchaseOrderId(e.target.value);
                    const po = getPurchaseOrderById(e.target.value);
                    if (po) {
                      setCurrency(po.currency === "EGP" ? "EGP" : "USD");
                      setWarehouseId(po.warehouseId ?? "");
                    }
                  }}
                >
                  <option value="">—</option>
                  {eligiblePos.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.number}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
                placeholder={locale === "ar" ? "اختياري" : "Optional"}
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
                onChange={(e) => {
                  const next = e.target.value === "EGP" ? "EGP" : "USD";
                  setCurrency(next);
                  setCashboxId("");
                  setBankAccountId("");
                }}
              >
                <option value="USD">USD</option>
                <option value="EGP">EGP</option>
              </select>
            </label>
            <label className="grid gap-1 text-[12px]">
              {tif(locale, "pi.payment")}
              <select
                className="am-input"
                value={paymentMethod}
                onChange={(e) => {
                  const next = e.target.value as PurchasePaymentMethod;
                  setPaymentMethod(
                    next === "cash" || next === "bank_transfer" ? next : "credit",
                  );
                }}
              >
                <option value="credit">{tif(locale, "pi.payment.credit")}</option>
                <option value="cash">{tif(locale, "pi.payment.cash")}</option>
                <option value="bank_transfer">
                  {tif(locale, "pi.payment.bank")}
                </option>
              </select>
            </label>
            {paymentMethod === "credit" ? (
              <label className="grid gap-1 text-[12px]">
                {locale === "ar" ? "نوع الحساب" : "Account type"}
                <select
                  className="am-input"
                  value={creditFunding}
                  onChange={(e) =>
                    setCreditFunding(
                      e.target.value === "bank" ? "bank" : "cashbox",
                    )
                  }
                >
                  <option value="cashbox">{tif(locale, "cb.title")}</option>
                  <option value="bank">{tif(locale, "bank.title")}</option>
                </select>
              </label>
            ) : null}
            <label className="grid gap-1 text-[12px]">
              {tif(locale, "pi.treasury")}
              {usesBank ? (
                <select
                  className="am-input"
                  value={bankAccountId}
                  onChange={(e) => setBankAccountId(e.target.value)}
                >
                  <option value="">—</option>
                  {treasuryBanks.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.code} —{" "}
                      {locale === "ar" ? account.nameAr : account.nameEn} (
                      {formatMoney(account.balance, account.currency, locale)})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  className="am-input"
                  value={cashboxId}
                  onChange={(e) => setCashboxId(e.target.value)}
                >
                  <option value="">—</option>
                  {treasuryCashboxes.map((box) => (
                    <option key={box.id} value={box.id}>
                      {box.code} — {locale === "ar" ? box.nameAr : box.nameEn} (
                      {formatMoney(box.balance, box.currency, locale)})
                    </option>
                  ))}
                </select>
              )}
              <span className="text-[11.5px] text-[var(--am-text-secondary)]">
                {(usesBank ? treasuryBanks : treasuryCashboxes).length
                  ? tif(locale, "pi.treasury.hint")
                  : tif(locale, "pi.treasury.empty")}
              </span>
            </label>
            {mode === "direct" ? (
              <label className="grid gap-1 text-[12px]">
                {locale === "ar" ? "ملاحظات" : "Notes"}
                <textarea
                  className="am-input min-h-[4rem]"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
            ) : null}
          </div>
        ) : null}

        {wizardStep === 3 && mode === "matched" ? (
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

        {wizardStep === 3 && mode === "direct" ? (
          <div className="grid gap-3">
            <label className="grid gap-1 text-[12px]">
              <span className="inline-flex items-center gap-1.5">
                <Search className="size-3.5" aria-hidden />
                {locale === "ar"
                  ? "بحث (اسم / رقم قطعة / OEM / باركود)"
                  : "Search (name / part / OEM / barcode)"}
              </span>
              <input
                className="am-input"
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
                placeholder={
                  locale === "ar" ? "تصفية قائمة الأصناف…" : "Filter items…"
                }
              />
            </label>
            <div className="space-y-2">
              {lines.map((line, index) => {
                const selected = items.find((i) => i.id === line.itemId);
                return (
                  <div
                    key={`pi-line-${index}`}
                    className="grid gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-2.5"
                  >
                    <div className="flex items-start gap-2">
                      <label className="grid min-w-0 flex-1 gap-1 text-[12px]">
                        <span className="inline-flex items-center gap-1">
                          <PackageSearch className="size-3.5" aria-hidden />
                          {tif(locale, "pi.col.item")}
                        </span>
                        <select
                          className="am-input"
                          value={line.itemId}
                          onChange={(e) => {
                            const item = items.find(
                              (i) => i.id === e.target.value,
                            );
                            updateLine(index, {
                              itemId: e.target.value,
                              unitPrice: item
                                ? defaultUnitPrice(item, currency)
                                : line.unitPrice,
                            });
                          }}
                        >
                          <option value="">—</option>
                          {filteredItems.slice(0, 80).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.itemCode} —{" "}
                              {locale === "ar" ? item.nameAr : item.nameEn}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="am-focus-ring mt-5 rounded-md p-1.5 text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-muted)]"
                        aria-label={
                          locale === "ar" ? "حذف البند" : "Remove line"
                        }
                        onClick={() => removeLine(index)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    {selected ? (
                      <p
                        className="text-[11px] text-[var(--am-text-secondary)]"
                        dir="ltr"
                      >
                        {[
                          selected.partNumber,
                          selected.oemNumber,
                          selected.unitOfMeasure,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    <div className="grid grid-cols-2 gap-2">
                      <label className="grid gap-1 text-[12px]">
                        {tif(locale, "pi.col.qty")}
                        <input
                          className="am-input"
                          dir="ltr"
                          inputMode="decimal"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(index, { quantity: e.target.value })
                          }
                        />
                      </label>
                      <label className="grid gap-1 text-[12px]">
                        {tif(locale, "pi.col.price")}
                        <input
                          className="am-input"
                          dir="ltr"
                          inputMode="decimal"
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(index, { unitPrice: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="am-btn am-btn--secondary am-btn--sm justify-self-start"
              onClick={addLine}
            >
              {locale === "ar" ? "إضافة بند" : "Add line"}
            </button>
            <p className="text-end text-[12.5px] font-semibold" dir="ltr">
              {tif(locale, "pi.total")}:{" "}
              {formatMoney(draftTotal, currency, locale)}
            </p>
          </div>
        ) : null}

        {wizardStep === 4 ? (
          <div className="space-y-2 text-[12.5px]">
            <p>
              <span className="text-[var(--am-text-secondary)]">
                {locale === "ar" ? "المسار: " : "Path: "}
              </span>
              {tif(
                locale,
                mode === "direct" ? "pi.mode.direct" : "pi.mode.matched",
              )}
            </p>
            <p>
              <span className="text-[var(--am-text-secondary)]">
                {tif(locale, "pi.supplier")}:{" "}
              </span>
              {(() => {
                const s = suppliers.find((x) => x.id === supplierId);
                return s
                  ? locale === "ar"
                    ? s.nameAr
                    : s.nameEn
                  : supplierId;
              })()}
            </p>
            {mode === "matched" ? (
              <p>
                <span className="text-[var(--am-text-secondary)]">
                  {tif(locale, "pi.po")}:{" "}
                </span>
                <span className="font-mono font-semibold" dir="ltr">
                  {getPurchaseOrderById(purchaseOrderId)?.number ??
                    purchaseOrderId}
                </span>
              </p>
            ) : (
              <p>
                <span className="text-[var(--am-text-secondary)]">
                  {tif(locale, "pi.warehouse")}:{" "}
                </span>
                {(() => {
                  const w = warehouses.find((x) => x.id === warehouseId);
                  return w
                    ? `${w.code} — ${locale === "ar" ? w.nameAr : w.nameEn}`
                    : warehouseId;
                })()}
              </p>
            )}
            <p>
              <span className="text-[var(--am-text-secondary)]">
                {tif(locale, "pi.payment")}:{" "}
              </span>
              {tif(
                locale,
                paymentMethod === "cash"
                  ? "pi.payment.cash"
                  : paymentMethod === "bank_transfer"
                    ? "pi.payment.bank"
                    : "pi.payment.credit",
              )}
            </p>
            <p>
              <span className="text-[var(--am-text-secondary)]">
                {tif(locale, "pi.treasury")}:{" "}
              </span>
              {selectedTreasury
                ? `${selectedTreasury.code} — ${
                    locale === "ar"
                      ? selectedTreasury.nameAr
                      : selectedTreasury.nameEn
                  }`
                : "—"}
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
                ? "الإنشاء يحفظ مسودة فقط. المخزون لا يزيد إلا بعد إيصال الاستلام."
                : "Creates a draft only. Inventory increases only after goods receipt."}
            </p>
            {mode === "direct" ? (
              <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                {locale === "ar"
                  ? "سيُنشأ أمر شراء التزام مرتبط تلقائيًا لدعم الاستلام."
                  : "A linked commitment purchase order will be created automatically for receiving."}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}
