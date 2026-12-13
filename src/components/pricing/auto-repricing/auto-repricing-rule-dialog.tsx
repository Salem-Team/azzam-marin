"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Calculator,
  Check,
  CircleAlert,
  IdCard,
  Languages,
  ListChecks,
  NotebookPen,
  Pencil,
  Percent,
  Power,
  RefreshCcw,
  Sigma,
  Tags,
  TriangleAlert,
  Zap,
} from "lucide-react";

import {
  DeltaBadge,
  formatFx,
  formatUnitPrice,
  roundingLabel,
  ruleName,
  StatusPill,
  TYPE_COLORS,
  TYPE_ICONS,
  typeLabel,
  useRepricingAccess,
} from "@/components/pricing/auto-repricing/auto-repricing-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { tarh, type AutomaticRepricingKey } from "@/i18n/automatic-repricing-hub";
import {
  AUTO_REPRICE_NOTES_MAX,
  AUTO_REPRICE_ROUNDINGS,
  autoRepriceRuleToForm,
  createAutoRepriceRule,
  EMPTY_AUTO_REPRICE_FORM,
  previewDraftAutoReprice,
  updateAutoRepriceRule,
  useAutoRepriceRules,
  validateAutoRepriceRuleForm,
  type AutoRepriceFieldErrors,
  type AutoRepriceRuleExt,
  type AutoRepriceRuleFormValues,
} from "@/lib/automatic-repricing-store";
import { cn } from "@/lib/cn";
import { useExchangeRates, getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { formatCount } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import { listPriceLists, usePriceLists } from "@/lib/price-lists-store";
import { useLocale } from "@/providers/locale-provider";
import type { AutoRepriceRuleType, PricingCurrency } from "@/types/pricing";
import { useFieldLabel } from "@/components/ui/use-field-label";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type FormValues = Required<AutoRepriceRuleFormValues>;
type FieldKey = keyof AutoRepriceFieldErrors;

const TYPES: readonly AutoRepriceRuleType[] = ["fx_linked", "margin_on_cost"];

interface RuleDialogProps {
  open: boolean;
  editing: AutoRepriceRuleExt | null;
  /** Pre-select a price list when creating (e.g. from a list page link). */
  defaultListId?: string;
  onClose: () => void;
  onSaved: (rule: AutoRepriceRuleExt, mode: "create" | "update") => void;
}

/* ─────────────────────────── Field primitives (warehouse dialog language) ─────────────────────────── */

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
  suffix,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: IconType; invalid?: boolean; suffix?: string }) {
  return (
    <div className="relative">
      <Icon
        className={cn(
          "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2",
          invalid ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
        )}
        aria-hidden
      />
      <input {...props} aria-invalid={invalid || undefined} className={cn(inputBase, "h-10 ps-9", suffix ? "pe-9" : "pe-3", invalidClass(invalid), className)} />
      {suffix ? (
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-[var(--am-text-muted)]">{suffix}</span>
      ) : null}
    </div>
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

function ChoiceCard({
  selected,
  onClick,
  title,
  hint,
  icon: Icon,
  color,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  hint: string;
  icon?: IconType;
  color?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "am-focus-ring relative flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
        selected
          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
      )}
    >
      {Icon ? (
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: color }} aria-hidden>
          <Icon className="size-4" />
        </span>
      ) : (
        <span
          className={cn(
            "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border-2",
            selected ? "border-[var(--am-blue-700)]" : "border-[var(--am-border-default)]",
          )}
          aria-hidden
        >
          {selected ? <span className="size-2 rounded-full bg-[var(--am-blue-700)]" /> : null}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{title}</span>
        <span className="block text-[11px] leading-snug text-[var(--am-text-muted)]">{hint}</span>
      </span>
      {selected && Icon ? (
        <span className="absolute end-1.5 top-1.5 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
          <Check className="size-3" />
        </span>
      ) : null}
    </button>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2.5">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        className={cn(
          "relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full am-transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--am-blue-700)]",
          checked ? "bg-[var(--am-blue-700)]" : "bg-[var(--am-border-default)]",
        )}
        aria-hidden
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white shadow am-transition-colors",
            checked ? "end-0.5" : "start-0.5",
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</span>
        <span className="block text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      </span>
    </label>
  );
}

