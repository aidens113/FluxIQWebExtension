import assert from "node:assert/strict";
import test from "node:test";

import { AUTOMATION_PANEL_MESSAGES, type PanelRelayResponse } from "../../../shared/protocol";
import { handleAutomationRelay, type AutomationRelayDeps } from "../automation-relay";

type Call = { endpoint: string; payload: Record<string, unknown>; programId: string | undefined };

function harness(answers: Record<string, PanelRelayResponse> = {}, overrides: Partial<AutomationRelayDeps> = {}) {
  const calls: Call[] = [];
  const removed: string[] = [];
  const deps: AutomationRelayDeps = {
    isControlPage: () => true,
    call: async (endpoint, payload, programId) => {
      calls.push({ endpoint, payload, programId });
      return answers[endpoint] ?? { ok: true, payload: {} };
    },
    projectId: () => "project-1",
    lastStoppedRecordingId: () => "recording-9",
    removeRecordedStep: async (activityId) => {
      removed.push(activityId);
      return { ok: true, payload: { removedFrom: "queue", removedCount: 1 } };
    },
    ...overrides
  };
  const send = async (message: Record<string, unknown>) => {
    const result = await handleAutomationRelay(message as never, {} as chrome.runtime.MessageSender, deps);
    assert.equal(result.handled, true);
    return (result as { response: PanelRelayResponse }).response;
  };
  return { calls, removed, send, deps };
}

test("messages that are not Automation panel's are left for the next handler", async () => {
  const h = harness();
  assert.deepEqual(await handleAutomationRelay({ type: "fluxiq.getStatus" }, {} as chrome.runtime.MessageSender, h.deps), { handled: false });
});

test("only the side panel or the popup may ask, and nothing reaches Core otherwise", async () => {
  const h = harness({}, { isControlPage: () => false });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.runAutomation, flowId: "flow-1" });
  assert.deepEqual(reply, { ok: false, code: "forbidden", error: "Only the FluxIQ panel can do that." });
  assert.equal(h.calls.length, 0);
});

test("the automations list reads Flows, then every Flow's newest run in one read, and joins nothing itself", async () => {
  const h = harness({
    "list-flow-summaries": { ok: true, payload: { flows: [{ flowId: "flow-1" }] } },
    "list-flow-runs": { ok: true, payload: { runs: [{ runId: "run-1", flowId: "flow-1" }], page: { total: 1 } } }
  });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations });
  assert.deepEqual(reply, { ok: true, payload: { flows: [{ flowId: "flow-1" }], runs: [{ runId: "run-1", flowId: "flow-1" }] } });
  assert.deepEqual(h.calls.map((call) => [call.endpoint, call.payload]), [
    ["list-flow-summaries", { projectId: "project-1" }],
    ["list-flow-runs", { projectId: "project-1", onePerFlow: true, sort: "updated", direction: "desc", limit: 100, offset: 0 }]
  ]);
});

/**
 * A project whose runs, newest first, are `runs`, answered as Core answers `list-flow-runs`: with `onePerFlow`, the
 * first run of each Flow and a total of Flows that ran; without it, every run. Pages hold at most 100, as Core's do.
 */
function projectRuns(flows: string[], runs: Array<{ runId: string; flowId: string }>, refuseAtOffset?: number) {
  const asked: Array<Record<string, unknown>> = [];
  const h = harness({}, { call: async (endpoint, payload) => {
    if (endpoint === "list-flow-summaries") return { ok: true, payload: { flows: flows.map((flowId) => ({ flowId })) } };
    asked.push(payload);
    if (payload.offset === refuseAtOffset) return { ok: false, code: "failed", error: "No." };
    const seen = new Set<string>();
    const listed = payload.onePerFlow === true ? runs.filter((run) => !seen.has(run.flowId) && Boolean(seen.add(run.flowId))) : runs;
    const offset = Number(payload.offset ?? 0);
    return { ok: true, payload: { runs: listed.slice(offset, offset + Math.min(Number(payload.limit), 100)), page: { total: listed.length } } };
  } });
  return { ...h, asked };
}

