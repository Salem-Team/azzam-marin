"use client";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Boxes,
  Check,
  CircleAlert,
  Cog,
  Hash,
  IdCard,
  Languages,
  MapPin,
  NotebookPen,
  PackageOpen,
  PackagePlus,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  TriangleAlert,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { kindLabel } from "@/components/warehouses/warehouses-shared";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate } from "@/lib/format";
import { logClientActivity } from "@/lib/log-client-activity";
import {
  createWarehouse,
  EMPTY_WAREHOUSE_FORM,
  isWarehouseCodeTaken,
  suggestNextWarehouseCode,
  updateWarehouse,
  warehouseToForm,
} from "@/lib/warehouses-store";
import {
  hasWarehouseFieldErrors,
  normalizeWarehouseCode,
  sanitizeWarehouseForm,
  validateWarehouseForm,
  type WarehouseFieldErrors,
} from "@/lib/warehouses/warehouse-validation";
import { useLocale } from "@/providers/locale-provider";
import type { WarehouseFormValues, WarehouseKind, WarehouseRecord } from "@/types/warehouse";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type FieldKey = keyof WarehouseFormValues;

const KINDS: readonly WarehouseKind[] = ["main", "new_parts", "used_parts", "engines", "other"];

const KIND_ICONS: Record<WarehouseKind, LucideIcon> = {
  main: Warehouse,
  new_parts: PackagePlus,
  used_parts: PackageOpen,
  engines: Cog,
  other: Boxes,
};

const ADDRESS_MAX = 240;
const NOTES_MAX = 500;

export interface WarehouseStockSnapshot {
  totalQty: number;
  distinctItems: number;
}

interface WarehouseFormDialogProps {
  open: boolean;
  editing: WarehouseRecord | null;
  stock?: WarehouseStockSnapshot | null;
  onClose: () => void;
  onSaved: (record: WarehouseRecord, mode: "create" | "update") => void;
  /** Called after a successful create (e.g. navigate to the new record). */
  onOpenRecord?: (record: WarehouseRecord) => void;
}

function freshForm(): WarehouseFormValues {
  return { ...EMPTY_WAREHOUSE_FORM, code: suggestNextWarehouseCode(), status: "active" };
}

/* ─────────────────────────── Field primitives ─────────────────────────── */

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function invalidClass(invalid?: boolean) {
  return invalid
    ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
    : "border-[var(--am-border-default)]";
}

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
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
          {label}
          {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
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
      <input {...props} aria-invalid={invalid || undefined} className={cn(inputBase, "h-10 ps-9 pe-3", invalidClass(invalid), className)} />
    </div>
  );
}

function CharCount({ length, max }: { length: number; max: number }) {
  return (
    <span className={cn("text-[10.5px] font-semibold tabular-nums", length > max ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
      {length}/{max}
    </span>
  );
}

function SectionCard({ step, icon: Icon, title, children }: { step: number; icon: IconType; title: string; children: ReactNode }) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">{formatCount(step, locale)}/3</span>
      </header>
      <div className="grid gap-3.5 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/* ─────────────────────────── Live preview ─────────────────────────── */

function StatusPill({ active }: { active: boolean }) {
  const { locale } = useLocale();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
        active
          ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
          : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
      )}
    >
      <span className={cn("size-1.5 rounded-full", active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]")} aria-hidden />
      {twx(locale, active ? "whx.status.active" : "whx.status.inactive")}
    </span>
  );
}

