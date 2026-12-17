"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, Info, Pencil } from "lucide-react";

import { EntitySelect } from "@/components/forms/entity-select";
import { HUB_INPUT, Segmented, accountName } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { chequeErrorMessage, tcq } from "@/i18n/cheques";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { createCheque, updateCheque } from "@/lib/cheques-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { ChequeCurrency, ChequeDirection, ChequeFormValues, ChequeRecord } from "@/types/cheque";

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

export interface ChequePreset {
  direction: ChequeDirection;
  partyId?: string;
}

function initialValues(direction: ChequeDirection, editing?: ChequeRecord, preset?: ChequePreset): ChequeFormValues {
  if (editing) {
    return {
      direction: editing.direction,
      chequeNumber: editing.chequeNumber,
      partyId: editing.partyId,
      drawerBank: editing.drawerBank,
      bankAccountId: editing.bankAccountId ?? "",
      amount: String(editing.amount),
      currency: editing.currency,
      issueDate: editing.issueDate,
      dueDate: editing.dueDate,
      documentDate: editing.documentDate,
      notes: editing.notes,
    };
  }
  const today = todayIsoDate();
  return {
    direction,
    chequeNumber: "",
    partyId: preset?.partyId ?? "",
    drawerBank: "",
    bankAccountId: "",
    amount: "",
    currency: "EGP",
    issueDate: today,
    dueDate: today,
    documentDate: today,
    notes: "",
  };
}

export function ChequeFormDialog({
  open,
  direction,
  onClose,
  editing,
  preset,
}: {
  open: boolean;
  direction: ChequeDirection;
  onClose: () => void;
  editing?: ChequeRecord;
  preset?: ChequePreset;
}) {
  if (!open) return null;
  return <Body direction={editing?.direction ?? preset?.direction ?? direction} onClose={onClose} editing={editing} preset={preset} />;
}

