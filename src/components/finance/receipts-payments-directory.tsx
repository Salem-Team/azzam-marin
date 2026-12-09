"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Plus, Upload } from "lucide-react";
import { useSearchParams } from "next/navigation";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  FinanceEmptyState,
  financeTableClass,
  financeTdClass,
  financeThClass,
  financeTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { publishTransactionFeedback } from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useCustomers } from "@/lib/customers-store";
import {
  endOfDay,
  isoDateInRange,
  resolveDatePreset,
  startOfDay,
  type DateRangeValue,
} from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import { listPostedInvoicesForSupplier } from "@/lib/accounts-payable";
import {
  createReceiptPayment,
  exportReceiptsPaymentsCsv,
  listAllocatableSalesInvoices,
  postReceiptPayment,
  ReceiptPaymentError,
  salesInvoiceReceiptOutstanding,
  useReceiptsPayments,
  voidReceiptPayment,
} from "@/lib/receipts-payments-store";
import {
  getPurchaseInvoiceById,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { createSubmitLock } from "@/lib/submit-lock";
import {
  getSalesInvoiceById,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import {
  purchaseInvoiceDetailsHref,
  salesInvoicesHref,
} from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { resolveVoucherAllocationDisplay } from "@/lib/voucher-allocation-display";
import { useLocale } from "@/providers/locale-provider";
import { cn } from "@/lib/cn";

/** Widen committed range so a deep-linked voucher is visible. */
function expandPeriodToInclude(
  period: DateRangeValue,
  iso: string,
): DateRangeValue {
  if (isoDateInRange(iso, period)) return period;
  const day = iso.slice(0, 10);
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return period;
  const target = new Date(y, m - 1, d);
  return {
    preset: "custom",
    start: startOfDay(target < period.start ? target : period.start),
    end: endOfDay(target > period.end ? target : period.end),
  };
}

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const submitLock = useRef(createSubmitLock());
  const searchParams = useSearchParams();
  const highlightId =
    searchParams.get("rp")?.trim() ||
    searchParams.get("highlight")?.trim() ||
    "";
  const createParam = searchParams.get("create")?.trim() ?? "";
  const piParam = searchParams.get("pi")?.trim() ?? "";
  const siParam = searchParams.get("si")?.trim() ?? "";
  const vouchers = useReceiptsPayments();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();
  const salesReturns = useSalesReturns();
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<"receipt" | "payment">("receipt");
  const [partyId, setPartyId] = useState("");
  const [amount, setAmount] = useState("100");
  const [funding, setFunding] = useState<"cashbox" | "bank">("cashbox");
  const [cashboxId, setCashboxId] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [salesInvoiceId, setSalesInvoiceId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");

  const filtered = useMemo(() => {
    return vouchers.filter((v) => {
      if (period && !isoDateInRange(v.documentDate, period)) return false;
      return true;
    });
  }, [vouchers, period]);

  void salesInvoices;
  void salesReturns;
  void purchaseInvoices;
  const allocatableSales =
    type === "receipt" && partyId
      ? listAllocatableSalesInvoices(partyId).filter(
          (i) => i.currency === currency,
        )
      : [];
  const allocatablePurchases =
    type === "payment" && partyId
      ? listPostedInvoicesForSupplier(partyId).filter(
          (i) => i.currency === currency && i.outstandingAmount > 0.009,
        )
      : [];

  function openCreate(
    kind: "receipt" | "payment" = "receipt",
    opts?: { purchaseInvoiceId?: string; salesInvoiceId?: string },
  ) {
    setType(kind);
    setPartyId(
      kind === "receipt"
        ? (customers.find((c) => c.status === "active")?.id ?? "")
        : (suppliers.find((s) => s.status === "active")?.id ?? ""),
    );
    setFunding("cashbox");
    setCashboxId(cashboxes[0]?.id ?? "");
    setBankAccountId(banks[0]?.id ?? "");
    setAmount("100");
    setSalesInvoiceId(opts?.salesInvoiceId ?? "");
    setPurchaseInvoiceId(opts?.purchaseInvoiceId ?? "");
    setCurrency("USD");
    if (opts?.purchaseInvoiceId) {
      const pi = getPurchaseInvoiceById(opts.purchaseInvoiceId);
      if (pi) {
        setPartyId(pi.supplierId);
        setCurrency(pi.currency);
        setAmount(String(Math.max(pi.outstandingAmount, 0)));
        if (pi.bankAccountId) {
          setFunding("bank");
          setBankAccountId(pi.bankAccountId);
        } else if (pi.cashboxId) {
          setFunding("cashbox");
          setCashboxId(pi.cashboxId);
        }
      }
    }
    if (opts?.salesInvoiceId) {
      // Sync hydrate (same as PI path) — avoid cold hook race on ?si=
      const si = getSalesInvoiceById(opts.salesInvoiceId);
      if (si) {
        setPartyId(si.customerId);
        setCurrency(si.currency);
        const due = salesInvoiceReceiptOutstanding(si.id);
        setAmount(String(due > 0.009 ? due : 100));
      }
    }
    setOpen(true);
  }

  useEffect(() => {
    if (createParam !== "receipt" && createParam !== "payment") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link create once
    openCreate(createParam, {
      purchaseInvoiceId: piParam || undefined,
      salesInvoiceId: siParam || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once from deep-link
  }, [createParam, piParam, siParam]);

  function saveDraft() {
    if (saving) return;
    setSaving(true);
    try {
      createReceiptPayment({
        type,
        partyType: type === "receipt" ? "customer" : "supplier",
        partyId,
        funding,
        cashboxId,
        bankAccountId,
        amount,
        currency,
        documentDate: todayIsoDate(),
        notes: "",
        salesInvoiceId: salesInvoiceId || undefined,
        purchaseInvoiceId: purchaseInvoiceId || undefined,
      });
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError
          ? e.code === "insufficient-funds"
            ? tif(locale, "rp.err.insufficient-funds")
            : e.code
          : to(locale, "ops.saveError"),
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  const parties = type === "receipt" ? customers : suppliers;

  useEffect(() => {
    if (!highlightId) return;
    const match = vouchers.find(
      (v) => v.id === highlightId || v.number === highlightId,
    );
    if (match && !isoDateInRange(match.documentDate, period)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link must widen period once
      setPeriod((prev) => expandPeriodToInclude(prev, match.documentDate));
    }
  }, [highlightId, vouchers, period]);

  useEffect(() => {
    if (!highlightId) return;
    const el = document.querySelector(`[data-rp-id="${highlightId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [highlightId, filtered]);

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
            onClick={() => openCreate("receipt")}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "rp.add")}
          </button>
        </div>
      </div>
      <PageSurface fill={false} className="overflow-hidden">
        {filtered.length === 0 ? (
          <FinanceEmptyState
            message={tif(locale, "rp.empty")}
            actionLabel={tif(locale, "rp.add")}
            onAction={() => openCreate("receipt")}
          />
        ) : (
          <div className="am-table-scroll">
            <table className={financeTableClass}>
              <thead className={financeTheadClass}>
                <tr>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "rp.number")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "rp.type")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "rp.date")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {tif(locale, "rp.amount")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "rp.allocation")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tif(locale, "rp.status")}
                  </th>
                  <th className={`${financeThClass} text-end`}>
                    {to(locale, "ops.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => {
                  const alloc = resolveVoucherAllocationDisplay(v);
                  const linkedPi =
                    v.type === "payment" && alloc.linkedDocumentId
                      ? getPurchaseInvoiceById(alloc.linkedDocumentId)
                      : undefined;
                  const linkedSi =
                    v.type === "receipt" && alloc.linkedDocumentId
                      ? getSalesInvoiceById(alloc.linkedDocumentId)
                      : undefined;
                  return (
                  <tr
                    key={v.id}
                    data-rp-id={v.id}
                    className={cn(
                      "border-t border-[var(--am-border-default)] am-transition-colors hover:bg-[color-mix(in_srgb,var(--am-blue-100)_28%,transparent)]",
                      highlightId === v.id || highlightId === v.number
                        ? "bg-[color-mix(in_srgb,var(--am-blue-500)_12%,transparent)]"
                        : undefined,
                    )}
                  >
                    <td className={`${financeTdClass} font-mono`} dir="ltr">
                      {v.number}
                    </td>
                    <td className={financeTdClass}>
                      {v.type === "receipt"
                        ? tif(locale, "rp.type.receipt")
                        : tif(locale, "rp.type.payment")}
                    </td>
                    <td className={financeTdClass} dir="ltr">
                      {formatIsoDate(v.documentDate, locale)}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end font-semibold`}
                      dir="ltr"
                    >
                      {formatMoney(v.amount, v.currency, locale)}
                    </td>
                    <td className={financeTdClass}>
                      {alloc.kind === "draft" ? (
                        <span className="text-[11px] text-[var(--am-text-muted)]">
                          {tif(locale, "rp.allocation.draft")}
                        </span>
                      ) : alloc.kind === "invoice-linked" ? (
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-medium text-[var(--am-success-600)]">
                            {tif(locale, "rp.allocation.invoiceLinked")}
                          </p>
                          {linkedPi ? (
                            <Link
                              href={purchaseInvoiceDetailsHref(linkedPi.id)}
                              className="am-focus-ring font-mono text-[11px] text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {linkedPi.number}
                            </Link>
                          ) : null}
                          {linkedSi ? (
                            <Link
                              href={salesInvoicesHref({
                                highlight: linkedSi.id,
                              })}
                              className="am-focus-ring font-mono text-[11px] text-[var(--am-blue-700)] hover:underline"
                              dir="ltr"
                            >
                              {linkedSi.number}
                            </Link>
                          ) : null}
                        </div>
                      ) : alloc.kind === "no-invoice-link" ? (
                        <div className="max-w-[11rem] space-y-0.5">
                          <p className="text-[11px] font-medium text-[var(--am-warning-600)]">
                            {tif(locale, "rp.allocation.noInvoiceLink")}
                          </p>
                          {alloc.fifoMayApply ? (
                            <p
                              className="text-[10px] leading-snug text-[var(--am-text-muted)]"
                              title={tif(locale, "rp.allocation.fifoHint")}
                            >
                              {tif(locale, "rp.allocation.fifoHint")}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--am-text-muted)]">
                          —
                        </span>
                      )}
                    </td>
                    <td className={financeTdClass}>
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
                    <td className={`${financeTdClass} text-end`}>
                      {v.status === "draft" ? (
                        <button
                          type="button"
                          className="am-btn am-btn--secondary text-[11px]"
                          onClick={() => {
                            if (!submitLock.current.tryAcquire()) return;
                            try {
                              const posted = postReceiptPayment(v.id);
                              toast.push(tif(locale, "rp.status.posted"), "success", {
                                durationMs: 1800,
                              });
                              const isReceipt = posted.type === "receipt";
                              publishTransactionFeedback({
                                tone: "success",
                                sticky: true,
                                titleEn: isReceipt
                                  ? "Customer receipt posted"
                                  : "Supplier payment posted",
                                titleAr: isReceipt
                                  ? "تم ترحيل تحصيل العميل"
                                  : "تم ترحيل سداد المورد",
                                reference: posted.number,
                                entityType: "receipt-payment",
                                entityId: posted.id,
                                detailEn: `Amount ${posted.amount} ${posted.currency}`,
                                detailAr: `المبلغ ${posted.amount} ${posted.currency}`,
                                actions: [
                                  {
                                    id: "dismiss",
                                    labelEn: "Dismiss",
                                    labelAr: "إغلاق",
                                  },
                                ],
                              });
                            } catch (e) {
                              toast.push(
                                e instanceof ReceiptPaymentError
                                  ? e.code
                                  : to(locale, "ops.saveError"),
                                "error",
                                { persistent: true },
                              );
                            } finally {
                              submitLock.current.release();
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
                  );
                })}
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
            onChange={(e) => {
              setPartyId(e.target.value);
              setSalesInvoiceId("");
              setPurchaseInvoiceId("");
            }}
          >
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {locale === "ar" ? p.nameAr : p.nameEn}
              </option>
            ))}
          </select>
          <select
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value as "USD" | "EGP");
              setSalesInvoiceId("");
              setPurchaseInvoiceId("");
            }}
            aria-label={tif(locale, "cb.currency")}
          >
            <option value="USD">USD</option>
            <option value="EGP">EGP</option>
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
          {type === "receipt" ? (
            <select
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
              value={salesInvoiceId}
              onChange={(e) => setSalesInvoiceId(e.target.value)}
              aria-label={tif(locale, "rp.salesInvoice")}
            >
              <option value="">{tif(locale, "rp.none")}</option>
              {allocatableSales.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.number}
                </option>
              ))}
            </select>
          ) : (
            <select
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
              value={purchaseInvoiceId}
              onChange={(e) => setPurchaseInvoiceId(e.target.value)}
              aria-label={tif(locale, "rp.purchaseInvoice")}
            >
              <option value="">{tif(locale, "rp.none")}</option>
              {allocatablePurchases.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.number} ({inv.outstandingAmount})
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
            disabled={saving}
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
