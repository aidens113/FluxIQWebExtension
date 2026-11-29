// `resolvePlanNodeParameters`: the handles a model wrote into a plan node,
// made real through the runtime that showed them to it.
//
// What these rows are really proving:
// - a `selector` handle becomes the selector behind it -- the real one, which
//   the packet the model read never contained -- and a child frame's element
//   also names its frame. The node also carries its element's identity, which
//   `plan-node-identity.test.ts` covers; here it is only part of the expected
//   parameters;
// - an extraction handle becomes the request the detection kept, with the
//   plan's own bounds, held to the reader a dispatch is refused by;
// - a node with no handle is `unchanged`: a literal selector is never passed
//   off as resolved;
// - every way a handle cannot be made real refuses the node with a named code:
//   unknown, another Flow's, another project's, let go, ambiguous across pages,
//   misplaced, malformed, and in a different frame from the node -- followed by
//   where a handle of that kind goes, when the refusal is about where or how it
//   was written, and the position each reason applied at. The extraction
//   node's own placements and refusals are `extraction/tests/slot.test.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioActionConsequence } from "fluxiq/automation";
import { normalizeWebElementTarget as normalizeAutomationStudioElementTarget } from "../../../../target-normalization";
import { resolveAutomationNodeParameterValues } from "fluxiq/components/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { webAutomationOutputNodeId } from "../../../../output-nodes";
import { outputTargetFromPayload } from "../../../../output-nodes/targets";
import {
  createWebAutomationLlmEvidenceRuntime,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_INSPECT_TOOL_ID,
  WEB_LLM_PRESS_TOOL_ID,
  WEB_PLAN_HANDLE_ISSUE_CODES,
  type WebAutomationLlmEvidenceRuntime,
  type WebLlmRepeatingStructure,
  WEB_LLM_RUN_NODE_TOOL_ID
} from "../..";
import { CAPTURED_DETECTIONS } from "../../structure/tests/captured-detections";

const TYPE_NODE = webAutomationOutputNodeId("web.dom.type");
const CLICK_NODE = webAutomationOutputNodeId("web.dom.click");
const SELECT_NODE = webAutomationOutputNodeId("web.dom.select");
const EXTRACT_LIST_NODE = webAutomationOutputNodeId("web.dom.extract_list");
const NAVIGATE_NODE = webAutomationOutputNodeId("web.browser.navigate");
const SNAPSHOT_NODE = webAutomationOutputNodeId("web.dom.capture_snapshot");

const FORM_URL = "https://example.test/form";
const NAME_SELECTOR = 'input[name="name"]';
const nameField: JsonObject = { tagName: "input", selector: NAME_SELECTOR, inputType: "text", accessibleName: "Name", attributes: { name: "name", type: "text" } };
const submit: JsonObject = { tagName: "button", selector: "#submit", visibleText: "Submit" };
/** Who those two are, as a resolved node carries them. */
const NAME_IDENTITY: JsonObject = { tagName: "input", accessibleName: "Name", selector: NAME_SELECTOR, name: "name", attributes: { name: "name" } };
const SUBMIT_IDENTITY: JsonObject = { tagName: "button", visibleText: "Submit", selector: "#submit" };

/** A click node resolved onto a described control that has only a tag, a selector and its text. */
function clickResolvedTo(selector: string, tagName: string, visibleText: string) {
  return { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector, element: { tagName, visibleText, selector } } };
}

type Page = { url: string; elements: JsonObject[]; structure?: JsonValue };

/** A runtime whose page is whatever the test says it is now, answering every capture with it. */
function runtimeOver(page: () => Page, onAction: (actionType: string) => void = () => undefined): WebAutomationLlmEvidenceRuntime {
  return createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    structureDetectionSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      onAction(command.actionType);
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const current = page();
      const snapshot: JsonObject = { url: current.url, title: "Fixture", interactiveElements: current.elements };
      return { status: "succeeded", payload: current.structure === undefined ? { snapshot } : { snapshot, structure: current.structure } };
    },
  });
}

let calls = 0;
async function inspect(runtime: WebAutomationLlmEvidenceRuntime, flowId = "flow.one") {
  calls += 1;
  return await runtime.executeTool({ projectId: "project.one", flowId, callId: `call.inspect.${calls}`, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
}

async function resolve(runtime: WebAutomationLlmEvidenceRuntime, nodeDefinitionId: string, parameters: JsonObject, scope: { projectId?: string; flowId?: string } = {}) {
  return await runtime.resolvePlanNodeParameters({ projectId: scope.projectId ?? "project.one", flowId: scope.flowId ?? "flow.one", nodeDefinitionId, parameters, declaredConsequences: NOTHING_LASTING });
}

const EXTRACTION_HINT = "web.handle.expected.extract_list.handle_fields";
const TARGET_HINT = "web.handle.expected.target.handle_location";
/** The node that fits a control a refused node could not act on, as a refusal names it. */
const USE_CLICK = "web.handle.expected.node.web.output.dom-click";
const USE_SELECT = "web.handle.expected.node.web.output.dom-select";

function refusedWith(...issueCodes: string[]) {
  return { status: "refused", issueCodes };
}

/** A refusal for one reason at one position, with the placement it points to when it has one. */
function refusedAt(reason: string, position: string, hint?: string) {
  return refusedWith(reason, ...(hint ? [hint] : []), `${reason}:${position}`);
}

/**
 * These rows are about handles, not permission. Every step they stand for
 * declared that it causes nothing lasting, which is what a build writes for a
 * press that only reveals: `plan-step-permission.test.ts` holds the rest.
 */
const NOTHING_LASTING: readonly AutomationStudioActionConsequence[] = [];

test("a selector handle becomes the selector the exploration was shown, which the packet never held", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  const shown = await inspect(runtime);
  assert.equal(JSON.stringify(shown).includes(NAME_SELECTOR), false, "the model never saw the selector");
  assert.equal(JSON.stringify(shown).includes("#submit"), false);

  // The live failure this exists for: the model guessed `input[name="Name"]`. Given the handle instead, the plan gets the real one.
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t1" }, text: "Ada", timeoutMs: 5_000 }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: NAME_SELECTOR, text: "Ada", timeoutMs: 5_000, element: NAME_IDENTITY }
  });
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2", location: FORM_URL } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  // A node already naming the top frame keeps doing so.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2" }, browserFrameId: 0 }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", browserFrameId: 0, element: SUBMIT_IDENTITY } });
});

