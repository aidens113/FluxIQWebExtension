import assert from "node:assert/strict";
import { test } from "node:test";
import { isPanelRunStart, panelRunCall, panelRunPath, panelRunStateOf, startRequestsModelRun } from "../fluxnode-run-calls.js";

test("each call the panel makes on a run is recognised, and nothing else is", () => {
  const origin = "http://127.0.0.1:3100";
  assert.deepEqual(panelRunCall("POST", `${origin}/api/fluxnode/v1/runs`), { action: "start" });
  assert.deepEqual(panelRunCall("GET", `${origin}/api/fluxnode/v1/runs/run_1`), { action: "state", runId: "run_1" });
  assert.deepEqual(panelRunCall("GET", `${origin}/api/fluxnode/v1/runs/run_1/events?after=0`), { action: "events", runId: "run_1" });
  assert.deepEqual(panelRunCall("POST", `${origin}/api/fluxnode/v1/runs/run_1/control`), { action: "control", runId: "run_1" });
  assert.deepEqual(panelRunCall("POST", `${origin}/api/fluxnode/v1/runs/run_1/stop`), { action: "stop", runId: "run_1" });
  assert.deepEqual(panelRunCall("GET", `${origin}/api/fluxnode/v1/runs/run_1/evidence`), { action: "evidence", runId: "run_1" });
  assert.equal(panelRunCall("GET", `${origin}/api/fluxnode/v1/runs`), undefined);
  assert.equal(panelRunCall("POST", `${origin}/api/programs/automation-studio/update-flow-settings`), undefined);
  assert.equal(isPanelRunStart("POST", `${origin}/api/fluxnode/v1/runs?x=1`), true);
  assert.equal(isPanelRunStart("GET", `${origin}/api/fluxnode/v1/runs`), false);
});

test("a run's paths are built under the API mount", () => {
  assert.equal(panelRunPath("run_1"), "/api/fluxnode/v1/runs/run_1");
  assert.equal(panelRunPath("run_1", "stop"), "/api/fluxnode/v1/runs/run_1/stop");
});

test("a run state reads as running, succeeded or ended otherwise", () => {
  assert.deepEqual(panelRunStateOf({ runId: "r", name: "n", state: "running" }), { runId: "r", name: "n", state: "running", ended: false, succeeded: false, message: "", progress: "[\"running\",null,null]" });
  assert.notEqual(panelRunStateOf({ runId: "r", name: "n", state: "running", cost: { usd: 0.1 } })?.progress, panelRunStateOf({ runId: "r", name: "n", state: "running", cost: { usd: 0.2 } })?.progress, "t1131 finding 16: a run that spends is a run still working");
  assert.equal(panelRunStateOf({ runId: "r", name: "n", state: "achieved", result: { status: "achieved" } })?.succeeded, true);
  const failed = panelRunStateOf({ runId: "r", name: "n", state: "failed", result: { status: "failed", message: "target missing" } });
  assert.equal(failed?.ended, true);
  assert.equal(failed?.succeeded, false);
  assert.equal(failed?.message, "target missing");
  assert.equal(panelRunStateOf({ payload: {} }), undefined);
  assert.equal(panelRunStateOf(null), undefined);
});

test("only a replay-only start is provider-free", () => {
  assert.equal(startRequestsModelRun(JSON.stringify({ flow: {}, options: { mode: "auto", budgetUsd: 0 } })), false);
  assert.equal(startRequestsModelRun(JSON.stringify({ flow: {}, options: { mode: "explore" } })), true);
  assert.equal(startRequestsModelRun(JSON.stringify({ flow: {} })), true);
  assert.equal(startRequestsModelRun("not json"), true);
  assert.equal(startRequestsModelRun(null), false);
});
