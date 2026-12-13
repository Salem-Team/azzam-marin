"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Download,
  Landmark,
  Layers,
  Plus,
  Scale,
  Table2,
  Upload,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { CashFlowChartCard, TreasuryDonutCard } from "@/components/finance/finance-charts";
import {
  accountName,
  csvCell,
  CurrencySwitch,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HUB_INPUT,
  HUB_NUM,
  HUB_TD,
  HUB_TH,
  HUB_THEAD,
  HubEmpty,
  HubSearch,
  Segmented,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { financeHubErrorMessage, tfh } from "@/i18n/finance-hub";
import { createBankAccount, transferBetweenBankAccounts, useBankAccounts } from "@/lib/bank-accounts-store";
import { createCashbox, useCashboxes } from "@/lib/cashboxes-store";
import { cn } from "@/lib/cn";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import {
  buildAccountStatement,
  buildCashFlowSeries,
  buildCashFlowSummaries,
  lastMovementAt,
  listTreasuryAccounts,
  pickGranularity,
  treasuryAccountHref,
  type TreasuryAccount,
  type TreasuryKind,
} from "@/lib/finance-hub";
import { formatCount, formatIsoDate, formatMoney } from "@/lib/format";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

/* ─────────────────────────── Create dialog ─────────────────────────── */

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={htmlFor} className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[11px] text-[var(--am-text-muted)]">{hint}</p> : null}
    </div>
  );
}

function CreateAccountDialog({ kind, open, onClose }: { kind: TreasuryKind; open: boolean; onClose: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [opening, setOpening] = useState("");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCode("");
    setNameEn("");
    setNameAr("");
    setBankName("");
    setAccountNumber("");
    setCurrency("EGP");
    setOpening("");
    setError(null);
  }

  function close() {
    reset();
    onClose();
  }

  function save() {
    setError(null);
    const openingValue = opening.trim() === "" ? 0 : Number(opening);
    if (!Number.isFinite(openingValue) || openingValue < 0) {
      setError(tfh(locale, "fh.err.invalid-amount"));
      return;
    }
    try {
      const base = { code, nameEn, nameAr, currency, status: "active" as const, openingBalance: String(openingValue) };
      if (kind === "cashbox") createCashbox(base);
      else createBankAccount({ ...base, bankName, accountNumber });
      toast.push(tfh(locale, "fh.toast.created"), "success");
      close();
    } catch (e) {
      setError(financeHubErrorMessage(locale, e));
    }
  }

  const canSave = code.trim() && nameEn.trim() && nameAr.trim() && (kind === "cashbox" || bankName.trim());

  return (
    <ModalDialog
      open={open}
      onClose={close}
      size="md"
      title={tfh(locale, kind === "cashbox" ? "fh.tr.addCashbox" : "fh.tr.addBank")}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
            {tfh(locale, "fh.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={!canSave}>
            {tfh(locale, "fh.save")}
          </button>
        </div>
      }
    >
      <form
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) save();
        }}
      >
        <Field label={`${tfh(locale, "fh.form.code")} *`} htmlFor="fh-code">
          <input
            id="fh-code"
            className={cn(HUB_INPUT, "font-mono uppercase")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            dir="ltr"
            autoComplete="off"
            placeholder={kind === "cashbox" ? "CB-MAIN" : "BANK-EGP"}
          />
        </Field>
        <Field label={tfh(locale, "fh.form.currency")} htmlFor="fh-currency">
          <div id="fh-currency">
            <CurrencySwitch value={currency} onChange={setCurrency} />
          </div>
        </Field>
        <Field label={`${tfh(locale, "fh.form.nameEn")} *`} htmlFor="fh-name-en">
          <input id="fh-name-en" className={HUB_INPUT} value={nameEn} onChange={(e) => setNameEn(e.target.value)} dir="ltr" />
        </Field>
        <Field label={`${tfh(locale, "fh.form.nameAr")} *`} htmlFor="fh-name-ar">
          <input id="fh-name-ar" className={HUB_INPUT} value={nameAr} onChange={(e) => setNameAr(e.target.value)} dir="rtl" />
        </Field>
        {kind === "bank" ? (
          <>
            <Field label={`${tfh(locale, "fh.form.bankName")} *`} htmlFor="fh-bank">
              <input id="fh-bank" className={HUB_INPUT} value={bankName} onChange={(e) => setBankName(e.target.value)} />
            </Field>
            <Field label={tfh(locale, "fh.form.accountNumber")} htmlFor="fh-acct">
              <input
                id="fh-acct"
                className={cn(HUB_INPUT, "font-mono")}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                dir="ltr"
                autoComplete="off"
              />
            </Field>
          </>
        ) : null}
        <div className="sm:col-span-2">
          <Field label={`${tfh(locale, "fh.form.opening")} (${currency})`} htmlFor="fh-opening" hint={tfh(locale, "fh.form.openingHint")}>
            <input
              id="fh-opening"
              className={cn(HUB_INPUT, "tabular-nums")}
              value={opening}
              onChange={(e) => setOpening(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              placeholder="0"
            />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="text-[12px] font-semibold text-[var(--am-danger-600)] sm:col-span-2">
            {error}
          </p>
        ) : null}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </ModalDialog>
  );
}