test("a handle written the old way, `target.N`, resolves to the element `tN` names (t223)", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  const shown = await inspect(runtime);
  // What the model is shown is only ever `tN`.
  assert.equal(JSON.stringify(shown).includes("target.1"), false);

  for (const [current, legacy] of [["t1", "target.1"], ["t2", "target.2"]] as const) {
    for (const slot of ["selector", "target", "element"] as const) {
      assert.deepEqual(await resolve(runtime, CLICK_NODE, { [slot]: { handle: legacy } }), await resolve(runtime, CLICK_NODE, { [slot]: { handle: current } }), `${slot}: ${legacy}`);
    }
    assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: legacy, location: FORM_URL } }), await resolve(runtime, CLICK_NODE, { selector: { handle: current, location: FORM_URL } }));
  }
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "target.2" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  // Two spellings of one handle name one element, so writing both in two slots is not ambiguous.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "target.2" }, selector: { handle: "t2" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  // A number nothing was given is unknown in either spelling.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "target.9" } }), refusedAt("web.handle.unknown", "selector"));
});

test("a target handle under the node's `target` or `element` parameter names its element as one under `selector` does", async () => {
  // The live refusal this exists for (`run-mu4vk93o-5f6675d7`): every web
  // element node lists a `target` parameter, the evidence names each element by
  // its `target`, and the model wrote the handle there on all three nodes. The
  // resolver accepted it only under `selector`, so each plan was refused
  // `web.handle.misplaced` and nothing was built.
  const planField: JsonObject = { tagName: "select", selector: 'select[name="plan"]', accessibleName: "Plan", attributes: { name: "plan" } };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit, planField] }));
  await inspect(runtime);

  assert.deepEqual(await resolve(runtime, TYPE_NODE, { target: { handle: "t1" }, text: "Ada" }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: NAME_SELECTOR, text: "Ada", element: NAME_IDENTITY }
  });
  const selected = await resolve(runtime, SELECT_NODE, { target: { handle: "t3", location: FORM_URL }, value: "team" });
  assert.equal(selected.status, "resolved");
  assert.equal(selected.status === "resolved" && selected.parameters.selector, 'select[name="plan"]');
  assert.equal(selected.status === "resolved" && selected.parameters.value, "team");
  assert.equal(selected.status === "resolved" && "target" in selected.parameters, false, "the handle's slot does not stay behind as an adapted target");
  // The handle is the authority on the element: a selector the model wrote beside it is replaced, as its `element` is.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "t2", location: FORM_URL }, selector: "button.guessed-submit" }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  // Both slots may name the element, only if they name the same one.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "t2" }, selector: { handle: "t2" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "t1" }, selector: { handle: "t2" } }), refusedAt("web.handle.ambiguous", "target"));
  // `element` names the element too, and was refused live on its own and beside a `selector` handle (the campaign after `run-mu4vs7j1-aca950d7`).
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { element: { handle: "t2" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2" }, element: { handle: "t2", location: FORM_URL } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { element: { handle: "t1" }, target: { handle: "t2" }, text: "Ada" }), refusedAt("web.handle.ambiguous", "element"));
  // It is a handle slot like `selector`, judged the same way.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "t9" } }), refusedAt("web.handle.unknown", "target"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { element: { handle: "extraction.1" } }), refusedAt("web.handle.misplaced", "element", EXTRACTION_HINT));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "extraction.1" } }), refusedAt("web.handle.misplaced", "target", EXTRACTION_HINT));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { handle: "t2", extra: true } }), refusedAt("web.handle.malformed", "target", TARGET_HINT));
  // Only on a node that has an element to name; and an adapted target that names no handle is not this resolver's.
  assert.deepEqual(await resolve(runtime, NAVIGATE_NODE, { url: "https://example.test/", target: { handle: "t1" } }), refusedAt("web.handle.misplaced", "target", TARGET_HINT));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: "#submit", target: { kind: "element", fingerprint: { tagName: "button" } } }), { status: "unchanged" });
});

test("a node with no handle is unchanged, and a literal selector is never passed off as resolved", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField] }));
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: 'input[name="Name"]', text: "Ada" }), { status: "unchanged" });
  assert.deepEqual(await resolve(runtime, CLICK_NODE, {}), { status: "unchanged" });
  assert.deepEqual(await resolve(runtime, "builtin.data.write-records", { records: [{ handle: "a-user-handle" }] }), { status: "unchanged" });
  // An unrecognisable `handle` outside a handle slot is not this resolver's to judge.
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: NAME_SELECTOR, text: { handle: "not-a-handle" } }), { status: "unchanged" });
});

