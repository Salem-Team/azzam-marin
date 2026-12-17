/**
 * Demo operational pack for dashboard density (sales / stock / shipments).
 * Frontend-local presentation seed — not production company books.
 */

import { findItemById } from "@/config/mock-catalog";
import type { ImportShipmentRecord } from "@/types/import-shipment";
import type { SalesInvoiceRecord } from "@/types/sales";
import type { WarehouseStockBalance } from "@/types/warehouse";

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function nowStamp(): string {
  return new Date().toISOString();
}

/**
 * Sales baskets (catalog items × base qty). Rotated across invoices so the
 * category donut shows a realistic spread instead of one dominant engine sale.
 */
const SALES_BASKETS: ReadonlyArray<ReadonlyArray<readonly [string, number]>> = [
  // Spare parts — filters / impellers / thermostats
  [
    ["item-sp-001", 18],
    ["item-sp-003", 6],
    ["item-sp-005", 5],
  ],
  // Oils & supplies
  [
    ["item-001", 36],
    ["item-009", 30],
    ["item-010", 20],
  ],
  // Electrical
  [
    ["item-002", 6],
    ["item-sp-004", 1],
  ],
  // Spare parts — air / fuel filters
  [
    ["item-sp-002", 12],
    ["item-sp-006", 12],
    ["item-sp-007", 2],
  ],
  // Coatings + hardware
  [
    ["item-005", 9],
    ["item-006", 18],
  ],
  // Cooling, hoses, sealing, rigging
  [
    ["item-004", 18],
    ["item-007", 24],
    ["item-008", 6],
    ["item-003", 60],
  ],
];

/** Deterministic 0.93–1.07 jitter so the pack is stable between installs. */
function jitter(index: number): number {
  const x = Math.sin(index * 12.9898) * 43758.5453;
  return 0.93 + (x - Math.floor(x)) * 0.14;
}

/**
 * ~6 months of sales (one invoice every 5 days) with steady growth, so the
 * KPI comparison, monthly trend, category mix and recent operations all fill.
 * One extra draft dated today gives recent operations a status mix.
 */
export function buildDashboardSalesSeed(): SalesInvoiceRecord[] {
  // Every 5 days = one full basket rotation (6) per 30-day window, so the
  // KPI vs prior period reflects growth rather than basket mix. 178 → 3
  // keeps invoices off the 30/31 and 60/61-day window edges.
  const INTERVAL_DAYS = 5;
  const SPAN_DAYS = 178;
  const customers = ["cus-alexandria-marine", "cus-red-sea"] as const;
  const out: SalesInvoiceRecord[] = [];

  let n = 0;
  for (let daysAgo = SPAN_DAYS; daysAgo >= 1; daysAgo -= INTERVAL_DAYS) {
    n += 1;
    const date = isoDaysAgo(daysAgo);
    // ~7% growth per month across the span.
    const growth = 1 + ((SPAN_DAYS - daysAgo) / 30) * 0.07;
    const basket = SALES_BASKETS[(n - 1) % SALES_BASKETS.length]!;
    const lines = basket.flatMap(([itemId, baseQty], li) => {
      const item = findItemById(itemId);
      if (!item) return [];
      return [
        {
          itemId,
          itemCode: item.itemCode,
          descriptionEn: item.nameEn,
          descriptionAr: item.nameAr,
          quantity: Math.max(1, Math.round(baseQty * growth * jitter(n * 7 + li))),
          unitPrice: item.sellUsd,
          discount: 0,
        },
      ];
    });
    const seq = String(n).padStart(3, "0");
    out.push({
      id: `si-ref-${seq}`,
      number: `SI-REF-${seq}`,
      customerId: customers[n % customers.length]!,
      warehouseId: "wh-main",
      invoiceDate: date,
      paymentMethod: "credit",
      status: "posted",
      currency: "USD",
      notes: "Dashboard demo seed",
      lines,
      createdAt: `${date}T10:00:00.000Z`,
      updatedAt: `${date}T10:00:00.000Z`,
      settlementReceiptId: null,
    });
  }

  const draft = out[out.length - 1]!;
  const today = isoDaysAgo(0);
  const seq = String(n + 1).padStart(3, "0");
  out.push({
    ...draft,
    id: `si-ref-${seq}`,
    number: `SI-REF-${seq}`,
    customerId: customers[(n + 1) % customers.length]!,
    invoiceDate: today,
    status: "draft",
    createdAt: `${today}T09:00:00.000Z`,
    updatedAt: `${today}T09:00:00.000Z`,
  });
  return out;
}