/* ─────────────────────────── Transfer dialog ─────────────────────────── */

export function BankTransferDialog({
  open,
  onClose,
  defaultFromId,
}: {
  open: boolean;
  onClose: () => void;
  defaultFromId?: string;
}) {
  const { locale } = useLocale();
  const toast = useToast();
  const banks = useBankAccounts();
  const active = banks.filter((b) => b.status === "active");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const effectiveFrom = fromId || defaultFromId || active[0]?.id || "";
  const from = active.find((b) => b.id === effectiveFrom);
  const targets = active.filter((b) => b.id !== effectiveFrom && (!from || b.currency === from.currency));
  const effectiveTo = targets.some((b) => b.id === toId) ? toId : (targets[0]?.id ?? "");

  function close() {
    setFromId("");
    setToId("");
    setAmount("");
    setNotes("");
    setError(null);
    onClose();
  }

  function save() {
    setError(null);
    try {
      transferBetweenBankAccounts({
        fromBankAccountId: effectiveFrom,
        toBankAccountId: effectiveTo,
        amount: Number(amount),
        notes,
      });
      toast.push(tfh(locale, "fh.xfer.done"), "success");
      close();
    } catch (e) {
      setError(financeHubErrorMessage(locale, e));
    }
  }

  const amountValue = Number(amount);
  const canSave = Boolean(from && effectiveTo && Number.isFinite(amountValue) && amountValue > 0);

  return (
    <ModalDialog
      open={open}
      onClose={close}
      size="md"
      title={tfh(locale, "fh.xfer.title")}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={close}>
            {tfh(locale, "fh.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={save} disabled={!canSave}>
            {tfh(locale, "fh.confirm")}
          </button>
        </div>
      }
    >
      {active.length < 2 ? (
        <p className="text-[13px] text-[var(--am-text-secondary)]">{tfh(locale, "fh.xfer.needTwo")}</p>
      ) : (
        <form
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSave) save();
          }}
        >
          <Field
            label={tfh(locale, "fh.xfer.from")}
            htmlFor="fh-x-from"
            hint={from ? `${tfh(locale, "fh.xfer.available")}: ${formatMoney(from.balance, from.currency, locale)}` : undefined}
          >
            <select id="fh-x-from" className={HUB_INPUT} value={effectiveFrom} onChange={(e) => setFromId(e.target.value)}>
              {active.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {accountName(b, locale)} ({b.currency})
                </option>
              ))}
            </select>
          </Field>
          <Field label={tfh(locale, "fh.xfer.to")} htmlFor="fh-x-to">
            <select
              id="fh-x-to"
              className={HUB_INPUT}
              value={effectiveTo}
              onChange={(e) => setToId(e.target.value)}
              disabled={targets.length === 0}
            >
              {targets.length === 0 ? <option value="">—</option> : null}
              {targets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {accountName(b, locale)} ({b.currency})
                </option>
              ))}
            </select>
          </Field>
          <Field label={`${tfh(locale, "fh.xfer.amount")}${from ? ` (${from.currency})` : ""}`} htmlFor="fh-x-amount">
            <input
              id="fh-x-amount"
              className={cn(HUB_INPUT, "tabular-nums")}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              dir="ltr"
              placeholder="0"
            />
          </Field>
          <Field label={tfh(locale, "fh.xfer.notes")} htmlFor="fh-x-notes">
            <input id="fh-x-notes" className={HUB_INPUT} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <p className="text-[11.5px] text-[var(--am-text-muted)] sm:col-span-2">{tfh(locale, "fh.xfer.rule")}</p>
          {targets.length === 0 ? (
            <p className="text-[12px] font-semibold text-[var(--am-warning-600)] sm:col-span-2">{tfh(locale, "fh.err.currency-mismatch")}</p>
          ) : null}
          {error ? (
            <p role="alert" className="text-[12px] font-semibold text-[var(--am-danger-600)] sm:col-span-2">
              {error}
            </p>
          ) : null}
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>
      )}
    </ModalDialog>
  );
}