// t203: Core reads a Run Output node's timeout off the node and defaults it to
// 5 s (`nodes/policy/action.ts`), which is what bounds its command. A recorded
// click is given 15 s on top of that to wait out a check that clears by itself;
// one a model wrote is given the same, by the same rule.
test("a Run Output click or navigation a model wrote carries the check allowance, handle or none", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField] }));
  await inspect(runtime);
  const click = { outputId: "web.dom.click", parameters: { selector: "#submit" } };
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", click), {
    status: "resolved",
    parameters: { outputId: "web.dom.click", parameters: { selector: "#submit", checkWaitMs: 15_000 }, timeoutMs: 20_000 }
  }, "Core's 5 s default and the 15 s allowance");
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", { ...click, timeoutMs: 8_000, failureRoute: "failed" }), {
    status: "resolved",
    parameters: { outputId: "web.dom.click", parameters: { selector: "#submit", checkWaitMs: 15_000 }, timeoutMs: 23_000, failureRoute: "failed" }
  }, "a timeout the model set keeps its value, with the allowance on top");
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", { outputId: "web.browser.navigate", parameters: { url: FORM_URL } }), {
    status: "resolved",
    parameters: { outputId: "web.browser.navigate", parameters: { url: FORM_URL, checkWaitMs: 15_000 }, timeoutMs: 20_000 }
  });
  // Resolved again, it carries the allowance once and has nothing left to change.
  const once = await resolve(runtime, "builtin.policy.action", click);
  assert.equal(once.status, "resolved");
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", (once as { parameters: JsonObject }).parameters), { status: "unchanged" });
  // An action that cannot land on a check is not given it.
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", { outputId: "web.dom.type", parameters: { selector: NAME_SELECTOR, text: "Ada" } }), { status: "unchanged" });
});

test("a click or navigation the build runs goes to the page with the check allowance, and so does a look; typing that sends nothing does not", async () => {
  const sent: Array<{ actionType: string; parameters: JsonObject }> = [];
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      sent.push({ actionType: command.actionType, parameters: command.parameters });
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      // Once Submit is pressed a status line says so, as a real form answers, so the press is never taken for one that changed nothing (t511).
      const submitted = sent.some((entry) => entry.actionType === "web.dom.click");
      const status = { tagName: "span", selector: "#status", visibleText: submitted ? "Submitted" : "Not submitted" };
      return { status: "succeeded", payload: { snapshot: { url: FORM_URL, title: "Fixture", interactiveElements: [nameField, submit, status] } } };
    }
  });
  const run = async (callId: string, node: string, parameters: JsonObject) =>
    await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node, parameters, consequences: [] } });
  await run("call.look", SNAPSHOT_NODE, {});
  const pressed = await run("call.press", CLICK_NODE, { selector: { handle: "t2" }, timeoutMs: 5_000 });
  await run("call.go", NAVIGATE_NODE, { url: FORM_URL });
  await run("call.type", TYPE_NODE, { selector: { handle: "t1" }, text: "Ada", timeoutMs: 5_000 });
  const click = sent.find((command) => command.actionType === "web.dom.click");
  assert.ok(click, "the press went out");
  assert.equal(click.parameters.checkWaitMs, 15_000);
  assert.equal(click.parameters.timeoutMs, 20_000, "the model's 5 s, with the 15 s allowance on top");
  assert.equal(sent.find((command) => command.actionType === "web.browser.navigate")?.parameters.checkWaitMs, 15_000);
  // A look the model asked for carries it too, so a check the page lands on is waited out or handed to the person (t885).
  for (const command of sent.filter((entry) => entry.actionType === "web.dom.capture_snapshot")) {
    assert.equal(command.parameters.checkWaitMs, 15_000, command.actionType);
  }
  assert.equal("checkWaitMs" in (sent.find((command) => command.actionType === "web.dom.type")?.parameters ?? {}), false, "typing that sends nothing");
  assert.equal(sent.find((command) => command.actionType === "web.dom.type")?.parameters.timeoutMs, 5_000);
  // What the step records is what the model wrote, not the allowance: the
  // Flow's own node adds it again when it runs (`output-nodes/native-runtime.ts`).
  assert.equal(JSON.stringify(pressed.draft ?? {}).includes("checkWaitMs"), false);
});

test("an extraction handle becomes the request the detection kept, with the plan's own bounds", async () => {
  const capture = CAPTURED_DETECTIONS["data-table-largest"];
  const runtime = runtimeOver(() => ({ url: capture.url, elements: [], structure: structuredClone(capture.structure) as JsonValue }));
  const detected = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.detect", toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
  const handle = (detected.evidence as WebLlmRepeatingStructure).extraction;
  const item = capture.structure.ok ? capture.structure.proposal.item : "";
  assert.equal(JSON.stringify(detected).includes(item), false, "the model never saw the item selector");

  const resolved = await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle, minItems: 0 }, timeoutMs: 20_000 });
  assert.equal(resolved.status, "resolved");
  if (resolved.status !== "resolved") return;
  // With no columns named the read is every detected column, and since t982 (ba64bbf1c) the
  // record output carries the read's full schema; with no view named, every column is the answer.
  assert.deepEqual(resolved.parameters, {
    extractList: {
      item,
      fields: {
        product: { kind: "column", header: "Product", required: false },
        category: { kind: "column", header: "Category", required: false },
        price: { kind: "column", header: "Price", required: false },
        stock: { kind: "column", header: "Stock", required: false }
      },
      minItems: 0
    },
    timeoutMs: 20_000,
    recordOutput: {
      datasetId: "extracted-list-product-category-price-stock:fd56bf19276d666f",
      recordsPath: "result.extracted",
      schema: {
        schemaVersion: "0.1",
        fields: [
          { id: "product", label: "Product", valueType: "string", required: false },
          { id: "category", label: "Category", valueType: "string", required: false },
          { id: "price", label: "Price", valueType: "string", required: false },
          { id: "stock", label: "Stock", valueType: "string", required: false }
        ]
      },
      writeMode: "append",
      label: "Extracted list: product, category, price, stock",
      process: { minRows: 0 }
    }
  });
  assert.deepEqual((await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle, maxItems: 50 } })).status, "resolved");

  // Bounds the page would refuse, or clamp, are refused here instead.
  const malformed: Array<[JsonObject, string]> = [
    // An unreadable `minItems` is dropped by the request reader rather than
    // refusing the request, so the resolver's own check names the member.
    [{ handle, minItems: -1 }, "extractList.minItems"],
    [{ handle, maxItems: 0 }, "extractList.maxItems"],
    [{ handle, minItems: 20, maxItems: 10 }, "extractList.minItems"],
    [{ handle, fields: {} }, "extractList.fields"],
    [{ handle: 7 }, "extractList.handle"]
  ];
  for (const [extractList, position] of malformed) {
    assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList }), refusedAt("web.handle.malformed", position, EXTRACTION_HINT), JSON.stringify(extractList));
  }
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle }, }, { flowId: "flow.two" }), refusedAt("web.handle.unknown", "extractList"));
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle: "extraction.999" } }), refusedAt("web.handle.unknown", "extractList"));
  // A literal request written after the list was detected can only be a guess at selectors the model was never shown.
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { item: "tr", fields: { name: "td" } } }), refusedAt("web.handle.extraction_required", "extractList", EXTRACTION_HINT));
});

