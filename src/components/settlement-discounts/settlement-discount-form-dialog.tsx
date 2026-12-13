"use client";

import { useRef, useState, type ReactNode } from "react";
import { BadgePercent, CircleAlert, Pencil } from "lucide-react";

import { HUB_INPUT, Segmented } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { settlementDiscountErrorMessage, tsd } from "@/i18n/settlement-discounts";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatMoneyExact } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import {
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
  useReceiptsPayments,
} from "@/lib/receipts-payments-store";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import {
  createSettlementDiscount,
  postSettlementDiscount,
  settlementDiscountCap,
  updateSettlementDiscountDraft,
  useSettlementDiscounts,
} from "@/lib/settlement-discounts-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  SettlementDiscountFormValues,
  SettlementDiscountKind,
  SettlementDiscountRecord,
} from "@/types/settlement-discount";

function Field({
  label,
  htmlFor,
  required,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[12px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </label>
      {children}
      {hint ? <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span> : null}
    </div>
  );
}

export interface SettlementDiscountPreset {
  kind: SettlementDiscountKind;
  partyId?: string;
  invoiceId?: string;
}

function initialValues(editing: SettlementDiscountRecord | undefined, preset?: SettlementDiscountPreset): SettlementDiscountFormValues {
  if (editing) {
    return {
      kind: editing.kind,
      partyId: editing.partyId,
      currency: editing.currency,
      documentDate: editing.documentDate,
      amount: String(editing.amount),
      invoiceId: editing.salesInvoiceId ?? editing.purchaseInvoiceId ?? "",
      notes: editing.notes,
    };
  }
  return {
    kind: preset?.kind ?? "allowed",
    partyId: preset?.partyId ?? "",
    currency: "USD",
    documentDate: todayIsoDate(),
    amount: "",
    invoiceId: preset?.invoiceId ?? "",
    notes: "",
  };
}

export function SettlementDiscountFormDialog({
  open,
  onClose,
  editing,
  preset,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing?: SettlementDiscountRecord;
  preset?: SettlementDiscountPreset;
  onSaved?: (record: SettlementDiscountRecord) => void;
}) {
  if (!open) return null;
  return <FormBody onClose={onClose} editing={editing} preset={preset} onSaved={onSaved} />;
}

function FormBody({
  onClose,
  editing,
  preset,
  onSaved,
}: {
  onClose: () => void;
  editing?: SettlementDiscountRecord;
  preset?: SettlementDiscountPreset;
  onSaved?: (record: SettlementDiscountRecord) => void;
}) {
  // Caps read several stores during render — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  useReceiptsPayments();
  useSettlementDiscounts();
  const lock = useRef(createSubmitLock());
  const [values, setValues] = useState<SettlementDiscountFormValues>(() => {
    const v = initialValues(editing, preset);
    if (!editing && v.invoiceId) {
      const inv =
        v.kind === "allowed"
          ? salesInvoices.find((i) => i.id === v.invoiceId)
          : purchaseInvoices.find((i) => i.id === v.invoiceId);
      if (inv) v.currency = inv.currency;
    }
    return v;
  });
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<SettlementDiscountRecord | undefined>(editing);

  const set = <K extends keyof SettlementDiscountFormValues>(key: K, value: SettlementDiscountFormValues[K]) => {
    setError(null);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const allowed = values.kind === "allowed";
  const partyOptions = (allowed ? customers : suppliers)
    .filter((p) => p.status === "active" || p.id === values.partyId)
    .map((p) => ({
      id: p.id,
      label: locale === "ar" ? p.nameAr : p.nameEn,
      secondary: p.code,
      keywords: `${p.code} ${p.nameEn} ${p.nameAr}`,
    }));

  const ownInvoiceId = editing?.salesInvoiceId ?? editing?.purchaseInvoiceId ?? "";
  const invoiceOptions = values.partyId
    ? (allowed
        ? salesInvoices
            .filter((i) => i.status === "posted" && i.customerId === values.partyId)
            .map((i) => ({ id: i.id, number: i.number, currency: i.currency, date: i.invoiceDate, open: salesInvoiceEffectiveOutstanding(i.id) }))
        : purchaseInvoices
            .filter((i) => i.status === "posted" && i.supplierId === values.partyId)
            .map((i) => ({ id: i.id, number: i.number, currency: i.currency, date: i.invoiceDate, open: purchaseInvoiceEffectiveOutstanding(i.id) }))
      )
        .filter((i) => i.open > 0.009 || i.id === ownInvoiceId)
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const invoice = invoiceOptions.find((i) => i.id === values.invoiceId);
  const currency = invoice ? invoice.currency : values.currency;

  // A draft is not applied yet, so its own amount never reduces the cap.
  const cap = values.partyId
    ? settlementDiscountCap({ kind: values.kind, partyId: values.partyId, currency, invoiceId: values.invoiceId || null })
    : null;
  const amountNum = Number(values.amount);
  const over = cap != null && Number.isFinite(amountNum) && amountNum > cap + 0.009;

  function changeKind(next: SettlementDiscountKind) {
    setError(null);
    setValues((prev) => ({ ...prev, kind: next, partyId: "", invoiceId: "" }));
  }

  function changeParty(id: string) {
    setError(null);
    setValues((prev) => ({ ...prev, partyId: id, invoiceId: "" }));
  }

  function changeInvoice(id: string) {
    const inv = invoiceOptions.find((i) => i.id === id);
    setError(null);
    setValues((prev) => ({ ...prev, invoiceId: id, currency: inv ? inv.currency : prev.currency }));
  }

  function submit(post: boolean) {
    if (!lock.current.tryAcquire()) return;
    try {
      const payload = { ...values, currency };
      const saved = draft ? updateSettlementDiscountDraft(draft.id, payload) : createSettlementDiscount(payload);
      setDraft(saved);
      const final = post ? postSettlementDiscount(saved.id) : saved;
      toast.push(tsd(locale, post ? "sd.posted" : "sd.saved"), "success");
      onSaved?.(final);
      onClose();
    } catch (e) {
      setError(settlementDiscountErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  const NONE = "__none__";

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={editing ? <Pencil className="size-[18px]" aria-hidden /> : <BadgePercent className="size-5" aria-hidden />}
      title={tsd(locale, editing ? "sd.form.title.edit" : "sd.form.title.create")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.number}</span> : undefined}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tsd(locale, "sd.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => submit(false)}>
            {tsd(locale, "sd.save")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => submit(true)} disabled={over}>
            {tsd(locale, "sd.saveAndPost")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tsd(locale, "sd.form.kind")} className="sm:col-span-2">
          {editing ? (
            <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{tsd(locale, `sd.kind.${editing.kind}`)}</p>
          ) : (
            <Segmented
              value={values.kind}
              onChange={changeKind}
              ariaLabel={tsd(locale, "sd.form.kind")}
              options={[
                { id: "allowed", label: tsd(locale, "sd.kind.allowed") },
                { id: "earned", label: tsd(locale, "sd.kind.earned") },
              ]}
            />
          )}
        </Field>

        <Field label={tsd(locale, allowed ? "sd.form.customer" : "sd.form.supplier")} required>
          <SearchableEntitySelect
            value={values.partyId}
            onChange={changeParty}
            options={partyOptions}
            label={tsd(locale, allowed ? "sd.form.customer" : "sd.form.supplier")}
            placeholder="—"
            searchPlaceholder={tsd(locale, allowed ? "sd.form.customer" : "sd.form.supplier")}
          />
        </Field>

        <Field label={tsd(locale, "sd.form.invoice")}>
          <SearchableEntitySelect
            value={values.invoiceId || NONE}
            onChange={(id) => changeInvoice(id === NONE ? "" : id)}
            options={[
              { id: NONE, label: tsd(locale, "sd.form.invoiceNone"), keywords: "" },
              ...invoiceOptions.map((i) => ({
                id: i.id,
                label: i.number,
                secondary: formatMoneyExact(i.open, i.currency, locale),
                keywords: i.number,
              })),
            ]}
            label={tsd(locale, "sd.form.invoice")}
            placeholder="—"
            searchPlaceholder={tsd(locale, "sd.form.invoice")}
            disabled={!values.partyId}
          />
        </Field>

        <Field
          label={tsd(locale, "sd.form.amount")}
          htmlFor="sd-amount"
          required
          hint={
            cap == null ? undefined : cap > 0.009 ? (
              <span className={cn(over && "font-semibold text-[var(--am-danger-600)]")}>
                {tsd(locale, "sd.form.cap")}: <span dir="ltr">{formatMoneyExact(cap, currency, locale)}</span>
              </span>
            ) : (
              <span className="font-semibold text-[var(--am-danger-600)]">{tsd(locale, "sd.form.capNone")}</span>
            )
          }
        >
          <input
            id="sd-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            dir="ltr"
            className={HUB_INPUT}
            value={values.amount}
            onChange={(e) => set("amount", e.target.value)}
          />
        </Field>

        <Field label={tsd(locale, "sd.form.currency")} hint={invoice ? tsd(locale, "sd.form.currencyFromInvoice") : undefined}>
          {invoice ? (
            <p className="text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">{invoice.currency}</p>
          ) : (
            <Segmented
              value={values.currency}
              onChange={(c) => set("currency", c)}
              ariaLabel={tsd(locale, "sd.form.currency")}
              options={[
                { id: "USD", label: "USD" },
                { id: "EGP", label: "EGP" },
              ]}
            />
          )}
        </Field>

        <Field label={tsd(locale, "sd.form.date")} htmlFor="sd-date" required>
          <input
            id="sd-date"
            type="date"
            dir="ltr"
            className={HUB_INPUT}
            value={values.documentDate}
            onChange={(e) => set("documentDate", e.target.value)}
          />
        </Field>

        <Field label={tsd(locale, "sd.form.notes")} htmlFor="sd-notes" className="sm:col-span-2">
          <textarea
            id="sd-notes"
            dir="auto"
            rows={2}
            className={cn(HUB_INPUT, "h-auto py-2")}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>

        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-danger-600)] sm:col-span-2">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}
