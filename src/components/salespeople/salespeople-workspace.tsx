"use client";

import { useState } from "react";
import { BadgeCheck, Download, Pencil, PieChart, Trash2, Trophy, Upload, UserPlus, Users, Wallet } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  CurrencySwitch,
  downloadCsv,
  FinanceBanner,
  FinanceHome,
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
import { JobTitleFormDialog, SalespersonFormDialog } from "@/components/salespeople/salesperson-dialogs";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { salespersonErrorMessage, tsp } from "@/i18n/salespeople";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatMoney, formatShare } from "@/lib/format";
import { salespersonDetailsHref } from "@/lib/record-routes";
import { buildSalesReport } from "@/lib/sales-reports-hub";
import { listSalesInvoices, useSalesInvoices } from "@/lib/sales-invoices-store";
import {
  deleteJobTitle,
  exportSalespeopleCsv,
  salespersonName,
  useJobTitles,
  useSalespeople,
} from "@/lib/salespeople-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { JobTitleRecord } from "@/types/salesperson";

type Tab = "people" | "titles";

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const people = useSalespeople();
  const titles = useJobTitles();
  useSalesInvoices();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [tab, setTab] = useState<Tab>("people");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [titleDialog, setTitleDialog] = useState<{ editing?: JobTitleRecord } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const report = mounted ? buildSalesReport({ from, to, currency }) : null;
  const invoiceSp = new Map(listSalesInvoices().map((i) => [i.id, i.salespersonId ?? null]));
  const bySp = new Map<string, { sales: number; count: number }>();
  let withSp = 0;
  for (const row of report?.invoices ?? []) {
    const sp = invoiceSp.get(row.invoiceId);
    if (!sp) continue;
    withSp += row.netSales;
    const cur = bySp.get(sp) ?? { sales: 0, count: 0 };
    cur.sales += row.netSales;
    cur.count += 1;
    bySp.set(sp, cur);
  }
  const allInvoiceNet = (report?.invoices ?? []).reduce((s, r) => s + r.netSales, 0);
  const top = [...bySp.entries()].sort((a, b) => b[1].sales - a[1].sales)[0];
  const topPerson = top ? people.find((p) => p.id === top[0]) : undefined;

  const titleName = (id: string | null) => {
    const t = id ? titles.find((x) => x.id === id) : undefined;
    return t ? (locale === "ar" ? t.nameAr || t.nameEn : t.nameEn || t.nameAr) : "—";
  };
  const q = query.trim().toLowerCase();
  const rows = (mounted ? people : [])
    .filter((p) => !q || [p.code, p.nameEn, p.nameAr, p.phone, titleName(p.jobTitleId)].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => (bySp.get(b.id)?.sales ?? 0) - (bySp.get(a.id)?.sales ?? 0) || a.code.localeCompare(b.code));
  const titleRows = (mounted ? titles : []).filter((t) => !q || `${t.nameEn} ${t.nameAr}`.toLowerCase().includes(q));

  const m = (x: number) => formatMoney(x, currency, locale);
  const tiles: HubKpi[] = [
    { id: "people", icon: Users, tone: "blue", label: tsp(locale, "sp.kpi.people"), value: formatCount(people.filter((p) => p.status === "active").length, locale), footer: tsp(locale, "sp.kpi.peopleFoot", { n: formatCount(people.length, locale) }), valueTone: "neutral" },
    { id: "sales", icon: Wallet, tone: "green", label: tsp(locale, "sp.kpi.sales"), value: m(withSp), footer: tsp(locale, "sp.kpi.salesFoot"), valueTone: "neutral" },
    { id: "share", icon: PieChart, tone: "orange", label: tsp(locale, "sp.kpi.share"), value: allInvoiceNet > 0 ? formatShare((withSp / allInvoiceNet) * 100, locale) : "—", footer: tsp(locale, "sp.kpi.shareFoot"), valueTone: "neutral" },
    { id: "top", icon: Trophy, tone: "purple", label: tsp(locale, "sp.kpi.top"), value: topPerson ? salespersonName(topPerson, locale) : "—", footer: top ? m(top[1].sales) : tsp(locale, "sp.kpi.topFoot"), valueTone: "neutral", href: topPerson ? salespersonDetailsHref(topPerson.id) : undefined },
  ];

  function exportCsv() {
    downloadCsv(exportSalespeopleCsv(rows), `salespeople-${todayIsoDate()}.csv`);
    toast.push(tsp(locale, "sp.exported"), "success");
  }

  function removeTitle(t: JobTitleRecord) {
    try {
      deleteJobTitle(t.id);
      toast.push(tsp(locale, "sp.deleted"), "success");
    } catch (e) {
      toast.push(salespersonErrorMessage(locale, e), "error");
    }
  }

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Users}
          title={tsp(locale, "sp.title")}
          subtitle={tsp(locale, "sp.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tsp(locale, "sp.import")} title={tsp(locale, "sp.import")}>
                <Upload className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tsp(locale, "sp.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} aria-label={tsp(locale, "sp.export")} title={tsp(locale, "sp.export")}>
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tsp(locale, "sp.export")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setTitleDialog({})}>
                <BadgeCheck className="size-4" aria-hidden />
                {tsp(locale, "sp.addTitle")}
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreating(true)}>
                <UserPlus className="size-4" aria-hidden />
                {tsp(locale, "sp.add")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <DashboardCard
          title={tsp(locale, tab === "people" ? "sp.tab.people" : "sp.tab.titles")}
          icon={<Users className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={tab}
                onChange={setTab}
                size="sm"
                ariaLabel={tsp(locale, "sp.title")}
                options={[
                  { id: "people", label: tsp(locale, "sp.tab.people") },
                  { id: "titles", label: tsp(locale, "sp.tab.titles") },
                ]}
              />
              <HubSearch value={query} onChange={setQuery} placeholder={tsp(locale, "sp.search")} />
            </div>
          }
        >
          {tab === "people" ? (
            rows.length === 0 ? (
              <HubEmpty
                icon={Users}
                message={tsp(locale, "sp.empty")}
                action={
                  <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setCreating(true)}>
                    <UserPlus className="size-4" aria-hidden />
                    {tsp(locale, "sp.add")}
                  </button>
                }
              />
            ) : (
              <>
                <div className="hidden min-w-0 overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] text-[12.5px]">
                    <thead className={HUB_THEAD}>
                      <tr>
                        <th className={HUB_TH}>{tsp(locale, "sp.col.code")}</th>
                        <th className={HUB_TH}>{tsp(locale, "sp.col.name")}</th>
                        <th className={HUB_TH}>{tsp(locale, "sp.col.title")}</th>
                        <th className={HUB_TH}>{tsp(locale, "sp.col.phone")}</th>
                        <th className={cn(HUB_TH, "text-end")}>{tsp(locale, "sp.col.invoices")}</th>
                        <th className={cn(HUB_TH, "text-end")}>{tsp(locale, "sp.col.sales")}</th>
                        <th className={HUB_TH}>{tsp(locale, "sp.col.status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((p) => {
                        const s = bySp.get(p.id);
                        return (
                          <RecordTableRow key={p.id}>
                            <td className={HUB_TD}>
                              <StretchedRecordLink href={salespersonDetailsHref(p.id)} label={`${p.code} — ${salespersonName(p, locale)}`} className="font-mono font-bold text-[var(--am-blue-700)]">
                                <span dir="ltr">{p.code}</span>
                              </StretchedRecordLink>
                            </td>
                            <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{salespersonName(p, locale)}</td>
                            <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{titleName(p.jobTitleId)}</td>
                            <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")} dir="ltr">
                              {p.phone || "—"}
                            </td>
                            <td className={HUB_NUM}>{formatCount(s?.count ?? 0, locale)}</td>
                            <td className={cn(HUB_NUM, "font-bold text-[var(--am-text-primary)]")} dir="ltr">
                              {m(s?.sales ?? 0)}
                            </td>
                            <td className={HUB_TD}>
                              <StatusBadge tone={p.status === "active" ? "approved" : "inventory"} label={tsp(locale, `sp.status.${p.status}`)} />
                            </td>
                          </RecordTableRow>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                  {rows.map((p) => (
                    <li key={p.id}>
                      <RecordCardLink href={salespersonDetailsHref(p.id)} label={`${p.code} — ${salespersonName(p, locale)}`} className="flex flex-col gap-1 px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate text-[13px] font-bold text-[var(--am-text-primary)]">{salespersonName(p, locale)}</span>
                          <StatusBadge tone={p.status === "active" ? "approved" : "inventory"} label={tsp(locale, `sp.status.${p.status}`)} />
                        </div>
                        <p className="flex flex-wrap justify-between gap-x-2 text-[12px] text-[var(--am-text-secondary)]">
                          <span>
                            <span dir="ltr" className="font-mono">{p.code}</span> · {titleName(p.jobTitleId)}
                          </span>
                          <span dir="ltr" className="font-bold tabular-nums text-[var(--am-text-primary)]">
                            {m(bySp.get(p.id)?.sales ?? 0)}
                          </span>
                        </p>
                      </RecordCardLink>
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : titleRows.length === 0 ? (
            <HubEmpty
              icon={BadgeCheck}
              message={tsp(locale, "sp.emptyTitles")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setTitleDialog({})}>
                  <BadgeCheck className="size-4" aria-hidden />
                  {tsp(locale, "sp.addTitle")}
                </button>
              }
            />
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--am-border-default)]">
              {titleRows.map((t) => {
                const count = people.filter((p) => p.jobTitleId === t.id).length;
                return (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? t.nameAr || t.nameEn : t.nameEn || t.nameAr}</p>
                      <p className="text-[11.5px] text-[var(--am-text-muted)]">
                        {tsp(locale, "sp.col.people")}: {formatCount(count, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge tone={t.status === "active" ? "approved" : "inventory"} label={tsp(locale, `sp.status.${t.status}`)} />
                      <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setTitleDialog({ editing: t })} aria-label={tsp(locale, "sp.edit")}>
                        <Pencil className="size-3.5" aria-hidden />
                      </button>
                      <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => removeTitle(t)} disabled={count > 0} aria-label={tsp(locale, "sp.delete")}>
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tsp(locale, "sp.d.noCommission")}</p>
      </div>
      <SalespersonFormDialog open={creating} onClose={() => setCreating(false)} />
      <JobTitleFormDialog open={titleDialog != null} editing={titleDialog?.editing} onClose={() => setTitleDialog(null)} />
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        size="md"
        title={tsp(locale, "sp.import")}
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tsp(locale, "sp.ok")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">{tsp(locale, "sp.importUnavailable")}</p>
      </ModalDialog>
    </FinanceHome>
  );
}

export function SalespeopleWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
