"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  Boxes,
  CalendarDays,
  Check,
  CircleAlert,
  FileText,
  Lock,
  NotebookPen,
  PackageCheck,
  ReceiptText,
  Undo2,
  UserRound,
  Wallet,
  Warehouse,
} from "lucide-react";

import { ConditionChip, CONDITION_TONE } from "@/components/sales-returns/sales-returns-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { EntitySelect } from "@/components/forms/entity-select";
import { ItemThumb, warehouseName } from "@/components/warehouses/warehouses-shared";
import { tsih } from "@/i18n/sales-invoices-hub";
import { salesReturnErrorMessage } from "@/i18n/sales";
import { tsr, tsrf } from "@/i18n/sales-returns-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { getCustomerById } from "@/lib/customers-store";
import { formatCount, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import { RETURN_CONDITIONS, returnableInvoices } from "@/lib/sales-returns-hub";
import { getSalesInvoiceById, salesInvoiceLineNet, salesInvoiceTotal, useSalesInvoices } from "@/lib/sales-invoices-store";
import {
  createSalesReturn,
  eligibleReturnQty,
  SalesReturnError,
  updateSalesReturn,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { SalesInvoiceRecord, SalesReturnCondition, SalesReturnRecord } from "@/types/sales";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

interface LineDraft {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  imageSrc: string | null;
  unit: string;
  sold: number;
  eligible: number;
  unitNet: number;
  qty: string;
  condition: SalesReturnCondition;
}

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

function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
      {children}
      {required ? <span className="ms-0.5 text-[var(--am-danger-600)]">*</span> : null}
    </span>
  );
}

