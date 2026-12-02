"use client";

import { useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import {
  BankAccountError,
  createBankAccount,
  exportBankAccountsCsv,
  useBankAccounts,
} from "@/lib/bank-accounts-store";
import { formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const accounts = useBankAccounts();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [code, setCode] = useState("BANK-EGP");
  const [nameEn, setNameEn] = useState("Operating EGP account");
  const [nameAr, setNameAr] = useState("حساب تشغيلي بالجنيه");
  const [bankName, setBankName] = useState("Demo Bank");

  function save() {
    try {
      createBankAccount({
        code,
        nameEn,
        nameAr,
        bankName,
        accountNumber: "",
        currency: "EGP",
        status: "active",
      });
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      toast.push(
        e instanceof BankAccountError ? e.code : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "bank.title")}</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "bank.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              const blob = new Blob([exportBankAccountsCsv(accounts)], {
                type: "text/csv",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "bank-accounts.csv";
              a.click();
              URL.revokeObjectURL(url);
              toast.push(tif(locale, "bank.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "bank.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={() => setOpen(true)}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "bank.add")}
          </button>
        </div>
      </div>
      <PageSurface fill={false}>
        {accounts.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "bank.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 text-start">{tif(locale, "bank.code")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "bank.name")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "bank.balance")}</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((b) => (
                  <tr
                    key={b.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2 font-mono" dir="ltr">
                      {b.code}
                    </td>
                    <td className="px-3 py-2">
                      {locale === "ar" ? b.nameAr : b.nameEn}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {formatMoney(b.balance, b.currency, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageSurface>
      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={tif(locale, "bank.add")}
      >
        <div className="flex flex-col gap-2">
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label={tif(locale, "bank.code")}
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
          />
          <button type="button" className="am-btn am-btn--primary" onClick={save}>
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "bank.import")}
      >
        <p className="text-[13px]">{tif(locale, "bank.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function BankAccountsDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