function PreviewCard({
  values,
  code,
  stock,
  since,
}: {
  values: WarehouseFormValues;
  code: string;
  stock?: WarehouseStockSnapshot | null;
  since?: string;
}) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const secondary = (locale === "ar" ? values.nameEn : values.nameAr).trim();
  const address = (locale === "ar" ? values.addressAr || values.addressEn : values.addressEn || values.addressAr).trim();
  const KindIcon = KIND_ICONS[values.kind] ?? Warehouse;
  const checks: { key: WarehousesHubKey; ok: boolean; optional?: boolean }[] = [
    { key: "whx.f.check.names", ok: Boolean(values.nameEn.trim() && values.nameAr.trim()) },
    { key: "whx.f.check.kind", ok: KINDS.includes(values.kind) },
    { key: "whx.f.check.address", ok: Boolean(values.addressEn.trim() || values.addressAr.trim()) },
    { key: "whx.f.check.notes", ok: Boolean(values.notes.trim()), optional: true },
  ];
  const pct = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

  return (
    <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex lg:self-start">
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{twx(locale, "whx.f.preview")}</p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative h-14 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
        </div>
        <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
          <span
            className="inline-flex size-16 items-center justify-center rounded-[18px] bg-[var(--am-navy-900)] text-white ring-4 ring-[var(--am-surface-raised)]"
            aria-hidden
          >
            <KindIcon className="size-7" />
          </span>
          <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--am-text-primary)]">{primary || twx(locale, "whx.f.unnamed")}</p>
          {secondary ? (
            <p className="line-clamp-1 text-[12px] font-medium text-[var(--am-text-secondary)]" dir={locale === "ar" ? "ltr" : "rtl"}>
              {secondary}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-text-primary)]" dir="ltr">
              {code}
            </span>
            <StatusPill active={values.status === "active"} />
            <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)]">{kindLabel(locale, values.kind)}</span>
          </div>
        </div>
        <div className="border-t border-[var(--am-border-default)] px-4 py-3">
          <p className="flex items-start gap-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
            <span className={cn("line-clamp-2", !address && "font-medium text-[var(--am-text-muted)]")}>{address || "—"}</span>
          </p>
        </div>
        {stock ? (
          <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
            <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{twx(locale, "whx.f.stockNow")}</p>
              <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]">
                {formatCount(stock.totalQty, locale)} <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{twx(locale, "whx.f.units")}</span>
              </p>
            </div>
            <div className="px-2 py-2.5">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{twx(locale, "whx.table.items")}</p>
              <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(stock.distinctItems, locale)}</p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{twx(locale, "whx.f.completeness")}</p>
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
                {twx(locale, c.key)}
                {c.optional ? ` · ${twx(locale, "whx.f.optional")}` : ""}
              </span>
            </li>
          ))}
        </ul>
        {since ? (
          <p className="mt-3 border-t border-[var(--am-border-default)] pt-2.5 text-[11px] text-[var(--am-text-muted)]">
            {twx(locale, "whx.d.since")} {formatIsoDate(since.slice(0, 10), locale)}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

function MobileSummary({ values, code }: { values: WarehouseFormValues; code: string }) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const KindIcon = KIND_ICONS[values.kind] ?? Warehouse;
  return (
    <div className="flex items-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 lg:hidden">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--am-navy-900)] text-white" aria-hidden>
        <KindIcon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{primary || twx(locale, "whx.f.unnamed")}</p>
        <p className="flex items-center gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]">
          <span className="font-mono font-bold" dir="ltr">
            {code}
          </span>
          <span aria-hidden>·</span>
          {kindLabel(locale, values.kind)}
        </p>
      </div>
      <StatusPill active={values.status === "active"} />
    </div>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

export function WarehouseFormDialog(props: WarehouseFormDialogProps) {
  if (!props.open) return null;
  return <WarehouseFormSession key={props.editing?.id ?? "create"} {...props} />;
}

function WarehouseFormSession({ editing, stock, onClose, onSaved, onOpenRecord }: WarehouseFormDialogProps) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(editing);
  const [initial, setInitial] = useState<WarehouseFormValues>(() => (editing ? warehouseToForm(editing) : freshForm()));
  const [suggested, setSuggested] = useState(() => (editing ? editing.code : initial.code));
  const [values, setValues] = useState<WarehouseFormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const errors: WarehouseFieldErrors = validateWarehouseForm(values, locale, {
    allowBlankCode: true,
    exceptId: editing?.id,
    isCodeTaken: (code) => isWarehouseCodeTaken(code, editing?.id),
    scope: "all",
  });
  const show = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const dirty = JSON.stringify(sanitizeWarehouseForm(values)) !== JSON.stringify(sanitizeWarehouseForm(initial));
  const displayCode = normalizeWarehouseCode(values.code) || suggested;
  const deactivating = isEdit && editing?.status === "active" && values.status === "inactive";
  const hasStock = (stock?.totalQty ?? 0) !== 0 || (stock?.distinctItems ?? 0) > 0;

  function set<K extends FieldKey>(key: K, value: WarehouseFormValues[K]) {
    setConfirmDiscard(false);
    setValues((v) => ({ ...v, [key]: value }));
  }
  /** Mark a field touched only once the user has typed in it — avoids errors on a pristine form. */
  const touch = (k: FieldKey) => {
    if (String(values[k] ?? "") === String(initial[k] ?? "")) return;
    setTouched((t) => ({ ...t, [k]: true }));
  };

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function log(record: WarehouseRecord, mode: "create" | "update") {
    try {
      logClientActivity({
        entityType: "warehouse",
        entityId: record.id,
        action: mode,
        summaryEn: `${mode === "create" ? "Created" : "Updated"} warehouse ${record.code}`,
        summaryAr: `${mode === "create" ? "إنشاء" : "تحديث"} المخزن ${record.code}`,
      });
    } catch {
      /* activity must never abort the save */
    }
  }

  function save(addAnother: boolean) {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (hasWarehouseFieldErrors(errors)) {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (isEdit && !dirty) {
      setSaveError(twx(locale, "whx.f.noChanges"));
      return;
    }
    setSubmitting(true);
    try {
      const sanitized = sanitizeWarehouseForm(values);
      if (editing) {
        const updated = updateWarehouse(editing.id, sanitized);
        if (!updated) throw new Error("not-found");
        log(updated, "update");
        onSaved(updated, "update");
        onClose();
        return;
      }
      const created = createWarehouse(sanitized);
      log(created, "create");
      onSaved(created, "create");
      if (addAnother) {
        const next = freshForm();
        setInitial(next);
        setValues(next);
        setSuggested(next.code);
        setTouched({});
        setSubmitted(false);
        formRef.current?.querySelector<HTMLInputElement>("input[name='nameEn']")?.focus();
        return;
      }
      if (onOpenRecord) onOpenRecord(created);
      else onClose();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "duplicate-code") {
        setTouched((t) => ({ ...t, code: true }));
        setSaveError(locale === "ar" ? "هذا الكود مستخدم بالفعل." : "This code is already in use.");
      } else {
        setSaveError(twx(locale, "whx.toast.error"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {twx(locale, "whx.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {twx(locale, "whx.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {twx(locale, "whx.f.discard")}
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
        {twx(locale, "whx.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {twx(locale, "whx.f.cancel")}
        </button>
        {!isEdit ? (
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" disabled={submitting} onClick={() => save(true)}>
            <Plus className="size-4" aria-hidden />
            {twx(locale, "whx.f.saveAnother")}
          </button>
        ) : null}
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={() => save(false)}>
          <Check className="size-4" aria-hidden />
          {twx(locale, isEdit ? "whx.f.saveChanges" : "whx.f.save")}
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
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <Warehouse className="size-5" aria-hidden />}
      title={twx(locale, isEdit ? "whx.f.title.edit" : "whx.f.title.create")}
      subtitle={
        <span dir="auto">
          <span dir="ltr" className="font-bold text-white">
            {displayCode}
          </span>
          {" · "}
          {editing ? (locale === "ar" ? editing.nameAr || editing.nameEn : editing.nameEn || editing.nameAr) : twx(locale, "whx.f.subtitle.new")}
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
        <PreviewCard values={values} code={displayCode} stock={isEdit ? stock : null} since={editing?.createdAt} />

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

          <MobileSummary values={values} code={displayCode} />

          <SectionCard step={1} icon={IdCard} title={twx(locale, "whx.f.section.identity")}>
            <Field label={twx(locale, "whx.f.nameEn")} required error={show("nameEn")}>
              <IconInput
                icon={Warehouse}
                name="nameEn"
                aria-label={twx(locale, "whx.f.nameEn")}
                dir="ltr"
                maxLength={140}
                value={values.nameEn}
                invalid={Boolean(show("nameEn"))}
                onChange={(e) => set("nameEn", e.target.value)}
                onBlur={() => touch("nameEn")}
                placeholder="Main warehouse"
              />
            </Field>
            <Field label={twx(locale, "whx.f.nameAr")} required error={show("nameAr")}>
              <IconInput
                icon={Languages}
                name="nameAr"
                aria-label={twx(locale, "whx.f.nameAr")}
                dir="rtl"
                maxLength={140}
                value={values.nameAr}
                invalid={Boolean(show("nameAr"))}
                onChange={(e) => set("nameAr", e.target.value)}
                onBlur={() => touch("nameAr")}
                placeholder="المخزن الرئيسي"
              />
            </Field>
            <Field
              label={twx(locale, "whx.f.code")}
              error={show("code")}
              hint={twx(locale, "whx.f.codeHint")}
              className="sm:col-span-2"
              trailing={
                !isEdit && normalizeWarehouseCode(values.code) !== suggested ? (
                  <button
                    type="button"
                    className="am-focus-ring inline-flex items-center gap-1 rounded text-[11px] font-bold text-[var(--am-blue-700)] hover:underline"
                    onClick={() => set("code", suggested)}
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    {twx(locale, "whx.f.codeReset")}
                  </button>
                ) : null
              }
            >
              <IconInput
                icon={Hash}
                name="code"
                aria-label={twx(locale, "whx.f.code")}
                dir="ltr"
                maxLength={24}
                className="font-mono uppercase"
                value={values.code}
                invalid={Boolean(show("code"))}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                onBlur={() => touch("code")}
                placeholder={suggested}
              />
            </Field>
            <Field label={twx(locale, "whx.f.kind")} required error={show("kind")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={twx(locale, "whx.f.kind")} className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                {KINDS.map((k) => {
                  const Icon = KIND_ICONS[k];
                  const selected = values.kind === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set("kind", k)}
                      className={cn(
                        "am-focus-ring relative flex min-h-[86px] flex-col items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2.5 text-center am-transition-colors",
                        selected
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                      )}
                    >
                      {selected ? (
                        <span className="absolute end-1.5 top-1.5 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
                          <Check className="size-3" />
                        </span>
                      ) : null}
                      <Icon className={cn("size-6", selected ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-secondary)]")} aria-hidden />
                      <span className="text-[12px] font-bold leading-tight text-[var(--am-text-primary)]">{kindLabel(locale, k)}</span>
                      <span className="line-clamp-2 text-[10.5px] leading-tight text-[var(--am-text-muted)]">{twx(locale, `whx.f.kindHint.${k}` as WarehousesHubKey)}</span>
                    </button>
                  );
                })}
              </div>
            </Field>
          </SectionCard>

          <SectionCard step={2} icon={MapPin} title={twx(locale, "whx.f.section.location")}>
            <Field label={twx(locale, "whx.f.addressEn")} error={show("addressEn")} trailing={<CharCount length={values.addressEn.trim().length} max={ADDRESS_MAX} />}>
              <IconInput
                icon={MapPin}
                dir="ltr"
                aria-label={twx(locale, "whx.f.addressEn")}
                value={values.addressEn}
                invalid={Boolean(show("addressEn"))}
                onChange={(e) => set("addressEn", e.target.value)}
                onBlur={() => touch("addressEn")}
                placeholder="Alexandria — bay 2"
              />
            </Field>
            <Field label={twx(locale, "whx.f.addressAr")} error={show("addressAr")} trailing={<CharCount length={values.addressAr.trim().length} max={ADDRESS_MAX} />}>
              <IconInput
                icon={MapPin}
                dir="rtl"
                aria-label={twx(locale, "whx.f.addressAr")}
                value={values.addressAr}
                invalid={Boolean(show("addressAr"))}
                onChange={(e) => set("addressAr", e.target.value)}
                onBlur={() => touch("addressAr")}
                placeholder="الإسكندرية — عنبر 2"
              />
            </Field>
          </SectionCard>

          <SectionCard step={3} icon={Power} title={twx(locale, "whx.f.section.status")}>
            <Field label={twx(locale, "whx.f.status")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={twx(locale, "whx.f.status")} className="grid gap-2 sm:grid-cols-2">
                {(["active", "inactive"] as const).map((s) => {
                  const selected = values.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set("status", s)}
                      className={cn(
                        "am-focus-ring flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                        selected
                          ? s === "active"
                            ? "border-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_7%,var(--am-surface-raised))]"
                            : "border-[var(--am-text-secondary)] bg-[var(--am-surface-page)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border-2",
                          selected ? (s === "active" ? "border-[var(--am-success-600)]" : "border-[var(--am-text-secondary)]") : "border-[var(--am-border-default)]",
                        )}
                        aria-hidden
                      >
                        {selected ? <span className={cn("size-2 rounded-full", s === "active" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-secondary)]")} /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{twx(locale, `whx.status.${s}` as WarehousesHubKey)}</span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">
                          {twx(locale, s === "active" ? "whx.f.statusActiveHint" : "whx.f.statusInactiveHint")}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {deactivating && hasStock ? (
                <p
                  role="status"
                  className="mt-1 flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]"
                >
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
                  {twx(locale, "whx.f.deactivateWarn")
                    .replace("{qty}", formatCount(stock?.totalQty ?? 0, locale))
                    .replace("{items}", formatCount(stock?.distinctItems ?? 0, locale))}
                </p>
              ) : null}
            </Field>
            <Field
              label={twx(locale, "whx.f.notes")}
              error={show("notes")}
              className="sm:col-span-2"
              trailing={<CharCount length={values.notes.trim().length} max={NOTES_MAX} />}
            >
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={3}
                  aria-label={twx(locale, "whx.f.notes")}
                  value={values.notes}
                  aria-invalid={Boolean(show("notes")) || undefined}
                  onChange={(e) => set("notes", e.target.value)}
                  onBlur={() => touch("notes")}
                  placeholder={twx(locale, "whx.f.notesPh")}
                  className={cn(inputBase, "min-h-[84px] resize-y py-2.5 ps-9 pe-3", invalidClass(Boolean(show("notes"))))}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
