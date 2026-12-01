// A Flow's list read, and the draft's replay of one, ask the page for no rejected rows (t1122).
//
// Until t1122 a read with conditions was sent asking for the rows each condition removed by itself
// (`rejectedSamples: "alone"`, live run 15 `run-muqj2bgb-d048ec37`), so the judge of a playback could check them.
// Since t1106 (`ed147b910`) the browser collects none: every read is a complete private capture, and the request was
// answered by nothing. The rows a recording made before t1106 holds are still read where they are recorded
// (`runtime/offline-reads/state-domain/row-computer.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY } from "../../../actions/extraction";
import { webAutomationExtractListDispatch, webAutomationExtractListKeptRowsAsked } from "../dispatch";

const filtered = { item: "li.product", fields: { name: ".name" }, where: [{ field: "name", contains: ["charging case"], not: true }] };

function parametersOf(nodeParameters: JsonObject): JsonObject {
  const dispatch = webAutomationExtractListDispatch(nodeParameters);
  assert.equal(dispatch.ok, true, JSON.stringify(dispatch));
  return dispatch.ok ? dispatch.payload.parameters as JsonObject : {};
}

test("a read, with conditions or without, is sent asking for no rejected rows", () => {
  for (const extractList of [filtered, { item: "li.product", fields: { name: ".name" } }, { ...filtered, where: [] }]) {
    assert.equal(Object.hasOwn(parametersOf({ extractList }), WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY), false, JSON.stringify(extractList));
  }
});

test("the replay's ask is the dispatch's: only the rows the read kept, and no rejected rows", () => {
  const node = { extractList: filtered };
  assert.deepEqual(webAutomationExtractListKeptRowsAsked(node), { extractList: { ...filtered, answer: "kept" } });
  assert.equal(Object.hasOwn(node.extractList, "answer"), false, "the Flow's own parameters are not changed");
});

test("a recorded node whose parameters already carry the old request is sent as they say, never widened", () => {
  assert.equal(parametersOf({ extractList: filtered, rejectedSamples: true })[WEB_AUTOMATION_EXTRACT_REJECTED_SAMPLES_KEY], true);
});
