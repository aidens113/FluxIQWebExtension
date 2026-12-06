// Contract coverage for Requirement 2 (closed refusal codes + effect: "unacted" /
// "ambiguous" + checkWait + wait-words / notice), Requirement 3 (person_needed),
// Requirement 4 (checkWait + environment views), and Requirement 6 (recorder
// emitting EnvironmentNode via describeElementAsNodeIfSupported).

import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { WEB_AUTOMATION_FAILURE_CODES } from "@fluxiq-web-extension/domain/client";
import { el, installStubDocument, stubDocument, type StubElement } from "../../tests/stub-dom";
import type { BrowserActionCommand, DomSnapshot } from "../../types";

const SNAPSHOT = {
  url: "http://127.0.0.1:4100/checkout",
  title: "Checkout",
  viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
  interactiveElements: []
} as unknown as DomSnapshot;

const CLICK: BrowserActionCommand = {
  commandId: "cmd-env-click",
  actionType: "web-automation.click",
  target: { ref: "0:btn-1" }
} as unknown as BrowserActionCommand;

async function installResultsPage(t: TestContext, withPersonDialog = false) {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
  });
  const doc = stubDocument();
  const underlyingBtn = el("button", { type: "button" }, "Continue");
  const bodyChildren = withPersonDialog
    ? [
      underlyingBtn,
      el(
        "div",
        { role: "dialog", "aria-modal": "true", "aria-label": "Human check" },
        el("h1", {}, "Please verify you are human"),
        el("p", {}, "Confirm you are not a robot to continue.")
      )
    ]
    : [underlyingBtn];
  doc.append(el("html", {}, el("body", {}, ...bodyChildren)));
  const prevHtmlElement = scope.HTMLElement;
  scope.HTMLElement = underlyingBtn.constructor;
  t.after(() => {
    if (prevHtmlElement === undefined) delete scope.HTMLElement;
    else scope.HTMLElement = prevHtmlElement;
  });
  const mutableDoc = doc as unknown as Record<string, unknown>;
  mutableDoc.body = doc.querySelector("body");
  mutableDoc.defaultView = {
    getComputedStyle: () => ({ display: "block", visibility: "visible", position: "fixed" })
  };
  mutableDoc.elementFromPoint = () => doc.querySelector('[role="dialog"]') as unknown as Element | null;
  const attach = (node: StubElement): void => {
    Object.defineProperty(node, "ownerDocument", { value: doc, configurable: true });
    (node as unknown as { getClientRects?: () => unknown[] }).getClientRects = () => [{}];
    for (const child of node.children) attach(child);
  };
  for (const child of doc.children) attach(child);
  installStubDocument(t, doc);
  scope.location = { href: "http://127.0.0.1:4100/checkout" };
  return await import("../results");
}

test("person_needed sets both status 'person_needed' and personNeeded true on robot checks and blocking person dialogs", async (t) => {
  const results = await installResultsPage(t, true);
  const needsPerson = results.actionNeedsPerson(CLICK, 0, { outcome: "person_only", afterMs: 25, waitedMs: 0 }, { snapshot: SNAPSHOT });
  assert.equal((needsPerson as { status: string }).status, "person_needed");
  assert.equal((needsPerson as { personNeeded?: boolean }).personNeeded, true);
  assert.equal(needsPerson.failure?.code, WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED);

  const underlying = document.querySelector("button") ?? document.body;
  const dialogPerson = results.actionRejected(
    CLICK,
    0,
    "covered",
    "a target that can be clicked",
    "the control is covered by a dialog",
    {
      snapshot: SNAPSHOT,
      target: underlying,
      blockedAt: { x: 10, y: 10 },
      refusedBeforeDispatch: true
    }
  );
  assert.equal((dialogPerson as { status: string }).status, "person_needed");
  assert.equal((dialogPerson as { personNeeded?: boolean }).personNeeded, true);
  assert.equal(dialogPerson.failure?.code, WEB_AUTOMATION_FAILURE_CODES.USER_INTERVENTION_REQUIRED);
  assert.equal(dialogPerson.failure?.effect, "unacted");
});

