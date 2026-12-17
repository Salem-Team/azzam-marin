"use client";

import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  CircleAlert,
  ClipboardCheck,
  Layers,
  ListChecks,
  NotebookPen,
  Search,
  Shuffle,
  Warehouse,
  Workflow,
} from "lucide-react";

import { EntitySelect } from "@/components/forms/entity-select";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { tsh } from "@/i18n/stocktaking-hub";
import { tst } from "@/i18n/stocktaking";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { listStockBalances } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { stocktakingDetailsHref } from "@/lib/record-routes";
import { createStocktakingSession, StocktakingError } from "@/lib/stocktaking-store";
import { stocktakingErrorMessage } from "@/lib/stocktaking-ui";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StocktakingKind, StocktakingScopeMode } from "@/types/stocktaking";
import { useFieldLabel } from "@/components/ui/use-field-label";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const inputClass =
  "am-focus-ring h-10 w-full rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

const KIND_ICONS: Record<StocktakingKind, IconType> = { periodic: CalendarClock, surprise: Shuffle };

interface StocktakingCreateDialogProps {
  open: boolean;
  onClose: () => void;
  /** Prefill warehouse when opened from warehouse details / deep link. */
  initialWarehouseId?: string;
}

/* ─────────────────────────── Primitives ─────────────────────────── */

function Field({ label, required, hint, className, children }: { label: string; required?: boolean; hint?: ReactNode; className?: string; children: ReactNode }) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span id={labelId} className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>*</span> : null}
      </span>
      {children}
      {hint ? <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span> : null}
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

function ChoiceTile({
  selected,
  onClick,
  icon: Icon,
  title,
  hint,
}: {
  selected: boolean;
  onClick: () => void;
  icon: IconType;
  title: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "am-focus-ring relative flex min-h-[78px] items-start gap-3 rounded-[10px] border px-3 py-3 text-start am-transition-colors",
        selected
          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
      )}
    >
      {selected ? (
        <span className="absolute end-2 top-2 inline-flex size-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] text-white" aria-hidden>
          <Check className="size-3" />
        </span>
      ) : null}
      <span
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
          selected ? "bg-[var(--am-blue-700)] text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
        )}
        aria-hidden
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="min-w-0 pe-4">
        <span className="block text-[13px] font-bold text-[var(--am-text-primary)]">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-[var(--am-text-muted)]">{hint}</span>
      </span>
    </button>
  );
}

/* ─────────────────────────── Dialog ─────────────────────────── */

/** Remount on open so warehouse prefill resets without effect setState. */
export function StocktakingCreateDialog({ open, onClose, initialWarehouseId = "" }: StocktakingCreateDialogProps) {
  if (!open) return null;
  return <StocktakingCreateDialogInner key={`open:${initialWarehouseId}`} open={open} onClose={onClose} initialWarehouseId={initialWarehouseId} />;
}

