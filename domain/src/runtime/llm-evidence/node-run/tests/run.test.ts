import { createCapturedRuntimeFixture } from "./capture-fixture";
// The library verb, end to end against a stub gateway: the model names a node,
// the node runs through the same command the built Flow dispatches, and what
// comes back says which step the Flow now contains.

import assert from "node:assert/strict";
import test from "node:test";
import { AutomationStudioActionPermissionGate, automationStudioDatasetCaptureData } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import {
  webRunnableNode,
  webRunnableNodeIds,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_RUN_NODE_TOOL_ID,
  type WebLlmEvidenceGateway,
  type WebLlmRepeatingStructure
} from "../..";
import { webAutomationFailureRecord, WEB_AUTOMATION_FAILURE_CODES } from "../../../failure";
import { CAPTURED_DETECTIONS } from "../../structure/tests/captured-detections";
import { webObservationNodeId } from "../catalog";
import { shownHandle, shownPageLines } from "../../page-view/tests/shown-page-lines";

const PROJECT = { projectId: "project.one", flowId: "flow.one" };
const CLICK = "web.output.dom-click";
const SNAPSHOT = "web.output.dom-capture_snapshot";
/** A node that only reads: it waits for the page to say something, and changes nothing. */
const WAIT_FOR_TEXT = "web.output.dom-wait_for_text";

test("the runnable library is derived from the domain's own node definitions", () => {
  const ids = webRunnableNodeIds();
  assert.equal(ids.includes(CLICK), true);
  assert.equal(ids.includes(SNAPSHOT), true);
  assert.equal(webObservationNodeId(), SNAPSHOT);
  // A click acts and belongs in the Flow; the look neither acts nor belongs.
  assert.deepEqual(
    { effect: webRunnableNode(CLICK)?.effect, proposes: webRunnableNode(CLICK)?.proposes },
    { effect: "mutate", proposes: true }
  );
  assert.deepEqual(
    { effect: webRunnableNode(SNAPSHOT)?.effect, proposes: webRunnableNode(SNAPSHOT)?.proposes },
    { effect: "observe", proposes: false }
  );
  assert.equal(webRunnableNode("builtin.logic.and"), undefined);
});

test("the runtime offers retained-view expansion beside Core's library verb, and says it runs nodes", () => {
  const runtime = createCapturedRuntimeFixture(stub().gateway);
  assert.deepEqual(runtime.tools.map((tool) => tool.toolId), ["web.show_more"]);
  // `runnable` is said beside the first look, because Core narrows the library
  // it offers to it and a refusal names it back (`../../tools.ts`).
  assert.deepEqual(runtime.runsNodes, {
    initial: { node: SNAPSHOT, parameters: {}, consequences: [] },
    // The node Core runs with the start location as the build's opening call.
    arrival: { node: "web.output.browser-navigate", parameter: "url" },
    runnable: webRunnableNodeIds().filter((id) => id !== SNAPSHOT)
  });
});

test("running a node dispatches the node's own command and records the step it becomes", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  // The look first, so the packet the handle comes from has been shown.
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  assert.equal(looked.effectApplied, false);
  assert.deepEqual(looked.draft, { actionId: SNAPSHOT, effect: "observe", input: { node: SNAPSHOT, parameters: {}, consequences: [] }, ranWith: { node: SNAPSHOT, parameters: {}, consequences: [] }, proposes: false });
  const handle = shownPageLines(looked.evidence)[0]!.target;

  stubbed.setTitle("Pressed");
  const pressed = await runtime.executeTool({
    ...PROJECT,
    callId: "call.two",
    toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: CLICK, parameters: { target: { handle } }, consequences: [] }
  });
  assert.equal(pressed.resultCode, "web.action.succeeded");
  assert.equal(pressed.effectApplied, true);
  // The step the Flow gains: the node, and the argument the model wrote, so the
  // handle resolves to the same control when the plan is assembled.
  // What the model wrote is shown back to it; what the node ran with -- the
  // real selector and the element identity -- is what the Flow keeps.
  assert.deepEqual(pressed.draft?.input, { node: CLICK, parameters: { target: { handle } }, consequences: [] });
  assert.equal((pressed.draft?.ranWith?.parameters as { selector?: string }).selector, "#go");
  assert.equal(pressed.draft?.proposes, true);
  // The command that went out is the one the finished Flow dispatches, with the
  // selector the handle stood for rather than the handle.
  const click = stubbed.commands.find((command) => command.actionType === "web.dom.click");
  assert.equal(click?.parameters.selector, "#go");
});

test("a node run reads a handle written the old way, `target.N`, as the `tN` the packet printed (t223)", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  const handle = shownPageLines(looked.evidence)[0]!.target;
  assert.match(handle, /^t[1-9][0-9]*$/u, "the domain mints `tN`");
  const legacy = `target.${handle.slice(1)}`;

  // Bare and in the resolver's shape alike.
  for (const [index, parameters] of [{ target: { handle: legacy } }, { selector: legacy }].entries()) {
    stubbed.setTitle(`Pressed ${index}`);
    const pressed = await runtime.executeTool({ ...PROJECT, callId: `call.legacy.${index}`, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters, consequences: [] } });
    assert.equal(pressed.resultCode, "web.action.succeeded", JSON.stringify(parameters));
    // The step keeps the one spelling every packet uses, so the model is never shown two.
    assert.deepEqual(pressed.draft?.input, { node: CLICK, parameters: { target: { handle } }, consequences: [] });
    assert.equal((pressed.draft?.ranWith?.parameters as { selector?: string }).selector, "#go");
  }
  assert.deepEqual(stubbed.commands.filter((command) => command.actionType === "web.dom.click").map((command) => command.parameters.selector), ["#go", "#go"]);
});

