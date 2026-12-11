"use client";

import { useMemo, useState } from "react";
import { Download, Play, Upload, Zap } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tp } from "@/i18n/pricing";
import { to } from "@/i18n/ops";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import {
  applyAutoReprice,
  AutoRepriceError,
  dryRunAutoReprice,
  useAutoRepriceRules,
} from "@/lib/automatic-repricing-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { useLocale } from "@/providers/locale-provider";
import type { AutoRepricePreviewLine, AutoRepriceRule } from "@/types/pricing";

function AutomaticRepricingInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const rules = useAutoRepriceRules();
  const lists = usePriceLists();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(
    rules[0]?.id ?? null,
  );
  const [preview, setPreview] = useState<AutoRepricePreviewLine[] | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [importNote, setImportNote] = useState(false);
  const [confirmApply, setConfirmApply] = useState(false);

  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      if (period && !isoDateInRange(r.updatedAt.slice(0, 10), period)) return false;
      return true;
    });
  }, [rules, period]);

  const selectedRule =
    filteredRules.find((r) => r.id === selectedRuleId) ?? filteredRules[0];

  function ruleListCode(rule: AutoRepriceRule) {
    return lists.find((l) => l.id === rule.priceListId)?.code ?? rule.priceListId;
  }

  function ruleTypeLabel(rule: AutoRepriceRule) {
    return rule.ruleType === "fx_linked"
      ? tp(locale, "pricing.auto.fxLinked")
      : tp(locale, "pricing.auto.marginOnCost");
  }

  function runDryRun() {
    if (!selectedRule) return;
    try {
      const lines = dryRunAutoReprice(selectedRule.id);
      setPreview(lines);
      setSelectedItemIds(new Set(lines.map((l) => l.itemId)));
    } catch (error) {
      toast.push(
        error instanceof AutoRepriceError && error.code === "missing-cost-fx"
          ? tp(locale, "pricing.auto.fxUnavailable")
          : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  function runApply() {
    if (!selectedRule) return;
    if (!preview || selectedItemIds.size === 0) {
      toast.push(
        locale === "ar"
          ? "حدد أصنافًا من المعاينة قبل التطبيق."
          : "Select items from the preview before applying.",
        "error",
      );
      return;
    }
    setConfirmApply(true);
  }

  function confirmRunApply() {
    if (!selectedRule) return;
    try {
      const lines = applyAutoReprice(selectedRule.id, {
        itemIds: [...selectedItemIds],
      });
      setPreview(lines);
      setSelectedItemIds(new Set(lines.map((l) => l.itemId)));
      toast.push(tp(locale, "pricing.auto.toast.applied"));
    } catch (error) {
      toast.push(
        error instanceof AutoRepriceError && error.code === "missing-cost-fx"
          ? tp(locale, "pricing.auto.fxUnavailable")
          : to(locale, "ops.saveError"),
        "error",
      );
    } finally {
      setConfirmApply(false);
    }
  }

  function togglePreviewItem(itemId: string) {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  function handleExport() {
    const headers =
      locale === "ar"
        ? ["المعرف", "الاسم", "القائمة", "النوع", "الهامش", "نشط"]
        : ["ID", "Name", "List", "Type", "Margin%", "Active"];
    const lines = [headers.join(",")];
    for (const r of filteredRules) {
      const name = locale === "ar" ? r.nameAr : r.nameEn;
      lines.push(
        [
          r.id,
          `"${name.replace(/"/g, '""')}"`,
          ruleListCode(r),
          r.ruleType,
          String(r.marginPct),
          r.active ? "yes" : "no",
        ].join(","),
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-auto-reprice-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{tp(locale, "pricing.auto.title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={() => setImportNote(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tp(locale, "pricing.auto.import")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
            onClick={handleExport}
            disabled={filteredRules.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tp(locale, "pricing.auto.export")}
          </button>
        </div>
      </div>

      <PageSurface fill={false} className="overflow-hidden">
        {filteredRules.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <table className="w-full min-w-[40rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2.5" />
                <th className="px-3 py-2.5">
                  {locale === "ar" ? "القاعدة" : "Rule"}
                </th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.bulk.list")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.auto.ruleType")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.auto.marginPct")}</th>
                <th className="px-3 py-2.5">{tp(locale, "pricing.auto.active")}</th>
                <th className="px-3 py-2.5">{to(locale, "ops.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filteredRules.map((rule) => {
                const name = locale === "ar" ? rule.nameAr : rule.nameEn;
                const selected = selectedRule?.id === rule.id;
                return (
                  <tr
                    key={rule.id}
                    className={`border-t border-[var(--am-border-default)] ${selected ? "bg-[var(--am-surface-page)]" : ""}`}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="radio"
                        name="rule"
                        checked={selected}
                        onChange={() => {
                          setSelectedRuleId(rule.id);
                          setPreview(null);
                        }}
                        className="am-focus-ring"
                      />
                    </td>
                    <td className="px-3 py-2.5 font-semibold">{name}</td>
                    <td className="px-3 py-2.5" dir="ltr">
                      {ruleListCode(rule)}
                    </td>
                    <td className="px-3 py-2.5">{ruleTypeLabel(rule)}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums" dir="ltr">
                      {rule.marginPct}%
                    </td>
                    <td className="px-3 py-2.5">
                      {rule.active ? tp(locale, "pricing.auto.active") : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <button
                          type="button"
                          className="am-focus-ring inline-flex h-8 items-center gap-1 rounded-[var(--am-radius-md)] border px-2 text-[11.5px] font-semibold"
                          onClick={() => {
                            setSelectedRuleId(rule.id);
                            runDryRun();
                          }}
                        >
                          <Play className="size-3" aria-hidden />
                          {tp(locale, "pricing.auto.dryRun")}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </PageSurface>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
          onClick={runDryRun}
          disabled={!selectedRule}
        >
          <Play className="size-3.5" aria-hidden />
          {tp(locale, "pricing.auto.dryRun")}
        </button>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring"
          onClick={runApply}
          disabled={
            !selectedRule ||
            !selectedRule.active ||
            !preview ||
            selectedItemIds.size === 0
          }
        >
          <Zap className="size-3.5" aria-hidden />
          {tp(locale, "pricing.auto.apply")}
        </button>
      </div>

      {preview && preview.length > 0 ? (
        <PageSurface fill={false} className="overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--am-border-default)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
            <span>
              {locale === "ar"
                ? `محدّد ${selectedItemIds.size} من ${preview.length}`
                : `Selected ${selectedItemIds.size} of ${preview.length}`}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="am-focus-ring rounded px-2 py-1 font-semibold text-[var(--am-blue-700)]"
                onClick={() =>
                  setSelectedItemIds(new Set(preview.map((l) => l.itemId)))
                }
              >
                {locale === "ar" ? "تحديد الكل" : "Select all"}
              </button>
              <button
                type="button"
                className="am-focus-ring rounded px-2 py-1 font-semibold"
                onClick={() => setSelectedItemIds(new Set())}
              >
                {locale === "ar" ? "إلغاء التحديد" : "Clear"}
              </button>
            </div>
          </div>
          <table className="w-full min-w-[44rem] text-start text-[12.5px]">
            <thead className="am-table-head">
              <tr>
                <th className="px-3 py-2 w-10">
                  <span className="sr-only">
                    {locale === "ar" ? "تحديد" : "Select"}
                  </span>
                </th>
                <th className="px-3 py-2">{tp(locale, "pricing.history.item")}</th>
                <th className="px-3 py-2">{tp(locale, "pricing.history.previous")}</th>
                <th className="px-3 py-2">{tp(locale, "pricing.auto.proposed")}</th>
                <th className="px-3 py-2">{tp(locale, "pricing.auto.reason")}</th>
              </tr>
            </thead>
            <tbody>
              {preview.map((line) => (
                <tr
                  key={line.itemId}
                  className="border-t border-[var(--am-border-default)]"
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selectedItemIds.has(line.itemId)}
                      onChange={() => togglePreviewItem(line.itemId)}
                      aria-label={line.itemCode}
                    />
                  </td>
                  <td className="px-3 py-2" dir="ltr">
                    {line.itemCode}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {line.previousPrice}
                  </td>
                  <td className="px-3 py-2 font-mono tabular-nums" dir="ltr">
                    {line.proposedPrice} {line.currency}
                  </td>
                  <td className="px-3 py-2 text-[var(--am-text-secondary)]">
                    {locale === "ar" ? line.reasonAr : line.reasonEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </PageSurface>
      ) : preview ? (
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {to(locale, "ops.empty")}
        </p>
      ) : null}

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tp(locale, "pricing.auto.import")}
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
          {tp(locale, "pricing.auto.importSoon")}
        </p>
      </ModalDialog>

      <ModalDialog
        open={confirmApply}
        onClose={() => setConfirmApply(false)}
        title={
          locale === "ar"
            ? "تأكيد تطبيق إعادة التسعير"
            : "Confirm apply reprice"
        }
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border px-3 text-[12.5px] font-semibold"
              onClick={() => setConfirmApply(false)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={confirmRunApply}
            >
              {locale === "ar" ? "تطبيق" : "Apply"}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "سيتم تحديث أسعار القائمة (والكتالوج لقواعد سعر الصرف) بعد التأكيد فقط."
            : "Price list rows (and catalog sell EGP for FX-linked rules) update only after you confirm."}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function AutomaticRepricingDirectory() {
  return (
    <ToastProvider>
      <AutomaticRepricingInner />
    </ToastProvider>
  );
}