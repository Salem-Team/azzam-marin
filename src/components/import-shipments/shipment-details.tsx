"use client";

"use no memo";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  AlarmClock,
  Anchor,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Coins,
  Container,
  FileText,
  Hash,
  History,
  Landmark,
  Lock,
  MapPin,
  NotebookPen,
  Package,
  PackageCheck,
  Pencil,
  Scale,
  Ship,
  Stamp,
  Timer,
  TrendingUp,
  Warehouse,
  Weight,
} from "lucide-react";

import { ShipmentFormDialog } from "@/components/import-shipments/shipment-form-dialog";
import {
  customsLabel,
  CUSTOMS_TONE,
  etaHint,
  ShipmentsHonestyNote,
  STAGE_COLORS,
  STAGE_ICONS,
  stageLabel,
  statusLabel,
  supplierName,
} from "@/components/import-shipments/shipments-shared";
import { EmptyState, FIELD_CLASS, formatPct, formatUsd, ImportCostStatusBadge, TH, THEAD } from "@/components/import-costs/import-costs-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { EntitySelect } from "@/components/forms/entity-select";
import { PageFrame } from "@/components/layout/page-frame";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { importShipmentErrorMessage, tis, type ImportShipmentsKey } from "@/i18n/import-shipments";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime, formatIsoDate } from "@/lib/format";
import { useGoodsReceipts } from "@/lib/goods-receipts-store";
import { upliftPct } from "@/lib/import-costs-overview";
import { useImportCosts } from "@/lib/import-costs-store";
import {
  IMPORT_SHIPMENT_STAGES,
  nextStageOptions,
  recommendedNextStage,
  STAGE_STATUS,
  stageIndex,
} from "@/lib/import-shipment-stages";
import { buildShipmentRow, type ShipmentRow } from "@/lib/import-shipments-overview";
import {
  advanceImportShipmentStage,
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
  itemDetailsHref,
  supplierDetailsHref,
} from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { ImportShipmentRecord, ImportShipmentStage } from "@/types/import-shipment";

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

/* ─────────────────────────── Stage tracker (TA2-CSM-02) ─────────────────────────── */

