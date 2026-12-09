"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ToastProvider } from "@/components/ui/toast";
import { ta2, type Annex02Key } from "@/i18n/annex02";
import { useClientActivity } from "@/lib/client-activity-store";
import { canViewCostClass } from "@/lib/cost-visibility";
import {
  formatDateTime,
  formatIsoDate,
  formatMoney,
  formatPercent,
} from "@/lib/format";
import {
  buildPartnerCapitalSummary,
  getPartnerById,
  listContributions,
  listPartnerWithdrawals,
  listProfitDistributions,
  partnerStatement,
  usePartners,
  usePartnersHydrated,
} from "@/lib/partners-capital-store";
import { partnerDetailsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";

const TAB_KEYS = {
  overview: "annex02.ptr.tab.overview",
  contributions: "annex02.ptr.tab.contributions",
  statement: "annex02.ptr.tab.statement",
  earnings: "annex02.ptr.tab.earnings",
  withdrawals: "annex02.ptr.tab.withdrawals",
  activity: "annex02.ptr.tab.activity",
} as const satisfies Record<string, Annex02Key>;

type PartnerTab = keyof typeof TAB_KEYS;

function isTab(value: string | null): value is PartnerTab {
  return Boolean(value && value in TAB_KEYS);
}

function moneyLabel(
  value: number,
  currency: "USD" | "EGP",
  locale: "en" | "ar",
  canSee: boolean,
): string {
  if (!canSee) return ta2(locale, "annex02.ptr.masked");
  return formatMoney(value, currency, locale);
}

function PartnerDetailsInner({ partnerId }: { partnerId: string }) {
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = usePartnersHydrated();
  usePartners();
  const activity = useClientActivity();
  const canSee = canViewCostClass("partner_capital");
  const partner = getPartnerById(partnerId);

  const [tab, setTab] = useState<PartnerTab>(() => {
    const raw = searchParams.get("tab");
    return isTab(raw) ? raw : "overview";
  });

  const summary = useMemo(
    () => (partner ? buildPartnerCapitalSummary(partner.id) : null),
    [partner],
  );

  const stmt = useMemo(
    () => (partner ? partnerStatement(partner.id) : undefined),
    [partner],
  );

  const contributions = useMemo(
    () => (partner ? listContributions(partner.id) : []),
    [partner],
  );

  const withdrawals = useMemo(
    () => (partner ? listPartnerWithdrawals(partner.id) : []),
    [partner],
  );

  const earnings = useMemo(() => {
    if (!partner) return [];
    const rows: {
      distributionId: string;
      fiscalYearCode: string;
      distributionDate: string;
      ownershipPercent: number;
      allocatedAmount: number;
      currency: "USD" | "EGP";
    }[] = [];
    for (const dist of listProfitDistributions()) {
      const line = dist.lines.find((l) => l.partnerId === partner.id);
      if (!line) continue;
      rows.push({
        distributionId: dist.id,
        fiscalYearCode: dist.fiscalYearCode,
        distributionDate: dist.distributionDate,
        ownershipPercent: line.ownershipPercent,
        allocatedAmount: line.allocatedAmount,
        currency: dist.currency,
      });
    }
    return rows.sort((a, b) =>
      b.distributionDate.localeCompare(a.distributionDate),
    );
  }, [partner]);

  const partnerActivity = useMemo(
    () =>
      partner
        ? activity.filter(
            (e) =>
              (e.entityType === "partner" && e.entityId === partner.id) ||
              (e.entityType === "partner_contribution" &&
                contributions.some((c) => c.id === e.entityId)) ||
              (e.entityType === "partner_withdrawal" &&
                withdrawals.some((w) => w.id === e.entityId)) ||
              (e.entityType === "partner_distribution" &&
                earnings.some((x) => x.distributionId === e.entityId)),
          )
        : [],
    [activity, partner, contributions, withdrawals, earnings],
  );

  function selectTab(next: PartnerTab) {
    setTab(next);
    router.replace(partnerDetailsHref(partnerId, { tab: next }), {
      scroll: false,
    });
  }

  if (!hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">…</p>
      </PageFrame>
    );
  }

  if (!partner || !summary) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.ptr.notFound")}
        </p>
        <Link
          href="/partners"
          className="am-focus-ring inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-[var(--am-blue-700)]"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
          {ta2(locale, "annex02.ptr.back")}
        </Link>
      </PageFrame>
    );
  }

  const name = locale === "ar" ? partner.nameAr : partner.nameEn;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/partners"
            className="am-focus-ring mb-2 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--am-blue-700)]"
          >
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {ta2(locale, "annex02.ptr.back")}
          </Link>
          <h1 className="am-text-page-title">
            <span dir="ltr">{partner.code}</span>
            <span className="mx-2 text-[var(--am-text-tertiary)]">—</span>
            {name}
          </h1>
          <p className="mt-1 text-[12px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.ptr.status")}: {partner.status}
            {partner.entryDate ? (
              <>
                {" · "}
                <span dir="ltr">{formatIsoDate(partner.entryDate, locale)}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>

      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.capital")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(summary.capital, "EGP", locale, canSee)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.ownershipPct")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {canSee && summary.ownershipPercent != null
              ? formatPercent(summary.ownershipPercent, locale)
              : canSee
                ? "—"
                : ta2(locale, "annex02.ptr.masked")}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.earnings")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(summary.allocatedProfit, "EGP", locale, canSee)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.outstanding")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(summary.outstandingDue, "EGP", locale, canSee)}
          </p>
        </PageSurface>
      </div>

      <div
        className="flex flex-wrap gap-1 border-b border-[var(--am-border-default)]"
        role="tablist"
      >
        {(Object.keys(TAB_KEYS) as PartnerTab[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`am-focus-ring rounded-t-[var(--am-radius-md)] px-3 py-2 text-[12px] font-medium ${
              tab === key
                ? "border-b-2 border-[var(--am-blue-700)] text-[var(--am-blue-700)]"
                : "text-[var(--am-text-secondary)]"
            }`}
            onClick={() => selectTab(key)}
          >
            {ta2(locale, TAB_KEYS[key])}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <dl className="grid gap-3 sm:grid-cols-2 text-[13px]">
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.code")}
              </dt>
              <dd dir="ltr">{partner.code}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.phone")}
              </dt>
              <dd dir="ltr">{partner.phone || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.nameEn")}
              </dt>
              <dd>{partner.nameEn}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.nameAr")}
              </dt>
              <dd>{partner.nameAr}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.stmt.closing")}
              </dt>
              <dd dir="ltr">
                {moneyLabel(summary.closingBalance, "EGP", locale, canSee)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.withdrawals")}
              </dt>
              <dd dir="ltr">
                {moneyLabel(summary.withdrawals, "EGP", locale, canSee)}
              </dd>
            </div>
          </dl>
        </PageSurface>
      ) : null}

      {tab === "statement" && stmt ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-[13px]">
            {(
              [
                ["annex02.ptr.stmt.opening", stmt.openingBalance],
                ["annex02.ptr.capital", stmt.capitalContributions],
                ["annex02.ptr.allocated", stmt.allocatedProfit],
                ["annex02.ptr.withdrawals", stmt.withdrawals],
                ["annex02.ptr.stmt.closing", stmt.closingBalance],
                ["annex02.ptr.outstanding", summary.outstandingDue],
              ] as const
            ).map(([key, value]) => (
              <div key={key}>
                <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                  {ta2(locale, key)}
                </dt>
                <dd className="font-medium tabular-nums" dir="ltr">
                  {moneyLabel(value, "EGP", locale, canSee)}
                </dd>
              </div>
            ))}
            <div>
              <dt className="text-[11px] text-[var(--am-text-tertiary)]">
                {ta2(locale, "annex02.ptr.ownershipPct")}
              </dt>
              <dd className="font-medium tabular-nums" dir="ltr">
                {canSee && stmt.ownershipPercent != null
                  ? formatPercent(stmt.ownershipPercent, locale)
                  : "—"}
              </dd>
            </div>
          </dl>
        </PageSurface>
      ) : null}

      {tab === "contributions" ? (
        <PageSurface fill={false} className="overflow-x-auto p-0">
          {contributions.length === 0 ? (
            <p className="p-4 text-[13px] text-[var(--am-text-secondary)]">
              —
            </p>
          ) : (
            <table className="am-table w-full min-w-[560px] text-start text-[13px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[11px] text-[var(--am-text-tertiary)]">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.amount")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.entryDate")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((c) => (
                  <tr
                    key={c.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-4 py-3" dir="ltr">
                      {c.id}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(c.amount, c.currency, locale, canSee)}
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {formatIsoDate(c.contributionDate, locale)}
                    </td>
                    <td className="px-4 py-3">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PageSurface>
      ) : null}

      {tab === "earnings" ? (
        <PageSurface fill={false} className="overflow-x-auto p-0">
          {earnings.length === 0 ? (
            <p className="p-4 text-[13px] text-[var(--am-text-secondary)]">
              —
            </p>
          ) : (
            <table className="am-table w-full min-w-[640px] text-start text-[13px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[11px] text-[var(--am-text-tertiary)]">
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.fiscalYear")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.ownershipPct")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.earnings")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.entryDate")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {earnings.map((row) => (
                  <tr
                    key={row.distributionId}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-4 py-3" dir="ltr">
                      {row.fiscalYearCode}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {canSee
                        ? formatPercent(row.ownershipPercent, locale)
                        : ta2(locale, "annex02.ptr.masked")}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(
                        row.allocatedAmount,
                        row.currency,
                        locale,
                        canSee,
                      )}
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {formatIsoDate(row.distributionDate, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PageSurface>
      ) : null}

      {tab === "withdrawals" ? (
        <PageSurface fill={false} className="overflow-x-auto p-0">
          {withdrawals.length === 0 ? (
            <p className="p-4 text-[13px] text-[var(--am-text-secondary)]">
              —
            </p>
          ) : (
            <table className="am-table w-full min-w-[560px] text-start text-[13px]">
              <thead>
                <tr className="border-b border-[var(--am-border-default)] text-[11px] text-[var(--am-text-tertiary)]">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.amount")}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {ta2(locale, "annex02.ptr.entryDate")}
                  </th>
                  <th className="px-4 py-3 font-medium">Class</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w) => (
                  <tr
                    key={w.id}
                    className="border-t border-[var(--am-border-default)]"
                  >
                    <td className="px-4 py-3" dir="ltr">
                      {w.id}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(w.amount, w.currency, locale, canSee)}
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {formatIsoDate(w.withdrawalDate, locale)}
                    </td>
                    <td className="px-4 py-3" dir="ltr">
                      {w.classification}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PageSurface>
      ) : null}

      {tab === "activity" ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          {partnerActivity.length === 0 ? (
            <p className="text-[13px] text-[var(--am-text-secondary)]">—</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {partnerActivity.map((e) => (
                <li
                  key={e.id}
                  className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 py-2 text-[13px]"
                >
                  <p>
                    {locale === "ar" ? e.summaryAr : e.summaryEn}
                  </p>
                  <p
                    className="mt-1 text-[11px] text-[var(--am-text-tertiary)]"
                    dir="ltr"
                  >
                    {formatDateTime(e.createdAt, locale)}
                    {e.actorNameEn
                      ? ` · ${locale === "ar" ? e.actorNameAr : e.actorNameEn}`
                      : null}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </PageSurface>
      ) : null}
    </PageFrame>
  );
}

export function PartnerDetailsView({ partnerId }: { partnerId: string }) {
  return (
    <ToastProvider>
      <PartnerDetailsInner partnerId={partnerId} />
    </ToastProvider>
  );
}
