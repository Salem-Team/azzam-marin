"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowRightLeft,
  BadgeCheck,
  Boxes,
  Cog,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  Hash,
  Layers,
  Link2,
  Link2Off,
  PackageCheck,
  PackageX,
  Pencil,
  PieChart as PieIcon,
  Plus,
  RotateCcw,
  Search,
  Ship,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Trash2,
  TriangleAlert,
  Upload,
  Zap,
  type LucideIcon,
} from "lucide-react";

import {
  CountPill,
  DEGREE_COLOR,
  DegreeMeter,
  EmptyState,
  ICON_BTN,
  ICON_BTN_DANGER,
  KindBadge,
  PairLine,
  PartIdentity,
  StockChip,
  TH,
  THEAD,
  partName,
  useCrossRefData,
} from "@/components/cross-reference/cross-ref-shared";
import { CrossRefFormDrawer } from "@/components/cross-reference/cross-ref-form-drawer";
import { CrossRefImportDialog } from "@/components/cross-reference/cross-ref-import-dialog";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { BarcodeScanButton } from "@/components/ui/barcode-scanner";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { SearchableEntitySelect } from "@/components/ui/searchable-entity-select";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tc, tcCount, type CatalogKey } from "@/i18n/catalog";
import { txh, type CrossRefHubKey } from "@/i18n/cross-reference-hub";
import { cn } from "@/lib/cn";
import {
  DEGREE_ORDER,
  buildCrossRefOverview,
  degreeNeedsReview,
  isOneWay,
  partStock,
  type CrossRefAttentionRow,
  type SubstitutionOpportunity,
} from "@/lib/cross-reference-overview";
import {
  DEFAULT_CROSS_REF_FILTERS,
  countActiveCrossRefFilters,
  explainCrossRefQueryMatch,
  exportCrossRefCsv,
  filterCrossRefRows,
  type CrossRefFilters,
  type CrossRefRelationshipKind,
  type CrossRefRelationshipRow,
  type CrossRefSearchMatchField,
  type CrossRefSortId,
} from "@/lib/cross-reference-query";
import { isoDateString, type DateRangeValue } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatShare } from "@/lib/format";
import { crossReferenceDetailsHref } from "@/lib/record-routes";
import { CROSS_REFERENCE_NUMBER_TYPES } from "@/lib/spare-parts/cross-reference-numbers";
import { removeSpareAlternativeLink } from "@/lib/spare-parts-store";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, CompatibilityDegreeId, CrossReferenceNumberTypeId, SparePartRecord } from "@/types/catalog";
import { useFieldLabel } from "@/components/ui/use-field-label";

/* ─────────────────────────── constants ─────────────────────────── */

const PAGE_SIZES = [10, 25, 50] as const;
const SORTS: CrossRefSortId[] = ["updatedDesc", "originalAsc", "originalDesc", "altAsc", "degreeAsc"];

const MATCH_KEY: Record<CrossRefSearchMatchField, CatalogKey> = {
  originalOem: "xref.match.originalOem",
  originalPartNumber: "xref.match.originalPartNumber",
  originalMpn: "xref.match.originalMpn",
  alternativeOem: "xref.match.alternativeOem",
  alternativePartNumber: "xref.match.alternativePartNumber",
  alternativeMpn: "xref.match.alternativeMpn",
  typedReference: "xref.match.typedReference",
  name: "xref.match.name",
  barcode: "xref.match.barcode",
  notes: "xref.match.notes",
  other: "xref.match.other",
};

const TYPE_COLORS: Record<CrossReferenceNumberTypeId, string> = {
  oem: "var(--am-chart-primary)",
  part_number: "var(--am-navy-800)",
  mpn: "var(--am-chart-secondary)",
  alternative: "var(--am-chart-positive)",
  compatible: "var(--am-chart-warning)",
};

type HealthFilter = "" | "review" | "oneWay";

/* ─────────────────────────── page ─────────────────────────── */

export function CrossReferenceHub() {
  return (
    <ToastProvider>
      <Hub />
    </ToastProvider>
  );
}

