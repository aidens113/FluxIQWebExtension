// The host runtime's state diff names where the step's control sat and the
// items of the lists both pages show (t609), the keys FluxIQ Core ties a
// trial's act to its own item by (t598) -- and its snapshots' summaries, which
// a recovery model is shown, carry neither. The site is a recipe box: saved
// recipes in a list, and a recipe card whose Save adds one.

import assert from "node:assert/strict";
import test from "node:test";
import { captured } from "./host/captured";
import { IN_RUN } from "./host/in-run";
import type { OutputDispatchResult } from "fluxiq";
import type { JsonObject } from "fluxiq/core";
import { automationStudioActionPermissionDenied, runAutomationStudioGraph, type AutomationStudioFlowDocument } from "fluxiq/automation";
import { webAutomationOutputNodeId } from "../../output-nodes";
import { createWebAutomationLlmEvidenceRuntime } from "../llm-evidence";
import { createWebAutomationHostRuntime, type WebAutomationHostRuntimeGateway } from "../host-runtime";

const CLICK_NODE_ID = webAutomationOutputNodeId("web.dom.click");
const ORIGIN = 1_760_000_000_000.5;

/** The recipe box page with the saved recipes `saved`, each line named by its words, beside one recipe card. */
function box(saved: string[], url = "https://recipes.test/box", timeOrigin = ORIGIN): JsonObject {
  const elements: JsonObject[] = [
    { tagName: "main", selector: "main" },
    { tagName: "article", selector: "#card", parent: 0, context: { record: { keyAttribute: "data-recipe-id", key: "rye-loaf" } } },
    { tagName: "button", selector: "#card > button", name: "Save", parent: 1, context: { record: { keyAttribute: "data-recipe-id", key: "rye-loaf" } } },
    { tagName: "ul", selector: "#saved", parent: 0, attributes: { class: "saved" } }
  ];
  saved.forEach((words, index) => {
    const record = { text: words };
    elements.push({ tagName: "li", selector: `#saved > li:nth-of-type(${index + 1})`, parent: 3, text: words, context: { record } });
  });
  const snapshot = { url, title: "Recipe box", interactiveElements: elements, evidence: { navigation: { url, origin: "https://recipes.test", path: "/box", historyLength: 1, visibility: "visible", timeOrigin } } };
  return { ok: true, status: "succeeded", payload: { status: "succeeded", result: { snapshot } } };
}

function seam(pages: JsonObject[]): WebAutomationHostRuntimeGateway {
  let read = 0;
  return { dispatch: async (request) => ({ outputId: request.outputId, ...pages[read++] }) as OutputDispatchResult<JsonObject> };
}

const node = { id: "save", definitionId: CLICK_NODE_ID, parameterValues: { selector: "#card > button" } };
const capture = (point: "before_action" | "after_action", attemptId = "save.attempt.1") => ({ ...IN_RUN, node, attemptId, inputs: {}, point } as const);

