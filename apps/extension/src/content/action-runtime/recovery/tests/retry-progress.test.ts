// Coverage of what the recovery loop tells a person while it waits to try again
// (t1099): each back-off is a `retrying` wait with its known length, named by the
// fault it absorbs, so a short one tells nothing and a long one is told at once
// with its seconds and followed by `acting`. The progress is the real debounce on
// a manual clock; the pause is injected, so nothing here waits.

import assert from "node:assert/strict";
import test from "node:test";
import { WEB_AUTOMATION_FAILURE_CODES, webAutomationFailureRecord, type WebAutomationFailureCode } from "@fluxiq-web-extension/domain/client";
import type { ClientGatewayActionProgress } from "@fluxiq/contracts/client-gateway";
import { ActionProgressWaits } from "../../../../shared/action-progress";
import { runWithRecovery } from "../attempt";
import { retryReasonFor } from "../retry-reason";
import type { RecoveryFault } from "../fault";
import type { BrowserActionCommand, BrowserActionResult } from "../../../types";

const ACTION = { commandId: "c-retry", actionType: "web.dom.click" } as unknown as BrowserActionCommand;

function failed(code: WebAutomationFailureCode): BrowserActionResult {
  return {
    commandId: "c-retry",
    actionType: "web.dom.click",
    status: "failed",
    validation: { status: "failed", expected: "e", actual: "a" },
    failure: webAutomationFailureRecord(code, {}),
    startedAt: 0,
    finishedAt: 1
  } as unknown as BrowserActionResult;
}

const SUCCEEDED = { commandId: "c-retry", actionType: "web.dom.click", status: "succeeded", validation: { status: "passed", expected: "e", actual: "a" }, startedAt: 0, finishedAt: 1 } as unknown as BrowserActionResult;

/** No timer ever fires: every back-off here has a known length, told or not at once. */
const NO_TIMERS = { set: () => 0, clear: () => undefined };

test("a target drawn late is retried with each long back-off told as a missing target, and acting after it", async () => {
  const told: ClientGatewayActionProgress[] = [];
  const progress = new ActionProgressWaits("c-retry", (sent) => told.push(sent), NO_TIMERS);
  const answers = [failed(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND), failed(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND), failed(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND)];
  const paused: number[] = [];
  const { result } = await runWithRecovery(ACTION, Date.now(), async () => answers.shift() ?? SUCCEEDED, async (ms) => { paused.push(ms); }, Date.now, () => 0, () => false, undefined, undefined, progress);
  assert.equal(result.status, "succeeded");
  assert.deepEqual(paused, [250, 500, 1_000]);
  assert.deepEqual(told, [
    { commandId: "c-retry", kind: "retrying", reason: "target_missing", seconds: 1 },
    { commandId: "c-retry", kind: "acting" },
    { commandId: "c-retry", kind: "retrying", reason: "target_missing", seconds: 1 },
    { commandId: "c-retry", kind: "acting" }
  ], "the 250 ms back-off told nothing; the 500 ms and 1 s ones were told and ended");
});

test("a layer in the way is told as such for non-click verbs and never auto-cleared for clicks", async () => {
  const told: ClientGatewayActionProgress[] = [];
  const progress = new ActionProgressWaits("c-retry", (sent) => told.push(sent), NO_TIMERS);
  const typeBlocked = { ...failed(WEB_AUTOMATION_FAILURE_CODES.BLOCKED_BY_DIALOG), actionType: "web.dom.type" } as BrowserActionResult;
  const answers = [typeBlocked, typeBlocked];
  await runWithRecovery({ ...ACTION, actionType: "web.dom.type" }, Date.now(), async () => answers.shift() ?? SUCCEEDED, async () => undefined, Date.now, () => 0, () => false, undefined, undefined, progress);
  assert.deepEqual(told.filter((sent) => sent.kind === "retrying").map((sent) => sent.reason), ["in_the_way"], "150 ms told nothing; 400 ms was told");

  const clickBlocked = failed(WEB_AUTOMATION_FAILURE_CODES.BLOCKED_BY_DIALOG);
  const clickRun = await runWithRecovery(ACTION, Date.now(), async () => clickBlocked, async () => undefined, Date.now, () => {
    throw new Error("covered click must not dismiss");
  });
  assert.equal(clickRun.result, clickBlocked);
});

test("every absorbed fault is named in Core's closed words", () => {
  const expected: Record<RecoveryFault, string> = {
    target_absent: "target_missing",
    target_ambiguous: "target_missing",
    disabled_target: "control_disabled",
    blocking_dialog: "in_the_way",
    obstructed_target: "in_the_way",
    page_changed: "page_changed",
    output_not_observed: "page_changed",
    timeout: "page_changed",
    action_failed: "page_changed",
    transport: "page_changed",
    rate_limited: "page_changed",
    no_effect: "page_changed",
    page_reported_failure: "page_changed"
  };
  for (const [fault, reason] of Object.entries(expected)) assert.equal(retryReasonFor(fault as RecoveryFault), reason, fault);
});
