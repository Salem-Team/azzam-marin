"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Boxes, Building2, Container, FileText, HandCoins, Package, ReceiptText, Scale, ShoppingCart, Table2 } from "lucide-react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { DateRangeFilter } from "@/components/dashboard/date-range-filter";
import { FinKpiRow, FinTable, FiscalYearSelect, partyStatementHref, type FinKpi } from "@/components/reports/financial/fin-shared";
import {
  BackLink,
  BANNER_LINK_CLASS,
  CurrencyToggle,
  DeltaChip,
  EmptyState,
  RankedListCard,
  ReportHero,
  SegmentedControl,
  WarehouseSelect,
  moneyCompact,
  useReportFilters,
} from "@/components/reports/sales/sales-report-shared";
import { DocumentExportMenu } from "@/components/ui/document-export-menu";
import { tprh } from "@/i18n/purchasing-reports-hub";
import { formatDateRangeLabel } from "@/lib/date-range";
import type { DocumentExportModel } from "@/lib/document-export-model";
import { formatCount, formatIsoDate, formatShare } from "@/lib/format";
import {
  autoGranularity,
  buildPayables,
  buildPoFulfilment,
  buildPurchaseReport,
  buildShipmentsReport,
  changePct,
  previousRange,
  PURCHASE_GRANULARITIES,
  purchaseSeriesFor,
  purchasingReportItemHref,
  purchasingReportShipmentHref,
  purchasingReportsHref,
  type InvoicePurchaseRow,
  type ItemPurchaseRow,
  type PoFulfilmentRow,
  type PurchaseGranularity,
  type ShipmentReportRow,
  type SupplierPaymentRow,
} from "@/lib/purchasing-reports-hub";
import { purchaseInvoiceDetailsHref, purchaseOrderDetailsHref, receiptPaymentDetailsHref, supplierDetailsHref } from "@/lib/record-routes";
import { getSupplierById } from "@/lib/suppliers-store";
import { useWarehouses } from "@/lib/warehouses-store";
import { useLocale } from "@/providers/locale-provider";

import { DraftPurchaseInvoicesTable, EditSupplierButton, NewPurchasingMenu } from "./purchasing-report-actions";
import {
  CardSkeleton,
  PaymentTermsCard,
  PurchaseTrendCard,
  PurchasesBridgeCard,
  PurchasingNotes,
  PurchasingNotFound,
  PurchasingReportPage,
  maskedMoney,
  nameOf,
  usePurchasingMasks,
  usePurchasingReportData,
} from "./purchasing-report-shared";
import { invoiceColumns, itemColumns, paymentColumns, poColumns, shipmentColumns } from "./purchasing-report-tables";

type Tab = "items" | "invoices" | "payments" | "po" | "containers" | "drafts";

