// The output dispatcher's reading of an interrupted or never-received command's
// result (plan B3, Core C8).

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationInterruptedDispatchReading } from "..";

test("the dispatcher restates Core's not_seen result for a press as a failure that did nothing", () => {
  const reading = webAutomationInterruptedDispatchReading("web.dom.click", {}, { status: "not_seen" });
  assert.equal(reading?.status, "failed");
  assert.equal(reading?.failure.effect, "unacted");
  assert.equal(webAutomationInterruptedDispatchReading("web.dom.click", {}, { status: "succeeded" }), undefined);
});

test("the dispatcher restates Core's unknown-but-not-lasting result by this domain's own rule for which acts commit", () => {
  const typed = webAutomationInterruptedDispatchReading("web.dom.type", {}, { status: "unknown_not_lasting" });
  assert.equal(typed?.status, "failed");
  assert.equal(typed?.failure.effect, "unacted");
  // The browser said the act could not last; the dispatcher's own rule says a submit commits, and that is the answer Core acts on.
  const submitted = webAutomationInterruptedDispatchReading("web.dom.type", { submit: true }, { status: "unknown_not_lasting" });
  assert.equal(submitted?.status, "unknown");
  assert.equal(submitted?.failure.effect, "ambiguous");
});
