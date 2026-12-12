"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Boxes,
  CalendarDays,
  Check,
  CircleAlert,
  Eraser,
  FileText,
  ListChecks,
  Lock,
  MessageSquarePlus,
  NotebookPen,
  PackageCheck,
  PencilLine,
  ShieldAlert,
  Truck,
  Warehouse,
} from "lucide-react";

import { ReceiveProgress, SourceChip, money } from "@/components/goods-receipts/goods-receipts-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { ItemThumb, warehouseName } from "@/components/warehouses/warehouses-shared";
import { tgr } from "@/i18n/goods-receipts-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatIsoDate } from "@/lib/format";
import {
  createGoodsReceipt,
  GoodsReceiptError,
  updateGoodsReceiptHeader,
  useGoodsReceipts,
} from "@/lib/goods-receipts-store";
import { StockError, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { outstandingQty, usePurchaseOrders } from "@/lib/purchase-orders-store";
import { buildHubLookups, isReceivableOrder, resolveReceiptSource } from "@/lib/purchasing/goods-receipts-hub";
import { useSuppliers } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type LineDraft = { qty: string; damaged: string; note: string; noteOpen: boolean };

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function invalidClass(invalid?: boolean) {
  return invalid
    ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]"
    : "border-[var(--am-border-default)]";
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
      <CircleAlert className="size-3.5 shrink-0" aria-hidden />
      {message}
    </span>
  );
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
      {children}
      {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
    </span>
  );
}

function SectionCard({
  step,
  steps,
  icon: Icon,
  title,
  action,
  children,
  bodyClassName,
}: {
  step: number;
  steps: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="min-w-0 flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">
          {formatCount(step, locale)}/{formatCount(steps, locale)}
        </span>
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "blue" | "red" | "green" }) {
  return (
    <div className="px-2 py-2.5 text-center">
      <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{label}</p>
      <p
        className={cn(
          "text-[15px] font-extrabold tabular-nums",
          tone === "blue"
            ? "text-[var(--am-blue-700)]"
            : tone === "red"
              ? "text-[var(--am-danger-600)]"
              : tone === "green"
                ? "text-[var(--am-success-600)]"
                : "text-[var(--am-text-primary)]",
        )}
        dir="ltr"
      >
        {value}
      </p>
    </div>
  );
}

