"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, Info, Pencil } from "lucide-react";

import { EntitySelect } from "@/components/forms/entity-select";
import { HUB_INPUT, Segmented, accountName } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tfr, type FinancialReportsKey } from "@/i18n/financial-reports";
import { treasuryVoucherErrorMessage, ttv, type TreasuryVouchersKey } from "@/i18n/treasury-vouchers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import {
  classificationsFor,
  createTreasuryVoucher,
  postTreasuryVoucher,
  treasuryVoucherClassification,
  updateTreasuryVoucherDraft,
} from "@/lib/treasury-vouchers-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  TreasuryVoucherClassification,
  TreasuryVoucherCurrency,
  TreasuryVoucherDirection,
  TreasuryVoucherFormValues,
  TreasuryVoucherFunding,
  TreasuryVoucherRecord,
} from "@/types/treasury-voucher";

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

function initialValues(direction: TreasuryVoucherDirection, editing: TreasuryVoucherRecord | undefined): TreasuryVoucherFormValues {
  if (editing) {
    return {
      direction: editing.direction,
      classification: editing.classification,
      amount: String(editing.amount),
      currency: editing.currency,
      funding: editing.bankAccountId ? "bank" : "cashbox",
      cashboxId: editing.cashboxId ?? "",
      bankAccountId: editing.bankAccountId ?? "",
      counterparty: editing.counterparty,
      documentDate: editing.documentDate,
      notes: editing.notes,
    };
  }
  return {
    direction,
    classification: "",
    amount: "",
    currency: "EGP",
    funding: "cashbox",
    cashboxId: "",
    bankAccountId: "",
    counterparty: "",
    documentDate: todayIsoDate(),
    notes: "",
  };
}

export function flowClassLabel(locale: "en" | "ar", classification: string): string {
  const cls = treasuryVoucherClassification(classification)?.flowClass;
  return cls ? tfr(locale, `fr.class.${cls}` as FinancialReportsKey) : "—";
}

export function TreasuryVoucherFormDialog({
  open,
  direction,
  onClose,
  editing,
  onSaved,
}: {
  open: boolean;
  direction: TreasuryVoucherDirection;
  onClose: () => void;
  editing?: TreasuryVoucherRecord;
  onSaved?: (record: TreasuryVoucherRecord) => void;
}) {
  if (!open) return null;
  return <Body direction={editing?.direction ?? direction} onClose={onClose} editing={editing} onSaved={onSaved} />;
}

