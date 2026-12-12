"use client";

"use no memo";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Calculator,
  CalendarClock,
  Check,
  CircleAlert,
  Coins,
  FileSpreadsheet,
  History,
  Layers,
  ListChecks,
  NotebookPen,
  Pencil,
  RefreshCw,
  Scale,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Target,
  TriangleAlert,
  UserRound,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { BulkUpdateFormDialog, MarginCell, marginOf } from "@/components/pricing/bulk-updates/bulk-update-form-dialog";
import {
  actorName,
  changeText,
  DIRECTION_COLORS,
  EmptyState,
  formatSignedMoney,
  formatSignedPct,
  formatUnitPrice,
  HonestyNote,
  partyName,
  PctBadge,
  reasonLabel,
  REASON_COLORS,
  resolveItem,
  roundingLabel,
  scopeKindLabel,
  scopeValues,
  StatusPill,
  TH,
  THEAD,
} from "@/components/pricing/bulk-updates/bulk-updates-shared";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tbx, type BulkPriceUpdatesHubKey } from "@/i18n/bulk-price-updates-hub";
import { activityActorDisplayName, activityActorDisplayRole, currentActivityActor } from "@/lib/activity-actor";
import {
  bulkJobStats,
  detectBulkDrift,
  EXCLUDE_REASONS,
  linePct,
  type BulkJobActor,
  type BulkJobStats,
  type BulkPriceUpdateJobRecord,
} from "@/lib/bulk-price-updates-overview";
import {
  applyBulkPriceUpdate,
  BulkPriceUpdateError,
  cancelBulkPriceUpdate,
  refreshBulkPriceUpdateJob,
  useBulkPriceUpdateJobs,
  useBulkPriceUpdatesHydrated,
} from "@/lib/bulk-price-updates-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime } from "@/lib/format";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import { usePriceLists } from "@/lib/price-lists-store";
import { priceHistoryEntryDetailsHref, priceListDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSpareParts } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, SparePartRecord } from "@/types/catalog";
import type { Locale } from "@/types/i18n";
import type { PriceList } from "@/types/pricing";

type DetailTab = "lines" | "excluded" | "activity";
const TABS: { id: DetailTab; key: BulkPriceUpdatesHubKey; icon: typeof History }[] = [
  { id: "lines", key: "bpx.d.tab.lines", icon: ListChecks },
  { id: "excluded", key: "bpx.d.tab.excluded", icon: ShieldOff },
  { id: "activity", key: "bpx.d.tab.activity", icon: Activity },
];

