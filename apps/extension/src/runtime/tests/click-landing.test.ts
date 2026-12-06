// T1 coverage of click-landing.ts: a replayed click that takes its own tab to a
// page the server refused fails as `navigation_unexpected`, and nothing else
// about a click changes.
//
// The browser is stubbed at the three `webNavigation` events and at
// `scripting.executeScript`, whose injected function really runs here, against
// a stubbed navigation timing entry. What this cannot prove is that Chromium
// fires those events and keeps `responseStatus` for these landings; a scratch
// probe of the built extension saw both (reports/w19-e4.md), and the Lab's W10
// `broken-link` and W27 `blocked-url` runs are the end-to-end proof.

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { parseAutomationStudioFailureRecord } from "fluxiq/automation";
import type { BrowserActionCommand, BrowserActionResult } from "../../shared/protocol";
import { sendClickCheckingLanding as sendWithAccess } from "../click-landing";
import type { LandedTabAccess } from "../landed-check-wait";
import { ACT_MARK_MESSAGE } from "../../shared/act-mark-message";
import { watchActMark, type ActMarkWatch } from "../act-mark";
import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { runBrowserActionCommand } from "../action-runner";
import { forgetAutomationTab } from "../automation-tab";
import { FRAME_REPLY, installChromeStub } from "./runner-chrome-stub";

/** Every page these rows land on answers that it is no robot check; the rows about checks name their own access. */
const NO_CHECK: LandedTabAccess = {
  send: <T>() => Promise.resolve({ challenge: null } as T),
  settle: () => Promise.resolve()
};

function sendClickCheckingLanding(
  action: BrowserActionCommand,
  tabId: number,
  send: () => Promise<BrowserActionResult>,
  access: LandedTabAccess = NO_CHECK
): Promise<BrowserActionResult> {
  return sendWithAccess(action, tabId, send, access);
}

const TAB_ID = 41;
const ORIGIN = "http://127.0.0.1:4000";
const EXPECTED = "the page the click leads to loads";
/** `NAVIGATION_START_GRACE_MS` in the module. */
const START_GRACE_MS = 300;
const CHANNEL_CLOSED_ERROR =
  "A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received";

const CLICK: BrowserActionCommand = { commandId: "c-click", actionType: "web.dom.click", selector: "#go", tabId: TAB_ID };

const REPLY: BrowserActionResult = {
  commandId: "c-click",
  actionType: "web.dom.click",
  status: "succeeded",
  message: "Element clicked.",
  validation: { status: "passed", expected: "the click lands on the target", actual: "it did" },
  url: `${ORIGIN}/scenarios/navigation/start`,
  startedAt: 100,
  finishedAt: 120
};

type NavigationEventName = "onBeforeNavigate" | "onCommitted" | "onErrorOccurred";
type Listener = (details: Record<string, unknown>) => void;

type Browser = {
  /** Fires a navigation event at whatever listens; tab 41's top frame unless the details say otherwise. */
  fire(event: NavigationEventName, details: Record<string, unknown>): void;
  /** How many navigation listeners are attached now. */
  listening(): number;
  /** Every injection's target, in order. */
  injections: Array<Record<string, unknown>>;
};

/**
 * `statuses` is what each document was served with, keyed by `documentId`, or
 * `top` for an injection addressed to the top frame by id. An `Error` is an
 * injection the browser refuses; `undefined` is a document that keeps no status.
 */
function installBrowser(t: TestContext, statuses: Record<string, number | Error | undefined> = {}): Browser {
  const listeners: Record<NavigationEventName, Set<Listener>> = {
    onBeforeNavigate: new Set(),
    onCommitted: new Set(),
    onErrorOccurred: new Set()
  };
  const injections: Array<Record<string, unknown>> = [];
  let served: number | undefined;
  const entries = (type: string) => (type === "navigation" && served !== undefined ? [{ responseStatus: served }] : []);
  t.mock.method(performance, "getEntriesByType", entries as unknown as typeof performance.getEntriesByType);
  const event = (name: NavigationEventName) => ({
    addListener: (listener: Listener) => void listeners[name].add(listener),
    removeListener: (listener: Listener) => void listeners[name].delete(listener)
  });
  (globalThis as { chrome?: unknown }).chrome = {
    webNavigation: { onBeforeNavigate: event("onBeforeNavigate"), onCommitted: event("onCommitted"), onErrorOccurred: event("onErrorOccurred") },
    // The tab gate reads the tab before it injects (`../../background/tab-gate/`).
    tabs: { get: (tabId: number) => Promise.resolve({ id: tabId, url: "https://shop.test/" }) },
    scripting: {
      executeScript: (details: { target: Record<string, unknown> & { documentIds?: string[] }; func: () => unknown }) => {
        injections.push(details.target);
        const answer = statuses[details.target.documentIds?.[0] ?? "top"];
        if (answer instanceof Error) return Promise.reject(answer);
        served = answer;
        try {
          return Promise.resolve([{ frameId: 0, result: details.func() }]);
        } finally {
          served = undefined;
        }
      }
    }
  };
  t.after(() => {
    delete (globalThis as { chrome?: unknown }).chrome;
  });
  return {
    fire: (name, details) => {
      for (const listener of [...listeners[name]]) listener({ tabId: TAB_ID, frameId: 0, ...details });
    },
    listening: () => listeners.onBeforeNavigate.size + listeners.onCommitted.size + listeners.onErrorOccurred.size,
    injections
  };
}

