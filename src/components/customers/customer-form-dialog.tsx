"use client";

import { useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  BadgeDollarSign,
  Check,
  CircleAlert,
  Contact,
  Globe2,
  Hash,
  IdCard,
  Mail,
  MapPin,
  MessageCircle,
  NotebookPen,
  Pencil,
  Phone,
  Plus,
  UserPlus,
} from "lucide-react";

import { avatarColor, splitParts } from "@/components/customers/customers-overview";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { customerErrorMessage, tcu, type CustomersKey } from "@/i18n/customers";
import { cn } from "@/lib/cn";
import { buildCustomerHistorySummary } from "@/lib/customer-ar";
import { CUSTOMER_COUNTRY_CODES } from "@/lib/customers-csv-import";
import {
  createCustomer,
  customerToForm,
  EMPTY_CUSTOMER_FORM,
  getCustomerById,
  isCustomerCodeTaken,
  peekNextCustomerCode,
  updateCustomer,
} from "@/lib/customers-store";
import { formatCount, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { CustomerFormValues } from "@/types/customer";
import type { Locale } from "@/types/i18n";
import { useFieldLabel } from "@/components/ui/use-field-label";

type FieldKey = keyof CustomerFormValues;
type Errors = Partial<Record<FieldKey, string>>;
type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function countryLabel(code: string, locale: Locale): string {
  const key = `cu.country.${code}` as CustomersKey;
  return tcu(locale, key) === key ? code : tcu(locale, key);
}

function validate(values: CustomerFormValues, locale: Locale, exceptId?: string): Errors {
  const errors: Errors = {};
  if (!values.nameEn.trim()) errors.nameEn = tcu(locale, "cu.err.name-en");
  if (!values.nameAr.trim()) errors.nameAr = tcu(locale, "cu.err.name-ar");
  if (values.email.trim() && !EMAIL_RE.test(values.email.trim())) errors.email = tcu(locale, "cu.err.bad-email");
  if (values.code.trim() && isCustomerCodeTaken(values.code, exceptId)) errors.code = tcu(locale, "cu.err.duplicate-code");
  return errors;
}

/* ─────────────────────────── Field primitives ─────────────────────────── */

const inputBase =
  "am-focus-ring h-10 w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function Field({
  label,
  required,
  hint,
  error,
  className,
  trailing,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
          {label}
          {required ? <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>*</span> : null}
        </span>
        {trailing}
      </div>
      {children}
      {error ? (
        <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </div>
  );
}

function IconInput({
  icon: Icon,
  invalid,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: IconType; invalid?: boolean }) {
  return (
    <div className="relative">
      <Icon
        className={cn(
          "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2",
          invalid ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
        )}
        aria-hidden
      />
      <input
        {...props}
        aria-invalid={invalid || undefined}
        className={cn(
          inputBase,
          "ps-9 pe-3",
          invalid
            ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
            : "border-[var(--am-border-default)]",
          className,
        )}
      />
    </div>
  );
}

function SectionCard({
  step,
  icon: Icon,
  title,
  children,
}: {
  step: number;
  icon: IconType;
  title: string;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/3
        </span>
      </header>
      <div className="grid gap-3.5 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/* ─────────────────────────── Live preview ─────────────────────────── */

function PreviewCard({
  values,
  code,
  customerId,
  since,
}: {
  values: CustomerFormValues;
  code: string;
  customerId?: string;
  since?: string;
}) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const secondary = (locale === "ar" ? values.nameEn : values.nameAr).trim();
  const active = values.status === "active";
  const color = avatarColor(customerId ?? code);
  const checks: { key: CustomersKey; ok: boolean }[] = [
    { key: "cu.f.check.names", ok: Boolean(values.nameEn.trim() && values.nameAr.trim()) },
    { key: "cu.f.check.contact", ok: Boolean(values.phone.trim() || values.email.trim()) },
    { key: "cu.f.check.address", ok: Boolean(values.addressEn.trim() || values.addressAr.trim()) },
    { key: "cu.f.check.tax", ok: Boolean(values.taxId.trim()) },
  ];
  const pct = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const account = useMemo(() => (customerId ? buildCustomerHistorySummary(customerId) : null), [customerId]);
  const contacts: { icon: IconType; value: string }[] = [
    { icon: Phone, value: values.phone },
    { icon: MessageCircle, value: values.whatsapp },
    { icon: Mail, value: values.email },
  ].filter((c) => c.value.trim());

  return (
    <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex">
      <p className="hidden text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)] lg:block">
        {tcu(locale, "cu.f.preview")}
      </p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative h-14 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
        </div>
        <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
          <span
            className="inline-flex size-16 items-center justify-center rounded-full text-[24px] font-bold text-white ring-4 ring-[var(--am-surface-raised)] am-transition-colors"
            style={{ background: primary ? color : "var(--am-text-muted)" }}
            aria-hidden
          >
            {primary ? primary.charAt(0).toUpperCase() : <UserPlus className="size-7" aria-hidden />}
          </span>
          <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--am-text-primary)]">
            {primary || tcu(locale, "cu.f.unnamed")}
          </p>
          {secondary ? (
            <p className="line-clamp-1 text-[12px] font-medium text-[var(--am-text-secondary)]" dir={locale === "ar" ? "ltr" : "rtl"}>
              {secondary}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-text-primary)]" dir="ltr">
              {code}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
                active
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                  : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
              )}
            >
              <span className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
              {tcu(locale, active ? "cu.status.active" : "cu.status.inactive")}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <Globe2 className="size-3" aria-hidden />
              {countryLabel(values.countryCode, locale)}
            </span>
          </div>
        </div>
        <div className="border-t border-[var(--am-border-default)] px-4 py-3">
          {contacts.length === 0 ? (
            <p className="text-center text-[11.5px] font-medium text-[var(--am-text-muted)]">{tcu(locale, "cu.f.noContact")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {contacts.map(({ icon: Icon, value }, i) => (
                <li key={i} className="flex min-w-0 items-center gap-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
                  <Icon className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                  <span className="truncate" dir="ltr">
                    {value}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {account ? (
          <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
            <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, "cu.d.kpi.outstanding")}</p>
              <p className="truncate text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                {splitParts({ USD: account.outstandingUsd, EGP: account.outstandingEgp }, locale).primary}
              </p>
            </div>
            <div className="px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, "cu.d.kpi.invoiced")}</p>
              <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">
                {formatCount(account.invoiceCount, locale)} <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tcu(locale, "cu.d.kpi.invoices")}</span>
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 lg:block">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{tcu(locale, "cu.f.completeness")}</p>
          <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {pct}%
          </p>
        </div>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
          <span
            className="block h-full rounded-full am-transition-colors"
            style={{ width: `${pct}%`, background: pct === 100 ? "var(--am-success-600)" : "var(--am-blue-700)" }}
          />
        </span>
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
                {tcu(locale, c.key)}
                {c.key === "cu.f.check.tax" ? ` · ${tcu(locale, "cu.f.optional")}` : ""}
              </span>
            </li>
          ))}
        </ul>
        {since ? (
          <p className="mt-3 border-t border-[var(--am-border-default)] pt-2.5 text-[11px] text-[var(--am-text-muted)]">
            {tcu(locale, "cu.d.since")} <span dir="ltr">{formatIsoDate(since, locale)}</span>
          </p>
        ) : null}
      </div>
    </aside>
  );
}

