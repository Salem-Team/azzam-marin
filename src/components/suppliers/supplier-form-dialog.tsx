"use client";

import { useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Building2,
  Check,
  CircleAlert,
  Cog,
  Contact,
  CreditCard,
  Droplets,
  FileText,
  Globe,
  Hash,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  NotebookPen,
  Package,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Tags,
  Trash2,
  Truck,
  UserRound,
  Zap,
} from "lucide-react";

import { CountryFlag } from "@/components/suppliers/country-flag";
import { CountrySelect } from "@/components/suppliers/country-select";
import { SupplierDocumentsPanel } from "@/components/suppliers/supplier-documents-panel";
import { avatarColor, splitParts } from "@/components/suppliers/supplier-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SUPPLIER_COUNTRY_LABELS } from "@/config/mock-suppliers";
import { ts, tsCount, type SupplierKey } from "@/i18n/suppliers";
import { tsh, type SuppliersHubKey } from "@/i18n/suppliers-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { buildSupplierProfile } from "@/lib/suppliers-hub";
import { generateSupplierCode, isSupplierCodeTaken, supplierToFormValues } from "@/lib/suppliers-store";
import { recordSupplierAudit } from "@/lib/suppliers/supplier-audit";
import {
  addSupplierDocument,
  listSupplierDocuments,
  removeSupplierDocument,
} from "@/lib/suppliers/supplier-documents";
import {
  EMPTY_SUPPLIER_FORM,
  hasSupplierFieldErrors,
  validateSupplierForm,
  type SupplierFieldErrors,
} from "@/lib/suppliers/supplier-validation";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type {
  PendingSupplierDocument,
  SupplierCategoryId,
  SupplierFormValues,
  SupplierRecord,
} from "@/types/supplier";
import { useFieldLabel } from "@/components/ui/use-field-label";

type FieldKey = keyof SupplierFormValues;
type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type SectionId = "identity" | "contact" | "commercial" | "bank" | "documents";

const CATEGORIES: { id: SupplierCategoryId; icon: IconType }[] = [
  { id: "engines", icon: Cog },
  { id: "spareParts", icon: Package },
  { id: "electrical", icon: Zap },
  { id: "oilsFilters", icon: Droplets },
  { id: "other", icon: Tags },
];

const SECTIONS: { id: SectionId; icon: IconType; label: SuppliersHubKey }[] = [
  { id: "identity", icon: Building2, label: "sh.form.sec.identity" },
  { id: "contact", icon: Phone, label: "sh.form.sec.contact" },
  { id: "commercial", icon: NotebookPen, label: "sh.form.sec.commercial" },
  { id: "bank", icon: Landmark, label: "sh.form.sec.bank" },
  { id: "documents", icon: FileText, label: "sh.form.sec.documents" },
];

const SECTION_FIELDS: Record<Exclude<SectionId, "documents">, FieldKey[]> = {
  identity: ["nameEn", "countryCode", "code"],
  contact: ["phone", "email"],
  commercial: [],
  bank: [],
};

const inputBase =
  "am-focus-ring h-10 w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function countryName(code: SupplierFormValues["countryCode"], locale: Locale) {
  const l = SUPPLIER_COUNTRY_LABELS[code];
  return l ? (locale === "ar" ? l.ar : l.en) : code;
}

/** Scroll only the dialog body — `scrollIntoView` would also shift the modal frame. */
function scrollWithinDialog(el: HTMLElement | null, align: "start" | "center" = "start") {
  if (!el) return;
  let box = el.parentElement;
  while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  if (!box) return;
  const offset = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
  const top = align === "center" ? offset - box.clientHeight / 2 + el.clientHeight / 2 : offset - 12;
  box.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}

/* ─────────────────────────── Field primitives ─────────────────────────── */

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
      <div className="flex min-h-5 items-center justify-between gap-2">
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
          "ps-9 pe-3 disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]",
          invalid
            ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
            : "border-[var(--am-border-default)]",
          className,
        )}
      />
    </div>
  );
}

