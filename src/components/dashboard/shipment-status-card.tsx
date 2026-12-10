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

  const circumference = 2 * Math.PI * 54;
  const dash = (share / 100) * circumference;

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
      headerTone="navy"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-between gap-2 p-2.5 pt-2"
    >
      <div className="flex min-h-0 flex-1 items-center gap-3">
        <div className="relative size-[92px] shrink-0 lg:size-[100px]">
          <svg
            viewBox="0 0 128 128"
            className="size-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="64"
              cy="64"
              r="54"
              fill="none"
              stroke="color-mix(in srgb, var(--am-blue-700) 12%, var(--am-surface-page))"
              strokeWidth="12"
            />
            <circle
              cx="64"
              cy="64"
              r="54"
              fill="none"
              stroke="var(--am-blue-700)"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              className="am-transition-transform"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className="text-[22px] font-bold leading-none tracking-tight text-[var(--am-text-primary)] lg:text-[24px]">
              {share}%
            </p>
            <p className="mt-0.5 max-w-[5.5rem] text-[9.5px] font-medium leading-snug text-[var(--am-text-secondary)]">
              {tracked === 0
                ? td(locale, "ship.emptyLive")
                : td(locale, "ship.inTransitShare")}
            </p>
          </div>
        </div>

        <ul className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          {summary.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2 py-1.5"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: row.color }}
                  aria-hidden
                />
                <span className="truncate text-[11px] font-medium text-[var(--am-text-secondary)]">
                  {td(locale, row.labelKey as DashboardKey)}
                </span>
              </span>
              <span
                className="shrink-0 text-[13px] font-bold tabular-nums"
                style={{ color: row.color }}
              >
                {row.count}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Link
        href="/import-shipments"
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "inline-flex h-8 w-full shrink-0 items-center justify-center rounded-[10px] bg-[var(--am-blue-700)] px-3 text-[12px] font-semibold text-white outline-none am-transition-colors",
          "hover:bg-[var(--am-action-primary-hover)]",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2",
        )}
      >
        {td(locale, "ship.track")}
      </Link>
    </DashboardCard>
  );
}
