"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  Boxes,
  CalendarClock,
  Check,
  CircleAlert,
  Copy,
  CopyPlus,
  FileOutput,
  FileText,
  Hourglass,
  Mail,
  MessageCircle,
  Pencil,
  ReceiptText,
  Send,
  Trash2,
  UserRound,
  Wallet,
  X,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { QuotationFormDialog } from "@/components/quotations/quotation-form-dialog";
import { QuotationStatusBadge } from "@/components/quotations/quotations-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { EntitySelect } from "@/components/forms/entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, ItemThumb, TH, THEAD, warehouseName } from "@/components/warehouses/warehouses-shared";
import { quotationErrorMessage } from "@/i18n/quotations";
import { tqh, tqhf } from "@/i18n/quotations-hub";
import { tsih } from "@/i18n/sales-invoices-hub";
import { buildQuotationDocument } from "@/lib/build-document-models";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { getCustomerById, useCustomers } from "@/lib/customers-store";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact, formatShare } from "@/lib/format";
import { useItems } from "@/lib/items-store";
import { buildQuotationRow, isOpenQuotation, quotationShareText, whatsappDigits, type QuotationRow } from "@/lib/quotations-hub";
import {
  convertAcceptedQuotationToInvoice,
  deleteQuotation,
  expireQuotationIfPast,
  getQuotationById,
  markQuotationAccepted,
  markQuotationRejected,
  markQuotationSent,
  QuotationError,
  useQuotations,
} from "@/lib/quotations-store";
import { customerDetailsHref, itemDetailsHref, quotationDetailsHref, salesInvoiceDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { salespersonName, useSalespeople } from "@/lib/salespeople-store";
import { tsp } from "@/i18n/salespeople";
import { useLocale } from "@/providers/locale-provider";
import type { SalesPaymentMethod } from "@/types/sales";

type Confirm = "sent" | "accept" | "reject" | "delete" | null;

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <dt className="shrink-0 text-[11.5px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[12.5px] font-semibold text-[var(--am-text-primary)] sm:text-end">{children}</dd>
    </div>
  );
}

function validityText(row: QuotationRow, locale: "en" | "ar"): string {
  if (!isOpenQuotation(row.record.status)) return tqh(locale, `qth.status.${row.record.status}`);
  if (row.daysLeft > 0) return tqhf(locale, "qth.d.validityLeft", { n: formatCount(row.daysLeft, locale) });
  if (row.daysLeft === 0) return tqh(locale, "qth.d.validityToday");
  return tqhf(locale, "qth.d.validityPast", { n: formatCount(-row.daysLeft, locale) });
}

/* ─────────────────────────── Progress ─────────────────────────── */