test("t1131 finding 23: a Flow far behind the newest, and one that never ran, cost no read of their own", async () => {
  const runs = [...Array.from({ length: 5_000 }, (_unused, index) => ({ runId: `busy-${index}`, flowId: "busy" })), { runId: "old-1", flowId: "quiet" }, { runId: "old-0", flowId: "quiet" }];
  const h = projectRuns(["busy", "quiet", "never"], runs);
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations });
  assert.deepEqual((reply as { payload: { runs: unknown } }).payload.runs, [{ runId: "busy-0", flowId: "busy" }, { runId: "old-1", flowId: "quiet" }]);
  assert.deepEqual(h.asked, [{ projectId: "project-1", onePerFlow: true, sort: "updated", direction: "desc", limit: 100, offset: 0 }]);
});

test("B-12: a project of several hundred Flows reads their newest runs a page at a time, never a call for each Flow", async () => {
  const flows = Array.from({ length: 350 }, (_unused, index) => `flow-${index}`);
  // Every Flow ran three times; the list wants the newest of each.
  const runs = [0, 1, 2].flatMap((age) => flows.map((flowId) => ({ runId: `${flowId}-run-${age}`, flowId })));
  const h = projectRuns(flows, runs);
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations });
  assert.deepEqual((reply as { payload: { runs: unknown } }).payload.runs, flows.map((flowId) => ({ runId: `${flowId}-run-0`, flowId })));
  assert.deepEqual(h.asked.map((payload) => payload.offset), [0, 100, 200, 300]);
  assert.ok(h.asked.every((payload) => payload.onePerFlow === true && payload.flowId === undefined));
});

test("a project with no Flows reads no runs", async () => {
  const none = projectRuns([], []);
  assert.deepEqual(await none.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations }), { ok: true, payload: { flows: [], runs: [] } });
  assert.deepEqual(none.asked, []);
});

test("a project whose Flows never ran reads one empty answer", async () => {
  const h = projectRuns(["never-1", "never-2"], []);
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations }), { ok: true, payload: { flows: [{ flowId: "never-1" }, { flowId: "never-2" }], runs: [] } });
  assert.equal(h.asked.length, 1);
});

test("newest runs that cannot be read fail the list rather than showing Flows as never run", async () => {
  const flows = Array.from({ length: 150 }, (_unused, index) => `flow-${index}`);
  const h = projectRuns(flows, flows.map((flowId) => ({ runId: `${flowId}-run`, flowId })), 100);
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations }), { ok: false, code: "failed", error: "No." });
});

const FROM_THE_CHAT = "Ask for it in the chat and FluxIQ runs it there, where you can follow it.";

test("a run from the list calls no Core endpoint: it says to ask in the chat, where the FluxNode run is followed", async () => {
  const h = harness();
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.runAutomation, flowId: "flow-1", flow: { nodes: [] }, runIntent: "build_and_adapt", inputs: { password: "x" } });
  assert.deepEqual(reply, { ok: false, code: "failed", error: FROM_THE_CHAT });
  assert.equal(h.calls.length, 0);
});

test("a test of a generated Flow stays retired and calls nothing", async () => {
  const h = harness();
  assert.equal((await h.send({ type: AUTOMATION_PANEL_MESSAGES.testGeneratedAutomation, flowId: "flow-2", proposalId: "p" })).ok, false);
  assert.equal(h.calls.length, 0);
});

test("the starting humanness is one get-my-preferences with an empty body on identity-access, answered as a number or null", async () => {
  const h = harness({ "get-my-preferences": { ok: true, payload: { startingHumanness: 40, userId: "other" } } });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.startingHumanness }), { ok: true, payload: { startingHumanness: 40 } });
  assert.deepEqual(h.calls.map((call) => [call.endpoint, call.payload, call.programId]), [["get-my-preferences", {}, "identity-access"]]);
  const none = harness({ "get-my-preferences": { ok: true, payload: { startingHumanness: null } } });
  assert.deepEqual(await none.send({ type: AUTOMATION_PANEL_MESSAGES.startingHumanness }), { ok: true, payload: { startingHumanness: null } });
  const refused: PanelRelayResponse = { ok: false, code: "refused", httpStatus: 403, error: "No." };
  assert.deepEqual(await harness({ "get-my-preferences": refused }).send({ type: AUTOMATION_PANEL_MESSAGES.startingHumanness }), refused);
});

