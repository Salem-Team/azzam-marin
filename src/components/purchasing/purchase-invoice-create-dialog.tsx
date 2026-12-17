"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Banknote,
  Download,
  CalendarClock,
  ClipboardList,
  CreditCard,
  FilePenLine,
  FilePlus2,
  FileText,
  Info,
  Landmark,
  Link2,
  ListOrdered,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { EntitySelect } from "@/components/forms/entity-select";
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
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { tpi } from "@/i18n/purchase-invoices-hub";
import { rulesRequiringApproval, useApprovalRules } from "@/lib/approvals-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatIsoDate, formatMoneyExact } from "@/lib/format";
import { listGoodsReceipts } from "@/lib/goods-receipts-store";
import { useItems } from "@/lib/items-store";
import {
  getPurchaseInvoiceLinesCsvTemplate,
  importPurchaseInvoiceLinesCsv,
  type PiLinesImportResult,
} from "@/lib/purchase-invoice-lines-csv";
import { buildPurchaseMatchLines } from "@/lib/purchase-invoice-matching";
import { previewPurchaseInvoiceApproval } from "@/lib/purchase-invoices-hub";
import {
  createDirectPurchaseInvoice,
  createPurchaseInvoice,
  PurchaseInvoiceError,
  updateDirectPurchaseInvoiceDraft,
  updatePurchaseInvoiceDraft,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import {
  getPurchaseOrderById,
  usePurchaseOrders,
} from "@/lib/purchase-orders-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { CatalogItem } from "@/types/catalog";
import type {
  DirectPurchaseInvoiceFormValues,
  PurchaseInvoiceRecord,
  PurchasePaymentMethod,
} from "@/types/purchase-invoice";
import type { SupplierRecord } from "@/types/supplier";
import type { WarehouseRecord } from "@/types/warehouse";

type CreateMode = "direct" | "matched";

type LineDraft = { itemId: string; quantity: string; unitPrice: string };

const STEP_ICONS = [Warehouse, FileText, ListOrdered, ClipboardList] as const;
const STEP_LABELS: Record<Locale, readonly string[]> = {
  en: ["Source", "Details", "Lines", "Review"],
  ar: ["المصدر", "التفاصيل", "البنود", "المراجعة"],
};

const FIELD_LABEL =
  "mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]";
const INPUT =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";
const NUM_INPUT = cn(INPUT, "text-end tabular-nums");
const CHOICE_BASE =
  "am-focus-ring rounded-[var(--am-radius-md)] border text-start transition-colors disabled:cursor-not-allowed";
const CHOICE_ON =
  "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_9%,var(--am-surface-raised))] text-[var(--am-blue-700)] shadow-[var(--am-shadow-card)]";
const CHOICE_OFF =
  "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))] disabled:hover:border-[var(--am-border-default)] disabled:opacity-60";
const SEG_ON = "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white";
const SEG_OFF =
  "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]";
const BTN_GHOST =
  "am-focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 text-[12.5px] font-semibold text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)]";
const LINE_ACTION =
  "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12px] font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]";
const BTN_PRIMARY =
  "am-focus-ring inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--am-radius-md)] bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-blue-700))] px-4 text-[12.5px] font-semibold text-white shadow-[var(--am-shadow-card)] hover:brightness-110 disabled:opacity-60";

function FormCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DashboardCard
      title={title}
      headerTone="tab"
      action={action}
      className="h-auto overflow-visible"
      bodyClassName="space-y-3 p-3.5 sm:p-4"
    >
      {children}
    </DashboardCard>
  );
}

