// T1 coverage of the next-page verb (`../next-page.ts`): how the page's answer
// to a move (`extraction/page-advance/`) becomes the action result contract C1
// declares, and that it survives the domain's field-by-field copy onto the
// wire. The move itself is `extraction/page-advance/tests/move-page.test.ts`.

import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyWebAutomationFailure,
  isWebAutomationFailureCode,
  WEB_AUTOMATION_FAILURE_CODES,
  webAutomationActionResultPayload,
  webAutomationFailureRecord,
  type WebAutomationActionType
} from "@fluxiq-web-extension/domain/client";
import type { PageMoveOptions, PageMoveOutcome } from "../../extraction/page-advance";
import { executeContentAction } from "../execute";
import type { ContentActionDependencies } from "../types";
import type { BrowserActionCommand, BrowserActionResult, BrowserActionValidation } from "../../types";

const COMMAND: BrowserActionCommand = {
  commandId: "cmd-next-page",
  actionType: "web.dom.next_page",
  timeoutMs: 30_000,
  nextPage: { item: "[data-card]", pagination: { next: "a[rel=next]" } }
};

/**
 * `results.ts`'s failure builder without the page it reads (as
 * `execute.test.ts` stands it in): the record a thrower attached when its code
 * is one the closed set names, or the classification of the error.
 */
function failure(action: BrowserActionCommand, error: unknown, startedAt = 1): BrowserActionResult {
  const message = error instanceof Error ? error.message : "Action failed.";
  const attached = (error as { failure?: { code?: unknown } } | undefined)?.failure;
  const record = (isWebAutomationFailureCode(attached?.code) ? attached as BrowserActionResult["failure"] : undefined)
    ?? classifyWebAutomationFailure(error, { status: "failed", actionType: action.actionType as WebAutomationActionType, message })
    ?? webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.UNKNOWN, { actual: message });
  return { commandId: action.commandId, actionType: action.actionType, status: "failed", validation: { status: "none", reason: "not-yet-validated" }, message, failure: record, startedAt, finishedAt: startedAt + 1 };
}

/** Runs the verb through the dispatcher with the move answering `outcome`, and records what the move was asked. */
async function run(outcome: PageMoveOutcome | Error, command: BrowserActionCommand = COMMAND): Promise<{ result: BrowserActionResult; asked: unknown[] }> {
  const asked: unknown[] = [];
  const result = (status: BrowserActionResult["status"], validation: BrowserActionValidation, message: string): BrowserActionResult => ({
    commandId: command.commandId,
    actionType: command.actionType,
    status,
    message,
    validation,
    startedAt: 1,
    finishedAt: 2
  });
  const deps = {
    nextPage: (request: unknown, options: unknown) => {
      asked.push({ request, options });
      return outcome instanceof Error ? Promise.reject(outcome) : Promise.resolve(outcome);
    },
    success: (_action: unknown, _startedAt: unknown, message: string, validation: BrowserActionValidation) =>
      result(validation.status === "failed" ? "failed" : "succeeded", validation, message),
    timedOut: (_action: unknown, _startedAt: unknown, message: string, validation: BrowserActionValidation) => result("timed_out", validation, message),
    needsPerson: (action: BrowserActionCommand, startedAt: number, sighting: unknown) => {
      asked.push({ person: sighting });
      return failure(action, { failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED, { actual: "captcha: the list move reached a person-only check" }) }, startedAt);
    },
    failure
  } as unknown as ContentActionDependencies;
  return { result: await executeContentAction(command, deps), asked };
}

/** The result as it crosses the wire, through the domain's field-by-field copy; the verb sets no element or snapshot. */
function wire(result: BrowserActionResult): ReturnType<typeof webAutomationActionResultPayload> {
  const { element: _element, snapshot: _snapshot, ...rest } = result;
  return webAutomationActionResultPayload(rest);
}

