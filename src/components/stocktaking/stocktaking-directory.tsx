"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  Plus,
  Search,
  Upload,
} from "lucide-react";

import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { OpsKpiStrip } from "@/components/inventory/ops-kpi-strip";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { StocktakingCreateDialog } from "@/components/stocktaking/stocktaking-create-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import {
  RecordCardLink,
  RecordTableRow,
  StretchedRecordLink,
} from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tst } from "@/i18n/stocktaking";
import { cn } from "@/lib/cn";
import type { DateRangeValue } from "@/lib/date-range";
import { isoDateInRange } from "@/lib/date-range";
import { formatCount, formatDateTime } from "@/lib/format";
import { stocktakingDetailsHref } from "@/lib/record-routes";
import {
  exportStocktakingSessionsCsv,
  exportStocktakingVarianceCsv,
} from "@/lib/stocktaking-csv";
import { buildStocktakingOpsKpis } from "@/lib/stocktaking-integration";
import {
  summarizeStocktaking,
  useStocktakingHydrated,
  useStocktakingSessions,
} from "@/lib/stocktaking-store";
import {
  stocktakingStatusLabel,
  stocktakingStatusTone,
} from "@/lib/stocktaking-ui";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { StocktakingKind, StocktakingStatus } from "@/types/stocktaking";

const selectClass =
  "am-focus-ring h-9 min-w-0 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 text-[12.5px] font-medium";

