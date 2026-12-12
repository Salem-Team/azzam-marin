"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Boxes, Download, FileClock, Plus, Receipt, Undo2, Upload, Wallet } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  CurrencySwitch,
  downloadCsv,
  FinanceKpiRow,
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
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PurchaseReturnFormDialog } from "@/components/purchase-returns/purchase-return-form-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tprt } from "@/i18n/purchase-returns";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { exportPurchaseReturnsCsv, purchaseReturnTotal, usePurchaseReturns } from "@/lib/purchase-returns-store";
import { purchaseReturnDetailsHref } from "@/lib/record-routes";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { PurchaseReturnStatus } from "@/types/purchase-return";

type StatusFilter = "all" | PurchaseReturnStatus;
const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function Inner() {
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const mounted = useClientMounted();
  const returns = usePurchaseReturns();
  const invoices = usePurchaseInvoices();
  const suppliers = useSuppliers();
  const warehouses = useWarehouses();

  const createFor = params.get("create");
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("last30"));
  const [currency, setCurrency] = useState<Currency>("USD");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const supplierName = (id: string) => {
    const s = suppliers.find((x) => x.id === id);
    return s ? (locale === "ar" ? s.nameAr : s.nameEn) : "—";
  };
  const invoiceNumber = (id: string) => invoices.find((i) => i.id === id)?.number ?? "—";
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr : w.nameEn) : "—";
  };

  const inPeriod = mounted ? returns.filter((r) => isoDateInRange(r.returnDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((r) => status === "all" || r.status === status)
    .filter((r) => !q || [r.number, supplierName(r.supplierId), invoiceNumber(r.invoiceId), r.reason].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => b.returnDate.localeCompare(a.returnDate) || b.number.localeCompare(a.number));

  const posted = inPeriod.filter((r) => r.status === "posted");
  const postedCur = posted.filter((r) => r.currency === currency);
  const value = postedCur.reduce((s, r) => s + purchaseReturnTotal(r), 0);
  const units = posted.reduce((s, r) => s + r.lines.reduce((u, l) => u + l.quantity, 0), 0);
  const drafts = inPeriod.filter((r) => r.status === "draft").length;

  const tiles: HubKpi[] = [
    { id: "value", icon: Wallet, tone: "orange", label: tprt(locale, "prt.kpi.value"), value: formatMoney(value, currency, locale), footer: tprt(locale, "prt.kpi.valueFoot"), valueTone: "neutral" },
    { id: "count", icon: Receipt, tone: "blue", label: tprt(locale, "prt.kpi.count"), value: formatCount(posted.length, locale), footer: tprt(locale, "prt.kpi.countFoot"), valueTone: "neutral" },
    { id: "units", icon: Boxes, tone: "purple", label: tprt(locale, "prt.kpi.units"), value: formatCount(units, locale), footer: tprt(locale, "prt.kpi.unitsFoot"), valueTone: "neutral" },
    { id: "drafts", icon: FileClock, tone: "orange", label: tprt(locale, "prt.kpi.drafts"), value: formatCount(drafts, locale), footer: tprt(locale, "prt.kpi.draftsFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    downloadCsv(exportPurchaseReturnsCsv(rows, { supplier: supplierName, invoice: invoiceNumber }), `purchase-returns-${todayIsoDate()}.csv`);
    toast.push(tprt(locale, "prt.exported"), "success");
  }

  function closeForm() {
    setFormOpen(false);
    if (createFor) router.replace("/purchase-returns");
  }

  const statusOptions: { id: StatusFilter; label: string }[] = [
    { id: "all", label: tprt(locale, "prt.all") },
    { id: "posted", label: tprt(locale, "prt.status.posted") },
    { id: "draft", label: tprt(locale, "prt.status.draft") },
    { id: "void", label: tprt(locale, "prt.status.void") },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col gap-3 overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />
        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            title={tprt(locale, "prt.title")}
            subtitle={tprt(locale, "prt.subtitle")}
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <Undo2 className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
                <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tprt(locale, "prt.import")}>
                  <Upload className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tprt(locale, "prt.import")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} aria-label={tprt(locale, "prt.export")}>
                  <Download className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tprt(locale, "prt.export")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{tprt(locale, "prt.add")}</span>
                </button>
              </>
            }
          />
          <FinanceKpiRow tiles={tiles} />
        </div>

        <div className="relative z-[1] flex min-w-0 flex-col gap-3">
          <DashboardCard
            title={tprt(locale, "prt.table.title")}
            icon={<Undo2 className="size-3.5" aria-hidden />}
            headerTone="plain"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Segmented value={status} onChange={setStatus} options={statusOptions} ariaLabel={tprt(locale, "prt.col.status")} size="sm" />
                <HubSearch value={query} onChange={setQuery} placeholder={tprt(locale, "prt.search")} />
              </div>
            }
          >
            {rows.length === 0 ? (
              <HubEmpty
                icon={Undo2}
                message={tprt(locale, "prt.empty")}
                action={
                  <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setFormOpen(true)}>
                    <Plus className="size-4" aria-hidden />
                    {tprt(locale, "prt.emptyCta")}
                  </button>
                }
              />
            ) : (
              <>
                <div className="hidden min-w-0 overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] text-[12.5px]">
                    <thead className={HUB_THEAD}>
                      <tr>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.number")}</th>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.date")}</th>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.supplier")}</th>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.invoice")}</th>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.warehouse")}</th>
                        <th className={cn(HUB_TH, "text-end")}>{tprt(locale, "prt.col.total")}</th>
                        <th className={HUB_TH}>{tprt(locale, "prt.col.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <RecordTableRow key={r.id}>
                          <td className={HUB_TD}>
                            <StretchedRecordLink href={purchaseReturnDetailsHref(r.id)} label={`${r.number} — ${supplierName(r.supplierId)}`} className="font-mono font-bold text-[var(--am-blue-700)]">
                              <span dir="ltr">{r.number}</span>
                            </StretchedRecordLink>
                          </td>
                          <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                            {formatIsoDate(r.returnDate, locale)}
                          </td>
                          <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{supplierName(r.supplierId)}</td>
                          <td className={cn(HUB_TD, "font-mono text-[var(--am-text-secondary)]")} dir="ltr">
                            {invoiceNumber(r.invoiceId)}
                          </td>
                          <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{warehouseName(r.warehouseId)}</td>
                          <td className={cn(HUB_NUM, "font-bold", r.status === "void" && "line-through opacity-60")} dir="ltr">
                            {formatMoneyExact(purchaseReturnTotal(r), r.currency, locale)}
                          </td>
                          <td className={HUB_TD}>
                            <StatusBadge tone={STATUS_TONE[r.status]} label={tprt(locale, `prt.status.${r.status}`)} />
                          </td>
                        </RecordTableRow>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                  {rows.map((r) => (
                    <li key={r.id}>
                      <RecordCardLink href={purchaseReturnDetailsHref(r.id)} label={`${r.number} — ${supplierName(r.supplierId)}`} className="flex flex-col gap-1 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                            {r.number}
                          </span>
                          <StatusBadge tone={STATUS_TONE[r.status]} label={tprt(locale, `prt.status.${r.status}`)} />
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{supplierName(r.supplierId)}</span>
                          <span className="shrink-0 text-[12.5px] font-bold tabular-nums" dir="ltr">
                            {formatMoneyExact(purchaseReturnTotal(r), r.currency, locale)}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--am-text-secondary)]" dir="ltr">
                          {formatIsoDate(r.returnDate, locale)} · {invoiceNumber(r.invoiceId)}
                        </p>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </DashboardCard>
          <p className="text-[11px] text-[var(--am-text-muted)]">{tprt(locale, "prt.honesty")}</p>
        </div>
      </div>

      <ModalDialog open={importOpen} onClose={() => setImportOpen(false)} title={tprt(locale, "prt.import")}>
        <p className="text-[13px]">{tprt(locale, "prt.importUnavailable")}</p>
      </ModalDialog>
      <PurchaseReturnFormDialog open={formOpen || Boolean(createFor)} onClose={closeForm} initialInvoiceId={createFor ?? undefined} />
    </PageFrame>
  );
}

export function PurchaseReturnsWorkspace() {
  return (
    <ToastProvider>
      <Suspense
        fallback={
          <PageFrame>
            <PageSurface fill={false} className="min-h-[160px] animate-pulse">
              <span className="sr-only">Loading</span>
            </PageSurface>
          </PageFrame>
        }
      >
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