test("a move is asked of the page with the command's request and time", async () => {
  const { asked } = await run({ outcome: "moved", by: "next", page: 2 });
  assert.deepEqual(asked, [{ request: COMMAND.nextPage, options: { timeoutMs: 30_000 } }]);
});

test("a list move that reached a person-only check uses the existing typed handoff, never a missing-list fault", async () => {
  const sighting = { outcome: "person_only" as const, afterMs: 10, waitedMs: 0 };
  const { result, asked } = await run({ outcome: "needs_person", sighting });
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED);
  assert.equal(wire(result).nextPage, undefined, "the payload never fabricates a moved or ended answer while its outer failure asks the person");
  assert.deepEqual(asked[1], { person: sighting });
  assert.equal(result.nextPage, undefined, "a check is not a fabricated moved or ended answer");
});

test("a Next with no request fails before any gesture, at dispatch, stating nothing was acted", async () => {
  const { nextPage: _nextPage, ...bare } = COMMAND;
  const { result, asked } = await run({ outcome: "moved", by: "next" }, bare);
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.stage, "dispatch");
  assert.equal(result.failure?.effect, "unacted");
  assert.equal(asked.length, 0, "the page was never asked to move");
});

test("a list that moved succeeds with how it moved and the page it shows, and asks no route", async () => {
  const { result } = await run({ outcome: "moved", by: "following", page: 3 });
  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.nextPage, { outcome: "moved", by: "following", page: 3 });
  assert.equal(result.route, undefined);
  assert.deepEqual(wire(result).nextPage, { outcome: "moved", by: "following", page: 3 });
});

test("a list with no next page succeeds down the ended route, with the stop word", async () => {
  const { result } = await run({ outcome: "ended", stop: "control_disabled" });
  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.nextPage, { outcome: "ended", stop: "control_disabled" });
  assert.equal(result.route, "ended");
  const crossed = wire(result);
  assert.equal(crossed.route, "ended");
  assert.deepEqual(crossed.nextPage, { outcome: "ended", stop: "control_disabled" });
});

test("a move that failed fails with the code contract C1 maps its word to", async () => {
  const codes: Array<[PageMoveOutcome & { outcome: "failed" }, string]> = [
    [{ outcome: "failed", stop: "list_unchanged", reason: "The list did not change." }, WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED],
    [{ outcome: "failed", stop: "list_vanished", reason: "The list is gone." }, WEB_AUTOMATION_FAILURE_CODES.OUTPUT_NOT_OBSERVED],
    [{ outcome: "failed", stop: "rate_limited", reason: "Refused as too fast." }, WEB_AUTOMATION_FAILURE_CODES.RATE_LIMITED],
    [{ outcome: "failed", stop: "control_not_clickable", reason: "Not an element." }, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE],
    [{ outcome: "failed", stop: "page_fault", reason: "The page threw." }, WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED]
  ];
  for (const [outcome, code] of codes) {
    const { result } = await run(outcome);
    assert.equal(result.status, "failed", outcome.stop);
    assert.equal(result.failure?.code, code, outcome.stop);
    assert.deepEqual(result.nextPage, { outcome: "failed", stop: outcome.stop });
    assert.equal(result.route, undefined);
    assert.equal(result.message, outcome.reason);
  }
});

test("a move that threw is a page_fault, and one out of time is timed out", async () => {
  const { result: threw } = await run(new Error("detached"));
  assert.equal(threw.status, "failed");
  assert.deepEqual(threw.nextPage, { outcome: "failed", stop: "page_fault" });
  const { result: late } = await run({ outcome: "timed_out", reason: "The time ran out." });
  assert.equal(late.status, "timed_out");
  assert.equal(late.nextPage, undefined);
});

test("a command without nextPage parameters fails without touching the page", async () => {
  const { nextPage: _omitted, ...bare } = COMMAND;
  const { result, asked } = await run({ outcome: "moved", by: "next" }, bare);
  assert.equal(result.status, "failed");
  assert.deepEqual(asked, []);
});

