"use client";

import { CalendarDays } from "lucide-react";

import { formatDisplayDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/** Live calendar date for topbar chrome (client-reference date pill). */
export function TopbarDate() {
  const { locale } = useLocale();
  /* Egypt TZ formatter — suppressHydrationWarning covers SSR/client clock skew. */
  const label = formatDisplayDate(new Date(), locale);

  return (
    <div
      className="hidden max-w-[260px] items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--am-text-primary)] shadow-[var(--am-shadow-card)] lg:flex"
      title={label}
    >
      <CalendarDays className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <span className="min-w-0 truncate whitespace-nowrap" dir="auto" suppressHydrationWarning>
        {label}
      </span>
    </div>
  );
}
