// A build navigates only to an address it was shown.
//
// Live run 28 (`run-munvvc3z-3eadc185`, bigbox-retail): the build never opened
// the first product's page, composed its address from that product's slug and
// the second product's item id, and navigated there. The site routes by id, so
// the Flow's "first product" step opened the second product, and the goal
// missed three facts. The stub site below is that shape: a home page that
// links to one product, a search box, and a product route read by id.

import assert from "node:assert/strict";
import test from "node:test";
import { AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_LIMITS, runWithAutomationStudioEvidenceBuildScope } from "fluxiq/automation";
import type { JsonObject, JsonValue } from "fluxiq/core";
import { createWebAutomationLlmEvidenceRuntime, WEB_LLM_RUN_NODE_TOOL_ID, type WebLlmEvidenceGateway } from "../..";
import type { WebLlmSnapshotBinding } from "../../sanitize";
import { createWebNodeBuildStatePersistence, type WebNodeBuildKey } from "../build-state";
import type { WebRunnableNode } from "../catalog";
import { createWebNodeShownAddresses, type WebNodeShownAddresses } from "../shown-addresses";
import { shownHandle, shownPageLines } from "../../page-view/tests/shown-page-lines";
import { coreBuildStateStore } from "../build-state/tests/core-store";

const PROJECT = { projectId: "project.bigbox", flowId: "flow.bigbox" };
const ORIGIN = "https://store.test";
const START = `${ORIGIN}/scenarios/bigbox-retail/`;
/** The product the home page links to. */
const SHOWN_ITEM = `${ORIGIN}/scenarios/bigbox-retail/ip/kitchen-napkins/418831402`;
/** The address run 28 composed: the other product's slug with the shown product's id. */
const MADE_UP_ITEM = `${ORIGIN}/scenarios/bigbox-retail/ip/paper-towels/418831402`;
const SEARCH = `${ORIGIN}/scenarios/bigbox-retail/search`;
/** A step of the saved Flow whose address no page in this stub shows. */
const FLOW_ITEM = `${ORIGIN}/scenarios/bigbox-retail/ip/paper-towels/418830127`;
const NAVIGATE = "web.output.browser-navigate";
const SNAPSHOT = "web.output.dom-capture_snapshot";
const CLICK = "web.output.dom-click";
const TYPE = "web.output.dom-type";

type Call = { node: string; parameters: JsonObject };
type Runtime = ReturnType<typeof createWebAutomationLlmEvidenceRuntime>;
/** How Core frames a call: its build, its opening of a round, the brief it runs under beside others, and whether it is Core's own move. */
type Frame = { buildId?: string; opening?: "fresh" | "continuing"; callScope?: string; move?: "core" };

/**
 * A call as Core's registry runs it: inside the build's frame, marked as Core's
 * opening of a round only where Core would mark it
 * (`AS/runtime/llm/harness-options/evidence-build-scope.ts`).
 */
function exec(runtime: Runtime, input: Parameters<Runtime["executeTool"]>[0], frame: Frame = {}) {
  return runWithAutomationStudioEvidenceBuildScope({ projectId: input.projectId, flowId: input.flowId, buildId: "build.one", ...frame }, () => runtime.executeTool(input));
}

test("a navigation to an item address no evidence showed is refused, and nothing is dispatched", async () => {
  const site = bigbox();
  await arrive(site);

  const went = await call(site, "call.made-up", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } });

  assert.equal(went.resultCode, "web.action.rejected.address_not_shown");
  assert.equal(went.effectApplied, false);
  const refusal = went.evidence as JsonObject & { code: string; detail: { reason: string; instead: string[] }; page?: { location: string; page: string } };
  assert.equal(refusal.code, "address_not_shown");
  assert.equal(refusal.detail.reason, "address_not_shown");
  // What to do instead, in this domain's words: press the link, use an address the build was shown, or search again (t743).
  assert.equal(refusal.detail.instead.length, 3);
  assert.match(refusal.detail.instead[0]!, /web\.output\.dom-click/u);
  assert.match(refusal.detail.instead[1]!, /any brief of this build was shown or stood on/u);
  assert.match(refusal.detail.instead[2]!, /typed search .* site's own search field/u);
  // The page comes back, so the link that does go there can be pressed next.
  assert.equal(refusal.page?.location, START);
  // The link with its query, as the packet now shows it (t200).
  assert.equal(shownPageLines(refusal).some((line) => line.line.includes("?variant=1")), true, refusal.page?.page);
  // Refused before the command went out, and never a step of the Flow.
  assert.equal(site.navigations().includes(MADE_UP_ITEM), false);
  assert.equal(went.draft?.ranWith, undefined);
});

test("a shown link's address, the start location and the page already open are all allowed", async () => {
  const site = bigbox();
  await arrive(site);

  const linked = await call(site, "call.linked", { node: NAVIGATE, parameters: { url: SHOWN_ITEM } });
  assert.equal(linked.resultCode, "web.action.succeeded");
  // Back to where the Flow starts, written without its trailing slash.
  const home = await call(site, "call.home", { node: NAVIGATE, parameters: { url: START.slice(0, -1) } });
  assert.equal(home.resultCode, "web.action.succeeded");
  // The item page was visited, so going back to it is going back, not guessing.
  const again = await call(site, "call.again", { node: NAVIGATE, parameters: { url: `${SHOWN_ITEM}#reviews` } });
  assert.equal(again.resultCode, "web.action.succeeded");
  assert.deepEqual(site.navigations(), [START, SHOWN_ITEM, START.slice(0, -1), `${SHOWN_ITEM}#reviews`]);
});

