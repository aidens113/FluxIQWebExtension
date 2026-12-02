// t1122: a host restarted mid-build keeps the handles its model was shown, with their numbering
// (`../memory.ts`), so it neither refuses a printed handle nor lets a saved one press another control.
//
// The page starts as [Keep, Delete]. Pressing Keep removes it and adds Archive above Delete, so the model has been
// shown Keep, Delete and Archive under three numbers. Numbered afresh, the page after the restart would give Archive
// the number Keep had: a printed set read back without its numbering would then press Archive for Keep.

import assert from "node:assert/strict";
import test from "node:test";
import { runWithAutomationStudioEvidenceBuildScope } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { createWebAutomationLlmEvidenceRuntime, WEB_LLM_RUN_NODE_TOOL_ID, type WebLlmEvidenceGateway } from "../../..";
import { shownHandle } from "../../../page-view/tests/shown-page-lines";
import { coreBuildStateStore } from "../../build-state/tests/core-store";

const PROJECT = { projectId: "project.archive", flowId: "flow.archive" };
const BUILD = "build.archive";
const PAGE = "https://records.test/items/42";
const CLICK = "web.output.dom-click";
const SNAPSHOT = "web.output.dom-capture_snapshot";
const PERMITTED = async () => ({ permitted: true as const });
type Runtime = ReturnType<typeof createWebAutomationLlmEvidenceRuntime>;

/** The record page, shared by both processes as the browser is: what a click changes stays changed across the restart. */
function recordPage() {
  const state = { kept: true, clicked: [] as string[] };
  const button = (selector: string, words: string, row: number): JsonObject => ({ tagName: "button", selector, visibleText: words, accessibleName: words, bounds: { x: 10, y: 10 + row * 30, width: 120, height: 24 } });
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.click") {
        state.clicked.push(String(command.parameters.selector ?? (command.parameters.target as JsonObject | undefined)?.selector ?? ""));
        state.kept = false;
        return { status: "succeeded", payload: { validation: { status: "passed", expected: "the press lands", actual: "it landed" }, url: PAGE } };
      }
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const elements = state.kept ? [button("#keep", "Keep", 0), button("#delete", "Delete", 1)] : [button("#archive", "Archive", 0), button("#delete", "Delete", 1)];
      return { status: "succeeded", payload: { snapshot: { url: PAGE, title: "Record 42", viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }, interactiveElements: elements } } };
    }
  };
  return { gateway, state };
}

function call(runtime: Runtime, callId: string, value: JsonObject, opening?: "fresh") {
  return runWithAutomationStudioEvidenceBuildScope(opening ? { ...PROJECT, buildId: BUILD, opening } : { ...PROJECT, buildId: BUILD },
    () => runtime.executeTool({ ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: PERMITTED, value }));
}

const press = (runtime: Runtime, callId: string, handle: string) => call(runtime, callId, { node: CLICK, parameters: { target: { handle } }, consequences: [] });

/** Before the restart: the page is shown, Keep is pressed, and the page it leaves shows Archive. */
async function shownBeforeRestart(page: ReturnType<typeof recordPage>, store: ReturnType<typeof coreBuildStateStore>) {
  const before = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store);
  const opened = await call(before, "call.opening", { node: SNAPSHOT, parameters: {}, consequences: [] }, "fresh");
  const keep = shownHandle(opened.evidence, "Keep");
  const pressed = await press(before, "call.keep", keep);
  assert.equal(pressed.resultCode, "web.action.succeeded", JSON.stringify(pressed.evidence).slice(0, 300));
  return { keep, archive: shownHandle(pressed.evidence, "Archive"), delete: shownHandle(pressed.evidence, "Delete") };
}