test("a node that fails is a result, under its own name, and never a step of the Flow", async () => {
  const stubbed = stub({ failClick: true });
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  const handle = shownPageLines(looked.evidence)[0]!.target;
  const failed = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [] } });
  assert.equal(failed.effectApplied, false);
  assert.equal((failed.evidence as JsonObject).ok, false);
  // Its kind still belongs in a Flow; that it did not work is `effectApplied`,
  // and the draft reads the pair, so the step stays on the list the model is
  // shown with `inResult: false` beside it.
  assert.equal(failed.draft?.proposes, true);
  assert.equal(failed.effectApplied, false);
  assert.equal(failed.draft?.actionId, CLICK);
  // The page comes with the refusal, so whatever is in the way has a handle.
  assert.equal(typeof (failed.evidence as JsonObject).page, "object");
});

test("a node this domain cannot run is refused with the ones it can, and nothing is captured", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const refused = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "builtin.logic.and", parameters: { target: { handle: "target.1" } }, consequences: [] } });
  const evidence = refused.evidence as JsonObject & { detail: { reason: string; instead: string[] } };
  assert.equal(evidence.ok, false);
  assert.equal(evidence.detail.reason, "node_not_runnable_here");
  assert.equal(evidence.detail.instead.includes(CLICK), true);
  assert.equal(refused.diagnostic?.target, "t1");
  assert.equal(refused.diagnostic?.pageObserved, false);
  assert.deepEqual(stubbed.commands, []);
});

test("a declared consequence nobody permitted refuses the run, and nothing is dispatched", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  const handle = shownPageLines(looked.evidence)[0]!.target;
  const before = stubbed.commands.length;
  const refused = await runtime.executeTool({
    ...PROJECT,
    callId: "call.two",
    toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: CLICK, parameters: { target: { handle } }, consequences: ["send_or_publish"] },
    permission: async () => ({ permitted: false, missing: ["send_or_publish"], requestId: "request.one" })
  });
  const evidence = refused.evidence as JsonObject & { code: string; detail: { requestId: string } };
  assert.equal(evidence.code, "permission_required");
  assert.equal(evidence.detail.requestId, "request.one");
  assert.equal(refused.diagnostic?.target, handle);
  assert.equal(refused.diagnostic?.targetObserved, true);
  assert.equal(refused.diagnostic?.phase, "before_action");
  // Only the look the refusal itself took; nothing was clicked.
  assert.equal(stubbed.commands.some((command, index) => index >= before && command.actionType === "web.dom.click"), false);
});

// Against Core's own gate rather than a stub check, because the fault these two
// rows close was a disagreement between the two sides: the domain's safety
// table calls a list read safe, the model called it `create_new`, and nothing
// joined them -- so a build told to "collect every product on the first page
// ... into a table" stopped and asked a person for permission to read the page
// (`run-mueozmp8-348a2057`, 21 provider calls, no Flow). The instruction is the
// authority; reading the list is the instruction being carried out.
test("a node that only reads runs under a gate that permits nothing, whatever it declared", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const gate = new AutomationStudioActionPermissionGate({ stage: "authoring", permittedConsequences: [] });
  await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });

  const read = await runtime.executeTool({
    ...PROJECT,
    callId: "call.two",
    toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: WAIT_FOR_TEXT, parameters: { text: "Go" }, consequences: ["create_new"] },
    permission: gate.checkFor({ kind: "exploration_step", id: WEB_LLM_RUN_NODE_TOOL_ID, ref: "call.two" })
  });

  assert.equal(read.resultCode, "web.inspect.succeeded");
  assert.equal(read.effectApplied, true);
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.dom.wait_for_text"), true);
  // Nobody was asked anything, and what the model named is kept where it can be
  // counted rather than acted on.
  assert.equal(gate.request, undefined);
  assert.equal(gate.declarations[0]?.action.effect, "observe");
  assert.deepEqual(gate.declarations[0]?.consequences, []);
  assert.deepEqual(gate.declarations[0]?.disregarded, ["create_new"]);
});

test("a press that would move money still stops and asks, under that same gate", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const gate = new AutomationStudioActionPermissionGate({ stage: "authoring", permittedConsequences: [] });
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  const handle = shownPageLines(looked.evidence)[0]!.target;

  const refused = await runtime.executeTool({
    ...PROJECT,
    callId: "call.two",
    toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: CLICK, parameters: { target: { handle } }, consequences: ["move_money"] },
    permission: gate.checkFor({ kind: "exploration_step", id: WEB_LLM_RUN_NODE_TOOL_ID, ref: "call.two" })
  });

  const evidence = refused.evidence as JsonObject & { code: string; detail: { missing: string[] } };
  assert.equal(evidence.code, "permission_required");
  assert.deepEqual(evidence.detail.missing, ["move_money"]);
  assert.deepEqual(gate.request?.missing, ["move_money"]);
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.dom.click"), false);
});

