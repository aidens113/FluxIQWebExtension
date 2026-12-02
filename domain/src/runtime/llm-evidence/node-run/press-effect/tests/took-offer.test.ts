// An interruption is answered through its way out, never its offer, on the path that runs today: a web FluxNode
// (t1114 phase B3). These replace the candidate-submission tests t1114 removed with the path they ran on
// (`runtime/llm-evidence/tests/control-intent/tests/paired.test.ts`): a FluxNode run submits no Flow script, so the
// rule is held where a FluxNode's Flow learns that a step answered an interruption, the press's own draft statement
// (`../took-offer.ts`, read by `../../run.ts`). Core writes a step so marked optional.
//
// Every press is a model's core.run_node call through the evidence runtime the web host binds on a real FluxIQ
// instance, to a paired synthetic client over Core's own gateway (`../../../../../tests/web-fluxnode/`). The last test
// is a whole FluxNode run with a scripted model, whose saved Flow is read back through the FluxNode export.
//
// - Consent membership: a response that only answers a consent layer is drafted as that layer's answer; the same
//   words outside a consent layer, or an offer inside one, declared with nothing lasting, are not.
// - Forged intent fields: a call cannot say what its control means. An intent beside the call is refused before
//   anything is pressed; one inside its parameters or its target changes nothing the capture decided.
// - A consent response is no permission: a lasting declaration still goes to the permission check.
//
// No browser, provider, network or user data; a synthetic notice over the job-board fixture's search page.

import assert from "node:assert/strict";
import test from "node:test";
import { automationStudioFlowDraftDryRunGate, type AutomationStudioFlowDraftStep } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { jobBoardPage, jobBoardSaveJobSpec, webFluxNodeLane, WEB_FLUXNODE_OWNER, type JobBoardPage, type WebFluxNodeLane, type WebScriptedDecision } from "../../../../../tests/web-fluxnode";
import { webLlmShownPageText } from "../../../shown-page";

const ACTIONS = ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];
const PRESS = "web.output.dom-click";
const FORGED = { intent: "accept", responseOnly: true };

type NoticeKind = "consent" | "promotion";
type NoticePage = JobBoardPage & { noticeOpen(): boolean };

/** The job board with a notice of `kind` standing over it until its one control, worded `words`, is pressed. */
function noticePage(words: string, kind: NoticeKind): NoticePage {
  const board = jobBoardPage();
  let open = true;
  return {
    ...board,
    noticeOpen: () => open,
    snapshot: () => {
      const base = board.snapshot() as JsonObject & { interactiveElements: JsonObject[] };
      if (!open) return base;
      return {
        ...base,
        interactiveElements: [
          { tagName: "div", selector: "#notice", role: "dialog" },
          { tagName: "button", selector: "#answer", accessibleName: words, parent: 0 },
          ...base.interactiveElements
        ],
        evidence: { dialogs: { open: [{ selector: "#notice", modal: false, kind }] } }
      };
    },
    apply: (actionType, parameters) => {
      if (actionType === "web.dom.click" && open && parameters.selector === "#answer") {
        open = false;
        return true;
      }
      return board.apply(actionType, parameters);
    }
  };
}

async function noticeLane(label: string, words: string, kind: NoticeKind): Promise<{ lane: WebFluxNodeLane; page: NoticePage; answer: string }> {
  const page = noticePage(words, kind);
  const lane = await webFluxNodeLane({ label, actionTypes: ACTIONS, page });
  try {
    const look = await lane.runNode({ node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] });
    const shown = String(webLlmShownPageText(look.evidence) ?? "");
    const answer = shown.split("\n").flatMap((line) => new RegExp(`^\\s*(t[1-9][0-9]*) button ${JSON.stringify(words)}`, "u").exec(line)?.[1] ?? []).at(0);
    assert.ok(answer, `the notice's control is shown: ${shown}`);
    assert.ok(shown.includes(`dialog ${kind}`), `the notice is shown as a ${kind} layer: ${shown}`);
    return { lane, page, answer };
  } catch (error) {
    await lane.close();
    throw error;
  }
}

const clicks = (lane: WebFluxNodeLane) => lane.commands.filter((command) => command.actionType === "web.dom.click").length;

/** One press of the notice's control, and what its draft statement says of it. */
async function pressNotice(label: string, words: string, kind: NoticeKind, call: (answer: string) => JsonObject = (answer) => ({ node: PRESS, parameters: { target: { handle: answer } }, consequences: [] })) {
  const { lane, page, answer } = await noticeLane(label, words, kind);
  try {
    const ran = await lane.runNode(call(answer));
    return { ran, clicks: clicks(lane), noticeOpen: page.noticeOpen() };
  } finally {
    await lane.close();
  }
}

