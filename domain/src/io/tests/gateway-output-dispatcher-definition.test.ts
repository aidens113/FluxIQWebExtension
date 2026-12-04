import assert from "node:assert/strict";
import test from "node:test";
import type { FluxIQ } from "fluxiq";
import { runWithAutomationStudioEvidenceBuildScope, type AutomationStudioFlowDraftStep } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID } from "../../constants";
import { WEB_AUTOMATION_DEFINITION_FIELDS_CAPABILITY_ID } from "../../client";
import { WEB_AUTOMATION_FAILURE_CODES } from "../../runtime/failure";
import { dispatchWebAutomationOutput } from "../gateway-output-dispatcher";
import { captureFixture } from "../../runtime/llm-evidence/node-run/tests/capture-fixture";
import { JOB_BOARD_SITE, JOB_BOARD_START, WEB_FLUXNODE_RUNTIME, webFluxNodeFlowExport, webFluxNodeLane, type WebFluxNodeSpec } from "../../tests/web-fluxnode";

const FIELD = { kind: "text", definition: { term: "Edition", part: "value" } };
const PARAMETERS = { extractList: { item: "article", fields: { edition: FIELD } } } satisfies JsonObject;
const ACTIONS = { id: "web.actions", actionTypes: ["web.dom.extract_list", "web.dom.click"], metadata: { domainId: WEB_AUTOMATION_DOMAIN_ID } };
const ready = (sessionId: string, version?: unknown) => ({
  sessionId, clientId: `client.${sessionId}`, status: "ready", clientType: "extension", capabilities: [ACTIONS,
    ...(version === undefined ? [] : [{ id: WEB_AUTOMATION_DEFINITION_FIELDS_CAPABILITY_ID, metadata: { domainId: WEB_AUTOMATION_DOMAIN_ID, version } }])]
});

function host(sessions: unknown[]) {
  const sent: Array<{ sessionId: string; actionType: string; parameters: JsonObject; metadata?: JsonObject }> = [];
  // Reads now carry their rows as a complete browser capture (t1106), read back under the build's trusted scope.
  const capture = captureFixture([{ name: "Atlas", edition: "Fourth" }]);
  const fluxiq = { programs: {
    automationStudio: { runDatasets: { datasetCaptureReader: () => capture.reader } },
    clientGateway: { snapshot: () => ({ sessions }) },
    automationStudioClientGateway: { executeAction: async (sessionId: string, command: { actionType: string; parameters: JsonObject }) => {
      sent.push({ sessionId, ...command });
      return { commandId: "synthetic.read", status: "succeeded", payload: { ...capture.payload, extracted: [{ edition: "Fourth" }] } };
    } }
  } } as unknown as FluxIQ;
  return { sent, dispatch: (payload: JsonObject, sessionId?: string, outputId = "web.dom.extract_list") => runWithAutomationStudioEvidenceBuildScope({ projectId: "project.definition", flowId: "flow.definition", buildId: "build.definition" }, () => dispatchWebAutomationOutput(fluxiq, {
    domainId: WEB_AUTOMATION_DOMAIN_ID, outputId, payload, ...(sessionId === undefined ? {} : { metadata: { sessionId } })
  })) };
}

test("canonical dispatch refuses the actual unsupported selected client without an alternate-client fallback", async () => {
  for (const version of [undefined, "1", 0]) {
    const run = host([ready("selected", version), ready("other", 1)]);
    const result = await run.dispatch(PARAMETERS, "selected");
    assert.equal(result.ok, false);
    assert.equal(result.status, "failed");
    assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.NOT_IMPLEMENTED);
    assert.equal(result.failure?.transient, undefined);
    assert.equal(result.metadata?.sessionId, "selected");
    assert.equal(run.sent.length, 0);
  }
});

test("canonical dispatch gates projected and predicate-only anchors and sends supported reads normally", async () => {
  const predicate = { extractList: { item: "article", fields: { name: "h3" }, where: [{ read: FIELD, is: "present" }] } } satisfies JsonObject;
  for (const parameters of [PARAMETERS, predicate]) {
    const old = host([ready("selected")]);
    assert.equal((await old.dispatch(parameters)).ok, false);
    assert.equal(old.sent.length, 0);
    const current = host([ready("selected", 1)]);
    assert.equal((await current.dispatch(parameters)).ok, true);
    assert.deepEqual(current.sent, [{ sessionId: "selected", actionType: "web.dom.extract_list", lasting: false, metadata: { datasetCaptureRequired: true }, parameters }]);
  }
});