// t252 (D1): a written step. `core.run_node` with `write: true` is checked and
// resolved exactly as a live call is -- the node, the handle into the frozen
// identity, the declaration a mutating node owes -- and stops before the
// command: nothing is pressed and nobody is asked, because nothing is done.
const NAVIGATE = "web.output.browser-navigate";
const START = "https://example.test/start";

async function lookedHandle(runtime: ReturnType<typeof createCapturedRuntimeFixture>): Promise<string> {
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  return shownPageLines(looked.evidence)[0]!.target;
}

/** A permission check that records every question and permits nothing, so a call that asked is seen. */
function askedNothing() {
  const asked: unknown[] = [];
  return { asked, check: async (question: unknown) => { asked.push(question); return { permitted: false as const, missing: [], requestId: "request.one" }; } };
}

// Live run `run-mux6nxst-c9bca37c` (D3-2): a read that ran returned `inFlow:
// true` and was left `taken`, never added. A run node's result says only that
// it can be added; it is in the Flow once added, as the draft entry shows.
test("a node run's result says it is addable, never that it is in the Flow; a written step says it is", async () => {
  const runtime = createCapturedRuntimeFixture(stub().gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  assert.equal((looked.evidence as JsonObject).addable, false);
  assert.equal("inFlow" in (looked.evidence as JsonObject), false);
  const handle = shownPageLines(looked.evidence)[0]!.target;
  const pressed = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [] } });
  assert.equal(pressed.resultCode, "web.action.succeeded");
  assert.equal((pressed.evidence as JsonObject).addable, true);
  assert.equal("inFlow" in (pressed.evidence as JsonObject), false);
  const writing = createCapturedRuntimeFixture(stub().gateway);
  const written = await writing.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle: await lookedHandle(writing) } }, consequences: ["modify_existing"], write: true } });
  assert.equal(written.resultCode, "core.run_node.written");
  assert.equal((written.evidence as JsonObject).inFlow, true);
  assert.equal("addable" in (written.evidence as JsonObject), false);
});

test("a written press is resolved into the step the Flow keeps and is not pressed, and nobody is asked", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const handle = await lookedHandle(runtime);
  const gate = askedNothing();
  const written = await runtime.executeTool({
    ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: gate.check,
    value: { node: CLICK, parameters: { target: { handle } }, consequences: ["modify_existing"], write: true }
  });
  assert.equal(written.resultCode, "core.run_node.written");
  assert.equal(written.effectApplied, false);
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.dom.click"), false);
  assert.deepEqual(gate.asked, []);
  assert.deepEqual(written.draft, {
    actionId: CLICK,
    effect: "mutate",
    input: { node: CLICK, parameters: { target: { handle } }, consequences: ["modify_existing"] },
    // The frozen identity the handle resolved to, with its declaration, as a live run's `ranWith`.
    ranWith: { node: CLICK, parameters: { selector: "#go", element: { tagName: "button", visibleText: "Go", selector: "#go" } }, consequences: ["modify_existing"] },
    proposes: true,
    written: true,
    replay: { from: { location: START } },
    control: "Go"
  });
});

test("a written step carrying a bound value keeps it untouched, and counts it as given", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  await lookedHandle(runtime);
  const url = { $state: { path: "site", fallback: START } };
  const written = await runtime.executeTool({
    ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID,
    value: { node: NAVIGATE, parameters: { url }, consequences: [], write: true }
  });
  assert.equal(written.resultCode, "core.run_node.written", JSON.stringify(written.evidence));
  assert.deepEqual(written.draft?.ranWith, { node: NAVIGATE, parameters: { url }, consequences: [] });
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.browser.navigate"), false);
});

test("a written step is held to the node's parameters: a required one missing, or one of the wrong kind, is refused", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  await lookedHandle(runtime);
  const missing = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: NAVIGATE, parameters: {}, consequences: [], write: true } });
  const missingEvidence = missing.evidence as JsonObject & { code: string; detail: { reason: string; missing?: string[] } };
  assert.equal(missingEvidence.code, "invalid_input");
  assert.equal(missingEvidence.detail.reason, "missing_input_keys");
  assert.deepEqual(missingEvidence.detail.missing, ["url"]);
  const wrongKind = await runtime.executeTool({ ...PROJECT, callId: "call.three", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: NAVIGATE, parameters: { url: 5 }, consequences: [], write: true } });
  const wrongEvidence = wrongKind.evidence as JsonObject & { code: string; detail: { reason: string; target?: string } };
  assert.equal(wrongEvidence.code, "invalid_input");
  assert.equal(wrongEvidence.detail.reason, "parameter_not_readable");
  assert.equal(wrongEvidence.detail.target, "url");
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.browser.navigate"), false);
});

test("a written mutating step must declare its consequences readably, as a live one must", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const handle = await lookedHandle(runtime);
  const undeclared = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, write: true } });
  assert.equal((undeclared.evidence as JsonObject & { detail: { reason: string } }).detail.reason, "missing_input_keys");
  assert.equal(undeclared.draft?.written, undefined);
  const unreadable = await runtime.executeTool({ ...PROJECT, callId: "call.three", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: ["whatever"], write: true } });
  assert.equal((unreadable.evidence as JsonObject & { detail: { reason: string } }).detail.reason, "consequences_unreadable");
  assert.equal(stubbed.commands.some((command) => command.actionType === "web.dom.click"), false);
});

