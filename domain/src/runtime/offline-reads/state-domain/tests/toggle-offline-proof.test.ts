// The offline proof for a press that flips its own control's words (t1125). A web FluxNode explores the job-board
// task (search, then save the first job listed) through the real web host and a paired client over Core's gateway,
// with a scripted model, on a page whose Save control reads "Saved" once pressed. The client answers that press as
// the extension does, saying what the press changed about its control (`toggle`, `toggleBefore`,
// `apps/extension/src/content/actions/click.ts`), and takes `ensureState` as the extension's click verb does: a
// control that already shows it is not pressed, and the answer says `skipped: "already_in_state"`.
//
// The Flow it drafts carries the press with the state it left (`parameters.ensureState`, a stated toggle), which the
// exploration's own press never sent. Core's offline engine must still run that Flow on that very recording, through
// this domain's half of the trace state rule (`../stated-toggle.ts`), pass it, and ask no model; the next run
// replays it with none, and on a page where the job is already saved the replay's press is not made.
//
// That last replay's own recording holds a press the client skipped (`skipped: "already_in_state"`), a no-op. Walked
// by Core's trace state rule through this domain, the Flow's own commands are answered from it, and the same press
// sent plain, which on that page would unsave the job, is not: the recorded no-op stands for no press that would act
// (`../press-answer-fits.ts`, t1134).
//
// The counts are said with `t.diagnostic`, so a run of this test is its own record.

import assert from "node:assert/strict";
import test from "node:test";
import { clientGatewayTraceStateEndCheck, clientGatewayTraceStateIsBookkeepingCall, clientGatewayTraceStateRecording, ClientGatewayTraceStateWalker, clientGatewayTraceStateVerdict, readClientGatewayTraceOperation, type ClientGatewayTraceOperation, type ClientGatewayTraceRecordedPayload, type ClientGatewayTraceStateAnswer, type ClientGatewayTraceStateGapCode, type ClientGatewayTraceStateRecordedCall } from "fluxiq/client-gateway";
import type { JsonObject } from "fluxiq/core";
import { webToggleSignatureOf, webToggleSignatureShown, webToggleSignatureValue, type WebToggleReading } from "../../../../actions/toggle-signature";
import { JOB_BOARD_LISTINGS, JOB_BOARD_SCENARIO, JOB_BOARD_START, jobBoardSaveJobSpec, saveJobExplorationScript, webFluxNodeLane, type JobBoardPage, type JobBoardPageState, type JobBoardSite, type WebClientAnswer, type WebClientCommand, type WebFluxNodeRunEvent } from "../../../../tests/web-fluxnode";
import { webTraceStateDomain } from "..";

