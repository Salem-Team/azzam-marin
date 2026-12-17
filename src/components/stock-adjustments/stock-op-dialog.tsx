"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  CircleAlert,
  ClipboardList,
  Hash,
  NotebookPen,
  Package,
  Plus,
  SlidersHorizontal,
  TriangleAlert,
  Warehouse,
} from "lucide-react";

import { EntitySelect } from "@/components/forms/entity-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { ItemThumb, itemName, STOCK_OP_ICONS, warehouseName } from "@/components/warehouses/warehouses-shared";
import { tsax, type StockAdjustmentsHubKey } from "@/i18n/stock-adjustments-hub";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { ADJUST_REASONS, STOCK_OP_MODES, type StockOpMode } from "@/lib/inventory/stock-adjustments-hub";
import {
  hasOpeningBalance,
  issueStock,
  postOpeningBalance,
  receiveStock,
  StockError,
  useWarehouseStock,
  type StockMovement,
} from "@/lib/inventory-stock-store";
import { availableQtyInWarehouse, resolveItemOnHand } from "@/lib/item-on-hand";
import { useItems } from "@/lib/items-store";
import { confirmPostCatalogOpenings, listReadyOpeningCandidates } from "@/lib/opening-balance-reconciliation";
import { stockMovementDetailsHref } from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import { useFieldLabel } from "@/components/ui/use-field-label";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type FieldKey = "warehouse" | "item" | "qty" | "counted";

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function invalidClass(invalid?: boolean) {
  return invalid
    ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
    : "border-[var(--am-border-default)]";
}

/** SearchableEntitySelect styles its own trigger; the className only sizes the wrapper. */
const selectClass = "w-full";

function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span id={labelId} className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{label}</span>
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

function parseNum(raw: string): number {
  return raw.trim() === "" ? Number.NaN : Number(raw);
}

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce((s, [k, v]) => s.replace(`{${k}}`, v), template);
}

