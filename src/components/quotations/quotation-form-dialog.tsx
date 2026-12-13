"use client";

"use no memo";

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { Boxes, CalendarRange, Check, CircleAlert, FileText, NotebookPen, Plus, ShieldAlert, Trash2, UserRound } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { SalespersonPicker } from "@/components/salespeople/salesperson-field";
import { EntitySelect } from "@/components/forms/entity-select";
import { ItemThumb } from "@/components/warehouses/warehouses-shared";
import { quotationErrorMessage } from "@/i18n/quotations";
import { tqh, tqhf } from "@/i18n/quotations-hub";
import { rulesRequiringApproval } from "@/lib/approvals-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { catalogSellUnitPrice, catalogSellUnitPriceString } from "@/lib/catalog-sell-price";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatMoneyExact, formatShare } from "@/lib/format";
import { getItemById, useItems } from "@/lib/items-store";
import { createQuotation, QuotationError, updateQuotation } from "@/lib/quotations-store";
import { useLocale } from "@/providers/locale-provider";
import type { QuotationRecord } from "@/types/quotation";

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
type Currency = "USD" | "EGP";
interface LineDraft {
  key: string;
  itemId: string;
  quantity: string;
  unitPrice: string;
  discount: string;
}

const VALIDITY_PRESETS = [7, 15, 30] as const;

