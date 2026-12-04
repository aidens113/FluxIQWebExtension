import assert from "node:assert/strict";
import test from "node:test";

import { ActivityLog } from "../connection/index";
import { RecordedStepIndex } from "../recorded-steps";

test("a step is found by its activity id until it is forgotten", () => {
  const index = new RecordedStepIndex();
  index.note("a1", { recordingId: "r1", eventId: "web.1.1" });
  assert.deepEqual(index.lookup("a1"), { recordingId: "r1", eventId: "web.1.1" });
  index.forget("a1");
  assert.equal(index.lookup("a1"), undefined);
});

test("every step of a recording is found however many it has, and the next recording lets them go", () => {
  const index = new RecordedStepIndex();
  for (let step = 0; step < 600; step += 1) index.note(`a${step}`, { recordingId: "r", eventId: `e${step}` });
  assert.deepEqual(index.lookup("a0"), { recordingId: "r", eventId: "e0" });
  assert.deepEqual(index.lookup("a599"), { recordingId: "r", eventId: "e599" });
  index.note("b0", { recordingId: "r2", eventId: "e0" });
  assert.equal(index.lookup("a0"), undefined);
  assert.equal(index.lookup("a599"), undefined);
  assert.deepEqual(index.lookup("b0"), { recordingId: "r2", eventId: "e0" });
});

test("the activity log answers the id it recorded and removes an entry from both lists", () => {
  const log = new ActivityLog();
  log.beginRecording();
  const id = log.record("dom.click", "Click");
  log.record("dom.input", "Type");
  assert.equal(log.remove(id), true);
  assert.deepEqual(log.recentEntries().map((entry) => entry.label), ["Type"]);
  assert.deepEqual(log.page(1, 25).items.map((entry) => entry.label), ["Type"]);
  assert.equal(log.remove(id), false);
});
