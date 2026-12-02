// A web command whose answer never came is asked about by command id before its outcome is called unknown
// (state-aware recovery plan C8, B3; t427): the browser's kept result is the command's answer, so the act is never
// pressed a second time and the run carries on; `not_seen` is a failure that did nothing, so the step is made again
// under a new attempt; anything uncertain stops the replay with the outcome unknown, and nothing is pressed again.
//
// Since t1114 a saved Flow runs only as a FluxNode replay (the one way into Core's engine), and Core no longer runs
// a step in a separate "required" command mode: every web command is reconciled the same way. So the case that
// proved "an ordinary (not required) run is reconciled too" is the first case now, and was removed as a duplicate.
//
// A synthetic real SQL/service/gateway fixture (`../../tests/web-fluxnode/`): no browser, provider or user data.
// The saved Flow is the job-board fixture's: press "Search jobs", then save the first job listed.

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { jobBoardSaveJobExport, webFluxNodeLane, type WebClientReconcileReply } from "../../tests/web-fluxnode";

test("a lost press the browser kept is taken from its kept result and never pressed again", { timeout: 300_000 }, async () => {
  const run = await lostFirstAnswerRun((commandId) => ({ state: "landed", result: { commandId, status: "succeeded", payload: { clicked: true } } }));
  assert.equal(run.status, "achieved", run.detail);
  assert.deepEqual(run.pressed, ["#search", "#save-1"]);
  assert.equal(run.asked, 1);
  assert.equal(run.modelCalls, 0);
});

test("a lost press the browser never received is made again under a new attempt", { timeout: 300_000 }, async () => {
  const run = await lostFirstAnswerRun(() => ({ state: "not_seen" }));
  assert.equal(run.status, "achieved", run.detail);
  assert.deepEqual(run.pressed, ["#search", "#search", "#save-1"]);
  assert.equal(run.asked, 1);
  assert.equal(run.modelCalls, 0);
});

test("a lost press nobody can vouch for stops the replay as Outcome uncertain and is never pressed again", { timeout: 300_000 }, async () => {
  const run = await lostFirstAnswerRun(() => ({ state: "unknown" }));
  assert.notEqual(run.status, "achieved", run.detail);
  // The replay stopped at the press; what the attempt did after it (its exploration, stopped at its first decision) pressed nothing.
  assert.deepEqual(run.pressed, ["#search"]);
  assert.equal(run.asked, 1);
  assert.match(run.flowRuns, /outcome_uncertain|outcome_unknown/u, "the replayed step's record names the unknown outcome");
});

test("a kept result accepts actionability inside the old open payload without another press or raw mutation", { timeout: 300_000 }, async () => {
  const actionability = Object.freeze({ actionable: false, cause: "covered" } as const);
  const payload = Object.freeze({ clicked: true, actionability });
  const before = JSON.stringify(payload);
  const run = await lostFirstAnswerRun((commandId) => ({ state: "landed", result: { commandId, status: "succeeded", payload } as unknown as JsonObject }));
  assert.equal(run.status, "achieved", run.detail);
  assert.deepEqual(run.pressed, ["#search", "#save-1"]);
  assert.equal(run.asked, 1);
  assert.equal(JSON.stringify(payload), before);
});

/**
 * A FluxNode replay of the fixture's two presses. The browser loses its answer to the first press it is sent and
 * answers every later command; asked what became of a command, it answers `reply`. A press the browser kept moves
 * the page as a press would.
 */
async function lostFirstAnswerRun(reply: (commandId: string) => WebClientReconcileReply): Promise<{ status: string; detail: string; pressed: string[]; asked: number; modelCalls: number; flowRuns: string }> {
  let lost: string | undefined;
  let losing = false;
  const lane = await webFluxNodeLane({
    label: "t427-durable-reconcile", actionTypes: ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"], capabilityMetadata: { answersReconcile: true },
    answer: (command) => {
      if (!losing || lost !== undefined || command.actionType !== "web.dom.click") return undefined;
      lost = command.commandId;
      return "lost";
    },
    reconcile: (commandId) => {
      const answer = reply(commandId);
      if (answer.state === "landed" && commandId === lost) lane.page.apply("web.dom.click", { selector: "#search" });
      return answer;
    }
  });
  try {
    const { spec, flow } = await jobBoardSaveJobExport(lane, "job-board.save-reconciled");
    await lane.importFlow(flow, spec);
    losing = true;
    const { runId, result } = await lane.run({ name: spec.name, inputs: {} });
    const evidence = await lane.evidence(runId);
    return {
      status: result.status, detail: JSON.stringify(result),
      pressed: lane.commands.filter((command) => command.actionType === "web.dom.click").map((command) => String(command.parameters.selector)),
      asked: lane.reconciled.length, modelCalls: result.cost.calls,
      flowRuns: JSON.stringify(evidence.attempts.map((attempt) => (attempt as { flowRuns?: unknown }).flowRuns))
    };
  } finally {
    await lane.close();
  }
}
