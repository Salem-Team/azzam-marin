"use client";

"use no memo";

import { useRef, useState, type ReactNode } from "react";
import {
  Anchor,
  ArrowRight,
  CalendarClock,
  Check,
  CircleAlert,
  ClipboardList,
  Container,
  FilePenLine,
  Info,
  Lock,
  MapPin,
  NotebookPen,
  Package,
  PackagePlus,
  Plus,
  Save,
  Ship,
  Trash2,
  Weight,
} from "lucide-react";

import {
  STAGE_COLORS,
  STAGE_ICONS,
  stageLabel,
  supplierName,
  type IconType,
} from "@/components/import-shipments/shipments-shared";
import { formatUsd } from "@/components/import-costs/import-costs-shared";
import { EntitySelect } from "@/components/forms/entity-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import { useStaleFormGuard } from "@/hooks/use-stale-form-guard";
import { importShipmentErrorMessage, tis } from "@/i18n/import-shipments";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount } from "@/lib/format";
import { INITIAL_STAGES } from "@/lib/import-shipment-stages";
import { looksLikeContainerNumber } from "@/lib/import-shipments-overview";
import {
  createImportShipment,
  getImportShipmentById,
  IMPORT_SHIPMENTS_STORAGE_KEY,
  updateImportShipment,
} from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { outstandingQty, usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  ImportShipmentFormValues,
  ImportShipmentRecord,
  ImportShipmentStage,
} from "@/types/import-shipment";

const INPUT =
  "am-focus-ring h-10 w-full min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)] disabled:cursor-not-allowed disabled:bg-[var(--am-surface-page)] disabled:text-[var(--am-text-muted)]";
const INPUT_INVALID = "border-[var(--am-danger-600)] hover:border-[var(--am-danger-600)]";

// Container-driven line grid: the dialog width decides when a line fits on one row.
const LINE_GRID_WIDE =
  "@[860px]/lines:grid-cols-[minmax(0,2.4fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1fr)_2.25rem]";
const LINE_GRID = "grid-cols-6 " + LINE_GRID_WIDE;
const LINE_LABEL = "mb-1 block text-[11px] font-bold text-[var(--am-text-secondary)] @[860px]/lines:sr-only";

interface LineDraft {
  key: string;
  itemId: string;
  quantity: string;
  unitCost: string;
  weightKg: string;
}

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
  return { key: lineKey(), itemId: "", quantity: "", unitCost: "", weightKg: "" };
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function draftFromRecord(s: ImportShipmentRecord): Draft {
  return {
    supplierId: s.supplierId,
    purchaseOrderId: s.purchaseOrderId ?? "",
    stage: s.stage ?? "at_factory",
    shipDate: s.shipDate,
    expectedArrivalDate: s.expectedArrivalDate,
    actualArrivalDate: s.actualArrivalDate,
    containerNumber: s.container.containerNumber,
    sealNumber: s.container.sealNumber,
    vesselName: s.container.vesselName,
    billOfLading: s.container.billOfLading,
    shippingCompany: s.container.shippingCompany,
    loadingPort: s.container.loadingPort,
    arrivalPort: s.container.arrivalPort,
    documentNotes: s.documentNotes,
    lines: s.lines.map((l) => ({
      key: lineKey(),
      itemId: l.itemId,
      quantity: String(l.quantity),
      unitCost: String(l.unitCost),
      weightKg: l.weightKg ? String(l.weightKg) : "",
    })),
  };
}

