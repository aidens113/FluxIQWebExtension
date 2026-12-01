// The packets behind a build's shown pages are kept for as long as the build
// may name them, never by a count (`../store.ts`, t1114).

import assert from "node:assert/strict";
import test from "node:test";
import { createWebLlmShownPackets } from "..";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import { fixturePacket } from "../../page-view/tests/packet-fixture";

function capture(words: string, location = "https://example.test/page"): WebLlmSnapshotBinding {
  return { evidence: fixturePacket([{ target: "t1", tag: "button", text: words }], { location }), selectors: new Map([["t1", `#${words.replace(/\W+/gu, "-")}`]]), records: new Map() };
}

test("no number of pages lets one of a build's pages go", () => {
  const packets = createWebLlmShownPackets();
  const kept = Array.from({ length: 500 }, (_, index) => capture(`Result ${index}`, `https://example.test/results/${index}`));
  for (const [index, binding] of kept.entries()) {
    packets.keep("build.one", binding, `page ${index}`);
    packets.keep("build.one", binding, `page ${index} as published`);
  }
  for (const [index, binding] of kept.entries()) {
    assert.equal(packets.find(`page ${index}`), binding);
    assert.equal(packets.find(`page ${index} as published`), binding);
  }
});

test("a page captured again exactly as before replaces its own older packet, and every read of the older finds the newer", () => {
  const packets = createWebLlmShownPackets();
  const older = capture("Apply");
  const newer = capture("Apply");
  const changed = capture("Apply now");
  packets.keep("build.one", older, "first read");
  packets.keep("build.one", newer, "second read");
  packets.keep("build.one", changed, "third read");

  assert.equal(packets.find("first read"), newer);
  assert.equal(packets.find("second read"), newer);
  // A page that changed is another packet, which a repair may still name.
  assert.equal(packets.find("third read"), changed);
});

test("a build's start over lets its pages go once for the call that started it, and never another build's", () => {
  const packets = createWebLlmShownPackets();
  const [earlier, later, other] = [capture("Earlier"), capture("Later"), capture("Other")];
  packets.keep("build.one", earlier, "earlier");
  packets.keep("build.two", other, "other");
  const opening = {};

  packets.startOver("build.one", opening);
  packets.keep("build.one", later, "later");
  // The same call keeping a second packet does not start the build over again.
  packets.startOver("build.one", opening);

  assert.equal(packets.find("earlier"), undefined);
  assert.equal(packets.find("later"), later);
  assert.equal(packets.find("other"), other);

  packets.forget("build.one");
  assert.equal(packets.find("later"), undefined);
  assert.equal(packets.find("other"), other);
});

test("one build keeping many pages never pushes out another build's", () => {
  const packets = createWebLlmShownPackets();
  const quiet = capture("Quiet");
  packets.keep("build.quiet", quiet, "quiet");
  for (let index = 0; index < 200; index += 1) packets.keep("build.busy", capture(`Busy ${index}`), `busy ${index}`);
  assert.equal(packets.find("quiet"), quiet);
});
