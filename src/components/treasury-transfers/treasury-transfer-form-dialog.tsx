"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowRightLeft, CircleAlert, Info } from "lucide-react";

import { HUB_INPUT } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useFieldLabel } from "@/components/ui/use-field-label";
import { useToast } from "@/components/ui/toast";
import { treasuryTransferErrorMessage, ttt } from "@/i18n/treasury-transfers";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { getRateAsOf } from "@/lib/exchange-rates-store";
import { formatMoneyExact } from "@/lib/format";
import { createSubmitLock } from "@/lib/submit-lock";
import { convertedAmount, createTreasuryTransfer } from "@/lib/treasury-transfers-store";
import { useLocale } from "@/providers/locale-provider";
import type { TreasuryAccountKind, TreasuryTransferRecord } from "@/types/treasury-transfer";

function Field({ label, required, hint, className, children }: { label: string; required?: boolean; hint?: ReactNode; className?: string; children: ReactNode }) {
  // A11Y-03: the caption names the field's control.
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span id={labelId} className="text-[12px] font-bold text-[var(--am-text-secondary)]">
        {label}
        {required ? <span className="ms-0.5 text-[var(--am-danger-600)]" aria-hidden>*</span> : null}
      </span>
      {children}
      {hint ? <span className="text-[11px] text-[var(--am-text-muted)]">{hint}</span> : null}
    </div>
  );
}

interface AccountOption {
  key: string;
  kind: TreasuryAccountKind;
  id: string;
  currency: "USD" | "EGP";
  balance: number;
  label: string;
  code: string;
}

export function TreasuryTransferFormDialog({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: (t: TreasuryTransferRecord) => void }) {
  if (!open) return null;
  return <Body onClose={onClose} onSaved={onSaved} />;
}