/** Import shipments: 7 in transit, 3 arrived, 1 delayed (past its ETA). */
export function buildDashboardShipmentSeed(): ImportShipmentRecord[] {
  const mk = (
    id: string,
    number: string,
    status: ImportShipmentRecord["status"],
    shipDaysAgo: number,
    transitDays: number,
    delayed = false,
  ): ImportShipmentRecord => {
    const shipDate = isoDaysAgo(shipDaysAgo);
    const expectedOffset = shipDaysAgo - transitDays;
    const expected =
      expectedOffset >= 0 ? isoDaysAgo(expectedOffset) : isoDaysAgo(0);
    const expectedArrivalDate = delayed
      ? isoDaysAgo(Math.max(1, shipDaysAgo - transitDays))
      : status === "in_transit" || status === "draft"
        ? isoDaysAgo(-Math.max(3, transitDays))
        : expected;
    return {
      id,
      number,
      supplierId: "sup-yanmar",
      purchaseOrderId: null,
      status,
      statusHistory: [
        { status: "draft", at: `${shipDate}T08:00:00.000Z` },
        { status, at: `${shipDate}T09:00:00.000Z` },
      ],
      shipDate,
      expectedArrivalDate,
      actualArrivalDate: status === "arrived" ? expectedArrivalDate : "",
      container: {
        containerNumber: `MSCU${id.slice(-4)}`,
        sealNumber: `SL-${id.slice(-4)}`,
        vesselName: "AZZAM TRADER",
        billOfLading: `BL-${number}`,
        shippingCompany: "Maersk",
        loadingPort: "Yokohama",
        arrivalPort: "Alexandria",
      },
      documentNotes: "Dashboard demo seed",
      lines: [
        {
          itemId: "item-sp-001",
          quantity: 20,
          unitCost: 40,
          currency: "USD" as const, allocatedUnitCost: null,
          weightKg: 120,
        },
      ],
      grDraftRef: null,
      stockPostedAt: null,
      stockPostedWarehouseId: null,
      createdAt: `${shipDate}T08:00:00.000Z`,
      updatedAt: `${shipDate}T09:00:00.000Z`,
    };
  };

  return [
    mk("ish-ref-001", "ISH-REF-001", "in_transit", 10, 14),
    mk("ish-ref-002", "ISH-REF-002", "in_transit", 8, 12),
    mk("ish-ref-003", "ISH-REF-003", "in_transit", 6, 10),
    mk("ish-ref-004", "ISH-REF-004", "arrived", 20, 14),
    mk("ish-ref-005", "ISH-REF-005", "arrived", 25, 18),
    mk("ish-ref-006", "ISH-REF-006", "in_transit", 12, 21),
    mk("ish-ref-007", "ISH-REF-007", "in_transit", 4, 16),
    mk("ish-ref-008", "ISH-REF-008", "in_transit", 3, 18),
    mk("ish-ref-009", "ISH-REF-009", "in_transit", 2, 20),
    mk("ish-ref-010", "ISH-REF-010", "arrived", 32, 20),
    mk("ish-ref-011", "ISH-REF-011", "in_transit", 30, 21, true),
  ];
}

/** Warehouse balances for inventory value + low-stock KPIs. */
export function buildDashboardStockSeed(): WarehouseStockBalance[] {
  const stamp = nowStamp();
  const rows: Array<{ itemId: string; qty: number }> = [
    { itemId: "item-001", qty: 80 },
    { itemId: "item-002", qty: 35 },
    { itemId: "item-003", qty: 22 },
    { itemId: "item-sp-001", qty: 15 },
    { itemId: "item-sp-002", qty: 8 },
    { itemId: "item-sp-003", qty: 4 },
    { itemId: "item-sp-004", qty: 2 },
    { itemId: "item-sp-005", qty: 1 },
    { itemId: "item-eng-001", qty: 3 },
    { itemId: "item-eng-002", qty: 2 },
  ];
  return rows.map((row) => ({
    warehouseId: "wh-main",
    itemId: row.itemId,
    qty: row.qty,
    updatedAt: stamp,
  }));
}

export function isDashboardSalesSeedId(id: string): boolean {
  return id.startsWith("si-ref-");
}

export function isDashboardShipmentSeedId(id: string): boolean {
  return id.startsWith("ish-ref-");
}
