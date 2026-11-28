import assert from "node:assert/strict";
import test from "node:test";
import { AUTOMATION_STUDIO_FLOW_CONDITION_RULES, automationStudioHarnessOptionIssues, automationStudioHarnessOptionRegistry } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import {
  bindWebAutomationLlmEvidenceRuntime,
  createWebAutomationLlmEvidenceRuntime,
  webRunnableNodeIds,
  sanitizeWebLlmSnapshot,
  WEB_LLM_DETECT_STRUCTURE_TOOL_ID,
  WEB_LLM_ENTER_FIELD_TOOL_ID,
  WEB_LLM_INSPECT_TOOL_ID,
  WEB_LLM_RUN_NODE_TOOL_ID,
  WEB_LLM_NAVIGATE_TOOL_ID,
  WEB_LLM_PRESS_TOOL_ID,
  type WebAutomationLlmEvidenceRuntime,
  type WebLlmEvidenceGateway
} from "..";
import { shownHandle, shownPageLines, shownPageText } from "../page-view/tests/shown-page-lines";

test("captures through the generic action bridge and keeps navigation on the inspected origin", async () => {
  const commands: Array<{ sessionId: string; actionType: string; parameters: unknown; metadata: unknown }> = [];
  let location = "https://example.test/start";
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (sessionId, command) => {
      commands.push({ sessionId, ...command });
      // The site puts a private query on the page it lands on, which the packet must not repeat.
      if (command.actionType === "web.browser.navigate") location = `${String(command.parameters.url)}?private=yes`;
      // The start page links to the next one, which is what lets a build navigate there (`../node-run/shown-addresses.ts`).
      const page = snapshot(location);
      const next = { tagName: "a", selector: "#next", visibleText: "Next", href: "/next" };
      return command.actionType === "web.dom.capture_snapshot"
        ? { status: "succeeded", payload: { snapshot: { ...page, interactiveElements: [...(page.interactiveElements as JsonObject[]), next] } } }
        : { status: "succeeded" };
    },
  };
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const inspected = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  assert.equal(inspected.effectApplied, false);
  assert.equal(inspected.resultCode, "web.inspect.succeeded");
  assert.deepEqual((inspected.evidence as any).location, "https://example.test/start");
  const navigated = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.browser-navigate", parameters: { url: "https://example.test/next" }, consequences: [] } });
  assert.equal(navigated.effectApplied, true);
  assert.equal(navigated.resultCode, "web.action.succeeded");
  // The query is the page's own state and is kept; only a secret-named value is withheld.
  assert.deepEqual((navigated.evidence as any).location, "https://example.test/next?private=yes");
  // A look is one capture. An action captures to bind what it acts on, acts,
  // and captures again to show what it produced.
  assert.deepEqual(commands.map(command => command.actionType), ["web.dom.capture_snapshot", "web.dom.capture_snapshot", "web.browser.navigate", "web.dom.capture_snapshot"]);
  assert.equal(JSON.stringify(commands).includes("llm-evidence-runtime"), true);
});

// Navigating to where the page already is is no longer refused. It was, while
// a navigation was an exploratory move and arriving nowhere was wasted effort;
// it is now a node, and the Flow replays from wherever the run starts, so the
// step that puts the page on the right address is a step worth having.
test("navigating to the location already shown runs, because the Flow will replay from elsewhere", async () => {
  const commands: string[] = [];
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push(command.actionType);
      return { status: "succeeded", payload: { snapshot: snapshot("https://example.test/start?private=yes") } };
    },
  });
  const result = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.browser-navigate", parameters: { url: "https://example.test/start" }, consequences: [] } });
  assert.equal(result.resultCode, "web.action.succeeded");
  assert.equal(result.effectApplied, true);
  assert.equal(result.draft?.proposes, true);
  assert.deepEqual(commands, ["web.dom.capture_snapshot", "web.browser.navigate", "web.dom.capture_snapshot"]);
});

