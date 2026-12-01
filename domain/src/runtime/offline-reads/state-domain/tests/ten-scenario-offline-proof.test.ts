// The ten-scenario offline proof, on the job-board scenario, with no browser: a web FluxNode explores the
// fixture's Flow (search, then save the first job listed) through the real web host and a paired client over
// Core's gateway, with a scripted model; Core's offline engine then runs the Flow it drafted against the run's own
// recording, through this domain's half of the trace state rule (`../web-trace-state-domain.ts`), and asks no
// model while it does; the next run of the FluxNode, and a run of its export imported into a fresh instance,
// replay the saved Flow with no model call at all.
//
// The counts are said with `t.diagnostic`, so a run of this test is its own record.

import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioFlowDraftStepIsProposed, type AutomationStudioFlowDraftStep } from "fluxiq/automation";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../../../constants";
import { JOB_BOARD_SCENARIO, jobBoardSaveJobSpec, saveJobExplorationScript, WEB_FLUXNODE_OWNER, webFluxNodeLane, webFluxNodeStepsDigest, type WebFluxNodeRunEvent } from "../../../../tests/web-fluxnode";
import { webTraceStateDomain } from "..";

const ACTIONS = ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];

type OfflineEvent = Extract<WebFluxNodeRunEvent, { type: "offline" }>;

test(`${JOB_BOARD_SCENARIO}: the offline engine runs the explored Flow on its recording with no model call, and the Flow replays with none`, { timeout: 300_000 }, async (t) => {
  const lane = await webFluxNodeLane({ label: "p2-offline-proof", actionTypes: ACTIONS });
  let exported: Awaited<ReturnType<typeof lane.fluxiq.programs.fluxNodes.exportFlow>> | undefined;
  const spec = jobBoardSaveJobSpec("job-board.save-first-job", true);
  try {
    // The run goes on in this process's own domain: no bundle names the runtime, so the registry answers its fallback view.
    assert.equal(lane.runtimeView(), lane.fluxiq.runtimeBundles.fallback);
    assert.equal(lane.fluxiq.runtimeBundles.multiple, false);
    assert.equal(lane.nativeRuntime.getTargetHooks(WEB_AUTOMATION_DOMAIN_ID)?.traceStateDomain, webTraceStateDomain);

    const explored = await lane.run({ spec, inputs: {} },saveJobExplorationScript());
    assert.deepEqual(lane.unscripted, [], `the exploring run asked past its script: ${JSON.stringify(lane.asked)} after ${lane.unscriptedTail(2, "core.completion_check")}`);
    assert.equal(explored.result.status, "achieved", JSON.stringify(explored.result));
    assert.equal(explored.result.path, "explored");
    assert.deepEqual(lane.commands.filter((command) => command.actionType === "web.dom.click").map((command) => command.parameters.selector), ["#search", "#save-1"]);
    assert.deepEqual(lane.page.state.saved, ["analyst"]);

    // The engine ran once after the draft, on the run's own recording, which it passed.
    const offline = explored.events.filter((event): event is OfflineEvent => event.type === "offline" && event.scope === "after_draft");
    assert.deepEqual(offline.map((event) => event.phase), ["started", "ended"], JSON.stringify(offline));
    const [started, ended] = offline as [OfflineEvent, OfflineEvent];
    assert.deepEqual(ended.outcome, { passed: 1, failed: 0, notCovered: 0, verdict: "passed" });
    assert.deepEqual({ ran: explored.result.offline?.ran, passed: explored.result.offline?.passed, failed: explored.result.offline?.failed, notCovered: explored.result.offline?.notCovered }, { ran: true, passed: 1, failed: 0, notCovered: 0 });
    // No model call while it ran: none between its start and its end, and none at all after the run's completion,
    // the last decision its script holds (the developer's check confirmed the result; no judge was asked).
    const engineCalls = lane.asked.filter((call) => call.at >= started.at && call.at <= ended.at).length;
    assert.equal(engineCalls, 0);
    assert.equal(explored.scriptedUsed, saveJobExplorationScript().length);
    assert.equal(lane.asked.at(-1)?.taskKind, "evidence_tool_decision");
    assert.ok(lane.asked.at(-1)!.at < started.at, "the last model call came before the engine started");
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 0);

    // The Flow it saved, exported: the fixture's digest is Core's.
    exported = await lane.fluxiq.programs.fluxNodes.exportFlow(WEB_FLUXNODE_OWNER, spec.name, { pin: false });
    assert.ok(exported.ok, JSON.stringify(exported));
    const savedSteps = (exported.value.flow.saved as { steps: AutomationStudioFlowDraftStep[] }).steps;
    assert.equal(webFluxNodeStepsDigest(savedSteps.filter(automationStudioFlowDraftStepIsProposed)), exported.value.stepsDigest);

    // The next run replays it, with no model call.
    lane.page.reset();
    lane.commands.length = 0;
    const askedBefore = lane.asked.length;
    const replayed = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
    assert.equal(replayed.result.path, "replayed");
    assert.equal(replayed.result.cost.calls, 0);
    assert.deepEqual(lane.asked.slice(askedBefore), []);
    assert.deepEqual(lane.commands.filter((command) => command.actionType === "web.dom.click").map((command) => command.parameters.selector), ["#search", "#save-1"]);
    t.diagnostic(JSON.stringify({ scenario: JOB_BOARD_SCENARIO, exploringRunModelCalls: explored.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls }));
  } finally {
    await lane.close();
  }

  // The export, imported into a fresh instance as the fixture imports one, replays there with no model call.
  const fresh = await webFluxNodeLane({ label: "p2-offline-import", actionTypes: ACTIONS });
  try {
    assert.ok(exported?.ok);
    await fresh.importFlow(exported.value, spec);
    const replayed = await fresh.run({ name: spec.name, inputs: {} });
    assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
    assert.equal(replayed.result.path, "replayed");
    assert.equal(replayed.result.cost.calls, 0);
    assert.deepEqual(fresh.asked, []);
    assert.deepEqual(fresh.page.state.saved, ["analyst"]);
    t.diagnostic(JSON.stringify({ importedReplayModelCalls: replayed.result.cost.calls }));
  } finally {
    await fresh.close();
  }
});
