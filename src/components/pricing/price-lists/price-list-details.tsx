"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Boxes,
  Calculator,
  CalendarClock,
  CircleDollarSign,
  Clock,
  Download,
  EyeOff,
  Hash,
  History,
  Layers,
  NotebookPen,
  PackageSearch,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Power,
  RefreshCw,
  Scale,
  Search,
  Tags,
  Trash2,
  Undo2,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { PriceLineDialog } from "@/components/pricing/price-lists/price-line-dialog";
import { PriceListFormDialog } from "@/components/pricing/price-lists/price-list-form-dialog";
import { ChangeTrendCard } from "@/components/pricing/price-lists/price-lists-overview";
import {
  BasisChip,
  basisLabel,
  CurrencyChip,
  DeltaBadge,
  EmptyState,
  formatFx,
  formatPct,
  formatSignedPct,
  formatUnitPrice,
  HonestyNote,
  LineStatusBadge,
  ListStatusPill,
  listName,
  partyName,
  PendingStateBadge,
  priceListErrorMessage,
  SegmentedTabs,
  SourceChip,
  TH,
  THEAD,
} from "@/components/pricing/price-lists/price-lists-shared";
import { inputBase } from "@/components/pricing/price-lists/price-form-ui";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { tpl, tplf, type PriceListsKey } from "@/i18n/price-lists-hub";
import { useApprovalRequests } from "@/lib/approvals-store";
import { useAutoRepriceRules } from "@/lib/automatic-repricing-store";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { resolveDatePreset, isoDateString } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { useExchangeRates } from "@/lib/exchange-rates-store";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { usePriceHistory } from "@/lib/price-history-store";
import {
  buildPriceListDetail,
  changePct,
  pendingState,
  type LineStatus,
  type PriceLineRow,
  type PriceListDetailReport,
} from "@/lib/price-lists-overview";
import {
  applyApprovedPriceChange,
  deletePriceList,
  PriceListError,
  removePriceListItem,
  setPriceListStatus,
  usePriceLists,
  withdrawPendingPriceChange,
  type SavePriceLineResult,
} from "@/lib/price-lists-store";
import {
  approvalRequestDetailsHref,
  autoRepriceRuleDetailsHref,
  itemDetailsHref,
  priceHistoryEntryDetailsHref,
} from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ApprovalRequestRecord } from "@/types/approval-workflow";
import type { Locale } from "@/types/i18n";
import type { PriceList } from "@/types/pricing";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

type DetailTab = "lines" | "pending" | "history" | "activity";

const TABS: { id: DetailTab; key: PriceListsKey; icon: typeof Tags }[] = [
  { id: "lines", key: "pl.d.tab.lines", icon: Layers },
  { id: "pending", key: "pl.d.tab.pending", icon: BadgeCheck },
  { id: "history", key: "pl.d.tab.history", icon: History },
  { id: "activity", key: "pl.d.tab.activity", icon: Activity },
];

const CATEGORY_COLORS = [
  AM_CHART_PALETTE.primary,
  "var(--am-navy-800)",
  AM_CHART_PALETTE.secondary,
  AM_CHART_PALETTE.positive,
  AM_CHART_PALETTE.warning,
  AM_CHART_PALETTE.muted,
  AM_CHART_PALETTE.benchmark,
];

function categoryLabel(locale: Locale, id: string) {
  const key = `items.category.${id}` as CatalogKey;
  const label = tc(locale, key);
  return label === key ? id : label;
}

