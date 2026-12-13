"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Banknote,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  Coins,
  CreditCard,
  FilePenLine,
  FileText,
  GitCompareArrows,
  History,
  Landmark,
  ListOrdered,
  NotebookPen,
  PackageCheck,
  PackageMinus,
  Receipt,
  Route,
  Scale,
  Send,
  ShieldCheck,
  Truck,
  Wallet,
  Warehouse,
  X,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import {
  PI_APPROVAL_TONE,
  PI_PAYMENT_TONE,
  PI_RECEIVE_TONE,
  supplierName,
} from "@/components/purchasing/purchase-invoices-directory";
import { PurchaseInvoiceCreateDialog } from "@/components/purchasing/purchase-invoice-create-dialog";
import { SupplierPaymentDialog } from "@/components/purchasing/supplier-payment-dialog";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { purchaseInvoiceErrorMessage, tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import { tpi, type PurchaseInvoicesHubKey } from "@/i18n/purchase-invoices-hub";
import { tprt } from "@/i18n/purchase-returns";
import { usePurchaseReturns } from "@/lib/purchase-returns-store";
import { buildPurchaseInvoiceApBreakdown } from "@/lib/accounts-payable";
import { useApprovalRequests, useApprovalRules } from "@/lib/approvals-store";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { buildPurchaseInvoiceDocument, buildReceiptPaymentDocument } from "@/lib/build-document-models";
import { getCashboxById } from "@/lib/cashboxes-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatEgp, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { getItemById, useItems } from "@/lib/items-store";
import { evaluateInvoiceMatch, receivedQtyByItemForPo } from "@/lib/purchase-invoice-matching";
import {
  goodsReceiptsForInvoice,
  purchaseInvoiceApproval,
  purchaseInvoiceCanPost,
  purchaseInvoiceOverdueDays,
  purchaseInvoicePaidAmount,
  purchaseInvoiceReturnCredit,
  purchaseInvoicePaymentState,
  purchaseInvoiceProcess,
  purchaseInvoiceReceiveProgress,
  purchaseInvoiceReceiveState,
  purchaseInvoiceRemaining,
  submitPurchaseInvoiceForApproval,
  toEgpAmount,
  type PiProcessStep,
} from "@/lib/purchase-invoices-hub";
import {
  getPurchaseInvoiceById,
  postPurchaseInvoice,
  purchaseInvoiceCanReceiveGoods,
  purchaseInvoiceLineTotal,
  purchaseInvoiceTotal,
  PurchaseInvoiceError,
  usePurchaseInvoices,
  voidPurchaseInvoice,
  revisePurchaseInvoice,
} from "@/lib/purchase-invoices-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  bankAccountDetailsHref,
  cashboxDetailsHref,
  goodsReceiptsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  receiptPaymentDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { getWarehouseById, useWarehouses } from "@/lib/warehouses-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { publishTransactionFeedback } from "@/components/ui/transaction-feedback";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";
import { parseApprovedValue } from "@/lib/purchase-invoice-approval";

/** D13: the value a stale approval request was raised for, formatted. */
function approvedValueLabel(value: string, locale: "en" | "ar"): string {
  const parsed = parseApprovedValue(value);
  return parsed?.currency ? formatMoneyExact(parsed.amount, parsed.currency, locale) : value;
}

type Tab = "overview" | "lines" | "payments" | "receiving" | "activity";

const TABS: { id: Tab; icon: typeof Receipt }[] = [
  { id: "overview", icon: Receipt },
  { id: "lines", icon: ListOrdered },
  { id: "payments", icon: CreditCard },
  { id: "receiving", icon: Truck },
  { id: "activity", icon: History },
];

const TH = "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";
const NUM = "px-3 py-2.5 text-end tabular-nums whitespace-nowrap";
const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

function EmptyState({ icon: Icon, label }: { icon: typeof History; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Receipt; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function linkClass() {
  return "text-[var(--am-text-link)] hover:underline";
}

/* ─────────────────────────── Process stepper ─────────────────────────── */

function ProcessCard({ steps }: { steps: PiProcessStep[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard title={tpi(locale, "pih.d.process")} icon={<Route className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5">
      <ol className="relative flex flex-col">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          const tone =
            step.state === "done"
              ? "bg-[var(--am-success-600)] text-white"
              : step.state === "current"
                ? "bg-[var(--am-blue-700)] text-white ring-4 ring-[color-mix(in_srgb,var(--am-blue-700)_18%,transparent)]"
                : step.state === "blocked"
                  ? "bg-[var(--am-danger-600)] text-white"
                  : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)] border border-[var(--am-border-default)]";
          const Icon =
            step.state === "done" ? Check : step.state === "blocked" ? X : step.state === "skipped" ? CircleDashed : null;
          const caption =
            step.state === "done"
              ? step.date
                ? step.date.length > 10
                  ? formatDateTime(step.date, locale)
                  : formatIsoDate(step.date, locale)
                : null
              : tpi(locale, `pih.d.step.${step.state === "skipped" ? "skipped" : step.state}` as PurchaseInvoicesHubKey);
          return (
            <li key={step.id} className="relative flex gap-3 pb-3.5 last:pb-0">
              {!last ? (
                <span
                  className={cn(
                    "absolute start-[13px] top-7 h-[calc(100%-1.5rem)] w-0.5 rounded-full",
                    step.state === "done" ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]",
                  )}
                  aria-hidden
                />
              ) : null}
              <span className={cn("relative z-[1] inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold", tone)}>
                {Icon ? <Icon className="size-3.5" aria-hidden /> : <span dir="ltr">{i + 1}</span>}
              </span>
              <span className="min-w-0 pt-0.5">
                <span
                  className={cn(
                    "block text-[12.5px] font-bold",
                    step.state === "skipped" || step.state === "todo" ? "text-[var(--am-text-secondary)]" : "text-[var(--am-text-primary)]",
                  )}
                >
                  {tpi(locale, `pih.d.step.${step.id}` as PurchaseInvoicesHubKey)}
                </span>
                {caption ? (
                  <span
                    className={cn(
                      "block text-[11px]",
                      step.state === "blocked" ? "font-semibold text-[var(--am-danger-600)]" : step.state === "current" ? "font-semibold text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]",
                    )}
                    dir={step.state === "done" ? "ltr" : undefined}
                  >
                    {caption}
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function treasuryLink(inv: PurchaseInvoiceRecord, locale: Locale): ReactNode {
  if (inv.cashboxId) {
    const box = getCashboxById(inv.cashboxId);
    return (
      <Link href={cashboxDetailsHref(inv.cashboxId)} className={linkClass()}>
        {box ? `${box.code} — ${locale === "ar" ? box.nameAr : box.nameEn}` : inv.cashboxId}
      </Link>
    );
  }
  if (inv.bankAccountId) {
    const bank = getBankAccountById(inv.bankAccountId);
    return (
      <Link href={bankAccountDetailsHref(inv.bankAccountId)} className={linkClass()}>
        {bank ? `${bank.code} — ${locale === "ar" ? bank.nameAr : bank.nameEn}` : inv.bankAccountId}
      </Link>
    );
  }
  return null;
}

function DetailsInner({ id }: { id: string }) {
  // Derived values read several stores (approvals, receipts, payments) by
  // invoice id — opt out of compiler auto-memoization keyed on arguments.
  "use no memo";
  const { locale, dir } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const invoices = usePurchaseInvoices();
  const vouchers = useReceiptsPayments();
  const purchaseReturns = usePurchaseReturns();
  const receiptsAll = useGoodsReceipts();
  const purchaseOrders = usePurchaseOrders();
  const approvalRules = useApprovalRules();
  const approvalRequests = useApprovalRequests();
  const activity = useClientActivity();

  const [tab, setTab] = useState<Tab>("overview");
  const [payOpen, setPayOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  // ?edit=1 lands here from "edit posted" (DEC-TA3-D01) — open the draft form.
  useEffect(() => {
    if (searchParams.get("edit") !== "1") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot URL intent
    setEditOpen(true);
    router.replace(purchaseInvoiceDetailsHref(id), { scroll: false });
  }, [searchParams, router, id]);
  const suppliersAll = useSuppliers();
  const itemsAll = useItems();
  const warehousesAll = useWarehouses();
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [reason, setReason] = useState("");

  const invoice = useMemo(
    () => (mounted ? (invoices.find((row) => row.id === id || row.number === id) ?? getPurchaseInvoiceById(id)) : undefined),
    [mounted, invoices, id],
  );

  const derived = useMemo(() => {
    if (!invoice) return null;
    void receiptsAll;
    void vouchers;
    void purchaseOrders;
    void approvalRules;
    void approvalRequests;
    void purchaseReturns;
    return {
      total: purchaseInvoiceTotal(invoice),
      paid: purchaseInvoicePaidAmount(invoice),
      returned: purchaseInvoiceReturnCredit(invoice),
      remaining: purchaseInvoiceRemaining(invoice),
      pay: purchaseInvoicePaymentState(invoice),
      recv: purchaseInvoiceReceiveState(invoice),
      progress: purchaseInvoiceReceiveProgress(invoice),
      overdue: purchaseInvoiceOverdueDays(invoice),
      approval: purchaseInvoiceApproval(invoice),
      canPost: purchaseInvoiceCanPost(invoice),
      canReceive: purchaseInvoiceCanReceiveGoods(invoice),
      process: purchaseInvoiceProcess(invoice),
      receipts: goodsReceiptsForInvoice(invoice),
      receivedByItem: receivedQtyByItemForPo(invoice.purchaseOrderId),
      match: evaluateInvoiceMatch(invoice),
      egp: toEgpAmount(purchaseInvoiceTotal(invoice), invoice.currency, invoice.invoiceDate),
    };
  }, [invoice, receiptsAll, purchaseOrders, approvalRules, approvalRequests, purchaseReturns, vouchers]);

  const breakdown = useMemo(() => {
    void vouchers;
    void purchaseReturns;
    return invoice && invoice.status === "posted" ? buildPurchaseInvoiceApBreakdown(invoice) : null;
  }, [invoice, vouchers, purchaseReturns]);

  const payments = useMemo(
    () =>
      invoice
        ? vouchers
            .filter((v) => v.type === "payment" && v.purchaseInvoiceId === invoice.id)
            .sort((a, b) => b.documentDate.localeCompare(a.documentDate))
        : [],
    [vouchers, invoice],
  );

  const events = useMemo(() => {
    if (!invoice) return [];
    const reqIds = new Set(
      approvalRequests.filter((r) => r.entityType === "purchase-invoice" && r.entityId === invoice.id).map((r) => r.id),
    );
    return activity
      .filter(
        (e) =>
          (e.entityType === "purchase-invoice" && (e.entityId === invoice.id || e.entityId === invoice.number)) ||
          (e.entityType === "approval_request" && reqIds.has(e.entityId)),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [activity, approvalRequests, invoice]);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="min-h-[104px] animate-pulse rounded-[12px] bg-[var(--am-navy-900)] opacity-80" aria-hidden />
      </PageFrame>
    );
  }

  if (!invoice || !derived) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={FileText} label={tpi(locale, "pih.d.notFound")} />
        <Link href="/purchase-invoices" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tpi(locale, "pih.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const inv = invoice;
  const d = derived;
  const money = (v: number) => formatMoneyExact(v, inv.currency, locale);
  const warehouse = inv.warehouseId ? getWarehouseById(inv.warehouseId) : undefined;
  const name = supplierName(inv.supplierId, locale);
  const activePayments = payments.filter((p) => p.status !== "void");
  const linkedReturns = purchaseReturns.filter((r) => r.invoiceId === inv.id && r.status === "posted");
  const approvalState = d.approval.state;

  function errorText(e: unknown) {
    if (e instanceof PurchaseInvoiceError) {
      return e.code === "has-payments" ? tpi(locale, "pih.err.hasPayments") : purchaseInvoiceErrorMessage(locale, e.code);
    }
    return to(locale, "ops.saveError");
  }

  function post() {
    try {
      postPurchaseInvoice(inv.id);
      toast.push(tpi(locale, "pih.posted"), "success");
    } catch (e) {
      toast.push(errorText(e), "error", { persistent: true });
    }
  }

  function confirmVoid() {
    try {
      voidPurchaseInvoice(inv.id);
      toast.push(tpi(locale, "pih.d.void.done"), "success");
      setVoidOpen(false);
    } catch (e) {
      toast.push(errorText(e), "error", { persistent: true });
    }
  }

  function confirmRevise() {
    try {
      const draft = revisePurchaseInvoice(inv.id);
      toast.push(tpi(locale, "pih.d.revise.done", { number: draft.number }), "success");
      setReviseOpen(false);
      router.push(`${purchaseInvoiceDetailsHref(draft.id)}?edit=1`);
    } catch (e) {
      toast.push(errorText(e), "error", { persistent: true });
    }
  }

  function submitApproval() {
    if (!reason.trim()) return;
    try {
      submitPurchaseInvoiceForApproval(inv, reason);
      toast.push(tpi(locale, "pih.d.approval.sent"), "success");
      setApprovalOpen(false);
      setReason("");
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  const dueFooter =
    d.pay === "paid"
      ? tpi(locale, "pih.d.kpi.settled")
      : d.overdue == null
        ? formatIsoDate(inv.invoiceDate, locale)
        : d.overdue > 0
          ? tpi(locale, "pih.d.kpi.overdue", { n: formatCount(d.overdue, locale) })
          : d.overdue === 0
            ? tpi(locale, "pih.d.kpi.dueToday")
            : tpi(locale, "pih.d.kpi.dueIn", { n: formatCount(-d.overdue, locale) });

  const kpis = [
    {
      id: "total",
      icon: Receipt,
      tone: "blue" as const,
      label: tpi(locale, "pih.d.kpi.total"),
      value: money(d.total),
      footer: tpi(locale, "pih.d.kpi.totalFoot", { n: formatCount(inv.lines.length, locale) }),
    },
    {
      id: "paid",
      icon: CheckCircle2,
      tone: "green" as const,
      label: tpi(locale, "pih.d.kpi.paid"),
      value: money(d.paid),
      footer:
        d.returned > 0.009
          ? `${tpi(locale, "pih.d.kpi.paidFoot", { n: formatCount(activePayments.length, locale) })} · ${tpi(locale, "pih.d.kpi.returnedFoot", { amt: money(d.returned) })}`
          : tpi(locale, "pih.d.kpi.paidFoot", { n: formatCount(activePayments.length, locale) }),
    },
    {
      id: "remaining",
      icon: Wallet,
      tone: d.remaining > 0.009 && inv.status !== "void" ? ("orange" as const) : ("green" as const),
      label: tpi(locale, "pih.d.kpi.remaining"),
      value: money(d.remaining),
      footer: tpi(locale, "pih.d.kpi.remainingFoot"),
    },
    {
      id: "due",
      icon: CalendarClock,
      tone: d.overdue != null && d.overdue > 0 ? ("red" as const) : ("purple" as const),
      label: tpi(locale, "pih.d.kpi.due"),
      value: formatIsoDate(inv.dueDate, locale),
      footer: dueFooter,
    },
    {
      id: "received",
      icon: PackageCheck,
      tone: d.recv === "done" ? ("green" as const) : ("blue" as const),
      label: tpi(locale, "pih.d.kpi.received"),
      value: `${Math.round(d.progress.percent)}%`,
      footer: tpi(locale, "pih.d.kpi.receivedFoot", {
        a: formatCount(d.progress.received, locale),
        b: formatCount(d.progress.ordered, locale),
      }),
    },
    {
      id: "egp",
      icon: Coins,
      tone: "purple" as const,
      label: tpi(locale, "pih.d.kpi.egp"),
      value: d.egp == null ? tpi(locale, "pih.d.kpi.noRate") : formatEgp(d.egp, locale),
      footer: tpi(locale, "pih.d.kpi.egpFoot"),
    },
  ];

  const statusPill =
    inv.status === "posted"
      ? "bg-emerald-400/20 text-emerald-100"
      : inv.status === "void"
        ? "bg-red-400/25 text-red-100"
        : "bg-amber-300/20 text-amber-100";
  const statusDot = inv.status === "posted" ? "bg-emerald-300" : inv.status === "void" ? "bg-red-300" : "bg-amber-300";

  const settlementRows: [PurchaseInvoicesHubKey, number, string][] = breakdown
    ? [
        ["pih.d.s.total", d.total, "var(--am-blue-700)"],
        ["pih.d.s.linkedPayments", breakdown.linkedPayments, "var(--am-success-600)"],
        ["pih.d.s.fifo", breakdown.fifoAbsorbed, "var(--am-warning-600)"],
      ]
    : [["pih.d.s.total", d.total, "var(--am-blue-700)"]];

  const methodKey =
    inv.paymentMethod === "cash" ? "pi.payment.cash" : inv.paymentMethod === "bank_transfer" ? "pi.payment.bank" : "pi.payment.credit";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/purchase-invoices"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tpi(locale, "pih.d.back")}
              </Link>
            }
            title={<span dir="ltr" className="font-mono">{inv.number}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link href={supplierDetailsHref(inv.supplierId)} className="font-bold text-white hover:underline">
                  {name}
                </Link>
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold", statusPill)}>
                  <span className={cn("size-1.5 rounded-full", statusDot)} aria-hidden />
                  {tpi(locale, `pih.status.${inv.status}`)}
                </span>
                {inv.supplierInvoiceNumber ? (
                  <span className="text-white/75">
                    {tpi(locale, "pih.d.supplierInv")} <span dir="ltr">{inv.supplierInvoiceNumber}</span>
                  </span>
                ) : null}
                <span className="text-white/75" dir="ltr">
                  {formatIsoDate(inv.invoiceDate, locale)}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
                <Receipt className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <DocumentExportMenu getModel={() => buildPurchaseInvoiceDocument(inv, locale)} compact align="end" />
                {inv.status === "draft" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)} aria-label={tpi(locale, "pih.row.edit")}>
                    <FilePenLine className="size-3.5" aria-hidden />
                    <span className="max-sm:sr-only">{tpi(locale, "pih.d.edit")}</span>
                  </button>
                ) : null}
                {inv.status === "posted" && inv.origin === "direct" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setReviseOpen(true)} aria-label={tpi(locale, "pih.d.revise")}>
                    <FilePenLine className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{tpi(locale, "pih.d.revise")}</span>
                  </button>
                ) : null}
                {inv.status === "posted" ? (
                  <Link href={`/purchase-returns?create=${encodeURIComponent(inv.id)}`} className={BANNER_GHOST_BUTTON_CLASS} aria-label={tprt(locale, "prt.pi.returnGoods")}>
                    <PackageMinus className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tprt(locale, "prt.pi.returnGoods")}</span>
                  </Link>
                ) : null}
                {inv.status !== "void" &&
                activePayments.every((p) => p.id === inv.settlementPaymentId) &&
                linkedReturns.length === 0 ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setVoidOpen(true)} aria-label={tpi(locale, "pih.d.void")}>
                    <Ban className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tpi(locale, "pih.d.void")}</span>
                  </button>
                ) : null}
                {d.canReceive ? (
                  <Link href={goodsReceiptsHref({ po: inv.purchaseOrderId })} className={BANNER_GHOST_BUTTON_CLASS}>
                    <PackageCheck className="size-3.5" aria-hidden />
                    <span className="max-sm:sr-only">{tpi(locale, "pih.d.receive")}</span>
                  </Link>
                ) : null}
                {inv.status === "draft" && d.canPost ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={post}>
                    <Send className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.post")}
                  </button>
                ) : null}
                {inv.status === "draft" && (approvalState === "required" || approvalState === "rejected") ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setApprovalOpen(true)}>
                    <ShieldCheck className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.submitApproval")}
                  </button>
                ) : null}
                {inv.status === "draft" && approvalState === "pending" ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} disabled>
                    <ShieldCheck className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.awaitingApproval")}
                  </button>
                ) : null}
                {inv.status === "posted" && d.remaining > 0.009 ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setPayOpen(true)}>
                    <Banknote className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.pay")}
                  </button>
                ) : null}
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id: key, ...k }) => (
                <div key={key} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {inv.status === "draft" && approvalState !== "not_required" && approvalState !== "approved" ? (
          <div
            role="status"
            className={cn(
              "relative z-[1] flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5",
              approvalState === "rejected"
                ? "border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))]"
                : "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]",
            )}
          >
            <span className="flex min-w-0 items-start gap-2.5">
              <ShieldCheck
                className={cn("mt-0.5 size-4 shrink-0", approvalState === "rejected" ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]")}
                aria-hidden
              />
              <span className="min-w-0 text-[12.5px] text-[var(--am-text-primary)]">
                <span className="font-bold">{tpi(locale, "pih.d.approval.title")}</span>
                {" — "}
                {d.approval.staleApproval && d.approval.request
                  ? tpi(
                      locale,
                      d.approval.request.status === "approved" ? "pih.d.approval.staleBody" : "pih.d.approval.stalePendingBody",
                      { id: d.approval.request.id, value: approvedValueLabel(d.approval.request.proposedValue, locale) },
                    )
                  : approvalState === "pending"
                  ? tpi(locale, "pih.d.approval.pendingBody", { id: d.approval.request?.id ?? "" })
                  : approvalState === "rejected"
                    ? tpi(locale, "pih.d.approval.rejectedBody")
                    : tpi(locale, "pih.d.approval.body", {
                        threshold: d.approval.rule?.threshold != null ? formatEgp(d.approval.rule.threshold, locale) : "—",
                        role: (locale === "ar" ? d.approval.rule?.requiredRoleAr : d.approval.rule?.requiredRoleEn) || "—",
                      })}
              </span>
            </span>
            <Link href="/approvals" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              {tpi(locale, "pih.d.approval.open")}
            </Link>
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label={inv.number}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)]"
        >
          {TABS.map(({ id: tabId, icon: Icon }) => {
            const selected = tab === tabId;
            const count =
              tabId === "lines" ? inv.lines.length : tabId === "payments" ? activePayments.length : tabId === "receiving" ? d.receipts.length : null;
            return (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(tabId)}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  selected
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {tpi(locale, `pih.d.tab.${tabId}` as PurchaseInvoicesHubKey)}
                {count ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10.5px] tabular-nums",
                      selected ? "bg-white/20 text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
                    )}
                    dir="ltr"
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative z-[1]" dir={dir}>
          {tab === "overview" ? (
            <div className="am-ptr-mid-grid">
              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <DashboardCard title={tpi(locale, "pih.d.info")} icon={<FileText className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
                  <div className="grid grid-cols-1 gap-x-4 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0">
                    <InfoRow
                      icon={Building2}
                      label={tpi(locale, "pih.d.f.supplier")}
                      value={
                        <Link href={supplierDetailsHref(inv.supplierId, { tab: "statement" })} className={linkClass()}>
                          {name}
                        </Link>
                      }
                    />
                    <InfoRow
                      icon={GitCompareArrows}
                      label={tpi(locale, "pih.d.f.origin")}
                      value={tif(locale, inv.origin === "direct" ? "pi.origin.direct" : "pi.origin.matched")}
                    />
                    {inv.revisionOf || inv.revisedBy ? (
                      <InfoRow
                        icon={FilePenLine}
                        label={tpi(locale, inv.revisionOf ? "pih.d.revisionOf" : "pih.d.revisedBy")}
                        value={
                          <Link href={purchaseInvoiceDetailsHref((inv.revisionOf || inv.revisedBy)!)} className={linkClass()} dir="ltr">
                            {getPurchaseInvoiceById((inv.revisionOf || inv.revisedBy)!)?.number ?? (inv.revisionOf || inv.revisedBy)}
                          </Link>
                        }
                      />
                    ) : null}
                    <InfoRow
                      icon={Warehouse}
                      label={tpi(locale, "pih.d.f.warehouse")}
                      value={warehouse ? (locale === "ar" ? warehouse.nameAr : warehouse.nameEn) : null}
                    />
                    <InfoRow icon={CalendarDays} label={tpi(locale, "pih.d.f.date")} value={formatIsoDate(inv.invoiceDate, locale)} ltr />
                    <InfoRow icon={CalendarClock} label={tpi(locale, "pih.d.f.due")} value={formatIsoDate(inv.dueDate, locale)} ltr />
                    <InfoRow icon={Coins} label={tpi(locale, "pih.d.f.currency")} value={inv.currency} ltr />
                    <InfoRow icon={CreditCard} label={tpi(locale, "pih.d.f.method")} value={tif(locale, methodKey)} />
                    <InfoRow icon={Landmark} label={tpi(locale, "pih.d.f.treasury")} value={treasuryLink(inv, locale)} />
                    <InfoRow
                      icon={Scale}
                      label={tpi(locale, "pih.d.f.match")}
                      value={
                        <StatusBadge
                          label={tpi(locale, `pih.match.${d.match}`)}
                          tone={d.match === "matched" ? "approved" : d.match === "partial" || d.match === "pending_review" ? "inTransit" : "low"}
                        />
                      }
                    />
                    {inv.notes ? (
                      <div className="sm:col-span-2">
                        <InfoRow icon={NotebookPen} label={tpi(locale, "pih.d.f.notes")} value={inv.notes} />
                      </div>
                    ) : null}
                  </div>
                </DashboardCard>
              </div>

              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <DashboardCard title={tpi(locale, "pih.d.settlement")} icon={<Wallet className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col gap-2.5 p-3.5">
                  {settlementRows.map(([key, value, color]) => (
                    <div key={key}>
                      <div className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-medium text-[var(--am-text-secondary)]">{tpi(locale, key)}</span>
                        <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                          {money(value)}
                        </span>
                      </div>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                        <span className="block h-full rounded-full" style={{ width: `${d.total > 0 ? Math.min((value / d.total) * 100, 100) : 0}%`, background: color }} />
                      </span>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <StatusBadge label={tpi(locale, `pih.pay.${d.pay}`)} tone={PI_PAYMENT_TONE[d.pay]} />
                    {d.recv !== "na" ? <StatusBadge label={tpi(locale, `pih.recv.${d.recv}`)} tone={PI_RECEIVE_TONE[d.recv]} /> : null}
                    {approvalState !== "not_required" ? (
                      <StatusBadge label={tpi(locale, `pih.approval.${approvalState}`)} tone={PI_APPROVAL_TONE[approvalState]} />
                    ) : null}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
                    <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tpi(locale, "pih.d.s.remaining")}</span>
                    <span className="text-[16px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {money(d.remaining)}
                    </span>
                  </div>
                  {breakdown && Math.abs(breakdown.apAgingRemaining - d.remaining) > 0.009 ? (
                    <p className="flex items-baseline justify-between gap-2 text-[11.5px] text-[var(--am-text-secondary)]">
                      <span>{tif(locale, "pi.apAgingRemaining")}</span>
                      <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {money(breakdown.apAgingRemaining)}
                      </span>
                    </p>
                  ) : null}
                  <p className="text-[11px] leading-snug text-[var(--am-text-muted)]">{tpi(locale, "pih.d.s.cashNote")}</p>
                </DashboardCard>
              </div>

              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <ProcessCard steps={d.process} />
              </div>
            </div>
          ) : null}

          {tab === "lines" ? (
            <DashboardCard title={tpi(locale, "pih.d.tab.lines")} icon={<ListOrdered className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
              <div className="hidden overflow-x-auto md:block">
                <table className="am-table w-full min-w-[720px] text-[12.5px]">
                  <thead className={THEAD}>
                    <tr>
                      <th className={TH}>{tpi(locale, "pih.d.lines.item")}</th>
                      <th className={cn(TH, "text-end")}>{tpi(locale, "pih.d.lines.qty")}</th>
                      <th className={cn(TH, "min-w-[150px]")}>{tpi(locale, "pih.d.lines.received")}</th>
                      <th className={cn(TH, "text-end")}>{tpi(locale, "pih.d.lines.price")}</th>
                      <th className={cn(TH, "text-end")}>{tpi(locale, "pih.d.lines.total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inv.lines.map((line) => {
                      const item = getItemById(line.itemId);
                      const label = locale === "ar" ? (item?.nameAr ?? line.descriptionAr) : (item?.nameEn ?? line.descriptionEn);
                      const received = Math.min(d.receivedByItem.get(line.itemId) ?? 0, line.quantity);
                      const pct = line.quantity > 0 ? (received / line.quantity) * 100 : 0;
                      return (
                        <tr key={line.id} className="border-t border-[var(--am-border-default)]">
                          <td className="px-3 py-2.5">
                            <Link href={itemDetailsHref(line.itemCode)} className="font-mono text-[11px] text-[var(--am-text-link)] hover:underline" dir="ltr">
                              {line.itemCode}
                            </Link>
                            <span className="block max-w-[22rem] truncate font-semibold text-[var(--am-text-primary)]">{label || "—"}</span>
                          </td>
                          <td className={cn(NUM, "font-semibold")} dir="ltr">
                            {formatCount(line.quantity, locale)}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="h-1.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                                <span
                                  className="block h-full rounded-full"
                                  style={{ width: `${pct}%`, background: pct >= 100 ? "var(--am-success-600)" : "var(--am-blue-700)" }}
                                />
                              </span>
                              <span className="w-14 shrink-0 text-end text-[11.5px] font-bold tabular-nums" dir="ltr">
                                {formatCount(received, locale)}/{formatCount(line.quantity, locale)}
                              </span>
                            </div>
                          </td>
                          <td className={NUM} dir="ltr">
                            {money(line.unitPrice)}
                          </td>
                          <td className={cn(NUM, "font-bold text-[var(--am-text-primary)]")} dir="ltr">
                            {money(purchaseInvoiceLineTotal(line))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                      <td className="px-3 py-2.5" colSpan={4}>
                        {tpi(locale, "pih.d.lines.subtotal")}
                      </td>
                      <td className={cn(NUM, "text-[14px] text-[var(--am-blue-700)]")} dir="ltr">
                        {money(d.total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
                {inv.lines.map((line) => {
                  const item = getItemById(line.itemId);
                  const label = locale === "ar" ? (item?.nameAr ?? line.descriptionAr) : (item?.nameEn ?? line.descriptionEn);
                  const received = Math.min(d.receivedByItem.get(line.itemId) ?? 0, line.quantity);
                  return (
                    <li key={line.id} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{label || line.itemCode}</span>
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {line.itemCode}
                          </span>
                        </span>
                        <span className="shrink-0 text-[13px] font-extrabold tabular-nums" dir="ltr">
                          {money(purchaseInvoiceLineTotal(line))}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                        {formatCount(line.quantity, locale)} × {money(line.unitPrice)} · {formatCount(received, locale)}/{formatCount(line.quantity, locale)}
                      </p>
                    </li>
                  );
                })}
                <li className="flex items-center justify-between bg-[var(--am-surface-page)] px-3.5 py-2.5 font-bold">
                  <span>{tpi(locale, "pih.d.lines.subtotal")}</span>
                  <span className="tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                    {money(d.total)}
                  </span>
                </li>
              </ul>
            </DashboardCard>
          ) : null}

          {tab === "payments" ? (
            <DashboardCard
              title={tpi(locale, "pih.d.tab.payments")}
              icon={<CreditCard className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
              action={
                inv.status === "posted" && d.remaining > 0.009 ? (
                  <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={() => setPayOpen(true)}>
                    <Banknote className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.pay")}
                  </button>
                ) : null
              }
            >
              {payments.length === 0 ? (
                <EmptyState icon={CreditCard} label={tpi(locale, "pih.d.pay.empty")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="am-table w-full min-w-[560px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tpi(locale, "pih.d.pay.voucher")}</th>
                        <th className={TH}>{tpi(locale, "pih.d.pay.date")}</th>
                        <th className={TH}>{tpi(locale, "pih.d.f.treasury")}</th>
                        <th className={cn(TH, "text-end")}>{tpi(locale, "pih.d.pay.amount")}</th>
                        <th className={TH}>{tpi(locale, "pih.d.pay.status")}</th>
                        <th className={cn(TH, "w-12")}>
                          <span className="sr-only">{tpi(locale, "pih.table.actions")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((v) => {
                        const box = v.cashboxId ? getCashboxById(v.cashboxId) : undefined;
                        const bank = v.bankAccountId ? getBankAccountById(v.bankAccountId) : undefined;
                        const account = box ?? bank;
                        return (
                          <tr key={v.id} className={cn("border-t border-[var(--am-border-default)]", v.status === "void" && "opacity-60")}>
                            <td className="px-3 py-2.5">
                              <Link href={receiptPaymentDetailsHref(v.id)} className={cn(linkClass(), "font-mono font-bold")} dir="ltr">
                                {v.number}
                              </Link>
                            </td>
                            <td className="px-3 py-2.5" dir="ltr">
                              {formatIsoDate(v.documentDate, locale)}
                            </td>
                            <td className="px-3 py-2.5">{account ? `${account.code} — ${locale === "ar" ? account.nameAr : account.nameEn}` : "—"}</td>
                            <td className={cn(NUM, "font-bold text-[var(--am-success-600)]")} dir="ltr">
                              {formatMoneyExact(v.amount, v.currency, locale)}
                            </td>
                            <td className="px-3 py-2.5">
                              <StatusBadge
                                label={tpi(locale, `pih.d.voucherStatus.${v.status}` as PurchaseInvoicesHubKey)}
                                tone={v.status === "posted" ? "approved" : v.status === "void" ? "out" : "pending"}
                              />
                            </td>
                            <td className="px-2 py-2.5">
                              <DocumentExportMenu compact align="end" getModel={() => buildReceiptPaymentDocument(v, locale)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </DashboardCard>
          ) : null}

          {tab === "receiving" ? (
            <DashboardCard
              title={tpi(locale, "pih.d.tab.receiving")}
              icon={<Truck className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
              action={
                d.canReceive ? (
                  <Link href={goodsReceiptsHref({ po: inv.purchaseOrderId })} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
                    <PackageCheck className="size-3.5" aria-hidden />
                    {tpi(locale, "pih.d.receive")}
                  </Link>
                ) : null
              }
            >
              {d.receipts.length === 0 ? (
                <EmptyState icon={Truck} label={tpi(locale, "pih.d.recv.empty")} />
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {d.receipts.map((gr) => {
                    const wh = getWarehouseById(gr.warehouseId);
                    const units = gr.lines.reduce((s, l) => s + l.quantity, 0);
                    return (
                      <li key={gr.id}>
                        <Link
                          href={goodsReceiptsHref({ po: inv.purchaseOrderId, highlight: gr.id })}
                          className="am-record-row flex items-center justify-between gap-3 px-3.5 py-2.5 am-transition-colors hover:bg-[var(--am-surface-page)]"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]">
                              <PackageCheck className="size-[18px]" aria-hidden />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {gr.number}
                              </span>
                              <span className="block text-[11px] text-[var(--am-text-muted)]">
                                <span dir="ltr">{formatIsoDate(gr.receiptDate, locale)}</span>
                                {wh ? ` · ${locale === "ar" ? wh.nameAr : wh.nameEn}` : ""}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 text-end">
                            <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                              {formatCount(units, locale)}
                            </span>
                            <span className="block text-[10.5px] text-[var(--am-text-muted)]">{tpi(locale, "pih.d.recv.units")}</span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </DashboardCard>
          ) : null}

          {tab === "activity" ? (
            <DashboardCard title={tpi(locale, "pih.d.tab.activity")} icon={<History className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="flex flex-col p-0">
              {events.length === 0 ? (
                <EmptyState icon={History} label={tpi(locale, "pih.d.act.empty")} />
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {events.map((e) => (
                    <li key={e.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                      <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                        {e.entityType === "approval_request" ? <ShieldCheck className="size-4" aria-hidden /> : <CircleAlert className="size-4" aria-hidden />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                          {locale === "ar" ? e.summaryAr || e.summaryEn : e.summaryEn || e.summaryAr}
                        </span>
                        <span className="block text-[11px] text-[var(--am-text-muted)]">
                          {locale === "ar" ? e.actorNameAr || e.actorNameEn : e.actorNameEn || e.actorNameAr}
                          {" · "}
                          <span dir="ltr">{formatDateTime(e.createdAt, locale)}</span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </DashboardCard>
          ) : null}
        </div>
      </div>

      <SupplierPaymentDialog open={payOpen} invoice={inv} onClose={() => setPayOpen(false)} />

      {editOpen && inv.status === "draft" ? (
        <PurchaseInvoiceCreateDialog
          key={`pi-edit-${inv.id}`}
          open
          editInvoice={inv}
          onClose={() => setEditOpen(false)}
          onCreated={() => setEditOpen(false)}
          onUpdated={(updated) => {
            toast.push(tpi(locale, "pih.f.updated", { number: updated.number }), "success");
            publishTransactionFeedback({
              tone: "success",
              titleEn: "Purchase invoice draft updated",
              titleAr: "تم تعديل مسودة فاتورة الشراء",
              reference: updated.number,
              entityType: "purchase-invoice",
              entityId: updated.id,
              detailEn: `Total: ${formatMoneyExact(purchaseInvoiceTotal(updated), updated.currency, "en")}`,
              detailAr: `الإجمالي: ${formatMoneyExact(purchaseInvoiceTotal(updated), updated.currency, "ar")}`,
            });
          }}
          suppliers={suppliersAll}
          items={itemsAll}
          warehouses={warehousesAll}
        />
      ) : null}

      <ModalDialog
        open={voidOpen}
        onClose={() => setVoidOpen(false)}
        title={tpi(locale, "pih.d.void.title")}
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setVoidOpen(false)}>
              {tpi(locale, "pih.cancel")}
            </button>
            <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]" onClick={confirmVoid}>
              <Ban className="size-3.5" aria-hidden />
              {tpi(locale, "pih.d.void.confirm")}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-[var(--am-text-primary)]">{tpi(locale, "pih.d.void.body", { number: inv.number })}</p>
      </ModalDialog>

      <ModalDialog
        open={reviseOpen}
        onClose={() => setReviseOpen(false)}
        title={tpi(locale, "pih.d.revise.title")}
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setReviseOpen(false)}>
              {tpi(locale, "pih.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={confirmRevise}>
              <FilePenLine className="size-3.5" aria-hidden />
              {tpi(locale, "pih.d.revise")}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-[var(--am-text-primary)]">{tpi(locale, "pih.d.revise.body", { number: inv.number })}</p>
      </ModalDialog>

      <ModalDialog
        open={approvalOpen}
        onClose={() => setApprovalOpen(false)}
        title={tpi(locale, "pih.d.submitApproval")}
        footer={
          <>
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setApprovalOpen(false)}>
              {tpi(locale, "pih.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={submitApproval} disabled={!reason.trim()}>
              <Send className="size-3.5" aria-hidden />
              {tpi(locale, "pih.d.approval.submit")}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px]">
            <span className="font-mono font-bold" dir="ltr">
              {inv.number}
            </span>
            <span className="font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {money(d.total)}
            </span>
          </div>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--am-text-secondary)]">
            {tpi(locale, "pih.d.approval.reason")}
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder={tpi(locale, "pih.d.approval.reasonPh")}
              className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-2 text-[13px] font-normal text-[var(--am-text-primary)]"
            />
          </label>
        </div>
      </ModalDialog>
    </PageFrame>
  );
}

export function PurchaseInvoiceDetailsView({ id }: { id: string }) {
  return (
    <ToastProvider>
      <DetailsInner id={id} />
    </ToastProvider>
  );
}
