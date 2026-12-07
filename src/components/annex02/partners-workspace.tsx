"use client";

import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ta2 } from "@/i18n/annex02";
import {
  appendContribution,
  createPartner,
  EMPTY_PARTNER_FORM,
  usePartners,
  usePostedPartnerCapitalTotal,
} from "@/lib/partners-capital-store";
import { useLocale } from "@/providers/locale-provider";
import type { PartnerFormValues } from "@/types/partner-capital";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function PartnersInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const partners = usePartners();
  const capitalTotal = usePostedPartnerCapitalTotal();
  const [form, setForm] = useState<PartnerFormValues>({
    ...EMPTY_PARTNER_FORM,
    entryDate: "2026-01-01",
  });
  const [contribPartnerId, setContribPartnerId] = useState("");
  const [contribAmount, setContribAmount] = useState("");

  function submitPartner() {
    try {
      const created = createPartner(form);
      setForm({ ...EMPTY_PARTNER_FORM, entryDate: form.entryDate });
      setContribPartnerId(created.id);
      toast.push(locale === "ar" ? "تمت الإضافة" : "Partner added");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "error");
    }
  }

  function submitContribution() {
    try {
      appendContribution({
        partnerId: contribPartnerId,
        amount: Number(contribAmount),
      });
      setContribAmount("");
      toast.push(locale === "ar" ? "مساهمة مسجّلة" : "Contribution recorded");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "error");
    }
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ta2(locale, "annex02.ptr.title")}</h1>
        <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.ptr.hint")}
        </p>
      </div>

      <p className="text-[13px] text-[var(--am-text-secondary)]">
        {ta2(locale, "annex02.ptr.capitalTotal")}:{" "}
        <span dir="ltr">{capitalTotal.toLocaleString("en-US")}</span> EGP
      </p>

      <PageSurface fill={false} className="p-4 md:p-5">
        <h2 className="text-[13px] font-semibold">{ta2(locale, "annex02.ptr.create")}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.code")}
            <input
              className={inputClass}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.nameEn")}
            <input
              className={inputClass}
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.nameAr")}
            <input
              className={inputClass}
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            />
          </label>
        </div>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring mt-4"
          onClick={submitPartner}
        >
          {ta2(locale, "annex02.ptr.create")}
        </button>
      </PageSurface>

      {partners.length > 0 ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <h2 className="text-[13px] font-semibold">{ta2(locale, "annex02.ptr.contribute")}</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <select
              className={`${inputClass} max-w-xs`}
              value={contribPartnerId}
              onChange={(e) => setContribPartnerId(e.target.value)}
            >
              <option value="">—</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {locale === "ar" ? p.nameAr : p.nameEn} ({p.code})
                </option>
              ))}
            </select>
            <input
              className={`${inputClass} max-w-[160px]`}
              type="number"
              min={0}
              dir="ltr"
              placeholder={ta2(locale, "annex02.ptr.amount")}
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
            />
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={submitContribution}
            >
              {ta2(locale, "annex02.ptr.contribute")}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.ownership")}
          </p>
        </PageSurface>
      ) : (
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.ptr.empty")}
        </p>
      )}

      {partners.length > 0 ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <ul className="flex flex-col gap-2">
            {partners.map((p) => (
              <li
                key={p.id}
                className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2 text-[13px]"
              >
                <span dir="ltr" className="font-medium">
                  {p.code}
                </span>
                <span className="mx-2">—</span>
                {locale === "ar" ? p.nameAr : p.nameEn}
              </li>
            ))}
          </ul>
        </PageSurface>
      ) : null}
    </PageFrame>
  );
}

export function PartnersWorkspace() {
  return (
    <ToastProvider>
      <PartnersInner />
    </ToastProvider>
  );
}