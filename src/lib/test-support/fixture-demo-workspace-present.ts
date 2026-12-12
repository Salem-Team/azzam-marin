/**
 * Test-only (import right after install-local-storage, before any store):
 * a complete demo workspace exists in raw storage while the page boots in the
 * REAL workspace — e.g. a demo session left open in another tab.
 */
import { demoPackPayloads, writePayloads } from "@/lib/test-support/demo-pack-payloads";

writePayloads("azzam-marine:demo-ws:", demoPackPayloads({ withStockMovements: true }));
globalThis.localStorage.setItem("azzam-marine:demo-ws:demo-pack:v1", "1");