test("a run's detail reads compact, then the adaptations of the run's Flow", async () => {
  const h = harness({
    "get-flow-run-detail": { ok: true, payload: { runDetail: { runId: "run-1", summary: { flowId: "flow-7" } } } },
    "list-flow-adaptations": { ok: true, payload: { adaptations: [{ adaptationId: "a1" }] } }
  });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.runDetail, runId: "run-1" });
  assert.deepEqual(reply, { ok: true, payload: { runDetail: { runId: "run-1", summary: { flowId: "flow-7" } }, adaptations: [{ adaptationId: "a1" }] } });
  assert.deepEqual(h.calls.map((call) => [call.endpoint, call.payload]), [
    ["get-flow-run-detail", { projectId: "project-1", runId: "run-1", compact: true }],
    ["list-flow-adaptations", { projectId: "project-1", flowId: "flow-7" }]
  ]);
});

test("an export names its run, dataset and format", async () => {
  const h = harness();
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.exportDataset, runId: "run-1", datasetId: "d1", format: "csv" });
  assert.deepEqual(h.calls[0]?.payload, { projectId: "project-1", runId: "run-1", datasetId: "d1", format: "csv" });
  assert.equal((await h.send({ type: AUTOMATION_PANEL_MESSAGES.exportDataset, runId: "run-1", datasetId: "d1" })).ok, false);
});

test("model readiness carries only safe configuration and availability metadata", async () => {
  const h = harness({
    snapshot: { ok: true, payload: { keys: [
      { id: "secret:1", name: "Mine", kind: "llm", provider: "anthropic", enabled: true, availability: { state: "available", ciphertext: "private-ciphertext", value: "private-value" }, unlocked: false, lockedBecause: "signed_out" },
      ...["legacy_recovery_required", "host_protection_unavailable", "ciphertext_invalid"].map((code) => ({ kind: "llm", enabled: true, availability: { state: "unavailable", code, credential: "private-credential" } })),
      { kind: "llm", enabled: true, unlocked: false, lockedBecause: "signed_out" },
      { kind: "llm", enabled: true, unlocked: true },
      { kind: "llm", enabled: true, unlocked: "no" }
    ], unlockTicket: "private-ticket", lockedClients: [{ holderId: "private-holder" }] } }
  });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness });
  assert.deepEqual(reply, { ok: true, payload: { keys: [
    { kind: "llm", provider: "anthropic", enabled: true, availability: { state: "available" } },
    ...["legacy_recovery_required", "host_protection_unavailable", "ciphertext_invalid"].map((code) => ({ kind: "llm", enabled: true, availability: { state: "unavailable", code } })),
    { kind: "llm", enabled: true, unlocked: false },
    { kind: "llm", enabled: true },
    { kind: "llm", enabled: true }
  ] } });
  assert.doesNotMatch(JSON.stringify(reply), /private-|lockedBecause|unlockTicket|lockedClients/u);
});

test("malformed explicit availability remains unknown through the relay", async () => {
  for (const availability of [null, "available", {}, { state: "available", code: "unexpected" }, { state: "unavailable", code: "future_code" }]) {
    const h = harness({ snapshot: { ok: true, payload: { keys: [{ kind: "llm", enabled: true, availability, unlocked: false }] } } });
    assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), { ok: true, payload: { keys: [{ kind: "llm", enabled: true, availability: null }] } });
  }
});

