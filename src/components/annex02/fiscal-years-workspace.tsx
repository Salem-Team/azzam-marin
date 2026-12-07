"use client";

import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ta2 } from "@/i18n/annex02";
import { formatIsoDate } from "@/lib/format";
import { executeFiscalClose } from "@/lib/fiscal-close-store";
import {
  createFiscalYear,
  EMPTY_FISCAL_YEAR_FORM,
  useFiscalYears,
} from "@/lib/fiscal-years-store";
import { useLocale } from "@/providers/locale-provider";
import type { FiscalYearFormValues } from "@/types/fiscal-year";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function FiscalYearsInner() {
  const { locale } = useLocale();
  const toast = useToast();
  // Subscribe only — do not call listFiscalYears()/getCurrentFiscalYear() during
  // render (those sync-hydrate localStorage and break SSR hydration).
  const fiscalYears = useFiscalYears();
  const rows = [...fiscalYears].sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );
  // Deterministic selection for SSR/client match (avoid `new Date()` in render).
  const current = [...rows]
    .filter((y) => y.status === "open")
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const [form, setForm] = useState<FiscalYearFormValues>({
    ...EMPTY_FISCAL_YEAR_FORM,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
  });

  function submitCreate() {
    try {
      createFiscalYear(form);
      setForm({ ...EMPTY_FISCAL_YEAR_FORM });
      toast.push(locale === "ar" ? "تمت الإضافة" : "Fiscal year added");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "error";
      toast.push(msg);
    }
  }

  function closeYear(id: string) {
    try {
      executeFiscalClose(id);
      toast.push(locale === "ar" ? "تم الإقفال" : "Year closed");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "error";
      toast.push(msg);
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ta2(locale, "annex02.fy.title")}</h1>
        <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.fy.hint")}
        </p>
        <p className="mt-1 max-w-3xl text-[11px] text-[var(--am-text-tertiary)]">
          {ta2(locale, "annex02.honesty.feLocal")}
        </p>
      </div>

      {current ? (
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.fy.current")}: <span dir="ltr">{current.code}</span> (
          <span dir="ltr">{formatIsoDate(current.startDate)}</span> –{" "}
          <span dir="ltr">{formatIsoDate(current.endDate)}</span>)
        </p>
      ) : null}

      <PageSurface fill={false} className="p-4 md:p-5">
        <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
          {ta2(locale, "annex02.fy.create")}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.fy.code")}
            <input
              className={inputClass}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.fy.nameEn")}
            <input
              className={inputClass}
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.fy.nameAr")}
            <input
              className={inputClass}
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.fy.start")}
            <input
              type="date"
              className={inputClass}
              dir="ltr"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.fy.end")}
            <input
              type="date"
              className={inputClass}
              dir="ltr"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </label>
        </div>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring mt-4"
          onClick={submitCreate}
        >
          {ta2(locale, "annex02.fy.create")}
        </button>
      </PageSurface>

      <PageSurface fill={false} className="p-4 md:p-5">
        {rows.length === 0 ? (
          <p className="text-[13px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.fy.empty")}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {rows.map((fy) => (
              <li
                key={fy.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2"
              >
                <div className="min-w-0">
                  <span className="font-medium" dir="ltr">
                    {fy.code}
                  </span>
                  <span className="mx-2 text-[var(--am-text-tertiary)]">·</span>
                  <span dir="ltr">
                    {formatIsoDate(fy.startDate)} – {formatIsoDate(fy.endDate)}
                  </span>
                  <span className="ms-2 text-[12px] text-[var(--am-text-secondary)]">
                    {fy.status === "closed"
                      ? ta2(locale, "annex02.fy.status.closed")
                      : ta2(locale, "annex02.fy.status.open")}
                  </span>
                </div>
                {fy.status === "open" ? (
                  <button
                    type="button"
                    className="am-btn am-btn--secondary am-focus-ring text-[12px]"
                    onClick={() => closeYear(fy.id)}
                  >
                    {ta2(locale, "annex02.fy.close")}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-[var(--am-text-tertiary)]">
          {ta2(locale, "annex02.fy.closeNote")}
        </p>
      </PageSurface>
    </PageFrame>
  );
}

export function FiscalYearsWorkspace() {
  return (
    <ToastProvider>
      <FiscalYearsInner />
    </ToastProvider>
  );
}