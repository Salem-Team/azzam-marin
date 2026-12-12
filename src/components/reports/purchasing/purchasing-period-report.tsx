"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Boxes, CalendarDays, ChevronLeft, ChevronRight, Container, ReceiptText, Table2, Users } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { FinKpiRow, FinTable } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  EmptyState,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  WarehouseSelect,
  moneyCompact,
  periodLabel,
  periodSpan,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/purchasing-reports-hub";
import { cn } from "@/lib/cn";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import {
  buildPayables,
  buildPurchaseReport,
  buildShipmentsReport,
  childGranularity,
  parsePeriodKey,
  purchasingReportItemHref,
  purchasingReportPeriodHref,
  purchasingReportShipmentHref,
  purchasingReportSupplierHref,
  purchasingReportsHref,
  shiftPeriodKey,
  type InvoicePurchaseRow,
  type ItemPurchaseRow,
  type ShipmentReportRow,
  type SupplierPurchaseRow,
} from "@/lib/purchasing-reports-hub";
import { purchaseInvoiceDetailsHref } from "@/lib/record-routes";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { DraftPurchaseInvoicesTable, NewPurchasingMenu } from "./purchasing-report-actions";
import {
  CardSkeleton,
  PaymentTermsCard,
  PurchaseTrendCard,
  PurchasesBridgeCard,
  PurchasingNotes,
  PurchasingNotFound,
  PurchasingReportPage,
  granularityLabel,
  maskedMoney,
  nameOf,
  usePurchasingMasks,
  usePurchasingReportData,
} from "./purchasing-report-shared";
import { purchasingKpis } from "./purchasing-reports-overview";
import { invoiceColumns, itemColumns, shipmentColumns, supplierColumns, supplierLabel } from "./purchasing-report-tables";

type Tab = "invoices" | "suppliers" | "items" | "containers" | "drafts";