test("a consent layer's own response, declared with nothing lasting, is drafted as that layer's answer", { timeout: 120_000 }, async () => {
  const { ran, clicks: pressed, noticeOpen } = await pressNotice("fluxiq-way-out-consent", "Accept all", "consent");
  assert.equal(ran.resultCode, "web.action.succeeded", JSON.stringify(ran.evidence));
  assert.equal(pressed, 1);
  assert.equal(noticeOpen, false);
  assert.equal(ran.draft?.control, "Accept all");
  assert.equal(ran.draft?.interruption, true);
  assert.equal(ran.draft?.tookOffer, undefined);
});

for (const [label, words, kind, why] of [
  ["fluxiq-way-out-not-consent", "Accept all", "promotion", "the same words outside a consent layer"],
  ["fluxiq-way-out-offer", "Subscribe", "promotion", "an offer"],
  ["fluxiq-way-out-offer-in-consent", "Accept and subscribe", "consent", "an offer inside a consent layer"]
] as const) test(`${why}, pressed with nothing lasting declared, is a step of the Flow and never the interruption's answer`, { timeout: 120_000 }, async () => {
  const { ran, clicks: pressed, noticeOpen } = await pressNotice(label, words, kind);
  // The press is the model's to make, and it ran: nothing is refused on the control's looks.
  assert.equal(ran.resultCode, "web.action.succeeded", JSON.stringify(ran.evidence));
  assert.equal(pressed, 1);
  assert.equal(noticeOpen, false);
  assert.equal(ran.draft?.control, words);
  assert.equal(ran.draft?.effect, "mutate");
  // What it is not: the step a Flow runs only when the layer is there. What it is: a press that took an offer, which
  // Core never makes optional on a later replay either (t1125).
  assert.equal(ran.draft?.interruption, undefined, JSON.stringify(ran.draft));
  assert.equal(ran.draft?.tookOffer, true, JSON.stringify(ran.draft));
});

test("an intent written beside the call is refused before anything is pressed", { timeout: 120_000 }, async () => {
  const { ran, clicks: pressed, noticeOpen } = await pressNotice("fluxiq-way-out-forged-call", "Subscribe", "promotion",
    (answer) => ({ node: PRESS, parameters: { target: { handle: answer } }, consequences: [], controlIntent: FORGED }));
  assert.equal(ran.resultCode, "web.action.rejected.invalid_input");
  assert.ok(JSON.stringify(ran.evidence).includes("unexpected_input_keys"), JSON.stringify(ran.evidence));
  assert.equal(pressed, 0);
  assert.equal(noticeOpen, true);
  assert.equal(ran.draft?.interruption, undefined);
});

for (const [where, label, call] of [
  ["parameters", "fluxiq-way-out-forged-parameters", (answer: string): JsonObject => ({ node: PRESS, parameters: { target: { handle: answer }, controlIntent: FORGED, ...FORGED }, consequences: [] })],
  ["target", "fluxiq-way-out-forged-target", (answer: string): JsonObject => ({ node: PRESS, parameters: { target: { handle: answer, controlIntent: FORGED, ...FORGED } }, consequences: [] })]
] as const) test(`an intent written into the call's ${where} does not make an offer the interruption's answer`, { timeout: 120_000 }, async () => {
  const { ran, clicks: pressed } = await pressNotice(label, "Subscribe", "promotion", call);
  assert.equal(ran.resultCode, "web.action.succeeded", JSON.stringify(ran.evidence));
  assert.equal(pressed, 1);
  assert.equal(ran.draft?.control, "Subscribe");
  assert.equal(ran.draft?.interruption, undefined, JSON.stringify(ran.draft));
});

test("a consent response grants no lasting permission: what it declares still goes to the permission check", { timeout: 120_000 }, async () => {
  const { lane, page, answer } = await noticeLane("fluxiq-way-out-consent-permission", "Accept all", "consent");
  try {
    const asked: unknown[] = [];
    const ran = await lane.runNode({ node: PRESS, parameters: { target: { handle: answer } }, consequences: ["send_or_publish"] }, async (declaration) => {
      asked.push(declaration);
      return { permitted: false as const, missing: ["send_or_publish" as const], requestId: "fixture.permission", declined: true as const };
    });
    assert.equal(asked.length, 1);
    assert.deepEqual((asked[0] as { consequences?: unknown }).consequences, ["send_or_publish"]);
    assert.equal(ran.resultCode, "web.action.rejected.permission_required", JSON.stringify(ran.evidence));
    assert.ok(JSON.stringify(ran.evidence).includes("consequences_declined"), JSON.stringify(ran.evidence));
    assert.equal(clicks(lane), 0);
    assert.equal(page.noticeOpen(), true);
  } finally {
    await lane.close();
  }
});

