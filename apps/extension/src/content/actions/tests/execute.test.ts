// The one guarantee the verb dispatcher makes: `executeContentAction` answers.
//
// Whatever a verb does -- return a result, throw, or reject a promise on a
// later tick -- the caller gets a `BrowserActionResult`. It is the dispatcher's
// only job beyond routing, and it is worth a test of its own because the way it
// is lost leaves no trace: `execute.ts` used to `return` most verbs' promises
// rather than awaiting them, and a promise returned from inside a `try` settles
// after the block has exited, so its rejection escaped the `catch` that turns a
// throw into a failure result. `executeContentAction` then rejected instead of
// resolving, `message-handler.ts` never posted a reply, and the command sat
// unanswered forever: Core applies no runtime deadline to a web action, and
// `timeoutMs` is deliberately kept out of the effect payload so a Core timer
// cannot displace the structured `timed_out` result the client reports itself.
// A hung command, not a failed one -- nothing upstream ends it.
//
// The hole was masked rather than harmless. Of the branches that were returned
// unawaited, all but three were synchronous verbs, whose throw happens during
// the try block and was always caught; the three asynchronous ones -- assert,
// extract-list and scroll -- each wrap their own body in a `try`/`catch` that
// routes to `deps.failure`. So no verb in the tree could actually reject, and
// no test written against real verbs could tell the broken dispatcher from the
// fixed one. That masking is exactly why the guarantee has to be asserted
// against the dispatcher's own shape rather than against any one verb: the
// three internal catches are a convention nothing enforces, and the first verb
// added without one reinstates the hang.
//
// So the load-bearing row below drives a verb that has no internal catch of its
// own -- `wait-for-selector.ts` -- into an asynchronous rejection, which is the
// exact shape that used to escape. Remove `await` from the branches in
// `execute.ts` and it fails: `executeContentAction` rejects, and the assertion
// reads `Promise rejected` instead of a result.
//
// Answering is not the whole of it, though: *what* the answer says decides what
// Core does next. Two things reach the dispatcher's catch -- a verb that
// rejected, and an action type no branch routes -- and they must not report the
// same code, because one is retryable and the other cannot be. The last row
// but one holds them apart; the reasoning is on the throw in `execute.ts`.
//
// The verbs take every page capability as an injected dependency, so this runs
// in Node with no DOM.

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { parseAutomationStudioFailureRecord } from "fluxiq/automation";
import {
  WEB_AUTOMATION_ACTION_TYPES,
  WEB_AUTOMATION_FAILURE_CODES,
  classifyWebAutomationFailure,
  isWebAutomationFailureCode,
  webAutomationFailureRecord
} from "@fluxiq-web-extension/domain/client";
import { executeContentAction } from "../execute";
import { watchActionTransition } from "../transition-settle";
import { PAGE_WORK_BUSY_EVENT, PAGE_WORK_DRAINED_EVENT, PAGE_WORK_WATCHED_EVENT } from "../../../shared/scheduled-work-event";
import { actionReadCapture } from "../extract/tests/read-capture";
import type { ContentActionDependencies } from "../types";
import type { BrowserActionCommand, BrowserActionResult } from "../../types";
import { withPage } from "../../action-runtime/interference/tests/fake-layer";
import { travelPage, type TravelPage } from "../../action-runtime/interference/tests/travel-page";

const DETACHED = "the frame was detached while waiting";

/**
 * `action-runtime/results.ts`'s `actionFailure`, reproduced here because the
 * real builder reads `location`, `document` and the capture settings and so
 * cannot run in Node.
 *
 * It is reproduced by *calling the same exports it calls* -- the domain's
 * `classifyWebAutomationFailure` with the same outcome, `isWebAutomationFailureCode`
 * to decide whether a thrower's own record may be trusted, and the same UNKNOWN
 * fallback -- rather than by restating its answer, so a row asserting a code
 * asserts the product's classification rule and not this file's opinion of it.
 * The precedence is the builder's too: a record the thrower attached wins over
 * anything inferred from the error, which is how a producer that already knows
 * its code reports one. The only part not exercised is the snapshot the real
 * builder attaches, which the Playwright harness covers against a real page.
 */
function classifiedFailure(action: BrowserActionCommand, error: unknown, startedAt = Date.now()): BrowserActionResult {
  const message = error instanceof Error ? error.message : "Action failed.";
  const legacyActionType = (WEB_AUTOMATION_ACTION_TYPES as readonly string[]).includes(action.actionType)
    ? (action.actionType as (typeof WEB_AUTOMATION_ACTION_TYPES)[number])
    : undefined;
  const failure = reportedFailure(error)
    ?? classifyWebAutomationFailure(error, { status: "failed", ...(legacyActionType === undefined ? {} : { actionType: legacyActionType }), message })
    ?? webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.UNKNOWN, { actual: message });
  return {
    commandId: action.commandId,
    actionType: action.actionType,
    status: "failed",
    validation: { status: "none", reason: "not-yet-validated" },
    message,
    failure,
    startedAt,
    finishedAt: startedAt + 1
  };
}