test("a shown link's own query may be navigated to, since the packet shows it (t200)", async () => {
  const site = bigbox();
  await arrive(site);

  const linked = await call(site, "call.linked-query", { node: NAVIGATE, parameters: { url: `${SHOWN_ITEM}?variant=1` } });
  assert.equal(linked.resultCode, "web.action.succeeded");
  const other = await call(site, "call.other-query", { node: NAVIGATE, parameters: { url: `${SHOWN_ITEM}?variant=2` } });
  assert.equal(other.resultCode, "web.action.rejected.address_not_shown");
  assert.deepEqual(site.navigations(), [START, `${SHOWN_ITEM}?variant=1`]);
});

test("a query the build never met is refused, even on a path it was shown", async () => {
  const site = bigbox();
  await arrive(site);

  // The packet shows the item's path and never a query, so a query is the model's own.
  const sized = await call(site, "call.sized", { node: NAVIGATE, parameters: { url: `${SHOWN_ITEM}?variant=2` } });
  assert.equal(sized.resultCode, "web.action.rejected.address_not_shown");
  // A search the build did not perform is a search address it composed.
  const searched = await call(site, "call.searched", { node: NAVIGATE, parameters: { url: `${SEARCH}?q=paper+towels` } });
  assert.equal(searched.resultCode, "web.action.rejected.address_not_shown");
});

test("a site search the build performed may be run again with other words, and only that", async () => {
  const site = bigbox();
  const looked = await arrive(site);
  const box = handleOf(looked, "Search");
  const go = handleOf(looked, "Go");
  assert.equal((await call(site, "call.type", { node: TYPE, parameters: { target: { handle: box }, text: "paper towels" } })).resultCode, "web.action.succeeded");
  assert.equal((await call(site, "call.press", { node: CLICK, parameters: { target: { handle: go } } })).resultCode, "web.action.succeeded");
  assert.equal(site.location(), `${SEARCH}?q=paper+towels&store=12`);

  // Same path, same keys, the typed words replaced and the store kept: the same search, for other words.
  const napkins = await call(site, "call.napkins", { node: NAVIGATE, parameters: { url: `${SEARCH}?store=12&q=napkins` } });
  assert.equal(napkins.resultCode, "web.action.succeeded");
  // A key the search never had, or a changed value the build did not type, is not that search.
  const sorted = await call(site, "call.sorted", { node: NAVIGATE, parameters: { url: `${SEARCH}?q=napkins&store=12&sort=price` } });
  assert.equal(sorted.resultCode, "web.action.rejected.address_not_shown");
  const otherStore = await call(site, "call.other-store", { node: NAVIGATE, parameters: { url: `${SEARCH}?q=napkins&store=13` } });
  assert.equal(otherStore.resultCode, "web.action.rejected.address_not_shown");
});

test("an address a read gave back may be navigated to, query and all", async () => {
  const site = bigbox({ readRows: [{ name: "Paper towels", url: "/scenarios/bigbox-retail/ip/paper-towels/418830127?variant=2" }] });
  await arrive(site);
  const read = await call(site, "call.read", { node: "web.output.dom-wait_for_text", parameters: { text: "Napkins" } });
  assert.equal(read.resultCode, "web.inspect.succeeded");

  const went = await call(site, "call.row", { node: NAVIGATE, parameters: { url: `${ORIGIN}/scenarios/bigbox-retail/ip/paper-towels/418830127?variant=2` } });
  assert.equal(went.resultCode, "web.action.succeeded");
});

test("a replay of a saved step navigates where the step says, as it always did", async () => {
  const site = bigbox();
  const replayed = await exec(site.runtime, {
    ...PROJECT, callId: "dryrun.1.2", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission: async () => ({ permitted: true as const }),
    value: { replay: "step", node: NAVIGATE, parameters: { url: MADE_UP_ITEM }, consequences: [] }
  });
  assert.equal(replayed.resultCode, "core.replay.replayed");
  assert.equal(site.navigations().includes(MADE_UP_ITEM), true);
});

test("a new build of the flow, under another build id, starts with nothing its last build was shown or searched (t743)", async () => {
  const site = bigbox();
  const results = await search(site, {}, await arrive(site));

  // The next build re-arms the rule: it has not searched. It opens on a blank
  // tab, because a look reads the page as it stands and the results page would
  // show this build the address itself.
  site.blank();
  await arrive(site, { buildId: "build.two" });
  const again = await call(site, "call.results", { node: NAVIGATE, parameters: { url: results } }, { buildId: "build.two" });
  assert.equal(again.resultCode, "web.action.rejected.address_not_shown");
});

// Office rerun round 4 (`run-mvgvyaip-d856e135`, t743): a repair brief and a
// reset brief were refused navigations to the pages the first brief had
// searched for and stood on, because each brief's fresh opening forgot what the
// build had been shown. What a build was shown and typed belongs to the build.
test("a second brief's fresh opening keeps what the first brief was shown and typed: its search page is admitted (t743)", async () => {
  const site = bigbox();
  const results = await search(site, { callScope: "brief-1" }, await arrive(site, { callScope: "brief-1" }));

  site.blank();
  await arrive(site, { callScope: "brief-2" });
  const again = await call(site, "call.results", { node: NAVIGATE, parameters: { url: results } }, { callScope: "brief-2" });
  assert.equal(again.resultCode, "web.action.succeeded");
  // The same search with other words: the first brief typed the words it replaces.
  const other = await call(site, "call.napkins", { node: NAVIGATE, parameters: { url: `${SEARCH}?q=napkins&store=12` } }, { callScope: "brief-2" });
  assert.equal(other.resultCode, "web.action.succeeded");
  // An address no brief of the build was shown is still refused.
  const madeUp = await call(site, "call.made-up", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } }, { callScope: "brief-2" });
  assert.equal(madeUp.resultCode, "web.action.rejected.address_not_shown");
});

