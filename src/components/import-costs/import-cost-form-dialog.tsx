"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CircleAlert,
  Coins,
  FilePenLine,
  FileSpreadsheet,
  Hash,
  NotebookPen,
  Package,
  Plus,
  Save,
  Scale,
  Send,
  Ship,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Weight,
} from "lucide-react";

import {
  chargeFxMissing,
  chargeUsd,
  blankCharge,
  draftAllocationInput,
  draftFromRecord,
  draftSignature,
  draftToValues,
  emptyDraft,
  type ChargeDraft,
  type WorksheetDraft,
} from "@/components/import-costs/import-cost-draft";
import {
  CHARGE_KIND_COLORS,
  CHARGE_KIND_ICONS,
  chargeKindLabel,
  formatPct,
  formatUsd,
  methodLabel,
} from "@/components/import-costs/import-costs-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { importCostsErrorMessage, tic, type ImportCostsKey } from "@/i18n/import-costs";
import { cn } from "@/lib/cn";
import { getLatestExchangeRate } from "@/lib/exchange-rates-store";
import { formatCount, formatIsoDate } from "@/lib/format";
import { shipmentGoodsValue, tryAllocation, upliftPct } from "@/lib/import-costs-overview";
import {
  getImportCostById,
  IMPORT_COST_CHARGE_KINDS,
  IMPORT_COST_METHODS,
  IMPORT_COSTS_STORAGE_KEY,
  importCostStatus,
  submitImportCostForReview,
  upsertImportCost,
  useImportCosts,
} from "@/lib/import-costs-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { ImportCostAllocationMethod, ImportCostChargeCurrency, ImportCostChargeKind, ImportCostRecord } from "@/types/import-cost";
import { DisabledReason } from "@/components/ui/disabled-reason";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const METHOD_ICONS: Record<ImportCostAllocationMethod, IconType> = {
  value: Coins,
  quantity: Hash,
  weight: Weight,
  manual: SlidersHorizontal,
};

const INPUT =
  "am-focus-ring h-10 w-full min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-muted)]";
// Container-driven: the dialog width (not the viewport) decides whether a charge fits on one row.
const LINE_GRID_WIDE =
  "@[900px]/lines:grid-cols-[minmax(0,1.15fr)_minmax(0,1.1fr)_minmax(0,0.85fr)_minmax(9.5rem,1fr)_5.5rem_6.25rem_minmax(0,0.95fr)_2.25rem]";
const LINE_GRID = "grid-cols-6 @[620px]/lines:grid-cols-12 " + LINE_GRID_WIDE;
const LINE_LABEL = "mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[900px]/lines:sr-only";
const WIDE_ONE = "@[900px]/lines:col-span-1";
const AMOUNT_BASE =
  "am-focus-ring h-10 min-w-0 border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";
const CURRENCY_SELECT = `${AMOUNT_BASE} w-[4.75rem] shrink-0 rounded-s-[10px] rounded-e-none border-e-0 bg-[var(--am-surface-page)] px-2 text-[12px] font-bold`;
const AMOUNT_INPUT = `${AMOUNT_BASE} w-0 flex-1 rounded-e-[10px] rounded-s-none px-2.5 text-end text-[13px] tabular-nums`;

export interface ImportCostFormDialogProps {
  open: boolean;
  /** Draft worksheet to edit; null starts a new one. */
  editing: ImportCostRecord | null;
  /** Prefill the shipment of a new worksheet. */
  initialShipmentId?: string;
  onClose: () => void;
  onSaved?: (record: ImportCostRecord) => void;
}

/**
 * Add / edit an import-cost worksheet (Annex 01 §6.3 charges, §33 allocation
 * preview; TA2-CSM-04). Saving keeps a draft; "Save & submit" moves it to
 * review. Nothing is posted to stock or the catalog until approval.
 */
export function ImportCostFormDialog(props: ImportCostFormDialogProps) {
  if (!props.open) return null;
  return <FormBody {...props} />;
}

/* ─────────────────────────── Layout primitives ─────────────────────────── */

