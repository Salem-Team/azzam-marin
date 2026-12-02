"use client";

import { Languages } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { LanguageSelector } from "@/components/layout/topbar/language-selector";
import { ts } from "@/i18n/settings";
import { useLocale } from "@/providers/locale-provider";
export function LanguagesSettingsWorkspace() {
  const { locale } = useLocale();

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">{ts(locale, "set.lang.title")}</h1>
        <p className="mt-1 max-w-2xl text-[12px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.lang.hint")}
        </p>
      </div>
      <PageSurface fill={false} className="flex flex-col gap-4 p-4 md:p-5">
        <p className="text-[13px] text-[var(--am-text-primary)]">
          {ts(locale, "set.lang.shellNote")}
        </p>
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ts(locale, "set.lang.preferenceNote")}
        </p>
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-base)] p-4">
          <Languages className="size-5 text-[var(--am-interaction)]" aria-hidden />
          <span className="text-[12.5px] font-semibold">
            {ts(locale, "set.lang.useHeader")}
          </span>
          <div className="ms-auto">
            <LanguageSelector />
          </div>
        </div>
      </PageSurface>
    </PageFrame>
  );
}