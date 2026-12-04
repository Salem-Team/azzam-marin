/**
 * Production browser acceptance smoke (Playwright).
 * Usage: node scripts/qa-production-acceptance.mjs [baseUrl]
 * Does not mutate durable business data beyond browser-local UI interactions that stay on read/navigate paths.
 */
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const base = process.argv[2] || "http://127.0.0.1:3456";
const outDir = path.join(process.cwd(), "docs", "_qa-artifacts");
mkdirSync(outDir, { recursive: true });

const routes = [
  "/dashboard",
  "/items",
  "/warehouses",
  "/warehouses/wh-main",
  "/stock-movements",
  "/stock-transfers",
  "/stock-adjustments",
  "/stocktaking",
  "/low-stock",
  "/reports/inventory",
  "/suppliers",
  "/purchase-orders",
  "/goods-receipts",
  "/import-shipments",
  "/import-costs",
  "/purchase-invoices",
  "/supplier-balances",
  "/customers",
  "/quotations",
  "/sales-invoices",
  "/sales-returns",
  "/customer-balances",
  "/receipts-payments",
];

const results = [];
const consoleErrors = [];

async function visit(page, route) {
  const url = `${base}${route}`;
  const started = Date.now();
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(400);
  const title = await page.title();
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const hasErrorBoundary =
    /Application error|ChunkLoadError|Unhandled Runtime Error/i.test(bodyText);
  const status = response?.status() ?? 0;
  results.push({
    route,
    status,
    ms: Date.now() - started,
    title,
    hasErrorBoundary,
    ok: status === 200 && !hasErrorBoundary && /AZZAM/i.test(title),
  });
}

async function main() {
  const browser = await chromium
    .launch({ channel: "chrome", headless: true })
    .catch(() => chromium.launch({ headless: true }));
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on("pageerror", (err) => {
    consoleErrors.push({ type: "pageerror", message: String(err) });
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push({ type: "console", message: msg.text() });
    }
  });

  for (const route of routes) {
    await visit(page, route);
  }

  // Deep-link highlight params (list pages should load)
  for (const route of [
    "/quotations?qt=missing-id",
    "/sales-invoices?si=missing-id",
    "/sales-returns?sr=missing-id",
  ]) {
    await visit(page, route);
  }

  // Locale / theme toggles on dashboard
  await page.goto(`${base}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const arBtn = page.getByRole("button", { name: /Switch to Arabic|العربية|Arabic/i });
  if (await arBtn.count()) {
    await arBtn.first().click();
    await page.waitForTimeout(500);
  }
  const dir = await page.locator("html").getAttribute("dir");
  const darkBtn = page.getByRole("button", {
    name: /Switch to dark|وضع داكن|dark mode/i,
  });
  if (await darkBtn.count()) {
    await darkBtn.first().click();
    await page.waitForTimeout(400);
  }
  const theme = await page.locator("html").getAttribute("data-theme").catch(() => null);
  const classTheme = await page.locator("html").getAttribute("class");
  await page.screenshot({
    path: path.join(outDir, "dashboard-ar-dark.png"),
    fullPage: false,
  });

  // Restore EN/light best-effort
  const enBtn = page.getByRole("button", { name: /Switch to English|English|الإنجليزية/i });
  if (await enBtn.count()) await enBtn.first().click().catch(() => {});
  const lightBtn = page.getByRole("button", {
    name: /Switch to light|وضع فاتح|light mode/i,
  });
  if (await lightBtn.count()) await lightBtn.first().click().catch(() => {});

  // Mobile width
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/purchase-orders`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(outDir, "purchase-orders-mobile.png"),
    fullPage: false,
  });

  // Desktop warehouse detail
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/warehouses/wh-main`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  await page.screenshot({
    path: path.join(outDir, "warehouse-detail.png"),
    fullPage: false,
  });

  await browser.close();

  const summary = {
    base,
    at: new Date().toISOString(),
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
    consoleErrors: consoleErrors.slice(0, 50),
    localeTheme: { dir, theme, classTheme },
  };
  writeFileSync(
    path.join(outDir, "production-acceptance.json"),
    `${JSON.stringify(summary, null, 2)}\n`,
  );
  console.log(JSON.stringify(summary, null, 2));
  if (summary.failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
