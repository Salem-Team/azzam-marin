"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Boxes,
  CalendarClock,
  CircleAlert,
  CircleDollarSign,
  Copy,
  FileText,
  History,
  Layers,
  PackageCheck,
  PencilLine,
  ReceiptText,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Undo2,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { GoodsReceiptFormDialog } from "@/components/goods-receipts/goods-receipt-form-dialog";
import { money, ReceiptStatusBadge, ReceiveProgress, SourceChip, sourceHref, whLabel, type WhMap } from "@/components/goods-receipts/goods-receipts-shared";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, ItemThumb, kindLabel, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tgr } from "@/i18n/goods-receipts-hub";
import { buildGoodsReceiptDocument } from "@/lib/build-document-models";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { GoodsReceiptError, goodsReceiptReversalBlocker, reverseGoodsReceipt, useGoodsReceipts, type GoodsReceiptRecord } from "@/lib/goods-receipts-store";
import { useStockMovements } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { outstandingQty, usePurchaseOrders, usePurchaseOrdersHydrated } from "@/lib/purchase-orders-store";
import { buildHubLookups, buildReceiptDocument, isReceivableOrder, type ReceiptDocument } from "@/lib/purchasing/goods-receipts-hub";
import {
  goodsReceiptDetailsHref,
  itemDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseInvoicesHref,
  stockMovementDetailsHref,
  supplierDetailsHref,
  warehouseDetailsHref,
} from "@/lib/record-routes";
import { useSuppliers, useSuppliersHydrated } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { WAREHOUSE_KIND_ICON } from "@/lib/warehouses/warehouse-ui";
import { useLocale } from "@/providers/locale-provider";

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <dt className="shrink-0 text-[11.5px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[12.5px] font-semibold text-[var(--am-text-primary)] sm:text-end">{children}</dd>
    </div>
  );
}

function FlowNode({ icon: Icon, label, title, sub, href, linkLabel, tone }: { icon: typeof Truck; label: string; title: React.ReactNode; sub?: React.ReactNode; href?: string; linkLabel?: string; tone: "blue" | "green" | "navy" }) {
  const toneClass =
    tone === "green"
      ? "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]"
      : tone === "navy"
        ? "bg-[color-mix(in_srgb,var(--am-navy-800,#062b57)_10%,var(--am-surface-raised))] text-[var(--am-navy-800,#062b57)]"
        : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{label}</p>
      <div className="flex items-start gap-2.5">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]", toneClass)} aria-hidden>
          <Icon className="size-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{title}</div>
          {/* FE-18: the sub line carries a date, so it wraps instead of truncating. */}
          {sub ? <div className="text-pretty break-words text-[11px] leading-snug text-[var(--am-text-muted)]">{sub}</div> : null}
        </div>
      </div>
      {href && linkLabel ? (
        <Link href={href} className="am-focus-ring mt-auto w-fit rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function FlowArrow() {
  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center self-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
      <ArrowRight className="hidden size-4 rtl:rotate-180 md:block" />
      <ArrowDown className="size-4 md:hidden" />
    </span>
  );
}

