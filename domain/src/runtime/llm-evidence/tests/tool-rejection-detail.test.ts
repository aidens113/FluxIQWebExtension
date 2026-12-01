// What a refusal tells the model, proved through the tools the model calls.
//
// The defect this pins is round 1 of the live campaign, 2026-09-21: about
// seventy attempts to build a Flow produced one Flow, and
// `repeat_without_progress` was among the top endings. A refusal was a bare
// code, so `target_unobserved` read the same whether the handle had never been
// in a packet, its page had been left, or the control was gone -- and Core's
// loop answers a repeated call from what it already holds, so a model with
// nothing to route around spends the build making the same call.
//
// Two properties are held here. Every refusal says which of those happened, in
// this domain's own closed words; and no refusal says anything about the page
// beyond that, which is the guard the bare code was protecting
// (`../tool-rejection.ts`).

import assert from "node:assert/strict";
import test from "node:test";
import type { AutomationStudioActionPermissionCheck } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import type { WebLlmEvidenceGateway } from "../capture";
import { WEB_PLAN_HANDLE_ISSUE_CODES } from "../plan-resolution";
import { rejectionDetail, webLlmHandleRejectionReason, WEB_LLM_TOOL_REJECTION_REASONS } from "../tool-rejection";
import { createWebAutomationLlmEvidenceRuntime } from "../tools";
import { WEB_LLM_RUN_NODE_TOOL_ID,
  WEB_LLM_PRESS_TOOL_ID } from "../vocabulary";

const BASE = { projectId: "project.one", flowId: "flow.one" } as const;

/** The page's own words, none of which may ever appear in a refusal. */
const PAGE_WORDS = ["Schedule post", "Draft to the Northwind account", "queue-rows", "#schedule"] as const;

type Page = { url: string; elements: Array<{ tagName: string; selector: string; accessibleName?: string; hasClickHandler?: boolean; role?: string; attributes?: Record<string, string> }> };

const QUEUE: Page = {
  url: "https://scheduler.example.test/queue",
  elements: [
    { tagName: "button", selector: "#schedule", accessibleName: "Schedule post", attributes: { type: "button" } },
    { tagName: "button", selector: `[data-testid="queue-rows"] #draft`, accessibleName: "Draft to the Northwind account", attributes: { type: "button" } }
  ]
};

/** A page whose two controls the capture addresses identically, as a re-render can. */
const TWINNED: Page = {
  url: QUEUE.url,
  elements: [
    { tagName: "button", selector: "#schedule", accessibleName: "Schedule post", attributes: { type: "button" } },
    { tagName: "button", selector: "#schedule", accessibleName: "Schedule post", attributes: { type: "button" } }
  ]
};

/**
 * The lab: every command that reaches the page counts on a status line after
 * its controls, as a real page answers an act, so no press here is taken for
 * one that changed nothing (t511) and pressed once more.
 */
function labWith(pages: { next(): Page }): { gateway: WebLlmEvidenceGateway; clicks: string[] } {
  const clicks: string[] = [];
  return {
    clicks,
    gateway: {
      eligibleSessionIds: () => ["session.one"],
      executeAction: async (_sessionId, command) => {
        if (command.actionType !== "web.dom.capture_snapshot") {
          clicks.push(String((command.parameters as { selector?: string }).selector ?? ""));
          return { status: "succeeded" };
        }
        const page = pages.next();
        const status = { tagName: "span", selector: "#lab-status", visibleText: `Acts done: ${clicks.length}` };
        return { status: "succeeded", payload: { snapshot: { url: page.url, title: "Queue", interactiveElements: [...page.elements, status] } } };
      }
    }
  };
}

/** One page throughout, unless something sets another. */
function standingPage(initial: Page): { next(): Page; set(page: Page): void } {
  let page = initial;
  return { next: () => page, set: (replacement) => { page = replacement; } };
}

function detailOf(execution: { evidence: unknown }): JsonObject | undefined {
  return (execution.evidence as { detail?: JsonObject }).detail;
}

function codeOf(execution: { evidence: unknown }): string {
  return String((execution.evidence as { code?: unknown }).code);
}