test("a reset brief may go to a page the first brief stood on, which no page it was shown links to (t743)", async () => {
  const site = bigbox({ readRows: [{ name: "Paper towels", url: "/scenarios/bigbox-retail/ip/paper-towels/418830127" }] });
  await arrive(site, { callScope: "brief-1" });
  assert.equal((await call(site, "call.read", { node: "web.output.dom-wait_for_text", parameters: { text: "Napkins" } }, { callScope: "brief-1" })).resultCode, "web.inspect.succeeded");
  assert.equal((await call(site, "call.item", { node: NAVIGATE, parameters: { url: FLOW_ITEM } }, { callScope: "brief-1" })).resultCode, "web.action.succeeded");

  site.blank();
  await arrive(site, { callScope: "reset-1" });
  const went = await call(site, "call.reset-item", { node: NAVIGATE, parameters: { url: FLOW_ITEM } }, { callScope: "reset-1" });
  assert.equal(went.resultCode, "web.action.succeeded");
});

test("a host restarted mid-build still admits, for a later brief, what an earlier brief was shown and typed (t743)", async () => {
  const store = coreBuildStateStore();
  const site = bigbox({ store });
  const results = await search(site, { callScope: "brief-1" }, await arrive(site, { callScope: "brief-1" }));

  const restarted = bigbox({ store });
  await arrive(restarted, { callScope: "brief-2" });
  assert.equal((await call(restarted, "call.results", { node: NAVIGATE, parameters: { url: results } }, { callScope: "brief-2" })).resultCode, "web.action.succeeded");
  assert.equal((await call(restarted, "call.made-up", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } }, { callScope: "brief-2" })).resultCode, "web.action.rejected.address_not_shown");
});

// The same round: Core's own pre-trial looks went to each list's place through
// the arrival node and were refused unrun by this rule. A move Core makes
// itself is framed `move: "core"`, which a model-written call never carries.
test("a navigation Core frames as its own move runs to an address never shown; the same call unframed is refused (t743)", async () => {
  const site = bigbox();
  await arrive(site);

  const written = await call(site, "call.model", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } });
  assert.equal(written.resultCode, "web.action.rejected.address_not_shown");
  assert.equal(site.navigations().includes(MADE_UP_ITEM), false);

  const moved = await call(site, "site-reset.look.1.arrival", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } }, { move: "core" });
  assert.equal(moved.resultCode, "web.action.succeeded");
  assert.deepEqual(site.navigations(), [START, MADE_UP_ITEM]);
});

// Live run 38 (`run-muqilf9s-c3211328`, cause C8): the re-author's opening
// forgot everything the build had been shown, and its navigation to the Flow's
// own step-3 address was refused `address_not_shown` four times. A round whose
// draft holds the Flow opens with Core's look carrying the Flow's calls under
// `held`: it forgets nothing, and a held navigation's address counts as shown,
// since it passed this rule when it first ran. Nothing else is widened.
test("a round that continues the Flow may go to the Flow's own step address, from nothing remembered (run 38 C8)", async () => {
  const site = bigbox();
  site.at(START);

  const opened = await continuing(site, [{ node: NAVIGATE, parameters: { url: START } }, { node: CLICK, parameters: { target: { handle: "t1" } } }, { node: NAVIGATE, parameters: { url: FLOW_ITEM } }]);
  assert.equal(opened.resultCode, "web.inspect.succeeded");
  // A look on the page where the test left it: nothing was navigated.
  assert.deepEqual(site.navigations(), []);

  const went = await call(site, "call.flow-step", { node: NAVIGATE, parameters: { url: FLOW_ITEM } });
  assert.equal(went.resultCode, "web.action.succeeded");
  // An address neither the page nor the Flow holds is still refused.
  const madeUp = await call(site, "call.made-up", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } });
  assert.equal(madeUp.resultCode, "web.action.rejected.address_not_shown");
});

test("a round that continues the Flow forgets nothing its build was shown and searched", async () => {
  const site = bigbox();
  const looked = await arrive(site);
  await call(site, "call.type", { node: TYPE, parameters: { target: { handle: handleOf(looked, "Search") }, text: "paper towels" } });
  await call(site, "call.press", { node: CLICK, parameters: { target: { handle: handleOf(looked, "Go") } } });
  const results = site.location()!;
  site.at(START);

  assert.equal((await continuing(site, [{ node: NAVIGATE, parameters: { url: START } }])).resultCode, "web.inspect.succeeded");
  const again = await call(site, "call.results", { node: NAVIGATE, parameters: { url: results } });
  assert.equal(again.resultCode, "web.action.succeeded");
});

