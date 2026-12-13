"use client";

import Link from "next/link";
import { Camera, Scale } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { BannerBackLink, FinanceBanner, FinanceHome, FinanceSectionNav, HubEmpty } from "@/components/finance/finance-hub-ui";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { NetWorthTable } from "@/components/net-worth/net-worth-table";
import { tnw } from "@/i18n/net-worth";
import { formatCount, formatDateTime, formatShare } from "@/lib/format";
import { computeNetWorth, getNetWorthSnapshotById, useNetWorthSnapshots } from "@/lib/net-worth-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";

export function NetWorthSnapshotDetails({ id }: { id: string }) {
  // Reads module stores during render — opt out of React Compiler caching.
  "use no memo";
  const { locale } = useLocale();
  const mounted = useClientMounted();
  useNetWorthSnapshots();
  if (!mounted) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false} className="min-h-[240px] animate-pulse" aria-hidden>
          <span className="sr-only">Loading</span>
        </PageSurface>
      </PageFrame>
    );
  }
  const s = getNetWorthSnapshotById(id);
  if (!s) {
    return (
      <PageFrame className="am-page--flow">
        <PageSurface fill={false}>
          <HubEmpty
            icon={Scale}
            message={tnw(locale, "nw.notFound")}
            action={
              <Link href="/net-worth" className="am-btn am-btn--primary am-focus-ring">
                {tnw(locale, "nw.back")}
              </Link>
            }
          />
        </PageSurface>
      </PageFrame>
    );
  }
  const now = computeNetWorth();
  return (
    <FinanceHome>
      <div className="relative z-[1] shrink-0">
        <FinanceBanner
          icon={Camera}
          eyebrow={<BannerBackLink href="/net-worth" label={tnw(locale, "nw.back")} />}
          title={<span dir="ltr">{s.number}</span>}
          subtitle={
            <span>
              <span dir="ltr">{formatDateTime(s.takenAt, locale)}</span> · {locale === "ar" ? s.userNameAr || s.userNameEn : s.userNameEn || s.userNameAr}
            </span>
          }
        />
      </div>
      <div className="relative z-[1] mt-3 flex min-w-0 flex-col gap-3">
        <FinanceSectionNav />
        <DashboardCard title={tnw(locale, "nw.d.figures")} icon={<Scale className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-0">
          <NetWorthTable figures={s.figures} compare={now} />
          <div className="flex flex-col gap-1 px-3.5 pb-3 text-[11.5px] text-[var(--am-text-muted)]">
            <p>{tnw(locale, "nw.coverage", { pct: formatShare((s.figures.coverage) * 100, locale), n: formatCount(s.figures.stockLines, locale) })}</p>
            <p>{tnw(locale, "nw.d.change")}</p>
            {s.notes ? <p className="whitespace-pre-wrap text-[var(--am-text-secondary)]">{s.notes}</p> : null}
          </div>
        </DashboardCard>
        <p className="text-[11px] text-[var(--am-text-muted)]">{tnw(locale, "nw.honesty")}</p>
      </div>
    </FinanceHome>
  );
}