test("a let-go extraction handle is stale", async () => {
  const capture = CAPTURED_DETECTIONS["infinite-feed-largest"];
  const runtime = runtimeOver(() => ({ url: capture.url, elements: [], structure: structuredClone(capture.structure) as JsonValue }));
  const handles: string[] = [];
  for (let index = 0; index < 17; index += 1) {
    const result = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: `call.detect.${index}`, toolId: WEB_LLM_DETECT_STRUCTURE_TOOL_ID, value: {} });
    handles.push((result.evidence as WebLlmRepeatingStructure).extraction);
  }
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle: handles[0]! } }), refusedAt("web.handle.stale", "extractList"));
  const newest = await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle: handles[16]! } });
  assert.equal(newest.status, "resolved");
  // The read reads one page: the feed's detected scroll stays behind the handle, for Next page (S4).
  assert.equal(newest.status === "resolved" && "paginate" in (newest.parameters.extractList as JsonObject), false);
});

test("handles are resolved per page and numbered per Flow: a recapture replaces a page, and no bare handle names two controls", async () => {
  let page: Page = { url: "https://example.test/a", elements: [{ tagName: "button", selector: "#first", visibleText: "First" }] };
  const runtime = runtimeOver(() => page);
  await inspect(runtime);
  // A recapture of the same page is the model's new view of it -- but a
  // control it does not still hold is not quietly replaced by whatever now
  // stands where it stood. #first is gone, so its handle names nothing, and
  // #renamed is a control this Flow has not addressed before, so it is given a
  // number the Flow has never spent (see stable-handles.ts).
  page = { url: "https://example.test/a", elements: [{ tagName: "button", selector: "#renamed", visibleText: "Renamed" }] };
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" } }), refusedAt("web.handle.unknown", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2" } }), clickResolvedTo("#renamed", "button", "Renamed"));

  // Another page's control is given its own number, even at the same selector,
  // and both resolve bare: the plan writes them bare.
  page = { url: "https://example.test/b", elements: [{ tagName: "button", selector: "#renamed", visibleText: "Renamed" }] };
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t3" } }), clickResolvedTo("#renamed", "button", "Renamed"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2" } }), clickResolvedTo("#renamed", "button", "Renamed"));

  // A third page's control is another number again: nothing is ambiguous bare,
  // and a location beside a handle confirms the page that issued it.
  page = { url: "https://example.test/c", elements: [{ tagName: "a", selector: "#other", visibleText: "Other" }] };
  await inspect(runtime);
  for (const handle of ["t2", "t3", "t4"]) {
    assert.equal((await resolve(runtime, CLICK_NODE, { selector: { handle } })).status, "resolved", handle);
  }
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t4" } }), clickResolvedTo("#other", "a", "Other"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t4", location: "https://example.test/c" } }), clickResolvedTo("#other", "a", "Other"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2", location: "https://example.test/a" } }), clickResolvedTo("#renamed", "button", "Renamed"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t4", location: "https://example.test/never" } }), refusedAt("web.handle.unknown", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2", location: "https://example.test/c" } }), refusedAt("web.handle.unknown", "selector"));

  // A page let go by the bounded store makes its handles stale, by location and bare.
  for (let index = 0; index < 8; index += 1) {
    page = { url: `https://example.test/more/${index}`, elements: [{ tagName: "button", selector: "#other", visibleText: "Other" }] };
    await inspect(runtime);
  }
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2", location: "https://example.test/a" } }), refusedAt("web.handle.stale", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t3" } }), refusedAt("web.handle.stale", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t12" } }), clickResolvedTo("#other", "button", "Other"));
});

test("a handle is this project and Flow's alone, and a reveal's recapture is what the plan resolves against", async () => {
  const more: JsonObject = { tagName: "button", selector: "#more", visibleText: "More", attributes: { "aria-expanded": "false" } };
  let expanded = false;
  const runtime = runtimeOver(
    () => ({ url: FORM_URL, elements: expanded ? [more, nameField] : [more] }),
    (actionType) => { if (actionType === "web.dom.click") expanded = true; }
  );
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" } }, { flowId: "flow.two" }), refusedAt("web.handle.unknown", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" } }, { projectId: "project.two" }), refusedAt("web.handle.unknown", "selector"));

  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" } }), refusedAt("web.handle.unknown", "selector"));
  const revealed = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.reveal", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.equal(revealed.resultCode, "web.action.succeeded");
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: NAME_SELECTOR, element: NAME_IDENTITY } });
});

