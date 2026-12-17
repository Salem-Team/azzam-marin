"use client";

import { useEffect, useRef, useState } from "react";
import { PencilLine } from "lucide-react";

import { HUB_INPUT } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { tssr } from "@/i18n/stock-search";
import { cn } from "@/lib/cn";
import { setItemStockCost } from "@/lib/items-store";
import type { StockSearchCurrency, StockSearchRow } from "@/lib/stock-search";
import { useLocale } from "@/providers/locale-provider";
import type { StockCostKind } from "@/types/catalog";

/** Legacy F1 / F2 price popup ("متوسط السعر" / "آخر شراء"). */
export function StockCostDialog({
  editing,
  currency,
  onClose,
  onSaved,
}: {
  editing: { row: StockSearchRow; kind: StockCostKind } | null;
  currency: StockSearchCurrency;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { locale } = useLocale();
  const open = editing != null;
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editing ? tssr(locale, editing.kind === "avg" ? "ssr.dlg.avg" : "ssr.dlg.last") : ""}
      size="md"
      variant="brand"
      icon={<PencilLine className="size-4" aria-hidden />}
    >
      {editing ? (
        <CostForm key={`${editing.row.key}:${editing.kind}:${currency}`} editing={editing} currency={currency} onClose={onClose} onSaved={onSaved} />
      ) : null}
    </ModalDialog>
  );
}

function CostForm({
  editing,
  currency,
  onClose,
  onSaved,
}: {
  editing: { row: StockSearchRow; kind: StockCostKind };
  currency: StockSearchCurrency;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { locale } = useLocale();
  const { row, kind } = editing;
  const current = kind === "avg" ? row.avgCost : row.lastCost;
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The dialog focuses its close button first; the legacy popup puts the cursor in the price field.
  useEffect(() => {
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, []);

  function save() {
    const n = Number(value.replace(/,/g, ""));
    if (value.trim() === "" || !Number.isFinite(n) || n < 0) {
      setError(tssr(locale, "ssr.dlg.invalid"));
      return;
    }
    try {
      setItemStockCost(row.itemId, kind, currency, n);
      onSaved();
    } catch {
      setError(tssr(locale, "ssr.dlg.invalid"));
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="min-w-0">
        <p className="font-mono text-[12px] font-bold text-[var(--am-blue-700)]" dir="ltr">
          {row.itemCode}
        </p>
        <p className="truncate text-[13px] text-[var(--am-text-primary)]">{locale === "ar" ? row.nameAr || row.nameEn : row.nameEn}</p>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-bold text-[var(--am-text-secondary)]">
          {tssr(locale, kind === "avg" ? "ssr.dlg.avg" : "ssr.dlg.last")} ({currency})
        </span>
        <input
          ref={inputRef}
          inputMode="decimal"
          dir="ltr"
          className={cn(HUB_INPUT, "text-end tabular-nums", error && "border-[var(--am-danger-600)]")}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder={current != null ? String(current) : "0.00"}
          aria-invalid={error ? true : undefined}
        />
      </label>
      <p className="text-[11.5px] text-[var(--am-text-muted)]">
        {tssr(locale, "ssr.dlg.current", { v: current == null ? "—" : current.toFixed(2) })} · {tssr(locale, "ssr.dlg.hint", { cur: currency })}
      </p>
      {error ? (
        <p role="alert" className="text-[12px] font-bold text-[var(--am-danger-600)]">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button type="button" className="am-btn am-btn--ghost am-focus-ring" onClick={onClose}>
          {tssr(locale, "ssr.dlg.cancel")}
        </button>
        <button type="submit" className="am-btn am-btn--primary am-focus-ring">
          {tssr(locale, "ssr.dlg.save")}
        </button>
      </div>
    </form>
  );
}
