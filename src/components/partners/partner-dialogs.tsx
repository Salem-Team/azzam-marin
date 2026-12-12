"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, CircleAlert, Trash2 } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { useToast } from "@/components/ui/toast";
import { partnerErrorMessage, tp, type PartnersKey } from "@/i18n/partners";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { convertEgpToUsd, convertUsdToEgp } from "@/lib/exchange-rates-store";
import { formatEgp, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import {
  addOwnershipScheduleEntry,
  computePostedCapitalForPartner,
  contributionAmountForOwnershipPercent,
  createPartner,
  deletePartner,
  EMPTY_PARTNER_FORM,
  getPartnerById,
  partnerHasLedger,
  setPartnerStatus,
  updatePartner,
  listOwnershipSchedule,
  listProfitDistributions,
  partnerStatement,
  partnerUnpaidEntitlement,
  peekNextPartnerCode,
  recordPartnerShare,
  recordPartnerWithdrawal,
  recordProfitDistribution,
  resolveOwnershipAsOf,
} from "@/lib/partners-capital-store";
import { buildProfitReport, profitReportTotals } from "@/lib/profit-reports";
import { useLocale } from "@/providers/locale-provider";
import type {
  ContributionShareMode,
  PartnerCapitalSummaryRow,
  PartnerFormValues,
  WithdrawalClassification,
} from "@/types/partner-capital";
import type { Locale } from "@/types/i18n";

export type PartnerDialogKind =
  | "partner"
  | "edit"
  | "delete"
  | "contribution"
  | "withdrawal"
  | "distribution"
  | "schedule";

type Currency = "USD" | "EGP";

const fieldClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

const WITHDRAWAL_CLASSES: WithdrawalClassification[] = [
  "current_account_draw",
  "advance_against_profit",
  "approved_profit_distribution",
  "capital_reduction",
];

const PAYMENT_METHODS = ["cash", "bank_transfer", "cheque"] as const;

function partnerName(row: { nameEn: string; nameAr: string }, locale: Locale) {
  return locale === "ar" ? row.nameAr || row.nameEn : row.nameEn || row.nameAr;
}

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
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </span>
      {children}
      {hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

/** Two-to-four option pill switch (share mode, currency). */
function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
  label: string;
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
          onClick={() => onChange(o.id)}
          className={cn(
            "am-focus-ring flex-1 rounded-[calc(var(--am-radius-md)-2px)] px-2.5 py-1.5 text-[12.5px] font-semibold am-transition-colors",
            value === o.id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-medium text-[var(--am-danger-600)]"
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function DialogFooter({
  onCancel,
  onSubmit,
  submitLabel,
  disabled,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel: string;
  disabled?: boolean;
}) {
  const { locale } = useLocale();
  return (
    <>
      <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onCancel}>
        {tp(locale, "ptr.dlg.cancel")}
      </button>
      <button
        type="button"
        className="am-btn am-btn--primary am-focus-ring min-w-[7.5rem]"
        onClick={onSubmit}
        disabled={disabled}
      >
        {submitLabel}
      </button>
    </>
  );
}

function usePartnerOptions(rows: readonly PartnerCapitalSummaryRow[], activeOnly = false) {
  const { locale } = useLocale();
  return useMemo(
    () =>
      rows
        .filter((r) => !activeOnly || r.status === "active")
        .map((r) => ({
          id: r.partnerId,
          label: partnerName(r, locale),
          secondary: r.partnerCode,
          keywords: `${r.nameEn} ${r.nameAr} ${r.partnerCode}`,
        })),
    [rows, locale, activeOnly],
  );
}

/** Cash / bank accounts in the selected currency (TA2-PIC-02-05). */
function useTreasuryOptions(currency: Currency) {
  const { locale } = useLocale();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  return useMemo(() => {
    const rows: { id: string; label: string; secondary?: string }[] = [
      { id: "", label: tp(locale, "ptr.f.treasuryNone") },
    ];
    for (const c of cashboxes) {
      if (c.status !== "active" || c.currency !== currency) continue;
      rows.push({
        id: `cb:${c.id}`,
        label: `${tp(locale, "ptr.f.cashbox")} · ${locale === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr}`,
        secondary: c.code,
      });
    }
    for (const b of banks) {
      if (b.status !== "active" || b.currency !== currency) continue;
      rows.push({
        id: `bk:${b.id}`,
        label: `${tp(locale, "ptr.f.bank")} · ${locale === "ar" ? b.nameAr || b.nameEn : b.nameEn || b.nameAr}`,
        secondary: b.code,
      });
    }
    return rows;
  }, [banks, cashboxes, currency, locale]);
}

function parseTreasury(value: string) {
  if (value.startsWith("cb:")) return { cashboxId: value.slice(3), bankAccountId: null };
  if (value.startsWith("bk:")) return { cashboxId: null, bankAccountId: value.slice(3) };
  return { cashboxId: null, bankAccountId: null };
}

/* ─────────────────────────── Partner profile ─────────────────────────── */

function PartnerProfileDialog({
  editId,
  onClose,
  onCreated,
}: {
  /** When set the dialog edits this partner instead of creating one. */
  editId?: string;
  onClose: () => void;
  onCreated: (partnerId: string) => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const existing = useMemo(() => (editId ? getPartnerById(editId) : undefined), [editId]);
  const [form, setForm] = useState<PartnerFormValues>(() =>
    existing
      ? {
          code: existing.code,
          nameEn: existing.nameEn,
          nameAr: existing.nameAr,
          phone: existing.phone,
          email: existing.email,
          addressEn: existing.addressEn,
          addressAr: existing.addressAr,
          entryDate: existing.entryDate,
          status: existing.status,
          notes: existing.notes,
        }
      : { ...EMPTY_PARTNER_FORM, entryDate: todayIsoDate() },
  );
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const nextCode = useMemo(() => existing?.code ?? peekNextPartnerCode(), [existing]);
  const set = (patch: Partial<PartnerFormValues>) => setForm((f) => ({ ...f, ...patch }));
  const missing = !form.nameEn.trim() || !form.nameAr.trim() || !form.phone.trim() || !form.entryDate;

  function submit() {
    setTouched(true);
    if (missing) {
      setError(tp(locale, "ptr.err.required"));
      return;
    }
    try {
      if (existing) {
        updatePartner(existing.id, form);
        toast.push(`${tp(locale, "ptr.crud.toast.updated")} · ${existing.code}`);
        onClose();
        return;
      }
      const created = createPartner(form);
      toast.push(`${tp(locale, "ptr.toast.partner")} · ${created.code}`);
      onCreated(created.id);
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  const invalid = (v: string) => touched && !v.trim();

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, existing ? "ptr.crud.editTitle" : "ptr.dlg.partner")}
      size="lg"
      footer={<DialogFooter onCancel={onClose} onSubmit={submit} submitLabel={tp(locale, "ptr.dlg.save")} />}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tp(locale, "ptr.f.code")} hint={tp(locale, "ptr.f.codeAuto")}>
          <input className={fieldClass} value={nextCode} readOnly disabled dir="ltr" />
        </Field>
        <Field label={tp(locale, "ptr.f.entryDate")} required>
          <input
            className={fieldClass}
            type="date"
            dir="ltr"
            value={form.entryDate}
            onChange={(e) => set({ entryDate: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.nameEn")} required>
          <input
            className={cn(fieldClass, invalid(form.nameEn) && "border-[var(--am-danger-600)]")}
            dir="ltr"
            value={form.nameEn}
            onChange={(e) => set({ nameEn: e.target.value })}
            autoFocus={!existing}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.nameAr")} required>
          <input
            className={cn(fieldClass, invalid(form.nameAr) && "border-[var(--am-danger-600)]")}
            dir="rtl"
            value={form.nameAr}
            onChange={(e) => set({ nameAr: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.phone")} required>
          <input
            className={cn(fieldClass, invalid(form.phone) && "border-[var(--am-danger-600)]")}
            dir="ltr"
            type="tel"
            value={form.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.email")}>
          <input
            className={fieldClass}
            dir="ltr"
            type="email"
            value={form.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.addressEn")}>
          <input
            className={fieldClass}
            dir="ltr"
            value={form.addressEn}
            onChange={(e) => set({ addressEn: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.addressAr")}>
          <input
            className={fieldClass}
            dir="rtl"
            value={form.addressAr}
            onChange={(e) => set({ addressAr: e.target.value })}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.status")}>
          <Segmented
            label={tp(locale, "ptr.f.status")}
            value={form.status}
            onChange={(status) => set({ status })}
            options={[
              { id: "active", label: tp(locale, "ptr.status.active") },
              { id: "inactive", label: tp(locale, "ptr.status.inactive") },
            ]}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.notes")} className="sm:col-span-2">
          <textarea
            className={cn(fieldClass, "min-h-[72px] resize-y")}
            value={form.notes}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </Field>
      </div>
      <div className="mt-3.5">
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Capital contribution ─────────────────────────── */

function ContributionDialog({
  rows,
  defaultPartnerId,
  onClose,
}: {
  rows: readonly PartnerCapitalSummaryRow[];
  defaultPartnerId?: string;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const options = usePartnerOptions(rows, true);
  const [partnerId, setPartnerId] = useState(defaultPartnerId ?? options[0]?.id ?? "");
  const [mode, setMode] = useState<ContributionShareMode>("amount");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [date, setDate] = useState(todayIsoDate());
  const [method, setMethod] = useState<string>("cash");
  const [treasury, setTreasury] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const treasuryOptions = useTreasuryOptions(currency);

  const derived = useMemo(() => {
    if (mode !== "percent" || !(Number(value) > 0)) return null;
    try {
      const egp = contributionAmountForOwnershipPercent(Number(value), date);
      if (currency === "USD") {
        const usd = convertEgpToUsd(egp, date);
        return usd == null ? { error: tp(locale, "ptr.err.fx-missing") } : { amount: usd };
      }
      return { amount: egp };
    } catch (e) {
      return { error: partnerErrorMessage(locale, e) };
    }
  }, [mode, value, date, currency, locale]);

  function changeCurrency(next: Currency) {
    setCurrency(next);
    setTreasury("");
  }

  function submit() {
    if (!partnerId || !(Number(value) > 0) || !date) {
      setError(tp(locale, "ptr.err.required"));
      return;
    }
    try {
      const created = recordPartnerShare({
        partnerId,
        mode,
        amount: mode === "amount" ? Number(value) : undefined,
        percent: mode === "percent" ? Number(value) : undefined,
        currency,
        contributionDate: date,
        paymentMethod: method,
        reference,
        notes,
        ...parseTreasury(treasury),
      });
      toast.push(
        `${tp(locale, "ptr.toast.contribution")} · ${formatMoney(created.amount, created.currency, locale)}`,
      );
      onClose();
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, "ptr.dlg.contribution")}
      size="lg"
      footer={<DialogFooter onCancel={onClose} onSubmit={submit} submitLabel={tp(locale, "ptr.dlg.post")} />}
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tp(locale, "ptr.f.partner")} required className="sm:col-span-2">
          <EntitySelect
            quickCreate="partner"
            className={fieldClass}
            label={tp(locale, "ptr.f.partner")}
            value={partnerId}
            options={options}
            onChange={setPartnerId}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.shareAs")}>
          <Segmented
            label={tp(locale, "ptr.f.shareAs")}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setValue("");
            }}
            options={[
              { id: "amount", label: tp(locale, "ptr.f.share.amount") },
              { id: "percent", label: tp(locale, "ptr.f.share.percent") },
            ]}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.currency")}>
          <Segmented
            label={tp(locale, "ptr.f.currency")}
            value={currency}
            onChange={changeCurrency}
            options={[
              { id: "EGP", label: "EGP" },
              { id: "USD", label: "USD" },
            ]}
          />
        </Field>
        <Field
          label={mode === "percent" ? tp(locale, "ptr.f.percent") : tp(locale, "ptr.f.amount")}
          required
          hint={
            derived && "amount" in derived && derived.amount != null ? (
              <span>
                {tp(locale, "ptr.f.derived")}:{" "}
                <span dir="ltr" className="font-semibold text-[var(--am-text-primary)]">
                  {formatMoney(derived.amount, currency, locale)}
                </span>
              </span>
            ) : derived && "error" in derived ? (
              <span className="text-[var(--am-danger-600)]">{derived.error}</span>
            ) : undefined
          }
        >
          <input
            className={fieldClass}
            type="number"
            inputMode="decimal"
            min={0}
            max={mode === "percent" ? 99.99 : undefined}
            step="any"
            dir="ltr"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.date")} required>
          <input className={fieldClass} type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={tp(locale, "ptr.f.method")}>
          <Segmented
            label={tp(locale, "ptr.f.method")}
            value={method}
            onChange={setMethod}
            options={PAYMENT_METHODS.map((m) => ({
              id: m,
              label: tp(locale, `ptr.f.method.${m}` as PartnersKey),
            }))}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.treasury")}>
          <EntitySelect
            quickCreate="cashbox"
            quickCreateCurrency={currency}
            quickCreateValue={(r) => `cb:${r.id}`}
            className={fieldClass}
            label={tp(locale, "ptr.f.treasury")}
            value={treasury}
            options={treasuryOptions}
            onChange={setTreasury}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.reference")}>
          <input className={fieldClass} dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label={tp(locale, "ptr.f.notes")}>
          <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <p className="mt-3.5 text-[11.5px] text-[var(--am-text-muted)]">{tp(locale, "ptr.cashflowNote")}</p>
      <div className="mt-2">
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Partner withdrawal ─────────────────────────── */

function WithdrawalDialog({
  rows,
  defaultPartnerId,
  onClose,
}: {
  rows: readonly PartnerCapitalSummaryRow[];
  defaultPartnerId?: string;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const options = usePartnerOptions(rows);
  const [partnerId, setPartnerId] = useState(defaultPartnerId ?? options[0]?.id ?? "");
  const [classification, setClassification] =
    useState<WithdrawalClassification>("current_account_draw");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [date, setDate] = useState(todayIsoDate());
  const [method, setMethod] = useState<string>("cash");
  const [treasury, setTreasury] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const treasuryOptions = useTreasuryOptions(currency);

  /** Ceiling (EGP base) shown for the classifications that have one. */
  const available = useMemo(() => {
    if (!partnerId) return null;
    if (classification === "capital_reduction") return computePostedCapitalForPartner(partnerId, date);
    if (classification === "approved_profit_distribution") return partnerUnpaidEntitlement(partnerId);
    return partnerStatement(partnerId, { to: date })?.outstandingDue ?? null;
  }, [partnerId, classification, date]);

  const amountEgp =
    Number(amount) > 0
      ? currency === "USD"
        ? convertUsdToEgp(Number(amount), date)
        : Number(amount)
      : null;
  const capped = classification === "capital_reduction" || classification === "approved_profit_distribution";
  const over = capped && available != null && amountEgp != null && amountEgp > available + 0.005;

  function submit() {
    if (!partnerId || !(Number(amount) > 0) || !date) {
      setError(tp(locale, "ptr.err.required"));
      return;
    }
    try {
      const created = recordPartnerWithdrawal({
        partnerId,
        amount: Number(amount),
        currency,
        withdrawalDate: date,
        classification,
        paymentMethod: method,
        reference,
        notes,
        ...parseTreasury(treasury),
      });
      toast.push(
        `${tp(locale, "ptr.toast.withdrawal")} · ${formatMoney(created.amount, created.currency, locale)}`,
      );
      onClose();
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, "ptr.dlg.withdrawal")}
      size="lg"
      footer={
        <DialogFooter onCancel={onClose} onSubmit={submit} submitLabel={tp(locale, "ptr.dlg.post")} disabled={over} />
      }
    >
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label={tp(locale, "ptr.f.partner")} required className="sm:col-span-2">
          <EntitySelect
            quickCreate="partner"
            className={fieldClass}
            label={tp(locale, "ptr.f.partner")}
            value={partnerId}
            options={options}
            onChange={setPartnerId}
          />
        </Field>

        <fieldset className="sm:col-span-2">
          <legend className="mb-1 text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tp(locale, "ptr.f.classification")}
            <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
          </legend>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
            {WITHDRAWAL_CLASSES.map((c) => {
              const active = classification === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setClassification(c)}
                  className={cn(
                    "am-focus-ring flex items-center gap-2 rounded-[var(--am-radius-md)] border px-3 py-2 text-start text-[12.5px] font-semibold am-transition-colors",
                    active
                      ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] text-[var(--am-blue-700)]"
                      : "border-[var(--am-border-default)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded-full border-2",
                      active ? "border-[var(--am-blue-700)]" : "border-[var(--am-border-strong,var(--am-border-default))]",
                    )}
                    aria-hidden
                  >
                    {active ? <span className="size-1.5 rounded-full bg-[var(--am-blue-700)]" /> : null}
                  </span>
                  {tp(locale, `ptr.f.cls.${c}` as PartnersKey)}
                </button>
              );
            })}
          </div>
        </fieldset>

        <Field label={tp(locale, "ptr.f.currency")}>
          <Segmented
            label={tp(locale, "ptr.f.currency")}
            value={currency}
            onChange={(c) => {
              setCurrency(c);
              setTreasury("");
            }}
            options={[
              { id: "EGP", label: "EGP" },
              { id: "USD", label: "USD" },
            ]}
          />
        </Field>
        <Field
          label={tp(locale, "ptr.f.amount")}
          required
          hint={
            available != null ? (
              <span className={over ? "font-semibold text-[var(--am-danger-600)]" : undefined}>
                {tp(locale, "ptr.f.available")}:{" "}
                <span dir="ltr" className="font-semibold">
                  {formatEgp(Math.max(available, 0), locale)}
                </span>
              </span>
            ) : undefined
          }
        >
          <input
            className={cn(fieldClass, over && "border-[var(--am-danger-600)]")}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            dir="ltr"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.date")} required>
          <input className={fieldClass} type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label={tp(locale, "ptr.f.method")}>
          <Segmented
            label={tp(locale, "ptr.f.method")}
            value={method}
            onChange={setMethod}
            options={PAYMENT_METHODS.map((m) => ({
              id: m,
              label: tp(locale, `ptr.f.method.${m}` as PartnersKey),
            }))}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.treasury")}>
          <EntitySelect
            quickCreate="cashbox"
            quickCreateCurrency={currency}
            quickCreateValue={(r) => `cb:${r.id}`}
            className={fieldClass}
            label={tp(locale, "ptr.f.treasury")}
            value={treasury}
            options={treasuryOptions}
            onChange={setTreasury}
          />
        </Field>
        <Field label={tp(locale, "ptr.f.reference")}>
          <input className={fieldClass} dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label={tp(locale, "ptr.f.notes")} className="sm:col-span-2">
          <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <p className="mt-3.5 text-[11.5px] text-[var(--am-text-muted)]">{tp(locale, "ptr.cashflowNote")}</p>
      <div className="mt-2">
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Profit distribution ─────────────────────────── */

function DistributionDialog({
  rows,
  onClose,
}: {
  rows: readonly PartnerCapitalSummaryRow[];
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const fiscalYears = useFiscalYears();
  const distributedFy = useMemo(
    () => new Set(listProfitDistributions().map((d) => d.fiscalYearId)),
    [],
  );
  const sortedFy = useMemo(
    () => [...fiscalYears].sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [fiscalYears],
  );
  const firstOpen = sortedFy.find((y) => !distributedFy.has(y.id)) ?? sortedFy[0];
  // Fiscal years may hydrate after open — derive the default instead of freezing it.
  const [pickedFyId, setFyId] = useState("");
  const fyId = pickedFyId || firstOpen?.id || "";
  const fy = sortedFy.find((y) => y.id === fyId);
  const today = todayIsoDate();
  const [pickedDate, setDate] = useState("");
  const date = pickedDate || (fy ? (fy.endDate < today ? fy.endDate : today) : today);
  const [distributable, setDistributable] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** TA2-PIC-04-04: company profit shown separately (gross estimate, EGP). */
  const companyProfit = useMemo(() => {
    if (!fy) return null;
    try {
      const totals = profitReportTotals(
        buildProfitReport({
          start: new Date(`${fy.startDate}T00:00:00`),
          end: new Date(`${fy.endDate}T23:59:59`),
          preset: "custom",
        }),
      );
      return convertUsdToEgp(totals.estimatedProfit, fy.endDate);
    } catch {
      return null;
    }
  }, [fy]);

  const ownership = useMemo(() => resolveOwnershipAsOf(date), [date]);
  const ownershipTotal = Object.values(ownership).reduce((s, v) => s + v, 0);
  const amount = Number(distributable) > 0 ? Number(distributable) : 0;
  const allocation = rows
    .filter((r) => ownership[r.partnerId] != null)
    .map((r) => ({
      row: r,
      pct: ownership[r.partnerId]!,
      value: Math.round(((amount * ownership[r.partnerId]!) / 100) * 100) / 100,
    }))
    .sort((a, b) => b.pct - a.pct);
  const duplicate = fy ? distributedFy.has(fy.id) : false;
  const base100 = Math.abs(ownershipTotal - 100) <= 0.05;

  function selectFy(id: string) {
    setFyId(id);
    const next = sortedFy.find((y) => y.id === id);
    if (next) setDate(next.endDate < today ? next.endDate : today);
  }

  function submit() {
    if (!fy) {
      setError(tp(locale, "ptr.err.no-fy"));
      return;
    }
    if (!(amount > 0)) {
      setError(tp(locale, "ptr.err.invalid-amount"));
      return;
    }
    try {
      recordProfitDistribution({
        fiscalYearId: fy.id,
        fiscalYearCode: fy.code,
        distributableProfit: amount,
        currency: "EGP",
        distributionDate: date,
        notes,
      });
      toast.push(`${tp(locale, "ptr.toast.distribution")} · ${fy.code}`);
      onClose();
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, "ptr.dlg.distribution")}
      size="xl"
      footer={
        <DialogFooter
          onCancel={onClose}
          onSubmit={submit}
          submitLabel={tp(locale, "ptr.dlg.approve")}
          disabled={!confirmed || duplicate || !base100 || !(amount > 0)}
        />
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          {sortedFy.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--am-text-primary)]">
                <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
                {tp(locale, "ptr.f.noFy")}
              </p>
              <Link href="/fiscal-years" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
                {tp(locale, "ptr.f.createFy")}
              </Link>
            </div>
          ) : null}
          <Field
            label={tp(locale, "ptr.f.fiscalYear")}
            required
            hint={
              duplicate ? (
                <span className="font-semibold text-[var(--am-danger-600)]">
                  {tp(locale, "ptr.f.alreadyDistributed")}
                </span>
              ) : undefined
            }
          >
            <SearchableEntitySelect
              className={fieldClass}
              label={tp(locale, "ptr.f.fiscalYear")}
              value={fyId}
              options={sortedFy.map((y) => ({
                id: y.id,
                label: `${y.code} · ${locale === "ar" ? y.nameAr || y.nameEn : y.nameEn || y.nameAr}`,
                secondary: distributedFy.has(y.id) ? "✓" : undefined,
              }))}
              onChange={selectFy}
            />
          </Field>
          <Field label={tp(locale, "ptr.f.date")} required>
            <input className={fieldClass} type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>

          <div className="rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
            <p className="text-[11.5px] font-medium text-[var(--am-text-secondary)]">
              {tp(locale, "ptr.f.companyProfit")}
            </p>
            <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {companyProfit == null ? "—" : formatEgp(companyProfit, locale)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">
              {tp(locale, "ptr.f.companyProfitNote")}
            </p>
          </div>

          <Field label={tp(locale, "ptr.f.distributable")} required hint={tp(locale, "ptr.egpBase")}>
            <input
              className={cn(fieldClass, "text-[15px] font-semibold")}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              dir="ltr"
              value={distributable}
              onChange={(e) => setDistributable(e.target.value)}
            />
          </Field>
          {companyProfit != null && amount > 0 ? (
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {tp(locale, "ptr.f.retained")}:{" "}
              <span
                dir="ltr"
                className={cn(
                  "font-semibold tabular-nums",
                  companyProfit - amount < 0 ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-primary)]",
                )}
              >
                {formatEgp(companyProfit - amount, locale)}
              </span>
            </p>
          ) : null}
          <Field label={tp(locale, "ptr.f.notes")}>
            <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
              {tp(locale, "ptr.f.allocation")}
            </p>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                base100
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                  : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
              )}
              dir="ltr"
            >
              {base100 ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5" aria-hidden />}
              {formatShare(ownershipTotal, locale)}
            </span>
          </div>
          <div className="overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
            {allocation.length === 0 ? (
              <p className="px-3 py-6 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                {tp(locale, "ptr.err.no-ownership")}
              </p>
            ) : (
              <table className="w-full text-[12.5px]">
                <tbody>
                  {allocation.map(({ row, pct, value }) => (
                    <tr key={row.partnerId} className="border-b border-[var(--am-border-default)] last:border-b-0">
                      <td className="px-3 py-2">
                        <p className="font-semibold text-[var(--am-text-primary)]">{partnerName(row, locale)}</p>
                        <p className="text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {row.partnerCode}
                        </p>
                      </td>
                      <td className="w-[38%] px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                            <span
                              className="block h-full rounded-full bg-[var(--am-blue-700)]"
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </span>
                          <span className="w-12 shrink-0 text-end font-semibold tabular-nums" dir="ltr">
                            {formatShare(pct, locale)}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatEgp(value, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <label className="mt-1 flex cursor-pointer items-start gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2.5 text-[12.5px] font-medium text-[var(--am-text-primary)]">
            <input
              type="checkbox"
              className="am-focus-ring mt-0.5 size-4 shrink-0 accent-[var(--am-blue-700)]"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {tp(locale, "ptr.f.confirmApproval")}
          </label>
        </div>
      </div>
      <div className="mt-3.5">
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Ownership schedule ─────────────────────────── */

function ScheduleDialog({
  rows,
  onClose,
}: {
  rows: readonly PartnerCapitalSummaryRow[];
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const history = useMemo(() => [...listOwnershipSchedule()].reverse(), []);
  const [date, setDate] = useState(todayIsoDate());
  const [values, setValues] = useState<Record<string, string>>(() => {
    const base = history[0]?.partnerPercentages ?? resolveOwnershipAsOf(todayIsoDate());
    const out: Record<string, string> = {};
    for (const r of rows) out[r.partnerId] = base[r.partnerId] != null ? String(base[r.partnerId]) : "";
    return out;
  });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const total = Object.values(values).reduce((s, v) => s + (Number(v) || 0), 0);
  const ok = Math.abs(total - 100) <= 0.01;

  function submit() {
    const partnerPercentages: Record<string, number> = {};
    for (const [id, v] of Object.entries(values)) {
      const n = Number(v);
      if (n > 0) partnerPercentages[id] = n;
    }
    try {
      addOwnershipScheduleEntry({ effectiveDate: date, partnerPercentages, notes });
      toast.push(tp(locale, "ptr.toast.schedule"));
      onClose();
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, "ptr.dlg.schedule")}
      size="lg"
      footer={
        <DialogFooter onCancel={onClose} onSubmit={submit} submitLabel={tp(locale, "ptr.dlg.save")} disabled={!ok} />
      }
    >
      <div className="flex flex-col gap-3.5">
        <Field label={tp(locale, "ptr.f.effectiveDate")} required className="sm:max-w-[16rem]">
          <input className={fieldClass} type="date" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
          {rows.map((r) => (
            <div
              key={r.partnerId}
              className="flex items-center justify-between gap-3 border-b border-[var(--am-border-default)] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[var(--am-text-primary)]">{partnerName(r, locale)}</p>
                <p className="text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                  {r.partnerCode}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5" dir="ltr">
                <input
                  aria-label={`${partnerName(r, locale)} %`}
                  className={cn(fieldClass, "w-24 text-end")}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  step="any"
                  value={values[r.partnerId] ?? ""}
                  onChange={(e) => setValues((v) => ({ ...v, [r.partnerId]: e.target.value }))}
                />
                <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">%</span>
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between bg-[var(--am-surface-page)] px-3 py-2.5">
            <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
              {tp(locale, "ptr.f.scheduleTotal")}
            </span>
            <span
              dir="ltr"
              className={cn(
                "inline-flex items-center gap-1 text-[13px] font-extrabold tabular-nums",
                ok ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
              )}
            >
              {ok ? <CheckCircle2 className="size-4" aria-hidden /> : <CircleAlert className="size-4" aria-hidden />}
              {formatShare(total, locale)}
            </span>
          </div>
        </div>
        <Field label={tp(locale, "ptr.f.notes")}>
          <input className={fieldClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {history.length > 0 ? (
          <ul className="flex flex-col gap-1 text-[12px] text-[var(--am-text-secondary)]">
            {history.slice(0, 4).map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-x-2">
                <span dir="ltr" className="font-semibold text-[var(--am-text-primary)]">
                  {formatIsoDate(h.effectiveDate, locale)}
                </span>
                <span dir="ltr">
                  {Object.entries(h.partnerPercentages)
                    .map(([id, pct]) => `${rows.find((r) => r.partnerId === id)?.partnerCode ?? id} ${pct}%`)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Delete partner ─────────────────────────── */

function DeletePartnerDialog({
  partnerId,
  onClose,
  onDeleted,
}: {
  partnerId: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const partner = useMemo(() => getPartnerById(partnerId), [partnerId]);
  const blocked = useMemo(() => partnerHasLedger(partnerId), [partnerId]);
  const [error, setError] = useState<string | null>(null);
  if (!partner) return null;
  const name = partnerName(partner, locale);

  function remove() {
    try {
      deletePartner(partnerId);
      toast.push(`${tp(locale, "ptr.crud.toast.deleted")} · ${partner!.code}`);
      onDeleted();
    } catch (e) {
      setError(partnerErrorMessage(locale, e));
    }
  }

  function deactivate() {
    setPartnerStatus(partnerId, "inactive");
    toast.push(tp(locale, "ptr.d.toast.status"));
    onClose();
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      title={tp(locale, "ptr.crud.deleteTitle")}
      size="md"
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tp(locale, "ptr.dlg.cancel")}
          </button>
          {blocked ? (
            partner.status === "active" ? (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={deactivate}>
                {tp(locale, "ptr.crud.deactivateInstead")}
              </button>
            ) : null
          ) : (
            <button
              type="button"
              className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]"
              onClick={remove}
            >
              <Trash2 className="size-4" aria-hidden />
              {tp(locale, "ptr.crud.delete")}
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          className={cn(
            "inline-flex size-12 items-center justify-center rounded-full",
            blocked
              ? "bg-[color-mix(in_srgb,var(--am-warning-600)_15%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
              : "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
          )}
        >
          {blocked ? <CircleAlert className="size-6" aria-hidden /> : <Trash2 className="size-6" aria-hidden />}
        </span>
        <p className="text-[14px] font-bold text-[var(--am-text-primary)]">
          {name} <span dir="ltr" className="text-[var(--am-text-muted)]">· {partner.code}</span>
        </p>
        <p className="max-w-sm text-[12.5px] leading-relaxed text-[var(--am-text-secondary)]">
          {tp(locale, blocked ? "ptr.crud.deleteBlocked" : "ptr.crud.deleteConfirm")}
        </p>
        <ErrorLine message={error} />
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Host ─────────────────────────── */

export function PartnerDialogs({
  kind,
  rows,
  partnerId,
  onClose,
  onOpen,
  onDeleted,
}: {
  kind: PartnerDialogKind | null;
  rows: readonly PartnerCapitalSummaryRow[];
  partnerId?: string;
  onClose: () => void;
  onOpen: (kind: PartnerDialogKind, partnerId?: string) => void;
  /** Called after a partner is deleted (defaults to closing). */
  onDeleted?: () => void;
}) {
  if (kind === "edit" && partnerId) {
    return <PartnerProfileDialog editId={partnerId} onClose={onClose} onCreated={onClose} />;
  }
  if (kind === "delete" && partnerId) {
    return <DeletePartnerDialog partnerId={partnerId} onClose={onClose} onDeleted={onDeleted ?? onClose} />;
  }
  if (kind === "partner") {
    return (
      <PartnerProfileDialog
        onClose={onClose}
        // Guided flow: a new partner goes straight to the capital contribution.
        onCreated={(id) => onOpen("contribution", id)}
      />
    );
  }
  if (kind === "contribution") {
    return <ContributionDialog rows={rows} defaultPartnerId={partnerId} onClose={onClose} />;
  }
  if (kind === "withdrawal") {
    return <WithdrawalDialog rows={rows} defaultPartnerId={partnerId} onClose={onClose} />;
  }
  if (kind === "distribution") return <DistributionDialog rows={rows} onClose={onClose} />;
  if (kind === "schedule") return <ScheduleDialog rows={rows} onClose={onClose} />;
  return null;
}
