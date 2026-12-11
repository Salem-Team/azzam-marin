"use client";

import { useMemo, useState } from "react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import {
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { ta2 } from "@/i18n/annex02";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useBankAccounts } from "@/lib/bank-accounts-store";
import { useCashboxes } from "@/lib/cashboxes-store";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatMoney, formatPercent } from "@/lib/format";
import { useFiscalYears } from "@/lib/fiscal-years-store";
import {
  buildProfitReport,
  profitReportTotals,
} from "@/lib/profit-reports";
import {
  createPartner,
  EMPTY_PARTNER_FORM,
  peekNextPartnerCode,
  recordPartnerShare,
  recordProfitDistribution,
  setOwnershipMethod,
  usePartnersCapitalDashboard,
  usePartnersHydrated,
} from "@/lib/partners-capital-store";
import { partnerDetailsHref } from "@/lib/record-routes";
import { useLocale } from "@/providers/locale-provider";
import type {
  ContributionShareMode,
  OwnershipMethod,
  PartnerFormValues,
} from "@/types/partner-capital";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[13px]";

function moneyLabel(
  value: number,
  currency: "USD" | "EGP",
  locale: "en" | "ar",
  canSee: boolean,
): string {
  if (!canSee) return ta2(locale, "annex02.ptr.masked");
  return formatMoney(value, currency, locale);
}

function PartnersInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const hydrated = usePartnersHydrated();
  const dash = usePartnersCapitalDashboard();
  const cashboxes = useCashboxes();
  const banks = useBankAccounts();
  const fiscalYears = useFiscalYears();
  const canSee = canViewCostClass("partner_capital");

  const [form, setForm] = useState<PartnerFormValues>({
    ...EMPTY_PARTNER_FORM,
    entryDate: "2026-01-01",
  });
  const [sharePartnerId, setSharePartnerId] = useState("");
  const [shareMode, setShareMode] = useState<ContributionShareMode>("amount");
  const [shareValue, setShareValue] = useState("");
  const [currency, setCurrency] = useState<"USD" | "EGP">("EGP");
  const [treasury, setTreasury] = useState("");
  const [distributable, setDistributable] = useState("");
  const [fyId, setFyId] = useState("");

  const nextCode = hydrated ? peekNextPartnerCode() : "PTR-…";

  let suggestedProfit = 0;
  if (hydrated) {
    try {
      suggestedProfit = profitReportTotals(buildProfitReport()).estimatedProfit;
    } catch {
      suggestedProfit = 0;
    }
  }

  const openFy = useMemo(
    () =>
      [...fiscalYears]
        .filter((y) => y.status === "open")
        .sort((a, b) => b.startDate.localeCompare(a.startDate))[0],
    [fiscalYears],
  );

  const partnerOptions = useMemo(
    () => [
      { id: "", label: "—" },
      ...dash.rows.map((p) => ({
        id: p.partnerId,
        label: `${locale === "ar" ? p.nameAr : p.nameEn} (${p.partnerCode})`,
        secondary: p.partnerCode,
        keywords: `${p.nameEn} ${p.nameAr} ${p.partnerCode}`,
      })),
    ],
    [dash.rows, locale],
  );

  const treasuryOptions = useMemo(() => {
    const rows: { id: string; label: string; secondary?: string }[] = [
      { id: "", label: ta2(locale, "annex02.ptr.treasuryNone") },
    ];
    for (const c of cashboxes.filter((x) => x.status === "active")) {
      rows.push({
        id: `cb:${c.id}`,
        label: `${ta2(locale, "annex02.ptr.cashbox")}: ${c.code} (${c.currency})`,
        secondary: c.code,
      });
    }
    for (const b of banks.filter((x) => x.status === "active")) {
      rows.push({
        id: `bk:${b.id}`,
        label: `${ta2(locale, "annex02.ptr.bank")}: ${b.code} (${b.currency})`,
        secondary: b.code,
      });
    }
    return rows;
  }, [banks, cashboxes, locale]);

  const fiscalYearOptions = useMemo(
    () => [
      { id: "", label: ta2(locale, "annex02.ptr.fiscalYear") },
      ...fiscalYears.map((y) => ({
        id: y.id,
        label: `${y.code} (${y.status})`,
        secondary: y.code,
      })),
    ],
    [fiscalYears, locale],
  );

  function parseTreasury(): {
    cashboxId: string | null;
    bankAccountId: string | null;
  } {
    if (!treasury) return { cashboxId: null, bankAccountId: null };
    if (treasury.startsWith("cb:")) {
      return { cashboxId: treasury.slice(3), bankAccountId: null };
    }
    if (treasury.startsWith("bk:")) {
      return { cashboxId: null, bankAccountId: treasury.slice(3) };
    }
    return { cashboxId: null, bankAccountId: null };
  }

  function submitPartner() {
    try {
      const created = createPartner(form);
      setForm({ ...EMPTY_PARTNER_FORM, entryDate: form.entryDate });
      setSharePartnerId(created.id);
      toast.push(
        locale === "ar"
          ? `تمت إضافة ${created.code} — حدّد المساهمة`
          : `${created.code} added — set share`,
      );
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "error");
    }
  }

  function submitShare() {
    try {
      const funding = parseTreasury();
      const created = recordPartnerShare({
        partnerId: sharePartnerId,
        mode: shareMode,
        amount: shareMode === "amount" ? Number(shareValue) : undefined,
        percent: shareMode === "percent" ? Number(shareValue) : undefined,
        currency,
        cashboxId: funding.cashboxId,
        bankAccountId: funding.bankAccountId,
      });
      setShareValue("");
      toast.push(
        locale === "ar"
          ? `مساهمة ${formatCount(created.amount)} ${created.currency}`
          : `Share recorded ${formatCount(created.amount)} ${created.currency}`,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "error";
      const mapped =
        msg === "need-base-capital"
          ? locale === "ar"
            ? "يلزم رأس مال مسجّل أولًا قبل النسبة"
            : "Post capital first before using %"
          : msg === "invalid-percent"
            ? locale === "ar"
              ? "النسبة يجب أن تكون بين 0 و 100"
              : "Percent must be between 0 and 100"
            : msg;
      toast.push(mapped);
    }
  }

  function changeOwnership(method: OwnershipMethod) {
    setOwnershipMethod(method);
    toast.push(
      method === "capital_pro_rata"
        ? locale === "ar"
          ? "الملكية من رأس المال"
          : "Ownership from capital"
        : locale === "ar"
          ? "جدول ملكية يدوي"
          : "Manual ownership schedule",
    );
  }

  function submitDistribution() {
    try {
      const fy =
        fiscalYears.find((y) => y.id === fyId) ?? openFy;
      if (!fy) throw new Error(locale === "ar" ? "لا توجد سنة مالية" : "No fiscal year");
      recordProfitDistribution({
        fiscalYearId: fy.id,
        fiscalYearCode: fy.code,
        distributableProfit: Number(distributable),
        currency: "EGP",
        distributionDate: todayIsoDate(),
      });
      setDistributable("");
      toast.push(locale === "ar" ? "تم تسجيل التوزيع" : "Distribution recorded");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "error");
    }
  }

  if (!hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">…</p>
      </PageFrame>
    );
  }

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="am-text-page-title">{ta2(locale, "annex02.ptr.title")}</h1>
          <p className="mt-1 max-w-3xl text-[12px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.ptr.hint")}
          </p>
          <p className="mt-1 max-w-3xl text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.honesty.feLocal")}
          </p>
        </div>
        <label className="flex flex-col gap-1 text-[12px]">
          {ta2(locale, "annex02.ptr.ownership")}
          <SearchableEntitySelect
            className={`${inputClass} min-w-[200px]`}
            label={ta2(locale, "annex02.ptr.ownership")}
            value={dash.ownershipMethod}
            options={[
              {
                id: "capital_pro_rata",
                label: ta2(locale, "annex02.ptr.ownership.proRata"),
              },
              {
                id: "manual_schedule",
                label: ta2(locale, "annex02.ptr.ownership.manual"),
              },
            ]}
            onChange={(id) => changeOwnership(id as OwnershipMethod)}
          />
        </label>
      </div>

      <div className="am-kpi-grid">
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.capitalTotal")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(dash.totalCapital, "EGP", locale, canSee)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.partners")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {dash.activeCount}/{dash.partnerCount}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.allocated")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(dash.totalAllocatedProfit, "EGP", locale, canSee)}
          </p>
        </PageSurface>
        <PageSurface fill={false} className="p-4">
          <p className="text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.outstanding")}
          </p>
          <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
            {moneyLabel(
              dash.totalAllocatedProfit - dash.totalWithdrawals,
              "EGP",
              locale,
              canSee,
            )}
          </p>
        </PageSurface>
      </div>

      <PageSurface fill={false} className="p-4 md:p-5">
        <h2 className="text-[13px] font-semibold">
          {ta2(locale, "annex02.ptr.create")}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.code")}
            <input
              className={`${inputClass} text-[var(--am-text-secondary)]`}
              value={nextCode}
              readOnly
              dir="ltr"
              title={ta2(locale, "annex02.ptr.codeAuto")}
            />
            <span className="text-[11px] text-[var(--am-text-tertiary)]">
              {ta2(locale, "annex02.ptr.codeAuto")}
            </span>
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.nameEn")}
            <input
              className={inputClass}
              value={form.nameEn}
              onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.nameAr")}
            <input
              className={inputClass}
              value={form.nameAr}
              onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.phone")}
            <input
              className={inputClass}
              value={form.phone}
              dir="ltr"
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-[12px]">
            {ta2(locale, "annex02.ptr.entryDate")}
            <input
              className={inputClass}
              type="date"
              value={form.entryDate}
              dir="ltr"
              onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
            />
          </label>
        </div>
        <button
          type="button"
          className="am-btn am-btn--primary am-focus-ring mt-4"
          onClick={submitPartner}
        >
          {ta2(locale, "annex02.ptr.create")}
        </button>
      </PageSurface>

      {dash.partnerCount > 0 ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <h2 className="text-[13px] font-semibold">
            {ta2(locale, "annex02.ptr.contribute")}
          </h2>
          <p className="mt-1 text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.shareHint")}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-[12px]">
              {ta2(locale, "annex02.ptr.partner")}
              <SearchableEntitySelect
                className={inputClass}
                label={ta2(locale, "annex02.ptr.partner")}
                value={sharePartnerId}
                options={partnerOptions}
                onChange={setSharePartnerId}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              {ta2(locale, "annex02.ptr.shareMode")}
              <SearchableEntitySelect
                className={inputClass}
                label={ta2(locale, "annex02.ptr.shareMode")}
                value={shareMode}
                options={[
                  {
                    id: "amount",
                    label: ta2(locale, "annex02.ptr.shareMode.amount"),
                  },
                  {
                    id: "percent",
                    label: ta2(locale, "annex02.ptr.shareMode.percent"),
                  },
                ]}
                onChange={(id) => setShareMode(id as ContributionShareMode)}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              {shareMode === "percent"
                ? ta2(locale, "annex02.ptr.percent")
                : ta2(locale, "annex02.ptr.amount")}
              <input
                className={inputClass}
                type="number"
                min={0}
                step="any"
                dir="ltr"
                value={shareValue}
                onChange={(e) => setShareValue(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              {ta2(locale, "annex02.ptr.currency")}
              <SearchableEntitySelect
                className={inputClass}
                label={ta2(locale, "annex02.ptr.currency")}
                value={currency}
                options={[
                  { id: "EGP", label: "EGP" },
                  { id: "USD", label: "USD" },
                ]}
                onChange={(id) => setCurrency(id as "USD" | "EGP")}
              />
            </label>
            <label className="flex flex-col gap-1 text-[12px] sm:col-span-2">
              {ta2(locale, "annex02.ptr.treasury")}
              <SearchableEntitySelect
                className={inputClass}
                label={ta2(locale, "annex02.ptr.treasury")}
                value={treasury}
                options={treasuryOptions}
                onChange={setTreasury}
              />
            </label>
          </div>
          <button
            type="button"
            className="am-btn am-btn--secondary am-focus-ring mt-4"
            onClick={submitShare}
            disabled={!sharePartnerId || !shareValue}
          >
            {ta2(locale, "annex02.ptr.contribute")}
          </button>
        </PageSurface>
      ) : null}

      {dash.partnerCount > 0 ? (
        <PageSurface fill={false} className="p-4 md:p-5">
          <h2 className="text-[13px] font-semibold">
            {ta2(locale, "annex02.ptr.distribute")}
          </h2>
          <p className="mt-1 text-[11px] text-[var(--am-text-tertiary)]">
            {ta2(locale, "annex02.ptr.suggestedProfitHint")}
          </p>
          <p className="mt-2 text-[12px] text-[var(--am-text-secondary)]">
            {ta2(locale, "annex02.ptr.suggestedProfit")}:{" "}
            <span dir="ltr">
              {moneyLabel(suggestedProfit, "USD", locale, canSee)}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <SearchableEntitySelect
              className={`${inputClass} max-w-xs`}
              label={ta2(locale, "annex02.ptr.fiscalYear")}
              value={fyId || openFy?.id || ""}
              options={fiscalYearOptions}
              onChange={setFyId}
            />
            <input
              className={`${inputClass} max-w-[180px]`}
              type="number"
              min={0}
              dir="ltr"
              placeholder={ta2(locale, "annex02.ptr.distributable")}
              value={distributable}
              onChange={(e) => setDistributable(e.target.value)}
            />
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={submitDistribution}
            >
              {ta2(locale, "annex02.ptr.distribute")}
            </button>
          </div>
        </PageSurface>
      ) : null}

      {dash.rows.length === 0 ? (
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {ta2(locale, "annex02.ptr.empty")}
        </p>
      ) : (
        <PageSurface fill={false} className="overflow-x-auto p-0">
          <table className="am-table w-full min-w-[720px] text-start text-[13px]">
            <thead>
              <tr className="border-b border-[var(--am-border-default)] text-[11px] text-[var(--am-text-tertiary)]">
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.code")}
                </th>
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.partner")}
                </th>
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.capital")}
                </th>
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.ownershipPct")}
                </th>
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.earnings")}
                </th>
                <th className="px-4 py-3 font-medium">
                  {ta2(locale, "annex02.ptr.outstanding")}
                </th>
              </tr>
            </thead>
            <tbody>
              {dash.rows.map((row) => {
                const href = partnerDetailsHref(row.partnerId);
                const label = `${row.partnerCode} — ${locale === "ar" ? row.nameAr : row.nameEn}`;
                return (
                  <RecordTableRow key={row.partnerId}>
                    <td className="relative px-4 py-3 font-medium" dir="ltr">
                      <StretchedRecordLink href={href} label={label}>
                        {row.partnerCode}
                      </StretchedRecordLink>
                    </td>
                    <td className="px-4 py-3">
                      {locale === "ar" ? row.nameAr : row.nameEn}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(row.capital, "EGP", locale, canSee)}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {canSee && row.ownershipPercent != null
                        ? formatPercent(row.ownershipPercent, locale)
                        : canSee
                          ? "—"
                          : ta2(locale, "annex02.ptr.masked")}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(row.allocatedProfit, "EGP", locale, canSee)}
                    </td>
                    <td className="px-4 py-3 tabular-nums" dir="ltr">
                      {moneyLabel(row.outstandingDue, "EGP", locale, canSee)}
                    </td>
                  </RecordTableRow>
                );
              })}
            </tbody>
          </table>
        </PageSurface>
      )}
    </PageFrame>
  );
}

export function PartnersWorkspace() {
  return (
    <ToastProvider>
      <PartnersInner />
    </ToastProvider>
  );
}
