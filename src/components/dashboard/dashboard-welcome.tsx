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
        /* Reference ribbon height (~97px of 576 ≈ 17%) → ~156–168 at desktop */
        "min-h-[140px] sm:min-h-[150px]",
        "lg:min-h-0 lg:h-[156px] xl:h-[164px]",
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
            /* Yacht dominant on the content-start / photo side */
            dir === "rtl"
              ? "object-[22%_48%] lg:object-[18%_46%]"
              : "object-[78%_48%] lg:object-[82%_46%]",
          )}
          sizes="(max-width: 1023px) 100vw, (max-width: 1536px) 1100px, 1400px"
        />
        <div
          className="am-welcome-scrim absolute inset-0"
          style={{
            /* Solid navy wash on the branding side; photo clearer on the yacht side */
            background:
              dir === "rtl"
                ? "linear-gradient(255deg, rgba(3,31,67,0.92) 0%, rgba(6,43,87,0.78) 28%, rgba(6,43,87,0.35) 52%, rgba(3,31,67,0.08) 78%, rgba(3,31,67,0.02) 100%)"
                : "linear-gradient(105deg, rgba(3,31,67,0.92) 0%, rgba(6,43,87,0.78) 28%, rgba(6,43,87,0.35) 52%, rgba(3,31,67,0.08) 78%, rgba(3,31,67,0.02) 100%)",
          }}
        />
      </div>

      <div
        className={cn(
          "relative z-[2] flex h-full items-center justify-between gap-3 px-4 py-3",
          "sm:gap-4 sm:px-5 sm:py-3.5",
          "lg:gap-4 lg:px-6 lg:py-3.5",
        )}
      >
        <div className="flex min-w-0 max-w-xl flex-1 items-center gap-3 sm:gap-3.5">
          <div className="relative hidden size-[58px] shrink-0 overflow-hidden rounded-full border-[3px] border-white/85 bg-white shadow-[0_8px_24px_rgba(3,31,67,0.28)] sm:block lg:size-[66px]">
            <Image
              src="/brand/azzam-marine-logo.png"
              alt="AZZAM MARINE"
              fill
              className="object-contain p-1.5"
              sizes="66px"
              priority
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold leading-tight tracking-[0.08em] text-white sm:text-[20px] lg:text-[24px]">
              AZZAM MARINE
            </h1>
            <p className="mt-1 text-[12px] font-medium text-white/90 sm:text-[13px]">
              {td(locale, "welcome.tagline")}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-white/75 sm:text-[12px]">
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
