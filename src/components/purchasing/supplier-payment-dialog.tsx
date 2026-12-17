"use client";

import { useMemo, useRef, useState } from "react";

import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { useToast } from "@/components/ui/toast";
import {
  receiptPaymentErrorMessage,
  tif,
} from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { buildReceiptPaymentDocument } from "@/lib/build-document-models";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { formatIsoDate, formatMoneyExact } from "@/lib/format";
import {
  getBankAccountById,
  useBankAccounts,
} from "@/lib/bank-accounts-store";
import {
  getCashboxById,
  useCashboxes,
} from "@/lib/cashboxes-store";
import { getPurchaseInvoiceById } from "@/lib/purchase-invoices-store";
import {
  createReceiptPayment,
  pickFundedTreasuryAccount,
  postReceiptPayment,
  purchaseInvoiceEffectiveOutstanding,
  ReceiptPaymentError,
  useReceiptsPayments,
} from "@/lib/receipts-payments-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import type { ReceiptPaymentRecord } from "@/types/finance";

const fieldClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

type SupplierPaymentDialogProps = {
  open: boolean;
  invoice: PurchaseInvoiceRecord | null;
  onClose: () => void;
  /** Called after a payment voucher is posted (partial or full). */
  onPosted?: (voucher: ReceiptPaymentRecord) => void;
};

function initialFunding(invoice: PurchaseInvoiceRecord): {
  funding: "cashbox" | "bank";
  cashboxId: string;
  bankAccountId: string;
  amount: string;
} {
  const nextFunding = invoice.bankAccountId ? "bank" : "cashbox";
  const prefer =
    nextFunding === "bank" ? invoice.bankAccountId : invoice.cashboxId;
  const current = getPurchaseInvoiceById(invoice.id) ?? invoice;
  const picked = pickFundedTreasuryAccount({
    funding: nextFunding,
    currency: current.currency,
    amount: purchaseInvoiceEffectiveOutstanding(current.id),
    preferId: prefer,
  });
  return {
    funding: nextFunding,
    cashboxId: picked.cashboxId,
    bankAccountId: picked.bankAccountId,
    amount: (() => {
      // FIFO share of unlinked payments already settles part of it (D2).
      const open = purchaseInvoiceEffectiveOutstanding(current.id);
      return open > 0.009 ? String(open) : "";
    })(),
  };
}

/**
 * In-page supplier payment against a posted purchase invoice.
 * Each confirm creates and posts a separate PAY voucher (partial OK).
 */
export function SupplierPaymentDialog({
  open,
  invoice,
  onClose,
  onPosted,
}: SupplierPaymentDialogProps) {
  if (!invoice) return null;
  return (
    <SupplierPaymentDialogInner
      key={invoice.id}
      open={open}
      invoice={invoice}
      onClose={onClose}
      onPosted={onPosted}
    />
  );
}