test("held calls count only on Core's own opening look, never on a call Core did not mark as one, whatever its id", async () => {
  const site = bigbox();
  await arrive(site);
  const held = [{ node: NAVIGATE, parameters: { url: FLOW_ITEM } }];

  for (const callId of ["call.held", "initial.core.run_node", "initial.model.1"]) {
    // Any call the model may still make carries no `held`; a look is no call of the model's at all (t1103).
    const sent = await exec(site.runtime, { ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: START, value: { node: NAVIGATE, parameters: { url: START }, consequences: [], held } });
    assert.equal(sent.resultCode, "web.action.rejected.invalid_input", callId);
    assert.equal((sent.evidence as { detail?: { reason?: string } }).detail?.reason, "unexpected_input_keys", callId);
    const looked = await exec(site.runtime, { ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: START, value: { node: SNAPSHOT, parameters: {}, consequences: [], held } });
    assert.equal(looked.resultCode, "web.look.retired", callId);
  }
  const went = await call(site, "call.flow-step", { node: NAVIGATE, parameters: { url: FLOW_ITEM } });
  assert.equal(went.resultCode, "web.action.rejected.address_not_shown");
});

// t728: what a build was shown is kept in Core's durable build state too.
test("a host restarted mid-build may still go where its build was shown before the restart, and nowhere else (t728)", async () => {
  const store = coreBuildStateStore();
  const site = bigbox({ store });
  // The move's answer showed the build the page and its links.
  await arrive(site);

  const restarted = bigbox({ store });
  restarted.at(START);
  assert.equal((await call(restarted, "call.shown", { node: NAVIGATE, parameters: { url: SHOWN_ITEM } })).resultCode, "web.action.succeeded");
  assert.equal((await call(restarted, "call.made-up", { node: NAVIGATE, parameters: { url: MADE_UP_ITEM } })).resultCode, "web.action.rejected.address_not_shown");
});

// The guard remembers everything a build was shown (2026-09-30). It kept the
// newest 512 addresses, 16 typed texts and the first 256 address strings of a
// read six levels deep, so on a whole page a link the model had been shown
// could be refused as unshown.
test("every link of a page with 1,200 of them may be followed, the first as well as the last", async () => {
  const site = bigbox({ extraLinks: 1_200 });
  await arrive(site);

  const first = await call(site, "call.first", { node: NAVIGATE, parameters: { url: `${ORIGIN}${itemLink(0)}` } });
  assert.equal(first.resultCode, "web.action.succeeded");
  const last = await call(site, "call.last", { node: NAVIGATE, parameters: { url: `${ORIGIN}${itemLink(1_199)}` } });
  assert.equal(last.resultCode, "web.action.succeeded");
});

test("every address a read returned may be followed, however many and however deep", async () => {
  const deep = (index: number): JsonObject => {
    let row: JsonObject = { url: `/scenarios/bigbox-retail/ip/read-${index}/${700_000 + index}` };
    for (let level = 0; level < 10; level += 1) row = { nested: row };
    return row;
  };
  const site = bigbox({ readRows: Array.from({ length: 400 }, (_unused, index) => deep(index)) });
  await arrive(site);
  const read = await call(site, "call.read", { node: "web.output.dom-wait_for_text", parameters: { text: "Napkins" } });
  assert.equal(read.resultCode, "web.inspect.succeeded");

  const went = await call(site, "call.read-last", { node: NAVIGATE, parameters: { url: `${ORIGIN}/scenarios/bigbox-retail/ip/read-399/700399` } });
  assert.equal(went.resultCode, "web.action.succeeded");
});

/**
 * The build's opening look, then the move to the start location. The look
 * reads the page as it stands, so only the blank tab refuses it. The move's
 * answer carries the page the model reads next: there is no look to ask for
 * it (user, 2026-11-28; `web.look.retired`, t1103).
 */
async function arrive(site: ReturnType<typeof bigbox>, frame: Frame = {}) {
  const blank = site.location() === undefined;
  const opening = await call(site, "call.opening", { node: SNAPSHOT, parameters: {} }, { ...frame, opening: "fresh" });
  assert.equal(opening.resultCode, blank ? "web.action.rejected.not_at_start_location" : "web.inspect.succeeded");
  const went = await call(site, "call.start", { node: NAVIGATE, parameters: { url: START } }, frame);
  assert.equal(went.resultCode, "web.action.succeeded");
  return went;
}

/** A site search typed into the page's own field, under `frame`, on the page `shown` handed the model: the results address it reached. */
async function search(site: ReturnType<typeof bigbox>, frame: Frame, shown: { evidence: unknown }): Promise<string> {
  assert.equal((await call(site, "call.type", { node: TYPE, parameters: { target: { handle: handleOf(shown, "Search") }, text: "paper towels" } }, frame)).resultCode, "web.action.succeeded");
  assert.equal((await call(site, "call.press", { node: CLICK, parameters: { target: { handle: handleOf(shown, "Go") } } }, frame)).resultCode, "web.action.succeeded");
  return site.location()!;
}

/** Core's opening look of a round whose draft already holds the Flow (`AS/runtime/llm/evidence-loop.ts`). */
function continuing(site: ReturnType<typeof bigbox>, held: Call[]) {
  return exec(site.runtime, { ...PROJECT, callId: "call.opening", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: START, value: { node: SNAPSHOT, parameters: {}, consequences: [], held } }, { opening: "continuing" });
}

function call(site: ReturnType<typeof bigbox>, callId: string, value: Call, frame: Frame = {}) {
  return exec(site.runtime, { ...PROJECT, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: START, value: { ...value, consequences: [] } }, frame);
}

function handleOf(looked: { evidence: unknown }, name: string): string {
  return shownHandle(looked.evidence, name);
}

/**
 * The store: a blank tab until a navigation, a home page linking to one
 * product, a search box whose button goes to a results address carrying the
 * typed words and the chosen store, and whatever a read is told to return.
 */
