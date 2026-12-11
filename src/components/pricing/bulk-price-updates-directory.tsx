"use client";

import { useMemo, useState } from "react";
import { Download, Play, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tp } from "@/i18n/pricing";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime } from "@/lib/format";
import {
  applyBulkPriceUpdate,
  previewBulkPriceUpdate,
  useBulkPriceUpdateJobs,
} from "@/lib/bulk-price-updates-store";
import { listItems } from "@/lib/items-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { useLocale } from "@/providers/locale-provider";
import type { BulkUpdateMode } from "@/types/pricing";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function BulkPriceUpdatesInner() {
  const { locale } = useLocale();
  const searchPh = locale === "ar" ? "بحث…" : "Search…";
  const emptyPh = locale === "ar" ? "لا نتائج" : "No matches";
  const allLabel = locale === "ar" ? "الكل" : "All";
  const toast = useToast();
  const jobs = useBulkPriceUpdateJobs();
  const lists = usePriceLists();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [listId, setListId] = useState(lists[0]?.id ?? "");
  const [mode, setMode] = useState<BulkUpdateMode>("percent");
  const [value, setValue] = useState("5");
  const [manufacturer, setManufacturer] = useState("all");
  const [category, setCategory] = useState("all");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [importNote, setImportNote] = useState(false);

  const manufacturers = useMemo(() => {
    const set = new Set(
      listItems()
        .map((i) => i.manufacturer?.trim())
        .filter((m): m is string => Boolean(m)),
    );
    return [...set].sort();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(listItems().map((i) => i.mainCategory).filter(Boolean));
    return [...set].sort();
  }, []);

  const listOptions = useMemo(
    () => lists.map((l) => ({ id: l.id, label: l.code, keywords: l.code })),
    [lists],
  );

  const modeOptions = useMemo(
    () => [
      { id: "percent", label: tp(locale, "pricing.bulk.modePercent") },
      { id: "absolute", label: tp(locale, "pricing.bulk.modeAbsolute") },
    ],
    [locale],
  );

  const manufacturerOptions = useMemo(
    () => [
      { id: "all", label: allLabel },
      ...manufacturers.map((m) => ({ id: m, label: m, keywords: m })),
    ],
    [allLabel, manufacturers],
  );

  const categoryOptions = useMemo(
    () => [
      { id: "all", label: allLabel },
      ...categories.map((c) => ({ id: c, label: c, keywords: c })),
    ],
    [allLabel, categories],
  );

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (period && !isoDateInRange(j.createdAt.slice(0, 10), period)) return false;
      return true;
    });
  }, [jobs, period]);

  const selectedJob = filteredJobs.find((j) => j.id === selectedJobId) ?? filteredJobs[0];

  function runPreview() {
    try {
      if (!listId) {
        toast.push(to(locale, "ops.required"), "error");
        return;
      }
      const filteredIds =
        manufacturer !== "all" || category !== "all"
          ? listItems()
              .filter((i) => {
                if (
                  manufacturer !== "all" &&
                  i.manufacturer !== manufacturer
                ) {
                  return false;
                }
                if (category !== "all" && i.mainCategory !== category) {
                  return false;
                }
                return true;
              })
              .map((i) => i.id)
          : undefined;
      const job = previewBulkPriceUpdate({
        priceListId: listId,
        mode,
        value: Number(value) || 0,
        itemIds: filteredIds,
      });
      setSelectedJobId(job.id);
      toast.push(tp(locale, "pricing.bulk.toast.preview"));
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function runApply() {
    if (!selectedJob || selectedJob.status === "applied") return;
    try {
      applyBulkPriceUpdate(selectedJob.id);
      toast.push(tp(locale, "pricing.bulk.toast.applied"));
    } catch {
      toast.push(to(locale, "ops.saveError"), "error");
    }
  }

  function handleExport() {
    const headers =
      locale === "ar"
        ? ["المعرف", "القائمة", "الأسلوب", "القيمة", "الحالة", "الأسطر", "التاريخ"]
        : ["ID", "List", "Mode", "Value", "Status", "Lines", "Created"];
    const lines = [headers.join(",")];
    for (const j of filteredJobs) {
      lines.push(
        [
          j.id,
          j.priceListCode,
          j.mode,
          String(j.value),
          j.status,
          String(j.previewLines.length),
          j.createdAt,
        ].join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-bulk-pricing-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tp(locale, "pricing.bulk.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tp(locale, "pricing.bulk.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filteredJobs.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tp(locale, "pricing.bulk.export")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <label className="block md:col-span-2">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.bulk.list")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={tp(locale, "pricing.bulk.list")}
              value={listId}
              onChange={setListId}
              options={listOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.bulk.mode")}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={tp(locale, "pricing.bulk.mode")}
              value={mode}
              onChange={(id) => setMode(id as BulkUpdateMode)}
              options={modeOptions}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.bulk.value")}
            </span>
            <input
              className={inputClass}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {locale === "ar" ? "الشركة المصنعة" : "Manufacturer"}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={locale === "ar" ? "الشركة المصنعة" : "Manufacturer"}
              value={manufacturer}
              onChange={setManufacturer}
              options={manufacturerOptions}
              placeholder={allLabel}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {locale === "ar" ? "الفئة" : "Category"}
            </span>
            <SearchableEntitySelect
              className={inputClass}
              label={locale === "ar" ? "الفئة" : "Category"}
              value={category}
              onChange={setCategory}
              options={categoryOptions}
              placeholder={allLabel}
              searchPlaceholder={to(locale, "ops.search")}
            />
          </label>
        </div>
        <p className="mt-2 text-[11.5px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "الأصناف المستثناة من إعادة التسعير بسعر الصرف (excludeFromFxReprice) تُتخطى تلقائيًا."
            : "Items marked excludeFromFxReprice are skipped automatically."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="am-btn am-btn--primary am-focus-ring"
            onClick={runPreview}
          >
            <Play className="size-3.5" aria-hidden />
            {tp(locale, "pricing.bulk.preview")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold disabled:opacity-50"
            onClick={runApply}
            disabled={!selectedJob || selectedJob.status === "applied"}
          >
            {tp(locale, "pricing.bulk.apply")}
          </button>
        </div>
      </PageSurface>

      <PageSurface fill={false} className="overflow-hidden">
        {filteredJobs.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <>
            <p className="border-b border-[var(--am-border-default)] px-3 py-2 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
              {tp(locale, "pricing.bulk.status")}
            </p>
            <ul className="max-h-48 divide-y divide-[var(--am-border-default)] overflow-y-auto">
              {filteredJobs.map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    className={`am-focus-ring w-full px-3 py-2 text-start text-[12.5px] ${
                      selectedJob?.id === j.id ? "bg-[var(--am-surface-page)]" : ""
                    }`}
                    onClick={() => setSelectedJobId(j.id)}
                  >
                    <span dir="ltr" className="font-mono text-[11px]">
                      {j.id}
                    </span>{" "}
                    · {j.priceListCode} · {j.mode} {j.value} ·{" "}
                    {j.status === "applied"
                      ? tp(locale, "pricing.bulk.applied")
                      : j.status}{" "}
                    · {j.previewLines.length} {tp(locale, "pricing.bulk.lines")} ·{" "}
                    <span dir="ltr">{formatDateTime(j.createdAt, locale)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </PageSurface>

      {selectedJob && selectedJob.previewLines.length > 0 ? (
        <PageSurface fill={false} className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2">{tp(locale, "pricing.history.item")}</th>
                <th className="px-3 py-2">{tp(locale, "pricing.history.previous")}</th>
                <th className="px-3 py-2">{tp(locale, "pricing.history.new")}</th>
              </tr>
            </thead>
            <tbody>
              {selectedJob.previewLines.map((line) => (
                <tr
                  key={line.itemId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2" dir="ltr">
                    {line.itemCode}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {line.previousPrice}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {line.newPrice} {line.currency}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </PageSurface>
      ) : null}

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tp(locale, "pricing.bulk.import")}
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
          {tp(locale, "pricing.bulk.importSoon")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function BulkPriceUpdatesDirectory() {
  return (
    <ToastProvider>
      <BulkPriceUpdatesInner />
    </ToastProvider>
  );
}