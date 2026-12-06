import assert from "node:assert/strict";
import test from "node:test";
import { labFluxNode } from "../define-node.js";
import { offlineSettingsOffReason } from "../offline-settings-on.js";
import { panelSessionFetch } from "../panel-session-fetch.js";
import { runLabFluxNodeAttempts, type LabFluxNodeSdk } from "../run-lab-fluxnode-attempts.js";

type Step = {
  path: "explored" | "replayed" | "repaired";
  calls: number;
  status?: "achieved" | "budget_out";
  flowId?: string;
  version?: number;
  digest?: string;
  settings?: Record<string, { value?: unknown; setBy: string; from?: string; applied?: { value?: unknown; why?: string } }>;
  offline?: { ran: boolean; passed: number; failed: number; notCovered: number; settings: { recordings: { value: boolean; setBy: string }; offlineEngine: { value: boolean; setBy: string } } };
};

/** A stand-in SDK client: each run follows a script and saves the Flow it names. */
function standIn(script: Step[]): { sdk: LabFluxNodeSdk; exports: number } {
  let saved = { flowId: "flow-1", flowVersion: 1, stepsDigest: "d0" };
  let index = 0;
  const state = { exports: 0 };
  const sdk = {
    exportFlow: async () => {
      state.exports++;
      return { ...saved };
    },
    run: async () => {
      const step = script[index++]!;
      saved = { flowId: step.flowId ?? saved.flowId, flowVersion: step.version ?? saved.flowVersion, stepsDigest: step.digest ?? saved.stepsDigest };
      return { runId: `run-${index}`, name: "lab.task", flowId: saved.flowId, flowPath: "p", status: step.status ?? "achieved", outputs: [{ a: 1 }], verdict: { label: "confirmed" }, path: step.path,
        cost: { calls: step.calls, tokens: 0, usd: step.calls * 0.01 }, timings: { startedAt: 1, endedAt: 2, durationMs: 1 }, ...(step.offline ? { offline: step.offline } : {}), ...(step.settings ? { settings: step.settings } : {}) };
    },
  };
  return { sdk: sdk as unknown as LabFluxNodeSdk, get exports() { return state.exports; } };
}

const node = labFluxNode({ name: "lab.task", goal: "Read the rows.", start: "http://127.0.0.1:1/", host: "127.0.0.1:1", budgetUsd: 1 });
const settingsOn = { recordings: { value: true, setBy: "default" }, offlineEngine: { value: true, setBy: "default" } };

test("the first attempt builds and each later attempt is proven to replay its predecessor's saved Flow, with its model calls counted", async () => {
  const { sdk } = standIn([{ path: "explored", calls: 7, digest: "d1", version: 2, offline: { ran: true, passed: 2, failed: 0, notCovered: 0, settings: settingsOn } }, { path: "replayed", calls: 0 }, { path: "replayed", calls: 0 }, { path: "replayed", calls: 0 }]);
  const seen: number[] = [];
  const series = await runLabFluxNodeAttempts(sdk, node, { attempts: 4, onAttempt: (attempt) => seen.push(attempt.ordinal) });
  assert.equal(series.passed, true);
  assert.deepEqual(seen, [1, 2, 3, 4]);
  assert.deepEqual(series.attempts.map((attempt) => attempt.continuation), ["not-applicable", "proven", "proven", "proven"]);
  assert.deepEqual(series.attempts.map((attempt) => attempt.modelCalls), [7, 0, 0, 0]);
  assert.equal(series.attempts[1]!.predecessor?.stepsDigest, "d1");
  assert.equal(series.attempts[0]!.offline?.passed, 2);
});

test("a later attempt that explores again, or starts from a Flow its predecessor did not save, ends the series with the reason", async () => {
  const explored = await runLabFluxNodeAttempts(standIn([{ path: "explored", calls: 5 }, { path: "explored", calls: 4 }]).sdk, node, { attempts: 4 });
  assert.equal(explored.passed, false);
  assert.equal(explored.attempts.length, 2);
  assert.equal(explored.attempts[1]!.continuation, "broken");
  assert.match(explored.failure!, /did not replay the Flow attempt 1 saved \(it explored again\)/u);
  // A Flow saved by the first attempt, then changed before the second attempt began.
  let calls = 0;
  const drifting = { exportFlow: async () => ({ flowId: "flow-1", flowVersion: calls++ < 1 ? 1 : 3, stepsDigest: "d" }), run: async () => ({ runId: "r", name: "n", flowId: "flow-1", flowPath: "p", status: "achieved", outputs: [], verdict: { label: "confirmed" }, path: "replayed", cost: { calls: 0, tokens: 0, usd: 0 }, timings: { startedAt: 1, endedAt: 2, durationMs: 1 } }) } as unknown as LabFluxNodeSdk;
  const drifted = await runLabFluxNodeAttempts(drifting, node, { attempts: 3 });
  assert.equal(drifted.passed, false);
  assert.match(drifted.failure!, /did not start from the Flow attempt 1 saved/u);
});

