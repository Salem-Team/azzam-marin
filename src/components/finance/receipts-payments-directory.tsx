"use client";

import type { ReceiptPaymentRecord } from "@/types/finance";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Download,
  FileClock,
  Link2Off,
  Receipt,
  Scale,
  Table2,
  Upload,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import {
  accountName,
  CurrencySwitch,
  FinanceBanner,
  FinanceHome,
  FinanceKpiRow,
  FinanceSectionNav,
  HubSearch,
  Segmented,
  type Currency,
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { tfh } from "@/i18n/finance-hub";
import { buildVoucherKpis, voucherAccount, voucherParty } from "@/lib/finance-hub";
import { formatCount } from "@/lib/format";
import { useClientMounted } from "@/lib/use-client-mounted";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  FinanceEmptyState,
  financeTableClass,
  financeTdClass,
  financeThClass,
  financeTheadClass,
} from "@/components/finance/finance-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { publishTransactionFeedback } from "@/components/ui/transaction-feedback";
import { ToastProvider, useToast } from "@/components/ui/toast";
import {
  receiptPaymentErrorMessage,
  tif,
} from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { getCustomerById, useCustomers } from "@/lib/customers-store";
import {
  endOfDay,
  isoDateInRange,
  resolveDatePreset,
  startOfDay,
  type DateRangeValue,
} from "@/lib/date-range";
import { formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { listPostedInvoicesForSupplier } from "@/lib/accounts-payable";
import {
  createReceiptPayment,
  exportReceiptsPaymentsCsv,
  listAllocatableSalesInvoices,
  paymentFundingShortfall,
  pickFundedTreasuryAccount,
  postReceiptPayment,
  ReceiptPaymentError,
  purchaseInvoiceEffectiveOutstanding,
  salesInvoiceEffectiveOutstanding,
  treasuryAvailableBalance,
  useReceiptsPayments,
  voidReceiptPayment,
  amendPostedReceipt,
} from "@/lib/receipts-payments-store";
import {
  getPurchaseInvoiceById,
  usePurchaseInvoices,
} from "@/lib/purchase-invoices-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { runStorageTransaction } from "@/lib/storage-transaction";
import { buildCustomerBalanceRows } from "@/lib/finance-balances";
import {
  getSalesInvoiceById,
  useSalesInvoices,
} from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import {
  purchaseInvoiceDetailsHref,
  receiptPaymentDetailsHref,
  salesInvoicesHref,
} from "@/lib/record-routes";
import { getSupplierById, useSuppliers } from "@/lib/suppliers-store";
import { resolveVoucherAllocationDisplay } from "@/lib/voucher-allocation-display";
import { useLocale } from "@/providers/locale-provider";
import { cn } from "@/lib/cn";
import { downloadCsvFile } from "@/lib/download-blob";
import { DisabledReason } from "@/components/ui/disabled-reason";

const voucherFieldClass =
  "am-focus-ring mt-1.5 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2.5 text-[length:var(--am-text-xs)] font-medium text-[var(--am-text-primary)] outline-none";

const voucherLabelClass =
  "block text-[length:var(--am-text-2xs)] font-semibold tracking-wide text-[var(--am-text-secondary)]";

const voucherHintClass =
  "mt-1.5 text-[length:var(--am-text-2xs)] text-[var(--am-text-secondary)]";

function VoucherField({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className={voucherLabelClass}>
        {label}
      </label>
      {children}
      {hint}
    </div>
  );
}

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
  const partyParam = searchParams.get("party")?.trim() ?? "";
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
  const [amount, setAmount] = useState("");
  const [funding, setFunding] = useState<"cashbox" | "bank">("cashbox");
  const [cashboxId, setCashboxId] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [salesInvoiceId, setSalesInvoiceId] = useState("");
  const [purchaseInvoiceId, setPurchaseInvoiceId] = useState("");
  const [currency, setCurrency] = useState<"USD" | "EGP">("EGP");
  const mounted = useClientMounted();
  const [typeFilter, setTypeFilter] = useState<"all" | "receipt" | "payment">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "posted" | "void">("all");
  const [query, setQuery] = useState("");
  const [kpiCurrency, setKpiCurrency] = useState<Currency>("EGP");
  const [voidTarget, setVoidTarget] = useState<string | null>(null);
  // Posted customer receipt being corrected (legacy "تعديل سداد العملاء").
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? vouchers.find((v) => v.id === editingId) ?? null : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vouchers
      .filter((v) => {
        if (period && !isoDateInRange(v.documentDate, period)) return false;
        if (typeFilter !== "all" && v.type !== typeFilter) return false;
        if (statusFilter !== "all" && v.status !== statusFilter) return false;
        if (!q) return true;
        const party = voucherParty(v);
        return `${v.number} ${party.code} ${party.nameEn} ${party.nameAr} ${v.notes}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number));
    // Party names come from the customer / supplier stores (search haystack).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vouchers, period, typeFilter, statusFilter, query, customers, suppliers]);

  const kpis = useMemo(() => {
    void [vouchers, cashboxes, banks];
    return mounted ? buildVoucherKpis(period) : null;
  }, [mounted, period, vouchers, cashboxes, banks]);

  void salesInvoices;
  void salesReturns;
  void purchaseInvoices;
  // Signed customer balance in the form currency: + owes us, − credit.
  const partyBalance = useMemo(() => {
    void [vouchers, salesInvoices, salesReturns];
    if (!open || type !== "receipt" || !partyId) return null;
    const row = buildCustomerBalanceRows().find(
      (r) => r.customerId === partyId,
    );
    if (!row) return null;
    return currency === "EGP"
      ? row.outstandingEgp - row.creditSurplusEgp
      : row.outstandingUsd - row.creditSurplusUsd;
  }, [open, type, partyId, currency, vouchers, salesInvoices, salesReturns]);
  const balanceLabel = (n: number) => (
    <span className="font-medium text-[var(--am-text-primary)]">
      <span dir="ltr">{formatMoneyExact(Math.abs(n), currency, locale)}</span>{" "}
      {tif(
        locale,
        n > 0.009
          ? "rp.balance.debit"
          : n < -0.009
            ? "rp.balance.credit"
            : "rp.balance.settled",
      )}
    </span>
  );
  const allocatableSales =
    type === "receipt" && partyId
      ? listAllocatableSalesInvoices(partyId).filter(
          (i) => i.currency === currency,
        )
      : [];
  const allocatablePurchases =
    type === "payment" && partyId
      ? listPostedInvoicesForSupplier(partyId).filter(
          (i) => i.currency === currency && purchaseInvoiceEffectiveOutstanding(i.id) > 0.009,
        )
      : [];

  function applyTreasuryPick(
    nextFunding: "cashbox" | "bank",
    nextCurrency: "USD" | "EGP",
    kind: "receipt" | "payment",
    amt: number,
    preferId?: string | null,
  ) {
    const picked = pickFundedTreasuryAccount({
      funding: nextFunding,
      currency: nextCurrency,
      amount: kind === "payment" ? amt : 0,
      preferId: preferId ?? null,
    });
    setFunding(nextFunding);
    setCurrency(nextCurrency);
    setCashboxId(
      picked.cashboxId ||
        cashboxes.find((c) => c.currency === nextCurrency)?.id ||
        "",
    );
    setBankAccountId(
      picked.bankAccountId ||
        banks.find((b) => b.currency === nextCurrency)?.id ||
        "",
    );
  }

  function openCreate(
    kind: "receipt" | "payment" = "receipt",
    opts?: { purchaseInvoiceId?: string; salesInvoiceId?: string; partyId?: string },
  ): "ok" | "unknown-invoice" | "settled" {
    setEditingId(null);
    setType(kind);
    const parties = kind === "receipt" ? customers : suppliers;
    // Read the store directly — the hook snapshot may predate hydration on deep links.
    const linkedParty = opts?.partyId
      ? kind === "receipt"
        ? getCustomerById(opts.partyId)
        : getSupplierById(opts.partyId)
      : undefined;
    let nextParty =
      linkedParty?.id || (parties.find((p) => p.status === "active")?.id ?? "");
    let nextFunding: "cashbox" | "bank" = "cashbox";
    let nextCurrency: "USD" | "EGP" = "EGP";
    let nextAmount = "";
    let preferCashbox: string | null = null;
    let preferBank: string | null = null;
    let nextSalesInvoiceId = "";
    let nextPurchaseInvoiceId = "";
    let result: "ok" | "unknown-invoice" | "settled" = "ok";

    if (opts?.purchaseInvoiceId) {
      const pi = getPurchaseInvoiceById(opts.purchaseInvoiceId);
      if (!pi) {
        result = "unknown-invoice";
      } else {
        nextParty = pi.supplierId;
        nextCurrency = pi.currency;
        const piOpen = purchaseInvoiceEffectiveOutstanding(pi.id);
        nextAmount = String(Math.max(piOpen, 0));
        nextPurchaseInvoiceId = pi.id;
        if (piOpen <= 0.009) result = "settled";
        if (pi.bankAccountId) {
          nextFunding = "bank";
          preferBank = pi.bankAccountId;
        } else if (pi.cashboxId) {
          nextFunding = "cashbox";
          preferCashbox = pi.cashboxId;
        }
      }
    }

    if (opts?.salesInvoiceId) {
      // Sync hydrate — getSalesInvoiceById calls ensureHydrated().
      const si = getSalesInvoiceById(opts.salesInvoiceId);
      if (!si) {
        result = "unknown-invoice";
      } else {
        nextParty = si.customerId;
        nextCurrency = si.currency;
        nextSalesInvoiceId = si.id;
        const due = salesInvoiceEffectiveOutstanding(si.id);
        // Never fall back to a fake 100 when the invoice is linked — that caused overpayment.
        nextAmount = String(Math.max(due, 0));
        if (due <= 0.009) result = "settled";
      }
    }

    setPartyId(nextParty);
    setSalesInvoiceId(nextSalesInvoiceId);
    setPurchaseInvoiceId(nextPurchaseInvoiceId);
    setAmount(nextAmount);
    applyTreasuryPick(
      nextFunding,
      nextCurrency,
      kind,
      Number(nextAmount) || 0,
      nextFunding === "bank" ? preferBank : preferCashbox,
    );
    setOpen(true);
    return result;
  }

  function openAmend(v: ReceiptPaymentRecord) {
    setEditingId(v.id);
    setType("receipt");
    setPartyId(v.partyId);
    setAmount(String(v.amount));
    setCurrency(v.currency);
    setFunding(v.bankAccountId ? "bank" : "cashbox");
    setCashboxId(v.cashboxId ?? "");
    setBankAccountId(v.bankAccountId ?? "");
    setSalesInvoiceId(v.salesInvoiceId ?? "");
    setPurchaseInvoiceId("");
    setOpen(true);
  }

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

  const formFundingBalance = useMemo(() => {
    if (funding === "cashbox") {
      return currencyCashboxes.find((c) => c.id === cashboxId)?.balance ?? null;
    }
    return currencyBanks.find((b) => b.id === bankAccountId)?.balance ?? null;
  }, [funding, cashboxId, bankAccountId, currencyCashboxes, currencyBanks]);

  const formPaymentShortfall =
    type === "payment" && formFundingBalance != null
      ? Math.max(0, (Number(amount) || 0) - formFundingBalance)
      : 0;

  const linkedSiOutstanding =
    type === "receipt" && salesInvoiceId
      ? salesInvoiceEffectiveOutstanding(salesInvoiceId) +
        // The receipt being corrected is voided first, which frees its amount.
        (editing?.salesInvoiceId === salesInvoiceId ? editing.amount : 0)
      : null;
  const linkedPiOutstanding =
    type === "payment" && purchaseInvoiceId
      ? (getPurchaseInvoiceById(purchaseInvoiceId) ? purchaseInvoiceEffectiveOutstanding(purchaseInvoiceId) : null)
      : null;
  const linkedOutstanding =
    type === "receipt" ? linkedSiOutstanding : linkedPiOutstanding;
  const formSettled =
    linkedOutstanding != null && linkedOutstanding <= 0.009;
  const formOverpay =
    linkedOutstanding != null &&
    linkedOutstanding > 0.009 &&
    (Number(amount) || 0) > linkedOutstanding + 0.009;

  const deepLinkKey = `${createParam}|${piParam}|${siParam}|${partyParam}`;
  const appliedDeepLink = useRef("");

  useEffect(() => {
    if (createParam !== "receipt" && createParam !== "payment") return;
    if (appliedDeepLink.current === deepLinkKey) return;
    // Wait until party masters are readable so openCreate can bind customer/supplier.
    if (createParam === "receipt" && customers.length === 0) return;
    if (createParam === "payment" && suppliers.length === 0) return;

    appliedDeepLink.current = deepLinkKey;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deep-link create once per query
    const outcome = openCreate(createParam, {
      purchaseInvoiceId: piParam || undefined,
      salesInvoiceId: siParam || undefined,
      partyId: partyParam || undefined,
    });
    if (outcome === "unknown-invoice") {
      toast.push(
        receiptPaymentErrorMessage(locale, "unknown-invoice"),
        "error",
        { persistent: false, durationMs: 4500 },
      );
    } else if (outcome === "settled") {
      toast.push(tif(locale, "rp.save.blockedSettled"), "error", {
        persistent: false,
        durationMs: 4500,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once per deep-link key
  }, [deepLinkKey, customers.length, suppliers.length]);

  function saveDraft() {
    if (saving) return;
    if (formSettled) {
      toast.push(tif(locale, "rp.save.blockedSettled"), "error", {
        persistent: false,
        durationMs: 4200,
      });
      return;
    }
    if (formOverpay) {
      toast.push(tif(locale, "rp.save.blockedOverpay"), "error", {
        persistent: false,
        durationMs: 4200,
      });
      return;
    }
    if (formPaymentShortfall > 0.009) {
      toast.push(tif(locale, "rp.err.insufficient-funds"), "error", {
        persistent: false,
        durationMs: 4200,
      });
      return;
    }
    setSaving(true);
    try {
      // Customer receipts post on save (legacy "سداد قسط عميل"); a failed post rolls the draft back.
      const values = {
        type,
        partyType: (type === "receipt" ? "customer" : "supplier") as "customer" | "supplier",
        partyId,
        funding,
        cashboxId,
        bankAccountId,
        amount,
        currency,
        documentDate: editing?.documentDate ?? todayIsoDate(),
        notes: editing?.notes ?? "",
        salesInvoiceId: salesInvoiceId || undefined,
        purchaseInvoiceId: purchaseInvoiceId || undefined,
      };
      if (editing) {
        amendPostedReceipt(editing.id, values);
      } else {
        runStorageTransaction(() => {
          const created = createReceiptPayment(values);
          if (created.type === "receipt") postReceiptPayment(created.id);
        });
      }
      toast.push(
        editing
          ? tif(locale, "rp.amended")
          : type === "receipt"
          ? tif(locale, "rp.savedPosted")
          : to(locale, "ops.saveSuccess"),
        "success",
        { persistent: false, durationMs: 2200 },
      );
      setOpen(false);
      setEditingId(null);
    } catch (e) {
      toast.push(
        e instanceof ReceiptPaymentError
          ? receiptPaymentErrorMessage(locale, e.code)
          : to(locale, "ops.saveError"),
        "error",
        { persistent: false, durationMs: 4500 },
      );
    } finally {
      setSaving(false);
    }
  }

  function rpErrorToast(e: unknown) {
    if (!(e instanceof ReceiptPaymentError)) {
      toast.push(to(locale, "ops.saveError"), "error", { persistent: true });
      return;
    }
    if (e.code === "insufficient-funds") {
      toast.push(tif(locale, "rp.err.insufficient-funds"), "error", {
        persistent: true,
      });
      toast.push(tif(locale, "rp.funding.fundHint"), "info", {
        durationMs: 5000,
      });
      return;
    }
    toast.push(receiptPaymentErrorMessage(locale, e.code), "error", {
      persistent: true,
    });
  }

  const parties = type === "receipt" ? customers : suppliers;

  const salesInvoiceOptions = useMemo(() => {
    const rows = [...allocatableSales];
    if (salesInvoiceId && !rows.some((i) => i.id === salesInvoiceId)) {
      const linked = getSalesInvoiceById(salesInvoiceId);
      if (linked) rows.unshift(linked);
    }
    return rows;
  }, [allocatableSales, salesInvoiceId]);

  const purchaseInvoiceOptions = useMemo(() => {
    const rows = [...allocatablePurchases];
    if (purchaseInvoiceId && !rows.some((i) => i.id === purchaseInvoiceId)) {
      const linked = getPurchaseInvoiceById(purchaseInvoiceId);
      if (linked) rows.unshift(linked);
    }
    return rows;
  }, [allocatablePurchases, purchaseInvoiceId]);

  const canSaveDraft =
    !saving &&
    !formSettled &&
    !formOverpay &&
    formPaymentShortfall <= 0.009 &&
    Boolean(partyId) &&
    (Number(amount) || 0) > 0 &&
    (funding === "cashbox" ? Boolean(cashboxId) : Boolean(bankAccountId));
  // FE-04: the first reason Save is disabled, in form order.
  const saveBlockedReason: string | null = canSaveDraft
    ? null
    : saving
      ? tif(locale, "rp.why.saving")
      : !partyId
        ? tif(locale, "rp.why.party")
        : funding === "cashbox" && !cashboxId
          ? tif(locale, "rp.err.cashbox-required")
          : funding !== "cashbox" && !bankAccountId
            ? tif(locale, "rp.err.bank-required")
            : !((Number(amount) || 0) > 0)
              ? tif(locale, "rp.why.amount")
              : tif(locale, "rp.why.fix-above");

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

  const km = (v: number) => formatMoney(v, kpiCurrency, locale);
  const kNet = kpis ? kpis.receipts[kpiCurrency] - kpis.payments[kpiCurrency] : 0;
  const voucherTiles: HubKpi[] = [
    {
      id: "receipts",
      icon: ArrowDownToLine,
      tone: "green",
      label: tfh(locale, "fh.v.kpi.receipts"),
      value: km(kpis?.receipts[kpiCurrency] ?? 0),
      footer: `${formatCount(kpis?.receiptCount ?? 0, locale)} ${tfh(locale, "fh.v.kpi.count")}`,
    },
    {
      id: "payments",
      icon: ArrowUpFromLine,
      tone: "orange",
      label: tfh(locale, "fh.v.kpi.payments"),
      value: km(kpis?.payments[kpiCurrency] ?? 0),
      footer: `${formatCount(kpis?.paymentCount ?? 0, locale)} ${tfh(locale, "fh.v.kpi.count")}`,
    },
    {
      id: "net",
      icon: Scale,
      tone: kNet < 0 ? "red" : "blue",
      label: tfh(locale, "fh.v.kpi.net"),
      value: `${kNet > 0 ? "+" : ""}${km(kNet)}`,
      footer: tfh(locale, "fh.v.kpi.netFoot"),
    },
    {
      id: "drafts",
      icon: FileClock,
      tone: "purple",
      label: tfh(locale, "fh.v.kpi.drafts"),
      value: formatCount(kpis?.drafts ?? 0, locale),
      footer: tfh(locale, "fh.v.kpi.draftsFoot"),
    },
    {
      id: "unallocated",
      icon: Link2Off,
      tone: "orange",
      label: tfh(locale, "fh.v.kpi.unallocated"),
      value: formatCount(kpis?.unallocated ?? 0, locale),
      footer: tfh(locale, "fh.v.kpi.unallocatedFoot"),
      valueTone: "neutral",
    },
    {
      id: "voided",
      icon: Ban,
      tone: "red",
      label: tfh(locale, "fh.v.kpi.voided"),
      value: formatCount(kpis?.voided ?? 0, locale),
      footer: tfh(locale, "fh.v.kpi.voidedFoot"),
      valueTone: "neutral",
    },
  ];

  const voidVoucher = voidTarget ? vouchers.find((v) => v.id === voidTarget) : undefined;

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Receipt}
          title={tfh(locale, "fh.v.title")}
          subtitle={tfh(locale, "fh.v.tagline")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={kpiCurrency} onChange={setKpiCurrency} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)}>
                <Upload className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tif(locale, "rp.import")}</span>
              </button>
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                disabled={filtered.length === 0}
                onClick={() => {
                  // UTF-8 BOM so Excel reads Arabic party names.
                  downloadCsvFile(exportReceiptsPaymentsCsv(filtered), "receipts-payments.csv");
                  toast.push(tif(locale, "rp.toast.exported"));
                }}
              >
                <Download className="size-4" aria-hidden />
                <span className="max-xl:sr-only">{tif(locale, "rp.export")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => openCreate("payment")}>
                <ArrowUpFromLine className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, "fh.ov.newPayment")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openCreate("receipt")}>
                <ArrowDownToLine className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tfh(locale, "fh.ov.newReceipt")}</span>
              </button>
            </>
          }
        />
        <FinanceKpiRow tiles={voucherTiles} />
      </div>

      <FinanceSectionNav />

      <div className="relative z-[1]">
      <DashboardCard
        title={tfh(locale, "fh.v.table")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            <HubSearch value={query} onChange={setQuery} placeholder={tfh(locale, "fh.search")} />
            <Segmented
              value={typeFilter}
              onChange={setTypeFilter}
              ariaLabel={tif(locale, "rp.type")}
              options={[
                { id: "all", label: tfh(locale, "fh.v.type.all") },
                { id: "receipt", label: tfh(locale, "fh.v.type.receipt") },
                { id: "payment", label: tfh(locale, "fh.v.type.payment") },
              ]}
            />
            <Segmented
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel={tif(locale, "rp.status")}
              options={[
                { id: "all", label: tfh(locale, "fh.status.all") },
                { id: "draft", label: tfh(locale, "fh.v.status.draft") },
                { id: "posted", label: tfh(locale, "fh.v.status.posted") },
                { id: "void", label: tfh(locale, "fh.v.status.void") },
              ]}
            />
          </div>
        }
      >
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
                    {tfh(locale, "fh.v.col.party")}
                  </th>
                  <th className={`${financeThClass} text-start`}>
                    {tfh(locale, "fh.v.col.account")}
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
                  <RecordTableRow
                    key={v.id}
                    className={cn(
                      highlightId === v.id || highlightId === v.number
                        ? "bg-[color-mix(in_srgb,var(--am-blue-500)_12%,transparent)]"
                        : undefined,
                    )}
                  >
                    <td className={`${financeTdClass} relative font-mono`} dir="ltr" data-rp-id={v.id}>
                      <StretchedRecordLink
                        href={receiptPaymentDetailsHref(v.id)}
                        label={v.number}
                        className="font-bold text-[var(--am-blue-700)]"
                      >
                        {v.number}
                      </StretchedRecordLink>
                      {v.amendsId || v.amendedById ? (
                        <span className="block font-sans text-[length:var(--am-text-2xs)] font-normal text-[var(--am-text-muted)]">
                          {v.amendsId
                            ? `${tif(locale, "rp.amendsLabel")} ${vouchers.find((x) => x.id === v.amendsId)?.number ?? ""}`
                            : `${tif(locale, "rp.amendedByLabel")} ${vouchers.find((x) => x.id === v.amendedById)?.number ?? ""}`}
                        </span>
                      ) : null}
                    </td>
                    <td className={financeTdClass}>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[12px] font-bold",
                          v.type === "receipt" ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]",
                        )}
                      >
                        {v.type === "receipt" ? (
                          <ArrowDownToLine className="size-3.5" aria-hidden />
                        ) : (
                          <ArrowUpFromLine className="size-3.5" aria-hidden />
                        )}
                        {v.type === "receipt"
                          ? tif(locale, "rp.type.receipt")
                          : tif(locale, "rp.type.payment")}
                      </span>
                    </td>
                    <td className={`${financeTdClass} max-w-[12rem]`}>
                      {(() => {
                        const party = voucherParty(v);
                        return (
                          <span className="block truncate font-semibold text-[var(--am-text-primary)]" title={accountName(party, locale)}>
                            {accountName(party, locale)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className={`${financeTdClass} whitespace-nowrap text-[var(--am-text-secondary)]`}>
                      {(() => {
                        const acct = voucherAccount(v);
                        return acct ? (
                          <span dir="ltr">{acct.code}</span>
                        ) : (
                          "—"
                        );
                      })()}
                    </td>
                    <td className={financeTdClass} dir="ltr">
                      {formatIsoDate(v.documentDate, locale)}
                    </td>
                    <td
                      className={`${financeTdClass} am-text-financial text-end font-semibold`}
                      dir="ltr"
                    >
                      {formatMoneyExact(v.amount, v.currency, locale)}
                    </td>
                    <td className={`${financeTdClass} relative z-[2]`} data-row-ignore>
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
                    <td className={`${financeTdClass} relative z-[2] text-end`} data-row-ignore>
                      {v.status === "draft" ? (
                        (() => {
                          const shortfall = paymentFundingShortfall(v);
                          const available = treasuryAvailableBalance(v);
                          const blocked = shortfall > 0.009;
                          return (
                            <button
                              type="button"
                              className="am-btn am-btn--secondary text-[11px]"
                              disabled={blocked}
                              title={
                                blocked
                                  ? tif(locale, "rp.post.blockedFunds")
                                  : undefined
                              }
                              onClick={() => {
                                if (!submitLock.current.tryAcquire()) return;
                                try {
                                  const posted = postReceiptPayment(v.id);
                                  toast.push(
                                    tif(locale, "rp.status.posted"),
                                    "success",
                                    { durationMs: 1800 },
                                  );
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
                                  if (
                                    e instanceof ReceiptPaymentError &&
                                    e.code === "insufficient-funds" &&
                                    available != null
                                  ) {
                                    toast.push(
                                      tif(
                                        locale,
                                        "rp.err.insufficient-funds.detail",
                                      )
                                        .replace(
                                          "{available}",
                                          formatMoneyExact(available, v.currency, locale),
                                        )
                                        .replace(
                                          "{needed}",
                                          formatMoneyExact(v.amount, v.currency, locale),
                                        ),
                                      "error",
                                      { persistent: true },
                                    );
                                    toast.push(
                                      tif(locale, "rp.funding.fundHint"),
                                      "info",
                                      { durationMs: 5000 },
                                    );
                                  } else {
                                    rpErrorToast(e);
                                  }
                                } finally {
                                  submitLock.current.release();
                                }
                              }}
                            >
                              {tif(locale, "rp.post")}
                            </button>
                          );
                        })()
                      ) : null}
                      {v.status === "posted" &&
                      v.type === "receipt" &&
                      v.partyType === "customer" ? (
                        <button
                          type="button"
                          className="am-btn am-btn--secondary me-1.5 text-[11px]"
                          onClick={() => openAmend(v)}
                        >
                          {tif(locale, "rp.amend")}
                        </button>
                      ) : null}
                      {v.status === "posted" ? (
                        <button
                          type="button"
                          className="am-btn am-btn--secondary text-[11px]"
                          onClick={() => setVoidTarget(v.id)}
                        >
                          {tif(locale, "rp.void")}
                        </button>
                      ) : null}
                    </td>
                  </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DashboardCard>
      </div>
      <ModalDialog
        open={open}
        onClose={() => {
          setOpen(false);
          setEditingId(null);
        }}
        title={
          editing
            ? `${tif(locale, "rp.amend.title")} ${editing.number}`
            : tif(locale, "rp.add")
        }
        size="md"
        footer={
          <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:justify-end">
            <DisabledReason id="rp-save-why" reason={saveBlockedReason} className="sm:me-auto" />
            <button
              type="button"
              className="am-btn am-btn--primary min-w-[7.5rem] px-6"
              onClick={saveDraft}
              disabled={!canSaveDraft}
              aria-describedby={saveBlockedReason ? "rp-save-why" : undefined}
            >
              {to(locale, "ops.save")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <VoucherField label={tif(locale, "rp.type")}>
            <SearchableEntitySelect
              className="mt-1.5 w-full"
              label={tif(locale, "rp.type")}
              value={type}
              disabled={Boolean(editing)}
              onChange={(id) => {
                const next = id as "receipt" | "payment";
                setType(next);
                setSalesInvoiceId("");
                setPurchaseInvoiceId("");
                setPartyId(
                  next === "receipt"
                    ? (customers.find((c) => c.status === "active")?.id ?? "")
                    : (suppliers.find((s) => s.status === "active")?.id ?? ""),
                );
                setAmount("100");
              }}
              options={[
                {
                  id: "receipt",
                  label: tif(locale, "rp.type.receipt"),
                },
                {
                  id: "payment",
                  label: tif(locale, "rp.type.payment"),
                },
              ]}
              searchPlaceholder={
                locale === "ar" ? "بحث في النوع…" : "Search type…"
              }
            />
          </VoucherField>

          <VoucherField
            label={tif(locale, "rp.party")}
            hint={
              partyBalance != null ? (
                <p className={voucherHintClass}>
                  {tif(locale, "rp.partyBalance")}:{" "}
                  {balanceLabel(partyBalance)}
                  {" · "}
                  {tif(locale, "rp.balanceAfter")}:{" "}
                  {balanceLabel(
                    partyBalance -
                      (Number(amount) || 0) +
                      (editing && editing.partyId === partyId && editing.currency === currency
                        ? editing.amount
                        : 0),
                  )}
                </p>
              ) : null
            }
          >
            <EntitySelect
              quickCreate={type === "receipt" ? "customer" : "supplier"}
              className="mt-1.5 w-full"
              label={tif(locale, "rp.party")}
              value={partyId}
              onChange={(id) => {
                setPartyId(id);
                setSalesInvoiceId("");
                setPurchaseInvoiceId("");
              }}
              options={parties.map((p) => ({
                id: p.id,
                label: locale === "ar" ? p.nameAr : p.nameEn,
                secondary: p.code,
                keywords: `${p.nameEn} ${p.nameAr} ${p.code}`,
              }))}
              placeholder="—"
              searchPlaceholder={
                locale === "ar" ? "بحث في الطرف…" : "Search party…"
              }
            />
          </VoucherField>

          <VoucherField label={tif(locale, "cb.currency")}>
            <SearchableEntitySelect
              className="mt-1.5 w-full"
              label={tif(locale, "cb.currency")}
              value={currency}
              onChange={(id) => {
                const next = id as "USD" | "EGP";
                setCurrency(next);
                setSalesInvoiceId("");
                setPurchaseInvoiceId("");
                const picked = pickFundedTreasuryAccount({
                  funding,
                  currency: next,
                  amount: type === "payment" ? Number(amount) || 0 : 0,
                });
                setCashboxId(picked.cashboxId);
                setBankAccountId(picked.bankAccountId);
              }}
              options={[
                { id: "USD", label: "USD" },
                { id: "EGP", label: "EGP" },
              ]}
              searchPlaceholder={
                locale === "ar" ? "بحث في العملة…" : "Search currency…"
              }
            />
          </VoucherField>

          <VoucherField label={tif(locale, "rp.funding")}>
            <SearchableEntitySelect
              className="mt-1.5 w-full"
              label={tif(locale, "rp.funding")}
              value={funding}
              onChange={(id) => {
                const next = id as "cashbox" | "bank";
                setFunding(next);
                const picked = pickFundedTreasuryAccount({
                  funding: next,
                  currency,
                  amount: type === "payment" ? Number(amount) || 0 : 0,
                });
                setCashboxId(picked.cashboxId);
                setBankAccountId(picked.bankAccountId);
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
              searchPlaceholder={to(locale, "po.treasurySearch")}
            />
          </VoucherField>

          <VoucherField
            label={tif(locale, "pi.treasury")}
            hint={
              formFundingBalance != null || formPaymentShortfall > 0.009 ? (
                <div className="space-y-1">
                  {formFundingBalance != null ? (
                    <p className={voucherHintClass}>
                      {tif(locale, "rp.funding.balance")}:{" "}
                      <span
                        dir="ltr"
                        className="font-medium text-[var(--am-text-primary)]"
                      >
                        {formatMoneyExact(formFundingBalance, currency, locale)}
                      </span>
                      {formPaymentShortfall > 0.009 ? (
                        <>
                          {" · "}
                          <span className="font-medium text-[var(--am-danger-600)]">
                            {tif(locale, "rp.funding.shortfall")}:{" "}
                            <span dir="ltr">
                              {formatMoneyExact(
                                formPaymentShortfall,
                                currency,
                                locale,
                              )}
                            </span>
                          </span>
                        </>
                      ) : null}
                    </p>
                  ) : null}
                  {formPaymentShortfall > 0.009 ? (
                    <p className="text-[length:var(--am-text-2xs)] text-[var(--am-danger-600)]">
                      {tif(locale, "rp.funding.fundHint")}
                    </p>
                  ) : null}
                </div>
              ) : null
            }
          >
            {funding === "cashbox" ? (
              <EntitySelect
                quickCreate="cashbox"
                quickCreateCurrency={currency === "USD" ? "USD" : "EGP"}
                className="mt-1.5 w-full"
                label={tif(locale, "pi.treasury")}
                value={cashboxId}
                onChange={setCashboxId}
                options={[
                  ...(currencyCashboxes.length === 0
                    ? [{ id: "", label: tif(locale, "pi.treasury.empty") }]
                    : []),
                  ...currencyCashboxes.map((a) => ({
                    id: a.id,
                    label: locale === "ar" ? a.nameAr : a.nameEn,
                    secondary: `${a.code} · ${formatMoneyExact(a.balance, a.currency, locale)}`,
                    keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
                  })),
                ]}
                placeholder="—"
                searchPlaceholder={to(locale, "po.treasurySearch")}
                emptyLabel={tif(locale, "pi.treasury.empty")}
              />
            ) : (
              <EntitySelect
                quickCreate="bank"
                quickCreateCurrency={currency === "USD" ? "USD" : "EGP"}
                className="mt-1.5 w-full"
                label={tif(locale, "pi.treasury")}
                value={bankAccountId}
                onChange={setBankAccountId}
                options={[
                  ...(currencyBanks.length === 0
                    ? [{ id: "", label: tif(locale, "pi.treasury.empty") }]
                    : []),
                  ...currencyBanks.map((a) => ({
                    id: a.id,
                    label: locale === "ar" ? a.nameAr : a.nameEn,
                    secondary: `${a.code} · ${formatMoneyExact(a.balance, a.currency, locale)}`,
                    keywords: `${a.nameEn} ${a.nameAr} ${a.code}`,
                  })),
                ]}
                placeholder="—"
                searchPlaceholder={to(locale, "po.treasurySearch")}
                emptyLabel={tif(locale, "pi.treasury.empty")}
              />
            )}
          </VoucherField>

          {type === "receipt" ? (
            <VoucherField
              label={tif(locale, "rp.salesInvoice")}
              hint={
                linkedOutstanding != null || formSettled || formOverpay ? (
                  <div className="space-y-1">
                    {linkedOutstanding != null ? (
                      <p className={voucherHintClass}>
                        {tif(locale, "rp.outstanding")}:{" "}
                        <span
                          dir="ltr"
                          className="font-medium text-[var(--am-text-primary)]"
                        >
                          {formatMoneyExact(linkedOutstanding, currency, locale)}
                        </span>
                      </p>
                    ) : null}
                    {formSettled ? (
                      <p className="text-[length:var(--am-text-2xs)] text-[var(--am-danger-600)]">
                        {tif(locale, "rp.save.blockedSettled")}
                      </p>
                    ) : null}
                    {formOverpay ? (
                      <p className="text-[length:var(--am-text-2xs)] text-[var(--am-danger-600)]">
                        {tif(locale, "rp.save.blockedOverpay")}
                      </p>
                    ) : null}
                  </div>
                ) : null
              }
            >
              <SearchableEntitySelect
                className="mt-1.5 w-full"
                label={tif(locale, "rp.salesInvoice")}
                value={salesInvoiceId}
                onChange={(id) => {
                  setSalesInvoiceId(id);
                  if (!id) return;
                  const si = getSalesInvoiceById(id);
                  if (!si) return;
                  setPartyId(si.customerId);
                  setCurrency(si.currency);
                  const due = salesInvoiceEffectiveOutstanding(si.id);
                  setAmount(String(Math.max(due, 0)));
                  applyTreasuryPick("cashbox", si.currency, "receipt", 0);
                }}
                options={[
                  { id: "", label: tif(locale, "rp.none") },
                  ...salesInvoiceOptions.map((inv) => {
                    const due = salesInvoiceEffectiveOutstanding(inv.id);
                    return {
                      id: inv.id,
                      label: inv.number,
                      secondary: formatMoneyExact(due, inv.currency, locale),
                      keywords: inv.number,
                    };
                  }),
                ]}
                placeholder={tif(locale, "rp.none")}
                searchPlaceholder={
                  locale === "ar"
                    ? "بحث في فواتير المبيعات…"
                    : "Search sales invoices…"
                }
              />
            </VoucherField>
          ) : (
            <VoucherField
              label={tif(locale, "rp.purchaseInvoice")}
              hint={
                linkedOutstanding != null || formSettled || formOverpay ? (
                  <div className="space-y-1">
                    {linkedOutstanding != null ? (
                      <p className={voucherHintClass}>
                        {tif(locale, "rp.outstanding")}:{" "}
                        <span
                          dir="ltr"
                          className="font-medium text-[var(--am-text-primary)]"
                        >
                          {formatMoneyExact(linkedOutstanding, currency, locale)}
                        </span>
                      </p>
                    ) : null}
                    {formSettled ? (
                      <p className="text-[length:var(--am-text-2xs)] text-[var(--am-danger-600)]">
                        {tif(locale, "rp.save.blockedSettled")}
                      </p>
                    ) : null}
                    {formOverpay ? (
                      <p className="text-[length:var(--am-text-2xs)] text-[var(--am-danger-600)]">
                        {tif(locale, "rp.save.blockedOverpay")}
                      </p>
                    ) : null}
                  </div>
                ) : null
              }
            >
              <SearchableEntitySelect
                className="mt-1.5 w-full"
                label={tif(locale, "rp.purchaseInvoice")}
                value={purchaseInvoiceId}
                onChange={(id) => {
                  setPurchaseInvoiceId(id);
                  if (!id) return;
                  const pi = getPurchaseInvoiceById(id);
                  if (!pi) return;
                  setPartyId(pi.supplierId);
                  setCurrency(pi.currency);
                  const piOpen = purchaseInvoiceEffectiveOutstanding(pi.id);
                  setAmount(String(Math.max(piOpen, 0)));
                  const nextFunding = pi.bankAccountId ? "bank" : "cashbox";
                  applyTreasuryPick(
                    nextFunding,
                    pi.currency,
                    "payment",
                    piOpen,
                    pi.bankAccountId ?? pi.cashboxId,
                  );
                }}
                options={[
                  { id: "", label: tif(locale, "rp.none") },
                  ...purchaseInvoiceOptions.map((inv) => {
                    const due =
                      "outstandingAmount" in inv
                        ? purchaseInvoiceEffectiveOutstanding(inv.id)
                        : 0;
                    return {
                      id: inv.id,
                      label: inv.number,
                      secondary: formatMoneyExact(due, inv.currency, locale),
                      keywords: inv.number,
                    };
                  }),
                ]}
                placeholder={tif(locale, "rp.none")}
                searchPlaceholder={
                  locale === "ar"
                    ? "بحث في فواتير المشتريات…"
                    : "Search purchase invoices…"
                }
              />
            </VoucherField>
          )}

          <VoucherField label={tif(locale, "rp.amount")} htmlFor="rp-amount">
            <input
              id="rp-amount"
              className={voucherFieldClass}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              dir="ltr"
            />
          </VoucherField>
        </div>
      </ModalDialog>
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "rp.import")}
      >
        <p className="text-[13px]">{tif(locale, "rp.importUnavailable")}</p>
      </ModalDialog>
      <ModalDialog
        open={Boolean(voidVoucher)}
        onClose={() => setVoidTarget(null)}
        size="md"
        title={tfh(locale, "fh.vd.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setVoidTarget(null)}>
              {tfh(locale, "fh.cancel")}
            </button>
            <button
              type="button"
              className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]"
              onClick={() => {
                if (!voidVoucher) return;
                try {
                  voidReceiptPayment(voidVoucher.id);
                  toast.push(tfh(locale, "fh.vd.voided"), "success");
                } catch (e) {
                  rpErrorToast(e);
                } finally {
                  setVoidTarget(null);
                }
              }}
            >
              {tfh(locale, "fh.vd.void")}
            </button>
          </div>
        }
      >
        {voidVoucher ? (
          <div className="flex flex-col gap-2 text-[13px]">
            <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
              {voidVoucher.number} · {formatMoneyExact(voidVoucher.amount, voidVoucher.currency, locale)}
            </p>
            <p className="leading-relaxed text-[var(--am-text-secondary)]">{tfh(locale, "fh.vd.voidBody")}</p>
          </div>
        ) : null}
      </ModalDialog>
    </FinanceHome>
  );
}

export function ReceiptsPaymentsDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