test("returns content-free recoverable results for policy/input rejection while session and cancellation failures remain fatal", async () => {
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["one", "two"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: snapshot("https://example.test/") } }),
  });
  await assert.rejects(runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.one", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }), /exactly one/);

  const one = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["one"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: snapshot("https://example.test/") } }),
  });
  const offOrigin = await one.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.two", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.browser-navigate", parameters: { url: "https://outside.test/private-value" }, consequences: [] } });
  assert.deepEqual(offOrigin.evidence, { schemaVersion: "web-llm-tool-result.v1", ok: false, code: "cross_origin", detail: { reason: "another_origin" } });
  assert.equal(offOrigin.resultCode, "web.action.rejected.cross_origin");
  assert.equal(offOrigin.effectApplied, false);
  const extra = await one.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.three", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [], extra: "private-value" } });
  assert.equal(extra.resultCode, "web.action.rejected.invalid_input");
  assert.deepEqual(extra.evidence, { schemaVersion: "web-llm-tool-result.v1", ok: false, code: "invalid_input", detail: { reason: "unexpected_input_keys", instead: ["node", "parameters", "consequences"] } });
  const controller = new AbortController(); controller.abort(new Error("cancelled"));
  await assert.rejects(one.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.four", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] }, signal: controller.signal }), /cancelled/);
});

test("binds from the production host seam and selects the sole trusted web client without requiring stale pairing project metadata", async () => {
  let bound: WebAutomationLlmEvidenceRuntime | undefined;
  const fluxiq = {
    programs: {
      automationStudio: { bindLlmEvidenceRuntime: (runtime: WebAutomationLlmEvidenceRuntime) => { bound = runtime; } },
      clientGateway: { snapshot: () => ({ sessions: [
        { sessionId: "recording", status: "ready", clientType: "extension", activeRecordingId: "recording.one", capabilities: [{ id: "web.actions", actionTypes: ["web.dom.capture_snapshot"] }] },
        { sessionId: "right", status: "ready", clientType: "extension", capabilities: [{ id: "web.actions", actionTypes: ["web.dom.capture_snapshot"] }] },
      ] }) },
      automationStudioClientGateway: { executeAction: async (sessionId: string) => ({ status: "succeeded", payload: { snapshot: snapshot(`https://example.test/${sessionId}`) } }) },
    },
  };
  bindWebAutomationLlmEvidenceRuntime(fluxiq as never);
  assert.deepEqual(bound?.tools.map(tool => tool.toolId), ["web.show_more"]);
  assert.deepEqual(bound?.runsNodes?.initial, { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] });
  assert.ok(!bound?.runsNodes?.runnable?.includes("web.output.dom-capture_snapshot"));
  assert.ok(!bound?.runsNodes?.runnable?.some(id => id.startsWith("builtin.")));
  assert.deepEqual(bound?.runsNodes?.arrival, { node: "web.output.browser-navigate", parameter: "url" });
  const registry = automationStudioHarnessOptionRegistry({ binding: bound!, nodeIds: webRunnableNodeIds(), startLocation: "https://example.test/" });
  for (const tool of bound!.tools) assert.deepEqual(automationStudioHarnessOptionIssues(registry.get(tool.toolId)!), [], tool.toolId);
  assert.match(bound!.tools[0]!.description, /never becomes a Flow step/u);
  const loop = registry.evidenceLoopBinding({ projectId: "project.one", flowId: "flow.one" }, { scope: { kind: "domain", domainId: bound!.domainId }, allowSideEffectsWithoutPolicy: true });
  const refused = await loop.executeTool({ callId: "model.snapshot", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }) as { resultCode?: string };
  assert.equal(refused.resultCode, "web.look.retired");
  for (const toolId of ["web.detect_repeating_structure", "web.describe_element", "core.full_page"]) {
    await assert.rejects(loop.executeTool({ callId: "model.old", toolId, value: {} }), /not offered/u);
  }
});

