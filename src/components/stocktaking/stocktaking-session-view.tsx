"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  Play,
  Send,
  Shuffle,
  Warehouse,
  XCircle,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileCheck2,
  GitCompareArrows,
  ListChecks,
  Package,
  Scale,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to } from "@/i18n/ops";
import { tst } from "@/i18n/stocktaking";
import { tsh } from "@/i18n/stocktaking-hub";
import { cn } from "@/lib/cn";
import { useClientActivity } from "@/lib/client-activity-store";
import { formatCount, formatDateTime } from "@/lib/format";
import { getItemById } from "@/lib/items-store";
import { exportStocktakingVarianceCsv } from "@/lib/stocktaking-csv";
import {
  buildLineReconciliationBreakdown,
  stockMovementsHref,
  stocktakingLineItemHref,
  stocktakingSessionWarehouseHref,
} from "@/lib/stocktaking-integration";
import {
  effectivePhysicalQty,
  estimatedVarianceValueUsd,
  variancePercentage,
} from "@/lib/stocktaking-reconcile";
import {
  acceptStocktakingLineCount,
  applyStocktakingSession,
  approveStocktakingSession,
  cancelStocktakingSession,
  completeStocktakingCounting,
  completeStocktakingRecount,
  getStocktakingSession,
  requestStocktakingRecount,
  setStocktakingLineCount,
  startStocktakingSession,
  StocktakingError,
  submitStocktakingSession,
  summarizeStocktaking,
  useStocktakingHydrated,
  useStocktakingSessions,
} from "@/lib/stocktaking-store";
import {
  stocktakingApplyLabel,
  stocktakingApplyTone,
  stocktakingErrorMessage,
  stocktakingLineCountTone,
  stocktakingMovementTypeLabel,
  stocktakingStatusLabel,
} from "@/lib/stocktaking-ui";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StocktakingLine } from "@/types/stocktaking";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 py-1.5 text-[13px]";

const selectClass =
  "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12.5px]";


const DETAIL_TABS = [
  { id: "count", label: "stk.detail.count", Icon: ListChecks },
  { id: "review", label: "stk.detail.review", Icon: GitCompareArrows },
  { id: "activity", label: "stk.detail.activity", Icon: Activity },
] as const;

const PAGE_SIZE = 40;

