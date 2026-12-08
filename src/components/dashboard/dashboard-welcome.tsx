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
        "relative overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-navy-900)] shadow-[var(--am-shadow-md)]",
        /* Reference ribbon ≈97/576 → compact desktop height */
        "min-h-[120px] sm:min-h-[128px]",
        "lg:min-h-0 lg:h-[132px] xl:h-[140px]",
      )}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[12px]">
        <Image
          src="/brand/dashboard-welcome-banner.jpg"
          alt=""
          fill
          priority
          className={cn(
            "object-cover",
            /* Ribbon crop: yacht fills the photo side of the banner */
            dir === "rtl"
              ? "object-[28%_52%] lg:object-[24%_50%]"
              : "object-[72%_52%] lg:object-[76%_50%]",
          )}
          sizes="(max-width: 1023px) 100vw, (max-width: 1536px) 1100px, 1400px"
        />
        <div
          className="am-welcome-scrim absolute inset-0"
          style={{
            background:
              dir === "rtl"
                ? "linear-gradient(255deg, rgba(3,31,67,0.94) 0%, rgba(6,43,87,0.82) 26%, rgba(6,43,87,0.38) 50%, rgba(3,31,67,0.1) 74%, rgba(3,31,67,0.02) 100%)"
                : "linear-gradient(105deg, rgba(3,31,67,0.94) 0%, rgba(6,43,87,0.82) 26%, rgba(6,43,87,0.38) 50%, rgba(3,31,67,0.1) 74%, rgba(3,31,67,0.02) 100%)",
          }}
        />
      </div>

      <div
        className={cn(
          "relative z-[2] flex h-full items-center justify-between gap-3 px-4 py-2.5",
          "sm:gap-4 sm:px-5 sm:py-3",
          "lg:gap-4 lg:px-5 lg:py-3",
        )}
      >
        <div className="flex min-w-0 max-w-xl flex-1 items-center gap-3 sm:gap-3.5">
          <div className="relative hidden size-[52px] shrink-0 overflow-hidden rounded-full border-[3px] border-white/85 bg-white shadow-[0_8px_24px_rgba(3,31,67,0.28)] sm:block lg:size-[58px]">
            <Image
              src="/brand/azzam-marine-logo.png"
              alt="AZZAM MARINE"
              fill
              className="object-contain p-1.5"
              sizes="58px"
              priority
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] font-bold leading-tight tracking-[0.08em] text-white sm:text-[19px] lg:text-[22px]">
              AZZAM MARINE
            </h1>
            <p className="mt-0.5 text-[11.5px] font-medium text-white/90 sm:text-[12.5px]">
              {td(locale, "welcome.tagline")}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-white/75 sm:text-[12px]">
              {td(locale, "welcome.greeting")}
            </p>
          </div>
        </div>

        <div className="relative z-[3] shrink-0 self-start">
          <DateRangeFilter value={value} onChange={onChange} tone="onNavy" />
        </div>
      </div>
    </section>
  );
}