function Body({
  direction,
  onClose,
  editing,
  onSaved,
}: {
  direction: TreasuryVoucherDirection;
  onClose: () => void;
  editing?: TreasuryVoucherRecord;
  onSaved?: (record: TreasuryVoucherRecord) => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [values, setValues] = useState<TreasuryVoucherFormValues>(() => initialValues(direction, editing));
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<TreasuryVoucherRecord | undefined>(editing);

  const set = <K extends keyof TreasuryVoucherFormValues>(key: K, value: TreasuryVoucherFormValues[K]) => {
    setError(null);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const accounts = useMemo(() => {
    const list = values.funding === "bank" ? banks : cashboxes;
    return list.filter((a) => a.status === "active" && a.currency === values.currency);
  }, [values.funding, values.currency, banks, cashboxes]);

  const selectedId = values.funding === "bank" ? values.bankAccountId : values.cashboxId;
  const selected = accounts.find((a) => a.id === selectedId);
  const amountNum = Number(values.amount);
  const short =
    direction === "withdrawal" && selected && Number.isFinite(amountNum) && amountNum > selected.balance + 0.009;
  const def = treasuryVoucherClassification(values.classification);
  const isDeposit = direction === "deposit";

  function chooseAccount(id: string) {
    if (values.funding === "bank") set("bankAccountId", id);
    else set("cashboxId", id);
  }

  function changeFunding(next: TreasuryVoucherFunding) {
    setValues((prev) => ({ ...prev, funding: next, cashboxId: "", bankAccountId: "" }));
  }

  function changeCurrency(next: TreasuryVoucherCurrency) {
    setValues((prev) => ({ ...prev, currency: next, cashboxId: "", bankAccountId: "" }));
  }

  function submit(post: boolean) {
    if (!lock.current.tryAcquire()) return;
    try {
      const saved = draft ? updateTreasuryVoucherDraft(draft.id, values) : createTreasuryVoucher(values);
      setDraft(saved);
      const final = post ? postTreasuryVoucher(saved.id) : saved;
      toast.push(ttv(locale, post ? "tv.posted" : "tv.saved"), "success");
      onSaved?.(final);
      onClose();
    } catch (e) {
      setError(treasuryVoucherErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  const Icon = editing ? Pencil : isDeposit ? ArrowDownLeft : ArrowUpRight;

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<Icon className="size-[18px] rtl:-scale-x-100" aria-hidden />}
      title={ttv(locale, editing ? "tv.form.title.edit" : isDeposit ? "tv.form.title.deposit" : "tv.form.title.withdrawal")}
      subtitle={editing ? <span dir="ltr" className="font-mono font-bold text-white">{editing.number}</span> : undefined}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {ttv(locale, "tv.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => submit(false)}>
            {ttv(locale, "tv.save")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => submit(true)} disabled={Boolean(short)}>
            {ttv(locale, "tv.saveAndPost")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field
          label={ttv(locale, "tv.form.classification")}
          required
          className="sm:col-span-2"
          hint={def ? `${ttv(locale, "tv.col.flowClass")}: ${flowClassLabel(locale, def.id)}` : undefined}
        >
          <div role="radiogroup" aria-label={ttv(locale, "tv.form.classification")} className="flex flex-wrap gap-1.5">
            {classificationsFor(direction).map((c) => {
              const on = values.classification === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("classification", c.id as TreasuryVoucherClassification)}
                  className={cn(
                    "am-focus-ring rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors",
                    on
                      ? "border-[var(--am-blue-600)] bg-[var(--am-blue-600)] text-white"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-500)]",
                  )}
                >
                  {ttv(locale, `tv.cls.${c.id}` as TreasuryVouchersKey)}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label={ttv(locale, "tv.form.amount")} htmlFor="tv-amount" required>
          <input
            id="tv-amount"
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

        <Field label={ttv(locale, "tv.form.currency")}>
          <Segmented
            value={values.currency}
            onChange={changeCurrency}
            ariaLabel={ttv(locale, "tv.form.currency")}
            options={[
              { id: "EGP", label: "EGP" },
              { id: "USD", label: "USD" },
            ]}
          />
        </Field>

        <Field label={ttv(locale, "tv.form.funding")}>
          <Segmented
            value={values.funding}
            onChange={changeFunding}
            ariaLabel={ttv(locale, "tv.form.funding")}
            options={[
              { id: "cashbox", label: ttv(locale, "tv.funding.cashbox") },
              { id: "bank", label: ttv(locale, "tv.funding.bank") },
            ]}
          />
        </Field>

        <Field
          label={ttv(locale, values.funding === "bank" ? "tv.form.bank" : "tv.form.cashbox")}
          required
          hint={
            selected ? (
              <span className={cn(short && "font-semibold text-[var(--am-danger-600)]")}>
                {ttv(locale, "tv.form.available")}:{" "}
                <span dir="ltr">{formatMoneyExact(selected.balance, selected.currency, locale)}</span>
              </span>
            ) : accounts.length === 0 ? (
              ttv(locale, "tv.form.noAccounts")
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
            label={ttv(locale, values.funding === "bank" ? "tv.form.bank" : "tv.form.cashbox")}
            placeholder="—"
            searchPlaceholder={ttv(locale, values.funding === "bank" ? "tv.form.bank" : "tv.form.cashbox")}
          />
        </Field>

        <Field label={ttv(locale, "tv.form.date")} htmlFor="tv-date" required>
          <input
            id="tv-date"
            type="date"
            dir="ltr"
            className={HUB_INPUT}
            value={values.documentDate}
            onChange={(e) => set("documentDate", e.target.value)}
          />
        </Field>

        <Field label={ttv(locale, "tv.form.counterparty")} htmlFor="tv-counterparty">
          <input
            id="tv-counterparty"
            type="text"
            dir="auto"
            className={HUB_INPUT}
            value={values.counterparty}
            onChange={(e) => set("counterparty", e.target.value)}
          />
        </Field>

        <Field
          label={ttv(locale, "tv.form.notes")}
          htmlFor="tv-notes"
          required={Boolean(def?.notesRequired)}
          hint={def?.notesRequired ? ttv(locale, "tv.form.notesRequired") : undefined}
          className="sm:col-span-2"
        >
          <textarea
            id="tv-notes"
            dir="auto"
            rows={2}
            className={cn(HUB_INPUT, "h-auto py-2")}
            value={values.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>

        <p className="flex items-start gap-1.5 text-[11.5px] text-[var(--am-text-muted)] sm:col-span-2">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden />
          {ttv(locale, "tv.form.elsewhere")}
        </p>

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