test("readiness forwards Core's model-access state without the key id", async () => {
  const modelAccess = {
    status: "provider_refused",
    message: "Anthropic (Claude) refused the saved model key.",
    key: { id: "secret:private-id", name: "admin", provider: "anthropic", model: "claude-sonnet-4-5" },
    lastCall: { outcome: "provider_refused", atMs: 1_700_000_000_000 }
  };
  const h = harness({ snapshot: { ok: true, payload: { keys: [{ kind: "llm", enabled: true }], modelAccess } } });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness });
  assert.deepEqual(reply, { ok: true, payload: {
    keys: [{ kind: "llm", enabled: true }],
    modelAccess: { ...modelAccess, key: { name: "admin", provider: "anthropic", model: "claude-sonnet-4-5" } }
  } });
  assert.doesNotMatch(JSON.stringify(reply), /private-id/u);
});

test("a malformed model-access state is dropped by the relay", async () => {
  for (const modelAccess of [null, "ready", {}, { status: "future_status", message: "x", key: null, lastCall: null }]) {
    const h = harness({ snapshot: { ok: true, payload: { keys: [{ kind: "llm", enabled: true }], modelAccess } } });
    assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), { ok: true, payload: { keys: [{ kind: "llm", enabled: true }] } }, JSON.stringify(modelAccess));
  }
});

test("an explicitly invalid provider cannot become the legacy default provider", async () => {
  for (const provider of [null, "", " ", 42, {}]) {
    const h = harness({ snapshot: { ok: true, payload: { keys: [{ kind: "llm", enabled: true, provider }] } } });
    assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), { ok: true, payload: { keys: [{ kind: "llm", enabled: true, provider: "" }] } });
  }
});

test("readiness preserves only the boolean ownership marker for admin-visible keys", async () => {
  const h = harness({ snapshot: { ok: true, payload: { keys: [
    { kind: "llm", enabled: true, heldByYou: false, availability: { state: "available" } },
    { kind: "llm", enabled: true, heldByYou: true },
    { kind: "llm", enabled: true, heldByYou: "not-boolean" }
  ] } } });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), { ok: true, payload: { keys: [
    { kind: "llm", enabled: true, heldByYou: false, availability: { state: "available" } },
    { kind: "llm", enabled: true, heldByYou: true },
    { kind: "llm", enabled: true }
  ] } });
});

test("model readiness keeps authorization and transport failures as failures", async () => {
  const refused = { ok: false, code: "forbidden", error: "Current browser approval is required." } as const;
  const h = harness({ snapshot: refused });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), refused);
  assert.deepEqual(h.calls, [{ endpoint: "snapshot", payload: {}, programId: "secret-keys" }]);
});

test("a task's attempts are read by conversation or by attempt, naming exactly one, and nothing else reaches Core", async () => {
  const listed = { ok: true, payload: { outcomes: [{ attempt: { attemptId: "a1" } }] } } as const;
  const h = harness({ "list-conversation-task-attempts": listed, "get-task-attempt": { ok: true, payload: { outcome: { attempt: { attemptId: "a1" } } } } });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, projectId: "project-7", conversationId: "c1", flow: { nodes: [] } }), listed);
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, attemptId: "a1", inputs: { password: "x" } });
  assert.deepEqual(h.calls.map((call) => [call.endpoint, call.payload]), [
    ["list-conversation-task-attempts", { projectId: "project-7", conversationId: "c1" }],
    ["get-task-attempt", { projectId: "project-1", attemptId: "a1" }]
  ]);
  for (const asked of [{}, { conversationId: "c1", attemptId: "a1" }]) {
    assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.taskOutcomes, ...asked }), { ok: false, code: "invalid_request", error: "That request must name one conversation or one attempt." });
  }
  assert.equal(h.calls.length, 2);
});