test("a fault the page decided before any press is reported as no effect, never as an uncertain press (run-mwaf6gnt-638d90a0)", async () => {
  const { result } = await run({ outcome: "failed", stop: "page_fault", reason: "Nothing was pressed.", noEffect: true });
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.NO_EFFECT);
  assert.deepEqual(result.nextPage, { outcome: "failed", stop: "page_fault" });
});

test("a list not on the page at all, found before any press, fails as its target not found, never as an uncertain move (t1013)", async () => {
  const { result } = await run({ outcome: "failed", stop: "list_vanished", reason: "No item of the list is on the page.", listAbsent: true });
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
  assert.equal(result.failure?.effect, "unacted");
  assert.deepEqual(result.nextPage, { outcome: "failed", stop: "list_vanished" });
  assert.deepEqual(wire(result).nextPage, { outcome: "failed", stop: "list_vanished" });
});

test("an end carries the page the pager marks current onto the wire, where it marks one (t1013)", async () => {
  const { result } = await run({ outcome: "ended", stop: "control_disabled", page: 5 });
  assert.deepEqual(result.nextPage, { outcome: "ended", stop: "control_disabled", page: 5 });
  assert.deepEqual(wire(result).nextPage, { outcome: "ended", stop: "control_disabled", page: 5 });
});

test("a page fault whose Next would drop applied filters carries the count onto the wire, and only that (t626)", async () => {
  const { result } = await run({ outcome: "failed", stop: "page_fault", reason: "leaves out 2 query parameters", filtersDropped: 2 });
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED);
  assert.deepEqual(result.nextPage, { outcome: "failed", stop: "page_fault", filtersDropped: 2 });
  assert.deepEqual(wire(result).nextPage, { outcome: "failed", stop: "page_fault", filtersDropped: 2 });
});

// Humanness (t908): above 0 the step is handed the press that aims the pager's
// control (`action-runtime/humanness/pager-press.ts`) and the result records
// how it pressed; at 0 the move is asked exactly as before and the result is
// the very result it was.
test("at humanness 0, or with none named, the move is asked as before and the result carries no humanness", async () => {
  const plain = await run({ outcome: "moved", by: "next", page: 2 });
  for (const humanness of [0, undefined]) {
    const command: BrowserActionCommand = { ...COMMAND, ...(humanness === undefined ? {} : { humanness }) };
    const { result, asked } = await run({ outcome: "moved", by: "next", page: 2 }, command);
    assert.deepEqual(asked, [{ request: COMMAND.nextPage, options: { timeoutMs: 30_000 } }]);
    assert.deepEqual(result, plain.result);
    assert.equal("humanness" in result, false);
  }
});

test("above humanness 0 the move is handed a press, and the result records the level", async () => {
  const { result, asked } = await run({ outcome: "moved", by: "next", page: 2 }, { ...COMMAND, humanness: 100 });
  const options = (asked[0] as { options: { timeoutMs: number; press?: unknown } }).options;
  assert.equal(options.timeoutMs, 30_000);
  assert.equal(typeof (options.press as { press?: unknown } | undefined)?.press, "function");
  // The stood-in move pressed nothing, so nothing was aimed.
  assert.deepEqual(result.humanness, { level: 100, aimed: false });
  assert.deepEqual(wire(result).humanness, { level: 100, aimed: false }, "the record crosses the wire");
});

test("a document a Next loaded records the press its mark brought: aimed, with the misclick's point", async () => {
  const command: BrowserActionCommand = { ...COMMAND, humanness: 60 };
  const deps = {
    nextPage: (_request: unknown, options: PageMoveOptions) => {
      // What the continuation does in the new document (`extraction/page-advance/continued-move.ts`).
      options.press?.resumed({ aimed: true, misclick: { x: 12, y: 40 } });
      return Promise.resolve({ outcome: "moved", by: "next", page: 3 } satisfies PageMoveOutcome);
    },
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult =>
      ({ commandId: action.commandId, actionType: action.actionType, status: "succeeded", message, validation, startedAt, finishedAt: startedAt + 1 }),
    failure
  } as unknown as ContentActionDependencies;
  const result = await executeContentAction(command, deps);
  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.humanness, { level: 60, aimed: true, misclick: { x: 12, y: 40 } });
});

