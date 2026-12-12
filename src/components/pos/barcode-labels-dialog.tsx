"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import { ModalDialog } from "@/components/ui/modal-dialog";
import { useToast } from "@/components/ui/toast";
import { tpos, type PosKey } from "@/i18n/pos";
import { catalogSellUnitPrice } from "@/lib/catalog-sell-price";
import { formatMoneyExact } from "@/lib/format";
import { buildBarcodeLabelsHtml, LABEL_SIZES, printHtml, type LabelSize } from "@/lib/pos-print";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";

const FIELD = "h-10 w-full rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[13px] text-[var(--am-text-primary)] am-focus-ring";

/** Barcode label print layout for one item (TA3-POS-04). Needs a ToastProvider above. */
export function BarcodeLabelsDialog({ item, onClose }: { item: CatalogItem; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [copies, setCopies] = useState("1");
  const [size, setSize] = useState<LabelSize>("50x25");
  const [withPrice, setWithPrice] = useState(true);
  const code = item.barcode?.trim() || item.itemCode;
  const usd = catalogSellUnitPrice(item, "USD");
  const egp = catalogSellUnitPrice(item, "EGP");
  const price = withPrice ? (egp != null ? formatMoneyExact(egp, "EGP", locale) : usd != null ? formatMoneyExact(usd, "USD", locale) : null) : null;
  const html = buildBarcodeLabelsHtml({ code, name: locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr, price }, Number(copies), size, locale === "ar" ? "ar" : "en");
  const preview = buildBarcodeLabelsHtml({ code, name: locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr, price }, 1, size, locale === "ar" ? "ar" : "en");
  function print() {
    const ok = printHtml(html);
    toast.push(tpos(locale, ok ? "pos.printed" : "pos.printFail"), ok ? "success" : "error");
  }
  return (
    <ModalDialog
      open
      onClose={onClose}
      size="md"
      title={tpos(locale, "pos.labels")}
      subtitle={<span dir="ltr">{item.itemCode}</span>}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tpos(locale, "pos.close")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={print}>
            <Printer className="size-4" aria-hidden />
            {tpos(locale, "pos.print")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tpos(locale, "pos.labels.size")}</span>
            <select className={FIELD} value={size} onChange={(e) => setSize(e.target.value as LabelSize)}>
              {(Object.keys(LABEL_SIZES) as LabelSize[]).map((s) => (
                <option key={s} value={s}>
                  {tpos(locale, `pos.size.${s}` as PosKey)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-bold text-[var(--am-text-secondary)]">{tpos(locale, "pos.labels.copies")}</span>
            <input type="number" min={1} max={500} inputMode="numeric" dir="ltr" className={FIELD} value={copies} onChange={(e) => setCopies(e.target.value)} />
          </label>
        </div>
        <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
          <input type="checkbox" className="size-4 accent-[var(--am-blue-700)]" checked={withPrice} onChange={(e) => setWithPrice(e.target.checked)} />
          {tpos(locale, "pos.labels.price")}
        </label>
        <p className="text-[12px] text-[var(--am-text-secondary)]">
          {tpos(locale, "pos.labels.code")}:{" "}
          <span className="font-mono font-bold text-[var(--am-text-primary)]" dir="ltr">
            {code}
          </span>
        </p>
        {!item.barcode?.trim() ? <p className="text-[11.5px] text-[var(--am-warning-600)]">{tpos(locale, "pos.labels.noBarcode")}</p> : null}
        <div className="flex justify-center rounded-[10px] bg-[var(--am-surface-page)] p-3">
          <iframe title={tpos(locale, "pos.labels")} srcDoc={preview} className="h-[160px] w-full max-w-[300px] rounded-[6px] border border-[var(--am-border-default)] bg-white" />
        </div>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tpos(locale, "pos.hw")}</p>
      </div>
    </ModalDialog>
  );
}