/**
 * `results.ts`'s `reportedFailure`: the record a thrower attached to the error,
 * read structurally and trusted only when its code is one the closed set names.
 *
 * Structural rather than by class for the reason `results.ts` gives -- the
 * thrown value may have been raised against a bundled copy of the class -- and
 * the code check is what stops an arbitrary object on an error reaching the
 * wire as a failure record.
 */
function reportedFailure(error: unknown): BrowserActionResult["failure"] | undefined {
  const failure = property(error, "failure");
  return isWebAutomationFailureCode(property(failure, "code")) ? failure as NonNullable<BrowserActionResult["failure"]> : undefined;
}

function property(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>)[name] : undefined;
}

/**
 * The dependencies, with `failure` real enough to classify and everything else
 * a throw.
 *
 * A capability that throws is how each verb is driven to its failure path
 * without a DOM. `failure` is the one that must work, because it is what every
 * path -- a verb's own catch and the dispatcher's -- ends at, and a stub that
 * threw there would prove nothing about which of the two caught.
 */
function dependencies(overrides: Partial<ContentActionDependencies> = {}): ContentActionDependencies {
  const provided = { failure: classifiedFailure, ...overrides } as unknown as Record<string, unknown>;
  return new Proxy(provided as unknown as ContentActionDependencies, {
    get(target, property: string | symbol) {
      const found = (target as unknown as Record<string | symbol, unknown>)[property];
      if (found !== undefined) return found;
      // `progress` (t1099) is no page capability: a verb with none tells nothing, so it is absent rather than a throw.
      if (typeof property === "symbol" || property === "progress") return undefined;
      return () => {
        throw new Error(`the page is gone: ${property}`);
      };
    }
  });
}

/** A rejection that settles on a later tick, which is the one a returned promise carried past the try block. */
async function rejectLater(): Promise<never> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
  throw new Error(DETACHED);
}

test("a verb that rejects on a later tick still answers, instead of leaving the command unanswered", async () => {
  // `wait-for-selector.ts` has no try/catch of its own, so this rejection is
  // the verb's promise rejecting -- the shape that escaped. With the branch
  // returned rather than awaited, `executeContentAction` rejects with this
  // error and the assertion below never sees a result at all.
  const result = await executeContentAction(
    { commandId: "cmd-wait", actionType: "web.dom.wait_for_selector", selector: "#save" },
    dependencies({ waitForCondition: rejectLater })
  );
  assert.equal(result.status, "failed");
  assert.equal(result.commandId, "cmd-wait");
  assert.equal(result.message, DETACHED);
});

test("the escaped rejection carries ACTION_FAILED from the closed set, and stays retryable", async () => {
  const result = await executeContentAction(
    { commandId: "cmd-wait", actionType: "web.dom.wait_for_text", text: "Saved" },
    dependencies({ waitForCondition: rejectLater })
  );

  // ACTION_FAILED, not UNKNOWN. The set draws the line at whether anything said
  // why: UNKNOWN means the producer could not determine a cause, and a verb
  // that threw an Error did determine one and put it in the message -- it is
  // just a cause no code names, which is what `web.action.failed` is for.
  //
  // The distinction is not cosmetic: ACTION_FAILED is retryable and UNKNOWN is
  // not, so the choice decides whether Core may try the step again. A rejection
  // out of a verb is overwhelmingly a transient page condition -- a node
  // detached mid-action, a frame torn down by a navigation that landed while
  // the action was running -- and a retry on the settled page is exactly the
  // right response. Reporting UNKNOWN would make every one of them a hard stop.
  //
  // The `actual` is the thrown message *and* the account of what the default
  // defence absorbed trying to get past it (`action-runtime/recovery/`): this
  // rejection is a transient fault on a verb that only reads, so the dispatcher
  // now runs it again twice before reporting, and the record says so. The record
  // is rebuilt through `webAutomationFailureRecord`, so the code, the category,
  // the retryable flag and the stage are the table's and not the annotation's.
  assert.deepEqual(result.failure, webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED, {
    actual: `${DETACHED}; the execution did not recover within its 3 attempts after absorbing action_failed, action_failed, action_failed, waiting 750 ms`
  }));
  assert.equal(result.failure?.code, "web.action.failed");
  assert.equal(result.failure?.category, "action_failed");
  assert.equal(result.failure?.retryable, true);
  assert.equal(result.failure?.stage, "execution");
  assert.ok(isWebAutomationFailureCode(result.failure?.code));
  // Core drops a record it refuses whole, taking the failure with it.
  assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure);
});

