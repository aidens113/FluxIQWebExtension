import assert from "node:assert/strict";
import test from "node:test";
import { parseRealSiteTask } from "../../../real-site-task/index.js";
import { renderRealSiteReview } from "../real-site-review.js";

const task = parseRealSiteTask(JSON.stringify({ taskId: "a-task", instruction: "Find things.", startUrl: "https://example.com/", expect: ["Things are listed."], readOnly: true }));

test("the review names the instruction, what to check, each attempt, the proof and the step files", () => {
  const review = renderRealSiteReview({
    task, verdict: "needs_review", runId: "run-x-1", notes: ["Attempt 3 did not run: x."],
    continuations: [{ fromAttempt: 1, toAttempt: 2, held: true, refused: [] }],
    attempts: [
      { ordinal: 1, status: "achieved", path: "explore", flowId: "flow-1", modelCalls: 12, interpretationCalls: 1, judgeCalls: 1, usd: 0.1234, ms: 61_500, folder: "attempt-1", steps: [{ step: "0001-chat", files: ["../../x/steps/0001-chat/request.json"] }], shown: { attemptId: "a", kind: "rows", headline: "Found 1", columns: ["Title", "Level"], rows: [["A | B", "31"]], siteTitle: null, siteLines: [], note: null, text: null, visible: true } },
      { ordinal: 2, status: "achieved", path: "use", flowId: "flow-1", modelCalls: 0, interpretationCalls: 1, judgeCalls: 0, usd: 0, ms: 9000, folder: "attempt-2", steps: [], shown: null },
    ],
  });
  for (const part of ["# Review: a-task", "`needs_review`", "> Find things.", "- Things are listed.", "Attempt 3 did not run", "| 1 | achieved | explore | flow-1 | 12 (chat reading 1, judge 1) | $0.1234 | 61.5 s |", "Attempt 2 from attempt 1: held", "| A \| B | 31 |", "[request.json](../../x/steps/0001-chat/request.json)", "The panel drew no answer turn", "No step was logged"]) assert.ok(review.includes(part), part);
});
