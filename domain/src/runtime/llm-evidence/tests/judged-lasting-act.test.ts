// A judged web FluxNode run whose result is a lasting act (it saves a job on the job-board scenario): Core's judge
// is asked, and its yes is confirmed only where the judge was shown the site as it stood before the act and as it
// stands after (`witnesses.before`, `witnesses.after`). Core reads both with the domain's own free look
// (`runsNodes.initial`, `../tools.ts`), through the web evidence runtime the host binds, so this proves the
// production path, not a test's stand-in. Until t1125 the domain refused that look as one the model asked for
// (`web.look.retired`), both sides went unread, and the yes was held unconfirmed. A wrong result (the run saved the
// second job, not the first) is still refused by the judge's no.
//
// No browser, provider key or network: the paired client is the lane's synthetic one, the model and the judge are
// scripted (`../../../tests/web-fluxnode/lane.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { JOB_BOARD_SITE, JOB_BOARD_START, SAVE_JOB_CALLS, SAVE_JOB_GOAL, WEB_FLUXNODE_RUNTIME, saveJobExplorationScript, webFluxNodeLane, type WebFluxNodeLane, type WebFluxNodeSpec } from "../../../tests/web-fluxnode";

const ACTIONS = ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];

/** The FluxNode with Core's judge on and no developer check: the judge's verdict alone decides. */
function judgedSpec(name: string): WebFluxNodeSpec {
  return { name, runtime: WEB_FLUXNODE_RUNTIME, goal: SAVE_JOB_GOAL, start: JOB_BOARD_START, scope: { sites: [JOB_BOARD_SITE], acts: ["change"] }, hasCheck: false, options: { judge: "auto" } } as WebFluxNodeSpec;
}

const YES: JsonObject = { answersRequest: "yes", observed: "Saved jobs (1) now shows on the page, which held no saved job before.", defects: [], checked: [], answerRecords: { asked: false } };
const NO: JsonObject = { answersRequest: "no", observed: "The job saved is the second one listed, not the first.", defects: [{ kind: "asked_missing", row: "the first job listed", requestWords: "save the first job listed" }], checked: [], answerRecords: { asked: false } };

/** What the completion check answered the model, for a failing assertion to say. */
function completionAnswers(lane: WebFluxNodeLane): string {
  return lane.unscriptedTail(2, "core.completion_check");
}

/** The summary the judge was asked about, as its request carried it. */
function judgedSummary(lane: WebFluxNodeLane): { witnesses?: { before?: unknown; after?: unknown }; evidenceProjection?: { missing?: unknown[] } } | undefined {
  return (lane.judgeRequests[0]?.context as { resultSummary?: ReturnType<typeof judgedSummary> } | undefined)?.resultSummary;
}

test("a judged web FluxNode run that saved a job is confirmed by the judge's yes, with the page before and after the act", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "t1125-d-judged-yes", actionTypes: ACTIONS });
  try {
    const run = await lane.run({ spec: judgedSpec("job-board.judged-save"), inputs: {} }, saveJobExplorationScript(), [YES]);
    assert.deepEqual(lane.unscripted, [], `the run asked past its script, so the judge's yes was not confirmed: ${completionAnswers(lane)}`);
    assert.equal(run.result.status, "achieved", JSON.stringify(run.result));
    assert.equal(run.result.path, "explored");
    assert.deepEqual(lane.page.state.saved, ["analyst"]);
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 1, "the judge was asked once");
    // The judge was shown both sides of the act, and Core found nothing it could not read.
    const summary = judgedSummary(lane);
    assert.ok(summary?.witnesses?.before !== undefined, "the judge was shown the page before the act");
    assert.ok(summary?.witnesses?.after !== undefined, "the judge was shown the page after the act");
    assert.deepEqual(summary?.evidenceProjection?.missing, []);
  } finally {
    await lane.close();
  }
});

test("a judged web FluxNode run that saved the wrong job is still refused by the judge's no", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "t1125-d-judged-no", actionTypes: ACTIONS });
  try {
    const script: JsonObject[] = [
      { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
      { kind: "tool_call", callId: "explore.1", toolId: "core.run_node", input: structuredClone(SAVE_JOB_CALLS[0]!) },
      // The second Save control on the page: the wrong job.
      { kind: "tool_call", callId: "explore.2", toolId: "core.run_node", input: { node: "web.output.dom-click", parameters: { target: { handle: "t3" } }, consequences: ["create_new"] } },
      { kind: "complete", result: { summary: "Searched the listings and saved the first job listed." } }
    ];
    const run = await lane.run({ spec: judgedSpec("job-board.judged-wrong"), inputs: {} }, script, [NO]);
    assert.deepEqual(lane.page.state.saved, ["warehouse"]);
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 1, "the judge was asked once");
    assert.notEqual(run.result.status, "achieved", JSON.stringify(run.result));
    // The judge had both sides here too, and its no went back to the model as a no.
    const summary = judgedSummary(lane);
    assert.ok(summary?.witnesses?.before !== undefined && summary.witnesses.after !== undefined, JSON.stringify(summary?.evidenceProjection));
    const told = completionAnswers(lane);
    assert.match(told, /"code":"answer_first\.judged_no"/u, told);
  } finally {
    await lane.close();
  }
});
