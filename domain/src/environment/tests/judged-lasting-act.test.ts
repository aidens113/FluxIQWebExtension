import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { jobBoardSpec, jobBoardWorld, shownId, webAction } from "./job-board-world";
import { webNodeLane, type WebEnvScriptedDecision } from "./web-lane";

const YES: JsonObject = { answersRequest: "yes", observed: "Saved jobs (1) now shows on the page, which held no saved job before.", defects: [], checked: [], answerRecords: { asked: false } };
const NO: JsonObject = { answersRequest: "no", observed: "The job saved is the second one listed, not the first.", defects: [{ kind: "asked_missing", row: "the first job listed", requestWords: "save the first job listed" }], checked: [], answerRecords: { asked: false } };

function judgedSummary(lane: Awaited<ReturnType<typeof webNodeLane>>) {
  return (lane.judgeRequests[0]?.context as { resultSummary?: { witnesses?: { before?: unknown; after?: unknown }; evidenceProjection?: { missing?: unknown[] } } } | undefined)?.resultSummary;
}

function saveScript(listingTitle: string): WebEnvScriptedDecision[] {
  return [
    { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
    (request) => webAction("explore.1", "click", { target: shownId(request, "Search jobs") }, []),
    (request) => webAction("explore.2", "click", { target: shownId(request, "Save job", listingTitle) }, ["create_new"]),
    { kind: "complete", result: { summary: "Searched the listings and saved the first job listed." } }
  ];
}

test("a judged web FluxNode run that saved a job is confirmed by the judge's yes, with the page before and after the act", { timeout: 300_000 }, async () => {
  const lane = await webNodeLane({ label: "t1156-env-judged-yes", world: jobBoardWorld() });
  try {
    const run = await lane.run({ spec: jobBoardSpec("job-board.judged-save", { judge: "auto" }), inputs: {} }, saveScript("Junior data analyst"), [YES]);
    assert.deepEqual(lane.unscripted, [], `asked past script: ${lane.unscriptedTail(2, "core.completion_check")}`);
    assert.equal(run.result.status, "achieved", JSON.stringify(run.result));
    assert.equal(run.result.path, "explored");
    assert.equal(lane.client.screen(), "savedAnalyst");
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 1);

    const summary = judgedSummary(lane);
    assert.ok(summary?.witnesses?.before !== undefined, "judge saw page before the act");
    assert.ok(summary?.witnesses?.after !== undefined, "judge saw page after the act");
    assert.deepEqual(summary?.evidenceProjection?.missing, []);
  } finally {
    await lane.close();
  }
});

test("a judged web FluxNode run that saved the wrong job is refused by the judge's no", { timeout: 300_000 }, async () => {
  const lane = await webNodeLane({ label: "t1156-env-judged-no", world: jobBoardWorld() });
  try {
    const run = await lane.run({ spec: jobBoardSpec("job-board.judged-wrong", { judge: "auto" }), inputs: {} }, saveScript("Warehouse lead"), [NO]);
    assert.equal(lane.client.screen(), "savedWarehouse");
    assert.equal(lane.asked.filter((call) => call.taskKind === "loop_verification").length, 1);
    assert.notEqual(run.result.status, "achieved", JSON.stringify(run.result));

    const summary = judgedSummary(lane);
    assert.ok(summary?.witnesses?.before !== undefined && summary.witnesses.after !== undefined, JSON.stringify(summary?.evidenceProjection));
    const told = lane.unscriptedTail(2, "core.completion_check");
    assert.match(told, /"code":"answer_first\.judged_no"/u, told);
  } finally {
    await lane.close();
  }
});
