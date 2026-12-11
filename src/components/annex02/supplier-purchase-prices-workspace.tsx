"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Download } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ta2 } from "@/i18n/annex02";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { canViewCostClass } from "@/lib/cost-visibility";
import type { DateRangeValue } from "@/lib/date-range";
import { formatIsoDate, formatMoney } from "@/lib/format";
import {
  listSupplierPriceHistory,
  summarizeSupplierPriceHistory,
  type SupplierPriceSource,
} from "@/lib/supplier-price-history";
import { useItems } from "@/lib/items-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function sourceLabel(
  locale: "en" | "ar",
  source: SupplierPriceSource,
): string {
  const map = {
    purchase_order: "annex02.sph.source.po",
    purchase_invoice: "annex02.sph.source.pi",
    import_shipment: "annex02.sph.source.shipment",
  } as const;
  return ta2(locale, map[source]);
}

export function SupplierPurchasePricesWorkspace() {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const items = useItems();
  const suppliers = useSuppliers();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [itemId, setItemId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const canSee = canViewCostClass("supplier_commercial");

  // Gate browser-store reads until after mount so SSR HTML matches first paint
  // (stores may already be hydrated from prior soft-navigations — React #418).
  const rows = useMemo(() => {
    if (!mounted) return [];
    return listSupplierPriceHistory({
      itemId: itemId || undefined,
      supplierId: supplierId || undefined,
      range: period,
    });
  }, [itemId, supplierId, period, mounted]);

  const stats = useMemo(() => summarizeSupplierPriceHistory(rows), [rows]);

  function handleExport() {
    if (!canSee || rows.length === 0) return;
    const header =
      "itemCode,supplierCode,unitPrice,currency,quantity,source,docNumber,effectiveDate";
    const lines = rows.map((r) =>
      [
        r.itemCode,
        r.supplierCode,
        r.unitPrice,
        r.currency,
        r.quantity,
        r.source,
        r.sourceDocumentNumber,
        r.effectiveDate,
      ].join(","),
    );
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-supplier-purchase-prices-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{ta2(locale, "annex02.sph.title")}</h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.sph.subtitle")}
          </p>
          <p className="mt-1 text-[11.5px] text-[var(--am-text-muted)]">
            {ta2(locale, "annex02.sph.distinctNote")}
          </p>
        </div>
        <ToolbarRow>
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={!canSee || rows.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {ta2(locale, "annex02.sph.export")}
          </button>
        </ToolbarRow>
      </div>

      {canSee ? (
        <div className="am-kpi-grid">
          <Kpi label={ta2(locale, "annex02.sph.last")} value={stats.last ? formatMoney(stats.last.unitPrice, stats.last.currency, locale) : "—"} />
          <Kpi label={ta2(locale, "annex02.sph.min")} value={stats.min != null && stats.last ? formatMoney(stats.min, stats.last.currency, locale) : "—"} />
          <Kpi label={ta2(locale, "annex02.sph.max")} value={stats.max != null && stats.last ? formatMoney(stats.max, stats.last.currency, locale) : "—"} />
          <Kpi label={ta2(locale, "annex02.sph.avg")} value={stats.avg != null && stats.last ? formatMoney(stats.avg, stats.last.currency, locale) : "—"} />
        </div>
      ) : (
        <p className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-sunken)] px-4 py-3 text-[13px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.sph.masked")}
        </p>
      )}

      <PageSurface fill={false} className="overflow-hidden">
        <div className="grid gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-2">
          <label className="block text-[11px] font-semibold text-[var(--am-text-muted)]">
            {ta2(locale, "annex02.sph.item")}
            <SearchableEntitySelect
              className={`${inputClass} mt-1`}
              label={ta2(locale, "annex02.sph.item")}
              value={itemId}
              options={[
                { id: "", label: "—" },
                ...items.map((i) => ({
                  id: i.id,
                  label: i.itemCode,
                  secondary: i.id,
                })),
              ]}
              onChange={setItemId}
            />
          </label>
          <label className="block text-[11px] font-semibold text-[var(--am-text-muted)]">
            {ta2(locale, "annex02.sph.supplier")}
            <SearchableEntitySelect
              className={`${inputClass} mt-1`}
              label={ta2(locale, "annex02.sph.supplier")}
              value={supplierId}
              options={[
                { id: "", label: "—" },
                ...suppliers.map((s) => ({
                  id: s.id,
                  label: s.code,
                  keywords: s.id,
                })),
              ]}
              onChange={setSupplierId}
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2">{to(locale, "po.date")}</th>
                <th className="px-3 py-2">{ta2(locale, "annex02.sph.item")}</th>
                <th className="px-3 py-2">{ta2(locale, "annex02.sph.supplier")}</th>
                <th className="px-3 py-2 text-end">{to(locale, "po.unitPrice")}</th>
                <th className="px-3 py-2 text-end">{to(locale, "po.qty")}</th>
                <th className="px-3 py-2">{ta2(locale, "annex02.sph.source")}</th>
                <th className="px-3 py-2">{to(locale, "po.number")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-10 text-center text-[var(--am-text-secondary)]">
                    —
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-t border-[var(--am-border-default)]">
                    <td className="px-3 py-2" dir="ltr">
                      {formatIsoDate(row.effectiveDate, locale)}
                    </td>
                    <td className="px-3 py-2">{row.itemCode}</td>
                    <td className="px-3 py-2">
                      {locale === "ar" ? row.supplierNameAr : row.supplierNameEn}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {canSee
                        ? formatMoney(row.unitPrice, row.currency, locale)
                        : ta2(locale, "annex02.sph.masked")}
                    </td>
                    <td className="px-3 py-2 text-end" dir="ltr">
                      {row.quantity}
                    </td>
                    <td className="px-3 py-2">{sourceLabel(locale, row.source)}</td>
                    <td className="px-3 py-2">{row.sourceDocumentNumber}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PageSurface>
    </PageFrame>
  );
}

function ToolbarRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {children}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3">
      <p className="text-[11px] font-semibold text-[var(--am-text-muted)]">{label}</p>
      <p className="mt-1 text-[18px] font-bold text-[var(--am-text-primary)]" dir="ltr">
        {value}
      </p>
    </div>
  );
}