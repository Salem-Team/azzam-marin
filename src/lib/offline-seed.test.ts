import assert from "node:assert/strict";
import test from "node:test";

import { MARINE_ENGINES } from "@/config/mock-catalog";

const box = (id: string, balance: number, movements: unknown[] = []) => ({
  id,
  code: id.toUpperCase(),
  nameEn: id,
  nameAr: id,
  currency: "EGP",
  balance,
  status: "active",
  movements,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});
const rate = (id: string, updatedAt: string | null) => ({
  id,
  egpPerUsd: 48.2,
  effectiveDate: "2025-12-01",
  source: "system",
  notes: "",
  createdAt: "2025-12-01T09:00:00.000Z",
  createdByUserId: "system",
  createdByNameEn: "System",
  createdByNameAr: "النظام",
  updatedAt,
  updatedByUserId: null,
  updatedByNameEn: null,
  updatedByNameAr: null,
});
const records = (rows: unknown[]) => JSON.stringify({ version: 1, records: rows });

test("offline install: untouched demo rows are removed, client and used rows stay", async () => {
  globalThis.window = globalThis as unknown as Window & typeof globalThis;
  globalThis.addEventListener ??= () => {};
  globalThis.fetch = (async () => new Response("{}", { status: 200 })) as typeof fetch;

  const { installLocalDbStorage } = await import("@/lib/local-db-storage");
  const edited = { ...MARINE_ENGINES[0]!, updatedAt: "2026-12-20" };
  const storage = installLocalDbStorage({
    // cb-main untouched (demo); cb-egp got a balance, so the client used it.
    "azzam-marine:cashboxes:v1": records([box("cb-main", 0), box("cb-egp", 900), box("cb-0001", 2731126.71)]),
    "azzam-marine:bank-accounts:v1": records([box("bank-usd", 0), box("bank-egp", 0), box("BNK-01", 0)]),
    "azzam-marine:exchange-rates:v1": records([rate("fx-000a", null), rate("fx-001", "2026-12-16T10:00:00.000Z"), rate("fx-client", null)]),
    "azzam-marine:marine-engines:v1": records([edited, ...MARINE_ENGINES.slice(1)]),
  });
  // The engines store only hydrates where a localStorage global exists (any browser).
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

  const { listCashboxes } = await import("@/lib/cashboxes-store");
  const { listBankAccounts } = await import("@/lib/bank-accounts-store");
  const { listExchangeRates } = await import("@/lib/exchange-rates-store");
  const { listMarineEngines } = await import("@/lib/marine-engines-store");

  assert.deepEqual(listCashboxes().map((c) => c.id).sort(), ["cb-0001", "cb-egp"]);
  assert.equal(listCashboxes().find((c) => c.id === "cb-0001")?.balance, 2731126.71);
  assert.deepEqual(listBankAccounts().map((a) => a.id), ["BNK-01"]);
  assert.deepEqual(listExchangeRates().map((r) => r.id).sort(), ["fx-001", "fx-client"]);
  assert.deepEqual(listMarineEngines().map((e) => e.id), [edited.id]);

  // EQ-11: no saved numbering → real documents start at 0001, not after the demo ones.
  const { allocateDocumentNumber } = await import("@/lib/settings/document-numbering-store");
  assert.match(allocateDocumentNumber("purchase_order"), /^PO-0001\b/);
  assert.match(allocateDocumentNumber("purchase_order"), /^PO-0002\b/);

  const { __resetLocalDbForTests } = await import("@/lib/local-db-storage");
  __resetLocalDbForTests();
});