test("a resumed cross-document next_page skips unloaded list/control refs and succeeds on the landed last page", async () => {
  let resolveCount = 0;
  const resumedCommand = {
    commandId: "cmd-next-last",
    actionType: "web-automation.next_page",
    timeoutMs: 30_000,
    parameters: { list: "0:old-list", control: "0:old-next-link" },
    nextPage: { item: "ul.results > li", pagination: { mode: "next", next: "a[aria-label='Go to next search page']" } }
  } as unknown as BrowserActionCommand;
  const deps = {
    nextPageResumed: true,
    resolveTarget: () => {
      resolveCount += 1;
      throw new Error("Target ref 0:old-next-link was not found in the current view.");
    },
    resolveRef: () => {
      resolveCount += 1;
      throw new Error("Target ref 0:old-next-link was not found in the current view.");
    },
    nextPage: () => Promise.resolve({ outcome: "moved", by: "following", page: 3 } satisfies PageMoveOutcome),
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult =>
      ({ commandId: action.commandId, actionType: action.actionType, status: "succeeded", message, validation, startedAt, finishedAt: startedAt + 1 }),
    failure
  } as unknown as ContentActionDependencies;

  const result = await executeContentAction(resumedCommand, deps);
  assert.equal(resolveCount, 0, "resumed landing must not try to resolve Document 1's refs");
  assert.equal(result.status, "succeeded");
  assert.deepEqual(result.nextPage, { outcome: "moved", by: "following", page: 3 });
});

test("web-automation.next_page returns non-retryable unacted refusal when a list has ended so Core never retries no_effect for 20s", async () => {
  const envCommand: BrowserActionCommand = {
    commandId: "cmd-env-ended",
    actionType: "web-automation.next_page",
    timeoutMs: 30_000,
    nextPage: { item: "div.grid > article" }
  };
  const { result } = await run({ outcome: "ended", stop: "scrolled_to_end" }, envCommand);
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE);
  assert.equal(result.failure?.retryable, false);
  assert.equal(result.failure?.effect, "unacted");
  assert.deepEqual(result.nextPage, { outcome: "ended", stop: "scrolled_to_end" });
  assert.equal(wire(result).route, undefined);
});

test("web-automation.next_page on a disabled control ref refuses cleanly as control_disabled without retrying", async () => {
  const control = { getAttribute: (name: string) => (name === "aria-disabled" ? "true" : null) } as unknown as Element;
  const envCommand: BrowserActionCommand = {
    commandId: "cmd-env-disabled",
    actionType: "web-automation.next_page",
    timeoutMs: 30_000,
    parameters: { control: "0:more" }
  };
  let nextPageCalled = 0;
  const deps = {
    resolveTarget: () => { throw new Error("unexpected resolveTarget"); },
    resolveRef: () => ({ element: control, resolution: { strategy: "ref" as const } }),
    checkActionability: () => ({ actionable: false as const, code: WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_ACTIONABLE, detail: "control is disabled" }),
    nextPage: () => {
      nextPageCalled += 1;
      return Promise.resolve({ outcome: "ended", stop: "control_disabled" } satisfies PageMoveOutcome);
    },
    success: (action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionValidation): BrowserActionResult =>
      ({ commandId: action.commandId, actionType: action.actionType, status: "succeeded", message, validation, startedAt, finishedAt: startedAt + 1 }),
    failure
  } as unknown as ContentActionDependencies;

  const result = await executeContentAction(envCommand, deps);
  assert.equal(nextPageCalled, 0);
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE);
  assert.equal(result.failure?.retryable, false);
  assert.equal(result.failure?.effect, "unacted");
  assert.deepEqual(result.nextPage, { outcome: "ended", stop: "control_disabled" });
});
