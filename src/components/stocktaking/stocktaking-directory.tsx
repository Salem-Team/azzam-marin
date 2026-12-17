"use client";

"use no memo";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Download,
  Eye,
  GitCompareArrows,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Shuffle,
  Table2,
  Upload,
  Warehouse,
  Workflow,
  X,
  CalendarClock,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame } from "@/components/layout/page-frame";
import { StocktakingCreateDialog } from "@/components/stocktaking/stocktaking-create-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, SEARCH_CLASS, SegmentedTabs, SELECT_CLASS, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tsh, type StocktakingHubKey } from "@/i18n/stocktaking-hub";
import { tst } from "@/i18n/stocktaking";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildStocktakingHub,
  STOCKTAKING_PIPELINE,
  type StocktakingHubReport,
  type StocktakingHubRow,
  type StocktakingRegisterTab,
} from "@/lib/inventory/stocktaking-hub";
import { stocktakingDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { exportStocktakingSessionsCsv, exportStocktakingVarianceCsv } from "@/lib/stocktaking-csv";
import { useStocktakingHydrated, useStocktakingSessions } from "@/lib/stocktaking-store";
import { stocktakingStatusLabel, stocktakingStatusTone } from "@/lib/stocktaking-ui";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StocktakingKind, StocktakingSession, StocktakingStatus } from "@/types/stocktaking";
import type { WarehouseRecord } from "@/types/warehouse";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const PAGE_SIZE = 12;
const NO_SESSIONS: readonly StocktakingSession[] = [];
const STATUSES: readonly StocktakingStatus[] = [
  "draft",
  "in_progress",
  "counting_completed",
  "submitted",
  "approved",
  "applying",
  "applied",
  "cancelled",
  "failed",
];

const PIPE_COLORS = [
  "var(--am-text-muted)",
  "var(--am-blue-600, var(--am-blue-700))",
  "var(--am-blue-700)",
  "var(--am-warning-600)",
  "var(--am-navy-800)",
  "var(--am-success-600)",
];

const SHORT_COLOR = "var(--am-danger-600)";
const OVER_COLOR = "var(--am-blue-700)";

function whName(w: WarehouseRecord | undefined, fallback: string, locale: string) {
  if (!w) return fallback;
  return locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr;
}

export function StocktakingKindChip({ kind }: { kind: StocktakingKind }) {
  const { locale } = useLocale();
  const Icon = kind === "periodic" ? CalendarClock : Shuffle;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
        kind === "periodic"
          ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
          : "bg-[color-mix(in_srgb,var(--am-warning-600)_15%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
      )}
    >
      <Icon className="size-3" aria-hidden />
      {tst(locale, kind === "periodic" ? "stk.kind.periodic" : "stk.kind.surprise")}
    </span>
  );
}

function ProgressCell({ counted, total, pct }: { counted: number; total: number; pct: number }) {
  const { locale } = useLocale();
  return (
    <span className="flex min-w-[110px] flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2 text-[11.5px] font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
        <span>
          {formatCount(counted, locale)}/{formatCount(total, locale)}
        </span>
        <span className="text-[var(--am-text-muted)]">{pct}%</span>
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: pct >= 100 ? "var(--am-success-600)" : "var(--am-blue-700)" }}
        />
      </span>
    </span>
  );
}

/* ─────────────────────────── Cards ─────────────────────────── */