/** A navigation that starts and commits at once, in the top frame of tab 41 unless `where` says otherwise. */
function land(browser: Browser, url: string, documentId: string | undefined, where: Record<string, unknown> = {}): void {
  browser.fire("onBeforeNavigate", { url, ...where });
  browser.fire("onCommitted", { url, ...(documentId !== undefined ? { documentId } : {}), ...where });
}

const later = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

test("a click redirected to a page served 404 fails as navigation_unexpected, naming the status and the path without its query", async (t) => {
  const browser = installBrowser(t, { "doc-retired": 404 });
  let listeningDuringSend = 0;
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    listeningDuringSend = browser.listening();
    browser.fire("onBeforeNavigate", { url: `${ORIGIN}/scenarios/navigation/second` });
    browser.fire("onCommitted", { url: `${ORIGIN}/scenarios/navigation/link-retired?token=s3cret#notice`, documentId: "doc-retired" });
    return REPLY;
  });
  const actual = "the server answered HTTP 404 for /scenarios/navigation/link-retired";
  assert.equal(result.status, "failed");
  assert.equal(result.message, "The click landed on /scenarios/navigation/link-retired, which the server answered with HTTP 404.");
  assert.deepEqual(result.validation, { status: "failed", expected: EXPECTED, actual });
  assert.deepEqual(result.failure, {
    category: "navigation_unexpected",
    code: "web.navigation.unexpected",
    retryable: false,
    stage: "confirmation",
    expected: EXPECTED,
    actual
  });
  assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure);
  // What the frame said about the click itself is kept; only the verdict changes.
  assert.equal(result.commandId, REPLY.commandId);
  assert.equal(result.url, REPLY.url);
  assert.equal(result.startedAt, REPLY.startedAt);
  // Read from the document that commit named, and never the query or fragment.
  assert.deepEqual(browser.injections, [{ tabId: TAB_ID, documentIds: ["doc-retired"] }]);
  assert.doesNotMatch(JSON.stringify(result), /s3cret|#notice/);
  // Listening began before the send, and ended with the call.
  assert.equal(listeningDuringSend, 3);
  assert.equal(browser.listening(), 0);
});

test("a button whose navigation starts after its reply, to a page served 403, fails the same way", async (t) => {
  const browser = installBrowser(t, { "doc-blocked": 403 });
  const url = `${ORIGIN}/scenarios/failure-surfaces/blocked?to=%2Faccount`;
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    void later(20)
      .then(() => browser.fire("onBeforeNavigate", { url }))
      .then(() => later(40))
      .then(() => browser.fire("onCommitted", { url, documentId: "doc-blocked" }));
    return REPLY;
  });
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.navigation.unexpected");
  assert.equal(result.failure?.actual, "the server answered HTTP 403 for /scenarios/failure-surfaces/blocked");
});

test("a click that lands on a page served 200 is returned as it was", async (t) => {
  const browser = installBrowser(t, { "doc-second": 200 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/scenarios/navigation/second`, "doc-second");
    return REPLY;
  });
  assert.equal(result, REPLY);
  assert.equal(browser.injections.length, 1);
});

for (const [where, details] of [["another tab", { tabId: 99 }], ["a child frame", { frameId: 7 }]] as const) {
  test(`a navigation in ${where}, even to a page served 404, is not the click's landing`, async (t) => {
    const browser = installBrowser(t, { "doc-elsewhere": 404 });
    const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
      land(browser, `${ORIGIN}/missing`, "doc-elsewhere", details);
      return REPLY;
    });
    assert.equal(result, REPLY);
    assert.deepEqual(browser.injections, []);
  });
}

test("a click that commits nothing is returned as it was once the start grace has passed", async (t) => {
  const browser = installBrowser(t);
  const sentAt = Date.now();
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => REPLY);
  const waited = Date.now() - sentAt;
  t.diagnostic(`a click that commits nothing waited ${waited} ms`);
  assert.equal(result, REPLY);
  // Bounded by the grace, not by the 10 s a started navigation is given.
  assert.ok(waited >= START_GRACE_MS - 5 && waited < 1_500, `waited ${waited} ms`);
  assert.deepEqual(browser.injections, []);
  assert.equal(browser.listening(), 0);
});

