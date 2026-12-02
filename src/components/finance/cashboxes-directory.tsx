"use client";

import { useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { formatMoney } from "@/lib/format";
import {
  CashboxError,
  createCashbox,
  exportCashboxesCsv,
  useCashboxes,
} from "@/lib/cashboxes-store";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const boxes = useCashboxes();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [code, setCode] = useState("CB2");
  const [nameEn, setNameEn] = useState("Branch cashbox");
  const [nameAr, setNameAr] = useState("صندوق الفرع");

  function save() {
    try {
      createCashbox({ code, nameEn, nameAr, currency: "USD", status: "active" });
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      toast.push(e instanceof CashboxError ? e.code : to(locale, "ops.saveError"), "error");
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "cb.title")}</h1>
        <div className="flex gap-2">
          <button type="button" className="am-btn am-btn--secondary" onClick={() => setImportOpen(true)}>
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "cb.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              const blob = new Blob([exportCashboxesCsv(boxes)], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "cashboxes.csv";
              a.click();
              URL.revokeObjectURL(url);
              toast.push(tif(locale, "cb.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "cb.export")}
          </button>
          <button type="button" className="am-btn am-btn--primary" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "cb.add")}
          </button>
        </div>
      </div>
      <PageSurface fill={false}>
        {boxes.length === 0 ? (
          <p className="p-6 text-center text-[13px]">{tif(locale, "cb.empty")}</p>
        ) : (
          <table className="w-full text-[12.5px]">
            <thead className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <tr>
                <th className="px-3 py-2 text-start">{tif(locale, "cb.code")}</th>
                <th className="px-3 py-2 text-start">{tif(locale, "cb.balance")}</th>
              </tr>
            </thead>
            <tbody>
              {boxes.map((b) => (
                <tr key={b.id} className="border-t border-[var(--am-border-default)]">
                  <td className="px-3 py-2 font-mono" dir="ltr">{b.code}</td>
                  <td className="px-3 py-2" dir="ltr">{formatMoney(b.balance, b.currency, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </PageSurface>
      <ModalDialog open={open} onClose={() => setOpen(false)} title={tif(locale, "cb.add")}>
        <div className="flex flex-col gap-2">
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label={tif(locale, "cb.code")}
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            aria-label="Name EN"
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            aria-label="Name AR"
          />
          <button type="button" className="am-btn am-btn--primary" onClick={save}>
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} title={tif(locale, "cb.import")}>
        <p className="text-[13px]">{tif(locale, "cb.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function CashboxesDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}