test("a run that does not achieve its result, or that reports recordings or the offline engine off, fails the series", async () => {
  const budget = await runLabFluxNodeAttempts(standIn([{ path: "explored", calls: 3, status: "budget_out" }]).sdk, node, { attempts: 4 });
  assert.equal(budget.passed, false);
  assert.match(budget.failure!, /ended budget_out, not achieved/u);
  // Primary path: result.settings (E4/E9) refuses any layer turning either off, naming layer and source.
  for (const layer of ["default", "server", "workspace", "project", "client", "fluxnode", "run"] as const) {
    const reason = offlineSettingsOffReason({
      settings: {
        recordings: { value: false, setBy: layer, ...(layer === "server" ? { from: "fluxiq.settings.json" } : {}) },
        offlineEngine: { value: true, setBy: "default" },
      },
    });
    assert.match(reason ?? "", new RegExp(`recordings were off \\(set by ${layer}${layer === "server" ? ": fluxiq\\.settings\\.json" : ""}\\)`, "u"));
  }
  const fromResultSettings = await runLabFluxNodeAttempts(
    standIn([{ path: "explored", calls: 3, settings: { recordings: { value: true, setBy: "default" }, offlineEngine: { value: false, setBy: "workspace" } } }]).sdk,
    node,
    { attempts: 2 },
  );
  assert.equal(fromResultSettings.passed, false);
  assert.match(fromResultSettings.failure!, /the offline engine was off \(set by workspace\)/u);
  // result.settings wins over result.offline.settings when both are present.
  assert.equal(offlineSettingsOffReason({ settings: settingsOn, offline: { settings: { recordings: { value: false, setBy: "server" }, offlineEngine: { value: true, setBy: "default" } } } }), null);
  assert.match(offlineSettingsOffReason({ settings: { recordings: { value: false, setBy: "project", from: "flow:f1" }, offlineEngine: { value: true, setBy: "default" } }, offline: { settings: settingsOn } }) ?? "", /set by project: flow:f1/u);
  // applied.value overrides raw value when present.
  assert.match(offlineSettingsOffReason({ settings: { recordings: { value: true, setBy: "default", applied: { value: false, why: "forced off" } }, offlineEngine: { value: true, setBy: "default" } } }) ?? "", /recordings were off/u);
  // Fallback path: older fixtures without result.settings still check result.offline.settings.
  const off = { ran: false, passed: 0, failed: 0, notCovered: 0, settings: { recordings: { value: true, setBy: "default" }, offlineEngine: { value: false, setBy: "fluxnode" } } };
  const refused = await runLabFluxNodeAttempts(standIn([{ path: "explored", calls: 3, offline: off }]).sdk, node, { attempts: 2 });
  assert.equal(refused.passed, false);
  assert.match(refused.failure!, /the offline engine was off \(set by fluxnode\)/u);
  assert.equal(offlineSettingsOffReason({ settings: settingsOn }), null);
  assert.equal(offlineSettingsOffReason({ offline: { settings: settingsOn } }), null);
  assert.equal(offlineSettingsOffReason({}), null);
});

test("the Lab's node asks for no option that turns recordings or the offline engine off, and the panel-session fetch adds the cookie and origin", async () => {
  assert.equal("recordings" in (node.spec.options ?? {}), false);
  assert.equal("offlineEngine" in (node.spec.options ?? {}), false);
  assert.equal(node.spec.runtime, "web-automation");
  let sent: Headers | undefined;
  const recording = (async (_input: unknown, init?: RequestInit) => {
    sent = new Headers(init?.headers);
    return new Response("{}");
  }) as typeof fetch;
  const wrapped = panelSessionFetch("http://127.0.0.1:3000", "fluxiq_session=abc", recording);
  await wrapped("http://127.0.0.1:3000/api/fluxnode/v1/runs", { headers: { "content-type": "application/json" } });
  assert.equal(sent?.get("cookie"), "fluxiq_session=abc");
  assert.equal(sent?.get("origin"), "http://127.0.0.1:3000");
  assert.equal(sent?.get("content-type"), "application/json");
});
