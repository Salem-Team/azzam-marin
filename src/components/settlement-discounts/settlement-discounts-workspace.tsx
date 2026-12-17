"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgePercent, Download, FileClock, Plus, Scale, TrendingDown, TrendingUp } from "lucide-react";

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
  FinanceSectionNav,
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
import {
  SettlementDiscountFormDialog,
  type SettlementDiscountPreset,
} from "@/components/settlement-discounts/settlement-discount-form-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tsd } from "@/i18n/settlement-discounts";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { useCustomers } from "@/lib/customers-store";
import { isoDateInRange, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatIsoDate, formatMoney, formatMoneyExact } from "@/lib/format";
import { usePurchaseInvoices } from "@/lib/purchase-invoices-store";
import { settlementDiscountDetailsHref } from "@/lib/record-routes";
import { useSalesInvoices } from "@/lib/sales-invoices-store";
import { exportSettlementDiscountsCsv, useSettlementDiscounts } from "@/lib/settlement-discounts-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { SettlementDiscountKind, SettlementDiscountRecord } from "@/types/settlement-discount";

type KindFilter = "all" | SettlementDiscountKind;

const STATUS_TONE = { draft: "pending", posted: "approved", void: "out" } as const;

function presetFromParams(params: URLSearchParams): SettlementDiscountPreset | null {
  const kind = params.get("create");
  if (kind !== "allowed" && kind !== "earned") return null;
  return { kind, partyId: params.get("party") ?? undefined, invoiceId: params.get("invoice") ?? undefined };
}