test("a step's diff names its control's spot and the line it added, and no summary carries either", async () => {
  const boundary = createWebAutomationHostRuntime(seam([box(["Oat porridge", "Pea soup"]), box(["Oat porridge", "Pea soup", "Rye loaf"])]));
  const before = await captured(boundary, capture("before_action"));
  const after = await captured(boundary, capture("after_action"));
  const diff = await boundary.inspectStateDiff!({ ...IN_RUN, before, after, node, attemptId: "save.attempt.1" });

  const spot = diff.spot as { item?: string };
  assert.match(String(spot.item), /^i:[0-9a-f]{32}$/u);
  const items = diff.items as { before: string[]; after: string[] };
  const made = items.after.filter((item) => !items.before.includes(item));
  assert.equal(made.length, 1);
  assert.notEqual(made[0], spot.item);
  // The view and every line diff as before.
  assert.equal(diff.documentChanged, false);
  assert.equal(diff.addedCount, 1);
  for (const ref of [before, after]) assert.doesNotMatch(JSON.stringify(ref.summary), /i:[0-9a-f]{32}|#saved|nth-of-type/u);
  assert.doesNotMatch(JSON.stringify(diff), /#saved|nth-of-type|data-recipe-id/u);
});

test("every step of a long run through Core's own executor has its spot and its lists, and its place to come back to", async () => {
  const points: unknown[] = [];
  let scope = { runId: "", invocationId: "" };
  let acts = 0;
  let place: unknown;
  const boundary = createWebAutomationHostRuntime({ dispatch: async (request) => {
    points.push(request.metadata.point);
    return { outputId: request.outputId, ...box(["Oat porridge", "Pea soup"]) } as OutputDispatchResult<JsonObject>;
  } });
  const nodes = Array.from({ length: 80 }, (_unused, index) => ({ id: `save-${index}`, definitionId: "builtin.policy.action", parameterValues: { outputId: "web.dom.click", parameters: { selector: "#card > button" }, selector: "#card > button" } }));
  const edges = nodes.slice(1).map((next, index) => ({ id: `edge-${index}`, sourceNodeId: nodes[index]!.id, sourcePortId: "success", targetNodeId: next.id, targetPortId: "in" }));
  const flow: AutomationStudioFlowDocument = { schemaVersion: "0.1", flowId: "flow.long", ownerKind: "routine", ownerId: "routine.test", name: "Long run", createdAt: 1, updatedAt: 1, nodes, edges };
  const trace = await runAutomationStudioGraph(
    flow,
    {
      delay: async () => undefined,
      hostRuntime: { ...boundary, captureStateSnapshot: (input) => {
        scope = { runId: input.runId, invocationId: input.invocationId };
        return boundary.captureStateSnapshot!(input);
      } },
      effectDispatcher: async () => {
        acts += 1;
        // The last step, while the run is on: where the first one ran is still known.
        if (acts === 80) place = await boundary.returnToSourcePlace!({ ...scope, node: nodes[79]!, source: nodes[0]!, sourceAttempt: { attemptId: "save-0.attempt.1", outputs: {}, startedAt: 0 } });
        return { status: "success", route: "success", outputs: { ok: true } };
      }
    }
  );
  assert.equal(trace.attempts.length, 80);
  assert.equal(trace.attempts[0]!.attemptId, "save-0.attempt.1");
  for (const attempt of trace.attempts) {
    const diff = attempt.stateRefs?.stateDiff;
    assert.match(String((diff?.spot as { item?: string } | undefined)?.item), /^i:/u, attempt.attemptId);
    assert.equal((diff?.items as { before: string[] } | undefined)?.before.length, 3, attempt.attemptId);
  }
  assert.equal(place, "same_place");
  assert.equal(points.filter((point) => point === "reacquire").length, 1, "it knew where the first step ran, and looked whether the page is there");
  // The run has ended, and with it all that was kept for it.
  assert.equal(await boundary.returnToSourcePlace!({ ...scope, node: nodes[79]!, source: nodes[0]!, sourceAttempt: { attemptId: "save-0.attempt.1", outputs: {}, startedAt: 0 } }), "same_place");
  assert.equal(points.filter((point) => point === "reacquire").length, 1, "nothing is known of a run that has ended");
});

test("t1131 finding 21: two runs of one Flow at the same time each have their own places, whichever ends first", async () => {
  const boundary = createWebAutomationHostRuntime({ dispatch: async (request) => ({ outputId: request.outputId, ...box(["Oat porridge", "Pea soup"]) }) as OutputDispatchResult<JsonObject> });
  const nodes = Array.from({ length: 12 }, (_unused, index) => ({ id: `save-${index}`, definitionId: "builtin.policy.action", parameterValues: { outputId: "web.dom.click", parameters: { selector: "#card > button" }, selector: "#card > button" } }));
  const edges = nodes.slice(1).map((next, index) => ({ id: `edge-${index}`, sourceNodeId: nodes[index]!.id, sourcePortId: "success", targetNodeId: next.id, targetPortId: "in" }));
  const flow: AutomationStudioFlowDocument = { schemaVersion: "0.1", flowId: "flow.twice", ownerKind: "routine", ownerId: "routine.test", name: "Twice", createdAt: 1, updatedAt: 1, nodes, edges };
  const run = async (wait: number, steps: number) => await runAutomationStudioGraph(flow, {
    delay: async () => undefined, hostRuntime: boundary, ...(steps < nodes.length ? { stopAfterNodeId: nodes[steps - 1]!.id } : {}),
    effectDispatcher: async () => {
      await new Promise((resolve) => setTimeout(resolve, wait));
      return { status: "success", route: "success", outputs: { ok: true } };
    }
  });
  const traces = await Promise.all([run(3, 12), run(1, 3), run(2, 12)]);
  assert.deepEqual(traces.map(({ attempts }) => attempts.length), [12, 3, 12]);
  for (const attempt of traces.flatMap(({ attempts }) => attempts)) {
    assert.match(String((attempt.stateRefs?.stateDiff?.spot as { item?: string } | undefined)?.item), /^i:/u, attempt.attemptId);
    assert.equal((attempt.stateRefs?.stateDiff?.items as { before: string[] } | undefined)?.before.length, 3, attempt.attemptId);
  }
});

test("a step that ran many others inside it is still diffed from the page it began on", async () => {
  const inner = Array.from({ length: 40 }, () => box(["Oat porridge", "Pea soup"]));
  const boundary = createWebAutomationHostRuntime(seam([box(["Oat porridge", "Pea soup"]), ...inner, box(["Oat porridge", "Pea soup", "Rye loaf"])]));
  const began = await captured(boundary, capture("before_action", "outer.attempt.1"));
  const inside = { ...IN_RUN, invocationId: "invocation-2" };
  for (let index = 1; index <= 20; index += 1) {
    const before = await captured(boundary, { ...capture("before_action", `inner.attempt.${index}`), ...inside });
    const after = await captured(boundary, { ...capture("after_action", `inner.attempt.${index}`), ...inside });
    await boundary.inspectStateDiff!({ ...inside, before, after, node, attemptId: `inner.attempt.${index}` });
  }
  const ended = await captured(boundary, capture("after_action", "outer.attempt.1"));
  const diff = await boundary.inspectStateDiff!({ ...IN_RUN, before: began, after: ended, node, attemptId: "outer.attempt.1" });
  assert.match(String((diff.spot as { item?: string }).item), /^i:/u);
  const items = diff.items as { before: string[]; after: string[] };
  assert.equal(items.after.filter((item) => !items.before.includes(item)).length, 1);
});

test("t1131 finding 2: two captures of one page in two documents state the same digest, and a changed page another", async () => {
  const boundary = createWebAutomationHostRuntime(seam([box(["Oat porridge"]), box(["Oat porridge"], undefined, ORIGIN + 5_000), box(["Oat porridge", "Pea soup"])]));
  const first = await captured(boundary, capture("before_action"));
  const reloaded = await captured(boundary, capture("after_action"));
  const changed = await captured(boundary, capture("after_action", "save.attempt.2"));
  assert.ok(first.stateDigest);
  assert.notDeepEqual(first.summary, reloaded.summary, "the summary carries the document's own time");
  assert.equal(reloaded.stateDigest, first.stateDigest);
  assert.notEqual(changed.stateDigest, first.stateDigest);
});

test("t1131 finding 21: another run's step beginning never lets go of the page this run's step ended on", async () => {
  const boundary = createWebAutomationHostRuntime(seam(Array.from({ length: 4 }, () => box(["Oat porridge", "Pea soup"]))));
  const before = await captured(boundary, capture("before_action"));
  const ended = await captured(boundary, capture("after_action"));
  await boundary.inspectStateDiff!({ ...IN_RUN, before, after: ended, node, attemptId: "save.attempt.1" });
  await captured(boundary, { ...capture("before_action", "save.attempt.1"), runId: "run.2" });
  boundary.runEnded!({ runId: "run.2" });
  const started = await captured(boundary, { ...capture("before_action", "save.attempt.2"), previousStateRef: ended });
  assert.equal(started, ended, "the next step of the same run starts on the page it ended on, places and all");
});

test("a page is read again rather than offered with no places once another attempt of its run has begun", async () => {
  const boundary = createWebAutomationHostRuntime(seam(Array.from({ length: 4 }, () => box(["Oat porridge", "Pea soup"]))));
  const before = await captured(boundary, capture("before_action"));
  const ended = await captured(boundary, capture("after_action"));
  await boundary.inspectStateDiff!({ ...IN_RUN, before, after: ended, node, attemptId: "save.attempt.1" });
  await captured(boundary, { ...capture("before_action", "other.attempt.1"), invocationId: "invocation-2" });
  const started = await captured(boundary, { ...capture("before_action", "save.attempt.2"), previousStateRef: ended });
  assert.notEqual(started, ended, "the next step never starts on a page with no places");
});

test("the page the previous step ended on keeps its places, a move to another document names no items, and an unknown ref names neither key", async () => {
  const boundary = createWebAutomationHostRuntime(seam([box(["Oat porridge"]), box(["Oat porridge", "Pea soup"]), box(["Oat porridge"], "https://recipes.test/recipes/rye-loaf", ORIGIN + 9)]));
  await captured(boundary, capture("before_action", "open.attempt.1"));
  const ended = await captured(boundary, capture("after_action", "open.attempt.1"));
  // Offered back at the next step's start, it is answered as it is (t480), and its places with it.
  const started = await captured(boundary, { ...capture("before_action"), previousStateRef: ended });
  assert.equal(started, ended);
  const moved = await captured(boundary, capture("after_action"));
  const diff = await boundary.inspectStateDiff!({ ...IN_RUN, before: started, after: moved, node, attemptId: "save.attempt.1" });
  assert.equal(diff.documentChanged, true);
  assert.match(String((diff.spot as { item?: string }).item), /^i:/u);
  assert.equal(diff.items, undefined);

  const restored = { ...started, stateRef: "web.state.99@saved:before_action" };
  const blind = await boundary.inspectStateDiff!({ ...IN_RUN, before: restored, after: { ...moved, stateRef: "web.state.98@saved:after_action" }, node, attemptId: "save.attempt.1" });
  assert.equal(blind.spot, undefined);
  assert.equal(blind.items, undefined);
});


test("trial and exploration scopes agree on trusted session/tab identity and never publish its raw metadata", async () => {
  const snapshot: JsonObject = { url: "https://recipes.test/box", title: "Recipe box", interactiveElements: [
    { tagName: "div", role: "list", selector: "#saved" },
    { tagName: "div", role: "listitem", selector: "#row", parent: 0, attributes: { "aria-setsize": "1", "aria-posinset": "1" } },
    { tagName: "button", selector: "#remove", parent: 1, visibleText: "Remove", context: { subject: "A recipe" } }
  ] };
  const answer = (sourceId: string): JsonObject => ({ ok: true, metadata: { sessionId: "session.one" }, payload: { result: { snapshot, sourceId } } });
  const boundary = createWebAutomationHostRuntime(seam([answer("tab:1:frame:0"), answer("tab:1:frame:0"), answer("tab:2:frame:0"), answer("tab:2:frame:0")]));
  const ownNode = { ...node, parameterValues: { selector: "#remove" } };
  const first = await captured(boundary, { ...capture("before_action"), node: ownNode });
  const second = await captured(boundary, { ...capture("after_action"), node: ownNode });
  const diff = await boundary.inspectStateDiff!({ ...IN_RUN, before: first, after: second, node: ownNode, attemptId: "save.attempt.1" });
  const exploration = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => ["session.one"], executeAction: async () => ({ status: "succeeded", payload: { snapshot, sourceId: "tab:1:frame:0" } }) });
  const observed = await exploration.startState!({ projectId: "project", flowId: "flow", callId: "look", permission: automationStudioActionPermissionDenied });
  assert.equal((diff.spot as JsonObject).scope, observed!.collections![0]!.scope);
  assert.match(String((diff.spot as JsonObject).scope), /^p:[0-9a-f]{32}$/u);
  const third = await captured(boundary, { ...capture("before_action", "another"), node: ownNode });
  const fourth = await captured(boundary, { ...capture("after_action", "another"), node: ownNode });
  const other = await boundary.inspectStateDiff!({ ...IN_RUN, before: third, after: fourth, node: ownNode, attemptId: "another" });
  assert.notEqual((other.spot as JsonObject).scope, (diff.spot as JsonObject).scope);
  assert.doesNotMatch(JSON.stringify(first.summary), /session\.one|tab:1:frame:0|sourceId|resetResource|p:[0-9a-f]{32}/u);
});

