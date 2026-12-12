"use client";

"use no memo";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Building2,
  ChevronDown,
  Info,
  Pencil,
  Plus,
} from "lucide-react";

import { BANNER_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { useToast } from "@/components/ui/toast";
import {
  finDialogError,
  tfr,
  type FinancialReportsKey,
} from "@/i18n/financial-reports";
import {
  listPostedInvoicesForSupplier,
  purchaseInvoiceApAgingRemaining,
} from "@/lib/accounts-payable";
import {
  createBankAccount,
  getBankAccountById,
  transferBetweenBankAccounts,
  updateBankAccount,
  useBankAccounts,
} from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import {
  createCashbox,
  getCashboxById,
  updateCashbox,
  useCashboxes,
} from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useCustomers } from "@/lib/customers-store";
import type { FinCurrency, TreasuryKind } from "@/lib/financial-reports-hub";
import { formatIsoDate, formatMoney } from "@/lib/format";
import {
  createReceiptPayment,
  getReceiptPaymentById,
  listAllocatableSalesInvoices,
  postReceiptPayment,
  salesInvoiceEffectiveOutstanding,
  updateReceiptPaymentDraft,
} from "@/lib/receipts-payments-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { ReceiptPaymentType } from "@/types/finance";

/* ─────────────────────────── Dialog state ─────────────────────────── */

export type FinDialogState =
  | {
      kind: "voucher";
      type: ReceiptPaymentType;
      partyId?: string;
      voucherId?: string;
    }
  | { kind: "transfer"; fromId?: string }
  | { kind: "account"; account: TreasuryKind; accountId?: string };

/* ─────────────────────────── Form chrome ─────────────────────────── */

const fieldClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

function Field({
  label,
  required,
  hint,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
        {label}
        {required ? (
          <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
        ) : null}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

function Pills<T extends string>({
  value,
  options,
  onChange,
  label,
  disabled,
}: {
  value: T;
  options: readonly { id: T; label: string; icon?: ReactNode }[];
  onChange: (id: T) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled && value !== o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring inline-flex flex-1 items-center justify-center gap-1.5 rounded-[calc(var(--am-radius-md)-2px)] px-2.5 py-1.5 text-[12.5px] font-semibold am-transition-colors disabled:opacity-40",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "danger";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-[10px] px-3 py-2 text-[12px] font-medium",
        tone === "danger"
          ? "bg-[color-mix(in_srgb,var(--am-danger-600)_9%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
          : "bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] text-[var(--am-text-secondary)]",
      )}
    >
      <Info
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "danger" ? "" : "text-[var(--am-blue-700)]",
        )}
        aria-hidden
      />
      <span>{children}</span>
    </p>
  );
}

