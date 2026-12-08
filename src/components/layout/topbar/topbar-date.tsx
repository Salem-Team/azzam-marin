"use client";

import { CalendarDays } from "lucide-react";
import { useSyncExternalStore } from "react";

import { formatDisplayDate } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

const subscribeNoop = () => () => {};
const getNow = () => Date.now();
const getServerNow = () => 0;

/** Live calendar date for topbar chrome — client clock after mount. */
export function TopbarDate() {
  const { locale } = useLocale();
  const tick = useSyncExternalStore(subscribeNoop, getNow, getServerNow);
  const label =
    tick === 0
      ? "—"
      : formatDisplayDate(new Date(tick), locale);

  return (
    <div
      className="hidden items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--am-text-secondary)] lg:flex"
      title={label}
    >
      <CalendarDays className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <span dir="ltr" className="max-w-[220px] truncate whitespace-nowrap">
        {label}
      </span>
    </div>
  );
}