test("no action type can leave the background worker without a reply", async () => {
  // Every type the domain declares, not only the ones this file routes: the
  // three `web.browser.*` types the background worker runs fall through to the
  // dispatcher's throw, and a type added to the domain without a branch here
  // must still answer. Iterating the domain's own list is what keeps this row
  // exhaustive as the vocabulary grows.
  for (const actionType of WEB_AUTOMATION_ACTION_TYPES) {
    const command: BrowserActionCommand = {
      commandId: `cmd-${actionType}`,
      actionType,
      selector: "#target",
      assert: { kind: "text", expected: "Done" },
      dialog: { response: "accept" },
      extractList: { item: ".row", fields: { name: ".name" } }
    };
    const deps = dependencies({ waitForCondition: rejectLater, evaluateAssertion: rejectLater, extractList: rejectLater });

    // A rejection here is the bug itself, so it is caught and reported as the
    // thing it means -- an unanswered command -- rather than surfacing as a
    // bare error from whichever verb happened to be routed.
    let result: BrowserActionResult;
    try {
      result = await executeContentAction(command, deps);
    } catch (error) {
      throw new Error(`${actionType} left the command unanswered: ${String(error)}`);
    }

    assert.equal(result.status, "failed", actionType);
    // A code from the closed set, whichever one: this row is about answering at
    // all, and which code each type lands on is the next test's subject.
    assert.ok(isWebAutomationFailureCode(result.failure?.code), `${actionType}: ${String(result.failure?.code)}`);
    assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure, actionType);
  }
});

test("an unsupported action type is refused as unretryable, and a verb that rejects stays retryable", async () => {
  // The two ways the dispatcher's catch is reached, and the reason they must
  // not answer with the same code: `retryable` is what Core's retry path reads.
  //
  // A verb that rejected almost always hit a transient page condition -- a node
  // detached mid-action, a frame torn down by a navigation that landed while
  // the action ran -- and a retry against the settled page is the right answer,
  // so it stays ACTION_FAILED. An action type this build has no branch for will
  // refuse identically however many times it is sent, so reporting it as a
  // failed action buys nothing but a full retry cycle before the same refusal.
  //
  // `web.browser.navigate` is the realistic instance rather than an invented
  // string: it is a real member of the domain's vocabulary that the background
  // worker runs, so reaching this frame means it was misrouted, not that the
  // vocabulary is unknown.
  const unsupported = await executeContentAction(
    { commandId: "cmd-unsupported", actionType: "web.browser.navigate" },
    dependencies()
  );
  assert.equal(unsupported.status, "failed");
  assert.equal(unsupported.failure?.code, WEB_AUTOMATION_FAILURE_CODES.UNSUPPORTED_TYPE);
  assert.equal(unsupported.failure?.code, "web.action.unsupported_type");
  assert.equal(unsupported.failure?.category, "blocked_by_capability_or_policy");
  assert.equal(unsupported.failure?.retryable, false);
  // `dispatch`, because nothing ran: the refusal happened before the page was
  // touched, which is what separates it from an execution-stage failure.
  assert.equal(unsupported.failure?.stage, "dispatch");
  assert.ok(unsupported.failure?.actual?.includes("web.browser.navigate"), String(unsupported.failure?.actual));
  // Core drops a record it refuses whole, taking the failure with it.
  assert.deepEqual(parseAutomationStudioFailureRecord(unsupported.failure), unsupported.failure);

  const rejected = await executeContentAction(
    { commandId: "cmd-rejected", actionType: "web.dom.wait_for_selector", selector: "#save" },
    dependencies({ waitForCondition: rejectLater })
  );
  assert.equal(rejected.status, "failed");
  assert.equal(rejected.failure?.code, WEB_AUTOMATION_FAILURE_CODES.ACTION_FAILED);
  assert.equal(rejected.failure?.retryable, true);

  // The point of the row: one catch, two answers. If the unsupported-type path
  // ever falls back to a bare `Error` again it collapses onto ACTION_FAILED and
  // these two lines are what notice.
  assert.notEqual(unsupported.failure?.code, rejected.failure?.code);
  assert.notEqual(unsupported.failure?.retryable, rejected.failure?.retryable);
});

