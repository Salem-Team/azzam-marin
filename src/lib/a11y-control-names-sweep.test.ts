import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import ts from "typescript";

import { linkFieldControl } from "@/components/ui/use-field-label";

/**
 * Accessibility sweep (after EQ-16): controls with no text at all.
 * - A11Y-01 (EQ-29): the shared ModalDialog header X had no accessible name, so
 *   every dialog's visible close button was announced as just "button"; its
 *   backdrop button was focusable and named "Close" in English in the Arabic UI.
 * - A11Y-02 (EQ-30): fixed English names on icon-only controls (calendar
 *   previous / next month, toast dismiss) and an unnamed status switch in the
 *   item create drawer.
 * - A11Y-03 (EQ-31): form Field wrappers rendered the caption as a <span> next
 *   to the control, so text inputs in the customer, supplier, item, spare-part
 *   and engine dialogs (and others built the same way) had no name.
 * - A11Y-04 (EQ-32): the mobile navigation drawer is aria-modal but Shift+Tab
 *   left it for the bottom bar behind the overlay; it was also named "Open
 *   navigation menu" (the trigger's name).
 * - A11Y-05 (EQ-33): visually hidden (sr-only) file inputs opened by a separate
 *   visible button were still keyboard stops with no name.
 */

const SRC = join(process.cwd(), "src");
const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");

function tsxFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) tsxFiles(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

/**
 * <button>, <a> and <Link> elements whose children hold no text and no
 * expression (only icons / aria-hidden content), without aria-label,
 * aria-labelledby, title or spread props. Controls removed from the
 * accessibility tree (aria-hidden) are skipped.
 */
function unnamedControls(file: string, src: string): string[] {
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
      const open = ts.isJsxElement(n) ? n.openingElement : n;
      const tag = open.tagName.getText(sf);
      if (/^(button|a|Link)$/.test(tag)) {
        const attrs = open.attributes.properties;
        const has = (re: RegExp) => attrs.some((p) => ts.isJsxAttribute(p) && re.test(p.name.getText(sf)));
        const named = attrs.some(ts.isJsxSpreadAttribute) || has(/^(aria-label|aria-labelledby|title)$/);
        let text = false;
        if (ts.isJsxElement(n)) {
          const walk = (c: ts.Node) => {
            if (text) return;
            if (ts.isJsxText(c)) text = c.text.trim().length > 0;
            else if (ts.isJsxExpression(c)) text = c.expression != null;
            else if (ts.isJsxElement(c)) {
              if (/aria-hidden/.test(c.openingElement.attributes.getText(sf))) return;
              c.children.forEach(walk);
            }
          };
          n.children.forEach(walk);
        }
        if (!named && !text && !has(/^aria-hidden$/)) {
          out.push(`${file.slice(SRC.length + 1)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} <${tag}>`);
        }
      }
    }
    n.forEachChild(visit);
  };
  visit(sf);
  return out;
}

