"use client";

"use no memo";

import { useMemo } from "react";
import { ArrowLeftRight, Check, Globe2, Languages, ListChecks, PilcrowLeft, PilcrowRight, Sparkles } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { SettingsPage } from "@/components/settings/settings-shared";
import { ar as AR_DICT } from "@/i18n/ar";
import { en as EN_DICT } from "@/i18n/en";
import { tsx } from "@/i18n/settings-hub";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import { translationCoverage } from "@/lib/settings/settings-hub";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

const SAMPLE_AT = "2026-12-12T13:45:00.000Z";

export function LanguagesHub() {
  const { locale, dir, setLocale } = useLocale();
  const coverage = useMemo(() => translationCoverage(EN_DICT, AR_DICT), []);
  const same = coverage.keys - coverage.translated - coverage.missing;

  return (
    <SettingsPage
      icon={Languages}
      title={tsx(locale, "sx.lg.title")}
      subtitle={tsx(locale, "sx.lg.tagline")}
      kpiCount={4}
      kpis={
        <>
          <KpiTile icon={Globe2} tone="blue" label={tsx(locale, "sx.lg.kpi.languages")} value="2" footer={tsx(locale, "sx.lg.kpi.languagesFoot")} />
          <KpiTile icon={Languages} tone="green" valueTone="neutral" label={tsx(locale, "sx.lg.kpi.current")} value={locale === "ar" ? "العربية" : "English"} footer={locale.toUpperCase()} />
          <KpiTile
            icon={dir === "rtl" ? PilcrowLeft : PilcrowRight}
            tone="purple"
            label={tsx(locale, "sx.lg.kpi.dir")}
            value={dir.toUpperCase()}
            footer={tsx(locale, dir === "rtl" ? "sx.lg.rtl" : "sx.lg.ltr")}
          />
          <KpiTile icon={ListChecks} tone="orange" valueTone="neutral" label={tsx(locale, "sx.lg.kpi.coverage")} value={`${coverage.pct}%`} footer={`${formatCount(coverage.keys, locale)} ${tsx(locale, "sx.lg.kpi.coverageFoot")}`} />
        </>
      }
    >
      <div className="am-set-pair-grid">
        {(["ar", "en"] as Locale[]).map((l) => (
          <LanguageCard key={l} lang={l} active={locale === l} onUse={() => setLocale(l)} />
        ))}
      </div>

      <div className="am-set-pair-grid">
        <div>
          <DashboardCard title={tsx(locale, "sx.lg.prefs")} icon={<Sparkles className="size-[18px]" aria-hidden />} headerTone="plain" className="h-full" bodyClassName="p-3.5">
            <ul className="flex flex-col gap-2.5">
              {(["sx.lg.pref1", "sx.lg.pref2", "sx.lg.pref3", "sx.lg.pref4"] as const).map((k, i) => (
                <li key={k} className="flex items-start gap-2.5">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[11px] font-extrabold text-[var(--am-blue-700)]">{i + 1}</span>
                  <span className="text-[12.5px] leading-snug text-[var(--am-text-secondary)]">{tsx(locale, k)}</span>
                </li>
              ))}
            </ul>
          </DashboardCard>
        </div>
        <div>
          <DashboardCard title={tsx(locale, "sx.lg.coverage")} icon={<ListChecks className="size-[18px]" aria-hidden />} headerTone="plain" className="h-full" bodyClassName="flex flex-col gap-3 p-3.5">
            <div className="flex items-baseline gap-2">
              <span className="text-[28px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {coverage.pct}%
              </span>
              <span className="text-[12px] text-[var(--am-text-muted)]">
                {formatCount(coverage.translated, locale)} / {formatCount(coverage.keys, locale)}
              </span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-border-default)]" role="img" aria-label={`${coverage.pct}%`}>
              <span className="h-full bg-[var(--am-success-600)]" style={{ width: `${(coverage.translated / Math.max(1, coverage.keys)) * 100}%` }} />
              <span className="h-full bg-[var(--am-blue-700)] opacity-40" style={{ width: `${(same / Math.max(1, coverage.keys)) * 100}%` }} />
              <span className="h-full bg-[var(--am-danger-600)]" style={{ width: `${(coverage.missing / Math.max(1, coverage.keys)) * 100}%` }} />
            </div>
            <dl className="grid grid-cols-3 gap-2 text-[11.5px]">
              {[
                { k: "sx.lg.translated" as const, v: coverage.translated, c: "bg-[var(--am-success-600)]" },
                { k: "sx.lg.same" as const, v: same, c: "bg-[var(--am-blue-700)] opacity-40" },
                { k: "sx.lg.missingAr" as const, v: coverage.missing, c: "bg-[var(--am-danger-600)]" },
              ].map((x) => (
                <div key={x.k} className="rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5">
                  <dt className="flex items-center gap-1.5 text-[var(--am-text-muted)]">
                    <span className={cn("size-2 rounded-full", x.c)} aria-hidden />
                    {tsx(locale, x.k)}
                  </dt>
                  <dd className="mt-0.5 text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(x.v, locale)}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-[var(--am-text-muted)]">{tsx(locale, "sx.lg.coverageNote")}</p>
          </DashboardCard>
        </div>
      </div>
    </SettingsPage>
  );
}

function LanguageCard({ lang, active, onUse }: { lang: Locale; active: boolean; onUse: () => void }) {
  const { locale } = useLocale();
  const rtl = lang === "ar";
  return (
    <div>
      <section
        className={cn(
          "flex h-full flex-col gap-3 rounded-[12px] border bg-[var(--am-surface-raised)] p-4 shadow-[var(--am-shadow-sm)] am-transition-colors",
          active ? "border-[var(--am-blue-700)] shadow-[0_0_0_1px_var(--am-blue-700)]" : "border-[var(--am-border-default)]",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-12 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,var(--am-navy-900),var(--am-blue-700))] text-[18px] font-extrabold text-white" lang={lang}>
              {rtl ? "ع" : "En"}
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-[var(--am-text-primary)]" lang={lang}>
                {rtl ? "العربية" : "English"}
              </h2>
              <p className="flex items-center gap-1 text-[11.5px] text-[var(--am-text-muted)]">
                <ArrowLeftRight className="size-3" aria-hidden />
                {tsx(locale, rtl ? "sx.lg.rtl" : "sx.lg.ltr")} · <span dir="ltr">{rtl ? "RTL" : "LTR"}</span>
              </p>
            </div>
          </div>
          {active ? (
            <span className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--am-blue-100)] px-2.5 text-[11.5px] font-bold text-[var(--am-blue-700)]">
              <Check className="size-3.5" aria-hidden />
              {tsx(locale, "sx.lg.inUse")}
            </span>
          ) : (
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onUse}>
              {tsx(locale, "sx.lg.use")}
            </button>
          )}
        </div>
        <div dir={rtl ? "rtl" : "ltr"} lang={lang} className="mt-auto rounded-[10px] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-muted)]">{tsx(lang, "sx.lg.sample")}</p>
          <p className="mt-1 text-[13px] font-semibold text-[var(--am-text-primary)]">{tsx(lang, "sx.lg.sampleText")}</p>
          <p className="mt-0.5 text-[11.5px] tabular-nums text-[var(--am-text-secondary)]">{formatDateTime(SAMPLE_AT, lang)}</p>
        </div>
      </section>
    </div>
  );
}
