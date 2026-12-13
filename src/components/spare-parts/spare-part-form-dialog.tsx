"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  BadgePercent,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cog,
  EyeOff,
  Factory,
  Filter,
  GitCompareArrows,
  Globe2,
  Hash,
  Package,
  Pencil,
  Search,
  Ship,
  Tags,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { ItemCodeSelect } from "@/components/items/item-code-select";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { SPARE_CATEGORY_ICONS } from "@/components/spare-parts/spare-part-visuals";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { tsp } from "@/i18n/spare-hub";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatMoney, formatShare } from "@/lib/format";
import {
  getItemByCode,
  isItemCodeTaken,
  listItems,
} from "@/lib/items-store";
import {
  mergeManufacturerOptions,
  mergeUnitOptions,
} from "@/lib/items/item-form-options";
import {
  getMarineEngineById,
  listActiveMarineEngines,
  useMarineEngines,
} from "@/lib/marine-engines-store";
import {
  COMPATIBILITY_DEGREES,
  PART_CATEGORIES,
} from "@/lib/spare-parts/spare-part-persist";
import {
  EMPTY_SPARE_FORM,
  hasSpareFieldErrors,
  validateSparePartForm,
  type SpareFieldErrors,
  type SpareFormScope,
} from "@/lib/spare-parts/spare-part-validation";
import {
  isSparePartNumberTaken,
  listSpareParts,
  sparePartsForItemId,
  spareToFormValues,
  useSpareParts,
} from "@/lib/spare-parts-store";
import { getCountryLabel } from "@/lib/world-countries";
import type {
  CatalogItem,
  CompatibilityDegreeId,
  PartCategoryId,
  SparePartFormValues,
  SparePartRecord,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { useFieldLabel } from "@/components/ui/use-field-label";

const CATEGORIES = PART_CATEGORIES;

const STEPS = [1, 2, 3, 4, 5] as const;
type Step = (typeof STEPS)[number];

const STEP_SCOPES: Record<Step, SpareFormScope | "review"> = {
  1: "identity",
  2: "classify",
  3: "catalog",
  4: "compat",
  5: "review",
};

const STEP_ICONS: Record<Step, LucideIcon> = {
  1: Hash,
  2: Tags,
  3: BadgePercent,
  4: GitCompareArrows,
  5: BadgeCheck,
};

const fieldClass =
  "am-focus-ring mt-1 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] text-[var(--am-text-primary)] outline-none placeholder:text-[var(--am-text-muted)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-secondary)]";

const labelClass =
  "text-[12px] font-semibold text-[var(--am-text-secondary)]";

export type SparePartWizardResult = {
  part: SparePartRecord;
  item: CatalogItem;
};

interface SparePartFormDialogProps {
  open: boolean;
  locale: Locale;
  mode: "create" | "edit";
  part: SparePartRecord | null;
  item: CatalogItem | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (
    values: SparePartFormValues,
  ) => Promise<SparePartWizardResult | void> | SparePartWizardResult | void;
  onOpenRecord?: (partId: string) => void;
}

export function SparePartFormDialog({
  open,
  locale,
  mode,
  part,
  item,
  submitting: submittingProp = false,
  onClose,
  onSubmit,
  onOpenRecord,
}: SparePartFormDialogProps) {
  if (!open) return null;
  if (mode === "edit" && !part) return null;

  return (
    <SparePartWizardBody
      locale={locale}
      mode={mode}
      part={part}
      item={item}
      externalSubmitting={submittingProp}
      onClose={onClose}
      onSubmit={onSubmit}
      onOpenRecord={onOpenRecord}
    />
  );
}

function SparePartWizardBody({
  locale,
  mode,
  part,
  item,
  externalSubmitting,
  onClose,
  onSubmit,
  onOpenRecord,
}: {
  locale: Locale;
  mode: "create" | "edit";
  part: SparePartRecord | null;
  item: CatalogItem | null;
  externalSubmitting: boolean;
  onClose: () => void;
  onSubmit: (
    values: SparePartFormValues,
  ) => Promise<SparePartWizardResult | void> | SparePartWizardResult | void;
  onOpenRecord?: (partId: string) => void;
}) {
  const isEdit = mode === "edit";

  const initialValues = useMemo(() => {
    if (isEdit && part) {
      return spareToFormValues(part, item ?? undefined, locale);
    }
    return {
      ...EMPTY_SPARE_FORM,
      itemCode: "",
      manufacturer: "Yanmar",
      countryCode: "JP",
      countryOfOrigin: getCountryLabel("JP", locale) || "Japan",
    };
  }, [isEdit, part, item, locale]);

  const [step, setStep] = useState<Step>(1);
  const [values, setValues] = useState<SparePartFormValues>(() => initialValues);
  const [baseline] = useState(() => JSON.stringify(initialValues));
  const [errors, setErrors] = useState<SpareFieldErrors>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SparePartWizardResult | null>(null);

  const busy = submitting || externalSubmitting;
  const dirty = JSON.stringify(values) !== baseline;
  // Dialog only mounts client-side after a user action, so role checks are safe here.
  const canSeeCost = canViewCostClass("item_cost");
  const canSeeProfit = canViewCostClass("profitability");
  const rates = useExchangeRates();
  /** Latest approved EGP/USD on or before today (annex §27/§28). */
  const approvedRate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const row = [...rates]
      .filter((r) => r.effectiveDate <= today && r.egpPerUsd > 0)
      .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0];
    return row?.egpPerUsd ?? null;
  }, [rates]);
  const livePricing = useMemo(
    () => formPricing(values.sellEgp, values.costEgp, approvedRate),
    [values.sellEgp, values.costEgp, approvedRate],
  );
  const [engineQuery, setEngineQuery] = useState("");
  const [altQuery, setAltQuery] = useState("");

  const otherSpares = useMemo(
    () => listSpareParts().filter((p) => p.id !== part?.id),
    [part?.id],
  );

  const allSpares = useSpareParts();
  useMarineEngines();
  const selectableEngines = useMemo(() => {
    const active = listActiveMarineEngines();
    // Keep already-linked inactive engines visible so edits do not drop them silently.
    const linkedInactive = values.compatibleEngineIds
      .map((id) => {
        if (active.some((e) => e.id === id)) return null;
        return getMarineEngineById(id) ?? null;
      })
      .filter((e): e is NonNullable<typeof e> => e != null);
    return [...active, ...linkedInactive];
  }, [values.compatibleEngineIds]);

  const boundItemIds = useMemo(
    () => new Set(allSpares.map((p) => p.itemId)),
    [allSpares],
  );

  function isDuplicateItemCode(code: string): boolean {
    if (isEdit) {
      return isItemCodeTaken(code, item?.id);
    }
    const existing = getItemByCode(code);
    if (!existing) return false;
    return sparePartsForItemId(existing.id).length > 0;
  }

  const manufacturers = useMemo(
    () =>
      mergeManufacturerOptions([
        values.manufacturer,
        ...allSpares.map((p) => p.manufacturer),
        ...listItems().map((i) => i.manufacturer),
      ]),
    [allSpares, values.manufacturer],
  );

  const units = useMemo(
    () =>
      mergeUnitOptions([
        values.unitOfMeasure,
        ...listItems().map((i) => i.unitOfMeasure),
      ]),
    [values.unitOfMeasure],
  );

  const partCategoryOptions = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        id: c,
        label: tc(locale, `spare.category.${c}` as CatalogKey),
      })),
    [locale],
  );

  const manufacturerOptions = useMemo(
    () =>
      manufacturers.map((m) => ({ id: m, label: m, keywords: m })),
    [manufacturers],
  );

  const unitOptions = useMemo(
    () => units.map((u) => ({ id: u, label: u })),
    [units],
  );

  const spareStatusOptions = useMemo(
    () =>
      (["active", "inactive", "discontinued"] as const).map((s) => ({
        id: s,
        label: tc(locale, `items.status.${s}` as CatalogKey),
      })),
    [locale],
  );

  const compatDegreeOptions = useMemo(
    () =>
      COMPATIBILITY_DEGREES.map((d) => ({
        id: d,
        label: tc(locale, `spare.compat.degree.${d}`),
      })),
    [locale],
  );

  const stepLabels = useMemo(
    () =>
      ({
        1: tc(locale, "spare.wizard.step1"),
        2: tc(locale, "spare.wizard.step2"),
        3: tc(locale, "spare.wizard.step3"),
        4: tc(locale, "spare.wizard.step4"),
        5: tc(locale, "spare.wizard.step5"),
      }) satisfies Record<Step, string>,
    [locale],
  );

  function setField<K extends keyof SparePartFormValues>(
    key: K,
    value: SparePartFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function applyItemSelection(
    result:
      | { kind: "existing"; item: CatalogItem }
      | { kind: "new"; itemCode: string },
  ) {
    if (result.kind === "new") {
      setValues((prev) => ({
        ...prev,
        itemCode: result.itemCode,
      }));
      return;
    }
    const selected = result.item;
    setValues((prev) => ({
      ...prev,
      itemCode: selected.itemCode,
      nameEn: selected.nameEn || prev.nameEn,
      nameAr: selected.nameAr || prev.nameAr,
      descriptionEn: selected.descriptionEn || prev.descriptionEn,
      descriptionAr: selected.descriptionAr || prev.descriptionAr,
      partNumber: selected.partNumber || prev.partNumber,
      oemNumber: selected.oemNumber || prev.oemNumber,
      manufacturerPartNumber:
        selected.partNumber || prev.manufacturerPartNumber,
      manufacturer: selected.manufacturer || prev.manufacturer,
      countryCode: selected.countryCode || prev.countryCode,
      countryOfOrigin:
        selected.countryOfOrigin ||
        getCountryLabel(selected.countryCode, locale) ||
        prev.countryOfOrigin,
      relatedEngineType:
        selected.relatedEngineType?.trim() || prev.relatedEngineType,
      unitOfMeasure: selected.unitOfMeasure || prev.unitOfMeasure,
      minStock:
        selected.minStock != null ? String(selected.minStock) : prev.minStock,
      sellEgp: selected.sellEgp != null ? String(selected.sellEgp) : prev.sellEgp,
      costEgp:
        selected.costEgp != null ? String(selected.costEgp) : prev.costEgp,
      status: selected.status || prev.status,
    }));
  }

  function requestClose() {
    if (busy) return false;
    if (saved) {
      onClose();
      return true;
    }
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    setConfirmDiscard(false);
    onClose();
    return true;
  }

  function validateStep(current: Step): boolean {
    const scope = STEP_SCOPES[current];
    if (scope === "review" || scope === "compat") {
      setErrors({});
      return true;
    }
    const nextErrors = validateSparePartForm(values, locale, scope, {
      duplicateCode: isDuplicateItemCode(values.itemCode),
      duplicatePartNumber: isSparePartNumberTaken(
        values.partNumber,
        isEdit ? part?.id : undefined,
      ),
    });
    setErrors(nextErrors);
    return !hasSpareFieldErrors(nextErrors);
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(5, s + 1) as Step);
  }

  function goBack() {
    setErrors({});
    setStep((s) => Math.max(1, s - 1) as Step);
  }

  function goToStep(target: Step) {
    if (target >= step) return;
    setErrors({});
    setStep(target);
  }

  function toggleEngine(id: string) {
    setValues((prev) => {
      const has = prev.compatibleEngineIds.includes(id);
      return {
        ...prev,
        compatibleEngineIds: has
          ? prev.compatibleEngineIds.filter((x) => x !== id)
          : [...prev.compatibleEngineIds, id],
      };
    });
  }

  function toggleAlt(id: string) {
    setValues((prev) => {
      const has = prev.alternativeLinks.some((l) => l.partId === id);
      return {
        ...prev,
        alternativeLinks: has
          ? prev.alternativeLinks.filter((l) => l.partId !== id)
          : [
              ...prev.alternativeLinks,
              {
                partId: id,
                relationshipType: "alternative" as const,
                degree: "exact" as CompatibilityDegreeId,
                notes: "",
              },
            ],
      };
    });
  }

  function setAltDegree(id: string, degree: CompatibilityDegreeId) {
    setValues((prev) => ({
      ...prev,
      alternativeLinks: prev.alternativeLinks.map((l) =>
        l.partId === id ? { ...l, degree } : l,
      ),
    }));
  }

  async function handleFinalSubmit() {
    if (busy) return;
    const allErrors = validateSparePartForm(values, locale, "all", {
      duplicateCode: isDuplicateItemCode(values.itemCode),
      duplicatePartNumber: isSparePartNumberTaken(
        values.partNumber,
        isEdit ? part?.id : undefined,
      ),
    });
    setErrors(allErrors);
    if (hasSpareFieldErrors(allErrors)) {
      if (allErrors.itemCode || allErrors.partNumber || allErrors.nameEn || allErrors.nameAr) {
        setStep(1);
      } else if (allErrors.manufacturer || allErrors.countryCode) {
        setStep(2);
      } else {
        setStep(3);
      }
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await onSubmit(values);
      if (result && "part" in result) {
        setSaved(result);
      } else if (isEdit && part && item) {
        setSaved({ part, item });
      } else {
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "duplicate-part") {
        setSubmitError(tc(locale, "spare.form.duplicatePart"));
        setStep(1);
      } else if (msg !== "persist-failed") {
        setSubmitError(tc(locale, "spare.form.saveError"));
      } else {
        setSubmitError(tc(locale, "spare.form.saveError"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const dialogTitle = tc(
    locale,
    isEdit ? "spare.form.editTitle" : "spare.form.addTitle",
  );

  if (saved) {
    const name =
      locale === "ar"
        ? saved.item.nameAr || saved.part.partNumber
        : saved.item.nameEn || saved.part.partNumber;
    return (
      <ModalDialog
        open
        onClose={onClose}
        title={tc(locale, "spare.form.saveSuccess")}
        variant="brand"
        icon={<CheckCircle2 className="size-5" aria-hidden />}
        size="md"
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tc(locale, "spare.wizard.done")}
            </button>
            {onOpenRecord ? (
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring"
                onClick={() => onOpenRecord(saved.part.id)}
              >
                {tc(locale, "spare.wizard.openRecord")}
              </button>
            ) : null}
          </>
        }
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <CheckCircle2 className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-[var(--am-text-primary)]">{name}</p>
            <p className="font-mono text-[12.5px] tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {saved.part.partNumber} · {saved.item.itemCode}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--am-text-muted)]">{tsp(locale, "sp.form.local")}</p>
      </ModalDialog>
    );
  }

  const previewName = (locale === "ar" ? values.nameAr : values.nameEn).trim();
  const previewAlt = (locale === "ar" ? values.nameEn : values.nameAr).trim();
  const StepIcon = STEP_ICONS[step];
  const stepHints: Record<Step, string> = {
    1: tc(locale, "spare.form.addHint"),
    2: tc(locale, "spare.wizard.classifyHint"),
    3: tc(locale, "items.wizard.stockHint"),
    4: tc(locale, "spare.wizard.compatOptional"),
    5: tc(locale, "spare.wizard.reviewHint"),
  };
  const eq = engineQuery.trim().toLowerCase();
  const visibleEngines = eq
    ? selectableEngines.filter((e) =>
        `${e.manufacturer} ${e.model}`.toLowerCase().includes(eq),
      )
    : selectableEngines;
  const aq = altQuery.trim().toLowerCase();
  const visibleAlts = aq
    ? otherSpares.filter((p) =>
        `${p.partNumber} ${p.manufacturer} ${p.oemNumber ?? ""}`
          .toLowerCase()
          .includes(aq),
      )
    : otherSpares;

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      title={dialogTitle}
      variant="brand"
      icon={
        isEdit ? (
          <Pencil className="size-5" aria-hidden />
        ) : (
          <Wrench className="size-5" aria-hidden />
        )
      }
      subtitle={
        isEdit && part ? (
          <span dir="ltr">
            {part.partNumber}
            {item ? ` · ${item.itemCode}` : ""}
          </span>
        ) : (
          tsp(locale, "sp.form.addSubtitle")
        )
      }
      size="2xl"
      bodyClassName="bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-page))]"
      footer={
        confirmDiscard ? (
          <>
            <p className="me-auto text-[12.5px] font-medium text-[var(--am-text-secondary)]">
              {tc(locale, "items.wizard.unsaved")}
            </p>
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={() => setConfirmDiscard(false)}
            >
              {tc(locale, "items.wizard.keepEditing")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[8px] bg-[var(--am-danger-600)] px-3.5 text-[12.5px] font-semibold text-white hover:opacity-90"
              onClick={() => {
                setConfirmDiscard(false);
                onClose();
              }}
            >
              {tc(locale, "items.wizard.discard")}
            </button>
          </>
        ) : (
          <>
            <span className="me-auto hidden items-center gap-2 text-[12px] font-semibold text-[var(--am-text-secondary)] sm:inline-flex">
              {tsp(locale, "sp.form.stepOf")}
              <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {step} / 5
              </span>
              <span className="flex gap-1" aria-hidden>
                {STEPS.map((st) => (
                  <span
                    key={st}
                    className={cn(
                      "h-1.5 rounded-full am-transition-colors",
                      st === step
                        ? "w-5 bg-[var(--am-blue-700)]"
                        : st < step
                          ? "w-1.5 bg-[var(--am-blue-700)]/60"
                          : "w-1.5 bg-[var(--am-border-default)]",
                    )}
                  />
                ))}
              </span>
            </span>
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={() => requestClose()}
              disabled={busy}
            >
              {tc(locale, "items.form.cancel")}
            </button>
            {step > 1 ? (
              <button
                type="button"
                className="am-btn am-btn--secondary am-focus-ring"
                onClick={goBack}
                disabled={busy}
              >
                <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                {tc(locale, "spare.wizard.back")}
              </button>
            ) : null}
            {step < 5 ? (
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring"
                onClick={goNext}
              >
                {tc(locale, "spare.wizard.next")}
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring disabled:opacity-60"
                onClick={() => void handleFinalSubmit()}
                disabled={busy}
              >
                <CheckCircle2 className="size-4" aria-hidden />
                {busy
                  ? tc(locale, "spare.form.saving")
                  : isEdit
                    ? tc(locale, "spare.wizard.saveChanges")
                    : tc(locale, "spare.wizard.create")}
              </button>
            )}
          </>
        )
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
      <div className="min-w-0 space-y-4">
        <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2.5 shadow-[0_1px_6px_rgba(8,60,130,0.06)]">
        <WizardStepper
          progressLabel={tcCount(locale, "spare.wizard.stepLabel", {
            current: step,
            total: 5,
          })}
          current={step}
          onStepSelect={(id) => goToStep(id as Step)}
          steps={STEPS.map((s) => ({
            id: s,
            label: stepLabels[s],
            icon: STEP_ICONS[s],
          }))}
        />
        </div>

        {submitError ? (
          <p
            className="rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-danger-600)]"
            role="alert"
          >
            {submitError}
          </p>
        ) : null}

        <div
          key={step}
          className="am-wizard-panel overflow-hidden rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_2px_10px_rgba(8,60,130,0.08)]"
        >
          <div className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))] px-4 py-2.5">
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-navy-900)] text-white">
              <StepIcon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold text-[var(--am-text-primary)]">{stepLabels[step]}</h3>
              <p className="truncate text-[11.5px] text-[var(--am-text-secondary)]">{stepHints[step]}</p>
            </div>
          </div>
          <div className="space-y-4 p-4">
          {step === 1 ? (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label={`${tc(locale, "items.col.code")} *`}
                error={errors.itemCode}
              >
                <ItemCodeSelect
                  value={values.itemCode}
                  onChange={applyItemSelection}
                  locale={locale}
                  label={tc(locale, "items.col.code")}
                  excludeItemIds={boundItemIds}
                  invalid={Boolean(errors.itemCode)}
                  required
                  disabled={isEdit}
                  placeholder={tc(locale, "spare.form.selectItem")}
                  searchPlaceholder={tc(locale, "spare.form.searchItems")}
                  emptyLabel={tc(locale, "spare.form.noItems")}
                  newCodeLabel={tc(locale, "spare.form.newItemCode")}
                />
                {isEdit ? (
                  <span className="mt-1 block text-[11px] text-[var(--am-text-muted)]">
                    {tsp(locale, "sp.form.codeLocked")}
                  </span>
                ) : null}
              </Field>
              <Field
                label={`${tc(locale, "spare.col.part")} *`}
                error={errors.partNumber}
              >
                <input
                  className={cn(
                    fieldClass,
                    "font-mono",
                    errors.partNumber && "border-[var(--am-danger-600)]",
                  )}
                  dir="ltr"
                  value={values.partNumber}
                  onChange={(e) => setField("partNumber", e.target.value)}
                  aria-invalid={Boolean(errors.partNumber)}
                  aria-required
                />
              </Field>
              <Field label={tc(locale, "spare.col.oem")} error={errors.oemNumber}>
                <input
                  className={cn(fieldClass, "font-mono")}
                  dir="ltr"
                  value={values.oemNumber}
                  onChange={(e) => setField("oemNumber", e.target.value)}
                />
              </Field>
              <Field label={tc(locale, "spare.col.mpn")}>
                <input
                  className={cn(fieldClass, "font-mono")}
                  dir="ltr"
                  value={values.manufacturerPartNumber}
                  onChange={(e) =>
                    setField("manufacturerPartNumber", e.target.value)
                  }
                />
              </Field>
              <Field
                label={`${tc(locale, "items.col.nameAr")} *`}
                error={errors.nameAr}
              >
                <input
                  className={cn(
                    fieldClass,
                    errors.nameAr && "border-[var(--am-danger-600)]",
                  )}
                  dir="rtl"
                  value={values.nameAr}
                  onChange={(e) => setField("nameAr", e.target.value)}
                  aria-invalid={Boolean(errors.nameAr)}
                  aria-required
                />
              </Field>
              <Field
                label={`${tc(locale, "items.col.nameEn")} *`}
                error={errors.nameEn}
              >
                <input
                  className={cn(
                    fieldClass,
                    errors.nameEn && "border-[var(--am-danger-600)]",
                  )}
                  dir="ltr"
                  value={values.nameEn}
                  onChange={(e) => setField("nameEn", e.target.value)}
                  aria-invalid={Boolean(errors.nameEn)}
                  aria-required
                />
              </Field>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={tc(locale, "spare.filter.category")}>
                <SearchableEntitySelect
                  label={tc(locale, "spare.filter.category")}
                  className="mt-1"
                  value={values.partCategory}
                  onChange={(id) =>
                    setField("partCategory", id as PartCategoryId)
                  }
                  options={partCategoryOptions}
                />
              </Field>
              <Field
                label={`${tc(locale, "catalog.filter.manufacturer")} *`}
                error={errors.manufacturer}
              >
                <SearchableEntitySelect
                  label={tc(locale, "catalog.filter.manufacturer")}
                  required
                  invalid={Boolean(errors.manufacturer)}
                  className="mt-1"
                  creatable
                  addAriaLabel={locale === "ar" ? "إضافة شركة مصنعة" : "Add manufacturer"}
                  value={values.manufacturer}
                  onChange={(id) => setField("manufacturer", id)}
                  options={manufacturerOptions}
                />
              </Field>
              <div className="min-w-0 sm:col-span-2">
                <WorldCountrySelect
                  locale={locale}
                  label={`${tc(locale, "spare.col.origin")} *`}
                  value={values.countryCode}
                  invalid={Boolean(errors.countryCode)}
                  required
                  onChange={(code, label) => {
                    setField("countryCode", code);
                    setField("countryOfOrigin", label);
                  }}
                />
                {errors.countryCode ? (
                  <p
                    className="mt-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]"
                    role="alert"
                  >
                    {errors.countryCode}
                  </p>
                ) : null}
              </div>
              <Field label={tc(locale, "spare.col.engineType")}>
                <input
                  className={fieldClass}
                  value={values.relatedEngineType}
                  onChange={(e) =>
                    setField("relatedEngineType", e.target.value)
                  }
                  placeholder="e.g. 6LY3 / D4"
                />
              </Field>
            </section>
          ) : null}

          {step === 3 ? (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field
                label={`${tc(locale, "items.col.uom")} *`}
                error={errors.unitOfMeasure}
              >
                <SearchableEntitySelect
                  label={tc(locale, "items.col.uom")}
                  required
                  invalid={Boolean(errors.unitOfMeasure)}
                  className="mt-1"
                  creatable
                  addAriaLabel={locale === "ar" ? "إضافة وحدة" : "Add unit"}
                  value={values.unitOfMeasure}
                  onChange={(id) => setField("unitOfMeasure", id)}
                  options={unitOptions}
                />
              </Field>
              <Field
                label={tc(locale, "items.col.minStock")}
                error={errors.minStock}
              >
                <input
                  className={cn(
                    fieldClass,
                    errors.minStock && "border-[var(--am-danger-600)]",
                  )}
                  dir="ltr"
                  inputMode="numeric"
                  value={values.minStock}
                  onChange={(e) => setField("minStock", e.target.value)}
                />
              </Field>
              <Field
                label={tc(locale, "items.col.sellEgp")}
                error={errors.sellEgp}
              >
                <input
                  className={cn(
                    fieldClass,
                    errors.sellEgp && "border-[var(--am-danger-600)]",
                  )}
                  dir="ltr"
                  inputMode="decimal"
                  value={values.sellEgp}
                  onChange={(e) => setField("sellEgp", e.target.value)}
                />
              </Field>
              {canSeeCost ? (
              <Field
                label={tc(locale, "items.col.costEgp")}
                error={errors.costEgp}
              >
                <input
                  className={cn(
                    fieldClass,
                    errors.costEgp && "border-[var(--am-danger-600)]",
                  )}
                  dir="ltr"
                  inputMode="decimal"
                  value={values.costEgp}
                  onChange={(e) => setField("costEgp", e.target.value)}
                />
              </Field>
              ) : (
                <div className="flex min-w-0 items-start gap-2 self-end rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
                  <EyeOff className="mt-px size-3.5 shrink-0" aria-hidden />
                  {tsp(locale, "sp.form.costHidden")}
                </div>
              )}
              <Field label={tc(locale, "spare.filter.status")}>
                <SearchableEntitySelect
                  label={tc(locale, "spare.filter.status")}
                  className="mt-1"
                  value={values.status}
                  onChange={(id) =>
                    setField(
                      "status",
                      id as SparePartFormValues["status"],
                    )
                  }
                  options={spareStatusOptions}
                />
              </Field>
              <Field label={tc(locale, "items.overview.description")}>
                <input
                  className={fieldClass}
                  value={
                    locale === "ar"
                      ? values.descriptionAr
                      : values.descriptionEn
                  }
                  onChange={(e) =>
                    locale === "ar"
                      ? setField("descriptionAr", e.target.value)
                      : setField("descriptionEn", e.target.value)
                  }
                />
              </Field>
              {canSeeProfit ? (
                <PricingStrip locale={locale} pricing={livePricing} />
              ) : null}
            </section>
          ) : null}

          {step === 4 ? (
            <section className="grid gap-4">
              <Field
                label={tc(locale, "spare.col.xrefs")}
                hint={tc(locale, "spare.form.crossRefHint")}
              >
                <textarea
                  className={cn(fieldClass, "min-h-[4.5rem] font-mono")}
                  dir="ltr"
                  value={values.crossReferenceCodes}
                  onChange={(e) =>
                    setField("crossReferenceCodes", e.target.value)
                  }
                />
              </Field>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                      <Ship className="size-3.5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                        {tc(locale, "spare.compatibleEngines")}
                      </p>
                      <p className="text-[11px] text-[var(--am-text-secondary)]">
                        {tcCount(locale, "spare.wizard.enginesSelected", {
                          count: values.compatibleEngineIds.length,
                        })}
                      </p>
                    </div>
                  </div>
                  <ListSearch
                    value={engineQuery}
                    onChange={setEngineQuery}
                    label={tsp(locale, "sp.form.searchEngines")}
                  />
                </div>
                <div className="grid max-h-44 gap-1 overflow-y-auto rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2 sm:grid-cols-2">
                  {visibleEngines.length === 0 ? (
                    <p className="px-2 py-1.5 text-[12px] text-[var(--am-text-secondary)] sm:col-span-2">
                      {tsp(locale, "sp.form.noMatch")}
                    </p>
                  ) : null}
                  {visibleEngines.map((eng) => {
                    const checked = values.compatibleEngineIds.includes(eng.id);
                    return (
                      <label
                        key={eng.id}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-[var(--am-radius-md)] px-2 py-1.5 text-[12.5px] transition-colors",
                          checked
                            ? "bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-text-primary)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_28%,transparent)]"
                            : "hover:bg-[var(--am-surface-raised)]",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-3.5 accent-[var(--am-blue-700)]"
                          checked={checked}
                          onChange={() => toggleEngine(eng.id)}
                        />
                        <span className="truncate font-medium">
                          {eng.manufacturer} {eng.model}
                          {eng.status === "inactive" ? " *" : ""}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                  <span className="inline-flex size-7 items-center justify-center rounded-[var(--am-radius-md)] bg-[color-mix(in_srgb,var(--am-navy-900)_10%,var(--am-surface-raised))] text-[var(--am-text-primary)]">
                    <Package className="size-3.5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                      {tc(locale, "spare.alternatives")}
                    </p>
                    <p className="text-[11px] text-[var(--am-text-secondary)]">
                      {tcCount(locale, "spare.wizard.altsSelected", {
                        count: values.alternativeLinks.length,
                      })}
                    </p>
                  </div>
                  </div>
                  <ListSearch
                    value={altQuery}
                    onChange={setAltQuery}
                    label={tsp(locale, "sp.form.searchParts")}
                  />
                </div>
                <div className="grid max-h-52 gap-1 overflow-y-auto rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2">
                  {visibleAlts.length === 0 ? (
                    <p className="px-2 py-1.5 text-[12px] text-[var(--am-text-secondary)]">
                      {otherSpares.length === 0
                        ? tc(locale, "spare.noAlternatives")
                        : tsp(locale, "sp.form.noMatch")}
                    </p>
                  ) : (
                    visibleAlts.map((alt) => {
                      const link = values.alternativeLinks.find(
                        (l) => l.partId === alt.id,
                      );
                      const checked = Boolean(link);
                      return (
                        <div
                          key={alt.id}
                          className={cn(
                            "flex flex-wrap items-center gap-2 rounded-[var(--am-radius-md)] px-2 py-1.5 text-[12.5px] transition-colors",
                            checked
                              ? "bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_28%,transparent)]"
                              : "hover:bg-[var(--am-surface-raised)]",
                          )}
                        >
                          <label className="inline-flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              className="size-3.5 accent-[var(--am-blue-700)]"
                              checked={checked}
                              onChange={() => toggleAlt(alt.id)}
                            />
                            <span
                              className="truncate font-mono text-[12px] font-semibold"
                              dir="ltr"
                            >
                              {alt.partNumber}
                            </span>
                            <span className="truncate text-[11px] text-[var(--am-text-secondary)]">
                              {alt.manufacturer}
                            </span>
                          </label>
                          {checked ? (
                            <SearchableEntitySelect
                              label={tc(locale, "spare.compat.degree")}
                              className="min-w-[7.5rem]"
                              value={link?.degree ?? "exact"}
                              onChange={(id) =>
                                setAltDegree(alt.id, id as CompatibilityDegreeId)
                              }
                              options={compatDegreeOptions}
                            />
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {step === 5 ? (
            <section className="space-y-3">
              <div className="grid gap-3">
                <ReviewSection
                  title={stepLabels[1]}
                  icon={Hash}
                  tone="navy"
                  onEdit={() => goToStep(1)}
                  editLabel={tc(locale, "items.wizard.editStep")}
                >
                  <ReviewItem
                    icon={Hash}
                    tone="navy"
                    label={tc(locale, "items.col.code")}
                    value={values.itemCode || "—"}
                    ltr
                    mono
                  />
                  <ReviewItem
                    icon={Cog}
                    tone="blue"
                    label={tc(locale, "spare.col.part")}
                    value={values.partNumber || "—"}
                    ltr
                    mono
                  />
                  <ReviewItem
                    icon={Filter}
                    tone="teal"
                    label={tc(locale, "spare.col.oem")}
                    value={values.oemNumber || "—"}
                    ltr
                    mono
                  />
                  <ReviewItem
                    icon={Package}
                    tone="blue"
                    label={locale === "ar" ? tc(locale, "items.col.nameAr") : tc(locale, "items.col.nameEn")}
                    value={
                      locale === "ar"
                        ? values.nameAr || "—"
                        : values.nameEn || "—"
                    }
                  />
                </ReviewSection>

                <ReviewSection
                  title={stepLabels[2]}
                  icon={Tags}
                  tone="orange"
                  onEdit={() => goToStep(2)}
                  editLabel={tc(locale, "items.wizard.editStep")}
                >
                  <ReviewItem
                    icon={Tags}
                    tone="orange"
                    label={tc(locale, "spare.filter.category")}
                    value={tc(
                      locale,
                      `spare.category.${values.partCategory}` as CatalogKey,
                    )}
                  />
                  <ReviewItem
                    icon={Factory}
                    tone="navy"
                    label={tc(locale, "catalog.filter.manufacturer")}
                    value={values.manufacturer || "—"}
                  />
                  <ReviewItem
                    icon={Globe2}
                    tone="teal"
                    label={tc(locale, "spare.col.origin")}
                    value={
                      values.countryCode
                        ? getCountryLabel(values.countryCode, locale) ||
                          values.countryOfOrigin
                        : "—"
                    }
                  />
                  <ReviewItem
                    icon={Ship}
                    tone="blue"
                    label={tc(locale, "spare.col.engineType")}
                    value={values.relatedEngineType || "—"}
                  />
                </ReviewSection>

                <ReviewSection
                  title={stepLabels[3]}
                  icon={BadgePercent}
                  tone="blue"
                  onEdit={() => goToStep(3)}
                  editLabel={tc(locale, "items.wizard.editStep")}
                >
                  <ReviewItem
                    icon={BadgePercent}
                    tone="blue"
                    label={tc(locale, "items.col.sellEgp")}
                    value={values.sellEgp ? `${values.sellEgp} EGP` : "—"}
                    ltr
                    mono
                  />
                  <ReviewItem
                    icon={BadgePercent}
                    tone="muted"
                    label={tc(locale, "items.col.costEgp")}
                    value={
                      !canSeeCost
                        ? "••••"
                        : values.costEgp
                          ? `${values.costEgp} EGP`
                          : "—"
                    }
                    ltr
                    mono
                  />
                  <ReviewItem
                    icon={Package}
                    tone="navy"
                    label={tc(locale, "items.col.uom")}
                    value={values.unitOfMeasure || "—"}
                    ltr
                  />
                  <ReviewItem
                    icon={BadgeCheck}
                    tone={values.status === "active" ? "green" : "muted"}
                    label={tc(locale, "spare.filter.status")}
                    value={tc(
                      locale,
                      `items.status.${values.status}` as CatalogKey,
                    )}
                  />
                </ReviewSection>

                <ReviewSection
                  title={stepLabels[4]}
                  icon={GitCompareArrows}
                  tone="teal"
                  onEdit={() => goToStep(4)}
                  editLabel={tc(locale, "items.wizard.editStep")}
                >
                  <ReviewItem
                    icon={Ship}
                    tone="blue"
                    label={tc(locale, "spare.compatibleEngines")}
                    value={tcCount(locale, "spare.wizard.enginesSelected", {
                      count: values.compatibleEngineIds.length,
                    })}
                  />
                  <ReviewItem
                    icon={Package}
                    tone="navy"
                    label={tc(locale, "spare.alternatives")}
                    value={tcCount(locale, "spare.wizard.altsSelected", {
                      count: values.alternativeLinks.length,
                    })}
                  />
                  <ReviewItem
                    icon={Hash}
                    tone="muted"
                    label={tc(locale, "spare.col.xrefs")}
                    value={values.crossReferenceCodes.trim() || "—"}
                    ltr
                    mono
                  />
                </ReviewSection>
              </div>
            </section>
          ) : null}
          </div>
        </div>
      </div>

      <WizardPreview
        locale={locale}
        name={previewName}
        altName={previewAlt}
        values={values}
        pricing={livePricing}
        canSeeProfit={canSeeProfit}
      />
      </div>
    </ModalDialog>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className="block min-w-0">
      <span id={labelId} className={labelClass}>{label}</span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[11px] text-[var(--am-text-secondary)]">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          className="mt-1 block text-[11.5px] text-[var(--am-danger-600)]"
          role="alert"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}

const REVIEW_TONES = {
  navy: {
    icon: "bg-[color-mix(in_srgb,var(--am-navy-900)_10%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
    bar: "bg-[var(--am-navy-900)]",
  },
  blue: {
    icon: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
    bar: "bg-[var(--am-blue-700)]",
  },
  teal: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    bar: "bg-[var(--am-success-600)]",
  },
  green: {
    icon: "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
    bar: "bg-[var(--am-success-600)]",
  },
  orange: {
    icon: "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
    bar: "bg-[var(--am-warning-600)]",
  },
  muted: {
    icon: "bg-[color-mix(in_srgb,var(--am-text-secondary)_12%,var(--am-surface-raised))] text-[var(--am-text-secondary)]",
    bar: "bg-[var(--am-text-secondary)]",
  },
} as const;

type ReviewTone = keyof typeof REVIEW_TONES;

function ReviewSection({
  title,
  icon: Icon,
  tone,
  onEdit,
  editLabel,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: ReviewTone;
  onEdit: () => void;
  editLabel: string;
  children: ReactNode;
}) {
  const t = REVIEW_TONES[tone];
  return (
    <section className="overflow-hidden rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
      <header className="flex items-center justify-between gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_70%,var(--am-surface-raised))] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--am-radius-md)]",
              t.icon,
            )}
          >
            <Icon className="size-3.5 stroke-[1.75]" aria-hidden />
          </span>
          <h4 className="truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            {title}
          </h4>
        </div>
        <button
          type="button"
          className="am-focus-ring shrink-0 text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
          onClick={onEdit}
        >
          {editLabel}
        </button>
      </header>
      <dl className="grid grid-cols-1 gap-px bg-[var(--am-border-default)] sm:grid-cols-2 [&>:last-child:nth-child(odd)]:sm:col-span-2">
        {children}
      </dl>
    </section>
  );
}

function ReviewItem({
  label,
  value,
  icon: Icon,
  tone,
  ltr,
  mono,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: ReviewTone;
  ltr?: boolean;
  mono?: boolean;
}) {
  const t = REVIEW_TONES[tone];
  return (
    <div className="relative flex min-w-0 gap-2.5 bg-[var(--am-surface-raised)] px-3 py-2.5">
      <span
        className={cn("absolute inset-y-0 start-0 w-[3px]", t.bar)}
        aria-hidden
      />
      <span
        className={cn(
          "ms-1 inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--am-radius-md)]",
          t.icon,
        )}
      >
        <Icon className="size-3.5 stroke-[1.75]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--am-text-muted)]">
          {label}
        </dt>
        <dd
          className={cn(
            "mt-0.5 text-[13px] font-semibold leading-snug text-[var(--am-text-primary)] [overflow-wrap:anywhere]",
            mono && "font-mono tabular-nums",
          )}
          dir={ltr ? "ltr" : undefined}
        >
          {value}
        </dd>
      </div>
    </div>
  );
}

type FormPricing = {
  sell: number | null;
  cost: number | null;
  profit: number | null;
  marginPct: number | null;
  markupPct: number | null;
  sellUsd: number | null;
  rate: number | null;
};

function num(raw: string): number | null {
  const v = Number.parseFloat(raw.replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
}

/**
 * Live list pricing from the form (EGP). Margin and markup stay separate
 * (TA2-PFI-01-02); a zero/blank cost is not an approved cost (TA2-PFI-AC-04).
 */
function formPricing(
  sellRaw: string,
  costRaw: string,
  rate: number | null,
): FormPricing {
  const sell = num(sellRaw);
  const cost = num(costRaw);
  const hasCost = cost != null && cost > 0;
  const profit = sell != null && hasCost ? sell - cost : null;
  return {
    sell,
    cost: hasCost ? cost : null,
    profit,
    marginPct: profit != null && sell != null && sell > 0 ? (profit / sell) * 100 : null,
    markupPct: profit != null && hasCost ? (profit / cost) * 100 : null,
    sellUsd: sell != null && rate ? Math.round((sell / rate) * 100) / 100 : null,
    rate,
  };
}

function pct(v: number | null, locale: Locale): string {
  return v == null ? "—" : formatShare(Math.round(v * 10) / 10, locale);
}

function ListSearch({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <label className="relative block w-full sm:w-52">
      <span className="sr-only">{label}</span>
      <Search
        className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
        aria-hidden
      />
      <input
        type="search"
        className="am-focus-ring h-8 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-8 pe-2 text-[12.5px] text-[var(--am-text-primary)] outline-none placeholder:text-[var(--am-text-muted)]"
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function PricingStrip({
  locale,
  pricing,
}: {
  locale: Locale;
  pricing: FormPricing;
}) {
  const below = pricing.profit != null && pricing.profit < 0;
  const tiles: { label: string; value: string; tone?: "warn" }[] = [
    {
      label: tsp(locale, "sp.form.profitUnit"),
      value: pricing.profit == null ? "—" : formatMoney(pricing.profit, "EGP", locale),
      tone: below ? "warn" : undefined,
    },
    { label: tsp(locale, "sp.form.margin"), value: pct(pricing.marginPct, locale), tone: below ? "warn" : undefined },
    { label: tsp(locale, "sp.form.markup"), value: pct(pricing.markupPct, locale), tone: below ? "warn" : undefined },
    {
      label: tsp(locale, "sp.form.usdAt"),
      value: pricing.sellUsd == null ? "—" : formatMoney(pricing.sellUsd, "USD", locale),
    },
  ];
  return (
    <div className="sm:col-span-2">
      <div className="grid grid-cols-2 gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] p-2 sm:grid-cols-4">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="min-w-0 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-2"
          >
            <p className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">{t.label}</p>
            <p
              className={cn(
                "mt-0.5 truncate text-[14px] font-extrabold tabular-nums",
                t.tone === "warn" ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]",
              )}
              dir="ltr"
            >
              {t.value}
            </p>
          </div>
        ))}
      </div>
      {pricing.cost == null ? (
        <p className="mt-1.5 text-[11px] text-[var(--am-text-muted)]">{tsp(locale, "sp.form.costMissing")}</p>
      ) : below ? (
        <p className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
          <TriangleAlert className="size-3.5" aria-hidden />
          {tsp(locale, "sp.form.belowCost")}
        </p>
      ) : null}
      {pricing.rate == null ? (
        <p className="mt-1 text-[11px] text-[var(--am-warning-600)]">{tsp(locale, "sp.form.noRate")}</p>
      ) : null}
    </div>
  );
}

function WizardPreview({
  locale,
  name,
  altName,
  values,
  pricing,
  canSeeProfit,
}: {
  locale: Locale;
  name: string;
  altName: string;
  values: SparePartFormValues;
  pricing: FormPricing;
  canSeeProfit: boolean;
}) {
  const CategoryIcon = SPARE_CATEGORY_ICONS[values.partCategory] ?? Package;
  const originLabel = values.countryCode
    ? getCountryLabel(values.countryCode, locale) || values.countryOfOrigin
    : "—";
  const rows: { label: string; value: ReactNode; ltr?: boolean }[] = [
    {
      label: tc(locale, "catalog.filter.manufacturer"),
      value: values.manufacturer || "—",
    },
    {
      label: tc(locale, "spare.col.origin"),
      value: (
        <>
          {values.countryCode ? <ItemCountryFlag code={values.countryCode} /> : null}
          <span className="truncate">{originLabel}</span>
        </>
      ),
    },
    { label: tc(locale, "spare.col.oem"), value: values.oemNumber || "—", ltr: true },
    { label: tc(locale, "items.col.uom"), value: values.unitOfMeasure || "—", ltr: true },
    { label: tc(locale, "items.col.minStock"), value: values.minStock || "—", ltr: true },
  ];
  const links = [
    { label: tsp(locale, "sp.form.engines"), value: values.compatibleEngineIds.length, icon: Ship },
    { label: tsp(locale, "sp.form.alternatives"), value: values.alternativeLinks.length, icon: GitCompareArrows },
    {
      label: tsp(locale, "sp.form.xrefs"),
      value: values.crossReferenceCodes.split(/[\n,]+/).filter((c) => c.trim()).length,
      icon: Hash,
    },
  ];
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-0 overflow-hidden rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_2px_10px_rgba(8,60,130,0.08)]">
        <div className="inline-block rounded-ee-[14px] bg-[linear-gradient(90deg,var(--am-navy-900)_0%,var(--am-navy-800)_100%)] px-3.5 py-1.5 text-[12px] font-bold text-white">
          {tsp(locale, "sp.form.preview")}
        </div>
        <div className="flex flex-col items-center gap-2 px-4 pb-3 pt-3 text-center">
          <span className="flex size-16 items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] text-[var(--am-blue-700)] ring-1 ring-[var(--am-border-default)]">
            <CategoryIcon className="size-7" aria-hidden />
          </span>
          <div className="min-w-0 max-w-full">
            <p
              className={cn(
                "line-clamp-2 text-[14px] font-bold leading-snug",
                name ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]",
              )}
            >
              {name || tsp(locale, "sp.form.noName")}
            </p>
            {altName ? (
              <p className="truncate text-[11.5px] text-[var(--am-text-secondary)]" dir={locale === "ar" ? "ltr" : "rtl"}>
                {altName}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {values.partNumber ? (
              <span className="rounded-[6px] bg-[var(--am-blue-100)] px-1.5 py-px font-mono text-[11px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                {values.partNumber}
              </span>
            ) : null}
            <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-px text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tc(locale, `spare.category.${values.partCategory}` as CatalogKey)}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-px text-[11px] font-bold",
                values.status === "active"
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                  : values.status === "discontinued"
                    ? "bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                    : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
              )}
            >
              {tc(locale, `items.status.${values.status}` as CatalogKey)}
            </span>
          </div>
        </div>

        <div className="mx-3 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2.5 text-center">
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tc(locale, "items.col.sellEgp")}</p>
          <p className="text-[18px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {pricing.sell != null ? formatMoney(pricing.sell, "EGP", locale) : "—"}
          </p>
          <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
            {pricing.sellUsd != null ? formatMoney(pricing.sellUsd, "USD", locale) : "—"}
          </p>
          {canSeeProfit ? (
            <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-[var(--am-border-default)] pt-2">
              <div>
                <p className="text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{tsp(locale, "sp.form.margin")}</p>
                <p className="text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {pct(pricing.marginPct, locale)}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{tsp(locale, "sp.form.markup")}</p>
                <p className="text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {pct(pricing.markupPct, locale)}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <dl className="divide-y divide-[var(--am-border-default)] px-3 py-1.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-2 py-1.5 text-[11.5px]">
              <dt className="shrink-0 font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
              <dd
                className="flex min-w-0 items-center gap-1 truncate font-semibold text-[var(--am-text-primary)]"
                dir={r.ltr ? "ltr" : undefined}
              >
                {r.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="grid grid-cols-3 gap-1.5 border-t border-[var(--am-border-default)] p-3">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <div key={l.label} className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-1.5 py-1.5 text-center">
                <Icon className="mx-auto size-3.5 text-[var(--am-blue-700)]" aria-hidden />
                <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]">{l.value}</p>
                <p className="truncate text-[10.5px] text-[var(--am-text-secondary)]">{l.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