function PipelineCard({ hub }: { hub: StocktakingHubReport }) {
  const { locale } = useLocale();
  const max = Math.max(1, ...STOCKTAKING_PIPELINE.map((s) => hub.pipeline[s]));
  const any = STOCKTAKING_PIPELINE.some((s) => hub.pipeline[s] > 0);
  return (
    <DashboardCard
      title={tsh(locale, "sth.pipe.title")}
      icon={<Workflow className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-2 p-3"
    >
      {!any ? (
        <EmptyState icon={ClipboardList} label={tsh(locale, "sth.pipe.empty")} />
      ) : (
        <ol className="flex flex-col gap-2">
          {STOCKTAKING_PIPELINE.map((stage, i) => {
            const n = hub.pipeline[stage];
            return (
              <li key={stage} className="grid grid-cols-[1.25rem_minmax(0,7.5rem)_minmax(0,1fr)_2rem] items-center gap-2">
                <span
                  className="inline-flex size-5 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                  style={{ background: PIPE_COLORS[i] }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="truncate text-[12px] font-semibold text-[var(--am-text-primary)]">{tsh(locale, `sth.pipe.${stage}` as StocktakingHubKey)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: PIPE_COLORS[i] }} />
                </span>
                <span className="text-end text-[12px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(n, locale)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}

function KindsCard({ hub }: { hub: StocktakingHubReport }) {
  const { locale } = useLocale();
  const total = hub.kinds.periodic.sessions + hub.kinds.surprise.sessions;
  return (
    <DashboardCard
      title={tsh(locale, "sth.kind.title")}
      icon={<GitCompareArrows className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-3 p-3"
    >
      <span className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
        {total > 0 ? (
          <>
            <span className="h-full bg-[var(--am-blue-700)]" style={{ width: `${(hub.kinds.periodic.sessions / total) * 100}%` }} />
            <span className="h-full bg-[var(--am-warning-600)]" style={{ width: `${(hub.kinds.surprise.sessions / total) * 100}%` }} />
          </>
        ) : null}
      </span>
      <div className="grid grid-cols-2 gap-2.5">
        {(["periodic", "surprise"] as const).map((k) => {
          const d = hub.kinds[k];
          const Icon = k === "periodic" ? CalendarClock : Shuffle;
          return (
            <div key={k} className="flex min-w-0 flex-col gap-1.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]",
                    k === "periodic"
                      ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                      : "bg-[color-mix(in_srgb,var(--am-warning-600)_15%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
                  )}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                    {tst(locale, k === "periodic" ? "stk.kind.periodic" : "stk.kind.surprise")}
                  </span>
                  <span className="line-clamp-2 block text-[10.5px] leading-snug text-[var(--am-text-muted)]">
                    {tsh(locale, k === "periodic" ? "sth.kind.periodicHint" : "sth.kind.surpriseHint")}
                  </span>
                </span>
              </span>
              <span className="text-[22px] font-extrabold leading-none tabular-nums text-[var(--am-text-primary)]">
                {formatCount(d.sessions, locale)} <span className="text-[11px] font-semibold text-[var(--am-text-muted)]">{tsh(locale, "sth.kind.sessions")}</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--am-text-secondary)]">
                {formatCount(d.applied, locale)} {tsh(locale, "sth.kind.applied")} · {formatCount(d.varianceLines, locale)} {tsh(locale, "sth.kind.variance")}
              </span>
              <span className="text-[10.5px] text-[var(--am-text-muted)]">
                {tsh(locale, "sth.kind.last")}: {d.lastAt ? formatDateTime(d.lastAt, locale) : tsh(locale, "sth.kind.never")}
              </span>
            </div>
          );
        })}
      </div>
    </DashboardCard>
  );
}

function WarehouseVarianceCard({ hub }: { hub: StocktakingHubReport }) {
  const { locale } = useLocale();
  const list = hub.byWarehouse.filter((w) => w.shortageQty + w.surplusQty > 0).slice(0, 6);
  const max = Math.max(1, ...list.map((w) => Math.max(w.shortageQty, w.surplusQty)));
  return (
    <DashboardCard
      title={tsh(locale, "sth.wh.title")}
      icon={<Warehouse className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
      action={
        <span className="flex items-center gap-2.5 text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: SHORT_COLOR }} aria-hidden />
            {tsh(locale, "sth.kpi.shortage")}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: OVER_COLOR }} aria-hidden />
            {tsh(locale, "sth.kpi.surplus")}
          </span>
        </span>
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={ShieldCheck} label={tsh(locale, "sth.wh.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((w) => (
            <li key={w.warehouseId} className="flex flex-col gap-1">
              <Link
                href={warehouseDetailsHref(w.warehouseId)}
                className="am-focus-ring flex items-baseline justify-between gap-2 rounded-[6px] hover:opacity-90"
              >
                <span className="min-w-0 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{whName(w.warehouse, w.warehouseId, locale)}</span>
                <span className="shrink-0 text-[11px] text-[var(--am-text-muted)]">
                  {formatCount(w.sessions, locale)} {tsh(locale, "sth.wh.sessions")}
                </span>
              </Link>
              <span className="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-2">
                <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(w.shortageQty / max) * 100}%`, background: SHORT_COLOR }} />
                </span>
                <span className="text-end text-[11.5px] font-bold tabular-nums" style={{ color: SHORT_COLOR }} dir="ltr">
                  −{formatCount(w.shortageQty, locale)}
                </span>
              </span>
              <span className="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-2">
                <span className="h-1.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${(w.surplusQty / max) * 100}%`, background: OVER_COLOR }} />
                </span>
                <span className="text-end text-[11.5px] font-bold tabular-nums" style={{ color: OVER_COLOR }} dir="ltr">
                  +{formatCount(w.surplusQty, locale)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Register ─────────────────────────── */

interface RegisterProps {
  rows: StocktakingHubRow[];
  hydrated: boolean;
  warehouses: readonly WarehouseRecord[];
  initial: { warehouse: string; kind: "" | StocktakingKind; status: "" | StocktakingStatus; unresolved: boolean };
  onCreate: () => void;
  onExportVariance: (sessions: StocktakingSession[]) => void;
}

function RegisterCard({ rows, hydrated, warehouses, initial, onCreate, onExportVariance }: RegisterProps) {
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [warehouseId, setWarehouseId] = useState(initial.warehouse);
  const [kind, setKind] = useState<"" | StocktakingKind>(initial.kind);
  const [status, setStatus] = useState<"" | StocktakingStatus>(initial.status);
  const [unresolved, setUnresolved] = useState(initial.unresolved);
  const [tab, setTab] = useState<StocktakingRegisterTab>("all");
  const [page, setPage] = useState(0);
  const reset = () => setPage(0);

  const q = query.trim().toLowerCase();
  const base = rows.filter((r) => {
    const s = r.session;
    if (warehouseId && s.warehouseId !== warehouseId) return false;
    if (kind && s.kind !== kind) return false;
    if (status && s.status !== status) return false;
    if (unresolved && (s.status === "applied" || s.status === "cancelled" || r.varianceLines <= 0)) return false;
    if (!q) return true;
    const w = r.warehouse;
    return `${s.number} ${s.id} ${w?.code ?? ""} ${w?.nameEn ?? ""} ${w?.nameAr ?? ""} ${s.notes}`.toLowerCase().includes(q);
  });
  const counts: Record<StocktakingRegisterTab, number> = {
    all: base.length,
    open: base.filter((r) => r.tab === "open").length,
    review: base.filter((r) => r.tab === "review").length,
    applied: base.filter((r) => r.tab === "applied").length,
    cancelled: base.filter((r) => r.tab === "cancelled").length,
  };
  const visible = tab === "all" ? base : base.filter((r) => r.tab === tab);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const slice = visible.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  return (
    <DashboardCard
      title={tsh(locale, "sth.table.title")}
      icon={<Table2 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
              placeholder={tst(locale, "stk.search")}
              aria-label={tst(locale, "stk.aria.search")}
              className={cn(SEARCH_CLASS, "sm:w-[14rem]")}
            />
          </div>
          <select
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              reset();
            }}
            aria-label={tst(locale, "stk.aria.warehouse")}
            className={cn(SELECT_CLASS, "max-w-[11rem]")}
          >
            <option value="">{tsh(locale, "sth.table.allWarehouses")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {whName(w, w.id, locale)} ({w.code})
              </option>
            ))}
          </select>
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as "" | StocktakingKind);
              reset();
            }}
            aria-label={tst(locale, "stk.aria.kind")}
            className={SELECT_CLASS}
          >
            <option value="">{tsh(locale, "sth.table.allKinds")}</option>
            <option value="periodic">{tst(locale, "stk.kind.periodic")}</option>
            <option value="surprise">{tst(locale, "stk.kind.surprise")}</option>
          </select>
          <button
            type="button"
            className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
            onClick={() => onExportVariance(visible.map((r) => r.session))}
            disabled={visible.length === 0}
          >
            <Download className="size-3.5" aria-hidden />
            {tst(locale, "stk.action.exportVariance")}
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={tab}
          onChange={(t) => {
            setTab(t);
            reset();
          }}
          label={tsh(locale, "sth.table.status")}
          options={(["all", "open", "review", "applied", "cancelled"] as const).map((t) => ({
            id: t,
            label: tsh(locale, `sth.tab.${t}` as StocktakingHubKey),
            count: t === "all" ? undefined : counts[t],
          }))}
        />
        {status ? (
          <FilterChip label={stocktakingStatusLabel(locale, status)} onClear={() => setStatus("")} />
        ) : null}
        {unresolved ? <FilterChip label={tsh(locale, "sth.table.unresolved")} onClear={() => setUnresolved(false)} /> : null}
      </div>

      {!hydrated ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tst(locale, "stk.loading")}</p>
      ) : rows.length === 0 ? (
        <EmptyState icon={ClipboardList} label={tst(locale, "stk.empty")}>
          <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onCreate}>
            <Plus className="size-3.5" aria-hidden />
            {tst(locale, "stk.create")}
          </button>
        </EmptyState>
      ) : visible.length === 0 ? (
        <p className="px-4 py-10 text-center text-[13px] text-[var(--am-text-secondary)]">{tsh(locale, "sth.table.noMatch")}</p>
      ) : (
        <>
          <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
            <table className="am-table w-full min-w-[900px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tsh(locale, "sth.table.session")}</th>
                  <th className={TH}>{tsh(locale, "sth.table.warehouse")}</th>
                  <th className={TH}>{tsh(locale, "sth.table.kind")}</th>
                  <th className={TH}>{tsh(locale, "sth.table.progress")}</th>
                  <th className={cn(TH, "text-end")}>{tsh(locale, "sth.table.shortage")}</th>
                  <th className={cn(TH, "text-end")}>{tsh(locale, "sth.table.surplus")}</th>
                  <th className={TH}>{tsh(locale, "sth.table.status")}</th>
                  <th className={TH}>{tsh(locale, "sth.table.created")}</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((r) => {
                  const s = r.session;
                  return (
                    <RecordTableRow key={s.id}>
                      <td className="px-3 py-2.5">
                        <StretchedRecordLink href={stocktakingDetailsHref(s.id)} label={s.number}>
                          <span className="flex items-center gap-2.5">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                              <ClipboardCheck className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block font-mono font-bold text-[var(--am-text-primary)]" dir="ltr">
                                {s.number}
                              </span>
                              {s.notes ? <span className="block max-w-[14rem] truncate text-[11px] text-[var(--am-text-muted)]">{s.notes}</span> : null}
                            </span>
                          </span>
                        </StretchedRecordLink>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block max-w-[11rem] truncate font-semibold text-[var(--am-text-primary)]">{whName(r.warehouse, s.warehouseId, locale)}</span>
                        {r.warehouse ? (
                          <span className="block text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                            {r.warehouse.code}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <StocktakingKindChip kind={s.kind} />
                      </td>
                      <td className="px-3 py-2.5">
                        <ProgressCell counted={r.summary.counted} total={r.summary.total} pct={r.summary.completionPct} />
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums" style={{ color: r.summary.shortageQty ? SHORT_COLOR : undefined }} dir="ltr">
                        {r.summary.shortageQty ? `−${formatCount(r.summary.shortageQty, locale)}` : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums" style={{ color: r.summary.surplusQty ? OVER_COLOR : undefined }} dir="ltr">
                        {r.summary.surplusQty ? `+${formatCount(r.summary.surplusQty, locale)}` : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge label={stocktakingStatusLabel(locale, s.status)} tone={stocktakingStatusTone(s.status)} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{formatDateTime(s.createdAt, locale)}</td>
                    </RecordTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {slice.map((r) => {
              const s = r.session;
              return (
                <li key={s.id}>
                  <RecordCardLink href={stocktakingDetailsHref(s.id)} label={s.number} className="px-3.5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                          {s.number}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[var(--am-text-secondary)]">{whName(r.warehouse, s.warehouseId, locale)}</p>
                      </div>
                      <StatusBadge label={stocktakingStatusLabel(locale, s.status)} tone={stocktakingStatusTone(s.status)} />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <StocktakingKindChip kind={s.kind} />
                      <span className="text-[11.5px] font-bold tabular-nums" dir="ltr">
                        <span style={{ color: SHORT_COLOR }}>−{formatCount(r.summary.shortageQty, locale)}</span>
                        <span className="mx-1 text-[var(--am-text-muted)]">/</span>
                        <span style={{ color: OVER_COLOR }}>+{formatCount(r.summary.surplusQty, locale)}</span>
                      </span>
                    </div>
                    <div className="mt-2">
                      <ProgressCell counted={r.summary.counted} total={r.summary.total} pct={r.summary.completionPct} />
                    </div>
                  </RecordCardLink>
                </li>
              );
            })}
          </ul>

          {pages > 1 ? (
            <div className="flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3 py-2 text-[12px] text-[var(--am-text-secondary)]">
              <span>
                {tsh(locale, "sth.table.page")} {formatCount(current + 1, locale)} {tsh(locale, "sth.table.of")} {formatCount(pages, locale)}
              </span>
              <div className="flex gap-1.5">
                <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="‹">
                  <ChevronLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                </button>
                <button
                  type="button"
                  className="am-btn am-btn--secondary am-btn--sm am-focus-ring"
                  disabled={current >= pages - 1}
                  onClick={() => setPage(current + 1)}
                  aria-label="›"
                >
                  <ChevronRight className="size-3.5 rtl:rotate-180" aria-hidden />
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  const { locale } = useLocale();
  return (
    <span className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--am-blue-700)] bg-[var(--am-blue-100)] ps-2.5 pe-1 text-[11.5px] font-bold text-[var(--am-blue-700)]">
      {label}
      <button type="button" className="am-focus-ring inline-flex size-5 items-center justify-center rounded-full hover:bg-white/60" onClick={onClear} aria-label={tsh(locale, "sth.table.clear")}>
        <X className="size-3" aria-hidden />
      </button>
    </span>
  );
}

/* ─────────────────────────── Hub ─────────────────────────── */

function StocktakingHubInner() {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const hydrated = useStocktakingHydrated();
  const allSessions = useStocktakingSessions();
  const warehouses = useWarehouses();
  const sessions = mounted && hydrated ? allSessions : NO_SESSIONS;

  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [createOpen, setCreateOpen] = useState(() => searchParams.get("create") === "1");
  const [importOpen, setImportOpen] = useState(false);
  const from = isoDateString(period.start);
  const to = isoDateString(period.end);

  const initial = useMemo(() => {
    const k = searchParams.get("kind");
    const st = searchParams.get("status");
    return {
      warehouse: searchParams.get("warehouse") ?? "",
      kind: (k === "periodic" || k === "surprise" ? k : "") as "" | StocktakingKind,
      status: (st && (STATUSES as readonly string[]).includes(st) ? st : "") as "" | StocktakingStatus,
      unresolved: searchParams.get("variance") === "unresolved",
    };
  }, [searchParams]);

  const hub = useMemo(() => buildStocktakingHub({ sessions, warehouses, period: { from, to } }), [sessions, warehouses, from, to]);
  const t = hub.totals;
  const whById = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);
  const nameOf = (id: string) => whName(whById.get(id), id, locale);

  function exportSessions() {
    downloadCsvFile(exportStocktakingSessionsCsv(hub.rows.map((r) => r.session), locale, nameOf), `azzam-marine-stocktaking-${todayIsoDate()}.csv`);
    toast.push(tst(locale, "stk.toast.exported"));
  }
  function exportVariance(list: StocktakingSession[]) {
    downloadCsvFile(exportStocktakingVarianceCsv(list, locale, nameOf), `azzam-marine-stocktaking-variance-${todayIsoDate()}.csv`);
    toast.push(tst(locale, "stk.toast.exported"));
  }

  const tiles = [
    {
      id: "sessions",
      icon: ClipboardList,
      tone: "blue" as const,
      label: tsh(locale, "sth.kpi.sessions"),
      value: formatCount(t.sessions, locale),
      footer: `${tsh(locale, "sth.kpi.sessionsFoot")}: ${formatCount(t.open, locale)}`,
    },
    {
      id: "progress",
      icon: ClipboardCheck,
      tone: "purple" as const,
      label: tsh(locale, "sth.kpi.inProgress"),
      value: formatCount(t.inProgress, locale),
      footer: (
        <span className="tabular-nums">
          {tsh(locale, "sth.kpi.inProgressFoot")}:{" "}
          <span dir="ltr">
            {formatCount(t.linesCounted, locale)}/{formatCount(t.linesTotal, locale)}
          </span>
        </span>
      ),
    },
    {
      id: "review",
      icon: Eye,
      tone: t.awaitingApproval > 0 ? ("orange" as const) : ("green" as const),
      label: tsh(locale, "sth.kpi.review"),
      value: formatCount(t.awaitingApproval, locale),
      footer: tsh(locale, "sth.kpi.reviewFoot"),
    },
    {
      id: "applied",
      icon: CheckCircle2,
      tone: "green" as const,
      label: tsh(locale, "sth.kpi.applied"),
      value: formatCount(t.applied, locale),
      footer: `${tsh(locale, "sth.kpi.appliedFoot")}: ${formatCount(t.cancelled, locale)}`,
    },
    {
      id: "variance",
      icon: GitCompareArrows,
      tone: t.unresolvedVarianceLines > 0 ? ("red" as const) : ("green" as const),
      label: tsh(locale, "sth.kpi.variance"),
      value: formatCount(t.varianceLines, locale),
      footer: `${tsh(locale, "sth.kpi.varianceFoot")}: ${formatCount(t.unresolvedVarianceLines, locale)}`,
    },
    {
      id: "qty",
      icon: Scale,
      tone: "purple" as const,
      label: tsh(locale, "sth.kpi.qty"),
      value: formatCount(t.shortageQty + t.surplusQty, locale),
      footer: (
        <span className="tabular-nums" dir="ltr">
          <span className="text-[var(--am-danger-600)]">−{formatCount(t.shortageQty, locale)}</span>
          {" · "}
          <span className="text-[var(--am-blue-700)]">+{formatCount(t.surplusQty, locale)}</span>
        </span>
      ),
    },
  ];

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tst(locale, "stk.title")}
          subtitle={tsh(locale, "sth.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ClipboardCheck className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setImportOpen(true)} aria-label={tst(locale, "stk.import")}>
                <Upload className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tst(locale, "stk.import")}</span>
              </button>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportSessions} disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tst(locale, "stk.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tst(locale, "stk.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tst(locale, "stk.create")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
            {tiles.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <PipelineCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <KindsCard hub={hub} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <WarehouseVarianceCard hub={hub} />
        </div>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-col">
        <RegisterCard
          rows={hub.rows}
          hydrated={mounted && hydrated}
          warehouses={warehouses}
          initial={initial}
          onCreate={() => setCreateOpen(true)}
          onExportVariance={exportVariance}
        />
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tsh(locale, "sth.honesty")}
      </p>

      <StocktakingCreateDialog open={createOpen} onClose={() => setCreateOpen(false)} initialWarehouseId={initial.warehouse} />

      <ModalDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tst(locale, "stk.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={() => setImportOpen(false)}>
              {tst(locale, "stk.close")}
            </button>
          </div>
        }
      >
        <p className="flex items-start gap-2 text-[13px] text-[var(--am-text-secondary)]">
          <ClipboardList className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
          {tst(locale, "stk.importUnavailable")}
        </p>
      </ModalDialog>
    </div>
  );
}

export function StocktakingDirectory() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <StocktakingHubInner />
      </PageFrame>
    </ToastProvider>
  );
}