function TabEmptyState({
  Icon,
  title,
  hint,
}: {
  Icon: LucideIcon;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex min-h-[12rem] flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="inline-flex size-10 items-center justify-center rounded-[var(--am-radius-lg)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
        <Icon className="size-4 stroke-[1.75]" aria-hidden />
      </span>
      <p className="text-[13px] font-medium text-[var(--am-text-primary)]">
        {title}
      </p>
      {hint ? (
        <p className="max-w-sm text-[11.5px] text-[var(--am-text-secondary)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type ConfirmKind =
  | "submit"
  | "approve"
  | "apply"
  | "cancel"
  | "complete"
  | null;

type LineFilter =
  | "all"
  | "uncounted"
  | "counted"
  | "variance"
  | "positive"
  | "negative"
  | "zero"
  | "recount";

const LINE_FILTER_VALUES: readonly LineFilter[] = [
  "all",
  "uncounted",
  "counted",
  "variance",
  "positive",
  "negative",
  "zero",
  "recount",
];

type DetailTab = "count" | "review" | "activity";

function matchesLineFilter(line: StocktakingLine, filter: LineFilter): boolean {
  const physical = effectivePhysicalQty(line);
  switch (filter) {
    case "all":
      return true;
    case "uncounted":
      return physical == null;
    case "counted":
      return physical != null;
    case "variance":
      return line.variance != null && line.variance !== 0;
    case "positive":
      return line.variance != null && line.variance > 0;
    case "negative":
      return line.variance != null && line.variance < 0;
    case "zero":
      return line.variance === 0;
    case "recount":
      return line.countStatus === "recount_required";
    default:
      return true;
  }
}

function SessionInner({ id }: { id: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const hydrated = useStocktakingHydrated();
  useStocktakingSessions();
  const warehouses = useWarehouses();
  const activity = useClientActivity();
  const session = getStocktakingSession(id);

  const [tab, setTab] = useState<DetailTab>("count");
  const [lineQuery, setLineQuery] = useState("");
  const [lineFilter, setLineFilter] = useState<LineFilter>("all");
  const [page, setPage] = useState(1);
  const [draftQty, setDraftQty] = useState<Record<string, string>>({});
  const [recountDraft, setRecountDraft] = useState<Record<string, string>>({});
  const [recountReason, setRecountReason] = useState("");
  const [recountTarget, setRecountTarget] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmKind>(null);
  const [busy, setBusy] = useState(false);

  const wh = session
    ? warehouses.find((w) => w.id === session.warehouseId)
    : undefined;

  const summary = session ? summarizeStocktaking(session) : null;

  const lineFilterOptions = useMemo(
    () =>
      LINE_FILTER_VALUES.map((f) => ({
        id: f,
        label: tst(locale, `stk.filter.lines.${f}`),
      })),
    [locale],
  );

  const sessionActivity = !session
    ? []
    : activity.filter(
        (e) => e.entityType === "stocktaking" && e.entityId === session.id,
      );

  const q = lineQuery.trim().toLowerCase();
  const filteredLines = !session
    ? []
    : session.lines.filter((l) => {
        if (!matchesLineFilter(l, lineFilter)) return false;
        if (!q) return true;
        return (
          l.itemCode.toLowerCase().includes(q) ||
          l.nameEn.toLowerCase().includes(q) ||
          l.nameAr.includes(lineQuery.trim()) ||
          l.partNumber.toLowerCase().includes(q) ||
          l.oemNumber.toLowerCase().includes(q)
        );
      });

  const pageCount = Math.max(1, Math.ceil(filteredLines.length / PAGE_SIZE));
  const pageSafe = Math.min(page, pageCount);
  const pagedLines = filteredLines.slice(
    (pageSafe - 1) * PAGE_SIZE,
    pageSafe * PAGE_SIZE,
  );

  const editable =
    session?.status === "draft" || session?.status === "in_progress";
  const reviewable =
    session?.status === "submitted" ||
    session?.status === "counting_completed";

  function qtyValue(lineId: string, physicalQty: number | null) {
    if (draftQty[lineId] !== undefined) return draftQty[lineId]!;
    return physicalQty == null ? "" : String(physicalQty);
  }

  function saveCount(lineId: string) {
    if (!session) return;
    const raw = draftQty[lineId];
    if (raw === undefined) return;
    if (raw.trim() === "") {
      toast.push(stocktakingErrorMessage(locale, "invalid-qty"), "error");
      return;
    }
    const n = Number(raw);
    try {
      setStocktakingLineCount(session.id, lineId, n);
      toast.push(tst(locale, "stk.toast.counted"));
      setDraftQty((d) => {
        const next = { ...d };
        delete next[lineId];
        return next;
      });
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      toast.push(stocktakingErrorMessage(locale, code), "error");
    }
  }

  function saveRecount(lineId: string) {
    if (!session) return;
    const raw = recountDraft[lineId];
    if (raw === undefined || raw.trim() === "") return;
    const n = Number(raw);
    try {
      completeStocktakingRecount(session.id, lineId, n);
      toast.push(tst(locale, "stk.toast.recount"));
      setRecountDraft((d) => {
        const next = { ...d };
        delete next[lineId];
        return next;
      });
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      toast.push(stocktakingErrorMessage(locale, code), "error");
    }
  }

  function runAction(kind: Exclude<ConfirmKind, null>) {
    if (!session) return;
    setBusy(true);
    try {
      if (kind === "complete") completeStocktakingCounting(session.id);
      else if (kind === "submit") submitStocktakingSession(session.id);
      else if (kind === "approve") approveStocktakingSession(session.id);
      else if (kind === "apply") applyStocktakingSession(session.id);
      else if (kind === "cancel") cancelStocktakingSession(session.id);
      const toastKey =
        kind === "complete"
          ? "stk.toast.completed"
          : kind === "submit"
            ? "stk.toast.submitted"
            : kind === "approve"
              ? "stk.toast.approved"
              : kind === "apply"
                ? "stk.toast.applied"
                : "stk.toast.cancelled";
      toast.push(tst(locale, toastKey));
      setConfirm(null);
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      toast.push(stocktakingErrorMessage(locale, code), "error");
    } finally {
      setBusy(false);
    }
  }

  function exportVariance() {
    if (!session) return;
    const csv = exportStocktakingVarianceCsv([session], locale, (wid) => {
      const w = warehouses.find((x) => x.id === wid);
      if (!w) return wid;
      return locale === "ar" ? w.nameAr : w.nameEn;
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-stocktaking-variance-${session.number}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tst(locale, "stk.toast.exported"));
  }

  if (!hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tst(locale, "stk.loading")}
        </p>
      </PageFrame>
    );
  }

  if (!session || !summary) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tst(locale, "stk.detail.notFound")}
        </p>
        <Link
          href="/stocktaking"
          className="am-focus-ring inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-[var(--am-blue-700)]"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {tst(locale, "stk.detail.back")}
        </Link>
      </PageFrame>
    );
  }

  const confirmCopy =
    confirm === "complete"
      ? tst(locale, "stk.confirm.complete")
      : confirm === "submit"
        ? tst(locale, "stk.confirm.submit")
        : confirm === "approve"
          ? tst(locale, "stk.confirm.approve")
          : confirm === "apply"
            ? `${tst(locale, "stk.confirm.apply")} — ${wh ? (locale === "ar" ? wh.nameAr : wh.nameEn) : session.warehouseId} · ${summary.shortageLines + summary.surplusLines} ${tst(locale, "stk.recon.lines")}`
            : confirm === "cancel"
              ? tst(locale, "stk.confirm.cancel")
              : "";

  const warehouseLabel = wh
    ? locale === "ar"
      ? wh.nameAr
      : wh.nameEn
    : session.warehouseId;

  const startSession = () => {
    try {
      startStocktakingSession(session.id);
      toast.push(tst(locale, "stk.toast.started"));
    } catch (err) {
      const code = err instanceof StocktakingError ? err.code : undefined;
      toast.push(stocktakingErrorMessage(locale, code), "error");
    }
  };

  const kpiTiles = [
    {
      id: "lines",
      icon: Package,
      tone: "blue" as const,
      label: tsh(locale, "sth.d.kpi.lines"),
      value: formatCount(summary.total, locale),
      footer: `${tsh(locale, "sth.d.kpi.linesFoot")}: ${formatCount(summary.unavailable, locale)}`,
    },
    {
      id: "counted",
      icon: ClipboardCheck,
      tone: summary.uncounted > 0 ? ("orange" as const) : ("green" as const),
      label: tsh(locale, "sth.d.kpi.counted"),
      value: formatCount(summary.counted, locale),
      footer: `${tsh(locale, "sth.d.kpi.countedFoot")}: ${formatCount(summary.uncounted, locale)}`,
    },
    {
      id: "matching",
      icon: CheckCircle2,
      tone: "green" as const,
      label: tsh(locale, "sth.d.kpi.matching"),
      value: formatCount(summary.matching, locale),
      footer: `${tsh(locale, "sth.d.kpi.matchingFoot")}: ${formatCount(summary.recountRequired, locale)}`,
    },
    {
      id: "shortage",
      icon: TrendingDown,
      tone: summary.shortageQty > 0 ? ("red" as const) : ("green" as const),
      label: tsh(locale, "sth.d.kpi.shortage"),
      value: formatCount(summary.shortageQty, locale),
      footer: `${tsh(locale, "sth.d.kpi.shortageFoot")}: ${formatCount(summary.shortageLines, locale)}`,
    },
    {
      id: "surplus",
      icon: TrendingUp,
      tone: "blue" as const,
      label: tsh(locale, "sth.d.kpi.surplus"),
      value: formatCount(summary.surplusQty, locale),
      footer: `${tsh(locale, "sth.d.kpi.surplusFoot")}: ${formatCount(summary.surplusLines, locale)}`,
    },
    {
      id: "posted",
      icon: FileCheck2,
      tone: "purple" as const,
      label: tsh(locale, "sth.d.kpi.posted"),
      value: formatCount(summary.postedAdjustments, locale),
      footer: (
        <span className="flex items-center gap-2">
          <span>{tsh(locale, "sth.d.kpi.postedFoot")}</span>
          <span className="h-1.5 w-14 overflow-hidden rounded-full bg-[var(--am-surface-page)]" aria-hidden>
            <span
              className="block h-full rounded-full bg-[var(--am-blue-700)]"
              style={{ width: `${Math.min(100, Math.max(0, summary.completionPct))}%` }}
            />
          </span>
          <span className="tabular-nums" dir="ltr">
            {summary.completionPct}%
          </span>
        </span>
      ),
    },
  ];

  const KindIcon = session.kind === "periodic" ? CalendarClock : Shuffle;

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />
        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/stocktaking"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tst(locale, "stk.detail.back")}
              </Link>
            }
            title={
              <span className="font-mono tracking-tight" dir="ltr">
                {session.number}
              </span>
            }
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  {stocktakingStatusLabel(locale, session.status)}
                </span>
                <span className="inline-flex items-center gap-1 text-white/85">
                  <KindIcon className="size-3.5" aria-hidden />
                  {tst(locale, session.kind === "periodic" ? "stk.kind.periodic" : "stk.kind.surprise")}
                </span>
                <Link
                  href={stocktakingSessionWarehouseHref(session)}
                  className="am-focus-ring inline-flex items-center gap-1 rounded font-semibold text-white hover:underline"
                >
                  <Warehouse className="size-3.5" aria-hidden />
                  {warehouseLabel}
                </Link>
                <span className="text-white/75">
                  {tsh(locale, "sth.d.created")} {formatDateTime(session.createdAt, locale)}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
                <ClipboardList className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportVariance} aria-label={tst(locale, "stk.action.exportVariance")}>
                  <Download className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{tst(locale, "stk.action.exportVariance")}</span>
                </button>
                {session.status !== "applied" && session.status !== "applying" && session.status !== "cancelled" ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("cancel")}>
                    <XCircle className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">{tst(locale, "stk.action.cancel")}</span>
                  </button>
                ) : null}
                {session.status === "draft" ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={startSession}>
                    <Play className="size-3.5" aria-hidden />
                    {tst(locale, "stk.action.start")}
                  </button>
                ) : null}
                {editable ? (
                  <>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setConfirm("complete")}>
                      <ClipboardCheck className="size-3.5" aria-hidden />
                      {tst(locale, "stk.action.completeCount")}
                    </button>
                    <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("submit")}>
                      <Send className="size-3.5" aria-hidden />
                      {tst(locale, "stk.action.submit")}
                    </button>
                  </>
                ) : null}
                {session.status === "counting_completed" ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("submit")}>
                    <Send className="size-3.5" aria-hidden />
                    {tst(locale, "stk.action.submit")}
                  </button>
                ) : null}
                {session.status === "submitted" ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("approve")}>
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    {tst(locale, "stk.action.approve")}
                  </button>
                ) : null}
                {session.status === "approved" || session.status === "failed" ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setConfirm("apply")}>
                    <Scale className="size-3.5" aria-hidden />
                    {session.status === "failed" ? tst(locale, "stk.action.retryApply") : tst(locale, "stk.action.apply")}
                  </button>
                ) : null}
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpiTiles.map(({ id, ...tile }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        className="sr-only"
        role="progressbar"
        aria-valuenow={summary.completionPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={tst(locale, "stk.summary.completion")}
      />

      {(session.status === "approved" || session.status === "failed") &&
      session.applyProgress?.lastError ? (
        <p className="rounded-[var(--am-radius-md)] border border-[color-mix(in_srgb,var(--am-danger-600)_28%,transparent)] bg-[color-mix(in_srgb,var(--am-danger-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-danger-600)]">
          {stocktakingErrorMessage(locale, session.applyProgress.lastError)}
        </p>
      ) : null}

      <PageSurface fill={false} className="flex min-w-0 flex-col overflow-hidden">
        <div
          role="tablist"
          aria-label={tst(locale, "stk.aria.tabs")}
          className="flex shrink-0 gap-0.5 overflow-x-auto border-b border-[var(--am-border-default)] px-2"
        >
          {DETAIL_TABS.map((t) => {
            const Icon = t.Icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-[12.5px] font-semibold",
                  active
                    ? "border-[var(--am-blue-700)] text-[var(--am-blue-700)]"
                    : "border-transparent text-[var(--am-text-secondary)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t.id)}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {tst(locale, t.label)}
              </button>
            );
          })}
        </div>

        {tab === "activity" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-4">
            {sessionActivity.length === 0 ? (
              <TabEmptyState
                Icon={Activity}
                title={tst(locale, "stk.activity.empty")}
                hint={tst(locale, "stk.activity.localNote")}
              />
            ) : (
              <ul className="divide-y divide-[var(--am-border-default)] rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)]">
                {sessionActivity.map((ev) => (
                  <li key={ev.id} className="px-3 py-3 sm:px-4">
                    <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">
                      {locale === "ar" ? ev.summaryAr : ev.summaryEn}
                    </p>
                    <p className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]">
                      <span dir="ltr">
                        {formatDateTime(ev.createdAt, locale)}
                      </span>
                      {" · "}
                      {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                      {" · "}
                      {locale === "ar" ? ev.actorRoleAr : ev.actorRoleEn}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_40%,var(--am-surface-raised))] px-3 py-2.5 sm:px-4">
              <h2 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
                {tst(
                  locale,
                  tab === "review" ? "stk.detail.review" : "stk.detail.count",
                )}
              </h2>
              <span
                className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--am-blue-700)]"
                dir="ltr"
              >
                {formatCount(filteredLines.length, locale)}
              </span>
              <SearchableEntitySelect
                className={`${selectClass} ms-auto min-w-[11rem]`}
                label={tst(locale, "stk.aria.lineFilter")}
                value={lineFilter}
                onChange={(id) => {
                  setLineFilter(id as LineFilter);
                  setPage(1);
                }}
                options={lineFilterOptions}
                searchPlaceholder={tst(locale, "stk.search")}
              />
              <label className="relative min-w-0 max-w-xs flex-1 sm:flex-none">
                <Search
                  className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
                  aria-hidden
                />
                <input
                  className={`${inputClass} ps-8`}
                  value={lineQuery}
                  onChange={(e) => {
                    setLineQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={tst(locale, "stk.detail.searchLines")}
                  aria-label={tst(locale, "stk.detail.searchLines")}
                />
              </label>
            </div>
            {tab === "review" ? (
              <ReconciliationPanel sessionId={session.id} locale={locale} />
            ) : null}
            {pagedLines.length === 0 ? (
              <TabEmptyState
                Icon={
                  lineQuery.trim() || lineFilter !== "all"
                    ? Search
                    : tab === "review"
                      ? GitCompareArrows
                      : ListChecks
                }
                title={tst(locale, "stk.empty.lines")}
              />
            ) : (
              <>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="am-table w-full min-w-[64rem] text-start text-[12.5px]">
                <thead className="am-table-head sticky top-0 z-[1]">
                  <tr>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.item")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.detail.unit")}</th>
                    <th className="px-3 py-2.5">
                      {tst(locale, "stk.detail.systemQty")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tst(locale, "stk.detail.physicalQty")}
                    </th>
                    {tab === "review" ? (
                      <>
                        <th className="px-3 py-2.5">
                          {tst(locale, "stk.detail.original")}
                        </th>
                        <th className="px-3 py-2.5">
                          {tst(locale, "stk.detail.recount")}
                        </th>
                      </>
                    ) : null}
                    <th className="px-3 py-2.5">
                      {tst(locale, "stk.detail.variance")}
                    </th>
                    <th className="px-3 py-2.5">
                      {tst(locale, "stk.detail.variancePct")}
                    </th>
                    {tab === "review" ? (
                      <th className="px-3 py-2.5">
                        {tst(locale, "stk.detail.estValue")}
                      </th>
                    ) : null}
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.status")}</th>
                    <th className="px-3 py-2.5"> </th>
                  </tr>
                </thead>
                <tbody>
                  {pagedLines.map((line) => {
                    const name = locale === "ar" ? line.nameAr : line.nameEn;
                    const physical = effectivePhysicalQty(line);
                    const pct = variancePercentage(physical, line.systemQty);
                    const item = getItemById(line.itemId);
                    const est = estimatedVarianceValueUsd(
                      line.variance,
                      item?.costUsd,
                    );
                    const canEditCount =
                      editable &&
                      line.baselineSource === "ledger" &&
                      line.countStatus !== "recount_required";
                    const canRecountEntry =
                      editable && line.countStatus === "recount_required";

                    return (
                      <tr
                        key={line.id}
                        className="am-table-row-hover border-t border-[var(--am-border-default)]"
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-semibold" dir="ltr">
                            {(() => {
                              const href = stocktakingLineItemHref(line);
                              return href ? (
                                <Link
                                  href={href}
                                  className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                                >
                                  {line.itemCode}
                                </Link>
                              ) : (
                                line.itemCode
                              );
                            })()}
                          </div>
                          <div className="text-[12px] text-[var(--am-text-secondary)]">
                            {name}
                          </div>
                          {(line.partNumber || line.oemNumber) && (
                            <div
                              className="text-[11px] text-[var(--am-text-secondary)]"
                              dir="ltr"
                            >
                              {line.partNumber}
                              {line.partNumber && line.oemNumber ? " · " : ""}
                              {line.oemNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5" dir="ltr">
                          {line.unitOfMeasure || "—"}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                          {line.systemQty == null ? "—" : line.systemQty}
                        </td>
                        <td className="px-3 py-2.5">
                          {canEditCount ? (
                            <input
                              className={inputClass}
                              dir="ltr"
                              inputMode="decimal"
                              aria-label={tst(locale, "stk.aria.physicalQty")}
                              value={qtyValue(line.id, line.physicalQty)}
                              onChange={(e) =>
                                setDraftQty((d) => ({
                                  ...d,
                                  [line.id]: e.target.value,
                                }))
                              }
                              onBlur={() => {
                                if (draftQty[line.id] !== undefined) {
                                  saveCount(line.id);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveCount(line.id);
                                }
                              }}
                            />
                          ) : canRecountEntry ? (
                            <div className="flex gap-1">
                              <input
                                className={inputClass}
                                dir="ltr"
                                inputMode="decimal"
                                aria-label={tst(locale, "stk.detail.recount")}
                                value={
                                  recountDraft[line.id] ??
                                  (line.recountQty == null
                                    ? ""
                                    : String(line.recountQty))
                                }
                                onChange={(e) =>
                                  setRecountDraft((d) => ({
                                    ...d,
                                    [line.id]: e.target.value,
                                  }))
                                }
                                placeholder={tst(locale, "stk.detail.recount")}
                              />
                              <button
                                type="button"
                                className="am-focus-ring shrink-0 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-2 text-[11px] font-semibold text-white"
                                onClick={() => saveRecount(line.id)}
                              >
                                {tst(locale, "stk.action.saveRecount")}
                              </button>
                            </div>
                          ) : (
                            <span className="tabular-nums" dir="ltr">
                              {physical == null ? "—" : physical}
                            </span>
                          )}
                        </td>
                        {tab === "review" ? (
                          <>
                            <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                              {line.originalPhysicalQty == null
                                ? "—"
                                : line.originalPhysicalQty}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                              {line.recountQty == null ? "—" : line.recountQty}
                            </td>
                          </>
                        ) : null}
                        <td
                          className={cn(
                            "px-3 py-2.5 tabular-nums",
                            line.variance != null && line.variance < 0
                              ? "text-[var(--am-danger-600)]"
                              : line.variance != null && line.variance > 0
                                ? "text-[var(--am-blue-700)]"
                                : "",
                          )}
                          dir="ltr"
                        >
                          {line.variance == null
                            ? "—"
                            : line.variance > 0
                              ? `+${line.variance}`
                              : line.variance}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                          {pct == null ? "—" : `${pct.toFixed(1)}%`}
                        </td>
                        {tab === "review" ? (
                          <td className="px-3 py-2.5 tabular-nums" dir="ltr">
                            {est == null ? "—" : est.toFixed(2)}
                          </td>
                        ) : null}
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge
                              label={tst(locale, `stk.line.${line.countStatus}`)}
                              tone={stocktakingLineCountTone(line.countStatus)}
                            />
                            {line.applyStatus !== "pending" ? (
                              <StatusBadge
                                label={stocktakingApplyLabel(
                                  locale,
                                  line.applyStatus,
                                )}
                                tone={stocktakingApplyTone(line.applyStatus)}
                              />
                            ) : null}
                            {line.applyError ? (
                              <span className="text-[11px] text-[var(--am-danger-600)]">
                                {stocktakingErrorMessage(locale, line.applyError)}
                              </span>
                            ) : null}
                            {line.applyMovementId ? (
                              <Link
                                href={stockMovementsHref({
                                  highlight: line.applyMovementId,
                                })}
                                className="am-focus-ring text-[11px] font-semibold text-[var(--am-blue-700)] hover:underline"
                              >
                                {tst(locale, "stk.link.movement")}
                              </Link>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {reviewable &&
                          line.baselineSource === "ledger" &&
                          line.countStatus !== "recount_required" ? (
                            <div className="flex flex-wrap gap-1">
                              <button
                                type="button"
                                className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2 py-1 text-[11px] font-semibold"
                                onClick={() => {
                                  setRecountTarget(line.id);
                                  setRecountReason("");
                                }}
                              >
                                {tst(locale, "stk.action.recount")}
                              </button>
                              <button
                                type="button"
                                className="am-focus-ring rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-2 py-1 text-[11px] font-semibold"
                                onClick={() => {
                                  try {
                                    acceptStocktakingLineCount(
                                      session.id,
                                      line.id,
                                    );
                                    toast.push(tst(locale, "stk.toast.approved"));
                                  } catch (err) {
                                    const code =
                                      err instanceof StocktakingError
                                        ? err.code
                                        : undefined;
                                    toast.push(
                                      stocktakingErrorMessage(locale, code),
                                      "error",
                                    );
                                  }
                                }}
                              >
                                {tst(locale, "stk.action.acceptLine")}
                              </button>
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredLines.length > PAGE_SIZE ? (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] p-3 text-[12px]">
                <span className="text-[var(--am-text-secondary)]" dir="ltr">
                  {(pageSafe - 1) * PAGE_SIZE + 1}–
                  {Math.min(pageSafe * PAGE_SIZE, filteredLines.length)}
                  {" / "}
                  {filteredLines.length}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12px] font-semibold disabled:opacity-40"
                    disabled={pageSafe <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label={tst(locale, "stk.page.prev")}
                  >
                    {tst(locale, "stk.page.prev")}
                  </button>
                  <button
                    type="button"
                    className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12px] font-semibold disabled:opacity-40"
                    disabled={pageSafe >= pageCount}
                    onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                    aria-label={tst(locale, "stk.page.next")}
                  >
                    {tst(locale, "stk.page.next")}
                  </button>
                </div>
              </div>
            ) : null}
            {tab === "review" ? (
              <p className="shrink-0 border-t border-[var(--am-border-default)] p-3 text-[11.5px] text-[var(--am-text-secondary)]">
                {tst(locale, "stk.detail.estValueNote")}
              </p>
            ) : null}
              </>
            )}
          </div>
        )}
      </PageSurface>

      <ModalDialog
        open={confirm != null}
        onClose={() => (busy ? undefined : setConfirm(null))}
        title={
          confirm === "apply"
            ? tst(locale, "stk.action.apply")
            : confirm === "approve"
              ? tst(locale, "stk.action.approve")
              : confirm === "submit"
                ? tst(locale, "stk.action.submit")
                : confirm === "complete"
                  ? tst(locale, "stk.action.completeCount")
                  : tst(locale, "stk.action.cancel")
        }
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
              disabled={busy}
              onClick={() => setConfirm(null)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              disabled={busy || !confirm}
              onClick={() => confirm && runAction(confirm)}
            >
              {tst(locale, "stk.confirm.ok")}
            </button>
          </div>
        }
      >
        <p className="text-[13px]">{confirmCopy}</p>
      </ModalDialog>

      <ModalDialog
        open={recountTarget != null}
        onClose={() => setRecountTarget(null)}
        title={tst(locale, "stk.action.recount")}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
              onClick={() => setRecountTarget(null)}
            >
              {to(locale, "ops.cancel")}
            </button>
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white disabled:opacity-50"
              disabled={!recountReason.trim() || !recountTarget}
              onClick={() => {
                if (!session || !recountTarget) return;
                try {
                  requestStocktakingRecount(
                    session.id,
                    recountTarget,
                    recountReason,
                  );
                  toast.push(tst(locale, "stk.toast.recount"));
                  setRecountTarget(null);
                  setTab("count");
                } catch (err) {
                  const code =
                    err instanceof StocktakingError ? err.code : undefined;
                  toast.push(
                    stocktakingErrorMessage(locale, code),
                    "error",
                  );
                }
              }}
            >
              {tst(locale, "stk.confirm.ok")}
            </button>
          </div>
        }
      >
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-[var(--am-text-secondary)]">
            {tst(locale, "stk.recount.reason")}
          </span>
          <textarea
            className={inputClass}
            rows={3}
            value={recountReason}
            onChange={(e) => setRecountReason(e.target.value)}
          />
        </label>
      </ModalDialog>
    </PageFrame>
  );
}

function ReconciliationPanel({
  sessionId,
  locale,
}: {
  sessionId: string;
  locale: "en" | "ar";
}) {
  const session = getStocktakingSession(sessionId);
  if (!session) return null;

  const varianceLines = session.lines.filter(
    (l) =>
      l.baselineSource === "ledger" &&
      effectivePhysicalQty(l) != null &&
      l.variance != null &&
      l.variance !== 0,
  );

  if (varianceLines.length === 0) {
    return (
      <div className="shrink-0 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_55%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex size-7 items-center justify-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <Scale className="size-3.5 stroke-[1.75]" aria-hidden />
          </span>
          <h3 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
            {tst(locale, "stk.recon.title")}
          </h3>
          <span
            className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--am-blue-700)]"
            dir="ltr"
          >
            0
          </span>
        </div>
        <p className="mt-2 text-[12px] text-[var(--am-text-secondary)]">
          {tst(locale, "stk.recon.none")}
        </p>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_55%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <span className="inline-flex size-7 items-center justify-center rounded-[var(--am-radius-md)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <Scale className="size-3.5 stroke-[1.75]" aria-hidden />
        </span>
        <h3 className="text-[13px] font-semibold text-[var(--am-text-primary)]">
          {tst(locale, "stk.recon.title")}
        </h3>
        <span
          className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--am-blue-700)]"
          dir="ltr"
        >
          {formatCount(varianceLines.length, locale)}
        </span>
      </div>
      <div className="grid gap-2">
        {varianceLines.slice(0, 12).map((line) => {
          const br = buildLineReconciliationBreakdown(session, line);
          const itemHref = stocktakingLineItemHref(line);
          const name = locale === "ar" ? line.nameAr : line.nameEn;
          return (
            <div
              key={line.id}
              className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 text-[12px] shadow-[var(--am-shadow-card)]"
            >
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                {itemHref ? (
                  <Link
                    href={itemHref}
                    className="am-focus-ring font-mono text-[var(--am-blue-700)] hover:underline"
                    dir="ltr"
                  >
                    {line.itemCode}
                  </Link>
                ) : (
                  <span className="font-mono" dir="ltr">
                    {line.itemCode}
                  </span>
                )}
                <span className="font-normal text-[var(--am-text-secondary)]">
                  {name}
                </span>
                {line.applyMovementId ? (
                  <Link
                    href={stockMovementsHref({
                      highlight: line.applyMovementId,
                    })}
                    className="am-focus-ring text-[11px] font-semibold text-[var(--am-blue-700)] hover:underline"
                  >
                    {tst(locale, "stk.link.movement")}
                  </Link>
                ) : null}
                {br.recon && !br.recon.ok ? (
                  <StatusBadge
                    label={tst(locale, "stk.recon.blocked")}
                    tone="low"
                  />
                ) : null}
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
                {(
                  [
                    ["stk.recon.snapshot", br.snapshotQty] as const,
                    ["stk.recon.expected", br.expectedLiveQty] as const,
                    ["stk.recon.live", br.liveQty] as const,
                    ["stk.recon.physical", br.physicalQty] as const,
                  ] as const
                ).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-[var(--am-radius-sm)] bg-[color-mix(in_srgb,var(--am-surface-page)_70%,transparent)] px-2 py-1.5"
                  >
                    <p className="text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                      {tst(locale, key)}
                    </p>
                    <p className="mt-0.5 tabular-nums font-semibold" dir="ltr">
                      {value ?? "—"}
                    </p>
                  </div>
                ))}
                <div className="rounded-[var(--am-radius-sm)] bg-[color-mix(in_srgb,var(--am-surface-page)_70%,transparent)] px-2 py-1.5">
                  <p className="text-[10.5px] font-semibold text-[var(--am-text-secondary)]">
                    {tst(locale, "stk.recon.finalAdj")}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 tabular-nums font-semibold",
                      br.finalAdjustmentQty != null &&
                        br.finalAdjustmentQty < 0
                        ? "text-[var(--am-danger-600)]"
                        : br.finalAdjustmentQty != null &&
                            br.finalAdjustmentQty > 0
                          ? "text-[var(--am-blue-700)]"
                          : "",
                    )}
                    dir="ltr"
                  >
                    {br.finalAdjustmentQty == null
                      ? "—"
                      : br.finalAdjustmentQty > 0
                        ? `+${br.finalAdjustmentQty}`
                        : br.finalAdjustmentQty}
                  </p>
                </div>
              </div>
              {br.movementRows.length === 0 ? (
                <p className="mt-2 text-[11.5px] text-[var(--am-text-secondary)]">
                  {tst(locale, "stk.recon.empty")}
                </p>
              ) : (
                <ul className="mt-2 grid gap-1 text-[11.5px] text-[var(--am-text-secondary)]">
                  {br.movementRows.map((row) => (
                    <li key={row.movement.id}>
                      <span>
                        {stocktakingMovementTypeLabel(
                          locale,
                          row.movement.type,
                        )}
                      </span>{" "}
                      <span className="tabular-nums font-semibold" dir="ltr">
                        {row.signedQty == null
                          ? "?"
                          : row.signedQty > 0
                            ? `+${row.signedQty}`
                            : row.signedQty}
                      </span>
                      {row.document?.href ? (
                        <>
                          {" · "}
                          <Link
                            href={row.document.href}
                            className="am-focus-ring text-[var(--am-blue-700)] hover:underline"
                          >
                            {locale === "ar"
                              ? row.document.labelAr
                              : row.document.labelEn}
                          </Link>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StocktakingSessionView({ id }: { id: string }) {
  return (
    <ToastProvider>
      <SessionInner id={id} />
    </ToastProvider>
  );
}
