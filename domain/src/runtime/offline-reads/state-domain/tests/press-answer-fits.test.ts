// A press's recorded answer stands for a command only where that command, sent now, would do what the recorded one did
// (`../press-answer-fits.ts`): a press the client skipped answers only a press that stated the state it found, and a
// press that flipped its control out of a stated state answers no press stating it. Read through the domain's port, as
// Core's trace state rule asks it.

import assert from "node:assert/strict";
import test from "node:test";
import { readClientGatewayTraceOperation, type ClientGatewayTraceRecordedPayload } from "fluxiq/client-gateway";
import { webTraceStateDomain, webTraceStateReadAnswer } from "../index";

const SAVED = { via: "name", gains: ["saved"], loses: ["save", "job"] };
const UNSAVED = { via: "name", gains: ["save", "job"], loses: ["saved"] };
const PRESSED = { via: "attribute", attribute: "aria-pressed", to: true };

const element = { tagName: "button", visibleText: "Save job", selector: "#save-1" };
const press = (extra: Record<string, unknown> = {}, actionType = "web.dom.click") => readClientGatewayTraceOperation({ actionType, parameters: { selector: "#save-1", element, ...extra } });
const answered = (payload: Record<string, unknown>, status = "succeeded"): ClientGatewayTraceRecordedPayload => ({ commandId: "c1", status, payload });
const SKIPPED = answered({ clicked: false, skipped: "already_in_state" });
const fits = webTraceStateDomain.recordedAnswerFits;

test("a press the client skipped answers only a press that stated a state, never the same press sent plain", () => {
  assert.equal(fits(press({ ensureState: SAVED }), SKIPPED), true);
  assert.equal(fits(press({ ensureState: PRESSED }), SKIPPED), true);
  assert.equal(fits(press(), SKIPPED), false);
  // A stated state the client cannot read is no stated state: the client would have pressed.
  assert.equal(fits(press({ ensureState: { checked: true } }), SKIPPED), false);
});

test("a press that left its control out of the stated state answers no press stating it; one that left it there does", () => {
  assert.equal(fits(press({ ensureState: SAVED }), answered({ clicked: true, toggle: SAVED, toggleBefore: UNSAVED })), true);
  assert.equal(fits(press({ ensureState: SAVED }), answered({ clicked: true, toggle: UNSAVED, toggleBefore: SAVED })), false);
  assert.equal(fits(press({ ensureState: PRESSED }), answered({ clicked: true, toggle: { via: "attribute", attribute: "aria-pressed", to: false } })), false);
  assert.equal(fits(press({ ensureState: PRESSED }), answered({ clicked: true, toggle: { via: "attribute", attribute: "aria-checked", to: false } })), true);
  assert.equal(fits(press({ ensureState: { via: "class", gains: ["is-saved"], loses: [] } }), answered({ clicked: true, toggle: { via: "class", gains: [], loses: ["is-saved"] } })), false);
  // A press that says nothing of its control, a failed one, and a plain press of a toggle all stand as before.
  assert.equal(fits(press({ ensureState: SAVED }), answered({ clicked: true })), true);
  assert.equal(fits(press({ ensureState: SAVED }), { commandId: "c1", status: "failed", failure: { code: "web.target.not_found" } }), true);
  assert.equal(fits(press(), answered({ clicked: true, toggle: UNSAVED })), true);
});

test("is asked only of a press: another act, a read and a missing answer stand as before", () => {
  assert.equal(fits(press({}, "web.dom.type"), SKIPPED), true);
  assert.equal(fits(press(), null), true);
  assert.equal(fits(readClientGatewayTraceOperation({ actionType: "web.dom.extract_list", parameters: { extractList: { item: ".row" } } }), answered({ extracted: [] })), true);
});

test("a skipped press reads as a no-op: it changed nothing, so it starts no state", () => {
  assert.equal(webTraceStateReadAnswer(SKIPPED).outcome, "no_effect");
  assert.equal(webTraceStateReadAnswer(answered({ clicked: true, toggle: SAVED })).outcome, "succeeded");
  assert.equal(webTraceStateReadAnswer(answered({ skipped: "already_in_state", validation: { status: "failed" } })).outcome, "failed");
  assert.equal(webTraceStateReadAnswer(answered({ skipped: "already_in_state" }, "failed")).outcome, "failed");
});
