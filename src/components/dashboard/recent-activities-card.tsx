"use client";

import { useMemo } from "react";
import {
  ArrowLeftRight,
  Banknote,
  Clock3,
  FileBarChart2,
  Ship,
  ShoppingCart,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { ViewAllLink } from "@/components/dashboard/view-all-link";
import { RecordCardLink } from "@/components/ui/record-row";
import { RECENT_ACTIVITIES } from "@/config/mock-dashboard";
import { td, type DashboardKey } from "@/i18n/dashboard";
import { to } from "@/i18n/ops";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime } from "@/lib/format";
import { activityEntityHref } from "@/lib/purchasing-cross-module";
import { purchaseOrderDetailsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";

const ICONS = {
  a1: Ship,
  a2: ShoppingCart,
  a3: Banknote,
  a4: FileBarChart2,
  a5: ArrowLeftRight,
} as const;

const ICON_TONE = {
  blue: "bg-[color-mix(in_srgb,var(--am-blue-700)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_24%,transparent)]",
  red: "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)] ring-1 ring-[color-mix(in_srgb,var(--am-danger-600)_24%,transparent)]",
  green:
    "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)] ring-1 ring-[color-mix(in_srgb,var(--am-success-600)_24%,transparent)]",
  orange:
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)] ring-1 ring-[color-mix(in_srgb,var(--am-warning-600)_24%,transparent)]",
} as const;

const BADGE_TONE: Record<string, string> = {
  "act.cat.sales":
    "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  "act.cat.purchase":
    "bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  "act.cat.finance":
    "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  "act.cat.inventory":
    "bg-[color-mix(in_srgb,var(--am-blue-700)_10%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  "act.cat.pricing":
    "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
};

/** Keep document IDs / Latin codes visually stable inside Arabic titles. */
function ActivityTitle({ title }: { title: string }) {
  const match = title.match(/^(.*?)(\s*)(#?[A-Z]{2,4}-\d[\w-]*)$/);
  if (!match) {
    return (
      <p className="text-[13px] font-bold leading-snug tracking-[-0.01em] text-[var(--am-text-primary)]">
        {title}
      </p>
    );
  }

  const [, label, , code] = match;
  return (
    <p className="text-[13px] font-bold leading-snug tracking-[-0.01em] text-[var(--am-text-primary)]">
      <span>{label} </span>
      <span dir="ltr" className="inline-block font-bold tabular-nums">
        {code}
      </span>
    </p>
  );
}

function ActivityDetail({
  detail,
  highlight,
}: {
  detail: string;
  highlight?: string;
}) {
  if (!highlight || !detail.includes(highlight)) {
    return (
      <p className="mt-0.5 text-[12px] leading-snug text-[var(--am-text-secondary)]">
        {detail}
      </p>
    );
  }

  const [before, after] = detail.split(highlight);
  return (
    <p className="mt-0.5 text-[12px] leading-snug text-[var(--am-text-secondary)]">
      {before}
      <span
        dir="ltr"
        className="inline-block font-bold tabular-nums text-[var(--am-text-primary)]"
      >
        {highlight}
      </span>
      {after}
    </p>
  );
}

export function RecentActivitiesCard({
  period,
}: {
  period?: DateRangeValue;
}) {
  const { locale } = useLocale();
  const allLive = useClientActivity();
  const useLive = allLive.length > 0;
  const liveEvents = useMemo(() => {
    const scoped = period
      ? allLive.filter((e) => isoDateInRange(e.createdAt, period))
      : allLive;
    return scoped.slice(0, 5);
  }, [allLive, period]);
  const mockItems = RECENT_ACTIVITIES;
  const total = useLive ? liveEvents.length : mockItems.length;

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
          {useLive && liveEvents.length === 0 ? (
            <li className="px-2 py-4 text-center text-[12.5px] text-[var(--am-text-secondary)]">
              {to(locale, "ops.empty")}
            </li>
          ) : null}
          {useLive
            ? liveEvents.map((event, index) => {
                const isFirst = index === 0;
                const isLast = index === total - 1;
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
                        <span
                          className={cn(
                            "am-activity-icon",
                            ICON_TONE.blue,
                          )}
                        >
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
            : null}
          {!useLive
            ? mockItems.map((item, index) => {
            const Icon = ICONS[item.id as keyof typeof ICONS] ?? Ship;
            const detail = locale === "ar" ? item.detailAr : item.detailEn;
            const highlight =
              "highlightEn" in item
                ? locale === "ar"
                  ? item.highlightAr
                  : item.highlightEn
                : undefined;
            const recordHref =
              "recordKind" in item &&
              item.recordKind === "purchase-order" &&
              "recordId" in item
                ? purchaseOrderDetailsHref(item.recordId)
                : null;
            const recordLabel = recordHref
              ? `${td(locale, "po.openRecord")} ${"recordId" in item ? item.recordId : ""}`
              : undefined;
            const isFirst = index === 0;
            const isLast = index === total - 1;

            const body = (
              <>
                <div
                  className={cn(
                    "am-activity-track",
                    isFirst && "am-activity-track--first",
                    isLast && "am-activity-track--last",
                  )}
                  aria-hidden
                >
                  <span
                    className={cn("am-activity-icon", ICON_TONE[item.tone])}
                  >
                    <Icon className="size-3.5 stroke-[2]" aria-hidden />
                  </span>
                </div>

                <div className="am-activity-body min-w-0">
                  <ActivityTitle
                    title={td(locale, item.titleKey as DashboardKey)}
                  />
                  <ActivityDetail detail={detail} highlight={highlight} />
                </div>

                <div className="am-activity-meta">
                  <span className="am-activity-time">
                    {locale === "ar" ? item.timeAr : item.timeEn}
                  </span>
                  <span
                    className={cn(
                      "am-activity-badge",
                      BADGE_TONE[item.categoryKey],
                    )}
                  >
                    {td(locale, item.categoryKey as DashboardKey)}
                  </span>
                </div>
              </>
            );

            return (
              <li key={item.id} className="am-activity-row">
                {recordHref && recordLabel ? (
                  <RecordCardLink
                    href={recordHref}
                    label={recordLabel}
                    className="am-activity-item"
                  >
                    {body}
                  </RecordCardLink>
                ) : (
                  <div className="am-activity-item">{body}</div>
                )}
              </li>
            );
          })
            : null}
        </ul>
      </div>
    </DashboardCard>
  );
}
