"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Printer,
  UserRoundCheck,
  ArrowLeft,
  BadgePercent,
  Ban,
  BarChart3,
  Boxes,
  CalendarDays,
  Check,
  CircleAlert,
  Clock3,
  FileText,
  HandCoins,
  History,
  Info,
  LayoutDashboard,
  ListOrdered,
  Pencil,
  ReceiptText,
  Send,
  ShieldCheck,
  Undo2,
  UserRound,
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
import { SalesInvoiceFormDialog } from "@/components/sales/sales-invoice-form-dialog";
import { useSalesInvoiceActions } from "@/components/sales/sales-invoice-actions";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider } from "@/components/ui/toast";
import { ReceiptDialog } from "@/components/pos/receipt-dialog";
import { tpos } from "@/i18n/pos";
import { tsih, tsihf, type SalesInvoicesHubKey } from "@/i18n/sales-invoices-hub";
import { tsl, type SalesKey } from "@/i18n/sales";
import { useApprovalRequests, useApprovalRules } from "@/lib/approvals-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { buildSalesInvoiceDocument } from "@/lib/build-document-models";
import { useCashboxes } from "@/lib/cashboxes-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { getCustomerById, useCustomers } from "@/lib/customers-store";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact, formatShare } from "@/lib/format";
import { useStockMovements } from "@/lib/inventory-stock-store";
import { getItemById, useItems } from "@/lib/items-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  customerDetailsHref,
  itemDetailsHref,
  receiptPaymentDetailsHref,
  receiptsPaymentsHref,
  salesInvoiceDetailsHref,
  salesReturnsHref,
} from "@/lib/record-routes";
import { buildSalesInvoiceRecordView, salesToUsd } from "@/lib/sales-invoices-hub";
import {
  getSalesInvoiceById,
  salesInvoiceFxTotals,
  salesInvoiceApprovalGate,
  salesInvoiceLineNet,
  useSalesInvoices,
  useSalesInvoicesHydrated,
} from "@/lib/sales-invoices-store";
import { useSalesReturns } from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { salespersonDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { salespersonName, useSalespeople } from "@/lib/salespeople-store";
import { tsp } from "@/i18n/salespeople";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { SalesInvoiceRecord } from "@/types/sales";

const TABS = [
  { id: "overview", icon: LayoutDashboard },
  { id: "payments", icon: HandCoins },
  { id: "returns", icon: Undo2 },
  { id: "stock", icon: Boxes },
  { id: "profit", icon: BarChart3 },
  { id: "activity", icon: History },
] as const;

type InvoiceTab = (typeof TABS)[number]["id"];

function isTab(v: string | null): v is InvoiceTab {
  return TABS.some((t) => t.id === v);
}

const TH = "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
const TD = "px-3 py-2.5";
const NUM = "whitespace-nowrap px-3 py-2.5 text-end tabular-nums";
const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

function lineName(itemId: string, en: string, ar: string, locale: Locale) {
  const fromLine = locale === "ar" ? ar || en : en || ar;
  if (fromLine) return fromLine;
  const item = getItemById(itemId);
  return item ? (locale === "ar" ? item.nameAr : item.nameEn) : itemId;
}

function EmptyState({ icon: Icon, label, children }: { icon: typeof History; label: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
      {children}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Info; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <div className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
        <span className="shrink-0 text-[12px] font-medium text-[var(--am-text-secondary)]">{label}</span>
        <span className="min-w-0 break-words text-end text-[12.5px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </span>
      </div>
    </div>
  );
}

/* ─────────────────────────── Progress ─────────────────────────── */

function ProgressCard({ invoice, approvalStep, approvalDone, settled }: { invoice: SalesInvoiceRecord; approvalStep: boolean; approvalDone: boolean; settled: boolean }) {
  const { locale } = useLocale();
  const posted = invoice.status === "posted";
  const cancelled = invoice.status === "cancelled";
  const steps: { id: string; label: string; done: boolean; at?: string }[] = [
    { id: "draft", label: tsih(locale, "sih.d.flow.draft"), done: true, at: invoice.createdAt },
    ...(approvalStep ? [{ id: "approval", label: tsih(locale, "sih.d.flow.approval"), done: approvalDone || posted }] : []),
    { id: "posted", label: tsih(locale, "sih.d.flow.posted"), done: posted || Boolean(invoice.stockPostedAt), at: invoice.stockPostedAt },
    { id: "stock", label: tsih(locale, "sih.d.flow.stock"), done: Boolean(invoice.stockPostedAt) },
    cancelled
      ? { id: "cancelled", label: tsih(locale, "sih.d.flow.cancelled"), done: true, at: invoice.stockReversedAt ?? invoice.updatedAt }
      : { id: "settled", label: tsih(locale, "sih.d.flow.settled"), done: posted && settled },
  ];
  const currentIndex = steps.findIndex((s) => !s.done);
  return (
    <section
      aria-label={tsih(locale, "sih.d.flow.title")}
      className="relative z-[1] rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-3 shadow-[var(--am-shadow-card)] sm:px-4"
    >
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const isCancel = s.id === "cancelled";
          const current = i === currentIndex;
          return (
            <li key={s.id} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
              {i > 0 ? (
                <span
                  className={cn(
                    "absolute top-[13px] h-0.5 w-full -translate-x-1/2 rtl:translate-x-1/2",
                    "start-0",
                    s.done ? (isCancel ? "bg-[var(--am-danger-600)]" : "bg-[var(--am-success-600)]") : "bg-[var(--am-border-default)]",
                  )}
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  "relative z-[1] inline-flex size-7 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                  s.done
                    ? isCancel
                      ? "border-[var(--am-danger-600)] bg-[var(--am-danger-600)] text-white"
                      : "border-[var(--am-success-600)] bg-[var(--am-success-600)] text-white"
                    : current
                      ? "border-[var(--am-blue-700)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] ring-4 ring-[color-mix(in_srgb,var(--am-blue-700)_14%,transparent)]"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-muted)]",
                )}
              >
                {s.done ? isCancel ? <X className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden /> : formatCount(i + 1, locale)}
              </span>
              <span className={cn("max-w-full px-1 text-[11.5px] font-bold leading-tight", s.done || current ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                {s.label}
              </span>
              {s.at && s.done ? (
                <span className="hidden text-[10.5px] text-[var(--am-text-muted)] sm:block" dir="ltr">
                  {formatDateTime(s.at, locale)}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function SalesInvoiceDetailsInner({ invoiceId }: { invoiceId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const hydrated = useSalesInvoicesHydrated();
  const invoices = useSalesInvoices();
  const returnsStore = useSalesReturns();
  const receiptsStore = useReceiptsPayments();
  const movementsStore = useStockMovements();
  const customers = useCustomers();
  const items = useItems();
  const warehouses = useWarehouses();
  const salespeople = useSalespeople();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const rates = useExchangeRates();
  const approvalRules = useApprovalRules();
  const approvalRequests = useApprovalRequests();
  const activity = useClientActivity();
  const actions = useSalesInvoiceActions();
  const canSeeProfit = mounted ? canViewCostClass("profitability") : true;
  const [editing, setEditing] = useState(false);
  // F9 in the invoice popup saves and lands here with ?receipt=1 (TA3-POS-03).
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptAuto, setReceiptAuto] = useState(false);
  // ?edit=1 lands here from "edit posted" (DEC-TA3-D01) — open the draft form.
  useEffect(() => {
    const wantReceipt = searchParams.get("receipt") === "1";
    const wantEdit = searchParams.get("edit") === "1";
    if (!wantReceipt && !wantEdit) return;
    /* eslint-disable react-hooks/set-state-in-effect -- one-shot URL intent */
    if (wantReceipt) {
      setReceiptAuto(true);
      setReceiptOpen(true);
    }
    if (wantEdit) setEditing(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    router.replace(salesInvoiceDetailsHref(invoiceId), { scroll: false });
  }, [searchParams, router, invoiceId]);
  const [tab, setTab] = useState<InvoiceTab>(() => {
    const raw = searchParams.get("tab");
    return isTab(raw) ? raw : "overview";
  });

  const ready = mounted && hydrated;
  const view = useMemo(() => {
    if (!ready) return undefined;
    const inv = getSalesInvoiceById(invoiceId);
    return inv ? buildSalesInvoiceRecordView(inv) : null;
    // Store snapshots: recompute on any linked write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, invoiceId, invoices, returnsStore, receiptsStore, movementsStore, customers, items, rates]);

  const gate = useMemo(
    () => (view ? salesInvoiceApprovalGate(view.invoice) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, approvalRules, approvalRequests],
  );

  function selectTab(next: InvoiceTab) {
    setTab(next);
    router.replace(salesInvoiceDetailsHref(view?.invoice.id ?? invoiceId, { tab: next }), { scroll: false });
  }

  if (view === undefined) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="h-[92px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  if (view === null) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={ReceiptText} label={tsih(locale, "sih.d.notFound")}>
          <Link href="/sales-invoices" className="am-btn am-btn--secondary am-focus-ring">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            {tsih(locale, "sih.d.back")}
          </Link>
        </EmptyState>
      </PageFrame>
    );
  }

  const { invoice: inv, fin, profit, receipts, returns, returnLines, movements } = view;
  const money = (v: number) => formatMoneyExact(v, inv.currency, locale);
  const usd = (v: number) => formatMoneyExact(v, "USD", locale);
  const customer = getCustomerById(inv.customerId);
  const customerName = customer ? (locale === "ar" ? customer.nameAr || customer.nameEn : customer.nameEn || customer.nameAr) : inv.customerId;
  const wh = warehouses.find((w) => w.id === inv.warehouseId);
  const salesperson = inv.salespersonId ? salespeople.find((p) => p.id === inv.salespersonId) : undefined;
  const whName = wh ? (locale === "ar" ? wh.nameAr : wh.nameEn) : inv.warehouseId;
  const isDraft = inv.status === "draft";
  const isPosted = inv.status === "posted";
  const open = isPosted && fin.outstanding > 0.009;
  const approvalBlocks = isDraft && gate != null && (gate.status === "required" || gate.status === "rejected");
  const anyEligible = returnLines.some((l) => l.eligible > 0);

  const accountName = (cashboxId: string | null, bankId: string | null) => {
    if (cashboxId) {
      const c = cashboxes.find((x) => x.id === cashboxId);
      return c ? (locale === "ar" ? c.nameAr : c.nameEn) : cashboxId;
    }
    if (bankId) {
      const b = banks.find((x) => x.id === bankId);
      return b ? (locale === "ar" ? b.nameAr || b.nameEn : b.nameEn) : bankId;
    }
    return "—";
  };

  function onPost() {
    if (approvalBlocks) actions.requestApproval(inv);
    else actions.requestPost(inv);
  }

  const profitValue = !canSeeProfit ? tsih(locale, "sih.masked") : profit.grossProfitUsd == null ? "—" : usd(profit.grossProfitUsd);
  const profitFoot = !canSeeProfit
    ? ""
    : profit.costIncomplete
      ? tsih(locale, "sih.kpi.costIncomplete")
      : profit.fxMissing
        ? tsih(locale, "sih.d.pf.fx")
        : `${tsih(locale, "sih.kpi.margin")} ${profit.grossMarginPct == null ? "—" : formatShare(profit.grossMarginPct, locale)} · ${tsih(locale, "sih.kpi.markup")} ${profit.markupPct == null ? "—" : formatShare(profit.markupPct, locale)}`;

  const kpis = [
    { id: "total", icon: ReceiptText, tone: "blue" as const, label: tsih(locale, "sih.d.kpi.total"), value: money(fin.total), footer: `${formatCount(inv.lines.length, locale)} ${tsih(locale, "sih.d.kpi.lines")} · ${tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey)}` },
    { id: "discount", icon: BadgePercent, tone: "purple" as const, label: tsih(locale, "sih.d.kpi.discount"), value: money(fin.discount), footer: formatShare(fin.discountPct, locale) },
    { id: "returns", icon: Undo2, tone: "orange" as const, label: tsih(locale, "sih.d.kpi.returns"), value: money(fin.returnsCredit), footer: `${formatCount(returns.filter((r) => r.status === "posted").length, locale)} ${tsih(locale, "sih.d.kpi.returnsCount")}` },
    { id: "collected", icon: HandCoins, tone: "green" as const, label: tsih(locale, "sih.d.kpi.collected"), value: money(fin.collected), footer: `${formatCount(receipts.filter((r) => r.status === "posted").length, locale)} ${tsih(locale, "sih.d.kpi.receipts")}` },
    {
      id: "outstanding",
      icon: Clock3,
      tone: open ? (fin.ageDays > 30 ? ("red" as const) : ("orange" as const)) : ("green" as const),
      label: tsih(locale, "sih.d.kpi.outstanding"),
      value: isPosted ? money(fin.outstanding) : "—",
      footer: isPosted ? `${tsih(locale, "sih.d.kpi.age")}: ${formatCount(fin.ageDays, locale)} ${tsih(locale, "sih.open.days")}` : tsih(locale, `sih.settle.${fin.settlement}` as SalesInvoicesHubKey),
    },
    { id: "profit", icon: BarChart3, tone: profit.grossProfitUsd != null && profit.grossProfitUsd < 0 ? ("red" as const) : ("green" as const), label: tsih(locale, "sih.d.kpi.profit"), value: profitValue, footer: profitFoot },
  ];

  const statusPill = (label: string, tone: "white" | "green" | "amber" | "red") => (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
        tone === "green" && "bg-emerald-400/20 text-emerald-100",
        tone === "amber" && "bg-amber-400/20 text-amber-100",
        tone === "red" && "bg-red-400/25 text-red-100",
        tone === "white" && "bg-white/15 text-white/85",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          tone === "green" ? "bg-emerald-300" : tone === "amber" ? "bg-amber-300" : tone === "red" ? "bg-red-300" : "bg-white/70",
        )}
        aria-hidden
      />
      {label}
    </span>
  );

  const settleTone = fin.settlement === "settled" ? "green" : fin.settlement === "partial" ? "amber" : fin.settlement === "unpaid" ? "red" : "white";

  /* ───── Tab bodies ───── */

  const overviewTab = (
    <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
      <DashboardCard
        title={tsih(locale, "sih.d.lines")}
        icon={<ListOrdered className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      >
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[640px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={cn(TH, "w-10")}>#</th>
                <th className={TH}>{tsih(locale, "sih.form.item")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.qty")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.price")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.discount")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.lineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              {inv.lines.map((l, i) => {
                const item = getItemById(l.itemId);
                const name = lineName(l.itemId, l.descriptionEn, l.descriptionAr, locale);
                const code = l.itemCode || item?.itemCode || "";
                return (
                  <RecordTableRow key={l.itemId}>
                    <td className={cn(TD, "tabular-nums text-[var(--am-text-muted)]")}>{formatCount(i + 1, locale)}</td>
                    <td className={cn(TD, "relative")}>
                      {item ? (
                        <StretchedRecordLink href={itemDetailsHref(item.itemCode)} label={`${code} — ${name}`}>
                          <span className="block font-semibold text-[var(--am-text-primary)]">{name}</span>
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{code}</span>
                        </StretchedRecordLink>
                      ) : (
                        <>
                          <span className="block font-semibold text-[var(--am-text-primary)]">{name}</span>
                          <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{code}</span>
                        </>
                      )}
                    </td>
                    <td className={NUM} dir="ltr">{l.quantity}</td>
                    <td className={NUM} dir="ltr">{money(l.unitPrice)}</td>
                    <td className={cn(NUM, l.discount > 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")} dir="ltr">
                      {l.discount > 0 ? `−${money(l.discount)}` : "—"}
                    </td>
                    <td className={cn(NUM, "font-bold text-[var(--am-text-primary)]")} dir="ltr">{money(salesInvoiceLineNet(l))}</td>
                  </RecordTableRow>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold text-[var(--am-text-primary)]">
                <td className={TD} colSpan={2}>{tsih(locale, "sih.total")}</td>
                <td className={NUM} dir="ltr">{inv.lines.reduce((s, l) => s + l.quantity, 0)}</td>
                <td />
                <td className={cn(NUM, "text-[var(--am-danger-600)]")} dir="ltr">{fin.discount > 0 ? `−${money(fin.discount)}` : "—"}</td>
                <td className={NUM} dir="ltr">{money(fin.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {inv.notes ? (
          <p className="border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-[12.5px] text-[var(--am-text-secondary)]">
            <span className="font-bold text-[var(--am-text-primary)]">{tsih(locale, "sih.d.doc.notes")}: </span>
            {inv.notes}
          </p>
        ) : null}
      </DashboardCard>

      <div className="flex min-w-0 flex-col gap-3">
        <DashboardCard title={tsih(locale, "sih.d.summary")} icon={<Wallet className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto min-h-0" bodyClassName="p-3.5">
          <dl className="space-y-1.5 text-[12.5px]">
            {(
              [
                ["sih.d.sum.gross", fin.gross, ""],
                ["sih.d.sum.discount", -fin.discount, "text-[var(--am-danger-600)]"],
                ["sih.d.sum.total", fin.total, "font-extrabold text-[var(--am-text-primary)]"],
                ...(isPosted
                  ? ([
                      ["sih.d.sum.returns", -fin.returnsCredit, "text-[var(--am-warning-600)]"],
                      ["sih.d.sum.collected", -fin.collected, "text-[var(--am-success-600)]"],
                      ...(fin.onAccountApplied > 0.004
                        ? ([["sih.d.sum.onAccount", -fin.onAccountApplied, "text-[var(--am-success-600)]"]] as const)
                        : []),
                    ] as const)
                  : []),
              ] as const
            ).map(([key, value, cls]) => (
              <div key={key} className={cn("flex justify-between gap-2", key === "sih.d.sum.total" && "border-t border-[var(--am-border-default)] pt-1.5")}>
                <dt className="text-[var(--am-text-secondary)]">{tsih(locale, key)}</dt>
                <dd className={cn("font-semibold tabular-nums", cls)} dir="ltr">
                  {value < -0.004 ? `−${money(-value)}` : money(Math.abs(value))}
                </dd>
              </div>
            ))}
          </dl>
          {isPosted ? (
            <div className="mt-3 rounded-[10px] bg-[var(--am-surface-page)] p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-bold text-[var(--am-text-primary)]">{tsih(locale, "sih.d.sum.outstanding")}</span>
                <span className={cn("text-[19px] font-extrabold tabular-nums", open ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                  {money(fin.outstanding)}
                </span>
              </div>
              <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-raised)]" aria-hidden>
                <span
                  className="block h-full rounded-full bg-[var(--am-success-600)]"
                  style={{ width: `${fin.total > 0 ? Math.min(100, ((fin.collected + fin.onAccountApplied + fin.returnsCredit) / fin.total) * 100) : 0}%` }}
                />
              </span>
              {open ? (
                <Link href={receiptsPaymentsHref({ create: "receipt", salesInvoiceId: inv.id })} className="am-btn am-btn--primary am-btn--sm am-focus-ring mt-3 w-full justify-center">
                  <HandCoins className="size-3.5" aria-hidden />
                  {tsih(locale, "sih.act.receive")}
                </Link>
              ) : null}
            </div>
          ) : null}
        </DashboardCard>

        <DashboardCard
          title={tsih(locale, "sih.d.customer")}
          icon={<UserRound className="size-3.5" aria-hidden />}
          headerTone="tab"
          className="h-auto min-h-0"
          bodyClassName="p-3.5 pt-2"
          action={
            <Link href={customerDetailsHref(inv.customerId, { tab: "statement" })} className="text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
              {tsih(locale, "sih.d.statement")}
            </Link>
          }
        >
          <Link href={customerDetailsHref(inv.customerId)} className="am-focus-ring flex items-center gap-2.5 rounded-[10px] py-1.5 hover:bg-[var(--am-surface-page)]">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--am-navy-900)] text-[15px] font-bold text-white">
              {customerName.trim().charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{customerName}</span>
              <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                {customer?.code}
                {customer?.phone ? ` · ${customer.phone}` : ""}
              </span>
            </span>
          </Link>
          {view.customerOpenCount > 0 ? (
            <p className="mt-2 flex items-center justify-between gap-2 rounded-[8px] bg-[color-mix(in_srgb,var(--am-warning-600)_9%,var(--am-surface-raised))] px-2.5 py-1.5 text-[12px]">
              <span className="font-medium text-[var(--am-text-secondary)]">
                {tsihf(locale, "sih.d.customerOpen", { count: formatCount(view.customerOpenCount, locale) })}
              </span>
              <span className="font-extrabold tabular-nums text-[var(--am-warning-600)]" dir="ltr">{money(view.customerOpenAmount)}</span>
            </p>
          ) : null}
        </DashboardCard>

        <DashboardCard title={tsih(locale, "sih.d.document")} icon={<FileText className="size-3.5" aria-hidden />} headerTone="tab" className="h-auto min-h-0" bodyClassName="px-3.5 py-1">
          <div className="divide-y divide-[var(--am-border-default)]">
            <InfoRow icon={ReceiptText} label={tsih(locale, "sih.d.doc.number")} value={inv.number} ltr />
            <InfoRow icon={CalendarDays} label={tsih(locale, "sih.d.doc.date")} value={formatIsoDate(inv.invoiceDate, locale)} ltr />
            <InfoRow icon={Warehouse} label={tsih(locale, "sih.d.doc.warehouse")} value={whName} />
            <InfoRow
              icon={UserRoundCheck}
              label={tsih(locale, "sih.form.salesperson")}
              value={
                salesperson ? (
                  <Link href={salespersonDetailsHref(salesperson.id)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    {salespersonName(salesperson, locale)}
                  </Link>
                ) : (
                  tsp(locale, "sp.none")
                )
              }
            />
            <InfoRow icon={Wallet} label={tsih(locale, "sih.d.doc.payment")} value={`${tsih(locale, `sih.pay.${inv.paymentMethod}` as SalesInvoicesHubKey)} · ${inv.currency}${inv.paymentMethod === "credit" && inv.paidAmount ? ` · ${tsih(locale, "sih.form.paidNow")} ${money(inv.paidAmount)}` : ""}`} />
            {inv.fx ? (
              <InfoRow
                icon={Wallet}
                label={tsih(locale, "sih.form.currency")}
                ltr
                value={`${formatMoneyExact(salesInvoiceFxTotals(inv)!.total, inv.fx.currency, locale)} · 1 ${inv.fx.currency} = ${inv.fx.rate} USD`}
              />
            ) : null}
            {inv.subInvoice ? <InfoRow icon={FileText} label={tsih(locale, "sih.d.doc.type")} value={tpos(locale, "pos.key.sub")} /> : null}
            {inv.revisionOf || inv.revisedBy ? (
              <InfoRow
                icon={Pencil}
                label={tsih(locale, inv.revisionOf ? "sih.d.revisionOf" : "sih.d.revisedBy")}
                ltr
                value={
                  <Link
                    className="text-[var(--am-blue-700)] hover:underline"
                    href={salesInvoiceDetailsHref((inv.revisionOf || inv.revisedBy)!)}
                  >
                    {getSalesInvoiceById((inv.revisionOf || inv.revisedBy)!)?.number ?? (inv.revisionOf || inv.revisedBy)}
                  </Link>
                }
              />
            ) : null}
            <InfoRow icon={History} label={tsih(locale, "sih.d.doc.created")} value={formatDateTime(inv.createdAt, locale)} ltr />
            {inv.stockPostedAt ? <InfoRow icon={Send} label={tsih(locale, "sih.d.doc.posted")} value={formatDateTime(inv.stockPostedAt, locale)} ltr /> : null}
            {inv.stockReversedAt ? <InfoRow icon={Ban} label={tsih(locale, "sih.d.doc.reversed")} value={formatDateTime(inv.stockReversedAt, locale)} ltr /> : null}
          </div>
        </DashboardCard>
      </div>
    </div>
  );

  const paymentsTab = (
    <DashboardCard
      title={tsih(locale, "sih.d.tab.payments")}
      icon={<HandCoins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="p-0"
      action={
        open ? (
          <Link href={receiptsPaymentsHref({ create: "receipt", salesInvoiceId: inv.id })} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
            <HandCoins className="size-3.5" aria-hidden />
            {tsih(locale, "sih.act.receive")}
          </Link>
        ) : null
      }
    >
      {receipts.length === 0 ? (
        <EmptyState icon={HandCoins} label={tsih(locale, isPosted ? "sih.d.pay.empty" : "sih.d.pay.emptyDraft")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[640px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tsih(locale, "sih.d.pay.number")}</th>
                <th className={TH}>{tsih(locale, "sih.d.pay.date")}</th>
                <th className={TH}>{tsih(locale, "sih.d.pay.account")}</th>
                <th className={TH}>{tsih(locale, "sih.d.pay.status")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.pay.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((r) => (
                <RecordTableRow key={r.id} className={r.status !== "posted" ? "opacity-60" : undefined}>
                  <td className={cn(TD, "relative")}>
                    <StretchedRecordLink href={receiptPaymentDetailsHref(r.id)} label={r.number}>
                      <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">{r.number}</span>
                      {r.id === inv.settlementReceiptId ? (
                        <span className="ms-2 rounded-full bg-[var(--am-blue-100)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--am-blue-700)]">
                          {tsih(locale, "sih.d.pay.settlement")}
                        </span>
                      ) : null}
                    </StretchedRecordLink>
                  </td>
                  <td className={cn(TD, "whitespace-nowrap")} dir="ltr">{formatIsoDate(r.documentDate, locale)}</td>
                  <td className={TD}>{accountName(r.cashboxId, r.bankAccountId)}</td>
                  <td className={TD}>
                    <StatusBadge label={r.status === "posted" ? tsih(locale, "sih.status.posted") : r.status === "void" ? (locale === "ar" ? "ملغى" : "Void") : tsih(locale, "sih.status.draft")} tone={r.status === "posted" ? "approved" : r.status === "void" ? "out" : "pending"} />
                  </td>
                  <td className={cn(NUM, "font-bold text-[var(--am-success-600)]")} dir="ltr">{formatMoneyExact(r.amount, r.currency, locale)}</td>
                </RecordTableRow>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );

  const returnsTab = (
    <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <DashboardCard title={tsih(locale, "sih.d.ret.eligibility")} icon={<ListOrdered className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="am-table w-full text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tsih(locale, "sih.form.item")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.ret.sold")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.ret.returned")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.ret.eligible")}</th>
              </tr>
            </thead>
            <tbody>
              {returnLines.map((rl) => {
                const line = inv.lines.find((l) => l.itemId === rl.itemId)!;
                return (
                  <tr key={rl.itemId} className="border-t border-[var(--am-border-default)]">
                    <td className={TD}>
                      <span className="block font-semibold">{lineName(line.itemId, line.descriptionEn, line.descriptionAr, locale)}</span>
                      <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{line.itemCode}</span>
                    </td>
                    <td className={NUM} dir="ltr">{rl.sold}</td>
                    <td className={cn(NUM, rl.returned > 0 && "text-[var(--am-warning-600)]")} dir="ltr">{rl.returned}</td>
                    <td className={cn(NUM, "font-bold")} dir="ltr">{isPosted ? rl.eligible : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DashboardCard>
      <DashboardCard
        title={tsih(locale, "sih.d.tab.returns")}
        icon={<Undo2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="p-0"
        action={
          isPosted && anyEligible ? (
            <Link href={salesReturnsHref({ invoiceId: inv.id })} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
              <Undo2 className="size-3.5" aria-hidden />
              {tsih(locale, "sih.act.return")}
            </Link>
          ) : null
        }
      >
        {returns.length === 0 ? (
          <EmptyState icon={Undo2} label={tsih(locale, "sih.d.ret.empty")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[560px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tsih(locale, "sih.d.ret.number")}</th>
                  <th className={TH}>{tsih(locale, "sih.d.ret.date")}</th>
                  <th className={TH}>{tsih(locale, "sih.d.ret.reason")}</th>
                  <th className={TH}>{tsih(locale, "sih.d.ret.status")}</th>
                  <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.ret.qty")}</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <RecordTableRow key={r.id}>
                    <td className={cn(TD, "relative")}>
                      <StretchedRecordLink href={salesReturnsHref({ highlight: r.id })} label={r.number}>
                        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">{r.number}</span>
                      </StretchedRecordLink>
                    </td>
                    <td className={cn(TD, "whitespace-nowrap")} dir="ltr">{formatIsoDate(r.returnDate, locale)}</td>
                    <td className={cn(TD, "max-w-[14rem] truncate")}>{r.reason || "—"}</td>
                    <td className={TD}>
                      <StatusBadge label={tsl(locale, `sr.status.${r.status}` as SalesKey)} tone={r.status === "posted" ? "approved" : r.status === "draft" ? "pending" : "out"} />
                    </td>
                    <td className={NUM} dir="ltr">{r.lines.reduce((s, l) => s + l.quantity, 0)}</td>
                  </RecordTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardCard>
    </div>
  );

  const stockTab = (
    <DashboardCard
      title={tsih(locale, "sih.d.tab.stock")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="p-0"
      action={
        <Link href="/stock-movements" className="text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
          {tsih(locale, "sih.d.mv.all")}
        </Link>
      }
    >
      {movements.length === 0 ? (
        <EmptyState icon={Boxes} label={tsih(locale, "sih.d.mv.empty")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[720px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tsih(locale, "sih.d.mv.date")}</th>
                <th className={TH}>{tsih(locale, "sih.d.mv.item")}</th>
                <th className={TH}>{tsih(locale, "sih.d.mv.warehouse")}</th>
                <th className={TH}>{tsih(locale, "sih.d.mv.reason")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.mv.qty")}</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => {
                const item = getItemById(m.itemId);
                const w = warehouses.find((x) => x.id === m.warehouseId);
                const outbound = m.type === "issue" || m.type === "transfer_out";
                return (
                  <tr key={m.id} className="border-t border-[var(--am-border-default)]">
                    <td className={cn(TD, "whitespace-nowrap")} dir="ltr">{formatDateTime(m.createdAt, locale)}</td>
                    <td className={TD}>
                      <span className="block font-semibold">{item ? (locale === "ar" ? item.nameAr : item.nameEn) : m.itemId}</span>
                      <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{item?.itemCode}</span>
                    </td>
                    <td className={TD}>{w ? (locale === "ar" ? w.nameAr : w.nameEn) : m.warehouseId}</td>
                    <td className={cn(TD, "text-[var(--am-text-secondary)]")}>{m.reason}</td>
                    <td className={cn(NUM, "font-bold", outbound ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                      {outbound ? "−" : "+"}
                      {m.qty}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );

  const usdRate = inv.currency === "USD" ? 1 : (salesToUsd(1, "EGP", inv.invoiceDate) ?? null);
  const profitTab = !canSeeProfit ? (
    <DashboardCard title={tsih(locale, "sih.d.tab.profit")} icon={<BarChart3 className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="p-0">
      <EmptyState icon={ShieldCheck} label={tsih(locale, "sih.masked")} />
    </DashboardCard>
  ) : (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="am-kpi-grid" data-count="5" data-compact="true" role="list">
        {[
          { id: "rev", icon: Wallet, tone: "blue" as const, label: tsih(locale, "sih.d.pf.revenue"), value: profit.revenueUsd == null ? "—" : usd(profit.revenueUsd) },
          { id: "cogs", icon: Boxes, tone: "orange" as const, label: tsih(locale, "sih.d.pf.cogs"), value: profit.cogsUsd == null ? "—" : usd(profit.cogsUsd) },
          { id: "gp", icon: BarChart3, tone: "green" as const, label: tsih(locale, "sih.d.pf.profit"), value: profit.grossProfitUsd == null ? "—" : usd(profit.grossProfitUsd) },
          { id: "margin", icon: BadgePercent, tone: "purple" as const, label: tsih(locale, "sih.d.pf.margin"), value: profit.grossMarginPct == null ? "—" : formatShare(profit.grossMarginPct, locale) },
          { id: "markup", icon: BadgePercent, tone: "purple" as const, label: tsih(locale, "sih.d.pf.markup"), value: profit.markupPct == null ? "—" : formatShare(profit.markupPct, locale) },
        ].map(({ id, ...k }) => (
          <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
            <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} footer={tsih(locale, "sih.usdEq")} />
          </div>
        ))}
      </div>
      {profit.costIncomplete || profit.fxMissing ? (
        <p role="status" className="flex items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium">
          <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {tsih(locale, profit.fxMissing ? "sih.d.pf.fx" : "sih.d.pf.incomplete")}
        </p>
      ) : null}
      <DashboardCard title={tsih(locale, "sih.d.lines")} icon={<ListOrdered className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="am-table w-full min-w-[720px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tsih(locale, "sih.form.item")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.qty")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.form.lineTotal")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.pf.unitCost")}</th>
                <th className={TH}>{tsih(locale, "sih.d.pf.basis")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.d.pf.lineProfit")}</th>
                <th className={cn(TH, "text-end")}>{tsih(locale, "sih.kpi.margin")}</th>
              </tr>
            </thead>
            <tbody>
              {profit.lines.map((pl) => {
                const line = inv.lines.find((l) => l.itemId === pl.itemId)!;
                const revUsd = usdRate == null ? null : pl.netRevenue * usdRate;
                const lineProfit = revUsd == null || pl.unitCostUsd == null ? null : revUsd - pl.unitCostUsd * pl.quantity;
                const lineMargin = lineProfit == null || !revUsd ? null : (lineProfit / revUsd) * 100;
                return (
                  <tr key={pl.itemId} className="border-t border-[var(--am-border-default)]">
                    <td className={TD}>
                      <span className="block font-semibold">{lineName(line.itemId, line.descriptionEn, line.descriptionAr, locale)}</span>
                      <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">{line.itemCode}</span>
                    </td>
                    <td className={NUM} dir="ltr">{pl.quantity}</td>
                    <td className={NUM} dir="ltr">{money(pl.netRevenue)}</td>
                    <td className={NUM} dir="ltr">{pl.unitCostUsd == null ? "—" : usd(pl.unitCostUsd)}</td>
                    <td className={TD}>
                      <StatusBadge label={tsih(locale, `sih.d.pf.basis.${pl.costBasis}` as SalesInvoicesHubKey)} tone={pl.costBasis === "missing" ? "out" : pl.costBasis === "last_landed" ? "approved" : "inventory"} />
                    </td>
                    <td className={cn(NUM, "font-bold", lineProfit != null && lineProfit < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                      {lineProfit == null ? "—" : usd(lineProfit)}
                    </td>
                    <td className={NUM} dir="ltr">{lineMargin == null ? "—" : formatShare(Math.round(lineMargin * 100) / 100, locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="flex items-start gap-2 border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
          <Info className="mt-0.5 size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tsih(locale, "sih.d.pf.note")}
        </p>
      </DashboardCard>
    </div>
  );

  const requestIds = new Set(approvalRequests.filter((r) => r.entityType === "sales-invoice" && r.entityId === inv.id).map((r) => r.id));
  const events = activity
    .filter(
      (e) =>
        (e.entityType === "sales-invoice" && e.entityId === inv.id) ||
        (e.entityType === "approval_request" && requestIds.has(e.entityId)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activityTab = (
    <DashboardCard
      title={tsih(locale, "sih.d.tab.activity")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="p-0"
      action={<span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsih(locale, "sih.d.act.local")}</span>}
    >
      {events.length === 0 ? (
        <EmptyState icon={History} label={tsih(locale, "sih.d.act.empty")} />
      ) : (
        <ol className="divide-y divide-[var(--am-border-default)]">
          {events.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-3.5 py-2.5">
              <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                {e.action === "post" ? <Send className="size-4 rtl:-scale-x-100" aria-hidden /> : e.action === "cancel" ? <Ban className="size-4" aria-hidden /> : e.entityType === "approval_request" ? <ShieldCheck className="size-4" aria-hidden /> : <Pencil className="size-4" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</p>
                <p className="text-[11px] text-[var(--am-text-muted)]">
                  {locale === "ar" ? e.actorNameAr : e.actorNameEn}
                  {(locale === "ar" ? e.actorRoleAr : e.actorRoleEn) ? ` · ${locale === "ar" ? e.actorRoleAr : e.actorRoleEn}` : ""} ·{" "}
                  <span dir="ltr">{formatDateTime(e.createdAt, locale)}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );

  const tabBody: Record<InvoiceTab, ReactNode> = {
    overview: overviewTab,
    payments: paymentsTab,
    returns: returnsTab,
    stock: stockTab,
    profit: profitTab,
    activity: activityTab,
  };

  const tabCount: Partial<Record<InvoiceTab, number>> = {
    payments: receipts.length,
    returns: returns.length,
    stock: movements.length,
  };

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/sales-invoices" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tsih(locale, "sih.d.back")}
              </Link>
            }
            title={<span dir="ltr">{inv.number}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-bold text-white">{customerName}</span>
                <span className="text-white/75" dir="ltr">{formatIsoDate(inv.invoiceDate, locale)}</span>
                {statusPill(tsih(locale, `sih.status.${inv.status}` as SalesInvoicesHubKey), inv.status === "posted" ? "green" : inv.status === "cancelled" ? "red" : "amber")}
                {isPosted ? statusPill(tsih(locale, `sih.settle.${fin.settlement}` as SalesInvoicesHubKey), settleTone) : null}
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <ReceiptText className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <span className="rounded-[8px] bg-white p-0.5 shadow-[var(--am-shadow-sm)]">
                  <DocumentExportMenu compact align="end" getModel={() => buildSalesInvoiceDocument(inv, locale)} />
                </span>
                {inv.status !== "cancelled" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setReceiptOpen(true)} aria-label={tpos(locale, "pos.receipt")}>
                    <Printer className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tpos(locale, "pos.receipt")}</span>
                  </button>
                ) : null}
                {isDraft ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditing(true)} aria-label={tsih(locale, "sih.act.edit")}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tsih(locale, "sih.act.edit")}</span>
                  </button>
                ) : null}
                {isPosted ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => actions.requestRevise(inv)} aria-label={tsih(locale, "sih.act.editPosted")}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsih(locale, "sih.act.editPosted")}</span>
                  </button>
                ) : null}
                {isPosted && anyEligible ? (
                  <Link href={salesReturnsHref({ invoiceId: inv.id })} className={BANNER_GHOST_BUTTON_CLASS} aria-label={tsih(locale, "sih.act.return")}>
                    <Undo2 className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tsih(locale, "sih.act.return")}</span>
                  </Link>
                ) : null}
                {inv.status !== "cancelled" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => actions.requestCancel(inv)} aria-label={tsih(locale, "sih.act.cancel")}>
                    <Ban className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tsih(locale, "sih.act.cancel")}</span>
                  </button>
                ) : null}
                {isDraft ? (
                  gate?.status === "pending" ? (
                    <Link href="/approvals" className={BANNER_BUTTON_CLASS}>
                      <ShieldCheck className="size-4" aria-hidden />
                      <span className="max-sm:sr-only">{tsih(locale, "sih.d.approval.open")}</span>
                    </Link>
                  ) : (
                    <button type="button" className={BANNER_BUTTON_CLASS} onClick={onPost}>
                      {approvalBlocks ? <ShieldCheck className="size-4" aria-hidden /> : <Send className="size-4 rtl:-scale-x-100" aria-hidden />}
                      <span className="max-sm:sr-only">{tsih(locale, approvalBlocks ? "sih.act.requestApproval" : "sih.act.post")}</span>
                    </button>
                  )
                ) : null}
                {open ? (
                  <Link href={receiptsPaymentsHref({ create: "receipt", salesInvoiceId: inv.id })} className={BANNER_BUTTON_CLASS}>
                    <HandCoins className="size-4" aria-hidden />
                    <span className="max-sm:sr-only">{tsih(locale, "sih.act.receive")}</span>
                  </Link>
                ) : null}
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <ProgressCard invoice={inv} approvalStep={gate != null && gate.status !== "not_required"} approvalDone={gate?.status === "approved"} settled={fin.settlement === "settled"} />

        {isDraft && gate && gate.status !== "not_required" ? (
          <div
            role="status"
            className={cn(
              "relative z-[1] flex flex-wrap items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-[12.5px]",
              gate.status === "approved"
                ? "border-[color-mix(in_srgb,var(--am-success-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))]"
                : gate.status === "rejected"
                  ? "border-[color-mix(in_srgb,var(--am-danger-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))]"
                  : "border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))]",
            )}
          >
            <ShieldCheck
              className={cn(
                "mt-0.5 size-5 shrink-0",
                gate.status === "approved" ? "text-[var(--am-success-600)]" : gate.status === "rejected" ? "text-[var(--am-danger-600)]" : "text-[var(--am-warning-600)]",
              )}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-[var(--am-text-primary)]">{tsih(locale, "sih.d.approval")}</p>
              <p className="text-[var(--am-text-secondary)]">
                {gate.status === "required"
                  ? tsihf(locale, "sih.d.approval.required", {
                      pct: formatShare(gate.discountPct, locale),
                      rule: gate.rule?.code ?? "",
                      threshold: formatShare(gate.rule?.threshold ?? 0, locale),
                    })
                  : gate.status === "pending"
                    ? tsihf(locale, "sih.d.approval.pending", { name: (locale === "ar" ? gate.request?.requesterNameAr : gate.request?.requesterNameEn) ?? "" })
                    : gate.status === "approved"
                      ? tsihf(locale, "sih.d.approval.approved", { name: (locale === "ar" ? gate.request?.approverNameAr : gate.request?.approverNameEn) ?? "" })
                      : tsihf(locale, "sih.d.approval.rejected", {
                          name: (locale === "ar" ? gate.request?.approverNameAr : gate.request?.approverNameEn) ?? "",
                          reason: gate.request?.rejectionReason ?? "",
                        })}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">{tsih(locale, "sih.d.approval.local")}</p>
            </div>
            {approvalBlocks ? (
              <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={() => actions.requestApproval(inv)}>
                <ShieldCheck className="size-3.5" aria-hidden />
                {tsih(locale, "sih.act.requestApproval")}
              </button>
            ) : gate.status === "pending" ? (
              <Link href="/approvals" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
                {tsih(locale, "sih.d.approval.open")}
              </Link>
            ) : null}
          </div>
        ) : null}

        <div
          role="tablist"
          aria-label={inv.number}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)]"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const selected = tab === id;
            const count = tabCount[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(id)}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  selected
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {tsih(locale, `sih.d.tab.${id}` as SalesInvoicesHubKey)}
                {count ? (
                  <span className={cn("rounded-full px-1.5 text-[10.5px] tabular-nums", selected ? "bg-white/20" : "bg-[var(--am-surface-page)]")}>
                    {formatCount(count, locale)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="relative z-[1] min-w-0" dir={dir} role="tabpanel">
          {tabBody[tab]}
        </div>
      </div>

      <SalesInvoiceFormDialog open={editing} editing={inv} onClose={() => setEditing(false)} />
      {actions.dialog}
      {receiptOpen ? (
        <ReceiptDialog
          invoice={inv}
          autoPrint={receiptAuto}
          onClose={() => {
            setReceiptOpen(false);
            setReceiptAuto(false);
          }}
        />
      ) : null}
    </PageFrame>
  );
}

export function SalesInvoiceDetailsView({ invoiceId }: { invoiceId: string }) {
  return (
    <ToastProvider>
      <SalesInvoiceDetailsInner invoiceId={invoiceId} />
    </ToastProvider>
  );
}
