"use client";

import { useState } from "react";
import { Coins } from "lucide-react";

import { HUB_INPUT } from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { FOREIGN_CURRENCIES, type ForeignCurrencyCode } from "@/lib/foreign-currency";
import { formatMoneyExact } from "@/lib/format";
import { setItemForeignPrices } from "@/lib/items-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";

const T = {
  en: {
    title: "Prices in other currencies",
    hint: "Used when a sales invoice is priced in that currency. Empty = USD price converted at the invoice rate.",
    usd: "USD list price",
    save: "Save",
    cancel: "Cancel",
    saved: "Prices saved",
    bad: "Prices must be zero or more.",
  },
  ar: {
    title: "الأسعار بعملات أخرى",
    hint: "تُستخدم لما فاتورة البيع تكون بالعملة دي. الخانة الفاضية = سعر الدولار محوّل بسعر صرف الفاتورة.",
    usd: "سعر البيع بالدولار",
    save: "حفظ",
    cancel: "إلغاء",
    saved: "تم حفظ الأسعار",
    bad: "الأسعار لازم تكون صفر أو أكثر.",
  },
};

export function ItemForeignPricesDialog({ item, onClose }: { item: CatalogItem; onClose: () => void }) {
  const { locale } = useLocale();
  const t = T[locale === "ar" ? "ar" : "en"];
  const toast = useToast();
  const [vals, setVals] = useState<Record<ForeignCurrencyCode, string>>(() => ({
    EUR: item.sellPrices?.EUR != null ? String(item.sellPrices.EUR) : "",
    GBP: item.sellPrices?.GBP != null ? String(item.sellPrices.GBP) : "",
    TRY: item.sellPrices?.TRY != null ? String(item.sellPrices.TRY) : "",
  }));
  const parsed = FOREIGN_CURRENCIES.map((c) => [c, vals[c].trim() ? Number(vals[c]) : null] as const);
  const bad = parsed.some(([, v]) => v != null && (!Number.isFinite(v) || v < 0));

  function save() {
    if (bad) return;
    setItemForeignPrices(item.id, Object.fromEntries(parsed));
    toast.push(t.saved, "success");
    onClose();
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      icon={<Coins className="size-5" aria-hidden />}
      title={t.title}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {t.cancel}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={bad}>
            {t.save}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[12px] text-[var(--am-text-secondary)]">{t.hint}</p>
        <p className="flex justify-between rounded-[8px] bg-[var(--am-surface-page)] px-3 py-2 text-[12.5px]">
          <span className="text-[var(--am-text-secondary)]">{t.usd}</span>
          <span className="font-bold tabular-nums" dir="ltr">
            {formatMoneyExact(item.sellUsd, "USD", locale)}
          </span>
        </p>
        {FOREIGN_CURRENCIES.map((c) => (
          <label key={c} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-2">
            <span className="text-[12.5px] font-bold text-[var(--am-text-secondary)]" dir="ltr">
              {c}
            </span>
            <input
              className={HUB_INPUT + " text-end"}
              dir="ltr"
              inputMode="decimal"
              placeholder="—"
              value={vals[c]}
              onChange={(e) => setVals((prev) => ({ ...prev, [c]: e.target.value }))}
            />
          </label>
        ))}
        {bad ? <p className="text-[12px] font-semibold text-[var(--am-danger-600)]">{t.bad}</p> : null}
      </div>
    </ModalDialog>
  );
}
