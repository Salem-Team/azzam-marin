"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  BadgeDollarSign,
  Ban,
  Boxes,
  CalendarClock,
  Check,
  CircleAlert,
  Copy,
  FileText,
  Lock,
  PackageCheck,
  Pencil,
  ReceiptText,
  Send,
  Undo2,
  UserRound,
  Wallet,
  X,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ReturnFormDialog } from "@/components/sales-returns/return-form-dialog";
import { ConditionChip, ReturnStatusBadge } from "@/components/sales-returns/sales-returns-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, ItemThumb, TH, THEAD, warehouseName } from "@/components/warehouses/warehouses-shared";
import { tsih } from "@/i18n/sales-invoices-hub";
import { salesReturnErrorMessage } from "@/i18n/sales";
import { tsr, tsrf } from "@/i18n/sales-returns-hub";
import { buildSalesReturnDocument } from "@/lib/build-document-models";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { useStockMovements } from "@/lib/inventory-stock-store";
import { useItems } from "@/lib/items-store";
import { useReceiptsPayments } from "@/lib/receipts-payments-store";
import {
  customerDetailsHref,
  itemDetailsHref,
  salesInvoiceDetailsHref,
  salesReturnDetailsHref,
  stockMovementDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { buildSalesReturnRecordView, type SalesReturnRecordView } from "@/lib/sales-returns-hub";
import { useSalesInvoices, useSalesInvoicesHydrated } from "@/lib/sales-invoices-store";
import {
  cancelSalesReturn,
  getSalesReturnById,
  postSalesReturn,
  rejectSalesReturn,
  SalesReturnError,
  useSalesReturns,
} from "@/lib/sales-returns-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

type Confirm = "post" | "reject" | "cancel" | null;

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <dt className="shrink-0 text-[11.5px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[12.5px] font-semibold text-[var(--am-text-primary)] sm:text-end">{children}</dd>
    </div>
  );
}

/* ─────────────────────────── Progress ─────────────────────────── */