function SupplierPaymentDialogInner({
  open,
  invoice,
  onClose,
  onPosted,
}: {
  open: boolean;
  invoice: PurchaseInvoiceRecord;
  onClose: () => void;
  onPosted?: (voucher: ReceiptPaymentRecord) => void;
}) {
  // Reads the invoice + voucher stores by id in render (effective outstanding).
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const submitLock = useRef(createSubmitLock());
  const seed = initialFunding(invoice);

  const liveInvoice = getPurchaseInvoiceById(invoice.id) ?? invoice;

  const [funding, setFunding] = useState<"cashbox" | "bank">(seed.funding);
  const [cashboxId, setCashboxId] = useState(seed.cashboxId);
  const [bankAccountId, setBankAccountId] = useState(seed.bankAccountId);
  const [amount, setAmount] = useState(seed.amount);
  const [lastPosted, setLastPosted] = useState<ReceiptPaymentRecord | null>(
    null,
  );

  const outstanding = purchaseInvoiceEffectiveOutstanding(liveInvoice.id);
  const currency = liveInvoice.currency;
  const supplier = getSupplierById(liveInvoice.supplierId);

  const priorPayments = useMemo(() => {
    return vouchers.filter(
      (v) =>
        v.type === "payment" &&
        v.purchaseInvoiceId === liveInvoice.id &&
        v.status !== "void",
    );
  }, [vouchers, liveInvoice.id]);

  const currencyCashboxes = useMemo(
    () =>
      cashboxes.filter(
        (c) => c.status === "active" && c.currency === currency,
      ),
    [cashboxes, currency],
  );
  const currencyBanks = useMemo(
    () =>
      banks.filter((b) => b.status === "active" && b.currency === currency),
    [banks, currency],
  );

  const fundingBalance = useMemo(() => {
    if (funding === "cashbox") {
      return currencyCashboxes.find((c) => c.id === cashboxId)?.balance ?? null;
    }
    return currencyBanks.find((b) => b.id === bankAccountId)?.balance ?? null;
  }, [funding, cashboxId, bankAccountId, currencyCashboxes, currencyBanks]);

  const payAmount = Number(amount) || 0;
  const shortfall =
    fundingBalance != null
      ? Math.max(0, payAmount - fundingBalance)
      : payAmount > 0
        ? payAmount
        : 0;
  const overpay = payAmount > outstanding + 0.009;
  const settled = outstanding <= 0.009;
  const canSubmit =
    !settled &&
    payAmount > 0.009 &&
    !overpay &&
    shortfall <= 0.009 &&
    (funding === "cashbox" ? Boolean(cashboxId) : Boolean(bankAccountId));

  function applyFundingPick(next: "cashbox" | "bank", amt: number) {
    const prefer =
      next === "bank" ? liveInvoice.bankAccountId : liveInvoice.cashboxId;
    const picked = pickFundedTreasuryAccount({
      funding: next,
      currency,
      amount: amt,
      preferId: prefer,
    });
    setFunding(next);
    setCashboxId(picked.cashboxId || currencyCashboxes[0]?.id || "");
    setBankAccountId(picked.bankAccountId || currencyBanks[0]?.id || "");
  }

  function submit() {
    if (!canSubmit) return;
    if (!submitLock.current.tryAcquire()) return;
    try {
      const draft = createReceiptPayment({
        type: "payment",
        partyType: "supplier",
        partyId: liveInvoice.supplierId,
        funding,
        cashboxId,
        bankAccountId,
        amount: String(payAmount),
        currency: liveInvoice.currency,
        documentDate: todayIsoDate(),
        notes: "",
        purchaseInvoiceId: liveInvoice.id,
      });
      const posted = postReceiptPayment(draft.id);
      setLastPosted(posted);
      onPosted?.(posted);

      const remaining = purchaseInvoiceEffectiveOutstanding(liveInvoice.id);
      toast.push(
        tif(locale, "pi.pay.success").replace("{number}", posted.number),
        "success",
      );

      if (remaining <= 0.009) {
        setAmount("");
      } else {
        setAmount(String(remaining));
        applyFundingPick(funding, remaining);
      }
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError
          ? receiptPaymentErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
        { persistent: true },
      );
    } finally {
      submitLock.current.release();
    }
  }

  const supplierName =
    (locale === "ar" ? supplier?.nameAr : supplier?.nameEn) ??
    liveInvoice.supplierId;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={tif(locale, "pi.pay.title")}
      size="md"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={onClose}
          >
            {to(locale, "ops.cancel")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary min-w-[7.5rem]"
            disabled={!canSubmit}
            onClick={submit}
          >
            {tif(locale, "pi.pay.submit")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5">
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-medium text-[var(--am-text-secondary)]">
              {tif(locale, "pi.supplier")}
            </dt>
            <dd className="mt-0.5 text-[13px] font-semibold text-[var(--am-text-primary)]">
              {supplierName}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--am-text-secondary)]">
              {tif(locale, "bal.code")}
            </dt>
            <dd className="mt-0.5 font-mono text-[13px]" dir="ltr">
              {liveInvoice.number}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[var(--am-text-secondary)]">
              {tif(locale, "rp.outstanding")}
            </dt>
            <dd
              className="mt-0.5 text-[13px] font-semibold tabular-nums"
              dir="ltr"
            >
              {formatMoneyExact(outstanding, currency, locale)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tif(locale, "rp.funding")}
          </span>
          <SearchableEntitySelect
            label={tif(locale, "rp.funding")}
            value={funding}
            disabled={settled}
            onChange={(id) => {
              const next = id as "cashbox" | "bank";
              applyFundingPick(next, payAmount || outstanding);
            }}
            options={[
              {
                id: "cashbox",
                label: tif(locale, "fin.accounts.kind.cashbox"),
              },
              {
                id: "bank",
                label: tif(locale, "fin.accounts.kind.bank"),
              },
            ]}
            placeholder="—"
            searchPlaceholder={
              locale === "ar" ? "بحث في مصادر التمويل…" : "Search funding…"
            }
            emptyLabel={tif(locale, "pi.treasury.empty")}
          />
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tif(locale, "pi.treasury")}
          </span>
          {funding === "cashbox" ? (
            <EntitySelect
              quickCreate="cashbox"
              quickCreateCurrency={currency === "USD" ? "USD" : "EGP"}
              label={tif(locale, "pi.treasury")}
              value={cashboxId}
              disabled={settled}
              onChange={setCashboxId}
              options={currencyCashboxes.map((a) => ({
                id: a.id,
                label: locale === "ar" ? a.nameAr : a.nameEn,
                secondary: `${a.code} · ${formatMoneyExact(a.balance, a.currency, locale)}`,
                keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
              }))}
              placeholder="—"
              searchPlaceholder={to(locale, "po.treasurySearch")}
              emptyLabel={tif(locale, "pi.treasury.empty")}
            />
          ) : (
            <EntitySelect
              quickCreate="bank"
              quickCreateCurrency={currency === "USD" ? "USD" : "EGP"}
              label={tif(locale, "pi.treasury")}
              value={bankAccountId}
              disabled={settled}
              onChange={setBankAccountId}
              options={currencyBanks.map((a) => ({
                id: a.id,
                label: locale === "ar" ? a.nameAr : a.nameEn,
                secondary: `${a.code} · ${formatMoneyExact(a.balance, a.currency, locale)}`,
                keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
              }))}
              placeholder="—"
              searchPlaceholder={to(locale, "po.treasurySearch")}
              emptyLabel={tif(locale, "pi.treasury.empty")}
            />
          )}
          {fundingBalance != null ? (
            <span className="text-[11.5px] text-[var(--am-text-secondary)]">
              {tif(locale, "rp.funding.balance")}:{" "}
              <span
                dir="ltr"
                className="font-medium text-[var(--am-text-primary)]"
              >
                {formatMoneyExact(fundingBalance, currency, locale)}
              </span>
              {shortfall > 0.009 ? (
                <>
                  {" · "}
                  <span className="font-medium text-[var(--am-danger-600)]">
                    {tif(locale, "rp.funding.shortfall")}:{" "}
                    <span dir="ltr">
                      {formatMoneyExact(shortfall, currency, locale)}
                    </span>
                  </span>
                </>
              ) : null}
            </span>
          ) : null}
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-[var(--am-text-secondary)]">
            {tif(locale, "rp.amount")}
          </span>
          <input
            className={fieldClass}
            value={amount}
            disabled={settled}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            dir="ltr"
          />
          {overpay ? (
            <span className="text-[11.5px] text-[var(--am-danger-600)]">
              {tif(locale, "rp.save.blockedOverpay")}
            </span>
          ) : null}
          {settled ? (
            <span className="text-[11.5px] text-[var(--am-danger-600)]">
              {tif(locale, "rp.save.blockedSettled")}
            </span>
          ) : null}
        </label>

        {lastPosted ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-[var(--am-text-secondary)]">
                {tif(locale, "pi.pay.lastVoucher")}
              </p>
              <p className="font-mono text-[13px] font-semibold" dir="ltr">
                {lastPosted.number}
              </p>
            </div>
            <DocumentExportMenu
              compact
              getModel={() => buildReceiptPaymentDocument(lastPosted, locale)}
            />
          </div>
        ) : null}

        {priorPayments.length > 0 ? (
          <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)]">
            <div className="border-b border-[var(--am-border-default)] px-3 py-2">
              <p className="text-[12px] font-semibold text-[var(--am-text-primary)]">
                {tif(locale, "pi.linkedPayments")}
              </p>
            </div>
            <ul className="divide-y divide-[var(--am-border-default)]">
              {priorPayments.map((v) => {
                const box = v.cashboxId ? getCashboxById(v.cashboxId) : null;
                const bank = v.bankAccountId
                  ? getBankAccountById(v.bankAccountId)
                  : null;
                const treasury = box?.code ?? bank?.code ?? "—";
                return (
                  <li
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p
                        className="font-mono text-[12.5px] font-semibold"
                        dir="ltr"
                      >
                        {v.number}
                      </p>
                      <p className="text-[11px] text-[var(--am-text-secondary)]">
                        <span dir="ltr">
                          {formatIsoDate(v.documentDate, locale)}
                        </span>
                        {" · "}
                        <span dir="ltr">
                          {formatMoneyExact(v.amount, v.currency, locale)}
                        </span>
                        {" · "}
                        {v.status}
                        {" · "}
                        {treasury}
                      </p>
                    </div>
                    <DocumentExportMenu
                      compact
                      getModel={() => buildReceiptPaymentDocument(v, locale)}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </ModalDialog>
  );
}