test("a misplaced or malformed handle refuses the whole node, by name", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  await inspect(runtime);
  // A target handle goes in an element node's selector; on the extraction node any handle was meant for its list.
  const misplaced: Array<[string, JsonObject, string, string]> = [
    [TYPE_NODE, { selector: NAME_SELECTOR, text: { handle: "t1" } }, "text", TARGET_HINT],
    [NAVIGATE_NODE, { url: { handle: "t1" } }, "url", TARGET_HINT],
    [SNAPSHOT_NODE, { selector: { handle: "t1" } }, "selector", TARGET_HINT],
    [EXTRACT_LIST_NODE, { selector: { handle: "t1" } }, "selector", EXTRACTION_HINT],
    [EXTRACT_LIST_NODE, { extractList: { item: { handle: "t1" }, fields: { name: "td" } } }, "extractList.item", EXTRACTION_HINT],
    [CLICK_NODE, { selector: { handle: "extraction.1" } }, "selector", EXTRACTION_HINT],
    ["builtin.policy.action", { outputId: "web.dom.click", parameters: { selector: { handle: "t2" } }, recordOutput: { handle: "t1" } }, "recordOutput", TARGET_HINT]
  ];
  for (const [node, parameters, position, hint] of misplaced) {
    assert.deepEqual(await resolve(runtime, node, parameters), refusedAt("web.handle.misplaced", position, hint), `${node} ${JSON.stringify(parameters)}`);
  }
  // An element's own handle as the list's is one element read as a one-row table (t903): bound as the node's target
  // would be, refused as that is where it names nothing.
  // Its record output carries the one column's schema and keeps the one row in it (t982, ba64bbf1c).
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle: "t2", fields: { label: "text" } } }), {
    status: "resolved",
    parameters: {
      extractList: { item: "#submit", fields: { label: { selector: ":scope", kind: "text" } }, selection: { version: 1, limit: 1 } },
      recordOutput: {
        datasetId: "extracted-list-label:b65a6e49cb8ba4d7",
        recordsPath: "result.extracted",
        schema: { schemaVersion: "0.1", fields: [{ id: "label", label: "label", valueType: "string", required: true }] },
        writeMode: "append",
        label: "Extracted list: label",
        process: { columns: ["label"] }
      }
    }
  });
  assert.deepEqual(await resolve(runtime, EXTRACT_LIST_NODE, { extractList: { handle: "t9" } }), refusedAt("web.handle.unknown", "extractList.handle"));
  // Core's Run Output node runs its payload as the named web output, so a handle there is resolved as that output's node resolves it.
  assert.deepEqual(await resolve(runtime, "builtin.policy.action", { outputId: "web.dom.click", parameters: { selector: { handle: "t2" } } }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    // It is a click, so it also carries the check allowance (`actions/check-wait.ts`).
    parameters: { outputId: "web.dom.click", parameters: { selector: "#submit", element: SUBMIT_IDENTITY, checkWaitMs: 15_000 }, timeoutMs: 20_000 }
  });
  const malformed: JsonObject[] = [
    { selector: { handle: "target.x" } },
    // Past the widest number a Flow issues (`stable-handles.ts`): six digits.
    { selector: { handle: "t1000000" } },
    { selector: { handle: "t0" } },
    // The old spelling is read over the same numbers, and no others.
    { selector: { handle: "target.0" } },
    { selector: { handle: "target.1000000" } },
    { selector: { handle: "tx" } },
    { selector: { handle: 5 } },
    { selector: { handle: "t1", extra: true } },
    { selector: { handle: "t1", location: 3 } },
    { selector: { handle: "t1", location: "" } }
  ];
  for (const parameters of malformed) {
    assert.deepEqual(await resolve(runtime, CLICK_NODE, parameters), refusedAt("web.handle.malformed", "selector", TARGET_HINT), JSON.stringify(parameters));
  }
  // Nothing of a refused node is resolved, and every reason is named once, in a fixed order, before where each applied.
  assert.deepEqual(
    await resolve(runtime, TYPE_NODE, { selector: { handle: "t9" }, text: { handle: "t1" } }),
    refusedWith("web.handle.misplaced", "web.handle.unknown", TARGET_HINT, "web.handle.unknown:selector", "web.handle.misplaced:text")
  );
  assert.deepEqual([...WEB_PLAN_HANDLE_ISSUE_CODES], [
    "web.handle.malformed",
    "web.handle.misplaced",
    "web.handle.not_a_handle",
    "web.handle.required",
    "web.handle.unknown",
    "web.handle.renumbered_by_reload",
    "web.handle.stale",
    "web.handle.ambiguous",
    "web.handle.not_unique",
    "web.handle.frame_mismatch",
    "web.handle.unknown_field",
    "web.handle.extraction_required",
    "web.handle.not_a_control",
    "web.handle.wrong_control",
    "web.handle.not_a_field",
    EXTRACTION_HINT,
    "web.handle.expected.extract_list.next_page",
    "web.handle.expected.extract_list.same_as",
    "web.handle.expected.extract_list.field_key",
    "web.handle.expected.next_page.list_control",
    TARGET_HINT,
    USE_CLICK,
    USE_SELECT,
    ...["text", "heading", "link", "button", "select", "checkbox", "radio", "switch", "toggle", "tab",
      "menuitem", "option", "slider", "treeitem", "img", "clickable", "dialog", "layer", "file_input"].map((kind) => `web.handle.target_kind.${kind}`),
    "web.handle.target_kind.listbox",
    "web.handle.target_kind.combobox",
    "web.handle.unidentifiable"
  ]);
});

