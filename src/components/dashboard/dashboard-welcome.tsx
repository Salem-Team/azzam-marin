"use client";

import Image from "next/image";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { useLocale } from "@/providers/locale-provider";

/**
 * Client-reference branding ribbon:
 * yacht photo on the open-water side, solid navy identity on the brand side,
 * official logo + AZZAM MARINE + tagline. DateRangeFilter stays (dashboard rule).
 */
export function DashboardWelcome({
  value,
  onChange,
}: {
  value?: DateRangeValue;
  onChange?: (next: DateRangeValue) => void;
}) {
  const { dir } = useLocale();
  const rtl = dir === "rtl";

  return (
    <section
      className={cn(
        "am-dash-banner relative overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-navy-900)] shadow-[var(--am-shadow-md)]",
        /* Wide shallow ribbon — keep under ~110px so mid/bottom breathe. */
        "h-[96px] sm:h-[100px] lg:h-[104px] xl:h-[108px]",
      )}
    >
      {/* Photo plane — yacht toward the content edge opposite the brand stack */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[12px]">
        <Image
          src="/brand/dashboard-welcome-banner.jpg"
          alt=""
          fill
          priority
          className={cn(
            /* No CSS scale — scale previously blew scrollWidth past main. */
            "object-cover",
            rtl ? "object-[18%_48%]" : "object-[82%_48%]",
          )}
          sizes="(max-width: 1023px) 100vw, (max-width: 1536px) 1100px, 1400px"
        />
        {/* Hard navy brand slab + soft photo blend (reference geometry) */}
        <div
          className="absolute inset-0"
          style={{
            /* Lighter brand wash — keep yacht visible like the client ribbon. */
            background: rtl
              ? "linear-gradient(270deg, #031f43 0%, #031f43 22%, rgba(3,31,67,0.88) 32%, rgba(6,43,87,0.45) 48%, rgba(6,43,87,0.12) 62%, transparent 78%)"
              : "linear-gradient(90deg, #031f43 0%, #031f43 22%, rgba(3,31,67,0.88) 32%, rgba(6,43,87,0.45) 48%, rgba(6,43,87,0.12) 62%, transparent 78%)",
          }}
        />
      </div>

      <div
        className={cn(
          "relative z-[2] flex h-full items-center justify-between gap-3 px-3.5 py-2.5",
          "sm:gap-4 sm:px-5",
        )}
      >
        <div className="flex min-w-0 max-w-[min(100%,28rem)] flex-1 items-center gap-3 sm:gap-3.5">
          <div
            className={cn(
              "relative hidden shrink-0 overflow-hidden rounded-full bg-[var(--am-navy-950)]",
              "shadow-[0_8px_24px_rgba(3,31,67,0.45)] ring-2 ring-white/40",
              "size-[56px] sm:block lg:size-[64px] xl:size-[68px]",
            )}
          >
            <Image
              src="/brand/azzam-marine-logo.png"
              alt="AZZAM MARINE"
              fill
              className="scale-[1.1] object-cover object-center"
              sizes="68px"
              priority
            />
          </div>
          <div className="min-w-0">
            <h1
              dir="ltr"
              className="text-[20px] font-bold leading-none tracking-[0.06em] text-white sm:text-[24px] lg:text-[28px]"
            >
              AZZAM MARINE
            </h1>
            <p
              dir="ltr"
              className="mt-1.5 text-[11.5px] font-medium leading-snug text-white/90 sm:text-[13px]"
            >
              {/* Latin brand lockup matches the client reference ribbon. */}
              Marine Spare Parts • Global Trade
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
