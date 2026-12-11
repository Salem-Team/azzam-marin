"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Ship } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useLocale } from "@/providers/locale-provider";

/**
 * Live import-shipment status from the authoritative store.
 * Empty store → honest zeros (no fabricated demo counts).
 * Layout matches client reference: ring + vertical legend + track CTA.
 */
export function ShipmentStatusCard() {
  const { locale } = useLocale();
  const shipments = useImportShipments();
  const today = todayIsoDate();

  const counts = useMemo(() => {
    let inTransit = 0;
    let arrived = 0;
    let delayed = 0;
    for (const s of shipments) {
      if (s.status === "cancelled" || s.status === "closed") continue;
      if (s.status === "arrived" || s.status === "cleared") {
        arrived += 1;
        continue;
      }
      if (s.status === "in_transit" || s.status === "draft") {
        const late =
          s.status === "in_transit" &&
          Boolean(s.expectedArrivalDate) &&
          s.expectedArrivalDate < today;
        if (late) delayed += 1;
        else inTransit += 1;
      }
    }
    return { inTransit, arrived, delayed };
  }, [shipments, today]);

  const tracked = counts.inTransit + counts.arrived + counts.delayed;
  const share =
    tracked > 0 ? Math.round((counts.inTransit / tracked) * 100) : 0;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const summary = [
    {
      id: "in-transit",
      labelKey: "ship.inTransit" as const,
      count: counts.inTransit,
      color: "var(--am-blue-700)",
    },
    {
      id: "arrived",
      labelKey: "ship.arrivedAtPort" as const,
      count: counts.arrived,
      color: "var(--am-success-600)",
    },
    {
      id: "delayed",
      labelKey: "ship.delayed" as const,
      count: counts.delayed,
      color: "var(--am-danger-600)",
    },
  ];

  return (
    <DashboardCard
      title={td(locale, "ship.title")}
      href="/import-shipments"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "ship.title")}`}
      icon={<Ship className="size-3.5" aria-hidden />}
      headerTone="plain"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-2 p-2.5 pt-2"
    >
      <div className="flex min-h-0 flex-1 items-center justify-between gap-3 px-1">
        <ul className="flex min-w-0 flex-1 flex-col justify-center gap-3">
          {summary.map((row) => (
            <li key={row.id} className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: row.color }}
                aria-hidden
              />
              <span
                className="shrink-0 text-[14px] font-extrabold tabular-nums"
                style={{ color: row.color }}
              >
                {row.count}
              </span>
              <span className="truncate text-[12.5px] font-semibold text-[var(--am-text-primary)]">
                {td(locale, row.labelKey as DashboardKey)}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="relative size-[104px] xl:size-[116px]">
            <svg
              viewBox="0 0 128 128"
              className="size-full -rotate-90"
              aria-hidden
            >
              <circle
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke="color-mix(in srgb, var(--am-blue-700) 12%, var(--am-surface-page))"
                strokeWidth="13"
              />
              {tracked > 0
                ? (() => {
                    let offset = 0;
                    return summary.map((row) => {
                      const len = (row.count / tracked) * circumference;
                      const el =
                        len > 0 ? (
                          <circle
                            key={row.id}
                            cx="64"
                            cy="64"
                            r={radius}
                            fill="none"
                            stroke={row.color}
                            strokeWidth="13"
                            strokeDasharray={`${len} ${circumference - len}`}
                            strokeDashoffset={-offset}
                          />
                        ) : null;
                      offset += len;
                      return el;
                    });
                  })()
                : null}
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-[24px] font-extrabold leading-none tracking-tight text-[var(--am-text-primary)] xl:text-[26px]">
                {share}%
              </p>
            </div>
          </div>
          <p className="max-w-[8.5rem] text-center text-[11px] font-semibold leading-snug text-[var(--am-text-secondary)]">
            {tracked === 0
              ? td(locale, "ship.emptyLive")
              : td(locale, "ship.inTransitShare")}
          </p>
        </div>
      </div>

      <Link
        href="/import-shipments"
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "mx-auto inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--am-navy-800)] px-4 text-[11.5px] font-semibold text-white outline-none am-transition-colors",
          "hover:bg-[var(--am-blue-700)]",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2",
        )}
      >
        <Ship className="size-3.5" aria-hidden />
        {td(locale, "ship.track")}
      </Link>
    </DashboardCard>
  );
}
