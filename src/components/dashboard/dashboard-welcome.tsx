"use client";

import Image from "next/image";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { td } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { useLocale } from "@/providers/locale-provider";

export function DashboardWelcome({
  value,
  onChange,
}: {
  value?: DateRangeValue;
  onChange?: (next: DateRangeValue) => void;
}) {
  const { locale, dir } = useLocale();

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-navy-900)] shadow-[var(--am-shadow-md)]",
        "min-h-[160px] sm:min-h-[180px]",
        "lg:min-h-0 lg:h-[200px] xl:h-[212px]",
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[14px]">
        <Image
          src="/brand/dashboard-welcome-banner.jpg"
          alt=""
          fill
          priority
          className={cn(
            "object-cover",
            "object-[72%_42%] lg:object-[50%_46%]",
          )}
          sizes="(max-width: 1023px) 100vw, (max-width: 1536px) 1100px, 1400px"
        />
        <div
          className="am-welcome-scrim absolute inset-0"
          style={{
            background:
              dir === "rtl"
                ? "linear-gradient(255deg, rgba(7,24,47,0.92) 0%, rgba(11,35,69,0.72) 38%, rgba(7,93,232,0.28) 62%, rgba(7,24,47,0.08) 100%)"
                : "linear-gradient(105deg, rgba(7,24,47,0.92) 0%, rgba(11,35,69,0.72) 38%, rgba(7,93,232,0.28) 62%, rgba(7,24,47,0.08) 100%)",
          }}
        />
      </div>

      <div
        className={cn(
          "relative z-[2] flex h-full items-start justify-between gap-3 px-4 pb-7 pt-3.5",
          "sm:gap-4 sm:px-6 sm:pb-8 sm:pt-[18px]",
          "lg:gap-4 lg:px-7 lg:pb-5 lg:pt-5",
        )}
      >
        <div className="flex min-w-0 max-w-xl flex-1 items-center gap-3.5 sm:gap-4">
          <div className="relative hidden size-[72px] shrink-0 overflow-hidden rounded-full border-[3px] border-white/85 bg-white shadow-[0_8px_24px_rgba(7,24,47,0.28)] sm:block lg:size-[84px]">
            <Image
              src="/brand/azzam-marine-logo.png"
              alt="AZZAM MARINE"
              fill
              className="object-contain p-1.5"
              sizes="84px"
              priority
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              AZZAM MARINE
            </p>
            <h1 className="mt-1 text-[17px] font-bold leading-tight tracking-tight text-white sm:text-[20px] lg:text-[22px]">
              {td(locale, "welcome.tagline")}
            </h1>
            <p className="mt-1.5 text-[12.5px] font-medium text-white/85 sm:text-[13px]">
              {td(locale, "welcome.greeting")}
            </p>
          </div>
        </div>

        <div className="relative z-[3] shrink-0">
          <DateRangeFilter value={value} onChange={onChange} tone="onNavy" />
        </div>
      </div>
    </section>
  );
}
