import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { workspaceSwitchAction, type EditingSurface } from "@/lib/workspace-switch-guard";

function surface(dialogFields: number, active: unknown = null): EditingSurface {
  return {
    querySelectorAll: (selector: string) => {
      assert.match(selector, /\[role="dialog"\]/);
      return Array.from({ length: dialogFields });
    },
    activeElement: active,
  };
}

/** PH0-P1 Test C: a workspace switch must not silently drop unsaved input. */
describe("workspace switch guard", () => {
  it("reloads a tab with nothing being edited", () => {
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "BODY" })), "reload");
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "BUTTON" })), "reload");
  });

  it("holds a tab with an open editor dialog", () => {
    assert.equal(workspaceSwitchAction(surface(3)), "hold");
  });

  it("holds a tab whose focus is in a text field outside a dialog", () => {
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "INPUT", type: "text" })), "hold");
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "TEXTAREA" })), "hold");
    assert.equal(workspaceSwitchAction(surface(0, { isContentEditable: true })), "hold");
  });

  it("ignores search boxes and read-only fields", () => {
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "INPUT", type: "search" })), "reload");
    assert.equal(workspaceSwitchAction(surface(0, { tagName: "INPUT", type: "text", readOnly: true })), "reload");
  });
});
