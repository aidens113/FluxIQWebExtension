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
// The counts are said with `t.diagnostic`, so a run of this test is its own record.

import assert from "node:assert/strict";
import test from "node:test";
import type { JsonObject } from "fluxiq/core";
import { webToggleSignatureOf, webToggleSignatureShown, webToggleSignatureValue, type WebToggleReading } from "../../../../actions/toggle-signature";
import { JOB_BOARD_LISTINGS, JOB_BOARD_SCENARIO, JOB_BOARD_START, jobBoardSaveJobSpec, saveJobExplorationScript, webFluxNodeLane, type JobBoardPage, type JobBoardPageState, type JobBoardSite, type WebClientAnswer, type WebClientCommand, type WebFluxNodeRunEvent } from "../../../../tests/web-fluxnode";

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

/** The engine's report as the model was shown it (Core's `offline-engine/presented.ts`), from the request the script had no answer for. */
function offlineSaid(request: unknown): string {
  const text = JSON.stringify(request ?? null);
  const escaped = text.indexOf('engine\\":\\"offline');
  const at = escaped >= 0 ? escaped : text.indexOf('"engine":"offline');
  return at < 0 ? "the request carries no engine report" : text.slice(at, at + 2500);
}

test(`${JOB_BOARD_SCENARIO}: a press that flips its control's words passes the offline engine on its own exploration, and replays without pressing again`, { timeout: 300_000 }, async (t) => {
  const page = togglingJobBoardPage();
  const lane = await webFluxNodeLane({ label: "t1125-toggle-proof", actionTypes: ACTIONS, page, answer: extensionLikeAnswer(page) });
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
    const again = await lane.run({ name: spec.name, inputs: {} });
    const savePresses = lane.commands.filter((command) => command.actionType === "web.dom.click" && command.parameters.selector === "#save-1");
    assert.equal(savePresses.length, 1, JSON.stringify(lane.commands.map((command) => [command.actionType, command.parameters.selector])));
    assert.ok(savePresses[0]!.parameters.ensureState !== undefined, "the replayed press states the state it keeps");
    assert.deepEqual(page.state.saved, ["analyst"], "a replay never unsaves a job that is already saved");
    t.diagnostic(JSON.stringify({ scenario: JOB_BOARD_SCENARIO, exploringRunModelCalls: explored.result.cost.calls, offlineEngine: ended.outcome, offlineEngineModelCalls: engineCalls, replayModelCalls: replayed.result.cost.calls, alreadySavedReplay: { status: again.result.status, path: again.result.path, modelCalls: again.result.cost.calls } }));
  } finally {
    await lane.close();
  }
});
