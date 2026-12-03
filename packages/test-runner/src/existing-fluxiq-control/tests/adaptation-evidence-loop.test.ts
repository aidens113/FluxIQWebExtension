// The consistency a build's published accounting has to have. It exists because
// a record that does not add up is not accounting, and a reader that takes it
// anyway reports arithmetic nobody can defend. No ceiling is held on a count.

import assert from "node:assert/strict";
import test from "node:test";
import { adaptationEvidenceLoop } from "../adaptation-evidence-loop.js";

const loop = (extra: Record<string, unknown> = {}) => ({
  evidenceGuided: true,
  providerCallCount: 17,
  decisionCount: 17,
  traceStepCount: 18,
  iterationCount: 18,
  toolCallCount: 9,
  evidenceBytes: 18_000,
  toolIds: ["web.recovery.inspect"],
  ...extra,
});

test("a build that is not evidence-guided publishes no loop accounting", () => {
  assert.equal(adaptationEvidenceLoop({ providerCallCount: 4 }, "detail"), undefined);
  assert.equal(adaptationEvidenceLoop(undefined, "detail"), undefined);
});

test("the calls made outside the loop are kept beside the loop's own, and their total", () => {
  const read = adaptationEvidenceLoop(loop({ additionalProviderCallCount: 1, totalProviderCallCount: 18 }), "detail");

  assert.equal(read?.providerCallCount, 17);
  assert.equal(read?.additionalProviderCallCount, 1);
  assert.equal(read?.totalProviderCallCount, 18);
});

test("a total that is not the loop's calls plus the ones outside it is refused", () => {
  assert.throws(() => adaptationEvidenceLoop(loop({ additionalProviderCallCount: 1, totalProviderCallCount: 20 }), "detail"), /exceeded its bounded contract/u);
});

test("an extra-call count with no total to belong to is refused, because nothing says what it is part of", () => {
  assert.throws(() => adaptationEvidenceLoop(loop({ additionalProviderCallCount: 1 }), "detail"), /exceeded its bounded contract/u);
});

test("no upper bound is held on a count: a total of 260 reads, and a count that is not a whole number is refused", () => {
  const read = adaptationEvidenceLoop(loop({ providerCallCount: 200, decisionCount: 200, iterationCount: 201, traceStepCount: 201, additionalProviderCallCount: 60, totalProviderCallCount: 260 }), "detail");
  assert.equal(read?.totalProviderCallCount, 260);
  assert.throws(() => adaptationEvidenceLoop(loop({ additionalProviderCallCount: 0.5, totalProviderCallCount: 17.5 }), "detail"), /non-negative integer|bounded contract/u);
});

test("a build that made only loop calls still reads, and says nothing about calls outside it", () => {
  const read = adaptationEvidenceLoop(loop(), "detail");

  assert.equal(read?.totalProviderCallCount, undefined);
  assert.equal(read?.additionalProviderCallCount, undefined);
  assert.equal(read?.decisionCount, 17);
});

// A decision that edits the draft and re-runs a step writes two rows under one
// iteration, so a build's rows sit above its decisions. This held them equal,
// which was only ever true while Core counted rows as decisions -- and the
// moment Core started counting calls correctly, every build that had corrected
// itself would have been rejected here as malformed.
test("more trace rows than iterations is a build that corrected itself, not a malformed record", () => {
  const read = adaptationEvidenceLoop(loop({ providerCallCount: 16, decisionCount: 16, iterationCount: 17, traceStepCount: 21 }), "detail");

  assert.equal(read?.providerCallCount, 16);
  assert.equal(read?.traceStepCount, 21);
  assert.equal(read?.iterationCount, 17);
});

test("fewer trace rows than iterations is refused: every iteration wrote at least one", () => {
  assert.throws(() => adaptationEvidenceLoop(loop({ traceStepCount: 17, iterationCount: 18 }), "detail"), /exceeded its bounded contract/u);
});

test("no ceiling is held on rows: a build far past the old six rounds' worth of rows reads", () => {
  assert.equal(adaptationEvidenceLoop(loop({ providerCallCount: 64, decisionCount: 64, iterationCount: 65, traceStepCount: 129 }), "detail")?.traceStepCount, 129);
  // Past the old 774-row ceiling, and past six rounds' worth of iterations: Core no longer has a round ceiling (t1056).
  const long = adaptationEvidenceLoop(loop({ providerCallCount: 400, decisionCount: 400, iterationCount: 420, traceStepCount: 900, toolCallCount: 300 }), "detail");
  assert.equal(long?.traceStepCount, 900);
  assert.equal(long?.iterationCount, 420);
  assert.equal(long?.toolCallCount, 300, "past the old 385-step ceiling's neighbourhood too, with tools bounded only by decisions");
  const bytes = adaptationEvidenceLoop(loop({ evidenceBytes: 20_000_000, toolIds: Array.from({ length: 500 }, (_, index) => `web.tool.t${index}`) }), "detail");
  assert.equal(bytes?.evidenceBytes, 20_000_000, "past the old 7,340,032-byte ceiling");
  assert.equal(bytes?.toolIds.length, 500);
});