function IconTextarea({
  icon: Icon,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { icon: IconType }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
      <textarea
        rows={3}
        {...props}
        className={cn(inputBase, "h-auto min-h-[84px] resize-y border-[var(--am-border-default)] py-2.5 ps-9 pe-3", className)}
      />
    </div>
  );
}

function OptionalTag() {
  const { locale } = useLocale();
  return (
    <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--am-text-muted)]">
      {tsh(locale, "sh.form.optional")}
    </span>
  );
}

function SectionCard({
  id,
  index,
  icon: Icon,
  title,
  hint,
  optional,
  invalid,
  children,
  bodyClassName,
}: {
  id: SectionId;
  index: number;
  icon: IconType;
  title: string;
  hint?: string;
  optional?: boolean;
  invalid?: boolean;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section
      id={`sup-form-${id}`}
      className={cn(
        "scroll-mt-3 rounded-[12px] border bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)] am-transition-colors",
        invalid
          ? "border-[color-mix(in_srgb,var(--am-danger-600)_45%,var(--am-border-default))]"
          : "border-[var(--am-border-default)]",
      )}
    >
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span
          className={cn(
            "inline-flex size-7 shrink-0 items-center justify-center rounded-[8px]",
            invalid
              ? "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
              : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
          {hint ? <p className="text-[11px] text-[var(--am-text-muted)]">{hint}</p> : null}
        </div>
        {optional ? <OptionalTag /> : null}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(index, locale)}/{formatCount(SECTIONS.length, locale)}
        </span>
      </header>
      <div className={cn("grid gap-3.5 p-4 sm:grid-cols-2", bodyClassName)}>{children}</div>
    </section>
  );
}

/* ─────────────────────────── Preview ─────────────────────────── */

interface SectionState {
  id: SectionId;
  done: boolean;
  invalid: boolean;
}

function PreviewCard({
  values,
  supplierId,
  sections,
  docCount,
}: {
  values: SupplierFormValues;
  supplierId?: string;
  sections: SectionState[];
  docCount: number;
}) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const secondary = (locale === "ar" ? values.nameEn : values.nameAr).trim();
  const active = values.status === "active";
  const color = avatarColor(supplierId ?? values.code);
  const pct = Math.round((sections.filter((s) => s.done).length / sections.length) * 100);
  const profile = useMemo(() => (supplierId ? buildSupplierProfile(supplierId) : null), [supplierId]);
  const postedInvoices = profile ? profile.invoices.filter((i) => i.status === "posted").length : 0;
  const contacts: { icon: IconType; value: string }[] = [
    { icon: Phone, value: values.phone },
    { icon: MessageCircle, value: values.whatsapp },
    { icon: Mail, value: values.email },
    { icon: UserRound, value: values.contactPerson },
  ].filter((c) => c.value.trim());
  const CategoryIcon = CATEGORIES.find((c) => c.id === values.category)?.icon ?? Tags;

  function jump(id: SectionId) {
    scrollWithinDialog(document.getElementById(`sup-form-${id}`));
  }

  return (
    <aside className="hidden flex-col gap-3 self-start lg:sticky lg:top-0 lg:flex">
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">
        {tsh(locale, "sh.form.preview")}
      </p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative h-14 overflow-hidden bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
          <span className="absolute -start-8 top-4 size-20 rounded-full border border-white/10" aria-hidden />
        </div>
        <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
          <span
            className="inline-flex size-16 items-center justify-center rounded-full text-[24px] font-bold text-white ring-4 ring-[var(--am-surface-raised)] am-transition-colors"
            style={{ background: primary ? color : "var(--am-text-muted)" }}
            aria-hidden
          >
            {primary ? primary.charAt(0).toUpperCase() : <Truck className="size-7" aria-hidden />}
          </span>
          <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--am-text-primary)]">
            {primary || tsh(locale, "sh.form.unnamed")}
          </p>
          {secondary ? (
            <p className="line-clamp-1 text-[12px] font-medium text-[var(--am-text-secondary)]" dir={locale === "ar" ? "ltr" : "rtl"}>
              {secondary}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-text-primary)]" dir="ltr">
              {values.code || "—"}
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
              {ts(locale, active ? "suppliers.status.active" : "suppliers.status.inactive")}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <CountryFlag code={values.countryCode} />
              {countryName(values.countryCode, locale)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <CategoryIcon className="size-3" aria-hidden />
              {ts(locale, `suppliers.category.${values.category}` as SupplierKey)}
            </span>
          </div>
        </div>
        <div className="border-t border-[var(--am-border-default)] px-4 py-3">
          {contacts.length === 0 ? (
            <p className="text-center text-[11.5px] font-medium text-[var(--am-text-muted)]">{tsh(locale, "sh.form.noContact")}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {contacts.map(({ icon: Icon, value }, i) => (
                <li key={i} className="flex min-w-0 items-center gap-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
                  <Icon className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                  <span className="truncate" dir="auto">
                    {value}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {profile ? (
          <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
            <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, "sh.form.balance")}</p>
              <p className="truncate text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                {splitParts(profile.outstanding, locale).primary}
              </p>
            </div>
            <div className="px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, "sh.form.invoices")}</p>
              <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(postedInvoices, locale)}</p>
            </div>
          </div>
        ) : null}
      </div>

      <nav
        aria-label={tsh(locale, "sh.form.completeness")}
        className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5"
      >
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{tsh(locale, "sh.form.completeness")}</p>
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
        <ul className="mt-2.5 flex flex-col gap-0.5">
          {sections.map((s) => {
            const meta = SECTIONS.find((x) => x.id === s.id)!;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => jump(s.id)}
                  className="am-focus-ring flex w-full items-center gap-2 rounded-[8px] px-1.5 py-1 text-start text-[11.5px] font-medium hover:bg-[var(--am-surface-page)]"
                >
                  <span
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded-full",
                      s.invalid
                        ? "bg-[var(--am-danger-600)] text-white"
                        : s.done
                          ? "bg-[var(--am-success-600)] text-white"
                          : "border border-[var(--am-border-default)] text-transparent",
                    )}
                    aria-hidden
                  >
                    {s.invalid ? <CircleAlert className="size-3" /> : <Check className="size-3" />}
                  </span>
                  <span
                    className={cn(
                      "flex-1",
                      s.invalid
                        ? "font-semibold text-[var(--am-danger-600)]"
                        : s.done
                          ? "text-[var(--am-text-primary)]"
                          : "text-[var(--am-text-muted)]",
                    )}
                  >
                    {tsh(locale, meta.label)}
                  </span>
                  {s.id === "documents" && docCount > 0 ? (
                    <span className="rounded-full bg-[var(--am-blue-100)] px-1.5 text-[10.5px] font-bold tabular-nums text-[var(--am-blue-700)]">
                      {formatCount(docCount, locale)}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

function MobileSummary({ values, supplierId, pct }: { values: SupplierFormValues; supplierId?: string; pct: number }) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 lg:hidden">
      <span
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white"
        style={{ background: primary ? avatarColor(supplierId ?? values.code) : "var(--am-text-muted)" }}
        aria-hidden
      >
        {primary ? primary.charAt(0).toUpperCase() : <Truck className="size-5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{primary || tsh(locale, "sh.form.unnamed")}</p>
        <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]">
          <span className="font-mono font-bold" dir="ltr">
            {values.code}
          </span>
          <span aria-hidden>·</span>
          <CountryFlag code={values.countryCode} />
          <span className="truncate">{countryName(values.countryCode, locale)}</span>
        </p>
      </div>
      <span className="shrink-0 text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
        {pct}%
      </span>
    </div>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

export type SupplierFormMode = "create" | "edit";

/**
 * Supplier master-data form (TA-07-02): single-page sections with live preview.
 * Persistence stays in the caller (`onSubmit`) so store rules (unique code,
 * browser-local persistence) are unchanged; documents use the existing
 * browser document adapter and audit trail.
 */
export function SupplierFormDialog({
  mode,
  supplier,
  onClose,
  onSubmit,
}: {
  mode: SupplierFormMode;
  supplier?: SupplierRecord | null;
  onClose: () => void;
  onSubmit: (values: SupplierFormValues) => Promise<SupplierRecord> | SupplierRecord;
}) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const existing = mode === "edit" ? (supplier ?? null) : null;
  const [initial, setInitial] = useState<SupplierFormValues>(() =>
    existing ? supplierToFormValues(existing) : { ...EMPTY_SUPPLIER_FORM, code: generateSupplierCode() },
  );
  const [values, setValues] = useState<SupplierFormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [whatsSame, setWhatsSame] = useState(() => Boolean(initial.phone) && initial.phone === initial.whatsapp);
  const [pendingDocs, setPendingDocs] = useState<PendingSupplierDocument[]>([]);
  const [pendingRemoveIds, setPendingRemoveIds] = useState<string[]>([]);
  const [docsVersion, setDocsVersion] = useState(0);

  const existingDocs = useMemo(() => {
    void docsVersion;
    return existing ? listSupplierDocuments(existing.id).filter((d) => !pendingRemoveIds.includes(d.id)) : [];
  }, [existing, pendingRemoveIds, docsVersion]);

  const codeTaken = Boolean(values.code.trim() && isSupplierCodeTaken(values.code, existing?.id));
  const errors: SupplierFieldErrors = validateSupplierForm(values, locale, "all", { duplicateCode: codeTaken });
  const show = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const dirty =
    (Object.keys(values) as FieldKey[]).some((k) => values[k] !== initial[k]) ||
    pendingDocs.length > 0 ||
    pendingRemoveIds.length > 0;

  const docCount = existingDocs.length + pendingDocs.length;
  const sections: SectionState[] = [
    {
      id: "identity",
      done: Boolean(values.nameEn.trim() && values.nameAr.trim() && values.countryCode),
      invalid: submitted && SECTION_FIELDS.identity.some((k) => errors[k]),
    },
    {
      id: "contact",
      done: Boolean(values.phone.trim() && values.email.trim() && !errors.phone && !errors.email),
      invalid: submitted && SECTION_FIELDS.contact.some((k) => errors[k]),
    },
    { id: "commercial", done: Boolean(values.paymentTerms.trim() || values.taxId.trim()), invalid: false },
    { id: "bank", done: Boolean(values.bankName.trim() && values.iban.trim()), invalid: false },
    { id: "documents", done: docCount > 0, invalid: false },
  ];
  const pct = Math.round((sections.filter((s) => s.done).length / sections.length) * 100);

  function set<K extends FieldKey>(key: K, value: SupplierFormValues[K]) {
    setConfirmDiscard(false);
    setValues((v) => {
      const next = { ...v, [key]: value };
      if (key === "phone" && whatsSame) next.whatsapp = value as string;
      return next;
    });
  }
  const touch = (k: FieldKey) => setTouched((t) => ({ ...t, [k]: true }));

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  async function applyDocumentOps(supplierId: string): Promise<number> {
    let failed = 0;
    for (const id of pendingRemoveIds) {
      const result = await removeSupplierDocument(id);
      if (result.ok) {
        recordSupplierAudit({ action: "supplier.document.remove", supplierId, meta: { documentId: id } });
      } else failed += 1;
    }
    for (const item of pendingDocs) {
      const result = await addSupplierDocument({ supplierId, file: item.file, category: item.category });
      if (result.ok) {
        recordSupplierAudit({
          action: "supplier.document.upload",
          supplierId,
          meta: { fileName: result.meta.fileName, documentId: result.meta.id, documentCategory: result.meta.category },
        });
      } else failed += 1;
    }
    return failed;
  }

  async function save(addAnother: boolean) {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (hasSupplierFieldErrors(errors)) {
      requestAnimationFrame(() => {
        const first = formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']");
        scrollWithinDialog(first ?? null, "center");
        first?.focus({ preventScroll: true });
      });
      return;
    }
    setSubmitting(true);
    try {
      const record = await onSubmit(values);
      const failedDocs = await applyDocumentOps(record.id);
      if (failedDocs > 0) {
        setSaveError(tsh(locale, "sh.form.docFailed"));
        setPendingDocs([]);
        setPendingRemoveIds([]);
        setDocsVersion((n) => n + 1);
        return;
      }
      if (addAnother && !existing) {
        const fresh = { ...EMPTY_SUPPLIER_FORM, code: generateSupplierCode() };
        setInitial(fresh);
        setValues(fresh);
        setTouched({});
        setSubmitted(false);
        setWhatsSame(false);
        setPendingDocs([]);
        scrollWithinDialog(document.getElementById("sup-form-identity"));
        formRef.current?.querySelector<HTMLInputElement>("input:not([disabled])")?.focus({ preventScroll: true });
        return;
      }
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message === "duplicate-code"
          ? ts(locale, "suppliers.form.duplicateCode")
          : ts(locale, "suppliers.toast.error"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const btn = "am-btn am-focus-ring disabled:opacity-60";
  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tsh(locale, "sh.form.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className={cn(btn, "am-btn--secondary")} onClick={() => setConfirmDiscard(false)}>
          {tsh(locale, "sh.form.keepEditing")}
        </button>
        <button type="button" className={cn(btn, "bg-[var(--am-danger-600)] text-white hover:brightness-95")} onClick={onClose}>
          {tsh(locale, "sh.form.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        {submitted && hasSupplierFieldErrors(errors) ? (
          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--am-danger-600)]">
            <CircleAlert className="size-3.5" aria-hidden />
            {tsh(locale, "sh.form.fixErrors")}
          </span>
        ) : (
          <>
            <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
              Ctrl
            </kbd>
            +
            <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
              Enter
            </kbd>
            {tsh(locale, "sh.form.shortcut")}
          </>
        )}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button
          type="button"
          className={cn(btn, "am-btn--secondary")}
          disabled={submitting}
          onClick={() => requestClose() && onClose()}
        >
          {tsh(locale, "sh.form.cancel")}
        </button>
        {!existing ? (
          <button type="button" className={cn(btn, "am-btn--secondary")} disabled={submitting} onClick={() => void save(true)}>
            <Plus className="size-4" aria-hidden />
            {tsh(locale, "sh.form.saveAnother")}
          </button>
        ) : null}
        <button type="button" className={cn(btn, "am-btn--primary")} disabled={submitting} onClick={() => void save(false)}>
          <Check className="size-4" aria-hidden />
          {submitting
            ? tsh(locale, "sh.form.saving")
            : tsh(locale, existing ? "sh.form.saveChanges" : "sh.form.save")}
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
      scope="supplier-form"
      icon={existing ? <Pencil className="size-[18px]" aria-hidden /> : <Truck className="size-5" aria-hidden />}
      title={tsh(locale, existing ? "sh.form.titleEdit" : "sh.form.titleCreate")}
      subtitle={
        <span dir="auto">
          <span dir="ltr" className="font-bold text-white">
            {values.code}
          </span>
          {" · "}
          {existing ? (locale === "ar" ? existing.nameAr || existing.nameEn : existing.nameEn) : tsh(locale, "sh.form.subtitleNew")}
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
          void save(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void save(false);
          }
        }}
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        <PreviewCard
          values={values}
          supplierId={existing?.id}
          sections={sections}
          docCount={docCount}
        />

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

          <MobileSummary values={values} supplierId={existing?.id} pct={pct} />

          {/* 1 · Identity */}
          <SectionCard
            id="identity"
            index={1}
            icon={Building2}
            title={tsh(locale, "sh.form.sec.identity")}
            invalid={sections[0].invalid}
          >
            <Field label={ts(locale, "suppliers.form.nameEn")} required error={show("nameEn")}>
              <IconInput
                icon={Building2}
                dir="ltr"
                autoComplete="organization"
                value={values.nameEn}
                invalid={Boolean(show("nameEn"))}
                onChange={(e) => set("nameEn", e.target.value)}
                onBlur={() => touch("nameEn")}
                autoFocus={!existing}
              />
            </Field>
            <Field label={ts(locale, "suppliers.form.nameAr")}>
              <IconInput icon={Building2} dir="rtl" value={values.nameAr} onChange={(e) => set("nameAr", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.code")} error={errors.code} hint={existing ? undefined : tsh(locale, "sh.form.codeAuto")}>
              <IconInput icon={Hash} dir="ltr" className="font-mono" value={values.code} disabled readOnly />
            </Field>
            <Field label={ts(locale, "suppliers.form.country")} required error={show("countryCode")}>
              <CountrySelect
                value={values.countryCode}
                onChange={(code) => set("countryCode", code)}
                locale={locale}
                label={ts(locale, "suppliers.form.country")}
                invalid={Boolean(show("countryCode"))}
                required
              />
            </Field>
            <Field label={ts(locale, "suppliers.form.category")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={ts(locale, "suppliers.form.category")} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CATEGORIES.map(({ id, icon: Icon }) => {
                  const on = values.category === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set("category", id)}
                      className={cn(
                        "am-focus-ring flex min-h-[3.75rem] flex-col items-center justify-center gap-1 rounded-[10px] border px-2 py-2 text-center text-[11.5px] font-bold leading-tight am-transition-colors",
                        on
                          ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                      {ts(locale, `suppliers.category.${id}` as SupplierKey)}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label={ts(locale, "suppliers.form.status")}>
              <div role="radiogroup" aria-label={ts(locale, "suppliers.form.status")} className="grid grid-cols-2 gap-2">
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
                      <span className={cn("size-2 rounded-full", st === "active" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
                      {ts(locale, st === "active" ? "suppliers.status.active" : "suppliers.status.inactive")}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label={ts(locale, "suppliers.form.taxId")} trailing={<OptionalTag />}>
              <IconInput icon={Receipt} dir="ltr" className="font-mono" value={values.taxId} onChange={(e) => set("taxId", e.target.value)} />
            </Field>
          </SectionCard>

          {/* 2 · Contact */}
          <SectionCard
            id="contact"
            index={2}
            icon={Phone}
            title={tsh(locale, "sh.form.sec.contact")}
            invalid={sections[1].invalid}
          >
            <Field label={ts(locale, "suppliers.form.phone")} required error={show("phone")}>
              <IconInput
                icon={Phone}
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+20 …"
                value={values.phone}
                invalid={Boolean(show("phone"))}
                onChange={(e) => set("phone", e.target.value)}
                onBlur={() => touch("phone")}
              />
            </Field>
            <Field
              label={ts(locale, "suppliers.form.whatsapp")}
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
                  {tsh(locale, "sh.form.sameAsPhone")}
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
                value={values.whatsapp}
                onChange={(e) => set("whatsapp", e.target.value)}
              />
            </Field>
            <Field label={ts(locale, "suppliers.form.email")} required error={show("email")}>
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
            <Field label={ts(locale, "suppliers.form.contactPerson")}>
              <IconInput icon={Contact} value={values.contactPerson} onChange={(e) => set("contactPerson", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.website")} className="sm:col-span-2">
              <IconInput
                icon={Globe}
                dir="ltr"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={values.website}
                onChange={(e) => set("website", e.target.value)}
              />
            </Field>
            <Field label={ts(locale, "suppliers.form.addressEn")}>
              <IconInput icon={MapPin} dir="ltr" value={values.addressEn} onChange={(e) => set("addressEn", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.addressAr")}>
              <IconInput icon={MapPin} dir="rtl" value={values.addressAr} onChange={(e) => set("addressAr", e.target.value)} />
            </Field>
          </SectionCard>

          {/* 3 · Commercial */}
          <SectionCard id="commercial" index={3} icon={NotebookPen} title={tsh(locale, "sh.form.sec.commercial")} optional>
            <Field label={ts(locale, "suppliers.form.paymentTerms")} className="sm:col-span-2" hint={tsh(locale, "sh.form.termsHint")}>
              <IconInput icon={Receipt} value={values.paymentTerms} onChange={(e) => set("paymentTerms", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.notesEn")}>
              <IconTextarea icon={NotebookPen} dir="ltr" value={values.notesEn} onChange={(e) => set("notesEn", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.notesAr")}>
              <IconTextarea icon={NotebookPen} dir="rtl" value={values.notesAr} onChange={(e) => set("notesAr", e.target.value)} />
            </Field>
          </SectionCard>

          {/* 4 · Bank */}
          <SectionCard
            id="bank"
            index={4}
            icon={Landmark}
            title={tsh(locale, "sh.form.sec.bank")}
            hint={tsh(locale, "sh.form.bankHint")}
            optional
          >
            <Field label={ts(locale, "suppliers.form.bankName")}>
              <IconInput icon={Landmark} value={values.bankName} onChange={(e) => set("bankName", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.accountName")}>
              <IconInput icon={UserRound} value={values.accountName} onChange={(e) => set("accountName", e.target.value)} />
            </Field>
            <Field label={ts(locale, "suppliers.form.iban")}>
              <IconInput
                icon={CreditCard}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                className="font-mono uppercase tracking-wide"
                value={values.iban}
                onChange={(e) => set("iban", e.target.value.toUpperCase())}
              />
            </Field>
            <Field label={ts(locale, "suppliers.form.swift")}>
              <IconInput
                icon={Hash}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                maxLength={11}
                className="font-mono uppercase tracking-wide"
                value={values.swift}
                onChange={(e) => set("swift", e.target.value.toUpperCase())}
              />
            </Field>
          </SectionCard>

          {/* 5 · Documents */}
          <SectionCard
            id="documents"
            index={5}
            icon={FileText}
            title={tsh(locale, "sh.form.sec.documents")}
            hint={existing ? undefined : tsh(locale, "sh.form.docsPendingCreate")}
            optional
            bodyClassName="sm:grid-cols-1"
          >
            {existing && existingDocs.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{ts(locale, "suppliers.wizard.existingDocs")}</p>
                <ul className="divide-y divide-[var(--am-border-default)] rounded-[10px] border border-[var(--am-border-default)]">
                  {existingDocs.map((doc) => (
                    <li key={doc.id} className="flex items-center gap-2.5 px-3 py-2">
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                        <FileText className="size-3.5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]" dir="ltr">
                          {doc.fileName}
                        </p>
                        <p className="text-[11px] text-[var(--am-text-muted)]">{ts(locale, `suppliers.doc.${doc.category}` as SupplierKey)}</p>
                      </div>
                      <button
                        type="button"
                        className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))]"
                        onClick={() => setPendingRemoveIds((ids) => (ids.includes(doc.id) ? ids : [...ids, doc.id]))}
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        {ts(locale, "suppliers.wizard.markRemove")}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {pendingRemoveIds.length > 0 ? (
              <p className="text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                {tsCount(locale, "suppliers.wizard.removePending", { count: pendingRemoveIds.length })}
              </p>
            ) : null}
            <SupplierDocumentsPanel
              supplierId={existing?.id ?? "pending"}
              locale={locale}
              pendingMode
              pending={pendingDocs}
              onPendingChange={setPendingDocs}
            />
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