test("awaiting a branch does not change what a caller sees when the verb succeeds", async () => {
  // The fix must be invisible to everything except a rejection. A verb's result
  // reaches the caller as the very object the verb built -- not copied, not
  // re-timed, not wrapped -- so nothing downstream can tell an awaited branch
  // from a returned one.
  const built: BrowserActionResult = {
    commandId: "cmd-ok",
    actionType: "web.dom.wait_for_selector",
    status: "succeeded",
    validation: { status: "passed", expected: "an element matching #save", actual: "#save is present" },
    message: "Selector found.",
    startedAt: 1,
    finishedAt: 2
  };
  const result = await executeContentAction(
    { commandId: "cmd-ok", actionType: "web.dom.wait_for_selector", selector: "#save" },
    dependencies({
      waitForCondition: () => Promise.resolve({ ok: true as const, condition: "present" as const, actual: "#save is present", waitedMs: 3 }),
      captureSnapshot: () => ({
        url: "https://example.test/order",
        title: "Order",
        viewport: { width: 1280, height: 720, scrollX: 0, scrollY: 0 },
        interactiveElements: []
      }),
      success: () => built
    })
  );
  assert.equal(result, built);
});

/**
 * The default defence, through the real dispatcher and a real verb.
 *
 * The rows above prove the dispatcher answers; these two prove it no longer
 * answers *too early*. Every verb in this directory resolves its target in the
 * first millisecond the command arrives, so a page that had not drawn the
 * element yet failed TARGET_NOT_FOUND instantly and the Flow stopped -- and the
 * only defence was a wait node the *model* had to remember to author.
 * `action-runtime/recovery/` makes the wait unconditional; the unit tests beside
 * that directory cover the policy, and these cover the wiring, which is the part
 * a reader of `execute.ts` alone cannot check.
 *
 * The pause is the production one, not injected, so the first row costs the
 * 250 ms the first rung of the target ladder is worth. That is the price of
 * exercising the production path rather than a stub of it. The second row
 * drives the same pause on a mock clock, for the reason given above it.
 */
function resolvesOnAttempt(attempt: number): { resolveTarget: () => { element: Element; resolution: undefined }; calls: () => number } {
  let calls = 0;
  return {
    resolveTarget: () => {
      calls += 1;
      if (calls < attempt) {
        throw Object.assign(new Error("nothing matched #save"), {
          failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, {
            expected: "one element matching the target",
            actual: "nothing matched"
          })
        });
      }
      return { element: {} as Element, resolution: undefined };
    },
    calls: () => calls
  };
}

/** A minimal `success`, enough to see that the verb reached its answer and what the account says. */
function succeeds(action: BrowserActionCommand, startedAt: number, message: string, validation: BrowserActionResult["validation"]): BrowserActionResult {
  return { commandId: action.commandId, actionType: action.actionType, status: "succeeded", validation, message, startedAt, finishedAt: startedAt + 1 };
}

test("a target the page had not drawn yet is waited for, and the verb then reads it", async () => {
  const target = resolvesOnAttempt(2);
  const result = await executeContentAction(
    { commandId: "cmd-extract", actionType: "web.dom.extract", selector: "#save" },
    dependencies({
      readCapture: actionReadCapture().port,
      resolveTarget: target.resolveTarget as unknown as ContentActionDependencies["resolveTarget"],
      extractElement: () => ({ ok: true, value: "Saved" }) as ReturnType<ContentActionDependencies["extractElement"]>,
      describeElement: () => ({}) as ReturnType<ContentActionDependencies["describeElement"]>,
      captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
      success: succeeds
    })
  );
  assert.equal(result.status, "succeeded", `the late target still failed: ${result.failure?.code ?? "no record"}`);
  assert.equal(target.calls(), 2, "the target was not resolved a second time, so the retry is not re-resolving");
});

// This row runs on a mock clock. On the wall clock it asked for more than one
// attempt inside a 400 ms timeout, which holds only while the event loop wakes
// the 250 ms pause before the deadline: in a full suite run, a stall of 150 ms
// or more made the loop do exactly what `recovery/attempt.ts` says it must --
// return the last page result rather than start an attempt after the timeout --
// and the row failed with "attempts were unbounded or absent: 1" (sweep-1007).
// The product's own `setTimeout` pause and `Date.now` clock still run; only the
// time they read is driven, so the count below is exact rather than a range.
test("a target that never appears is still reported as the page's own TARGET_NOT_FOUND, with the account beside it", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const target = resolvesOnAttempt(99);
  const result = await settledOnMockClock(t, executeContentAction(
    // A 400 ms timeout keeps the row cheap and exercises the clip: the budget is
    // the command's, so the ladder is cut short rather than run to 3.75 s.
    { commandId: "cmd-extract", actionType: "web.dom.extract", selector: "#save", timeoutMs: 400 },
    dependencies({ resolveTarget: target.resolveTarget as unknown as ContentActionDependencies["resolveTarget"] })
  ));
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
  assert.match(String(result.failure?.actual), /absorbing target_absent/u);
  // One attempt at 0 ms and one after the first 250 ms rung; the second rung is
  // clipped to the 150 ms left, and no attempt starts at the 400 ms deadline.
  assert.equal(target.calls(), 2, `attempts were unbounded or absent: ${target.calls()}`);
});

