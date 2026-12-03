"use client";

import { useEffect, useState } from "react";

import { formatDisplayDay } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/** Compact calendar label matching the dashboard reference topbar. */
export function TopbarDate() {
  const { locale, t } = useLocale();
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    setLabel(formatDisplayDay(new Date(), locale));
  }, [locale]);

  if (!label) {
    return (
      <span
        aria-hidden
        className="hidden h-[1.1em] w-[11rem] lg:inline-block"
      />
    );
  }

  return (
    <time
      dateTime={new Date().toISOString().slice(0, 10)}
      aria-label={t("shell.todayDate")}
      dir="ltr"
      className="hidden whitespace-nowrap text-[12.5px] font-semibold text-[var(--am-text-secondary)] lg:inline"
    >
      {label}
    </time>
  );
}
