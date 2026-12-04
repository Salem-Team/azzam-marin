"use client";

import { useSyncExternalStore } from "react";

import { MOCK_USER } from "@/config/mock-shell";
import { PRODUCT_DISPLAY_TIMEZONE } from "@/lib/format";
import type { TranslationKey } from "@/types/navigation";
import { useLocale } from "@/providers/locale-provider";

function subscribe() {
  return () => {};
}

type GreetingPeriod = "morning" | "afternoon" | "evening" | "night";

function greetingPeriod(now: Date): GreetingPeriod {
  const hourPart = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: PRODUCT_DISPLAY_TIMEZONE,
  })
    .formatToParts(now)
    .find((part) => part.type === "hour")?.value;
  const hour = Number(hourPart ?? 0);

  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

const GREETING_KEYS: Record<GreetingPeriod, TranslationKey> = {
  morning: "shell.greeting.morning",
  afternoon: "shell.greeting.afternoon",
  evening: "shell.greeting.evening",
  night: "shell.greeting.night",
};

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

/** Warm topbar greeting — replaces the calendar day label. */
export function TopbarGreeting() {
  const { locale, t } = useLocale();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  const name = firstName(locale === "ar" ? MOCK_USER.nameAr : MOCK_USER.name);

  if (!mounted) {
    return (
      <p
        aria-hidden
        className="hidden whitespace-nowrap text-[12.5px] font-semibold text-[var(--am-text-secondary)] xl:inline"
      >
        {"\u00a0"}
      </p>
    );
  }

  const greeting = t(GREETING_KEYS[greetingPeriod(new Date())]);
  const label =
    locale === "ar" ? `${greeting}، ${name}` : `${greeting}, ${name}`;

  return (
    <p
      className="hidden max-w-[11rem] shrink-0 truncate text-[12.5px] font-semibold text-[var(--am-text-secondary)] xl:inline xl:max-w-none"
      title={label}
    >
      {label}
    </p>
  );
}
