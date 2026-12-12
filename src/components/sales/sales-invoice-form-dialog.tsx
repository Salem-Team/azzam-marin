"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ScanBarcode,
  AlertTriangle,
  Banknote,
  CalendarClock,
  Check,
  CircleAlert,
  FilePlus2,
  Landmark,
  NotebookPen,
  Package,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";
import { tpos } from "@/i18n/pos";
import { applyScanToLines, findItemByScan } from "@/lib/pos-print";

import { SalespersonPicker } from "@/components/salespeople/salesperson-field";
import { EntitySelect } from "@/components/forms/entity-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import {
  salesInvoiceHubErrorMessage,
  tsih,
  tsihf,
  type SalesInvoicesHubKey,
} from "@/i18n/sales-invoices-hub";
import { rulesRequiringApproval } from "@/lib/approvals-store";
import { catalogSellUnitPriceString } from "@/lib/catalog-sell-price";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatMoneyExact, formatShare } from "@/lib/format";
import { getStockQty, useWarehouseStock } from "@/lib/inventory-stock-store";
import { getItemById, useItems } from "@/lib/items-store";
import { isSalesInvoiceDraftValid } from "@/lib/sales-draft-validation";
import { customerOpenInvoiceBalance } from "@/lib/sales-invoices-hub";
import {
  createSalesInvoice,
  getSalesInvoiceById,
  SALES_INVOICES_STORAGE_KEY,
  salesInvoiceToForm,
  updateSalesInvoice,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  SalesInvoiceFormValues,
  SalesInvoiceRecord,
  SalesPaymentMethod,
} from "@/types/sales";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const PAYMENTS: readonly { id: SalesPaymentMethod; icon: IconType }[] = [
  { id: "cash", icon: Banknote },
  { id: "credit", icon: CalendarClock },
  { id: "bank_transfer", icon: Landmark },
];

const INPUT =
  "am-focus-ring h-10 w-full min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] tabular-nums am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";
// Container-driven: the dialog width (not the viewport) decides whether a line fits on one row.
const LINE_GRID_WIDE = "@[860px]/lines:grid-cols-[1.75rem_minmax(0,1fr)_5rem_6.5rem_6rem_7rem_2.25rem]";
const LINE_GRID =
  "grid-cols-6 @[480px]/lines:grid-cols-[1.75rem_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)_2.25rem] " + LINE_GRID_WIDE;
const LINE_LABEL = "mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[860px]/lines:sr-only";

const BLANK_LINE = { itemId: "", quantity: "1", unitPrice: "", discount: "0" };

function num(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export interface SalesInvoiceFormDialogProps {
  open: boolean;
  /** Draft to edit; null opens a new invoice. */
  editing: SalesInvoiceRecord | null;
  /** Prefill for a new invoice. */
  initial?: Partial<Pick<SalesInvoiceFormValues, "customerId" | "warehouseId" | "invoiceDate">>;
  onClose: () => void;
  onSaved?: (invoice: SalesInvoiceRecord) => void;
}

/**
 * Create / edit a draft sales invoice (Annex 01 §9.2). Shows live totals,
 * warehouse availability per line and the discount approval rule that will
 * apply at posting (Annex 02 TA2-APW). Saving never moves stock or money.
 */
export function SalesInvoiceFormDialog(props: SalesInvoiceFormDialogProps) {
  if (!props.open) return null;
  return <FormBody {...props} />;
}

function initialForm(
  editing: SalesInvoiceRecord | null,
  initial: SalesInvoiceFormDialogProps["initial"],
  fallback: { customerId: string; warehouseId: string },
): SalesInvoiceFormValues {
  if (editing) return salesInvoiceToForm(editing);
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    customerId: initial?.customerId || fallback.customerId,
    salespersonId: "",
    warehouseId: initial?.warehouseId || fallback.warehouseId,
    invoiceDate: initial?.invoiceDate || iso,
    paymentMethod: "cash",
    currency: "USD",
    notes: "",
    lines: [{ ...BLANK_LINE }],
  };
}

/* ─────────────────────────── Layout primitives ─────────────────────────── */

function SectionCard({
  step,
  total,
  icon: Icon,
  title,
  action,
  children,
  bodyClassName,
}: {
  step: number;
  total: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="min-w-0 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(total, locale)}
        </span>
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
        <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
      </span>
      {children}
      {hint}
    </div>
  );
}