function bigbox(options: { readRows?: JsonObject[]; extraLinks?: number; store?: ReturnType<typeof coreBuildStateStore> } = {}) {
  let location: string | undefined;
  let typed = "";
  const navigated: string[] = [];
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.one"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.browser.navigate") {
        location = String(command.parameters.url);
        navigated.push(location);
        return { status: "succeeded", payload: { url: location } };
      }
      if (command.actionType === "web.dom.capture_snapshot") {
        return location === undefined
          ? { status: "failed", error: "Browser and extension pages cannot be automated." }
          : { status: "succeeded", payload: { snapshot: page(location, options.extraLinks ?? 0) } };
      }
      if (command.actionType === "web.dom.type") {
        typed = String(command.parameters.text);
        return { status: "succeeded" };
      }
      if (command.actionType === "web.dom.click" && command.parameters.selector === "#go") {
        location = `${SEARCH}?${new URLSearchParams({ q: typed, store: "12" }).toString()}`;
        return { status: "succeeded" };
      }
      if (command.actionType === "web.dom.wait_for_text") return { status: "succeeded", payload: { rows: options.readRows ?? [] } };
      return { status: "succeeded" };
    }
  };
  return {
    runtime: createWebAutomationLlmEvidenceRuntime(gateway, undefined, () => options.store),
    navigations: () => [...navigated],
    location: () => location,
    /** The tab back to the blank one a browser opens on. */
    blank: () => { location = undefined; },
    /** The tab where a test of the Flow left it, with nothing dispatched. */
    at: (url: string) => { location = url; }
  };
}

/** A link to one more product, as a whole page of results shows it. */
function itemLink(index: number): string {
  return `/scenarios/bigbox-retail/ip/item-${index}/${500_000 + index}`;
}

function page(url: string, extraLinks = 0): JsonObject {
  return {
    url,
    title: "Bigbox",
    viewport: { width: 100, height: 100, scrollX: 0, scrollY: 0 },
    interactiveElements: [
      ...Array.from({ length: extraLinks }, (_unused, index) => ({ tagName: "a", selector: `#item-${index}`, accessibleName: `Item ${index}`, href: itemLink(index), bounds: { x: 1, y: 60 + index, width: 10, height: 1 } })),
      { tagName: "a", selector: "#napkins", accessibleName: "Kitchen napkins", href: "/scenarios/bigbox-retail/ip/kitchen-napkins/418831402?variant=1", bounds: { x: 1, y: 1, width: 10, height: 10 } },
      { tagName: "input", selector: "#q", inputType: "search", accessibleName: "Search", bounds: { x: 1, y: 20, width: 10, height: 10 } },
      { tagName: "button", selector: "#go", visibleText: "Go", attributes: { type: "button" }, bounds: { x: 1, y: 40, width: 10, height: 10 } }
    ]
  };
}

// A8 `run-mv9zn5ob` (t648): a project repair builder was shown the proposal it
// repairs, and its navigation to that proposal's own item address was refused
// `address_not_shown` six times. Core's opening call of a repair carries the
// repaired proposal's calls under `repairs`: each navigation's address counts
// as shown, and nothing else. The stub below is a library catalogue, not a
// store: a home page with a search box, and item pages read by id.
const LIBRARY = "https://library.test";
const LIBRARY_START = `${LIBRARY}/catalogue/`;
/** The repaired proposal's item step: an address no page of this stub links to. */
const REPAIRED_ITEM = `${LIBRARY}/catalogue/item/7731?format=audiobook`;
const LIBRARY_BUILD = { projectId: "project.library", flowId: "flow.library" };
const REPAIRED: Call[] = [
  { node: NAVIGATE, parameters: { url: LIBRARY_START } },
  { node: CLICK, parameters: { target: { handle: "t1" }, url: `${LIBRARY}/catalogue/item/9999` } },
  { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } }
];

test("a repair may go to the repaired proposal's own navigation address, and only with its query as written (t648)", async () => {
  const site = library();

  const opened = await repairOpening(site, {}, REPAIRED);
  assert.equal(opened.resultCode, "web.action.succeeded");
  // The opening is still the build's arrival: it navigated to the start location.
  assert.deepEqual(site.navigations(), [LIBRARY_START]);

  const went = await libraryCall(site, "call.repaired-item", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } });
  assert.equal(went.resultCode, "web.action.succeeded");
  // The same item with an edited query value is an address the repair composed.
  const edited = await libraryCall(site, "call.edited", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM.replace("audiobook", "ebook") } });
  assert.equal(edited.resultCode, "web.action.rejected.address_not_shown");
  // Only a navigation's own address counts: a URL another step carries does not.
  const carried = await libraryCall(site, "call.carried", { node: NAVIGATE, parameters: { url: `${LIBRARY}/catalogue/item/9999` } });
  assert.equal(carried.resultCode, "web.action.rejected.address_not_shown");
  assert.deepEqual(site.navigations(), [LIBRARY_START, REPAIRED_ITEM]);
});

test("a repair opening of a new build has nothing the last build of the flow was shown (t648, t743)", async () => {
  const site = library();
  await repairOpening(site, {}, REPAIRED);
  assert.equal((await libraryCall(site, "call.repaired-item", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } })).resultCode, "web.action.succeeded");

  // The next build opens with no repairs: the last build's held address is gone.
  await repairOpening(site, { buildId: "build.two" }, undefined);
  const again = await libraryCall(site, "call.again", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } }, { buildId: "build.two" });
  assert.equal(again.resultCode, "web.action.rejected.address_not_shown");
});

