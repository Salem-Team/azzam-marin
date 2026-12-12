"use client";

"use no memo";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  BadgeCheck,
  Building2,
  CalendarClock,
  CircleAlert,
  FileText,
  Languages,
  Landmark,
  Mail,
  Phone,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  Field,
  inputClass,
  SaveBar,
  SettingsHistoryCard,
  SettingsPage,
} from "@/components/settings/settings-shared";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { SegmentedTabs } from "@/components/warehouses/warehouses-shared";
import { tsx, type SettingsHubKey } from "@/i18n/settings-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import { updateCompanySettings, useCompanySettings } from "@/lib/settings/company-settings-store";
import {
  COMPANY_FIELDS,
  companyCompleteness,
  settingsEvents,
  validateCompany,
  type CompanyField,
} from "@/lib/settings/settings-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

type Draft = Record<CompanyField, string>;

const FIELD_LABEL: Record<CompanyField, SettingsHubKey> = {
  nameEn: "sx.co.nameEn",
  nameAr: "sx.co.nameAr",
  addressEn: "sx.co.addressEn",
  addressAr: "sx.co.addressAr",
  phone: "sx.co.phone",
  email: "sx.co.email",
  taxId: "sx.co.taxId",
};

function CompanyInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const company = useCompanySettings();
  const activity = useClientActivity();
  const saved: Draft = useMemo(
    () => Object.fromEntries(COMPANY_FIELDS.map((f) => [f, company[f] ?? ""])) as Draft,
    [company],
  );
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const [submitted, setSubmitted] = useState(false);
  const [previewLang, setPreviewLang] = useState<Locale>(locale);

  const draft: Draft = { ...saved, ...edits };
  const dirty = COMPANY_FIELDS.some((f) => draft[f] !== saved[f]);
  const errors = validateCompany(draft);
  const hasErrors = Object.keys(errors).length > 0;
  const savedComp = companyCompleteness(saved);
  const draftComp = companyCompleteness(draft);
  const history = useMemo(() => settingsEvents(activity, ["company_settings"], 6), [activity]);

  const err = (f: CompanyField) => ((submitted || edits[f] !== undefined) && errors[f] ? tsx(locale, `sx.err.${errors[f]}` as SettingsHubKey) : null);

  function set(f: CompanyField, v: string) {
    setEdits((e) => ({ ...e, [f]: v }));
  }

  function save() {
    setSubmitted(true);
    if (hasErrors) return;
    updateCompanySettings(Object.fromEntries(COMPANY_FIELDS.map((f) => [f, draft[f].trim()])) as Draft);
    setEdits({});
    setSubmitted(false);
    toast.push(tsx(locale, "sx.saved"));
  }

  function input(f: CompanyField, opts: { dir?: "ltr" | "rtl"; type?: string; icon?: typeof Mail; textarea?: boolean } = {}) {
    const id = `co-${f}`;
    const e = err(f);
    const Icon = opts.icon;
    const required = f === "nameEn" || f === "nameAr";
    return (
      <Field id={id} label={tsx(locale, FIELD_LABEL[f])} required={required} error={e}>
        {opts.textarea ? (
          <textarea
            id={id}
            rows={2}
            dir={opts.dir}
            value={draft[f]}
            onChange={(ev) => set(f, ev.target.value)}
            aria-invalid={Boolean(e)}
            className={cn(inputClass(e), "h-auto resize-y py-2")}
          />
        ) : (
          <div className="relative">
            {Icon ? <Icon className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden /> : null}
            <input
              id={id}
              type={opts.type ?? "text"}
              dir={opts.dir}
              value={draft[f]}
              onChange={(ev) => set(f, ev.target.value)}
              aria-invalid={Boolean(e)}
              className={cn(inputClass(e), Icon && "ps-8")}
            />
          </div>
        )}
      </Field>
    );
  }

  return (
    <SettingsPage
      icon={Building2}
      title={tsx(locale, "sx.co.title")}
      subtitle={tsx(locale, "sx.co.tagline")}
      kpiCount={4}
      kpis={
        <>
          <KpiTile icon={BadgeCheck} tone={savedComp.pct === 100 ? "green" : "blue"} label={tsx(locale, "sx.co.kpi.complete")} value={`${savedComp.pct}%`} footer={`${savedComp.filled}/${savedComp.total} ${tsx(locale, "sx.co.kpi.completeFoot")}`} />
          <KpiTile
            icon={CircleAlert}
            tone={savedComp.missing.length ? "orange" : "green"}
            valueTone={savedComp.missing.length ? "orange" : "neutral"}
            label={tsx(locale, "sx.co.kpi.missing")}
            value={formatCount(savedComp.missing.length, locale)}
            footer={savedComp.missing.length ? savedComp.missing.map((f) => tsx(locale, FIELD_LABEL[f])).join(" · ") : tsx(locale, "sx.co.kpi.missingNone")}
          />
          <KpiTile icon={Languages} tone="purple" label={tsx(locale, "sx.co.kpi.languages")} value="2" footer={tsx(locale, "sx.co.kpi.languagesFoot")} />
          <KpiTile icon={CalendarClock} tone="blue" valueTone="neutral" label={tsx(locale, "sx.co.kpi.updated")} value={formatDateTime(company.updatedAt, locale)} footer={tsx(locale, "sx.local")} />
        </>
      }
      honesty={tsx(locale, "sx.co.honesty")}
    >
      <div className="am-set-split-grid">
        <div>
          <DashboardCard
            title={tsx(locale, "sx.co.identity")}
            icon={<Building2 className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="h-full"
            bodyClassName="flex flex-col gap-4 p-3.5"
          >
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  save();
                }
              }}
              className="flex flex-col gap-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {input("nameEn", { dir: "ltr" })}
                {input("nameAr", { dir: "rtl" })}
                {input("addressEn", { dir: "ltr", textarea: true })}
                {input("addressAr", { dir: "rtl", textarea: true })}
              </div>
              <fieldset className="border-t border-[var(--am-border-default)] pt-3.5">
                <legend className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--am-text-primary)]">
                  <Phone className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
                  {tsx(locale, "sx.co.contact")}
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {input("phone", { dir: "ltr", type: "tel", icon: Phone })}
                  {input("email", { dir: "ltr", type: "email", icon: Mail })}
                </div>
              </fieldset>
              <fieldset className="border-t border-[var(--am-border-default)] pt-3.5">
                <legend className="mb-2.5 flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--am-text-primary)]">
                  <Landmark className="size-3.5 text-[var(--am-blue-700)]" aria-hidden />
                  {tsx(locale, "sx.co.legal")}
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">{input("taxId", { dir: "ltr", icon: Landmark })}</div>
              </fieldset>
              <SaveBar
                dirty={dirty}
                onSave={save}
                onDiscard={() => {
                  setEdits({});
                  setSubmitted(false);
                }}
                disabled={submitted && hasErrors}
              />
            </form>
          </DashboardCard>
        </div>

        <div className="flex flex-col gap-3">
          <DashboardCard
            title={tsx(locale, "sx.co.preview")}
            icon={<FileText className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="h-auto !flex-none"
            bodyClassName="flex flex-col gap-3 p-3"
            action={
              <SegmentedTabs<Locale>
                value={previewLang}
                onChange={setPreviewLang}
                label={tsx(locale, "sx.co.preview")}
                options={[
                  { id: "en", label: "EN" },
                  { id: "ar", label: "ع" },
                ]}
              />
            }
          >
            <DocHeaderPreview draft={draft} lang={previewLang} />
            {draftComp.missing.length ? (
              <div className="rounded-[10px] border border-dashed border-[color-mix(in_srgb,var(--am-warning-600)_45%,var(--am-border-default))] px-2.5 py-2">
                <p className="text-[11px] font-bold text-[var(--am-warning-600)]">{tsx(locale, "sx.co.missingList")}</p>
                <ul className="mt-1 flex flex-wrap gap-1">
                  {draftComp.missing.map((f) => (
                    <li key={f}>
                      <label
                        htmlFor={`co-${f}`}
                        className="inline-flex h-6 cursor-pointer items-center rounded-full bg-[var(--am-surface-page)] px-2 text-[11px] font-semibold text-[var(--am-text-secondary)] hover:text-[var(--am-blue-700)]"
                      >
                        {tsx(locale, FIELD_LABEL[f])}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[11px] text-[var(--am-text-muted)]">{tsx(locale, "sx.co.logoNote")}</p>
          </DashboardCard>
          <SettingsHistoryCard events={history} entityType="company_settings" className="!h-auto flex-1" />
        </div>
      </div>
    </SettingsPage>
  );
}

/** How the header block of a printed document reads in one language. */
function DocHeaderPreview({ draft, lang }: { draft: Draft; lang: Locale }) {
  const ar = lang === "ar";
  const name = (ar ? draft.nameAr : draft.nameEn).trim();
  const address = (ar ? draft.addressAr : draft.addressEn).trim();
  return (
    <div
      dir={ar ? "rtl" : "ltr"}
      lang={lang}
      className="overflow-hidden rounded-[10px] border border-[var(--am-border-default)] bg-white text-[#0b1f3a] shadow-[var(--am-shadow-sm)]"
    >
      <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--am-navy-900)] px-3.5 py-3">
        <div className="min-w-0">
          <p className={cn("text-[14px] font-extrabold leading-tight", !name && "text-[#94a3b8]")}>{name || (ar ? "اسم الشركة" : "Company name")}</p>
          <p className={cn("mt-1 whitespace-pre-line text-[10.5px] leading-snug", address ? "text-[#475569]" : "text-[#94a3b8]")}>
            {address || (ar ? "العنوان" : "Address")}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 text-[10.5px] text-[#475569]">
            {draft.phone.trim() ? <span dir="ltr">{draft.phone.trim()}</span> : null}
            {draft.email.trim() ? <span dir="ltr">{draft.email.trim()}</span> : null}
          </p>
          {draft.taxId.trim() ? (
            <p className="mt-0.5 text-[10.5px] text-[#475569]">
              {ar ? "رقم التسجيل الضريبي" : "Tax reg. no."}: <span dir="ltr">{draft.taxId.trim()}</span>
            </p>
          ) : null}
        </div>
        <Image src="/brand/azzam-marine-logo.png" alt="AZZAM MARINE" width={72} height={72} className="h-auto w-[64px] shrink-0 object-contain" />
      </div>
      <div className="flex items-center justify-between bg-[#f1f5fb] px-3.5 py-1.5 text-[10.5px] font-bold">
        <span>{ar ? "فاتورة بيع" : "Sales invoice"}</span>
        <span dir="ltr" className="font-mono">
          INV-0018-2026
        </span>
      </div>
    </div>
  );
}

export function CompanyHub() {
  return (
    <ToastProvider>
      <CompanyInner />
    </ToastProvider>
  );
}