function Hub() {
  "use no memo";
  const { locale, dir } = useLocale();
  const toast = useToast();
  const { ready, parts, itemsById, rows, onHandOf } = useCrossRefData();

  const [period, setPeriod] = useState<DateRangeValue | undefined>();
  const overview = useMemo(
    () => buildCrossRefOverview({ parts, rows, itemsById, onHandOf }),
    // onHandOf is rebuilt each render from the stock snapshot.
     
    [parts, rows, itemsById, onHandOf],
  );

  /* dialogs */
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editing, setEditing] = useState<CrossRefRelationshipRow | null>(null);
  const [reverseOf, setReverseOf] = useState<CrossRefRelationshipRow | null>(null);
  const [preferredOriginal, setPreferredOriginal] = useState<string | undefined>();
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CrossRefRelationshipRow | null>(null);
  const [removing, setRemoving] = useState(false);

  function openCreate(originalId?: string) {
    setFormMode("create");
    setEditing(null);
    setReverseOf(null);
    setPreferredOriginal(originalId);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openReverse(row: CrossRefRelationshipRow) {
    setFormMode("create");
    setEditing(null);
    setReverseOf(row);
    setPreferredOriginal(row.alternativeId);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(row: CrossRefRelationshipRow) {
    setFormMode("edit");
    setEditing(row);
    setReverseOf(null);
    setPreferredOriginal(row.originalId);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      removeSpareAlternativeLink(removeTarget.originalId, removeTarget.alternativeId);
      toast.push(tc(locale, "xref.removeSuccess"));
      setRemoveTarget(null);
    } catch {
      toast.push(tc(locale, "xref.form.error.generic"), "error");
    } finally {
      setRemoving(false);
    }
  }

  function exportCsv() {
    const csv = exportCrossRefCsv(rows);
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `azzam-marine-cross-reference-${isoDateString(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.push(txh(locale, "xh.exported"));
  }

  const kpis = [
    {
      id: "relationships",
      icon: GitCompareArrows,
      tone: "blue" as const,
      label: txh(locale, "xh.kpi.relationships"),
      value: formatCount(overview.relationships, locale),
      footer: `${formatCount(overview.alternativeKind, locale)} ${txh(locale, "xh.kpi.altFoot")} · ${formatCount(overview.compatibleKind, locale)} ${txh(locale, "xh.kpi.compatFoot")}`,
    },
    {
      id: "coverage",
      icon: Link2,
      tone: (overview.coveragePct ?? 0) >= 60 ? ("green" as const) : ("orange" as const),
      label: txh(locale, "xh.kpi.coverage"),
      value: overview.coveragePct == null ? "—" : formatShare(overview.coveragePct, locale),
      footer: (
        <span>
          <bdi dir="ltr">
            {formatCount(overview.coveredParts, locale)}/{formatCount(overview.totalParts, locale)}
          </bdi>{" "}
          {txh(locale, "xh.kpi.coverageFoot")}
        </span>
      ),
    },
    {
      id: "numbers",
      icon: Hash,
      tone: "purple" as const,
      label: txh(locale, "xh.kpi.numbers"),
      value: formatCount(overview.typedNumbers, locale),
      footer: `${formatCount(overview.partsWithTypedNumbers, locale)} ${txh(locale, "xh.kpi.numbersFoot")}`,
    },
    {
      id: "strong",
      icon: BadgeCheck,
      tone: "green" as const,
      label: txh(locale, "xh.kpi.strong"),
      value: overview.strongPct == null ? "—" : formatShare(overview.strongPct, locale),
      footer: `${formatCount(overview.strongMatches, locale)} ${txh(locale, "xh.kpi.strongFoot")}`,
    },
    {
      id: "review",
      icon: ShieldAlert,
      tone: overview.needsReview + overview.oneWay > 0 ? ("orange" as const) : ("green" as const),
      label: txh(locale, "xh.kpi.review"),
      value: formatCount(overview.needsReview, locale),
      footer: `${formatCount(overview.oneWay, locale)} ${txh(locale, "xh.kpi.reviewFoot")}`,
    },
    {
      id: "subs",
      icon: PackageCheck,
      tone: overview.substitutions.length > 0 ? ("red" as const) : ("blue" as const),
      label: txh(locale, "xh.kpi.subs"),
      value: formatCount(overview.substitutions.length, locale),
      footer: txh(locale, "xh.kpi.subsFoot"),
    },
  ];

  return (
    <div className="am-xref-home relative flex w-full min-w-0 flex-col">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={txh(locale, "xh.title")}
          subtitle={txh(locale, "xh.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <ArrowRightLeft className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className={BANNER_GHOST_BUTTON_CLASS}
                aria-label={txh(locale, "xh.import")}
              >
                <Upload className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{txh(locale, "xh.import")}</span>
              </button>
              <button
                type="button"
                onClick={exportCsv}
                disabled={rows.length === 0}
                className={BANNER_GHOST_BUTTON_CLASS}
                aria-label={txh(locale, "xh.exportCsv")}
                title={txh(locale, "xh.exportCsv")}
              >
                <Download className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{txh(locale, "xh.export")}</span>
              </button>
              <button type="button" onClick={() => openCreate()} className={BANNER_BUTTON_CLASS} aria-label={txh(locale, "xh.add")}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{txh(locale, "xh.add")}</span>
              </button>
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
            {kpis.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="am-xref-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <DegreeMixCard byDegree={overview.byDegree} total={overview.relationships} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <NumberTypesCard parts={parts} byType={overview.byType} />
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
          <OperationsCard onAdd={() => openCreate()} onImport={() => setImportOpen(true)} onExport={exportCsv} />
        </div>
      </div>

      <div className="am-xref-bottom-grid relative z-[1]">
        <div className="min-h-0 min-w-0">
          <RegistryCard
            ready={ready}
            rows={rows}
            parts={parts}
            itemsById={itemsById}
            onHandOf={onHandOf}
            period={period ?? null}
            onAdd={() => openCreate()}
            onEdit={openEdit}
            onRemove={setRemoveTarget}
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-3">
          <SubstitutionCard items={overview.substitutions} />
          <AttentionCard rows={overview.attention} onReverse={openReverse} onLink={(id) => openCreate(id)} />
        </div>
      </div>

      {formOpen ? (
        <CrossRefFormDrawer
          key={formKey}
          open={formOpen}
          locale={locale}
          mode={formMode}
          row={editing}
          preferredOriginalId={preferredOriginal}
          preferredAlternative={
            reverseOf ? { id: reverseOf.originalId, degree: reverseOf.degree, kind: reverseOf.relationshipKind } : undefined
          }
          onClose={() => setFormOpen(false)}
          onSaved={() => toast.push(tc(locale, "xref.form.saved"))}
        />
      ) : null}

      <RemoveDialog
        row={removeTarget}
        removing={removing}
        onClose={() => (!removing ? setRemoveTarget(null) : undefined)}
        onConfirm={confirmRemove}
      />

      <CrossRefImportDialog
        open={importOpen}
        locale={locale}
        onClose={() => setImportOpen(false)}
        onImported={(summary) =>
          toast.push(
            tcCount(locale, "xref.import.summary", {
              imported: summary.imported,
              skipped: summary.skipped,
              failed: summary.failed,
            }),
          )
        }
      />
    </div>
  );
}

/* ─────────────────────────── remove dialog (shared with record page) ─────────────────────────── */

export function RemoveDialog({
  row,
  removing,
  onClose,
  onConfirm,
}: {
  row: CrossRefRelationshipRow | null;
  removing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { locale } = useLocale();
  return (
    <ModalDialog
      open={Boolean(row)}
      onClose={onClose}
      title={tc(locale, "xref.removeTitle")}
      size="md"
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" disabled={removing} onClick={onClose}>
            {tc(locale, "items.form.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] bg-[var(--am-danger-600)] px-3.5 text-[12.5px] font-semibold text-white disabled:opacity-60"
            disabled={removing}
            onClick={onConfirm}
          >
            <Trash2 className="size-3.5" aria-hidden />
            {tc(locale, "xref.removeConfirm")}
          </button>
        </>
      }
    >
      <p className="text-[13px] text-[var(--am-text-secondary)]">{tc(locale, "xref.removeBody")}</p>
      {row ? (
        <div className="mt-3 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
          <PairLine row={row} />
          <p className="mt-1 text-[11.5px] text-[var(--am-text-muted)]">{txh(locale, "xh.remove.keepParts")}</p>
        </div>
      ) : null}
    </ModalDialog>
  );
}

/* ─────────────────────────── degree mix ─────────────────────────── */

function DegreeMixCard({ byDegree, total }: { byDegree: Record<CompatibilityDegreeId, number>; total: number }) {
  const { locale } = useLocale();
  const slices = DEGREE_ORDER.map((d) => ({
    id: d,
    name: tc(locale, `spare.compat.degree.${d}`),
    value: byDegree[d],
    color: DEGREE_COLOR[d],
  })).filter((s) => s.value > 0);
  return (
    <DashboardCard
      title={txh(locale, "xh.mix.title")}
      icon={<PieIcon className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center overflow-hidden p-3"
    >
      {total === 0 ? (
        <EmptyState icon={PieIcon}>{txh(locale, "xh.mix.empty")}</EmptyState>
      ) : (
        <DonutChartPanel
          data={slices}
          legendItems={slices.map((s) => ({
            id: s.id,
            label: s.name,
            color: s.color,
            value: <span className="tabular-nums">{formatCount(s.value, locale)}</span>,
          }))}
          centerPrimary={formatCount(total, locale)}
          centerSecondary={txh(locale, "xh.mix.center")}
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

/* ─────────────────────────── number types ─────────────────────────── */

function NumberTypesCard({
  parts,
  byType,
}: {
  parts: readonly SparePartRecord[];
  byType: Record<CrossReferenceNumberTypeId, number>;
}) {
  const { locale } = useLocale();
  // Spine numbers (PN / OEM / MPN on the spare master) count toward the same annex kinds.
  const spine: Record<CrossReferenceNumberTypeId, number> = {
    part_number: parts.filter((p) => p.partNumber.trim()).length,
    oem: parts.filter((p) => p.oemNumber.trim()).length,
    mpn: parts.filter((p) => p.manufacturerPartNumber.trim()).length,
    alternative: 0,
    compatible: 0,
  };
  const lines = CROSS_REFERENCE_NUMBER_TYPES.map((t) => ({ type: t, spine: spine[t], typed: byType[t], total: spine[t] + byType[t] }));
  const max = Math.max(1, ...lines.map((l) => l.total));
  return (
    <DashboardCard
      title={txh(locale, "xh.types.title")}
      icon={<Tags className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
      action={
        <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
          <LegendDot color="color-mix(in srgb, var(--am-chart-primary) 30%, transparent)">{txh(locale, "xh.types.spine")}</LegendDot>
          <LegendDot color="var(--am-chart-primary)">{txh(locale, "xh.types.typed")}</LegendDot>
        </span>
      }
    >
      {parts.length === 0 ? (
        <EmptyState icon={Hash}>{txh(locale, "xh.types.empty")}</EmptyState>
      ) : (
        <ul className="flex min-h-0 flex-1 flex-col justify-around gap-2">
          {lines.map((l) => (
            <li key={l.type} className="px-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-[var(--am-text-primary)]">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: TYPE_COLORS[l.type] }} aria-hidden />
                  <span className="truncate">{tc(locale, `xref.refType.${l.type}`)}</span>
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-secondary)]">
                  <bdi dir="ltr" className="font-bold text-[var(--am-text-primary)]">
                    {formatCount(l.total, locale)}
                  </bdi>
                  {l.typed > 0 && l.spine > 0 ? (
                    <span className="ms-1 text-[var(--am-text-muted)]">
                      (+<bdi dir="ltr">{formatCount(l.typed, locale)}</bdi>)
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="mt-1 flex h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span
                  className="block h-full"
                  style={{
                    width: `${(l.spine / max) * 100}%`,
                    background: `color-mix(in srgb, ${TYPE_COLORS[l.type]} 30%, transparent)`,
                  }}
                />
                <span className="block h-full" style={{ width: `${(l.typed / max) * 100}%`, background: TYPE_COLORS[l.type] }} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function LegendDot({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

/* ─────────────────────────── operations ─────────────────────────── */

function OperationsCard({ onAdd, onImport, onExport }: { onAdd: () => void; onImport: () => void; onExport: () => void }) {
  const { locale } = useLocale();
  const actions: { id: string; label: string; icon: LucideIcon; href?: string; onClick?: () => void }[] = [
    { id: "add", label: txh(locale, "xh.ops.add"), icon: Plus, onClick: onAdd },
    { id: "import", label: txh(locale, "xh.ops.import"), icon: FileSpreadsheet, onClick: onImport },
    { id: "export", label: txh(locale, "xh.ops.export"), icon: Download, onClick: onExport },
    { id: "spares", label: txh(locale, "xh.ops.spares"), icon: Cog, href: "/spare-parts" },
    { id: "engines", label: txh(locale, "xh.ops.engines"), icon: Ship, href: "/marine-engines" },
    { id: "low", label: txh(locale, "xh.ops.lowStock"), icon: PackageX, href: "/low-stock" },
  ];
  const tileClass = cn(
    "group flex min-h-[78px] min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_16%,var(--am-border-default))] bg-[var(--am-surface-raised)] px-1 py-2 text-center outline-none am-transition-colors",
    "shadow-[0_1px_6px_rgba(8,60,130,0.07)]",
    "hover:border-[var(--am-blue-700)] hover:bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] hover:shadow-[var(--am-shadow-card)]",
    "focus-visible:ring-2 focus-visible:ring-[var(--am-blue-700)]",
  );
  return (
    <DashboardCard
      title={txh(locale, "xh.ops.title")}
      icon={<Zap className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2 sm:gap-2.5">
        {actions.map((a) => {
          const Icon = a.icon;
          const content = (
            <>
              <Icon
                className="size-7 shrink-0 text-[var(--am-blue-700)] am-transition-transform group-hover:scale-[1.06] xl:size-8"
                aria-hidden
              />
              <span className="line-clamp-2 max-w-full px-0.5 text-[11px] font-bold leading-tight text-[var(--am-text-primary)] sm:text-[12px]">
                {a.label}
              </span>
            </>
          );
          return a.href ? (
            <Link key={a.id} href={a.href} className={tileClass}>
              {content}
            </Link>
          ) : (
            <button key={a.id} type="button" className={tileClass} onClick={a.onClick}>
              {content}
            </button>
          );
        })}
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── registry ─────────────────────────── */

function RegistryCard({
  ready,
  rows,
  parts,
  itemsById,
  onHandOf,
  period,
  onAdd,
  onEdit,
  onRemove,
}: {
  ready: boolean;
  rows: readonly CrossRefRelationshipRow[];
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: Parameters<typeof partStock>[2];
  period: DateRangeValue | null;
  onAdd: () => void;
  onEdit: (row: CrossRefRelationshipRow) => void;
  onRemove: (row: CrossRefRelationshipRow) => void;
}) {
  "use no memo";
  const { locale, dir } = useLocale();
  const [draft, setDraft] = useState("");
  const [filters, setFilters] = useState<CrossRefFilters>(DEFAULT_CROSS_REF_FILTERS);
  const [health, setHealth] = useState<HealthFilter>("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZES[0]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setFilters((prev) => (prev.query === draft ? prev : { ...prev, query: draft }));
      setPage(1);
    }, 200);
    return () => window.clearTimeout(t);
  }, [draft]);

  const oneWayIds = useMemo(() => new Set(rows.filter((r) => isOneWay(r, rows)).map((r) => r.id)), [rows]);

  const base = useMemo(() => filterCrossRefRows(rows, { ...filters, relationshipKind: "" }, locale, period), [rows, filters, locale, period]);
  const healthScoped = useMemo(
    () =>
      base.filter((r) =>
        health === "review" ? degreeNeedsReview(r.degree) : health === "oneWay" ? oneWayIds.has(r.id) : true,
      ),
    [base, health, oneWayIds],
  );
  const filtered = useMemo(
    () => (filters.relationshipKind ? healthScoped.filter((r) => r.relationshipKind === filters.relationshipKind) : healthScoped),
    [healthScoped, filters.relationshipKind],
  );
  const kindCounts = {
    "": healthScoped.length,
    alternative: healthScoped.filter((r) => r.relationshipKind === "alternative").length,
    compatible: healthScoped.filter((r) => r.relationshipKind === "compatible").length,
  };
  const manufacturers = useMemo(
    () => [...new Set(parts.map((p) => p.manufacturer).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [parts],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const activeCount = countActiveCrossRefFilters({ ...filters, relationshipKind: "" }, Boolean(period)) + (health ? 1 : 0);
  const all = txh(locale, "xh.list.all");
  const q = filters.query.trim();

  function patch(partial: Partial<CrossRefFilters>) {
    setFilters((prev) => ({ ...prev, ...partial }));
    setPage(1);
  }

  function reset() {
    setDraft("");
    setFilters(DEFAULT_CROSS_REF_FILTERS);
    setHealth("");
    setPage(1);
  }

  function getExportModel(): DocumentExportModel | null {
    if (filtered.length === 0) return null;
    const today = isoDateString(new Date());
    return {
      documentId: `CROSS-REFERENCE-${today}`,
      title: txh(locale, "xh.title"),
      subtitle: period ? `${isoDateString(period.start)} — ${isoDateString(period.end)}` : undefined,
      kindLabel: txh(locale, "xh.export.kind"),
      locale,
      meta: [{ label: txh(locale, "xh.export.count"), value: formatCount(filtered.length, locale) }],
      columns: [
        { key: "original", label: tc(locale, "xref.col.original") },
        { key: "originalMaker", label: txh(locale, "xh.list.manufacturer") },
        { key: "alternative", label: tc(locale, "xref.col.alternative") },
        { key: "altMaker", label: txh(locale, "xh.list.manufacturer") },
        { key: "kind", label: tc(locale, "xref.form.relationshipType") },
        { key: "degree", label: tc(locale, "xref.col.degree") },
        { key: "direction", label: txh(locale, "xh.list.direction") },
        { key: "notes", label: tc(locale, "xref.col.notes") },
      ],
      rows: filtered.map((r) => ({
        cells: {
          original: `${r.original.partNumber} — ${partName(r.original, r.originalItem, locale)}`,
          originalMaker: r.original.manufacturer,
          alternative: `${r.alternative.partNumber} — ${partName(r.alternative, r.alternativeItem, locale)}`,
          altMaker: r.alternative.manufacturer,
          kind: tc(locale, `xref.kind.${r.relationshipKind}`),
          degree: tc(locale, `spare.compat.degree.${r.degree}`),
          direction: txh(locale, oneWayIds.has(r.id) ? "xh.dir.oneWay" : "xh.dir.mutual"),
          notes: r.notes,
        },
      })),
      notes: txh(locale, "xh.localNote"),
      fileStem: `cross-reference-${today}`,
    };
  }

  const header = (
    <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
      <div className="relative min-w-0 basis-full sm:basis-auto">
        <Search
          className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]"
          aria-hidden
        />
        <input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={txh(locale, "xh.list.search")}
          aria-label={txh(locale, "xh.list.search")}
          className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-9 text-[12px] sm:w-[17rem]"
        />
        <BarcodeScanButton onDetected={(code) => setDraft(code)} className="absolute end-1 top-1/2 -translate-y-1/2" />
      </div>
      <button
        type="button"
        onClick={() => setFiltersOpen((v) => !v)}
        aria-expanded={filtersOpen}
        aria-controls="xref-filters"
        className={cn(
          "am-focus-ring inline-flex h-8 items-center gap-1.5 rounded-[7px] border px-2.5 text-[12px] font-bold am-transition-colors",
          filtersOpen || activeCount > 0
            ? "border-[var(--am-blue-700)] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
            : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
        )}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden />
        {txh(locale, "xh.list.filters")}
        {activeCount > 0 ? (
          <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--am-blue-700)] px-1 text-[10px] text-white">
            {activeCount}
          </span>
        ) : null}
      </button>
      <DocumentExportMenu getModel={getExportModel} disabled={filtered.length === 0} compact align="end" />
    </div>
  );

  const kindTabs: { id: "" | CrossRefRelationshipKind; label: string; icon: LucideIcon }[] = [
    { id: "", label: txh(locale, "xh.list.allKinds"), icon: Layers },
    { id: "alternative", label: tc(locale, "xref.kind.alternative"), icon: GitCompareArrows },
    { id: "compatible", label: tc(locale, "xref.kind.compatible"), icon: ArrowLeftRight },
  ];

  return (
    <div id="xref-registry" className="flex h-full min-h-0 scroll-mt-4 flex-col">
      <DashboardCard
        title={txh(locale, "xh.list.title")}
        icon={<GitCompareArrows className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0 flex-1"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={header}
      >
        {filtersOpen ? (
          <div
            id="xref-filters"
            className="grid gap-2 border-b border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_3%,var(--am-surface-raised))] px-3.5 py-3 sm:grid-cols-2 xl:grid-cols-5"
          >
            <Field label={txh(locale, "xh.list.manufacturer")}>
              <SearchableEntitySelect
                label={txh(locale, "xh.list.manufacturer")}
                value={filters.manufacturer}
                onChange={(id) => patch({ manufacturer: id })}
                options={[{ id: "", label: all }, ...manufacturers.map((m) => ({ id: m, label: m }))]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "xref.col.degree")}>
              <SearchableEntitySelect
                label={tc(locale, "xref.col.degree")}
                value={filters.degree}
                onChange={(id) => patch({ degree: id as CrossRefFilters["degree"] })}
                options={[
                  { id: "", label: all },
                  ...DEGREE_ORDER.map((d) => ({ id: d, label: tc(locale, `spare.compat.degree.${d}`) })),
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={tc(locale, "xref.col.refType")}>
              <SearchableEntitySelect
                label={tc(locale, "xref.col.refType")}
                value={filters.referenceType}
                onChange={(id) => patch({ referenceType: id as CrossRefFilters["referenceType"] })}
                options={[
                  { id: "", label: all },
                  ...CROSS_REFERENCE_NUMBER_TYPES.map((t) => ({ id: t, label: tc(locale, `xref.refType.${t}`) })),
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={txh(locale, "xh.list.health")}>
              <SearchableEntitySelect
                label={txh(locale, "xh.list.health")}
                value={health}
                onChange={(id) => {
                  setHealth(id as HealthFilter);
                  setPage(1);
                }}
                options={[
                  { id: "", label: all },
                  { id: "review", label: txh(locale, "xh.list.healthReview") },
                  { id: "oneWay", label: txh(locale, "xh.dir.oneWay") },
                ]}
                placeholder={all}
              />
            </Field>
            <Field label={txh(locale, "xh.list.sort")}>
              <SearchableEntitySelect
                label={txh(locale, "xh.list.sort")}
                value={filters.sort}
                onChange={(id) => patch({ sort: id as CrossRefSortId })}
                options={SORTS.map((id) => ({ id, label: tc(locale, `xref.sort.${id}` as CatalogKey) }))}
              />
            </Field>
          </div>
        ) : null}

        <div className="flex items-center gap-2 border-b border-[var(--am-border-default)] px-3 py-2">
          <div role="tablist" aria-label={tc(locale, "xref.form.relationshipType")} className="-my-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 [scrollbar-width:thin]">
            {kindTabs.map((t) => {
              const Icon = t.icon;
              const selected = filters.relationshipKind === t.id;
              return (
                <button
                  key={t.id || "all"}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => patch({ relationshipKind: t.id })}
                  className={cn(
                    "am-focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-bold am-transition-colors",
                    selected
                      ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                      : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_45%,var(--am-border-default))]",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  <span className="whitespace-nowrap">{t.label}</span>
                  <span className={cn("tabular-nums", selected ? "text-white/80" : "text-[var(--am-text-muted)]")}>{kindCounts[t.id]}</span>
                </button>
              );
            })}
          </div>
          {activeCount > 0 ? (
            <button
              type="button"
              onClick={reset}
              className="am-focus-ring inline-flex h-7 shrink-0 items-center gap-1 rounded-[6px] px-2 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
            >
              <RotateCcw className="size-3.5" aria-hidden />
              {txh(locale, "xh.list.reset")}
            </button>
          ) : null}
        </div>

        {ready && rows.length === 0 ? (
          <EmptyState
            icon={GitCompareArrows}
            action={
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
                <Plus className="size-4" aria-hidden />
                {txh(locale, "xh.add")}
              </button>
            }
          >
            {tc(locale, "xref.empty")}
          </EmptyState>
        ) : pageRows.length === 0 ? (
          <p className="flex-1 px-4 py-12 text-center text-[13px] text-[var(--am-text-secondary)]">
            {ready ? tc(locale, "xref.emptyFiltered") : "…"}
          </p>
        ) : (
          <>
            <div className="hidden min-h-0 flex-1 overflow-x-auto md:block">
              <table className="am-table w-full min-w-[840px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>{tc(locale, "xref.col.original")}</th>
                    <th className={cn(TH, "w-8 px-0")} aria-hidden />
                    <th className={TH}>{tc(locale, "xref.col.alternative")}</th>
                    <th className={TH}>{tc(locale, "xref.form.relationshipType")}</th>
                    <th className={TH}>{tc(locale, "xref.col.degree")}</th>
                    <th className={TH}>{txh(locale, "xh.list.stock")}</th>
                    <th className={cn(TH, "hidden 2xl:table-cell")}>{tc(locale, "xref.col.notes")}</th>
                    <th className={cn(TH, "w-[84px] text-center")}>
                      <span className="sr-only">{txh(locale, "xh.list.actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row) => {
                    const href = crossReferenceDetailsHref(row.originalId, { alt: row.alternativeId });
                    const match = q ? explainCrossRefQueryMatch(row, q) : null;
                    const oneWay = oneWayIds.has(row.id);
                    return (
                      <RecordTableRow key={row.id}>
                        <td className="relative px-3 py-2">
                          <StretchedRecordLink href={href} label={`${row.original.partNumber} → ${row.alternative.partNumber}`}>
                            <PartIdentity part={row.original} item={row.originalItem} href={null} meta={row.original.manufacturer} />
                          </StretchedRecordLink>
                          {match ? (
                            <span className="mt-1 inline-flex rounded-full bg-[var(--am-blue-100)] px-2 py-px text-[10px] font-bold text-[var(--am-blue-700)]">
                              {tc(locale, MATCH_KEY[match])}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-0 py-2 text-center">
                          <span
                            className={cn(
                              "inline-flex size-6 items-center justify-center rounded-full",
                              oneWay
                                ? "bg-[var(--am-surface-page)] text-[var(--am-text-muted)] ring-1 ring-[var(--am-border-default)]"
                                : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
                            )}
                            title={txh(locale, oneWay ? "xh.dir.oneWay" : "xh.dir.mutual")}
                          >
                            {oneWay ? (
                              <GitCompareArrows className="size-3.5 rtl:-scale-x-100" aria-hidden />
                            ) : (
                              <ArrowLeftRight className="size-3.5" aria-hidden />
                            )}
                            <span className="sr-only">{txh(locale, oneWay ? "xh.dir.oneWay" : "xh.dir.mutual")}</span>
                          </span>
                        </td>
                        <td className="px-2.5 py-2">
                          <PartIdentity part={row.alternative} item={row.alternativeItem} href={null} meta={row.alternative.manufacturer} />
                        </td>
                        <td className="px-2.5 py-2">
                          <KindBadge kind={row.relationshipKind} />
                        </td>
                        <td className="px-2.5 py-2">
                          <DegreeMeter degree={row.degree} />
                        </td>
                        <td className="px-2.5 py-2">
                          <span className="flex items-center gap-1.5">
                            <StockChip stock={partStock(row.original, itemsById, onHandOf)} />
                            <ArrowRight className="size-3 shrink-0 text-[var(--am-text-muted)] rtl:rotate-180" aria-hidden />
                            <StockChip stock={partStock(row.alternative, itemsById, onHandOf)} />
                          </span>
                        </td>
                        <td className="hidden max-w-[14rem] px-2.5 py-2 2xl:table-cell">
                          <span className="line-clamp-2 text-[11.5px] text-[var(--am-text-secondary)]">{row.notes || "—"}</span>
                        </td>
                        <td className="relative z-[2] px-1.5 py-2" data-row-ignore>
                          <RowActions row={row} onEdit={() => onEdit(row)} onRemove={() => onRemove(row)} />
                        </td>
                      </RecordTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
              {pageRows.map((row) => {
                const oneWay = oneWayIds.has(row.id);
                return (
                  <li key={row.id} className="relative">
                    <div className="absolute end-2 top-2 z-[2]">
                      <RowActions row={row} onEdit={() => onEdit(row)} onRemove={() => onRemove(row)} />
                    </div>
                    <RecordCardLink
                      href={crossReferenceDetailsHref(row.originalId, { alt: row.alternativeId })}
                      label={`${row.original.partNumber} → ${row.alternative.partNumber}`}
                      className="px-3.5 py-3 pe-24"
                    >
                      <PartIdentity part={row.original} item={row.originalItem} href={null} meta={row.original.manufacturer} />
                      <span className="my-1.5 flex items-center gap-2 ps-3 text-[10.5px] font-bold text-[var(--am-text-muted)]">
                        <span className="h-4 w-px bg-[var(--am-border-default)]" aria-hidden />
                        {txh(locale, oneWay ? "xh.dir.oneWay" : "xh.dir.mutual")}
                      </span>
                      <PartIdentity part={row.alternative} item={row.alternativeItem} href={null} meta={row.alternative.manufacturer} />
                      <span className="mt-2.5 flex flex-wrap items-center gap-2">
                        <KindBadge kind={row.relationshipKind} />
                        <DegreeMeter degree={row.degree} />
                      </span>
                    </RecordCardLink>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {pageRows.length > 0 ? (
          <PaginationBar
            page={safePage}
            pageCount={pageCount}
            pageSize={pageSize}
            pageSizeOptions={[...PAGE_SIZES]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            label={tcCount(locale, "catalog.showingRange", {
              from: (safePage - 1) * pageSize + 1,
              to: Math.min(safePage * pageSize, filtered.length),
              total: filtered.length,
            })}
            pageSizeLabel={tc(locale, "catalog.pageSize")}
            firstLabel={tc(locale, "catalog.first")}
            prevLabel={tc(locale, "catalog.prev")}
            nextLabel={tc(locale, "catalog.next")}
            lastLabel={tc(locale, "catalog.last")}
            dir={dir}
            showPageNumbers
          />
        ) : null}
      </DashboardCard>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const { fieldRef, labelId } = useFieldLabel();
  return (
    <div ref={fieldRef} className="grid min-w-0 gap-1 text-[11.5px]">
      <span id={labelId} className="font-semibold text-[var(--am-text-secondary)]">{label}</span>
      {children}
    </div>
  );
}

function RowActions({ row, onEdit, onRemove }: { row: CrossRefRelationshipRow; onEdit: () => void; onRemove: () => void }) {
  const { locale } = useLocale();
  const pair = `${row.original.partNumber} → ${row.alternative.partNumber}`;
  return (
    <div className="flex items-center justify-center gap-0.5">
      <button type="button" onClick={onEdit} aria-label={`${tc(locale, "xref.edit")} ${pair}`} title={tc(locale, "xref.edit")} className={ICON_BTN}>
        <Pencil className="size-4" aria-hidden />
      </button>
      <button type="button" onClick={onRemove} aria-label={`${tc(locale, "xref.remove")} ${pair}`} title={tc(locale, "xref.remove")} className={ICON_BTN_DANGER}>
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/* ─────────────────────────── side cards ─────────────────────────── */

function SubstitutionCard({ items }: { items: readonly SubstitutionOpportunity[] }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={txh(locale, "xh.subs.title")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={items.length > 0 ? <CountPill value={items.length} tone="danger" /> : null}
    >
      {items.length === 0 ? (
        <EmptyState icon={ShieldCheck} tone="success">
          {txh(locale, "xh.subs.empty")}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {items.slice(0, 5).map((s) => (
            <li key={s.original.id}>
              <RecordCardLink
                href={crossReferenceDetailsHref(s.original.id, { alt: s.best.alternativeId })}
                label={`${s.original.partNumber} → ${s.best.alternative.partNumber}`}
                className="block px-3.5 py-2.5"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">
                      {partName(s.original, s.originalItem, locale)}
                    </span>
                    <span className="block text-[11px] font-semibold" style={{ color: s.originalStock.health === "out" ? "var(--am-danger-600)" : "var(--am-warning-600)" }}>
                      {txh(locale, `xh.stock.${s.originalStock.health}` as CrossRefHubKey)}
                    </span>
                  </span>
                  <StockChip stock={s.originalStock} />
                </span>
                <span className="mt-2 flex items-center gap-2 rounded-[8px] bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))] px-2 py-1.5">
                  <PackageCheck className="size-4 shrink-0 text-[var(--am-success-600)]" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <bdi dir="ltr" className="block truncate font-mono text-[11.5px] font-bold text-[var(--am-text-primary)]">
                      {s.best.alternative.partNumber}
                    </bdi>
                    <DegreeMeter degree={s.best.degree} />
                  </span>
                  <StockChip stock={s.bestStock} />
                </span>
                {s.availableCount > 1 ? (
                  <span className="mt-1 block text-[10.5px] text-[var(--am-text-muted)]">
                    +{formatCount(s.availableCount - 1, locale)} {txh(locale, "xh.subs.more")}
                  </span>
                ) : null}
              </RecordCardLink>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

function AttentionCard({
  rows,
  onReverse,
  onLink,
}: {
  rows: readonly CrossRefAttentionRow[];
  onReverse: (row: CrossRefRelationshipRow) => void;
  onLink: (partId: string) => void;
}) {
  const { locale } = useLocale();
  const action =
    "am-focus-ring inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] am-transition-colors hover:border-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]";
  return (
    <DashboardCard
      title={txh(locale, "xh.att.title")}
      icon={<TriangleAlert className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0 flex-1"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={rows.length > 0 ? <CountPill value={rows.length} tone="warning" /> : null}
    >
      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck} tone="success">
          {txh(locale, "xh.att.empty")}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.slice(0, 6).map((a) => {
            const Icon = a.kind === "review" ? ShieldAlert : a.kind === "oneWay" ? GitCompareArrows : Link2Off;
            const href =
              a.kind === "isolated"
                ? crossReferenceDetailsHref(a.partId)
                : crossReferenceDetailsHref(a.partId, { alt: a.alternativeId });
            return (
              <li key={a.key} className="flex items-center gap-2.5 px-3.5 py-2.5">
                <span
                  className={cn(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-[10px]",
                    a.kind === "review"
                      ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]"
                      : a.kind === "oneWay"
                        ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]"
                        : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]",
                  )}
                  aria-hidden
                >
                  <Icon className="size-[18px]" />
                </span>
                <Link href={href} className="am-focus-ring min-w-0 flex-1 rounded-[4px] hover:underline">
                  {a.row ? (
                    <PairLine row={a.row} />
                  ) : (
                    <bdi dir="ltr" className="block truncate font-mono text-[11.5px] font-bold text-[var(--am-text-primary)]">
                      {a.part.partNumber}
                    </bdi>
                  )}
                  <span className="block text-[11px] text-[var(--am-text-muted)]">{txh(locale, `xh.att.${a.kind}` as CrossRefHubKey)}</span>
                </Link>
                {a.kind === "oneWay" && a.row ? (
                  <button
                    type="button"
                    className={action}
                    onClick={() => onReverse(a.row!)}
                    aria-label={`${txh(locale, "xh.att.addReverse")} — ${a.part.partNumber}`}
                    title={txh(locale, "xh.att.addReverse")}
                  >
                    <ArrowLeftRight className="size-4" aria-hidden />
                  </button>
                ) : a.kind === "isolated" ? (
                  <button
                    type="button"
                    className={action}
                    onClick={() => onLink(a.partId)}
                    aria-label={`${txh(locale, "xh.att.link")} — ${a.part.partNumber}`}
                    title={txh(locale, "xh.att.link")}
                  >
                    <Link2 className="size-4" aria-hidden />
                  </button>
                ) : (
                  <Link href={href} className={action} aria-label={`${txh(locale, "xh.att.open")} — ${a.part.partNumber}`} title={txh(locale, "xh.att.open")}>
                    <GitCompareArrows className="size-4" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-auto border-t border-[var(--am-border-default)] px-3.5 py-2 text-[11px] text-[var(--am-text-muted)]">
        {txh(locale, "xh.localNote")}
      </p>
    </DashboardCard>
  );
}
