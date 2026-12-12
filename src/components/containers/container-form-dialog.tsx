"use client";

"use no memo";

import { useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  CircleAlert,
  ClipboardList,
  Container as ContainerIcon,
  Download,
  NotebookPen,
  Package,
  Plus,
  Save,
  Ship,
  Trash2,
} from "lucide-react";

import {
  formatQty,
  formatUsd,
  INPUT,
  STAGE_COLORS,
  STAGE_ICONS,
  stageLabel,
  type IconType,
} from "@/components/containers/containers-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { useToast } from "@/components/ui/toast";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { containersErrorMessage, tcn } from "@/i18n/containers-hub";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatCount } from "@/lib/format";
import { INITIAL_STAGES, resolveShipmentStage, STAGE_STATUS } from "@/lib/import-shipment-stages";
import { looksLikeContainerNumber } from "@/lib/import-shipments-overview";
import {
  createImportShipment,
  getImportShipmentById,
  importShipmentToForm,
  updateImportShipment,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { ImportShipmentFormValues, ImportShipmentRecord, ImportShipmentStage } from "@/types/import-shipment";

const SHIPMENTS_STORAGE_KEY = "azzam-marine:import-shipments:v1";

type LineDraft = ImportShipmentFormValues["lines"][number] & { key: string };

interface Draft {
  supplierId: string;
  purchaseOrderId: string;
  stage: ImportShipmentStage;
  shipDate: string;
  expectedArrivalDate: string;
  actualArrivalDate: string;
  containerNumber: string;
  sealNumber: string;
  vesselName: string;
  billOfLading: string;
  shippingCompany: string;
  loadingPort: string;
  arrivalPort: string;
  documentNotes: string;
  lines: LineDraft[];
}

let lineSeq = 0;
function lineKey() {
  lineSeq += 1;
  return `ln-${lineSeq}`;
}

function blankLine(): LineDraft {
  return { key: lineKey(), itemId: "", quantity: "1", unitCost: "", weightKg: "" };
}

function emptyDraft(): Draft {
  return {
    supplierId: "",
    purchaseOrderId: "",
    stage: "at_factory",
    shipDate: todayIsoDate(),
    expectedArrivalDate: "",
    actualArrivalDate: "",
    containerNumber: "",
    sealNumber: "",
    vesselName: "",
    billOfLading: "",
    shippingCompany: "",
    loadingPort: "",
    arrivalPort: "",
    documentNotes: "",
    lines: [blankLine()],
  };
}

function draftFromRecord(r: ImportShipmentRecord): Draft {
  const f = importShipmentToForm(r);
  return {
    supplierId: f.supplierId,
    purchaseOrderId: f.purchaseOrderId,
    stage: resolveShipmentStage(r),
    shipDate: f.shipDate ?? "",
    expectedArrivalDate: f.expectedArrivalDate,
    actualArrivalDate: f.actualArrivalDate,
    containerNumber: f.containerNumber,
    sealNumber: f.sealNumber,
    vesselName: f.vesselName,
    billOfLading: f.billOfLading,
    shippingCompany: f.shippingCompany ?? "",
    loadingPort: f.loadingPort ?? "",
    arrivalPort: f.arrivalPort ?? "",
    documentNotes: f.documentNotes,
    lines: f.lines.length ? f.lines.map((l) => ({ ...l, key: lineKey() })) : [blankLine()],
  };
}

function stripKey(l: LineDraft): ImportShipmentFormValues["lines"][number] {
  return { itemId: l.itemId, quantity: l.quantity, unitCost: l.unitCost, weightKg: l.weightKg };
}

function signature(d: Draft): string {
  return JSON.stringify({ ...d, lines: d.lines.map(stripKey) });
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export interface ContainerFormDialogProps {
  open: boolean;
  /** Container to edit; null creates a new one. */
  editing: ImportShipmentRecord | null;
  onClose: () => void;
  onSaved?: (record: ImportShipmentRecord) => void;
}

/**
 * Add / edit a container (Annex 02 TA2-CSM-01 profile, TA2-CSM-03 contents,
 * Annex 01 §6.2 shipment tracking). New containers start in a pre-arrival
 * stage; later stages move from the record page so every change is logged.
 */
export function ContainerFormDialog(props: ContainerFormDialogProps) {
  if (!props.open) return null;
  return <FormBody {...props} />;
}

/* ─────────────────────────── Layout primitives ─────────────────────────── */

function SectionCard({
  step,
  icon: Icon,
  title,
  action,
  children,
}: {
  step: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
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
          {formatCount(step, locale)}/{formatCount(5, locale)}
        </span>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  warn,
  required,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  warn?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
      </span>
      {children}
      {warn ? (
        <span className="flex items-start gap-1 text-[11px] font-semibold text-[var(--am-warning-600)]">
          <AlertTriangle className="mt-px size-3 shrink-0" aria-hidden />
          {warn}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 text-[12px] text-[var(--am-text-secondary)]">{label}</dt>
      <dd dir="ltr" className={cn("shrink-0 text-[12.5px] font-semibold tabular-nums text-[var(--am-text-primary)]", strong && "text-[14px] font-extrabold")}>
        {value}
      </dd>
    </div>
  );
}

/* ─────────────────────────────── Form body ─────────────────────────────── */

function FormBody({ editing, onClose, onSaved }: ContainerFormDialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const items = useItems();
  const shipments = useImportShipments();
  const formRef = useRef<HTMLFormElement>(null);

  const [current, setCurrent] = useState<ImportShipmentRecord | null>(editing);
  const [draft, setDraftState] = useState<Draft>(() => (editing ? draftFromRecord(editing) : emptyDraft()));
  const [baseline, setBaseline] = useState(() => signature(draft));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const dirty = signature(draft) !== baseline;
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(SHIPMENTS_STORAGE_KEY, dirty, {
    recordId: current?.id ?? null,
  });

  const isEdit = Boolean(current);
  const linesLocked = Boolean(current?.stockPostedAt);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setConfirmDiscard(false);
    setError("");
    setDraftState((d) => ({ ...d, [key]: value }));
  }

  function patchLine(key: string, next: Partial<LineDraft>) {
    setConfirmDiscard(false);
    setError("");
    setDraftState((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...next } : l)) }));
  }

  /* ── options ── */
  const supplierOptions = suppliers
    .filter((s) => s.status !== "inactive" || s.id === draft.supplierId)
    .map((s) => ({
      id: s.id,
      label: locale === "ar" ? s.nameAr || s.nameEn : s.nameEn || s.nameAr,
      secondary: s.code,
      keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
    }));
  const supplierPos = orders.filter(
    (o) => o.supplierId === draft.supplierId && (o.status !== "cancelled" || o.id === draft.purchaseOrderId),
  );
  const poOptions = supplierPos.map((o) => {
    const ref = purchaseDocumentRef(o.id, o.number);
    return {
      id: o.id,
      label: ref?.number ?? o.number,
      secondary: `${o.currency} · ${formatCount(o.lines.length, locale)}`,
      keywords: `${ref?.number ?? ""} ${o.number} ${o.referenceNumber}`,
    };
  });
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const usedItems = new Set(draft.lines.map((l) => l.itemId).filter(Boolean));
  const itemOptionsFor = (current: string) =>
    items
      .filter((i) => (i.status === "active" && !usedItems.has(i.id)) || i.id === current)
      .map((i) => ({
        id: i.id,
        label: i.itemCode,
        secondary: locale === "ar" ? i.nameAr || i.nameEn : i.nameEn || i.nameAr,
        keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.barcode ?? ""}`,
      }));

  function loadPoLines() {
    const po = orders.find((o) => o.id === draft.purchaseOrderId);
    if (!po) return;
    const fx = po.currency === "EGP" ? po.exchangeRateEgpPerUsd || 0 : 1;
    const lines: LineDraft[] = po.lines
      .filter((l) => l.quantity - l.receivedQty > 0)
      .map((l) => {
        const unit = fx > 0 ? l.unitPrice / fx : 0;
        return {
          key: lineKey(),
          itemId: l.itemId,
          quantity: String(l.quantity - l.receivedQty),
          unitCost: unit ? String(Math.round(unit * 100) / 100) : "",
          weightKg: "",
        };
      });
    if (!lines.length) return;
    setDraftState((d) => ({ ...d, lines }));
    toast.push(tcn(locale, "cnt.toast.poLoaded"));
  }

  /* ── live figures ── */
  const validLines = draft.lines.filter((l) => l.itemId && Number(l.quantity) > 0);
  const units = validLines.reduce((s, l) => s + Number(l.quantity), 0);
  const goods = validLines.reduce((s, l) => s + Number(l.quantity) * (Number(l.unitCost) || 0), 0);
  const weight = validLines.reduce((s, l) => s + Number(l.quantity) * (Number(l.weightKg) || 0), 0);
  const transit =
    draft.shipDate && draft.expectedArrivalDate ? daysBetween(draft.shipDate, draft.expectedArrivalDate) : null;
  const datesOk =
    !(draft.shipDate && draft.expectedArrivalDate && draft.expectedArrivalDate < draft.shipDate) &&
    !(draft.shipDate && draft.actualArrivalDate && draft.actualArrivalDate < draft.shipDate);
  const normalizedNumber = draft.containerNumber.replace(/[\s-]/g, "").toUpperCase();
  const numberWarn = normalizedNumber && !looksLikeContainerNumber(normalizedNumber);
  const duplicate = normalizedNumber
    ? shipments.find(
        (s) =>
          s.id !== current?.id &&
          s.status !== "cancelled" &&
          s.container.containerNumber.replace(/[\s-]/g, "").toUpperCase() === normalizedNumber,
      )
    : undefined;

  const checks = [
    { key: "cnt.f.check.supplier" as const, ok: Boolean(draft.supplierId) },
    { key: "cnt.f.check.number" as const, ok: Boolean(normalizedNumber) },
    { key: "cnt.f.check.dates" as const, ok: datesOk },
    { key: "cnt.f.check.lines" as const, ok: validLines.length > 0 },
  ];
  const canSave = checks.every((c) => c.ok);

  /* ── persistence ── */
  function loadLatest() {
    acknowledgeExternal();
    setError("");
    if (!current) return;
    const latest = getImportShipmentById(current.id);
    if (!latest) {
      onClose();
      return;
    }
    const next = draftFromRecord(latest);
    setCurrent(latest);
    setDraftState(next);
    setBaseline(signature(next));
  }

  function requestClose(): boolean {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save() {
    setSubmitted(true);
    if (!canSave) return;
    if (isStaleForSave()) {
      setError(tcn(locale, "cnt.f.stale"));
      return;
    }
    const values: ImportShipmentFormValues = {
      supplierId: draft.supplierId,
      purchaseOrderId: draft.purchaseOrderId,
      status: current ? current.status : STAGE_STATUS[draft.stage],
      stage: current ? undefined : draft.stage,
      shipDate: draft.shipDate,
      expectedArrivalDate: draft.expectedArrivalDate,
      actualArrivalDate: draft.actualArrivalDate,
      containerNumber: normalizedNumber,
      sealNumber: draft.sealNumber.trim(),
      vesselName: draft.vesselName.trim(),
      billOfLading: draft.billOfLading.trim(),
      shippingCompany: draft.shippingCompany.trim(),
      loadingPort: draft.loadingPort.trim(),
      arrivalPort: draft.arrivalPort.trim(),
      documentNotes: draft.documentNotes.trim(),
      lines: draft.lines.map(stripKey),
    };
    try {
      const saved = current ? updateImportShipment(current.id, values) : createImportShipment(values);
      toast.push(tcn(locale, current ? "cnt.toast.updated" : "cnt.toast.created"));
      setBaseline(signature(draft));
      onSaved?.(saved);
      onClose();
    } catch (e) {
      setError(containersErrorMessage(locale, e));
    }
  }

  const invalid = (ok: boolean) => submitted && !ok;
  const stageOptions = isEdit ? [draft.stage] : INITIAL_STAGES;

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      variant="brand"
      size="2xl"
      title={tcn(locale, isEdit ? "cnt.f.titleEdit" : "cnt.f.titleNew")}
      subtitle={
        isEdit && current ? (
          <span dir="ltr">
            {current.number}
            {current.container.containerNumber ? ` · ${current.container.containerNumber}` : ""}
          </span>
        ) : (
          tcn(locale, "cnt.f.subtitleNew")
        )
      }
      icon={<ContainerIcon className="size-5" aria-hidden />}
      bodyClassName="bg-[var(--am-surface-page)]"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="hidden items-center gap-1.5 text-[11.5px] text-[var(--am-text-muted)] md:inline-flex">
            <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold">
              Ctrl
            </kbd>
            +
            <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold">
              Enter
            </kbd>
            {tcn(locale, "cnt.f.shortcut")}
          </span>
          <div className="ms-auto flex flex-wrap gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
              {tcn(locale, "cnt.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={submitted && !canSave}>
              <Save className="size-4" aria-hidden />
              {tcn(locale, isEdit ? "cnt.f.saveChanges" : "cnt.f.save")}
            </button>
          </div>
        </div>
      }
    >
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
        className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_17.5rem]"
      >
        <div className="flex min-w-0 flex-col gap-3">
          {confirmDiscard ? (
            <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              <span>
                <span className="font-bold">{tcn(locale, "cnt.f.discard")} </span>
                {tcn(locale, "cnt.f.discardBody")}
              </span>
            </div>
          ) : null}
          {externalUpdate ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]">
              <CircleAlert className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              <span className="flex-1">{tcn(locale, "cnt.f.stale")}</span>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={loadLatest}>
                {tcn(locale, "cnt.f.reload")}
              </button>
            </div>
          ) : null}
          {error ? (
            <div role="alert" className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {error}
            </div>
          ) : null}

          {/* 1 · Supplier & reference (TA2-CSM-01-03/04/05) */}
          <SectionCard step={1} icon={Building2} title={tcn(locale, "cnt.f.s.party")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tcn(locale, "cnt.f.supplier")} required>
                <EntitySelect
                  quickCreate="supplier"
                  value={draft.supplierId}
                  onChange={(id) => {
                    setConfirmDiscard(false);
                    setError("");
                    setDraftState((d) => ({ ...d, supplierId: id, purchaseOrderId: id === d.supplierId ? d.purchaseOrderId : "" }));
                  }}
                  options={supplierOptions}
                  label={tcn(locale, "cnt.f.supplier")}
                  placeholder={tcn(locale, "cnt.f.supplierPh")}
                  invalid={invalid(Boolean(draft.supplierId))}
                  disabled={linesLocked}
                  required
                />
              </Field>
              <Field label={tcn(locale, "cnt.f.po")} hint={draft.supplierId && poOptions.length === 0 ? tcn(locale, "cnt.f.poNone") : undefined}>
                <div className="flex min-w-0 gap-2">
                  <SearchableEntitySelect
                    value={draft.purchaseOrderId}
                    onChange={(id) => set("purchaseOrderId", id)}
                    options={poOptions}
                    label={tcn(locale, "cnt.f.po")}
                    placeholder={tcn(locale, "cnt.f.poPh")}
                    disabled={!draft.supplierId || linesLocked}
                    className="min-w-0 flex-1"
                  />
                  {draft.purchaseOrderId && !linesLocked ? (
                    <button
                      type="button"
                      className="am-btn am-btn--secondary am-focus-ring h-10 shrink-0"
                      onClick={loadPoLines}
                      title={tcn(locale, "cnt.f.fromPo")}
                    >
                      <Download className="size-4" aria-hidden />
                      <span className="hidden sm:inline">{tcn(locale, "cnt.f.fromPo")}</span>
                    </button>
                  ) : null}
                </div>
              </Field>
              <Field label={tcn(locale, "cnt.f.carrier")}>
                <input className={INPUT} value={draft.shippingCompany} onChange={(e) => set("shippingCompany", e.target.value)} placeholder="MSC, Maersk, CMA CGM…" />
              </Field>
              <Field label={tcn(locale, "cnt.f.bl")}>
                <input className={INPUT} dir="ltr" value={draft.billOfLading} onChange={(e) => set("billOfLading", e.target.value)} />
              </Field>
            </div>
          </SectionCard>

          {/* 2 · Container & route (TA2-CSM-01-02/06/07) */}
          <SectionCard step={2} icon={Ship} title={tcn(locale, "cnt.f.s.container")}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Field
                label={tcn(locale, "cnt.f.number")}
                required
                hint={tcn(locale, "cnt.f.numberHint")}
                warn={duplicate ? tcn(locale, "cnt.f.numberDup", { n: duplicate.number }) : numberWarn ? tcn(locale, "cnt.f.numberWarn") : undefined}
              >
                <input
                  className={cn(INPUT, "font-mono uppercase tracking-wide", invalid(Boolean(normalizedNumber)) && "border-[var(--am-danger-600)]")}
                  dir="ltr"
                  value={draft.containerNumber}
                  onChange={(e) => set("containerNumber", e.target.value.toUpperCase())}
                  placeholder="MSCU1234567"
                  maxLength={16}
                  aria-invalid={invalid(Boolean(normalizedNumber))}
                />
              </Field>
              <Field label={tcn(locale, "cnt.f.seal")}>
                <input className={cn(INPUT, "font-mono")} dir="ltr" value={draft.sealNumber} onChange={(e) => set("sealNumber", e.target.value)} />
              </Field>
              <Field label={tcn(locale, "cnt.f.vessel")}>
                <input className={INPUT} value={draft.vesselName} onChange={(e) => set("vesselName", e.target.value)} />
              </Field>
              <Field label={tcn(locale, "cnt.f.origin")}>
                <input className={INPUT} value={draft.loadingPort} onChange={(e) => set("loadingPort", e.target.value)} placeholder="Shanghai, Genoa…" />
              </Field>
              <Field label={tcn(locale, "cnt.f.destination")}>
                <input className={INPUT} value={draft.arrivalPort} onChange={(e) => set("arrivalPort", e.target.value)} placeholder="Alexandria, Port Said…" />
              </Field>
            </div>
          </SectionCard>

          {/* 3 · Schedule & stage (TA2-CSM-01-08/09/10/12, TA2-CSM-02) */}
          <SectionCard step={3} icon={CalendarClock} title={tcn(locale, "cnt.f.s.schedule")}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label={tcn(locale, "cnt.f.departure")}>
                <input type="date" className={INPUT} dir="ltr" value={draft.shipDate} onChange={(e) => set("shipDate", e.target.value)} />
              </Field>
              <Field
                label={tcn(locale, "cnt.f.eta")}
                warn={draft.shipDate && draft.expectedArrivalDate && draft.expectedArrivalDate < draft.shipDate ? tcn(locale, "cnt.err.eta-before-ship") : undefined}
              >
                <input
                  type="date"
                  className={INPUT}
                  dir="ltr"
                  value={draft.expectedArrivalDate}
                  min={draft.shipDate || undefined}
                  onChange={(e) => set("expectedArrivalDate", e.target.value)}
                />
              </Field>
              {isEdit ? (
                <Field
                  label={tcn(locale, "cnt.f.actual")}
                  warn={draft.shipDate && draft.actualArrivalDate && draft.actualArrivalDate < draft.shipDate ? tcn(locale, "cnt.err.arrival-before-ship") : undefined}
                >
                  <input
                    type="date"
                    className={INPUT}
                    dir="ltr"
                    value={draft.actualArrivalDate}
                    min={draft.shipDate || undefined}
                    max={todayIsoDate()}
                    onChange={(e) => set("actualArrivalDate", e.target.value)}
                  />
                </Field>
              ) : null}
            </div>
            <div className="mt-3">
              <p className="mb-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, isEdit ? "cnt.f.stageLocked" : "cnt.f.stage")}</p>
              <div role="radiogroup" aria-label={tcn(locale, "cnt.f.stage")} className="grid gap-2 sm:grid-cols-3">
                {stageOptions.map((s) => {
                  const Icon = STAGE_ICONS[s];
                  const selected = draft.stage === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={isEdit}
                      onClick={() => set("stage", s)}
                      className={cn(
                        "am-focus-ring flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-default",
                        selected
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: STAGE_COLORS[s] }} aria-hidden>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 text-[12.5px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, s)}</span>
                      {selected ? <Check className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden /> : null}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--am-text-muted)]">{tcn(locale, "cnt.f.stageHint")}</p>
            </div>
          </SectionCard>

          {/* 4 · Contents (TA2-CSM-03) */}
          <SectionCard
            step={4}
            icon={Package}
            title={tcn(locale, "cnt.f.s.contents")}
            action={
              !linesLocked ? (
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  onClick={() => setDraftState((d) => ({ ...d, lines: [...d.lines, blankLine()] }))}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {tcn(locale, "cnt.f.addLine")}
                </button>
              ) : null
            }
          >
            {linesLocked ? (
              <p className="mb-3 flex items-center gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-3 py-2 text-[12px] font-semibold text-[var(--am-text-secondary)]">
                <CircleAlert className="size-4 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
                {tcn(locale, "cnt.f.linesLocked")}
              </p>
            ) : null}
            {invalid(validLines.length > 0) ? (
              <p className="mb-3 text-[12px] font-semibold text-[var(--am-danger-600)]">{tcn(locale, "cnt.err.lines-required")}</p>
            ) : null}
            <div className="@container/lines">
              <div className="mb-1.5 hidden grid-cols-[minmax(0,2.2fr)_5.5rem_7rem_6.5rem_7rem_2.25rem] gap-2 px-1 text-[11px] font-bold text-[var(--am-text-secondary)] @[720px]/lines:grid">
                <span>{tcn(locale, "cnt.f.item")}</span>
                <span className="text-end">{tcn(locale, "cnt.f.qty")}</span>
                <span className="text-end">{tcn(locale, "cnt.f.price")}</span>
                <span className="text-end">{tcn(locale, "cnt.f.weight")}</span>
                <span className="text-end">{tcn(locale, "cnt.f.lineTotal")}</span>
                <span />
              </div>
              <ul className="flex flex-col gap-2">
                {draft.lines.map((l, idx) => {
                  const item = itemById.get(l.itemId);
                  const value = (Number(l.quantity) || 0) * (Number(l.unitCost) || 0);
                  return (
                    <li
                      key={l.key}
                      className="grid grid-cols-6 items-end gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2 @[720px]/lines:grid-cols-[minmax(0,2.2fr)_5.5rem_7rem_6.5rem_7rem_2.25rem] @[720px]/lines:border-0 @[720px]/lines:bg-transparent @[720px]/lines:p-0"
                    >
                      <label className="col-span-6 min-w-0 @[720px]/lines:col-span-1">
                        <span className="mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[720px]/lines:sr-only">
                          {tcn(locale, "cnt.f.item")} {formatCount(idx + 1, locale)}
                        </span>
                        <EntitySelect
                          quickCreate="item"
                          value={l.itemId}
                          onChange={(id) => patchLine(l.key, { itemId: id })}
                          options={itemOptionsFor(l.itemId)}
                          label={tcn(locale, "cnt.f.item")}
                          placeholder={tcn(locale, "cnt.f.itemPh")}
                          disabled={linesLocked}
                          scannable
                        />
                      </label>
                      <label className="col-span-2 min-w-0 @[720px]/lines:col-span-1">
                        <span className="mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[720px]/lines:sr-only">{tcn(locale, "cnt.f.qty")}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          className={cn(INPUT, "text-end tabular-nums")}
                          dir="ltr"
                          value={l.quantity}
                          disabled={linesLocked}
                          onChange={(e) => patchLine(l.key, { quantity: e.target.value })}
                        />
                      </label>
                      <label className="col-span-2 min-w-0 @[720px]/lines:col-span-1">
                        <span className="mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[720px]/lines:sr-only">{tcn(locale, "cnt.f.price")}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          className={cn(INPUT, "text-end tabular-nums")}
                          dir="ltr"
                          value={l.unitCost}
                          placeholder="0.00"
                          disabled={linesLocked}
                          onChange={(e) => patchLine(l.key, { unitCost: e.target.value })}
                        />
                      </label>
                      <label className="col-span-2 min-w-0 @[720px]/lines:col-span-1">
                        <span className="mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[720px]/lines:sr-only">{tcn(locale, "cnt.f.weight")}</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          inputMode="decimal"
                          className={cn(INPUT, "text-end tabular-nums")}
                          dir="ltr"
                          value={l.weightKg}
                          placeholder="0"
                          disabled={linesLocked}
                          onChange={(e) => patchLine(l.key, { weightKg: e.target.value })}
                        />
                      </label>
                      <div className="col-span-5 flex h-10 min-w-0 flex-col justify-center text-end @[720px]/lines:col-span-1">
                        <span className="truncate text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {formatUsd(value, locale, 2)}
                        </span>
                        {item ? <span className="truncate text-[10.5px] text-[var(--am-text-muted)]">{item.unitOfMeasure}</span> : null}
                      </div>
                      <div className="col-span-1 flex h-10 items-center justify-end">
                        {!linesLocked ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftState((d) => ({ ...d, lines: d.lines.length > 1 ? d.lines.filter((x) => x.key !== l.key) : [blankLine()] }))
                            }
                            aria-label={tcn(locale, "cnt.f.removeLine")}
                            title={tcn(locale, "cnt.f.removeLine")}
                            className="am-focus-ring inline-flex size-9 items-center justify-center rounded-[8px] text-[var(--am-text-muted)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,transparent)] hover:text-[var(--am-danger-600)]"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </SectionCard>

          {/* 5 · Notes & documents (TA2-CSM-01-13/14) */}
          <SectionCard step={5} icon={NotebookPen} title={tcn(locale, "cnt.f.s.notes")}>
            <Field label={tcn(locale, "cnt.f.notes")}>
              <textarea
                className={cn(INPUT, "h-auto min-h-[84px] resize-y py-2")}
                value={draft.documentNotes}
                onChange={(e) => set("documentNotes", e.target.value)}
                placeholder={tcn(locale, "cnt.f.notesPh")}
              />
            </Field>
          </SectionCard>
        </div>

        {/* Live summary */}
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <section className="overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
            <header className="flex items-center gap-2 bg-[var(--am-navy-900)] px-4 py-2.5 text-white">
              <ClipboardList className="size-4" aria-hidden />
              <h3 className="text-[13px] font-bold">{tcn(locale, "cnt.f.summary")}</h3>
            </header>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-white" style={{ background: STAGE_COLORS[draft.stage] }} aria-hidden>
                  {(() => {
                    const Icon = STAGE_ICONS[draft.stage];
                    return <Icon className="size-5" />;
                  })()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-mono text-[14px] font-extrabold text-[var(--am-text-primary)]" dir="ltr">
                    {normalizedNumber || "—"}
                  </p>
                  <p className="truncate text-[11.5px] text-[var(--am-text-secondary)]">{stageLabel(locale, draft.stage)}</p>
                </div>
              </div>
              {draft.loadingPort || draft.arrivalPort ? (
                <p className="flex items-center gap-1.5 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--am-text-primary)]">
                  <span className="truncate">{draft.loadingPort || "—"}</span>
                  <Ship className="size-3.5 shrink-0 text-[var(--am-blue-700)] rtl:-scale-x-100" aria-hidden />
                  <span className="truncate">{draft.arrivalPort || "—"}</span>
                </p>
              ) : null}
              <dl className="flex flex-col gap-2 border-t border-[var(--am-border-default)] pt-3">
                <SummaryRow label={tcn(locale, "cnt.f.sum.lines")} value={formatCount(validLines.length, locale)} />
                <SummaryRow label={tcn(locale, "cnt.f.sum.units")} value={formatQty(units, locale, 2)} />
                <SummaryRow label={tcn(locale, "cnt.f.sum.weight")} value={`${formatQty(weight, locale, 1)} kg`} />
                <SummaryRow
                  label={tcn(locale, "cnt.f.sum.transit")}
                  value={transit != null && transit >= 0 ? `${formatCount(transit, locale)} ${tcn(locale, "cnt.f.sum.days")}` : "—"}
                />
                <div className="border-t border-dashed border-[var(--am-border-default)] pt-2">
                  <SummaryRow label={tcn(locale, "cnt.f.sum.goods")} value={formatUsd(goods, locale, 2)} strong />
                </div>
              </dl>
            </div>
          </section>
          <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-4 shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
            <h3 className="mb-2 text-[12px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.f.checks")}</h3>
            <ul className="flex flex-col gap-1.5">
              {checks.map((c) => (
                <li key={c.key} className="flex items-center gap-2 text-[12px]">
                  <span
                    className={cn(
                      "inline-flex size-4.5 shrink-0 items-center justify-center rounded-full",
                      c.ok ? "bg-[var(--am-success-600)] text-white" : "border border-[var(--am-border-default)] bg-[var(--am-surface-page)]",
                    )}
                    aria-hidden
                  >
                    {c.ok ? <Check className="size-3" /> : null}
                  </span>
                  <span className={c.ok ? "font-semibold text-[var(--am-text-primary)]" : "text-[var(--am-text-secondary)]"}>{tcn(locale, c.key)}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </form>
    </ModalDialog>
  );
}