/**
 * Advances the mock clock 10 ms at a time until `work` settles, letting every
 * continuation the last tick released run before the next one.
 *
 * `setImmediate` is not mocked, so awaiting it drains the microtask queue; the
 * limit stops a loop that never settles from ticking forever.
 */
async function settledOnMockClock<T>(t: TestContext, work: Promise<T>, limitMs = 10_000): Promise<T> {
  let settled = false;
  work.then(() => { settled = true; }, () => { settled = true; });
  for (let elapsed = 0; !settled && elapsed <= limitMs; elapsed += 10) {
    await new Promise<void>((resolve) => { setImmediate(resolve); });
    if (!settled) t.mock.timers.tick(10);
  }
  return await work;
}

/**
 * A layer an earlier click of the run opened is the Flow's own (t656,
 * `interference/run-opened.ts`), through the real dispatcher and the real click.
 *
 * The case is bigbox-retail's cart Flow (`run-mvac0ddx-f52ba929`), on a travel
 * site: a step opens the header's currency flyout, an optional step's target
 * is missing, and the clearing for it must leave the flyout to the step after.
 * The page is `interference/tests/travel-page.ts`; the click's watches answer
 * nothing, so the press is reported as made.
 */
function travelClickDependencies(page: TravelPage, target: "chip" | "missing" | "hidden"): ContentActionDependencies {
  return dependencies({
    resolveTarget: (() => {
      if (target === "missing") {
        throw Object.assign(new Error("nothing matched #app-banner-dismiss"), {
          failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { expected: "one element matching the target", actual: "nothing matched" })
        });
      }
      // The hidden target is one of the results, outside the header, so nothing spares the flyout as the step's own.
      return { element: target === "hidden" ? page.results : page.chip, resolution: { strategy: "selector", candidateCount: 1, bestScore: 0.71 } };
    }) as unknown as ContentActionDependencies["resolveTarget"],
    checkActionability: (() => target === "hidden"
      ? { actionable: false, code: "hidden", detail: "it has no box", point: undefined }
      : { actionable: true, point: { x: 95, y: 40 }, detail: "hit at its centre" }) as unknown as ContentActionDependencies["checkActionability"],
    rejected: ((action: BrowserActionCommand, startedAt: number, _code: string, expected: string, detail: string, evidence: { resolution?: BrowserActionResult["resolution"] }) => ({
      ...classifiedFailure(action, new Error(detail), startedAt),
      failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_SHOWN, { expected, actual: `hidden: ${detail}` }),
      resolution: evidence.resolution
    })) as unknown as ContentActionDependencies["rejected"],
    describeElement: () => ({}) as ReturnType<ContentActionDependencies["describeElement"]>,
    captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
    watchRateLimitNotice: (() => undefined) as unknown as ContentActionDependencies["watchRateLimitNotice"],
    watchRobotCheck: (() => undefined) as unknown as ContentActionDependencies["watchRobotCheck"],
    watchIgnoredPress: (() => undefined) as unknown as ContentActionDependencies["watchIgnoredPress"],
    watchPressAnswered: () => undefined,
    watchPressReadiness: () => undefined,
    success: succeeds
  });
}

function travelClick(commandId: string, selector: string): BrowserActionCommand {
  return { commandId, actionType: "web.dom.click", selector, timeoutMs: 400 };
}

test("an absent-target click after a click that opened a flyout dismisses nothing, and a wall the page puts up is still cleared", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const page = travelPage();
  const { opened, missing, walled } = await settledOnMockClock(t, withPage(page.body, async () => {
    const opened = await executeContentAction(travelClick("cmd-currency", "tb-currency-picker"), travelClickDependencies(page, "chip"));
    const missing = await executeContentAction(travelClick("cmd-app-banner", "#app-banner-dismiss"), travelClickDependencies(page, "missing"));
    page.showOffer();
    const walled = await executeContentAction(travelClick("cmd-app-banner-again", "#app-banner-dismiss"), travelClickDependencies(page, "missing"));
    return { opened, missing, walled };
  }, page.view));
  assert.equal(opened.status, "succeeded", `the chip's click failed: ${opened.failure?.code ?? "no record"}`);
  assert.equal(missing.status, "failed");
  assert.equal(missing.failure?.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
  assert.equal(missing.clearedLayers, undefined, "nothing was dismissed for the missing target");
  assert.doesNotMatch(String(missing.failure?.actual), /closing/u);
  assert.deepEqual(walled.clearedLayers?.map((layer) => layer.controlName), ["No thanks"], "the page's own offer, a wall, is still cleared");
  assert.deepEqual(page.flyoutClose.events, [], "the flyout the run opened was never closed");
  assert.equal(page.flyout.getClientRects().length > 0, true);
});