test("a handle naming a control this step cannot act on refuses the node here, not on the page", async () => {
  // Live, a created Flow chose an option in a button and the run failed at
  // verification with "expected a select element to choose value 5 in, actual
  // the target is a <button>" (`run-mu6cedna-3dd46e49`). The packet named both
  // controls' tags, so the mistake was correctable while the evidence was
  // still in front of the model.
  const chooser: JsonObject = { tagName: "select", selector: "#band", accessibleName: "Price band" };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [submit, chooser] }));
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t1" }, value: "5" }), refusedAt("web.handle.wrong_control", "selector", USE_CLICK));
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t2" }, value: "5" }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: "#band", value: "5", element: { tagName: "select", accessibleName: "Price band", selector: "#band" } }
  });
  // Entering text into something that can never hold any is refused the same way.
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t1" }, text: "Ada" }), refusedAt("web.handle.wrong_control", "selector", USE_CLICK));
  // A click names no kind of control, so nothing here constrains it.
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
});

test("a refusal for the wrong control names the node that acts on it, and only when the control's kind says which", async () => {
  // Live, a store chooser's "Set as my store" button was handed to the choice
  // node five times in one build and never pressed (`run-munnq7vz-98c3481c`):
  // the refusal said the node did not fit and nothing said which one did. The
  // handle was right, so the refusal names the node, and the same handle
  // resolves on it.
  const setStore: JsonObject = { tagName: "button", selector: "#store-7 button", visibleText: "Set as my store", attributes: { type: "button" } };
  const chooser: JsonObject = { tagName: "select", selector: "#band", accessibleName: "Price band" };
  const listOption: JsonObject = { tagName: "li", role: "option", selector: "#store-list li", accessibleName: "Millbrook" };
  const nativeOption: JsonObject = { tagName: "option", selector: "#band option", visibleText: "Under 5" };
  const unknown: JsonObject = { tagName: "x-store-card", selector: "x-store-card", accessibleName: "Store" };
  const checkbox: JsonObject = { tagName: "input", inputType: "checkbox", selector: "#pickup", accessibleName: "Pickup", attributes: { type: "checkbox" } };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [setStore, chooser, listOption, nativeOption, unknown, checkbox] }));
  const shown = await inspect(runtime);
  const published = (shown.evidence as { pageView: { lines: Array<{ key: string }> } }).pageView.lines;
  assert.equal(published.some((line) => line.key === "t5"), false, "the unsupported custom element was not published");
  assert.equal(published.some((line) => line.key === "t6"), true, "the checkbox remains a published wrong-control case");

  // The choice node on a button: dom-click, at the slot the handle was written in.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { target: { handle: "t1" }, value: "Millbrook" }), refusedAt("web.handle.wrong_control", "target", USE_CLICK));
  // And the call it names, with the same handle, is one the resolver makes real.
  const pressed = await resolve(runtime, CLICK_NODE, { target: { handle: "t1" } });
  assert.equal(pressed.status, "resolved", JSON.stringify(pressed));
  // The choice node on a select still resolves: nothing is named where nothing was refused.
  assert.equal((await resolve(runtime, SELECT_NODE, { selector: { handle: "t2" }, value: "5" })).status, "resolved");
  // A text-entry node on a button names dom-click; on a select, dom-select.
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t1" }, text: "Ada" }), refusedAt("web.handle.wrong_control", "selector", USE_CLICK));
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" }, text: "Ada" }), refusedAt("web.handle.wrong_control", "selector", USE_SELECT));
  // A role says it is pressed, whatever element carries it; so does an input type.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t3" }, value: "x" }), refusedAt("web.handle.wrong_control", "selector", USE_CLICK));
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t6" }, value: "x" }), refusedAt("web.handle.wrong_control", "selector", USE_CLICK));
  // A native option is chosen through its select, a different handle, so it
  // names nothing; neither does an element whose tag says nothing here knows.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t4" }, value: "x" }), refusedAt("web.handle.wrong_control", "selector"));
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { selector: { handle: "t5" }, value: "x" }), refusedAt("web.handle.unknown", "selector"));
  // Through Core's Run Output node the payload is refused the same way, at its own position.
  assert.deepEqual(
    await resolve(runtime, "builtin.policy.action", { outputId: "web.dom.select", parameters: { target: { handle: "t1" }, value: "x" } }),
    refusedWith("web.handle.wrong_control", USE_CLICK, "web.handle.wrong_control:parameters.target")
  );
});

test("a choice step on a scripted listbox or combobox is refused with what it is, never as a bare wrong control", async () => {
  // Live, an open scripted list -- a `div role="listbox"` the page view prints
  // as `select` -- was handed to the choice node, refused with only
  // `wrong_control`, and the repeat guard ended the build
  // (`run-mv6qrcdu-a31b44b8`, step 0060). A choice node chooses only in a
  // native `<select>`; a scripted list is chosen from by pressing its option,
  // and a scripted combobox is pressed open first. The refusal says which kind
  // the element is, so the next call is a press, not the same choice again.
  const opener: JsonObject = { tagName: "div", role: "combobox", selector: "#colour", accessibleName: "Colour" };
  const list: JsonObject = { tagName: "div", role: "listbox", selector: "#colour-list" };
  const choice: JsonObject = { tagName: "div", role: "option", selector: "#colour-list div", accessibleName: "Blue" };
  const typedCombo: JsonObject = { tagName: "input", role: "combobox", inputType: "text", selector: "#town", accessibleName: "Town", attributes: { type: "text" } };
  const nativeList: JsonObject = { tagName: "select", role: "listbox", selector: "#sizes", accessibleName: "Sizes" };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [opener, list, choice, typedCombo, nativeList] }));
  await inspect(runtime);

  // The list itself: its kind, and no node to repeat on the same handle -- the press belongs on an option's own handle.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { target: { handle: "t2" }, value: "blue" }),
    refusedWith("web.handle.wrong_control", "web.handle.target_kind.listbox", "web.handle.wrong_control:target"));
  // The closed opener: pressed with the same handle, and its kind.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { target: { handle: "t1" }, value: "blue" }),
    refusedWith("web.handle.wrong_control", USE_CLICK, "web.handle.target_kind.combobox", "web.handle.wrong_control:target"));
  // The option the refusal points to is pressed on its own handle.
  assert.equal((await resolve(runtime, CLICK_NODE, { target: { handle: "t3" } })).status, "resolved");
  // A combobox the person types into is not called a scripted one; a native select with a list role is still chosen in.
  assert.deepEqual(await resolve(runtime, SELECT_NODE, { target: { handle: "t4" }, value: "x" }), refusedAt("web.handle.wrong_control", "target"));
  assert.equal((await resolve(runtime, SELECT_NODE, { target: { handle: "t5" }, value: "s" })).status, "resolved");
});

