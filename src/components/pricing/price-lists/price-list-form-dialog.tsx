"use client";

"use no memo";

import { useRef, useState } from "react";
import {
  Check,
  CircleDollarSign,
  Copy,
  Hash,
  IdCard,
  Languages,
  NotebookPen,
  Pencil,
  Percent,
  Plus,
  Power,
  RotateCcw,
  SlidersHorizontal,
  Tags,
} from "lucide-react";

import {
  BASES,
  BASIS_ICONS,
  basisLabel,
  CurrencyChip,
  formatFx,
  ListStatusPill,
  listName,
  priceListErrorMessage,
} from "@/components/pricing/price-lists/price-lists-shared";
import {
  ChoiceCard,
  DiscardFooter,
  ErrorBanner,
  Field,
  IconInput,
  inputBase,
  invalidClass,
  SectionCard,
  ShortcutHint,
} from "@/components/pricing/price-lists/price-form-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { tpl, tplf, type PriceListsKey } from "@/i18n/price-lists-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate } from "@/lib/format";
import { PRICE_LIST_CODE_RE, suggestPriceListCode } from "@/lib/price-lists-overview";
import {
  approvedFxRate,
  createPriceList,
  isPriceListCodeTaken,
  listPriceLists,
  PriceListError,
  updatePriceList,
} from "@/lib/price-lists-store";
import { useLocale } from "@/providers/locale-provider";
import type { PriceList, PriceListBasis, PriceListFormValues, PriceListStatus, PricingCurrency } from "@/types/pricing";

const NOTES_MAX = 400;

interface FormState {
  code: string;
  nameEn: string;
  nameAr: string;
  currency: PricingCurrency;
  status: PriceListStatus;
  basis: PriceListBasis;
  defaultMarginPct: string;
  notes: string;
  copyFromListId: string;
}

type FieldKey = keyof FormState;

function toForm(list: PriceList): FormState {
  return {
    code: list.code,
    nameEn: list.nameEn,
    nameAr: list.nameAr,
    currency: list.currency,
    status: list.status,
    basis: list.basis ?? "manual",
    defaultMarginPct: list.defaultMarginPct != null ? String(list.defaultMarginPct) : "",
    notes: list.notes ?? "",
    copyFromListId: "",
  };
}

function freshForm(): FormState {
  return {
    code: suggestPriceListCode(listPriceLists().map((l) => l.code)),
    nameEn: "",
    nameAr: "",
    currency: "USD",
    status: "active",
    basis: "manual",
    defaultMarginPct: "",
    notes: "",
    copyFromListId: "",
  };
}

function validate(values: FormState, editingId: string | undefined): Partial<Record<FieldKey, PriceListsKey>> {
  const e: Partial<Record<FieldKey, PriceListsKey>> = {};
  const code = values.code.trim().toUpperCase();
  if (!code) e.code = "pl.e.required";
  else if (!PRICE_LIST_CODE_RE.test(code)) e.code = "pl.e.code";
  else if (isPriceListCodeTaken(code, editingId)) e.code = "pl.e.codeTaken";
  if (!values.nameEn.trim()) e.nameEn = "pl.e.required";
  if (!values.nameAr.trim()) e.nameAr = "pl.e.required";
  const m = values.defaultMarginPct.trim();
  if (m) {
    const n = Number(m);
    if (!Number.isFinite(n) || n < 0 || n > 1000) e.defaultMarginPct = "pl.e.margin";
  } else if (values.basis === "margin_on_cost") {
    e.defaultMarginPct = "pl.e.marginRequired";
  }
  if (values.notes.trim().length > NOTES_MAX) e.notes = "pl.e.required";
  return e;
}

function toValues(f: FormState): PriceListFormValues {
  return {
    code: f.code.trim().toUpperCase(),
    nameEn: f.nameEn.trim(),
    nameAr: f.nameAr.trim(),
    currency: f.currency,
    status: f.status,
    basis: f.basis,
    defaultMarginPct: f.defaultMarginPct.trim(),
    notes: f.notes.trim(),
    copyFromListId: f.copyFromListId || undefined,
  };
}

/* ───────────── Preview ───────────── */