test("a click refused as not shown leaves the run's flyout, and its measurement says the target is present but not shown", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const page = travelPage();
  const { refused } = await settledOnMockClock(t, withPage(page.body, async () => {
    await executeContentAction(travelClick("cmd-currency", "tb-currency-picker"), travelClickDependencies(page, "chip"));
    const refused = await executeContentAction(travelClick("cmd-load-more", "main button.load-more"), travelClickDependencies(page, "hidden"));
    return { refused };
  }, page.view));
  assert.equal(refused.failure?.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_SHOWN);
  assert.equal(refused.clearedLayers, undefined, "a covered or hidden target is cleared for, but never by closing the run's own layer");
  assert.deepEqual(page.flyoutClose.events, []);
  assert.deepEqual(refused.resolution, { strategy: "selector", candidateCount: 1, bestScore: 0.71, shown: false });
});

test("a target not found carries no shown flag: only a found target can be not shown", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const result = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-extract", actionType: "web.dom.extract", selector: "#save", timeoutMs: 400 },
    dependencies({
      resolveTarget: (() => {
        throw Object.assign(new Error("nothing matched #save"), {
          failure: webAutomationFailureRecord(WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND, { actual: "nothing matched" })
        });
      }) as unknown as ContentActionDependencies["resolveTarget"],
      failure: (action: BrowserActionCommand, error: unknown, startedAt: number) => ({ ...classifiedFailure(action, error, startedAt), resolution: { strategy: "scored-candidate", candidateCount: 3, bestScore: 0.05 } })
    })
  ));
  assert.equal(result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.TARGET_NOT_FOUND);
  assert.deepEqual(result.resolution, { strategy: "scored-candidate", candidateCount: 3, bestScore: 0.05 });
});

test("web-automation actions attach captured EnvironmentView and unsupported actions fail with effect unacted", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const fakeView = { page: { title: "Demo" }, nodes: [], layers: [], lists: [], covered: false } as unknown as ReturnType<NonNullable<ContentActionDependencies["captureView"]>>;
  let captured = 0;
  const result = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-env-wait", actionType: "web-automation.wait_for_text", parameters: { text: "Saved" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
    dependencies({
      captureView: () => {
        captured += 1;
        return fakeView;
      },
      waitForCondition: async (request) => ({ ok: true, condition: request.condition, actual: "Saved", waitedMs: 0 }),
      captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
      success: (action, startedAt, message, validation) => ({
        commandId: action.commandId,
        actionType: action.actionType,
        status: "succeeded",
        message,
        validation,
        startedAt,
        finishedAt: startedAt + 1
      })
    })
  ));
  assert.equal(result.status, "succeeded");
  assert.equal(captured, 1);
  assert.equal((result as { view?: unknown }).view, fakeView);

  const unsupported = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-env-unknown", actionType: "web-automation.unknown_verb", timeoutMs: 400 } as unknown as BrowserActionCommand,
    dependencies({ captureView: () => fakeView })
  ));
  assert.equal(unsupported.status, "failed");
  assert.equal(unsupported.failure?.code, WEB_AUTOMATION_FAILURE_CODES.UNSUPPORTED_TYPE);
  assert.equal(unsupported.failure?.effect, "unacted");
});

test("web-automation.click initiating link navigation or beforeunload marks captured view settled: false", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const page = travelPage();
  const capturedOptions: unknown[] = [];
  const base = travelClickDependencies(page, "chip");
  const result = await settledOnMockClock(t, withPage(page.body, async () => {
    const deps = dependencies({
      ...base,
      captureView: (options) => {
        capturedOptions.push(options);
        return { settled: options?.settled ?? true, nodes: [], layers: [], lists: [], covered: false } as unknown as ReturnType<NonNullable<ContentActionDependencies["captureView"]>>;
      },
      success: (action, startedAt, _message, _validation, evidence) => ({
        commandId: action.commandId,
        actionType: action.actionType,
        status: "succeeded",
        message: "Element clicked.",
        validation: { status: "passed", expected: "navigation starts", actual: "link click navigation was initiated" },
        snapshot: evidence?.snapshot,
        startedAt,
        finishedAt: startedAt + 1
      })
    });
    return await executeContentAction(
      { commandId: "cmd-more", actionType: "web-automation.click", selector: "tb-currency-picker", timeoutMs: 400 },
      deps
    );
  }, page.view));
  assert.equal(result.status, "succeeded");
  assert.deepEqual(capturedOptions, [{ settled: false }]);
  assert.equal((result as { view?: { settled?: boolean } }).view?.settled, false);
});

