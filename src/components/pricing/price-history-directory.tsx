"use client";

import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tp, priceHistorySourceLabel } from "@/i18n/pricing";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { isInRange, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime } from "@/lib/format";
import { usePriceHistory } from "@/lib/price-history-store";
import { exportPriceHistoryCsv } from "@/lib/pricing-export";
import { usePriceLists } from "@/lib/price-lists-store";
import { useLocale } from "@/providers/locale-provider";
import type { PriceHistorySource } from "@/types/pricing";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function PriceHistoryInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const history = usePriceHistory();
  const lists = usePriceLists();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [listId, setListId] = useState("");
  const [source, setSource] = useState<PriceHistorySource | "">("");
  const [query, setQuery] = useState("");
  const [importNote, setImportNote] = useState(false);

  const listFilterOptions = useMemo(
    () => [
      { id: "", label: tp(locale, "pricing.history.list") },
      ...lists.map((l) => ({ id: l.id, label: l.code, keywords: l.code })),
    ],
    [lists, locale],
  );

  const sourceFilterOptions = useMemo(
    () => [
      { id: "", label: tp(locale, "pricing.history.source") },
      {
        id: "price_list_manual",
        label: tp(locale, "pricing.source.manual"),
      },
      { id: "bulk_update", label: tp(locale, "pricing.source.bulk") },
      { id: "auto_reprice", label: tp(locale, "pricing.source.auto") },
    ],
    [locale],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((row) => {
      if (listId && row.priceListId !== listId) return false;
      if (source && row.source !== source) return false;
      if (period) {
        const at = new Date(row.at);
        if (Number.isNaN(at.getTime()) || !isInRange(at, period.start, period.end)) {
          return false;
        }
      }
      if (!q) return true;
      return [row.itemCode, row.priceListCode, row.summaryEn, row.summaryAr]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [history, listId, source, period, query]);

  function handleExport() {
    const csv = exportPriceHistoryCsv(filtered, locale);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-price-history-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tp(locale, "pricing.history.toast.exported"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tp(locale, "pricing.history.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tp(locale, "pricing.history.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filtered.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tp(locale, "pricing.history.export")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-[var(--am-border-default)] p-3">
          <input
            className={`${inputClass} min-w-[12rem] flex-1`}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <SearchableEntitySelect
            className={`${inputClass} w-auto min-w-[10rem]`}
            label={tp(locale, "pricing.history.list")}
            value={listId}
            onChange={setListId}
            options={listFilterOptions}
            placeholder={tp(locale, "pricing.history.list")}
            searchPlaceholder={to(locale, "ops.search")}
          />
          <SearchableEntitySelect
            className={`${inputClass} w-auto min-w-[10rem]`}
            label={tp(locale, "pricing.history.source")}
            value={source}
            onChange={(id) => setSource(id as PriceHistorySource | "")}
            options={sourceFilterOptions}
            placeholder={tp(locale, "pricing.history.source")}
            searchPlaceholder={to(locale, "ops.search")}
          />
        </div>
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <table className="w-full min-w-[48rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.at")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.list")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.item")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.previous")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.new")}</th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "التغيّر %" : "Change %"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "سعر صرف سابق" : "Prev FX"}
                </th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "سعر صرف جديد" : "New FX"}
                </th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.source")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.history.user")}</th>
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "السبب" : "Reason"}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => {
                const pct =
                  row.previousPrice != null && row.previousPrice !== 0
                    ? Math.round(
                        ((row.newPrice - row.previousPrice) /
                          row.previousPrice) *
                          10000,
                      ) / 100
                    : null;
                return (
                <tr
                  key={row.id}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2.5 whitespace-nowrap" dir="ltr">
                    {formatDateTime(row.at, locale)}
                  </td>
                  <td className="px-3 py-2.5" dir="ltr">
                    {row.priceListCode}
                  </td>
                  <td className="px-3 py-2.5" dir="ltr">
                    {row.itemCode}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                    {row.previousPrice == null ? "—" : row.previousPrice}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                    {row.newPrice} {row.currency}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                    {pct == null ? "—" : `${pct}%`}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                    {row.previousFxEgpPerUsd == null
                      ? "—"
                      : row.previousFxEgpPerUsd}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                    {row.newFxEgpPerUsd == null ? "—" : row.newFxEgpPerUsd}
                  </td>
                  <td className="px-3 py-2.5">
                    {priceHistorySourceLabel(locale, row.source)}
                  </td>
                  <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">
                    {locale === "ar" ? row.userNameAr : row.userNameEn}
                  </td>
                  <td className="px-3 py-2.5 text-[var(--am-text-secondary)] max-w-[14rem] truncate">
                    {locale === "ar" ? row.summaryAr : row.summaryEn}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </PageSurface>

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tp(locale, "pricing.history.import")}
        size="md"
        footer={
          <button
            type="button"
            className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
            onClick={() => setImportNote(false)}
          >
            {to(locale, "ops.cancel")}
          </button>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tp(locale, "pricing.history.importSoon")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function PriceHistoryDirectory() {
  return (
    <ToastProvider>
      <PriceHistoryInner />
    </ToastProvider>
  );
}