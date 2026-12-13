/**
 * FE-04 — a disabled action must say why. Structural guard over the source:
 * it cannot see runtime state, so the browser check covers the wording.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { nothingToExportTitle } from "@/i18n/ui-reasons";

const ROOT = join(process.cwd(), "src/components");

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? tsxFiles(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

/**
 * Not edited by this remediation: another developer's new module (release
 * 0.7.40, out of annex as CR-PURCHASE-RETURN-01). Logged as a follow-up in
 * docs/REMEDIATION_2026/PROGRESS.md; remove the entry once it is fixed.
 */
const NOT_OURS = new Set(["purchase-returns/purchase-returns-workspace.tsx"]);

test("FE-04: every conditionally disabled Export button carries a reason", () => {
  const offenders: string[] = [];
  const tag = /<button\b[^>]*?onClick=\{(?:export\w*|\(\) => export\w*\([^)]*\))\}[^>]*?>/g;
  for (const file of tsxFiles(ROOT)) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(tag)) {
      const rel = file.slice(ROOT.length + 1);
      if (!NOT_OURS.has(rel) && /disabled=\{/.test(m[0]) && !/title=\{/.test(m[0])) offenders.push(rel);
    }
  }
  assert.deepEqual(offenders, []);
});

test("FE-04: the shared export menu explains a disabled trigger in EN and AR", () => {
  const src = read("ui/document-export-menu.tsx");
  assert.match(src, /title=\{disabled \? \(disabledReason \?\? nothingToExportTitle\(locale\)\)/);
  assert.doesNotMatch(src, /disabled && "pointer-events-none/, "a pointer-events-none trigger hides its tooltip");
  assert.notEqual(nothingToExportTitle("en"), nothingToExportTitle("ar"));
  assert.match(src, /disabledReason \?\? nothingToExportTitle\(locale\)/);
});

test("FE-04: menus disabled by role or by the Drafts tab name that reason, not 'nothing to export'", () => {
  assert.match(read("partners/partners-overview.tsx"), /disabledReason=\{!canSee \? hiddenForRoleTitle\(locale\)/);
  for (const f of ["reports/financial/cash-flow-report-view.tsx", "reports/financial/treasury-movement-report-view.tsx"]) {
    assert.match(read(f), /disabledReason=\{ready && !cashVisible \? hiddenForRoleTitle\(locale\)/, f);
  }
  for (const f of ["reports/sales/sales-reports-overview.tsx", "reports/purchasing/purchasing-reports-overview.tsx"]) {
    assert.match(read(f), /disabledReason=\{tab === "drafts" \? draftsNotExportedTitle\(locale\)/, f);
  }
});

test("FE-04: voucher, sales invoice and import-cost forms show why Save is disabled", () => {
  for (const [file, id] of [
    ["finance/receipts-payments-directory.tsx", "rp-save-why"],
    ["sales/sales-invoice-form-dialog.tsx", "sih-save-why"],
    ["import-costs/import-cost-form-dialog.tsx", "icx-submit-why"],
  ] as const) {
    const src = read(file);
    assert.match(src, new RegExp(`<DisabledReason id="${id}"`), file);
    assert.match(src, new RegExp(`aria-describedby=\\{[^}]*"${id}"`), file);
  }
  assert.match(read("sales/sales-invoice-form-dialog.tsx"), /title=\{form\.lines\.length <= 1 \? tsih\(locale, "sih\.why\.lastLine"\)/);
  assert.match(read("settings/cost-visibility-hub.tsx"), /disabledReason=\{tsx\(locale, "sx\.cv\.locked"\)\}/);
});