const ACTIONS = ["web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];
const SAVE = "Save job";
const SAVED = "Saved";

type OfflineEvent = Extract<WebFluxNodeRunEvent, { type: "offline" }>;
type Listing = (typeof JOB_BOARD_LISTINGS)[number];

/** The job-board search page with a Save control that says whether its job is saved, and unsaves it when pressed again. */
function togglingJobBoardPage(): JobBoardPage & { listingOf(parameters: JsonObject): Listing | undefined; label(listing: Listing): string } {
  const state: JobBoardPageState = { searched: false, saved: [], page: 1 };
  const site: JobBoardSite = { reversed: false, search: { id: "search", text: "Search jobs" }, gone: [] };
  const listed = (): Listing[] => [...JOB_BOARD_LISTINGS];
  const shown = (listing: Listing) => `${listing.title} ${listing.place} page ${state.page}`;
  const label = (listing: Listing) => (state.saved.includes(listing.key) ? SAVED : SAVE);
  const listingOf = (parameters: JsonObject): Listing | undefined => {
    const element = parameters.element as { context?: { record?: { text?: unknown } } } | undefined;
    const recorded = element?.context?.record?.text;
    const position = /^#save-(\d+)$/u.exec(String(parameters.selector))?.[1];
    return typeof recorded === "string" ? listed().find((each) => shown(each) === recorded) : position === undefined ? undefined : listed()[Number(position) - 1];
  };
  const page = {
    state, site, listingOf, label,
    snapshot: (): JsonObject => ({
      url: JOB_BOARD_START, title: "Job board", text: state.searched ? `${listed().length} jobs found, page ${state.page}` : "Find your next job",
      viewport: { width: 1200, height: 800, scrollX: 0, scrollY: 0 },
      interactiveElements: [
        { tagName: "button", selector: `#${site.search.id}`, visibleText: site.search.text, attributes: { id: site.search.id, type: "submit" } },
        ...(state.searched ? listed().map((listing, index) => ({
          tagName: "button", selector: `#save-${index + 1}`, visibleText: label(listing), attributes: { id: `save-${index + 1}` },
          context: { record: { text: shown(listing) } }
        })) : [])
      ]
    }),
    apply: (actionType: string, parameters: JsonObject): boolean => {
      if (actionType === "web.browser.navigate") page.reset();
      if (actionType !== "web.dom.click") return true;
      const element = parameters.element as { tagName?: unknown; visibleText?: unknown } | undefined;
      if (parameters.selector === `#${site.search.id}` || (element?.tagName === "button" && element.visibleText === site.search.text)) {
        state.searched = true;
        return true;
      }
      if (!state.searched) return false;
      const listing = listingOf(parameters);
      if (!listing) return false;
      state.saved = state.saved.includes(listing.key) ? state.saved.filter((key) => key !== listing.key) : [...state.saved, listing.key];
      return true;
    },
    // A visit starts a fresh search; what was saved stays saved, as on a real site.
    reset: () => {
      state.searched = false;
      state.page = 1;
    }
  };
  return page;
}

/** The client's answer to a press on a job's control, as the extension's click verb gives it (header); anything else is the lane's default. */
function extensionLikeAnswer(page: ReturnType<typeof togglingJobBoardPage>) {
  return (command: WebClientCommand): WebClientAnswer | undefined => {
    if (command.actionType !== "web.dom.click") return undefined;
    const listing = page.state.searched ? page.listingOf(command.parameters) : undefined;
    if (!listing) return undefined;
    const reading = (): WebToggleReading => ({ states: {}, name: page.label(listing), classes: [[]] });
    const before = reading();
    const asked = webToggleSignatureValue(command.parameters.ensureState);
    if (asked !== undefined && webToggleSignatureShown(asked, before)) return { status: "succeeded", payload: { clicked: false, skipped: "already_in_state" } };
    page.apply(command.actionType, command.parameters);
    const after = reading();
    const toggle = webToggleSignatureOf(before, after);
    const toggleBefore = webToggleSignatureOf(after, before);
    return { status: "succeeded", payload: { clicked: true, ...(toggle ? { toggle: toggle as unknown as JsonObject } : {}), ...(toggleBefore ? { toggleBefore: toggleBefore as unknown as JsonObject } : {}) } };
  };
}

/** What the client sent while `on`: each command with the answer it got, as the trace records the pair. */
type Tape = { on: boolean; readonly calls: Array<{ readonly command: WebClientCommand; readonly answer: ClientGatewayTraceRecordedPayload }> };

/**
 * `answer`, taped. While the tape runs, a command `answer` leaves to the lane is answered here as the lane answers it
 * (`../../../../tests/web-fluxnode/lane.ts`): the page acts, and the answer carries the page after it. A press the page
 * finds no target for changed nothing; it is left to the lane, which fails it, and taped as failed.
 */
function taped(page: ReturnType<typeof togglingJobBoardPage>, answer: (command: WebClientCommand) => WebClientAnswer | undefined, tape: Tape) {
  return (command: WebClientCommand): WebClientAnswer | undefined => {
    const given = answer(command);
    if (!tape.on || given === "lost") return given;
    const answered: WebClientAnswer | undefined = given ?? (page.apply(command.actionType, command.parameters) ? { status: "succeeded", payload: { clicked: true } } : undefined);
    const recorded = answered === undefined ? { commandId: command.commandId, status: "failed" }
      : answered.status === "succeeded" ? { commandId: command.commandId, status: "succeeded", payload: { ...answered.payload, snapshot: page.snapshot() } }
        : { commandId: command.commandId, status: "failed", failure: answered.failure };
    tape.calls.push({ command, answer: recorded });
    return answered;
  };
}

/** The taped calls as Core's engine reads a trace's (`client-gateway/trace-state/recorded-calls.ts`), its bookkeeping left out. */
function recordedCalls(tape: Tape): ClientGatewayTraceStateRecordedCall[] {
  return tape.calls.flatMap(({ command, answer }) => {
    const metadata = command.payload.metadata as { callId?: unknown } | undefined;
    const callId = typeof metadata?.callId === "string" ? metadata.callId : null;
    return clientGatewayTraceStateIsBookkeepingCall(callId) ? [] : [{ command, answer, callId }];
  }).map(({ command, answer, callId }, ordinal) => ({ ordinal, sequence: ordinal, operation: readClientGatewayTraceOperation(command.payload), callId, answer, latencyMs: null, redacted: false }));
}

/** `commands` walked by Core's trace state rule over `calls`, through this domain, with the walk's verdict. */
function walked(calls: readonly ClientGatewayTraceStateRecordedCall[], commands: readonly ClientGatewayTraceOperation[]) {
  const recording = clientGatewayTraceStateRecording({ calls, domain: webTraceStateDomain });
  const walker = new ClientGatewayTraceStateWalker(recording, webTraceStateDomain);
  const answers: ClientGatewayTraceStateAnswer[] = commands.map((command) => walker.answer(command));
  const gaps = answers.flatMap((answer): ClientGatewayTraceStateGapCode[] => (answer.status === "gap" ? [answer.code] : []));
  return { answers, verdict: clientGatewayTraceStateVerdict({ recording, end: clientGatewayTraceStateEndCheck(recording, walker), gaps }) };
}

/** A press as a Flow without the stated toggle sends it: the same call, its `ensureState` left out. */
function sentPlain(operation: ClientGatewayTraceOperation): ClientGatewayTraceOperation {
  const { ensureState: _stated, ...parameters } = operation.compared.parameters as JsonObject;
  return readClientGatewayTraceOperation({ actionType: operation.actionType, target: operation.compared.target, parameters });
}

/** An answer as the walk said it, short. */
function said(answer: ClientGatewayTraceStateAnswer | undefined): JsonObject {
  if (answer === undefined) return { status: "none" };
  return answer.status === "answered" ? { status: answer.status, rule: answer.rule, entry: answer.entry } : { status: answer.status, code: answer.code, refusedEntry: answer.refusedEntry };
}

/** The engine's report as the model was shown it (Core's `offline-engine/presented.ts`), from the request the script had no answer for. */
function offlineSaid(request: unknown): string {
  const text = JSON.stringify(request ?? null);
  const escaped = text.indexOf('engine\\":\\"offline');
  const at = escaped >= 0 ? escaped : text.indexOf('"engine":"offline');
  return at < 0 ? "the request carries no engine report" : text.slice(at, at + 2500);
}

test(`${JOB_BOARD_SCENARIO}: a press that flips its control's words passes the offline engine on its own exploration, and replays without pressing again`, { timeout: 300_000 }, async (t) => {
  const page = togglingJobBoardPage();
  const tape: Tape = { on: false, calls: [] };
  const lane = await webFluxNodeLane({ label: "t1125-toggle-proof", actionTypes: ACTIONS, page, answer: taped(page, extensionLikeAnswer(page), tape) });
  const spec = jobBoardSaveJobSpec("job-board.save-first-job-toggle", true);
  try {
    const explored = await lane.run({ spec, inputs: {} }, saveJobExplorationScript());
    // An engine that fails the run's own recording asks the model for a repair turn the script does not hold.
    if (lane.unscripted.length > 0) t.diagnostic(offlineSaid(lane.unscriptedRequests[0]));
    assert.deepEqual(lane.unscripted, [], `the exploring run asked past its script after ${JSON.stringify(explored.events.filter((event) => event.type === "offline"))}`);
    assert.equal(explored.result.status, "achieved", JSON.stringify(explored.result));
    assert.equal(explored.result.path, "explored");
    assert.deepEqual(page.state.saved, ["analyst"]);

    // The engine ran once after the draft, on the run's own recording, and passed it with no model call.
    const offline = explored.events.filter((event): event is OfflineEvent => event.type === "offline" && event.scope === "after_draft");
    assert.deepEqual(offline.map((event) => event.phase), ["started", "ended"], JSON.stringify(offline));
    const [started, ended] = offline as [OfflineEvent, OfflineEvent];
    assert.deepEqual(ended.outcome, { passed: 1, failed: 0, notCovered: 0, verdict: "passed" }, JSON.stringify({ offline: explored.result.offline, ended }));
    const engineCalls = lane.asked.filter((call) => call.at >= started.at && call.at <= ended.at).length;
    assert.equal(engineCalls, 0);
    assert.equal(explored.scriptedUsed, saveJobExplorationScript().length);

    // The next run replays it, with no model call, and the press it sends states the state it keeps.
    page.reset();
    page.state.saved = [];
    lane.commands.length = 0;
    const askedBefore = lane.asked.length;
    const replayed = await lane.run({ name: spec.name, inputs: {} });
    assert.equal(replayed.result.status, "achieved", `the first replay: ${JSON.stringify({ commands: lane.commands, unscripted: lane.unscripted, tail: lane.unscriptedTail(4) })}`);
    assert.equal(replayed.result.path, "replayed");
    assert.equal(replayed.result.cost.calls, 0);
    assert.deepEqual(lane.asked.slice(askedBefore), []);
    const presses = lane.commands.filter((command) => command.actionType === "web.dom.click");
    assert.deepEqual(presses.map((command) => command.parameters.selector), ["#search", "#save-1"]);
    assert.ok(presses[1]!.parameters.ensureState !== undefined, "the replayed press states the state it keeps");
    assert.deepEqual(page.state.saved, ["analyst"]);

    // On a page where the job is already saved, the replay's press states the state it keeps and is not made, so the
    // job stays saved. What the run does after a Flow whose only act was already done is not this test's subject: it
    // asks the model, which this lane's script does not answer, so the run's ending is said and not asserted.
    page.reset();
    lane.commands.length = 0;
    tape.on = true;
    const again = await lane.run({ name: spec.name, inputs: {} });
    tape.on = false;
    const savePresses = lane.commands.filter((command) => command.actionType === "web.dom.click" && command.parameters.selector === "#save-1");
    assert.equal(savePresses.length, 1, JSON.stringify(lane.commands.map((command) => [command.actionType, command.parameters.selector])));
    assert.ok(savePresses[0]!.parameters.ensureState !== undefined, "the replayed press states the state it keeps");
    assert.deepEqual(page.state.saved, ["analyst"], "a replay never unsaves a job that is already saved");

    // That replay's own recording, walked by Core's trace state rule through this domain (header). Its skipped press
    // answers the Flow's own stated press as the no-op it was, and never the same press sent plain, which on this page
    // would act. Being a no-op, it is no act a Flow must repeat on this recording: what that press is for is the
    // exploration's recording to say, where it landed.
    const recorded = recordedCalls(tape);
    const skipped = recorded.findIndex((call) => call.operation.actionType === "web.dom.click" && (call.answer?.payload as JsonObject | undefined)?.skipped === "already_in_state");
    assert.ok(skipped >= 0, `the recording holds the skipped press: ${JSON.stringify(recorded.map((call) => [call.operation.actionType, call.answer?.status]))}`);
    const own = walked(recorded, recorded.map((call) => call.operation));
    assert.deepEqual(said(own.answers[skipped]), { status: "answered", rule: "act_recorded_no_effect", entry: skipped }, JSON.stringify(own.answers));
    assert.deepEqual(own.answers.filter((answer) => answer.status === "gap"), [], JSON.stringify(own.answers));
    const plain = walked(recorded, recorded.slice(0, skipped + 1).map((call, index) => (index === skipped ? sentPlain(call.operation) : call.operation)));
    assert.deepEqual(said(plain.answers[skipped]), { status: "gap", code: "argument_mismatch", refusedEntry: skipped }, "a recorded no-op never answers a press that would act");
    const without = walked(recorded, recorded.flatMap((call, index) => (index === skipped ? [] : [call.operation])));
    assert.deepEqual(without.answers.filter((answer) => answer.status === "gap"), [], JSON.stringify(without.answers));
    assert.notEqual(without.verdict.verdict, "fail", JSON.stringify(without.verdict));
    t.diagnostic(JSON.stringify({ alreadySavedRecording: { calls: recorded.map((call) => call.operation.actionType), skippedPress: skipped, ownCommands: { skippedPress: said(own.answers[skipped]), verdict: own.verdict.verdict, reasons: own.verdict.reasons }, pressSentPlain: said(plain.answers[skipped]), pressLeftOut: { verdict: without.verdict.verdict, reasons: without.verdict.reasons } } }));
    t.diagnostic(JSON.stringify({ scenario: JOB_BOARD_SCENARIO, exploringRunModelCalls: explored.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls, alreadySavedReplay: { status: again.result.status, path: again.result.path, modelCalls: again.result.cost.calls } }));
  } finally {
    await lane.close();
  }
});