function parseQty(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (!t) return 0;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export type GoodsReceiptFormMode = { kind: "create"; purchaseOrderId?: string } | { kind: "edit"; receiptId: string };

export interface GoodsReceiptFormDialogProps {
  open: boolean;
  mode: GoodsReceiptFormMode;
  onClose: () => void;
  /** Create mode: receipt posted. */
  onPosted?: (receiptId: string) => void;
  /** Edit mode: header saved. */
  onSaved?: () => void;
}

export function GoodsReceiptFormDialog(props: GoodsReceiptFormDialogProps) {
  if (!props.open) return null;
  return props.mode.kind === "edit" ? (
    <EditSession key={`edit:${props.mode.receiptId}`} receiptId={props.mode.receiptId} onClose={props.onClose} onSaved={props.onSaved} />
  ) : (
    <CreateSession key={`create:${props.mode.purchaseOrderId ?? ""}`} initialPoId={props.mode.purchaseOrderId} onClose={props.onClose} onPosted={props.onPosted} />
  );
}

/* ─────────────────────────── shared footer ─────────────────────────── */

function DialogFooter({
  confirmDiscard,
  setConfirmDiscard,
  onClose,
  requestClose,
  submitting,
  onSubmit,
  submitLabel,
  showShortcut,
}: {
  confirmDiscard: boolean;
  setConfirmDiscard: (v: boolean) => void;
  onClose: () => void;
  requestClose: () => boolean;
  submitting: boolean;
  onSubmit: () => void;
  submitLabel: string;
  showShortcut: boolean;
}) {
  const { locale } = useLocale();
  if (confirmDiscard) {
    return (
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
          <CircleAlert className="size-4" aria-hidden />
          {tgr(locale, "grh.f.discardTitle")}
        </span>
        <div className="flex gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
            {tgr(locale, "grh.f.keepEditing")}
          </button>
          <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
            {tgr(locale, "grh.f.discard")}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      {showShortcut ? (
        <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
          <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
            Ctrl
          </kbd>
          +
          <kbd className="rounded-[5px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--am-text-secondary)]">
            Enter
          </kbd>
          {tgr(locale, "grh.f.shortcut")}
        </span>
      ) : (
        <span />
      )}
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tgr(locale, "grh.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={onSubmit}>
          <Check className="size-4" aria-hidden />
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── create ─────────────────────────── */

function CreateSession({ initialPoId, onClose, onPosted }: { initialPoId?: string; onClose: () => void; onPosted?: (id: string) => void }) {
  const { locale } = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  /** Idempotency key for one posting attempt — reset after a failed post. */
  const requestId = useRef<string | null>(null);
  const orders = usePurchaseOrders();
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const receipts = useGoodsReceipts();

  const lk = buildHubLookups({ orders, invoices, suppliers, items });
  const receivable = orders.filter((o) => isReceivableOrder(o, lk));
  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const today = todayIsoDate();

  function defaultWarehouse(poId: string): string {
    const po = lk.orderById.get(poId);
    if (!po) return "";
    const inv = lk.invoiceById.get(po.linkedPurchaseInvoiceId ?? "") ?? lk.invoiceByOrder.get(po.id);
    for (const id of [po.warehouseId, inv?.warehouseId]) {
      if (id && activeWarehouses.some((w) => w.id === id)) return id;
    }
    return activeWarehouses.length === 1 ? activeWarehouses[0]!.id : "";
  }

  function seedLines(poId: string): Record<string, LineDraft> {
    const po = lk.orderById.get(poId);
    const out: Record<string, LineDraft> = {};
    for (const l of po?.lines ?? []) {
      const o = outstandingQty(l);
      if (o > 0) out[l.itemId] = { qty: String(o), damaged: "", note: "", noteOpen: false };
    }
    return out;
  }

  const initial = initialPoId && receivable.some((o) => o.id === initialPoId) ? initialPoId : "";
  const [poId, setPoId] = useState(initial);
  const [warehouseId, setWarehouseId] = useState(() => (initial ? defaultWarehouse(initial) : ""));
  const [receiptDate, setReceiptDate] = useState(today);
  const [deliveryNoteRef, setDeliveryNoteRef] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Record<string, LineDraft>>(() => (initial ? seedLines(initial) : {}));
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const po = poId ? lk.orderById.get(poId) : undefined;
  const source = po ? resolveReceiptSource(po.id, lk.orderById, lk.invoiceById, lk.invoiceByOrder) : null;
  const supplier = po ? lk.supplierById.get(po.supplierId) : undefined;
  const wh = warehouseId ? warehouses.find((w) => w.id === warehouseId) : undefined;
  const qtyAt = (itemId: string) => (warehouseId ? (balances.find((b) => b.warehouseId === warehouseId && b.itemId === itemId)?.qty ?? 0) : 0);
  const priorReceipts = po ? receipts.filter((r) => r.purchaseOrderId === po.id && r.status === "posted").length : 0;

  const sourceOptions = receivable.map((o) => {
    const s = resolveReceiptSource(o.id, lk.orderById, lk.invoiceById, lk.invoiceByOrder);
    const sup = lk.supplierById.get(o.supplierId);
    const out = o.lines.reduce((sum, l) => sum + outstandingQty(l), 0);
    const supName = sup ? (locale === "ar" ? sup.nameAr || sup.nameEn : sup.nameEn) : o.supplierId;
    return {
      id: o.id,
      label: `${s.number} · ${supName}`,
      secondary: `${tgr(locale, s.kind === "invoice" ? "grh.source.invoice" : "grh.source.order")} · ${tgr(locale, "grh.f.sourceHint", { n: formatCount(out, locale) })}`,
      keywords: `${s.number} ${o.number} ${sup?.nameEn ?? ""} ${sup?.nameAr ?? ""} ${sup?.code ?? ""}`,
    };
  });
  const warehouseOptions = activeWarehouses.map((w) => ({
    id: w.id,
    label: warehouseName(w, locale),
    secondary: w.code,
    keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
  }));

  /* ── validation ── */
  const headErrors: { source?: string; warehouse?: string; date?: string } = {};
  if (!po) headErrors.source = tgr(locale, "grh.f.err.source");
  if (!warehouseId || !activeWarehouses.some((w) => w.id === warehouseId)) headErrors.warehouse = tgr(locale, "grh.f.err.warehouse");
  if (!receiptDate) headErrors.date = tgr(locale, "grh.f.err.date");
  else if (receiptDate > today) headErrors.date = tgr(locale, "grh.f.err.futureDate");

  const poLines = (po?.lines ?? []).filter((l) => outstandingQty(l) > 0);
  const lineErrors = new Map<string, { qty?: string; damaged?: string }>();
  let totalAccepted = 0;
  let totalDamaged = 0;
  let totalValue = 0;
  let filled = 0;
  for (const l of poLines) {
    const d = lines[l.itemId];
    if (!d) continue;
    const out = outstandingQty(l);
    const q = parseQty(d.qty);
    const dm = parseQty(d.damaged);
    const err: { qty?: string; damaged?: string } = {};
    if (q === null) err.qty = tgr(locale, "grh.f.err.qty");
    else if (q > out + 1e-9) err.qty = tgr(locale, "grh.f.err.over", { qty: formatCount(out, locale) });
    if (dm === null) err.damaged = tgr(locale, "grh.f.err.qty");
    else if (q !== null && q + dm > out + 1e-9 && !err.qty) err.damaged = tgr(locale, "grh.f.err.overDelivery", { qty: formatCount(out, locale) });
    if (err.qty || err.damaged) lineErrors.set(l.itemId, err);
    const qn = q ?? 0;
    const dn = dm ?? 0;
    totalAccepted += qn;
    totalDamaged += dn;
    totalValue += qn * l.unitPrice;
    if (qn > 0 || dn > 0) filled += 1;
  }
  const noLines = Boolean(po) && filled === 0;
  const hasErrors = Boolean(headErrors.source || headErrors.warehouse || headErrors.date) || lineErrors.size > 0 || noLines;

  const ordered = po?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const receivedBefore = po?.lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0) ?? 0;
  const outstandingBefore = po?.lines.reduce((s, l) => s + outstandingQty(l), 0) ?? 0;
  const outstandingAfter = Math.max(0, outstandingBefore - totalAccepted);
  const dirty = Boolean(poId && poId !== initial) || Boolean(deliveryNoteRef.trim() || notes.trim()) || Object.values(lines).some((d) => d.damaged.trim() || d.note.trim());

  function pickSource(id: string) {
    setConfirmDiscard(false);
    setPoId(id);
    setLines(seedLines(id));
    setWarehouseId((cur) => (cur && activeWarehouses.some((w) => w.id === cur) && !defaultWarehouse(id) ? cur : defaultWarehouse(id) || cur));
    setSaveError("");
  }

  function patchLine(itemId: string, patch: Partial<LineDraft>) {
    setConfirmDiscard(false);
    setLines((prev) => ({ ...prev, [itemId]: { ...(prev[itemId] ?? { qty: "", damaged: "", note: "", noteOpen: false }), ...patch } }));
  }

  function fillAll() {
    setLines((prev) => {
      const next = { ...prev };
      for (const l of poLines) {
        const cur = next[l.itemId] ?? { qty: "", damaged: "", note: "", noteOpen: false };
        const dm = parseQty(cur.damaged) ?? 0;
        next[l.itemId] = { ...cur, qty: String(Math.max(0, outstandingQty(l) - dm)) };
      }
      return next;
    });
  }

  function clearAll() {
    setLines((prev) => {
      const next: Record<string, LineDraft> = {};
      for (const [k, v] of Object.entries(prev)) next[k] = { ...v, qty: "", damaged: "" };
      return next;
    });
  }

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function errorMessage(err: unknown): string {
    const code = err instanceof GoodsReceiptError || err instanceof StockError ? err.code : err instanceof Error ? err.message : "";
    if (code === "over-receipt") return tgr(locale, "grh.f.err.over", { qty: "" }).replace(" ()", "");
    if (code === "over-delivery") return tgr(locale, "grh.f.err.overDelivery", { qty: "" }).replace(" ()", "");
    if (code === "lines-required") return tgr(locale, "grh.f.err.lines");
    if (code === "po-not-receivable" || code === "unknown-po") return tgr(locale, "grh.f.err.notReceivable");
    if (code.includes("inactive")) return tgr(locale, "grh.f.err.inactive");
    return tgr(locale, "grh.f.err.generic");
  }

  function post() {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (hasErrors || !po) {
      window.setTimeout(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(), 0);
      return;
    }
    setSubmitting(true);
    try {
      if (!requestId.current) requestId.current = `ui-gr-${crypto.randomUUID()}`;
      const record = createGoodsReceipt({
        purchaseOrderId: po.id,
        warehouseId,
        receiptDate,
        deliveryNoteRef: deliveryNoteRef.trim(),
        notes: notes.trim(),
        clientRequestId: requestId.current,
        lines: poLines
          .map((l) => ({ l, d: lines[l.itemId] }))
          .filter(({ d }) => d)
          .map(({ l, d }) => ({ itemId: l.itemId, quantity: d!.qty, damagedQty: d!.damaged, note: d!.note })),
      });
      onPosted?.(record.id);
    } catch (err) {
      setSaveError(errorMessage(err));
      requestId.current = null;
    } finally {
      setSubmitting(false);
    }
  }

  const currency = po?.currency ?? "USD";
  const supplierName = supplier ? (locale === "ar" ? supplier.nameAr || supplier.nameEn : supplier.nameEn) : po?.supplierId;

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="2xl"
      variant="brand"
      icon={<PackageCheck className="size-5" aria-hidden />}
      title={tgr(locale, "grh.f.title")}
      subtitle={
        source ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="font-mono font-bold text-white" dir="ltr">
              {source.number}
            </span>
            <span className="text-white/60">·</span>
            <span className="font-semibold text-white">{supplierName}</span>
          </span>
        ) : (
          tgr(locale, "grh.f.subtitle")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <DialogFooter
          confirmDiscard={confirmDiscard}
          setConfirmDiscard={setConfirmDiscard}
          onClose={onClose}
          requestClose={requestClose}
          submitting={submitting}
          onSubmit={post}
          submitLabel={tgr(locale, "grh.f.post")}
          showShortcut
        />
      }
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
        className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]"
      >
        {/* Live summary */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <p className="hidden text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)] lg:block">{tgr(locale, "grh.f.preview")}</p>
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3 text-white">
              <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <div className="relative flex flex-col gap-2">
                <div className="flex min-w-0 items-center gap-2 rounded-[10px] bg-white/10 px-2.5 py-2 ring-1 ring-white/15">
                  <Truck className="size-4 shrink-0 text-white/80" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-white/70">{tgr(locale, "grh.f.supplier")}</p>
                    <p className="truncate text-[12.5px] font-bold">{supplierName || "—"}</p>
                    {source ? (
                      <p className="truncate font-mono text-[10.5px] text-white/70" dir="ltr">
                        {source.number}
                        {source.kind === "invoice" && source.purchaseOrderNumber ? ` · ${source.purchaseOrderNumber}` : ""}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex min-w-0 items-center gap-2 rounded-[10px] bg-white/10 px-2.5 py-2 ring-1 ring-white/15">
                  <Warehouse className="size-4 shrink-0 text-white/80" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.04em] text-white/70">{tgr(locale, "grh.f.warehouse")}</p>
                    <p className="truncate text-[12.5px] font-bold">{wh ? warehouseName(wh, locale) : "—"}</p>
                    {wh ? (
                      <p className="truncate font-mono text-[10.5px] text-white/70" dir="ltr">
                        {wh.code}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-[var(--am-border-default)] border-b border-[var(--am-border-default)] rtl:divide-x-reverse">
              <Stat label={tgr(locale, "grh.f.linesCount")} value={formatCount(filled, locale)} />
              <Stat label={tgr(locale, "grh.f.unitsCount")} value={formatCount(totalAccepted, locale)} tone="blue" />
              <Stat label={tgr(locale, "grh.f.damagedCount")} value={formatCount(totalDamaged, locale)} tone={totalDamaged > 0 ? "red" : undefined} />
            </div>
            {po ? (
              <div className="flex flex-col gap-2 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                  <span>{tgr(locale, "grh.f.value")}</span>
                  <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {money(totalValue, currency, locale)}
                  </span>
                </div>
                <ReceiveProgress ordered={ordered} received={receivedBefore} adding={totalAccepted} />
                <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                  <span>
                    {formatCount(receivedBefore, locale)} → {formatCount(receivedBefore + totalAccepted, locale)}
                  </span>
                  <span>{formatCount(ordered, locale)}</span>
                </div>
                <p
                  className={cn(
                    "rounded-[8px] px-2 py-1.5 text-center text-[11px] font-bold",
                    outstandingAfter <= 1e-9
                      ? "bg-[color-mix(in_srgb,var(--am-success-600)_10%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                      : "bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                  )}
                >
                  {outstandingAfter <= 1e-9 ? tgr(locale, "grh.f.completes") : tgr(locale, "grh.f.leaves", { n: formatCount(outstandingAfter, locale) })}
                </p>
              </div>
            ) : (
              <p className="px-4 py-3 text-center text-[11.5px] font-medium text-[var(--am-text-muted)]">{tgr(locale, "grh.f.chooseSource")}</p>
            )}
          </div>
          <p className="hidden rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11px] font-medium text-[var(--am-text-secondary)] lg:block">
            {tgr(locale, "grh.f.atomic")}
          </p>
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

          <SectionCard step={1} steps={3} icon={FileText} title={tgr(locale, "grh.f.section.source")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
                <FieldLabel required>{tgr(locale, "grh.f.source")}</FieldLabel>
                <SearchableEntitySelect
                  label={tgr(locale, "grh.f.source")}
                  value={poId}
                  onChange={pickSource}
                  options={sourceOptions}
                  placeholder="—"
                  searchPlaceholder={tgr(locale, "grh.f.sourceSearch")}
                  emptyLabel={tgr(locale, "grh.f.sourceEmpty")}
                  invalid={submitted && Boolean(headErrors.source)}
                  required
                />
                {source ? (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                    <SourceChip source={source} />
                    {source.kind === "invoice" ? (
                      <span dir="ltr" className="font-mono text-[var(--am-text-muted)]">
                        {source.purchaseOrderNumber}
                      </span>
                    ) : null}
                    {source.invoiceStatus === "draft" ? <span className="text-[var(--am-warning-600)]">{tgr(locale, "grh.source.draftInvoice")}</span> : null}
                    {po?.expectedDeliveryDate ? <span>{tgr(locale, "grh.pending.expected", { date: formatIsoDate(po.expectedDeliveryDate, locale) })}</span> : null}
                    {priorReceipts > 0 ? (
                      <span>
                        {formatCount(priorReceipts, locale)} {tgr(locale, "grh.trend.receipts")}
                      </span>
                    ) : null}
                  </span>
                ) : null}
                <FieldError message={submitted ? headErrors.source : undefined} />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <FieldLabel required>{tgr(locale, "grh.f.warehouse")}</FieldLabel>
                <EntitySelect
                  quickCreate="warehouse"
                  label={tgr(locale, "grh.f.warehouse")}
                  value={warehouseId}
                  onChange={(v) => {
                    setConfirmDiscard(false);
                    setWarehouseId(v);
                  }}
                  options={warehouseOptions}
                  placeholder="—"
                  searchPlaceholder={tgr(locale, "grh.f.warehouseSearch")}
                  emptyLabel={tgr(locale, "grh.f.warehouseEmpty")}
                  invalid={submitted && Boolean(headErrors.warehouse)}
                  required
                />
                <FieldError message={submitted ? headErrors.warehouse : undefined} />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <FieldLabel required>{tgr(locale, "grh.f.date")}</FieldLabel>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                  <input
                    type="date"
                    dir="ltr"
                    max={today}
                    value={receiptDate}
                    aria-label={tgr(locale, "grh.f.date")}
                    aria-invalid={Boolean(headErrors.date && (submitted || receiptDate > today)) || undefined}
                    onChange={(e) => {
                      setConfirmDiscard(false);
                      setReceiptDate(e.target.value);
                    }}
                    className={cn(inputBase, "h-10 ps-9 pe-3", invalidClass(Boolean(headErrors.date && (submitted || receiptDate > today))))}
                  />
                </div>
                <FieldError message={submitted || receiptDate > today ? headErrors.date : undefined} />
              </div>
              <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
                <FieldLabel>{tgr(locale, "grh.f.deliveryNote")}</FieldLabel>
                <input
                  dir="auto"
                  value={deliveryNoteRef}
                  maxLength={60}
                  onChange={(e) => {
                    setConfirmDiscard(false);
                    setDeliveryNoteRef(e.target.value);
                  }}
                  placeholder={tgr(locale, "grh.f.deliveryNotePh")}
                  className={cn(inputBase, "h-10 border-[var(--am-border-default)] px-3")}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            step={2}
            steps={3}
            icon={Boxes}
            title={tgr(locale, "grh.f.section.lines")}
            bodyClassName="flex flex-col gap-2.5"
            action={
              po && poLines.length ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:border-[var(--am-blue-700)]"
                    onClick={fillAll}
                  >
                    <ListChecks className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{tgr(locale, "grh.f.fillAll")}</span>
                  </button>
                  <button
                    type="button"
                    className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[11.5px] font-bold text-[var(--am-text-secondary)] hover:border-[var(--am-text-secondary)]"
                    onClick={clearAll}
                    aria-label={tgr(locale, "grh.f.clear")}
                  >
                    <Eraser className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{tgr(locale, "grh.f.clear")}</span>
                  </button>
                </div>
              ) : null
            }
          >
            {!po ? (
              <p className="flex items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-8 text-center text-[12.5px] font-medium text-[var(--am-text-muted)]">
                <FileText className="size-4" aria-hidden />
                {tgr(locale, "grh.f.chooseSource")}
              </p>
            ) : poLines.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-8 text-center text-[12.5px] font-medium text-[var(--am-text-muted)]">
                {tgr(locale, "grh.f.nothingOutstanding")}
              </p>
            ) : (
              <>
                {poLines.map((l, idx) => {
                  const d = lines[l.itemId] ?? { qty: "", damaged: "", note: "", noteOpen: false };
                  const item = lk.itemById.get(l.itemId);
                  const out = outstandingQty(l);
                  const q = parseQty(d.qty) ?? 0;
                  const err = lineErrors.get(l.itemId);
                  const showErr = submitted || q > out;
                  const stockNow = qtyAt(l.itemId);
                  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn) : locale === "ar" ? l.descriptionAr || l.descriptionEn : l.descriptionEn;
                  return (
                    <div key={l.itemId} className="flex flex-col gap-2.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
                      <div className="flex items-start gap-2.5">
                        <span className="hidden h-8 w-5 items-center justify-center text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)] sm:inline-flex">
                          {formatCount(idx + 1, locale)}
                        </span>
                        <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? l.itemCode} size={36} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{name || l.itemId}</p>
                          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                            <span className="font-mono text-[var(--am-text-muted)]" dir="ltr">
                              {item?.itemCode ?? l.itemCode}
                            </span>
                            <span>
                              {tgr(locale, "grh.f.unitCost")}:{" "}
                              <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                                {money(l.unitPrice, currency, locale)}
                              </span>
                            </span>
                            {warehouseId ? (
                              <span>
                                {tgr(locale, "grh.f.stock")}:{" "}
                                <span className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                                  {formatCount(stockNow, locale)}
                                  {q > 0 ? <span className="text-[var(--am-success-600)]"> → {formatCount(stockNow + q, locale)}</span> : null}
                                </span>{" "}
                                {item?.unitOfMeasure ?? ""}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem] sm:items-start">
                        <div className="flex min-w-0 flex-col gap-1.5 sm:pt-1">
                          <ReceiveProgress ordered={l.quantity} received={Math.min(l.receivedQty, l.quantity)} adding={Math.min(q, out)} />
                          <div className="grid grid-cols-3 gap-1 text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                            <span>
                              {tgr(locale, "grh.f.ordered")}{" "}
                              <b className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                                {formatCount(l.quantity, locale)}
                              </b>
                            </span>
                            <span className="text-center">
                              {tgr(locale, "grh.f.received")}{" "}
                              <b className="tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                                {formatCount(l.receivedQty, locale)}
                              </b>
                            </span>
                            <span className="text-end">
                              {tgr(locale, "grh.f.outstanding")}{" "}
                              <b className="tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                                {formatCount(out, locale)}
                              </b>
                            </span>
                          </div>
                        </div>
                        <label className="flex flex-col gap-1">
                          <span className="text-[10.5px] font-bold text-[var(--am-text-secondary)]">{tgr(locale, "grh.f.accepted")}</span>
                          <input
                            dir="ltr"
                            inputMode="decimal"
                            placeholder={formatCount(out, "en")}
                            value={d.qty}
                            aria-invalid={Boolean(showErr && err?.qty) || undefined}
                            onChange={(e) => patchLine(l.itemId, { qty: e.target.value })}
                            className={cn(inputBase, "h-10 px-3 text-end font-bold tabular-nums", invalidClass(Boolean(showErr && err?.qty)))}
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="flex items-center gap-1 text-[10.5px] font-bold text-[var(--am-text-secondary)]">
                            <ShieldAlert className="size-3 text-[var(--am-danger-600)]" aria-hidden />
                            {tgr(locale, "grh.f.damaged")}
                          </span>
                          <input
                            dir="ltr"
                            inputMode="decimal"
                            placeholder="0"
                            value={d.damaged}
                            aria-invalid={Boolean(err?.damaged) || undefined}
                            onChange={(e) => patchLine(l.itemId, { damaged: e.target.value })}
                            className={cn(inputBase, "h-10 px-3 text-end font-bold tabular-nums", invalidClass(Boolean(err?.damaged)))}
                          />
                        </label>
                      </div>
                      <FieldError message={showErr ? err?.qty : undefined} />
                      <FieldError message={err?.damaged} />

                      {d.noteOpen || d.note ? (
                        <input
                          dir="auto"
                          value={d.note}
                          maxLength={160}
                          aria-label={tgr(locale, "grh.f.lineNote")}
                          placeholder={tgr(locale, "grh.f.lineNotePh")}
                          onChange={(e) => patchLine(l.itemId, { note: e.target.value })}
                          className={cn(inputBase, "h-9 border-[var(--am-border-default)] px-3 text-[12.5px]")}
                        />
                      ) : (
                        <button
                          type="button"
                          className="am-focus-ring inline-flex w-fit items-center gap-1 rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline"
                          onClick={() => patchLine(l.itemId, { noteOpen: true })}
                        >
                          <MessageSquarePlus className="size-3.5" aria-hidden />
                          {tgr(locale, "grh.f.addNote")}
                        </button>
                      )}
                    </div>
                  );
                })}
                {submitted && noLines ? <FieldError message={tgr(locale, "grh.f.err.lines")} /> : null}
                <p className="flex items-start gap-1.5 text-[11px] font-medium text-[var(--am-text-muted)]">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  {tgr(locale, "grh.f.damagedRule")}
                </p>
              </>
            )}
          </SectionCard>

          <SectionCard step={3} steps={3} icon={NotebookPen} title={tgr(locale, "grh.f.section.notes")}>
            <div className="relative">
              <NotebookPen className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]" aria-hidden />
              <textarea
                rows={2}
                dir="auto"
                aria-label={tgr(locale, "grh.f.section.notes")}
                value={notes}
                maxLength={400}
                onChange={(e) => {
                  setConfirmDiscard(false);
                  setNotes(e.target.value);
                }}
                placeholder={tgr(locale, "grh.f.notesPh")}
                className={cn(inputBase, "min-h-[64px] resize-y border-[var(--am-border-default)] py-2.5 ps-9 pe-3")}
              />
            </div>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}

/* ─────────────────────────── edit (header only) ─────────────────────────── */

function EditSession({ receiptId, onClose, onSaved }: { receiptId: string; onClose: () => void; onSaved?: () => void }) {
  const { locale } = useLocale();
  const receipts = useGoodsReceipts();
  const orders = usePurchaseOrders();
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const items = useItems();
  const warehouses = useWarehouses();
  const receipt = receipts.find((r) => r.id === receiptId);
  const lk = buildHubLookups({ orders, invoices, suppliers, items });
  const today = todayIsoDate();

  const [receiptDate, setReceiptDate] = useState(receipt?.receiptDate ?? today);
  const [deliveryNoteRef, setDeliveryNoteRef] = useState(receipt?.deliveryNoteRef ?? "");
  const [notes, setNotes] = useState(receipt?.notes ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!receipt) return null;
  const po = lk.orderById.get(receipt.purchaseOrderId);
  const source = resolveReceiptSource(receipt.purchaseOrderId, lk.orderById, lk.invoiceById, lk.invoiceByOrder);
  const currency = po?.currency ?? "USD";
  const wh = warehouses.find((w) => w.id === receipt.warehouseId);

  const dateError = !receiptDate ? tgr(locale, "grh.f.err.date") : receiptDate > today ? tgr(locale, "grh.f.err.futureDate") : undefined;
  const dirty = receiptDate !== receipt.receiptDate || deliveryNoteRef.trim() !== receipt.deliveryNoteRef || notes.trim() !== receipt.notes;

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
    if (dateError) return;
    if (!dirty) {
      onClose();
      return;
    }
    setSubmitting(true);
    try {
      updateGoodsReceiptHeader(receiptId, { receiptDate, deliveryNoteRef: deliveryNoteRef.trim(), notes: notes.trim() });
      onSaved?.();
    } catch (err) {
      const code = err instanceof GoodsReceiptError ? err.code : "";
      setSaveError(tgr(locale, code === "reversed" ? "grh.f.err.reversed" : "grh.f.err.saveGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={requestClose}
      size="xl"
      variant="brand"
      icon={<PencilLine className="size-5" aria-hidden />}
      title={tgr(locale, "grh.f.editTitle", { n: receipt.number })}
      subtitle={tgr(locale, "grh.f.editSubtitle")}
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={
        <DialogFooter
          confirmDiscard={confirmDiscard}
          setConfirmDiscard={setConfirmDiscard}
          onClose={onClose}
          requestClose={requestClose}
          submitting={submitting}
          onSubmit={save}
          submitLabel={tgr(locale, "grh.f.save")}
          showShortcut={false}
        />
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-3.5"
      >
        {saveError ? (
          <p role="alert" className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {saveError}
          </p>
        ) : null}

        <SectionCard step={1} steps={2} icon={FileText} title={tgr(locale, "grh.f.section.details")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1.5">
              <FieldLabel required>{tgr(locale, "grh.f.date")}</FieldLabel>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
                <input
                  type="date"
                  dir="ltr"
                  max={today}
                  value={receiptDate}
                  aria-label={tgr(locale, "grh.f.date")}
                  aria-invalid={Boolean(dateError && submitted) || undefined}
                  onChange={(e) => {
                    setConfirmDiscard(false);
                    setReceiptDate(e.target.value);
                  }}
                  className={cn(inputBase, "h-10 ps-9 pe-3", invalidClass(Boolean(dateError && (submitted || receiptDate > today))))}
                />
              </div>
              <FieldError message={submitted || receiptDate > today ? dateError : undefined} />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              <FieldLabel>{tgr(locale, "grh.f.deliveryNote")}</FieldLabel>
              <input
                dir="auto"
                value={deliveryNoteRef}
                maxLength={60}
                onChange={(e) => {
                  setConfirmDiscard(false);
                  setDeliveryNoteRef(e.target.value);
                }}
                placeholder={tgr(locale, "grh.f.deliveryNotePh")}
                className={cn(inputBase, "h-10 border-[var(--am-border-default)] px-3")}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
              <FieldLabel>{tgr(locale, "grh.f.section.notes")}</FieldLabel>
              <textarea
                rows={2}
                dir="auto"
                value={notes}
                maxLength={400}
                onChange={(e) => {
                  setConfirmDiscard(false);
                  setNotes(e.target.value);
                }}
                placeholder={tgr(locale, "grh.f.notesPh")}
                className={cn(inputBase, "min-h-[64px] resize-y border-[var(--am-border-default)] px-3 py-2.5")}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard step={2} steps={2} icon={Lock} title={tgr(locale, "grh.f.section.posted")} bodyClassName="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]">
            <SourceChip source={source} />
            <span className="inline-flex items-center gap-1.5">
              <Warehouse className="size-3.5" aria-hidden />
              {wh ? warehouseName(wh, locale) : receipt.warehouseId}
            </span>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] overflow-hidden rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)]">
            {receipt.lines.map((l) => {
              const item = lk.itemById.get(l.itemId);
              return (
                <li key={l.itemId} className="flex items-center gap-2.5 px-3 py-2">
                  <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? l.itemId} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn) : l.itemId}</span>
                    <span className="block font-mono text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                      {item?.itemCode ?? l.itemId} · {money(l.unitCost, currency, locale)}
                    </span>
                  </span>
                  <span className="text-end">
                    <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatCount(l.quantity, locale)}
                    </span>
                    {l.damagedQty > 0 ? (
                      <span className="block text-[10.5px] font-bold text-[var(--am-danger-600)]">{tgr(locale, "grh.table.damaged", { n: formatCount(l.damagedQty, locale) })}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[11.5px] font-semibold text-[var(--am-text-primary)]">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {tgr(locale, "grh.f.locked")}
          </p>
        </SectionCard>
      </form>
    </ModalDialog>
  );
}