test("web-automation actions promote quiet painted DOM views with passive loading summary to settled: true", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const passiveView = {
    settled: false,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", loading: "interactive" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", text: "Apollo 11" } }]
  } as unknown as ReturnType<NonNullable<ContentActionDependencies["captureView"]>>;

  const result = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-env-quiet", actionType: "web-automation.wait_for_text", parameters: { text: "Apollo 11" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
    dependencies({
      captureView: () => passiveView,
      waitForCondition: async (request) => ({ ok: true, condition: request.condition, actual: "Apollo 11", waitedMs: 0 }),
      captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
      success: (action, startedAt, message, validation) => ({
        commandId: action.commandId,
        actionType: action.actionType,
        status: "succeeded",
        message,
        validation,
        startedAt,
        finishedAt: startedAt + 1
      })
    })
  ));
  assert.equal(result.status, "succeeded");
  assert.equal((result as { view?: { settled?: boolean; context?: { loading?: string } } }).view?.settled, true);
  assert.equal((result as { view?: { context?: { loading?: string } } }).view?.context?.loading, undefined);
});

test("promoteQuietPaintedView promotes quiet interactive DOM views even while document.readyState is loading/interactive, and refuses when aria-busy or spinner is active", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevDoc = scope.document;
  const prevComputedStyle = scope.getComputedStyle;
  const prevCss = scope.CSS;
  let busyAttr: string | undefined;
  const paintedMain = {
    nodeType: 1,
    tagName: "MAIN",
    id: "main",
    textContent: "Apollo 11",
    children: [],
    parentNode: null,
    parentElement: null,
    matches: (selector: string) => selector === "[aria-busy='true']" && busyAttr === "true",
    getAttribute: (name: string) => (name === "aria-busy" ? busyAttr ?? null : null),
    hasAttribute: (name: string) => name === "aria-busy" && busyAttr !== undefined,
    getBoundingClientRect: () => ({ width: 800, height: 600, top: 0, left: 0, bottom: 600, right: 800 }),
    querySelectorAll: () => []
  };
  scope.CSS = { escape: (value: string) => value };
  scope.getComputedStyle = () => ({ display: "block", visibility: "visible", opacity: "1", overflow: "visible", clipPath: "none" });
  scope.document = {
    readyState: "loading",
    querySelectorAll: (selector: string) => {
      if (selector === "*") return [paintedMain];
      return busyAttr === "true" && selector.includes("aria-busy") ? [paintedMain] : [];
    },
    body: {
      children: [paintedMain],
      textContent: "Apollo 11"
    }
  };
  t.after(() => {
    if (prevDoc === undefined) delete scope.document;
    else scope.document = prevDoc;
    if (prevComputedStyle === undefined) delete scope.getComputedStyle;
    else scope.getComputedStyle = prevComputedStyle;
    if (prevCss === undefined) delete scope.CSS;
    else scope.CSS = prevCss;
  });

  const passiveView = {
    settled: false,
    context: { url: "https://en.wikipedia.org/wiki/Apollo_11", loading: "loading" },
    nodes: [{ ref: "0:h1", attributes: { kind: "heading", text: "Apollo 11" } }]
  } as unknown as ReturnType<NonNullable<ContentActionDependencies["captureView"]>>;

  const promotedResult = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-env-live-quiet", actionType: "web-automation.wait_for_text", parameters: { text: "Apollo 11" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
    dependencies({
      captureView: () => passiveView,
      waitForCondition: async (request) => ({ ok: true, condition: request.condition, actual: "Apollo 11", waitedMs: 0 }),
      captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
      success: (action, startedAt, message, validation) => ({
        commandId: action.commandId,
        actionType: action.actionType,
        status: "succeeded",
        message,
        validation,
        startedAt,
        finishedAt: startedAt + 1
      })
    })
  ));
  assert.equal((promotedResult as { view?: { settled?: boolean } }).view?.settled, true);

  busyAttr = "true";
  const busyResult = await settledOnMockClock(t, executeContentAction(
    { commandId: "cmd-env-live-busy", actionType: "web-automation.wait_for_text", parameters: { text: "Apollo 11" }, timeoutMs: 400 } as unknown as BrowserActionCommand,
    dependencies({
      captureView: () => passiveView,
      waitForCondition: async (request) => ({ ok: true, condition: request.condition, actual: "Apollo 11", waitedMs: 0 }),
      captureSnapshot: () => ({}) as ReturnType<ContentActionDependencies["captureSnapshot"]>,
      success: (action, startedAt, message, validation) => ({
        commandId: action.commandId,
        actionType: action.actionType,
        status: "succeeded",
        message,
        validation,
        startedAt,
        finishedAt: startedAt + 1
      })
    })
  ));
  assert.equal((busyResult as { view?: { settled?: boolean } }).view?.settled, false);
});