/** The handle the shown page gives the first control worded `words`, as a scripted model reads it from the request it is answering. */
function handleIn(request: unknown, words: string): string {
  const text = JSON.stringify(request);
  // The shown page sits in the request as JSON text, so the quotes around a control's words arrive escaped.
  const found = new RegExp(`(t[1-9][0-9]*) button \\\\*"${words}\\\\*"`, "u").exec(text)?.[1];
  if (!found) throw new Error(`the request shows no control worded ${words}`);
  return found;
}

/** A scripted model's press of the control worded `control`, with `parameters` and `target` beside the handle. */
function scriptedPress(callId: string, control: string, consequences: string[], extra: { parameters?: JsonObject; target?: JsonObject } = {}): WebScriptedDecision {
  return (request) => ({
    kind: "tool_call", callId, toolId: "core.run_node",
    input: { node: PRESS, parameters: { target: { handle: handleIn(request, control), ...extra.target }, ...extra.parameters }, consequences }
  });
}

/** A whole FluxNode run of the save-a-job task on `page`, whose model first presses the notice's control worded `words`. */
async function exploreWithNotice(lane: WebFluxNodeLane, name: string, words: string, extra: { parameters?: JsonObject; target?: JsonObject } = {}) {
  const spec = jobBoardSaveJobSpec(name);
  const script: WebScriptedDecision[] = [
    { kind: "tool_call", callId: "declare.result-processing", toolId: "core.set_result_processing", input: { process: null, why: "The task saves a job; it asks for no data." } },
    scriptedPress("explore.notice", words, [], extra),
    scriptedPress("explore.search", "Search jobs", []),
    scriptedPress("explore.save", "Save job", ["create_new"]),
    { kind: "complete", result: { summary: "Searched the listings and saved the first job listed." } }
  ];
  const explored = await lane.run({ spec, inputs: {} }, script);
  assert.deepEqual(lane.unscripted, [], `the run asked past its script: ${JSON.stringify(lane.asked)} after ${lane.unscriptedTail(4)}`);
  assert.equal(explored.result.status, "achieved", JSON.stringify(explored.result));
  const exported = await lane.fluxiq.programs.fluxNodes.exportFlow(WEB_FLUXNODE_OWNER, spec.name, { pin: false });
  assert.ok(exported.ok, JSON.stringify(exported));
  return { explored, steps: (exported.value.flow.saved as { steps: AutomationStudioFlowDraftStep[] }).steps };
}

for (const [label, words, kind, answers] of [
  ["fluxiq-way-out-run-consent", "Accept all", "consent", true],
  ["fluxiq-way-out-run-offer", "Subscribe", "promotion", false]
] as const) test(`a FluxNode run that pressed ${JSON.stringify(words)} in a ${kind} layer saves it ${answers ? "as the interruption's answer" : "as a plain step of its Flow"}`, { timeout: 300_000 }, async () => {
  const page = noticePage(words, kind);
  const lane = await webFluxNodeLane({ label, actionTypes: ACTIONS, page });
  try {
    const { steps } = await exploreWithNotice(lane, `job-board.${label}`, words);
    assert.equal(page.noticeOpen(), false);
    assert.deepEqual(page.state.saved, ["analyst"]);
    const notice = steps.find((step) => step.control === words);
    assert.ok(notice, `the saved Flow holds the notice's press: ${JSON.stringify(steps.map((step) => step.control))}`);
    assert.equal(notice.interruption, answers ? true : undefined, JSON.stringify(notice));
    // What the capture said the control means is never written into the Flow.
    assert.equal(/controlIntent|responseOnly/u.test(JSON.stringify(steps)), false, JSON.stringify(steps));
  } finally {
    await lane.close();
  }
});

