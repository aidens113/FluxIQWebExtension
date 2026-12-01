// The answer to a lasting act whose record could not be kept: a retryable
// failure that did nothing, naming the command and nothing about the page.

import assert from "node:assert/strict";
import test from "node:test";
import { webAutomationRecordNotKeptActionResult } from "..";

test("a command not carried out for want of its record is a retryable failure that did nothing", () => {
  const result = webAutomationRecordNotKeptActionResult("cmd-1", 500);
  assert.equal(result.commandId, "cmd-1");
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.retryable, true);
  assert.equal(result.failure?.effect, "unacted");
  assert.equal(result.startedAt, 500);
  assert.equal(result.completedAt, 500);
  assert.deepEqual(result.payload, { commandId: "cmd-1", status: "record_not_kept" });
  assert.doesNotMatch(JSON.stringify(result.payload), /tab|frame|document|url/iu);
});
