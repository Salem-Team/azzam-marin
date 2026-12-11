"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Download, Plus, Upload } from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import {
  FinanceEmptyState,
  financeNestedTableClass,
  financeNestedTheadClass,
} from "@/components/finance/finance-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif } from "@/i18n/import-finance";
import { to } from "@/i18n/ops";
import {
  isoDateInRange,
  resolveDatePreset,
  type DateRangeValue,
} from "@/lib/date-range";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  CashboxError,
  createCashbox,
  exportCashboxesCsv,
  useCashboxes,
} from "@/lib/cashboxes-store";
import { useLocale } from "@/providers/locale-provider";

function Inner() {
  const { locale } = useLocale();
  const toast = useToast();
  const boxes = useCashboxes();
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [period, setPeriod] = useState<DateRangeValue>(() =>
    resolveDatePreset("last30"),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [code, setCode] = useState("CB2");
  const [nameEn, setNameEn] = useState("Branch cashbox");
  const [nameAr, setNameAr] = useState("صندوق الفرع");
  const [opening, setOpening] = useState("0");
  const [currency, setCurrency] = useState<"USD" | "EGP">("USD");

  function save() {
    try {
      createCashbox({
        code,
        nameEn,
        nameAr,
        currency,
        status: "active",
        openingBalance: opening,
      });
      toast.push(to(locale, "ops.saveSuccess"));
      setOpen(false);
    } catch (e) {
      toast.push(
        e instanceof CashboxError ? e.code : to(locale, "ops.saveError"),
        "error",
      );
    }
  }

  const filteredBoxes = useMemo(() => boxes, [boxes]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="am-text-page-title">{tif(locale, "cb.title")}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={period} onChange={setPeriod} />
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="size-3.5" aria-hidden />
            {tif(locale, "cb.import")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--secondary"
            onClick={() => {
              const blob = new Blob([exportCashboxesCsv(boxes)], {
                type: "text/csv",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "cashboxes.csv";
              a.click();
              URL.revokeObjectURL(url);
              toast.push(tif(locale, "cb.toast.exported"));
            }}
          >
            <Download className="size-3.5" aria-hidden />
            {tif(locale, "cb.export")}
          </button>
          <button
            type="button"
            className="am-btn am-btn--primary"
            onClick={() => setOpen(true)}
          >
            <Plus className="size-3.5" aria-hidden />
            {tif(locale, "cb.add")}
          </button>
        </div>
      </div>
      <PageSurface fill={false}>
        {filteredBoxes.length === 0 ? (
          <FinanceEmptyState
            message={tif(locale, "cb.empty")}
            actionLabel={tif(locale, "cb.add")}
            onAction={() => setOpen(true)}
          />
        ) : (
          <ul className="divide-y divide-[var(--am-border-default)]">
            {filteredBoxes.map((b) => {
              const expanded = expandedId === b.id;
              const movements = b.movements.filter((m) => {
                if (!period) return true;
                return isoDateInRange(m.at, period);
              });
              return (
                <li key={b.id}>
                  <button
                    type="button"
                    className="am-focus-ring flex w-full items-center gap-2 px-3 py-2.5 text-start text-[12.5px]"
                    onClick={() =>
                      setExpandedId((id) => (id === b.id ? null : b.id))
                    }
                    aria-expanded={expanded}
                  >
                    {expanded ? (
                      <ChevronDown className="size-3.5 shrink-0" aria-hidden />
                    ) : (
                      <ChevronRight className="size-3.5 shrink-0 rtl:rotate-180" aria-hidden />
                    )}
                    <span className="font-mono" dir="ltr">
                      {b.code}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[var(--am-text-secondary)]">
                      {locale === "ar" ? b.nameAr : b.nameEn}
                    </span>
                    <span className="font-semibold tabular-nums" dir="ltr">
                      {formatMoney(b.balance, b.currency, locale)}
                    </span>
                  </button>
                  {expanded ? (
                    <div className="border-t border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_55%,var(--am-surface-raised))] px-3 py-2">
                      <p className="mb-2 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                        {tif(locale, "cb.movements")}
                      </p>
                      {movements.length === 0 ? (
                        <p className="py-3 text-center text-[12px] text-[var(--am-text-muted)]">
                          {tif(locale, "cb.movementsEmpty")}
                        </p>
                      ) : (
                        <table className={financeNestedTableClass}>
                          <thead className={financeNestedTheadClass}>
                            <tr>
                              <th className="px-2 py-1 text-start">
                                {tif(locale, "cb.col.when")}
                              </th>
                              <th className="px-2 py-1 text-start">
                                {tif(locale, "cb.col.ref")}
                              </th>
                              <th className="px-2 py-1 text-end">
                                {tif(locale, "cb.col.amount")}
                              </th>
                              <th className="px-2 py-1 text-end">
                                {tif(locale, "cb.col.balanceAfter")}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {movements.map((m) => (
                              <tr
                                key={m.id}
                                className="border-t border-[var(--am-border-default)]"
                              >
                                <td className="px-2 py-1.5" dir="ltr">
                                  {formatDateTime(m.at, locale)}
                                </td>
                                <td className="px-2 py-1.5 font-mono text-[11px]" dir="ltr">
                                  {m.referenceId || "—"}
                                </td>
                                <td
                                  className={`px-2 py-1.5 text-end tabular-nums ${
                                    m.amount < 0
                                      ? "text-[var(--am-danger-600)]"
                                      : "text-[var(--am-success-600)]"
                                  }`}
                                  dir="ltr"
                                >
                                  {formatMoney(m.amount, b.currency, locale)}
                                </td>
                                <td
                                  className="px-2 py-1.5 text-end tabular-nums"
                                  dir="ltr"
                                >
                                  {formatMoney(
                                    m.balanceAfter,
                                    b.currency,
                                    locale,
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </PageSurface>
      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title={tif(locale, "cb.add")}
      >
        <div className="flex flex-col gap-2">
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            aria-label={tif(locale, "cb.code")}
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            aria-label="Name EN"
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            aria-label="Name AR"
          />
          <SearchableEntitySelect
            className="w-full"
            label={tif(locale, "cb.currency")}
            value={currency}
            onChange={(id) => setCurrency(id as "USD" | "EGP")}
            options={[
              { id: "USD", label: "USD" },
              { id: "EGP", label: "EGP" },
            ]}
            searchPlaceholder={
              locale === "ar" ? "بحث في العملة…" : "Search currency…"
            }
          />
          <input
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            dir="ltr"
            aria-label={tif(locale, "cb.opening")}
          />
          <button type="button" className="am-btn am-btn--primary" onClick={save}>
            {to(locale, "ops.save")}
          </button>
        </div>
      </ModalDialog>
      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tif(locale, "cb.import")}
      >
        <p className="text-[13px]">{tif(locale, "cb.importUnavailable")}</p>
      </ModalDialog>
    </PageFrame>
  );
}

export function CashboxesDirectory() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