interface Lookups {
  items: ReadonlyMap<string, CatalogItem>;
  spares: ReadonlyMap<string, SparePartRecord>;
}

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof History; label: string; value: ReactNode; ltr?: boolean }) {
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

function ActorStamp({ actor, at }: { actor: BulkJobActor | null; at: string | null }) {
  const { locale } = useLocale();
  if (!at) return <>—</>;
  return (
    <span className="flex flex-col">
      <span className="tabular-nums">{formatDateTime(at, locale)}</span>
      <span className="text-[11px] font-medium text-[var(--am-text-muted)]">
        {actorName(locale, actor)}
        {actor ? ` · ${activityActorDisplayRole(locale, actor)}` : ""}
      </span>
    </span>
  );
}

/* ─────────────────────────── Mid cards ─────────────────────────── */

function SetupCard({ job, list }: { job: BulkPriceUpdateJobRecord; list: PriceList | undefined }) {
  const { locale } = useLocale();
  const on = (v: boolean) => tbx(locale, v ? "bpx.d.on" : "bpx.d.off");
  const values = scopeValues(locale, job.scope);
  return (
    <DashboardCard
      title={tbx(locale, "bpx.d.setup")}
      icon={<SlidersHorizontal className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] px-3 py-1"
    >
      <InfoRow
        icon={FileSpreadsheet}
        label={tbx(locale, "bpx.d.list")}
        value={
          <Link href={priceListDetailsHref(job.priceListId)} className="am-focus-ring rounded font-bold text-[var(--am-blue-700)] hover:underline">
            <span className="font-mono" dir="ltr">
              {job.priceListCode}
            </span>
            {list ? <span className="font-medium text-[var(--am-text-secondary)]"> · {partyName(locale, list.nameEn, list.nameAr)}</span> : null}
          </Link>
        }
      />
      <InfoRow
        icon={Calculator}
        label={tbx(locale, "bpx.d.change")}
        value={
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="font-extrabold tabular-nums" style={{ color: DIRECTION_COLORS[job.direction] }} dir="ltr">
              {changeText(locale, job)}
            </span>
            <span className="text-[11.5px] font-medium text-[var(--am-text-muted)]">
              {tbx(locale, job.mode === "percent" ? "bpx.f.mode.percent" : "bpx.f.mode.absolute")} · {roundingLabel(locale, job.rounding)} ·{" "}
              {job.currencyFilter === "all" ? tbx(locale, "bpx.f.currencyAll") : job.currencyFilter}
            </span>
          </span>
        }
      />
      <InfoRow
        icon={Target}
        label={tbx(locale, "bpx.d.scope")}
        value={
          <span className="flex flex-col">
            <span>{scopeKindLabel(locale, job.scope.kind)}</span>
            {values ? <span className="text-[11.5px] font-medium text-[var(--am-text-secondary)]">{values}</span> : null}
          </span>
        }
      />
      <InfoRow
        icon={ShieldCheck}
        label={tbx(locale, "bpx.d.exclusions")}
        value={
          <span className="flex flex-col text-[12px] font-medium text-[var(--am-text-secondary)]">
            <span>
              {tbx(locale, "bpx.f.honorFlag")}: <b className="text-[var(--am-text-primary)]">{on(job.exclusions.honorItemFlag)}</b>
            </span>
            <span>
              {tbx(locale, "bpx.f.skipInactive")}: <b className="text-[var(--am-text-primary)]">{on(job.exclusions.skipInactive)}</b>
            </span>
            <span>
              {tbx(locale, "bpx.f.manual")}: <b className="tabular-nums text-[var(--am-text-primary)]">{formatCount(job.exclusions.itemIds.length, locale)}</b>
            </span>
          </span>
        }
      />
      <InfoRow
        icon={NotebookPen}
        label={tbx(locale, "bpx.d.reason")}
        value={job.reason || <span className="font-medium text-[var(--am-text-muted)]">{tbx(locale, "bpx.d.noReason")}</span>}
      />
    </DashboardCard>
  );
}

function MovesCard({ job, lookups }: { job: BulkPriceUpdateJobRecord; lookups: Lookups }) {
  const { locale } = useLocale();
  const top = [...job.previewLines].sort((a, b) => Math.abs(b.newPrice - b.previousPrice) - Math.abs(a.newPrice - a.previousPrice)).slice(0, 6);
  const max = Math.max(1, ...top.map((l) => Math.max(l.previousPrice, l.newPrice)));
  return (
    <DashboardCard
      title={tbx(locale, "bpx.move.top")}
      icon={<Scale className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {top.length === 0 ? (
        <EmptyState icon={Scale} label={tbx(locale, "bpx.d.lines.empty")} />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {top.map((l) => {
            const ref = resolveItem(locale, l.itemId, l.itemCode, lookups.items, lookups.spares);
            const up = l.newPrice >= l.previousPrice;
            return (
              <li key={l.itemId}>
                <span className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="min-w-0 truncate font-bold text-[var(--am-text-primary)]">
                    <span dir="ltr">{l.itemCode}</span>
                    {ref.name ? <span className="font-medium text-[var(--am-text-muted)]"> · {ref.name}</span> : null}
                  </span>
                  <PctBadge pct={linePct(l)} />
                </span>
                <span className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <span className="relative block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                    <span
                      className="absolute inset-y-0 start-0 rounded-full bg-[color-mix(in_srgb,var(--am-blue-700)_22%,var(--am-surface-page))]"
                      style={{ width: `${(l.previousPrice / max) * 100}%` }}
                    />
                    <span
                      className="absolute inset-y-0 start-0 rounded-full opacity-80"
                      style={{ width: `${(l.newPrice / max) * 100}%`, background: up ? DIRECTION_COLORS.raise : DIRECTION_COLORS.lower, height: "40%", top: "30%" }}
                    />
                  </span>
                  <span className="flex items-center gap-1 text-[11px] tabular-nums" dir="ltr">
                    <span className="text-[var(--am-text-muted)]">{formatUnitPrice(l.previousPrice, l.currency, locale)}</span>
                    <ArrowRight className="size-3 text-[var(--am-text-muted)]" aria-hidden />
                    <span className="font-bold text-[var(--am-text-primary)]">{formatUnitPrice(l.newPrice, l.currency, locale)}</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function TotalsCard({ stats }: { stats: BulkJobStats }) {
  const { locale } = useLocale();
  const reasons = EXCLUDE_REASONS.filter((r) => stats.excludedByReason[r] > 0);
  return (
    <DashboardCard
      title={tbx(locale, "bpx.d.totals.title")}
      icon={<Coins className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3"
    >
      {stats.totals.length === 0 ? (
        <p className="py-3 text-center text-[12px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.d.lines.empty")}</p>
      ) : (
        stats.totals.map((t) => {
          const max = Math.max(t.oldTotal, t.newTotal, 1);
          return (
            <div key={t.currency} className="rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5">
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-bold text-[var(--am-text-muted)]" dir="ltr">
                  {t.currency} · {formatCount(t.lines, locale)} {tbx(locale, "bpx.lines")}
                </span>
                <span className={cn("text-[14px] font-extrabold tabular-nums", t.delta >= 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-warning-600)]")} dir="ltr">
                  {formatSignedMoney(t.delta, t.currency, locale)}
                </span>
              </p>
              {(["old", "new"] as const).map((k) => {
                const v = k === "old" ? t.oldTotal : t.newTotal;
                return (
                  <span key={k} className="mt-1.5 grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[var(--am-text-secondary)]">{tbx(locale, k === "old" ? "bpx.d.totals.old" : "bpx.d.totals.new")}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-raised)]">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${(v / max) * 100}%`, background: k === "old" ? "color-mix(in srgb, var(--am-blue-700) 35%, var(--am-surface-page))" : "var(--am-navy-800)" }}
                      />
                    </span>
                    <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                      {formatUnitPrice(v, t.currency, locale)}
                    </span>
                  </span>
                );
              })}
            </div>
          );
        })
      )}
      <div className="mt-auto border-t border-[var(--am-border-default)] pt-2">
        <p className="mb-1.5 flex items-baseline justify-between text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-muted)]">
          {tbx(locale, "bpx.d.kpi.excluded")}
          <span className="tabular-nums text-[var(--am-text-primary)]">{formatCount(stats.excluded, locale)}</span>
        </p>
        {reasons.length === 0 ? (
          <p className="text-[11.5px] text-[var(--am-text-secondary)]">{tbx(locale, "bpx.d.excluded.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {reasons.map((r) => (
              <li key={r} className="flex items-center gap-2 text-[11.5px]">
                <span className="size-2 shrink-0 rounded-full" style={{ background: REASON_COLORS[r] }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[var(--am-text-secondary)]">{reasonLabel(locale, r)}</span>
                <span className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatCount(stats.excludedByReason[r], locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Tabs ─────────────────────────── */

function LinesTab({
  job,
  lookups,
  drift,
  historyByItem,
  canSeeCost,
}: {
  job: BulkPriceUpdateJobRecord;
  lookups: Lookups;
  drift: Set<string>;
  historyByItem: ReadonlyMap<string, string>;
  canSeeCost: boolean;
}) {
  const { locale } = useLocale();
  if (job.previewLines.length === 0) {
    return (
      <DashboardCard title={tbx(locale, "bpx.d.tab.lines")} icon={<ListChecks className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
        <EmptyState icon={ListChecks} label={tbx(locale, "bpx.d.lines.empty")} />
      </DashboardCard>
    );
  }
  const rows = job.previewLines.map((l) => {
    const ref = resolveItem(locale, l.itemId, l.itemCode, lookups.items, lookups.spares);
    const historyId = historyByItem.get(l.itemId);
    return {
      line: l,
      ref,
      href: historyId ? priceHistoryEntryDetailsHref(historyId) : ref.href,
      pct: linePct(l),
      margin: canSeeCost ? marginOf(ref.item, l.newPrice, l.currency) : null,
      drifted: drift.has(l.itemId),
    };
  });
  return (
    <DashboardCard
      title={tbx(locale, "bpx.d.tab.lines")}
      icon={<ListChecks className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
          {formatCount(rows.length, locale)}
        </span>
      }
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[760px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tbx(locale, "bpx.l.item")}</th>
              <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.old")}</th>
              <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.new")}</th>
              <th className={TH}>{tbx(locale, "bpx.l.pct")}</th>
              <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.delta")}</th>
              {canSeeCost ? <th className={cn(TH, "text-end")}>{tbx(locale, "bpx.l.margin")}</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ line: l, ref, href, pct, margin, drifted }) => {
              const content = (
                <span className="flex min-w-0 items-center gap-2.5">
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {l.itemCode}
                      </span>
                      {drifted ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] px-1.5 text-[10px] font-bold text-[var(--am-warning-600)]">
                          <TriangleAlert className="size-3" aria-hidden />
                          {tbx(locale, "bpx.l.drift")}
                        </span>
                      ) : null}
                    </span>
                    <span className="block max-w-[260px] truncate text-[11px] text-[var(--am-text-muted)]">
                      {ref.name || "—"}
                      {ref.partNumber ? <span dir="ltr"> · {ref.partNumber}</span> : null}
                    </span>
                  </span>
                </span>
              );
              return (
                <RecordTableRow key={l.itemId}>
                  <td className="relative px-3 py-2.5">
                    {href ? (
                      <StretchedRecordLink href={href} label={l.itemCode}>
                        {content}
                      </StretchedRecordLink>
                    ) : (
                      content
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    {formatUnitPrice(l.previousPrice, l.currency, locale)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatUnitPrice(l.newPrice, l.currency, locale)}
                  </td>
                  <td className="px-3 py-2.5">
                    <PctBadge pct={pct} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    {formatSignedMoney(l.newPrice - l.previousPrice, l.currency, locale)}
                  </td>
                  {canSeeCost ? (
                    <td className="whitespace-nowrap px-3 py-2.5 text-end">
                      <MarginCell margin={margin} />
                    </td>
                  ) : null}
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {rows.map(({ line: l, ref, href, pct, drifted }) => {
          const body = (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {l.itemCode}
                </p>
                <p className="truncate text-[11px] text-[var(--am-text-muted)]">{ref.name || "—"}</p>
                {drifted ? <p className="text-[10.5px] font-bold text-[var(--am-warning-600)]">{tbx(locale, "bpx.l.drift")}</p> : null}
              </div>
              <span className="shrink-0 text-end">
                <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)] line-through" dir="ltr">
                  {formatUnitPrice(l.previousPrice, l.currency, locale)}
                </span>
                <span className="block text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatUnitPrice(l.newPrice, l.currency, locale)}
                </span>
                <PctBadge pct={pct} className="mt-0.5" />
              </span>
            </div>
          );
          return (
            <li key={l.itemId}>
              {href ? (
                <RecordCardLink href={href} label={l.itemCode} className="px-3.5 py-3">
                  {body}
                </RecordCardLink>
              ) : (
                <div className="px-3.5 py-3">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

function ExcludedTab({ job, lookups }: { job: BulkPriceUpdateJobRecord; lookups: Lookups }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tbx(locale, "bpx.d.tab.excluded")}
      icon={<ShieldOff className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto"
      bodyClassName="p-0"
    >
      {job.excludedLines.length === 0 ? (
        <EmptyState icon={ShieldOff} label={tbx(locale, "bpx.d.excluded.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {job.excludedLines.map((e) => {
            const ref = resolveItem(locale, e.itemId, e.itemCode, lookups.items, lookups.spares);
            const body = (
              <span className="flex items-center gap-3">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: REASON_COLORS[e.reason] }} aria-hidden>
                  {e.reason === "manual" ? <Ban className="size-4" /> : <ShieldOff className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                    <span dir="ltr">{e.itemCode}</span>
                    {ref.name ? <span className="font-medium text-[var(--am-text-muted)]"> · {ref.name}</span> : null}
                  </span>
                  <span className="block text-[11.5px] text-[var(--am-text-secondary)]">{reasonLabel(locale, e.reason)}</span>
                </span>
                <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatUnitPrice(e.price, e.currency, locale)}
                </span>
              </span>
            );
            return (
              <li key={e.itemId}>
                {ref.href ? (
                  <RecordCardLink href={ref.href} label={e.itemCode} className="block px-3.5 py-2.5">
                    {body}
                  </RecordCardLink>
                ) : (
                  <div className="px-3.5 py-2.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

function ActivityTab({ jobId }: { jobId: string }) {
  const { locale } = useLocale();
  const events = useClientActivity().filter((e) => e.entityType === "bulk_price_update" && e.entityId === jobId);
  return (
    <DashboardCard title={tbx(locale, "bpx.d.tab.activity")} icon={<Activity className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
      {events.length === 0 ? (
        <EmptyState icon={Activity} label={tbx(locale, "bpx.d.activity.empty")} />
      ) : (
        <ol className="flex flex-col px-3.5 py-2">
          {events.map((e, i) => (
            <li key={e.id} className="relative flex gap-3 pb-3 last:pb-1">
              {i < events.length - 1 ? <span className="absolute start-[13px] top-7 bottom-0 w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
              <span className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                <UserRound className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="block text-[12.5px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</span>
                <span className="block text-[11px] text-[var(--am-text-muted)]">
                  {activityActorDisplayName(locale, { nameEn: e.actorNameEn, nameAr: e.actorNameAr })} ·{" "}
                  {activityActorDisplayRole(locale, { roleEn: e.actorRoleEn, roleAr: e.actorRoleAr })} ·{" "}
                  <span className="tabular-nums">{formatDateTime(e.createdAt, locale)}</span>
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Confirmations ─────────────────────────── */

function ApplyConfirmDialog({
  open,
  job,
  stats,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  job: BulkPriceUpdateJobRecord;
  stats: BulkJobStats;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { locale } = useLocale();
  const actor = currentActivityActor();
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={tbx(locale, "bpx.c.applyTitle")}
      size="md"
      variant="brand"
      icon={<Check className="size-5" aria-hidden />}
      subtitle={
        <span dir="ltr" className="font-bold text-white">
          {job.id} · {changeText(locale, job)}
        </span>
      }
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose} disabled={busy}>
            {tbx(locale, "bpx.f.cancel")}
          </button>
          <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onConfirm} disabled={busy}>
            <Check className="size-4" aria-hidden />
            {tbx(locale, "bpx.c.confirm", { n: formatCount(stats.lines, locale) })}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 text-[13px]">
        <p className="text-[var(--am-text-secondary)]">{tbx(locale, "bpx.c.applyLead", { list: job.priceListCode })}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { k: "bpx.c.lines" as const, v: formatCount(stats.lines, locale), tone: "text-[var(--am-blue-700)]" },
            { k: "bpx.d.kpi.raised" as const, v: formatCount(stats.raised, locale), tone: "text-[var(--am-text-primary)]" },
            { k: "bpx.d.kpi.lowered" as const, v: formatCount(stats.lowered, locale), tone: "text-[var(--am-text-primary)]" },
            { k: "bpx.c.excluded" as const, v: formatCount(stats.excluded, locale), tone: "text-[var(--am-warning-600)]" },
          ].map((c) => (
            <div key={c.k} className="rounded-[10px] bg-[var(--am-surface-page)] px-2.5 py-2">
              <dt className="truncate text-[10.5px] font-semibold text-[var(--am-text-muted)]">{tbx(locale, c.k)}</dt>
              <dd className={cn("text-[16px] font-extrabold tabular-nums", c.tone)}>{c.v}</dd>
            </div>
          ))}
        </dl>
        <ul className="flex flex-col gap-1.5 rounded-[10px] border border-[var(--am-border-default)] px-3 py-2">
          {stats.totals.map((t) => (
            <li key={t.currency} className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px]">
              <span className="font-semibold text-[var(--am-text-secondary)]" dir="ltr">
                {t.currency} · {formatCount(t.lines, locale)} {tbx(locale, "bpx.lines")}
              </span>
              <span className="flex items-center gap-1.5 tabular-nums" dir="ltr">
                <span className="text-[var(--am-text-muted)]">{formatUnitPrice(t.oldTotal, t.currency, locale)}</span>
                <ArrowRight className="size-3 text-[var(--am-text-muted)]" aria-hidden />
                <span className="font-bold text-[var(--am-text-primary)]">{formatUnitPrice(t.newTotal, t.currency, locale)}</span>
                <span className={cn("font-extrabold", t.delta >= 0 ? "text-[var(--am-blue-700)]" : "text-[var(--am-warning-600)]")}>
                  ({formatSignedMoney(t.delta, t.currency, locale)})
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="flex items-center gap-2 text-[12px] text-[var(--am-text-secondary)]">
          <UserRound className="size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tbx(locale, "bpx.c.confirmedBy")}:{" "}
          <span className="font-bold text-[var(--am-text-primary)]">{activityActorDisplayName(locale, actor)}</span> · {activityActorDisplayRole(locale, actor)}
        </p>
        <p className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          {tbx(locale, "bpx.c.irreversible")}
        </p>
      </div>
    </ModalDialog>
  );
}

/* ─────────────────────────── Body ─────────────────────────── */

function DetailBody({ job }: { job: BulkPriceUpdateJobRecord }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const persona = useDemoPersona();
  const lists = usePriceLists();
  const itemList = useItems();
  const spareList = useSpareParts();
  const history = usePriceHistory();
  const [tab, setTab] = useState<DetailTab>("lines");
  const [dialog, setDialog] = useState<"edit" | "apply" | "cancel" | null>(null);
  const [busy, setBusy] = useState(false);

  const lookups: Lookups = {
    items: new Map(itemList.map((i) => [i.id, i] as const)),
    spares: new Map(spareList.map((s) => [s.itemId, s] as const)),
  };
  const list = lists.find((l) => l.id === job.priceListId);
  const stats = bulkJobStats(job);
  const drift = new Set(detectBulkDrift(job, list));
  const historyByItem = new Map<string, string>();
  for (const h of history) {
    if (h.source === "bulk_update" && h.sourceRef === job.id && !historyByItem.has(h.itemId)) historyByItem.set(h.itemId, h.id);
  }
  const canSeeCost = canViewCostClass("item_cost", persona);
  const isPreview = job.status === "preview";
  const primaryTotal = stats.totals[0];

  function fail(err: unknown) {
    const code = err instanceof BulkPriceUpdateError ? err.code : "";
    toast.push(tbx(locale, code === "stale-preview" ? "bpx.toast.stale" : "bpx.toast.error"), "error");
  }

  function apply() {
    if (busy) return;
    setBusy(true);
    try {
      const applied = applyBulkPriceUpdate(job.id);
      setDialog(null);
      toast.push(tbx(locale, "bpx.toast.applied", { n: formatCount(applied.previewLines.length, locale), list: applied.priceListCode }));
    } catch (err) {
      setDialog(null);
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function cancelJob() {
    try {
      cancelBulkPriceUpdate(job.id);
      setDialog(null);
      toast.push(tbx(locale, "bpx.toast.cancelled", { id: job.id }));
    } catch (err) {
      setDialog(null);
      fail(err);
    }
  }

  function refresh() {
    try {
      refreshBulkPriceUpdateJob(job.id);
      toast.push(tbx(locale, "bpx.toast.refreshed"));
    } catch (err) {
      fail(err);
    }
  }

  const kpis = [
    {
      id: "lines",
      icon: ListChecks,
      tone: "blue" as const,
      label: tbx(locale, "bpx.d.kpi.lines"),
      value: formatCount(stats.lines, locale),
      footer: `${tbx(locale, "bpx.d.kpi.inScope")}: ${formatCount(stats.lines + stats.excluded, locale)}`,
    },
    {
      id: "raised",
      icon: ArrowUpRight,
      tone: "blue" as const,
      label: tbx(locale, "bpx.d.kpi.raised"),
      value: formatCount(stats.raised, locale),
      footer: changeText(locale, job),
    },
    {
      id: "lowered",
      icon: ArrowDownRight,
      tone: "orange" as const,
      label: tbx(locale, "bpx.d.kpi.lowered"),
      value: formatCount(stats.lowered, locale),
      footer: roundingLabel(locale, job.rounding),
    },
    {
      id: "avg",
      icon: Calculator,
      tone: "purple" as const,
      label: tbx(locale, "bpx.d.kpi.avg"),
      value: formatSignedPct(stats.avgPct, locale),
      footer: `${tbx(locale, "bpx.d.kpi.range")}: ${formatSignedPct(stats.minPct, locale)} … ${formatSignedPct(stats.maxPct, locale)}`,
    },
    {
      id: "delta",
      icon: Coins,
      tone: (primaryTotal?.delta ?? 0) < 0 ? ("orange" as const) : ("green" as const),
      label: tbx(locale, "bpx.d.kpi.delta"),
      value: primaryTotal ? formatSignedMoney(primaryTotal.delta, primaryTotal.currency, locale) : "—",
      footer: stats.totals[1] ? formatSignedMoney(stats.totals[1].delta, stats.totals[1].currency, locale) : primaryTotal ? `${formatCount(primaryTotal.lines, locale)} ${tbx(locale, "bpx.lines")}` : "—",
    },
    {
      id: "excluded",
      icon: ShieldOff,
      tone: "red" as const,
      label: tbx(locale, "bpx.d.kpi.excluded"),
      value: formatCount(stats.excluded, locale),
      footer: `${reasonLabel(locale, "manual")}: ${formatCount(stats.excludedByReason.manual, locale)}`,
    },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/bulk-price-updates" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tbx(locale, "bpx.d.back")}
            </Link>
          }
          title={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span dir="ltr">{job.id}</span>
              <span className="text-[0.8em] font-semibold text-white/85" dir="ltr">
                {changeText(locale, job)}
              </span>
            </span>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <StatusPill status={job.status} className="bg-white/90" />
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 font-mono text-[10.5px] font-bold text-white" dir="ltr">
                <FileSpreadsheet className="size-3" aria-hidden />
                {job.priceListCode}
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">{scopeKindLabel(locale, job.scope.kind)}</span>
              <span className="inline-flex items-center gap-1 text-white/75">
                <CalendarClock className="size-3" aria-hidden />
                <span className="tabular-nums">{formatDateTime(job.createdAt, locale)}</span> · {actorName(locale, job.createdBy)}
              </span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Layers className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            isPreview ? (
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("edit")}>
                  <Pencil className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tbx(locale, "bpx.d.edit")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={refresh}>
                  <RefreshCw className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tbx(locale, "bpx.d.refresh")}</span>
                </button>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("cancel")}>
                  <Ban className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tbx(locale, "bpx.d.cancelJob")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_BUTTON_CLASS}
                  onClick={() => setDialog("apply")}
                  disabled={drift.size > 0 || stats.lines === 0}
                >
                  <Check className="size-3.5" aria-hidden />
                  {tbx(locale, "bpx.d.apply")}
                </button>
              </>
            ) : (
              <>
                <Link href={priceListDetailsHref(job.priceListId)} className={BANNER_GHOST_BUTTON_CLASS}>
                  <FileSpreadsheet className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tbx(locale, "bpx.d.openList")}</span>
                </Link>
                {job.status === "applied" ? (
                  <Link href="/price-history" className={BANNER_GHOST_BUTTON_CLASS}>
                    <History className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tbx(locale, "bpx.d.history")}</span>
                  </Link>
                ) : null}
              </>
            )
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

      {isPreview && drift.size > 0 ? (
        <div
          role="alert"
          className="relative z-[1] flex flex-wrap items-center gap-3 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_45%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_10%,var(--am-surface-raised))] px-3 py-2.5 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
        >
          <CircleAlert className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          <span className="min-w-0 flex-1">{tbx(locale, "bpx.d.drift", { n: formatCount(drift.size, locale) })}</span>
          <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={refresh}>
            <RefreshCw className="size-3.5" aria-hidden />
            {tbx(locale, "bpx.d.refresh")}
          </button>
        </div>
      ) : null}

      {job.scope.kind === "unrecorded" ? (
        <p className="relative z-[1] rounded-[10px] bg-[var(--am-surface-raised)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)] shadow-[var(--am-shadow-card)]">
          {tbx(locale, "bpx.d.legacy")}
        </p>
      ) : null}

      <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <SetupCard job={job} list={list} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <MovesCard job={job} lookups={lookups} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <TotalsCard stats={stats} />
        </div>
      </div>

      <div className="relative z-[1] grid grid-cols-1 gap-x-4 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3.5 py-1 shadow-[var(--am-shadow-card)] sm:grid-cols-3">
        <InfoRow icon={CalendarClock} label={tbx(locale, "bpx.d.created")} value={<ActorStamp actor={job.createdBy} at={job.createdAt} />} />
        <InfoRow icon={Pencil} label={tbx(locale, "bpx.d.updated")} value={<ActorStamp actor={job.updatedBy} at={job.updatedAt} />} />
        {job.status === "cancelled" ? (
          <InfoRow icon={Ban} label={tbx(locale, "bpx.d.cancelled")} value={<ActorStamp actor={job.cancelledBy} at={job.cancelledAt} />} />
        ) : (
          <InfoRow icon={Check} label={tbx(locale, "bpx.d.applied")} value={<ActorStamp actor={job.appliedBy} at={job.appliedAt} />} />
        )}
      </div>

      <nav
        role="tablist"
        aria-label={tbx(locale, "bpx.d.tab.lines")}
        className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const count = t.id === "lines" ? stats.lines : t.id === "excluded" ? stats.excluded : null;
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
              {tbx(locale, t.key)}
              {count != null ? (
                <span className={cn("min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums", active ? "bg-white/20" : "bg-[var(--am-surface-page)]")}>{count}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="relative z-[1]" role="tabpanel">
        {tab === "lines" ? <LinesTab job={job} lookups={lookups} drift={drift} historyByItem={historyByItem} canSeeCost={canSeeCost} /> : null}
        {tab === "excluded" ? <ExcludedTab job={job} lookups={lookups} /> : null}
        {tab === "activity" ? <ActivityTab jobId={job.id} /> : null}
      </div>

      <BulkUpdateFormDialog
        open={dialog === "edit"}
        editing={job}
        onClose={() => setDialog(null)}
        onSaved={(saved) => toast.push(tbx(locale, "bpx.toast.updated", { id: saved.id }))}
      />

      <ApplyConfirmDialog open={dialog === "apply"} job={job} stats={stats} busy={busy} onClose={() => setDialog(null)} onConfirm={apply} />

      <ModalDialog
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title={tbx(locale, "bpx.c.cancelTitle")}
        size="md"
        footer={
          <div className="flex w-full flex-wrap justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tbx(locale, "bpx.c.keep")}
            </button>
            <button type="button" className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95" onClick={cancelJob}>
              <Ban className="size-4" aria-hidden />
              {tbx(locale, "bpx.c.cancelConfirm")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <Ban className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
          {tbx(locale, "bpx.c.cancelLead")}
        </p>
      </ModalDialog>
    </div>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function NotFound({ locale }: { locale: Locale }) {
  return (
    <PageFrame className="am-page--flow gap-3">
      <EmptyState icon={Layers} label={tbx(locale, "bpx.d.notFound")} />
      <Link href="/bulk-price-updates" className="am-btn am-btn--secondary am-focus-ring mx-auto">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tbx(locale, "bpx.d.back")}
      </Link>
    </PageFrame>
  );
}

function DetailsEntry({ jobId }: { jobId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const hydrated = useBulkPriceUpdatesHydrated();
  const itemsHydrated = useItemsHydrated();
  const jobs = useBulkPriceUpdateJobs();

  if (!mounted || !hydrated || !itemsHydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  const job = jobs.find((j) => j.id === jobId);
  if (!job) return <NotFound locale={locale} />;
  return (
    <PageFrame className="am-page--flow gap-3">
      <DetailBody job={job} />
    </PageFrame>
  );
}

/** `/bulk-price-updates/[id]` — job record page (TA-30-*). */
export function BulkUpdateDetails({ jobId }: { jobId: string }) {
  return (
    <ToastProvider>
      <DetailsEntry jobId={jobId} />
    </ToastProvider>
  );
}
