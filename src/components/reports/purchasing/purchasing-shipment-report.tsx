"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  Anchor,
  CalendarClock,
  Container,
  FileText,
  History,
  Layers,
  PackageCheck,
  PackageOpen,
  PercentCircle,
  Receipt,
  Ship,
  Table2,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { FinKpiRow, FinTable, type FinColumn, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  EmptyState,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  moneyCompact,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh, type PurchasingReportsHubKey } from "@/i18n/purchasing-reports-hub";
import { purchaseDocumentRef } from "@/lib/purchase-document-ref";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatDateTime, formatIsoDate, formatMoney, formatShare } from "@/lib/format";
import { purchaseInvoiceTotal } from "@/lib/purchase-invoices-store";
import {
  buildShipmentDetail,
  purchasingReportItemHref,
  purchasingReportSupplierHref,
  purchasingReportsHref,
  type ShipmentDetail,
  type ShipmentLineReport,
} from "@/lib/purchasing-reports-hub";
import {
  goodsReceiptsHref,
  importCostDetailsHref,
  importShipmentDetailsHref,
  purchaseInvoiceDetailsHref,
} from "@/lib/record-routes";
import { getPurchaseOrderById } from "@/lib/purchase-orders-store";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";
import type { PurchaseInvoiceRecord } from "@/types/purchase-invoice";

import { NewPurchasingMenu } from "./purchasing-report-actions";
import {
  CostStatusBadge,
  PurchasingNotFound,
  PurchasingReportPage,
  ShipmentStatusBadge,
  maskedMoney,
  nameOf,
  usePurchasingMasks,
  usePurchasingReportData,
} from "./purchasing-report-shared";
import { supplierLabel } from "./purchasing-report-tables";

type Tab = "charges" | "invoices" | "receipts";
type ChargeRow = ShipmentDetail["charges"][number];
type ReceiptRow = ShipmentDetail["receipts"][number];

/**
 * Container / shipment report — profile (Annex §6.2, TA2-CSM-01), contents with
 * expected vs received (TA2-CSM-03 / 06-07 / 06-09), import costs and landed unit
 * cost (§6.3 / §33, TA2-CSM-04 / 06-05). Profitability is not computed
 * (TA2-CSM-05, DEC-TA2-CSM-TRACE).
 */
