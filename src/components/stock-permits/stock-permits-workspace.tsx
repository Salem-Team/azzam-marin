"use client";

import { useState } from "react";
import { Boxes, ClipboardList, Download, PackageMinus, PackagePlus, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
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
  type HubKpi,
} from "@/components/finance/finance-hub-ui";
import { permitUserName, warehouseLabel } from "@/components/stock-permits/permit-print";
import { StockPermitFormDialog } from "@/components/stock-permits/stock-permit-form-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tspm } from "@/i18n/stock-permits";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate } from "@/lib/format";
import { stockPermitDetailsHref } from "@/lib/record-routes";
import { exportStockPermitsCsv, stockPermitTotalQty, useStockPermits } from "@/lib/stock-permits-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StockPermitType } from "@/types/stock-permit";

type TypeFilter = "all" | StockPermitType;
const STATUS_TONE = { posted: "approved", void: "out" } as const;

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const mounted = useClientMounted();
  const permits = useStockPermits();
  useWarehouses();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisMonth"));
  const [type, setType] = useState<TypeFilter>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState<StockPermitType | null>(null);

  const wh = (id: string) => warehouseLabel(id, locale);
  const inPeriod = mounted ? permits.filter((p) => isoDateInRange(p.documentDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((p) => type === "all" || p.type === type)
    .filter(
      (p) =>
        !q ||
        [p.number, p.party, p.reference, wh(p.warehouseId), ...p.lines.flatMap((l) => [l.itemCode, l.nameEn, l.nameAr])].some((s) =>
          s.toLowerCase().includes(q),
        ),
    )
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.postedAt.localeCompare(a.postedAt));

  const posted = inPeriod.filter((p) => p.status === "posted");
  const issues = posted.filter((p) => p.type === "issue");
  const receipts = posted.filter((p) => p.type === "receive");
  const qty = (list: typeof posted) => list.reduce((s, p) => s + stockPermitTotalQty(p), 0);
  const distinct = new Set(posted.flatMap((p) => p.lines.map((l) => l.itemId))).size;

  const tiles: HubKpi[] = [
    { id: "issue", icon: PackageMinus, tone: "orange", label: tspm(locale, "spm.kpi.issue"), value: formatCount(issues.length, locale), footer: tspm(locale, "spm.kpi.issueFoot", { qty: formatCount(qty(issues), locale) }), valueTone: "neutral" },
    { id: "receive", icon: PackagePlus, tone: "green", label: tspm(locale, "spm.kpi.receive"), value: formatCount(receipts.length, locale), footer: tspm(locale, "spm.kpi.receiveFoot", { qty: formatCount(qty(receipts), locale) }), valueTone: "neutral" },
    { id: "items", icon: Boxes, tone: "blue", label: tspm(locale, "spm.kpi.items"), value: formatCount(distinct, locale), footer: tspm(locale, "spm.kpi.itemsFoot"), valueTone: "neutral" },
    { id: "void", icon: XCircle, tone: "purple", label: tspm(locale, "spm.kpi.void"), value: formatCount(inPeriod.length - posted.length, locale), footer: tspm(locale, "spm.kpi.voidFoot"), valueTone: "neutral" },
  ];

  function exportCsv() {
    downloadCsv(exportStockPermitsCsv(rows, wh), `stock-permits-${todayIsoDate()}.csv`);
    toast.push(tspm(locale, "spm.exported"), "success");
  }

  const typeLabel = (t: StockPermitType) => tspm(locale, t === "issue" ? "spm.short.issue" : "spm.short.receive");

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={ClipboardList}
          title={tspm(locale, "spm.title")}
          subtitle={tspm(locale, "spm.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={rows.length === 0} aria-label={tspm(locale, "spm.export")} title={tspm(locale, "spm.export")}>
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tspm(locale, "spm.export")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setCreating("receive")}>
                <PackagePlus className="size-4" aria-hidden />
                {tspm(locale, "spm.addReceive")}
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreating("issue")}>
                <PackageMinus className="size-4" aria-hidden />
                {tspm(locale, "spm.addIssue")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <DashboardCard
          title={tspm(locale, "spm.table.title")}
          icon={<ClipboardList className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                value={type}
                onChange={setType}
                size="sm"
                ariaLabel={tspm(locale, "spm.title")}
                options={[
                  { id: "all", label: tspm(locale, "spm.all") },
                  { id: "issue", label: typeLabel("issue") },
                  { id: "receive", label: typeLabel("receive") },
                ]}
              />
              <HubSearch value={query} onChange={setQuery} placeholder={tspm(locale, "spm.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={ClipboardList}
              message={tspm(locale, "spm.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setCreating("issue")}>
                  <PackageMinus className="size-4" aria-hidden />
                  {tspm(locale, "spm.addIssue")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[860px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.number")}</th>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.date")}</th>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.warehouse")}</th>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.party")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tspm(locale, "spm.col.lines")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tspm(locale, "spm.col.qty")}</th>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.user")}</th>
                      <th className={HUB_TH}>{tspm(locale, "spm.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <RecordTableRow key={p.id}>
                        <td className={HUB_TD}>
                          <StretchedRecordLink href={stockPermitDetailsHref(p.id)} label={p.number} className="font-mono font-bold text-[var(--am-blue-700)]">
                            <span dir="ltr">{p.number}</span>
                          </StretchedRecordLink>
                          <span className="block text-[11px] text-[var(--am-text-muted)]">{typeLabel(p.type)}</span>
                        </td>
                        <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                          {formatIsoDate(p.documentDate, locale)}
                        </td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{wh(p.warehouseId)}</td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{p.party || "—"}</td>
                        <td className={HUB_NUM}>{formatCount(p.lines.length, locale)}</td>
                        <td
                          className={cn(
                            HUB_NUM,
                            "font-bold",
                            p.type === "issue" ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]",
                            p.status === "void" && "line-through opacity-60",
                          )}
                          dir="ltr"
                        >
                          {p.type === "issue" ? "−" : "+"}
                          {formatCount(stockPermitTotalQty(p), locale)}
                        </td>
                        <td className={cn(HUB_TD, "text-[var(--am-text-secondary)]")}>{permitUserName(p, locale)}</td>
                        <td className={HUB_TD}>
                          <StatusBadge tone={STATUS_TONE[p.status]} label={tspm(locale, `spm.status.${p.status}`)} />
                        </td>
                      </RecordTableRow>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((p) => (
                  <li key={p.id}>
                    <RecordCardLink href={stockPermitDetailsHref(p.id)} label={p.number} className="flex flex-col gap-1 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {p.number}
                        </span>
                        <StatusBadge tone={STATUS_TONE[p.status]} label={tspm(locale, `spm.status.${p.status}`)} />
                      </div>
                      <p className="min-w-0 truncate text-[12px] text-[var(--am-text-secondary)]">
                        {typeLabel(p.type)} · {wh(p.warehouseId)}
                        {p.party ? ` · ${p.party}` : ""}
                      </p>
                      <p className="flex justify-between gap-2 text-[12.5px] tabular-nums">
                        <span dir="ltr">{formatIsoDate(p.documentDate, locale)}</span>
                        <span className={cn("font-bold", p.type === "issue" ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")} dir="ltr">
                          {p.type === "issue" ? "−" : "+"}
                          {formatCount(stockPermitTotalQty(p), locale)}
                        </span>
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tspm(locale, "spm.honesty")}</p>
      </div>
      <StockPermitFormDialog type={creating} onClose={() => setCreating(null)} onSaved={(p) => router.push(stockPermitDetailsHref(p.id))} />
    </FinanceHome>
  );
}

export function StockPermitsWorkspace() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
