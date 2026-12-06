import assert from "node:assert/strict";
import test from "node:test";
import { webEnvironment } from "../index";
import { JOB_BOARD_SCENARIO, jobBoardSpec, jobBoardWorld, shownId, webAction } from "./job-board-world";
import { WEB_NODE_OWNER, webNodeLane, type WebEnvImportFlow, type WebEnvRunEvent, type WebEnvScriptedDecision } from "./web-lane";

type OfflineEvent = Extract<WebEnvRunEvent, { type: "offline" }>;

function exploreScript(): WebEnvScriptedDecision[] {
  return [
    { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
    (request) => webAction("explore.1", "click", { target: shownId(request, "Search jobs") }, []),
    (request) => webAction("explore.2", "click", { target: shownId(request, "Save job", "Junior data analyst") }, ["create_new"]),
    { kind: "complete", result: { summary: "Searched the listings and saved the first job listed." } }
  ];
}

test(`${JOB_BOARD_SCENARIO}: the offline engine runs the explored Flow on its recording with no model call, and the Flow replays with none`, { timeout: 300_000 }, async (t) => {
  const lane = await webNodeLane({ label: "p2-env-offline-proof", world: jobBoardWorld() });
  const spec = jobBoardSpec("job-board.save-first-job", { checked: true, judge: "off" });
  let exportedFlow: WebEnvImportFlow | undefined;
  let exportedSpecHash = "";
  let exportedStepsDigest = "";

  try {
    assert.notEqual(lane.fluxiq.runtimeBundles.forDomain(webEnvironment.id), lane.fluxiq.runtimeBundles.fallback);
    assert.equal(lane.fluxiq.runtimeBundles.multiple, true);

    const script = exploreScript();
    const explored = await lane.run({ spec, inputs: {} }, script);
    assert.deepEqual(lane.unscripted, [], `asked past script: ${JSON.stringify(lane.asked)} after ${lane.unscriptedTail(2, "core.completion_check")}`);
    assert.equal(explored.result.status, "achieved", JSON.stringify(explored.result));
    assert.equal(explored.result.path, "explored");
    assert.deepEqual(lane.client.performed().map((act) => [act.action, act.refs.target]), [["navigate", undefined], ["click", "0:search"], ["click", "0:save-1"]]);
    assert.equal(lane.client.screen(), "savedAnalyst");

    const offline = explored.events.filter((event): event is OfflineEvent => event.type === "offline" && event.scope === "after_draft");
    assert.deepEqual(offline.map((event) => event.phase), ["started", "ended"], JSON.stringify(offline));
    const [started, ended] = offline as [OfflineEvent, OfflineEvent];
    assert.deepEqual(ended.outcome, { passed: 1, failed: 0, notCovered: 0, verdict: "passed" });
    assert.deepEqual({ ran: explored.result.offline?.ran, passed: explored.result.offline?.passed, failed: explored.result.offline?.failed, notCovered: explored.result.offline?.notCovered }, { ran: true, passed: 1, failed: 0, notCovered: 0 });
    const engineCalls = lane.asked.filter((call) => call.at >= started.at && call.at <= ended.at).length;
    assert.equal(engineCalls, 0);
    assert.equal(explored.scriptedUsed, script.length);
    assert.equal(lane.asked.at(-1)?.taskKind, "evidence_tool_decision");
    assert.ok(lane.asked.at(-1)!.at < started.at);
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 0);

    const exported = await lane.fluxNodes.exportFlow(WEB_NODE_OWNER, spec.name, { pin: false });
    assert.ok(exported.ok, JSON.stringify(exported));
    exportedFlow = exported.value;
    exportedSpecHash = exported.value.specHash;
    exportedStepsDigest = exported.value.stepsDigest ?? "";

    // Replay on a fresh client against the same instance: zero model calls.
    const replayLane = await webNodeLane({ label: "p2-env-offline-replay", world: jobBoardWorld(), rootDir: lane.rootDir });
    try {
      const replayed = await replayLane.run({ name: spec.name, inputs: {} });
      assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
      assert.equal(replayed.result.path, "replayed");
      assert.equal(replayed.result.cost.calls, 0);
      assert.deepEqual(replayLane.asked, []);
      assert.deepEqual(replayLane.client.performed().map((act) => [act.action, act.refs.target]), [["navigate", undefined], ["click", "0:search"], ["click", "0:save-1"]]);
      assert.equal(replayLane.client.screen(), "savedAnalyst");
      t.diagnostic(JSON.stringify({ scenario: JOB_BOARD_SCENARIO, exploringRunModelCalls: explored.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls }));
    } finally {
      await replayLane.close();
    }
  } finally {
    await lane.close();
  }

  // Exported Flow imported into a completely fresh instance replays with zero model calls.
  const fresh = await webNodeLane({ label: "p2-env-offline-import", world: jobBoardWorld() });
  try {
    assert.ok(exportedFlow);
    const imported = await fresh.fluxNodes.importFlow(WEB_NODE_OWNER, { replace: false, flow: exportedFlow });
    assert.ok(imported.ok, JSON.stringify(imported));
    assert.equal(imported.value.specHash, exportedSpecHash);
    assert.equal(imported.value.stepsDigest, exportedStepsDigest);

    const replayed = await fresh.run({ name: spec.name, inputs: {} });
    assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
    assert.equal(replayed.result.path, "replayed");
    assert.equal(replayed.result.cost.calls, 0);
    assert.deepEqual(fresh.asked, []);
    assert.equal(fresh.client.screen(), "savedAnalyst");
    t.diagnostic(JSON.stringify({ importedReplayModelCalls: replayed.result.cost.calls }));
  } finally {
    await fresh.close();
  }
});
