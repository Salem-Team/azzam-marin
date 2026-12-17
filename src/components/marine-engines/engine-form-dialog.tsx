"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Factory,
  FileText,
  Gauge,
  Globe2,
  Hash,
  Info,
  Layers,
  Link2,
  Package,
  Pencil,
  Search,
  Ship,
  type LucideIcon,
} from "lucide-react";

import { ItemCountryFlag } from "@/components/items/item-country-flag";
import {
  SPARE_CATEGORY_ICONS,
  SPARE_HEALTH_COLORS,
} from "@/components/spare-parts/spare-part-visuals";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { WizardStepper } from "@/components/ui/wizard-stepper";
import { WorldCountrySelect } from "@/components/ui/world-country-select";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { teh } from "@/i18n/engine-hub";
import { tsp } from "@/i18n/spare-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { resolveItemOnHand } from "@/lib/item-on-hand";
import { getItemById, listItems } from "@/lib/items-store";
import {
  engineAgeYears,
  engineModelKey,
  hpToKw,
} from "@/lib/marine-engines/engines-overview";
import {
  EMPTY_ENGINE_FORM,
  hasEngineFieldErrors,
  validateMarineEngineForm,
  type EngineFieldErrors,
  type EngineFormScope,
} from "@/lib/marine-engines/marine-engine-validation";
import {
  engineToFormValues,
  isEngineSerialTaken,
  useMarineEngines,
} from "@/lib/marine-engines-store";
import {
  sparePartsCompatibleWithEngine,
  useSpareParts,
  useSparePartsHydrated,
} from "@/lib/spare-parts-store";
import { classifySpareStock, type SpareStockHealth } from "@/lib/spare-parts-overview";
import { getCountryLabel } from "@/lib/world-countries";
import type {
  MarineEngineFormValues,
  MarineEngineRecord,
  SparePartRecord,
} from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { useFieldLabel } from "@/components/ui/use-field-label";

const STEPS = [1, 2, 3, 4] as const;
type Step = (typeof STEPS)[number];

const STEP_SCOPES: Record<Step, EngineFormScope | "parts" | "review"> = {
  1: "identity",
  2: "classify",
  3: "parts",
  4: "review",
};

const STEP_ICONS: Record<Step, LucideIcon> = {
  1: Ship,
  2: Globe2,
  3: Link2,
  4: BadgeCheck,
};

type PartsFilter = "all" | "selected" | "model";

const PARTS_PAGE = 40;

const fieldClass =
  "am-focus-ring mt-1 h-10 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] outline-none placeholder:text-[var(--am-text-muted)]";

const invalidClass = "border-[var(--am-danger-600)]";

const labelClass =
  "text-[12px] font-semibold text-[var(--am-text-secondary)]";

export interface EngineFormSubmitPayload {
  values: MarineEngineFormValues;
  linkedSpareIds: readonly string[];
}

interface EngineFormDialogProps {
  open: boolean;
  locale: Locale;
  mode: "create" | "edit";
  engine: MarineEngineRecord | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (
    payload: EngineFormSubmitPayload,
  ) =>
    | MarineEngineRecord
    | void
    | Promise<MarineEngineRecord | void>;
  onOpenRecord?: (engineId: string) => void;
  /** Edit only: open the wizard on a given step (e.g. 3 = linked parts). */
  initialStep?: 1 | 2 | 3 | 4;
}

function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

function Field({
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("block min-w-0", className)}>
      <span id={labelId} className={labelClass}>
        {label}
        {required ? (
          <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>
            *
          </span>
        ) : null}
      </span>
      {children}
      {hint && !error ? (
        <span className="mt-1 block text-[11px] text-[var(--am-text-secondary)]">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span
          className="mt-1 block text-[11.5px] font-medium text-[var(--am-danger-600)]"
          role="alert"
        >
          {error}
        </span>
      ) : null}
    </div>
  );
}