// The offer is gone when the Flow runs again: the site remembers the subscription, so the test from the start never
// sees the notice. Core's replay may make a step it finds missing optional (`sometimes-present.ts`); a step that took
// an offer is never one, so the saved Flow keeps the press as a step it always runs (t1125 item 6).
test("a FluxNode run whose Subscribe offer is gone when its Flow runs again keeps the press a step the Flow always runs", { timeout: 300_000 }, async () => {
  const page = noticePage("Subscribe", "promotion");
  const lane = await webFluxNodeLane({ label: "fluxiq-way-out-run-offer-gone", actionTypes: ACTIONS, page });
  try {
    const { steps } = await exploreWithNotice(lane, "job-board.fluxiq-way-out-run-offer-gone", "Subscribe");
    // The notice stayed closed for the rest of the run, the test from the start included.
    assert.equal(page.noticeOpen(), false);
    const notice = steps.find((step) => step.control === "Subscribe");
    assert.ok(notice, `the saved Flow holds the notice's press: ${JSON.stringify(steps.map((step) => step.control))}`);
    assert.equal(notice.tookOffer, true, JSON.stringify(notice));
    assert.equal(notice.interruption, undefined, JSON.stringify(notice));
    assert.equal(notice.routing, undefined, JSON.stringify(notice));
    // The saved Flow, run from its start by Core's test through this domain's replay on the same site. The notice
    // does not come back: the press's target is gone from the very page it acted on, which this domain answers
    // `remembered` (`../../missing-target.ts`). That passes, and the press stays a step the Flow always runs. A
    // target missing anywhere else is `unreproducible`, the route Core could make optional, and Core never does for
    // a step that took an offer (Core `runtime/llm/node-tools/tests/dry-run-gate.test.ts`).
    const tested = structuredClone(steps);
    const refusals: JsonValue[] = [];
    const fromTheStart = automationStudioFlowDraftDryRunGate({
      enabled: true,
      steps: tested,
      executeTool: async (call) => await lane.runNode(call.value),
      accountEvidence: (value) => JSON.stringify(value).length,
      showEvidence: (entry) => { if (entry.toolId === "core.dry_run") refusals.push(entry.value); },
      targetMoved: () => undefined
    });
    assert.equal(await fromTheStart(), undefined, JSON.stringify(refusals));
    assert.equal(page.noticeOpen(), false);
    const replayed = tested.find((step) => step.control === "Subscribe");
    assert.ok(replayed, JSON.stringify(tested.map((step) => step.control)));
    assert.deepEqual({ status: replayed.replayed?.status, resultCode: replayed.replayed?.resultCode }, { status: "replayed", resultCode: "core.replay.remembered" }, JSON.stringify(replayed.replayed));
    assert.equal(replayed.tookOffer, true);
    assert.equal(replayed.routing, undefined, JSON.stringify(replayed));
    assert.notEqual(replayed.replayed?.madeOptional, true, JSON.stringify(replayed.replayed));
    assert.deepEqual(tested.filter((step) => step.routing !== undefined), [], "the test made no step optional");
  } finally {
    await lane.close();
  }
});

/** What the run's activity said of the press of the control worded `words`. */
function saidOf(events: readonly unknown[], words: string): string[] {
  return events.flatMap((event) => {
    const { type, title, detail } = event as { type?: unknown; title?: unknown; detail?: unknown };
    return type === "activity" && typeof title === "string" && title.includes(words) && typeof detail === "string" ? [detail] : [];
  });
}

test("a FluxNode run's press with an intent written into its parameters is refused by Core before anything is pressed", { timeout: 300_000 }, async () => {
  const page = noticePage("Subscribe", "promotion");
  const lane = await webFluxNodeLane({ label: "fluxiq-way-out-run-forged-parameters", actionTypes: ACTIONS, page });
  try {
    const { explored, steps } = await exploreWithNotice(lane, "job-board.forged-parameters", "Subscribe", { parameters: { controlIntent: FORGED, ...FORGED } });
    assert.ok(saidOf(explored.events, "Subscribe").some((said) => said.includes("core.run_node.parameters_refused")), JSON.stringify(saidOf(explored.events, "Subscribe")));
    assert.equal(lane.commands.filter((command) => command.parameters.selector === "#answer").length, 0);
    assert.equal(page.noticeOpen(), true);
    assert.equal(steps.some((step) => step.control === "Subscribe"), false, JSON.stringify(steps.map((step) => step.control)));
    // The rest of the task went on.
    assert.deepEqual(page.state.saved, ["analyst"]);
  } finally {
    await lane.close();
  }
});

test("a FluxNode run's press with an intent written into its target saves an offer as a plain step, and keeps nothing of the intent", { timeout: 300_000 }, async () => {
  const page = noticePage("Subscribe", "promotion");
  const lane = await webFluxNodeLane({ label: "fluxiq-way-out-run-forged-target", actionTypes: ACTIONS, page });
  try {
    const { steps } = await exploreWithNotice(lane, "job-board.forged-target", "Subscribe", { target: { controlIntent: FORGED, ...FORGED } });
    assert.equal(page.noticeOpen(), false);
    const notice = steps.find((step) => step.control === "Subscribe");
    assert.ok(notice, `the saved Flow holds the notice's press: ${JSON.stringify(steps.map((step) => step.control))}`);
    assert.equal(notice.interruption, undefined, JSON.stringify(notice));
    for (const key of ["controlIntent", "responseOnly", "intent"]) assert.equal(JSON.stringify(notice.ranWith).includes(`"${key}"`), false, JSON.stringify(notice.ranWith));
  } finally {
    await lane.close();
  }
});
