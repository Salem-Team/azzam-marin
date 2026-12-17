/**
 * Sales returns hub — pure projections over the browser-local sales stores.
 *
 * Annex 01 §9.3 (record return · restock per approved condition · update stock ·
 * update customer account · record financial impact) and Annex 02 TA2-PFI-02
 * default treatment (returns reduce revenue; sellable returns reverse COGS).
 * Credit = invoice line net per unit × returned qty — the same rule used by AR.
 * Frontend-local only: no GL credit note, no server posting.
 */

import { todayIsoDate } from "@/lib/browser-entity-store";
import type { StockMovement } from "@/lib/inventory-stock-store";
import { getCustomerById } from "@/lib/customers-store";
import { getItemById } from "@/lib/items-store";
import { returnCreditFor, salesInvoiceFinancials, salesToUsd } from "@/lib/sales-invoices-hub";
import { getSalesInvoiceById, listSalesInvoices, salesInvoiceLineNet, salesInvoiceTotal } from "@/lib/sales-invoices-store";
import { eligibleReturnQty, listSalesReturns, postedReturnedQtyForInvoiceItem } from "@/lib/sales-returns-store";
import { trendKeys, type HubPeriod } from "@/lib/warehouses/warehouses-hub";
import type { SalesInvoiceRecord, SalesReturnCondition, SalesReturnRecord, SalesReturnStatus } from "@/types/sales";
import { returnFxDate } from "@/lib/return-fx";

type Currency = "USD" | "EGP";

export const RETURN_CONDITIONS: readonly SalesReturnCondition[] = ["sellable", "damaged", "quarantine"];
export const RETURN_STATUSES: readonly SalesReturnStatus[] = ["draft", "posted", "rejected", "cancelled"];

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface ReturnLineView {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  imageSrc: string | null;
  unit: string;
  quantity: number;
  condition: SalesReturnCondition;
  /** Invoice line net ÷ invoiced qty (after line discount). */
  unitNet: number;
  credit: number;
  /** Quantity on the source invoice. */
  sold: number;
  /** Posted on other returns of the same invoice. */
  returnedElsewhere: number;
  /** Still returnable, excluding this document. */
  eligible: number;
}

export interface ReturnRow {
  record: SalesReturnRecord;
  invoice: SalesInvoiceRecord | null;
  customerId: string;
  customerNameEn: string;
  customerNameAr: string;
  customerCode: string;
  currency: Currency;
  /** Stamped on post; projected for drafts and closed documents. */
  credit: number;
  /** USD equivalent at the return date; null when no EGP rate is on file. */
  creditUsd: number | null;
  units: number;
  unitsByCondition: Record<SalesReturnCondition, number>;
  /** Units that went (or will go) back to sellable stock. */
  restockUnits: number;
  lines: ReturnLineView[];
}

function lineView(ret: SalesReturnRecord, inv: SalesInvoiceRecord | null, line: SalesReturnRecord["lines"][number]): ReturnLineView {
  const item = getItemById(line.itemId);
  const invLine = inv?.lines.find((l) => l.itemId === line.itemId);
  const sold = inv ? inv.lines.filter((l) => l.itemId === line.itemId).reduce((s, l) => s + l.quantity, 0) : 0;
  const unitNet = invLine && invLine.quantity > 0 ? salesInvoiceLineNet(invLine) / invLine.quantity : 0;
  const returnedElsewhere = inv ? postedReturnedQtyForInvoiceItem(inv.id, line.itemId, ret.id) : 0;
  return {
    itemId: line.itemId,
    itemCode: item?.itemCode ?? invLine?.itemCode ?? line.itemId,
    nameEn: item?.nameEn ?? invLine?.descriptionEn ?? line.itemId,
    nameAr: item?.nameAr ?? invLine?.descriptionAr ?? line.itemId,
    imageSrc: item?.imageSrc ?? null,
    unit: item?.unitOfMeasure ?? "",
    quantity: line.quantity,
    condition: line.condition,
    unitNet: round2(unitNet),
    credit: round2(unitNet * line.quantity),
    sold,
    returnedElsewhere,
    eligible: inv ? eligibleReturnQty(inv.id, line.itemId, ret.id) : 0,
  };
}