/** Period purchasing report — day / ISO week / month / year drill-down. */
export function PurchasingPeriodReport({ periodKey }: { periodKey: string }) {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const { ready, token } = usePurchasingReportData();
  const masks = usePurchasingMasks();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const [tab, setTab] = useState<Tab>("invoices");

  const range = parsePeriodKey(periodKey);
  const child = range ? childGranularity(range.granularity) : null;
  const prevKey = range ? shiftPeriodKey(range.key, -1) : null;
  const nextKey = range ? shiftPeriodKey(range.key, 1) : null;
  // Drill-down keeps scope (warehouse, currency); the period itself comes from the key.
  const scopeQuery = { warehouseId: f.warehouseId || undefined, currency: f.currency };
  const rangeQuery = range ? { ...scopeQuery, from: range.from, to: range.to } : scopeQuery;
  const scope = range ? { from: range.from, to: range.to, currency: f.currency, warehouseId: f.warehouseId || undefined } : null;

  const report = useMemo(
    () => (ready && scope ? buildPurchaseReport(scope, child ?? "day") : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, periodKey, f.currency, f.warehouseId, token],
  );
  const prev = useMemo(() => {
    const pr = prevKey ? parsePeriodKey(prevKey) : null;
    return ready && pr ? buildPurchaseReport({ from: pr.from, to: pr.to, currency: f.currency, warehouseId: f.warehouseId || undefined }) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, prevKey, f.currency, f.warehouseId, token]);
  const payables = useMemo(
    () => (ready ? buildPayables({ currency: f.currency, warehouseId: f.warehouseId || undefined }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.currency, f.warehouseId, token],
  );
  const shipments = useMemo(
    () => (ready && scope ? buildShipmentsReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, periodKey, f.currency, f.warehouseId, token],
  );

  if (!range) {
    return <PurchasingNotFound message={tprh(locale, "prh.period.invalid")} backHref={purchasingReportsHref(scopeQuery)} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const title = periodLabel(range.key, locale);
  const span = periodSpan(range.key, locale);
  const kpis = purchasingKpis(report, prev, payables, shipments, locale, masks);
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const invoiceRows = report?.invoices ?? [];
  const supplierRows = report?.suppliers ?? [];
  const itemRows = report?.items ?? [];
  const shipmentRows = shipments?.rows ?? [];
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;
  const mm = (v: number) => maskedMoney(v, c, locale, masks.values);
  // The hub opens with the year that contains this period, so "back" lands in context.
  const backHref = purchasingReportsHref({ ...scopeQuery, from: `${range.from.slice(0, 4)}-01-01`, to: `${range.to.slice(0, 4)}-12-31` });

  const navBtn =
    "am-focus-ring inline-flex size-8 items-center justify-center rounded-[8px] border border-white/35 bg-[rgba(3,31,67,0.62)] text-white backdrop-blur-[2px] am-transition-colors hover:bg-[rgba(3,31,67,0.82)]";

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !range) return null;
    const v = masks.values;
    const money = (n: number) => maskedMoney(n, c, locale, true);
    return {
      documentId: `PURCHASING-PERIOD-${range.key}`,
      title: `${tprh(locale, "prh.period.title")} — ${title}`,
      subtitle: `${formatIsoDate(range.from, locale)} — ${formatIsoDate(range.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.period"), value: `${granularityLabel(locale, range.granularity)} · ${title}` },
        { label: tprh(locale, "prh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
      ],
      columns: [
        { key: "number", label: tprh(locale, "prh.col.invoice") },
        { key: "date", label: tprh(locale, "prh.col.date") },
        { key: "supplier", label: tprh(locale, "prh.col.supplier") },
        { key: "pay", label: tprh(locale, "prh.col.payment") },
        { key: "units", label: tprh(locale, "prh.col.qty"), align: "end" },
        ...(v ? [{ key: "amount", label: tprh(locale, "prh.col.amount"), align: "end" as const }] : []),
      ],
      rows: invoiceRows.map((r) => ({
        cells: {
          number: r.number,
          date: formatIsoDate(r.date, locale),
          supplier: supplierLabel(r.supplierId, locale),
          pay: tprh(locale, `prh.pay.${r.paymentMethod}`),
          units: r.units,
          amount: money(r.amount),
        },
      })),
      totals: v
        ? [
            { label: tprh(locale, "prh.kpi.purchases"), value: money(t.purchases) },
            { label: tprh(locale, "prh.bridge.credit"), value: money(t.creditPurchases) },
          ]
        : [{ label: tprh(locale, "prh.kpi.invoices"), value: String(t.invoiceCount) }],
      fileStem: `purchasing-period-${range.key}`,
    };
  }

  return (
    <PurchasingReportPage>
      <ReportHero
        eyebrow={<BackLink href={backHref} label={tprh(locale, "prh.back")} />}
        title={title}
        subtitle={
          <span dir="auto">
            {tprh(locale, "prh.period.title")} · {granularityLabel(locale, range.granularity)}
            {span ? ` · ${span}` : ""}
          </span>
        }
        icon={CalendarDays}
        actions={
          <>
            <div className="inline-flex items-center gap-1">
              {prevKey ? (
                <Link href={purchasingReportPeriodHref(prevKey, scopeQuery)} className={navBtn} aria-label={tprh(locale, "prh.period.prev")} title={`${tprh(locale, "prh.period.prev")} · ${periodLabel(prevKey, locale)}`}>
                  <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
              {nextKey ? (
                <Link href={purchasingReportPeriodHref(nextKey, scopeQuery)} className={navBtn} aria-label={tprh(locale, "prh.period.next")} title={`${tprh(locale, "prh.period.next")} · ${periodLabel(nextKey, locale)}`}>
                  <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              ) : null}
            </div>
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <Link href={backHref} className={cn(BANNER_LINK_CLASS, "hidden lg:inline-flex")}>
              <CalendarDays className="size-3.5" aria-hidden />
              {range.from.slice(0, 4)}
            </Link>
            <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" />
            <NewPurchasingMenu />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {report ? <PurchasingNotes fxMissing={report.fxMissing} draftCount={report.drafts.length} voidCount={report.voidCount} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          {child ? (
            <PurchaseTrendCard
              title={`${tprh(locale, "prh.period.breakdown")} · ${granularityLabel(locale, child)}`}
              series={report?.series ?? []}
              currency={c}
              granularity={child}
              onOpen={(key) => router.push(purchasingReportPeriodHref(key, scopeQuery))}
              showValues={masks.values}
            />
          ) : (
            <RankedListCard
              title={tprh(locale, "prh.period.invoices")}
              icon={ReceiptText}
              emptyMessage={tprh(locale, "prh.empty")}
              rows={[...invoiceRows]
                .sort((a, b) => b.amount - a.amount)
                .slice(0, 8)
                .map((r) => ({
                  id: r.invoiceId,
                  label: r.number,
                  sub: supplierLabel(r.supplierId, locale),
                  value: masks.values ? r.amount : r.units,
                  display: masks.values ? moneyCompact(r.amount, c, locale) : formatCount(r.units, locale),
                  href: purchaseInvoiceDetailsHref(r.invoiceId),
                }))}
            />
          )}
        </div>
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PaymentTermsCard mix={report?.paymentMix ?? []} currency={c} invoiceCount={t?.invoiceCount ?? 0} showValues={masks.values} />
        </div>
      </div>

      <div className="am-ptr-mid-grid relative z-[1]">
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          {t && report ? (
            <PurchasesBridgeCard
              input={{ purchases: t.purchases, creditPurchases: t.creditPurchases, settledOnPost: t.settledOnPost, paidTotal: report.paidTotal, outstanding: payables?.outstanding ?? null }}
              currency={c}
              showValues={masks.values}
            />
          ) : (
            <CardSkeleton />
          )}
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.topSuppliers")}
            icon={Users}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={supplierRows.slice(0, 5).map((r) => ({
              id: r.supplierId,
              label: nameOf(r, locale),
              sub: `${formatCount(r.invoices, locale)} ${tprh(locale, "prh.mix.invoices")}${masks.values ? ` · ${formatShare(r.sharePct, locale)}` : ""}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportSupplierHref(r.supplierId, rangeQuery),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <RankedListCard
            title={tprh(locale, "prh.topItems")}
            icon={Boxes}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={itemRows.slice(0, 5).map((r) => ({
              id: r.itemId,
              label: nameOf(r, locale),
              sub: `${r.itemCode} · ${formatCount(r.units, locale)} ${tprh(locale, "prh.col.qty")}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportItemHref(r.itemId, rangeQuery),
            }))}
          />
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
              { id: "invoices", label: `${tprh(locale, "prh.period.invoices")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "suppliers", label: `${tprh(locale, "prh.tab.supplier")} (${formatCount(supplierRows.length, locale)})` },
              { id: "items", label: `${tprh(locale, "prh.tab.item")} (${formatCount(itemRows.length, locale)})` },
              { id: "containers", label: `${tprh(locale, "prh.tab.container")} (${formatCount(shipmentRows.length, locale)})` },
              { id: "drafts", label: `${tprh(locale, "prh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "invoices" ? (
          <FinTable<InvoicePurchaseRow>
            rows={invoiceRows}
            columns={invoiceColumns(locale, c, masks, { showSupplier: true, warehouseName })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => purchaseInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={980}
            footer={{
              label: tprh(locale, "prh.total"),
              cells: {
                units: formatCount(invoiceRows.reduce((s, r) => s + r.units, 0), locale),
                amount: <span dir="ltr">{mm(invoiceRows.reduce((s, r) => s + r.amount, 0))}</span>,
                out: <span dir="ltr">{mm(invoiceRows.reduce((s, r) => s + r.outstanding, 0))}</span>,
              },
            }}
          />
        ) : tab === "suppliers" ? (
          <FinTable<SupplierPurchaseRow>
            rows={supplierRows}
            columns={supplierColumns(locale, c, masks)}
            rowKey={(r) => r.supplierId}
            rowHref={(r) => purchasingReportSupplierHref(r.supplierId, rangeQuery)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={900}
          />
        ) : tab === "items" ? (
          <FinTable<ItemPurchaseRow>
            rows={itemRows}
            columns={itemColumns(locale, c, masks)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => purchasingReportItemHref(r.itemId, rangeQuery)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={900}
          />
        ) : tab === "containers" ? (
          <FinTable<ShipmentReportRow>
            rows={shipmentRows}
            columns={shipmentColumns(locale, c, masks, true)}
            rowKey={(r) => r.shipmentId}
            rowHref={(r) => purchasingReportShipmentHref(r.shipmentId, scopeQuery)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Container} message={tprh(locale, "prh.ship.empty")} />}
            minWidth={1040}
          />
        ) : (
          <DraftPurchaseInvoicesTable rows={report?.drafts ?? []} showValues={masks.values} />
        )}
      </DashboardCard>
    </PurchasingReportPage>
  );
}