function SectionCard({
  step,
  total,
  icon: Icon,
  title,
  action,
  children,
  bodyClassName,
}: {
  step: number;
  total: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="min-w-0 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(total, locale)}
        </span>
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

function SummaryRow({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: "blue" | "strong" }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-[12px] text-[var(--am-text-secondary)]">{label}</dt>
      <dd
        dir="ltr"
        className={cn(
          "shrink-0 text-[12.5px] font-semibold tabular-nums text-[var(--am-text-primary)]",
          tone === "blue" && "text-[var(--am-blue-700)]",
          tone === "strong" && "font-extrabold",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
      {children}
    </kbd>
  );
}

function KindIcon({ kind, className }: { kind: ImportCostChargeKind; className?: string }) {
  const Icon = CHARGE_KIND_ICONS[kind];
  return (
    <span
      className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-white", className)}
      style={{ background: CHARGE_KIND_COLORS[kind] }}
      aria-hidden
    >
      <Icon className="size-3.5" />
    </span>
  );
}

/* ─────────────────────────────── Form body ─────────────────────────────── */

function FormBody({ editing, initialShipmentId, onClose, onSaved }: ImportCostFormDialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const costs = useImportCosts();
  const shipments = useImportShipments();
  const supplierList = useSuppliers();
  const items = useItems();
  const formRef = useRef<HTMLFormElement>(null);
  const latestFx = getLatestExchangeRate()?.egpPerUsd ?? 0;

  // New worksheets: one per shipment, never for a cancelled one.
  const taken = new Set(costs.map((c) => c.shipmentId));
  const candidates = shipments.filter((s) => s.status !== "cancelled" && !taken.has(s.id));

  const [current, setCurrent] = useState<ImportCostRecord | null>(editing);
  const [shipmentId, setShipmentIdState] = useState(() =>
    editing ? editing.shipmentId : candidates.some((s) => s.id === initialShipmentId) ? (initialShipmentId ?? "") : "",
  );
  const [draft, setDraftState] = useState<WorksheetDraft>(() => (editing ? draftFromRecord(editing, locale) : emptyDraft()));
  const [baseline, setBaseline] = useState(() => `${shipmentId}|${draftSignature(draft)}`);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState("");
  const dirty = `${shipmentId}|${draftSignature(draft)}` !== baseline;
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(IMPORT_COSTS_STORAGE_KEY, dirty, {
    recordId: current?.id ?? null,
  });

  function setDraft(fn: (d: WorksheetDraft) => WorksheetDraft) {
    setConfirmDiscard(false);
    setError("");
    setDraftState((d) => fn(d));
  }

  function setShipmentId(id: string) {
    setConfirmDiscard(false);
    setError("");
    setShipmentIdState(id);
    // Manual shares belong to the previous shipment's lines.
    setDraftState((d) => ({ ...d, manual: {} }));
  }

  const shipment = shipments.find((s) => s.id === shipmentId);
  const supplierOf = (id: string | undefined) => {
    const sup = supplierList.find((s) => s.id === id);
    return sup ? (locale === "ar" ? sup.nameAr || sup.nameEn : sup.nameEn || sup.nameAr) : (id ?? "");
  };

  /* ── live figures ── */
  const goods = shipmentGoodsValue(shipment);
  const totalUsd = Math.round(draft.charges.reduce((s, c) => s + chargeUsd(c), 0) * 100) / 100;
  const units = shipment?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const weightComplete = shipment ? shipment.lines.every((l) => l.weightKg > 0) : true;
  const live = shipment && totalUsd > 0 ? tryAllocation(shipment, draftAllocationInput(draft)) : { preview: null, error: null };
  const byKind = IMPORT_COST_CHARGE_KINDS.map((k) => ({
    kind: k,
    amount: draft.charges.filter((c) => c.kind === k).reduce((s, c) => s + chargeUsd(c), 0),
  })).filter((k) => k.amount > 0);
  const manualAllocated = (shipment?.lines ?? []).reduce((s, l) => s + (Number(draft.manual[l.itemId]) || 0), 0);
  const manualRemaining = Math.round((totalUsd - manualAllocated) * 100) / 100;

  const entered = draft.charges.filter((c) => c.amount.trim() !== "");
  const amountsValid = entered.every((c) => Number(c.amount) > 0);
  const fxValid = !entered.some(chargeFxMissing);
  const checks: { key: ImportCostsKey; ok: boolean }[] = [
    { key: "icx.form.check.shipment", ok: Boolean(shipment) },
    { key: "icx.form.check.charges", ok: totalUsd > 0 && amountsValid },
    { key: "icx.form.check.fx", ok: fxValid },
    { key: "icx.form.check.allocation", ok: Boolean(live.preview) },
  ];
  const canSave = Boolean(shipment) && amountsValid && fxValid;
  const canSubmit = checks.every((c) => c.ok);
  // FE-04: first missing check, worded as the action. Save needs the first
  // three (shipment, amounts, FX); Submit needs all four.
  const WHY: Record<string, ImportCostsKey> = {
    "icx.form.check.shipment": "icx.why.shipment",
    "icx.form.check.charges": "icx.why.charges",
    "icx.form.check.fx": "icx.why.fx",
    "icx.form.check.allocation": "icx.why.allocation",
  };
  const firstMissing = checks.find((c) => !c.ok);
  const submitBlockedReason = canSubmit || !firstMissing ? null : tic(locale, WHY[firstMissing.key]!);

  const topLines = live.preview
    ? [...live.preview.lines].sort((a, b) => b.shareTotal - a.shareTotal).slice(0, 3)
    : [];

  /* ── charge rows ── */
  function patch(key: string, next: Partial<ChargeDraft>) {
    setDraft((d) => ({ ...d, charges: d.charges.map((c) => (c.key === key ? { ...c, ...next } : c)) }));
  }

  function addCharge(kind?: ImportCostChargeKind) {
    setDraft((d) => {
      const used = new Set(d.charges.map((c) => c.kind));
      const k = kind ?? IMPORT_COST_CHARGE_KINDS.find((x) => !used.has(x)) ?? "other";
      const last = d.charges[d.charges.length - 1];
      // Reuse an untouched trailing row instead of stacking blanks.
      if (kind && last && !last.amount.trim() && !last.description.trim() && !last.reference.trim()) {
        return { ...d, charges: d.charges.map((c) => (c.key === last.key ? { ...c, kind: k } : c)) };
      }
      return { ...d, charges: [...d.charges, blankCharge(k)] };
    });
  }

  function splitByValue() {
    if (!shipment) return;
    const manual: Record<string, string> = {};
    let acc = 0;
    shipment.lines.forEach((l, i) => {
      const last = i === shipment.lines.length - 1;
      const share = last
        ? Math.round((totalUsd - acc) * 100) / 100
        : Math.round(((l.quantity * l.unitCost) / (goods || 1)) * totalUsd * 100) / 100;
      acc += share;
      manual[l.itemId] = String(share);
    });
    setDraft((d) => ({ ...d, manual }));
  }

  /* ── persistence ── */
  function loadLatest() {
    acknowledgeExternal();
    setError("");
    if (!current) return;
    const latest = getImportCostById(current.id);
    if (!latest || importCostStatus(latest) !== "draft") {
      toast.push(tic(locale, "icx.form.noLongerDraft"), "error");
      onClose();
      return;
    }
    const next = draftFromRecord(latest, locale);
    setCurrent(latest);
    setDraftState(next);
    setBaseline(`${latest.shipmentId}|${draftSignature(next)}`);
  }

  function requestClose(): boolean {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function persist(submit: boolean) {
    if (!shipment || !canSave || (submit && !canSubmit)) return;
    if (isStaleForSave()) {
      const msg = tic(locale, "icx.form.stale");
      setError(msg);
      toast.push(msg, "error", { persistent: true });
      return;
    }
    if (current) {
      const latest = getImportCostById(current.id);
      if (!latest || importCostStatus(latest) !== "draft") {
        const msg = tic(locale, "icx.form.noLongerDraft");
        setError(msg);
        toast.push(msg, "error");
        return;
      }
    }
    let saved: ImportCostRecord;
    try {
      saved = upsertImportCost(draftToValues(draft, shipment.id, shipment), { allowEmpty: true });
    } catch (e) {
      const msg = importCostsErrorMessage(locale, e);
      setError(msg);
      toast.push(msg, "error");
      return;
    }
    if (!submit) {
      toast.push(tic(locale, "icx.form.saved"), "success");
      onSaved?.(saved);
      onClose();
      return;
    }
    try {
      const sent = submitImportCostForReview(saved.id);
      toast.push(tic(locale, "icx.form.savedSubmitted"), "success");
      onSaved?.(sent);
      onClose();
    } catch (e) {
      // The draft is stored; only the review step failed.
      const next = draftFromRecord(saved, locale);
      setCurrent(saved);
      setDraftState(next);
      setBaseline(`${saved.shipmentId}|${draftSignature(next)}`);
      const msg = importCostsErrorMessage(locale, e);
      setError(msg);
      toast.push(msg, "error");
    }
  }

  /* ── options ── */
  const shipmentOptions = candidates.map((s) => {
    const supName = supplierOf(s.supplierId);
    return {
      id: s.id,
      label: s.number,
      secondary: `${supName} · ${s.container.containerNumber || "—"}`,
      keywords: `${s.number} ${supName} ${s.container.containerNumber} ${s.container.billOfLading}`,
    };
  });
  const chargeMethodOptions = [
    { id: "" as const, label: tic(locale, "icx.method.default") },
    ...IMPORT_COST_METHODS.filter((m) => m !== "manual").map((m) => ({ id: m, label: methodLabel(locale, m) })),
  ];
  const usedKinds = new Set(draft.charges.filter((c) => c.amount.trim() || c.description.trim()).map((c) => c.kind));
  const totalSections = draft.method === "manual" ? 4 : 3;

  /* ── footer ── */
  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tic(locale, "icx.form.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tic(locale, "icx.form.keepEditing")}
        </button>
        <button type="button" className="am-btn am-btn--danger am-focus-ring" onClick={onClose}>
          {tic(locale, "icx.form.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd>
        {tic(locale, "icx.form.shortcut")}
      </span>
      <p className="text-[12px] text-[var(--am-text-secondary)] lg:hidden">
        {tic(locale, "icx.d.kpi.charges")}:{" "}
        <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {formatUsd(totalUsd, locale)}
        </span>
      </p>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring justify-center" onClick={() => requestClose() && onClose()}>
          {tic(locale, "icx.cancel")}
        </button>
        <DisabledReason id="icx-submit-why" reason={submitBlockedReason} className="col-span-2 sm:col-span-1" />
        <button
          type="button"
          className="am-btn am-btn--secondary am-focus-ring justify-center"
          onClick={() => persist(false)}
          disabled={!canSave}
          aria-describedby={!canSave && submitBlockedReason ? "icx-submit-why" : undefined}
        >
          <Save className="size-4" aria-hidden />
          {tic(locale, "icx.form.saveDraft")}
        </button>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring col-span-2 justify-center"
          onClick={() => persist(true)}
          disabled={!canSubmit}
          aria-describedby={submitBlockedReason ? "icx-submit-why" : undefined}
        >
          <Send className="size-4 rtl:-scale-x-100" aria-hidden />
          {tic(locale, "icx.form.saveSubmit")}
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
      icon={current ? <FilePenLine className="size-[18px]" aria-hidden /> : <FileSpreadsheet className="size-5" aria-hidden />}
      title={tic(locale, current ? "icx.form.editTitle" : "icx.create.title")}
      subtitle={
        shipment ? (
          <span dir="auto">
            <span dir="ltr" className="font-bold text-white">
              {shipment.number}
            </span>
            {` · ${supplierOf(shipment.supplierId)}`}
          </span>
        ) : (
          tic(locale, "icx.create.subtitle")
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
          persist(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            persist(false);
          }
        }}
        className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]"
      >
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
          {externalUpdate ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]"
            >
              <span className="min-w-0 flex-1">{tic(locale, "icx.form.conflict")}</span>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={loadLatest}>
                {tic(locale, "icx.form.loadLatest")}
              </button>
            </div>
          ) : null}
          {current?.returnNote ? (
            <p className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-text-primary)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              <span>
                <span className="font-bold">{tic(locale, "icx.d.returnNote")}: </span>
                {current.returnNote}
              </span>
            </p>
          ) : null}

          {/* 1 · Shipment & default method (§33) */}
          <SectionCard step={1} total={totalSections} icon={Ship} title={tic(locale, "icx.form.sec.shipment")}>
            <div className="flex flex-col gap-3.5">
              {current ? null : candidates.length === 0 ? (
                <p className="flex items-start gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-3 text-[13px] text-[var(--am-text-secondary)]">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                  {tic(locale, "icx.create.noShipments")}
                </p>
              ) : (
                <label className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
                    {tic(locale, "icx.create.shipment")}
                    <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
                  </span>
                  <SearchableEntitySelect
                    className="w-full"
                    label={tic(locale, "icx.create.shipment")}
                    value={shipmentId}
                    onChange={setShipmentId}
                    options={shipmentOptions}
                    placeholder={tic(locale, "icx.create.selectShipment")}
                    searchPlaceholder={tic(locale, "icx.create.selectShipment")}
                  />
                </label>
              )}

              {shipment ? (
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { icon: Package, label: tic(locale, "icx.create.goods"), value: formatUsd(goods, locale, 0), ltr: true },
                      { icon: Hash, label: tic(locale, "icx.create.lines"), value: `${formatCount(shipment.lines.length, locale)} · ${formatCount(units, locale)} ${tic(locale, "icx.d.kpi.itemsFoot")}` },
                      {
                        icon: CalendarClock,
                        label: tic(locale, "icx.awaiting.eta"),
                        value: shipment.actualArrivalDate
                          ? formatIsoDate(shipment.actualArrivalDate, locale)
                          : shipment.expectedArrivalDate
                            ? formatIsoDate(shipment.expectedArrivalDate, locale)
                            : "—",
                      },
                      {
                        icon: Weight,
                        label: tic(locale, "icx.create.weight"),
                        value: tic(locale, weightComplete ? "icx.create.weightOk" : "icx.create.weightMissing"),
                        warn: !weightComplete,
                      },
                    ] as { icon: IconType; label: string; value: string; ltr?: boolean; warn?: boolean }[]
                  ).map(({ icon: Icon, label, value, ltr, warn }) => (
                    <div key={label} className="flex min-w-0 items-start gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 py-2">
                      <Icon className={cn("mt-0.5 size-3.5 shrink-0", warn ? "text-[var(--am-warning-600)]" : "text-[var(--am-blue-700)]")} aria-hidden />
                      <div className="min-w-0">
                        <dt className="truncate text-[11px] font-medium text-[var(--am-text-muted)]">{label}</dt>
                        <dd
                          className={cn("truncate text-[12.5px] font-bold text-[var(--am-text-primary)]", warn && "text-[var(--am-warning-600)]")}
                          dir={ltr ? "ltr" : undefined}
                        >
                          {value}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tic(locale, "icx.create.method")}</span>
                <div role="radiogroup" aria-label={tic(locale, "icx.create.method")} className="grid min-w-0 grid-cols-2 gap-2 md:grid-cols-4">
                  {IMPORT_COST_METHODS.map((m) => {
                    const Icon = METHOD_ICONS[m];
                    const selected = draft.method === m;
                    const blocked = m === "weight" && Boolean(shipment) && !weightComplete;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setDraft((d) => ({ ...d, method: m }))}
                        className={cn(
                          "am-focus-ring relative flex min-w-0 items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                          selected
                            ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex size-8 shrink-0 items-center justify-center rounded-full am-transition-colors",
                            selected ? "bg-[var(--am-blue-700)] text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                          )}
                        >
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 text-[12.5px] font-bold text-[var(--am-text-primary)]">{methodLabel(locale, m)}</span>
                        {blocked ? <AlertTriangle className="absolute end-2 top-2 size-3.5 text-[var(--am-warning-600)]" aria-hidden /> : null}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11.5px] text-[var(--am-text-muted)]">{tic(locale, `icx.method.hint.${draft.method}` as ImportCostsKey)}</p>
                {draft.method === "weight" && shipment && !weightComplete ? (
                  <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                    <CircleAlert className="size-3.5" aria-hidden />
                    {tic(locale, "icx.err.missing-weight")}
                  </p>
                ) : null}
              </div>
            </div>
          </SectionCard>

          {/* 2 · Charges (Annex 01 §6.3, TA2-CSM-04) */}
          <SectionCard
            step={2}
            total={totalSections}
            icon={Coins}
            title={tic(locale, "icx.form.sec.charges")}
            bodyClassName="@container/lines p-0"
            action={
              <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                {formatCount(entered.length, locale)}
              </span>
            }
          >
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
              <span className="me-1 text-[11px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.form.quickAdd")}</span>
              {IMPORT_COST_CHARGE_KINDS.filter((k) => !usedKinds.has(k)).map((k) => {
                const Icon = CHARGE_KIND_ICONS[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => addCharge(k)}
                    className="am-focus-ring inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-1 pe-2.5 text-[11.5px] font-semibold text-[var(--am-text-primary)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]"
                  >
                    <span className="inline-flex size-5 items-center justify-center rounded-full text-white" style={{ background: CHARGE_KIND_COLORS[k] }} aria-hidden>
                      <Icon className="size-3" />
                    </span>
                    {chargeKindLabel(locale, k)}
                  </button>
                );
              })}
            </div>

            <div
              className={cn(
                "hidden gap-2 border-b border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-2 text-[11px] font-bold text-[var(--am-text-secondary)] @[900px]/lines:grid",
                LINE_GRID_WIDE,
              )}
            >
              <span>{tic(locale, "icx.d.col.type")}</span>
              <span>{tic(locale, "icx.d.col.description")}</span>
              <span>{tic(locale, "icx.d.col.reference")}</span>
              <span>{tic(locale, "icx.d.col.amount")}</span>
              <span className="text-end">{tic(locale, "icx.d.col.fx")}</span>
              <span className="text-end">{tic(locale, "icx.d.col.usd")}</span>
              <span>{tic(locale, "icx.d.col.method")}</span>
              <span />
            </div>

            <ul className="divide-y divide-[var(--am-border-default)]">
              {draft.charges.map((c) => {
                const fxMissing = chargeFxMissing(c);
                const badAmount = c.amount.trim() !== "" && !(Number(c.amount) > 0);
                return (
                  <li key={c.key} className={cn("grid gap-x-2 gap-y-2.5 px-4 py-3 @[900px]/lines:items-center", LINE_GRID)}>
                    <label className={cn("col-span-6 min-w-0 @[480px]/lines:col-span-3 @[620px]/lines:col-span-4", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.type")}</span>
                      <span className="flex min-w-0 items-center gap-2">
                        <KindIcon kind={c.kind} className="size-8" />
                        <select
                          className={INPUT}
                          value={c.kind}
                          aria-label={tic(locale, "icx.d.col.type")}
                          onChange={(e) => patch(c.key, { kind: e.target.value as ImportCostChargeKind })}
                        >
                          {IMPORT_COST_CHARGE_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {chargeKindLabel(locale, k)}
                            </option>
                          ))}
                        </select>
                      </span>
                    </label>
                    <label className={cn("col-span-6 min-w-0 @[480px]/lines:col-span-3 @[620px]/lines:col-span-5", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.description")}</span>
                      <input
                        className={INPUT}
                        value={c.description}
                        placeholder={chargeKindLabel(locale, c.kind)}
                        aria-label={tic(locale, "icx.d.col.description")}
                        onChange={(e) => patch(c.key, { description: e.target.value })}
                      />
                    </label>
                    <label className={cn("col-span-3 min-w-0 @[480px]/lines:col-span-2 @[620px]/lines:col-span-3", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.reference")}</span>
                      <input
                        className={INPUT}
                        value={c.reference}
                        dir="ltr"
                        placeholder="INV-…"
                        aria-label={tic(locale, "icx.d.col.reference")}
                        onChange={(e) => patch(c.key, { reference: e.target.value })}
                      />
                    </label>
                    <div className={cn("col-span-3 min-w-0 @[480px]/lines:col-span-2 @[620px]/lines:col-span-3", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.amount")}</span>
                      <div className="flex min-w-0" dir="ltr">
                        <select
                          className={CURRENCY_SELECT}
                          value={c.currency}
                          aria-label={tic(locale, "icx.d.col.currency")}
                          onChange={(e) => {
                            const currency = e.target.value as ImportCostChargeCurrency;
                            patch(c.key, {
                              currency,
                              fxRate: currency === "EGP" && !c.fxRate && latestFx > 0 ? String(latestFx) : c.fxRate,
                            });
                          }}
                        >
                          <option value="USD">USD</option>
                          <option value="EGP">EGP</option>
                        </select>
                        <input
                          className={cn(AMOUNT_INPUT, badAmount && "border-[var(--am-danger-600)]")}
                          value={c.amount}
                          inputMode="decimal"
                          placeholder="0.00"
                          aria-label={tic(locale, "icx.d.col.amount")}
                          aria-invalid={badAmount || undefined}
                          onChange={(e) => patch(c.key, { amount: e.target.value })}
                        />
                      </div>
                    </div>
                    <label className={cn("col-span-3 min-w-0 @[480px]/lines:col-span-2 @[620px]/lines:col-span-2", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.fx")}</span>
                      <input
                        className={cn(INPUT, "px-2.5 text-end tabular-nums", fxMissing && "border-[var(--am-danger-600)]")}
                        value={c.currency === "EGP" ? c.fxRate : ""}
                        dir="ltr"
                        inputMode="decimal"
                        placeholder={c.currency === "EGP" ? (latestFx > 0 ? String(latestFx) : "0.00") : "—"}
                        disabled={c.currency !== "EGP"}
                        title={c.currency === "EGP" && latestFx > 0 ? `${tic(locale, "icx.d.fxHint")}: ${latestFx}` : undefined}
                        aria-label={tic(locale, "icx.d.col.fx")}
                        aria-invalid={fxMissing || undefined}
                        onChange={(e) => patch(c.key, { fxRate: e.target.value })}
                      />
                    </label>
                    <div className={cn("col-span-3 min-w-0 @[480px]/lines:col-span-2 @[620px]/lines:col-span-3", WIDE_ONE)}>
                      <span className={cn(LINE_LABEL, "text-end")}>{tic(locale, "icx.d.col.usd")}</span>
                      <span
                        className="block h-10 truncate rounded-[10px] bg-[var(--am-surface-page)] px-3 text-end text-[13px] font-bold leading-10 tabular-nums text-[var(--am-text-primary)] @[900px]/lines:bg-transparent @[900px]/lines:px-0"
                        dir="ltr"
                      >
                        {formatUsd(chargeUsd(c), locale)}
                      </span>
                    </div>
                    <label className={cn("col-span-5 min-w-0 @[480px]/lines:col-span-3 @[620px]/lines:col-span-3", WIDE_ONE)}>
                      <span className={LINE_LABEL}>{tic(locale, "icx.d.col.method")}</span>
                      <select
                        className={INPUT}
                        value={draft.method === "manual" ? "" : c.method}
                        disabled={draft.method === "manual"}
                        aria-label={tic(locale, "icx.d.col.method")}
                        onChange={(e) => patch(c.key, { method: e.target.value as ImportCostAllocationMethod | "" })}
                      >
                        {chargeMethodOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {draft.method === "manual" && o.id === "" ? methodLabel(locale, "manual") : o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className={cn("col-span-1 flex items-end justify-end", WIDE_ONE, "@[900px]/lines:items-center")}>
                      <button
                        type="button"
                        className="am-focus-ring inline-flex size-9 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)] disabled:opacity-35"
                        disabled={draft.charges.length <= 1}
                        onClick={() => setDraft((d) => ({ ...d, charges: d.charges.filter((x) => x.key !== c.key) }))}
                        aria-label={tic(locale, "icx.d.removeCharge")}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-4 py-2.5">
              <button
                type="button"
                className="am-focus-ring inline-flex items-center gap-1.5 rounded-[8px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] px-3 py-1.5 text-[12.5px] font-bold text-[var(--am-blue-700)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))]"
                onClick={() => addCharge()}
              >
                <Plus className="size-3.5" aria-hidden />
                {tic(locale, "icx.d.addCharge")}
              </button>
              <span className="text-[12.5px] font-bold text-[var(--am-text-secondary)]">
                {tic(locale, "icx.d.total")}:{" "}
                <span className="text-[14px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                  {formatUsd(totalUsd, locale)}
                </span>
              </span>
            </div>
          </SectionCard>

          {/* 3 · Manual split (§33 manual allocation) */}
          {draft.method === "manual" ? (
            <SectionCard
              step={3}
              total={totalSections}
              icon={Scale}
              title={tic(locale, "icx.form.sec.manual")}
              action={
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums",
                    Math.abs(manualRemaining) <= 0.01 && totalUsd > 0
                      ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                      : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                  )}
                >
                  {Math.abs(manualRemaining) <= 0.01 && totalUsd > 0 ? (
                    tic(locale, "icx.d.manualBalanced")
                  ) : (
                    <>
                      {tic(locale, "icx.d.manualRemaining")}: <span dir="ltr">{formatUsd(manualRemaining, locale)}</span>
                    </>
                  )}
                </span>
              }
            >
              {shipment ? (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] text-[var(--am-text-secondary)]">{tic(locale, "icx.d.manualHint")}</p>
                    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={splitByValue} disabled={totalUsd <= 0}>
                      <Sparkles className="size-3.5" aria-hidden />
                      {tic(locale, "icx.d.manualSplitEven")}
                    </button>
                  </div>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {shipment.lines.map((l) => {
                      const item = items.find((i) => i.id === l.itemId);
                      return (
                        <li key={l.itemId} className="flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                              {item?.itemCode ?? l.itemId}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                              {item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : null}
                              {item ? " · " : null}
                              <span dir="ltr">
                                {formatCount(l.quantity, locale)} × {formatUsd(l.unitCost, locale)}
                              </span>
                            </span>
                          </span>
                          <input
                            className={cn(INPUT, "h-9 w-28 shrink-0 px-2.5 text-end tabular-nums")}
                            dir="ltr"
                            inputMode="decimal"
                            value={draft.manual[l.itemId] ?? ""}
                            placeholder="0.00"
                            aria-label={`${tic(locale, "icx.form.sec.manual")} ${item?.itemCode ?? l.itemId}`}
                            onChange={(e) => setDraft((d) => ({ ...d, manual: { ...d.manual, [l.itemId]: e.target.value } }))}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <p className="text-[12.5px] text-[var(--am-text-muted)]">{tic(locale, "icx.create.selectShipment")}</p>
              )}
            </SectionCard>
          ) : null}

          {/* Notes */}
          <SectionCard step={totalSections} total={totalSections} icon={NotebookPen} title={tic(locale, "icx.form.sec.notes")}>
            <textarea
              className="am-focus-ring min-h-[72px] w-full resize-y rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]"
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              aria-label={tic(locale, "icx.form.sec.notes")}
            />
          </SectionCard>
        </div>

        {/* Live landed-cost preview */}
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative overflow-hidden bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3.5 text-white">
              <span className="pointer-events-none absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <p className="relative text-[11px] font-bold uppercase tracking-[0.04em] text-white/75">{tic(locale, "icx.d.kpi.landed")}</p>
              <p className="relative mt-0.5 truncate text-[22px] font-extrabold tabular-nums" dir="ltr">
                {formatUsd(goods + totalUsd, locale)}
              </p>
              <p className="relative mt-1.5 text-[11.5px] font-semibold text-white/85">
                {tic(locale, "icx.d.kpi.uplift")}:{" "}
                <span className="tabular-nums" dir="ltr">
                  {formatPct(upliftPct(totalUsd, goods), locale)}
                </span>
              </p>
            </div>
            <dl className="flex flex-col gap-1.5 px-4 py-3">
              <SummaryRow label={tic(locale, "icx.d.kpi.goods")} value={formatUsd(goods, locale)} />
              <SummaryRow label={tic(locale, "icx.d.kpi.charges")} value={formatUsd(totalUsd, locale)} tone="blue" />
              <SummaryRow label={tic(locale, "icx.form.perUnit")} value={units > 0 ? formatUsd(totalUsd / units, locale, 4) : "—"} />
              <div className="mt-1 border-t border-[var(--am-border-default)] pt-2">
                <SummaryRow label={tic(locale, "icx.d.kpi.landed")} value={formatUsd(goods + totalUsd, locale)} tone="strong" />
              </div>
            </dl>
            {byKind.length > 0 ? (
              <div className="border-t border-[var(--am-border-default)] px-4 py-3">
                <span className="flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  {byKind.map((k) => (
                    <span key={k.kind} className="h-full" style={{ width: `${(k.amount / totalUsd) * 100}%`, background: CHARGE_KIND_COLORS[k.kind] }} />
                  ))}
                </span>
                <ul className="mt-2 flex flex-col gap-1">
                  {byKind.map((k) => (
                    <li key={k.kind} className="flex items-center gap-2 text-[11.5px]">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: CHARGE_KIND_COLORS[k.kind] }} aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-[var(--am-text-secondary)]">{chargeKindLabel(locale, k.kind)}</span>
                      <span className="font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUsd(k.amount, locale, 0)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {live.error ? (
              <p className="flex items-start gap-2 border-t border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-4 py-2.5 text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {importCostsErrorMessage(locale, { code: live.error })}
              </p>
            ) : topLines.length > 0 ? (
              <div className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-3">
                <p className="text-[11px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.form.topLines")}</p>
                <ul className="mt-1.5 flex flex-col gap-1.5">
                  {topLines.map((l) => {
                    const item = items.find((i) => i.id === l.itemId);
                    return (
                      <li key={l.itemId} className="flex items-baseline justify-between gap-2 text-[11.5px]">
                        <span className="min-w-0 truncate font-semibold text-[var(--am-text-primary)]" dir="ltr">
                          {item?.itemCode ?? l.itemId}
                        </span>
                        <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatUsd(l.unitCost, locale)} → <span className="font-bold text-[var(--am-success-600)]">{formatUsd(l.allocatedUnitCost, locale)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
            <p className="text-[12px] font-bold text-[var(--am-text-primary)]">
              {canSubmit ? tic(locale, "icx.form.ready") : tic(locale, "icx.form.checklist")}
            </p>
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
                  <span className={c.ok ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]"}>{tic(locale, c.key)}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </ModalDialog>
  );
}