// Task speed S10: the page's own document watched the press until its reply
// (`content/action-runtime/navigation-watch.ts`), so a reply that says no
// navigation began needs no grace for one to start.
test("a click whose own document saw no navigation begin is returned at once, without the start grace", async (t) => {
  const browser = installBrowser(t);
  const quiet: BrowserActionResult = { ...REPLY, navigation: { began: false } };
  const sentAt = Date.now();
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => quiet);
  const waited = Date.now() - sentAt;
  t.diagnostic(`a click whose page saw no navigation waited ${waited} ms`);
  assert.equal(result, quiet);
  assert.ok(waited < START_GRACE_MS / 2, `waited ${waited} ms`);
  assert.deepEqual(browser.injections, []);
  assert.equal(browser.listening(), 0);
});

test("a click whose page called window.open waits for its tab within the grace, though no navigation began", async (t) => {
  installBrowser(t);
  const created = new Set<(details: { sourceTabId: number; tabId: number }) => void>();
  (globalThis as { chrome: { webNavigation: Record<string, unknown> } }).chrome.webNavigation.onCreatedNavigationTarget = {
    addListener: (listener: (details: { sourceTabId: number; tabId: number }) => void) => void created.add(listener),
    removeListener: (listener: (details: { sourceTabId: number; tabId: number }) => void) => void created.delete(listener)
  };
  const sentAt = Date.now();
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => ({ ...REPLY, navigation: { began: false, opened: true } }));
  const waited = Date.now() - sentAt;
  assert.equal(result.status, "succeeded");
  assert.ok(waited >= START_GRACE_MS - 5, `waited ${waited} ms for a tab that never came`);
  assert.equal(created.size, 0, "the listener goes with the call");
});

test("a click whose own document saw a navigation begin is judged by its landing as before", async (t) => {
  const browser = installBrowser(t, { "doc-blocked": 403 });
  const url = `${ORIGIN}/scenarios/failure-surfaces/blocked?to=%2Faccount`;
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    void later(20)
      .then(() => browser.fire("onBeforeNavigate", { url }))
      .then(() => later(40))
      .then(() => browser.fire("onCommitted", { url, documentId: "doc-blocked" }));
    return { ...REPLY, navigation: { began: true } };
  });
  assert.equal(result.failure?.code, "web.navigation.unexpected");
});

test("a navigation the browser reported before the reply is judged, whatever the page said", async (t) => {
  const browser = installBrowser(t, { "doc-blocked": 403 });
  const url = `${ORIGIN}/scenarios/failure-surfaces/blocked`;
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    browser.fire("onBeforeNavigate", { url });
    void later(40).then(() => browser.fire("onCommitted", { url, documentId: "doc-blocked" }));
    return { ...REPLY, navigation: { began: false } };
  });
  assert.equal(result.failure?.code, "web.navigation.unexpected");
});

test("a navigation that ends without a commit, as a download does, is returned as it was without waiting it out", async (t) => {
  const browser = installBrowser(t, { top: 404 });
  const sentAt = Date.now();
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    browser.fire("onBeforeNavigate", { url: `${ORIGIN}/export.csv` });
    browser.fire("onErrorOccurred", { url: `${ORIGIN}/export.csv`, error: "net::ERR_ABORTED" });
    return REPLY;
  });
  assert.equal(result, REPLY);
  assert.deepEqual(browser.injections, []);
  assert.ok(Date.now() - sentAt < 1_500);
});

test("a navigation the page replaces before it commits is judged by the one that does commit", async (t) => {
  const browser = installBrowser(t, { "doc-replacement": 403 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    browser.fire("onBeforeNavigate", { url: `${ORIGIN}/first` });
    browser.fire("onBeforeNavigate", { url: `${ORIGIN}/blocked` });
    browser.fire("onErrorOccurred", { url: `${ORIGIN}/first`, error: "net::ERR_ABORTED" });
    void later(30).then(() => browser.fire("onCommitted", { url: `${ORIGIN}/blocked`, documentId: "doc-replacement" }));
    return REPLY;
  });
  assert.equal(result.failure?.actual, "the server answered HTTP 403 for /blocked");
});

for (const [why, answer] of [["the document has gone", new Error("No document with id doc-landed.")], ["the browser keeps no status", undefined]] as const) {
  test(`a landing whose status cannot be read, because ${why}, leaves the click as it was`, async (t) => {
    const browser = installBrowser(t, { "doc-landed": answer });
    const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
      land(browser, `${ORIGIN}/somewhere`, "doc-landed");
      return REPLY;
    });
    assert.equal(result, REPLY);
    assert.equal(browser.injections.length, 1);
  });
}