export function buildReturnRow(ret: SalesReturnRecord): ReturnRow {
  const invoice = getSalesInvoiceById(ret.invoiceId) ?? null;
  const customer = invoice ? getCustomerById(invoice.customerId) : undefined;
  const currency: Currency = ret.financialCurrency ?? invoice?.currency ?? "EGP";
  const credit =
    ret.status === "posted" && ret.financialCreditAmount != null
      ? ret.financialCreditAmount
      : invoice
        ? returnCreditFor(ret, invoice)
        : 0;
  const unitsByCondition: Record<SalesReturnCondition, number> = { sellable: 0, damaged: 0, quarantine: 0 };
  for (const l of ret.lines) unitsByCondition[l.condition] += l.quantity;
  const usd = salesToUsd(credit, currency, returnFxDate(ret, invoice));
  return {
    record: ret,
    invoice,
    customerId: invoice?.customerId ?? "",
    customerNameEn: customer?.nameEn ?? invoice?.customerId ?? "—",
    customerNameAr: customer?.nameAr ?? invoice?.customerId ?? "—",
    customerCode: customer?.code ?? "",
    currency,
    credit: round2(credit),
    creditUsd: usd == null ? null : round2(usd),
    units: ret.lines.reduce((s, l) => s + l.quantity, 0),
    unitsByCondition,
    restockUnits: unitsByCondition.sellable,
    lines: ret.lines.map((l) => lineView(ret, invoice, l)),
  };
}

/* ─────────────────────────── Hub ─────────────────────────── */

export interface ReturnsTrendPoint {
  key: string;
  creditUsd: number;
  units: number;
  documents: number;
}

export interface ReturnReasonRow {
  reason: string;
  documents: number;
  units: number;
}

export interface ReturnItemRow {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  units: number;
  creditUsd: number;
}

export interface ReturnCustomerRow {
  customerId: string;
  nameEn: string;
  nameAr: string;
  documents: number;
  creditUsd: number;
}

export interface ReturnableInvoice {
  invoice: SalesInvoiceRecord;
  customerNameEn: string;
  customerNameAr: string;
  eligibleUnits: number;
}

export interface SalesReturnsHub {
  rows: ReturnRow[];
  totals: {
    documents: number;
    byStatus: Record<SalesReturnStatus, number>;
    postedUnits: number;
    restockedUnits: number;
    notRestockedUnits: number;
    /** Posted credit in USD equivalent (documents without a rate excluded). */
    creditUsd: number;
    creditByCurrency: Record<Currency, number>;
    /** Posted returns whose EGP credit has no rate on file. */
    noRate: number;
    /** Draft credit waiting to be posted (USD equivalent). */
    pendingCreditUsd: number;
    /** Posted return credit ÷ posted sales in the period (USD equivalent); null without sales. */
    returnRatePct: number | null;
    customers: number;
  };
  trendBucket: "day" | "month";
  trend: ReturnsTrendPoint[];
  conditionUnits: Record<SalesReturnCondition, number>;
  reasons: ReturnReasonRow[];
  topItems: ReturnItemRow[];
  topCustomers: ReturnCustomerRow[];
  /** Posted invoices that still have returnable quantity (period-independent). */
  returnable: ReturnableInvoice[];
}

function bucketOf(date: string, bucket: "day" | "month") {
  return bucket === "day" ? date.slice(0, 10) : date.slice(0, 7);
}

export function returnableInvoices(): ReturnableInvoice[] {
  const out: ReturnableInvoice[] = [];
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted") continue;
    const ids = [...new Set(inv.lines.map((l) => l.itemId))];
    const eligibleUnits = ids.reduce((s, id) => s + eligibleReturnQty(inv.id, id), 0);
    if (eligibleUnits <= 0) continue;
    const c = getCustomerById(inv.customerId);
    out.push({ invoice: inv, customerNameEn: c?.nameEn ?? inv.customerId, customerNameAr: c?.nameAr ?? inv.customerId, eligibleUnits });
  }
  return out.sort((a, b) => b.invoice.invoiceDate.localeCompare(a.invoice.invoiceDate));
}