/* ─────────────────────────── Live calculation ─────────────────────────── */

function PreviewCard({ values, sampleId, onSample }: { values: FormValues; sampleId: string; onSample: (id: string) => void }) {
  const { locale } = useLocale();
  const { canSeeCost } = useRepricingAccess();
  const lists = usePriceLists();
  useItems();
  useExchangeRates();
  const list = lists.find((l) => l.id === values.priceListId);
  const fx = getLatestExchangeRate();
  const preview = previewDraftAutoReprice(values);
  const lines = preview?.lines ?? [];
  const changing = lines.filter((l) => l.status === "change").length;
  const sample = lines.find((l) => l.itemId === sampleId) ?? lines.find((l) => l.status === "change") ?? lines[0];
  const item = sample ? getItemById(sample.itemId) : undefined;
  const TypeIcon = TYPE_ICONS[values.ruleType];
  const name = ruleName(locale, values);

  let formula: ReactNode = null;
  if (sample && item) {
    if (sample.basis === "fx") {
      formula = (
        <>
          <span>{formatUnitPrice(item.sellUsd, "USD", locale)}</span>
          <span className="text-[var(--am-text-muted)]">×</span>
          <span>{formatFx(sample.fxEgpPerUsd)}</span>
        </>
      );
    } else if (sample.basis === "cost_margin") {
      formula = (
        <>
          <span>
            {canSeeCost
              ? formatUnitPrice(
                  sample.currency === "USD" ? item.costUsd : (item.costEgp ?? item.costUsd * (sample.fxEgpPerUsd ?? 0)),
                  sample.currency,
                  locale,
                )
              : tarh(locale, "arh.p.costHidden")}
          </span>
          <span className="text-[var(--am-text-muted)]">×</span>
          <span>{`(1 + ${sample.marginPct ?? 0}%)`}</span>
        </>
      );
    } else {
      formula = <span>{formatUnitPrice(item.sellUsd, "USD", locale)}</span>;
    }
  }

  return (
    <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex lg:self-start">
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tarh(locale, "arh.f.preview")}</p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative h-14 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
        </div>
        <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
          <span
            className="inline-flex size-16 items-center justify-center rounded-[18px] text-white ring-4 ring-[var(--am-surface-raised)]"
            style={{ background: TYPE_COLORS[values.ruleType] }}
            aria-hidden
          >
            <TypeIcon className="size-7" />
          </span>
          <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--am-text-primary)]">
            {name === "—" ? tarh(locale, "arh.f.unnamed") : name}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            {list ? (
              <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                {list.code}
              </span>
            ) : null}
            <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)]" dir="ltr">
              {values.currency}
            </span>
            <StatusPill active={values.active} />
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
          <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.f.scope")}</p>
            <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(lines.length, locale)}</p>
          </div>
          <div className="px-2 py-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.f.scopeChange")}</p>
            <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{formatCount(changing, locale)}</p>
          </div>
        </div>
      </div>

      <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{tarh(locale, "arh.fx.current")}</p>
          <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {fx ? formatFx(fx.egpPerUsd) : tarh(locale, "arh.fx.none")}
          </p>
        </div>
        {sample && item ? (
          <>
            <label className="mt-3 block">
              <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.f.sample")}</span>
              <select
                value={sample.itemId}
                onChange={(e) => onSample(e.target.value)}
                className={cn(inputBase, invalidClass(false), "mt-1 h-9 px-2 text-[12px]")}
              >
                {lines.map((l) => (
                  <option key={l.itemId} value={l.itemId}>
                    {l.itemCode}
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-[11.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              <Sigma className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
              {formula}
              <span className="text-[var(--am-text-muted)]">→ {roundingLabel(locale, values.rounding)}</span>
            </p>
            <dl className="mt-2.5 divide-y divide-[var(--am-border-default)] text-[12px]">
              <div className="flex items-baseline justify-between gap-2 py-1.5">
                <dt className="text-[var(--am-text-secondary)]">{tarh(locale, "arh.f.sampleCurrent")}</dt>
                <dd className="font-semibold tabular-nums" dir="ltr">
                  {formatUnitPrice(sample.previousPrice, sample.currency, locale)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 py-1.5">
                <dt className="font-bold text-[var(--am-text-primary)]">{tarh(locale, "arh.f.sampleNew")}</dt>
                <dd className="flex items-center gap-1.5">
                  <span className="text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatUnitPrice(sample.proposedPrice, sample.currency, locale)}
                  </span>
                  <DeltaBadge pct={sample.changePct} />
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="mt-3 text-[11.5px] text-[var(--am-text-muted)]">{tarh(locale, "arh.f.sampleNone")}</p>
        )}
      </div>
    </aside>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

export function AutoRepricingRuleDialog(props: RuleDialogProps) {
  if (!props.open) return null;
  return <RuleFormSession key={props.editing?.id ?? "create"} {...props} />;
}

function freshForm(defaultListId?: string, currency?: PricingCurrency): FormValues {
  return { ...EMPTY_AUTO_REPRICE_FORM, priceListId: defaultListId ?? "", currency: currency ?? EMPTY_AUTO_REPRICE_FORM.currency };
}

function RuleFormSession({ editing, defaultListId, onClose, onSaved }: RuleDialogProps) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const lists = usePriceLists();
  const rules = useAutoRepriceRules();
  const isEdit = Boolean(editing);
  const [initial] = useState<FormValues>(() =>
    editing
      ? autoRepriceRuleToForm(editing)
      : freshForm(defaultListId, lists.find((l) => l.id === defaultListId)?.currency),
  );
  const [values, setValues] = useState<FormValues>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [sampleId, setSampleId] = useState("");

  const errors = validateAutoRepriceRuleForm(values, { requireArabic: true });
  const errText = (k: FieldKey) => {
    const code = submitted || touched[k] ? errors[k] : undefined;
    return code ? tarh(locale, `arh.err.${code}` as AutomaticRepricingKey) : undefined;
  };
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const list = lists.find((l) => l.id === values.priceListId);
  const listLines = list ? list.items.filter((i) => i.currency === values.currency).length : 0;
  const overlap = values.active
    ? rules.find(
        (r) =>
          r.id !== editing?.id &&
          r.active &&
          r.priceListId === values.priceListId &&
          r.currency === values.currency &&
          r.ruleType === values.ruleType,
      )
    : undefined;

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setConfirmDiscard(false);
    setSaveError("");
    setValues((v) => ({ ...v, [key]: value }));
  }
  const touch = (k: FieldKey) => setTouched((t) => ({ ...t, [k]: true }));

  function requestClose(): boolean {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save() {
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (isEdit && !dirty) {
      setSaveError(tarh(locale, "arh.f.noChanges"));
      return;
    }
    try {
      if (editing) {
        const updated = updateAutoRepriceRule(editing.id, values);
        onSaved(updated, "update");
      } else {
        const created = createAutoRepriceRule(values);
        onSaved(created, "create");
      }
      onClose();
    } catch {
      setSaveError(tarh(locale, "arh.toast.error"));
    }
  }

  const kbd = "rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]";
  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tarh(locale, "arh.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tarh(locale, "arh.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tarh(locale, "arh.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <kbd className={kbd}>Ctrl</kbd>+<kbd className={kbd}>Enter</kbd>
        {tarh(locale, "arh.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tarh(locale, "arh.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save}>
          <Check className="size-4" aria-hidden />
          {tarh(locale, isEdit ? "arh.f.saveChanges" : "arh.f.save")}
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
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <Zap className="size-5" aria-hidden />}
      title={tarh(locale, isEdit ? "arh.f.title.edit" : "arh.f.title.create")}
      subtitle={
        <span dir="auto">
          {list ? (
            <span dir="ltr" className="font-bold text-white">
              {list.code}
            </span>
          ) : null}
          {list ? " · " : null}
          {editing ? ruleName(locale, editing) : tarh(locale, "arh.f.subtitle.new")}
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
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        <PreviewCard values={values} sampleId={sampleId} onSample={setSampleId} />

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

          <SectionCard step={1} icon={IdCard} title={tarh(locale, "arh.f.section.identity")}>
            <Field label={tarh(locale, "arh.f.nameEn")} required error={errText("nameEn")}>
              <IconInput
                icon={Tags}
                name="nameEn"
                aria-label={tarh(locale, "arh.f.nameEn")}
                dir="ltr"
                maxLength={140}
                value={values.nameEn}
                invalid={Boolean(errText("nameEn"))}
                onChange={(e) => set("nameEn", e.target.value)}
                onBlur={() => touch("nameEn")}
                placeholder="EGP list from FX"
              />
            </Field>
            <Field label={tarh(locale, "arh.f.nameAr")} required error={errText("nameAr")}>
              <IconInput
                icon={Languages}
                name="nameAr"
                aria-label={tarh(locale, "arh.f.nameAr")}
                dir="rtl"
                maxLength={140}
                value={values.nameAr}
                invalid={Boolean(errText("nameAr"))}
                onChange={(e) => set("nameAr", e.target.value)}
                onBlur={() => touch("nameAr")}
                placeholder="قائمة الجنيه من سعر الصرف"
              />
            </Field>
            <Field label={tarh(locale, "arh.f.list")} required error={errText("priceListId")} className="sm:col-span-2">
              <EntitySelect
                quickCreate="priceList"
                quickCreateCurrency={values.currency}
                label={tarh(locale, "arh.f.list")}
                placeholder={tarh(locale, "arh.f.listPh")}
                value={values.priceListId}
                invalid={Boolean(errText("priceListId"))}
                options={lists.map((l) => ({
                  id: l.id,
                  label: l.code,
                  secondary: `${locale === "ar" ? l.nameAr : l.nameEn} · ${l.currency}`,
                  keywords: `${l.nameEn} ${l.nameAr}`,
                }))}
                onChange={(id) => {
                  const next = listPriceLists().find((l) => l.id === id);
                  setValues((v) => ({ ...v, priceListId: id, currency: next?.currency ?? v.currency }));
                  touch("priceListId");
                }}
              />
            </Field>
            <Field label={tarh(locale, "arh.f.currency")} hint={tarh(locale, "arh.f.currencyHint")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={tarh(locale, "arh.f.currency")} className="grid grid-cols-2 gap-2">
                {(["EGP", "USD"] as const).map((c) => (
                  <ChoiceCard
                    key={c}
                    selected={values.currency === c}
                    onClick={() => set("currency", c)}
                    title={c}
                    hint={list ? `${formatCount(list.items.filter((i) => i.currency === c).length, locale)} ${tarh(locale, "arh.lines")}` : "—"}
                  />
                ))}
              </div>
              {list && listLines === 0 ? (
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                  <TriangleAlert className="size-3.5" aria-hidden />
                  {tarh(locale, "arh.f.noLines", { cur: values.currency })}
                </p>
              ) : null}
            </Field>
          </SectionCard>

          <SectionCard step={2} icon={Calculator} title={tarh(locale, "arh.f.section.calc")}>
            <Field label={tarh(locale, "arh.f.type")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={tarh(locale, "arh.f.type")} className="grid gap-2 sm:grid-cols-2">
                {TYPES.map((t) => (
                  <ChoiceCard
                    key={t}
                    selected={values.ruleType === t}
                    onClick={() => set("ruleType", t)}
                    title={typeLabel(locale, t)}
                    hint={tarh(locale, `arh.typeHint.${t}` as AutomaticRepricingKey)}
                    icon={TYPE_ICONS[t]}
                    color={TYPE_COLORS[t]}
                  />
                ))}
              </div>
            </Field>
            {values.ruleType === "margin_on_cost" ? (
              <>
                <Field label={tarh(locale, "arh.f.margin")} required error={errText("marginPct")}>
                  <IconInput
                    icon={Percent}
                    inputMode="decimal"
                    dir="ltr"
                    aria-label={tarh(locale, "arh.f.margin")}
                    value={values.marginPct}
                    invalid={Boolean(errText("marginPct"))}
                    onChange={(e) => set("marginPct", e.target.value)}
                    onBlur={() => touch("marginPct")}
                    suffix="%"
                  />
                </Field>
                <Field
                  label={tarh(locale, "arh.f.marginSource")}
                  hint={values.marginSource === "item" ? tarh(locale, "arh.f.marginSourceItemHint") : undefined}
                  className="sm:col-span-2"
                >
                  <div role="radiogroup" aria-label={tarh(locale, "arh.f.marginSource")} className="grid gap-2 sm:grid-cols-2">
                    {(["item", "rule"] as const).map((s) => (
                      <ChoiceCard
                        key={s}
                        selected={values.marginSource === s}
                        onClick={() => set("marginSource", s)}
                        title={tarh(locale, `arh.d.cfg.marginSource.${s}` as AutomaticRepricingKey)}
                        hint={tarh(locale, `arh.f.marginSource.${s}` as AutomaticRepricingKey)}
                      />
                    ))}
                  </div>
                </Field>
              </>
            ) : (
              <p className="flex items-start gap-2 rounded-[10px] bg-[var(--am-blue-100)] px-3 py-2 text-[12px] font-semibold text-[var(--am-blue-700)] sm:col-span-2">
                <RefreshCcw className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {tarh(locale, "arh.d.cfg.usdKept")}
              </p>
            )}
            <Field label={tarh(locale, "arh.f.rounding")}>
              <div role="radiogroup" aria-label={tarh(locale, "arh.f.rounding")} className="inline-flex h-10 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1">
                {AUTO_REPRICE_ROUNDINGS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="radio"
                    aria-checked={values.rounding === r}
                    onClick={() => set("rounding", r)}
                    className={cn(
                      "am-focus-ring flex-1 rounded-[7px] px-3 text-[12px] font-bold tabular-nums am-transition-colors",
                      values.rounding === r
                        ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
                        : "text-[var(--am-text-secondary)]",
                    )}
                    dir="ltr"
                  >
                    {roundingLabel(locale, r)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={tarh(locale, "arh.f.minChange")} hint={tarh(locale, "arh.f.minChangeHint")} error={errText("minChangePct")}>
              <IconInput
                icon={ListChecks}
                inputMode="decimal"
                dir="ltr"
                aria-label={tarh(locale, "arh.f.minChange")}
                value={values.minChangePct}
                invalid={Boolean(errText("minChangePct"))}
                onChange={(e) => set("minChangePct", e.target.value)}
                onBlur={() => touch("minChangePct")}
                suffix="%"
              />
            </Field>
          </SectionCard>

          <SectionCard step={3} icon={Power} title={tarh(locale, "arh.f.section.apply")}>
            <div className={cn(values.ruleType === "fx_linked" && values.currency === "EGP" ? "" : "sm:col-span-2")}>
              <Toggle checked={values.active} onChange={(v) => set("active", v)} label={tarh(locale, "arh.f.active")} hint={tarh(locale, "arh.f.activeHint")} />
            </div>
            {values.ruleType === "fx_linked" && values.currency === "EGP" ? (
              <Toggle
                checked={values.syncCatalogEgp}
                onChange={(v) => set("syncCatalogEgp", v)}
                label={tarh(locale, "arh.f.catalogSync")}
                hint={tarh(locale, "arh.f.catalogSyncHint")}
              />
            ) : null}
            {overlap ? (
              <p
                role="status"
                className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)] sm:col-span-2"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
                {tarh(locale, "arh.f.overlap", { list: list?.code ?? "", cur: values.currency })}
              </p>
            ) : null}
            <Field
              label={tarh(locale, "arh.f.notes")}
              error={errText("notes")}
              className="sm:col-span-2"
              trailing={
                <span
                  className={cn(
                    "text-[10.5px] font-semibold tabular-nums",
                    values.notes.trim().length > AUTO_REPRICE_NOTES_MAX ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
                  )}
                  dir="ltr"
                >
                  {values.notes.trim().length}/{AUTO_REPRICE_NOTES_MAX}
                </span>
              }
            >
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={3}
                  aria-label={tarh(locale, "arh.f.notes")}
                  value={values.notes}
                  aria-invalid={Boolean(errText("notes")) || undefined}
                  onChange={(e) => set("notes", e.target.value)}
                  onBlur={() => touch("notes")}
                  placeholder={tarh(locale, "arh.f.notesPh")}
                  className={cn(inputBase, "min-h-[84px] resize-y py-2.5 ps-9 pe-3", invalidClass(Boolean(errText("notes"))))}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