// A read of a detected list retains every column the detection found (t982), so an ordinary read
// of a list with a definition column carries one it never asked for; an old client gets the read
// without it rather than no read at all (`../../runtime/definition-fields/admission.ts`).
test("an ordinary read reaches an old client without the definition column it only retains", async () => {
  const payload = {
    extractList: { item: "article", fields: { name: "h3", edition: FIELD } },
    recordOutput: { recordsPath: "result.extracted", process: { columns: ["name"] }, schema: { schemaVersion: "0.1", fields: [{ id: "name", label: "Name", valueType: "string" }, { id: "edition", label: "Edition", valueType: "string", required: false }] } }
  } satisfies JsonObject;
  const old = host([ready("selected")]);
  assert.equal((await old.dispatch(payload)).ok, true);
  assert.deepEqual(old.sent.map((sent) => Object.keys(sent.parameters.extractList as JsonObject)), [["item", "fields"]]);
  assert.deepEqual(Object.keys((old.sent[0]!.parameters.extractList as { fields: JsonObject }).fields), ["name"]);
  const current = host([ready("selected", 1)]);
  assert.equal((await current.dispatch(payload)).ok, true);
  assert.deepEqual(current.sent, [{ sessionId: "selected", actionType: "web.dom.extract_list", lasting: false, metadata: { datasetCaptureRequired: true }, parameters: payload }]);
});

test("ordinary reads, excluded columns and other actions do not require the new feature", async () => {
  for (const payload of [{ extractList: { item: "article", fields: { name: "h3" } } }, { extractList: { item: "article", fields: { name: "h3", edition: { ...FIELD, handling: "exclude" } } } }]) {
    const run = host([ready("selected")]);
    assert.equal((await run.dispatch(payload)).ok, true);
    assert.equal(run.sent.length, 1);
  }
  const run = host([ready("selected")]);
  assert.equal((await run.dispatch({ selector: "#next" }, undefined, "web.dom.click")).ok, true);
  assert.equal(run.sent.length, 1);
});

// The same refusal where a read now runs: a saved web Flow replayed by a FluxNode run, the one way into Core's
// engine (t1114). Core issues no required command context to a replay's steps any more, so what was proven of the
// context (`ClientGatewayRequiredCommandContext.stop` with the refusal's code) is proven of the replay instead: the
// read is refused for the selected client before any browser command, the step's own record carries the refusal's
// code, and the run does not take the read as done. Real SQLite, service and gateway; no browser, provider or user data.
test("a saved read the selected client cannot take is refused before any browser command when a FluxNode replays it", { timeout: 300_000 }, async () => {
  const lane = await webFluxNodeLane({ label: "t838-definition-replay", actionTypes: ["web.dom.extract_list", "web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"] });
  try {
    const spec = { name: "job-board.read-definitions", runtime: WEB_FLUXNODE_RUNTIME, goal: "Read the edition of each job listed.", start: JOB_BOARD_START, scope: { sites: [JOB_BOARD_SITE], acts: [] }, hasCheck: false, options: { judge: "off" } } as WebFluxNodeSpec;
    const input = { node: "web.output.dom-extract_list", parameters: PARAMETERS, consequences: [] } satisfies JsonObject;
    const read = { position: 1, iteration: 1, callId: "read.1", toolId: "core.run_node", disposition: "kept", actionId: "web.output.dom-extract_list", effect: "observe", proposes: true, input, ranWith: input } as unknown as AutomationStudioFlowDraftStep;
    await lane.importFlow(webFluxNodeFlowExport(spec, [read]), spec);
    // The replay's read fails, so the attempt goes on to explore; its first decision is past the (empty) script, and the lane stops it there.
    const { runId, result } = await lane.run({ name: spec.name, inputs: {} });
    assert.deepEqual(lane.commands.filter((command) => command.actionType === "web.dom.extract_list"), [], "the refused read never reached the browser");
    assert.notEqual(result.status, "achieved");
    const evidence = await lane.evidence(runId);
    const attempts = JSON.stringify(evidence.attempts.map((attempt) => (attempt as { flowRuns?: unknown }).flowRuns));
    assert.ok(attempts.includes(WEB_AUTOMATION_FAILURE_CODES.NOT_IMPLEMENTED), `the replayed read's record names the refusal: ${attempts.slice(0, 3000)}`);
  } finally {
    await lane.close();
  }
});
