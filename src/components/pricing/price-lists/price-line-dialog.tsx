"use client";

"use no memo";

import { useRef, useState } from "react";
import {
  ArrowRight,
  Boxes,
  CalendarCheck2,
  CalendarX2,
  Check,
  CircleDollarSign,
  Clock,
  EyeOff,
  Info,
  NotebookPen,
  Pencil,
  Percent,
  Plus,
  Send,
  ShieldCheck,
  Tag,
  TagIcon,
} from "lucide-react";

import {
  CurrencyChip,
  DeltaBadge,
  formatFx,
  formatPct,
  formatUnitPrice,
  listName,
  partyName,
  priceListErrorMessage,
  SegmentedTabs,
} from "@/components/pricing/price-lists/price-lists-shared";
import {
  DiscardFooter,
  ErrorBanner,
  Field,
  IconInput,
  inputBase,
  invalidClass,
  SectionCard,
  ShortcutHint,
} from "@/components/pricing/price-lists/price-form-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { tpl, tplf } from "@/i18n/price-lists-hub";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { useItems } from "@/lib/items-store";
import {
  catalogPriceIn,
  changePct,
  costIn,
  marginOnCost,
} from "@/lib/price-lists-overview";
import {
  approvedFxRate,
  egpFromUsd,
  getPriceListById,
  PriceListError,
  priceChangeGate,
  priceFromMargin,
  savePriceListLine,
  type SavePriceLineResult,
} from "@/lib/price-lists-store";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useLocale } from "@/providers/locale-provider";
import type { PriceList, PricingCurrency } from "@/types/pricing";

const REASON_MAX = 240;

interface PriceLineDialogProps {
  open: boolean;
  list: PriceList;
  /** Set when changing an existing line. */
  itemId?: string | null;
  onClose: () => void;
  onSaved: (result: SavePriceLineResult) => void;
}

export function PriceLineDialog(props: PriceLineDialogProps) {
  if (!props.open) return null;
  return (
    <PriceLineSession
      key={`${props.list.id}:${props.itemId ?? "new"}`}
      {...props}
    />
  );
}

interface FormState {
  itemId: string;
  price: string;
  currency: PricingCurrency;
  effectiveFrom: string;
  effectiveTo: string;
  reason: string;
}

