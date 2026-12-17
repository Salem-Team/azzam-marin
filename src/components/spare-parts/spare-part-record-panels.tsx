"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BadgePercent,
  CircleAlert,
  FileText,
  Info,
  LineChart as LineChartIcon,
  Receipt,
  Truck,
  Undo2,
} from "lucide-react";

import { ChartFrame } from "@/components/dashboard/chart-frame";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tsp, type SpareHubKey } from "@/i18n/spare-hub";
import { cn } from "@/lib/cn";
import { resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { formatCount, formatEgp, formatIsoDate, formatShare } from "@/lib/format";
import {
  importShipmentDetailsHref,
  purchaseInvoiceDetailsHref,
  purchaseOrderDetailsHref,
  salesInvoicesHref,
  salesReturnsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import type { SpareListPricing, SpareSalesRow } from "@/lib/spare-parts-overview";
import {
  listSupplierPriceHistory,
  summarizeSupplierPriceHistory,
  type SupplierPriceHistoryRow,
} from "@/lib/supplier-price-history";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import { dateTimeFormat } from "@/lib/intl-cache";

const TOOLTIP_STYLE = {
  borderRadius: 8,
  border: "1px solid var(--am-border-default)",
  background: "var(--am-surface-raised)",
  color: "var(--am-text-primary)",
  fontSize: 12,
  boxShadow: "var(--am-shadow-sm)",
} as const;

const th =
  "px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)] whitespace-nowrap";

function pct(v: number | null, locale: Locale) {
  return v == null ? "—" : formatShare(Math.round(v * 10) / 10, locale);
}

function usd(v: number) {
  return `USD ${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function Honesty({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 text-[11.5px] leading-relaxed",
        tone === "warn" ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-muted)]",
      )}
    >
      {tone === "warn" ? (
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      ) : (
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      )}
      <span>{children}</span>
    </p>
  );
}

/* ───────────── Pricing summary (Annex §27 + TA2 §2.2) ───────────── */

export function PricingSummaryCard({
  item,
  pricing,
  approvedRate,
  canSeeCost,
  canSeeProfit,
}: {
  item: CatalogItem;
  pricing: SpareListPricing;
  approvedRate: number | null;
  canSeeCost: boolean;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const masked = tsp(locale, "sp.masked");
  const rows: { label: string; value: ReactNode; tone?: string }[] = [
    { label: tsp(locale, "sp.export.sellEgp"), value: formatEgp(item.sellEgp, locale) },
    { label: tsp(locale, "sp.export.sellUsd"), value: item.sellUsd > 0 ? usd(item.sellUsd) : "—" },
    {
      label: tsp(locale, "sp.rec.kpi.cost"),
      value: !canSeeCost ? masked : pricing.unitCostUsd == null ? tsp(locale, "sp.list.costMissing") : usd(pricing.unitCostUsd),
    },
    {
      label: tsp(locale, "sp.sales.margin"),
      value: canSeeProfit ? pct(pricing.listMarginPct, locale) : masked,
      tone: "text-[var(--am-success-600)]",
    },
    {
      label: tsp(locale, "sp.sales.markup"),
      value: canSeeProfit ? pct(pricing.listMarkupPct, locale) : masked,
    },
  ];
  return (
    <DashboardCard
      title={tsp(locale, "sp.rec.kpi.sell")}
      icon={<BadgePercent className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      <dl className="divide-y divide-[var(--am-border-default)]">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
            <dd className={cn("text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]", r.tone)} dir="ltr">
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      {pricing.egpDrift && pricing.expectedSellEgp != null ? (
        <div className="mt-auto border-t border-[var(--am-border-default)] px-3.5 py-2.5">
          <Honesty tone="warn">
            {tsp(locale, "sp.rec.drift")} · {tsp(locale, "sp.rec.expected")}{" "}
            <span dir="ltr" className="font-bold">
              {formatEgp(pricing.expectedSellEgp, locale)}
            </span>
            {approvedRate != null ? (
              <span dir="ltr" className="ms-1">
                (× {approvedRate})
              </span>
            ) : null}
          </Honesty>
        </div>
      ) : null}
    </DashboardCard>
  );
}

/* ───────────── Sales & profit (TA2-PFI-01) ───────────── */

type SalesWindow = "last12" | "thisYear" | "all";

export function SalesProfitTab({
  buildRow,
  canSeeProfit,
}: {
  /** Builds this part's sales row for a range (null = all time). */
  buildRow: (range: DateRangeValue | null) => SpareSalesRow | null;
  canSeeProfit: boolean;
}) {
  const { locale } = useLocale();
  const [win, setWin] = useState<SalesWindow>("last12");
  const range = useMemo(() => {
    if (win === "all") return null;
    if (win === "thisYear") return resolveDatePreset("thisYear");
    const end = new Date();
    const start = new Date(end.getFullYear(), end.getMonth() - 11, 1);
    return { start, end, preset: "custom" } as DateRangeValue;
  }, [win]);
  const row = buildRow(range);
  const masked = tsp(locale, "sp.masked");

  const monthly = useMemo(() => {
    if (!row) return [];
    const map = new Map<string, number>();
    for (const d of row.documents) {
      if (d.revenueEgp == null) continue;
      const m = d.date.slice(0, 7);
      map.set(m, (map.get(m) ?? 0) + d.revenueEgp);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([m, v]) => {
        const [y, mo] = m.split("-").map(Number);
        return {
          label: dateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
            month: "short",
            year: "2-digit",
            numberingSystem: "latn",
          }).format(new Date(y!, (mo ?? 1) - 1, 1)),
          revenue: Math.round(v),
        };
      });
  }, [row, locale]);

  const stats: { label: string; value: string; tone?: string }[] = row
    ? [
        { label: tsp(locale, "sp.sales.qtySold"), value: formatCount(row.qtySold, locale) },
        { label: tsp(locale, "sp.sales.returned"), value: formatCount(row.qtyReturned, locale) },
        { label: tsp(locale, "sp.sales.netQty"), value: formatCount(row.netQty, locale) },
        { label: tsp(locale, "sp.sales.revenue"), value: formatEgp(row.revenueEgp, locale), tone: "text-[var(--am-blue-700)]" },
        { label: tsp(locale, "sp.sales.cogs"), value: canSeeProfit ? formatEgp(row.cogsEgp, locale) : masked },
        {
          label: tsp(locale, "sp.sales.profit"),
          value: !canSeeProfit ? masked : row.costIncomplete ? "—" : formatEgp(row.grossProfitEgp, locale),
          tone: "text-[var(--am-success-600)]",
        },
        { label: tsp(locale, "sp.sales.margin"), value: canSeeProfit ? pct(row.grossMarginPct, locale) : masked },
        { label: tsp(locale, "sp.sales.markup"), value: canSeeProfit ? pct(row.markupPct, locale) : masked },
      ]
    : [];

  const windowSwitch = (
    <div
      role="radiogroup"
      aria-label={tsp(locale, "sp.tab.sales")}
      className="inline-flex h-8 items-center rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-0.5"
    >
      {(["last12", "thisYear", "all"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={win === id}
          onClick={() => setWin(id)}
          className={cn(
            "am-focus-ring h-full rounded-[5px] px-2.5 text-[11.5px] font-bold am-transition-colors",
            win === id
              ? "bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)]"
              : "text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
          )}
        >
          {tsp(locale, `sp.sales.win.${id}` as SpareHubKey)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="grid gap-3">
      <DashboardCard
        title={tsp(locale, "sp.tab.sales")}
        icon={<BadgePercent className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto"
        bodyClassName="flex flex-col gap-3 p-3.5"
        action={windowSwitch}
      >
        {!row ? (
          <p className="py-8 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">
            {tsp(locale, "sp.sales.empty")}
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="min-w-0 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_14%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3 py-2.5"
                >
                  <dt className="truncate text-[11px] font-semibold text-[var(--am-text-secondary)]">{s.label}</dt>
                  <dd
                    className={cn("mt-0.5 truncate text-[16px] font-extrabold tabular-nums text-[var(--am-text-primary)]", s.tone)}
                    dir="ltr"
                  >
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
            {row.fxIncomplete ? <Honesty tone="warn">{tsp(locale, "sp.fxIncomplete")}</Honesty> : null}
            {row.costIncomplete ? <Honesty tone="warn">{tsp(locale, "sp.costIncomplete")}</Honesty> : null}
            <Honesty>{tsp(locale, "sp.sales.basis")}</Honesty>
          </>
        )}
      </DashboardCard>

      {row ? (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <DashboardCard
            title={tsp(locale, "sp.sales.trend")}
            icon={<LineChartIcon className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-[280px]"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          >
            <ChartFrame useTokenHeight={false} className="min-h-[220px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke={AM_CHART_PALETTE.grid} strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    reversed={locale === "ar"}
                  />
                  <YAxis
                    tick={{ fill: AM_CHART_PALETTE.axis, fontSize: 10.5 }}
                    axisLine={false}
                    tickLine={false}
                    width={locale === "ar" ? 70 : 56}
                    orientation={locale === "ar" ? "right" : "left"}
                    tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}K` : String(v))}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    cursor={{ fill: "color-mix(in srgb, var(--am-blue-700) 6%, transparent)" }}
                    formatter={(v) => [formatEgp(Number(v), locale), tsp(locale, "sp.sales.revenue")]}
                  />
                  <Bar dataKey="revenue" fill={AM_CHART_PALETTE.primary} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </ChartFrame>
          </DashboardCard>

          <DashboardCard
            title={tsp(locale, "sp.sales.docs")}
            icon={<FileText className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto"
            bodyClassName="p-0"
            action={
              <span className="text-[11.5px] font-semibold tabular-nums text-[var(--am-text-muted)]">
                {formatCount(row.documents.length, locale)}
              </span>
            }
          >
            <div className="max-h-[360px] overflow-auto">
              <table className="am-table w-full min-w-[460px] text-[12.5px]">
                <thead className="sticky top-0 bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                  <tr>
                    <th className={th}>{tsp(locale, "sp.sph.doc")}</th>
                    <th className={th}>{tsp(locale, "sp.sales.date")}</th>
                    <th className={cn(th, "text-end")}>{tsp(locale, "sp.sales.qty")}</th>
                    <th className={cn(th, "text-end")}>{tsp(locale, "sp.sales.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {row.documents.map((d) => {
                    const href =
                      d.kind === "invoice"
                        ? salesInvoicesHref({ highlight: d.id })
                        : salesReturnsHref({ highlight: d.id });
                    const Icon = d.kind === "invoice" ? Receipt : Undo2;
                    return (
                      <tr key={`${d.kind}-${d.id}-${d.qty}`} className="border-t border-[var(--am-border-default)]">
                        <td className="px-3 py-2">
                          <Link
                            href={href}
                            className="am-focus-ring inline-flex items-center gap-2 rounded font-bold text-[var(--am-blue-700)] hover:underline"
                          >
                            <Icon className="size-3.5 shrink-0" aria-hidden />
                            <span dir="ltr">{d.number}</span>
                          </Link>
                          <span className="ms-2">
                            <StatusBadge
                              label={tsp(locale, d.kind === "invoice" ? "sp.sales.invoice" : "sp.sales.return")}
                              tone={d.kind === "invoice" ? "sales" : "low"}
                            />
                          </span>
                        </td>
                        <td className="px-3 py-2 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatIsoDate(d.date, locale)}
                        </td>
                        <td
                          className={cn(
                            "px-3 py-2 text-end font-semibold tabular-nums",
                            d.qty < 0 && "text-[var(--am-danger-600)]",
                          )}
                          dir="ltr"
                        >
                          {formatCount(d.qty, locale)}
                        </td>
                        <td className="px-3 py-2 text-end font-bold tabular-nums" dir="ltr">
                          {d.revenueEgp == null ? "—" : formatEgp(d.revenueEgp, locale)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </div>
      ) : null}
    </div>
  );
}

/* ───────────── Supplier purchase prices (TA2-SPH) ───────────── */

function sourceHref(row: SupplierPriceHistoryRow) {
  if (row.source === "purchase_order") return purchaseOrderDetailsHref(row.sourceDocumentId);
  if (row.source === "purchase_invoice") return purchaseInvoiceDetailsHref(row.sourceDocumentId);
  return importShipmentDetailsHref(row.sourceDocumentId);
}

export function SupplierPricesTab({ itemId, canSee }: { itemId: string; canSee: boolean }) {
  const { locale } = useLocale();
  const rows = useMemo(() => listSupplierPriceHistory({ itemId }), [itemId]);
  const byCurrency = useMemo(() => {
    const groups = new Map<"USD" | "EGP", SupplierPriceHistoryRow[]>();
    for (const r of rows) groups.set(r.currency, [...(groups.get(r.currency) ?? []), r]);
    return [...groups.entries()].map(([currency, list]) => ({
      currency,
      stats: summarizeSupplierPriceHistory(list),
    }));
  }, [rows]);
  const money = (v: number | null, currency: "USD" | "EGP") =>
    v == null ? "—" : currency === "EGP" ? formatEgp(v, locale) : usd(v);

  if (!canSee) {
    return (
      <DashboardCard
        title={tsp(locale, "sp.sph.title")}
        icon={<Truck className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto"
        bodyClassName="p-6"
      >
        <p className="text-center text-[12.5px] text-[var(--am-text-secondary)]">{tsp(locale, "sp.masked")}</p>
      </DashboardCard>
    );
  }

  return (
    <div className="grid gap-3">
      {byCurrency.map(({ currency, stats }) => (
        <dl key={currency} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ["sp.sph.last", stats.last?.unitPrice ?? null],
              ["sp.sph.min", stats.min],
              ["sp.sph.max", stats.max],
              ["sp.sph.avg", stats.avg],
            ] as const
          ).map(([key, value]) => (
            <div
              key={key}
              className="rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-3.5 py-2.5 shadow-[0_2px_10px_rgba(8,60,130,0.08)]"
            >
              <dt className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
                {tsp(locale, key as SpareHubKey)}
                {byCurrency.length > 1 ? <span className="ms-1 text-[var(--am-text-muted)]">({currency})</span> : null}
              </dt>
              <dd className="mt-0.5 text-[17px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {money(value, currency)}
              </dd>
            </div>
          ))}
        </dl>
      ))}

      <DashboardCard
        title={tsp(locale, "sp.sph.title")}
        icon={<Truck className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto"
        bodyClassName="p-0"
      >
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-[12.5px] font-medium text-[var(--am-text-secondary)]">
            {tsp(locale, "sp.sph.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="am-table w-full min-w-[720px] text-[12.5px]">
              <thead className="bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]">
                <tr>
                  <th className={th}>{tsp(locale, "sp.sph.date")}</th>
                  <th className={th}>{tsp(locale, "sp.sph.supplier")}</th>
                  <th className={th}>{tsp(locale, "sp.sph.source")}</th>
                  <th className={th}>{tsp(locale, "sp.sph.doc")}</th>
                  <th className={cn(th, "text-end")}>{tsp(locale, "sp.sph.qty")}</th>
                  <th className={cn(th, "text-end")}>{tsp(locale, "sp.sph.price")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-[var(--am-border-default)]">
                    <td className="px-3 py-2 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatIsoDate(r.effectiveDate, locale)}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={supplierDetailsHref(r.supplierId)}
                        className="am-focus-ring rounded font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)] hover:underline"
                      >
                        {locale === "ar" ? r.supplierNameAr || r.supplierNameEn : r.supplierNameEn || r.supplierNameAr}
                      </Link>
                      <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {r.supplierCode}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-[var(--am-text-secondary)]">
                      {tsp(locale, `sp.sph.src.${r.source}` as SpareHubKey)}
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={sourceHref(r)}
                        className="am-focus-ring rounded font-semibold text-[var(--am-blue-700)] hover:underline"
                        dir="ltr"
                      >
                        {r.sourceDocumentNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-end tabular-nums" dir="ltr">
                      {formatCount(r.quantity, locale)}
                    </td>
                    <td className="px-3 py-2 text-end font-bold tabular-nums" dir="ltr">
                      {money(r.unitPrice, r.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-t border-[var(--am-border-default)] px-3.5 py-2.5">
          <Honesty>{tsp(locale, "sp.sph.note")}</Honesty>
        </div>
      </DashboardCard>
    </div>
  );
}