test("rate-limit wait-words and page refusal notices carry closed codes and effect unacted", async (t) => {
  const results = await installResultsPage(t);
  const limited = results.actionRateLimited(
    CLICK,
    0,
    { kind: "wait", busy: false, afterMs: 12, retryAfterMs: 3_000 } as unknown as Parameters<typeof results.actionRateLimited>[2],
    { snapshot: SNAPSHOT }
  );
  assert.equal(limited.failure?.code, WEB_AUTOMATION_FAILURE_CODES.RATE_LIMITED);
  assert.equal(limited.failure?.effect, "unacted");
  assert.equal(limited.failure?.retryAfterMs, 3_000);

  const refused = results.actionRefusedByPage(
    CLICK,
    0,
    { kind: "needs", busy: false, afterMs: 15 } as unknown as Parameters<typeof results.actionRefusedByPage>[2],
    { snapshot: SNAPSHOT }
  );
  assert.equal(refused.failure?.code, WEB_AUTOMATION_FAILURE_CODES.REFUSED_BY_PAGE);
  assert.equal(refused.failure?.effect, "unacted");
});

test("cleared check wait attaches checkWait on result and actEffect differentiates unacted vs ambiguous", async (t) => {
  const results = await installResultsPage(t);
  const ok = results.success(
    CLICK,
    0,
    "Clicked.",
    { status: "passed", expected: "clicked", actual: "clicked" },
    { snapshot: SNAPSHOT, checkWait: { waitedMs: 420 } }
  );
  assert.deepEqual(ok.checkWait, { waitedMs: 420 });

  const preAct = results.actionRejected(
    CLICK,
    0,
    "disabled",
    "enabled control",
    "control disabled",
    { snapshot: SNAPSHOT, refusedBeforeDispatch: true }
  );
  assert.equal(preAct.failure?.effect, "unacted");

  const ambiguous = results.actionRejected(
    CLICK,
    0,
    "covered",
    "clickable target",
    "covered after first press",
    { snapshot: SNAPSHOT, actEffect: "ambiguous" }
  );
  assert.equal(ambiguous.failure?.effect, "ambiguous");
});

test("recorder.describeElementAsNodeIfSupported produces an EnvironmentNode for live DOM elements", async (t) => {
  const scope = globalThis as unknown as Record<string, unknown>;
  const prevNode = scope.Node;
  scope.Node = { TEXT_NODE: 3, ELEMENT_NODE: 1 };
  const prevChrome = scope.chrome;
  scope.chrome = { runtime: { sendMessage: () => Promise.resolve() } };
  t.after(() => {
    if (prevNode === undefined) delete scope.Node;
    else scope.Node = prevNode;
    if (prevChrome === undefined) delete scope.chrome;
    else scope.chrome = prevChrome;
  });
  const doc = stubDocument();
  const btn = el("button", { type: "button", id: "buy" }, "Buy now");
  doc.append(el("html", {}, el("body", {}, btn)));
  const mutableDoc = doc as unknown as Record<string, unknown>;
  mutableDoc.body = doc.querySelector("body");
  mutableDoc.defaultView = { getComputedStyle: () => ({ display: "block", visibility: "visible" }) };
  const rawQuerySelectorAll = doc.querySelectorAll.bind(doc);
  doc.querySelectorAll = ((selector: string) => (selector.includes("*=") ? [] : rawQuerySelectorAll(selector))) as typeof doc.querySelectorAll;
  Object.defineProperty(btn, "ownerDocument", { value: doc, configurable: true });
  installStubDocument(t, doc);
  const { describeElementAsNodeIfSupported } = await import("../../recorder");
  const node = describeElementAsNodeIfSupported(btn as unknown as Element);
  assert.ok(node);
  assert.match(node.ref, /^0:/u);
  assert.equal(node.attributes.kind, "button");
});
