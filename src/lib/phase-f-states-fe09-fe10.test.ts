import "@/lib/test-support/install-local-storage";

/**
 * Phase F states: FE-09 (loading), FE-10 (unreadable data reported in the
 * module), FE-18 (dates not truncated), UI-N02 (KPI values not cut off).
 * The page-level parts are structural checks over the source; the browser
 * check in docs/REMEDIATION_2026/PROGRESS.md covers rendering.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, it } from "node:test";

import { getQuarantineVersion, subscribeQuarantine } from "@/lib/browser-entity-store";
import { SALES_INVOICES_STORAGE_KEY } from "@/lib/sales-invoices-store";
import { storedListSlug, unreadableKeysForPath } from "@/lib/stored-data-health";
import { loadJsonRecords } from "@/lib/browser-entity-store";

const src = (rel: string) => readFileSync(join(process.cwd(), "src", rel), "utf8");

describe("FE-10: unreadable stored data is reported on the page that reads it", () => {
  beforeEach(() => globalThis.localStorage.clear());

  it("maps a key to its own module and to the pages that read it", () => {
    const keys = [SALES_INVOICES_STORAGE_KEY, "azzam-marine:import-shipments:v1"];
    assert.equal(storedListSlug(SALES_INVOICES_STORAGE_KEY), "sales-invoices");
    assert.deepEqual(unreadableKeysForPath("/sales-invoices", keys), [SALES_INVOICES_STORAGE_KEY]);
    assert.deepEqual(unreadableKeysForPath("/sales-invoices/SI-0001", keys), [SALES_INVOICES_STORAGE_KEY]);
    assert.deepEqual(unreadableKeysForPath("/reports/sales", keys), [SALES_INVOICES_STORAGE_KEY]);
    assert.deepEqual(unreadableKeysForPath("/containers", keys), ["azzam-marine:import-shipments:v1"]);
    assert.deepEqual(unreadableKeysForPath("/dashboard", keys), keys);
    assert.deepEqual(unreadableKeysForPath("/items", keys), []);
    assert.deepEqual(unreadableKeysForPath("/settings/backup", keys), [], "Backup lists them itself");
    assert.deepEqual(unreadableKeysForPath("/sales-invoices-archive", keys), [], "prefix must end at a path segment");
  });

  it("keeping a payload aside notifies listeners after the current render", async () => {
    let calls = 0;
    const off = subscribeQuarantine(() => (calls += 1));
    const before = getQuarantineVersion();
    globalThis.localStorage.setItem(SALES_INVOICES_STORAGE_KEY, "{not json");
    assert.equal(loadJsonRecords(SALES_INVOICES_STORAGE_KEY, (v): v is object => !!v, (v) => v), null);
    assert.equal(getQuarantineVersion(), before + 1);
    assert.equal(calls, 0, "deferred: stores quarantine while a component renders");
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(calls, 1);
    off();
  });

  it("the shell renders the banner on every page", () => {
    const shell = src("components/layout/app-shell.tsx");
    assert.match(shell, /<StoredDataBanner \/>/);
    const banner = src("components/layout/stored-data-banner.tsx");
    assert.match(banner, /unreadableKeysForPath\(pathname, kept\)/);
    assert.match(banner, /href="\/settings\/backup"/);
  });
});

describe("FE-09: no zero values or empty messages before the browser data is read", () => {
  it("the shell hides page content and shows a skeleton until the client is ready", () => {
    const shell = src("components/layout/app-shell.tsx");
    assert.match(shell, /const clientReady = useClientReady\(\);/);
    assert.match(shell, /aria-busy=\{clientReady \? undefined : true\}/);
    assert.match(shell, /data-am-loading=\{clientReady \? undefined : ""\}/);
    assert.match(shell, /\{clientReady \? null : <PageLoadingSkeleton \/>\}/);
    assert.match(src("app/globals.css"), /\[data-am-loading\] > :not\(\.am-page-loading\) \{\s*visibility: hidden;/);
    const skeleton = src("components/layout/page-loading-skeleton.tsx");
    assert.match(skeleton, /role="status"/);
    assert.match(skeleton, /motion-reduce:animate-none/);
  });
});

describe("FE-18: record dates wrap instead of being truncated", () => {
  it("import-cost approval steps and goods-receipt flow nodes", () => {
    const ic = src("components/import-costs/import-cost-details.tsx");
    assert.doesNotMatch(ic, /truncate[^"]*"[^>]*>\{at \? formatDateTime/);
    assert.match(ic, /break-words[^"]*"[^>]*>\{at \? formatDateTime/);
    const gr = src("components/goods-receipts/goods-receipt-record-view.tsx");
    assert.doesNotMatch(gr, /\{sub \? <div className="truncate/);
  });
});

describe("UI-N02: KPI values shrink to fit instead of being cut off", () => {
  it("KpiTile sizes the value from its length and the tile width", () => {
    const tile = src("components/dashboard/kpi-tile.tsx");
    assert.match(tile, /am-kpi-value/);
    assert.match(tile, /"--am-kpi-chars": Math\.max\(value\.length, 9\)/);
    assert.doesNotMatch(tile, /am-text-financial[^"]*text-\[17px\]/, "a fixed size cuts long amounts");
    const css = src("app/globals.css");
    assert.match(css, /\.am-kpi-value \{[\s\S]*?100cqw - 3\.5rem[\s\S]*?var\(--am-kpi-chars, 9\)/);
  });
});