test("a commit that names no document is read from the top frame", async (t) => {
  const browser = installBrowser(t, { top: 404 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/gone`, undefined);
    return REPLY;
  });
  assert.deepEqual(browser.injections, [{ tabId: TAB_ID, frameIds: [0] }]);
  assert.equal(result.failure?.code, "web.navigation.unexpected");
});

test("a failed click is never judged by where its tab went", async (t) => {
  const browser = installBrowser(t, { "doc-blocked": 403 });
  const failed: BrowserActionResult = { ...REPLY, status: "failed", validation: { status: "failed", expected: "#go", actual: "nothing matched" } };
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/blocked`, "doc-blocked");
    return failed;
  });
  assert.equal(result, failed);
  assert.deepEqual(browser.injections, []);
  assert.equal(browser.listening(), 0);
});

for (const [label, extra] of [["web.dom.type", { actionType: "web.dom.type", text: "towels" }], ["web.dom.keypress", { actionType: "web.dom.keypress", key: "Tab" }], ["web.dom.assert", { actionType: "web.dom.assert" }]] as const) {
  test(`a ${label} that sends nothing is sent without watching where its tab goes`, async (t) => {
    const browser = installBrowser(t, { "doc-landed": 404 });
    const reply: BrowserActionResult = { ...REPLY, actionType: extra.actionType };
    let listeningDuringSend = -1;
    const result = await sendClickCheckingLanding({ ...CLICK, ...extra }, TAB_ID, async () => {
      listeningDuringSend = browser.listening();
      land(browser, `${ORIGIN}/gone`, "doc-landed");
      return reply;
    });
    assert.equal(listeningDuringSend, 0);
    assert.equal(result, reply);
    assert.deepEqual(browser.injections, []);
  });
}

// Cause 1 (c): the same lost reply onto a page served 403 stays `navigation_unexpected`.
test("a click whose reply is lost to its own navigation still fails when the tab landed on a refused page", async (t) => {
  t.mock.method(Date, "now", () => 5_000);
  const browser = installBrowser(t, { "doc-blocked": 403 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/scenarios/failure-surfaces/blocked?to=x`, "doc-blocked");
    throw new Error(CHANNEL_CLOSED_ERROR);
  });
  const actual = "the server answered HTTP 403 for /scenarios/failure-surfaces/blocked";
  assert.deepEqual(result, {
    commandId: "c-click",
    actionType: "web.dom.click",
    status: "failed",
    validation: { status: "failed", expected: EXPECTED, actual },
    message: "The click landed on /scenarios/failure-surfaces/blocked, which the server answered with HTTP 403.",
    failure: { category: "navigation_unexpected", code: "web.navigation.unexpected", retryable: false, stage: "confirmation", expected: EXPECTED, actual },
    startedAt: 5_000,
    finishedAt: 5_000
  });
  assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure);
});

// Audit A2, cause 1: a click that navigates its own page -- bigbox's "Set as my
// store" saves and reloads, a search submits -- loses its reply to the unload.
// Where the tab landed says whether the click worked.

test("a click whose reply is lost to its own navigation onto a page served 200 succeeded, saying it navigated before answering", async (t) => {
  t.mock.method(Date, "now", () => 5_000);
  const browser = installBrowser(t, { "doc-reloaded": 200 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/?store=millbrook&token=s3cret`, "doc-reloaded");
    throw new Error(CHANNEL_CLOSED_ERROR);
  });
  assert.deepEqual(result, {
    commandId: "c-click",
    actionType: "web.dom.click",
    status: "succeeded",
    validation: { status: "passed", expected: EXPECTED, actual: "the click navigated its page before it could answer, and the page it landed on loaded" },
    message: "The click navigated its page before it could answer.",
    startedAt: 5_000,
    finishedAt: 5_000
  });
  assert.doesNotMatch(JSON.stringify(result), /s3cret/u);
  assert.equal(browser.listening(), 0);
});