function ProgressCard({ view }: { view: SalesReturnRecordView }) {
  const { locale } = useLocale();
  const r = view.row.record;
  const closed = r.status === "rejected" || r.status === "cancelled";
  const posted = r.status === "posted";
  const steps = [
    { id: "created", label: tsr(locale, "srh.d.step.created"), done: true, at: r.createdAt },
    { id: "reviewed", label: tsr(locale, "srh.d.step.reviewed"), done: posted || closed, at: posted ? r.stockPostedAt : closed ? r.updatedAt : undefined },
    { id: "stock", label: tsr(locale, "srh.d.step.stock"), done: posted, at: posted ? r.stockPostedAt : undefined },
    { id: "account", label: tsr(locale, "srh.d.step.account"), done: posted, at: posted ? r.stockPostedAt : undefined },
  ];
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.progress")}
      icon={<Send className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="p-3.5"
      action={<ReturnStatusBadge status={r.status} />}
    >
      {closed ? (
        <p className="flex items-center gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12.5px] font-semibold text-[var(--am-text-secondary)]">
          <Ban className="size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
          {tsr(locale, r.status === "rejected" ? "srh.d.step.closedRejected" : "srh.d.step.closedCancelled")}
          <span className="ms-auto text-[11.5px] font-medium text-[var(--am-text-muted)]">{formatDateTime(r.updatedAt, locale)}</span>
        </p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.id} className="relative flex flex-col gap-1.5">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                    s.done ? "bg-[var(--am-success-600)] text-white" : "border-2 border-dashed border-[var(--am-border-default)] text-[var(--am-text-muted)]",
                  )}
                >
                  {s.done ? <Check className="size-3.5" aria-hidden /> : formatCount(i + 1, locale)}
                </span>
                {i < steps.length - 1 ? (
                  <span className={cn("hidden h-0.5 flex-1 rounded-full md:block", steps[i + 1]!.done ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]")} aria-hidden />
                ) : null}
              </span>
              <span className={cn("text-[12.5px] font-bold", s.done ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>{s.label}</span>
              <span className="text-[11px] text-[var(--am-text-muted)]">{s.at ? formatDateTime(s.at, locale) : "—"}</span>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Lines ─────────────────────────── */

function StockState({ posted, condition }: { posted: boolean; condition: string }) {
  const { locale } = useLocale();
  if (condition !== "sellable") return <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">{tsr(locale, "srh.d.stock.skip")}</span>;
  return posted ? (
    <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--am-success-600)]">
      <PackageCheck className="size-3.5" aria-hidden />
      {tsr(locale, "srh.d.stock.in")}
    </span>
  ) : (
    <span className="text-[11.5px] font-semibold text-[var(--am-warning-600)]">{tsr(locale, "srh.d.stock.pending")}</span>
  );
}

function LinesCard({ view }: { view: SalesReturnRecordView }) {
  const { locale } = useLocale();
  const { row } = view;
  const posted = row.record.status === "posted";
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.lines")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(row.lines.length, locale)}</span>
      }
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[860px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={cn(TH, "w-10 text-center")}>#</th>
              <th className={TH}>{tsr(locale, "srh.f.col.item")}</th>
              <th className={cn(TH, "text-end")}>{tsr(locale, "srh.f.col.sold")}</th>
              <th className={cn(TH, "text-end")}>{tsr(locale, "srh.f.col.qty")}</th>
              <th className={TH}>{tsr(locale, "srh.f.col.condition")}</th>
              <th className={cn(TH, "text-end")}>{tsr(locale, "srh.d.col.unitNet")}</th>
              <th className={cn(TH, "text-end")}>{tsr(locale, "srh.f.col.credit")}</th>
              <th className={TH}>{tsr(locale, "srh.d.col.stock")}</th>
            </tr>
          </thead>
          <tbody>
            {row.lines.map((l, i) => (
              <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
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
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">
                  {formatCount(l.sold, locale)}
                  {l.returnedElsewhere > 0 ? <span className="block text-[10.5px] text-[var(--am-warning-600)]">−{formatCount(l.returnedElsewhere, locale)}</span> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end">
                  <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(l.quantity, locale)}</span> <span className="text-[11px] text-[var(--am-text-muted)]">{l.unit}</span>
                </td>
                <td className="px-3 py-2.5">
                  <ConditionChip condition={l.condition} />
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                  {money(l.unitNet)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {money(l.credit)}
                </td>
                <td className="px-3 py-2.5">
                  <StockState posted={posted} condition={l.condition} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
              <td />
              <td className="px-3 py-2.5">{tsr(locale, "srh.table.total")}</td>
              <td />
              <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(row.units, locale)}</td>
              <td colSpan={2} />
              <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                {money(row.credit)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {row.lines.map((l) => (
          <li key={l.itemId} className="flex flex-col gap-2 px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <ItemThumb src={l.imageSrc} code={l.itemCode} size={36} />
              <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring min-w-0 flex-1 rounded">
                <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? l.nameAr : l.nameEn}</span>
                <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                  {l.itemCode}
                </span>
              </Link>
              <span className="text-end">
                <span className="block text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(l.quantity, locale)}</span>
                <span className="block text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {money(l.credit)}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ConditionChip condition={l.condition} />
              <StockState posted={posted} condition={l.condition} />
            </div>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

/* ─────────────────────────── Side cards ─────────────────────────── */

function ImpactCard({ view }: { view: SalesReturnRecordView }) {
  const { locale } = useLocale();
  const { row, invoiceImpact } = view;
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.impact")}
      icon={<Wallet className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex flex-col gap-2 px-3.5 py-2"
    >
      {!invoiceImpact ? (
        <p className="py-4 text-[12.5px] font-medium text-[var(--am-text-secondary)]">{tsr(locale, "srh.d.impact.none")}</p>
      ) : (
        <>
          <dl className="divide-y divide-[var(--am-border-default)]">
            <DetailRow label={tsr(locale, "srh.d.impact.total")}>
              <span dir="ltr">{money(invoiceImpact.total)}</span>
            </DetailRow>
            <DetailRow label={tsr(locale, "srh.d.impact.returns")}>
              <span dir="ltr" className="text-[var(--am-danger-600)]">
                {invoiceImpact.returnsCredit > 0 ? "−" : ""}
                {money(invoiceImpact.returnsCredit)}
              </span>
            </DetailRow>
            <DetailRow label={tsr(locale, "srh.d.impact.collected")}>
              <span dir="ltr" className="text-[var(--am-success-600)]">
                {invoiceImpact.collected > 0 ? "−" : ""}
                {money(invoiceImpact.collected)}
              </span>
            </DetailRow>
            <DetailRow label={tsr(locale, "srh.d.impact.outstanding")}>
              <span dir="ltr" className="text-[14px] font-extrabold">
                {money(invoiceImpact.outstanding)}
              </span>
            </DetailRow>
            {invoiceImpact.surplus > 0 ? (
              <DetailRow label={tsr(locale, "srh.d.impact.surplus")}>
                <span dir="ltr" className="text-[var(--am-blue-700)]">
                  {money(invoiceImpact.surplus)}
                </span>
              </DetailRow>
            ) : null}
          </dl>
          {row.record.status === "draft" ? (
            <p className="rounded-[8px] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-2.5 py-2 text-[11.5px] font-semibold text-[var(--am-text-primary)]">
              {tsrf(locale, "srh.d.impact.pending", { v: money(row.credit) })}
            </p>
          ) : (
            <p className="text-[11px] text-[var(--am-text-muted)]">{tsr(locale, "srh.d.impactNote")}</p>
          )}
        </>
      )}
    </DashboardCard>
  );
}

function MovementsCard({ view }: { view: SalesReturnRecordView }) {
  const { locale } = useLocale();
  const items = useItems();
  const byId = new Map(items.map((i) => [i.id, i] as const));
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.movements")}
      icon={<PackageCheck className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
    >
      {view.movements.length === 0 ? (
        <EmptyState icon={PackageCheck} label={tsr(locale, "srh.d.movementsEmpty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {view.movements.map((m) => {
            const it = byId.get(m.itemId);
            return (
              <li key={m.id}>
                <Link href={stockMovementDetailsHref(m.id)} className="am-focus-ring flex items-center gap-2.5 px-3.5 py-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]">
                    <PackageCheck className="size-3.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{it ? (locale === "ar" ? it.nameAr : it.nameEn) : m.itemId}</span>
                    <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {m.id}
                    </span>
                  </span>
                  <span className="text-end">
                    <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                      +{formatCount(m.qty, locale)}
                    </span>
                    <span className="block text-[10.5px] text-[var(--am-text-muted)]">{formatDateTime(m.createdAt, locale)}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function SiblingsCard({ view }: { view: SalesReturnRecordView }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.siblings")}
      icon={<Undo2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
    >
      {view.siblings.length === 0 ? (
        <EmptyState icon={Undo2} label={tsr(locale, "srh.d.siblingsEmpty")} />
      ) : (
        <table className="am-table w-full text-[12.5px]">
          <tbody>
            {view.siblings.map((s) => (
              <RecordTableRow key={s.id}>
                <td className="px-3.5 py-2.5">
                  <StretchedRecordLink href={salesReturnDetailsHref(s.id)} label={s.number}>
                    <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
                      {s.number}
                    </span>
                  </StretchedRecordLink>
                </td>
                <td className="px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{formatIsoDate(s.returnDate, locale)}</td>
                <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(s.lines.reduce((t, l) => t + l.quantity, 0), locale)}</td>
                <td className="px-3.5 py-2.5 text-end">
                  <ReturnStatusBadge status={s.status} />
                </td>
              </RecordTableRow>
            ))}
          </tbody>
        </table>
      )}
    </DashboardCard>
  );
}

function ActivityCard({ returnId }: { returnId: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => e.entityType === "sales-return" && e.entityId === returnId);
  return (
    <DashboardCard
      title={tsr(locale, "srh.d.activity")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={tsr(locale, "srh.d.activityEmpty")} />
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

/* ─────────────────────────── Record ─────────────────────────── */

function ReturnRecordInner({ returnId }: { returnId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const invoicesHydrated = useSalesInvoicesHydrated();
  const returns = useSalesReturns();
  const invoices = useSalesInvoices();
  const movements = useStockMovements();
  const customers = useCustomers();
  const receipts = useReceiptsPayments();
  const warehouses = useWarehouses();
  const ready = mounted && invoicesHydrated;
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [actionError, setActionError] = useState("");
  const savedToast = useRef(false);

  const record = ready ? getSalesReturnById(returnId) : undefined;
  const view = useMemo(
    () => (record ? buildSalesReturnRecordView(record, movements) : null),
    // Store snapshots: recompute on any linked write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [record, movements, returns, invoices, customers, receipts],
  );

  // Number-based links → canonical id URL.
  useEffect(() => {
    if (record && record.id !== returnId) router.replace(salesReturnDetailsHref(record.id));
  }, [record, returnId, router]);

  useEffect(() => {
    const saved = searchParams.get("saved");
    if (!record || savedToast.current || !saved) return;
    savedToast.current = true;
    toast.push(tsr(locale, saved === "updated" ? "srh.toast.updated" : "srh.toast.created"));
    router.replace(salesReturnDetailsHref(record.id), { scroll: false });
  }, [record, searchParams, toast, locale, router]);

  if (!ready) {
    return (
      <PageSurface fill={false} className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]" aria-hidden>
        <span className="sr-only">Loading</span>
      </PageSurface>
    );
  }

  if (!record || !view) {
    return (
      <PageSurface fill={false} className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Undo2 className="size-6" aria-hidden />
        </span>
        <h1 className="text-[16px] font-bold text-[var(--am-text-primary)]">{tsr(locale, "srh.d.notFound")}</h1>
        <p className="max-w-md text-[12.5px] text-[var(--am-text-secondary)]">{tsr(locale, "srh.d.notFoundBody")}</p>
        <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
          {returnId}
        </p>
        <Link href="/sales-returns" className="am-btn am-btn--primary am-focus-ring">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tsr(locale, "srh.d.back")}
        </Link>
      </PageSurface>
    );
  }

  const { row } = view;
  const isDraft = record.status === "draft";
  const posted = record.status === "posted";
  const money = (v: number) => formatMoneyExact(v, row.currency, locale);
  const wh = warehouses.find((w) => w.id === record.warehouseId);
  const overEligible = isDraft && row.lines.some((l) => l.quantity > l.eligible);
  const notRestocked = row.units - row.restockUnits;

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(record!.number);
      toast.push(tsr(locale, "srh.d.copied"));
    } catch {
      /* clipboard may be blocked — no-op */
    }
  }

  function runAction(kind: Exclude<Confirm, null>) {
    setActionError("");
    try {
      if (kind === "post") postSalesReturn(record!.id);
      else if (kind === "reject") rejectSalesReturn(record!.id);
      else cancelSalesReturn(record!.id);
      toast.push(tsr(locale, kind === "post" ? "srh.toast.posted" : kind === "reject" ? "srh.toast.rejected" : "srh.toast.cancelled"));
      setConfirm(null);
    } catch (err) {
      const code = err instanceof SalesReturnError ? err.code : err instanceof Error ? err.message : "generic";
      setActionError(salesReturnErrorMessage(locale, code));
    }
  }

  const tiles = [
    {
      id: "credit",
      icon: BadgeDollarSign,
      tone: posted ? ("red" as const) : ("orange" as const),
      label: tsr(locale, "srh.d.kpi.credit"),
      value: money(row.credit),
      footer: tsr(locale, posted ? "srh.d.kpi.creditPosted" : "srh.d.kpi.creditProjected"),
    },
    {
      id: "units",
      icon: Boxes,
      tone: "purple" as const,
      label: tsr(locale, "srh.d.kpi.units"),
      value: formatCount(row.units, locale),
      footer: tsrf(locale, "srh.d.kpi.lines", { n: formatCount(row.lines.length, locale) }),
    },
    {
      id: "restock",
      icon: PackageCheck,
      tone: "green" as const,
      label: tsr(locale, "srh.d.kpi.restock"),
      value: formatCount(row.restockUnits, locale),
      footer: tsrf(locale, "srh.d.kpi.restockFoot", { n: formatCount(notRestocked, locale) }),
    },
    {
      id: "invoice",
      icon: ReceiptText,
      tone: "blue" as const,
      label: tsr(locale, "srh.d.kpi.invoice"),
      value: row.invoice?.number ?? record.invoiceId,
      footer: row.invoice ? formatIsoDate(row.invoice.invoiceDate, locale) : "—",
      href: row.invoice ? salesInvoiceDetailsHref(row.invoice.id, { tab: "returns" }) : undefined,
    },
  ];

  const confirmCopy =
    confirm === "post"
      ? { title: tsr(locale, "srh.d.confirm.postTitle"), body: tsrf(locale, "srh.d.confirm.postBody", { units: formatCount(row.restockUnits, locale), credit: money(row.credit) }), cta: tsr(locale, "srh.d.post") }
      : confirm === "reject"
        ? { title: tsr(locale, "srh.d.confirm.rejectTitle"), body: tsr(locale, "srh.d.confirm.rejectBody"), cta: tsr(locale, "srh.d.reject") }
        : { title: tsr(locale, "srh.d.confirm.cancelTitle"), body: tsr(locale, "srh.d.confirm.cancelBody"), cta: tsr(locale, "srh.d.cancel") };

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/sales-returns" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tsr(locale, "srh.d.back")}
            </Link>
          }
          title={record.number}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-white">{locale === "ar" ? row.customerNameAr : row.customerNameEn}</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                  posted ? "bg-emerald-400/20 text-emerald-100" : isDraft ? "bg-amber-400/25 text-amber-100" : "bg-red-400/25 text-red-100",
                )}
              >
                <span className={cn("size-1.5 rounded-full", posted ? "bg-emerald-300" : isDraft ? "bg-amber-300" : "bg-red-300")} aria-hidden />
                {tsr(locale, `srh.status.${record.status}`)}
              </span>
              <span className="text-white/80">{formatIsoDate(record.returnDate, locale)}</span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
              <Undo2 className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <span className="rounded-[8px] bg-white p-0.5 shadow-[var(--am-shadow-sm)]">
                <DocumentExportMenu compact align="end" getModel={() => buildSalesReturnDocument(record, locale)} />
              </span>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={copyNumber} aria-label={tsr(locale, "srh.d.copy")}>
                <Copy className="size-3.5" aria-hidden />
                <span className="hidden lg:inline">{tsr(locale, "srh.d.copy")}</span>
              </button>
              {isDraft ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditing(true)} aria-label={tsr(locale, "srh.d.edit")}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsr(locale, "srh.d.edit")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("reject")} aria-label={tsr(locale, "srh.d.reject")}>
                    <X className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsr(locale, "srh.d.reject")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("cancel")} aria-label={tsr(locale, "srh.d.cancel")}>
                    <Ban className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsr(locale, "srh.d.cancel")}</span>
                  </button>
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("post")} disabled={overEligible}>
                    <Check className="size-4" aria-hidden />
                    <span className="hidden sm:inline">{tsr(locale, "srh.d.post")}</span>
                  </button>
                </>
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

      {overEligible ? (
        <p
          role="status"
          className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
          {tsr(locale, "srh.d.eligibilityChanged")}
        </p>
      ) : posted ? (
        <p className="relative z-[1] flex items-center gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[12px] font-medium text-[var(--am-text-secondary)]">
          <Lock className="size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
          {tsr(locale, "srh.d.lockedPosted")}
        </p>
      ) : null}

      <div className="relative z-[1]">
        <ProgressCard view={view} />
      </div>

      <div className="am-ptr-mid-grid relative z-[1] [&_>_*]:min-h-0">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tsr(locale, "srh.d.details")}
            icon={<FileText className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="px-3.5 py-1.5"
          >
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tsr(locale, "srh.d.number")}>
                <span className="font-mono" dir="ltr">
                  {record.number}
                </span>
              </DetailRow>
              <DetailRow label={tsr(locale, "srh.d.date")}>{formatIsoDate(record.returnDate, locale)}</DetailRow>
              <DetailRow label={tsr(locale, "srh.d.warehouse")}>
                {wh ? (
                  <Link href={warehouseDetailsHref(wh.id)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                    {warehouseName(wh, locale)} · <span dir="ltr">{wh.code}</span>
                  </Link>
                ) : (
                  record.warehouseId || "—"
                )}
              </DetailRow>
              <DetailRow label={tsr(locale, "srh.d.reason")}>{record.reason || "—"}</DetailRow>
              {record.notes ? <DetailRow label={tsr(locale, "srh.d.notes")}>{record.notes}</DetailRow> : null}
              <DetailRow label={tsr(locale, "srh.d.createdAt")}>{formatDateTime(record.createdAt, locale)}</DetailRow>
              {record.stockPostedAt ? <DetailRow label={tsr(locale, "srh.d.postedAt")}>{formatDateTime(record.stockPostedAt, locale)}</DetailRow> : null}
              <DetailRow label={tsr(locale, "srh.d.updatedAt")}>{formatDateTime(record.updatedAt, locale)}</DetailRow>
            </dl>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tsr(locale, "srh.d.customer")}
            icon={<UserRound className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex flex-col gap-3 px-3.5 py-3"
          >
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
              {row.customerId ? (
                <Link href={customerDetailsHref(row.customerId, { tab: "returns" })} className="am-focus-ring shrink-0 rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
                  {tsr(locale, "srh.d.openCustomer")}
                </Link>
              ) : null}
            </div>
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tsr(locale, "srh.d.invoiceNo")}>
                {row.invoice ? (
                  <Link href={salesInvoiceDetailsHref(row.invoice.id)} className="am-focus-ring rounded font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {row.invoice.number}
                  </Link>
                ) : (
                  record.invoiceId
                )}
              </DetailRow>
              {row.invoice ? (
                <>
                  <DetailRow label={tsr(locale, "srh.d.invoiceDate")}>{formatIsoDate(row.invoice.invoiceDate, locale)}</DetailRow>
                  <DetailRow label={tsr(locale, "srh.d.payment")}>{tsih(locale, `sih.pay.${row.invoice.paymentMethod}`)}</DetailRow>
                </>
              ) : null}
            </dl>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ImpactCard view={view} />
        </div>
      </div>

      <div className="relative z-[1]">
        <LinesCard view={view} />
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <MovementsCard view={view} />
        </div>
        <div className="min-h-0 min-w-0">
          <SiblingsCard view={view} />
        </div>
      </div>

      <div className="relative z-[1]">
        <ActivityCard returnId={record.id} />
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tsr(locale, "srh.honesty")}
      </p>

      <ReturnFormDialog
        open={editing}
        record={record}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          toast.push(tsr(locale, "srh.toast.updated"));
        }}
      />

      <ModalDialog
        open={confirm !== null}
        onClose={() => {
          setConfirm(null);
          setActionError("");
        }}
        title={confirmCopy.title}
        size="md"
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
              {tsr(locale, "srh.d.confirm.keep")}
            </button>
            <button
              type="button"
              className={cn("am-btn am-focus-ring", confirm === "post" ? "am-btn--primary" : "bg-[var(--am-danger-600)] text-white hover:brightness-95")}
              onClick={() => confirm && runAction(confirm)}
            >
              {confirm === "post" ? <Check className="size-4" aria-hidden /> : confirm === "reject" ? <X className="size-4" aria-hidden /> : <Ban className="size-4" aria-hidden />}
              {confirmCopy.cta}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-[var(--am-text-secondary)]">{confirmCopy.body}</p>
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

/** `/sales-returns/[id]` — sales return record page. */
export function ReturnRecordView({ returnId }: { returnId: string }) {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <ReturnRecordInner returnId={returnId} />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