// A Flow accepted after a repair publishes every live round, numbered across
// the build, and counts each round's opening look as an iteration (Core t214).
test("a build of several rounds counts each round's opening look; only fewer iterations than provider calls is inconsistent", () => {
  assert.equal(adaptationEvidenceLoop(loop({ providerCallCount: 20, decisionCount: 20, iterationCount: 23, traceStepCount: 25, toolCallCount: 15 }), "detail")?.iterationCount, 23);
  assert.equal(adaptationEvidenceLoop(loop({ providerCallCount: 20, decisionCount: 20, iterationCount: 27, traceStepCount: 30 }), "detail")?.iterationCount, 27, "seven opening looks is as valid as six: no round ceiling");
  assert.throws(() => adaptationEvidenceLoop(loop({ providerCallCount: 20, decisionCount: 20, iterationCount: 19, traceStepCount: 30 }), "detail"), /exceeded its bounded contract/u);
});

test("a cancelled build's full multi-round trace reads without losing or renumbering rows", () => {
  const steps = [
    { toolId: "web.recovery.inspect", iteration: 0 },
    { toolId: "core.decision_complete", iteration: 1 },
    { toolId: "core.decision_complete", iteration: 2 },
    { toolId: "web.recovery.inspect", iteration: 0 },
    { toolId: "core.decision_unusable", iteration: 3, resultCode: "llm_evidence_loop.cancelled" },
  ];
  const read = adaptationEvidenceLoop(loop({ providerCallCount: 3, decisionCount: 3, iterationCount: 5, traceStepCount: 5, toolCallCount: 2, steps }), "detail");

  assert.deepEqual(read?.steps, steps);
  assert.equal(read?.decisionCount, 3);
  assert.equal(read?.iterationCount, 5);
});

test("a build's steps are not cut by a count of rows", () => {
  const steps = (count: number) => Array.from({ length: count }, () => ({ toolId: "core.run_node" }));

  assert.equal(adaptationEvidenceLoop(loop({ steps: steps(100) }), "detail")?.steps?.length, 100);
  assert.equal(adaptationEvidenceLoop(loop({ steps: steps(775) }), "detail")?.steps?.length, 775, "past the old 774-row ceiling");
});

// A row used to be rebuilt as exactly `toolId`, `effectApplied` and
// `resultCode`, so every other member Core published was thrown away here --
// before it could reach the record a run publishes. What replaced the
// whitelist is the shape of each value, and these two tests are the pair that
// matters: everything Core sends arrives, and nothing that could carry the
// page does.

test("a decision row carries every member Core published on it", () => {
  const read = adaptationEvidenceLoop(loop({
    steps: [{
      toolId: "core.run_node",
      effectApplied: true,
      resultCode: "web.action.succeeded",
      iteration: 7,
      callId: "call-01J9F4Z2",
      evidenceBytes: 4_096,
      reason: "web.action.rejected.target_unobserved",
      startedAt: "2026-09-24T11:04:07+00:00",
      usage: { inputTokens: 1_200, outputTokens: 300, totalTokens: 1_500 },
      progress: { draftRevisionBefore: 2, draftRevisionAfter: 3, pageState: "unchanged", draftState: "changed", answerabilityState: "changed" },
      draftChange: { targetedStepIds: ["f1", "d2"], appliedCount: 1, refusedCount: 1, keptStepCount: 2, rerunStepId: "d2" },
      draft: { bytes: 2_048, budget: 8_192, steps: 2, instructionBytes: 384, withoutInput: 1 },
      answerability: { recordsRequested: true, recordProducerPresent: false, recordStorePresent: true, issueCode: "bootstrap.cannot_answer_instruction" },
    }],
  }), "detail");

  assert.deepEqual(read?.steps?.[0], {
    toolId: "core.run_node",
    effectApplied: true,
    resultCode: "web.action.succeeded",
    iteration: 7,
    callId: "call-01J9F4Z2",
    evidenceBytes: 4_096,
    reason: "web.action.rejected.target_unobserved",
    startedAt: "2026-09-24T11:04:07+00:00",
    usage: { inputTokens: 1_200, outputTokens: 300, totalTokens: 1_500 },
    progress: { draftRevisionBefore: 2, draftRevisionAfter: 3, pageState: "unchanged", draftState: "changed", answerabilityState: "changed" },
    draftChange: { targetedStepIds: ["f1", "d2"], appliedCount: 1, refusedCount: 1, keptStepCount: 2, rerunStepId: "d2" },
    draft: { bytes: 2_048, budget: 8_192, steps: 2, instructionBytes: 384, withoutInput: 1 },
    answerability: { recordsRequested: true, recordProducerPresent: false, recordStorePresent: true, issueCode: "bootstrap.cannot_answer_instruction" },
  });
});

test("nothing the tool returned and nothing the model wrote reaches the record", () => {
  const read = adaptationEvidenceLoop(loop({
    steps: [{
      toolId: "core.run_node",
      iteration: 3,
      selector: '[data-testid="product-card"]',
      url: "http://127.0.0.1:53017/scenarios/catalog",
      label: "Add to cart",
      reply: "I will click the Submit button next",
      input: { selector: { nested: "deep" } },
      contentHash: `sha256:${"b".repeat(64)}`,
      progress: { pageState: "private page changed", nested: { value: "private" } },
      draftChange: { targetedStepIds: ["d1", "private product name"], selector: "[data-testid=card]" },
    }],
  }), "detail");

  assert.deepEqual(read?.steps?.[0], { toolId: "core.run_node", iteration: 3 });
  const published = JSON.stringify(read);
  for (const forbidden of ["data-testid", "127.0.0.1", "Add to cart", "Submit button", "sha256", "private page", "private product"]) assert.equal(published.includes(forbidden), false);
});