function ProgressCard({ row }: { row: QuotationRow }) {
  const { locale } = useLocale();
  const s = row.record.status;
  const closed = s === "rejected" || s === "expired";
  const steps = [
    { id: "draft", label: tqh(locale, "qth.d.step.draft"), done: true, note: formatDateTime(row.record.createdAt, locale) },
    { id: "sent", label: tqh(locale, "qth.d.step.sent"), done: s !== "draft", note: s === "draft" ? "—" : "" },
    { id: "decided", label: tqh(locale, "qth.d.step.decided"), done: s === "accepted", note: s === "accepted" ? tqh(locale, "qth.status.accepted") : "—" },
    { id: "invoice", label: tqh(locale, "qth.d.step.invoice"), done: Boolean(row.invoice), note: row.invoice?.number ?? "—" },
  ];
  return (
    <DashboardCard
      title={tqh(locale, "qth.d.progress")}
      icon={<Send className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="p-3.5"
      action={<QuotationStatusBadge status={s} />}
    >
      {closed ? (
        <p className="flex items-center gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px] font-semibold text-[var(--am-text-secondary)]">
          {s === "rejected" ? <X className="size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden /> : <Hourglass className="size-4 shrink-0 text-[var(--am-text-muted)]" aria-hidden />}
          {tqh(locale, s === "rejected" ? "qth.d.closedRejected" : "qth.d.closedExpired")}
          <span className="ms-auto text-[11.5px] font-medium text-[var(--am-text-muted)]">{formatDateTime(row.record.updatedAt, locale)}</span>
        </p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {steps.map((st, i) => (
            <li key={st.id} className="flex flex-col gap-1.5">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                    st.done ? "bg-[var(--am-success-600)] text-white" : "border-2 border-dashed border-[var(--am-border-default)] text-[var(--am-text-muted)]",
                  )}
                >
                  {st.done ? <Check className="size-3.5" aria-hidden /> : formatCount(i + 1, locale)}
                </span>
                {i < steps.length - 1 ? <span className={cn("hidden h-0.5 flex-1 rounded-full md:block", steps[i + 1]!.done ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]")} aria-hidden /> : null}
              </span>
              <span className={cn("text-[12.5px] font-bold", st.done ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>{st.label}</span>
              <span className="truncate text-[11px] text-[var(--am-text-muted)]">{st.note || " "}</span>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Lines ─────────────────────────── */

function LinesCard({ row }: { row: QuotationRow }) {
  const { locale } = useLocale();
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);
  return (
    <DashboardCard
      title={tqh(locale, "qth.d.lines")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={<span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(row.lines.length, locale)}</span>}
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[780px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={cn(TH, "w-10 text-center")}>#</th>
              <th className={TH}>{tqh(locale, "qth.f.item")}</th>
              <th className={cn(TH, "text-end")}>{tqh(locale, "qth.f.qty")}</th>
              <th className={cn(TH, "text-end")}>{tqh(locale, "qth.d.col.price")}</th>
              <th className={cn(TH, "text-end")}>{tqh(locale, "qth.d.col.gross")}</th>
              <th className={cn(TH, "text-end")}>{tqh(locale, "qth.d.col.discount")}</th>
              <th className={cn(TH, "text-end")}>{tqh(locale, "qth.d.col.net")}</th>
            </tr>
          </thead>
          <tbody>
            {row.lines.map((l, i) => (
              <tr key={`${l.itemId}-${i}`} className="border-t border-[var(--am-border-default)]">
                <td className="px-3 py-2.5 text-center text-[11px] font-bold tabular-nums text-[var(--am-text-muted)]">{formatCount(i + 1, locale)}</td>
                <td className="px-3 py-2.5">
                  <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring group flex min-w-0 items-center gap-2.5 rounded">
                    <ItemThumb src={l.imageSrc} code={l.itemCode} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)] group-hover:underline">{locale === "ar" ? l.nameAr : l.nameEn}</span>
                      <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {l.itemCode}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end">
                  <span className="font-extrabold tabular-nums">{formatCount(l.quantity, locale)}</span> <span className="text-[11px] text-[var(--am-text-muted)]">{l.unit}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                  {money(l.unitPrice)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                  {money(l.gross)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {l.discount > 0 ? `−${money(l.discount)}` : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {money(l.net)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
              <td />
              <td className="px-3 py-2.5">{tqh(locale, "qth.table.sum")}</td>
              <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(row.units, locale)}</td>
              <td />
              <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                {money(row.gross)}
              </td>
              <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                {row.discount > 0 ? `−${money(row.discount)}` : "—"}
              </td>
              <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                {money(row.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {row.lines.map((l, i) => (
          <li key={`${l.itemId}-${i}`} className="flex items-start gap-2.5 px-3.5 py-3">
            <ItemThumb src={l.imageSrc} code={l.itemCode} size={36} />
            <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring min-w-0 flex-1 rounded">
              <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? l.nameAr : l.nameEn}</span>
              <span className="block text-[11px] text-[var(--am-text-muted)]">
                <span dir="ltr">{formatCount(l.quantity, locale)} × {money(l.unitPrice)}</span>
              </span>
            </Link>
            <span className="text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {money(l.net)}
            </span>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

function ActivityCard({ id }: { id: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => e.entityType === "quotation" && e.entityId === id);
  return (
    <DashboardCard title={tqh(locale, "qth.d.activity")} icon={<Activity className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={tqh(locale, "qth.d.activityEmpty")} />
      ) : (
        <ol className="flex flex-col px-3.5 py-2">
          {rows.map((ev) => (
            <li key={ev.id} className="flex gap-3 py-2.5 ps-1">
              <span className="mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CalendarClock className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 border-b border-[var(--am-border-default)] pb-2.5">
                <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  {formatDateTime(ev.createdAt, locale)} · {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Send / convert dialogs ─────────────────────────── */

function SendDialog({ row, open, onClose, onMarkSent }: { row: QuotationRow; open: boolean; onClose: () => void; onMarkSent: () => void }) {
  const { locale } = useLocale();
  const toast = useToast();
  const customer = getCustomerById(row.record.customerId);
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);
  const text = quotationShareText(row, locale, money, (iso) => formatIsoDate(iso, locale));
  const phone = whatsappDigits(customer?.whatsapp || customer?.phone || "");
  const email = customer?.email?.trim() || "";
  const subject = tqhf(locale, "qth.send.subject", { n: row.record.number });
  const waHref = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;
  const mailHref = email ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.push(tqh(locale, "qth.toast.copied"));
    } catch {
      /* clipboard may be blocked */
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      variant="brand"
      size="lg"
      icon={<Send className="size-5" aria-hidden />}
      title={tqhf(locale, "qth.send.title", { n: row.record.number })}
      subtitle={<span className="font-bold text-white">{locale === "ar" ? row.customerNameAr : row.customerNameEn}</span>}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tqh(locale, "qth.close")}
          </button>
          {row.record.status === "draft" ? (
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onMarkSent}>
              <Check className="size-4" aria-hidden />
              {tqh(locale, "qth.send.markSent")}
            </button>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { href: waHref, icon: MessageCircle, label: tqh(locale, "qth.send.whatsapp"), sub: phone ? `+${phone}` : tqh(locale, "qth.send.noPhone"), tone: "text-[var(--am-success-600)] bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))]" },
            { href: mailHref, icon: Mail, label: tqh(locale, "qth.send.email"), sub: email || tqh(locale, "qth.send.noEmail"), tone: "text-[var(--am-blue-700)] bg-[var(--am-blue-100)]" },
          ].map((c) =>
            c.href ? (
              <a key={c.label} href={c.href} target="_blank" rel="noopener noreferrer" className="am-focus-ring flex items-center gap-3 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 am-transition-colors hover:border-[var(--am-blue-700)]">
                <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-[10px]", c.tone)}>
                  <c.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-[var(--am-text-primary)]">{c.label}</span>
                  <span className="block truncate text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                    {c.sub}
                  </span>
                </span>
              </a>
            ) : (
              <div key={c.label} aria-disabled className="flex items-center gap-3 rounded-[12px] border border-dashed border-[var(--am-border-default)] p-3 opacity-70">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-surface-page)] text-[var(--am-text-muted)]">
                  <c.icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-bold text-[var(--am-text-secondary)]">{c.label}</span>
                  <span className="block text-[11.5px] text-[var(--am-text-muted)]">{c.sub}</span>
                </span>
              </div>
            ),
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-0.5">
            <DocumentExportMenu compact align="start" getModel={() => buildQuotationDocument(row.record, locale)} />
          </span>
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={copy}>
            <Copy className="size-3.5" aria-hidden />
            {tqh(locale, "qth.send.copy")}
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tqh(locale, "qth.send.preview")}</span>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3 font-sans text-[12px] leading-relaxed text-[var(--am-text-primary)]" dir={locale === "ar" ? "rtl" : "ltr"}>
            {text}
          </pre>
        </div>
        <p className="text-[11.5px] font-medium text-[var(--am-text-muted)]">{tqh(locale, "qth.send.attach")}</p>
      </div>
    </ModalDialog>
  );
}

function ConvertDialog({ row, open, onClose, onDone }: { row: QuotationRow; open: boolean; onClose: () => void; onDone: (invoiceId: string) => void }) {
  const { locale } = useLocale();
  const warehouses = useWarehouses();
  const active = warehouses.filter((w) => w.status === "active");
  const [warehouseId, setWarehouseId] = useState(active[0]?.id ?? "");
  const [payment, setPayment] = useState<SalesPaymentMethod>("cash");
  const [error, setError] = useState("");

  function confirm() {
    if (!active.some((w) => w.id === warehouseId)) {
      setError(tqh(locale, "qth.cv.err.warehouse"));
      return;
    }
    try {
      const { invoice } = convertAcceptedQuotationToInvoice(row.record.id, { warehouseId, paymentMethod: payment });
      onDone(invoice.id);
    } catch (err) {
      const code = err instanceof QuotationError ? err.code : err instanceof Error ? err.message : "generic";
      setError(quotationErrorMessage(locale, code));
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      variant="brand"
      size="md"
      icon={<FileOutput className="size-5" aria-hidden />}
      title={tqhf(locale, "qth.cv.title", { n: row.record.number })}
      subtitle={<span className="font-bold text-white" dir="ltr">{formatMoneyExact(row.total, row.currency, locale)}</span>}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tqh(locale, "qth.d.confirm.keep")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={confirm}>
            <FileOutput className="size-4" aria-hidden />
            {tqh(locale, "qth.cv.confirm")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-[12.5px] text-[var(--am-text-secondary)]">{tqh(locale, "qth.cv.body")}</p>
        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tqh(locale, "qth.cv.warehouse")}</span>
          <EntitySelect
            quickCreate="warehouse"
            className="w-full"
            label={tqh(locale, "qth.cv.warehouse")}
            value={warehouseId}
            onChange={(id) => {
              setError("");
              setWarehouseId(id);
            }}
            options={active.map((w) => ({ id: w.id, label: warehouseName(w, locale), secondary: w.code, keywords: `${w.nameEn} ${w.nameAr} ${w.code}` }))}
            searchPlaceholder={tqh(locale, "qth.cv.warehouseSearch")}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tqh(locale, "qth.cv.payment")}</span>
          <div role="radiogroup" aria-label={tqh(locale, "qth.cv.payment")} className="grid grid-cols-3 gap-1 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-1">
            {(["cash", "credit", "bank_transfer"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={payment === m}
                onClick={() => setPayment(m)}
                className={cn("am-focus-ring h-8 rounded-[7px] text-[12px] font-bold am-transition-colors", payment === m ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]" : "text-[var(--am-text-secondary)]")}
              >
                {tsih(locale, `sih.pay.${m}`)}
              </button>
            ))}
          </div>
        </div>
        {error ? (
          <p role="alert" className="flex items-start gap-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        ) : null}
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Record ─────────────────────────── */

function QuotationRecordInner({ quotationId }: { quotationId: string }) {
  const { locale } = useLocale();
  const salespeopleList = useSalespeople();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const quotations = useQuotations();
  const customers = useCustomers();
  const items = useItems();
  const invoices = useSalesInvoices();
  const rates = useExchangeRates();
  const [editing, setEditing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [actionError, setActionError] = useState("");
  const savedToast = useRef(false);

  const record = mounted ? getQuotationById(quotationId) : undefined;
  const row = useMemo(
    () => (record ? buildQuotationRow(record) : null),
    // Store snapshots: recompute on any linked write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [record, quotations, customers, items, invoices, rates],
  );

  useEffect(() => {
    if (record && record.id !== quotationId) router.replace(quotationDetailsHref(record.id));
  }, [record, quotationId, router]);

  // Validity rule: an open quotation past its date becomes expired on view.
  useEffect(() => {
    if (record && (record.status === "draft" || record.status === "sent")) expireQuotationIfPast(record.id);
  }, [record]);

  useEffect(() => {
    const saved = searchParams.get("saved");
    if (!record || savedToast.current || !saved) return;
    savedToast.current = true;
    toast.push(tqh(locale, saved === "updated" ? "qth.toast.updated" : "qth.toast.created"));
    router.replace(quotationDetailsHref(record.id), { scroll: false });
  }, [record, searchParams, toast, locale, router]);

  if (!mounted) {
    return (
      <PageSurface fill={false} className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]" aria-hidden>
        <span className="sr-only">Loading</span>
      </PageSurface>
    );
  }

  if (!record || !row) {
    return (
      <PageSurface fill={false} className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <FileText className="size-6" aria-hidden />
        </span>
        <h1 className="text-[16px] font-bold text-[var(--am-text-primary)]">{tqh(locale, "qth.d.notFound")}</h1>
        <p className="max-w-md text-[12.5px] text-[var(--am-text-secondary)]">{tqh(locale, "qth.d.notFoundBody")}</p>
        <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
          {quotationId}
        </p>
        <Link href="/quotations" className="am-btn am-btn--primary am-focus-ring">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tqh(locale, "qth.d.back")}
        </Link>
      </PageSurface>
    );
  }

  const s = record.status;
  const customer = getCustomerById(record.customerId);
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);

  function errMsg(err: unknown) {
    const code = err instanceof QuotationError ? err.code : err instanceof Error ? err.message : "generic";
    return quotationErrorMessage(locale, code);
  }

  function runAction(kind: Exclude<Confirm, null>) {
    setActionError("");
    try {
      if (kind === "sent") {
        markQuotationSent(record!.id);
        toast.push(tqh(locale, "qth.toast.sent"));
      } else if (kind === "accept") {
        markQuotationAccepted(record!.id);
        toast.push(tqh(locale, "qth.toast.accepted"));
      } else if (kind === "reject") {
        markQuotationRejected(record!.id);
        toast.push(tqh(locale, "qth.toast.rejected"));
      } else {
        deleteQuotation(record!.id);
        router.replace("/quotations");
        return;
      }
      setConfirm(null);
      setSendOpen(false);
    } catch (err) {
      setActionError(errMsg(err));
    }
  }

  const tiles = [
    {
      id: "total",
      icon: Wallet,
      tone: "blue" as const,
      label: tqh(locale, "qth.d.kpi.total"),
      value: money(row.total),
      footer: tqhf(locale, "qth.d.kpi.discount", { v: formatShare(row.discountPct, locale) }),
    },
    {
      id: "items",
      icon: Boxes,
      tone: "purple" as const,
      label: tqh(locale, "qth.d.kpi.items"),
      value: formatCount(row.lines.length, locale),
      footer: tqhf(locale, "qth.d.kpi.units", { n: formatCount(row.units, locale) }),
    },
    {
      id: "valid",
      icon: Hourglass,
      tone: row.expiringSoon || row.overdue || s === "expired" ? ("red" as const) : ("green" as const),
      label: tqh(locale, "qth.d.kpi.validity"),
      value: formatIsoDate(record.validUntil, locale),
      footer: validityText(row, locale),
    },
    {
      id: "cust",
      icon: UserRound,
      tone: "orange" as const,
      label: tqh(locale, "qth.d.kpi.customer"),
      value: customer?.code || (locale === "ar" ? row.customerNameAr : row.customerNameEn),
      footer: locale === "ar" ? row.customerNameAr : row.customerNameEn,
      href: customerDetailsHref(record.customerId, { tab: "quotations" }),
    },
  ];

  const confirmCopy = {
    sent: { title: tqh(locale, "qth.d.confirm.sentTitle"), body: tqh(locale, "qth.d.confirm.sentBody"), cta: tqh(locale, "qth.d.markSent"), danger: false },
    accept: { title: tqh(locale, "qth.d.confirm.acceptTitle"), body: tqh(locale, "qth.d.confirm.acceptBody"), cta: tqh(locale, "qth.d.accept"), danger: false },
    reject: { title: tqh(locale, "qth.d.confirm.rejectTitle"), body: tqh(locale, "qth.d.confirm.rejectBody"), cta: tqh(locale, "qth.d.reject"), danger: true },
    delete: { title: tqh(locale, "qth.d.confirm.deleteTitle"), body: tqh(locale, "qth.d.confirm.deleteBody"), cta: tqh(locale, "qth.d.delete"), danger: true },
  } as const;
  const cc = confirm ? confirmCopy[confirm] : null;

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/quotations" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tqh(locale, "qth.d.back")}
            </Link>
          }
          title={record.number}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-white">{locale === "ar" ? row.customerNameAr : row.customerNameEn}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">{tqh(locale, `qth.status.${s}`)}</span>
              <span className="text-white/80">{formatIsoDate(record.quoteDate, locale)}</span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
              <FileText className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <span className="rounded-[8px] bg-white p-0.5 shadow-[var(--am-shadow-sm)]">
                <DocumentExportMenu compact align="end" getModel={() => buildQuotationDocument(record, locale)} />
              </span>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDuplicating(true)} aria-label={tqh(locale, "qth.d.duplicate")}>
                <CopyPlus className="size-3.5" aria-hidden />
                <span className="hidden lg:inline">{tqh(locale, "qth.d.duplicate")}</span>
              </button>
              {s === "draft" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")} aria-label={tqh(locale, "qth.d.delete")}>
                    <Trash2 className="size-3.5" aria-hidden />
                    <span className="hidden lg:inline">{tqh(locale, "qth.d.delete")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditing(true)} aria-label={tqh(locale, "qth.d.edit")}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tqh(locale, "qth.d.edit")}</span>
                  </button>
                </>
              ) : null}
              {s === "draft" || s === "sent" ? (
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("reject")} aria-label={tqh(locale, "qth.d.reject")}>
                  <X className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tqh(locale, "qth.d.reject")}</span>
                </button>
              ) : null}
              {s === "draft" ? (
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setSendOpen(true)}>
                  <Send className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{tqh(locale, "qth.d.send")}</span>
                </button>
              ) : null}
              {s === "sent" ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setSendOpen(true)} aria-label={tqh(locale, "qth.d.send")}>
                    <Send className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tqh(locale, "qth.d.send")}</span>
                  </button>
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("accept")}>
                    <BadgeCheck className="size-4" aria-hidden />
                    <span className="hidden sm:inline">{tqh(locale, "qth.d.accept")}</span>
                  </button>
                </>
              ) : null}
              {s === "accepted" && !record.convertToInvoiceId ? (
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConvertOpen(true)}>
                  <FileOutput className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{tqh(locale, "qth.d.convert")}</span>
                </button>
              ) : null}
              {row.invoice ? (
                <Link href={salesInvoiceDetailsHref(row.invoice.id)} className={BANNER_BUTTON_CLASS}>
                  <ReceiptText className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{tqh(locale, "qth.d.openInvoice")}</span>
                </Link>
              ) : null}
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="4" data-compact="true" role="list" aria-label="KPIs">
            {tiles.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative z-[1]">
        <ProgressCard row={row} />
      </div>

      <div className="am-ptr-mid-grid relative z-[1] [&_>_*]:min-h-0">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard title={tqh(locale, "qth.d.details")} icon={<FileText className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="px-3.5 py-1.5">
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tqh(locale, "qth.d.number")}>
                <span className="font-mono" dir="ltr">
                  {record.number}
                </span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.quoteDate")}>{formatIsoDate(record.quoteDate, locale)}</DetailRow>
              <DetailRow label={tqh(locale, "qth.d.validUntil")}>
                {formatIsoDate(record.validUntil, locale)} <span className="text-[11px] font-medium text-[var(--am-text-muted)]">· {validityText(row, locale)}</span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.currency")}>{record.currency}</DetailRow>
              <DetailRow label={tqh(locale, "qth.f.salesperson")}>
                {(() => {
                  const sp = record.salespersonId ? salespeopleList.find((p) => p.id === record.salespersonId) : undefined;
                  return sp ? salespersonName(sp, locale) : tsp(locale, "sp.none");
                })()}
              </DetailRow>
              {record.notes ? <DetailRow label={tqh(locale, "qth.d.notes")}>{record.notes}</DetailRow> : null}
              <DetailRow label={tqh(locale, "qth.d.createdAt")}>{formatDateTime(record.createdAt, locale)}</DetailRow>
              <DetailRow label={tqh(locale, "qth.d.updatedAt")}>{formatDateTime(record.updatedAt, locale)}</DetailRow>
            </dl>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard title={tqh(locale, "qth.d.customer")} icon={<UserRound className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex flex-col gap-3 px-3.5 py-3">
            <div className="flex items-center gap-3 rounded-[12px] bg-[var(--am-surface-page)] p-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[15px] font-extrabold text-[var(--am-blue-700)]">
                {(locale === "ar" ? row.customerNameAr : row.customerNameEn).trim().charAt(0) || "?"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? row.customerNameAr : row.customerNameEn}</p>
                {row.customerCode ? (
                  <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                    {row.customerCode}
                  </p>
                ) : null}
              </div>
              <Link href={customerDetailsHref(record.customerId)} className="am-focus-ring shrink-0 rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
                {tqh(locale, "qth.d.openCustomer")}
              </Link>
            </div>
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tqh(locale, "qth.d.phone")}>
                <span dir="ltr">{customer?.phone || "—"}</span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.whatsapp")}>
                <span dir="ltr">{customer?.whatsapp || "—"}</span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.email")}>
                <span dir="ltr" className="break-all">
                  {customer?.email || "—"}
                </span>
              </DetailRow>
            </dl>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard title={tqh(locale, "qth.d.amounts")} icon={<Wallet className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex flex-col gap-2 px-3.5 py-2">
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tqh(locale, "qth.d.gross")}>
                <span dir="ltr">{money(row.gross)}</span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.discount")}>
                <span dir="ltr" className="text-[var(--am-danger-600)]">
                  {row.discount > 0 ? "−" : ""}
                  {money(row.discount)} · {formatShare(row.discountPct, locale)}
                </span>
              </DetailRow>
              <DetailRow label={tqh(locale, "qth.d.total")}>
                <span dir="ltr" className="text-[14px] font-extrabold">
                  {money(row.total)}
                </span>
              </DetailRow>
              {row.currency === "EGP" ? (
                <DetailRow label={tqh(locale, "qth.d.usd")}>
                  <span dir="ltr">{row.totalUsd == null ? "—" : formatMoneyExact(row.totalUsd, "USD", locale)}</span>
                </DetailRow>
              ) : null}
            </dl>
            <div className="mt-auto rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-muted)]">{tqh(locale, "qth.d.invoice")}</p>
              {row.invoice ? (
                <Link href={salesInvoiceDetailsHref(row.invoice.id)} className="am-focus-ring mt-1 flex items-center justify-between gap-2 rounded">
                  <span className="font-mono text-[12.5px] font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {row.invoice.number}
                  </span>
                  <span className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tqh(locale, `qth.d.invoiceStatus.${row.invoice.status}`)}</span>
                </Link>
              ) : (
                <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">{tqh(locale, "qth.d.invoiceNone")}</p>
              )}
            </div>
          </DashboardCard>
        </div>
      </div>

      <div className="relative z-[1]">
        <LinesCard row={row} />
      </div>

      <div className="relative z-[1]">
        <ActivityCard id={record.id} />
      </div>

      <p role="note" className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tqh(locale, "qth.honesty")}
      </p>

      <QuotationFormDialog
        open={editing || duplicating}
        record={record}
        duplicate={duplicating}
        onClose={() => {
          setEditing(false);
          setDuplicating(false);
        }}
        onSaved={(id, mode) => {
          setEditing(false);
          setDuplicating(false);
          if (mode === "created") router.push(`${quotationDetailsHref(id)}?saved=created`);
          else toast.push(tqh(locale, "qth.toast.updated"));
        }}
      />

      <SendDialog row={row} open={sendOpen} onClose={() => setSendOpen(false)} onMarkSent={() => runAction("sent")} />

      {convertOpen ? (
        <ConvertDialog
          row={row}
          open
          onClose={() => setConvertOpen(false)}
          onDone={(invoiceId) => {
            setConvertOpen(false);
            toast.push(tqh(locale, "qth.toast.converted"));
            router.push(salesInvoiceDetailsHref(invoiceId));
          }}
        />
      ) : null}

      <ModalDialog
        open={confirm !== null}
        onClose={() => {
          setConfirm(null);
          setActionError("");
        }}
        title={cc?.title ?? ""}
        size="md"
        layer={95}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={() => {
                setConfirm(null);
                setActionError("");
              }}
            >
              {tqh(locale, "qth.d.confirm.keep")}
            </button>
            <button type="button" className={cn("am-btn am-focus-ring", cc?.danger ? "bg-[var(--am-danger-600)] text-white hover:brightness-95" : "am-btn--primary")} onClick={() => confirm && runAction(confirm)}>
              {cc?.cta}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">{cc?.body}</p>
          {actionError ? (
            <p role="alert" className="flex items-start gap-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {actionError}
            </p>
          ) : null}
        </div>
      </ModalDialog>
    </div>
  );
}

/** `/quotations/[id]` — quotation record page. */
export function QuotationRecordView({ quotationId }: { quotationId: string }) {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <QuotationRecordInner quotationId={quotationId} />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
