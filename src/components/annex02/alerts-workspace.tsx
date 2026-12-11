"use client";

import Link from "next/link";
import { Bell, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ta2 } from "@/i18n/annex02";
import { formatDateTime } from "@/lib/format";
import {
  acknowledgeSmartAlert,
  dismissSmartAlert,
  listSmartAlertFeed,
  SMART_ALERT_INTERIM_THRESHOLDS,
  type SmartAlertType,
} from "@/lib/smart-alerts";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

const TYPE_LABEL: Record<SmartAlertType, Annex02Key> = {
  low_stock: "annex02.alerts.type.low_stock",
  overdue_ar: "annex02.alerts.type.overdue_ar",
  due_invoice: "annex02.alerts.type.due_invoice",
  container_arrival: "annex02.alerts.type.container_arrival",
};

type Annex02Key = Parameters<typeof ta2>[1];

export function AlertsWorkspace() {
  const { locale } = useLocale();
  const [tick, setTick] = useState(0);
  const mounted = useClientMounted();
  const [typeFilter, setTypeFilter] = useState<SmartAlertType | "">("");

  const rows = useMemo(() => {
    void tick;
    if (!mounted) return [];
    const feed = listSmartAlertFeed({ includeAcknowledged: true });
    if (!typeFilter) return feed;
    return feed.filter((r) => r.type === typeFilter);
  }, [tick, typeFilter, mounted]);

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{ta2(locale, "annex02.alerts.title")}</h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.alerts.subtitle")}
          </p>
        </div>
        <button
          type="button"
          className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold"
          onClick={() => setTick((n) => n + 1)}
        >
          <RefreshCw className="size-3.5" aria-hidden />
          {ta2(locale, "annex02.alerts.refresh")}
        </button>
      </div>

      <p className="text-[11.5px] text-[var(--am-text-muted)]">
        {ta2(locale, "annex02.alerts.thresholdsNote")
          .replace(
            "{beforeDue}",
            String(SMART_ALERT_INTERIM_THRESHOLDS.daysBeforeDue),
          )
          .replace(
            "{salesTerms}",
            String(SMART_ALERT_INTERIM_THRESHOLDS.salesCreditTermsDays),
          )
          .replace(
            "{containerEta}",
            String(SMART_ALERT_INTERIM_THRESHOLDS.containerEtaDaysBefore),
          )}
      </p>
      <p className="text-[11.5px] text-[var(--am-text-muted)]">
        {ta2(locale, "annex02.alerts.honesty")}
      </p>

      <PageSurface fill={false} className="overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-[var(--am-border-default)] p-3">
          <SearchableEntitySelect
            className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[12.5px]"
            label={ta2(locale, "annex02.alerts.allTypes")}
            value={typeFilter}
            options={[
              { id: "", label: ta2(locale, "annex02.alerts.allTypes") },
              ...(Object.keys(TYPE_LABEL) as SmartAlertType[]).map((t) => ({
                id: t,
                label: ta2(locale, TYPE_LABEL[t]),
              })),
            ]}
            onChange={(id) => setTypeFilter(id as SmartAlertType | "")}
          />
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <Bell className="size-8 text-[var(--am-text-muted)]" aria-hidden />
            <p className="text-[13px] text-[var(--am-text-secondary)]">
              {ta2(locale, "annex02.alerts.empty")}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--am-border-default)]">
            {rows.map((row) => {
              const title = locale === "ar" ? row.titleAr : row.titleEn;
              const body = locale === "ar" ? row.bodyAr : row.bodyEn;
              const severityKey =
                row.severity === "critical"
                  ? "annex02.alerts.severity.critical"
                  : row.severity === "warning"
                    ? "annex02.alerts.severity.warning"
                    : "annex02.alerts.severity.info";
              const dispositionKey =
                row.disposition === "acknowledged"
                  ? "annex02.alerts.disposition.acknowledged"
                  : row.disposition === "dismissed"
                    ? "annex02.alerts.disposition.dismissed"
                    : null;
              return (
                <li
                  key={row.key}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--am-text-muted)]">
                        {ta2(locale, TYPE_LABEL[row.type])}
                      </span>
                      <span className="text-[11px] text-[var(--am-text-muted)]">
                        {ta2(locale, severityKey)}
                      </span>
                      {dispositionKey ? (
                        <span className="rounded-full bg-[var(--am-surface-sunken)] px-2 py-0.5 text-[10px] font-semibold">
                          {ta2(locale, dispositionKey)}
                        </span>
                      ) : null}
                    </div>
                    <Link
                      href={row.href}
                      className="am-focus-ring mt-0.5 block text-[13.5px] font-semibold text-[var(--am-blue-700)]"
                    >
                      {title}
                    </Link>
                    <p className="mt-0.5 text-[12px] text-[var(--am-text-secondary)]">
                      {body}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                      {formatDateTime(row.generatedAt, locale)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      className="am-focus-ring inline-flex h-8 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 text-[12px] font-semibold"
                      onClick={() => {
                        acknowledgeSmartAlert(row.key);
                        setTick((n) => n + 1);
                      }}
                    >
                      {ta2(locale, "annex02.alerts.ack")}
                    </button>
                    <button
                      type="button"
                      className="am-focus-ring inline-flex h-8 items-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2.5 text-[12px] font-semibold text-[var(--am-danger-600)]"
                      onClick={() => {
                        dismissSmartAlert(row.key);
                        setTick((n) => n + 1);
                      }}
                    >
                      {ta2(locale, "annex02.alerts.dismiss")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </PageSurface>
    </PageFrame>
  );
}