function emptyDraft(initial?: { supplierId?: string; purchaseOrderId?: string }): Draft {
  const today = todayIsoDate();
  return {
    supplierId: initial?.supplierId ?? "",
    purchaseOrderId: initial?.purchaseOrderId ?? "",
    stage: "at_factory",
    shipDate: today,
    expectedArrivalDate: addDays(today, 30),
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

function signature(d: Draft): string {
  return JSON.stringify({ ...d, lines: d.lines.map((l) => [l.itemId, l.quantity, l.unitCost, l.weightKg]) });
}

function toValues(d: Draft, editing: ImportShipmentRecord | null): ImportShipmentFormValues {
  return {
    supplierId: d.supplierId,
    purchaseOrderId: d.purchaseOrderId,
    status: editing ? editing.status : "draft",
    stage: editing ? undefined : d.stage,
    shipDate: d.shipDate,
    expectedArrivalDate: d.expectedArrivalDate,
    actualArrivalDate: d.actualArrivalDate,
    containerNumber: d.containerNumber.trim().toUpperCase(),
    sealNumber: d.sealNumber,
    vesselName: d.vesselName,
    billOfLading: d.billOfLading,
    shippingCompany: d.shippingCompany,
    loadingPort: d.loadingPort,
    arrivalPort: d.arrivalPort,
    documentNotes: d.documentNotes,
    lines: d.lines
      .filter((l) => l.itemId)
      .map((l) => ({ itemId: l.itemId, quantity: l.quantity, unitCost: l.unitCost || "0", weightKg: l.weightKg || "0" })),
  };
}

export interface ShipmentFormDialogProps {
  open: boolean;
  /** Shipment to edit; null creates a new one. */
  editing: ImportShipmentRecord | null;
  /** Prefill for a new shipment (e.g. from a purchase order). */
  initial?: { supplierId?: string; purchaseOrderId?: string };
  onClose: () => void;
  onSaved?: (record: ImportShipmentRecord, created: boolean) => void;
}

/**
 * Add / edit an import shipment (Annex 01 §6.2; Annex 02 TA2-CSM-01 profile,
 * TA2-CSM-03 contents). Stage moves after creation happen on the record page
 * so every move lands in the tracking history (TA2-CSM-02-02).
 */
export function ShipmentFormDialog(props: ShipmentFormDialogProps) {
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

function Field({
  label,
  required,
  optional,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const { locale } = useLocale();
  return (
    <label className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span className="flex items-baseline gap-1 text-[12px] font-semibold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="text-[var(--am-danger-600)]">*</span> : null}
        {optional ? <span className="text-[10.5px] font-medium text-[var(--am-text-muted)]">({tis(locale, "shp.form.optional")})</span> : null}
      </span>
      {children}
      {error ? (
        <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {error}
        </span>
      ) : hint ? (
        <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span>
      ) : null}
    </label>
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

/* ─────────────────────────────── Form body ─────────────────────────────── */

function FormBody({ editing, initial, onClose, onSaved }: ShipmentFormDialogProps) {
  const { locale } = useLocale();
  const toast = useToast();
  const persona = useDemoPersona();
  const supplierList = useSuppliers();
  const orders = usePurchaseOrders();
  const items = useItems();
  const formRef = useRef<HTMLFormElement>(null);
  const canSeeCost = canViewCostClass("item_cost", persona);

  const [current, setCurrent] = useState<ImportShipmentRecord | null>(editing);
  const [draft, setDraftState] = useState<Draft>(() => (editing ? draftFromRecord(editing) : emptyDraft(initial)));
  const [baseline, setBaseline] = useState(() => signature(draft));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const dirty = signature(draft) !== baseline;
  const { externalUpdate, acknowledgeExternal, isStaleForSave } = useStaleFormGuard(IMPORT_SHIPMENTS_STORAGE_KEY, dirty, {
    recordId: current?.id ?? null,
  });

  const linesLocked = Boolean(current?.stockPostedAt);

  function setDraft(fn: (d: Draft) => Draft) {
    setConfirmDiscard(false);
    setError("");
    setDraftState((d) => fn(d));
  }
  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  /* ── lookups ── */
  const supplier = supplierList.find((s) => s.id === draft.supplierId);
  const po = orders.find((o) => o.id === draft.purchaseOrderId);
  const itemById = new Map(items.map((i) => [i.id, i] as const));

  const supplierOptions = supplierList
    .filter((s) => s.status === "active" || s.id === draft.supplierId)
    .map((s) => ({
      id: s.id,
      label: supplierName(locale, s),
      secondary: s.code,
      keywords: `${s.nameEn} ${s.nameAr} ${s.code}`,
    }));
  const poOptions = [
    { id: "", label: tis(locale, "shp.form.poNone") },
    ...orders
      .filter((o) => o.supplierId === draft.supplierId && (o.status !== "cancelled" || o.id === draft.purchaseOrderId))
      .map((o) => {
        const ref = purchaseDocumentRef(o.id, o.number);
        return {
          id: o.id,
          label: ref?.number ?? o.number,
          secondary: `${o.currency} · ${o.orderDate}`,
          keywords: `${ref?.number ?? ""} ${o.number} ${o.referenceNumber ?? ""}`,
        };
      }),
  ];
  const itemOptions = items
    .filter((i) => i.status === "active" || draft.lines.some((l) => l.itemId === i.id))
    .map((i) => ({
      id: i.id,
      label: i.itemCode,
      secondary: locale === "ar" ? i.nameAr || i.nameEn : i.nameEn || i.nameAr,
      keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.partNumber ?? ""} ${i.oemNumber ?? ""} ${i.barcode ?? ""}`,
    }));

  /* ── live figures ── */
  const parsed = draft.lines.map((l) => ({
    ...l,
    qty: Number(l.quantity) || 0,
    cost: Number(l.unitCost) || 0,
    weight: Number(l.weightKg) || 0,
  }));
  const valid = parsed.filter((l) => l.itemId && l.qty > 0);
  const goods = valid.reduce((s, l) => s + l.qty * l.cost, 0);
  const units = valid.reduce((s, l) => s + l.qty, 0);
  const weight = valid.reduce((s, l) => s + l.qty * l.weight, 0);
  const dupItems = new Set(
    draft.lines.map((l) => l.itemId).filter((id, i, arr) => id && arr.indexOf(id) !== i),
  );
  const etaError = draft.shipDate && draft.expectedArrivalDate && draft.expectedArrivalDate < draft.shipDate;
  const actualError = draft.shipDate && draft.actualArrivalDate && draft.actualArrivalDate < draft.shipDate;
  const transit =
    draft.shipDate && (draft.actualArrivalDate || draft.expectedArrivalDate)
      ? Math.round(
          (Date.parse(draft.actualArrivalDate || draft.expectedArrivalDate) - Date.parse(draft.shipDate)) / 86_400_000,
        )
      : null;
  const containerWarn = draft.containerNumber.trim() !== "" && !looksLikeContainerNumber(draft.containerNumber);

  const checks = [
    { key: "shp.form.check.supplier" as const, ok: Boolean(supplier), required: true },
    { key: "shp.form.check.lines" as const, ok: valid.length > 0 && dupItems.size === 0, required: true },
    { key: "shp.form.check.dates" as const, ok: !etaError && !actualError, required: true },
    { key: "shp.form.check.container" as const, ok: draft.containerNumber.trim() !== "", required: false },
  ];
  const canSave = checks.every((c) => !c.required || c.ok);

  /* ── lines ── */
  function patchLine(key: string, next: Partial<LineDraft>) {
    setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...next } : l)) }));
  }

  function pickItem(key: string, itemId: string) {
    const item = itemById.get(itemId);
    const poLine = po?.lines.find((pl) => pl.itemId === itemId);
    setDraft((d) => ({
      ...d,
      lines: d.lines.map((l) => {
        if (l.key !== key) return l;
        const unitCost =
          l.unitCost.trim() !== ""
            ? l.unitCost
            : poLine && po?.currency === "USD"
              ? String(poLine.unitPrice)
              : item?.costUsd
                ? String(item.costUsd)
                : "";
        const quantity = l.quantity.trim() !== "" ? l.quantity : poLine ? String(Math.max(1, outstandingQty(poLine))) : "1";
        return { ...l, itemId, unitCost, quantity };
      }),
    }));
  }

  function loadFromPo() {
    if (!po) return;
    const outstanding = po.lines.filter((pl) => outstandingQty(pl) > 0);
    if (outstanding.length === 0) {
      toast.push(tis(locale, "shp.form.poNothing"), "error");
      return;
    }
    setDraft((d) => ({
      ...d,
      lines: outstanding.map((pl) => ({
        key: lineKey(),
        itemId: pl.itemId,
        quantity: String(outstandingQty(pl)),
        unitCost: po.currency === "USD" ? String(pl.unitPrice) : String(itemById.get(pl.itemId)?.costUsd ?? ""),
        weightKg: "",
      })),
    }));
    toast.push(tis(locale, "shp.form.loadedPo", { n: formatCount(outstanding.length, locale) }));
  }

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

  function persist() {
    setTried(true);
    if (!canSave) return;
    if (isStaleForSave()) {
      const msg = tis(locale, "shp.form.stale");
      setError(msg);
      toast.push(msg, "error", { persistent: true });
      return;
    }
    try {
      if (current) {
        const saved = updateImportShipment(current.id, toValues(draft, current));
        toast.push(tis(locale, "shp.form.saved"), "success");
        onSaved?.(saved, false);
      } else {
        const saved = createImportShipment(toValues(draft, null));
        toast.push(tis(locale, "shp.form.created", { n: saved.number }), "success");
        onSaved?.(saved, true);
      }
      onClose();
    } catch (e) {
      const msg = importShipmentErrorMessage(locale, e);
      setError(msg);
      toast.push(msg, "error");
    }
  }

  const TOTAL = 5;

  /* ── footer ── */
  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tis(locale, "shp.form.discardTitle")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tis(locale, "shp.form.keepEditing")}
        </button>
        <button type="button" className="am-btn am-btn--danger am-focus-ring" onClick={onClose}>
          {tis(locale, "shp.form.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd>
        {tis(locale, "shp.form.shortcut")}
      </span>
      <p className="text-[12px] text-[var(--am-text-secondary)] lg:hidden">
        {tis(locale, "shp.form.units")}:{" "}
        <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {formatCount(units, locale)}
        </span>
      </p>
      <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring justify-center" onClick={() => requestClose() && onClose()}>
          {tis(locale, "shp.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring justify-center" onClick={persist} disabled={tried && !canSave}>
          <Save className="size-4" aria-hidden />
          {tis(locale, current ? "shp.form.saveChanges" : "shp.form.save")}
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
      icon={current ? <FilePenLine className="size-[18px]" aria-hidden /> : <Ship className="size-5" aria-hidden />}
      title={tis(locale, current ? "shp.form.editTitle" : "shp.form.createTitle")}
      subtitle={
        current ? (
          <span dir="auto">
            <span dir="ltr" className="font-bold text-white">
              {current.number}
            </span>
            {supplier ? ` · ${supplierName(locale, supplier)}` : ""}
          </span>
        ) : (
          tis(locale, "shp.form.createSubtitle")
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
          persist();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            persist();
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
              <span className="min-w-0 flex-1">{tis(locale, "shp.form.conflict")}</span>
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={loadLatest}>
                {tis(locale, "shp.form.loadLatest")}
              </button>
            </div>
          ) : null}

          {/* 1 · Supplier & PO (TA2-CSM-01-03/04) */}
          <SectionCard step={1} total={TOTAL} icon={ClipboardList} title={tis(locale, "shp.form.sec.source")}>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field
                label={tis(locale, "shp.form.supplier")}
                required
                error={tried && !supplier ? tis(locale, "shp.err.unknown-supplier") : undefined}
              >
                <EntitySelect
                  quickCreate="supplier"
                  className="w-full"
                  label={tis(locale, "shp.form.supplier")}
                  value={draft.supplierId}
                  onChange={(supplierId) => setDraft((d) => ({ ...d, supplierId, purchaseOrderId: "" }))}
                  options={supplierOptions}
                  placeholder="—"
                  searchPlaceholder={tis(locale, "shp.form.supplier")}
                  disabled={linesLocked}
                />
              </Field>
              <Field
                label={tis(locale, "shp.form.po")}
                optional
                hint={draft.purchaseOrderId ? tis(locale, "shp.form.poHint") : tis(locale, "shp.form.directHint")}
              >
                <SearchableEntitySelect
                  className="w-full"
                  label={tis(locale, "shp.form.po")}
                  value={draft.purchaseOrderId}
                  onChange={(purchaseOrderId) => set("purchaseOrderId", purchaseOrderId)}
                  options={poOptions}
                  placeholder={tis(locale, "shp.form.poNone")}
                  searchPlaceholder={tis(locale, "shp.form.po")}
                  disabled={!draft.supplierId || linesLocked}
                />
              </Field>
            </div>
            {po && !linesLocked ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))] px-3 py-2">
                <Info className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
                <span className="min-w-0 flex-1 text-[12px] text-[var(--am-text-secondary)]">
                  <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {po.number}
                  </span>{" "}
                  · {formatCount(po.lines.filter((l) => outstandingQty(l) > 0).length, locale)} / {formatCount(po.lines.length, locale)}
                </span>
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={loadFromPo}>
                  <PackagePlus className="size-3.5" aria-hidden />
                  {tis(locale, "shp.form.loadPo")}
                </button>
              </div>
            ) : null}
          </SectionCard>

          {/* 2 · Container & carrier (§6.2 container no., shipping company, ports) */}
          <SectionCard step={2} total={TOTAL} icon={Container} title={tis(locale, "shp.form.sec.container")}>
            <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              <Field
                label={tis(locale, "shp.form.container")}
                hint={containerWarn ? undefined : tis(locale, "shp.form.containerHint")}
                className="sm:col-span-2 xl:col-span-1"
              >
                <input
                  className={cn(INPUT, "font-mono uppercase tracking-wide", containerWarn && "border-[var(--am-warning-600)]")}
                  dir="ltr"
                  value={draft.containerNumber}
                  onChange={(e) => set("containerNumber", e.target.value.toUpperCase())}
                  placeholder="MSCU1234567"
                  maxLength={15}
                  autoComplete="off"
                />
                {containerWarn ? (
                  <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-warning-600)]">
                    <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                    {tis(locale, "shp.form.containerFormat")}
                  </span>
                ) : null}
              </Field>
              <Field label={tis(locale, "shp.form.seal")} optional>
                <input className={cn(INPUT, "font-mono")} dir="ltr" value={draft.sealNumber} onChange={(e) => set("sealNumber", e.target.value)} autoComplete="off" />
              </Field>
              <Field label={tis(locale, "shp.form.bl")} optional>
                <input className={cn(INPUT, "font-mono")} dir="ltr" value={draft.billOfLading} onChange={(e) => set("billOfLading", e.target.value)} autoComplete="off" />
              </Field>
              <Field label={tis(locale, "shp.form.carrier")}>
                <input className={INPUT} dir="auto" value={draft.shippingCompany} onChange={(e) => set("shippingCompany", e.target.value)} placeholder="Maersk, MSC, CMA CGM…" />
              </Field>
              <Field label={tis(locale, "shp.form.vessel")} optional>
                <input className={INPUT} dir="auto" value={draft.vesselName} onChange={(e) => set("vesselName", e.target.value)} />
              </Field>
              <div className="hidden xl:block" aria-hidden />
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 sm:col-span-2 xl:col-span-3">
                <Field label={tis(locale, "shp.form.loadingPort")}>
                  <input className={INPUT} dir="auto" value={draft.loadingPort} onChange={(e) => set("loadingPort", e.target.value)} placeholder="Shanghai" />
                </Field>
                <span className="mb-2.5 inline-flex size-6 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                  <ArrowRight className="size-3.5 rtl:rotate-180" />
                </span>
                <Field label={tis(locale, "shp.form.arrivalPort")}>
                  <input className={INPUT} dir="auto" value={draft.arrivalPort} onChange={(e) => set("arrivalPort", e.target.value)} placeholder="Alexandria" />
                </Field>
              </div>
            </div>
          </SectionCard>

          {/* 3 · Schedule & tracking (§6.2 dates + status; TA2-CSM-02) */}
          <SectionCard step={3} total={TOTAL} icon={CalendarClock} title={tis(locale, "shp.form.sec.schedule")}>
            <div className="flex flex-col gap-4">
              <div className={cn("grid gap-3.5 sm:grid-cols-2", current ? "lg:grid-cols-3" : "")}>
                <Field label={tis(locale, "shp.form.shipDate")}>
                  <input type="date" className={INPUT} dir="ltr" value={draft.shipDate} onChange={(e) => set("shipDate", e.target.value)} />
                </Field>
                <Field
                  label={tis(locale, "shp.form.eta")}
                  error={etaError ? tis(locale, "shp.err.eta-before-ship") : undefined}
                  hint={
                    transit != null && transit >= 0 && !draft.actualArrivalDate
                      ? `${tis(locale, "shp.form.transit")}: ${formatCount(transit, locale)} ${tis(locale, "shp.form.days")}`
                      : undefined
                  }
                >
                  <input
                    type="date"
                    className={cn(INPUT, etaError && INPUT_INVALID)}
                    dir="ltr"
                    value={draft.expectedArrivalDate}
                    min={draft.shipDate || undefined}
                    onChange={(e) => set("expectedArrivalDate", e.target.value)}
                  />
                </Field>
                {current ? (
                  <Field label={tis(locale, "shp.form.actual")} optional error={actualError ? tis(locale, "shp.err.arrival-before-ship") : undefined}>
                    <input
                      type="date"
                      className={cn(INPUT, actualError && INPUT_INVALID)}
                      dir="ltr"
                      value={draft.actualArrivalDate}
                      min={draft.shipDate || undefined}
                      onChange={(e) => set("actualArrivalDate", e.target.value)}
                    />
                  </Field>
                ) : null}
              </div>

              {current ? (
                <p className="flex items-start gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
                  <Lock className="mt-0.5 size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
                  {tis(locale, "shp.form.stageLocked")}
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tis(locale, "shp.form.initialStage")}</span>
                  <div role="radiogroup" aria-label={tis(locale, "shp.form.initialStage")} className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
                    {INITIAL_STAGES.map((stage) => {
                      const Icon = STAGE_ICONS[stage];
                      const selected = draft.stage === stage;
                      return (
                        <button
                          key={stage}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => set("stage", stage)}
                          className={cn(
                            "am-focus-ring flex min-w-0 items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors",
                            selected
                              ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                              : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                          )}
                        >
                          <span
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                            style={{ background: selected ? STAGE_COLORS[stage] : "var(--am-text-muted)" }}
                          >
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <span className="min-w-0 text-[12.5px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, stage)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          {/* 4 · Contents (TA2-CSM-03) */}
          <SectionCard
            step={4}
            total={TOTAL}
            icon={Package}
            title={tis(locale, "shp.form.sec.lines")}
            bodyClassName="@container/lines p-0"
            action={
              <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
                {formatCount(valid.length, locale)}
              </span>
            }
          >
            {linesLocked ? (
              <p className="flex items-center gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-success-600)_6%,var(--am-surface-raised))] px-4 py-2 text-[12px] font-semibold text-[var(--am-success-600)]">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {tis(locale, "shp.form.linesLocked")}
              </p>
            ) : null}
            <div
              className={cn(
                "hidden gap-2 border-b border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-2 text-[11px] font-bold text-[var(--am-text-secondary)] @[860px]/lines:grid",
                LINE_GRID_WIDE,
              )}
            >
              <span>{tis(locale, "shp.form.item")}</span>
              <span className="text-end">{tis(locale, "shp.form.qty")}</span>
              <span className="text-end">{canSeeCost ? tis(locale, "shp.form.unitCost") : ""}</span>
              <span className="text-end">{tis(locale, "shp.form.weight")}</span>
              <span className="text-end">{canSeeCost ? tis(locale, "shp.form.lineValue") : ""}</span>
              <span />
            </div>
            {draft.lines.length === 0 ? (
              <p className="px-4 py-6 text-center text-[12.5px] text-[var(--am-text-muted)]">{tis(locale, "shp.form.noLines")}</p>
            ) : (
              <ul className="divide-y divide-[var(--am-border-default)]">
                {parsed.map((l) => {
                  const item = itemById.get(l.itemId);
                  const allocated = current?.lines.find((x) => x.itemId === l.itemId)?.allocatedUnitCost != null;
                  const dup = dupItems.has(l.itemId);
                  const badQty = tried && l.itemId && !(l.qty > 0);
                  return (
                    <li key={l.key} className={cn("grid gap-x-2 gap-y-2.5 px-4 py-3 @[860px]/lines:items-center", LINE_GRID)}>
                      <div className="col-span-6 min-w-0 @[860px]/lines:col-span-1">
                        <span className={LINE_LABEL}>{tis(locale, "shp.form.item")}</span>
                        <EntitySelect
                          quickCreate="item"
                          className="w-full"
                          label={tis(locale, "shp.form.item")}
                          value={l.itemId}
                          onChange={(itemId) => pickItem(l.key, itemId)}
                          options={itemOptions}
                          placeholder="—"
                          searchPlaceholder={tis(locale, "shp.form.item")}
                          disabled={linesLocked}
                        />
                        {item ? (
                          <span className="mt-1 block truncate text-[11px] text-[var(--am-text-muted)]">
                            {item.unitOfMeasure}
                            {item.partNumber ? ` · ${item.partNumber}` : ""}
                          </span>
                        ) : null}
                        {dup ? (
                          <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[var(--am-danger-600)]">
                            <CircleAlert className="size-3 shrink-0" aria-hidden />
                            {tis(locale, "shp.err.duplicate-item")}
                          </span>
                        ) : null}
                      </div>
                      <label className="col-span-2 min-w-0 @[860px]/lines:col-span-1">
                        <span className={LINE_LABEL}>{tis(locale, "shp.form.qty")}</span>
                        <input
                          className={cn(INPUT, "text-end tabular-nums", badQty && INPUT_INVALID)}
                          dir="ltr"
                          inputMode="decimal"
                          value={l.quantity}
                          onChange={(e) => patchLine(l.key, { quantity: e.target.value })}
                          disabled={linesLocked}
                          aria-label={tis(locale, "shp.form.qty")}
                        />
                      </label>
                      <label className="col-span-2 min-w-0 @[860px]/lines:col-span-1">
                        <span className={LINE_LABEL}>{canSeeCost ? tis(locale, "shp.form.unitCost") : ""}</span>
                        {canSeeCost ? (
                          <input
                            className={cn(INPUT, "text-end tabular-nums")}
                            dir="ltr"
                            inputMode="decimal"
                            value={l.unitCost}
                            onChange={(e) => patchLine(l.key, { unitCost: e.target.value })}
                            disabled={linesLocked || allocated}
                            title={allocated ? tis(locale, "shp.form.allocatedLocked") : undefined}
                            aria-label={tis(locale, "shp.form.unitCost")}
                          />
                        ) : (
                          <span className="flex h-10 items-center justify-end text-[var(--am-text-muted)]">—</span>
                        )}
                      </label>
                      <label className="col-span-2 min-w-0 @[860px]/lines:col-span-1">
                        <span className={LINE_LABEL}>{tis(locale, "shp.form.weight")}</span>
                        <input
                          className={cn(INPUT, "text-end tabular-nums")}
                          dir="ltr"
                          inputMode="decimal"
                          value={l.weightKg}
                          onChange={(e) => patchLine(l.key, { weightKg: e.target.value })}
                          disabled={linesLocked}
                          placeholder="0"
                          aria-label={tis(locale, "shp.form.weight")}
                        />
                      </label>
                      <div className="col-span-5 flex min-w-0 items-center justify-start text-[12.5px] @[860px]/lines:col-span-1 @[860px]/lines:justify-end">
                        {canSeeCost ? (
                          <span className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {formatUsd(l.qty * l.cost, locale)}
                          </span>
                        ) : null}
                      </div>
                      <div className="col-span-1 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, lines: d.lines.filter((x) => x.key !== l.key) }))}
                          disabled={linesLocked}
                          aria-label={tis(locale, "shp.form.removeLine")}
                          title={tis(locale, "shp.form.removeLine")}
                          className="am-focus-ring inline-flex size-9 items-center justify-center rounded-[9px] text-[var(--am-text-muted)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)] disabled:pointer-events-none disabled:opacity-40"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {!linesLocked ? (
              <div className="border-t border-[var(--am-border-default)] px-4 py-2.5">
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  onClick={() => setDraft((d) => ({ ...d, lines: [...d.lines, blankLine()] }))}
                >
                  <Plus className="size-3.5" aria-hidden />
                  {tis(locale, "shp.form.addLine")}
                </button>
              </div>
            ) : null}
          </SectionCard>

          {/* 5 · Notes / documents (TA2-CSM-01-13/14) */}
          <SectionCard step={5} total={TOTAL} icon={NotebookPen} title={tis(locale, "shp.form.sec.notes")}>
            <textarea
              className="am-focus-ring min-h-[84px] w-full resize-y rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]"
              value={draft.documentNotes}
              placeholder={tis(locale, "shp.form.notesPlaceholder")}
              onChange={(e) => set("documentNotes", e.target.value)}
              aria-label={tis(locale, "shp.form.notes")}
              dir="auto"
            />
          </SectionCard>
        </div>

        {/* Live summary */}
        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-0">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative overflow-hidden bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3.5 text-white">
              <span className="pointer-events-none absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <p className="relative text-[11px] font-bold uppercase tracking-[0.04em] text-white/75">{tis(locale, "shp.form.summary")}</p>
              <p className="relative mt-0.5 truncate text-[22px] font-extrabold tabular-nums" dir="ltr">
                {canSeeCost ? formatUsd(goods, locale) : `${formatCount(units, locale)}`}
              </p>
              <p className="relative mt-1.5 flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold text-white/85">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate" dir="auto">
                  {draft.loadingPort || "—"} → {draft.arrivalPort || "—"}
                </span>
              </p>
            </div>
            <dl className="flex flex-col gap-1.5 px-4 py-3">
              <SummaryRow label={tis(locale, "shp.form.lines")} value={formatCount(valid.length, locale)} />
              <SummaryRow label={tis(locale, "shp.form.units")} value={formatCount(units, locale)} tone="blue" />
              <SummaryRow
                label={
                  <span className="inline-flex items-center gap-1">
                    <Weight className="size-3.5" aria-hidden />
                    {tis(locale, "shp.form.totalWeight")}
                  </span>
                }
                value={`${formatCount(Math.round(weight * 10) / 10, locale)} kg`}
              />
              <SummaryRow
                label={
                  <span className="inline-flex items-center gap-1">
                    <Anchor className="size-3.5" aria-hidden />
                    {tis(locale, "shp.form.transit")}
                  </span>
                }
                value={transit != null && transit >= 0 ? `${formatCount(transit, locale)} ${tis(locale, "shp.form.days")}` : "—"}
              />
              {canSeeCost ? (
                <div className="mt-1 border-t border-[var(--am-border-default)] pt-2">
                  <SummaryRow label={tis(locale, "shp.d.kpi.goods")} value={formatUsd(goods, locale)} tone="strong" />
                </div>
              ) : null}
            </dl>
            {!current ? (
              <div className="flex items-center gap-2 border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-4 py-2.5">
                {(() => {
                  const Icon = STAGE_ICONS[draft.stage];
                  return (
                    <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] text-white" style={{ background: STAGE_COLORS[draft.stage] }} aria-hidden>
                      <Icon className="size-3.5" />
                    </span>
                  );
                })()}
                <span className="min-w-0 truncate text-[12px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, draft.stage)}</span>
              </div>
            ) : null}
          </div>

          <div className="rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
            <p className="text-[12px] font-bold text-[var(--am-text-primary)]">
              {canSave ? tis(locale, "shp.form.ready") : tis(locale, "shp.form.checklist")}
            </p>
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {checks.map((c) => (
                <li key={c.key} className="flex items-center gap-2 text-[11.5px] font-medium">
                  <span
                    className={cn(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded-full",
                      c.ok
                        ? "bg-[var(--am-success-600)] text-white"
                        : c.required
                          ? "border border-[var(--am-border-default)] text-transparent"
                          : "border border-dashed border-[var(--am-border-default)] text-transparent",
                    )}
                    aria-hidden
                  >
                    <Check className="size-3" />
                  </span>
                  <span className={c.ok ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]"}>
                    {tis(locale, c.key)}
                    {!c.required ? <span className="ms-1 text-[10.5px]">({tis(locale, "shp.form.optional")})</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </ModalDialog>
  );
}