function partLabel(part: SparePartRecord, locale: Locale): string {
  const item = getItemById(part.itemId);
  if (locale === "ar") return item?.nameAr || part.partNumber;
  return item?.nameEn || part.partNumber;
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

function parseNum(raw: string): number | null {
  const n = Number(raw.trim());
  return raw.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

export function EngineFormDialog({
  open,
  locale,
  mode,
  engine,
  submitting: externalSubmitting = false,
  onClose,
  onSubmit,
  onOpenRecord,
  initialStep,
}: EngineFormDialogProps) {
  if (!open) return null;
  if (mode === "edit" && !engine) return null;

  return (
    <EngineWizardBody
      locale={locale}
      mode={mode}
      engine={engine}
      externalSubmitting={externalSubmitting}
      onClose={onClose}
      onSubmit={onSubmit}
      onOpenRecord={onOpenRecord}
      initialStep={mode === "edit" ? initialStep : undefined}
    />
  );
}

function EngineWizardBody({
  locale,
  mode,
  engine,
  externalSubmitting,
  onClose,
  onSubmit,
  onOpenRecord,
  initialStep,
}: {
  locale: Locale;
  mode: "create" | "edit";
  engine: MarineEngineRecord | null;
  externalSubmitting: boolean;
  onClose: () => void;
  onSubmit: (
    payload: EngineFormSubmitPayload,
  ) =>
    | MarineEngineRecord
    | void
    | Promise<MarineEngineRecord | void>;
  onOpenRecord?: (engineId: string) => void;
  initialStep?: Step;
}) {
  const spareParts = useSpareParts();
  const sparesHydrated = useSparePartsHydrated();
  const engines = useMarineEngines();
  const isEdit = mode === "edit";

  const initialValues = useMemo(
    () =>
      isEdit && engine
        ? engineToFormValues(engine, locale)
        : { ...EMPTY_ENGINE_FORM },
    [isEdit, engine, locale],
  );

  const [step, setStep] = useState<Step>(initialStep ?? 1);
  const [values, setValues] = useState<MarineEngineFormValues>(
    () => ({ ...initialValues }),
  );
  const [baselineValues] = useState(() => JSON.stringify(initialValues));
  const [linkedSpareIds, setLinkedSpareIds] = useState<string[]>([]);
  const [baselineLinked, setBaselineLinked] = useState<string[]>([]);
  const [linksSeeded, setLinksSeeded] = useState(!isEdit);
  const [errors, setErrors] = useState<EngineFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [partsQuery, setPartsQuery] = useState("");
  const [partsFilter, setPartsFilter] = useState<PartsFilter>("all");
  const [saved, setSaved] = useState<MarineEngineRecord | null>(null);

  // Seed linked spares once the spare-parts store hydrates so edit never
  // syncs an empty [] over real links from a pre-hydrate snapshot.
  // Adjust state during render (React-supported) instead of an effect.
  const linksReady = !isEdit || sparesHydrated;
  const seedLinkedIds = useMemo(() => {
    if (!isEdit || !engine || !sparesHydrated) return [] as string[];
    return sparePartsCompatibleWithEngine(engine.id, spareParts).map(
      (p) => p.id,
    );
  }, [isEdit, engine, sparesHydrated, spareParts]);
  if (isEdit && linksReady && !linksSeeded) {
    setLinkedSpareIds(seedLinkedIds);
    setBaselineLinked(seedLinkedIds);
    setLinksSeeded(true);
  }

  const busy = submitting || externalSubmitting;
  const dirty =
    !saved &&
    (JSON.stringify(values) !== baselineValues ||
      !sameIds(linkedSpareIds, baselineLinked));

  const linkedItemId = engine?.itemId ?? null;
  const linkableItems = useMemo(
    () =>
      listItems().filter(
        (i) =>
          i.itemType === "marine_engine" ||
          i.itemType === "uncategorized" ||
          (linkedItemId != null && i.id === linkedItemId),
      ),
    [linkedItemId],
  );

  const engineStatusOptions = useMemo(
    () => [
      { id: "active", label: tc(locale, "items.status.active") },
      { id: "inactive", label: tc(locale, "items.status.inactive") },
    ],
    [locale],
  );

  const manufacturerOptions = useMemo(() => {
    const names = new Set<string>();
    for (const e of engines) {
      const name = e.manufacturer.trim();
      if (name) names.add(name);
    }
    return [...names]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ id: name, label: name }));
  }, [engines]);

  const linkableItemOptions = useMemo(
    () => [
      { id: "", label: tc(locale, "catalog.noLink") },
      ...linkableItems.map((item) => ({
        id: item.id,
        label: `${item.itemCode} — ${locale === "ar" ? item.nameAr : item.nameEn}`,
        secondary: item.itemCode,
        keywords: [item.itemCode, item.nameEn, item.nameAr, item.barcode ?? ""].join(" "),
      })),
    ],
    [linkableItems, locale],
  );

  /** Other serials of the same manufacturer + model (Annex 01 §4 model parts). */
  const siblingIds = useMemo(() => {
    if (!values.manufacturer.trim() || !values.model.trim()) return new Set<string>();
    const key = engineModelKey({ manufacturer: values.manufacturer, model: values.model });
    return new Set(
      engines
        .filter((e) => e.id !== engine?.id && engineModelKey(e) === key)
        .map((e) => e.id),
    );
  }, [engines, engine?.id, values.manufacturer, values.model]);

  const modelPartIds = useMemo(() => {
    const ids = new Set<string>();
    if (siblingIds.size === 0) return ids;
    for (const p of spareParts) {
      if (p.compatibleEngineIds.some((id) => siblingIds.has(id))) ids.add(p.id);
    }
    return ids;
  }, [siblingIds, spareParts]);

  const linkedSet = useMemo(() => new Set(linkedSpareIds), [linkedSpareIds]);

  const healthById = useMemo(() => {
    const map = new Map<string, SpareStockHealth>();
    for (const p of spareParts) {
      const item = getItemById(p.itemId);
      map.set(p.id, classifySpareStock(item, resolveItemOnHand(item)));
    }
    return map;
  }, [spareParts]);

  const partPool = useMemo(
    () =>
      spareParts.filter((p) => {
        const item = getItemById(p.itemId);
        return item?.status !== "discontinued" || linkedSet.has(p.id);
      }),
    [spareParts, linkedSet],
  );

  const filteredParts = useMemo(() => {
    const q = partsQuery.trim().toLowerCase();
    let pool = partPool;
    if (partsFilter === "selected") pool = pool.filter((p) => linkedSet.has(p.id));
    if (partsFilter === "model") pool = pool.filter((p) => modelPartIds.has(p.id));
    if (!q) return pool;
    return pool.filter((p) => {
      const item = getItemById(p.itemId);
      return [
        p.partNumber,
        p.oemNumber,
        p.manufacturer,
        item?.itemCode ?? "",
        item?.nameEn ?? "",
        item?.nameAr ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [partsQuery, partsFilter, partPool, linkedSet, modelPartIds]);

  const partHits = filteredParts.slice(0, PARTS_PAGE);

  const linkedItemLabel = useMemo(() => {
    if (!values.itemId) return tc(locale, "catalog.noLink");
    const item = getItemById(values.itemId);
    if (!item) return tc(locale, "catalog.noLink");
    return `${item.itemCode} — ${locale === "ar" ? item.nameAr : item.nameEn}`;
  }, [values.itemId, locale]);

  const linkDelta = useMemo(() => {
    const base = new Set(baselineLinked);
    return {
      added: linkedSpareIds.filter((id) => !base.has(id)).length,
      removed: baselineLinked.filter((id) => !linkedSet.has(id)).length,
    };
  }, [baselineLinked, linkedSpareIds, linkedSet]);

  const linkedInStock = linkedSpareIds.filter((id) => {
    const h = healthById.get(id);
    return h === "ok" || h === "below_min";
  }).length;

  const stepLabels = useMemo(
    () =>
      ({
        1: tc(locale, "engines.form.step.identity"),
        2: tc(locale, "engines.form.step.classify"),
        3: tc(locale, "engines.form.step.parts"),
        4: tc(locale, "engines.form.step.review"),
      }) satisfies Record<Step, string>,
    [locale],
  );

  const stepHints: Record<Step, string> = {
    1: tc(locale, "engines.form.hint.identity"),
    2: tc(locale, "engines.form.hint.classify"),
    3: tc(locale, "engines.form.hint.parts"),
    4: tc(locale, "engines.form.hint.review"),
  };

  function patch(partial: Partial<MarineEngineFormValues>) {
    setValues((prev) => ({ ...prev, ...partial }));
    setSubmitError(null);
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

  function togglePart(id: string) {
    setLinkedSpareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function selectShown() {
    setLinkedSpareIds((prev) => {
      const next = new Set(prev);
      for (const p of partHits) next.add(p.id);
      return [...next];
    });
  }

  function validateStep(current: Step): boolean {
    const scope = STEP_SCOPES[current];
    if (scope === "parts" || scope === "review") {
      setErrors({});
      return true;
    }
    const next = validateMarineEngineForm(values, locale, scope, {
      duplicateSerial: isEngineSerialTaken(values.serialNumber, engine?.id),
    });
    setErrors(next);
    return !hasEngineFieldErrors(next);
  }

  function goNext() {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(4, s + 1) as Step);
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

  async function handleFinalSubmit() {
    if (busy) return;
    if (isEdit && !linksReady) return;
    const next = validateMarineEngineForm(values, locale, "all", {
      duplicateSerial: isEngineSerialTaken(values.serialNumber, engine?.id),
    });
    setErrors(next);
    if (hasEngineFieldErrors(next)) {
      if (
        next.manufacturer ||
        next.model ||
        next.serialNumber ||
        next.year ||
        next.horsepower
      ) {
        setStep(1);
      } else {
        setStep(2);
      }
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await onSubmit({ values, linkedSpareIds });
      if (result) {
        setSaved(result);
      } else if (isEdit && engine) {
        setSaved(engine);
      } else {
        onClose();
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "unknown";
      setSubmitError(
        code.startsWith("persist-failed")
          ? tc(locale, "engines.form.persistFailed")
          : code === "duplicate-serial"
            ? tc(locale, "engines.form.duplicateSerial")
            : tc(locale, "engines.form.saveFailed"),
      );
      if (code === "duplicate-serial") setStep(1);
    } finally {
      setSubmitting(false);
    }
  }

  const titleKey: CatalogKey =
    mode === "create" ? "engines.form.addTitle" : "engines.form.editTitle";
  const title = tc(locale, titleKey);

  if (saved) {
    return (
      <ModalDialog
        open
        onClose={onClose}
        title={tc(locale, "engines.form.saveSuccess")}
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
                onClick={() => onOpenRecord(saved.id)}
              >
                {tc(locale, "engines.form.openRecord")}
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
            <p className="truncate text-[15px] font-bold text-[var(--am-text-primary)]">
              {saved.manufacturer}{" "}
              <span dir="ltr">{saved.model}</span>
            </p>
            <p className="font-mono text-[12.5px] tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              S/N {saved.serialNumber}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <SavedStat label={tc(locale, "engines.col.hp")} value={`${formatCount(saved.horsepower, locale)}`} />
          <SavedStat label={tc(locale, "engines.col.year")} value={String(saved.year)} />
          <SavedStat label={teh(locale, "eh.form.parts")} value={formatCount(linkedSpareIds.length, locale)} />
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--am-text-muted)]">{teh(locale, "eh.form.local")}</p>
      </ModalDialog>
    );
  }

  const StepIcon = STEP_ICONS[step];
  const serialTrim = values.serialNumber.trim();
  const serialFree =
    serialTrim.length > 0 &&
    serialTrim !== engine?.serialNumber &&
    !errors.serialNumber &&
    !isEngineSerialTaken(serialTrim, engine?.id);
  const hpNum = parseNum(values.horsepower);
  const yearNum = parseNum(values.year);
  const age = yearNum != null ? engineAgeYears(yearNum) : null;

  const filterTabs: { id: PartsFilter; label: string; count: number }[] = [
    { id: "all", label: teh(locale, "eh.form.filter.all"), count: partPool.length },
    { id: "selected", label: teh(locale, "eh.form.filter.selected"), count: linkedSpareIds.length },
    ...(modelPartIds.size > 0
      ? [{ id: "model" as const, label: teh(locale, "eh.form.filter.model"), count: modelPartIds.size }]
      : []),
  ];
  const activeFilter = filterTabs.some((t) => t.id === partsFilter) ? partsFilter : "all";

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      title={title}
      variant="brand"
      icon={
        isEdit ? <Pencil className="size-5" aria-hidden /> : <Ship className="size-5" aria-hidden />
      }
      subtitle={
        isEdit && engine ? (
          <span dir="ltr">
            {engine.manufacturer} {engine.model} · S/N {engine.serialNumber}
          </span>
        ) : (
          teh(locale, "eh.form.addSubtitle")
        )
      }
      size="2xl"
      bodyClassName="bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-page))]"
      footer={
        confirmDiscard ? (
          <>
            <p className="me-auto text-[12.5px] font-medium text-[var(--am-text-secondary)]">
              {tc(locale, "engines.form.unsavedBody")}
            </p>
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={() => setConfirmDiscard(false)}
            >
              {tc(locale, "engines.form.keepEditing")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center rounded-[8px] bg-[var(--am-danger-600)] px-3.5 text-[12.5px] font-semibold text-white hover:opacity-90"
              onClick={() => {
                setConfirmDiscard(false);
                onClose();
              }}
            >
              {tc(locale, "engines.form.discard")}
            </button>
          </>
        ) : (
          <>
            <span className="me-auto hidden items-center gap-2 text-[12px] font-semibold text-[var(--am-text-secondary)] sm:inline-flex">
              {teh(locale, "eh.form.stepOf")}
              <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {step} / 4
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
                {tc(locale, "items.wizard.back")}
              </button>
            ) : null}
            {step < 4 ? (
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring"
                onClick={goNext}
                disabled={busy}
              >
                {tc(locale, "items.wizard.next")}
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className="am-btn am-btn--primary am-focus-ring disabled:opacity-60"
                onClick={() => void handleFinalSubmit()}
                disabled={busy || (isEdit && !linksReady)}
              >
                <CheckCircle2 className="size-4" aria-hidden />
                {busy
                  ? "…"
                  : isEdit
                    ? tc(locale, "engines.form.save")
                    : tc(locale, "engines.form.create")}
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
              progressLabel={tcCount(locale, "engines.form.stepLabel", {
                current: step,
                total: 4,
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
                    label={tc(locale, "engines.col.manufacturer")}
                    error={errors.manufacturer}
                    required
                  >
                    <SearchableEntitySelect
                      label={tc(locale, "engines.col.manufacturer")}
                      className="mt-1"
                      required
                      creatable
                      invalid={Boolean(errors.manufacturer)}
                      addAriaLabel={locale === "ar" ? "إضافة شركة مصنعة" : "Add manufacturer"}
                      value={values.manufacturer}
                      onChange={(id) => patch({ manufacturer: id })}
                      options={manufacturerOptions}
                      searchPlaceholder={tc(locale, "catalog.search")}
                    />
                  </Field>
                  <Field
                    label={tc(locale, "engines.col.model")}
                    error={errors.model}
                    required
                  >
                    <input
                      className={cn(fieldClass, "font-mono", errors.model && invalidClass)}
                      dir="ltr"
                      value={values.model}
                      onChange={(e) => patch({ model: e.target.value })}
                      autoComplete="off"
                      aria-invalid={Boolean(errors.model)}
                      aria-required
                    />
                  </Field>
                  <Field
                    label={tc(locale, "engines.col.serial")}
                    error={errors.serialNumber}
                    required
                    className="sm:col-span-2"
                    hint={
                      serialFree ? (
                        <span className="inline-flex items-center gap-1 text-[var(--am-success-600)]">
                          <CircleCheck className="size-3.5" aria-hidden />
                          {teh(locale, "eh.form.serialFree")}
                        </span>
                      ) : undefined
                    }
                  >
                    <div className="relative" dir="ltr">
                      <Hash
                        className="pointer-events-none absolute start-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-[var(--am-text-muted)]"
                        aria-hidden
                      />
                      <input
                        className={cn(fieldClass, "ps-9 font-mono", errors.serialNumber && invalidClass)}
                        dir="ltr"
                        value={values.serialNumber}
                        onChange={(e) => patch({ serialNumber: e.target.value })}
                        autoComplete="off"
                        aria-invalid={Boolean(errors.serialNumber)}
                        aria-required
                      />
                    </div>
                  </Field>
                  <Field
                    label={tc(locale, "engines.col.year")}
                    error={errors.year}
                    required
                    hint={
                      age != null ? (
                        <span dir="auto">
                          {teh(locale, "eh.form.age")}: {formatCount(age, locale)} {teh(locale, "eh.form.years")}
                        </span>
                      ) : undefined
                    }
                  >
                    <input
                      className={cn(fieldClass, errors.year && invalidClass)}
                      inputMode="numeric"
                      dir="ltr"
                      value={values.year}
                      onChange={(e) => patch({ year: e.target.value })}
                      aria-invalid={Boolean(errors.year)}
                      aria-required
                    />
                  </Field>
                  <Field
                    label={tc(locale, "engines.col.hp")}
                    error={errors.horsepower}
                    required
                  >
                    <div className="relative">
                      <input
                        className={cn(fieldClass, "pe-24", errors.horsepower && invalidClass)}
                        inputMode="decimal"
                        dir="ltr"
                        value={values.horsepower}
                        onChange={(e) => patch({ horsepower: e.target.value })}
                        aria-invalid={Boolean(errors.horsepower)}
                        aria-required
                      />
                      <span
                        className="pointer-events-none absolute end-2 top-1/2 mt-0.5 -translate-y-1/2 rounded-[6px] bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]"
                        dir="ltr"
                      >
                        {hpNum != null ? `≈ ${hpToKw(hpNum)} kW` : "kW"}
                      </span>
                    </div>
                  </Field>
                  {siblingIds.size > 0 ? (
                    <p className="flex items-start gap-2 rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-blue-700)_20%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] px-3 py-2 text-[11.5px] leading-relaxed text-[var(--am-text-secondary)] sm:col-span-2">
                      <Layers className="mt-px size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                      {fill(teh(locale, "eh.form.siblings"), { n: formatCount(siblingIds.size, locale) })}
                    </p>
                  ) : null}
                </section>
              ) : null}

              {step === 2 ? (
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    label={tc(locale, "engines.col.origin")}
                    error={errors.countryCode}
                    required
                    className="sm:col-span-2"
                  >
                    <div className="mt-1">
                    <WorldCountrySelect
                      locale={locale}
                      label={tc(locale, "engines.col.origin")}
                      value={values.countryCode}
                      invalid={Boolean(errors.countryCode)}
                      required
                      onChange={(code, label) =>
                        patch({
                          countryCode: code,
                          countryOfOrigin: label,
                        })
                      }
                    />
                    </div>
                  </Field>
                  <Field label={tc(locale, "engines.col.status")}>
                    <div
                      className="mt-1 grid h-10 grid-cols-2 gap-1 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1"
                      role="radiogroup"
                      aria-label={tc(locale, "engines.col.status")}
                    >
                      {engineStatusOptions.map((opt) => {
                        const on = values.status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            className={cn(
                              "am-focus-ring inline-flex items-center justify-center gap-1.5 rounded-[6px] text-[12.5px] font-semibold am-transition-colors",
                              on
                                ? "bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] shadow-[0_1px_3px_rgba(8,60,130,0.12)]"
                                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                            )}
                            onClick={() =>
                              patch({ status: opt.id as MarineEngineFormValues["status"] })
                            }
                          >
                            <span
                              className={cn(
                                "size-2 rounded-full",
                                opt.id === "active"
                                  ? "bg-[var(--am-success-600)]"
                                  : "bg-[var(--am-text-muted)]",
                              )}
                              aria-hidden
                            />
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                  <Field label={tc(locale, "engines.col.item")} hint={teh(locale, "eh.form.itemHint")}>
                    <SearchableEntitySelect
                      className="mt-1"
                      label={tc(locale, "engines.col.item")}
                      value={values.itemId}
                      onChange={(id) => patch({ itemId: id })}
                      options={linkableItemOptions}
                      scannable
                      placeholder={tc(locale, "catalog.noLink")}
                      searchPlaceholder={tc(locale, "catalog.search")}
                    />
                  </Field>
                  <Field
                    label={tc(locale, "engines.form.description")}
                    className="sm:col-span-2"
                  >
                    <textarea
                      className={cn(fieldClass, "h-auto min-h-[5.25rem] resize-y py-2")}
                      maxLength={500}
                      value={values.notes}
                      onChange={(e) => patch({ notes: e.target.value })}
                    />
                    <span className="mt-1 block text-end text-[11px] tabular-nums text-[var(--am-text-muted)]">
                      {values.notes.length}/500
                    </span>
                  </Field>
                  <p className="text-[11.5px] leading-relaxed text-[var(--am-text-secondary)] sm:col-span-2">
                    <Info className="me-1 inline size-3.5 align-text-bottom text-[var(--am-blue-700)]" aria-hidden />
                    {tc(locale, "engines.form.imageHint")}
                  </p>
                </section>
              ) : null}

              {step === 3 ? (
                <section className="grid gap-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="relative min-w-0 flex-1">
                      <Search
                        className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-secondary)]"
                        aria-hidden
                      />
                      <input
                        className={cn(fieldClass, "mt-0 ps-9")}
                        value={partsQuery}
                        onChange={(e) => setPartsQuery(e.target.value)}
                        placeholder={tc(locale, "engines.form.partsSearch")}
                        aria-label={tc(locale, "engines.form.partsSearch")}
                      />
                    </label>
                    <div
                      className="flex shrink-0 gap-1 overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1"
                      role="tablist"
                    >
                      {filterTabs.map((t) => {
                        const on = activeFilter === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            className={cn(
                              "am-focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-semibold am-transition-colors",
                              on
                                ? "bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] shadow-[0_1px_3px_rgba(8,60,130,0.12)]"
                                : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                            )}
                            onClick={() => setPartsFilter(t.id)}
                          >
                            {t.label}
                            <span
                              className={cn(
                                "rounded-full px-1.5 text-[10.5px] tabular-nums",
                                on
                                  ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                                  : "bg-[var(--am-surface-raised)] text-[var(--am-text-muted)]",
                              )}
                            >
                              {formatCount(t.count, locale)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    <span className="font-semibold text-[var(--am-text-secondary)]">
                      {tc(locale, "engines.form.partsSelected")}{" "}
                      <span className="tabular-nums text-[var(--am-text-primary)]">
                        {formatCount(linkedSpareIds.length, locale)}
                      </span>
                    </span>
                    {isEdit && (linkDelta.added > 0 || linkDelta.removed > 0) ? (
                      <span className="rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] px-2 py-px font-semibold text-[var(--am-warning-600)]">
                        {fill(teh(locale, "eh.form.delta"), { a: linkDelta.added, r: linkDelta.removed })}
                      </span>
                    ) : null}
                    <span className="ms-auto flex items-center gap-1">
                      {partHits.length > 0 ? (
                        <button
                          type="button"
                          className="am-focus-ring rounded-[6px] px-2 py-1 font-semibold text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
                          onClick={selectShown}
                        >
                          {teh(locale, "eh.form.selectShown")}
                        </button>
                      ) : null}
                      {linkedSpareIds.length > 0 ? (
                        <button
                          type="button"
                          className="am-focus-ring rounded-[6px] px-2 py-1 font-semibold text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-danger-600)]"
                          onClick={() => setLinkedSpareIds([])}
                        >
                          {teh(locale, "eh.form.clear")}
                        </button>
                      ) : null}
                    </span>
                  </div>

                  <ul className="grid h-[min(24rem,46vh)] content-start gap-1.5 overflow-y-auto pe-0.5 sm:grid-cols-2">
                    {partHits.length === 0 ? (
                      <li className="rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] px-3 py-8 text-center text-[12.5px] text-[var(--am-text-secondary)] sm:col-span-2">
                        {tc(locale, "engines.form.partsEmpty")}
                      </li>
                    ) : (
                      partHits.map((part) => (
                        <PartOption
                          key={part.id}
                          locale={locale}
                          part={part}
                          selected={linkedSet.has(part.id)}
                          sameModel={modelPartIds.has(part.id)}
                          health={healthById.get(part.id) ?? "no_ledger"}
                          onToggle={() => togglePart(part.id)}
                        />
                      ))
                    )}
                  </ul>
                  {filteredParts.length > partHits.length ? (
                    <p className="text-center text-[11px] tabular-nums text-[var(--am-text-muted)]">
                      {fill(teh(locale, "eh.form.showing"), {
                        n: formatCount(partHits.length, locale),
                        t: formatCount(filteredParts.length, locale),
                      })}
                    </p>
                  ) : null}
                </section>
              ) : null}

              {step === 4 ? (
                <section className="grid gap-3">
                  <ReviewSection
                    title={stepLabels[1]}
                    icon={Ship}
                    tone="navy"
                    onEdit={() => goToStep(1)}
                    editLabel={tc(locale, "items.wizard.editStep")}
                  >
                    <ReviewItem icon={Factory} tone="navy" label={tc(locale, "engines.col.manufacturer")} value={values.manufacturer || "—"} />
                    <ReviewItem icon={Hash} tone="blue" label={tc(locale, "engines.col.model")} value={values.model || "—"} ltr mono />
                    <ReviewItem icon={Hash} tone="muted" label={tc(locale, "engines.col.serial")} value={values.serialNumber || "—"} ltr mono />
                    <ReviewItem
                      icon={Gauge}
                      tone="orange"
                      label={tc(locale, "engines.col.hp")}
                      value={
                        hpNum != null
                          ? `${values.horsepower} ${tc(locale, "engines.hpUnit")} · ${hpToKw(hpNum)} kW`
                          : values.horsepower || "—"
                      }
                      ltr
                    />
                    <ReviewItem
                      icon={CalendarDays}
                      tone="teal"
                      label={tc(locale, "engines.col.year")}
                      value={values.year ? `${values.year}${age != null ? ` · ${age} ${teh(locale, "eh.form.years")}` : ""}` : "—"}
                    />
                  </ReviewSection>

                  <ReviewSection
                    title={stepLabels[2]}
                    icon={Globe2}
                    tone="teal"
                    onEdit={() => goToStep(2)}
                    editLabel={tc(locale, "items.wizard.editStep")}
                  >
                    <ReviewItem
                      icon={Globe2}
                      tone="teal"
                      label={tc(locale, "engines.col.origin")}
                      value={
                        values.countryCode ? (
                          <span className="inline-flex items-center gap-1.5">
                            <ItemCountryFlag code={values.countryCode} />
                            {getCountryLabel(values.countryCode, locale) || values.countryOfOrigin || "—"}
                          </span>
                        ) : (
                          "—"
                        )
                      }
                    />
                    <ReviewItem
                      icon={BadgeCheck}
                      tone={values.status === "active" ? "green" : "muted"}
                      label={tc(locale, "engines.col.status")}
                      value={tc(locale, values.status === "active" ? "items.status.active" : "items.status.inactive")}
                    />
                    <ReviewItem icon={Package} tone="blue" label={tc(locale, "engines.col.item")} value={linkedItemLabel} />
                    <ReviewItem icon={FileText} tone="muted" label={tc(locale, "engines.form.description")} value={values.notes.trim() || "—"} />
                  </ReviewSection>

                  <ReviewSection
                    title={stepLabels[3]}
                    icon={Link2}
                    tone="blue"
                    onEdit={() => goToStep(3)}
                    editLabel={tc(locale, "items.wizard.editStep")}
                  >
                    <ReviewItem
                      icon={Link2}
                      tone="blue"
                      label={tc(locale, "engines.form.partsSelected")}
                      value={tcCount(locale, "engines.form.partsSelectedCount", { count: linkedSpareIds.length })}
                    />
                    <ReviewItem
                      icon={Package}
                      tone="green"
                      label={teh(locale, "eh.form.inStock")}
                      value={`${formatCount(linkedInStock, locale)} / ${formatCount(linkedSpareIds.length, locale)}`}
                      ltr
                    />
                    {isEdit ? (
                      <ReviewItem
                        icon={Layers}
                        tone="orange"
                        label={teh(locale, "eh.form.links")}
                        value={fill(teh(locale, "eh.form.delta"), { a: linkDelta.added, r: linkDelta.removed })}
                      />
                    ) : null}
                  </ReviewSection>
                </section>
              ) : null}
            </div>
          </div>
        </div>

        <EnginePreview
          locale={locale}
          values={values}
          hp={hpNum}
          age={age}
          partsCount={linkedSpareIds.length}
          inStock={linkedInStock}
          modelSiblings={siblingIds.size}
        />
      </div>
    </ModalDialog>
  );
}

function SavedStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-center">
      <p className="truncate text-[10.5px] font-semibold text-[var(--am-text-secondary)]">{label}</p>
      <p className="text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        {value}
      </p>
    </div>
  );
}

function PartOption({
  locale,
  part,
  selected,
  sameModel,
  health,
  onToggle,
}: {
  locale: Locale;
  part: SparePartRecord;
  selected: boolean;
  sameModel: boolean;
  health: SpareStockHealth;
  onToggle: () => void;
}) {
  const Icon = SPARE_CATEGORY_ICONS[part.partCategory] ?? Package;
  return (
    <li className="min-w-0">
      <button
        type="button"
        className={cn(
          "am-focus-ring flex w-full items-center gap-2.5 rounded-[var(--am-radius-md)] border px-2.5 py-2 text-start am-transition-colors",
          selected
            ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:bg-[var(--am-surface-page)]",
        )}
        onClick={onToggle}
        aria-pressed={selected}
      >
        <span
          className={cn(
            "inline-flex size-8 shrink-0 items-center justify-center rounded-[8px]",
            selected
              ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
              : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
          )}
          aria-hidden
        >
          <Icon className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            {partLabel(part, locale)}
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
            <span className="truncate font-mono text-[11px] text-[var(--am-text-secondary)]" dir="ltr">
              {part.partNumber}
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold text-[var(--am-text-muted)]"
              title={tsp(locale, `sp.health.${health}`)}
            >
              <span className="size-1.5 rounded-full" style={{ background: SPARE_HEALTH_COLORS[health] }} aria-hidden />
              <span className="hidden sm:inline">{tsp(locale, `sp.health.${health}`)}</span>
            </span>
          </span>
        </span>
        {sameModel ? (
          <span className="hidden shrink-0 rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] px-1.5 py-px text-[10px] font-bold text-[var(--am-blue-700)] md:inline">
            {teh(locale, "eh.form.modelBadge")}
          </span>
        ) : null}
        <span
          className={cn(
            "inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-2",
            selected
              ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
              : "border-[var(--am-border-strong)]",
          )}
          aria-hidden
        >
          {selected ? <CheckIcon /> : null}
        </span>
      </button>
    </li>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 12 12" className="size-2.5" fill="none" stroke="currentColor" strokeWidth={2.2}>
      <path d="M2.5 6.2 5 8.5l4.5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EnginePreview({
  locale,
  values,
  hp,
  age,
  partsCount,
  inStock,
  modelSiblings,
}: {
  locale: Locale;
  values: MarineEngineFormValues;
  hp: number | null;
  age: number | null;
  partsCount: number;
  inStock: number;
  modelSiblings: number;
}) {
  const name = [values.manufacturer.trim(), values.model.trim()].filter(Boolean).join(" ");
  const originLabel = values.countryCode
    ? getCountryLabel(values.countryCode, locale) || values.countryOfOrigin
    : "—";
  const active = values.status === "active";
  const rows: { label: string; value: ReactNode; ltr?: boolean }[] = [
    {
      label: tc(locale, "engines.col.origin"),
      value: (
        <>
          {values.countryCode ? <ItemCountryFlag code={values.countryCode} /> : null}
          <span className="truncate">{originLabel}</span>
        </>
      ),
    },
    { label: tc(locale, "engines.col.year"), value: values.year || "—", ltr: true },
    {
      label: teh(locale, "eh.form.age"),
      value: age != null ? `${formatCount(age, locale)} ${teh(locale, "eh.form.years")}` : "—",
    },
  ];
  const links: { label: string; value: string; icon: LucideIcon }[] = [
    { label: teh(locale, "eh.form.parts"), value: formatCount(partsCount, locale), icon: Link2 },
    { label: teh(locale, "eh.form.inStock"), value: formatCount(inStock, locale), icon: Package },
    { label: teh(locale, "eh.form.filter.model"), value: formatCount(modelSiblings, locale), icon: Layers },
  ];
  return (
    <aside className="hidden min-w-0 lg:block">
      <div className="sticky top-0 overflow-hidden rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_2px_10px_rgba(8,60,130,0.08)]">
        <div className="inline-block rounded-ee-[14px] bg-[linear-gradient(90deg,var(--am-navy-900)_0%,var(--am-navy-800)_100%)] px-3.5 py-1.5 text-[12px] font-bold text-white">
          {teh(locale, "eh.form.preview")}
        </div>
        <div className="flex flex-col items-center gap-2 px-4 pb-3 pt-3 text-center">
          <span className="relative flex size-16 items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] text-[var(--am-blue-700)] ring-1 ring-[var(--am-border-default)]">
            <Ship className="size-7" aria-hidden />
            <span
              className={cn(
                "absolute -bottom-1 -end-1 size-3.5 rounded-full ring-2 ring-[var(--am-surface-raised)]",
                active ? "bg-[var(--am-success-600)]" : "bg-[var(--am-text-muted)]",
              )}
              aria-hidden
            />
          </span>
          <div className="min-w-0 max-w-full">
            <p
              className={cn(
                "line-clamp-2 text-[14px] font-bold leading-snug",
                name ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]",
              )}
            >
              {name || teh(locale, "eh.form.noName")}
            </p>
            {values.serialNumber.trim() ? (
              <p className="truncate font-mono text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                S/N {values.serialNumber.trim()}
              </p>
            ) : null}
          </div>
          <span
            className={cn(
              "rounded-full px-2 py-px text-[11px] font-bold",
              active
                ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
            )}
          >
            {tc(locale, active ? "items.status.active" : "items.status.inactive")}
          </span>
        </div>

        <div className="mx-3 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2.5 text-center">
          <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{teh(locale, "eh.rec.kpi.power")}</p>
          <p className="text-[18px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {hp != null ? `${formatCount(hp, locale)} ${tc(locale, "engines.hpUnit")}` : "—"}
          </p>
          <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
            {hp != null ? `${hpToKw(hp)} kW` : "—"}
          </p>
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
                <p className="truncate text-[10px] font-semibold text-[var(--am-text-secondary)]">{l.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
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
          <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--am-radius-md)]", t.icon)}>
            <Icon className="size-3.5 stroke-[1.75]" aria-hidden />
          </span>
          <h4 className="truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{title}</h4>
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
      <span className={cn("absolute inset-y-0 start-0 w-[3px]", t.bar)} aria-hidden />
      <span className={cn("ms-1 inline-flex size-7 shrink-0 items-center justify-center rounded-[var(--am-radius-md)]", t.icon)}>
        <Icon className="size-3.5 stroke-[1.75]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--am-text-muted)]">{label}</dt>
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