function Hint({
  tone = "info",
  icon,
  children,
}: {
  tone?: "info" | "warn" | "danger";
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-[var(--am-radius-md)] border px-3 py-2 text-[11.5px] font-medium leading-snug",
        tone === "warn" &&
          "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_9%,transparent)] text-[color-mix(in_srgb,var(--am-warning-600)_80%,var(--am-text-primary))]",
        tone === "danger" &&
          "border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,transparent)] text-[var(--am-danger-600)]",
        tone === "info" &&
          "border-[color-mix(in_srgb,var(--am-blue-700)_20%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,transparent)] text-[var(--am-text-secondary)]",
      )}
    >
      <span className="mt-px shrink-0 [&_svg]:size-3.5">
        {icon ?? <Info aria-hidden />}
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function SummaryRow({
  label,
  children,
  mono,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="shrink-0 text-[11.5px] text-[var(--am-text-secondary)]">
        {label}
      </dt>
      <dd
        className={cn(
          "min-w-0 truncate text-end text-[12.5px] font-semibold text-[var(--am-text-primary)]",
          mono && "font-mono",
        )}
        dir={mono ? "ltr" : undefined}
      >
        {children}
      </dd>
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

function num(raw: string): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function daysBetween(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null;
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

function linesFromInvoice(inv: PurchaseInvoiceRecord): LineDraft[] {
  return inv.lines.map((l) => ({
    itemId: l.itemId,
    quantity: String(l.quantity),
    unitPrice: String(l.unitPrice),
  }));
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
  /** Edit an existing draft (path, supplier on matched, and PO stay fixed). */
  editInvoice?: PurchaseInvoiceRecord | null;
  onUpdated?: (invoice: PurchaseInvoiceRecord) => void;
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
  editInvoice = null,
  onUpdated,
  externalUpdate = false,
  onAcknowledgeExternal,
  isStaleForSave,
}: PurchaseInvoiceCreateDialogProps) {
  "use no memo";
  const { locale } = useLocale();
  const invoices = usePurchaseInvoices();
  const orders = usePurchaseOrders();
  const cashboxes = useCashboxes();
  const bankAccounts = useBankAccounts();
  const approvalRules = useApprovalRules();
  const liveItems = useItems();
  const liveSuppliers = useSuppliers();
  const liveWarehouses = useWarehouses();
  const catalogItems = liveItems.length > 0 ? liveItems : items;
  const supplierList = liveSuppliers.length > 0 ? liveSuppliers : suppliers;
  const warehouseList = liveWarehouses.length > 0 ? liveWarehouses : warehouses;

  const editing = editInvoice != null;
  const seededPo = initialPoId ? getPurchaseOrderById(initialPoId) : undefined;

  const [mode, setMode] = useState<CreateMode>(
    editInvoice
      ? editInvoice.origin === "direct"
        ? "direct"
        : "matched"
      : initialPoId
        ? "matched"
        : initialMode,
  );
  const [wizardStep, setWizardStep] = useState(
    editInvoice ? 1 : initialPoId ? 2 : 1,
  );
  const [wizardError, setWizardError] = useState("");
  const [supplierId, setSupplierId] = useState(
    editInvoice?.supplierId ?? seededPo?.supplierId ?? "",
  );
  const [purchaseOrderId, setPurchaseOrderId] = useState(
    editInvoice && editInvoice.origin !== "direct"
      ? editInvoice.purchaseOrderId
      : initialPoId,
  );
  const [warehouseId, setWarehouseId] = useState(
    editInvoice?.warehouseId ?? seededPo?.warehouseId ?? "",
  );
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState(
    editInvoice?.supplierInvoiceNumber ?? "",
  );
  const [invoiceDate, setInvoiceDate] = useState(
    editInvoice?.invoiceDate ?? todayIsoDate(),
  );
  const [dueDate, setDueDate] = useState(editInvoice?.dueDate ?? todayIsoDate());
  const [currency, setCurrency] = useState<"USD" | "EGP">(
    (editInvoice?.currency ?? seededPo?.currency) === "USD" ? "USD" : "EGP",
  );
  const [paymentMethod, setPaymentMethod] = useState<PurchasePaymentMethod>(
    editInvoice?.paymentMethod ?? "credit",
  );
  const [creditFunding, setCreditFunding] = useState<"cashbox" | "bank">(
    editInvoice?.bankAccountId ? "bank" : "cashbox",
  );
  const [cashboxId, setCashboxId] = useState(editInvoice?.cashboxId ?? "");
  const [bankAccountId, setBankAccountId] = useState(
    editInvoice?.bankAccountId ?? "",
  );
  /** Cash / bank: amount paid on post. Empty = full total. */
  const [settlementAmount, setSettlementAmount] = useState(
    editInvoice?.settlementAmount != null
      ? String(editInvoice.settlementAmount)
      : "",
  );
  const [settlementMode, setSettlementMode] = useState<SettlementMode>(
    editInvoice?.settlementAmount != null ? "partial" : "full",
  );
  const [notes, setNotes] = useState(editInvoice?.notes ?? "");
  /** Direct lines (create + edit) and matched lines (edit only). */
  const [lines, setLines] = useState<LineDraft[]>(
    editInvoice
      ? linesFromInvoice(editInvoice)
      : [{ itemId: "", quantity: "1", unitPrice: "" }],
  );
  const [submitting, setSubmitting] = useState(false);
  const [supplierCreateOpen, setSupplierCreateOpen] = useState(false);
  const [warehouseCreateOpen, setWarehouseCreateOpen] = useState(false);
  const [cashboxCreateOpen, setCashboxCreateOpen] = useState(false);
  const [itemCreateOpen, setItemCreateOpen] = useState(false);
  const [itemCreateLineIndex, setItemCreateLineIndex] = useState(0);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importReport, setImportReport] = useState<
    PiLinesImportResult | { error: string } | null
  >(null);

  const ar = locale === "ar";
  const editMatched = editing && mode === "matched";

  const activeSuppliers = supplierList.filter(
    (s) =>
      (s.status === "active" || s.id === supplierId) &&
      (s.nameEn?.trim().length ?? 0) >= 3 &&
      (s.code?.trim().length ?? 0) >= 2,
  );
  const activeWarehouses = warehouseList.filter(
    (w) => w.status === "active" || w.id === warehouseId,
  );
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

  const eligiblePos = orders.filter(
    (o) =>
      o.supplierId === supplierId &&
      o.origin !== "direct_invoice" &&
      (o.status === "approved" ||
        o.status === "partially_received" ||
        o.status === "received"),
  );

  // `invoices` is read so reserved quantities refresh when other drafts change.
  void invoices;
  const matchLines = purchaseOrderId
    ? buildPurchaseMatchLines(purchaseOrderId, editInvoice?.id)
    : [];
  const matchByItem = new Map(matchLines.map((l) => [l.itemId, l] as const));
  const invoiceableLines = matchLines.filter((l) => l.remainingInvoiceableQty > 0);

  const filledLines = lines.filter((l) => l.itemId.trim());

  /** Lines that will be saved, whichever path is active. */
  const effectiveLines: LineDraft[] =
    mode === "matched" && !editing
      ? invoiceableLines.map((l) => ({
          itemId: l.itemId,
          quantity: String(l.remainingInvoiceableQty),
          unitPrice: String(l.poUnitPrice),
        }))
      : filledLines;

  const draftTotal = effectiveLines.reduce((sum, l) => {
    const qty = num(l.quantity);
    const price = num(l.unitPrice);
    if (!Number.isFinite(qty) || !Number.isFinite(price)) return sum;
    return sum + Math.max(0, qty) * Math.max(0, price);
  }, 0);
  const totalQty = effectiveLines.reduce((sum, l) => {
    const qty = num(l.quantity);
    return Number.isFinite(qty) ? sum + Math.max(0, qty) : sum;
  }, 0);

  const reviewSettlement = resolveSettlement(
    settlementMode,
    settlementAmount,
    draftTotal,
  );

  void approvalRules;
  const approvalPreview = previewPurchaseInvoiceApproval(
    draftTotal,
    currency,
    invoiceDate,
  );
  const approvalRulesActive =
    rulesRequiringApproval("purchase_invoice_above_threshold", {}).length > 0;
  const dueDays = daysBetween(invoiceDate, dueDate);

  const supplier = supplierList.find((s) => s.id === supplierId);
  const warehouse = warehouseList.find((w) => w.id === warehouseId);
  const po = purchaseOrderId ? getPurchaseOrderById(purchaseOrderId) : undefined;

  function itemLabel(itemId: string): { code: string; name: string } {
    const item = catalogItems.find((i) => i.id === itemId);
    const fromMatch = matchByItem.get(itemId);
    return {
      code: item?.itemCode ?? fromMatch?.itemCode ?? itemId,
      name: item ? (ar ? item.nameAr : item.nameEn) : "",
    };
  }

  function linesError(): string {
    if (mode === "matched" && !editing) {
      return invoiceableLines.length
        ? ""
        : ar
          ? "لا توجد كميات قابلة للفوترة على أمر الشراء."
          : "No invoiceable quantities remain on this purchase order.";
    }
    if (!filledLines.length) {
      return ar ? "أضف صنفًا واحدًا على الأقل." : "Add at least one item.";
    }
    for (const line of filledLines) {
      const qty = num(line.quantity);
      const price = num(line.unitPrice);
      if (!Number.isFinite(qty) || qty <= 0) {
        return ar ? "كمية غير صالحة." : "Invalid quantity.";
      }
      if (!Number.isFinite(price) || price <= 0) {
        return ar ? "سعر غير صالح." : "Invalid unit price.";
      }
      if (editMatched) {
        const max = matchByItem.get(line.itemId)?.remainingInvoiceableQty ?? 0;
        if (qty > max + 1e-9) {
          return purchaseInvoiceErrorMessage(locale, "qty-exceeds-received");
        }
      }
    }
    const ids = filledLines.map((l) => l.itemId);
    if (new Set(ids).size !== ids.length) {
      return ar
        ? "لا يمكن تكرار الصنف في بنود الفاتورة."
        : "Duplicate item lines are not allowed.";
    }
    return "";
  }

  function validateStep(step: number): string {
    if (step === 1) {
      if (!supplierId) return ar ? "اختر المورد." : "Select a supplier.";
      if (mode === "matched" && !purchaseOrderId) {
        return ar ? "اختر أمر الشراء." : "Select a purchase order.";
      }
      if (mode === "direct" && !warehouseId) {
        return ar ? "اختر المخزن." : "Select a warehouse.";
      }
    }
    if (step === 2) {
      if (!invoiceDate || !dueDate) {
        return ar
          ? "تاريخ الفاتورة وتاريخ الاستحقاق مطلوبان."
          : "Invoice date and due date are required.";
      }
      if (dueDays != null && dueDays < 0) return tpi(locale, "pih.f.dueBefore");
      if (!usesBank && !cashboxId) return tif(locale, "pi.err.treasury-required");
      if (usesBank && !bankAccountId) return tif(locale, "pi.err.treasury-required");
      if (paysNow && settlementMode === "partial") {
        const amount = num(settlementAmount);
        if (!settlementAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
          return tif(locale, "pi.err.invalid-settlement-amount");
        }
        if (mode === "matched" && !editing && amount > draftTotal + 0.009) {
          return tif(locale, "pi.err.settlement-exceeds-total");
        }
      }
    }
    if (step === 3 || step === 4) {
      const err = linesError();
      if (err) return err;
      if (
        paysNow &&
        settlementMode === "partial" &&
        num(settlementAmount) > draftTotal + 0.009
      ) {
        return tif(locale, "pi.err.settlement-exceeds-total");
      }
    }
    return "";
  }

  function validateAll(): { step: number; error: string } | null {
    for (const step of [1, 2, 3, 4]) {
      const error = validateStep(step);
      if (error) return { step, error };
    }
    return null;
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

  async function importLinesFile(file: File) {
    if (!/\.csv$/i.test(file.name)) {
      setImportReport({ error: tpi(locale, "pih.f.import.badFile") });
      return;
    }
    const result = importPurchaseInvoiceLinesCsv(await file.text(), catalogItems, lines);
    if (result.missingColumns.length) {
      setImportReport({
        error: tpi(locale, "pih.f.import.missing", { cols: result.missingColumns.join(", ") }),
      });
      return;
    }
    if (result.lines.length) setLines(result.lines);
    setImportReport(result);
  }

  function removeLine(index: number) {
    setLines((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, i) => i !== index),
    );
  }

  function treasuryValues() {
    return {
      paymentMethod,
      cashboxId: usesBank ? "" : cashboxId,
      bankAccountId: usesBank ? bankAccountId : "",
      settlementAmount:
        paysNow && settlementMode === "partial" ? settlementAmount : "",
    };
  }

  function submit() {
    if (submitting) return;
    const invalid = validateAll();
    if (invalid) {
      setWizardStep(invalid.step);
      setWizardError(invalid.error);
      return;
    }
    if (isStaleForSave?.()) {
      setWizardError(
        ar
          ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
          : "This data was updated in another tab. Review before continuing.",
      );
      return;
    }
    setSubmitting(true);
    try {
      const grIds = (poId: string) =>
        listGoodsReceipts()
          .filter((g) => g.purchaseOrderId === poId)
          .map((g) => g.id);
      if (mode === "direct") {
        const values: DirectPurchaseInvoiceFormValues = {
          supplierId,
          warehouseId,
          supplierInvoiceNumber,
          invoiceDate,
          dueDate,
          currency,
          notes,
          ...treasuryValues(),
          lines: filledLines,
        };
        if (editInvoice) {
          onUpdated?.(updateDirectPurchaseInvoiceDraft(editInvoice.id, values));
        } else {
          onCreated(createDirectPurchaseInvoice(values));
        }
      } else {
        const order = getPurchaseOrderById(purchaseOrderId);
        if (!order) throw new PurchaseInvoiceError("unknown-po");
        const values = {
          supplierId,
          purchaseOrderId,
          goodsReceiptIds: grIds(order.id),
          supplierInvoiceNumber,
          invoiceDate,
          dueDate,
          currency,
          notes,
          ...treasuryValues(),
          lines: effectiveLines,
        };
        if (editInvoice) {
          onUpdated?.(updatePurchaseInvoiceDraft(editInvoice.id, values));
        } else {
          onCreated(createPurchaseInvoice(values));
        }
      }
      onClose();
    } catch (e) {
      setWizardError(
        e instanceof PurchaseInvoiceError
          ? purchaseInvoiceErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const stepLabels = STEP_LABELS[locale];
  const totalLabel = formatMoneyExact(draftTotal, currency, locale);
  const paymentLabel = tif(
    locale,
    paymentMethod === "cash"
      ? "pi.payment.cash"
      : paymentMethod === "bank_transfer"
        ? "pi.payment.bank"
        : "pi.payment.credit",
  );

  const itemOptions = catalogItems
    .filter((item) => item.status === "active")
    .map((item) => ({
      id: item.id,
      label: ar ? item.nameAr : item.nameEn,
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

  /* ───────────────────────── Steps ───────────────────────── */

  const pathOptions = [
    {
      id: "direct" as const,
      icon: FileText,
      label: tpi(locale, "pih.f.direct"),
      hint: tpi(locale, "pih.f.directHint"),
    },
    {
      id: "matched" as const,
      icon: Link2,
      label: tpi(locale, "pih.f.matched"),
      hint: tpi(locale, "pih.f.matchedHint"),
    },
  ];

  const stepSource = (
    <div className="space-y-4">
      <FormCard title={tpi(locale, "pih.f.path")}>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {pathOptions.map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                disabled={editing && !active}
                className={cn(
                  CHOICE_BASE,
                  "flex items-start gap-3 px-3.5 py-3",
                  active ? CHOICE_ON : CHOICE_OFF,
                )}
                onClick={() => {
                  if (editing || active) return;
                  setMode(opt.id);
                  setPurchaseOrderId("");
                  setWizardError("");
                }}
              >
                <span
                  className={cn(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--am-radius-md)]",
                    active
                      ? "bg-[linear-gradient(135deg,var(--am-navy-900),var(--am-blue-700))] text-white"
                      : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-[var(--am-text-primary)]">
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--am-text-secondary)]">
                    {opt.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {editing ? (
          <Hint icon={<Lock aria-hidden />}>{tpi(locale, "pih.f.pathLocked")}</Hint>
        ) : null}
      </FormCard>

      <FormCard
        title={tpi(
          locale,
          mode === "direct" ? "pih.f.parties" : "pih.f.partiesPo",
        )}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <span className={FIELD_LABEL}>{tif(locale, "pi.supplier")} *</span>
            <SearchableEntitySelect
              label={tif(locale, "pi.supplier")}
              required
              disabled={editMatched}
              value={supplierId}
              onChange={(id) => {
                setSupplierId(id);
                setPurchaseOrderId("");
                const s = activeSuppliers.find((x) => x.id === id);
                if (!editing && s?.bank?.currency === "USD") setCurrency("USD");
              }}
              options={activeSuppliers.map((s) => ({
                id: s.id,
                label: ar ? s.nameAr : s.nameEn,
                secondary: s.code,
                keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
              }))}
              placeholder="—"
              searchPlaceholder={to(locale, "po.supplierSearch")}
              emptyLabel={to(locale, "po.supplierEmpty")}
              onAdd={editMatched ? undefined : () => setSupplierCreateOpen(true)}
              addAriaLabel={to(locale, "po.supplierAdd")}
            />
          </div>
          {mode === "direct" ? (
            <div className="min-w-0">
              <span className={FIELD_LABEL}>{tif(locale, "pi.warehouse")} *</span>
              <SearchableEntitySelect
                label={tif(locale, "pi.warehouse")}
                required
                value={warehouseId}
                onChange={setWarehouseId}
                options={activeWarehouses.map((w) => ({
                  id: w.id,
                  label: ar ? w.nameAr : w.nameEn,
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
            <div className="min-w-0">
              <span className={FIELD_LABEL}>{tif(locale, "pi.po")} *</span>
              <SearchableEntitySelect
                label={tif(locale, "pi.po")}
                required
                disabled={!supplierId || editMatched}
                value={purchaseOrderId}
                onChange={(id) => {
                  setPurchaseOrderId(id);
                  const order = getPurchaseOrderById(id);
                  if (order) setCurrency(order.currency === "USD" ? "USD" : "EGP");
                }}
                options={(editMatched && po ? [po] : eligiblePos).map((o) => ({
                  id: o.id,
                  label: o.number,
                  secondary: `${o.currency} · ${formatIsoDate(o.orderDate, locale)}`,
                  keywords: `${o.number} ${o.referenceNumber ?? ""}`,
                }))}
                placeholder="—"
                searchPlaceholder={ar ? "بحث في أوامر الشراء…" : "Search purchase orders…"}
                emptyLabel={ar ? "لا توجد أوامر مؤهلة" : "No eligible orders"}
              />
            </div>
          )}
        </div>
        {editMatched ? (
          <Hint icon={<Lock aria-hidden />}>{tpi(locale, "pih.f.lockedSupplier")}</Hint>
        ) : null}
        {mode === "matched" && po && !editing ? (
          <div className="grid grid-cols-3 gap-2">
            {[
              {
                label: tpi(locale, "pih.f.ordered"),
                value: matchLines.reduce((s, l) => s + l.orderedQty, 0),
              },
              {
                label: tpi(locale, "pih.f.received"),
                value: matchLines.reduce((s, l) => s + l.receivedQty, 0),
              },
              {
                label: tpi(locale, "pih.f.billable"),
                value: invoiceableLines.reduce(
                  (s, l) => s + l.remainingInvoiceableQty,
                  0,
                ),
              },
            ].map((stat, i) => (
              <div
                key={stat.label}
                className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2"
              >
                <p className="truncate text-[11px] text-[var(--am-text-secondary)]">
                  {stat.label}
                </p>
                <p
                  className={cn(
                    "mt-0.5 text-[16px] font-bold tabular-nums",
                    i === 2 ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-primary)]",
                  )}
                  dir="ltr"
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </FormCard>
    </div>
  );

  const paymentOptions = [
    { id: "credit" as const, label: tif(locale, "pi.payment.credit"), icon: CreditCard },
    { id: "cash" as const, label: tif(locale, "pi.payment.cash"), icon: Banknote },
    { id: "bank_transfer" as const, label: tif(locale, "pi.payment.bank"), icon: Landmark },
  ];

  const stepDetails = (
    <div className="space-y-4">
      <FormCard title={tpi(locale, "pih.f.document")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block min-w-0 sm:col-span-2">
            <span className={FIELD_LABEL}>{tif(locale, "pi.supplierInv")}</span>
            <input
              className={INPUT}
              dir="ltr"
              value={supplierInvoiceNumber}
              onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
              placeholder={tpi(locale, "pih.f.optional")}
            />
          </label>
          <div className="min-w-0 sm:col-span-2">
            <span className={FIELD_LABEL}>{tif(locale, "cb.currency")}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(["USD", "EGP"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={currency === code}
                  disabled={mode === "matched"}
                  className={cn(
                    "am-focus-ring h-[38px] rounded-[var(--am-radius-md)] border text-[12.5px] font-bold tabular-nums disabled:cursor-not-allowed disabled:opacity-70",
                    currency === code ? SEG_ON : SEG_OFF,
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
          <label className="block min-w-0 sm:col-span-1 lg:col-span-2">
            <span className={FIELD_LABEL}>{tif(locale, "pi.date")} *</span>
            <input
              type="date"
              className={INPUT}
              dir="ltr"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
            />
          </label>
          <label className="block min-w-0 sm:col-span-1 lg:col-span-2">
            <span className={FIELD_LABEL}>{tif(locale, "pi.due")} *</span>
            <input
              type="date"
              className={INPUT}
              dir="ltr"
              min={invoiceDate || undefined}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
        </div>
        {dueDays != null ? (
          dueDays < 0 ? (
            <Hint tone="danger" icon={<AlertTriangle aria-hidden />}>
              {tpi(locale, "pih.f.dueBefore")}
            </Hint>
          ) : (
            <Hint icon={<CalendarClock aria-hidden />}>
              {tpi(locale, "pih.f.dueAfter", { n: dueDays })}
            </Hint>
          )
        ) : null}
      </FormCard>

      <FormCard title={tpi(locale, "pih.f.payment")}>
        <div className="grid gap-2 sm:grid-cols-3">
          {paymentOptions.map((opt) => {
            const Icon = opt.icon;
            const active = paymentMethod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                className={cn(
                  CHOICE_BASE,
                  "flex min-h-[3.25rem] items-center gap-2.5 px-3 py-2.5 text-[12.5px] font-semibold",
                  active ? CHOICE_ON : CHOICE_OFF,
                )}
                onClick={() => setPaymentMethod(opt.id)}
              >
                <Icon
                  className={cn(
                    "size-4 shrink-0",
                    active ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-secondary)]",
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
              <span className={FIELD_LABEL}>{ar ? "نوع الحساب" : "Account type"}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["cashbox", tif(locale, "cb.title")],
                    ["bank", tif(locale, "bank.title")],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={creditFunding === id}
                    className={cn(
                      "am-focus-ring h-[38px] rounded-[var(--am-radius-md)] border text-[12.5px] font-semibold",
                      creditFunding === id ? SEG_ON : SEG_OFF,
                    )}
                    onClick={() => setCreditFunding(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className={cn("min-w-0", paymentMethod === "credit" ? "" : "sm:col-span-2")}>
            <span className={FIELD_LABEL}>{tif(locale, "pi.treasury")} *</span>
            {usesBank ? (
              <EntitySelect
                quickCreate="bank"
                quickCreateCurrency={currency}
                label={tif(locale, "pi.treasury")}
                value={bankAccountId}
                onChange={setBankAccountId}
                options={treasuryBanks.map((account) => ({
                  id: account.id,
                  label: ar ? account.nameAr : account.nameEn,
                  secondary: `${account.code} · ${formatMoneyExact(account.balance, account.currency, locale)}`,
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
                  label: ar ? box.nameAr : box.nameEn,
                  secondary: `${box.code} · ${formatMoneyExact(box.balance, box.currency, locale)}`,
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
        ) : (
          <Hint>
            {ar
              ? "الذمة تبقى مفتوحة بعد الترحيل — يتم السداد لاحقًا من «سداد المورد»."
              : "AP stays open after posting — pay later with Pay supplier."}
          </Hint>
        )}

        <label className="block">
          <span className={FIELD_LABEL}>{tpi(locale, "pih.f.notes")}</span>
          <textarea
            className={cn(INPUT, "min-h-[4.25rem] resize-y")}
            value={notes}
            placeholder={tpi(locale, "pih.f.optional")}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
      </FormCard>
    </div>
  );

  const linesFooter = (
    <div className="flex items-center justify-between gap-3 border-t border-[var(--am-border-default)] pt-3">
      <span className="text-[12px] text-[var(--am-text-secondary)]">
        {tpi(locale, "pih.f.linesCount", { n: effectiveLines.length })}
        {" · "}
        {tpi(locale, "pih.f.qty")}{" "}
        <span dir="ltr" className="tabular-nums">
          {totalQty}
        </span>
      </span>
      <span className="text-[15px] font-bold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
        {totalLabel}
      </span>
    </div>
  );

  const directLines = (
    <FormCard
      title={tpi(locale, "pih.f.lines")}
      action={
        <div className="flex items-center gap-1.5">
          <input
            ref={importInputRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void importLinesFile(file);
            }}
          />
          <button
            type="button"
            className={LINE_ACTION}
            aria-label={tpi(locale, "pih.importTemplate")}
            title={tpi(locale, "pih.importTemplate")}
            onClick={() =>
              downloadCsvFile(getPurchaseInvoiceLinesCsvTemplate(), "purchase-invoice-lines-template.csv")
            }
          >
            <Download className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            className={LINE_ACTION}
            aria-label={tpi(locale, "pih.f.importLines")}
            onClick={() => importInputRef.current?.click()}
          >
            <Upload className="size-3.5" aria-hidden />
            <span className="max-sm:sr-only">{tpi(locale, "pih.f.importLines")}</span>
          </button>
          <button type="button" className={LINE_ACTION} onClick={addLine}>
            <Plus className="size-3.5" aria-hidden />
            {tpi(locale, "pih.f.addLine")}
          </button>
        </div>
      }
    >
      {importReport ? (
        <div
          role="status"
          className={cn(
            "rounded-[var(--am-radius-md)] border px-3 py-2 text-[12.5px]",
            "error" in importReport || importReport.skipped.length
              ? "border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]"
              : "border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
          )}
        >
          {"error" in importReport ? (
            <p>{importReport.error}</p>
          ) : (
            <>
              <p className="font-semibold">
                {tpi(locale, "pih.f.import.done", {
                  rows: importReport.importedRows,
                  lines: importReport.lines.length,
                })}
              </p>
              {importReport.merged.length ? (
                <p className="text-[var(--am-text-secondary)]">
                  {tpi(locale, "pih.f.import.merged", { n: importReport.merged.length })}{" "}
                  <span dir="ltr">{importReport.merged.map((m) => m.partNumber).join(", ")}</span>
                </p>
              ) : null}
              {importReport.skipped.length ? (
                <details className="mt-1">
                  <summary className="cursor-pointer font-semibold">
                    {tpi(locale, "pih.f.import.skipped", { n: importReport.skipped.length })}
                  </summary>
                  <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
                    {importReport.skipped.map((s) => (
                      <li key={s.line}>
                        {tpi(locale, "pih.f.import.line", { n: s.line })} ·{" "}
                        <span dir="ltr">{s.partNumber || "—"}</span> ·{" "}
                        {tpi(locale, `pih.f.import.${s.reason}`)}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      <div className="hidden grid-cols-[1.5rem_minmax(0,1fr)_4.75rem_6.5rem_6.75rem_2rem] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-secondary)] lg:grid">
        <span>#</span>
        <span>{tif(locale, "pi.col.item")}</span>
        <span className="text-end">{tif(locale, "pi.col.qty")}</span>
        <span className="text-end">{tif(locale, "pi.col.price")}</span>
        <span className="text-end">{tpi(locale, "pih.f.lineTotal")}</span>
        <span />
      </div>
      <div className="space-y-2">
        {lines.map((line, index) => {
          const selected = catalogItems.find((i) => i.id === line.itemId);
          const qty = num(line.quantity);
          const price = num(line.unitPrice);
          const lineTotal =
            Number.isFinite(qty) && Number.isFinite(price)
              ? Math.max(0, qty) * Math.max(0, price)
              : 0;
          return (
            <div
              key={`pi-line-${index}`}
              className="grid grid-cols-2 items-start gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2.5 lg:grid-cols-[1.5rem_minmax(0,1fr)_4.75rem_6.5rem_6.75rem_2rem] lg:items-center lg:border-transparent lg:bg-transparent lg:p-1 lg:odd:bg-[var(--am-surface-page)]"
            >
              <span className="hidden size-7 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-bold text-[var(--am-blue-700)] lg:inline-flex">
                {index + 1}
              </span>
              <div className="col-span-2 min-w-0 lg:col-span-1">
                <span className={cn(FIELD_LABEL, "lg:sr-only")}>
                  {tif(locale, "pi.col.item")}
                </span>
                <SearchableEntitySelect
                  label={tif(locale, "pi.col.item")}
                  value={line.itemId}
                  onChange={(id) => {
                    const item = catalogItems.find((i) => i.id === id);
                    updateLine(index, {
                      itemId: id,
                      unitPrice: item ? defaultUnitPrice(item, currency) : line.unitPrice,
                    });
                  }}
                  options={itemOptions}
                  scannable
                  placeholder={to(locale, "po.itemSelectPlaceholder")}
                  searchPlaceholder={to(locale, "po.itemSearchPlaceholder")}
                  emptyLabel={to(locale, "po.itemEmpty")}
                  onAdd={() => {
                    setItemCreateLineIndex(index);
                    setItemCreateOpen(true);
                  }}
                  addAriaLabel={to(locale, "po.itemAdd")}
                />
                {selected ? (
                  <p className="mt-1 truncate text-[11px] text-[var(--am-text-secondary)]" dir="ltr">
                    {[selected.itemCode, selected.manufacturer, selected.partNumber]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </div>
              <label className="block min-w-0">
                <span className={cn(FIELD_LABEL, "lg:sr-only")}>{tif(locale, "pi.col.qty")}</span>
                <input
                  className={NUM_INPUT}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(e) => updateLine(index, { quantity: e.target.value })}
                />
              </label>
              <label className="block min-w-0">
                <span className={cn(FIELD_LABEL, "lg:sr-only")}>{tif(locale, "pi.col.price")}</span>
                <input
                  className={NUM_INPUT}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(index, { unitPrice: e.target.value })}
                />
              </label>
              <div className="flex items-center justify-between gap-2 lg:block">
                <span className="text-[11.5px] text-[var(--am-text-secondary)] lg:hidden">
                  {tpi(locale, "pih.f.lineTotal")}
                </span>
                <span className="block text-end text-[13px] font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatMoneyExact(lineTotal, currency, locale)}
                </span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--am-radius-md)] text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,transparent)] disabled:opacity-35"
                  disabled={lines.length <= 1}
                  aria-label={tpi(locale, "pih.f.removeLine")}
                  title={tpi(locale, "pih.f.removeLine")}
                  onClick={() => removeLine(index)}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {linesFooter}
    </FormCard>
  );

  const matchedCreateLines = (
    <FormCard title={tif(locale, "pi.match")}>
      {invoiceableLines.length === 0 ? (
        <p className="py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
          {ar ? "لا توجد بنود قابلة للفوترة." : "No invoiceable lines."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
          <table className="w-full min-w-[30rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2.5 text-start">{tif(locale, "pi.col.item")}</th>
                <th className="px-3 py-2.5 text-end">{tpi(locale, "pih.f.ordered")}</th>
                <th className="px-3 py-2.5 text-end">{tpi(locale, "pih.f.received")}</th>
                <th className="px-3 py-2.5 text-end">{tpi(locale, "pih.f.billable")}</th>
                <th className="px-3 py-2.5 text-end">{tif(locale, "pi.col.price")}</th>
                <th className="px-3 py-2.5 text-end">{tpi(locale, "pih.f.lineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              {invoiceableLines.map((l) => (
                <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                  <td className="px-3 py-2.5">
                    <span className="font-mono font-semibold" dir="ltr">{l.itemCode}</span>
                    <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">
                      {itemLabel(l.itemId).name}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">{l.orderedQty}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">{l.receivedQty}</td>
                  <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                    {l.remainingInvoiceableQty}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {formatMoneyExact(l.poUnitPrice, currency, locale)}
                  </td>
                  <td className="px-3 py-2.5 text-end font-semibold tabular-nums" dir="ltr">
                    {formatMoneyExact(l.remainingInvoiceableQty * l.poUnitPrice, currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {linesFooter}
    </FormCard>
  );

  const matchedEditLines = (
    <FormCard title={tpi(locale, "pih.f.lines")}>
      <div className="space-y-2">
        {lines.map((line, index) => {
          const ml = matchByItem.get(line.itemId);
          const max = ml?.remainingInvoiceableQty ?? 0;
          const label = itemLabel(line.itemId);
          const qty = num(line.quantity);
          const over = Number.isFinite(qty) && qty > max + 1e-9;
          const lineTotal =
            Number.isFinite(qty) && Number.isFinite(num(line.unitPrice))
              ? Math.max(0, qty) * Math.max(0, num(line.unitPrice))
              : 0;
          return (
            <div
              key={line.itemId}
              className="grid grid-cols-2 items-end gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2.5 sm:grid-cols-[minmax(0,1fr)_6rem_7rem_7.5rem]"
            >
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <p className="font-mono text-[12.5px] font-semibold" dir="ltr">{label.code}</p>
                <p className="truncate text-[11px] text-[var(--am-text-secondary)]">
                  {label.name}
                  {ml ? ` · ${tpi(locale, "pih.f.received")} ${ml.receivedQty}` : ""}
                </p>
              </div>
              <label className="block min-w-0">
                <span className={FIELD_LABEL}>
                  {tif(locale, "pi.col.qty")}{" "}
                  <span className="font-normal">({tpi(locale, "pih.f.maxQty", { n: max })})</span>
                </span>
                <input
                  className={cn(NUM_INPUT, over && "border-[var(--am-danger-600)]")}
                  dir="ltr"
                  inputMode="decimal"
                  aria-invalid={over || undefined}
                  value={line.quantity}
                  onChange={(e) => updateLine(index, { quantity: e.target.value })}
                />
              </label>
              <label className="block min-w-0">
                <span className={FIELD_LABEL}>{tif(locale, "pi.col.price")}</span>
                <input
                  className={NUM_INPUT}
                  dir="ltr"
                  inputMode="decimal"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(index, { unitPrice: e.target.value })}
                />
              </label>
              <p className="col-span-2 pb-2 text-end text-[13px] font-semibold tabular-nums sm:col-span-1" dir="ltr">
                {formatMoneyExact(lineTotal, currency, locale)}
              </p>
            </div>
          );
        })}
      </div>
      {linesFooter}
    </FormCard>
  );

  const stepLines =
    mode === "direct" ? directLines : editing ? matchedEditLines : matchedCreateLines;

  const stepReview = (
    <div className="space-y-4">
      <FormCard title={tpi(locale, "pih.f.review")}>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [
              tpi(locale, "pih.f.path"),
              tpi(locale, mode === "direct" ? "pih.f.direct" : "pih.f.matched"),
            ],
            [tif(locale, "pi.supplier"), supplier ? (ar ? supplier.nameAr : supplier.nameEn) : "—"],
            mode === "matched"
              ? [tif(locale, "pi.po"), po?.number ?? "—"]
              : [tif(locale, "pi.warehouse"), warehouse ? (ar ? warehouse.nameAr : warehouse.nameEn) : "—"],
            [tif(locale, "pi.supplierInv"), supplierInvoiceNumber || "—"],
            [tif(locale, "pi.date"), invoiceDate ? formatIsoDate(invoiceDate, locale) : "—"],
            [tif(locale, "pi.due"), dueDate ? formatIsoDate(dueDate, locale) : "—"],
            [tif(locale, "pi.payment"), paymentLabel],
            [
              tif(locale, "pi.treasury"),
              selectedTreasury ? (ar ? selectedTreasury.nameAr : selectedTreasury.nameEn) : "—",
            ],
            [tif(locale, "cb.currency"), currency],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[11px] text-[var(--am-text-secondary)]">{label}</dt>
              <dd className="mt-0.5 truncate text-[13px] font-semibold text-[var(--am-text-primary)]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        {notes.trim() ? (
          <p className="rounded-[var(--am-radius-md)] bg-[var(--am-surface-page)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
            {notes}
          </p>
        ) : null}
      </FormCard>

      <FormCard title={tpi(locale, "pih.f.lines")}>
        <div className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
          <table className="w-full min-w-[26rem] text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2 text-start">{tif(locale, "pi.col.item")}</th>
                <th className="px-3 py-2 text-end">{tif(locale, "pi.col.qty")}</th>
                <th className="px-3 py-2 text-end">{tif(locale, "pi.col.price")}</th>
                <th className="px-3 py-2 text-end">{tpi(locale, "pih.f.lineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              {effectiveLines.map((l) => {
                const label = itemLabel(l.itemId);
                const qty = Math.max(0, num(l.quantity) || 0);
                const price = Math.max(0, num(l.unitPrice) || 0);
                return (
                  <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                    <td className="max-w-0 px-3 py-2">
                      <span className="font-mono font-semibold" dir="ltr">{label.code}</span>
                      <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">
                        {label.name}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums" dir="ltr">{qty}</td>
                    <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                      {formatMoneyExact(price, currency, locale)}
                    </td>
                    <td className="px-3 py-2 text-end font-semibold tabular-nums" dir="ltr">
                      {formatMoneyExact(qty * price, currency, locale)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {linesFooter}
      </FormCard>
    </div>
  );

  /* ───────────────────────── Summary aside ───────────────────────── */

  const summary = (
    <aside className="space-y-3 lg:sticky lg:top-0">
      <div className="relative overflow-hidden rounded-[12px] bg-[linear-gradient(135deg,var(--am-navy-950,#031f43)_0%,var(--am-navy-900)_55%,var(--am-blue-700)_140%)] px-4 py-4 text-white shadow-[var(--am-shadow-card)]">
        <span aria-hidden className="pointer-events-none absolute -end-8 -top-10 size-28 rounded-full border border-white/10" />
        <span aria-hidden className="pointer-events-none absolute -end-2 -bottom-14 size-32 rounded-full border border-white/10" />
        <p className="relative text-[11.5px] font-medium text-white/75">{tpi(locale, "pih.f.total")}</p>
        <p className="relative mt-1 text-[22px] font-bold leading-tight tabular-nums" dir="ltr">
          {totalLabel}
        </p>
        <div className="relative mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3 text-[11.5px]">
          <div>
            <p className="text-white/70">{tpi(locale, "pih.f.items")}</p>
            <p className="mt-0.5 text-[14px] font-bold tabular-nums" dir="ltr">{effectiveLines.length}</p>
          </div>
          <div>
            <p className="text-white/70">{tpi(locale, "pih.f.qty")}</p>
            <p className="mt-0.5 text-[14px] font-bold tabular-nums" dir="ltr">{totalQty}</p>
          </div>
        </div>
      </div>

      {approvalPreview.required ? (
        <Hint tone="warn" icon={<ShieldCheck aria-hidden />}>
          {tpi(locale, "pih.f.approvalHint")}
        </Hint>
      ) : approvalPreview.amountEgp == null && approvalRulesActive && draftTotal > 0 ? (
        <Hint icon={<ShieldCheck aria-hidden />}>{tpi(locale, "pih.f.fxMissing")}</Hint>
      ) : null}

      <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-2.5 shadow-[var(--am-shadow-card)]">
        <h3 className="border-b border-[var(--am-border-default)] pb-2 text-[12.5px] font-bold text-[var(--am-text-primary)]">
          {tpi(locale, "pih.f.summary")}
        </h3>
        <dl className="divide-y divide-[var(--am-border-default)]">
          <SummaryRow label={tpi(locale, "pih.f.path")}>
            {tpi(locale, mode === "direct" ? "pih.f.direct" : "pih.f.matched")}
          </SummaryRow>
          <SummaryRow label={tif(locale, "pi.supplier")}>
            {supplier ? (ar ? supplier.nameAr : supplier.nameEn) : "—"}
          </SummaryRow>
          {mode === "matched" ? (
            <SummaryRow label={tif(locale, "pi.po")} mono>
              {po?.number ?? "—"}
            </SummaryRow>
          ) : (
            <SummaryRow label={tif(locale, "pi.warehouse")}>
              {warehouse ? (ar ? warehouse.nameAr : warehouse.nameEn) : "—"}
            </SummaryRow>
          )}
          <SummaryRow label={tif(locale, "pi.due")}>
            {dueDate ? formatIsoDate(dueDate, locale) : "—"}
          </SummaryRow>
          <SummaryRow label={tif(locale, "pi.payment")}>{paymentLabel}</SummaryRow>
        </dl>
      </section>

      {paysNow && draftTotal > 0 ? (
        <SettlementSummary
          locale={locale}
          currency={currency}
          total={draftTotal}
          paid={reviewSettlement}
        />
      ) : null}

      <Hint>{tpi(locale, "pih.f.draftNote")}</Hint>
    </aside>
  );

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      variant="brand"
      size="2xl"
      icon={
        editing ? (
          <FilePenLine className="size-5" aria-hidden />
        ) : (
          <FilePlus2 className="size-5" aria-hidden />
        )
      }
      title={
        editInvoice
          ? tpi(locale, "pih.f.editTitle", { number: editInvoice.number })
          : tpi(locale, "pih.f.createTitle")
      }
      subtitle={`${tpi(locale, "pih.f.step", { n: wizardStep })} · ${stepLabels[wizardStep - 1]}`}
      bodyClassName="bg-[var(--am-surface-page)]"
      footer={
        <div className="flex w-full flex-col gap-2.5">
          {wizardError ? (
            <p
              role="alert"
              className="flex w-full items-start gap-2 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,transparent)] px-3 py-2 text-start text-[12.5px] font-medium text-[var(--am-danger-600)]"
            >
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {wizardError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className={BTN_GHOST} onClick={onClose}>
              {tpi(locale, "pih.f.cancel")}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="hidden rounded-full bg-[var(--am-blue-100)] px-3 py-1 text-[12.5px] font-bold tabular-nums text-[var(--am-blue-700)] sm:inline-flex lg:hidden"
                dir="ltr"
              >
                {totalLabel}
              </span>
              {wizardStep > 1 ? (
                <button
                  type="button"
                  className={BTN_GHOST}
                  onClick={() => {
                    setWizardError("");
                    setWizardStep((s) => Math.max(1, s - 1));
                  }}
                >
                  {tpi(locale, "pih.f.back")}
                </button>
              ) : null}
              {editing && wizardStep < 4 ? (
                <button type="button" className={BTN_GHOST} onClick={goNext}>
                  {tpi(locale, "pih.f.next")}
                </button>
              ) : null}
              {editing || wizardStep === 4 ? (
                <button
                  type="button"
                  className={BTN_PRIMARY}
                  disabled={submitting}
                  onClick={submit}
                >
                  {submitting
                    ? tpi(locale, "pih.f.saving")
                    : tpi(locale, editing ? "pih.f.save" : "pih.f.create")}
                </button>
              ) : (
                <button type="button" className={BTN_PRIMARY} onClick={goNext}>
                  {tpi(locale, "pih.f.next")}
                </button>
              )}
            </div>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
        <div className="min-w-0 space-y-4">
          <WizardStepper
            steps={STEP_ICONS.map((icon, i) => ({
              id: i + 1,
              icon,
              label: stepLabels[i]!,
            }))}
            current={wizardStep}
            progressLabel={tpi(locale, "pih.f.step", { n: wizardStep })}
            allowForward={editing}
            onStepSelect={(id) => {
              if (editing || id < wizardStep) {
                setWizardError("");
                setWizardStep(id);
              }
            }}
          />

          {externalUpdate ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[12.5px]"
            >
              <span className="min-w-0 flex-1 text-[var(--am-text-secondary)]">
                {ar
                  ? "تم تحديث هذه البيانات من نافذة أخرى. راجع البيانات قبل المتابعة."
                  : "This data was updated in another tab. Review before continuing."}
              </span>
              {onAcknowledgeExternal ? (
                <button
                  type="button"
                  className="am-focus-ring shrink-0 rounded-[var(--am-radius-md)] px-2.5 py-1 text-[12px] font-semibold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_10%,transparent)]"
                  onClick={onAcknowledgeExternal}
                >
                  {ar ? "حسناً" : "Got it"}
                </button>
              ) : null}
            </div>
          ) : null}

          {wizardStep === 1 ? stepSource : null}
          {wizardStep === 2 ? stepDetails : null}
          {wizardStep === 3 ? stepLines : null}
          {wizardStep === 4 ? stepReview : null}
        </div>
        {summary}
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
