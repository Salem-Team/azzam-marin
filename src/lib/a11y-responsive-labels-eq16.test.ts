import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import ts from "typescript";

/**
 * EQ-16: at phone width, header actions hid their text with `hidden md:inline`.
 * `display: none` also removes the text from the accessibility tree, so the
 * button was left with an aria-hidden icon and no accessible name. A label
 * inside a button or link must stay readable (`max-md:sr-only`), unless the
 * control carries its own aria-label.
 */

const SRC = join(process.cwd(), "src");
const HIDDEN_LABEL = /(^|\s)hidden\s+(sm|md|lg|xl|2xl):inline(\s|$)/;
const INTERACTIVE = (name: string) =>
  /^(button|a|Link|label)$/.test(name) || /(Button|Link|Trigger|Tab|MenuItem)$/.test(name);

function tsxFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) tsxFiles(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/** String literals in a className value (plain, ternary branches, cn(...) args). */
function classStrings(node: ts.Node | undefined): string[] {
  if (!node) return [];
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  const out: string[] = [];
  node.forEachChild((c) => out.push(...classStrings(c)));
  return out;
}

function findViolations(file: string, src: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText(sf) === "span") {
      const attr = n.openingElement.attributes.properties.find(
        (p): p is ts.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText(sf) === "className",
      );
      if (attr && classStrings(attr.initializer).some((s) => HIDDEN_LABEL.test(s))) {
        let p: ts.Node | undefined = n.parent;
        while (p && !ts.isJsxElement(p)) p = p.parent;
        if (p && ts.isJsxElement(p)) {
          const name = p.openingElement.tagName.getText(sf);
          const labelled = p.openingElement.attributes.properties.some(
            (a) => ts.isJsxAttribute(a) && /^aria-label(ledby)?$/.test(a.name.getText(sf)),
          );
          if (INTERACTIVE(name) && !labelled) {
            const line = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
            out.push(`${file.slice(SRC.length + 1)}:${line} <${name}>`);
          }
        }
      }
    }
    n.forEachChild(visit);
  };
  visit(sf);
  return out;
}

describe("EQ-16: responsive button labels stay accessible", () => {
  it("the detector flags the old pattern and accepts the fixed ones", () => {
    const bad = `const A = () => <button><Icon aria-hidden /><span className="hidden md:inline">Post</span></button>;`;
    const cnBad = `const A = () => <Link href="/x"><span className={cn("hidden sm:inline", x)}>Go</span></Link>;`;
    const fixed = `const A = () => <button><Icon aria-hidden /><span className="max-md:sr-only">Post</span></button>;`;
    const labelled = `const A = () => <button aria-label="Post"><span className="hidden md:inline">Post</span></button>;`;
    const decorative = `const A = () => <div><span className="hidden sm:inline">note</span></div>;`;
    assert.equal(findViolations(join(SRC, "x.tsx"), bad).length, 1);
    assert.equal(findViolations(join(SRC, "x.tsx"), cnBad).length, 1);
    assert.equal(findViolations(join(SRC, "x.tsx"), fixed).length, 0);
    assert.equal(findViolations(join(SRC, "x.tsx"), labelled).length, 0);
    assert.equal(findViolations(join(SRC, "x.tsx"), decorative).length, 0);
  });

  it("no button or link in src hides its only label at small widths", () => {
    const violations = tsxFiles(SRC).flatMap((f) => findViolations(f, readFileSync(f, "utf8")));
    assert.deepEqual(violations, []);
  });

  it("the sales invoice and item page actions named in EQ-16 keep their labels", () => {
    for (const rel of ["components/sales/sales-invoice-details-view.tsx", "components/items/item-details-view.tsx"]) {
      const src = readFileSync(join(SRC, rel), "utf8");
      assert.ok(/max-(sm|md):sr-only/.test(src), rel);
    }
  });
});
