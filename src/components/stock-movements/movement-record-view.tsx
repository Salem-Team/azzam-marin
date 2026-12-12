"use client";

"use no memo";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  Coins,
  FileText,
  Fingerprint,
  Hash,
  History,
  KeyRound,
  Layers,
  MessageSquareText,
  Package,
  Scale,
  Tag,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { PageFrame } from "@/components/layout/page-frame";
import { NUM, Note, ProfileRow, qtyTone, TableCard } from "@/components/stock-movements/movements-shared";
import { RecordCardLink, RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import {
  egp,
  EmptyState,
  GROUP_ICONS,
  itemName,
  ItemThumb,
  MovementBadge,
  signed,
  TH,
  THEAD,
  usd,
  warehouseName,
} from "@/components/warehouses/warehouses-shared";
import { tsm } from "@/i18n/stock-movements-hub";
import { twx, type WarehousesHubKey } from "@/i18n/warehouses-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import { formatCount, formatDateTime } from "@/lib/format";
import { buildMovementRecord, type LedgerRow } from "@/lib/inventory/stock-movements-hub";
import { useStockMovements, useWarehouseStock } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { itemDetailsHref, stockMovementDetailsHref, stockTransferDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useDemoPersona } from "@/lib/settings/demo-persona-store";
import { resolveMovementDocumentLink, stockMovementsHref } from "@/lib/stocktaking-integration";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";
import type { WarehouseRecord } from "@/types/warehouse";

const ACTIVITY_WINDOW_MS = 5_000;
const DOC_ACTIVITY_WINDOW_MS = 60_000;

function HistoryTable({ rows, whById }: { rows: LedgerRow[]; whById: Map<string, WarehouseRecord> }) {
  const { locale } = useLocale();
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[820px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={TH}>{tsm(locale, "smx.col.date")}</th>
              <th className={TH}>{tsm(locale, "smx.col.type")}</th>
              <th className={cn(TH, "text-end")}>{tsm(locale, "smx.col.qty")}</th>
              <th className={cn(TH, "text-end")}>{tsm(locale, "smx.col.balance")}</th>
              <th className={TH}>{tsm(locale, "smx.col.counterparty")}</th>
              <th className={TH}>{tsm(locale, "smx.col.reference")}</th>
              <th className={TH}>{tsm(locale, "smx.col.reason")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const m = r.movement;
              const doc = resolveMovementDocumentLink(m);
              const cp = r.counterpartyWarehouseId ? whById.get(r.counterpartyWarehouseId) : undefined;
              return (
                <RecordTableRow key={m.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[12px] tabular-nums">
                    <StretchedRecordLink href={stockMovementDetailsHref(m.id)} label={tsm(locale, "smx.ledger.open")}>
                      <span className="font-semibold text-[var(--am-blue-700)]">{formatDateTime(m.createdAt, locale)}</span>
                    </StretchedRecordLink>
                  </td>
                  <td className="px-3 py-2.5">
                    <MovementBadge type={m.type} />
                  </td>
                  <td className={cn(NUM, "font-extrabold", qtyTone(r.signedQty))} dir="ltr">
                    {signed(r.signedQty, locale)}
                  </td>
                  <td className={cn(NUM, "text-[12px] text-[var(--am-text-secondary)]")} dir="ltr">
                    {formatCount(r.before, locale)}
                    <ArrowRight className="mx-1 inline size-3 text-[var(--am-text-muted)]" aria-hidden />
                    <span className="font-bold text-[var(--am-text-primary)]">{formatCount(r.after, locale)}</span>
                  </td>
                  <td className="px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]">{cp ? warehouseName(cp, locale) : "—"}</td>
                  <td className="px-3 py-2.5 text-[11.5px]" dir="ltr">
                    {doc?.href ? (
                      <Link href={doc.href} className="am-focus-ring relative z-[2] rounded font-mono font-bold text-[var(--am-blue-700)] hover:underline" data-row-ignore>
                        {doc.id}
                      </Link>
                    ) : (
                      <span className="font-mono text-[var(--am-text-secondary)]">{m.referenceId || "—"}</span>
                    )}
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-2.5 text-[12px] text-[var(--am-text-secondary)]" title={m.reason}>
                    {m.reason || "—"}
                  </td>
                </RecordTableRow>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {rows.map((r) => (
          <li key={r.movement.id}>
            <RecordCardLink href={stockMovementDetailsHref(r.movement.id)} label={tsm(locale, "smx.ledger.open")} className="flex items-center justify-between gap-3 px-3.5 py-3">
              <span className="min-w-0">
                <MovementBadge type={r.movement.type} />
                <span className="mt-1 block text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(r.movement.createdAt, locale)}</span>
              </span>
              <span className="text-end">
                <span className={cn("block text-[13px] font-extrabold tabular-nums", qtyTone(r.signedQty))} dir="ltr">
                  {signed(r.signedQty, locale)}
                </span>
                <span className="block text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                  {formatCount(r.before, locale)} → {formatCount(r.after, locale)}
                </span>
              </span>
            </RecordCardLink>
          </li>
        ))}
      </ul>
    </>
  );
}

export function MovementRecordView({ movementId }: { movementId: string }) {
  const { locale, dir } = useLocale();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const persona = useDemoPersona();
  const warehouses = useWarehouses();
  const balances = useWarehouseStock();
  const movements = useStockMovements();
  const items = useItems();
  const activity = useClientActivity();
  const ready = mounted && whHydrated && itemsHydrated;
  const canSeeValue = mounted ? canViewCostClass("item_cost", persona) : false;

  const record = useMemo(
    () => (ready ? buildMovementRecord({ movementId, movements, balances, items }) : null),
    [ready, movementId, movements, balances, items],
  );
  const whById = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);

  if (!ready) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="h-[104px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
        <div className="am-kpi-grid" data-count="5" data-compact="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-[88px] animate-pulse rounded-[12px] bg-[var(--am-surface-raised)]" />
          ))}
        </div>
        <span className="sr-only">{tsm(locale, "smx.d.loading")}</span>
      </PageFrame>
    );
  }

  if (!record) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <EmptyState icon={History} label={tsm(locale, "smx.d.notFound")} />
        <Link href="/stock-movements" className="am-btn am-btn--secondary am-focus-ring mx-auto">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tsm(locale, "smx.d.back")}
        </Link>
      </PageFrame>
    );
  }

  const { row, counterpart } = record;
  const m = row.movement;
  const item = items.find((i) => i.id === m.itemId);
  const wh = whById.get(m.warehouseId);
  const cpWh = row.counterpartyWarehouseId ? whById.get(row.counterpartyWarehouseId) : undefined;
  const doc = resolveMovementDocumentLink(m);
  const GroupIcon = GROUP_ICONS[row.group];
  const isTransfer = row.group === "transfer";
  const isAdjustment = m.type === "adjustment";
  const title = item ? itemName(item, locale) : m.itemId;
  const typeLabel = twx(locale, `whx.mv.${m.type}` as WarehousesHubKey);
  const fromWh = m.type === "transfer_out" ? wh : cpWh;
  const toWh = m.type === "transfer_out" ? cpWh : wh;
  const mTime = Date.parse(m.createdAt);
  const events = activity
    .filter(
      (e) =>
        (e.entityType === "stock-movement" && e.entityId === m.id) ||
        (e.entityType === "stock" && e.entityId === m.itemId && Math.abs(Date.parse(e.createdAt) - mTime) <= ACTIVITY_WINDOW_MS) ||
        // Source-document activity (e.g. a transfer batch) posted around the same time.
        (Boolean(e.entityId) &&
          (e.entityId === m.referenceId || e.entityId === record.transferDocumentId) &&
          Math.abs(Date.parse(e.createdAt) - mTime) <= DOC_ACTIVITY_WINDOW_MS),
    )
    .slice(0, 6);

  const kpis = [
    {
      id: "qty",
      icon: GroupIcon,
      tone: row.signedQty < 0 ? ("orange" as const) : ("green" as const),
      label: tsm(locale, "smx.d.kpi.qty"),
      value: signed(row.signedQty, locale),
      footer: `${tsm(locale, "smx.d.kpi.unit")}: ${item?.unitOfMeasure ?? "—"}`,
    },
    {
      id: "before",
      icon: Layers,
      tone: "blue" as const,
      label: tsm(locale, "smx.d.kpi.before"),
      value: formatCount(row.before, locale),
      footer: wh ? warehouseName(wh, locale) : m.warehouseId,
    },
    {
      id: "after",
      icon: Scale,
      tone: row.after < 0 ? ("red" as const) : ("blue" as const),
      label: tsm(locale, "smx.d.kpi.after"),
      value: formatCount(row.after, locale),
      footer: isAdjustment ? tsm(locale, "smx.d.dirInferred") : wh ? warehouseName(wh, locale) : "",
    },
    {
      id: "now",
      icon: Boxes,
      tone: "purple" as const,
      label: tsm(locale, "smx.d.kpi.now"),
      value: formatCount(record.currentQty, locale),
      footer: `${tsm(locale, "smx.d.kpi.nowFoot")}: ${formatCount(record.itemMovementCount, locale)}`,
    },
    {
      id: "value",
      icon: Coins,
      tone: "purple" as const,
      label: tsm(locale, "smx.d.kpi.value"),
      value: !canSeeValue ? tsm(locale, "smx.d.kpi.valueHidden") : row.valueUsd != null ? usd(row.valueUsd, locale) : "—",
      footer: !canSeeValue
        ? tsm(locale, "smx.d.kpi.valueHiddenFoot")
        : row.valueUsd == null && row.valueEgp == null
          ? tsm(locale, "smx.d.kpi.valueNone")
          : egp(row.valueEgp, locale),
    },
  ];

  const detailsCard = (
    <DashboardCard
      title={tsm(locale, "smx.d.details")}
      icon={<FileText className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col divide-y divide-[var(--am-border-default)] px-3.5 py-1"
    >
      <ProfileRow icon={Fingerprint} label={tsm(locale, "smx.d.id")} value={<span className="font-mono text-[12px]">{m.id}</span>} ltr />
      <ProfileRow icon={CalendarClock} label={tsm(locale, "smx.d.date")} value={formatDateTime(m.createdAt, locale)} />
      <ProfileRow
        icon={Warehouse}
        label={tsm(locale, "smx.d.warehouse")}
        value={
          wh ? (
            <Link href={warehouseDetailsHref(wh.id)} className="am-focus-ring rounded text-[var(--am-blue-700)] hover:underline">
              {warehouseName(wh, locale)}
            </Link>
          ) : (
            m.warehouseId
          )
        }
      />
      <ProfileRow
        icon={row.signedQty < 0 ? ArrowUpRight : ArrowDownLeft}
        label={tsm(locale, "smx.d.direction")}
        value={
          <span className="flex flex-wrap items-center gap-1.5">
            {tsm(locale, row.signedQty < 0 ? "smx.d.dirOut" : "smx.d.dirIn")}
            {isAdjustment ? (
              <span className="rounded-full bg-[var(--am-surface-page)] px-1.5 text-[10.5px] font-bold text-[var(--am-text-muted)]">{tsm(locale, "smx.d.dirInferred")}</span>
            ) : null}
          </span>
        }
      />
      <ProfileRow icon={MessageSquareText} label={tsm(locale, "smx.d.reason")} value={m.reason} />
      <ProfileRow
        icon={FileText}
        label={tsm(locale, "smx.d.reference")}
        value={
          doc?.href ? (
            <Link href={doc.href} className="am-focus-ring rounded font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
              {locale === "ar" ? doc.labelAr : doc.labelEn} · {doc.id}
            </Link>
          ) : m.referenceId ? (
            <span className="font-mono" dir="ltr">
              {m.referenceId}
            </span>
          ) : (
            ""
          )
        }
      />
      {m.referenceType ? <ProfileRow icon={Tag} label={tsm(locale, "smx.d.referenceType")} value={m.referenceType} ltr /> : null}
      {m.operationId ? (
        <ProfileRow icon={KeyRound} label={tsm(locale, "smx.d.operation")} value={<span className="font-mono text-[11.5px]">{m.operationId}</span>} ltr />
      ) : null}
    </DashboardCard>
  );

  const itemCard = (
    <DashboardCard
      title={tsm(locale, "smx.d.item")}
      icon={<Package className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={
        item ? (
          <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tsm(locale, "smx.d.openItem")}
          </Link>
        ) : null
      }
    >
      <div className="flex items-center gap-3">
        <ItemThumb src={item?.imageSrc ?? null} code={item?.itemCode ?? m.itemId} size={48} />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[14px] font-bold text-[var(--am-text-primary)]">{title}</p>
          <p className="text-[11.5px] font-semibold text-[var(--am-text-muted)]" dir="ltr">
            {item?.itemCode ?? m.itemId}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 rounded-[10px] bg-[var(--am-surface-page)] p-2.5 text-[11.5px]">
        <div className="min-w-0">
          <dt className="text-[var(--am-text-muted)]">{tsm(locale, "smx.d.partNo")}</dt>
          <dd className="truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
            {item?.partNumber || "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--am-text-muted)]">{tsm(locale, "smx.d.oem")}</dt>
          <dd className="truncate font-bold text-[var(--am-text-primary)]" dir="ltr">
            {item?.oemNumber || "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--am-text-muted)]">{tsm(locale, "smx.d.unit")}</dt>
          <dd className="truncate font-bold text-[var(--am-text-primary)]">{item?.unitOfMeasure || "—"}</dd>
        </div>
      </dl>
      <div className="min-h-0">
        <p className="mb-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tsm(locale, "smx.d.balances")}</p>
        {record.itemBalances.length === 0 ? (
          <p className="text-[12px] text-[var(--am-text-muted)]">{tsm(locale, "smx.d.balancesEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {record.itemBalances.map((b) => {
              const w = whById.get(b.warehouseId);
              const current = b.warehouseId === m.warehouseId;
              return (
                <li
                  key={b.warehouseId}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-[8px] px-2 py-1 text-[12px]",
                    current ? "bg-[color-mix(in_srgb,var(--am-blue-700)_8%,var(--am-surface-raised))] font-bold" : "",
                  )}
                >
                  <Link href={warehouseDetailsHref(b.warehouseId)} className="am-focus-ring min-w-0 truncate rounded text-[var(--am-text-primary)] hover:text-[var(--am-blue-700)]">
                    {w ? warehouseName(w, locale) : b.warehouseId}
                  </Link>
                  <span className={cn("shrink-0 tabular-nums", b.qty <= 0 ? "text-[var(--am-danger-600)]" : "text-[var(--am-text-primary)]")} dir="ltr">
                    {formatCount(b.qty, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DashboardCard>
  );

  const transferCard = isTransfer ? (
    <DashboardCard
      title={tsm(locale, "smx.d.transfer")}
      icon={<ArrowLeftRight className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col gap-3 p-3.5"
      action={
        record.transferDocumentId ? (
          <Link href={stockTransferDetailsHref(record.transferDocumentId)} className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tsm(locale, "smx.d.openTransfer")}
          </Link>
        ) : null
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {[
          { key: "from", label: tsm(locale, "smx.d.transferFrom"), w: fromWh },
          { key: "to", label: tsm(locale, "smx.d.transferTo"), w: toWh },
        ].map((side, i) => (
          <div key={side.key} className={cn("min-w-0 rounded-[10px] border border-[var(--am-border-default)] p-2.5", i === 1 && "col-start-3")}>
            <p className="text-[10.5px] font-semibold text-[var(--am-text-muted)]">{side.label}</p>
            {side.w ? (
              <Link href={warehouseDetailsHref(side.w.id)} className="am-focus-ring block truncate rounded text-[13px] font-bold text-[var(--am-blue-700)] hover:underline">
                {warehouseName(side.w, locale)}
              </Link>
            ) : (
              <p className="text-[13px] font-bold text-[var(--am-text-muted)]">—</p>
            )}
          </div>
        ))}
        <span className="col-start-2 row-start-1 inline-flex size-8 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--am-purple-600)_12%,var(--am-surface-raised))] text-[var(--am-purple-600)]">
          <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
        </span>
      </div>
      <div>
        <p className="mb-1.5 text-[11.5px] font-bold text-[var(--am-text-secondary)]">{tsm(locale, "smx.d.otherLeg")}</p>
        {counterpart ? (
          <RecordCardLink
            href={stockMovementDetailsHref(counterpart.id)}
            label={tsm(locale, "smx.d.otherLeg")}
            className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--am-border-default)] px-3 py-2"
          >
            <span className="min-w-0">
              <MovementBadge type={counterpart.type} />
              <span className="mt-1 block text-[11px] tabular-nums text-[var(--am-text-muted)]">{formatDateTime(counterpart.createdAt, locale)}</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--am-text-secondary)]" dir="ltr">
              {counterpart.id}
            </span>
          </RecordCardLink>
        ) : (
          <p className="text-[12px] text-[var(--am-text-muted)]">{tsm(locale, "smx.d.noLeg")}</p>
        )}
      </div>
    </DashboardCard>
  ) : null;

  const activityCard = (
    <DashboardCard
      title={tsm(locale, "smx.d.activity")}
      icon={<History className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
    >
      {events.length === 0 ? (
        <EmptyState icon={History} label={tsm(locale, "smx.d.activityEmpty")} />
      ) : (
        <ul className="divide-y divide-[var(--am-border-default)]">
          {events.map((ev) => (
            <li key={ev.id} className="px-3.5 py-2.5">
              <p className="text-[12.5px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
              <p className="mt-0.5 text-[11px] text-[var(--am-text-muted)]">
                {tsm(locale, "smx.d.by")} {locale === "ar" ? ev.actorNameAr : ev.actorNameEn} · <span className="tabular-nums">{formatDateTime(ev.createdAt, locale)}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </DashboardCard>
  );

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link href="/stock-movements" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {tsm(locale, "smx.d.back")}
              </Link>
            }
            title={title}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white">
                  <GroupIcon className="size-3" aria-hidden />
                  {typeLabel}
                </span>
                {item ? (
                  <span dir="ltr" className="font-bold text-white">
                    {item.itemCode}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 text-white/80">
                  <Warehouse className="size-3" aria-hidden />
                  {wh ? warehouseName(wh, locale) : m.warehouseId}
                </span>
                <span className="inline-flex items-center gap-1 text-white/75 tabular-nums">
                  <CalendarClock className="size-3" aria-hidden />
                  {formatDateTime(m.createdAt, locale)}
                </span>
              </span>
            }
            leading={
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
                <GroupIcon className="size-6 lg:size-7" aria-hidden />
              </span>
            }
            actions={
              <>
                {item ? (
                  <Link href={stockMovementsHref({ item: item.id })} className={BANNER_GHOST_BUTTON_CLASS}>
                    <History className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsm(locale, "smx.d.historyAll")}</span>
                  </Link>
                ) : null}
                {isTransfer && record.transferDocumentId ? (
                  <Link href={stockTransferDetailsHref(record.transferDocumentId)} className={BANNER_GHOST_BUTTON_CLASS}>
                    <ArrowLeftRight className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsm(locale, "smx.d.openTransfer")}</span>
                  </Link>
                ) : null}
                {item ? (
                  <Link href={itemDetailsHref(item.itemCode)} className={BANNER_GHOST_BUTTON_CLASS}>
                    <Hash className="size-3.5" aria-hidden />
                    <span className="hidden md:inline">{tsm(locale, "smx.d.openItem")}</span>
                  </Link>
                ) : null}
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="5" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="am-ptr-mid-grid relative z-[1]">
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {detailsCard}
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {itemCard}
          </div>
          <div className="min-h-0 min-w-0 [&_>_*]:h-full" dir={dir}>
            {transferCard ?? activityCard}
          </div>
        </div>

        <div className="relative z-[1]">
          <TableCard
            title={tsm(locale, "smx.d.history")}
            icon={History}
            action={
              item ? (
                <Link href={stockMovementsHref({ item: item.id, warehouse: m.warehouseId })} className="am-btn am-btn--secondary am-btn--sm am-focus-ring">
                  {tsm(locale, "smx.d.historyAll")}
                </Link>
              ) : null
            }
          >
            {record.history.length === 0 ? (
              <EmptyState icon={History} label={tsm(locale, "smx.d.historyEmpty")} />
            ) : (
              <HistoryTable rows={record.history} whById={whById} />
            )}
          </TableCard>
        </div>

        {transferCard ? <div className="relative z-[1]">{activityCard}</div> : null}

        <Note k="smx.d.honesty" className="relative z-[1]" />
      </div>
    </PageFrame>
  );
}