/** Supplier purchasing report — Annex §7 supplier file (orders, purchases, payments, balance), TA2-CSM-06-08. */
export function PurchasingSupplierReport({ supplierId }: { supplierId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const { ready, token } = usePurchasingReportData();
  const masks = usePurchasingMasks();
  const f = useReportFilters();
  const warehouses = useWarehouses();
  const rangeKey = `${f.from}|${f.to}`;
  const [gState, setGState] = useState<{ key: string; g: PurchaseGranularity } | null>(null);
  const granularity = gState?.key === rangeKey ? gState.g : autoGranularity(f.from, f.to);
  const [tab, setTab] = useState<Tab>("items");

  const supplier = ready ? getSupplierById(supplierId) : undefined;
  const sid = supplier?.id ?? supplierId;
  const scope = { from: f.from, to: f.to, currency: f.currency, warehouseId: f.warehouseId || undefined, supplierId: sid };

  const report = useMemo(
    () => (ready ? buildPurchaseReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, supplierId, token],
  );
  const prev = useMemo(
    () => (ready ? buildPurchaseReport({ ...scope, ...previousRange(f.from, f.to) }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, supplierId, token],
  );
  const payables = useMemo(
    () => (ready ? buildPayables(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.currency, f.warehouseId, supplierId, token],
  );
  const po = useMemo(
    () => (ready ? buildPoFulfilment(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, supplierId, token],
  );
  const shipments = useMemo(
    () => (ready ? buildShipmentsReport(scope) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, f.from, f.to, f.currency, f.warehouseId, supplierId, token],
  );
  const series = useMemo(() => (report ? purchaseSeriesFor(report, granularity) : []), [report, granularity]);

  const back = purchasingReportsHref(f.query);
  if (ready && !supplier) {
    return <PurchasingNotFound message={tprh(locale, "prh.supplier.notFound")} backHref={back} backLabel={tprh(locale, "prh.back")} />;
  }

  const c = f.currency;
  const t = report?.totals;
  const p = prev?.totals;
  const name = supplier ? (locale === "ar" ? supplier.nameAr || supplier.nameEn : supplier.nameEn || supplier.nameAr) : "";
  const warehouseName = (id: string) => {
    const w = warehouses.find((x) => x.id === id);
    return w ? (locale === "ar" ? w.nameAr || w.nameEn : w.nameEn || w.nameAr) : id;
  };
  const mm = (v: number | null) => maskedMoney(v, c, locale, masks.values);
  const dash = "—";

  const kpis: FinKpi[] = [
    {
      id: "purchases",
      icon: ShoppingCart,
      tone: "blue",
      label: tprh(locale, "prh.kpi.purchases"),
      value: t ? mm(t.purchases) : dash,
      footer: t
        ? t.returns > 0.009
          ? `${tprh(locale, "prh.kpi.returnsLess")}: ${mm(t.returns)}`
          : `${tprh(locale, "prh.kpi.credit")}: ${formatShare(t.creditPct, locale)} ${tprh(locale, "prh.kpi.ofPurchases")}`
        : "",
      footerEnd: t && p && masks.values ? <DeltaChip value={changePct(t.purchases, p.purchases)} /> : undefined,
    },
    {
      id: "inv",
      icon: ReceiptText,
      tone: "purple",
      label: tprh(locale, "prh.kpi.invoices"),
      value: t ? formatCount(t.invoiceCount, locale) : dash,
      footer: t ? `${tprh(locale, "prh.kpi.avg")}: ${mm(t.avgInvoice)}` : "",
    },
    {
      id: "units",
      icon: Package,
      tone: "green",
      label: tprh(locale, "prh.kpi.units"),
      value: t ? formatCount(t.units, locale) : dash,
      footer: t ? `${formatCount(t.itemCount, locale)} ${tprh(locale, "prh.kpi.items")}` : "",
    },
    {
      id: "paid",
      icon: HandCoins,
      tone: "green",
      label: tprh(locale, "prh.kpi.paid"),
      value: report ? mm(report.paidTotal) : dash,
      footer: report ? `${formatCount(report.payments.length, locale)} · ${tprh(locale, "prh.kpi.paidFoot")}` : "",
    },
    {
      id: "ap",
      icon: Scale,
      tone: payables && payables.overdue > 0 ? "red" : "orange",
      label: tprh(locale, "prh.kpi.outstanding"),
      value: payables ? mm(payables.outstanding) : dash,
      footer: payables ? `${tprh(locale, "prh.kpi.overdue")}: ${mm(payables.overdue)}` : "",
      href: partyStatementHref("supplier", sid),
    },
    {
      id: "containers",
      icon: Container,
      tone: shipments && shipments.delayed > 0 ? "red" : "purple",
      label: tprh(locale, "prh.kpi.containers"),
      value: shipments ? formatCount(shipments.count, locale) : dash,
      footer: shipments ? `${formatCount(shipments.inTransit, locale)} ${tprh(locale, "prh.kpi.inTransit")} · ${formatCount(shipments.delayed, locale)} ${tprh(locale, "prh.kpi.delayed")}` : "",
    },
  ];

  const itemRows = report?.items ?? [];
  const invoiceRows = report?.invoices ?? [];
  const paymentRows = report?.payments ?? [];
  const poRows = po?.rows ?? [];
  const shipmentRows = shipments?.rows ?? [];
  const empty = <EmptyState icon={Table2} message={tprh(locale, "prh.empty")} />;
  const sp = payables?.bySupplier.get(sid);

  function getExportModel(): DocumentExportModel | null {
    if (!report || !t || !supplier) return null;
    const v = masks.values;
    const money = (n: number) => maskedMoney(n, c, locale, true);
    return {
      documentId: `PURCHASING-SUP-${supplier.code}-${f.to}`,
      title: `${tprh(locale, "prh.supplier.title")} — ${name}`,
      subtitle: `${formatIsoDate(f.from, locale)} — ${formatIsoDate(f.to, locale)}`,
      kindLabel: tprh(locale, "prh.export.title"),
      locale,
      meta: [
        { label: tprh(locale, "prh.col.supplier"), value: `${name} (${supplier.code})` },
        { label: tprh(locale, "prh.warehouse"), value: f.warehouseId ? warehouseName(f.warehouseId) : tprh(locale, "prh.allWarehouses") },
        { label: tprh(locale, "prh.currency"), value: c },
        ...(v ? [{ label: tprh(locale, "prh.kpi.outstanding"), value: money(payables?.outstanding ?? 0) }] : []),
      ],
      columns: [
        { key: "number", label: tprh(locale, "prh.col.invoice") },
        { key: "date", label: tprh(locale, "prh.col.date") },
        { key: "ref", label: tprh(locale, "prh.col.supplierRef") },
        { key: "pay", label: tprh(locale, "prh.col.payment") },
        { key: "units", label: tprh(locale, "prh.col.qty"), align: "end" },
        ...(v ? [{ key: "amount", label: tprh(locale, "prh.col.amount"), align: "end" as const }, { key: "out", label: tprh(locale, "prh.col.outstanding"), align: "end" as const }] : []),
      ],
      rows: invoiceRows.map((r) => ({
        cells: {
          number: r.number,
          date: formatIsoDate(r.date, locale),
          ref: r.supplierInvoiceNumber,
          pay: tprh(locale, `prh.pay.${r.paymentMethod}`),
          units: r.units,
          amount: money(r.amount),
          out: money(r.outstanding),
        },
      })),
      totals: v
        ? [
            { label: tprh(locale, "prh.kpi.purchases"), value: money(t.purchases) },
            { label: tprh(locale, "prh.kpi.paid"), value: money(report.paidTotal) },
          ]
        : [{ label: tprh(locale, "prh.kpi.invoices"), value: String(t.invoiceCount) }],
      fileStem: `purchasing-supplier-${supplier.code}-${f.from}-${f.to}`,
    };
  }

  return (
    <PurchasingReportPage>
      <ReportHero
        eyebrow={<BackLink href={back} label={tprh(locale, "prh.back")} />}
        title={name || " "}
        subtitle={
          <span dir="auto" suppressHydrationWarning>
            {tprh(locale, "prh.supplier.title")}
            {supplier ? ` · ${supplier.code}` : ""} · {ready ? formatDateRangeLabel(f.period, locale) : ""}
          </span>
        }
        icon={Building2}
        actions={
          <>
            <DateRangeFilter value={f.period} onChange={f.setPeriod} tone="onNavy" />
            <FiscalYearSelect period={f.period} onPeriod={f.setPeriod} />
            <WarehouseSelect value={f.warehouseId} onChange={f.setWarehouse} />
            <CurrencyToggle value={c} onChange={f.setCurrency} />
            <Link href={supplierDetailsHref(sid)} className={BANNER_LINK_CLASS}>
              <FileText className="size-3.5" aria-hidden />
              <span className="hidden md:inline">{tprh(locale, "prh.supplier.file")}</span>
            </Link>
            <DocumentExportMenu getModel={getExportModel} disabled={!report || invoiceRows.length === 0} compact align="end" />
            {supplier ? <EditSupplierButton supplierId={supplier.id} /> : null}
            <NewPurchasingMenu supplierId={sid} hideSupplier />
          </>
        }
        kpis={<FinKpiRow tiles={kpis} />}
      />

      {report ? <PurchasingNotes fxMissing={report.fxMissing + (payables?.fxMissing ?? 0)} draftCount={report.drafts.length} voidCount={report.voidCount} /> : null}

      <div className="relative z-[1] grid min-w-0 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-h-[300px] min-w-0 flex-col [&>*]:flex-1">
          <PurchaseTrendCard
            series={series}
            currency={c}
            granularity={granularity}
            granularities={PURCHASE_GRANULARITIES}
            onGranularity={(g) => setGState({ key: rangeKey, g })}
            showValues={masks.values}
          />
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
            title={tprh(locale, "prh.topItems")}
            icon={Boxes}
            emptyMessage={tprh(locale, "prh.empty")}
            rows={itemRows.slice(0, 5).map((r) => ({
              id: r.itemId,
              label: nameOf(r, locale),
              sub: `${r.itemCode} · ${formatCount(r.units, locale)} ${tprh(locale, "prh.col.qty")}`,
              value: masks.values ? r.purchases : r.units,
              display: masks.values ? moneyCompact(r.purchases, c, locale) : formatCount(r.units, locale),
              href: purchasingReportItemHref(r.itemId, f.query),
            }))}
          />
        </div>
        <div className="min-h-0 min-w-0 [&>*]:h-full">
          <DashboardCard
            title={tprh(locale, "prh.supplier.payables")}
            icon={<HandCoins className="size-3.5" aria-hidden />}
            headerTone="tab"
            className="min-h-0"
            bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3"
          >
            <dl className="grid grid-cols-1 gap-2">
              {[
                { id: "out", label: tprh(locale, "prh.kpi.outstanding"), value: payables ? mm(sp?.outstanding ?? 0) : dash, tone: "text-[var(--am-danger-600)]" },
                { id: "over", label: tprh(locale, "prh.kpi.overdue"), value: payables ? mm(sp?.overdue ?? 0) : dash, tone: "text-[var(--am-warning-600)]" },
                { id: "open", label: tprh(locale, "prh.kpi.openInvoices"), value: payables ? formatCount(sp?.openInvoices ?? 0, locale) : dash, tone: "text-[var(--am-text-primary)]" },
                { id: "paid", label: tprh(locale, "prh.bridge.paid"), value: report ? mm(report.paidTotal) : dash, tone: "text-[var(--am-success-600)]" },
              ].map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--am-surface-page)] px-2.5 py-2">
                  <dt className="text-[12px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
                  <dd className={`text-[13.5px] font-extrabold tabular-nums ${r.tone}`} dir="ltr">
                    {r.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[10.5px] leading-snug text-[var(--am-text-muted)]">{tprh(locale, "prh.supplier.payablesNote")}</p>
            <Link href={partyStatementHref("supplier", sid)} className="am-btn am-btn--secondary am-btn--sm am-focus-ring mt-auto self-start">
              <FileText className="size-3.5" aria-hidden />
              {tprh(locale, "prh.supplier.statement")}
            </Link>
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
              { id: "items", label: `${tprh(locale, "prh.tab.item")} (${formatCount(itemRows.length, locale)})` },
              { id: "invoices", label: `${tprh(locale, "prh.tab.invoices")} (${formatCount(invoiceRows.length, locale)})` },
              { id: "payments", label: `${tprh(locale, "prh.tab.payments")} (${formatCount(paymentRows.length, locale)})` },
              { id: "po", label: `${tprh(locale, "prh.tab.po")} (${formatCount(poRows.length, locale)})` },
              { id: "containers", label: `${tprh(locale, "prh.tab.container")} (${formatCount(shipmentRows.length, locale)})` },
              { id: "drafts", label: `${tprh(locale, "prh.tab.drafts")} (${formatCount(report?.drafts.length ?? 0, locale)})` },
            ]}
          />
        }
      >
        {tab === "items" ? (
          <FinTable<ItemPurchaseRow>
            rows={itemRows}
            columns={itemColumns(locale, c, masks)}
            rowKey={(r) => r.itemId}
            rowHref={(r) => purchasingReportItemHref(r.itemId, f.query)}
            rowLabel={(r) => nameOf(r, locale)}
            empty={empty}
            minWidth={900}
          />
        ) : tab === "invoices" ? (
          <FinTable<InvoicePurchaseRow>
            rows={invoiceRows}
            columns={invoiceColumns(locale, c, masks, { showSupplier: false, warehouseName })}
            rowKey={(r) => r.invoiceId}
            rowHref={(r) => purchaseInvoiceDetailsHref(r.invoiceId)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={880}
            footer={{
              label: tprh(locale, "prh.total"),
              cells: {
                units: formatCount(invoiceRows.reduce((s, r) => s + r.units, 0), locale),
                amount: <span dir="ltr">{mm(invoiceRows.reduce((s, r) => s + r.amount, 0))}</span>,
                out: <span dir="ltr">{mm(invoiceRows.reduce((s, r) => s + r.outstanding, 0))}</span>,
              },
            }}
          />
        ) : tab === "payments" ? (
          <FinTable<SupplierPaymentRow>
            rows={paymentRows}
            columns={paymentColumns(locale, c, masks, false)}
            rowKey={(r) => r.id}
            rowHref={(r) => receiptPaymentDetailsHref(r.id)}
            rowLabel={(r) => r.number}
            empty={empty}
            minWidth={560}
            footer={{ label: tprh(locale, "prh.total"), cells: { amount: <span dir="ltr">{mm(report?.paidTotal ?? 0)}</span> } }}
          />
        ) : tab === "po" ? (
          <FinTable<PoFulfilmentRow>
            rows={poRows}
            columns={poColumns(locale, c, masks, false)}
            rowKey={(r) => r.poId}
            rowHref={(r) => purchaseOrderDetailsHref(r.poId)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Table2} message={tprh(locale, "prh.po.empty")} />}
            minWidth={820}
          />
        ) : tab === "containers" ? (
          <FinTable<ShipmentReportRow>
            rows={shipmentRows}
            columns={shipmentColumns(locale, c, masks, false)}
            rowKey={(r) => r.shipmentId}
            rowHref={(r) => purchasingReportShipmentHref(r.shipmentId, f.query)}
            rowLabel={(r) => r.number}
            empty={<EmptyState icon={Container} message={tprh(locale, "prh.ship.empty")} />}
            minWidth={940}
          />
        ) : (
          <DraftPurchaseInvoicesTable rows={report?.drafts ?? []} showSupplier={false} showValues={masks.values} />
        )}
      </DashboardCard>
    </PurchasingReportPage>
  );
}
