"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  FileText,
  HandCoins,
  History,
  Landmark,
  Mail,
  MapPin,
  NotebookPen,
  Pencil,
  Phone,
  PieChart as PieIcon,
  Power,
  Scale,
  Trash2,
  UserRound,
  Wallet,
  CalendarDays,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import {
  BANNER_BUTTON_CLASS,
  BANNER_GHOST_BUTTON_CLASS,
  ModuleBanner,
} from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { PartnerDialogs, type PartnerDialogKind } from "@/components/partners/partner-dialogs";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tp, type PartnersKey } from "@/i18n/partners";
import { getBankAccountById } from "@/lib/bank-accounts-store";
import { getCashboxById } from "@/lib/cashboxes-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { formatDateTime, formatEgp, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import {
  buildPartnersCapitalDashboard,
  getPartnerById,
  listContributions,
  listPartnerWithdrawals,
  listProfitDistributions,
  partnerLedger,
  partnerStatement,
  setPartnerStatus,
  usePartnersHydrated,
  usePartnersRevision,
  type PartnerLedgerKind,
} from "@/lib/partners-capital-store";
import { partnerDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

const TABS = [
  { id: "overview", icon: UserRound },
  { id: "statement", icon: FileText },
  { id: "contributions", icon: ArrowDownToLine },
  { id: "earnings", icon: HandCoins },
  { id: "withdrawals", icon: ArrowUpFromLine },
  { id: "activity", icon: Activity },
] as const;

type PartnerTab = (typeof TABS)[number]["id"];

function isTab(value: string | null): value is PartnerTab {
  return TABS.some((t) => t.id === value);
}

const TH =
  "whitespace-nowrap px-3 py-2.5 text-start text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]";
const TD = "whitespace-nowrap px-3 py-2.5";
const NUM = "whitespace-nowrap px-3 py-2.5 text-end tabular-nums";
const THEAD = "bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]";

function kindLabel(kind: PartnerLedgerKind, locale: Locale): string {
  if (kind === "contribution") return tp(locale, "ptr.d.kind.contribution");
  if (kind === "allocation") return tp(locale, "ptr.d.kind.allocation");
  return tp(locale, `ptr.f.cls.${kind}` as PartnersKey);
}

function methodLabel(method: string, locale: Locale): string {
  const key = `ptr.f.method.${method}` as PartnersKey;
  return ["cash", "bank_transfer", "cheque"].includes(method) ? tp(locale, key) : method;
}

function accountLabel(cashboxId: string | null | undefined, bankId: string | null | undefined, locale: Locale) {
  if (cashboxId) {
    const c = getCashboxById(cashboxId);
    return c ? `${tp(locale, "ptr.f.cashbox")} · ${c.code}` : cashboxId;
  }
  if (bankId) {
    const b = getBankAccountById(bankId);
    return b ? `${tp(locale, "ptr.f.bank")} · ${b.code}` : bankId;
  }
  return "—";
}

function statusTone(status: string) {
  return status === "posted" ? ("approved" as const) : status === "draft" ? ("pending" as const) : ("out" as const);
}

function EmptyState({ icon: Icon, label }: { icon: typeof History; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-[12.5px] font-medium text-[var(--am-text-secondary)]">{label}</p>
    </div>
  );
}

function ProfileRow({ icon: Icon, label, value, ltr }: { icon: typeof Phone; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <p className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </p>
      </div>
    </div>
  );
}

function PartnerDetailsInner({ partnerId }: { partnerId: string }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const hydrated = usePartnersHydrated();
  const revision = usePartnersRevision();
  const mounted = useClientMounted();
  const ready = mounted && hydrated;
  const activity = useClientActivity();
  const canSee = mounted ? canViewCostClass("partner_capital") : true;
  const money = (v: number) => (canSee ? formatEgp(v, locale) : tp(locale, "ptr.masked"));

  const [tab, setTab] = useState<PartnerTab>(() => {
    const raw = searchParams.get("tab");
    return isTab(raw) ? raw : "overview";
  });
  const [dialog, setDialog] = useState<PartnerDialogKind | null>(null);
  const today = todayIsoDate();
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`);
  const [to, setTo] = useState(today);

  /* eslint-disable react-hooks/exhaustive-deps -- revision: recompute on any ledger write */
  const data = useMemo(() => {
    if (!ready) return null;
    const partner = getPartnerById(partnerId);
    if (!partner) return { partner: null } as const;
    const position = partnerStatement(partner.id)!;
    const stmt = partnerStatement(partner.id, { from, to })!;
    const ledger = partnerLedger(partner.id, { from, to });
    const recent = partnerLedger(partner.id).rows.slice(-6).reverse();
    const contributions = [...listContributions(partner.id)].sort((a, b) =>
      b.contributionDate.localeCompare(a.contributionDate),
    );
    const withdrawals = [...listPartnerWithdrawals(partner.id)].sort((a, b) =>
      b.withdrawalDate.localeCompare(a.withdrawalDate),
    );
    const earnings = listProfitDistributions()
      .flatMap((d) => {
        const line = d.lines.find((l) => l.partnerId === partner.id);
        return line ? [{ dist: d, line }] : [];
      })
      .sort((a, b) => b.dist.distributionDate.localeCompare(a.dist.distributionDate));
    const allRows = buildPartnersCapitalDashboard().rows;
    return { partner, position, stmt, ledger, recent, contributions, withdrawals, earnings, allRows } as const;
  }, [ready, partnerId, from, to, revision]);
  /* eslint-enable react-hooks/exhaustive-deps */

  const partnerActivity = useMemo(() => {
    if (!data?.partner) return [];
    const ids = new Set<string>([
      data.partner.id,
      ...data.contributions.map((c) => c.id),
      ...data.withdrawals.map((w) => w.id),
      ...data.earnings.map((e) => e.dist.id),
    ]);
    return activity.filter((e) => e.entityType.startsWith("partner") && ids.has(e.entityId));
  }, [activity, data]);

  function selectTab(next: PartnerTab) {
    setTab(next);
    router.replace(partnerDetailsHref(partnerId, { tab: next }), { scroll: false });
  }

  if (!data) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  if (!data.partner) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={UserRound} label={tp(locale, "ptr.d.notFound")} />
        <Link href="/partners" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tp(locale, "ptr.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const { partner, position, stmt, ledger, recent, contributions, withdrawals, earnings, allRows } = data;
  const name = locale === "ar" ? partner.nameAr || partner.nameEn : partner.nameEn || partner.nameAr;
  const active = partner.status === "active";
  const offsets = round2(position.entitlementToDate - position.distributedToDate - position.outstandingDue);

  function toggleStatus() {
    setPartnerStatus(partner.id, active ? "inactive" : "active");
    toast.push(tp(locale, "ptr.d.toast.status"));
  }

  const kpis = [
    { id: "capital", icon: Landmark, tone: "blue" as const, label: tp(locale, "ptr.d.kpi.capital"), value: money(position.capitalBalance), footer: tp(locale, "ptr.d.kpi.capitalFoot") },
    {
      id: "ownership",
      icon: Scale,
      tone: "purple" as const,
      label: tp(locale, "ptr.d.kpi.ownership"),
      value: !canSee ? tp(locale, "ptr.masked") : position.ownershipPercent == null ? "—" : formatShare(position.ownershipPercent, locale),
      footer: tp(locale, "ptr.ownership.title"),
    },
    { id: "entitlement", icon: HandCoins, tone: "green" as const, label: tp(locale, "ptr.d.kpi.entitlement"), value: money(position.entitlementToDate), footer: tp(locale, "ptr.d.kpi.entitlementFoot") },
    { id: "paid", icon: ArrowUpFromLine, tone: "orange" as const, label: tp(locale, "ptr.d.kpi.paid"), value: money(position.distributedToDate), footer: tp(locale, "ptr.d.kpi.paidFoot") },
    {
      id: "withdrawals",
      icon: Wallet,
      tone: "red" as const,
      label: tp(locale, "ptr.d.kpi.withdrawals"),
      value: money(position.withdrawalsToDate),
      footer: tp(locale, "ptr.d.kpi.withdrawalsFoot"),
    },
    {
      id: "outstanding",
      icon: PieIcon,
      tone: position.outstandingDue < 0 ? ("red" as const) : ("blue" as const),
      label: tp(locale, "ptr.d.kpi.outstanding"),
      value: money(position.outstandingDue),
      footer: tp(locale, "ptr.kpi.outstandingFoot"),
    },
  ];

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/partners"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tp(locale, "ptr.d.back")}
              </Link>
            }
            title={name}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span dir="ltr" className="font-bold text-white">
                  {partner.code}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                    active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/15 text-white/80",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", active ? "bg-emerald-300" : "bg-white/60")} aria-hidden />
                  {tp(locale, active ? "ptr.status.active" : "ptr.status.inactive")}
                </span>
                <span className="text-white/75">
                  {tp(locale, "ptr.d.since")} <span dir="ltr">{formatIsoDate(partner.entryDate, locale)}</span>
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-[20px] font-bold text-white ring-2 ring-white/30 lg:size-14 lg:text-[22px]">
                {name.trim().charAt(0).toUpperCase()}
              </span>
            }
            actions={
              <>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => setDialog("edit")}
                  aria-label={tp(locale, "ptr.crud.edit")}
                >
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tp(locale, "ptr.crud.edit")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => setDialog("delete")}
                  aria-label={tp(locale, "ptr.crud.delete")}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tp(locale, "ptr.crud.delete")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggleStatus}>
                  <Power className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tp(locale, active ? "ptr.d.deactivate" : "ptr.d.activate")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("withdrawal")}>
                  <ArrowUpFromLine className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{tp(locale, "ptr.d.withdraw")}</span>
                </button>
                <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setDialog("contribution")} disabled={!active}>
                  <ArrowDownToLine className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{tp(locale, "ptr.d.contribute")}</span>
                </button>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label={name}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)]"
        >
          {TABS.map(({ id, icon: Icon }) => {
            const selected = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(id)}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  selected
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {tp(locale, `ptr.d.tab.${id}` as PartnersKey)}
              </button>
            );
          })}
        </div>

        <div className="relative z-[1]" dir={dir}>
          {tab === "overview" ? (
            <div className="am-ptr-mid-grid">
              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <DashboardCard title={tp(locale, "ptr.d.profile")} icon={<UserRound className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
                  <div className="divide-y divide-[var(--am-border-default)]">
                    <ProfileRow icon={Phone} label={tp(locale, "ptr.f.phone")} value={partner.phone} ltr />
                    <ProfileRow icon={Mail} label={tp(locale, "ptr.f.email")} value={partner.email} ltr />
                    <ProfileRow
                      icon={MapPin}
                      label={tp(locale, locale === "ar" ? "ptr.f.addressAr" : "ptr.f.addressEn")}
                      value={locale === "ar" ? partner.addressAr || partner.addressEn : partner.addressEn || partner.addressAr}
                    />
                    <ProfileRow icon={CalendarDays} label={tp(locale, "ptr.f.entryDate")} value={formatIsoDate(partner.entryDate, locale)} ltr />
                    <ProfileRow icon={NotebookPen} label={tp(locale, "ptr.f.notes")} value={partner.notes} />
                  </div>
                </DashboardCard>
              </div>

              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <DashboardCard title={tp(locale, "ptr.d.position")} icon={<Scale className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col gap-2 p-3.5">
                  {(
                    [
                      ["ptr.d.pos.capital", position.capitalBalance, "var(--am-blue-700)"],
                      ["ptr.d.pos.entitlement", position.entitlementToDate, "var(--am-success-600)"],
                      ["ptr.d.pos.paid", -position.distributedToDate, "var(--am-warning-600)"],
                      ["ptr.d.pos.offsets", -offsets, "var(--am-danger-600)"],
                    ] as const
                  ).map(([key, value, color]) => {
                    const base = Math.max(position.capitalBalance, position.entitlementToDate, 1);
                    return (
                      <div key={key}>
                        <div className="flex items-baseline justify-between gap-2 text-[12px]">
                          <span className="font-medium text-[var(--am-text-secondary)]">{tp(locale, key)}</span>
                          <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                            {money(value)}
                          </span>
                        </div>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: canSee ? `${Math.min((Math.abs(value) / base) * 100, 100)}%` : "0%", background: color }}
                          />
                        </span>
                      </div>
                    );
                  })}
                  <div className="mt-auto flex items-center justify-between gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
                    <span className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tp(locale, "ptr.d.pos.outstanding")}</span>
                    <span
                      className={cn(
                        "text-[16px] font-extrabold tabular-nums",
                        position.outstandingDue < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-blue-700)]",
                      )}
                      dir="ltr"
                    >
                      {money(position.outstandingDue)}
                    </span>
                  </div>
                </DashboardCard>
              </div>

              <div className="min-h-0 min-w-0 [&_>_*]:h-full">
                <DashboardCard title={tp(locale, "ptr.d.recent")} icon={<History className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col p-0">
                  {recent.length === 0 ? (
                    <EmptyState icon={History} label={tp(locale, "ptr.d.noMovements")} />
                  ) : (
                    <ul className="divide-y divide-[var(--am-border-default)]">
                      {recent.map((r) => {
                        const positive = (r.effectEgp ?? 0) >= 0;
                        return (
                          <li key={`${r.kind}-${r.id}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={cn(
                                  "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                                  positive
                                    ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                                    : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                                )}
                              >
                                {positive ? <ArrowDownToLine className="size-4" aria-hidden /> : <ArrowUpFromLine className="size-4" aria-hidden />}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{kindLabel(r.kind, locale)}</p>
                                <p className="text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                                  {formatIsoDate(r.date, locale)}
                                </p>
                              </div>
                            </div>
                            <span
                              className={cn("shrink-0 text-[12.5px] font-extrabold tabular-nums", positive ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")}
                              dir="ltr"
                            >
                              {canSee ? `${positive ? "+" : "−"}${formatMoney(r.amount, r.currency, locale)}` : tp(locale, "ptr.masked")}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </DashboardCard>
              </div>
            </div>
          ) : null}

          {tab === "statement" ? (
            <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <DashboardCard
                title={tp(locale, "ptr.d.stmt.title")}
                icon={<FileText className="size-[18px]" aria-hidden />}
                headerTone="plain"
                className="h-auto"
                bodyClassName="flex flex-col gap-3 p-3.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
                    {tp(locale, "ptr.d.from")}
                    <input
                      type="date"
                      dir="ltr"
                      value={from}
                      max={to}
                      onChange={(e) => setFrom(e.target.value)}
                      className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px]"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] font-medium text-[var(--am-text-secondary)]">
                    {tp(locale, "ptr.d.to")}
                    <input
                      type="date"
                      dir="ltr"
                      value={to}
                      min={from}
                      onChange={(e) => setTo(e.target.value)}
                      className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 text-[12.5px]"
                    />
                  </label>
                </div>
                <dl className="divide-y divide-[var(--am-border-default)] rounded-[10px] border border-[var(--am-border-default)]">
                  {(
                    [
                      ["ptr.d.stmt.opening", stmt.openingBalance, "strong"],
                      ["ptr.d.stmt.contributions", stmt.capitalContributions, "plus"],
                      ["ptr.d.stmt.reductions", -stmt.capitalReductions, "minus"],
                      ["ptr.d.stmt.allocated", stmt.allocatedProfit, "plus"],
                      ["ptr.d.stmt.paid", -stmt.approvedDistributions, "minus"],
                      ["ptr.d.stmt.advances", -stmt.advances, "minus"],
                      ["ptr.d.stmt.draws", -stmt.currentDraws, "minus"],
                      ["ptr.d.stmt.adjustments", stmt.adjustments, "plus"],
                    ] as const
                  ).map(([key, value, kind]) => (
                    <div key={key} className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
                      <dt className={cn(kind === "strong" ? "font-bold text-[var(--am-text-primary)]" : "text-[var(--am-text-secondary)]")}>
                        {tp(locale, key)}
                      </dt>
                      <dd
                        className={cn(
                          "font-semibold tabular-nums",
                          kind === "plus" && value > 0 && "text-[var(--am-success-600)]",
                          kind === "minus" && value < 0 && "text-[var(--am-warning-600)]",
                          kind === "strong" && "font-bold text-[var(--am-text-primary)]",
                        )}
                        dir="ltr"
                      >
                        {money(value)}
                      </dd>
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] px-3 py-2.5">
                    <dt className="text-[13px] font-extrabold text-[var(--am-text-primary)]">{tp(locale, "ptr.d.stmt.closing")}</dt>
                    <dd className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {money(stmt.closingBalance)}
                    </dd>
                  </div>
                </dl>
                <p className="text-[11px] text-[var(--am-text-muted)]">
                  {tp(locale, "ptr.d.kpi.ownership")}:{" "}
                  <span dir="ltr" className="font-semibold">
                    {canSee && stmt.ownershipPercent != null ? formatShare(stmt.ownershipPercent, locale) : "—"}
                  </span>
                  {" · "}
                  {tp(locale, "ptr.d.fxNote")}
                </p>
              </DashboardCard>

              <DashboardCard
                title={tp(locale, "ptr.d.stmt.movements")}
                icon={<History className="size-[18px]" aria-hidden />}
                headerTone="plain"
                className="h-auto"
                bodyClassName="flex flex-col p-0"
              >
                {ledger.rows.length === 0 ? (
                  <EmptyState icon={History} label={tp(locale, "ptr.d.noMovements")} />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="am-table w-full min-w-[620px] text-[12.5px]">
                      <thead className={THEAD}>
                        <tr>
                          <th className={TH}>{tp(locale, "ptr.d.col.date")}</th>
                          <th className={TH}>{tp(locale, "ptr.d.col.type")}</th>
                          <th className={TH}>{tp(locale, "ptr.d.col.reference")}</th>
                          <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.amount")}</th>
                          <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.effect")}</th>
                          <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.balance")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-semibold">
                          <td className={TD} colSpan={5}>
                            {tp(locale, "ptr.d.stmt.opening")}
                          </td>
                          <td className={NUM} dir="ltr">
                            {money(ledger.opening)}
                          </td>
                        </tr>
                        {ledger.rows.map((r) => {
                          const positive = (r.effectEgp ?? 0) >= 0;
                          return (
                            <tr key={`${r.kind}-${r.id}`} className="border-t border-[var(--am-border-default)]">
                              <td className={TD} dir="ltr">
                                {formatIsoDate(r.date, locale)}
                              </td>
                              <td className={TD}>
                                <span className="font-semibold text-[var(--am-text-primary)]">{kindLabel(r.kind, locale)}</span>
                              </td>
                              <td className={cn(TD, "text-[var(--am-text-secondary)]")} dir="ltr">
                                {r.reference || r.id}
                              </td>
                              <td className={NUM} dir="ltr">
                                {canSee ? formatMoney(r.amount, r.currency, locale) : tp(locale, "ptr.masked")}
                              </td>
                              <td
                                className={cn(NUM, "font-bold", positive ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")}
                                dir="ltr"
                              >
                                {r.effectEgp == null ? "—" : money(r.effectEgp)}
                              </td>
                              <td className={cn(NUM, "font-semibold text-[var(--am-text-primary)]")} dir="ltr">
                                {money(r.balance)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-extrabold">
                          <td className={TD} colSpan={5}>
                            {tp(locale, "ptr.d.stmt.closing")}
                          </td>
                          <td className={cn(NUM, "text-[var(--am-blue-700)]")} dir="ltr">
                            {money(ledger.closing)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </DashboardCard>
            </div>
          ) : null}

          {tab === "contributions" ? (
            <DashboardCard
              title={tp(locale, "ptr.d.tab.contributions")}
              icon={<ArrowDownToLine className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
              action={
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setDialog("contribution")} disabled={!active}>
                  <ArrowDownToLine className="size-3.5" aria-hidden />
                  {tp(locale, "ptr.d.contribute")}
                </button>
              }
            >
              {contributions.length === 0 ? (
                <EmptyState icon={ArrowDownToLine} label={tp(locale, "ptr.d.empty")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="am-table w-full min-w-[680px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tp(locale, "ptr.d.col.date")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.reference")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.method")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.account")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.status")}</th>
                        <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.amount")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contributions.map((c) => (
                        <tr key={c.id} className="border-t border-[var(--am-border-default)]">
                          <td className={TD} dir="ltr">{formatIsoDate(c.contributionDate, locale)}</td>
                          <td className={cn(TD, "text-[var(--am-text-secondary)]")} dir="ltr">{c.reference || c.id}</td>
                          <td className={TD}>{methodLabel(c.paymentMethod, locale)}</td>
                          <td className={TD} dir="auto">{accountLabel(c.cashboxId, c.bankAccountId, locale)}</td>
                          <td className={TD}>
                            <StatusBadge label={tp(locale, `ptr.d.status.${c.status}` as PartnersKey)} tone={statusTone(c.status)} />
                          </td>
                          <td className={cn(NUM, "font-bold text-[var(--am-success-600)]")} dir="ltr">
                            {canSee ? formatMoney(c.amount, c.currency, locale) : tp(locale, "ptr.masked")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DashboardCard>
          ) : null}

          {tab === "earnings" ? (
            <DashboardCard
              title={tp(locale, "ptr.d.tab.earnings")}
              icon={<HandCoins className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
            >
              {earnings.length === 0 ? (
                <EmptyState icon={HandCoins} label={tp(locale, "ptr.dist.empty")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="am-table w-full min-w-[620px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tp(locale, "ptr.d.col.period")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.date")}</th>
                        <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.distributable")}</th>
                        <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.share")}</th>
                        <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.allocated")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {earnings.map(({ dist, line }) => (
                        <tr key={dist.id} className="border-t border-[var(--am-border-default)]">
                          <td className={cn(TD, "font-bold text-[var(--am-text-primary)]")} dir="ltr">{dist.fiscalYearCode}</td>
                          <td className={TD} dir="ltr">{formatIsoDate(dist.distributionDate, locale)}</td>
                          <td className={NUM} dir="ltr">{money(dist.distributableProfit)}</td>
                          <td className={cn(NUM, "font-semibold")} dir="ltr">
                            {canSee ? formatShare(line.ownershipPercent, locale) : tp(locale, "ptr.masked")}
                          </td>
                          <td className={cn(NUM, "font-extrabold text-[var(--am-success-600)]")} dir="ltr">{money(line.allocatedAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-extrabold">
                        <td className={TD} colSpan={4}>{tp(locale, "ptr.d.total")}</td>
                        <td className={cn(NUM, "text-[var(--am-success-600)]")} dir="ltr">
                          {money(earnings.reduce((s, e) => s + e.line.allocatedAmount, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </DashboardCard>
          ) : null}

          {tab === "withdrawals" ? (
            <DashboardCard
              title={tp(locale, "ptr.d.tab.withdrawals")}
              icon={<ArrowUpFromLine className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="flex flex-col p-0"
              action={
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setDialog("withdrawal")}>
                  <ArrowUpFromLine className="size-3.5" aria-hidden />
                  {tp(locale, "ptr.d.withdraw")}
                </button>
              }
            >
              {withdrawals.length === 0 ? (
                <EmptyState icon={ArrowUpFromLine} label={tp(locale, "ptr.d.empty")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="am-table w-full min-w-[760px] text-[12.5px]">
                    <thead className={THEAD}>
                      <tr>
                        <th className={TH}>{tp(locale, "ptr.d.col.date")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.class")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.reference")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.method")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.account")}</th>
                        <th className={TH}>{tp(locale, "ptr.d.col.status")}</th>
                        <th className={cn(TH, "text-end")}>{tp(locale, "ptr.d.col.amount")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {withdrawals.map((w) => (
                        <tr key={w.id} className="border-t border-[var(--am-border-default)]">
                          <td className={TD} dir="ltr">{formatIsoDate(w.withdrawalDate, locale)}</td>
                          <td className={cn(TD, "font-semibold text-[var(--am-text-primary)]")}>{kindLabel(w.classification, locale)}</td>
                          <td className={cn(TD, "text-[var(--am-text-secondary)]")} dir="ltr">{w.reference || w.id}</td>
                          <td className={TD}>{methodLabel(w.paymentMethod, locale)}</td>
                          <td className={TD} dir="auto">{accountLabel(w.cashboxId, w.bankAccountId, locale)}</td>
                          <td className={TD}>
                            <StatusBadge label={tp(locale, `ptr.d.status.${w.status}` as PartnersKey)} tone={statusTone(w.status)} />
                          </td>
                          <td className={cn(NUM, "font-bold text-[var(--am-warning-600)]")} dir="ltr">
                            {canSee ? formatMoney(w.amount, w.currency, locale) : tp(locale, "ptr.masked")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DashboardCard>
          ) : null}

          {tab === "activity" ? (
            <DashboardCard
              title={tp(locale, "ptr.d.tab.activity")}
              icon={<Activity className="size-[18px]" aria-hidden />}
              headerTone="plain"
              className="h-auto"
              bodyClassName="p-3.5"
            >
              {partnerActivity.length === 0 ? (
                <EmptyState icon={Activity} label={tp(locale, "ptr.d.noMovements")} />
              ) : (
                <ol className="relative flex flex-col gap-3 border-s-2 border-[var(--am-border-default)] ps-4">
                  {partnerActivity.map((e) => (
                    <li key={e.id} className="relative">
                      <span
                        className="absolute -start-[23px] top-1 size-3 rounded-full border-2 border-[var(--am-surface-raised)] bg-[var(--am-blue-700)]"
                        aria-hidden
                      />
                      <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">
                        <span dir="ltr">{formatDateTime(e.createdAt, locale)}</span>
                        {e.actorNameEn ? ` · ${locale === "ar" ? e.actorNameAr : e.actorNameEn}` : null}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </DashboardCard>
          ) : null}
        </div>
      </div>

      <PartnerDialogs
        kind={dialog}
        partnerId={partner.id}
        rows={allRows}
        onClose={() => setDialog(null)}
        onOpen={(kind) => setDialog(kind)}
        onDeleted={() => router.push("/partners")}
      />
    </PageFrame>
  );
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function PartnerDetailsView({ partnerId }: { partnerId: string }) {
  return (
    <ToastProvider>
      <PartnerDetailsInner partnerId={partnerId} />
    </ToastProvider>
  );
}