function LinesCard({ doc }: { doc: ReceiptDocument }) {
  const { locale } = useLocale();
  const reversed = doc.status === "reversed";
  return (
    <DashboardCard
      title={tgr(locale, "grh.d.lines")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={<span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">{formatCount(doc.lines.length, locale)}</span>}
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[920px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={cn(TH, "w-10 text-center")}>#</th>
              <th className={TH}>{tgr(locale, "grh.d.item")}</th>
              <th className={cn(TH, "text-end")}>{tgr(locale, "grh.d.ordered")}</th>
              <th className={cn(TH, "text-end")}>{tgr(locale, "grh.d.accepted")}</th>
              <th className={cn(TH, "text-end")}>{tgr(locale, "grh.d.damaged")}</th>
              <th className={cn(TH, "text-end")}>{tgr(locale, "grh.d.unitCost")}</th>
              <th className={cn(TH, "text-end")}>{tgr(locale, "grh.d.lineValue")}</th>
              <th className={TH}>{tgr(locale, "grh.d.outstandingNow")}</th>
            </tr>
          </thead>
          <tbody>
            {doc.lines.map((l, i) => (
              <tr key={l.key} className="border-t border-[var(--am-border-default)] align-top">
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
                  {l.note ? <p className="mt-1 max-w-[22rem] text-[11px] font-medium italic text-[var(--am-text-secondary)]">“{l.note}”</p> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">{formatCount(l.orderedQty, locale)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end">
                  <span className={cn("font-extrabold tabular-nums", reversed ? "text-[var(--am-text-muted)] line-through" : "text-[var(--am-text-primary)]")}>{formatCount(l.quantity, locale)}</span> <span className="text-[11px] text-[var(--am-text-muted)]">{l.unit}</span>
                </td>
                <td className={cn("whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums", l.damagedQty > 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-muted)]")}>{l.damagedQty > 0 ? formatCount(l.damagedQty, locale) : "—"}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {money(l.unitCost, doc.currency, locale)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {money(l.value, doc.currency, locale)}
                </td>
                <td className="min-w-[9rem] px-3 py-2.5">
                  <ReceiveProgress ordered={l.orderedQty} received={l.receivedToDateQty} tone={l.outstandingQty <= 0 ? "green" : "blue"} />
                  <span className={cn("mt-1 block text-[11px] font-bold tabular-nums", l.outstandingQty > 0 ? "text-[var(--am-warning-600)]" : "text-[var(--am-success-600)]")}>
                    {l.outstandingQty > 0 ? formatCount(l.outstandingQty, locale) : tgr(locale, "grh.d.flow.complete")}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
              <td />
              <td className="px-3 py-2.5">{tgr(locale, "grh.table.total")}</td>
              <td />
              <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(doc.units, locale)}</td>
              <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-danger-600)]">{doc.damaged > 0 ? formatCount(doc.damaged, locale) : "—"}</td>
              <td />
              <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                {money(doc.value, doc.currency, locale)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {doc.lines.map((l) => (
          <li key={l.key} className="flex flex-col gap-2 px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <ItemThumb src={l.imageSrc} code={l.itemCode} size={36} />
              <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring min-w-0 flex-1 rounded">
                <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? l.nameAr : l.nameEn}</span>
                <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                  {l.itemCode}
                </span>
              </Link>
              <span className="text-end">
                <span className={cn("block text-[15px] font-extrabold tabular-nums", reversed ? "text-[var(--am-text-muted)] line-through" : "text-[var(--am-text-primary)]")}>{formatCount(l.quantity, locale)}</span>
                {l.damagedQty > 0 ? <span className="block text-[10.5px] font-bold text-[var(--am-danger-600)]">{tgr(locale, "grh.table.damaged", { n: formatCount(l.damagedQty, locale) })}</span> : null}
              </span>
            </div>
            <ReceiveProgress ordered={l.orderedQty} received={l.receivedToDateQty} tone={l.outstandingQty <= 0 ? "green" : "blue"} />
            <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--am-text-secondary)]">
              <span dir="ltr">
                {money(l.unitCost, doc.currency, locale)} → <b className="text-[var(--am-text-primary)]">{money(l.value, doc.currency, locale)}</b>
              </span>
              <span>
                {tgr(locale, "grh.d.outstandingNow")}: <b className="tabular-nums">{formatCount(l.outstandingQty, locale)}</b>
              </span>
            </div>
            {l.note ? <p className="text-[11px] italic text-[var(--am-text-secondary)]">“{l.note}”</p> : null}
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

function PostingsCard({ receipt }: { receipt: GoodsReceiptRecord }) {
  const { locale } = useLocale();
  const movements = useStockMovements();
  const items = useItems();
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const rows = movements.filter((m) => m.referenceId === receipt.id && (m.referenceType === "goods-receipt" || m.referenceType === "goods-receipt-reversal"));
  return (
    <DashboardCard title={tgr(locale, "grh.d.postings")} icon={<Layers className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={Layers} label={tgr(locale, "grh.d.postingsEmpty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((m) => {
            const item = itemById.get(m.itemId);
            const out = m.referenceType === "goods-receipt-reversal";
            return (
              <li key={m.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <span
                  className={cn(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-full",
                    out ? "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]" : "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
                  )}
                  aria-hidden
                >
                  {out ? <Undo2 className="size-3.5" /> : <PackageCheck className="size-3.5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn) : m.itemId}</span>
                  <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                    {tgr(locale, out ? "grh.d.posting.out" : "grh.d.posting.in")} · {formatDateTime(m.createdAt, locale)}
                  </span>
                </span>
                <span className={cn("text-[13px] font-extrabold tabular-nums", out ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                  {out ? "−" : "+"}
                  {formatCount(m.qty, locale)}
                </span>
                <Link href={stockMovementDetailsHref(m.id)} className="am-focus-ring hidden max-w-[9rem] truncate rounded font-mono text-[11px] font-semibold text-[var(--am-blue-700)] hover:underline sm:inline" dir="ltr" title={m.id}>
                  {m.id}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function RelatedCard({ receipt, docs }: { receipt: GoodsReceiptRecord; docs: ReceiptDocument[] }) {
  const { locale } = useLocale();
  const rows = docs.filter((d) => d.source.purchaseOrderId === receipt.purchaseOrderId && d.id !== receipt.id);
  return (
    <DashboardCard title={tgr(locale, "grh.d.related")} icon={<History className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={History} label={tgr(locale, "grh.d.relatedEmpty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.map((d) => (
            <li key={d.id}>
              <Link href={goodsReceiptDetailsHref(d.id)} className="am-focus-ring flex items-center gap-3 px-3.5 py-2.5 hover:bg-[color-mix(in_srgb,var(--am-blue-700)_4%,transparent)]">
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-[12.5px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                    {d.number}
                  </span>
                  <span className="block text-[11px] text-[var(--am-text-muted)]">{formatIsoDate(d.receiptDate, locale)}</span>
                </span>
                <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(d.units, locale)}</span>
                <ReceiptStatusBadge status={d.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function ActivityCard({ receiptId }: { receiptId: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => (e.entityType === "goods-receipt" || e.entityType === "goods_receipt") && e.entityId === receiptId);
  return (
    <DashboardCard title={tgr(locale, "grh.d.activity")} icon={<Activity className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex min-h-0 flex-col p-0">
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={tgr(locale, "grh.d.activityEmpty")} />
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

function ReverseDialog({ receipt, doc, whById, onClose, onDone }: { receipt: GoodsReceiptRecord; doc: ReceiptDocument; whById: WhMap; onClose: () => void; onDone: () => void }) {
  const { locale } = useLocale();
  const orders = usePurchaseOrders();
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const blocker = goodsReceiptReversalBlocker(receipt);
  const po = orders.find((o) => o.id === receipt.purchaseOrderId);
  const outAfter = (po?.lines.reduce((s, l) => s + outstandingQty(l), 0) ?? 0) + doc.units;
  const blockerMsg = blocker === "insufficient-stock" ? tgr(locale, "grh.rv.err.stock") : blocker === "inactive-warehouse" ? tgr(locale, "grh.rv.err.warehouse") : blocker === "reversed" ? tgr(locale, "grh.f.err.reversed") : "";

  function confirm() {
    setSubmitted(true);
    setError("");
    if (blocker || !reason.trim() || busy) return;
    setBusy(true);
    try {
      reverseGoodsReceipt(receipt.id, reason);
      onDone();
    } catch (err) {
      const code = err instanceof GoodsReceiptError ? err.code : "";
      setError(code === "insufficient-stock" ? tgr(locale, "grh.rv.err.stock") : code === "inactive-warehouse" ? tgr(locale, "grh.rv.err.warehouse") : tgr(locale, "grh.rv.err.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open
      onClose={onClose}
      onRequestClose={() => !busy}
      size="md"
      variant="brand"
      icon={<RotateCcw className="size-5" aria-hidden />}
      title={tgr(locale, "grh.rv.title", { n: receipt.number })}
      subtitle={tgr(locale, "grh.rv.subtitle")}
      bodyClassName="bg-[var(--am-surface-page)]"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose} disabled={busy}>
            {tgr(locale, "grh.f.cancel")}
          </button>
          <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95 disabled:opacity-50" onClick={confirm} disabled={busy || Boolean(blocker)}>
            <RotateCcw className="size-4" aria-hidden />
            {tgr(locale, "grh.rv.confirm")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        {blockerMsg || error ? (
          <p role="alert" className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-danger-600)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {blockerMsg || error}
          </p>
        ) : null}
        <section className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3.5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">{tgr(locale, "grh.rv.effect")}</p>
          <ul className="flex flex-col gap-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]">
            <li className="flex items-start gap-2">
              <Undo2 className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
              {tgr(locale, "grh.rv.effectStock", { units: formatCount(doc.units, locale), warehouse: whLabel(whById, receipt.warehouseId, locale) })}
            </li>
            <li className="flex items-start gap-2">
              <ReceiptText className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              {tgr(locale, "grh.rv.effectSource", { source: doc.source.number, n: formatCount(outAfter, locale) })}
            </li>
            <li className="flex items-start gap-2">
              <FileText className="mt-0.5 size-4 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
              {tgr(locale, "grh.rv.effectKeep")}
            </li>
          </ul>
        </section>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">
            {tgr(locale, "grh.rv.reason")}
            <span className="ms-0.5 text-[var(--am-danger-600)]">*</span>
          </span>
          <textarea
            rows={3}
            dir="auto"
            value={reason}
            maxLength={300}
            disabled={Boolean(blocker)}
            aria-invalid={(submitted && !reason.trim()) || undefined}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tgr(locale, "grh.rv.reasonPh")}
            className={cn(
              "am-focus-ring w-full resize-y rounded-[10px] border bg-[var(--am-surface-raised)] px-3 py-2.5 text-[13px] text-[var(--am-text-primary)] placeholder:text-[var(--am-text-muted)] disabled:opacity-60",
              submitted && !reason.trim() ? "border-[var(--am-danger-600)]" : "border-[var(--am-border-default)]",
            )}
          />
          {submitted && !reason.trim() ? (
            <span role="alert" className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--am-danger-600)]">
              <CircleAlert className="size-3.5" aria-hidden />
              {tgr(locale, "grh.rv.err.reason")}
            </span>
          ) : null}
        </label>
      </div>
    </ModalDialog>
  );
}

function GoodsReceiptRecordInner({ receiptId }: { receiptId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const poHydrated = usePurchaseOrdersHydrated();
  const supHydrated = useSuppliersHydrated();
  const ready = mounted && whHydrated && itemsHydrated && poHydrated && supHydrated;
  const warehouses = useWarehouses();
  const items = useItems();
  const suppliers = useSuppliers();
  const orders = usePurchaseOrders();
  const invoices = usePurchaseInvoices();
  const receipts = useGoodsReceipts();
  const postedToast = useRef(false);
  const [editOpen, setEditOpen] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);

  const receipt = receipts.find((r) => r.id === receiptId || r.number === receiptId);
  const lk = useMemo(() => buildHubLookups({ orders, invoices, suppliers, items }), [orders, invoices, suppliers, items]);
  const doc = receipt ? buildReceiptDocument(receipt, lk) : undefined;
  const allDocs = useMemo(() => receipts.map((r) => buildReceiptDocument(r, lk)), [receipts, lk]);
  const whById: WhMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);

  // Number links → canonical id URL.
  useEffect(() => {
    if (receipt && receipt.id !== receiptId) router.replace(goodsReceiptDetailsHref(receipt.id));
  }, [receipt, receiptId, router]);

  useEffect(() => {
    if (!receipt || postedToast.current || searchParams.get("posted") !== "1") return;
    postedToast.current = true;
    toast.push(tgr(locale, "grh.toast.posted"));
    router.replace(goodsReceiptDetailsHref(receipt.id), { scroll: false });
  }, [receipt, searchParams, toast, locale, router]);

  if (!ready) {
    return (
      <PageSurface fill={false} className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]" aria-hidden>
        <span className="sr-only">Loading</span>
      </PageSurface>
    );
  }

  if (!receipt || !doc) {
    return (
      <PageSurface fill={false} className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <PackageCheck className="size-6" aria-hidden />
        </span>
        <h1 className="text-[16px] font-bold text-[var(--am-text-primary)]">{tgr(locale, "grh.d.notFound")}</h1>
        <p className="max-w-md text-[12.5px] text-[var(--am-text-secondary)]">{tgr(locale, "grh.d.notFoundBody")}</p>
        <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
          {receiptId}
        </p>
        <Link href="/goods-receipts" className="am-btn am-btn--primary am-focus-ring">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tgr(locale, "grh.d.back")}
        </Link>
      </PageSurface>
    );
  }

  const reversed = receipt.status === "reversed";
  const po = lk.orderById.get(receipt.purchaseOrderId);
  const canReceiveMore = po ? isReceivableOrder(po, lk) : false;
  const poOrdered = po?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const poReceived = po?.lines.reduce((s, l) => s + Math.min(l.receivedQty, l.quantity), 0) ?? 0;
  const poOutstanding = po?.lines.reduce((s, l) => s + outstandingQty(l), 0) ?? 0;
  const wh = whById.get(receipt.warehouseId);
  const supplierName = locale === "ar" ? doc.supplierNameAr : doc.supplierNameEn;
  const invoiceHref = doc.source.kind === "invoice" ? purchaseInvoiceDetailsHref(doc.source.id) : purchaseInvoicesHref({ po: receipt.purchaseOrderId });

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(receipt!.number);
      toast.push(tgr(locale, "grh.toast.copied"));
    } catch {
      /* clipboard may be blocked — no-op */
    }
  }

  const tiles = [
    { id: "units", icon: Boxes, tone: "green" as const, label: tgr(locale, "grh.d.kpi.units"), value: formatCount(doc.units, locale), footer: wh ? `${wh.code} · ${whLabel(whById, wh.id, locale)}` : undefined },
    {
      id: "damaged",
      icon: doc.damaged > 0 ? ShieldAlert : ShieldCheck,
      tone: doc.damaged > 0 ? ("red" as const) : ("green" as const),
      label: tgr(locale, "grh.d.kpi.damaged"),
      value: formatCount(doc.damaged, locale),
      footer: tgr(locale, doc.damaged > 0 ? "grh.d.kpi.damagedBad" : "grh.d.kpi.damagedOk"),
    },
    { id: "value", icon: CircleDollarSign, tone: "blue" as const, label: tgr(locale, "grh.d.kpi.value"), value: money(doc.value, doc.currency, locale), footer: doc.currency },
    { id: "lines", icon: Layers, tone: "purple" as const, label: tgr(locale, "grh.d.kpi.lines"), value: formatCount(doc.lines.length, locale), footer: tgr(locale, "grh.d.kpi.linesFoot") },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/goods-receipts" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tgr(locale, "grh.d.back")}
            </Link>
          }
          title={<span dir="ltr">{receipt.number}</span>}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-white">{supplierName || "—"}</span>
              <span
                className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold", reversed ? "bg-red-400/25 text-red-100" : "bg-emerald-400/20 text-emerald-100")}
              >
                <span className={cn("size-1.5 rounded-full", reversed ? "bg-red-300" : "bg-emerald-300")} aria-hidden />
                {tgr(locale, reversed ? "grh.status.reversed" : "grh.status.posted")}
              </span>
              <span className="text-white/80">{formatIsoDate(receipt.receiptDate, locale)}</span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
              <PackageCheck className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={copyNumber} aria-label={tgr(locale, "grh.d.copy")}>
                <Copy className="size-3.5" aria-hidden />
                <span className="max-lg:sr-only">{tgr(locale, "grh.d.copy")}</span>
              </button>
              {!reversed ? (
                <>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)} aria-label={tgr(locale, "grh.d.edit")}>
                    <PencilLine className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tgr(locale, "grh.d.edit")}</span>
                  </button>
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setReverseOpen(true)} aria-label={tgr(locale, "grh.d.reverse")}>
                    <RotateCcw className="size-3.5" aria-hidden />
                    <span className="max-md:sr-only">{tgr(locale, "grh.d.reverse")}</span>
                  </button>
                </>
              ) : null}
              <Link href={invoiceHref} className={BANNER_GHOST_BUTTON_CLASS}>
                <ReceiptText className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tgr(locale, doc.source.kind === "invoice" ? "grh.d.openInvoice" : "grh.d.createInvoice")}</span>
              </Link>
              {canReceiveMore ? (
                <Link href={`/goods-receipts?po=${encodeURIComponent(receipt.purchaseOrderId)}`} className={BANNER_BUTTON_CLASS}>
                  <PackageCheck className="size-4" aria-hidden />
                  <span className="max-sm:sr-only">{tgr(locale, "grh.d.receiveMore")}</span>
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

      {reversed ? (
        <p
          role="status"
          className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
        >
          <RotateCcw className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
          <span>
            {tgr(locale, "grh.d.reversedNote")}
            {receipt.reversalReason ? <span className="text-[var(--am-text-secondary)]"> — {receipt.reversalReason}</span> : null}
          </span>
        </p>
      ) : null}

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard title={tgr(locale, "grh.d.flow")} icon={<Truck className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto min-h-0" bodyClassName="flex flex-col gap-3 p-3.5">
            <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-stretch">
              <FlowNode
                icon={doc.source.kind === "invoice" ? ReceiptText : FileText}
                tone="blue"
                label={tgr(locale, "grh.d.flow.source")}
                title={<SourceChip source={doc.source} />}
                sub={supplierName}
                href={sourceHref(doc.source)}
                linkLabel={tgr(locale, doc.source.kind === "invoice" ? "grh.d.openInvoice" : "grh.source.order")}
              />
              <FlowArrow />
              <FlowNode
                icon={PackageCheck}
                tone="green"
                label={tgr(locale, "grh.d.flow.receipt")}
                title={<span dir="ltr">{receipt.number}</span>}
                sub={`${formatCount(doc.units, locale)} · ${formatIsoDate(receipt.receiptDate, locale)}`}
              />
              <FlowArrow />
              <FlowNode
                icon={wh ? (WAREHOUSE_KIND_ICON[wh.kind] ?? Warehouse) : Warehouse}
                tone="navy"
                label={tgr(locale, "grh.d.flow.warehouse")}
                title={whLabel(whById, receipt.warehouseId, locale)}
                sub={wh ? `${wh.code} · ${kindLabel(locale, wh.kind)}` : undefined}
                href={wh ? warehouseDetailsHref(wh.id) : undefined}
                linkLabel={tgr(locale, "grh.d.openWarehouse")}
              />
            </div>
            {po ? (
              <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
                <div className="mb-2 flex items-center justify-between gap-2 text-[11.5px] font-bold">
                  <span className="text-[var(--am-text-secondary)]">{tgr(locale, "grh.d.flow.progress")}</span>
                  <span className={poOutstanding > 0 ? "text-[var(--am-warning-600)]" : "text-[var(--am-success-600)]"}>
                    {poOutstanding > 0 ? tgr(locale, "grh.d.flow.outstanding", { n: formatCount(poOutstanding, locale) }) : tgr(locale, "grh.d.flow.complete")}
                  </span>
                </div>
                <ReceiveProgress ordered={poOrdered} received={poReceived} tone={poOutstanding > 0 ? "blue" : "green"} className="h-2" />
                <p className="mt-1.5 text-[11px] font-semibold tabular-nums text-[var(--am-text-muted)]">{tgr(locale, "grh.pending.progress", { received: formatCount(poReceived, locale), ordered: formatCount(poOrdered, locale) })}</p>
              </div>
            ) : null}
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tgr(locale, "grh.d.details")}
            icon={<FileText className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="px-3.5 py-1.5"
            action={
              <div className="flex items-center gap-2">
                <ReceiptStatusBadge status={receipt.status} />
                <DocumentExportMenu compact getModel={() => buildGoodsReceiptDocument(receipt, locale)} />
              </div>
            }
          >
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tgr(locale, "grh.d.number")}>
                <span className="font-mono" dir="ltr">
                  {receipt.number}
                </span>
              </DetailRow>
              <DetailRow label={tgr(locale, "grh.table.supplier")}>
                {doc.supplierId ? (
                  <Link href={supplierDetailsHref(doc.supplierId)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                    {supplierName}
                  </Link>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label={tgr(locale, "grh.d.receiptDate")}>{formatIsoDate(receipt.receiptDate, locale)}</DetailRow>
              <DetailRow label={tgr(locale, "grh.d.postedAt")}>{formatDateTime(receipt.createdAt, locale)}</DetailRow>
              <DetailRow label={tgr(locale, "grh.d.receivedBy")}>{(locale === "ar" ? receipt.receivedByNameAr : receipt.receivedByNameEn) || "—"}</DetailRow>
              <DetailRow label={tgr(locale, "grh.d.deliveryNote")}>
                {receipt.deliveryNoteRef ? (
                  <span className="font-mono" dir="ltr">
                    {receipt.deliveryNoteRef}
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
              {doc.source.kind === "invoice" ? (
                <DetailRow label={tgr(locale, "grh.d.purchaseOrder")}>
                  <span className="font-mono text-[11.5px]" dir="ltr">
                    {doc.source.purchaseOrderNumber}
                  </span>
                </DetailRow>
              ) : null}
              <DetailRow label={tgr(locale, "grh.d.currency")}>{doc.currency}</DetailRow>
              <DetailRow label={tgr(locale, "grh.d.notes")}>
                <span className="whitespace-pre-wrap">{receipt.notes || "—"}</span>
              </DetailRow>
              {reversed ? (
                <>
                  <DetailRow label={tgr(locale, "grh.d.reversedAt")}>{receipt.reversedAt ? formatDateTime(receipt.reversedAt, locale) : "—"}</DetailRow>
                  <DetailRow label={tgr(locale, "grh.d.reversedBy")}>{(locale === "ar" ? receipt.reversedByNameAr : receipt.reversedByNameEn) || "—"}</DetailRow>
                  <DetailRow label={tgr(locale, "grh.d.reversalReason")}>{receipt.reversalReason || "—"}</DetailRow>
                </>
              ) : null}
            </dl>
          </DashboardCard>
        </div>
      </div>

      <div className="relative z-[1]">
        <LinesCard doc={doc} />
      </div>

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <PostingsCard receipt={receipt} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <RelatedCard receipt={receipt} docs={allDocs} />
        </div>
      </div>

      <div className="relative z-[1]">
        <ActivityCard receiptId={receipt.id} />
      </div>

      <p role="note" className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
        {tgr(locale, "grh.honesty")}
      </p>

      <GoodsReceiptFormDialog
        open={editOpen}
        mode={{ kind: "edit", receiptId: receipt.id }}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          toast.push(tgr(locale, "grh.toast.updated"));
        }}
      />
      {reverseOpen ? (
        <ReverseDialog
          receipt={receipt}
          doc={doc}
          whById={whById}
          onClose={() => setReverseOpen(false)}
          onDone={() => {
            setReverseOpen(false);
            toast.push(tgr(locale, "grh.toast.reversed"));
          }}
        />
      ) : null}
    </div>
  );
}

/** `/goods-receipts/[id]` — goods receipt record page. */
export function GoodsReceiptRecordView({ receiptId }: { receiptId: string }) {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <GoodsReceiptRecordInner receiptId={receiptId} />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