const STATUS_OPTIONS: StocktakingStatus[] = [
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

function StocktakingDirectoryInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const searchParams = useSearchParams();
  const sessions = useStocktakingSessions();
  const hydrated = useStocktakingHydrated();
  const warehouses = useWarehouses();
  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const [query, setQuery] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState(
    () => searchParams.get("warehouse") ?? "",
  );
  const [kindFilter, setKindFilter] = useState<"" | StocktakingKind>(() => {
    const k = searchParams.get("kind");
    return k === "periodic" || k === "surprise" ? k : "";
  });
  const [statusFilter, setStatusFilter] = useState<"" | StocktakingStatus>(
    () => {
      const s = searchParams.get("status");
      return s &&
        (
          STATUS_OPTIONS as readonly string[]
        ).includes(s)
        ? (s as StocktakingStatus)
        : "";
    },
  );
  const varianceFilter = searchParams.get("variance") === "unresolved";
  const [createOpen, setCreateOpen] = useState(
    () => searchParams.get("create") === "1",
  );
  const [importNote, setImportNote] = useState(false);

  const whById = useMemo(() => {
    const m = new Map<string, (typeof warehouses)[number]>();
    for (const w of warehouses) m.set(w.id, w);
    return m;
  }, [warehouses]);

  const warehouseFilterOptions = useMemo(
    () => [
      { id: "", label: tst(locale, "stk.filter.allWarehouses") },
      ...warehouses.map((w) => ({
        id: w.id,
        label: locale === "ar" ? w.nameAr : w.nameEn,
        secondary: w.code,
        keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
      })),
    ],
    [warehouses, locale],
  );

  const kindFilterOptions = useMemo(
    () => [
      { id: "", label: tst(locale, "stk.filter.allKinds") },
      { id: "periodic", label: tst(locale, "stk.kind.periodic") },
      { id: "surprise", label: tst(locale, "stk.kind.surprise") },
    ],
    [locale],
  );

  const statusFilterOptions = useMemo(
    () => [
      { id: "", label: tst(locale, "stk.filter.allStatuses") },
      ...STATUS_OPTIONS.map((st) => ({
        id: st,
        label: stocktakingStatusLabel(locale, st),
      })),
    ],
    [locale],
  );

  const opsKpis = buildStocktakingOpsKpis(sessions);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (warehouseFilter && s.warehouseId !== warehouseFilter) return false;
      if (kindFilter && s.kind !== kindFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (period && !isoDateInRange(s.createdAt.slice(0, 10), period)) {
        return false;
      }
      if (varianceFilter) {
        if (s.status === "applied" || s.status === "cancelled") return false;
        const sum = summarizeStocktaking(s);
        if (sum.shortageLines + sum.surplusLines <= 0) return false;
      }
      if (!q) return true;
      const wh = whById.get(s.warehouseId);
      const whName = wh
        ? `${wh.nameEn} ${wh.nameAr} ${wh.code}`.toLowerCase()
        : "";
      return (
        s.number.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        whName.includes(q)
      );
    });
  }, [
    sessions,
    query,
    warehouseFilter,
    kindFilter,
    statusFilter,
    period,
    varianceFilter,
    whById,
  ]);

  function warehouseName(id: string) {
    const wh = whById.get(id);
    if (!wh) return id;
    return locale === "ar" ? wh.nameAr : wh.nameEn;
  }

  function downloadCsv(filename: string, csv: string) {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(tst(locale, "stk.toast.exported"));
  }

  function handleExport() {
    downloadCsv(
      `azzam-marine-stocktaking-${new Date().toISOString().slice(0, 10)}.csv`,
      exportStocktakingSessionsCsv(filtered, locale, warehouseName),
    );
  }

  function handleExportVariance() {
    downloadCsv(
      `azzam-marine-stocktaking-variance-${new Date().toISOString().slice(0, 10)}.csv`,
      exportStocktakingVarianceCsv(filtered, locale, warehouseName),
    );
  }

  return (
    <PageFrame className="am-page--flow gap-3 lg:gap-3.5">
      <div className="flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[var(--am-radius-lg)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)] ring-1 ring-[color-mix(in_srgb,var(--am-blue-700)_14%,transparent)]">
            <ClipboardList className="size-4 stroke-[1.75]" aria-hidden />
          </span>
          <h1 className="am-text-page-title truncate">
            {tst(locale, "stk.title")}
          </h1>
        </div>
        <h1 className="am-text-page-title lg:hidden">
          {tst(locale, "stk.title")}
        </h1>
        <DateRangeFilter value={period} onChange={setPeriod} />
      </div>

      <OpsKpiStrip
        columns={5}
        items={[
          {
            id: "active",
            label: tst(locale, "stk.ops.active"),
            value: formatCount(opsKpis.activeSessions, locale),
            tone: "blue",
            Icon: ClipboardList,
          },
          {
            id: "completed",
            label: tst(locale, "stk.ops.completed"),
            value: formatCount(opsKpis.completedSessions, locale),
            tone: "green",
            Icon: CheckCircle2,
          },
          {
            id: "review",
            label: tst(locale, "stk.ops.review"),
            value: formatCount(opsKpis.underReview, locale),
            tone: "amber",
            Icon: Eye,
          },
          {
            id: "unresolved",
            label: tst(locale, "stk.ops.unresolved"),
            value: formatCount(opsKpis.unresolvedVarianceLines, locale),
            tone: "red",
            Icon: AlertTriangle,
          },
          {
            id: "posted",
            label: tst(locale, "stk.ops.posted"),
            value: formatCount(opsKpis.postedAdjustments, locale),
            tone: "navy",
            Icon: CheckCircle2,
          },
        ]}
      />

      <PageSurface
        fill={false}
        className="min-w-0 max-w-full overflow-x-clip p-0 shadow-[var(--am-shadow-card)]"
      >
        <div className="flex flex-col gap-2.5 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-surface-page)_40%,var(--am-surface-raised))] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="am-btn am-btn--primary am-focus-ring"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="size-3.5" aria-hidden />
              {tst(locale, "stk.create")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-dashed border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 text-[12.5px] font-semibold text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-raised)] hover:text-[var(--am-text-primary)]"
              onClick={() => setImportNote(true)}
            >
              <Upload className="size-3.5" aria-hidden />
              {tst(locale, "stk.import")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold hover:bg-[var(--am-surface-page)]"
              onClick={handleExport}
            >
              <Download className="size-3.5" aria-hidden />
              {tst(locale, "stk.export")}
            </button>
            <button
              type="button"
              className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 text-[12.5px] font-semibold hover:bg-[var(--am-surface-page)]"
              onClick={handleExportVariance}
            >
              <Download className="size-3.5" aria-hidden />
              {tst(locale, "stk.action.exportVariance")}
            </button>
            <label className="relative min-w-0 flex-1 basis-[14rem]">
              <Search
                className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
                aria-hidden
              />
              <input
                type="search"
                className="am-focus-ring h-9 w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] pe-3 ps-8 text-[13px] placeholder:text-[var(--am-text-muted)]"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tst(locale, "stk.search")}
                aria-label={tst(locale, "stk.aria.search")}
              />
            </label>
            <p className="w-full text-[12px] font-medium tabular-nums text-[var(--am-text-secondary)] sm:ms-auto sm:w-auto">
              {tst(locale, "stk.resultCount").replace(
                "{count}",
                formatCount(filtered.length, locale),
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchableEntitySelect
              className={cn(selectClass, "flex-1 sm:flex-none sm:min-w-[11rem]")}
              label={tst(locale, "stk.aria.warehouse")}
              value={warehouseFilter}
              onChange={setWarehouseFilter}
              options={warehouseFilterOptions}
              searchPlaceholder={tst(locale, "stk.search")}
            />
            <SearchableEntitySelect
              className={cn(selectClass, "flex-1 sm:flex-none")}
              label={tst(locale, "stk.aria.kind")}
              value={kindFilter}
              onChange={(id) => setKindFilter(id as "" | StocktakingKind)}
              options={kindFilterOptions}
              searchPlaceholder={tst(locale, "stk.search")}
            />
            <SearchableEntitySelect
              className={cn(selectClass, "flex-1 sm:flex-none sm:min-w-[10rem]")}
              label={tst(locale, "stk.aria.status")}
              value={statusFilter}
              onChange={(id) =>
                setStatusFilter(id as "" | StocktakingStatus)
              }
              options={statusFilterOptions}
              searchPlaceholder={tst(locale, "stk.search")}
            />
          </div>
        </div>

        {!hydrated ? (
          <p className="p-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tst(locale, "stk.loading")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-[13px] text-[var(--am-text-secondary)]">
            {tst(locale, "stk.empty")}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {filtered.map((s) => {
                const wh = whById.get(s.warehouseId);
                const sum = summarizeStocktaking(s);
                const href = stocktakingDetailsHref(s.id);
                return (
                  <li key={s.id}>
                    <RecordCardLink
                      href={href}
                      label={s.number}
                      className="px-3.5 py-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[12.5px] font-semibold" dir="ltr">
                            {s.number}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-[var(--am-text-secondary)]">
                            {wh
                              ? locale === "ar"
                                ? wh.nameAr
                                : wh.nameEn
                              : s.warehouseId}
                          </p>
                        </div>
                        <StatusBadge
                          label={stocktakingStatusLabel(locale, s.status)}
                          tone={stocktakingStatusTone(s.status)}
                        />
                      </div>
                      <p className="mt-1.5 text-[11.5px] tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {sum.counted}/{sum.total} · −{sum.shortageQty}/+
                        {sum.surplusQty}
                      </p>
                    </RecordCardLink>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[48rem] text-start text-[12.5px]">
                <thead className="am-table-head">
                  <tr>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.number")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.warehouse")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.kind")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.status")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.progress")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.variance")}</th>
                    <th className="px-3 py-2.5">{tst(locale, "stk.col.created")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => {
                    const wh = whById.get(s.warehouseId);
                    const sum = summarizeStocktaking(s);
                    const href = stocktakingDetailsHref(s.id);
                    return (
                      <RecordTableRow key={s.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold" dir="ltr">
                          <StretchedRecordLink href={href} label={s.number}>
                            {s.number}
                          </StretchedRecordLink>
                        </td>
                        <td className="relative z-[1] px-3 py-2.5">
                          {wh
                            ? locale === "ar"
                              ? wh.nameAr
                              : wh.nameEn
                            : s.warehouseId}
                        </td>
                        <td className="relative z-[1] px-3 py-2.5">
                          {tst(
                            locale,
                            s.kind === "periodic"
                              ? "stk.kind.periodic"
                              : "stk.kind.surprise",
                          )}
                        </td>
                        <td className="relative z-[1] px-3 py-2.5">
                          <StatusBadge
                            label={stocktakingStatusLabel(locale, s.status)}
                            tone={stocktakingStatusTone(s.status)}
                          />
                        </td>
                        <td className="relative z-[1] px-3 py-2.5" dir="ltr">
                          {sum.counted}/{sum.total} ({sum.completionPct}%)
                        </td>
                        <td className="relative z-[1] px-3 py-2.5" dir="ltr">
                          −{sum.shortageQty} / +{sum.surplusQty}
                        </td>
                        <td
                          className="relative z-[1] px-3 py-2.5 whitespace-nowrap"
                          dir="ltr"
                        >
                          {formatDateTime(s.createdAt, locale)}
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </PageSurface>

      <StocktakingCreateDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        initialWarehouseId={warehouseFilter}
      />

      <ModalDialog
        open={importNote}
        onClose={() => setImportNote(false)}
        title={tst(locale, "stk.import")}
        size="md"
        footer={
          <div className="flex justify-end">
            <button
              type="button"
              className="am-focus-ring h-9 rounded-[var(--am-radius-md)] bg-[var(--am-blue-700)] px-3 text-[12.5px] font-semibold text-white"
              onClick={() => setImportNote(false)}
            >
              {tst(locale, "stk.close")}
            </button>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--am-text-secondary)]">
          {tst(locale, "stk.importUnavailable")}
        </p>
      </ModalDialog>
    </PageFrame>
  );
}

export function StocktakingDirectory() {
  return (
    <ToastProvider>
      <StocktakingDirectoryInner />
    </ToastProvider>
  );
}
