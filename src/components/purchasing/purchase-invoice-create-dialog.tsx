"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  Banknote,
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  Landmark,
  Link2,
  ListOrdered,
  Plus,
  Trash2,
  Warehouse,
  Wallet,
} from "lucide-react";

import {
  QuickCashboxCreateDialog,
  QuickItemCreateDialog,
  QuickSupplierCreateDialog,
  QuickWarehouseCreateDialog,
} from "@/components/purchasing/quick-entity-create-dialogs";
import {
  SettlementAmountPanel,
  SettlementSummary,
  resolveSettlement,
  type SettlementMode,
} from "@/components/purchasing/settlement-amount-panel";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { useItems } from "@/lib/items-store";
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
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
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

function PiSectionTitle({
  icon,
  children,
}: {
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-[var(--am-border-default)] pb-2.5">
      <span className="inline-flex size-7 items-center justify-center rounded-[var(--am-radius-md)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,transparent)] text-[var(--am-blue-700)]">
        {icon}
      </span>
      <h3 className="text-[13px] font-bold text-[var(--am-text-primary)]">
        {children}
      </h3>
    </div>
  );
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
  const liveItems = useItems();
  const liveSuppliers = useSuppliers();
  const liveWarehouses = useWarehouses();
  const catalogItems = liveItems.length > 0 ? liveItems : items;
  const supplierList =
    liveSuppliers.length > 0 ? liveSuppliers : suppliers;
  const warehouseList =
    liveWarehouses.length > 0 ? liveWarehouses : warehouses;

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
  /** Cash / bank: amount paid on post. Empty = full total. */
  const [settlementAmount, setSettlementAmount] = useState("");
  const [settlementMode, setSettlementMode] = useState<SettlementMode>("full");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([
    { itemId: "", quantity: "1", unitPrice: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [supplierCreateOpen, setSupplierCreateOpen] = useState(false);
  const [warehouseCreateOpen, setWarehouseCreateOpen] = useState(false);
  const [cashboxCreateOpen, setCashboxCreateOpen] = useState(false);
  const [itemCreateOpen, setItemCreateOpen] = useState(false);
  const [itemCreateLineIndex, setItemCreateLineIndex] = useState(0);

  const activeSuppliers = supplierList.filter(
    (s) =>
      s.status === "active" &&
      (s.nameEn?.trim().length ?? 0) >= 3 &&
      (s.code?.trim().length ?? 0) >= 2,
  );
  const activeWarehouses = warehouseList.filter((w) => w.status === "active");
  const treasuryCashboxes = cashboxes.filter(
    (box) => box.status === "active" && box.currency === currency,
  );
  const treasuryBanks = bankAccounts.filter(
    (account) => account.status === "active" && account.currency === currency,
  );
  const usesBank =
    paymentMethod === "bank_transfer" ||
    (paymentMethod === "credit" && creditFunding === "bank");
  const paysNow = paymentMethod === "cash" || paymentMethod === "bank_transfer";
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

  const reviewSettlement = resolveSettlement(
    settlementMode,
    settlementAmount,
    draftTotal,
  );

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
      if (paysNow && settlementMode === "partial") {
        const amount = Number(settlementAmount);
        if (!settlementAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
          return tif(locale, "pi.err.invalid-settlement-amount");
        }
        if (mode === "matched" && amount > draftTotal + 0.009) {
          return tif(locale, "pi.err.settlement-exceeds-total");
        }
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
      if (
        paysNow &&
        settlementMode === "partial" &&
        Number(settlementAmount) > draftTotal + 0.009
      ) {
        return tif(locale, "pi.err.settlement-exceeds-total");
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
          settlementAmount:
            paysNow && settlementMode === "partial" ? settlementAmount : "",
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
          settlementAmount:
            paysNow && settlementMode === "partial" ? settlementAmount : "",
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

  const fieldLabelClass =
    "mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]";
  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)]";
  const sectionClass =
    "space-y-3 rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3.5 sm:p-4";

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={tif(locale, "pi.add")}
      size="xl"
      footer={
        <div className="flex w-full flex-col gap-2.5">
          {wizardError ? (
            <p
              role="alert"
              className="w-full rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,transparent)] px-3 py-2 text-start text-[12.5px] font-medium text-[var(--am-danger-600)]"
            >
              {wizardError}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
              onClick={onClose}
            >
              {to(locale, "ops.cancel")}
            </button>
            <div className="flex flex-wrap gap-2">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
                  onClick={() => {
                    setWizardError("");
                    setWizardStep((s) => Math.max(1, s - 1));
                  }}
                >
                  {locale === "ar" ? "رجوع" : "Back"}
                </button>
              ) : null}
              {wizardStep < 4 ? (
                <button
                  type="button"
                  className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
                  onClick={goNext}
                >
                  {locale === "ar" ? "متابعة" : "Continue"}
                </button>
              ) : (
                <button
                  type="button"
                  className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-60"
                  disabled={submitting}
                  onClick={submit}
                >
                  {locale === "ar" ? "إنشاء المسودة" : "Create draft"}
                </button>
              )}
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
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

        {externalUpdate ? (
          <div
            role="status"
            className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2 text-[12.5px]"
          >
            <span className="min-w-0 flex-1 text-[var(--am-text-secondary)]">
              {locale === "ar"
                ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
                : "This data was updated in another tab. Review before continuing."}
            </span>
            {onAcknowledgeExternal ? (
              <button
                type="button"
                className="am-focus-ring shrink-0 rounded-[var(--am-radius-md)] px-2.5 py-1 text-[12px] font-semibold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_10%,transparent)]"
                onClick={onAcknowledgeExternal}
              >
                {locale === "ar" ? "حسناً" : "Got it"}
              </button>
            ) : null}
          </div>
        ) : null}

        {wizardStep === 1 ? (
          <div className="space-y-3">
            <div className={sectionClass}>
              <PiSectionTitle
                icon={<FileText className="size-3.5" aria-hidden />}
              >
                {locale === "ar" ? "مسار الفاتورة" : "Invoice path"}
              </PiSectionTitle>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  className={cn(
                    "am-focus-ring flex min-h-[4.75rem] flex-col items-start gap-1.5 rounded-[var(--am-radius-md)] border px-3.5 py-3 text-start transition-colors",
                    mode === "direct"
                      ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] shadow-[var(--am-shadow-card)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
                  )}
                  onClick={() => {
                    setMode("direct");
                    setPurchaseOrderId("");
                  }}
                >
                  <span
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-[var(--am-radius-md)]",
                      mode === "direct"
                        ? "bg-[var(--am-blue-700)] text-white"
                        : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                    )}
                  >
                    <FileText className="size-4" aria-hidden />
                  </span>
                  <span className="text-[13px] font-bold text-[var(--am-text-primary)]">
                    {tif(locale, "pi.mode.direct")}
                  </span>
                </button>
                <button
                  type="button"
                  className={cn(
                    "am-focus-ring flex min-h-[4.75rem] flex-col items-start gap-1.5 rounded-[var(--am-radius-md)] border px-3.5 py-3 text-start transition-colors",
                    mode === "matched"
                      ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] shadow-[var(--am-shadow-card)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
                  )}
                  onClick={() => setMode("matched")}
                >
                  <span
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-[var(--am-radius-md)]",
                      mode === "matched"
                        ? "bg-[var(--am-blue-700)] text-white"
                        : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                    )}
                  >
                    <Link2 className="size-4" aria-hidden />
                  </span>
                  <span className="text-[13px] font-bold text-[var(--am-text-primary)]">
                    {tif(locale, "pi.mode.matched")}
                  </span>
                </button>
              </div>
            </div>

            <div className={sectionClass}>
              <PiSectionTitle
                icon={<Building2 className="size-3.5" aria-hidden />}
              >
                {tif(locale, "pi.supplier")}
              </PiSectionTitle>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0 sm:col-span-2">
                  <span className={fieldLabelClass}>
                    {tif(locale, "pi.supplier")} *
                  </span>
                  <SearchableEntitySelect
                    label={tif(locale, "pi.supplier")}
                    required
                    value={supplierId}
                    onChange={(id) => {
                      setSupplierId(id);
                      setPurchaseOrderId("");
                      const s = activeSuppliers.find((x) => x.id === id);
                      if (s?.bank?.currency === "USD") {
                        setCurrency("USD");
                      }
                    }}
                    options={activeSuppliers.map((s) => ({
                      id: s.id,
                      label: locale === "ar" ? s.nameAr : s.nameEn,
                      secondary: s.code,
                      keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
                    }))}
                    placeholder="—"
                    searchPlaceholder={to(locale, "po.supplierSearch")}
                    emptyLabel={to(locale, "po.supplierEmpty")}
                    onAdd={() => setSupplierCreateOpen(true)}
                    addAriaLabel={to(locale, "po.supplierAdd")}
                  />
                </div>
                {mode === "direct" ? (
                  <div className="min-w-0 sm:col-span-2">
                    <span className={fieldLabelClass}>
                      {tif(locale, "pi.warehouse")} *
                    </span>
                    <SearchableEntitySelect
                      label={tif(locale, "pi.warehouse")}
                      required
                      value={warehouseId}
                      onChange={setWarehouseId}
                      options={activeWarehouses.map((w) => ({
                        id: w.id,
                        label: locale === "ar" ? w.nameAr : w.nameEn,
                        secondary: w.code,
                        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
                      }))}
                      placeholder="—"
                      searchPlaceholder={to(locale, "po.warehouseSearch")}
                      emptyLabel={to(locale, "po.warehouseEmpty")}
                      onAdd={() => setWarehouseCreateOpen(true)}
                      addAriaLabel={to(locale, "po.warehouseAdd")}
                    />
                  </div>
                ) : (
                  <div className="min-w-0 sm:col-span-2">
                    <span className={fieldLabelClass}>
                      {tif(locale, "pi.po")} *
                    </span>
                    <SearchableEntitySelect
                      label={tif(locale, "pi.po")}
                      required
                      value={purchaseOrderId}
                      onChange={(id) => {
                        setPurchaseOrderId(id);
                        const po = getPurchaseOrderById(id);
                        if (po) {
                          setCurrency(po.currency === "EGP" ? "EGP" : "USD");
                          setWarehouseId(po.warehouseId ?? "");
                        }
                      }}
                      options={eligiblePos.map((o) => ({
                        id: o.id,
                        label: o.number,
                        secondary: o.currency,
                        keywords: `${o.number} ${o.referenceNumber ?? ""}`,
                      }))}
                      placeholder="—"
                      searchPlaceholder={
                        locale === "ar"
                          ? "بحث في أوامر الشراء…"
                          : "Search purchase orders…"
                      }
                      emptyLabel={
                        locale === "ar"
                          ? "لا توجد أوامر مؤهلة"
                          : "No eligible orders"
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {wizardStep === 2 ? (
          <div className="space-y-3">
            <div className={sectionClass}>
              <PiSectionTitle
                icon={<ClipboardList className="size-3.5" aria-hidden />}
              >
                {locale === "ar" ? "بيانات المستند" : "Document"}
              </PiSectionTitle>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block min-w-0 sm:col-span-2">
                  <span className={fieldLabelClass}>
                    {tif(locale, "pi.supplierInv")}
                  </span>
                  <input
                    className={inputClass}
                    value={supplierInvoiceNumber}
                    onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                    placeholder={locale === "ar" ? "اختياري" : "Optional"}
                  />
                </label>
                <label className="block min-w-0">
                  <span className={fieldLabelClass}>{tif(locale, "pi.date")}</span>
                  <input
                    type="date"
                    className={inputClass}
                    dir="ltr"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </label>
                <label className="block min-w-0">
                  <span className={fieldLabelClass}>{tif(locale, "pi.due")}</span>
                  <input
                    type="date"
                    className={inputClass}
                    dir="ltr"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </label>
                <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                  <span className={fieldLabelClass}>
                    {tif(locale, "cb.currency")}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["USD", "EGP"] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        className={cn(
                          "am-focus-ring h-[38px] rounded-[var(--am-radius-md)] border text-[12.5px] font-bold tabular-nums",
                          currency === code
                            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
                        )}
                        onClick={() => {
                          setCurrency(code);
                          setCashboxId("");
                          setBankAccountId("");
                        }}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className={sectionClass}>
              <PiSectionTitle
                icon={<Wallet className="size-3.5" aria-hidden />}
              >
                {tif(locale, "pi.payment")}
              </PiSectionTitle>
              <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">
                {locale === "ar"
                  ? "اختَر خانة السداد: آجل، أو سداد المورد نقداً / تحويل بنكي عند ترحيل الفاتورة."
                  : "Pick a settlement slot: on account, or pay the supplier by cash / bank when the invoice is posted."}
              </p>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "credit" as const,
                      label: tif(locale, "pi.payment.credit"),
                      icon: CreditCard,
                    },
                    {
                      id: "cash" as const,
                      label: tif(locale, "pi.payment.cash"),
                      icon: Banknote,
                    },
                    {
                      id: "bank_transfer" as const,
                      label: tif(locale, "pi.payment.bank"),
                      icon: Landmark,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = paymentMethod === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={cn(
                        "am-focus-ring flex min-h-[3.25rem] items-center gap-2 rounded-[var(--am-radius-md)] border px-3 py-2.5 text-start text-[12.5px] font-semibold",
                        active
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
                      )}
                      onClick={() => setPaymentMethod(opt.id)}
                    >
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          active
                            ? "text-[var(--am-blue-700)]"
                            : "text-[var(--am-text-secondary)]",
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 leading-snug">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {paymentMethod === "credit" ? (
                  <div className="min-w-0">
                    <span className={fieldLabelClass}>
                      {locale === "ar" ? "نوع الحساب" : "Account type"}
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        className={cn(
                          "am-focus-ring h-[38px] rounded-[var(--am-radius-md)] border text-[12.5px] font-semibold",
                          creditFunding === "cashbox"
                            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]",
                        )}
                        onClick={() => setCreditFunding("cashbox")}
                      >
                        {tif(locale, "cb.title")}
                      </button>
                      <button
                        type="button"
                        className={cn(
                          "am-focus-ring h-[38px] rounded-[var(--am-radius-md)] border text-[12.5px] font-semibold",
                          creditFunding === "bank"
                            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]",
                        )}
                        onClick={() => setCreditFunding("bank")}
                      >
                        {tif(locale, "bank.title")}
                      </button>
                    </div>
                  </div>
                ) : null}

                <div
                  className={cn(
                    "min-w-0",
                    paymentMethod === "credit" ? "" : "sm:col-span-2",
                  )}
                >
                  <span className={fieldLabelClass}>
                    {tif(locale, "pi.treasury")}
                  </span>
                  {usesBank ? (
                    <EntitySelect
                      quickCreate="bank"
                      quickCreateCurrency={currency === "EGP" ? "EGP" : "USD"}
                      label={tif(locale, "pi.treasury")}
                      value={bankAccountId}
                      onChange={setBankAccountId}
                      options={treasuryBanks.map((account) => ({
                        id: account.id,
                        label:
                          locale === "ar" ? account.nameAr : account.nameEn,
                        secondary: `${account.code} · ${formatMoney(account.balance, account.currency, locale)}`,
                        keywords: `${account.nameEn} ${account.nameAr} ${account.code}`,
                      }))}
                      placeholder="—"
                      searchPlaceholder={to(locale, "po.treasurySearch")}
                      emptyLabel={tif(locale, "pi.treasury.empty")}
                    />
                  ) : (
                    <SearchableEntitySelect
                      label={tif(locale, "pi.treasury")}
                      value={cashboxId}
                      onChange={setCashboxId}
                      options={treasuryCashboxes.map((box) => ({
                        id: box.id,
                        label: locale === "ar" ? box.nameAr : box.nameEn,
                        secondary: `${box.code} · ${formatMoney(box.balance, box.currency, locale)}`,
                        keywords: `${box.nameEn} ${box.nameAr} ${box.code}`,
                      }))}
                      placeholder="—"
                      searchPlaceholder={to(locale, "po.treasurySearch")}
                      emptyLabel={tif(locale, "pi.treasury.empty")}
                      onAdd={() => setCashboxCreateOpen(true)}
                      addAriaLabel={to(locale, "po.treasuryAdd")}
                    />
                  )}
                </div>
              </div>

              {paysNow ? (
                <div className="border-t border-[var(--am-border-default)] pt-3">
                  <SettlementAmountPanel
                    locale={locale}
                    currency={currency}
                    total={draftTotal}
                    mode={settlementMode}
                    onModeChange={setSettlementMode}
                    amount={settlementAmount}
                    onAmountChange={setSettlementAmount}
                  />
                </div>
              ) : null}

              {mode === "direct" ? (
                <label className="block">
                  <span className={fieldLabelClass}>
                    {locale === "ar" ? "ملاحظات" : "Notes"}
                  </span>
                  <textarea
                    className={cn(inputClass, "min-h-[4.25rem] resize-y")}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
              ) : null}
            </div>
          </div>
        ) : null}

        {wizardStep === 3 && mode === "matched" ? (
          <div className={sectionClass}>
            <PiSectionTitle
              icon={<ListOrdered className="size-3.5" aria-hidden />}
            >
              {tif(locale, "pi.match")}
            </PiSectionTitle>
            {invoiceableLines.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                {locale === "ar"
                  ? "لا توجد بنود قابلة للفوترة."
                  : "No invoiceable lines."}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
                <table className="w-full min-w-[28rem] text-start text-[12.5px]">
                  <thead className="am-table-head">
                    <tr>
                      <th className="px-3 py-2.5">{tif(locale, "pi.col.item")}</th>
                      <th className="px-3 py-2.5 text-end">
                        {locale === "ar" ? "مطلوب" : "Ordered"}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {locale === "ar" ? "مستلم" : "Received"}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {locale === "ar" ? "متبقي" : "Remain"}
                      </th>
                      <th className="px-3 py-2.5 text-end">
                        {tif(locale, "pi.col.price")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoiceableLines.map((l) => (
                      <tr
                        key={l.itemId}
                        className="border-t border-[var(--am-border-default)]"
                      >
                        <td className="px-3 py-2.5 font-semibold" dir="ltr">
                          {l.itemCode}
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                          {l.orderedQty}
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                          {l.receivedQty}
                        </td>
                        <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                          {l.remainingInvoiceableQty}
                        </td>
                        <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                          {formatMoney(l.poUnitPrice, currency, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-end text-[13px] font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {tif(locale, "pi.total")}:{" "}
              {formatMoney(draftTotal, currency, locale)}
            </p>
          </div>
        ) : null}

        {wizardStep === 3 && mode === "direct" ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-bold text-[var(--am-text-primary)]">
                {locale === "ar" ? "بنود الفاتورة" : "Invoice lines"}
              </p>
              <button
                type="button"
                className="am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
                onClick={addLine}
              >
                <Plus className="size-3.5" aria-hidden />
                {locale === "ar" ? "إضافة بند" : "Add line"}
              </button>
            </div>

            <div className="space-y-2.5">
              {lines.map((line, index) => {
                const selected = catalogItems.find((i) => i.id === line.itemId);
                const qty = Number(line.quantity);
                const price = Number(line.unitPrice);
                const lineTotal =
                  Number.isFinite(qty) && Number.isFinite(price)
                    ? Math.max(0, qty) * Math.max(0, price)
                    : 0;
                const itemOptions = catalogItems
                  .filter((item) => item.status === "active")
                  .map((item) => ({
                    id: item.id,
                    label: locale === "ar" ? item.nameAr : item.nameEn,
                    secondary: item.itemCode,
                    keywords: [
                      item.itemCode,
                      item.nameEn,
                      item.nameAr,
                      item.manufacturer,
                      item.oemNumber,
                      item.partNumber,
                      item.barcode,
                    ]
                      .filter(Boolean)
                      .join(" "),
                  }));
                return (
                  <div
                    key={`pi-line-${index}`}
                    className="space-y-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3"
                  >
                    <div className="grid gap-2 lg:grid-cols-[minmax(0,1.6fr)_5.5rem_7rem_6.5rem_auto]">
                      <div className="min-w-0">
                        <span className={fieldLabelClass}>
                          {tif(locale, "pi.col.item")}
                        </span>
                        <SearchableEntitySelect
                          label={tif(locale, "pi.col.item")}
                          value={line.itemId}
                          onChange={(id) => {
                            const item = catalogItems.find((i) => i.id === id);
                            updateLine(index, {
                              itemId: id,
                              unitPrice: item
                                ? defaultUnitPrice(item, currency)
                                : line.unitPrice,
                            });
                          }}
                          options={itemOptions}
                          placeholder={to(locale, "po.itemSelectPlaceholder")}
                          searchPlaceholder={to(
                            locale,
                            "po.itemSearchPlaceholder",
                          )}
                          emptyLabel={to(locale, "po.itemEmpty")}
                          onAdd={() => {
                            setItemCreateLineIndex(index);
                            setItemCreateOpen(true);
                          }}
                          addAriaLabel={to(locale, "po.itemAdd")}
                        />
                        {selected ? (
                          <p className="mt-1 truncate text-[11px] text-[var(--am-text-secondary)]">
                            {[
                              selected.manufacturer,
                              selected.partNumber,
                              selected.oemNumber,
                            ]
                              .filter(Boolean)
                              .join(" · ") || selected.itemCode}
                          </p>
                        ) : null}
                      </div>
                      <label className="block min-w-0">
                        <span className={fieldLabelClass}>
                          {tif(locale, "pi.col.qty")}
                        </span>
                        <input
                          className={inputClass}
                          dir="ltr"
                          inputMode="decimal"
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(index, { quantity: e.target.value })
                          }
                        />
                      </label>
                      <label className="block min-w-0">
                        <span className={fieldLabelClass}>
                          {tif(locale, "pi.col.price")}
                        </span>
                        <input
                          className={inputClass}
                          dir="ltr"
                          inputMode="decimal"
                          value={line.unitPrice}
                          onChange={(e) =>
                            updateLine(index, { unitPrice: e.target.value })
                          }
                        />
                      </label>
                      <div className="flex h-[62px] items-end justify-end px-1 pb-2 text-[12.5px] font-semibold tabular-nums" dir="ltr">
                        {formatMoney(lineTotal, currency, locale)}
                      </div>
                      <button
                        type="button"
                        className="am-focus-ring inline-flex size-9 items-center justify-center self-end text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,transparent)]"
                        disabled={lines.length <= 1}
                        aria-label={
                          locale === "ar" ? "حذف البند" : "Remove line"
                        }
                        onClick={() => removeLine(index)}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-end text-[14px] font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {tif(locale, "pi.total")}:{" "}
              {formatMoney(draftTotal, currency, locale)}
            </p>
          </div>
        ) : null}

        {wizardStep === 4 ? (
          <div className="space-y-3">
            <div className={sectionClass}>
              <PiSectionTitle
                icon={<ClipboardList className="size-3.5" aria-hidden />}
              >
                {locale === "ar" ? "المراجعة" : "Review"}
              </PiSectionTitle>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {locale === "ar" ? "المسار" : "Path"}
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-semibold">
                    {tif(
                      locale,
                      mode === "direct" ? "pi.mode.direct" : "pi.mode.matched",
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {tif(locale, "pi.supplier")}
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-semibold">
                    {(() => {
                      const s = suppliers.find((x) => x.id === supplierId);
                      return s
                        ? locale === "ar"
                          ? s.nameAr
                          : s.nameEn
                        : supplierId || "—";
                    })()}
                  </dd>
                </div>
                {mode === "matched" ? (
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {tif(locale, "pi.po")}
                    </dt>
                    <dd className="mt-0.5 font-mono text-[13px] font-semibold" dir="ltr">
                      {getPurchaseOrderById(purchaseOrderId)?.number ||
                        purchaseOrderId ||
                        "—"}
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-[11px] text-[var(--am-text-secondary)]">
                      {tif(locale, "pi.warehouse")}
                    </dt>
                    <dd className="mt-0.5 text-[13px] font-semibold">
                      {(() => {
                        const w = warehouses.find((x) => x.id === warehouseId);
                        return w
                          ? locale === "ar"
                            ? w.nameAr
                            : w.nameEn
                          : warehouseId || "—";
                      })()}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {tif(locale, "pi.payment")}
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-semibold">
                    {tif(
                      locale,
                      paymentMethod === "cash"
                        ? "pi.payment.cash"
                        : paymentMethod === "bank_transfer"
                          ? "pi.payment.bank"
                          : "pi.payment.credit",
                    )}
                  </dd>

                  {paymentMethod === "cash" ||
                  paymentMethod === "bank_transfer" ? (
                    <p className="mt-1 text-[11px] text-[var(--am-text-secondary)]">
                      {locale === "ar"
                        ? "يُنشأ سند سداد المورد تلقائياً عند ترحيل الفاتورة من الخزينة المختارة."
                        : "A supplier payment voucher is created automatically when this invoice is posted from the selected treasury."}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-[var(--am-text-secondary)]">
                      {locale === "ar"
                        ? "الذمة تبقى مفتوحة — استخدم «سداد المورد» من قائمة الإجراءات بعد الترحيل."
                        : "AP stays open — use Pay supplier from the actions column after posting."}
                    </p>
                  )}
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {tif(locale, "pi.treasury")}
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-semibold">
                    {selectedTreasury
                      ? locale === "ar"
                        ? selectedTreasury.nameAr
                        : selectedTreasury.nameEn
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[var(--am-text-secondary)]">
                    {tif(locale, "pi.date")}
                  </dt>
                  <dd className="mt-0.5 text-[13px] font-semibold" dir="ltr">
                    {invoiceDate || "—"}
                  </dd>
                </div>
              </dl>
              {paysNow && draftTotal > 0 ? (
                <SettlementSummary
                  locale={locale}
                  currency={currency}
                  total={draftTotal}
                  paid={reviewSettlement}
                  className="mt-1"
                />
              ) : null}
            </div>

            <div className="rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-4 py-3">
              <p className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tif(locale, "pi.total")}
              </p>
              <p
                className="mt-1 text-[18px] font-bold tabular-nums text-[var(--am-blue-700)]"
                dir="ltr"
              >
                {formatMoney(draftTotal, currency, locale)}
              </p>
              <p className="mt-2 text-[11.5px] text-[var(--am-text-secondary)]">
                {locale === "ar"
                  ? "مسودة فقط — المخزون يزيد بعد إيصال الاستلام."
                  : "Draft only — stock increases after goods receipt."}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <QuickSupplierCreateDialog
        open={supplierCreateOpen}
        onClose={() => setSupplierCreateOpen(false)}
        onCreated={(created) => {
          setSupplierId(created.id);
          setPurchaseOrderId("");
          setSupplierCreateOpen(false);
        }}
      />
      <QuickWarehouseCreateDialog
        open={warehouseCreateOpen}
        onClose={() => setWarehouseCreateOpen(false)}
        onCreated={(created) => {
          setWarehouseId(created.id);
          setWarehouseCreateOpen(false);
        }}
      />
      <QuickCashboxCreateDialog
        open={cashboxCreateOpen}
        onClose={() => setCashboxCreateOpen(false)}
        defaultCurrency={currency}
        onCreated={(created) => {
          setCashboxId(created.id);
          setCashboxCreateOpen(false);
        }}
      />
      <QuickItemCreateDialog
        open={itemCreateOpen}
        onClose={() => setItemCreateOpen(false)}
        defaultCurrency={currency}
        onCreated={(created) => {
          updateLine(itemCreateLineIndex, {
            itemId: created.id,
            unitPrice: defaultUnitPrice(created, currency) || "0",
          });
          setItemCreateOpen(false);
        }}
      />
    </ModalDialog>
  );
}
