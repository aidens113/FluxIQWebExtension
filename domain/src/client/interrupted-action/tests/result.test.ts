// What a command the browser lost in flight is reported as (plan B3, Core C8):
// an `unknown` outcome Core holds as uncertain and settles by looking, whether
// the act can last or not, carrying the browser's own account -- `interrupted`,
// effect `unknown` -- in a payload that names nothing about the page.

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationInterruptedActionResult, WEB_AUTOMATION_INTERRUPTED_STATUS } from "..";

/** Core's durable ledger accepts these statuses and fields and nothing else (`command-ledger/dispatch.ts`). */
const WIRE_STATUSES = ["succeeded", "failed", "unknown", "timed_out", "cancelled"];
const WIRE_FIELDS = ["commandId", "status", "startedAt", "completedAt", "message", "target", "payload", "error", "clearedWait", "failure", "metadata"];

test("an act lost in flight is unknown on the wire, ambiguous in its record, and interrupted in its payload", () => {
  const result = webAutomationInterruptedActionResult({ commandId: "cmd-1", actionType: "web.dom.click", startedAt: 100 }, 250);
  assert.equal(result.commandId, "cmd-1");
  assert.equal(result.status, "unknown");
  assert.equal(result.failure?.code, "web.action.unknown");
  assert.equal(result.failure?.effect, "ambiguous");
  assert.equal(result.failure?.retryable, false);
  assert.deepEqual(result.payload, { commandId: "cmd-1", actionType: "web.dom.click", status: "interrupted", effect: "unknown", startedAt: 100 });
  assert.equal(result.startedAt, 100);
  assert.equal(result.completedAt, 250);
});

test("an act that cannot last, lost in flight, is unknown too: never a failure that did nothing", () => {
  // The record the extension kept, as its reconciliation hands it over: whether the act can last is in it and changes nothing.
  for (const committing of [true, false]) {
    const result = webAutomationInterruptedActionResult({ commandId: "cmd-2", actionType: "web.dom.type", committing, startedAt: 100 } as Parameters<typeof webAutomationInterruptedActionResult>[0], 250);
    assert.equal(result.status, "unknown");
    assert.equal(result.failure?.code, "web.action.unknown");
    assert.equal(result.failure?.effect, "ambiguous");
    assert.equal(result.failure?.retryable, false);
    assert.equal(result.payload?.status, WEB_AUTOMATION_INTERRUPTED_STATUS);
    assert.equal(result.payload?.effect, "unknown");
  }
});

test("the result is one Core's durable ledger accepts, and carries no tab, frame, document or address", () => {
  const result = webAutomationInterruptedActionResult({ commandId: "cmd-3", actionType: "web.dom.click", startedAt: 1 }, 2);
  assert.ok(WIRE_STATUSES.includes(result.status));
  assert.deepEqual(Object.keys(result).filter((key) => !WIRE_FIELDS.includes(key)), []);
  assert.doesNotMatch(JSON.stringify(result.payload), /tab|frame|document|url/iu);
});