test("a written step whose handle names nothing is refused as a live one is", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  await lookedHandle(runtime);
  const refused = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle: "t999" } }, consequences: [], write: true } });
  assert.equal((refused.evidence as JsonObject & { code: string }).code, "target_unobserved");
  assert.equal(refused.draft?.written, undefined);
});

test("write must be a boolean, and write: false is an ordinary live run", async () => {
  const stubbed = stub();
  const runtime = createCapturedRuntimeFixture(stubbed.gateway);
  const handle = await lookedHandle(runtime);
  const odd = await runtime.executeTool({ ...PROJECT, callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [], write: "yes" } });
  assert.equal((odd.evidence as JsonObject & { detail: { reason: string } }).detail.reason, "unexpected_input_keys");
  const live = await runtime.executeTool({ ...PROJECT, callId: "call.three", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [], write: false } });
  assert.equal(live.resultCode, "web.action.succeeded");
  assert.equal(live.draft?.written, undefined);
  assert.equal(stubbed.commands.filter((command) => command.actionType === "web.dom.click").length, 1);
});

/**
 * A page with one Go button. A press that lands counts on the page's status
 * line, as a real page answers a press, so no press here is taken for one that
 * changed nothing (t511) and pressed once more.
 */
function stub(options: { failClick?: boolean } = {}) {
  const commands: Array<{ actionType: string; parameters: JsonObject }> = [];
  let title = "Fixture";
  let presses = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push({ actionType: command.actionType, parameters: command.parameters });
      if (command.actionType === "web.dom.capture_snapshot") {
        return { status: "succeeded", payload: { snapshot: page(title, presses) } };
      }
      if (command.actionType === "web.dom.click" && options.failClick) return { status: "failed", error: "the control is gone" };
      if (command.actionType === "web.dom.click") presses += 1;
      return { status: "succeeded", payload: { value: "ok" } };
    }
  };
  return { gateway, commands, setTitle: (next: string) => { title = next; } };
}

function page(title: string, presses: number): JsonObject {
  return {
    url: "https://example.test/start",
    title,
    viewport: { width: 100, height: 100, scrollX: 0, scrollY: 0 },
    interactiveElements: [{ tagName: "button", selector: "#go", visibleText: "Go" }, { tagName: "span", selector: "#status", visibleText: `Pressed ${presses} times` }]
  };
}

// t281 w15: a list read tells Core which list on which page it read (`reads`,
// `../list-read/code.ts`), so Core refuses a second kept read of one list
// (`AS/runtime/flow-draft/second-copy.ts`). Live run `run-muq4oaof-464f5bce`,
// cause 3: two kept reads of one list.
const EXTRACT = "web.output.dom-extract_list";
const READ_PERMITTED = async () => ({ permitted: true as const });

/** `value` as JSON without any read preview's rows: everything the model is shown besides the rows a read returned (t1122). */
function withoutRowPreview(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, key, entry: unknown) {
    return key === "values" && this.kind === "read_sample" && Array.isArray(entry) ? "(row preview)" : entry;
  });
}
const RESULTS_ONE = "https://shop.test/search?q=earbuds&page=1";
// Since t432 the model reads a list only by the handle its detection issued; a
// read it wrote out by hand is refused before it goes out (the last test here).
// So each read below is of a detected list, and two lists are two captures.
const CARDS = CAPTURED_DETECTIONS["product-catalog-largest"].structure as JsonValue;
const ROWS = CAPTURED_DETECTIONS["data-table-largest"].structure as JsonValue;

test("the same list on page 1 and page 5 of one search is one code, whatever the read keeps or how it pages", async () => {
  const first = await readsOf(RESULTS_ONE, CARDS, {});
  const fifth = await readsOf("https://shop.test/search?q=earbuds&page=5#results", CARDS, { minItems: 0 });
  assert.match(String(first), /^list:[0-9a-f]+$/u);
  assert.equal(first, fifth);
});

test("another list on the same page, or the same list on another path, is another code", async () => {
  const cards = await readsOf(RESULTS_ONE, CARDS, {});
  const rows = await readsOf(RESULTS_ONE, ROWS, {});
  const deals = await readsOf("https://shop.test/deals?page=1", CARDS, {});
  assert.notEqual(rows, undefined);
  assert.notEqual(deals, undefined);
  assert.notEqual(cards, rows);
  assert.notEqual(cards, deals);
});

test("a press and a look carry no list code", async () => {
  const runtime = createCapturedRuntimeFixture(stub().gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  assert.equal(looked.draft !== undefined && "reads" in looked.draft, false);
  const handle = shownPageLines(looked.evidence)[0]!.target;
  const pressed = await runtime.executeTool({ ...PROJECT, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [] } });
  assert.equal(pressed.effectApplied, true);
  assert.equal(pressed.draft !== undefined && "reads" in pressed.draft, false);
});

/** A page at `location` showing the detected list `structure`. */
function listPage(location: string, structure: JsonValue): WebLlmEvidenceGateway & { reads: number } {
  const gateway = {
    reads: 0,
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId: string, command: { actionType: string }) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded" as const, payload: { snapshot: Object.assign(page("Results", 0), { url: location }), structure: structuredClone(structure) } };
      gateway.reads += 1;
      return { status: "succeeded" as const, payload: { extracted: [{ name: "Row 1" }], extraction: { recordCount: 1, pagesRead: 1, itemsSeen: 1, truncated: false, fieldNames: ["name"], missingFields: [] } } };
    }
  };
  return gateway;
}