export function StockOpDialog({
  initialMode,
  initialWarehouseId,
  onClose,
}: {
  initialMode: StockOpMode;
  initialWarehouseId?: string;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  useWarehouseStock(); // re-render on ledger changes (available qty).
  const allWarehouses = useWarehouses();
  const allItems = useItems();
  const warehouses = useMemo(() => allWarehouses.filter((w) => w.status === "active"), [allWarehouses]);
  const items = useMemo(() => allItems.filter((i) => i.status === "active"), [allItems]);

  const requested = initialWarehouseId ? allWarehouses.find((w) => w.id === initialWarehouseId) : undefined;
  const inactiveRequested = requested && requested.status !== "active" ? requested : undefined;

  const [mode, setMode] = useState<StockOpMode>(initialMode);
  const [warehouseId, setWarehouseId] = useState(requested && !inactiveRequested ? requested.id : "");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("1");
  const [counted, setCounted] = useState("");
  const [reasonPreset, setReasonPreset] = useState<string>("physical");
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [posted, setPosted] = useState<StockMovement | null>(null);
  const [reconcileSelected, setReconcileSelected] = useState<string[]>([]);
  const submitLock = useRef(createSubmitLock());
  const opId = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const warehouse = allWarehouses.find((w) => w.id === warehouseId);
  const item = allItems.find((i) => i.id === itemId);
  const available = warehouseId && itemId ? availableQtyInWarehouse(warehouseId, itemId) : 0;
  const onHand = item ? resolveItemOnHand(item) : null;
  const openingExists = warehouseId && itemId ? hasOpeningBalance(warehouseId, itemId) : false;
  const qtyNum = parseNum(qty);
  const countedNum = parseNum(counted);
  const difference = mode === "adjust" && Number.isFinite(countedNum) ? countedNum - available : null;

  const delta =
    mode === "adjust"
      ? difference
      : Number.isFinite(qtyNum) && qtyNum > 0
        ? mode === "issue"
          ? -qtyNum
          : qtyNum
        : null;
  const after = warehouseId && itemId && delta != null ? available + delta : null;

  const errors: Partial<Record<FieldKey, string>> = {};
  if (!warehouseId) errors.warehouse = tsax(locale, "sax.f.err.warehouse");
  if (!itemId) errors.item = tsax(locale, "sax.f.err.item");
  if (mode === "adjust") {
    if (!Number.isFinite(countedNum) || countedNum < 0) errors.counted = tsax(locale, "sax.f.err.counted");
    else if (warehouseId && itemId && difference === 0) errors.counted = tsax(locale, "sax.f.err.noVariance");
  } else if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
    errors.qty = tsax(locale, "sax.f.err.qty");
  } else if (mode === "issue" && warehouseId && itemId && qtyNum > available) {
    errors.qty = fill(tsax(locale, "sax.f.err.insufficient"), { qty: formatCount(available, locale) });
  }
  const blockingOpening = mode === "opening" && openingExists;
  const show = (k: FieldKey) => (submitted ? errors[k] : k === "qty" && mode === "issue" && qty ? errors.qty : undefined);

  const dirty = Boolean(itemId || notes.trim() || reference.trim() || counted.trim() || unitCost.trim() || qty !== "1");

  const readyOpenings = useMemo(
    () => (mode === "opening" && warehouseId ? listReadyOpeningCandidates(warehouseId, items) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, warehouseId, items, posted],
  );

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        id: w.id,
        label: warehouseName(w, locale),
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    [warehouses, locale],
  );
  const itemOptions = useMemo(
    () =>
      items.map((i) => ({
        id: i.id,
        label: itemName(i, locale),
        secondary: i.itemCode,
        keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.barcode ?? ""} ${i.partNumber ?? ""}`,
      })),
    [items, locale],
  );
  const reasonOptions = useMemo(
    () => ADJUST_REASONS.map((r) => ({ id: r.id, label: locale === "ar" ? r.ar : r.en, keywords: `${r.en} ${r.ar}` })),
    [locale],
  );

  function presetLabel(): string {
    const preset = ADJUST_REASONS.find((r) => r.id === reasonPreset);
    return preset ? (locale === "ar" ? preset.ar : preset.en) : reasonPreset;
  }

  /** Same rule as the legacy workspace: free-text notes override the preset label. */
  function resolveReason(): string {
    if (notes.trim()) return notes.trim();
    return mode === "adjust" ? presetLabel() : "";
  }

  function changeMode(next: StockOpMode) {
    setMode(next);
    setSubmitted(false);
    setSaveError("");
    setConfirmDiscard(false);
    opId.current = null;
  }

  function requestClose(): boolean {
    if (submitting) return false;
    if (posted || !dirty) return true;
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function resetForAnother() {
    setPosted(null);
    setItemId("");
    setQty("1");
    setCounted("");
    setNotes("");
    setReference("");
    setUnitCost("");
    setSubmitted(false);
    setSaveError("");
  }

  function errorMessage(err: unknown): string {
    if (err instanceof StockError) {
      if (err.code === "insufficient-stock") return fill(tsax(locale, "sax.f.err.insufficient"), { qty: formatCount(available, locale) });
      if (err.code === "opening-already-posted") return tsax(locale, "sax.f.err.opening");
      if (err.code === "inactive-warehouse") return tsax(locale, "sax.f.err.inactive");
    }
    return tsax(locale, "sax.f.err.save");
  }

  function post() {
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(errors).length > 0 || blockingOpening) {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (!submitLock.current.tryAcquire()) return;
    setSubmitting(true);
    try {
      const ref = reference.trim();
      let movement: StockMovement;
      if (mode === "opening") {
        const cost = unitCost.trim() ? Number(unitCost) : undefined;
        movement = postOpeningBalance({
          warehouseId,
          itemId,
          qty: qtyNum,
          unitCost: cost != null && Number.isFinite(cost) ? cost : undefined,
          notes: resolveReason(),
        });
        toast.push(tsax(locale, "sax.toast.openingPosted"));
      } else if (mode === "adjust") {
        const diff = countedNum - available;
        if (!opId.current) opId.current = `ui-adjust-${crypto.randomUUID()}`;
        const why = `${resolveReason()} diff=${diff > 0 ? "+" : ""}${diff}`;
        movement =
          diff > 0
            ? receiveStock({
                warehouseId,
                itemId,
                qty: diff,
                reason: why,
                type: "adjustment",
                referenceType: "adjust-up",
                referenceId: ref || undefined,
                operationId: opId.current,
              })
            : issueStock({
                warehouseId,
                itemId,
                qty: Math.abs(diff),
                reason: why,
                type: "adjustment",
                referenceType: "adjust-down",
                referenceId: ref || undefined,
                operationId: opId.current,
              });
        toast.push(tsax(locale, "sax.toast.posted"));
      } else {
        if (!opId.current) opId.current = `ui-${mode}-${crypto.randomUUID()}`;
        movement =
          mode === "receive"
            ? receiveStock({
                warehouseId,
                itemId,
                qty: qtyNum,
                reason: resolveReason(),
                type: "receipt",
                referenceType: ref ? "manual-receive" : undefined,
                referenceId: ref || undefined,
                operationId: opId.current,
              })
            : issueStock({
                warehouseId,
                itemId,
                qty: qtyNum,
                reason: resolveReason(),
                type: "issue",
                referenceType: ref ? "manual-issue" : undefined,
                referenceId: ref || undefined,
                operationId: opId.current,
              });
        toast.push(tsax(locale, "sax.toast.posted"));
      }
      opId.current = null;
      setPosted(movement);
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      submitLock.current.release(() => setSubmitting(false));
    }
  }

  function postReconcile() {
    if (!submitLock.current.tryAcquire()) return;
    setSubmitting(true);
    try {
      const result = confirmPostCatalogOpenings({
        warehouseId,
        items,
        itemIds: reconcileSelected,
        notes: notes.trim() || undefined,
      });
      setReconcileSelected([]);
      toast.push(tsax(locale, result.posted.length > 0 ? "sax.toast.reconcilePosted" : "sax.f.reconcile.none"));
    } catch (err) {
      toast.push(errorMessage(err), "error");
    } finally {
      submitLock.current.release(() => setSubmitting(false));
    }
  }

  const ModeIcon = STOCK_OP_ICONS[mode];

  /* ── success state ── */
  if (posted) {
    const movedItem = allItems.find((i) => i.id === posted.itemId);
    const movedWh = allWarehouses.find((w) => w.id === posted.warehouseId);
    const sign = mode === "issue" || (mode === "adjust" && (difference ?? 0) < 0) ? "−" : "+";
    return (
      <ModalDialog
        open
        onClose={onClose}
        size="md"
        variant="brand"
        icon={<Check className="size-5" aria-hidden />}
        title={tsax(locale, "sax.f.done.title")}
        subtitle={tsax(locale, `sax.mode.${mode}` as StockAdjustmentsHubKey)}
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
              {tsax(locale, "sax.f.done.close")}
            </button>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={resetForAnother}>
              <Plus className="size-4" aria-hidden />
              {tsax(locale, "sax.f.done.another")}
            </button>
            <Link href={stockMovementDetailsHref(posted.id)} className="am-btn am-btn--primary am-focus-ring" onClick={onClose}>
              {tsax(locale, "sax.f.done.open")}
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        }
      >
        <div className="flex flex-col items-center gap-3 py-3 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
            <Check className="size-6" aria-hidden />
          </span>
          <p className="text-[14px] font-bold text-[var(--am-text-primary)]">{movedItem ? itemName(movedItem, locale) : posted.itemId}</p>
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            <span dir="ltr" className="font-mono font-bold">
              {movedItem?.itemCode}
            </span>{" "}
            · {movedWh ? warehouseName(movedWh, locale) : posted.warehouseId}
          </p>
          <p className="text-[22px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
            {sign}
            {formatCount(posted.qty, locale)}
          </p>
          <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
            {posted.id}
          </p>
        </div>
      </ModalDialog>
    );
  }

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tsax(locale, "sax.f.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tsax(locale, "sax.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tsax(locale, "sax.f.discard")}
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
        {tsax(locale, "sax.f.shortcut")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tsax(locale, "sax.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting || blockingOpening} onClick={post}>
          <Check className="size-4" aria-hidden />
          {tsax(locale, "sax.f.post")}
        </button>
      </div>
    </div>
  );

  const deltaTone =
    delta == null || delta === 0 ? "var(--am-text-muted)" : delta > 0 ? "var(--am-success-600)" : "var(--am-danger-600)";

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="2xl"
      variant="brand"
      icon={<ModeIcon className="size-5" aria-hidden />}
      title={tsax(locale, "sax.f.title")}
      subtitle={
        <span>
          <span className="font-bold text-white">{tsax(locale, `sax.mode.${mode}` as StockAdjustmentsHubKey)}</span>
          {" · "}
          {tsax(locale, "sax.f.subtitle")}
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
          post();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            post();
          }
        }}
        className="grid gap-4 lg:grid-cols-[16.5rem_minmax(0,1fr)]"
      >
        {/* ── Live preview ── */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <p className="hidden text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)] lg:block">{tsax(locale, "sax.f.preview")}</p>
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="flex items-center gap-2.5 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-3.5 py-3 text-white">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-white/15" aria-hidden>
                <ModeIcon className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{tsax(locale, `sax.mode.${mode}` as StockAdjustmentsHubKey)}</p>
                <p className="truncate text-[11px] text-white/75">{warehouse ? warehouseName(warehouse, locale) : tsax(locale, "sax.f.pickWarehouse")}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-3.5 py-3">
              {item ? (
                <ItemThumb src={item.imageSrc} code={item.itemCode} size={40} />
              ) : (
                <span className="inline-flex size-10 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-text-muted)]" aria-hidden>
                  <Package className="size-5" />
                </span>
              )}
              <div className="min-w-0">
                <p className={cn("line-clamp-2 text-[12.5px] font-bold", item ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                  {item ? itemName(item, locale) : tsax(locale, "sax.f.pickItem")}
                </p>
                {item ? (
                  <p className="font-mono text-[11px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
                    {item.itemCode} · {item.unitOfMeasure}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-3.5 py-3 text-center">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsax(locale, "sax.f.before")}</p>
                <p className="text-[18px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {warehouseId && itemId ? formatCount(available, locale) : "—"}
                </p>
              </div>
              <ArrowRight className="size-4 text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden />
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsax(locale, "sax.f.after")}</p>
                <p
                  className={cn("text-[18px] font-extrabold tabular-nums", after != null && after < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]")}
                  dir="ltr"
                >
                  {after != null ? formatCount(after, locale) : "—"}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3.5 py-2">
              <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsax(locale, "sax.f.difference")}</span>
              <span className="text-[13px] font-extrabold tabular-nums" style={{ color: deltaTone }} dir="ltr">
                {delta == null ? "—" : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${formatCount(Math.abs(delta), locale)}`}
              </span>
            </div>
          </div>
          {item && onHand ? (
            <div className="hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5 text-[11.5px] lg:block">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--am-text-secondary)]">{tsax(locale, "sax.f.allWarehouses")}</span>
                <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatCount(onHand.ledgerQty, locale)}
                </span>
              </div>
              {onHand.catalogSeedQty !== onHand.ledgerQty ? (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="text-[var(--am-text-muted)]">{tsax(locale, "sax.f.catalogSeed")}</span>
                  <span className="font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {formatCount(onHand.catalogSeedQty, locale)}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>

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
          {inactiveRequested && !warehouseId ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {fill(tsax(locale, "sax.f.inactiveWarehouse"), { name: warehouseName(inactiveRequested, locale) })}
            </p>
          ) : null}

          {/* Mode tiles */}
          <div role="radiogroup" aria-label={tsax(locale, "sax.f.mode")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {STOCK_OP_MODES.map((m) => {
              const Icon = STOCK_OP_ICONS[m];
              const selected = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => changeMode(m)}
                  className={cn(
                    "am-focus-ring relative flex min-h-[78px] flex-col items-center justify-center gap-1 rounded-[10px] border px-2 py-2.5 text-center am-transition-colors",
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
                  <Icon className={cn("size-5", selected ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-secondary)]")} aria-hidden />
                  <span className="text-[12px] font-bold leading-tight text-[var(--am-text-primary)]">{tsax(locale, `sax.mode.${m}` as StockAdjustmentsHubKey)}</span>
                  <span className="line-clamp-2 text-[10.5px] leading-tight text-[var(--am-text-muted)]">{tsax(locale, `sax.modeHint.${m}` as StockAdjustmentsHubKey)}</span>
                </button>
              );
            })}
          </div>

          <SectionCard step={1} icon={Warehouse} title={tsax(locale, "sax.f.section.where")}>
            <Field label={tsax(locale, "sax.f.warehouse")} error={show("warehouse")}>
              <EntitySelect
                quickCreate="warehouse"
                className={selectClass}
                label={tsax(locale, "sax.f.warehouse")}
                value={warehouseId}
                onChange={(id) => {
                  setWarehouseId(id);
                  setReconcileSelected([]);
                  setConfirmDiscard(false);
                }}
                options={warehouseOptions}
                placeholder={tsax(locale, "sax.f.pickWarehouse")}
                searchPlaceholder={tsax(locale, "sax.table.search")}
                invalid={Boolean(show("warehouse"))}
              />
            </Field>
            <Field label={tsax(locale, "sax.f.item")} error={show("item")}>
              <EntitySelect
                quickCreate="item"
                className={selectClass}
                label={tsax(locale, "sax.f.item")}
                value={itemId}
                onChange={(id) => {
                  setItemId(id);
                  setConfirmDiscard(false);
                }}
                options={itemOptions}
                placeholder={tsax(locale, "sax.f.pickItem")}
                searchPlaceholder={tsax(locale, "sax.table.search")}
                invalid={Boolean(show("item"))}
              />
            </Field>
            {warehouseId && itemId ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2 text-[12px] sm:col-span-2">
                <span className="text-[var(--am-text-secondary)]">{tsax(locale, "sax.f.available")}</span>
                <strong className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatCount(available, locale)} {item?.unitOfMeasure}
                </strong>
                {blockingOpening ? (
                  <span className="ms-auto inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold text-[var(--am-danger-600)]">
                    <CircleAlert className="size-3" aria-hidden />
                    {tsax(locale, "sax.f.err.opening")}
                  </span>
                ) : null}
              </div>
            ) : null}
          </SectionCard>

          <SectionCard step={2} icon={SlidersHorizontal} title={tsax(locale, "sax.f.section.qty")}>
            {mode === "adjust" ? (
              <>
                <Field label={tsax(locale, "sax.f.systemQty")}>
                  <IconInput icon={Hash} dir="ltr" readOnly value={warehouseId && itemId ? String(available) : ""} className="bg-[var(--am-surface-page)]" aria-label={tsax(locale, "sax.f.systemQty")} />
                </Field>
                <Field label={tsax(locale, "sax.f.countedQty")} error={show("counted")}>
                  <IconInput
                    icon={ClipboardList}
                    dir="ltr"
                    inputMode="decimal"
                    autoComplete="off"
                    value={counted}
                    invalid={Boolean(show("counted"))}
                    onChange={(e) => {
                      setCounted(e.target.value);
                      setConfirmDiscard(false);
                    }}
                    aria-label={tsax(locale, "sax.f.countedQty")}
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label={tsax(locale, "sax.f.qty")} error={show("qty")}>
                  <IconInput
                    icon={Hash}
                    dir="ltr"
                    inputMode="decimal"
                    autoComplete="off"
                    value={qty}
                    invalid={Boolean(show("qty"))}
                    onChange={(e) => {
                      setQty(e.target.value);
                      setConfirmDiscard(false);
                    }}
                    aria-label={tsax(locale, "sax.f.qty")}
                  />
                </Field>
                {mode === "opening" ? (
                  <Field label={tsax(locale, "sax.f.unitCost")} hint={tsax(locale, "sax.f.unitCostHint")}>
                    <IconInput
                      icon={Hash}
                      dir="ltr"
                      inputMode="decimal"
                      autoComplete="off"
                      value={unitCost}
                      onChange={(e) => setUnitCost(e.target.value)}
                      aria-label={tsax(locale, "sax.f.unitCost")}
                    />
                  </Field>
                ) : null}
              </>
            )}
          </SectionCard>

          <SectionCard step={3} icon={NotebookPen} title={tsax(locale, "sax.f.section.notes")}>
            {mode === "adjust" ? (
              <Field label={tsax(locale, "sax.f.reasonPreset")}>
                <SearchableEntitySelect
                  className={selectClass}
                  label={tsax(locale, "sax.f.reasonPreset")}
                  value={reasonPreset}
                  onChange={setReasonPreset}
                  options={reasonOptions}
                  searchPlaceholder={tsax(locale, "sax.table.search")}
                />
              </Field>
            ) : null}
            <Field
              label={`${tsax(locale, mode === "adjust" ? "sax.f.notes" : "sax.f.reason")} · ${tsax(locale, "sax.f.optional")}`}
              className={mode === "adjust" ? undefined : "sm:col-span-2"}
            >
              <IconInput icon={NotebookPen} value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={tsax(locale, "sax.f.reason")} />
            </Field>
            {mode !== "opening" ? (
              <Field label={`${tsax(locale, "sax.f.reference")} · ${tsax(locale, "sax.f.optional")}`} className="sm:col-span-2">
                <IconInput icon={Hash} dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} aria-label={tsax(locale, "sax.f.reference")} />
              </Field>
            ) : null}
          </SectionCard>

          {mode === "opening" && warehouseId ? (
            <section className="rounded-[12px] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-4">
              <h3 className="text-[13px] font-bold text-[var(--am-text-primary)]">{tsax(locale, "sax.f.reconcile.title")}</h3>
              <p className="mt-0.5 text-[11.5px] text-[var(--am-text-muted)]">{tsax(locale, "sax.f.reconcile.hint")}</p>
              {readyOpenings.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--am-text-secondary)]">{tsax(locale, "sax.f.reconcile.none")}</p>
              ) : (
                <>
                  <ul className="mt-2.5 max-h-44 space-y-0.5 overflow-y-auto rounded-[10px] border border-[var(--am-border-default)] p-1.5">
                    {readyOpenings.map((row) => {
                      const checked = reconcileSelected.includes(row.itemId);
                      return (
                        <li key={row.itemId}>
                          <label className="flex cursor-pointer items-center gap-2 rounded-[7px] px-2 py-1.5 text-[12px] hover:bg-[var(--am-surface-page)]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setReconcileSelected((prev) => (checked ? prev.filter((id) => id !== row.itemId) : [...prev, row.itemId]))
                              }
                            />
                            <span className="font-mono text-[11px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
                              {row.itemCode}
                            </span>
                            <span className="min-w-0 flex-1 truncate font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? row.nameAr : row.nameEn}</span>
                            <span className="tabular-nums font-bold" dir="ltr">
                              {formatCount(row.suggestedQty, locale)}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] text-[var(--am-text-muted)]">
                      {formatCount(reconcileSelected.length, locale)} {tsax(locale, "sax.f.reconcile.selected")}
                    </span>
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                      disabled={submitting || reconcileSelected.length === 0}
                      onClick={postReconcile}
                    >
                      {tsax(locale, "sax.f.reconcile.post")}
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : null}
        </div>
      </form>
    </ModalDialog>
  );
}