function newLine(): LineDraft {
  return { key: `ql-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, itemId: "", quantity: "1", unitPrice: "", discount: "0" };
}

function addDays(iso: string, days: number): string {
  const t = Date.parse(`${iso}T12:00:00Z`);
  return new Date(t + days * 86_400_000).toISOString().slice(0, 10);
}

function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

const inputBase =
  "am-focus-ring w-full rounded-[10px] border bg-[var(--am-surface-raised)] text-[13px] text-[var(--am-text-primary)] am-transition-colors placeholder:text-[var(--am-text-muted)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))] focus:border-[var(--am-blue-700)]";

function invalidClass(invalid?: boolean) {
  return invalid ? "border-[var(--am-danger-600)] bg-[color-mix(in_srgb,var(--am-danger-600)_4%,var(--am-surface-raised))]" : "border-[var(--am-border-default)]";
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

function SectionCard({ step, icon: Icon, title, children, bodyClassName }: { step: number; icon: IconType; title: string; children: ReactNode; bodyClassName?: string }) {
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
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export interface QuotationFormDialogProps {
  open: boolean;
  /** Draft being edited (or a source to duplicate when `duplicate` is set). */
  record?: QuotationRecord;
  duplicate?: boolean;
  initialCustomerId?: string;
  onClose: () => void;
  onSaved: (id: string, mode: "created" | "updated") => void;
}

export function QuotationFormDialog(props: QuotationFormDialogProps) {
  if (!props.open) return null;
  return <QuotationFormSession key={`${props.record?.id ?? "new"}:${props.duplicate ? "dup" : ""}:${props.initialCustomerId ?? ""}`} {...props} />;
}

function QuotationFormSession({ record, duplicate, initialCustomerId, onClose, onSaved }: QuotationFormDialogProps) {
  const { locale } = useLocale();
  const customers = useCustomers();
  const items = useItems();
  const editing = Boolean(record) && !duplicate;
  const today = todayIsoDate();

  const activeCustomers = customers.filter((c) => c.status === "active");
  const [customerId, setCustomerId] = useState(() => {
    if (record) return record.customerId;
    if (initialCustomerId && activeCustomers.some((c) => c.id === initialCustomerId)) return initialCustomerId;
    return "";
  });
  const [salespersonId, setSalespersonId] = useState(record?.salespersonId ?? "");
  const [currency, setCurrency] = useState<Currency>(record?.currency ?? "EGP");
  const [quoteDate, setQuoteDate] = useState(editing ? record!.quoteDate : today);
  const [validUntil, setValidUntil] = useState(() => {
    if (editing) return record!.validUntil;
    if (record) return addDays(today, Math.max(1, dayDiff(record.quoteDate, record.validUntil)));
    return addDays(today, 15);
  });
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [lines, setLines] = useState<LineDraft[]>(() =>
    record
      ? record.lines.map((l) => ({ ...newLine(), itemId: l.itemId, quantity: String(l.quantity), unitPrice: String(l.unitPrice), discount: String(l.discount) }))
      : [newLine()],
  );
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const guard = useRef(false);

  const customer = customers.find((c) => c.id === customerId);
  const money = (v: number) => formatMoneyExact(v, currency, locale);

  const customerOptions = activeCustomers.map((c) => ({
    id: c.id,
    label: locale === "ar" ? c.nameAr : c.nameEn,
    secondary: c.code,
    keywords: `${c.nameEn} ${c.nameAr} ${c.code} ${c.phone}`,
  }));
  const activeItems = items.filter((i) => i.status === "active");
  const itemOptions = activeItems.map((i) => ({
    id: i.id,
    label: locale === "ar" ? i.nameAr : i.nameEn,
    secondary: i.itemCode,
    keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr}`,
  }));

  const parsed = lines.map((l) => {
    const qty = Number(l.quantity);
    const price = Number(l.unitPrice);
    const disc = Number(l.discount || 0);
    const gross = Number.isFinite(qty) && Number.isFinite(price) ? qty * price : 0;
    const net = Math.max(0, gross - (Number.isFinite(disc) ? disc : 0));
    return { ...l, qty, price, disc, gross, net };
  });
  const filled = parsed.filter((l) => l.itemId);
  const gross = filled.reduce((s, l) => s + l.gross, 0);
  const total = filled.reduce((s, l) => s + l.net, 0);
  const discount = Math.max(0, gross - total);
  const discountPct = gross > 0 ? Math.round((discount / gross) * 10000) / 100 : 0;
  const units = filled.reduce((s, l) => s + (Number.isFinite(l.qty) ? l.qty : 0), 0);
  const approvalRule =
    discountPct > 0 ? [...rulesRequiringApproval("discount_above_threshold", { proposedNumeric: discountPct })].sort((a, b) => (b.threshold ?? 0) - (a.threshold ?? 0))[0] : undefined;

  const errors = (() => {
    const e: { customer?: string; date?: string; valid?: string; lines?: string; line: Record<string, { item?: string; qty?: string; price?: string; discount?: string }> } = { line: {} };
    if (!customer || customer.status !== "active") e.customer = tqh(locale, "qth.f.err.customer");
    if (!quoteDate) e.date = tqh(locale, "qth.f.err.date");
    if (!validUntil) e.valid = tqh(locale, "qth.f.err.valid");
    else if (quoteDate && validUntil < quoteDate) e.valid = tqh(locale, "qth.f.err.validBefore");
    const seen = new Set<string>();
    for (const l of parsed) {
      const le: { item?: string; qty?: string; price?: string; discount?: string } = {};
      if (!l.itemId) le.item = tqh(locale, "qth.f.err.item");
      else if (seen.has(l.itemId)) le.item = tqh(locale, "qth.f.err.dup");
      if (l.itemId) seen.add(l.itemId);
      if (!Number.isFinite(l.qty) || l.qty <= 0) le.qty = tqh(locale, "qth.f.err.qty");
      if (!Number.isFinite(l.price) || l.price <= 0) le.price = tqh(locale, "qth.f.err.price");
      if (!Number.isFinite(l.disc) || l.disc < 0 || (l.gross > 0 && l.disc > l.gross)) le.discount = tqh(locale, "qth.f.err.discount");
      if (Object.keys(le).length) e.line[l.key] = le;
    }
    if (lines.length === 0) e.lines = tqh(locale, "qth.f.err.lines");
    return e;
  })();
  const hasErrors = Boolean(errors.customer || errors.date || errors.valid || errors.lines || Object.keys(errors.line).length);
  const show = <T,>(v: T) => (submitted ? v : undefined);

  function touch() {
    setDirty(true);
    setConfirmDiscard(false);
    setSaveError("");
  }

  function patchLine(key: string, patch: Partial<LineDraft>) {
    touch();
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, ...patch };
        if (patch.itemId !== undefined) {
          const price = catalogSellUnitPriceString(getItemById(patch.itemId), currency);
          if (price != null) next.unitPrice = price;
        }
        return next;
      }),
    );
  }

  function changeCurrency(c: Currency) {
    if (c === currency) return;
    touch();
    setCurrency(c);
    setLines((prev) =>
      prev.map((l) => {
        if (!l.itemId) return l;
        const price = catalogSellUnitPriceString(getItemById(l.itemId), c);
        return price != null ? { ...l, unitPrice: price, discount: "0" } : l;
      }),
    );
    setNotice(tqhf(locale, "qth.f.currencyChanged", { c }));
  }

  function requestClose() {
    if (!dirty) return true;
    setConfirmDiscard(true);
    return false;
  }

  function save() {
    setSubmitted(true);
    if (hasErrors || guard.current) return;
    guard.current = true;
    setSubmitting(true);
    const values = {
      customerId,
      salespersonId,
      quoteDate,
      validUntil,
      currency,
      notes,
      lines: lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount || "0" })),
    };
    try {
      if (editing && record) onSaved(updateQuotation(record.id, values).id, "updated");
      else onSaved(createQuotation(values).id, "created");
    } catch (err) {
      const code = err instanceof QuotationError ? err.code : err instanceof Error ? err.message : "generic";
      setSaveError(quotationErrorMessage(locale, code));
    } finally {
      guard.current = false;
      setSubmitting(false);
    }
  }

  const validityDays = quoteDate && validUntil ? dayDiff(quoteDate, validUntil) : null;

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-[var(--am-warning-600)]">
        <CircleAlert className="size-4" aria-hidden />
        {tqh(locale, "qth.f.discardBody")}
      </span>
      <div className="flex gap-2">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDiscard(false)}>
          {tqh(locale, "qth.f.keepEditing")}
        </button>
        <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={onClose}>
          {tqh(locale, "qth.f.discard")}
        </button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="hidden max-w-[28rem] text-[11.5px] font-medium text-[var(--am-text-muted)] lg:inline">{tqh(locale, "qth.f.rule")}</span>
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => requestClose() && onClose()}>
          {tqh(locale, "qth.f.cancel")}
        </button>
        <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={submitting} onClick={save}>
          <Check className="size-4" aria-hidden />
          {tqh(locale, editing ? "qth.f.saveChanges" : "qth.f.save")}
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
      icon={<FileText className="size-5" aria-hidden />}
      title={editing && record ? tqhf(locale, "qth.f.editTitle", { n: record.number }) : tqh(locale, "qth.f.newTitle")}
      subtitle={customer ? <span className="font-bold text-white">{locale === "ar" ? customer.nameAr : customer.nameEn}</span> : tqh(locale, "qth.tagline")}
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
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="relative bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-4 py-3.5 text-white">
              <span className="absolute -end-6 -top-10 size-28 rounded-full border border-white/15" aria-hidden />
              <p className="relative text-[10.5px] font-semibold uppercase tracking-[0.04em] text-white/70">{tqh(locale, "qth.f.sum.total")}</p>
              <p className="relative mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight" dir="ltr">
                {money(total)}
              </p>
              <p className="relative mt-1 flex items-center gap-1.5 text-[11.5px] text-white/80">
                <UserRound className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{customer ? (locale === "ar" ? customer.nameAr : customer.nameEn) : "—"}</span>
              </p>
            </div>
            <dl className="flex flex-col divide-y divide-[var(--am-border-default)] px-3.5 py-1 text-[12px]">
              {[
                { k: "qth.f.sum.items" as const, v: formatCount(filled.length, locale) },
                { k: "qth.f.sum.units" as const, v: formatCount(units, locale) },
                { k: "qth.f.sum.gross" as const, v: money(gross) },
                { k: "qth.f.sum.discount" as const, v: `${money(discount)} · ${formatShare(discountPct, locale)}` },
              ].map((x) => (
                <div key={x.k} className="flex items-center justify-between gap-2 py-2">
                  <dt className="text-[var(--am-text-muted)]">{tqh(locale, x.k)}</dt>
                  <dd className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {x.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          {approvalRule ? (
            <p className="flex items-start gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] p-3 text-[11.5px] font-semibold text-[var(--am-text-primary)]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {tqhf(locale, "qth.f.approval", { pct: formatShare(discountPct, locale), rule: approvalRule.code })}
            </p>
          ) : null}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          {saveError ? (
            <p role="alert" className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {saveError}
            </p>
          ) : null}

          <SectionCard step={1} icon={CalendarRange} title={tqh(locale, "qth.f.s.customer")} bodyClassName="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <Label required>{tqh(locale, "qth.f.customer")}</Label>
              <EntitySelect
                quickCreate="customer"
                className="w-full"
                label={tqh(locale, "qth.f.customer")}
                value={customerId}
                onChange={(id) => {
                  touch();
                  setCustomerId(id);
                }}
                options={customerOptions}
                placeholder="—"
                searchPlaceholder={tqh(locale, "qth.f.customerSearch")}
                invalid={Boolean(show(errors.customer))}
              />
              <FieldError message={show(errors.customer)} />
            </label>
            <div className="flex flex-col gap-1">
              <Label>{tqh(locale, "qth.f.salesperson")}</Label>
              <SalespersonPicker
                className="w-full"
                value={salespersonId}
                onChange={(id) => {
                  touch();
                  setSalespersonId(id);
                }}
              />
            </div>
            <label className="flex flex-col gap-1">
              <Label required>{tqh(locale, "qth.f.quoteDate")}</Label>
              <input
                type="date"
                dir="ltr"
                value={quoteDate}
                onChange={(e) => {
                  touch();
                  setQuoteDate(e.target.value);
                }}
                className={cn(inputBase, "h-10 px-3", invalidClass(Boolean(show(errors.date))))}
              />
              <FieldError message={show(errors.date)} />
            </label>
            <div className="flex flex-col gap-1">
              <Label>{tqh(locale, "qth.f.currency")}</Label>
              <div role="radiogroup" aria-label={tqh(locale, "qth.f.currency")} className="grid h-10 grid-cols-2 gap-1 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1">
                {(["USD", "EGP"] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={currency === c}
                    onClick={() => changeCurrency(c)}
                    className={cn(
                      "am-focus-ring rounded-[7px] text-[12.5px] font-extrabold am-transition-colors",
                      currency === c ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]" : "text-[var(--am-text-secondary)]",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex flex-col gap-1">
              <Label required>{tqh(locale, "qth.f.validUntil")}</Label>
              <input
                type="date"
                dir="ltr"
                value={validUntil}
                min={quoteDate || undefined}
                onChange={(e) => {
                  touch();
                  setValidUntil(e.target.value);
                }}
                className={cn(inputBase, "h-10 px-3", invalidClass(Boolean(show(errors.valid))))}
              />
              <FieldError message={show(errors.valid)} />
            </label>
            <div className="flex flex-col gap-1">
              <Label>{tqh(locale, "qth.f.validity")}</Label>
              <div className="flex h-10 items-center gap-1">
                {VALIDITY_PRESETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      touch();
                      setValidUntil(addDays(quoteDate || today, d));
                    }}
                    className={cn(
                      "am-focus-ring h-8 flex-1 rounded-[8px] border text-[11.5px] font-bold am-transition-colors",
                      validityDays === d
                        ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                        : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                    )}
                  >
                    {tqhf(locale, "qth.f.days", { n: formatCount(d, locale) })}
                  </button>
                ))}
              </div>
            </div>
          </SectionCard>

          <SectionCard step={2} icon={Boxes} title={tqh(locale, "qth.f.s.lines")} bodyClassName="flex flex-col gap-2.5">
            {notice ? <p className="rounded-[8px] bg-[var(--am-blue-100)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--am-blue-700)]">{notice}</p> : null}
            <div className="hidden grid-cols-[minmax(0,1fr)_5rem_7rem_6.5rem_7rem_2.5rem] gap-2 px-1 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)] md:grid">
              <span>{tqh(locale, "qth.f.item")}</span>
              <span className="text-end">{tqh(locale, "qth.f.qty")}</span>
              <span className="text-end">{tqh(locale, "qth.f.price")}</span>
              <span className="text-end">{tqh(locale, "qth.f.discount")}</span>
              <span className="text-end">{tqh(locale, "qth.f.lineTotal")}</span>
              <span />
            </div>
            {parsed.map((l) => {
              const err = show(errors.line[l.key]);
              const item = l.itemId ? getItemById(l.itemId) : undefined;
              const catalog = item ? catalogSellUnitPrice(item, currency) : null;
              return (
                <div key={l.key} className="grid gap-2 rounded-[10px] border border-[var(--am-border-default)] p-2.5 md:grid-cols-[minmax(0,1fr)_5rem_7rem_6.5rem_7rem_2.5rem] md:items-start md:border-0 md:p-0">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      {item ? <ItemThumb src={item.imageSrc} code={item.itemCode} /> : null}
                      <EntitySelect
                        quickCreate="item"
                        className="w-full min-w-0"
                        label={tqh(locale, "qth.f.item")}
                        value={l.itemId}
                        onChange={(id) => patchLine(l.key, { itemId: id })}
                        options={itemOptions}
                        placeholder={tqh(locale, "qth.f.item")}
                        searchPlaceholder={tqh(locale, "qth.f.itemSearch")}
                        invalid={Boolean(err?.item)}
                        scannable
                      />
                    </div>
                    {item ? (
                      <span className="flex flex-wrap gap-x-2.5 text-[11px] font-semibold text-[var(--am-text-muted)]">
                        <span className="font-mono" dir="ltr">
                          {item.itemCode}
                        </span>
                        <span dir="ltr">{catalog != null ? tqhf(locale, "qth.f.catalogPrice", { v: money(catalog) }) : tqhf(locale, "qth.f.noCatalogPrice", { c: currency })}</span>
                      </span>
                    ) : null}
                    <FieldError message={err?.item} />
                  </div>
                  {(
                    [
                      { k: "quantity", label: tqh(locale, "qth.f.qty"), err: err?.qty },
                      { k: "unitPrice", label: tqh(locale, "qth.f.price"), err: err?.price },
                      { k: "discount", label: tqh(locale, "qth.f.discount"), err: err?.discount },
                    ] as const
                  ).map((f) => (
                    <label key={f.k} className="flex flex-col gap-1">
                      <span className="text-[11px] font-bold text-[var(--am-text-muted)] md:sr-only">{f.label}</span>
                      <input
                        dir="ltr"
                        inputMode="decimal"
                        aria-label={f.label}
                        value={l[f.k]}
                        onChange={(e) => patchLine(l.key, { [f.k]: e.target.value })}
                        className={cn(inputBase, "h-10 px-2.5 text-end font-bold tabular-nums", invalidClass(Boolean(f.err)))}
                      />
                      <FieldError message={f.err} />
                    </label>
                  ))}
                  <span className="flex h-10 items-center justify-end text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {money(l.net)}
                  </span>
                  <button
                    type="button"
                    className="am-focus-ring inline-flex h-10 items-center justify-center gap-1 rounded-[10px] text-[var(--am-danger-600)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_8%,transparent)] disabled:opacity-30"
                    disabled={lines.length <= 1}
                    onClick={() => {
                      touch();
                      setLines((prev) => prev.filter((x) => x.key !== l.key));
                    }}
                    aria-label={tqh(locale, "qth.f.removeLine")}
                    title={tqh(locale, "qth.f.removeLine")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                    <span className="text-[12px] font-semibold md:hidden">{tqh(locale, "qth.f.removeLine")}</span>
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="am-focus-ring inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))] text-[12.5px] font-bold text-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_5%,transparent)]"
              onClick={() => {
                touch();
                setLines((prev) => [...prev, newLine()]);
              }}
            >
              <Plus className="size-4" aria-hidden />
              {tqh(locale, "qth.f.addLine")}
            </button>
            <FieldError message={show(errors.lines)} />
          </SectionCard>

          <SectionCard step={3} icon={NotebookPen} title={tqh(locale, "qth.f.s.notes")}>
            <label className="flex flex-col gap-1">
              <Label>{tqh(locale, "qth.f.notes")}</Label>
              <textarea
                rows={3}
                value={notes}
                maxLength={600}
                onChange={(e) => {
                  touch();
                  setNotes(e.target.value);
                }}
                placeholder={tqh(locale, "qth.f.notesPh")}
                className={cn(inputBase, "min-h-[72px] resize-y border-[var(--am-border-default)] px-3 py-2.5")}
              />
            </label>
          </SectionCard>
        </div>
      </form>
    </ModalDialog>
  );
}