/** Detect the list on a page at `location` and read it by its handle; the code its draft statement sent. */
async function readsOf(location: string, structure: JsonValue, extra: JsonObject): Promise<unknown> {
  const runtime = createCapturedRuntimeFixture(listPage(location, structure));
  const detected = await runtime.executeTool({ ...PROJECT, callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
  const result = await runtime.executeTool({ ...PROJECT, callId: "call.read", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: EXTRACT, parameters: { extractList: { handle, ...extra } }, consequences: [] } });
  assert.equal(result.effectApplied, true, JSON.stringify(result.evidence).slice(0, 400));
  return (result.draft as { reads?: string } | undefined)?.reads;
}

test("a list read the model wrote out by hand is refused before it goes out, as a guess at what it was never shown (t432)", async () => {
  const gateway = listPage(RESULTS_ONE, CARDS);
  const runtime = createCapturedRuntimeFixture(gateway);
  const result = await runtime.executeTool({ ...PROJECT, callId: "call.read", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: EXTRACT, parameters: { extractList: { item: ".card", fields: { name: ".name" } } }, consequences: [] } });
  assert.equal(result.effectApplied, false);
  assert.equal(gateway.reads, 0, "nothing was read");
  assert.match(JSON.stringify(result.evidence), /extraction_required/u);
});

// t285 (week report W1): an in-place press states what it changed on its draft
// statement (`changed`, `../press-effect/change/statement.ts`) -- the same walk as
// the outcome's own `changed` -- so Core reads which step did an act from what the
// step did. Run `run-muqiho5c-e830ce01` named its add-to-cart act on "Not now".
test("an in-place press's draft statement says which lines it changed, as its outcome does; a look says nothing", async () => {
  let added = false;
  const cartPage = (): JsonObject => ({
    url: "https://shop.test/item/7",
    title: "Item",
    viewport: { width: 1000, height: 1000, scrollX: 0, scrollY: 0 },
    interactiveElements: [
      { tagName: "a", selector: "#cart", visibleText: added ? "Cart (3)" : "Cart (2)", href: "https://shop.test/cart" },
      { tagName: "button", selector: "#add", visibleText: "Add to cart" },
      ...(added ? [{ tagName: "span", selector: "#added", visibleText: "Added to cart" }] : [])
    ]
  });
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: cartPage() } };
      if (command.actionType === "web.dom.click") added = true;
      return { status: "succeeded", payload: { value: "ok" } };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  assert.equal(looked.draft !== undefined && "changed" in looked.draft, false);
  const handle = shownPageLines(looked.evidence).find((line) => line.words === "Add to cart")!.target;
  const pressed = await runtime.executeTool({ ...PROJECT, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle } }, consequences: [] } });
  assert.equal(pressed.resultCode, "web.action.succeeded");
  assert.deepEqual((pressed.draft as { changed?: unknown } | undefined)?.changed, [{ words: "Cart (3)", how: "rose" }, { words: "Added to cart", how: "appeared" }]);
  // The outcome says the line that appeared, from the same walk.
  assert.deepEqual(((pressed.evidence as JsonObject).changed as string[]).map((entry) => entry.replace(/^t\d+ /u, "")), ["\"Added to cart\" appeared"]);
});

