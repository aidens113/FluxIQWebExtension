// The output dispatcher's reading of an interrupted or never-received command's
// result (plan B3, Core C8).

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationInterruptedDispatchReading } from "..";

test("the dispatcher restates Core's not_seen result as a failure that did nothing", () => {
  const reading = webAutomationInterruptedDispatchReading({ status: "not_seen" });
  assert.equal(reading?.status, "failed");
  assert.equal(reading?.failure.effect, "unacted");
  assert.equal(webAutomationInterruptedDispatchReading({ status: "succeeded" }), undefined);
});

test("an interrupted result is unknown and lost for every act, never a failure that did nothing", () => {
  const reading = webAutomationInterruptedDispatchReading({ status: "interrupted", effect: "unknown" });
  assert.equal(reading?.status, "unknown");
  assert.equal(reading?.failure.code, "web.action.unknown");
  assert.equal(reading?.failure.category, "ambiguous_or_unknown");
  assert.equal(reading?.failure.effect, "ambiguous");
  assert.equal(reading?.failure.retryable, false);
});

test("the dispatcher restates no other marker: an answer Core could not get stays as Core read it", () => {
  for (const payload of [undefined, null, [], { status: "failed" }, { status: "succeeded", effect: "unknown" }, { status: "unknown_not_lasting" }, { status: "answer_not_kept" }, { status: "unknown" }]) {
    assert.equal(webAutomationInterruptedDispatchReading(payload), undefined, JSON.stringify(payload));
  }
});
