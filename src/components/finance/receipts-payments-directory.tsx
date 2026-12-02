"use client";

import { useMemo, useState } from "react";
import { Download, Plus, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useCustomers } from "@/lib/customers-store";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatMoney } from "@/lib/format";
import {
  createReceiptPayment,
  exportReceiptsPaymentsCsv,
  postReceiptPayment,
  ReceiptPaymentError,
  useReceiptsPayments,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const vouchers = useReceiptsPayments();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [type, setType] = useState<"receipt" | "payment">("receipt");
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("100");
  const [funding, setFunding] = useState<"cashbox" | "bank">("cashbox");
  const [cashboxId, setCashboxId] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");

  const filtered = useMemo(() => {
    return vouchers.filter((v) => {
      if (period && !isoDateInRange(v.documentDate, period)) return false;
      return true;
    });
  }, [vouchers, period]);

  function openCreate() {
    setType("receipt");
    setPartyId(customers.find((c) => c.status === "active")?.id ?? "");
    setFunding("cashbox");
    setCashboxId(cashboxes[0]?.id ?? "");
    setBankAccountId(banks[0]?.id ?? "");
    setAmount("100");
    setOpen(true);
  }

  function saveDraft() {
    try {
      createReceiptPayment({
        type,
        partyType: type === "receipt" ? "customer" : "supplier",
        partyId,
        funding,
        cashboxId,
        bankAccountId,
        amount,
        currency: "USD",
        documentDate: todayIsoDate(),
        notes: "",
      });
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError
          ? e.code
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  const parties = type === "receipt" ? customers : suppliers;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "rp.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "rp.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              const blob = new Blob([exportReceiptsPaymentsCsv(filtered)], {
                type: "text/csv",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "receipts-payments.csv";
              a.click();
              URL.revokeObjectURL(url);
              toast.push(tif(locale, "rp.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "rp.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={openCreate}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "rp.add")}
          </button>
        </div>
      </div>
      <PageSurface fill={false}>
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tif(locale, "rp.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12.5px]">
              <thead className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
                <tr>
                  <th className="px-3 py-2 text-start">{tif(locale, "rp.number")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "rp.type")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "rp.date")}</th>
                  <th className="px-3 py-2 text-end">{tif(locale, "rp.amount")}</th>
                  <th className="px-3 py-2 text-start">{tif(locale, "rp.status")}</th>
                  <th className="px-3 py-2 text-end">{to(locale, "ops.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => (
                  <tr
                    key={v.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-3 py-2 font-mono" dir="ltr">
                      {v.number}
                    </td>
                    <td className="px-3 py-2">{v.type}</td>
                    <td className="px-3 py-2" dir="ltr">
                      {v.documentDate}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {formatMoney(v.amount, v.currency, locale)}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge
                        tone={
                          v.status === "posted"
                            ? "approved"
                            : v.status === "void"
                              ? "out"
                              : "pending"
                        }
                        label={
                          v.status === "posted"
                            ? tif(locale, "rp.status.posted")
                            : v.status === "void"
                              ? tif(locale, "rp.status.void")
                              : tif(locale, "rp.status.draft")
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-end">
                      {v.status === "draft" ? (
                        <button
                          type="button"
                          className="am-btn am-btn--secondary text-[11px]"
                          onClick={() => {
                            try {
                              postReceiptPayment(v.id);
                              toast.push(tif(locale, "rp.status.posted"));
                            } catch (e) {
                              toast.push(
                                e instanceof ReceiptPaymentError
                                  ? e.code
                                  : to(locale, "ops.saveError"),
                                "error",
                              );
                            }
                          }}
                        >
                          {tif(locale, "rp.post")}
                        </button>
                      ) : null}
                      {v.status === "posted" ? (
                        <button
                          type="button"
                          className="am-btn am-btn--secondary text-[11px]"
                          onClick={() => {
                            try {
                              voidReceiptPayment(v.id);
                              toast.push(tif(locale, "rp.status.void"));
                            } catch (e) {
                              toast.push(
                                e instanceof ReceiptPaymentError
                                  ? e.code
                                  : to(locale, "ops.saveError"),
                                "error",
                              );
                            }
                          }}
                        >
                          {tif(locale, "rp.void")}
                        </button>
                      ) : null}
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
        title={tif(locale, "rp.add")}
      >
        <div className="flex flex-col gap-2">
          <select
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={type}
            onChange={(e) => {
              const next = e.target.value as "receipt" | "payment";
              setType(next);
              setPartyId(
                next === "receipt"
                  ? (customers[0]?.id ?? "")
                  : (suppliers[0]?.id ?? ""),
              );
            }}
          >
            <option value="receipt">receipt</option>
            <option value="payment">payment</option>
          </select>
          <select
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={partyId}
            onChange={(e) => setPartyId(e.target.value)}
          >
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {locale === "ar" ? p.nameAr : p.nameEn}
              </option>
            ))}
          </select>
          <select
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={funding}
            onChange={(e) => setFunding(e.target.value as "cashbox" | "bank")}
          >
            <option value="cashbox">cashbox</option>
            <option value="bank">bank</option>
          </select>
          {funding === "cashbox" ? (
            <select
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
              value={cashboxId}
              onChange={(e) => setCashboxId(e.target.value)}
            >
              {cashboxes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code}
                </option>
              ))}
            </select>
          ) : (
            <select
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
              value={bankAccountId}
              onChange={(e) => setBankAccountId(e.target.value)}
            >
              {banks.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code}
                </option>
              ))}
            </select>
          )}
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
          />
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={saveDraft}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "rp.import")}
      >
        <p className="text-[13px]">{tif(locale, "rp.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function ReceiptsPaymentsDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