test("repairs count on a brief's scoped opening too, never on a call Core did not mark as one (t648, t728)", async () => {
  const site = library();
  // A brief run beside others is framed with its call scope (Core `llm/harness-options/evidence-build-scope.ts`).
  assert.equal((await repairOpening(site, { callScope: "brief-6" }, REPAIRED)).resultCode, "web.action.succeeded");
  assert.equal((await libraryCall(site, "call.repaired-item", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } }, { callScope: "brief-6" })).resultCode, "web.action.succeeded");
  // Another brief of the same build shares what the build was shown (t743); another build does not.
  assert.equal((await libraryCall(site, "call.other-brief", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } }, { callScope: "brief-7" })).resultCode, "web.action.succeeded");
  assert.notEqual((await libraryCall(site, "call.other-build", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } }, { buildId: "build.two", callScope: "brief-7" })).resultCode, "web.action.succeeded");

  const other = library();
  await repairOpening(other, {}, undefined);
  for (const callId of ["call.repairs", "initial.model.1", "initial.core.run_node.brief-6"]) {
    const sent = await exec(other.runtime, { ...LIBRARY_BUILD, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value: { node: NAVIGATE, parameters: { url: LIBRARY_START }, consequences: [], repairs: REPAIRED } });
    assert.equal(sent.resultCode, "web.action.rejected.invalid_input", callId);
  }
  const went = await libraryCall(other, "call.repaired-item", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } });
  assert.equal(went.resultCode, "web.action.rejected.address_not_shown");
});

test("a scoped opening look marked arrived is the builder's arrival, as the unscoped one is (t585, t648)", async () => {
  const site = library();
  site.at(LIBRARY_START);
  const looked = await exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.opening", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value: { node: SNAPSHOT, parameters: {}, consequences: [], arrived: true } }, { opening: "fresh", callScope: "brief-3" });
  assert.equal(looked.resultCode, "web.inspect.succeeded");
  const typed = await libraryCall(site, "call.type", { node: TYPE, parameters: { target: { handle: handleOf(looked, "Search the catalogue") }, text: "river atlas" } }, { callScope: "brief-3" });
  assert.equal(typed.resultCode, "web.action.succeeded");
});

// t743: every brief's opening call may carry the build's places -- the
// locations Core prints for it -- under `places`, read only there, as `repairs`.
const PLACE_ITEM = `${LIBRARY}/catalogue/item/5120?shelf=2`;

test("places on a brief's opening count as shown, absolute or from the site's root, and nothing else does (t743)", async () => {
  const site = library();
  const value: JsonObject = { node: NAVIGATE, parameters: { url: LIBRARY_START }, consequences: [], places: [PLACE_ITEM, "/catalogue/list/12"] };
  const opened = await exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.opening", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value }, { opening: "fresh", callScope: "reset-1" });
  assert.equal(opened.resultCode, "web.action.succeeded");
  // The places are not the opening's step: it ran without them.
  assert.equal(JSON.stringify(opened.draft?.ranWith ?? {}).includes("places"), false);

  assert.equal((await libraryCall(site, "call.place", { node: NAVIGATE, parameters: { url: PLACE_ITEM } }, { callScope: "reset-1" })).resultCode, "web.action.succeeded");
  assert.equal((await libraryCall(site, "call.rooted", { node: NAVIGATE, parameters: { url: `${LIBRARY}/catalogue/list/12` } }, { callScope: "reset-1" })).resultCode, "web.action.succeeded");
  assert.equal((await libraryCall(site, "call.edited", { node: NAVIGATE, parameters: { url: PLACE_ITEM.replace("shelf=2", "shelf=3") } }, { callScope: "reset-1" })).resultCode, "web.action.rejected.address_not_shown");
});

