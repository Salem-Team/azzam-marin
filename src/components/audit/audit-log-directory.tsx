"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { to } from "@/i18n/ops";
import {
  activityActorDisplayName,
  activityActorDisplayRole,
} from "@/lib/activity-actor";
import { useClientActivity } from "@/lib/client-activity-store";
import { isoDateInRange, type DateRangeValue } from "@/lib/date-range";
import { formatDateTime } from "@/lib/format";
import { activityEntityHref } from "@/lib/purchasing-cross-module";
import { useLocale } from "@/providers/locale-provider";

export function AuditLogDirectory() {
  const { locale } = useLocale();
  const events = useClientActivity();
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const modules = useMemo(() => {
    const set = new Set(events.map((e) => e.entityType).filter(Boolean));
    return [...set].sort();
  }, [events]);

  const actions = useMemo(() => {
    const set = new Set(events.map((e) => e.action).filter(Boolean));
    return [...set].sort();
  }, [events]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (moduleFilter !== "all" && e.entityType !== moduleFilter) return false;
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (period && !isoDateInRange(e.createdAt.slice(0, 10), period)) {
        return false;
      }
      if (!q) return true;
      return [
        e.entityType,
        e.entityId,
        e.action,
        e.summaryEn,
        e.summaryAr,
        e.actorNameEn,
        e.actorNameAr,
        e.actorRoleEn,
        e.actorRoleAr,
        e.actorEmail,
        e.actorUserId,
        e.createdAt,
        e.detailBefore ?? "",
        e.detailAfter ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [events, query, moduleFilter, actionFilter, period]);

  const inputClass =
    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div>
        <h1 className="am-text-page-title">
          {locale === "ar" ? "سجل العمليات (تدقيق واجهة)" : "Audit / activity log"}
        </h1>
        <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "سجلات حساسة محلية في المتصفح: المستخدم، الإجراء، السجل، والتفاصيل قبل/بعد عند توفرها. ليست تدقيق خادم محميًا من التلاعب."
            : "Browser-local sensitive-operation records: user, action, record, and before/after detail when available. Not a tamper-proof server audit."}{" "}
          {to(locale, "ops.demoPersist")}
        </p>
      </div>
      <PageSurface fill={false} className="overflow-hidden">
        <div className="grid gap-2 border-b border-[var(--am-border-default)] p-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            className={inputClass}
            placeholder={to(locale, "ops.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className={inputClass}
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            aria-label={locale === "ar" ? "الوحدة" : "Module"}
          >
            <option value="all">
              {locale === "ar" ? "كل الوحدات" : "All modules"}
            </option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            className={inputClass}
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label={locale === "ar" ? "الإجراء" : "Action"}
          >
            <option value="all">
              {locale === "ar" ? "كل الإجراءات" : "All actions"}
            </option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <DateRangeFilter value={period} onChange={setPeriod} />
        </div>
        {filtered.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-[var(--am-text-secondary)]">
            {to(locale, "ops.empty")}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--am-border-default)]">
            {filtered.map((e) => {
              const actor = {
                nameEn: e.actorNameEn,
                nameAr: e.actorNameAr,
                roleEn: e.actorRoleEn,
                roleAr: e.actorRoleAr,
              };
              const hasDetail = Boolean(e.detailBefore || e.detailAfter);
              const unknownActor = !e.actorUserId?.trim();
              return (
                <li key={e.id} className="px-4 py-3">
                  <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
                    {locale === "ar" ? e.summaryAr : e.summaryEn}
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--am-text-primary)]">
                    <span className="font-semibold">
                      {unknownActor
                        ? locale === "ar"
                          ? "مستخدم غير معروف"
                          : "Unknown user"
                        : activityActorDisplayName(locale, actor)}
                    </span>
                    {!unknownActor ? (
                      <span className="text-[var(--am-text-secondary)]">
                        {" · "}
                        {activityActorDisplayRole(locale, actor)}
                      </span>
                    ) : null}
                  </p>
                  <p
                    className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {formatDateTime(e.createdAt, locale)}
                    {" · "}
                    {(() => {
                      const href = activityEntityHref(e.entityType, e.entityId);
                      const label = `${e.entityType}/${e.entityId}`;
                      return href ? (
                        <Link
                          href={href}
                          className="font-semibold text-[var(--am-blue-700)] hover:underline"
                        >
                          {label}
                        </Link>
                      ) : (
                        label
                      );
                    })()}
                    {" · "}
                    {e.action}
                  </p>
                  {hasDetail ? (
                    <button
                      type="button"
                      className="mt-1 text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
                      onClick={() =>
                        setExpandedId((id) => (id === e.id ? null : e.id))
                      }
                    >
                      {expandedId === e.id
                        ? locale === "ar"
                          ? "إخفاء التفاصيل"
                          : "Hide detail"
                        : locale === "ar"
                          ? "قبل / بعد"
                          : "Before / after"}
                    </button>
                  ) : null}
                  {expandedId === e.id && hasDetail ? (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <pre className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2 text-[11px]" dir="ltr">
                        {e.detailBefore || "—"}
                      </pre>
                      <pre className="overflow-x-auto rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-2 text-[11px]" dir="ltr">
                        {e.detailAfter || "—"}
                      </pre>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </PageSurface>
    </PageFrame>
  );
}
