"use client";

"use no memo";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, FilePenLine, Send } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { EditIconButton, useFinDialog } from "@/components/reports/financial/fin-dialogs";
import { Money, partyName, useCashVisible } from "@/components/reports/financial/fin-shared";
import { useToast } from "@/components/ui/toast";
import { finDialogError, tfr } from "@/i18n/financial-reports";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { getCustomerById } from "@/lib/customers-store";
import type { FinCurrency, TreasuryKind } from "@/lib/financial-reports-hub";
import { formatIsoDate } from "@/lib/format";
import { postReceiptPayment, useReceiptsPayments } from "@/lib/receipts-payments-store";
import { receiptPaymentDetailsHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { useLocale } from "@/providers/locale-provider";
import type { ReceiptPaymentRecord } from "@/types/finance";

export interface DraftFilter {
  currency?: FinCurrency;
  treasury?: TreasuryKind;
  partyType?: "customer" | "supplier";
  partyId?: string;
}

function matches(v: ReceiptPaymentRecord, f: DraftFilter): boolean {
  if (v.status !== "draft") return false;
  if (f.currency && v.currency !== f.currency) return false;
  if (f.treasury === "bank" && !v.bankAccountId) return false;
  if (f.treasury === "cash" && !v.cashboxId) return false;
  if (f.partyType && v.partyType !== f.partyType) return false;
  if (f.partyId && v.partyId !== f.partyId) return false;
  return true;
}

/**
 * Draft receipt / payment vouchers awaiting posting. Drafts are editable;
 * posted vouchers are append-only (void + re-issue), so they never appear here.
 * Renders nothing when there are no drafts.
 */
export function DraftVouchersCard({ filter = {}, className }: { filter?: DraftFilter; className?: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const openDialog = useFinDialog();
  const cashVisible = useCashVisible();
  const drafts = useReceiptsPayments().filter((v) => matches(v, filter));

  if (!cashVisible || drafts.length === 0) return null;

  function post(v: ReceiptPaymentRecord) {
    try {
      postReceiptPayment(v.id);
      toast.push(tfr(locale, "fr.d.ok.voucherPosted"));
    } catch (e) {
      toast.push(finDialogError(locale, e), "error");
    }
  }

  return (
    <DashboardCard
      title={tfr(locale, "fr.d.drafts")}
      icon={<FilePenLine className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className={cn("h-auto min-h-0", className)}
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)]">
          {drafts.length}
        </span>
      }
    >
      <ul className="divide-y divide-[var(--am-border-default)]">
        {drafts.map((v) => {
          const receipt = v.type === "receipt";
          const party = v.partyType === "customer" ? getCustomerById(v.partyId) : getSupplierById(v.partyId);
          const account = v.bankAccountId ? getBankAccountById(v.bankAccountId) : v.cashboxId ? getCashboxById(v.cashboxId) : undefined;
          const Icon = receipt ? ArrowDownLeft : ArrowUpRight;
          return (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-2.5 sm:flex-nowrap">
              <span
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                  receipt
                    ? "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                    : "bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
                )}
              >
                <Icon className="size-[18px] rtl:-scale-x-100" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <Link
                  href={receiptPaymentDetailsHref(v.id)}
                  className="am-focus-ring block truncate rounded text-[12.5px] font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)] hover:underline"
                >
                  <span dir="ltr">{v.number}</span>
                  <span className="text-[var(--am-text-muted)]"> · </span>
                  {party ? partyName(party, locale) : v.partyId}
                </Link>
                <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                  {formatIsoDate(v.documentDate, locale)}
                  {account ? ` · ${account.code}` : ""}
                </span>
              </span>
              <Money
                value={v.amount}
                currency={v.currency}
                className={cn("shrink-0 text-[12.5px] font-extrabold", receipt ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]")}
              />
              <span className="flex shrink-0 items-center gap-1 max-sm:ms-auto">
                <EditIconButton
                  label={`${tfr(locale, "fr.d.edit")} ${v.number}`}
                  onClick={() => openDialog({ kind: "voucher", type: v.type, voucherId: v.id })}
                />
                <button
                  type="button"
                  onClick={() => post(v)}
                  className="am-btn am-btn--secondary am-focus-ring inline-flex items-center gap-1.5 px-2.5 text-[11.5px]"
                >
                  <Send className="size-3.5 rtl:-scale-x-100" aria-hidden />
                  {tfr(locale, "fr.d.post")}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
