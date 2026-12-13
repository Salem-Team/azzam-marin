"use client";

import { useLocale } from "@/providers/locale-provider";

const bar = "rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]";

/**
 * FE-09: shown over the page content until the browser data is read, instead
 * of zero values and "no records" messages computed from empty stores.
 */
export function PageLoadingSkeleton() {
  const { locale } = useLocale();
  return (
    <div
      className="am-page-loading pointer-events-none absolute inset-0 flex flex-col gap-3 animate-pulse motion-reduce:animate-none"
      role="status"
    >
      <span className="sr-only">{locale === "ar" ? "جارٍ تحميل البيانات…" : "Loading data…"}</span>
      <div className={`${bar} h-16 shrink-0`} aria-hidden />
      <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${bar} h-[92px]`} />
        ))}
      </div>
      <div className={`${bar} min-h-[240px] flex-1`} aria-hidden />
    </div>
  );
}