// Job rerun round 4: a loop pass's diff is given the attempt's inputs, and its
// spot is the pass row's recipe, not the one the step was recorded on.
test("a loop pass's diff places its control in the pass row the attempt's inputs carry", async () => {
  const cards = (): JsonObject => {
    const elements: JsonObject[] = [{ tagName: "main", selector: "main" }];
    const rows: ReadonlyArray<readonly [string, string]> = [["Rye loaf", "Ada Baker"], ["Pea soup", "Ben Cook"]];
    for (const [index, [title, cook]] of rows.entries()) {
      const record = { keyAttribute: "data-recipe-id", key: `recipe-${index + 1}` };
      const at = elements.length;
      elements.push({ tagName: "article", selector: `#card-${index + 1}`, parent: 0, attributes: { class: "card" }, context: { record } });
      elements.push({ tagName: "h3", selector: `#card-${index + 1} > h3`, text: title, name: title, parent: at, context: { record } });
      elements.push({ tagName: "p", selector: `#card-${index + 1} > p`, text: cook, parent: at, context: { record } });
      elements.push({ tagName: "button", selector: `#card-${index + 1} > button`, name: "Save", parent: at, context: { record } });
    }
    return { ok: true, payload: { result: { snapshot: { url: "https://recipes.test/cards", title: "Recipes", interactiveElements: elements } } } };
  };
  const boundary = createWebAutomationHostRuntime(seam([cards(), cards()]));
  const pass = { ...node, parameterValues: { selector: "#card-1 > button", element: { selector: "#card-1 > button", context: { record: { keyAttribute: "data-recipe-id", key: "recipe-1" } } } } };
  const before = await captured(boundary, { ...capture("before_action"), node: pass });
  const after = await captured(boundary, { ...capture("after_action"), node: pass });
  const recorded = await boundary.inspectStateDiff!({ ...IN_RUN, before, after, node: pass, attemptId: "save.attempt.1" });
  const second = await boundary.inspectStateDiff!({ ...IN_RUN, before, after, node: pass, attemptId: "save.attempt.1", inputs: { item: { title: "Pea soup", cook: "Ben Cook" } } });
  const own = await boundary.inspectStateDiff!({ ...IN_RUN, before, after, node: { ...node, parameterValues: { selector: "#card-2 > button" } }, attemptId: "save.attempt.1" });
  assert.match(String((second.spot as JsonObject).item), /^i:[0-9a-f]{32}$/u);
  assert.notEqual((second.spot as JsonObject).item, (recorded.spot as JsonObject).item);
  assert.equal((second.spot as JsonObject).item, (own.spot as JsonObject).item);
});