function Body({
  direction,
  onClose,
  editing,
  preset,
}: {
  direction: ChequeDirection;
  onClose: () => void;
  editing?: ChequeRecord;
  preset?: ChequePreset;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [values, setValues] = useState<ChequeFormValues>(() => initialValues(direction, editing, preset));
  const [error, setError] = useState<string | null>(null);

  const received = direction === "received";
  const locked = Boolean(editing);

  const set = <K extends keyof ChequeFormValues>(key: K, value: ChequeFormValues[K]) => {
    setError(null);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const partyOptions = (received ? customers : suppliers)
    .filter((p) => p.status === "active" || p.id === values.partyId)
    .map((p) => ({
      id: p.id,
      label: locale === "ar" ? p.nameAr : p.nameEn,
      secondary: p.code,
      keywords: `${p.code} ${p.nameEn} ${p.nameAr}`,
    }));

  const bankOptions = banks.filter((b) => b.status === "active" && b.currency === values.currency);
  const selectedBank = bankOptions.find((b) => b.id === values.bankAccountId);

  function changeCurrency(next: ChequeCurrency) {
    setError(null);
    setValues((prev) => ({ ...prev, currency: next, bankAccountId: "" }));
  }

  function submit() {
    if (!lock.current.tryAcquire()) return;
    try {
      if (editing) updateCheque(editing.id, values);
      else createCheque(values);
      toast.push(tcq(locale, editing ? "cq.updated" : "cq.saved"), "success");
      onClose();
    } catch (e) {
      setError(chequeErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  const Icon = editing ? Pencil : received ? ArrowDownLeft : ArrowUpRight;

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<Icon className="size-[18px] rtl:-scale-x-100" aria-hidden />}
      title={tcq(locale, editing ? "cq.form.title.edit" : received ? "cq.form.title.received" : "cq.form.title.issued")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.number}</span> : undefined}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tcq(locale, "cq.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submit}>
            {tcq(locale, "cq.save")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tcq(locale, received ? "cq.form.customer" : "cq.form.supplier")} required className="sm:col-span-2">
          {locked ? (
            <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
              {partyOptions.find((p) => p.id === values.partyId)?.label ?? values.partyId}
            </p>
          ) : (
            <SearchableEntitySelect
              value={values.partyId}
              onChange={(id) => set("partyId", id)}
              options={partyOptions}
              label={tcq(locale, received ? "cq.form.customer" : "cq.form.supplier")}
              placeholder="—"
              searchPlaceholder={tcq(locale, received ? "cq.form.customer" : "cq.form.supplier")}
            />
          )}
        </Field>

        <Field label={tcq(locale, "cq.form.chequeNumber")} htmlFor="cq-number" required>
          <input
            id="cq-number"
            type="text"
            dir="ltr"
            className={HUB_INPUT}
            value={values.chequeNumber}
            onChange={(e) => set("chequeNumber", e.target.value)}
          />
        </Field>

        {received ? (
          <Field label={tcq(locale, "cq.form.drawerBank")} htmlFor="cq-drawer">
            <input
              id="cq-drawer"
              type="text"
              dir="auto"
              className={HUB_INPUT}
              value={values.drawerBank}
              onChange={(e) => set("drawerBank", e.target.value)}
            />
          </Field>
        ) : (
          <Field label={tcq(locale, "cq.form.currency")}>
            {locked ? (
              <p className="text-[13px] font-semibold" dir="ltr">{values.currency}</p>
            ) : (
              <Segmented
                value={values.currency}
                onChange={changeCurrency}
                ariaLabel={tcq(locale, "cq.form.currency")}
                options={[
                  { id: "EGP", label: "EGP" },
                  { id: "USD", label: "USD" },
                ]}
              />
            )}
          </Field>
        )}

        <Field label={tcq(locale, "cq.form.amount")} htmlFor="cq-amount" required hint={locked ? tcq(locale, "cq.form.lockedHint") : undefined}>
          <input
            id="cq-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            dir="ltr"
            className={HUB_INPUT}
            value={values.amount}
            readOnly={locked}
            onChange={(e) => set("amount", e.target.value)}
          />
        </Field>

        {received ? (
          <Field label={tcq(locale, "cq.form.currency")}>
            {locked ? (
              <p className="text-[13px] font-semibold" dir="ltr">{values.currency}</p>
            ) : (
              <Segmented
                value={values.currency}
                onChange={changeCurrency}
                ariaLabel={tcq(locale, "cq.form.currency")}
                options={[
                  { id: "EGP", label: "EGP" },
                  { id: "USD", label: "USD" },
                ]}
              />
            )}
          </Field>
        ) : null}

        <Field
          label={tcq(locale, received ? "cq.form.depositBank" : "cq.form.ourBank")}
          required={!received}
          className={received ? undefined : "sm:col-span-2"}
          hint={
            selectedBank ? (
              <span dir="ltr">{formatMoneyExact(selectedBank.balance, selectedBank.currency, locale)}</span>
            ) : bankOptions.length === 0 ? (
              tcq(locale, "cq.form.noBanks")
            ) : undefined
          }
        >
          <EntitySelect
            quickCreate="bank"
            quickCreateCurrency={values.currency}
            value={values.bankAccountId}
            onChange={(id) => set("bankAccountId", id)}
            options={bankOptions.map((b) => ({
              id: b.id,
              label: accountName(b, locale),
              secondary: b.code,
              keywords: `${b.code} ${b.nameEn} ${b.nameAr} ${b.bankName}`,
            }))}
            label={tcq(locale, received ? "cq.form.depositBank" : "cq.form.ourBank")}
            placeholder="—"
            searchPlaceholder={tcq(locale, "cq.form.ourBank")}
          />
        </Field>

        <Field label={tcq(locale, "cq.form.issueDate")} htmlFor="cq-issue">
          <input id="cq-issue" type="date" dir="ltr" className={HUB_INPUT} value={values.issueDate} onChange={(e) => set("issueDate", e.target.value)} />
        </Field>
        <Field label={tcq(locale, "cq.form.dueDate")} htmlFor="cq-due" required>
          <input id="cq-due" type="date" dir="ltr" className={HUB_INPUT} value={values.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </Field>
        <Field label={tcq(locale, received ? "cq.form.documentDate.received" : "cq.form.documentDate.issued")} htmlFor="cq-doc">
          <input id="cq-doc" type="date" dir="ltr" className={HUB_INPUT} value={values.documentDate} onChange={(e) => set("documentDate", e.target.value)} />
        </Field>

        <Field label={tcq(locale, "cq.form.notes")} htmlFor="cq-notes" className="sm:col-span-2">
          <textarea
            id="cq-notes"
            dir="auto"
            rows={2}
            className={cn(HUB_INPUT, "h-auto py-2")}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>

        {!editing ? (
          <p className="flex items-start gap-1.5 text-[11.5px] text-[var(--am-text-muted)] sm:col-span-2">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            {tcq(locale, received ? "cq.form.effect.received" : "cq.form.effect.issued")}
          </p>
        ) : null}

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
