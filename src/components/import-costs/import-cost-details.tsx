"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Anchor,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  CircleAlert,
  ClipboardCheck,
  Coins,
  CornerUpLeft,
  FilePenLine,
  FileSpreadsheet,
  Hash,
  History,
  Hourglass,
  Layers,
  ListChecks,
  MapPin,
  Package,
  PackageCheck,
  Pencil,
  PieChart as PieIcon,
  Plus,
  Scale,
  Send,
  Ship,
  Sparkles,
  Trash2,
  TrendingUp,
  Warehouse,
} from "lucide-react";

import {
  CHARGE_KIND_COLORS,
  chargeKindLabel,
  ChargeKindChip,
  EmptyState,
  FIELD_CLASS,
  formatPct,
  formatUsd,
  HonestyNote,
  methodLabel,
  personName,
  RestrictedState,
  statusLabel,
  TH,
  THEAD,
} from "@/components/import-costs/import-costs-shared";
import { draftAllocationInput, draftFromRecord, chargeUsd, type WorksheetDraft } from "@/components/import-costs/import-cost-draft";
import { ImportCostFormDialog } from "@/components/import-costs/import-cost-form-dialog";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DonutChartPanel } from "@/components/dashboard/donut-chart-panel";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { EntitySelect } from "@/components/forms/entity-select";
import { PageFrame } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tif, type ImportFinanceKey } from "@/i18n/import-finance";
import { importCostsErrorMessage, tic, type ImportCostsKey } from "@/i18n/import-costs";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { shipmentGoodsValue, tryAllocation, upliftPct } from "@/lib/import-costs-overview";
import {
  approveImportCostAllocation,
  deleteImportCostDraft,
  effectiveChargeMethod,
  IMPORT_COST_CHARGE_KINDS,
  importCostStatus,
  returnImportCostForRevision,
  submitImportCostForReview,
  useImportCosts,
  useImportCostsHydrated,
} from "@/lib/import-costs-store";
import {
  ImportShipmentError,
  postImportShipmentReceipt,
  prepareImportShipmentGrDraft,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { importShipmentDetailsHref, itemDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type {
  ImportCostAllocationPreview,
  ImportCostChargeKind,
  ImportCostEventKind,
  ImportCostRecord,
  ImportCostStatus,
} from "@/types/import-cost";
import type { ImportShipmentRecord } from "@/types/import-shipment";

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Ship; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 py-2">
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{label}</p>
        <div className="break-words text-[13px] font-semibold text-[var(--am-text-primary)]" dir={ltr ? "ltr" : undefined}>
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

const STAGES: { id: string; key: ImportCostsKey; icon: typeof Circle; event: ImportCostEventKind }[] = [
  { id: "draft", key: "icx.d.stage.draft", icon: FilePenLine, event: "created" },
  { id: "review", key: "icx.d.stage.review", icon: Hourglass, event: "submitted" },
  { id: "approved", key: "icx.d.stage.approved", icon: BadgeCheck, event: "approved" },
  { id: "catalog", key: "icx.d.stage.catalog", icon: Layers, event: "catalog_applied" },
];

function StageTrack({ record, status }: { record: ImportCostRecord; status: ImportCostStatus }) {
  const { locale } = useLocale();
  const done = [
    true,
    status !== "draft",
    status === "approved",
    Boolean(record.catalogCostAppliedAt),
  ];
  const current = done.findIndex((d) => !d);
  const lastAt = (kind: ImportCostEventKind) =>
    [...(record.history ?? [])].reverse().find((e) => e.kind === kind)?.at;
  return (
    <ol
      className="relative z-[1] grid grid-cols-2 gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] p-2.5 shadow-[0_2px_10px_rgba(8,60,130,0.06)] md:grid-cols-4 md:gap-0 md:p-3"
      aria-label={tic(locale, "icx.flow.title")}
    >
      {STAGES.map((s, i) => {
        const isDone = done[i]!;
        const isCurrent = i === current;
        const Icon = isDone ? CheckCircle2 : s.icon;
        const at = isDone ? lastAt(s.event) : undefined;
        return (
          <li key={s.id} className="relative flex min-w-0 items-center gap-2.5 md:px-3">
            {i > 0 ? (
              <span
                className={cn(
                  "absolute -start-1 top-1/2 hidden h-0.5 w-4 -translate-y-1/2 rounded-full md:block",
                  isDone ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]",
                )}
                aria-hidden
              />
            ) : null}
            <span
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-full",
                isDone
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                  : isCurrent
                    ? "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)] ring-2 ring-[color-mix(in_srgb,var(--am-warning-600)_35%,transparent)]"
                    : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
              )}
              aria-hidden
            >
              <Icon className="size-[18px]" />
            </span>
            <span className="min-w-0">
              <span className={cn("block truncate text-[12.5px] font-bold", isDone || isCurrent ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")}>
                {tic(locale, s.key)}
              </span>
              {/* FE-18: wraps instead of truncating, so the full date and time stay visible. */}
              <span className="block text-pretty break-words text-[11px] leading-snug tabular-nums text-[var(--am-text-muted)]">{at ? formatDateTime(at, locale) : "—"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const EVENT_STYLE: Record<ImportCostEventKind, { icon: typeof Circle; tone: string }> = {
  created: { icon: FileSpreadsheet, tone: "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]" },
  updated: { icon: FilePenLine, tone: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" },
  submitted: { icon: Send, tone: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]" },
  returned: { icon: CornerUpLeft, tone: "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" },
  approved: { icon: BadgeCheck, tone: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]" },
  catalog_applied: { icon: Layers, tone: "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]" },
};

/* ─────────────────────────── Charges (read view) ─────────────────────────── */

/** Grid cell with a field label shown only on mobile (stacked rows). */
function Cell({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <span className="mb-0.5 block text-[10.5px] font-semibold text-[var(--am-text-muted)] md:hidden">{label}</span>
      {children}
    </div>
  );
}

const CHARGE_GRID =
  "md:grid-cols-[minmax(150px,1.25fr)_minmax(120px,1.2fr)_minmax(90px,0.85fr)_64px_minmax(96px,0.9fr)_76px_minmax(96px,0.85fr)_minmax(110px,1fr)]";

function ChargesCard({ draft, totalUsd, onEdit }: { draft: WorksheetDraft; totalUsd: number; onEdit?: () => void }) {
  const { locale } = useLocale();
  const editButton = onEdit ? (
    <button type="button" className="am-btn am-btn--secondary am-btn--sm am-focus-ring" onClick={onEdit}>
      <Pencil className="size-3.5" aria-hidden />
      {tic(locale, "icx.d.edit")}
    </button>
  ) : null;

  return (
    <DashboardCard
      title={tic(locale, "icx.d.charges")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-col p-0"
      action={editButton}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[var(--am-border-default)] px-3.5 py-2.5">
        <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.d.defaultMethod")}</span>
        <span className="inline-flex items-center rounded-full bg-[var(--am-blue-100)] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--am-blue-700)]">
          {methodLabel(locale, draft.method)}
        </span>
        <span className="text-[11px] text-[var(--am-text-muted)]">{tic(locale, `icx.method.hint.${draft.method}` as ImportCostsKey)}</span>
      </div>

      {draft.charges.length === 0 ? (
        <EmptyState icon={Coins} label={tic(locale, "icx.d.noCharges")}>
          {onEdit ? (
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onEdit}>
              <Plus className="size-3.5" aria-hidden />
              {tic(locale, "icx.d.addCharge")}
            </button>
          ) : null}
        </EmptyState>
      ) : (
        <div className="flex flex-col">
          <div className={cn("hidden gap-2 px-3.5 py-2 md:grid", CHARGE_GRID, THEAD)}>
            {(
              [
                "icx.d.col.type",
                "icx.d.col.description",
                "icx.d.col.reference",
                "icx.d.col.currency",
                "icx.d.col.amount",
                "icx.d.col.fx",
                "icx.d.col.usd",
                "icx.d.col.method",
              ] as const
            ).map((k, i) => (
              <span key={k} className={cn("truncate text-[11px] font-bold uppercase tracking-[0.02em] text-[var(--am-text-secondary)]", i >= 4 && i <= 6 && "text-end")}>
                {tic(locale, k)}
              </span>
            ))}
          </div>
          <ul className="divide-y divide-[var(--am-border-default)]">
            {draft.charges.map((c) => (
              <li key={c.key} className={cn("grid grid-cols-2 items-center gap-2 px-3.5 py-2.5", CHARGE_GRID)}>
                <ChargeKindChip kind={c.kind} className="col-span-2 text-[12.5px] md:col-span-1" />
                <Cell label={tic(locale, "icx.d.col.description")} className="col-span-2 md:col-span-1">
                  <span className="block truncate text-[12.5px] text-[var(--am-text-primary)]">
                    {c.description && c.description !== chargeKindLabel(locale, c.kind) ? c.description : "—"}
                  </span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.reference")}>
                  <span className="block truncate text-[12px] text-[var(--am-text-secondary)]" dir="ltr">
                    {c.reference || "—"}
                  </span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.currency")}>
                  <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{c.currency}</span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.amount")} className="md:text-end">
                  <span className="block text-[12.5px] tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {Number(c.amount).toLocaleString(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2, numberingSystem: "latn" } as Intl.NumberFormatOptions)}
                  </span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.fx")} className="md:text-end">
                  <span className="block text-[12px] tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    {c.currency === "EGP" ? c.fxRate : "—"}
                  </span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.usd")} className="md:text-end">
                  <span className="block text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {formatUsd(chargeUsd(c), locale)}
                  </span>
                </Cell>
                <Cell label={tic(locale, "icx.d.col.method")}>
                  <span className="block truncate text-[12px] font-semibold text-[var(--am-text-secondary)]">
                    {methodLabel(locale, draft.method === "manual" ? "manual" : effectiveChargeMethod({ allocationMethod: c.method || null }, draft.method))}
                  </span>
                </Cell>
              </li>
            ))}
          </ul>
          <div className={cn("grid grid-cols-2 items-center gap-2 border-t border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] px-3.5 py-2.5", CHARGE_GRID)}>
            <span className="text-[12.5px] font-extrabold text-[var(--am-text-primary)] md:col-span-6">
              {tic(locale, "icx.d.total")} · {formatCount(draft.charges.length, locale)}
            </span>
            <span className="text-end text-[14px] font-extrabold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
              {formatUsd(totalUsd, locale)}
            </span>
            <span className="hidden md:block" aria-hidden />
          </div>
        </div>
      )}

      {draft.notes ? (
        <div className="border-t border-[var(--am-border-default)] px-3.5 py-3">
          <p className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.d.notes")}</p>
          <p className="mt-1 whitespace-pre-line text-[12.5px] text-[var(--am-text-primary)]">{draft.notes}</p>
        </div>
      ) : null}
    </DashboardCard>
  );
}

/* ─────────────────────────── Manual shares ─────────────────────────── */

function ManualSharesCard({
  shipment,
  draft,
  totalUsd,
}: {
  shipment: ImportShipmentRecord;
  draft: WorksheetDraft;
  totalUsd: number;
}) {
  const { locale } = useLocale();
  const items = useItems();
  const allocated = shipment.lines.reduce((s, l) => s + (Number(draft.manual[l.itemId]) || 0), 0);
  const remaining = Math.round((totalUsd - allocated) * 100) / 100;
  const balanced = Math.abs(remaining) <= 0.01;

  return (
    <DashboardCard
      title={tic(locale, "icx.d.manual")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-col gap-3 p-3.5"
      action={
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums",
            balanced
              ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
              : "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
          )}
        >
          {balanced ? (
            tic(locale, "icx.d.manualBalanced")
          ) : (
            <>
              {tic(locale, "icx.d.manualRemaining")}: <span dir="ltr">{formatUsd(remaining, locale)}</span>
            </>
          )}
        </span>
      }
    >
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {shipment.lines.map((l) => {
          const item = items.find((i) => i.id === l.itemId);
          return (
            <li key={l.itemId} className="flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {item?.itemCode ?? l.itemId}
                </span>
                <span className="block truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                  {formatCount(l.quantity, locale)} × {formatUsd(l.unitCost, locale)}
                </span>
              </span>
              <span className="text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                {formatUsd(Number(draft.manual[l.itemId]) || 0, locale)}
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}

/* ─────────────────────────── Allocation table ─────────────────────────── */

function AllocationCard({
  preview,
  error,
  kindByChargeId,
  frozen,
}: {
  preview: ImportCostAllocationPreview | null;
  error: string | null;
  kindByChargeId: Map<string, ImportCostChargeKind>;
  frozen: boolean;
}) {
  const { locale } = useLocale();
  const items = useItems();
  const kinds = IMPORT_COST_CHARGE_KINDS.filter((k) => [...kindByChargeId.values()].includes(k));

  const lineKinds = (shares: Record<string, number> | undefined) => {
    const out: Partial<Record<ImportCostChargeKind, number>> = {};
    for (const [id, amount] of Object.entries(shares ?? {})) {
      const kind = kindByChargeId.get(id);
      if (kind) out[kind] = (out[kind] ?? 0) + amount;
    }
    return out;
  };

  const totals = preview
    ? preview.lines.reduce(
        (acc, l) => {
          acc.goods += l.quantity * l.unitCost;
          acc.share += l.shareTotal;
          acc.qty += l.quantity;
          acc.weight += (l.weightKg ?? 0) * l.quantity;
          const lk = lineKinds(l.chargeShares);
          for (const k of kinds) acc.kinds[k] = (acc.kinds[k] ?? 0) + (lk[k] ?? 0);
          return acc;
        },
        { goods: 0, share: 0, qty: 0, weight: 0, kinds: {} as Partial<Record<ImportCostChargeKind, number>> },
      )
    : null;
  const diff = preview ? Math.round((preview.totalAllocated - preview.totalCharges) * 100) / 100 : 0;

  return (
    <DashboardCard
      title={tic(locale, "icx.d.preview")}
      icon={<ListChecks className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-col p-0"
      action={
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
            frozen
              ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]"
              : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
          )}
        >
          {frozen ? <BadgeCheck className="size-3.5" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
          {tic(locale, frozen ? "icx.d.previewFrozen" : "icx.d.previewDraft")}
        </span>
      }
    >
      {!preview ? (
        error && error !== "no-charges" ? (
          <div className="flex items-start gap-2 px-4 py-8 text-[13px] font-medium text-[var(--am-warning-600)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {importCostsErrorMessage(locale, { code: error })}
          </div>
        ) : (
          <EmptyState icon={ListChecks} label={tic(locale, "icx.d.breakdownEmpty")} />
        )
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="am-table w-full text-[12.5px]" style={{ minWidth: `${700 + kinds.length * 96}px` }}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tic(locale, "icx.d.col.item")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.qty")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.weight")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.goods")}</th>
                  {kinds.map((k) => (
                    <th key={k} className={cn(TH, "text-end")}>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: CHARGE_KIND_COLORS[k] }} aria-hidden />
                        {chargeKindLabel(locale, k)}
                      </span>
                    </th>
                  ))}
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.share")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.unitCost")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.landedUnit")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.uplift")}</th>
                  <th className={cn(TH, "text-end")}>{tic(locale, "icx.d.col.catalog")}</th>
                </tr>
              </thead>
              <tbody>
                {preview.lines.map((l) => {
                  const item = items.find((i) => i.id === l.itemId);
                  const lk = lineKinds(l.chargeShares);
                  const goods = l.quantity * l.unitCost;
                  const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : "";
                  return (
                    <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                      <td className="px-3 py-2.5">
                        {item ? (
                          <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring group flex min-w-0 items-center gap-2 rounded">
                            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
                              <Package className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                                {item.itemCode}
                              </span>
                              <span className="block max-w-[200px] truncate text-[11px] text-[var(--am-text-muted)]">{name}</span>
                            </span>
                          </Link>
                        ) : (
                          <span className="font-mono" dir="ltr">
                            {l.itemId}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(l.quantity, locale)}</td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]">
                        {l.weightKg ? formatCount(Math.round(l.weightKg * l.quantity * 100) / 100, locale) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {formatUsd(goods, locale)}
                      </td>
                      {kinds.map((k) => (
                        <td key={k} className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                          {formatUsd(lk[k] ?? 0, locale)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                        {formatUsd(l.shareTotal, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatUsd(l.unitCost, locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatUsd(l.allocatedUnitCost, locale, 4)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-warning-600)]" dir="ltr">
                        {formatPct(upliftPct(l.shareTotal, goods), locale)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {item?.lastLandedCostUsd != null ? formatUsd(item.lastLandedCostUsd, locale, 4) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {totals ? (
                <tfoot>
                  <tr className="border-t-2 border-[var(--am-border-default)] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))] font-extrabold">
                    <td className="px-3 py-2.5 text-[var(--am-text-primary)]">{tic(locale, "icx.d.total")}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(totals.qty, locale)}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums">{totals.weight ? formatCount(Math.round(totals.weight * 100) / 100, locale) : "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                      {formatUsd(totals.goods, locale)}
                    </td>
                    {kinds.map((k) => (
                      <td key={k} className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatUsd(totals.kinds[k] ?? 0, locale)}
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                      {formatUsd(totals.share, locale)}
                    </td>
                    <td className="px-3 py-2.5" />
                    <td className="px-3 py-2.5" />
                    <td className="whitespace-nowrap px-3 py-2.5 text-end tabular-nums text-[var(--am-warning-600)]" dir="ltr">
                      {formatPct(upliftPct(totals.share, totals.goods), locale)}
                    </td>
                    <td className="px-3 py-2.5" />
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-[12px]">
            <span className="font-semibold text-[var(--am-text-secondary)]">{tic(locale, "icx.d.balance")}</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-bold tabular-nums",
                Math.abs(diff) <= 0.01 ? "text-[var(--am-success-600)]" : "text-[var(--am-danger-600)]",
              )}
              dir="ltr"
            >
              {Math.abs(diff) <= 0.01 ? <CheckCircle2 className="size-3.5" aria-hidden /> : <CircleAlert className="size-3.5" aria-hidden />}
              {formatUsd(preview.totalAllocated, locale)} / {formatUsd(preview.totalCharges, locale)}
            </span>
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Receive & stock ─────────────────────────── */

function ReceiveCard({ shipment }: { shipment: ImportShipmentRecord }) {
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const warehouses = useWarehouses();
  const active = warehouses.filter((w) => w.status === "active");
  const [warehouseId, setWarehouseId] = useState("");
  const resolved = warehouseId && active.some((w) => w.id === warehouseId) ? warehouseId : (active[0]?.id ?? "");
  const posted = Boolean(shipment.stockPostedAt);
  const postedWh = warehouses.find((w) => w.id === shipment.stockPostedWarehouseId);

  function goGr() {
    if (!resolved) return toast.push(tic(locale, "icx.d.noWarehouse"), "error");
    try {
      const draft = prepareImportShipmentGrDraft(shipment.id, resolved);
      toast.push(tic(locale, "icx.toast.grDraft"));
      router.push(`/goods-receipts?po=${encodeURIComponent(draft.purchaseOrderId)}`);
    } catch (e) {
      toast.push(importCostsErrorMessage(locale, e), "error");
    }
  }

  function post() {
    if (!resolved) return toast.push(tic(locale, "icx.d.noWarehouse"), "error");
    try {
      postImportShipmentReceipt(shipment.id, resolved);
      toast.push(tic(locale, "icx.toast.stockPosted"));
    } catch (e) {
      const code = e instanceof ImportShipmentError ? e.code : "";
      if (code === "use-goods-receipt") {
        toast.push(tic(locale, "icx.toast.useGoodsReceipt"), "error");
        return;
      }
      toast.push(code === "already-posted" ? tic(locale, "icx.toast.stockAlready") : importCostsErrorMessage(locale, e), "error");
    }
  }

  return (
    <DashboardCard
      title={tic(locale, "icx.d.receive")}
      icon={<Warehouse className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-wrap items-end gap-3 p-3.5"
    >
      {posted ? (
        <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--am-success-600)]">
          <PackageCheck className="size-4" aria-hidden />
          {tic(locale, "icx.d.stockPosted")}
          <span className="font-medium text-[var(--am-text-secondary)]">
            · {postedWh ? (locale === "ar" ? postedWh.nameAr : postedWh.nameEn) : "—"} · {formatDateTime(shipment.stockPostedAt!, locale)}
          </span>
        </p>
      ) : (
        <>
          <label className="flex min-w-[min(100%,16rem)] flex-1 flex-col gap-1.5 sm:max-w-sm">
            <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.d.warehouse")}</span>
            <EntitySelect
              quickCreate="warehouse"
              className={FIELD_CLASS}
              label={tic(locale, "icx.d.warehouse")}
              value={resolved}
              onChange={setWarehouseId}
              disabled={active.length === 0}
              options={
                active.length
                  ? active.map((w) => ({
                      id: w.id,
                      label: locale === "ar" ? w.nameAr : w.nameEn,
                      secondary: w.code,
                      keywords: `${w.nameEn} ${w.nameAr} ${w.code}`,
                    }))
                  : [{ id: "", label: tic(locale, "icx.d.noWarehouse") }]
              }
              searchPlaceholder={tic(locale, "icx.d.warehouse")}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {shipment.purchaseOrderId ? (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={goGr} disabled={!resolved}>
                <ClipboardCheck className="size-4" aria-hidden />
                {tic(locale, "icx.d.grDraft")}
              </button>
            ) : (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={post} disabled={!resolved}>
                <PackageCheck className="size-4" aria-hidden />
                {tic(locale, "icx.d.postStock")}
              </button>
            )}
          </div>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page body ─────────────────────────── */

type DialogKind = "return" | "approve" | "delete" | null;

function WorksheetBody({ record, shipment }: { record: ImportCostRecord; shipment: ImportShipmentRecord | undefined }) {
  const { locale, dir } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const supplierList = useSuppliers();
  const items = useItems();
  const status = importCostStatus(record);
  const editable = status === "draft";
  const draft = draftFromRecord(record, locale);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [returnNote, setReturnNote] = useState("");

  const supplier = supplierList.find((s) => s.id === shipment?.supplierId);
  const supplierName = supplier ? (locale === "ar" ? supplier.nameAr || supplier.nameEn : supplier.nameEn || supplier.nameAr) : shipment?.supplierId;

  // Live allocation (draft / review) or the frozen allocation (approved).
  const allocationInput = draftAllocationInput(draft);
  const totalUsd = allocationInput.charges.reduce((s, c) => s + c.amount, 0);
  const frozen = status === "approved" && Boolean(record.allocationSnapshot?.length);
  const live = tryAllocation(shipment, allocationInput);
  const preview: ImportCostAllocationPreview | null = frozen
    ? {
        shipmentId: record.shipmentId,
        method: record.allocationMethod,
        totalCharges: record.allocationTotalCharges,
        totalAllocated: record.allocationTotalAllocated,
        lines: record.allocationSnapshot!,
      }
    : live.preview;
  const kindByChargeId = new Map<string, ImportCostChargeKind>(
    frozen ? record.charges.map((c) => [c.id, c.kind] as const) : draft.charges.map((c) => [c.key, c.kind] as const),
  );

  const goods = shipmentGoodsValue(shipment);
  const charges = frozen ? record.allocationTotalCharges : totalUsd;
  const units = shipment?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const mixed = draft.method !== "manual" && draft.charges.some((c) => c.method && c.method !== draft.method);

  const byKind = IMPORT_COST_CHARGE_KINDS.map((k) => ({
    kind: k,
    amount: draft.charges.filter((c) => c.kind === k).reduce((s, c) => s + chargeUsd(c), 0),
  })).filter((k) => k.amount > 0);

  /* ── actions ── */

  function submit() {
    if (live.error) {
      toast.push(importCostsErrorMessage(locale, { code: live.error }), "error");
      return;
    }
    try {
      submitImportCostForReview(record.id);
      toast.push(tic(locale, "icx.d.submitted"));
    } catch (e) {
      toast.push(importCostsErrorMessage(locale, e), "error");
    }
  }

  function confirmDialog() {
    try {
      if (dialog === "return") {
        returnImportCostForRevision(record.id, returnNote);
        toast.push(tic(locale, "icx.d.returned"));
      } else if (dialog === "approve") {
        approveImportCostAllocation(record.shipmentId);
        toast.push(tic(locale, "icx.d.approved"));
      } else if (dialog === "delete") {
        deleteImportCostDraft(record.id);
        toast.push(tic(locale, "icx.d.deleted"));
        router.push("/import-costs");
      }
      setDialog(null);
      setReturnNote("");
    } catch (e) {
      toast.push(importCostsErrorMessage(locale, e), "error");
    }
  }

  const number = shipment?.number ?? record.shipmentId;

  const kpis = [
    { id: "goods", icon: Package, tone: "blue" as const, label: tic(locale, "icx.d.kpi.goods"), value: formatUsd(goods, locale, 0), footer: tic(locale, "icx.d.kpi.goodsFoot") },
    {
      id: "charges",
      icon: Coins,
      tone: "purple" as const,
      label: tic(locale, "icx.d.kpi.charges"),
      value: formatUsd(charges, locale, 0),
      footer: `${formatCount(draft.charges.length, locale)} ${tic(locale, "icx.d.kpi.chargesFoot")}`,
    },
    { id: "landed", icon: Layers, tone: "green" as const, label: tic(locale, "icx.d.kpi.landed"), value: formatUsd(goods + charges, locale, 0), footer: tic(locale, "icx.d.kpi.landedFoot") },
    { id: "uplift", icon: TrendingUp, tone: "orange" as const, label: tic(locale, "icx.d.kpi.uplift"), value: formatPct(upliftPct(charges, goods), locale), footer: tic(locale, "icx.d.kpi.upliftFoot") },
    {
      id: "items",
      icon: Hash,
      tone: "blue" as const,
      label: tic(locale, "icx.d.kpi.items"),
      value: formatCount(shipment?.lines.length ?? 0, locale),
      footer: `${formatCount(units, locale)} ${tic(locale, "icx.d.kpi.itemsFoot")}`,
    },
    {
      id: "method",
      icon: Scale,
      tone: "purple" as const,
      label: tic(locale, "icx.d.kpi.method"),
      value: methodLabel(locale, draft.method),
      footer: tic(locale, mixed ? "icx.d.kpi.methodFoot" : "icx.d.kpi.methodSingle"),
    },
  ];

  const history = [...(record.history ?? [])].reverse();

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/import-costs" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tic(locale, "icx.d.back")}
              </Link>
            }
            title={
              <span className="flex flex-wrap items-baseline gap-x-2">
                {tic(locale, "icx.d.worksheet")}
                <span dir="ltr">{number}</span>
              </span>
            }
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      status === "approved" ? "bg-emerald-300" : status === "pending_review" ? "bg-amber-300" : "bg-white/70",
                    )}
                    aria-hidden
                  />
                  {statusLabel(locale, status)}
                </span>
                <span className="text-white/85">{supplierName}</span>
                {shipment?.container.containerNumber ? (
                  <span className="text-white/70" dir="ltr">
                    {shipment.container.containerNumber}
                  </span>
                ) : null}
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <FileSpreadsheet className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                {shipment ? (
                  <Link href={importShipmentDetailsHref(shipment.id)} className={BANNER_GHOST_BUTTON_CLASS}>
                    <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                    <span className="max-lg:sr-only">{tic(locale, "icx.d.openShipment")}</span>
                  </Link>
                ) : null}
                {status === "draft" ? (
                  <>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("delete")} aria-label={tic(locale, "icx.d.delete")}>
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                      <Pencil className="size-3.5" aria-hidden />
                      <span className="max-md:sr-only">{tic(locale, "icx.d.edit")}</span>
                    </button>
                    <button type="button" className={BANNER_BUTTON_CLASS} onClick={submit} disabled={totalUsd <= 0}>
                      <Send className="size-3.5 rtl:-scale-x-100" aria-hidden />
                      <span className="max-sm:sr-only">{tic(locale, "icx.d.submit")}</span>
                    </button>
                  </>
                ) : null}
                {status === "pending_review" ? (
                  <>
                    <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setDialog("return")}>
                      <CornerUpLeft className="size-3.5" aria-hidden />
                      <span className="max-md:sr-only">{tic(locale, "icx.d.return")}</span>
                    </button>
                    <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setDialog("approve")}>
                      <BadgeCheck className="size-4" aria-hidden />
                      <span className="max-sm:sr-only">{tic(locale, "icx.d.approve")}</span>
                    </button>
                  </>
                ) : null}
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

        <StageTrack record={record} status={status} />

        {status === "draft" && record.returnNote ? (
          <div
            role="status"
            className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px]"
          >
            <CornerUpLeft className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
            <span>
              <span className="font-bold text-[var(--am-text-primary)]">{tic(locale, "icx.d.returnNote")}: </span>
              <span className="text-[var(--am-text-primary)]">{record.returnNote}</span>
            </span>
          </div>
        ) : null}
        {status !== "draft" ? (
          <p className="relative z-[1] flex items-center gap-2 text-[12px] font-medium text-[var(--am-text-secondary)]">
            <CircleAlert className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
            {tic(locale, status === "approved" ? "icx.d.locked" : "icx.d.reviewLocked")}
          </p>
        ) : null}

        <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
          {/* Shipment (Annex 01 §6.2) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tic(locale, "icx.d.shipment")} icon={<Ship className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
              {shipment ? (
                <div className="grid grid-cols-1 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0 sm:gap-x-3">
                  <InfoRow icon={Building2} label={tic(locale, "icx.d.supplier")} value={supplierName} />
                  <InfoRow
                    icon={Hash}
                    label={tic(locale, "icx.d.po")}
                    value={
                      shipment.purchaseOrderId ? (
                        <Link href={purchaseDocumentRef(shipment.purchaseOrderId)!.href} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                          {purchaseDocumentRef(shipment.purchaseOrderId)!.number}
                        </Link>
                      ) : (
                        "—"
                      )
                    }
                  />
                  <InfoRow icon={Package} label={tic(locale, "icx.d.container")} value={shipment.container.containerNumber} ltr />
                  <InfoRow icon={Anchor} label={tic(locale, "icx.d.carrier")} value={shipment.container.shippingCompany} />
                  <InfoRow
                    icon={MapPin}
                    label={tic(locale, "icx.d.route")}
                    value={shipment.container.loadingPort || shipment.container.arrivalPort ? `${shipment.container.loadingPort || "—"} → ${shipment.container.arrivalPort || "—"}` : ""}
                  />
                  <InfoRow
                    icon={CalendarClock}
                    label={tic(locale, "icx.d.arrival")}
                    value={
                      shipment.actualArrivalDate
                        ? formatIsoDate(shipment.actualArrivalDate, locale)
                        : shipment.expectedArrivalDate
                          ? `${formatIsoDate(shipment.expectedArrivalDate, locale)} (${tic(locale, "icx.d.expected")})`
                          : ""
                    }
                  />
                  <InfoRow icon={Ship} label={tic(locale, "icx.d.shipmentStatus")} value={tif(locale, `ish.status.${shipment.status}` as ImportFinanceKey)} />
                  <InfoRow icon={CalendarClock} label={tic(locale, "icx.d.shipDate")} value={shipment.shipDate ? formatIsoDate(shipment.shipDate, locale) : ""} />
                </div>
              ) : (
                <EmptyState icon={Ship} label={tic(locale, "icx.err.unknown-shipment")} />
              )}
            </DashboardCard>
          </div>

          {/* Cost structure */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard
              title={tic(locale, "icx.d.breakdown")}
              icon={<PieIcon className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0"
              bodyClassName="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3"
            >
              {byKind.length === 0 ? (
                <EmptyState icon={PieIcon} label={tic(locale, "icx.d.breakdownEmpty")} />
              ) : (
                <>
                  <DonutChartPanel
                    data={byKind.map((k) => ({ id: k.kind, name: chargeKindLabel(locale, k.kind), value: k.amount, color: CHARGE_KIND_COLORS[k.kind] }))}
                    legendItems={byKind.map((k) => ({
                      id: k.kind,
                      label: chargeKindLabel(locale, k.kind),
                      color: CHARGE_KIND_COLORS[k.kind],
                      value: <span dir="ltr">{formatUsd(k.amount, locale, 0)}</span>,
                    }))}
                    centerPrimary={formatUsd(totalUsd, locale, 0)}
                    centerSecondary={tic(locale, "icx.mix.center")}
                    tooltipFormatter={(v) => formatUsd(v, locale)}
                    size="sm"
                    legendStart
                    fillHeight
                    className="min-h-0 w-full flex-1"
                  />
                  <div>
                    <div className="flex items-baseline justify-between text-[11.5px]">
                      <span className="font-semibold text-[var(--am-text-secondary)]">{tic(locale, "icx.charge.goods")}</span>
                      <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                        {formatPct(goods + totalUsd > 0 ? (goods / (goods + totalUsd)) * 100 : null, locale)}
                      </span>
                    </div>
                    <span className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                      <span className="h-full bg-[var(--am-navy-800)]" style={{ width: `${goods + totalUsd > 0 ? (goods / (goods + totalUsd)) * 100 : 0}%` }} />
                      {byKind.map((k) => (
                        <span key={k.kind} className="h-full" style={{ width: `${(k.amount / (goods + totalUsd)) * 100}%`, background: CHARGE_KIND_COLORS[k.kind] }} />
                      ))}
                    </span>
                  </div>
                </>
              )}
            </DashboardCard>
          </div>

          {/* Allocation record (§33) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard
              title={tic(locale, "icx.d.history")}
              icon={<History className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0"
              bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto p-0 lg:max-h-[320px]"
            >
              {history.length === 0 ? (
                <EmptyState icon={History} label={tic(locale, "icx.d.historyEmpty")} />
              ) : (
                <ul className="divide-y divide-[var(--am-border-default)]">
                  {history.map((e) => {
                    const st = EVENT_STYLE[e.kind];
                    const Icon = st.icon;
                    return (
                      <li key={e.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                        <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]", st.tone)} aria-hidden>
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{tic(locale, `icx.d.ev.${e.kind}` as ImportCostsKey)}</p>
                          <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(e.at, locale)}</p>
                          <p className="truncate text-[11px] text-[var(--am-text-secondary)]">
                            {personName(locale, e.actorNameEn, e.actorNameAr)} · {personName(locale, e.actorRoleEn, e.actorRoleAr)}
                          </p>
                          {e.totalCharges != null || e.method ? (
                            <p className="text-[11px] text-[var(--am-text-secondary)]">
                              {e.totalCharges != null ? (
                                <span className="font-semibold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                                  {formatUsd(e.totalCharges, locale)}
                                </span>
                              ) : null}
                              {e.method ? ` · ${methodLabel(locale, e.method)}` : ""}
                            </p>
                          ) : null}
                          {e.note ? <p className="mt-1 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-[11.5px] text-[var(--am-text-primary)]">{e.note}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </DashboardCard>
          </div>
        </div>

        <ChargesCard draft={draft} totalUsd={totalUsd} onEdit={editable ? () => setEditOpen(true) : undefined} />

        {draft.method === "manual" && shipment ? <ManualSharesCard shipment={shipment} draft={draft} totalUsd={totalUsd} /> : null}

        <AllocationCard preview={preview} error={frozen ? null : live.error} kindByChargeId={kindByChargeId} frozen={frozen} />

        {shipment && shipment.status !== "cancelled" ? <ReceiveCard shipment={shipment} /> : null}
      </div>

      <ImportCostFormDialog open={editOpen && editable} editing={record} onClose={() => setEditOpen(false)} />

      <ModalDialog
        open={dialog != null}
        onClose={() => setDialog(null)}
        title={tic(locale, dialog === "return" ? "icx.d.returnTitle" : dialog === "delete" ? "icx.d.deleteTitle" : "icx.d.approveTitle")}
        variant="brand"
        icon={
          dialog === "return" ? (
            <CornerUpLeft className="size-5" aria-hidden />
          ) : dialog === "delete" ? (
            <Trash2 className="size-5" aria-hidden />
          ) : (
            <BadgeCheck className="size-5" aria-hidden />
          )
        }
        subtitle={<span dir="ltr">{number}</span>}
        size="md"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tic(locale, "icx.cancel")}
            </button>
            <button
              type="button"
              className={cn("am-btn am-focus-ring", dialog === "delete" ? "am-btn--danger" : "am-btn--primary")}
              onClick={confirmDialog}
              disabled={dialog === "return" && !returnNote.trim()}
            >
              {tic(locale, "icx.d.confirm")}
            </button>
          </div>
        }
      >
        {dialog === "return" ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tic(locale, "icx.d.returnReason")}</span>
            <textarea
              className={cn(FIELD_CLASS, "min-h-[96px] resize-y")}
              value={returnNote}
              placeholder={tic(locale, "icx.d.returnPlaceholder")}
              onChange={(e) => setReturnNote(e.target.value)}
              autoFocus
            />
          </label>
        ) : dialog === "approve" ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-[var(--am-text-secondary)]">{tic(locale, "icx.d.approveBody")}</p>
            <dl className="grid grid-cols-3 gap-2">
              {[
                [tic(locale, "icx.d.kpi.goods"), formatUsd(goods, locale, 0)],
                [tic(locale, "icx.d.kpi.charges"), formatUsd(totalUsd, locale, 0)],
                [tic(locale, "icx.d.kpi.uplift"), formatPct(upliftPct(totalUsd, goods), locale)],
              ].map(([l, v]) => (
                <div key={l} className="min-w-0 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
                  <dt className="truncate text-[11px] text-[var(--am-text-muted)]">{l}</dt>
                  <dd className="truncate text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[11.5px] text-[var(--am-text-muted)]">
              {formatCount(items.filter((i) => shipment?.lines.some((l) => l.itemId === i.id)).length, locale)} {tic(locale, "icx.d.kpi.items")}
            </p>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--am-text-secondary)]">{tic(locale, "icx.d.deleteBody")}</p>
        )}
      </ModalDialog>
    </PageFrame>
  );
}

function DetailsInner({ costId }: { costId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const hydrated = useImportCostsHydrated();
  const persona = useDemoPersona();
  const costs = useImportCosts();
  const shipments = useImportShipments();

  if (!mounted || !hydrated) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  if (!canViewCostClass("item_cost", persona)) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <RestrictedState />
      </PageFrame>
    );
  }

  const record = costs.find((c) => c.id === costId);
  if (!record) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={FileSpreadsheet} label={tic(locale, "icx.d.notFound")} />
        <Link href="/import-costs" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tic(locale, "icx.d.back")}
        </Link>
      </PageFrame>
    );
  }
  const shipment = shipments.find((s) => s.id === record.shipmentId);
  // Remount the editor whenever the stored worksheet changes (save / workflow step).
  return <WorksheetBody key={`${record.id}:${record.updatedAt}`} record={record} shipment={shipment} />;
}

export function ImportCostDetails({ costId }: { costId: string }) {
  return (
    <ToastProvider>
      <DetailsInner costId={costId} />
    </ToastProvider>
  );
}