function Footer({
  onCancel,
  actions,
}: {
  onCancel: () => void;
  actions: {
    label: string;
    onClick: () => void;
    primary?: boolean;
    disabled?: boolean;
  }[];
}) {
  const { locale } = useLocale();
  return (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        className="am-btn am-btn--secondary am-focus-ring"
        onClick={onCancel}
      >
        {tfr(locale, "fr.d.cancel")}
      </button>
      {actions.map((a) => (
        <button
          key={a.label}
          type="button"
          className={cn(
            "am-btn am-focus-ring min-w-[7.5rem]",
            a.primary ? "am-btn--primary" : "am-btn--secondary",
          )}
          onClick={a.onClick}
          disabled={a.disabled}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

function DialogIcon({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex size-9 items-center justify-center rounded-[10px] bg-white/12 text-white [&_svg]:size-[18px]">
      {children}
    </span>
  );
}

function nameOf(row: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

/** Re-entrancy guard so a double click cannot post twice. */
function useBusy() {
  const busy = useRef(false);
  return (fn: () => void) => {
    if (busy.current) return;
    busy.current = true;
    try {
      fn();
    } finally {
      busy.current = false;
    }
  };
}

/* ─────────────────────────── Voucher (receipt / payment) ─────────────────────────── */

function VoucherDialog({
  state,
  onClose,
}: {
  state: Extract<FinDialogState, { kind: "voucher" }>;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const run = useBusy();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const existing = state.voucherId
    ? getReceiptPaymentById(state.voucherId)
    : undefined;
  const editing = Boolean(existing);

  const [type, setType] = useState<ReceiptPaymentType>(
    existing?.type ?? state.type,
  );
  const [partyId, setPartyId] = useState(
    existing?.partyId ?? state.partyId ?? "",
  );
  const [currency, setCurrency] = useState<FinCurrency>(
    existing?.currency ?? "USD",
  );
  const [funding, setFunding] = useState<"cashbox" | "bank">(
    existing?.bankAccountId ? "bank" : "cashbox",
  );
  const [pickedAccountId, setAccountId] = useState(
    existing?.bankAccountId ?? existing?.cashboxId ?? "",
  );
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [date, setDate] = useState(existing?.documentDate ?? todayIsoDate());
  const [invoiceId, setInvoiceId] = useState(
    existing?.salesInvoiceId ?? existing?.purchaseInvoiceId ?? "",
  );
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [error, setError] = useState("");

  const isReceipt = type === "receipt";
  const parties = (isReceipt ? customers : suppliers).filter(
    (p) => p.status === "active" || p.id === partyId,
  );
  const accounts = (funding === "bank" ? banks : cashboxes).filter(
    (a) =>
      a.currency === currency &&
      (a.status === "active" || a.id === pickedAccountId),
  );
  // Follow currency / funding changes: fall back to the first matching account.
  const accountId = accounts.some((a) => a.id === pickedAccountId)
    ? pickedAccountId
    : (accounts[0]?.id ?? "");
  const account =
    funding === "bank"
      ? getBankAccountById(accountId)
      : getCashboxById(accountId);
  const accountValid = Boolean(account && account.currency === currency);

  const invoices = !partyId
    ? []
    : isReceipt
      ? listAllocatableSalesInvoices(partyId)
          .filter((i) => i.currency === currency)
          .map((i) => ({
            id: i.id,
            number: i.number,
            date: i.invoiceDate,
            remaining: salesInvoiceEffectiveOutstanding(i.id),
          }))
      : listPostedInvoicesForSupplier(partyId)
          .filter((i) => i.currency === currency)
          .map((i) => ({
            id: i.id,
            number: i.number,
            date: i.invoiceDate,
            remaining: purchaseInvoiceApAgingRemaining(i.id),
          }))
          .filter((i) => i.remaining > 0.009 || i.id === invoiceId);
  const linked = invoices.find((i) => i.id === invoiceId);

  const value = Number(amount);
  const shortfall =
    !isReceipt && accountValid && account && value > account.balance + 0.009;
  const canSave = Boolean(
    partyId && accountValid && Number.isFinite(value) && value > 0,
  );

  function values() {
    return {
      type,
      partyType: isReceipt ? ("customer" as const) : ("supplier" as const),
      partyId,
      funding,
      cashboxId: funding === "cashbox" ? accountId : "",
      bankAccountId: funding === "bank" ? accountId : "",
      amount,
      currency,
      documentDate: date,
      notes,
      salesInvoiceId: isReceipt ? invoiceId : "",
      purchaseInvoiceId: isReceipt ? "" : invoiceId,
    };
  }

  function save(post: boolean) {
    run(() => {
      setError("");
      let id = existing?.id;
      try {
        if (existing) updateReceiptPaymentDraft(existing.id, values());
        else id = createReceiptPayment(values()).id;
      } catch (e) {
        setError(finDialogError(locale, e));
        return;
      }
      if (post && id) {
        try {
          postReceiptPayment(id);
        } catch (e) {
          // Draft is kept; surface why posting failed.
          toast.push(
            `${tfr(locale, editing ? "fr.d.ok.voucherUpdated" : "fr.d.ok.voucher")} — ${finDialogError(locale, e)}`,
            "error",
          );
          onClose();
          return;
        }
        toast.push(tfr(locale, "fr.d.ok.voucherPosted"));
      } else {
        toast.push(
          tfr(locale, editing ? "fr.d.ok.voucherUpdated" : "fr.d.ok.voucher"),
        );
      }
      onClose();
    });
  }

  const title = editing
    ? `${tfr(locale, "fr.d.editVoucher")} · ${existing!.number}`
    : tfr(locale, isReceipt ? "fr.d.newReceipt" : "fr.d.newPayment");

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={title}
      size="lg"
      variant="brand"
      icon={
        <DialogIcon>
          {isReceipt ? (
            <ArrowDownLeft className="rtl:-scale-x-100" />
          ) : (
            <ArrowUpRight className="rtl:-scale-x-100" />
          )}
        </DialogIcon>
      }
      footer={
        <Footer
          onCancel={onClose}
          actions={[
            {
              label: tfr(locale, "fr.d.saveDraft"),
              onClick: () => save(false),
              disabled: !canSave,
            },
            {
              label: tfr(locale, "fr.d.saveAndPost"),
              onClick: () => save(true),
              primary: true,
              disabled: !canSave || Boolean(shortfall),
            },
          ]}
        />
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tfr(locale, "fr.d.type")} className="sm:col-span-2">
          <Pills
            value={type}
            disabled={editing}
            label={tfr(locale, "fr.d.type")}
            onChange={(t) => {
              setType(t);
              setPartyId("");
              setInvoiceId("");
            }}
            options={[
              {
                id: "receipt",
                label: tfr(locale, "fr.d.receipt"),
                icon: (
                  <ArrowDownLeft
                    className="size-3.5 rtl:-scale-x-100"
                    aria-hidden
                  />
                ),
              },
              {
                id: "payment",
                label: tfr(locale, "fr.d.payment"),
                icon: (
                  <ArrowUpRight
                    className="size-3.5 rtl:-scale-x-100"
                    aria-hidden
                  />
                ),
              },
            ]}
          />
        </Field>

        <Field
          label={tfr(locale, isReceipt ? "fr.d.customer" : "fr.d.supplier")}
          required
          className="sm:col-span-2"
        >
          <EntitySelect
            quickCreate={isReceipt ? "customer" : "supplier"}
            className="w-full"
            label={tfr(locale, isReceipt ? "fr.d.customer" : "fr.d.supplier")}
            value={partyId}
            placeholder={tfr(locale, "fr.d.selectParty")}
            onChange={(id) => {
              setPartyId(id);
              setInvoiceId("");
            }}
            options={parties.map((p) => ({
              id: p.id,
              label: nameOf(p, locale),
              secondary: p.code,
              keywords: `${p.code} ${p.nameEn} ${p.nameAr}`,
            }))}
          />
        </Field>

        <Field label={tfr(locale, "fr.currency")}>
          <Pills
            value={currency}
            label={tfr(locale, "fr.currency")}
            onChange={(c) => {
              setCurrency(c);
              setInvoiceId("");
            }}
            options={[
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
          />
        </Field>
        <Field label={tfr(locale, "fr.d.funding")}>
          <Pills
            value={funding}
            label={tfr(locale, "fr.d.funding")}
            onChange={setFunding}
            options={[
              {
                id: "cashbox",
                label: tfr(locale, "fr.d.cashbox"),
                icon: <Banknote className="size-3.5" aria-hidden />,
              },
              {
                id: "bank",
                label: tfr(locale, "fr.d.bank"),
                icon: <Building2 className="size-3.5" aria-hidden />,
              },
            ]}
          />
        </Field>

        <Field
          label={tfr(locale, "fr.d.account")}
          required
          className="sm:col-span-2"
          hint={
            accountValid && account ? (
              <span>
                {tfr(locale, "fr.d.available")}:{" "}
                <span dir="ltr">
                  {formatMoney(account.balance, currency, locale)}
                </span>
              </span>
            ) : undefined
          }
        >
          {accounts.length === 0 ? (
            <Notice tone="danger">{tfr(locale, "fr.d.noAccounts")}</Notice>
          ) : (
            <select
              className={fieldClass}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} — {nameOf(a, locale)}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label={tfr(locale, "fr.d.amount")} required>
          <input
            className={fieldClass}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            dir="ltr"
          />
        </Field>
        <Field label={tfr(locale, "fr.d.date")} required>
          <input
            className={fieldClass}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayIsoDate())}
            dir="ltr"
          />
        </Field>

        <Field
          label={tfr(locale, "fr.d.invoice")}
          className="sm:col-span-2"
          hint={
            linked ? (
              <span>
                {tfr(locale, "fr.d.remaining")}:{" "}
                <span dir="ltr">
                  {formatMoney(linked.remaining, currency, locale)}
                </span>
              </span>
            ) : undefined
          }
        >
          <select
            className={fieldClass}
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            disabled={!partyId}
          >
            <option value="">{tfr(locale, "fr.d.noInvoice")}</option>
            {invoices.map((i) => (
              <option key={i.id} value={i.id}>
                {i.number} · {formatIsoDate(i.date, locale)} ·{" "}
                {formatMoney(i.remaining, currency, locale)}
              </option>
            ))}
          </select>
        </Field>

        <Field label={tfr(locale, "fr.d.notes")} className="sm:col-span-2">
          <textarea
            className={cn(fieldClass, "min-h-[64px] resize-y")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

        {shortfall ? (
          <div className="sm:col-span-2">
            <Notice tone="danger">{tfr(locale, "fr.d.shortfall")}</Notice>
          </div>
        ) : null}
        {error ? (
          <div className="sm:col-span-2" role="alert">
            <Notice tone="danger">{error}</Notice>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Bank transfer ─────────────────────────── */

function TransferDialog({
  state,
  onClose,
}: {
  state: Extract<FinDialogState, { kind: "transfer" }>;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const run = useBusy();
  const banks = useBankAccounts().filter((b) => b.status === "active");
  const [fromId, setFromId] = useState(state.fromId ?? banks[0]?.id ?? "");
  const from = banks.find((b) => b.id === fromId);
  const targets = banks.filter(
    (b) => b.id !== fromId && (!from || b.currency === from.currency),
  );
  const [pickedToId, setToId] = useState("");
  const toId = targets.some((b) => b.id === pickedToId)
    ? pickedToId
    : (targets[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const value = Number(amount);
  const shortfall = from && value > from.balance + 0.009;
  const canSave = Boolean(
    from && toId && Number.isFinite(value) && value > 0 && !shortfall,
  );

  function submit() {
    run(() => {
      setError("");
      try {
        transferBetweenBankAccounts({
          fromBankAccountId: fromId,
          toBankAccountId: toId,
          amount: value,
          notes,
        });
      } catch (e) {
        setError(finDialogError(locale, e));
        return;
      }
      toast.push(tfr(locale, "fr.d.ok.transfer"));
      onClose();
    });
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tfr(locale, "fr.d.transfer")}
      size="lg"
      variant="brand"
      icon={
        <DialogIcon>
          <ArrowLeftRight />
        </DialogIcon>
      }
      footer={
        <Footer
          onCancel={onClose}
          actions={[
            {
              label: tfr(locale, "fr.d.post"),
              onClick: submit,
              primary: true,
              disabled: !canSave,
            },
          ]}
        />
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field
          label={tfr(locale, "fr.d.from")}
          required
          hint={
            from ? (
              <span>
                {tfr(locale, "fr.d.available")}:{" "}
                <span dir="ltr">
                  {formatMoney(from.balance, from.currency, locale)}
                </span>
              </span>
            ) : undefined
          }
        >
          <select
            className={fieldClass}
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {nameOf(b, locale)} ({b.currency})
              </option>
            ))}
          </select>
        </Field>
        <Field label={tfr(locale, "fr.d.to")} required>
          {targets.length === 0 ? (
            <Notice tone="danger">{tfr(locale, "fr.d.noAccounts")}</Notice>
          ) : (
            <select
              className={fieldClass}
              value={toId}
              onChange={(e) => setToId(e.target.value)}
            >
              {targets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {nameOf(b, locale)} ({b.currency})
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          label={`${tfr(locale, "fr.d.amount")}${from ? ` (${from.currency})` : ""}`}
          required
        >
          <input
            className={fieldClass}
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            dir="ltr"
          />
        </Field>
        <Field label={tfr(locale, "fr.d.notes")}>
          <input
            className={fieldClass}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <div className="sm:col-span-2">
          <Notice>{tfr(locale, "fr.d.transferNote")}</Notice>
        </div>
        {shortfall ? (
          <div className="sm:col-span-2">
            <Notice tone="danger">{tfr(locale, "fr.d.shortfall")}</Notice>
          </div>
        ) : null}
        {error ? (
          <div className="sm:col-span-2" role="alert">
            <Notice tone="danger">{error}</Notice>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Cash box / bank account ─────────────────────────── */

function AccountDialog({
  state,
  onClose,
}: {
  state: Extract<FinDialogState, { kind: "account" }>;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const run = useBusy();
  const isBank = state.account === "bank";
  const existing = state.accountId
    ? isBank
      ? getBankAccountById(state.accountId)
      : getCashboxById(state.accountId)
    : undefined;
  const editing = Boolean(existing);
  const bankExisting =
    isBank && existing ? getBankAccountById(existing.id) : undefined;

  const [code, setCode] = useState(existing?.code ?? "");
  const [nameEn, setNameEn] = useState(existing?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(existing?.nameAr ?? "");
  const [currency, setCurrency] = useState<FinCurrency>(
    existing?.currency ?? "USD",
  );
  const [bankName, setBankName] = useState(bankExisting?.bankName ?? "");
  const [accountNumber, setAccountNumber] = useState(
    bankExisting?.accountNumber ?? "",
  );
  const [opening, setOpening] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">(
    existing?.status ?? "active",
  );
  const [error, setError] = useState("");

  const canSave = Boolean(
    (editing || code.trim()) && nameEn.trim() && nameAr.trim(),
  );

  function submit() {
    run(() => {
      setError("");
      try {
        if (existing) {
          if (isBank)
            updateBankAccount(existing.id, {
              nameEn,
              nameAr,
              bankName,
              accountNumber,
              status,
            });
          else updateCashbox(existing.id, { nameEn, nameAr, status });
        } else if (isBank) {
          createBankAccount({
            code,
            nameEn,
            nameAr,
            bankName,
            accountNumber,
            currency,
            status,
            openingBalance: opening,
          });
        } else {
          createCashbox({
            code,
            nameEn,
            nameAr,
            currency,
            status,
            openingBalance: opening,
          });
        }
      } catch (e) {
        setError(finDialogError(locale, e));
        return;
      }
      toast.push(
        tfr(locale, editing ? "fr.d.ok.accountUpdated" : "fr.d.ok.account"),
      );
      onClose();
    });
  }

  const titleKey: FinancialReportsKey = editing
    ? isBank
      ? "fr.d.editBank"
      : "fr.d.editCashbox"
    : isBank
      ? "fr.d.newBank"
      : "fr.d.newCashbox";

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tfr(locale, titleKey)}
      subtitle={existing ? <span dir="ltr">{existing.code}</span> : undefined}
      size="lg"
      variant="brand"
      icon={<DialogIcon>{isBank ? <Building2 /> : <Banknote />}</DialogIcon>}
      footer={
        <Footer
          onCancel={onClose}
          actions={[
            {
              label: tfr(locale, "fr.d.save"),
              onClick: submit,
              primary: true,
              disabled: !canSave,
            },
          ]}
        />
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field
          label={tfr(locale, "fr.d.code")}
          required={!editing}
          hint={editing ? tfr(locale, "fr.d.lockedHint") : undefined}
        >
          <input
            className={fieldClass}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={editing}
            dir="ltr"
            maxLength={24}
          />
        </Field>
        <Field label={tfr(locale, "fr.currency")}>
          <Pills
            value={currency}
            disabled={editing}
            label={tfr(locale, "fr.currency")}
            onChange={setCurrency}
            options={[
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
          />
        </Field>
        <Field label={tfr(locale, "fr.d.nameEn")} required>
          <input
            className={fieldClass}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            dir="ltr"
          />
        </Field>
        <Field label={tfr(locale, "fr.d.nameAr")} required>
          <input
            className={fieldClass}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            dir="rtl"
          />
        </Field>
        {isBank ? (
          <>
            <Field label={tfr(locale, "fr.d.bankName")}>
              <input
                className={fieldClass}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
            </Field>
            <Field label={tfr(locale, "fr.d.accountNumber")}>
              <input
                className={fieldClass}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                dir="ltr"
              />
            </Field>
          </>
        ) : null}
        {editing ? null : (
          <Field label={tfr(locale, "fr.d.openingBalance")}>
            <input
              className={fieldClass}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              dir="ltr"
            />
          </Field>
        )}
        <Field label={tfr(locale, "fr.d.status")}>
          <Pills
            value={status}
            label={tfr(locale, "fr.d.status")}
            onChange={setStatus}
            options={[
              { id: "active", label: tfr(locale, "fr.active") },
              { id: "inactive", label: tfr(locale, "fr.inactive") },
            ]}
          />
        </Field>
        {error ? (
          <div className="sm:col-span-2" role="alert">
            <Notice tone="danger">{error}</Notice>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Host + menu ─────────────────────────── */

const FinDialogContext = createContext<
  ((state: FinDialogState) => void) | null
>(null);

/** Hosts the add / edit dialogs for every financial report page. */
export function FinDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinDialogState | null>(null);
  return (
    <FinDialogContext.Provider value={setState}>
      {children}
      <FinDialogs state={state} onClose={() => setState(null)} />
    </FinDialogContext.Provider>
  );
}

/** Opens a financial dialog; a no-op outside `FinDialogProvider`. */
export function useFinDialog(): (state: FinDialogState) => void {
  return useContext(FinDialogContext) ?? (() => {});
}

function FinDialogs({
  state,
  onClose,
}: {
  state: FinDialogState | null;
  onClose: () => void;
}) {
  if (!state) return null;
  if (state.kind === "voucher")
    return (
      <VoucherDialog
        key={state.voucherId ?? state.type}
        state={state}
        onClose={onClose}
      />
    );
  if (state.kind === "transfer")
    return <TransferDialog state={state} onClose={onClose} />;
  return (
    <AccountDialog
      key={state.accountId ?? state.account}
      state={state}
      onClose={onClose}
    />
  );
}

type MenuItem = {
  id: string;
  label: FinancialReportsKey;
  icon: ReactNode;
  state: FinDialogState;
};

export const NEW_MENU_ALL: readonly MenuItem[] = [
  {
    id: "receipt",
    label: "fr.d.newReceipt",
    icon: <ArrowDownLeft className="size-4 rtl:-scale-x-100" />,
    state: { kind: "voucher", type: "receipt" },
  },
  {
    id: "payment",
    label: "fr.d.newPayment",
    icon: <ArrowUpRight className="size-4 rtl:-scale-x-100" />,
    state: { kind: "voucher", type: "payment" },
  },
  {
    id: "transfer",
    label: "fr.d.transfer",
    icon: <ArrowLeftRight className="size-4" />,
    state: { kind: "transfer" },
  },
  {
    id: "cashbox",
    label: "fr.d.newCashbox",
    icon: <Banknote className="size-4" />,
    state: { kind: "account", account: "cash" },
  },
  {
    id: "bank",
    label: "fr.d.newBank",
    icon: <Building2 className="size-4" />,
    state: { kind: "account", account: "bank" },
  },
];

const MENU_WIDTH = 216;

/** White banner button with a dropdown of add actions. */
export function NewOperationMenu({
  items = NEW_MENU_ALL,
}: {
  items?: readonly MenuItem[];
}) {
  const { locale } = useLocale();
  const onPick = useFinDialog();
  const mounted = useClientMounted();
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const open = coords !== null;

  function toggle() {
    if (open || !triggerRef.current) {
      setCoords(null);
      return;
    }
    // Portaled + fixed: the navy banner clips overflow.
    const r = triggerRef.current.getBoundingClientRect();
    const width = MENU_WIDTH;
    const rtl = document.documentElement.dir === "rtl";
    const left = Math.min(
      Math.max(rtl ? r.left : r.right - width, 8),
      window.innerWidth - width - 8,
    );
    setCoords({ top: r.bottom + 6, left });
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setCoords(null);
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !triggerRef.current?.contains(t))
        close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  // Treasury entry exposes cash detail (TA2-CVP-01-05) — hide for restricted roles.
  if (!mounted || !canViewCostClass("cash_detail") || items.length === 0)
    return null;

  if (items.length === 1) {
    const only = items[0]!;
    return (
      <button
        type="button"
        className={BANNER_BUTTON_CLASS}
        onClick={() => onPick(only.state)}
      >
        <Plus className="size-4" aria-hidden />
        <span className="hidden sm:inline">{tfr(locale, only.label)}</span>
      </button>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={BANNER_BUTTON_CLASS}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <Plus className="size-4" aria-hidden />
        <span className="hidden sm:inline">{tfr(locale, "fr.d.new")}</span>
        <ChevronDown
          className={cn(
            "size-3.5 am-transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {coords
        ? createPortal(
            <div
              ref={panelRef}
              role="menu"
              style={{ top: coords.top, left: coords.left, width: MENU_WIDTH }}
              className="am-surface-panel fixed z-[80] overflow-hidden rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-lg)]"
            >
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setCoords(null);
                    onPick(it.state);
                  }}
                  className="am-focus-ring flex w-full items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-[var(--am-text-primary)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))]"
                >
                  <span className="inline-flex size-7 items-center justify-center rounded-[7px] bg-[color-mix(in_srgb,var(--am-blue-700)_11%,var(--am-surface-raised))] text-[var(--am-blue-700)]">
                    {it.icon}
                  </span>
                  {tfr(locale, it.label)}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** Subset of the add menu; `partyId` pre-selects the party on voucher items. */
export function pickMenu(ids: readonly string[], partyId?: string): MenuItem[] {
  return NEW_MENU_ALL.filter((m) => ids.includes(m.id)).map((m) =>
    partyId && m.state.kind === "voucher"
      ? { ...m, state: { ...m.state, partyId } }
      : m,
  );
}

/** Small icon button for row-level edit. */
export function EditIconButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="am-focus-ring inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] am-transition-colors hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)]"
    >
      <Pencil className="size-4" aria-hidden />
    </button>
  );
}

/** Row-level edit for a cash box / bank account (calls the dialog host itself). */
export function EditAccountButton({ account, accountId, code }: { account: TreasuryKind; accountId: string; code: string }) {
  const { locale } = useLocale();
  const openDialog = useFinDialog();
  return (
    <EditIconButton
      label={`${tfr(locale, "fr.d.edit")} ${code}`}
      onClick={() => openDialog({ kind: "account", account, accountId })}
    />
  );
}