function StocktakingCreateDialogInner({ onClose, initialWarehouseId = "" }: StocktakingCreateDialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const warehouses = useWarehouses();
  const items = useItems();
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const preferredWarehouseId =
    initialWarehouseId && activeWarehouses.some((w) => w.id === initialWarehouseId) ? initialWarehouseId : (activeWarehouses[0]?.id ?? "");

  const [kind, setKind] = useState<StocktakingKind>("periodic");
  const [warehouseId, setWarehouseId] = useState(preferredWarehouseId);
  const [scopeMode, setScopeMode] = useState<StocktakingScopeMode>("ledger_all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [itemQuery, setItemQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [manufacturerFilter, setManufacturerFilter] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [createOpId] = useState(() => `stk-create:${crypto.randomUUID()}`);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) if (i.status === "active" && i.mainCategory) set.add(i.mainCategory);
    return [...set].sort();
  }, [items]);

  const manufacturerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const i of items) if (i.status === "active" && i.manufacturer?.trim()) set.add(i.manufacturer.trim());
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [items]);

  const warehouseSelectOptions = useMemo(
    () =>
      activeWarehouses.map((w) => ({
        id: w.id,
        label: locale === "ar" ? w.nameAr : w.nameEn,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    [activeWarehouses, locale],
  );

  const categorySelectOptions = useMemo(
    () => [{ id: "", label: tst(locale, "stk.scope.allCategories") }, ...categoryOptions.map((c) => ({ id: c, label: c, keywords: c }))],
    [categoryOptions, locale],
  );
  const manufacturerSelectOptions = useMemo(
    () => [{ id: "", label: tst(locale, "stk.scope.allManufacturers") }, ...manufacturerOptions.map((m) => ({ id: m, label: m, keywords: m }))],
    [manufacturerOptions, locale],
  );

  const ledgerItemIds = useMemo(() => {
    if (!warehouseId) return new Set<string>();
    const ids = new Set<string>();
    for (const b of listStockBalances()) if (b.warehouseId === warehouseId) ids.add(b.itemId);
    return ids;
  }, [warehouseId]);

  const matchesFilters = (i: (typeof items)[number]) =>
    (!categoryFilter || i.mainCategory === categoryFilter) && (!manufacturerFilter || i.manufacturer.trim() === manufacturerFilter);

  /** Preview only — the store applies the same scope rules on create. */
  const ledgerScopeCount = items.filter((i) => i.status === "active" && ledgerItemIds.has(i.id) && matchesFilters(i)).length;

  const selectableItems = useMemo(() => {
    const q = itemQuery.trim().toLowerCase();
    return items
      .filter((i) => i.status === "active")
      .filter((i) => {
        if (categoryFilter && i.mainCategory !== categoryFilter) return false;
        if (manufacturerFilter && i.manufacturer.trim() !== manufacturerFilter) return false;
        if (!q) return true;
        return (
          i.itemCode.toLowerCase().includes(q) ||
          i.nameEn.toLowerCase().includes(q) ||
          i.nameAr.includes(itemQuery.trim()) ||
          (i.partNumber ?? "").toLowerCase().includes(q) ||
          (i.oemNumber ?? "").toLowerCase().includes(q) ||
          (i.barcode ?? "").toLowerCase().includes(q)
        );
      })
      .slice(0, 80);
  }, [items, itemQuery, categoryFilter, manufacturerFilter]);

  const unavailableSelected = selectedIds.filter((id) => !ledgerItemIds.has(id)).length;
  const canCreate = Boolean(warehouseId) && (scopeMode === "ledger_all" || selectedIds.length > 0);
  const lineCount = scopeMode === "ledger_all" ? ledgerScopeCount : selectedIds.length;
  const wh = activeWarehouses.find((w) => w.id === warehouseId);
  const whLabel = wh ? (locale === "ar" ? wh.nameAr || wh.nameEn : wh.nameEn) : "—";
  const KindIcon = KIND_ICONS[kind];

  function handleClose() {
    if (submitting) return;
    onClose();
  }

  function toggleItem(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function create() {
    if (!canCreate || submitting) {
      if (scopeMode === "selected" && selectedIds.length === 0) setError(tsh(locale, "sth.f.selectAtLeast"));
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const session = createStocktakingSession({
        kind,
        warehouseId,
        scopeMode,
        itemIds: scopeMode === "selected" ? selectedIds : undefined,
        categories: categoryFilter ? [categoryFilter] : undefined,
        manufacturers: manufacturerFilter ? [manufacturerFilter] : undefined,
        notes,
        operationId: createOpId,
      });
      toast.push(tst(locale, "stk.toast.created"));
      onClose();
      router.push(stocktakingDetailsHref(session.id));
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      const message = stocktakingErrorMessage(locale, code);
      setError(message);
      toast.push(message, "error");
      setSubmitting(false);
    }
  }

  const filtersLabel = [categoryFilter, manufacturerFilter].filter(Boolean).join(" · ") || tsh(locale, "sth.f.none");

  return (
    <ModalDialog
      open
      onClose={handleClose}
      size="2xl"
      variant="brand"
      icon={<ClipboardCheck className="size-5" aria-hidden />}
      title={tst(locale, "stk.createTitle")}
      subtitle={tsh(locale, "sth.f.subtitle")}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
            <Workflow className="size-3.5" aria-hidden />
            {tsh(locale, "sth.f.flow")}
          </span>
          <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={handleClose} disabled={submitting}>
              {tsh(locale, "sth.f.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={create} disabled={!canCreate || submitting}>
              <Check className="size-4" aria-hidden />
              {tsh(locale, "sth.f.create")}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]">
        {/* Preview */}
        <aside className="hidden flex-col gap-3 lg:sticky lg:top-0 lg:flex lg:self-start">
          <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tsh(locale, "sth.f.preview")}</p>
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative h-14 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))]">
              <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
            </div>
            <div className="relative -mt-8 flex flex-col items-center gap-1.5 px-4 pb-4 text-center">
              <span className="inline-flex size-16 items-center justify-center rounded-[18px] bg-[var(--am-navy-900)] text-white ring-4 ring-[var(--am-surface-raised)]" aria-hidden>
                <KindIcon className="size-7" />
              </span>
              <p className="mt-1 text-[15px] font-bold text-[var(--am-text-primary)]">{tst(locale, kind === "periodic" ? "stk.kind.periodic" : "stk.kind.surprise")}</p>
              <p className="flex items-center gap-1 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                <Warehouse className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
                <span className="line-clamp-1">{whLabel}</span>
                {wh ? (
                  <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {wh.code}
                  </span>
                ) : null}
              </p>
            </div>
            <div className="grid grid-cols-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-center">
              <div className="border-e border-[var(--am-border-default)] px-2 py-2.5">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, "sth.f.lines")}</p>
                <p className="text-[16px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{warehouseId ? formatCount(lineCount, locale) : "—"}</p>
              </div>
              <div className="px-2 py-2.5">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, "sth.f.scope")}</p>
                <p className="truncate text-[12px] font-bold text-[var(--am-text-primary)]">
                  {tsh(locale, scopeMode === "ledger_all" ? "sth.f.ledgerLines" : "sth.f.selected")}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 text-[11.5px]">
            <p className="font-bold text-[var(--am-text-primary)]">{tsh(locale, "sth.f.filters")}</p>
            <p className="mt-1 text-[var(--am-text-secondary)]">{filtersLabel}</p>
            <p className="mt-3 border-t border-[var(--am-border-default)] pt-2.5 text-[11px] leading-relaxed text-[var(--am-text-muted)]">{tsh(locale, "sth.f.flow")}</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-3.5">
          {error ? (
            <p
              role="alert"
              className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]"
            >
              <CircleAlert className="size-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          <SectionCard step={1} icon={ClipboardCheck} title={tsh(locale, "sth.f.section.kind")}>
            <div role="radiogroup" aria-label={tsh(locale, "sth.f.section.kind")} className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
              {(["periodic", "surprise"] as const).map((k) => (
                <ChoiceTile
                  key={k}
                  selected={kind === k}
                  onClick={() => setKind(k)}
                  icon={KIND_ICONS[k]}
                  title={tst(locale, k === "periodic" ? "stk.kind.periodic" : "stk.kind.surprise")}
                  hint={tsh(locale, k === "periodic" ? "sth.f.periodicHint" : "sth.f.surpriseHint")}
                />
              ))}
            </div>
          </SectionCard>

          <SectionCard step={2} icon={Warehouse} title={tsh(locale, "sth.f.section.warehouse")}>
            <Field label={tst(locale, "stk.step.warehouse")} required className="sm:col-span-2" hint={activeWarehouses.length === 0 ? tsh(locale, "sth.f.noWarehouse") : undefined}>
              <EntitySelect
                quickCreate="warehouse"
                className={inputClass}
                label={tst(locale, "stk.step.warehouse")}
                value={warehouseId}
                onChange={(id) => {
                  setWarehouseId(id);
                  setError("");
                }}
                options={warehouseSelectOptions}
                placeholder="—"
                searchPlaceholder={tst(locale, "stk.search")}
              />
            </Field>
          </SectionCard>

          <SectionCard step={3} icon={Layers} title={tsh(locale, "sth.f.section.scope")}>
            <div role="radiogroup" aria-label={tst(locale, "stk.step.scope")} className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
              {(["ledger_all", "selected"] as const).map((mode) => (
                <ChoiceTile
                  key={mode}
                  selected={scopeMode === mode}
                  onClick={() => {
                    setScopeMode(mode);
                    setError("");
                  }}
                  icon={mode === "ledger_all" ? Layers : ListChecks}
                  title={tst(locale, mode === "ledger_all" ? "stk.scope.ledger_all" : "stk.scope.selected")}
                  hint={tst(locale, mode === "ledger_all" ? "stk.scope.hintLedger" : "stk.scope.hintSelected")}
                />
              ))}
            </div>
            <Field label={tst(locale, "stk.scope.category")}>
              <SearchableEntitySelect
                className={inputClass}
                label={tst(locale, "stk.scope.category")}
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={categorySelectOptions}
                searchPlaceholder={tst(locale, "stk.search")}
              />
            </Field>
            <Field label={tst(locale, "stk.scope.manufacturer")}>
              <SearchableEntitySelect
                className={inputClass}
                label={tst(locale, "stk.scope.manufacturer")}
                value={manufacturerFilter}
                onChange={setManufacturerFilter}
                options={manufacturerSelectOptions}
                searchPlaceholder={tst(locale, "stk.search")}
              />
            </Field>

            {scopeMode === "selected" ? (
              <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                    {tst(locale, "stk.scope.selected")}{" "}
                    <span className="rounded-full bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
                      {formatCount(selectedIds.length, locale)} {tsh(locale, "sth.f.selectedCount")}
                    </span>
                  </span>
                  {selectedIds.length > 0 ? (
                    <button type="button" className="am-focus-ring rounded text-[11px] font-bold text-[var(--am-blue-700)] hover:underline" onClick={() => setSelectedIds([])}>
                      {tsh(locale, "sth.f.clearSelection")}
                    </button>
                  ) : null}
                </div>
                <span className="relative block">
                  <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                  <input
                    className={cn(inputClass, "ps-9 pe-10")}
                    value={itemQuery}
                    onChange={(e) => setItemQuery(e.target.value)}
                    placeholder={tst(locale, "stk.detail.searchLines")}
                    aria-label={tst(locale, "stk.detail.searchLines")}
                  />
                  <BarcodeScanButton
                    className="absolute end-1 top-1/2 -translate-y-1/2"
                    onDetected={(code) => {
                      setItemQuery(code);
                      const hit = items.find((i) => i.status === "active" && (i.barcode ?? "").trim() === code);
                      if (hit) setSelectedIds((prev) => (prev.includes(hit.id) ? prev : [...prev, hit.id]));
                    }}
                  />
                </span>
                {unavailableSelected > 0 ? (
                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-warning-600)]">
                    <CircleAlert className="size-3.5" aria-hidden />
                    {tst(locale, "stk.scope.warnUnavailable")} ({formatCount(unavailableSelected, locale)})
                  </p>
                ) : null}
                <ul className="max-h-56 overflow-y-auto rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
                  {selectableItems.map((item) => {
                    const checked = selectedIds.includes(item.id);
                    const hasLedger = ledgerItemIds.has(item.id);
                    return (
                      <li key={item.id} className="border-b border-[var(--am-border-default)] last:border-b-0">
                        <label
                          className={cn(
                            "flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[12.5px] am-transition-colors hover:bg-[var(--am-surface-page)]",
                            checked && "bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]",
                          )}
                        >
                          <input type="checkbox" className="size-4 accent-[var(--am-blue-700)]" checked={checked} onChange={() => toggleItem(item.id)} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? item.nameAr : item.nameEn}</span>
                            <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {item.itemCode}
                            </span>
                          </span>
                          {!hasLedger ? (
                            <span className="shrink-0 rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                              {tst(locale, "stk.detail.baseline.unavailable")}
                            </span>
                          ) : null}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <Field label={tst(locale, "stk.notes")} className="sm:col-span-2">
              <div className="relative">
                <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tsh(locale, "sth.f.notesPh")}
                  aria-label={tst(locale, "stk.notes")}
                  className={cn(inputClass, "h-auto min-h-[64px] resize-y py-2.5 ps-9")}
                />
              </div>
            </Field>
          </SectionCard>
        </div>
      </div>
    </ModalDialog>
  );
}