// Round 12 build 1 (`run-mv62icw0-2be384b4`, 0035/0036, t486): `t667` was shown on
// the towels page and pressed from the napkins page. Resolved against every page
// the Flow had seen, it found the towels control, and the extension hunted for it
// on the napkins page through four attempts (25.5 s). A node run now resolves a
// handle against the page it just looked at: one only another page showed is
// refused `page_moved_since_packet` (`web.handle.stale`), carrying the page as it
// is now, and nothing is sent.
test("a handle from another page is refused as stale with the page as it is now, before any send", async () => {
  const commands: string[] = [];
  let at: "towels" | "napkins" = "towels";
  const pageOf = (name: "towels" | "napkins"): JsonObject => ({
    url: `https://valueridge.test/p/${name}`,
    title: name,
    interactiveElements: [{ tagName: "button", selector: `#${name}-add`, accessibleName: `Add to cart: ${name}`, id: `${name}-add` }]
  });
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push(command.actionType);
      return command.actionType === "web.dom.capture_snapshot" ? { status: "succeeded", payload: { snapshot: pageOf(at) } } : { status: "succeeded" };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const look = async (callId: string) => await runtime.executeTool({ ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  const towelsAdd = shownHandle((await look("look-towels")).evidence, "Add to cart: towels");
  at = "napkins";
  await look("look-napkins");
  commands.length = 0;

  const pressed = await runtime.executeTool({ ...PROJECT, callId: "press-stale", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: CLICK, parameters: { target: { handle: towelsAdd } }, consequences: [] } });
  assert.equal(pressed.effectApplied, false, JSON.stringify(pressed.evidence));
  assert.deepEqual(commands.filter((command) => command !== "web.dom.capture_snapshot"), [], "nothing but the look before acting was sent");
  const evidence = pressed.evidence as JsonObject & { detail?: JsonObject };
  assert.equal(evidence.code, "target_unobserved");
  assert.equal(evidence.detail?.reason, "page_moved_since_packet");
  assert.match(String(evidence.detail?.next), /names nothing now/u);
  assert.equal(shownHandle(evidence, "Add to cart: napkins").startsWith("t"), true, "the refusal carries the napkins page as it is now");
});

// t693: a list read's draft statement tells Core what each `where` condition
// kept (`conditions`, `../list-read/condition-account.ts`), with the values it
// read on the kept rows shown in the read the model is given, which is where
// Core checks them before carrying them. Run `run-mvbr0w7e-6a01c05b`'s repair
// resent one condition every row met six times because nothing said so. A
// library catalogue rather than a store.
test("a captured list read retains condition counts and full private rows without showing raw kept values; a look says none", async () => {
  const counted = { applied: 3, kept: 3, rejected: [0, 1], unfiltered: false };
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: Object.assign(page("Catalogue", 0), { url: "https://library.test/catalogue?q=tides" }), structure: structuredClone(ROWS) } };
      const extracted = [{ name: "The Long Shore", status: "On loan" }, { name: "Tidewater", status: "Available" }, { name: "Salt Marsh", status: "On loan" }];
      return { status: "succeeded", payload: { extracted, extraction: { recordCount: 3, pagesRead: 1, itemsSeen: 4, truncated: false, fieldNames: ["name", "status"], missingFields: [], conditions: counted } } };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const detected = await runtime.executeTool({ ...PROJECT, callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
  const result = await runtime.executeTool({ ...PROJECT, callId: "call.read", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: EXTRACT, parameters: { extractList: { handle } }, consequences: [] } });
  assert.equal(result.effectApplied, true, JSON.stringify(result.evidence).slice(0, 400));
  assert.deepEqual(result.draft?.conditions, [{ kept: 3, rejected: 0, keptValues: [] }, { kept: 2, rejected: 1, keptValues: [] }]);
  assert.deepEqual(automationStudioDatasetCaptureData.of(result)?.records, [{ name: "The Long Shore", status: "On loan" }, { name: "Tidewater", status: "Available" }, { name: "Salt Marsh", status: "On loan" }]);
  // The rows the read returned reach the model only as its row preview, from the capture (t1122); no kept value rides
  // anywhere else -- not on the draft's conditions, not as a raw hint.
  assert.deepEqual((((result.evidence as JsonObject).read as JsonObject).preview as JsonObject).values, automationStudioDatasetCaptureData.of(result)?.records);
  const shown = withoutRowPreview(result.evidence);
  for (const value of ["On loan", "Available", "1998"]) assert.equal(shown.includes(JSON.stringify(value)), false, value);
  const looked = await runtime.executeTool({ ...PROJECT, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: SNAPSHOT, parameters: {}, consequences: [] } });
  assert.equal(looked.draft !== undefined && "conditions" in looked.draft, false);
});

test("captured exploration and saved replay admit only metadata without reading raw hints or unknown getters", async () => {
  for (const mode of ["sentinel", "getter"] as const) {
    const sentinel = "client-private-metadata-sentinel";
    const rows = [{ name: "complete-private-source-sentinel", product: "complete", category: "public", price: "1", stock: "1" }];
    const conditions: JsonObject = { applied: 1, kept: 1, rejected: [0], unfiltered: false };
    const extraction: JsonObject = { recordCount: 1, pagesRead: 1, itemsSeen: 1, truncated: false, fieldNames: ["name"], missingFields: [], conditions };
    let getterReads = 0;
    const hint = (value: JsonValue): PropertyDescriptor => mode === "sentinel" ? { enumerable: true, value } : { enumerable: true, get: () => {
      getterReads += 1;
      throw new Error("raw captured hint must not be inspected");
    } };
    Object.defineProperty(conditions, "keptValues", hint([[sentinel]]));
    Object.defineProperty(extraction, "rejectedSamples", hint([[{ name: sentinel }]]));
    Object.defineProperty(extraction, "unknownNestedSource", hint({ nested: [sentinel] }));
    const place: JsonObject = { kind: "page", value: 4 };
    Object.defineProperty(place, "unknownGetter", hint(sentinel));
    extraction.place = place;
    const nested: JsonObject = { unknownClientTree: { nested: [sentinel] } };
    Object.defineProperty(nested, "unknownGetter", hint(sentinel));
    const payload = { extracted: rows, extraction, result: nested, unknownClientTree: { nested: [sentinel] } };
    Object.defineProperty(payload, "unknownGetter", hint(sentinel));
    const runtime = createCapturedRuntimeFixture({
      eligibleSessionIds: () => ["session.one"],
      structureDetectionSessionIds: () => ["session.one"],
      executeAction: async (_sessionId, command) => command.actionType === "web.dom.capture_snapshot"
        ? { status: "succeeded", payload: { snapshot: page("Metadata fixture", 0), structure: structuredClone(ROWS) } }
        : { status: "succeeded", payload }
    });
    const detected = await runtime.executeTool({ ...PROJECT, callId: `detect.${mode}`, toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
    const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
    const explored = await runtime.executeTool({ ...PROJECT, callId: `explore.${mode}`, toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
      value: { node: EXTRACT, parameters: { extractList: { handle } }, consequences: [] } });
    const saved = explored.draft?.ranWith?.parameters;
    if (typeof saved !== "object" || saved === null || Array.isArray(saved)) assert.fail("the actual read must retain its executable saved binding");
    const replayed = await runtime.executeTool({ ...PROJECT, callId: `replay.${mode}`, toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
      value: { replay: "step", node: EXTRACT, parameters: saved, consequences: [] } });
    assert.equal(explored.resultCode, "web.inspect.succeeded");
    assert.equal(replayed.resultCode, "core.replay.replayed", JSON.stringify(replayed.evidence));
    for (const result of [explored, replayed]) {
      assert.deepEqual(automationStudioDatasetCaptureData.of(result)?.records, rows);
      assert.equal(automationStudioDatasetCaptureData.stageOf(result), "read");
      // A client's raw hint never reaches the model; the captured row does only as the read's row preview (t1122).
      assert.doesNotMatch(JSON.stringify(result), /client-private-metadata-sentinel/u);
      assert.doesNotMatch(withoutRowPreview(result), /complete-private-source-sentinel/u);
      assert.match(JSON.stringify(result), /recordsCapture/u);
    }
    assert.equal(getterReads, 0, mode);
  }
});

// I3: the model's own read of a list names the list by the site's structure and the place its pager said, beside the rows.
test("a live list read carries its listKey, and the place its pager said where it said one", async () => {
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"], structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: page("Timetable", 0), structure: structuredClone(ROWS) } };
      const summary = { recordCount: 1, pagesRead: 1, itemsSeen: 1, truncated: false, fieldNames: ["name"], missingFields: [] };
      return { status: "succeeded", payload: { extracted: [{ name: "Night train" }], extraction: command.actionType === "web.dom.extract_list" && paged ? { ...summary, place: { kind: "page", value: 4 } } : summary } };
    }
  };
  let paged = false;
  const runtime = createCapturedRuntimeFixture(gateway);
  const read = async (callId: string, handle: string) => (await runtime.executeTool({ ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: EXTRACT, parameters: { extractList: { handle } }, consequences: [] } })).evidence as JsonObject;
  const first = (await runtime.executeTool({ ...PROJECT, callId: "detect.1", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} })).evidence as WebLlmRepeatingStructure;
  const unpaged = (await read("read.1", first.extraction)).read as JsonObject;
  assert.match(String(unpaged.listKey), /^list./u);
  assert.equal(Object.hasOwn(unpaged, "place"), false, "a pager that said nothing leaves no place");
  const second = (await runtime.executeTool({ ...PROJECT, callId: "detect.2", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} })).evidence as WebLlmRepeatingStructure;
  assert.notEqual(second.extraction, first.extraction, "the redrawn list is detected under a new handle");
  paged = true;
  const again = (await read("read.2", second.extraction)).read as JsonObject;
  assert.equal(again.listKey, unpaged.listKey, "and is the same list");
  assert.equal(again.place, "page=4");
});