test("each way a handle stops naming one control is a different reason, and the handle comes back with it", async () => {
  const pages = standingPage(QUEUE);
  const { gateway, clicks } = labWith(pages);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  // A handle no packet ever carried.
  const invented = await runtime.executeTool({ ...BASE, callId: "call.invented", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t40" } }, consequences: [] } });
  assert.equal(codeOf(invented), "target_unobserved");
  // The resolver's own codes say which way the handle stopped naming one
  // control, because the handle is made real by the same resolver the built
  // Flow's parameters go through -- and the reason is now that answer instead
  // of `parameters_not_resolved`, which was one word for every one of them.
  // Each implies a different next call, and the shapes a handle is accepted in
  // ride with them, because a code is a name for a mistake and never a
  // statement of what is accepted instead.
  assert.deepEqual(detailOf(invented), { reason: "handle_not_in_packet", target: "t40", instead: ["web.handle.unknown", "web.handle.unknown:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}'], next: notInPacketNext("t40") });

  // The control the handle named has left the page.
  //
  // This reads `handle_not_in_packet` rather than `handle_no_longer_on_page`,
  // and that is the resolver being honest about what it knew. Running any node
  // looks at the page first, and a look that described the whole page -- this
  // one does -- is remembered in that page's place (`node-run/run.ts`,
  // `run.looked`), so by the time the handle is resolved it is simply not among
  // this page's handles -- which is what `web.handle.unknown` says. (A look cut
  // short at its forty controls only adds, so it cannot forget a handle the
  // model was shown: `../node-run/tests/shown-handle-past-cap.test.ts`.)
  // Telling "was issued, and the page dropped it"
  // apart from "was never issued" needs `plan-resolution/target-packets.ts` to
  // remember the handles a recapture replaced. Until it does, this reason is
  // not invented here.
  pages.set({ url: QUEUE.url, elements: [QUEUE.elements[1]!] });
  const gone = await runtime.executeTool({ ...BASE, callId: "call.gone", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.deepEqual(detailOf(gone), { reason: "handle_not_in_packet", target: "t1", instead: ["web.handle.unknown", "web.handle.unknown:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}'], next: notInPacketNext("t1") });

  // The page the packet described has been left. The same answer, for the same
  // reason: the page remembered under that location no longer carries the
  // handle, so nothing is left for the resolver to call stale.
  //
  // Each refusal carries the page it found (t223, C3 of
  // `run-mup2i28c-6c7fc209`), so this one is not the same answer as the one
  // before: it holds the page the tab is on now, where the handles to use
  // instead are. A repeat is counted only when the whole reply, page and all,
  // is one the model already holds (`../repeated-refusal.ts`).
  pages.set({ url: "https://scheduler.example.test/queue/page/2", elements: QUEUE.elements });
  const moved = await runtime.executeTool({ ...BASE, callId: "call.moved", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.deepEqual(detailOf(moved), { reason: "handle_not_in_packet", target: "t1", instead: ["web.handle.unknown", "web.handle.unknown:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}'], next: notInPacketNext("t1") });
  assert.equal((moved.evidence as { page?: { location?: string } }).page?.location, "https://scheduler.example.test/queue/page/2");

  // Not a handle this domain issues at all.
  const malformed = await runtime.executeTool({ ...BASE, callId: "call.malformed", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "the schedule button" } }, consequences: [] } });
  // A token that is not a handle this domain mints is a locator the model
  // invented, and an acting node is refused for naming one. `malformed_handle`
  // and not `handle_not_in_packet`: looking again would not help, because what
  // was written is not the shape a handle is written in.
  assert.equal(codeOf(malformed), "target_unobserved");
  assert.deepEqual(detailOf(malformed), { reason: "malformed_handle", instead: ["web.handle.malformed", "web.handle.expected.target.handle_location", "web.handle.malformed:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}'] });

  assert.deepEqual(clicks, [], "nothing was pressed on a handle that named nothing");
});

test("a handle the page has turned into several elements says so, rather than being pressed at a guess", async () => {
  const pages = standingPage(QUEUE);
  const { gateway, clicks } = labWith(pages);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  pages.set(TWINNED);
  const several = await runtime.executeTool({ ...BASE, callId: "call.several", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });

  assert.equal(codeOf(several), "target_unobserved");
  assert.deepEqual(detailOf(several), { reason: "handle_names_several_now", target: "t1", instead: ["web.handle.not_unique", "web.handle.not_unique:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}'] });
  assert.deepEqual(clicks, []);
});

test("a call whose keys are not the tool's is told the keys the tool takes", async () => {
  const { gateway } = labWith(standingPage(QUEUE));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  // The page is shown first, so `t1` is a handle the model was given (t1103:
  // only a printed handle names anything) and the keys are all that is wrong.
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  const extra = await runtime.executeTool({ ...BASE, callId: "call.extra", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [], selector: "#schedule" } });
  assert.equal(codeOf(extra), "invalid_input");
  assert.deepEqual(detailOf(extra), { reason: "unexpected_input_keys", instead: ["node", "parameters", "consequences"] });

  const short = await runtime.executeTool({ ...BASE, callId: "call.short", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } } } });
  // A node that acts must say what acting would lastingly do. A call that says
  // nothing is refused rather than read as saying it causes nothing. It is told
  // all three keys, and which one it left out (t194-w75: live run musp39u8's
  // reruns with input {} could not tell which key was missing).
  assert.deepEqual(detailOf(short), { reason: "missing_input_keys", instead: ["node", "parameters", "consequences"], missing: ["consequences"] });
});

/**
 * The standing product rule is that a blocked action is put to the person
 * rather than quietly refused. Core raises the request and answers with the
 * classes it is missing; what this holds is that the domain carries both out to
 * the model instead of flattening them into one bare code -- and that a refusal
 * nobody could be asked about is a different answer from one somebody now has.
 */
test("a press the run is not permitted names the classes it lacks and the request now in front of the person", async () => {
  const pages = standingPage(QUEUE);
  const { gateway, clicks } = labWith(pages);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const asked: Array<{ consequences: readonly string[]; verb: string }> = [];
  const permission: AutomationStudioActionPermissionCheck = async (declaration) => {
    asked.push({ consequences: declaration.consequences, verb: declaration.verb });
    return { permitted: false, missing: ["send_or_publish"], requestId: "permission-request:abc" };
  };

  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const refused = await runtime.executeTool({ ...BASE, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["send_or_publish"] } });

  assert.equal(codeOf(refused), "permission_required");
  assert.deepEqual(detailOf(refused), { reason: "consequences_not_granted", missing: ["send_or_publish"], requestId: "permission-request:abc" });
  assert.deepEqual(asked, [{ consequences: ["send_or_publish"], verb: "click" }]);
  assert.deepEqual(clicks, [], "a press that was not permitted did not happen");
});

// Core says when the refusal is the person's own no to this question. Told
// `consequences_not_granted` -- "the request now in front of the person" -- a
// live model kept pressing a control the person had already declined, eight to
// twenty-one decisions a build (t195-w18).
test("a press the person already declined says so, rather than that somebody is being asked", async () => {
  const { gateway, clicks } = labWith(standingPage(QUEUE));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  const permission: AutomationStudioActionPermissionCheck = async () => ({ permitted: false, missing: ["send_or_publish"], requestId: "permission-request:abc", declined: true });

  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const refused = await runtime.executeTool({ ...BASE, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, permission, value: { node: "web.output.dom-click", parameters: { target: { handle: "target.1" } }, consequences: ["send_or_publish"] } });

  assert.equal(codeOf(refused), "permission_required");
  // It also says what to do instead (F29): the same press declaring only what it
  // does itself, so a wrongly declared "Continue to checkout" is not given up on.
  assert.deepEqual(detailOf(refused), {
    reason: "consequences_declined",
    instead: ["declare only what this press itself does", "[] for a press that only opens a page or a form"],
    missing: ["send_or_publish"],
    requestId: "permission-request:abc"
  });
  assert.deepEqual(clicks, []);
});

test("a refusal with no run behind it to ask says nobody could be asked, and still names the classes", async () => {
  const { gateway, clicks } = labWith(standingPage(QUEUE));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);

  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });
  const refused = await runtime.executeTool({ ...BASE, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["delete", "send_or_publish", "create_new"] } });

  // Only the gated part of the declaration is missing: deletion, money movement
  // and, again since 2026-09-30, sending or publishing. Ordinary creation is free.
  assert.equal(codeOf(refused), "permission_required");
  assert.deepEqual(detailOf(refused), { reason: "nobody_to_ask", missing: ["delete", "send_or_publish"] });
  assert.deepEqual(clicks, []);

  const sent = await runtime.executeTool({ ...BASE, callId: "call.send", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["send_or_publish", "create_new"] } });
  assert.equal(codeOf(sent), "permission_required");
  assert.deepEqual(detailOf(sent), { reason: "nobody_to_ask", missing: ["send_or_publish"] });
  assert.deepEqual(clicks, []);

  const created = await runtime.executeTool({ ...BASE, callId: "call.create", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["create_new"] } });
  assert.notEqual(codeOf(created), "permission_required");
  assert.equal(clicks.length, 1);

  // A declaration Core could not read is not a refusal to ask about: nothing was asked and nothing was pressed.
  const unreadable = await runtime.executeTool({ ...BASE, callId: "call.unreadable", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["sell_the_company"] } });
  assert.equal(codeOf(unreadable), "invalid_input");
  assert.deepEqual(detailOf(unreadable), { reason: "consequences_unreadable" });
});

test("no refusal carries a word of the page outside the page it hands back, whatever it refused", async () => {
  const pages = standingPage(QUEUE);
  const { gateway } = labWith(pages);
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  const refusals: unknown[] = [];
  refusals.push(await runtime.executeTool({ ...BASE, callId: "call.invented", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t40" } }, consequences: [] } }));
  refusals.push(await runtime.executeTool({ ...BASE, callId: "call.keys", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } } } }));
  refusals.push(await runtime.executeTool({ ...BASE, callId: "call.permission", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: ["delete"] } }));
  pages.set(TWINNED);
  refusals.push(await runtime.executeTool({ ...BASE, callId: "call.several", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } }));

  // Everything a refusal says, which is everything on it but `routeState`.
  // That member is not the refusal speaking: it is the host's route state of
  // the page the call left (`../state-digest/snapshot-states.ts`), the very value Core's
  // build routing used to fetch with a capture of its own
  // (`observeRouteState`), and it is the page's words by construction -- the
  // title and the control names a Router tests. It is held to its own
  // contract in `./call-route-states.test.ts`.
  //
  // And the page a refusal the page caused hands back (`page`): a handle that
  // no longer names a control comes back with the page as it now stands, the
  // compact view the model reads every page in, so it holds the page's words by
  // design. Since t1103 that page's view rides beside it at the top of the
  // refusal, as the current view every result carries (`pageView`, with its
  // `judgeState` and `location`), and `page` keeps the rest of it; all of that
  // is the page handed back. Everything else on the refusal -- its code and its
  // detail -- holds none.
  const said = refusals.map((refusal) => {
    const { routeState: _left, evidence, ...rest } = refusal as { routeState?: unknown; evidence: { page?: { schemaVersion?: string }; pageView?: unknown; judgeState?: unknown; location?: unknown } };
    if (evidence.page !== undefined) assert.equal(evidence.page.schemaVersion, "web-llm-page.v5");
    assert.equal(evidence.pageView !== undefined, evidence.page !== undefined, "the view rides only beside the page handed back");
    const { page: _page, pageView: _view, judgeState: _judged, location: _location, ...spoken } = evidence;
    return { ...rest, evidence: spoken };
  });
  const serialized = JSON.stringify(said);
  for (const word of PAGE_WORDS) assert.equal(serialized.includes(word), false, word);
  // Every one of them refused, and every one of them said why.
  for (const refusal of refusals) assert.ok(detailOf(refusal as { evidence: unknown })?.reason, JSON.stringify(refusal));
});

/**
 * The table that turns the resolver's codes back into reasons has to cover the
 * resolver, or the flattening comes back quietly: a code it does not name falls
 * through to `parameters_not_resolved`, which is the one word this whole change
 * exists to remove. So the resolver's own published set is the test's input,
 * and a code added there fails here until a reason is chosen for it.
 *
 * The `web.handle.expected.*` codes are deliberately outside it. They are not
 * reasons at all -- a refusal carries them to say where a handle of that kind
 * is accepted and in which shape -- and reading one as the reason would answer
 * "what went wrong" with "here is the shape", which is what the model was
 * already told.
 */
test("every code the plan resolver can refuse with names a reason, and each reason is one of the closed set", () => {
  const reasons = new Set<string>(WEB_LLM_TOOL_REJECTION_REASONS);
  const unmapped: string[] = [];
  for (const code of WEB_PLAN_HANDLE_ISSUE_CODES) {
    const reason = webLlmHandleRejectionReason([code]);
    if (code.startsWith("web.handle.expected.") || code.startsWith("web.handle.target_kind.")) {
      assert.equal(reason, "parameters_not_resolved", `${code} is a shape hint or a kind, and must not be read as a reason`);
      continue;
    }
    if (reason === "parameters_not_resolved") unmapped.push(code);
    assert.equal(reasons.has(reason), true, `${code} named ${reason}, which is not one of this domain's reasons`);
  }
  assert.deepEqual(unmapped, [], "these resolver codes have no reason, so a refusal carrying one says nothing the model can act on");
});

test("the reason is the first the refusal names, and nothing but a code can become one", () => {
  // The resolver lists its reasons in its own published order before the
  // positions and the shapes, so reading in order is reading that order.
  assert.equal(webLlmHandleRejectionReason(["web.handle.malformed", "web.handle.unknown"]), "malformed_handle");
  assert.equal(webLlmHandleRejectionReason(["web.handle.unknown", "web.handle.malformed"]), "handle_not_in_packet");

  // A position is a code and a path, and a path is a parameter key the model
  // wrote. It is not a reason, and it is passed over rather than matched on.
  assert.equal(webLlmHandleRejectionReason(["web.handle.unknown:target", "web.handle.stale"]), "page_moved_since_packet");
  // As are the shapes a handle is accepted in.
  assert.equal(webLlmHandleRejectionReason(['target: {"handle": "tN"}']), "parameters_not_resolved");
  // And nothing a page could have put there becomes a reason.
  assert.equal(webLlmHandleRejectionReason(["Schedule post", "#schedule", ""]), "parameters_not_resolved");
});

/**
 * The sharpening happens where the detail is built, so no caller can hold the
 * resolver's codes and forget to apply it -- and applying it twice changes
 * nothing, which is what lets a caller start passing the sharpened reason
 * itself without this becoming a second, disagreeing copy.
 */
// Lane C round 10 (`run-mv5uu9g1-9d80deea`, 0034-0044, t477): a handle from the page before a trial was refused
// `page_moved_since_packet` four times with no `next`, though the documented move for it is the newest view of the page.
// The whole page it once also named is no tool the model has (user, 2026-11-28; t1103), so it names the current view alone.
test("a stale handle is told to use the current view, and to use the handle in instead when one is named", () => {
  for (const reason of ["page_moved_since_packet", "handle_no_longer_on_page"] as const) {
    const bare = rejectionDetail({ reason, target: "t230", instead: undefined, missing: undefined, requestId: undefined });
    assert.match(bare.next ?? "", /names nothing now/u, reason);
    assert.match(bare.next ?? "", /Use a handle printed in the current view of the page you are on/u, reason);
    assert.doesNotMatch(bare.next ?? "", /core\.full_page/u, reason);
    const named = rejectionDetail({ reason, target: "t230", instead: ["t912"], missing: undefined, requestId: undefined });
    assert.match(named.next ?? "", /handle in instead/u, reason);
    // Passed back through, as a repeated refusal does (`../repeated-refusal.ts`), it says the same.
    assert.equal(rejectionDetail({ reason, target: named.target, instead: named.instead, missing: undefined, requestId: undefined }).next, named.next, reason);
  }
  // A handle no view printed is told where a handle comes from, and that a list another page shows is named there (t1034).
  assert.equal(rejectionDetail({ reason: "handle_not_in_packet", target: "t9", instead: undefined, missing: undefined, requestId: undefined }).next, notInPacketNext("t9"));
});

test("a detail carrying the resolver's codes is sharpened once, and sharpening it again does not move it", () => {
  const first = rejectionDetail({ reason: "parameters_not_resolved", target: "t3", instead: ["web.handle.stale", "web.handle.stale:target"], missing: undefined, requestId: undefined, startLocation: undefined });
  // A stale handle says to use the current view (t477, t1103); the resolver's codes in instead are no handle, so it names none.
  assert.match(first.next ?? "", /names nothing now/u);
  assert.deepEqual(first, { reason: "page_moved_since_packet", target: "t3", instead: ["web.handle.stale", "web.handle.stale:target"], next: first.next });
  assert.deepEqual(rejectionDetail({ ...first, instead: first.instead, missing: undefined, requestId: undefined, startLocation: undefined }), first);

  // A reason that was never the resolver's is left exactly as the caller said,
  // whatever else rides with it.
  assert.deepEqual(
    rejectionDetail({ reason: "node_not_runnable_here", target: "web.output.dom-teleport", instead: ["web.handle.unknown"], missing: undefined, requestId: undefined, startLocation: undefined }),
    { reason: "node_not_runnable_here", target: "web.output.dom-teleport", instead: ["web.handle.unknown"] }
  );
});

/**
 * The wrong node on the right handle, as the model receives it.
 *
 * Live (`run-munnq7vz-98c3481c`), a store chooser's "Set as my store" button
 * was handed to `web.output.dom-select` five times in one build, each refused
 * `handle_wrong_kind_of_control` with nothing saying which node did act on a
 * button, and the build ended without the act. The refusal now carries the
 * node beside the handle, so the next call is the same call with that node.
 */
test("a node given a control it cannot act on is told which node can, with the same handle", async () => {
  const STORES: Page = {
    url: "https://bigbox.example.test/stores",
    elements: [
      { tagName: "button", selector: "#store-7 button", accessibleName: "Set as my store", attributes: { type: "button" } },
      { tagName: "select", selector: "#band", accessibleName: "Price band" },
      // Pressable, as a store card is: the view prints an element that is no
      // control only by words of its own (t1103), and a handle never printed names nothing.
      { tagName: "x-store-card", selector: "x-store-card", accessibleName: "Store", hasClickHandler: true }
    ]
  };
  const { gateway, clicks } = labWith(standingPage(STORES));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  const chosen = await runtime.executeTool({ ...BASE, callId: "call.choose", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-select", parameters: { target: { handle: "t1" }, value: "Millbrook" }, consequences: [] } });
  assert.equal(codeOf(chosen), "target_unobserved");
  assert.deepEqual(detailOf(chosen), {
    reason: "handle_wrong_kind_of_control",
    target: "t1",
    useNode: "web.output.dom-click",
    instead: ["web.handle.wrong_control", "web.handle.expected.node.web.output.dom-click", "web.handle.wrong_control:target", 'target: {"handle": "tN"}', 'extractList: {"handle": "tN"}']
  });
  // Nothing of the page rides on it: the node is this domain's own id.
  assert.equal(JSON.stringify(detailOf(chosen)).includes("Set as my store"), false);

  // Entering text into the same button names the same node.
  const typed = await runtime.executeTool({ ...BASE, callId: "call.type", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-type", parameters: { target: { handle: "t1" }, text: "Millbrook" }, consequences: [] } });
  assert.equal(detailOf(typed)?.useNode, "web.output.dom-click");

  // A control whose kind says nothing names no node, rather than one the model would be refused by again.
  const unknown = await runtime.executeTool({ ...BASE, callId: "call.unknown", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-select", parameters: { target: { handle: "t3" }, value: "x" }, consequences: [] } });
  assert.equal(detailOf(unknown)?.reason, "handle_wrong_kind_of_control");
  assert.equal(detailOf(unknown)?.useNode, undefined);

  // The named node, with the same handle, is the call that works.
  const pressed = await runtime.executeTool({ ...BASE, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] } });
  assert.equal(codeOf(pressed) === "target_unobserved", false, JSON.stringify(pressed));
  assert.deepEqual(clicks, ["#store-7 button"]);
});

test("a node is named only beside the wrong-control reason, and only from a code the resolver can refuse with", () => {
  // Every fitting-node code the resolver publishes names a node here.
  const fitting = WEB_PLAN_HANDLE_ISSUE_CODES.filter((code) => code.startsWith("web.handle.expected.node."));
  assert.equal(fitting.length > 0, true);
  for (const code of fitting) {
    const detail = rejectionDetail({ reason: "parameters_not_resolved", target: "t1", instead: ["web.handle.wrong_control", code] });
    assert.equal(detail.useNode, code.slice("web.handle.expected.node.".length), code);
  }
  // Beside any other reason, the same code names nothing.
  assert.equal(rejectionDetail({ reason: "parameters_not_resolved", instead: ["web.handle.unknown", "web.handle.expected.node.web.output.dom-click"] }).useNode, undefined);
  // A string shaped like one that the resolver never issues names nothing.
  assert.equal(rejectionDetail({ reason: "parameters_not_resolved", instead: ["web.handle.wrong_control", "web.handle.expected.node.Set as my store"] }).useNode, undefined);
  // A repeat keeps it, because it is read again from the codes the repeat carries.
  const first = rejectionDetail({ reason: "parameters_not_resolved", target: "t1", instead: ["web.handle.wrong_control", "web.handle.expected.node.web.output.dom-click"] });
  assert.deepEqual(rejectionDetail({ reason: first.reason, target: first.target, instead: first.instead }), first);
});

// A rerun puts its page back by reloading it, and the reload renumbered the
// handle the rerun was sent with (`run-musq0b1m-0472cfa0`, Cause 4, steps 0063
// and 0067). The reason stays `handle_not_in_packet` -- Core reads that word
// (its repeat guard and its activity wording) -- and the resolver's code says
// the rest, which `next` puts in a sentence the model can act on.
test("a handle the page renumbered by reloading is told the page was reloaded and to use the current handle, and a handle never shown is not", () => {
  const renumbered = rejectionDetail({ reason: "parameters_not_resolved", target: "t985", instead: ["web.handle.renumbered_by_reload", "web.handle.renumbered_by_reload:target", 'target: {"handle": "tN"}'] });
  assert.equal(renumbered.reason, "handle_not_in_packet");
  assert.equal(renumbered.target, "t985");
  assert.match(renumbered.next ?? "", /reload/u);
  assert.match(renumbered.next ?? "", /renumber/u);
  assert.match(renumbered.next ?? "", /current handle/u);
  // A repeat passes the same codes back through, and says the same.
  assert.deepEqual(rejectionDetail({ reason: renumbered.reason, target: renumbered.target, instead: renumbered.instead }), renumbered);

  const never = rejectionDetail({ reason: "parameters_not_resolved", target: "t40", instead: ["web.handle.unknown", "web.handle.unknown:target", 'target: {"handle": "tN"}'] });
  assert.deepEqual(never, { reason: "handle_not_in_packet", target: "t40", instead: ["web.handle.unknown", "web.handle.unknown:target", 'target: {"handle": "tN"}'], next: notInPacketNext("t40") });
  assert.equal(/reload/u.test(never.next ?? ""), false, "a handle never shown is not told of a reload");
});

// A type or clear on an element that holds no typed text (t486, `run-mv62icw0-2be384b4`: a quantity `<span>`).
test("a type into a non-field is told what the element is, and the node that acts on it where one does", () => {
  const text = rejectionDetail({ reason: "parameters_not_resolved", target: "t932", instead: ["web.handle.not_a_field", "web.handle.target_kind.text", "web.handle.not_a_field:target"] });
  assert.equal(text.reason, "handle_not_a_field");
  assert.match(text.next ?? "", /names plain text, which holds no typed text/u);
  assert.equal(text.useNode, undefined);
  const checkbox = rejectionDetail({ reason: "parameters_not_resolved", target: "t7", instead: ["web.handle.not_a_field", "web.handle.expected.node.web.output.dom-click", "web.handle.target_kind.checkbox"] });
  assert.match(checkbox.next ?? "", /names a checkbox,/u);
  assert.equal(checkbox.useNode, "web.output.dom-click");
  // Passed back through, as a repeated refusal does, it says the same.
  assert.deepEqual(rejectionDetail({ reason: checkbox.reason, target: checkbox.target, instead: checkbox.instead }), checkbox);
});

/**
 * A choice step on a scripted list, as the model receives it.
 *
 * Live (`run-mv6qrcdu-a31b44b8`, step 0060), the open list of a scripted sort
 * control -- a `div role="listbox"`, printed `select` -- was handed to
 * `web.output.dom-select` and refused `handle_wrong_kind_of_control` with no
 * node and no words, and the repeat guard ended the build. The refusal now
 * says what the element is and the press that chooses in it.
 */
test("a choice step on a scripted listbox is told it is one and to press the option, and on a scripted combobox to press it open", async () => {
  const COLOURS: Page = {
    url: "https://example.test/paint",
    elements: [
      { tagName: "div", role: "combobox", selector: "#colour", accessibleName: "Colour" },
      { tagName: "div", role: "listbox", selector: "#colour-list" },
      { tagName: "div", role: "option", selector: "#colour-list div", accessibleName: "Blue" }
    ]
  };
  const { gateway, clicks } = labWith(standingPage(COLOURS));
  const runtime = createWebAutomationLlmEvidenceRuntime(gateway);
  await runtime.executeTool({ ...BASE, callId: "call.look", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-capture_snapshot", parameters: {}, consequences: [] } });

  const listed = await runtime.executeTool({ ...BASE, callId: "call.list", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-select", parameters: { target: { handle: "t2" }, value: "blue" }, consequences: [] } });
  assert.equal(codeOf(listed), "target_unobserved");
  const listDetail = detailOf(listed);
  assert.equal(listDetail?.reason, "handle_wrong_kind_of_control");
  assert.equal(listDetail?.useNode, undefined);
  assert.match(String(listDetail?.next), /custom listbox, not a native select/u);
  assert.match(String(listDetail?.next), /web\.output\.dom-click/u);
  assert.match(String(listDetail?.next), /option's own handle/u);
  // Nothing of the page rides on it.
  assert.equal(JSON.stringify(listDetail).includes("Blue"), false);

  const opened = await runtime.executeTool({ ...BASE, callId: "call.combo", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-select", parameters: { target: { handle: "t1" }, value: "blue" }, consequences: [] } });
  const comboDetail = detailOf(opened);
  assert.equal(comboDetail?.reason, "handle_wrong_kind_of_control");
  assert.equal(comboDetail?.useNode, "web.output.dom-click");
  assert.match(String(comboDetail?.next), /custom combobox, not a native select/u);
  assert.match(String(comboDetail?.next), /then press the option/u);
  // A repeat passes the codes back through, and says the same.
  const repeated = rejectionDetail({ reason: "parameters_not_resolved", target: "t2", instead: listDetail?.instead as string[] });
  assert.equal(repeated.next, listDetail?.next);

  // The press the refusal names, on the option's own handle, acts.
  const pressed = await runtime.executeTool({ ...BASE, callId: "call.press", toolId: WEB_LLM_RUN_NODE_TOOL_ID, value: { node: "web.output.dom-click", parameters: { target: { handle: "t3" } }, consequences: [] } });
  assert.equal(codeOf(pressed) === "target_unobserved", false, JSON.stringify(pressed));
  assert.deepEqual(clicks, ["#colour-list div"]);
});


test("a refusal carrying the site's wait and a returned tab says both after its own next, and one without them is unchanged (t741 C1b)", () => {
  const plain = rejectionDetail({ reason: "page_busy_try_later" });
  assert.deepEqual(plain, { reason: "page_busy_try_later" });
  const both = rejectionDetail({ reason: "page_busy_try_later", retryAfterMs: 5000, tabReturned: true });
  assert.equal(both.retryAfterMs, 5000);
  assert.equal(both.tabReturned, true);
  assert.equal(both.next, "The site asked to wait 5 seconds before this is made again. The tab was taken back to the page it showed before the press, so anything the press had opened, such as a menu, is closed again.");
  // A wait under a second, and one that is not a whole count of milliseconds.
  assert.match(rejectionDetail({ reason: "page_busy_try_later", retryAfterMs: 400 }).next ?? "", /wait 1 second before/u);
  assert.equal(rejectionDetail({ reason: "page_busy_try_later", retryAfterMs: 0 }).retryAfterMs, undefined);
  assert.equal(rejectionDetail({ reason: "page_busy_try_later", retryAfterMs: 2.5 }).next, undefined);
  assert.equal(rejectionDetail({ reason: "page_busy_try_later", tabReturned: false }).tabReturned, undefined);
  // A reason that has its own next keeps it, with the wait after it.
  const covered = rejectionDetail({ reason: "covered_by_layer", retryAfterMs: 3000 });
  const coveredBare = rejectionDetail({ reason: "covered_by_layer" });
  if (coveredBare.next !== undefined) assert.ok(covered.next?.startsWith(coveredBare.next));
  assert.match(covered.next ?? "", /wait 3 seconds/u);
});

/**
 * What a handle no view of this page printed is told (`../rejection-next/next-sentence.ts`, t1034): the current view,
 * since the whole-page capture is no tool the model has (t1103).
 */
function notInPacketNext(handle: string): string {
  return `Nothing was done: ${handle} is not a handle of this page's views. A handle names an element of the page view that printed it, and one printed on another page names nothing here. Use a handle printed in the current view. To read a list that another page shows, go to that page first and name the list there by a handle its own view prints.`;
}