function MobileSummary({ values, code, customerId }: { values: CustomerFormValues; code: string; customerId?: string }) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const active = values.status === "active";
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 lg:hidden">
      <span
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white"
        style={{ background: primary ? avatarColor(customerId ?? code) : "var(--am-text-muted)" }}
        aria-hidden
      >
        {primary ? primary.charAt(0).toUpperCase() : <UserPlus className="size-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{primary || tcu(locale, "cu.f.unnamed")}</p>
        <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]">
          <span className="font-mono font-bold" dir="ltr">{code}</span>
          <span aria-hidden>·</span>
          <span className={cn("inline-flex items-center gap-1 font-semibold", active ? "text-[var(--am-success-600)]" : "")}>
            <span className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
            {tcu(locale, active ? "cu.status.active" : "cu.status.inactive")}
          </span>
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

export function CustomerFormDialog({
  customerId,
  onClose,
  onSaved,
}: {
  customerId?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const existing = customerId ? getCustomerById(customerId) : undefined;
  const initial = useMemo<CustomerFormValues>(
    () => (existing ? customerToForm(existing) : { ...EMPTY_CUSTOMER_FORM }),
    // Snapshot once per opened record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [customerId],
  );
  const [values, setValues] = useState<CustomerFormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [nextCode, setNextCode] = useState(() => peekNextCustomerCode());
  const [whatsSame, setWhatsSame] = useState(
    () => Boolean(initial.phone) && initial.phone === initial.whatsapp,
  );

  const errors = validate(values, locale, existing?.id);
  const show = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const dirty = (Object.keys(values) as FieldKey[]).some((k) => values[k] !== initial[k]);
  const displayCode = values.code.trim().toUpperCase() || existing?.code || nextCode;

  function set<K extends FieldKey>(key: K, value: CustomerFormValues[K]) {
    setConfirmDiscard(false);
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === "phone" && whatsSame) next.whatsapp = value as string;
      return next;
    });
  }
  const touch = (k: FieldKey) => setTouched((t) => ({ ...t, [k]: true }));

  function requestClose(): boolean {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save(addAnother: boolean) {
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(errors).length > 0) {
      const first = formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']");
      first?.focus();
      return;
    }
    try {
      const saved = existing ? updateCustomer(existing.id, values) : createCustomer(values);
      toast.push(tcu(locale, existing ? "cu.toast.updated" : "cu.toast.created"));
      if (addAnother && !existing) {
        setValues({ ...EMPTY_CUSTOMER_FORM });
        setTouched({});
        setSubmitted(false);
        setWhatsSame(false);
        setNextCode(peekNextCustomerCode());
        formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
        return;
      }
      onClose();
      if (saved) onSaved?.(saved.id);
    } catch (err) {
      setSaveError(customerErrorMessage(locale, err));
    }
  }

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tcu(locale, "cu.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tcu(locale, "cu.f.keepEditing")}
        </button>
        <button
          type="button"
          className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95"
          onClick={onClose}
        >
          {tcu(locale, "cu.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
          Ctrl
        </kbd>
        +
        <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
          Enter
        </kbd>
        {tcu(locale, "cu.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tcu(locale, "cu.f.cancel")}
        </button>
        {!existing ? (
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => save(true)}>
            <Plus className="size-4" aria-hidden />
            {tcu(locale, "cu.f.saveAnother")}
          </button>
        ) : null}
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => save(false)}>
          <Check className="size-4" aria-hidden />
          {tcu(locale, "cu.f.save")}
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
      icon={existing ? <Pencil className="size-[18px]" aria-hidden /> : <UserPlus className="size-5" aria-hidden />}
      title={tcu(locale, existing ? "cu.f.title.edit" : "cu.f.title.create")}
      subtitle={
        <span dir="auto">
          <span dir="ltr" className="font-bold text-white">
            {displayCode}
          </span>
          {" · "}
          {existing ? (locale === "ar" ? existing.nameAr : existing.nameEn) : tcu(locale, "cu.f.subtitle.new")}
        </span>
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            save(false);
          }
        }}
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        <PreviewCard values={values} code={displayCode} customerId={existing?.id} since={existing?.createdAt} />

        <div className="flex min-w-0 flex-col gap-3.5">
          {saveError ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
            >
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              {saveError}
            </p>
          ) : null}

          <MobileSummary values={values} code={displayCode} customerId={existing?.id} />

          <SectionCard step={1} icon={IdCard} title={tcu(locale, "cu.f.section.identity")}>
            <Field label={tcu(locale, "cu.f.nameEn")} required error={show("nameEn")}>
              <IconInput
                icon={Contact}
                dir="ltr"
                autoComplete="organization"
                value={values.nameEn}
                invalid={Boolean(show("nameEn"))}
                onChange={(e) => set("nameEn", e.target.value)}
                onBlur={() => touch("nameEn")}
              />
            </Field>
            <Field label={tcu(locale, "cu.f.nameAr")} required error={show("nameAr")}>
              <IconInput
                icon={Contact}
                dir="rtl"
                value={values.nameAr}
                invalid={Boolean(show("nameAr"))}
                onChange={(e) => set("nameAr", e.target.value)}
                onBlur={() => touch("nameAr")}
              />
            </Field>
            <Field
              label={tcu(locale, "cu.f.code")}
              error={show("code") ?? (values.code.trim() ? errors.code : undefined)}
              hint={
                existing ? undefined : (
                  <>
                    {tcu(locale, "cu.f.codeAuto")}: <span className="font-mono font-bold" dir="ltr">{nextCode}</span>
                  </>
                )
              }
            >
              <IconInput
                icon={Hash}
                dir="ltr"
                className="font-mono uppercase"
                placeholder={existing ? undefined : nextCode}
                value={values.code}
                invalid={Boolean(values.code.trim() && errors.code)}
                onChange={(e) => set("code", e.target.value)}
                onBlur={() => touch("code")}
              />
            </Field>
            <Field label={tcu(locale, "cu.f.country")}>
              <SearchableEntitySelect
                className="w-full"
                label={tcu(locale, "cu.f.country")}
                value={values.countryCode}
                onChange={(id) => set("countryCode", id as CustomerFormValues["countryCode"])}
                options={CUSTOMER_COUNTRY_CODES.map((c) => ({ id: c, label: `${countryLabel(c, locale)} · ${c}` }))}
                searchPlaceholder={tcu(locale, "cu.f.searchCountry")}
              />
            </Field>
            <Field label={tcu(locale, "cu.f.status")} className="sm:col-span-2">
              <div
                role="radiogroup"
                aria-label={tcu(locale, "cu.f.status")}
                className="grid grid-cols-2 gap-2 sm:max-w-sm"
              >
                {(["active", "inactive"] as const).map((st) => {
                  const on = values.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set("status", st)}
                      className={cn(
                        "am-focus-ring flex h-10 items-center justify-center gap-2 rounded-[10px] border text-[12.5px] font-bold am-transition-colors",
                        on
                          ? st === "active"
                            ? "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                            : "border-[var(--am-text-secondary)] bg-[var(--am-surface-page)] text-[var(--am-text-primary)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <span
                        className={cn(
                          "size-2 rounded-full",
                          st === "active" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]",
                        )}
                        aria-hidden
                      />
                      {tcu(locale, st === "active" ? "cu.status.active" : "cu.status.inactive")}
                    </button>
                  );
                })}
              </div>
            </Field>
          </SectionCard>

          <SectionCard step={2} icon={Phone} title={tcu(locale, "cu.f.section.contact")}>
            <Field label={tcu(locale, "cu.f.phone")}>
              <IconInput
                icon={Phone}
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+20 …"
                value={values.phone}
                onChange={(e) => set("phone", e.target.value)}
              />
            </Field>
            <Field
              label={tcu(locale, "cu.f.whatsapp")}
              trailing={
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                  <input
                    type="checkbox"
                    className="size-3.5 accent-[var(--am-blue-700)]"
                    checked={whatsSame}
                    onChange={(e) => {
                      setWhatsSame(e.target.checked);
                      if (e.target.checked) set("whatsapp", values.phone);
                    }}
                  />
                  {tcu(locale, "cu.f.sameAsPhone")}
                </label>
              }
            >
              <IconInput
                icon={MessageCircle}
                dir="ltr"
                type="tel"
                inputMode="tel"
                placeholder="+20 …"
                disabled={whatsSame}
                className="disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]"
                value={values.whatsapp}
                onChange={(e) => set("whatsapp", e.target.value)}
              />
            </Field>
            <Field label={tcu(locale, "cu.f.email")} className="sm:col-span-2" error={show("email")}>
              <IconInput
                icon={Mail}
                dir="ltr"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@company.com"
                value={values.email}
                invalid={Boolean(show("email"))}
                onChange={(e) => set("email", e.target.value)}
                onBlur={() => touch("email")}
              />
            </Field>
          </SectionCard>

          <SectionCard step={3} icon={MapPin} title={tcu(locale, "cu.f.section.address")}>
            <Field label={tcu(locale, "cu.f.addressEn")}>
              <IconInput icon={MapPin} dir="ltr" value={values.addressEn} onChange={(e) => set("addressEn", e.target.value)} />
            </Field>
            <Field label={tcu(locale, "cu.f.addressAr")}>
              <IconInput icon={MapPin} dir="rtl" value={values.addressAr} onChange={(e) => set("addressAr", e.target.value)} />
            </Field>
            <Field
              label={tcu(locale, "cu.f.taxId")}
              trailing={
                <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--am-text-muted)]">
                  {tcu(locale, "cu.f.optional")}
                </span>
              }
            >
              <IconInput icon={BadgeDollarSign} dir="ltr" className="font-mono" value={values.taxId} onChange={(e) => set("taxId", e.target.value)} />
            </Field>
            <div className="hidden sm:block" aria-hidden />
            <Field label={tcu(locale, "cu.f.notes")} className="sm:col-span-2">
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={3}
                  className={cn(inputBase, "h-auto min-h-[84px] resize-y border-[var(--am-border-default)] py-2.5 ps-9 pe-3")}
                  value={values.notes}
                  onChange={(e) => set("notes", e.target.value)}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
