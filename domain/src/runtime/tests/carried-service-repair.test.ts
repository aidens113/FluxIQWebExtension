// How the web domain re-finds a control a saved Flow carries, proven through the one door into Core's engine (t1114):
// a FluxNode run of the job-board fixture's saved Flow (`../../tests/web-fluxnode/`), whose second press, Save, is a
// lasting act. Real SQLite, service and gateway; no browser, provider or user data.
//
// - A control the site moved is pressed again by what the Flow recorded of it, in a replay with no model call.
// - A control the site replaced cannot be pressed from the Flow: the FluxNode repairs the Flow (a scripted model
//   presses the new control and the carried Save again), Core's offline engine runs the repaired Flow against the
//   repair's recording through this domain's trace state rule with no model call, and the next run replays the
//   repaired Flow with none.
// - The web evidence runtime's own permission gate: a declined lasting act and a lasting act only verified reach
//   no browser command.
//
// Removed with the runtime session (t1114), each a case of Core's runtime-session repair loop on a hand-saved graph
// (a `build_and_adapt` session whose judge refuted the saved run, a repair turn, a reset whole test), none of which a
// FluxNode run has:
// - "ordinary repair freshly tests the untouched carried selector through real web dispatch": its web half, that the
//   carried press reaches the browser again inside the repaired Flow, is the repair case below;
// - "actual saved repair refuses a missing declaration before full-test actions": the gate was the session's
//   `llm_evidence_loop.full_run_required` on a graph node saved without `declaredConsequences`; a FluxNode's saved
//   steps always carry their consequences;
// - "actual saved repair without a captured start tests the carried Flow where it stands": the session's whole-test
//   reset token, which a FluxNode replay does not use (it opens at the spec's start);
// - "actual saved repair refuses an unresolved current binding before mutation": it edited the persisted graph between
//   the saved run and the repair, which no FluxNode door allows.

import assert from "node:assert/strict";
import test from "node:test";
import { JOB_BOARD_START, jobBoardSaveJobExport, saveJobExplorationScript, webFluxNodeLane, type WebFluxNodeRunEvent } from "../../tests/web-fluxnode";
import { webLlmShownPageText } from "../llm-evidence";

const ACTIONS = ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];
type OfflineEvent = Extract<WebFluxNodeRunEvent, { type: "offline" }>;

test("a carried press finds its control again after the site moved it, with no model call", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "fluxiq-carried-moved", actionTypes: ACTIONS });
  try {
    const { spec, flow } = await jobBoardSaveJobExport(lane, "job-board.save-moved");
    await lane.importFlow(flow, spec);
    lane.page.site.search = { id: "find", text: "Search jobs" };
    const { result } = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(result.status, "achieved", JSON.stringify(result));
    assert.equal(result.path, "replayed");
    assert.equal(result.cost.calls, 0);
    assert.deepEqual(lane.asked, []);
    // The press carried the control as recorded (its words and kind beside the selector it was saved with).
    const search = lane.commands.find((command) => command.actionType === "web.dom.click");
    assert.deepEqual({ tagName: (search?.parameters.element as { tagName?: unknown }).tagName, visibleText: (search?.parameters.element as { visibleText?: unknown }).visibleText }, { tagName: "button", visibleText: "Search jobs" });
    assert.equal(lane.page.state.searched, true);
    assert.deepEqual(lane.page.state.saved, ["analyst"]);
  } finally {
    await lane.close();
  }
});