test("watchActionTransition awaits askPageQuiet for same-document SPA moves and returns settled: false when leaving", async (t) => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevDoc = scope.document;
  const prevWindow = scope.window;
  const prevObserver = scope.MutationObserver;
  let busy = true;
  scope.document = { body: {} };
  scope.MutationObserver = class {
    observe(): void {}
    disconnect(): void {}
  };
  t.after(() => {
    if (prevDoc === undefined) delete scope.document;
    else scope.document = prevDoc;
    if (prevWindow === undefined) delete scope.window;
    else scope.window = prevWindow;
    if (prevObserver === undefined) delete scope.MutationObserver;
    else scope.MutationObserver = prevObserver;
  });

  const navListeners = new Map<string, Set<(event: unknown) => void>>();
  const add = (type: string, cb: (event: unknown) => void) => {
    const set = navListeners.get(type) ?? new Set();
    set.add(cb);
    navListeners.set(type, set);
  };
  const del = (type: string, cb: (event: unknown) => void) => { navListeners.get(type)?.delete(cb); };
  const fakeWindow = {
    location: { href: "https://www.youtube.com/" },
    navigation: {
      addEventListener: add,
      removeEventListener: del
    },
    addEventListener: add,
    removeEventListener: del,
    dispatchEvent: (event: Event): boolean => {
      if (event.type === PAGE_WORK_WATCHED_EVENT) return false;
      if (event.type === PAGE_WORK_BUSY_EVENT) return !busy;
      for (const listener of navListeners.get(event.type) ?? []) listener(event);
      return true;
    },
    requestAnimationFrame: (cb: () => void) => setTimeout(cb, 16)
  } as unknown as Window;
  scope.window = fakeWindow;

  const spaWatch = watchActionTransition(fakeWindow);
  for (const listener of navListeners.get("navigate") ?? []) {
    listener({ destination: { sameDocument: true } });
  }
  (fakeWindow as unknown as { location: { href: string } }).location.href = "https://www.youtube.com/results?search_query=keyboards";
  const settlePromise = spaWatch.settle(
    { commandId: "spa-submit", actionType: "web-automation.type", submit: true, timeoutMs: 3_000 },
    Date.now() - 50
  );
  // Drain page-work after 40ms so askPageQuiet finishes waiting cleanly instead of settling prematurely.
  await new Promise((r) => setTimeout(r, 40));
  busy = false;
  (fakeWindow as unknown as { dispatchEvent(event: Event): boolean }).dispatchEvent(new CustomEvent(PAGE_WORK_DRAINED_EVENT));
  const spaResult = await settlePromise;
  spaWatch.stop();
  assert.deepEqual(spaResult, { settled: true, leaving: false });

  const leaveWatch = watchActionTransition(fakeWindow);
  for (const listener of navListeners.get("navigate") ?? []) {
    listener({ destination: { sameDocument: false } });
  }
  const leaveResult = await leaveWatch.settle(
    { commandId: "cross-doc", actionType: "web-automation.click", timeoutMs: 3_000 },
    Date.now()
  );
  leaveWatch.stop();
  assert.deepEqual(leaveResult, { settled: false, leaving: true });

  // Non-navigating click opening a lazy modal keeps page-work busy across animation frames:
  // watchActionTransition must wait via askPageQuiet rather than settling immediately after 2 frames.
  busy = true;
  const modalWatch = watchActionTransition(fakeWindow);
  const modalPromise = modalWatch.settle(
    { commandId: "github-modal", actionType: "web-automation.click", timeoutMs: 3_000 },
    Date.now() - 20
  );
  let settledEarly = false;
  void modalPromise.then(() => { settledEarly = true; });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(settledEarly, false, "must stay unsettled while page work is busy opening modal");
  busy = false;
  (fakeWindow as unknown as { dispatchEvent(event: Event): boolean }).dispatchEvent(new CustomEvent(PAGE_WORK_DRAINED_EVENT));
  const modalResult = await modalPromise;
  modalWatch.stop();
  assert.deepEqual(modalResult, { settled: true, leaving: false });
});