test("a click whose reply is lost to its own navigation onto a check that clears by itself succeeded, and says the check was waited out", async (t) => {
  const browser = installBrowser(t, { "doc-check": 200 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/search?q=towels`, "doc-check");
    throw new Error(CHANNEL_CLOSED_ERROR);
  }, landedPage([SELF_CLEARING_CHECK, { challenge: null }]));
  assert.equal(result.status, "succeeded");
  assert.equal(result.failure, undefined);
  const validation = result.validation;
  assert.match(
    validation.status === "passed" ? validation.actual : "",
    /^the click navigated its page before it could answer, and the page it landed on loaded; the page it landed on was a robot check that cleared by itself after \d+ ms, untouched$/u
  );
  assert.equal(typeof result.checkWait?.waitedMs, "number", "the wait is said as a fact too");
});

test("a click whose reply is lost with no navigation started within the start grace rethrows the refusal unchanged", async (t) => {
  const browser = installBrowser(t);
  const refusal = new Error(CHANNEL_CLOSED_ERROR);
  const sentAt = Date.now();
  await assert.rejects(sendClickCheckingLanding(CLICK, TAB_ID, async () => { throw refusal; }), (error: unknown) => error === refusal);
  assert.ok(Date.now() - sentAt >= START_GRACE_MS - 5, "the start grace was given");
  assert.deepEqual(browser.injections, []);
  assert.equal(browser.listening(), 0);
});

test("a click whose navigation ends without a commit, after its reply is lost, rethrows the refusal unchanged", async (t) => {
  const browser = installBrowser(t);
  const refusal = new Error(CHANNEL_CLOSED_ERROR);
  await assert.rejects(
    sendClickCheckingLanding(CLICK, TAB_ID, async () => {
      browser.fire("onBeforeNavigate", { url: `${ORIGIN}/export.csv` });
      browser.fire("onErrorOccurred", { url: `${ORIGIN}/export.csv`, error: "net::ERR_ABORTED" });
      throw refusal;
    }),
    (error: unknown) => error === refusal
  );
});

test("a click refused before delivery rethrows, even when a navigation then commits a page served 200", async (t) => {
  const browser = installBrowser(t, { "doc-fine": 200 });
  const refusal = new Error("Could not establish connection. Receiving end does not exist.");
  await assert.rejects(
    sendClickCheckingLanding(CLICK, TAB_ID, async () => {
      land(browser, `${ORIGIN}/fine`, "doc-fine");
      throw refusal;
    }),
    (error: unknown) => error === refusal
  );
  assert.equal(browser.listening(), 0);
});

test("a click refused for another reason rethrows, even when its tab then landed on a page served 200", async (t) => {
  const browser = installBrowser(t, { "doc-fine": 200 });
  const refusal = new Error("Cannot access contents of the page.");
  await assert.rejects(
    sendClickCheckingLanding(CLICK, TAB_ID, async () => {
      land(browser, `${ORIGIN}/fine`, "doc-fine");
      throw refusal;
    }),
    (error: unknown) => error === refusal
  );
  assert.equal(browser.listening(), 0);
});

// A click whose navigation commits onto a robot check. A filter, pager or facet
// click on a store that has decided the session is automated lands on its
// check, served 200 at the address the click asked for, and until 2026-09-30
// that was a successful click. The landed page's top frame is asked, as a
// navigation's is (`landed-challenge.ts`).

/** A landed page that answers `answers` in turn, its last one for ever after, and counts what it was asked. */
function landedPage(answers: unknown[]): LandedTabAccess & { asked: number } {
  const access = {
    asked: 0,
    send: <T>() => {
      access.asked += 1;
      const answer = answers[0];
      if (answers.length > 1) answers.shift();
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer as T);
    },
    settle: () => Promise.resolve()
  };
  return access;
}

const PERSON_ONLY_CHECK = { challenge: "captcha", robotCheck: "person_only" };
const SELF_CLEARING_CHECK = { challenge: "captcha", robotCheck: "self_clearing" };

test("a click that lands on a robot check only a person can answer fails as needing a person, saying the click was made", async (t) => {
  const browser = installBrowser(t, { "doc-check": 200 });
  const page = landedPage([PERSON_ONLY_CHECK]);
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/scenarios/crossborder/search?q=towels&token=s3cret`, "doc-check");
    return REPLY;
  }, page);
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.intervention.required");
  assert.equal(result.failure?.retryable, false);
  assert.match(result.failure?.actual ?? "", /^captcha: the click was made, and the page it landed on \(\/scenarios\/crossborder\/search\) is a robot check, which only a person can answer$/u);
  assert.match(result.message ?? "", /^The click was made and landed on a robot check/u);
  assert.doesNotMatch(JSON.stringify(result), /s3cret/u, "the landed address's query is never quoted");
  assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure);
  assert.equal(result.commandId, REPLY.commandId, "what the frame said about the click itself is kept");
  assert.deepEqual(browser.injections, [], "a check decides the landing before the status is read");
  assert.equal(result.checkWait, undefined, "a check only a person can answer is no cleared wait");
});

