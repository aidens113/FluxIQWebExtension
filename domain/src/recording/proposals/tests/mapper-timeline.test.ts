// An entry's place in the recording its mapper is reading (t1131, B-1): each
// entry converted once, a later call answered from the first call's reading
// when its list is the rest of that reading, and from a reading of its own
// when it is not.

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioRecordingMapperObservation } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { createWebAutomationRecordingEvent } from "../../../client";
import { webAutomationMapperPlace } from "../mapper-timeline";

type Observation = AutomationStudioRecordingMapperObservation;

const SIGN_IN = "https://example.test/scenarios/auth-gate/sign-in";
const ACCOUNT = "https://example.test/scenarios/auth-gate/account";

function observation(id: string, type: string, payload: JsonObject, metadata: JsonObject = {}): Observation {
  return { observationId: id, recordingId: "recording.test", domainId: "web", type, timestamp: 900, payload, metadata };
}

const clickWire = createWebAutomationRecordingEvent({ kind: "dom.click", sequence: 3, url: SIGN_IN, title: "Sign in", eventTimestampMs: 900, element: { selector: "#continue", tagName: "button", text: "Continue" } });
const landingWire = createWebAutomationRecordingEvent({ kind: "browser.navigation", sequence: 4, url: ACCOUNT, title: "", eventTimestampMs: 1_150, metadata: { transition: "explained", explainedBy: 3, explainedByEventId: clickWire.eventId ?? "" } });

/** A recorded event as the observation the web recording domain extracts from it. */
function extracted(id: string, wire: typeof clickWire): Observation {
  return observation(id, "observation", { type: "observation", observationType: wire.eventType, payload: wire.payload ?? {} }, wire.metadata ?? {});
}

/** A recorded event as Core's own entry for it, its payload inside `{ payload }`. */
function entryOf(id: string, wire: typeof clickWire): Observation {
  return observation(id, "domain_event", { type: "domain_event", eventType: wire.eventType, payload: { payload: wire.payload ?? {} } }, wire.metadata ?? {});
}

const accountClaim = { conditions: [{ assert: { kind: "url", expected: "/scenarios/auth-gate/account" } }], mode: "all", timeoutMs: 5_000 };

test("an entry is read as the recorded event it carries: its event type, its own payload, and its metadata over the payload's", () => {
  const event = observation("o", "observation", { type: "observation", observationType: "web.page.navigated", payload: { url: ACCOUNT, metadata: { transition: "link", from: "payload" } } }, { transition: "typed" });
  assert.deepEqual(webAutomationMapperPlace(event, []).step, { eventType: "web.page.navigated", timestamp: 900, payload: { url: ACCOUNT, metadata: { transition: "link", from: "payload" } }, metadata: { transition: "typed", from: "payload" } });
  const own = observation("e", "domain_event", { type: "domain_event", eventType: "web.page.navigated", payload: { payload: { url: ACCOUNT } } });
  assert.deepEqual(webAutomationMapperPlace(own, []).step, { eventType: "web.page.navigated", timestamp: 900, payload: { payload: { url: ACCOUNT } }, metadata: {} }, "a domain event's own entry keeps the event's payload one level down");
  const action = observation("a", "action", { type: "action", outputId: "web.dom.click", parameters: { selector: "#continue" } }, { inputId: "web.user.element_clicked" });
  assert.deepEqual(webAutomationMapperPlace(action, []).step, { eventType: "action", timestamp: 900, payload: action.payload, metadata: { inputId: "web.user.element_clicked" } });
});

test("a click recorded as an event reads its landing as an event, and a click's action entry reads it as Core stores it", () => {
  const click = extracted("click", clickWire);
  assert.deepEqual(webAutomationMapperPlace(click, [extracted("landing", landingWire)]).clickLanding(), accountClaim);
  assert.equal(webAutomationMapperPlace(extracted("click.2", clickWire), [entryOf("landing.entry", landingWire)]).clickLanding(), undefined, "the landing's own entry keeps its URL where an event's is not read");
  const stored = observation("action", "action", { type: "action", outputId: "web.dom.click", parameters: { selector: "#continue" } }, { eventId: clickWire.eventId ?? "" });
  assert.deepEqual(webAutomationMapperPlace(stored, [entryOf("landing.entry", landingWire)]).storedClickLanding(), accountClaim);
});

test("a DOM addition reads the wait for the click after it from its place", () => {
  const added = observation("mutation", "observation", { type: "observation", observationType: "input.event", payload: { latestEvidence: { kind: "dom.mutation", url: SIGN_IN, mutation: { added: 1 } } } });
  const click = extracted("click", clickWire);
  assert.deepEqual(webAutomationMapperPlace(added, [click]).lateTargetWait(), { outputId: "web.dom.wait_for_selector", parameters: { selector: "#continue", wait: { condition: "present" } }, confidence: 0.9, label: "Wait for element" });
  assert.equal(webAutomationMapperPlace(click, []).lateTargetWait(), undefined, "the click's own place proposes none");
});

test("each entry is converted once: a call whose list is the rest of the first call's is answered from that reading", () => {
  const [first, second, third, fourth] = ["a", "b", "c", "d"].map((id) => extracted(id, clickWire)) as [Observation, Observation, Observation, Observation];
  webAutomationMapperPlace(first, [second, third, fourth]);
  const atSecond = webAutomationMapperPlace(second, [third, fourth]).step;
  assert.equal(webAutomationMapperPlace(second, [third, fourth]).step, atSecond, "the same step, not one converted again");
  assert.equal(webAutomationMapperPlace(fourth, []).step, webAutomationMapperPlace(fourth, []).step, "the last entry, with nothing after it");
});

test("a call whose list is not the rest of an earlier reading is read as a recording of its own", () => {
  const click = extracted("click", clickWire);
  const landing = extracted("landing", landingWire);
  const other = extracted("other", clickWire);
  assert.deepEqual(webAutomationMapperPlace(click, [other, landing]).clickLanding(), accountClaim);
  assert.equal(webAutomationMapperPlace(click, [other, extracted("another", clickWire)]).clickLanding(), undefined, "a list as long that ends with another entry");
  assert.deepEqual(webAutomationMapperPlace(click, [other, landing]).clickLanding(), accountClaim, "and the first list again");
  assert.equal(webAutomationMapperPlace(click, [other]).clickLanding(), undefined, "a shorter list");
  assert.equal(webAutomationMapperPlace(click, []).clickLanding(), undefined, "nothing after it");

  const evidence = (id: string, kind: string, url: string, added = 0) => observation(id, "observation", { type: "observation", observationType: "input.event", payload: { latestEvidence: { kind, url, mutation: { added } } } });
  const added = evidence("mutation", "dom.mutation", SIGN_IN, 1);
  const here = evidence("here", "browser.tab", SIGN_IN);
  const elsewhere = evidence("elsewhere", "browser.tab", ACCOUNT);
  assert.equal(webAutomationMapperPlace(added, [here, click]).lateTargetWait()?.outputId, "web.dom.wait_for_selector");
  assert.equal(webAutomationMapperPlace(added, [elsewhere, click]).lateTargetWait(), undefined, "a list as long that begins with another entry");
});

test("an entry a list holds twice stands at its first place", () => {
  const click = extracted("click", clickWire);
  const landing = extracted("landing", landingWire);
  assert.deepEqual(webAutomationMapperPlace(click, [landing, click]).clickLanding(), accountClaim);
  assert.equal(webAutomationMapperPlace(click, []).clickLanding(), undefined, "asked for with nothing after it, it is read where nothing follows");
});
