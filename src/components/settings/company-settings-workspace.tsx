"use client";

import Image from "next/image";
import { useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ts } from "@/i18n/settings";
import { to } from "@/i18n/ops";
import {
  updateCompanySettings,
  useCompanySettings,
  type CompanySettingsPatch,
} from "@/lib/settings/company-settings-store";
import { useLocale } from "@/providers/locale-provider";

function toPatch(saved: {
  nameEn: string;
  nameAr: string;
  addressEn: string;
  addressAr: string;
  phone: string;
  email: string;
  taxId: string;
}): CompanySettingsPatch {
  return {
    nameEn: saved.nameEn,
    nameAr: saved.nameAr,
    addressEn: saved.addressEn,
    addressAr: saved.addressAr,
    phone: saved.phone,
    email: saved.email,
    taxId: saved.taxId,
  };
}

function CompanyInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const saved = useCompanySettings();
  // null = follow store (avoids locking SSR defaults into useState).
  const [draft, setDraft] = useState<CompanySettingsPatch | null>(null);
  const form = draft ?? toPatch(saved);
  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  function save() {
    if (!form.nameEn.trim() || !form.nameAr.trim()) return;
    updateCompanySettings(form);
    setDraft(null);
    toast.push(ts(locale, "set.company.saved"));
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ts(locale, "set.company.title")}</h1>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.company.hint")}
        </p>
      </div>
      <PageSurface fill={false} className="p-4 md:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
          <div className="flex shrink-0 flex-col items-center gap-2 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-4">
            <Image
              src={saved.logoPath}
              alt=""
              width={160}
              height={48}
              className="h-12 w-auto object-contain"
            />
            <p className="max-w-[200px] text-center text-[11px] text-[var(--am-text-secondary)]">
              {ts(locale, "set.company.logoNote")}
            </p>
          </div>
          <CompanyFormGrid
            form={form}
            setForm={(next) => setDraft(next)}
            inputClass={inputClass}
            locale={locale}
          />
        </div>
        <div className="mt-4 flex justify-end border-t border-[var(--am-border-default)] pt-4">
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-4 text-[12.5px] font-semibold text-white"
            onClick={save}
          >
            {to(locale, "ops.save")}
          </button>
        </div>
      </PageSurface>
    </PageFrame>
  );
}

function CompanyFormGrid(props: {
  form: CompanySettingsPatch;
  setForm: (f: CompanySettingsPatch) => void;
  inputClass: string;
  locale: import("@/types/i18n").Locale;
}) {
  const { form, setForm, inputClass, locale } = props;
  const fields: {
    key: keyof CompanySettingsPatch;
    label: Parameters<typeof ts>[1];
    multiline?: boolean;
  }[] = [
    { key: "nameEn", label: "set.company.nameEn" },
    { key: "nameAr", label: "set.company.nameAr" },
    { key: "addressEn", label: "set.company.addressEn", multiline: true },
    { key: "addressAr", label: "set.company.addressAr", multiline: true },
    { key: "phone", label: "set.company.phone" },
    { key: "email", label: "set.company.email" },
    { key: "taxId", label: "set.company.taxId" },
  ];
  return (
    <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
      {fields.map(({ key, label, multiline }) => (
        <label key={key} className="flex min-w-0 flex-col gap-1 sm:col-span-1">
          <span className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
            {ts(locale, label)}
          </span>
          {multiline ? (
            <textarea
              className={`${inputClass} min-h-[72px] resize-y`}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              rows={3}
            />
          ) : (
            <input
              className={inputClass}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          )}
        </label>
      ))}
    </div>
  );
}

export function CompanySettingsWorkspace() {
  return (
    <ToastProvider>
      <CompanyInner />
    </ToastProvider>
  );
}