function Inner() {
  // Render reads module stores via selectors — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const mounted = useClientMounted();
  const discounts = useSettlementDiscounts();
  const customers = useCustomers();
  const suppliers = useSuppliers();
  const salesInvoices = useSalesInvoices();
  const purchaseInvoices = usePurchaseInvoices();

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisMonth"));
  const [currency, setCurrency] = useState<Currency>("EGP");
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const urlPreset = presetFromParams(new URLSearchParams(params?.toString() ?? ""));
  const [dismissedUrl, setDismissedUrl] = useState(false);
  const dialogOpen = formOpen || (urlPreset != null && !dismissedUrl);

  function closeDialog() {
    setFormOpen(false);
    if (urlPreset && !dismissedUrl) {
      setDismissedUrl(true);
      router.replace("/settlement-discounts");
    }
  }

  const partyName = (d: SettlementDiscountRecord) => {
    const p = d.kind === "allowed" ? customers.find((c) => c.id === d.partyId) : suppliers.find((s) => s.id === d.partyId);
    return p ? (locale === "ar" ? p.nameAr : p.nameEn) : d.partyId;
  };
  const invoiceNumber = (d: SettlementDiscountRecord) =>
    d.salesInvoiceId
      ? (salesInvoices.find((i) => i.id === d.salesInvoiceId)?.number ?? d.salesInvoiceId)
      : d.purchaseInvoiceId
        ? (purchaseInvoices.find((i) => i.id === d.purchaseInvoiceId)?.number ?? d.purchaseInvoiceId)
        : "";

  const inPeriod = mounted ? discounts.filter((d) => isoDateInRange(d.documentDate, period)) : [];
  const q = query.trim().toLowerCase();
  const rows = inPeriod
    .filter((d) => (kind === "all" ? true : d.kind === kind))
    .filter((d) => !q || [d.number, partyName(d), invoiceNumber(d), d.notes].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.number.localeCompare(a.number));

  const posted = inPeriod.filter((d) => d.status === "posted" && d.currency === currency);
  const sum = (k: SettlementDiscountKind) => posted.filter((d) => d.kind === k).reduce((s, d) => s + d.amount, 0);
  const allowedTotal = sum("allowed");
  const earnedTotal = sum("earned");
  const netEffect = earnedTotal - allowedTotal;
  const drafts = inPeriod.filter((d) => d.status === "draft").length;
  const m = (x: number) => formatMoney(x, currency, locale);

  const tiles: HubKpi[] = [
    {
      id: "allowed",
      icon: TrendingDown,
      tone: "orange",
      label: tsd(locale, "sd.kpi.allowed"),
      value: m(allowedTotal),
      footer: tsd(locale, "sd.kpi.allowedFoot"),
      valueTone: "neutral",
    },
    {
      id: "earned",
      icon: TrendingUp,
      tone: "green",
      label: tsd(locale, "sd.kpi.earned"),
      value: m(earnedTotal),
      footer: tsd(locale, "sd.kpi.earnedFoot"),
      valueTone: "neutral",
    },
    {
      id: "net",
      icon: Scale,
      tone: netEffect < 0 ? "red" : "blue",
      label: tsd(locale, "sd.kpi.net"),
      value: m(netEffect),
      footer: tsd(locale, "sd.kpi.netFoot"),
      href: "/reports/profit",
    },
    {
      id: "drafts",
      icon: FileClock,
      tone: "purple",
      label: tsd(locale, "sd.kpi.drafts"),
      value: formatCount(drafts, locale),
      footer: tsd(locale, "sd.kpi.draftsFoot"),
      valueTone: "neutral",
    },
  ];

  function exportCsv() {
    downloadCsv(
      exportSettlementDiscountsCsv(rows, { party: partyName, invoice: invoiceNumber }),
      `settlement-discounts-${todayIsoDate()}.csv`,
    );
    toast.push(tsd(locale, "sd.exported"), "success");
  }

  const kindOptions: { id: KindFilter; label: string }[] = [
    { id: "all", label: tsd(locale, "sd.all") },
    { id: "allowed", label: tsd(locale, "sd.kindShort.allowed") },
    { id: "earned", label: tsd(locale, "sd.kindShort.earned") },
  ];

  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={BadgePercent}
          title={tsd(locale, "sd.title")}
          subtitle={tsd(locale, "sd.subtitle")}
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <CurrencySwitch value={currency} onChange={setCurrency} tone="onNavy" />
              <button
                type="button"
                className={BANNER_GHOST_BUTTON_CLASS}
                onClick={exportCsv}
                disabled={rows.length === 0}
                aria-label={tsd(locale, "sd.export")}
                title={tsd(locale, "sd.export")}
              >
                <Download className="size-4" aria-hidden />
                <span className="hidden xl:inline">{tsd(locale, "sd.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setFormOpen(true)}>
                <Plus className="size-4" aria-hidden />
                {tsd(locale, "sd.add")}
              </button>
            </>
          }
        />
      </div>
      <FinanceKpiRow tiles={tiles} />
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />

        <DashboardCard
          title={tsd(locale, "sd.table.title")}
          icon={<BadgePercent className="size-3.5" aria-hidden />}
          headerTone="plain"
          className="min-h-0"
          bodyClassName="flex min-h-0 flex-1 flex-col p-0"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Segmented value={kind} onChange={setKind} options={kindOptions} ariaLabel={tsd(locale, "sd.col.kind")} size="sm" />
              <HubSearch value={query} onChange={setQuery} placeholder={tsd(locale, "sd.search")} />
            </div>
          }
        >
          {rows.length === 0 ? (
            <HubEmpty
              icon={BadgePercent}
              message={tsd(locale, "sd.empty")}
              action={
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setFormOpen(true)}>
                  <Plus className="size-4" aria-hidden />
                  {tsd(locale, "sd.emptyCta")}
                </button>
              }
            />
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <table className="w-full min-w-[760px] text-[12.5px]">
                  <thead className={HUB_THEAD}>
                    <tr>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.number")}</th>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.date")}</th>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.kind")}</th>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.party")}</th>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.invoice")}</th>
                      <th className={cn(HUB_TH, "text-end")}>{tsd(locale, "sd.col.amount")}</th>
                      <th className={HUB_TH}>{tsd(locale, "sd.col.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((d) => (
                      <RecordTableRow key={d.id}>
                        <td className={HUB_TD}>
                          <StretchedRecordLink
                            href={settlementDiscountDetailsHref(d.id)}
                            label={`${d.number} — ${partyName(d)}`}
                            className="font-mono font-bold text-[var(--am-blue-700)]"
                          >
                            <span dir="ltr">{d.number}</span>
                          </StretchedRecordLink>
                        </td>
                        <td className={cn(HUB_TD, "whitespace-nowrap tabular-nums")} dir="ltr">
                          {formatIsoDate(d.documentDate, locale)}
                        </td>
                        <td className={cn(HUB_TD, "font-semibold", d.kind === "allowed" ? "text-[var(--am-warning-600)]" : "text-[var(--am-success-600)]")}>
                          {tsd(locale, `sd.kindShort.${d.kind}`)}
                        </td>
                        <td className={cn(HUB_TD, "font-semibold text-[var(--am-text-primary)]")}>{partyName(d)}</td>
                        <td className={cn(HUB_TD, "font-mono text-[var(--am-text-secondary)]")} dir="ltr">
                          {invoiceNumber(d) || <span className="font-sans">{tsd(locale, "sd.unlinked")}</span>}
                        </td>
                        <td className={cn(HUB_NUM, "font-bold", d.status === "void" && "line-through opacity-60")} dir="ltr">
                          {formatMoneyExact(d.amount, d.currency, locale)}
                        </td>
                        <td className={HUB_TD}>
                          <StatusBadge tone={STATUS_TONE[d.status]} label={tsd(locale, `sd.status.${d.status}`)} />
                        </td>
                      </RecordTableRow>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="flex flex-col divide-y divide-[var(--am-border-default)] md:hidden">
                {rows.map((d) => (
                  <li key={d.id}>
                    <RecordCardLink
                      href={settlementDiscountDetailsHref(d.id)}
                      label={`${d.number} — ${partyName(d)}`}
                      className="flex flex-col gap-1 px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                          {d.number}
                        </span>
                        <StatusBadge tone={STATUS_TONE[d.status]} label={tsd(locale, `sd.status.${d.status}`)} />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">{partyName(d)}</span>
                        <span className="shrink-0 text-[12.5px] font-bold tabular-nums" dir="ltr">
                          {formatMoneyExact(d.amount, d.currency, locale)}
                        </span>
                      </div>
                      <p className="flex flex-wrap gap-x-2 text-[11.5px] text-[var(--am-text-secondary)]">
                        <span>{tsd(locale, `sd.kindShort.${d.kind}`)}</span>
                        <span aria-hidden>·</span>
                        <span dir="ltr">{formatIsoDate(d.documentDate, locale)}</span>
                      </p>
                    </RecordCardLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tsd(locale, "sd.honesty")}</p>
      </div>
      <SettlementDiscountFormDialog
        open={dialogOpen}
        onClose={closeDialog}
        preset={formOpen ? undefined : (urlPreset ?? undefined)}
      />
    </FinanceHome>
  );
}

export function SettlementDiscountsWorkspace() {
  return (
    <ToastProvider>
      <Suspense fallback={null}>
        <Inner />
      </Suspense>
    </ToastProvider>
  );
}
