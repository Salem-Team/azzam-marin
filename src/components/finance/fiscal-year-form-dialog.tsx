"use client";

import { useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  Check,
  CircleAlert,
  Hash,
  Languages,
  Pencil,
  Sparkles,
  X,
} from "lucide-react";

import { StatusBadge } from "@/components/dashboard/status-badge";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { fiscalYearErrorMessage, tfy, type FiscalYearsHubKey } from "@/i18n/fiscal-years-hub";
import { cn } from "@/lib/cn";
import { daysBetweenInclusive } from "@/lib/fiscal-year-hub";
import { createFiscalYear, updateFiscalYear } from "@/lib/fiscal-years-store";
import { formatCount, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { FiscalYearFormValues, FiscalYearRecord } from "@/types/fiscal-year";
import type { Locale } from "@/types/i18n";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/* ─────────────────────────── Date helpers ─────────────────────────── */

function toIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = parts(iso);
  return toIso(new Date(y, m - 1, d + days));
}

/** Same day next year, minus one day (12-month period end). */
function yearEndFrom(iso: string): string {
  const [y, m, d] = parts(iso);
  return toIso(new Date(y + 1, m - 1, d - 1));
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Suggest the next contiguous 12-month period after the latest defined year. */
export function suggestNextPeriod(years: readonly FiscalYearRecord[], today: string): { start: string; end: string } {
  const latest = [...years].sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  const start = latest ? addDaysIso(latest.endDate, 1) : `${today.slice(0, 4)}-01-01`;
  return { start, end: yearEndFrom(start) };
}

/** FY2027 for a calendar year, FY2026-27 when the period spans two years. */
function suggestCode(start: string, end: string): string {
  if (!ISO_RE.test(start) || !ISO_RE.test(end)) return "";
  const y1 = start.slice(0, 4);
  const y2 = end.slice(0, 4);
  return y1 === y2 ? `FY${y1}` : `FY${y1}-${y2.slice(2)}`;
}

function suggestNames(start: string, end: string): { en: string; ar: string } {
  if (!ISO_RE.test(start) || !ISO_RE.test(end)) return { en: "", ar: "" };
  const y1 = start.slice(0, 4);
  const y2 = end.slice(0, 4);
  const label = y1 === y2 ? y1 : `${y1}/${y2}`;
  return { en: `Fiscal year ${label}`, ar: `السنة المالية ${label}` };
}

function monthKeys(start: string, end: string): string[] {
  if (!ISO_RE.test(start) || !ISO_RE.test(end) || end < start) return [];
  const keys: string[] = [];
  const [y, m] = parts(start);
  const cursor = new Date(y, m - 1, 1);
  const last = end.slice(0, 7);
  for (let i = 0; i < 36; i += 1) {
    const key = toIso(cursor).slice(0, 7);
    keys.push(key);
    if (key >= last) break;
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return keys;
}

function monthShort(key: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: "short", numberingSystem: "latn" }).format(
    new Date(`${key}-01T12:00:00`),
  );
}

/* ─────────────────────────── Building blocks ─────────────────────────── */

const inputBase =
  "am-focus-ring h-10 w-full rounded-[9px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] outline-none am-transition-colors placeholder:text-[var(--am-text-muted)]";

function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  trailing,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex min-h-[18px] items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[12px] font-bold text-[var(--am-text-secondary)]">
          {label}
          {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
        </label>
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
            : "border-[var(--am-border-default)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
          className,
        )}
      />
    </div>
  );
}

function SectionCard({
  step,
  total,
  icon: Icon,
  title,
  aside,
  children,
}: {
  step: number;
  total: number;
  icon: IconType;
  title: string;
  aside?: ReactNode;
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
        {aside}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(total, locale)}
        </span>
      </header>
      <div className="grid gap-3.5 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function CheckRow({ ok, label, tone = "danger" }: { ok: boolean; label: string; tone?: "danger" | "warning" }) {
  return (
    <li className="flex items-start gap-2 text-[12px]">
      <span
        className={cn(
          "mt-px inline-flex size-4 shrink-0 items-center justify-center rounded-full",
          ok
            ? "bg-[color-mix(in_srgb,var(--am-success-600)_16%,transparent)] text-[var(--am-success-600)]"
            : tone === "warning"
              ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,transparent)] text-[var(--am-warning-600)]"
              : "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,transparent)] text-[var(--am-danger-600)]",
        )}
        aria-hidden
      >
        {ok ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
      </span>
      <span className={ok ? "text-[var(--am-text-secondary)]" : "font-semibold text-[var(--am-text-primary)]"}>{label}</span>
    </li>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  editing?: FiscalYearRecord | null;
  years: readonly FiscalYearRecord[];
  today: string;
  onSaved?: (fy: FiscalYearRecord) => void;
}