function Body({ onClose, onSaved }: { onClose: () => void; onSaved?: (t: TreasuryTransferRecord) => void }) {
  // Reads the exchange-rate store during render.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const lock = useRef(createSubmitLock());
  const [fromKey, setFromKey] = useState("");
  const [toKey, setToKey] = useState("");
  const [amountOut, setAmountOut] = useState("");
  const [rate, setRate] = useState(() => {
    const r = getRateAsOf();
    return r ? String(r.egpPerUsd) : "";
  });
  const [documentDate, setDocumentDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const name = (r: { nameEn: string; nameAr: string }) => (locale === "ar" ? r.nameAr || r.nameEn : r.nameEn || r.nameAr);
  const accounts: AccountOption[] = [
    ...cashboxes
      .filter((c) => c.status === "active")
      .map((c) => ({ key: `cashbox:${c.id}`, kind: "cashbox" as const, id: c.id, currency: c.currency, balance: c.balance, label: name(c), code: c.code })),
    ...banks
      .filter((b) => b.status === "active")
      .map((b) => ({ key: `bank:${b.id}`, kind: "bank" as const, id: b.id, currency: b.currency, balance: b.balance, label: name(b), code: b.code })),
  ];
  const toOption = (a: AccountOption) => ({
    id: a.key,
    label: a.label,
    secondary: `${a.code} · ${ttt(locale, a.kind === "cashbox" ? "tt.cashbox" : "tt.bank")} · ${a.currency}`,
    keywords: `${a.code} ${a.label} ${a.currency}`,
  });
  const from = accounts.find((a) => a.key === fromKey);
  const to = accounts.find((a) => a.key === toKey);
  const conversion = Boolean(from && to && from.currency !== to.currency);
  const out = Number(amountOut);
  const r = Number(rate);
  const preview =
    from && to && Number.isFinite(out) && out > 0 && (!conversion || (Number.isFinite(r) && r > 0))
      ? convertedAmount(out, from.currency, to.currency, conversion ? r : 1)
      : null;
  const latest = getRateAsOf();

  const clear = () => setError(null);

  function submit() {
    if (!lock.current.tryAcquire()) return;
    try {
      const saved = createTreasuryTransfer({
        fromKind: from?.kind ?? "cashbox",
        fromId: from?.id ?? "",
        toKind: to?.kind ?? "cashbox",
        toId: to?.id ?? "",
        amountOut,
        rate: conversion ? rate : "",
        documentDate,
        notes,
      });
      toast.push(ttt(locale, "tt.saved"), "success");
      onSaved?.(saved);
      onClose();
    } catch (e) {
      setError(treasuryTransferErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="lg"
      variant="brand"
      icon={<ArrowRightLeft className="size-[18px]" aria-hidden />}
      title={ttt(locale, "tt.form.title")}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {ttt(locale, "tt.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submit}>
            {ttt(locale, "tt.post")}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={ttt(locale, "tt.form.from")} required hint={from ? <span dir="ltr">{ttt(locale, "tt.form.available", { amt: formatMoneyExact(from.balance, from.currency, locale) })}</span> : undefined}>
          <SearchableEntitySelect
            value={fromKey}
            onChange={(k) => {
              clear();
              setFromKey(k);
            }}
            options={accounts.filter((a) => a.key !== toKey).map(toOption)}
            label={ttt(locale, "tt.form.from")}
            placeholder="—"
            searchPlaceholder={ttt(locale, "tt.form.from")}
          />
        </Field>
        <Field label={ttt(locale, "tt.form.to")} required>
          <SearchableEntitySelect
            value={toKey}
            onChange={(k) => {
              clear();
              setToKey(k);
            }}
            options={accounts.filter((a) => a.key !== fromKey).map(toOption)}
            label={ttt(locale, "tt.form.to")}
            placeholder="—"
            searchPlaceholder={ttt(locale, "tt.form.to")}
          />
        </Field>
        <Field label={`${ttt(locale, "tt.form.amountOut")}${from ? ` (${from.currency})` : ""}`} required>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            dir="ltr"
            aria-label={ttt(locale, "tt.form.amountOut")}
            className={HUB_INPUT}
            value={amountOut}
            onChange={(e) => {
              clear();
              setAmountOut(e.target.value);
            }}
          />
        </Field>
        {conversion ? (
          <Field label={ttt(locale, "tt.form.rate")} required hint={latest ? ttt(locale, "tt.form.rateHint", { rate: String(latest.egpPerUsd) }) : undefined}>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.0001"
              dir="ltr"
              aria-label={ttt(locale, "tt.form.rate")}
              className={HUB_INPUT}
              value={rate}
              onChange={(e) => {
                clear();
                setRate(e.target.value);
              }}
            />
          </Field>
        ) : (
          <Field label={ttt(locale, "tt.form.date")}>
            <input type="date" dir="ltr" aria-label={ttt(locale, "tt.form.date")} className={HUB_INPUT} value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} />
          </Field>
        )}
        <div className="flex items-center justify-between gap-3 rounded-[12px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-4 py-3 sm:col-span-2">
          <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{ttt(locale, "tt.form.amountIn")}</span>
          <span className="text-[18px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
            {preview != null && to ? formatMoneyExact(preview, to.currency, locale) : "—"}
          </span>
        </div>
        {conversion ? (
          <Field label={ttt(locale, "tt.form.date")}>
            <input type="date" dir="ltr" aria-label={ttt(locale, "tt.form.date")} className={HUB_INPUT} value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} />
          </Field>
        ) : null}
        <Field label={ttt(locale, "tt.form.notes")} className={conversion ? undefined : "sm:col-span-2"}>
          <input type="text" dir="auto" aria-label={ttt(locale, "tt.form.notes")} className={HUB_INPUT} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {conversion ? (
          <p className="flex items-start gap-1.5 text-[11.5px] text-[var(--am-text-muted)] sm:col-span-2">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            {ttt(locale, "tt.form.conversionNote")}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--am-danger-600)] sm:col-span-2">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}
