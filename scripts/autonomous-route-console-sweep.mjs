/**
 * Autonomous route + console sweep for AZZAM MARINE ERP.
 * Isolated Playwright context — does not clear host browser data.
 *
 * Usage: node scripts/autonomous-route-console-sweep.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = (process.argv[2] || "http://127.0.0.1:3479").replace(/\/$/, "");
const RUN_ID = `route-sweep-${Date.now()}`;
const OUT_DIR = resolve("docs/_qa-artifacts/autonomous-e2e-qa");
mkdirSync(OUT_DIR, { recursive: true });

const ROUTES = [
  "/dashboard",
  "/alerts",
  "/items",
  "/spare-parts",
  "/marine-engines",
  "/cross-reference",
  "/warehouses",
  "/stock-movements",
  "/stock-transfers",
  "/stock-adjustments",
  "/stocktaking",
  "/low-stock",
  "/suppliers",
  "/supplier-purchase-prices",
  "/purchase-orders",
  "/goods-receipts",
  "/import-shipments",
  "/containers",
  "/import-costs",
  "/customers",
  "/quotations",
  "/sales-invoices",
  "/sales-returns",
  "/price-lists",
  "/exchange-rates",
  "/bulk-price-updates",
  "/automatic-repricing",
  "/price-history",
  "/finance",
  "/cashboxes",
  "/bank-accounts",
  "/receipts-payments",
  "/customer-balances",
  "/supplier-balances",
  "/fiscal-years",
  "/partners",
  "/approvals",
  "/reports/sales",
  "/reports/inventory",
  "/reports/purchasing-import",
  "/reports/profit",
  "/reports/profitability-dashboard",
  "/reports/financial",
  "/audit-log",
  "/settings/users",
  "/settings/cost-visibility",
  "/settings/company",
  "/settings/document-numbering",
  "/settings/languages",
  "/settings/hardware",
  "/settings/backup",
  "/purchase-returns", // OUT_OF_ANNEX expected 404
];

const evidence = {
  runId: RUN_ID,
  base: BASE,
  startedAt: new Date().toISOString(),
  routes: [],
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  ok: true,
};

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "en-US",
});
const page = await context.newPage();

page.on("console", (msg) => {
  if (msg.type() === "error") {
    evidence.consoleErrors.push({
      text: msg.text(),
      location: msg.location(),
      at: new Date().toISOString(),
    });
  }
});
page.on("pageerror", (err) => {
  evidence.pageErrors.push({ message: String(err), at: new Date().toISOString() });
});
page.on("response", (res) => {
  const status = res.status();
  if (status >= 400) {
    evidence.failedRequests.push({
      url: res.url(),
      status,
      at: new Date().toISOString(),
    });
  }
});

async function ensureEn() {
  const switchBtn = page.getByRole("button", {
    name: /Switch to English|التبديل إلى الإنجليزية/i,
  });
  if (await switchBtn.count()) {
    const label = await switchBtn.first().getAttribute("aria-label");
    if (label && /English|الإنجليزية/i.test(label)) {
      await switchBtn.first().click();
      await page.waitForTimeout(250);
    }
  }
}

for (const path of ROUTES) {
  const url = `${BASE}${path}`;
  const row = {
    path,
    ok: false,
    status: null,
    title: null,
    hasBrand: false,
    supplierPurchaseProbe: null,
    note: "",
  };
  try {
    const res = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    row.status = res?.status() ?? null;
    if (path === "/purchase-returns") {
      row.ok = row.status === 404;
      row.note = "OUT_OF_ANNEX expected 404";
      if (!row.ok) evidence.ok = false;
    } else {
      await page.waitForSelector("text=AZZAM MARINE", { timeout: 30000 });
      await ensureEn();
      row.title = await page.title();
      row.hasBrand = true;
      row.ok = Boolean(res?.ok());
      if (path === "/suppliers") {
        // Seed money remediation: table should not show large demo purchases like 450,320
        const body = await page.locator('body').innerText();
        const hasPhantom = /450[,.]?320|437[,.]?870|PO-2025-0032/.test(body);
        row.supplierPurchaseProbe = {
          phantomSeedMoneyVisible: hasPhantom,
          sample: body.slice(0, 400),
        };
        if (hasPhantom) {
          row.ok = false;
          row.note = "FAIL: phantom seed money/doc ids visible";
          evidence.ok = false;
        } else {
          row.note = "PASS: no phantom seed money in suppliers list text";
        }
      }
      if (!row.ok) evidence.ok = false;
    }
  } catch (err) {
    row.ok = false;
    row.note = String(err);
    evidence.ok = false;
  }
  evidence.routes.push(row);
  console.log(`${row.ok ? "✓" : "✗"} ${path} ${row.status} ${row.note}`);
}

// Negative: open sales invoice create and attempt empty submit if dialog available
try {
  await page.goto(`${BASE}/sales-invoices`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await ensureEn();
  const createBtn = page.getByRole("button", {
    name: /New|Create|Add|فاتورة|جديد/i,
  });
  if (await createBtn.count()) {
    await createBtn.first().click();
    await page.waitForTimeout(400);
    const saveBtn = page.getByRole("button", {
      name: /Save|Create|Post|حفظ|إنشاء/i,
    });
    if (await saveBtn.count()) {
      await saveBtn.first().click();
      await page.waitForTimeout(500);
    }
    evidence.negativeSalesInvoice = {
      dialogOpened: true,
      bodySnippet: (await page.locator("body").innerText()).slice(0, 600),
    };
  } else {
    evidence.negativeSalesInvoice = { dialogOpened: false };
  }
} catch (err) {
  evidence.negativeSalesInvoice = { error: String(err) };
}

// Theme + AR soft checks
try {
  await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  const themeBtn = page.getByRole("button", {
    name: /Dark|Light|system|مظهر|داكن|فاتح/i,
  });
  if (await themeBtn.count()) {
    await themeBtn.first().click();
    await page.waitForTimeout(300);
  }
  const arBtn = page.getByRole("button", {
    name: /Switch to Arabic|التبديل إلى العربية/i,
  });
  if (await arBtn.count()) {
    await arBtn.first().click();
    await page.waitForTimeout(400);
  }
  const dir = await page.locator("html").getAttribute("dir");
  evidence.localization = { dir, ok: dir === "rtl" };
  if (dir !== "rtl") evidence.ok = false;
} catch (err) {
  evidence.localization = { error: String(err) };
  evidence.ok = false;
}

evidence.endedAt = new Date().toISOString();
evidence.summary = {
  routes: evidence.routes.length,
  routePass: evidence.routes.filter((r) => r.ok).length,
  routeFail: evidence.routes.filter((r) => !r.ok).length,
  consoleErrors: evidence.consoleErrors.length,
  pageErrors: evidence.pageErrors.length,
  failedRequests: evidence.failedRequests.filter(
    (f) => !f.url.includes("/purchase-returns"),
  ).length,
};

const out = resolve(OUT_DIR, `${RUN_ID}.json`);
writeFileSync(out, JSON.stringify(evidence, null, 2));
writeFileSync(resolve(OUT_DIR, "route-console-sweep.json"), JSON.stringify(evidence, null, 2));
console.log("Wrote", out, "ok=", evidence.ok, evidence.summary);

await browser.close();
process.exit(evidence.ok ? 0 : 1);
