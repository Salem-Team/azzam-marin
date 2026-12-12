"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { CircleAlert, HandCoins, Pencil } from "lucide-react";

import { HUB_INPUT, Segmented, accountName } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { useToast } from "@/components/ui/toast";
import { expenseErrorMessage, tex } from "@/i18n/expenses-hub";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import {
  createExpense,
  postExpense,
  updateExpenseDraft,
  useExpenseTypes,
} from "@/lib/expenses-store";
import { formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import { useLocale } from "@/providers/locale-provider";
import type { ExpenseCurrency, ExpenseFormValues, ExpenseFunding, ExpenseRecord } from "@/types/expense";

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

function initialValues(editing: ExpenseRecord | undefined): ExpenseFormValues {
  if (editing) {
    return {
      expenseTypeId: editing.expenseTypeId,
      amount: String(editing.amount),
      currency: editing.currency,
      funding: editing.bankAccountId ? "bank" : "cashbox",
      cashboxId: editing.cashboxId ?? "",
      bankAccountId: editing.bankAccountId ?? "",
      payee: editing.payee,
      documentDate: editing.documentDate,
      notes: editing.notes,
    };
  }
  return {
    expenseTypeId: "",
    amount: "",
    currency: "EGP",
    funding: "cashbox",
    cashboxId: "",
    bankAccountId: "",
    payee: "",
    documentDate: todayIsoDate(),
    notes: "",
  };
}

export function ExpenseFormDialog({
  open,
  onClose,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing?: ExpenseRecord;
  onSaved?: (record: ExpenseRecord) => void;
}) {
  if (!open) return null;
  return <ExpenseFormBody onClose={onClose} editing={editing} onSaved={onSaved} />;
}

function ExpenseFormBody({
  onClose,
  editing,
  onSaved,
}: {
  onClose: () => void;
  editing?: ExpenseRecord;
  onSaved?: (record: ExpenseRecord) => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const types = useExpenseTypes();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [values, setValues] = useState<ExpenseFormValues>(() => initialValues(editing));
  const [error, setError] = useState<string | null>(null);
  // A draft saved by a "save & post" whose post failed — retries update it.
  const [draft, setDraft] = useState<ExpenseRecord | undefined>(editing);

  const set = <K extends keyof ExpenseFormValues>(key: K, value: ExpenseFormValues[K]) => {
    setError(null);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const typeOptions = useMemo(
    () =>
      types
        .filter((t) => t.active || t.id === editing?.expenseTypeId)
        .map((t) => ({
          id: t.id,
          label: locale === "ar" ? t.nameAr : t.nameEn,
          secondary: t.code,
          keywords: `${t.nameEn} ${t.nameAr} ${t.code}`,
        })),
    [types, locale, editing?.expenseTypeId],
  );

  const accounts = useMemo(() => {
    const list = values.funding === "bank" ? banks : cashboxes;
    return list.filter((a) => a.status === "active" && a.currency === values.currency);
  }, [values.funding, values.currency, banks, cashboxes]);

  const selectedId = values.funding === "bank" ? values.bankAccountId : values.cashboxId;
  const selected = accounts.find((a) => a.id === selectedId);
  const amountNum = Number(values.amount);
  const short = selected && Number.isFinite(amountNum) && amountNum > selected.balance + 0.009;

  function chooseAccount(id: string) {
    if (values.funding === "bank") set("bankAccountId", id);
    else set("cashboxId", id);
  }

  function changeFunding(next: ExpenseFunding) {
    setValues((prev) => ({ ...prev, funding: next, cashboxId: "", bankAccountId: "" }));
  }

  function changeCurrency(next: ExpenseCurrency) {
    setValues((prev) => ({ ...prev, currency: next, cashboxId: "", bankAccountId: "" }));
  }

  function submit(post: boolean) {
    if (!lock.current.tryAcquire()) return;
    try {
      const saved = draft ? updateExpenseDraft(draft.id, values) : createExpense(values);
      setDraft(saved);
      const final = post ? postExpense(saved.id) : saved;
      toast.push(tex(locale, post ? "ex.posted" : "ex.saved"), "success");
      onSaved?.(final);
      onClose();
    } catch (e) {
      setError(expenseErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={editing ? <Pencil className="size-[18px]" aria-hidden /> : <HandCoins className="size-5" aria-hidden />}
      title={tex(locale, editing ? "ex.form.title.edit" : "ex.form.title.create")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.number}</span> : undefined}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tex(locale, "ex.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => submit(false)}>
            {tex(locale, "ex.save")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => submit(true)} disabled={Boolean(short)}>
            {tex(locale, "ex.saveAndPost")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={tex(locale, "ex.form.type")} required className="sm:col-span-2">
          <SearchableEntitySelect
            value={values.expenseTypeId}
            onChange={(id) => set("expenseTypeId", id)}
            options={typeOptions}
            label={tex(locale, "ex.form.type")}
            placeholder="—"
            searchPlaceholder={tex(locale, "ex.form.type")}
          />
        </Field>

        <Field label={tex(locale, "ex.form.amount")} htmlFor="ex-amount" required>
          <input
            id="ex-amount"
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

        <Field label={tex(locale, "ex.form.currency")}>
          <Segmented
            value={values.currency}
            onChange={changeCurrency}
            ariaLabel={tex(locale, "ex.form.currency")}
            options={[
              { id: "EGP", label: "EGP" },
              { id: "USD", label: "USD" },
            ]}
          />
        </Field>

        <Field label={tex(locale, "ex.form.funding")}>
          <Segmented
            value={values.funding}
            onChange={changeFunding}
            ariaLabel={tex(locale, "ex.form.funding")}
            options={[
              { id: "cashbox", label: tex(locale, "ex.funding.cashbox") },
              { id: "bank", label: tex(locale, "ex.funding.bank") },
            ]}
          />
        </Field>

        <Field
          label={tex(locale, values.funding === "bank" ? "ex.form.bank" : "ex.form.cashbox")}
          required
          hint={
            selected ? (
              <span className={cn(short && "font-semibold text-[var(--am-danger-600)]")}>
                {tex(locale, "ex.form.available")}: <span dir="ltr">{formatMoneyExact(selected.balance, selected.currency, locale)}</span>
              </span>
            ) : accounts.length === 0 ? (
              tex(locale, "ex.form.noAccounts")
            ) : undefined
          }
        >
          <EntitySelect
            quickCreate={values.funding === "bank" ? "bank" : "cashbox"}
            quickCreateCurrency={values.currency}
            value={selectedId}
            onChange={chooseAccount}
            options={accounts.map((a) => ({
              id: a.id,
              label: accountName(a, locale),
              secondary: a.code,
              keywords: `${a.code} ${a.nameEn} ${a.nameAr}`,
            }))}
            label={tex(locale, values.funding === "bank" ? "ex.form.bank" : "ex.form.cashbox")}
            placeholder="—"
            searchPlaceholder={tex(locale, values.funding === "bank" ? "ex.form.bank" : "ex.form.cashbox")}
          />
        </Field>

        <Field label={tex(locale, "ex.form.date")} htmlFor="ex-date" required>
          <input
            id="ex-date"
            type="date"
            dir="ltr"
            className={HUB_INPUT}
            value={values.documentDate}
            onChange={(e) => set("documentDate", e.target.value)}
          />
        </Field>

        <Field label={tex(locale, "ex.form.payee")} htmlFor="ex-payee">
          <input
            id="ex-payee"
            type="text"
            dir="auto"
            className={HUB_INPUT}
            value={values.payee}
            onChange={(e) => set("payee", e.target.value)}
          />
        </Field>

        <Field label={tex(locale, "ex.form.notes")} htmlFor="ex-notes" className="sm:col-span-2">
          <textarea
            id="ex-notes"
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