test("tasks are listed, renamed and forgotten with exactly the fields each needs, and a stray field never reaches Core", async () => {
  const h = harness({ "list-project-tasks": { ok: true, payload: { tasks: [], nextCursor: null } }, "rename-task": { ok: true, payload: { taskId: "t1", title: "Loans" } }, "remove-task": { ok: true, payload: { taskId: "t1", removed: true } }, "list-flow-subflows": { ok: true, payload: { subflows: [] } } });
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.listTasks, projectId: "project-7", limit: 20, cursor: "20", flow: { nodes: [] } });
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.renameTask, taskId: "t1", title: " Loans ", flowId: "f1" });
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.removeTask, taskId: "t1", title: "x", flowId: "f1" });
  assert.deepEqual(h.calls.map((call) => [call.endpoint, call.payload]), [
    ["list-project-tasks", { projectId: "project-7", limit: 20, cursor: "20" }],
    ["rename-task", { projectId: "project-1", taskId: "t1", title: "Loans" }],
    ["remove-task", { projectId: "project-1", taskId: "t1" }]
  ]);
  await h.send({ type: AUTOMATION_PANEL_MESSAGES.listFlowSubflows, flowId: "f1", role: "utility", status: "archived" });
  assert.deepEqual([h.calls.at(-1)?.endpoint, h.calls.at(-1)?.payload], ["list-flow-subflows", { projectId: "project-1", flowId: "f1", role: "primary", status: "active", limit: 3, offset: 0 }]);
  h.calls.pop();
  for (const asked of [{ type: AUTOMATION_PANEL_MESSAGES.renameTask, title: "x" }, { type: AUTOMATION_PANEL_MESSAGES.renameTask, taskId: "t1" }, { type: AUTOMATION_PANEL_MESSAGES.removeTask }]) {
    assert.equal((await h.send(asked)).ok, false);
  }
  assert.equal(h.calls.length, 3);
});

test("model readiness asks the secret-keys program and keeps only kind, provider and enabled", async () => {
  const h = harness({
    snapshot: { ok: true, payload: { keys: [{ id: "secret:1", name: "My OpenAI key", kind: "llm-api-key", provider: "openai", enabled: true, metadata: { hint: "sk-...1234" } }, { kind: "llm-api-key", enabled: "yes" }] } }
  });
  const reply = await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness });
  assert.deepEqual(reply, { ok: true, payload: { keys: [{ kind: "llm-api-key", provider: "openai", enabled: true }, { kind: "llm-api-key", enabled: false }] } });
  assert.deepEqual(h.calls, [{ endpoint: "snapshot", payload: {}, programId: "secret-keys" }]);
});

// A snapshot with no key list cannot say whether a key exists: passing it on
// as an empty list made the chat claim "FluxIQ needs a model key" on evidence
// that could not tell. It goes on with no list, which the chat reads as unknown.
test("model readiness passes no key list on when Core's snapshot named none", async () => {
  for (const payload of [{}, { keys: "unreadable" }, null]) {
    const h = harness({ snapshot: { ok: true, payload } });
    assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.modelReadiness }), { ok: true, payload: {} }, JSON.stringify(payload));
  }
});

test("recording-only generation, test and approval are retired without a Core call", async () => {
  const h = harness();
  for (const type of [AUTOMATION_PANEL_MESSAGES.generateFromRecording, AUTOMATION_PANEL_MESSAGES.testGeneratedAutomation, AUTOMATION_PANEL_MESSAGES.saveGeneratedAutomation]) {
    const result = await h.send({ type, flowId: "flow.one", proposalId: "proposal.one" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.error, /Author task instructions/);
  }
  assert.equal(h.calls.length, 0);
});

test("a step is removed by the activity id the log showed, and without a project nothing else runs", async () => {
  const h = harness({}, { projectId: () => undefined });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.removeRecordingStep, entryId: "dom.click.1.x" }), { ok: true, payload: { removedFrom: "queue", removedCount: 1 } });
  assert.deepEqual(h.removed, ["dom.click.1.x"]);
  assert.equal((await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations })).ok, false);
  assert.equal(h.calls.length, 0);
});

test("a Core failure is passed through unchanged", async () => {
  const refused: PanelRelayResponse = { ok: false, code: "refused", httpStatus: 403, error: "Not on the allowlist." };
  const h = harness({ "list-flow-summaries": refused });
  assert.deepEqual(await h.send({ type: AUTOMATION_PANEL_MESSAGES.listAutomations }), refused);
});