test("captures the whole sanitized post-failure page without returning the raw snapshot or its secrets", async () => {
  const commands: Array<{ actionType: string; parameters: unknown; metadata: any }> = [];
  const privateValue = "PRIVATE_PASSWORD_VALUE";
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      commands.push(command);
      return { status: "succeeded", payload: { snapshot: {
        url: "https://example.test/form?token=private#secret",
        title: "Account form",
        selectedText: "order reference 4471",
        interactiveElements: [
          { tagName: "input", selector: "#password", inputType: "password", value: privateValue, attributes: { autocomplete: "current-password" } },
          ...Array.from({ length: 40 }, (_, index) => ({ tagName: "button", selector: `#safe-${index}`, visibleText: `Safe action ${index}` }))
        ]
      } } };
    },
  });

  const evidence = await runtime.captureSanitizedFailureEvidence({
    projectId: "project.one",
    flowId: "flow.one",
    runId: "run.failed",
    failedAction: { attemptId: "attempt.failed", nodeId: "node.click", definitionId: "web.output.dom-click", status: "failed", route: "failed" },
  });

  // The page as the model reads every page (t223), with no element objects.
  assert.equal(evidence.schemaVersion, "web-llm-page.v5");
  assert.equal(Object.hasOwn(evidence, "elements"), false);
  // The query is kept and its secret withheld; nothing is left out.
  assert.equal(evidence.location, "https://example.test/form?token=(withheld)#secret");
  assert.equal(evidence.truncated, false);
  assert.equal(shownPageLines(evidence).length, 40, "every safe action, the password field alone not described");
  assert.equal(JSON.stringify(evidence).includes(privateValue), false);
  assert.equal(JSON.stringify(evidence).includes("private"), false);
  assert.equal(evidence.repairCandidates?.action, "known");
  // Every clickable element is a candidate, in the page's order.
  assert.deepEqual(evidence.repairCandidates?.candidates.map((candidate) => candidate.target), shownPageLines(evidence).map((line) => line.target));
  assert.deepEqual(commands, [{
    actionType: "web.dom.capture_snapshot",
    parameters: {},
    metadata: {
      source: "llm-runtime-failure-evidence",
      domainId: "web-automation",
      projectId: "project.one",
      flowId: "flow.one",
      runId: "run.failed",
      attemptId: "attempt.failed",
      nodeId: "node.click",
      definitionId: "web.output.dom-click",
    },
  }]);
});

test("a failure packet lists every element and every repair candidate, however many", async () => {
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: {
      url: "https://example.test/form",
      title: "Dense repair form",
      interactiveElements: Array.from({ length: 30 }, (_, index) => ({
        tagName: "button",
        selector: `#action-${index}`,
        visibleText: `Action ${index} ${"x".repeat(80)}`,
        attributes: { type: "button" },
      })),
    } } }),
  });
  const evidence = await runtime.captureSanitizedFailureEvidence({
    projectId: "project.one",
    flowId: "flow.one",
    runId: "run.failed",
    failedAction: { attemptId: "attempt.failed", nodeId: "node.click", definitionId: "web.output.dom-click", status: "failed" },
  });

  assert.equal(shownPageLines(evidence).length, 30);
  assert.equal(evidence.repairCandidates?.candidates.length, 30);
  assert.ok(shownPageLines(evidence).every((line) => line.words?.endsWith("x".repeat(80))), "no text is cut");
});

test("a repair on a packet this runtime issued gets its selector hint back, without the packet ever carrying one", async () => {
  // The packet an LLM reads carries no selector. The runtime that issued it
  // still holds the binding, so when Core hands that same packet back to be
  // validated, the resolved repair can carry the selector as a hint beside the
  // fingerprint. The hint travels domain-to-domain and is never shown to a model.
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: {
      url: "https://example.test/form",
      interactiveElements: [
        { tagName: "button", selector: "#place-order", visibleText: "Place order" },
        { tagName: "input", selector: "#coupon", name: "Coupon" },
      ],
    } } }),
  });

  const evidence = await runtime.captureSanitizedFailureEvidence({
    projectId: "project.one",
    flowId: "flow.one",
    runId: "run.failed",
    failedAction: { attemptId: "attempt.failed", nodeId: "node.click", definitionId: "web.output.dom-click", status: "failed", route: "failed" },
  });
  assert.doesNotMatch(JSON.stringify(evidence), /selector|#place-order|#coupon/u);

  const clickAction = { nodeId: "node.click", definitionId: "web.output.dom-click", recordedTarget: { element: { tagName: "button", visibleText: "Place order" } } };
  assert.deepEqual(runtime.validateTargetOverrideEvidence(evidence as unknown as JsonObject, { handles: { element: "t1" } }, clickAction), {
    status: "resolved",
    target: { handles: { element: "t1" }, handleResolution: "named", tagName: "button", visibleText: "Place order", selector: "#place-order" },
    control: { name: "Place order", kind: "button" },
  });

  // A page this runtime never issued names no packet it kept, and the compact
  // view holds no element to check a handle against (t223), so the repair is
  // refused rather than guessed at.
  const foreign = { ...evidence, location: "https://example.test/other" };
  assert.deepEqual(runtime.validateTargetOverrideEvidence(foreign as unknown as JsonObject, { handles: { element: "t1" } }, clickAction), { status: "absent", reason: "evidence_unrecognized" });

  // A structured packet of the shape this domain handed out before t223 is
  // still checked against its own elements, fingerprint-only.
  const legacy = { schemaVersion: "web-llm-evidence.v2", trust: "untrusted-page-evidence", location: "https://example.test/form", truncated: false, elements: [{ target: "t1", tag: "button", text: "Place order" }] };
  assert.deepEqual(runtime.validateTargetOverrideEvidence(legacy as unknown as JsonObject, { handles: { element: "t1" } }, clickAction), {
    status: "resolved",
    target: { handles: { element: "t1" }, handleResolution: "named", tagName: "button", visibleText: "Place order" },
    control: { name: "Place order", kind: "button" },
  });
});