/**
 * The hub before browser data is read (server render and first client render).
 * `buildSalesReturnsHub` reads the stores itself, so calling it during
 * hydration renders stored figures over the server's empty ones (EQ-26).
 */
export function emptySalesReturnsHub(period: HubPeriod): SalesReturnsHub {
  const { bucket, keys } = trendKeys(period.from, period.to);
  return {
    rows: [],
    totals: {
      documents: 0,
      byStatus: { draft: 0, posted: 0, rejected: 0, cancelled: 0 },
      postedUnits: 0,
      restockedUnits: 0,
      notRestockedUnits: 0,
      creditUsd: 0,
      creditByCurrency: { USD: 0, EGP: 0 },
      noRate: 0,
      pendingCreditUsd: 0,
      returnRatePct: null,
      customers: 0,
    },
    trendBucket: bucket,
    trend: keys.map((k) => ({ key: k, creditUsd: 0, units: 0, documents: 0 })),
    conditionUnits: { sellable: 0, damaged: 0, quarantine: 0 },
    reasons: [],
    topItems: [],
    topCustomers: [],
    returnable: [],
  };
}

export function buildSalesReturnsHub(period: HubPeriod): SalesReturnsHub {
  const rows = listSalesReturns()
    .filter((r) => r.returnDate >= period.from && r.returnDate <= period.to)
    .map(buildReturnRow)
    .sort((a, b) => b.record.returnDate.localeCompare(a.record.returnDate) || b.record.number.localeCompare(a.record.number));

  const byStatus: Record<SalesReturnStatus, number> = { draft: 0, posted: 0, rejected: 0, cancelled: 0 };
  const conditionUnits: Record<SalesReturnCondition, number> = { sellable: 0, damaged: 0, quarantine: 0 };
  const creditByCurrency: Record<Currency, number> = { USD: 0, EGP: 0 };
  const { bucket, keys } = trendKeys(period.from, period.to);
  const trendMap = new Map<string, ReturnsTrendPoint>(keys.map((k) => [k, { key: k, creditUsd: 0, units: 0, documents: 0 }]));
  const reasons = new Map<string, ReturnReasonRow>();
  const items = new Map<string, ReturnItemRow>();
  const customers = new Map<string, ReturnCustomerRow>();
  let creditUsd = 0;
  let pendingCreditUsd = 0;
  let noRate = 0;
  let postedUnits = 0;
  let restockedUnits = 0;

  for (const row of rows) {
    const r = row.record;
    byStatus[r.status] += 1;
    if (r.status === "draft") {
      pendingCreditUsd += row.creditUsd ?? 0;
      continue;
    }
    if (r.status !== "posted") continue;
    postedUnits += row.units;
    restockedUnits += row.restockUnits;
    for (const c of RETURN_CONDITIONS) conditionUnits[c] += row.unitsByCondition[c];
    creditByCurrency[row.currency] = round2(creditByCurrency[row.currency] + row.credit);
    if (row.creditUsd == null) noRate += 1;
    else creditUsd += row.creditUsd;

    const point = trendMap.get(bucketOf(r.returnDate, bucket));
    if (point) {
      point.creditUsd = round2(point.creditUsd + (row.creditUsd ?? 0));
      point.units += row.units;
      point.documents += 1;
    }

    const reasonKey = r.reason.trim() || "";
    const rr = reasons.get(reasonKey.toLowerCase()) ?? { reason: reasonKey, documents: 0, units: 0 };
    rr.documents += 1;
    rr.units += row.units;
    reasons.set(reasonKey.toLowerCase(), rr);

    const rate = row.credit > 0 && row.creditUsd != null ? row.creditUsd / row.credit : 0;
    for (const l of row.lines) {
      const it = items.get(l.itemId) ?? { itemId: l.itemId, itemCode: l.itemCode, nameEn: l.nameEn, nameAr: l.nameAr, units: 0, creditUsd: 0 };
      it.units += l.quantity;
      it.creditUsd = round2(it.creditUsd + l.credit * rate);
      items.set(l.itemId, it);
    }

    if (row.customerId) {
      const cu = customers.get(row.customerId) ?? { customerId: row.customerId, nameEn: row.customerNameEn, nameAr: row.customerNameAr, documents: 0, creditUsd: 0 };
      cu.documents += 1;
      cu.creditUsd = round2(cu.creditUsd + (row.creditUsd ?? 0));
      customers.set(row.customerId, cu);
    }
  }

  let salesUsd = 0;
  for (const inv of listSalesInvoices()) {
    if (inv.status !== "posted" || inv.invoiceDate < period.from || inv.invoiceDate > period.to) continue;
    salesUsd += salesToUsd(salesInvoiceTotal(inv), inv.currency, inv.invoiceDate) ?? 0;
  }

  return {
    rows,
    totals: {
      documents: rows.length,
      byStatus,
      postedUnits,
      restockedUnits,
      notRestockedUnits: postedUnits - restockedUnits,
      creditUsd: round2(creditUsd),
      creditByCurrency,
      noRate,
      pendingCreditUsd: round2(pendingCreditUsd),
      returnRatePct: salesUsd > 0 ? round2((creditUsd / salesUsd) * 100) : null,
      customers: customers.size,
    },
    trendBucket: bucket,
    trend: [...trendMap.values()],
    conditionUnits,
    reasons: [...reasons.values()].sort((a, b) => b.documents - a.documents || b.units - a.units).slice(0, 6),
    topItems: [...items.values()].sort((a, b) => b.units - a.units || b.creditUsd - a.creditUsd).slice(0, 6),
    topCustomers: [...customers.values()].sort((a, b) => b.creditUsd - a.creditUsd).slice(0, 5),
    returnable: returnableInvoices(),
  };
}

