"use client";

"use no memo";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlarmClock,
  ArrowUpRight,
  BarChart3,
  Boxes,
  CircleAlert,
  Coins,
  Container,
  Download,
  Landmark,
  LayoutGrid,
  Package,
  PackageCheck,
  Plus,
  Scale,
  Search,
  Ship,
  Timer,
  TrendingUp,
} from "lucide-react";

import { ShipmentFormDialog } from "@/components/import-shipments/shipment-form-dialog";
import {
  etaHint,
  ReceiptMeter,
  ShipmentsHonestyNote,
  STAGE_COLORS,
  STAGE_ICONS,
  StageChip,
  stageLabel,
  statusLabel,
  supplierName,
} from "@/components/import-shipments/shipments-shared";
import { EmptyState, formatPct, formatUsd, SegmentedTabs } from "@/components/import-costs/import-costs-shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { RecordCardLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tis } from "@/i18n/import-shipments";
import { todayIsoDate } from "@/lib/browser-entity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { isoDateString, resolveDatePreset, type DateRangeValue } from "@/lib/date-range";
import { downloadCsvFile } from "@/lib/download-blob";
import { formatCount, formatIsoDate } from "@/lib/format";
import { upliftPct } from "@/lib/import-costs-overview";
import { useImportCosts } from "@/lib/import-costs-store";
import { isPreArrival } from "@/lib/import-shipment-stages";
import { buildImportShipmentsHub, type ShipmentRow } from "@/lib/import-shipments-overview";
import { useImportShipments } from "@/lib/import-shipments-store";
import { useItems } from "@/lib/items-store";
import { usePurchaseOrders } from "@/lib/purchase-orders-store";
import { containerDetailsHref, importCostDetailsHref, importShipmentDetailsHref, itemDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { useSuppliers } from "@/lib/suppliers-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useLocale } from "@/providers/locale-provider";
import type { ImportShipmentRecord } from "@/types/import-shipment";
import type { SupplierRecord } from "@/types/supplier";
import { nothingToExportTitle } from "@/i18n/ui-reasons";

const NO_SHIPMENTS: readonly ImportShipmentRecord[] = [];

type BoardTab = "active" | "water" | "port" | "done" | "all";

/* ─────────────────────────── Container board (TA2-CSM-06-01) ─────────────────────────── */

function ContainerCard({ row, supplier, showCost }: { row: ShipmentRow; supplier: SupplierRecord | undefined; showCost: boolean }) {
  const { locale } = useLocale();
  const s = row.shipment;
  const cancelled = s.status === "cancelled";
  const hint = etaHint(locale, row.daysToEta, row.delayed);
  return (
    <RecordCardLink
      // FE-20: a container card opens the container record (the shipment lists below open shipments).
      href={containerDetailsHref(s.id)}
      label={`${s.container.containerNumber || s.number}`}
      className="flex h-full flex-col gap-2.5 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-3 shadow-[0_1px_4px_rgba(8,60,130,0.05)] am-transition-colors hover:border-[color-mix(in_srgb,var(--am-blue-700)_40%,var(--am-border-default))]"
    >
      <div className="flex items-start gap-2.5">
        <span
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-white"
          style={{ background: cancelled ? "var(--am-text-muted)" : STAGE_COLORS[row.stage] }}
          aria-hidden
        >
          <Container className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[13.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
            {s.container.containerNumber || tis(locale, "ctr.board.noContainer")}
          </p>
          <p className="truncate text-[11px] text-[var(--am-text-muted)]">
            <span dir="ltr">{s.number}</span> · {supplierName(locale, supplier, s.supplierId)}
          </p>
        </div>
        {row.delayed ? (
          <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] px-2 py-0.5 text-[10.5px] font-bold text-[var(--am-danger-600)]">
            {hint}
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]" dir="auto">
        <span className="truncate font-semibold text-[var(--am-text-primary)]">{s.container.loadingPort || "—"}</span>
        <Ship className="size-3.5 shrink-0 text-[var(--am-blue-700)] rtl:-scale-x-100" aria-hidden />
        <span className="truncate font-semibold text-[var(--am-text-primary)]">{s.container.arrivalPort || "—"}</span>
        <span className="ms-auto shrink-0 tabular-nums">
          {s.actualArrivalDate ? formatIsoDate(s.actualArrivalDate, locale) : s.expectedArrivalDate ? formatIsoDate(s.expectedArrivalDate, locale) : "—"}
        </span>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] pt-2.5">
        <StageChip stage={row.stage} cancelled={cancelled} short />
        <span className="flex items-center gap-2 text-[11.5px]">
          {showCost ? (
            <span className="font-bold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
              {formatUsd(row.goodsValue + row.charges, locale, 0)}
            </span>
          ) : null}
          <ReceiptMeter pct={row.receiptPct} className="min-w-0" />
        </span>
      </div>
    </RecordCardLink>
  );
}

function BoardCard({
  rows,
  suppliers,
  showCost,
  onCreate,
}: {
  rows: ShipmentRow[];
  suppliers: Map<string, SupplierRecord>;
  showCost: boolean;
  onCreate: () => void;
}) {
  const { locale } = useLocale();
  const [tab, setTab] = useState<BoardTab>("active");
  const [query, setQuery] = useState("");
  const live = rows.filter((r) => r.status !== "cancelled");
  const groups: Record<BoardTab, ShipmentRow[]> = {
    active: live.filter((r) => r.status !== "closed"),
    water: live.filter((r) => isPreArrival(r.stage)),
    port: live.filter((r) => r.stage === "at_port" || r.stage === "in_customs"),
    done: live.filter((r) => r.stage === "received" || r.stage === "closed"),
    all: rows,
  };
  const q = query.trim().toLowerCase();
  const visible = groups[tab].filter((r) => {
    if (!q) return true;
    const s = r.shipment;
    const sup = suppliers.get(s.supplierId);
    return `${s.number} ${s.container.containerNumber} ${s.container.billOfLading} ${s.container.shippingCompany} ${sup?.nameEn ?? ""} ${sup?.nameAr ?? ""}`.toLowerCase().includes(q);
  });
  return (
    <DashboardCard
      title={tis(locale, "ctr.board.title")}
      icon={<LayoutGrid className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="relative z-[1] h-auto"
      bodyClassName="flex flex-col p-0"
      action={
        <div className="relative min-w-0 basis-full sm:basis-auto">
          <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-muted)]" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tis(locale, "shp.table.search")}
            aria-label={tis(locale, "shp.table.search")}
            className="am-focus-ring h-8 w-full rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] ps-7 pe-2 text-[12px] sm:w-[17rem]"
          />
        </div>
      }
    >
      <div className="border-b border-[var(--am-border-default)] px-3 py-2">
        <SegmentedTabs
          value={tab}
          onChange={setTab}
          label={tis(locale, "ctr.board.title")}
          options={[
            { id: "active" as const, label: tis(locale, "shp.kpi.totalFoot"), count: groups.active.length },
            { id: "water" as const, label: tis(locale, "ctr.kpi.onWater"), count: groups.water.length },
            { id: "port" as const, label: tis(locale, "shp.kpi.port"), count: groups.port.length },
            { id: "done" as const, label: tis(locale, "shp.flow.received"), count: groups.done.length },
            { id: "all" as const, label: tis(locale, "shp.status.all") },
          ]}
        />
      </div>
      {visible.length === 0 ? (
        <EmptyState icon={Container} label={rows.length === 0 ? tis(locale, "ctr.board.empty") : tis(locale, "shp.table.noMatch")}>
          {rows.length === 0 ? (
            <button type="button" className="am-btn am-btn--primary am-btn--sm am-focus-ring" onClick={onCreate}>
              <Plus className="size-3.5" aria-hidden />
              {tis(locale, "shp.new")}
            </button>
          ) : null}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 p-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,17.5rem),1fr))]">
          {visible.map((r) => (
            <li key={r.shipment.id} className="min-w-0">
              <ContainerCard row={r} supplier={suppliers.get(r.shipment.supplierId)} showCost={showCost} />
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Cost by container (TA2-CSM-06-04/05/06) ─────────────────────────── */

function CostCard({ rows }: { rows: ShipmentRow[] }) {
  const { locale } = useLocale();
  const costed = rows.filter((r) => r.cost && r.status !== "cancelled").sort((a, b) => b.goodsValue + b.charges - (a.goodsValue + a.charges)).slice(0, 6);
  const max = Math.max(1, ...costed.map((r) => r.goodsValue + r.charges));
  return (
    <DashboardCard
      title={tis(locale, "ctr.cost.title")}
      icon={<Scale className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
    >
      {costed.length === 0 ? (
        <EmptyState icon={Coins} label={tis(locale, "ctr.cost.empty")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {costed.map((r) => {
            const landed = r.goodsValue + r.charges;
            return (
              <li key={r.shipment.id}>
                <Link href={importCostDetailsHref(r.cost!.id)} className="am-focus-ring group block rounded-[8px]">
                  <div className="flex items-baseline justify-between gap-2 text-[12px]">
                    <span className="truncate font-mono font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]" dir="ltr">
                      {r.shipment.container.containerNumber || r.shipment.number}
                    </span>
                    <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]" dir="ltr">
                      <span className="font-bold text-[var(--am-text-primary)]">{formatUsd(landed, locale, 0)}</span>
                      <span className="ms-1.5">(+{formatPct(upliftPct(r.charges, r.goodsValue), locale)})</span>
                    </span>
                  </div>
                  <span className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[var(--am-surface-page)]" style={{ width: `${Math.max(8, (landed / max) * 100)}%` }}>
                    <span className="h-full bg-[var(--am-navy-800)]" style={{ width: `${(r.goodsValue / landed) * 100}%` }} />
                    <span className="h-full bg-[var(--am-blue-700)]" style={{ width: `${(r.charges / landed) * 100}%` }} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--am-text-secondary)]">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--am-navy-800)]" aria-hidden />
          {tis(locale, "shp.d.kpi.goods")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--am-blue-700)]" aria-hidden />
          {tis(locale, "shp.d.costCharges")}
        </span>
      </div>
      <p className="flex items-start gap-2 border-t border-[var(--am-border-default)] pt-2.5 text-[11.5px] text-[var(--am-text-muted)]">
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          <span className="font-bold text-[var(--am-text-secondary)]">{tis(locale, "ctr.profit.title")}: </span>
          {tis(locale, "shp.d.profitBlocked")}
        </span>
      </p>
    </DashboardCard>
  );
}

/* ─────────────────────────── Item quantities by container (TA2-CSM-06-07) ─────────────────────────── */

function ItemQtyCard({ rows }: { rows: ShipmentRow[] }) {
  const { locale } = useLocale();
  const items = useItems();
  const itemById = new Map(items.map((i) => [i.id, i] as const));
  const agg = new Map<string, { qty: number; containers: Set<string> }>();
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    for (const l of r.shipment.lines) {
      const a = agg.get(l.itemId) ?? { qty: 0, containers: new Set<string>() };
      a.qty += l.quantity;
      a.containers.add(r.shipment.id);
      agg.set(l.itemId, a);
    }
  }
  const list = [...agg.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 7);
  const max = Math.max(1, ...list.map(([, a]) => a.qty));
  return (
    <DashboardCard
      title={tis(locale, "ctr.qty.title")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3.5"
    >
      {list.length === 0 ? (
        <EmptyState icon={Package} label={tis(locale, "ctr.qty.empty")} />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {list.map(([itemId, a]) => {
            const item = itemById.get(itemId);
            const name = item ? (locale === "ar" ? item.nameAr || item.nameEn : item.nameEn || item.nameAr) : "";
            return (
              <li key={itemId}>
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  {item ? (
                    <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring min-w-0 truncate rounded font-bold text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]">
                      <span dir="ltr">{item.itemCode}</span>
                      <span className="ms-1.5 font-medium text-[var(--am-text-muted)]">{name}</span>
                    </Link>
                  ) : (
                    <span className="truncate font-mono" dir="ltr">
                      {itemId}
                    </span>
                  )}
                  <span className="shrink-0 tabular-nums text-[var(--am-text-secondary)]">
                    <span className="font-bold text-[var(--am-text-primary)]">{formatCount(a.qty, locale)}</span> · {formatCount(a.containers.size, locale)} {tis(locale, "ctr.qty.containers")}
                  </span>
                </div>
                <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--am-surface-page)]">
                  <span className="block h-full rounded-full bg-[var(--am-chart-secondary)]" style={{ width: `${Math.max(6, (a.qty / max) * 100)}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Received vs expected (TA2-CSM-06-09) ─────────────────────────── */

function VarianceCard({ rows }: { rows: ShipmentRow[] }) {
  const { locale } = useLocale();
  const list = rows
    .filter((r) => r.status !== "cancelled" && r.receivedUnits > 0)
    .sort((a, b) => a.receiptPct - b.receiptPct)
    .slice(0, 7);
  return (
    <DashboardCard
      title={tis(locale, "ctr.variance.title")}
      icon={<PackageCheck className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {list.length === 0 ? (
        <EmptyState icon={PackageCheck} label={tis(locale, "ctr.variance.empty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {list.map((r) => {
            const short = r.units - r.receivedUnits;
            return (
              <li key={r.shipment.id}>
                <RecordCardLink href={importShipmentDetailsHref(r.shipment.id)} label={r.shipment.number} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {r.shipment.container.containerNumber || r.shipment.number}
                    </span>
                    <span className="block text-[11px] tabular-nums text-[var(--am-text-secondary)]">
                      {formatCount(r.receivedUnits, locale)} / {formatCount(r.units, locale)}
                      {short > 0 ? (
                        <span className="font-semibold text-[var(--am-warning-600)]">
                          {" "}
                          · {formatCount(short, locale)} {tis(locale, "ctr.variance.short")}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ReceiptMeter pct={r.receiptPct} />
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/* ─────────────────────────── Page ─────────────────────────── */

function ContainersInner() {
  const { locale } = useLocale();
  const toast = useToast();
  const mounted = useClientMounted();
  const persona = useDemoPersona();
  const allShipments = useImportShipments();
  const orders = usePurchaseOrders();
  const costs = useImportCosts();
  const supplierList = useSuppliers();
  const shipments = mounted ? allShipments : NO_SHIPMENTS;
  const suppliers = useMemo(() => new Map(supplierList.map((s) => [s.id, s] as const)), [supplierList]);
  const [period, setPeriod] = useState<DateRangeValue>(() => resolveDatePreset("thisYear"));
  const [createOpen, setCreateOpen] = useState(false);
  const showCost = canViewCostClass("item_cost", persona);

  const from = isoDateString(period.start);
  const to = isoDateString(period.end);
  const today = todayIsoDate();
  const hub = useMemo(() => buildImportShipmentsHub(shipments, orders, costs, { from, to }, today), [shipments, orders, costs, from, to, today]);

  const live = hub.rows.filter((r) => r.status !== "cancelled");
  const withContainer = live.filter((r) => r.shipment.container.containerNumber).length;
  const onWater = live.filter((r) => isPreArrival(r.stage) && r.stage === "in_transit");
  const customs = live.filter((r) => r.stage === "in_customs").length;
  const atPort = live.filter((r) => r.stage === "at_port").length;
  const costed = live.filter((r) => r.cost);
  const charges = costed.reduce((s, r) => s + r.charges, 0);

  const kpis = [
    { id: "containers", icon: Container, tone: "blue" as const, label: tis(locale, "ctr.kpi.containers"), value: formatCount(live.length, locale), footer: `${tis(locale, "ctr.kpi.containersFoot")}: ${formatCount(withContainer, locale)}` },
    {
      id: "water",
      icon: Ship,
      tone: "blue" as const,
      label: tis(locale, "ctr.kpi.onWater"),
      value: formatCount(onWater.length, locale),
      footer: showCost ? `${tis(locale, "ctr.kpi.onWaterFoot")}: ${formatUsd(onWater.reduce((s, r) => s + r.goodsValue, 0), locale, 0)}` : tis(locale, "ctr.kpi.onWaterFoot"),
    },
    { id: "customs", icon: Landmark, tone: "orange" as const, label: tis(locale, "ctr.kpi.customs"), value: formatCount(customs, locale), footer: `${tis(locale, "ctr.kpi.customsFoot")}: ${formatCount(atPort, locale)}` },
    {
      id: "cost",
      icon: Coins,
      tone: "purple" as const,
      label: tis(locale, "ctr.kpi.importCost"),
      value: showCost ? formatUsd(charges, locale, 0) : "—",
      footer: `${tis(locale, "ctr.kpi.importCostFoot")}: ${formatCount(costed.length, locale)}`,
    },
    {
      id: "transit",
      icon: Timer,
      tone: "blue" as const,
      label: tis(locale, "ctr.kpi.avgTransit"),
      value: hub.avgTransitDays == null ? "—" : `${formatCount(Math.round(hub.avgTransitDays), locale)} ${tis(locale, "shp.form.days")}`,
      footer: tis(locale, "ctr.kpi.avgTransitFoot"),
    },
    {
      id: "ontime",
      icon: hub.delayed.length > 0 ? AlarmClock : TrendingUp,
      tone: hub.onTimePct != null && hub.onTimePct < 80 ? ("red" as const) : ("green" as const),
      label: tis(locale, "ctr.kpi.onTime"),
      value: hub.onTimePct == null ? "—" : `${formatCount(Math.round(hub.onTimePct), locale)}%`,
      footer: `${tis(locale, "ctr.kpi.onTimeFoot")}: ${formatCount(hub.delayed.length, locale)}`,
    },
  ];

  function exportCsv() {
    const cell = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const head = [
      tis(locale, "shp.table.container"),
      tis(locale, "shp.table.shipment"),
      tis(locale, "shp.table.supplier"),
      tis(locale, "shp.table.loading"),
      tis(locale, "shp.table.arrival"),
      tis(locale, "shp.table.eta"),
      tis(locale, "shp.table.actual"),
      tis(locale, "shp.table.stage"),
      tis(locale, "shp.table.status"),
      tis(locale, "shp.table.units"),
      ...(showCost ? [`${tis(locale, "shp.d.kpi.goods")} (USD)`, `${tis(locale, "shp.d.costCharges")} (USD)`] : []),
      tis(locale, "shp.table.receipt"),
    ];
    const lines = [head.map(cell).join(",")];
    for (const r of hub.rows) {
      const s = r.shipment;
      lines.push(
        [
          s.container.containerNumber,
          s.number,
          supplierName(locale, suppliers.get(s.supplierId), s.supplierId),
          s.container.loadingPort,
          s.container.arrivalPort,
          s.expectedArrivalDate,
          s.actualArrivalDate,
          stageLabel(locale, r.stage),
          statusLabel(locale, s.status),
          String(r.units),
          ...(showCost ? [r.goodsValue.toFixed(2), r.charges.toFixed(2)] : []),
          `${Math.round(r.receiptPct)}%`,
        ]
          .map(cell)
          .join(","),
      );
    }
    downloadCsvFile(lines.join("\n"), `azzam-marine-containers-${todayIsoDate()}.csv`);
    toast.push(tis(locale, "shp.toast.exported"));
  }

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />

      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          title={tis(locale, "ctr.title")}
          subtitle={tis(locale, "ctr.tagline")}
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/12 text-white ring-2 ring-white/30 lg:size-14">
              <Container className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <DateRangeFilter value={period} onChange={setPeriod} tone="onNavy" />
              <Link href="/import-shipments" className={BANNER_GHOST_BUTTON_CLASS} aria-label={tis(locale, "shp.title")}>
                <ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                <span className="max-lg:sr-only">{tis(locale, "shp.title")}</span>
              </Link>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={exportCsv} disabled={hub.rows.length === 0} title={(hub.rows.length === 0) ? nothingToExportTitle(locale) : undefined} aria-label={tis(locale, "shp.export")}>
                <Download className="size-3.5" aria-hidden />
                <span className="max-md:sr-only">{tis(locale, "shp.export")}</span>
              </button>
              <button type="button" className={BANNER_BUTTON_CLASS} onClick={() => setCreateOpen(true)}>
                <Plus className="size-4" aria-hidden />
                <span className="max-sm:sr-only">{tis(locale, "shp.new")}</span>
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

      <ShipmentsHonestyNote className="relative z-[1]" />

      <BoardCard rows={hub.rows} suppliers={suppliers} showCost={showCost} onCreate={() => setCreateOpen(true)} />

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0">{showCost ? <CostCard rows={hub.rows} /> : <ItemQtyCard rows={hub.rows} />}</div>
        <div className="min-h-0 min-w-0">{showCost ? <ItemQtyCard rows={hub.rows} /> : <VarianceCard rows={hub.rows} />}</div>
      </div>
      {showCost ? (
        <div className="am-apw-report-grid relative z-[1]">
          <div className="min-h-0 min-w-0">
            <VarianceCard rows={hub.rows} />
          </div>
          <div className="min-h-0 min-w-0">
            <DelayedCard rows={hub.delayed} suppliers={suppliers} />
          </div>
        </div>
      ) : null}

      <ShipmentFormDialog key={`ctr-new:${createOpen}`} open={createOpen} editing={null} onClose={() => setCreateOpen(false)} />
    </div>
  );
}

function DelayedCard({ rows, suppliers }: { rows: ShipmentRow[]; suppliers: Map<string, SupplierRecord> }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tis(locale, "shp.watch.delayed")}
      icon={<BarChart3 className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={PackageCheck} label={tis(locale, "shp.watch.emptyDelayed")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {rows.slice(0, 7).map((r) => {
            const Icon = STAGE_ICONS[r.stage];
            return (
              <li key={r.shipment.id}>
                <RecordCardLink href={importShipmentDetailsHref(r.shipment.id)} label={r.shipment.number} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white" style={{ background: STAGE_COLORS[r.stage] }} aria-hidden>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12.5px] font-bold text-[var(--am-text-primary)]" dir="ltr">
                      {r.shipment.container.containerNumber || r.shipment.number}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--am-text-muted)]">
                      {supplierName(locale, suppliers.get(r.shipment.supplierId), r.shipment.supplierId)} · {formatIsoDate(r.shipment.expectedArrivalDate, locale)}
                    </span>
                  </span>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums", "bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] text-[var(--am-danger-600)]")}>
                    {etaHint(locale, r.daysToEta, r.delayed)}
                  </span>
                </RecordCardLink>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}

/** `/containers` — container dashboard (TA2-CSM-06-01/04/05/06/07/09). */
export function ContainersOverview() {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <ContainersInner />
      </PageFrame>
    </ToastProvider>
  );
}