test("a selector the page gave to several controls is refused rather than acted on at the first of them", async () => {
  // What the real product catalog does: every card's link is captured under one selector.
  const link = (name: string): JsonObject => ({ tagName: "a", selector: '[data-testid="product-link"]', accessibleName: name, attributes: { href: `/p/${name}`, "data-testid": "product-link" } });
  let page: Page = { url: "https://example.test/catalog", elements: [submit, link("one"), link("two")] };
  const runtime = runtimeOver(() => page);
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t3" } }), refusedAt("web.handle.not_unique", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2", location: "https://example.test/catalog" } }), refusedAt("web.handle.not_unique", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" } }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: "#submit", element: SUBMIT_IDENTITY } });
  // A page that describes the link alone does not make the other page's shared
  // selector unique; its own link is its own control, with a number of its own.
  page = { url: "https://example.test/other", elements: [submit, link("one")] };
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t2" } }), refusedAt("web.handle.not_unique", "selector"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t5", location: "https://example.test/other" } }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: '[data-testid="product-link"]', element: { tagName: "a", accessibleName: "one", selector: '[data-testid="product-link"]', testId: "product-link", attributes: { "data-testid": "product-link" } } }
  });
  // In another frame, the same selector is a different address.
  const framedLink: JsonObject = { tagName: "a", selector: 'frame[4] >> [data-testid="product-link"]', accessibleName: "framed", attributes: { href: "/p/framed", "data-testid": "product-link", "data-fluxiq-frame-id": "4" } };
  page = { url: "https://example.test/framed", elements: [link("top"), framedLink] };
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t7", location: "https://example.test/framed" } }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: '[data-testid="product-link"]', element: { tagName: "a", accessibleName: "framed", selector: '[data-testid="product-link"]', testId: "product-link", attributes: { "data-testid": "product-link" } }, browserFrameId: 4 }
  });
});

test("a child frame's element names its frame, and a node naming another frame is refused", async () => {
  const framed: JsonObject = { tagName: "input", selector: `frame[7] >> ${NAME_SELECTOR}`, inputType: "text", accessibleName: "Name", attributes: { name: "name", type: "text", "data-fluxiq-frame-id": "7" } };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [submit, framed] }));
  await inspect(runtime);
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" }, text: "Ada" }), {
    status: "resolved", controlIntent: { intent: "neutral" },
    parameters: { selector: NAME_SELECTOR, text: "Ada", element: NAME_IDENTITY, browserFrameId: 7 }
  });
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" }, browserFrameId: 7 }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { selector: NAME_SELECTOR, browserFrameId: 7, element: NAME_IDENTITY } });
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" }, browserFrameId: 3 }), refusedAt("web.handle.frame_mismatch", "browserFrameId"));
  assert.deepEqual(await resolve(runtime, TYPE_NODE, { selector: { handle: "t2" }, browserFrameId: 0 }), refusedAt("web.handle.frame_mismatch", "browserFrameId"));
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { selector: { handle: "t1" }, browserFrameId: 7 }), refusedAt("web.handle.frame_mismatch", "browserFrameId"));
});

// B4: a Flow input retains a concrete opaque test handle in its state fallback.
// Resolution must preserve the runtime binding while replacing only that fallback.
test("a bound target resolves its test fallback without persisting a handle or freezing the Flow input", async () => {
  const actions:string[]=[];
  const runtime=runtimeOver(()=>({url:FORM_URL,elements:[nameField,submit]}), action=>actions.push(action));
  await inspect(runtime);actions.length=0;
  const target={$state:{path:"chosenControl",fallback:{handle:"t2"}}};
  assert.deepEqual(await resolve(runtime,CLICK_NODE,{target}),{status:"resolved",controlIntent:{intent:"neutral"},parameters:{target:{$state:{path:"chosenControl",fallback:{selector:"#submit",element:SUBMIT_IDENTITY}}}}});
  assert.deepEqual(actions,[],"plan resolution does not dispatch a live action");
});

test("a bound target honors an alternate runtime control through actual Core normalization without old global identity", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  await inspect(runtime);
  const result = await resolve(runtime, CLICK_NODE, { target: { $state: { path: "chosenControl", fallback: { handle: "t2" } } } });
  assert.equal(result.status, "resolved");
  if (result.status !== "resolved") return;
  const alternate = { selector: "#alternate", element: { tagName: "button", visibleText: "Alternate", selector: "#alternate" } };
  for (const [state, expected] of [[{}, SUBMIT_IDENTITY], [{ chosenControl: alternate }, alternate.element]] as const) {
    const resolved = resolveAutomationNodeParameterValues(result.parameters, state);
    assert.deepEqual(resolved.missingPaths, []);
    assert.equal("selector" in resolved.values, false);
    assert.equal("element" in resolved.values, false);
    const normalized = normalizeAutomationStudioElementTarget(resolved.values.target, { source: "runtime" });
    assert.ok(normalized);
    const dispatched = outputTargetFromPayload({ ...resolved.values, target: normalized as unknown as JsonObject });
    assert.deepEqual(dispatched?.element, expected);
    assert.equal(dispatched?.selector, expected.selector);
  }
  assert.equal(JSON.stringify(result).includes('"handle"'), false);
});