function StageTracker({ shipment, stage }: { shipment: ImportShipmentRecord; stage: ImportShipmentStage }) {
  const { locale } = useLocale();
  const cancelled = shipment.status === "cancelled";
  const current = stageIndex(stage);
  const reachedAt = (s: ImportShipmentStage) =>
    [...shipment.statusHistory].reverse().find((e) => e.stage === s || (!e.stage && STAGE_STATUS[s] === e.status && s === firstStageOf(e.status)))?.at;
  return (
    <div className="relative z-[1] overflow-x-auto rounded-[12px] border border-[color-mix(in_srgb,var(--am-blue-700)_18%,var(--am-border-default))] bg-[var(--am-surface-raised)] shadow-[0_2px_10px_rgba(8,60,130,0.06)]">
      <ol className="flex min-w-[880px] items-stretch p-3" aria-label={tis(locale, "shp.flow.title")}>
        {IMPORT_SHIPMENT_STAGES.map((s, i) => {
          const done = !cancelled && i < current;
          const isCurrent = i === current;
          const Icon = done ? CheckCircle2 : STAGE_ICONS[s];
          const at = i <= current ? reachedAt(s) : undefined;
          return (
            <li key={s} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 px-1 text-center">
              {i > 0 ? (
                <span
                  className={cn(
                    "absolute end-1/2 top-[17px] h-0.5 w-full -translate-y-1/2 rounded-full rtl:translate-x-0",
                    done || isCurrent ? "bg-[var(--am-success-600)]" : "bg-[var(--am-border-default)]",
                    cancelled && "bg-[var(--am-border-default)]",
                  )}
                  style={{ insetInlineEnd: "50%" }}
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  "relative z-[1] inline-flex size-[34px] shrink-0 items-center justify-center rounded-full",
                  done
                    ? "bg-[color-mix(in_srgb,var(--am-success-600)_16%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                    : isCurrent && !cancelled
                      ? "text-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--am-blue-700)_18%,transparent)]"
                      : isCurrent && cancelled
                        ? "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]"
                        : "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
                )}
                style={isCurrent && !cancelled ? { background: STAGE_COLORS[s] } : undefined}
                aria-current={isCurrent ? "step" : undefined}
                aria-hidden
              >
                {isCurrent && cancelled ? <Ban className="size-4" /> : <Icon className="size-4" />}
              </span>
              <span
                className={cn(
                  "block w-full truncate text-[11.5px] font-bold",
                  done || isCurrent ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]",
                )}
                title={stageLabel(locale, s)}
              >
                {stageLabel(locale, s, true)}
              </span>
              <span className="block w-full truncate text-[10.5px] tabular-nums text-[var(--am-text-muted)]">{at ? formatIsoDate(at.slice(0, 10), locale) : "—"}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function firstStageOf(status: ImportShipmentRecord["status"]): ImportShipmentStage | undefined {
  return IMPORT_SHIPMENT_STAGES.find((s) => STAGE_STATUS[s] === status);
}

/* ─────────────────────────── Route & schedule (§6.2) ─────────────────────────── */

function RouteCard({ row }: { row: ShipmentRow }) {
  const { locale } = useLocale();
  const s = row.shipment;
  const arrived = Boolean(s.actualArrivalDate);
  const today = todayIsoDate();
  let progress = 0;
  if (arrived || stageIndex(row.stage) >= stageIndex("at_port")) progress = 100;
  else if (s.shipDate && s.expectedArrivalDate && row.stage === "in_transit") {
    const total = Date.parse(s.expectedArrivalDate) - Date.parse(s.shipDate);
    const done = Date.parse(today) - Date.parse(s.shipDate);
    progress = total > 0 ? Math.max(4, Math.min(96, (done / total) * 100)) : 50;
  }
  const delta =
    arrived && s.expectedArrivalDate
      ? Math.round((Date.parse(s.actualArrivalDate) - Date.parse(s.expectedArrivalDate)) / 86_400_000)
      : null;
  const status =
    delta != null
      ? delta === 0
        ? tis(locale, "shp.d.onTime")
        : delta > 0
          ? tis(locale, "shp.d.lateBy", { n: formatCount(delta, locale) })
          : tis(locale, "shp.d.earlyBy", { n: formatCount(-delta, locale) })
      : row.daysToEta != null && s.status !== "cancelled"
        ? row.delayed
          ? tis(locale, "shp.d.daysLate", { n: formatCount(-row.daysToEta, locale) })
          : tis(locale, "shp.d.daysLeft", { n: formatCount(Math.max(0, row.daysToEta), locale) })
        : "";
  const late = row.delayed || (delta != null && delta > 0);
  return (
    <DashboardCard title={tis(locale, "shp.d.route")} icon={<MapPin className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="flex flex-1 flex-col gap-4 p-3.5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tis(locale, "shp.d.loading")}</p>
          <p className="truncate text-[15px] font-extrabold text-[var(--am-text-primary)]" dir="auto">
            {s.container.loadingPort || "—"}
          </p>
          <p className="text-[11px] tabular-nums text-[var(--am-text-secondary)]">{s.shipDate ? formatIsoDate(s.shipDate, locale) : "—"}</p>
        </div>
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
          <Ship className="size-[18px] rtl:-scale-x-100" />
        </span>
        <div className="min-w-0 text-end">
          <p className="text-[11px] font-medium text-[var(--am-text-muted)]">{tis(locale, "shp.d.arrivalPort")}</p>
          <p className="truncate text-[15px] font-extrabold text-[var(--am-text-primary)]" dir="auto">
            {s.container.arrivalPort || "—"}
          </p>
          <p className="text-[11px] tabular-nums text-[var(--am-text-secondary)]">
            {s.actualArrivalDate ? formatIsoDate(s.actualArrivalDate, locale) : s.expectedArrivalDate ? formatIsoDate(s.expectedArrivalDate, locale) : "—"}
          </p>
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between text-[11.5px]">
          <span className="font-semibold text-[var(--am-text-secondary)]">{tis(locale, "shp.d.progress")}</span>
          <span className={cn("font-bold", late ? "text-[var(--am-danger-600)]" : "text-[var(--am-success-600)]")}>{status}</span>
        </div>
        <span className="relative mt-2 block h-2 rounded-full bg-[var(--am-surface-page)]">
          <span
            className={cn("absolute inset-y-0 start-0 rounded-full", late ? "bg-[var(--am-danger-600)]" : "bg-[linear-gradient(90deg,var(--am-blue-700),var(--am-success-600))]")}
            style={{ width: `${progress}%` }}
          />
          <span
            className="absolute top-1/2 inline-flex size-4 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[var(--am-surface-raised)] bg-[var(--am-blue-700)] shadow-[var(--am-shadow-sm)] rtl:translate-x-1/2 ltr:-translate-x-1/2"
            style={{ insetInlineStart: `${progress}%` }}
            aria-hidden
          />
        </span>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {[
          { icon: CalendarClock, label: tis(locale, "shp.d.shipDate"), value: s.shipDate ? formatIsoDate(s.shipDate, locale) : "—" },
          { icon: AlarmClock, label: tis(locale, "shp.d.eta"), value: s.expectedArrivalDate ? formatIsoDate(s.expectedArrivalDate, locale) : "—" },
          { icon: CalendarCheck2, label: tis(locale, "shp.d.actual"), value: s.actualArrivalDate ? formatIsoDate(s.actualArrivalDate, locale) : "—" },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 py-2">
            <dt className="flex items-center gap-1 truncate text-[10.5px] font-medium text-[var(--am-text-muted)]">
              <Icon className="size-3 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
              {label}
            </dt>
            <dd className="truncate text-[12.5px] font-bold tabular-nums text-[var(--am-text-primary)]">{value}</dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  );
}

/* ─────────────────────────── Receiving ─────────────────────────── */

function ReceiveCard({ row }: { row: ShipmentRow }) {
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const warehouses = useWarehouses();
  const receipts = useGoodsReceipts();
  const shipment = row.shipment;
  const active = warehouses.filter((w) => w.status === "active");
  const [warehouseId, setWarehouseId] = useState("");
  const resolved = warehouseId && active.some((w) => w.id === warehouseId) ? warehouseId : (active[0]?.id ?? "");
  const posted = Boolean(shipment.stockPostedAt);
  const postedWh = warehouses.find((w) => w.id === shipment.stockPostedWarehouseId);
  const preArrival = stageIndex(row.stage) < stageIndex("at_port");
  const poReceipts = shipment.purchaseOrderId ? receipts.filter((r) => r.purchaseOrderId === shipment.purchaseOrderId) : [];

  function goGr() {
    if (!resolved) return toast.push(tis(locale, "shp.d.noWarehouse"), "error");
    try {
      const draft = prepareImportShipmentGrDraft(shipment.id, resolved);
      toast.push(tis(locale, "shp.toast.grDraft"));
      router.push(goodsReceiptsHref({ po: draft.purchaseOrderId }));
    } catch (e) {
      toast.push(importShipmentErrorMessage(locale, e), "error");
    }
  }

  function post() {
    if (!resolved) return toast.push(tis(locale, "shp.d.noWarehouse"), "error");
    try {
      postImportShipmentReceipt(shipment.id, resolved);
      toast.push(tis(locale, "shp.toast.stockPosted"));
    } catch (e) {
      toast.push(importShipmentErrorMessage(locale, e), "error");
    }
  }

  return (
    <DashboardCard
      title={tis(locale, "shp.d.receive")}
      icon={<Warehouse className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={
        shipment.purchaseOrderId ? (
          <Link href={goodsReceiptsHref({ po: shipment.purchaseOrderId })} className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tis(locale, "shp.d.viewReceipts")}
            <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
          </Link>
        ) : null
      }
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "inline-flex size-11 shrink-0 items-center justify-center rounded-[12px]",
            row.receiptPct >= 100 ? "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]" : "bg-[var(--am-blue-100)] text-[var(--am-blue-700)]",
          )}
          aria-hidden
        >
          <PackageCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{tis(locale, "shp.d.kpi.received")}</span>
            <span className="text-[14px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {formatCount(row.receivedUnits, locale)} / {formatCount(row.units, locale)}
            </span>
          </div>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
            <span
              className={cn("block h-full rounded-full", row.receiptPct >= 100 ? "bg-[var(--am-success-600)]" : "bg-[var(--am-blue-700)]")}
              style={{ width: `${Math.min(100, row.receiptPct)}%` }}
            />
          </span>
        </div>
      </div>

      {posted ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[10px] bg-[color-mix(in_srgb,var(--am-success-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-success-600)]">
          <CheckCircle2 className="size-4" aria-hidden />
          {tis(locale, "shp.d.stockPosted")}
          <span className="font-medium text-[var(--am-text-secondary)]">
            · {postedWh ? (locale === "ar" ? postedWh.nameAr : postedWh.nameEn) : "—"} · {formatDateTime(shipment.stockPostedAt!, locale)}
          </span>
        </p>
      ) : shipment.status === "cancelled" ? null : preArrival ? (
        <p className="flex items-start gap-2 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">
          <Lock className="mt-0.5 size-3.5 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
          {tis(locale, "shp.d.receiveNotYet")}
        </p>
      ) : (
        <>
          <p className="text-[11.5px] text-[var(--am-text-muted)]">{tis(locale, shipment.purchaseOrderId ? "shp.d.receiveHintPo" : "shp.d.receiveHintDirect")}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-[min(100%,14rem)] flex-1 flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tis(locale, "shp.d.warehouse")}</span>
              <EntitySelect
                quickCreate="warehouse"
                className={FIELD_CLASS}
                label={tis(locale, "shp.d.warehouse")}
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
                    : [{ id: "", label: tis(locale, "shp.d.noWarehouse") }]
                }
                searchPlaceholder={tis(locale, "shp.d.warehouse")}
              />
            </label>
            {shipment.purchaseOrderId ? (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={goGr} disabled={!resolved}>
                <ClipboardCheck className="size-4" aria-hidden />
                {tis(locale, "shp.d.grDraft")}
              </button>
            ) : (
              <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={post} disabled={!resolved}>
                <PackageCheck className="size-4" aria-hidden />
                {tis(locale, "shp.d.postStock")}
              </button>
            )}
          </div>
        </>
      )}

      {poReceipts.length > 0 ? (
        <ul className="divide-y divide-[var(--am-border-default)] rounded-[10px] border border-[var(--am-border-default)]">
          {poReceipts.slice(0, 4).map((r) => (
            <li key={r.id}>
              <Link href={goodsReceiptsHref({ po: r.purchaseOrderId, highlight: r.id })} className="am-focus-ring flex items-center justify-between gap-2 px-3 py-2 text-[12px] hover:bg-[var(--am-surface-page)]">
                <span className="font-bold text-[var(--am-text-primary)]" dir="ltr">
                  {r.number}
                </span>
                <span className="tabular-nums text-[var(--am-text-secondary)]">
                  {formatIsoDate(r.receiptDate, locale)} · {formatCount(r.lines.reduce((s, l) => s + l.quantity, 0), locale)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </DashboardCard>
  );
}

/* ─────────────────────────── Costing (§6.3 / TA2-CSM-04) ─────────────────────────── */

function CostingCard({ row, showCost }: { row: ShipmentRow; showCost: boolean }) {
  const { locale } = useLocale();
  const cost = row.cost;
  const landed = row.goodsValue + row.charges;
  return (
    <DashboardCard
      title={tis(locale, "shp.d.costing")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={cost && row.costStatus ? <ImportCostStatusBadge status={row.costStatus} /> : null}
    >
      {!showCost ? (
        <EmptyState icon={Lock} label="—" />
      ) : cost ? (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { icon: Package, label: tis(locale, "shp.d.kpi.goods"), value: formatUsd(row.goodsValue, locale, 0) },
              { icon: Coins, label: tis(locale, "shp.d.costCharges"), value: formatUsd(row.charges, locale, 0), tone: "text-[var(--am-blue-700)]" },
              { icon: TrendingUp, label: tis(locale, "shp.d.costUplift"), value: formatPct(upliftPct(row.charges, row.goodsValue), locale) },
              { icon: Scale, label: tis(locale, "shp.d.kpi.landed"), value: formatUsd(landed, locale, 0), tone: "text-[var(--am-success-600)]" },
            ].map(({ icon: Icon, label, value, tone }) => (
              <div key={label} className="min-w-0 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-2.5 py-2">
                <dt className="flex items-center gap-1 truncate text-[10.5px] font-medium text-[var(--am-text-muted)]">
                  <Icon className="size-3 shrink-0" aria-hidden />
                  {label}
                </dt>
                <dd className={cn("truncate text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]", tone)} dir="ltr">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {row.goodsValue + row.charges > 0 ? (
            <span className="flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
              <span className="h-full bg-[var(--am-navy-800)]" style={{ width: `${(row.goodsValue / landed) * 100}%` }} />
              <span className="h-full bg-[var(--am-blue-700)]" style={{ width: `${(row.charges / landed) * 100}%` }} />
            </span>
          ) : null}
          <Link href={importCostDetailsHref(cost.id)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring w-fit">
            <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
            {tis(locale, "shp.d.openCosting")}
          </Link>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-start justify-center gap-3">
          <p className="text-[12.5px] text-[var(--am-text-secondary)]">{tis(locale, "shp.d.costingNone")}</p>
          {row.status !== "cancelled" ? (
            <Link href={`/import-costs?shipment=${encodeURIComponent(row.shipment.id)}`} className="am-btn am-btn--primary am-btn--sm am-focus-ring">
              <Coins className="size-3.5" aria-hidden />
              {tis(locale, "shp.d.startCosting")}
            </Link>
          ) : null}
        </div>
      )}
      <p className="mt-auto flex items-start gap-2 border-t border-[var(--am-border-default)] pt-2.5 text-[11.5px] text-[var(--am-text-muted)]">
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          <span className="font-bold text-[var(--am-text-secondary)]">{tis(locale, "shp.d.profit")}: </span>
          {tis(locale, "shp.d.profitBlocked")}
        </span>
      </p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Page body ─────────────────────────── */

type DialogKind = "stage" | "cancel" | null;

function ShipmentBody({ shipment }: { shipment: ImportShipmentRecord }) {
  const { locale, dir } = useLocale();
  const toast = useToast();
  const persona = useDemoPersona();
  const supplierList = useSuppliers();
  const orders = usePurchaseOrders();
  const costs = useImportCosts();
  const items = useItems();
  const showCost = canViewCostClass("item_cost", persona);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [target, setTarget] = useState<ImportShipmentStage | "">("");
  const [note, setNote] = useState("");
  const [arrival, setArrival] = useState("");

  const po = orders.find((o) => o.id === shipment.purchaseOrderId);
  const cost = costs.find((c) => c.shipmentId === shipment.id);
  const row = buildShipmentRow(shipment, { po, cost, today: todayIsoDate() });
  const supplier = supplierList.find((s) => s.id === shipment.supplierId);
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const terminal = shipment.status === "closed" || shipment.status === "cancelled";
  const options = nextStageOptions(shipment);
  const recommended = recommendedNextStage(shipment);
  const recommendedOption = options.find((o) => o.stage === recommended);
  const canCancel = !terminal && !shipment.stockPostedAt;
  const lastNote = [...shipment.statusHistory].reverse().find((e) => e.status === "cancelled")?.note;

  function openStage(stage?: ImportShipmentStage) {
    const first = stage ?? options.find((o) => !o.blocked)?.stage ?? "";
    setTarget(first);
    setNote("");
    setArrival(shipment.actualArrivalDate || todayIsoDate());
    setDialog("stage");
  }

  const targetStatus = target ? STAGE_STATUS[target] : null;
  const needsArrival = Boolean(target) && !shipment.actualArrivalDate && targetStatus != null && targetStatus !== "draft" && targetStatus !== "in_transit";

  function confirm() {
    try {
      if (dialog === "stage" && target) {
        advanceImportShipmentStage(shipment.id, target, { note, actualArrivalDate: needsArrival ? arrival : undefined });
        toast.push(tis(locale, "shp.stageDlg.saved"), "success");
      } else if (dialog === "cancel") {
        setImportShipmentStatus(shipment.id, "cancelled", note);
        toast.push(tis(locale, "shp.cancelDlg.done"));
      }
      setDialog(null);
    } catch (e) {
      toast.push(importShipmentErrorMessage(locale, e), "error");
    }
  }

  const arrivalKpi = shipment.actualArrivalDate
    ? { label: tis(locale, "shp.d.kpi.etaArrived"), value: formatIsoDate(shipment.actualArrivalDate, locale), footer: `${tis(locale, "shp.d.kpi.etaFoot")}: ${formatIsoDate(shipment.expectedArrivalDate, locale)}` }
    : {
        label: tis(locale, "shp.d.kpi.eta"),
        value: shipment.expectedArrivalDate ? formatIsoDate(shipment.expectedArrivalDate, locale) : "—",
        footer: etaHint(locale, row.daysToEta, row.delayed) || tis(locale, "shp.d.kpi.etaFoot"),
      };

  const kpis = [
    {
      id: "goods",
      icon: Package,
      tone: "blue" as const,
      label: tis(locale, "shp.d.kpi.goods"),
      value: showCost ? formatUsd(row.goodsValue, locale, 0) : "—",
      footer: showCost && row.cost ? `${tis(locale, "shp.d.kpi.landed")}: ${formatUsd(row.goodsValue + row.charges, locale, 0)}` : tis(locale, "shp.d.kpi.goodsFoot"),
    },
    {
      id: "units",
      icon: Hash,
      tone: "purple" as const,
      label: tis(locale, "shp.d.kpi.units"),
      value: formatCount(row.units, locale),
      footer: `${formatCount(row.lineCount, locale)} ${tis(locale, "shp.d.kpi.unitsFoot")}`,
    },
    {
      id: "weight",
      icon: Weight,
      tone: "purple" as const,
      label: tis(locale, "shp.d.kpi.weight"),
      value: `${formatCount(Math.round(row.weightKg), locale)} kg`,
      footer: tis(locale, "shp.d.kpi.weightFoot"),
    },
    { id: "eta", icon: CalendarClock, tone: row.delayed ? ("red" as const) : ("orange" as const), ...arrivalKpi },
    {
      id: "transit",
      icon: Timer,
      tone: "blue" as const,
      label: tis(locale, "shp.d.kpi.transit"),
      value: row.transitDays != null ? `${formatCount(row.transitDays, locale)} ${tis(locale, "shp.form.days")}` : "—",
      footer: tis(locale, "shp.d.kpi.transitFoot"),
    },
    {
      id: "received",
      icon: PackageCheck,
      tone: "green" as const,
      label: tis(locale, "shp.d.kpi.received"),
      value: `${formatCount(Math.round(row.receiptPct), locale)}%`,
      footer: `${formatCount(row.receivedUnits, locale)} / ${formatCount(row.units, locale)} ${tis(locale, "shp.d.kpi.receivedFoot")}`,
    },
  ];

  const history = [...shipment.statusHistory].reverse();
  const totals = row.lines.reduce(
    (acc, l) => {
      const line = shipment.lines.find((x) => x.itemId === l.itemId)!;
      acc.expected += l.expected;
      acc.received += l.received;
      acc.value += line.quantity * line.unitCost;
      acc.weight += line.quantity * line.weightKg;
      return acc;
    },
    { expected: 0, received: 0, value: 0, weight: 0 },
  );

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/import-shipments" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tis(locale, "shp.d.back")}
              </Link>
            }
            title={<span dir="ltr">{shipment.number}</span>}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      shipment.status === "cancelled" ? "bg-red-300" : row.delayed ? "bg-amber-300" : shipment.status === "closed" ? "bg-emerald-300" : "bg-sky-300",
                    )}
                    aria-hidden
                  />
                  {shipment.status === "cancelled" ? statusLabel(locale, "cancelled") : stageLabel(locale, row.stage)}
                </span>
                <span className="text-white/85">{supplierName(locale, supplier, shipment.supplierId)}</span>
                {shipment.container.containerNumber ? (
                  <span className="font-mono text-white/70" dir="ltr">
                    {shipment.container.containerNumber}
                  </span>
                ) : null}
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
                <Container className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                {showCost && shipment.status !== "cancelled" ? (
                  <Link
                    href={cost ? importCostDetailsHref(cost.id) : `/import-costs?shipment=${encodeURIComponent(shipment.id)}`}
                    className={BANNER_GHOST_BUTTON_CLASS}
                    aria-label={tis(locale, "shp.d.costing")}
                  >
                    <Scale className="size-3.5" aria-hidden />
                    <span className="hidden lg:inline">{tis(locale, "shp.d.costing")}</span>
                  </Link>
                ) : null}
                {canCancel ? (
                  <button
                    type="button"
                    className={BANNER_GHOST_BUTTON_CLASS}
                    onClick={() => {
                      setNote("");
                      setDialog("cancel");
                    }}
                    aria-label={tis(locale, "shp.d.cancelShipment")}
                    title={tis(locale, "shp.d.cancelShipment")}
                  >
                    <Ban className="size-3.5" aria-hidden />
                  </button>
                ) : null}
                {!terminal ? (
                  <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={() => setEditOpen(true)}>
                    <Pencil className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tis(locale, "shp.d.edit")}</span>
                  </button>
                ) : null}
                {!terminal && options.length > 0 ? (
                  <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => openStage(recommendedOption && !recommendedOption.blocked ? recommendedOption.stage : undefined)}>
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                    <span className="hidden sm:inline">{tis(locale, "shp.d.advance")}</span>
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

        <ShipmentsHonestyNote className="relative z-[1]" />

        <StageTracker shipment={shipment} stage={row.stage} />

        {shipment.status === "cancelled" ? (
          <p className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] text-[var(--am-text-primary)]">
            <Ban className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
            <span>
              <span className="font-bold">{tis(locale, "shp.d.cancelledNote")}</span>
              {lastNote ? ` ${tis(locale, "shp.d.lastNote")}: ${lastNote}` : ""}
            </span>
          </p>
        ) : shipment.status === "closed" ? (
          <p className="relative z-[1] flex items-center gap-2 text-[12px] font-medium text-[var(--am-text-secondary)]">
            <Lock className="size-3.5 text-[var(--am-text-muted)]" aria-hidden />
            {tis(locale, "shp.d.locked")}
          </p>
        ) : null}

        <div className="am-ptr-mid-grid relative z-[1]" dir={dir}>
          {/* Profile (§6.2 + TA2-CSM-01) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard title={tis(locale, "shp.d.profile")} icon={<Ship className="size-3.5" aria-hidden />} headerTone="tab" bodyClassName="p-3.5 pt-1.5">
              <div className="grid grid-cols-1 divide-y divide-[var(--am-border-default)] sm:grid-cols-2 sm:divide-y-0 sm:gap-x-3">
                <InfoRow
                  icon={Building2}
                  label={tis(locale, "shp.d.supplier")}
                  value={
                    supplier ? (
                      <Link href={supplierDetailsHref(supplier.id)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
                        {supplierName(locale, supplier)}
                      </Link>
                    ) : (
                      shipment.supplierId
                    )
                  }
                />
                <InfoRow
                  icon={FileText}
                  label={tis(locale, "shp.d.po")}
                  value={
                    po ? (
                      <Link href={purchaseDocumentRef(po.id, po.number)!.href} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline" dir="ltr">
                        {purchaseDocumentRef(po.id, po.number)!.number}
                      </Link>
                    ) : (
                      tis(locale, "shp.d.direct")
                    )
                  }
                />
                <InfoRow icon={Container} label={tis(locale, "shp.d.container")} value={<span className="font-mono">{shipment.container.containerNumber}</span>} ltr />
                <InfoRow icon={Stamp} label={tis(locale, "shp.d.seal")} value={shipment.container.sealNumber} ltr />
                <InfoRow icon={FileText} label={tis(locale, "shp.d.bl")} value={shipment.container.billOfLading} ltr />
                <InfoRow icon={Anchor} label={tis(locale, "shp.d.carrier")} value={shipment.container.shippingCompany} />
                <InfoRow icon={Ship} label={tis(locale, "shp.d.vessel")} value={shipment.container.vesselName} />
                <InfoRow
                  icon={Landmark}
                  label={tis(locale, "shp.d.customs")}
                  value={<StatusBadge label={customsLabel(locale, row.customs)} tone={CUSTOMS_TONE[row.customs]} />}
                />
              </div>
            </DashboardCard>
          </div>

          {/* Route & schedule */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <RouteCard row={row} />
          </div>

          {/* Tracking history (TA2-CSM-02-02) */}
          <div className="min-h-0 min-w-0 [&_>_*]:h-full">
            <DashboardCard
              title={tis(locale, "shp.d.history")}
              icon={<History className="size-3.5" aria-hidden />}
              headerTone="tab"
              className="min-h-0"
              bodyClassName="flex min-h-0 flex-1 flex-col overflow-y-auto p-0 lg:max-h-[340px]"
            >
              {history.length === 0 ? (
                <EmptyState icon={History} label={tis(locale, "shp.d.historyEmpty")} />
              ) : (
                <ol className="relative px-3.5 py-2">
                  {history.map((e, i) => {
                    const stage = e.stage ?? firstStageOf(e.status) ?? "at_factory";
                    const cancelled = e.status === "cancelled";
                    const Icon = cancelled ? Ban : STAGE_ICONS[stage];
                    const actor = locale === "ar" ? e.actorNameAr || e.actorNameEn : e.actorNameEn || e.actorNameAr;
                    return (
                      <li key={`${e.at}-${i}`} className="relative flex gap-3 pb-3 last:pb-1">
                        {i < history.length - 1 ? <span className="absolute start-[15px] top-8 bottom-0 w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
                        <span
                          className="relative z-[1] inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ background: cancelled ? "var(--am-danger-600)" : STAGE_COLORS[stage] }}
                          aria-hidden
                        >
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">
                            {cancelled ? statusLabel(locale, "cancelled") : e.stage ? stageLabel(locale, e.stage) : statusLabel(locale, e.status)}
                          </p>
                          <p className="text-[11px] tabular-nums text-[var(--am-text-muted)]">
                            {formatDateTime(e.at, locale)}
                            {actor ? ` · ${actor}` : ""}
                          </p>
                          {e.note ? <p className="mt-1 rounded-[8px] bg-[var(--am-surface-page)] px-2 py-1.5 text-[11.5px] text-[var(--am-text-primary)]">{e.note}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </DashboardCard>
          </div>
        </div>

        {/* Contents (TA2-CSM-03) */}
        <DashboardCard
          title={tis(locale, "shp.d.contents")}
          icon={<Package className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="relative z-[1] h-auto"
          bodyClassName="p-0"
          action={
            <span className="rounded-full bg-[var(--am-blue-100)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-blue-700)]">
              {formatCount(row.lineCount, locale)}
            </span>
          }
        >
          {row.lines.length === 0 ? (
            <EmptyState icon={Package} label={tis(locale, "shp.d.contentsEmpty")} />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="am-table w-full min-w-[900px] text-[12.5px]">
                  <thead className={THEAD}>
                    <tr>
                      <th className={TH}>{tis(locale, "shp.d.col.item")}</th>
                      <th className={TH}>{tis(locale, "shp.d.col.unit")}</th>
                      <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.expected")}</th>
                      <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.received")}</th>
                      <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.variance")}</th>
                      {showCost ? <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.unitCost")}</th> : null}
                      {showCost ? <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.value")}</th> : null}
                      <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.weight")}</th>
                      {showCost ? <th className={cn(TH, "text-end")}>{tis(locale, "shp.d.col.landed")}</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {row.lines.map((l) => {
                      const line = shipment.lines.find((x) => x.itemId === l.itemId)!;
                      const item = itemById.get(l.itemId);
                      return (
                        <tr key={l.itemId}>
                          <td className="px-3 py-2.5">
                            {item ? (
                              <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring group flex min-w-0 items-center gap-2 rounded">
                                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[var(--am-surface-page)] text-[var(--am-blue-700)]" aria-hidden>
                                  <Package className="size-4" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                                    {item.itemCode}
                                  </span>
                                  <span className="block max-w-[280px] truncate text-[11px] text-[var(--am-text-muted)]">{locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr}</span>
                                </span>
                              </Link>
                            ) : (
                              <span className="font-mono" dir="ltr">
                                {l.itemId}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[var(--am-text-secondary)]">{item?.unitOfMeasure ?? "—"}</td>
                          <td className="px-3 py-2.5 text-end font-semibold tabular-nums" dir="ltr">
                            {formatCount(l.expected, locale)}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                            {formatCount(l.received, locale)}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2.5 text-end font-bold tabular-nums",
                              l.variance < 0 ? (l.received > 0 ? "text-[var(--am-warning-600)]" : "text-[var(--am-text-muted)]") : "text-[var(--am-success-600)]",
                            )}
                            dir="ltr"
                          >
                            {l.variance === 0 ? "0" : formatCount(l.variance, locale)}
                          </td>
                          {showCost ? (
                            <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                              {formatUsd(line.unitCost, locale)}
                            </td>
                          ) : null}
                          {showCost ? (
                            <td className="px-3 py-2.5 text-end font-semibold tabular-nums" dir="ltr">
                              {formatUsd(line.quantity * line.unitCost, locale)}
                            </td>
                          ) : null}
                          <td className="px-3 py-2.5 text-end tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                            {line.weightKg > 0 ? `${formatCount(Math.round(line.weightKg * line.quantity * 10) / 10, locale)} kg` : "—"}
                          </td>
                          {showCost ? (
                            <td className="px-3 py-2.5 text-end font-bold tabular-nums text-[var(--am-success-600)]" dir="ltr">
                              {line.allocatedUnitCost != null ? formatUsd(line.allocatedUnitCost, locale) : "—"}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] font-bold">
                      <td className="px-3 py-2.5" colSpan={2}>
                        {tis(locale, "shp.d.total")}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatCount(totals.expected, locale)}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatCount(totals.received, locale)}
                      </td>
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatCount(totals.received - totals.expected, locale)}
                      </td>
                      {showCost ? <td /> : null}
                      {showCost ? (
                        <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                          {formatUsd(totals.value, locale)}
                        </td>
                      ) : null}
                      <td className="px-3 py-2.5 text-end tabular-nums" dir="ltr">
                        {formatCount(Math.round(totals.weight), locale)} kg
                      </td>
                      {showCost ? <td /> : null}
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
                {row.lines.map((l) => {
                  const line = shipment.lines.find((x) => x.itemId === l.itemId)!;
                  const item = itemById.get(l.itemId);
                  return (
                    <li key={l.itemId} className="px-3.5 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                            {item?.itemCode ?? l.itemId}
                          </p>
                          <p className="truncate text-[11px] text-[var(--am-text-muted)]">{item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : ""}</p>
                        </div>
                        {showCost ? (
                          <span className="shrink-0 text-[12.5px] font-bold tabular-nums" dir="ltr">
                            {formatUsd(line.quantity * line.unitCost, locale)}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <p className="text-[var(--am-text-muted)]">{tis(locale, "shp.d.col.expected")}</p>
                          <p className="font-semibold tabular-nums">{formatCount(l.expected, locale)}</p>
                        </div>
                        <div>
                          <p className="text-[var(--am-text-muted)]">{tis(locale, "shp.d.col.received")}</p>
                          <p className="font-semibold tabular-nums">{formatCount(l.received, locale)}</p>
                        </div>
                        <div>
                          <p className="text-[var(--am-text-muted)]">{tis(locale, "shp.d.col.variance")}</p>
                          <p className={cn("font-bold tabular-nums", l.variance < 0 && l.received > 0 && "text-[var(--am-warning-600)]")} dir="ltr">
                            {formatCount(l.variance, locale)}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </DashboardCard>

        <div className="am-apw-report-grid relative z-[1]">
          <div className="min-h-0 min-w-0">
            <ReceiveCard row={row} />
          </div>
          <div className="min-h-0 min-w-0">
            <CostingCard row={row} showCost={showCost} />
          </div>
        </div>

        {/* Documents & notes (TA2-CSM-01-13/14) */}
        <DashboardCard
          title={tis(locale, "shp.d.notes")}
          icon={<NotebookPen className="size-[18px]" aria-hidden />}
          headerTone="plain"
          className="relative z-[1] h-auto"
          bodyClassName="flex flex-wrap items-start justify-between gap-3 p-3.5"
        >
          <p className={cn("min-w-0 flex-1 whitespace-pre-wrap text-[13px]", shipment.documentNotes ? "text-[var(--am-text-primary)]" : "text-[var(--am-text-muted)]")} dir="auto">
            {shipment.documentNotes || tis(locale, "shp.d.notesEmpty")}
          </p>
          <dl className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 text-[11.5px]">
            <div>
              <dt className="text-[var(--am-text-muted)]">{tis(locale, "shp.d.created")}</dt>
              <dd className="font-semibold tabular-nums text-[var(--am-text-primary)]">{formatDateTime(shipment.createdAt, locale)}</dd>
            </div>
            <div>
              <dt className="text-[var(--am-text-muted)]">{tis(locale, "shp.d.updated")}</dt>
              <dd className="font-semibold tabular-nums text-[var(--am-text-primary)]">{formatDateTime(shipment.updatedAt, locale)}</dd>
            </div>
          </dl>
        </DashboardCard>
      </div>

      <ShipmentFormDialog open={editOpen && !terminal} editing={shipment} onClose={() => setEditOpen(false)} />

      {/* Stage + cancel dialogs */}
      <ModalDialog
        open={dialog != null}
        onClose={() => setDialog(null)}
        title={tis(locale, dialog === "cancel" ? "shp.cancelDlg.title" : "shp.stageDlg.title")}
        variant="brand"
        icon={dialog === "cancel" ? <Ban className="size-5" aria-hidden /> : <ArrowRight className="size-5 rtl:rotate-180" aria-hidden />}
        subtitle={<span dir="ltr">{shipment.number}</span>}
        size={dialog === "cancel" ? "md" : "lg"}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={() => setDialog(null)}>
              {tis(locale, "shp.cancel")}
            </button>
            <button
              type="button"
              className={cn("am-btn am-focus-ring", dialog === "cancel" ? "am-btn--danger" : "am-btn--primary")}
              onClick={confirm}
              disabled={dialog === "cancel" ? !note.trim() : !target || Boolean(options.find((o) => o.stage === target)?.blocked) || (needsArrival && !arrival)}
            >
              {tis(locale, "shp.confirm")}
            </button>
          </div>
        }
      >
        {dialog === "cancel" ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-[var(--am-text-secondary)]">{tis(locale, "shp.cancelDlg.body")}</p>
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">
                {tis(locale, "shp.cancelDlg.reason")} <span className="text-[var(--am-danger-600)]">*</span>
              </span>
              <textarea
                className={cn(FIELD_CLASS, "min-h-[96px] resize-y")}
                value={note}
                placeholder={tis(locale, "shp.cancelDlg.placeholder")}
                onChange={(e) => setNote(e.target.value)}
                autoFocus
                dir="auto"
              />
            </label>
          </div>
        ) : dialog === "stage" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 rounded-[10px] bg-[var(--am-surface-page)] px-3 py-2.5">
              {(() => {
                const Icon = STAGE_ICONS[row.stage];
                return (
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white" style={{ background: STAGE_COLORS[row.stage] }} aria-hidden>
                    <Icon className="size-4" />
                  </span>
                );
              })()}
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--am-text-muted)]">{tis(locale, "shp.stageDlg.current")}</p>
                <p className="truncate text-[13px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, row.stage)}</p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tis(locale, "shp.stageDlg.next")}</span>
              <div role="radiogroup" aria-label={tis(locale, "shp.stageDlg.next")} className="grid gap-2 sm:grid-cols-2">
                {options.map((o) => {
                  const Icon = STAGE_ICONS[o.stage];
                  const selected = target === o.stage;
                  return (
                    <button
                      key={o.stage}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={Boolean(o.blocked)}
                      onClick={() => setTarget(o.stage)}
                      className={cn(
                        "am-focus-ring flex min-w-0 items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-start am-transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        selected
                          ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_7%,var(--am-surface-raised))] shadow-[0_0_0_1px_var(--am-blue-700)]"
                          : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] enabled:hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]",
                      )}
                    >
                      <span
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ background: o.blocked ? "var(--am-text-muted)" : STAGE_COLORS[o.stage] }}
                        aria-hidden
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-bold text-[var(--am-text-primary)]">{stageLabel(locale, o.stage)}</span>
                        {o.blocked ? (
                          <span className="block truncate text-[11px] font-semibold text-[var(--am-warning-600)]">
                            {tis(locale, `shp.stageDlg.blocked.${o.blocked}` as ImportShipmentsKey)}
                          </span>
                        ) : (
                          <span className="block truncate text-[11px] text-[var(--am-text-muted)]">{statusLabel(locale, STAGE_STATUS[o.stage])}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {needsArrival ? (
              <label className="flex max-w-xs flex-col gap-1.5">
                <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tis(locale, "shp.stageDlg.arrival")}</span>
                <input type="date" className={FIELD_CLASS} dir="ltr" value={arrival} min={shipment.shipDate || undefined} max={todayIsoDate()} onChange={(e) => setArrival(e.target.value)} />
              </label>
            ) : null}
            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tis(locale, "shp.stageDlg.note")}</span>
              <textarea
                className={cn(FIELD_CLASS, "min-h-[80px] resize-y")}
                value={note}
                placeholder={tis(locale, "shp.stageDlg.notePlaceholder")}
                onChange={(e) => setNote(e.target.value)}
                dir="auto"
              />
            </label>
          </div>
        ) : null}
      </ModalDialog>
    </PageFrame>
  );
}

function DetailsInner({ shipmentId }: { shipmentId: string }) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const shipments = useImportShipments();

  if (!mounted) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
      </PageFrame>
    );
  }

  const shipment = shipments.find((s) => s.id === shipmentId || s.number === shipmentId);
  if (!shipment) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={Container} label={tis(locale, "shp.d.notFound")} />
        <Link href="/import-shipments" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tis(locale, "shp.d.back")}
        </Link>
      </PageFrame>
    );
  }
  return <ShipmentBody key={shipment.id} shipment={shipment} />;
}

/** `/import-shipments/[id]` — shipment record page (Annex 01 §6.2, TA2-CSM-01/02/03). */
export function ImportShipmentDetails({ shipmentId }: { shipmentId: string }) {
  return (
    <ToastProvider>
      <DetailsInner shipmentId={shipmentId} />
    </ToastProvider>
  );
}