export type ReturnStatusTab = "all" | SalesReturnStatus;

export function filterReturnRows(
  rows: readonly ReturnRow[],
  opts: { query: string; status: ReturnStatusTab; condition: "" | SalesReturnCondition; warehouseId: string },
): ReturnRow[] {
  const q = opts.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (opts.status !== "all" && row.record.status !== opts.status) return false;
    if (opts.condition && row.unitsByCondition[opts.condition] <= 0) return false;
    if (opts.warehouseId && row.record.warehouseId !== opts.warehouseId) return false;
    if (!q) return true;
    const hay = [
      row.record.number,
      row.invoice?.number ?? row.record.invoiceId,
      row.customerNameEn,
      row.customerNameAr,
      row.customerCode,
      row.record.reason,
      ...row.lines.flatMap((l) => [l.itemCode, l.nameEn, l.nameAr]),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

/* ─────────────────────────── Record ─────────────────────────── */

export interface SalesReturnRecordView {
  row: ReturnRow;
  /** Invoice amounts after every posted return (this one included when posted). */
  invoiceImpact: {
    total: number;
    returnsCredit: number;
    collected: number;
    outstanding: number;
    /** Credit not absorbed by the open balance (customer surplus). */
    surplus: number;
  } | null;
  /** Ledger receipts posted by this return (sellable lines only). */
  movements: StockMovement[];
  /** Other returns raised against the same invoice. */
  siblings: SalesReturnRecord[];
}

export function buildSalesReturnRecordView(
  ret: SalesReturnRecord,
  movements: readonly StockMovement[],
  asOf: string = todayIsoDate(),
): SalesReturnRecordView {
  const row = buildReturnRow(ret);
  let invoiceImpact: SalesReturnRecordView["invoiceImpact"] = null;
  if (row.invoice && row.invoice.status === "posted") {
    const fin = salesInvoiceFinancials(row.invoice, asOf);
    invoiceImpact = {
      total: fin.total,
      returnsCredit: fin.returnsCredit,
      collected: fin.collected,
      outstanding: fin.outstanding,
      surplus: round2(Math.max(0, fin.returnsCredit + fin.collected - fin.total)),
    };
  }
  return {
    row,
    invoiceImpact,
    movements: movements.filter((m) => m.referenceType === "sales-return" && m.referenceId === ret.id),
    siblings: listSalesReturns()
      .filter((r) => r.invoiceId === ret.invoiceId && r.id !== ret.id)
      .sort((a, b) => b.returnDate.localeCompare(a.returnDate)),
  };
}
