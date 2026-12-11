"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  Upload,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import {
  FinanceEmptyState,
  financeNestedTableClass,
  financeNestedTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import {
  isoDateInRange,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import {
  BankAccountError,
  createBankAccount,
  exportBankAccountsCsv,
  transferBetweenBankAccounts,
  useBankAccounts,
} from "@/lib/bank-accounts-store";
import { formatDateTime, formatMoney } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const accounts = useBankAccounts();
  const [open, setOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [code, setCode] = useState("BANK-EGP");
  const [nameEn, setNameEn] = useState("Operating EGP account");
  const [nameAr, setNameAr] = useState("حساب تشغيلي بالجنيه");
  const [bankName, setBankName] = useState("Demo Bank");
  const [opening, setOpening] = useState("0");
  const [currency, setCurrency] = useState<"USD" | "EGP">("EGP");
  const [fromBankId, setFromBankId] = useState("");
  const [toBankId, setToBankId] = useState("");
  const [transferAmount, setTransferAmount] = useState("100");
  const [transferNotes, setTransferNotes] = useState("");

  function save() {
    try {
      createBankAccount({
        code,
        nameEn,
        nameAr,
        bankName,
        accountNumber: "",
        currency,
        status: "active",
        openingBalance: opening,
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

  function openTransfer() {
    const active = accounts.filter((a) => a.status === "active");
    setFromBankId(active[0]?.id ?? "");
    setToBankId(active[1]?.id ?? active[0]?.id ?? "");
    setTransferAmount("100");
    setTransferNotes("");
    setTransferOpen(true);
  }

  useEffect(() => {
    if (searchParams.get("transfer") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link open once
      openTransfer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deep-link once
  }, [searchParams]);

  function saveTransfer() {
    try {
      transferBetweenBankAccounts({
        fromBankAccountId: fromBankId,
        toBankAccountId: toBankId,
        amount: Number(transferAmount),
        notes: transferNotes,
      });
      toast.push(tif(locale, "bank.toast.transferred"));
      setTransferOpen(false);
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
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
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
            className="am-btn am-btn--secondary"
            onClick={openTransfer}
            disabled={accounts.filter((a) => a.status === "active").length < 2}
          >
            <ArrowLeftRight className="size-3.5" aria-hidden />
            {tif(locale, "bank.transfer")}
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
          <FinanceEmptyState
            message={tif(locale, "bank.empty")}
            actionLabel={tif(locale, "bank.add")}
            onAction={() => setOpen(true)}
          />
        ) : (
          <ul className="divide-y divide-[var(--am-border-default)]">
            {accounts.map((b) => {
              const expanded = expandedId === b.id;
              const movements = b.movements.filter((m) => {
                if (!period) return true;
                return isoDateInRange(m.at, period);
              });
              return (
                <li key={b.id}>
                  <button
                    type="button"
                    className="am-focus-ring flex w-full items-center gap-2 px-3 py-2.5 text-start text-[12.5px]"
                    onClick={() =>
                      setExpandedId((id) => (id === b.id ? null : b.id))
                    }
                    aria-expanded={expanded}
                  >
                    {expanded ? (
                      <ChevronDown className="size-3.5 shrink-0" aria-hidden />
                    ) : (
                      <ChevronRight
                        className="size-3.5 shrink-0 rtl:rotate-180"
                        aria-hidden
                      />
                    )}
                    <span className="font-mono" dir="ltr">
                      {b.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {locale === "ar" ? b.nameAr : b.nameEn}
                    </span>
                    <span className="font-semibold tabular-nums" dir="ltr">
                      {formatMoney(b.balance, b.currency, locale)}
                    </span>
                  </button>
                  {expanded ? (
                    <div className="border-t border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_55%,var(--am-surface-raised))] px-3 py-2">
                      <p className="mb-2 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                        {tif(locale, "cb.movements")}
                      </p>
                      {movements.length === 0 ? (
                        <p className="py-3 text-center text-[12px] text-[var(--am-text-muted)]">
                          {tif(locale, "cb.movementsEmpty")}
                        </p>
                      ) : (
                        <table className={financeNestedTableClass}>
                          <thead className={financeNestedTheadClass}>
                            <tr>
                              <th className="px-2 py-1 text-start">
                                {tif(locale, "cb.col.when")}
                              </th>
                              <th className="px-2 py-1 text-start">
                                {tif(locale, "cb.col.ref")}
                              </th>
                              <th className="px-2 py-1 text-end">
                                {tif(locale, "cb.col.amount")}
                              </th>
                              <th className="px-2 py-1 text-end">
                                {tif(locale, "cb.col.balanceAfter")}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {movements.map((m) => (
                              <tr
                                key={m.id}
                                className="border-t border-[var(--am-border-default)]"
                              >
                                <td className="px-2 py-1.5" dir="ltr">
                                  {formatDateTime(m.at, locale)}
                                </td>
                                <td
                                  className="px-2 py-1.5 font-mono text-[11px]"
                                  dir="ltr"
                                >
                                  {m.referenceId || "—"}
                                </td>
                                <td
                                  className={`px-2 py-1.5 text-end tabular-nums ${
                                    m.amount < 0
                                      ? "text-[var(--am-danger-600)]"
                                      : "text-[var(--am-success-600)]"
                                  }`}
                                  dir="ltr"
                                >
                                  {formatMoney(m.amount, b.currency, locale)}
                                </td>
                                <td
                                  className="px-2 py-1.5 text-end tabular-nums"
                                  dir="ltr"
                                >
                                  {formatMoney(
                                    m.balanceAfter,
                                    b.currency,
                                    locale,
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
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
            aria-label="Name EN"
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            aria-label="Name AR"
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            aria-label={tif(locale, "bank.name")}
          />
          <SearchableEntitySelect
            className="w-full"
            label={tif(locale, "cb.currency")}
            value={currency}
            onChange={(id) => setCurrency(id as "USD" | "EGP")}
            options={[
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
            searchPlaceholder={
              locale === "ar" ? "بحث في العملة…" : "Search currency…"
            }
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            dir="ltr"
            aria-label={tif(locale, "cb.opening")}
          />
          <button type="button" className="am-btn am-btn--primary" onClick={save}>
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
      <ModalDialog
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title={tif(locale, "bank.transfer")}
      >
        <div className="flex flex-col gap-2">
          <label className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "bank.transferFrom")}
          </label>
          <SearchableEntitySelect
            className="w-full"
            label={tif(locale, "bank.transferFrom")}
            value={fromBankId}
            onChange={setFromBankId}
            options={accounts
              .filter((a) => a.status === "active")
              .map((a) => ({
                id: a.id,
                label: locale === "ar" ? a.nameAr : a.nameEn,
                secondary: `${a.code} · ${formatMoney(a.balance, a.currency, locale)}`,
                keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
              }))}
            placeholder="—"
            searchPlaceholder={to(locale, "po.treasurySearch")}
          />
          <label className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "bank.transferTo")}
          </label>
          <SearchableEntitySelect
            className="w-full"
            label={tif(locale, "bank.transferTo")}
            value={toBankId}
            onChange={setToBankId}
            options={accounts
              .filter((a) => a.status === "active")
              .map((a) => ({
                id: a.id,
                label: locale === "ar" ? a.nameAr : a.nameEn,
                secondary: `${a.code} · ${formatMoney(a.balance, a.currency, locale)}`,
                keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
              }))}
            placeholder="—"
            searchPlaceholder={to(locale, "po.treasurySearch")}
          />
          <label className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "bank.transferAmount")}
          </label>
          <input
            className="am-input"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            inputMode="decimal"
            dir="ltr"
          />
          <label className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {tif(locale, "bank.transferNotes")}
          </label>
          <input
            className="am-input"
            value={transferNotes}
            onChange={(e) => setTransferNotes(e.target.value)}
          />
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={saveTransfer}
          >
            {tif(locale, "bank.transfer")}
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
