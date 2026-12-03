"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Download } from "lucide-react";

import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { to } from "@/i18n/ops";
import { tst } from "@/i18n/stocktaking";
import { useClientActivity } from "@/lib/client-activity-store";
import { formatDateTime } from "@/lib/format";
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
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  StocktakingLine,
  StocktakingLineCountStatus,
  StocktakingStatus,
} from "@/types/stocktaking";

const inputClass =
  "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 py-1.5 text-[13px]";

const selectClass =
  "am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12.5px]";

const PAGE_SIZE = 40;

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

type DetailTab = "count" | "review" | "activity";

function statusLabel(locale: "en" | "ar", status: StocktakingStatus) {
  return tst(locale, `stk.status.${status}`);
}

function lineStatusLabel(
  locale: "en" | "ar",
  status: StocktakingLineCountStatus,
) {
  return tst(locale, `stk.line.${status}`);
}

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
      toast.push(tst(locale, "stk.toast.error"), "error");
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
      const code =
        err instanceof StocktakingError ? err.code : "error";
      toast.push(`${tst(locale, "stk.toast.error")} (${code})`, "error");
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
      const code =
        err instanceof StocktakingError ? err.code : "error";
      toast.push(`${tst(locale, "stk.toast.error")} (${code})`, "error");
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
      const code =
        err instanceof StocktakingError ? err.code : "error";
      toast.push(`${tst(locale, "stk.toast.error")} (${code})`, "error");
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
            ? `${tst(locale, "stk.confirm.apply")} (${wh ? (locale === "ar" ? wh.nameAr : wh.nameEn) : session.warehouseId}; ${summary.shortageLines + summary.surplusLines} lines)`
            : confirm === "cancel"
              ? tst(locale, "stk.confirm.cancel")
              : "";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/stocktaking"
            className="am-focus-ring mb-2 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {tst(locale, "stk.detail.back")}
          </Link>
          <h1 className="am-text-page-title font-mono" dir="ltr">
            {session.number}
          </h1>
          <p className="mt-1 text-[12.5px] text-[var(--am-text-secondary)]">
            {tst(
              locale,
              session.kind === "periodic"
                ? "stk.kind.periodic"
                : "stk.kind.surprise",
            )}
            {" · "}
            <Link
              href={stocktakingSessionWarehouseHref(session)}
              className="am-focus-ring font-semibold text-[var(--am-blue-700)] hover:underline"
            >
              {wh
                ? locale === "ar"
                  ? wh.nameAr
                  : wh.nameEn
                : session.warehouseId}
            </Link>
            {" · "}
            {statusLabel(locale, session.status)}
          </p>
          <p
            className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]"
            dir="ltr"
          >
            {formatDateTime(session.createdAt, locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
            onClick={exportVariance}
          >
            <Download className="size-3.5" aria-hidden />
            {tst(locale, "stk.action.exportVariance")}
          </button>
          {session.status === "draft" ? (
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => {
                try {
                  startStocktakingSession(session.id);
                  toast.push(tst(locale, "stk.toast.counted"));
                } catch (err) {
                  const code =
                    err instanceof StocktakingError ? err.code : "error";
                  toast.push(
                    `${tst(locale, "stk.toast.error")} (${code})`,
                    "error",
                  );
                }
              }}
            >
              {tst(locale, "stk.action.start")}
            </button>
          ) : null}
          {editable ? (
            <>
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
                onClick={() => setConfirm("complete")}
              >
                {tst(locale, "stk.action.completeCount")}
              </button>
              <button
                type="button"
                className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
                onClick={() => setConfirm("submit")}
              >
                {tst(locale, "stk.action.submit")}
              </button>
            </>
          ) : null}
          {session.status === "counting_completed" ? (
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setConfirm("submit")}
            >
              {tst(locale, "stk.action.submit")}
            </button>
          ) : null}
          {session.status === "submitted" ? (
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setConfirm("approve")}
            >
              {tst(locale, "stk.action.approve")}
            </button>
          ) : null}
          {session.status === "approved" || session.status === "failed" ? (
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-navy-900)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setConfirm("apply")}
            >
              {session.status === "failed"
                ? tst(locale, "stk.action.retryApply")
                : tst(locale, "stk.action.apply")}
            </button>
          ) : null}
          {session.status !== "applied" &&
          session.status !== "applying" &&
          session.status !== "cancelled" ? (
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12.5px] font-semibold"
              onClick={() => setConfirm("cancel")}
            >
              {tst(locale, "stk.action.cancel")}
            </button>
          ) : null}
        </div>
      </div>

      <div className="am-kpi-grid">
        {(
          [
            ["stk.summary.total", summary.total],
            ["stk.summary.counted", summary.counted],
            ["stk.summary.uncounted", summary.uncounted],
            ["stk.summary.matching", summary.matching],
            ["stk.summary.shortage", summary.shortageQty],
            ["stk.summary.surplus", summary.surplusQty],
            ["stk.summary.completion", `${summary.completionPct}%`],
            ["stk.summary.posted", summary.postedAdjustments],
          ] as const
        ).map(([key, value]) => (
          <PageSurface key={key} fill={false} className="p-3">
            <p className="text-[11px] font-semibold text-[var(--am-text-secondary)]">
              {tst(locale, key)}
            </p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums" dir="ltr">
              {value}
            </p>
          </PageSurface>
        ))}
      </div>

      {(session.status === "submitted" ||
        session.status === "approved" ||
        session.status === "failed" ||
        session.status === "counting_completed") && (
        <PageSurface
          fill={false}
          className="p-3 text-[12px] text-[var(--am-text-secondary)]"
        >
          {session.status === "submitted" ||
          session.status === "approved" ||
          session.status === "counting_completed"
            ? tst(locale, "stk.approveNote")
            : null}
          {session.status === "approved" || session.status === "failed"
            ? ` ${tst(locale, "stk.applyNote")}`
            : null}
          {session.applyProgress?.lastError ? (
            <span className="ms-1 font-medium text-[var(--am-danger-600)]">
              ({session.applyProgress.lastError})
            </span>
          ) : null}
        </PageSurface>
      )}

      {(session.status === "approved" ||
        session.status === "failed" ||
        session.status === "submitted") && (
        <PageSurface fill={false} className="p-3">
          <h2 className="mb-2 text-[14px] font-semibold">
            {tst(locale, "stk.recon.title")}
          </h2>
          <div className="grid gap-3">
            {session.lines
              .filter(
                (l) =>
                  l.baselineSource === "ledger" &&
                  effectivePhysicalQty(l) != null &&
                  l.variance != null &&
                  l.variance !== 0,
              )
              .slice(0, 12)
              .map((line) => {
                const br = buildLineReconciliationBreakdown(session, line);
                const itemHref = stocktakingLineItemHref(line);
                return (
                  <div
                    key={line.id}
                    className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3 text-[12px]"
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
                    <div
                      className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-5"
                      dir="ltr"
                    >
                      <span>
                        {tst(locale, "stk.recon.snapshot")}: {br.snapshotQty}
                      </span>
                      <span>
                        {tst(locale, "stk.recon.expected")}:{" "}
                        {br.expectedLiveQty ?? "—"}
                      </span>
                      <span>
                        {tst(locale, "stk.recon.physical")}:{" "}
                        {br.physicalQty ?? "—"}
                      </span>
                      <span>
                        {tst(locale, "stk.recon.finalAdj")}:{" "}
                        {br.finalAdjustmentQty == null
                          ? "—"
                          : br.finalAdjustmentQty > 0
                            ? `+${br.finalAdjustmentQty}`
                            : br.finalAdjustmentQty}
                      </span>
                      <span>
                        live: {br.liveQty}
                        {br.recon && !br.recon.ok
                          ? ` · ${tst(locale, "stk.recon.blocked")}`
                          : ""}
                      </span>
                    </div>
                    {br.movementRows.length === 0 ? (
                      <p className="mt-2 text-[var(--am-text-secondary)]">
                        {tst(locale, "stk.recon.empty")}
                      </p>
                    ) : (
                      <ul className="mt-2 grid gap-1 text-[var(--am-text-secondary)]">
                        {br.movementRows.map((row) => (
                          <li key={row.movement.id} dir="ltr">
                            {row.movement.type}{" "}
                            {row.signedQty == null
                              ? "?"
                              : row.signedQty > 0
                                ? `+${row.signedQty}`
                                : row.signedQty}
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
        </PageSurface>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["count", "stk.detail.count"],
            ["review", "stk.detail.review"],
            ["activity", "stk.detail.activity"],
          ] as const
        ).map(([idTab, label]) => (
          <button
            key={idTab}
            type="button"
            className={`am-focus-ring h-9 rounded-[var(--am-radius-md)] px-3 text-[12.5px] font-semibold ${
              tab === idTab
                ? "bg-[var(--am-blue-700)] text-white"
                : "border border-[var(--am-border-default)]"
            }`}
            onClick={() => setTab(idTab)}
          >
            {tst(locale, label)}
          </button>
        ))}
      </div>

      {tab === "activity" ? (
        <PageSurface fill className="min-h-0 overflow-auto p-3">
          <p className="mb-3 text-[11.5px] text-[var(--am-text-secondary)]">
            {tst(locale, "stk.activity.localNote")}
          </p>
          {sessionActivity.length === 0 ? (
            <p className="text-[13px] text-[var(--am-text-secondary)]">
              {tst(locale, "stk.activity.empty")}
            </p>
          ) : (
            <ul className="grid gap-2">
              {sessionActivity.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] p-3"
                >
                  <p className="text-[13px] font-semibold">
                    {locale === "ar" ? ev.summaryAr : ev.summaryEn}
                  </p>
                  <p
                    className="mt-1 text-[11.5px] text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {formatDateTime(ev.createdAt, locale)}
                    {" · "}
                    {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                    {" · "}
                    {locale === "ar" ? ev.actorRoleAr : ev.actorRoleEn}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </PageSurface>
      ) : (
        <PageSurface fill className="min-h-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--am-border-default)] p-3">
            <h2 className="text-[14px] font-semibold">
              {tst(
                locale,
                tab === "review" ? "stk.detail.review" : "stk.detail.count",
              )}
            </h2>
            <select
              className={`${selectClass} ms-auto`}
              value={lineFilter}
              onChange={(e) => {
                setLineFilter(e.target.value as LineFilter);
                setPage(1);
              }}
            >
              {(
                [
                  "all",
                  "uncounted",
                  "counted",
                  "variance",
                  "positive",
                  "negative",
                  "zero",
                  "recount",
                ] as const
              ).map((f) => (
                <option key={f} value={f}>
                  {tst(locale, `stk.filter.lines.${f}`)}
                </option>
              ))}
            </select>
            <input
              className={`${inputClass} max-w-xs`}
              value={lineQuery}
              onChange={(e) => {
                setLineQuery(e.target.value);
                setPage(1);
              }}
              placeholder={tst(locale, "stk.detail.searchLines")}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] text-start text-[12.5px]">
              <thead className="bg-[var(--am-surface-page)] text-[11px] font-semibold text-[var(--am-text-secondary)]">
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
                      className="border-t border-[var(--am-border-default)]"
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
                        className={`px-3 py-2.5 tabular-nums ${
                          line.variance != null && line.variance < 0
                            ? "text-[var(--am-danger-600)]"
                            : line.variance != null && line.variance > 0
                              ? "text-[var(--am-blue-700)]"
                              : ""
                        }`}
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
                      <td className="px-3 py-2.5 text-[11px]">
                        {lineStatusLabel(locale, line.countStatus)}
                        {line.applyStatus !== "pending" ? (
                          <div className="text-[var(--am-text-secondary)]">
                            {line.applyStatus}
                            {line.applyError ? ` (${line.applyError})` : ""}
                          </div>
                        ) : null}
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
                                      : "error";
                                  toast.push(
                                    `${tst(locale, "stk.toast.error")} (${code})`,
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] p-3 text-[12px]">
              <span className="text-[var(--am-text-secondary)]" dir="ltr">
                {(pageSafe - 1) * PAGE_SIZE + 1}–
                {Math.min(pageSafe * PAGE_SIZE, filteredLines.length)} /{" "}
                {filteredLines.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12px] font-semibold disabled:opacity-40"
                  disabled={pageSafe <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="am-focus-ring h-8 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] px-3 text-[12px] font-semibold disabled:opacity-40"
                  disabled={pageSafe >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                >
                  →
                </button>
              </div>
            </div>
          ) : null}
          {tab === "review" ? (
            <p className="border-t border-[var(--am-border-default)] p-3 text-[11.5px] text-[var(--am-text-secondary)]">
              {tst(locale, "stk.detail.estValueNote")}
            </p>
          ) : null}
        </PageSurface>
      )}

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
                    err instanceof StocktakingError ? err.code : "error";
                  toast.push(
                    `${tst(locale, "stk.toast.error")} (${code})`,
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

export function StocktakingSessionView({ id }: { id: string }) {
  return (
    <ToastProvider>
      <SessionInner id={id} />
    </ToastProvider>
  );
}
