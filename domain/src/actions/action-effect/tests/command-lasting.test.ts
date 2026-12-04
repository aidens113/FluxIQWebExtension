import assert from "node:assert/strict";
import test from "node:test";
import { WEB_AUTOMATION_ACTION_TYPES } from "../../types";
import { webAutomationCommandLasting, webAutomationResolvedActionEffect } from "..";

test("a command lasts exactly where the trusted parameter-aware effect floor commits", () => {
  for (const action of WEB_AUTOMATION_ACTION_TYPES) {
    for (const parameters of [undefined, {}, { submit: true }, { submit: false }, { submit: "true" }, { submit: { binding: "state", fallback: false } }, { newTab: false }, { newTab: true }, { newTab: { $state: { path: "tab", fallback: false } } }]) {
      assert.equal(webAutomationCommandLasting(action, parameters), webAutomationResolvedActionEffect(action, parameters)?.effectClass === "commit", action);
    }
  }
});

test("downloads, tabs and Next last without a consequence declaration; typing lasts only when it sends its form", () => {
  for (const action of ["web.browser.download", "web.browser.tab", "web.dom.next_page", "web.dom.click"]) {
    assert.equal(webAutomationCommandLasting(action, {}), true, action);
  }
  assert.equal(webAutomationCommandLasting("unknown", {}), false);
  assert.equal(webAutomationCommandLasting("web.dom.type", {}), false);
  assert.equal(webAutomationCommandLasting("web.dom.type", { submit: false }), false);
  assert.equal(webAutomationCommandLasting("web.dom.type", { submit: true }), true);
});
