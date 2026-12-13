"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeDollarSign,
  CalendarClock,
  CalendarDays,
  Check,
  CircleAlert,
  Lock,
  NotebookPen,
  Pencil,
  Plus,
  TriangleAlert,
  UserRound,
} from "lucide-react";

import {
  formatMoney2,
  formatRate,
  formatSignedPct,
  lockReasonLabel,
  RateStatusPill,
} from "@/components/pricing/exchange-rates/exchange-rates-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tfx, type ExchangeRatesHubKey } from "@/i18n/exchange-rates-hub";
import { activityActorDisplayName, currentActivityActor } from "@/lib/activity-actor";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import {
  hasRateFormIssues,
  parseRateInput,
  RATE_NOTES_MAX,
  validateRateForm,
  type RateRow,
  type RateStatus,
} from "@/lib/exchange-rates-overview";
import { addExchangeRate, ExchangeRateError, listExchangeRates, updateExchangeRate } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";
import type { ExchangeRateFormValues, ExchangeRateRecord } from "@/types/exchange-rate";
import { useFieldLabel } from "@/components/ui/use-field-label";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type FieldKey = keyof ExchangeRateFormValues;

/** A move above this vs the approved rate asks the user to double-check (likely typo). */
const LARGE_MOVE_PCT = 10;

interface ExchangeRateFormDialogProps {
  open: boolean;
  /** Row of the rate being edited (null = record a new rate). */
  editing: RateRow | null;
  /** Current approved rate when the dialog opened. */
  current: ExchangeRateRecord | null;
  onClose: () => void;
  onSaved: (record: ExchangeRateRecord, mode: "create" | "update") => void;
  /** Locked edit → switch to recording a new rate. */
  onRecordNew?: () => void;
}

/* ─────────────────────────── Field primitives ─────────────────────────── */

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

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

function SectionCard({ step, total, icon: Icon, title, children }: { step: number; total: number; icon: IconType; title: string; children: ReactNode }) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(total, locale)}
        </span>
      </header>
      <div className="grid gap-3.5 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Notice({ tone, icon: Icon, children }: { tone: "warning" | "info" | "lock"; icon: IconType; children: ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]",
        tone === "warning"
          ? "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]"
          : tone === "lock"
            ? "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]"
            : "border-[color-mix(in_srgb,var(--am-blue-700)_25%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]",
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "warning" ? "text-[var(--am-warning-600)]" : tone === "lock" ? "text-[var(--am-text-secondary)]" : "text-[var(--am-blue-700)]",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/* ─────────────────────────── Outcome ─────────────────────────── */

type Outcome = RateStatus | "backdated";

function outcomeOf(effectiveDate: string, current: ExchangeRateRecord | null, editingId: string | undefined): Outcome {
  const today = todayIsoDate();
  if (!effectiveDate) return "current";
  if (effectiveDate > today) return "scheduled";
  if (current && current.id !== editingId && effectiveDate < current.effectiveDate) return "backdated";
  return "current";
}

/* ─────────────────────────── Live preview ─────────────────────────── */