test("a carried Flow whose control the site replaced is repaired, checked offline on the repair's recording with no model call, and replayed with none", { timeout: 600_000 }, async (t) => {
  const lane = await webFluxNodeLane({ label: "fluxiq-carried-repair", actionTypes: ACTIONS });
  try {
    // The FluxNode's own check confirms its result, so the repair's recording is one whose result had a live yes.
    const { flow, spec } = await jobBoardSaveJobExport(lane, "job-board.save-repaired", true);
    await lane.importFlow(flow, spec);
    lane.page.site.search = { id: "find", text: "Find jobs" };
    // The repair, as a model makes it: press the new control and Save, drop the two saved steps the draft still holds
    // (the replaced control's press, and the Save it never reached), then complete.
    const script = saveJobExplorationScript("Found the listings with the new control and saved the first job listed.");
    script.splice(script.length - 1, 0, { kind: "amend_draft", amendments: [{ step: 1, change: "drop" }, { step: 2, change: "drop" }] });
    const repaired = await lane.run({ name: spec.name, inputs: {} }, script);
    assert.deepEqual(lane.unscripted, [], `the repair asked past its script: ${JSON.stringify(lane.asked)} after ${lane.unscriptedTail(6)}`);
    assert.equal(repaired.result.status, "achieved", JSON.stringify(repaired.result));
    assert.notEqual(repaired.result.path, "replayed");
    assert.deepEqual(lane.page.state.saved, ["analyst"]);
    const offline = repaired.events.filter((event): event is OfflineEvent => event.type === "offline" && event.scope === "after_draft");
    const [started, ended] = offline as [OfflineEvent, OfflineEvent];
    assert.deepEqual(offline.map((event) => event.phase), ["started", "ended"], JSON.stringify(offline));
    assert.deepEqual(ended.outcome, { passed: 1, failed: 0, notCovered: 0, verdict: "passed" });
    const engineCalls = lane.asked.filter((call) => call.at >= started.at && call.at <= ended.at).length;
    assert.equal(engineCalls, 0);

    lane.page.reset();
    lane.commands.length = 0;
    const askedBefore = lane.asked.length;
    const replayed = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(replayed.result.status, "achieved", JSON.stringify(replayed.result));
    assert.equal(replayed.result.path, "replayed");
    assert.equal(replayed.result.cost.calls, 0);
    assert.deepEqual(lane.asked.slice(askedBefore), []);
    assert.deepEqual(lane.page.state.saved, ["analyst"]);
    t.diagnostic(JSON.stringify({ repairPath: repaired.result.path, repairModelCalls: repaired.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls }));
  } finally {
    await lane.close();
  }
});

/** The handle the web evidence runtime shows for the search control on a fresh page. */
async function searchHandle(lane: Awaited<ReturnType<typeof webFluxNodeLane>>): Promise<string> {
  const look = await lane.runNode({ node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] });
  const page = webLlmShownPageText(look.evidence);
  const handle = String(page ?? "").split("\n").flatMap((line) => /^(t[1-9][0-9]*) button "Search jobs"/u.exec(line)?.[1] ?? []).at(0);
  assert.ok(handle, `the search control is shown: ${String(page)}`);
  return handle;
}

for (const mode of ["permission", "lasting"] as const) test(`the web evidence runtime's ${mode} case never performs an unauthorized action`, { timeout: 120_000 }, async (t) => {
  const lane = await webFluxNodeLane({ label: `fluxiq-carried-${mode}`, actionTypes: ACTIONS });
  try {
    const handle = await searchHandle(lane);
    lane.commands.length = 0;
    let permissionChecks = 0;
    const result = await lane.runNode({ node: "web.output.dom-click", parameters: { target: { handle } }, replay: mode === "lasting" ? "verify" : "step", from: { location: JOB_BOARD_START }, consequences: ["create_new"] },
      async () => {
        permissionChecks += 1;
        return mode === "permission" ? { permitted: false as const, missing: ["create_new" as const], requestId: "fixture.permission", declined: true as const } : { permitted: true as const };
      });
    const attempted = lane.commands.filter((command) => command.actionType === "web.dom.click");
    t.diagnostic(JSON.stringify({ case: mode, resultCode: result.resultCode, effectApplied: result.effectApplied, permissionChecks, attempted: attempted.length }));
    assert.equal(attempted.length, 0, "the runtime refuses before any press reaches the browser");
    assert.equal(lane.page.state.searched, false);
    assert.equal(result.effectApplied, false);
    assert.deepEqual(lane.asked, [], "the runtime's own gate asks no model");
    assert.equal(permissionChecks, 1, "the permission port is consulted once");
    if (mode === "permission") {
      assert.equal(result.resultCode, "core.replay.failed");
      assert.ok(JSON.stringify(result.evidence).includes("consequences_declined"), "the refusal keeps the explicit decline");
    } else {
      assert.equal(result.resultCode, "core.replay.verified");
      assert.equal((result.draft as { effectApplied?: unknown } | undefined)?.effectApplied, undefined, "a verification never claims it performed the act");
    }
  } finally {
    await lane.close();
  }
});
