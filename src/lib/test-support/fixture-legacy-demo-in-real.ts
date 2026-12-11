/**
 * Test-only (import right after install-local-storage, before any store):
 * demo records written straight into the REAL keys, as builds ≤ 0.7.32 did
 * (stock balances without movements + the v7 seed flag).
 */
import { demoPackPayloads, writePayloads } from "@/lib/test-support/demo-pack-payloads";

writePayloads("azzam-marine:", demoPackPayloads({ withStockMovements: false }));
globalThis.localStorage.setItem("azzam-marine:dashboard-reference-seed:v7", "1");
