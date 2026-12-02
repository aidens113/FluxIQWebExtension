// Focused real SQLite/service acceptance: how a saved paging step's failures are retried when a FluxNode replays it
// (t1114: a FluxNode run is the one way into Core's engine, so playback is a FluxNode replay of a saved Flow). Only a
// trusted paired test transport is stubbed (`../../../../tests/web-fluxnode/`); no browser, provider or user data.
//
// The saved Flow, on the job-board scenario: press "Search jobs", then move the listing on once with "More jobs".
// Each playback imports it under a FluxNode name of its own, so no playback starts from another's memory. A replay
// whose step fails goes on to explore, and the lane stops the run at its first model decision; what is asserted is
// what the replay sent before that.
import assert from "node:assert/strict";
import test from "node:test";
import { parseAutomationStudioFailureRecord, type AutomationStudioFailureRecord, type AutomationStudioFlowDraftStep } from "fluxiq/automation";
import type { JsonObject } from "fluxiq/core";
import { WEB_AUTOMATION_DOMAIN_ID, WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord, type WebAutomationFailureCode } from "../../../../client";
import { createWebAutomationDomainIo } from "../../../../index";
import { JOB_BOARD_SITE, JOB_BOARD_START, WEB_FLUXNODE_RUNTIME, webFluxNodeFlowExport, webFluxNodeLane, type WebFluxNodeSpec } from "../../../../tests/web-fluxnode";

const PARAMETERS: JsonObject = { nextPage: { item: "article", pagination: { mode: "loadMore", control: "#more" } } };
const ACTIONS = ["web.dom.next_page", "web.dom.click", "web.dom.capture_snapshot", "web.browser.navigate"];

function failure(code: WebAutomationFailureCode, effect?: "unacted" | "ambiguous", retryable?: boolean): AutomationStudioFailureRecord & JsonObject {
  const canonical = webAutomationFailureRecord(code);
  assert.ok(canonical.stage !== undefined);
  const record: AutomationStudioFailureRecord & JsonObject = { category: canonical.category, code, stage: canonical.stage, retryable: retryable ?? canonical.retryable };
  if (effect !== undefined) record.effect = effect;
  else if (canonical.effect !== undefined) record.effect = canonical.effect;
  if (canonical.certainNoEffect !== undefined) record.certainNoEffect = canonical.certainNoEffect;
  assert.deepEqual(parseAutomationStudioFailureRecord(record), record);
  return record;
}

/** A lane whose browser answers its next "More jobs" commands with `replies` in order, and moves the listing on after them. */
async function pagingLane(label: string) {
  const state: { replies: readonly (AutomationStudioFailureRecord & JsonObject)[]; sent: number } = { replies: [], sent: 0 };
  const lane = await webFluxNodeLane({ label, actionTypes: ACTIONS, answer: (command) => {
    if (command.actionType !== "web.dom.next_page") return undefined;
    state.sent += 1;
    const refused = state.replies[state.sent - 1];
    return refused === undefined ? undefined : { status: "failed", failure: refused };
  } });
  let serial = 0;
  let search: AutomationStudioFlowDraftStep | undefined;
  return {
    lane,
    sent: () => state.sent,
    advanced: () => lane.page.state.page - 1,
    reset(replies: typeof state.replies) {
      state.replies = replies;
      state.sent = 0;
      lane.page.reset();
      lane.commands.length = 0;
    },
    /** One FluxNode replay of search-then-more; `forged` saves the paging step as if it only observed. */
    async playback(replies: typeof state.replies, forged = false) {
      if (!search) {
        search = lane.savedStep(1, await lane.runNode({ node: "web.output.dom-click", parameters: { target: { handle: "t1" } }, consequences: [] }));
      }
      this.reset(replies);
      serial += 1;
      const spec = { name: `job-board.more-jobs-${serial}`, runtime: WEB_FLUXNODE_RUNTIME, goal: "Search the job listings and show the next page of them.", start: JOB_BOARD_START, scope: { sites: [JOB_BOARD_SITE], acts: [] }, hasCheck: false, options: { judge: "off" } } as WebFluxNodeSpec;
      const input = { node: "web.output.dom-next_page", parameters: PARAMETERS, consequences: [] } satisfies JsonObject;
      const more = { position: 2, iteration: 1, callId: "more.1", toolId: "core.run_node", disposition: "kept", actionId: "web.output.dom-next_page", effect: forged ? "observe" : "mutate", proposes: true, input, ranWith: input } as unknown as AutomationStudioFlowDraftStep;
      await lane.importFlow(webFluxNodeFlowExport(spec, [search, more]), spec);
      const ran = await lane.run({ name: spec.name, inputs: {} });
      assert.equal(lane.commands.filter((command) => command.actionType === "web.dom.click").length, 1, "the replay pressed Search once");
      return ran;
    }
  };
}

test("canonical IO preserves the authenticated producer receipt exactly", { timeout: 120_000 }, async () => {
  const host = await pagingLane("t839-paging-io");
  try {
    const io = createWebAutomationDomainIo(host.lane.fluxiq);
    const output = io.outputs?.find((entry) => entry.definition.id === "web.dom.next_page");
    assert.ok(output !== undefined && "dispatch" in output && typeof output.dispatch === "function");
    const reported = failure(WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED, "unacted");
    host.reset([reported]);
    const result = await output.dispatch({ domainId: WEB_AUTOMATION_DOMAIN_ID, outputId: "web.dom.next_page", payload: PARAMETERS });
    assert.deepEqual(result.failure, reported);
    assert.equal(host.sent(), 1);
    assert.equal(host.advanced(), 0);
  } finally {
    await host.lane.close();
  }
});

test("existing execution-stage NO_EFFECT retries through a FluxNode replay and advances exactly one page", { timeout: 300_000 }, async () => {
  const host = await pagingLane("t839-paging-retry");
  try {
    const noEffect = failure(WEB_AUTOMATION_FAILURE_CODES.NO_EFFECT);
    await host.playback([noEffect]);
    assert.equal(host.sent(), 2);
    assert.equal(host.advanced(), 1);
    // The first attempt and its three retries (AGENTS.md: every node retries automatically), then no more.
    await host.playback([noEffect, noEffect, noEffect, noEffect, noEffect]);
    assert.equal(host.sent(), 4);
    assert.equal(host.advanced(), 0);
  } finally {
    await host.lane.close();
  }
});

test("a FluxNode replay preserves unknown, arbitrary, permanent and original no-retry protections despite a step saved as only observing", { timeout: 600_000 }, async () => {
  const host = await pagingLane("t839-paging-protections");
  try {
    for (const original of [
      failure(WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED),
      failure(WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED, "ambiguous"),
      failure(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, "unacted", false),
      failure(WEB_AUTOMATION_FAILURE_CODES.NOT_IMPLEMENTED)
    ]) {
      const { result } = await host.playback([original, original], true);
      assert.notEqual(result.status, "achieved");
      assert.equal(host.sent(), 1, `${original.code}/${String(original.effect)} was sent again`);
      assert.equal(host.advanced(), 0);
    }
  } finally {
    await host.lane.close();
  }
});
