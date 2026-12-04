import assert from "node:assert/strict";
import test from "node:test";
import * as flowLane from "../index.js";

// Namespace access makes the pre-implementation missing function an observed test failure.
const read = (detail: unknown): unknown => (flowLane as unknown as { terminalRunEvidenceOf(detail: unknown): unknown }).terminalRunEvidenceOf(detail);

test("known Core terminal reasons are categories, with opaque node identity and message presence only", () => {
  const message = "Node node.cart completed without an outgoing edge before the Flow visited every node. Add an edge to continue or an End node to finish explicitly.";
  const evidence = read({ metadata: { currentNodeId: "node.cart", terminalFailureReason: message, message } });
  assert.deepEqual(evidence, { terminalFailureReason: "graph.unvisited_nodes", currentNodeId: "node.cart", messagePresent: true });
  assert.equal(JSON.stringify(evidence).includes(message), false);
  assert.deepEqual(read({ metadata: { terminalFailureReason: "Recovery ladder exhausted all known recovery candidates." } }),
    { terminalFailureReason: "recovery.exhausted", currentNodeId: null, messagePresent: false });
});

test("unknown terminal free text and malformed IDs are withheld, never echoed or treated as codes", () => {
  const secret = "Bearer private-token; page account secret@example.test";
  const evidence = read({ metadata: { terminalFailureReason: secret, message: secret, currentNodeId: secret } });
  assert.deepEqual(evidence, { terminalFailureReason: "withheld_unrecognized", currentNodeId: null, messagePresent: true });
  assert.equal(JSON.stringify(evidence).includes(secret), false);
  assert.equal(JSON.stringify(evidence).includes("private-token"), false);
  assert.deepEqual(read({ metadata: { terminalFailureReason: "flow_draft.fake_terminal_code", message: 42, currentNodeId: "n".repeat(129) } }),
    { terminalFailureReason: "withheld_unrecognized", currentNodeId: null, messagePresent: false });
});

test("missing terminal metadata stays absent; message presence does not invent a reason", () => {
  for (const detail of [undefined, null, [], {}, { metadata: null }, { metadata: [] }, { metadata: { resultVerification: {} } }]) assert.equal(read(detail), undefined);
  assert.deepEqual(read({ metadata: { message: "private trace" } }), { terminalFailureReason: null, currentNodeId: null, messagePresent: true });
  assert.deepEqual(read({ metadata: { currentNodeId: "node.one", message: "" } }), { terminalFailureReason: null, currentNodeId: "node.one", messagePresent: false });
});

test("graph maximum-step and missing-target templates screen interpolated text into categories", () => {
  assert.deepEqual(read({ metadata: { terminalFailureReason: "Maximum step count exceeded: 500." } }), { terminalFailureReason: "graph.maximum_steps_exceeded", currentNodeId: null, messagePresent: false });
  assert.deepEqual(read({ metadata: { terminalFailureReason: "Edge edge.one points to missing node node.two." } }), { terminalFailureReason: "graph.missing_target_node", currentNodeId: null, messagePresent: false });
  assert.deepEqual(read({ metadata: { terminalFailureReason: "Maximum step count exceeded: private-page-text." } }), { terminalFailureReason: "withheld_unrecognized", currentNodeId: null, messagePresent: false });
});

test("a run that made no progress is a category of its own, in each of the three ways Core says since where", () => {
  const made = "A step makes progress when it succeeds for the first time, reaches a list item not reached before, stores a row not stored before, or ends in a state its repeat has not been in.";
  const since = ["the ones after node read.list (step 4 of the run)", "the ones from step 31 of the run, where it carried on", "its first ones"];
  for (const which of since) {
    const reason = `The run made no progress for 250 steps in a row, ${which}, and stopped at node next. ${made}`;
    const evidence = read({ metadata: { terminalFailureReason: reason, currentNodeId: "next" } });
    assert.deepEqual(evidence, { terminalFailureReason: "graph.steps_without_progress", currentNodeId: "next", messagePresent: false });
    assert.equal(JSON.stringify(evidence).includes("read.list"), false);
  }
  // A sentence that only looks like it is withheld: a node named in words, and anything after the last sentence.
  const worded = `The run made no progress for 250 steps in a row, the ones after node the private one (step 4 of the run), and stopped at node next. ${made}`;
  const trailed = `The run made no progress for 250 steps in a row, its first ones, and stopped at node next. ${made} private-text`;
  for (const reason of [worded, trailed]) assert.deepEqual(read({ metadata: { terminalFailureReason: reason } }), { terminalFailureReason: "withheld_unrecognized", currentNodeId: null, messagePresent: false });
});
