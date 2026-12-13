"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { CheckCircle2, ClipboardList, History, PackageMinus, PackagePlus, Printer, XCircle } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BannerBackLink, FinanceBanner, FinanceHome, HUB_NUM, HUB_TD, HUB_TH, HUB_THEAD, HUB_TFOOT_ROW, HubEmpty } from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { permitHtml, permitUserName, warehouseLabel } from "@/components/stock-permits/permit-print";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { stockPermitErrorMessage, tspm } from "@/i18n/stock-permits";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useWarehouseStock } from "@/lib/inventory-stock-store";
import { printHtml } from "@/lib/pos-print";
import { itemDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import {
  getStockPermitById,
  stockPermitTotalQty,
  stockPermitVoidShortLines,
  useStockPermits,
  voidStockPermit,
} from "@/lib/stock-permits-store";
import { createSubmitLock } from "@/lib/submit-lock";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN = "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2", className)}>
      <dt className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[13px] font-bold text-[var(--am-text-primary)]">{children}</dd>
    </div>
  );
}

function Details({ id }: { id: string }) {
  // Reads module stores during render — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  useStockPermits();
  useWarehouseStock();
  const lock = useRef(createSubmitLock());
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }
  const p = getStockPermitById(id);
  if (!p) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={ClipboardList}
            message={tspm(locale, "spm.notFound")}
            action={
              <Link href="/stock-permits" className="am-btn am-btn--primary am-focus-ring">
                {tspm(locale, "spm.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }
  const issue = p.type === "issue";
  const short = stockPermitVoidShortLines(p);
  const Icon = issue ? PackageMinus : PackagePlus;
  const name = (l: (typeof p.lines)[number]) => (locale === "ar" ? l.nameAr || l.nameEn : l.nameEn || l.nameAr);

  function doVoid() {
    if (!p || !lock.current.tryAcquire()) return;
    try {
      voidStockPermit(p.id);
      toast.push(tspm(locale, "spm.d.voided"), "success");
      setConfirming(false);
    } catch (e) {
      setError(stockPermitErrorMessage(locale, e));
    } finally {
      lock.current.release();
    }
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Icon}
          eyebrow={<BannerBackLink href="/stock-permits" label={tspm(locale, "spm.back")} />}
          title={<span dir="ltr">{p.number}</span>}
          subtitle={tspm(locale, issue ? "spm.type.issue" : "spm.type.receive")}
          actions={
            <>
              <StatusBadge tone={p.status === "posted" ? "approved" : "out"} label={tspm(locale, `spm.status.${p.status}`)} />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => printHtml(permitHtml(p, locale))}>
                <Printer className="size-4" aria-hidden />
                {tspm(locale, "spm.d.print")}
              </button>
              {p.status === "posted" ? (
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => {
                    setError(null);
                    setConfirming(true);
                  }}
                >
                  <XCircle className="size-4" aria-hidden />
                  {tspm(locale, "spm.d.void")}
                </button>
              ) : null}
            </>
          }
        />
      </div>
      <div className="relative z-[1] mt-3 grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <DashboardCard title={tspm(locale, "spm.d.details")} icon={<Icon className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3">
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Row label={tspm(locale, "spm.f.warehouse")}>
                <Link href={warehouseDetailsHref(p.warehouseId)} className="am-focus-ring text-[var(--am-blue-700)] hover:underline">
                  {warehouseLabel(p.warehouseId, locale)}
                </Link>
              </Row>
              <Row label={tspm(locale, "spm.f.date")}>
                <span dir="ltr">{formatIsoDate(p.documentDate, locale)}</span>
              </Row>
              <Row label={tspm(locale, issue ? "spm.f.partyIssue" : "spm.f.partyReceive")}>{p.party || "—"}</Row>
              <Row label={tspm(locale, "spm.f.reference")}>
                <span dir="auto">{p.reference || "—"}</span>
              </Row>
              {p.notes ? (
                <Row label={tspm(locale, "spm.f.notes")} className="sm:col-span-2">
                  <span className="whitespace-pre-wrap font-medium">{p.notes}</span>
                </Row>
              ) : null}
            </dl>
          </DashboardCard>
          <DashboardCard title={tspm(locale, "spm.d.lines")} icon={<ClipboardList className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-0">
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={cn(HUB_TH, "w-10")}>#</th>
                    <th className={HUB_TH}>{tspm(locale, "spm.f.item")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tspm(locale, "spm.f.qty")}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.lines.map((l, i) => (
                    <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                      <td className={cn(HUB_TD, "tabular-nums text-[var(--am-text-muted)]")}>{formatCount(i + 1, locale)}</td>
                      <td className={HUB_TD}>
                        <Link href={itemDetailsHref(l.itemCode || l.itemId)} className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline">
                          {name(l)}
                        </Link>
                        <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                          {l.itemCode}
                        </span>
                      </td>
                      <td className={cn(HUB_NUM, "font-bold", issue ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                        {issue ? "−" : "+"}
                        {formatCount(l.qty, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={HUB_TFOOT_ROW}>
                    <td className={HUB_TD} colSpan={2}>
                      {tspm(locale, "spm.p.total")}
                    </td>
                    <td className={HUB_NUM} dir="ltr">
                      {formatCount(stockPermitTotalQty(p), locale)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </DashboardCard>
        </div>
        <DashboardCard title={tspm(locale, "spm.d.timeline")} icon={<History className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="p-3">
          <ol className="flex flex-col gap-3">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-[18px] shrink-0 text-[var(--am-success-600)]" aria-hidden />
              <div>
                <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tspm(locale, "spm.d.posted")}</p>
                <p className="text-[11.5px] text-[var(--am-text-muted)]">
                  {permitUserName(p, locale)} · <span dir="ltr">{formatDateTime(p.postedAt, locale)}</span>
                </p>
              </div>
            </li>
            {p.voidedAt ? (
              <li className="flex items-start gap-2.5">
                <XCircle className="mt-0.5 size-[18px] shrink-0 text-[var(--am-danger-600)]" aria-hidden />
                <div>
                  <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tspm(locale, "spm.d.voidedAt")}</p>
                  <p className="text-[11.5px] text-[var(--am-text-muted)]" dir="ltr">
                    {formatDateTime(p.voidedAt, locale)}
                  </p>
                </div>
              </li>
            ) : null}
          </ol>
        </DashboardCard>
      </div>
      <ModalDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        size="md"
        title={tspm(locale, "spm.d.voidTitle")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirming(false)}>
              {tspm(locale, "spm.f.cancel")}
            </button>
            <button type="button" className={DANGER_BTN} onClick={doVoid} disabled={short.length > 0}>
              {tspm(locale, "spm.d.void")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px]">
          <p className="text-[var(--am-text-secondary)]">{tspm(locale, "spm.d.voidConfirm")}</p>
          {short.length > 0 ? (
            <p className="font-semibold text-[var(--am-danger-600)]">
              {tspm(locale, "spm.d.voidShort")} {short.map(name).join("، ")}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="font-semibold text-[var(--am-danger-600)]">
              {error}
            </p>
          ) : null}
        </div>
      </ModalDialog>
    </FinanceHome>
  );
}

export function StockPermitDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
