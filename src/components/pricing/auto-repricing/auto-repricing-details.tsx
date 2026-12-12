"use client";

"use no memo";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  Calculator,
  CheckCheck,
  CircleSlash,
  Coins,
  History,
  Layers,
  ListChecks,
  ListX,
  NotebookPen,
  Pencil,
  Percent,
  Power,
  RefreshCcw,
  Ruler,
  ShieldCheck,
  Sigma,
  Tags,
  TrendingUp,
  TriangleAlert,
  Zap,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import {
  basisLabel,
  DeltaBadge,
  EmptyState,
  formatFx,
  formatUnitPrice,
  HonestyNote,
  lineStatusLabel,
  partyName,
  roundingLabel,
  RuleTypeChip,
  ruleName,
  skipReasonLabel,
  StatusPill,
  TH,
  THEAD,
  typeLabel,
  useRepricingAccess,
} from "@/components/pricing/auto-repricing/auto-repricing-shared";
import { AutoRepricingRuleDialog } from "@/components/pricing/auto-repricing/auto-repricing-rule-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tarh, type AutomaticRepricingKey } from "@/i18n/automatic-repricing-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import { groupRepriceRuns, type RepriceRun } from "@/lib/automatic-repricing-overview";
import {
  applyAutoReprice,
  AutoRepriceError,
  previewAutoRepriceDetailed,
  setAutoRepriceRuleActive,
  useAutoRepriceRules,
  useAutoRepriceRulesHydrated,
  type AutoRepricePreviewLineExt,
  type AutoRepricePreviewResult,
  type AutoRepriceRuleExt,
} from "@/lib/automatic-repricing-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { getLatestExchangeRate, useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { itemDetailsHref, priceHistoryEntryDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PriceList } from "@/types/pricing";

type DetailTab = "preview" | "runs" | "activity";

const TABS: { id: DetailTab; key: AutomaticRepricingKey; icon: typeof History }[] = [
  { id: "preview", key: "arh.d.tab.preview", icon: Calculator },
  { id: "runs", key: "arh.d.tab.runs", icon: History },
  { id: "activity", key: "arh.d.tab.activity", icon: Activity },
];