/* ─────────────────────────── Cards ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Tags; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 border-b border-[var(--am-border-default)] py-2 last:border-b-0">
      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
      <span className="w-[7.5rem] shrink-0 text-[11.5px] font-semibold text-[var(--am-text-muted)]">{label}</span>
      <span className="min-w-0 flex-1 break-words text-[12.5px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
        {value || "—"}
      </span>
    </div>
  );
}

function InfoCard({ list }: { list: PriceList }) {
  const { locale } = useLocale();
  const rules = useAutoRepriceRules().filter((r) => r.priceListId === list.id);
  return (
    <DashboardCard
      title={tpl(locale, "pl.d.info.title")}
      icon={<Tags className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col px-3.5 py-1"
    >
      <InfoRow icon={Hash} label={tpl(locale, "pl.d.info.code")} value={list.code} ltr />
      <InfoRow icon={CircleDollarSign} label={tpl(locale, "pl.d.info.currency")} value={<CurrencyChip currency={list.currency} />} />
      <InfoRow icon={Calculator} label={tpl(locale, "pl.d.info.basis")} value={<BasisChip basis={list.basis} />} />
      <InfoRow icon={Scale} label={tpl(locale, "pl.d.info.margin")} value={list.defaultMarginPct != null ? formatPct(list.defaultMarginPct, locale) : ""} />
      <InfoRow icon={CalendarClock} label={tpl(locale, "pl.d.info.updated")} value={formatDateTime(list.updatedAt, locale)} />
      <InfoRow
        icon={RefreshCw}
        label={tpl(locale, "pl.d.info.rules")}
        value={
          rules.length === 0 ? (
            <span className="font-medium text-[var(--am-text-muted)]">{tpl(locale, "pl.d.info.noRules")}</span>
          ) : (
            <span className="flex flex-wrap gap-1">
              {rules.map((r) => (
                <Link
                  key={r.id}
                  href={autoRepriceRuleDetailsHref(r.id)}
                  className="am-focus-ring rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold text-[var(--am-blue-700)] hover:underline"
                >
                  {partyName(locale, r.nameEn, r.nameAr)}
                </Link>
              ))}
            </span>
          )
        }
      />
      {list.notes ? <InfoRow icon={NotebookPen} label={tpl(locale, "pl.d.info.notes")} value={list.notes} /> : null}
    </DashboardCard>
  );
}

function CategoryCard({ report }: { report: PriceListDetailReport }) {
  const { locale } = useLocale();
  const top = report.categoryMix.slice(0, 6);
  const rest = report.categoryMix.slice(6).reduce((a, c) => a + c.lines, 0);
  const slices = [
    ...top.map((c, i) => ({ id: c.category, name: categoryLabel(locale, c.category), value: c.lines, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length]! })),
    ...(rest > 0 ? [{ id: "rest", name: categoryLabel(locale, "other"), value: rest, color: AM_CHART_PALETTE.benchmark }] : []),
  ];
  const total = slices.reduce((a, s) => a + s.value, 0);
  return (
    <DashboardCard
      title={tpl(locale, "pl.d.cat.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {slices.length === 0 ? (
        <EmptyState icon={PieIcon} label={tpl(locale, "pl.d.cat.empty")} />
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: (
              <span dir="ltr" className="tabular-nums">
                {formatCount(s.value, locale)} · {Math.round((s.value / total) * 100)}%
              </span>
            ),
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={tpl(locale, "pl.d.cat.center")}
          tooltipFormatter={(value) => formatCount(value, locale)}
          size="md"
          legendStart
          fillHeight
          className="min-h-0 w-full flex-1"
        />
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Tabs ─────────────────────────── */

type LineTab = LineStatus | "all";

