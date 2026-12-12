"use client";

import { FlaskConical } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { ts } from "@/i18n/settings";
import {
  cleanLegacyDemoRecords,
  ensureDemoPackInstalled,
  useActiveWorkspace,
  useLegacyDemoRecordsPresent,
} from "@/lib/demo-data";
import { logClientActivity } from "@/lib/log-client-activity";
import { useLocale } from "@/providers/locale-provider";

const BAR =
  "flex shrink-0 items-center gap-2 border-b border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_12%,var(--am-surface-raised))] px-[var(--am-page-gutter-mobile)] py-1.5 text-[12px] font-semibold text-[var(--am-text-primary)] sm:px-[var(--am-page-gutter-tablet)] lg:px-[var(--am-page-gutter-desktop)]";

const LINK =
  "am-focus-ring shrink-0 rounded-[var(--am-radius-sm)] px-1.5 text-[var(--am-blue-700)] underline-offset-2 hover:underline";

/**
 * Shell banner on every page:
 * - demo workspace: persistent demo label (and one-time demo pack install);
 * - real workspace with demo records left by older builds: silent automatic
 *   cleanup (no banner). Cleanup changes nothing when real documents depend on
 *   demo records; Settings → Backup keeps the manual path for that case.
 */
export function DemoDataBanner() {
  const { locale } = useLocale();
  const workspace = useActiveWorkspace();
  const legacy = useLegacyDemoRecordsPresent();

  const cleanupTried = useRef(false);

  useEffect(() => {
    if (workspace === "demo") ensureDemoPackInstalled();
  }, [workspace]);

  useEffect(() => {
    if (!legacy || cleanupTried.current) return;
    cleanupTried.current = true;
    try {
      const r = cleanLegacyDemoRecords();
      logClientActivity({
        entityType: "demo_data",
        entityId: "legacy-cleanup",
        action: "delete",
        summaryEn: `Auto-removed legacy demo records: ${r.removed.invoices} invoices, ${r.removed.shipments} shipments, ${r.removed.stockRows} stock rows, ${r.removed.treasuryAccounts} opening balances`,
        summaryAr: `حذف تلقائي لسجلات العرض القديمة: ${r.removed.invoices} فاتورة، ${r.removed.shipments} شحنة، ${r.removed.stockRows} صف مخزون، ${r.removed.treasuryAccounts} رصيد افتتاحي`,
      });
    } catch {
      /* blocked by dependent real documents — left unchanged, manual path in Settings → Backup */
    }
  }, [legacy]);

  if (workspace === "demo") {
    return (
      <div role="status" data-demo-banner="workspace" className={BAR}>
        <FlaskConical className="size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
        <span className="min-w-0 flex-1">{ts(locale, "set.demo.banner")}</span>
        <Link href="/settings/backup" className={LINK}>
          {ts(locale, "set.demo.bannerAction")}
        </Link>
      </div>
    );
  }
  return null;
}
