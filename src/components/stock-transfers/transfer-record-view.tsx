"use client";

"use no memo";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef } from "react";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  CalendarClock,
  Copy,
  FileText,
  Layers,
  MapPin,
  Repeat,
  TriangleAlert,
  Warehouse,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { TransferStatusBadge, whLabel, type WhMap } from "@/components/stock-transfers/stock-transfers-shared";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { EmptyState, ItemThumb, KindChip, kindLabel, TH, THEAD } from "@/components/warehouses/warehouses-shared";
import { tst } from "@/i18n/stock-transfers-hub";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { formatCount, formatDateTime } from "@/lib/format";
import {
  buildTransferDocuments,
  findTransferDocument,
  shortTransferId,
  type TransferDocument,
} from "@/lib/inventory/stock-transfers-hub";
import { useStockMovements } from "@/lib/inventory-stock-store";
import { useItems, useItemsHydrated } from "@/lib/items-store";
import { itemDetailsHref, stockMovementDetailsHref, stockTransferDetailsHref, warehouseDetailsHref } from "@/lib/record-routes";
import { useClientMounted } from "@/lib/use-client-mounted";
import { useWarehouses, useWarehousesHydrated } from "@/lib/warehouses-store";
import { WAREHOUSE_KIND_ICON } from "@/lib/warehouses/warehouse-ui";
import { useLocale } from "@/providers/locale-provider";

function LegLink({ id }: { id: string | null }) {
  if (!id) return <span className="text-[var(--am-text-muted)]">—</span>;
  return (
    <Link
      href={stockMovementDetailsHref(id)}
      className="am-focus-ring relative z-[2] inline-block max-w-[10rem] truncate rounded font-mono text-[11.5px] font-semibold text-[var(--am-blue-700)] hover:underline"
      dir="ltr"
      title={id}
    >
      {id}
    </Link>
  );
}