function LinesTab({
  report,
  canSeeCost,
  initialQuery,
  onEdit,
  onRemove,
  onAdd,
}: {
  report: PriceListDetailReport;
  canSeeCost: boolean;
  initialQuery: string;
  onEdit: (itemId: string) => void;
  onRemove: (row: PriceLineRow) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<LineTab>("all");
  const q = query.trim().toLowerCase();
  const visible = report.rows
    .filter((r) => tab === "all" || r.status === tab)
    .filter(
      (r) =>
        !q ||
        `${r.item?.itemCode ?? r.line.itemId} ${r.item?.nameEn ?? ""} ${r.item?.nameAr ?? ""} ${r.item?.partNumber ?? ""} ${r.line.itemId}`
          .toLowerCase()
          .includes(q),
    );

  return (
    <div className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          label={tpl(locale, "pl.d.h.status")}
          options={[
            { id: "all", label: tpl(locale, "pl.tab.all"), count: report.rows.length },
            { id: "active", label: tpl(locale, "pl.line.active"), count: report.counts.active, color: "var(--am-success-600)" },
            { id: "scheduled", label: tpl(locale, "pl.line.scheduled"), count: report.counts.scheduled, color: "var(--am-blue-700)" },
            { id: "expired", label: tpl(locale, "pl.line.expired"), count: report.counts.expired, color: "var(--am-text-muted)" },
          ]}
        />
        <div className="relative min-w-0 flex-1 basis-[12rem] sm:flex-none">
          <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tpl(locale, "pl.d.lines.search")}
            aria-label={tpl(locale, "pl.d.lines.search")}
            className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[15rem]"
          />
        </div>
      </div>

      {report.rows.length === 0 ? (
        <EmptyState icon={Layers} label={tpl(locale, "pl.d.lines.empty")}>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onAdd}>
            <Plus className="size-3.5" aria-hidden />
            {tpl(locale, "pl.d.addPrice")}
          </button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tpl(locale, "pl.d.lines.noMatch")}</p>
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[980px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tpl(locale, "pl.d.h.item")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.price")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.catalog")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.margin")}</th>
                  <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.fx")}</th>
                  <th className={TH}>{tpl(locale, "pl.d.h.validity")}</th>
                  <th className={TH}>{tpl(locale, "pl.d.h.status")}</th>
                  <th className={cn(TH, "text-end")}>
                    <span className="sr-only">{tpl(locale, "pl.d.more")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const code = r.item?.itemCode ?? r.line.itemId;
                  return (
                    <RecordTableRow key={r.line.itemId}>
                      <td className="relative px-3 py-2.5">
                        <StretchedRecordLink href={itemDetailsHref(code)} label={code}>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                              <Boxes className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {code}
                              </span>
                              <span className="block max-w-[220px] truncate text-[11px] text-[var(--am-text-muted)]">
                                {r.item ? partyName(locale, r.item.nameEn, r.item.nameAr) : "—"}
                                {r.item?.mainCategory ? ` · ${categoryLabel(locale, r.item.mainCategory)}` : ""}
                              </span>
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end" dir="ltr">
                        <span className="font-bold tabular-nums text-[var(--am-text-primary)]">{formatUnitPrice(r.line.price, r.line.currency, locale)}</span>
                        {r.pending ? (
                          <span className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] font-bold text-[var(--am-warning-600)]">
                            <Clock className="size-3" aria-hidden />
                            {formatUnitPrice(r.pending.price, r.pending.currency, locale)}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end">
                        <span className="block tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatUnitPrice(r.catalogPrice, r.line.currency, locale)}
                        </span>
                        {r.vsCatalogPct != null && Math.abs(r.vsCatalogPct) >= 0.1 ? <DeltaBadge pct={r.vsCatalogPct} className="mt-0.5" /> : null}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end">
                        {canSeeCost ? (
                          <span
                            className={cn(
                              "font-bold tabular-nums",
                              r.marginPct != null && r.marginPct < 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]",
                            )}
                            dir="ltr"
                          >
                            {formatPct(r.marginPct, locale)}
                          </span>
                        ) : (
                          <EyeOff className="ms-auto size-3.5 text-[var(--am-text-muted)]" aria-label={tpl(locale, "pl.d.kpi.marginHidden")} />
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end">
                        <span className={cn("inline-flex items-center gap-1 tabular-nums", r.stale ? "font-bold text-[var(--am-warning-600)]" : "text-[var(--am-text-secondary)]")} dir="ltr">
                          {r.stale ? <AlertTriangle className="size-3" aria-label={tpl(locale, "pl.fx.stale")} /> : null}
                          {formatFx(r.line.fxEgpPerUsd, locale)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
                        {formatIsoDate(r.line.effectiveFrom, locale)} → {r.line.effectiveTo ? formatIsoDate(r.line.effectiveTo, locale) : "∞"}
                      </td>
                      <td className="px-3 py-2.5">
                        <LineStatusBadge status={r.pending ? "pending" : r.status} />
                      </td>
                      <td className="relative z-[2] px-2 py-2.5 text-end">
                        <span className="inline-flex gap-1">
                          <button
                            type="button"
                            className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[var(--am-blue-100)] hover:text-[var(--am-blue-700)] disabled:opacity-40"
                            onClick={() => onEdit(r.line.itemId)}
                            disabled={Boolean(r.pending)}
                            aria-label={`${tpl(locale, "pl.d.lines.edit")} ${code}`}
                            title={tpl(locale, "pl.d.lines.edit")}
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] text-[var(--am-text-secondary)] hover:bg-[color-mix(in_srgb,var(--am-danger-600)_10%,var(--am-surface-raised))] hover:text-[var(--am-danger-600)] disabled:opacity-40"
                            onClick={() => onRemove(r)}
                            disabled={Boolean(r.pending)}
                            aria-label={`${tpl(locale, "pl.d.lines.remove")} ${code}`}
                            title={tpl(locale, "pl.d.lines.remove")}
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        </span>
                      </td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {visible.map((r) => {
              const code = r.item?.itemCode ?? r.line.itemId;
              return (
                <li key={r.line.itemId} className="px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={itemDetailsHref(code)} className="am-focus-ring min-w-0 rounded">
                      <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {code}
                      </p>
                      <p className="truncate text-[11px] text-[var(--am-text-muted)]">{r.item ? partyName(locale, r.item.nameEn, r.item.nameAr) : "—"}</p>
                    </Link>
                    <LineStatusBadge status={r.pending ? "pending" : r.status} />
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.price")}</p>
                      <p className="truncate font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUnitPrice(r.line.price, r.line.currency, locale)}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.margin")}</p>
                      <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {canSeeCost ? formatPct(r.marginPct, locale) : "•••"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.validity")}</p>
                      <p className="truncate font-semibold tabular-nums text-[var(--am-text-primary)]">{formatIsoDate(r.line.effectiveFrom, locale)}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={Boolean(r.pending)} onClick={() => onEdit(r.line.itemId)}>
                      <Pencil className="size-3.5" aria-hidden />
                      {tpl(locale, "pl.d.lines.edit")}
                    </button>
                    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={Boolean(r.pending)} onClick={() => onRemove(r)}>
                      <Trash2 className="size-3.5" aria-hidden />
                      {tpl(locale, "pl.d.lines.remove")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function PendingTab({
  list,
  requests,
  onApply,
  onWithdraw,
}: {
  list: PriceList;
  requests: ReadonlyMap<string, ApprovalRequestRecord>;
  onApply: (requestId: string) => void;
  onWithdraw: (requestId: string) => void;
}) {
  const { locale } = useLocale();
  const items = useItems();
  const rows = [...(list.pending ?? [])].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  if (rows.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <EmptyState icon={BadgeCheck} label={tpl(locale, "pl.d.pending.empty")} />
      </div>
    );
  }
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {rows.map((p) => {
        const request = requests.get(p.requestId);
        const state = pendingState(request);
        const item = items.find((i) => i.id === p.itemId);
        const pct = changePct(p.previousPrice, p.price);
        return (
          <li
            key={p.requestId}
            className={cn(
              "flex flex-col gap-3 rounded-[12px] border bg-[var(--am-surface-raised)] p-3.5 shadow-[var(--am-shadow-card)]",
              state === "approved" ? "border-[color-mix(in_srgb,var(--am-success-600)_45%,var(--am-border-default))]" : "border-[var(--am-border-default)]",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={itemDetailsHref(item?.itemCode ?? p.itemId)} className="am-focus-ring block truncate rounded text-[13.5px] font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]" dir="ltr">
                  {item?.itemCode ?? p.itemId}
                </Link>
                <p className="truncate text-[11.5px] text-[var(--am-text-muted)]">{item ? partyName(locale, item.nameEn, item.nameAr) : "—"}</p>
              </div>
              <PendingStateBadge state={state} />
            </div>
            <div className="flex items-center gap-3 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
              <span className="text-[13px] font-semibold tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                {formatUnitPrice(p.previousPrice, p.currency, locale)}
              </span>
              <span className="text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden>
                →
              </span>
              <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                {formatUnitPrice(p.price, p.currency, locale)}
              </span>
              <DeltaBadge pct={pct} className="ms-auto" />
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px]">
              <dt className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.reason")}</dt>
              <dd className="font-semibold text-[var(--am-text-primary)]">{p.reason || "—"}</dd>
              <dt className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.requested")}</dt>
              <dd className="font-semibold text-[var(--am-text-primary)]">{formatDateTime(p.requestedAt, locale)}</dd>
              <dt className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.validity")}</dt>
              <dd className="font-semibold text-[var(--am-text-primary)]">
                {formatIsoDate(p.effectiveFrom, locale)} → {p.effectiveTo ? formatIsoDate(p.effectiveTo, locale) : "∞"}
              </dd>
              <dt className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.request")}</dt>
              <dd>
                <Link href={approvalRequestDetailsHref(p.requestId)} className="am-focus-ring rounded font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
                  {p.requestId}
                </Link>
              </dd>
              {request?.history?.length ? (
                <>
                  <dt className="text-[var(--am-text-muted)]">{tpl(locale, "pl.d.h.decision")}</dt>
                  <dd className="font-semibold text-[var(--am-text-primary)]">
                    {partyName(locale, request.history.at(-1)!.actorNameEn, request.history.at(-1)!.actorNameAr)} · {formatDateTime(request.history.at(-1)!.at, locale)}
                  </dd>
                </>
              ) : null}
            </dl>
            <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-[var(--am-border-default)] pt-2.5">
              <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={() => onWithdraw(p.requestId)}>
                <Undo2 className="size-3.5" aria-hidden />
                {tpl(locale, "pl.d.pending.withdraw")}
              </button>
              {state === "approved" ? (
                <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={() => onApply(p.requestId)}>
                  <BadgeCheck className="size-3.5" aria-hidden />
                  {tpl(locale, "pl.d.pending.apply")}
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function HistoryTab({ report }: { report: PriceListDetailReport }) {
  const { locale } = useLocale();
  if (report.history.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <EmptyState icon={History} label={tpl(locale, "pl.d.history.empty")} />
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
      <div className="overflow-x-auto">
        <table className="am-table w-full min-w-[1040px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tpl(locale, "pl.d.h.when")}</th>
              <th className={TH}>{tpl(locale, "pl.d.h.item")}</th>
              <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.old")}</th>
              <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.new")}</th>
              <th className={TH}>{tpl(locale, "pl.d.h.change")}</th>
              <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.oldFx")}</th>
              <th className={cn(TH, "text-end")}>{tpl(locale, "pl.d.h.newFx")}</th>
              <th className={TH}>{tpl(locale, "pl.d.h.source")}</th>
              <th className={TH}>{tpl(locale, "pl.d.h.user")}</th>
              <th className={TH}>{tpl(locale, "pl.d.h.reason")}</th>
            </tr>
          </thead>
          <tbody>
            {report.history.map((e) => (
              <RecordTableRow key={e.id}>
                <td className="relative whitespace-nowrap px-3 py-2.5">
                  <StretchedRecordLink href={priceHistoryEntryDetailsHref(e.id)} label={`${e.itemCode} · ${formatDateTime(e.at, locale)}`}>
                    <span className="font-semibold text-[var(--am-text-primary)]">{formatDateTime(e.at, locale)}</span>
                  </StretchedRecordLink>
                </td>
                <td className="px-3 py-2.5 font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {e.itemCode}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {formatUnitPrice(e.previousPrice, e.currency, locale)}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                  {formatUnitPrice(e.newPrice, e.currency, locale)}
                </td>
                <td className="px-3 py-2.5">
                  <DeltaBadge pct={changePct(e.previousPrice, e.newPrice)} />
                </td>
                <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {formatFx(e.previousFxEgpPerUsd, locale)}
                </td>
                <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                  {formatFx(e.newFxEgpPerUsd, locale)}
                </td>
                <td className="px-3 py-2.5">
                  <SourceChip source={e.source} />
                </td>
                <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{partyName(locale, e.userNameEn, e.userNameAr)}</td>
                <td className="max-w-[220px] px-3 py-2.5">
                  <span className={cn("line-clamp-2", e.reason ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                    {e.reason || tpl(locale, "pl.d.history.notRecorded")}
                  </span>
                </td>
              </RecordTableRow>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ActivityTab({ listId }: { listId: string }) {
  const { locale } = useLocale();
  const events = useClientActivity()
    .filter((e) => e.entityType === "price_list" && e.entityId === listId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (events.length === 0) {
    return (
      <div className="rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-card)]">
        <EmptyState icon={Activity} label={tpl(locale, "pl.d.activity.empty")} />
      </div>
    );
  }
  return (
    <ol className="relative flex flex-col gap-0 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-4 py-3 shadow-[var(--am-shadow-card)]">
      {events.map((e, i) => (
        <li key={e.id} className="relative flex gap-3 pb-3 last:pb-0">
          {i < events.length - 1 ? <span className="absolute start-[11px] top-6 bottom-0 w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
          <span className="relative z-[1] mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
            <Activity className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? e.summaryAr : e.summaryEn}</p>
            <p className="text-[11px] text-[var(--am-text-muted)]">
              {partyName(locale, e.actorNameEn, e.actorNameAr)} · {locale === "ar" ? e.actorRoleAr : e.actorRoleEn} · {formatDateTime(e.createdAt, locale)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ─────────────────────────── Body ─────────────────────────── */

function DetailBody({ list }: { list: PriceList }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const persona = useDemoPersona();
  const canSeeCost = canViewCostClass("item_cost", persona);
  const items = useItems();
  const history = usePriceHistory();
  const rates = useExchangeRates();
  const requestList = useApprovalRequests();
  const rules = useAutoRepriceRules();

  const wantedTab = searchParams.get("tab") as DetailTab | null;
  const [tab, setTab] = useState<DetailTab>(() => (wantedTab && TABS.some((t) => t.id === wantedTab) ? wantedTab : "lines"));
  const [editOpen, setEditOpen] = useState(false);
  const [lineDialog, setLineDialog] = useState<{ itemId: string | null } | null>(null);
  const [removing, setRemoving] = useState<PriceLineRow | null>(null);
  const [removeReason, setRemoveReason] = useState("");
  const [confirm, setConfirm] = useState<"status" | "delete" | null>(null);

  const fx = useMemo(
    () => [...rates].sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.createdAt.localeCompare(a.createdAt))[0]?.egpPerUsd ?? null,
    [rates],
  );
  const window = useMemo(() => {
    const p = resolveDatePreset("thisYear");
    return { from: isoDateString(p.start), to: isoDateString(p.end) };
  }, []);
  const report = useMemo(
    () => buildPriceListDetail({ list, items, history, fx, today: todayIsoDate(), window }),
    [list, items, history, fx, window],
  );
  const requests = useMemo(() => new Map(requestList.map((r) => [r.id, r] as const)), [requestList]);
  const listRules = rules.filter((r) => r.priceListId === list.id);
  const pendingCount = (list.pending ?? []).length;
  const approvedCount = (list.pending ?? []).filter((p) => requests.get(p.requestId)?.status === "approved").length;
  const lastChange = report.history[0];

  function fail(err: unknown) {
    toast.push(priceListErrorMessage(locale, err instanceof PriceListError ? err.code : ""), "error");
  }

  function onLineSaved(result: SavePriceLineResult) {
    if (result.kind === "pending") {
      toast.push(tpl(locale, "pl.toast.priceHeld"));
      setTab("pending");
    } else toast.push(tpl(locale, "pl.toast.priceSaved"));
  }

  function exportLines() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const header = [
      tpl(locale, "pl.d.h.item"),
      tpl(locale, "pl.d.h.category"),
      tpl(locale, "pl.d.h.price"),
      tpl(locale, "pl.table.currency"),
      tpl(locale, "pl.d.h.catalog"),
      ...(canSeeCost ? [tpl(locale, "pl.d.h.margin")] : []),
      tpl(locale, "pl.d.h.fx"),
      tpl(locale, "pl.p.from"),
      tpl(locale, "pl.p.to"),
      tpl(locale, "pl.d.h.status"),
    ];
    const lines = [header.map(cell).join(",")];
    for (const r of report.rows) {
      lines.push(
        [
          r.item?.itemCode ?? r.line.itemId,
          r.item ? categoryLabel(locale, r.item.mainCategory) : "",
          r.line.price.toFixed(2),
          r.line.currency,
          r.catalogPrice != null ? r.catalogPrice.toFixed(2) : "",
          ...(canSeeCost ? [r.marginPct != null ? `${r.marginPct}%` : ""] : []),
          r.line.fxEgpPerUsd != null ? String(r.line.fxEgpPerUsd) : "",
          r.line.effectiveFrom,
          r.line.effectiveTo ?? "",
          tpl(locale, `pl.line.${r.status}` as PriceListsKey),
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-price-list-${list.code}-${todayIsoDate()}.csv`);
    toast.push(tpl(locale, "pl.toast.exported"));
  }

  const kpis = [
    {
      id: "lines",
      icon: Layers,
      tone: "blue" as const,
      label: tpl(locale, "pl.d.kpi.lines"),
      value: formatCount(report.counts.active + report.counts.scheduled, locale),
      footer: `${tpl(locale, "pl.d.kpi.linesFoot")}: ${formatCount(report.counts.scheduled, locale)} / ${formatCount(report.counts.expired, locale)}`,
    },
    {
      id: "coverage",
      icon: PackageSearch,
      tone: report.coveragePct >= 80 ? ("green" as const) : ("orange" as const),
      label: tpl(locale, "pl.d.kpi.coverage"),
      value: `${formatCount(report.coveragePct, locale)}%`,
      footer: `${tpl(locale, "pl.d.kpi.coverageFoot")}: ${formatCount(report.coveredCount, locale)} / ${formatCount(report.activeItemCount, locale)}`,
    },
    {
      id: "avg",
      icon: Calculator,
      tone: "purple" as const,
      label: tpl(locale, "pl.d.kpi.avg"),
      value: formatUnitPrice(report.avgPrice, list.currency, locale),
      footer: `${tpl(locale, "pl.d.kpi.avgFoot")}: ${report.minPrice != null ? report.minPrice.toFixed(2) : "—"} – ${report.maxPrice != null ? report.maxPrice.toFixed(2) : "—"}`,
    },
    {
      id: "margin",
      icon: Scale,
      tone: !canSeeCost ? ("purple" as const) : report.belowCost > 0 ? ("red" as const) : ("green" as const),
      label: tpl(locale, "pl.d.kpi.margin"),
      value: canSeeCost ? formatPct(report.avgMarginPct, locale) : tpl(locale, "pl.d.kpi.marginHidden"),
      footer: canSeeCost ? `${tpl(locale, "pl.d.kpi.marginFoot")}: ${formatCount(report.belowCost, locale)}` : tpl(locale, "pl.p.marginHidden"),
    },
    {
      id: "catalog",
      icon: Tags,
      tone: "blue" as const,
      label: tpl(locale, "pl.d.kpi.vsCatalog"),
      value: formatSignedPct(report.avgVsCatalogPct, locale),
      footer: `${tpl(locale, "pl.d.kpi.vsCatalogFoot")}: ${formatCount(report.differingFromCatalog, locale)}`,
    },
    {
      id: "changes",
      icon: History,
      tone: pendingCount > 0 ? ("orange" as const) : ("blue" as const),
      label: tpl(locale, "pl.d.kpi.changes"),
      value: formatCount(report.stats.count, locale),
      footer: lastChange ? `${tpl(locale, "pl.d.kpi.changesFoot")}: ${formatIsoDate(lastChange.at.slice(0, 10), locale)}` : "—",
    },
  ];

  const tabCount = (id: DetailTab) =>
    id === "lines" ? report.rows.length : id === "pending" ? pendingCount : id === "history" ? report.history.length : null;
  const deleteBlocked = list.items.length > 0 || pendingCount > 0 || listRules.length > 0;

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/price-lists" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tpl(locale, "pl.d.back")}
            </Link>
          }
          title={
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span dir="ltr">{list.code}</span>
              <span className="text-[0.8em] font-semibold text-white/85">{listName(locale, list)}</span>
            </span>
          }
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <ListStatusPill status={list.status} onNavy />
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                {list.currency}
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">{basisLabel(locale, list.basis)}</span>
              {list.defaultMarginPct != null ? (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white" dir="ltr">
                  {formatPct(list.defaultMarginPct, locale)}
                </span>
              ) : null}
              {approvedCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--am-success-600)] px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <BadgeCheck className="size-3" aria-hidden />
                  {formatCount(approvedCount, locale)}
                </span>
              ) : null}
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Tags className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)} aria-label={tpl(locale, "pl.d.edit")}>
                <Pencil className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tpl(locale, "pl.d.edit")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("status")} aria-label={tpl(locale, list.status === "active" ? "pl.d.deactivate" : "pl.d.activate")}>
                <Power className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tpl(locale, list.status === "active" ? "pl.d.deactivate" : "pl.d.activate")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportLines} disabled={report.rows.length === 0} title={(report.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tpl(locale, "pl.d.exportLines")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tpl(locale, "pl.d.exportLines")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("delete")} aria-label={tpl(locale, "pl.d.delete")}>
                <Trash2 className="size-3.5" aria-hidden />
              </button>
              <button
                type="button"
                className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-white px-3 text-[12.5px] font-bold text-[var(--am-navy-900)] shadow-[var(--am-shadow-sm)] hover:bg-white/90"
                onClick={() => setLineDialog({ itemId: null })}
              >
                <Plus className="size-4" aria-hidden />
                {tpl(locale, "pl.d.addPrice")}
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

      {report.staleLines > 0 ? (
        <div className="relative z-[1] flex flex-wrap items-center gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_7%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-semibold text-[var(--am-text-primary)]">
          <AlertTriangle className="size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
          <span className="flex-1">
            {formatCount(report.staleLines, locale)} · {tpl(locale, "pl.fx.stale")} ({formatFx(fx, locale)})
          </span>
          <Link href="/automatic-repricing" className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
            <RefreshCw className="size-3.5" aria-hidden />
            {tpl(locale, "pl.fx.reprice")}
          </Link>
        </div>
      ) : null}

      <HonestyNote className="relative z-[1]" />

      <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <InfoCard list={list} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <CategoryCard report={report} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <ChangeTrendCard trend={report.trend} title={tpl(locale, "pl.d.trend.title")} />
        </div>
      </div>

      <nav
        role="tablist"
        aria-label={tpl(locale, "pl.d.tab.lines")}
        className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
      >
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          const count = tabCount(t.id);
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
              {tpl(locale, t.key)}
              {count != null ? (
                <span
                  className={cn(
                    "min-w-[1.25rem] rounded-full px-1 text-center text-[10px] tabular-nums",
                    active ? "bg-white/20" : t.id === "pending" && count > 0 ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]" : "bg-[var(--am-surface-page)]",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="relative z-[1]" role="tabpanel">
        {tab === "lines" ? (
          <LinesTab
            report={report}
            canSeeCost={canSeeCost}
            initialQuery={(() => {
              const id = searchParams.get("item");
              return id ? (items.find((i) => i.id === id)?.itemCode ?? "") : "";
            })()}
            onAdd={() => setLineDialog({ itemId: null })}
            onEdit={(itemId) => setLineDialog({ itemId })}
            onRemove={(row) => {
              setRemoveReason("");
              setRemoving(row);
            }}
          />
        ) : null}
        {tab === "pending" ? (
          <PendingTab
            list={list}
            requests={requests}
            onApply={(id) => {
              try {
                applyApprovedPriceChange(list.id, id);
                toast.push(tpl(locale, "pl.toast.applied"));
              } catch (err) {
                fail(err);
              }
            }}
            onWithdraw={(id) => {
              try {
                withdrawPendingPriceChange(list.id, id);
                toast.push(tpl(locale, "pl.toast.withdrawn"));
              } catch (err) {
                fail(err);
              }
            }}
          />
        ) : null}
        {tab === "history" ? <HistoryTab report={report} /> : null}
        {tab === "activity" ? <ActivityTab listId={list.id} /> : null}
      </div>

      <PriceListFormDialog open={editOpen} editing={list} onClose={() => setEditOpen(false)} onSaved={() => toast.push(tpl(locale, "pl.toast.updated"))} />

      <PriceLineDialog open={lineDialog != null} list={list} itemId={lineDialog?.itemId ?? null} onClose={() => setLineDialog(null)} onSaved={onLineSaved} />

      <ModalDialog
        open={removing != null}
        onClose={() => setRemoving(null)}
        title={tpl(locale, "pl.d.remove.title")}
        size="md"
        variant="brand"
        icon={<Trash2 className="size-[18px]" aria-hidden />}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setRemoving(null)}>
              {tpl(locale, "pl.d.cancel")}
            </button>
            <button
              type="button"
              className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95"
              onClick={() => {
                if (!removing) return;
                try {
                  removePriceListItem(list.id, removing.line.itemId, removeReason);
                  toast.push(tpl(locale, "pl.toast.removed"));
                  setRemoving(null);
                } catch (err) {
                  fail(err);
                }
              }}
            >
              <Trash2 className="size-4" aria-hidden />
              {tpl(locale, "pl.d.remove.confirm")}
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[13px] text-[var(--am-text-primary)]">
            {tplf(locale, "pl.d.remove.body", { item: removing?.item?.itemCode ?? removing?.line.itemId ?? "", list: list.code })}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tpl(locale, "pl.d.remove.reason")}</span>
            <textarea rows={2} value={removeReason} onChange={(e) => setRemoveReason(e.target.value)} className={cn(inputBase, "border-[var(--am-border-default)] px-3 py-2")} />
          </label>
        </div>
      </ModalDialog>

      <ModalDialog
        open={confirm === "status"}
        onClose={() => setConfirm(null)}
        title={tpl(locale, list.status === "active" ? "pl.d.status.title.off" : "pl.d.status.title.on")}
        size="md"
        variant="brand"
        icon={<Power className="size-[18px]" aria-hidden />}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {tpl(locale, "pl.d.cancel")}
            </button>
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              onClick={() => {
                const next = list.status === "active" ? "inactive" : "active";
                try {
                  setPriceListStatus(list.id, next);
                  toast.push(tpl(locale, next === "active" ? "pl.toast.statusOn" : "pl.toast.statusOff"));
                  setConfirm(null);
                } catch (err) {
                  fail(err);
                }
              }}
            >
              <Power className="size-4" aria-hidden />
              {tpl(locale, list.status === "active" ? "pl.d.deactivate" : "pl.d.activate")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-primary)]">
          {tplf(locale, list.status === "active" ? "pl.d.status.body.off" : "pl.d.status.body.on", { list: list.code })}
        </p>
      </ModalDialog>

      <ModalDialog
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title={tpl(locale, "pl.d.delete.title")}
        size="md"
        variant="brand"
        icon={<Trash2 className="size-[18px]" aria-hidden />}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setConfirm(null)}>
              {tpl(locale, "pl.d.cancel")}
            </button>
            {deleteBlocked ? (
              list.status === "active" ? (
                <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setConfirm("status")}>
                  <Power className="size-4" aria-hidden />
                  {tpl(locale, "pl.d.deactivate")}
                </button>
              ) : null
            ) : (
              <button
                type="button"
                className="am-btn am-focus-ring bg-[var(--am-danger-600)] text-white hover:brightness-95"
                onClick={() => {
                  try {
                    deletePriceList(list.id);
                    toast.push(tpl(locale, "pl.toast.deleted"));
                    router.push("/price-lists");
                  } catch (err) {
                    fail(err);
                  }
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                {tpl(locale, "pl.d.delete.confirm")}
              </button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-2 text-[13px] text-[var(--am-text-primary)]">
          {list.items.length > 0 || pendingCount > 0 ? (
            <p className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {tplf(locale, "pl.d.delete.blocked", { list: list.code })}
            </p>
          ) : listRules.length > 0 ? null : (
            <p>{tplf(locale, "pl.d.delete.body", { list: list.code })}</p>
          )}
          {listRules.length > 0 ? (
            <p className="flex items-start gap-2">
              <RefreshCw className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {tplf(locale, "pl.d.delete.rules", { n: formatCount(listRules.length, locale) })}
            </p>
          ) : null}
        </div>
      </ModalDialog>
    </div>
  );
}

/* ─────────────────────────── Entry ─────────────────────────── */

function NotFound({ locale }: { locale: Locale }) {
  return (
    <PageFrame className="am-page--flow gap-3">
      <EmptyState icon={Tags} label={tpl(locale, "pl.d.notFound")} />
      <Link href="/price-lists" className="am-btn am-btn--secondary am-focus-ring mx-auto">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        {tpl(locale, "pl.d.back")}
      </Link>
    </PageFrame>
  );
}

function PriceListDetailsInner({ listId }: { listId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const itemsHydrated = useItemsHydrated();
  const lists = usePriceLists();

  if (!mounted || !itemsHydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }
  const list = lists.find((l) => l.id === listId);
  if (!list) return <NotFound locale={locale} />;
  return (
    <PageFrame className="am-page--flow gap-3">
      <DetailBody list={list} />
    </PageFrame>
  );
}

export function PriceListDetails({ listId }: { listId: string }) {
  return (
    <ToastProvider>
      <PriceListDetailsInner listId={listId} />
    </ToastProvider>
  );
}