function SectionCard({
  step,
  icon: Icon,
  title,
  action,
  children,
  bodyClassName,
}: {
  step: number;
  icon: IconType;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const { locale } = useLocale();
  return (
    <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[0_1px_4px_rgba(8,60,130,0.05)]">
      <header className="flex items-center gap-2.5 border-b border-[var(--am-border-default)] px-4 py-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-[8px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="flex-1 text-[13px] font-bold text-[var(--am-text-primary)]">{title}</h3>
        {action}
        <span className="text-[11px] font-extrabold tabular-nums text-[var(--am-text-muted)]">{formatCount(step, locale)}/3</span>
      </header>
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

function linesFor(inv: SalesInvoiceRecord | undefined, existing?: SalesReturnRecord): LineDraft[] {
  if (!inv || inv.status !== "posted") return [];
  const seen = new Set<string>();
  const out: LineDraft[] = [];
  for (const l of inv.lines) {
    if (seen.has(l.itemId)) continue;
    seen.add(l.itemId);
    const eligible = eligibleReturnQty(inv.id, l.itemId, existing?.id);
    const onReturn = existing?.lines.find((x) => x.itemId === l.itemId);
    if (eligible <= 0 && !onReturn) continue;
    const sold = inv.lines.filter((x) => x.itemId === l.itemId).reduce((s, x) => s + x.quantity, 0);
    const item = getItemById(l.itemId);
    out.push({
      itemId: l.itemId,
      itemCode: item?.itemCode ?? l.itemCode,
      nameEn: item?.nameEn ?? l.descriptionEn,
      nameAr: item?.nameAr ?? l.descriptionAr,
      imageSrc: item?.imageSrc ?? null,
      unit: item?.unitOfMeasure ?? "",
      sold,
      eligible,
      unitNet: l.quantity > 0 ? salesInvoiceLineNet(l) / l.quantity : 0,
      qty: onReturn ? String(onReturn.quantity) : "",
      condition: onReturn?.condition ?? "sellable",
    });
  }
  return out;
}

export interface ReturnFormDialogProps {
  open: boolean;
  /** Draft being edited; omitted for a new return. */
  record?: SalesReturnRecord;
  /** Pre-selected invoice (`?invoice=` deep link from an invoice record). */
  initialInvoiceId?: string;
  onClose: () => void;
  onSaved: (returnId: string, mode: "created" | "updated") => void;
}

export function ReturnFormDialog(props: ReturnFormDialogProps) {
  if (!props.open) return null;
  return <ReturnFormSession key={props.record?.id ?? `new:${props.initialInvoiceId ?? ""}`} {...props} />;
}

function ReturnFormSession({ record, initialInvoiceId, onClose, onSaved }: ReturnFormDialogProps) {
  const { locale } = useLocale();
  const warehouses = useWarehouses();
  // Subscribe so eligibility recomputes when invoices / returns change in another tab.
  useSalesInvoices();
  useSalesReturns();
  const editing = Boolean(record);

  const activeWarehouses = warehouses.filter((w) => w.status === "active");
  const startInvoice = (() => {
    if (record) return getSalesInvoiceById(record.invoiceId);
    if (initialInvoiceId) {
      const inv = getSalesInvoiceById(initialInvoiceId);
      if (inv?.status === "posted") return inv;
    }
    return undefined;
  })();

  const [invoiceId, setInvoiceId] = useState(startInvoice?.id ?? "");
  const [warehouseId, setWarehouseId] = useState(
    () => record?.warehouseId ?? (startInvoice && activeWarehouses.some((w) => w.id === startInvoice.warehouseId) ? startInvoice.warehouseId : ""),
  );
  const [returnDate, setReturnDate] = useState(record?.returnDate ?? todayIsoDate());
  const [reason, setReason] = useState(record?.reason ?? "");
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [lines, setLines] = useState<LineDraft[]>(() => linesFor(startInvoice, record));
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitGuard = useRef(false);

  const invoice = invoiceId ? getSalesInvoiceById(invoiceId) : undefined;
  const customer = invoice ? getCustomerById(invoice.customerId) : undefined;
  const currency = invoice?.currency ?? "USD";
  const money = (v: number) => formatMoneyExact(v, currency, locale);

  const invoiceOptions = returnableInvoices().map((r) => ({
    id: r.invoice.id,
    label: r.invoice.number,
    secondary: `${locale === "ar" ? r.customerNameAr : r.customerNameEn} · ${tsrf(locale, "srh.returnable.units", { n: formatCount(r.eligibleUnits, locale) })}`,
    keywords: `${r.invoice.number} ${r.customerNameEn} ${r.customerNameAr}`,
  }));
  if (invoice && !invoiceOptions.some((o) => o.id === invoice.id)) {
    invoiceOptions.unshift({ id: invoice.id, label: invoice.number, secondary: customer ? (locale === "ar" ? customer.nameAr : customer.nameEn) : "", keywords: invoice.number });
  }
  const warehouseOptions = activeWarehouses.map((w) => ({
    id: w.id,
    label: warehouseName(w, locale),
    secondary: w.code,
    keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
  }));

  const parsed = lines.map((l) => {
    const raw = l.qty.trim();
    const n = raw === "" ? 0 : Number(raw);
    return { ...l, qtyNum: Number.isFinite(n) ? n : NaN, filled: raw !== "" };
  });
  const active = parsed.filter((l) => l.filled && l.qtyNum > 0);
  const units = active.reduce((s, l) => s + l.qtyNum, 0);
  const restock = active.filter((l) => l.condition === "sellable").reduce((s, l) => s + l.qtyNum, 0);
  const credit = Math.round(active.reduce((s, l) => s + l.unitNet * l.qtyNum, 0) * 100) / 100;

  const errors = (() => {
    const e: { invoice?: string; warehouse?: string; date?: string; reason?: string; lines?: string; line: Record<string, string> } = { line: {} };
    if (!invoice || invoice.status !== "posted") e.invoice = tsr(locale, "srh.f.err.invoice");
    if (!warehouseId || !activeWarehouses.some((w) => w.id === warehouseId)) e.warehouse = tsr(locale, "srh.f.err.warehouse");
    if (!returnDate) e.date = tsr(locale, "srh.f.err.date");
    else if (invoice && returnDate < invoice.invoiceDate) e.date = tsr(locale, "srh.f.err.dateBeforeInvoice");
    if (!reason.trim()) e.reason = tsr(locale, "srh.f.err.reason");
    for (const l of parsed) {
      if (!l.filled) continue;
      if (!Number.isFinite(l.qtyNum) || l.qtyNum <= 0) e.line[l.itemId] = tsr(locale, "srh.f.err.qty");
      else if (l.qtyNum > l.eligible) e.line[l.itemId] = tsrf(locale, "srh.f.err.over", { qty: formatCount(l.eligible, locale) });
    }
    if (invoice && active.length === 0) e.lines = tsr(locale, "srh.f.err.lines");
    return e;
  })();
  const hasErrors = Boolean(errors.invoice || errors.warehouse || errors.date || errors.reason || errors.lines || Object.keys(errors.line).length);
  const show = (msg?: string) => (submitted ? msg : undefined);

  function touch() {
    setDirty(true);
    setConfirmDiscard(false);
    setSaveError("");
  }

  function pickInvoice(id: string) {
    touch();
    setInvoiceId(id);
    const inv = getSalesInvoiceById(id);
    setLines(linesFor(inv));
    if (inv && activeWarehouses.some((w) => w.id === inv.warehouseId)) setWarehouseId(inv.warehouseId);
  }

  function patchLine(itemId: string, patch: Partial<LineDraft>) {
    touch();
    setLines((prev) => prev.map((l) => (l.itemId === itemId ? { ...l, ...patch } : l)));
  }

  function requestClose() {
    if (!dirty) return true;
    setConfirmDiscard(true);
    return false;
  }

  function save() {
    setSubmitted(true);
    if (hasErrors || submitGuard.current) return;
    submitGuard.current = true;
    setSubmitting(true);
    const values = {
      invoiceId,
      warehouseId,
      returnDate,
      reason,
      notes,
      lines: active.map((l) => ({ itemId: l.itemId, quantity: String(l.qtyNum), condition: l.condition })),
    };
    try {
      if (record) {
        const saved = updateSalesReturn(record.id, values);
        onSaved(saved.id, "updated");
      } else {
        const saved = createSalesReturn(values);
        onSaved(saved.id, "created");
      }
    } catch (err) {
      const code = err instanceof SalesReturnError ? err.code : err instanceof Error ? err.message : "generic";
      setSaveError(salesReturnErrorMessage(locale, code));
    } finally {
      submitGuard.current = false;
      setSubmitting(false);
    }
  }

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tsr(locale, "srh.f.discardBody")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tsr(locale, "srh.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tsr(locale, "srh.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden max-w-[28rem] items-start gap-1.5 text-[11.5px] font-medium text-[var(--am-text-muted)] lg:inline-flex">
        <PackageCheck className="mt-0.5 size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
        {tsr(locale, "srh.f.rule")}
      </span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tsr(locale, "srh.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={save}>
          <Check className="size-4" aria-hidden />
          {tsr(locale, editing ? "srh.f.saveChanges" : "srh.f.save")}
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
      icon={<Undo2 className="size-5" aria-hidden />}
      title={record ? tsrf(locale, "srh.f.editTitle", { n: record.number }) : tsr(locale, "srh.f.newTitle")}
      subtitle={
        invoice ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="font-mono font-bold text-white" dir="ltr">
              {invoice.number}
            </span>
            <span className="text-white/60">·</span>
            <span className="font-bold text-white">{customer ? (locale === "ar" ? customer.nameAr : customer.nameEn) : invoice.customerId}</span>
          </span>
        ) : (
          tsr(locale, "srh.tagline")
        )
      }
      bodyClassName="bg-[var(--am-surface-page)] sm:py-5"
      footer={footer}
    >
      <form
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
        {/* Live summary */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3.5 text-white">
              <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <p className="relative text-[10.5px] font-semibold uppercase tracking-[0.04em] text-white/70">{tsr(locale, "srh.f.sum.credit")}</p>
              <p className="relative mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight" dir="ltr">
                {money(credit)}
              </p>
              <p className="relative mt-1 flex items-center gap-1.5 text-[11.5px] text-white/80">
                <UserRound className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{customer ? (locale === "ar" ? customer.nameAr : customer.nameEn) : "—"}</span>
              </p>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-[var(--am-border-default)] rtl:divide-x-reverse">
              {[
                { k: "srh.f.sum.lines" as const, v: formatCount(active.length, locale) },
                { k: "srh.f.sum.units" as const, v: formatCount(units, locale) },
                { k: "srh.f.sum.restock" as const, v: formatCount(restock, locale) },
              ].map((x) => (
                <div key={x.k} className="flex flex-col items-center gap-0.5 px-2 py-2.5">
                  <dt className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tsr(locale, x.k)}</dt>
                  <dd className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{x.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {invoice ? (
            <dl className="flex flex-col divide-y divide-[var(--am-border-default)] rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-1 text-[12px]">
              {[
                { icon: ReceiptText, k: tsr(locale, "srh.d.invoiceNo"), v: <span className="font-mono" dir="ltr">{invoice.number}</span> },
                { icon: CalendarDays, k: tsr(locale, "srh.f.invoiceDate"), v: formatIsoDate(invoice.invoiceDate, locale) },
                { icon: Wallet, k: tsr(locale, "srh.f.payment"), v: tsih(locale, `sih.pay.${invoice.paymentMethod}`) },
                { icon: FileText, k: tsr(locale, "srh.f.invoiceTotal"), v: <span dir="ltr">{money(salesInvoiceTotal(invoice))}</span> },
              ].map((row) => (
                <div key={row.k} className="flex items-center justify-between gap-2 py-2">
                  <dt className="flex items-center gap-1.5 text-[var(--am-text-muted)]">
                    <row.icon className="size-3.5" aria-hidden />
                    {row.k}
                  </dt>
                  <dd className="truncate font-bold text-[var(--am-text-primary)]">{row.v}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <ul className="flex flex-col gap-1.5 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3">
            {RETURN_CONDITIONS.map((c) => (
              <li key={c} className="flex items-center justify-between gap-2 text-[11.5px]">
                <ConditionChip condition={c} />
                <span className="text-[var(--am-text-muted)]">{tsr(locale, `srh.condition.${c}Hint`)}</span>
              </li>
            ))}
          </ul>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          {saveError ? (
            <p role="alert" className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {saveError}
            </p>
          ) : null}

          <SectionCard step={1} icon={ReceiptText} title={tsr(locale, "srh.f.s.source")} bodyClassName="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 sm:col-span-2">
              <Label required>{tsr(locale, "srh.f.invoice")}</Label>
              {editing ? (
                <span className="flex h-10 items-center gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 text-[13px] font-bold">
                  <Lock className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
                  <span className="font-mono" dir="ltr">
                    {invoice?.number ?? record?.invoiceId}
                  </span>
                  <span className="truncate font-medium text-[var(--am-text-secondary)]">· {tsr(locale, "srh.f.locked")}</span>
                </span>
              ) : (
                <SearchableEntitySelect
                  className="w-full"
                  label={tsr(locale, "srh.f.invoice")}
                  value={invoiceId}
                  onChange={pickInvoice}
                  options={invoiceOptions}
                  placeholder={tsr(locale, "srh.f.invoicePh")}
                  searchPlaceholder={tsr(locale, "srh.f.invoiceSearch")}
                  invalid={Boolean(show(errors.invoice))}
                />
              )}
              <FieldError message={show(errors.invoice)} />
            </label>
            <label className="flex flex-col gap-1">
              <Label required>{tsr(locale, "srh.f.warehouse")}</Label>
              <EntitySelect
                quickCreate="warehouse"
                className="w-full"
                label={tsr(locale, "srh.f.warehouse")}
                value={warehouseId}
                onChange={(id) => {
                  touch();
                  setWarehouseId(id);
                }}
                options={warehouseOptions}
                placeholder="—"
                searchPlaceholder={tsr(locale, "srh.f.warehouseSearch")}
                invalid={Boolean(show(errors.warehouse))}
              />
              <FieldError message={show(errors.warehouse)} />
            </label>
            <label className="flex flex-col gap-1">
              <Label required>{tsr(locale, "srh.f.date")}</Label>
              <input
                type="date"
                dir="ltr"
                value={returnDate}
                min={invoice?.invoiceDate}
                onChange={(e) => {
                  touch();
                  setReturnDate(e.target.value);
                }}
                aria-invalid={Boolean(show(errors.date)) || undefined}
                className={cn(inputBase, "h-10 px-3", invalidClass(Boolean(show(errors.date))))}
              />
              <FieldError message={show(errors.date)} />
            </label>
          </SectionCard>

          <SectionCard
            step={2}
            icon={Boxes}
            title={tsr(locale, "srh.f.s.lines")}
            bodyClassName="p-0"
            action={
              lines.length > 0 ? (
                <span className="flex gap-1">
                  <button
                    type="button"
                    className="am-focus-ring rounded-[7px] px-2 py-1 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
                    onClick={() => {
                      touch();
                      setLines((prev) => prev.map((l) => ({ ...l, qty: l.eligible > 0 ? String(l.eligible) : l.qty })));
                    }}
                  >
                    {tsr(locale, "srh.f.all")}
                  </button>
                  <button
                    type="button"
                    className="am-focus-ring rounded-[7px] px-2 py-1 text-[11.5px] font-bold text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)]"
                    onClick={() => {
                      touch();
                      setLines((prev) => prev.map((l) => ({ ...l, qty: "" })));
                    }}
                  >
                    {tsr(locale, "srh.f.none")}
                  </button>
                </span>
              ) : null
            }
          >
            {!invoice ? (
              <p className="flex items-center justify-center gap-2 px-4 py-8 text-[12.5px] font-medium text-[var(--am-text-secondary)]">
                <ReceiptText className="size-4 text-[var(--am-blue-700)]" aria-hidden />
                {tsr(locale, "srh.f.pickInvoice")}
              </p>
            ) : lines.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tsr(locale, "srh.f.noEligible")}</p>
            ) : (
              <ul className="divide-y divide-[var(--am-border-default)]">
                {parsed.map((l) => {
                  const err = show(errors.line[l.itemId]);
                  const on = l.filled && l.qtyNum > 0;
                  return (
                    <li
                      key={l.itemId}
                      className={cn(
                        "grid gap-3 px-4 py-3 am-transition-colors md:grid-cols-[minmax(0,1fr)_7.5rem_auto] md:items-start",
                        on && "bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))]",
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <ItemThumb src={l.imageSrc} code={l.itemCode} size={36} />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? l.nameAr : l.nameEn}</p>
                          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-[var(--am-text-muted)]">
                            <span className="font-mono" dir="ltr">
                              {l.itemCode}
                            </span>
                            <span>
                              {tsr(locale, "srh.f.col.sold")}: <span className="tabular-nums text-[var(--am-text-secondary)]">{formatCount(l.sold, locale)}</span>
                            </span>
                            <span>
                              {tsr(locale, "srh.f.col.eligible")}:{" "}
                              <span className={cn("tabular-nums", l.eligible > 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]")}>
                                {formatCount(l.eligible, locale)}
                              </span>
                            </span>
                            <span dir="ltr">{tsrf(locale, "srh.f.unitNet", { v: money(l.unitNet) })}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <div className="relative">
                          <input
                            dir="ltr"
                            inputMode="decimal"
                            aria-label={`${tsr(locale, "srh.f.col.qty")} — ${l.itemCode}`}
                            placeholder="0"
                            value={l.qty}
                            disabled={l.eligible <= 0 && !l.filled}
                            aria-invalid={Boolean(err) || undefined}
                            onChange={(e) => patchLine(l.itemId, { qty: e.target.value })}
                            className={cn(inputBase, "h-10 pe-12 ps-3 text-end font-bold tabular-nums disabled:opacity-50", invalidClass(Boolean(err)))}
                          />
                          <button
                            type="button"
                            className="am-focus-ring absolute end-1 top-1/2 -translate-y-1/2 rounded-[7px] px-1.5 py-1 text-[10.5px] font-extrabold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)] disabled:opacity-40"
                            disabled={l.eligible <= 0}
                            onClick={() => patchLine(l.itemId, { qty: String(l.eligible) })}
                          >
                            {tsr(locale, "srh.f.all")}
                          </button>
                        </div>
                        <FieldError message={err} />
                        {on && !err ? (
                          <span className="text-end text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                            {money(l.unitNet * l.qtyNum)}
                          </span>
                        ) : null}
                      </div>
                      <div role="radiogroup" aria-label={`${tsr(locale, "srh.f.col.condition")} — ${l.itemCode}`} className="flex flex-wrap gap-1 md:flex-col lg:flex-row">
                        {RETURN_CONDITIONS.map((c) => {
                          const selected = l.condition === c;
                          return (
                            <button
                              key={c}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => patchLine(l.itemId, { condition: c })}
                              className={cn(
                                "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[11.5px] font-bold am-transition-colors",
                                selected ? CONDITION_TONE[c].selected : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                              )}
                            >
                              <span className={cn("size-2 rounded-full", CONDITION_TONE[c].dot)} aria-hidden />
                              {tsr(locale, `srh.condition.${c}`)}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {show(errors.lines) ? (
              <div className="border-t border-[var(--am-border-default)] px-4 py-2">
                <FieldError message={errors.lines} />
              </div>
            ) : null}
          </SectionCard>

          <SectionCard step={3} icon={NotebookPen} title={tsr(locale, "srh.f.s.details")} bodyClassName="grid gap-3">
            <label className="flex flex-col gap-1">
              <Label required>{tsr(locale, "srh.f.reason")}</Label>
              <input
                value={reason}
                maxLength={160}
                onChange={(e) => {
                  touch();
                  setReason(e.target.value);
                }}
                placeholder={tsr(locale, "srh.f.reasonPh")}
                aria-invalid={Boolean(show(errors.reason)) || undefined}
                className={cn(inputBase, "h-10 px-3", invalidClass(Boolean(show(errors.reason))))}
              />
              <FieldError message={show(errors.reason)} />
            </label>
            <label className="flex flex-col gap-1">
              <Label>{tsr(locale, "srh.f.notes")}</Label>
              <textarea
                rows={2}
                value={notes}
                maxLength={500}
                onChange={(e) => {
                  touch();
                  setNotes(e.target.value);
                }}
                placeholder={tsr(locale, "srh.f.notesPh")}
                className={cn(inputBase, "min-h-[64px] resize-y border-[var(--am-border-default)] px-3 py-2.5")}
              />
            </label>
            <p className="flex items-start gap-1.5 text-[11.5px] font-medium text-[var(--am-text-muted)] lg:hidden">
              <Warehouse className="mt-0.5 size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              {tsr(locale, "srh.f.rule")}
            </p>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
