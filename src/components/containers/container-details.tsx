"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Boxes,
  Building2,
  CalendarClock,
  CircleAlert,
  ClipboardCheck,
  Coins,
  Container as ContainerIcon,
  FileText,
  Flag,
  Hash,
  History,
  Landmark,
  Layers,
  Lock,
  MapPin,
  NotebookPen,
  Package,
  PackageCheck,
  Pencil,
  Receipt,
  Scale,
  Ship,
  Stamp,
  TrendingUp,
  Warehouse,
} from "lucide-react";

import { ContainerFormDialog } from "@/components/containers/container-form-dialog";
import {
  EmptyState,
  formatPct,
  formatQty,
  formatUsd,
  HonestyNote,
  INPUT,
  personName,
  STAGE_COLORS,
  STAGE_ICONS,
  StageBadge,
  stageLabel,
  StageStepper,
  TH,
  THEAD,
} from "@/components/containers/containers-shared";
import { CHARGE_KIND_COLORS, chargeKindLabel, ImportCostStatusBadge, methodLabel } from "@/components/import-costs/import-costs-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { EntitySelect } from "@/components/forms/entity-select";
import { PageFrame } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { containersErrorMessage, tcn, type ContainersKey } from "@/i18n/containers-hub";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { importCostStatus, useImportCosts } from "@/lib/import-costs-store";
import {
  customsStatusOf,
  nextStageOptions,
  resolveShipmentStage,
  stageIndex,
  type StageBlockReason,
} from "@/lib/import-shipment-stages";
import { buildShipmentRow, type ShipmentRow } from "@/lib/import-shipments-overview";
import {
  advanceImportShipmentStage,
  getImportShipmentById,
  postImportShipmentReceipt,
  prepareImportShipmentGrDraft,
  setImportShipmentStatus,
  useImportShipments,
} from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import {
  goodsReceiptsHref,
  importCostDetailsHref,
  importShipmentDetailsHref,
  itemDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { ImportCostChargeKind, ImportCostRecord } from "@/types/import-cost";
import type { ImportShipmentRecord, ImportShipmentStage } from "@/types/import-shipment";

const CUSTOMS_TONE = {
  not_started: "var(--am-text-muted)",
  awaiting: "var(--am-chart-secondary)",
  in_progress: "var(--am-warning-600)",
  cleared: "var(--am-success-600)",
} as const;

/* ─────────────────────────── Small pieces ─────────────────────────── */

function InfoRow({ icon: Icon, label, value, ltr }: { icon: typeof Ship; label: string; value: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 py-2">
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

function MiniStat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2">
      <dt className="truncate text-[11px] text-[var(--am-text-muted)]">{label}</dt>
      <dd className="truncate text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" style={tone ? { color: tone } : undefined} dir="ltr">
        {value}
      </dd>
    </div>
  );
}

function dayDiff(from: string, to: string) {
  return Math.round((Date.parse(`${to.slice(0, 10)}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

/* ─────────────────────────── Route & schedule ─────────────────────────── */

function RouteCard({ shipment, row, stage }: { shipment: ImportShipmentRecord; row: ShipmentRow; stage: ImportShipmentStage }) {
  const { locale } = useLocale();
  const c = shipment.container;
  const today = todayIsoDate();
  const arrived = stageIndex(stage) >= stageIndex("at_port");
  let progress = arrived ? 100 : 0;
  if (!arrived && shipment.shipDate && shipment.expectedArrivalDate && stageIndex(stage) >= stageIndex("in_transit")) {
    const span = Math.max(1, dayDiff(shipment.shipDate, shipment.expectedArrivalDate));
    progress = Math.min(96, Math.max(4, (dayDiff(shipment.shipDate, today) / span) * 100));
  }
  const color = row.delayed ? "var(--am-danger-600)" : STAGE_COLORS[stage];
  return (
    <DashboardCard title={tcn(locale, "cnt.d.route")} icon={<MapPin className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-col gap-3 p-3.5">
      <div className="rounded-[12px] bg-[linear-gradient(135deg,color-mix(in_srgb,var(--am-navy-900)_92%,transparent),color-mix(in_srgb,var(--am-blue-700)_80%,transparent))] p-3.5 text-white">
        <div className="flex items-start justify-between gap-3 text-[11px] text-white/70">
          <span>{tcn(locale, "cnt.d.f.origin")}</span>
          <span className="text-end">{tcn(locale, "cnt.d.f.destination")}</span>
        </div>
        <div className="mt-0.5 flex items-start justify-between gap-3">
          <span className="min-w-0 truncate text-[15px] font-extrabold">{c.loadingPort || "—"}</span>
          <span className="min-w-0 truncate text-end text-[15px] font-extrabold">{c.arrivalPort || "—"}</span>
        </div>
        <div className="relative mt-3 h-6" aria-hidden>
          <span className="absolute inset-x-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/20" />
          <span className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white ltr:left-1 rtl:right-1" style={{ width: `calc(${progress}% - 0.5rem)` }} />
          <span className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-white ltr:left-0 rtl:right-0" />
          <span className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full border-2 border-white bg-transparent ltr:right-0 rtl:left-0" />
          <span
            className="absolute top-1/2 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md ltr:-translate-x-1/2 rtl:translate-x-1/2"
            style={{ insetInlineStart: `${progress}%`, color }}
          >
            <Ship className="size-3.5 rtl:-scale-x-100" />
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/80">
          <span dir="ltr">{shipment.shipDate ? formatIsoDate(shipment.shipDate, locale) : "—"}</span>
          {row.transitDays != null ? (
            <span className="rounded-full bg-white/15 px-2 py-0.5 font-bold">
              {formatCount(row.transitDays, locale)} {tcn(locale, "cnt.d.kpi.transit")}
            </span>
          ) : null}
          <span dir="ltr">
            {shipment.actualArrivalDate
              ? formatIsoDate(shipment.actualArrivalDate, locale)
              : shipment.expectedArrivalDate
                ? formatIsoDate(shipment.expectedArrivalDate, locale)
                : "—"}
          </span>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <MiniStat label={tcn(locale, "cnt.d.f.eta")} value={shipment.expectedArrivalDate ? formatIsoDate(shipment.expectedArrivalDate, locale) : "—"} />
        <MiniStat
          label={tcn(locale, "cnt.d.f.actual")}
          value={shipment.actualArrivalDate ? formatIsoDate(shipment.actualArrivalDate, locale) : "—"}
          tone={shipment.actualArrivalDate ? "var(--am-success-600)" : undefined}
        />
      </dl>
      <div className="grid grid-cols-1 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0 sm:gap-x-3">
        <InfoRow icon={Anchor} label={tcn(locale, "cnt.d.f.carrier")} value={c.shippingCompany} />
        <InfoRow icon={Ship} label={tcn(locale, "cnt.d.f.vessel")} value={c.vesselName} />
      </div>
    </DashboardCard>
  );
}

/* ─────────────────────────── Status history (TA2-CSM-02-02) ─────────────────────────── */

function HistoryCard({ shipment }: { shipment: ImportShipmentRecord }) {
  const { locale } = useLocale();
  const entries = [...(shipment.statusHistory ?? [])].reverse();
  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.history")}
      icon={<History className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto p-0 lg:max-h-[440px]"
    >
      {entries.length === 0 ? (
        <EmptyState icon={History} label={tcn(locale, "cnt.d.historyEmpty")} />
      ) : (
        <ol className="relative px-3.5 py-3">
          {entries.map((e, i) => {
            const cancelled = e.status === "cancelled";
            const stage = e.stage ?? resolveShipmentStage({ status: e.status, stage: undefined, stockPostedAt: null });
            const Icon = cancelled ? Ban : STAGE_ICONS[stage];
            const color = cancelled ? "var(--am-danger-600)" : STAGE_COLORS[stage];
            const first = i === entries.length - 1;
            return (
              <li key={`${e.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
                {i < entries.length - 1 ? <span className="absolute top-8 bottom-0 w-px bg-[var(--am-border-default)] ltr:left-[15px] rtl:right-[15px]" aria-hidden /> : null}
                <span className="relative z-[1] inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white" style={{ background: color }} aria-hidden>
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
                    {first && !cancelled ? `${tcn(locale, "cnt.d.ev.created")} · ` : ""}
                    {stageLabel(locale, cancelled ? "cancelled" : stage)}
                  </p>
                  <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]">
                    {formatDateTime(e.at, locale)}
                    {e.actorNameEn || e.actorNameAr ? ` · ${tcn(locale, "cnt.d.by")} ${personName(locale, e.actorNameEn, e.actorNameAr)}` : ""}
                  </p>
                  {e.note ? <p className="mt-1 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-[11.5px] text-[var(--am-text-primary)]">{e.note}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Contents (TA2-CSM-03) ─────────────────────────── */

function ContentsCard({ shipment, row, canCost }: { shipment: ImportShipmentRecord; row: ShipmentRow; canCost: boolean }) {
  const { locale } = useLocale();
  const items = useItems();
  const orders = usePurchaseOrders();
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const po = shipment.purchaseOrderId ? orders.find((o) => o.id === shipment.purchaseOrderId) : undefined;
  const progress = new Map(row.lines.map((l) => [l.itemId, l] as const));
  const receivedKnown = Boolean(shipment.stockPostedAt) || row.receivedUnits > 0;
  const money = (v: number, d = 2) => (canCost ? formatUsd(v, locale, d) : "•••");
  const totalWeight = shipment.lines.reduce((s, l) => s + l.quantity * l.weightKg, 0);
  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.contents")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
          {formatCount(shipment.lines.length, locale)} · {formatQty(row.units, locale)} {tcn(locale, "cnt.d.kpi.itemsFoot")}
        </span>
      }
    >
      {shipment.lines.length === 0 ? (
        <EmptyState icon={Package} label={tcn(locale, "cnt.d.c.empty")} />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="am-table w-full min-w-[980px] text-[12.5px]">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>{tcn(locale, "cnt.d.c.item")}</th>
                  <th className={TH}>{tcn(locale, "cnt.d.c.unit")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.expected")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.received")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.short")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.price")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.value")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.weight")}</th>
                  <th className={cn(TH, "text-end")}>{tcn(locale, "cnt.d.c.landed")}</th>
                </tr>
              </thead>
              <tbody>
                {shipment.lines.map((l) => {
                  const item = itemById.get(l.itemId);
                  const p = progress.get(l.itemId);
                  const short = p ? Math.max(0, -p.variance) : 0;
                  return (
                    <tr key={l.itemId} className="border-t border-[var(--am-border-default)]">
                      <td className="max-w-[260px] px-3 py-2.5">
                        {item ? (
                          <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring group block min-w-0 rounded">
                            <span className="block truncate font-mono font-bold text-[var(--am-blue-700)] group-hover:underline" dir="ltr">
                              {item.itemCode}
                            </span>
                            <span className="block truncate text-[11px] text-[var(--am-text-secondary)]">{locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr}</span>
                          </Link>
                        ) : (
                          <span className="font-mono" dir="ltr">
                            {l.itemId}
                          </span>
                        )}
                        {po ? (
                          <span className="block text-[10.5px] text-[var(--am-text-muted)]" dir="ltr">
                            {po.number}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{item?.unitOfMeasure || "—"}</td>
                      <td className="px-3 py-2.5 text-end font-semibold tabular-nums" dir="ltr">
                        {formatQty(l.quantity, locale, 2)}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {receivedKnown && p ? <span className="font-semibold text-[var(--am-success-600)]">{formatQty(p.received, locale, 2)}</span> : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {receivedKnown && short > 0 ? <span className="font-bold text-[var(--am-warning-600)]">{formatQty(short, locale, 2)}</span> : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {money(l.unitCost)}
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold tabular-nums" dir="ltr">
                        {money(l.quantity * l.unitCost)}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                        {l.weightKg ? `${formatQty(l.weightKg * l.quantity, locale, 1)} kg` : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                        {l.allocatedUnitCost != null ? money(l.allocatedUnitCost) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold">
                  <td className="px-3 py-2.5" colSpan={2}>
                    {tcn(locale, "cnt.d.c.total")}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {formatQty(row.units, locale, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-success-600)]" dir="ltr">
                    {receivedKnown ? formatQty(row.receivedUnits, locale, 2) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-warning-600)]" dir="ltr">
                    {receivedKnown && row.units - row.receivedUnits > 0 ? formatQty(row.units - row.receivedUnits, locale, 2) : "—"}
                  </td>
                  <td />
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {money(row.goodsValue)}
                  </td>
                  <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                    {totalWeight ? `${formatQty(totalWeight, locale, 1)} kg` : "—"}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
            {shipment.lines.map((l) => {
              const item = itemById.get(l.itemId);
              const p = progress.get(l.itemId);
              return (
                <li key={l.itemId} className="px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                        {item?.itemCode ?? l.itemId}
                      </p>
                      <p className="truncate text-[11px] text-[var(--am-text-secondary)]">{item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : ""}</p>
                    </div>
                    <span className="shrink-0 text-[12.5px] font-bold tabular-nums" dir="ltr">
                      {money(l.quantity * l.unitCost)}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.d.c.expected")}</p>
                      <p className="font-semibold tabular-nums">{formatQty(l.quantity, locale, 2)}</p>
                    </div>
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.d.c.received")}</p>
                      <p className="font-semibold tabular-nums text-[var(--am-success-600)]">{receivedKnown && p ? formatQty(p.received, locale, 2) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-[var(--am-text-muted)]">{tcn(locale, "cnt.d.c.landed")}</p>
                      <p className="font-semibold tabular-nums text-[var(--am-blue-700)]" dir="ltr">
                        {l.allocatedUnitCost != null ? money(l.allocatedUnitCost) : "—"}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="flex items-start gap-2 border-t border-[var(--am-border-default)] px-3.5 py-2.5 text-[11.5px] text-[var(--am-text-secondary)]">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
            {tcn(locale, "cnt.d.c.damagedNote")}
          </p>
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Costs (TA2-CSM-04) ─────────────────────────── */

function CostsCard({ shipment, row, cost, canCost }: { shipment: ImportShipmentRecord; row: ShipmentRow; cost: ImportCostRecord | undefined; canCost: boolean }) {
  const { locale } = useLocale();
  const total = row.goodsValue + row.charges;
  const byKind = new Map<ImportCostChargeKind, number>();
  for (const c of cost?.charges ?? []) byKind.set(c.kind, (byKind.get(c.kind) ?? 0) + c.amount);
  const kinds = [...byKind.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, row.goodsValue, ...kinds.map(([, v]) => v));
  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.costs")}
      icon={<Coins className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={cost ? <ImportCostStatusBadge status={importCostStatus(cost)} /> : null}
    >
      {!canCost ? (
        <EmptyState icon={Lock} label={tcn(locale, "cnt.masked")} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label={tcn(locale, "cnt.d.costs.total")} value={formatUsd(total, locale)} />
            <MiniStat label={tcn(locale, "cnt.d.costs.perUnit")} value={row.units > 0 ? formatUsd(total / row.units, locale, 2) : "—"} />
            <MiniStat label={tcn(locale, "cnt.d.costs.perLine")} value={row.lineCount > 0 ? formatUsd(total / row.lineCount, locale) : "—"} />
            <MiniStat label={tcn(locale, "cnt.d.costs.method")} value={cost ? methodLabel(locale, cost.allocationMethod) : "—"} />
          </dl>
          <ul className="flex flex-col gap-2">
            <li>
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--am-text-primary)]">
                  <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
                  {tcn(locale, "cnt.d.costs.purchase")}
                </span>
                <span className="font-bold tabular-nums" dir="ltr">
                  {formatUsd(row.goodsValue, locale)}
                </span>
              </div>
              <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                <span className="block h-full rounded-full bg-[var(--am-navy-800)]" style={{ width: `${(row.goodsValue / max) * 100}%` }} />
              </span>
            </li>
            {kinds.map(([kind, amount]) => (
              <li key={kind}>
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className="flex items-center gap-1.5 font-semibold text-[var(--am-text-primary)]">
                    <span className="size-2 rounded-full" style={{ background: CHARGE_KIND_COLORS[kind] }} aria-hidden />
                    {chargeKindLabel(locale, kind)}
                  </span>
                  <span className="tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                    <span className="font-bold text-[var(--am-text-primary)]">{formatUsd(amount, locale)}</span>
                    <span className="ms-1.5">({formatPct((amount / Math.max(1, row.goodsValue)) * 100, locale)})</span>
                  </span>
                </div>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span className="block h-full rounded-full" style={{ width: `${(amount / max) * 100}%`, background: CHARGE_KIND_COLORS[kind] }} />
                </span>
              </li>
            ))}
          </ul>
          {cost ? (
            <Link href={importCostDetailsHref(cost.id)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring self-start">
              <Scale className="size-3.5" aria-hidden />
              {tcn(locale, "cnt.d.costs.open")}
            </Link>
          ) : shipment.status !== "cancelled" ? (
            <div className="flex flex-col items-start gap-2 rounded-[10px] border border-dashed border-[var(--am-border-default)] p-3">
              <p className="text-[12px] text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.costs.none")}</p>
              <Link href={`/import-costs?shipment=${encodeURIComponent(shipment.id)}`} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
                <Receipt className="size-3.5" aria-hidden />
                {tcn(locale, "cnt.d.costs.start")}
              </Link>
            </div>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Receive (Annex 01 §6.2 → stock) ─────────────────────────── */

function ReceiveCard({ shipment, stage }: { shipment: ImportShipmentRecord; stage: ImportShipmentStage }) {
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const warehouses = useWarehouses();
  const active = warehouses.filter((w) => w.status === "active");
  const [warehouseId, setWarehouseId] = useState("");
  const resolved = warehouseId && active.some((w) => w.id === warehouseId) ? warehouseId : (active[0]?.id ?? "");
  const posted = Boolean(shipment.stockPostedAt);
  const postedWh = warehouses.find((w) => w.id === shipment.stockPostedWarehouseId);
  const ready = stageIndex(stage) >= stageIndex("customs_cleared");

  function goGr() {
    if (!resolved) return toast.push(tcn(locale, "cnt.d.noWarehouse"), "error");
    try {
      const draft = prepareImportShipmentGrDraft(shipment.id, resolved);
      toast.push(tcn(locale, "cnt.toast.grDraft"));
      router.push(goodsReceiptsHref({ po: draft.purchaseOrderId }));
    } catch (e) {
      toast.push(containersErrorMessage(locale, e), "error");
    }
  }

  function post() {
    if (!resolved) return toast.push(tcn(locale, "cnt.d.noWarehouse"), "error");
    try {
      postImportShipmentReceipt(shipment.id, resolved);
      // Goods are in stock → record "Received in warehouse" (same lifecycle status, forward only).
      try {
        const latest = getImportShipmentById(shipment.id);
        if (latest && stageIndex(resolveShipmentStage(latest)) < stageIndex("received")) {
          advanceImportShipmentStage(shipment.id, "received", { note: postedNote(locale, resolved, warehouses) });
        }
      } catch {
        /* stage stays — user can advance manually */
      }
      toast.push(tcn(locale, "cnt.toast.stockPosted"));
    } catch (e) {
      toast.push(containersErrorMessage(locale, e), "error");
    }
  }

  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.receive")}
      icon={<Warehouse className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col justify-center gap-3 p-3.5"
    >
      {posted ? (
        <div className="flex items-start gap-3 rounded-[10px] bg-[color-mix(in_srgb,var(--am-success-600)_9%,var(--am-surface-raised))] p-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--am-success-600)] text-white" aria-hidden>
            <PackageCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[var(--am-success-600)]">{tcn(locale, "cnt.d.stockPosted")}</p>
            <p className="text-[12px] text-[var(--am-text-secondary)]">
              {postedWh ? (locale === "ar" ? postedWh.nameAr : postedWh.nameEn) : "—"} · {formatDateTime(shipment.stockPostedAt!, locale)}
            </p>
          </div>
        </div>
      ) : !ready ? (
        <EmptyState icon={Warehouse} label={tcn(locale, "cnt.d.receiveHint")} />
      ) : (
        <>
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.warehouse")}</span>
            <EntitySelect
              quickCreate="warehouse"
              className={INPUT}
              label={tcn(locale, "cnt.d.warehouse")}
              value={resolved}
              onChange={setWarehouseId}
              disabled={active.length === 0}
              options={
                active.length
                  ? active.map((w) => ({ id: w.id, label: locale === "ar" ? w.nameAr : w.nameEn, secondary: w.code, keywords: `${w.nameEn} ${w.nameAr} ${w.code}` }))
                  : [{ id: "", label: tcn(locale, "cnt.d.noWarehouse") }]
              }
              searchPlaceholder={tcn(locale, "cnt.d.warehouse")}
            />
          </label>
          {shipment.purchaseOrderId ? (
            <button type="button" className="am-btn am-btn--primary am-focus-ring self-start" onClick={goGr} disabled={!resolved}>
              <ClipboardCheck className="size-4" aria-hidden />
              {tcn(locale, "cnt.d.grDraft")}
            </button>
          ) : (
            <button type="button" className="am-btn am-btn--primary am-focus-ring self-start" onClick={post} disabled={!resolved}>
              <PackageCheck className="size-4" aria-hidden />
              {tcn(locale, "cnt.d.postStock")}
            </button>
          )}
        </>
      )}
    </DashboardCard>
  );
}

function postedNote(locale: "en" | "ar", warehouseId: string, warehouses: readonly { id: string; code: string }[]) {
  const wh = warehouses.find((w) => w.id === warehouseId);
  return locale === "ar" ? `تم الترحيل إلى ${wh?.code ?? warehouseId}` : `Posted to ${wh?.code ?? warehouseId}`;
}

/* ─────────────────────────── Documents (TA2-CSM-01-14) ─────────────────────────── */

function DocumentsCard({ shipment, cost }: { shipment: ImportShipmentRecord; cost: ImportCostRecord | undefined }) {
  const { locale } = useLocale();
  const orders = usePurchaseOrders();
  const po = shipment.purchaseOrderId ? orders.find((o) => o.id === shipment.purchaseOrderId) : undefined;
  const docs: { id: string; icon: typeof FileText; label: string; value: string; href?: string }[] = [
    { id: "bl", icon: FileText, label: tcn(locale, "cnt.d.docs.bl"), value: shipment.container.billOfLading },
    { id: "seal", icon: Stamp, label: tcn(locale, "cnt.d.docs.seal"), value: shipment.container.sealNumber },
    { id: "po", icon: Hash, label: tcn(locale, "cnt.d.docs.po"), value: po ? purchaseDocumentRef(po.id, po.number)!.number : "", href: po ? purchaseDocumentRef(po.id, po.number)!.href : undefined },
    { id: "ws", icon: Scale, label: tcn(locale, "cnt.d.docs.worksheet"), value: cost ? shipment.number : "", href: cost ? importCostDetailsHref(cost.id) : undefined },
  ];
  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.docs")}
      icon={<FileText className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2 p-3.5"
    >
      <ul className="grid gap-2 sm:grid-cols-2">
        {docs.map((d) => {
          const Icon = d.icon;
          const body = (
            <>
              <span className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]", d.value ? "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]")} aria-hidden>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-[var(--am-text-muted)]">{d.label}</span>
                <span className={cn("block truncate font-mono text-[12.5px] font-bold", d.href ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-primary)]")} dir="ltr">
                  {d.value || "—"}
                </span>
              </span>
              {d.href ? <ArrowUpRight className="size-3.5 shrink-0 text-[var(--am-text-muted)] rtl:-scale-x-100" aria-hidden /> : null}
            </>
          );
          return (
            <li key={d.id}>
              {d.href ? (
                <Link href={d.href} className="am-focus-ring flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] p-2.5 am-transition-colors hover:border-[var(--am-blue-700)]">
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-2.5 rounded-[10px] border border-[var(--am-border-default)] p-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {shipment.documentNotes ? (
        <div className="rounded-[10px] bg-[var(--am-surface-page)] p-2.5">
          <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--am-text-secondary)]">
            <NotebookPen className="size-3.5" aria-hidden />
            {tcn(locale, "cnt.d.docs.notes")}
          </p>
          <p className="whitespace-pre-wrap text-[12.5px] text-[var(--am-text-primary)]">{shipment.documentNotes}</p>
        </div>
      ) : null}
      <p className="text-[11px] text-[var(--am-text-muted)]">{tcn(locale, "cnt.d.docs.honesty")}</p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Profitability (TA2-CSM-05, DEC-TA2-CSM-TRACE) ─────────────────────────── */

function ProfitabilityCard({ row, canCost }: { row: ShipmentRow; canCost: boolean }) {
  const { locale } = useLocale();
  const blocked: { key: ContainersKey; icon: typeof Coins }[] = [
    { key: "cnt.d.profit.revenue", icon: TrendingUp },
    { key: "cnt.d.profit.cogs", icon: Layers },
    { key: "cnt.d.profit.margin", icon: Scale },
    { key: "cnt.d.profit.remaining", icon: Boxes },
  ];
  return (
    <DashboardCard
      title={tcn(locale, "cnt.d.profit")}
      icon={<TrendingUp className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3.5"
    >
      <div className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5">
        <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.profit.cost")}</span>
        <span className="text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
          {canCost ? formatUsd(row.goodsValue + row.charges, locale) : "•••"}
        </span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {blocked.map((b) => {
          const Icon = b.icon;
          return (
            <li key={b.key} className="flex items-center gap-2.5 rounded-[10px] border border-dashed border-[var(--am-border-default)] p-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-surface-page)] text-[var(--am-text-muted)]" aria-hidden>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{tcn(locale, b.key)}</span>
                <span className="block text-[11px] font-bold text-[var(--am-warning-600)]">{tcn(locale, "cnt.d.profit.pending")}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2 text-[11.5px] text-[var(--am-text-secondary)]">
        <Flag className="mt-0.5 size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
        {tcn(locale, "cnt.d.profit.note")}
      </p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Page body ─────────────────────────── */

type BlockReason = StageBlockReason | "cost-not-approved";

function ContainerBody({ shipment }: { shipment: ImportShipmentRecord }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const persona = useDemoPersona();
  const supplierList = useSuppliers();
  const orders = usePurchaseOrders();
  const costs = useImportCosts();
  const canCost = canViewCostClass("item_cost", persona);
  const [editOpen, setEditOpen] = useState(false);
  const [dialog, setDialog] = useState<"advance" | "cancel" | null>(null);
  const [target, setTarget] = useState<ImportShipmentStage | null>(null);
  const [note, setNote] = useState("");
  const [arrival, setArrival] = useState("");

  const stage = resolveShipmentStage(shipment);
  const cancelled = shipment.status === "cancelled";
  const closed = shipment.status === "closed";
  const editable = !cancelled && !closed;
  const supplier = supplierList.find((s) => s.id === shipment.supplierId);
  const supplierName = supplier ? (locale === "ar" ? supplier.nameAr || supplier.nameEn : supplier.nameEn || supplier.nameAr) : shipment.supplierId;
  const po = shipment.purchaseOrderId ? orders.find((o) => o.id === shipment.purchaseOrderId) : undefined;
  const cost = costs.find((c) => c.shipmentId === shipment.id);
  const row = buildShipmentRow(shipment, { po, cost, today: todayIsoDate() });
  const customs = customsStatusOf(stage);

  // Annex 02 close gate (implementation proposal): an existing worksheet must be approved first.
  const options: { stage: ImportShipmentStage; blocked: BlockReason | null }[] = editable
    ? nextStageOptions(shipment).map((o) => ({
        stage: o.stage,
        blocked: o.blocked ?? (o.stage === "closed" && cost && importCostStatus(cost) !== "approved" ? "cost-not-approved" : null),
      }))
    : [];
  const recommended = options.find((o) => !o.blocked)?.stage ?? null;
  const chosen = target && options.some((o) => o.stage === target && !o.blocked) ? target : recommended;
  const needsArrival = chosen ? stageIndex(chosen) >= stageIndex("at_port") && !shipment.actualArrivalDate : false;
  const canCancel = editable && !shipment.stockPostedAt;
  const gate = options.find((o) => o.blocked === "stock-required" || o.blocked === "cost-not-approved");

  function openAdvance() {
    setTarget(recommended);
    setNote("");
    setArrival(todayIsoDate());
    setDialog("advance");
  }

  function confirm() {
    try {
      if (dialog === "advance" && chosen) {
        advanceImportShipmentStage(shipment.id, chosen, { note, actualArrivalDate: needsArrival ? arrival : undefined });
        toast.push(tcn(locale, "cnt.toast.advanced", { stage: stageLabel(locale, chosen) }));
      } else if (dialog === "cancel") {
        setImportShipmentStatus(shipment.id, "cancelled", note);
        toast.push(tcn(locale, "cnt.toast.cancelled"));
      }
      setDialog(null);
    } catch (e) {
      toast.push(containersErrorMessage(locale, e), "error");
    }
  }

  const today = todayIsoDate();
  const etaValue = shipment.actualArrivalDate
    ? formatIsoDate(shipment.actualArrivalDate, locale)
    : shipment.expectedArrivalDate
      ? formatIsoDate(shipment.expectedArrivalDate, locale)
      : tcn(locale, "cnt.d.kpi.noEta");
  const etaFoot = shipment.actualArrivalDate
    ? tcn(locale, "cnt.d.kpi.arrivedOn")
    : row.delayed
      ? tcn(locale, "cnt.d.kpi.late", { n: formatCount(row.daysLate, locale) })
      : shipment.expectedArrivalDate
        ? tcn(locale, "cnt.d.kpi.left", { n: formatCount(Math.max(0, dayDiff(today, shipment.expectedArrivalDate)), locale) })
        : "—";
  const masked = "•••";
  const total = row.goodsValue + row.charges;
  const kpis = [
    { id: "goods", icon: Package, tone: "blue" as const, label: tcn(locale, "cnt.d.kpi.goods"), value: canCost ? formatUsd(row.goodsValue, locale) : masked, footer: tcn(locale, "cnt.d.kpi.goodsFoot") },
    {
      id: "charges",
      icon: Coins,
      tone: "purple" as const,
      label: tcn(locale, "cnt.d.kpi.charges"),
      value: canCost ? formatUsd(row.charges, locale) : masked,
      footer: cost ? `${tcn(locale, "cnt.d.kpi.chargesFoot")}: ${formatPct(row.goodsValue ? (row.charges / row.goodsValue) * 100 : null, locale)}` : "—",
    },
    {
      id: "total",
      icon: Layers,
      tone: "green" as const,
      label: tcn(locale, "cnt.d.kpi.total"),
      value: canCost ? formatUsd(total, locale) : masked,
      footer: `${tcn(locale, "cnt.d.kpi.totalFoot")}: ${canCost && row.units ? formatUsd(total / row.units, locale, 2) : "—"}`,
    },
    {
      id: "items",
      icon: Boxes,
      tone: "blue" as const,
      label: tcn(locale, "cnt.d.kpi.items"),
      value: formatCount(row.lineCount, locale),
      footer: `${formatQty(row.units, locale)} ${tcn(locale, "cnt.d.kpi.itemsFoot")}`,
    },
    {
      id: "eta",
      icon: CalendarClock,
      tone: row.delayed ? ("red" as const) : shipment.actualArrivalDate ? ("green" as const) : ("orange" as const),
      label: tcn(locale, "cnt.d.kpi.eta"),
      value: etaValue,
      footer: etaFoot,
    },
    {
      id: "receipt",
      icon: PackageCheck,
      tone: "green" as const,
      label: tcn(locale, "cnt.d.kpi.receipt"),
      value: shipment.stockPostedAt || row.receivedUnits > 0 ? formatPct(row.receiptPct, locale) : "—",
      footer: `${formatQty(row.receivedUnits, locale)} / ${formatQty(row.units, locale)} ${tcn(locale, "cnt.d.kpi.receiptFoot")}`,
    },
  ];

  const blockText = (b: BlockReason) =>
    b === "stock-required"
      ? tcn(locale, "cnt.err.stock-required")
      : b === "cost-not-approved"
        ? tcn(locale, "cnt.err.cost-not-approved")
        : tcn(locale, "cnt.err.invalid-status-transition");

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/containers" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tcn(locale, "cnt.d.back")}
              </Link>
            }
            title={
              <span className="flex flex-wrap items-baseline gap-x-2">
                {tcn(locale, "cnt.d.container")}
                <span className="font-mono" dir="ltr">
                  {shipment.container.containerNumber || shipment.number}
                </span>
              </span>
            }
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span className="size-1.5 rounded-full" style={{ background: cancelled ? "#fca5a5" : "white" }} aria-hidden />
                  {stageLabel(locale, cancelled ? "cancelled" : stage)}
                </span>
                <span className="text-white/85">{supplierName}</span>
                <span className="text-white/70" dir="ltr">
                  {shipment.number}
                </span>
                {row.delayed ? (
                  <span className="rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_70%,transparent)] px-2 py-0.5 text-[10.5px] font-bold text-white">
                    {tcn(locale, "cnt.d.kpi.late", { n: formatCount(row.daysLate, locale) })}
                  </span>
                ) : null}
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <ContainerIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                <Link href={importShipmentDetailsHref(shipment.id)} className={BANNER_GHOST_BUTTON_CLASS}>
                  <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                  <span className="hidden xl:inline">{tcn(locale, "cnt.d.openShipment")}</span>
                </Link>
                {canCancel ? (
                  <button
                    type="button"
                    className={BANNER_GHOST_BUTTON_CLASS}
                    onClick={() => {
                      setNote("");
                      setDialog("cancel");
                    }}
                    aria-label={tcn(locale, "cnt.d.cancelAction")}
                    title={tcn(locale, "cnt.d.cancelAction")}
                  >
                    <Ban className="size-3.5" aria-hidden />
                  </button>
                ) : null}
                {editable ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tcn(locale, "cnt.d.edit")}</span>
                  </button>
                ) : null}
                {editable && recommended ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={openAdvance}>
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                    <span className="hidden sm:inline">
                      {tcn(locale, "cnt.d.advance")} {stageLabel(locale, recommended)}
                    </span>
                  </button>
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

        <StageStepper shipment={shipment} stage={stage} className="relative z-[1]" />

        {closed ? (
          <p className="relative z-[1] flex items-center gap-2 text-[12px] font-medium text-[var(--am-text-secondary)]">
            <Lock className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
            {tcn(locale, "cnt.d.locked")}
          </p>
        ) : gate && !recommended ? (
          <div role="status" className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-blue-700)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-text-primary)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
            {gate.blocked === "stock-required" ? tcn(locale, "cnt.d.stockGate") : tcn(locale, "cnt.d.closeGate")}
          </div>
        ) : null}

        <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
          {/* Container profile (TA2-CSM-01) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tcn(locale, "cnt.d.profile")} icon={<ContainerIcon className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
              <div className="grid grid-cols-1 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0 sm:gap-x-3">
                <InfoRow icon={Hash} label={tcn(locale, "cnt.d.f.id")} value={shipment.number} ltr />
                <InfoRow icon={ContainerIcon} label={tcn(locale, "cnt.d.f.number")} value={<span className="font-mono">{shipment.container.containerNumber}</span>} ltr />
                <InfoRow
                  icon={Building2}
                  label={tcn(locale, "cnt.d.f.supplier")}
                  value={
                    supplier ? (
                      <Link href={supplierDetailsHref(supplier.id)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                        {supplierName}
                      </Link>
                    ) : (
                      supplierName
                    )
                  }
                />
                <InfoRow
                  icon={Receipt}
                  label={tcn(locale, "cnt.d.f.po")}
                  value={
                    po ? (
                      <Link href={purchaseDocumentRef(po.id, po.number)!.href} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                        {purchaseDocumentRef(po.id, po.number)!.number}
                      </Link>
                    ) : (
                      ""
                    )
                  }
                />
                <InfoRow
                  icon={Landmark}
                  label={tcn(locale, "cnt.d.f.customs")}
                  value={
                    <span className="inline-flex items-center gap-1.5" style={{ color: CUSTOMS_TONE[customs] }}>
                      <span className="size-2 rounded-full" style={{ background: CUSTOMS_TONE[customs] }} aria-hidden />
                      {tcn(locale, `cnt.customs.${customs}` as ContainersKey)}
                    </span>
                  }
                />
                <InfoRow icon={Flag} label={tcn(locale, "cnt.d.f.status")} value={<StageBadge stage={stage} cancelled={cancelled} />} />
                <InfoRow icon={CalendarClock} label={tcn(locale, "cnt.d.f.departure")} value={shipment.shipDate ? formatIsoDate(shipment.shipDate, locale) : ""} />
                <InfoRow icon={FileText} label={tcn(locale, "cnt.d.f.bl")} value={shipment.container.billOfLading} ltr />
                <InfoRow icon={Stamp} label={tcn(locale, "cnt.d.f.seal")} value={shipment.container.sealNumber} ltr />
                <InfoRow icon={History} label={tcn(locale, "cnt.d.f.updated")} value={formatDateTime(shipment.updatedAt, locale)} />
              </div>
            </DashboardCard>
          </div>

          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <RouteCard shipment={shipment} row={row} stage={stage} />
          </div>

          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <HistoryCard shipment={shipment} />
          </div>
        </div>

        <ContentsCard shipment={shipment} row={row} canCost={canCost} />

        <div className="am-apw-report-grid relative z-[1]">
          <div className="min-h-0 min-w-0">
            <CostsCard shipment={shipment} row={row} cost={cost} canCost={canCost} />
          </div>
          <div className="min-h-0 min-w-0">{cancelled ? <DocumentsCard shipment={shipment} cost={cost} /> : <ReceiveCard shipment={shipment} stage={stage} />}</div>
        </div>

        <div className="am-apw-report-grid relative z-[1]">
          <div className="min-h-0 min-w-0">{cancelled ? <ProfitabilityCard row={row} canCost={canCost} /> : <DocumentsCard shipment={shipment} cost={cost} />}</div>
          <div className="min-h-0 min-w-0">{cancelled ? null : <ProfitabilityCard row={row} canCost={canCost} />}</div>
        </div>
      </div>

      <ContainerFormDialog key={editOpen ? `edit:${shipment.updatedAt}` : "closed"} open={editOpen && editable} editing={shipment} onClose={() => setEditOpen(false)} />

      <ModalDialog
        open={dialog != null}
        onClose={() => setDialog(null)}
        title={tcn(locale, dialog === "cancel" ? "cnt.d.cancelTitle" : "cnt.d.advanceTitle")}
        variant="brand"
        icon={dialog === "cancel" ? <Ban className="size-5" aria-hidden /> : <Ship className="size-5" aria-hidden />}
        subtitle={<span dir="ltr">{shipment.container.containerNumber || shipment.number}</span>}
        size="lg"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tcn(locale, "cnt.cancel")}
            </button>
            <button
              type="button"
              className={cn("am-btn am-focus-ring", dialog === "cancel" ? "am-btn--danger" : "am-btn--primary")}
              onClick={confirm}
              disabled={dialog === "cancel" ? !note.trim() : !chosen || (needsArrival && !arrival)}
            >
              {dialog === "cancel" ? tcn(locale, "cnt.d.cancelAction") : tcn(locale, "cnt.confirm")}
            </button>
          </div>
        }
      >
        {dialog === "cancel" ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.cancelBody")}</p>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
                {tcn(locale, "cnt.d.cancelReason")} <span className="text-[var(--am-danger-600)]">*</span>
              </span>
              <textarea className={cn(INPUT, "h-auto min-h-[90px] resize-y py-2")} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
            </label>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[12px] text-[var(--am-text-secondary)]">
              <StageBadge stage={stage} />
              <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
              {chosen ? <StageBadge stage={chosen} /> : null}
            </div>
            <div>
              <p className="mb-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.nextStage")}</p>
              <div role="radiogroup" aria-label={tcn(locale, "cnt.d.nextStage")} className="grid gap-2 sm:grid-cols-2">
                {options.map((o) => {
                  const Icon = STAGE_ICONS[o.stage];
                  const selected = chosen === o.stage;
                  return (
                    <button
                      key={o.stage}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={Boolean(o.blocked)}
                      onClick={() => setTarget(o.stage)}
                      className={cn(
                        "am-focus-ring flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        selected
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] enabled:hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: STAGE_COLORS[o.stage] }} aria-hidden>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12.5px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, o.stage)}</span>
                        {o.blocked ? <span className="block text-[11px] text-[var(--am-warning-600)]">{blockText(o.blocked)}</span> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {needsArrival ? (
              <label className="flex flex-col gap-1.5 sm:max-w-xs">
                <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.arrivalDate")}</span>
                <input
                  type="date"
                  className={INPUT}
                  dir="ltr"
                  value={arrival}
                  min={shipment.shipDate || undefined}
                  max={todayIsoDate()}
                  onChange={(e) => setArrival(e.target.value)}
                />
              </label>
            ) : null}
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tcn(locale, "cnt.d.note")}</span>
              <textarea
                className={cn(INPUT, "h-auto min-h-[80px] resize-y py-2")}
                value={note}
                placeholder={tcn(locale, "cnt.d.notePlaceholder")}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
        )}
      </ModalDialog>
    </PageFrame>
  );
}

function DetailsInner({ containerId }: { containerId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const shipments = useImportShipments();
  const shipment = shipments.find((s) => s.id === containerId || s.number === containerId);
  if (!mounted) return <PageFrame className="am-page--flow gap-3">{null}</PageFrame>;
  if (!shipment) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={ContainerIcon} label={tcn(locale, "cnt.d.notFound")}>
          <Link href="/containers" className="am-btn am-btn--secondary am-focus-ring">
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            {tcn(locale, "cnt.d.back")}
          </Link>
        </EmptyState>
      </PageFrame>
    );
  }
  return <ContainerBody shipment={shipment} />;
}

/** `/containers/[id]` — container record (Annex 02 Module 06 · TA2-CSM-01…05). */
export function ContainerDetails({ containerId }: { containerId: string }) {
  return (
    <ToastProvider>
      <DetailsInner containerId={containerId} />
    </ToastProvider>
  );
}
