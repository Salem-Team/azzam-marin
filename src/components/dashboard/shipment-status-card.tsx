"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Ship } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import {
  SHIPMENT_IN_TRANSIT_SHARE,
  SHIPMENT_STATUS,
} from "@/config/mock-dashboard";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useLocale } from "@/providers/locale-provider";

/**
 * Live import-shipment status when the store has rows; otherwise reference
 * composition (85% gauge) so the dashboard does not render as an empty hole.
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
  const useDemo = tracked === 0;
  const display = useDemo
    ? {
        inTransit:
          SHIPMENT_STATUS.find((row) => row.id === "in-transit")?.count ?? 3,
        arrived:
          SHIPMENT_STATUS.find((row) => row.id === "arrived")?.count ?? 2,
        delayed:
          SHIPMENT_STATUS.find((row) => row.id === "delayed")?.count ?? 1,
        share: SHIPMENT_IN_TRANSIT_SHARE,
      }
    : {
        ...counts,
        share: Math.round((counts.inTransit / tracked) * 100),
      };

  const circumference = 2 * Math.PI * 54;
  const dash = (display.share / 100) * circumference;

  const summary = [
    {
      id: "in-transit",
      labelKey: "ship.inTransit" as const,
      count: display.inTransit,
      color: "var(--am-blue-700)",
    },
    {
      id: "arrived",
      labelKey: "ship.arrivedAtPort" as const,
      count: display.arrived,
      color: "var(--am-success-600)",
    },
    {
      id: "delayed",
      labelKey: "ship.delayed" as const,
      count: display.delayed,
      color: "var(--am-danger-600)",
    },
  ];

  return (
    <DashboardCard
      title={td(locale, "ship.title")}
      href="/import-shipments"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "ship.title")}`}
      icon={<Ship className="size-3.5" aria-hidden />}
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col items-center justify-between gap-3 pt-2"
    >
      <div className="relative mx-auto size-[148px] shrink-0">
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
          <p className="text-[28px] font-bold leading-none tracking-tight text-[var(--am-text-primary)]">
            {display.share}%
          </p>
          <p className="mt-1 max-w-[6.5rem] text-[11px] font-medium leading-snug text-[var(--am-text-secondary)]">
            {td(locale, "ship.inTransitShare")}
          </p>
        </div>
      </div>

      <ul className="grid w-full grid-cols-3 gap-2">
        {summary.map((row) => (
          <li
            key={row.id}
            className="rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2 py-2 text-center"
          >
            <p
              className="text-[15px] font-bold tabular-nums text-[var(--am-text-primary)]"
              style={{ color: row.color }}
            >
              {row.count}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] font-medium text-[var(--am-text-secondary)]">
              {td(locale, row.labelKey as DashboardKey)}
            </p>
          </li>
        ))}
      </ul>

      <Link
        href="/import-shipments"
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "inline-flex h-9 w-full items-center justify-center rounded-[10px] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white outline-none am-transition-colors",
          "hover:bg-[var(--am-action-primary-hover)]",
          "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)] focus-visible:ring-offset-2",
        )}
      >
        {td(locale, "ship.track")}
      </Link>
    </DashboardCard>
  );
}