function PreviewCard({ values, lines, since }: { values: FormState; lines: number; since?: string }) {
  const { locale } = useLocale();
  const primary = (locale === "ar" ? values.nameAr || values.nameEn : values.nameEn || values.nameAr).trim();
  const secondary = (locale === "ar" ? values.nameEn : values.nameAr).trim();
  const BasisIcon = BASIS_ICONS[values.basis];
  const checks: { key: PriceListsKey; ok: boolean; optional?: boolean }[] = [
    { key: "pl.f.check.code", ok: PRICE_LIST_CODE_RE.test(values.code.trim().toUpperCase()) },
    { key: "pl.f.check.names", ok: Boolean(values.nameEn.trim() && values.nameAr.trim()) },
    { key: "pl.f.check.basis", ok: values.basis !== "margin_on_cost" || Boolean(values.defaultMarginPct.trim()) },
    { key: "pl.f.check.notes", ok: Boolean(values.notes.trim()), optional: true },
  ];
  const pct = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

  return (
    <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex lg:self-start">
      <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tpl(locale, "pl.f.preview")}</p>
      <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <div className="relative h-14 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
          <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
        </div>
        <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
          <span className="inline-flex size-16 items-center justify-center rounded-[18px] bg-[var(--am-navy-900)] text-white ring-4 ring-[var(--am-surface-raised)]" aria-hidden>
            <Tags className="size-7" />
          </span>
          <p className="mt-1 line-clamp-2 break-words text-[15px] font-bold leading-snug text-[var(--am-text-primary)]">{primary || tpl(locale, "pl.f.unnamed")}</p>
          {secondary ? (
            <p className="line-clamp-1 text-[12px] font-medium text-[var(--am-text-secondary)]" dir={locale === "ar" ? "ltr" : "rtl"}>
              {secondary}
            </p>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-text-primary)]" dir="ltr">
              {values.code.trim().toUpperCase() || "—"}
            </span>
            <CurrencyChip currency={values.currency} />
            <ListStatusPill status={values.status} />
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
          <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tpl(locale, "pl.table.basis")}</p>
            <p className="mt-0.5 flex items-center justify-center gap-1 text-[12px] font-bold text-[var(--am-text-primary)]">
              <BasisIcon className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
              <span className="truncate">{basisLabel(locale, values.basis)}</span>
            </p>
          </div>
          <div className="px-2 py-2.5">
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tpl(locale, "pl.table.lines")}</p>
            <p className="text-[13px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{formatCount(lines, locale)}</p>
          </div>
        </div>
      </div>

      <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12px] font-bold text-[var(--am-text-primary)]">{tpl(locale, "pl.f.completeness")}</p>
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
                {tpl(locale, c.key)}
                {c.optional ? ` · ${tpl(locale, "pl.f.optional")}` : ""}
              </span>
            </li>
          ))}
        </ul>
        {since ? (
          <p className="mt-3 border-t border-[var(--am-border-default)] pt-2.5 text-[11px] text-[var(--am-text-muted)]">
            {tpl(locale, "pl.f.since")} {formatIsoDate(since.slice(0, 10), locale)}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

/* ───────────── Dialog ───────────── */

interface PriceListFormDialogProps {
  open: boolean;
  editing: PriceList | null;
  onClose: () => void;
  onSaved: (list: PriceList, mode: "create" | "update") => void;
  /** Create only — e.g. navigate to the new record. */
  onOpenRecord?: (list: PriceList) => void;
}

export function PriceListFormDialog(props: PriceListFormDialogProps) {
  if (!props.open) return null;
  return <PriceListFormSession key={props.editing?.id ?? "create"} {...props} />;
}

function PriceListFormSession({ editing, onClose, onSaved, onOpenRecord }: PriceListFormDialogProps) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(editing);
  const [initial] = useState<FormState>(() => (editing ? toForm(editing) : freshForm()));
  const [suggested] = useState(initial.code);
  const [values, setValues] = useState<FormState>(initial);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const allLists = listPriceLists();
  const fx = approvedFxRate();
  const errors = validate(values, editing?.id);
  const show = (k: FieldKey) => (submitted || touched[k] ? (errors[k] ? tpl(locale, errors[k]!) : undefined) : undefined);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const source = allLists.find((l) => l.id === values.copyFromListId);
  const today = todayIsoDate();
  const copyLines = source ? source.items.filter((l) => !l.effectiveTo || l.effectiveTo >= today) : [];
  const convertCount = copyLines.filter((l) => l.currency !== values.currency).length;
  const copyBlocked = convertCount > 0 && !fx;
  const previewLines = isEdit ? (editing?.items.length ?? 0) : copyLines.length;

  function set<K extends FieldKey>(key: K, value: FormState[K]) {
    setConfirmDiscard(false);
    setSaveError("");
    setValues((v) => ({ ...v, [key]: value }));
  }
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

  function save() {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(errors).length > 0 || copyBlocked) {
      if (copyBlocked) setSaveError(tpl(locale, "pl.f.copyNoFx"));
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (isEdit && !dirty) {
      setSaveError(tpl(locale, "pl.f.noChanges"));
      return;
    }
    setSubmitting(true);
    try {
      if (editing) {
        const { copyFromListId: _ignored, ...rest } = toValues(values);
        void _ignored;
        const updated = updatePriceList(editing.id, rest);
        onSaved(updated, "update");
        onClose();
        return;
      }
      const created = createPriceList(toValues(values));
      onSaved(created, "create");
      if (onOpenRecord) onOpenRecord(created);
      else onClose();
    } catch (err) {
      const code = err instanceof PriceListError ? err.code : "";
      if (code === "duplicate-code") setTouched((t) => ({ ...t, code: true }));
      setSaveError(priceListErrorMessage(locale, code));
    } finally {
      setSubmitting(false);
    }
  }

  const footer = confirmDiscard ? (
    <DiscardFooter onKeep={() => setConfirmDiscard(false)} onDiscard={onClose} />
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <ShortcutHint />
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tpl(locale, "pl.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={save}>
          {isEdit ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          {tpl(locale, isEdit ? "pl.f.saveChanges" : "pl.f.saveOpen")}
        </button>
      </div>
    </div>
  );

  const total = isEdit ? 3 : 4;
  const copyOptions = [
    { id: "", label: tpl(locale, "pl.f.copyNone") },
    ...allLists.map((l) => ({
      id: l.id,
      label: `${l.code} — ${listName(locale, l)}`,
      secondary: `${l.currency} · ${formatCount(l.items.length, locale)} ${tpl(locale, "pl.f.lines")}`,
      keywords: `${l.code} ${l.nameEn} ${l.nameAr}`,
    })),
  ];

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="2xl"
      variant="brand"
      icon={isEdit ? <Pencil className="size-[18px]" aria-hidden /> : <Tags className="size-5" aria-hidden />}
      title={tpl(locale, isEdit ? "pl.f.title.edit" : "pl.f.title.create")}
      subtitle={
        <span dir="auto">
          <span dir="ltr" className="font-bold text-white">
            {values.code.trim().toUpperCase() || suggested}
          </span>
          {" · "}
          {editing ? listName(locale, editing) : tpl(locale, "pl.f.subtitle.new")}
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
        <PreviewCard values={values} lines={previewLines} since={editing?.createdAt} />

        <div className="flex min-w-0 flex-col gap-3.5">
          <ErrorBanner message={saveError} />

          <SectionCard step={1} total={total} icon={IdCard} title={tpl(locale, "pl.f.section.identity")}>
            <Field label={tpl(locale, "pl.f.nameEn")} required error={show("nameEn")}>
              <IconInput
                icon={Tags}
                name="nameEn"
                aria-label={tpl(locale, "pl.f.nameEn")}
                dir="ltr"
                maxLength={120}
                value={values.nameEn}
                invalid={Boolean(show("nameEn"))}
                onChange={(e) => set("nameEn", e.target.value)}
                onBlur={() => touch("nameEn")}
                placeholder="Wholesale dealers"
              />
            </Field>
            <Field label={tpl(locale, "pl.f.nameAr")} required error={show("nameAr")}>
              <IconInput
                icon={Languages}
                name="nameAr"
                aria-label={tpl(locale, "pl.f.nameAr")}
                dir="rtl"
                maxLength={120}
                value={values.nameAr}
                invalid={Boolean(show("nameAr"))}
                onChange={(e) => set("nameAr", e.target.value)}
                onBlur={() => touch("nameAr")}
                placeholder="تجار الجملة"
              />
            </Field>
            <Field
              label={tpl(locale, "pl.f.code")}
              required
              error={show("code")}
              hint={tpl(locale, "pl.f.codeHint")}
              className="sm:col-span-2"
              trailing={
                !isEdit && values.code.trim().toUpperCase() !== suggested ? (
                  <button
                    type="button"
                    className="am-focus-ring inline-flex items-center gap-1 rounded text-[11px] font-bold text-[var(--am-blue-700)] hover:underline"
                    onClick={() => set("code", suggested)}
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    {tpl(locale, "pl.f.codeReset")}
                  </button>
                ) : null
              }
            >
              <IconInput
                icon={Hash}
                name="code"
                aria-label={tpl(locale, "pl.f.code")}
                dir="ltr"
                maxLength={24}
                className="font-mono uppercase"
                value={values.code}
                invalid={Boolean(show("code"))}
                onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s+/g, "-"))}
                onBlur={() => touch("code")}
                placeholder={suggested}
              />
            </Field>
          </SectionCard>

          <SectionCard step={2} total={total} icon={SlidersHorizontal} title={tpl(locale, "pl.f.section.pricing")}>
            <Field label={tpl(locale, "pl.f.currency")} required className="sm:col-span-2" hint={isEdit && (editing?.items.length ?? 0) > 0 ? tpl(locale, "pl.f.currencyLocked") : undefined}>
              <div role="radiogroup" aria-label={tpl(locale, "pl.f.currency")} className="grid gap-2 sm:grid-cols-2">
                {(["USD", "EGP"] as const).map((c) => (
                  <ChoiceCard
                    key={c}
                    selected={values.currency === c}
                    onSelect={() => set("currency", c)}
                    icon={CircleDollarSign}
                    title={<span dir="ltr">{c}</span>}
                    hint={tpl(locale, `pl.f.currencyHint.${c}` as PriceListsKey)}
                  />
                ))}
              </div>
            </Field>
            <Field label={tpl(locale, "pl.f.basis")} required className="sm:col-span-2">
              <div role="radiogroup" aria-label={tpl(locale, "pl.f.basis")} className="grid gap-2 sm:grid-cols-3">
                {BASES.map((b) => (
                  <ChoiceCard
                    key={b}
                    selected={values.basis === b}
                    onSelect={() => set("basis", b)}
                    icon={BASIS_ICONS[b]}
                    title={basisLabel(locale, b)}
                    hint={tpl(locale, `pl.basisHint.${b}` as PriceListsKey)}
                  />
                ))}
              </div>
              {values.basis === "fx_linked" ? (
                <p className="mt-1 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                  {tpl(locale, "pl.fx.title")}:{" "}
                  <span className="font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                    {fx ? `${formatFx(fx, locale)} EGP` : "—"}
                  </span>
                </p>
              ) : null}
            </Field>
            <Field
              label={tpl(locale, "pl.f.margin")}
              required={values.basis === "margin_on_cost"}
              error={show("defaultMarginPct")}
              hint={tpl(locale, "pl.f.marginHint")}
            >
              <IconInput
                icon={Percent}
                inputMode="decimal"
                dir="ltr"
                aria-label={tpl(locale, "pl.f.margin")}
                value={values.defaultMarginPct}
                invalid={Boolean(show("defaultMarginPct"))}
                onChange={(e) => set("defaultMarginPct", e.target.value.replace(/[^\d.]/g, ""))}
                onBlur={() => touch("defaultMarginPct")}
                placeholder="25"
                suffix="%"
              />
            </Field>
          </SectionCard>

          {!isEdit ? (
            <SectionCard step={3} total={total} icon={Copy} title={tpl(locale, "pl.f.section.seed")}>
              <Field label={tpl(locale, "pl.f.copyFrom")} className="sm:col-span-2" hint={tpl(locale, "pl.f.copyHint")}>
                <SearchableEntitySelect
                  className="w-full"
                  label={tpl(locale, "pl.f.copyFrom")}
                  value={values.copyFromListId}
                  options={copyOptions}
                  onChange={(id) => set("copyFromListId", id)}
                />
              </Field>
              {source ? (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-[10px] border px-3 py-2 text-[12px] font-semibold sm:col-span-2",
                    copyBlocked
                      ? "border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[var(--am-text-primary)]",
                  )}
                  role="status"
                >
                  <Copy className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                  <span>
                    {tplf(locale, "pl.f.copyCount", { n: formatCount(copyLines.length, locale) })}
                    {convertCount > 0
                      ? ` ${copyBlocked ? tpl(locale, "pl.f.copyNoFx") : tplf(locale, "pl.f.copyConvert", { n: formatCount(convertCount, locale), fx: formatFx(fx, locale) })}`
                      : ""}
                  </span>
                </div>
              ) : null}
            </SectionCard>
          ) : null}

          <SectionCard step={total} total={total} icon={Power} title={tpl(locale, "pl.f.section.status")}>
            <Field label={tpl(locale, "pl.f.status")} className="sm:col-span-2">
              <div role="radiogroup" aria-label={tpl(locale, "pl.f.status")} className="grid gap-2 sm:grid-cols-2">
                {(["active", "inactive"] as const).map((s) => (
                  <ChoiceCard
                    key={s}
                    selected={values.status === s}
                    onSelect={() => set("status", s)}
                    tone={s === "active" ? "green" : "neutral"}
                    title={tpl(locale, `pl.status.${s}` as PriceListsKey)}
                    hint={tpl(locale, s === "active" ? "pl.f.statusActiveHint" : "pl.f.statusInactiveHint")}
                  />
                ))}
              </div>
            </Field>
            <Field
              label={tpl(locale, "pl.f.notes")}
              className="sm:col-span-2"
              trailing={
                <span
                  className={cn(
                    "text-[10.5px] font-semibold tabular-nums",
                    values.notes.trim().length > NOTES_MAX ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]",
                  )}
                  dir="ltr"
                >
                  {values.notes.trim().length}/{NOTES_MAX}
                </span>
              }
            >
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={3}
                  aria-label={tpl(locale, "pl.f.notes")}
                  value={values.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  placeholder={tpl(locale, "pl.f.notesPh")}
                  className={cn(inputBase, "min-h-[84px] resize-y py-2.5 ps-9 pe-3", invalidClass(values.notes.trim().length > NOTES_MAX))}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
