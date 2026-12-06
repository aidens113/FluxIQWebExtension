import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { webNodeFlowParameters } from "../node-call";

test("fresh explicit1000 persists as resolved versioned selection alongside its saved handle", () => {
  const written = { extractList: { handle: "extraction.1", fields: { name: "name" }, maxItems: 1_000, extractionBinding: { location: "https://example.test", itemCount: 1_002 } } };
  const ran = { extractList: { item: ".row", fields: { name: "@data-name" }, selection: { version: 1, limit: 1_000 } } };
  const kept = webNodeFlowParameters(written, ran).extractList as JsonObject;
  assert.deepEqual(kept.selection, { version: 1, limit: 1_000 });
  assert.equal(kept.maxItems, undefined);
  assert.equal(kept.handle, "extraction.1");
  assert.deepEqual(kept.extractionBinding, written.extractList.extractionBinding);
  assert.equal(written.extractList.maxItems, 1_000);
  (kept.selection as JsonObject).limit = 2;
  assert.equal(ran.extractList.selection.limit, 1_000, "saved selection owns its metadata copy");
});

test("an unresolved legacy saved1000 is never upgraded merely by saving its parameters again", () => {
  const written = { extractList: { handle: "extraction.1", maxItems: 1_000, extractionBinding: {} } };
  const ran = { extractList: { item: ".row", fields: { name: "@data-name" }, maxItems: 1_000 } };
  assert.deepEqual(webNodeFlowParameters(written, ran).extractList, written.extractList);
  assert.equal((webNodeFlowParameters(written, ran).extractList as JsonObject).selection, undefined);
});

test("explicit ensureState: null is omitted from saved flow parameters so offline replay matches the recorded click", () => {
  const ran: JsonObject = { selector: "#buy", timeoutMs: 10_000, ensureState: null };
  const kept = webNodeFlowParameters({ target: { handle: "t1" }, ensureState: null }, ran);
  assert.equal(Object.hasOwn(kept, "ensureState"), false);
  assert.equal(kept.selector, "#buy");
  assert.equal(kept.timeoutMs, 10_000);
});