// Core tells the model to fill one handle per repairable parameter the failure
// evidence offers. Before the packet named one, a live repair of a recorded
// click was refused for naming some other key (`run-mu4tfxld-e78debce`).
test("post-failure evidence names the parameter a repair fills, and nothing for an action that offers none", async () => {
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: {
      url: "https://example.test/form",
      interactiveElements: [{ tagName: "button", selector: "#place-order", visibleText: "Place order" }],
    } } }),
  });
  const capture = (definitionId: string) => runtime.captureSanitizedFailureEvidence({
    projectId: "project.one",
    flowId: "flow.one",
    runId: "run.failed",
    failedAction: { attemptId: "attempt.failed", nodeId: "node.failed", definitionId, status: "failed" },
  });
  const created = await capture("web.output.dom-click");
  assert.deepEqual(Object.keys(created.repairParameters ?? {}), ["element"]);
  assert.match(created.repairParameters?.element ?? "", /target handle/u);
  // A recorded action: Core's capture request does not say which output it
  // dispatches, so the one parameter every repairable action has is offered.
  const recorded = await capture("builtin.policy.action");
  assert.deepEqual(recorded.repairParameters, created.repairParameters);
  assert.equal(recorded.repairCandidates?.action, "recorded_action_unknown");
  assert.deepEqual(recorded.repairCandidates?.candidates, [{ target: "t1", match: "action_unknown", roles: ["clickable", "keyable", "observable"] }]);
  // An action this domain knows offers nothing says so, rather than inviting a
  // repair the check will refuse.
  assert.deepEqual((await capture("web.output.dom-extract_list")).repairParameters, {});
  assert.deepEqual((await capture("web.output.browser-navigate")).repairParameters, {});
  assert.equal((await capture("web.output.browser-navigate")).repairCandidates?.status, "action_not_repairable");
  // Naming the parameters is not naming the control.
  assert.equal(recorded.failedTargetUnknown, true);
  assert.doesNotMatch(JSON.stringify(recorded), /#place-order|selector/u);
});

test("a packet this domain did not issue is refused as unrecognized, before the target is read", () => {
  const runtime = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => [], executeAction: async () => ({ status: "failed" }) });
  // The control this row's own packet describes: what the recording addressed
  // has to be the control the last line expects the repair to resolve to, or
  // the refusal under test is not the one the row is about.
  const clickAction = { nodeId: "node.click", definitionId: "web.output.dom-click", recordedTarget: { element: { tagName: "button", visibleText: "Go" } } };
  const issued = sanitizeWebLlmSnapshot({ url: "https://example.test/form", interactiveElements: [{ tagName: "button", selector: "#go", visibleText: "Go" }] });
  const unrecognized = { status: "absent", reason: "evidence_unrecognized" };
  const issuedPacket = issued as unknown as JsonObject;
  const packets: JsonObject[] = [
    { ...issuedPacket, schemaVersion: "web-llm-evidence.v1" },
    { ...issuedPacket, elements: "t1" },
    { schemaVersion: "web-llm-evidence.v2" },
    {},
  ];
  for (const packet of packets) {
    assert.deepEqual(runtime.validateTargetOverrideEvidence(packet, { handles: { element: "t1" } }, clickAction), unrecognized, JSON.stringify(packet));
  }
  // The issued packet itself is recognized and resolved.
  assert.equal(runtime.validateTargetOverrideEvidence(issuedPacket, { handles: { element: "t1" } }, clickAction).status, "resolved");
});

