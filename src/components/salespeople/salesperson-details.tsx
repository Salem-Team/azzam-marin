"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BarChart3, FileText, Pencil, PercentCircle, Trash2, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { BannerBackLink, FinanceBanner, FinanceHome, HUB_NUM, HUB_TD, HUB_TH, HUB_THEAD, HubEmpty } from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SalespersonFormDialog } from "@/components/salespeople/salesperson-dialogs";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { salespersonErrorMessage, tsp } from "@/i18n/salespeople";
import { tsih } from "@/i18n/sales-invoices-hub";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { formatCount, formatIsoDate, formatMoneyExact } from "@/lib/format";
import { profitReportsHref } from "@/lib/profit-reports-hub";
import { useQuotations } from "@/lib/quotations-store";
import { salesInvoiceDetailsHref, salesReportsHref } from "@/lib/record-routes";
import { salesInvoiceTotal, useSalesInvoices } from "@/lib/sales-invoices-store";
import { deleteSalesperson, getSalespersonById, salespersonName, useJobTitles, useSalespeople } from "@/lib/salespeople-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const DANGER_BTN = "am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:bg-[color-mix(in_srgb,var(--am-danger-600)_88%,black)]";
const STATUS_TONE = { draft: "pending", posted: "approved", cancelled: "out" } as const;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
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
  const router = useRouter();
  const mounted = useClientMounted();
  useSalespeople();
  const titles = useJobTitles();
  const invoices = useSalesInvoices();
  const quotations = useQuotations();
  const customers = useCustomers();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }
  const p = getSalespersonById(id);
  if (!p) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={Users}
            message={tsp(locale, "sp.notFound")}
            action={
              <Link href="/salespeople" className="am-btn am-btn--primary am-focus-ring">
                {tsp(locale, "sp.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }
  const title = p.jobTitleId ? titles.find((t) => t.id === p.jobTitleId) : undefined;
  const mine = invoices.filter((i) => i.salespersonId === p.id).sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.number.localeCompare(a.number));
  const myQuotes = quotations.filter((q) => q.salespersonId === p.id);
  const used = mine.length + myQuotes.length;
  const posted = mine.filter((i) => i.status === "posted");
  const totals = { USD: 0, EGP: 0 };
  for (const i of posted) totals[i.currency] += salesInvoiceTotal(i);
  const customerName = (cid: string) => {
    const c = customers.find((x) => x.id === cid);
    return c ? (locale === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr) : cid;
  };

  function remove() {
    if (!p) return;
    try {
      deleteSalesperson(p.id);
      toast.push(tsp(locale, "sp.deleted"), "success");
      router.push("/salespeople");
    } catch (e) {
      toast.push(salespersonErrorMessage(locale, e), "error");
      setConfirmDelete(false);
    }
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={UserRound}
          eyebrow={<BannerBackLink href="/salespeople" label={tsp(locale, "sp.back")} />}
          title={salespersonName(p, locale)}
          subtitle={
            <span>
              <span dir="ltr">{p.code}</span>
              {title ? ` · ${locale === "ar" ? title.nameAr || title.nameEn : title.nameEn || title.nameAr}` : ""}
            </span>
          }
          actions={
            <>
              <StatusBadge tone={p.status === "active" ? "approved" : "inventory"} label={tsp(locale, `sp.status.${p.status}`)} />
              <Link href={salesReportsHref({ salespersonId: p.id })} className={BANNER_GHOST_BUTTON_CLASS}>
                <BarChart3 className="size-4" aria-hidden />
                {tsp(locale, "sp.d.openReport")}
              </Link>
              <Link href={profitReportsHref({ salespersonId: p.id })} className={BANNER_GHOST_BUTTON_CLASS}>
                <PercentCircle className="size-4" aria-hidden />
                {tsp(locale, "sp.d.openProfit")}
              </Link>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditing(true)}>
                <Pencil className="size-4" aria-hidden />
                {tsp(locale, "sp.edit")}
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden />
                {tsp(locale, "sp.delete")}
              </button>
            </>
          }
        />
      </div>
      <div className="relative z-[1] mt-3 grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <DashboardCard title={tsp(locale, "sp.d.details")} icon={<UserRound className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3">
          <dl className="grid grid-cols-1 gap-2">
            <Row label={tsp(locale, "sp.f.nameAr")}>{p.nameAr || "—"}</Row>
            <Row label={tsp(locale, "sp.f.nameEn")}>
              <span dir="ltr">{p.nameEn || "—"}</span>
            </Row>
            <Row label={tsp(locale, "sp.f.phone")}>
              <span dir="ltr">{p.phone || "—"}</span>
            </Row>
            <Row label={tsp(locale, "sp.d.invoices")}>
              {formatCount(posted.length, locale)}
              {totals.USD > 0 ? <span className="ms-2 tabular-nums" dir="ltr">{formatMoneyExact(totals.USD, "USD", locale)}</span> : null}
              {totals.EGP > 0 ? <span className="ms-2 tabular-nums" dir="ltr">{formatMoneyExact(totals.EGP, "EGP", locale)}</span> : null}
            </Row>
            <Row label={tsp(locale, "sp.d.quotations")}>{formatCount(myQuotes.length, locale)}</Row>
            {p.notes ? <Row label={tsp(locale, "sp.f.notes")}>{p.notes}</Row> : null}
          </dl>
        </DashboardCard>
        <DashboardCard title={tsp(locale, "sp.d.invoices")} icon={<FileText className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
          {mine.length === 0 ? (
            <HubEmpty icon={FileText} message={tsp(locale, "sp.d.noInvoices")} />
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead className={HUB_THEAD}>
                  <tr>
                    <th className={HUB_TH}>{tsp(locale, "sp.d.col.number")}</th>
                    <th className={HUB_TH}>{tsp(locale, "sp.d.col.date")}</th>
                    <th className={HUB_TH}>{tsp(locale, "sp.d.col.customer")}</th>
                    <th className={cn(HUB_TH, "text-end")}>{tsp(locale, "sp.d.col.total")}</th>
                    <th className={HUB_TH}>{tsp(locale, "sp.d.col.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.slice(0, 100).map((i) => (
                    <RecordTableRow key={i.id}>
                      <td className={HUB_TD}>
                        <StretchedRecordLink href={salesInvoiceDetailsHref(i.id)} label={i.number} className="font-mono font-bold text-[var(--am-blue-700)]">
                          <span dir="ltr">{i.number}</span>
                        </StretchedRecordLink>
                      </td>
                      <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                        {formatIsoDate(i.invoiceDate, locale)}
                      </td>
                      <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{customerName(i.customerId)}</td>
                      <td className={cn(HUB_NUM, "font-bold")} dir="ltr">
                        {formatMoneyExact(salesInvoiceTotal(i), i.currency, locale)}
                      </td>
                      <td className={HUB_TD}>
                        <StatusBadge tone={STATUS_TONE[i.status]} label={tsih(locale, `sih.status.${i.status}` as Parameters<typeof tsih>[1])} />
                      </td>
                    </RecordTableRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashboardCard>
      </div>
      <SalespersonFormDialog open={editing} editing={p} onClose={() => setEditing(false)} />
      <ModalDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        size="md"
        title={tsp(locale, "sp.delete")}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirmDelete(false)}>
              {tsp(locale, "sp.cancel")}
            </button>
            <button type="button" className={DANGER_BTN} onClick={remove} disabled={used > 0}>
              {tsp(locale, "sp.delete")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {used > 0 ? tsp(locale, "sp.d.inUse", { n: formatCount(used, locale) }) : tsp(locale, "sp.d.deleteConfirm")}
        </p>
      </ModalDialog>
    </FinanceHome>
  );
}

export function SalespersonDetails({ id }: { id: string }) {
  return (
    <ToastProvider>
      <Details id={id} />
    </ToastProvider>
  );
}