test("a robot check served 403 is still the person's to answer, not a refused page", async (t) => {
  const browser = installBrowser(t, { "doc-check": 403 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/cdn-cgi/challenge`, "doc-check");
    return REPLY;
  }, landedPage([PERSON_ONLY_CHECK]));
  assert.equal(result.failure?.code, "web.intervention.required");
});

test("a click that lands on a check which clears by itself waits it out untouched, and the click stands and says so", async (t) => {
  const browser = installBrowser(t, { "doc-check": 200 });
  const page = landedPage([SELF_CLEARING_CHECK, { challenge: null }]);
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/scenarios/auction/sch/i.html?_pgn=4`, "doc-check");
    return REPLY;
  }, page);
  assert.equal(result.status, "succeeded");
  assert.equal(result.failure, undefined);
  const validation = result.validation;
  assert.match(validation.status === "passed" ? validation.actual : "", /^it did; the page it landed on was a robot check that cleared by itself after \d+ ms, untouched$/u);
  // The same wait as a fact: the number the prose quotes, and nothing beside it.
  const waitedMs = result.checkWait?.waitedMs;
  assert.deepEqual(Object.keys(result.checkWait ?? {}), ["waitedMs"]);
  assert.match(validation.status === "passed" ? validation.actual : "", new RegExp(`after ${waitedMs} ms, untouched$`, "u"));
  assert.equal(REPLY.checkWait, undefined, "the frame's own reply is not written on");
  assert.equal(page.asked, 3, "asked at the landing, again after half a second, and once more when the tab settled");
});

// Run 39 (t193): a bigbox search typed with `submit` landed on the store's self-clearing check and stood as a plain success.
for (const extra of [{ actionType: "web.dom.type", text: "paper towels", submit: true }, { actionType: "web.dom.keypress", key: "Enter" }] as const) {
  test(`a ${extra.actionType} that sends its form lands as a click does: a check that clears by itself is waited out, and said`, async (t) => {
    const browser = installBrowser(t, { "doc-check": 200 });
    const page = landedPage([SELF_CLEARING_CHECK, { challenge: null }]);
    const result = await sendClickCheckingLanding({ ...CLICK, ...extra }, TAB_ID, async () => {
      land(browser, `${ORIGIN}/scenarios/bigbox-retail/search?q=paper+towels`, "doc-check");
      return { ...REPLY, actionType: extra.actionType };
    }, page);
    assert.equal(result.status, "succeeded");
    assert.match(result.validation.status === "passed" ? result.validation.actual : "", /the page it landed on was a robot check that cleared by itself after \d+ ms, untouched$/u);
    assert.equal(typeof result.checkWait?.waitedMs, "number");
  });
}

test("a click whose reply is lost to its own navigation onto a robot check fails as needing a person", async (t) => {
  const browser = installBrowser(t, { "doc-check": 200 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/search`, "doc-check");
    throw new Error(CHANNEL_CLOSED_ERROR);
  }, landedPage([PERSON_ONLY_CHECK]));
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.intervention.required");
});

test("a landed document not yet listening is asked again, and one that then says it is no check leaves the click as it was", async (t) => {
  const browser = installBrowser(t, { "doc-second": 200 });
  const page = landedPage([new Error("Could not establish connection. Receiving end does not exist."), { challenge: null }]);
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/second`, "doc-second");
    return REPLY;
  }, page);
  assert.equal(result, REPLY);
  assert.equal(page.asked, 2);
});

test("a click that navigates nowhere never asks the page about a check", async (t) => {
  installBrowser(t);
  const page = landedPage([PERSON_ONLY_CHECK]);
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => REPLY, page);
  assert.equal(result, REPLY);
  assert.equal(page.asked, 0);
});

