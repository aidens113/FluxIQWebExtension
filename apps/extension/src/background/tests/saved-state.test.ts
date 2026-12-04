import assert from "node:assert/strict";
import test from "node:test";

import type { FluxIQSettings } from "../../shared/protocol";
import { readSavedClientId, readSavedOutboxEntry, readSavedOutboxHead, readSavedSession, readSavedSettings } from "../saved-state";

const defaults: FluxIQSettings = {
  gatewayUrl: "ws://127.0.0.1:4777/client",
  coreApiUrl: "http://127.0.0.1:3000",
  autoReconnect: true,
  captureMutations: true,
  captureInputValues: true,
  captureSnapshots: true,
  requestsEnabled: false
};

test("well-formed settings are kept, and nothing stored reads as the defaults", () => {
  const stored = { ...defaults, gatewayUrl: "wss://fluxiq.example/client", autoReconnect: false };
  assert.deepEqual(readSavedSettings(stored, defaults), { value: stored, repaired: [] });
  assert.deepEqual(readSavedSettings(undefined, defaults), { value: defaults, repaired: [] });
});

test("each malformed settings field is replaced by its default and named", () => {
  const reading = readSavedSettings({ gatewayUrl: "http://not-a-socket", coreApiUrl: 42, autoReconnect: "yes", captureSnapshots: false }, defaults);
  assert.deepEqual(reading.value, { ...defaults, captureSnapshots: false });
  assert.deepEqual(reading.repaired, ["gatewayUrl", "coreApiUrl", "autoReconnect"]);
  assert.deepEqual(readSavedSettings("garbage", defaults), { value: defaults, repaired: ["settings"] });
  assert.deepEqual(readSavedSettings([1, 2], defaults), { value: defaults, repaired: ["settings"] });
});

test("a session keeps its well-formed fields and drops the rest", () => {
  const reading = readSavedSession({ clientId: "c1", token: 12, sessionId: "s1", projectId: null, connectedAt: "yesterday" }, "fallback");
  assert.deepEqual(reading.value, { clientId: "c1", sessionId: "s1", projectId: null });
  assert.deepEqual(reading.repaired, ["session.token", "session.connectedAt"]);
  assert.deepEqual(readSavedSession("garbage", "fallback"), { value: null, repaired: ["session"] });
  assert.deepEqual(readSavedSession(undefined, "fallback"), { value: null, repaired: [] });
  assert.deepEqual(readSavedSession({ token: "t" }, "fallback").value, { clientId: "fallback", token: "t" });
});

test("an offline queue entry is kept with a whole binding and a typed message, and reads as none otherwise", () => {
  const good = { binding: { session: "lineage-1", projectId: "project-1", recordingId: null }, message: { type: "client.recording_event", payload: {} } };
  const unbound = { binding: { session: "lineage-1", projectId: 7, recordingId: null }, message: { type: "client.recording_event", payload: {} } };
  const untyped = { binding: { session: "lineage-1", projectId: null, recordingId: "rec-1" }, message: { payload: {} } };
  assert.deepEqual(readSavedOutboxEntry(good), { value: good, repaired: [] });
  for (const broken of [null, unbound, untyped, "x", undefined]) assert.deepEqual(readSavedOutboxEntry(broken), { value: undefined, repaired: ["outbox.entries"] });
});

test("an offline queue entry keeps its recorded size, and a size that is not a byte count is dropped", () => {
  const entry = { binding: { session: "lineage-1", projectId: null, recordingId: null }, message: { type: "client.state_update", payload: {} } };
  assert.deepEqual(readSavedOutboxEntry({ ...entry, bytes: 120 }), { value: { ...entry, bytes: 120 }, repaired: [] });
  assert.deepEqual(readSavedOutboxEntry({ ...entry, bytes: -4 }), { value: entry, repaired: [] });
});

test("the offline queue's head keeps its lineage, its loss record and its count, so the next flush still reports the loss", () => {
  const lost = { count: 3, byReason: { count_limit: 1, byte_budget: 2 } };
  const held = { first: 4, next: 9, count: 5, bytes: 600 };
  assert.deepEqual(readSavedOutboxHead({ lineage: "lineage-1", lost, held }), { value: { lineage: "lineage-1", lost, held }, repaired: [] });
  assert.deepEqual(readSavedOutboxHead(undefined), { value: {}, repaired: [] });
});

test("an offline queue head of the wrong shape is repaired, never thrown", () => {
  assert.deepEqual(readSavedOutboxHead("garbage"), { value: {}, repaired: ["outbox"] });
  assert.deepEqual(readSavedOutboxHead([1, 2]), { value: {}, repaired: ["outbox"] });
  assert.deepEqual(readSavedOutboxHead({ lineage: 12 }), { value: {}, repaired: ["outbox.lineage"] });
  assert.deepEqual(readSavedOutboxHead({ lineage: "  " }), { value: {}, repaired: ["outbox.lineage"] });
});

test("a head's count that is not four whole numbers in order is dropped, so the entries are counted again", () => {
  for (const held of ["many", { first: 0, next: 3, count: 3 }, { first: 5, next: 3, count: 0, bytes: 0 }, { first: 0, next: 3, count: -1, bytes: 10 }, { first: 0, next: 3, count: 1.5, bytes: 10 }]) {
    assert.deepEqual(readSavedOutboxHead({ lineage: "lineage-1", held }), { value: { lineage: "lineage-1" }, repaired: ["outbox.held"] });
  }
});

test("a malformed loss record keeps the counts it can read under Core's reasons", () => {
  assert.deepEqual(
    readSavedOutboxHead({ lost: { count: 9, byReason: { count_limit: 2, invented: 7 } } }),
    { value: { lost: { count: 2, byReason: { count_limit: 2 } } }, repaired: ["outbox.lost"] }
  );
  assert.deepEqual(readSavedOutboxHead({ lost: "lots" }), { value: {}, repaired: ["outbox.lost"] });
});

test("a client id must be a non-blank string", () => {
  assert.equal(readSavedClientId("extension-1"), "extension-1");
  assert.equal(readSavedClientId("  "), undefined);
  assert.equal(readSavedClientId(7), undefined);
});


test("the stored request choice is read as the person set it, before any policy is known, and never repaired away", () => {
  assert.deepEqual(readSavedSettings({ ...defaults, requestsEnabled: true }, defaults), { value: { ...defaults, requestsEnabled: true }, repaired: [] });
  assert.deepEqual(readSavedSettings({ ...defaults, requestsEnabled: false }, defaults), { value: defaults, repaired: [] });
  assert.equal(readSavedSettings({}, defaults).value.requestsEnabled, false, "nothing stored is the default, off");
  const malformed = readSavedSettings({ ...defaults, requestsEnabled: "yes" }, defaults);
  assert.equal(malformed.value.requestsEnabled, false);
  assert.deepEqual(malformed.repaired, ["requestsEnabled"]);
});

test("an old stored humanness is ignored: Core owns the person's starting value", () => {
  assert.deepEqual(readSavedSettings({ ...defaults, humanness: 40 }, defaults), { value: defaults, repaired: [] });
  assert.deepEqual(readSavedSettings({ ...defaults, humanness: "x" }, defaults), { value: defaults, repaired: [] });
});
