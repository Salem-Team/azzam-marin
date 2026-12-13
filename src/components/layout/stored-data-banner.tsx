"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ts } from "@/i18n/settings";
import { useClientActivityPersistError } from "@/lib/client-activity-store";
import { unreadableKeysForPath, useStoredDataHealth } from "@/lib/stored-data-health";
import { useLocale } from "@/providers/locale-provider";

const BAR =
  "flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-[color-mix(in_srgb,var(--am-warning-600)_45%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] px-[var(--am-page-gutter-mobile)] py-1.5 text-[12px] font-semibold text-[var(--am-text-primary)] sm:px-[var(--am-page-gutter-tablet)] lg:px-[var(--am-page-gutter-desktop)]";

const LINK =
  "am-focus-ring shrink-0 rounded-[var(--am-radius-sm)] px-1.5 text-[var(--am-blue-700)] underline-offset-2 hover:underline";

/**
 * FE-10: on a page that reads a stored list the browser could not read, says
 * so (the list may look empty or show starting data) and links to Backup,
 * which lists every payload that was kept aside.
 */
export function StoredDataBanner() {
  const { locale } = useLocale();
  const pathname = usePathname() ?? "";
  const { kept, blocked } = useStoredDataHealth();
  const blockedHere = unreadableKeysForPath(pathname, blocked);
  const keptHere = unreadableKeysForPath(pathname, kept);
  if (blockedHere.length === 0 && keptHere.length === 0) return null;
  const keys = [...new Set([...blockedHere, ...keptHere])];
  return (
    <div role="alert" data-am-stored-data-banner="" className={BAR}>
      <TriangleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
      <span className="min-w-0">
        {ts(locale, blockedHere.length > 0 ? "set.quarantine.blocked" : "set.quarantine.here")}
      </span>
      <span dir="ltr" className="min-w-0 truncate font-mono text-[11px] font-medium text-[var(--am-text-secondary)]" title={keys.join(", ")}>
        {keys.map((k) => k.replace(/^azzam-marine:/, "")).join(", ")}
      </span>
      <Link href="/settings/backup" className={LINK}>
        {ts(locale, "set.quarantine.review")}
      </Link>
    </div>
  );
}

/**
 * AM-21: the activity log keeps every event, so when the browser refuses to
 * save it (storage full) this says so on every page instead of failing quietly.
 */
export function ActivityLogSaveBanner() {
  const { locale } = useLocale();
  const error = useClientActivityPersistError();
  if (!error || error === "storage-unavailable") return null;
  return (
    <div role="alert" data-am-activity-unsaved-banner="" className={BAR}>
      <TriangleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
      <span className="min-w-0">{ts(locale, "set.activity.unsaved")}</span>
      <Link href="/settings/backup" className={LINK}>
        {ts(locale, "set.quarantine.review")}
      </Link>
    </div>
  );
}