export function PurchasingShipmentReport({ shipmentId }: { shipmentId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = usePurchasingReportData();
  const masks = usePurchasingMasks();
  const f = useReportFilters();
  const [tab, setTab] = useState<Tab>("charges");

  const detail = useMemo(
    () => (ready ? buildShipmentDetail(shipmentId, f.currency) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, shipmentId, f.currency, token],
  );

  const back = purchasingReportsHref({ currency: f.currency, warehouseId: f.warehouseId || undefined });
  if (ready && !detail) {
    return <PurchasingNotFound message={tprh(locale, "prh.shipment.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const s = detail?.shipment;
  const r = detail?.row;
  const mv = (v: number | null) => maskedMoney(v, c, locale, masks.values);
  const ml = (v: number | null) => maskedMoney(v, c, locale, masks.landed);
  const dash = "—";
  const scopeQuery = { currency: c, warehouseId: f.warehouseId || undefined };
  const po = s?.purchaseOrderId ? getPurchaseOrderById(s.purchaseOrderId) : undefined;

  const kpis: FinKpi[] = [
    {
      id: "goods",
      icon: Wallet,
      tone: "blue",
      label: tprh(locale, "prh.ship.goods"),
      value: r ? mv(r.goodsValue) : dash,
      footer: s ? `${formatCount(s.lines.length, locale)} ${tprh(locale, "prh.kpi.items")}` : "",
    },
    {
      id: "charges",
      icon: Receipt,
      tone: "orange",
      label: tprh(locale, "prh.ship.charges"),
      value: r ? (r.costStatus ? ml(r.charges) : tprh(locale, "prh.ship.noCost")) : dash,
      footer: r?.costStatus ? tprh(locale, `prh.cost.${r.costStatus}` as PurchasingReportsHubKey) : "",
    },
    {
      id: "landed",
      icon: Layers,
      tone: "purple",
      label: tprh(locale, "prh.ship.landed"),
      value: r ? maskedMoney(r.landedTotal, c, locale, masks.values && masks.landed) : dash,
      footer: r && masks.landed && r.upliftPct != null ? `${tprh(locale, "prh.ship.uplift")} ${formatShare(r.upliftPct, locale)}` : "",
    },
    {
      id: "expected",
      icon: PackageOpen,
      tone: "blue",
      label: tprh(locale, "prh.ship.expected"),
      value: r ? formatCount(r.expectedQty, locale) : dash,
      footer: s?.container.containerNumber ?? "",
    },
    {
      id: "received",
      icon: PackageCheck,
      tone: r && r.receivedQty >= r.expectedQty && r.expectedQty > 0 ? "green" : "orange",
      label: tprh(locale, "prh.ship.received"),
      value: r ? formatCount(r.receivedQty, locale) : dash,
      footer: r ? formatShare(r.receivedPct, locale) : "",
    },
    {
      id: "eta",
      icon: CalendarClock,
      tone: r && r.delayedDays > 0 ? "red" : "green",
      label: s?.actualArrivalDate ? tprh(locale, "prh.shipment.ata") : tprh(locale, "prh.shipment.eta"),
      value: s ? formatIsoDate(s.actualArrivalDate || s.expectedArrivalDate, locale) : dash,
      footer: r && r.delayedDays > 0 ? tprh(locale, "prh.ship.delayedBy", { n: formatCount(r.delayedDays, locale) }) : "",
    },
  ];

  const lineCols: FinColumn<ShipmentLineReport>[] = [
    {
      id: "item",
      header: tprh(locale, "prh.col.item"),
      mobile: "title",
      render: (l) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-bold text-[var(--am-text-primary)]">{nameOf(l, locale)}</span>
          <span className="font-mono text-[11px] text-[var(--am-text-muted)]" dir="ltr">
            {l.itemCode}
          </span>
        </span>
      ),
    },
    { id: "qty", header: tprh(locale, "prh.col.qty"), align: "end", render: (l) => formatCount(l.quantity, locale) },
    {
      id: "rec",
      header: tprh(locale, "prh.col.received"),
      align: "end",
      render: (l) => (
        <span dir="ltr" className={l.receivedQty < l.quantity ? "font-semibold text-[var(--am-warning-600)]" : "font-semibold text-[var(--am-success-600)]"}>
          {formatCount(l.receivedQty, locale)}
        </span>
      ),
    },
    { id: "w", header: tprh(locale, "prh.col.weight"), align: "end", render: (l) => formatCount(l.weightKg, locale) },
    { id: "unit", header: tprh(locale, "prh.col.unitPrice"), align: "end", render: (l) => <span dir="ltr">{mv(l.unitCost)}</span> },
    { id: "goods", header: tprh(locale, "prh.col.goods"), align: "end", render: (l) => <span dir="ltr">{mv(l.goodsValue)}</span> },
    { id: "charges", header: tprh(locale, "prh.col.charges"), align: "end", render: (l) => <span dir="ltr">{ml(l.allocatedCharges)}</span> },
    {
      id: "landed",
      header: tprh(locale, "prh.col.landedUnit"),
      align: "end",
      mobile: "value",
      render: (l) => (
        <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">
          {ml(l.landedUnitCost)}
        </span>
      ),
    },
  ];

  const chargeCols: FinColumn<ChargeRow>[] = [
    { id: "kind", header: tprh(locale, "prh.col.kind"), mobile: "title", render: (x) => <span className="font-bold text-[var(--am-text-primary)]">{tprh(locale, `prh.charge.${x.kind}` as PurchasingReportsHubKey)}</span> },
    { id: "desc", header: tprh(locale, "prh.col.item"), render: (x) => (locale === "ar" ? x.descriptionAr || x.descriptionEn : x.descriptionEn || x.descriptionAr) || "—" },
    {
      id: "ref",
      header: tprh(locale, "prh.col.reference"),
      mobile: "subtitle",
      render: (x) => (
        <span className="font-mono text-[11.5px]" dir="ltr">
          {x.reference || "—"}
        </span>
      ),
    },
    { id: "amount", header: tprh(locale, "prh.col.amount"), align: "end", mobile: "value", render: (x) => <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">{ml(x.amount)}</span> },
  ];

  const invoiceCols: FinColumn<PurchaseInvoiceRecord>[] = [
    {
      id: "number",
      header: tprh(locale, "prh.col.invoice"),
      mobile: "title",
      render: (x) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {x.number}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (x) => formatIsoDate(x.invoiceDate, locale) },
    { id: "status", header: tprh(locale, "prh.col.status"), render: (x) => tpiStatus(x.status, locale) },
    {
      id: "amount",
      header: tprh(locale, "prh.col.amount"),
      align: "end",
      mobile: "value",
      render: (x) => (
        <span dir="ltr" className="font-bold text-[var(--am-text-primary)]">
          {masks.values ? formatMoney(purchaseInvoiceTotal(x), x.currency, locale) : tprh(locale, "prh.masked")}
        </span>
      ),
    },
  ];

  const receiptCols: FinColumn<ReceiptRow>[] = [
    {
      id: "number",
      header: tprh(locale, "prh.col.receipt"),
      mobile: "title",
      render: (x) => (
        <span className="font-mono font-bold text-[var(--am-blue-700)]" dir="ltr">
          {x.number}
        </span>
      ),
    },
    { id: "date", header: tprh(locale, "prh.col.date"), mobile: "subtitle", render: (x) => formatIsoDate(x.receiptDate, locale) },
    { id: "qty", header: tprh(locale, "prh.col.qty"), align: "end", mobile: "value", render: (x) => formatCount(x.lines.reduce((sum, l) => sum + l.quantity, 0), locale) },
  ];

  function getExportModel(): DocumentExportModel | null {
    if (!detail || !s || !r) return null;
    const money = (n: number | null) => maskedMoney(n, c, locale, true);
    return {
      documentId: `CONTAINER-${s.number}`,
      title: `${tprh(locale, "prh.shipment.title")} — ${s.number}`,
      subtitle: s.container.containerNumber || undefined,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.supplier"), value: supplierLabel(s.supplierId, locale) },
        { label: tprh(locale, "prh.col.status"), value: tprh(locale, `prh.status.${s.status}` as PurchasingReportsHubKey) },
        { label: tprh(locale, "prh.shipment.shippingCompany"), value: s.container.shippingCompany || dash },
        { label: tprh(locale, "prh.shipment.route"), value: `${s.container.loadingPort || dash} → ${s.container.arrivalPort || dash}` },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      columns: [
        { key: "code", label: "#" },
        { key: "item", label: tprh(locale, "prh.col.item") },
        { key: "qty", label: tprh(locale, "prh.col.qty"), align: "end" },
        { key: "rec", label: tprh(locale, "prh.col.received"), align: "end" },
        ...(masks.values ? [{ key: "goods", label: tprh(locale, "prh.col.goods"), align: "end" as const }] : []),
        ...(masks.landed ? [{ key: "landed", label: tprh(locale, "prh.col.landedUnit"), align: "end" as const }] : []),
      ],
      rows: detail.lines.map((l) => ({
        cells: { code: l.itemCode, item: nameOf(l, locale), qty: l.quantity, rec: l.receivedQty, goods: money(l.goodsValue), landed: money(l.landedUnitCost) },
      })),
      totals: [
        ...(masks.values ? [{ label: tprh(locale, "prh.ship.goods"), value: money(r.goodsValue) }] : []),
        ...(masks.landed ? [{ label: tprh(locale, "prh.ship.charges"), value: money(r.charges) }] : []),
        ...(masks.values && masks.landed ? [{ label: tprh(locale, "prh.ship.landed"), value: money(r.landedTotal) }] : []),
      ],
      fileStem: `container-${s.number}`,
    };
  }

  const profile: { id: string; label: string; value: ReactNode }[] = s
    ? [
        { id: "cn", label: tprh(locale, "prh.shipment.containerNo"), value: <span className="font-mono" dir="ltr">{s.container.containerNumber || dash}</span> },
        { id: "sc", label: tprh(locale, "prh.shipment.shippingCompany"), value: s.container.shippingCompany || dash },
        {
          id: "route",
          label: tprh(locale, "prh.shipment.route"),
          value: (
            <span dir="auto">
              {s.container.loadingPort || dash} → {s.container.arrivalPort || dash}
            </span>
          ),
        },
        { id: "sd", label: tprh(locale, "prh.shipment.shipDate"), value: formatIsoDate(s.shipDate, locale) },
        { id: "eta", label: tprh(locale, "prh.shipment.eta"), value: formatIsoDate(s.expectedArrivalDate, locale) },
        { id: "ata", label: tprh(locale, "prh.shipment.ata"), value: formatIsoDate(s.actualArrivalDate, locale) },
        {
          id: "sup",
          label: tprh(locale, "prh.col.supplier"),
          value: (
            <Link href={purchasingReportSupplierHref(s.supplierId, scopeQuery)} className="am-focus-ring rounded font-semibold text-[var(--am-blue-700)] hover:underline">
              {supplierLabel(s.supplierId, locale)}
            </Link>
          ),
        },
        {
          id: "po",
          label: tprh(locale, "prh.shipment.po"),
          value: po ? (
            <Link href={purchaseDocumentRef(po.id, po.number)!.href} className="am-focus-ring rounded font-mono font-semibold text-[var(--am-blue-700)] hover:underline" dir="ltr">
              {purchaseDocumentRef(po.id, po.number)!.number}
            </Link>
          ) : (
            dash
          ),
        },
        {
          id: "method",
          label: tprh(locale, "prh.shipment.method"),
          value: detail?.allocationMethod ? tprh(locale, `prh.method.${detail.allocationMethod}` as PurchasingReportsHubKey) : dash,
        },
      ]
    : [];

  const byKind = new Map<string, number>();
  for (const ch of detail?.charges ?? []) byKind.set(ch.kind, (byKind.get(ch.kind) ?? 0) + ch.amount);

  return (
    <PurchasingReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
        title={s ? s.number : " "}
        subtitle={
          s ? (
            <span className="inline-flex flex-wrap items-center gap-1.5" dir="auto">
              {tprh(locale, "prh.shipment.title")}
              {s.container.containerNumber ? <span dir="ltr">· {s.container.containerNumber}</span> : null}
              <span>· {supplierLabel(s.supplierId, locale)}</span>
              <ShipmentStatusBadge status={s.status} />
            </span>
          ) : null
        }
        icon={Ship}
        actions={
          <>
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            {s ? (
              <Link href={importShipmentDetailsHref(s.id)} className={BANNER_LINK_CLASS}>
                <FileText className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tprh(locale, "prh.shipment.record")}</span>
              </Link>
            ) : null}
            {r?.importCostId ? (
              <Link href={importCostDetailsHref(r.importCostId)} className={BANNER_LINK_CLASS}>
                <Receipt className="size-3.5" aria-hidden />
                <span className="hidden md:inline">{tprh(locale, "prh.shipment.costSheet")}</span>
              </Link>
            ) : null}
            <DocumentExportMenu getModel={getExportModel} disabled={!detail} compact align="end" />
            <NewPurchasingMenu supplierId={s?.supplierId} />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <DashboardCard
            title={tprh(locale, "prh.tab.lines")}
            icon={<Container className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-0"
            action={r ? <CostStatusBadge status={r.costStatus} /> : null}
          >
            <FinTable<ShipmentLineReport>
              rows={detail?.lines ?? []}
              columns={lineCols}
              rowKey={(l) => l.itemId}
              rowHref={(l) => purchasingReportItemHref(l.itemId, scopeQuery)}
              rowLabel={(l) => nameOf(l, locale)}
              empty={<EmptyState icon={Container} message={tprh(locale, "prh.ship.empty")} />}
              minWidth={860}
              footer={
                detail && r
                  ? {
                      label: tprh(locale, "prh.total"),
                      cells: {
                        qty: formatCount(r.expectedQty, locale),
                        rec: formatCount(r.receivedQty, locale),
                        goods: <span dir="ltr">{mv(r.goodsValue)}</span>,
                        charges: <span dir="ltr">{r.allocated ? ml(r.charges) : dash}</span>,
                      },
                    }
                  : undefined
              }
            />
            {r && !r.allocated ? <p className="border-t border-[var(--am-border-default)] px-3 py-2 text-[11px] text-[var(--am-text-muted)]">{tprh(locale, "prh.shipment.notAllocated")}</p> : null}
          </DashboardCard>
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <DashboardCard
            title={tprh(locale, "prh.shipment.profile")}
            icon={<Anchor className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          >
            <dl className="grid grid-cols-1 gap-1.5">
              {profile.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-1.5">
                  <dt className="shrink-0 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{p.label}</dt>
                  <dd className="min-w-0 truncate text-end text-[12.5px] font-bold text-[var(--am-text-primary)]">{p.value}</dd>
                </div>
              ))}
            </dl>
          </DashboardCard>
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.shipment.chargesByKind")}
            icon={Receipt}
            emptyMessage={tprh(locale, "prh.ship.noCost")}
            rows={
              masks.landed
                ? [...byKind.entries()]
                    .sort((a, b) => b[1] - a[1])
                    .map(([kind, amount]) => ({
                      id: kind,
                      label: tprh(locale, `prh.charge.${kind}` as PurchasingReportsHubKey),
                      sub: r && r.charges > 0 ? formatShare(Math.round((amount / r.charges) * 1000) / 10, locale) : undefined,
                      value: amount,
                      display: moneyCompact(amount, c, locale),
                    }))
                : []
            }
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <DashboardCard
            title={tprh(locale, "prh.shipment.history")}
            icon={<History className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col p-3"
          >
            <ol className="relative flex flex-col gap-3 border-s-2 border-[var(--am-border-default)] ps-4" role="list">
              {(detail?.history ?? []).map((h, i) => (
                <li key={`${h.status}-${h.at}-${i}`} className="relative">
                  <span className="absolute -start-[1.4rem] top-1 size-2.5 rounded-full bg-[var(--am-blue-700)] ring-2 ring-[var(--am-surface-raised)]" aria-hidden />
                  <div className="flex flex-wrap items-center gap-2">
                    <ShipmentStatusBadge status={h.status} />
                    <span className="text-[11px] tabular-nums text-[var(--am-text-muted)]" dir="ltr">
                      {formatDateTime(h.at, locale)}
                    </span>
                  </div>
                  {h.note ? <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">{h.note}</p> : null}
                </li>
              ))}
            </ol>
          </DashboardCard>
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <DashboardCard
            title={tprh(locale, "prh.shipment.profit")}
            icon={<PercentCircle className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
          >
            <dl className="grid grid-cols-1 gap-2">
              {[
                { id: "g", label: tprh(locale, "prh.ship.goods"), value: r ? mv(r.goodsValue) : dash },
                { id: "c", label: tprh(locale, "prh.ship.charges"), value: r ? ml(r.charges) : dash },
                { id: "l", label: tprh(locale, "prh.ship.landed"), value: r ? maskedMoney(r.landedTotal, c, locale, masks.values && masks.landed) : dash },
              ].map((x) => (
                <div key={x.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2">
                  <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{x.label}</dt>
                  <dd className="text-[13px] font-extrabold tabular-nums text-[var(--am-text-primary)]" dir="ltr">
                    {x.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-auto flex items-start gap-1.5 rounded-[8px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-2.5 py-2 text-[11px] font-medium text-[var(--am-text-primary)]">
              <TrendingUp className="mt-px size-3.5 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
              {tprh(locale, "prh.shipment.profitBlocked")}
            </p>
          </DashboardCard>
        </div>
      </div>

      <DashboardCard
        title={tprh(locale, "prh.table.title")}
        icon={<Table2 className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="relative z-[1] h-auto min-h-0"
        bodyClassName="flex min-h-0 flex-1 flex-col p-0"
        action={
          <SegmentedControl<Tab>
            value={tab}
            onChange={setTab}
            label={tprh(locale, "prh.table.title")}
            options={[
              { id: "charges", label: `${tprh(locale, "prh.tab.charges")} (${formatCount(detail?.charges.length ?? 0, locale)})` },
              { id: "invoices", label: `${tprh(locale, "prh.tab.invoices")} (${formatCount(detail?.invoices.length ?? 0, locale)})` },
              { id: "receipts", label: `${tprh(locale, "prh.tab.receipts")} (${formatCount(detail?.receipts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "charges" ? (
          <FinTable<ChargeRow>
            rows={masks.landed ? (detail?.charges ?? []) : []}
            columns={chargeCols}
            rowKey={(x) => x.id}
            rowHref={() => (r?.importCostId ? importCostDetailsHref(r.importCostId) : null)}
            rowLabel={(x) => tprh(locale, `prh.charge.${x.kind}` as PurchasingReportsHubKey)}
            empty={<EmptyState icon={Receipt} message={masks.landed ? tprh(locale, "prh.ship.noCost") : tprh(locale, "prh.masked")} />}
            minWidth={620}
          />
        ) : tab === "invoices" ? (
          <FinTable<PurchaseInvoiceRecord>
            rows={detail?.invoices ?? []}
            columns={invoiceCols}
            rowKey={(x) => x.id}
            rowHref={(x) => purchaseInvoiceDetailsHref(x.id)}
            rowLabel={(x) => x.number}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />}
            minWidth={560}
          />
        ) : (
          <FinTable<ReceiptRow>
            rows={detail?.receipts ?? []}
            columns={receiptCols}
            rowKey={(x) => x.id}
            rowHref={(x) => goodsReceiptsHref({ highlight: x.id })}
            rowLabel={(x) => x.number}
            empty={<EmptyState icon={PackageCheck} message={tprh(locale, "prh.empty")} />}
            minWidth={480}
          />
        )}
      </DashboardCard>
    </PurchasingReportPage>
  );
}

function tpiStatus(status: PurchaseInvoiceRecord["status"], locale: Locale): string {
  if (status === "draft") return tprh(locale, "prh.drafts");
  if (status === "void") return tprh(locale, "prh.voided");
  return tprh(locale, "prh.posted");
}