test("places beside repairs on a repair's opening both count (t648, t743)", async () => {
  const site = library();
  const value: JsonObject = { node: NAVIGATE, parameters: { url: LIBRARY_START }, consequences: [], repairs: REPAIRED, places: [PLACE_ITEM] };
  assert.equal((await exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.opening", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value }, { opening: "fresh" })).resultCode, "web.action.succeeded");
  assert.equal((await libraryCall(site, "call.repaired-item", { node: NAVIGATE, parameters: { url: REPAIRED_ITEM } })).resultCode, "web.action.succeeded");
  assert.equal((await libraryCall(site, "call.place", { node: NAVIGATE, parameters: { url: PLACE_ITEM } })).resultCode, "web.action.succeeded");
});

test("places on any call Core did not mark as its opening are an unexpected key, and count nothing (t743)", async () => {
  const site = library();
  await repairOpening(site, {}, undefined);
  const sent = await exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.places", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value: { node: NAVIGATE, parameters: { url: PLACE_ITEM }, consequences: [], places: [PLACE_ITEM] } });
  assert.equal(sent.resultCode, "web.action.rejected.invalid_input");
  assert.equal((sent.evidence as { detail?: { reason?: string } }).detail?.reason, "unexpected_input_keys");
  // A look is no call of the model's at all (t1103), places or none.
  const looked = await exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.places", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value: { node: SNAPSHOT, parameters: {}, consequences: [], places: [PLACE_ITEM] } });
  assert.equal(looked.resultCode, "web.look.retired");
  assert.equal((await libraryCall(site, "call.place", { node: NAVIGATE, parameters: { url: PLACE_ITEM } })).resultCode, "web.action.rejected.address_not_shown");
  assert.deepEqual(site.navigations(), [LIBRARY_START]);
});

/** Core's opening call of a repair brief: the arrival navigation, the repaired proposal's calls beside it (Core `run-brief.ts`, `shownAtOpening`). */
function repairOpening(site: ReturnType<typeof library>, frame: { buildId?: string; callScope?: string }, repairs: Call[] | undefined) {
  const value: JsonObject = { node: NAVIGATE, parameters: { url: LIBRARY_START }, consequences: [] };
  if (repairs) value.repairs = repairs;
  return exec(site.runtime, { ...LIBRARY_BUILD, callId: "call.opening", toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value }, { ...frame, opening: "fresh" });
}

function libraryCall(site: ReturnType<typeof library>, callId: string, value: Call, frame: Frame = {}) {
  return exec(site.runtime, { ...LIBRARY_BUILD, callId, toolId: WEB_LLM_RUN_NODE_TOOL_ID, startLocation: LIBRARY_START, value: { ...value, consequences: [] } }, frame);
}

/** The catalogue: a blank tab until a navigation, then a page with a search box and no item links. */
function library() {
  let location: string | undefined;
  const navigated: string[] = [];
  const gateway: WebLlmEvidenceGateway = {
    eligibleSessionIds: () => ["session.library"],
    executeAction: async (_sessionId, command) => {
      if (command.actionType === "web.browser.navigate") {
        location = String(command.parameters.url);
        navigated.push(location);
        return { status: "succeeded", payload: { url: location } };
      }
      if (command.actionType === "web.dom.capture_snapshot") {
        return location === undefined
          ? { status: "failed", error: "Browser and extension pages cannot be automated." }
          : { status: "succeeded", payload: { snapshot: { url: location, title: "Catalogue", viewport: { width: 100, height: 100, scrollX: 0, scrollY: 0 }, interactiveElements: [{ tagName: "input", selector: "#find", inputType: "search", accessibleName: "Search the catalogue", bounds: { x: 1, y: 1, width: 10, height: 10 } }] } } };
      }
      return { status: "succeeded" };
    }
  };
  return {
    runtime: createWebAutomationLlmEvidenceRuntime(gateway),
    navigations: () => [...navigated],
    at: (url: string) => { location = url; }
  };
}

// What a build was shown, as Core's store keeps it across a restart (t728),
// within Core's 64 KiB bound on one value (t737).
//
// Before t737 the whole set was written as one value; a build shown more than
// 64 KiB of addresses had every later write refused, so a restarted host knew
// only what the build had been shown before it crossed the bound. The stored
// copy now keeps the texts the build typed and its most recently shown
// addresses within a byte budget under that bound. Synthetic addresses only.

const SHOP_BUILD: WebNodeBuildKey = { projectId: "project.shop", flowId: "flow.shop", buildId: "build.one", callScope: undefined };
const SHOP_SCOPE = { projectId: "project.shop", flowId: "flow.shop", buildId: "build.one" };
const SHOP = "https://shop.test";
const SHOP_START = `${SHOP}/catalog`;
const SHOP_NAVIGATE = { actionType: "web.browser.navigate" } as WebRunnableNode;
const SHOP_TYPE = "web.dom.type";
const SHOP_SLUG = "synthetic-product-name-".repeat(3);

type ShopStore = ReturnType<typeof coreBuildStateStore>;

/** A process over `store`: its own memory and its own queue of writes, as a restarted host has. */
function shopHost(store: ShopStore) {
  const persistence = createWebNodeBuildStatePersistence(() => store);
  return { addresses: createWebNodeShownAddresses(persistence), persistence };
}

/** A packet whose page is `location` and which links to each of `links`. */
function shopPage(location: string, links: string[]): WebLlmSnapshotBinding {
  // The packet carries the page's query beside its location, as `../../location.ts` gives it.
  return { evidence: { location, elements: links.map((href) => ({ href })) }, pageQuery: [...new URL(location).searchParams] } as unknown as WebLlmSnapshotBinding;
}

/** A synthetic item link, long enough that a page of them passes the bound quickly. */
function shopItem(index: number): string {
  return `${SHOP}/catalog/item/${SHOP_SLUG}${index}/${100_000 + index}`;
}

function shopGoes(addresses: WebNodeShownAddresses, url: string): boolean {
  return !addresses.refuses(SHOP_BUILD, SHOP_NAVIGATE, { url } as JsonObject, { location: SHOP_START, startLocation: SHOP_START });
}

const storedBytes = (value: JsonValue | undefined): number => new TextEncoder().encode(JSON.stringify(value)).length;

test("an ordinary build is stored whole, in the shape it always had, and read back unchanged after a restart", async () => {
  const store = coreBuildStateStore();
  const first = shopHost(store);
  first.addresses.saw(SHOP_BUILD, shopPage(SHOP_START, [shopItem(1), shopItem(2)]));
  first.addresses.ran(SHOP_BUILD, { actionType: SHOP_TYPE, parameters: { text: "Blue Mug" }, read: undefined, location: SHOP_START });
  await first.persistence.settled();

  assert.deepEqual(await store.get(SHOP_SCOPE, "web.shown-addresses"), {
    addresses: [
      [`${SHOP}/catalog/item/${SHOP_SLUG}1/100001`, []],
      [`${SHOP}/catalog/item/${SHOP_SLUG}2/100002`, []],
      [`${SHOP}/catalog`, []]
    ],
    typed: ["blue mug"]
  });

  const restarted = shopHost(store);
  await restarted.addresses.restore(SHOP_BUILD);
  assert.equal(shopGoes(restarted.addresses, shopItem(1)), true);
  assert.equal(shopGoes(restarted.addresses, shopItem(2)), true);
  assert.equal(shopGoes(restarted.addresses, `${SHOP}/catalog/item/made-up/999`), false);
});

test("briefs of one build run side by side share one memory, here and in the one stored copy; another build has none of it (t743)", async () => {
  const store = coreBuildStateStore();
  const first = shopHost(store);
  const brief = (callScope: string): WebNodeBuildKey => ({ ...SHOP_BUILD, callScope });
  first.addresses.saw(brief("brief-1"), shopPage(SHOP_START, [shopItem(1)]));
  first.addresses.ran(brief("brief-2"), { actionType: SHOP_TYPE, parameters: { text: "Blue Mug" }, read: undefined, location: SHOP_START });
  await first.persistence.settled();

  const goes = (addresses: WebNodeShownAddresses, build: WebNodeBuildKey, url: string): boolean =>
    !addresses.refuses(build, SHOP_NAVIGATE, { url } as JsonObject, { location: SHOP_START, startLocation: SHOP_START });
  assert.equal(goes(first.addresses, brief("brief-2"), shopItem(1)), true);
  // One stored copy, under the build alone: what brief-1 was shown and brief-2 typed.
  const stored = await store.get(SHOP_SCOPE, "web.shown-addresses") as { addresses: JsonValue[]; typed: string[] } | undefined;
  assert.equal(stored?.addresses.length, 2);
  assert.deepEqual(stored?.typed, ["blue mug"]);
  assert.equal(await store.get(SHOP_SCOPE, "web.shown-addresses:brief-1"), undefined);

  const restarted = shopHost(store);
  await restarted.addresses.restore(brief("reset-1"));
  assert.equal(goes(restarted.addresses, brief("reset-1"), shopItem(1)), true);
  assert.equal(goes(restarted.addresses, brief("reset-1"), `${SHOP}/catalog?q=cup`), false);
  const otherBuild: WebNodeBuildKey = { ...SHOP_BUILD, buildId: "build.two", callScope: "brief-1" };
  await restarted.addresses.restore(otherBuild);
  assert.equal(goes(restarted.addresses, otherBuild, shopItem(1)), false);
});

test("a build shown more than 64 KiB of addresses still stores its newest ones, and a restarted shopHost may follow them", async () => {
  const store = coreBuildStateStore();
  const first = shopHost(store);
  first.addresses.ran(SHOP_BUILD, { actionType: SHOP_TYPE, parameters: { text: "mug" }, read: undefined, location: SHOP_START });
  // Two pages, together far past Core's bound on one value.
  first.addresses.saw(SHOP_BUILD, shopPage(SHOP_START, Array.from({ length: 600 }, (_unused, index) => shopItem(index))));
  first.addresses.saw(SHOP_BUILD, shopPage(`${SHOP}/catalog?q=mug`, Array.from({ length: 600 }, (_unused, index) => shopItem(1_000 + index))));
  await first.persistence.settled();
  // The process itself forgets nothing.
  assert.equal(shopGoes(first.addresses, shopItem(0)), true);

  const stored = await store.get(SHOP_SCOPE, "web.shown-addresses");
  assert.notEqual(stored, undefined);
  // Within three quarters of Core's bound on one value, the share this memory takes (`../shown-addresses.ts`).
  assert.ok(storedBytes(stored) <= (AUTOMATION_STUDIO_DOMAIN_BUILD_STATE_LIMITS.maxValueBytes * 3) / 4);

  const restarted = shopHost(store);
  await restarted.addresses.restore(SHOP_BUILD);
  // The newest page and its links survive the restart, and so does the typed text: the search may run again with other words.
  assert.equal(shopGoes(restarted.addresses, shopItem(1_599)), true);
  assert.equal(shopGoes(restarted.addresses, shopItem(1_300)), true);
  assert.equal(shopGoes(restarted.addresses, `${SHOP}/catalog?q=mug`), true);
  assert.equal(shopGoes(restarted.addresses, `${SHOP}/catalog?q=cup`), true);
  assert.equal(shopGoes(restarted.addresses, `${SHOP}/catalog?sort=price`), false);
  // The oldest were left out of the stored copy: refused, never wrongly allowed.
  assert.equal(shopGoes(restarted.addresses, shopItem(0)), false);
  assert.equal(shopGoes(restarted.addresses, `${SHOP}/catalog/item/made-up/999`), false);
});

test("an address shown again counts as newly shown, so a shopPage the build keeps returning to is kept", async () => {
  const store = coreBuildStateStore();
  const first = shopHost(store);
  first.addresses.saw(SHOP_BUILD, shopPage(SHOP_START, [shopItem(0)]));
  first.addresses.saw(SHOP_BUILD, shopPage(SHOP_START, Array.from({ length: 1_200 }, (_unused, index) => shopItem(1 + index))));
  // Back on the first page, which shows its one link again beside a new one.
  first.addresses.saw(SHOP_BUILD, shopPage(SHOP_START, [shopItem(0), shopItem(5_000)]));
  await first.persistence.settled();

  const restarted = shopHost(store);
  await restarted.addresses.restore(SHOP_BUILD);
  assert.equal(shopGoes(restarted.addresses, shopItem(0)), true);
  assert.equal(shopGoes(restarted.addresses, shopItem(5_000)), true);
  assert.equal(shopGoes(restarted.addresses, shopItem(1)), false);
});