function PreviewCard({
  value,
  baseline,
  outcome,
  effectiveDate,
  editing,
}: {
  value: number | null;
  baseline: ExchangeRateRecord | null;
  outcome: Outcome;
  effectiveDate: string;
  editing: RateRow | null;
}) {
  const { locale } = useLocale();
  const actor = currentActivityActor();
  const pct = value != null && baseline && baseline.egpPerUsd > 0 ? ((value - baseline.egpPerUsd) / baseline.egpPerUsd) * 100 : null;
  const samples = [1, 100, 1000];
  return (
    <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex lg:self-start">
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tfx(locale, "fx.f.preview")}</p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 pb-4 pt-3.5 text-white">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
          <p className="text-[11px] font-semibold text-white/75">{tfx(locale, "fx.f.usdOne")}</p>
          <p className="mt-0.5 text-[28px] font-extrabold leading-none tabular-nums" dir="ltr">
            {value != null ? formatRate(value, locale) : "—"}
            <span className="ms-1.5 text-[13px] font-semibold text-white/75">EGP</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {outcome === "backdated" ? (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold">{tfx(locale, "fx.f.outcome.backdated")}</span>
            ) : (
              <RateStatusPill status={outcome} className="bg-white/90" />
            )}
            {effectiveDate ? (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold tabular-nums">{formatIsoDate(effectiveDate, locale)}</span>
            ) : null}
          </div>
        </div>
        <div className="border-b border-[var(--am-border-default)] px-4 py-3">
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tfx(locale, editing ? "fx.f.vsSaved" : "fx.f.vsCurrent")}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
            <span className="tabular-nums text-[var(--am-text-secondary)]">{baseline ? formatRate(baseline.egpPerUsd, locale) : "—"}</span>
            <ArrowRight className="size-3.5 text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden />
            <span className="tabular-nums">{value != null ? formatRate(value, locale) : "—"}</span>
            {pct != null ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                  pct > 0
                    ? "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                    : pct < 0
                      ? "bg-[color-mix(in_srgb,var(--am-success-600)_13%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                      : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                )}
              >
                {formatSignedPct(pct, locale)}
              </span>
            ) : null}
          </p>
        </div>
        <ul className="divide-y divide-[var(--am-border-default)] bg-[var(--am-surface-page)]">
          {samples.map((usd) => (
            <li key={usd} className="flex items-center justify-between gap-2 px-4 py-2 text-[12px]" dir="ltr">
              <span className="font-semibold tabular-nums text-[var(--am-text-secondary)]">{formatMoney2(usd, "USD", locale)}</span>
              <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">
                {value != null ? formatMoney2(usd * value, "EGP", locale) : "—"}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 text-[11.5px]">
        <p className="flex items-center gap-2 font-bold text-[var(--am-text-primary)]">
          <UserRound className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
          {activityActorDisplayName(locale, actor)}
        </p>
        <p className="mt-1 text-[var(--am-text-muted)]">{tfx(locale, "fx.f.stamp")}</p>
        {editing ? (
          <p className="mt-2 border-t border-[var(--am-border-default)] pt-2 text-[var(--am-text-muted)]">
            {tfx(locale, "fx.d.recorded")}: <span className="font-semibold text-[var(--am-text-secondary)]">{formatDateTime(editing.rate.createdAt, locale)}</span>
          </p>
        ) : null}
      </div>
    </aside>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

export function ExchangeRateFormDialog(props: ExchangeRateFormDialogProps) {
  if (!props.open) return null;
  return <ExchangeRateFormSession key={props.editing?.rate.id ?? "create"} {...props} />;
}

function freshForm(): ExchangeRateFormValues {
  return { egpPerUsd: "", effectiveDate: todayIsoDate(), notes: "" };
}

function ExchangeRateFormSession({ editing, current, onClose, onSaved, onRecordNew }: ExchangeRateFormDialogProps) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(editing);
  const locked = Boolean(editing?.lockReason);
  const [initial, setInitial] = useState<ExchangeRateFormValues>(() =>
    editing
      ? { egpPerUsd: String(editing.rate.egpPerUsd), effectiveDate: editing.rate.effectiveDate, notes: editing.rate.notes }
      : freshForm(),
  );
  const [values, setValues] = useState<ExchangeRateFormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const issues = validateRateForm(values, listExchangeRates(), editing?.rate.id);
  const errorText = (k: FieldKey): string | undefined => {
    if (!(submitted || touched[k])) return undefined;
    const code = issues[k];
    return code ? tfx(locale, `fx.f.err.${k}.${code}` as ExchangeRatesHubKey) : undefined;
  };
  const dirty =
    values.egpPerUsd.trim() !== initial.egpPerUsd.trim() ||
    values.effectiveDate !== initial.effectiveDate ||
    values.notes.trim() !== initial.notes.trim();
  const parsed = parseRateInput(values.egpPerUsd);
  const baseline = editing ? editing.rate : current;
  const movePct = parsed != null && baseline && baseline.egpPerUsd > 0 ? ((parsed - baseline.egpPerUsd) / baseline.egpPerUsd) * 100 : null;
  const outcome = outcomeOf(values.effectiveDate, current, editing?.rate.id);

  function set<K extends FieldKey>(key: K, value: ExchangeRateFormValues[K]) {
    setConfirmDiscard(false);
    setSaveError("");
    setValues((v) => ({ ...v, [key]: value }));
  }
  const touch = (k: FieldKey) => {
    if (values[k] === initial[k]) return;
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

  function save(addAnother: boolean) {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (hasRateFormIssues(issues)) {
      if (issues.duplicate) setSaveError(tfx(locale, "fx.f.err.duplicate"));
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (isEdit && !dirty) {
      setSaveError(tfx(locale, "fx.f.noChanges"));
      return;
    }
    setSubmitting(true);
    try {
      const clean: ExchangeRateFormValues = {
        egpPerUsd: values.egpPerUsd.trim().replace(/,/g, "."),
        effectiveDate: values.effectiveDate,
        notes: values.notes.trim(),
      };
      if (editing) {
        const updated = updateExchangeRate(editing.rate.id, clean, { valueLocked: locked });
        onSaved(updated, "update");
        onClose();
        return;
      }
      const created = addExchangeRate(clean);
      onSaved(created, "create");
      if (addAnother) {
        const next = freshForm();
        setInitial(next);
        setValues(next);
        setTouched({});
        setSubmitted(false);
        formRef.current?.querySelector<HTMLInputElement>("input[name='egpPerUsd']")?.focus();
        return;
      }
      onClose();
    } catch (err) {
      const code = err instanceof ExchangeRateError ? err.code : "";
      const key = (
        code === "duplicate"
          ? "fx.f.err.duplicate"
          : code === "rate-locked"
            ? "fx.f.err.locked"
            : code === "no-changes"
              ? "fx.f.noChanges"
              : "fx.toast.error"
      ) as ExchangeRatesHubKey;
      setSaveError(tfx(locale, key));
    } finally {
      setSubmitting(false);
    }
  }

  const kbd =
    "rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]";

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tfx(locale, "fx.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tfx(locale, "fx.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tfx(locale, "fx.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <kbd className={kbd}>Ctrl</kbd>+<kbd className={kbd}>Enter</kbd>
        {tfx(locale, "fx.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tfx(locale, "fx.f.cancel")}
        </button>
        {!isEdit ? (
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" disabled={submitting} onClick={() => save(true)}>
            <Plus className="size-4" aria-hidden />
            {tfx(locale, "fx.f.saveAnother")}
          </button>
        ) : null}
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={() => save(false)}>
          <Check className="size-4" aria-hidden />
          {tfx(locale, isEdit ? (locked ? "fx.f.saveNotes" : "fx.f.saveChanges") : "fx.f.save")}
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
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <BadgeDollarSign className="size-5" aria-hidden />}
      title={tfx(locale, isEdit ? "fx.f.title.edit" : "fx.f.title.create")}
      subtitle={
        editing ? (
          <span dir="ltr" className="font-bold text-white">
            {editing.rate.id} · {formatRate(editing.rate.egpPerUsd, locale)} EGP/USD
          </span>
        ) : current ? (
          <span>
            {tfx(locale, "fx.f.subtitle.current")}{" "}
            <span dir="ltr" className="font-bold text-white">
              {formatRate(current.egpPerUsd, locale)} EGP/USD
            </span>
          </span>
        ) : (
          tfx(locale, "fx.f.subtitle.none")
        )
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
        <PreviewCard value={parsed} baseline={baseline} outcome={outcome} effectiveDate={values.effectiveDate} editing={editing} />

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

          {editing?.lockReason ? (
            <Notice tone="lock" icon={Lock}>
              <p>{tfx(locale, "fx.f.lockedTitle")}</p>
              <p className="mt-0.5 text-[11.5px] font-medium text-[var(--am-text-secondary)]">{lockReasonLabel(locale, editing.lockReason)}</p>
              {onRecordNew ? (
                <button
                  type="button"
                  className="am-focus-ring mt-1.5 inline-flex items-center gap-1 rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline"
                  onClick={onRecordNew}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {tfx(locale, "fx.f.recordNew")}
                </button>
              ) : null}
            </Notice>
          ) : null}

          <div className="flex items-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 lg:hidden">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--am-navy-900)] text-white" aria-hidden>
              <BadgeDollarSign className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {parsed != null ? formatRate(parsed, locale) : "—"} <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">EGP/USD</span>
              </p>
              <p className="text-[11.5px] text-[var(--am-text-secondary)]">
                {values.effectiveDate ? formatIsoDate(values.effectiveDate, locale) : "—"}
                {movePct != null ? <span dir="ltr"> · {formatSignedPct(movePct, locale)}</span> : null}
              </p>
            </div>
            {outcome !== "backdated" ? <RateStatusPill status={outcome} /> : null}
          </div>

          <SectionCard step={1} total={2} icon={BadgeDollarSign} title={tfx(locale, "fx.f.section.rate")}>
            <Field label={tfx(locale, "fx.f.rate")} required error={errorText("egpPerUsd")} hint={tfx(locale, "fx.f.rateHint")}>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[11.5px] font-bold text-[var(--am-text-muted)]" dir="ltr">
                  EGP
                </span>
                <input
                  name="egpPerUsd"
                  aria-label={tfx(locale, "fx.f.rate")}
                  dir="ltr"
                  inputMode="decimal"
                  autoComplete="off"
                  autoFocus={!isEdit}
                  disabled={locked}
                  value={values.egpPerUsd}
                  aria-invalid={Boolean(errorText("egpPerUsd")) || undefined}
                  onChange={(e) => set("egpPerUsd", e.target.value)}
                  onBlur={() => touch("egpPerUsd")}
                  placeholder={current ? formatRate(current.egpPerUsd, "en") : "48.50"}
                  className={cn(inputBase, "h-11 ps-12 pe-16 text-[16px] font-bold tabular-nums", invalidClass(Boolean(errorText("egpPerUsd"))))}
                />
                <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[11px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
                  / 1 USD
                </span>
              </div>
            </Field>
            <Field
              label={tfx(locale, "fx.f.effective")}
              required
              error={errorText("effectiveDate")}
              trailing={
                !locked && values.effectiveDate !== todayIsoDate() ? (
                  <button
                    type="button"
                    className="am-focus-ring rounded text-[11px] font-bold text-[var(--am-blue-700)] hover:underline"
                    onClick={() => set("effectiveDate", todayIsoDate())}
                  >
                    {tfx(locale, "fx.f.today")}
                  </button>
                ) : null
              }
            >
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                <input
                  type="date"
                  name="effectiveDate"
                  aria-label={tfx(locale, "fx.f.effective")}
                  dir="ltr"
                  disabled={locked}
                  value={values.effectiveDate}
                  aria-invalid={Boolean(errorText("effectiveDate")) || undefined}
                  onChange={(e) => set("effectiveDate", e.target.value)}
                  onBlur={() => touch("effectiveDate")}
                  className={cn(inputBase, "h-11 ps-9 pe-3", invalidClass(Boolean(errorText("effectiveDate"))))}
                />
              </div>
            </Field>

            {!locked && movePct != null && Math.abs(movePct) >= LARGE_MOVE_PCT ? (
              <div className="sm:col-span-2">
                <Notice tone="warning" icon={TriangleAlert}>
                  {tfx(locale, "fx.f.warn.large").replace("{pct}", formatSignedPct(movePct, locale))}
                </Notice>
              </div>
            ) : null}
            {!locked && outcome === "scheduled" ? (
              <div className="sm:col-span-2">
                <Notice tone="info" icon={CalendarClock}>
                  {tfx(locale, "fx.f.warn.scheduled").replace("{date}", formatIsoDate(values.effectiveDate, locale))}
                </Notice>
              </div>
            ) : null}
            {!locked && outcome === "backdated" && current ? (
              <div className="sm:col-span-2">
                <Notice tone="warning" icon={TriangleAlert}>
                  {tfx(locale, "fx.f.warn.backdated").replace("{date}", formatIsoDate(current.effectiveDate, locale))}
                </Notice>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard step={2} total={2} icon={NotebookPen} title={tfx(locale, "fx.f.section.notes")}>
            <Field
              label={tfx(locale, "fx.f.notes")}
              error={errorText("notes")}
              className="sm:col-span-2"
              trailing={
                <span
                  className={cn(
                    "text-[10.5px] font-semibold tabular-nums",
                    values.notes.trim().length > RATE_NOTES_MAX ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
                  )}
                  dir="ltr"
                >
                  {values.notes.trim().length}/{RATE_NOTES_MAX}
                </span>
              }
            >
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={3}
                  name="notes"
                  aria-label={tfx(locale, "fx.f.notes")}
                  value={values.notes}
                  aria-invalid={Boolean(errorText("notes")) || undefined}
                  onChange={(e) => set("notes", e.target.value)}
                  onBlur={() => touch("notes")}
                  placeholder={tfx(locale, "fx.f.notesPh")}
                  className={cn(inputBase, "min-h-[84px] resize-y py-2.5 ps-9 pe-3", invalidClass(Boolean(errorText("notes"))))}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
