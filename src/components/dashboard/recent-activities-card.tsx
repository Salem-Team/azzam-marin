"use client";

import { useMemo } from "react";
import { Clock3 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { RecordCardLink } from "@/components/ui/record-row";
import { td } from "@/i18n/dashboard";
import { to } from "@/i18n/ops";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime } from "@/lib/format";
import { activityEntityHref } from "@/lib/purchasing-cross-module";
import { useLocale } from "@/providers/locale-provider";

const ICON_TONE =
  "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_24%,transparent)]";

/** Live client-activity feed only — no decorative mock rows. */
export function RecentActivitiesCard({
  period,
}: {
  period?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const allLive = useClientActivity();
  const liveEvents = useMemo(() => {
    const scoped = period
      ? allLive.filter((e) => isoDateInRange(e.createdAt, period))
      : allLive;
    return scoped.slice(0, 5);
  }, [allLive, period]);

  return (
    <DashboardCard
      title={td(locale, "act.title")}
      href="/audit-log"
      hrefLabel={`${td(locale, "dash.goTo")} ${td(locale, "act.title")}`}
      icon={<Clock3 className="size-3.5" strokeWidth={2.25} aria-hidden />}
      bodyClassName="flex flex-col p-0"
      action={
        <ViewAllLink href="/audit-log" label={td(locale, "po.viewAll")} />
      }
    >
      <div className="am-activity-feed flex-1 px-3 py-2 sm:px-3.5">
        <ul className="am-activity-list">
          {liveEvents.length === 0 ? (
            <li className="px-2 py-4 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {to(locale, "ops.empty")}
            </li>
          ) : (
            liveEvents.map((event, index) => {
              const isFirst = index === 0;
              const isLast = index === liveEvents.length - 1;
              const href = activityEntityHref(
                event.entityType,
                event.entityId,
              );
              const body = (
                <div className="am-activity-item">
                  <div
                    className={cn(
                      "am-activity-track",
                      isFirst && "am-activity-track--first",
                      isLast && "am-activity-track--last",
                    )}
                    aria-hidden
                  >
                    <span className={cn("am-activity-icon", ICON_TONE)}>
                      <Clock3 className="size-3.5 stroke-[2]" aria-hidden />
                    </span>
                  </div>
                  <div className="am-activity-body min-w-0">
                    <p className="text-[13px] font-bold leading-snug text-[var(--am-text-primary)]">
                      {locale === "ar" ? event.summaryAr : event.summaryEn}
                    </p>
                    <p className="mt-0.5 text-[12px] text-[var(--am-text-secondary)]">
                      {locale === "ar"
                        ? event.actorNameAr || event.actorNameEn
                        : event.actorNameEn || event.actorNameAr}
                      {" · "}
                      {event.entityType} · {event.action}
                    </p>
                  </div>
                  <div className="am-activity-meta">
                    <span className="am-activity-time" dir="ltr">
                      {formatDateTime(event.createdAt, locale)}
                    </span>
                  </div>
                </div>
              );
              return (
                <li key={event.id} className="am-activity-row">
                  {href ? (
                    <RecordCardLink
                      href={href}
                      label={
                        locale === "ar" ? event.summaryAr : event.summaryEn
                      }
                      className="am-activity-link block"
                    >
                      {body}
                    </RecordCardLink>
                  ) : (
                    body
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </DashboardCard>
  );
}