export function FiscalYearFormDialog(props: DialogProps) {
  // Mount the form only while open so its fields initialise from props.
  if (!props.open) return null;
  return <FiscalYearForm key={props.editing?.id ?? "new"} {...props} />;
}

type FieldKey = "nameEn" | "nameAr" | "code" | "startDate" | "endDate";

function FiscalYearForm({ onClose, editing, years, today, onSaved }: DialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<FiscalYearFormValues>(() => {
    if (editing) {
      return {
        code: editing.code,
        nameEn: editing.nameEn,
        nameAr: editing.nameAr,
        startDate: editing.startDate,
        endDate: editing.endDate,
      };
    }
    const next = suggestNextPeriod(years, today);
    const names = suggestNames(next.start, next.end);
    return { code: "", nameEn: names.en, nameAr: names.ar, startDate: next.start, endDate: next.end };
  });
  // Create mode: names follow the period until the user types their own.
  const [namesDirty, setNamesDirty] = useState(Boolean(editing));
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const others = useMemo(() => years.filter((y) => y.id !== editing?.id), [years, editing?.id]);
  const { startDate, endDate } = values;
  const datesValid = ISO_RE.test(startDate) && ISO_RE.test(endDate);
  const rangeOk = datesValid && endDate >= startDate;
  const overlap = rangeOk ? others.find((y) => startDate <= y.endDate && y.startDate <= endDate) : undefined;
  const suggestedCode = suggestCode(startDate, endDate);
  const effectiveCode = (values.code.trim() || suggestedCode).toUpperCase();
  const codeTaken = Boolean(effectiveCode) && others.some((y) => y.code.toUpperCase() === effectiveCode);
  const namesOk = Boolean(values.nameEn.trim() && values.nameAr.trim());
  const length = rangeOk ? daysBetweenInclusive(startDate, endDate) : null;
  const months = monthKeys(startDate, endDate);

  const previous = rangeOk
    ? [...others].filter((y) => y.endDate < startDate).sort((a, b) => b.endDate.localeCompare(a.endDate))[0]
    : undefined;
  const next = rangeOk
    ? [...others].filter((y) => y.startDate > endDate).sort((a, b) => a.startDate.localeCompare(b.startDate))[0]
    : undefined;
  const gapDays = previous ? daysBetweenInclusive(previous.endDate, startDate) - 2 : 0;

  const errors: Partial<Record<FieldKey, string>> = {};
  if (!values.nameEn.trim()) errors.nameEn = tfy(locale, "fy.err.required");
  if (!values.nameAr.trim()) errors.nameAr = tfy(locale, "fy.err.required");
  if (!ISO_RE.test(startDate)) errors.startDate = tfy(locale, "fy.err.required");
  if (!ISO_RE.test(endDate)) errors.endDate = tfy(locale, "fy.err.required");
  else if (datesValid && !rangeOk) errors.endDate = tfy(locale, "fy.err.invalid-range");
  else if (overlap) errors.endDate = `${tfy(locale, "fy.form.overlapWith")} ${overlap.code}`;
  if (codeTaken) errors.code = tfy(locale, "fy.err.code-taken");
  const valid = Object.keys(errors).length === 0;

  const show = (k: FieldKey) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: FieldKey) => setTouched((t) => ({ ...t, [k]: true }));

  function setPeriod(start: string, end: string) {
    setValues((v) => {
      const nextValues = { ...v, startDate: start, endDate: end };
      if (!namesDirty) {
        const names = suggestNames(start, end);
        nextValues.nameEn = names.en;
        nextValues.nameAr = names.ar;
      }
      return nextValues;
    });
  }

  function applyPreset(id: "next" | "calendar" | "july" | "april") {
    if (id === "next") {
      const p = suggestNextPeriod(others, today);
      setPeriod(p.start, p.end);
      return;
    }
    const base = ISO_RE.test(startDate) ? Number(startDate.slice(0, 4)) : Number(today.slice(0, 4));
    const month = id === "calendar" ? "01" : id === "july" ? "07" : "04";
    const start = `${base}-${month}-01`;
    setPeriod(start, yearEndFrom(start));
  }

  function save() {
    setSubmitted(true);
    setSaveError(null);
    if (!valid) return;
    try {
      const payload: FiscalYearFormValues = {
        ...values,
        code: values.code.trim() || suggestedCode,
        nameEn: values.nameEn.trim(),
        nameAr: values.nameAr.trim(),
      };
      const saved = editing ? updateFiscalYear(editing.id, payload) : createFiscalYear(payload);
      if (!saved) throw new Error("not-found");
      toast.push(tfy(locale, editing ? "fy.toast.updated" : "fy.toast.created"), "success");
      onSaved?.(saved);
      onClose();
    } catch (e) {
      setSaveError(fiscalYearErrorMessage(locale, e));
    }
  }

  const presets: { id: "next" | "calendar" | "july" | "april"; key: FiscalYearsHubKey }[] = [
    ...(others.length ? [{ id: "next" as const, key: "fy.form.preset.next" as const }] : []),
    { id: "calendar", key: "fy.form.preset.calendar" },
    { id: "july", key: "fy.form.preset.july" },
    { id: "april", key: "fy.form.preset.april" },
  ];

  const displayName = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden text-[11px] font-medium text-[var(--am-text-muted)] sm:inline">{tfy(locale, "fy.form.shortcut")}</span>
      <div className="flex flex-1 justify-end gap-2 sm:flex-none">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
          {tfy(locale, "fy.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={submitted && !valid}>
          {editing ? <Check className="size-4" aria-hidden /> : <CalendarPlus className="size-4" aria-hidden />}
          {tfy(locale, editing ? "fy.form.saveEdit" : "fy.form.saveCreate")}
        </button>
      </div>
    </div>
  );

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="xl"
      variant="brand"
      icon={editing ? <Pencil className="size-[18px]" aria-hidden /> : <CalendarPlus className="size-5" aria-hidden />}
      title={tfy(locale, editing ? "fy.form.title.edit" : "fy.form.title.create")}
      subtitle={
        <span dir="auto">
          {effectiveCode ? (
            <span dir="ltr" className="font-mono font-bold text-white">
              {effectiveCode}
            </span>
          ) : null}
          {effectiveCode ? " · " : ""}
          {displayName || tfy(locale, "fy.form.subtitle.new")}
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
          save();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            save();
          }
        }}
        className="grid gap-4 lg:grid-cols-[15.5rem_minmax(0,1fr)]"
      >
        {/* ── Live preview ── */}
        <aside className="order-last flex flex-col gap-3 lg:order-none lg:sticky lg:top-0 lg:self-start">
          <div className="overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
            <div className="flex items-start gap-3 bg-[linear-gradient(135deg,color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised)),var(--am-surface-raised))] p-3.5">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[var(--am-navy-900)] text-white shadow-[var(--am-shadow-sm)]">
                <CalendarRange className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate font-mono text-[13px] font-extrabold text-[var(--am-blue-700)]" dir="ltr">
                  {effectiveCode || "FY—"}
                </p>
                <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{displayName || "—"}</p>
                <div className="mt-1">
                  <StatusBadge
                    tone={editing?.status === "closed" ? "inventory" : "approved"}
                    label={tfy(locale, editing?.status === "closed" ? "fy.status.closed" : "fy.status.open")}
                  />
                </div>
              </div>
            </div>
            <dl className="grid grid-cols-2 divide-x divide-[var(--am-border-default)] border-t border-[var(--am-border-default)] rtl:divide-x-reverse">
              <div className="px-3 py-2.5 text-center">
                <dt className="text-[10.5px] font-bold text-[var(--am-text-muted)]">{tfy(locale, "fy.form.length")}</dt>
                <dd className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">
                  {length ? formatCount(length, locale) : "—"}
                  <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{tfy(locale, "fy.timeline.days")}</span>
                </dd>
              </div>
              <div className="px-3 py-2.5 text-center">
                <dt className="text-[10.5px] font-bold text-[var(--am-text-muted)]">{tfy(locale, "fy.form.coverage")}</dt>
                <dd className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">
                  {months.length ? formatCount(months.length, locale) : "—"}
                  <span className="ms-1 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{tfy(locale, "fy.form.months")}</span>
                </dd>
              </div>
            </dl>
            {months.length ? (
              <div className="border-t border-[var(--am-border-default)] p-3">
                <ol className="grid grid-cols-4 gap-1" aria-label={tfy(locale, "fy.form.coverage")}>
                  {months.slice(0, 24).map((k, i) => (
                    <li
                      key={k}
                      title={k}
                      className={cn(
                        "truncate rounded-[5px] px-0.5 py-1 text-center text-[10.5px] font-bold",
                        i === 0 || i === months.length - 1
                          ? "bg-[var(--am-navy-900)] text-white"
                          : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                      )}
                    >
                      {monthShort(k, locale)}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>

          <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
            <ul className="flex flex-col gap-2">
              <CheckRow ok={namesOk} label={tfy(locale, "fy.form.check.names")} />
              <CheckRow ok={rangeOk} label={tfy(locale, "fy.form.check.range")} />
              <CheckRow
                ok={rangeOk && !overlap}
                label={overlap ? `${tfy(locale, "fy.form.overlapWith")} ${overlap.code}` : tfy(locale, "fy.form.check.overlap")}
              />
              <CheckRow ok={!codeTaken} label={tfy(locale, "fy.form.check.code")} />
            </ul>
          </div>

          {previous || next ? (
            <div className="hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 lg:block">
              <p className="mb-2 text-[11px] font-bold text-[var(--am-text-muted)]">{tfy(locale, "fy.form.neighbors")}</p>
              <ol className="relative flex flex-col gap-2.5 ps-4 before:absolute before:inset-y-1 before:start-[5px] before:w-px before:bg-[var(--am-border-default)]">
                {[
                  previous ? { key: "prev", code: previous.code, range: `${formatIsoDate(previous.startDate, locale)} – ${formatIsoDate(previous.endDate, locale)}`, current: false } : null,
                  { key: "this", code: effectiveCode || tfy(locale, "fy.form.thisYear"), range: rangeOk ? `${formatIsoDate(startDate, locale)} – ${formatIsoDate(endDate, locale)}` : "—", current: true },
                  next ? { key: "next", code: next.code, range: `${formatIsoDate(next.startDate, locale)} – ${formatIsoDate(next.endDate, locale)}`, current: false } : null,
                ]
                  .filter(Boolean)
                  .map((row) => (
                    <li key={row!.key} className="relative min-w-0">
                      <span
                        className={cn(
                          "absolute -start-4 top-1 size-[11px] rounded-full ring-2 ring-[var(--am-surface-raised)]",
                          row!.current ? "bg-[var(--am-blue-700)]" : "bg-[var(--am-border-strong)]",
                        )}
                        aria-hidden
                      />
                      <p className={cn("truncate font-mono text-[12px] font-bold", row!.current ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-primary)]")} dir="ltr">
                        {row!.code}
                      </p>
                      <p className="truncate text-[11px] text-[var(--am-text-secondary)]">{row!.range}</p>
                    </li>
                  ))}
              </ol>
              {gapDays > 0 ? (
                <p className="mt-2.5 flex items-start gap-1.5 text-[11px] font-semibold text-[var(--am-warning-600)]">
                  <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
                  {formatCount(gapDays, locale)} {tfy(locale, "fy.form.gapBefore")} {previous!.code}
                </p>
              ) : null}
            </div>
          ) : null}
        </aside>

        {/* ── Form sections ── */}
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

          <SectionCard step={1} total={2} icon={CalendarDays} title={tfy(locale, "fy.form.section.period")}>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tfy(locale, "fy.form.presets")}</span>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--am-blue-700)_22%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3 text-[12px] font-bold text-[var(--am-text-secondary)] am-transition-colors hover:border-[var(--am-blue-700)] hover:text-[var(--am-blue-700)]"
                  >
                    {p.id === "next" ? <Sparkles className="size-3.5" aria-hidden /> : <CalendarDays className="size-3.5" aria-hidden />}
                    {tfy(locale, p.key)}
                  </button>
                ))}
              </div>
            </div>
            <Field label={tfy(locale, "fy.form.start")} htmlFor="fy-start" required error={show("startDate")}>
              <IconInput
                id="fy-start"
                icon={CalendarDays}
                type="date"
                dir="ltr"
                value={startDate}
                invalid={Boolean(show("startDate"))}
                onChange={(e) => setPeriod(e.target.value, endDate)}
                onBlur={() => touch("startDate")}
              />
            </Field>
            <Field
              label={tfy(locale, "fy.form.end")}
              htmlFor="fy-end"
              required
              error={show("endDate") ?? (overlap ? errors.endDate : datesValid && !rangeOk ? errors.endDate : undefined)}
              hint={tfy(locale, "fy.form.nonCalendar")}
            >
              <IconInput
                id="fy-end"
                icon={CalendarDays}
                type="date"
                dir="ltr"
                min={startDate || undefined}
                value={endDate}
                invalid={Boolean(overlap || (datesValid && !rangeOk) || show("endDate"))}
                onChange={(e) => setPeriod(startDate, e.target.value)}
                onBlur={() => touch("endDate")}
              />
            </Field>
          </SectionCard>

          <SectionCard step={2} total={2} icon={Languages} title={tfy(locale, "fy.form.section.identity")}>
            <Field label={tfy(locale, "fy.form.nameEn")} htmlFor="fy-name-en" required error={show("nameEn")}>
              <IconInput
                id="fy-name-en"
                icon={Languages}
                dir="ltr"
                value={values.nameEn}
                invalid={Boolean(show("nameEn"))}
                onChange={(e) => {
                  setNamesDirty(true);
                  setValues((v) => ({ ...v, nameEn: e.target.value }));
                }}
                onBlur={() => touch("nameEn")}
              />
            </Field>
            <Field label={tfy(locale, "fy.form.nameAr")} htmlFor="fy-name-ar" required error={show("nameAr")}>
              <IconInput
                id="fy-name-ar"
                icon={Languages}
                dir="rtl"
                value={values.nameAr}
                invalid={Boolean(show("nameAr"))}
                onChange={(e) => {
                  setNamesDirty(true);
                  setValues((v) => ({ ...v, nameAr: e.target.value }));
                }}
                onBlur={() => touch("nameAr")}
              />
            </Field>
            <Field
              label={tfy(locale, "fy.form.code")}
              htmlFor="fy-code"
              error={errors.code}
              hint={
                !values.code.trim() && suggestedCode ? (
                  <>
                    {tfy(locale, "fy.form.suggested")}:{" "}
                    <span className="font-mono font-bold text-[var(--am-text-secondary)]" dir="ltr">
                      {suggestedCode}
                    </span>
                  </>
                ) : undefined
              }
              trailing={
                !values.code.trim() && suggestedCode ? (
                  <button
                    type="button"
                    onClick={() => setValues((v) => ({ ...v, code: suggestedCode }))}
                    className="am-focus-ring rounded-[6px] text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline"
                  >
                    {tfy(locale, "fy.form.useSuggested")}
                  </button>
                ) : null
              }
            >
              <IconInput
                id="fy-code"
                icon={Hash}
                dir="ltr"
                autoComplete="off"
                className="font-mono uppercase"
                placeholder={suggestedCode || "FY2027"}
                value={values.code}
                invalid={Boolean(errors.code)}
                onChange={(e) => setValues((v) => ({ ...v, code: e.target.value.toUpperCase() }))}
                onBlur={() => touch("code")}
              />
            </Field>
          </SectionCard>
        </div>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </ModalDialog>
  );
}