test("intermediate reads permit read dedupe separately, while unsupported answer processing is refused before reading", async () => {
  let reads = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"], structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: page("Catalogue", 0), structure: structuredClone(ROWS) } };
      reads += 1;
      return { status: "succeeded", payload: { extracted: [], extraction: { recordCount: 0, pagesRead: 1, itemsSeen: 1, truncated: false, fieldNames: [], missingFields: [] } } };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const detected = await runtime.executeTool({ ...PROJECT, callId: "detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
  const recordOutput = { datasetId: "working", writeMode: "replace", purpose: "intermediate" };
  const selected = await runtime.executeTool({ ...PROJECT, callId: "read", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
    value: { node: EXTRACT, parameters: { extractList: { handle, dedupe: true }, recordOutput }, consequences: [] } });
  assert.equal(reads, 1);
  assert.equal(selected.effectApplied, true);
  assert.deepEqual(automationStudioDatasetCaptureData.of(selected)?.records, []);
  await runtime.executeTool({ ...PROJECT, callId: "read.2", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
    value: { node: EXTRACT, parameters: { extractList: { handle }, recordOutput }, consequences: [] } });
  assert.equal(reads, 2, "the same read with no dedupe goes out");
  const refused = await runtime.executeTool({ ...PROJECT, callId: "read.3", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
    value: { node: EXTRACT, parameters: { extractList: { handle }, recordOutput: { ...recordOutput, process: { limit: 1 } } }, consequences: [] } });
  assert.equal(reads, 2, "unsupported answer processing still refuses before dispatch");
  assert.equal(refused.effectApplied, false);
  assert.equal((refused.evidence as JsonObject).code, "invalid_input");
  assert.match(JSON.stringify(refused.evidence), /record_output\.intermediate_process_unsupported/u);
  assert.doesNotMatch(JSON.stringify(refused.evidence), /extractList: \{"handle": "tN"\}/u);
  const badRecordOutput = await runtime.executeTool({ ...PROJECT, callId: "read.4", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
    value: { node: EXTRACT, parameters: { extractList: { handle }, recordOutput: "not_an_object" }, consequences: [] } });
  assert.equal(reads, 2, "non-object recordOutput refuses as invalid_input without blaming the handle");
  assert.equal(badRecordOutput.effectApplied, false);
  assert.equal((badRecordOutput.evidence as JsonObject).code, "invalid_input");
  assert.match(JSON.stringify(badRecordOutput.evidence), /record_output\.not_object/u);
  assert.doesNotMatch(JSON.stringify(badRecordOutput.evidence), /target_unobserved/u);
});

test("an incomplete-text list refusal reaches the builder with executable disclosure recovery", async () => {
  let reads = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"], structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: page("Catalogue", 0), structure: structuredClone(ROWS) } };
      reads += 1;
      return { status: "failed", failure: { code: "web.validation.output_not_observed", category: "validation", retryable: false,
        actual: "incomplete_text: field description contains an unexpanded text disclosure; expand it with an explicit registered row-bound click before reading the field again" } };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const detected = await runtime.executeTool({ ...PROJECT, callId: "detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
  const failed = await runtime.executeTool({ ...PROJECT, callId: "read", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED,
    value: { node: EXTRACT, parameters: { extractList: { handle } }, consequences: [] } });
  assert.equal(reads, 1);
  assert.equal(failed.effectApplied, false);
  assert.equal((failed.evidence as JsonObject).code, "output_not_observed");
  const detail = (failed.evidence as JsonObject).detail as JsonObject;
  assert.equal(detail?.reason, "incomplete_text");
  // t752 C2: the read presses each kept row's own control itself, so the next names narrowing, not a second shape.
  assert.match(String(detail?.next), /presses each kept row's own control itself.*leave that field out.*narrow the conditions/iu);
  assert.doesNotMatch(String(detail?.next), /row-context|For Each|registered row-bound click|discloseText: true/u);
  // t738: no row loop after each page move, which nests a repeat inside a repeat.
  assert.doesNotMatch(String(detail?.next), /after each Next page/u);
  assert.doesNotMatch(JSON.stringify(failed.evidence), /field description|unexpanded text disclosure/u);
});

// t1013 (bikes run-mwug2xjw-41f62603, step 0089): a Next page names the list it moved by the `listKey` its reads carry,
// so Core settles that list's paging; and one asked where its list is not is refused naming the list, not answered as a
// move whose outcome is uncertain.
const NEXT_PAGE = "web.output.dom-next_page";

/** Detect the timetable list, read it by its handle, then run Next page on it with `nextPage` as the page's answer. */
async function nextPageAfterRead(answer: (command: { actionType: string }) => { status: "succeeded" | "failed"; payload?: JsonObject; failure?: JsonObject }) {
  const sent: string[] = [];
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"], structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      sent.push(command.actionType);
      if (command.actionType === "web.dom.capture_snapshot") return { status: "succeeded", payload: { snapshot: page("Timetable", 0), structure: structuredClone(ROWS) } };
      if (command.actionType === "web.dom.next_page") return answer(command) as Awaited<ReturnType<WebLlmEvidenceGateway["executeAction"]>>;
      return { status: "succeeded", payload: { extracted: [{ name: "Night train" }], extraction: { recordCount: 1, pagesRead: 1, itemsSeen: 1, truncated: false, fieldNames: ["name"], missingFields: [] } } };
    }
  };
  const runtime = createCapturedRuntimeFixture(gateway);
  const detected = (await runtime.executeTool({ ...PROJECT, callId: "detect.1", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} })).evidence as WebLlmRepeatingStructure;
  const read = (await runtime.executeTool({ ...PROJECT, callId: "read.1", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: EXTRACT, parameters: { extractList: { handle: detected.extraction } }, consequences: [] } })).evidence as JsonObject;
  const moved = await runtime.executeTool({ ...PROJECT, callId: "next.1", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: READ_PERMITTED, value: { node: NEXT_PAGE, parameters: { nextPage: { list: detected.extraction } }, consequences: [] } });
  return { handle: detected.extraction, listKey: (read.read as JsonObject).listKey, moved, nextPages: sent.filter((type) => type === "web.dom.next_page").length };
}

test("a Next page's answer carries the listKey of the list it moved, the same its read carries, and what it said", async () => {
  const ended = await nextPageAfterRead(() => ({ status: "succeeded", payload: { nextPage: { outcome: "ended", stop: "control_absent" }, route: "ended" } }));
  assert.equal(ended.moved.effectApplied, true);
  assert.match(String(ended.listKey), /^list\./u);
  assert.deepEqual((ended.moved.evidence as JsonObject).listMove, { listKey: ended.listKey, verdict: "ended", said: "no control to its next page shows on the list's own page" });
  const moved = await nextPageAfterRead(() => ({ status: "succeeded", payload: { nextPage: { outcome: "moved", by: "next", page: 2 } } }));
  assert.deepEqual((moved.moved.evidence as JsonObject).listMove, { listKey: moved.listKey, verdict: "moved", said: "the list moved to page=2", place: "page=2" });
});

test("a Next page asked where its list is not is refused naming the list, never as a move whose outcome is uncertain", async () => {
  const absent = await nextPageAfterRead(() => ({
    status: "failed",
    payload: { nextPage: { outcome: "failed", stop: "list_vanished" } },
    failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { actual: "list_vanished: No item matching the list is on the page" }) as unknown as JsonObject
  }));
  assert.equal(absent.moved.effectApplied, false);
  assert.equal(absent.moved.resultCode, "web.action.rejected.target_not_found");
  assert.notEqual(absent.moved.resultReason, "outcome_uncertain");
  const evidence = absent.moved.evidence as JsonObject;
  assert.equal(evidence.code, "target_not_found");
  const detail = evidence.detail as JsonObject;
  assert.equal(detail.reason, "list_not_on_page");
  assert.equal(detail.target, absent.handle);
  assert.match(String(detail.next), new RegExp(`the list ${absent.handle.replace(".", "\.")} is not on this page`, "u"));
  assert.equal(Object.hasOwn(evidence, "listMove"), false, "a refused move settles nothing");
});
