"use client";

import Link from "next/link";
import { Ship } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import {
  SHIPMENT_IN_TRANSIT_SHARE,
  SHIPMENT_STATUS,
} from "@/config/mock-dashboard";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";

export function ShipmentStatusCard() {
  const { locale } = useLocale();
  const inTransit =
    SHIPMENT_STATUS.find((row) => row.id === "in-transit")?.count ?? 0;
  const arrived =
    SHIPMENT_STATUS.find((row) => row.id === "arrived")?.count ?? 0;
  const delayed =
    SHIPMENT_STATUS.find((row) => row.id === "delayed")?.count ?? 0;
  const activeShare = SHIPMENT_IN_TRANSIT_SHARE;
  const circumference = 2 * Math.PI * 54;
  const dash = (activeShare / 100) * circumference;

  const summary = [
    {
      id: "in-transit",
      labelKey: "ship.inTransit" as const,
      count: inTransit,
      color: "var(--am-blue-700)",
    },
    {
      id: "arrived",
      labelKey: "ship.arrivedAtPort" as const,
      count: arrived,
      color: "var(--am-success-600)",
    },
    {
      id: "delayed",
      labelKey: "ship.delayed" as const,
      count: delayed,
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
          <p className="text-[28px] font-bold leading-none tracking-tight text-[var(--am-navy-900)]">
            {activeShare}%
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
              className="text-[15px] font-bold tabular-nums text-[var(--am-navy-900)]"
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
