// `stated_toggle`: a press that states the state it keeps is the plain press where its own element does not
// show that state, and a different call where it does (`../stated-toggle.ts`, `../canonical-operation.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import { readClientGatewayTraceOperation } from "fluxiq/client-gateway";
import { webTraceStateCanonicalKey, webTraceStateSiblingKey, webTraceStateStatedTogglePresses } from "../index";

const SAVED = { via: "name", gains: ["saved"], loses: ["save", "job"] };
const PRESSED = { via: "attribute", attribute: "aria-pressed", to: true };

const control = (extra: Record<string, unknown> = {}) => ({ tagName: "button", visibleText: "Save job", selector: "#save-1", id: "save-1", ...extra });
const press = (element: Record<string, unknown>, extra: Record<string, unknown> = {}, actionType = "web.dom.click") => readClientGatewayTraceOperation({ actionType, parameters: { selector: "#save-1", element, checkWaitMs: 15000, ...extra } });

test("a press stating the state its control does not show is the plain press it was drafted from", () => {
  assert.equal(webTraceStateCanonicalKey(press(control(), { ensureState: SAVED })), webTraceStateCanonicalKey(press(control())));
  assert.equal(webTraceStateSiblingKey(press(control(), { ensureState: SAVED })), webTraceStateSiblingKey(press(control())));
  const unpressed = control({ attributes: { "aria-pressed": "false" } });
  assert.equal(webTraceStateCanonicalKey(press(unpressed, { ensureState: PRESSED })), webTraceStateCanonicalKey(press(unpressed)));
});

test("a press stating the state its control already shows presses nothing, and stays a different call", () => {
  const saved = control({ visibleText: "Saved" });
  assert.notEqual(webTraceStateCanonicalKey(press(saved, { ensureState: SAVED })), webTraceStateCanonicalKey(press(saved)));
  const pressed = control({ attributes: { "aria-pressed": "true" } });
  assert.notEqual(webTraceStateCanonicalKey(press(pressed, { ensureState: PRESSED })), webTraceStateCanonicalKey(press(pressed)));
  const ticked = control({ tagName: "input", checked: true });
  assert.notEqual(webTraceStateCanonicalKey(press(ticked, { ensureState: { via: "attribute", attribute: "checked", to: true } })), webTraceStateCanonicalKey(press(ticked)));
  const marked = control({ visibleText: "", classNames: ["is-saved"] });
  assert.notEqual(webTraceStateCanonicalKey(press(marked, { ensureState: { via: "class", gains: ["is-saved"], loses: [] } })), webTraceStateCanonicalKey(press(marked)));
});

test("the element stays in the key: a stated press equals only a recorded press of a control that read the same", () => {
  assert.notEqual(webTraceStateCanonicalKey(press(control(), { ensureState: SAVED })), webTraceStateCanonicalKey(press(control({ visibleText: "Saved" }))));
});

test("which state a press states counts only where its control already shows one of them", () => {
  const other = { via: "name", gains: ["shortlisted"], loses: ["save", "job"] };
  assert.equal(webTraceStateCanonicalKey(press(control(), { ensureState: SAVED })), webTraceStateCanonicalKey(press(control(), { ensureState: other })));
  assert.notEqual(webTraceStateCanonicalKey(press(control({ visibleText: "Saved" }), { ensureState: SAVED })), webTraceStateCanonicalKey(press(control({ visibleText: "Saved" }), { ensureState: other })));
});

test("a state the client could not read, or on an act that is no press, is left as written", () => {
  for (const unreadable of [{ checked: true }, { via: "name", gains: [], loses: [] }, { via: "attribute", attribute: "aria-busy", to: true }, "saved"]) {
    assert.equal(webTraceStateStatedTogglePresses({ element: control(), ensureState: unreadable }), false, JSON.stringify(unreadable));
    assert.notEqual(webTraceStateCanonicalKey(press(control(), { ensureState: unreadable })), webTraceStateCanonicalKey(press(control())), JSON.stringify(unreadable));
  }
  assert.notEqual(webTraceStateCanonicalKey(press(control(), { ensureState: SAVED }, "web.dom.check")), webTraceStateCanonicalKey(press(control(), {}, "web.dom.check")));
});