describe("accessibility sweep: icon-only controls and dialogs", () => {
  it("the detector flags an icon-only button and accepts named or hidden ones", () => {
    const f = join(SRC, "x.tsx");
    assert.equal(unnamedControls(f, `const A = () => <button onClick={x}><X aria-hidden /></button>;`).length, 1);
    assert.equal(unnamedControls(f, `const A = () => <button aria-label={l}><X aria-hidden /></button>;`).length, 0);
    assert.equal(unnamedControls(f, `const A = () => <button><X aria-hidden />Save</button>;`).length, 0);
    assert.equal(unnamedControls(f, `const A = () => <button>{label}</button>;`).length, 0);
    assert.equal(unnamedControls(f, `const A = () => <button type="submit" hidden aria-hidden tabIndex={-1} />;`).length, 0);
    assert.equal(unnamedControls(f, `const A = () => <button><span aria-hidden>x</span></button>;`).length, 1);
  });

  it("no icon-only button or link in src is left without a name", () => {
    // price-lists-directory.tsx is not imported anywhere (dead code); listed so it is fixed if revived.
    const known = new Set(["components/pricing/price-lists-directory.tsx"]);
    const found = tsxFiles(SRC)
      .filter((f) => !known.has(f.slice(SRC.length + 1)))
      .flatMap((f) => unnamedControls(f, readFileSync(f, "utf8")));
    assert.deepEqual(found, []);
  });

  it("A11Y-01: the shared dialog names its close button in the UI language and hides the backdrop button", () => {
    const src = read("components/ui/modal-dialog.tsx");
    assert.match(src, /const closeLabel = locale === "ar" \? "إغلاق" : "Close";/);
    assert.equal((src.match(/aria-label=\{closeLabel\}/g) ?? []).length, 2, "both header variants");
    assert.doesNotMatch(src, /aria-label="Close"/);
    const backdrop = src.slice(src.indexOf("<button"), src.indexOf("/>", src.indexOf("<button")));
    assert.match(backdrop, /aria-hidden/);
    assert.match(backdrop, /tabIndex=\{-1\}/);
    assert.match(src, /role="dialog"[\s\S]*aria-modal="true"[\s\S]*aria-labelledby=\{titleId\}/);
  });

  it("A11Y-02: icon-only shared controls are named in the UI language; the item status switch is labelled", () => {
    const cal = read("components/ui/calendar-month.tsx");
    assert.match(cal, /locale === "ar" \? "الشهر السابق" : "Previous month"/);
    assert.match(cal, /locale === "ar" \? "الشهر التالي" : "Next month"/);
    const toast = read("components/ui/toast.tsx");
    assert.match(toast, /aria-label=\{dismissLabel\}/);
    assert.doesNotMatch(toast, /aria-label="Dismiss"/);
    const drawer = read("components/items/item-create-drawer.tsx");
    assert.match(drawer, /id="item-create-active-label"/);
    assert.match(drawer, /role="switch"\s+aria-labelledby="item-create-active-label"/);
  });

  it("A11Y-03: the field hook links the caption to the first unnamed text control only", () => {
    type Attrs = Record<string, string>;
    const labels: Array<{ htmlFor: string }> = [];
    const doc = { querySelector: (sel: string) => labels.find((l) => sel === `label[for="${l.htmlFor}"]`) ?? null };
    const el = (attrs: Attrs = {}, inLabel = false) => ({
      attrs: { ...attrs },
      hasAttribute(n: string) { return n in this.attrs; },
      getAttribute(n: string) { return this.attrs[n] ?? null; },
      setAttribute(n: string, v: string) { this.attrs[n] = v; },
      closest: (sel: string) => (sel === "label" && inLabel ? {} : null),
    });
    const root = (control: ReturnType<typeof el> | null) =>
      ({ querySelector: () => control, ownerDocument: doc }) as unknown as HTMLElement;

    const plain = el();
    assert.equal(linkFieldControl(root(plain), "cap-1"), plain as unknown as HTMLElement);
    assert.equal(plain.attrs["aria-labelledby"], "cap-1");

    const own = el({ "aria-label": "Search" });
    assert.equal(linkFieldControl(root(own), "cap-2"), null);
    assert.equal(own.attrs["aria-labelledby"], undefined);

    const wrapped = el({}, true);
    assert.equal(linkFieldControl(root(wrapped), "cap-3"), null);

    labels.push({ htmlFor: "qty" });
    const forLabel = el({ id: "qty" });
    assert.equal(linkFieldControl(root(forLabel), "cap-4"), null);

    assert.equal(linkFieldControl(root(null), "cap-5"), null);
  });

  it("A11Y-03: every form Field wrapper built from div + span links its caption", () => {
    const missing: string[] = [];
    for (const file of tsxFiles(join(SRC, "components"))) {
      const src = readFileSync(file, "utf8");
      const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      sf.forEachChild((n) => {
        if (!ts.isFunctionDeclaration(n) || n.name?.text !== "Field" || !n.body) return;
        const body = n.body.getText(sf);
        const ret = body.slice(body.indexOf("return ("));
        const outer = /<(\w+)/.exec(ret)?.[1];
        const linked = /useFieldLabel\(\)/.test(body) || /htmlFor/.test(body) || /<label[\s>]/.test(ret);
        if (outer !== "label" && !linked) missing.push(file.slice(SRC.length + 1));
      });
    }
    assert.deepEqual(missing, []);
    const hook = read("components/ui/use-field-label.ts");
    assert.match(hook, /new MutationObserver\(link\)/, "controls mounted later are linked too");
  });

  it("A11Y-04: the mobile drawer keeps Tab inside while open and is named as the navigation", () => {
    const src = read("components/layout/sidebar/mobile-sidebar.tsx");
    assert.match(src, /if \(e\.key !== "Tab"\) return;/);
    assert.match(src, /e\.shiftKey && \(active === first \|\| !inside\)/);
    assert.match(src, /ref=\{panelRef\}\s+role="dialog"\s+aria-modal="true"\s+aria-label=\{t\("shell\.mobile\.navLabel"\)\}/);
    assert.doesNotMatch(src, /aria-label=\{t\("shell\.openMenu"\)\}/);
  });

  it("A11Y-05: a visually hidden file input is labelled, inside a label, or out of tab order", () => {
    const bad: string[] = [];
    for (const file of tsxFiles(join(SRC, "components"))) {
      const src = readFileSync(file, "utf8");
      if (!src.includes('type="file"')) continue;
      const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (n: ts.Node) => {
        if (ts.isJsxSelfClosingElement(n) && n.tagName.getText(sf) === "input") {
          const attrs = n.attributes.getText(sf);
          if (/type="file"/.test(attrs) && /sr-only/.test(attrs)) {
            const idExpr = /\bid=\{(\w+)\}/.exec(attrs)?.[1];
            const forLabel = idExpr != null && src.includes(`htmlFor={${idExpr}}`);
            let p: ts.Node | undefined = n.parent;
            while (p && !(ts.isJsxElement(p) && p.openingElement.tagName.getText(sf) === "label")) p = p.parent;
            const hidden = /tabIndex=\{-1\}/.test(attrs) && /aria-hidden/.test(attrs);
            if (!forLabel && !p && !hidden && !/aria-label/.test(attrs)) {
              bad.push(`${file.slice(SRC.length + 1)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`);
            }
          }
        }
        n.forEachChild(visit);
      };
      visit(sf);
    }
    assert.deepEqual(bad, []);
  });
});