function avg(values: number[]): number | null {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

/** Generic calculation text — never shows item cost to roles without cost visibility. */
function lineReason(locale: Locale, line: AutoRepricePreviewLineExt, canSeeCost: boolean): string {
  if (line.basis === "cost_margin" && !canSeeCost) {
    return `${tarh(locale, "arh.p.costHidden")} · ${tarh(locale, "arh.basis.margin", { m: line.marginPct ?? 0 })}`;
  }
  return locale === "ar" ? line.reasonAr : line.reasonEn;
}

/* ─────────────────────────── Configuration ─────────────────────────── */

function ConfigRow({ icon: Icon, label, value, ltr }: { icon: typeof Tags; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function ConfigCard({ rule, list }: { rule: AutoRepriceRuleExt; list: PriceList | undefined }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tarh(locale, "arh.d.cfg.title")}
      icon={<Ruler className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3 pt-1"
    >
      <div className="grid grid-cols-1 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0">
        <ConfigRow icon={Calculator} label={tarh(locale, "arh.d.cfg.type")} value={<RuleTypeChip type={rule.ruleType} />} />
        <ConfigRow
          icon={Layers}
          label={tarh(locale, "arh.d.cfg.list")}
          value={
            list ? (
              <Link href={priceListDetailsHref(list.id)} className="am-focus-ring rounded font-bold text-[var(--am-blue-700)] hover:underline">
                <span dir="ltr">{list.code}</span> · {partyName(locale, list.nameEn, list.nameAr)}
              </Link>
            ) : (
              <span className="text-[var(--am-danger-600)]">{tarh(locale, "arh.d.cfg.listMissing")}</span>
            )
          }
        />
        <ConfigRow icon={Coins} label={tarh(locale, "arh.d.cfg.currency")} value={rule.currency} ltr />
        {rule.ruleType === "margin_on_cost" ? (
          <ConfigRow
            icon={Percent}
            label={tarh(locale, "arh.d.cfg.marginSource")}
            value={`${tarh(locale, `arh.d.cfg.marginSource.${rule.marginSource}` as AutomaticRepricingKey)} · ${rule.marginPct}%`}
          />
        ) : (
          <ConfigRow icon={Sigma} label={tarh(locale, "arh.table.basis")} value={basisLabel(locale, rule)} />
        )}
        <ConfigRow icon={Ruler} label={tarh(locale, "arh.d.cfg.rounding")} value={roundingLabel(locale, rule.rounding)} ltr />
        <ConfigRow icon={ListChecks} label={tarh(locale, "arh.d.cfg.minChange")} value={`${rule.minChangePct}%`} ltr />
        {rule.ruleType === "fx_linked" && rule.currency === "EGP" ? (
          <ConfigRow
            icon={RefreshCcw}
            label={tarh(locale, "arh.d.cfg.catalogSync")}
            value={tarh(locale, rule.syncCatalogEgp ? "arh.d.cfg.catalogSyncOn" : "arh.d.cfg.catalogSyncOff")}
          />
        ) : null}
        <ConfigRow icon={CalendarClock} label={tarh(locale, "arh.d.cfg.updated")} value={formatDateTime(rule.updatedAt, locale)} />
      </div>
      {rule.notes ? (
        <p className="mt-1 flex items-start gap-2 border-t border-[var(--am-border-default)] pt-2 text-[12px] text-[var(--am-text-secondary)]">
          <NotebookPen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {rule.notes}
        </p>
      ) : null}
      <p className="mt-auto flex items-start gap-1.5 pt-2 text-[10.5px] font-medium text-[var(--am-text-muted)]">
        <ShieldCheck className="mt-px size-3 shrink-0" aria-hidden />
        {tarh(locale, "arh.d.cfg.usdKept")}
      </p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Impact ─────────────────────────── */

function ImpactCard({ preview }: { preview: AutoRepricePreviewResult | null }) {
  const { locale } = useLocale();
  const lines = preview?.lines ?? [];
  const up = lines.filter((l) => l.status === "change" && l.proposedPrice > l.previousPrice).length;
  const down = lines.filter((l) => l.status === "change" && l.proposedPrice < l.previousPrice).length;
  const below = lines.filter((l) => l.status === "below_threshold").length;
  const same = lines.filter((l) => l.status === "unchanged").length;
  const skipped = (preview?.skipped ?? []).filter((s) => s.reason !== "currency").length;
  const total = Math.max(1, up + down + below + same + skipped);
  const segments = [
    { key: "up", label: tarh(locale, "arh.c.up"), value: up, color: "var(--am-blue-700)", icon: TrendingUp },
    { key: "down", label: tarh(locale, "arh.c.down"), value: down, color: "var(--am-warning-600)", icon: TrendingUp },
    { key: "same", label: tarh(locale, "arh.p.status.unchanged"), value: same, color: "var(--am-success-600)", icon: CheckCheck },
    { key: "below", label: tarh(locale, "arh.p.status.below_threshold"), value: below, color: "var(--am-text-muted)", icon: CircleSlash },
    { key: "skip", label: tarh(locale, "arh.p.skipped"), value: skipped, color: "var(--am-danger-600)", icon: ListX },
  ];
  const movers = lines
    .filter((l) => l.status === "change")
    .sort((a, b) => Math.abs(b.changePct ?? 0) - Math.abs(a.changePct ?? 0))
    .slice(0, 3);
  return (
    <DashboardCard
      title={tarh(locale, "arh.d.kpi.impact")}
      icon={<Sigma className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
          {segments.map((s) =>
            s.value > 0 ? <span key={s.key} className="h-full" style={{ width: `${(s.value / total) * 100}%`, background: s.color }} /> : null,
          )}
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {segments.map((s) => (
            <li key={s.key} className="flex items-center gap-2 px-1.5 py-1">
              <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{s.label}</span>
              <span className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(s.value, locale)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--am-border-default)] pt-2">
        {movers.length === 0 ? (
          <p className="flex flex-1 items-center justify-center px-2 py-3 text-center text-[11.5px] font-medium text-[var(--am-success-600)]">
            {tarh(locale, "arh.table.inSync")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {movers.map((l) => (
              <li key={l.itemId} className="flex items-center gap-2 px-1 py-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                    {l.itemCode}
                  </span>
                  <span className="block truncate text-[10.5px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                    {formatUnitPrice(l.previousPrice, l.currency, locale)} → {formatUnitPrice(l.proposedPrice, l.currency, locale)}
                  </span>
                </span>
                <DeltaBadge pct={l.changePct} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}

function FxCard({ preview, runs }: { preview: AutoRepricePreviewResult | null; runs: RepriceRun[] }) {
  const { locale } = useLocale();
  const fx = preview?.fx ?? null;
  const lastRunFx = runs[0]?.fxEgpPerUsd ?? null;
  const fxDelta = fx && lastRunFx ? ((fx.egpPerUsd - lastRunFx) / lastRunFx) * 100 : null;
  return (
    <DashboardCard
      title={tarh(locale, "arh.fx.current")}
      icon={<Coins className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      <div className="flex flex-col items-center justify-center gap-1 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-4 text-center">
        <span className="text-[24px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
          {fx ? formatFx(fx.egpPerUsd) : "—"}
        </span>
        <span className="text-[11.5px] font-semibold text-[var(--am-text-muted)]">
          {fx ? `${tarh(locale, "arh.fx.perUsd")} · ${formatIsoDate(fx.effectiveDate, locale)}` : tarh(locale, "arh.fx.none")}
        </span>
      </div>
      <dl className="divide-y divide-[var(--am-border-default)] text-[12px]">
        <div className="flex items-baseline justify-between gap-2 py-2">
          <dt className="text-[var(--am-text-secondary)]">{tarh(locale, "arh.r.fx")} · {tarh(locale, "arh.d.kpi.lastRun")}</dt>
          <dd className="flex items-center gap-1.5 font-bold tabular-nums" dir="ltr">
            {formatFx(lastRunFx)}
            {fxDelta != null ? <DeltaBadge pct={fxDelta} /> : null}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2 py-2">
          <dt className="text-[var(--am-text-secondary)]">{tarh(locale, "arh.d.kpi.lastRun")}</dt>
          <dd className="font-semibold tabular-nums text-[var(--am-text-primary)]">{runs[0] ? formatDateTime(runs[0].at, locale) : tarh(locale, "arh.table.never")}</dd>
        </div>
      </dl>
    </DashboardCard>
  );
}

/* ─────────────────────────── Preview & confirm ─────────────────────────── */

function PreviewPanel({ rule, list, preview }: { rule: AutoRepriceRuleExt; list: PriceList | undefined; preview: AutoRepricePreviewResult | null }) {
  const { locale } = useLocale();
  const toast = useToast();
  const { canApply, canSeeCost } = useRepricingAccess();
  const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const lines = preview?.lines ?? [];
  const skipped = (preview?.skipped ?? []).filter((s) => s.reason !== "currency");
  const defaults = new Set(lines.filter((l) => l.status === "change").map((l) => l.itemId));
  const selected = new Set([...(selection ?? defaults)].filter((id) => lines.some((l) => l.itemId === id)));
  const chosen = lines.filter((l) => selected.has(l.itemId));
  const up = chosen.filter((l) => l.proposedPrice > l.previousPrice).length;
  const down = chosen.filter((l) => l.proposedPrice < l.previousPrice).length;
  const blocked = !rule.active || !canApply || !list;
  const catalogSync = rule.ruleType === "fx_linked" && rule.currency === "EGP" && rule.syncCatalogEgp;
  const actor = currentActivityActor();

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelection(next);
  }

  function apply() {
    if (chosen.length === 0 || blocked || !ack) return;
    try {
      const written = applyAutoReprice(rule.id, { itemIds: chosen.map((l) => l.itemId) });
      toast.push(tarh(locale, "arh.toast.applied", { n: formatCount(written.length, locale) }));
      setSelection(null);
    } catch (error) {
      toast.push(
        error instanceof AutoRepriceError ? tarh(locale, "arh.toast.fxMissing") : tarh(locale, "arh.toast.error"),
        "error",
      );
    } finally {
      setConfirmOpen(false);
      setAck(false);
    }
  }

  const statusTone = (l: AutoRepricePreviewLineExt) =>
    l.status === "change"
      ? "text-[var(--am-blue-700)]"
      : l.status === "unchanged"
        ? "text-[var(--am-success-600)]"
        : "text-[var(--am-text-muted)]";

  const toolbar = (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11.5px] font-semibold tabular-nums text-[var(--am-text-secondary)]">
        {tarh(locale, "arh.p.selected", { n: formatCount(chosen.length, locale), total: formatCount(lines.length, locale) })}
      </span>
      <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setSelection(new Set(defaults))} disabled={lines.length === 0}>
        <CheckCheck className="size-3.5" aria-hidden />
        {tarh(locale, "arh.p.selectAll")}
      </button>
      <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => setSelection(new Set())} disabled={chosen.length === 0}>
        {tarh(locale, "arh.p.clear")}
      </button>
      <button
        type="button"
        className="am-btn am-btn--primary am-btn--sm am-focus-ring"
        disabled={chosen.length === 0 || blocked}
        onClick={() => setConfirmOpen(true)}
      >
        <Zap className="size-3.5" aria-hidden />
        {tarh(locale, "arh.p.apply")}
      </button>
    </div>
  );

  return (
    <DashboardCard
      title={tarh(locale, "arh.p.title")}
      icon={<Calculator className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
      action={toolbar}
    >
      {!rule.active || !canApply ? (
        <p className="flex items-start gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3.5 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {tarh(locale, !rule.active ? "arh.p.inactive" : "arh.p.unauthorized")}
        </p>
      ) : null}
      {lines.length === 0 ? (
        <EmptyState icon={Calculator} label={tarh(locale, "arh.p.empty")} />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[880px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={cn(TH, "w-10")}>
                    <input
                      type="checkbox"
                      aria-label={tarh(locale, "arh.p.selectAll")}
                      checked={chosen.length > 0 && chosen.length === lines.length}
                      ref={(el) => {
                        if (el) el.indeterminate = chosen.length > 0 && chosen.length < lines.length;
                      }}
                      onChange={(e) => setSelection(e.target.checked ? new Set(lines.map((l) => l.itemId)) : new Set())}
                      className="am-focus-ring size-4 accent-[var(--am-blue-700)]"
                    />
                  </th>
                  <th className={TH}>{tarh(locale, "arh.p.item")}</th>
                  <th className={cn(TH, "text-end")}>{tarh(locale, "arh.p.current")}</th>
                  <th className={cn(TH, "text-end")}>{tarh(locale, "arh.p.proposed")}</th>
                  <th className={TH}>{tarh(locale, "arh.p.change")}</th>
                  <th className={TH}>{tarh(locale, "arh.p.reason")}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr
                    key={l.itemId}
                    className={cn(
                      "border-t border-[var(--am-border-default)] am-transition-colors",
                      selected.has(l.itemId) ? "bg-[color-mix(in_srgb,var(--am-blue-700)_4%,var(--am-surface-raised))]" : "",
                    )}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selected.has(l.itemId)}
                        onChange={() => toggle(l.itemId)}
                        aria-label={l.itemCode}
                        className="am-focus-ring size-4 accent-[var(--am-blue-700)]"
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring block rounded font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]" dir="ltr">
                        {l.itemCode}
                      </Link>
                      <span className="block max-w-[220px] truncate text-[11px] text-[var(--am-text-muted)]">{partyName(locale, l.itemNameEn, l.itemNameAr)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatUnitPrice(l.previousPrice, l.currency, locale)}
                      {l.lineFxEgpPerUsd != null && l.basis === "fx" ? (
                        <span className="block text-[10.5px] text-[var(--am-text-muted)]">
                          {tarh(locale, "arh.p.lineFx")} {formatFx(l.lineFxEgpPerUsd)}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(l.proposedPrice, l.currency, locale)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="flex flex-col items-start gap-0.5">
                        <DeltaBadge pct={l.changePct} />
                        <span className={cn("text-[10.5px] font-bold", statusTone(l))}>{lineStatusLabel(locale, l.status)}</span>
                      </span>
                    </td>
                    <td className="max-w-[300px] px-3 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">{lineReason(locale, l, canSeeCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {lines.map((l) => (
              <li key={l.itemId}>
                <label className="flex cursor-pointer items-start gap-3 px-3.5 py-3">
                  <input
                    type="checkbox"
                    checked={selected.has(l.itemId)}
                    onChange={() => toggle(l.itemId)}
                    className="am-focus-ring mt-1 size-4 shrink-0 accent-[var(--am-blue-700)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                          {l.itemCode}
                        </span>
                        <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{partyName(locale, l.itemNameEn, l.itemNameAr)}</span>
                      </span>
                      <DeltaBadge pct={l.changePct} />
                    </span>
                    <span className="mt-1 block text-[12px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(l.previousPrice, l.currency, locale)} → {formatUnitPrice(l.proposedPrice, l.currency, locale)}
                    </span>
                    <span className={cn("block text-[10.5px] font-bold", statusTone(l))}>{lineStatusLabel(locale, l.status)}</span>
                    <span className="mt-0.5 block text-[11px] text-[var(--am-text-secondary)]">{lineReason(locale, l, canSeeCost)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {skipped.length > 0 ? (
        <div className="border-t border-[var(--am-border-default)] px-3.5 py-2.5">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">
            {tarh(locale, "arh.p.skipped")} · {formatCount(skipped.length, locale)}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {skipped.map((s) => (
              <li
                key={s.itemId}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px]"
              >
                <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {s.itemCode}
                </span>
                <span className="text-[var(--am-text-secondary)]">{skipReasonLabel(locale, s.reason)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ModalDialog
        open={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setAck(false);
        }}
        title={tarh(locale, "arh.c.title")}
        icon={<BadgeCheck className="size-5" aria-hidden />}
        variant="brand"
        size="lg"
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <button
              type="button"
              className="am-btn am-btn--secondary am-focus-ring"
              onClick={() => {
                setConfirmOpen(false);
                setAck(false);
              }}
            >
              {tarh(locale, "arh.c.cancel")}
            </button>
            <button type="button" className="am-btn am-btn--primary am-focus-ring" disabled={!ack || chosen.length === 0 || blocked} onClick={apply}>
              <Zap className="size-4" aria-hidden />
              {tarh(locale, "arh.c.apply", { n: formatCount(chosen.length, locale) })}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[13.5px] font-semibold text-[var(--am-text-primary)]">
            {tarh(locale, "arh.c.summary", { n: formatCount(chosen.length, locale), list: list?.code ?? "" })}
          </p>
          <ul className="grid grid-cols-3 gap-2 text-center">
            <li className="rounded-[10px] border border-[var(--am-border-default)] px-2 py-2">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.c.up")}</p>
              <p className="text-[16px] font-extrabold tabular-nums text-[var(--am-blue-700)]">{formatCount(up, locale)}</p>
            </li>
            <li className="rounded-[10px] border border-[var(--am-border-default)] px-2 py-2">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.c.down")}</p>
              <p className="text-[16px] font-extrabold tabular-nums text-[var(--am-warning-600)]">{formatCount(down, locale)}</p>
            </li>
            <li className="rounded-[10px] border border-[var(--am-border-default)] px-2 py-2">
              <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tarh(locale, "arh.c.fx")}</p>
              <p className="text-[16px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {formatFx(preview?.fx?.egpPerUsd)}
              </p>
            </li>
          </ul>
          {catalogSync ? (
            <p className="flex items-start gap-2 rounded-[10px] bg-[var(--am-blue-100)] px-3 py-2 text-[12px] font-semibold text-[var(--am-blue-700)]">
              <RefreshCcw className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {tarh(locale, "arh.c.catalog")}
            </p>
          ) : null}
          <p className="text-[12px] text-[var(--am-text-secondary)]">
            {tarh(locale, "arh.c.confirmBy")}:{" "}
            <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span> · {activityActorDisplayRole(locale, actor)}
          </p>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="am-focus-ring mt-0.5 size-4 accent-[var(--am-blue-700)]" />
            <span className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{tarh(locale, "arh.c.ack")}</span>
          </label>
          <HonestyNote />
        </div>
      </ModalDialog>
    </DashboardCard>
  );
}

/* ─────────────────────────── Run history & activity ─────────────────────────── */

function RunsTab({ runs }: { runs: RepriceRun[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tarh(locale, "arh.r.title")}
      icon={<History className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">{formatCount(runs.length, locale)}</span>
      }
    >
      {runs.length === 0 ? (
        <EmptyState icon={History} label={tarh(locale, "arh.r.empty")} />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[760px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tarh(locale, "arh.r.when")}</th>
                  <th className={TH}>{tarh(locale, "arh.r.by")}</th>
                  <th className={cn(TH, "text-end")}>{tarh(locale, "arh.r.lines")}</th>
                  <th className={TH}>{tarh(locale, "arh.r.upDown")}</th>
                  <th className={TH}>{tarh(locale, "arh.r.avg")}</th>
                  <th className={cn(TH, "text-end")}>{tarh(locale, "arh.r.fx")}</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <RecordTableRow key={run.id}>
                    <td className="relative whitespace-nowrap px-3 py-2.5 font-semibold tabular-nums text-[var(--am-text-primary)]">
                      <StretchedRecordLink href={priceHistoryEntryDetailsHref(run.entries[0]!.id)} label={formatDateTime(run.at, locale)}>
                        {formatDateTime(run.at, locale)}
                      </StretchedRecordLink>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{partyName(locale, run.userNameEn, run.userNameAr)}</td>
                    <td className="px-3 py-2.5 text-end font-bold tabular-nums">{formatCount(run.lines, locale)}</td>
                    <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                      <span className="font-bold text-[var(--am-blue-700)]">{formatCount(run.increases, locale)}</span>
                      <span className="text-[var(--am-text-muted)]"> / </span>
                      <span className="font-bold text-[var(--am-warning-600)]">{formatCount(run.decreases, locale)}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <DeltaBadge pct={run.avgChangePct} />
                    </td>
                    <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      {formatFx(run.fxEgpPerUsd)}
                    </td>
                  </RecordTableRow>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {runs.map((run) => (
              <li key={run.id}>
                <RecordCardLink href={priceHistoryEntryDetailsHref(run.entries[0]!.id)} label={formatDateTime(run.at, locale)} className="px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold tabular-nums text-[var(--am-text-primary)]">{formatDateTime(run.at, locale)}</p>
                      <p className="text-[11px] text-[var(--am-text-muted)]">
                        {partyName(locale, run.userNameEn, run.userNameAr)} · {formatCount(run.lines, locale)} {tarh(locale, "arh.lines")}
                      </p>
                    </div>
                    <DeltaBadge pct={run.avgChangePct} />
                  </div>
                </RecordCardLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}

function ActivityTab({ ruleId }: { ruleId: string }) {
  const { locale } = useLocale();
  const events = useClientActivity().filter((e) => e.entityType === "auto_reprice_rule" && e.entityId === ruleId);
  return (
    <DashboardCard
      title={tarh(locale, "arh.a.title")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
    >
      {events.length === 0 ? (
        <EmptyState icon={Activity} label={tarh(locale, "arh.a.empty")} />
      ) : (
        <ol className="flex flex-col px-3.5 py-2">
          {events.map((ev) => (
            <li key={ev.id} className="flex gap-3 py-2.5 ps-1">
              <span className="mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CalendarClock className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 border-b border-[var(--am-border-default)] pb-2.5">
                <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  <span className="tabular-nums">{formatDateTime(ev.createdAt, locale)}</span>
                  {" · "}
                  {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                  {" · "}
                  {locale === "ar" ? ev.actorRoleAr : ev.actorRoleEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Body ─────────────────────────── */

function DetailBody({ rule }: { rule: AutoRepriceRuleExt }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const lists = usePriceLists();
  const history = usePriceHistory();
  useItems();
  useExchangeRates();
  const [tab, setTab] = useState<DetailTab>("preview");
  const [editOpen, setEditOpen] = useState(false);
  const list = lists.find((l) => l.id === rule.priceListId);

  let preview: AutoRepricePreviewResult | null = null;
  try {
    preview = list ? previewAutoRepriceDetailed(rule.id) : null;
  } catch {
    preview = null;
  }
  const runs = groupRepriceRuns(history).filter((r) => r.ruleId === rule.id);
  const lines = preview?.lines ?? [];
  const pending = lines.filter((l) => l.status === "change");
  const skippedCount = (preview?.skipped ?? []).filter((s) => s.reason !== "currency").length;
  const avgChange = avg(pending.map((l) => l.changePct).filter((v): v is number => v != null));
  const fx = getLatestExchangeRate();

  function toggleActive() {
    try {
      const updated = setAutoRepriceRuleActive(rule.id, !rule.active);
      toast.push(tarh(locale, updated.active ? "arh.toast.activated" : "arh.toast.deactivated"));
    } catch {
      toast.push(tarh(locale, "arh.toast.error"), "error");
    }
  }

  const kpis = [
    {
      id: "lines",
      icon: Layers,
      tone: "blue" as const,
      label: tarh(locale, "arh.d.kpi.lines"),
      value: formatCount(lines.length, locale),
      footer: `${tarh(locale, "arh.d.kpi.linesFoot")}: ${formatCount(skippedCount, locale)}`,
    },
    {
      id: "pending",
      icon: ListChecks,
      tone: pending.length > 0 ? ("orange" as const) : ("green" as const),
      label: tarh(locale, "arh.d.kpi.pending"),
      value: formatCount(pending.length, locale),
      footer: `${tarh(locale, "arh.d.kpi.pendingFoot")}: ${formatCount(lines.filter((l) => l.status === "unchanged").length, locale)}`,
    },
    {
      id: "impact",
      icon: TrendingUp,
      tone: "purple" as const,
      label: tarh(locale, "arh.d.kpi.impact"),
      value: avgChange == null ? "—" : `${avgChange > 0 ? "+" : ""}${avgChange.toFixed(1)}%`,
      footer: tarh(locale, "arh.d.kpi.impactFoot"),
    },
    {
      id: "runs",
      icon: History,
      tone: "blue" as const,
      label: tarh(locale, "arh.d.kpi.runs"),
      value: formatCount(runs.length, locale),
      footer: `${tarh(locale, "arh.d.kpi.runsFoot")}: ${formatCount(runs.reduce((s, r) => s + r.lines, 0), locale)}`,
    },
    {
      id: "last",
      icon: CalendarClock,
      tone: "blue" as const,
      label: tarh(locale, "arh.d.kpi.lastRun"),
      value: runs[0] ? formatIsoDate(runs[0].at.slice(0, 10), locale) : "—",
      footer: runs[0] ? formatDateTime(runs[0].at, locale) : tarh(locale, "arh.kpi.lastRunNone"),
    },
    {
      id: "fx",
      icon: Coins,
      tone: "blue" as const,
      label: tarh(locale, "arh.fx.current"),
      value: fx ? formatFx(fx.egpPerUsd) : "—",
      footer: fx ? formatIsoDate(fx.effectiveDate, locale) : tarh(locale, "arh.fx.none"),
    },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/automatic-repricing" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tarh(locale, "arh.d.back")}
            </Link>
          }
          title={ruleName(locale, rule)}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">{typeLabel(locale, rule.ruleType)}</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                {list?.code ?? rule.priceListId} · {rule.currency}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                <span className={cn("size-1.5 rounded-full", rule.active ? "bg-[var(--am-success-600)]" : "bg-white/50")} aria-hidden />
                {tarh(locale, rule.active ? "arh.status.active" : "arh.status.inactive")}
              </span>
              <span className="text-white/70" dir="ltr">
                {rule.id}
              </span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Zap className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              {list ? (
                <Link href={priceListDetailsHref(list.id)} className={BANNER_GHOST_BUTTON_CLASS}>
                  <Layers className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tarh(locale, "arh.d.openList")}</span>
                </Link>
              ) : null}
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={toggleActive}>
                <Power className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tarh(locale, rule.active ? "arh.d.deactivate" : "arh.d.activate")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                <Pencil className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tarh(locale, "arh.d.edit")}</span>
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

      <HonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ConfigCard rule={rule} list={list} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ImpactCard preview={preview} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <FxCard preview={preview} runs={runs} />
        </div>
      </div>

      <nav
        role="tablist"
        aria-label={tarh(locale, "arh.d.tab.preview")}
        className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const count = t.id === "preview" ? pending.length : t.id === "runs" ? runs.length : null;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={cn(
                "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                active
                  ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                  : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
              )}
              onClick={() => setTab(t.id)}
            >
              <Icon className="size-3.5" aria-hidden />
              {tarh(locale, t.key)}
              {count != null ? (
                <span className={cn("min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums", active ? "bg-white/20" : "bg-[var(--am-surface-page)]")}>
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="relative z-[1]" role="tabpanel">
        {tab === "preview" ? <PreviewPanel rule={rule} list={list} preview={preview} /> : null}
        {tab === "runs" ? <RunsTab runs={runs} /> : null}
        {tab === "activity" ? <ActivityTab ruleId={rule.id} /> : null}
      </div>

      <AutoRepricingRuleDialog
        open={editOpen}
        editing={rule}
        onClose={() => setEditOpen(false)}
        onSaved={() => toast.push(tarh(locale, "arh.toast.updated"))}
      />
    </div>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function DetailsInner({ ruleId }: { ruleId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const hydrated = useAutoRepriceRulesHydrated();
  const itemsHydrated = useItemsHydrated();
  const rules = useAutoRepriceRules();

  if (!mounted || !hydrated || !itemsHydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  const rule = rules.find((r) => r.id === ruleId);
  if (!rule) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={Zap} label={tarh(locale, "arh.d.notFound")} />
        <Link href="/automatic-repricing" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tarh(locale, "arh.d.back")}
        </Link>
      </PageFrame>
    );
  }
  return (
    <PageFrame className="am-page--flow gap-3">
      <DetailBody rule={rule} />
    </PageFrame>
  );
}

export function AutoRepricingDetails({ ruleId }: { ruleId: string }) {
  return (
    <ToastProvider>
      <DetailsInner ruleId={ruleId} />
    </ToastProvider>
  );
}