test("a restarted host presses a handle its model was shown before the restart at once, on the same control", async () => {
  const page = recordPage();
  const store = coreBuildStateStore();
  const shown = await shownBeforeRestart(page, store);
  page.state.clicked.length = 0;

  const after = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store);
  const archived = await press(after, "call.archive", shown.archive);
  assert.equal(archived.resultCode, "web.action.succeeded", `no refusal for a printed handle: ${JSON.stringify(archived.evidence).slice(0, 300)}`);
  // A press that changed nothing is pressed once more before it is said to have had no effect (`../../press-effect/`),
  // so the stub, whose page a second click does not change, sees Archive pressed more than once; never anything else.
  assert.ok(page.state.clicked.length > 0);
  assert.deepEqual(new Set(page.state.clicked), new Set(["#archive"]));
  assert.equal(shownHandle(archived.evidence, "Delete"), shown.delete, "every control keeps its number across the restart");
});

test("a handle saved before the restart never presses another control: the one whose control is gone is refused", async () => {
  const page = recordPage();
  const store = coreBuildStateStore();
  const shown = await shownBeforeRestart(page, store);
  page.state.clicked.length = 0;

  const after = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store);
  const gone = await press(after, "call.keep-again", shown.keep);
  assert.equal(gone.effectApplied, false);
  assert.match(String(gone.resultCode), /^web\.action\.rejected\./u);
  assert.deepEqual(page.state.clicked, [], "nothing was pressed, Archive least of all");
  assert.notEqual(shownHandle(gone.evidence, "Archive"), shown.keep, "Archive never takes Keep's number");
});

/** A long record page: `count` buttons, each its own words, so the page's printed numbering passes 64 KiB. */
function longPage(count: number) {
  const clicked: string[] = [];
  const words = (index: number) => `Open record ${index} of the archive with its full history and every attachment kept beside it`;
  const button = (index: number): JsonObject => ({ tagName: "button", selector: `#record-${index}`, visibleText: words(index), accessibleName: words(index), bounds: { x: 10, y: 10 + index * 30, width: 600, height: 24 } });
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.click") {
        clicked.push(String(command.parameters.selector ?? (command.parameters.target as JsonObject | undefined)?.selector ?? ""));
        return { status: "succeeded", payload: { validation: { status: "passed", expected: "the press lands", actual: "it landed" }, url: PAGE } };
      }
      if (command.actionType !== "web.dom.capture_snapshot") return { status: "succeeded" };
      const elements = Array.from({ length: count }, (_unused, index) => button(index));
      return { status: "succeeded", payload: { snapshot: { url: PAGE, title: "Archive", viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }, interactiveElements: elements } } };
    }
  };
  return { gateway, clicked, words };
}

test("a page whose printed-handle numbering is past 64 KiB keeps it across a restart, and a handle printed on it presses its own control (t1124)", async () => {
  const page = longPage(400);
  const store = coreBuildStateStore();
  // Room for the whole page in the model's view, so every one of its handles is printed.
  const view = { tokenAllowance: 10_000_000 };
  const before = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store, view);
  const opened = await call(before, "call.opening", { node: SNAPSHOT, parameters: {}, consequences: [] }, "fresh");
  const last = shownHandle(opened.evidence, page.words(399));
  const stored = await store.get({ ...PROJECT, buildId: BUILD }, "web.printed-handles");
  assert.ok(new TextEncoder().encode(JSON.stringify(stored ?? null)).length > 64 * 1024, "the numbering is past the 64 KiB Core refused before t1124");

  const after = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => store, view);
  const pressed = await press(after, "call.last", last);
  assert.equal(pressed.resultCode, "web.action.succeeded", `no refusal for a printed handle: ${JSON.stringify(pressed.evidence).slice(0, 300)}`);
  assert.deepEqual(new Set(page.clicked), new Set(["#record-399"]));
});

test("with nothing stored, a fresh host refuses a handle it never printed, and presses nothing (the safe fallback)", async () => {
  const page = recordPage();
  const shown = await shownBeforeRestart(page, coreBuildStateStore());
  page.state.clicked.length = 0;
  // Another host's storage: none of this build's memories.
  const elsewhere = createWebAutomationLlmEvidenceRuntime(page.gateway, undefined, () => coreBuildStateStore());
  const refused = await press(elsewhere, "call.archive", shown.archive);
  assert.equal(refused.effectApplied, false);
  assert.deepEqual(page.state.clicked, []);
});
