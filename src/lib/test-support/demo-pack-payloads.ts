/**
 * Test-only: raw localStorage payloads of the demo pack, shaped exactly as
 * the stores persist them (stock with receipt movements, cash/bank openings).
 */
import {
  buildDashboardSalesSeed,
  buildDashboardShipmentSeed,
  buildDashboardStockSeed,
} from "@/config/mock-dashboard-ops";

const STAMP = "2026-01-01T00:00:00.000Z";

function opening(id: string, accountId: string, amount: number) {
  return {
    id,
    at: STAMP,
    amount,
    balanceAfter: amount,
    referenceType: "adjustment",
    referenceId: accountId,
    noteEn: "Opening balance",
    noteAr: "رصيد افتتاحي",
  };
}

export function demoPackPayloads(options: { withStockMovements: boolean }) {
  const stockRows = buildDashboardStockSeed();
  const movements = options.withStockMovements
    ? stockRows.map((r, i) => ({
        id: `stm-demo-${i}`,
        type: "receipt",
        warehouseId: r.warehouseId,
        itemId: r.itemId,
        qty: r.qty,
        reason: "demo-data",
        referenceType: "demo-opening",
        referenceId: `demo-opening:${r.warehouseId}:${r.itemId}`,
        operationId: `demo-opening:${r.warehouseId}:${r.itemId}`,
        createdAt: STAMP,
      }))
    : [];
  const cashbox = (id: string, code: string, currency: string, movementId: string, amount: number) => ({
    id,
    code,
    nameEn: code,
    nameAr: code,
    currency,
    balance: amount,
    status: "active",
    movements: [opening(movementId, id, amount)],
    createdAt: STAMP,
    updatedAt: STAMP,
  });
  return {
    "sales-invoices:v1": { version: 1, records: buildDashboardSalesSeed() },
    "import-shipments:v1": { version: 1, records: buildDashboardShipmentSeed() },
    "warehouse-stock:v1": { version: 1, balances: stockRows, movements },
    "cashboxes:v1": {
      version: 1,
      records: [
        cashbox("cb-main", "MAIN", "USD", "cbm-main-open", 50_000),
        cashbox("cb-egp", "MAIN-EGP", "EGP", "cbm-egp-open", 500_000),
      ],
    },
    "bank-accounts:v1": {
      version: 1,
      records: [
        { ...cashbox("bank-usd", "BANK-USD", "USD", "bam-usd-open", 50_000), bankName: "Demo Bank", accountNumber: "****4521" },
        { ...cashbox("bank-egp", "BANK-EGP", "EGP", "bam-egp-open", 500_000), bankName: "Demo Bank", accountNumber: "****8890" },
      ],
    },
  } as const;
}

export function writePayloads(prefix: string, payloads: Record<string, unknown>) {
  for (const [name, value] of Object.entries(payloads)) {
    globalThis.localStorage.setItem(`${prefix}${name}`, JSON.stringify(value));
  }
}