test("post-failure evidence is the whole page, with no byte gate of its own", async () => {
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async () => ({ status: "succeeded", payload: { snapshot: {
      url: "https://example.test/form",
      title: "Account form",
      interactiveElements: Array.from({ length: 60 }, (_, index) => ({ tagName: "button", selector: `#safe-${index}`, visibleText: `Safe action ${index} ${"x".repeat(80)}` })),
    } } }),
  });
  const failedAction = { attemptId: "attempt.failed", nodeId: "node.click", definitionId: "web.output.dom-click", status: "failed" };
  const whole = await runtime.captureSanitizedFailureEvidence({ projectId: "project.one", flowId: "flow.one", runId: "run.failed", failedAction });
  assert.equal(shownPageLines(whole).length, 60);
  assert.equal(whole.truncated, false);
  assert.ok(Buffer.byteLength(JSON.stringify(whole), "utf8") > 6_000, "larger than the gate Core used to hold it to");
});

test("presses any observed control, refuses only a handle it never showed, and never exposes form execution tools", async () => {
  const actionTypes: string[] = [];
  const actionParameters: unknown[] = [];
  let detailsExpanded = false;
  // Every press counts on the page's status line, as a real page answers one,
  // so no press here is taken for one that changed nothing (t511) and pressed once more.
  let presses = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      actionTypes.push(command.actionType);
      if (command.actionType !== "web.dom.capture_snapshot") {
        actionParameters.push(command.parameters);
        if (command.actionType === "web.dom.click") detailsExpanded = true;
        if (command.actionType === "web.dom.click") presses += 1;
      }
      return command.actionType === "web.dom.capture_snapshot"
        ? { status: "succeeded", payload: { snapshot: {
          url: "https://example.test/form", title: "Form", interactiveElements: [
            { tagName: "button", selector: "#details", visibleText: "Show details", attributes: { type: "button", "aria-expanded": detailsExpanded ? "true" : "false", "aria-controls": "details-panel" } },
            { tagName: "button", selector: "#submit", visibleText: "Submit purchase", attributes: { type: "submit" } },
            { tagName: "button", selector: "#action", visibleText: "Run action", attributes: { type: "button" } },
            { tagName: "input", selector: "#name", inputType: "text", name: "Name" },
            { tagName: "select", selector: "#plan", name: "Plan" },
            { tagName: "span", selector: "#status", visibleText: `Pressed ${presses} times` },
          ],
        } } }
        : { status: "succeeded" };
    },
  };
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const base = { projectId: "project.one", flowId: "flow.one" } as const;
  await runtime.executeTool({ ...base, callId: "call.initial", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  actionTypes.length = 0;
  const applied = await runtime.executeTool({ ...base, callId: "call.reveal", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.deepEqual({ kind: applied.kind, effectApplied: applied.effectApplied, resultCode: applied.resultCode }, { kind: "llm_evidence_tool_execution", effectApplied: true, resultCode: "web.action.succeeded" });
  assert.deepEqual(actionTypes, [
    "web.dom.capture_snapshot", "web.dom.click", "web.dom.capture_snapshot",
  ]);
  // The resolved parameters carry who the element is beside its address: Core
  // derives the adapted target from it, as it does for a recorded node.
  assert.deepEqual(actionParameters.map((entry) => (entry as { selector?: string }).selector), ["#details"]);
  // A button's `type` says what it does and is one of the identifying attributes (t425,
  // `element-fingerprint/build.ts`); `aria-expanded` is its state and `aria-controls` names another element.
  assert.deepEqual((actionParameters[0] as { element?: unknown }).element, { tagName: "button", visibleText: "Show details", selector: "#details", attributes: { type: "button" } });
  const submit = await runtime.executeTool({ ...base, callId: "call.submit", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t2" } }, consequences: [] } });
  const genericAction = await runtime.executeTool({ ...base, callId: "call.action", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t3" } }, consequences: [] } });
  const missing = await runtime.executeTool({ ...base, callId: "call.missing", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t40" } }, consequences: [] } });
  // A submit and a generic action are pressed like anything else, each once:
  // each was pressed, which the old rule refused on its own judgement.
  assert.equal(submit.resultCode, "web.action.succeeded");
  assert.equal(genericAction.resultCode, "web.action.succeeded");
  assert.deepEqual(actionParameters.map((entry) => (entry as { selector?: string }).selector), ["#details", "#submit", "#action"]);
  // The one refusal left is a handle the model was never shown.
  assert.equal(missing.resultCode, "web.action.rejected.target_unobserved");
  assert.equal((missing.evidence as { code?: string }).code, "target_unobserved");
  assert.equal((missing.evidence as { detail?: { target?: string } }).detail?.target, "t40");
  // A press no longer refuses a control on what it looks like, so the page's
  // own control names are in the packets as they always were. What must never
  // appear is an address, and the surface to hold to that is the evidence --
  // what the model is shown. The record beside it (`draft.ranWith`) is what the
  // node ran with, which is a selector by necessity; Core keeps it for writing
  // the Flow down and never shows it back (`AS/runtime/flow-draft/entry.ts`).
  assert.doesNotMatch(JSON.stringify([submit.evidence, genericAction.evidence, missing.evidence]), /missing-private-value|#submit|#action/u);
});

test("keeps an opaque press target bound to the returned element when fresh snapshot ranking changes", async () => {
  let capture = 0;
  let expanded = false;
  const parameters: unknown[] = [];
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.dom.click") {
        parameters.push(command.parameters);
        expanded = true;
        return { status: "succeeded" };
      }
      capture += 1;
      const interactiveElements = capture === 1
        ? [
          { tagName: "button", selector: "#details", attributes: { type: "button", "aria-expanded": expanded ? "true" : "false" }, visibleText: "Details" },
          { tagName: "input", selector: "#name", inputType: "text", name: "Name" },
        ]
        : [
          { tagName: "input", selector: "#name", inputType: "text", name: "Name" },
          { tagName: "button", selector: "#details", attributes: { type: "button", "aria-expanded": expanded ? "true" : "false" }, visibleText: "Details" },
        ];
      return { status: "succeeded", payload: { snapshot: { url: "https://example.test/form", title: "Form", interactiveElements } } };
    },
  });
  const base = { projectId: "project.one", flowId: "flow.one" } as const;
  const inspected = await runtime.executeTool({ ...base, callId: "call.inspect", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  assert.equal(shownPageLines(inspected.evidence)[0]!.line, "t1 button \"Details\" closed");
  const revealed = await runtime.executeTool({ ...base, callId: "call.reveal", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.equal(revealed.effectApplied, true);
  assert.deepEqual(parameters.map((entry) => (entry as { selector?: string }).selector), ["#details"]);
});

test("reports a successful press with unchanged parsed evidence as no progress", async () => {
  const actionTypes: string[] = [];
  const runtime = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      actionTypes.push(command.actionType);
      return command.actionType === "web.dom.capture_snapshot"
        ? { status: "succeeded", payload: { snapshot: { url: "https://example.test/form", interactiveElements: [{ tagName: "button", selector: "#details", visibleText: "Details", attributes: { type: "button", "aria-expanded": "false" } }] } } }
        : { status: "succeeded" };
    },
  });
  await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.initial", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  actionTypes.length = 0;
  const result = await runtime.executeTool({ projectId: "project.one", flowId: "flow.one", callId: "call.reveal", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  // The press ran and the page looks the same, which is a fact about the page
  // rather than a refusal: the step stands and the Flow keeps it. Since t511 the
  // page is looked at again for a moment. "Details" is a disclosure, whose own
  // state a press flips, so since t778 it is never pressed a second time: one
  // that opened late would be closed again. It is said to be uncertain, read
  // first, and its command's status stands.
  assert.equal(result.resultCode, "web.action.succeeded");
  assert.equal((result.evidence as { status?: string }).status, "succeeded");
  assert.match(String((result.evidence as { effectUncertain?: string }).effectUncertain), /"Details"/u);
  assert.equal("unchangedPress" in (result.evidence as object), false);
  assert.equal((result.evidence as { pageChanged?: boolean }).pageChanged, false);
  assert.equal(result.draft?.proposes, true);
  assert.deepEqual(actionTypes.slice(0, 3), ["web.dom.capture_snapshot", "web.dom.click", "web.dom.capture_snapshot"]);
  // Pressed once, and every other command a look; how many looks the bounded wait took depends on the clock.
  assert.equal(actionTypes.filter((type) => type === "web.dom.click").length, 1);
  assert.ok(actionTypes.every((type) => type === "web.dom.click" || type === "web.dom.capture_snapshot"), actionTypes.join(","));
  assert.equal(actionTypes[actionTypes.length - 1], "web.dom.capture_snapshot");
});

test("refuses an action the page did not take, and keeps disconnect and malformed snapshot failures fatal", async () => {
  const base = { projectId: "project.one", flowId: "flow.one" } as const;
  const failedAction = createWebAutomationLlmEvidenceRuntime({
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => command.actionType === "web.dom.capture_snapshot"
      ? { status: "succeeded", payload: { snapshot: { url: "https://example.test/", interactiveElements: [{ tagName: "button", selector: "#safe", attributes: { type: "button", "aria-expanded": "false" } }] } } }
      : { status: "failed", error: "private gateway detail" },
  });
  // A failure that names no reason is `action_failed`, with the page as it now
  // is, and never the gateway's own words (`page-refusal.test.ts` has the rest).
  await failedAction.executeTool({ ...base, callId: "call.initial", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const refused = await failedAction.executeTool({ ...base, callId: "call.action", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.equal(refused.resultCode, "web.action.rejected.action_failed");
  assert.equal(refused.effectApplied, false);
  const refusal = refused.evidence as { schemaVersion: string; ok: boolean; code: string };
  assert.deepEqual([refusal.schemaVersion, refusal.ok, refusal.code], ["web-llm-tool-result.v1", false, "action_failed"]);
  assert.equal((refused.evidence as any).page.location, "https://example.test/");
  assert.equal(JSON.stringify(refused).includes("private gateway detail"), false);
  const disconnected = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => [], executeAction: async () => ({ status: "failed" }) });
  await assert.rejects(disconnected.executeTool({ ...base, callId: "call.disconnect", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }), /exactly one/u);
  const malformed = createWebAutomationLlmEvidenceRuntime({ eligibleSessionIds: () => ["session.one"], executeAction: async () => ({ status: "succeeded", payload: {} }) });
  await assert.rejects(malformed.executeTool({ ...base, callId: "call.malformed", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } }), /snapshot/u);
});

function snapshot(url: string): JsonObject {
  return { url, title: "Fixture", viewport: { width: 100, height: 100, scrollX: 0, scrollY: 0 }, interactiveElements: [{ tagName: "button", selector: "#go", visibleText: "Go" }] };
}

const scope = { projectId: "project.preview", flowId: "flow.preview" };
const capture = { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] };

function listSite() {
  const commands: string[] = [];
  let unreadable = false;
  let clicks = 0;
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_session, command) => {
      commands.push(command.actionType);
      if (command.actionType !== "web.dom.capture_snapshot") {
        clicks += 1;
        return { status: "succeeded" };
      }
      if (unreadable) return { status: "failed" };
      return { status: "succeeded", payload: { snapshot: {
        url: "https://shop.test/items", title: "Items",
        interactiveElements: [
          { tagName: "ul", selector: "#items", ownText: "" },
          ...Array.from({ length: 40 }, (_, index) => [
            { tagName: "li", selector: `#row-${index}`, parent: 0, ownText: "" },
            { tagName: "button", selector: `#open-${index}`, parent: 1 + index * 2, visibleText: `Open record ${index + 1} with complete fields` }
          ]).flat(),
          { tagName: "p", selector: "#status", visibleText: `Opened ${clicks} records` }
        ]
      } } };
    }
  };
  return { gateway, commands, unreadable: () => { unreadable = true; } };
}

test("actions and both public repair paths refuse a hidden preview handle until its range is published", async () => {
  const site = listSite();
  const runtime = createWebAutomationLlmEvidenceRuntime(site.gateway, undefined, undefined, { tokenAllowance: 500 });
  const call = (callId: string, toolId: string, value: JsonObject) => runtime.executeTool({ ...scope, callId, toolId, value });
  const initial = await call("initial", WEB_LLM_RUN_NODE_TOOL_ID, capture);
  assert.doesNotMatch(shownPageText(initial.evidence), /Open record 40/u);
  const failedAction = { nodeId: "saved.click", definitionId: "web.output.dom-click", recordedTarget: { element: { tagName: "button", visibleText: "Open record 40 with complete fields" } } };
  assert.deepEqual(runtime.validateTargetOverrideEvidence(initial.evidence as JsonObject, { handles: { element: "t81" } }, failedAction), { status: "absent", reason: "handle_not_issued" });
  const repair = (evidence: JsonObject) => runtime.resolvePlanNodeParameters({ ...scope, nodeDefinitionId: "web.output.dom-click", parameters: { target: { handle: "t81" } }, declaredConsequences: [], permission: async () => ({ permitted: true as const }), handleEvidence: evidence });
  const hiddenRepair = await repair(initial.evidence as JsonObject);
  assert.equal(hiddenRepair.status, "refused");
  if (hiddenRepair.status === "refused") assert.ok(hiddenRepair.issueCodes.includes("web.handle.unknown"));
  const refused = await call("hidden.action", WEB_LLM_RUN_NODE_TOOL_ID, { node: "web.output.dom-click", parameters: { target: { handle: "t81" } }, consequences: [] });
  assert.equal(refused.resultCode, "web.action.rejected.target_unobserved");
  assert.equal(site.commands.includes("web.dom.click"), false);
  assert.doesNotMatch(shownPageText(refused.evidence), /Open record 40/u);
  const page = refused.evidence as JsonObject;
  const view = page.pageView as JsonObject;
  const list = ((view.preview as JsonObject).lists as JsonObject[])[0]!;
  const captures = site.commands.length;
  const expanded = await call("expand", "web.show_more", { source: view.source!, list: list.list!, start: 39 });
  assert.equal(site.commands.length, captures, "expansion never recaptures the browser");
  const handle = shownHandle(expanded.evidence, "Open record 40 with complete fields");
  assert.match(shownPageText(expanded.evidence), new RegExp(`^  ${handle} button`, "mu"));
  assert.equal((expanded.evidence as JsonObject).pageView && ((expanded.evidence as JsonObject).pageView as JsonObject).source, view.source);
  assert.equal(runtime.validateTargetOverrideEvidence(expanded.evidence as JsonObject, { handles: { element: handle } }, failedAction).status, "resolved");
  assert.equal((await repair(expanded.evidence as JsonObject)).status, "resolved");
  const applied = await call("expanded.action", WEB_LLM_RUN_NODE_TOOL_ID, { node: "web.output.dom-click", parameters: { target: { handle } }, consequences: [] });
  assert.equal(applied.effectApplied, true);
  assert.equal(site.commands.filter((command) => command === "web.dom.click").length, 1);
});

test("an unreadable replacement clears the declared current view and invalidates retained expansion", async () => {
  const site = listSite();
  const runtime = createWebAutomationLlmEvidenceRuntime(site.gateway, undefined, undefined, { tokenAllowance: 500 });
  const initial = await runtime.executeTool({ ...scope, callId: "initial", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: capture });
  const original = JSON.stringify(initial.evidence);
  const view = (initial.evidence as JsonObject).pageView as JsonObject;
  const list = ((view.preview as JsonObject).lists as JsonObject[])[0]!;
  site.unreadable();
  const unavailable = await runtime.executeTool({ ...scope, callId: "unreadable", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: capture });
  assert.equal((unavailable.evidence as JsonObject).pageView, null);
  assert.equal((unavailable.evidence as JsonObject).judgeState, null);
  assert.equal((unavailable.evidence as JsonObject).viewStatus, "unavailable");
  const stale = await runtime.executeTool({ ...scope, callId: "stale.expand", toolId: "web.show_more", value: { source: view.source!, list: list.list! } });
  assert.equal((stale.evidence as JsonObject).code, "web.show_more.stale");
  assert.equal(JSON.stringify(initial.evidence), original, "prior receipt remains immutable history");
  assert.equal(site.commands.length, 2, "an unreadable view does not cause a recapture loop");
});