function PriceLineSession({
  list,
  itemId,
  onClose,
  onSaved,
}: PriceLineDialogProps) {
  const { locale } = useLocale();
  const items = useItems();
  const persona = useDemoPersona();
  const canSeeCost = canViewCostClass("item_cost", persona);
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(itemId);
  const fx = approvedFxRate();

  const initialLine = itemId
    ? list.items.find((l) => l.itemId === itemId)
    : undefined;
  const [initial, setInitial] = useState<FormState>(() => ({
    itemId: itemId ?? "",
    price: initialLine ? String(initialLine.price) : "",
    currency: initialLine?.currency ?? list.currency,
    effectiveFrom: todayIsoDate(),
    effectiveTo: initialLine?.effectiveTo ?? "",
    reason: "",
  }));
  const [values, setValues] = useState<FormState>(initial);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Live list (the parent snapshot may be stale after "save & add another").
  const live = getPriceListById(list.id) ?? list;
  const item = items.find((i) => i.id === values.itemId);
  const existing = live.items.find((l) => l.itemId === values.itemId);
  const pendingForItem = (live.pending ?? []).some(
    (p) => p.itemId === values.itemId,
  );
  const priceNum = values.price.trim() === "" ? NaN : Number(values.price);
  const priceValid = Number.isFinite(priceNum) && priceNum >= 0;
  const gate =
    item && priceValid
      ? priceChangeGate(live, item.id, priceNum, values.currency)
      : null;
  const needsApproval = gate?.status === "required";

  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!values.itemId) errors.itemId = tpl(locale, "pl.e.item");
  else if (pendingForItem) errors.itemId = tpl(locale, "pl.e.pending");
  if (!priceValid) errors.price = tpl(locale, "pl.e.price");
  if (!values.effectiveFrom)
    errors.effectiveFrom = tpl(locale, "pl.e.required");
  if (values.effectiveTo && values.effectiveTo < values.effectiveFrom)
    errors.effectiveTo = tpl(locale, "pl.e.dates");
  if (needsApproval && !values.reason.trim())
    errors.reason = tpl(locale, "pl.e.reason");
  if (values.reason.trim().length > REASON_MAX)
    errors.reason = `${REASON_MAX}+`;
  const show = (k: keyof FormState) =>
    submitted ? errors[k] : k === "effectiveTo" ? errors[k] : undefined;
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  // §27 calculators.
  const catalog = catalogPriceIn(item, values.currency, fx);
  const fxCalc =
    values.currency === "EGP" && item && item.sellUsd > 0
      ? egpFromUsd(item.sellUsd, fx)
      : null;
  const cost = canSeeCost ? costIn(item, values.currency, fx) : null;
  const marginPct =
    item?.targetMarginPct && item.targetMarginPct > 0
      ? item.targetMarginPct
      : (live.defaultMarginPct ?? null);
  const marginCalc =
    cost != null && marginPct != null ? priceFromMargin(cost, marginPct) : null;
  const calcs = [
    live.basis === "fx_linked" && fxCalc != null
      ? {
          id: "fx",
          value: fxCalc,
          label: tplf(locale, "pl.p.calcFx", {
            usd: item!.sellUsd.toFixed(2),
            fx: formatFx(fx, locale),
          }),
        }
      : null,
    marginCalc != null
      ? {
          id: "margin",
          value: marginCalc,
          label: tplf(locale, "pl.p.calcMargin", {
            cost: cost!.toFixed(2),
            margin: String(marginPct),
          }),
        }
      : null,
    live.basis !== "fx_linked" && fxCalc != null
      ? {
          id: "fx",
          value: fxCalc,
          label: tplf(locale, "pl.p.calcFx", {
            usd: item!.sellUsd.toFixed(2),
            fx: formatFx(fx, locale),
          }),
        }
      : null,
    catalog != null
      ? {
          id: "catalog",
          value: catalog,
          label: tpl(locale, "pl.p.calcCatalog"),
        }
      : null,
  ].filter((c): c is { id: string; value: number; label: string } => c != null);

  const itemOptions = items
    .filter((i) => i.status === "active" || i.id === values.itemId)
    .map((i) => ({
      id: i.id,
      label: i.itemCode,
      secondary: partyName(locale, i.nameEn, i.nameAr),
      keywords: `${i.itemCode} ${i.nameEn} ${i.nameAr} ${i.partNumber ?? ""} ${i.oemNumber ?? ""} ${i.barcode ?? ""}`,
    }));

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setConfirmDiscard(false);
    setSaveError("");
    setValues((v) => ({ ...v, [key]: value }));
  }

  function requestClose(): boolean {
    if (submitting) return false;
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return false;
    }
    return true;
  }

  function save(addAnother: boolean) {
    if (submitting) return;
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(errors).length > 0) {
      formRef.current
        ?.querySelector<HTMLElement>("[aria-invalid='true']")
        ?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const result = savePriceListLine({
        listId: live.id,
        itemId: values.itemId,
        price: priceNum,
        currency: values.currency,
        effectiveFrom: values.effectiveFrom,
        effectiveTo: values.effectiveTo || null,
        reason: values.reason.trim(),
      });
      onSaved(result);
      if (addAnother && !isEdit) {
        const next: FormState = {
          ...values,
          itemId: "",
          price: "",
          reason: "",
        };
        setInitial(next);
        setValues(next);
        setSubmitted(false);
        return;
      }
      onClose();
    } catch (err) {
      setSaveError(
        priceListErrorMessage(
          locale,
          err instanceof PriceListError ? err.code : "",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const delta =
    existing && priceValid && existing.currency === values.currency
      ? changePct(existing.price, priceNum)
      : gate?.changePct != null && existing
        ? gate.changePct
        : null;
  const newMargin = priceValid ? marginOnCost(priceNum, cost) : null;
  const vsCatalog =
    priceValid && catalog != null ? changePct(catalog, priceNum) : null;

  const footer = confirmDiscard ? (
    <DiscardFooter
      onKeep={() => setConfirmDiscard(false)}
      onDiscard={onClose}
    />
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <ShortcutHint />
      <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
        <button
          type="button"
          className="am-btn am-btn--secondary am-focus-ring"
          onClick={() => requestClose() && onClose()}
        >
          {tpl(locale, "pl.f.cancel")}
        </button>
        {!isEdit && !needsApproval ? (
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring"
            disabled={submitting}
            onClick={() => save(true)}
          >
            <Plus className="size-4" aria-hidden />
            {tpl(locale, "pl.p.saveAnother")}
          </button>
        ) : null}
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring"
          disabled={submitting}
          onClick={() => save(false)}
        >
          {needsApproval ? (
            <Send className="size-4" aria-hidden />
          ) : (
            <Check className="size-4" aria-hidden />
          )}
          {tpl(locale, needsApproval ? "pl.p.submit" : "pl.p.save")}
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
      icon={
        isEdit ? (
          <Pencil className="size-[18px]" aria-hidden />
        ) : (
          <TagIcon className="size-5" aria-hidden />
        )
      }
      title={tpl(locale, isEdit ? "pl.p.title.edit" : "pl.p.title.add")}
      subtitle={
        <span dir="auto">
          <span dir="ltr" className="font-bold text-white">
            {live.code}
          </span>
          {" · "}
          {listName(locale, live)}
          {item ? (
            <>
              {" · "}
              <span dir="ltr">{item.itemCode}</span>
            </>
          ) : null}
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
          save(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            save(false);
          }
        }}
        className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]"
      >
        <div className="flex min-w-0 flex-col gap-3.5">
          <ErrorBanner message={saveError} />

          <SectionCard
            step={1}
            total={3}
            icon={Boxes}
            title={tpl(locale, "pl.p.section.item")}
            className="sm:grid-cols-1"
          >
            <Field
              label={tpl(locale, "pl.p.item")}
              required
              error={
                show("itemId") ?? (pendingForItem ? errors.itemId : undefined)
              }
              hint={
                existing && !isEdit ? tpl(locale, "pl.p.onList") : undefined
              }
            >
              <EntitySelect
                quickCreate="item"
                invalid={Boolean(show("itemId"))}
                className="w-full"
                label={tpl(locale, "pl.p.item")}
                placeholder={tpl(locale, "pl.p.itemPh")}
                searchPlaceholder={tpl(locale, "pl.p.itemPh")}
                value={values.itemId}
                options={itemOptions}
                disabled={isEdit}
                onChange={(id) => {
                  const line = live.items.find((l) => l.itemId === id);
                  setConfirmDiscard(false);
                  setSaveError("");
                  setValues((v) => ({
                    ...v,
                    itemId: id,
                    currency: line?.currency ?? v.currency,
                    price: line ? String(line.price) : v.price,
                    effectiveTo: line?.effectiveTo ?? v.effectiveTo,
                  }));
                }}
              />
            </Field>
            {item ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2 text-[11.5px] text-[var(--am-text-secondary)]">
                <span className="min-w-0 truncate font-bold text-[var(--am-text-primary)]">
                  {partyName(locale, item.nameEn, item.nameAr)}
                </span>
                {item.partNumber ? (
                  <span dir="ltr" className="font-mono">
                    {item.partNumber}
                  </span>
                ) : null}
                <span>
                  USD{" "}
                  <b className="tabular-nums text-[var(--am-text-primary)]">
                    {item.sellUsd ? item.sellUsd.toFixed(2) : "—"}
                  </b>
                </span>
                <span>
                  EGP{" "}
                  <b className="tabular-nums text-[var(--am-text-primary)]">
                    {item.sellEgp ? item.sellEgp.toFixed(2) : "—"}
                  </b>
                </span>
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            step={2}
            total={3}
            icon={CircleDollarSign}
            title={tpl(locale, "pl.p.section.price")}
          >
            <Field
              label={tpl(locale, "pl.p.price")}
              required
              error={show("price")}
            >
              <IconInput
                icon={Tag}
                inputMode="decimal"
                dir="ltr"
                aria-label={tpl(locale, "pl.p.price")}
                className="text-[15px] font-bold tabular-nums"
                value={values.price}
                invalid={Boolean(show("price"))}
                onChange={(e) =>
                  set("price", e.target.value.replace(/[^\d.]/g, ""))
                }
                placeholder="0.00"
                suffix={values.currency}
              />
            </Field>
            <Field label={tpl(locale, "pl.p.currency")}>
              <SegmentedTabs
                value={values.currency}
                onChange={(c) => set("currency", c)}
                label={tpl(locale, "pl.p.currency")}
                options={[
                  { id: "USD", label: "USD" },
                  { id: "EGP", label: "EGP" },
                ]}
              />
            </Field>
            <Field label={tpl(locale, "pl.p.calc")} className="sm:col-span-2">
              {calcs.length === 0 ? (
                <p className="text-[11.5px] text-[var(--am-text-muted)]">
                  {item ? tpl(locale, "pl.p.calcNone") : "—"}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {calcs.map((c) => {
                    const active =
                      priceValid && Math.abs(priceNum - c.value) < 0.005;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => set("price", c.value.toFixed(2))}
                        className={cn(
                          "am-focus-ring inline-flex items-center gap-2 rounded-[9px] border px-2.5 py-1.5 text-start am-transition-colors",
                          active
                            ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]"
                            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                        )}
                      >
                        <span
                          className="text-[11px] font-semibold text-[var(--am-text-secondary)]"
                          dir="auto"
                        >
                          {c.label}
                        </span>
                        <span
                          className="text-[12.5px] font-extrabold tabular-nums text-[var(--am-blue-700)]"
                          dir="ltr"
                        >
                          {formatUnitPrice(c.value, values.currency, locale)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {!canSeeCost ? (
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--am-text-muted)]">
                  <EyeOff className="size-3.5" aria-hidden />
                  {tpl(locale, "pl.p.marginHidden")}
                </p>
              ) : null}
            </Field>
          </SectionCard>

          <SectionCard
            step={3}
            total={3}
            icon={CalendarCheck2}
            title={tpl(locale, "pl.p.section.validity")}
          >
            <Field
              label={tpl(locale, "pl.p.from")}
              required
              error={show("effectiveFrom")}
            >
              <IconInput
                icon={CalendarCheck2}
                type="date"
                dir="ltr"
                aria-label={tpl(locale, "pl.p.from")}
                value={values.effectiveFrom}
                invalid={Boolean(show("effectiveFrom"))}
                onChange={(e) => set("effectiveFrom", e.target.value)}
              />
            </Field>
            <Field
              label={tpl(locale, "pl.p.to")}
              error={show("effectiveTo")}
              hint={tpl(locale, "pl.p.toHint")}
            >
              <IconInput
                icon={CalendarX2}
                type="date"
                dir="ltr"
                min={values.effectiveFrom}
                aria-label={tpl(locale, "pl.p.to")}
                value={values.effectiveTo}
                invalid={Boolean(show("effectiveTo"))}
                onChange={(e) => set("effectiveTo", e.target.value)}
              />
            </Field>
            <Field
              label={tpl(locale, "pl.p.reason")}
              required={needsApproval}
              error={show("reason")}
              className="sm:col-span-2"
              trailing={
                <span
                  className="text-[10.5px] font-semibold tabular-nums text-[var(--am-text-muted)]"
                  dir="ltr"
                >
                  {values.reason.trim().length}/{REASON_MAX}
                </span>
              }
            >
              <div className="relative">
                <NotebookPen
                  className="pointer-events-none absolute start-3 top-3 size-4 text-[var(--am-text-muted)]"
                  aria-hidden
                />
                <textarea
                  rows={2}
                  aria-label={tpl(locale, "pl.p.reason")}
                  aria-invalid={Boolean(show("reason")) || undefined}
                  value={values.reason}
                  onChange={(e) => set("reason", e.target.value)}
                  placeholder={tpl(locale, "pl.p.reasonPh")}
                  className={cn(
                    inputBase,
                    "min-h-[64px] resize-y py-2.5 ps-9 pe-3",
                    invalidClass(Boolean(show("reason"))),
                  )}
                />
              </div>
            </Field>
          </SectionCard>
        </div>

        {/* Impact side card */}
        <aside className="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
          <div className="overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
            <div className="flex items-center justify-between gap-2 bg-[linear-gradient(100deg,var(--am-navy-900),var(--am-blue-700))] px-3.5 py-2.5 text-white">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-white/80">
                {tpl(locale, "pl.p.change")}
              </span>
              <CurrencyChip
                currency={values.currency}
                className="bg-white/15"
              />
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                  {tpl(locale, "pl.p.current")}
                </p>
                <p
                  className="truncate text-[13px] font-bold tabular-nums text-[var(--am-text-secondary)]"
                  dir="ltr"
                >
                  {existing
                    ? formatUnitPrice(existing.price, existing.currency, locale)
                    : "—"}
                </p>
              </div>
              <ArrowRight
                className="size-4 text-[var(--am-text-muted)] rtl:rotate-180"
                aria-hidden
              />
              <div className="min-w-0 text-end">
                <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">
                  {tpl(locale, "pl.p.new")}
                </p>
                <p
                  className="truncate text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]"
                  dir="ltr"
                >
                  {priceValid
                    ? formatUnitPrice(priceNum, values.currency, locale)
                    : "—"}
                </p>
              </div>
            </div>
            <dl className="divide-y divide-[var(--am-border-default)] border-t border-[var(--am-border-default)] text-[12px]">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2">
                <dt className="text-[var(--am-text-secondary)]">
                  {tpl(locale, "pl.p.change")}
                </dt>
                <dd>
                  {existing ? (
                    <DeltaBadge pct={delta} />
                  ) : (
                    <span className="text-[var(--am-text-muted)]">—</span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2">
                <dt className="text-[var(--am-text-secondary)]">
                  {tpl(locale, "pl.p.margin")}
                </dt>
                <dd
                  className={cn(
                    "font-bold tabular-nums",
                    newMargin != null && newMargin < 0
                      ? "text-[var(--am-danger-600)]"
                      : "text-[var(--am-text-primary)]",
                  )}
                  dir="ltr"
                >
                  {canSeeCost ? (
                    formatPct(newMargin, locale)
                  ) : (
                    <EyeOff
                      className="size-3.5 text-[var(--am-text-muted)]"
                      aria-label={tpl(locale, "pl.p.marginHidden")}
                    />
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2">
                <dt className="text-[var(--am-text-secondary)]">
                  {tpl(locale, "pl.p.vsCatalog")}
                </dt>
                <dd>
                  <DeltaBadge pct={vsCatalog} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2">
                <dt className="text-[var(--am-text-secondary)]">
                  {tpl(locale, "pl.p.fxStamp")}
                </dt>
                <dd
                  className="font-bold tabular-nums text-[var(--am-text-primary)]"
                  dir="ltr"
                >
                  {formatFx(fx, locale)}
                </dd>
              </div>
            </dl>
          </div>

          <div
            role="status"
            className={cn(
              "flex items-start gap-2 rounded-[12px] border px-3 py-2.5 text-[12px] font-semibold",
              needsApproval
                ? "border-[color-mix(in_srgb,var(--am-warning-600)_40%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] text-[var(--am-text-primary)]"
                : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-secondary)]",
            )}
          >
            {needsApproval ? (
              <Clock
                className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]"
                aria-hidden
              />
            ) : gate ? (
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-[var(--am-success-600)]"
                aria-hidden
              />
            ) : (
              <Info
                className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]"
                aria-hidden
              />
            )}
            <span>
              {needsApproval
                ? tplf(locale, "pl.p.gate.required", {
                    rule: gate?.rule?.code ?? "—",
                    pct: formatPct(gate?.changePct, locale),
                  })
                : gate?.status === "new_line"
                  ? tpl(locale, "pl.p.gate.new")
                  : gate
                    ? tpl(locale, "pl.p.gate.none")
                    : tpl(locale, "pl.e.item")}
            </span>
          </div>
          {item && canSeeCost && marginPct != null ? (
            <p className="flex items-center gap-1.5 px-1 text-[11px] text-[var(--am-text-muted)]">
              <Percent className="size-3.5" aria-hidden />
              {tpl(locale, "pl.f.margin")}:{" "}
              <b className="tabular-nums text-[var(--am-text-secondary)]">
                {formatPct(marginPct, locale)}
              </b>
            </p>
          ) : null}
        </aside>
      </form>
    </ModalDialog>
  );
}