for (const lostReply of [false, true]) test(`a cleared check survives a refused HTTP landing (lost reply: ${lostReply})`, async (t) => {
  const browser = installBrowser(t, { "doc-check": 403 });
  const result = await sendClickCheckingLanding(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/refused`, "doc-check");
    if (lostReply) throw new Error(CHANNEL_CLOSED_ERROR);
    return REPLY;
  }, landedPage([SELF_CLEARING_CHECK, { challenge: null }]));
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.navigation.unexpected");
  assert.equal(typeof result.checkWait?.waitedMs, "number");
});

// t968: a press whose reply is lost to its page unloading counts as made only if
// the page marked an act before it went (`../act-mark/`). In
// `run-mwohvt8n-a57cad8a` auction-marketplace's "Checking your browser" page let
// the visitor on by itself while a click still looked for its target, and the
// click was reported as one that navigated.

/** A message channel the act mark arrives on, and the watch on it for one command. */
function markChannel(token: string): { mark: ActMarkWatch; post(): void } {
  const listeners = new Set<(message: unknown, sender: chrome.runtime.MessageSender) => boolean | void>();
  const mark = watchActMark(TAB_ID, 0, { addListener: (listener) => void listeners.add(listener), removeListener: (listener) => void listeners.delete(listener) }, token)!;
  return { mark, post: () => { for (const listener of [...listeners]) listener({ type: ACT_MARK_MESSAGE, token }, { tab: { id: TAB_ID } as chrome.tabs.Tab, frameId: 0 }); } };
}

test("a click whose page went by itself before the press was marked fails web.page.changed, unacted and retryable", async (t) => {
  t.mock.method(Date, "now", () => 5_000);
  const browser = installBrowser(t, { "doc-results": 200 });
  const { mark } = markChannel("token-1");
  const result = await sendWithAccess(CLICK, TAB_ID, async () => {
    // The check page's own timer takes the tab on; the content script never pressed.
    land(browser, `${ORIGIN}/sch/i.html?_nkw=hood`, "doc-results");
    throw new Error(CHANNEL_CLOSED_ERROR);
  }, NO_CHECK, undefined, 0, mark);
  mark.stop();
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.page.changed");
  assert.equal(result.failure?.retryable, true);
  assert.equal(result.failure?.effect, "unacted");
  assert.deepEqual(result.validation, { status: "failed", expected: EXPECTED, actual: "the page navigated by itself before the click was made, so the click was not made" });
  assert.deepEqual(parseAutomationStudioFailureRecord(result.failure), result.failure);
});

test("a click whose page marked the press before it went still stands as one that navigated", async (t) => {
  t.mock.method(Date, "now", () => 5_000);
  const browser = installBrowser(t, { "doc-listing": 200 });
  const { mark, post } = markChannel("token-2");
  const result = await sendWithAccess(CLICK, TAB_ID, async () => {
    post();
    land(browser, `${ORIGIN}/itm/176623309961`, "doc-listing");
    throw new Error(CHANNEL_CLOSED_ERROR);
  }, NO_CHECK, undefined, 0, mark);
  mark.stop();
  assert.equal(result.status, "succeeded");
  assert.equal(result.message, "The click navigated its page before it could answer.");
});

test("a page that went by itself to a check only a person can answer hands it to the person, unacted", async (t) => {
  t.mock.method(Date, "now", () => 5_000);
  const browser = installBrowser(t, { "doc-check": 200 });
  const personCheck: LandedTabAccess = { send: <T>() => Promise.resolve({ challenge: "captcha", robotCheck: "person_only" } as T), settle: () => Promise.resolve() };
  const { mark } = markChannel("token-3");
  const result = await sendWithAccess(CLICK, TAB_ID, async () => {
    land(browser, `${ORIGIN}/challenge`, "doc-check");
    throw new Error(CHANNEL_CLOSED_ERROR);
  }, personCheck, undefined, 0, mark);
  mark.stop();
  assert.equal(result.status, "failed");
  assert.equal(result.failure?.code, "web.intervention.required");
  assert.equal(result.failure?.effect, "unacted");
  assert.equal(result.validation.status, "failed");
  assert.match(result.validation.status === "failed" ? result.validation.actual : "", /went to a robot check by itself before the click was made/u);
});

test("web-automation.click and web-automation.type(submit:true) settle and strip stale pre-navigation views on commit and failed check landings", async (t) => {
  const preNavView = { settled: false, context: { url: ORIGIN }, nodes: [] };
  const browser = installBrowser(t, { "doc-search": 200, "doc-captcha": 200 });
  let settled = 0;
  const searchAccess: LandedTabAccess = {
    send: <T>() => Promise.resolve({ challenge: null } as T),
    settle: async () => { settled += 1; }
  };

  const envClick: BrowserActionCommand = {
    commandId: "env-click-search",
    actionType: "web-automation.click",
    target: { ref: "0:btn" },
    parameters: { target: "0:btn" },
    tabId: TAB_ID
  };
  const clickLanded = await sendWithAccess(envClick, TAB_ID, async () => {
    void later(40).then(() => land(browser, `${ORIGIN}/search?q=requests`, "doc-search"));
    return { ...REPLY, actionType: "web-automation.click", navigation: { began: true }, view: preNavView };
  }, searchAccess);
  assert.equal(clickLanded.status, "succeeded");
  assert.equal(settled, 1);
  assert.equal(clickLanded.view, undefined);

  const envTypeSubmit: BrowserActionCommand = {
    commandId: "env-type-submit",
    actionType: "web-automation.type",
    target: { ref: "0:box" },
    parameters: { target: "0:box", text: "keyboard", submit: true },
    tabId: TAB_ID
  };
  const typeCaptcha = await sendWithAccess(envTypeSubmit, TAB_ID, async () => {
    void later(40).then(() => land(browser, `${ORIGIN}/challenge`, "doc-captcha"));
    return { ...REPLY, actionType: "web-automation.type", navigation: { began: true }, view: preNavView };
  }, {
    send: <T>() => Promise.resolve({ challenge: "captcha", robotCheck: "person_only" } as T),
    settle: async () => { settled += 1; }
  });
  assert.equal(typeCaptcha.status, "failed");
  assert.equal(typeCaptcha.failure?.code, "web.intervention.required");
  assert.equal(typeCaptcha.view, undefined);
});

test("web-automation.type(submit:true) watches onHistoryStateUpdated for SPA transitions, settles, and strips stale pre-SPA views", async (t) => {
  installBrowser(t);
  const historyListeners = new Set<(details: Record<string, unknown>) => void>();
  const webNavigation = (globalThis as { chrome: { webNavigation: Record<string, unknown> } }).chrome.webNavigation;
  webNavigation.onHistoryStateUpdated = {
    addListener: (listener: (details: Record<string, unknown>) => void) => void historyListeners.add(listener),
    removeListener: (listener: (details: Record<string, unknown>) => void) => void historyListeners.delete(listener)
  };
  let settled = 0;
  const spaReply: BrowserActionResult = {
    ...REPLY,
    actionType: "web-automation.type",
    view: { settled: false, context: { url: ORIGIN }, nodes: [] }
  };
  const typeSubmit: BrowserActionCommand = {
    commandId: "env-yt-submit",
    actionType: "web-automation.type",
    target: { ref: "0:search" },
    parameters: { target: "0:search", text: "mechanical keyboard", submit: true },
    tabId: TAB_ID
  };
  const result = await sendWithAccess(typeSubmit, TAB_ID, async () => {
    void later(30).then(() => {
      for (const listener of [...historyListeners]) {
        listener({ tabId: TAB_ID, frameId: 0, url: `${ORIGIN}/results?search_query=mechanical+keyboard`, documentId: "doc-spa" });
      }
    });
    return spaReply;
  }, {
    send: <T>() => Promise.resolve({ challenge: null } as T),
    settle: async () => { settled += 1; }
  });
  assert.equal(result.status, "succeeded");
  assert.equal(settled, 1);
  assert.equal(result.view, undefined);
  assert.equal(historyListeners.size, 0);
});

test("web-automation.click never leaves settled: true when navigation began without committing", async (t) => {
  installBrowser(t);
  const envClick: BrowserActionCommand = {
    commandId: "env-click-uncommitted",
    actionType: "web-automation.click",
    target: { ref: "0:more" },
    parameters: { target: "0:more" },
    tabId: TAB_ID
  };
  const result = await sendClickCheckingLanding(envClick, TAB_ID, async () => ({
    ...REPLY,
    actionType: "web-automation.click",
    navigation: { began: true },
    view: { settled: true, context: { url: ORIGIN }, nodes: [] }
  }));
  assert.equal(result.status, "succeeded");
  assert.equal(result.view?.settled, false);
});

test("runBrowserActionCommand replaces stale pre-navigation views on 200 and failed CAPTCHA landings", async () => {
  const preNav = { settled: false, context: { url: "https://pypi.org/" }, nodes: [] };
  const resultsView = { settled: true, context: { url: "https://pypi.org/search/?q=requests" }, nodes: [{ ref: "0:r", attributes: { text: "requests" } }] };
  const captchaView = { settled: true, context: { url: "https://pypi.org/challenge" }, nodes: [{ ref: "0:c", attributes: { text: "Client Challenge" } }] };

  installChromeStub([0], [], [], [], { status: 200, url: "https://pypi.org/search/?q=requests" }, [{ challenge: null }], { ...FRAME_REPLY, actionType: "web-automation.type", navigation: { began: true }, view: preNav });
  try {
    const run = await runBrowserActionCommand({
      action: { commandId: "e-type", actionType: "web-automation.type", target: { ref: "0:q" }, parameters: { target: "0:q", text: "requests", submit: true }, tabId: TAB_ID },
      attachTabForRecording: async () => undefined,
      captureEnvironmentView: async () => resultsView
    });
    assert.equal(run.result.status, "succeeded");
    assert.deepEqual(run.result.view, resultsView);
  } finally {
    forgetAutomationTab();
    delete (globalThis as { chrome?: unknown }).chrome;
  }

  installChromeStub([0], [], [], [], { status: 200, url: "https://pypi.org/search/?q=requests" }, [{ challenge: "captcha", robotCheck: "person_only" }], { ...FRAME_REPLY, actionType: "web-automation.click", navigation: { began: true }, view: preNav });
  try {
    const run = await runBrowserActionCommand({
      action: { commandId: "e-cap", actionType: "web-automation.click", target: { ref: "0:s" }, parameters: { target: "0:s" }, tabId: TAB_ID },
      attachTabForRecording: async () => undefined,
      captureEnvironmentView: async () => captchaView
    });
    assert.equal(run.result.status, "failed");
    assert.equal(run.result.failure?.code, WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED);
    assert.deepEqual(run.result.view, captchaView);
  } finally {
    forgetAutomationTab();
    delete (globalThis as { chrome?: unknown }).chrome;
  }
});