function SummaryRow({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: "danger" | "strong" }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-[12px] text-[var(--am-text-secondary)]">{label}</dt>
      <dd
        dir="ltr"
        className={cn(
          "shrink-0 text-[12.5px] font-semibold tabular-nums text-[var(--am-text-primary)]",
          tone === "danger" && "text-[var(--am-danger-600)]",
          tone === "strong" && "font-extrabold",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
      {children}
    </kbd>
  );
}

/* ─────────────────────────────── Form body ─────────────────────────────── */

function FormBody({ editing, initial, onClose, onSaved }: SalesInvoiceFormDialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const customers = useCustomers();
  const warehouses = useWarehouses();
  const items = useItems();
  void useWarehouseStock();
  void useSalesInvoices();
  const formRef = useRef<HTMLFormElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState("");
  const [scanMsg, setScanMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const activeCustomers = customers.filter((c) => c.status === "active");
  const activeWarehouses = warehouses.filter((w) => w.status === "active");

  const [current, setCurrent] = useState<SalesInvoiceRecord | null>(editing);
  const [form, setFormState] = useState<SalesInvoiceFormValues>(() =>
    initialForm(editing, initial, {
      customerId: activeCustomers[0]?.id ?? "",
      warehouseId: activeWarehouses[0]?.id ?? "",
    }),
  );
  const [baseline, setBaseline] = useState(() => JSON.stringify(form));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Active catalogue plus any item already on the draft (it may have been deactivated since).
  const lineItemIds = new Set(form.lines.map((l) => l.itemId).filter(Boolean));
  const activeItems = items.filter((i) => i.status === "active" || lineItemIds.has(i.id));
  const [error, setError] = useState("");
  const dirty = JSON.stringify(form) !== baseline;
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(
    SALES_INVOICES_STORAGE_KEY,
    dirty,
    { recordId: current?.id ?? null },
  );

  function setForm(next: SalesInvoiceFormValues | ((prev: SalesInvoiceFormValues) => SalesInvoiceFormValues)) {
    setConfirmDiscard(false);
    setFormState(next);
  }

  const money = (v: number) => formatMoneyExact(v, form.currency, locale);
  const canSave = isSalesInvoiceDraftValid(form);

  const totals = useMemo(() => {
    let gross = 0;
    let discount = 0;
    let units = 0;
    let lines = 0;
    for (const l of form.lines) {
      if (!l.itemId) continue;
      const amount = num(l.quantity) * num(l.unitPrice);
      gross += amount;
      units += num(l.quantity);
      lines += 1;
      discount += Math.min(Math.max(0, num(l.discount)), amount);
    }
    const pct = gross > 0 ? Math.round((discount / gross) * 10000) / 100 : 0;
    return { gross, discount, net: gross - discount, pct, units, lines };
  }, [form.lines]);

  const shortCount = form.warehouseId
    ? form.lines.filter((l) => l.itemId && num(l.quantity) > getStockQty(form.warehouseId, l.itemId)).length
    : 0;

  const approvalRule = useMemo(() => {
    if (totals.pct <= 0) return null;
    const rules = rulesRequiringApproval("discount_above_threshold", { proposedNumeric: totals.pct });
    return [...rules].sort((a, b) => (b.threshold ?? 0) - (a.threshold ?? 0))[0] ?? null;
  }, [totals.pct]);

  const balance = form.customerId
    ? customerOpenInvoiceBalance(form.customerId, form.currency, current?.id)
    : { count: 0, amount: 0 };

  const filled = form.lines.filter((l) => l.itemId.trim());
  const checks: { key: SalesInvoicesHubKey; ok: boolean }[] = [
    { key: "sih.form.check.customer", ok: Boolean(form.customerId && form.warehouseId && form.invoiceDate) },
    { key: "sih.form.check.lines", ok: filled.length > 0 },
    {
      key: "sih.form.check.values",
      ok:
        filled.length > 0 &&
        filled.every((l) => num(l.quantity) > 0 && num(l.unitPrice) > 0 && num(l.discount || "0") >= 0),
    },
  ];

  const customer = customers.find((c) => c.id === form.customerId);
  const customerName = customer ? (locale === "ar" ? customer.nameAr : customer.nameEn) : "";

  function setLine(index: number, patch: Partial<SalesInvoiceFormValues["lines"][number]>) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((l, i) => {
        if (i !== index) return l;
        const next = { ...l, ...patch };
        if (patch.itemId !== undefined) {
          const price = catalogSellUnitPriceString(getItemById(patch.itemId), prev.currency);
          if (price != null) next.unitPrice = price;
        }
        return next;
      }),
    }));
  }

  function setCurrency(currency: "USD" | "EGP") {
    setForm((prev) => ({
      ...prev,
      currency,
      // Re-price lines from the catalog in the new currency (manual edits are replaced).
      lines: prev.lines.map((l) => {
        if (!l.itemId) return l;
        const price = catalogSellUnitPriceString(getItemById(l.itemId), currency);
        return price != null ? { ...l, unitPrice: price } : l;
      }),
    }));
  }

  function addLine() {
    setForm((prev) => ({ ...prev, lines: [...prev.lines, { ...BLANK_LINE }] }));
  }

  // TA3-POS-02 — F2 / Alt+N work anywhere while the invoice popup is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "F2") {
        e.preventDefault();
        scanRef.current?.focus();
        scanRef.current?.select();
      } else if (e.altKey && e.code === "KeyN") {
        e.preventDefault();
        setForm((prev) => ({ ...prev, lines: [...prev.lines, { ...BLANK_LINE }] }));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** TA3-POS-01 — barcode-first entry: Enter adds the item, a repeat scan adds 1. */
  function submitScan() {
    const code = scan.trim();
    if (!code) return;
    const item = findItemByScan(code, items);
    if (!item) {
      setScanMsg({ text: tpos(locale, "pos.scan.notFound", { code }), ok: false });
      scanRef.current?.select();
      return;
    }
    const name = locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr;
    const r = applyScanToLines(form.lines, item.id, catalogSellUnitPriceString(item, form.currency), { ...BLANK_LINE });
    setForm((prev) => ({ ...prev, lines: r.lines }));
    setScanMsg({
      text: r.incremented ? tpos(locale, "pos.scan.plus", { name, qty: r.lines[r.index]!.quantity }) : tpos(locale, "pos.scan.added", { name }),
      ok: true,
    });
    setScan("");
    scanRef.current?.focus();
  }

  function loadLatest() {
    acknowledgeExternal();
    setError("");
    if (!current) return;
    const latest = getSalesInvoiceById(current.id);
    if (!latest || latest.status !== "draft") {
      toast.push(tsih(locale, "sih.form.noLongerDraft"), "error");
      onClose();
      return;
    }
    const next = salesInvoiceToForm(latest);
    setCurrent(latest);
    setFormState(next);
    setBaseline(JSON.stringify(next));
  }

  function requestClose(): boolean {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save() {
    if (!canSave) return;
    if (isStaleForSave()) {
      const msg = tsih(locale, "sih.form.stale");
      setError(msg);
      toast.push(msg, "error", { persistent: true });
      return;
    }
    const values: SalesInvoiceFormValues = {
      ...form,
      lines: form.lines.filter((l) => l.itemId.trim()),
    };
    try {
      const saved = current ? updateSalesInvoice(current.id, values) : createSalesInvoice(values);
      toast.push(tsih(locale, current ? "sih.toast.updated" : "sih.toast.created"), "success");
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const msg = salesInvoiceHubErrorMessage(locale, err);
      setError(msg);
      toast.push(msg, "error");
    }
  }

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tsih(locale, "sih.form.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tsih(locale, "sih.form.keepEditing")}
        </button>
        <button type="button" className="am-btn am-btn--danger am-focus-ring" onClick={onClose}>
          {tsih(locale, "sih.form.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex" aria-label={tpos(locale, "pos.keys")}>
        <span className="inline-flex items-center gap-1">
          <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd>
          {tpos(locale, "pos.key.save")}
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>F2</Kbd>
          {tpos(locale, "pos.key.scan")}
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>Alt</Kbd>+<Kbd>N</Kbd>
          {tpos(locale, "pos.key.add")}
        </span>
        <span className="inline-flex items-center gap-1">
          <Kbd>Esc</Kbd>
          {tpos(locale, "pos.key.close")}
        </span>
      </span>
      <p className="text-[12px] text-[var(--am-text-secondary)] lg:hidden">
        {tsih(locale, "sih.form.total")}:{" "}
        <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {money(totals.net)}
        </span>
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tsih(locale, "sih.form.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={!canSave}>
          <Check className="size-4" aria-hidden />
          {tsih(locale, "sih.form.save")}
        </button>
      </div>
    </div>
  );

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="2xl"
      variant="brand"
      icon={current ? <Pencil className="size-[18px]" aria-hidden /> : <FilePlus2 className="size-5" aria-hidden />}
      title={tsih(locale, current ? "sih.form.edit" : "sih.form.create")}
      subtitle={
        current ? (
          <span dir="auto">
            <span dir="ltr" className="font-bold text-white">
              {current.number}
            </span>
            {customerName ? ` · ${customerName}` : null}
          </span>
        ) : (
          tsih(locale, "sih.form.subtitleNew")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            save();
          }
        }}
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]"
      >
        <div className="flex min-w-0 flex-col gap-3.5">
          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
            >
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}
          {externalUpdate ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]"
            >
              <span className="min-w-0 flex-1">{tsih(locale, "sih.form.conflict")}</span>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={loadLatest}>
                {tsih(locale, "sih.form.loadLatest")}
              </button>
            </div>
          ) : null}

          {/* 1 · Customer & document */}
          <SectionCard step={1} total={4} icon={UserRound} title={tsih(locale, "sih.form.section.party")}>
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
              <Field
                label={tsih(locale, "sih.form.customer")}
                className="sm:col-span-2 xl:col-span-1"
                hint={
                  balance.count > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                      <Wallet className="size-3.5" aria-hidden />
                      {tsih(locale, "sih.form.balance")}:{" "}
                      <span dir="ltr" className="tabular-nums">{money(balance.amount)}</span>
                    </span>
                  ) : null
                }
              >
                <EntitySelect
                  quickCreate="customer"
                  className="w-full"
                  label={tsih(locale, "sih.form.customer")}
                  value={form.customerId}
                  onChange={(id) => setForm((prev) => ({ ...prev, customerId: id }))}
                  options={[
                    { id: "", label: "—" },
                    ...activeCustomers.map((c) => ({
                      id: c.id,
                      label: locale === "ar" ? c.nameAr : c.nameEn,
                      secondary: c.code,
                      keywords: `${c.nameEn} ${c.nameAr} ${c.code} ${c.phone}`,
                    })),
                  ]}
                  placeholder="—"
                  searchPlaceholder={tsih(locale, "sih.form.customer")}
                />
              </Field>
              <Field label={tsih(locale, "sih.form.salesperson")}>
                <SalespersonPicker
                  className="w-full"
                  value={form.salespersonId ?? ""}
                  onChange={(id) => setForm((prev) => ({ ...prev, salespersonId: id }))}
                />
              </Field>
              <Field label={tsih(locale, "sih.form.warehouse")}>
                <EntitySelect
                  quickCreate="warehouse"
                  className="w-full"
                  label={tsih(locale, "sih.form.warehouse")}
                  value={form.warehouseId}
                  onChange={(id) => setForm((prev) => ({ ...prev, warehouseId: id }))}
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
                  searchPlaceholder={tsih(locale, "sih.form.warehouse")}
                />
              </Field>
              <Field label={tsih(locale, "sih.form.date")}>
                <input
                  type="date"
                  className={INPUT}
                  dir="ltr"
                  value={form.invoiceDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, invoiceDate: e.target.value }))}
                  aria-label={tsih(locale, "sih.form.date")}
                />
              </Field>
            </div>
          </SectionCard>

          {/* 2 · Payment (Annex 01 §9.2) + currency */}
          <SectionCard step={2} total={4} icon={Banknote} title={tsih(locale, "sih.form.section.payment")}>
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
              <div role="radiogroup" aria-label={tsih(locale, "sih.form.payment")} className="grid min-w-0 gap-2 sm:grid-cols-3">
                {PAYMENTS.map(({ id, icon: Icon }) => {
                  const selected = form.paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setForm((prev) => ({ ...prev, paymentMethod: id }))}
                      className={cn(
                        "am-focus-ring relative flex min-w-0 items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                        selected
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex size-8 shrink-0 items-center justify-center rounded-full am-transition-colors",
                          selected
                            ? "bg-[var(--am-blue-700)] text-white"
                            : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                        )}
                      >
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">
                          {tsih(locale, `sih.pay.${id}` as SalesInvoicesHubKey)}
                        </span>
                        <span className="block text-[11px] leading-snug text-[var(--am-text-secondary)]">
                          {tsih(locale, `sih.form.pay.${id}` as SalesInvoicesHubKey)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div role="radiogroup" aria-label={tsih(locale, "sih.form.currency")} className="flex flex-col gap-1">
                <div className="inline-flex h-full min-h-[52px] items-stretch rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1">
                  {(["USD", "EGP"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={form.currency === c}
                      onClick={() => form.currency !== c && setCurrency(c)}
                      className={cn(
                        "am-focus-ring flex-1 rounded-[7px] px-4 text-[12.5px] font-bold am-transition-colors md:flex-none",
                        form.currency === c
                          ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                          : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* 3 · Lines */}
          <SectionCard
            step={3}
            total={4}
            icon={Package}
            title={tsih(locale, "sih.form.lines")}
            bodyClassName="@container/lines p-0"
            action={
              <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                {formatCount(totals.lines, locale)}
              </span>
            }
          >
            <div className="flex flex-col gap-1.5 border-b border-[var(--am-border-default)] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="relative min-w-0 flex-1">
                  <ScanBarcode className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                  <input
                    ref={scanRef}
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    aria-label={tpos(locale, "pos.scan")}
                    placeholder={tpos(locale, "pos.scan")}
                    className={cn(INPUT, "ps-9 font-mono")}
                    value={scan}
                    onChange={(e) => {
                      setScan(e.target.value);
                      if (scanMsg) setScanMsg(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                        e.preventDefault();
                        e.stopPropagation();
                        submitScan();
                      }
                    }}
                  />
                </span>
                <span className="hidden shrink-0 items-center gap-1 text-[11px] text-[var(--am-text-muted)] sm:inline-flex">
                  <Kbd>F2</Kbd>
                </span>
              </div>
              <p role="status" aria-live="polite" className={cn("text-[11.5px]", scanMsg ? (scanMsg.ok ? "font-semibold text-[var(--am-success-600)]" : "font-semibold text-[var(--am-danger-600)]") : "text-[var(--am-text-muted)]")}>
                {scanMsg ? scanMsg.text : tpos(locale, "pos.scan.hint")}
              </p>
            </div>
            <div
              className={cn(
                "hidden gap-2 border-b border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-2 text-[11px] font-bold text-[var(--am-text-secondary)] @[860px]/lines:grid",
                LINE_GRID_WIDE,
              )}
            >
              <span>#</span>
              <span>{tsih(locale, "sih.form.item")}</span>
              <span className="text-end">{tsih(locale, "sih.form.qty")}</span>
              <span className="text-end">{tsih(locale, "sih.form.price")}</span>
              <span className="text-end">{tsih(locale, "sih.form.discount")}</span>
              <span className="text-end">{tsih(locale, "sih.form.lineTotal")}</span>
              <span />
            </div>
            <ul className="divide-y divide-[var(--am-border-default)]">
              {form.lines.map((line, index) => {
                const qty = num(line.quantity);
                const lineGross = qty * num(line.unitPrice);
                const lineNet = Math.max(0, lineGross - Math.min(num(line.discount), lineGross));
                const available = line.itemId && form.warehouseId ? getStockQty(form.warehouseId, line.itemId) : null;
                const short = available != null && qty > available;
                return (
                  <li
                    key={index}
                    className={cn(
                      "grid gap-x-2 gap-y-2.5 px-4 py-3 @[860px]/lines:items-start",
                      LINE_GRID,
                      short && "bg-[color-mix(in_srgb,var(--am-danger-600)_3%,var(--am-surface-raised))]",
                    )}
                  >
                    <span className="hidden size-7 items-center justify-center rounded-full bg-[var(--am-surface-page)] text-[11px] font-extrabold tabular-nums text-[var(--am-text-secondary)] @[480px]/lines:mt-1.5 @[480px]/lines:inline-flex">
                      {formatCount(index + 1, locale)}
                    </span>
                    <div className="col-span-6 min-w-0 @[480px]/lines:col-span-5 @[860px]/lines:col-span-1">
                      <EntitySelect
                        quickCreate="item"
                        className="w-full"
                        label={tsih(locale, "sih.form.item")}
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
                        searchPlaceholder={tsih(locale, "sih.form.item")}
                      />
                      {available != null ? (
                        <span
                          className={cn(
                            "mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            short
                              ? "bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                              : "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]",
                          )}
                        >
                          {short ? <AlertTriangle className="size-3" aria-hidden /> : <Check className="size-3" aria-hidden />}
                          {tsih(locale, "sih.form.stock")}: <span dir="ltr" className="tabular-nums">{available}</span>
                          {short ? ` · ${tsih(locale, "sih.form.stockShort")}` : null}
                        </span>
                      ) : null}
                    </div>
                    <label className="col-span-2 min-w-0 @[480px]/lines:col-span-1 @[480px]/lines:col-start-2 @[860px]/lines:col-start-auto">
                      <span className={LINE_LABEL}>{tsih(locale, "sih.form.qty")}</span>
                      <input
                        className={cn(INPUT, "px-2.5 text-end", short && "border-[var(--am-danger-600)]")}
                        dir="ltr"
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(e) => setLine(index, { quantity: e.target.value })}
                        aria-label={tsih(locale, "sih.form.qty")}
                        aria-invalid={short || undefined}
                      />
                    </label>
                    <label className="col-span-2 min-w-0 @[480px]/lines:col-span-1">
                      <span className={LINE_LABEL}>{tsih(locale, "sih.form.price")}</span>
                      <input
                        className={cn(INPUT, "px-2.5 text-end")}
                        dir="ltr"
                        inputMode="decimal"
                        value={line.unitPrice}
                        onChange={(e) => setLine(index, { unitPrice: e.target.value })}
                        aria-label={tsih(locale, "sih.form.price")}
                      />
                    </label>
                    <label className="col-span-2 min-w-0 @[480px]/lines:col-span-1">
                      <span className={LINE_LABEL}>{tsih(locale, "sih.form.discount")}</span>
                      <input
                        className={cn(INPUT, "px-2.5 text-end")}
                        dir="ltr"
                        inputMode="decimal"
                        value={line.discount}
                        onChange={(e) => setLine(index, { discount: e.target.value })}
                        aria-label={tsih(locale, "sih.form.discount")}
                      />
                    </label>
                    <div className="col-span-5 flex min-w-0 items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-3 @[480px]/lines:col-span-1 @[480px]/lines:block @[480px]/lines:bg-transparent @[480px]/lines:px-0 @[480px]/lines:text-end @[860px]/lines:pt-2.5">
                      <span className="block text-[11px] font-bold text-[var(--am-text-secondary)] @[480px]/lines:mb-1 @[860px]/lines:sr-only">{tsih(locale, "sih.form.lineTotal")}</span>
                      <span className="block truncate text-[13px] font-bold tabular-nums leading-10 text-[var(--am-text-primary)] @[860px]/lines:leading-normal" dir="ltr">
                        {money(lineNet)}
                      </span>
                    </div>
                    <div className="col-span-1 flex items-end justify-end @[860px]/lines:items-start @[860px]/lines:pt-0.5">
                      <button
                        type="button"
                        className="am-focus-ring inline-flex size-9 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)] disabled:opacity-35"
                        disabled={form.lines.length <= 1}
                        onClick={() => setForm((prev) => ({ ...prev, lines: prev.lines.filter((_, i) => i !== index) }))}
                        aria-label={tsih(locale, "sih.form.removeLine")}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-4 py-2.5">
              <button
                type="button"
                className="am-focus-ring inline-flex items-center gap-1.5 rounded-[8px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] px-3 py-1.5 text-[12.5px] font-bold text-[var(--am-blue-700)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
                onClick={addLine}
              >
                <Plus className="size-3.5" aria-hidden />
                {tsih(locale, "sih.form.addLine")}
              </button>
              <span className="text-[11px] text-[var(--am-text-muted)]">{tsih(locale, "sih.form.priceHint")}</span>
            </div>
          </SectionCard>

          {/* 4 · Notes */}
          <SectionCard step={4} total={4} icon={NotebookPen} title={tsih(locale, "sih.form.section.notes")}>
            <textarea
              className="am-focus-ring min-h-[84px] w-full rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]"
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              aria-label={tsih(locale, "sih.form.notes")}
            />
          </SectionCard>
        </div>

        {/* Live summary */}
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative overflow-hidden bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3.5 text-white">
              <span className="pointer-events-none absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <p className="relative text-[11px] font-bold uppercase tracking-[0.04em] text-white/75">
                {tsih(locale, "sih.form.total")}
              </p>
              <p className="relative mt-0.5 truncate text-[22px] font-extrabold tabular-nums" dir="ltr">
                {money(totals.net)}
              </p>
              <div className="relative mt-2 flex gap-3 text-[11.5px] font-semibold text-white/85">
                <span>
                  {tsih(locale, "sih.form.linesCount")}: <span className="tabular-nums">{formatCount(totals.lines, locale)}</span>
                </span>
                <span>
                  {tsih(locale, "sih.form.unitsCount")}: <span className="tabular-nums">{formatCount(totals.units, locale)}</span>
                </span>
              </div>
            </div>
            <dl className="flex flex-col gap-1.5 px-4 py-3">
              <SummaryRow label={tsih(locale, "sih.form.subtotal")} value={money(totals.gross)} />
              <SummaryRow
                label={
                  <>
                    {tsih(locale, "sih.form.totalDiscount")}
                    {totals.pct > 0 ? <span dir="ltr"> ({formatShare(totals.pct, locale)})</span> : null}
                  </>
                }
                value={totals.discount > 0 ? `−${money(totals.discount)}` : money(0)}
                tone={totals.discount > 0 ? "danger" : undefined}
              />
              <div className="mt-1 border-t border-[var(--am-border-default)] pt-2">
                <SummaryRow label={tsih(locale, "sih.form.total")} value={money(totals.net)} tone="strong" />
              </div>
              {form.paymentMethod === "credit" && form.customerId ? (
                <SummaryRow label={tsih(locale, "sih.form.balanceAfter")} value={money(balance.amount + totals.net)} />
              ) : null}
            </dl>
            <div className="flex flex-col gap-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-3 text-[11.5px] font-medium">
              <p className="flex items-start gap-2 text-[var(--am-text-primary)]">
                <Wallet className="mt-0.5 size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                <span>
                  <span className="font-bold">{tsih(locale, "sih.form.effect")}:</span>{" "}
                  {tsih(locale, `sih.form.pay.${form.paymentMethod}` as SalesInvoicesHubKey)}
                </span>
              </p>
              {totals.lines > 0 ? (
                <p
                  className={cn(
                    "flex items-start gap-2",
                    shortCount > 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
                  )}
                >
                  {shortCount > 0 ? (
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  ) : (
                    <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  )}
                  <span>
                    {shortCount > 0
                      ? tsihf(locale, "sih.form.stockShortCount", { n: formatCount(shortCount, locale) })
                      : tsih(locale, "sih.form.stockOk")}
                  </span>
                </p>
              ) : null}
            </div>
          </div>

          {approvalRule ? (
            <p className="flex items-start gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2.5 text-[12px] font-medium text-[var(--am-text-primary)]">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              <span>
                {tsihf(locale, "sih.form.approvalHint", {
                  pct: formatShare(totals.pct, locale),
                  threshold: formatShare(approvalRule.threshold ?? 0, locale),
                })}
              </span>
            </p>
          ) : null}

          <div className="hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 lg:block">
            <p className="text-[12px] font-bold text-[var(--am-text-primary)]">
              {canSave ? tsih(locale, "sih.form.ready") : tsih(locale, "sih.form.summary")}
            </p>
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {checks.map((c) => (
                <li key={c.key} className="flex items-center gap-2 text-[11.5px] font-medium">
                  <span
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded-full",
                      c.ok ? "bg-[var(--am-success-600)] text-white" : "border border-[var(--am-border-default)] text-transparent",
                    )}
                    aria-hidden
                  >
                    <Check className="size-3" />
                  </span>
                  <span className={c.ok ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]"}>
                    {tsih(locale, c.key)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </ModalDialog>
  );
}