/** Opens the transfer dialog once when the URL carries `?transfer=1`. */
function TransferDeepLink({ onOpen }: { onOpen: () => void }) {
  const searchParams = useSearchParams();
  const wants = searchParams.get("transfer") === "1";
  useEffect(() => {
    if (wants) onOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deep-link once
  }, [wants]);
  return null;
}

/* ─────────────────────────── Table ─────────────────────────── */

interface AccountRow {
  account: TreasuryAccount;
  periodIn: number;
  periodOut: number;
  last: string | null;
}

function AccountsTableCard({
  kind,
  rows,
  onAdd,
}: {
  kind: TreasuryKind;
  rows: AccountRow[];
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(({ account: a }) => {
      if (status !== "all" && a.status !== status) return false;
      if (!q) return true;
      return `${a.code} ${a.nameEn} ${a.nameAr} ${a.bankName ?? ""} ${a.accountNumber ?? ""}`.toLowerCase().includes(q);
    });
  }, [rows, query, status]);
  const Icon = kind === "cashbox" ? Wallet : Landmark;

  return (
    <DashboardCard
      title={tfh(locale, "fh.tr.table")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <HubSearch value={query} onChange={setQuery} placeholder={tfh(locale, "fh.search")} />
          <Segmented
            value={status}
            onChange={setStatus}
            ariaLabel={tfh(locale, "fh.tr.col.status")}
            options={[
              { id: "all", label: tfh(locale, "fh.status.all") },
              { id: "active", label: tfh(locale, "fh.status.active") },
              { id: "inactive", label: tfh(locale, "fh.status.inactive") },
            ]}
          />
        </div>
      }
    >
      {rows.length === 0 ? (
        <HubEmpty
          icon={Icon}
          message={tfh(locale, kind === "cashbox" ? "fh.tr.empty.cashbox" : "fh.tr.empty.bank")}
          action={
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {tfh(locale, kind === "cashbox" ? "fh.tr.addCashbox" : "fh.tr.addBank")}
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tfh(locale, "fh.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[760px] text-[12.5px]">
              <thead className={HUB_THEAD}>
                <tr>
                  <th className={HUB_TH}>{tfh(locale, "fh.acc.account")}</th>
                  {kind === "bank" ? <th className={HUB_TH}>{tfh(locale, "fh.tr.col.bank")}</th> : null}
                  <th className={HUB_TH}>{tfh(locale, "fh.acc.currency")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.tr.col.in")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.tr.col.out")}</th>
                  <th className={cn(HUB_TH, "text-end")}>{tfh(locale, "fh.acc.balance")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.acc.lastMove")}</th>
                  <th className={HUB_TH}>{tfh(locale, "fh.tr.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ account: a, periodIn, periodOut, last }) => (
                  <RecordTableRow key={a.id}>
                    <td className={cn(HUB_TD, "relative")}>
                      <StretchedRecordLink href={treasuryAccountHref(a)} label={`${a.code} — ${accountName(a, locale)}`}>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                            aria-hidden
                          >
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-[var(--am-text-primary)]">{accountName(a, locale)}</span>
                            <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                              {a.code}
                            </span>
                          </span>
                        </span>
                      </StretchedRecordLink>
                    </td>
                    {kind === "bank" ? (
                      <td className={HUB_TD}>
                        <span className="block truncate">{a.bankName ?? "—"}</span>
                        {a.accountNumber ? (
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            •••• {a.accountNumber.slice(-4)}
                          </span>
                        ) : null}
                      </td>
                    ) : null}
                    <td className={cn(HUB_TD, "font-bold text-[var(--am-text-secondary)]")}>{a.currency}</td>
                    <td className={cn(HUB_NUM, "text-[var(--am-success-600)]")} dir="ltr">
                      {formatMoney(periodIn, a.currency, locale)}
                    </td>
                    <td className={cn(HUB_NUM, "text-[var(--am-danger-600)]")} dir="ltr">
                      {formatMoney(periodOut, a.currency, locale)}
                    </td>
                    <td className={cn(HUB_NUM, "font-extrabold text-[var(--am-text-primary)]")} dir="ltr">
                      {formatMoney(a.balance, a.currency, locale)}
                    </td>
                    <td className={cn(HUB_TD, "whitespace-nowrap text-[var(--am-text-secondary)]")} dir="ltr">
                      {last ? formatIsoDate(last, locale) : "—"}
                    </td>
                    <td className={HUB_TD}>
                      <StatusBadge
                        tone={a.status === "active" ? "approved" : "inventory"}
                        label={tfh(locale, a.status === "active" ? "fh.status.active" : "fh.status.inactive")}
                      />
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {filtered.map(({ account: a, periodIn, periodOut }) => (
              <li key={a.id}>
                <RecordCardLink href={treasuryAccountHref(a)} label={`${a.code} — ${accountName(a, locale)}`} className="px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-bold">{accountName(a, locale)}</span>
                      <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {a.code} · {a.currency}
                      </span>
                    </span>
                    <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {formatMoney(a.balance, a.currency, locale)}
                    </span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <dt className="text-[var(--am-text-muted)]">{tfh(locale, "fh.tr.col.in")}</dt>
                      <dd className="font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                        {formatMoney(periodIn, a.currency, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--am-text-muted)]">{tfh(locale, "fh.tr.col.out")}</dt>
                      <dd className="font-bold tabular-nums text-[var(--am-danger-600)]" dir="ltr">
                        {formatMoney(periodOut, a.currency, locale)}
                      </dd>
                    </div>
                  </dl>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function Workspace({ kind }: { kind: TreasuryKind }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const vouchers = useReceiptsPayments();
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currencyChoice, setCurrencyChoice] = useState<Currency | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const accounts = useMemo(() => {
    void [cashboxes, banks, vouchers];
    return mounted ? listTreasuryAccounts(kind) : [];
  }, [mounted, kind, cashboxes, banks, vouchers]);

  const active = accounts.filter((a) => a.status === "active");
  const balance = { EGP: 0, USD: 0 };
  for (const a of active) balance[a.currency] += a.balance;
  const autoCurrency: Currency = Math.abs(balance.EGP) < 0.005 && Math.abs(balance.USD) > 0.005 ? "USD" : "EGP";
  const currency = currencyChoice ?? autoCurrency;

  const flows = useMemo(() => buildCashFlowSummaries(period, accounts), [period, accounts]);
  const granularity = pickGranularity(period);
  const series = useMemo(() => buildCashFlowSeries(period, currency, granularity, accounts), [period, currency, granularity, accounts]);
  const rows: AccountRow[] = useMemo(
    () =>
      accounts.map((account) => {
        const st = buildAccountStatement(account, period);
        return { account, periodIn: st.totalIn, periodOut: st.totalOut, last: lastMovementAt(account) };
      }),
    [accounts, period],
  );

  const flow = flows[currency];
  const m = (v: number) => formatMoney(v, currency, locale);
  const isCash = kind === "cashbox";

  const tiles: HubKpi[] = [
    {
      id: "egp",
      icon: isCash ? Wallet : Landmark,
      tone: "blue",
      label: `${tfh(locale, "fh.tr.kpi.balance")} · EGP`,
      value: formatMoney(balance.EGP, "EGP", locale),
      footer: tfh(locale, "fh.tr.kpi.balanceFoot"),
    },
    {
      id: "usd",
      icon: isCash ? Wallet : Landmark,
      tone: "purple",
      label: `${tfh(locale, "fh.tr.kpi.balance")} · USD`,
      value: formatMoney(balance.USD, "USD", locale),
      footer: tfh(locale, "fh.tr.kpi.balanceFoot"),
    },
    {
      id: "in",
      icon: ArrowDownToLine,
      tone: "green",
      label: `${tfh(locale, "fh.tr.kpi.in")} · ${currency}`,
      value: m(flow.inflows),
      footer: tfh(locale, "fh.tr.kpi.periodFoot"),
    },
    {
      id: "out",
      icon: ArrowUpFromLine,
      tone: "red",
      label: `${tfh(locale, "fh.tr.kpi.out")} · ${currency}`,
      value: m(flow.outflows),
      footer: tfh(locale, "fh.tr.kpi.periodFoot"),
    },
    isCash
      ? {
          id: "net",
          icon: Scale,
          tone: flow.net < 0 ? "red" : "green",
          label: `${tfh(locale, "fh.tr.kpi.net")} · ${currency}`,
          value: `${flow.net > 0 ? "+" : ""}${m(flow.net)}`,
          footer: tfh(locale, "fh.tr.kpi.netFoot"),
        }
      : {
          id: "transfers",
          icon: ArrowLeftRight,
          tone: "orange",
          label: `${tfh(locale, "fh.tr.kpi.transfers")} · ${currency}`,
          value: m(flow.transferOut),
          footer: tfh(locale, "fh.tr.kpi.transfersFoot"),
          valueTone: "neutral",
        },
    {
      id: "count",
      icon: Layers,
      tone: "blue",
      label: tfh(locale, "fh.tr.kpi.accounts"),
      value: `${formatCount(active.length, locale)} / ${formatCount(accounts.length, locale)}`,
      footer: tfh(locale, "fh.tr.kpi.accountsFoot"),
      valueTone: "neutral",
    },
  ];

  function exportCsv() {
    const header = ["kind", "code", "nameEn", "nameAr", "bank", "currency", "periodIn", "periodOut", "balance", "status"];
    const lines = [header.join(",")];
    for (const { account: a, periodIn, periodOut } of rows) {
      lines.push(
        [kind, a.code, a.nameEn, a.nameAr, a.bankName ?? "", a.currency, periodIn, periodOut, a.balance, a.status]
          .map(csvCell)
          .join(","),
      );
    }
    downloadCsv(lines.join("\n"), isCash ? "cashboxes.csv" : "bank-accounts.csv");
    toast.push(tfh(locale, "fh.toast.exported"), "success");
  }

  return (
    <FinanceHome>
      {!isCash ? (
        <Suspense fallback={null}>
          <TransferDeepLink onOpen={() => setTransferOpen(true)} />
        </Suspense>
      ) : null}
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={isCash ? Wallet : Landmark}
          title={tfh(locale, isCash ? "fh.tr.cashboxes.title" : "fh.tr.banks.title")}
          subtitle={tfh(locale, isCash ? "fh.tr.cashboxes.tagline" : "fh.tr.banks.tagline")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrencyChoice} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tfh(locale, "fh.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} title={(rows.length === 0) ? nothingToExportTitle(locale) : undefined}>
                <Download className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tfh(locale, "fh.export")}</span>
              </button>
              {!isCash ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setTransferOpen(true)}>
                  <ArrowLeftRight className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">{tfh(locale, "fh.xfer.title")}</span>
                </button>
              ) : null}
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, isCash ? "fh.tr.addCashbox" : "fh.tr.addBank")}</span>
              </button>
            </>
          }
        />
        <FinanceKpiRow tiles={tiles} />
      </div>

      <FinanceSectionNav />

      <div className="am-ptr-mid-grid am-fh-split-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <CashFlowChartCard
            series={series}
            granularity={granularity}
            currency={currency}
            action={<span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">{tfh(locale, "fh.cashNotProfit")}</span>}
          />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <TreasuryDonutCard
            title={tfh(locale, "fh.tr.dist")}
            currency={currency}
            accounts={active.filter((a) => a.currency === currency)}
          />
        </div>
      </div>

      <div className="relative z-[1]">
        <AccountsTableCard kind={kind} rows={rows} onAdd={() => setCreateOpen(true)} />
      </div>

      <CreateAccountDialog kind={kind} open={createOpen} onClose={() => setCreateOpen(false)} />
      {!isCash ? <BankTransferDialog open={transferOpen} onClose={() => setTransferOpen(false)} /> : null}
      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} size="md" title={tfh(locale, "fh.importTitle")}>
        <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">{tfh(locale, "fh.importUnavailable")}</p>
      </ModalDialog>
    </FinanceHome>
  );
}

export function TreasuryAccountsWorkspace({ kind }: { kind: TreasuryKind }) {
  return (
    <ToastProvider>
      <Workspace kind={kind} />
    </ToastProvider>
  );
}