function WarehouseEnd({ role, warehouseId, whById, units }: { role: "source" | "destination"; warehouseId: string; whById: WhMap; units: number }) {
  const { locale } = useLocale();
  const w = warehouseId ? whById.get(warehouseId) : undefined;
  const address = w ? (locale === "ar" ? w.addressAr || w.addressEn : w.addressEn || w.addressAr) : "";
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] p-3">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--am-text-muted)]">
        {tst(locale, role === "source" ? "stx.d.source" : "stx.d.destination")}
      </p>
      <div className="flex items-start gap-2.5">
        {w ? <KindChip kind={w.kind} icon={WAREHOUSE_KIND_ICON[w.kind] ?? Warehouse} /> : <KindChip kind="other" icon={Warehouse} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold text-[var(--am-text-primary)]">{whLabel(whById, warehouseId, locale)}</p>
          {w ? (
            <p className="truncate text-[11px] text-[var(--am-text-muted)]">
              <span dir="ltr" className="font-semibold">
                {w.code}
              </span>{" "}
              · {kindLabel(locale, w.kind)}
            </p>
          ) : null}
        </div>
      </div>
      {address ? (
        <p className="flex items-start gap-1.5 text-[11.5px] text-[var(--am-text-secondary)]">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span className="line-clamp-2">{address}</span>
        </p>
      ) : null}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--am-border-default)] pt-2">
        <span className={cn("text-[15px] font-extrabold tabular-nums", role === "source" ? "text-[var(--am-blue-700)]" : "text-[var(--am-success-600)]")} dir="ltr">
          {role === "source" ? "−" : "+"}
          {formatCount(units, locale)}
        </span>
        {w ? (
          <Link href={warehouseDetailsHref(w.id)} className="am-focus-ring rounded text-[12px] font-bold text-[var(--am-blue-700)] hover:underline">
            {tst(locale, "stx.d.openWarehouse")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
      <dt className="shrink-0 text-[11.5px] font-semibold text-[var(--am-text-muted)]">{label}</dt>
      <dd className="min-w-0 text-[12.5px] font-semibold text-[var(--am-text-primary)] sm:text-end">{children}</dd>
    </div>
  );
}

function LinesCard({ doc }: { doc: TransferDocument }) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={tst(locale, "stx.d.lines")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        <span className="rounded-full bg-[var(--am-surface-page)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--am-text-secondary)]">
          {formatCount(doc.lines.length, locale)}
        </span>
      }
    >
      <div className="hidden overflow-x-auto md:block">
        <table className="am-table w-full min-w-[760px] text-[12.5px]">
          <thead className={THEAD}>
            <tr>
              <th className={cn(TH, "w-10 text-center")}>#</th>
              <th className={TH}>{tst(locale, "stx.d.item")}</th>
              <th className={cn(TH, "text-end")}>{tst(locale, "stx.d.qty")}</th>
              <th className={TH}>{tst(locale, "stx.d.outLeg")}</th>
              <th className={TH}>{tst(locale, "stx.d.inLeg")}</th>
              <th className={TH}>{tst(locale, "stx.table.status")}</th>
            </tr>
          </thead>
          <tbody>
            {doc.lines.map((l, i) => (
              <tr key={l.key} className="border-t border-[var(--am-border-default)]">
                <td className="px-3 py-2.5 text-center text-[11px] font-bold tabular-nums text-[var(--am-text-muted)]">{formatCount(i + 1, locale)}</td>
                <td className="px-3 py-2.5">
                  <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring group flex min-w-0 items-center gap-2.5 rounded">
                    <ItemThumb src={l.imageSrc} code={l.itemCode} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)] group-hover:underline">
                        {locale === "ar" ? l.nameAr : l.nameEn}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                        {l.itemCode}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-end">
                  <span className="font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(l.qty, locale)}</span>{" "}
                  <span className="text-[11px] text-[var(--am-text-muted)]">{l.unit}</span>
                </td>
                <td className="px-3 py-2.5">
                  <LegLink id={l.outMovementId || null} />
                </td>
                <td className="px-3 py-2.5">
                  <LegLink id={l.inMovementId} />
                </td>
                <td className="px-3 py-2.5">
                  <StatusBadge label={tst(locale, l.paired ? "stx.status.paired" : "stx.status.unpaired")} tone={l.paired ? "approved" : "out"} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--am-border-default)] bg-[var(--am-surface-page)] text-[12px] font-bold text-[var(--am-text-primary)]">
              <td />
              <td className="px-3 py-2.5">{tst(locale, "stx.table.total")}</td>
              <td className="px-3 py-2.5 text-end tabular-nums">{formatCount(doc.units, locale)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="divide-y divide-[var(--am-border-default)] md:hidden">
        {doc.lines.map((l) => (
          <li key={l.key} className="flex flex-col gap-2 px-3.5 py-3">
            <div className="flex items-start gap-2.5">
              <ItemThumb src={l.imageSrc} code={l.itemCode} size={36} />
              <Link href={itemDetailsHref(l.itemCode)} className="am-focus-ring min-w-0 flex-1 rounded">
                <span className="block truncate text-[13px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? l.nameAr : l.nameEn}</span>
                <span className="block font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
                  {l.itemCode}
                </span>
              </Link>
              <span className="text-end">
                <span className="block text-[15px] font-extrabold tabular-nums text-[var(--am-text-primary)]">{formatCount(l.qty, locale)}</span>
                <span className="block text-[10.5px] text-[var(--am-text-muted)]">{l.unit}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[var(--am-text-muted)]">{tst(locale, "stx.d.outLeg")}</span>
                <LegLink id={l.outMovementId || null} />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[var(--am-text-muted)]">{tst(locale, "stx.d.inLeg")}</span>
                <LegLink id={l.inMovementId} />
              </span>
              <StatusBadge label={tst(locale, l.paired ? "stx.status.paired" : "stx.status.unpaired")} tone={l.paired ? "approved" : "out"} />
            </div>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}

function ActivityCard({ documentId }: { documentId: string }) {
  const { locale } = useLocale();
  const activity = useClientActivity();
  const rows = activity.filter((e) => e.entityType === "stock-transfer" && e.entityId === documentId);
  return (
    <DashboardCard
      title={tst(locale, "stx.d.activity")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
    >
      {rows.length === 0 ? (
        <EmptyState icon={Activity} label={tst(locale, "stx.d.activityEmpty")} />
      ) : (
        <ol className="flex flex-col px-3.5 py-2">
          {rows.map((ev) => (
            <li key={ev.id} className="flex gap-3 py-2.5 ps-1">
              <span className="mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                <CalendarClock className="size-3.5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1 border-b border-[var(--am-border-default)] pb-2.5">
                <p className="text-[13px] font-semibold text-[var(--am-text-primary)]">{locale === "ar" ? ev.summaryAr : ev.summaryEn}</p>
                <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                  {formatDateTime(ev.createdAt, locale)} · {locale === "ar" ? ev.actorNameAr : ev.actorNameEn}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}

function TransferRecordInner({ documentId }: { documentId: string }) {
  const { locale } = useLocale();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const mounted = useClientMounted();
  const whHydrated = useWarehousesHydrated();
  const itemsHydrated = useItemsHydrated();
  const warehouses = useWarehouses();
  const items = useItems();
  const movements = useStockMovements();
  const ready = mounted && whHydrated && itemsHydrated;
  const postedToast = useRef(false);

  const documents = useMemo(() => (ready ? buildTransferDocuments(movements, items) : []), [ready, movements, items]);
  const doc = findTransferDocument(documents, documentId);
  const whById: WhMap = useMemo(() => new Map(warehouses.map((w) => [w.id, w] as const)), [warehouses]);

  // Legacy ids (pair key / movement id) → canonical document URL.
  useEffect(() => {
    if (doc && doc.id !== documentId) router.replace(stockTransferDetailsHref(doc.id));
  }, [doc, documentId, router]);

  useEffect(() => {
    if (!doc || postedToast.current || searchParams.get("posted") !== "1") return;
    postedToast.current = true;
    toast.push(tst(locale, "stx.toast.posted"));
    router.replace(stockTransferDetailsHref(doc.id), { scroll: false });
  }, [doc, searchParams, toast, locale, router]);

  if (!ready) {
    return (
      <PageSurface
        fill={false}
        className="min-h-[240px] animate-pulse bg-[color-mix(in_srgb,var(--am-surface-page)_60%,var(--am-surface-raised))]"
        aria-hidden
      >
        <span className="sr-only">Loading</span>
      </PageSurface>
    );
  }

  if (!doc) {
    return (
      <PageSurface fill={false} className="flex flex-col items-center justify-center gap-3 px-4 py-14 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
          <ArrowLeftRight className="size-6" aria-hidden />
        </span>
        <h1 className="text-[16px] font-bold text-[var(--am-text-primary)]">{tst(locale, "stx.d.notFound")}</h1>
        <p className="max-w-md text-[12.5px] text-[var(--am-text-secondary)]">{tst(locale, "stx.d.notFoundBody")}</p>
        <p className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
          {documentId}
        </p>
        <Link href="/stock-transfers" className="am-btn am-btn--primary am-focus-ring">
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
          {tst(locale, "stx.d.back")}
        </Link>
      </PageSurface>
    );
  }

  const from = whById.get(doc.fromWarehouseId);
  const to = whById.get(doc.toWarehouseId);
  const sent = doc.lines.filter((l) => l.outMovementId).reduce((s, l) => s + l.qty, 0);
  const received = doc.lines.filter((l) => l.inMovementId).reduce((s, l) => s + l.qty, 0);
  const isBatch = doc.referenceType === "transfer-batch";

  async function copyId() {
    try {
      await navigator.clipboard.writeText(doc!.id);
      toast.push(tst(locale, "stx.d.copied"));
    } catch {
      /* clipboard may be blocked — no-op */
    }
  }

  const tiles = [
    { id: "lines", icon: Boxes, tone: "purple" as const, label: tst(locale, "stx.d.kpi.lines"), value: formatCount(doc.lines.length, locale), footer: tst(locale, "stx.kpi.linesFoot") },
    { id: "units", icon: Layers, tone: "green" as const, label: tst(locale, "stx.d.kpi.units"), value: formatCount(doc.units, locale), footer: tst(locale, "stx.kpi.unitsFoot") },
    {
      id: "from",
      icon: Warehouse,
      tone: "blue" as const,
      label: tst(locale, "stx.d.kpi.from"),
      value: from?.code ?? "—",
      footer: whLabel(whById, doc.fromWarehouseId, locale),
      href: from ? warehouseDetailsHref(from.id) : undefined,
    },
    {
      id: "to",
      icon: Warehouse,
      tone: "orange" as const,
      label: tst(locale, "stx.d.kpi.to"),
      value: to?.code ?? "—",
      footer: whLabel(whById, doc.toWarehouseId, locale),
      href: to ? warehouseDetailsHref(to.id) : undefined,
    },
  ];

  const againHref = `/stock-transfers?from=${encodeURIComponent(doc.fromWarehouseId)}${doc.toWarehouseId ? `&to=${encodeURIComponent(doc.toWarehouseId)}` : ""}`;
  const canRepeat = Boolean(from && from.status === "active" && to && to.status === "active");

  return (
    <div className="am-ptr-home relative flex w-full min-w-0 flex-col overflow-x-clip">
      <div className="am-dash-waves" aria-hidden />
      <div className="relative z-[1] shrink-0">
        <ModuleBanner
          eyebrow={
            <Link href="/stock-transfers" className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white">
              <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
              {tst(locale, "stx.d.back")}
            </Link>
          }
          title={shortTransferId(doc.id)}
          subtitle={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-bold text-white">
                <span>{whLabel(whById, doc.fromWarehouseId, locale)}</span>
                <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
                <span>{whLabel(whById, doc.toWarehouseId, locale)}</span>
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                  doc.unpairedLines === 0 ? "bg-emerald-400/20 text-emerald-100" : "bg-red-400/25 text-red-100",
                )}
              >
                <span className={cn("size-1.5 rounded-full", doc.unpairedLines === 0 ? "bg-emerald-300" : "bg-red-300")} aria-hidden />
                {tst(locale, doc.unpairedLines === 0 ? "stx.status.paired" : doc.unpairedLines < doc.lines.length ? "stx.status.partial" : "stx.status.unpaired")}
              </span>
              <span className="text-white/80">{formatDateTime(doc.createdAt, locale)}</span>
            </span>
          }
          leading={
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/30 lg:size-14">
              <ArrowLeftRight className="size-6 lg:size-7" aria-hidden />
            </span>
          }
          actions={
            <>
              <button type="button" className={BANNER_GHOST_BUTTON_CLASS} onClick={copyId} aria-label={tst(locale, "stx.d.copy")}>
                <Copy className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tst(locale, "stx.d.copy")}</span>
              </button>
              {canRepeat ? (
                <Link href={againHref} className={BANNER_BUTTON_CLASS}>
                  <Repeat className="size-4" aria-hidden />
                  <span className="hidden sm:inline">{tst(locale, "stx.d.again")}</span>
                </Link>
              ) : null}
            </>
          }
        />
        <div className="am-dash-kpi-overlap relative z-10">
          <div className="am-kpi-grid" data-count="4" data-compact="true" role="list" aria-label="KPIs">
            {tiles.map(({ id, ...tile }) => (
              <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                <KpiTile {...tile} valueTone={tile.tone === "purple" ? "neutral" : tile.tone} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {doc.unpairedLines > 0 ? (
        <p
          role="status"
          className="relative z-[1] flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-danger-600)_30%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-danger-600)_6%,var(--am-surface-raised))] px-3 py-2 text-[12.5px] font-semibold text-[var(--am-text-primary)]"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-danger-600)]" aria-hidden />
          {tst(locale, "stx.d.unpairedNote")}
        </p>
      ) : null}

      <div className="am-apw-report-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tst(locale, "stx.d.route")}
            icon={<ArrowLeftRight className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="flex flex-col items-stretch gap-2 p-3.5 sm:flex-row sm:items-center"
          >
            <WarehouseEnd role="source" warehouseId={doc.fromWarehouseId} whById={whById} units={sent} />
            <span className="inline-flex size-9 shrink-0 items-center justify-center self-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]" aria-hidden>
              <ArrowRight className="hidden size-4 rtl:rotate-180 sm:block" />
              <ArrowDown className="size-4 sm:hidden" />
            </span>
            <WarehouseEnd role="destination" warehouseId={doc.toWarehouseId} whById={whById} units={received} />
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&_>_*]:h-full">
          <DashboardCard
            title={tst(locale, "stx.d.details")}
            icon={<FileText className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-auto min-h-0"
            bodyClassName="px-3.5 py-1.5"
            action={<TransferStatusBadge doc={doc} />}
          >
            <dl className="divide-y divide-[var(--am-border-default)]">
              <DetailRow label={tst(locale, "stx.d.docId")}>
                <span className="break-all font-mono text-[11.5px]" dir="ltr">
                  {doc.id}
                </span>
              </DetailRow>
              <DetailRow label={tst(locale, "stx.d.postedAt")}>{formatDateTime(doc.createdAt, locale)}</DetailRow>
              <DetailRow label={tst(locale, "stx.d.reason")}>{doc.reason || "—"}</DetailRow>
              <DetailRow label={tst(locale, "stx.d.refType")}>
                {isBatch ? tst(locale, "stx.d.refType.batch") : doc.referenceType || tst(locale, "stx.d.refType.other")}
              </DetailRow>
              {doc.referenceId && doc.referenceId !== doc.id ? (
                <DetailRow label={tst(locale, "stx.d.reference")}>
                  <span className="break-all font-mono text-[11.5px]" dir="ltr">
                    {doc.referenceId}
                  </span>
                </DetailRow>
              ) : null}
            </dl>
          </DashboardCard>
        </div>
      </div>

      <div className="relative z-[1]">
        <LinesCard doc={doc} />
      </div>

      <div className="relative z-[1]">
        <ActivityCard documentId={doc.id} />
      </div>

      <p
        role="note"
        className="relative z-[1] rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[11.5px] font-medium text-[var(--am-text-secondary)]"
      >
        {tst(locale, "stx.honesty")}
      </p>
    </div>
  );
}

/** `/stock-transfers/[id]` — transfer document record page. */
export function TransferRecordView({ documentId }: { documentId: string }) {
  return (
    <ToastProvider>
      <PageFrame className="am-page--flow gap-3">
        <Suspense fallback={null}>
          <TransferRecordInner documentId={documentId} />
        </Suspense>
      </PageFrame>
    </ToastProvider>
  );
}
