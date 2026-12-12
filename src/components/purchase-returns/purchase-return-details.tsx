"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Ban, CheckCircle2, CircleDot, FileText, History, ListChecks, Pencil, Send, Trash2, Undo2 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BannerBackLink, HUB_NUM, HUB_TD, HUB_TH, HUB_THEAD, HubEmpty, HubNotice } from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PurchaseReturnFormDialog } from "@/components/purchase-returns/purchase-return-form-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { purchaseReturnErrorMessage, tprt } from "@/i18n/purchase-returns";
import { cn } from "@/lib/cn";
import { formatDateTime, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import {
  deletePurchaseReturnDraft,
  getPurchaseReturnById,
  postPurchaseReturn,
  purchaseReturnStockShortfalls,
  purchaseReturnTotal,
  usePurchaseReturns,
  voidPurchaseReturn,
} from "@/lib/purchase-returns-store";
import { purchaseInvoiceDetailsHref, supplierDetailsHref } from "@/lib/record-routes";
import { createSubmitLock } from "@/lib/submit-lock";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN =
  "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";
const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
      <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[13px] font-bold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

function Details({ id }: { id: string }) {
  // Reads module stores (stock shortfalls) during render.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const mounted = useClientMounted();
  usePurchaseReturns();
  useWarehouseStock();
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();
  const lock = useRef(createSubmitLock());
  const [confirm, setConfirm] = useState<"void" | "delete" | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }

  const r = getPurchaseReturnById(id);
  if (!r) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={Undo2}
            message={tprt(locale, "prt.notFound")}
            action={
              <Link href="/purchase-returns" className="am-btn am-btn--primary am-focus-ring">
                {tprt(locale, "prt.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }

  const invoice = invoices.find((i) => i.id === r.invoiceId);
  const supplier = suppliers.find((s) => s.id === r.supplierId);
  const warehouse = warehouses.find((w) => w.id === r.warehouseId);
  const total = purchaseReturnTotal(r);
  const m = (x: number) => formatMoneyExact(x, r.currency, locale);
  const stockShort = r.status === "draft" && purchaseReturnStockShortfalls(r).length > 0;
  const landed = r.lines.some((l) => l.landedCostFlag);

  function run(action: () => void, okKey: "prt.posted" | "prt.voided" | "prt.deleted") {
    if (!lock.current.tryAcquire()) return;
    try {
      action();
      toast.push(tprt(locale, okKey), "success");
      if (okKey === "prt.deleted") router.push("/purchase-returns");
    } catch (err) {
      toast.push(purchaseReturnErrorMessage(locale, err), "error");
    } finally {
      lock.current.release();
      setConfirm(null);
    }
  }

  const timeline = [
    { id: "created", label: tprt(locale, "prt.d.created"), at: r.createdAt, tone: "text-[var(--am-blue-700)]", Icon: CircleDot },
    { id: "posted", label: tprt(locale, "prt.d.postedAt"), at: r.postedAt, tone: "text-[var(--am-success-600)]", Icon: CheckCircle2 },
    { id: "voided", label: tprt(locale, "prt.d.voidedAt"), at: r.voidedAt, tone: "text-[var(--am-danger-600)]", Icon: Ban },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col gap-3 overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />
        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={<BannerBackLink href="/purchase-returns" label={tprt(locale, "prt.back")} />}
            title={<span dir="ltr">{r.number}</span>}
            subtitle={
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{supplier ? (locale === "ar" ? supplier.nameAr : supplier.nameEn) : "—"}</span>
                <span aria-hidden>·</span>
                <span dir="ltr">{formatIsoDate(r.returnDate, locale)}</span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <Undo2 className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <StatusBadge tone={STATUS_TONE[r.status]} label={tprt(locale, `prt.status.${r.status}`)} />
                {r.status === "draft" ? (
                  <>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")} aria-label={tprt(locale, "prt.d.delete")}>
                      <Trash2 className="size-4" aria-hidden />
                      <span className="hidden sm:inline">{tprt(locale, "prt.d.delete")}</span>
                    </button>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                      <Pencil className="size-4" aria-hidden />
                      {tprt(locale, "prt.d.edit")}
                    </button>
                    <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => run(() => postPurchaseReturn(r.id), "prt.posted")} disabled={stockShort}>
                      <Send className="size-4" aria-hidden />
                      {tprt(locale, "prt.d.post")}
                    </button>
                  </>
                ) : null}
                {r.status === "posted" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("void")}>
                    <Ban className="size-4" aria-hidden />
                    {tprt(locale, "prt.d.void")}
                  </button>
                ) : null}
              </>
            }
          />
        </div>

        {stockShort ? <HubNotice>{tprt(locale, "prt.d.stockShort")}</HubNotice> : null}
        {landed ? <HubNotice tone="info">{tprt(locale, "prt.d.landedNote")}</HubNotice> : null}

        <div className="relative z-[1] grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <DashboardCard
            title={tprt(locale, "prt.d.details")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
          >
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tprt(locale, "prt.col.supplier")}>
                {supplier ? (
                  <Link href={supplierDetailsHref(supplier.id)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                    {locale === "ar" ? supplier.nameAr : supplier.nameEn}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={tprt(locale, "prt.col.invoice")}>
                {invoice ? (
                  <Link href={purchaseInvoiceDetailsHref(invoice.id)} className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
                    {invoice.number}
                  </Link>
                ) : (
                  "—"
                )}
              </Row>
              <Row label={tprt(locale, "prt.col.warehouse")}>{warehouse ? (locale === "ar" ? warehouse.nameAr : warehouse.nameEn) : "—"}</Row>
              <Row label={tprt(locale, "prt.col.date")}>
                <span dir="ltr">{formatIsoDate(r.returnDate, locale)}</span>
              </Row>
              <Row label={tprt(locale, "prt.d.credit")}>
                <span dir="ltr" className={cn("tabular-nums", r.status === "void" && "line-through opacity-60")}>
                  {m(total)}
                </span>
              </Row>
              <Row label={`${tprt(locale, "prt.d.appliedInvoice")} / ${tprt(locale, "prt.d.supplierCredit")}`}>
                {r.status === "draft" ? (
                  <span className="font-medium text-[var(--am-text-secondary)]">{tprt(locale, "prt.d.pendingCredit")}</span>
                ) : (
                  <span dir="ltr" className="tabular-nums">
                    {m(r.appliedToInvoice)} / {m(Math.max(0, r.creditAmount - r.appliedToInvoice))}
                  </span>
                )}
              </Row>
              {r.reason ? <Row label={tprt(locale, "prt.form.reason")}>{r.reason}</Row> : null}
              {r.notes ? <Row label={tprt(locale, "prt.form.notes")}>{r.notes}</Row> : null}
            </dl>
          </DashboardCard>

          <DashboardCard
            title={tprt(locale, "prt.d.timeline")}
            icon={<History className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          >
            <ol className="flex flex-col gap-3">
              {timeline.map(({ id: tid, label, at, tone, Icon }) => (
                <li key={tid} className={cn("flex items-start gap-2.5", !at && "opacity-45")}>
                  <Icon className={cn("mt-0.5 size-[18px] shrink-0", tone)} aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{label}</p>
                    <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                      {at ? formatDateTime(at, locale) : "—"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </DashboardCard>
        </div>

        <div className="relative z-[1]">
          <DashboardCard
            title={tprt(locale, "prt.d.lines")}
            icon={<ListChecks className="size-3.5" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tprt(locale, "prt.form.item")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.qty")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.unitCost")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.form.lineTotal")}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.lines.map((l) => (
                    <tr key={l.id} className="border-t border-[var(--am-border-default)]">
                      <td className={HUB_TD}>
                        <p className="font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? l.descriptionAr || l.descriptionEn : l.descriptionEn}</p>
                        <p className="text-[11px] text-[var(--am-text-muted)]">
                          <span className="font-mono" dir="ltr">
                            {l.itemCode}
                          </span>
                          {l.landedCostFlag ? <span className="ms-2 text-[var(--am-warning-600)]">· {tprt(locale, "prt.form.landed")}</span> : null}
                        </p>
                      </td>
                      <td className={HUB_NUM}>{l.quantity}</td>
                      <td className={HUB_NUM} dir="ltr">
                        {m(l.unitCost)}
                      </td>
                      <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                        {m(l.quantity * l.unitCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </div>
      </div>

      <ModalDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="md"
        title={tprt(locale, confirm === "delete" ? "prt.d.deleteTitle" : "prt.d.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {tprt(locale, "prt.cancel")}
            </button>
            <button
              type="button"
              className={DANGER_BTN}
              onClick={() => (confirm === "delete" ? run(() => deletePurchaseReturnDraft(r.id), "prt.deleted") : run(() => voidPurchaseReturn(r.id), "prt.voided"))}
            >
              {tprt(locale, confirm === "delete" ? "prt.d.delete" : "prt.d.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="font-bold text-[var(--am-text-primary)]" dir="ltr">
            {r.number} · {m(total)}
          </p>
          <p className="leading-relaxed text-[var(--am-text-secondary)]">{tprt(locale, confirm === "delete" ? "prt.d.deleteBody" : "prt.d.voidBody")}</p>
        </div>
      </ModalDialog>

      <PurchaseReturnFormDialog open={editOpen} onClose={() => setEditOpen(false)} editing={r} />
    </PageFrame>
  );
}

export function PurchaseReturnDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