test("a bound target preserves agreement with other observed target slots and refuses disagreement or conflicting literals", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  await inspect(runtime);
  const target = { $state: { path: "chosenControl", fallback: { handle: "t2" } } };
  const expected = { status: "resolved", controlIntent: { intent: "neutral" }, parameters: { target: { $state: { path: "chosenControl", fallback: { selector: "#submit", element: SUBMIT_IDENTITY } } } } };
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target, selector: { handle: "t2" }, element: { handle: "t2" } }), expected);
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target, selector: "#submit", element: {
    selector: "#submit", visibleText: "Submit", tagName: "button"
  } }), expected, "agreeing literal identity key order is immaterial");
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target, selector: { handle: "t1" } }), refusedAt("web.handle.ambiguous", "target"));
  assert.equal((await resolve(runtime, CLICK_NODE, { target, selector: "#unrelated" })).status, "refused");
  assert.equal((await resolve(runtime, CLICK_NODE, { target, element: { tagName: "button", visibleText: "Other", selector: "#other" } })).status, "refused");
});

test("bound target grammar does not authorize malformed or foreign nested handles or unsupported bound selector and element slots", async () => {
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, submit] }));
  await inspect(runtime);
  const fallback = { handle: "t2" };
  for (const target of [
    { $state: { path: "", fallback } }, { $state: { path: 7, fallback } },
    { $state: { path: "chosenControl", fallback, extra: true } },
    { $state: { path: "chosenControl", fallback }, extra: true },
    { $state: { path: "chosenControl", fallback: { ...fallback, extra: { handle: "t1" } } } },
    { $state: { path: "chosenControl", fallback: { nested: fallback } } }
  ]) assert.equal((await resolve(runtime, CLICK_NODE, { target })).status, "refused");
  for (const slot of ["selector", "element", "text"]) {
    const result = await resolve(runtime, CLICK_NODE, { [slot]: { $state: { path: "chosenControl", fallback } } });
    assert.equal(result.status, "refused");
  }
  assert.equal((await resolve(runtime, CLICK_NODE, { target: { $state: { path: "chosenControl", fallback: { handle: "t999" } } } })).status, "refused");
  assert.equal((await resolve(runtime, SELECT_NODE, { target: { $state: { path: "chosenControl", fallback } }, value: "1" })).status, "refused");
  assert.equal((await resolve(runtime, CLICK_NODE, { target: { $state: { path: "chosenControl", fallback } }, foreign: { handle: "t1" } })).status, "refused");
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target: { $state: { path: "chosenControl" } } }), { status: "unchanged" });
  assert.deepEqual(resolveAutomationNodeParameterValues({ target: { $state: { path: "chosenControl" } } }, {}), {
    values: {}, missingPaths: ["chosenControl"]
  });
});

test("a bound target cannot use another project or Flow's handle or a stale captured page", async () => {
  let page: Page = { url: FORM_URL, elements: [nameField, submit] };
  const runtime = runtimeOver(() => page);
  await inspect(runtime);
  const target = { $state: { path: "chosenControl", fallback: { handle: "t2" } } };
  for (const scope of [{ flowId: "flow.other" }, { projectId: "project.other" }]) {
    const result = await resolve(runtime, CLICK_NODE, { target }, scope);
    assert.equal(result.status, "refused");
    assert.ok(result.status === "refused" && result.issueCodes.includes("web.handle.unknown"));
  }
  for (let index = 0; index < 8; index += 1) {
    page = { url: `https://example.test/other/${index}`, elements: [submit] };
    await inspect(runtime);
  }
  const stale = await resolve(runtime, CLICK_NODE, { target });
  assert.equal(stale.status, "refused");
  assert.ok(stale.status === "refused" && stale.issueCodes.includes("web.handle.stale"));
});

test("a bound child-frame target retains observed frame authority and refuses conflicting or malformed declarations", async () => {
  const framed: JsonObject = { tagName: "button", selector: "frame[7] >> #submit", visibleText: "Submit", attributes: {
    "data-fluxiq-frame-id": "7", "data-fluxiq-frame-url": "https://example.test/embed/form?private=fixture"
  } };
  const runtime = runtimeOver(() => ({ url: FORM_URL, elements: [nameField, framed] }));
  await inspect(runtime);
  const target = { $state: { path: "chosenControl", fallback: { handle: "t2" } } };
  assert.deepEqual(await resolve(runtime, CLICK_NODE, { target }), { status: "resolved", controlIntent: { intent: "neutral" }, parameters: {
    target: { $state: { path: "chosenControl", fallback: { selector: "#submit", element: SUBMIT_IDENTITY } } },
    browserFrameId: 7, browserFrameUrlPath: "/embed/form"
  } });
  for (const frame of [0, 3, "7", -1]) assert.equal((await resolve(runtime, CLICK_NODE, { target, browserFrameId: frame })).status, "refused");
  assert.equal((await resolve(runtime, CLICK_NODE, { target, browserFrameUrlPath: "/other" })).status, "refused");
  assert.equal((await resolve(runtime, CLICK_NODE, { target, selector: { handle: "t1" } })).status, "refused");
});
